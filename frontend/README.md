# PCDex Frontend

React + TypeScript + Vite + Tailwind CSS + Lucide.

Para instalar dependencias desde la raíz y consultar el estado de la base antes de iniciar, sigue el [README principal](../README.md). El frontend consume la API; no sustituye la base de datos cuando el servidor no está disponible.

## Comandos

- `npm run dev`: iniciar el entorno de desarrollo.
- `npm run build`: verificar tipos y generar producción.
- `npm run lint`: comprobar el código.
- `npm test`: comprobar catálogo, presupuestos, compatibilidad simulada e importaciones.

## Módulos

- `#/home`: presentación, categorías, destacados y acceso al constructor.
- `#/catalog`: ocho categorías, búsqueda al enviar, filtros por marca y generación.
- `#/component?id=CPU-0042`: ficha técnica dinámica y acciones de guardado.
- `#/builder`: requiere sesión; permite seleccionar componentes, generar automáticamente según presupuesto y perfil, consultar compatibilidad mediante la API y guardar ensambles.
- `#/ai` abre **PCdex AI**. El usuario autenticado puede conversar, consultar su historial y cargar propuestas válidas en el constructor. Esta instalación utiliza Ollama en la red interna de Docker. [Abrir el asistente](http://localhost:8081/#/ai).
- `#/comparison`: enlaces a tiendas para consultar precio y disponibilidad directamente.
- `#/admin`: administración de componentes mediante la API, para cuentas autorizadas.
- `#/login` y `#/register`: acceso y registro de cuentas guardadas en MySQL.
- `#/profile`: edición del nombre, correo y contraseña, y consulta de favoritos. Los cambios de correo y contraseña requieren la contraseña actual de PCdex.

El botón «Continuar con Google» requiere configurar el cliente OAuth en el backend; consulta la sección «Acceso con Google» del README del backend.

## Conexión con el backend

En desarrollo, Vite redirige `/api` y `/health` a `http://localhost:3000`. En Docker, Nginx envía estas rutas al alias `api` del backend. Consulta el [README principal](../README.md) antes de arrancar o reconstruir los servicios: la migración de la base existente aún está pendiente.

Si se despliega el frontend y el backend en hosts separados, define `VITE_API_URL` al construir el frontend y configura el origen permitido en el backend para la definición Compose utilizada.

## Datos y sesión

El catálogo procede del backend. Registro, sesión, perfil, favoritos y ensambles usan la API; la disponibilidad depende de que el backend y su base estén configurados. La compatibilidad se evalúa en el servidor y los datos faltantes se señalan como no verificados.

Los ensambles y cambios administrativos se envían al backend para su persistencia. El backend almacena un hash de la contraseña y mantiene la sesión con una cookie HttpOnly; la contraseña no se guarda en el frontend.

Las cuentas `ADMIN` entran directamente a Administración al iniciar sesión y pueden abrir todas las pestañas públicas, además de Administración. Al recargar se conserva la sección elegida. El logo vuelve a Inicio. Usuarios y visitantes conservan la navegación pública sin Administración; abrir `#/admin` directamente envía a los usuarios al inicio y a los visitantes al acceso. La interfaz espera a comprobar la sesión antes de mostrar el contenido correspondiente al rol. El rol se obtiene de la API y se asigna en el backend; el registro público no permite elegirlo.

Los precios pueden ser provisionales o desconocidos y los enlaces no garantizan disponibilidad. El diagnóstico depende de las especificaciones disponibles; los datos ausentes requieren revisión.

## Estructura

- `src/components/`: elementos reutilizables de catálogo, layout y ofertas.
- `src/pages/`: Inicio, Catálogo, Ficha, Constructor, Comparador, Administración, Login y Registro.
- `src/data/`: datos de presentación y categorías de la interfaz.
- `src/types/`: modelos de hardware y autenticación.
- `src/services/`: cliente API y utilidades de presentación.
- `src/hooks/`: lógica reutilizable de interfaz.
- `src/routes/`: navegación y estado compartido de la interfaz.
- `public/images/`: recursos estáticos.

## Referencia histórica

La demo anterior de IA y de importación administrativa no forma parte de las rutas activas. Su descripción y código de referencia se conservan en [seguimiento](../docs/seguimiento/referencia-frontend-demo-2026-11-18/README.md).
