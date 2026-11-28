# PCdex

PCdex es una aplicación educativa para explorar componentes, armar ensambles y evaluar compatibilidad. Utiliza React y TypeScript en el frontend, y Node.js, Express, Prisma y MySQL en el backend.

> La integración contiene dos historiales de migración aún sin conciliar. Los comandos habituales de preparación y migración están bloqueados para proteger los datos; la definición alternativa de Compose no completará su servicio de migración mientras persista esta situación. No apliques migraciones directamente hasta revisar la base y disponer de un respaldo recuperable.

## Preparar un clon para desarrollo

Instala [Git para Windows](https://git-scm.com/install/windows), [Node.js](https://nodejs.org/en/download) y [Docker Desktop](https://www.docker.com/products/docker-desktop/) desde sus sitios oficiales. En la página de Node.js selecciona la versión 24. Desde la raíz de un clon nuevo, instala las dependencias de ambos proyectos:

```powershell
npm install --prefix backend
npm install --prefix frontend
npm run prisma:generate --prefix backend
```

Los paquetes se descargan según sus archivos `package.json` y `package-lock.json`; `node_modules` se genera en cada equipo y no se comparte en Git. npm administra esas carpetas, así que no guardes archivos propios dentro de ellas. Puedes verificar el código sin conectarte a una base de trabajo:

```powershell
npm run build --prefix backend
npm run typecheck --prefix backend
npm test --prefix backend
npm run build --prefix frontend
npm run lint --prefix frontend
npm test --prefix frontend
```

En un equipo nuevo, el comando `node backend/scripts/init-mysql.mjs` crea la configuración privada con valores aleatorios sin imprimirlos y falla si ya existe. Úsalo solo para una instalación nueva, antes de crear el volumen; no reemplaces la configuración de una base existente. Google y correo requieren configuración privada adicional.

**Estado de arranque:** la base existente aún no tiene las tablas de la integración. No reconstruyas ni apuntes una instalación nueva a esa base hasta acordar la migración con respaldo. Las pruebas de compilación no comprueban una conexión real a MySQL, Google ni correo.

Una vez revisada y autorizada la migración de la base correspondiente, el entorno local puede iniciarse desde la raíz del proyecto con Docker Desktop:

```powershell
docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app up -d --wait
```

Abre el puerto configurado en `APP_HOST_PORT` (por defecto, http://localhost:8081). La primera preparación de una base nueva requiere migraciones y datos de demostración; consulta la [guía MySQL](docs/seguimiento/migracion-mysql-implementacion.md). La definición histórica de main en backend/compose.yaml usa otros nombres y aplica migraciones automáticamente; revisa su configuración y la base antes de utilizarla. No cambies las claves de `backend/.env.mysql` ni elimines el volumen MySQL para reiniciar.

`backend/.env.mysql` es la configuración privada local. La plantilla compartible sin credenciales es `backend/.env.example`; `frontend/.env.example` describe la configuración opcional de Vite. No subas el archivo privado ni los respaldos a Git. Si cambias el puerto de la aplicación y usas Google, revisa también el origen y la URL de retorno autorizada.

La [guía del backend](backend/README.md) describe la API y su configuración; la [guía de persistencia](docs/seguimiento/persistencia-cuentas-mysql.md) explica cómo comprobar que una cuenta se conserva. El [índice de documentación](docs/README.md) reúne el resto del proyecto.
