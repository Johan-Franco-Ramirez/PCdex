/* PCdex: Contiene datos iniciales de referencia del catálogo. Son ejemplos y sus precios no equivalen necesariamente a ofertas reales. */
import { type Component, type Category, type Specs, type Database } from './domain.js';
/** Construye los datos de ejemplo usados para inicializar el catálogo. */
export function seedData(): Database {
    const components: Component[] = [];
    function add<K extends Category>(category: K, model: string, price: number, specs: Specs[K]) { components.push({ id: `${category}-${components.filter(x => x.category === category).length + 1}`, name: model, model, brand: model.split(' ')[0], category, description: 'Ficha de prueba simplificada. Confirma especificaciones con el fabricante antes de comprar.', estimatedPrice: price, priceSource: 'Valor demostrativo; no es una cotización', priceReferenceDate: '2026-11-04', priceKind: 'DEMO', currency: 'COP', active: true, specs } as Component); }
    function at(values: readonly number[], index: number): number {
        const value = values[index];
        if (value === undefined) throw new Error('Los datos de ejemplo están incompletos.');
        return value;
    }
    const cpus = ['AMD Ryzen 5 7600', 'AMD Ryzen 7 7700', 'AMD Ryzen 7 7800X3D', 'Intel Core i5-12400F', 'AMD Ryzen 5 5600'];
    cpus.forEach((n, i) => add('cpu', n, at([800000, 1100000, 1800000, 600000, 450000], i), { socket: i === 3 ? 'LGA1700' : i === 4 ? 'AM4' : 'AM5', cores: i === 1 || i === 2 ? 8 : 6, threads: i === 1 || i === 2 ? 16 : 12, frequencyGHz: 3.5, tdp: at([88, 88, 120, 117, 88], i), generation: i === 3 ? 'Alder Lake' : i === 4 ? 'Zen 3' : 'Zen 4' }));
    ['NVIDIA GeForce RTX 4060', 'AMD Radeon RX 7600', 'NVIDIA GeForce RTX 4070', 'AMD Radeon RX 7800 XT', 'NVIDIA GeForce RTX 4080 SUPER'].forEach((n, i) => add('gpu', n, at([1200000, 1100000, 2400000, 2200000, 5000000], i), { vramGB: at([8, 8, 12, 16, 16], i), memoryType: i === 4 ? 'GDDR6X' : 'GDDR6', watts: at([115, 165, 200, 263, 320], i), lengthMm: at([240, 240, 280, 300, 340], i) }));
    ['MSI PRO B650-P WIFI', 'ASUS TUF GAMING B650-PLUS', 'Gigabyte B650M DS3H', 'MSI PRO B660M-A DDR4', 'MSI B550-A PRO'].forEach((n, i) => add('motherboard', n, at([650000, 900000, 550000, 500000, 400000], i), { socket: i === 3 ? 'LGA1700' : i === 4 ? 'AM4' : 'AM5', chipset: i === 3 ? 'B660' : i === 4 ? 'B550' : 'B650', supportedGenerations: [i === 3 ? 'Alder Lake' : i === 4 ? 'Zen 3' : 'Zen 4'], formFactor: i === 2 || i === 3 ? 'Micro-ATX' : 'ATX', memoryType: i >= 3 ? 'DDR4' : 'DDR5', storageInterfaces: ['NVMe', 'SATA'] }));
    ['Kingston FURY Beast DDR5 16 GB', 'Corsair Vengeance DDR5 32 GB', 'G.Skill Flare X5 DDR5 32 GB', 'Kingston FURY Beast DDR4 16 GB', 'Corsair Vengeance LPX DDR4 32 GB'].forEach((n, i) => add('ram', n, at([220000, 400000, 450000, 160000, 280000], i), { memoryType: i >= 3 ? 'DDR4' : 'DDR5', capacityGB: i === 0 || i === 3 ? 16 : 32, frequencyMHz: i >= 3 ? 3200 : 6000, modules: 2 }));
    ['Kingston NV2 500 GB', 'Samsung 990 PRO 1 TB', 'Crucial P3 1 TB', 'Crucial MX500 1 TB', 'Seagate BarraCuda 2 TB'].forEach((n, i) => add('storage', n, at([150000, 450000, 280000, 300000, 230000], i), { type: i === 4 ? 'HDD' : 'SSD', capacityGB: i === 0 ? 500 : i === 4 ? 2000 : 1000, interface: i >= 3 ? 'SATA' : 'NVMe' }));
    ['Corsair CX550', 'Corsair RM650', 'Corsair RM750e', 'Corsair RM850e', 'Seasonic Focus GX-1000'].forEach((n, i) => add('psu', n, at([220000, 350000, 450000, 550000, 800000], i), { watts: at([550, 650, 750, 850, 1000], i), certification: i === 0 ? '80 PLUS Bronze' : '80 PLUS Gold' }));
    ['Corsair 4000D Airflow', 'NZXT H5 Flow', 'Fractal Pop Air', 'Cooler Master MasterBox Q300L', 'Corsair 5000D Airflow'].forEach((n, i) => add('case', n, at([350000, 400000, 380000, 200000, 650000], i), { supportedFormFactors: i === 3 ? ['Micro-ATX', 'Mini-ITX'] : ['ATX', 'Micro-ATX', 'Mini-ITX'], maxGpuLengthMm: i === 3 ? 360 : 360, maxCoolerHeightMm: i === 3 ? 159 : 170 }));
    ['DeepCool AK400', 'Thermalright Peerless Assassin 120 SE', 'Noctua NH-U12S', 'be quiet! Pure Rock 2', 'Cooler Master Hyper 212 Black'].forEach((n, i) => add('cooler', n, at([120000, 180000, 350000, 200000, 160000], i), { type: 'Aire', sockets: ['AM4', 'AM5', 'LGA1700'], heightMm: at([155, 155, 158, 155, 159], i) }));
    const legacyIds: Record<string, string> = { 'cpu-3': 'CPU-0042', 'gpu-5': 'GPU-0001' };
    for (const item of components)
        item.id = legacyIds[item.id] ?? item.id;
    return { version: 1, components, builds: [] };
}
