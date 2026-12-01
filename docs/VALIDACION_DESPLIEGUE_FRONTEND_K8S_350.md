# Validación del despliegue continuo del frontend en Kubernetes UCT (#350)

## 1. Resumen ejecutivo

Auditoría local y remota de solo lectura realizada el **2026-12-01**, con corte
de evidencias actualizado a las **04:17 UTC**, desde
`feature/350-validar-despliegue-frontend-k8s` en el SHA
`5a231446110bfc7e226ad91f9e5c3bb330bccc70`.

El pipeline cuenta con ejecuciones reales de CI y CD exitosas desde
`integration`. La ejecución completada más reciente construyó y publicó una
imagen etiquetada con el SHA, configuró `kubectl`, actualizó el Deployment y
esperó satisfactoriamente el rollout. La configuración estática de Nginx,
Deployment, Service, ConfigMap e Ingress es coherente.

El Issue no puede considerarse terminado: faltan la coordinación requerida,
la lectura del estado efectivo de Kubernetes y la correlación del `imageID` de
los pods. Además, `ojociudadano.dev.censei.cl` presenta un certificado
autofirmado no confiable públicamente, por lo que el criterio de TLS válido no
se cumple. No se ejecutó ningún despliegue ni operación remota de escritura.

## 2. Estado inicial de Git

- Rama encontrada al inicio: `feature/324-prisma-avatar-indices`.
- SHA encontrado: `cb4b39073e2e240c95c3b69e1d7aabee61ade055`.
- Árbol de trabajo y staging: limpios.
- `origin/integration` avanzó por fast-forward hasta `5a231446...`.
- No se encontraron rama remota ni Pull Request duplicados para #350.
- No se descartaron, ocultaron ni sobrescribieron cambios ajenos.

## 3. Estado de Issues y Pull Requests relacionados

| Issue | Estado observado | Pull Request | Integración |
| --- | --- | --- | --- |
| #324 | Cerrado como completado | #412 | Merge `5a231446...` en `integration` |
| #348 | Cerrado como completado | #363 | Merge `3e7e29d0...` en `integration` |
| #349 | Cerrado como completado | #379 | Merge `b34710a7...` en `integration` |
| #350 | Abierto | No existe | Pendiente |

#324 fue fusionado por el equipo y no es una dependencia técnica de #350. Los
cambios de #348 y #349 están presentes en `integration`; se auditaron sin
reimplementarlos.

## 4. Rama y SHA base

- Rama: `feature/350-validar-despliegue-frontend-k8s`.
- Base: `integration` actualizado mediante fast-forward.
- SHA base y HEAD auditado: `5a231446110bfc7e226ad91f9e5c3bb330bccc70`.
- `origin/integration` coincidía con ese SHA al crear la rama.
- Durante la verificación final, `origin/integration` avanzó a `9911c0e0...`
  por el merge #414. No se incorporó ese avance porque merge/rebase están
  prohibidos en esta etapa.

## 5. Arquitectura actual de despliegue

Flujo UCT comprobado por configuración:

1. Un `push` a `integration` que modifica el frontend o su workflow activa
   `frontend-ci.yml`.
2. CI usa Node 24, ejecuta `npm ci`, lint, pruebas y build.
3. CD construye `web/frontend/Dockerfile`, publica `web:latest` y
   `web:<github.sha>` en GHCR.
4. CD ejecuta `kubectl set image` sobre `deployment/web-frontend` en
   `student-daalvarez` y espera `kubectl rollout status`.
5. El Ingress de `ojociudadano.dev.censei.cl` dirige `/` a
   `web-frontend-svc:80`.
6. Nginx sirve la SPA y proxifica `/api/` a `api-gateway-svc:3000`, conservando
   el prefijo `/api/v1`.

El workflow no crea ni actualiza Deployment, Service, ConfigMap o Ingress; da
por existentes esos recursos y solo cambia la imagen del Deployment.

## 6. Auditoría de `frontend-ci.yml`

