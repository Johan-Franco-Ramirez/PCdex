# Bitácora consolidada de PCdex

**9 de diciembre de 2026 — corrección de pruebas por actualización de precios:** se reprodujo localmente el fallo CI de `test:unit:all`: Prisma, TypeScript, build y 46 de 48 pruebas pasaban, pero casos de `chat.test.ts` mantenían el supuesto de una placa sin precio, el total fijo anterior de una alternativa de oficina y que 5 M COP aún alcanzaban para gaming. El catálogo actualizado ya asigna precio a la ASUS PRIME B760M-A D4; se conservaron las comprobaciones funcionales de incompatibilidad y presupuesto, reemplazando valores dependientes del catálogo por invariantes: total conocido positivo, déficit igual a total menos presupuesto y estados actuales de gaming/oficina con 5 M COP. Tras el ajuste, `test:unit:all` pasó 48/48 y el validador confirmó 75 componentes. La validación Prisma local quedó bloqueada únicamente porque no hay `DATABASE_URL`; no se modificaron la lógica de recomendación, Prisma, migraciones ni MySQL. Ver [detalle](correccion-pruebas-precios-2026-12-09.md).

**9 de diciembre de 2026 — Corrección integral de UX/UI, PROD-01, Menú Hamburguesa, 8 Barras de Presupuesto e Historial IA:** Tras auditar las capturas y reproducir las fallas en navegador, se capturó primero `IA_historial_antes.png` y se ejecutaron cuatro bloques de corrección y verificación. En **PROD-01**, `catalog.presenter.ts` y `StoreLinks.tsx` (alimentado desde `CatalogDetail.tsx` y `StoresPage.tsx`) pasaron a mostrar estado de verificación (`Pendiente de verificación en tienda`), tipo de enlace (`PRODUCTO_DIRECTO` vs `BUSQUEDA`), tipo de precio (`DEMO`, `ESTIMATED`, `CONSULTED`, `NO_DISPONIBLE`), fuente, fecha de referencia, SKU, disponibilidad y condiciones comerciales sin alterar ni simular tablas de ofertas en MySQL. En **navegación responsive**, se corrigió en `layout.css` la especificidad CSS que dejaba visible `.mobile-nav-toggle` en escritorio (`.home-header button.mobile-nav-toggle`) y se añadió `matchMedia('(min-width: 761px)')` y cierre con tecla `Escape` + retorno de foco en `AppRouter.tsx`. En **presupuesto**, `budget-summary.ts` incorporó `barrasCategorias` para las 8 categorías canónicas con porcentaje real en centavos (sin truncar excesos `> 100 %`, tratando `null` como desconocido y marcando categorías opcionales), renderizadas directamente en `BudgetSummaryPanel.tsx` con iconos y etiquetas accesibles. En **asistente IA**, se eliminó el drawer incrustado en `.chat-top-banners`, se unificó la carga abortable de conversaciones (`AbortController` + contador de secuencia) en `ChatWorkspace.tsx`, se separó el layout lateral de 2 columnas en escritorio (`>= 1024 px`, cabecera apilada para evitar compresión) y vista dedicada en tablet/móvil (`<= 1023 px`) con botón `Volver a la conversación`, manejo de errores/401 y cierre de `mobileHistoryOpen` con `matchMedia` en `ChatPage.tsx`. Validado mediante suites unitarias (`budget-rules.test.ts`, `test-budget-and-captcha-ui.mjs`, `test-store-links.mjs`), `responsive-and-captcha.e2e.mjs`, `verify-improvements.e2e.mjs` y `audit-full-ux.e2e.mjs` en 13 resoluciones (`320`–`2560 px`), orientación horizontal (`844×390`), zoom (`125–200 %`), recorrido de 10 pasos del historial IA en `1440/768/390`, capturas reales antes/después en `evidencias/` y [matriz de pruebas de diseño](matriz-pruebas-diseno-2026-12-09.md).

**9 de diciembre de 2026 — Mejoras integrales (Responsive, Auto-Scroll Constructor, Términos/Privacidad/Consentimiento y Gemini exclusivo):** Se restringió `backend/src/modules/chat/chat.providers.ts` y `.env.example` para usar **Google Gemini** exclusivamente (`AI_PROVIDER=gemini`, `GEMINI_MODEL=gemini-2.5-flash`) sin fallback automático hacia Ollama/OpenAI/Groq/OpenRouter, mapeando errores `401/403`, `404`, `429`, `408/504` y `502`. Se implementó validación y trazabilidad de consentimiento legal en el servidor (`backend/src/modules/auth/legal.ts`, `session.ts`, `auth.routes.ts`, `google.routes.ts`), impidiendo falsificar fechas/versiones/usuario y exigiendo aceptación expresa en `#/register` y para cuentas nuevas de Google OAuth (`#/login?google_consent=1`), declarando `persistedInDatabase: false` sin alterar las migraciones de MySQL (`propuesta-migracion-consentimiento-legal.md`). En frontend se crearon las páginas públicas `#/terms` (`TermsPage.tsx`, 17 secciones) y `#/privacy` (`PrivacyPage.tsx`, 16 secciones conforme a Ley 1581 de 2012 y Decreto 1074 de 2015), `SiteFooter.tsx`, menú móvil colapsable (`<= 760 px`), sección de privacidad/consentimiento en `ProfilePage.tsx`, preservación de borrador de registro (`registerDraft`), ocultamiento del botón flotante de IA en rutas excluidas (`#/ai`, `#/terms`, `#/privacy`, `#/login`, `#/register`), alcance seguro `.app-shell header`/`.app-shell footer` en `component-detail.css`, auto-scroll inmediato tras generación exitosa en modo automático y mixto (`BuilderPersisted.tsx`, conservando propuesta previa ante error) y UX exclusiva de Gemini con botón Reintentar (`ChatWorkspace.tsx`, `chat.css`). Se ejecutaron suites unitarias, HTTP mockeadas (`chat.test.ts`, `legal-consent.test.mjs`, `captcha-auth-flow.test.mjs`, `auth-providers.test.mjs`, `api-v1.test.ts`), `check-domain.cjs`, `eslint`, `vite build` y Playwright en 12 anchos (`320`–`2560` px) generando las evidencias PNG reales y `TST_resultados_*.txt` en `docs/seguimiento/evidencias/`. La consulta viva contra Gemini queda bloqueada por ausencia de `GEMINI_API_KEY` privada en el entorno.

**9 de diciembre de 2026 — Plan de Mejoramiento N.º 1 (entorno nativo sin Docker, doble CAPTCHA, autoridad económica, proveedores, responsive y pruebas):** Se preparó el worktree limpio `PCdex-plan-mejoramiento` sobre la rama `correcciones/plan-mejoramiento-nativo` (desde `origin/correcciones/plan-mejoramiento` `1b76e9d`) preservando intacto el clon original en `PCdex`. Se instalaron dependencias nativas (`npm ci`) y se generó Prisma Client v6.19.0 sobre Node.js v24.15.0 sin usar Docker ni alterar la base MySQL. Se eliminó el doble CAPTCHA mediante exclusión mutua del widget de login/Google en `AuthForm.tsx`/`GoogleChallengeButton.tsx`, limpieza `StrictMode` en `TurnstileWidget.tsx`, guardas anti doble envío y prueba de sesión `registerCaptchaProof` de un solo uso entre `/api/auth/verification/email` y `/api/auth/register`. En backend se centralizó `budget-summary.ts` (centavos enteros, saldo restante, exceso, porcentaje, estrategia real determinista por perfil y rechazo HTTP 400 a manipulaciones del cliente) y se añadieron metadatos `proveedores_referencia` en `catalog.presenter.ts`. En frontend se integró `BudgetSummaryPanel.tsx` e impacto de cambio de componentes en `BuilderPersisted.tsx`, distinción `DEMO`/`ESTIMATED`/`NULL` y enlace directo vs búsqueda en `StoreLinks.tsx`/`ComponentCard.tsx`/`CatalogDetail.tsx`/`StoresPage.tsx`, además de correcciones responsive `320`–`1920` px (`index.css`, `layout.css`, `chat.css`, `confirmation-dialog.css`). Se añadieron `budget-rules.test.ts`, `test-budget-and-captcha-ui.mjs`, `responsive-and-captcha.e2e.mjs` y documentación nativa y del Plan de Mejoramiento (`guia-ejecucion-nativa-windows.md`, `doc-02-reglas-negocio-plan-mejoramiento.md`, `doc-09-pendientes-riesgos-y-adopcion.md`). Quedan pendientes la prueba contra MySQL real (credenciales/base dev), Ollama nativo, ubicación de `Correccion proyecto`/`DOC-08` `.xlsx` y confirmación de responsables §20.1.
### 9 de diciembre de 2026 — precios aportados para 35 componentes

Se actualizaron únicamente los 35 componentes sin precio de `backend/api/ejemplos/catalogo-verificado.json` con los importes COP y tiendas proporcionados por el usuario. No se agregaron, borraron ni renombraron componentes; la fuente conserva 75 registros y ahora todos tienen precio positivo. Se guardó la tienda y fecha de referencia, preservando las observaciones de variante aportadas para SN7100, NV3 y Lancool 217. `npm run validate:catalog:example` pasó desde backend y no se conectó ni escribió en MySQL. Ver [detalle](actualizacion-precios-catalogo-2026-12-09.md).

### 9 de diciembre de 2026 — rama de plan de mejoramiento

Los cambios locales de documentación sobre instalación y diagnóstico se guardaron en el stash recuperable `stash@{0}` antes de crear la rama `correcciones/plan-mejoramiento`, que sigue a `origin/correcciones/plan-mejoramiento`. Se actualizó la referencia remota con `git fetch --no-tags`; antes y después, ambas referencias correspondieron al commit `1b76e9d` y la comparación indicó cero commits de diferencia en ambos sentidos. No se hizo pull porque no había cambios remotos que bajar. Ver [detalle](seguimiento-rama-plan-mejoramiento-2026-12-09.md).

Una segunda comprobación solicitada de la misma rama confirmó nuevamente `HEAD` y el remoto en `1b76e9d`, sin diferencias. No se hizo pull porque no había cambios nuevos y el árbol contiene la actualización local de precios pendiente de commit.

**3 de diciembre de 2026 — pull de origin/main:** origin/main avanzó de c32be20 a 7e4b673. Se integraron nueve commits en la rama local mediante el merge a9dbac5, resolviendo conflictos de documentación y del contexto de confirmaciones. Se preservó la corrección Fast Refresh y se mantuvo la versión remota del componente/contexto, que contiene la misma separación. El remoto retira el índice antiguo docs/README.md, imágenes de docs/image y logos duplicados de docs/public; el índice vigente está en docs/seguimiento/README.md. Los cambios locales de interfaz se reaplicaron y el stash de respaldo se conserva. No se ejecutaron pruebas después del pull ni se hizo push.

**3 de diciembre de 2026 — mejoras de interfaz:** se creó la rama local mejoras-interfaz. Se sustituyó la marca de texto por el logo horizontal, se conectó logo-pcdex-icon.png como icono y favicon, y se añadió logo-full-pcdex-transparente.png para que el logo se integre con el fondo oscuro; se conserva intacto el original. La propuesta generada se movió arriba del formulario y el listado de piezas sin precio se plegó, manteniendo filtros y fijación mixta. La variante nueva tiene canal alfa; Vite sirvió el PNG y el módulo de marca con HTTP 200. No se ejecutaron compilación, lint ni pruebas; la revisión visual en navegador sigue pendiente. Las mejoras siguen sin commit propio; el merge local está en a9dbac5 y no se hizo push. Ver [detalle](mejoras-interfaz-2026-12-03.md).

**2 de diciembre de 2026 — CAPTCHA ampliado:** se prepararon retos con acciones separadas para registro, recuperación y Google, sin debilitar el login existente. Se conservaron sesión, CSRF, PKCE y segundo factor. Las compilaciones, lint y pruebas simuladas pasaron en contenedores sin red; la verificación real y el despliegue por etapas siguen pendientes. Ver [detalle](captcha-flujos-2026-12-02.md).

**2 de diciembre de 2026 — confirmaciones y protección de ensambles:** el constructor marca cambios de sesión/formulario como pendientes; permite cancelar la navegación o el reemplazo y conservar el estado. Se confirma la eliminación con nombre y cantidad de piezas, el reemplazo de una propuesta visible, la carga de otro ensamble y la salida/cierre de sesión. Se añadieron avisos de `beforeunload` y protección para navegación SPA/hash; guardar/cargar limpia el estado que corresponda. Compiló frontend; el contenedor frontend se reconstruyó solo con `--no-deps`, los tres servicios quedaron saludables y la web/bundle respondieron HTTP 200 incluyendo los textos de confirmación. `git diff --check` pasó. No se ejecutaron pruebas automatizadas ni se tocó MySQL; no hubo commit/push. Ver [detalle](confirmaciones-y-proteccion-ensambles-2026-12-02.md).

**2 de diciembre de 2026 — recuperación de contraseña:** se integraron solicitud y confirmación para cuentas con contraseña. El token aleatorio solo se guarda como SHA-256, vence a los 30 minutos y se consume de forma transaccional; al cambiar la clave, `credentialVersion` invalida sesiones previas. Solicitud genérica, límites por IP y aviso tras el cambio. La migración se ensayó restaurando un respaldo completo en MySQL temporal y se aplicó allí solo la nueva migración; se creó además un respaldo privado restaurable en `C:\Users\Ronny\AppData\Local\PCdex\backups\pcdex-before-password-reset-20261202.sql`. Se aplicó una sola migración a la base local `pcdex` tras comprobar que tenía 13 aplicadas y ninguna fallida. La tabla/índices/FK quedaron verificados. Docker reconstruyó los servicios sin eliminar el volumen; backend, frontend y MySQL quedaron saludables. Compilaron backend/frontend, y la solicitud HTTP con correo ficticio devolvió `202` sin crear filas. No se probaron suites automatizadas ni entrega SMTP real. `.env` no se leyó ni modificó. Sin commit ni push. Ver [detalle](recuperacion-contrasena-2026-12-02.md).

