# Registro de defectos — Sprint 3

Fecha de corte: 1 de diciembre de 2026

Seguimiento: BER-07 ([#355](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/355))

Fuentes: QA web ([#354](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/354)), revisión visual ([#344](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/344)), [PR #428](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/428) y [PR #443](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/443).

## Resumen

| Defecto | Severidad | Responsable de corrección | Estado | Verificación |
|---|---|---|---|---|
| [#429 — Nombres accesibles en Login](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/429) | Alta | `Barbara282005` (Issue asignada) | Cerrado | Aprobada según [PR #433](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/433); móvil y escritorio |
| Modal de cambio de rol: foco y tecla Escape | Media | Pendiente de asignación | Pendiente de registrar como Issue `bug` | No hay evidencia de una nueva ejecución; mantener abierto hasta registrar y verificar |

Las severidades usan el criterio de impacto del plan de pruebas web: alta cuando una barrera bloquea un flujo para un grupo de usuarios; media cuando afecta el uso o la accesibilidad de un control sin bloquear toda la función. No se asigna severidad crítica porque no se reportó una caída ni una vulnerabilidad de permisos.

## Defectos confirmados

### [#429 — Nombres accesibles ausentes en Login](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/429)

- **Flujo afectado:** iniciar sesión en `/login`.
- **Entorno y rol:** Web pública, Chromium, resoluciones de 390 y 1440 px, usuario sin sesión.
- **Pasos:** abrir `/login`; recorrer Correo y Contraseña con Tab; inspeccionar sus nombres en el árbol de accesibilidad y su asociación semántica con las etiquetas.
- **Esperado:** los controles se llaman “Correo” y “Contraseña”; cada etiqueta enfoca su campo.
- **Observado antes de corregir:** ambos campos tenían nombre accesible vacío y sus etiquetas visibles no estaban asociadas a los controles.
- **Evidencia inicial:** capturas `BER-07-login-390-etiquetas.png` y `BER-07-login-1440-etiquetas.png`, y registro `foco-y-rutas.json`, referenciados en la Issue #429.
- **Corrección y responsable:** Issue #429 asignada a `Barbara282005`; cambios y pruebas de regresión en [PR #433](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/433), fusionado.
- **Verificación del caso original:** PR #433 registra nombres accesibles correctos, foco al pulsar las etiquetas, estilos y validaciones conservados, y acceso probado en Chromium a 390 × 844 y 1440 × 900. Resultado: **aprobado**. Issue #429 cerrada.

### Modal de cambio de rol: el foco no se gestiona correctamente y Escape no cierra el diálogo

- **Issue:** no se encontró una Issue `bug` para este hallazgo en el registro consultado; PR #428 indica que su registro estaba pendiente. Se debe crear y vincular una Issue antes de considerar completo el seguimiento.
- **Flujo afectado:** confirmar o cancelar el cambio de rol de un usuario desde la gestión web.
- **Entorno y rol:** Web, pantalla de gestión de usuarios, rol Administrador. PR #428 informa auditoría en Chromium y validación de la gestión de usuarios; no identifica en el texto la resolución concreta en que se reprodujo este defecto.
- **Pasos disponibles:** abrir la gestión de usuarios; iniciar un cambio de rol para mostrar el diálogo; comprobar el foco al abrirlo y al recorrer sus controles; pulsar Escape.
- **Esperado:** el diálogo recibe y mantiene el foco, y Escape lo cierra sin enviar el cambio.
- **Observado:** el diálogo no recibe ni contiene correctamente el foco y no responde a Escape, según el hallazgo de la auditoría registrado en PR #428.
- **Evidencia:** PR #428 registra el hallazgo y dice que los pasos y evidencias se documentaron para BER-07, pero no incluye un enlace a esos archivos ni una Issue individual. No se incorpora evidencia no disponible en el repositorio.
- **Severidad:** Media. Afecta la navegación por teclado y el uso accesible del diálogo, pero no hay evidencia de que impida completar el cambio usando los controles visibles.
- **Responsable / estado:** corrección y asignación pendientes de confirmar. No se presume que #345 o su PR #434 hayan corregido este defecto: sus resultados publicados no verifican foco ni Escape.
- **Verificación posterior:** pendiente. Repetir los pasos originales en escritorio y teclado; registrar apertura, contención y retorno del foco, cierre con Escape, cancelación sin solicitud y confirmación sin regresiones.

## Hallazgos que no se clasifican como defectos confirmados

- En [Plan_Pruebas_Web_Roles.md](Plan_Pruebas_Web_Roles.md), `CP-WEB-11` quedó bloqueado por falta de un incidente con varias fotografías; `CP-WEB-13` y `CP-NEG-05` quedaron parciales por criterios que no se pudieron observar o documentar. El propio registro indica que no se observó un fallo funcional confirmado. No convertir estas limitaciones de datos/evidencia en Issues `bug` sin reproducir una discrepancia.
- [PR #443](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/443) enumera flujos que no pudo verificar en el despliegue Kubero por limitaciones del entorno o de los datos de prueba. Se mantienen como no verificados, no como defectos reproducidos.

## Resumen para el Pull Request de BER-07

- [#429](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/issues/429) — **Alta**, cerrada; corrección integrada por [PR #433](https://github.com/Ojo-Ciudadano/Ojo_Ciudadano_Proyecto/pull/433); verificación en móvil y escritorio aprobada según la evidencia publicada en ese PR.
- Modal de cambio de rol — **Media**, pendiente de Issue `bug`, asignación y nueva verificación; no declararlo corregido.
- Los casos parciales o bloqueados de QA y las limitaciones del despliegue se conservan como no verificados, no como defectos confirmados.

## Pendiente para completar BER-07

1. Crear la Issue `bug` del defecto de foco/Escape con el flujo, entorno exacto, rol, pasos, resultados y evidencia enlazada; asignar responsable y vincularla a #355.
2. Confirmar con el equipo quién corregirá el defecto y actualizar aquí el enlace, estado y severidad si cambia la evaluación de impacto.
3. Repetir el caso original después de la corrección y enlazar la evidencia de la nueva ejecución antes de marcarlo como cerrado.