- Eventos: `pull_request` y `push` hacia `integration`.
- Filtros: `web/frontend/**` y el propio workflow.
- No existe `workflow_dispatch`.
- En PR se ejecuta solo CI; en `push` se ejecutan CI y, si CI pasa, CD.
- CI: Node 24, caché npm, `npm ci`, lint, suite híbrida y build.
- CD: login a GHCR con `GITHUB_TOKEN`, build multi-etapa y publicación.
- Tags: mutable `latest` e inmutable por SHA completo.
- Destino: `student-daalvarez`, `deployment/web-frontend`, contenedor
  `web-frontend`.
- Comprobación: `rollout status --timeout=180s`.
- Concurrencia: no cancela ejecuciones `push`; sí puede cancelar PR anteriores.
- Una ejecución verde de PR acredita CI, no CD.
- Una ejecución verde de `push` acredita que los comandos de build, publicación,
  actualización y rollout terminaron; no conserva por sí sola el `imageID` de
  los pods ni demuestra funcionalidad HTTPS.
- Los cambios exclusivos en `infrastructure/k8s/**` no activan este workflow y
  tampoco son aplicados por él. Este límite debe mantenerse explícito durante
  la validación controlada.

## 7. Historial de GitHub Actions

Consulta pública de solo lectura al workflow `frontend-ci.yml`:

| Run | SHA | Fecha UTC | CI | CD | Resultado |
| --- | --- | --- | --- | --- | --- |
| [46573045835](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46573045835) | `9911c0e...` | 2026-12-01 04:04 | Éxito | Éxito | Éxito |
| [46566954396](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46566954396) | `4a77643...` | 2026-12-01 03:13 | Éxito | Éxito | Éxito |
| [46563039703](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46563039703) | `4de872f...` | 2026-12-01 02:41 | Éxito | Éxito | Éxito |
| [46560836644](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46560836644) | `ab57629...` | 2026-12-01 02:24 | Éxito | Éxito | Éxito |
| [46517018902](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46517018902) | `b73a419...` | 2026-11-30 21:27 | Éxito | Éxito | Éxito |
| [46378247931](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46378247931) | `0c1a36c...` | 2026-11-30 08:01 | Éxito | Éxito | Éxito |
| [46350112055](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46350112055) | `4192c69...` | 2026-11-30 03:56 | Éxito | Éxito | Éxito |
| [46338709205](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46338709205) | `0fa048f...` | 2026-11-30 02:05 | Éxito | Éxito | Éxito |
| [45741975983](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45741975983) | `710390e...` | 2026-11-26 02:22 | Éxito | Éxito | Éxito |
| [45741692677](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45741692677) | `b34710a...` | 2026-11-26 02:19 | Éxito | Fallo al construir/publicar | Fallo |

En la run completada más reciente, todos los pasos de publicación,
configuración de `kubectl`, despliegue y rollout finalizaron correctamente.
HEAD no generó otra run porque el merge #324 no modificó las rutas observadas
por el workflow. No hay diferencias de frontend, workflow o manifiestos
frontend entre `4a77643...` y el HEAD auditado. El merge #414 posterior sí
modificó tres archivos funcionales del frontend y activó la run `46573045835`:
CI, publicación, despliegue y rollout finalizaron correctamente. Con ella se
contabilizan nueve ejecuciones históricas exitosas de CI/CD desde `integration`.

## 8. Auditoría del Dockerfile

- Build multi-etapa: `node:20-alpine` y `nginx:stable-alpine`.
- Instalación reproducible con `npm ci` y lockfile.
- `VITE_API_URL` se recibe como argumento de build y se incrusta en el bundle.
- Existe una guarda para evitar el host dedicado de API y barras finales.
- `API_UPSTREAM` permite sustituir el Service interno al construir la etapa
  Nginx, utilizado por Kubero.
- Expone puerto 80, ejecuta Nginx en primer plano y declara HEALTHCHECK sobre
  `/healthz`.
- No hay configuración dinámica runtime del bundle.
- El runner inicia como root, comportamiento estándar de la imagen oficial
  para enlazar el puerto 80; no se cambió sin una necesidad comprobada.
