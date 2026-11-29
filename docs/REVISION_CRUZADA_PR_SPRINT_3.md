# Revisión cruzada y CI — Sprint 3

Registro elaborado el 26 de noviembre de 2026 para la Issue [#356](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/356), aplicando el checklist de [CHECKLIST_REVISION_CRUZADA_PR.md](CHECKLIST_REVISION_CRUZADA_PR.md). Se incluyeron los PRs del Sprint 3 dirigidos a `integration` identificados en GitHub: #312, #313 y #361–#386.

Este es un registro retrospectivo de ramas base, vínculos a Issues, revisiones y ejecuciones de Actions. No sustituye una inspección independiente de los 28 diffs: los PRs sin revisión formal siguen pendientes de revisión de contenido y de registrar el resultado en GitHub.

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

## Resumen

- Los PRs consultados apuntan a `integration`.
- Hay revisión formal registrada en 12 de los 28 PRs consultados. No se encontró una revisión formal para #312, #364, #365, #369–#373, #377, #380–#384, #385 ni #386.
- Los checks `backend-ci / pr-checks` están en verde para los PRs de backend #312, #367, #368, #375, #376 y #381.
- `frontend-ci` se incorporó en #379. Por ello, no hubo check previo al merge para los PRs web anteriores (#361–#366 y #374); #378 tampoco tuvo check del PR. El check de PR de #379 está en verde.
- #381, #385 y #386 continúan abiertos y no tienen revisión formal registrada; no deben considerarse listos para fusionar.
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
| [#381](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/381) | #275 | Abierto | No encontrada | [Éxito](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45577442034) | N/A (rutas) |
| [#382](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/382) | #293 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#383](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/383) | #297 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#384](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/384) | #291 | Fusionado | No encontrada | N/A (rutas) | N/A (rutas) |
| [#385](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/385) | #278, #280 | Abierto | No encontrada | N/A (rutas) | N/A (rutas) |
| [#386](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/386) | #304 | Abierto | No encontrada | N/A (rutas) | N/A (rutas) |

## Fallos, observaciones y pendientes

1. **Revisiones formales pendientes:** #381, #385 y #386 siguen abiertos sin aprobación/revisión formal. Los PRs ya fusionados sin revisión registrada (#312, #364, #365, #369–#373, #380, #382–#384) quedan como incumplimiento histórico del criterio de trazabilidad; no es posible reconstruir una aprobación anterior al merge.
2. **Trazabilidad:** #365 cierra #281 y #282, pero no incluye `Closes #285` aunque el cuerpo describe trabajo de esa Issue. #377 menciona #288 sin `Closes #288` y se cerró sin merge. #386 describe la implementación de #304, pero no incluye `Closes #304`.
3. **Convención de rama:** el checklist exige `feature/<número-issue>-<slug>`. #312 usa `refactor/clean-architecture-backend`; varios otros usan `feature/s3-*` en vez del número inicial de Issue, entre ellos #313, #364, #365, #369–#373, #377, #380, #382–#386. Es una desviación registrada; no se modificaron ramas.
4. **Frontend CI previo a #379:** los PRs web #361–#366 y #374 no tuvieron ejecución de `frontend-ci` antes de fusionarse, porque el workflow se agregó posteriormente en #379. Para #378 solo se encontró un check exitoso posterior al merge, no una ejecución de preintegración.
5. **Despliegue de #379:** además del check verde del PR, el workflow de `push` a `integration` tuvo una ejecución fallida: [run 45741692677](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45741692677). La ejecución exitosa [45741975983](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45741975983) corresponde a otro SHA (merge de #378), por lo que no se registra como reintento verificado del mismo commit.
6. **Correcciones observadas en PRs de backend:** #367 y #375 tuvieron observaciones bloqueantes en revisiones previas; sus revisiones finales aprobaron las correcciones y `backend-ci / pr-checks` terminó en verde para ambos.

## Criterio de preparación para merge

- **Aptos por evidencia disponible:** #367, #368, #375, #376 y #379 tienen el check aplicable de backend/frontend en verde y revisión formal registrada.
- **No fusionar aún:** #381, #385 y #386, hasta que tengan revisión cruzada formal registrada. #386 además debe agregar el vínculo `Closes #304`.
- **Limitación histórica de evidencia:** los PRs web fusionados antes de activar `frontend-ci` no tienen una corrida previa al merge; el éxito post-merge de #378 no reemplaza esa evidencia.

Los checks de Android no se incluyen como sustituto: el alcance de esta revisión pide `backend-ci` y `frontend-ci`. `backend-ci` solo se activa con cambios bajo `web/backend/**` o en su workflow; `frontend-ci` solo con cambios bajo `web/frontend/**` o en su workflow. Los jobs `build-and-push`, `migrate-prisma` y `deploy` que aparecen como `skipped` en ejecuciones de PR son esperados por sus condiciones `push`/`workflow_dispatch`; el job aplicable de PR es `pr-checks` para backend y `Frontend - lint, tests y build` para frontend.
