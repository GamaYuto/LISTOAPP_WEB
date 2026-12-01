import { Response } from 'express';
import { Role, OfferStatus, ServiceStatus } from '../types/enums';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../lib/prisma';
import { BusinessError } from '../lib/businessError';

interface CreateOfferBody {
  serviceRequestId?: string;
  priceOffered?: number | string;
  comment?: string;
}

const MAX_COMMENT_LENGTH = 1000;

export const createOffer = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;

    // 1. Asegurar rol de técnico
    if (!user || user.role !== Role.PROVIDER) {
      res.status(403).json({ message: 'Forbidden: Only providers can make offers.' });
      return;
    }

    const { serviceRequestId, priceOffered, comment }: CreateOfferBody = req.body;

    if (!serviceRequestId || priceOffered === undefined) {
      res.status(400).json({ message: 'serviceRequestId y priceOffered son obligatorios.' });
      return;
    }

    const numericPrice = Number(priceOffered);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      res.status(400).json({ message: 'El precio ofrecido debe ser un número positivo.' });
      return;
    }

    // 2. Verificar que la solicitud de servicio exista y esté PENDING
    const serviceRequest = await prisma.serviceRequest.findUnique({
      where: { id: serviceRequestId },
      select: { status: true },
    });

    if (!serviceRequest) {
      res.status(404).json({ message: 'Service request not found' });
      return;
    }

    if (serviceRequest.status !== ServiceStatus.PENDING) {
      res.status(400).json({ message: 'Esta solicitud de servicio ya no acepta nuevas ofertas.' });
      return;
    }

    // 3. No se puede postular dos veces (también lo garantiza @@unique en la base de datos)
    const existingOffer = await prisma.offer.findUnique({
      where: { serviceRequestId_providerId: { serviceRequestId, providerId: user.id } },
      select: { id: true },
    });

    if (existingOffer) {
      res.status(409).json({ message: 'Ya has enviado una oferta previa para esta solicitud de servicio.' });
      return;
    }

    // 4. Transacción atómica: retener 1 crédito SOLO si hay saldo (el filtro va en el propio UPDATE,
    //    así dos ofertas simultáneas no pueden dejar el saldo en negativo) y crear la oferta.
    const result = await prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id: user.id, availableCredits: { gte: 1 } },
        data: { availableCredits: { decrement: 1 }, frozenCredits: { increment: 1 } },
      });
      if (count !== 1) {
        throw new BusinessError(402, 'Saldo insuficiente. Necesitas al menos 1 crédito (4 €) para postularte a este servicio.');
      }

      const offer = await tx.offer.create({
        data: {
          serviceRequestId,
          providerId: user.id,
          priceOffered: numericPrice,
          comment: comment ? String(comment).trim().slice(0, MAX_COMMENT_LENGTH) : null,
          status: OfferStatus.PENDING,
        },
      });

      const balance = await tx.user.findUniqueOrThrow({
        where: { id: user.id },
        select: { availableCredits: true, frozenCredits: true },
      });

      return { offer, balance };
    });

    res.status(201).json({
      message: 'Oferta enviada exitosamente. Se ha retenido 1 crédito.',
      offer: result.offer,
      availableCredits: result.balance.availableCredits,
      frozenCredits: result.balance.frozenCredits,
    });
  } catch (error) {
    if (error instanceof BusinessError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    // Carrera con otra petición idéntica: la restricción única la rechaza y la transacción se deshace.
    if ((error as { code?: string }).code === 'P2002') {
      res.status(409).json({ message: 'Ya has enviado una oferta previa para esta solicitud de servicio.' });
      return;
    }
    console.error('Error in createOffer:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const getMyOffers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;

    if (!user || user.role !== Role.PROVIDER) {
      res.status(403).json({ message: 'Forbidden: Only providers can view their offers.' });
      return;
    }

    const offers = await prisma.offer.findMany({
      where: { providerId: user.id },
      include: {
        serviceRequest: {
          include: {
            client: {
              select: {
                id: true,
                email: true,
                fullName: true,
                firstName: true,
                lastName: true,
                phone: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // El contacto del cliente es lo que el técnico "compra" con su crédito:
    // solo se revela cuando su oferta ha sido aceptada.
    const sanitized = offers.map((offer) => {
      const client = offer.serviceRequest.client;
      if (offer.status === OfferStatus.ACCEPTED) return offer;
      return {
        ...offer,
        serviceRequest: {
          ...offer.serviceRequest,
          client: {
            id: client.id,
            firstName: client.firstName,
            fullName: client.firstName,
            lastName: null,
            email: null,
            phone: null,
          },
        },
      };
    });

    res.status(200).json(sanitized);
  } catch (error) {
    console.error('Error in getMyOffers:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const acceptOffer = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;
    const id = req.params.id as string;

    if (!user || user.role !== Role.CLIENT) {
      res.status(403).json({ message: 'Forbidden: Only clients can accept offers.' });
      return;
    }

    const offer = await prisma.offer.findUnique({
      where: { id },
      include: { serviceRequest: { select: { clientId: true, status: true } } },
    });

    if (!offer) {
      res.status(404).json({ message: 'Oferta no encontrada.' });
      return;
    }

    if (offer.serviceRequest.clientId !== user.id) {
      res.status(403).json({ message: 'Forbidden: Esta solicitud no pertenece a tu cuenta.' });
      return;
    }

    if (offer.serviceRequest.status !== ServiceStatus.PENDING) {
      res.status(400).json({ message: 'La solicitud de servicio ya no está en estado pendiente.' });
      return;
    }

    if (offer.status !== OfferStatus.PENDING) {
      res.status(400).json({ message: 'Esta oferta ya no se encuentra en estado pendiente.' });
      return;
    }

    // Transacción interactiva:
    // 1. La solicitud pasa a ACCEPTED solo si sigue PENDING en el momento del UPDATE: si llegan dos
    //    aceptaciones a la vez, solo una gana y no se cobra dos veces.
    // 2. La oferta elegida pasa a ACCEPTED y se cobra definitivamente su crédito retenido.
    // 3. Las ofertas rivales pendientes pasan a REJECTED y se les devuelve el crédito.
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.serviceRequest.updateMany({
        where: { id: offer.serviceRequestId, status: ServiceStatus.PENDING },
        data: { status: ServiceStatus.ACCEPTED, providerId: offer.providerId },
      });
      if (count !== 1) {
        throw new BusinessError(409, 'La solicitud ya no está pendiente.');
      }

      const accepted = await tx.offer.updateMany({
        where: { id, status: OfferStatus.PENDING },
        data: { status: OfferStatus.ACCEPTED },
      });
      if (accepted.count !== 1) {
        throw new BusinessError(409, 'Esta oferta ya no está disponible.');
      }

      await tx.user.update({
        where: { id: offer.providerId },
        data: { frozenCredits: { decrement: 1 } },
      });

      const rivalOffers = await tx.offer.findMany({
        where: { serviceRequestId: offer.serviceRequestId, id: { not: id }, status: OfferStatus.PENDING },
        select: { id: true, providerId: true },
      });

      for (const rival of rivalOffers) {
        await tx.user.update({
          where: { id: rival.providerId },
          data: { frozenCredits: { decrement: 1 }, availableCredits: { increment: 1 } },
        });
        await tx.offer.update({
          where: { id: rival.id },
          data: { status: OfferStatus.REJECTED },
        });
      }
    });

    res.status(200).json({
      message: 'Oferta aceptada con éxito. Crédito cobrado al técnico ganador y reembolsado a los demás postulantes.',
    });
  } catch (error) {
    if (error instanceof BusinessError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    console.error('Error in acceptOffer:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
