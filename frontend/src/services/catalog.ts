/* PCdex: Contiene utilidades de presentación y búsqueda local para el catálogo mostrado por el frontend. */
import type { CatalogComponent } from '../types/hardware'
/** Filtra las piezas cuyas descripciones contienen todos los términos de búsqueda normalizados. */
export function searchCatalog(query: string, items: CatalogComponent[]): CatalogComponent[] {
  // Normalizar acentos y mayúsculas facilita la búsqueda sin modificar los datos originales.
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean)
  // Cada término debe aparecer en alguno de los campos combinados del componente.
  return items.filter(item => terms.every(term => normalize(`${item.name} ${item.brand} ${item.category} ${item.summary}`).includes(term)))
}
export const formatCOP = (value: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value)
export const formatComponentPrice = (item: CatalogComponent) => item.price === null || item.priceKnown === false || item.priceMissing === true ? 'Precio desconocido' : formatCOP(item.price)
