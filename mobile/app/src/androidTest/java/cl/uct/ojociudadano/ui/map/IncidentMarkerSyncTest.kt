package cl.uct.ojociudadano.ui.map

import android.graphics.drawable.BitmapDrawable
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import cl.uct.ojociudadano.domain.model.GeoCoordinate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.osmdroid.config.Configuration
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.Marker

@RunWith(AndroidJUnit4::class)
class IncidentMarkerSyncTest {

    private lateinit var mapView: MapView
    private lateinit var iconCache: IncidentMarkerIconCache

    @Before
    fun setUp() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        onMainThread {
            Configuration.getInstance().load(
                context,
                context.getSharedPreferences("osmdroid-test", 0)
            )
            mapView = MapView(context)
            iconCache = IncidentMarkerIconCache(context.resources)
        }
    }

    @Test
    fun syncCreatesOneMarkerPerIncidentAndKeepsItsId() {
        sync(
            listOf(
                IncidentMapMarker("first", -38.7359, -72.5904),
                IncidentMapMarker("second", -38.74, -72.60)
            )
        )

        val markers = incidentMarkers()
        assertEquals(2, markers.size)
        assertEquals(setOf("first", "second"), markers.map { it.relatedObject }.toSet())
        assertNotNull(markers.firstOrNull { it.relatedObject == "first" }?.position)
    }

    @Test
    fun resyncIngthesaMedataDoesNotDuplicateMarkers() {
        val markers = listOf(IncidentMapMarker("first", -38.7359, -72.5904))

        repeat(3) { sync(markers) }

        assertEquals(1, incidentMarkers().size)
    }

    @Test
    fun changingThemeRecolorsExistingMarkerInPlace() {
        val markers = listOf(
            incidentMarker("first", status = "En revisión", priority = 3),
            incidentMarker("second", status = "Resuelto", priority = 1)
        )
        sync(markers, selectedIncidentId = "first")
        val marker = markerById("first")
        val lightIcon = marker.icon as BitmapDrawable

        sync(markers, selectedIncidentId = "first", darkTheme = true)

        assertSame(marker, markerById("first"))
        assertSame(marker, mapView.overlays.last())
        assertTrue(marker.icon.intrinsicWidth > markerById("second").icon.intrinsicWidth)
        assertFalse(lightIcon.bitmap.sameAs((marker.icon as BitmapDrawable).bitmap))

        sync(markers, selectedIncidentId = "first")
        assertSame(lightIcon, marker.icon)
        assertEquals(4, iconCache.cachedIconCount)
    }

    @Test
    fun syncRemovesStaleMarkersAndUpdatesExistingPositions() {
        sync(
            listOf(
                IncidentMapMarker("keep", -38.7359, -72.5904),
                IncidentMapMarker("remove", -38.74, -72.60)
            )
        )

        sync(listOf(IncidentMapMarker("keep", 10.0, 20.0)))

        val markers = incidentMarkers()
        assertEquals(1, markers.size)
        assertEquals("keep", markers.single().relatedObject)
        assertEquals(10.0, markers.single().position.latitude, 0.0)
        assertEquals(20.0, markers.single().position.longitude, 0.0)
    }

    @Test
    fun syncRemovesDuplicateMarkersAlreadyPresentInTheMap() {
        val duplicate = IncidentMapMarker("duplicated", -38.7359, -72.5904)

        onMainThread {
            repeat(2) {
                mapView.overlays.add(
                    Marker(mapView).apply {
                        position = org.osmdroid.util.GeoPoint(
                            duplicate.latitude,
                            duplicate.longitude
                        )
                        relatedObject = duplicate.incidentId
                    }
                )
            }
        }

        sync(listOf(duplicate))

        assertEquals(1, incidentMarkers().size)
    }

    @Test
    fun syncAssignsCustomIconsAndReusesCachedInstances() {
        val cache = IncidentMarkerIconCache(resources)
        val markers = listOf(
            incidentMarker("new", status = "Nuevo", priority = 2),
            incidentMarker("resolved", status = "Resuelto", priority = 5)
        )

        sync(markers, cache = cache)

        val newIcon = markerById("new").icon
        assertNotNull(newIcon)
        assertNotSame(newIcon, markerById("resolved").icon)
        assertEquals(2, cache.cachedIconCount)

        sync(markers, cache = cache)

        assertSame(newIcon, markerById("new").icon)
        assertEquals(2, cache.cachedIconCount)
    }

    @Test
    fun selectedMarkerUsesHighlightedIconAndIsDrawnLast() {
        val cache = IncidentMarkerIconCache(resources)
        val markers = listOf(
            incidentMarker("first", status = "Nuevo", priority = 1),
            incidentMarker("second", status = "En revisión", priority = 3)
        )

        sync(markers, selectedIncidentId = "first", cache = cache)

        val selectedIcon = markerById("first").icon
        assertNotSame(selectedIcon, markerById("second").icon)
        assertTrue(selectedIcon.intrinsicWidth > markerById("second").icon.intrinsicWidth)
        assertEquals("first", (mapView.overlays.last() as Marker).relatedObject)

        sync(markers, selectedIncidentId = "second", cache = cache)

        assertNotSame(selectedIcon, markerById("first").icon)
        assertTrue(markerById("second").icon.intrinsicWidth > markerById("first").icon.intrinsicWidth)
        assertEquals("second", (mapView.overlays.last() as Marker).relatedObject)
    }

    @Test
    fun nearbyMarkersAreGroupedIntoASingleClusterWhenEnabled() {
        val markers = listOf(
            IncidentMapMarker("first", -38.7359, -72.5904),
            IncidentMapMarker("second", -38.7360, -72.5905)
        )

        sync(markers, clusterRadiusPx = 128.0)

        val clusters = mapView.overlays.filterIsInstance<IncidentClusterMarker>()
        assertEquals(1, clusters.size)
        assertEquals(2, clusters.single().count)
        assertEquals(listOf("first", "second"), clusters.single().clusterIds)
        assertTrue(incidentMarkers().isEmpty())
    }

    @Test
    fun changingTheFilteredMarkersRemovesStaleClusters() {
        sync(
            listOf(
                IncidentMapMarker("first", -38.7359, -72.5904),
                IncidentMapMarker("second", -38.7360, -72.5905)
            ),
            clusterRadiusPx = 128.0
        )
        assertEquals(1, mapView.overlays.filterIsInstance<IncidentClusterMarker>().size)

        sync(listOf(IncidentMapMarker("first", -38.7359, -72.5904)), clusterRadiusPx = 128.0)

        assertTrue(mapView.overlays.none { it is IncidentClusterMarker })
        assertEquals(listOf("first"), incidentMarkers().map { it.relatedObject })
    }

    @Test
    fun selectedMarkerIsGroupedAtFarZoomAndRestoredWhenPinsSeparate() {
        val markers = listOf(
            IncidentMapMarker("selected", -38.7359, -72.5904),
            IncidentMapMarker("nearby-1", -38.7360, -72.5905),
            IncidentMapMarker("nearby-2", -38.7361, -72.5906)
        )

        sync(markers, selectedIncidentId = "selected", clusterRadiusPx = 128.0)

        val cluster = mapView.overlays.filterIsInstance<IncidentClusterMarker>().single()
        assertEquals(3, cluster.count)
        assertTrue(incidentMarkers().isEmpty())

        onMainThread { mapView.controller.setZoom(22.0) }
        sync(markers, selectedIncidentId = "selected", clusterRadiusPx = 1.0)

        assertEquals(3, incidentMarkers().size)
        assertTrue(
            markerById("selected").icon.intrinsicWidth >
                markerById("nearby-1").icon.intrinsicWidth
        )
        assertEquals("selected", (mapView.overlays.last() as Marker).relatedObject)
    }

    @Test
    fun userLocationMarkerIsCreatedOnceAndUpdatedInPlace() {
        onMainThread {
            syncUserLocationMarker(mapView, userLocation(-38.7359, -72.5904))
        }

        var userMarkers = markerList().filter { it.title == "Tu ubicación actual" }
        assertEquals(1, userMarkers.size)
        assertEquals(-38.7359, userMarkers.single().position.latitude, 0.0)
        assertEquals(-72.5904, userMarkers.single().position.longitude, 0.0)

        onMainThread {
            syncUserLocationMarker(mapView, userLocation(-38.74, -72.60))
        }

        userMarkers = markerList().filter { it.title == "Tu ubicación actual" }
        assertEquals(1, userMarkers.size)
        assertEquals(-38.74, userMarkers.single().position.latitude, 0.0)
    }

    @Test
    fun incidentSyncDoesNotRemoveTheUserLocationMarker() {
        onMainThread {
            syncUserLocationMarker(mapView, userLocation(-38.7359, -72.5904))
            syncIncidentMarkers(
                mapView,
                listOf(IncidentMapMarker("first", -38.7359, -72.5904)),
                iconCache = iconCache
            )
        }

        assertEquals(1, incidentMarkers().size)
        assertEquals(1, markerList().count { it.title == "Tu ubicación actual" })

        sync(emptyList())

        assertEquals(0, incidentMarkers().size)
        assertEquals(1, markerList().count { it.title == "Tu ubicación actual" })
    }

    @Test
    fun removingTheUserLocationClearsItsMarker() {
        onMainThread {
            syncUserLocationMarker(mapView, userLocation(-38.7359, -72.5904))
            syncUserLocationMarker(mapView, null)
        }

        assertEquals(0, markerList().count { it.title == "Tu ubicación actual" })
    }

    private val resources
        get() = InstrumentationRegistry.getInstrumentation().targetContext.resources

    private fun incidentMarker(
        id: String,
        status: String? = null,
        priority: Int? = null
    ) = IncidentMapMarker(
        incidentId = id,
        latitude = -38.7359,
        longitude = -72.5904,
        summary = IncidentMapSummary(
            statusName = status,
            priorityLevel = priority
        )
    )

    private fun markerById(id: String): Marker = incidentMarkers().single {
        it.relatedObject == id
    }

    private fun userLocation(latitude: Double, longitude: Double) = MapUserLocation(
        coordinate = GeoCoordinate(
            latitude = latitude,
            longitude = longitude
        )
    )

    private fun markerList(): List<Marker> = mapView.overlays.filterIsInstance<Marker>()

    private fun incidentMarkers(): List<Marker> =
        markerList().filter { it.relatedObject is String }

    private fun sync(
        markers: List<IncidentMapMarker>,
        selectedIncidentId: String? = null,
        darkTheme: Boolean = false,
        cache: IncidentMarkerIconCache = iconCache,
        clusterRadiusPx: Double = 0.0
    ) {
        onMainThread {
            syncIncidentMarkers(
                mapView = mapView,
                desiredMarkers = markers,
                selectedIncidentId = selectedIncidentId,
                darkTheme = darkTheme,
                iconCache = cache,
                clusterRadiusPx = clusterRadiusPx
            )
        }
    }

    private fun onMainThread(block: () -> Unit) {
        InstrumentationRegistry.getInstrumentation().runOnMainSync(block)
    }
}
