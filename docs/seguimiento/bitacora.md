# Bitácora consolidada de PCdex

## 25 de noviembre de 2026

### Revisión de Git

Se revisaron los cambios preparados y la relación con las ramas remotas. La rama `feature/backend-api` remota coincide con el commit local, `main` remoto avanzó y la referencia local está desactualizada; hay 120 archivos preparados, cuatro nuevos sin preparar y 104 rutas de `backend/node_modules` rastreadas. No se modificó el índice, no se ejecutó pull ni se integraron ramas. Ver [diagnóstico y pasos](revision-git-2026-11-25.md).

Continuación: `origin/main` se actualizó a `a522222`; la comparación de nombres mostró 45 rutas con cambios en ambas partes. Pasaron las pruebas unitarias principales y compilación frontend; en una copia aislada también pasaron la prueba API y compilación del backend con dependencias completas. El entorno local carece de `google-auth-library`; no se modificaron dependencias locales ni se hizo merge. El recuento de rutas compartidas no equivale a conflictos confirmados.

## 24 de noviembre de 2026

### Comentarios educativos

Se añadieron cabeceras a 64 archivos fuente, comentarios a 81 declaraciones de funciones y descripciones a 22 scripts y pruebas. El frontend compiló y las tres pruebas unitarias principales del backend pasaron. La compilación local del backend continúa bloqueada por dependencias y cliente Prisma locales pendientes; un intento aislado encontró acceso denegado al crear un enlace. La documentación detallada de todas las funciones y otros tipos de archivo continúa pendiente. Ver [alcance y pendientes](comentarios-codigo-2026-11-24.md).

### Pendiente crítico: credenciales compartidas

Un integrante informó que compartió el archivo completo `.env.mysql` con otra conversación de IA. **Prioridad crítica; rotación pospuesta por decisión del equipo.** Falta identificar los entornos que comparten esos secretos y coordinar la rotación de Google OAuth, correo, sesiones, códigos, TOTP y MySQL. No se ha confirmado uso indebido. No sustituir directamente la clave TOTP ni cambiar solo el archivo de contraseñas MySQL, pues puede impedir el acceso. Esta entrada no indica que se haya efectuado una rotación. Ver [guía](rotacion-credenciales.md).

Esta es la entrada principal por fecha y tema. Para conservar todos los detalles originales, el [registro histórico detallado](registro-historico-detallado.md) guarda las entradas anteriores completas. Las guías temáticas contienen explicaciones y procedimientos.

## 18 de noviembre de 2026

Se corrigió la importación y configuración de tipos de la prueba funcional y se protegió su recorrido con escritura. Pasaron TypeScript, el caso de servidor no disponible y las pruebas simuladas de API y proveedores en el contenedor existente. La combinación preparada en una copia aislada mantiene conflictos pendientes; no está lista para merge. Ver [revisión de actualización](revision-actualizacion-2026-11-18.md).

Se revisó la integración de `feature/backend-api` (`316bd00`) con `main` remoto (`b5a601d`). Una simulación detectó cambios superpuestos en el backend, migraciones, Compose, frontend y documentación. No se combinó ni cerró la rama; detalles en [revisión de actualización](revision-actualizacion-2026-11-18.md).

Se organizaron las reglas de exclusión en el `.gitignore` general y se retiró el duplicado de `frontend`; el de `backend` ya estaba eliminado antes de esta revisión. Se conservaron los archivos dentro de respaldos. Las reglas de Git no dejan de rastrear archivos ya versionados; entre ellos hay archivos de `backend/node_modules` y configuraciones de entorno. Se verificaron ejemplos de exclusión y de plantillas permitidas sin modificar el índice de Git.

Arranque solicitado: se constató que los contenedores existentes de frontend, backend y MySQL ya estaban activos; MySQL informó estado saludable. La página en `http://localhost:8081/` respondió HTTP 200 y `/api/components` respondió HTTP 200 con 40 elementos. No se reconstruyeron imágenes ni se ejecutaron migraciones, por lo que no se verificó que los contenedores incorporen todos los cambios actuales del código.

