import { Router } from 'express';
import {
  register,
  login,
  getMe,
  updateProfile,
  rechargeCredits,
  createExperience,
  verifyProvider,
  getProviderDocument,
} from '../controllers/auth.controller';
import { authenticateToken, requireRole } from '../middlewares/auth.middleware';
import { authLimiter } from '../middlewares/rateLimit.middleware';
import { uploadPrivateDocument, uploadPublicImage, uploadPublicImages } from '../middlewares/upload.middleware';
import { Role } from '../types/enums';

const router = Router();

router.post('/register', authLimiter, uploadPrivateDocument('documentImage'), register);
router.post('/login', authLimiter, login);
router.get('/me', authenticateToken, getMe);
router.put('/profile', authenticateToken, uploadPublicImage('avatar'), updateProfile);
router.post('/experiences', authenticateToken, uploadPublicImages('photos', 4), createExperience);

// Solo ADMIN: acreditar créditos tras confirmar el pago, verificar técnicos y revisar su documento.
router.post('/credits/recharge', authenticateToken, requireRole(Role.ADMIN), rechargeCredits);
router.patch('/verify-provider/:id', authenticateToken, requireRole(Role.ADMIN), verifyProvider);
router.get('/providers/:id/document', authenticateToken, requireRole(Role.ADMIN), getProviderDocument);

export default router;
