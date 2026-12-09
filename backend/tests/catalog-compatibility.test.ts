import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compatibility } from '../src/compatibility.js';
import { component } from '../src/validation.js';

test('los ejemplos verificados alimentan las reglas sin atribuir datos ausentes a la variante AIO', async () => {
    const raw = JSON.parse(await readFile(new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url), 'utf8'));
    const ids = ['cpu-1', 'gpu-sapphire-pulse-rx-7600-xt-16gb', 'psu-3', 'case-1', 'cooler-arctic-liquid-freezer-iii-pro-240-argb-black'];
    const items = ids.map(id => {
        const entry = raw.components.find((item: { id: string }) => item.id === id);
        assert.ok(entry, `Falta ${id}`);
        return component(entry, id);
    });
    const checks = compatibility(items).checks;
    const byRule = (name: string) => checks.find(check => check.rule === name)!;
    // La ficha nueva incorpora potencia de GPU y TDP de CPU, permitiendo calcular el margen provisional y la referencia del modelo.
    assert.equal(byRule('Margen de potencia').status, 'COMPATIBLE');
    assert.match(byRule('Margen de potencia').message, /estimación provisional de 447 W y la referencia de 600 W/i);
    assert.equal(byRule('Longitud GPU').status, 'COMPATIBLE');
    assert.equal(byRule('Anclaje de refrigeración').status, 'COMPATIBLE');
    assert.equal(byRule('Altura del refrigerador').status, 'UNVERIFIED');
    assert.ok(items[4]);
    assert.notEqual(items[4].id, 'cooler-arctic-liquid-freezer-iii-240');
});

test('las fichas documentales enlazan piezas existentes y no se confunden con especificaciones activas', async () => {
    const raw = JSON.parse(await readFile(new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url), 'utf8'));
    const references = raw.fuentes.evidenciasEspecificaciones;
    assert.equal(references.length, 72);
    const ids = references.map((reference: { id: string }) => reference.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const reference of references) {
        assert.ok(raw.components.some((item: { id: string }) => item.id === reference.id));
        if (reference.manufacturerUrl !== null) {
            assert.match(reference.manufacturerUrl, /^https:\/\//);
        }
    }
    const cpu = raw.components.find((item: { id: string }) => item.id === 'cpu-1');
    const parsedCpu = component(cpu, cpu.id);
    if (parsedCpu.category !== 'cpu') throw new Error('El registro debe ser una CPU.');
    assert.equal(parsedCpu.specs.frequencyGHz, 3.8);
    assert.equal(cpu.specs.tdp, 65);
    const board = raw.components.find((item: { id: string }) => item.id === 'mb-msi-b550m-pro-vdh-wifi');
    const storage = raw.components.find((item: { id: string }) => item.id === 'storage-2');
    const checks = compatibility([component(board, board.id), component(storage, storage.id)]).checks;
    assert.equal(checks.find(check => check.rule === 'Interfaz de almacenamiento')?.status, 'COMPATIBLE');
    assert.match(checks.find(check => check.rule === 'Interfaz de almacenamiento')!.message, /ranura, tamaño y conexiones/);
});

test('se respeta el mínimo documentado de GPU aunque la fórmula sugiera una fuente menor', async () => {
    const raw = JSON.parse(await readFile(new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url), 'utf8'));
    const get = (id: string) => {
        const entry = raw.components.find((item: { id: string }) => item.id === id);
        assert.ok(entry);
        return component(entry, id);
    };
    const cpu = get('cpu-1');
    const gpu = get('gpu-sapphire-pulse-rx-7600-xt-16gb');
    const psu = get('psu-3');
    if (cpu.category !== 'cpu' || gpu.category !== 'gpu' || psu.category !== 'psu') throw new Error('Categorías incorrectas.');
    gpu.specs.watts = 192; // Escenario de prueba; no modifica el catálogo.
    const check = () => compatibility([cpu, gpu, psu]).checks.find(c => c.rule === 'Margen de potencia')!;
    for (const watts of [475, 500, 599]) {
        psu.specs.watts = watts;
        assert.equal(check().status, 'UNVERIFIED');
        assert.match(check().message, /al menos 600 W/);
    }
    psu.specs.watts = 600;
    assert.equal(check().status, 'COMPATIBLE');
    assert.match(check().message, /confirma SKU, picos y conectores/i);
    delete gpu.specs.watts;
    psu.specs.watts = 500;
    assert.equal(check().status, 'UNVERIFIED');
    assert.match(check().message, /al menos 600 W/);
    psu.specs.watts = 600;
    assert.equal(check().status, 'UNVERIFIED');
    assert.match(check().message, /estimación provisional usa 192 W/i);
    assert.match(check().message, /al menos 600 W/);
    cpu.specs.tdp = 300;
    assert.equal(check().status, 'UNVERIFIED');
    assert.match(check().message, /la fuente seleccionada queda por debajo/i);
    assert.match(check().message, /al menos 740 W/);
    cpu.specs.tdp = 88;
    gpu.specs.watts = 192;
    psu.specs.watts = 500;
    // El ID aislado no autoriza aplicar la ficha a un producto modificado.
    gpu.model = 'Otra variante';
    assert.equal(check().status, 'COMPATIBLE');
    assert.match(check().message, /no se han verificado el mínimo/);
});

