![Logo Ojo Ciudadano](https://raw.githubusercontent.com/diegoa18/OjoCiudadanoAndroid/main/logo.png)

# Ojo Ciudadano - Aplicación Android

Aplicación móvil del proyecto **Ojo Ciudadano**, desarrollada en **Android Studio** con **Kotlin**.


## Descripción

**Ojo Ciudadano** es una aplicación móvil orientada al reporte y seguimiento de incidencias ciudadanas.

Este repositorio contiene exclusivamente el desarrollo de la aplicación móvil para Android.

## Identidad autenticada en incidentes

`RemoteIncidentRepository` obtiene el UUID desde el `SessionManager` de #94 en
cada operación. El formulario no acepta un identificador de usuario y no lee
directamente la persistencia. `Sprint1ApiDefaults.USER_ID` fue eliminado en #96.

Contratos comprobados en `web/backend/apps/incidentes/src`:

- «Mis reportes» usa `GET /api/v1/incidentes?usuarioReportaId=<UUID de sesión>`.
  Inicio conserva la consulta general sin filtro.
- `POST /api/v1/incidentes` exige `usuarioReportaId` en el cuerpo
  (`CreateIncidenteDto`, validación UUID). `IncidentesService` lo utiliza para el
  incidente y su historial. Actualmente el backend no lo deriva del JWT.
- El JWT lo incorpora el interceptor existente de #95. La etiqueta local
  `TokenSnapshot` comprueba que la petición siga perteneciendo a la misma sesión;
  no se serializa ni cambia el contrato HTTP.

Una sesión ausente, en restauración, expirada o sin UUID válido impide enviar
solicitudes de incidentes. Las respuestas de sesiones anteriores se descartan.
Los errores se muestran mediante los estados existentes y los HTTP 401 siguen
utilizando la invalidación y navegación de #94/#95. La creación usa las coordenadas del GPS y solicita dirección de referencia,
comuna, región y sector, campos obligatorios del contrato API.

Pruebas locales (sin servidor de producción), desde `mobile/`:

```sh
bash ./gradlew :app:testDebugUnitTest :app:assembleDebug :app:compileDebugAndroidTestKotlin :app:lintDebug
```

Las integraciones remotas son optativas mediante `RUN_API_INTEGRATION_TESTS` y
credenciales proporcionadas por el entorno; la prueba que crea incidentes exige
además `RUN_WRITE_INTEGRATION_TESTS=true`.

## Roles de la sesión autenticada (#97)

`RemoteAuthRepository` utiliza `usuario.roles` de la respuesta real de
`POST /api/v1/auth/login`. `LoginMapper` copia esos valores a la sesión;
`AuthenticatedSession.roleState` centraliza su interpretación mediante
`UserRole` y `SessionRoles`. El backend admite varios roles por usuario:

- `CIUDADANO` y `ADMIN` se representan en `SessionRoles.Known.values`.
- Un valor desconocido, incluso mezclado con valores conocidos, produce
  `SessionRoles.Unknown`; se conservan los valores originales sin asignar roles.
- Una respuesta sin roles, con `null` o con una lista vacía produce
  `SessionRoles.Missing`. La identidad puede seguir autenticada, pero no tiene
  un rol conocido. Nunca se asigna Ciudadano por defecto.

Los futuros ViewModels pueden observar `SessionManager.state` y consultar
`state.session.roleState` cuando el estado sea `SessionState.Authenticated`.
No es necesario depender de pantallas ni leer el almacenamiento directamente.

Se conserva el almacenamiento cifrado AES-GCM con Android Keystore y el esquema
v1 existente: persiste la lista original y deriva el modelo tipado al leerla.
Las sesiones v1 sin el campo `roles` se recuperan como `Missing`; los datos
malformados se descartan. Cambiar de cuenta reemplaza la sesión completa y
cerrarla elimina también sus roles. La restauración es local: no actualiza los
roles con `/usuarios/me`, aunque ese endpoint ya existe en el backend (#118).
Los cambios posteriores de rol en el servidor se reflejan al volver a iniciar
sesión. La autorización sigue siendo responsabilidad del backend.

La #97 se apoya en #94, #95 y #96, ya integradas. No añade navegación por roles
ni pantallas administrativas y no interpreta los roles decodificando el JWT.

Pruebas de roles sin servicios remotos:

```sh
./gradlew :app:testDebugUnitTest :app:assembleDebug
./gradlew :app:connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.class=cl.uct.ojociudadano.data.session.EncryptedSharedPreferencesSessionStorageTest
```

## Navegación inicial por rol (#98)

`resolveInitialDestination` traduce el estado real de `SessionManager` a un
destino inicial. `SessionStartupGate` aplica la misma decisión al completar el
login y al restaurar la sesión cifrada:

- `Restoring`: indicador de carga, sin montar destinos funcionales.
- Sin sesión: `login`.
- Únicamente `CIUDADANO`: `home`, reutilizando el flujo existente.
- Únicamente `ADMIN`: `admin`, pantalla provisional con cierre de sesión.
- Roles ausentes, desconocidos, mezclados, ambiguos o sesión inconsistente:
  `role_unavailable`, con explicación y cierre de sesión.

El modelo de #97 admite conjuntos de roles, pero el proyecto no define una
prioridad cuando aparecen Ciudadano y Administrador juntos. Por ello no se
elige ninguno automáticamente. Los duplicados del mismo rol se interpretan
como un único rol, conforme al conjunto que expone #97.

La decisión no depende del correo ni de identificadores específicos. Los
composables no leen ni escriben almacenamiento: el logout sigue delegándose al
`SessionManager` existente. Cambiar la sesión o el destino inicial elimina el
controlador y el back stack anteriores; recomponer la misma sesión conserva
la navegación actual. Login, carga, Administrador y el estado no disponible
no muestran la barra de navegación del flujo Ciudadano.

No se modifican autenticación, JWT ni persistencia. Las restricciones
detalladas de pantallas y acciones corresponden a #99; completar los flujos
Ciudadano y Administrador corresponde a #101 y #102. La pantalla provisional
no ofrece gestión de incidentes ni representa un panel administrativo completo.

Validación local:

```sh
./gradlew :app:testDebugUnitTest
./gradlew :app:assembleDebug
./gradlew :app:connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.class=cl.uct.ojociudadano.ui.startup.RoleNavigationTest,cl.uct.ojociudadano.ui.startup.SessionStartupGateTest
```


## Flujo Ciudadano (#101)

La auditoría, cambios, criterios de aceptación, pruebas y riesgos pendientes se
encuentran en [docs/issue-101-citizen-flow.md](docs/issue-101-citizen-flow.md).
El formulario conserva GPS y evidencias existentes, solicita las referencias
reales del lugar y permite consultar el reporte creado. La lista permite
actualizar y alternar consultas generales y propias mediante el repositorio.

## Búsqueda y carga continua de incidentes (#298)

`GET /api/v1/incidentes` devuelve un arreglo completo ordenado por fecha de creación descendente.
El contrato admite `usuarioReportaId`, `estadoId`, `categoriaId`, `comuna` y `ciudad`,
y carece de búsqueda por texto, parámetros de paginación y metadatos de páginas.
Android conserva las consultas autorizadas de «Mis incidentes», «Todos los incidentes» y Administrador.
El listado de Administrador sigue enviando los filtros de estado, categoría y comuna al servidor.

Cada listado busca por título, descripción o sector sobre toda la respuesta recibida para la consulta activa.
La búsqueda ignora mayúsculas y tildes, aplica una espera de 300 ms al escribir y combina los filtros locales
de categoría y fecha de Ciudadano. «Limpiar» vuelve a aplicar los filtros desde el primer bloque sin espera.

La app elimina IDs repetidos y calcula `totalPages` sobre los resultados coincidentes, en bloques de 20 filas.
Al llegar a `page == totalPages` termina la carga continua. Un error al preparar un bloque permite reintentar
esa misma página. Pull-to-Refresh solicita otra vez el arreglo completo y vuelve al primer bloque del texto y
los filtros activos. La carga continua reduce las filas expuestas a la interfaz. La transferencia inicial y
la memoria siguen dependiendo del tamaño de la respuesta del servidor.

## Selección manual de ubicación (#299)

El formulario de creación de incidentes incorpora un selector modal sobre
OSMDroid, la misma biblioteca cartográfica del mapa de incidentes:

- La cámara parte de la coordenada válida que ya tiene el formulario (GPS o una
  selección manual anterior). Si no hay una disponible, usa el centro de
  referencia de La Araucanía (`-38.7359, -72.5904`).
- Un toque sobre el mapa mueve la cámara y coloca la mira en ese punto. También
  se puede arrastrar el mapa para desplazar la mira central.
- Al confirmar se valida que la latitud esté en `[-90, 90]` y la longitud en
  `[-180, 180]`; solo entonces las coordenadas se transfieren al formulario y se
  usan al crear el reporte.
- Cancelar o volver atrás cierra el selector sin modificar la ubicación previa.
- Una respuesta tardía del GPS no reemplaza una coordenada confirmada
  manualmente. La tarjeta de ubicación distingue «Obtenida por GPS» de
  «Seleccionada en el mapa».

## Alternancia entre GPS y mapa (#300)

La sección de ubicación del formulario ofrece un control segmentado con dos
acciones explícitas:

- «Usar mi GPS actual» solicita la ubicación del dispositivo. Si el permiso de
  ubicación no está concedido, primero muestra la solicitud del sistema.
- «Elegir en el mapa» abre el selector manual de #299.

La opción seleccionada y la tarjeta de ubicación indican el origen de las
coordenadas vigentes. Una coordenada manual se conserva aunque falle una
consulta posterior del GPS o llegue una lectura tardía; solo una lectura GPS
exitosa solicitada explícitamente la reemplaza. Con el permiso de ubicación
denegado, el usuario puede completar el reporte eligiendo el punto en el mapa.

Validación local:

```sh
./gradlew :app:testDebugUnitTest :app:assembleDebug :app:compileDebugAndroidTestKotlin
./gradlew :app:connectedDebugAndroidTest \
  -Pandroid.testInstrumentationRunnerArguments.class=cl.uct.ojociudadano.ui.report.CreateReportLocationPickerTest
```

## Centrar el mapa en la ubicación actual (#303)

El mapa principal incorpora un botón flotante «Mi ubicación». Al pulsarlo se
reutiliza el flujo de permisos de ubicación existente:

- Con permisos concedidos y GPS disponible, se solicita una única lectura, se
  dibuja la posición del usuario y la cámara se desplaza suavemente hacia ella
  con un nivel de acercamiento cercano.
- Si el usuario deniega el permiso, el GPS está desactivado o la lectura falla,
  se muestra un `Snackbar` con un mensaje controlado sin cerrar el mapa.
- Mientras la lectura está en curso, el botón muestra un indicador y no inicia
  solicitudes adicionales.
- No se realiza rastreo continuo de la posición ni se consultan nuevamente los
  incidentes.

Validación local:

```sh
./gradlew :app:testDebugUnitTest :app:assembleDebug :app:compileDebugAndroidTestKotlin :app:lintDebug
./gradlew :app:connectedDebugAndroidTest \
  -Pandroid.testInstrumentationRunnerArguments.class=cl.uct.ojociudadano.ui.map.MapScreenTest,cl.uct.ojociudadano.ui.map.MapCenterLocationFabTest,cl.uct.ojociudadano.ui.map.IncidentMarkerSyncTest
```

## Marcadores personalizados del mapa (#304)

El mapa de incidentes reemplaza los pines genéricos de OSMDroid por marcadores
que combinan el estado y la prioridad reales del reporte:

- El color del pin identifica el estado (`Nuevo`, `En revisión`, `En atención`,
  `Resuelto` o `Cerrado`) con el mismo par claro/oscuro de los badges: relleno
  del tono contenedor y borde, glifo y numeral del tono de contenido. Un estado
  ausente o desconocido usa el tono neutro.
- El número central identifica la prioridad (`1` mínima … `5` crítica). Los
  incidentes sin prioridad registrada muestran un guion.
- El chip «Leyenda» abre una referencia compacta con ambos grupos. La leyenda
  comparte la fila superior con el acceso a filtros y puede cerrarse sin alterar
  el mapa ni las consultas.
- El marcador seleccionado se renderiza más grande, con contorno azul
  institucional, se dibuja por encima del resto y acompaña el resumen abierto.
- Los íconos se generan una sola vez por combinación de estado, prioridad y
  selección y se reutilizan desde un caché en memoria. La caché solo se recrea
  si cambia la densidad de pantalla.

La interpretación de los nombres del catálogo ignora mayúsculas, espacios y
tildes, pero no modifica los estados ni las prioridades definidos por el
backend. Los colores se derivan de los tonos ya auditados por
`DesignContrastTest`.

Validación local:

```sh
./gradlew :app:testDebugUnitTest :app:assembleDebug :app:compileDebugAndroidTestKotlin :app:lintDebug
./gradlew :app:connectedDebugAndroidTest \
  -Pandroid.testInstrumentationRunnerArguments.class=cl.uct.ojociudadano.ui.map.IncidentMarkerIconCacheTest,cl.uct.ojociudadano.ui.map.IncidentMarkerSyncTest,cl.uct.ojociudadano.ui.map.MapLegendTest,cl.uct.ojociudadano.ui.map.MapScreenTest,cl.uct.ojociudadano.ui.map.MapCenterLocationFabTest
```

## Abrir el mapa desde el detalle del incidente (#306)

La sección «Ubicación» del detalle de incidente, tanto en el flujo Ciudadano
como en el Administrador, incorpora la acción «Ver en el mapa»:

- La acción solo se muestra cuando el incidente tiene un identificador y
  coordenadas geográficas válidas.
- Al pulsarla se abre el mapa principal con la cámara centrada en el incidente,
  un nivel de acercamiento cercano y su marcador seleccionado automáticamente.
- La ruta del mapa recibe opcionalmente el identificador del incidente; abrir el
  mapa desde la navegación habitual mantiene el comportamiento anterior.
- Volver desde el mapa regresa al detalle del incidente que originó la acción.

Validación local:

```sh
./gradlew :app:testDebugUnitTest :app:assembleDebug :app:compileDebugAndroidTestKotlin :app:lintDebug
./gradlew :app:connectedDebugAndroidTest \
  -Pandroid.testInstrumentationRunnerArguments.class=cl.uct.ojociudadano.ui.reports.IncidentDetailMapActionTest,cl.uct.ojociudadano.ui.admin.AdminIncidentDetailScreenTest,cl.uct.ojociudadano.ui.map.MapScreenTest
```
