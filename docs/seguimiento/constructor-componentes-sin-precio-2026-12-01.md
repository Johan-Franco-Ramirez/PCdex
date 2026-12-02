# Componentes sin precio en constructores — 1 de diciembre de 2026

## Cambio realizado

Los modos automático y mixto del constructor muestran un catálogo consultable de componentes que no tienen precio estipulado. La lista permite buscar por nombre, marca o categoría, filtrar por categoría y revisar la imagen, marca y descripción del componente. Ahora esas piezas también pueden participar en las propuestas: el generador prioriza combinaciones compatibles con precios conocidos y puede recurrir a componentes sin precio si son necesarios para completar una combinación compatible dentro del subtotal conocido.

En el modo mixto, se pueden fijar desde la lista o el selector. Si una propuesta incluye piezas sin precio, la API devuelve `total: null`, `subtotal_conocido`, `presupuesto_verificable: false`, un diagnóstico `UNVERIFIED` y la advertencia **“Presupuesto no verificable: hay componentes sin precio.”** El frontend muestra el subtotal conocido, no presenta un total como si fuese completo y permite guardar el resultado como borrador privado.

Los precios desconocidos se mantienen como `null` en el adaptador del catálogo y en las capturas de componentes. Los cálculos suman solo precios conocidos. La base conserva su columna histórica `PcBuild.total` como subtotal conocido, pero la vista API devuelve `total: null` si falta al menos un precio y separa el subtotal. Así no se requiere una migración de datos para guardar borradores parciales.

## Archivos modificados

- `backend/src/modules/builds/builds-generation.service.ts`: permite candidatos sin precio, suma solo importes conocidos y emite subtotal, marca de verificación y diagnóstico.
- `backend/src/modules/builds/builds.service.ts`, `backend/src/app.ts`, `backend/src/services.ts` y `backend/src/modules/chat/chat.knowledge.ts`: conservan subtotal en borradores, devuelven total no disponible, marcan `UNVERIFIED` y no usan nulos como precio cero, tampoco en el contexto del asistente.
- `frontend/src/pages/Builder/BuilderPersisted.tsx`, `frontend/src/services/api.ts`, `frontend/src/services/catalog.ts`, `frontend/src/types/hardware.ts` y `frontend/src/pages/Comparison/StoresPage.tsx`: representan precios nulos, muestran subtotal/advertencia y habilitan fijar componentes sin precio en modo mixto.
- `backend/tests/builds-generation.test.ts` y `frontend/scripts/functional.spec.ts`: actualizan casos de generación y recorrido de navegador para precios nulos y borradores parciales.
- `docs/README.md` y `docs/seguimiento/README.md`: enlaces al presente registro.
- `docs/seguimiento/estado-proyecto.md` y `docs/seguimiento/bitacora.md`: actualización del estado y registro de la intervención.

## Comprobaciones y límites

## Validación y ejecución — 1 de diciembre de 2026

Después, a petición del usuario, se ejecutaron las verificaciones pendientes y se dejó el proyecto en marcha:

- Backend `typecheck` y `build`: pasaron.
- Prueba focalizada `builds-generation.test.ts`: 3/3 pasaron, incluyendo generación automática y mixta con precios nulos.
- Prueba HTTP `api-v1.test.ts`: 3/3 pasaron con Prisma simulado. Se ajustó su mock para interpretar el filtro `OR` con precio conocido o nulo.
- Suite backend `npm test`: 3/3 pasaron.
- Frontend `build` y `npm test`: pasaron.
- Playwright del constructor automático/mixto: 1/1 pasó con Edge y API simulada; comprobó subtotal, advertencia, fijación sin precio y guardado de borrador.
- Compose reconstruyó e inició los servicios. MySQL, backend y frontend reportaron `healthy`. La comprobación HTTP informó frontend 200, readiness `ready`, 75 componentes y 35 componentes sin precio.

El contenedor MySQL había terminado antes con código 137 después de `docker compose stop`; al volver a arrancar se reportó saludable y el catálogo conservó 75 registros. No se ejecutaron migraciones, se borraron volúmenes ni se hicieron escrituras manuales en la base. Las pruebas API/Playwright usaron simulaciones; la comprobación de la base fue de solo lectura.

Durante las construcciones, `npm ci` reportó 5 vulnerabilidades en backend (4 altas y 1 crítica) y 14 en frontend (9 moderadas, 4 altas y 1 crítica). No se ejecutó `npm audit fix`.

`git diff --check` pasó. No se creó commit ni se publicó la rama.

## Pendiente

Pendiente: probar autenticación real y guardar/recuperar desde MySQL un borrador con componentes sin precio. La prueba Playwright actual simula respuestas API y la comprobación contra la base fue solo de lectura.
