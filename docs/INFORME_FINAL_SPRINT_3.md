# Informe final — Sprint 3

## Portada

**Proyecto:** Ojo Ciudadano  
**Issue del informe:** [#360](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/360)  
**Fecha de corte:** 2 de diciembre de 2026, 00:29 (UTC-3)  
**Repositorio:** [Ojo-Ciudadano/Ojo_Ciudadano_Proyecto](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto)  
**Fuentes:** este informe y la documentación enlazada se encuentran en [`docs/`](./).

## 1. Resumen ejecutivo

Durante el Sprint 3 se integraron mejoras en los filtros, el mapa y sus clústeres, el registro y perfil, las notificaciones, la ubicación GPS/manual, el visor de evidencias, la administración y el despliegue web. Se agregaron pruebas unitarias, de componentes y E2E, y se ejecutó QA manual en un entorno local.

El cierre es **verificable con limitaciones**: existen resultados aprobados y capturas para varios flujos, pero no todos los casos tienen evidencia persistente. La revisión de infraestructura acredita el despliegue del frontend y una validación local de migraciones y respaldos; **no** acredita la aplicación de migraciones ni respaldos remotos en Kubernetes UCT o Kubero. El Project reporta las 48 tareas planificadas en `Done`, con 165 horas asignadas y 165 reales. La Issue de este informe, #360, está aparte y permanece `In Progress` hasta el merge del PR de cierre.

## 2. Alcance y entregas

| Entrega | Resultado y trazabilidad |
| :--- | :--- |
| Backend y arquitectura | Reorganización de los cuatro microservicios en capas, con limpieza de archivos obsoletos ([#311](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/311)); perfil, avatar y cambio de contraseña ([#325](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/325)); validación de ubicación ([#336](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/336)); filtros por ciudad y comuna ([#314](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/314), [#315](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/315)); notificaciones leídas ([#327](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/327)). |
| Mapa y filtros web | Agrupación, prioridades y filtrado de marcadores y clústeres ([#319](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/319), [#320](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/320), [#321](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/321), [#323](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/323)); filtros en vistas de ciudadano y administración ([#317](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/317), [#318](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/318)). |
| Registro, perfil y notificaciones | Formularios e integración de registro ([#330](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/330), [#331](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/331)), perfil ([#326](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/326)), actualizaciones y controles de notificaciones ([#328](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/328), [#329](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/329)). |
| Reportes y evidencias | Selector GPS/manual, ubicación en mapa, visor y carga de fotos ([#337](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/337), [#338](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/338), [#339](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/339), [#340](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/340)). |
| Administración y presentación | Búsqueda, paginación y cambio de rol ([#345](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/345)); detalle administrativo ([#346](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/346)); ajustes responsivos y visuales ([#342](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/342), [#343](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/343), [#344](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/344)). |
| Infraestructura, documentación y pruebas | CI/CD web ([#349](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/349)), validación de despliegue ([#350](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/350)), pruebas E2E ([#352](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/352), [#353](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/353)), documentación técnica ([#358](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/358)) y manual ([#359](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/359)). |

El estado cerrado de una Issue acredita su cierre en GitHub, no por sí solo la verificación de cada criterio ni la disponibilidad de evidencia de ejecución.

## 3. Capturas de flujos web

Las siguientes capturas pertenecen al QA local descrito en [`Plan_Pruebas_Web_Roles.md`](./Plan_Pruebas_Web_Roles.md). No representan el entorno Kubernetes ni Kubero.

### Ubicación del reporte — CP-WEB-10

![Formulario de reporte durante la selección de ubicación manual](evidencias/sprint3/CP-WEB-10-manual-post-denegacion.png)

Muestra el formulario tras denegar el permiso GPS y seleccionar una ubicación manual. Se verificó la captura de coordenadas; **no se envió el reporte**.

### Mapa — CP-WEB-12

![Clústeres y marcadores de incidentes en el mapa](evidencias/sprint3/CP-WEB-12.png)

Demuestra la agrupación de incidentes; el caso registró clústeres de 2 y 7 elementos y su expansión al acercar el mapa.

### Notificaciones — CP-WEB-13

![Listado de notificaciones después de marcar una como leída](evidencias/sprint3/CP-WEB-13-leida.png)

Muestra la actualización del listado y la reducción del contador de no leídas de 2 a 1 sin recargar la página.

### Administración de usuarios — CP-WEB-14

![Confirmación del cambio de rol de un usuario](evidencias/sprint3/CP-WEB-14-confirmado.png)

Demuestra el cambio de rol confirmado. El rol se restauró luego a Ciudadano y se verificó; el caso también cubrió búsqueda, filtro y paginación.

Más capturas de estos flujos y sus limitaciones están en [`docs/evidencias/sprint3/`](./evidencias/sprint3/) y en la matriz de ejecución del plan.

## 4. Pruebas automatizadas

Los conteos corresponden a ejecuciones en ramas/commits y entornos distintos; **no se suman** como si fueran una única corrida.

| Tipo / Issue | Entorno y ejecución | Resultado verificable |
| :--- | :--- | :--- |
| Mapa, prioridades, clústeres y filtros — [#323](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/323) | Vitest/jsdom; [PR #411](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/411) y comentario de cierre de la Issue. | 71/71 pruebas del mapa y 203/203 en la suite frontend; 17 pruebas nuevas. La suite legacy reportó 132/132. Las comprobaciones DOM no sustituyen por sí solas la prueba visual en navegador. |
| Registro web, perfil y notificaciones — [#335](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/335) | Suite local frontend; [PR #436](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/436). | `npm test`: 257/257 aprobadas; incluye validación de registro, perfil, polling y lectura de notificaciones. TypeScript y `git diff --check` sin errores. |
| Ubicación y visor de evidencias — [#341](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/341) | Vitest local; [PR #430](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/430). | Focalizadas 16/16; Vitest 87/87; legacy 146/146; total 233/233. Build correcto; lint sin errores y dos advertencias preexistentes. |
| Registro, perfil, ubicación manual y notificación — [#352](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/352) | PostgreSQL de Docker Compose y Gateway/microservicios ejecutados localmente en puertos 3100–3103; [PR #421](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/421). No fue un stack completo de aplicaciones en Compose. | 17/17 checks aprobados. El reporte [REPORTE_EJECUCION_E2E_352.json](./REPORTE_EJECUCION_E2E_352.json) registra la corrida del 1-dic 05:55 UTC y los checks de registro `201`, duplicado `409`, perfil, creación del incidente, permisos, notificación e historial. El PR informa dos corridas consecutivas satisfactorias. |
| Filtros combinados y permisos por rol — [#353](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/353) | PostgreSQL de Docker Compose y servicios levantados localmente; [PR #427](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/427). | 30/30 checks aprobados; también pasaron Prettier, Oxlint y TypeScript. El PR registra un primer intento fallido con servicios desactualizados y el éxito tras actualizarlos. El JSON de ejecución citado en el PR (`REPORTE_EJECUCION_E2E_353.json`) no está en `docs/`. |
| Unitarias de registro, perfil y contraseña backend — [#334](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/334) | No se localizó un PR ni una ejecución individual enlazada a la Issue en las evidencias consultadas. | **Sin evidencia individual verificable** para asociar un conteo a #334. La suite completa posterior descrita para #351 es una referencia del backend, no reemplaza el registro específico de esta Issue. |
| Suite completa backend — validación local de [#351](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/351) | Docker Compose local, con datos sintéticos; detalle en [`VALIDACION_MIGRACIONES_RESPALDO_351.md`](./VALIDACION_MIGRACIONES_RESPALDO_351.md). | 65/65 suites y 556/556 pruebas; lint, cuatro builds y validaciones Prisma exitosas según el registro. Esta ejecución no valida Kubernetes UCT ni Kubero. |

## 5. QA manual y revisión visual

### QA web — [#354](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/354)

Registro de ejecución: [`Plan_Pruebas_Web_Roles.md`, sección 9](./Plan_Pruebas_Web_Roles.md).

**Entorno:** frontend local `http://127.0.0.1:5173`, servicios locales, Chrome 150/Electron 43 y, para la continuación de ubicación, Chrome 158 en Windows 11; ejecución registrada sobre `e509b09`.

| Caso | Resultado al corte | Alcance probado / evidencia pendiente |
| :--- | :--- | :--- |
| CP-WEB-10 — GPS y ubicación manual | Aprobado en el plan | Se comprobó GPS, denegación del permiso y selección manual. No se envió el reporte; las capturas distinguen las cuentas Demo Uno y Demo Tres. |
| CP-WEB-11 — visor/carrusel/zoom | Bloqueado por datos de prueba | El incidente revisado no tenía fotografías; no se encontró un incidente con al menos dos imágenes. No se crearon datos sin mecanismo de limpieza reversible. |
| CP-WEB-12 — clústeres y prioridades | Aprobado | Se observaron 9 incidentes en clústeres de 2 y 7, marcadores de prioridades Baja/Media/Alta y detalle con estado. |
| CP-WEB-13 — notificaciones | Parcial | Marcado como leído, contador y acceso al incidente comprobados; no se generó una notificación nueva mientras la bandeja estaba abierta, por lo que la llegada automática no quedó verificada. |
| CP-WEB-14 — usuarios | Aprobado | Búsqueda, filtro por rol, paginación, cancelar y confirmar cambio. El rol de prueba se restauró. |
| CP-NEG-05 — reporte sin coordenadas | Parcial | No se envió el formulario. Falta una captura que muestre simultáneamente GPS denegado, formulario completo y botón de envío deshabilitado. |

### Revisión visual — [#344](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/344)

El [PR #428](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/428) registra 224 escenarios de revisión en Chromium, seis anchos de pantalla (320–1440 px), correcciones y revalidación; reporta 227/227 pruebas, lint sin errores y build exitoso. No es una certificación completa WCAG.

La auditoría detectó dos defectos de accesibilidad:

- [#429 — nombres accesibles ausentes en Login](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/429): cerrada; [PR #433](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/433) registra verificación aprobada a 390 y 1440 px.
- Modal de cambio de rol: foco no contenido correctamente y Escape no cierra el diálogo. Severidad media; el [`REGISTRO_DEFECTOS_SPRINT_3.md`](./REGISTRO_DEFECTOS_SPRINT_3.md) indica que sigue sin Issue individual, responsable ni verificación posterior. Debe mantenerse pendiente.

No se registraron otros fallos funcionales confirmados durante esta ejecución manual.

## 6. E2E, infraestructura y operaciones

### Despliegue frontend — [#350](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/350)

La evidencia consolidada está en [`VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md`](./VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md):

- La ejecución [GitHub Actions 46573045835](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46573045835) desde `integration` completó CI, publicación y despliegue; se correlacionó la imagen con el pod `1/1 Running` del namespace `student-daalvarez`.
- El endpoint `/healthz` y las probes están documentados. Kubero (`ojociudadano.inf.uct.cl`) sirvió la SPA con TLS válido y encaminó `/api` al Gateway (respuesta 401 de API, sin demostrar una operación autenticada exitosa).
- El certificado de `ojociudadano.dev.censei.cl` no es confiable públicamente. Este host de desarrollo no debe presentarse como TLS validado.

### Migraciones y respaldos — [#351](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/351)

La verificación local con datos sintéticos respaldó, restauró y migró las tres bases; comprobó conservación de conteos/relaciones, campo nullable e índices, y una segunda ejecución idempotente. El detalle está en [`VALIDACION_MIGRACIONES_RESPALDO_351.md`](./VALIDACION_MIGRACIONES_RESPALDO_351.md).

**Resultado por entorno:** Docker Compose local, satisfactorio. Kubernetes UCT y bases de Kubero, no verificados: no había contexto Kubernetes autorizado y no se intervino en entornos remotos. Por lo tanto, el criterio integral remoto queda pendiente, aunque la Issue aparezca cerrada en GitHub. La validación no permite demostrar retrospectivamente un respaldo remoto previo.

### CI y revisión cruzada — [#356](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/356)

El registro [`REVISION_CRUZADA_PR_SPRINT_3.md`](./REVISION_CRUZADA_PR_SPRINT_3.md) cubre 41 PRs del conjunto inicial: 20/41 tienen revisión formal registrada. Para otros PRs no se encontró aprobación/revisión formal; la ausencia se conserva como limitación de gobernanza, no como fallo de CI. Los checks omitidos por filtros o por haberse incorporado el workflow después se distinguen de los fallidos. El registro también documenta fallos corregidos y ejecuciones exitosas posteriores.

La revisión se actualizó con integraciones posteriores a `integration`, pero sus resúmenes históricos conservan cortes anteriores y contienen estados que deben leerse con su fecha. Una corrida verde acredita los checks aplicables a esa versión; no reemplaza una aprobación formal ni prueba flujos manuales.

### Arquitectura y contratos API — [#357](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/357)

La auditoría y correcciones se reflejan en [PR #403](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/403) y en los cambios de arquitectura relacionados, incluida [#394](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/394). El PR reporta cero violaciones de capas en los cuatro microservicios, backend 62/62 suites y 502/502 pruebas, y frontend 37/37 suites y 186/186 pruebas. También registra la eliminación de una ruta pública no autenticada de notificaciones y la alineación de filtros.

Esto acredita los hallazgos y validaciones informados en esos cambios; no implica que todos los PRs del Sprint tuvieran una revisión formal individual. La Issue de Clean Architecture [#311](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/311) se contabiliza **una sola vez** en las métricas.

## 7. Documentación entregada

- Documentación técnica de API y despliegue: [`API_FILTROS_INCIDENTES.md`](./API_FILTROS_INCIDENTES.md), [`API_PERFIL_USUARIO.md`](./API_PERFIL_USUARIO.md), [`API_NOTIFICACIONES_LEIDAS.md`](./API_NOTIFICACIONES_LEIDAS.md) y [`DESPLIEGUE_WEB_K8S_GHCR.md`](./DESPLIEGUE_WEB_K8S_GHCR.md), asociadas a [#358](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/358).
- Manual de los roles Ciudadano y Administrador: [`MANUAL_USUARIO_WEB.md`](./MANUAL_USUARIO_WEB.md), asociado a [#359](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/359). Incluye diferencias observadas en Kubero: ubicación manual y algunos filtros no aparecieron en ese despliegue.

La documentación describe el comportamiento y las limitaciones observadas; no equivale a certificar como disponibles los controles que no aparecieron en el entorno recorrido.

## 8. Métricas del Project e Issues

**Corte de las capturas:** 2 de diciembre de 2026, 00:29 (UTC-3). Fuente: [Project #2, vista Taller II filtrada por Sprint 3](https://github.com/orgs/Ojo-Ciudadano/projects/2/views/1?sliceBy%5Bvalue%5D=Taller+II).

La vista filtrada del Project muestra 51 elementos. El conjunto oficial de **48 tareas planificadas** es: [#311](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/311), todas las Issues desde [#314](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/314) hasta [#359](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/359), inclusive, y [#394](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/394): `1 + 46 + 1 = 48`. La #311 se cuenta una sola vez. En la vista, #394 está representada por su [PR #396](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/396), que cierra esa Issue; no es una tarea adicional. Las otras tres filas visibles ([#360](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/360), [#422](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/422) y [#429](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/429)) quedan fuera de ese conjunto planificado.

| Métrica del Project | Resultado |
| :--- | :--- |
| Elementos visibles en la vista Sprint 3 | 51 |
| Estado `Done` en la vista | 50 |
| Estado `In Progress` en la vista | 1 — [#360](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/360) |
| Tareas planificadas | 48 |
| Estado de las 48 planificadas | 48 `Done` |
| Horas asignadas (48 planificadas) | 165 h |
| Horas reales (48 planificadas) | 165 h |
| Diferencia real − asignada (48 planificadas) | 0 h |
| Filas adicionales a las 48 tareas | 3: #360, #422 y #429 |
| Horas asignadas / reales (3 filas adicionales) | 6 h / 6 h |
| Horas asignadas / reales (51 elementos visibles) | 171 h / 171 h |

La suma incluye cada tarea planificada una vez; en particular, #311 aparece una sola vez. PR #396 (3 h asignadas / 3 reales) es la representación en la vista de la tarea #394. Las tres filas fuera del conjunto planificado son #360 (3/3 h, `In Progress`), #422 (1/1 h, `Done`) y #429 (2/2 h, `Done`). Sus 6 h se muestran aparte. Las horas reales son las registradas por el equipo en el Project.

El estado y las horas reflejan las columnas visibles del Project en las capturas compartidas, no una inferencia a partir del estado de cierre de Issues en GitHub. #360 corresponde al informe actual y pasará a `Done` al fusionarse el PR que lo cierre.

## 9. Pendientes, impacto y evidencia faltante

| Pendiente | Impacto | Seguimiento / evidencia |
| :--- | :--- | :--- |
| Sin captura del formulario completo con GPS denegado y botón deshabilitado (CP-NEG-05). | No se puede comprobar visualmente todo el criterio negativo de envío sin coordenadas. | [`Plan_Pruebas_Web_Roles.md`](./Plan_Pruebas_Web_Roles.md), caso CP-NEG-05; capturas actuales enlazadas allí. |
| No se probó el visor con un incidente que tenga al menos dos fotos (CP-WEB-11). | Carrusel y zoom no quedaron verificados manualmente en ese flujo integrado; las pruebas automatizadas de [#341](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/341) sí cubren los controles simulados. | [#339](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/339), [#341](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/341). |
| No se generó una notificación nueva mientras la bandeja estaba abierta (CP-WEB-13). | La llegada automática/polling no se verificó manualmente; lectura y contador sí. | [`Plan_Pruebas_Web_Roles.md`](./Plan_Pruebas_Web_Roles.md), CP-WEB-13; pruebas de componente en [#335](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/335). |
| Defecto de foco/Escape en modal de cambio de rol sin Issue individual, responsable ni nueva verificación. | Barrera de navegación por teclado de severidad media; mantener abierto hasta registrar y retestar. | [`REGISTRO_DEFECTOS_SPRINT_3.md`](./REGISTRO_DEFECTOS_SPRINT_3.md); seguimiento de cierre [#355](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/355). |
| Migraciones y respaldos remotos no verificados. | No se puede afirmar conservación de datos ni respaldo previo en UCT/Kubero. | [#351](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/351) y [`VALIDACION_MIGRACIONES_RESPALDO_351.md`](./VALIDACION_MIGRACIONES_RESPALDO_351.md). |
| Sin resultado individual recuperable para las unitarias de backend de #334. | El cierre de la Issue no permite acreditar el conteo ni la evidencia de esa suite concreta. | [#334](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/334); no se encontró enlace de ejecución/PR en las fuentes consultadas. |
| El reporte JSON de E2E #353 no está versionado en `docs/`. | El resultado 30/30 se respalda en el texto del [PR #427](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/427), pero no hay artefacto estructurado local enlazable. | [#353](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/353), [PR #427](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/427). |
| PRs integrados sin revisión formal documentada en el registro de #356. | Menor trazabilidad independiente de la revisión de contenido; los checks aplicables no sustituyen una aprobación. | [`REVISION_CRUZADA_PR_SPRINT_3.md`](./REVISION_CRUZADA_PR_SPRINT_3.md); habilitar protección de rama con aprobación requerida. |

## 10. Conclusión

El Sprint 3 dejó integradas las funcionalidades principales del alcance y evidencia de pruebas automatizadas y manuales en los flujos que pudieron ejecutarse. Las pruebas E2E registradas para #352 y #353 aprobaron en entornos locales; el QA web confirmó ubicación, mapa, lectura de notificaciones y administración de usuarios con los límites descritos.

El cierre no debe interpretarse como certificación completa de todos los entornos: la ejecución manual dejó casos parciales/bloqueados, la validación remota de migraciones y respaldos no se realizó, y permanece un defecto de teclado pendiente de seguimiento. El Project registra las 48 tareas planificadas en `Done`, con 165 horas asignadas y 165 reales; #360 permanece `In Progress` hasta fusionar este informe. Las 51 filas de la vista suman 171 horas asignadas y 171 reales. Las limitaciones se mantienen explícitas para evitar confundir cierre administrativo con evidencia técnica.
