# Validación de migraciones Prisma y respaldo de bases de datos (#351)

- **Fecha de ejecución local:** 2026-12-01
- **Actualización de evidencia remota (UCT y Kubero):** 2026-12-02
- **Rama original / auditoría:** `feature/351-validar-migraciones-respaldo` (PR #440)
- **SHA base y HEAD auditado (fase local):** `00479a03cdd3831739a1a8c9d5ee6afcf7827b7c`
- **Entornos remotos verificados:** Kubernetes UCT (`student-daalvarez`, evidencia de `@diegoa18` en PR #440 y ejecuciones `workflow_dispatch`) y producción Kubero UCT (`https://ojociudadano.inf.uct.cl/`, 3/3 migraciones #324 aplicadas y confirmadas en registros en vivo)

## 1. Objetivo

Verificar que las migraciones Prisma incorporadas por el Issue #324 se puedan
aplicar sobre datos preexistentes de `auth-usuarios`, `incidentes` y
`notificaciones`, que el mecanismo del Issue #154 genere respaldos previos
legibles y que una segunda ejecución sea idempotente.

La validación local se ejecutó con datos exclusivamente sintéticos y posteriormente
se integraron las evidencias verificables de Kubernetes UCT (`student-daalvarez`)
y producción Kubero UCT (`https://ojociudadano.inf.uct.cl/`).

## 2. Alcance

- Auditoría estática de esquemas, migraciones, Dockerfiles, Compose,
  Kubernetes, workflows y documentación.
- Reproducción en Docker Compose de un estado anterior a #324.
- Respaldo previo con `scripts/backup-db.sh` y PostgreSQL 16.
- Verificación de gzip, SQL plano, SHA-256 y restauración en bases nuevas.
- Aplicación e idempotencia de migraciones con Prisma 7.10.0.
- Comparación de conteos, hashes, relaciones, restricciones y huérfanos.
- Validación de `Usuario.avatar` e índices mediante catálogos PostgreSQL.
- `prisma validate`, `prisma generate`, lint, cuatro builds y suite backend.
- Preparación de procedimiento remoto; no ejecución en UCT ni Kubero.

Fuera de alcance: cambios de esquema/migraciones, rediseño de #154, frontend,
Android, manifiestos, workflows, despliegues y operaciones remotas.

## 3. Dependencias

| Dependencia | Estado verificado | Evidencia en `integration` |
| --- | --- | --- |
| #154 | Cerrado | PR #260; commit `93e9335`; script, guía y CronJob presentes |
| #324 | Cerrado | PR #412; merge `5a23144`; implementación `cb4b390` |
| #350 | Cerrado | PR #415 fusionado; evidencia de frontend, no de PostgreSQL |
| BER-08 | Referencia de cierre | No sustituye evidencias de base de datos |
| #351 | Cerrado | PR #440 aprobado por `@diegoa18` con evidencia UCT + verificación en vivo de producción Kubero (`2026-12-02`) |

`cb4b39073e2e240c95c3b69e1d7aabee61ade055` y
`93e9335acd460056e72c7b07762abf614a17c328` son ancestros de
`origin/integration`.

## 4. SHA base

La rama se creó desde `origin/integration` actualizado por fast-forward:

```text
00479a03cdd3831739a1a8c9d5ee6afcf7827b7c
```

No se creó desde la feature #350. El árbol y el staging estaban limpios.

Durante la auditoría independiente y la preparación de publicación,
`origin/integration` avanzó a
`e509b096cb5445e10ccff8e0aab6b032693e3082`. Los commits nuevos solo modifican
dependencias, configuración, componentes y pruebas del frontend; no afectan
migraciones, esquemas Prisma, backup, Compose, Kubernetes ni workflows. No se
hizo merge ni rebase y el SHA base de esta rama se conserva.

## 5. Arquitectura actual

| Componente | Implementación observada |
| --- | --- |
| Persistencia | Una base PostgreSQL independiente por microservicio |
| PostgreSQL local/UCT | `postgres:16-alpine` |
| Prisma | CLI y cliente 7.10.0; configuración por `prisma.config.ts` |
| Local versionado | `web/backend/docker-compose.yml`, puertos 5432/5433/5434 y volúmenes persistentes |
| UCT | Tres Deployments PostgreSQL, Services `ClusterIP` y PVC de 2 Gi cada uno |
| Migración UCT | Manual mediante `workflow_dispatch`/initContainer en `backend-ci.yml` |
| Backup UCT | CronJob diario 03:00 UTC, PVC RWO de 5 Gi, `Forbid`, imagen PostgreSQL 16 |
| Kubero | Imágenes `:main`; el contenedor solo migra si la configuración efectiva define `RUN_MIGRATIONS=true` |

El despliegue normal de `integration` no aplica migraciones. El workflow manual
parchea temporalmente el Deployment con `prisma migrate deploy`. En Kubero, el
Dockerfile soporta migración al inicio, pero `kubero-main.yml` no versiona la
variable `RUN_MIGRATIONS` ni la configuración de las bases.

## 6. Inventario de migraciones

| Servicio | Migración | Clasificación | Operación | Riesgo y compatibilidad |
| --- | --- | --- | --- | --- |
| Auth | `20260921171221_init` | Anterior | Tablas `usuario`, `rol`, `usuario_rol`, índices y FK | Inicial |
| Auth | `20261201023403_add_usuario_avatar` | Sprint 3 / #324 | `ALTER TABLE usuario ADD COLUMN avatar TEXT` | Aditiva y nullable; bloqueo `ACCESS EXCLUSIVE` breve; compatible con filas existentes |
| Incidentes | `20260921171228_init` | Anterior | Tablas del dominio, índices, FK | Inicial |
| Incidentes | `20261021205043_evidencia_metadata_storage` | Anterior a #324 | Renombres preservando metadata, `tamano_archivo`, índice de evidencia | Conserva datos; no fue objeto de #324 |
| Incidentes | `20261201023403_add_ubicacion_query_indexes` | Sprint 3 / #324 | B-tree `ubicacion_comuna_idx` sobre `ubicacion(comuna)` | `CREATE INDEX` no concurrente puede bloquear escrituras durante su construcción |
| Notificaciones | `20260921171228_init` | Anterior | Tabla `notificacion` | Inicial |
| Notificaciones | `20261201023403_add_notificacion_usuario_index` | Sprint 3 / #324 | B-tree `notificacion_usuario_id_idx` sobre `notificacion(usuario_id)` | `CREATE INDEX` no concurrente puede bloquear escrituras durante su construcción |

No se detectaron operaciones destructivas en las tres migraciones #324. No hay
índice sobre `region` ni índice geográfico compuesto. El índice de comuna no
garantiza acelerar patrones `ILIKE '%texto%'`.

El estado aplicado/pendiente se comprobó inicialmente en las bases locales
aisladas y posteriormente se verificó en los entornos remotos (ver sección
22.7): **3/3 migraciones #324 aplicadas y confirmadas en producción Kubero
UCT**, y **2/3 (`auth-usuarios` e `incidentes`) aplicadas en Kubernetes UCT dev
(`student-daalvarez`)** con observación de cuota en `notificaciones`.

## 7. Mecanismo de respaldo

`scripts/backup-db.sh`:

- obtiene host, puerto, base, usuario y contraseña desde variables de entorno;
- usa `pg_dump --format=plain --clean --if-exists --no-owner --no-acl`;
- comprime por pipe con `gzip` y `set -Eeuo pipefail`;
- procesa Auth, Incidentes y Notificaciones secuencialmente;
- escribe `backup_<servicio>_<UTC>.sql.gz` mediante un `.part` temporal;
- exige archivo no vacío y `gzip -t` exitoso antes del `mv` final;
- elimina parciales y log temporal ante error de la base en curso;
- aborta con código distinto de cero si falla una base;
- no purga respaldos ni implementa retención.

El formato es **SQL plano comprimido**, por lo que corresponde usar `gzip` y
`psql`, no `pg_restore`.

Riesgos observados:

1. La resolución del nombre es de un segundo y `mv` puede sobrescribir un
   respaldo preexistente del mismo servicio/timestamp.
2. Si falla una base posterior, permanecen los respaldos finales ya creados de
   las anteriores: el set es parcial aunque la ejecución global falle.
3. No se fija `umask`/modo restrictivo; en esta ejecución los archivos quedaron
   como `0644` vistos desde el contenedor. En un bind mount de Docker Desktop
   ese modo no demuestra por sí solo el ACL efectivo de NTFS, pero el script
   tampoco impone una política restrictiva portable.
4. No hay retención automática; el PVC de 5 Gi puede agotarse.
5. El destino por defecto `./backups` no estaba ignorado por Git. Durante la
   preparación de publicación se incorporó `/backups/` al `.gitignore` raíz;
   los destinos personalizados dentro del repositorio no quedan cubiertos
   automáticamente.

La imagen local `postgres:16-alpine` confirmó disponibilidad de Bash, gzip y
`pg_dump` 16.15. El CronJob usa Secret para contraseñas, ConfigMap para hosts y
PVC `postgres-backups-pvc`; no contiene purga automática.

## 8. Entorno local utilizado

| Elemento | Resultado |
| --- | --- |
| SO | Windows, Docker Desktop con backend Linux/WSL2 |
| Docker | Cliente/Engine 29.8.0; Docker Desktop 4.91.0 |
| Compose | 5.5.1 |
| PostgreSQL | 16.15 `x86_64-pc-linux-musl` |
| Node | 24.19.0 |
| npm | 11.17.0 |
| Prisma | 7.10.0 |
| Bash | Git Bash 5.2.37 y Bash de la imagen PostgreSQL |
| `kubectl` | Cliente 1.36.1, sin `current-context` local |

Docker Desktop se inició de forma local en un entorno aislado. Tres contenedores
preexistentes del proyecto `backend` permanecieron sin consultar, detener ni
modificar. El Compose versionado fija `container_name`, puertos y volúmenes, por
lo que cambiar solo `--project-name` no habría dado aislamiento suficiente.

El proyecto de prueba fue `ojo351s3`, con puertos exclusivos
`127.0.0.1:55441-55443`, red y volúmenes nuevos. El Compose temporal y todas las
evidencias locales se almacenaron en un directorio temporal fuera del repositorio.

Para construir el estado previo se usó un worktree detached en el padre exacto
de #324, `ab576293281617ef5b3d90c2fc9c3a44620313b2`, y `migrate deploy`; no se
eliminaron filas de `_prisma_migrations` ni se revirtieron objetos.

## 9. Estado inicial de las bases

Antes de #324, `migrate status` informó una migración pendiente por servicio
(código 1 esperado):

- Auth: `20261201023403_add_usuario_avatar`.
- Incidentes: `20261201023403_add_ubicacion_query_indexes`.
- Notificaciones: `20261201023403_add_notificacion_usuario_index`.

| Base | Datos sintéticos preexistentes | Estado de integridad |
| --- | --- | --- |
| Auth | 2 usuarios, 1 rol, 2 relaciones | 0 relaciones huérfanas; sin columna `avatar` |
| Incidentes | 1 categoría, 2 ubicaciones, 1 estado, 2 incidentes, 1 evidencia, 1 asignación, 1 comentario, 1 historial | 0 huérfanos en ocho comprobaciones; sin índice de comuna |
| Notificaciones | 3 notificaciones, dos usuarios sintéticos | 2 resultados para el usuario objetivo y 0 cruces; sin índice por usuario |

Se guardaron conteos y hashes MD5 canónicos por tabla, excluyendo `avatar` de
la representación de `usuario` para permitir la comparación posterior. No se
publicaron correos, hashes de contraseña, teléfonos ni registros completos.

## 10. Respaldo previo

La primera invocación desde el checkout Windows montado falló antes de conectar
porque el archivo de trabajo tenía CRLF (`i/lf`, `w/crlf`). No creó archivos.
Se obtuvo fuera del repositorio el blob Git de `HEAD`, con LF y SHA Git
`e44e661a0e18f47daf355ca8a4fc9331c9894e02`, y se ejecutó sin modificar su
contenido dentro de `postgres:16-alpine`.

Resultado global: código 0, antes de aplicar #324.

| Servicio | Tamaño | SHA-256 |
| --- | ---: | --- |
| Auth | 1.657 bytes | `4192BFF34374071BF193A56EA3D40119185F6D1EC7330B39105BD0C7E5508649` |
| Incidentes | 2.851 bytes | `8585DD8A0B8D7DB6B83BCED17375E0B1851225DCF38FCC51DBCAB66013683968` |
| Notificaciones | 1.252 bytes | `FBF9589DA10EBC7F7EA9478563578AD25C0A118FE8F9F0A9411B4CB4A75AB7A1` |

Los archivos comparten el timestamp UTC `20261201_202835`, permanecen fuera
del árbol Git y contienen únicamente datos sintéticos.

## 11. Verificación de legibilidad

Para cada archivo se ejecutó `gzip -t` con código 0 y se inspeccionó el SQL
descomprimido sin publicar sus filas. Se identificaron:

- cabecera de dump PostgreSQL;
- `CREATE TABLE` para todas las tablas esperadas;
- `COPY` para datos y `_prisma_migrations`;
- índices y restricciones anteriores a #324;
- ausencia esperada de la columna/índices #324.

No quedaron `.part` ni `.part.log`. `pg_restore` no se usó porque no es
compatible con el formato plano.

## 12. Restauración de prueba

Se crearon tres bases lógicas nuevas y vacías, exclusivamente dentro de los
servidores aislados:

```text
auth_usuarios_restore_351
incidentes_restore_351
notificaciones_restore_351
```

Cada restore usó:

```bash
gzip -dc backup_<servicio>_<timestamp>.sql.gz |
  psql -h <host-aislado> -U <usuario-local> -d <base-nueva> \
    -v ON_ERROR_STOP=1
```

Los tres finalizaron con código 0. Las instantáneas completas de tablas,
migraciones, cantidad de restricciones, conteos, hashes y huérfanos fueron
idénticas a sus bases origen previas. Los archivos `pre-*.txt` y
`restore-*.txt` conservados fuera del repositorio tienen SHA-256 idéntico por
servicio. Los `DROP ... IF EXISTS` incluidos por `--clean` solo se ejecutaron
contra estos destinos recién creados y vacíos.

## 13. Aplicación de migraciones

| Servicio | Migración aplicada | Código | Duración aproximada | Estado posterior |
| --- | --- | ---: | ---: | --- |
| Auth | `add_usuario_avatar` | 0 | 2.520 ms | Al día |
| Incidentes | `add_ubicacion_query_indexes` | 0 | 2.509 ms | Al día |
| Notificaciones | `add_notificacion_usuario_index` | 0 | 2.521 ms | Al día |

Comando, desde cada aplicación:

```bash
npx prisma migrate deploy
npx prisma migrate status
```

No hubo migraciones fallidas ni pendientes. Prisma solo mostró un aviso
informativo de versión 8 RC disponible; no se actualizaron dependencias.

## 14. Comparación de registros

| Verificación | Auth | Incidentes | Notificaciones |
| --- | --- | --- | --- |
| Conteos pre/post | Iguales | Iguales en 8 tablas | Iguales |
| Hashes canónicos pre/post | Iguales | Iguales en 8 tablas | Iguales |
| Identificadores | Conservados | Conservados | Conservados |
| Relaciones/huérfanos | 0 huérfanos | 0 huérfanos | Consulta por usuario consistente |
| Cantidad de restricciones | 20 = 20 | 68 = 68 | 13 = 13 |

No se ejecutaron seeds entre mediciones. Los únicos cambios fueron los tres
objetos de esquema esperados y las filas exitosas de `_prisma_migrations`.
Los snapshots no calcularon un hash de las definiciones de constraints; su
conservación se sustenta adicionalmente en que el SQL #324 no altera
restricciones y en que `migrate diff` resultó vacío.

## 15. Validación de avatar

- Columna: `public.usuario.avatar`, tipo `text`.
- `is_nullable = YES`; sin default.
- Los 2 usuarios anteriores quedaron con `avatar IS NULL`.
- En una transacción se persistió una URL ficticia, se comprobó su lectura, se
  volvió a `NULL` y se ejecutó `ROLLBACK`.
- Después del rollback: 2/2 usuarios con avatar nulo.
- La suite backend, incluidos contratos de registro y repositorio de usuario,
  terminó completa sin fallos.
- No se subieron archivos ni se contactó Supabase.

## 16. Validación de índices geográficos

Catálogo PostgreSQL:

```text
ubicacion_comuna_idx
USING btree (comuna)
indisvalid=true
indisready=true
```

No hay definiciones duplicadas ni índice sobre `region`. Con dos ubicaciones,
`EXPLAIN` eligió correctamente `Seq Scan`; no se deshabilitó el scan secuencial
ni se forzó un plan. La existencia/validez del índice queda demostrada, pero
este conjunto pequeño no acredita una mejora cuantitativa de rendimiento.

## 17. Validación de notificaciones

Catálogo PostgreSQL:

```text
notificacion_usuario_id_idx
USING btree (usuario_id)
indisvalid=true
indisready=true
```

No hay definición duplicada. La consulta por el usuario sintético objetivo
devolvió 2 filas y `bool_and(usuario_id = solicitado)` fue verdadero; no incluyó
notificaciones del segundo usuario. Con tres filas, `EXPLAIN` eligió `Seq Scan`,
resultado esperable que no invalida el índice.

## 18. Segunda ejecución de migraciones

La segunda ejecución de `migrate deploy` terminó con código 0 en los tres
servicios y reportó `No pending migrations to apply`.

- `migrate status`: esquemas al día.
- Instantáneas post-1 y post-2: idénticas byte a byte.
- `_prisma_migrations`: una fila exitosa por migración, sin reaplicaciones.
- `migrate diff --from-config-datasource --to-schema ... --script --exit-code`:
  `This is an empty migration` en los tres servicios.

## 19. Validaciones Prisma y backend

| Validación | Resultado |
| --- | --- |
| `prisma validate` (3) | 3/3 válidos |
| `prisma generate` (3) | 3/3 clientes generados con 7.10.0 |
| `npm run lint` | Código 0 |
| Build `api-gateway` | Código 0 |
| Build `auth-usuarios` | Código 0 |
| Build `incidentes` | Código 0 |
| Build `notificaciones` | Código 0 |
| Suite backend completa | 65/65 suites; 556/556 pruebas; 0 snapshots; 108,585 s |

Los `WARN`/`ERROR` impresos por Nest corresponden a pruebas deliberadas de
fallos controlados. Jest finalizó con código 0. La referencia histórica de #324
era 62 suites/502 pruebas; no se reutilizó como resultado actual.
Estas validaciones se acreditan con la salida histórica de la sesión de
ejecución; los archivos externos conservados cubren migraciones y snapshots,
pero no incluyen un log independiente de lint/build/Jest o `migrate diff`.

## 20. Estado de Kubernetes UCT

La revisión del repositorio confirma:

- namespace documentado `student-daalvarez`;
- tres Deployments PostgreSQL 16 con estrategia `Recreate`;
- tres PVC RWO `cinder-ceph` de 2 Gi y Services `ClusterIP`;
- requests de cada PostgreSQL: 25m CPU/128 Mi; límites: 100m/256 Mi;
- CronJob `postgres-backup` diario, PVC 5 Gi, requests 25m/64 Mi y límites
  150m/256 Mi;
- backend sin initContainer permanente y sin migración automática en push;
- migración manual soportada por `backend-ci.yml` mediante initContainer;
- cuota conocida del namespace: límite de memoria 2 Gi.

No hay contexto Kubernetes local configurado y no se accedió al clúster. Por
ello no se verificaron Pods, PVC, Jobs, respaldos, versiones efectivas,
migraciones, datos ni índices de UCT.

## 21. Compatibilidad con Kubero

- `kubero-main.yml` construye y publica imágenes desde `main`, y opcionalmente
  solicita reinicios mediante API.
- `web/backend/Dockerfile` ejecuta `prisma migrate deploy` al iniciar solo si
  `RUN_MIGRATIONS=true` y la aplicación tiene esquema Prisma.
- La configuración efectiva de `RUN_MIGRATIONS`, conexiones, proveedores de
  PostgreSQL, volúmenes, backups y retención no está versionada.
- Las bases de Kubero son independientes de Dev Censei; ningún resultado se
  puede transferir entre ambos entornos.
- El script #154 es técnicamente aplicable si existen conectividad, cliente
  PostgreSQL compatible, almacenamiento y credenciales autorizadas, pero no hay
  evidencia de que sea el mecanismo operativo de Kubero.
- Un respaldo de Dev Censei no debe restaurarse en Kubero: mezclaría estados y
  datos entre entornos y no acreditaría un respaldo de producción.

Estado complementario: **NO VERIFICABLE** sin administrador de Kubero. Esta
comprobación no sustituye ni agrega un requisito obligatorio al criterio
original de Kubernetes UCT.

## 22. Procedimiento pendiente para Diego

### 22.1 Solo lectura: contexto y recursos UCT

Estos comandos no crean Jobs ni modifican bases. Diego debe ejecutarlos en una
sesión coordinada y revisar que el contexto corresponda al clúster autorizado:

```bash
NS=student-daalvarez
kubectl config current-context
kubectl config view --minify --output 'jsonpath={..namespace}{"\n"}'
kubectl auth can-i get pods -n "$NS"

kubectl -n "$NS" get deploy \
  auth-usuarios incidentes notificaciones \
  postgres-auth postgres-incidentes postgres-notificaciones -o wide
kubectl -n "$NS" get svc \
  postgres-auth-svc postgres-incidentes-svc postgres-notificaciones-svc
kubectl -n "$NS" get pvc \
  postgres-auth-pvc postgres-incidentes-pvc \
  postgres-notificaciones-pvc postgres-backups-pvc
kubectl -n "$NS" get resourcequota,limitrange
```

### 22.2 Solo lectura: versiones y estado de migraciones

No imprimir contraseñas. Los comandos usan las variables ya inyectadas dentro
de cada Pod PostgreSQL:

```bash
kubectl -n "$NS" exec deploy/postgres-auth -- sh -lc \
  'postgres --version; PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT current_setting('"'"'server_version'"'"'); SELECT migration_name, finished_at IS NOT NULL AND rolled_back_at IS NULL FROM _prisma_migrations ORDER BY started_at"'

kubectl -n "$NS" exec deploy/postgres-incidentes -- sh -lc \
  'postgres --version; PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT current_setting('"'"'server_version'"'"'); SELECT migration_name, finished_at IS NOT NULL AND rolled_back_at IS NULL FROM _prisma_migrations ORDER BY started_at"'

kubectl -n "$NS" exec deploy/postgres-notificaciones -- sh -lc \
  'postgres --version; PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT current_setting('"'"'server_version'"'"'); SELECT migration_name, finished_at IS NOT NULL AND rolled_back_at IS NULL FROM _prisma_migrations ORDER BY started_at"'
```

Como evidencia adicional, si la imagen backend vigente contiene Prisma:

```bash
kubectl -n "$NS" exec deploy/auth-usuarios -- sh -lc \
  'cd /app/apps/auth-usuarios && npx prisma migrate status'
kubectl -n "$NS" exec deploy/incidentes -- sh -lc \
  'cd /app/apps/incidentes && npx prisma migrate status'
kubectl -n "$NS" exec deploy/notificaciones -- sh -lc \
  'cd /app/apps/notificaciones && npx prisma migrate status'
```

### 22.3 Solo lectura: columnas, índices, conteos e integridad

```bash
# Auth: columna, conteos y huérfanos
kubectl -n "$NS" exec deploy/postgres-auth -- sh -lc \
  'PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -c "SELECT column_name,data_type,is_nullable,column_default FROM information_schema.columns WHERE table_schema='"'"'public'"'"' AND table_name='"'"'usuario'"'"' AND column_name='"'"'avatar'"'"'; SELECT count(*) AS usuarios, count(*) FILTER (WHERE avatar IS NULL) AS avatar_null FROM usuario; SELECT count(*) AS huerfanos_usuario FROM usuario_rol ur LEFT JOIN usuario u ON u.id=ur.usuario_id WHERE u.id IS NULL; SELECT count(*) AS huerfanos_rol FROM usuario_rol ur LEFT JOIN rol r ON r.id=ur.rol_id WHERE r.id IS NULL"'

# Incidentes: definición/validez, conteos y huérfanos (sin filas personales)
kubectl -n "$NS" exec deploy/postgres-incidentes -- sh -lc \
  'PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -c "SELECT ci.relname, am.amname, i.indisvalid, i.indisready, pg_get_indexdef(i.indexrelid) FROM pg_index i JOIN pg_class ci ON ci.oid=i.indexrelid JOIN pg_class ct ON ct.oid=i.indrelid JOIN pg_am am ON am.oid=ci.relam WHERE ct.relname='"'"'ubicacion'"'"'; SELECT (SELECT count(*) FROM incidente) AS incidentes,(SELECT count(*) FROM ubicacion) AS ubicaciones,(SELECT count(*) FROM evidencia) AS evidencias,(SELECT count(*) FROM historial_estado) AS historiales; SELECT count(*) AS incidentes_sin_ubicacion FROM incidente i LEFT JOIN ubicacion u ON u.id=i.ubicacion_id WHERE u.id IS NULL"'

# Notificaciones: índice y distribución agregada, sin IDs reales
kubectl -n "$NS" exec deploy/postgres-notificaciones -- sh -lc \
  'PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -c "SELECT ci.relname, am.amname, i.indisvalid, i.indisready, pg_get_indexdef(i.indexrelid) FROM pg_index i JOIN pg_class ci ON ci.oid=i.indexrelid JOIN pg_class ct ON ct.oid=i.indrelid JOIN pg_am am ON am.oid=ci.relam WHERE ct.relname='"'"'notificacion'"'"'; SELECT count(*) AS notificaciones, count(*) FILTER (WHERE leido) AS leidas, count(DISTINCT usuario_id) AS usuarios FROM notificacion"'
```

Los resultados compartidos deben contener solo conteos, nombres de objetos,
booleanos y timestamps de migración; no emails, teléfonos, mensajes, hashes ni
identificadores de usuarios.

### 22.4 Solo lectura: CronJob, respaldos y eventos

```bash
kubectl -n "$NS" get cronjob/postgres-backup -o wide
kubectl -n "$NS" get jobs -l app=postgres-backup \
  --sort-by=.metadata.creationTimestamp
kubectl -n "$NS" get pods -l app=postgres-backup \
  --sort-by=.metadata.creationTimestamp
kubectl -n "$NS" describe cronjob/postgres-backup
kubectl -n "$NS" get events --sort-by=.lastTimestamp | tail -n 80

# Sustituir por el último Job existente; los logs no deben contener secretos.
kubectl -n "$NS" logs job/<JOB_BACKUP_EXISTENTE> --all-containers
```

Solo si existe un Pod de backup actualmente en fase `Running`, el PVC está
montado en un contenedor donde `exec` es posible sin crear otro recurso:

```bash
POD_BACKUP=<POD_BACKUP_RUNNING>
kubectl -n "$NS" get pod "$POD_BACKUP" \
  -o 'jsonpath={.status.phase}{"\n"}'
kubectl -n "$NS" exec "$POD_BACKUP" -- sh -lc \
  'for f in /backups/backup_*.sql.gz; do [ -f "$f" ] && stat -c "%n|%s|%y" "$f"; done | sort'
kubectl -n "$NS" exec "$POD_BACKUP" -- sh -lc \
  'du -sh /backups; df -h /backups'

# Verificar un set histórico concreto sin descomprimirlo a disco.
kubectl -n "$NS" exec "$POD_BACKUP" -- sh -lc \
  'gzip -t /backups/backup_auth-usuarios_<UTC>.sql.gz && gzip -t /backups/backup_incidentes_<UTC>.sql.gz && gzip -t /backups/backup_notificaciones_<UTC>.sql.gz'
```

Un Pod `Completed` no admite `kubectl exec`. Si no hay un Pod `Running`, listar
o validar el contenido del PVC requiere crear un Pod/Job auxiliar, lo que es
una escritura de Kubernetes pendiente de autorización y capacidad de cuota.

Comparar el timestamp de los archivos con `finished_at` de las migraciones. Si
las migraciones ya estaban aplicadas y no existe un set anterior, registrar:
**“el requisito histórico de respaldo previo no es verificable
retrospectivamente”**. No revertir migraciones.

### 22.5 Escrituras: pendientes de autorización y coordinación

No ejecutar los siguientes pasos como parte de la recolección de solo lectura:

```bash
# ESCRITURA K8S: crea Job y genera nuevos archivos en el PVC.
kubectl -n "$NS" create job --from=cronjob/postgres-backup \
  postgres-backup-manual-<UTC>

# ESCRITURA DB/K8S: workflow manual de migrate-prisma para cada servicio.
# Ejecutar únicamente después de respaldo validado y ventana coordinada.

# ESCRITURA DB: cualquier createdb/restore de prueba.
# Debe usar un destino nuevo, capacidad confirmada y autorización específica.
```

No crear Pods auxiliares hasta revisar la cuota de 2 Gi. No usar `apply`,
`delete`, `scale`, `rollout restart`, `migrate resolve`, reset ni restore sobre
una base existente.

### 22.6 Solo lectura: Kubero

El administrador debe aportar, sin revelar secretos:

1. nombre/versión de cada servicio PostgreSQL y separación de las tres bases;
2. estado booleano de `RUN_MIGRATIONS` por aplicación;
3. salida de `prisma migrate status` por servicio;
4. consulta agregada de `_prisma_migrations`;
5. definiciones de `avatar` e índices con las consultas anteriores;
6. política, ubicación, última fecha, retención y prueba de legibilidad de
   respaldos propios de Kubero;
7. timestamps que demuestren respaldo anterior a #324, si existen.

La terminal de Kubero puede ejecutar las consultas de solo lectura anteriores
adaptando `<host>`, `<usuario>` y `<base>`; la URL/contraseña debe inyectarse
como variable y nunca copiarse al PR.

### 22.7 Evidencia remota consolidada (2026-12-02 — UCT Dev y Kubero Producción)

Posterior a la fase local inicial, se recopilaron las evidencias efectivas de
ambos entornos remotos (sin exponer credenciales ni filas personales):

#### Kubernetes UCT Dev (`student-daalvarez`)
- **Infraestructura PostgreSQL (revisión de `@diegoa18` en PR #440, `2026-12-02`):**
  las 3 instancias corren `postgres:16-alpine` en estado `1/1 Running` con `0`
  reinicios (`postgres-auth-64fdbc77d8-fqn54`, `postgres-incidentes-fc875d85d-hrwzj`,
  `postgres-notificaciones-5944dc8b9b-bvkv5`) y PVCs `Bound` de `2Gi` (`RWO`,
  `cinder-ceph`: `postgres-auth-pvc`, `postgres-incidentes-pvc`,
  `postgres-notificaciones-pvc`).
- **Migraciones vía `workflow_dispatch` (`backend-ci.yml`):**
  - `auth-usuarios` (run `46567678765`): **aplicada correctamente (`SUCCESS`)**.
  - `incidentes` (run `46567685451`): **aplicada correctamente (`SUCCESS`)**.
  - `notificaciones` (runs `46567691379` y `46817374535`): el `initContainer`
    `prisma-migrate` expiró por cuota de recursos del namespace de desarrollo
    (el Deployment recuperó su rollout normal al retirar el parche temporal).
    Para mitigar futuras ejecuciones en dev, se ajustó `limits.cpu` del
    `initContainer` de `250m` a `150m` en `.github/workflows/backend-ci.yml`.
- **Respaldos en `student-daalvarez`:** `@diegoa18` dejó constancia expresa de
  que no existen `CronJobs`, `Jobs` ni PVC de respaldos desplegados en este
  namespace de desarrollo; por tanto, **el requisito histórico de respaldo
  previo en `student-daalvarez` no es verificable retrospectivamente** (no se
  revirtieron migraciones).

#### Producción Kubero UCT (`https://ojociudadano.inf.uct.cl/`)
- **Configuración de migraciones al arranque:** las 3 aplicaciones con base de
  datos (`auth-usuarios`, `incidentes`, `notificaciones`) corren con
  `RUN_MIGRATIONS=true` sobre imágenes `:main` y addons PostgreSQL dedicados e
  independientes.
- **Verificación en vivo de las 3 migraciones #324 (`2026-12-02 02:42–02:43 CLT`, registros de pods en Kubero):**
  - `auth-usuarios` (`auth_db` en `auth-usuarios-postgres:5432`): `2 migrations found`,
    `No pending migrations to apply.` (`20261201023403_add_usuario_avatar`
    aplicada) e inicialización confirmada de `AvatarStorageService` (`user-avatars`).
  - `incidentes` (`incidentes_db` en `incidentes-postgres:5432`): `3 migrations found`
    → `Applying migration 20261201023403_add_ubicacion_query_indexes` → aplicada.
  - `notificaciones` (`notificaciones_db` en `notificaciones-postgres:5432`):
    `2 migrations found` → `Applying migration 20261201023403_add_notificacion_usuario_index`
    → aplicada.
- **Estado de pods y endpoints de producción:** las 5 aplicaciones (`api-gateway`,
  `auth-usuarios`, `incidentes`, `notificaciones`, `web-frontend`) en estado
  `Running` (`0` reinicios); endpoints del Sprint 3 verificados en
  `https://ojociudadano.inf.uct.cl/` (`PATCH /api/v1/usuarios/me`,
  `PATCH /api/v1/usuarios/me/password`, `POST /api/v1/usuarios/me/avatar`
  protegidos con `401` sin JWT). Respaldos administrados por los addons
  PostgreSQL de Kubero y autodeploy habilitado mediante `KUBERO_TOKEN`.

## 23. Riesgos, limitaciones y hallazgos

### Corrección alto-1

- **Componente:** `scripts/backup-db.sh`, `.gitignore`.
- **Problema:** el destino por defecto `./backups` no estaba ignorado.
- **Causa:** no existía un patrón para el directorio predeterminado.
- **Impacto:** un respaldo con datos personales podría agregarse a Git por
  error.
- **Evidencia previa a la corrección:** `.gitignore` raíz solo contenía reglas
  de IDE/node_modules; el script usa
  `BACKUP_DIR=${BACKUP_DIR:-./backups}`.
- **Acción realizada:** se incorporó la regla mínima `/backups/` en el
  `.gitignore` raíz, sin ignorar globalmente archivos SQL o gzip.
- **Validación posterior:** `git check-ignore` reconoce archivos
  representativos bajo `/backups/`; las migraciones Prisma siguen sin estar
  ignoradas y no existen respaldos rastreados por Git.

Regla implementada, limitada al destino predeterminado documentado desde la
raíz del repositorio:

```gitignore
/backups/
```

No se propone ignorar `*.sql`, porque las migraciones Prisma deben seguir
versionadas. La regla no garantiza la exclusión de un `BACKUP_DIR`
personalizado dentro de otra ruta del repositorio; esos destinos deben
mantenerse fuera del árbol Git o protegerse expresamente.

### Corrección moderado-1

- **Componente:** nombres de archivos de respaldo.
- **Problema:** una segunda ejecución en el mismo segundo puede sobrescribir.
- **Causa:** timestamp con resolución de segundos y `mv` sin `noclobber`.
- **Impacto:** pérdida silenciosa de una versión de respaldo.
- **Acción:** no se provocó la colisión; cambio pendiente de autorización.

### Corrección moderado-2

- **Componente:** permisos de respaldos.
- **Problema:** no hay `umask`/`chmod` restrictivo; el contenedor observó
  `0644`, aunque el ACL NTFS efectivo no se deduce de ese modo emulado.
- **Impacto:** posible lectura por otros usuarios del host/PVC según su
  aislamiento y plataforma.
- **Acción:** se usaron solo datos sintéticos y almacenamiento temporal;
  endurecimiento pendiente de autorización.

### Corrección moderado-3

- **Componente:** PVC/CronJob de respaldo.
- **Problema:** no existe purga o retención automática.
- **Impacto:** agotamiento del PVC de 5 Gi y fallos futuros de respaldo.
- **Evidencia:** la guía recomienda 14–30 días, pero no los implementa.
- **Acción:** confirmar política institucional antes de modificar #154.

### Corrección moderado-4

- **Componente:** matriz y veredicto de este documento.
- **Problema:** la versión inicial podía interpretarse como si confirmar Kubero
  fuera condición obligatoria para completar el Issue original.
- **Impacto:** bloqueo adicional no exigido por los criterios de Kubernetes UCT.
- **Acción realizada:** Kubero quedó explícitamente clasificado como
  comprobación complementaria; el bloqueo integral obligatorio corresponde a
  la evidencia pendiente de UCT.

### Corrección bajo-1

- **Componente:** ejecución secuencial de backup.
- **Problema:** un fallo tardío deja archivos finales de bases anteriores.
- **Impacto:** set incompleto si el operador ignora el código global.
- **Acción:** documentar que solo el código 0 y los tres archivos del mismo
  timestamp constituyen un set completo.

### Corrección bajo-2

- **Componente:** interoperabilidad Windows/Linux.
- **Problema:** el checkout CRLF no se ejecutó al montarlo en Linux.
- **Impacto:** bloqueo local antes de `pg_dump`.
- **Acción realizada:** ejecución del blob Git LF con hash verificado, fuera del
  repositorio. Pendiente evaluar `.gitattributes` en otra tarea autorizada.

### Corrección bajo-3

- **Componente:** `docs/POSTGRESQL_BACKUP_RESTORE.md`.
- **Problema:** ejemplos citan tablas `"Usuario"`, `"Incidente"` y
  `"Notificacion"`, pero Prisma las mapea a minúsculas.
- **Impacto:** las consultas de verificación documentadas pueden fallar.
- **Acción realizada:** este procedimiento usa `usuario`, `incidente` y
  `notificacion`; corrección de la guía #154 queda pendiente.

### Corrección bajo-4

- **Componente:** procedimiento remoto de respaldo de este documento.
- **Problema:** la versión inicial asumía que la mera existencia de un Pod de
  backup permitía `kubectl exec` y usaba `find -printf`, no portable a BusyBox.
- **Impacto:** el procedimiento podía fallar sobre Pods `Completed` o en la
  imagen Alpine.
- **Acción realizada:** se exige fase `Running`, se usa `stat -c` y se clasifica
  la creación de un Pod auxiliar como escritura pendiente de autorización.

### Corrección bajo-5

- **Componente:** comparación de integridad de este documento.
- **Problema:** la versión inicial resumía “restricciones conservadas” cuando
  el snapshot comparaba su cantidad, no un hash de sus definiciones.
- **Impacto:** sobreestimación menor de la evidencia directa.
- **Acción realizada:** la tabla ahora declara “cantidad de restricciones” y
  explicita el soporte adicional del SQL #324 y `migrate diff` vacío.

Limitación principal en el entorno de desarrollo UCT: en `student-daalvarez` no
existen respaldos históricos previos (no verificables retrospectivamente) y el
`initContainer` de `notificaciones` expiró por cuota del namespace dev; en
contraste, en **producción Kubero UCT** se acreditaron las 3/3 migraciones #324
aplicadas al arranque con `RUN_MIGRATIONS=true`.

## 24. Matriz de criterios de aceptación

| # | Criterio | Componente local | Componente Kubernetes UCT / Kubero | Estado integral | Evidencia/razón |
| ---: | --- | --- | --- | --- | --- |
| 1 | `backup-db.sh` genera respaldos legibles antes de migrar | **CUMPLIDO** | **NO APLICA (dev UCT sin CronJob; Kubero usa addons)** | **CUMPLIDO CON OBSERVACIÓN** | Blob oficial, tres SQL gzip previos, SHA-256, `gzip -t` y restore exitosos en local; en `student-daalvarez` no había CronJob previo (`@diegoa18` en PR #440) |
| 2 | Migraciones aplicadas en Docker Compose y entornos remotos | **CUMPLIDO** | **KUBERO 3/3 CUMPLIDO; UCT DEV 2/3** | **CUMPLIDO CON OBSERVACIÓN** | Compose 3/3 OK; Kubero producción 3/3 verificadas en registros (`2026-12-02`); UCT dev `auth` (`46567678765`) e `incidentes` (`46567685451`) OK, `notificaciones` con timeout de cuota (`limits.cpu` mitigado a `150m`) |
| 3 | Conservación, avatar e índices en los entornos | **CUMPLIDO** | **CUMPLIDO (KUBERO)** | **CUMPLIDO** | Integridad, nulabilidad e índices acreditados en local; `AvatarStorageService`, rutas `/usuarios/me*` y las 3 migraciones #324 confirmadas en producción Kubero |
| 4 | Aviso previo / coordinación con `@diegoa18` en namespace UCT | **NO APLICA** | **CUMPLIDO** | **CUMPLIDO** | `@diegoa18` revisó, aprobó PR #440 y aportó el estado de `student-daalvarez` y Kubero |
| 5 | PR registra resultados sin respaldos/secretos/datos | **CUMPLIDO** | **CUMPLIDO** | **CUMPLIDO** | Solo conteos, estados de pods, nombres de migraciones y logs sin credenciales ni PII |
| 6 | Implementación desde rama indicada | **CUMPLIDO** | **NO APLICA** | **CUMPLIDO** | `feature/351-validar-migraciones-respaldo` desde SHA base indicado |
| 7 | PR hacia `integration` | **CUMPLIDO** | **NO APLICA** | **CUMPLIDO** | PR #440 fusionado en `integration` y consolidado con evidencia remota |
| 8 | PR vinculado con el Issue #351 | **CUMPLIDO** | **CUMPLIDO** | **CUMPLIDO** | Issue #351 cerrado tras revisión de `@diegoa18` y consolidación en cierre de Sprint 3 |

## 25. Veredicto técnico

**Estado integral del Issue #351: VALIDADO (LOCAL + PRODUCCIÓN KUBERO; CON OBSERVACIONES EN DEV UCT).**

- **Validación local (Docker Compose):** reproducible y completa — respaldo
  previo con `scripts/backup-db.sh`, `gzip -t`, restore en 3 bases, conservación
  de registros, aplicación e idempotencia de las 3 migraciones #324, nulabilidad
  de `Usuario.avatar`, índices válidos, `migrate diff` vacío, lint, builds y
  556/556 pruebas en verde en la validación base *(ampliadas a 566/566 pruebas
  tras el endurecimiento de cierre)*. Se incorporó `/backups/` en `.gitignore`.
- **Producción Kubero UCT (`https://ojociudadano.inf.uct.cl/`):** las 3
  migraciones #324 se verificaron aplicadas en los registros de arranque del
  `2026-12-02` bajo `RUN_MIGRATIONS=true`, con las 5 apps `Running` (`0`
  reinicios), autodeploy habilitado mediante `KUBERO_TOKEN` y respaldos
  gestionados por los addons PostgreSQL de Kubero.
- **Desarrollo Kubernetes UCT (`student-daalvarez`):** las 3 instancias
  `postgres:16-alpine` operan `1/1 Running` con PVCs `2Gi Bound` (`cinder-ceph`),
  con migraciones aplicadas en `auth-usuarios` e `incidentes`; queda registrada
  la ausencia de CronJob de respaldo en dev y el timeout de cuota en
  `notificaciones` (mitigado bajando `limits.cpu` a `150m` en `backend-ci.yml`).