Se comparó la rama local `feature/backend-api` (`098226d`) con `main` del repositorio solicitado (`f3168bc`). Se detectaron cambios locales superpuestos y diferentes historias de migraciones; no se ejecutó pull ni migración. Detalles y propuesta de tarea en [revisión de actualización](revision-actualizacion-2026-11-18.md).

### Posible exposición de credenciales

Se reportó que un compañero compartió credenciales con otra conversación de IA. Se documentó un plan de rotación por tipo de secreto y sus consecuencias. Se desconoce cuáles se compartieron; no se modificaron credenciales ni configuraciones. Ver [guía de rotación](rotacion-credenciales.md).

### Limpieza de archivos de entorno

Se consolidó la plantilla del backend, se retiraron de las carpetas activas tres configuraciones antiguas y una plantilla duplicada con copias recuperables, y se quitó una entrada SMTP duplicada e idéntica. Compose generó la misma configuración antes y después; Prisma informó migraciones al día y la API respondió HTTP 200. Se probó el inicializador en una carpeta temporal. Detalles, limitaciones y tarea propuesta en [limpieza de entorno](limpieza-entorno.md).

### Actualización de Docker

Se verificó la configuración de `docker-compose.mysql.yml` con `config --quiet`: válida. La consulta a `http://localhost:8081/api/auth/google` devolvió una redirección HTTP 303 indicando que Google no está configurado; esto no demuestra qué imagen está ejecutando Docker. El servicio Docker negó acceso al asistente, de modo que no se reconstruyeron imágenes ni se verificó el estado de los contenedores. Queda pendiente ejecutar `docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app up -d --build --wait` en la terminal del usuario y revisar `ps -a`. No se modificaron datos de MySQL.

## 17 de noviembre de 2026

### Google, correo y Git

En una revisión posterior se respaldó MySQL y se restauró el archivo en un servidor aislado; coincidieron las 17 tablas y sus cantidades de registros. Se aplicó la migración aditiva de Google a la base `pcdex` y Prisma confirmó que no hay migraciones pendientes. El daemon Docker rechazó el acceso desde esta sesión; falta reconstruir y comprobar la aplicación en el navegador. [Procedimiento y detalles](acceso-google-y-correo.md).

Se compararon las ramas remotas con los cambios locales y se identificaron diferencias en usuarios y sesiones. Se adaptaron Google OAuth y los códigos por Gmail sin reemplazar el proyecto local. La implementación se probó con proveedores simulados y MySQL aislado con una cuenta previa; queda pendiente configurar credenciales, respaldar la base real, aplicar la migración y probar en Docker con Google y Gmail reales. [Detalles actuales](acceso-google-y-correo.md); [análisis de la rama](analisis-login-google-2026-11-17.md).

### Docker, MySQL y Workbench

Se investigaron el puerto 3307, un fallo de arranque de MySQL y la identificación del volumen. Johan confirmó posteriormente contenedores activos, MySQL saludable y la conexión desde Workbench. El navegador debe usar el puerto de la web, no el de MySQL. [Diagnóstico](docker-diagnostico.md); [guía de Workbench](guia-workbench-paso-a-paso.md).

### API y catálogo

Se prepararon las rutas v1 de catálogo, compatibilidad y generación, junto con enlaces de búsqueda a tiendas y visualización de imágenes. Una consulta anterior encontró 40 componentes, uno con imagen; los datos pueden cambiar. [API y catálogo](api-v1-catalogo-compatibilidad-generacion.md).

### Organización y respaldos

Se revisaron Git, reglas de exclusión, archivos de ejemplo y respaldos antes de integrar trabajo. No se realizó un pull que reemplazara los cambios locales. [Revisión Git y Docker](revision-pull-docker-2026-11-17.md); [respaldo de integración](respaldo-integracion-2026-11-17.md).

