import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import { Role, DocumentType } from '../types/enums';
import {
  RegisterBody,
  LoginBody,
  RechargeCreditsBody,
  CreateExperienceBody,
  UpdateProfileBody,
  JwtUserPayload,
} from '../types/auth.types';

import { env } from '../config/env';
import { PRIVATE_UPLOADS_DIR, publicUploadUrl } from '../middlewares/upload.middleware';

const JWT_SECRET = env.JWT_SECRET;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EUR_PER_CREDIT = 4;

const getBaseApiUrl = (): string => env.API_URL;

/** Borra un archivo subido (p. ej. el documento de identidad) si el registro no llega a completarse. */
const discardUpload = async (file: Express.Multer.File | undefined): Promise<void> => {
  if (!file) return;
  await fs.promises.unlink(file.path).catch(() => undefined);
};

export const register = async (req: Request, res: Response): Promise<void> => {
  // Si la validación falla, el documento subido no debe quedarse en el disco (minimización RGPD).
  const rejectWith = async (status: number, message: string): Promise<void> => {
    await discardUpload(req.file);
    res.status(status).json({ message });
  };

  try {
    const {
      email,
      password,
      role,
      fullName,
      firstName,
      lastName,
      phone,
      address,
      documentType,
      documentNumber,
    }: RegisterBody = req.body;

    const resolvedFullName =
      (fullName && fullName.trim()) ||
      [firstName, lastName].filter(Boolean).join(' ').trim() ||
      '';

    // 1. Validaciones básicas obligatorias
    if (!email || !password || !role || !phone || !phone.trim() || !resolvedFullName) {
      await rejectWith(400, 'Nombre completo, teléfono, email, contraseña y rol son obligatorios.');
      return;
    }

    if (!EMAIL_REGEX.test(email.trim())) {
      await rejectWith(400, 'El correo electrónico no tiene un formato válido.');
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      await rejectWith(400, `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }

    // El rol ADMIN nunca se obtiene desde el registro público (solo con `npm run create-admin`).
    if (role !== Role.CLIENT && role !== Role.PROVIDER) {
      await rejectWith(400, 'El rol debe ser CLIENT o PROVIDER');
      return;
    }

    // 2. Validaciones KYC para técnicos (PROVIDER)
    const normalizedDocType = documentType ? documentType.toUpperCase() : undefined;
    if (role === Role.PROVIDER) {
      if (!address || !address.trim() || !normalizedDocType || !documentNumber || !documentNumber.trim()) {
        await rejectWith(400,
          'Para técnicos es obligatorio indicar dirección, tipo de documento (DNI, NIE o pasaporte) y número de documento.');
        return;
      }

      if (!(Object.values(DocumentType) as string[]).includes(normalizedDocType)) {
        await rejectWith(400, 'Tipo de documento inválido. Los tipos permitidos son DNI, NIE o PASSPORT.');
        return;
      }
    }

    // 3. Comprobar existencia previa de email
    const existingUser = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (existingUser) {
      await rejectWith(409, 'El correo electrónico ya está registrado');
      return;
    }

    // 4. Documento de identidad: se guarda en la carpeta privada; solo un ADMIN puede descargarlo.
    //    Los clientes no necesitan documento: si lo envían, se descarta.
    let documentImageUrl: string | null = null;
    if (req.file && role === Role.PROVIDER) {
      documentImageUrl = req.file.filename;
    } else {
      await discardUpload(req.file);
    }

    // 5. Hashear contraseña
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Bono de bienvenida: 5 créditos para técnicos, 0 para clientes
    const initialCredits = role === Role.PROVIDER ? 5 : 0;

    // 6. Crear usuario
    const newUser = await prisma.user.create({
      data: {
        email: email.trim().toLowerCase(),
        passwordHash,
        role,
        fullName: resolvedFullName,
        firstName: firstName ? firstName.trim() : resolvedFullName.split(' ')[0] || null,
        lastName: lastName ? lastName.trim() : resolvedFullName.split(' ').slice(1).join(' ') || null,
        phone: phone.trim(),
        address: address ? address.trim() : null,
        documentType: role === Role.PROVIDER ? (normalizedDocType as DocumentType) : null,
        documentNumber: role === Role.PROVIDER && documentNumber ? documentNumber.trim() : null,
        documentImageUrl,
        isVerified: false,
        avatarUrl: null,
        availableCredits: initialCredits,
        frozenCredits: 0,
        rating: 5.0,
      },
    });

    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: newUser.id,
        email: newUser.email,
        role: newUser.role,
        fullName: newUser.fullName,
        phone: newUser.phone,
        availableCredits: newUser.availableCredits,
        frozenCredits: newUser.frozenCredits,
        isVerified: newUser.isVerified,
        avatarUrl: newUser.avatarUrl,
      },
    });
  } catch (error) {
    await discardUpload(req.file);
    console.error('Error in register:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password }: LoginBody = req.body;

    if (!email || !password) {
      res.status(400).json({ message: 'Email and password are required' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    if (!user) {
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }

    const tokenPayload: JwtUserPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      firstName: user.firstName,
      lastName: user.lastName,
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '7d' });

    res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        phone: user.phone,
        availableCredits: user.availableCredits,
        frozenCredits: user.frozenCredits,
        isVerified: user.isVerified,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    const err = error as Error;
    console.error('Error in login:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        role: true,
        fullName: true,
        phone: true,
        address: true,
        documentType: true,
        documentNumber: true,
        isVerified: true,
        avatarUrl: true,
        availableCredits: true,
        frozenCredits: true,
        rating: true,
        createdAt: true,
        updatedAt: true,
        experiences: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    res.status(200).json(user);
  } catch (error) {
    const err = error as Error;
    console.error('Error in getMe:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user?.id) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    const { fullName, phone, address }: UpdateProfileBody = req.body;
    let avatarUrl: string | undefined = undefined;

    if (req.file) {
      avatarUrl = publicUploadUrl(getBaseApiUrl(), req.file.filename);
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(fullName ? { fullName: fullName.trim() } : {}),
        ...(phone ? { phone: phone.trim() } : {}),
        ...(address ? { address: address.trim() } : {}),
        ...(avatarUrl !== undefined ? { avatarUrl } : {}),
      },
      select: {
        id: true,
        email: true,
        role: true,
        fullName: true,
        phone: true,
        address: true,
        avatarUrl: true,
        isVerified: true,
        availableCredits: true,
        frozenCredits: true,
        rating: true,
      },
    });

    res.status(200).json({
      message: 'Perfil actualizado con éxito',
      user: updated,
    });
  } catch (error) {
    const err = error as Error;
    console.error('Error in updateProfile:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/**
 * Acredita créditos a un técnico. Solo ADMIN: mientras no haya pasarela de pago integrada,
 * el admin lo hace tras confirmar el pago (transferencia, Bizum...). Queda registrado en PaymentTransaction.
 */
export const rechargeCredits = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { providerId, credits, amountEur }: RechargeCreditsBody = req.body;
    const numericCredits = Number(credits);

    if (!providerId) {
      res.status(400).json({ message: 'providerId es obligatorio.' });
      return;
    }

    if (!Number.isInteger(numericCredits) || numericCredits <= 0) {
      res.status(400).json({ message: 'La cantidad de créditos debe ser un número entero mayor a 0.' });
      return;
    }

    // Regla de negocio: 1 crédito = 4 EUR (si no se indica el importe, se calcula).
    const expectedAmountEur = numericCredits * EUR_PER_CREDIT;
    const numericAmountEur = amountEur === undefined ? expectedAmountEur : Number(amountEur);
    if (numericAmountEur !== expectedAmountEur) {
      res.status(400).json({
        message: `Importe inválido. ${numericCredits} créditos equivalen a ${expectedAmountEur} EUR (${EUR_PER_CREDIT} € por crédito).`,
      });
      return;
    }

    const provider = await prisma.user.findUnique({ where: { id: providerId }, select: { role: true } });
    if (!provider || provider.role !== Role.PROVIDER) {
      res.status(404).json({ message: 'Técnico no encontrado.' });
      return;
    }

    const [updatedUser] = await prisma.$transaction([
      prisma.user.update({
        where: { id: providerId },
        data: { availableCredits: { increment: numericCredits } },
        select: { id: true, availableCredits: true, frozenCredits: true },
      }),
      prisma.paymentTransaction.create({
        data: { userId: providerId, amount: numericAmountEur, status: 'COMPLETED' },
      }),
    ]);

    res.status(200).json({
      message: 'Recarga de créditos completada con éxito.',
      creditsAdded: numericCredits,
      amountPaidEur: numericAmountEur,
      availableCredits: updatedUser.availableCredits,
      frozenCredits: updatedUser.frozenCredits,
    });
  } catch (error) {
    const err = error as Error;
    console.error('Error in rechargeCredits:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const createExperience = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;
    if (!user || user.role !== Role.PROVIDER) {
      res.status(403).json({ message: 'Solo los técnicos pueden agregar experiencias laborales.' });
      return;
    }

    const { companyName, duration, period, description }: CreateExperienceBody = req.body;

    if (!companyName || !duration || !period || !description) {
      res.status(400).json({
        message: 'companyName, duration, period y description son campos obligatorios.',
      });
      return;
    }

    // Procesar hasta 4 fotos subidas
    const files = (req.files as Express.Multer.File[]) || [];
    const baseUrl = getBaseApiUrl();
    const photoUrls = files.map((file) => publicUploadUrl(baseUrl, file.filename));
    const testimonyPhotos = JSON.stringify(photoUrls);

    const experience = await prisma.providerExperience.create({
      data: {
        providerId: user.id,
        companyName: companyName.trim(),
        duration: duration.trim(),
        period: period.trim(),
        description: description.trim(),
        testimonyPhotos,
      },
    });

    res.status(201).json({
      message: 'Experiencia registrada con éxito.',
      experience,
    });
  } catch (error) {
    const err = error as Error;
    console.error('Error in createExperience:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
};

/** Ruta absoluta del documento privado de un técnico, o null si no hay (o el valor no es un nombre de archivo seguro). */
const privateDocumentPath = (stored: string | null): string | null => {
  if (!stored) return null;
  const filename = path.basename(stored);
  return path.join(PRIVATE_UPLOADS_DIR, filename);
};

/** Descarga del documento de identidad de un técnico. Solo ADMIN (la ruta lo exige). */
export const getProviderDocument = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const provider = await prisma.user.findUnique({
      where: { id: req.params.id as string },
      select: { role: true, documentImageUrl: true },
    });

    const filePath = provider?.role === Role.PROVIDER ? privateDocumentPath(provider.documentImageUrl) : null;
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ message: 'Este técnico no tiene documento pendiente de revisión.' });
      return;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(filePath);
  } catch (error) {
    console.error('Error in getProviderDocument:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const verifyProvider = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const providerId = req.params.id as string;
    if (!providerId) {
      res.status(400).json({ message: 'Se requiere el ID del técnico a verificar.' });
      return;
    }

    const provider = await prisma.user.findUnique({
      where: { id: providerId },
    });

    if (!provider) {
      res.status(404).json({ message: 'Técnico no encontrado.' });
      return;
    }

    if (provider.role !== Role.PROVIDER) {
      res.status(400).json({ message: 'El usuario especificado no tiene rol PROVIDER.' });
      return;
    }

    // Purgar físicamente del disco el documento sensible para cumplir con minimización de datos RGPD
    if (provider.documentImageUrl) {
      try {
        const filePath = privateDocumentPath(provider.documentImageUrl);
        if (filePath && fs.existsSync(filePath)) {
          await fs.promises.unlink(filePath);
        }
      } catch (fsErr) {
        const fileErr = fsErr as Error;
        console.warn('Aviso: no se pudo eliminar el archivo del documento (puede no existir):', fileErr.message);
      }
    }

    // Actualizar en base de datos: marcar verificado y vaciar documentImageUrl
    const updated = await prisma.user.update({
      where: { id: providerId },
      data: {
        isVerified: true,
        documentImageUrl: null,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        isVerified: true,
        documentImageUrl: true,
      },
    });

    res.status(200).json({
      message: 'Técnico verificado con éxito y documento sensible eliminado conforme al RGPD.',
      provider: updated,
    });
  } catch (error) {
    const err = error as Error;
    console.error('Error in verifyProvider:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
};
