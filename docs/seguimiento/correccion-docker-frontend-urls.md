# PCdex en Docker con una sola dirección de navegador

29 de noviembre de 2026 · Proyecto Compose `pcdex-mysql` · [Inicio](http://localhost:8081/#/home) · [Asistente IA](http://localhost:8081/#/ai)

## Qué producía la diferencia

Antes de editar, ambos hosts devolvieron el mismo HTML, JavaScript y CSS. La huella SHA-256 del HTML empezaba por `330947943eded8df`, la del JavaScript por `e9de769b0f9164e7` y la del CSS por `1697044cae0afc6c`. Los dos entregaron 75 componentes. Los cuatro contenedores activos ya identificaban el directorio de trabajo actual. Compose aceptó el YAML y reconoció `frontend` bajo `services`. La referencia histórica a `PCdex-backend-api` correspondía a contenedores anteriores.

En un mismo perfil limpio de Chrome, después de visitar `localhost`, la primera navegación a `127.0.0.1` llegó sin su cookie. Cada host recibió su propia `pcdex.sid`. React muestra el botón flotante cuando hay usuario autenticado y se está fuera de la página completa del chat. El menú de IA también existe para visitantes. Esta condición explica que una misma compilación tenga dos apariencias. En la prueba de un POST, el servidor rechazó explícitamente el origen de la IP con 403. En el origen canónico la petición avanzó hasta la comprobación del token CSRF.

Chrome cargó ambas interfaces sin excepciones JavaScript ni service workers activos. La revisión del cliente confirmó que la sesión procede de la API. El HTML y los assets carecían de una política explícita de caché. El acceso a `/api` sin barra producía además una redirección de Nginx que perdía el puerto publicado.

## Cambios desplegados

| Archivos | Cambio |
|---|---|
| `frontend/nginx.conf` | Redirige GET y HEAD de la IP y puerto publicados al destino local fijo cuando el origen configurado es `localhost`. Preserva ruta y consulta. El navegador conserva el fragmento. Envía `/api` y `/api/…` a Express, conserva sus respuestas y mantiene la política de seguridad. El registro de acceso omite la consulta, donde puede llegar el código temporal de Google. |
| `frontend/Dockerfile`, `frontend/.dockerignore` | La imagen oficial de Nginx genera su configuración de arranque sustituyendo únicamente las dos variables públicas del frontend. Vite compila desde `./frontend` con las dependencias del lockfile. Nginx recibe el `dist` generado en el build. Los archivos de entorno, `dist` del host, dependencias locales y artefactos de Playwright se excluyen del contexto. |
| `docker-compose.mysql.yml` | El puerto y el origen llegan a Nginx. Express y el callback OAuth utilizan el mismo origen público por defecto. El frontend tiene un healthcheck del HTML y depende de la disponibilidad del backend. |
| `backend/.env.example`, `README.md` | Documentan el servicio interno `http://ollama:11434` para Docker y la dirección de loopback para Express en Windows. |
| `frontend/src/main.tsx` | La entrada sin fragmento se normaliza a `#/home` mediante el historial del navegador. Los enlaces profundos conservan su ruta. |
| `frontend/scripts/smoke-docker.mjs`, `frontend/scripts/functional.spec.ts`, `backend/scripts/test-mysql-isolated.mjs` | Comprueban el alias, la cookie, la caché y la continuidad de sesión autenticada. El MySQL de navegador carga las 75 fichas del JSON del proyecto directamente en una base nueva. |
| Documentación | Se actualizaron los README principal y del frontend, los dos índices de documentación, el estado, la bitácora y la auditoría general. |

La página solicita `/api` en su propio origen. Nginx conserva el host y el protocolo y utiliza el alias interno `api:3000`. Vite mantiene su proxy de desarrollo hacia `127.0.0.1:3000`. El ajuste de URL conservó el trabajo previo del widget, las tarjetas de propuesta y el motor de compatibilidad.

## Configuración y servicios

| Elemento | Valor efectivo comprobado |
|---|---|
| Entrada pública Docker | `APP_ORIGIN=http://localhost:8081`, `APP_HOST_PORT=8081`. Publicación en loopback. |
| Origen permitido en Express | Docker usa `FRONTEND_ORIGIN=http://localhost:8081`. El proceso de desarrollo usa `http://localhost:5173`. |
| Callback Docker | `http://localhost:8081/api/auth/google/callback`, derivado de `APP_ORIGIN`. `DOCKER_GOOGLE_REDIRECT_URI` permite configurarlo explícitamente. |
| Sesión | Cookie de host `pcdex.sid`, `Path=/`, `HttpOnly`, `SameSite=Lax`, ocho horas. `Secure=false` para el HTTP local. `TRUST_PROXY=1`, control de origen y token CSRF activos. |
| Nginx y Express | Ambos saludables. Express comprobó MySQL en `/health/ready`. Las imágenes de aplicación se construyeron desde `C:\Users\Alexi\PCdex`. |
| MySQL | `pcdex-db:3306` en la red Docker. Contenedor `64ec7407a326`, volumen `pcdex-mysql_pcdex-mysql-data`. |
| Inferencia | `AI_PROVIDER=ollama`, `DOCKER_OLLAMA_BASE_URL=http://ollama:11434`, modelo `qwen2.5:1.5b`. El backend consultó el modelo en la red interna. Contenedor `b87093b72269`, volumen `pcdex-mysql_ollama-models`. |

Docker informó las siguientes fechas de imagen en UTC el 29 de noviembre. El frontend pasó de `e3770803625c` (06:39:56) a `a66f84804a1a` (14:03:50) y finalmente a `a08935c28a6e` (14:21:33). El backend oficial sigue ejecutando la imagen `473c68c715a6` de las 06:14:34.

Nginx sirve `index.html` con `Cache-Control: no-cache` y los assets con hash con `public, max-age=31536000, immutable`. La última compilación sirve `index-YfmC1HBg.js` e `index-DE7x0zXj.css`. Las huellas entregadas por HTTP coincidieron con los archivos dentro de Nginx. Un asset ausente devuelve 404. La ruta sin endpoint `/api` devuelve el 404 JSON de Express en el puerto correcto. Un nuevo build entra en uso al recrear la aplicación y recargar la página.

## Sustitución del backend y fotos del catálogo

En una red Docker temporal se sustituyó la API por un segundo servidor con el mismo alias `api` y otra IP. La resolución DNS de Docker apuntó al sustituto. Nginx seguía intentando conectar con la IP anterior, devolvía 502 en la API y dejaba de responder a tiempo en `/health/ready`. Se configuró un grupo de servidores en memoria compartida en `frontend/nginx.conf`, con el DNS interno de Docker y una validez de cinco segundos. La repetición devolvió desde el sustituto tanto `/api/probe?catalog=75` como `/health/ready`. El recorrido con Express y MySQL se incorporó a `backend/scripts/test-mysql-isolated.mjs` y también pasó con el mismo contenedor Nginx. [Resolución dinámica de servidores en Nginx](https://nginx.org/en/docs/http/ngx_http_upstream_module.html#server).

Chrome recorrió las 75 tarjetas oficiales. Antes del cambio pidió 31 WebP locales inexistentes. Ahora `frontend/src/components/catalog/ComponentImage.tsx` consulta los nombres de las fotos incluidas por Vite y muestra la ilustración de la categoría inmediatamente si falta la foto. El mismo recorrido produjo cero peticiones fallidas a esos archivos. Una prueba con una foto presente y una URL con espacio codificado y consulta confirmó que la foto se muestra al incluirla en la compilación. `frontend/scripts/test-store-links.mjs` cubre la ruta ausente, las imágenes externas y las demás rutas locales.

En esta reanudación solo se recreó el frontend oficial, cuyo contenedor es `93e4c9db06c4`. El código compilado de Express coincidió byte por byte en la huella agregada de `/app/dist` con una compilación de prueba del repositorio. La huella agregada de las 19 tablas de negocio antes y después fue `7cea0df21502d09118fa0f30ff668549da87a3327d5a31b76dcd1030842ee41b`. MySQL y Ollama conservaron sus contenedores y volúmenes.

## Pruebas y alcance

| Verificación | Resultado observado |
|---|---|
| Chrome contra Docker en 8081 | Abrió Inicio y el asistente. La entrada por `127.0.0.1:8081/` terminó en `localhost:8081/#/home`. El enlace `/?src=docker#/ai` conservó consulta y fragmento. |
| API y pantalla | Ambas rutas de catálogo informaron 75. La interfaz dibujó 75 tarjetas, el buscador devolvió cinco con «Ryzen» y el comparador mostró la tabla. Sesión anónima, chat configurado y disponibilidad SQL se comprobaron por Nginx. También se probó el recorrido público en Vite 5173. |
| Playwright autenticado | Tres escenarios pasaron en el stack aislado con las imágenes de aplicación y Chrome. Tras registrarse, entrar por la IP conservó el perfil y el widget en `localhost`. Se probaron alta, login, logout, MFA administrativo, permisos, persistencia del ensamble y aislamiento entre dos cuentas. |
| Asistente real | Tres turnos con Ollama y el catálogo MySQL aislado de 75 fichas. A 3 millones COP, la tarjeta gaming permitió la propuesta válida. A 2 millones para oficina, bloqueó la carga fuera de presupuesto. A 2,5 millones permitió cargar en el constructor una selección de 2.260.000 COP y comprobar su compatibilidad. El historial reapareció tras recargar. |
| Diseño | Composer y botón de envío visibles en 360×800, 390×844, 768×1024, 1366×768 y 1920×1080. Se probó abrir el widget, cambiar de página y expandir el chat. |
| Compilación y regresión | TypeScript y build del backend, compilación Vite en Docker, lint del frontend, 40 pruebas unitarias y cuatro pruebas de contratos/proveedores aprobadas. Cinco pruebas de integración pasaron en MySQL desechable. Su adaptador de chat utilizó un servidor HTTP controlado. El recorrido Playwright utilizó el modelo Ollama instalado. |
| Datos oficiales | Antes y después coincidieron los conteos y la huella agregada de 19 tablas de negocio. Se conservaron 75 componentes, una cuenta, una identidad Google, dos favoritos, un ensamble, dos conversaciones y seis mensajes. Se excluyeron las tablas de sesión y desafíos temporales, que cambian durante el uso normal. Los IDs de los contenedores MySQL y Ollama permanecieron iguales. |
| Verificación posterior al último despliegue | Chrome abrió las tres URLs solicitadas, con cero excepciones JavaScript y cero service workers. Los 75 IDs de la API coincidieron con el JSON verificado. Pasaron 40 pruebas unitarias, cinco de integración MySQL, tres de Playwright, las pruebas del cliente, del proveedor simulado y lint. El servicio Ollama registró tres respuestas HTTP 200 a `/v1/chat/completions` durante el recorrido. Compose y `nginx -t` validaron la configuración. |

## Google, correo y pendientes

La ruta de acceso de Docker respondió con 302 hacia Google con `state`, `nonce`, PKCE S256 y el callback correcto. Google abrió su pantalla de identificación. El usuario completó el acceso con su cuenta vinculada en una ventana privada y confirmó que pudo abrir **Mi perfil**. La consulta agregada pasó de una a dos sesiones vigentes de la cuenta vinculada exclusivamente a Google. La prueba automatizada de intercambio de código usó un proveedor simulado.

En Google Cloud Console, abre **Google Auth Platform → Clients**, selecciona el cliente web de PCdex y utiliza **Authorized redirect URIs**. Conserva `http://localhost:8081/api/auth/google/callback`. Para Vite añade `http://localhost:5173/api/auth/google/callback`: Google devolvió `redirect_uri_mismatch` para esa dirección. Tras guardar, inicia el acceso desde el origen correspondiente, completa el consentimiento y abre **Mi perfil**. [Instrucciones oficiales de Google](https://developers.google.com/identity/protocols/oauth2/web-server).

La verificación de correo está desactivada en la configuración diaria mediante `REQUIRE_EMAIL_VERIFICATION=false`. La comprobación SMTP autenticó al servidor sin enviar mensajes. La entrega a un buzón y el consumo del código recibido por ese medio quedan pendientes. Como limitación visual, 31 fichas activas apuntan a imágenes WebP locales ausentes y utilizan la ilustración de reserva.

## Uso diario

Desde `C:\Users\Alexi\PCdex`, con Docker Desktop en ejecución y la configuración privada existente:

```powershell
docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app --profile ia config --quiet
docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile ia up -d --no-recreate --wait pcdex-db ollama
docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app up -d --build --no-deps --wait backend frontend
```

El enlace de puerto de Docker Desktop puede seguir mostrando la IP. Nginx lleva la navegación a la [aplicación canónica](http://localhost:8081/#/home). Para actualizar después de editar el repositorio, utiliza el tercer comando. Las dos imágenes de aplicación se regeneran con las capas válidas de Docker.

**Tarea propuesta para Jira.** Completar las verificaciones externas de Vite y del correo. Registrar la URI de desarrollo, entrar desde 5173 y confirmar el perfil tras recargar. En una instalación de prueba con verificación por correo activada, consumir el código recibido en un buzón controlado. La aceptación requiere observar ambos recorridos. Depende de acceso al cliente OAuth y a ese buzón.


## Actualización del 1 de diciembre

El código 1d662be se probó antes de instalarlo en la carpeta oficial. Backend y frontend se reconstruyeron sin recrear MySQL ni sus volúmenes; los tres servicios quedaron saludables. El JavaScript servido coincide con la imagen candidata, /health/ready y sesión respondieron 200 y el catálogo entregó 75 componentes. Google redirigió al proveedor con el callback local esperado, sin completar autenticación. La prueba del constructor usó API simulada; queda pendiente el recorrido autenticado real. Al construir, npm informó alertas que requieren revisión; la auditoría posterior del frontend identificó una crítica en cross-spawn, y la del backend mostró cuatro altas sin críticas. No se aplicaron actualizaciones automáticas.