**2 de diciembre de 2026 — auditoría de preparación de despliegue:** revisión estática de README, Dockerfiles/Compose, workflows, variables no secretas del contenedor, esquema/migraciones y endpoints locales. Confirmado: build Docker previo correcto; tres servicios healthy, API ready, catálogo 75, 35 piezas sin precio y chatbot sin proveedor. El formulario muestra Turnstile con banner “Solo para pruebas”; backend en `development`, cookies inseguras para producción, OAuth callback local, claves de prueba activas. `docker-compose.mysql.yml` no pasa `FRONTEND_URL` al backend, de modo que la verificación por hostname real fallaría con el host por defecto `localhost`. El Compose local solo escucha loopback/HTTP, no migra ni importa una base nueva; CI valida PR/main pero no publica; cambios locales siguen sin commit. MySQL no se tocó; no se ejecutaron pruebas automatizadas, auditoría de paquetes, migraciones, commit, push o despliegue. Se documentaron bloqueadores P0, pendientes P1 y plan en [auditoría](auditoria-preparacion-despliegue-2026-12-02.md). La respuesta de test key tiene `hostname=example.com` y omite `action`, según la [documentación oficial de Cloudflare](https://developers.cloudflare.com/turnstile/troubleshooting/testing/); la captura prueba el widget visual, no un login verificado de extremo a extremo.

**2 de diciembre de 2026 — reinicio para verificar CAPTCHA:** a petición del usuario se reiniciaron solo backend y frontend; MySQL siguió en ejecución saludable. Ambos contenedores volvieron a healthy; readiness devolvió `ready`, la página HTTP 200, la cabecera CSP permite `challenges.cloudflare.com` y la configuración API mantiene enabled/required y site key configurada. El navegador local no estuvo disponible para observar el widget o completar un login, de modo que el recorrido final queda pendiente. No se hicieron migraciones ni escrituras en la base y no hubo cambios Git. Ver [detalle](captcha-y-validaciones-2026-12-02.md).

**2 de diciembre de 2026 — compilación Docker de Turnstile:** tras la configuración local del usuario se validó Compose sin imprimir variables secretas. `NODE_ENV=development`, `TURNSTILE_REQUIRED=true` y `TURNSTILE_TEST_MODE=true`; `/api/auth/captcha/config` reportó enabled/required y site key configurada. Las compilaciones de TypeScript backend, TypeScript frontend y Vite pasaron. Se reconstruyeron y actualizaron solo backend y frontend; backend, frontend y MySQL quedaron saludables. `/` respondió HTTP 200, readiness `ready` y CSP incluye el origen de Turnstile. No se ejecutó migración ni se escribieron datos MySQL. El acceso al navegador no estuvo disponible; por eso no se confirmó visualmente el widget ni se completó un login/CAPTCHA, y no se ejecutaron suites automatizadas. No hubo cambios de Git ni publicación. Ver [detalle](captcha-y-validaciones-2026-12-02.md).

**2 de diciembre de 2026 — CAPTCHA y mapa de validaciones:** se integró Cloudflare Turnstile en el login con contraseña. La interfaz obtiene la site key desde una ruta pública de configuración, renderiza el widget y envía el token; el servidor verifica Siteverify, acción `login`, hostname y timeout antes de buscar la cuenta. Se mantuvieron el limitador existente, CSRF y OAuth/TOTP aparte. En producción el CAPTCHA es obligatorio y falla cerrado si no hay configuración; en desarrollo queda apagado si no se configuran claves. Se permitió el dominio de Turnstile en la CSP de Nginx y Compose acepta las variables de configuración. Se añadió una excepción explícita para la respuesta de claves de prueba (`example.com`, sin `action`), protegida por `TURNSTILE_TEST_MODE=true` y bloqueada cuando `NODE_ENV=production`. `.env.mysql` no se leyó ni modificó. Se creó un mapa estático con controles existentes y refuerzos recomendados, además de una propuesta Jira no creada. Las compilaciones locales de backend y frontend se intentaron en paralelo, pero Node terminó por falta de memoria antes de informar resultado de TypeScript. Pendiente configurar claves privadas, repetir compilaciones y probar tokens/recorrido real. No se ejecutaron suites de pruebas, migraciones, operaciones MySQL o Docker, ni se hizo commit/push. Ver [detalle](captcha-y-validaciones-2026-12-02.md).

**1 de diciembre de 2026 — participación de componentes sin precio:** la generación automática/mixta considera piezas sin precio después de priorizar candidatos con precio. Devuelve `total: null`, subtotal conocido, `presupuesto_verificable: false` y advertencia; modo mixto permite fijarlas y el guardado crea un borrador `UNVERIFIED`. El adaptador conserva `null`, y los cálculos omiten precios desconocidos. La columna `PcBuild.total` existente guarda el subtotal conocido mientras la vista API separa total y subtotal; no requiere migración. Pasaron backend typecheck/build, generación (3/3), API simulada (3/3), suite backend (3/3), frontend build/tests y Playwright (1/1). Se corrigió el mock Prisma de API para admitir el nuevo `OR`. Compose reconstruyó los servicios y los dejó saludables; HTTP 200, readiness `ready`, 75 componentes, 35 sin precio. MySQL se recuperó de la salida 137 previa; no se ejecutaron migraciones ni se borró el volumen. Las pruebas de escritura usaron API simulada; la lectura de base fue GET. Docker queda corriendo. Se reportaron alertas npm en ambos proyectos, sin aplicar arreglos automáticos. Ver [detalle](constructor-componentes-sin-precio-2026-12-01.md).

**1 de diciembre de 2026 — rama publicada para revisión:** se publicó `constructores-automatico-mixto` en `origin` con los tres commits en español `9ddf375`, `2401e9d` y `067215f`. `main` permaneció en `c4647ac` y no se hizo merge ni se creó un pull request. La rama quedó configurada para seguir `origin/constructores-automatico-mixto`; Git confirmó la misma revisión local y remota (`067215f`) y el árbol limpio antes de esta anotación.

**1 de diciembre de 2026 — revisión para publicar la rama:** se revisaron los archivos modificados y nuevos de `constructores-automatico-mixto`; `origin/main` seguía en `c4647ac`. No se encontraron coincidencias de patrones de secretos en los archivos candidatos y `git diff --check` pasó. Backend typecheck/build y 3 pruebas unitarias pasaron; 8 pruebas de API, generación y migraciones pasaron. Frontend build, lint y pruebas pasaron; Playwright verificó el constructor automático/mixto con API simulada (1/1). Se crearon dos commits locales: `9ddf375` (constructores) y `2401e9d` (migraciones/importación). La documentación se prepara en un tercer commit; la publicación de la rama aún está pendiente en este registro. No se ejecutaron migraciones ni se modificó MySQL durante esta revisión.

**1 de diciembre de 2026 — rama de trabajo:** se creó localmente una rama desde `c4647ac` y, a petición del usuario, se renombró a `constructores-automatico-mixto`. Las modificaciones rastreadas y los archivos nuevos permanecen en el árbol de trabajo; todavía no forman parte de un commit de la rama. No se hizo push.

**1 de diciembre de 2026 — actualización remota y arranque local:** `main` avanzó por fast-forward de `2c8e8bb` a `c4647ac` (commits `0cdf2dd` y `c4647ac`). Se compararon las 13 rutas modificadas por el remoto antes del pull. Se guardaron todos los cambios locales, incluidos los no rastreados, en un nuevo stash y se reaplicaron sin conflictos; el stash permanece como respaldo. El cambio remoto añadió imágenes alternativas para el catálogo, ajustes de la pantalla de administración, documentación y una prueba de huellas de migraciones; la prueba se combinó con la validación local de historiales revisados y pasó (2/2). Las afirmaciones remotas sobre cuentas, ensambles y migraciones describen la instalación del compañero y no se atribuyen a este MySQL. Se reconstruyeron las imágenes de frontend/backend y Compose levantó MySQL, backend y frontend `healthy`. `http://127.0.0.1:8081/` respondió HTTP 200, `/health/ready` devolvió `ready` y `/api/components?limit=100&page=1` entregó 75/75 componentes. No se ejecutaron migraciones nuevas ni se hizo commit o push.

**1 de diciembre de 2026 — arranque completo:** se comprobó el estado local de Git y se conservó todo el trabajo pendiente. Se inició Docker Desktop y se ejecutó `docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app up -d --build --wait` desde la raíz. Las imágenes de backend y frontend compilaron; MySQL, backend y frontend quedaron `healthy`. La web respondió HTTP 200 en `http://127.0.0.1:8081/`, `/health/ready` devolvió `ready` y el catálogo entregó 75 de 75 componentes. No se ejecutaron migraciones adicionales, no se eliminaron volúmenes y no se hizo commit ni push. Durante `npm ci` de las imágenes se informaron 5 alertas en backend (4 altas, 1 crítica) y 14 en frontend (9 moderadas, 4 altas, 1 crítica); requieren revisión de compatibilidad, sin aplicar cambios automáticos.

**30 de noviembre de 2026 — integración y arranque:** se avanzó `main` por fast-forward de `f6d3459` a `2c8e8bb`. Se guardó el trabajo local en `stash`, se resolvieron los conflictos combinando el asistente IA remoto con los constructores automático/mixto y se conservaron pruebas y documentación. Se validó en MySQL aislado la aplicación desde cero de las 13 migraciones y pruebas de chat, sesiones, cuentas, perfil y favoritos. Se hizo un respaldo privado de la base normal y se restauró en un MySQL efímero aislado; el esquema `pcdex` estaba vacío. Después se ejecutó el wrapper `run-prisma-safely.ts deploy` y se aplicaron 13 migraciones a la base normal. El recuperador transaccional comparó e insertó el catálogo documentado de 75 componentes. Se reconstruyeron y levantaron los tres servicios de Docker, conservando el volumen; frontend, readiness, catálogo de 75 elementos y estado HTTP del chat respondieron correctamente. Backend typecheck/build, suite unitaria, 6 pruebas API/generador, MySQL aislado, frontend build/lint/tests y la prueba Playwright focalizada de constructor pasaron. El proveedor IA no está configurado. No hubo commit ni push; los cambios permanecen locales y el respaldo `stash` se conserva. Ver [integración y arranque](resolucion-pull-arranque-docker-2026-11-30.md).

**29 de noviembre de 2026 — constructores automático y mixto:** el constructor local permite solicitar una propuesta automática o fijar componentes para completar el resto. El backend conserva autenticación, presupuesto, diagnóstico determinista, validaciones y advertencias; guardar sigue siendo voluntario. Pasaron build, lint y pruebas unitarias frontend, además de 2 pruebas Playwright con respuestas API simuladas y 1 recorrido real omitido por requerir escrituras en base. Pasaron typecheck, build, pruebas unitarias y 6 pruebas HTTP/generador del backend con Prisma simulado. En esta integración aún deben repetirse las comprobaciones; Docker no está disponible en esta sesión.

**29 de noviembre de 2026 — cierre de sesión:** se corrigió la discrepancia de origen entre Compose y el frontend local, que rechazaba escrituras desde `localhost:8081`; una sesión temporal anónima completó el cierre con HTTP 200. No se probaron credenciales reales ni se alteraron cuentas.

**28 de noviembre de 2026 — habilitación autorizada de la copia normal:** se conservó el volumen de MySQL y se aplicaron migraciones revisadas tras comprobar un respaldo restaurable en entorno aislado. La aplicación respondió con frontend, API y catálogo disponibles. Este registro describe el estado de aquella sesión; el MySQL local actual aún debe comprobarse antes de actualizarlo.

**29 de noviembre de 2026 (Finalización visual del catálogo — 75/75 componentes):** Se completó la cobertura visual del catálogo sin modificar MySQL, Prisma ni el backend mediante un manifiesto estático ([catalogImageManifest.ts](../../frontend/src/data/catalogImageManifest.ts)) y **19 archivos WebP transparentes de `600×600`** en `frontend/public/images/catalog/illustrations/` (13 ilustraciones de estudio generadas con IA sin marcas cubriendo 53 piezas + 6 ilustraciones técnicas de estudio en 3/4 renderizadas para PCdex cubriendo 21 piezas de gabinete/PSU estándar/refrigeración tras límite de cuota HTTP 429 de `image-generator`), conservando la fotografía oficial verificada de `motherboard-1` (MSI Store) con respaldo local. Se integró `ComponentImage.tsx` (`card`, `detail`, `thumb`, lazy-loading y fallback sin bucles) en Home, Catálogo, Ficha de detalle, Constructor, Comparador (`StoresPage.tsx`) y tarjetas de propuesta IA (`ProposalCard.tsx`), se ajustó `frontend/nginx.conf` (`/images/` con 404 real y caché), se amplió `test-store-links.mjs` y se creó `frontend/scripts/verify-catalog-images.mjs`. Se reconstruyó únicamente el contenedor `frontend` en Docker (`http://localhost:8081`), pasando `lint`, `build`, `test`, `test:store-links`, `verify:catalog-images` (estático y `--live`: 75/75 `<img>` cargadas con 0 errores 404/JS en Chrome), `test:docker`, `test:unit:all` (40/40), `test-mysql-isolated.mjs` (5/5) y `--browser` (3/3 Playwright con Ollama real), preservando intactos los 75 registros oficiales de MySQL. Ver [informe final de imágenes del catálogo](catalogo-imagenes-final.md).

**29 de noviembre de 2026, segunda comprobación de Docker.** Se reprodujo la pérdida de conexión de Nginx tras sustituir el backend y se corrigió la resolución del alias `api`. Se actualizaron las imágenes del catálogo para consultar los archivos disponibles en la compilación. Se desplegó solo el frontend y Chrome pasó de 31 peticiones locales fallidas a cero. El usuario confirmó el acceso privado con Google a **Mi perfil**. Pasaron las pruebas de MySQL aislado, Chrome y Ollama, y coincidió la huella de 19 tablas oficiales. [Archivos, pruebas y datos del despliegue](correccion-docker-frontend-urls.md).

**29 de noviembre de 2026.** Se compararon HTML, assets y cookies de ambos hosts, se corrigió la entrada canónica en Nginx y se desplegaron las dos imágenes de aplicación. Se cotejaron los contenedores de datos y las huellas de 19 tablas de negocio. [Cambios, pruebas y comandos](correccion-docker-frontend-urls.md).

**29 de noviembre de 2026 (Rediseño del chatbot IA y motor determinístico de recomendaciones):** Se rediseñó integralmente el asistente `PCdex AI` (`ChatFloatingWidget.tsx`, `ChatWorkspace.tsx`, `ProposalCard.tsx`, `ChatMarkdown.tsx`, `chat.css`, estado compartido en `AppRouter.tsx` y `BuilderPersisted.tsx`) incorporando widget flotante persistente exclusivo tras iniciar sesión, composer fijo legible en `360px`–`1920px` (corrigiendo herencia de `<header>` global, altura en `1366x768` y colisión `.auth-submit` vs `.chat-compose .chat-send-btn`) y tarjetas estructuradas con validación de presupuesto y compatibilidad. En backend se implementó separación determinística de intención (`chat.intent.ts`), recomendador exacto por centavos (`chat.recommender.ts`) con soporte documentado de iGPU en 7 piezas para oficina/estudio/trabajo (`hasDocumentedIntegratedGraphics` en `rules.ts`, `compatibility.ts`, `app.ts`, `builds.service.ts`), memoria conversacional persistente con invalidación de propuestas obsoletas (`chat.repository.ts`) y guardia post-LLM (`chat.knowledge.ts`, `chat.service.ts`). Se preservó intacto `pcdex-mysql_pcdex-mysql-data` (`75` componentes activos), se reconstruyó el despliegue Docker (`http://localhost:8081`) y se verificaron `backend test:unit:all` (40/40), `frontend lint/build/test/test:store-links`, `test-mysql-isolated.mjs` (5/5 suites), `test-mysql-isolated.mjs --browser` (3/3 Playwright con Chrome + Ollama real `qwen2.5:1.5b` + 75 piezas), `test:docker` y sonda Chrome en las 5 resoluciones. Ver [informe completo](mejora-chatbot-recomendaciones-pcdex.md).

**29 de noviembre de 2026 (Finalización integral, reconstrucción Docker y auditoría):** Se completó la auditoría y verificación de extremo a extremo de `PCdex` preservando el trabajo previo y el volumen `pcdex-mysql_pcdex-mysql-data` (75 componentes activos verificados en MySQL). Se optimizó `chat.knowledge.ts` y `chat.service.ts` para compactar el prompt de Ollama (`qwen2.5:1.5b`) priorizando la selección y las 8 piezas recomendadas (~38 s E2E), se corrigieron `changeEmail`/`changePassword`/`createPassword` en `frontend/src/services/auth.ts`, la sincronización `selection`/`saved` en `AppRouter.tsx`, el botón para cargar recomendaciones de `PCdex AI` al constructor en `ChatPage.tsx`, la tabla comparativa lado a lado en `StoresPage.tsx`, el `timeout` del proxy `/api` en `vite.config.ts` y el manejo `/assets/` en `frontend/nginx.conf`. Se reconstruyeron las imágenes Docker (`:8081`) y se verificaron ambas modalidades (Docker `:8081` y local `:3000`/`:5173`) junto con unitarias, integración MySQL 8.4 aislada y Playwright + Chrome + Ollama real. Ver [auditoría final](auditoria-final-pcdex.md).

**28 de noviembre de 2026 (Chatbot IA real y correcciones integrales):** Se implementó el módulo completo `PCdex AI` con persistencia por usuario (`ChatConversation`, `ChatMessage`, migración aditiva `202611280001_chatbot_conversaciones`), adaptadores reales para Gemini, OpenAI, Groq, OpenRouter y Ollama (`backend/src/modules/chat/`), contexto fundamentado en catálogo real y compatibilidad, interfaz responsive (`frontend/src/pages/Chat/ChatPage.tsx`) en `#/ai` y botón de generación automática en `#/builder`. Además se corrigieron la paginación SQL de catálogo, protección de `/api/recommendations`, `catalogo-verificado.json` en build/Docker, respeto de `COOKIE_SECURE` y `SMTP_*`, purga periódica de registros caducados, `strict: true` en frontend, cabeceras/proxy en `nginx.conf`, alineación de `docker-compose.mysql.yml`/`backend/compose.yaml`, `backend/.env.example` y CI. No se modificó la base oficial ni los volúmenes Docker; se verificaron compilaciones, tipos, lint, unitarias y suites reales con MySQL 8.0 efímero y Playwright + Chrome. Ver [detalle técnico y pendientes](chatbot-ia-e-integracion-2026-11-28.md).
**28 de noviembre de 2026 — Limpieza e inicio:** Docker no tenía contenedores creados. Se limpió toda la caché de compilación (12,23 GB informados antes de limpiar) y se conservaron imágenes y volúmenes. Se confirmó que el volumen del Compose actual contiene datos (209,7 MB). Se completó `DOCKER_DATABASE_URL` en el `.env.mysql` privado; Compose validó sin mostrar valores. Se rotó la clave local de sesión; las sesiones previas quedan invalidadas. La construcción intentó consultar Docker Hub y no pudo; se iniciaron los tres servicios con imágenes locales existentes. Frontend, `/health/ready` y `/api/componentes` respondieron HTTP 200 y MySQL quedó saludable. No se aplicaron migraciones ni se borraron volúmenes; conciliación del historial pendiente. Durante el diagnóstico, una salida mostró accidentalmente una clave local de cifrado TOTP; cambiarla requiere primero respaldo y re-encriptación o un plan de reconfiguración administrativa.

La comprobación posterior pidió 100 por página a través de Nginx: la API devolvió 75/75 componentes en una página y 75 IDs únicos. Por categoría: CASE 9, COOLER 9, CPU 7, GPU 10, MOTHERBOARD 10, PSU 8, RAM 11 y STORAGE 11. El frontend y `/health/ready` respondieron HTTP 200. No se comprobó autenticación ni el flujo de funciones privadas.

Se verificó la ruta de compatibilidad consumida por el constructor con piezas reales: una diferencia de socket y de tipo de RAM produjo `INCOMPATIBLE`; las variantes coincidentes marcaron esas reglas `COMPATIBLE`. La regla de margen de potencia respondió `UNVERIFIED` para la selección probada. Las consultas no modificaron componentes ni ensambles; no demuestran compatibilidad integral de todas las combinaciones.

Revisión de imágenes: la API devuelve 32 valores `image`, pero en el contenedor frontend no existe `/usr/share/nginx/html/assets/images/components`. Las 31 rutas locales responden con el HTML de fallback de Nginx (`text/html`), no con archivos de imagen; una imagen usa URL externa de MSI. Esto explica que solo se vea una imagen real aunque haya más campos no vacíos.

El 29 de noviembre se validaron y relacionaron los 31 JPG proporcionados en `imagenes.zip` con esos 31 componentes, se copiaron a `frontend/public/assets/images/components/` con nombres estables por ID y se actualizaron las rutas del catálogo fuente a `.jpg`. No se sobrescribieron imágenes existentes. Docker está apagado, por lo que todavía no se cambiaron las rutas de la base activa ni se reconstruyó el contenedor frontend. Próximo paso: iniciar Docker, actualizar solo el campo de imagen de esos 31 IDs y reconstruir/verificar el frontend.

Actualización posterior del 29 de noviembre: Docker volvió a estar disponible. Se sincronizaron en una transacción las 31 rutas de imagen en MySQL; una comprobación previa exigió que cada registro conservara la ruta `.webp` esperada. Se reconstruyó solo el frontend. La API devuelve 31 rutas `.jpg` y las 31 responden con `Content-Type: image/jpeg`. No se ejecutaron migraciones ni se modificaron otros campos de componentes. Quedan 43 componentes sin imagen.

Con el segundo ZIP se validaron 40 JPG y se asignaron a 40 componentes pendientes. Dos fotos se reutilizaron en dos variantes del mismo gabinete y kit DDR4, alcanzando 42 registros. Se dejó sin asignar el Kingston NV2 de 500 GB porque la foto incluida muestra claramente el modelo de 1 TB. Se actualizaron solo campos `image` en una transacción y se reconstruyó únicamente el frontend. Verificación actual: 73 rutas JPG devuelven `image/jpeg`, quedan 1 sin imagen, y `/` y `/health/ready` responden HTTP 200. Sin migraciones ni cambios a otras especificaciones.

El JPG compartido para Kingston NV2 500 GB muestra la capacidad correcta; se copió como `storage-1.jpg`, se añadió su ruta al catálogo fuente y se actualizó únicamente `image` en MySQL. Se reconstruyó solo el frontend. La comprobación final devuelve 74 rutas JPG servidas como `image/jpeg`, cero componentes sin imagen, una URL externa y HTTP 200 para página y disponibilidad. Sin migraciones ni cambios a otras especificaciones.

**28 de noviembre de 2026:** se retiraron 104 archivos de dependencias del seguimiento en el commit local `4759ded`, tras autorización; sus huellas confirmaron que permanecen intactos en el equipo. Se actualizó la guía de instalación y el alias Docker de la API. En contenedores temporales se instalaron dependencias, generó el cliente Prisma y compilaron ambos proyectos; la configuración inicial rechazó una segunda escritura y Nginx conectó con una API simulada sin puertos publicados. La base activa no se migró ni se reiniciaron servicios. npm indicó cuatro alertas altas en backend y trece en frontend, de ellas cuatro altas y nueve moderadas; quedan pendientes de revisión.

Una consulta de solo lectura encontró dos migraciones completadas y ninguna de las seis tablas de integración consultadas en la base activa. El esquema dual no se aplicó a esa base; no reconstruir los servicios contra ella hasta acordar y autorizar una migración específica.

La integración `927444e` se trasladó a la carpeta oficial por avance rápido desde `af462cb`, con una rama local de respaldo. Antes se creó un respaldo privado de MySQL y se comprobó su restauración y conservación en un servidor temporal. Pasaron en aislamiento compilaciones, tipos, lint, pruebas seleccionadas, cuentas y doce migraciones; Google y correo se simularon y Playwright solo enumeró sus pruebas. No se migró ni modificó la base de trabajo, ni se reiniciaron los servicios. Permanecen la protección del esquema dual y cuatro alertas altas de npm para revisión.

## 27 de noviembre de 2026

Se protegió también `prisma:migrate` y se comprobó en un contenedor sin red que bloquea los historiales coexistentes antes de conectar. `otpauth` se mantiene porque lo usa la prueba funcional. La consulta de las ramas remotas confirmó sin cambios `main` y `feature/backend-api`. Las propuestas experimentales permanecen locales y se aclararon los enlaces históricos que no estarán en la integración compartida.

Se seleccionaron dos pruebas de favoritos con repositorios simulados: comprueban separación por usuario, componentes inactivos y rutas protegidas. Ambas pasaron sin conexión a MySQL y quedan disponibles mediante `npm run test:favorites`.

Se generó un árbol temporal con el contenido exacto del índice y se probaron sus archivos, sin incluir candidatos no versionados. Pasaron compilaciones, ambos controles de tipos del backend, lint y pruebas seleccionadas; Playwright identificó dos pruebas funcionales sin ejecutarlas. La búsqueda de patrones habituales en líneas añadidas no encontró coincidencias, pero no constituye una auditoría completa de secretos.

Se restauró la protección frente a historiales de migración coexistentes en los comandos habituales de Prisma y en la imagen Docker. Se corrigieron las pruebas de precios y enlaces, la dependencia de Playwright, las excepciones de archivos ignorados y la prueba de migración para usar por defecto el código integrado. Se incorporaron tres pruebas del frontend con respuestas simuladas. Pasaron compilaciones, lint, pruebas de frontend y backend, tres recorridos de cuentas en MySQL temporal y dos ensayos de migraciones con doce migraciones en MySQL temporal. Google y correo se simularon; no se utilizó la base de trabajo. La imagen Docker se construyó y bloqueó la migración antes de conectar. La auditoría npm indicó cuatro vulnerabilidades altas; quedan para revisión sin actualización forzada. El merge aislado sigue abierto y Git no permitió cambiar de rama durante él.

En la integración posterior al resguardo se corrigieron incompatibilidades de tipos y el manejo de errores del contrato histórico: una solicitud sin CSRF devuelve 403 en lugar de 500. En contenedores aislados pasaron compilación, lint y pruebas del frontend; compilación y tipos del backend; pruebas unitarias, API simulada, seguridad y 19 casos adicionales de catálogo, compatibilidad y HTTP. La comprobación HTTP usa sesiones simuladas y MySQL inaccesible, no la base de trabajo. Quedan pendientes la revisión del índice, las pruebas completas de integración y el traslado a VS Code.

Se conciliaron la bitácora y el estado de ambas ramas; Git dejó de mostrar archivos en conflicto en el área aislada. La integración todavía debe superar las comprobaciones finales y trasladarse a la carpeta oficial. No se hizo pull ni push.

En el código integrado actual se repitieron con éxito tres recorridos de autenticación, perfil y favoritos, y dos comprobaciones de migración desde la estructura de main, con doce migraciones en MySQL temporal. Google y correo se simularon; no se modificó la base de trabajo.

Se adaptaron y ejecutaron las cuatro pruebas antiguas con la aplicación y controles actuales. Pasó la comprobación completa de tipos, seis casos HTTP con sesiones simuladas y tres recorridos de cuentas, credenciales y favoritos en MySQL temporal. El ensayo usa doce migraciones y Google simulado; no accedió a bases reales. Ver [integración](integracion-git-base-2026-11-25.md).

Se corrigieron comprobaciones de tipos en pruebas sin alterar la lógica del producto. Pasaron API simulada, catálogo, compatibilidad y el ensayo de migración con MySQL temporal; este último se adaptó y verificó también con Windows PowerShell 5. En esa comprobación aún aparecían cuatro diagnósticos de tipos en pruebas antiguas de main; se corrigieron después. No se hizo pull ni se modificó la base de trabajo. Detalles y pendientes en [integración de Git y base](integracion-git-base-2026-11-25.md).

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

---

# Historial de la rama antes de la conciliación

# Bitácora consolidada de PCdex

## 18 de noviembre de 2026

### Posible exposición de credenciales

### Limpieza de archivos de entorno

### Actualización de Docker

## 17 de noviembre de 2026

### Google, correo y Git

### Docker, MySQL y Workbench

### API y catálogo

### Organización y respaldos

## 16 de noviembre de 2026

## 15 de noviembre de 2026

## 12 de noviembre de 2026

---

# Historial de main antes de la conciliación

# Bitácora de trabajo

## 17 de noviembre de 2026 - API con búsquedas en tiendas y visualización de imágenes

Se añadió un presentador de catálogo que devuelve enlaces de búsqueda para Amazon y Mercado Libre y expone la imagen existente o `null`. Se conectaron las rutas antiguas y v1. En el frontend se muestra la imagen en tarjetas y detalle, con ilustración genérica ante ausencia o fallo, y se agregó su URL al formulario de Administración. No se alteró el esquema. Se guardó una URL oficial MSI en `motherboard-1`, únicamente al confirmar el nombre y que no tenía imagen; se verificó su presencia mediante la API.

Se realizaron pruebas automáticas de backend y frontend, y se arrancó temporalmente el backend para consultar la base real: ambos listados devolvieron enlaces para 40 componentes; inicialmente ninguno tenía imagen. Después de añadir la imagen MSI hay 1 con URL y 39 sin ella. Los enlaces representan búsquedas y no ofertas verificadas. Quedan pendientes la recopilación de 39 fotografías comprobadas, la reconstrucción Docker y la comprobación visual. Detalles en [API y catálogo](api-v1-catalogo-compatibilidad-generacion.md).

## 17 de noviembre de 2026 - Enlaces a tiendas en la ficha

Se agregó en el frontend una sección responsive de enlaces opcionales a Amazon y Mercado Libre, con apertura segura y validación básica de URL. Se conservó el campo en el mapeo del catálogo y se añadió una prueba automatizada con datos simulados. Pasaron compilación, lint, pruebas existentes y pruebas de los enlaces. No se modificó el backend: el código local revisado no expone `links_tiendas` en `/api/components`; queda pendiente confirmar la integración real y la presentación en navegador. Detalles y tarea Jira propuesta en [API v1](api-v1-catalogo-compatibilidad-generacion.md).

## 17 de noviembre de 2026 - Diagnóstico de acceso al puerto 3307

La captura de Johan muestra un navegador intentando acceder al puerto MySQL. Se revisaron la asignación de puertos de Compose y el proxy de Nginx: el frontend usa 8081 por defecto y 3307 corresponde a MySQL. Se documentó cómo obtener el puerto efectivo y aclarar que el error no demuestra el estado de la base de datos. La consulta directa a Docker desde esta sesión devolvió permiso denegado; pendiente verificación desde la terminal del usuario. Ver [diagnóstico](docker-diagnostico.md).

## 17 de noviembre de 2026 - API v1 de componentes y builds

Se añadieron endpoints versionados para catálogo, compatibilidad y generación, usando las relaciones reales del esquema local y conservando rutas y medidas de seguridad existentes. La nueva validación aplica el margen solicitado y las reglas previas de PCdex. La generación es una búsqueda limitada con precios del catálogo, no garantiza optimización ni guarda la propuesta. No se cambió el esquema, no se ejecutaron migraciones ni se escribieron datos de MySQL.

Pasaron typecheck, las tres pruebas unitarias anteriores y dos pruebas nuevas con Prisma simulado y HTTP local. El daemon Docker rechazó el acceso desde esta sesión; quedan pendientes reconstrucción y prueba con MySQL real. Archivos, contrato, comandos, límites y tareas Jira: [API v1](api-v1-catalogo-compatibilidad-generacion.md).

## 17 de noviembre de 2026 — Resultado de Git y Docker aportado por Johan

Johan ejecutó `git pull` en `feature/backend-api` y obtuvo `Already up to date`; ese comando actualizó referencias remotas, pero no integró `main`. Luego ejecutó `git fetch origin`. Se verificó que `origin/main` apunta a `545663e` y la rama actual sigue en `098226d` con cambios locales. Docker funciona en su terminal y hay tres volúmenes PCdex listados; sus datos aún no se inspeccionaron.

Se compararon los esquemas locales y remotos de forma estática: modelos de usuario, sesión, componentes y ensambles tienen estructuras diferentes; el límite remoto de ID de usuario es 30 caracteres frente a UUID locales de 36, y los campos TOTP locales no aparecen en el modelo remoto inspeccionado. La comparación y la consulta de conteos sugerida se documentan en [revisión de actualización](revision-pull-docker-2026-11-17.md).

No se integró `main`, no se reconstruyeron imágenes ni se ejecutaron migraciones: desde la sesión del asistente el daemon sigue rechazando el acceso y debe preservarse la información existente. Pendiente: consultar conteos sin datos personales, respaldar y ensayar integración en una base aislada.

## 17 de noviembre de 2026 — Revisión de cambios remotos y Docker

Johan solicitó actualizar Docker con la última versión y documentar el pull. Se comprobó que esta copia está en `feature/backend-api` commit `098226d`, con cambios locales sin confirmar; el último pull registrado localmente ocurrió el 4 de noviembre. En GitHub, `main` estaba en `545663e`, nueve commits por delante del commit local, y `feature/backend-api` coincidía con él. La revisión identificó cambios de Compose, esquema, migraciones y verificación por correo que requieren integración cuidadosa.

No se ejecutó pull ni merge: las modificaciones locales se superponen con cambios remotos y necesitan conservarse y revisarse. El acceso al daemon Docker devolvió permiso denegado; no se reconstruyeron ni iniciaron contenedores. No se ejecutaron migraciones ni se tocaron bases o volúmenes. Ver [revisión detallada](revision-pull-docker-2026-11-17.md) para las diferencias, procedimiento y propuesta de Jira. La funcionalidad de la versión remota no se ha probado en este equipo.

## 17 de noviembre de 2026 — Archivo de ejemplo para el catálogo

Se preparó `backend/api/ejemplos/catalogo-verificado.json` con un ejemplo por cada una de las ocho categorías actuales, sin precios ni existencias inventados, y un validador que reutiliza los controles de la API. Se añadieron fuentes y limitaciones en `catalogo-ejemplo-api.md` y se documentó por qué `dist` contiene JavaScript generado por TypeScript para Node.js. El validador confirmó ocho registros, IDs únicos, cobertura de categorías y ausencia de precios; también pasaron typecheck y build. No se importaron datos ni se modificaron los existentes. La importación en MySQL sigue pendiente de prueba aislada.

## 17 de noviembre de 2026 — Reglas Git centralizadas para backend

**Solicitud:** retirar el `.gitignore` del backend y mantener sus reglas en la raíz del proyecto.

**Cambios:** se trasladó la exclusión específica `backend/data/` y se conservaron las reglas existentes para dependencias, compilaciones y variables de entorno; se añadieron patrones para algunos archivos generados y temporales. Se eliminó `backend/.gitignore`. El `.gitignore` propio del frontend permanece. No se cambió `.dockerignore`, que controla el contexto de compilación de Docker.

**Alcance:** las reglas no dejan de seguir archivos que ya están en el índice. Al revisar el repositorio se observó que `.env`, `backend/.env` y archivos de `backend/node_modules` ya estaban bajo seguimiento; su retirada del índice y la posible rotación de secretos compartidos requieren una intervención separada. Las reglas de `.github/` y `.vscode/` se conservaron como estaban.

## 16 de noviembre de 2026 — Organización de imágenes

Se trasladaron las tres imágenes que estaban sueltas en `docs` a la carpeta existente `docs/image`: el diagrama de despliegue, el diagrama de actividades y la imagen de WhatsApp. Se comprobó que no hubiera archivos con el mismo nombre en el destino y no se encontraron referencias a estos nombres en los Markdown de `docs`. Se actualizó el índice. No se alteraron los documentos ni el código de la aplicación.

## 16 de noviembre de 2026 — Organización de la documentación

**Objetivo:** mantener visibles los documentos oficiales y reunir los registros del proyecto en un lugar fácil de consultar.

**Cambios:** se trasladaron diez archivos Markdown de seguimiento a `docs/seguimiento/`, se creó un índice para esa carpeta y se actualizaron enlaces en los índices y documentos que apuntaban a las rutas anteriores. Los documentos oficiales y sus imágenes permanecieron en su ubicación. No se cambiaron aplicación, base de datos ni contenedores.

**Verificación:** comprobar los enlaces Markdown locales y la existencia de los archivos trasladados; no se requieren pruebas de aplicación para este cambio documental.

## 16 de noviembre de 2026 — Persistencia de cuentas y configuración MySQL

Johan aclaró que la cuenta registrada no queda disponible después de cerrar el entorno y solicitó usar solamente MySQL y retirar el documento de sesión. La revisión de código muestra `prisma.user.create` en registro y un volumen nombrado en Compose; la causa real no se ha confirmado.

Se convirtieron las tres entradas Compose antiguas en alias de `docker-compose.mysql.yml` bajo el mismo proyecto, se retiraron los scripts y archivo histórico del proveedor anterior y el documento de sesión solicitado, se añadió `backend/scripts/check-mysql.ts` para informar base y conteos sin mostrar datos personales, y se creó `docs/persistencia-cuentas-mysql.md`. Se actualizaron README y package.json. No se eliminó ninguna base ni volumen. Los documentos académicos y registros históricos todavía pueden mencionar el motor anterior y no se revisaron ni alteraron en masa.

Validación: las cuatro configuraciones Compose declararon el mismo volumen lógico; typecheck y tres pruebas unitarias correctas. El motor Docker rechazó la conexión y la consulta local no alcanzó MySQL: falta ejecutar la guía en PowerShell y confirmar la persistencia con datos reales.

## 15 de noviembre de 2026 — Diagnóstico de sesión tras cerrar Docker

**Reporte:** Johan indica que debe iniciar sesión nuevamente después de cerrar Docker y volver a entrar. No se ha confirmado pérdida de cuentas o ensambles ni el intervalo transcurrido.

**Revisión:** se inspeccionaron el almacenamiento de sesiones, autenticación, cliente frontend y Compose. Se identificaron cookie de ocho horas, almacenamiento de sesiones en base de datos, eliminación deliberada al cerrar sesión y posible conflicto entre instancias en `localhost` por utilizar el mismo nombre de cookie. No se ha identificado la causa en este caso.

**Cambios:** se creó `docs/sesion-persistencia-diagnostico.md` y se añadió al índice. No se cambió el código de autenticación ni se reiniciaron servicios. **Pruebas:** revisión estática; la sesión no pudo acceder al motor Docker. Pendiente una prueba breve en la misma URL y navegador, sin pulsar cerrar sesión.

## 12 de noviembre de 2026 — Entorno MySQL en funcionamiento

Johan comunicó que funcionó adecuadamente tras los pasos de migración, seed e inicio. Se registra como resultado informado por el usuario; no se recibieron salidas individuales ni se verificó independientemente cada funcionalidad. Pendiente comprobar persistencia tras reiniciar, recorridos completos y adaptar las pruebas automatizadas de base de datos a MySQL. Se actualizaron estos documentos; no se modificaron recursos de Docker ni bases de datos en esta intervención.

## 12 de noviembre de 2026 — Continuación del arranque MySQL

Johan respondió «correcto» tras recibir los comandos de migración y seed, pero no compartió sus resultados individuales. Se preparó la siguiente etapa: comprobar el estado de migraciones y luego iniciar los servicios y verificar el catálogo. No se ejecutaron operaciones sobre Docker o la base desde esta sesión; los resultados siguen pendientes de confirmación.

## 12 de noviembre de 2026 — Migración MySQL pendiente identificada

**Resultado comunicado por Johan:** `prisma migrate status` identificó la base `pcdex` en `pcdex-db:3306` y mostró `202611120001_mysql_initial` pendiente. Esto explica que el seed no encuentre las tablas si no se han creado por otra vía.

**Siguiente paso:** ejecutar `npm run db:deploy` dentro del servicio backend y comprobar su resultado antes del seed. No se ha ejecutado ni validado la migración desde esta sesión. Se actualizó la guía de MySQL y esta bitácora; no se modificaron el código ni los datos.

## 12 de noviembre de 2026 — Error P2021 durante seed MySQL

**Evidencia:** Johan ejecutó el seed en Docker y Prisma informó que no existe la tabla `Category` en la base consultada. Esto demuestra acceso suficiente para obtener ese error, pero no demuestra que se haya aplicado correctamente la migración. Falta la salida de `db:deploy`.

**Revisión:** la migración SQL y su archivo de bloqueo están en el proyecto; el Dockerfile copia el directorio y `.dockerignore` no excluye `prisma`. No se ha inspeccionado el contenido real de la imagen ni la base porque esta sesión no tiene permiso para acceder al motor Docker.

**Acción:** se documentaron comandos de diagnóstico de solo lectura para estado de migraciones y contenido de la imagen. No se cambió código, no se repitió seed ni se ejecutaron operaciones en la base. **Pendiente:** resultados para identificar la causa y decidir una corrección segura.

## 12 de noviembre de 2026 — Adaptación inicial a MySQL

**Solicitud:** adaptar PCdex a MySQL conservando su lógica; Johan indicó que no necesita una base SQL Server anterior.

**Cambios:** esquema Prisma MySQL, migración inicial generada, archivo Compose y volumen nuevos, configuración local con secretos aleatorios y scripts de arranque; archivo SQL Server histórico preservado en `backend/prisma/sqlserver-archive/`. Ajustes de mensajes de la API y documentación. Las pruebas antiguas que creaban bases SQL Server automáticamente quedaron deshabilitadas explícitamente hasta su adaptación.

**Verificación:** Prisma validate y generate, migración SQL generada con diff, Compose config, compilación, typecheck y tres pruebas unitarias exitosas. Docker rechazó acceso desde la sesión; no se aplicaron migraciones ni se comprobó MySQL real. Instrucciones y pendientes en [migración MySQL](migracion-mysql-implementacion.md).

## 12 de noviembre de 2026 — Revisión de MySQL y Docker

**Evidencia:** Johan informa que el entorno funciona y se conectó tras cambiar el puerto. No se comprobó de forma independiente ni se confirmó que las imágenes hayan sido reconstruidas.

**Trabajo:** inspección de Compose, esquema, migración y referencias SQL Server; consulta de documentación oficial de Prisma y Aiven. Se creó `docs/analisis-migracion-mysql.md` y se enlazó en el índice. Se identificaron dos configuraciones con volúmenes diferentes y un alias; no se puede determinar si ambos volúmenes físicos existen o qué datos contienen.

**Pruebas:** revisión estática; los comandos de listado del motor respondieron permiso denegado desde esta sesión. No se cambió el proveedor, no se migraron datos ni se eliminaron recursos. **Pendiente:** confirmar motor definitivo, preservación de datos, inventario Docker y pruebas del plan de migración.

## 12 de noviembre de 2026 — Puerto Docker 8080

**Evidencia compartida:** al iniciar Compose, SQL Server apareció saludable y el backend iniciado; el frontend no pudo publicar `127.0.0.1:8080` por un error de acceso al puerto en Windows. No se ha identificado el proceso o reserva responsable.

**Trabajo:** revisión de `docker-compose.functional.yml`, `.gitignore` y nombres de variables de entorno sin mostrar valores secretos. Se documentó el uso temporal del puerto 8081 y su origen correspondiente en `docker-diagnostico.md`. Se recomendó versionar documentación compartible y excluir datos sensibles o generados de forma selectiva.

**Archivos modificados:** `docs/docker-diagnostico.md` y `docs/bitacora.md`. **Pruebas:** no fue posible verificar el nuevo puerto ni levantar Docker desde esta sesión. La solución queda pendiente de ejecución y validación por Johan.

## 12 de noviembre de 2026 — Inventario y análisis de registros

**Objetivo:** documentar lo existente y pendiente y continuar el diagnóstico Docker.

**Evidencia:** Johan compartió registros: backend había iniciado, pero está detenido por causa aún desconocida; frontend falló porque Nginx no resolvió `backend`. El listado general no muestra contenedor SQL Server. No se ha comprobado la existencia ni contenido de los volúmenes.

**Trabajo:** inspección parcial de archivos frontend, backend, rutas, esquema Prisma, Compose y nombres de documentos. Se creó `inventario-actual-y-pendientes.md`, se enlazó en el índice y se actualizó el diagnóstico. La sesión sigue sin permisos para consultar volúmenes Docker.

**Pruebas:** no se ejecutaron pruebas de aplicación; se trató de revisión y documentación. No se cambiaron archivos de aplicación ni contenedores. **Pendiente:** recibir listado de volúmenes e identificar los datos necesarios antes de iniciar el entorno.

## 12 de noviembre de 2026 — Organización documental y diagnóstico Docker

**Objetivo:** establecer una forma de documentar el trabajo y entender por qué se muestra o falla una versión anterior de PCdex en Docker.

**Estado comunicado por Johan:** en la configuración funcional, `pcdex-backend-1` aparece detenido con código 255 y `pcdex-frontend-1` con código 1. En ese resultado no aparece un contenedor de base de datos. El resultado no demuestra que la base o el volumen hayan sido eliminados, ni identifica la causa de los errores.

**Trabajo realizado:** se revisaron `AGENTS.md`, el estado Git, scripts y estructura del backend y frontend. Se consultaron los registros Docker desde esta sesión; el motor respondió permiso denegado. Se crearon el índice, estado, diagnóstico, propuesta para Jira y plantilla de registro. Se agregaron instrucciones de documentación a `AGENTS.md` para futuras intervenciones.

**Motivo:** separar hechos de hipótesis, facilitar el aprendizaje y mantener trazabilidad de cambios y pull. No se intentó acceder a Jira ni se crearon incidencias allí.

**Archivos agregados:** `docs/README.md`, `docs/estado-proyecto.md`, `docs/bitacora.md`, `docs/docker-diagnostico.md`, `docs/jira-organizacion.md` y `docs/plantilla-cambios-pull.md`. **Modificado:** `AGENTS.md`.

**Verificación:** se constató el bloqueo de acceso al motor. No se iniciaron ni reconstruyeron contenedores, no se modificaron migraciones ni se aplicaron cambios a las bases. No se ejecutaron pruebas de aplicación porque la intervención solo documenta.

**Pendiente:** recibir registros del backend y frontend y listado general de contenedores; establecer si el contenedor de SQL Server existe y qué volumen usa. La carpeta `docs` tenía archivos anteriores marcados como eliminados en Git antes de esta intervención; no se restauraron.

## 17 de noviembre de 2026 — Comparación con PCdex en GitHub

Se verificaron estado, remoto y HEAD locales y se compararon las tres ramas de PCdex mediante el conector GitHub. main está 9 commits por delante del HEAD local; origin apunta a PCdex-prueba. Se conservaron todos los cambios previos. Se añadió comparacion-github-2026-11-17.md y se actualizaron los índices y el estado. Verificación de Git completada; no se ejecutaron pruebas de aplicación ni pull. Pendiente conciliar cambios locales antes de sincronizar. Detalles y referencias en [el registro](comparacion-github-2026-11-17.md).

## 17 de noviembre de 2026 — Respaldo y análisis de integración

Se creó y verificó un ZIP privado con cambios locales detectados por Git y se compararon rutas y esquema contra el SHA de main. Se documentaron riesgos, pasos y propuesta Jira en [respaldo e integración](respaldo-integracion-2026-11-17.md), y se actualizaron índices y estado. Sin pull, merge, instalaciones ni migraciones; no se ejecutaron pruebas de aplicación. Pendiente conciliación en entorno aislado.

## 17 de noviembre de 2026 — Verificación de integración aislada

En el worktree basado en 545663e se restauraron los cambios locales sin divergencia preparados anteriormente. Se conciliaron los tipos del catálogo para aceptar enlaces e imágenes locales y se actualizaron las expectativas de navegación de la prueba para incluir perfil y administración. Se instalaron dependencias mediante npm ci y se generó el cliente Prisma; se restauraron los archivos de node_modules seguidos que cambió la instalación. Frontend: npm run build y npm test pasaron. Backend: npm run build falló por dependencias locales no integradas y modelos/campos Prisma incompatibles; npm test falló, entre otros motivos por seed-data ausente y configuración EMAIL_CODE_SECRET de prueba no provista. No se aplicaron migraciones ni se verificó una base. No se creó ni subió una rama. Persisten los conflictos y las rutas v1 aún no están integradas.

## 17 de noviembre de 2026 — Revisión de Docker

Se consultó Docker Desktop: motor 29.9.3 y Compose 5.7.0 disponibles. Se observaron pcdex-mysql-frontend-1 y pcdex-mysql-backend-1 ejecutándose, y pcdex-mysql-pcdex-db-1 saludable; frontend publicado en 127.0.0.1:8081 y MySQL en 127.0.0.1:3307. No se reconstruyeron ni reiniciaron servicios. En el worktree de integración docker-compose.yml configura SQL Server mientras Prisma usa MySQL; además el backend no compila por conflictos pendientes. No es seguro iniciar esta configuración como actualización; deben conciliarse y probarse antes los archivos y migraciones.

## 17 de noviembre de 2026 — Consulta previa a pull y Google

Se comparó el HEAD de este worktree, 545663e7a61285d194ad97568678e88c1aa2ca68, con main del repositorio Johan-Franco-Ramirez/PCdex consultado mediante GitHub: coinciden. Este worktree está en HEAD separado, tiene cambios sin commit y origin apunta a PCdex-prueba; no se ejecutó pull para evitar integrar un remoto distinto o interferir con los cambios. El código revisado contiene rutas OAuth de Google, el enlace del frontend y modelos relacionados, pero no se probó autenticación ni configuración. Los contenedores existentes usan imágenes anteriores. La integración de la API local sigue incompleta.

## 26 de noviembre de 2026 — Conciliación Git de catálogo y acceso

En la copia aislada se resolvieron conflictos de tarjeta, ficha y plantilla de entorno: quedan 19. Se preservaron las imágenes, tiendas locales, referencias, explicaciones y el tratamiento del precio desconocido. Se preparó una corrección para permitir iniciar sesión con contraseñas históricas de 8 caracteres sin cambiar el mínimo de 12 para nuevos registros. La prueba de navegador fue simulada; la propuesta no se instaló en VS Code. La primera compilación falló porque la imagen tenía un router anterior; pasó al montar las fuentes oficiales actuales. Pasaron pruebas de renderizado y ESLint de los dos componentes. No se modificaron credenciales ni base, y no hubo pull, commit ni push. Véase integracion-git-base-2026-11-25.md.

## 26 de noviembre de 2026 — Continuación del pull aislado

Quedan dos archivos marcados como conflicto en el área aislada; el número no refleja todos los pendientes funcionales. Se preservaron nueve archivos que Git había marcado para eliminar, se concilió el frontend candidato con el constructor persistente y se verificó mediante compilación, ESLint y navegador con API simulada. El detalle, los cambios ya trasladados a VS Code y las limitaciones de datos y autenticación están en [integración de Git y base](integracion-git-base-2026-11-25.md). No se migró la base de trabajo ni se publicó la integración.

Posteriormente se registró como resuelto el cliente API de la copia aislada. Una prueba con navegador, Express y MySQL temporal verificó los 75 componentes, dos cuentas de prueba, favoritos y ensambles persistentes, aislamiento entre cuentas, rechazo sin sesión y recuperación tras volver a entrar. Solo queda autenticación como conflicto Git visible; la migración real y varios flujos siguen pendientes.

Se probó una auditoría de solo lectura para los ensambles de main, tanto con datos simulados como con un registro ficticio en MySQL temporal. Detecta datos y equivalencias que requieren revisión, no migra ni muestra identidades. Ver el detalle y las limitaciones en el registro de integración.

Se preparó una propuesta aislada para cambiar la contraseña e invalidar sesiones anteriores, sin aplicarla a la base de trabajo. Pasaron pruebas de API, segundo factor y navegador con MySQL temporal; Google y correo fueron simulados. La migración aditiva pasó desde una base temporal de main y desde una restauración aislada de un respaldo local, comparando tablas y un resumen privado de las cuentas. Permanecen pendientes el cambio de correo, la reautenticación Google y la revisión final de ambas familias de datos. Véase el registro de integración.

Después se añadió a la propuesta el cambio de correo, condicionado a la verificación del correo nuevo y la contraseña actual. Pasaron seis pruebas de backend y el recorrido desde el navegador en MySQL temporal, con el correo simulado; no se enviaron mensajes reales. Crear una contraseña para cuentas solo Google continúa pendiente y no se ha aplicado la migración a la base de trabajo.

Se probó después una propuesta de creación de contraseña para cuentas identificadas sin contraseña: exige reautenticación Google de la misma cuenta y una prueba de un solo uso. Pasaron siete pruebas de backend y un recorrido de navegador con Google simulado. Las cuentas locales antiguas con una contraseña aleatoria necesitan revisión adicional; la propuesta no se trasladó al proyecto oficial.

Se recuperaron de VS Code cuatro pruebas de backend que estaban ausentes de la copia aislada. Se compararon por SHA-256 y sus 21 casos pasaron sin red ni base. Se registraron únicamente en el índice aislado.

Se ensayó fuera del repositorio la restauración del respaldo Git y se guardaron por separado tres archivos modificados después de él. Tras corregir un nombre con tilde en la copia de recuperación, la comparación de los archivos rastreados no privados ni dependencias quedó sin diferencias de contenido, normalizando los finales de línea, y los 11 archivos nuevos coincidieron. No se alteró la carpeta de VS Code.

## 27 de noviembre de 2026 — Preparación parcial de interfaz

Se preparó en el índice aislado el conjunto de interfaz candidato que ya había pasado compilación y pruebas. Sigue sin resolverse el conflicto de autenticación y no se hizo pull en VS Code. Las referencias remotas consultadas seguían sin cambios. Ver el registro de integración para dependencias y pendientes.

La salida compartida por el usuario confirmó que `git init` se ejecutó sobre el repositorio existente. Una comprobación posterior encontró cambios preparados y sin preparar en VS Code, sin conflictos activos allí, y un conflicto de autenticación en el área aislada. Se contrastó nuevamente el respaldo Git privado con el índice y los archivos rastreados no privados. Una consulta remota no terminó; no se ejecutó pull.

Una consulta posterior confirmó que las ramas remotas no habían cambiado. Se compararon los archivos de código y pruebas de VS Code con la integración: se recuperaron comentarios omitidos y los casos completos de la prueba API v1. Pasaron sus tres casos con Prisma simulado y la compilación y ESLint de la pantalla de catálogo. Los cambios están en el índice aislado, no en VS Code; la autenticación sigue en conflicto.

Se hizo fetch de main y feature/backend-api sin integrar archivos. Antes y después las referencias conservaron `a522222` y `316bd00`; el trabajo de VS Code siguió sin cambios. El pull continúa pendiente.

La consulta del PR #13 lo mostró abierto y no fusionable. La ficha devolvió una referencia base `b5a601d`, distinta de `a522222` en la rama main consultada; se registró la discrepancia para volver a comprobarla, sin modificar el PR.

Se retiraron rutas personales de scripts candidatos de navegador, migración y restauración; la ruta de respaldo se proporciona explícitamente. Se repitieron los ensayos de navegador, favoritos, migración desde main y restauración en MySQL temporal, con proveedores simulados cuando correspondía. La variante con backend oficial lo montó solo para lectura. La base de trabajo no se modificó.

Se concilió y marcó el conflicto de autenticación en la copia aislada tras compilarla y probar sus contratos con MySQL temporal. Se probaron una cuenta administradora ficticia de main y un puente de ensambles con equivalencias explícitas y reversión ante errores. Git no muestra conflictos en esa copia, pero aún falta revisar los datos reales, el índice y el traslado a VS Code; no se ha hecho pull ni migrado una base de trabajo.

## Anotaciones adicionales de la rama local

### 25 de noviembre de 2026 — Reanudación de conflictos Git

Se comprobó por consulta de referencias, sin fetch ni pull, que main sigue en a522222 y feature/backend-api en 316bd00. En la copia aislada se concilió la bitácora preservando íntegramente la versión oficial y las dos versiones en conflicto, con rótulos históricos; se guardó copia previa y se comprobó ausencia de marcadores. Quedan 25 rutas en conflicto en la copia aislada; la carpeta oficial no tiene conflictos activos pero todavía no integra main. No se cambió ningún dato ni configuración de la base, y no se hizo commit, push ni merge.

La inspección de rutas rastreadas encontró 104 archivos de backend/node_modules tanto en el índice local como en main, ningún archivo privado .env rastreado por nombre y ningún respaldo detectado por las rutas o extensiones comprobadas. La búsqueda por nombre no garantiza ausencia de secretos. Retirar dependencias del índice requiere revisión coordinada del conjunto final de cambios; no se borraron archivos ni se modificó el índice oficial.

### 25 de noviembre de 2026 — Repositorio existente y propuesta de favoritos

El resultado de git status entregado por Johan confirma la rama feature/backend-api y cambios preparados, sin preparar y nuevos; no se creó otro repositorio. En el pull aislado se concilió el README principal con la descripción de main y el arranque oficial comprobado: quedan 24 archivos en conflicto. Se validó en modo silencioso la configuración Compose oficial y se comprobaron los enlaces de ese README. La solución aislada debe revisarse de nuevo al resolver Compose y todavía no se trasladó a VS Code.

Se preparó una interfaz candidata de favoritos persistentes. Compiló y una prueba de navegador con API simulada comprobó guardado, recarga, aislamiento entre dos usuarios, errores, eliminación y envío de CSRF. Por separado se repitieron cinco pruebas del backend candidato con MySQL temporal; pasaron, con proveedores Google y correo simulados. La primera invocación con Windows PowerShell 5 falló antes de crear recursos; con PowerShell 7 pasó. No se ejecutó una prueba integral de la interfaz candidata contra ese backend real. ESLint todavía señala un error de efecto de redirección ya presente en el router oficial. No se trasladó la propuesta ni se modificó la base de trabajo; en la aplicación oficial los favoritos permanecen temporales. Sin pull, commit, push ni merge.

Jira propuesta, no creada: validar favoritos persistentes de extremo a extremo. Pasos: integrar interfaz y backend candidatos en entorno aislado, ensayar migraciones con respaldo restaurable y resolver la conciliación. Aceptación: persistencia y aislamiento al cerrar sesión, protección CSRF, control de errores y conservación del catálogo y ensambles. Depende de completar la estrategia de datos entre main y la rama local.

### 27 de noviembre: verificación de continuidad

Consulta de solo lectura mediante GitHub: `main` apunta a `a52222203f20154b327cf7d3ba58ad6f52bfab01` y `feature/backend-api` a `316bd00f4c44cadaea104827bbf1486bc22ccdcd`; coinciden con las referencias locales y el merge aislado. `git ls-remote` falló por resolución de github.com; el conector sí respondió. No se hizo fetch ni pull.

En VS Code se contaron 120 rutas preparadas, 25 con cambios sin preparar y 11 archivos nuevos (pueden solaparse); no hay conflictos Git. El índice contiene 104 archivos rastreados bajo node_modules. `git diff --cached --check` informa espacios finales y línea en blanco final en `docs/seguimiento/informacion-aportada-hardware-2026-11-25.txt`; no se corrigió ni alteró el índice. En la copia aislada queda un conflicto en `backend/src/modules/auth/auth.routes.ts`, y `git diff --cached --check` no informó errores. No se hicieron pruebas de ejecución ni modificaciones de código o base en esta revisión.

Pendientes: conciliar por función los contratos antiguos de main con el candidato de credenciales, sesiones, CSRF, Google, TOTP y perfil; diseñar y probar el tratamiento de cuentas Google antiguas sin inferir si conocen una contraseña; revisar los historiales y puentes de datos y verificar restauraciones aisladas; comparar y trasladar archivos individualmente y repetir pruebas. Antes de modificar una base de trabajo, identificar el destino, comprobar una restauración del respaldo y solicitar autorización específica. Antes de retirar dependencias rastreadas del índice, explicar el efecto y solicitar autorización explícita. No se recomienda pull todavía.

Jira propuesta, no creada: **Conciliar autenticación y migración sin pérdida**. Pasos: inventariar rutas y formatos de ambas ramas; implementar adaptadores y estrategia de Google antiguo; probar contratos, aislamiento de usuarios y migraciones desde ambos historiales sobre restauraciones aisladas; revisar cada archivo trasladado. Aceptación: sesiones, CSRF, contraseñas históricas, Google, TOTP, perfil y clientes anteriores funcionan; los datos conservan su relación sin equivalencias supuestas; respaldo y restauración verificables. Dependencias: acceso a las referencias actuales, resolución del conflicto y plan de migración autorizado para cualquier base de trabajo.

### 30 de noviembre: pull de main del asistente

El usuario ejecutó `git fetch origin` y `git pull --ff-only` después de guardar los cambios locales de imágenes y documentación en un stash. Main avanzó de `f6d3459e6d8db077b569a8e491c68eeb672cbd17` a `2c8e8bb25672b5d7ab26cb10a5b191cda78ff53f`; HEAD y origin/main coinciden y no hay conflictos Git. El stash de imágenes y documentación permanece sin aplicar; existe otro stash anterior de diagnóstico Docker. La comparación real indica 109 archivos cambiados: incorpora chatbot, migración de conversaciones, cambios en Compose y backend y un manifiesto e ilustraciones para el catálogo. La solución de imágenes remota y la guardada necesitan comparación antes de aplicar el stash. La migración nueva crea tablas de conversaciones y mensajes; no se ha ejecutado ni se ha comprobado una restauración para la base de trabajo. El Dockerfile de backend termina iniciando el servidor y no ejecuta migraciones automáticamente. Queda pendiente construir y comprobar las imágenes, revisar el estado de la base y ensayar cualquier migración antes de solicitar autorización específica para aplicarla.

### 30 de noviembre: contenedores de main actualizados

Según la salida aportada por el usuario, `docker compose ... config --quiet` terminó sin mensajes, las imágenes de frontend y backend se construyeron correctamente y `up -d --no-deps --wait backend frontend` informó ambos contenedores saludables. El comando no recrea MySQL ni ejecuta migraciones. La nueva migración del chatbot continúa pendiente de revisión y autorización para la base de trabajo; el stash local sigue pendiente de conciliación. Pendiente comprobar desde el cliente HTTP y confirmar el estado actual de MySQL.

30 de noviembre: se restauró la prioridad de las imágenes anteriores en frontend sin modificar MySQL; la prueba real del catálogo verificó 75 imágenes cargadas, 74 locales. Detalles, limitaciones de procedencia y Jira propuesto en `catalogo-imagenes-final.md`.

### 30 de noviembre: diagnóstico de acceso Google

El backend activo registró errores Prisma P2022 en el retorno de Google. La inspección de metadatos de la base local `pcdex` en el servicio `pcdex-mysql-pcdex-db-1` encontró que `User.credentialVersion` no existe y `User.passwordHash` no admite NULL; el código actual necesita la primera columna y para cuentas nuevas Google necesita permitir NULL. Tampoco están presentes las tablas Favorite, GoogleReauthProof, ChatConversation y ChatMessage. El historial activo solo registra las migraciones `202611120001_mysql_initial` y `202611180001_google_identity`; una respuesta saludable SELECT 1 no valida que el esquema coincida.

Se creó un respaldo privado nuevo de la base local y se restauró en MySQL temporal sin puertos ni volumen persistente con el ensayo aislado anterior. La prueba informó 18 tablas conservadas, 75 componentes y comparación de resúmenes de cuentas y tablas; aplicó en la copia las migraciones candidatas de linaje, favoritos, reautenticación, contraseña nullable y versión de credenciales, y la comparación de esquema candidato no encontró diferencias. Las tres migraciones de favoritos/Google probadas coinciden con las actuales tras normalizar finales de línea; la migración de credenciales coincide byte por byte. El ensayo usó el esquema candidato anterior, no el esquema completo actual de chatbot; Google real no se probó durante este diagnóstico. No se ejecutaron migraciones ni cambios de esquema en la base de trabajo. El respaldo contiene datos privados y debe permanecer fuera de Git.

Pendiente: preparar y revisar la aplicación controlada de las migraciones probadas, coordinar las instancias del backend y obtener autorización explícita para el destino y respaldo comprobado; comprobar después acceso Google real, sesiones y funciones de usuario. La migración de chatbot requiere revisión y prueba aparte. Jira propuesta, no creada: **Conciliar esquema de autenticación con la base local**; pasos: comprobar respaldo y migraciones, aplicar plan aprobado, probar Google, sesiones y contraseñas históricas; aceptación: acceso Google y cuentas existentes funcionan con CSRF y segundo factor sin pérdida de datos; dependencia: aprobación y restauración verificada.

### 30 de noviembre: revisión posterior de migraciones Google

El usuario indicó que desea la reparación en la base de migración/local y los cambios en GitHub. `node scripts/test-mysql-isolated.mjs` terminó correctamente: 13 migraciones aplicadas en MySQL temporal vacío y pruebas de chat, SQL, sesión, credenciales, perfil y favoritos aprobadas. La prueba de la restauración anterior ensayó las migraciones para autenticación y dos linajes en copia aislada; los archivos del proyecto actual para los dos historiales y las migraciones candidatas coinciden normalizando finales de línea, y la migración de credenciales coincide byte por byte. Estas pruebas no confirman el proveedor Google real.

La protección `backend/scripts/migration-safety.ts` bloquea el despliegue automático de los dos historiales. Todavía no se ha preparado ni ensayado un procedimiento de despliegue controlado del proyecto actual que respete esa protección y verifique el respaldo frente al estado de la base de trabajo antes del cambio. No se han aplicado migraciones a la base real, ni se han hecho commit o push de la reparación. Pendiente preparar y probar ese procedimiento y verificar Google; el chatbot tiene una migración separada que no se debe incluir automáticamente en la autorización de autenticación.

### 30 de noviembre: preparación de migración local de autenticación

Se detuvo temporalmente el backend para crear un respaldo privado nuevo y estable de `pcdex`; la restauración del respaldo en MySQL efímero y el ensayo de migración candidato terminaron correctamente, con 18 tablas originales y 75 componentes conservados y resúmenes de cuentas y demás tablas comparados en la copia. No se validó Google real. La solicitud para ejecutar el despliegue controlado de las migraciones ensayadas en la base local fue rechazada por la revisión automática, que consideró que la autorización observada era solo para aislamiento y señaló el riesgo de modificar múltiples partes del esquema de trabajo. El comando rechazado no se ejecutó. Se reinició el backend y `/health/ready` respondió `ready`; MySQL y frontend permanecieron activos. No se modificó la base de trabajo ni se realizó publicación Git. Pendiente una autorización explícita e inequívoca para la base local y, si se obtiene, verificar nuevamente destino y respaldo antes de reintentar.

### 30 de noviembre: conciliación autorizada de autenticación

El usuario autorizó expresamente la aplicación en `pcdex` del contenedor `pcdex-mysql-pcdex-db-1`, excluyendo la migración de chatbot. Con backend detenido se creó un respaldo privado nuevo y se restauró en MySQL aislado: el ensayo del conjunto de migraciones verificó las 18 tablas anteriores, 75 componentes y resúmenes privados de cuentas y tablas. Se aplicó a la base local el conjunto probado de 12 migraciones (dos ya estaban registradas); Prisma informó éxito y registró las diez restantes. Posteriormente la inspección confirmó `credentialVersion`, contraseña nullable, tablas Favorite y GoogleReauthProof, 12 migraciones terminadas, tres cuentas, tres ensambles y 75 componentes; ChatConversation continúa ausente. Backend, frontend y MySQL quedaron activos y saludables. El inicio del flujo de Google respondió redirigiendo a Google; aún falta que el usuario complete una prueba real de autenticación.

Para evitar pérdida accidental en merges, se añadió una prueba en `backend/tests/migration-safety.test.ts` que detecta modificación o desaparición de las 12 migraciones históricas mediante huellas normalizadas; se ejecuta en `test:unit:all` de CI. Las migraciones existentes no se editaron y el bloqueo de dos historiales sigue vigente para impedir despliegues automáticos en bases no conciliadas. La prueba protege archivos, no garantiza por sí sola la seguridad de futuros cambios ni habilita automáticamente nuevas migraciones. La migración del chatbot no fue aplicada. La prueba nueva pasó; el typecheck local falló porque las dependencias y cliente Prisma locales no corresponden al esquema actual, mientras que la compilación en imagen Docker había pasado. No se modificaron las dependencias locales.

Jira propuesta, no creada: **Formalizar despliegues posteriores a la conciliación**. Pasos: diseñar una comprobación por destino de historial y esquema; ensayar nuevas migraciones sobre restauraciones de ambas familias; documentar el procedimiento y vigilar la prueba de integridad en CI. Aceptación: los despliegues futuros detectan destinos no conciliados, no reescriben migraciones registradas y preservan los datos; depende de un plan revisado por el equipo y respaldos comprobados.

### 30 de noviembre: recuperación de servicios tras reinicio

Se observó que el backend había terminado con P1001 al intentar conectarse a MySQL antes de que estuviera disponible. Se agregó `restart: unless-stopped` a MySQL, backend y frontend en `docker-compose.mysql.yml` y se aplicó esa misma política a los contenedores existentes con `docker update`, sin recrearlos ni detener la base. La configuración Compose validó, los tres contenedores reportaron la política y estado saludable; `/health/ready` respondió ready y el catálogo informó 75 componentes. No se reinició Docker ni el equipo para ensayar el ciclo completo, por lo que la recuperación tras reinicio completo queda pendiente de observación. La política reinicia servicios tras fallo, pero no sustituye una comprobación de disponibilidad de dependencias.

La comparación de solo lectura del esquema Prisma contra la base mostró únicamente pendientes las dos tablas de conversación del chatbot. No se aplicó esa migración: la autorización anterior la excluyó. El typecheck del backend pasó en un contenedor temporal con las dependencias y cliente Prisma de la imagen; el fallo anterior correspondía al entorno de dependencias locales. No se instalaron ni sustituyeron dependencias locales.

Jira propuesta, no creada: **Comprobar recuperación y migración del chatbot**. Pasos: ensayar un reinicio de Docker en un entorno de prueba y revisar la migración de conversaciones sobre una restauración aislada; presentar destino y respaldo antes de aplicarla. Aceptación: servicios se recuperan tras reinicio y el chatbot persiste conversaciones sin afectar datos existentes. Dependencias: prueba aislada, respaldo verificado y autorización específica para la base de trabajo.

### 30 de noviembre: migración de conversaciones en MySQL local

El usuario solicitó incorporar las tablas del chatbot a MySQL. Con el backend detenido se creó un respaldo privado actualizado de `pcdex`. Se restauró en MySQL temporal sin puertos ni volumen persistente y `backend/scripts/test-chat-restore-isolated.mjs` comparó las sumas de comprobación de las 37 tablas con el origen; luego aplicó las migraciones en la copia y comprobó que las tablas anteriores se conservaron y que Prisma registró el chatbot. A continuación se aplicó en `pcdex-mysql-pcdex-db-1` únicamente la migración pendiente `202611280001_chatbot_conversaciones` mediante Prisma; las otras 12 ya estaban registradas. El comando terminó correctamente. La comparación de esquema real con Prisma no detectó diferencias.

Después del cambio se verificaron 75 componentes, tres cuentas, tres ensambles, cero conversaciones y cero mensajes, y 13 migraciones terminadas. Los tres servicios están saludables y la API respondió ready. Se añadió la huella de la migración del chatbot al test que protege el historial; sus dos casos pasaron. La prueba previa de chatbot en MySQL aislado pasó, pero no se ha completado una conversación real con una cuenta y proveedor real después de la migración. No se modificaron las credenciales ni el proveedor de IA. El bloqueo preventivo para historiales no conciliados sigue vigente; no ejecutar migraciones futuras sin revisión del destino y respaldo.

Jira propuesta, no creada: **Validar chatbot después de migración**. Pasos: iniciar sesión con una cuenta de prueba autorizada, comprobar creación y recuperación de una conversación y revisar respuesta del proveedor configurado; probar aislamiento entre cuentas en entorno de prueba. Aceptación: la conversación persiste tras recargar y no es visible para otras cuentas. Dependencia: proveedor configurado y sesión válida.

### 30 de noviembre: verificación integral y edición de componentes

Antes de probar se comprobó que `main`, `origin/main` y la referencia real de GitHub coincidían en `0cdf2dd`; no había conflictos Git. La base local reportó 13 migraciones aplicadas y los servicios estaban saludables. Se conservaron los cambios locales de Docker, documentación y la prueba de restauración.

La primera prueba de navegador con MySQL temporal falló al editar una ficha: el campo de imagen usaba `type=url` y el navegador impedía enviar rutas locales como `/assets/images/components/cpu-1.jpg`, aunque la validación del servidor las admite. Se cambió a texto con teclado para URL y ejemplo de ruta; la validación del backend sigue vigente. Al repetir el ensayo con base temporal se aprobaron dos recorridos (incluyendo administración, dos cuentas y ensambles); el caso del chatbot con modelo real se omitió porque no se configuró un proveedor en el entorno de prueba. Nginx recuperó conectividad al sustituir el backend. Se reconstruyó solo el frontend de trabajo con la corrección; no se cambió su base.

Pasaron las 41 pruebas unitarias y las pruebas SQL aisladas de chatbot, sesiones, MFA, catálogo, credenciales, perfil y favoritos. En las pruebas de chatbot y proveedores se usaron sustitutos para el proveedor externo; Google y correo también se simularon. La prueba de imágenes con navegador contra la aplicación local cargó 75 imágenes y no registró errores de página. La compilación del frontend pasó en Docker. La comprobación de ESLint se interrumpió sin resultado concluyente; queda pendiente. No se probaron Google, correo o proveedor IA reales ni se hizo un reinicio completo de Docker.

Jira propuesta, no creada: **Validar proveedores reales y reinicio de PCdex**. Pasos: probar acceso Google y correo con cuentas autorizadas, verificar una conversación y su persistencia con proveedor configurado y ensayar el reinicio completo de Docker. Aceptación: los flujos reales funcionan y los tres servicios se recuperan conservando datos. Dependencias: credenciales y cuentas de prueba, proveedor disponible y entorno adecuado.

Actualización de la comprobación anterior: ESLint de `AdminPage.tsx` pasó en un contenedor temporal sin red, con las dependencias de la compilación Docker. La ejecución local interrumpida no se considera una prueba aprobada.

### 30 de noviembre: pruebas de proveedores y reinicio de Docker

Se verificó SMTP con `nodemailer.verify()` desde el backend: conexión y autenticación correctas; no se envió correo ni se expusieron valores de configuración. Google tiene cliente configurado, pero no se ha completado una autenticación real en esta prueba. No hay proveedor IA configurado ni imagen/modelo Ollama disponible en el entorno observado; la prueba con IA real queda pendiente de disponibilidad y elección del usuario.

Se reinició Docker Desktop a solicitud del usuario. Los tres contenedores volvieron a iniciarse automáticamente con la política de reinicio; el backend registró un reinicio y la API respondió `ready`. Después se ejecutó `compose up --no-deps --wait backend frontend` para esperar salud y Compose recreó el backend debido a la actualización de configuración; MySQL no se recreó. Al finalizar, los tres servicios estaban saludables y el catálogo devolvió 75 componentes. No se efectuaron migraciones ni operaciones sobre el volumen en esta prueba. Queda pendiente verificar el envío real de correo a un destinatario autorizado, acceso Google real y conversación con proveedor real.

### 1 de diciembre: diagnóstico de `redirect_uri_mismatch`

El usuario informó el error 400 de Google. La configuración local de Compose apunta a `http://localhost:8081/api/auth/google/callback` como URL de retorno; no se verificó en esta revisión la URL efectiva del contenedor porque el servicio local no respondió a la consulta desde este entorno. El error indica que Google no tiene autorizada la URL solicitada para el cliente OAuth correspondiente. Pendiente: confirmar en Google Cloud el cliente de aplicación web usado por PCdex y agregar la URL de retorno exacta; el usuario debe probar el acceso real. No se modificaron credenciales ni configuración de Google Cloud.

En la sesión anterior se comprobó SMTP y el servidor aceptó un mensaje de prueba enviado al destinatario autorizado; no se confirmó entrega. Se comprobó el adaptador y servicio de chat con Ollama real y el modelo pequeño `qwen2.5:0.5b`, datos ficticios y repositorio en memoria; no fue un recorrido completo de navegador con MySQL ni una configuración permanente del proveedor. El modelo de 3B no pudo cargarse por memoria. Se interrumpió la descarga de una imagen de Docker grande; el modelo pequeño quedó instalado. En esa sesión se observó poco espacio libre; en la comprobación actual la unidad C informa 10,17 GB libres. No se limpiaron cachés durante esta revisión.


### 1 de diciembre: constructor actualizado en Docker

Se avanzó la carpeta oficial de c4647ac a 1d662be por avance rápido. Los tres documentos locales se respaldaron y sus 12 líneas se recuperaron; el respaldo Git se conserva. La versión candidata compiló, pasó 41 pruebas unitarias, pruebas de API y tres de generación, y una prueba de navegador del constructor automático y mixto con API simulada. Se reconstruyeron solo backend y frontend: ambos saludables, /health/ready respondió 200 y el catálogo devolvió 75 componentes. El contenedor MySQL no se recreó; Prisma informó 13 migraciones al día y no se aplicaron migraciones. La prueba real autenticada y el acceso real de Google siguen pendientes.


### 2 de diciembre: seguridad de contraseñas y preparación de despliegue

Se rechazaron contraseñas nuevas formadas únicamente por espacios sin alterar cuentas existentes, con validación en registro y perfil. Las pruebas de cuentas y revocación pasaron en MySQL temporal; Google se simuló. Se actualizó únicamente cross-spawn de 7.0.6 a 7.1.2 en ambos lockfiles; instalación limpia, compilaciones, tipos, lint y pruebas revisadas pasaron. npm audit no reportó críticas después del cambio; quedan cuatro altas en backend y cuatro altas y nueve moderadas en frontend. Se documentó la preparación para Vercel, Render y Aiven, sin crear servicios, desplegar ni modificar bases reales. El estado global de Git no pudo verificarse por un error de lectura de OneDrive; no se descartaron cambios.


Posteriormente se actualizó el lockfile del frontend con Vite y dependencias compatibles: instalación limpia, compilación, lint, pruebas y navegador con API simulada pasaron. La auditoría reportó cero críticas o altas y nueve moderadas en frontend. Se comparó con GitHub: main c32be2 tiene tres commits nuevos con recuperación de contraseña, CAPTCHA, TOTP y una migración, aún no integrados localmente. El usuario confirmó la eliminación intencional de documentos y logos antiguos; no se restauraron.

### Comprobación de main remoto y recuperación — 2 de diciembre de 2026

En una copia temporal del main remoto c32be20 se conciliaron las correcciones locales de contraseña y paquetes; no se trasladaron todavía a la carpeta oficial las novedades que requieren integrar esa revisión. La base desechable MySQL recibió sus 14 migraciones y superó las tres pruebas de cuentas, credenciales y favoritos. Se ensayaron tokens vencidos y de un solo uso, rechazo de contraseña solo con espacios y revocación de sesiones; Google y envío de correo no se probaron con proveedores reales. La primera ejecución de la prueba nueva falló por reutilizar una sesión anónima caducada tras iniciar sesión; se corrigió el escenario de prueba y la ejecución posterior pasó.

El main remoto introdujo un error de lint en el diálogo de confirmación. Se corrigió en la copia de prueba separando el contexto y el hook; falta completar su validación e integración en la carpeta oficial. Las eliminaciones de documentación e imágenes fueron confirmadas como intencionales por el usuario y se respetan. No se ha ejecutado pull, despliegue ni migración sobre una base de trabajo.

La copia temporal `C:\Users\Acer\AppData\Local\Temp\pcdex-main-remoto-746f5690729d4a309918e4e8f467c2c9` contiene la integración de ensayo de c32be20, la corrección del diálogo y la prueba de recuperación. Pasaron la compilación y lint del frontend, las comprobaciones de navegación y autenticación simulada, los enlaces de tiendas, las pruebas v1 con Prisma simulado y la generación automática y mixta. Una primera ejecución aislada del frontend no encontró las referencias de prueba del backend por el montaje usado; se corrigió el montaje y esas pruebas pasaron. Los servicios Google, correo, CAPTCHA y proveedores de despliegue no se comprobaron realmente. La copia no reemplaza al proyecto oficial ni constituye un respaldo duradero.

### Resguardo local sin sincronización completa — 2 de diciembre de 2026

Ante la falta de espacio en OneDrive, se compararon los 15 archivos sin seguimiento con las rutas del main c32be20 y no hubo colisiones de ruta. Se guardó fuera de OneDrive un parche binario de los cambios rastreados y la guía de despliegue accesible en `C:\Users\Acer\.codex\pcdex-resguardo-20261202-120446`; `git apply --reverse --check` confirmó que el parche corresponde al estado de ese momento. Los archivos solo disponibles en la nube y la base de datos no están incluidos y permanecen intactos. El historial de la copia temporal se amplió y confirmó que 1d662be es ancestro de c32be20. Dos intentos de actualizar únicamente la referencia de la carpeta oficial, uno desde GitHub y otro desde la copia local, quedaron sin respuesta y se interrumpieron; no se ejecutó pull ni se cambió HEAD. Se comprobó el estado posterior y no se encontró un bloqueo en la raíz de .git. La causa de la espera no está confirmada.

Después se comprobó que el objeto c32be20 y sus tres commits nuevos ya están disponibles en el repositorio oficial y que 1d662be es su antecesor. Esto no implica que origin/main o la rama local se hayan actualizado: siguen en 1d662be. La integración de los archivos modificados y las eliminaciones intencionales permanece pendiente.


Un diagnóstico adicional, sin actualizar referencias, mostró que la espera ocurre mientras Git recorre los objetos y referencias locales. Se interrumpió sin modificar el árbol; no se ha demostrado que OneDrive sea la causa.

### Seguridad de recuperación y migración aislada — 2 de diciembre

En el main c32be20 se reprodujo con MySQL temporal que un enlace anterior seguía siendo válido después de cambiar el correo. En la copia de integración, el cambio de correo o contraseña invalida ahora los enlaces pendientes en la misma transacción, y la reserva del enlace verifica la cuenta mediante una transacción serializable. Pasaron compilación, comprobación de tipos y tres pruebas de cuentas y favoritos que verifican los enlaces vencidos, usados y anteriores a los cambios. Google y SMTP fueron simulados.

Se añadió una prueba con datos inventados: una base con 13 migraciones se restauró en otra base MySQL temporal y allí recibió la migración 14. Se verificó la conservación del usuario, favorito, ensamble y conversación de prueba y la creación de un enlace de recuperación. No se utilizó ni respaldó la base de trabajo; la compatibilidad con sus datos e historial todavía requiere un respaldo recuperable y autorización específica. La corrección de la recuperación y los archivos nuevos de prueba permanecen en la copia de integración, pendientes de traslado a la carpeta oficial.

### Dependencia de Prisma revisada — 2 de diciembre

Se probó un ajuste dirigido de la dependencia transitiva effect 3.18.4 a 3.22.6 para @prisma/config, manteniendo Prisma 6.19.0. Con instalación limpia pasaron compilación, tipos, 41 pruebas unitarias, tres pruebas de API simulada, los contratos de autenticación y la restauración y migración en MySQL temporal. La auditoría del backend pasó de cuatro a tres alertas altas; permanecen las relacionadas con deepmerge-ts y Prisma. Los dos archivos del paquete se compararon antes de aplicar el ajuste en la carpeta oficial. Es necesario reinstalar dependencias o reconstruir la imagen para ejecutar el cambio; no se reconstruyeron los servicios de trabajo. Los proveedores Google y SMTP no se probaron de forma real.

La versión oficial anterior a la integración se probó también con la dependencia actualizada: las tres pruebas de cuentas y favoritos pasaron con sus 13 migraciones en MySQL desechable. El Dockerfile del backend se construyó desde una copia comparada de los archivos oficiales, en una imagen independiente, y se verificó que contiene effect 3.22.6. No se reemplazó la imagen de trabajo, no se iniciaron sus servicios y no se migró la base real.

### Cabeceras del frontend para Vercel — 2 de diciembre

Se añadió frontend/vercel.json con cabeceras de seguridad equivalentes a las del nginx revisado en main, incluida la autorización de Cloudflare Turnstile en la política CSP. Se comprobó que es JSON válido y que los cinco valores coinciden con la configuración de nginx candidata. No contiene secretos ni destinos inventados. La ruta de la API requiere todavía la dirección real de Render y pruebas con un despliegue de vista previa; no se ha publicado ni comprobado la respuesta de Vercel.

### Verificación aislada del CAPTCHA — 2 de diciembre

En la copia de integración se añadió a la suite una prueba de Turnstile con respuestas simuladas: exige token, acción y dominio correctos, rechaza respuestas inválidas y prueba el error del proveedor; el modo de prueba no se acepta como producción. La prueba y la comprobación de tipos pasaron. No se utilizaron claves reales ni se contactó a Cloudflare. El archivo de prueba aún no está en la carpeta oficial porque la función de CAPTCHA de main no se ha integrado allí.

### Diagnóstico de fetch y rama local nuevo

El usuario ejecutó `git fetch --no-tags origin main`; Git recibió objetos, pero detuvo la actualización por `bad object refs/heads/nuevo`. El HEAD oficial sigue en 1d662be y sus cambios locales están presentes. La referencia empaquetada de `nuevo` y la última entrada de su reflog coinciden en e669a2c8cd9800ad500e7b1d93510b03c7d00b7d; `git cat-file -t` confirmó que ese objeto es un commit disponible. Una lectura aislada de la referencia suelta no finalizó, por lo que no se puede afirmar cuál es su contenido. Se guardaron y compararon copias del reflog y de packed-refs; no se modificó ni eliminó la rama. La actualización de GitHub no quedó confirmada y no se realizó pull.

### 2 de diciembre: verificación en dos pasos para usuarios

Se amplió el TOTP de seis dígitos ya usado por administradores. Las cuentas normales ahora pueden activarlo desde Mi perfil; las cuentas con contraseña confirman esa contraseña y las cuentas Google sin contraseña se reautentican con OAuth. La API devuelve el estado, prepara la clave cifrada y requiere confirmar un código antes de activar. Al iniciar sesión, usuarios habilitados —incluido acceso por Google— deben superar el desafío. Desactivar requiere contraseña o Google más el código vigente, elimina el secreto, rechaza códigos reutilizados e incrementa la versión de credenciales para revocar las demás sesiones. No fue necesario cambiar Prisma ni migrar datos.

La compilación TypeScript del backend y la compilación TypeScript/Vite del frontend pasaron. También se reconstruyeron y actualizaron solo backend y frontend; Compose informó ambos `healthy`. Se usó `--no-deps`, por lo que MySQL no se recreó ni migró. El intento de verificar HTTP local desde el entorno fue bloqueado por permisos de socket. No se corrieron suites automatizadas ni recorridos manuales; Google real no se probó. No hubo commit/push. Pendiente: probar activación, login y desactivación con cuentas de contraseña y Google; revisar el acceso administrativo; acordar recuperación si se pierde el autenticador. No existen códigos de recuperación ni imagen QR. Ver [documento temático](verificacion-dos-pasos-2026-12-02.md).

### 2 de diciembre: rol administrador para la cuenta solicitada

Tras confirmar que el usuario había creado una contraseña, se comprobó que `supportpcdex@gmail.com` existía, tenía contraseña, estaba vinculada con Google, tenía rol `USER` y no tenía TOTP habilitado. En una transacción se añadió `ADMIN`, conservando `USER`, y se incrementó `credentialVersion` para invalidar sesiones existentes. La consulta posterior confirmó `ADMIN` y `USER`, contraseña presente y TOTP deshabilitado. No se cambió ninguna credencial, no se aplicaron migraciones ni se reconstruyeron contenedores. Pendiente: iniciar con correo y contraseña, completar CAPTCHA si aparece, configurar TOTP y abrir el panel `#/admin`; no se probó el acceso final. El botón de Google no está permitido para administradores. Sin commit ni push. Ver [detalle](asignacion-administrador-supportpcdex-2026-12-02.md).

### 2 de diciembre: corrección del botón TOTP

Se detectó que el bloqueo del CAPTCHA seguía activo después de aceptar la contraseña y deshabilitaba «Verificar código» en el desafío TOTP. Se limitó la regla del CAPTCHA al login, se fijó el tipo de botón a submit y se normalizó el código a seis dígitos. La compilación frontend pasó; solo se reconstruyó el frontend y quedó `healthy`. MySQL y backend no se recrearon. El usuario debe recargar y confirmar el flujo; no se capturó ningún código ni se confirmó un acceso exitoso. Sin migraciones ni cambios Git remotos. Ver [detalle](verificacion-dos-pasos-2026-12-02.md).

### 2 de diciembre: diálogos emergentes con estética PCdex

Se reemplazaron las llamadas internas a `window.confirm` por un componente de diálogo compartido con el tema visual oscuro/cian de PCdex. Se migraron confirmaciones del constructor y su navegación, reemplazo de propuestas, carga y eliminación de ensambles, borrado de conversaciones y desactivación de componentes. Incluye botones explícitos, Escape, foco y estilos para acciones destructivas. `beforeunload` permanece nativo porque el navegador no permite personalizar su diálogo de cierre/recarga. La compilación TypeScript/Vite pasó y solo se reconstruyó frontend; Compose informó `healthy`. Backend y MySQL no se recrearon. No se corrieron pruebas automatizadas ni recorridos manuales. Sin commit/push. Ver [detalle](confirmaciones-y-proteccion-ensambles-2026-12-02.md).

### 2 de diciembre: arranque y comprobación local

Docker Desktop estaba detenido; se inició. El Compose sin perfil activó únicamente MySQL, así que se repitió con `--profile app` para levantar los tres servicios. Compose informó MySQL, backend y frontend `healthy`. La web respondió 200, `/health/ready` devolvió `ready`, el catálogo entregó 75 componentes y la ruta pública confirmó CAPTCHA habilitado/obligatorio con site key configurada, sin mostrar secreto. Pasaron backend 3/3 y frontend (navegación/dominio, API, sesión/CSRF, cuenta y Google UI simulados). `test:e2e` quedó sin reporte tras más de tres minutos y se interrumpió; no se considera resultado aprobado o fallido. No se validaron CAPTCHA real, login/TOTP, Google, correo ni proveedor IA real. Tres contenedores siguieron saludables y no quedó servidor de prueba en puerto 5173. No hubo migraciones, borrado de volúmenes ni pruebas con escrituras reales. Se preservaron los cambios locales y no se hizo commit/push/merge. Ver [diagnóstico](diagnostico-arranque-2026-12-02.md).

### Integración local y pruebas — 2 de diciembre

Se integraron los cambios de main c32be20 con tres commits locales de código, prueba y documentación; se resolvieron el formulario de acceso, la bitácora y la eliminación intencional de docs/README.md, preservando sus ocho referencias nuevas en el índice y una copia del documento. El código y la configuración se compararon con la copia probada: 51 archivos coinciden. El resultado incluye recuperación reforzada, pruebas CAPTCHA y migración temporal, navegación directa y rutas preparadas para Vercel con RENDER_URL. La copia aprobó 42 pruebas unitarias, tres de cuentas con MySQL aislado, migración simulada 13 a 14, compilación, lint y pruebas de frontend; Google, SMTP, CAPTCHA y la IA en servicios reales permanecen pendientes. No se migró la base de trabajo ni se publicó. La integración quedó registrada en el commit local 80de3aa; el push y el despliegue requieren autorización.

### Respaldo y migración de copia local — 2 de diciembre

Con el contenedor MySQL de trabajo detenido se creó, fuera del repositorio, una copia del volumen montado en solo lectura. Se comprobó la integridad del archivo y se restauró en un volumen diferente sin conexión exterior. La copia restaurada permitió consultar cinco cuentas, 75 componentes, cinco ensambles y 13 migraciones. En una red interna aislada se aplicó a esa copia la migración 14 mediante el comando protegido de Prisma; después permanecieron los mismos totales y se comprobó la tabla de recuperación. El archivo de respaldo original y el volumen restaurado se conservaron. No se inició ni modificó la base de trabajo, no se conectó Aiven y no se publicaron credenciales ni datos de cuentas. La comprobación de totales no sustituye la revisión funcional de cada cuenta ni autoriza la migración a producción.

**2 de diciembre de 2026 — fase 1:** dependencias backend reinstaladas con autorización; cliente Prisma generado y tipos y 43 pruebas unitarias correctas. Frontend y enlaces pasaron en contenedor aislado. Sin migraciones ni borrado de archivos del proyecto. Ver [diagnóstico](fase1-diagnostico-2026-12-02.md).

**2 de diciembre de 2026 — administrador de soporte:** se preparó asignación tras Google verificado y TOTP obligatorio; pruebas simuladas correctas. Sin publicación ni cambios en bases reales. Ver [detalle](admin-google-soporte-2026-12-02.md).


## 6 de diciembre de 2026 — análisis del plan de mejoramiento

Se contrastaron el plan y el estándar entregados con una revisión focalizada de documentos, código y registros de PCdex. Se creó [el plan de trabajo con etiquetas, hallazgos, dependencias y prompts](plan-mejoramiento-1-2026-12-06.md). No se ejecutaron pruebas ni se modificaron código o bases de datos; los resultados históricos se identifican como tales. Pendiente confirmar el significado de préstamos, evidencias actuales y responsables.


## 6 de diciembre de 2026 — repaso de documentos y brechas

Se inventariaron documentos oficiales locales y se revisaron pasajes y tablas pertinentes frente al código y registros históricos; hallazgos y límites en [repaso documental](repaso-documentos-brechas-2026-12-06.md). No se ejecutaron pruebas ni se modificó código o base de datos.

## 8 de diciembre de 2026 — aclaración de alcance DOC-02

El responsable del proyecto confirma que PCdex no ofrece préstamos, pagos ni financiación. El presupuesto es un límite para estimar y comparar costos referenciales de componentes; no se calculan cuotas, intereses ni créditos. Se actualizó el plan de mejoramiento para reflejar este alcance. Sigue pendiente consultar al instructor únicamente qué explicación o evidencia espera sobre la palabra «préstamos» de la observación recibida. No se implementó una función financiera ni se ejecutaron pruebas, migraciones o cambios en producción.
## 8 de diciembre de 2026 — verificación de presupuesto API-02/TST-02

Se confirmó que el constructor frontend consume /api/v1/builds/generate y /api/v1/builds/mixed. Se agregó una prueba de frontera con presupuesto exacto, un centavo por debajo y un centavo por encima, en backend/tests/builds-generation.test.ts (commit fd2ebac). Resultado: suite focalizada 4/4; suite unitaria ampliada npm run test:unit:all, 43/43; npm run typecheck, correcto; npm run test:api:v1, 3/3. La primera ejecución HTTP se detuvo antes de correr por faltar variables obligatorias; se repitió con valores ficticios solo en el proceso, usando fixtures/Prisma simulado y sin conexión a MySQL. No se modificó el algoritmo, la base ni la configuración de producción. API-02/TST-02 siguen parcialmente pendientes de los demás casos y evidencias del plan.

## 9 de diciembre de 2026 — referencias para tres componentes

Se añadieron al catálogo versionado los identificadores ejemplo-case-4000d-airflow, ejemplo-ram-kf432c16bbk2-16 y ejemplo-ssd-snv2s-1000g, conservando los 72 registros previos. Sus precios son estimaciones aportadas por el usuario; la fecha indica incorporación, no consulta verificada de tienda. Se validaron 75 componentes y ocho categorías, sin acceso ni escritura en MySQL. Los 39 precios diferentes entre el archivo y la API observada quedan pendientes de conciliación sin sobrescribir los existentes.

## 9 de diciembre de 2026 — corrección de prueba tras completar catálogo

La ejecución de CI posterior a añadir tres componentes falló porque chat.test.ts esperaba 72 registros. Se actualizó la comprobación para exigir al menos 75 y verificar que el resumen use la cantidad real. En la copia de revisión pasaron test:unit:all (48 de 48), typecheck y validate:catalog:example (75 componentes); no se accedió ni escribió en MySQL.