- El build directo con Node 20.18 y el build de Actions fueron exitosos. El
  lockfile contiene una dependencia opcional Linux/glibc que exige Node 22.20 y
  una dependencia de lint que exige Node 20.19; no bloquearon los builds
  verificados. No se actualizaron dependencias ni lockfiles.

## 9. Auditoría de Nginx

- Escucha en 80 y sirve `/usr/share/nginx/html`.
- `try_files $uri $uri/ /index.html` implementa el fallback SPA.
- `/assets/` exige archivo real y devuelve 404 si no existe, evitando HTML con
  estado 200 como falso activo.
- `/healthz` es exacto, liviano y devuelve `200 text/plain`; no cae al SPA.
- `/api/` se evalúa antes del fallback y se proxifica sin URI final, por lo que
  conserva `/api/v1`.
- Gzip, caché inmutable para activos hash, `no-store` para `index.html` y
  cabeceras de seguridad de #348 son coherentes.
- No se detectó conflicto entre rutas React y API.

## 10. Auditoría de Deployment y Service

- Deployment `apps/v1`, nombre `web-frontend`, namespace
  `student-daalvarez`, una réplica.
- Selector y labels: `app: web-frontend`.
- Estrategia: RollingUpdate, `maxSurge: 0`, `maxUnavailable: 1`, condicionada
  por la cuota UCT. Esto implica una ventana potencial sin pod disponible.
- Imagen base declarativa: `web:v1.0.3`, `IfNotPresent`; el workflow la reemplaza
  por el tag SHA.
- Contenedor y target de `set image`: `web-frontend`.
- Puerto nombrado `http`, 80/TCP.
- Requests: 25m/64Mi; límites: 50m/128Mi.
- Service `web-frontend-svc`, ClusterIP, selector coincidente, 80 a `http`.
- No hay `imagePullSecrets`, `securityContext` ni `startupProbe`; no existe
  evidencia de que sean necesarios para el frontend estático actual.

## 11. Auditoría del ConfigMap

`web-frontend-config` declara
`VITE_API_URL=https://ojociudadano.dev.censei.cl`. El Deployment la expone al
contenedor mediante `envFrom`, pero Nginx no utiliza esa variable para
reescribir el bundle. El valor efectivo debe entregarse durante el build, como
hace el workflow. Cambiar solo el ConfigMap no reconfigura React/Vite.

## 12. Auditoría del Ingress

- `api-gateway-ingress`: host web `ojociudadano.dev.censei.cl`, clase `nginx`,
  TLS `uct-ingress-tls`, `/` hacia `web-frontend-svc:80`.
- Todo `/api` llega primero a Nginx y luego al gateway interno.
- `api-ojociudadano-ingress`: host dedicado para otros clientes, hacia
  `api-gateway-svc:3000`.
- Los nombres de ambos Ingress son distintos, evitando la colisión histórica.
- No hay manifiesto de Ingress para `ojociudadano.inf.uct.cl`; Kubero administra
  ese enrutamiento fuera del repositorio.

## 13. API bajo el mismo host

`src/services/api.ts` construye la base como
`${VITE_API_URL}/api/v1`. Para UCT Dev, el workflow compila
`https://ojociudadano.dev.censei.cl/api/v1`; Nginx conserva el prefijo al
proxificar. No se forma `/api/v1/api/v1`.

La API alcanzada públicamente en Kubero mediante
`https://ojociudadano.inf.uct.cl/api/v1/categorias` devolvió `401` JSON. Esto
acredita host, proxy y tipo de respuesta —no una operación autenticada— y
descarta que esa ruta esté devolviendo `index.html`.

## 14. Auditoría de probes

| Tipo | Ruta/puerto | Inicio | Periodo | Timeout | Fallos | Éxito esperado |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Readiness | `/healthz`, `http`/80 | 3 s | 10 s | 2 s | 3 | HTTP 200 |
| Liveness | `/healthz`, `http`/80 | 10 s | 20 s | 2 s | 3 | HTTP 200 |
| Startup | No declarada | — | — | — | — | No requerida por inicio rápido conocido |

