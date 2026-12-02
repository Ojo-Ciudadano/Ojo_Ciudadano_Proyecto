# Colección Postman — Ojo Ciudadano (Sprint 2 y Sprint 3)

Colecciones versionadas de Postman y plantillas de entorno para validar los contratos del API Gateway (`/api/v1`) y los microservicios `auth-usuarios`, `incidentes` y `notificaciones`:

| Sprint | Colección | Entorno | Issues |
|---|---|---|---|
| 2 | `Ojo_Ciudadano_Sprint_2.postman_collection.json` | `Ojo_Ciudadano_Sprint_2.postman_environment.json` | #157 |
| 3 | `Ojo_Ciudadano_Sprint_3.postman_collection.json` | `Ojo_Ciudadano_Sprint_3.postman_environment.json` | #347 |

La colección del Sprint 3 **toma como base la del Sprint 2**: conserva sus carpetas 1 a 6 (login, incidentes, evidencias, notificaciones, roles y casos 401/403) y agrega las carpetas 7 a 10 con las verificaciones de registro, perfil, contraseña, filtros combinados y notificaciones leídas.

---

## 1. Colección del Sprint 3 (#347)

### 1.1 ⚠️ Instrucción OBLIGATORIA para entorno remoto (Kubernetes UCT)

Para interactuar con el entorno remoto desplegado en el clúster **Kubernetes UCT** (`https://ojociudadano.dev.censei.cl/api/v1`) y evitar fallos de conexión por certificados TLS/SSL autofirmados, desactivar la verificación de certificados en Postman antes de ejecutar cualquier solicitud:

1. Abrir **Postman Settings** (ícono de engranaje en la barra superior).
2. En la pestaña **General**, localizar **SSL certificate verification**.
3. Cambiar el interruptor a **OFF**.

### 1.2 Importación

1. Importar `postman/Ojo_Ciudadano_Sprint_3.postman_collection.json`.
2. Importar `postman/Ojo_Ciudadano_Sprint_3.postman_environment.json`.
3. Seleccionar el entorno **`Ojo Ciudadano - Sprint 3 (Template)`** en el selector de entornos.

### 1.3 Preparación de variables

Configurar los valores en la columna **Current Value** del entorno (los valores `Initial Value` de las plantillas nunca deben contener secretos reales):

| Variable | Tipo | Preparación |
|---|---|---|
| `baseUrl` | pública | `http://localhost:3000/api/v1` (local) o `https://ojociudadano.dev.censei.cl/api/v1` (desarrollo remoto). Debe terminar en `/api/v1`. |
| `adminEmail` / `adminPassword` | credencial de prueba | Cuenta `ADMIN` del seed (`admin@ojociudadano.cl`). Solo se usa en las carpetas heredadas del Sprint 2. |
| `ciudadanoEmail` / `ciudadanoPassword` | credencial de prueba | Ciudadano demo del seed (`ciudadano.demo1@ojociudadano.cl`). Necesario para crear el incidente y generar notificaciones. |
| `registroEmailBase` | pública | Base del correo **ficticio** de prueba, por defecto `sprint3.postman@ojociudadano.cl`. La solicitud `7.1` genera automáticamente `registroEmail` agregando `+<timestamp>` para que cada ejecución use una cuenta nueva. |
| `registroEmail` | autogenerada | No editarla: la escribe el script de `7.1` (en minúsculas, igual que el Gateway normaliza el correo) y la reutilizan las solicitudes `7.2`, `8.1` a `8.6`. |
| `registroNombre` / `registroTelefono` | públicas | Datos ficticios del alta (`Usuario Postman Sprint 3`, `+56987654321`). El teléfono debe cumplir 7 a 20 caracteres numéricos. |
| `registroPassword` | **secreta** | Contraseña ficticia inicial de la cuenta temporal, p. ej. `ClaveFicticia123!` (mínimo 6 caracteres). |
| `nuevaPassword` | **secreta** | Contraseña ficticia nueva, distinta de `registroPassword`, p. ej. `NuevaClaveFicticia456!`. |
| `passwordIncorrecta` | **secreta** | Contraseña ficticia errónea para el caso negativo, p. ej. `ClaveIncorrecta123!`. |
| `nuevoNombre` / `nuevoTelefono` | públicas | Valores que debe guardar `PATCH /usuarios/me` (`Usuario Editado Sprint 3`, `+56911223344`). |
| `ciudadFiltro` / `comunaFiltro` | públicas | Por defecto `Villarrica` y `Pucón`. La solicitud `9.1` crea un incidente en `comunaFiltro` para garantizar al menos una coincidencia. Si se cambian, la comuna debe pertenecer a la ciudad (`Temuco` → `Temuco`/`Padre Las Casas`; `Villarrica` → `Villarrica`/`Pucón`) y conviene ajustar latitud/longitud/dirección en `9.1`. |

