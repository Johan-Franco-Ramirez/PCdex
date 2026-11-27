/* PCdex: Define las rutas y utilidades compartidas para navegar entre pantallas de PCdex. */
export type Route = 'login' | 'register' | 'home' | 'catalog' | 'component' | 'builder' | 'comparison' | 'admin' | 'profile'
/** Interpreta la ruta de navegación actual y la convierte al formato usado por la interfaz. */
export function readRoute(): Route { const value=window.location.hash.slice(2).split('?')[0]; return ['login','register','home','catalog','component','builder','comparison','admin','profile'].includes(value)?value as Route:'home' }
