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
    .map(origin => origin.trim())
    .filter(origin => origin !== '');

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  PORT: Number(process.env.PORT) || 3000,
  JWT_SECRET: requireEnv('JWT_SECRET'),
  DATABASE_URL: requireEnv('DATABASE_URL'),
  // Lista separada por comas. Vacía = se acepta cualquier origen (solo recomendable en desarrollo/LAN).
  FRONTEND_ORIGINS: parseOrigins(process.env.FRONTEND_URL),
};

export const isProduction = env.NODE_ENV === 'production';

if (isProduction && env.FRONTEND_ORIGINS.length === 0) {
  throw new Error('En producción FRONTEND_URL es obligatoria para restringir CORS.');
}
