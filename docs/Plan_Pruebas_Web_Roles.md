# Plan de Pruebas Web por Rol y Matriz de Permisos — Sprint 3 (base Sprint 2)

**Proyecto:** Ojo Ciudadano<br>
**Versión:** 1.6.0 — Sprint 3<br>
**Fecha:** 2 de diciembre de 2026<br>
**Responsable:** Bernardo Sandoval<br>
**Tarea / Issue:** #354 — Diseñar y ejecutar el plan de QA de la interfaz web del Sprint 3 (base: #155)
**Estado del documento:** Matriz de rutas y pendientes alineados con `App.tsx`, `navigation.ts` y las evidencias de Sprint 3.

---

## Control de Versiones

| Versión | Fecha | Autor | Descripción del cambio |
| :--- | :--- | :--- | :--- |
| `1.0.0` | 2026-10-31 | Bernardo Sandoval | Versión inicial del plan de pruebas Web por rol y matriz de permisos para Sprint 2 (#155). |
| `1.1.0` | 2026-12-01 | Bernardo Sandoval | Incorporación de casos Sprint 3 y registro del intento de ejecución local. |
| `1.2.0` | 2026-12-01 | Bernardo Sandoval | Actualización del alcance a Sprint 3, trazabilidad por caso y preparación de evidencias de ejecución. |
| `1.3.0` | 2026-12-01 | Bernardo Sandoval | Ejecución manual con cuentas Ciudadano y Administrador; resultados y capturas persistentes por caso. |
| `1.4.0` | 2026-12-01 | Bernardo Sandoval | Evidencia adicional y cierre de CP-WEB-10 y CP-NEG-05; identidad de la cuenta Ciudadano confirmada. |
| `1.5.0` | 2026-12-01 | Bernardo Sandoval | Revisión de evidencias; CP-NEG-05 vuelve a parcial por falta de una captura del formulario completo con GPS denegado; se identifican ambas cuentas ciudadanas en CP-WEB-10. |
| `1.6.0` | 2026-12-02 | Revisión de cierre Sprint 3 | Alineación de la matriz de rutas 2.1 con `App.tsx`/`navigation.ts`, actualización de paso 1 de `CP-WEB-14`, cierre de FRN-05 en sección 8 y aclaración de capturas `CP-WEB-12`/`CP-WEB-13`. |

---

## 1. Objetivo y Alcance

### 1.1 Objetivo
Mantener la matriz de permisos y los casos base del Sprint 2, y documentar y ejecutar los flujos de interfaz Web del Sprint 3 de **Ojo Ciudadano** con resultados y evidencias trazables:
1. El control de acceso para los roles vigentes (**Ciudadano** y **Administrador**).
2. La distinción entre solicitudes sin autenticación válida (`401 Unauthorized`) y solicitudes autenticadas sin permisos suficientes (`403 Forbidden`).
3. El cumplimiento de las restricciones de propiedad sobre recursos del usuario autenticado (perfil propio y notificaciones).
4. La separación entre la protección de navegación en el cliente Web (guards de rutas) y la autorización efectiva en el backend (API Gateway y microservicios).

### 1.2 Dependencias y Trazabilidad de Issues
| Referencia | Descripción | Relación con este Plan |
| :--- | :--- | :--- |
| **Issue #100** | Implementar autorización de endpoints protegidos para los roles Ciudadano y Administrador | Define las reglas de negocio y autorización real en el backend reflejadas en la matriz. |
| **Issue #118** | Consulta de perfil real y rol vigente desde `/api/v1/usuarios/me` | Base para verificar la identidad y roles reales al iniciar sesión o recargar la Web. |
| **Issue #130** | Navegación y protección de rutas Web según rol (`ADMIN` / `CIUDADANO`) | Define el comportamiento de los guards en el frontend y el rechazo de roles desconocidos. |
| **Issue #150** | Manejar errores `401` y `403` de forma visible en la Web | Define la invalidación de sesión ante `401` y la conservación de sesión/estado ante `403`. |
| **Issue #86** | API para subir, consultar y descargar evidencias fotográficas | Define las rutas, códigos y límites de tamaño de evidencias (M-17, M-18, M-21, M-22). |
| **Issue #106** | Evidencias en las respuestas de incidentes | Define el arreglo `evidencias` en las respuestas de incidentes (M-10, M-11). |
| **Issue #116** | Matriz de transiciones de estados de incidentes | Fuente única de las transiciones permitidas y del rechazo `409` (`docs/MATRIZ_TRANSICIONES_INCIDENTES.md`). |
| **ADR-001 (#126)** | Continuidad del versionado `/api/v1` | Reglas de compatibilidad de contratos vigentes durante los Sprints 2 y 3. |
| **BER-03** | Colección Postman de pruebas de API | Insumo complementario para pruebas de contrato en backend (fuera de alcance de este documento). |
| **BER-04** | Automatización del flujo E2E | Automatizará los escenarios críticos descritos en este plan. |
| **BER-08** | Informe de cierre de pruebas del Sprint 3 | Consolidará los resultados y evidencias de ejecución registrados en este plan. |

---

## 2. Diferenciación entre Acceso a Rutas Web y Autorización Backend

En la arquitectura de **Ojo Ciudadano**, la seguridad se evalúa en dos capas independientes que **no se sustituyen entre sí**:

1. **Capa de Presentación Web (React Router + Guards de Cliente - Issues #118, #130, #150):**
   * Controla qué vistas, menús (`Navbar`) y formularios se renderizan en el navegador.
   * Verifica la existencia de sesión activa mediante `useAuth` / `useSession` y valida que el usuario posea un rol reconocido (`CIUDADANO` o `ADMIN`) confirmado por `/api/v1/usuarios/me`.
   * **Propósito:** Experiencia de usuario (UX) y prevención de navegación accidental hacia pantallas fuera del rol.
2. **Capa de Integración y Servicios Backend (API Gateway + Microservicios - Issue #100):**
   * Valida criptográficamente el token JWT (`JwtAuthGuard`), extrae la identidad (`sub`) y los roles del token, y aplica el control de acceso por rol (`RolesGuard`) y propiedad antes de ejecutar cualquier operación en base de datos.
   * **Propósito:** Seguridad efectiva. Aunque un usuario manipule el estado local del navegador para mostrar un botón administrativo, el backend rechazará la petición con `403 Forbidden` (o `401 Unauthorized` si el token no es válido).

### 2.1 Matriz de Acceso a Rutas Web (Frontend)

> Matriz contrastada con `web/frontend/src/App.tsx` y `web/frontend/src/config/navigation.ts` (Sprint 3).

| Ruta Web | Vista / Funcionalidad | Sin Sesión (Anónimo) | Rol `CIUDADANO` | Rol `ADMIN` | Rol Desconocido / Sin Rol (#130) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/login` | Inicio de sesión | Permitido (`LoginPage`) | Redirige a `/` (`getInitialRouteForRoles`) | Redirige a `/dashboard` (`getInitialRouteForRoles`) | Limpia sesión y permanece en `/login` |
| `/registro` | Registro público ciudadano | Permitido (`RegisterPage`) | Redirige a `/` | Redirige a `/dashboard` | Limpia sesión y permanece en `/registro` |
| `/` | Inicio / Feed ciudadano con filtros | Redirige a `/login` (`ProtectedRoute`) | Permitido (`HomePage`) | Redirige a `/dashboard` (`RoleGuard`) | Limpia sesión y redirige a `/login` |
| `/reportes/nuevo` | Formulario de creación de reporte | Redirige a `/login` | Permitido (`NuevoIncidentePage`) | **Bloqueado por Guard** (Redirige a `/dashboard`) | Limpia sesión y redirige a `/login` |
| `/dashboard` | Inicio / Panel administrativo | Redirige a `/login` | **Bloqueado por Guard** (Redirige a `/`) | Permitido (`DashboardPage`) | Limpia sesión y redirige a `/login` |
| `/incidentes` | Gestión administrativa de incidentes | Redirige a `/login` | **Bloqueado por Guard** (Redirige a `/`) | Permitido (`IncidentesPage`) | Limpia sesión y redirige a `/login` |
| `/incidentes/:id` | Detalle de incidente e historial | Redirige a `/login` | Permitido (Solo lectura y visor de evidencias) | Permitido (Incluye estado, prioridad y asignación) | Limpia sesión y redirige a `/login` |
| `/mapa` | Mapa territorial georreferenciado | Redirige a `/login` | Permitido (`IncidentMapPage`) | Permitido (`IncidentMapPage`) | Limpia sesión y redirige a `/login` |
| `/notificaciones` | Bandeja de notificaciones propias | Redirige a `/login` | Permitido (Solo notificaciones propias) | Permitido (Solo notificaciones propias) | Limpia sesión y redirige a `/login` |
| `/perfil` | Perfil y contraseña del usuario | Redirige a `/login` | Permitido (`PerfilPage`) | Permitido (`PerfilPage`) | Limpia sesión y redirige a `/login` |
| `/usuarios` | Gestión de usuarios y cambio de roles *(la ruta duplicada `/admin` fue retirada en PR #453)* | Redirige a `/login` | **Bloqueado por Guard** (Redirige a `/` sin cerrar sesión) | Permitido (`UsuariosPage`) | Limpia sesión y redirige a `/login` |

---

## 3. Matriz de Permisos por Endpoint y Operación (Backend #100 + Web #150)

### 3.1 Criterio de Códigos HTTP de Seguridad
- **`401 Unauthorized` (Autenticación inválida):** Se produce cuando la solicitud no incluye cabecera `Authorization: Bearer <token>`, el token está mal formado, su firma no coincide o ha expirado.
  * *Efecto en la Web (#150):* Limpia `access_token` y `user` en `localStorage` (si pertenece a la sesión actual), actualiza `AuthContext`, evita alertas repetidas en ráfagas simultáneas y redirige a `/login` informando que la sesión expiró. Excepción: `POST /api/v1/auth/login` muestra error de credenciales sin redirigir.
- **`403 Forbidden` (Permisos insuficientes):** Se produce cuando el token JWT es válido, pero el rol del usuario no está autorizado para el endpoint o intenta acceder/modificar un recurso ajeno.
  * *Efecto en la Web (#150):* **Conserva la sesión activa**, muestra una notificación visible de falta de permisos y rechaza la promesa para que la pantalla mantenga el último dato confirmado sin reintentar escrituras.
- **`409 Conflict` (Transición de estado prohibida):** Se produce cuando un `ADMIN` solicita un cambio de estado que la matriz de `docs/MATRIZ_TRANSICIONES_INCIDENTES.md` (#116) prohíbe, incluido pasar al mismo estado. El incidente no se modifica ni se registra un cambio en el historial.

### 3.2 Matriz Detallada de Endpoints (`/api/v1`)

| ID | Servicio | Método y Ruta (`/api/v1/...`) | Operación | Sin Sesión (Anónimo) | Rol `CIUDADANO` | Rol `ADMIN` | Restricción de Propiedad / Regla de Negocio | Issue / Cobertura |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **M-01** | Auth | `POST /auth/register` | Registro de cuenta ciudadana | `201 Created` (`400` inválido, `409` duplicado) | `201 Created` | `201 Created` | Asigna rol `CIUDADANO` por defecto; no expone `passwordHash`. | Sprint 1 / #100 |
| **M-02** | Auth | `POST /auth/login` | Inicio de sesión y emisión de JWT | `200 OK` (`401` credenciales inválidas) | `200 OK` | `200 OK` | En `401` la Web mantiene al usuario en `/login` sin bucle (#150). | Sprint 1 / #150 |
| **M-03** | Usuarios | `GET /usuarios/me` | Obtener perfil y roles vigentes | `401 Unauthorized` | `200 OK` (Propio) | `200 OK` (Propio) | **Propiedad estricta:** Resuelve exclusivamente el usuario del `sub` del JWT (#118). | #118, #130 |
| **M-04** | Usuarios | `GET /usuarios` | Listar usuarios (paginado, filtro opcional `rol`) | `401 Unauthorized` | `403 Forbidden` | `200 OK` (`400` parámetros inválidos) | Exclusivo para administración de cuentas; respuesta `{ data, meta }` sin `passwordHash`. | #121, #100 |
| **M-05** | Usuarios | `PATCH /usuarios/:id/rol` | Modificar rol de un usuario (`CIUDADANO` / `ADMIN`) | `401 Unauthorized` | `403 Forbidden` | `200 OK` (auto-degradación: **por definir en #122**) | Cambio de rol restringido al `ADMIN`. | #122 |
| **M-07** | Categorías | `GET /categorias` | Listar categorías de incidentes | `401 Unauthorized` | `200 OK` | `200 OK` | Requerido para formulario de creación y filtros en Web. | #100 |
| **M-08** | Categorías | `POST /categorias` | Crear nueva categoría | `401 Unauthorized` | `403 Forbidden` | `201 Created` | Solo `ADMIN` puede administrar el catálogo de categorías. | #100 |
| **M-09** | Categorías | `PATCH /categorias/:id` | Actualizar categoría existente | `401 Unauthorized` | `403 Forbidden` | `200 OK` | Solo `ADMIN`. | #100 |
| **M-10** | Incidentes | `GET /incidentes` | Consultar listado de incidentes (general y filtrado) | `401 Unauthorized` | `200 OK` | `200 OK` | Soporta filtro `?usuarioReportaId=<uuid>` para vista "Mis reportes". Cada incidente incluye `evidencias` (arreglo vacío si no tiene). | #100, #106 |
| **M-11** | Incidentes | `GET /incidentes/:id` | Consultar detalle de un incidente | `401 Unauthorized` | `200 OK` (`404` inexistente) | `200 OK` (`404` inexistente) | Incluye categoría, estado actual, ubicación y `evidencias` asociadas (metadata y `url` relativa, sin datos de Storage). | #100, #106 |
| **M-12** | Incidentes | `POST /incidentes` | Crear un nuevo reporte de incidente | `401 Unauthorized` | `201 Created` (`400` DTO inválido) | `201 Created` (`400` DTO inválido) | **Propiedad:** el reporte debe quedar vinculado al usuario autenticado y con estado inicial `Nuevo` (`orden: 1`). Verificación específica en `CP-NEG-07`. | #100 |
| **M-13** | Incidentes | `PATCH /incidentes/:id/estado` | Cambiar estado del incidente | `401 Unauthorized` | `403 Forbidden` | `200 OK` (`409` transición prohibida) | **Regla de negocio:** solo transiciones de `docs/MATRIZ_TRANSICIONES_INCIDENTES.md` (#116); el cambio exitoso registra historial y el rechazo `409` no. | #116, #117 |
| **M-14** | Incidentes | `PATCH /incidentes/:id/prioridad` | Modificar prioridad de un incidente | `401 Unauthorized` | `403 Forbidden` | `200 OK` (`400` fuera de rango) | Solo `ADMIN` puede recalificar la prioridad operativa. | #124 |
| **M-15** | Incidentes | `PATCH /incidentes/:id/asignacion` | Asignar o reasignar responsable | `401 Unauthorized` | `403 Forbidden` | `200 OK` (responsable inválido: **por definir en #123**) | El responsable asignado debe existir y ser válido para gestión. | #123 |
| **M-16** | Incidentes | `GET /incidentes/:id/historial` | Consultar historial de cambios de estado/asignación | `401 Unauthorized` | **Por definir en #120** | `200 OK` | Permite auditar quién realizó cada transición y cuándo. | #120 |
| **M-17** | Evidencias | `POST /incidentes/:incidenteId/evidencias` (alias `POST /evidencias`) | Subir fotografía de evidencia (`multipart/form-data`) | `401 Unauthorized` (\*) | `201 Created` (`400` tipo no permitido, `404` incidente inexistente, `413` > 10 MB) | `201 Created` (`400`, `404`, `413`) | **Regla negativa:** máximo funcional **10 MB**; formatos `image/jpeg`, `image/png`, `image/webp`; el transporte admite hasta 12 MB. | #86 |
| **M-18** | Evidencias | `GET /incidentes/:incidenteId/evidencias` (alias `GET /evidencias?incidenteId=`) | Listar evidencias de un incidente | `401 Unauthorized` (\*) | `200 OK` (`404` incidente inexistente) | `200 OK` (`404` incidente inexistente) | Retorna solo metadata (`id`, `incidenteId`, `tipoMime`, `tamanoArchivo`, `fechaCreacion`) y `url` relativa a la API, ordenada por `fechaCreacion`. **No** incluye `claveArchivo` ni URLs de Supabase Storage. | #86, #106 |
| **M-19** | Notificaciones | `GET /notificaciones` | Consultar notificaciones del usuario | `401 Unauthorized` | `200 OK` (Solo propias) | `200 OK` (Solo propias) | **Propiedad estricta:** solo retorna notificaciones cuyo destinatario sea el usuario autenticado. | #114 |
| **M-20** | Notificaciones | `PATCH /notificaciones/:id/leida` | Marcar notificación propia como leída | `401 Unauthorized` | `200 OK` (Propia) / `403 Forbidden` (Ajena) | `200 OK` (Propia) / `403 Forbidden` (Ajena) | **Propiedad estricta.** Idempotente: repetir la operación conserva `leido: true` y no modifica notificaciones ajenas. | #327 |
| **M-23** | Notificaciones | `PATCH /notificaciones/leidas` | Marcar todas las notificaciones pendientes como leídas | `401 Unauthorized` | `200 OK` (`{"marcadas": N}`) | `200 OK` (`{"marcadas": N}`) | Solo afecta notificaciones del usuario con `leido: false`; una segunda llamada devuelve `{"marcadas": 0}`. | #327 |
| **M-21** | Evidencias | `GET /evidencias/:id/archivo` | Descargar el archivo de una evidencia | `401 Unauthorized` (\*) | `200 OK` (binario con su `Content-Type`; `404` evidencia o archivo inexistente; `502` fallo de Storage) | Igual que `CIUDADANO` | La API transmite el archivo; el cliente nunca accede a Supabase Storage. | #86 |
| **M-22** | Evidencias | `GET /evidencias/:id` | Consultar la metadata de una evidencia | `401 Unauthorized` (\*) | `200 OK` (`404` inexistente) | `200 OK` (`404` inexistente) | Mismo formato público que M-18. | #86 |

(\*) Pendiente de confirmar que #86 exige autenticación en los endpoints de evidencias (ver sección 8).

---

## 4. Restricciones de Propiedad de Recursos

Para evitar vulnerabilidades de tipo *Broken Object Level Authorization (BOLA / IDOR)*, el plan verifica las siguientes reglas de propiedad:

1. **Perfil Propio (`GET /api/v1/usuarios/me` - Issue #118):**
   * La identidad nunca se recibe por parámetro de query o body; el backend la obtiene exclusivamente del claim `sub` del token JWT verificado.
   * Si el usuario cambia de rol en base de datos, al recargar la Web o invocar `refreshProfile()` se refleja el rol vigente.
2. **Notificaciones Personales (`GET /api/v1/notificaciones` y, si existe, `PATCH /api/v1/notificaciones/:id/leida`):**
   * Tanto `CIUDADANO` como `ADMIN` solo pueden visualizar y marcar como leídas las notificaciones dirigidas a su propio `usuarioId`.
   * Cualquier intento de modificar por ID una notificación perteneciente a otro usuario debe responder `403 Forbidden`.
3. **Autoría de Reportes (`POST /api/v1/incidentes` y filtro `Mis reportes`):**
   * Cuando un `CIUDADANO` crea un incidente desde la Web, el `usuarioReportaId` debe corresponder a su sesión autenticada (se verifica en `CP-NEG-07`).
   * En la pestaña/chip **"Mis reportes"**, la consulta filtra por el ID del usuario en sesión, diferenciándola del listado público comunal.

---

## 5. Catálogo de Casos de Prueba Web por Flujo y Rol

> **Nota sobre el estado de los casos:** Los casos base de esta sección conservan su estado registrado; ningún caso debe reportarse como ejecutado sin evidencia real. El cierre de resultados del Sprint 3 se consolidará en `BER-08`.

### 5.1 Flujo A: Autenticación, Sesión, Perfil Propio y Manejo 401/403

#### Caso CP-WEB-01: Inicio de sesión exitoso y carga de perfil real (`/usuarios/me`)
- **Rol:** `CIUDADANO` y `ADMIN`
- **Issues vinculadas:** #118, #130
- **Cobertura automatizada:** Parcial en `verify-login.ts` y unitarias de `AuthService`.
- **Estado:** Diseñado (Pendiente de ejecución integrada)
- **Prerrequisitos:** Servicios `api-gateway` (`3000`) y `auth-usuarios` (`3001`) activos; cuentas semilla `ciudadano@ojociudadano.cl` y `admin@ojociudadano.cl` creadas.
- **Datos de prueba:** Credenciales válidas de Ciudadano y Administrador.
- **Pasos:**
  1. Abrir `/login` en el navegador sin sesión previa.
  2. Ingresar correo y contraseña válidos y enviar el formulario.
  3. Observar las peticiones de red en DevTools (`POST /api/v1/auth/login` seguido de `GET /api/v1/usuarios/me`).
- **Resultado esperado:**
  * `POST /api/v1/auth/login` retorna `200 OK` con `access_token`.
  * `GET /api/v1/usuarios/me` retorna `200 OK` con `id`, `nombre`, `email` y `roles` vigentes.
  * El usuario es redirigido a la ruta inicial acorde a su rol y la barra lateral (`Navbar`) muestra su nombre, rol y opciones permitidas.

#### Caso CP-WEB-02: Credenciales inválidas en login (`401`) sin bucle de redirección
- **Rol:** Sin sesión (Anónimo)
- **Issues vinculadas:** #150
- **Cobertura automatizada:** **Cubierto** en `web/frontend/src/tests/auth-permission-errors.test.ts` (*"diferencia un 401 de /auth/login manteniendo el mensaje de credenciales sin disparar cierre de sesión"*).
- **Estado:** Automatizado a nivel de cliente HTTP / Pendiente verificación visual E2E
- **Prerrequisitos:** Estar en la vista `/login`.
- **Datos de prueba:** `email: "admin@ojociudadano.cl"`, `password: "ClaveIncorrecta999"`.
- **Pasos:**
  1. Ingresar las credenciales incorrectas en `/login` y presionar **Iniciar sesión**.
- **Resultado esperado:**
  * El backend responde `401 Unauthorized`.
  * El interceptor de `apiClient` no dispara el evento `onSessionInvalidated` ni recarga la ruta `/login`.
  * Se muestra en pantalla la alerta de error *"Credenciales inválidas"* sin perder el correo escrito en el formulario.

#### Caso CP-WEB-03: Expiración o invalidación de sesión (`401`) en ruta protegida y deduplicación simultánea
- **Rol:** `CIUDADANO` / `ADMIN`
- **Issues vinculadas:** #150
- **Cobertura automatizada:** **Cubierto** en `web/frontend/src/tests/auth-permission-errors.test.ts` (casos de `401` individual, `401` simultáneos y aislamiento entre sesión anterior y nueva).
- **Estado:** Automatizado a nivel de cliente HTTP / Pendiente verificación visual E2E
- **Prerrequisitos:** Sesión iniciada en la Web; token local adulterado o expirado.
- **Datos de prueba:** Token inválido en `localStorage.setItem('access_token', 'token-expirado')`.
- **Pasos:**
  1. Con la sesión abierta en `/`, reemplazar el `access_token` en `localStorage` por un valor inválido.
  2. Disparar una acción que ejecute una o más solicitudes a endpoints protegidos (`/api/v1/incidentes`, `/api/v1/categorias`).
- **Resultado esperado:**
  * Las peticiones reciben `401 Unauthorized`.
  * El cliente HTTP limpia `access_token` y `user` de `localStorage` **una sola vez**, sin emitir notificaciones ni redirecciones duplicadas.
  * `ProtectedRoute` bloquea el contenido protegido y redirige a `/login` mostrando el mensaje comprensible de sesión expirada.

---

### 5.2 Flujo B: Consulta, Creación de Reportes, Ubicación y Fotografías (Rol Ciudadano)

#### Caso CP-WEB-04: Consulta de incidentes generales y filtro "Mis reportes"
- **Rol:** `CIUDADANO`
- **Issues vinculadas:** #100, #106
- **Cobertura automatizada:** Previsto en `BER-04`.
- **Estado:** Diseñado (Pendiente de ejecución)
- **Prerrequisitos:** Sesión iniciada como `CIUDADANO`; al menos 2 incidentes en BD (uno creado por el ciudadano actual y otro por un usuario distinto).
- **Datos de prueba:** Filtro `Todos` vs filtro `Mis reportes` (`usuarioReportaId`).
- **Pasos:**
  1. Navegar a la vista de inicio `/` o `/incidentes`.
  2. Verificar que en el filtro `Todos` se listan los incidentes de la comuna.
  3. Seleccionar el filtro **`Mis reportes`**.
- **Resultado esperado:**
  * `GET /api/v1/incidentes` retorna `200 OK` y cada incidente incluye el arreglo `evidencias` (vacío si no tiene).
  * Al activar `Mis reportes`, se muestran únicamente los incidentes cuyo `usuarioReportaId` coincide con el `id` del ciudadano autenticado.

#### Caso CP-WEB-05: Creación exitosa de reporte con ubicación válida y fotografía (`<= 10 MB`)
- **Rol:** `CIUDADANO`
- **Issues vinculadas:** #100, #86, #106
- **Cobertura automatizada:** Previsto en `BER-04`.
- **Estado:** Diseñado (Pendiente de integración completa de formulario Web)
- **Prerrequisitos:** Sesión activa como `CIUDADANO`; categorías cargadas desde `GET /api/v1/categorias`; permisos de geolocalización concedidos en el navegador (o selección manual en el mapa).
- **Datos de prueba:**
  * `titulo`: `"Luminaria apagada en Av. Alemania"`
  * `descripcion`: `"Poste sin luz frente al campus universitario desde hace dos noches."`
  * `categoria`: `"Alumbrado público"`
  * `ubicacion`: `latitud: -38.7359`, `longitud: -72.5904`, `comuna: "Temuco"`, `region: "La Araucanía"`, `sector: "Poniente"`
  * `archivo`: `evidencia_poste.jpg` (`2.4 MB`, formato `image/jpeg`)
- **Pasos:**
  1. Hacer clic en **+ Nuevo reporte**.
  2. Completar título, descripción y seleccionar categoría.
  3. Obtener ubicación actual del navegador o fijar el pin en el mapa.
  4. Adjuntar la fotografía `evidencia_poste.jpg` (`2.4 MB`) y enviar el formulario.
- **Resultado esperado:**
  * `POST /api/v1/incidentes` responde `201 Created` asignando estado inicial `Nuevo` (`orden: 1`).
  * `POST /api/v1/incidentes/:incidenteId/evidencias` responde `201 Created`; la imagen queda en Supabase Storage y su metadata queda asociada al incidente.
  * La respuesta de la evidencia contiene metadata y la `url` relativa `/evidencias/:id/archivo`, sin `claveArchivo` ni URLs de Storage.
  * La Web muestra notificación de éxito y el reporte aparece en el listado.

#### Caso CP-WEB-06: Visualización de incidentes en el Mapa Territorial
- **Rol:** `CIUDADANO` y `ADMIN`
- **Issues vinculadas:** #100
- **Cobertura automatizada:** Previsto en `BER-04`.
- **Estado:** Diseñado (Pendiente de integración cartográfica React-Leaflet)
- **Prerrequisitos:** Sesión iniciada; incidentes con coordenadas válidas registrados.
- **Pasos:**
  1. Ingresar a `/mapa` desde el menú lateral.
  2. Filtrar por categoría o estado y seleccionar un marcador (pin) en el mapa.
- **Resultado esperado:**
  * Se renderiza la capa base de OpenStreetMap con los marcadores en las coordenadas `(latitud, longitud)` de cada incidente.
  * Al hacer clic en un marcador, se despliega el resumen del incidente (categoría, título, estado y comuna).

---

### 5.3 Flujo C: Gestión Administrativa de Incidentes y Usuarios (Rol Administrador)

#### Caso CP-WEB-07: Transición válida de estado, cambio de prioridad y asignación de responsable
- **Rol:** `ADMIN`
- **Issues vinculadas:** #116, #117, #123, #124
- **Cobertura automatizada:** Previsto en `BER-04`.
- **Estado:** Diseñado (Pendiente de pantallas de detalle administrativo Web)
- **Prerrequisitos:** Sesión iniciada con rol `ADMIN`; incidente existente en estado `Nuevo`.
- **Datos de prueba:**
  * Transición de estado: `Nuevo` ➔ `En revisión` (única transición permitida desde `Nuevo`, según #116).
  * Nueva prioridad: `4` (Alta).
  * Responsable asignado: UUID de un usuario administrador válido.
- **Pasos:**
  1. Abrir el detalle del incidente en la vista administrativa.
  2. Cambiar el estado a `En revisión`, actualizar la prioridad a `4` y asignar al responsable válido.
  3. Consultar la sección de **Historial de cambios** del incidente.
- **Resultado esperado:**
  * Las peticiones `PATCH` a `/api/v1/incidentes/:id/estado`, `/prioridad` y `/asignacion` responden `200 OK`.
  * La interfaz actualiza los datos confirmados y el historial (`GET /api/v1/incidentes/:id/historial`) registra el cambio con fecha y usuario ejecutor.

#### Caso CP-WEB-08: Consulta de usuarios y cambio de rol de un tercero por Administrador
- **Rol:** `ADMIN`
- **Issues vinculadas:** #121, #122, #130
- **Cobertura automatizada:** Unitarias en `usuarios.service.spec.ts`.
- **Estado:** Diseñado (Pendiente de vista `/admin` en Web)
- **Prerrequisitos:** Sesión iniciada como `ADMIN`; existencia de un usuario secundario con rol `CIUDADANO`.
- **Datos de prueba:** `usuarioId` de la cuenta ciudadana secundaria; nuevo rol: `ADMIN`.
- **Pasos:**
  1. Acceder desde el menú lateral a **Administración ➔ Usuarios y reglas** (`/admin`).
  2. Localizar al usuario secundario y cambiar su rol de `CIUDADANO` a `ADMIN`.
- **Resultado esperado:**
  * `GET /api/v1/usuarios` retorna `200 OK` con `{ data, meta }`, sin `passwordHash`.
  * `PATCH /api/v1/usuarios/:id/rol` retorna `200 OK` actualizando el rol del usuario seleccionado.

---

### 5.4 Flujo D: Notificaciones y Restricciones de Propiedad

#### Caso CP-WEB-09: Consulta y lectura de notificaciones propias del usuario autenticado
- **Rol:** `CIUDADANO` / `ADMIN`
- **Issues vinculadas:** #114, #327
- **Cobertura automatizada:** Unitarias e integración del microservicio `notificaciones` y del Gateway.
- **Estado:** Implementado en #327 para el marcado individual y masivo; la consulta (paso 1) sigue pendiente de integración en la bandeja Web (FRN-05, fuera de alcance de #327).
- **Prerrequisitos:** Usuario autenticado con al menos una notificación no leída asociada a su `usuarioId`, y otra notificación en BD perteneciente a un usuario distinto (`usuarioAjenoId`).
- **Datos de prueba:** `notificacionPropiaId` y `notificacionAjenaId`.
- **Pasos:**
  1. Abrir el panel de notificaciones en la Web (`GET /api/v1/notificaciones`).
  2. Marcar como leída `notificacionPropiaId` (`PATCH /api/v1/notificaciones/:id/leida`).
  3. Repetir el paso 2 y verificar que la notificación conserva `leido: true`.
  4. Intentar marcar como leída `notificacionAjenaId` mediante solicitud autenticada con el token actual.
  5. Marcar todas como leídas (`PATCH /api/v1/notificaciones/leidas`) y repetir la llamada.
- **Resultado esperado:**
  * El listado contiene únicamente las notificaciones del usuario autenticado (`200 OK`).
  * Marcar `notificacionPropiaId` responde `200 OK` y cambia su estado a `leido: true`; repetirlo conserva ese estado.
  * Intentar modificar `notificacionAjenaId` responde **`403 Forbidden`** por violación de propiedad, manteniendo la sesión activa (#150).
  * La operación masiva responde `{"marcadas": N}` y la segunda llamada `{"marcadas": 0}`, sin modificar notificaciones ajenas.

---

### 5.5 Casos Sprint 3: Ubicación, Evidencias, Mapa, Notificaciones y Usuarios

#### Caso CP-WEB-10: Alternancia entre GPS y ubicación manual al crear un reporte
- **Rol:** `CIUDADANO`
- **Estado:** `APROBADO`
- **Issues vinculadas:** #337, #338
- **Relación:** Complementa `CP-NEG-05`, que verifica el rechazo del envío sin coordenadas tras denegar GPS. Este caso se centra en alternar el modo y recuperar el flujo seleccionando un punto manual.
- **Precondiciones:** Sesión CIUDADANO activa; categorías disponibles; permiso de ubicación concedido para la variante GPS; mapa interactivo disponible para la variante manual.
- **Datos de prueba:** Reporte de prueba no sensible; posición GPS del navegador; un punto distinto seleccionable en el mapa.
- **Pasos:**
  1. Abrir **+ Nuevo reporte** y seleccionar el modo GPS; solicitar la ubicación actual y comprobar que el formulario muestra coordenadas.
  2. Cambiar a modo manual, seleccionar un punto del mapa y comprobar que las coordenadas cambian a las del punto elegido.
  3. Alternar nuevamente a GPS y verificar que el formulario distingue el modo activo y la ubicación correspondiente.
  4. Denegar el permiso de ubicación en la configuración del navegador, recargar, volver a solicitar GPS y comprobar el aviso y la alternativa manual.
  5. Seleccionar una ubicación manual después de la denegación y verificar que aparecen coordenadas válidas.
- **Resultado esperado:** Los controles GPS/manual alternan sin conservar coordenadas obsoletas; la denegación se informa claramente; el pin manual establece latitud y longitud y permite continuar. Sin coordenadas válidas no se envía el reporte.

#### Caso CP-WEB-11: Visor de evidencias, carrusel y zoom
- **Rol:** `CIUDADANO` / `ADMIN`
- **Estado:** `BLOQUEADO (ACCESO / DATOS DE PRUEBA)`
- **Issue vinculada:** #339
- **Precondiciones:** Sesión activa; incidente accesible con al menos dos imágenes de evidencia válidas.
- **Pasos:**
  1. Abrir el detalle del incidente y seleccionar una evidencia.
  2. Comprobar que el visor a pantalla completa abre la imagen seleccionada.
  3. Avanzar y retroceder en el carrusel y verificar que cambia la imagen y su posición.
  4. Usar ampliar, reducir y restablecer zoom; comprobar visualmente cada cambio.
  5. Cerrar el visor y verificar que se regresa al detalle del mismo incidente.
- **Resultado esperado:** Se abre la imagen elegida; el carrusel recorre todas las evidencias disponibles; ampliar/reducir modifica la escala y restablecer vuelve a la escala inicial sin cerrar ni perder la imagen seleccionada.

#### Caso CP-WEB-12: Agrupación y prioridad de marcadores en el mapa
- **Rol:** `CIUDADANO` / `ADMIN`
- **Estado:** `APROBADO`
- **Issues vinculadas:** #319, #320
- **Precondiciones:** Sesión activa; incidentes georreferenciados de prueba, incluidos dos o más próximos entre sí y con prioridades/estados distintos.
- **Pasos:**
  1. Abrir **Mapa** y encuadrar el área con los incidentes agrupables.
  2. Comparar el número mostrado por cada clúster con los incidentes incluidos en esa área.
  3. Acercar el mapa progresivamente hasta que el clúster se expanda en marcadores individuales.
  4. Comparar el aspecto de marcadores de prioridades distintas y abrirlos para comprobar que muestran el estado del incidente.
- **Resultado esperado:** El clúster informa el conteo real de sus incidentes y se desagrupa al alcanzar el nivel de zoom correspondiente; los marcadores diferencian las prioridades y permiten identificar el estado.

#### Caso CP-WEB-13: Actualización automática y lectura de notificaciones
- **Rol:** `CIUDADANO` / `ADMIN`
- **Estado:** `PARCIAL (LLEGADA AUTOMÁTICA NO VERIFICADA)`
- **Issues vinculadas:** #328, #329
- **Precondiciones:** Sesión activa con la bandeja de notificaciones abierta; cuenta con una notificación inicial no leída; segundo flujo/usuario autorizado para generar una notificación nueva mientras la página permanece abierta.
- **Pasos:**
  1. Registrar el listado y el contador inicial de no leídas sin recargar la página.
  2. Generar una notificación para la cuenta desde el segundo flujo y esperar el ciclo de actualización automática.
  3. Comprobar que aparece la nueva notificación y que el contador aumenta sin recargar.
  4. Aplicar los filtros disponibles y verificar que el listado refleja el filtro seleccionado.
  5. Marcar una notificación propia como leída y comprobar la actualización del listado y la disminución del contador.
  6. Abrir el acceso al incidente desde la notificación, si tiene incidente asociado.
- **Resultado esperado:** La notificación y el contador se actualizan automáticamente; los filtros presentan los resultados correspondientes; marcar como leída actualiza el elemento y el contador sin recargar; el acceso abre el incidente asociado.

#### Caso CP-WEB-14: Búsqueda, filtro, paginación y cambio de rol
- **Rol:** `ADMIN`
- **Estado:** `APROBADO`
- **Issue vinculada:** #345
- **Precondiciones:** Sesión ADMIN activa; conjunto de usuarios de prueba que ocupe al menos dos páginas, incluya varios roles y un usuario secundario `CIUDADANO` que no sea la cuenta en sesión.
- **Pasos:**
  1. Abrir **Usuarios** desde el menú principal (`/usuarios`) y comprobar el listado y los controles de paginación.
  2. Buscar un usuario identificable en la primera página y repetir la búsqueda desde otra página.
  3. Filtrar por rol y navegar entre páginas; comprobar que búsqueda y filtro se conservan o se reinician de forma explícita y consistente.
  4. Iniciar un cambio de rol para un usuario secundario y cancelar en el diálogo de confirmación; comprobar que no cambia.
  5. Iniciar el cambio nuevamente, confirmar el nuevo rol y comprobar el valor actualizado en el listado.
  6. Restaurar el rol original del usuario de prueba y verificar que no se modificó el rol del administrador en sesión.
- **Resultado esperado:** La búsqueda y el filtro operan sobre los usuarios esperados al cambiar de página; cancelar no modifica datos; confirmar actualiza el rol del usuario seleccionado y se mantiene la protección del usuario administrador actual.

---

## 6. Casos de Prueba Negativos y de Borde (Obligatorios)

#### Caso CP-NEG-01: Rechazo `403 Forbidden` cuando un Ciudadano intenta ejecutar una operación de Administrador (conservando sesión)
- **Rol:** `CIUDADANO`
- **Issues vinculadas:** #100, #150
- **Cobertura automatizada:** **Parcial** en `web/frontend/src/tests/auth-permission-errors.test.ts` (*"conserva la sesión activa ante un 403..."*). La prueba verifica que `access_token` y `user` permanecen intactos, que se emite un solo aviso de permisos y que la escritura no se reintenta. La conservación del estado visual de la pantalla se verifica manualmente.
- **Estado:** Automatizado en cliente HTTP / Pendiente prueba integrada
- **Prerrequisitos:** Sesión válida con rol `CIUDADANO`; incidente en estado `Nuevo`.
- **Datos de prueba:** `PATCH /api/v1/incidentes/<id>/estado` con `{ "estado": "En revisión" }`.
- **Pasos:**
  1. Con sesión de `CIUDADANO`, disparar la solicitud de cambio de estado (o acceso a endpoint administrativo).
- **Resultado esperado:**
  * El backend rechaza la solicitud con **`403 Forbidden`**.
  * El cliente Web **no cierra la sesión** (`access_token` y `user` permanecen intactos en `localStorage` y `AuthContext`).
  * Se muestra una notificación visible de error indicando falta de permisos.
  * No se reintenta la escritura automáticamente y la pantalla conserva el estado confirmado anterior (`Nuevo`).

#### Caso CP-NEG-02: Transición prohibida de estado en un incidente
- **Rol:** `ADMIN`
- **Issues vinculadas:** #116, #117
- **Cobertura automatizada:** Previsto en pruebas de servicio de `incidentes`.
- **Estado:** Diseñado (Pendiente de ejecución integrada; depende de #117)
- **Prerrequisitos:** Sesión iniciada como `ADMIN`; un incidente en estado `Nuevo` y otro en estado `Cerrado`.
- **Datos de prueba:**
  * Variante A: `Nuevo` ➔ `Resuelto` (salto de estados).
  * Variante B: `Cerrado` ➔ `En revisión` (`Cerrado` es terminal).
  * Variante C: `Nuevo` ➔ `Nuevo` (mismo estado).
- **Pasos:**
  1. Enviar `PATCH /api/v1/incidentes/:id/estado` con la transición de cada variante.
  2. Consultar `GET /api/v1/incidentes/:id/historial` del incidente.
- **Resultado esperado:**
  * El backend responde **`409 Conflict`** en las tres variantes (matriz de #116).
  * El incidente conserva su estado en la base de datos y en la interfaz Web.
  * El historial no registra ningún cambio exitoso por la solicitud rechazada.

#### Caso CP-NEG-03: Intento de auto-degradación de rol por un Administrador
- **Rol:** `ADMIN`
- **Issues vinculadas:** #122
- **Cobertura automatizada:** Previsto en pruebas de `usuarios` / `roles`.
- **Estado:** Diseñado (Pendiente de ejecución integrada). Aplica solo si #122 incluye esta regla; de lo contrario se descarta (ver sección 8).
- **Prerrequisitos:** Sesión iniciada como `ADMIN` (`id = adminActualId`).
- **Datos de prueba:** `PATCH /api/v1/usuarios/<adminActualId>/rol` con `{ "rol": "CIUDADANO" }`.
- **Pasos:**
  1. En la vista de administración de usuarios (`/admin`), localizar la fila correspondiente al propio usuario administrador en sesión.
  2. Intentar cambiar su propio rol de `ADMIN` a `CIUDADANO` (en la UI el selector propio debe estar deshabilitado; si se fuerza la petición al backend, evaluar respuesta).
- **Resultado esperado:**
  * El backend rechaza la solicitud (código **por definir en #122**) indicando que un administrador no puede degradar su propio rol.
  * El usuario mantiene su rol `ADMIN` intacto.

#### Caso CP-NEG-04: Asignación de incidente a un responsable no válido
- **Rol:** `ADMIN`
- **Issues vinculadas:** #123
- **Cobertura automatizada:** Previsto en pruebas de `incidentes`.
- **Estado:** Diseñado (Pendiente de ejecución integrada)
- **Prerrequisitos:** Sesión iniciada como `ADMIN`; incidente activo.
- **Datos de prueba:**
  * Variante A: `responsableId: "00000000-0000-0000-0000-000000000000"` (UUID inexistente).
  * Variante B: `responsableId` perteneciente a un usuario con rol exclusivo `CIUDADANO` sin facultades de gestión.
- **Pasos:**
  1. Enviar `PATCH /api/v1/incidentes/:id/asignacion` con el `responsableId` inválido.
- **Resultado esperado:**
  * El backend rechaza la asignación. Códigos **por definir en #123** (propuesta: variante A `404 Not Found`, variante B `400 Bad Request`).
  * El incidente no modifica su asignación previa y la Web informa el motivo del rechazo.

#### Caso CP-NEG-05: Permiso de ubicación denegado en el navegador al crear reporte
- **Rol:** `CIUDADANO`
- **Issues vinculadas:** Flujo de geolocalización Web
- **Cobertura automatizada:** Previsto en pruebas de componente de formulario.
- **Estado:** `PARCIAL (FALTA CAPTURA DEL FORMULARIO COMPLETO CON GPS DENEGADO)`
- **Relación:** Complementa `CP-WEB-10`; aquí se verifica que no se pueda enviar el formulario sin coordenadas.
- **Prerrequisitos:** Sesión iniciada como `CIUDADANO`; bloquear el permiso de ubicación (`Location: Block`) en la configuración del navegador para `127.0.0.1:5173`.
- **Datos de prueba:** Formulario con título, descripción y categoría completos, pero sin coordenadas seleccionadas.
- **Pasos:**
  1. Abrir el formulario de creación de reporte y presionar **Usar mi ubicación actual**.
  2. Intentar enviar el reporte sin haber seleccionado un punto manual alternativo en el mapa.
- **Resultado esperado:**
  * Al denegarse `navigator.geolocation`, la interfaz muestra un aviso claro indicando que el permiso de ubicación fue denegado y habilita la selección manual en el mapa/dirección.
  * Si el usuario intenta enviar el formulario sin coordenadas válidas, la validación impide el envío (`POST /api/v1/incidentes` no se dispara o el DTO rechaza con `400 Bad Request`).

#### Caso CP-NEG-06: Carga de fotografía de evidencia superior a 10 MB
- **Rol:** `CIUDADANO` / `ADMIN`
- **Issues vinculadas:** #86
- **Cobertura automatizada:** Previsto en pruebas de `evidencias`.
- **Estado:** Diseñado (Pendiente de ejecución integrada)
- **Prerrequisitos:** Sesión activa en el formulario de creación o detalle de reporte; un incidente existente.
- **Datos de prueba:**
  * Variante A: `foto_pesada_11mb.png` de **11 MB** (supera el límite funcional de 10 MB, pero cabe en el transporte de 12 MB).
  * Variante B: `foto_pesada_4k.png` de **12.5 MB** (supera también el límite de transporte de 12 MB).
- **Pasos:**
  1. Seleccionar el archivo en el campo de carga de fotografías del reporte.
  2. Intentar subir la evidencia.
  3. Repetir enviando el archivo directamente a `POST /api/v1/incidentes/:incidenteId/evidencias`.
- **Resultado esperado:**
  * El validador del formulario Web bloquea la carga antes del envío mostrando un mensaje claro: *"El archivo supera el tamaño máximo permitido de 10 MB"*.
  * Enviado directamente al endpoint, el backend responde **`413 Payload Too Large`** en ambas variantes (la variante A la rechaza el servicio de evidencias; la B, el límite de transporte del gateway o el ingress) y no almacena nada en Supabase Storage ni crea metadata.

#### Caso CP-NEG-07: Creación de un reporte a nombre de otro usuario
- **Rol:** `CIUDADANO`
- **Issues vinculadas:** #100
- **Cobertura automatizada:** Previsto en pruebas de `incidentes`.
- **Estado:** Diseñado (Pendiente de verificación; ver sección 8)
- **Prerrequisitos:** Sesión iniciada como `CIUDADANO` A; existencia de un segundo usuario `CIUDADANO` B.
- **Datos de prueba:** `POST /api/v1/incidentes` con un cuerpo válido, pero con `usuarioReportaId` igual al id del usuario B.
- **Pasos:**
  1. Con el token del usuario A, enviar la solicitud con el id del usuario B.
  2. Consultar `GET /api/v1/incidentes?usuarioReportaId=<id de A>` y `<id de B>`.
- **Resultado esperado:**
  * El incidente **no** debe quedar atribuido al usuario B: el backend toma la autoría del usuario autenticado (token) o rechaza la solicitud. El criterio exacto (ignorar el valor o rechazar con `403`) queda **por definir**.
  * Si el incidente queda a nombre de B, el caso se reprueba y se registra un defecto de severidad `Crítica` (vulnerabilidad de permisos).

---

## 7. Procedimiento de Registro de Resultados, Evidencias y Defectos

Para garantizar trazabilidad en el **Informe de cierre del Sprint 3 (`BER-08`)** y evitar confundir casos meramente planificados con casos efectivamente probados, toda ejecución deberá registrarse bajo las siguientes reglas:

### 7.1 Estados Permitidos de un Caso de Prueba
- **`PENDIENTE`**: Caso diseñado en este plan pero aún no ejecutado contra el entorno integrado.
- **`BLOQUEADO (FALTA IMPLEMENTACIÓN)`**: La pantalla Web o el endpoint específico aún no ha sido fusionado en `integration`.
- **`BLOQUEADO (ENTORNO)`**: Los contenedores Docker, bases de datos o servicios no están disponibles.
- **`AUTOMATIZADO (UNIT)`**: La lógica del caso está cubierta por una prueba automatizada en el repositorio que se ejecutó con éxito. Verifica el comportamiento del cliente o del servicio con dependencias simuladas, por lo que **no** reemplaza la ejecución integrada contra los servicios reales.
- **`APROBADO`**: Ejecutado contra los servicios reales; tanto la respuesta HTTP como el comportamiento visual en la Web coinciden con el resultado esperado y cuentan con evidencia.
- **`PARCIAL`**: Se ejecutó una parte del caso, pero al menos un criterio quedó sin verificar; documentar el criterio pendiente y su motivo. No equivale por sí solo a un defecto.
- **`REPROBADO`**: Ejecutado, pero el código HTTP, la persistencia o la interfaz Web difieren del resultado esperado (requiere abrir registro de defecto).
- **`BLOQUEADO (ACCESO / DATOS DE PRUEBA)`**: No se pudo ejecutar el flujo porque no había una sesión de rol válida disponible o faltaban los datos de prueba requeridos. No equivale a un fallo funcional.

### 7.2 Plantilla de Matriz de Ejecución (para consolidar en `BER-08`, Sprint 3)

| ID Caso | Rol Probado | Estado Actual | Código HTTP Observado | Fecha Ejecución | Evidencia (Captura / Log / Test) | ID Defecto |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CP-WEB-01` | `CIUDADANO` / `ADMIN` | `PENDIENTE` | — | — | — | — |
| `CP-WEB-02` | Anónimo | `AUTOMATIZADO (UNIT)` | `401` | 2026-10-30 | `auth-permission-errors.test.ts` (Pass) | — |
| `CP-WEB-03` | `CIUDADANO` | `AUTOMATIZADO (UNIT)` | `401` | 2026-10-30 | `auth-permission-errors.test.ts` (Pass) | — |
| `CP-WEB-04` | `CIUDADANO` | `PENDIENTE` | — | — | — | — |
| `CP-WEB-05` | `CIUDADANO` | `BLOQUEADO (FALTA IMPLEMENTACIÓN)` | — | — | — | — |
| `CP-WEB-06` | `CIUDADANO` / `ADMIN` | `BLOQUEADO (FALTA IMPLEMENTACIÓN)` | — | — | — | — |
| `CP-WEB-07` | `ADMIN` | `BLOQUEADO (FALTA IMPLEMENTACIÓN)` | — | — | — | — |
| `CP-WEB-08` | `ADMIN` | `BLOQUEADO (FALTA IMPLEMENTACIÓN)` | — | — | — | — |
| `CP-WEB-09` | `CIUDADANO` / `ADMIN` | `PENDIENTE` (consulta en UI) / `IMPLEMENTADO` (API de marcado en #327) | — | — | — | — |
| `CP-NEG-01` | `CIUDADANO` | `AUTOMATIZADO (UNIT)` (parcial) | `403` | 2026-10-30 | `auth-permission-errors.test.ts` (Pass) | — |
| `CP-NEG-02` | `ADMIN` | `PENDIENTE` | — | — | — | — |
| `CP-NEG-03` | `ADMIN` | `PENDIENTE` | — | — | — | — |
| `CP-NEG-04` | `ADMIN` | `PENDIENTE` | — | — | — | — |
| `CP-NEG-05` | `CIUDADANO` | `PARCIAL` | — | 2026-12-01 | [CP-WEB-10-denegado.png](evidencias/sprint3/CP-WEB-10-denegado.png), [CP-NEG-05-sin-coordenadas.png](evidencias/sprint3/CP-NEG-05-sin-coordenadas.png); falta captura del formulario completo con GPS denegado | — |
| `CP-NEG-06` | `CIUDADANO` | `PENDIENTE` | — | — | — | — |
| `CP-NEG-07` | `CIUDADANO` | `PENDIENTE` | — | — | — | — |

> Los registros `AUTOMATIZADO (UNIT)` solo son válidos si el archivo de pruebas citado está fusionado en `integration`. Al completar `BER-08`, anotar el commit contra el que se ejecutó.

### 7.3 Plantilla de Reporte de Defectos / Inconsistencias

Cuando un caso resulte **`REPROBADO`**, se documentará en el informe de pruebas con el siguiente formato:

| Campo | Detalle a registrar |
| :--- | :--- |
| **ID Defecto** | `DEF-S3-XX` |
| **Caso Asociado** | Ej. `CP-NEG-03` |
| **Severidad** | `Crítica` (vulnerabilidad de permisos / caída), `Alta` (flujo bloqueado), `Media` (mensaje/UI inconsistente), `Baja` (cosmético). |
| **Ruta Web / Endpoint** | Ej. `/admin` — `PATCH /api/v1/usuarios/:id/rol` |
| **Rol en Sesión** | `CIUDADANO` / `ADMIN` / Sin sesión |
| **Resultado Esperado** | Código HTTP y comportamiento en pantalla definidos en este plan. |
| **Resultado Obtenido** | Código HTTP real recibido, payload JSON de respuesta y estado en que quedó la pantalla. |
| **Evidencia Adjunta** | Captura de pantalla de la interfaz + pestaña *Network* de DevTools o salida de terminal. |

---

## 8. Pendientes transversales del plan base

Esta sección conserva verificaciones del plan base de Sprint 2. No sustituye ni invalida los resultados de ejecución Sprint 3 registrados en la sección 9.

1. **`PATCH /notificaciones/:id/leida` (M-20, CP-WEB-09):** resuelto en #327 (API individual y masiva `PATCH /notificaciones/leidas`, documentada en `docs/API_NOTIFICACIONES_LEIDAS.md` y Swagger) y conectado en la vista Web `/notificaciones` en #329 (PR #414), verificado en `CP-WEB-13` (sección 9).
2. **Autoría en `POST /incidentes` (M-12, CP-NEG-07):** confirmar si `usuarioReportaId` se toma del token o del cuerpo de la solicitud. Si proviene del cuerpo, registrar un defecto `Crítica`.
3. **Autenticación en evidencias (M-17, M-18, M-21, M-22):** confirmar que #86 exige token JWT; de lo contrario, ajustar la columna "Sin Sesión".
4. **Resultados por definir:** `#120` (M-16, visibilidad del historial para `CIUDADANO`), `#122` (M-05 y CP-NEG-03; confirmar además si la regla de auto-degradación forma parte de la Issue) y `#123` (M-15 y CP-NEG-04).
5. **Dependencias de implementación:** `#117` (endpoint de estado) para M-13, CP-NEG-01 y CP-NEG-02; fusión de `#150` para citar su archivo de pruebas.
6. **Rutas Web (sección 2.1):** contrastadas y alineadas con `src/App.tsx` y `src/config/navigation.ts` en la versión `1.6.0`.

---

## 9. Ejecución Sprint 3 — 2026-12-01

### 9.1 Entorno y evidencia común

- **Entorno probado:** Desarrollo local; frontend `http://127.0.0.1:5173`; rama `feature/354-qa-interfaz-web-sprint-3`; HEAD `e509b09` (árbol de trabajo con cambios sin commit).
- **Navegador:** Chrome `150.0.7871.250`, Electron `43.8.10` (navegador integrado de VS Code).
- **Continuación de ubicación (CP-WEB-10 y CP-NEG-05):** Chrome `158.0.8127.89` (64 bits), Windows 11 `26H2`; HEAD `e509b09`, árbol de trabajo con cambios sin commit.
- **Cuentas/roles:** Se ejecutaron flujos con los roles `CIUDADANO` y `ADMIN`. En Mi perfil se confirmó que la sesión de `Ciudadano Demo Tres` corresponde a `ciudadano.demo3@ojociudadano.cl` (`CIUDADANO`); no se atribuye esta continuación a `ciudadano@ojociudadano.cl`. No se registran contraseñas.
- **Servicios:** `api-gateway` (`3000`), `auth-usuarios` (`3001`), `incidentes` (`3002`) y `notificaciones` (`3003`); los cuatro endpoints `/health` respondieron `200` con `{"status":"ok"}` durante esta ejecución.
- **Datos observados:** El mapa mostró 9 incidentes en dos clústeres; se inspeccionó un incidente sin fotografías. La bandeja del administrador tenía 2 notificaciones y 2 no leídas al inicio del flujo; tras marcar una como leída, quedaron 1 no leída. La gestión mostraba 15 usuarios en 2 páginas y 14 ciudadanos en 2 páginas.
- **Cambios de prueba:** No se crearon incidentes ni fotografías. Se confirmó un cambio de rol de un usuario secundario y se restauró a `CIUDADANO`; se verificó el rol restaurado. Una notificación existente se marcó como leída. No se pudo revertir esa lectura.
- **Evidencia:** Las capturas de ejecución están en [`evidencias/sprint3/`](evidencias/sprint3/) y se enlazan desde la tabla 9.2.
- **Resultado global:** `CP-WEB-10`, `CP-WEB-12` y `CP-WEB-14` aprobados; `CP-NEG-05` y `CP-WEB-13` siguen parciales (falta evidencia independiente del formulario completo con GPS denegado y no se generó una notificación nueva con la bandeja abierta, respectivamente); `CP-WEB-11` sigue bloqueado porque no se encontró un incidente con al menos dos imágenes y no se crearon datos sin limpieza reversible. No se observó un fallo funcional que justifique un defecto BER-07.

### 9.2 Matriz de resultados Sprint 3

| ID Caso | Rol | Estado | Entorno (navegador, versión, URL, commit) | Resultado observado | Evidencia | Defecto |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CP-WEB-10` | `CIUDADANO` (Demo Uno y Demo Tres; `ciudadano.demo3@ojociudadano.cl` confirmado para Demo Tres) | `APROBADO` | Ejecución inicial: Chrome `150.0.7871.250` / Electron `43.8.10`; continuación: Chrome `158.0.8127.89` (64 bits), Windows 11 `26H2`; `http://127.0.0.1:5173`; `e509b09` | La ejecución anterior mostró GPS `-33.5133, -70.7193` y el punto manual de Temuco `-38.735875, -72.590790`. En la continuación, con el permiso bloqueado y tras recargar, apareció el aviso de denegación; después se seleccionó manualmente el punto `-38.623094, -72.621565`. La captura muestra la comuna Collipulli y el punto elegido cerca de Temuco; se seleccionó para verificar coordenadas, sin validar correspondencia entre comuna y punto. No se envió el reporte. Las capturas anteriores de GPS/manual muestran el perfil `Ciudadano Demo Uno`; las nuevas capturas corresponden a `Ciudadano Demo Tres` (`ciudadano.demo3@ojociudadano.cl`). | [CP-WEB-10.png](evidencias/sprint3/CP-WEB-10.png), [CP-WEB-10-gps.png](evidencias/sprint3/CP-WEB-10-gps.png), [CP-WEB-10-denegado.png](evidencias/sprint3/CP-WEB-10-denegado.png), [CP-WEB-10-manual-post-denegacion.png](evidencias/sprint3/CP-WEB-10-manual-post-denegacion.png) | — |
| `CP-WEB-11` | `CIUDADANO` | `BLOQUEADO (ACCESO / DATOS DE PRUEBA)` | Chrome `150.0.7871.250` / Electron `43.8.10`; `http://127.0.0.1:5173`; `e509b09` | El detalle inspeccionado no tenía fotografías. Sin un incidente con al menos dos imágenes no se pudo verificar apertura, carrusel ni controles de zoom. No se añadieron evidencias porque no se identificó un método de limpieza reversible. | [CP-WEB-11-bloqueado.png](evidencias/sprint3/CP-WEB-11-bloqueado.png) | — |
| `CP-WEB-12` | `CIUDADANO` | `APROBADO` | Chrome `150.0.7871.250` / Electron `43.8.10`; `http://127.0.0.1:5173`; `e509b09` | Se observaron 9 incidentes en clústeres de 2 y 7; al acercar el mapa, el clúster se expandió en marcadores individuales. Los marcadores distinguieron prioridades Baja, Media y Alta; el detalle mostró prioridad Alta y estado “En revisión”. *(Nota: `CP-WEB-12-marcadores.png` y `CP-WEB-12-estado.png` corresponden a la misma captura de pantalla donde se aprecian simultáneamente los marcadores y el estado del incidente).* | [CP-WEB-12.png](evidencias/sprint3/CP-WEB-12.png), [CP-WEB-12-marcadores.png](evidencias/sprint3/CP-WEB-12-marcadores.png), [CP-WEB-12-estado.png](evidencias/sprint3/CP-WEB-12-estado.png) | — |
| `CP-WEB-13` | `ADMIN` / `CIUDADANO` | `PARCIAL` | Chrome `150.0.7871.250` / Electron `43.8.10`; `http://127.0.0.1:5173`; `e509b09` | En `CIUDADANO` (`Ciudadano Demo Uno`) se verificó el estado vacío de la bandeja (`CP-WEB-13.png`). En `ADMIN`, la bandeja mostró 2 no leídas; el filtro de no leídas funcionó. Marcar una como leída bajó el contador a 1 y actualizó el listado sin recargar. “Ver incidente” abrió el incidente asociado. No se generó una notificación nueva mientras la bandeja estaba abierta, por lo que la llegada automática queda sin verificar en QA manual (cubierta en pruebas automatizadas `node:test` `useNotificaciones.test.tsx`). | [CP-WEB-13.png](evidencias/sprint3/CP-WEB-13.png), [CP-WEB-13-inicial.png](evidencias/sprint3/CP-WEB-13-inicial.png), [CP-WEB-13-leida.png](evidencias/sprint3/CP-WEB-13-leida.png), [CP-WEB-13-acceso-incidente.png](evidencias/sprint3/CP-WEB-13-acceso-incidente.png) | — |
| `CP-WEB-14` | `ADMIN` | `APROBADO` | Chrome `150.0.7871.250` / Electron `43.8.10`; `http://127.0.0.1:5173`; `e509b09` | Se verificaron 15 usuarios en 2 páginas; buscar desde la segunda página y filtrar `CIUDADANO` (14 resultados en 2 páginas) funcionaron. Cancelar conservó el rol original; confirmar cambió el rol del usuario secundario, y luego se restauró a `CIUDADANO` y se verificó. | [CP-WEB-14-pagina1.png](evidencias/sprint3/CP-WEB-14-pagina1.png), [CP-WEB-14-pagina2.png](evidencias/sprint3/CP-WEB-14-pagina2.png), [CP-WEB-14-filtro-pagina2.png](evidencias/sprint3/CP-WEB-14-filtro-pagina2.png), [CP-WEB-14-cancelar.png](evidencias/sprint3/CP-WEB-14-cancelar.png), [CP-WEB-14-confirmar.png](evidencias/sprint3/CP-WEB-14-confirmar.png), [CP-WEB-14-confirmado.png](evidencias/sprint3/CP-WEB-14-confirmado.png), [CP-WEB-14-busqueda-restaurada.png](evidencias/sprint3/CP-WEB-14-busqueda-restaurada.png) | — |
| `CP-NEG-05` | `CIUDADANO` (`ciudadano.demo3@ojociudadano.cl`) | `PARCIAL` | Chrome `158.0.8127.89` (64 bits), Windows 11 `26H2`; `http://127.0.0.1:5173`; `e509b09` | La captura de formulario completo sin coordenadas es del modo manual; la captura del aviso de denegación no muestra simultáneamente el formulario completo. No se envió el formulario. Falta la captura específica que combine GPS denegado con formulario completo y botón de envío deshabilitado. | [CP-WEB-10-denegado.png](evidencias/sprint3/CP-WEB-10-denegado.png), [CP-NEG-05-sin-coordenadas.png](evidencias/sprint3/CP-NEG-05-sin-coordenadas.png) | — |

`—` en la columna Defecto indica que no se observó un fallo funcional confirmado. Los criterios pendientes por falta de datos o por no poder generar el evento se mantienen como parciales/bloqueados; si una nueva ejecución revela una discrepancia, registrar el hallazgo y vincularlo con BER-07. Los resultados aquí registrados se consolidarán en BER-08, informe de cierre del Sprint 3.
