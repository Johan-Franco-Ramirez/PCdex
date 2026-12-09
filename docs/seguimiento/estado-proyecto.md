# Estado de PCdex

> **9 de diciembre de 2026 — pruebas del catálogo con precios actualizados:** se corrigieron expectativas obsoletas de `backend/tests/chat.test.ts` que bloqueaban CI tras completar los precios del catálogo. Se mantienen las reglas de incompatibilidad y presupuesto; no se modificaron recomendador, Prisma, migraciones ni MySQL. `test:unit:all` pasó 48/48 y el validador confirmó 75 componentes. La validación Prisma local requiere `DATABASE_URL`, ausente en este entorno. Ver [detalle](correccion-pruebas-precios-2026-12-09.md).

> **9 de diciembre de 2026 — precios del catálogo:** se incorporaron los 35 precios COP aportados a sus componentes existentes, sin crear registros ni escribir en MySQL. La fuente conserva 75 componentes, no quedan precios nulos y el validador de catálogo pasó. Falta aplicar el cambio a la base local cuando se recupere su autenticación. Ver [detalle](actualizacion-precios-catalogo-2026-12-09.md).

> **9 de diciembre de 2026 — rama de mejoramiento:** se creó `correcciones/plan-mejoramiento` siguiendo a su remoto. Dos comprobaciones con `fetch` mantuvieron ambas referencias en `1b76e9d`, sin commits por bajar; no se hizo `pull`. Los registros locales previos permanecen recuperables en `stash@{0}`. Ver [detalle](seguimiento-rama-plan-mejoramiento-2026-12-09.md).

> **3 de diciembre de 2026 — actualización desde main:** la rama local mejoras-interfaz integró origin/main hasta 7e4b673 en el merge a9dbac5. Los cambios locales de interfaz fueron restaurados; el stash previo se conserva. Las pruebas posteriores a la integración están pendientes. No se hizo push.

> **3 de diciembre de 2026 — interfaz y marca:** en la rama local mejoras-interfaz se conectó el logo horizontal y el icono al frontend; una variante transparente evita que el patrón de cuadros tape el fondo. Vite sirve el PNG y el módulo de marca con HTTP 200. En automático/mixto, la propuesta se ubica antes del formulario y el catálogo de piezas sin precio queda plegado. Falta build, lint y revisión visual en navegador. Ver [detalle](mejoras-interfaz-2026-12-03.md).

> **2 de diciembre de 2026 — CAPTCHA ampliado:** se preparó protección para registro, recuperación y Google, además del acceso con contraseña. Compilaciones y pruebas simuladas pasaron; faltan publicación escalonada y pruebas con proveedores reales. Ver [detalle](captcha-flujos-2026-12-02.md).

> **2 de diciembre de 2026 — ejecución local:** Docker Desktop se inició y el perfil `app` levantó MySQL, backend y frontend; los tres están `healthy`. La web responde 200, `/health/ready` está `ready`, el catálogo entrega 75 piezas y CAPTCHA figura habilitado/obligatorio con clave pública presente. Suites de backend (3/3) y frontend pasaron con servicios simulados. Playwright E2E quedó inconcluso y se interrumpió sin cambios de datos; Google, TOTP interactivo, CAPTCHA real y chatbot con proveedor real no se probaron. Sin migraciones ni borrado de volúmenes; se conservaron cambios locales Git. Ver [diagnóstico](diagnostico-arranque-2026-12-02.md).

> **2 de diciembre de 2026 — diálogos visuales:** las confirmaciones internas del constructor, navegación, ensambles, chat y administración ahora usan un modal con estética de PCdex. Compilación frontend correcta; se reconstruyó solo frontend y Compose lo reportó `healthy`. Backend y MySQL no se recrearon. El aviso de cerrar/recargar pestaña sigue siendo nativo del navegador. No hubo pruebas automatizadas ni commit/push. Ver [detalle](confirmaciones-y-proteccion-ensambles-2026-12-02.md).

> **2 de diciembre de 2026 — acceso de administración:** se asignó a `supportpcdex@gmail.com` el rol `ADMIN`, conservando `USER`; se invalidaron las sesiones previas. La cuenta tiene contraseña, pero todavía no TOTP. Se corrigió el botón TOTP que quedaba deshabilitado por una condición del CAPTCHA; frontend compilado y contenedor healthy. Recarga la página, inicia con correo y contraseña y configura el código de seis dígitos para abrir `#/admin`. Falta probar el acceso final. Sin migración ni publicación. Ver [asignación](asignacion-administrador-supportpcdex-2026-12-02.md) y [corrección TOTP](verificacion-dos-pasos-2026-12-02.md).

> **2 de diciembre de 2026 — verificación en dos pasos:** se amplió TOTP de seis dígitos para permitir activación voluntaria desde Mi perfil; administradores conservan el requisito de su flujo actual. Cuentas con contraseña se reautentican con ella y cuentas Google sin contraseña con OAuth. Backend y frontend compilaron; ambos contenedores se reconstruyeron y quedaron `healthy`, sin recrear MySQL. No se ejecutaron pruebas automatizadas ni recorridos manuales. Falta probar los flujos de usuario y acordar recuperación ante pérdida del autenticador. Ver [detalle](verificacion-dos-pasos-2026-12-02.md).

