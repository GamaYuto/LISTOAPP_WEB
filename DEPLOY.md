# Guía de instalación y despliegue de ListoApp Web

Stack: **Node.js + Express + Prisma + PostgreSQL** (backend) y **React + Vite** (frontend).

---

## 1. Desarrollo local

### Requisitos
- Node.js 20 o superior
- PostgreSQL instalado y en marcha

### Backend
```bash
cd backend
npm install
cp .env.example .env        # y rellena los valores (ver más abajo)
npm run db:migrate          # crea la base "listoapp" y aplica las migraciones
npm run create-admin -- admin@tudominio.com "contraseña-segura"
npm run dev                 # http://localhost:3000
```

Variables de `backend/.env`:

| Variable | Obligatoria | Descripción |
|---|---|---|
| `JWT_SECRET` | Sí | Clave larga y aleatoria. Genérala con `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `DATABASE_URL` | Sí | `postgresql://USUARIO:CLAVE@localhost:5432/listoapp?schema=public` |
| `FRONTEND_URL` | En producción | Orígenes permitidos por CORS, separados por comas. En desarrollo también se aceptan localhost y la red local (para probar desde el móvil). |
| `API_URL` | Sí | URL pública del backend (enlaces a imágenes subidas). Local: `http://localhost:3000`; VPS: `https://tudominio.com` |
| `PORT` | No | Por defecto 3000 |
| `NODE_ENV` | En producción | `production` activa las comprobaciones de producción |

El servidor **no arranca** si falta `JWT_SECRET` o `DATABASE_URL`.

### Frontend
```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```
Si no se define `VITE_API_URL`, el frontend llama a `http://<host-actual>:3000/api`, lo que permite probar desde otro dispositivo de la red local.

### Comandos útiles de base de datos
| Comando | Uso |
|---|---|
| `npm run db:migrate` | Desarrollo: tras cambiar `prisma/schema.prisma`, crea y aplica una nueva migración |
| `npm run db:deploy` | Producción: aplica las migraciones pendientes sin generar nuevas |
| `npm run db:studio` | Abre un explorador visual de la base de datos |
| `npm run create-admin -- <email> [password]` | Crea un ADMIN o promueve a ADMIN un usuario existente |

El rol `ADMIN` no se puede obtener desde el registro: solo con `create-admin`. Solo el ADMIN puede:
- ver, exportar y cambiar de estado las cotizaciones de ventanas;
- acreditar créditos a un técnico tras confirmar su pago (`POST /api/auth/credits/recharge` con `providerId` y `credits`);
- revisar el documento de identidad de un técnico (`GET /api/auth/providers/:id/document`) y verificarlo (`PATCH /api/auth/verify-provider/:id`), lo que borra el documento del disco (RGPD).

Los documentos de identidad se guardan en `backend/private_uploads/`, que **nunca** se sirve públicamente ni se sube a git.

---

## 2. Despliegue en un VPS (Ubuntu)

Esquema recomendado: **Nginx** sirve el frontend compilado y reenvía `/api` y `/uploads` al backend, que corre con **PM2**. Todo queda bajo el mismo dominio con HTTPS.

### 2.1 Preparar el servidor
```bash
sudo apt update && sudo apt install -y nginx postgresql git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
sudo npm install -g pm2
```

### 2.2 Crear la base de datos
```bash
sudo -u postgres psql
CREATE USER listoapp WITH PASSWORD 'una-clave-fuerte';
CREATE DATABASE listoapp OWNER listoapp;
\q
```
PostgreSQL solo debe escuchar en `localhost` (es la configuración por defecto). No abras el puerto 5432 en el firewall.

### 2.3 Backend
```bash
git clone <repo> /var/www/listoapp && cd /var/www/listoapp/backend
npm ci                      # incluye las devDependencies: hacen falta para compilar (prisma, typescript)
nano .env                   # NODE_ENV=production, JWT_SECRET nuevo, DATABASE_URL, API_URL y FRONTEND_URL=https://tudominio.com
npm run build
npm run db:deploy
npm run create-admin -- admin@tudominio.com "contraseña-segura"
pm2 start dist/server.js --name listoapp-api
pm2 save && pm2 startup
```
Las imágenes subidas se guardan en `backend/uploads/` y los documentos de identidad en `backend/private_uploads/`. En un VPS ese disco es persistente, pero **inclúyelos en las copias de seguridad** (cifradas: contienen datos personales).

### 2.4 Frontend
```bash
cd /var/www/listoapp/frontend
printf "VITE_API_URL=https://tudominio.com/api
VITE_BUSINESS_WHATSAPP=34XXXXXXXXX
" > .env.production
npm ci && npm run build     # genera frontend/dist
```

### 2.5 Nginx (`/etc/nginx/sites-available/listoapp`)
```nginx
server {
    server_name tudominio.com;
    client_max_body_size 6M;

    root /var/www/listoapp/frontend/dist;
    index index.html;

    location /api/     { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; proxy_set_header X-Forwarded-Proto $scheme; }
    location /uploads/ { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host; proxy_set_header X-Forwarded-Proto $scheme; }
    location /         { try_files $uri /index.html; }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/listoapp /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d tudominio.com
```

### 2.6 Firewall
```bash
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```
El puerto 3000 queda cerrado al exterior: solo Nginx habla con el backend.

### 2.7 Actualizar a una nueva versión
```bash
cd /var/www/listoapp && git pull
cd backend && npm ci && npm run build && npm run db:deploy && pm2 restart listoapp-api
cd ../frontend && npm ci && npm run build
```

### 2.8 Copias de seguridad
```bash
pg_dump -U listoapp -h localhost listoapp > backup_$(date +%F).sql
tar czf uploads_$(date +%F).tgz /var/www/listoapp/backend/uploads /var/www/listoapp/backend/private_uploads
```
Prográmalas con `cron` y guárdalas fuera del VPS.
