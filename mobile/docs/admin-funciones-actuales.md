# Funciones administrativas viables con el contrato actual

Trabajo limitado a mobile, en `fix/mobile-autenticacion-panel-admin`, conservando los
cambios locales del trabajo anterior. No se modificó autenticación, backend, entornos,
certificados, dependencias ni otras ramas. No hay AGENTS.md aplicable en la jerarquía del
proyecto ni dentro de mobile. Se revisaron README, el workflow Android de CI y
`docs/MATRIZ_TRANSICIONES_INCIDENTES.md` del repositorio principal.

## Revisión de contratos y funciones conservadas

| Caso de uso | Contrato existente | Resultado en Android |
|---|---|---|
| Consulta y filtros | GET incidentes con estadoId, categoriaId, comuna y usuarioReportaId; también ciudad en backend | Se conservan filtros existentes, búsqueda y carga continua local |
| Detalle y antecedentes | GET incidentes/:id | Se conserva detalle, ubicación y fechas; revisión manual sin marca persistente |
| Fotografías | evidencias incluidas en detalle y GET evidencias/:id/archivo autenticado | Se incorpora al detalle administrativo la galería ya utilizada por Ciudadano |
| Historial | GET incidentes/:id/historial | Se conserva y se recarga después de asignar/reasignar |
| Cambio de estado | PATCH incidentes/:id/estado con estado y observacion | Se conserva validación, transiciones y distinción entre PATCH confirmado y recarga fallida |
| Prioridad | PATCH incidentes/:id/prioridad, nivelPrioridad 1–5 | Se conserva; prioridad inicial continúa exclusivamente en backend |
| Asignación | PATCH incidentes/:id/asignacion, usuarioAsignadoId | Se conserva escritura y se completa paginación del selector |
| Responsables disponibles | GET usuarios?rol=ADMIN&page=&limit=, meta.page/totalPages/total; límite máximo 100 | Carga adicional bajo demanda, IDs únicos, error y reintento de la misma página |
| Estadísticas | GET incidentes devuelve el arreglo completo, sin paginación remota | Se conserva total y distribución por estado, categoría y comuna; se añade CSV local del mismo resumen |
| Usuarios y roles | GET usuarios paginado y PATCH usuarios/:id/rol | Se conserva la gestión ya implementada |

Los contratos se revisaron en los controladores/DTO de incidentes y auth-usuarios,
`IncidentesService.findAll/findOne/asignarResponsable`, el mapper de incidentes y
`ListarUsuariosDto`. Se reutilizan ApiService, IncidentRepository, cliente autenticado,
RoleAccessPolicy y las rutas protegidas existentes. No se añaden endpoints.

## Carencias completadas

El listado resumido **no incluye asignacionActiva**. El detalle ampliado la incluye como
objeto o null, junto a historial y evidencias. La supervisión se realiza entrando al
detalle; no se consulta el detalle de cada fila para construir un panel global.
Solo se muestra ausencia de responsable después de una consulta de detalle exitosa.
Durante carga o fallo de sincronización se muestra la condición correspondiente.
Si no se pudo resolver el nombre desde el catálogo, se conserva el UUID confirmado.
Se muestran responsable activo, fecha de asignación y ejecutor; el historial conserva
las observaciones de asignación/reasignación que proporciona backend.

El selector antes detenía el acceso en los primeros 100 administradores. Ahora ofrece
«Cargar más administradores» según meta.totalPages, conservando los usuarios cargados y
la selección si falla otra página. Las páginas se deduplican por ID y no se solicitan
dos veces durante el envío. Una selección ajena al catálogo cargado no se confirma.
Después del PATCH exitoso se invalida una consulta de historial anterior y se recarga
solo ese historial. Un fallo allí deja visible la asignación confirmada y permite
reintentar la lectura sin repetir el PATCH. «Actualizar detalle» vuelve a consultar el
incidente, historial y catálogo bajo demanda; las lecturas sustituidas no publican
resultados ni errores tardíos.

