import '../config/env';
import { PrismaClient } from '@prisma/client';

// Usa DATABASE_URL (PostgreSQL), definida en backend/.env
export const prisma = new PrismaClient();
