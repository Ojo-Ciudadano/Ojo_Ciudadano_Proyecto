# Ojo Ciudadano - Plataforma de Reportes e Incidentes

Sistema colaborativo para el reporte, seguimiento y gestión de incidentes urbanos, desarrollado como proyecto conjunto entre estudiantes de 2° y 4° año.

---

## Estructura del Repositorio (Monorepo)

```text
Ojo_Ciudadano_Proyecto/
├── docs/                      # Documentación transversal de arquitectura, gestión y contratos
│   ├── ACTA_CIERRE_SPRINT_2.md
│   ├── ADR_VERSIONADO_API_V1.md
│   ├── CHECKLIST_REVISION_CRUZADA_PR.md
│   ├── CONVENCIONES_ARQUITECTURA.md
│   ├── CONFIGURACION_ENTORNOS_CORS.md
│   ├── API_FILTROS_INCIDENTES.md
│   ├── API_NOTIFICACIONES_LEIDAS.md
│   ├── API_PERFIL_USUARIO.md
│   ├── DESPLIEGUE_WEB_K8S_GHCR.md
│   ├── ESTRATEGIA_DESPLIEGUE_WEB_K8S.md
│   ├── INFORME_FINAL_SPRINT_2.md
│   ├── REVISION_CRUZADA_PR_SPRINT_3.md
│   ├── VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md
│   └── MIGRACIONES_PRISMA.md
├── mobile/                    # Aplicación Móvil Android (4° Año) - Kotlin nativo, GPS, Cámara
├── web/                       # Plataforma Web y Backend de Microservicios (2° Año)
│   ├── frontend/              # Plataforma Web de Gestión (React + TypeScript + Vite + Leaflet)
│   └── backend/               # Monorepo NestJS + Prisma ORM + PostgreSQL
│       ├── apps/
│       │   ├── api-gateway/       # API Gateway centralizado (Proxy, JWT, Swagger)
│       │   ├── auth-usuarios/     # Microservicio de Autenticación y Usuarios
│       │   ├── incidentes/        # Microservicio de Incidentes y Evidencias
│       │   └── notificaciones/    # Microservicio de Notificaciones
│       ├── docker-compose.yml     # Orquestación de bases de datos PostgreSQL
│       ├── package.json           # Dependencias y scripts globales del backend
│       └── tsconfig.json          # Configuración TypeScript del monorepo
└── README.md                  # Guía general del proyecto
```

---

## Mapeo de Puertos y Servicios

### Microservicios (HTTP)
| Servicio | Directorio | Puerto | Descripción |
| :--- | :--- | :---: | :--- |
| **API Gateway** | `apps/api-gateway` | `3000` | Punto de entrada único, routing proxy y documentación Swagger |
| **Auth & Usuarios** | `apps/auth-usuarios` | `3001` | Gestión de usuarios, roles y autenticación |
| **Incidentes** | `apps/incidentes` | `3002` | Registro de incidentes, categorías y evidencias georreferenciadas |
| **Notificaciones** | `apps/notificaciones` | `3003` | Despacho de notificaciones y alertas |

### Bases de Datos (PostgreSQL en Docker)
| Contenedor | Puerto Local | Base de Datos | Usuario |
| :--- | :---: | :--- | :--- |
| `postgres-auth-usuarios` | `5432` | `auth_usuarios` | `auth_user` |
| `postgres-incidentes` | `5433` | `incidentes` | `incidentes_user` |
| `postgres-notificaciones` | `5434` | `notificaciones` | `notificaciones_user` |

---

## Inicio Rápido (Backend Web)

### 1. Requisitos Previos
* **Node.js**: v20 o superior (requisito de desarrollo para backend; el workflow CI del frontend usa Node 24).
* **npm**: v10 o superior
* **Docker Desktop** (en ejecución para las bases de datos)

### 2. Instalación y Dependencias
```bash
# Navegar al directorio de backend
cd web/backend

# Instalar dependencias del monorepo
npm install
```

### 3. Configuración de Variables de Entorno
```bash
# Copiar plantilla de variables de entorno base
cp .env.example .env
```

### 4. Levantar Bases de Datos (Docker)
```bash
# Iniciar los tres contenedores PostgreSQL independientes
docker compose up -d
```

### 5. Generar Clientes Prisma
```bash
# Generar los clientes Prisma correspondientes a cada esquema
npx prisma generate --schema=apps/auth-usuarios/prisma/schema.prisma
npx prisma generate --schema=apps/incidentes/prisma/schema.prisma
npx prisma generate --schema=apps/notificaciones/prisma/schema.prisma
```

### 6. Aplicar Migraciones Prisma
```bash
# Microservicio de Incidentes (base de datos locales)
cd web/backend/apps/incidentes
npx prisma migrate deploy
npx prisma migrate status
```
> En el clúster UCT de desarrollo (`student-daalvarez`), las migraciones Prisma se aplican de forma controlada mediante el job manual `workflow_dispatch` (`migrate-prisma` en `.github/workflows/backend-ci.yml`) o vía `kubectl port-forward` contra el servicio PostgreSQL correspondiente (ver [docs/MIGRACIONES_PRISMA.md](docs/MIGRACIONES_PRISMA.md)). En producción sobre **Kubero UCT** (`https://ojociudadano.inf.uct.cl`, rama `main`), los contenedores backend pueden ejecutar `prisma migrate deploy` al iniciar cuando `RUN_MIGRATIONS=true`.

