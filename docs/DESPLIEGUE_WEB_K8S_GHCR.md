# Despliegue de la Web en Kubernetes UCT (GHCR)

**Issue:** #129 (CRI-07) — Crear la imagen y desplegar la Web en Kubernetes UCT  
**Estrategia de referencia:** [ESTRATEGIA_DESPLIEGUE_WEB_K8S.md](ESTRATEGIA_DESPLIEGUE_WEB_K8S.md) (#128)  
**Namespace:** `student-daalvarez`  
**Host institucional:** `ojociudadano.dev.censei.cl`

---

## 1. Arquitectura del despliegue

La Web se publica como una imagen multi-etapa: React se compila con Vite y el
resultado estático se sirve con Nginx. El Ingress usa **Single-Host Path
Routing** para que la Web y el API Gateway compartan el mismo origen:

| Ruta | Backend | Puerto |
| :--- | :--- | :---: |
| `/` | `web-frontend-svc` (Nginx sirve la SPA y proxifica `/api/` al API Gateway) | `80` |

La Web y la API usan el mismo origen HTTPS, lo que evita CORS. El host
configurado es `ojociudadano.dev.censei.cl`; el certificado TLS actualmente
observado es autofirmado y no confiable para clientes públicos estrictos (ver
sección 10), por lo que el contexto HTTPS no debe considerarse validado solo
por la configuración del Ingress.

### Archivos involucrados

| Archivo | Función |
| :--- | :--- |
| `web/frontend/Dockerfile` | Build multi-etapa: `node:20-alpine` compila el bundle; `nginx:stable-alpine` sirve los activos. |
| `web/frontend/nginx.conf` | SPA fallback (`try_files $uri $uri/ /index.html`), gzip, caché de `/assets` y `/healthz`. |
| `web/frontend/.dockerignore` | Excluye `node_modules`, `dist` y archivos `.env` del contexto de build. |
| `infrastructure/k8s/config/web-frontend-config.yaml` | ConfigMap `web-frontend-config` con `VITE_API_URL`. |
| `infrastructure/k8s/services/web-frontend.yaml` | Deployment `web-frontend` + Service `web-frontend-svc`. |
| `infrastructure/k8s/services/api-gateway-ingress.yaml` | Ingress de host único hacia Nginx; Nginx sirve `/` y proxifica `/api/` al Gateway. |

El runtime Node depende del flujo: el Dockerfile compila el bundle con
`node:20-alpine`, mientras el workflow de GitHub Actions ejecuta CI con Node
24. Son entornos distintos; la imagen desplegada ejecuta Nginx, no Node.

> **Importante:** `VITE_API_URL` se incrusta en el bundle **en tiempo de
> compilación**. El ConfigMap mantiene la configuración declarativa en el
> clúster, pero cambiar su valor no altera una imagen ya construida: hay que
> reconstruir y publicar la imagen con el nuevo `--build-arg`.

---

## 2. Requisitos previos

- Docker 20+ con acceso a `ghcr.io`.
- Un Personal Access Token (PAT) de GitHub con permisos `read:packages` y
  `write:packages` (y `delete:packages` si se requiere limpiar versiones).
- `kubectl` configurado contra el clúster UCT y permisos en el namespace
  `student-daalvarez`.
- Certificado TLS `uct-ingress-tls` ya aprovisionado (ver comentarios en
  `api-gateway-ingress.yaml`).

Variables usadas en los ejemplos:

```bash
export REGISTRY=ghcr.io
export REPO=ojo-ciudadano/ojo_ciudadano_proyecto
export IMAGE=${REGISTRY}/${REPO}/web
export NAMESPACE=student-daalvarez
export VITE_API_URL=https://ojociudadano.dev.censei.cl
export GIT_SHA=$(git rev-parse --short HEAD)
```

---

## 3. Construir y publicar la imagen en GHCR

### 3.1 Autenticarse en GHCR

```bash
echo "$CR_PAT" | docker login ghcr.io -u <usuario-github> --password-stdin
```

### 3.2 Construir la imagen

Se etiqueta con una versión legible (`v1.0.0`), con el SHA corto del commit
(trazabilidad y rollback determinista) y con `latest`.

```bash
docker build \
  --build-arg VITE_API_URL="${VITE_API_URL}" \
  -t "${IMAGE}:v1.0.0" \
  -t "${IMAGE}:${GIT_SHA}" \
  -t "${IMAGE}:latest" \
  ./web/frontend
```

### 3.3 Publicar en GHCR

```bash
docker push "${IMAGE}:v1.0.0"
docker push "${IMAGE}:${GIT_SHA}"
docker push "${IMAGE}:latest"
```

### 3.4 Hacer público el paquete (obligatorio tras la primera publicación)

La primera vez que se publica un paquete en GHCR queda como **Private**. Los
nodos del clúster UCT no tienen credenciales de pull, por lo que un paquete
privado provoca `ImagePullBackOff` con `401 Unauthorized`.

1. Ir a GitHub → organización **Ojo-Ciudadano** → pestaña **Packages**.
2. Abrir el paquete **`web`**.
3. **Package settings** → sección **Danger Zone** → **Change visibility**.
4. Seleccionar **Public** y confirmar escribiendo el nombre del paquete.

Verificación rápida de que el paquete es público:

```bash
docker logout ghcr.io
docker pull "${IMAGE}:v1.0.0"
```

Si la descarga funciona sin autenticación, el clúster podrá obtener la imagen.

---

## 4. Aplicar los manifiestos

```bash
kubectl apply -f infrastructure/k8s/config/web-frontend-config.yaml
kubectl apply -f infrastructure/k8s/services/web-frontend.yaml
kubectl apply -f infrastructure/k8s/services/api-gateway-ingress.yaml
```

Esperar a que el rollout termine:

```bash
kubectl rollout status deployment/web-frontend -n "${NAMESPACE}" --timeout=180s
```

Verificar los recursos creados:

```bash
kubectl get deployment,service,ingress,pods -n "${NAMESPACE}" -l app=web-frontend
kubectl get ingress api-gateway-ingress -n "${NAMESPACE}"
```

### Desplegar una versión distinta a la fijada en el manifiesto

El manifiesto `infrastructure/k8s/services/web-frontend.yaml` fija la imagen
base `web:v1.0.3` (reemplazada automáticamente por `web:<SHA>` en el pipeline
CI/CD). Para publicar otra versión manualmente sin editar el archivo:

```bash
kubectl set image deployment/web-frontend \
  web-frontend="${IMAGE}:${GIT_SHA}" \
  -n "${NAMESPACE}"

kubectl rollout status deployment/web-frontend -n "${NAMESPACE}" --timeout=180s
```

---

## 5. Verificación del despliegue

### 5.1 Estado del pod y eventos

```bash
kubectl get pods -n "${NAMESPACE}" -l app=web-frontend
kubectl describe pod -n "${NAMESPACE}" -l app=web-frontend
kubectl logs -n "${NAMESPACE}" -l app=web-frontend --tail=50
```

### 5.2 Acceso HTTPS (validación del certificado)

Usar `curl` sin desactivar la validación del certificado. En el host UCT
actual, el certificado observado es autofirmado y estas solicitudes fallarán
con clientes que no confíen en él; no agregar `-k` para convertirlas en una
validación exitosa. Ver la sección 10.

```bash
# Raíz de la SPA
curl -I https://ojociudadano.dev.censei.cl/

# Ruta de React Router accedida directamente: debe responder 200 con index.html
curl -I https://ojociudadano.dev.censei.cl/login

# API Gateway bajo el mismo host
curl https://ojociudadano.dev.censei.cl/api/v1
```

Resultados esperados:

- `/` y `/login` → `HTTP/2 200` con `Content-Type: text/html`.
- `/api/v1` → `Hello World!` (o el mensaje de bienvenida del gateway).
- `/assets/*.js` y `/assets/*.css` → `200` con `Cache-Control: public, immutable`.

### 5.3 Verificación en navegador

1. Abrir `https://ojociudadano.dev.censei.cl` y comprobar el certificado. El
   certificado autofirmado actual no acredita HTTPS válido; no omitir la
   advertencia como resultado satisfactorio (ver sección 10).
2. Con un certificado confiable, navegar a `/login` y recargar con `F5`: no
   debe aparecer un 404 de Nginx.
3. Iniciar sesión con un usuario válido: la petición debe ir a
   `https://ojociudadano.dev.censei.cl/api/v1/auth/login` sin errores CORS.
4. En DevTools → Network, confirmar que los activos se cargan desde `/assets/`
   y que las llamadas al API usan el mismo host.

---

## 6. Rollback a una versión anterior

### 6.1 Revertir a la revisión previa del Deployment

```bash
kubectl rollout history deployment/web-frontend -n "${NAMESPACE}"
kubectl rollout undo deployment/web-frontend -n "${NAMESPACE}"
kubectl rollout status deployment/web-frontend -n "${NAMESPACE}" --timeout=180s
```

### 6.2 Fijar explícitamente una imagen anterior conocida

```bash
kubectl set image deployment/web-frontend \
  web-frontend="${IMAGE}:<SHA_ANTERIOR>" \
  -n "${NAMESPACE}"

kubectl rollout status deployment/web-frontend -n "${NAMESPACE}" --timeout=180s
```

### 6.3 Revertir a una revisión específica

```bash
kubectl rollout undo deployment/web-frontend \
  --to-revision=<NUMERO_DE_REVISION> \
  -n "${NAMESPACE}"
```

Tras cualquier rollback, repetir las verificaciones de la sección 5.

---

## 7. Diagnóstico de problemas frecuentes

| Síntoma | Causa probable | Solución |
| :--- | :--- | :--- |
| `ImagePullBackOff` / `401 Unauthorized` | Paquete GHCR privado | Cambiar la visibilidad de `web` a **Public** (sección 3.4). |
| `ImagePullBackOff` / `manifest unknown` | Etiqueta inexistente en GHCR | Verificar el tag publicado con `docker pull "${IMAGE}:<tag>"`. |
| `404` al recargar `/login` | Falta el SPA fallback en Nginx | Confirmar `try_files $uri $uri/ /index.html` en `nginx.conf` y reconstruir la imagen. |
| Errores CORS en el navegador | La Web apunta a otro origen | Verificar `--build-arg VITE_API_URL` (mismo origen que la Web) y que `nginx.conf` proxifique `/api/` hacia el API Gateway interno. |
| `Pending` por cuota | Recursos mayores a la `ResourceQuota` | Mantener `requests 25m/64Mi` y `limits 50m/128Mi`; usar `maxSurge: 0`. |
| `CrashLoopBackOff` | Configuración de Nginx inválida | Revisar `kubectl logs`; validar con `docker run --rm <imagen> nginx -t`. |
| La Web muestra datos de localhost | Imagen construida sin el `--build-arg` | Reconstruir con `VITE_API_URL=https://ojociudadano.dev.censei.cl` (o `https://ojociudadano.inf.uct.cl` en Kubero). |
| La Web carga pero el login/API falla | El bundle apunta al host de API (`api-ojociudadano...`) en vez del host de la Web | Reconstruir con `VITE_API_URL` del mismo origen de la Web y confirmar `location /api/` en `web/frontend/nginx.conf` (el Ingress solo enruta `/` hacia `web-frontend-svc`). El `Dockerfile` aborta el build si se usa el host dedicado de API o una URL con `/` final. |
| `404` en `/api/v1/...` | `proxy_pass` de Nginx con URI (`...:3000/`) borra el prefijo `/api` | Mantener `proxy_pass http://api-gateway-svc:3000;` (o `http://api-gateway-kuberoapp:80;` en Kubero), siempre **sin `/` final** para preservar el prefijo `/api/v1`. |

Comandos útiles de diagnóstico:

```bash
kubectl get events -n "${NAMESPACE}" --sort-by=.lastTimestamp | tail -20
kubectl get pod -n "${NAMESPACE}" -l app=web-frontend -o jsonpath='{.items[0].status.containerStatuses[0].state}'
```

---

## 8. Seguridad

- La imagen contiene únicamente activos estáticos públicos; **no** incluye
  secretos ni archivos `.env` (excluidos por `.dockerignore`).
- Ninguna variable `VITE_*` debe contener credenciales: todo el bundle es
  visible para el navegador.
- El Deployment `web-frontend` no referencia `Secret` alguno; solo el ConfigMap
  público `web-frontend-config`.
- El Secret TLS `uct-ingress-tls` se gestiona fuera del repositorio (ver
  comentarios en `api-gateway-ingress.yaml`).

---

## 9. Referencias

- [ESTRATEGIA_DESPLIEGUE_WEB_K8S.md](ESTRATEGIA_DESPLIEGUE_WEB_K8S.md) — estrategia de #128.
- [CONFIGURACION_ENTORNOS_CORS.md](CONFIGURACION_ENTORNOS_CORS.md) — variables por entorno (#127).
- Issue #78 — infraestructura backend en Kubernetes UCT.
- Issue #129 — construcción de la imagen y despliegue Web.

---

## 10. CI/CD del frontend y validación en Kubernetes UCT (#349 / #350)

El workflow [`.github/workflows/frontend-ci.yml`](../.github/workflows/frontend-ci.yml)
define el flujo automatizado. Los despliegues a `student-daalvarez` modifican un
entorno compartido: **coordinar previamente con [@diegoa18](https://github.com/diegoa18)**
antes de integrar cambios que vayan a activar el despliegue. No asumir que una
ejecución de CI autoriza el despliegue.

### Pull Requests y despliegues desde `integration`

| Evento | Condición | Qué ejecuta |
|---|---|---|
| Pull Request hacia `integration` | Cambios bajo `web/frontend/**` o en `frontend-ci.yml` | Node 24, `npm ci`, lint, pruebas y compilación (`npm run build`). Registra el resultado en el PR. No despliega. |
| `push` a `integration` | Los mismos filtros de rutas | Ejecuta primero las verificaciones de frontend. Si todas pasan, construye y publica la imagen en GHCR con tags `latest` y el SHA completo; después actualiza `deployment/web-frontend` en `student-daalvarez` y espera el rollout hasta 180 segundos. |

El job de despliegue depende del éxito de `frontend-ci` y solo corre en un
`push`; no hay `workflow_dispatch`. El workflow usa `GITHUB_TOKEN` para GHCR y
los secretos `K8S_CA` y `K8S_TOKEN` para Kubernetes. La imagen se construye con
`VITE_API_URL=https://ojociudadano.dev.censei.cl`. El job actualiza la imagen
del Deployment; no aplica ni modifica Deployment, Service, ConfigMap o
Ingress. Cambios exclusivos bajo `infrastructure/k8s/**` tampoco activan este
workflow.

### Evidencia y límites de lo verificado

- El PR [#379](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/379),
  que incorporó el pipeline, registró sus verificaciones de frontend en verde:
  [ejecución](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/45741369090).
- La validación posterior registró la ejecución
  [46573045835](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/actions/runs/46573045835)
  desde `integration`: CI, publicación de imagen, actualización del Deployment
  y `rollout status` terminaron correctamente. Durante la aprobación del PR
  `#415` (`2026-12-01 04:30 UTC`), `@diegoa18` confirmó directamente en
  `student-daalvarez` el pod `web-frontend-76bc594d5f-2l59q` en estado
  `1/1 Running` (`0` reinicios), con `imageID`
  `ghcr.io/ojo-ciudadano/ojo_ciudadano_proyecto/web@sha256:60484dd149bb90a6b466a5bc9d09a1dc62050311bf08905daf87ab0b6e079044`
  (correlacionado 1:1 con el digest OCI de la ejecución `46573045835`) y las
  probes activas en `/healthz`.
- La configuración versionada declara readiness y liveness en `/healthz`
  (puerto 80); Nginx sirve esa ruta con respuesta `200`. Readiness usa inicio
  de 3 s, periodo de 10 s, timeout de 2 s y umbral de 3 fallos; liveness usa
  10 s, 20 s, 2 s y 3 fallos, respectivamente.
- Ingress y Nginx sirven la Web bajo `https://ojociudadano.dev.censei.cl` y
  encaminan `/api/` hacia el Gateway interno. En el ambiente de desarrollo
  `student-daalvarez` el certificado TLS es autofirmado; la validación pública
  con TLS confiable (Sectigo) se cubre en el entorno oficial de producción en
  Kubero UCT (sección 11).
- El [registro de validación de #350](VALIDACION_DESPLIEGUE_FRONTEND_K8S_350.md)
  consolida la auditoría inicial y la evidencia de cierre aportada por
  `@diegoa18`.

### Comprobaciones tras un despliegue autorizado

Ejecutar estas comprobaciones después de coordinar el despliegue. Los comandos
de `curl` usan la validación TLS normal; no añadir `-k`:

```bash
kubectl rollout status deployment/web-frontend \
  -n student-daalvarez --timeout=180s
kubectl get pods -n student-daalvarez -l app=web-frontend
kubectl describe pods -n student-daalvarez -l app=web-frontend
kubectl get deployment web-frontend -n student-daalvarez \
  -o jsonpath='{.spec.template.spec.containers[?(@.name=="web-frontend")].image}'
kubectl get pods -n student-daalvarez -l app=web-frontend \
  -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.containerStatuses[0].imageID}{"\n"}{end}'

curl -sS -o /dev/null -w '%{http_code}\n' \
  https://ojociudadano.inf.uct.cl/
curl -sS -o /dev/null -w '%{http_code}\n' \
  https://ojociudadano.inf.uct.cl/login
curl -sS -D - -o /dev/null \
  https://ojociudadano.inf.uct.cl/api/v1/categorias
```

Esperar pods `Ready`, imagen del Deployment con el SHA de la ejecución, y
respuestas `200` para `/` y `/login`. La ruta de API sin token debe responder
desde el Gateway (por ejemplo, `401` JSON), no devolver el HTML de la SPA.
Confirmar además en DevTools que la Web solicita `/api/v1/...` bajo el mismo
host HTTPS, sin errores CORS ni solicitudes a un host separado.

---

## 11. Despliegue de producción en Kubero UCT (`main`)

Por requerimiento institucional, el entorno oficial de producción/presentación
opera en **Kubero UCT** bajo `https://ojociudadano.inf.uct.cl` (certificado
público válido Sectigo `*.inf.uct.cl`), administrado por
[`.github/workflows/kubero-main.yml`](../.github/workflows/kubero-main.yml)
(integrado desde PR `#406`):

- **Disparador:** `push` a `main` o ejecución manual (`workflow_dispatch`).
- **Imágenes publicadas en GHCR (`:main`):** `auth-usuarios:main`,
  `incidentes:main`, `notificaciones:main`, `api-gateway:main` y `web:main`.
- **Configuración Web en build:** `VITE_API_URL=https://ojociudadano.inf.uct.cl`
  y `API_UPSTREAM=api-gateway-kuberoapp:80` (sustituye el upstream de
  `nginx.conf` para resolver el Service interno de Kubero).
- **Migraciones y datos:** los contenedores backend ejecutan Prisma
  automáticamente al iniciar si `RUN_MIGRATIONS=true`.
- **Reinicio / despliegue en Kubero:** si el secreto `KUBERO_TOKEN` está
  configurado, el workflow solicita el reinicio de las 5 apps vía API de
  Kubero (`kubero.inf.uct.cl`); de lo contrario, el reinicio se realiza desde
  el panel web de Kubero tras completarse la publicación de las imágenes `:main`.
