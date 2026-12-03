# Mejoras de marca y distribución del constructor

**Fecha:** 3 de diciembre de 2026
**Rama:** `mejoras-interfaz`

## Objetivo

Usar las imágenes oficiales ya presentes en `frontend/public` y hacer que las propuestas de los constructores automático y mixto sean visibles sin desplazarse al final de una lista extensa.

## Cambios realizados

- `frontend/index.html`: el favicon ahora usa `/logo-pcdex-icon.png`.
- `frontend/public/logo-full-pcdex-transparente.png`: variante del logo horizontal con canal alfa, preparada para integrarse con fondos oscuros. Se conserva el archivo original `logo-full-pcdex.png`.
- `frontend/src/components/layout/Brand.tsx`: el componente de marca muestra la variante transparente y acepta una variante de icono.
- `frontend/src/routes/AppRouter.tsx`: el centro de la ilustración de acceso usa la variante de icono.
- `frontend/src/components/layout/layout.css`: tamaños del logo horizontal en cabecera, pantallas de acceso y vista móvil; tamaño del icono en la ilustración.
- `frontend/src/pages/Builder/BuilderPersisted.tsx`: la propuesta se muestra inmediatamente después de elegir modalidad, antes del formulario; el listado de componentes sin precio queda dentro de un panel desplegable. Sus filtros y la opción de fijar piezas en modo mixto se conservan.
- `frontend/src/pages/Builder/builder.css`: panel plegable, foco visible y rejilla adaptable para las tarjetas de la propuesta.

## Estado y comprobación

**Implementado, pendiente de prueba:** el código y los recursos referenciados están en la rama local. Se confirmó que la nueva imagen PNG tiene canal alfa; Vite sirve el PNG y el módulo de marca con HTTP 200; el original se conserva. No se ejecutaron compilación, lint ni pruebas. Falta revisar el resultado visual dentro del navegador.

No se cambió el backend ni la base de datos. Las mejoras siguen sin commit propio; el pull creó el merge local `a9dbac5`. No se hizo push y no se publicó el sitio.

## Siguiente paso

Compilar el frontend y revisar en navegador escritorio y móvil que las imágenes carguen bien, que el favicon se vea y que generar una propuesta automática o mixta la deje visible en la parte superior del constructor.
