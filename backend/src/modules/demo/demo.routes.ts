/* PCdex: Agrupa rutas para el entorno de demostración; sus respuestas deben interpretarse según las condiciones de uso de ese módulo. */
import { Router } from 'express';

// Datos ilustrativos: no representan ofertas, existencias ni mediciones verificadas.
export const demoRoutes = Router();
demoRoutes.get('/', (_req, res) => res.json({ success: true, data: {
    offers: [
        { id: 'OF-1', componentId: 'CPU-0042', name: 'Tauret Computadores', price: 1849900, location: 'Bogotá', stock: true, condition: 'Nuevo' },
        { id: 'OF-2', componentId: 'CPU-0042', name: 'Tienda demo Medellín', price: 1599900, location: 'Medellín', stock: true, condition: 'Usado' },
        { id: 'OF-3', componentId: 'GPU-0001', name: 'Speed Logic (demo)', price: 5299900, location: 'Bogotá', stock: true, condition: 'Nuevo' },
        { id: 'OF-4', componentId: 'GPU-0001', name: 'Outlet demo', price: 4699900, location: 'Cali', stock: false, condition: 'Reacondicionado' }
    ],
    benchmarks: [
        { name: 'Cyberpunk 2077 · sin ray tracing', value: 184, percent: 74 },
        { name: 'Counter-Strike 2', value: 486, percent: 97 },
        { name: 'Forza Horizon 5', value: 218, percent: 84 }
    ]
} }));