> **2 de diciembre de 2026 — protección de ensambles:** el constructor ahora pide confirmación para reemplazar datos no guardados, cargar otra configuración, quitar una propuesta y eliminar un ensamble; advierte en navegación/cierre de sesión y antes de abandonar la pestaña. La compilación y el bundle del frontend pasaron; se actualizó solo su contenedor y los tres servicios siguen saludables. No se ejecutaron pruebas automatizadas ni se modificó la base. Ver [detalle](confirmaciones-y-proteccion-ensambles-2026-12-02.md).

> **2 de diciembre de 2026 — recuperación de contraseña:** UI, endpoints, token de un solo uso con vencimiento, límites por IP y revocación de sesiones compilaron en backend y frontend. La migración aditiva pasó en una copia MySQL restaurada desde respaldo y se aplicó a la base local `pcdex`; backend, frontend y MySQL quedaron saludables en Docker. La ruta de solicitud respondió `202` con respuesta uniforme para un correo ficticio y no creó filas. Falta probar el envío SMTP y el cambio completo con una cuenta real; no se ejecutaron suites automatizadas. Ver [detalle y tarea propuesta](recuperacion-contrasena-2026-12-02.md).

> **2 de diciembre de 2026 — preparación de despliegue:** revisión estática y de endpoints locales concluye que PCdex funciona en Docker de desarrollo, pero no está lista para exposición pública. El CAPTCHA visible usa claves de prueba; backend local conserva `NODE_ENV=development`, `COOKIE_SECURE=false` y callback local. El Compose local no pasa `FRONTEND_URL` (el validador de captcha seguiría esperando `localhost`), liga servicios a loopback y no migra ni importa datos en una base nueva. API: catálogo 75/75, chatbot no configurado, 35 componentes sin precio. Hay cambios locales sin commit y no existe workflow CD. Ver bloqueadores y plan en [auditoría de despliegue](auditoria-preparacion-despliegue-2026-12-02.md). No se cambió código ni MySQL durante la auditoría.

> **2 de diciembre de 2026 — CAPTCHA y validaciones:** Turnstile está configurado localmente para pruebas; la API informa CAPTCHA habilitado y obligatorio, con `NODE_ENV=development` y modo de prueba activo. Compilaron backend TypeScript y frontend TypeScript/Vite en Docker. Tras reiniciar backend y frontend, los tres servicios están saludables; readiness `ready`, página HTTP 200 y CSP para Turnstile. Falta observar el widget y completar un login; el navegador no estaba disponible en esta sesión. No hubo pruebas automatizadas, migraciones, escrituras MySQL ni cambios Git remotos. Ver [detalle](captcha-y-validaciones-2026-12-02.md).

> **1 de diciembre de 2026 — componentes sin precio en los constructores:** automático y mixto pueden incluir piezas sin precio. La propuesta expone `total: null`, subtotal conocido, `presupuesto_verificable: false` y la advertencia; guardados con piezas sin precio quedan `UNVERIFIED`. Backend typecheck/build, pruebas de generación/API, suite backend, frontend build/tests y Playwright focalizado pasaron. Docker está en marcha y saludable; frontend HTTP 200, readiness `ready`, catálogo 75/75, 35 sin precio. MySQL se recuperó tras su anterior salida 137; no se ejecutaron migraciones ni se borró el volumen. Falta probar guardado y recuperación de un borrador con cuenta real. Ver [detalle](constructor-componentes-sin-precio-2026-12-01.md).

> **1 de diciembre de 2026 — publicación:** la rama `constructores-automatico-mixto` se publicó en `origin` para revisión, con tres commits en español. `main` no se fusionó ni cambió; no se creó pull request. La documentación de este hecho se registra en un commit posterior de la misma rama.

> **1 de diciembre de 2026 — rama en revisión:** `constructores-automatico-mixto` contiene dos commits locales en español para la funcionalidad y para la protección de migraciones/importación. Las compilaciones y pruebas focalizadas pasaron; el recorrido Playwright usa API simulada. La documentación se prepara en un tercer commit. Esta actualización no aplicó migraciones ni escribió en MySQL. La publicación de la rama sigue pendiente en este registro.

> **1 de diciembre de 2026 — actualización a `c4647ac`:** la copia local avanzó desde `2c8e8bb` por fast-forward. Se conservaron y reaplicaron los cambios locales sin conflictos; el stash de respaldo sigue disponible. La prueba de seguridad de migraciones pasó (2/2). Docker reconstruyó frontend/backend y dejó MySQL, backend y frontend saludables; la web respondió HTTP 200, readiness `ready` y el catálogo 75/75. Los registros del remoto sobre su base de datos corresponden a otra instalación. No se aplicaron migraciones adicionales ni se hizo commit o push.

> **1 de diciembre de 2026 — ejecución actual:** Docker Desktop está activo. MySQL, backend y frontend quedaron `healthy` tras reconstruir las imágenes con Compose. La web respondió HTTP 200 en `http://127.0.0.1:8081/`, readiness devolvió `ready` y la API entregó 75/75 componentes. No se aplicaron migraciones adicionales ni se modificó el volumen persistente. Los cambios de código y documentación siguen locales; no hubo commit ni push. Persisten las alertas de dependencias indicadas en la bitácora.

