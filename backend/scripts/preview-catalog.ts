// Lectura solamente: nunca invoca seed, migraciones, create, update ni delete.
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { prisma } from '../src/config/database.js';
import { listComponents } from '../src/modules/catalog/catalog.repository.js';
import { compareCatalog } from '../src/modules/catalog/catalog-diff.js';
import { component, id, object } from '../src/validation.js';

try {
    const path = new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url);
    const source = object(JSON.parse(await readFile(path, 'utf8')));
    if (!Array.isArray(source.components)) throw new Error('El ejemplo no contiene componentes.');
    const examples = source.components.map(entry => {
        const value = object(entry);
        return component(value, id(value.id));
    });
    const current = await listComponents();
    console.log(JSON.stringify({ aviso: 'Vista previa: no se ha modificado la base ni se han aprobado actualizaciones.', ...compareCatalog(current, examples) }, null, 2));
} catch {
    // Evita mostrar URLs de conexión o detalles privados incluidos en errores de proveedores.
    console.error('No se pudo comparar el catálogo. Revisa la conexión y la validez del ejemplo.');
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}
