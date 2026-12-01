package cl.uct.ojociudadano.navigation

import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically

/** Flujos que reciben transiciones propias dentro del grafo de navegación. */
internal enum class NavigationFlow {
    AUTH,
    LIST,
    DETAIL,
    MAP,
    OTHER
}

internal fun navigationFlowFor(route: String?): NavigationFlow = when (route) {
    AppRoutes.LOGIN, AppRoutes.REGISTER -> NavigationFlow.AUTH
    AppRoutes.INCIDENT_DETAIL,
    AppRoutes.ADMIN_INCIDENT_DETAIL,
    AppRoutes.ADMIN_COMING_SOON -> NavigationFlow.DETAIL
    AppRoutes.MAP, AppRoutes.MAP_INCIDENT -> NavigationFlow.MAP
    AppRoutes.HOME,
    AppRoutes.REPORTS,
    AppRoutes.NOTIFICATIONS,
    AppRoutes.PROFILE,
    AppRoutes.ADMIN,
    AppRoutes.ADMIN_USERS,
    AppRoutes.ADMIN_INCIDENTS,
    AppRoutes.ROLE_UNAVAILABLE -> NavigationFlow.LIST
    else -> NavigationFlow.OTHER
}

private const val ForwardDuration = 280
private const val BackDuration = 240
private const val FadeDuration = 200

/**
 * Entrada nativa de Compose según el flujo de origen y destino.
 *
 * Los listados usan un fundido corto para que las pestañas no parpadeen, los
 * detalles se deslizan desde la derecha y el mapa aparece con un movimiento
 * vertical suave. No se usan dependencias externas.
 */
internal fun navigationEnterTransition(fromRoute: String?, toRoute: String?): EnterTransition {
    val from = navigationFlowFor(fromRoute)
    val to = navigationFlowFor(toRoute)
    return when {
        from == NavigationFlow.AUTH && to == NavigationFlow.AUTH ->
            slideInHorizontally(
                animationSpec = tween(ForwardDuration, easing = FastOutSlowInEasing)
            ) { fullWidth -> fullWidth / 3 } + fadeIn(tween(FadeDuration))

        to == NavigationFlow.DETAIL ->
            slideInHorizontally(
                animationSpec = tween(ForwardDuration, easing = FastOutSlowInEasing)
            ) { fullWidth -> fullWidth / 4 } + fadeIn(tween(ForwardDuration))

        to == NavigationFlow.MAP ->
            slideInVertically(
                animationSpec = tween(ForwardDuration, easing = FastOutSlowInEasing)
            ) { fullHeight -> fullHeight / 8 } + fadeIn(tween(FadeDuration))

        from == NavigationFlow.DETAIL || from == NavigationFlow.MAP ->
            fadeIn(tween(BackDuration))

        to == NavigationFlow.AUTH ->
            slideInHorizontally(
                animationSpec = tween(BackDuration, easing = FastOutSlowInEasing)
            ) { fullWidth -> -fullWidth / 4 } + fadeIn(tween(FadeDuration))

        from == NavigationFlow.LIST && to == NavigationFlow.LIST ->
            fadeIn(tween(BackDuration))

        else -> fadeIn(tween(FadeDuration))
    }
}

internal fun navigationExitTransition(fromRoute: String?, toRoute: String?): ExitTransition {
    val from = navigationFlowFor(fromRoute)
    val to = navigationFlowFor(toRoute)
    return when {
        from == NavigationFlow.AUTH && to == NavigationFlow.AUTH ->
            slideOutHorizontally(
                animationSpec = tween(BackDuration, easing = FastOutSlowInEasing)
            ) { fullWidth -> -fullWidth / 4 } + fadeOut(tween(FadeDuration))

        from == NavigationFlow.DETAIL ->
            slideOutHorizontally(
                animationSpec = tween(BackDuration, easing = FastOutSlowInEasing)
            ) { fullWidth -> fullWidth / 6 } + fadeOut(tween(FadeDuration))

        from == NavigationFlow.MAP ->
            slideOutVertically(
                animationSpec = tween(BackDuration, easing = FastOutSlowInEasing)
            ) { fullHeight -> fullHeight / 10 } + fadeOut(tween(FadeDuration))

        from == NavigationFlow.LIST && to == NavigationFlow.LIST ->
            fadeOut(tween(BackDuration))

        else -> fadeOut(tween(FadeDuration))
    }
}

internal fun navigationPopEnterTransition(fromRoute: String?, toRoute: String?): EnterTransition {
    val from = navigationFlowFor(fromRoute)
    val to = navigationFlowFor(toRoute)
    return when {
        from == NavigationFlow.AUTH && to == NavigationFlow.AUTH ->
            slideInHorizontally(
                animationSpec = tween(ForwardDuration, easing = FastOutSlowInEasing)
            ) { fullWidth -> -fullWidth / 3 } + fadeIn(tween(FadeDuration))

        from == NavigationFlow.DETAIL ->
            slideInHorizontally(
                animationSpec = tween(BackDuration, easing = FastOutSlowInEasing)
            ) { fullWidth -> -fullWidth / 12 } + fadeIn(tween(BackDuration))

        from == NavigationFlow.MAP ->
            slideInVertically(
                animationSpec = tween(BackDuration, easing = FastOutSlowInEasing)
            ) { fullHeight -> -fullHeight / 12 } + fadeIn(tween(BackDuration))

        else -> fadeIn(tween(FadeDuration))
    }
}

internal fun navigationPopExitTransition(fromRoute: String?, toRoute: String?): ExitTransition {
    val from = navigationFlowFor(fromRoute)
    val to = navigationFlowFor(toRoute)
    return when {
        from == NavigationFlow.AUTH && to == NavigationFlow.AUTH ->
            slideOutHorizontally(
                animationSpec = tween(BackDuration, easing = FastOutSlowInEasing)
            ) { fullWidth -> fullWidth / 4 } + fadeOut(tween(FadeDuration))

        from == NavigationFlow.DETAIL ->
            slideOutHorizontally(
                animationSpec = tween(BackDuration, easing = FastOutSlowInEasing)
            ) { fullWidth -> fullWidth / 4 } + fadeOut(tween(FadeDuration))

        from == NavigationFlow.MAP ->
            slideOutVertically(
                animationSpec = tween(BackDuration, easing = FastOutSlowInEasing)
            ) { fullHeight -> fullHeight / 8 } + fadeOut(tween(FadeDuration))

        else -> fadeOut(tween(FadeDuration))
    }
}