> **30 de noviembre de 2026 — estado actual:** `main` está alineada por fast-forward con `origin/main` en `2c8e8bb`; no se creó commit ni se hizo push. Se preservaron y reaplicaron los cambios locales, integrando asistente IA y constructores automático/mixto; quedan cambios locales en el árbol y el respaldo Git sigue en `stash`. Se aplicaron las 13 migraciones versionadas después de validar el conjunto en MySQL aislado y crear/restaurar un respaldo privado. La base `pcdex` estaba vacía; se cargaron 75 componentes desde la fuente documentada. Backend, frontend y MySQL están saludables en Docker; `/`, `/health/ready` y catálogo respondieron HTTP 200, con 75/75 componentes. Pasaron builds, lint, pruebas unitarias, pruebas API/generador y pruebas MySQL aisladas; la prueba Playwright focalizada de constructor pasó. El chat está instalado, pero no tiene proveedor IA configurado, así que la conversación con un modelo no está verificada. Ver [integración y arranque del 30 de noviembre](resolucion-pull-arranque-docker-2026-11-30.md).

> 28 de noviembre: las 104 rutas de dependencias del backend dejaron de seguirse en Git, conservando sus archivos locales. Se verificó instalación en limpio, compilación y conexión de Nginx con una API simulada; no se verificó el arranque integrado contra la base activa. Siguen pendientes la migración autorizada de la base y la revisión de alertas npm.

> Base activa: dos migraciones completadas y ninguna de las seis tablas nuevas consultadas. El código integrado no implica que esta base esté migrada; no reconstruir servicios contra ella antes de acordar y autorizar la migración.

> Estado posterior: la carpeta oficial avanzó a `927444e` mediante fast-forward. Su versión compiló y pasó pruebas revisadas en aislamiento, incluidas cuentas y migraciones en MySQL temporal; Google y correo se simularon. Se restauró un respaldo privado para verificarlo, sin modificar la base activa. Las anotaciones siguientes describen estados anteriores. No se hizo push.

> `prisma:migrate` también está protegido mientras coexistan los dos historiales; se verificó sin conexión a la base. La última consulta de GitHub mantuvo `main` en `a522222` y `feature/backend-api` en `316bd00`. Los candidatos de pruebas y documentación no incluidos se conservan localmente, pendientes de clasificación.

> Dos pruebas de favoritos seleccionadas pasaron con repositorios simulados, sin base MySQL. El conjunto restante de archivos candidatos no se ha incorporado automáticamente.

> El contenido exacto preparado se probó en contenedores sin red: compilación, tipos y pruebas seleccionadas pasaron. Playwright solo listó sus dos pruebas funcionales. Una búsqueda limitada de patrones de secretos no halló coincidencias; no sustituye una auditoría completa.

> Revisión posterior del 27 de noviembre: los comandos habituales de migración quedan bloqueados mientras coexistan los dos historiales; la prueba aislada de main usa por defecto el código integrado. Pasaron compilaciones, lint, pruebas revisadas y ensayos en MySQL temporal; Google y correo se simularon. Se construyó la imagen backend y se comprobó su bloqueo de migración. La auditoría npm reportó cuatro vulnerabilidades altas. El merge sigue abierto en HEAD separado: Git rechazó cambiar de rama durante el merge. No se hizo pull ni se modificó la carpeta oficial o su base.

> Última comprobación del 27 de noviembre: las compilaciones de frontend y backend, lint y pruebas frontend, tipos del backend y pruebas unitarias y HTTP simuladas revisadas pasaron en Docker aislado. Se corrigió una respuesta CSRF que inicialmente devolvía 500. Esto no comprueba Google, correo ni la base real; el pull y el traslado al proyecto oficial siguen pendientes.

> También pasaron tres recorridos de cuentas, perfil y favoritos y dos pruebas de migración desde main con MySQL temporal y doce migraciones. Los proveedores Google y correo se simularon; aún se debe revisar el índice y la integración oficial.

> Conciliación actual: Git ya no muestra archivos en conflicto en la copia aislada. Antes de integrar en VS Code se deben comprobar el índice, las compilaciones y las pruebas completas. El commit local de resguardo es `af462cb`; no se ha hecho pull ni push, y no se ha migrado la base real. Las anotaciones siguientes conservan el estado observado en sus respectivas fechas.

> 27 de noviembre, revisión posterior: los cuatro errores de tipos en pruebas históricas quedaron corregidos y la revisión completa de tipos pasó. Los recorridos adaptados de registro, credenciales y perfil/favoritos pasaron con MySQL temporal; Google y correo se simularon. La integración aún debe revisarse y trasladarse al proyecto oficial antes del pull. Ver [integración](integracion-git-base-2026-11-25.md).

> 27 de noviembre, comprobación anterior: las pruebas de catálogo y API revisadas pasaron, igual que el ensayo de doce migraciones en MySQL temporal con Windows PowerShell 5. En ese momento la revisión de tipos tenía cuatro errores en pruebas históricas; después se corrigieron. El pull en la carpeta oficial sigue pendiente. Ver [integración de Git y base](integracion-git-base-2026-11-25.md).

> 27 de noviembre de 2026: no quedan conflictos marcados en el área aislada. La integración todavía no está lista para el pull en VS Code: falta revisar equivalencias y migración de datos, el índice y el traslado al proyecto oficial. Pasaron pruebas de autenticación, ensambles y favoritos con MySQL temporal; Google y correo reales no se probaron. Ver [integración de Git y base](integracion-git-base-2026-11-25.md).

> 18 de noviembre de 2026: se corrigió la prueba funcional y se verificaron casos simulados de API y Google/correo. La integración en copia aislada aún tiene conflictos sin resolver y no debe mezclarse. Ver [revisión](revision-actualizacion-2026-11-18.md).

