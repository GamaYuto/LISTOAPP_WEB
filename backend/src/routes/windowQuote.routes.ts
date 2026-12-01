import { Router } from 'express';
import { createWindowQuote, getWindowQuotes, exportWindowQuotesExcel, updateWindowQuoteStatus } from '../controllers/windowQuote.controller';
import { authenticateToken, requireRole } from '../middlewares/auth.middleware';
import { publicFormLimiter } from '../middlewares/rateLimit.middleware';
import { uploadPublicImage } from '../middlewares/upload.middleware';
import { Role } from '../types/enums';

const router = Router();

// Público: cualquier visitante puede pedir una cotización.
router.post('/', publicFormLimiter, uploadPublicImage('image'), createWindowQuote);

// Gestión: solo administradores (contiene nombre, email y teléfono de los clientes).
router.get('/', authenticateToken, requireRole(Role.ADMIN), getWindowQuotes);
router.get('/export-excel', authenticateToken, requireRole(Role.ADMIN), exportWindowQuotesExcel);
router.patch('/:id/status', authenticateToken, requireRole(Role.ADMIN), updateWindowQuoteStatus);

export default router;
