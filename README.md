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
npm run test:unit:all --prefix backend
npm run build --prefix frontend
npm run lint --prefix frontend
npm test --prefix frontend
```

En un equipo nuevo, el comando `node backend/scripts/init-mysql.mjs` crea la configuración privada `backend/.env.mysql` con valores aleatorios y se detiene si el archivo ya existe. Se utiliza antes de crear el volumen de una instalación nueva. Google y correo utilizan las credenciales privadas de sus proveedores.

Para el asistente con Ollama, la instalación actual utiliza `AI_PROVIDER=ollama`, `OLLAMA_MODEL=qwen2.5:1.5b` y `DOCKER_OLLAMA_BASE_URL=http://ollama:11434` en `backend/.env.mysql`. Cuando Express se ejecuta directamente en Windows, la dirección correspondiente es `OLLAMA_BASE_URL=http://127.0.0.1:11434`. El proyecto también admite proveedores externos mediante `GEMINI_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY` u `OPENROUTER_API_KEY`. Sin un proveedor configurado, el asistente responde con HTTP 503.

Si no deseas utilizar Docker, sigue la [guía de ejecución nativa en Windows sin Docker](docs/seguimiento/guia-ejecucion-nativa-windows.md) (con `backend/.env`, MySQL 8.0 nativo y terminales independientes `npm run dev --prefix backend` y `npm run dev --prefix frontend`, o `.\scripts\iniciar-nativo.ps1`).

## Iniciar o actualizar la instalación Docker existente (alternativa)

Desde la raíz de PCdex, el primer comando inicia los servicios de datos existentes. El segundo compila el código actual y espera a que Express y Nginx estén disponibles.

```powershell
docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile ia up -d --no-recreate --wait pcdex-db ollama
docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app up -d --build --no-deps --wait backend frontend
```

Abre [Inicio](http://localhost:8081/#/home) o el [Asistente IA](http://localhost:8081/#/ai). Al editar el código, repite el segundo comando y recarga la página. Vite utiliza el puerto 5173 para desarrollo. La configuración efectiva, el callback de Google y las pruebas están en el [informe de Docker y URLs](docs/seguimiento/correccion-docker-frontend-urls.md). Para preparar otra base, consulta la [guía MySQL](docs/seguimiento/migracion-mysql-implementacion.md).

`backend/.env.mysql` es la configuración privada local. La plantilla compartible sin credenciales es `backend/.env.example`; `frontend/.env.example` describe la configuración opcional de Vite. No subas el archivo privado ni los respaldos a Git. Si cambias el puerto de la aplicación y usas Google, revisa también el origen y la URL de retorno autorizada.

La [guía del backend](backend/README.md) describe la API y su configuración; la [guía de persistencia](docs/seguimiento/persistencia-cuentas-mysql.md) explica cómo comprobar que una cuenta se conserva. El [índice de documentación](docs/seguimiento/README.md) reúne el resto del proyecto.