> 18 de noviembre de 2026: `feature/backend-api` está publicada, pero aún no está integrada en el `main` remoto (`b5a601d`). La simulación muestra conflictos que requieren conciliación. Ver [revisión de actualización](revision-actualizacion-2026-11-18.md).

> 18 de noviembre de 2026: las exclusiones activas se consolidaron en el `.gitignore` de la raíz; los archivos ya rastreados siguen bajo seguimiento. Ver [bitácora](bitacora.md).

> 18 de noviembre de 2026: los contenedores existentes estaban activos; la página y el catálogo respondieron HTTP 200, con 40 elementos en el catálogo. No se reconstruyeron las imágenes ni se comprobó su correspondencia con todos los cambios locales. Ver [bitácora](bitacora.md).

> Revisión del 18 de noviembre de 2026: se consultó `main` del repositorio solicitado y se detectaron cambios superpuestos con la copia local. La actualización quedó pendiente de conciliación; no se ejecutó pull ni migración. Ver [revisión de actualización](revision-actualizacion-2026-11-18.md).

> Estado posterior del 17 de noviembre de 2026: respaldo MySQL restaurado y comparado por tablas y cantidades en un servidor aislado; migración Google aplicada a la base local. Sigue pendiente reconstruir Docker y probar proveedores reales. Ver [acceso Google y correo](acceso-google-y-correo.md).

> Actualización posterior del 17 de noviembre de 2026: Google y la verificación por correo están integrados en el código y probados con proveedores simulados y MySQL aislado. Credenciales, respaldo de la base real, migración, reconstrucción y prueba real siguen pendientes. Los textos anteriores son registros históricos. Ver [acceso Google y correo](acceso-google-y-correo.md).

> Revisión del 17 de noviembre de 2026: Google OAuth existe en las ramas remotas, pero no está integrado en la rama local activa. La copia de integración existente sigue pendiente de conciliación y prueba. Ver [análisis de Google](analisis-login-google-2026-11-17.md).

> Actualización posterior del 17 de noviembre de 2026: el backend local ya genera enlaces de búsqueda para los dos catálogos y el frontend admite imágenes guardadas. Una consulta real encontró 40 componentes: uno tiene URL de imagen oficial MSI y 39 siguen sin imagen. Falta reconstruir Docker y recopilar las imágenes restantes. Ver [API y catálogo](api-v1-catalogo-compatibilidad-generacion.md).

> Actualización del 17 de noviembre de 2026: la ficha del frontend admite enlaces opcionales a tiendas. El backend local revisado aún no los expone en la ruta consumida, de modo que su integración real sigue pendiente. Ver [API y enlaces a tiendas](api-v1-catalogo-compatibilidad-generacion.md).

> Actualización del 17 de noviembre de 2026: se añadieron rutas v1 para catálogo, compatibilidad y generación. Las pruebas con Prisma simulado pasaron; queda pendiente comprobarlas con Docker y MySQL reales. Ver [API v1](api-v1-catalogo-compatibilidad-generacion.md).

> Actualización del 16 de noviembre: la configuración actual de PCdex usa MySQL y las entradas Compose apuntan al mismo proyecto. La persistencia de registros reportada por Johan está pendiente de prueba; los apartados siguientes reflejan revisiones anteriores. Ver [persistencia de cuentas](persistencia-cuentas-mysql.md).

> Estado comunicado posteriormente: Johan indicó que la puesta en marcha con MySQL funcionó. La persistencia tras reinicio y las pruebas integrales aún requieren verificación específica.

> Actualización del 12 de noviembre: el esquema y un Compose se adaptaron a MySQL; la conexión y pruebas integrales siguen pendientes. Las referencias a SQL Server describen la revisión anterior. Ver [implementación MySQL](migracion-mysql-implementacion.md).

Revisión de archivos: 12 de noviembre de 2026. Esta es una fotografía parcial del proyecto, no una certificación integral de su funcionamiento.

## Propósito

PCdex orienta la consulta y selección de componentes de computador. La compatibilidad se evalúa mediante reglas implementadas en el backend. El proyecto no realiza ventas internas.

## Tecnologías observadas

- Frontend: React, TypeScript, Vite, Tailwind y Playwright para pruebas de navegador.
- Backend: Node.js, Express y TypeScript. Prisma 6 se utiliza para acceder a la base de datos.
- Base actual del código: SQL Server. El uso de MySQL/Aiven se ha planteado como destino, pero no se ha migrado ni confirmado en esta revisión.
- Ejecución local: Docker Compose y Dockerfiles independientes de frontend y backend.
- Acceso: sesiones, protección CSRF, scrypt y segundo factor TOTP para administración, según el código y la documentación existente.

## Organización observada

`frontend/` contiene la interfaz y su configuración de Vite. `backend/src/app.ts` configura la API y sus rutas; `backend/src/server.ts` conecta Prisma e inicia el servidor. `backend/src/modules/` agrupa módulos como autenticación, catálogo y ensambles; existen directorios adicionales de hardware y compatibilidad cuya implementación no se ha auditado en esta revisión.

En `backend/src/config/database.ts`, `requiredSecret` comprueba que un secreto esté definido y tenga al menos 32 caracteres. Esa longitud no demuestra por sí sola que el valor sea aleatorio. `backend/prisma/` contiene el esquema y las migraciones. Los archivos Compose de la raíz describen dos entornos con puertos y volúmenes diferentes.

## Pendientes

