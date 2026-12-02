# Autenticación y panel administrativo

## Evidencia y alcance

Trabajo en `fix/mobile-autenticacion-panel-admin`. El estado inicial de Git estaba limpio.
No se encontraron archivos AGENTS.md en la jerarquía del proyecto ni instrucciones en
`.agents` o `.codex`. Se consultaron README y el workflow Android: exige pruebas unitarias,
`lintDebug` y `assembleDebug`. Los cambios se limitan a mobile.

### Autenticación

Causa reproducible de mensajes contradictorios: `LoginNavigation` conserva el
`AuthViewModel` mientras se abre el registro. Al regresar con éxito, el indicador
`registrationSucceeded` se mostraba junto con el `AuthUiState.Error` del login anterior.
`AnimatedContent` también conservaba temporalmente la composición del error al cambiar
el estado. Se limpia el estado al abrir registro, se retira el aviso de cuenta creada
al enviar un login y se representa inmediatamente el estado vigente.

Se cierra además la ventana entre éxito y navegación: tanto ViewModel como formulario
ignoran nuevos envíos después de `Success`. El bloqueo durante `Loading` ya existía y se
conserva. La sesión se sigue publicando solo después de guardarla; un fallo de persistencia
se comunica específicamente. La cancelación sigue propagándose. La navegación depende de
SessionManager, sin añadir un segundo evento de navegación ni reintentos.

Se revisaron `RemoteAuthRepository`, los DTO, `LoginMapper`, `DefaultSessionManager`,
`BearerTokenInterceptor` y `RegistrationRequestInterceptor`. Login y registro ya son
públicos: no adjuntan el token anterior ni invalidan otra sesión por 401. Un 403 conserva
su condición de error, sin cerrar sesión. Registro ya evita reenvíos de OkHttp mediante
un cuerpo one-shot; Android no ejecuta login ni otra operación remota después del registro.
El registro solo se anuncia exitoso al interpretar la respuesta confirmada del contrato;
HTTP fallidos y respuestas incompletas continúan siendo errores, sin simular éxito.
No se modificaron normalización, URL, TLS ni contratos de autenticación.

Hay un riesgo independiente en el backend revisado, sin modificarlo:
`web/backend/apps/auth-usuarios/src/application/services/usuarios.service.ts`, método
`create`, llama en secuencia a `crear`, `buscarOCrearRol` y `asignarRol`. El adaptador
`infrastructure/persistence/repositories/prisma-usuarios.repository.ts` guarda el usuario
con `prisma.usuario.create` antes de las siguientes operaciones, sin una transacción
que abarque las tres. Un fallo posterior puede dejar una cuenta creada y responder error.
El gateway, `apps/api-gateway/src/application/services/auth.service.ts`, propaga errores
HTTP del upstream y traduce indisponibilidad a 502. Mobile no puede confirmar el registro
en esos casos: el mensaje de 5xx ahora recomienda intentar login antes de registrar otra vez.
Esto es evidencia de un riesgo del código, no evidencia de que haya ocurrido en producción.

No se reprodujo el fallo intermitente del primer login contra un servidor real. Las
pruebas locales verifican éxito en el primer intento válido y recuperación después de
error, con una sola persistencia/navegación. Atribuir el síntoma restante a red, servidor
o almacenamiento requiere una reproducción remota y el tipo de error observado; no se
introdujeron demoras ni reintentos para ocultarlo.

### Administración

`IncidentesController.findAll`, `IncidentesService.findAll` y el repositorio del backend
confirman `GET /api/v1/incidentes` como arreglo completo, sin páginas. `ApiService` y
`RemoteIncidentRepository` ya implementan ese contrato y protegen la identidad de sesión.
Estadísticas usa ese repositorio sin filtros, sin consultar únicamente el bloque local
expuesto por `IncidentListPager`. Calcula total y distribución por estado, categoría y
comuna sobre IDs únicos. Admite relaciones ausentes y comunas nulas o vacías, sin inventar
coordenadas; una respuesta sin identidad utilizable es error. Las cifras anteriores se
retiran durante una nueva consulta y ante error; vacío, carga, reintento y actualización
son explícitos. Material 3 respeta el tema actual. La ruta utiliza `protectedComposable`
y `RoleAccessPolicy` exclusiva de Administrador, con regreso al panel.

Reportes se oculta porque Gestión de incidentes ya ofrece los filtros de estado, categoría
y comuna, búsqueda local, detalle e historial: otra tarjeta
no aportaría una consulta distinta con este contrato. Moderación y Configuración se
ocultan porque los controladores existentes no ofrecen operaciones completas de moderación
ni lectura/escritura de parámetros globales. Se retira el encabezado de futuras versiones.
Las rutas y componentes internos de placeholders conservan referencias en navegación y
pruebas de política de acceso, por lo que se mantienen sin acceso desde el panel.

La compilación de instrumentación reveló un fallo previo: el doble de `ProfileEditingTest`
no implementaba `ProfileRepository.uploadAvatar`. Se añadió únicamente el método no usado
por esas pruebas para poder compilar y ejecutar la suite; no cambia el perfil de producción.

## Verificación

Pruebas de regresión: login fallido seguido de registro exitoso sin error antiguo,
login válido con una sola sesión, rechazo de credenciales, recuperación manual,
pulsaciones durante el envío y posteriores al éxito; estadísticas con duplicados,
vacío, relaciones ausentes y comuna ausente; carga/error/reintento sin cifras anteriores;
acceso administrativo, opciones ocultas y navegación hacia atrás.

Los servicios de autenticación de las pruebas son dobles o MockWebServer. Las pruebas
instrumentadas usan el emulador disponible. No se ejecutaron integraciones remotas con
credenciales ni se verificó un registro real contra backend.

Resultado final:

- `./gradlew assembleDebug testDebugUnitTest`: correcto; 707 pruebas unitarias,
  704 aprobadas y 3 integraciones remotas omitidas, sin fallos.
- `./gradlew lintDebug`: correcto, sin errores; 45 advertencias.
- Compilación de instrumentación: correcta.
- `connectedDebugAndroidTest` con selección de RegistrationNavigationTest, LoginRouteTest,
  RoleNavigationTest, AdminStatisticsScreenTest, AdminIncidentsScreenTest,
  AdminIncidentDetailScreenTest, AdminUsersScreenTest y ProfileEditingTest:
  54 pruebas aprobadas en Motorola AVD Android 17, sin fallos ni omisiones.
- `git diff --check`: correcto. Revisión final: únicamente archivos bajo mobile;
  rama conservada, sin commits, push, merge ni PR.
