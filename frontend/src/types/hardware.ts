/* PCdex: Define los tipos compartidos de componentes y datos de hardware consumidos por el frontend. */
export type Category = 'Procesadores' | 'Tarjetas gráficas' | 'Memoria RAM' | 'Almacenamiento' | 'Fuentes de poder' | 'Motherboards' | 'Gabinetes' | 'Refrigeración'
export interface HardwareComponent { id: string; name: string; specs: [string, string][] }
export interface StoreLinks { amazon?: string | null; mercadolibre?: string | null; locales?: {store:string;url:string}[] }
export interface ProviderReferenceLink {
  proveedor: string
  tipoEnlace: 'PRODUCTO_DIRECTO' | 'BUSQUEDA'
  url: string
  disponibilidad: 'DESCONOCIDA' | 'EN_STOCK' | 'AGOTADO'
  precioObservado: number | null
  moneda: 'COP'
  nota: string
  estadoVerificacion?: 'PENDIENTE_VERIFICACION' | 'VERIFICADO' | 'HISTORICO'
  tipoPrecioCatalogo?: 'DEMO' | 'ESTIMATED' | 'CONSULTED' | 'NO_DISPONIBLE'
  fuentePrecioCatalogo?: string | null
  fechaReferenciaCatalogo?: string | null
  condicionesComerciales?: string
}
export interface ManufacturerReference { sku: string | null; fuenteOficial: string; datos: Record<string, string | number | boolean | (string | number)[]>; observaciones: string; fechaRevision: string; alcance: string }
export interface CatalogComponent extends HardwareComponent { brand: string; model?: string; category: Category; price: number | null; priceMissing?: boolean; priceKnown?: boolean; priceKind?: 'DEMO' | 'ESTIMATED'; priceSource?: string | null; priceReferenceDate?: string | null; currency?: 'COP'; summary: string; badge: string; generation?: string; socket?: string; memory?: string; watts?: number; capacity?: number; formFactor?: string; image?: string | null; links_tiendas?: StoreLinks | null; proveedores_referencia?: ProviderReferenceLink[] | null; referencia_fabricante?: ManufacturerReference | null }
export interface StoreOffer { name: string; price: number; location: string; stock: boolean }
export interface DemoOffer extends StoreOffer { id: string; componentId: string; condition: 'Nuevo' | 'Usado' | 'Reacondicionado' }
export interface Benchmark { name: string; value: number; percent: number }
export interface Build { id: string; name: string; owner: string; selection: Partial<Record<Category, string>>; budget: number }