- Identificar la causa de los contenedores detenidos y comprobar qué datos contiene cada volumen antes de actualizarlos.
- Confirmar la decisión y plan de migración de SQL Server a MySQL antes de cambiar el proveedor.
- Completar una revisión por módulos y agregar documentación de funciones según se inspeccionen o modifiquen.
- La revisión de Git del 12 de noviembre muestra archivos previamente seguidos de `docs/` como eliminados. Su causa no está confirmada; se respetaron esas modificaciones existentes y no se restauraron ni sobrescribieron archivos anteriores.

## Verificación Git — 17 de noviembre de 2026

La rama local feature/backend-api (098226d) coincide con esa rama de PCdex, pero main de PCdex (545663e) contiene 9 commits posteriores. origin apunta a PCdex-prueba. Existen modificaciones locales sin commit y archivos remotos ausentes. No se sincronizó ni cambió configuración. Véase [comparación completa](comparacion-github-2026-11-17.md).

La revisión de integración identificó rutas y esquemas divergentes; hay un respaldo local verificado de cambios detectados por Git. Detalles y límites en [respaldo e integración](respaldo-integracion-2026-11-17.md).

Integración aislada iniciada: quedan 23 rutas divergentes pendientes; la API integrada todavía no está verificada. Véase [seguimiento](respaldo-integracion-2026-11-17.md).

> Catálogo consolidado: el archivo local contiene 74 ejemplos, pero la API sigue consultando la base existente de 40 registros. No se ha importado el archivo. Ver [catálogo](catalogo-74-integracion.md).

> Actualización posterior: ambas rutas de catálogo respondieron con 74 componentes después de la importación. El rol administrador de soporte y 36 conflictos de la integración siguen pendientes. Ver [catálogo](catalogo-74-integracion.md).

> Limpieza parcial del frontend: código de dominio usado solo por pruebas y ficha demo sin ruta trasladados a referencias; ofertas y benchmarks activos siguen pendientes. Frontend compilado y pruebas locales aprobadas; Docker no reconstruido.

> Ofertas y benchmarks demo preparados en backend y frontend, comprobados de manera aislada; la versión de Docker que ya corre aún no se ha actualizado. Ver [catálogo](catalogo-74-integracion.md).

> La ficha técnica tiene explicaciones comprensibles y pruebas locales; aún no se desplegó en el contenedor activo. Ver [catálogo](catalogo-74-integracion.md).

> Frontend usa tres configuraciones TypeScript; build y pruebas locales pasaron. Las versiones anteriores se conservaron en backups y la integración con main sigue pendiente. Ver [revisión](revision-configuracion-2026-11-18.md).

> Se revisaron las configuraciones generales; se mantuvieron dos .dockerignore por los contextos separados y se retiraron tres marcadores redundantes. No se movieron credenciales. Ver [revisión](revision-configuracion-2026-11-18.md).

> Motor de compatibilidad: se preparó una regla conservadora para generaciones no listadas; falta desplegarla y revisar fórmulas de fuente, datos faltantes y estados globales. Ver [motor](motor-compatibilidad-2026-11-18.md).

> Motor: la interfaz de almacenamiento no coincidente textualmente requiere revisión y el constructor aclara el alcance de compatibilidad. Los cambios aún no están desplegados; fórmula de potencia pendiente. Ver [motor](motor-compatibilidad-2026-11-18.md).

> 19 de noviembre: potencia unificada y AIO pendientes de comprobación física; pruebas simuladas aprobadas, cambios aún no desplegados en contenedores. Ver [motor](motor-compatibilidad-2026-11-18.md).

> 23 de noviembre: reglas de socket y RAM y aviso de BIOS probados en aislamiento; el backend activo aún debe actualizarse. El contexto Docker excluye metadatos Git. Ver [motor](motor-compatibilidad-2026-11-18.md).

> 23 de noviembre: comparaciones del motor toleran mayúsculas y espacios en campos técnicos, con límites documentados. La imagen backend se reconstruyó; el contenedor activo no se recreó. Entorno local y typecheck requieren revisión. Ver [motor](motor-compatibilidad-2026-11-18.md).

> 23 de noviembre: reglas del motor separadas y documentadas, pruebas de regresión y compilación de imagen aprobadas. Falta actualizar el contenedor activo y validar con base real; prioridades y guía en [motor](motor-compatibilidad-2026-11-18.md).

> 25 de noviembre: revisadas fuentes y ofertas aportadas; algunas no accesibles y otras sin SKU exacto. Pendiente conciliar variantes y TDP antes de incorporar datos. Ver [fuentes](revision-fuentes-2026-11-25.md).

> Variante de refrigeración A-RGB ACFRE00182A identificada en fabricante y oferta; pendiente incorporación al catálogo y verificación de montaje. Ver [fuentes](revision-fuentes-2026-11-25.md).

> 25 de noviembre: 75 ejemplos preparados; la base no se ha actualizado. Potencia sigue provisional y no comprueba mínimo ni conectores del fabricante. Imagen backend compilada sin recrear servicio. Ver [motor](motor-compatibilidad-2026-11-18.md).

> 25 de noviembre: información aportada conservada; 17 fichas documentales ligadas a ejemplos, aún no consumidas por la API. Dos campos cambiados solo en JSON; la base no se actualizó y la importación existente omite IDs ya presentes. Ver [catálogo](catalogo-74-integracion.md).

