# Verificación integral de Android — 2 de diciembre de 2026

## Alcance y entorno

Trabajo exclusivamente en mobile, conservando la rama `fix/mobile-subida-imagenes`.
`git status --short` inicial estaba vacío. Se revisaron README, documentos existentes,
el workflow `../.github/workflows/android-ci.yml`, la matriz de transiciones y los
controladores, DTO y servicios pertinentes del backend en modo lectura. No se encontró
AGENTS.md aplicable ni instrucciones dentro de `.agents` o `.codex`.
No se hicieron commits, cambios de rama, push, merge ni PR.

URL efectiva de debug: `https://api-ojociudadano.inf.uct.cl/`, comprobada en
`app/build/generated/source/buildConfig/debug/cl/uct/ojociudadano/BuildConfig.java`.
Gradle resuelve `API_BASE_URL` en este orden: propiedad Gradle, entorno,
local.properties y valor predeterminado. Se revisaron las propiedades del proyecto,
las propiedades globales disponibles y las variables `API_BASE_URL`,
`ORG_GRADLE_PROJECT_API_BASE_URL`, `GRADLE_OPTS`, `JAVA_TOOL_OPTIONS` y `_JAVA_OPTIONS`:
no apareció otra sobrescritura activa.
local.properties ya contenía la URL solicitada y no se modificó ni publicó.
La cadena de URL también está presente en los DEX del APK construido.
SHA-256 del APK: `be212ac34c21390c1f2e8f02a320bbcc1e38703f8db3ff1458909feacad0a4eb`.
El APK utiliza TLS normal del host solicitado; no se desactivaron validaciones,
no se cambiaron certificados, dependencias ni timeouts.

La web publicada responde 200 en `https://ojociudadano.inf.uct.cl/`. Su HTML referencia
`/assets/index-m7P_3apJ.js`; ese JavaScript contiene `eN="https://ojociudadano.inf.uct.cl"`
y configura Axios con `baseURL: ${eN}/api/v1`. Se consultó realmente
`/api/v1/categorias` tanto por la entrada de la web como por la entrada de Android:
ambas devolvieron 401 JSON con `Se requiere un token Bearer valido`.
Esto verifica las rutas desplegadas y su autenticación. **No demuestra que compartan
la misma base de datos**: falta comparar, con una cuenta de prueba, el mismo perfil
y registros identificables por ambas entradas. No se infiere igualdad de entorno
por los dominios ni se utiliza la configuración de infraestructura local como prueba
del despliegue. No se hicieron peticiones a dev.censei.cl.

## Peticiones reales sin credenciales

Se utilizó curl con validación TLS, sin `-k`, con cabeceras y respuestas en `/tmp`:

| Petición al API solicitado | Respuesta real |
|---|---|
| GET `/api/v1/categorias`, sin token | 401; requiere Bearer |
| POST `/api/v1/auth/login`, correo ficticio `example.invalid` y contraseña ficticia | 401; credenciales inválidas |
| POST `/api/v1/auth/register`, nombre vacío, correo inválido y contraseña de un carácter | 400; validación de nombre, correo y longitud de contraseña |

No se registró ninguna cuenta ni se hicieron escrituras autenticadas. Se solicitaron
cuentas de prueba por un archivo local protegido, sin pedir credenciales en el chat.
No se buscaron credenciales en archivos ajenos ni se extrajeron sesiones de dispositivos.

## Fallos reproducidos y correcciones

1. **Consultas antiguas en Inicio y Detalle.** Cuatro regresiones fallaban antes de
   corregir: respuestas exitosas o errores de una lectura anterior podían reemplazar
   una consulta nueva. Detalle ahora cancela la lectura reemplazada; ambos ViewModels
   comprueban la cancelación antes de publicar éxitos o errores. Las pruebas incluyen
   repositorios que terminan una operación aunque se haya cancelado.
2. **Cambio de cuenta en Perfil y Contraseña.** Dos regresiones demostraron que un error
   tardío del perfil anterior podía ocultar el nuevo, y una confirmación de contraseña
   anterior podía publicarse en la nueva sesión. Se comprueban cancelación e identidad
   antes de publicar. Se conserva la limpieza de perfil, borradores y fotografías existente.
3. **Reenvíos automáticos de PATCH.** Una regresión HTTP devolvía 503 con `Retry-After: 0`
   y demostraba que el cliente repetía PATCH de perfil; la segunda respuesta 200 ocultaba
   la primera. La protección de cuerpo de un solo envío, antes limitada a contraseña y
   estado, se aplica ahora a todos los PATCH. La prueba recorre perfil, contraseña, rol,
   estado, asignación, prioridad y los dos marcados de notificaciones. Cada caso conserva
   el 503 y realiza una sola petición. No se añaden reintentos de escrituras inciertas.
