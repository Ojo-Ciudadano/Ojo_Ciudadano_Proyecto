# Diseño y usabilidad de mobile

Se conserva la rama `fix/mobile-autenticacion-panel-admin` y los cambios locales de los
trabajos anteriores. No hay AGENTS.md aplicable en la jerarquía ni en mobile. Se revisaron
README, el workflow Android de CI y la matriz de transiciones del repositorio principal.
Los cambios de esta etapa se limitan a mobile; no se modifica autenticación, permisos,
backend, dependencias, URL base, certificados ni configuración de entornos.

## Estados y consultas

La matriz canónica permanece intacta: Nuevo → En revisión → En atención → Resuelto →
Cerrado, con reapertura de Resuelto a En atención. Solo los destinos que permite esa
matriz se pueden enviar en un cambio de estado.

Las agrupaciones de consulta ahora son:

| Consulta | Incidentes incluidos |
|---|---|
| Todos | Toda la respuesta, incluidos estados ausentes o desconocidos |
| Abiertos | Nuevo, En revisión y En atención |
| Finalizados | Resuelto y Cerrado; se explica que Resuelto puede reabrirse |

Estas agrupaciones nunca se envían como estados. Los estados individuales siguen en el
desplegable secundario «Estado», junto a categoría y comuna, bajo un acceso a filtros
que evita mostrar todos los controles al mismo tiempo. Los filtros activos combinan
sus condiciones con la agrupación, conservando la consulta actual. No se fijan UUID de
estados ni se inventa un catálogo del servidor. Con texto ampliado o ancho reducido,
las tres agrupaciones usan un desplegable de ancho completo en lugar de segmentos.

Los valores ausentes o desconocidos se representan como «Estado no disponible», con
estilo neutro, y quedan fuera de Abiertos y Finalizados. La etiqueta compartida tiene
un icono, texto y los pares semánticos de colores existentes en ambos temas. La usan
listados, detalles, historial y reportes. El mapa también utiliza el nuevo texto neutro.

Los contadores de inicio mantienen exactamente su cálculo anterior. Se corrigen los
nombres para expresarlo: «Por revisar» incluye Nuevo y En revisión; «Finalizados» incluye
Resuelto y Cerrado. Un texto junto a los contadores aclara ambos conjuntos. No se
convierten agrupaciones en estados ni se modifica la prioridad o las transiciones.

## Cambio de estado administrativo

El detalle muestra una sección de estado actual con explicación breve y una sola acción
«Cambiar estado». El diálogo Material 3 permite elegir únicamente destinos autorizados,
con explicación por destino, observación obligatoria y vista previa «Actual → Nuevo».
Permite cambiar entre destinos válidos sin borrar una observación ya escrita. La
confirmación y la edición se bloquean durante el envío; las pruebas verifican que las
pulsaciones repetidas no generan PATCH adicionales.

Un cambio confirmado actualiza estado e historial. Se mantiene la separación anterior
entre éxito de escritura y fallo al recargar el detalle: el reintento de sincronización
solo consulta. Si backend responde 409 por un estado desactualizado, se bloquea otro
envío hasta recargar el estado; «Recargar estado» hace las consultas y no repite el PATCH.
Cuando no hay destinos disponibles se explica la situación. Prioridad, responsable e
historial siguen en secciones secundarias con sus acciones y formularios existentes.

## Inicio, detalle ciudadano y estadísticas

La separación excesiva del inicio procedía de una columna de carga con padding que se
componía incluso en Success. Se evita ese bloque y se agrupan el título de reportes
recientes y sus tarjetas con menor separación. El estado se muestra antes del contenido
largo de las tarjetas ciudadanas, con descripción resumida y miniaturas de 96 dp. Título,
ubicación y fecha se conservan; los contenidos siguen desplazándose dentro del espacio
que deja la navegación inferior. Inicio conserva Nuevo reporte, consulta propia y mapa.
El detalle ciudadano incorpora una explicación cotidiana del estado y muestra el
historial ya incluido en el detalle, sin controles administrativos.