> 25 de noviembre: motor amplía mínimos de dos GPU y advertencia de radiador en 4000D; API e interfaz muestran fichas documentales al coincidir identidad. Probado en aislamiento; servicios activos y base no actualizados. Motor, conciliación de datos y pruebas con MySQL real siguen pendientes. Ver [guía SENA](pruebas-presentacion-sena-2026-11-25.md).

> 25 de noviembre, actualización posterior: base y ejemplo tienen 75 registros y cero diferencias en campos comparados; respaldo privado restaurado de prueba. Vista nueva disponible en 127.0.0.1:18082 y comprobada en Chrome/API/MySQL; servicio anterior sigue activo. TDP, BIOS, conectores y presentación final pendientes. Ver [motor](motor-compatibilidad-2026-11-18.md).

> 25 de noviembre, última verificación: la vista temporal :18082 muestra el mayor entre estimación y mínimo de fabricante, validado con MySQL real. Usa la misma base que la aplicación anterior; no es una copia independiente.

> 25 de noviembre, última etapa: capacidad y ranuras de RAM para dos placas MSI en vista temporal :18082; fuentes y límites en [motor](motor-compatibilidad-2026-11-18.md). La verificación de BIOS, velocidad y otros modelos sigue pendiente.

> 25 de noviembre, última etapa: comparación informativa de conectores GPU/fuente para modelos concretos, sin declarar verificados los cables. Vista temporal :18082 comprobada con base real. Ver [motor](motor-compatibilidad-2026-11-18.md).

> 25 de noviembre: constructor de la vista temporal comprobado en navegador con ocho piezas de MySQL; sin guardar ni probar autenticación real.

> 25 de noviembre: compatibilidad de huellas históricas añadida en la copia de VS Code y probada en imagen aislada; la integración de main y sus conflictos siguen pendientes. Ver [bitácora](bitacora.md).

## Registros históricos de integración de main

Verificación de integración: frontend compila y pasa prueba de dominio; backend no compila y API v1 no está integrada. Se requieren conciliación de modelos, dependencias, autenticación y migraciones antes de preparar la rama.

Consulta de main de PCdex: el worktree aislado ya está en 545663e, el mismo SHA del remoto al consultarlo. Incluye código OAuth Google, aún sin validación funcional; los contenedores en ejecución no se reconstruyeron y la integración sigue incompleta.

## Registros adicionales de la rama local

### Verificación Git — 17 de noviembre de 2026

> 25 de noviembre: edición del nombre del perfil incorporada y probada con datos ficticios; la interfaz de perfil y la integración de main siguen pendientes. Ver [bitácora](bitacora.md).

### 25 de noviembre de 2026 — Interfaz oficial y datos mostrados

Se trasladaron a la carpeta oficial del proyecto los cambios revisados de navegación, comparación, ficha y perfil. Se guardó fuera del repositorio un respaldo local de los cuatro archivos reemplazados; no contiene credenciales. La interfaz oficial dejó de consumir /api/demo y de mostrar benchmarks y ofertas simuladas; Ofertas presenta enlaces del catálogo y remite a cada tienda para consultar precio y disponibilidad. Los precios provisionales del catálogo se conservan identificados como estimaciones. El backend demo se mantiene por compatibilidad y no constituye una fuente de precios reales.

Se reconstruyó frontend y se inició la aplicación oficial con la base existente, sin ejecutar migraciones ni borrar volúmenes. Compilación frontend correcta; API real: 75 componentes. En navegador contra servicios reales se vieron nueve enlaces de tiendas y se comprobó la redirección a login para un visitante que intenta abrir el perfil. En otra prueba de navegador con API simulada pasaron guardado del nombre con CSRF, protección de invitado, enlaces y ausencia de consultas demo. También pasaron npm test (incluye compatibilidad simulada) y npm run test:store-links. El contenedor temporal creado para la interfaz se detuvo. No se realizó prueba con una cuenta Google real ni se comprobó la disponibilidad o el precio actual en las tiendas.

Pendiente: conciliar las funciones y datos de main, completar y probar los puentes y migraciones en bases aisladas, revisar secretos y resolver los conflictos restantes de la copia de integración antes de pull, commit o PR. Los favoritos autenticados de la versión local siguen siendo temporales; no se afirma su persistencia real. No se hizo pull, push, merge ni cambio de datos en la base de trabajo.

Jira propuesta, no creada: integrar favoritos persistentes y conciliación de cuentas. Pasos: comparar esquemas, implementar puente sin equivalencias supuestas y probar con copia recuperable aislada. Aceptación: cada usuario conserva y recupera únicamente sus propios favoritos y cuentas existentes; depende de validar migraciones y respaldo restaurable.

### 25 de noviembre de 2026 — Reanudación de conflictos Git

Se comprobó por consulta de referencias, sin fetch ni pull, que main sigue en a522222 y feature/backend-api en 316bd00. En la copia aislada se concilió la bitácora preservando íntegramente la versión oficial y las dos versiones en conflicto, con rótulos históricos; se guardó copia previa y se comprobó ausencia de marcadores. Quedan 25 rutas en conflicto en la copia aislada; la carpeta oficial no tiene conflictos activos pero todavía no integra main. No se cambió ningún dato ni configuración de la base, y no se hizo commit, push ni merge.

La inspección de rutas rastreadas encontró 104 archivos de backend/node_modules tanto en el índice local como en main, ningún archivo privado .env rastreado por nombre y ningún respaldo detectado por las rutas o extensiones comprobadas. La búsqueda por nombre no garantiza ausencia de secretos. Retirar dependencias del índice requiere revisión coordinada del conjunto final de cambios; no se borraron archivos ni se modificó el índice oficial.

