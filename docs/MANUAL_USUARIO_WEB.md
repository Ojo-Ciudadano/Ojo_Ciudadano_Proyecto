# Manual de usuario de Ojo Ciudadano Web

Esta guía describe los flujos disponibles para los roles **Ciudadano** y
**Administrador** en la plataforma web. Los nombres entre comillas corresponden
a los botones, campos y pantallas de la interfaz.

## 1. Crear una cuenta e iniciar sesión

### Crear una cuenta

1. En la pantalla **Acceso plataforma**, selecciona **Regístrate aquí**.
2. En **Crear cuenta**, completa:
   - **Nombre completo**
   - **Correo**
   - **Teléfono (opcional)**
   - **Contraseña**
   - **Confirmar contraseña**
3. Si escribes una contraseña, revisa el indicador **Fortaleza de la
   contraseña**. La confirmación se usa para validar el formulario; no se envía
   como un dato separado.
4. Selecciona **Crear cuenta**. Si el registro es correcto, verás el mensaje
   **Cuenta creada correctamente. Ya puedes iniciar sesión.** y volverás a
   **Acceso plataforma** con el correo rellenado.
5. Si aparece un error de validación, corrige los campos indicados y vuelve a
   intentarlo. Si el correo ya está registrado, la pantalla informa que ya
   existe una cuenta con ese correo.

El formulario no permite elegir el rol. Las pantallas disponibles después del
inicio de sesión dependen del rol asignado a la cuenta.

### Iniciar sesión

1. En **Acceso plataforma**, escribe tu dirección en **Correo** y tu clave en
   **Contraseña**.
2. Selecciona **Iniciar sesión**.
3. Si las credenciales son válidas, la plataforma abre el inicio correspondiente
   al rol de la cuenta. Si no lo son, muestra un mensaje de error; verifica los
   datos e inténtalo nuevamente.

## 2. Ciudadano

### Crear un reporte

1. Inicia sesión como Ciudadano y, desde **Inicio**, selecciona **Nuevo
   reporte**.
2. En **Datos del incidente**, completa **Título**, elige una **Categoría** y
   describe lo ocurrido en **Descripción**.
3. En **Ubicación del incidente**, revisa el texto que indica que las
   coordenadas se tomarán del navegador. Pulsa **Obtener mi ubicación** y
   permite el acceso a la ubicación cuando el navegador lo solicite.
4. Completa **Comuna**, **Dirección o punto de referencia** y **Sector o
   barrio**. **Región** se muestra como dato de solo lectura. Comprueba que la
   comuna y las referencias correspondan al lugar reportado.
