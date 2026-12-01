import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import { createWindowQuote, getWindowQuotes, exportWindowQuotesExcel, updateWindowQuoteStatus } from '../controllers/windowQuote.controller';
import { authenticateToken, requireRole } from '../middlewares/auth.middleware';
import { publicFormLimiter } from '../middlewares/rateLimit.middleware';
import { Role } from '../types/enums';

const router = Router();

// Solo imágenes; la extensión sale del tipo MIME, nunca del nombre que envía el usuario.
const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '../../uploads'),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomUUID()}${ALLOWED_IMAGE_TYPES[file.mimetype]}`)
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname));
    }
  }
});

const uploadImage = (req: Request, res: Response, next: NextFunction): void => {
  upload.single('image')(req, res, err => {
    if (err instanceof multer.MulterError) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'La imagen no puede superar 5 MB.'
        : 'Solo se permiten imágenes JPG, PNG o WEBP.';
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

router.post('/', publicFormLimiter, uploadImage, createWindowQuote);
router.get('/', authenticateToken, requireRole(Role.ADMIN), getWindowQuotes);
router.get('/export-excel', authenticateToken, requireRole(Role.ADMIN), exportWindowQuotesExcel);
router.patch('/:id/status', authenticateToken, requireRole(Role.ADMIN), updateWindowQuoteStatus);

export default router;
