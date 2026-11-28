# Plan de integración y prompt de continuidad — PCdex

Estado observado el 25 de noviembre de 2026. Comprobarlo de nuevo antes de actuar: otros colaboradores pueden actualizar GitHub y los archivos locales pueden cambiar.

## Dónde está el trabajo

- Carpeta de VS Code: `carpeta oficial abierta en VS Code`, rama `feature/backend-api`, HEAD `316bd00`. El remoto configurado es `https://github.com/Johan-Franco-Ramirez/PCdex.git`.
- En la última consulta local, `origin/main` apuntaba a `a522222` y `origin/feature/backend-api` a `316bd00`: un commit exclusivo de la rama y 22 de main. Esta cuenta excluye cambios sin commit y las referencias pueden estar desactualizadas hasta el siguiente fetch.
- En VS Code se observaron 120 rutas preparadas, 20 con cambios sin preparar y siete sin seguimiento. Las cifras se solapan: una ruta puede estar en más de una categoría. No hay conflictos activos en esa carpeta; eso no significa que ya se haya integrado main.
- Copia `pull-pcdex-aislado`: pull iniciado desde `316bd00` hacia `a522222`, con 27 rutas en conflicto al momento de redactar. Contiene propuestas y pruebas aisladas; no copiarla encima del proyecto oficial.
- Copia `revision-integracion-pcdex`: conserva una instantánea de trabajo local tomada antes de cambios posteriores en la carpeta de VS Code. Comparar ambas antes de incorporar archivos.

## Reglas para resolver conflictos

1. Revisar `git status`, las versiones de ambos lados y los cambios no preparados antes de editar. Guardar una copia recuperable del trabajo y conservar el índice original; no usar `reset --hard`, `clean`, borrados recursivos ni sobrescrituras indiscriminadas.
2. Evaluar cada archivo por función. No seleccionar todo local ni todo main: documentar qué comportamiento aporta cada lado, qué se conserva y qué pruebas lo comprueban. Mantener documentación histórica y reconocer si una prueba usa simulaciones.
3. Prioridades del usuario: conservar catálogo local de 75 componentes, categorías, especificaciones, imágenes y referencias; conservar motor determinista y ensambles locales. Incorporar favoritos y funciones de usuario de main, manteniendo cuentas existentes, Google, verificación de correo y segundo factor compatibles y probados. No inventar precios, características ni equivalencias por nombre.
4. Autenticación: conservar controles de sesión y CSRF, los dos formatos históricos de huella, cuentas solo Google y datos de segundo factor. Distinguir el código de verificación de correo de OAuth de Google. No copiar sesiones o tokens entre formatos como si fueran equivalentes.
5. Datos: el MySQL local observado tiene 75 componentes y 19 tablas; el esquema experimental tiene dos familias de tablas. Coexistencia no significa que las cuentas, favoritos, ensambles o componentes estén conciliados. Los puentes candidatos son parciales y no se ejecutan en la base real. Comparar identidades, referencias y límites de campos antes de cualquier traslado.
6. Nunca aplicar a una base de trabajo migraciones potencialmente destructivas sin identificar exactamente destino, respaldo recuperable comprobado y autorización específica. No usar `prisma migrate reset`, `db push --accept-data-loss`, `DROP DATABASE` ni `docker compose down -v`. Probar con bases temporales y restauraciones aisladas.
7. No mostrar, copiar al chat, añadir a Git ni publicar archivos `.env` privados, respaldos, claves, cookies, códigos o datos personales. Los `.env.example` son plantillas y deben revisarse para que solo contengan ejemplos. Mantener las variables existentes sin imprimir sus valores. No sustituir claves existentes a la ligera.
8. Conciliar `package.json` con `package-lock.json`; no ejecutar `npm ci` sobre la instalación principal sin evaluar el impacto. Hay 104 archivos de `backend/node_modules` rastreados en el estado revisado; ignorarlos no los retira del historial ni del índice automáticamente. Tratar su saneamiento por separado y conservar la instalación local.
9. No marcar como resuelto un conflicto hasta revisar sus dependencias y ejecutar las pruebas pertinentes. No hacer push forzado, reescribir historia compartida, publicar secretos ni cerrar el PR antes de verificar el resultado.

## Orden de trabajo

