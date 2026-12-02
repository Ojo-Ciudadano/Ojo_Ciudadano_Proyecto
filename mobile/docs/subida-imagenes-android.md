# Subida de avatar y evidencias en Android

Revisión del 2 de diciembre de 2026, rama `fix/mobile-subida-imagenes`, creada desde
`integration` actualizado (`dbd02ff`). El directorio estaba limpio al comenzar.
Se revisaron README, documentación de autenticación/diseño y contratos de perfil;
no hay AGENTS.md aplicable. Los cambios se limitan a mobile. No se modificaron
local.properties, backend, configuración TLS, timeouts ni dependencias.

## Contratos y entorno comprobados

La configuración efectiva generada en
`app/build/generated/source/buildConfig/debug/cl/uct/ojociudadano/BuildConfig.java`
contiene `https://ojociudadano.dev.censei.cl/`. Gradle resuelve primero propiedad
`-PAPI_BASE_URL`, después variable de entorno y finalmente local.properties.
Retrofit conserva rutas con el prefijo `api/v1/` y el interceptor adjunta Bearer
JWT con comprobación local de identidad/generación de sesión.

| Operación | Petición | Parte multipart | Límite y respuesta |
|---|---|---|---|
| Avatar | POST `/api/v1/usuarios/me/avatar` | `avatar`, nombre con extensión correspondiente al MIME | JPEG/PNG/WebP, 5 MiB, HTTP 200 con `avatar`, `tipoMime`, `tamanoArchivo` |
| Evidencia | POST `/api/v1/incidentes/:id/evidencias` | `archivo`, nombre con extensión correspondiente al MIME | JPEG/PNG/WebP, 10 MiB funcionales, 12 MiB de transporte, HTTP 201 con metadata e ID |
| Consulta de perfil | GET `/api/v1/usuarios/me` | — | Perfil con referencia relativa del avatar |
| Consulta de evidencias | GET `/api/v1/incidentes/:id/evidencias` | — | Array con ID, incidenteId, MIME, tamaño, fecha y URL de descarga |

Fuentes contrastadas: controladores de usuarios y evidencias, servicios
`UsuariosService` y `EvidenciasService`, DTO de avatar y evidencia, proxy del
Gateway, ApiService y las dos factorías multipart de Android.

El Photo Picker proporciona permiso temporal de lectura; Android copia la URI a
caché privada mientras lo conserva. Cámara usa FileProvider. Los streams de
importación se cierran con `use`; la copia limita bytes reales además del tamaño
declarado. El compresor existente trabaja en IO, muestrea dimensiones, corrige EXIF,
reduce resolución y recomprime. Los archivos optimizados de evidencias se eliminan
en `finally`; los originales pendientes pertenecen al formulario.

El timeout especial existente se aplica solo a POST de evidencias. No se ampliaron
los tiempos de avatar ni de evidencias: no hay medición que justifique hacerlo.

## Avatar: defectos demostrados del cliente y corrección

Antes, galería y cámara de perfil rechazaban el original al superar 5 MiB, sin
usar el compresor disponible para evidencias. Esto impedía subir un original que
podía optimizarse dentro del contrato. Ahora se admite un original de hasta
20 MiB y se prepara con el compresor existente, configurado para entregar como
máximo 5 MiB, antes de validar y presentar la vista previa. El límite del servidor
no cambia. La regresión usa un original real superior a 5 MiB en ambos dispositivos.

Además, la referencia del avatar es estable y la revisión local volvía a cero al
recrear el ViewModel. Una clave de caché anterior podía volver a mostrar la foto
vieja. La imagen del perfil desactiva caché de memoria/disco de Coil y mantiene
la revisión al guardar/reintentar, la descarga autenticada y las iniciales ante
fallo de visualización. La respuesta confirmada de subida actualiza la referencia
sin condicionar su éxito a una segunda consulta de perfil. Las pruebas verifican
adopción de la ruta devuelta, consulta posterior y fallo independiente de recarga.

## Evidencias: errores y recuperación

Un IOException al preparar/comprimir el archivo local se clasificaba como resultado
incierto aunque aún no existiera una petición HTTP. Ahora se convierte en un error
local de preparación: las pruebas comprueban que no se llamó al API y que el
original permanece disponible.

La recuperación anterior podía reenviar una fotografía incierta tras confirmar un
diálogo, sin consultar antes el servidor. Ahora cualquier recuperación consulta
primero las evidencias del incidente existente y bloquea pulsaciones simultáneas.
Solo reenvía fotografías con rechazo confirmado o fallo local previo al envío.