La ruta coincide con Nginx y con el HEALTHCHECK Docker. No depende del backend,
lo que evita reinicios del frontend por fallos de dependencias. La run exitosa
esperó el rollout, pero la ausencia de lectura Kubernetes impide afirmar el
estado actual de pods, reinicios o eventos de probes.

## 15. Diagnóstico de Docker

- Cliente Docker: 29.8.0, contexto `desktop-linux`.
- WSL 2: distribución `docker-desktop` detenida.
- Motor: no disponible; Docker Desktop informó que no puede iniciar.
- Espacio libre en C: aproximadamente 21,9 GiB.
- No se reinició Docker Desktop ni WSL y no se eliminaron imágenes, cachés,
  contenedores o volúmenes.

La observación histórica continúa vigente como indisponibilidad del motor,
aunque el espacio ya no está en el nivel crítico inicial.

## 16. Validaciones locales

- `npm ci --no-audit --no-fund`: exitoso, sin `EBADENGINE` con Node 24.
- Lint: exitoso con 2 advertencias preexistentes de Fast Refresh y 0 errores.
- Build TypeScript/Vite con Node 24: exitoso.
- Build TypeScript/Vite con Node 20.18: exitoso.
- Advertencia no bloqueante: chunk JS principal superior a 500 kB.
- No se construyó ni ejecutó imagen local porque el motor Docker no está
  disponible.
- Se eliminaron del diff únicamente los cambios generados por el build en los
  `*.tsbuildinfo`; no se eliminaron recursos Docker.

## 17. Pruebas automatizadas del frontend

- Suite legacy (`node:test` mediante script): **133/133** pruebas aprobadas.
- Suite mapa (`Vitest` + jsdom): **71/71** pruebas aprobadas en 2 archivos.
- Total: **204 pruebas aprobadas**, sin fallos ni pruebas omitidas.

## 18. Validación estática de manifiestos

PyYAML 6.0.2 parseó correctamente:

- `web-frontend-config.yaml`: 1 documento.
- `web-frontend.yaml`: 2 documentos.
- `api-gateway-ingress.yaml`: 1 documento.
- `backend-ingress.yaml`: 1 documento.
- `backend-workloads.yaml`: 8 documentos.

No estaban disponibles `kubeconform` ni `kubeval`. `kubectl` no pudo realizar
descubrimiento OpenAPI sin un contexto, por lo que la comprobación se limitó a
sintaxis YAML y coherencia cruzada manual de nombres, selectores y puertos.

## 19. Evidencias remotas de Kubernetes

`kubectl` 1.36.1 está instalado, pero no existe `current-context` ni se listó
ningún contexto configurado. En cumplimiento de las restricciones, no se creó
un contexto, no se solicitaron credenciales y no se consultaron otros
namespaces. Estado: **no verificable hasta recibir acceso de solo lectura
previamente autorizado**.

## 20. Correlación workflow-imagen-despliegue

Evidencia más reciente disponible para la run `46573045835`:

1. SHA: `9911c0e0a6b490e9be75a74ed14f61a035a7bdaf`.
2. Run: <https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46573045835>.
3. CI y construcción/publicación: exitosas.
4. Tag: `ghcr.io/ojo-ciudadano/ojo_ciudadano_proyecto/web:9911c0e...`.
5. Digest OCI index observado en GHCR:
   `sha256:60484dd149bb90a6b466a5bc9d09a1dc62050311bf08905daf87ab0b6e079044`.
6. Manifest Linux/amd64:
   `sha256:594f107851a3bbceb50224a701a0702894e3092cbe07f41a4e9c3a684bb3fe47`.
7. `kubectl set image` y `rollout status`: exitosos según los jobs.
8. Imagen efectiva del Deployment e `imageID` de pods: pendientes.

Por faltar el punto 8, la correlación es parcial y no definitiva.

## 21. HTTPS y TLS

Los tres hosts resuelven por CNAME a `proxy.inf.uct.cl`. HTTP redirige a HTTPS.