test('el mínimo de MSI se aplica solo al modelo y medidas declarados', async () => {
    const raw = JSON.parse(await readFile(new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url), 'utf8'));
    const get = (id: string) => component(raw.components.find((item: { id: string }) => item.id === id), id);
    const cpu = get('cpu-1');
    const gpu = get('gpu-msi-rtx-4060-ventus-2x-black-8g-oc');
    const psu = get('psu-3');
    if (gpu.category !== 'gpu' || psu.category !== 'psu') throw new Error('Categorías incorrectas.');
    gpu.specs.watts = 120;
    const check = () => compatibility([cpu, gpu, psu]).checks.find(c => c.rule === 'Margen de potencia')!;
    psu.specs.watts = 549;
    assert.equal(check().status, 'UNVERIFIED');
    assert.match(check().message, /al menos 550 W/);
    psu.specs.watts = 550;
    assert.equal(check().status, 'COMPATIBLE');
    psu.specs.watts = 500;
    gpu.specs.lengthMm = 200;
    assert.equal(check().status, 'COMPATIBLE');
    assert.match(check().message, /no se han verificado el mínimo/);
});

test('ranuras y capacidad de RAM usan límites documentados sin inventar datos', async () => {
    const raw = JSON.parse(await readFile(new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url), 'utf8'));
    const get = (id: string) => component(raw.components.find((item: { id: string }) => item.id === id), id);
    const board = get('motherboard-1');
    const ram = get('ram-1');
    if (board.category !== 'motherboard' || ram.category !== 'ram') throw new Error('Categorías incorrectas.');
    const check = () => compatibility([board, ram]).checks.find(c => c.rule === 'Capacidad y ranuras de RAM');
    ram.specs.modules = 4; ram.specs.capacityGB = 256;
    assert.equal(check()?.status, 'COMPATIBLE');
    assert.match(check()!.message, /confirma CPU, BIOS, velocidad/i);
    ram.specs.capacityGB = 257;
    assert.equal(check()?.status, 'UNVERIFIED');
    assert.match(check()!.message, /hasta 256 GB/);
    ram.specs.modules = 5;
    assert.equal(check()?.status, 'INCOMPATIBLE');
    assert.match(check()!.message, /5 módulos.*4 ranuras/);
    ram.specs.modules = 2; delete ram.specs.capacityGB;
    assert.equal(check()?.status, 'UNVERIFIED');
    board.model = 'Otra placa';
    assert.equal(check(), undefined);
    const other = get('mb-msi-b550m-pro-vdh-wifi');
    ram.specs.capacityGB = 128;
    const second = () => compatibility([other, ram]).checks.find(c => c.rule === 'Capacidad y ranuras de RAM');
    assert.equal(second()?.status, 'COMPATIBLE');
    ram.specs.capacityGB = 129;
    assert.equal(second()?.status, 'UNVERIFIED');
    assert.match(second()!.message, /hasta 128 GB/);
});

test('las fichas de conectores orientan, pero no confirman los cables físicos', async () => {
    const raw = JSON.parse(await readFile(new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url), 'utf8'));
    const get = (id: string) => component(raw.components.find((item: { id: string }) => item.id === id), id);
    const psu = get('psu-msi-mag-a650bn-pcie5-iii');
    const sapphire = get('gpu-sapphire-pulse-rx-7600-xt-16gb');
    const msi = get('gpu-msi-rtx-4060-ventus-2x-black-8g-oc');
    const check = (gpu: typeof sapphire) => compatibility([gpu, psu]).checks.find(c => c.rule === 'Conectores de alimentación GPU');
    assert.equal(check(sapphire)?.status, 'UNVERIFIED');
    assert.match(check(sapphire)!.message, /2 conectores.*8 pines.*2 de 6\+2 pines/);
    assert.match(check(sapphire)!.message, /cables físicos/);
    assert.equal(check(msi)?.status, 'UNVERIFIED');
    assert.match(check(msi)!.message, /1 conector.*8 pines/);
    psu.model = 'Otra fuente';
    assert.equal(check(sapphire), undefined);
});
