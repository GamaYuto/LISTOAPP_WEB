import rateLimit from 'express-rate-limit';

const tooManyRequests = { message: 'Demasiadas solicitudes, intenta de nuevo en unos minutos.' };

// Login y registro: frena ataques de fuerza bruta.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyRequests,
});

// Formulario público de cotización (con subida de imagen): frena spam.
export const publicFormLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyRequests,
});