## 16 de noviembre de 2026

Se organizaron imágenes y documentación y se trabajó en la persistencia de cuentas con MySQL. [Persistencia](persistencia-cuentas-mysql.md).

## 15 de noviembre de 2026

Se documentó la diferencia entre perder una sesión y perder los datos de la cuenta tras cerrar Docker. [Persistencia](persistencia-cuentas-mysql.md).

## 12 de noviembre de 2026

Se adaptó el entorno a MySQL y se investigaron la migración pendiente, el error P2021 al ejecutar seed y un conflicto del puerto 8080. [Implementación](migracion-mysql-implementacion.md); [Docker](docker-diagnostico.md).

### Catálogo consolidado

Se prepararon 74 componentes, conservando los 40 IDs existentes; el validador pasó y la API local devolvió 40 registros de la base. No se importaron datos. Ver [catálogo](catalogo-74-integracion.md).

Se retiró la dependencia implícita del catálogo estático en el filtro; pasaron las pruebas y la compilación del frontend. La consulta posterior de main remoto devolvió a522222; queda pendiente su comparación. Ver [catálogo consolidado](catalogo-74-integracion.md).

Se obtuvo y comparó main remoto a522222 frente a b5a601d: incluye cambios de enlaces a tiendas en siete archivos. No se ejecutó pull ni merge; ver [catálogo consolidado](catalogo-74-integracion.md).

Se unificó el catálogo en un JSON; se importaron 74 componentes sin sustituir los 40 IDs anteriores, tras probar una base aislada y crear respaldo. Se detectaron discrepancias técnicas pendientes. La cuenta Google de soporte aún no es administradora: falta implementar y verificar el segundo factor para ese flujo. Ver [catálogo](catalogo-74-integracion.md).

Se trasladaron el catálogo, validador e implementación de compatibilidad antiguos, usados únicamente por pruebas, a fixtures históricos en backend. Una ficha demo sin ruta y sus ofertas se conservaron como referencia. Se adaptó la prueba; pasaron npm test, test:store-links y build del frontend. El cliente HTTP y el constructor activo siguen consultando la API. Ofertas y benchmarks demo activos aún requieren migración; no se reconstruyó Docker.

Se trasladaron ofertas y benchmarks demo al backend y se conectó la interfaz a /api/demo. Se verificaron build y pruebas frontend, construcción del backend y prueba HTTP aislada. No se recrearon contenedores ni se modificó la base. Ver [catálogo](catalogo-74-integracion.md).

Se añadieron nombres en español, unidades y explicaciones breves a la ficha técnica para facilitar la lectura. Pasaron npm test y build de frontend; Docker sigue pendiente. Ver [catálogo](catalogo-74-integracion.md).

Se unificaron las configuraciones TypeScript de herramientas y pruebas, conservando respaldos; se trasladó saved.ts sin referencias a documentación. Pasaron build, pruebas, listado Playwright y build Docker frontend. Ver [revisión](revision-configuracion-2026-11-18.md).

Se revisaron configuraciones duplicadas y se retiraron tres .gitkeep redundantes del frontend. Docker conserva dos .dockerignore por sus contextos separados. Dos archivos antiguos se conservaron al detectarse un cambio indirecto en el CSS compilado. Ver [revisión](revision-configuracion-2026-11-18.md).

Se reunieron las dos revisiones de configuración del 18 de noviembre en un solo documento por secciones; se conservaron copias anteriores en backups. Docker respondió en modo lectura con la ruta demo y la ficha traducida activas; no se reiniciaron servicios.

Se inició la revisión del motor con el prompt aportado. Una generación no listada ahora requiere revisión; pasaron pruebas nuevas, unitarias y API simulada. Quedan dos fórmulas de potencia por conciliar. Ver [motor de compatibilidad](motor-compatibilidad-2026-11-18.md).