5. Si el navegador no obtiene la ubicación, revisa el permiso del sitio y el
   servicio de ubicación del dispositivo. En el recorrido de Kubero descrito en
   la sección [Diferencias observadas](#diferencias-observadas-en-el-despliegue-de-kubero),
   el botón quedó en **Obteniendo ubicación…** y no fue posible terminar el
   reporte.
6. Si deseas adjuntar evidencia, agrega fotografías en **Fotografías
   opcionales**; son opcionales.
7. Cuando todos los datos requeridos estén completos, pulsa **Crear reporte**.
   No se pudo comprobar el mensaje de éxito del reporte en el despliegue
   recorrido porque la solicitud GPS no terminó.

> **Limitación del despliegue recorrido:** en **Nuevo reporte** no aparecieron
> las opciones **Usar mi ubicación actual** e **Ingresar manualmente**, ni los
> campos **Ciudad** o el mapa para seleccionar un punto. La ubicación manual
> descrita en los requisitos no se puede seguir en esta versión de Kubero.

### Consultar reportes y combinar filtros

1. En **Inicio**, utiliza el selector **Todos** o **Mis reportes**:
   - **Todos** muestra los reportes disponibles para consultar.
   - **Mis reportes** limita la lista a los reportes de tu cuenta.
2. Escribe opcionalmente en **Categoría o comuna** para buscar en los reportes.
   Para limpiar la búsqueda, borra el texto del campo.
3. Usa el selector **Estado** para limitar la lista. **Restablecer estado**
   quita esa condición; no borra el texto de búsqueda.
4. Si no hay coincidencias, cambia la búsqueda o el estado. Si hay varias
   páginas, utiliza **Anterior** y **Siguiente** para recorrer los resultados.

En el despliegue de Kubero recorrido, **Inicio** no mostró los selectores
**Ciudad**, **Comuna** y **Categoría**, ni el botón **Limpiar filtros**. La
selección **Todos** / **Mis reportes** sí estuvo disponible y funcionó.

### Explorar el mapa

1. Abre **Mapa de incidentes** desde la navegación.
2. Ajusta **Filtros del mapa** combinando **Ciudad**, **Comuna**, **Estado** y
   **Categoría**. Los marcadores y agrupaciones representan los resultados
   filtrados. Usa **Limpiar filtros** para volver a consultar sin esos criterios.
3. Cada círculo agrupado muestra el número de incidentes que contiene. Haz clic
   en el clúster o acerca el mapa para expandirlo y ver los incidentes
   individuales. Arrastra el mapa para desplazarte; usa sus controles o la rueda
   del mouse para acercar o alejar.
4. Distingue la prioridad por el color y símbolo del marcador. La leyenda del
   mapa indica **Crítica** (`!!`), **Alta** (`!`), **Media** (`–`) y **Baja**
   (`↓`). Los niveles 1 y 2 se representan como **Baja**; un signo `?` indica
   que el incidente no tiene una prioridad disponible.
5. Selecciona un marcador individual para abrir su resumen. Allí puedes leer el
   título, **Categoría**, **Prioridad**, **Estado** y **Fecha de creación**.
   Pulsa **Ver detalle** para abrir la ficha del incidente.

## 3. Administrador

Al iniciar sesión con una cuenta Administrador, la aplicación abre **Inicio**.
Desde la navegación puedes acceder a **Incidentes**, **Usuarios** y **Mapa de
incidentes**.

### Filtrar y revisar la tabla de incidentes

1. Abre **Incidentes**. La pantalla **Gestión de incidentes** muestra la tabla
   administrativa y la barra **Filtros de incidentes**.
2. Combina **Ciudad**, **Comuna**, **Estado** y **Categoría**. La tabla refleja
   los criterios seleccionados; cambiar un filtro vuelve a la primera página.
3. Usa **Limpiar filtros** para quitar todas las condiciones. **Anterior** y
   **Siguiente** permiten recorrer páginas sin perder los filtros activos.
4. La tabla muestra **Folio**, **Categoría**, **Comuna**, **Prioridad**,
   **Estado**, **Fecha de creación** y **Acciones**. En la fila deseada, pulsa
   **Ver** para abrir el detalle del incidente.

### Consultar y gestionar el detalle de un incidente

En **Detalle del incidente** puedes revisar la información general, ubicación,
descripción, asignación activa e historial. Los controles administrativos
permiten actualizar el registro sin salir de la pantalla:

- **Cambiar estado:** en **Nuevo estado**, elige una transición disponible;
  escribe el motivo en **Observación** y pulsa **Confirmar cambio de estado**.
  La observación es obligatoria. Las transiciones disponibles dependen del
  estado actual: **Nuevo** → **En revisión** → **En atención** → **Resuelto**
  → **Cerrado**. Desde **Resuelto** también se puede volver a **En atención**.
- **Modificar prioridad:** elige un **Nivel 1** a **Nivel 5** en **Nueva
  prioridad** y pulsa **Guardar prioridad**. El nivel 1 es el mínimo y el nivel
  5 es crítico. La opción actual no se puede volver a seleccionar.
- **Asignar responsable:** si no hay una asignación activa, elige un
  administrador en **Responsable** y pulsa **Asignar responsable**. Para
  cambiarla, selecciona otro administrador en **Nuevo responsable** y pulsa
  **Reasignar responsable**. Si necesitas encontrar más candidatos, utiliza
  **Anterior**, **Siguiente** o **Actualizar candidatos**.

La pantalla informa si el cambio se confirmó o si hubo un error. Después de una
confirmación, el detalle y el historial se actualizan; no vuelvas a enviar una
acción que ya aparece confirmada.

### Buscar usuarios y cambiar un rol

1. Abre **Usuarios** para mostrar **Administración de usuarios**. La tabla
   muestra **Nombre**, **Correo electrónico**, **Teléfono**, **Rol vigente**,
   **Fecha de registro** y **Cambiar rol**.
2. En la fila de la persona, elige el rol nuevo en **Cambiar rol** y pulsa
   **Cambiar**.
3. Revisa el diálogo **Confirmar cambio de rol**, que identifica la cuenta y el
   rol de destino:
   - Pulsa **Cancelar** para cerrar el diálogo sin guardar.
   - Pulsa **Confirmar cambio** para aplicar el cambio.
4. Espera el mensaje de confirmación y verifica el valor actualizado en **Rol
   vigente**. Si la operación falla, la tabla conserva el rol anterior y muestra
   un error.
5. Si hay varias páginas, utiliza **Anterior** y **Siguiente** para recorrer la
   tabla.

Por seguridad, la interfaz no permite que un administrador se quite a sí mismo
el rol de Administrador.

En el despliegue de Kubero recorrido, la tabla no mostró **Buscar usuarios**,
**Filtrar por rol** ni **Limpiar filtros**; por lo tanto, esos pasos no están
disponibles allí. El selector de rol y el diálogo de confirmación sí
funcionaron.

## Diferencias observadas en el despliegue de Kubero

Estas observaciones corresponden al recorrido del 1 de diciembre de 2026 en
`https://ojociudadano.inf.uct.cl/`:

- **Nuevo reporte:** no se mostraron el selector GPS/manual ni el mapa manual.
  Al pulsar **Obtener mi ubicación**, el estado permaneció en
  **Obteniendo ubicación…** incluso con el permiso de ubicación concedido; no
  se pudieron crear reportes desde el formulario ni comprobar el modo manual.
- **Inicio de Ciudadano:** **Todos** y **Mis reportes** funcionaron. La búsqueda
  visible fue **Categoría o comuna** y el filtro fue **Estado**, con
  **Restablecer estado**. No aparecieron los filtros combinables de ciudad,
  comuna y categoría ni **Limpiar filtros**.
- **Mapa de incidentes:** se comprobaron los filtros de ciudad, comuna, estado
  y categoría, **Limpiar filtros**, el conteo y expansión del clúster, los
  marcadores de prioridad, el estado del incidente y **Ver detalle**.
- **Incidentes de Administración:** los cuatro filtros combinados y
  **Limpiar filtros** funcionaron. En la tabla, la acción visible fue **Ver**
  (no **Ver detalle**).
- **Usuarios:** no aparecieron los controles de búsqueda ni de filtro por rol.
  El cambio de rol y su diálogo de confirmación sí funcionaron; la cuenta
  Ciudadano de prueba fue devuelta a su rol **Ciudadano**.
- No se modificaron estado, prioridad ni asignación de incidentes: no se pudo
  crear un incidente propio de prueba y se evitó cambiar registros compartidos.

## 4. Si algo no funciona

- Si una pantalla ofrece **Reintentar**, úsalo después de comprobar la conexión.
- Si no aparecen resultados, revisa los filtros activos y usa **Limpiar
  filtros**.
- Si se deniega una acción administrativa, comprueba que la sesión corresponde
  a una cuenta con rol Administrador.
- No compartas tu contraseña. Las cuentas y credenciales de prueba deben
  utilizarse únicamente en un entorno de pruebas autorizado.
