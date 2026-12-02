# Manual de usuario de Ojo Ciudadano Web

Esta guía describe los flujos vigentes de la plataforma web de **Ojo Ciudadano**
para los roles **Ciudadano** y **Administrador** (versión Sprint 3). Los nombres
en **negrita** corresponden a botones, campos y pantallas de la interfaz.

---

## 1. Crear una cuenta e iniciar sesión

### Crear una cuenta (`/registro`)

1. En **Acceso plataforma** (`/login`), selecciona **Regístrate aquí**.
2. En **Crear cuenta**, completa:
   - **Nombre completo** (obligatorio, 1 a 120 caracteres).
   - **Correo** (obligatorio, formato válido).
   - **Teléfono (opcional)** (7 a 15 dígitos; puede quedar vacío).
   - **Contraseña** (obligatoria, 6 a 128 caracteres) y **Confirmar contraseña**.
3. Revisa el indicador **Fortaleza de la contraseña** y los mensajes de validación en tiempo real antes de enviar.
4. Pulsa **Crear cuenta**. Si el registro es exitoso, verás el aviso de confirmación y regresarás a **Acceso plataforma** con el correo precargado. Si el correo ya existe, el sistema informa el conflicto (`409`).

El registro público asigna automáticamente el rol **Ciudadano**.

### Iniciar sesión (`/login`)

1. Escribe tu **Correo** y **Contraseña** y pulsa **Iniciar sesión**.
2. Según tu rol, la aplicación redirige a tu pantalla inicial:
   - **Ciudadano:** **Inicio** (`/`).
   - **Administrador:** **Inicio** (`/dashboard`).

---

## 2. Mi perfil y cierre de sesión (Ciudadano y Administrador)

### Administrar perfil y contraseña (`/perfil`)

1. En la barra lateral, selecciona **Mi perfil** o haz clic sobre tu bloque de usuario en la parte inferior de la barra.
2. En **Información personal**:
   - Modifica **Nombre** o **Teléfono** (deja el teléfono vacío si deseas eliminarlo).
   - **Correo electrónico** y **Rol de la cuenta** son de solo lectura.
   - Pulsa **Guardar cambios**. El nombre actualizado se refleja de inmediato en la interfaz sin perder sesión.
3. En **Cambiar contraseña**:
   - Ingresa **Contraseña actual**, **Nueva contraseña** (6 a 128 caracteres, distinta a la actual) y **Confirmar nueva contraseña**.
   - Pulsa **Cambiar contraseña**. Si la clave actual es incorrecta, la pantalla muestra el error sin cerrar tu sesión.

### Cerrar sesión

Pulsa **Cerrar sesión** al final de la barra lateral. Se eliminan las credenciales locales y se redirige a `/login` impidiendo volver a vistas protegidas con el botón Atrás.

---

## 3. Flujos del rol Ciudadano

Menú principal disponible: **Inicio**, **Nuevo reporte**, **Mapa de incidentes**, **Notificaciones** y **Mi perfil**.

### Consultar reportes y combinar filtros (`/`)

1. En **Inicio**, alterna entre **Todos** (reportes comunitarios) y **Mis reportes** (solo los creados por tu cuenta).
2. Usa el buscador para filtrar por texto y despliega la barra **Filtros de incidentes** para combinar:
   - **Ciudad** (filtra dinámicamente las comunas compatibles).
   - **Comuna**.
   - **Estado**.
   - **Categoría**.
3. Pulsa **Limpiar filtros** para restablecer los selectores manteniendo la vista activa (**Todos** o **Mis reportes**).
4. Recorre páginas con **Anterior** y **Siguiente**, o selecciona un reporte para abrir su detalle.

### Crear un reporte con GPS o ubicación manual y fotografías (`/reportes/nuevo`)

1. Selecciona **Nuevo reporte** desde la barra lateral o **Inicio**.
2. Completa **Título**, **Categoría** y **Descripción** en **Datos del incidente**.
3. En **Ubicación del incidente**, elige el modo:
   - **Ingresar manualmente (predeterminado):** selecciona **Comuna** (Región *La Araucanía*), ingresa **Dirección o punto de referencia** y el mapa geocodifica la ubicación automáticamente; además puedes **hacer clic en el mapa** (o usar **Seleccionar el centro del mapa**) para fijar o ajustar el marcador manualmente en cualquier punto dentro de La Araucanía.
   - **Usar mi ubicación actual (GPS):** concede el permiso de ubicación en el navegador para capturar latitud y longitud y completar la comuna automáticamente. Si la geocodificación inversa falla, el selector **Comuna** se habilita como respaldo manual; si el permiso GPS es denegado, la interfaz muestra el aviso y permite usar **Reintentar ubicación** o cambiar a modo manual.
4. Verifica o completa **Comuna**, **Dirección o punto de referencia** y **Sector o barrio** (**Región** es de solo lectura: *La Araucanía*).
5. Opcionalmente adjunta fotografías en **Fotografías opcionales** (JPEG, PNG o WebP, máximo 10 MB por archivo). Puedes previsualizarlas, quitarlas antes de enviar o reintentar si alguna falla.
6. Pulsa **Crear reporte** (solo se habilita cuando existen coordenadas válidas dentro de La Araucanía).

### Explorar el mapa territorial (`/mapa`)