### 7. Cargar Seed de Ciudadanos Demo (#151)
```bash
cd web/backend/apps/auth-usuarios

# Crea/actualiza el admin, los roles y los ciudadanos demo de forma idempotente
npx prisma db seed
```
> Los usuarios demo, sus UUIDs fijos y la variable `DEMO_CITIZEN_PASSWORD` se detallan en [docs/MIGRACIONES_PRISMA.md](docs/MIGRACIONES_PRISMA.md#5-seed-de-ciudadanos-demo-issue-151). **Para ejecutar el seed contra el entorno remoto de producción/Kubernetes (UCT), DEBE realizarse desde la máquina local** abriendo un túnel con `kubectl port-forward svc/postgres-auth-svc 5432:5432 -n student-daalvarez` (debido a la ausencia intencional de herramientas de desarrollo como `prisma`, `node` o `ts-node` dentro del contenedor de producción).

### 8. Cargar Seed de Incidentes Demo (#152 y #322)
```bash
cd web/backend/apps/incidentes

# Requiere que el seed de ciudadanos demo (#151) ya se haya ejecutado
npx prisma db seed
```
> Crea **34 incidentes georreferenciados** (10 base de #152 + 24 ampliados de #322) en Temuco, Padre Las Casas, Villarrica, Pucón, Lautaro, Angol y Nueva Imperial, asociados a los ciudadanos demo de #151. Es idempotente, trata los catálogos como solo lectura (valida que existan los 5 estados y las 8 categorías, abortando sin escribir si faltan) y valida los usuarios en `DATABASE_URL_AUTH` antes de escribir, derivando la prioridad desde `prioridadBase` de la categoría vigente. **Para ejecutar el seed contra el entorno remoto de producción/Kubernetes (UCT), DEBE realizarse desde la máquina local** abriendo túneles con `kubectl port-forward` (`postgres-incidentes-svc` y `postgres-auth-svc`). El detalle completo está en [docs/MIGRACIONES_PRISMA.md](docs/MIGRACIONES_PRISMA.md#6-seed-de-incidentes-demo-issue-152).

### 9. Ejecución en Modo Desarrollo
Puedes iniciar cada servicio de forma individual según se requiera:

```bash
# API Gateway
npm run start:dev api-gateway

# Microservicio de Autenticación y Usuarios
npm run start:dev auth-usuarios

# Microservicio de Incidentes
npm run start:dev incidentes

# Microservicio de Notificaciones
npm run start:dev notificaciones
```

### 10. Pruebas y Calidad de Código
```bash
# Ejecutar suite de pruebas unitarias
npm test

# Ejecutar análisis estático (Linter)
npm run lint
```

---

## Documentación de Arquitectura y Gestión de Sprint

### Gestión y Cierre de Sprints
* **Acta de Cierre del Sprint 2 (#161):** [docs/ACTA_CIERRE_SPRINT_2.md](docs/ACTA_CIERRE_SPRINT_2.md)
* **Informe Final del Sprint 2 (#160):** [docs/INFORME_FINAL_SPRINT_2.md](docs/INFORME_FINAL_SPRINT_2.md)

### Arquitectura y Convenciones Técnicas
* **Convenciones y Arquitectura de Backend:** [docs/CONVENCIONES_ARQUITECTURA.md](docs/CONVENCIONES_ARQUITECTURA.md)
* **ADR-001 — Continuidad del Versionado `/api/v1` (#126):** [docs/ADR_VERSIONADO_API_V1.md](docs/ADR_VERSIONADO_API_V1.md)
* **Checklist de Revisión Cruzada de Pull Requests (#159):** [docs/CHECKLIST_REVISION_CRUZADA_PR.md](docs/CHECKLIST_REVISION_CRUZADA_PR.md)
* **Estrategia de Despliegue Web en Kubernetes UCT (#128):** [docs/ESTRATEGIA_DESPLIEGUE_WEB_K8S.md](docs/ESTRATEGIA_DESPLIEGUE_WEB_K8S.md)
* **Configuración de Orígenes CORS y URLs por Entorno (#127):** [docs/CONFIGURACION_ENTORNOS_CORS.md](docs/CONFIGURACION_ENTORNOS_CORS.md)
* **Migraciones de Base de Datos con Prisma:** [docs/MIGRACIONES_PRISMA.md](docs/MIGRACIONES_PRISMA.md)

### Contratos API y Operación del Frontend — Sprint 3
* **Filtros de incidentes por ciudad y comuna (#314, #315):** [docs/API_FILTROS_INCIDENTES.md](docs/API_FILTROS_INCIDENTES.md)
* **Actualizar perfil, subir avatar y cambiar contraseña (#325):** [docs/API_PERFIL_USUARIO.md](docs/API_PERFIL_USUARIO.md)
* **Marcar notificaciones como leídas (#327):** [docs/API_NOTIFICACIONES_LEIDAS.md](docs/API_NOTIFICACIONES_LEIDAS.md)
* **Despliegue y verificación del frontend en Kubernetes UCT y Kubero (#349, #350):** [docs/DESPLIEGUE_WEB_K8S_GHCR.md](docs/DESPLIEGUE_WEB_K8S_GHCR.md)
* **Evidencia detallada de validación del despliegue (#350):** [docs/VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md](docs/VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md)
* **Registro de revisión cruzada y CI — Sprint 3 (#356):** [docs/REVISION_CRUZADA_PR_SPRINT_3.md](docs/REVISION_CRUZADA_PR_SPRINT_3.md)

> **Postman:** la [colección Sprint 3](web/backend/postman/Ojo_Ciudadano_Sprint_3.postman_collection.json) (#347) verifica los contratos de registro, perfil y contraseña, filtros por ciudad y comuna, y notificaciones leídas descritos en estas referencias. Instrucciones de ejecución en [web/backend/postman/README.md](web/backend/postman/README.md). La colección del Sprint 2 se conserva en el mismo directorio.