| Host | TLS | Certificado | Vigencia UTC | Resultado |
| --- | --- | --- | --- | --- |
| `ojociudadano.dev.censei.cl` | Cadena no confiable | CN y SAN correctos, autofirmado | 2026-10-18 a 2027-10-18 | **Falla validación pública** |
| `ojociudadano.inf.uct.cl` | Válido | `CN=*.inf.uct.cl`, Sectigo | 2026-01-20 a 2027-02-19 | Correcto |
| `api-ojociudadano.dev.censei.cl` | Cadena y nombre inválidos | Certificado falso de Ingress, SAN `ingress.local` | 2026-10-06 a 2027-10-06 | Incorrecto para ese host |

No se utilizó `curl -k` ni se desactivó la validación para considerar una
prueba satisfactoria. Chromium y curl rechazaron UCT Dev con error de autoridad
no confiable. Por tanto, no fue posible validar públicamente la web/API UCT Dev
mediante HTTPS confiable.

## 22. Validación funcional pública

UCT Dev:

- DNS y redirección HTTP a HTTPS: correctos.
- Navegador y curl: bloqueados por `ERR_CERT_AUTHORITY_INVALID`/
  `SEC_E_UNTRUSTED_ROOT`.
- No se afirma carga funcional ni API same-host satisfactoria.

Kubero:

- `/`: HTTP 200; la SPA redirige a `/login`.
- JS y CSS: HTTP 200, tipos `application/javascript` y `text/css`.
- Ruta SPA inexistente: HTTP 200 `text/html`.
- Activo inexistente: HTTP 404, no `index.html` 200.
- `/healthz`: HTTP 200 `text/plain`.
- `/api/v1/categorias`: HTTP 401 JSON, evidencia de llegada al API.
- Ruta API inexistente: HTTP 404 del backend, no HTML de la SPA.
- Consola del navegador: sin advertencias o errores observados.
- Bundle: contiene `https://ojociudadano.inf.uct.cl` y `/api/v1`; no contiene
  el host Dev ni `http://localhost:3000`. No se observaron solicitudes mixtas.

## 23. Compatibilidad con Kubero

`kubero-main.yml` se activa en `push` a `main` y también permite
`workflow_dispatch`. Construye `web:main`, usa
`VITE_API_URL=https://ojociudadano.inf.uct.cl` y sustituye el upstream por
`api-gateway-kuberoapp:80`. Después solicita el reinicio de cinco aplicaciones
Kubero mediante su API.

La etiqueta `main` es mutable y el workflow no registra digest, rollout ni
probes. Recursos, variables runtime y probes configurados en el panel Kubero
no son verificables desde el repositorio. No se accedió al panel ni se activó
el workflow.

## 24. Comparación Dev Censei y Kubero

| Aspecto | Dev Censei / Kubernetes UCT | Kubero |
| --- | --- | --- |
| Rama | `integration` verificado | `main` verificado |
| Workflow | `frontend-ci.yml` | `kubero-main.yml` |
| Imagen | `web:<SHA>` y `latest` | `web:main` mutable |
| Host | `ojociudadano.dev.censei.cl` | `ojociudadano.inf.uct.cl` |
| API web | Mismo host vía Nginx, verificado estáticamente | Mismo host, observado públicamente |
| TLS | Autofirmado/no confiable observado | Certificado Sectigo válido observado |
| Probes | Manifiesto versionado `/healthz` | `/healthz` responde; configuración remota no verificable |
| Base de datos | No consultada | Independiente según información del equipo; no consultada |
| Recursos de routing | Versionados en `infrastructure/k8s` | Generados/administrados por Kubero, no verificables aquí |
| Estado funcional | Bloqueado por TLS para cliente público estricto | Login, activos, SPA, salud y llegada a API verificados |

La validación Kubero es complementaria y no sustituye el criterio original de
Kubernetes UCT desde `integration`.

## 25. Correcciones realizadas

No se modificó código, workflow, dependencias, lockfiles ni manifiestos. No se
detectó un defecto local inequívoco cuya corrección mínima bastara para cumplir
los criterios faltantes. Se agregó este registro de evidencia reproducible,
manteniendo como pendientes la coordinación, el acceso y el despliegue.

## 26. Inventario de archivos modificados

- `docs/VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md`: archivo nuevo de evidencia,
  comparación de entornos y procedimiento pendiente.

