import { Request, Response, NextFunction, RequestHandler } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

/** Carpeta servida públicamente en /uploads (avatares, fotos de trabajos, fotos de cotizaciones). */
export const PUBLIC_UPLOADS_DIR = path.join(__dirname, '../../uploads');
/** Carpeta privada para documentos de identidad (KYC). Nunca se sirve con express.static. */
export const PRIVATE_UPLOADS_DIR = path.join(__dirname, '../../private_uploads');

for (const dir of [PUBLIC_UPLOADS_DIR, PRIVATE_UPLOADS_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const DOCUMENT_TYPES: Record<string, string> = {
  ...IMAGE_TYPES,
  'application/pdf': '.pdf',
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

/** Nombre aleatorio; la extensión sale del tipo MIME, nunca del nombre que envía el usuario. */
const buildUploader = (destination: string, allowed: Record<string, string>, maxFiles: number) =>
  multer({
    storage: multer.diskStorage({
      destination,
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomUUID()}${allowed[file.mimetype]}`),
    }),
    limits: { fileSize: MAX_FILE_SIZE, files: maxFiles },
    fileFilter: (_req, file, cb) => {
      if (allowed[file.mimetype]) {
        cb(null, true);
      } else {
        cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname));
      }
    },
  });

const publicImages = buildUploader(PUBLIC_UPLOADS_DIR, IMAGE_TYPES, 4);
const privateDocuments = buildUploader(PRIVATE_UPLOADS_DIR, DOCUMENT_TYPES, 1);

/** Convierte los errores de multer en respuestas 400 legibles. */
const withErrorHandling = (handler: RequestHandler, allowedLabel: string): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, err => {
      if (err instanceof multer.MulterError) {
        const message = err.code === 'LIMIT_FILE_SIZE'
          ? 'Cada archivo puede pesar como máximo 5 MB.'
          : err.code === 'LIMIT_FILE_COUNT'
            ? 'Has enviado demasiados archivos.'
            : `Formato no permitido. Solo se aceptan ${allowedLabel}.`;
        res.status(400).json({ message });
        return;
      }
      if (err) {
        next(err);
        return;
      }
      next();
    });
  };

export const uploadPublicImage = (field: string) =>
  withErrorHandling(publicImages.single(field), 'imágenes JPG, PNG o WEBP');

export const uploadPublicImages = (field: string, max: number) =>
  withErrorHandling(publicImages.array(field, max), 'imágenes JPG, PNG o WEBP');

export const uploadPrivateDocument = (field: string) =>
  withErrorHandling(privateDocuments.single(field), 'imágenes JPG, PNG, WEBP o PDF');

/** Borra un archivo subido cuando la petición que lo traía no llega a completarse. */
export const discardUpload = async (file: Express.Multer.File | undefined): Promise<void> => {
  if (!file) return;
  await fs.promises.unlink(file.path).catch(() => undefined);
};

/** URL pública de un archivo guardado en PUBLIC_UPLOADS_DIR. */
export const publicUploadUrl = (apiUrl: string, filename: string) => `${apiUrl}/uploads/${filename}`;
