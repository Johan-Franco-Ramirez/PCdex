/* PCdex: Define las rutas y utilidades compartidas para navegar entre pantallas de PCdex. */
import type { DemoUser } from '../types/auth'

export type Route = 'ai' | 'login' | 'register' | 'home' | 'catalog' | 'component' | 'builder' | 'comparison' | 'admin' | 'profile'
type NavigationItem = readonly [Route, string]

const publicNavigation: readonly NavigationItem[] = [
 ['home', 'Inicio'],
 ['catalog', 'Catálogo'],
 ['builder', 'Constructor'],
 ['comparison', 'Ofertas'],
]
const adminNavigation: readonly NavigationItem[] = [...publicNavigation, ['admin', 'Administración']]

export function isAdmin(user: DemoUser | null): boolean { return user?.role === 'ADMIN' }
export function navigationFor(user: DemoUser | null): readonly NavigationItem[] { return user ? [...(isAdmin(user) ? adminNavigation : publicNavigation), ['profile', 'Mi perfil']] : publicNavigation }
export function routeForUser(route: Route, user: DemoUser | null): Route {
 if ((route === 'profile' || route === 'builder') && !user) return 'login'
 if (route === 'ai') return 'home'
 if (isAdmin(user)) return route === 'login' || route === 'register' ? 'admin' : route
 if (route === 'admin') return user ? 'home' : 'login'
 return route
}
/** Interpreta la ruta de navegación actual y la convierte al formato usado por la interfaz. */
export function readRoute(): Route { const value=window.location.hash.slice(2).split('?')[0]; return ['ai','login','register','home','catalog','component','builder','comparison','admin','profile'].includes(value)?value as Route:'home' }