4. **Avatar con confirmación incompleta.** Un HTTP 200 con `{}` podía propagarse como
   éxito por la deserialización permisiva de Gson, incluso con referencia nula. Ahora se
   valida referencia no vacía, MIME JPEG/PNG/WebP y tamaño positivo hasta 5 MiB, dentro de
   la traducción de errores API. Las regresiones cubren campos ausentes, nulos, vacíos,
   MIME incompatible y tamaño excesivo. Otra prueba comprueba que el error conserve la
   referencia anterior, su revisión, la vista previa y el archivo pendiente, sin anunciar
   éxito ni enviar una segunda petición.

No se sustituyeron los mecanismos existentes que ya cubrían multipart, compresión,
orientación EXIF, sesión cifrada, roles, filtros, paginación, CSV o recuperación de
fotografías. Se revisaron sus contratos y ejecutaron sus pruebas.

## Instrumentación y pruebas mantenidas

ADB detectó el AVD y un Moto g60; esta ejecución utiliza exclusivamente el emulador.
No se certifica el comportamiento del teléfono físico.
La suite inicial del emulador Motorola AVD Android 17 ejecutó 248 casos: 245 aprobados,
2 fallidos y 1 integración remota omitida por falta de credenciales. Los dos fallos
se aislaron antes de atribuirlos al producto:

- La prueba del indicador de notificación buscaba una semántica hija que la tarjeta
  clicable integra en su nodo padre. Se consulta el árbol sin fusionar y se exige además
  que el indicador tenga dimensiones visibles; no se elimina la aserción visual.
- La prueba de búsqueda administrativa intentaba seleccionar Estado sin desplegar antes
  el panel de filtros existente. Ahora abre el panel y desplaza cada selector hasta verlo.
- Una prueba unitaria de preparación de avatar esperaba E/S real usando un timeout de
  tiempo virtual de runTest; podía agotar 5 segundos virtuales antes de que terminara
  el trabajo. Se conserva el límite de 5 segundos y se espera con reloj real en
  Dispatchers.Default. No se amplió ningún timeout de producción.

Las dos suites aisladas, NotificationsScreenTest e IncidentBrowsingTest, terminan
con 22 casos aprobados y ningún fallo. Se revisaron también las capturas de listado
y perfil con fuente al 200 % y del diálogo de estado en tema oscuro, recuperadas del
emulador en `/tmp/ojoc-audit-design-review`.

## Resultado y límites por función

«Verificada» en una prueba local solo cubre el comportamiento probado; no certifica
el servicio desplegado. Las operaciones autenticadas reales siguen pendientes.

| Función | Resultado | Evidencia | Motivo / siguiente paso |
|---|---|---|---|
| URL efectiva Android y destino usado por la web | Verificada | BuildConfig generado, HTML/JS publicado y peticiones reales | Coincidencia de datos entre entradas aún pendiente |
| Login inválido y validación de registro | Verificada | 401 y 400 reales; dos intentos reales desde el emulador; unitarias e instrumentación | Registro exitoso y correo existente requieren cuenta de prueba |
| Login correcto, sesión persistente, reinicio, logout y roles | Pendiente en servidor | Pruebas locales de sesión, navegación, 401/403 y autenticación HTTP | Ejecutar con cuentas de prueba de ambos roles |
| Inicio y Detalle ante respuestas tardías | Corregida y verificada localmente | Cuatro regresiones de concurrencia | Falta recorrido autenticado desplegado |
| Perfil y contraseña tras cambio de cuenta | Corregida y verificada localmente | Dos regresiones con cambio real de SessionManager | Falta cambio de cuentas desplegadas |
| PATCH sin reenvío automático incierto | Corregida y verificada localmente | MockWebServer, 503 Retry-After: 0, ocho rutas, una petición por ruta | No demuestra un 503 del despliegue |
| Perfil: nombre, teléfono y contraseña | Pendiente en servidor | Validaciones, contratos HTTP y pruebas UI locales | Comprobar escrituras con cuenta exclusiva de prueba |
| Avatar: selección, preparación y confirmación | Corregida y verificada localmente | Pruebas de metadata incompleta, conservación de foto y multipart; compresión/EXIF en emulador | Subida y persistencia reales pendientes |
| HTTP 503 de avatar | Pendiente | Sin 503 real reproducido; contrato backend revisado | Capturar intento autenticado y revisar auth-usuarios/almacenamiento si ocurre |
| Incidentes sin fotos y con varias; fallo parcial e incertidumbre | Pendiente en servidor | Unitarias, integración HTTP local y UI | Crear reportes de prueba; conservar ID y consultar evidencias por ID confirmado |
| GPS, permiso denegado, ubicación manual y límites | Verificada localmente | Validaciones y UI/compresor en emulador; límites contrastados con backend | GPS y red de un dispositivo en terreno pendientes |
| Mis reportes, filtros, detalle, fotos, mapa e historial | Verificada localmente | Consultas por UUID de sesión, repositorios y UI | Comprobar datos reales compartidos con web |
| Notificaciones y navegación | Verificada localmente | Repositorio y UI; seguimiento de dos pruebas de instrumentación | Falta evento real y marcado autenticado |
| Administración: estados, prioridad, responsables y usuarios | Verificada localmente | Matriz de transiciones, pruebas HTTP/VM/UI y páginas posteriores | Ejecutar con cuenta ADMIN de prueba sin alterar usuarios reales |
| Estadísticas y CSV | Verificada localmente | Resumen del conjunto completo, escape/formulas y ContentResolver en emulador | La pantalla usa su consulta global sin filtros; no hereda los filtros de otra pantalla |
| Tema, texto ampliado, teclado, barras, carga/error/reintento | Verificada en casos instrumentados | Suite de UI y revisión de diseño en ambos temas | No representa validación de todas las combinaciones de dispositivos |