### 25 de noviembre de 2026 — Repositorio existente y propuesta de favoritos

El resultado de git status entregado por Johan confirma la rama feature/backend-api y cambios preparados, sin preparar y nuevos; no se creó otro repositorio. En el pull aislado se concilió el README principal con la descripción de main y el arranque oficial comprobado: quedan 24 archivos en conflicto. Se validó en modo silencioso la configuración Compose oficial y se comprobaron los enlaces de ese README. La solución aislada debe revisarse de nuevo al resolver Compose y todavía no se trasladó a VS Code.

Se preparó una interfaz candidata de favoritos persistentes. Compiló y una prueba de navegador con API simulada comprobó guardado, recarga, aislamiento entre dos usuarios, errores, eliminación y envío de CSRF. Por separado se repitieron cinco pruebas del backend candidato con MySQL temporal; pasaron, con proveedores Google y correo simulados. La primera invocación con Windows PowerShell 5 falló antes de crear recursos; con PowerShell 7 pasó. No se ejecutó una prueba integral de la interfaz candidata contra ese backend real. ESLint todavía señala un error de efecto de redirección ya presente en el router oficial. No se trasladó la propuesta ni se modificó la base de trabajo; en la aplicación oficial los favoritos permanecen temporales. Sin pull, commit, push ni merge.

Jira propuesta, no creada: validar favoritos persistentes de extremo a extremo. Pasos: integrar interfaz y backend candidatos en entorno aislado, ensayar migraciones con respaldo restaurable y resolver la conciliación. Aceptación: persistencia y aislamiento al cerrar sesión, protección CSRF, control de errores y conservación del catálogo y ensambles. Depende de completar la estrategia de datos entre main y la rama local.

Actualización de continuidad del 27 de noviembre: integración aún incompleta; un conflicto de autenticación en la copia aislada y ninguno en VS Code. Las referencias remotas coincidieron con la prueba aislada. Ver detalles y pendientes en la bitácora. No ejecutar pull ni migrar la base de trabajo todavía.

30 de noviembre: main se actualizó por fast-forward de `f6d3459` a `2c8e8bb`. El stash de imágenes y documentación sigue guardado; la integración del chatbot incluye una migración aún no autorizada sobre la base de trabajo. Ver bitácora.

30 de noviembre: el usuario construyó y puso en marcha los contenedores actualizados; Compose informó frontend y backend saludables. La migración del chatbot y conciliación del stash siguen pendientes. Ver bitácora.

30 de noviembre: el frontend prioriza las imágenes anteriores de `frontend/public/assets/images/components` cuando coinciden ID y nombre; 75 tarjetas pasaron la prueba en navegador. MySQL no se modificó; ver `catalogo-imagenes-final.md`.

30 de noviembre: acceso Google falla por esquema de MySQL incompleto (falta `User.credentialVersion`; `passwordHash` no admite NULL). Respaldo nuevo restaurado y migraciones candidatas ensayadas en MySQL aislado; no se modificó el esquema de trabajo. Falta aprobación específica y revisar el plan de aplicación; ver bitácora.

30 de noviembre: las 13 migraciones y pruebas de backend pasaron en MySQL temporal vacío. La aplicación real sigue pendiente de un procedimiento controlado compatible con la protección de historiales; no se ha aplicado ni publicado una reparación Google. Ver bitácora.

30 de noviembre: respaldo privado actualizado restaurado y migración candidata comprobada en MySQL aislado. La revisión automática rechazó la aplicación en la base de trabajo por falta de autorización inequívoca; backend reiniciado y API lista. Ver bitácora.

30 de noviembre: por autorización explícita se aplicaron las migraciones de autenticación y conciliación a la base local tras restaurar y ensayar un respaldo. Prisma registra 12 migraciones; 75 componentes, tres cuentas y tres ensambles permanecen. Google inicia la redirección, pendiente prueba completa con el usuario. Chatbot sin migrar. Se añadió una prueba para detectar cambios en migraciones históricas; el bloqueo preventivo de historiales se mantiene. Ver bitácora.

30 de noviembre: Compose y los contenedores existentes usan reinicio `unless-stopped`; los tres servicios están saludables y la API reporta 75 componentes. Pendiente probar un reinicio completo. El typecheck pasó dentro de Docker; las dos tablas del chatbot siguen pendientes de migración autorizada. Ver bitácora.

30 de noviembre: la migración del chatbot se aplicó y registró en la base local después de comparar una restauración aislada con las 37 tablas de origen. Prisma no detecta diferencias de esquema; 75 componentes, tres cuentas y tres ensambles conservados. Falta probar una conversación real con sesión y proveedor configurado. Ver bitácora.

30 de noviembre: pruebas aisladas detectaron y corrigieron un bloqueo al guardar fichas con imagen local; el recorrido de administración pasó al repetirlo y se actualizó el frontend local. Pasaron 41 pruebas unitarias, pruebas SQL y 75 imágenes; chatbot con proveedor real, Google, correo, reinicio completo y ESLint quedan pendientes. Sin conflictos Git en la revisión inicial. Ver bitácora.

Actualización: ESLint del formulario de administración pasó en un contenedor temporal sin red; permanecen pendientes las pruebas con proveedores reales y el reinicio completo de Docker.

30 de noviembre: reinicio real de Docker Desktop ensayado; servicios recuperados y 75 componentes disponibles. SMTP verificó conexión y autenticación sin enviar correo. Pendientes Google real, envío a destinatario autorizado e IA real; ver bitácora.