## 27. Autoauditoría técnica

### Corrección alto-1

- **Ubicación:** infraestructura remota asociada a
  `infrastructure/k8s/services/api-gateway-ingress.yaml:48-51`.
- **Problema:** el certificado público de UCT Dev no encadena a una autoridad
  confiable.
- **Causa:** `uct-ingress-tls` contiene un certificado autofirmado, coherente
  con los comentarios y documentación histórica.
- **Evidencia:** Chromium `ERR_CERT_AUTHORITY_INVALID`, curl error 60 y cadena
  `UntrustedRoot`; CN/SAN sí coinciden con el host.
- **Impacto:** falla el criterio explícito de certificado válido y se bloquean
  clientes con validación TLS estricta.
- **Solución:** coordinar la provisión de un certificado públicamente confiable
  para el host o acordar formalmente un criterio distinto; requiere cambio
  remoto autorizado.
- **Validación posterior:** curl sin `-k`, cadena completa, SAN, expiración,
  carga SPA y API same-host.
- **Estado:** pendiente de coordinación; no corregible localmente.

### Corrección moderado-1

- **Ubicación:** `.github/workflows/frontend-ci.yml:154-166`.
- **Problema:** una run verde no registra la imagen efectiva ni el `imageID`
  de los pods en su resumen.
- **Causa:** el job solo ejecuta `set image` y `rollout status`.
- **Evidencia:** el tag y digest de GHCR son recuperables, pero no hay salida
  versionada con Deployment/pods/imageID.
- **Impacto:** la correlación obligatoria requiere una consulta Kubernetes
  adicional y evidencia manual.
- **Solución:** durante la validación autorizada, capturar por solo lectura la
  imagen del Deployment, el `imageID` y el estado Ready. Cualquier ampliación
  del workflow debe acordarse para no expandir #349 sin revisión.
- **Validación:** comparar SHA, digest GHCR e `imageID` normalizado.
- **Estado:** pendiente; no se modificó el workflow.

### Corrección bajo-1

- **Ubicación:** `infrastructure/k8s/config/web-frontend-config.yaml:8-13` y
  `infrastructure/k8s/services/web-frontend.yaml:31-33`.
- **Problema:** `VITE_API_URL` está presente en runtime, pero el bundle no la
  consume dinámicamente.
- **Causa:** Vite reemplaza variables durante compilación y no existe
  entrypoint de sustitución runtime.
- **Evidencia:** Dockerfile y workflow entregan la variable en build; Nginx no
  lee la variable del ConfigMap.
- **Impacto:** cambiar solo el ConfigMap no cambia el destino de API; riesgo de
  operación si se interpreta como configuración dinámica.
- **Solución:** mantener el build argument como fuente efectiva y advertirlo en
  procedimientos; el propio ConfigMap ya contiene el recordatorio.
- **Validación:** inspeccionar el bundle y reconstruir ante cambios de host.
- **Estado:** documentado; sin cambio local adicional.

## 28. Matriz de criterios de aceptación

| # | Criterio | Estado | Evidencia o pendiente |
| ---: | --- | --- | --- |
| 1 | Coordinación previa con @diegoa18 | **PENDIENTE** | No se realizó ni se presume realizada |
| 2 | Run desde `integration` y Deployment con su imagen | **PARCIAL** | Run, SHA, tag, digest y rollout disponibles; falta Deployment/imageID actual |
| 3 | Probes correctas y pods Ready | **PARCIAL** | Configuración coherente y rollout histórico exitoso; faltan pods/eventos actuales |
| 4 | Web HTTPS con TLS válido y API mismo host | **BLOQUEADO** | UCT Dev tiene certificado no confiable; same-host solo está verificado estáticamente |
| 5 | PR documenta enlace y resultados | **PENDIENTE** | No existe PR #350 |
| 6 | Rama indicada | **CUMPLIDO** | `feature/350-validar-despliegue-frontend-k8s` |
| 7 | PR hacia `integration` | **PENDIENTE** | Prohibido en esta etapa |
| 8 | PR con `Closes #350` | **PENDIENTE** | Prohibido en esta etapa |

