package cl.uct.ojociudadano.navigation

import androidx.compose.runtime.Composable
import android.net.Uri
import cl.uct.ojociudadano.ui.reports.IncidentDetailScreen
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.navigation.NavType
import androidx.navigation.navArgument
import androidx.navigation.navOptions
import cl.uct.ojociudadano.data.session.SessionManager
import cl.uct.ojociudadano.data.session.SessionState
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.ui.Modifier
import androidx.navigation.NavHostController
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import cl.uct.ojociudadano.ui.components.AppBottomNavigation
import cl.uct.ojociudadano.ui.admin.AdminUsersScreen
import cl.uct.ojociudadano.ui.admin.AdminHomeScreen
import cl.uct.ojociudadano.ui.admin.AdminComingSoonScreen
import cl.uct.ojociudadano.ui.admin.AdminIncidentsScreen
import cl.uct.ojociudadano.ui.admin.AdminIncidentDetailScreen
import cl.uct.ojociudadano.ui.home.HomeScreen
import cl.uct.ojociudadano.ui.login.LoginCredentials
import cl.uct.ojociudadano.ui.login.LoginScreen
import cl.uct.ojociudadano.ui.map.MapScreen
import cl.uct.ojociudadano.ui.notifications.NotificationsScreen
import cl.uct.ojociudadano.ui.profile.ProfileScreen
import cl.uct.ojociudadano.ui.report.CreateReportExitPolicy
import cl.uct.ojociudadano.ui.report.CreateReportExitRisk
import cl.uct.ojociudadano.ui.report.CreateReportScreen
import cl.uct.ojociudadano.ui.reports.ReportsScreen

object AppRoutes {
    const val ADMIN = "admin"
    const val ADMIN_STATISTICS = "admin/statistics"
    const val ADMIN_USERS = "admin/users"
    const val ADMIN_INCIDENTS = "admin/incidents"
    const val ADMIN_INCIDENT_DETAIL = "admin/incidents/{id}"
    const val ADMIN_COMING_SOON = "admin/coming-soon/{section}"
    const val ROLE_UNAVAILABLE = "role_unavailable"
    const val HOME = "home"
    const val REPORTS = "reports"
    const val INCIDENT_DETAIL = "incident/{id}"
    const val CREATE_REPORT = "create_report"
    const val NOTIFICATIONS = "notifications"
    const val MAP = "map"
    const val MAP_INCIDENT = "map?incidentId={incidentId}"
    const val MAP_INCIDENT_ID_ARG = "incidentId"
    const val PROFILE = "profile"
    const val REGISTER = "register"
    const val LOGIN = "login"

    /**
     * Construye la ruta concreta del detalle ciudadano.
     *
     * Devuelve `null` cuando no hay un identificador utilizable, evitando
     * navegar a `incident/` con un argumento vacío.
     */
    fun incidentDetail(id: String?): String? {
        val normalized = id?.trim()?.takeIf { it.isNotEmpty() } ?: return null
        return "incident/${Uri.encode(normalized)}"
    }

    /**
     * Construye la ruta del mapa centrada en un incidente concreto.
     *
     * Devuelve `null` cuando no hay un identificador utilizable, de modo que el
     * detalle no ofrece una acción que terminaría en el mapa sin objetivo.
     */
    fun mapIncident(id: String?): String? {
        val normalized = id?.trim()?.takeIf { it.isNotEmpty() } ?: return null
        return "$MAP?$MAP_INCIDENT_ID_ARG=${Uri.encode(normalized)}"
    }
}

