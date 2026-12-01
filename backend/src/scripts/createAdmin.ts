/**
 * Crea un usuario ADMIN, o promueve a ADMIN uno que ya existe.
 * Uso: npm run create-admin -- <email> [password]
 * (la contraseña solo es obligatoria si el usuario todavía no existe)
 */
import '../config/env';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { Role } from '../types/enums';

const main = async (): Promise<void> => {
  const [email, password] = process.argv.slice(2);

  if (!email) {
    console.error('Uso: npm run create-admin -- <email> [password]');
    process.exitCode = 1;
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    await prisma.user.update({ where: { email }, data: { role: Role.ADMIN } });
    console.log(`Usuario ${email} promovido a ADMIN.`);
    return;
  }

  if (!password || password.length < 8) {
    console.error('El usuario no existe: indica una contraseña de al menos 8 caracteres.');
    process.exitCode = 1;
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({ data: { email, passwordHash, role: Role.ADMIN, fullName: 'Administrador', firstName: 'Administrador' } });
  console.log(`Usuario ADMIN ${email} creado.`);
};

main()
  .catch(error => {
    console.error('Error creando el administrador:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
