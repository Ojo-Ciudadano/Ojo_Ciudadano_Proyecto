# Registro de defectos — Sprint 3

Fecha de corte: 2 de diciembre de 2026

Seguimiento: BER-07 ([#355](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/355))

Fuentes: QA web ([#354](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/354)), revisión visual ([#344](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/344)), auditoría cruzada de PRs del Sprint 3 y PRs de remediación ([#431](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/431), [#433](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/433), [#435](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/435), [#437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437), [#438](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/438)).

## Resumen

| Defecto | Severidad | Responsable / PR de corrección | Estado | Verificación |
| :--- | :--- | :--- | :--- | :--- |
| [#429 — Nombres accesibles en Login](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/429) | Alta | `Barbara282005` ([PR #433](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/433)) | **Cerrado** | Aprobada en Chromium (390 y 1440 px) + 4 pruebas Vitest (`login-etiquetas.integration.test.tsx`). |
| Modal de cambio de rol (`UsuariosPage.tsx`): foco y tecla `Escape` | Media | `martinchinaski` ([PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437), commit `c6be36d`) | **Corregido y verificado** | Foco inicial en `Cancelar`, trampa `Tab`/`Shift+Tab`, cierre con `Escape` y retorno de foco al `<select>` de la fila; cubierto en `perfil-navegacion-estabilidad.integration.test.tsx`. |
| [#422 — Descarga duplicada de evidencias entre miniatura y visor](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/422) | Media | `Barbara282005` ([PR #431](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/431)) | **Cerrado** | Caché autenticada con limpieza síncrona por sesión + 11 pruebas Vitest (`reutilizacion-fotografia-evidencia.integration.test.tsx`). |
| Perfil web (`#326`): ruta `/perfil` sin enlace en menú y `refreshProfile()` desmontaba la SPA / arriesgaba logout al guardar | Alta | `martinchinaski` ([PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437), commit `c6be36d`) | **Corregido y verificado** | Enlace `Mi perfil` en `navigation.ts` y bloque `.ws-user` clickeable en `Navbar.tsx`; nuevo `syncUserProfile()` en `AuthContext.tsx` sin `isLoading = true`; reintento sin `location.reload()`; cubierto en Vitest. |
| Visor de evidencias (`#339`): `ArrowLeft`/`ArrowRight` cambiaban de foto con zoom activo > 100 % | Media | `martinchinaski` ([PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437), commit `c6be36d`) | **Corregido y verificado** | Se conserva el paneo horizontal nativo cuando el foco está en `.galeria-visor-ventana` con zoom > 100 %; cubierto en `galeria-evidencias.test.tsx`. |
| Contraste de foco `:focus-visible` excluido en `/registro` y codificación corrupta en `App.tsx` | Baja | `martinchinaski` ([PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437), commit `c6be36d`) | **Corregido y verificado** | Se eliminó `:not(.web-auth-register)` en `LoginPage.css` y se corrigió byte Latin-1 `0xF3` en `App.tsx`. |
| Conflicto `409` en detalle administrativo (`#346`) mostraba mensaje de cambio confirmado al fallar recarga | Baja | `mmarilao2025-pixel` ([PR #435](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/435), commit `268dcd2`) | **Cerrado** | `recargarDetalle({ porConflicto: true })` diferencia el mensaje de error ante conflicto `409` y limpia `errorActualizacion` al reintentar. |
| CSP de producción (`nginx.conf`) bloqueaba `nominatim.openstreetmap.org` en `/reportes/nuevo` (introducido en PR `#453`) y faltaba respaldo de clic manual en mapa / comuna GPS | Crítica | `martinchinaski` (PR de hardening pre-defensa) | **Corregido y verificado** | Se habilitó `https://nominatim.openstreetmap.org` en `connect-src`, se restauró la selección manual en mapa (`MapaUbicacionManual`), el respaldo editable de Comuna en GPS, la limpieza de coordenadas obsoletas y la cobertura Vitest de `CP-NEG-05` (`nuevo-incidente-ubicacion.integration.test.tsx`). |
| Endpoints internos sin autenticación (`GET /usuarios/destinatarios-notificacion/:excluirId`, `POST /notificaciones*`) y `Evidencias`/`Categorías` sin `JwtAuthGuard` en ingress directo | Crítica | `martinchinaski` (PR de hardening pre-defensa) | **Corregido y verificado** | Bloqueo `404` en `api-gateway`, nuevo `InternalServiceGuard` con comparación `timingSafeEqual` en `auth-usuarios` y `notificaciones`, `@UseGuards(JwtAuthGuard)` en `EvidenciasController` y `CategoriasController`, y `AbortSignal.timeout(3000)` en cliente de notificaciones (`67/67` suites, `566/566` tests). |

Las severidades siguen el criterio de impacto del plan de pruebas web: **Crítica** cuando bloquea completamente un flujo en producción o expone acceso sin autenticación; **Alta** cuando bloquea un flujo relevante o expone un fallo de sesión/acceso para un grupo de usuarios; **Media** cuando degrada accesibilidad, rendimiento o interacción sin bloquear completamente la función; **Baja** para inconsistencias menores de interfaz o mensajes. Todos los defectos críticos detectados en la auditoría pre-defensa de `main` quedaron corregidos y verificados antes del cierre.

## Detalle de defectos de accesibilidad y estabilización resueltos

### 1. [#429 — Nombres accesibles ausentes en Login](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/429)

- **Flujo afectado:** iniciar sesión en `/login`.
- **Entorno y rol:** Web pública, Chromium (390 y 1440 px), usuario sin sesión.
- **Observado antes de corregir:** ambos campos tenían nombre accesible vacío y sus etiquetas visibles no estaban asociadas mediante `htmlFor`/`id`.
- **Corrección y verificación:** [PR #433](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/433) (`Barbara282005`) asoció `<label htmlFor>` / `<input id>` con `useId()` y agregó 4 pruebas en `login-etiquetas.integration.test.tsx`. Issue `#429` cerrada.

### 2. Modal de cambio de rol en `UsuariosPage.tsx`: foco y tecla `Escape`

- **Flujo afectado:** confirmar o cancelar el cambio de rol de un usuario en `/usuarios` (rol `ADMIN`).
- **Observado antes de corregir (auditoría de #344 / PR #428):** el diálogo no recibía foco automáticamente al abrirse, no contenía la navegación `Tab`/`Shift+Tab` y no respondía a `Escape`.
- **Corrección:** [PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437) (commit `c6be36d`, `martinchinaski`) implementó en `web/frontend/src/pages/usuarios/UsuariosPage.tsx`:
  - Foco inicial en el botón **Cancelar** (`botonCancelarRef`).
  - Cierre sin aplicar cambios al presionar `Escape` (cuando no hay mutación en curso).
  - Contención de foco (`Tab` / `Shift+Tab`) dentro de los botones habilitados del diálogo.
  - Retorno de foco al `<select>` de la fila cuando el botón **Cambiar** queda deshabilitado tras cancelar.
- **Verificación:** prueba automatizada `"cierra el modal de cambio de rol en UsuariosPage con Escape y devuelve foco al selector de la fila"` en `web/frontend/src/tests/perfil-navegacion-estabilidad.integration.test.tsx` pasando en Vitest y `Frontend CI CD` (`46710405586`).

### 3. Estabilización de `/perfil`, visor de evidencias y cierre de sesión

- **Perfil web (`/perfil`):** [PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437) agregó el enlace navegable **Mi perfil** en `navigation.ts` y `.ws-user` en `Navbar.tsx`, y reemplazó `refreshProfile()` (que activaba `isLoading = true` y desmontaba `<AppLayout />`) por `syncUserProfile(profile)` en `AuthContext.tsx`, además de reemplazar `window.location.reload()` por recarga por estado.
- **Visor de evidencias (`#339` / `#422`):** [PR #431](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/431) eliminó la descarga HTTP duplicada entre miniatura y visor con limpieza segura ante `logout`/`401`, y [PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437) corrigió el conflicto de `ArrowLeft`/`ArrowRight` durante zoom > 100 %.
- **Cierre de sesión (`#333`):** [PR #438](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/438) aseguró `try/finally` en `AuthContext.logout()` y `navigate('/login', { replace: true })` en `Navbar.tsx`.

## Limitaciones de datos/entorno que no se clasifican como defectos de código

- En [Plan_Pruebas_Web_Roles.md](Plan_Pruebas_Web_Roles.md), `CP-WEB-11` quedó bloqueado en la corrida manual local por falta de un incidente con al menos dos fotografías en esa BD; `CP-WEB-13` (llegada automática) y `CP-NEG-05` (captura simultánea) quedaron parciales. Su lógica sí cuenta con cobertura automatizada en Vitest y `node:test` (`galeria-evidencias.test.tsx`, `useNotificaciones.test.tsx`, `nuevo-incidente-ubicacion.integration.test.tsx`).
- Las diferencias observadas originalmente en [PR #443](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/443) correspondieron a haber recorrido `https://ojociudadano.inf.uct.cl/` antes de promover `integration` → `main` y reiniciar las 5 apps en Kubero, no a ausencias en el código de `integration`.

## Estado de cierre BER-07

Todos los defectos funcionales y de accesibilidad confirmados en la plataforma Web durante el Sprint 3 cuentan con corrección integrada en `integration` y pruebas automatizadas en verde (`Frontend CI CD`).