Estadísticas conserva el conjunto completo sin filtros y el CSV existente. El resumen
superior presenta total, abiertos y finalizados, con sus definiciones; el total también
incluye estados no disponibles. Las distribuciones por estado, categoría y comuna tienen
barras horizontales, nombres, cantidades y porcentajes textuales. Los estados comparten
los colores semánticos de sus etiquetas. Las filas incluyen descripciones de accesibilidad.
Se agrupan los estados desconocidos bajo el texto neutro sin cambiar el total; el CSV
utiliza el mismo resumen mostrado. No se presentan errores como ceros y no se dibujan
barras para una consulta vacía. Se mantienen actualización y reintento.

## Perfil y adaptación

La cabecera agrupa avatar o iniciales, nombre, correo y rol. Se separan datos personales,
seguridad, preferencias y sesión, con una única acción de edición de nombre/teléfono,
contraseña y opciones de tema existentes. Correo y rol son de solo lectura. Se elimina
el botón duplicado de editar y se diferencia visualmente el cierre de sesión.

La cabecera no mostraba el avatar que ya proporcionaba el perfil. Para hacerlo se consume
el GET autenticado **ya existente** `/api/v1/usuarios/me/avatar`, documentado en
`docs/API_PERFIL_USUARIO.md` del repositorio principal. No se modifica el endpoint ni su
contrato. Se reutilizan ApiService, ProfileRepository, sesión y cliente HTTP, con límite
de 5 MB y caché por sesión. Una identidad distinta se rechaza antes de la petición;
un fallo muestra las iniciales y permite reintentar la imagen, sin exponer el token ni
solicitar directamente una URL externa. La operación de subida existente se conserva;
esta etapa no añade otro editor o flujo de subida.

Los encabezados se miden según el texto y el espacio de sus acciones para admitir texto
ampliado. La barra inferior reserva más altura con fuentes grandes y muestra el texto
del destino seleccionado, conservando las descripciones accesibles de todos los iconos.
Las pantallas y los diálogos mantienen desplazamiento, áreas táctiles y navegación atrás.

## Verificación y límites

Se añaden pruebas para la correspondencia entre agrupaciones y estados canónicos,
valores desconocidos, conflicto 409 con recarga sin repetir escritura y cambio de destino
conservando la observación. Continúan las regresiones de observación vacía, solicitudes
duplicadas, asignación, prioridad, historial y perfil. MockWebServer verifica la ruta
autenticada del avatar y el rechazo de identidad distinta.

Se generaron y **se inspeccionaron** capturas de inicio, listado, detalle administrativo,
diálogo de estado, estadísticas y perfil de ambos roles en claro y oscuro, usando datos
locales de prueba. También se inspeccionaron listado, detalle y perfil con texto al 200 %.
La revisión encontró y corrigió el corte de «Finalizados» en los segmentos y de etiquetas
de navegación con fuentes grandes. Las pruebas compactas existentes usan 320 dp.

Limitación pendiente: se verificaron foco, escritura de la observación y controles del
diálogo, pero no se validó visualmente el teclado virtual completo. El emulador Android
17 disponible mantiene una barra accesoria de teclado físico; no se afirma una revisión
visual con teclado virtual desplegado. No se validó contra backend desplegado ni con
credenciales reales. Las capturas y fixtures no representan datos de producción.

Resultados finales:

- `./gradlew assembleDebug testDebugUnitTest`: correcto; 719 pruebas unitarias,
  716 aprobadas y 3 integraciones remotas omitidas, sin fallos.
- `./gradlew lintDebug`: correcto, sin errores; 45 advertencias y 1 sugerencia.
- Suite principal de UI: 55 pruebas aprobadas en Motorola AVD Android 17, incluidos
  administración, perfil, navegación por roles y capturas de revisión.
- Suite adicional de galería y revisión con imágenes locales: 19 pruebas aprobadas,
  incluida la recuperación de una miniatura fallida con texto al 200 %.
- Se inspeccionaron también las capturas con miniaturas y avatar cargados. Las miniaturas
  mantienen 96 dp con texto normal y crecen con fuentes grandes para conservar el reintento.
- `git diff --check`: correcto. Solo se modificaron fuentes y documentación bajo mobile.
  Rama conservada, sin commits, push, merge ni PR.
