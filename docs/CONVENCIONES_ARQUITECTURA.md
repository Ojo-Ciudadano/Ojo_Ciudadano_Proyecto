# Guía de Convenciones y Arquitectura - Ojo Ciudadano

**Responsable:** Martín Maier  
**Actualizado por:** Bernardo Sandoval (Issue #394: Clean Architecture, repositorios y puertos)<br>
**Tarea:** MM-02 — Definir la estructura modular y las convenciones de carpetas  
**Proyecto:** Ojo Ciudadano  
**Versión:** 1.6.0 — Sprint 3 (Clean Architecture)

---

## 1. Visión y Enfoque Arquitectónico Global

El sistema **Ojo Ciudadano** sigue una arquitectura en capas distribuida, coordinada entre la plataforma web (2° Año) y la aplicación móvil (4° Año):

```text
Ojo_Ciudadano_Proyecto/           # Raíz del repositorio
├── docs/                         # Documentación transversal de arquitectura y contratos
├── mobile/                       # Aplicación Móvil Android (4° Año - Kotlin / GPS + Cámara)
└── web/                          # Plataforma Web y Backend de Microservicios
    ├── frontend/                 # Plataforma Web de Gestión (2° Año - React + Vite + Leaflet)
    └── backend/                  # Monorepo NestJS con API Gateway y Microservicios
```

### Capas del Sistema (según Diagrama Oficial de Arquitectura):

1. **Capa 1: Capa de Presentación (Clientes)**:
   * **Aplicación Móvil Android (4° Año)**: Desarrollada en Kotlin con captura de GPS nativo y cámara para reportes en terreno. Consume el API Gateway mediante HTTPS / REST / JSON con autenticación JWT.
   * **Plataforma Web de Gestión (2° Año)**: Desarrollada en React + TypeScript con Vite, React Router, interfaz en MUI o Tailwind y visualización cartográfica con **React-Leaflet**.
2. **Capa 2: Capa de Integración / API Común (`api-gateway`)**:
   * **API Gateway**: Desarrollado en NestJS + TypeScript.
   * Punto único de entrada para Web y Móvil.
   * Responsabilidades: Enrutamiento proxy hacia microservicios de negocio, validación de JWT + Roles, Documentación interactiva Swagger / OpenAPI y formateo uniforme de errores.
3. **Capa 3: Servicios de Negocio (Backend)**:
   * **Microservicio de Auth/Usuarios** (Puerto `3001`): Registro, autenticación, hash de contraseñas, roles y permisos.
   * **Microservicio de Incidentes** (Puerto `3002`): Gestión del ciclo de vida de incidentes, categorías, georreferenciación e integración con mapas OpenStreetMap.
   * **Microservicio de Notificaciones** (Puerto `3003`): Envíos de notificaciones, alertas y mensajería de eventos.
4. **Capa 4: Datos / Persistencia**:
   * **Patrón Database-per-Service**: Cada microservicio cuenta con su propia base de datos PostgreSQL independiente (PostgreSQL 16 en Docker Compose para desarrollo local).
   * **ORM**: **Prisma 7** con `@prisma/adapter-pg` en cada microservicio.
   * **Almacenamiento de Archivos (Evidencias/Fotos)**: Supabase Storage para almacenamiento de archivos multimedia y fotografías de incidentes.
5. **Capa 5: Servicios Externos**:
   * **OpenStreetMap Foundation**: Servicio de mapas base y datos cartográficos consumido por la plataforma Web (vía React-Leaflet) y el microservicio de incidentes.
   * **GPS del Dispositivo**: Ubicación capturada directamente desde el hardware Android.

---

## 2. Estructura de Directorios del Backend (`web/backend/` — Clean Architecture)

Cada microservicio dentro de `web/backend/apps/` organiza su carpeta `src/` en las 4 capas de **Arquitectura Limpia (Clean Architecture)**:

* **`domain/`**: Entidades, reglas de negocio puras, constantes y contratos de repositorio; no depende de aplicación ni infraestructura.
* **`application/`**: Casos de uso (`services/`), puertos para dependencias externas (`ports/`), contratos de transferencia (`dto/`) y transformadores (`mappers/`). Los servicios no importan `PrismaService` ni `@prisma/client`.
* **`infrastructure/`**: Adaptadores técnicos que implementan repositorios y puertos: persistencia Prisma (`persistence/repositories/` y `persistence/prisma/`), almacenamiento Supabase (`storage/`), clientes HTTP (`clients/`), seguridad/JWT (`security/`) y configuración (`config/`).
* **`presentation/`**: Puntos de entrada HTTP (`controllers/`) y filtros globales de excepciones (`filters/`).

```text
web/
├── frontend/                     # Plataforma Web React (Vite + React-Leaflet)
└── backend/                      # Monorepo NestJS
    ├── docker-compose.yml        # 3 Contenedores PostgreSQL independientes
    ├── package.json              # Dependencias compartidas y scripts del monorepo
    ├── tsconfig.json             # Configuración global de TypeScript
    │
    └── apps/
        ├── api-gateway/          # Gateway y orquestación de rutas (Puerto 3000)
        │   ├── src/
        │   │   ├── domain/
        │   │   │   ├── entities/             # authenticated-user.entity.ts
        │   │   │   └── roles/                # role.enum.ts
        │   │   ├── application/
        │   │   │   ├── dto/                  # login.dto.ts, register.dto.ts
        │   │   │   └── services/             # api-gateway.service.ts, auth.service.ts, proxy.service.ts
        │   │   ├── infrastructure/
        │   │   │   ├── config/               # cors.config.ts, swagger.config.ts
        │   │   │   └── security/             # jwt-auth.guard.ts, roles.guard.ts, roles.decorator.ts
        │   │   ├── presentation/
        │   │   │   ├── controllers/          # api-gateway.controller.ts, auth.controller.ts, proxy.controller.ts
        │   │   │   └── filters/              # http-exception.filter.ts
        │   │   ├── api-gateway.module.ts
        │   │   └── main.ts
        │   ├── test/             # Pruebas e2e del gateway
        │   └── tsconfig.app.json
        │
        ├── auth-usuarios/        # Microservicio de Autenticación y Usuarios (Puerto 3001)
        │   ├── prisma.config.ts  # Configuración Prisma 7 (DATABASE_URL_AUTH)
        │   ├── prisma/
        │   │   ├── schema.prisma # Modelos: Usuario, Rol, UsuarioRol
        │   │   └── migrations/   # Historial de migraciones SQL
        │   ├── src/
        │   │   ├── domain/
        │   │   │   ├── entities/             # usuario.entity.ts
        │   │   │   ├── repositories/         # usuarios.repository.ts
        │   │   │   └── roles/                # role.enum.ts
        │   │   ├── application/
        │   │   │   ├── dto/                  # create-usuario.dto.ts, login.dto.ts, listar-usuarios.dto.ts, etc.
        │   │   │   ├── ports/                # usuarios.repository.port.ts, password-hasher.port.ts, access-token-generator.port.ts
        │   │   │   └── services/             # auth.service.ts, usuarios.service.ts
        │   │   ├── infrastructure/
        │   │   │   ├── persistence/
        │   │   │   │   ├── prisma/           # prisma.service.ts, prisma.module.ts
        │   │   │   │   └── repositories/     # prisma-usuarios.repository.ts
        │   │   │   └── security/             # bcrypt-password-hasher.ts, jwt-access-token-generator.ts, jwt.strategy.ts, roles.guard.ts, roles.decorator.ts
        │   │   ├── presentation/
        │   │   │   ├── controllers/          # auth.controller.ts, usuarios.controller.ts
        │   │   │   └── filters/              # http-exception.filter.ts
        │   │   ├── auth-usuarios.module.ts
        │   │   └── main.ts
        │   ├── test/
        │   └── tsconfig.app.json
        │
        ├── incidentes/           # Microservicio de Incidentes (Puerto 3002)
        │   ├── prisma.config.ts  # Configuración Prisma 7 (DATABASE_URL_INCIDENTES)
        │   ├── prisma/
        │   │   ├── schema.prisma # Modelos: Incidente, Categoria, Evidencia, Ubicacion
        │   │   └── migrations/
        │   ├── src/
        │   │   ├── domain/
        │   │   │   ├── entities/             # incidente.entity.ts
        │   │   │   ├── estado/               # transiciones-incidente.constants.ts
        │   │   │   ├── prioridad/            # prioridad.constants.ts
        │   │   │   ├── repositories/         # incidentes.repository.ts, categorias.repository.ts, evidencias.repository.ts
        │   │   │   └── roles/                # role.enum.ts
        │   │   ├── application/
        │   │   │   ├── dto/                  # create-incidente.dto.ts, update-estado.dto.ts, etc.
        │   │   │   ├── mappers/              # incidente.mapper.ts, evidencia.mapper.ts, etc.
        │   │   │   ├── ports/                # incidentes.repository.port.ts, categorias.repository.port.ts, evidencias.repository.port.ts, evidencias-storage.port.ts, auth-usuarios.port.ts, incidentes-notificaciones.port.ts
        │   │   │   └── services/             # incidentes.service.ts, categorias.service.ts, evidencias.service.ts
        │   │   ├── infrastructure/
        │   │   │   ├── clients/              # auth-usuarios.client.ts, incidentes-notificaciones.client.ts
        │   │   │   ├── persistence/
        │   │   │   │   ├── prisma/           # prisma.service.ts, prisma.module.ts
        │   │   │   │   └── repositories/     # prisma-incidentes.repository.ts, prisma-categorias.repository.ts, prisma-evidencias.repository.ts
        │   │   │   ├── security/             # jwt-auth.guard.ts, roles.guard.ts, current-user.decorator.ts
        │   │   │   └── storage/              # storage.service.ts, storage.module.ts
        │   │   ├── presentation/
        │   │   │   ├── controllers/          # incidentes.controller.ts, categorias.controller.ts, evidencias.controller.ts
        │   │   │   └── filters/              # http-exception.filter.ts
        │   │   ├── incidentes.module.ts
        │   │   └── main.ts
        │   ├── test/
        │   └── tsconfig.app.json
        │
        └── notificaciones/       # Microservicio de Notificaciones (Puerto 3003)
            ├── prisma.config.ts  # Configuración Prisma 7 (DATABASE_URL_NOTIFICACIONES)
            ├── prisma/
            │   ├── schema.prisma # Modelo: Notificacion
            │   └── migrations/
            ├── src/
            │   ├── domain/
            │   │   ├── entities/             # notificacion.entity.ts
            │   │   ├── repositories/         # notificaciones.repository.ts
            │   │   └── notificacion/         # notificacion.constants.ts
            │   ├── application/
            │   │   ├── dto/                  # create-notificacion.dto.ts
            │   │   ├── ports/                # notificaciones.repository.port.ts
            │   │   └── services/             # notificaciones.service.ts
            │   ├── infrastructure/
            │   │   ├── persistence/
            │   │   │   ├── prisma/           # prisma.service.ts, prisma.module.ts
            │   │   │   └── repositories/     # prisma-notificaciones.repository.ts
            │   │   └── security/             # jwt-auth.guard.ts
            │   ├── presentation/
            │   │   ├── controllers/          # notificaciones.controller.ts
            │   │   └── filters/              # http-exception.filter.ts
            │   ├── notificaciones.module.ts
            │   └── main.ts
            ├── test/
            └── tsconfig.app.json
```

---

## 3. Convenciones de Nombres y Archivos

Para garantizar coherencia y legibilidad transversal en el equipo:

### 3.1 Nomenclatura de Archivos
* Todo en **kebab-case**, con sufijo descriptivo de su rol en NestJS:
  * Controladores: `<nombre>.controller.ts` (ej. `usuarios.controller.ts`)
  * Servicios: `<nombre>.service.ts` (ej. `usuarios.service.ts`)
  * Módulos: `<nombre>.module.ts` (ej. `usuarios.module.ts`)
  * DTOs: `<accion>-<nombre>.dto.ts` (ej. `create-usuario.dto.ts`, `login.dto.ts`)
  * Mappers: `<nombre>.mapper.ts` (ej. `incidente.mapper.ts`)
  * Filtros: `<nombre>.filter.ts` (ej. `http-exception.filter.ts`)
  * Guards: `<nombre>.guard.ts` (ej. `jwt-auth.guard.ts`, `roles.guard.ts`)
  * Decoradores: `<nombre>.decorator.ts` (ej. `roles.decorator.ts`, `current-user.decorator.ts`)
  * Pruebas: `<nombre>.<tipo>.spec.ts` (ej. `usuarios.controller.spec.ts`)

### 3.2 Nomenclatura de Código
* **Clases**: `PascalCase` con sufijo de tipo: `UsuariosController`, `AuthService`, `CreateIncidenteDto`.
* **Métodos y Funciones**: `camelCase` con verbos de acción: `findById()`, `create()`, `validateUser()`.
* **Variables y Propiedades**: `camelCase`: `userId`, `createdAt`, `passwordHash`.
* **Constantes**: `UPPER_SNAKE_CASE`: `JWT_SECRET`, `DEFAULT_PAGE_LIMIT`.
* **Interfaces y Tipos**: `PascalCase` descriptivos sin prefijo `I`: `UserPayload`, `IncidentFilter`.

---

## 4. Estructura Interna por Capas (Clean Architecture)

Cada microservicio debe respetar la siguiente división estricta de responsabilidades entre sus capas:

1. **Capa de Presentación (`presentation/controllers/*.controller.ts`, `presentation/filters/*.filter.ts`)**:
   * Responsabilidad exclusiva de manejar peticiones HTTP, recibir y responder JSON, definir códigos de estado (`@HttpCode`) y delegar la ejecución a la capa de Aplicación (`application/services/`).
   * **No contiene lógica de negocio ni consultas directas a base de datos.**

2. **Capa de Aplicación (`application/services/*.service.ts`, `application/dto/*.dto.ts`, `application/mappers/*.mapper.ts`)**:
   * Contiene los casos de uso del sistema, validaciones de aplicación, contratos de entrada/salida (`DTOs` decorados con `class-validator`) y mapeo de respuestas (`mappers`).
   * No interactúa directamente con objetos de transporte HTTP (`Request`, `Response`).

3. **Capa de Dominio (`domain/`)**:
   * Contiene las reglas e invariantes de negocio puras (por ejemplo, la matriz de transiciones válidas de estado de un incidente y las cotas de la escala de prioridad).
   * Declara los contratos de repositorio (`domain/repositories/`) en términos de entidades y tipos del dominio, sin depender de persistencia ni de frameworks.

4. **Capa de Infraestructura (`infrastructure/`)**:
   * Implementa los contratos del dominio y los puertos de aplicación mediante adaptadores Prisma, almacenamiento de objetos (`storage/`), clientes HTTP externos (`clients/`), seguridad JWT (`security/`) y configuración técnica (`config/`).

### Flujo de dependencias

Las dependencias apuntan hacia el dominio; los módulos de NestJS conectan cada puerto con su adaptador mediante tokens:

```text
Controller → Service → Puerto de aplicación / Contrato de repositorio de dominio
          → Repositorio Prisma → PrismaService → Base de datos
```

Para integraciones externas, el adaptador correspondiente sustituye al adaptador Prisma:

```text
Service → Puerto de aplicación → Cliente HTTP / Storage → Servicio externo
```

El puerto y el repositorio de dominio cumplen funciones distintas. Por ejemplo, `domain/repositories/incidentes.repository.ts` define el contrato `IncidentesRepository` y los tipos de dominio que intercambia; `application/ports/incidentes.repository.port.ts` exporta el token `INCIDENTES_REPOSITORY` que NestJS utiliza para inyectar una implementación. No son contratos duplicados: `IncidentesService` depende del token y del tipo del dominio, `PrismaIncidentesRepository` implementa el contrato y el módulo enlaza el token con ese adaptador.

La aplicación no conoce `PrismaService`, Prisma Client, Express ni los detalles de HTTP externos. Las implementaciones concretas y su registro con tokens pertenecen a infraestructura y al módulo del microservicio.

### 4.1 Trazabilidad del Diagrama de Casos de Uso hacia las Capas de Clean Architecture

Cada caso de uso del **Diagrama Oficial de Casos de Uso** (actores **Ciudadano** y **Administrador**) se mapea explícitamente hacia las 4 capas del microservicio responsable:

#### A. Actor: Ciudadano (`Role.CIUDADANO`)

| Caso de Uso (y relaciones UML) | Microservicio | `presentation/` (Controller) | `application/` (Service / DTO / Mapper) | `domain/` / puertos / adaptadores |
| :--- | :---: | :--- | :--- | :--- |
| **Iniciar sesión** | `auth-usuarios` | `AuthController.login` (`POST /auth/login`) | `AuthService.login`, `LoginDto` | `Role`, puerto `AccessTokenGenerator`, `JwtAccessTokenGenerator`, `PrismaUsuariosRepository` |
| **Crear reporte**<br>• `<<include>>` Seleccionar categoría<br>• `<<include>>` Ingresar descripción<br>• `<<include>>` Registrar ubicación<br>• `<<extend>>` Obtener ubicación GPS | `incidentes` | `IncidentesController.create` (`POST /incidentes`) | `IncidentesService.create`, `CreateIncidenteDto`, `UbicacionDto`, `toIncidenteResponse` | `IncidentesRepository`, `PrismaIncidentesRepository` (`Incidente`, `Ubicacion`, `HistorialEstado`) |
| **Adjuntar fotografía/evidencia** (`<<extend>>` de Crear reporte) | `incidentes` | `EvidenciasController.subirEvidencia` (`POST /incidentes/:id/evidencias`) | `EvidenciasService.subirEvidencia`, `EvidenciaResponseDto`, `evidencia.mapper.ts` | Puerto `EvidenciasStoragePort`, `StorageService`, `EvidenciasRepository`, `PrismaEvidenciasRepository` |
| **Consultar mis reportes** y **Consultar estado del reporte**<br>• `<<extend>>` Ver detalle de mi reporte<br>• `<<extend>>` Ver historial del reporte | `incidentes` | `IncidentesController.findAll` (`GET /incidentes?usuarioReportaId=...`), `findOne` (`GET /incidentes/:id`), `findHistorial` (`GET /incidentes/:id/historial`) | `IncidentesService.findAll`, `findOne`, `findHistorial`, `toIncidenteDetalleResponse`, `toHistorialEstadoResponse` | `IncidentesRepository`, `PrismaIncidentesRepository` |
| **Consultar notificaciones** | `notificaciones` | `NotificacionesController.obtenerMisNotificaciones` (`GET /notificaciones`) | `NotificacionesService.obtenerMisNotificaciones`, `NotificacionResponseDto` | `NOTIFICACION_LEIDA_DEFAULT`, `JwtAuthGuard`, `NotificacionesRepository`, `PrismaNotificacionesRepository` |
| **Gestionar perfil** | `auth-usuarios` | `UsuariosController.obtenerMiPerfil` (`GET /usuarios/me`) | `UsuariosService.obtenerPerfilPorId`, `PerfilUsuarioDto` | `JwtStrategy`, `UsuariosRepository`, `PrismaUsuariosRepository` |

#### B. Actor: Administrador (`Role.ADMIN`)

| Caso de Uso (y relaciones UML) | Microservicio | `presentation/` (Controller) | `application/` (Service / DTO / Mapper) | `domain/` / puertos / adaptadores |
| :--- | :---: | :--- | :--- | :--- |
| **Iniciar sesión** | `auth-usuarios` | `AuthController.login` (`POST /auth/login`) | `AuthService.login`, `LoginDto` | `Role.ADMIN`, puerto `AccessTokenGenerator`, `JwtAccessTokenGenerator`, `PrismaUsuariosRepository` |
| **Consultar incidentes**<br>• `<<extend>>` Filtrar incidentes<br>• `<<extend>>` Ver detalle del incidente<br>• `<<extend>>` Consultar historial | `incidentes` | `IncidentesController.findAll` (`GET /incidentes`), `findOne` (`GET /incidentes/:id`), `findHistorial` (`GET /incidentes/:id/historial`) | `IncidentesService.findAll`, `FindIncidentesQueryDto`, `findOne`, `findHistorial` | `IncidentesRepository`, `PrismaIncidentesRepository`, `RolesGuard` (`Role.ADMIN`) |
| **Validar antecedentes**<br>• `<<include>>` Ver detalle del incidente | `incidentes` | `IncidentesController.findOne` (`GET /incidentes/:id`), `EvidenciasController.listarPorIncidente` (`GET /incidentes/:id/evidencias`) | `IncidentesService.findOne`, `EvidenciasService.listarPorIncidente`, `toIncidenteDetalleResponse` | `EvidenciasRepository`, puerto `EvidenciasStoragePort`, `StorageService` |
| **Cambiar estado del incidente** y **Agregar observaciones** | `incidentes` | `IncidentesController.updateEstado` (`PATCH /incidentes/:id/estado`) | `IncidentesService.updateEstado`, `UpdateEstadoDto` (`nuevoEstado`, `observacion`) | `domain/estado/transiciones-incidente.constants.ts` (`esTransicionPermitida`), `IncidentesRepository`, puerto `IncidentesNotificacionesPort` |
| **Priorizar incidente**<br>• `<<include>>` Aplicar reglas de priorización | `incidentes` | `IncidentesController.updatePrioridad` (`PATCH /incidentes/:id/prioridad`) | `IncidentesService.updatePrioridad`, `UpdatePrioridadDto` | `IncidentesRepository`, `PrismaIncidentesRepository`, reglas de `domain/prioridad/` |
| **Asignar responsable** y **Supervisar asignaciones**<br>• `<<include>>` Sugerir responsable según reglas<br>• `<<extend>>` Reasignar incidente | `incidentes` | `IncidentesController.asignarResponsable` (`PATCH /incidentes/:id/asignacion`) | `IncidentesService.asignarResponsable`, `AsignarResponsableDto`, `toAsignacionResponse` | Puerto `AuthUsuariosPort`, puerto `IncidentesNotificacionesPort`, `IncidentesRepository` |
| **Ver avance de reportes abiertos** y **Ver estadísticas** | `incidentes` | `IncidentesController.findAll` (`GET /incidentes`) | `IncidentesService.findAll`, `FindIncidentesQueryDto` | `domain/estado/transiciones-incidente.constants.ts` |
| **Gestionar usuarios** | `auth-usuarios` | `UsuariosController.findAll` (`GET /usuarios`), `actualizarRol` (`PATCH /usuarios/:id/rol`) | `UsuariosService.findAll`, `actualizarRolUsuario`, `UpdateUsuarioRolDto` | `domain/roles/role.enum.ts` (`Role.ADMIN`), `RolesGuard`, `UsuariosRepository`, `PrismaUsuariosRepository` |
| **Gestionar categorías de emergencias**, **estados del flujo** y **reglas de priorización/asignación** | `incidentes` | `CategoriasController` (`GET /categorias`, `POST /categorias`) | `CategoriasService.findAll`, `create` | `CategoriasRepository`, `PrismaCategoriasRepository`, reglas de `domain/estado/` y `domain/prioridad/` |

---

## 5. Estándar de Respuestas y Errores (MM-03 / MM-04)

Todos los servicios y el API Gateway deben responder los errores con una estructura JSON homogénea:

```json
{
  "statusCode": 400,
  "timestamp": "2026-09-11T10:00:00.000Z",
  "path": "/api/v1/auth/login",
  "error": "Bad Request",
  "message": "El correo electrónico no tiene un formato válido"
}
```

* **`statusCode`**: Código numérico HTTP (`400`, `401`, `403`, `404`, `500`).
* **`timestamp`**: Marca de tiempo ISO-8601 del momento del error.
* **`path`**: URL de la petición recibida.
* **`error`**: Nombre canónico del error HTTP.
* **`message`**: Detalle del error entendible por el frontend o cliente, o arreglo de mensajes en fallas de validación.

---

## 6. Persistencia y Bases de Datos (Docker & Prisma 7)

### 6.1 Contenedores PostgreSQL Locales (`docker-compose.yml`)
Cada microservicio opera con su propia base de datos aislada en PostgreSQL 16:
* **`postgres-auth-usuarios`**: Puerto `5432:5432`, BD: `auth_usuarios`, Usuario: `auth_user`.
* **`postgres-incidentes`**: Puerto `5433:5432`, BD: `incidentes`, Usuario: `incidentes_user`.
* **`postgres-notificaciones`**: Puerto `5434:5432`, BD: `notificaciones`, Usuario: `notificaciones_user`.

Comando para inicializar la infraestructura local:
```bash
docker compose up -d
```

### 6.2 Configuración de Prisma 7
En Prisma 7, las fuentes de datos se gestionan mediante el archivo `prisma.config.ts` en la raíz de cada app, leyendo la URL de la base de datos desde el `.env` raíz mediante `dotenv`:

```typescript
// apps/<microservicio>/prisma.config.ts
import dotenv from "dotenv";
import path from "node:path";
import { defineConfig, env } from "prisma/config";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL_<SERVICIO>"),
  },
});
```

### 6.3 Almacenamiento de Evidencias (Supabase Storage)
* Las imágenes y evidencias de incidentes se almacenan en un bucket dedicado en **Supabase Storage**.
* La base de datos de `incidentes` almacena únicamente las URLs o identificadores del archivo generado por Supabase Storage, sin guardar binarios directamente en PostgreSQL.
* El modelo `Evidencia` persiste la metadata de cada evidencia (`clave_archivo`, `tipo_mime`, `tamano_archivo`, `fecha_creacion`) y la relaciona con su incidente mediante clave foránea. El detalle de los campos se documenta en [MIGRACIONES_PRISMA.md](MIGRACIONES_PRISMA.md).

### 6.4 Aplicación de Migraciones
* El pipeline CI/CD **no** aplica migraciones automáticamente: cada migración se ejecuta de forma manual con `npx prisma migrate deploy`.
* En el clúster UCT, PostgreSQL es un `ClusterIP`; el procedimiento completo (contexto de Kubernetes, `kubectl port-forward` hacia `postgres-incidentes-svc` y ejecución de la migración) está en [MIGRACIONES_PRISMA.md](MIGRACIONES_PRISMA.md).
* En desarrollo local se aplican las migraciones sobre los contenedores de `docker-compose.yml` (`postgres-incidentes` en el puerto `5433`).

---

## 7. Variables de Entorno Oficiales

* Cada microservicio y el monorepo deben configurarse mediante `.env` (guiados por los `.env.example`).
* **Puertos de Aplicación HTTP**:
  * `PORT=3000` ➔ `api-gateway`
  * `PORT=3001` ➔ `auth-usuarios`
  * `PORT=3002` ➔ `incidentes`
  * `PORT=3003` ➔ `notificaciones`
* **URLs de Bases de Datos Locales**:
  * `DATABASE_URL_AUTH="postgresql://auth_user:auth_password@localhost:5432/auth_usuarios"`
  * `DATABASE_URL_INCIDENTES="postgresql://incidentes_user:incidentes_password@localhost:5433/incidentes"`
  * `DATABASE_URL_NOTIFICACIONES="postgresql://notificaciones_user:notificaciones_password@localhost:5434/notificaciones"`

---

## 8. Flujo Git y Revisión Cruzada de Pull Requests

* Toda funcionalidad, corrección o tarea documental del Sprint 3 se desarrolla en una rama `feature/<numero-issue>-<slug>` creada desde `integration` y se integra mediante Pull Request hacia `integration` vinculado con `Closes #<numero>`.
* Antes de aprobar y fusionar cualquier entrega, el revisor debe aplicar el [Checklist de Revisión Cruzada de Pull Requests (CHECKLIST_REVISION_CRUZADA_PR.md)](CHECKLIST_REVISION_CRUZADA_PR.md).
