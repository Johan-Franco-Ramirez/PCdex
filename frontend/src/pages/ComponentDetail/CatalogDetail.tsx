/* PCdex: Muestra el detalle de un componente del catálogo, sus especificaciones y acciones relacionadas. */
import { Check, CircuitBoard, Heart, Plus } from 'lucide-react'
import { formatComponentPrice } from '../../services/catalog'
import type { CatalogComponent, ManufacturerReference } from '../../types/hardware'
import type { SavedAction, SavedComponent } from '../../types/auth'
import { describeSpecification } from '../../services/specifications'
import { ComponentImage } from '../../components/catalog/ComponentImage'
import { StoreLinks } from '../../components/catalog/StoreLinks'
/** Renderiza los datos detallados y acciones de una pieza del catálogo. */
export function CatalogDetail({ item, saved, onSave }: { item: CatalogComponent; saved: SavedComponent; onSave: (action: SavedAction) => void }) {
  const priceMissing = item.price === null || item.priceMissing === true || item.priceKnown === false
  const priceHeading = priceMissing ? 'PRECIO NO DISPONIBLE' : item.priceKind === 'ESTIMATED' ? 'PRECIO ESTIMADO · COP' : 'PRECIO DEMOSTRATIVO · COP'
  return <main className="catalog-main generic-detail"><div className="auth-step"><span/> FICHA DE HARDWARE / {item.id}</div><div className="generic-detail-grid"><section className="panel"><ComponentImage item={item} variant="detail" eager/></section><section><div className="badges"><span className="chip cyan">{item.brand}</span><span className="chip">{item.category}</span></div><h1>{item.name}</h1><p className="muted">{item.summary}</p><span className="chip green">{item.badge}</span><div className="card-price-label">{priceHeading}</div><div className="price">{formatComponentPrice(item)}{!priceMissing&&<span> {item.currency ?? 'COP'}</span>}</div><p className="muted">{priceMissing ? 'Sin cotización registrada en el catálogo. Disponibilidad desconocida.' : `${item.priceKind === 'ESTIMATED' ? 'Precio estimado de referencia' : 'Precio demostrativo'} en ${item.currency ?? 'COP'}. ${item.priceSource ? `Fuente: ${item.priceSource}. ` : ''}${item.priceReferenceDate ? `Fecha de referencia: ${item.priceReferenceDate}. ` : ''}Disponibilidad desconocida.`}</p><div className="actions"><button className="primary" aria-pressed={saved.added} onClick={() => onSave('added')}>{saved.added ? <Check size={17}/> : <Plus size={17}/>} {saved.added ? 'Añadido a mi ensamble' : 'Añadir a mi ensamble'}</button><button className={`icon-button favorite-action ${saved.favorite ? 'selected' : ''}`} aria-label={saved.favorite ? 'Quitar de favoritos' : 'Guardar en favoritos'} aria-pressed={saved.favorite} onClick={() => onSave('favorite')}><Heart size={18} fill={saved.favorite ? 'currentColor' : 'none'}/></button></div><StoreLinks links={item.links_tiendas} providers={item.proveedores_referencia} sku={item.referencia_fabricante?.sku} priceSummary={{ price: item.price, currency: item.currency, priceKind: item.priceKind, priceSource: item.priceSource, priceReferenceDate: item.priceReferenceDate, brand: item.brand, model: item.model }}/></section></div><section className="panel p-6"><h3><CircuitBoard size={18}/> Especificaciones de referencia</h3><dl>{item.specs.map(([key, value]) => { const spec = describeSpecification(key, value); return <div key={key}><dt>{spec.label}</dt><dd>{spec.value}{spec.explanation && <p className="muted">{spec.explanation}</p>}</dd></div> })}</dl></section>{item.referencia_fabricante && <ManufacturerInfo reference={item.referencia_fabricante}/>}<p className="muted">Comprueba el modelo y la compatibilidad antes de comprar.</p></main>
}

const referenceLabels: Record<string, string> = {
  tdpPredeterminadoW: 'TDP predeterminado (W)', frecuenciaBaseGHz: 'Frecuencia base (GHz)', socket: 'Socket', graficosIntegrados: 'Gráficos integrados',
  tipoMemoria: 'Tipo de memoria', ranurasMemoria: 'Ranuras para RAM', capacidadMaximaGB: 'Memoria máxima (GB)', puertosSata: 'Puertos SATA', ranurasM2: 'Ranuras M.2',
  tipo: 'Tipo', capacidadGB: 'Capacidad (GB)', modulos: 'Módulos', velocidadPerfilMTs: 'Velocidad del perfil (MT/s)', latenciaCL: 'Latencia CL',
  consumoPublicadoW: 'Consumo publicado (W)', fuenteRecomendadaW: 'Fuente recomendada (W)', fuenteMinimaW: 'Fuente mínima indicada (W)', conectores: 'Conectores', longitudMm: 'Longitud (mm)', potenciaTarjetaW: 'Potencia de la tarjeta (W)',
  formato: 'Formato', interfaz: 'Interfaz', protocolo: 'Protocolo', potenciaW: 'Potencia (W)', versionATX12V: 'Versión ATX12V', conectoresPCIe6Mas2: 'Conectores PCIe de 6+2 pines', conectorPCIe16Pines: 'Conectores PCIe de 16 pines', limiteConector16PinesW: 'Límite del conector de 16 pines (W)',
  largoMaxGpuMm: 'Longitud máxima de la gráfica (mm)', alturaMaxDisipadorMm: 'Altura máxima del disipador (mm)', alturaMm: 'Altura (mm)', socketsAnunciados: 'Sockets anunciados', socketsFicha: 'Sockets de la ficha', radiadorMm: 'Radiador: largo × ancho × grosor (mm)'
}

function ManufacturerInfo({ reference }: { reference: ManufacturerReference }) {
  const entries = Object.entries(reference.datos)
  let officialUrl: string | undefined
  try { const url = new URL(reference.fuenteOficial); if (url.protocol === 'https:' && !url.username && !url.password) officialUrl = url.href } catch { /* Mantener la ficha sin un enlace inválido. */ }
  return <section className="panel p-6 module-section">
    <h3>Información del fabricante</h3>
    <p className="muted">{reference.alcance} Estos datos son informativos y el motor aún no comprueba todos los detalles.</p>
    {reference.sku && <p><strong>Código de referencia:</strong> {reference.sku}</p>}
    {entries.length > 0 && <dl>{entries.map(([key, value]) => <div key={key}><dt>{referenceLabels[key] ?? key}</dt><dd>{Array.isArray(value) ? value.join(key === 'radiadorMm' ? ' × ' : ', ') : typeof value === 'boolean' ? (value ? 'Sí' : 'No') : String(value)}</dd></div>)}</dl>}
    <p className="muted">{reference.observaciones}</p>
    <p className="muted">Revisado: {reference.fechaRevision}. {officialUrl && <a href={officialUrl} target="_blank" rel="noopener noreferrer">Consultar fuente oficial</a>}</p>
  </section>
}
