# Contrato de edición de perfil en Android (#288)

El PR #413 incorporó `PATCH /api/v1/usuarios/me` a `integration`. La
solicitud autenticada puede incluir `nombre`, `telefono` o ambos. Al
omitir un campo se conserva el valor existente. El servidor admite
`null` o una cadena vacía para eliminar el teléfono, y Android envía
la cadena vacía cuando el usuario borra un número registrado.

El endpoint devuelve HTTP 200 con el perfil confirmado. Android usa
esa respuesta para actualizar el perfil y guardar el nombre y teléfono
en la sesión cifrada. El guardado compara la identidad y generación
de la sesión que inició la petición antes de persistir la respuesta.