Se evitó un rechazo falso de interfaz de almacenamiento y se aclaró el alcance del estado compatible en el constructor. Pasaron pruebas focalizadas, unitarias, API simulada y builds; potencia y despliegue siguen pendientes. Ver [motor](motor-compatibilidad-2026-11-18.md).

19 de noviembre: ambas rutas comparten la estimación provisional de potencia; valores insuficientes quedan para revisión y el recomendador busca otra fuente. La refrigeración líquida ya no usa el límite de altura de aire. Pasaron pruebas focalizadas y HTTP simuladas; Docker activo sigue pendiente. Ver [motor](motor-compatibilidad-2026-11-18.md).

23 de noviembre: se aclaró la BIOS, se normalizaron mayúsculas y espacios en sockets y RAM, y LGA115x de cooler requiere revisar su kit. Pasaron pruebas focalizadas, unitarias, API simulada y build. Se excluyó .git del contexto Docker backend; sin tocar base ni reiniciar servicios. Ver [motor](motor-compatibilidad-2026-11-18.md).

23 de noviembre: normalización de texto ampliada a generación, formatos y almacenamiento, con equivalencias acotadas de socket y RAM. Pasaron 11 pruebas focalizadas, tres unitarias, tres API simuladas y compilación Docker; dependencias locales y typecheck pendientes. Ver [motor](motor-compatibilidad-2026-11-18.md).

23 de noviembre: reglas del motor separadas y comentadas en un módulo, conservando la entrada anterior. Comparación de 1.756 selecciones, 11 pruebas focalizadas, tres unitarias, tres API simuladas y compilación Docker aprobadas. Guía y prioridades en [motor](motor-compatibilidad-2026-11-18.md).

25 de noviembre: revisión de enlaces aportados por el usuario, con resultados de acceso, discrepancias y variantes separadas; no se modificaron catálogo ni base. Ver [fuentes](revision-fuentes-2026-11-25.md).

25 de noviembre: identificado el SKU ACFRE00182A de la Liquid Freezer III Pro 240 A-RGB con fabricante y oferta de Cometware; variante documentada, sin importación. Ver [fuentes](revision-fuentes-2026-11-25.md).

25 de noviembre: normalización Mini-ITX, aviso sobre mínimo de fabricante y variante ARCTIC A-RGB en ejemplo. Validación de 75 registros, 14 pruebas focalizadas, tres unitarias y tres API simuladas aprobadas; imagen compilada sin recrear contenedor ni importar datos. Ver [motor](motor-compatibilidad-2026-11-18.md).

25 de noviembre: preservado texto de hardware aportado; 17 fichas de referencia y dos ajustes verificados en ejemplo, sin importar a MySQL. Pasaron validación, 15 pruebas focalizadas, tres unitarias, tres API simuladas y compilación Docker. Ver [catálogo](catalogo-74-integracion.md).

25 de noviembre: mínima de fuente de dos GPU, comprobación condicionada del 4000D y referencias de fabricante disponibles en API e interfaz preparadas. Pasaron 18 pruebas focalizadas, unitarias, API simulada, interfaz y compilaciones. API antigua consultada sin escribir: 74 piezas y 16 referencias coincidentes. Sin migración ni reinicio. Ver [guía SENA](pruebas-presentacion-sena-2026-11-25.md).

25 de noviembre: respaldo restaurado en MySQL aislado, ensayo de actualización y tres cambios transaccionales en catálogo; 75 piezas y cero diferencias comparadas. Vista previa local :18082 probada en Chrome y contra MySQL real; servicio anterior conservado. Ver [motor](motor-compatibilidad-2026-11-18.md).

25 de noviembre: ajustado el valor mostrado de potencia para no bajar del mínimo de fabricante; 19 pruebas de motor/comparación y tres API simuladas pasaron en imagen final. Vista previa actualizada y comprobada otra vez con MySQL y Chrome.

