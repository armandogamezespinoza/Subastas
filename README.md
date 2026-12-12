# SUBASTA

Monorepo para la plataforma de subastas vehiculares. La especificación API-first está en `api-spec/openapi.yaml`.

## Backend (base en construcción)

Requiere Java 21 y Maven Wrapper:

```sh
cd subasta-backend
./mvnw test
```

La suite usa H2 en modo PostgreSQL. La migración Flyway de producción está en `subasta-backend/src/main/resources/db/migration`.

## Servicios locales

Copia `.env.example` a `.env`, define credenciales locales y ejecuta:

```sh
docker compose up --build
```

El Compose se completará junto con los servicios backend y frontend. Mailpit se publica en `http://localhost:8025`.
