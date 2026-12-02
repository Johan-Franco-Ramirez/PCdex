# Confirmaciones y protección de ensambles — 2 de diciembre de 2026

## Cambios

- El formulario del constructor marca como pendientes de guardar los cambios de piezas, presupuesto, perfil, nombre, piezas fijadas y propuestas generadas.
- Al navegar fuera del constructor, cambiar de ruta por hash, cerrar sesión o salir/recargar el navegador, se pide confirmación si hay cambios pendientes. Si se cancela, se conserva la vista y su estado.
- El aviso de navegación explica qué parte del formulario se perderá al salir y qué estado compartido de la sesión se conserva.
- Cargar otro ensamble pregunta antes de reemplazar cambios pendientes.
- Cambiar presupuesto/perfil o pieza fijada cuando ya hay una propuesta visible, cambiar de modo o generar otra propuesta pregunta antes de quitarla.
- Eliminar muestra el nombre, cantidad de piezas y si es borrador; la persona debe aceptar una confirmación explícita.
- Añadir piezas desde catálogo o cargar una recomendación del asistente también marca el ensamble de sesión como pendiente.
- Guardar o cargar un ensamble limpia el estado pendiente correspondiente.

## Archivos

- `frontend/src/pages/Builder/BuilderPersisted.tsx`: seguimiento de cambios, confirmaciones del constructor y eliminación contextual.
- `frontend/src/routes/AppRouter.tsx`: guarda de navegación, cierre de sesión, cambios de hash y advertencia antes de salir del navegador.

## Verificación

- `npm run build --prefix frontend`: compilación TypeScript/Vite correcta.
- Se reconstruyó únicamente el servicio frontend con Compose (`--no-deps`); frontend, backend y MySQL siguieron `healthy`. La página y el bundle respondieron `200`, y el bundle servido contiene los textos de confirmación.
- `git diff --check`: correcto; Git muestra un aviso de normalización CRLF/LF preexistente en `AuthForm.tsx`, no un error de diff.
- No se ejecutaron pruebas automatizadas; backend y MySQL no se reconstruyeron ni modificaron. Sin commit ni push.

## Uso

1. Cambia una pieza o el nombre de un ensamble y navega a otra sección: aparece una confirmación.
2. Cancela para volver al formulario sin perder el estado; acepta para continuar, sabiendo qué campos locales se reiniciarán.
3. En **Mis configuraciones privadas**, pulsa eliminar y revisa el nombre y cantidad antes de confirmar.
4. Carga otra configuración mientras hay cambios sin guardar: confirma que quieres reemplazarlos.

## Diálogos con identidad visual PCdex — 2 de diciembre

Las confirmaciones internas que usaban `window.confirm` se reemplazaron por un diálogo compartido con fondo oscuro, acento cian, tipografía de PCdex y botones de acción diferenciados. Se usa al salir del constructor por navegación, al cargar o borrar ensambles, al sustituir propuestas, al eliminar conversaciones y al desactivar componentes. Permite cancelar con Escape y mantiene foco accesible dentro del modal.

El aviso `beforeunload` del navegador sigue usando el diálogo nativo del navegador al cerrar o recargar la pestaña: los navegadores no permiten personalizar ese mensaje. El aviso de navegación dentro de PCdex ya usa el diálogo visual propio.

Compilación TypeScript/Vite correcta. Se reconstruyó solo el contenedor frontend; Compose lo reportó `healthy`. Backend y MySQL no se recrearon. No se ejecutaron pruebas automatizadas ni se hizo una comprobación manual de cada acción. Sin commit ni push.