25 de noviembre: regla de capacidad y ranuras para dos placas MSI, con límites y falta de datos comprobados; 19 pruebas focalizadas, una de comparación y tres API simuladas aprobadas. Vista :18082 probada con RAM existente y MySQL.

25 de noviembre: referencias de conectores para dos GPU y fuente MSI, siempre pendientes de confirmación física. Pasaron 20 pruebas focalizadas, una de comparación y tres API simuladas; aviso verificado con MySQL en vista :18082.

25 de noviembre: recorrido del constructor completo en Chrome sobre la vista temporal y MySQL real; ocho piezas seleccionadas y diagnósticos de RAM y conectores observados, sin guardar ensamble ni iniciar sesión.


## 25 de noviembre de 2026 — Acceso al constructor

Se añadió en la copia de VS Code una barrera de sesión para abrir el constructor y añadir piezas; la generación por API también exige usuario. El guardado ya exigía sesión. Compilación frontend correcta. La compilación backend local falló por dependencias ausentes y cliente Prisma desactualizado. No se verificó el flujo integrado ni se reconstruyó Docker. Pendiente: probar sesión y generación, integrar enlaces de tiendas con precios y existencias claramente identificados y revisar Git. No se realizó pull ni migración.

25 de noviembre: se retiraron los dos auxiliares Python creados en el worktree de integración. El backend compiló en una imagen Docker de prueba con dependencias y cliente Prisma generados; las tres pruebas unitarias pasaron sin red. Pendiente comprobar sesión completa en navegador, integrar tiendas y ofertas, y revisión Git. La imagen no reemplazó servicios existentes.

25 de noviembre: se añadieron enlaces documentales de Tauret, Enjoy y Speed Logic para tres modelos, y una sección de consulta en Ofertas. Precios y existencias no son automáticos; las ofertas demo siguen señaladas. Compilaron frontend y backend en imagen de prueba. Pendientes: actualizar la vista de prueba, comprobar en navegador acceso y enlaces, ampliar tiendas y revisar Git.

25 de noviembre: se construyó vista temporal en 127.0.0.1:18082 usando la misma base local. En navegador automático se comprobó que /builder sin sesión redirige a login y que Ofertas muestra Tauret, Enjoy y Speed Logic. Mensaje de potencia pendiente de verificación explica datos faltantes. Se compiló frontend y backend. La solicitud directa sin sesión recibió HTTP 403; no identifica por sí sola si el rechazo fue por CSRF o autenticación. Pendiente probar login real, edición de ensambles y mensaje de potencia en navegador. El puerto 8081 sigue con la versión anterior.

25 de noviembre: aplicación frontend/backend reconstruida en localhost:8081 con base existente. Google configurado para retornar a localhost:8081; solicitud inicial respondió con redirección a Google, sin probar acceso real. Constructor anónimo redirige a login y tres tiendas recomendadas visibles mediante navegador automático. Contenedores temporales de 18082 detenidos. Pendiente verificar Google con usuario real y armado completo.

25 de noviembre: favoritos ocultos para visitantes en tarjetas y ficha; la acción también comprueba sesión. Frontend reconstruido en localhost:8081 y comprobado sin sesión en navegador. Favoritos autenticados permanecen temporales en esta versión; no se verificó una sesión real en esta prueba.


## 25 de noviembre de 2026 — Diagnóstico de integración Git

