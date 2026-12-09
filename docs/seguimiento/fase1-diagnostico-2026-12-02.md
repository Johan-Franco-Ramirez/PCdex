# Fase 1: diagnóstico de PCdex — 2 de diciembre de 2026

## Estado y alcance

Repositorio principal en main, referencia e686b30. Existen 14 archivos sin seguimiento que se conservan. Backend contiene un repositorio Git interno sin commits; no se alteró. No se hizo pull, push, borrado de archivos ni migración de base de datos.

## Dependencias y pruebas

Con autorización se ejecutó npm ci en backend: se reinstalaron 167 paquetes sin modificar package-lock.json y se generó el cliente Prisma sin conectar ni migrar MySQL. npm informó scripts de instalación bloqueados para esbuild y Prisma; la generación explícita, typecheck y 43 pruebas unitarias pasaron en Windows. Las pruebas de proveedores incluidas en la suite son simuladas.

En contenedor sin red, con una copia versionada del frontend y fixtures de prueba, pasaron npm test y test:store-links. No se verificaron proveedores reales ni recorridos de navegador en esta fase.

## Inventario

Hay 13 archivos JavaScript y docs/Dockerfile sin seguimiento. Algunos JavaScript antiguos se importan entre sí; las referencias a app.js, database.js o server.js en el proyecto requieren distinguir rutas fuente y compiladas antes de decidir. No se ha demostrado que sea seguro retirarlos.

Dos logos están en uso: logo-pcdex-icon.png y logo-full-pcdex-transparente.png. Cinco logos adicionales no aparecen en referencias activas de código; logo-full-pcdex.png sí aparece en un documento histórico. La búsqueda textual no demuestra que sea seguro borrar ningún archivo.

Git enumera cuatro worktrees auxiliares y ninguno marcado prunable. No se ha demostrado que sus ramas o datos sean prescindibles.

## Siguientes pasos

Revisar posibles referencias dinámicas y respaldos; obtener autorización específica antes de borrar archivos o worktrees. Para la fase 2, revisar por separado la cadena real de proxies, correo por HTTPS y configuración Vercel. No asumir valores de confianza de proxy sin verificarlos.

## Tarea propuesta para Jira

Título: Revisar referencias y conservación de archivos históricos.
Pasos: inventariar los 14 archivos, cinco logos candidatos y worktrees; comprobar sus dependencias y acuerdos con el equipo.
Aceptación: cada archivo conserva referencia válida o decisión documentada y aprobada; no se borran credenciales ni datos.
Dependencia: autorización del propietario antes de cualquier eliminación.
