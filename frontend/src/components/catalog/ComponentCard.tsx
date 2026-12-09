/* PCdex: Representa una tarjeta de componente con los datos y acciones disponibles en el catálogo. */
import { ArrowRight, Check, Heart, Plus } from 'lucide-react'
import { formatComponentPrice } from '../../services/catalog'
import type { CatalogComponent } from '../../types/hardware'
import type { SavedAction, SavedComponent } from '../../types/auth'
import { ComponentImage } from './ComponentImage'
interface ComponentCardProps { item: CatalogComponent; saved?: SavedComponent; eager?: boolean; onOpen: (id: string) => void; onSave: (action: SavedAction, id: string) => void }
/** Presenta el resumen de un componente en el catálogo. */
export default function ComponentCard({ item, saved, eager = false, onOpen, onSave }: ComponentCardProps) {
 const priceMissing = item.price === null || item.priceMissing === true || item.priceKnown === false
 const priceLabel = priceMissing ? 'PRECIO NO DISPONIBLE' : item.priceKind === 'ESTIMATED' ? 'PRECIO ESTIMADO · COP' : 'PRECIO DEMOSTRATIVO · COP'
 return <article className="catalog-card" key={item.id}><div className="catalog-card-visual"><span className="chip">{item.category}</span><ComponentImage item={item} variant="card" eager={eager}/><button className={`card-favorite ${saved?.favorite ? 'selected' : ''}`} aria-label={`${saved?.favorite ? 'Quitar' : 'Guardar'} ${item.name} ${saved?.favorite ? 'de' : 'en'} favoritos`} aria-pressed={!!saved?.favorite} onClick={() => onSave('favorite', item.id)}><Heart size={17} fill={saved?.favorite ? 'currentColor' : 'none'}/></button><span className="art-code">{item.id}</span></div><div className="catalog-card-body"><div className="card-brand"><span>{item.brand}</span><span className="chip cyan">{item.badge}</span></div><h3><a href={`#/component?id=${item.id}`} onClick={event => { event.preventDefault(); onOpen(item.id) }}>{item.name}</a></h3><p>{item.summary}</p><div className="card-price-label">{priceLabel}</div><div className="card-price">{formatComponentPrice(item)}{!priceMissing&&<small>COP</small>}</div><div className="card-actions"><button onClick={() => onOpen(item.id)}>Ver ficha<ArrowRight size={15}/></button><button aria-label={`${saved?.added ? 'Retirar' : 'Añadir'} ${item.name} ${saved?.added ? 'del' : 'al'} ensamble`} aria-pressed={!!saved?.added} className={saved?.added ? 'selected' : ''} onClick={() => onSave('added', item.id)}>{saved?.added ? <Check size={17}/> : <Plus size={17}/>}</button></div></div></article>
}