Copia principal feature/backend-api: HEAD y origin/feature/backend-api 316bd00; origin/main a522222 antes y después de fetch. Fetch actualizó referencias y eliminó tres referencias remotas locales obsoletas; no hizo pull. Diferencia entre commits: 1 propio y 22 de main, sin contar cambios locales. 120 rutas preparadas y 18 con cambios sin preparar; cinco rutas nuevas antes de esta nota. Se creó copia de integración en worktree revision-integracion-pcdex con diff completo y cinco archivos nuevos, sin archivos ignorados. Simulación merge-tree de commits indicó conflictos en backend, Prisma, Docker, frontend y documentación; no incluyó cambios locales y no se han resuelto. 104 archivos backend/node_modules rastreados; ningún .env privado rastreado por nombre. Búsqueda limitada de patrones conocidos en 122 archivos locales no encontró coincidencias: no garantiza ausencia de secretos ni revisó todo el historial. git diff --cached --check señaló espacios finales en el documento de hardware. Pendientes: revisar secretos y migraciones, resolver integración aislada y probar; sin commit, pull, push ni merge en copia principal. Jira propuesta: integrar autenticación y esquema (aceptación: cuentas existentes y pruebas aisladas sin pérdida); depende de comparar migraciones y respaldos.


## 25 de noviembre de 2026 — Pull aislado del repositorio PCdex

GitHub confirma que PCdex-prueba redirige al mismo repositorio PCdex (ID 1267463139). Se cambió origin a https://github.com/Johan-Franco-Ramirez/PCdex.git. Antes y después de fetch: HEAD feature/backend-api 316bd00, origin/feature/backend-api 316bd00 y origin/main a522222 (1 commit propio y 22 en main, sin cambios locales). Pull real con --no-commit en worktree pull-pcdex-aislado: HEAD 316bd00; FETCH_HEAD y MERGE_HEAD a522222; 43 rutas en conflicto. No incluye los cambios locales copiados en revision-integracion-pcdex. No se ejecutó pull en la carpeta de VS Code, ni migraciones o cambios en la base. Diferencia crítica: ambos esquemas MySQL tienen modelos diferentes (User/Component/PcBuild frente a Usuario/Componente/Ensamble); no son intercambiables automáticamente. Pendiente revisar migraciones, autenticación, catálogo y builds por función, integrar los cambios locales, pruebas aisladas y revisión de secretos antes de publicación. Jira propuesta: reconciliar esquemas y migraciones; aceptación: las cuentas, catálogo y ensambles existentes se conservan y se comprueban en copia aislada; depende de inventario y restauración comprobada. No se crearon tareas remotas.


## 25 de noviembre de 2026 — Compatibilidad de contraseñas

Se trasladó desde la copia aislada al proyecto de VS Code un verificador de los formatos históricos scrypt local y main. El inicio de sesión admite contraseñas históricas de 8 a 128 caracteres; el registro nuevo conserva el mínimo de 12. No se migraron cuentas ni se modificó la base. Se compiló el backend en Docker y pasaron la prueba del verificador, tres pruebas unitarias y una prueba con Google/correo simulados sin red. No se verificó Google real y los contenedores activos no se actualizaron. Permanecen 28 conflictos en la copia de integración; no se realizó pull ni push en esta carpeta.

25 de noviembre: se probó el código de autenticación de VS Code con una cuenta ficticia trasladada desde main en MySQL temporal. El inicio con contraseña histórica y Google simulado pasaron; la prueba no confirma Google real ni aplica migraciones a la base local. La copia de integración conserva 27 conflictos pendientes.

25 de noviembre: se registró el plan de integración, las reglas de conciliación y el prompt de continuidad. Diagnóstico: 27 conflictos en la copia aislada, ninguno activo en VS Code; estado y referencias sujetos a nueva comprobación. No se hizo pull, migración, push ni lectura de credenciales.

25 de noviembre: se actualizó la prueba API v1 para el mensaje de potencia vigente y para comprobar que generar ensambles requiere sesión. La primera aplicación de la edición omitió una referencia de prueba; se corrigió inmediatamente. En la ejecución final pasaron las tres pruebas con Prisma simulado en contenedor sin red. No se modificaron la base de datos ni las credenciales.