## Controles ejecutados

| Comando ejecutado desde mobile | Resultado |
|---|---|
| `./gradlew assembleDebug testDebugUnitTest` | Ejecución inicial correcta |
| `./gradlew lintDebug compileDebugAndroidTestKotlin` | Correcto |
| `./gradlew assembleDebug testDebugUnitTest lintDebug assembleDebugAndroidTest` | Correcto; 741 unitarias: 738 aprobadas, 3 integraciones remotas omitidas; Lint sin errores, 45 advertencias y 1 sugerencia |
| `ANDROID_SERIAL=emulator-5554 ./gradlew connectedDebugAndroidTest` | Suite inicial: 245 aprobadas, 2 fallidas, 1 omitida; fallos de pruebas aislados y corregidos |
| `ANDROID_SERIAL=emulator-5554 ./gradlew connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.class=cl.uct.ojociudadano.ui.notifications.NotificationsScreenTest,cl.uct.ojociudadano.ui.reports.IncidentBrowsingTest` | Ejecución aislada final: 22/22 aprobadas |
| `ANDROID_SERIAL=emulator-5554 ./gradlew assembleDebug testDebugUnitTest lintDebug connectedDebugAndroidTest` | **BUILD SUCCESSFUL**, 6 min 34 s; XML final: 248 instrumentadas, 247 aprobadas, 1 remota omitida, cero fallos; unitarias y Lint correctos |
| `adb -s emulator-5554 install -r app/build/outputs/apk/debug/app-debug.apk` | Success; APK final instalado |
| `git diff --check` | Correcto |

La salida de progreso de Gradle dice «Finished 249 tests»; el XML JUnit final contiene
248 casos efectivos, cero fallos y una omisión. Se informa la cuenta del XML, sin sumar
notificaciones de progreso como pruebas adicionales.

Logs en `/tmp/ojoc-audit-all-final.log`, `/tmp/ojoc-audit-instrumented-isolated-final.log`
y resultados originales en `/tmp/ojoc-audit-instrumented-baseline`. Los informes generados
se encuentran en `app/build/reports/tests/testDebugUnitTest`,
`app/build/reports/androidTests/connected/debug` y `app/build/reports/lint-results-debug.html`.
Las pruebas nuevas fallaron antes de sus correcciones; se conservan los logs
`/tmp/ojoc-audit-regression-before.log`, `/tmp/ojoc-audit-profile-before.log` y
`/tmp/ojoc-audit-avatar-before.log`.

No se considera una prueba con MockWebServer como confirmación del servidor desplegado.
### Recorrido real después de instalar

Se ejecutó `python3 /tmp/ojoc-audit-device-smoke.py` con ADB contra el emulador,
utilizando exclusivamente un correo `example.invalid` y una contraseña ficticia.
La primera apertura de debug presentó el permiso de red local de Android 17;
se concedió en el emulador para continuar. No se alteró la política de permisos del código.

- Primer login real: mensaje «El correo o la contraseña no son correctos.» visible.
- Segundo envío desde el mismo formulario después del error: mismo rechazo controlado,
  sin bloqueo del botón ni mensajes contradictorios.
- `adb -s emulator-5554 shell am force-stop cl.uct.ojociudadano` y nueva apertura mediante
  `adb -s emulator-5554 shell am start -n cl.uct.ojociudadano/.MainActivity`: login visible,
  sin sesión establecida a partir de credenciales rechazadas.

Log: `/tmp/ojoc-audit-device-smoke.log`; capturas y XML: `/tmp/ojoc-audit-device/attempt-1`,
`attempt-2` y `restart` (extensiones `.png` y `.xml`). Se inspeccionó la captura del error.
Los primeros intentos de automatización se detuvieron ante el diálogo inicial y por
una tecla Atrás que cerró la actividad al no estar visible el teclado; se corrigió
el script temporal y se completó el recorrido sin cambiar la app.

Este recorrido confirma conectividad y respuesta real del API desde Android para el
caso negativo de login. No verifica inicio de sesión correcto, persistencia de una
sesión autenticada ni subidas a almacenamiento. Tampoco demuestra igualdad de datos
con la entrada de la web. Esos puntos quedan pendientes de cuentas exclusivas de prueba.