@Composable
fun AppNavigation(
    sessionManager: SessionManager,
    navController: NavHostController = rememberNavController(),
    startDestination: String = AppRoutes.HOME,
    onLogin: (LoginCredentials) -> Unit = {},
    onLogout: () -> Unit = {},
    loginContent: (@Composable () -> Unit)? = null,
    registrationContent: (@Composable (onBack: () -> Unit) -> Unit)? = null
) {
    val sessionState by sessionManager.state.collectAsState()
    val isCitizen = RoleAccessPolicy.allows(sessionState, AppRoutes.HOME)

    val application = androidx.compose.ui.platform.LocalContext.current.applicationContext
        as? cl.uct.ojociudadano.OjoCiudadanoApplication
    val unreadNotifications by (
        application?.container?.notificationRepository?.unreadCount
            ?: kotlinx.coroutines.flow.flowOf(0)
    ).collectAsState(initial = 0)
    fun navigate(route: String) {
        navController.navigateIfAllowed(sessionManager, route)
    }
    fun navigateToIncidentDetail(id: String?) {
        AppRoutes.incidentDetail(id)?.let(::navigate)
    }
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentDestinationRoute = navBackStackEntry?.destination?.route
    val currentRoute = when (currentDestinationRoute) {
        AppRoutes.MAP_INCIDENT -> AppRoutes.MAP
        else -> currentDestinationRoute
    }
    fun navigateToHome() {
        if (!RoleAccessPolicy.allows(sessionManager.state.value, AppRoutes.HOME)) return
        if (!navController.popBackStack(AppRoutes.HOME, inclusive = false)) {
            navigate(AppRoutes.HOME)
        }
    }

    var createReportExitRisk by remember {
        mutableStateOf<CreateReportExitRisk?>(null)
    }
    var pendingExitAction by remember {
        mutableStateOf<(() -> Unit)?>(null)
    }
    var showExitConfirmation by remember { mutableStateOf(false) }

    fun requestNavigation(action: () -> Unit) {
        if (createReportExitRisk == null) {
            action()
        } else {
            pendingExitAction = action
            showExitConfirmation = true
        }
    }

    LaunchedEffect(createReportExitRisk) {
        if (createReportExitRisk == null) {
            showExitConfirmation = false
            pendingExitAction = null
        }
    }

    Scaffold(
        bottomBar = {
            if (isCitizen && currentRoute in citizenRoutes && RoleAccessPolicy.allows(sessionState, currentRoute)) {
                AppBottomNavigation(
                    currentRoute = currentRoute,
                    isDestinationAllowed = { RoleAccessPolicy.allows(sessionState, it) },
                    unreadCount = unreadNotifications
                ) { route ->
                    if (route != currentRoute) {
                        requestNavigation {
                            if (route == AppRoutes.HOME) {
                                navigateToHome()
                            } else {
                                navController.navigateIfAllowed(
                                    sessionManager,
                                    route,
                                    navOptions {
                                        popUpTo(navController.graph.findStartDestination().id) {
                                            saveState = true
                                        }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                )
                            }
                        }
                    }
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = startDestination,
            enterTransition = {
                navigationEnterTransition(
                    fromRoute = initialState.destination.route,
                    toRoute = targetState.destination.route
                )
            },
            exitTransition = {
                navigationExitTransition(
                    fromRoute = initialState.destination.route,
                    toRoute = targetState.destination.route
                )
            },
            popEnterTransition = {
                navigationPopEnterTransition(
                    fromRoute = initialState.destination.route,
                    toRoute = targetState.destination.route
                )
            },
            popExitTransition = {
                navigationPopExitTransition(
                    fromRoute = initialState.destination.route,
                    toRoute = targetState.destination.route
                )
            },
            modifier = Modifier.padding(innerPadding)
        ) {
            protectedComposable(sessionManager, navController, AppRoutes.ADMIN) {
                val session = (sessionState as? SessionState.Authenticated)?.session
                AdminHomeScreen(
                    name = session?.name.orEmpty(),
                    email = session?.email.orEmpty(),
                    onIncidentManagementClick = { navigate(AppRoutes.ADMIN_INCIDENTS) },
                    onUserManagementClick = { navigate(AppRoutes.ADMIN_USERS) },
                    onProfileClick = { navigate(AppRoutes.PROFILE) },
                    onLogout = onLogout,
                    onStatisticsClick = { navigate(AppRoutes.ADMIN_STATISTICS) }
                )
            }
            protectedComposable(sessionManager, navController, AppRoutes.ADMIN_STATISTICS) {
                cl.uct.ojociudadano.ui.admin.AdminStatisticsScreen(onBack = {
                    if (!navController.popBackStack(AppRoutes.ADMIN, false)) navigate(AppRoutes.ADMIN)
                })
            }
            protectedComposable(sessionManager, navController, AppRoutes.ADMIN_USERS) {
                AdminUsersScreen(sessionManager = sessionManager) {
                    if (RoleAccessPolicy.allows(sessionManager.state.value, AppRoutes.ADMIN) &&
                        !navController.popBackStack(AppRoutes.ADMIN, inclusive = false)
                    ) navigate(AppRoutes.ADMIN)
                }
            }
            protectedComposable(sessionManager, navController, AppRoutes.ADMIN_COMING_SOON) { entry ->
                AdminComingSoonScreen(
                    section = AdminFutureSection.fromId(entry.arguments?.getString("section")),
                    onBack = {
                        if (RoleAccessPolicy.allows(sessionManager.state.value, AppRoutes.ADMIN) &&
                            !navController.popBackStack(AppRoutes.ADMIN, inclusive = false)
                        ) navigate(AppRoutes.ADMIN)
                    }
                )
            }
            protectedComposable(sessionManager, navController, AppRoutes.ADMIN_INCIDENTS) {
                AdminIncidentsScreen(onIncidentSelected = {
                    navigate("admin/incidents/${Uri.encode(it)}")
                }, onBack = {
                    if (RoleAccessPolicy.allows(sessionManager.state.value, AppRoutes.ADMIN) &&
                        !navController.popBackStack(AppRoutes.ADMIN, inclusive = false)
                    ) {
                        navigate(AppRoutes.ADMIN)
                    }
                })
            }
            protectedComposable(sessionManager, navController, AppRoutes.ADMIN_INCIDENT_DETAIL) { entry ->
                AdminIncidentDetailScreen(
                    id = entry.arguments?.getString("id"),
                    onBack = {
                        // Regresa a la pantalla que abrió el detalle (por ejemplo,
                        // notificaciones) y solo cae al listado si el detalle es la
                        // entrada raíz del grafo.
                        if (!navController.navigateUp() &&
                            RoleAccessPolicy.allows(sessionManager.state.value, AppRoutes.ADMIN_INCIDENTS)
                        ) {
                            navController.navigate(AppRoutes.ADMIN_INCIDENTS) { launchSingleTop = true }
                        }
                    },
                    onViewOnMap = { incidentId ->
                        AppRoutes.mapIncident(incidentId)?.let(::navigate)
                    }
                )
            }
            protectedComposable(sessionManager, navController, AppRoutes.ROLE_UNAVAILABLE) {
                SessionDestinationScreen(
                    title = "No se puede determinar tu acceso",
                    message = "La sesión no tiene un único rol válido. Cierra sesión e inicia nuevamente. Si el problema continúa, contacta al administrador.",
                    onLogout = onLogout
                )
            }
            protectedComposable(sessionManager, navController, AppRoutes.LOGIN) {
                loginContent?.invoke() ?: LoginScreen(
                    onLogin = onLogin,
                    onRegister = registrationContent?.let { { navigate(AppRoutes.REGISTER) } }
                )
            }
            protectedComposable(sessionManager, navController, AppRoutes.REGISTER) {
                registrationContent?.invoke { navController.popBackStack(AppRoutes.LOGIN, false) }
            }
            protectedComposable(sessionManager, navController, AppRoutes.HOME) {
                HomeScreen(
                    onReportsClick = { navigate(AppRoutes.REPORTS) },
                    onCreateReportClick = { navigate(AppRoutes.CREATE_REPORT) },
                    onNotificationsClick = { navigate(AppRoutes.NOTIFICATIONS) },
                    onMapClick = { navigate(AppRoutes.MAP) },
                    onIncidentClick = ::navigateToIncidentDetail
                )
            }
            protectedComposable(sessionManager, navController, AppRoutes.REPORTS) {
                ReportsScreen(
                    onBack = ::navigateToHome,
                    onCreateReportClick = { navigate(AppRoutes.CREATE_REPORT) },
                    onIncidentClick = ::navigateToIncidentDetail
                )
            }
            protectedComposable(sessionManager, navController, AppRoutes.INCIDENT_DETAIL) { entry ->
                IncidentDetailScreen(
                    id = entry.arguments?.getString("id").orEmpty(),
                    onBack = { navController.navigateUp() },
                    onViewOnMap = { incidentId ->
                        AppRoutes.mapIncident(incidentId)?.let(::navigate)
                    }
                )
            }
            protectedComposable(sessionManager, navController, AppRoutes.CREATE_REPORT) {
                CreateReportScreen(
                    onBack = { requestNavigation { navigateToHome() } },
                    onExitRiskChanged = { createReportExitRisk = it },
                    onViewReport = { id ->
                        navController.navigateIfAllowed(sessionManager, "incident/${Uri.encode(id)}", navOptions {
                            popUpTo(AppRoutes.CREATE_REPORT) { inclusive = true }
                            launchSingleTop = true
                        })
                    }
                )
            }
            protectedComposable(sessionManager, navController, AppRoutes.NOTIFICATIONS) {
                NotificationsScreen(
                    onBack = navController::navigateUp,
                    onOpenIncident = { incidentId ->
                        // El rol decide entre el detalle ciudadano y el administrativo.
                        notificationIncidentRoute(sessionManager.state.value, incidentId)?.let(::navigate)
                    }
                )
            }
            protectedComposable(
                sessionManager,
                navController,
                AppRoutes.MAP_INCIDENT,
                arguments = listOf(
                    navArgument(AppRoutes.MAP_INCIDENT_ID_ARG) {
                        type = NavType.StringType
                        nullable = true
                        defaultValue = null
                    }
                )
            ) { entry ->
                MapScreen(
                    initialIncidentId = entry.arguments?.getString(AppRoutes.MAP_INCIDENT_ID_ARG),
                    onIncidentDetail = ::navigateToIncidentDetail
                )
            }
            protectedComposable(sessionManager, navController, AppRoutes.PROFILE) {
                ProfileScreen(
                    sessionManager = sessionManager,
                    onLogout = onLogout,
                    onBack = if (isCitizen) null else ({ navController.navigateUp() })
                )
            }
        }
    }

    val exitRisk = createReportExitRisk
    if (showExitConfirmation && exitRisk != null) {
        AlertDialog(
            onDismissRequest = {
                showExitConfirmation = false
                pendingExitAction = null
            },
            title = { Text("Salir del reporte") },
            text = { Text(CreateReportExitPolicy.message(exitRisk)) },
            confirmButton = {
                TextButton(
                    onClick = {
                        val action = pendingExitAction
                        showExitConfirmation = false
                        pendingExitAction = null
                        action?.invoke()
                    }
                ) {
                    Text("Salir y descartar")
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        showExitConfirmation = false
                        pendingExitAction = null
                    }
                ) {
                    Text("Seguir aquí")
                }
            }
        )
    }
}

private val citizenRoutes = setOf(
    AppRoutes.HOME, AppRoutes.REPORTS, AppRoutes.CREATE_REPORT,
    AppRoutes.NOTIFICATIONS, AppRoutes.MAP, AppRoutes.MAP_INCIDENT,
    AppRoutes.PROFILE, AppRoutes.INCIDENT_DETAIL
)