25 de noviembre: se incorporó al backend local la ruta de edición del nombre del perfil, con usuario obtenido de sesión y comprobación CSRF existente. Se comprobó en MySQL temporal con cuentas ficticias: sin sesión, sin CSRF y con usuario ajeno en el cuerpo se rechaza; otra cuenta no se modifica. El backend de VS Code compiló en imagen Docker separada. No se ha conectado la pantalla de perfil, no se actualizó el contenedor activo ni se probaron credenciales reales. La integración general continúa con 26 conflictos en la copia aislada.

25 de noviembre: se ajustó el formato de errores de perfil al contrato error.message utilizado por el frontend local. La versión oficial coincide con el módulo probado; pasaron cinco pruebas en MySQL temporal con proveedores de Google y correo simulados. No se actualizó el contenedor activo ni se modificó la base real.

## 25 de noviembre de 2026 — Interfaz oficial y datos mostrados

Se trasladaron a la carpeta oficial del proyecto los cambios revisados de navegación, comparación, ficha y perfil. Se guardó fuera del repositorio un respaldo local de los cuatro archivos reemplazados; no contiene credenciales. La interfaz oficial dejó de consumir /api/demo y de mostrar benchmarks y ofertas simuladas; Ofertas presenta enlaces del catálogo y remite a cada tienda para consultar precio y disponibilidad. Los precios provisionales del catálogo se conservan identificados como estimaciones. El backend demo se mantiene por compatibilidad y no constituye una fuente de precios reales.

Se reconstruyó frontend y se inició la aplicación oficial con la base existente, sin ejecutar migraciones ni borrar volúmenes. Compilación frontend correcta; API real: 75 componentes. En navegador contra servicios reales se vieron nueve enlaces de tiendas y se comprobó la redirección a login para un visitante que intenta abrir el perfil. En otra prueba de navegador con API simulada pasaron guardado del nombre con CSRF, protección de invitado, enlaces y ausencia de consultas demo. También pasaron npm test (incluye compatibilidad simulada) y npm run test:store-links. El contenedor temporal creado para la interfaz se detuvo. No se realizó prueba con una cuenta Google real ni se comprobó la disponibilidad o el precio actual en las tiendas.

Pendiente: conciliar las funciones y datos de main, completar y probar los puentes y migraciones en bases aisladas, revisar secretos y resolver los conflictos restantes de la copia de integración antes de pull, commit o PR. Los favoritos autenticados de la versión local siguen siendo temporales; no se afirma su persistencia real. No se hizo pull, push, merge ni cambio de datos en la base de trabajo.

Jira propuesta, no creada: integrar favoritos persistentes y conciliación de cuentas. Pasos: comparar esquemas, implementar puente sin equivalencias supuestas y probar con copia recuperable aislada. Aceptación: cada usuario conserva y recupera únicamente sus propios favoritos y cuentas existentes; depende de validar migraciones y respaldo restaurable.

## 25 de noviembre de 2026 — Reanudación de conflictos Git

Se comprobó por consulta de referencias, sin fetch ni pull, que main sigue en a522222 y feature/backend-api en 316bd00. En la copia aislada se concilió la bitácora preservando íntegramente la versión oficial y las dos versiones en conflicto, con rótulos históricos; se guardó copia previa y se comprobó ausencia de marcadores. Quedan 25 rutas en conflicto en la copia aislada; la carpeta oficial no tiene conflictos activos pero todavía no integra main. No se cambió ningún dato ni configuración de la base, y no se hizo commit, push ni merge.

La inspección de rutas rastreadas encontró 104 archivos de backend/node_modules tanto en el índice local como en main, ningún archivo privado .env rastreado por nombre y ningún respaldo detectado por las rutas o extensiones comprobadas. La búsqueda por nombre no garantiza ausencia de secretos. Retirar dependencias del índice requiere revisión coordinada del conjunto final de cambios; no se borraron archivos ni se modificó el índice oficial.

## 25 de noviembre de 2026 — Repositorio existente y propuesta de favoritos