1. Abre **Mapa de incidentes** desde la barra lateral.
2. Combina **Ciudad**, **Comuna**, **Estado** y **Categoría** en **Filtros del mapa**, o pulsa **Limpiar filtros**.
3. Los círculos agrupados (clústeres) indican cuántos incidentes contienen; haz clic o acerca el zoom para expandirlos en marcadores individuales.
4. La leyenda distingue la prioridad por color y símbolo: **Crítica** (`!!`), **Alta** (`!`), **Media** (`–`) y **Baja** (`↓`).
5. Haz clic en un marcador para ver su resumen y pulsa **Ver detalle** para abrir su ficha completa.

### Ver detalle del incidente y visor de evidencias (`/incidentes/:id`)

1. En **Detalle del incidente** puedes consultar descripción, ubicación, estado actual, prioridad, asignación e historial.
2. En **Fotografías del incidente**, haz clic en cualquier miniatura para abrir el **Visor de fotografías** a pantalla completa:
   - Navega con **Anterior** / **Siguiente** (o con `ArrowLeft` / `ArrowRight` cuando el zoom está en 100 %).
   - Ajusta la escala entre **100 % y 300 %** con **+**, **−** y **Restablecer zoom**. Cuando el zoom supera 100 %, las flechas permiten desplazarte sobre la imagen ampliada.
   - Pulsa **Cerrar** o `Escape` para volver al detalle (el foco regresa a la miniatura).

### Consultar y gestionar notificaciones (`/notificaciones`)

1. El contador rojo junto a **Notificaciones** en la barra lateral muestra las notificaciones pendientes y se actualiza periódicamente mientras la pestaña está visible.
2. Dentro de **Notificaciones**, alterna entre **Todas** y **No leídas**.
3. Pulsa **Marcar como leída** en un aviso individual o **Marcar todas como leídas** para actualizar el listado y el contador sin recargar la página.
4. Si la notificación está vinculada a un reporte, pulsa **Ver incidente** para ir directo a su ficha.

---

## 4. Flujos del rol Administrador

Menú disponible: **Inicio** (`/dashboard`), **Incidentes** (`/incidentes`), **Usuarios** (`/usuarios`), **Mapa de incidentes** (`/mapa`), **Notificaciones** (`/notificaciones`) y **Mi perfil** (`/perfil`).

### Panel y tabla administrativa de incidentes (`/dashboard` y `/incidentes`)

1. Al iniciar sesión, **Inicio** (`/dashboard`) presenta el panel operativo con buscador, la barra compartida **Filtros de incidentes** (**Ciudad**, **Comuna**, **Estado**, **Categoría** y **Limpiar filtros**), el listado de reportes y el **Mapa territorial**.
2. En **Incidentes** (`/incidentes`), combina **Ciudad**, **Comuna**, **Estado** y **Categoría** en **Filtros de incidentes**, o usa **Limpiar filtros**.
3. La tabla muestra **Folio**, **Categoría**, **Comuna**, **Prioridad**, **Estado**, **Fecha de creación** y **Acciones**. Pulsa **Ver detalle** en la fila deseada.

### Gestionar el detalle de un incidente (`/incidentes/:id`)

Desde la ficha del incidente puedes ejecutar las tres operaciones administrativas sin salir de la vista:

- **Cambiar estado:** selecciona una transición válida en **Nuevo estado**, ingresa una **Observación** (obligatoria) y pulsa **Confirmar cambio de estado**. Flujo permitido: **Nuevo** → **En revisión** → **En atención** → **Resuelto** → **Cerrado** (desde **Resuelto** se puede volver a **En atención**).
- **Modificar prioridad:** elige un nivel entre **Nivel 1** y **Nivel 5** y pulsa **Guardar prioridad**.
- **Asignar o reasignar responsable:** elige un administrador disponible y pulsa **Asignar responsable** o **Reasignar responsable** (puedes paginar o actualizar la lista de candidatos).

Tras confirmar cada cambio, el detalle y el historial se refrescan automáticamente manteniendo visible la información actual. Si falla la recarga posterior, aparece un aviso con **Reintentar actualización** sin reenviar el cambio.

### Buscar, filtrar usuarios y cambiar roles (`/usuarios`)

1. Abre **Usuarios** en la barra lateral.
2. Usa **Buscar usuarios** (por nombre o correo), **Filtrar por rol** (**Todos los roles**, **Administrador**, **Ciudadano**) y **Limpiar filtros**.
3. Para cambiar el rol de una cuenta, elige el rol destino en **Cambiar rol** y pulsa **Cambiar**.
4. En el diálogo **Confirmar cambio de rol**:
   - Pulsa **Cancelar** (o presiona `Escape`) para cerrar sin guardar.
   - Pulsa **Confirmar cambio** para aplicar el nuevo rol y actualizar la tabla.
5. Por seguridad, un administrador no puede quitarse su propio rol **Administrador**.

---

## 5. Solución rápida de problemas

- **Error de carga o conexión:** usa el botón **Reintentar** o **Reintentar actualización** disponible en la pantalla.
- **Lista vacía inesperada:** verifica si tienes filtros activos y pulsa **Limpiar filtros**.
- **Sesión expirada (`401`):** la aplicación limpia las credenciales y redirige a `/login` para iniciar sesión nuevamente.
- **Acceso denegado (`403`):** confirma que tu cuenta posee el rol **Administrador** para acciones de gestión; tu sesión permanecerá activa.