Además de las anteriores, la colección escribe automáticamente `registroId`, `registroToken`, `incidenteFiltroId`, `notificacionId`, `notificacionesPendientes` y `notificacionesMarcadas`. Se dejan vacías en la plantilla y no deben editarse a mano.

> Los cambios de contraseña se ejecutan sobre la cuenta **temporal creada en el paso 7.1**, nunca sobre el administrador ni los ciudadanos del seed, para no alterar las credenciales de prueba entre ejecuciones. Los tokens y emails se guardan solo en variables de entorno de Postman; no se versionan credenciales ni JWT reales.

### 1.4 Orden de ejecución

Ejecutar la colección completa con el botón **Run**, en el orden en que aparecen las carpetas. Las solicitudes están numeradas y encadenadas por scripts en la pestaña **Tests**:

1. **1. Auth & Sesión** — Obtiene `adminToken`, `adminId`, `ciudadanoToken` y `ciudadanoId`.
2. **2. Incidentes & Transiciones de Estado** — `2.1` guarda `categoriaId`; `2.2` crea el incidente del ciudadano; `2.3` (como ADMIN) lo cambia a `"En revisión"` y genera la primera notificación pendiente que usará la carpeta 10.
3. **3. Evidencias** — Heredada del Sprint 2. Requiere seleccionar una imagen local en el body form-data de `3.1`; si no se dispone de una, esta carpeta se puede omitir porque las verificaciones del Sprint 3 no dependen de ella.
4. **4. Notificaciones** — Confirma que el cambio de estado generó la notificación pendiente del ciudadano.
5. **5. Gestión de Roles** y **6. Casos Negativos** — Heredadas del Sprint 2; no son prerequisites del Sprint 3.
6. **7. Registro de Cuenta (#315)** — `7.1` crea una cuenta nueva (`201`) y guarda `registroEmail`/`registroId`; `7.2` repite el correo y exige `409`.
7. **8. Perfil y Contraseña (#325)** — `8.1` obtiene `registroToken`; `8.2`/`8.3` editan y confirman nombre y teléfono persistidos; `8.4` cambia la contraseña con la actual válida (`200`); `8.5` valida el login con la nueva clave; `8.6` comprueba que una contraseña actual incorrecta devuelve `400`.
8. **9. Filtros Combinados Ciudad y Comuna (#314, #315)** — `9.1` crea un incidente en `comunaFiltro` (la carpeta 10 lo reutiliza); `9.2` consulta `GET /incidentes?ciudad={{ciudadFiltro}}&comuna={{comunaFiltro}}` y verifica que **todos** los resultados tengan esa comuna y pertenezcan al catálogo de la ciudad, además de incluir el incidente creado; `9.3` verifica que `Villarrica + Temuco` devuelve `[]`.
9. **10. Notificaciones Leídas (#327)** — Necesita dos notificaciones pendientes para distinguir el marcado individual del masivo: `10.1` (como ADMIN) cambia a `"En revisión"` el incidente de `9.1` y genera la segunda; `10.2` lista las notificaciones propias, exige al menos dos sin leer y guarda una en `notificacionId`; `10.3` la marca individualmente; `10.4` consulta el listado y comprueba que esa quedó leída **y que las demás siguen sin leer**; `10.5` marca todas y exige que `marcadas` sea igual a las que quedaban pendientes (nunca `0`); `10.6` comprueba en el listado que no queda ninguna sin leer; `10.7` repite la operación masiva y comprueba la idempotencia (`marcadas: 0`).

### 1.5 Verificaciones cubiertas

| Criterio | Solicitudes |
|---|---|
| Registro `201` para cuenta nueva y `409` al repetir correo | `7.1`, `7.2` |
| Nombre y teléfono guardados en el perfil | `8.2`, `8.3` |
| Contraseña actual válida vs. incorrecta | `8.4`, `8.5`, `8.6` |
| Filtro combinado `ciudad` + `comuna` con al menos una coincidencia y resultados que cumplen ambos criterios | `9.1`, `9.2`, `9.3` |
| Marcado individual y masivo confirmado en el listado | `10.1` a `10.6` (`10.7` verifica idempotencia) |

### 1.6 Efectos sobre los datos

- Cada ejecución crea una cuenta temporal nueva (correo con timestamp), un incidente del Sprint 2, dos incidentes más para los filtros (`2.2` y `9.1`) y dos notificaciones para el ciudadano demo, una por cada cambio de estado (`2.3` y `10.1`).
- La cuenta temporal queda con la contraseña `nuevaPassword` y con el perfil editado; no afecta a los usuarios del seed.
- Las notificaciones del ciudadano demo quedan todas leídas al finalizar la carpeta 10; cada ejecución nueva genera otras dos con los cambios de estado de `2.3` y `10.1`.

### 1.7 Ejecución por línea de comandos (opcional)

La colección también corre con [Newman](https://github.com/postmanlabs/newman). La carpeta 3 (Evidencias) requiere seleccionar una imagen local, por lo que se omite al ejecutar por consola; las verificaciones del Sprint 3 no dependen de ella. Con la verificación de certificados desactivada (`--insecure`) para el entorno remoto con certificado autofirmado:

```bash
npx newman run postman/Ojo_Ciudadano_Sprint_3.postman_collection.json \
  -e postman/Ojo_Ciudadano_Sprint_3.postman_environment.json \
  --env-var "baseUrl=https://ojociudadano.dev.censei.cl/api/v1" \
  --env-var "adminPassword=<contraseña-de-prueba>" \
  --env-var "ciudadanoPassword=<contraseña-de-prueba>" \
  --env-var "registroPassword=ClaveFicticia123!" \
  --env-var "nuevaPassword=NuevaClaveFicticia456!" \
  --env-var "passwordIncorrecta=ClaveIncorrecta123!" \
  --folder "1. Auth & Sesión" \
  --folder "2. Incidentes & Transiciones de Estado" \
  --folder "7. Registro de Cuenta (#315)" \
  --folder "8. Perfil y Contraseña (#325)" \
  --folder "9. Filtros Combinados Ciudad y Comuna (#314, #315)" \
  --folder "10. Notificaciones Leídas (#327)" \
  --insecure
```

Las contraseñas se pasan por `--env-var` para que no queden escritas en ningún archivo versionado.

---

## 2. Colección del Sprint 2 (#157)

### 2.1 ⚠️ Instrucción OBLIGATORIA para Entorno Remoto (Kubernetes UCT)

Para interactuar con el entorno remoto desplegado en el clúster **Kubernetes UCT** (`https://ojociudadano.dev.censei.cl/api/v1`) y evitar fallos de conexión por certificados TLS/SSL autofirmados, es **OBLIGATORIO** desactivar la verificación de certificados SSL en Postman antes de ejecutar cualquier solicitud:

1. Abrir **Postman Settings** (ícono de engranaje en la barra superior).
2. En la pestaña **General**, localizar la opción **SSL certificate verification**.
3. Cambiar el interruptor a **OFF**.

---

### 2.2 Prerrequisitos y Configuración del Entorno

1. **Importar los archivos en Postman**:
   - `postman/Ojo_Ciudadano_Sprint_2.postman_collection.json`
   - `postman/Ojo_Ciudadano_Sprint_2.postman_environment.json`
2. **Seleccionar el entorno**: Activar `Ojo Ciudadano - Sprint 2 (Template)` en el selector de entornos de Postman.
3. **Configurar variables en `Current Value` (sin modificar ni comitear secretos en el repositorio)**:
   - `baseUrl`:
     - Entorno local: `http://localhost:3000/api/v1`
     - Entorno remoto Kubernetes UCT: `https://ojociudadano.dev.censei.cl/api/v1`
   - `adminPassword`: Contraseña de la cuenta de prueba `admin@ojociudadano.cl` definida en el seed local (por defecto en entorno local: `Admin123!`).
   - `ciudadanoPassword`: Contraseña de la cuenta demo `ciudadano.demo1@ojociudadano.cl` definida en `DEMO_CITIZEN_PASSWORD` o su fallback local (`CiudadanoDemo123!`).
   - `usuarioObjetivoId`: Por defecto apunta al segundo ciudadano demo del seed (`a1b2c3d4-0002-4000-8000-000000000002`).
4. **Archivo de prueba para Evidencias (#86)**:
   - En la solicitud **`3.1 Subir Evidencia Asociada al Incidente (201 Created)`**, abrir la pestaña **Body -> form-data** y seleccionar en el campo `archivo` una imagen local válida (`.jpg`, `.png` o `.webp` de máximo 10 MB).

---

### 2.3 Orden de Ejecución Recomendado

Las solicitudes están numeradas y encadenadas mediante scripts en la pestaña **Tests** que almacenan automáticamente los tokens (`adminToken`, `ciudadanoToken`) y los UUIDs generados (`categoriaId`, `incidenteId`, `evidenciaId`):

1. **1. Auth & Sesión**
   - `1.1 Login Administrador (200 OK)` — Obtiene y guarda `adminToken` y `adminId`.
   - `1.2 Login Ciudadano (200 OK)` — Obtiene y guarda `ciudadanoToken` y `ciudadanoId`.
   - `1.3 Consultar Perfil Propio Ciudadano (/usuarios/me)` — Verifica identidad y rol vigente.
2. **2. Incidentes & Transiciones de Estado (#116, #117)**
   - `2.1 Obtener Categorías y Guardar categoriaId (200 OK)` — Selecciona automáticamente una categoría válida.
   - `2.2 Crear Incidente como Ciudadano (201 Created)` — Crea un incidente en estado `"Nuevo"` y guarda `incidenteId`.
   - `2.3 Cambiar Estado - Transición Permitida Nuevo -> En revisión (200 OK)` — Ejecutado como `ADMIN`; actualiza el estado, registra historial y dispara notificación.
   - `2.4 Cambiar Estado - Transición Prohibida En revisión -> Resuelto (409 Conflict)` — Comprueba el rechazo `409` ante una transición inválida según la matriz #116.
   - `2.5 Consultar Historial del Incidente (200 OK)` — Verifica la trazabilidad de estados.
3. **3. Evidencias (#86)**
   - `3.1 Subir Evidencia Asociada al Incidente (201 Created)` — Sube fotografía `multipart/form-data` y guarda `evidenciaId`.
   - `3.2 Consultar Evidencias del Incidente (200 OK)` — Lista las evidencias del incidente.
   - `3.3 Consultar Metadata de Evidencia Individual (200 OK)` — Verifica metadata pública sin exponer `claveArchivo`.
   - `3.4 Recuperar Archivo Binario de Evidencia (200 OK)` — Descarga el stream binario verificando su `Content-Type`.
4. **4. Notificaciones (#113, #114)**
   - `4.1 Consultar Notificaciones Propias tras Cambio Relevante (200 OK)` — Comprueba como `CIUDADANO` que el cambio a `"En revisión"` generó la notificación persistida correspondiente a `incidenteId`.
5. **5. Gestión de Roles de Usuario (#122)**
   - `5.1 Cambiar Rol de Usuario a ADMIN como Administrador (200 OK)` — Promueve temporalmente a `usuarioObjetivoId`.
   - `5.2 Restaurar Rol de Usuario a CIUDADANO como Administrador (200 OK)` — Restaura el rol original del usuario demo.
   - `5.3 Rechazo de Auto-degradación de Administrador (403 Forbidden)` — Comprueba que el `ADMIN` autenticado no puede quitarse su propio rol (`adminId`).
6. **6. Casos Negativos de Autorización 401 y 403 (#100)**
   - `6.1 Rechazo 401 Sin Token Bearer (401 Unauthorized)`
   - `6.2 Rechazo 401 con Token Bearer Inválido (401 Unauthorized)`
   - `6.3 Rechazo 403 al Cambiar Estado de Incidente como Ciudadano (403 Forbidden)`
   - `6.4 Rechazo 403 al Cambiar Rol de Usuario como Ciudadano (403 Forbidden)`

---

### 2.4 Efectos sobre los Datos

- **Creación de registros**: Cada ejecución completa inserta un nuevo registro en `incidente`, `ubicacion`, `historial_estado` (2 entradas: creación y transición a `"En revisión"`), `evidencia` (junto con el objeto en Supabase Storage) y `notificacion`.
- **Modificación de roles**: El paso `5.1` cambia el rol del ciudadano demo 2 (`a1b2c3d4-0002-4000-8000-000000000002`) a `ADMIN` y el paso `5.2` lo devuelve inmediatamente a `CIUDADANO`, manteniendo el estado final consistente.
- **Seguridad**: Los archivos exportados en este directorio no contienen credenciales reales, JWT activos ni datos personales.