1. **Revisar referencias y proteger el estado:** comparar el HEAD y estado actual de VS Code con las copias, crear una instantánea recuperable que excluya secretos, y ejecutar un fetch sin modificar archivos. Registrar referencias antes y después y comprobar el PR #13 en GitHub.
2. **Base y migraciones:** definir un esquema final coherente y un puente completo de cuentas, componentes, favoritos y ensambles con detección de colisiones y sin pérdidas. Revisar historiales de ambas ramas. Ensayar desde main y desde una restauración de la base local; comprobar tablas, relaciones, historial y datos. Preparar el cambio real para revisión antes de pedir autorización específica si puede perder datos.
3. **Autenticación y perfil:** integrar registro, códigos de correo, OAuth, sesión, cierre, reautenticación y TOTP. Probar expiración, código repetido, aislamiento entre usuarios y CSRF. Diferenciar pruebas con Google/correo simulados de pruebas reales.
4. **Catálogo y motor:** preservar los 75 registros locales y especificaciones; integrar las mejoras de main con pruebas de IDs, variantes y datos incompletos. Mantener motor determinista separado de IA y conservar advertencias de BIOS, fuente, conectores y medidas.
5. **Ensambles, favoritos y frontend:** integrar persistencia y propiedad por usuario; proteger constructor y operaciones privadas sin sesión. Verificar guardado, carga, cierre, favoritos y navegación, además de enlaces a tiendas que indican disponibilidad y precios no garantizados.
6. **Configuración y documentación:** conciliar Prisma, Docker, archivos de ejemplo, dependencias, tests y documentación. No sustituir el proveedor MySQL ni tocar credenciales. Actualizar índice, estado, bitácora y tareas Jira propuestas.
7. **Verificación:** compilar ambos servicios; ejecutar pruebas unitarias, API, seguridad y navegador apropiadas, incluyendo MySQL aislado y restauración; contrastar los 75 componentes. Evaluar Google y correo reales solo cuando estén configurados, sin compartir códigos o secretos. Revisar `git diff --check`, archivos nuevos y el contenido completo preparado.
8. **Traslado a VS Code:** comparar cada cambio aislado con el archivo actual de la carpeta oficial, aplicar la integración revisada preservando cambios posteriores y repetir las pruebas. No copiar carpetas enteras sobre el trabajo existente.
9. **Git y equipo:** decidir commits coherentes, revisar exactamente lo que entra en cada uno y confirmar que no haya secretos ni respaldos. Cuando el árbol y los cambios estén protegidos, integrar la referencia actual de main según la estrategia verificada; comprobar otra vez el estado y las pruebas. Solo después preparar `add`, commits y push sin forzar, revisar el PR y su CI. No asumir que un pull por sí solo resuelve los conflictos.

## Prompt reutilizable para continuar

```text
Actúa como colaborador senior de PCdex. Continúa la integración descrita en
docs/seguimiento/plan-git-pcdex-2026-11-25.md y en los registros enlazados.
Primero comprueba el estado real de la carpeta de VS Code, las copias aisladas,
las referencias de Git y las instrucciones AGENTS.md; la fecha y los conteos del
plan son históricos. No leas ni muestres contenido de credenciales.

Resuelve por etapas todos los conflictos y funciones pendientes, conservando
los cambios de la versión local y las mejoras útiles de main según las reglas
del plan. Mantén el catálogo local y la compatibilidad determinista; integra
cuentas, favoritos, sesiones, correo, Google y ensambles sin pérdida ni
equivalencias inventadas. Comprueba las dos rutas de migración y el traslado
completo de datos en MySQL aislado con respaldo recuperable; no modifiques la
base real mediante una migración que pueda perder datos sin autorización
específica posterior a identificar destino y comprobar el respaldo.

Conserva cada cambio probado y trasládalo progresivamente a la carpeta oficial
solo después de comparar su versión actual y sus dependencias. No sobrescribas
cambios del usuario, no expongas secretos ni hagas reset --hard, clean, push
forzado o cambios destructivos. No cierres el PR ni publiques automáticamente.
Compila y ejecuta las pruebas pertinentes; distingue simulaciones de pruebas
reales. Actualiza índice, estado y bitácora; registra decisiones, resultados,
pendientes y tareas Jira propuestas. Continúa hasta dejar el trabajo revisable
y, al finalizar, explica con exactitud qué se probó y si está listo para pull,
add, commit, push y PR. Si surge un bloqueo real, informa cuál es y conserva
todo el trabajo realizado.
```

## Jira propuesto, no creado

**Integrar datos y compatibilidad de main y feature.** Pasos: auditar identidades y componentes, diseñar y probar el puente en bases aisladas, integrar autenticación y motor, resolver conflictos y validar CI. Criterios: registros y relaciones se conservan, duplicados se revisan, pruebas y compilaciones pasan, no hay secretos en el conjunto a publicar. Dependencias: respaldo restaurable y decisión revisada para cualquier migración riesgosa.


## Continuación verificada — 25 de noviembre

La prueba API v1 de VS Code pasó sus tres casos con Prisma simulado, incluida la comprobación de que la generación requiere sesión. Se preparó y probó en MySQL temporal la edición del nombre propio de perfil con sesión y CSRF; el módulo se trasladó al backend de VS Code, sin interfaz conectada ni reemplazo del contenedor activo. En la copia aislada se registró el esquema dual como resolución provisional de Prisma y tres migraciones candidatas; se repitieron las pruebas con datos ficticios y una restauración temporal, conservando 75 componentes y las 18 tablas anteriores. El esquema dual no unifica los datos y no debe desplegarse todavía. Quedan 26 conflictos. Cambio de correo, contraseña, reautenticación, frontend, conciliación de ensambles y revisión de secretos siguen pendientes. Google y correo se probaron con proveedores simulados; no se cambió la base real.
