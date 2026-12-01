import { env } from './config/env';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import path from 'path';
import authRoutes from './routes/auth.routes';
import serviceRoutes from './routes/service.routes';
import offerRoutes from './routes/offer.routes';
import windowQuoteRoutes from './routes/windowQuote.routes';

const app = express();

// Detrás del proxy de Render/Railway: req.protocol devuelve https y el rate limit usa la IP real.
app.set('trust proxy', 1);

if (env.FRONTEND_ORIGINS.length === 0) {
  console.warn('FRONTEND_URL no está definida: CORS acepta cualquier origen (solo para desarrollo).');
}

app.use(cors({
  origin: env.FRONTEND_ORIGINS.length > 0 ? env.FRONTEND_ORIGINS : true,
}));
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  setHeaders: res => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
}));

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', message: 'ListoApp Backend is running!' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/window-quotes', windowQuoteRoutes);

// Manejador global de errores: nunca expone detalles internos al cliente.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ message: 'Internal server error' });
});

app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`Server is running on http://0.0.0.0:${env.PORT}`);
});
