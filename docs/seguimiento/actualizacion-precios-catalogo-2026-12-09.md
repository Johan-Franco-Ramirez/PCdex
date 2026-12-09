# Actualización de precios del catálogo — 9 de diciembre de 2026

## Alcance

Se aplicaron los 35 precios COP aportados por el usuario a los componentes existentes que no tenían precio en `backend/api/ejemplos/catalogo-verificado.json`. No se creó, eliminó ni renombró ningún componente y no se escribió en MySQL.

## Cambios

Cada componente actualizado recibió `estimatedPrice`, la tienda indicada como `priceSource` y la fecha de referencia `2026-12-09`. Los valores se registran como precios de referencia aportados, no como una cotización verificada automáticamente. Cuando la fuente aportada corresponde a una variante distinta (`SN7100`, `NV3` o `Lancool 217`), esa precisión se preserva en `priceSource`.

## Verificación

- El catálogo conserva 75 componentes.
- Los 35 registros actualizados tienen precio positivo y ya no quedan componentes sin precio en la fuente.
- `npm run validate:catalog:example` pasó desde `backend`: estructura válida, ocho categorías presentes y 75 ejemplos.

## Pendiente

La base MySQL local no se actualizó porque el backend continúa bloqueado por autenticación. Aplicar estos precios en una base existente requiere restaurar la credencial correcta y revisar el procedimiento de importación antes de escribir datos.
