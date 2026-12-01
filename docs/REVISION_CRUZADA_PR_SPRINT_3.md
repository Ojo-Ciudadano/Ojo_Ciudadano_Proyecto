# Revisión cruzada y CI — Sprint 3

Registro iniciado el 26 de noviembre y actualizado al 30 de noviembre de 2026 para la Issue [#356](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/356), aplicando el checklist de [CHECKLIST_REVISION_CRUZADA_PR.md](CHECKLIST_REVISION_CRUZADA_PR.md). El registro incluye 41 PRs del Sprint 3 dirigidos a `integration`: #312, #313, #361–#398 (excepto #394, que es una Issue y no un PR) y #400–#401. El PR #399 se referencia aparte porque es un ajuste de CI sin vínculo a una Issue del Sprint 3.

Este es un registro retrospectivo de ramas base, vínculos a Issues, revisiones y ejecuciones de Actions. No sustituye una inspección independiente de los 41 diffs: los PRs sin revisión formal siguen pendientes de revisión de contenido y de registrar el resultado en GitHub.

## Revisión actualizada — 29 de noviembre de 2026

### PR #374

- Estado actual: cerrado y fusionado a `integration` el 23 de noviembre de 2026.
- Issue: #319 cerrada como completada y vinculada al merge.
- Rama: `feature/319-clustering-mapa-web`.
- Base: `integration`.
- Vinculación: `Closes #319` presente.
- Revisión cruzada: aprobación registrada por `martinchinaski`.
- Observaciones pendientes: solo una nota no bloqueante sobre referencias internas `MEDIA-1`, `MEDIA-2` y `MEDIA-3` en comentarios.
- CI aplicable: no hay checks registrados para este PR.
- Motivo: `frontend-ci` no estaba disponible como ejecución de PR cuando #374 fue abierto y fusionado; el workflow se incorporó posteriormente en #379.
- Backend CI: no aplica por no haber cambios bajo `web/backend/**`.
- Frontend CI: no tuvo ejecución previa al merge. La ausencia no representa una falla ni una omisión posterior verificable, sino una limitación histórica del pipeline.
- Conclusión: el estado de la revisión cruzada sigue válido y aprobatorio; no se detectaron observaciones nuevas ni comentarios abiertos desde la revisión anterior.

## Revisión actualizada — 1 de diciembre de 2026 (cierre de `integration`)

Actualización posterior al corte histórico del 30 de noviembre para reflejar el estado real de los PRs en `integration`:

- **PRs marcados previamente como «Abiertos / No fusionar aún» ya fueron integrados en `integration`:**
  - `#388`, `#389`, `#393` y `#398` (móvil Android, integrados el 30 de noviembre).
  - `#400` (`#337`, selector de ubicación GPS/manual, fusionado tras 4 rondas de revisión).
  - `#401` (`#318`, filtros ciudadano, aprobado tras correcciones por `martinchinaski`, con `Closes #318` y `frontend-ci` en verde).
- **PRs posteriores del Sprint 3 integrados en `integration` (`#402`–`#435`):**
  - **Backend / Infraestructura:** `#403` (puertos HTTP Gateway, cierre POST notificaciones, 32 comunas y cancelación Axios), `#406` (`kubero-main.yml` para producción en Kubero UCT), `#408` (`#322` seed mapa con 34 incidentes), `#412` (`#324` Prisma `Usuario.avatar` e índices), `#413` (`#325` API perfil, avatar y contraseña), `#415` (`#350` validación despliegue frontend K8s), `#421` (`#352` E2E registro/perfil/ubicación/notificaciones), `#425` (`#358` documentación API Sprint 3 y despliegue), `#427` (`#353` E2E filtros y permisos), `#432` (`#347` colección Postman Sprint 3).
  - **Plataforma Web:** `#409` (`#328` polling y contador notificaciones), `#411` (`#323` pruebas Vitest mapa), `#414` (`#329` vista notificaciones), `#416` (`#330` validaciones registro), `#417` (`#326` perfil web), `#418` (`#339` visor de evidencias), `#419` (`#331` integración registro), `#420` (`#340` estabilización carga de fotografías), `#424` (`#343` diseño responsivo), `#426` (`#338` ubicación manual en mapa), `#428` (`#344` revisión visual), `#430` (`#341` pruebas Vitest ubicación/visor), `#431` (`#422` reutilización de descargas autenticadas de evidencias), `#433` (`#429` etiquetas accesibles en Login), `#434` (`#345` gestión de usuarios admin), `#435` (`#346` actualización de detalle de incidente admin).
  - **Móvil Android:** `#404`, `#410` (`#309`, `#310`).
- **Observación de gobernanza registrada para mejora continua:** durante el cierre del Sprint 3 se detectaron dos auto-merges sin aprobación formal (`#417`, `#419`) y aprobaciones sin checklist explícito; las incidencias técnicas resultantes (como `PerfilPage`/enlace `/perfil`, teclado con zoom en el visor y consistencia documental) se corrigieron mediante PR dedicado sobre `integration`, y se recomienda activar *Branch Protection* en `integration` exigiendo al menos una revisión `APPROVED`.

---

## Revisión histórica — 30 de noviembre de 2026 (corte anterior)

- Los PRs #381, #385 y #386, antes abiertos, ahora están fusionados. #381 y #386 tienen aprobación formal registrada; #385 no tiene una revisión formal registrada.
- #387, #390, #391 y #392 también se fusionaron sin una revisión formal registrada.
- #393 sigue abierto con una revisión en estado `CHANGES_REQUESTED` que solicita resolver conflictos con `integration`; no se encontró aprobación posterior.
- #395, #396 y #397 tienen aprobación formal. #396 tuvo un fallo de `backend-ci` corregido: la corrida posterior quedó verde con 60/60 suites y 495/495 pruebas.
- #388, #389 y #398 siguen abiertos sin revisión formal registrada.
- #400 y #401 siguen abiertos con revisiones `CHANGES_REQUESTED`. Sus ejecuciones de `frontend-ci` están verdes, pero eso no resuelve las observaciones funcionales/de alcance. Para #400 y #401, el job de despliegue aparece como `skipped` porque solo se ejecuta en `push`; el check aplicable del PR sí finalizó en verde.
- #399 es un ajuste de CI fuera del conjunto de PRs vinculados a Issues del Sprint 3. La ejecución de `backend-ci` en `integration` tras su merge está verde: [run 46350118165](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46350118165).

## Resumen

- Los 41 PRs consultados apuntan a `integration`.
- Hay revisión formal registrada en 20 de los 41 PRs, contando tanto aprobaciones como solicitudes de cambios. No se encontró una revisión formal para #312, #364, #365, #369–#373, #377, #380, #382–#385, #387–#392 y #398.
- Los checks `backend-ci / pr-checks` están en verde para los PRs de backend #312, #367, #368, #375, #376, #381 y #396. En #396 hubo una ejecución fallida y una posterior exitosa para el commit corregido.
- `frontend-ci` se incorporó en #379. No hubo check previo al merge para los PRs web anteriores (#361–#366 y #374); #378 tampoco tuvo check del PR. Los checks de PR de #379, #395, #397, #400 y #401 están en verde.
- Siguen abiertos #388, #389, #393, #398, #400 y #401. Ninguno está listo para fusionarse según la evidencia actual: #388, #389 y #398 no tienen revisión formal; #393, #400 y #401 tienen cambios solicitados pendientes.
- #377 se cerró sin fusionarse.

## Evidencia por PR

`N/A (rutas)` significa que el cambio no coincide con los filtros de rutas de backend/frontend, por lo que GitHub Actions no dispara esos workflows. `No disponible antes del merge` significa que `frontend-ci` aún no estaba instalado/activo para ese PR. Los workflows no aplicables no se consideran checks fallidos.

| PR | Issue(s) | Estado | Revisión formal | backend-ci | frontend-ci |
|---|---|---|---|---|---|
| [#312](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/312) | #311 | Fusionado | No encontrada | [Éxito](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/43364883493) | N/A (rutas) |
| [#313](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/313) | #299 | Fusionado | Sí | N/A (rutas) | N/A (rutas) |
| [#361](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/361) | #316 | Fusionado | Sí | N/A (rutas) | No disponible antes del merge |
| [#362](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/362) | #342 | Fusionado | Sí | N/A (rutas) | No disponible antes del merge |
| [#363](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/363) | #348 | Fusionado | Sí | N/A (rutas) | No disponible antes del merge |
| [#364](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/364) | #276, #277 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#365](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/365) | #281, #282, #285 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#366](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/366) | #332 | Fusionado | Sí | N/A (rutas) | No disponible antes del merge |
| [#367](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/367) | #314 | Fusionado | Sí | [Éxito](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/44853333581) | N/A (rutas) |
| [#368](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/368) | #327 | Fusionado | Sí | [Éxito](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/44968821782) | N/A (rutas) |
| [#369](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/369) | #301 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#370](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/370) | #300 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#371](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/371) | #292 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#372](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/372) | #290 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#373](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/373) | #295 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#374](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/374) | #319 | Fusionado | Sí | N/A (rutas) | No disponible antes del merge |
| [#375](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/375) | #336 | Fusionado | Sí | [Éxito tras corrección](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45423991638) | N/A (rutas) |
| [#376](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/376) | #315 | Fusionado | Sí | [Éxito](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45239982042) | N/A (rutas) |
| [#377](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/377) | #288 | Cerrado, sin merge | No encontrada | N/A (rutas) | N/A (rutas) |
| [#378](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/378) | #317 | Fusionado | Sí | N/A (rutas) | Sin check del PR; [éxito post-merge](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45741975983) |
| [#379](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/379) | #349 | Fusionado | Sí | N/A (rutas) | [Éxito en el PR](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45741369090) |
| [#380](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/380) | #303 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#381](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/381) | #275 | Fusionado | Sí | [Éxito](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45577442034) | N/A (rutas) |
| [#382](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/382) | #293 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#383](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/383) | #297 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#384](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/384) | #291 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#385](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/385) | #278, #280 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#386](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/386) | #304 | Fusionado | Sí | N/A (rutas) | N/A (rutas) |
| [#387](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/387) | #302 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#388](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/388) | #286 | Fusionado (30-nov) | No encontrada | N/A (rutas) | N/A (rutas) |
| [#389](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/389) | #283, #284 | Fusionado (30-nov) | No encontrada | N/A (rutas) | N/A (rutas) |
| [#390](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/390) | #296 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#391](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/391) | #294 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#392](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/392) | #298 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#393](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/393) | #305 | Fusionado (30-nov) | Cambios solicitados previos | N/A (rutas) | N/A (rutas) |
| [#395](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/395) | #320 | Fusionado | Aprobada | N/A (rutas) | [Éxito en el PR](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46334095778) |
| [#396](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/396) | #394 | Fusionado | Aprobada tras correcciones | [Éxito tras corrección](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46340937256) | N/A (rutas) |
| [#397](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/397) | #321 | Fusionado | Aprobada | N/A (rutas) | [Éxito en el PR](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46343082881) |
| [#398](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/398) | #306 | Fusionado (30-nov) | No encontrada | N/A (rutas) | N/A (rutas) |
| [#400](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/400) | #337 | Fusionado (1-dic) | Aprobada tras 4 rondas (`Kurainek`) | N/A (rutas) | [Éxito en el PR](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46363966604) |
| [#401](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/401) | #318 | Fusionado (1-dic) | Aprobada tras correcciones (`martinchinaski`) | N/A (rutas) | [Éxito en el PR](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46370804053) |

## Fallos, observaciones y pendientes

1. **Revisiones formales pendientes:** siguen abiertos sin revisión formal #388, #389 y #398. #393, #400 y #401 tienen revisiones formales con cambios solicitados, todavía sin aprobación. Los PRs fusionados sin revisión registrada (#312, #364, #365, #369–#373, #377, #380, #382–#385 y #387–#392) quedan como incumplimiento histórico del criterio de trazabilidad; no es posible reconstruir una aprobación anterior al merge.
2. **Trazabilidad:** #365 cierra #281 y #282, pero no incluye `Closes #285` aunque el cuerpo describe trabajo de esa Issue. #377 menciona #288 sin `Closes #288` y se cerró sin merge. #386 describe la implementación de #304, pero no incluye `Closes #304`.
3. **Convención de rama:** el checklist exige `feature/<número-issue>-<slug>`. #312 usa `refactor/clean-architecture-backend`; varios otros usan `feature/s3-*` en vez del número inicial de Issue, entre ellos #313, #364, #365, #369–#373, #377, #380, #382–#393 y #398. Es una desviación registrada; no se modificaron ramas.
4. **Frontend CI previo a #379:** los PRs web #361–#366 y #374 no tuvieron ejecución de `frontend-ci` antes de fusionarse, porque el workflow se agregó posteriormente en #379. Para #378 solo se encontró un check exitoso posterior al merge, no una ejecución de preintegración.
5. **Despliegue de #379:** además del check verde del PR, el workflow de `push` a `integration` tuvo una ejecución fallida: [run 45741692677](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45741692677). La ejecución exitosa [45741975983](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45741975983) corresponde a otro SHA (merge de #378), por lo que no se registra como reintento verificado del mismo commit.
6. **Correcciones observadas en PRs de backend:** #367 y #375 tuvieron observaciones bloqueantes en revisiones previas; sus revisiones finales aprobaron las correcciones y `backend-ci / pr-checks` terminó en verde para ambos.
7. **Observaciones abiertas actuales:** #393 debe resolver conflictos con `integration`; #400 debe resolver los puntos funcionales, de alcance y licencia indicados en su revisión; #401 debe completar los cuatro filtros, restituir/justificar el buscador y corregir el alcance, entre otros puntos señalados por el revisor. Sus checks de frontend en verde no equivalen a aprobación.
8. **Vínculos faltantes o no canónicos:** #386 no incluye `Closes #304`; #397 no incorpora un cierre automático de #321 (la revisión sugiere cerrar la Issue tras el merge); #401 no incluye `Closes #318`. En #395 se usó `Closed #320`, que GitHub reconoce para cerrar, aunque no coincide literalmente con la forma `Closes` del checklist.

## Criterio de preparación para merge

- **Aptos por evidencia disponible en este registro histórico:** #367, #368, #375, #376, #379, #381, #395, #396 y #397 cuentan con revisión aprobatoria y el check aplicable en verde.
- **No fusionar aún:** #388, #389 y #398, hasta que tengan revisión formal; #393, #400 y #401, hasta resolver las observaciones solicitadas y obtener aprobación. #401 además debe agregar el vínculo `Closes #318`.
- **Limitación histórica de evidencia:** los PRs web fusionados antes de activar `frontend-ci` no tienen una corrida previa al merge; el éxito post-merge de #378 no reemplaza esa evidencia.

Los checks de Android no se incluyen como sustituto: el alcance de esta revisión pide `backend-ci` y `frontend-ci`. `backend-ci` solo se activa con cambios bajo `web/backend/**` o en su workflow; `frontend-ci` solo con cambios bajo `web/frontend/**` o en su workflow. Los jobs `build-and-push`, `migrate-prisma` y `deploy` que aparecen como `skipped` en ejecuciones de PR son esperados por sus condiciones `push`/`workflow_dispatch`; el job aplicable de PR es `pr-checks` para backend y `Frontend - lint, tests y build` para frontend.
