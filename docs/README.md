# Documentación de PCdex

La guía de Docker reúne la dirección de uso diario, las pruebas de acceso con Google y Ollama, y la recuperación de Nginx al cambiar la IP de la API. [Configuración y resultados](seguimiento/correccion-docker-frontend-urls.md).

Esta carpeta organiza el conocimiento técnico y la evolución del proyecto. Los documentos describen lo observado en los archivos y las tareas realizadas; las decisiones pendientes se identifican expresamente.

Los documentos oficiales se encuentran en esta carpeta. Los registros de trabajo, diagnósticos y guías técnicas están agrupados en [seguimiento](seguimiento/README.md).

Las imágenes de apoyo y diagramas están agrupadas en la carpeta `image`.

| Documento | Contenido |
|---|---|
| [MySQL Workbench paso a paso](seguimiento/guia-workbench-paso-a-paso.md) | Conexión a la base existente y traducción de la interfaz. |
| [Análisis de Google y rama remota](seguimiento/analisis-login-google-2026-11-17.md) | Diferencias de autenticación, configuración y plan de integración. |
| [API v1](seguimiento/api-v1-catalogo-compatibilidad-generacion.md) | Contrato, reglas, pruebas y puesta en marcha del catálogo y generador. |
| [Auditoría final de PCdex](seguimiento/auditoria-final-pcdex.md) | Diagnóstico completo, correcciones, pruebas reales, estado Docker/local y calificación final. |
| [Rediseño del chatbot IA y recomendaciones](seguimiento/mejora-chatbot-recomendaciones-pcdex.md) | Widget flotante, corrección del composer responsive, motor determinístico, iGPU, pruebas reales y evaluación. |
| [Finalización visual del catálogo](seguimiento/catalogo-imagenes-final.md) | Manifiesto verificable de los 75 componentes, activos WebP transparentes `600×600`, pruebas y despliegue frontend. |
| [Chatbot IA e integración](seguimiento/chatbot-ia-e-integracion-2026-11-28.md) | Arquitectura del asistente PCdex AI, persistencia en MySQL y correcciones integrales. |
| [CAPTCHA y mapa de validaciones — 2 de diciembre](seguimiento/captcha-y-validaciones-2026-12-02.md) | Integración de Turnstile en login, configuración segura y auditoría priorizada de validaciones. |
| [Auditoría de preparación para despliegue — 2 de diciembre](seguimiento/auditoria-preparacion-despliegue-2026-12-02.md) | Bloqueadores de producción, datos confirmados localmente y secuencia de preparación. |
| [Arranque y verificación local — 2 de diciembre](seguimiento/diagnostico-arranque-2026-12-02.md) | Docker, salud de servicios, HTTP, catálogo, CAPTCHA, suites locales y alcance de la prueba E2E. |
| [Recuperación de contraseña — 2 de diciembre](seguimiento/recuperacion-contrasena-2026-12-02.md) | Flujo implementado y migración aplicada localmente; SMTP y recorrido real pendientes de comprobar. |
| [Confirmaciones y protección de ensambles — 2 de diciembre](seguimiento/confirmaciones-y-proteccion-ensambles-2026-12-02.md) | Protección contra pérdida de trabajo con diálogos propios de PCdex para navegación, ensambles, conversaciones y administración. |
| [Verificación en dos pasos para usuarios — 2 de diciembre](seguimiento/verificacion-dos-pasos-2026-12-02.md) | TOTP voluntario de seis dígitos en cuentas normales y requisito conservado para administradores; compilado, pendiente de recorrido funcional. |
| [Asignación de cuenta administradora — 2 de diciembre](seguimiento/asignacion-administrador-supportpcdex-2026-12-02.md) | Rol `ADMIN` asignado a la cuenta solicitada; acceso final pendiente de configurar TOTP en el próximo inicio de sesión. |
| [Estado del proyecto](seguimiento/estado-proyecto.md) | Tecnologías, estructura y límites de lo verificado. |
| [Inventario actual y pendientes](seguimiento/inventario-actual-y-pendientes.md) | Funciones, estructura, datos, Docker y próximos pasos. |
| [Análisis de migración a MySQL](seguimiento/analisis-migracion-mysql.md) | Dependencias de SQL Server, opciones Docker y plan de transición. |
| [Implementación MySQL](seguimiento/migracion-mysql-implementacion.md) | Cambios, arranque, pruebas realizadas y validaciones pendientes. |
| [Persistencia de cuentas](seguimiento/persistencia-cuentas-mysql.md) | Verificación paso a paso del registro y del volumen MySQL. |
| [Bitácora](seguimiento/bitacora.md) | Cambios por fecha, motivo, comprobaciones y pendientes. |
| [Corrección de Fast Refresh en las confirmaciones — 2 de diciembre](seguimiento/correccion-fast-refresh-confirmacion-2026-12-02.md) | Causa del fallo de lint del PR y comprobaciones de la corrección local. |
| [Docker: diagnóstico](seguimiento/docker-diagnostico.md) | Estado comunicado, significado de los resultados y pasos de diagnóstico. |
| [Habilitación del proyecto normal — 28 de noviembre](seguimiento/habilitacion-proyecto-normal-2026-11-28.md) | Migraciones, catálogo, ajustes de Compose y comprobaciones del arranque integrado. |
| [Constructores automático y mixto — 29 de noviembre](seguimiento/constructores-automatico-mixto-2026-11-29.md) | Alcance, contrato, validaciones y estado de pruebas de ambos constructores. |
| [Componentes sin precio en constructores — 1 de diciembre](seguimiento/constructor-componentes-sin-precio-2026-12-01.md) | Participación en propuestas con subtotal conocido, presupuesto no verificable y guardado como borrador. |
| [Diagnóstico de ejecución — 30 de noviembre](seguimiento/diagnostico-corrida-2026-11-30.md) | Resultado tras el pull, pruebas locales y bloqueo actual de Docker/WSL. |
| [Resolución del pull y arranque Docker — 30 de noviembre](seguimiento/resolucion-pull-arranque-docker-2026-11-30.md) | Conflictos resueltos, respaldo y restauración comprobados, 13 migraciones, catálogo recuperado, Docker y pruebas integradas. |
| [Jira: organización](seguimiento/jira-organizacion.md) | Estructura propuesta y tareas para registrar manualmente. |
| [Plantilla de cambios y pull](seguimiento/plantilla-cambios-pull.md) | Formato para documentar intervenciones y resultados de un pull. |

## Forma de trabajo

Cada intervención debe actualizar la bitácora y, cuando corresponda, su documento temático. El registro debe describir el problema, la solución, el motivo, archivos afectados, pruebas con sus resultados y pasos pendientes. Explicar las funciones modificadas con entradas, comportamiento y resultados cuando ayude a aprender o mantener el código; no afirmar que algo funciona si no se ha probado.

Cuando se haga un pull, registrar las referencias y archivos efectivamente cambiados, el resultado de conflictos y las pruebas realizadas. No copiar valores de `.env`, contraseñas, tokens ni registros con información sensible.

La documentación se mantiene en el proyecto local. Git y Jira no se actualizan automáticamente: registrar una tarea o enviar cambios al repositorio remoto requiere realizar esas acciones por separado.

- [Comparación con GitHub del 17 de noviembre](seguimiento/comparacion-github-2026-11-17.md).

- [Respaldo y revisión de integración](seguimiento/respaldo-integracion-2026-11-17.md).
