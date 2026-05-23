# ZaminTech License Manager API

API REST para el sistema de control de licencias de software de escritorio ZaminTech. Valida licencias, recibe telemetría de errores, backups y sesiones de usuario desde cada instalación cliente.

## Stack tecnológico

| Capa | Tecnología |
|------|-----------|
| Runtime | Node.js |
| Lenguaje | TypeScript |
| Framework | Express 5 |
| ORM | Prisma 7 (adapter PrismaPg) |
| Base de datos | PostgreSQL (Railway) |
| Autenticación | JWT + bcryptjs |
| Deploy | Railway — `api.zamintech.net` |

## Variables de entorno

Copiar `.env.example` a `.env` y completar los valores:

```env
DATABASE_URL=postgresql://user:password@host:port/database
JWT_SECRET=your_secret_key_here
PORT=4000
```

> En Railway usar la URL interna `postgres.railway.internal` para `DATABASE_URL` en producción.

## Cómo correr localmente

```bash
npm install
npx prisma migrate deploy   # aplica migraciones pendientes
npx prisma generate         # genera el cliente Prisma
npm run dev                 # inicia con nodemon + ts-node
```

## Endpoints disponibles

### Sin autenticación

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/ping` | Health check |
| POST | `/api/auth/register` | Registrar AdminUser |
| POST | `/api/auth/login` | Login, retorna JWT |
| POST | `/api/validate` | Validar licencia por `key` + `machineId` (SDK cliente) · rate limit 60/min |
| POST | `/api/telemetry/error` | Registrar error desde cliente · rate limit 120/min |
| POST | `/api/telemetry/backup` | Registrar backup desde cliente · rate limit 120/min |
| POST | `/api/telemetry/session` | Manejar connect/disconnect/ping · rate limit 120/min |
| GET | `/api/versions` | Listar versiones de productos |

### Requieren `Authorization: Bearer <token>`

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/licenses` | Listar todas las licencias |
| POST | `/api/licenses` | Crear licencia |
| GET | `/api/licenses/:id` | Obtener licencia con detalle completo |
| PUT | `/api/licenses/:id` | Actualizar licencia |
| PATCH | `/api/licenses/:id/revoke` | Suspender licencia |
| GET | `/api/licenses/:id/health` | Estado de salud de una instalación |
| GET | `/api/dashboard/stats` | Estadísticas completas del dashboard |
| POST | `/api/versions` | Crear versión de producto |

### `GET /api/licenses/:id/health` — niveles de salud

| Nivel | Condición |
|-------|-----------|
| `critical` | Errores críticos activos · sin backup 7+ días · licencia expirada |
| `error` | Errores activos · sin backup 3+ días · suspendida |
| `warning` | Versión desactualizada · vence en 30 días · usuarios ≥ 90% del límite |
| `info` | Estado Trial |
| `ok` | Todo normal |

## Deploy en Railway

1. Crear un nuevo proyecto en [Railway](https://railway.app).
2. Agregar un servicio PostgreSQL y copiar la URL interna.
3. En **Add Service → GitHub Repo** seleccionar `zamintech-licenses-api`.
4. En **Settings → Variables** agregar:
   - `DATABASE_URL` — URL interna de PostgreSQL (`postgres.railway.internal`)
   - `JWT_SECRET` — clave secreta para JWT
   - `PORT` — `4000`
5. Railway ejecuta `npm run build && npm start` (Procfile) en cada push a `main`.
6. Verificar en los logs que la API inicia correctamente.

## Conectar dominio `api.zamintech.net`

1. En Railway → **Settings → Domains → Add Custom Domain** → ingresar `api.zamintech.net`.
2. Railway mostrará un CNAME como `xxxxxx.railway.app`.
3. En **Hostinger hPanel → DNS Zone** agregar un registro CNAME:
   - Nombre: `api`
   - Valor: `xxxxxx.railway.app`
4. Esperar propagación DNS (5–30 minutos).
5. Verificar: `curl https://api.zamintech.net/api/ping`
