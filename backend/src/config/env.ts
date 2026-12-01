import 'dotenv/config';

const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(`Falta la variable de entorno obligatoria ${name}. Revisa backend/.env.example.`);
  }
  return value;
};

const parseOrigins = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map(origin => origin.trim().replace(/\/+$/, ''))
    .filter(origin => origin !== '' && origin !== '*');

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: Number(process.env.PORT) || 3000,
  JWT_SECRET: requireEnv('JWT_SECRET'),
  DATABASE_URL: requireEnv('DATABASE_URL'),
  // Orígenes permitidos por CORS, separados por comas.
  FRONTEND_ORIGINS: parseOrigins(process.env.FRONTEND_URL),
  // URL pública del backend, para construir enlaces a /uploads.
  API_URL: (process.env.API_URL || `http://localhost:${Number(process.env.PORT) || 3000}`).replace(/\/+$/, ''),
};

export const isProduction = env.NODE_ENV === 'production';

if (isProduction && env.FRONTEND_ORIGINS.length === 0) {
  throw new Error('En producción FRONTEND_URL es obligatoria para restringir CORS.');
}
