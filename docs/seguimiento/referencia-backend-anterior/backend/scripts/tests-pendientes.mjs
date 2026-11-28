// PCdex: Informa el estado de pruebas que no se encuentran disponibles en este entorno.
console.error('Estas pruebas de creación automática todavía requieren adaptación a MySQL. No se creó ni modificó ninguna base. Consulta docs/seguimiento/migracion-mysql-implementacion.md.');
process.exitCode = 1;
