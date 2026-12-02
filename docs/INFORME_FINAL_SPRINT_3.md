# Informe final — Sprint 3 (Taller II)

## Portada

**Proyecto:** Ojo Ciudadano  
**Alcance del informe:** Taller II — Plataforma Web, Backend de Microservicios, DevOps y QA *(complementario a la aplicación móvil Android de Taller IV)*  
**Issue del informe:** [#360](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/360)  
**Fecha de corte:** 2 de diciembre de 2026  
**Repositorio:** [Ojo-Ciudadano/Ojo_Ciudadano_Proyecto](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto)  
**Entorno de producción (Kubero UCT):** [https://ojociudadano.inf.uct.cl/](https://ojociudadano.inf.uct.cl/)  
**Fuentes:** este informe y la documentación enlazada se encuentran en [`docs/`](./).

## 1. Resumen ejecutivo

Durante el Sprint 3 se completaron e integraron todas las entregas planificadas de **Taller II**: reorganización Clean Architecture en los 4 microservicios, APIs de perfil/avatar/contraseña, filtros combinados por ciudad/comuna, notificaciones leídas, mapa interactivo con clústeres y prioridades, ubicación GPS/manual, visor de evidencias, gestión administrativa de incidentes y usuarios, sistema de diseño/accesibilidad, pruebas unitarias/Vitest/E2E/Postman y despliegue continuo hacia Kubernetes UCT y **Kubero UCT**.

En infraestructura y producción, el despliegue en **Kubero UCT** (`https://ojociudadano.inf.uct.cl/`) quedó operativo con las 5 aplicaciones actualizadas (`api-gateway`, `auth-usuarios`, `incidentes`, `notificaciones`, `web-frontend`), TLS público válido (Sectigo `*.inf.uct.cl`), autodeploy habilitado mediante `KUBERO_TOKEN` y las **3 migraciones Prisma del Issue #324 aplicadas y verificadas** en las bases PostgreSQL de producción. El Project reporta **48/48 tareas planificadas en `Done`** (más 3 ítems de cierre/estabilización: `#360`, `#422` y `#429`).

## 2. Alcance y entregas (48 tareas planificadas de Taller II)

| Área | Entregas e Issues cubiertas |
| :--- | :--- |
| **Backend, arquitectura y datos** | Reorganización Clean Architecture de los 4 microservicios ([#311](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/311), [#357](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/357), [#394](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/394)); filtros por ciudad y comuna ([#314](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/314), [#315](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/315)); seed ampliado del mapa con 34 incidentes ([#322](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/322)); migración Prisma `Usuario.avatar` e índices ([#324](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/324)); API de perfil, avatar y contraseña ([#325](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/325)); notificaciones leídas ([#327](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/327)); validación de ubicación ([#336](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/336)); pruebas unitarias backend ([#334](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/334)). |
| **Mapa y filtros web** | Barra compartida de filtros ([#316](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/316)); filtros en vistas de administración y ciudadano ([#317](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/317), [#318](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/318)); agrupación, prioridades, filtrado y pruebas Vitest del mapa ([#319](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/319), [#320](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/320), [#321](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/321), [#323](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/323)). |
| **Registro, perfil, sesión y notificaciones** | Perfil web ([#326](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/326)); polling, contador y vista de notificaciones ([#328](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/328), [#329](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/329)); validaciones e integración de registro ([#330](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/330), [#331](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/331)); interceptor de sesión 401/403 ([#332](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/332)); guards por rol y cierre de sesión ([#333](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/333)); pruebas web del módulo ([#335](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/335)). |
| **Reportes y evidencias** | Selector GPS/manual ([#337](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/337)); mapa interactivo manual ([#338](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/338)); visor con carrusel y zoom ([#339](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/339)); estabilización de fotografías ([#340](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/340)); pruebas Vitest de ubicación y visor ([#341](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/341)). |
| **Administración y presentación** | Sistema de diseño web ([#342](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/342)); diseño responsivo y revisión visual ([#343](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/343), [#344](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/344)); gestión de usuarios ([#345](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/345)); actualización de detalle administrativo ([#346](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/346)). |
| **Infraestructura, QA y documentación** | Colección Postman Sprint 3 ([#347](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/347)); optimización Nginx ([#348](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/348)); CI/CD web y validación K8s/Kubero ([#349](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/349), [#350](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/350)); validación de migraciones y respaldos ([#351](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/351)); suite E2E ([#352](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/352), [#353](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/353)); QA web y defectos ([#354](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/354), [#355](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/355)); revisión cruzada ([#356](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/356)); documentación API/despliegue y manual web ([#358](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/358), [#359](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/359)). |
| **Estabilización y cierre (fuera de las 48 planificadas)** | Reutilización autenticada de evidencias ([#422](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/422) / [PR #431](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/431)); etiquetas accesibles en Login ([#429](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/429) / [PR #433](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/433)); estabilización integral de `/perfil`, visor, modal de `UsuariosPage` y documentación ([PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437)); cierre documental/Kubero ([PR #451](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/451)); geocodificación de reportes, filtros en `/dashboard`, notificaciones de nuevos incidentes y endurecimiento de seguridad/CSP pre-defensa ([PR #453](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/453) y PR de hardening final); y este informe ([#360](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/360)). |

## 3. Capturas de flujos web

Las siguientes capturas pertenecen al QA manual local descrito en [`Plan_Pruebas_Web_Roles.md`](./Plan_Pruebas_Web_Roles.md):

### Ubicación del reporte — CP-WEB-10

![Formulario de reporte durante la selección de ubicación manual](evidencias/sprint3/CP-WEB-10-manual-post-denegacion.png)

Muestra el formulario tras denegar el permiso GPS y seleccionar una ubicación manual (captura de coordenadas verificada).

### Mapa — CP-WEB-12

![Clústeres y marcadores de incidentes en el mapa](evidencias/sprint3/CP-WEB-12.png)

Demuestra la agrupación de incidentes (clústeres de 2 y 7 elementos) y su expansión al acercar el mapa.

### Notificaciones — CP-WEB-13

![Listado de notificaciones después de marcar una como leída](evidencias/sprint3/CP-WEB-13-leida.png)

Muestra la actualización del listado y la reducción del contador de no leídas de 2 a 1 sin recargar la página.

### Administración de usuarios — CP-WEB-14

![Confirmación del cambio de rol de un usuario](evidencias/sprint3/CP-WEB-14-confirmado.png)

Demuestra el cambio de rol confirmado con restauración posterior a Ciudadano, búsqueda, filtro y paginación.

Más capturas están disponibles en [`docs/evidencias/sprint3/`](./evidencias/sprint3/).

## 4. Pruebas automatizadas

Los conteos corresponden a las ejecuciones registradas en el estado final de `integration` (cada fila indica su suite y alcance, sin sumar corridas duplicadas):

| Módulo / Issue | Entorno y ejecución | Resultado verificable |
| :--- | :--- | :--- |
| **Backend completo (incluye #325, #334 y hardening interno)** | Jest en `web/backend` (`npm test`); [PR #413](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/413), [#351](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/351), [PR #453](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/453) y PR de hardening final. | **67/67 suites y 566/566 pruebas aprobadas** (`oxlint` 0 errores, 4 builds NestJS y 3 `prisma validate` OK). Incluye las pruebas unitarias exigidas por [#334](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/334), la seguridad interna `InternalServiceGuard`, el bloqueo de rutas internas en `api-gateway` y `JwtAuthGuard` en `Evidencias`/`Categorías`. |
| **Frontend completo (#323, #333, #335, #341, #422, #429, #437, #453)** | Suite híbrida `npm test` (`node:test` legacy + Vitest/jsdom) en `Frontend CI CD`; [PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437), [PR #438](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/438), [PR #451](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/451), [PR #453](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/453) y PR de hardening final. | **265/265 pruebas aprobadas** (**148** legacy `node:test` + **117** Vitest en 10 archivos), `eslint` 0 errores y `tsc -b && vite build` en verde. Cubre mapa/clústeres/filtros, geocodificación + clic manual de respaldo + GPS denegado (`CP-NEG-05`), visor/zoom/reutilización autenticada de evidencias, registro, perfil/navegación, notificaciones (polling + lectura), login accesible, guards/logout y modal de `UsuariosPage`. |
| **Contratos API en Postman — [#347](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/347)** | Colección `Ojo_Ciudadano_Sprint_3.postman_collection.json` ([PR #432](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/432)). | Cubre registro, perfil/contraseña/avatar, filtros por ciudad/comuna y marcado individual/masivo de notificaciones. |
| **E2E ciclo de vida — [#352](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/352) y [#353](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/353)** | PostgreSQL en Docker Compose + 4 microservicios locales (`incident-lifecycle-e2e.ts`); [PR #421](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/421) y [PR #427](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/427). | **17/17 checks** con reporte versionado ([REPORTE_EJECUCION_E2E_352.json](./REPORTE_EJECUCION_E2E_352.json)) en `#352` y **30/30 checks** reportados en `#353` (filtros combinados, permisos `403`/`401`, acciones admin y conflicto `409`). Nota: `REPORTE_EJECUCION_E2E_353.json` no quedó versionado en `docs/`. |

## 5. QA manual, revisión visual y defectos

### QA web — [#354](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/354)

Registro detallado en [`Plan_Pruebas_Web_Roles.md`, sección 9](./Plan_Pruebas_Web_Roles.md) (entorno local sobre `e509b09`):

| Caso | Resultado | Observación |
| :--- | :--- | :--- |
| CP-WEB-10 — GPS y ubicación manual | **Aprobado** | Verificada captura GPS, denegación de permiso y selección manual de coordenadas. |
| CP-WEB-11 — visor/carrusel/zoom | **Bloqueado (datos locales)** | Sin incidente con ≥2 fotos en la BD local; controles, carrusel, zoom y teclado cubiertos en Vitest (`galeria-evidencias.test.tsx`). |
| CP-WEB-12 — clústeres y prioridades | **Aprobado** | Clústeres de 2 y 7 incidentes, expansión al acercar, prioridades y estado en detalle. |
| CP-WEB-13 — notificaciones | **Parcial** | Lectura, contador y enlace a incidente aprobados; polling/visibilidad cubiertos en `useNotificaciones.test.tsx`. |
| CP-WEB-14 — usuarios | **Aprobado** | Búsqueda, filtro por rol, paginación, cancelar y confirmar cambio con restauración posterior. |
| CP-NEG-05 — reporte sin coordenadas | **Parcial** | Bloqueo verificado en UI y pruebas Vitest; falta captura única combinada con GPS denegado. |

### Revisión visual (#344) y seguimiento de defectos (#355)

[PR #428](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/428) auditó 224 escenarios en Chromium (320–1440 px). Todos los defectos confirmados quedaron resueltos y verificados (detalle en [`REGISTRO_DEFECTOS_SPRINT_3.md`](./REGISTRO_DEFECTOS_SPRINT_3.md)):

- **[#429](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/429) — Nombres accesibles en Login (Alta):** corregido en [PR #433](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/433) + 4 pruebas Vitest.
- **Modal de cambio de rol (`UsuariosPage.tsx`, foco y `Escape`, Media):** corregido en [PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437) (`c6be36d`) con foco inicial en `Cancelar`, trampa `Tab`/`Shift+Tab`, cierre con `Escape` y retorno de foco al selector de la fila, validado en `perfil-navegacion-estabilidad.integration.test.tsx`.
- **Estabilización adicional resuelta en Sprint 3:** descarga duplicada de evidencias ([#422](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/422) / [PR #431](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/431)), enlace `/perfil` y sincronización sin desmontaje en `PerfilPage` ([PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437)), flechas con zoom en `GaleriaEvidencias` ([PR #437](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/437)), recarga por conflicto `409` ([PR #435](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/435)) y limpieza segura en logout ([PR #438](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/438)).

## 6. Infraestructura, Kubero, Migraciones y Clean Architecture

### Producción en Kubero UCT (`https://ojociudadano.inf.uct.cl/`) y Dev UCT (`student-daalvarez`)

- **Producción Kubero UCT (rama `main`):** workflow [`.github/workflows/kubero-main.yml`](../.github/workflows/kubero-main.yml) con secreto `KUBERO_TOKEN` configurado para reinicio automático de las 5 apps (`auth-usuarios`, `incidentes`, `notificaciones`, `api-gateway`, `web-frontend`). Verificado en vivo el `2026-12-02`:
  - Las 5 aplicaciones corren en estado `Running` (`0` reinicios) con imágenes `:main` y TLS público válido (Sectigo `*.inf.uct.cl`).
  - Rutas nuevas del Sprint 3 verificadas en producción bajo mismo origen (`PATCH /api/v1/usuarios/me`, `PATCH /api/v1/usuarios/me/password` y `POST /api/v1/usuarios/me/avatar` protegidas con `401` sin token; `AvatarStorageService` inicializado con `user-avatars`).
- **Integración continua en Kubernetes UCT (`student-daalvarez`, rama `integration`):** validado en [`VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md`](./VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md) (run `46573045835` correlacionada con `web-frontend` `1/1 Running` y probes `/healthz`). El host `ojociudadano.dev.censei.cl` conserva certificado autofirmado por ser entorno de desarrollo; producción opera sobre Kubero con TLS confiable.

### Migraciones Prisma y respaldos — [#351](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/351)

Detalle completo en [`VALIDACION_MIGRACIONES_RESPALDO_351.md`](./VALIDACION_MIGRACIONES_RESPALDO_351.md):

- **Docker Compose local:** respaldo previo con `scripts/backup-db.sh`, `gzip -t`, restauración en 3 bases, aplicación e idempotencia de las 3 migraciones `#324`, validación de nulabilidad e índices y `556/556` pruebas en verde. Se agregó `/backups/` al `.gitignore`.
- **Kubero producción (`RUN_MIGRATIONS=true`):** verificadas en los registros de arranque del `2026-12-02`:
  - `auth-usuarios` (`auth_db`): `2/2` migraciones aplicadas (`20261201023403_add_usuario_avatar`).
  - `incidentes` (`incidentes_db`): `3/3` migraciones aplicadas (`20261201023403_add_ubicacion_query_indexes`).
  - `notificaciones` (`notificaciones_db`): `2/2` migraciones aplicadas (`20261201023403_add_notificacion_usuario_index`).
- **Kubernetes UCT Dev (`student-daalvarez`):** las 3 instancias `postgres:16-alpine` corren `1/1 Running` con PVCs `2Gi Bound` (`cinder-ceph`); las migraciones de `auth-usuarios` (`46567678765`) e `incidentes` (`46567685451`) se aplicaron vía `workflow_dispatch`, mientras `notificaciones` (`46567691379`/`46817374535`) falló por cuota de CPU/memoria del namespace dev (se ajustó `limits.cpu` a `150m` en `backend-ci.yml`). No existen `CronJobs` de backup desplegados en `student-daalvarez` (respaldos en producción administrados por addons PostgreSQL de Kubero).

### Clean Architecture (#311, #357) y Revisión Cruzada (#356)

- **Clean Architecture:** auditoría verificada en [PR #403](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/403) y reconfirmada sobre el estado final de `integration`: **0 violaciones de capas** en los 4 microservicios backend (`api-gateway`, `auth-usuarios`, `incidentes`, `notificaciones`) y **0 llamadas HTTP directas** desde vistas/componentes del frontend web (toda comunicación encapsulada en `web/frontend/src/services/`).
- **Revisión cruzada y gobernanza:** [`REVISION_CRUZADA_PR_SPRINT_3.md`](./REVISION_CRUZADA_PR_SPRINT_3.md) consolida el historial del Sprint 3 (incluyendo los cierres `#400`–`#435` y las lecciones de gobernanza frente a auto-merges sin revisión).

## 7. Documentación entregada

- Contratos API y operación: [`API_FILTROS_INCIDENTES.md`](./API_FILTROS_INCIDENTES.md), [`API_PERFIL_USUARIO.md`](./API_PERFIL_USUARIO.md), [`API_NOTIFICACIONES_LEIDAS.md`](./API_NOTIFICACIONES_LEIDAS.md), [`DESPLIEGUE_WEB_K8S_GHCR.md`](./DESPLIEGUE_WEB_K8S_GHCR.md) y [`VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md`](./VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md) ([#358](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/358), [#350](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/350)).
- Manual de usuario web actualizado a la interfaz vigente de Sprint 3 (Ciudadano y Administrador): [`MANUAL_USUARIO_WEB.md`](./MANUAL_USUARIO_WEB.md) ([#359](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/359)).
- QA, defectos y gobernanza: [`Plan_Pruebas_Web_Roles.md`](./Plan_Pruebas_Web_Roles.md), [`REGISTRO_DEFECTOS_SPRINT_3.md`](./REGISTRO_DEFECTOS_SPRINT_3.md) y [`REVISION_CRUZADA_PR_SPRINT_3.md`](./REVISION_CRUZADA_PR_SPRINT_3.md).

## 8. Métricas del Project e Issues (Taller II)

**Fuente:** [Project #2, vista Taller II filtrada por Sprint 3](https://github.com/orgs/Ojo-Ciudadano/projects/2/views/1?sliceBy%5Bvalue%5D=Taller+II).

El conjunto oficial de **48 tareas planificadas** corresponde a `#311`, `#314`–`#359` y `#394` (`1 + 46 + 1 = 48`, contabilizando `#311` una sola vez; `#394` figura mediante su [PR #396](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/396)). Los 3 elementos adicionales de seguimiento/cierre son `#360`, `#422` y `#429`.

| Métrica del Project (Taller II — Sprint 3) | Resultado |
| :--- | :--- |
| Elementos visibles en la vista Sprint 3 | 51 |
| Tareas planificadas (`Done`) | **48 / 48** |
| Filas adicionales de cierre/estabilización (`#360`, `#422`, `#429`) | **3 / 3** (`Done`) |
| Horas asignadas (48 planificadas) | 165 h |
| Horas reales registradas (48 planificadas) | 165 h *(nota abajo)* |
| Horas adicionales (`#360`, `#422`, `#429`) | 6 h |
| Total horas registradas (51 elementos) | 171 h |

> *Nota metodológica sobre horas:* las horas reales registradas en el tablero reflejan la estimación base planificada asignada a cada ítem (sin cronometraje granular por tarea), por lo que la diferencia nominal es `0 h`.

## 9. Pendientes residuales y mejoras post-Sprint 3

| Pendiente | Impacto | Acción sugerida |
| :--- | :--- | :--- |
| Casos manuales parciales/bloqueados en QA local (`CP-WEB-11`, `CP-WEB-13` polling en vivo, `CP-NEG-05` captura única). | Bajo: la lógica está cubierta por pruebas automatizadas en Vitest y `node:test`. | Completar capturas sobre Kubero una vez cargadas evidencias demo con ≥2 fotografías. |
| Reporte JSON `REPORTE_EJECUCION_E2E_353.json` no versionado en `docs/`. | Bajo: el script y sus 30 checks están en `web/backend/test/incident-lifecycle-e2e.ts` ([PR #427](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/427)). | Ejecutar `npm run test:e2e:lifecycle` y versionar el JSON si se requiere evidencia estática adicional. |
| Respaldos programados en `student-daalvarez` y migración `notificaciones` en entorno dev UCT. | Bajo para producción: Kubero ya tiene las 3 migraciones aplicadas y respaldos gestionados por addon. | Aplicar CronJob de respaldo `#154` si el entorno dev UCT sigue activo en ciclos posteriores. |
| Gobernanza de merges en GitHub. | Medio: durante el sprint se produjeron auto-merges y aprobaciones sin checklist. | Activar *Branch Protection* en `integration` y `main` exigiendo al menos 1 revisión `APPROVED` y CI en verde. |

## 10. Conclusión

El Sprint 3 cierra con **48/48 tareas planificadas de Taller II completadas**, arquitectura limpia verificada (**0 violaciones** en los 4 microservicios backend y separación de servicios en frontend), **566/566 pruebas backend** y **265/265 pruebas frontend** en verde, todos los defectos confirmados de la plataforma web y seguridad interna corregidos, y el entorno de producción en **Kubero UCT (`https://ojociudadano.inf.uct.cl/`)** actualizado, con las 3 migraciones Prisma del Sprint 3 aplicadas y autodeploy habilitado mediante `KUBERO_TOKEN`.