1 de diciembre: acceso Google devuelve `redirect_uri_mismatch`; Compose configura retorno local `http://localhost:8081/api/auth/google/callback`, pendiente comparar con Google Cloud y con la URL efectiva del servicio. SMTP aceptó un correo de prueba, pendiente confirmar recepción. Ollama pequeño respondió en prueba local con memoria simulada; sigue pendiente recorrido real integrado. Ver bitácora.


1 de diciembre: Docker sirve el código 1d662be; el constructor automático y mixto pasó una prueba de navegador con API simulada. Los servicios responden en http://localhost:8081 y MySQL conserva su contenedor con 13 migraciones al día. Los documentos locales se preservaron. Falta comprobar con una cuenta real los modos manual, automático y mixto.


2 de diciembre: validación de contraseñas y cross-spawn corregidos y probados en aislamiento. No hay despliegue validado en Vercel, Render o Aiven; revisar [preparación y pendientes](despliegue-vercel-render-aiven-2026-12-02.md). Estado global de Git pendiente por error de lectura de OneDrive.


2 de diciembre, revisión posterior: las actualizaciones compatibles del frontend pasaron pruebas y npm audit indicó cero alertas críticas o altas y nueve moderadas. GitHub main c32be2 incluye tres commits aún no conciliados con cambios locales, entre ellos recuperación de contraseña y una migración adicional. No se ha desplegado.

### Preparación para Vercel, Render y Aiven (2 de diciembre)

La carpeta oficial conserva cambios de seguridad locales y eliminaciones intencionales. El main remoto c32be20 contiene recuperación, CAPTCHA y una migración adicionales que aún no se han integrado oficialmente. En una base MySQL desechable se aplicaron 14 migraciones y pasaron las pruebas de cuentas, recuperación y favoritos con Google y correo simulados. Pendientes: validar e integrar main sin perder cambios, comprobar proveedores y HTTPS reales, revisar las tres alertas altas transitivas de Prisma y nueve moderadas del frontend, y obtener autorización concreta antes de migrar datos reales.

La recuperación de main se reforzó en la copia de integración para invalidar enlaces al cambiar correo o contraseña. Se comprobó en MySQL aislado, junto con una restauración simulada desde 13 migraciones y actualización a 14, conservando datos ficticios de usuario, favoritos, ensamble y chat. La carpeta oficial aún no incluye esa función y la base de trabajo no se ha migrado.

### Integración local — 2 de diciembre

La carpeta oficial contiene los archivos revisados de main c32be20 y la corrección local de recuperación; el código coincide con la copia verificada. La integración quedó registrada en el commit local 80de3aa; el push requiere autorización. Antes de publicar: revisar tres alertas altas de backend y nueve moderadas de frontend, configurar y probar Render/Vercel/Aiven y proveedores reales, y contar con autorización expresa y respaldo verificable para cualquier cambio de base real.

### Respaldo de datos locales — 2 de diciembre

El respaldo del volumen local detenido se restauró y consultó en aislamiento: cinco cuentas, 75 componentes, cinco ensambles y 13 migraciones. En la copia se ensayó la migración a 14, conservando esos totales. La base original y Aiven no se modificaron; resta verificar el destino, los accesos y autorizar cualquier traslado real.

> **2 de diciembre de 2026 — fase 1:** backend y frontend verificados en pruebas locales/simuladas; limpieza y fase 2 pendientes. Ver [diagnóstico](fase1-diagnostico-2026-12-02.md).

> **2 de diciembre de 2026 — administrador de soporte:** código y pruebas simuladas preparados; acceso real y publicación pendientes. Ver [detalle](admin-google-soporte-2026-12-02.md).


> **6 de diciembre de 2026 — plan de mejoramiento:** análisis inicial de las acciones, documentación, código y evidencias pendientes en [plan de trabajo](plan-mejoramiento-1-2026-12-06.md). No implica aprobación ni comprobación actual de las pruebas históricas.


> **6 de diciembre de 2026 — repaso documental:** se registraron inconsistencias y necesidades de evidencia en [repaso de documentos y brechas](repaso-documentos-brechas-2026-12-06.md). Revisión focalizada, sin pruebas nuevas ni declaración de incumplimiento.

> **8 de diciembre de 2026 — DOC-02:** el responsable confirma que PCdex no ofrece préstamos, pagos ni financiación. El presupuesto solo estima y compara costos referenciales. El plan se actualizó; queda por aclarar con el instructor la evidencia esperada sobre la observación, sin ampliar el alcance financiero.
> **8 de diciembre de 2026 — avance parcial API-02/TST-02:** prueba de presupuesto exacto y ± un centavo añadida en fd2ebac; suite focalizada 4/4, suite unitaria ampliada 43/43, typecheck correcto y API v1 3/3 con Prisma simulado. No es una prueba de MySQL real ni cierra los criterios restantes.

> **9 de diciembre de 2026 — catálogo versionado:** se incorporan tres referencias estimadas aportadas por el usuario; 75 componentes validados. La fecha indica incorporación y no verificación en tiendas. Las diferencias entre 39 precios del archivo y la API de producción siguen pendientes de revisión.

> **9 de diciembre de 2026 — prueba de catálogo:** se corrigió la expectativa fija de 72 componentes; la suite local pasó 48 de 48 y la validación reconoce 75. El resultado de CI remoto debe comprobarse después de publicar.
