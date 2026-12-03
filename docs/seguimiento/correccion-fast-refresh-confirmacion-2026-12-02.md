# Corrección de Fast Refresh en las confirmaciones — 2 de diciembre de 2026

## Problema

La validación automática del PR #18 falló durante `npm run lint --prefix frontend`. ESLint marcó `react-refresh/only-export-components` en `ConfirmationDialog.tsx`: el archivo exportaba el componente `ConfirmationProvider` y el hook común `useConfirmation`. El backend pasó; al detenerse lint, GitHub omitió el build y las pruebas posteriores del frontend y la verificación de Docker Compose.

## Cambio

Se trasladaron `ConfirmationContext`, los tipos `ConfirmOptions`/`ConfirmAction` y el hook `useConfirmation` a `confirmation-context.ts`. `ConfirmationDialog.tsx` conserva el componente `ConfirmationProvider` e importa de allí el contexto y los tipos. Se actualizaron los imports del hook en el router, constructor, chat y administración. El comportamiento del diálogo no cambia.

## Verificación

En la rama `corregir-fast-refresh-confirmacion`, basada en `origin/main` (`c32be20`), pasaron:

- `npm run lint --prefix frontend`
- `npm run build --prefix frontend`
- `npm test --prefix frontend`
- `npm run test:store-links --prefix frontend`

La prueba de frontend mostró una advertencia de configuración npm `global-ignore-file`; el comando terminó correctamente. No se modificó backend ni base de datos. La rama todavía no se ha publicado; queda pendiente autorización del usuario para hacer push.