Si una respuesta de subida llegó con ID pero falló la interpretación de su metadata,
se conserva ese ID y se reconcilia únicamente con la misma evidencia del mismo
incidente. Una prueba HTTP devuelve 201 con metadata incompleta y luego un listado
válido: la recuperación hace GET, sin otro POST de imagen ni de incidente.

Ante timeout, desconexión, HTTP 408 o error 5xx sin ID confirmado, el resultado
permanece incierto. La interfaz muestra «Sin confirmar» y ofrece consultar, sin
un botón para forzar un reenvío. No se infiere éxito por cantidad, nombre, tamaño,
fecha ni aumento del listado. Los casos mixtos reintentan solo los rechazos y
conservan los archivos inciertos. La creación del incidente no se repite.

Los cuerpos de creación de reporte, avatar y evidencias se marcan de un solo uso
para evitar reenvíos automáticos de OkHttp al perder una respuesta. En debug,
`ImageUpload` registra método, ruta sin query, código HTTP o clase del fallo de
transporte y duración. No registra tokens, cabeceras, contraseñas, imágenes ni
mensajes arbitrarios del servidor. Los fallos de preparación suceden antes de
este interceptor; el ViewModel distingue su clase de los errores HTTP.

## Validación y límites

- `./gradlew assembleDebug testDebugUnitTest`: correcto, 732 pruebas, 729 aprobadas,
  3 integraciones remotas omitidas, sin fallos.
- Pruebas con MockWebServer y dobles: avatar y consulta posterior; creación sin
  fotos y con varias; fallo parcial; conservación de ID; pérdida de respuesta;
  bloqueo de reenvío automático; reconciliación por ID; consulta fallida;
  pulsaciones simultáneas; recuperación mixta; éxito HTTP con metadata incompleta.
- Regresión de perfil: preparación de original de 6 MiB antes de validación,
  adopción de referencia confirmada, una sola subida ante doble pulsación y
  limpieza de temporales.
- Pruebas instrumentadas: compresión real, EXIF, avatar de más de 5 MiB,
  selección/cámara/cancelación, confirmación de avatar y recuperación de evidencias.
  En el Motorola AVD Android 17 pasan las 18 pruebas. En la primera ejecución
  del Moto g60 Android 12 pasaron 17/18; falló la suposición de Atrás/teclado.
  Tras ajustar esa prueba, la segunda ejecución del teléfono terminó con 7/18
  aprobadas y 11 fallos de infraestructura/UI («No compose hierarchies found»).
  No se atribuyen estos fallos al código de subida sin una reproducción aislada.
  Queda pendiente repetir la suite completa con el teléfono disponible para UI.
- Se corrigió un método `uploadAvatar` duplicado preexistente en el doble de
  ProfileEditingTest que impedía compilar instrumentación. La prueba de Atrás se
  ajustó para cerrar primero el teclado: en Android 12 un primer Atrás cerraba
  el teclado, no el diálogo. No se modificó el editor de datos personales.

No se obtuvo una sesión autenticada de prueba contra dev. El teléfono estaba
inicialmente bloqueado y, al abrir la aplicación, mostró login. No se extrajeron
credenciales ni tokens del dispositivo. Por tanto no se reprodujeron las dos
subidas originales contra el servidor ni se capturaron sus códigos HTTP reales.
No se afirma que los defectos locales encontrados sean su causa única.

Sí se verificaron ambas rutas remotas sin autenticación: responden HTTP 401.
La consulta pública usó una excepción TLS solo en curl para diagnosticar el
certificado autofirmado; no transmitió credenciales ni imágenes y no modificó
la seguridad de Android. Esto comprueba accesibilidad de rutas, no funcionamiento
de los buckets ni una subida autenticada.

Pendiente: con una cuenta de prueba en dev, cambiar avatar y consultar perfil y
foto; crear reportes identificables de prueba con una y varias imágenes; capturar
`ImageUpload` en Logcat y el código HTTP de cada POST; comprobar sus GET posteriores.
Si devuelve 502/503, revisar en el servicio correspondiente la configuración del
bucket privado, permisos, credenciales de almacenamiento y logs de ese intento.
Los servicios del repositorio convierten fallos de almacenamiento en esos códigos,
pero no hay evidencia de que hayan ocurrido en esta reproducción.

Para recuperar automáticamente una respuesta totalmente perdida sin riesgo de
duplicación, backend necesita un identificador de intento/idempotencia persistido,
validado por incidente y retornado en subida y consulta. El contrato actual no lo
ofrece. Android conserva la incertidumbre y no simula esa garantía.
