# Constructores automático y mixto — 29 de noviembre de 2026

## Alcance implementado

Se conectó la generación que ya existía en la API con la pantalla persistida del constructor y se añadió el modo mixto. El modo automático propone una configuración completa; el mixto conserva los componentes elegidos por la persona y busca el resto. Ambos usan el catálogo y el motor determinista de compatibilidad existentes. No incorporan IA ni guardan la propuesta automáticamente.

En la página del constructor se puede elegir entre armado manual, automático y mixto. La propuesta presenta componentes, precio estimado, total frente al presupuesto, reglas de compatibilidad y advertencias. Desde el resultado, la persona puede usar la acción existente para guardar el ensamble privado.

## Contrato de generación

Las dos rutas requieren sesión autenticada y el control CSRF existente:

| Método y ruta | Cuerpo | Resultado |
|---|---|---|
| `POST /api/v1/builds/generate` | `{ "presupuesto": 6000000, "uso": "gaming" }` | Propuesta automática con ocho categorías. |
| `POST /api/v1/builds/mixed` | `{ "presupuesto": 6000000, "uso": "gaming", "componente_ids_fijos": ["cpu-1"] }` | Propuesta completa que conserva cada ID fijado. Se exige al menos uno. |

Perfiles admitidos: `gaming`, `estudio`, `trabajo`, `oficina` y `diseño`. El cuerpo se valida con los validadores compartidos. La selección mixta falla con un mensaje claro si un ID no existe o está inactivo, se fijan dos piezas de una categoría, falta el precio de una pieza fijada, el costo fijo supera el presupuesto o no hay combinación que complete las categorías sin rebasarlo.

Los candidatos sin precio no cuentan como opciones que permitan demostrar que el total cabe en el presupuesto. Se conserva la heurística determinista por perfil/precio y el límite de búsqueda ya documentado. La salida advierte que los precios no son cotizaciones actuales y que el precio mayor no garantiza mejor rendimiento; los precios marcados como demostrativos se identifican.

## Archivos

- `backend/src/modules/builds/builds-generation.service.ts`: genera configuraciones automáticas y mixtas; valida piezas fijadas, presupuesto, precios y límites.
- `backend/src/modules/builds/builds.routes.ts`: agrega la ruta mixta autenticada.
- `backend/tests/builds-generation.test.ts`: prueba perfiles, conservación de piezas y errores de entrada/datos.
- `backend/tests/api-v1.test.ts`: prueba el flujo HTTP con Prisma simulado, autenticación y CSRF.
- `frontend/src/pages/Builder/BuilderPersisted.tsx`: incorpora selector de modos, controles de selección fija y presentación del resultado.
- `frontend/src/pages/Builder/builder.css`: estilos del selector.
- `frontend/src/services/api.ts`: tipo de respuesta de generación.
- `frontend/scripts/functional.spec.ts`: prueba Playwright del constructor con sesión, catálogo, generación y persistencia simulados; actualiza el smoke test de desconexión según el estado que renderiza la interfaz.
- `frontend/playwright.config.ts`: arranque local de Vite para E2E y opción de usar el navegador local mediante `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

## Comprobaciones realizadas

Confirmado en esta sesión:

- La carpeta local `frontend/node_modules/lucide-react` estaba incompleta aunque su `package.json` y lockfile marcaban la misma versión. El tarball oficial `lucide-react@1.65.0` contiene los puntos de entrada y declaraciones faltantes; su integridad SHA-512 coincide con el lockfile. Se extrajo solo sobre esa dependencia generada en `node_modules`; no cambiaron `package.json` ni `package-lock.json`.
- `backend`: `npm run typecheck` pasó.
- `backend`: `npm run build` pasó.
- `backend`: `npm test` pasó (3 pruebas).
- Backend: las pruebas seleccionadas `builds-generation.test.ts` y `api-v1.test.ts` pasaron (6 pruebas); usaron Prisma simulado y servidor HTTP temporal local, sin escritura a MySQL.
- `frontend`: `npm run build`, `npm run lint` y `npm test` pasaron.
- `frontend`: Playwright pasó 2 pruebas de navegador (desconexión/entrada restringida y constructor automático/mixto) y omitió el recorrido real de cuentas porque modifica una base de datos. El test nuevo intercepta las rutas API y usa sesión, catálogo, generación y guardado simulados: comprobó ocho categorías, rechazo de presupuesto insuficiente, conservación del CPU fijado y que guardar no sucede hasta pulsar el botón.
- La prueba E2E simuló la sesión autenticada en el cliente; no verifica el inicio de sesión contra el backend real.
- El test de integración real no pudo ejecutarse: `docker ps` informó que no encuentra el pipe `dockerDesktopLinuxEngine`, y `docker compose --env-file .env.mysql ps` informó que `.env.mysql` no está en la raíz. No se abrió Docker, no se reconstruyeron servicios y no se usó MySQL normal.
- No se ejecutaron operaciones de Git para agregar, confirmar, fusionar, descargar o publicar cambios.
- No se creó ninguna tarea en Jira.

## Límites y siguiente trabajo

La elección automática es una heurística, no un optimizador de rendimiento ni un sistema de IA. La compatibilidad solo puede ser tan completa como los datos y reglas disponibles. El paquete quedó reparado solo en la instalación local; otros equipos deben reinstalar dependencias desde el lockfile y comprobar su extracción. Para completar la validación integrada falta iniciar Docker con la configuración local correcta y probar frente a API/MySQL aislados, con sesión de prueba y permisos de escritura limitados. Antes de usar datos reales, validar ejemplos actuales del catálogo, especialmente precios, IDs y compatibilidad. La persistencia en base real no fue probada.

### Jira propuesto — preparado localmente, no creado

**Título:** Completar validación del constructor automático y mixto en el entorno integrado.

**Descripción:** Restaurar el build tipado del frontend, reconstruir el entorno local y verificar ambos modos desde la interfaz con sesión autenticada, incluyendo presupuesto insuficiente, componente fijado y guardado voluntario del resultado.

**Pasos:** revisar por qué falta la declaración de `lucide-react` en la instalación; ejecutar compilación y lint; levantar servicios de desarrollo sin borrar el volumen; probar API y UI con una base aislada o previamente respaldada; registrar capturas y respuestas saneadas.

**Criterios de aceptación:** compilan backend y frontend; modo automático presenta ocho categorías y respeta presupuesto; modo mixto mantiene todos los IDs fijados y completa categorías; errores de precio/datos se explican; guardar el resultado solo ocurre al solicitarlo; pruebas no alteran la base productiva/local normal.

**Dependencias:** decisión del equipo sobre la fuente confiable de precios y entorno aislado para el recorrido completo.
