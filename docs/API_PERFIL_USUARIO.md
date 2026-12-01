# Actualización del perfil del usuario autenticado

Contratos expuestos por el API Gateway para editar el perfil, cargar el avatar
y cambiar la contraseña (#325). Todas las operaciones requieren un JWT Bearer
válido y se aplican exclusivamente a la cuenta del claim `sub`; no aceptan un
`usuarioId` en la ruta ni en el cuerpo.

Base de las rutas: `/api/v1`.

## Editar nombre y teléfono

```http
PATCH /api/v1/usuarios/me
Authorization: Bearer <token>
Content-Type: application/json
```

El cuerpo debe incluir al menos un campo permitido. `nombre` y `telefono` son
opcionales; se conserva cualquier campo omitido.

```json
{
  "nombre": "Camila Soto Riquelme",
  "telefono": "+56987654321"
}
```

Reglas de entrada:

| Campo | Tipo y validación |
|---|---|
| `nombre` | Texto de 1 a 120 caracteres. Se eliminan espacios al inicio y al final; no puede quedar vacío. |
| `telefono` | Texto con 7–20 caracteres y 7–15 dígitos, admitiendo `+`, espacios, guiones y paréntesis. Enviar `null` o `""` elimina el teléfono. |

No se actualizan el correo ni los roles.

Respuesta `200 OK` (ejemplo):

```json
{
  "id": "b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a12",
  "nombre": "Camila Soto Riquelme",
  "email": "camila.soto@ojociudadano.cl",
  "telefono": "+56987654321",
  "avatar": null,
  "fechaRegistro": "2026-10-15T12:00:00.000Z",
  "roles": ["CIUDADANO"]
}
```

La respuesta no incluye contraseñas ni hashes.

## Subir o reemplazar el avatar

```http
POST /api/v1/usuarios/me/avatar
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

Enviar exactamente una imagen en el campo `avatar`. Se aceptan JPEG, PNG o
WebP, con tamaño máximo de 5 MB.

Ejemplo con `curl`:

```bash
curl -X POST "$API_URL/api/v1/usuarios/me/avatar" \
  -H "Authorization: Bearer $TOKEN" \
  -F "avatar=@./avatar.jpg;type=image/jpeg"
```

Respuesta `200 OK`:

```json
{
  "avatar": "/usuarios/me/avatar",
  "tipoMime": "image/jpeg",
  "tamanoArchivo": 184320
}
```

La ruta de `avatar` es relativa a `/api/v1`. Si falla la carga, se conserva la
referencia anterior del usuario.

### Consultar el avatar autenticado

```http
GET /api/v1/usuarios/me/avatar
Authorization: Bearer <token>
```

Devuelve el archivo binario de la imagen (`image/jpeg`, `image/png` o
`image/webp`) de la cuenta autenticada con cabeceras `X-Content-Type-Options:
nosniff` y `Content-Security-Policy: default-src 'none'`. Como requiere
`Authorization: Bearer <token>`, los clientes web deben solicitarlo mediante el
cliente HTTP autenticado (`responseType: 'blob'`), no directamente en un
atributo `<img src="...">` sin credenciales.

## Cambiar la contraseña

```http
PATCH /api/v1/usuarios/me/password
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "passwordActual": "ClaveActualFicticia1!",
  "nuevaPassword": "NuevaClaveFicticia456!"
}
```

Ambos campos son obligatorios; la nueva contraseña debe tener entre 6 y 128
caracteres y ser distinta de la actual. El servidor valida la contraseña
actual y almacena de forma segura el hash de la nueva.

Respuesta `200 OK`:

```json
{
  "message": "Contraseña actualizada correctamente."
}
```

## Errores esperados

| Código | Casos |
|---|---|
| `400 Bad Request` | Perfil sin campos, nombre o teléfono inválido, campos no permitidos, imagen ausente/múltiple/vacía o tipo/contenido de imagen no admitido; contraseña con formato inválido, actual incorrecta o nueva igual a la actual. |
| `401 Unauthorized` | Token Bearer ausente, inválido o expirado. |
| `404 Not Found` | La cuenta autenticada no existe, el usuario no tiene avatar cargado o el objeto ya no existe en Storage (`GET /usuarios/me/avatar`). |
| `413 Payload Too Large` | La imagen supera el máximo de 5 MB. |
| `502 Bad Gateway` | Error al almacenar o descargar el avatar desde Supabase Storage (`POST`/`GET /usuarios/me/avatar`). |
| `503 Service Unavailable` | El almacenamiento de avatares no está disponible temporalmente. |
| `500 Internal Server Error` | No fue posible persistir la referencia del avatar. |

## Verificación y colección Postman

Las rutas, DTO y respuestas aquí descritos corresponden a los controladores de
`auth-usuarios` y a sus rutas autenticadas en el API Gateway. La colección
Postman del Sprint 3 (#347) los verifica en
[`Ojo_Ciudadano_Sprint_3.postman_collection.json`](../web/backend/postman/Ojo_Ciudadano_Sprint_3.postman_collection.json):
la carpeta 7 cubre el registro y la carpeta 8 cubre la edición de nombre y
teléfono y el cambio de contraseña con una clave actual válida y una
incorrecta. Las instrucciones de ejecución están en el
[README de Postman](../web/backend/postman/README.md).