Gestión de incidentes añade el seguimiento local sobre **toda la respuesta de la consulta**,
antes de la paginación de presentación. Se combina con búsqueda, categoría, estado y
comuna, sin consultas por fila. Los grupos se explican en pantalla:

- Abiertos: Nuevo, En revisión, En atención.
- Resueltos: Resuelto, que puede reabrirse o cerrarse según la matriz existente.
- Cerrados: Cerrado, estado terminal.
- Sin clasificar: estado desconocido o ausente; nunca se supone abierto.

Las tarjetas mantienen estado, prioridad y acceso al detalle, e identifican explícitamente
la fecha de creación. No se calcula antigüedad desde el último cambio, porcentajes,
plazos ni SLA. El área de filtros se desplaza cuando es necesario para conservar espacio
para la lista en pantallas compactas.

La exportación «Exportar resumen CSV» está en Estadísticas y utiliza el mismo resumen
completo sin filtros que se muestra allí. No exporta únicamente las filas de una página,
ni aplica filtros de otra pantalla. Exporta total y las tres distribuciones, sin una
segunda llamada remota. La selección del documento usa CreateDocument de Android;
la escritura UTF-8 se realiza fuera del hilo principal mediante ContentResolver. Se
bloquean nuevos envíos mientras se elige o guarda el documento. Cancelación y fallo no
se anuncian como éxito. El CSV escapa comas, comillas y saltos de línea y trata como texto
las celdas que una planilla podría interpretar como fórmulas. No se añade otra pantalla
de Reportes que duplique Gestión de incidentes o Estadísticas.

## Funciones que requieren backend nuevo

- Panel global por responsable: faltan asignaciones en el listado y filtros/listado
  agregado de asignaciones. Se ofrece supervisión bajo demanda en el detalle.
- Validación persistente de antecedentes: falta una propiedad y operación de validación.
  La revisión de información y fotografías es manual.
- Comentarios independientes: falta su contrato. Las observaciones se envían únicamente
  como parte del cambio de estado.
- Administración de categorías: solo existe consulta; faltan operaciones de creación,
  edición y eliminación.
- Configuración global, reglas y edición de estados/transiciones: faltan endpoints de
  consulta y escritura; se conservan ocultos esos accesos.
- Moderación independiente: no hay operaciones para completar ese flujo; sigue oculta.

No se agregan sugerencias automáticas de responsables, PDF, informes programados,
reglas de prioridad ni indicadores de SLA.

## Verificación

Se añaden regresiones para páginas posteriores, duplicados y reintento de página de
responsables; escritura confirmada seguida de error al consultar historial; actualización
que descarta historial anterior; filtro de abiertos sobre datos fuera del primer bloque;
combinación con filtros/búsqueda; galería administrativa; carga de asignación desconocida;
CSV con datos ausentes, comillas, saltos y fórmulas; exportación del resumen visible y
escritura UTF-8 mediante ContentResolver en Android.

Las pruebas usan dobles, MockWebServer y emulador. La revisión del código backend no es
una validación del despliegue. No se utilizaron credenciales ni escrituras contra backend
real. La prueba de archivo usa una URI local del emulador: no automatiza la selección
manual del proveedor de documentos del usuario.

Resultado final de la verificación:

- `./gradlew assembleDebug testDebugUnitTest`: correcto; 715 pruebas unitarias,
  712 aprobadas y 3 integraciones remotas omitidas, sin fallos.
- `./gradlew lintDebug`: correcto, sin errores; 45 advertencias.
- `connectedDebugAndroidTest` seleccionando AdminIncidentsScreenTest,
  AdminIncidentDetailScreenTest, AdminStatisticsScreenTest, AdminUsersScreenTest,
  RoleNavigationTest e IncidentEvidenceGalleryTest: 68 aprobadas en Motorola AVD
  Android 17, sin fallos ni omisiones. Incluye escritura y lectura del archivo CSV
  mediante ContentResolver.
- Compilación de pruebas instrumentadas y `git diff --check`: correctos.
- Revisión final: modificaciones limitadas a mobile, rama conservada, sin commits,
  push, merge ni PR. Los cambios anteriores de autenticación permanecen intactos.
