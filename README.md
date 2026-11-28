# PCdex

PCdex es una aplicación educativa para explorar componentes, armar ensambles y evaluar compatibilidad. Utiliza React y TypeScript en el frontend, y Node.js, Express, Prisma y MySQL en el backend.

> La integración contiene dos historiales de migración aún sin conciliar. Los comandos habituales de preparación y migración están bloqueados para proteger los datos; la definición alternativa de Compose no completará su servicio de migración mientras persista esta situación. No apliques migraciones directamente hasta revisar la base y disponer de un respaldo recuperable.

El entorno local se inicia desde la raíz del proyecto con Docker Desktop:

```powershell
docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app up -d --wait
```

Abre el puerto configurado en `APP_HOST_PORT` (por defecto, http://localhost:8081). La primera preparación de una base nueva requiere migraciones y datos de demostración; consulta la [guía MySQL](docs/seguimiento/migracion-mysql-implementacion.md). La definición histórica de main en backend/compose.yaml usa otros nombres y aplica migraciones automáticamente; revisa su configuración y la base antes de utilizarla. No cambies las claves de `backend/.env.mysql` ni elimines el volumen MySQL para reiniciar.

`backend/.env.mysql` es la configuración privada local. La plantilla compartible sin credenciales es `backend/.env.example`; `frontend/.env.example` describe la configuración opcional de Vite. No subas el archivo privado ni los respaldos a Git. Si cambias el puerto de la aplicación y usas Google, revisa también el origen y la URL de retorno autorizada.

La [guía del backend](backend/README.md) describe la API y su configuración; la [guía de persistencia](docs/seguimiento/persistencia-cuentas-mysql.md) explica cómo comprobar que una cuenta se conserva. El [índice de documentación](docs/README.md) reúne el resto del proyecto.