## 29. Mensaje de coordinación propuesto (no enviado)

> Hola Diego y María. Estamos preparando la validación controlada del Issue
> #350. ¿Pueden confirmar que el entorno objetivo sigue siendo Kubernetes UCT,
> namespace `student-daalvarez`, y que el despliegue desde `integration` continúa
> habilitado? Solicito autorización explícita para ejecutar la validación,
> disponibilidad de María para comprobarla en conjunto y acceso de solo lectura
> a Deployment, pods, Service, EndpointSlices e Ingress del frontend. También
> necesitamos confirmar si Kubero será solo evidencia adicional y cuál es el
> rollback autorizado. Antes de desplegar, debe resolverse o aceptarse
> formalmente el certificado no confiable de `ojociudadano.dev.censei.cl`.

## 30. Plan de despliegue controlado (no ejecutado)

1. Obtener confirmación de Diego, disponibilidad de María y autorización.
2. Confirmar contexto UCT y namespace `student-daalvarez` sin cambiar el
   contexto global.
3. Registrar Deployment, imagen, digest/imageID, ReplicaSet y revisión previos.
4. Acordar el SHA objetivo ya integrado mediante PR en `integration`.
5. Confirmar que el cambio real activa el filtro del workflow; no crear commits
   vacíos ni hacer push directo a `integration`.
6. Seguir CI, publicación de imagen y digest GHCR.
7. Seguir el job CD y detenerse ante fallo de build, autenticación, pull,
   probes, cuota o timeout de rollout.
8. Consultar Deployment y pods por solo lectura; verificar imagen SHA,
   `imageID`, réplicas actualizadas/disponibles, Ready, reinicios y eventos.
9. Verificar Service, EndpointSlices e Ingress frontend.
10. Verificar `/healthz`, raíz, ruta SPA, activo existente/inexistente y API
    same-host con TLS estricto.
11. Registrar run, SHA, tag, digest, imageID, tiempos y participantes
    confirmados en el PR.
12. Considerar éxito solo si rollout, probes, pods, routing, TLS y API cumplen.
13. Si falla, detener nuevas acciones y solicitar autorización para rollback.
14. Rollback autorizado: fijar la imagen SHA/digest anterior o usar la revisión
    acordada; verificar nuevamente rollout y servicio. No ejecutar `rollout
    undo` sin autorización específica.

## 31. Riesgos y limitaciones

- Coordinación obligatoria aún no realizada.
- Sin contexto ni acceso Kubernetes de solo lectura.
- TLS UCT Dev no confiable públicamente.
- Docker local indisponible.
- Una réplica con `maxSurge: 0` y `maxUnavailable: 1` puede interrumpir servicio
  durante el reemplazo.
- La run aplica solo la imagen; no reconcilia manifiestos.
- `latest` y `main` son tags mutables; la evidencia debe usar SHA y digest.
- La respuesta 401 de API acredita routing, no funcionalidad autenticada.
- Configuración interna de Kubero y su base de datos no son verificables sin
  acceso administrativo, el cual no se solicitó ni utilizó.
- `origin/integration` avanzó durante la auditoría. El merge #414 solo modificó
  tres archivos funcionales de notificaciones, no entra en conflicto con este
  documento y su ejecución CI/CD terminó correctamente; no es necesario
  incorporarlo localmente para publicar el cambio documental.

## 32. Estado final de Git

La rama permanece en `5a231446...`; `origin/integration` terminó en
`9911c0e0...`. No hay staging, commits ni pushes. El único cambio intencional
es este archivo documental no rastreado. Los artefactos `dist`/`node_modules`
están ignorados y los `*.tsbuildinfo` rastreados fueron restaurados exactamente
a HEAD después de las validaciones.

## 33. Veredicto técnico

**BLOQUEADO.**

La publicación documental es **APROBABLE CON OBSERVACIONES** y no presenta una
incompatibilidad material con el nuevo `origin/integration`. La implementación
no está preparada para aprobar completamente #350 mientras UCT Dev no tenga un
certificado confiable y no se correlacionen el Deployment y los pods con la
imagen/digest de una ejecución autorizada.
