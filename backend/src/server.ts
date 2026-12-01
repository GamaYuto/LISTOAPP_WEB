import { env, isProduction } from './config/env';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import serviceRoutes from './routes/service.routes';
import offerRoutes from './routes/offer.routes';
import windowQuoteRoutes from './routes/windowQuote.routes';
import { PUBLIC_UPLOADS_DIR } from './middlewares/upload.middleware';

const app = express();

// Detrás de Nginx en el VPS: req.protocol devuelve https y el rate limit usa la IP real.
app.set('trust proxy', 1);

// Orígenes de la red local (localhost, 127.0.0.1, 192.168.x.x, 10.x.x.x, 172.16-31.x.x): solo en desarrollo,
// para probar desde el móvil.
const LOCAL_OR_LAN = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/;

app.use(cors({
  origin: (origin, callback) => {
    // Peticiones sin origen (curl, Postman, apps nativas)
    if (!origin) return callback(null, true);
    if (env.FRONTEND_ORIGINS.includes(origin)) return callback(null, true);
    if (!isProduction && LOCAL_OR_LAN.test(origin)) return callback(null, true);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
}));
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(PUBLIC_UPLOADS_DIR, {
  setHeaders: res => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
}));

// Health check endpoint
app.get('/api/health', (_req: Request, res: Response) => {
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