El resultado de git status entregado por Johan confirma la rama feature/backend-api y cambios preparados, sin preparar y nuevos; no se creó otro repositorio. En el pull aislado se concilió el README principal con la descripción de main y el arranque oficial comprobado: quedan 24 archivos en conflicto. Se validó en modo silencioso la configuración Compose oficial y se comprobaron los enlaces de ese README. La solución aislada debe revisarse de nuevo al resolver Compose y todavía no se trasladó a VS Code.

Se preparó una interfaz candidata de favoritos persistentes. Compiló y una prueba de navegador con API simulada comprobó guardado, recarga, aislamiento entre dos usuarios, errores, eliminación y envío de CSRF. Por separado se repitieron cinco pruebas del backend candidato con MySQL temporal; pasaron, con proveedores Google y correo simulados. La primera invocación con Windows PowerShell 5 falló antes de crear recursos; con PowerShell 7 pasó. No se ejecutó una prueba integral de la interfaz candidata contra ese backend real. ESLint todavía señala un error de efecto de redirección ya presente en el router oficial. No se trasladó la propuesta ni se modificó la base de trabajo; en la aplicación oficial los favoritos permanecen temporales. Sin pull, commit, push ni merge.

Jira propuesta, no creada: validar favoritos persistentes de extremo a extremo. Pasos: integrar interfaz y backend candidatos en entorno aislado, ensayar migraciones con respaldo restaurable y resolver la conciliación. Aceptación: persistencia y aislamiento al cerrar sesión, protección CSRF, control de errores y conservación del catálogo y ensambles. Depende de completar la estrategia de datos entre main y la rama local.

### 27 de noviembre: verificación de continuidad

Consulta de solo lectura mediante GitHub: `main` apunta a `a52222203f20154b327cf7d3ba58ad6f52bfab01` y `feature/backend-api` a `316bd00f4c44cadaea104827bbf1486bc22ccdcd`; coinciden con las referencias locales y el merge aislado. `git ls-remote` falló por resolución de github.com; el conector sí respondió. No se hizo fetch ni pull.

En VS Code se contaron 120 rutas preparadas, 25 con cambios sin preparar y 11 archivos nuevos (pueden solaparse); no hay conflictos Git. El índice contiene 104 archivos rastreados bajo node_modules. `git diff --cached --check` informa espacios finales y línea en blanco final en `docs/seguimiento/informacion-aportada-hardware-2026-11-25.txt`; no se corrigió ni alteró el índice. En la copia aislada queda un conflicto en `backend/src/modules/auth/auth.routes.ts`, y `git diff --cached --check` no informó errores. No se hicieron pruebas de ejecución ni modificaciones de código o base en esta revisión.

Pendientes: conciliar por función los contratos antiguos de main con el candidato de credenciales, sesiones, CSRF, Google, TOTP y perfil; diseñar y probar el tratamiento de cuentas Google antiguas sin inferir si conocen una contraseña; revisar los historiales y puentes de datos y verificar restauraciones aisladas; comparar y trasladar archivos individualmente y repetir pruebas. Antes de modificar una base de trabajo, identificar el destino, comprobar una restauración del respaldo y solicitar autorización específica. Antes de retirar dependencias rastreadas del índice, explicar el efecto y solicitar autorización explícita. No se recomienda pull todavía.

Jira propuesta, no creada: **Conciliar autenticación y migración sin pérdida**. Pasos: inventariar rutas y formatos de ambas ramas; implementar adaptadores y estrategia de Google antiguo; probar contratos, aislamiento de usuarios y migraciones desde ambos historiales sobre restauraciones aisladas; revisar cada archivo trasladado. Aceptación: sesiones, CSRF, contraseñas históricas, Google, TOTP, perfil y clientes anteriores funcionan; los datos conservan su relación sin equivalencias supuestas; respaldo y restauración verificables. Dependencias: acceso a las referencias actuales, resolución del conflicto y plan de migración autorizado para cualquier base de trabajo.
