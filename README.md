# SUBASTA

Monorepo para la plataforma de subastas vehiculares. El contrato API-first se mantiene en `api-spec/openapi.yaml`; el frontend usa los DTOs y comportamientos implementados por el backend.

## Requisitos locales

- Docker y Docker Compose
- Node.js 22+ y npm 10+ para desarrollo local del frontend
- Java 21 solo para ejecutar el backend fuera de Docker

## Stack con Docker Compose

Copia `.env.example` a `.env` y establece secretos de desarrollo. Luego inicia la base de datos, Mailpit, backend y frontend:

```sh
docker compose up -d --build
```

- Frontend y API proxy: <http://localhost:8080>
- Backend directo: <http://localhost:8081/api/v1/health>
- Mailpit: <http://localhost:8025>

Nginx sirve la SPA, envía `/api/` a `backend:8080` y desactiva el buffering de proxy para conservar los eventos SSE. Para apagar el stack:

```sh
docker compose down
```

Los datos de Postgres y los archivos subidos viven en volúmenes Compose. `docker compose down -v` también borra esos datos.

## Frontend

```sh
cd subasta-frontend
npm install
npm run dev
npm run generate:api
npm run build
npm test
```

El frontend usa React 19, Vite, TypeScript estricto, Tailwind, primitives shadcn/ui y lucide-react, TanStack Query, React Hook Form y Zod. `src/api/schema.d.ts` se genera desde `api-spec/openapi.yaml` con `openapi-typescript`. El cliente HTTP renueva JWT mediante `POST /auth/tokens` con `grantType: "refresh_token"`, adjunta `Authorization`, conserva `If-Match`, crea claves UUID v4 de idempotencia para pujas, pagos y dispersiones, y permite descargar documentos autenticados como Blob.

## Backend

Requiere Java 21 y Maven Wrapper:

```sh
cd subasta-backend
./mvnw test
```

La suite usa H2 en modo PostgreSQL. Las migraciones Flyway de producción están en `subasta-backend/src/main/resources/db/migration`.

## Contrato y respuestas

La API implementada devuelve DTOs directamente, errores con `status`, `code`, `message`, `contextId` y `details`, y páginas con `entities`, `pageNumber`, `pageSize` y `total`. Algunas respuestas genéricas de `openapi.yaml` describen hoy `ApiResponse` en vez de los DTOs concretos; el cliente se ajusta a las respuestas reales del backend.
