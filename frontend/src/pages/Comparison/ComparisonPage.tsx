/* Consulta enlaces de tiendas; los precios y la disponibilidad se verifican en cada sitio. */
import { useState } from 'react'
import { StoreLinks } from '../../components/catalog/StoreLinks'
import type { CatalogComponent } from '../../types/hardware'

export default function ComparisonPage({ items }: { items: CatalogComponent[] }) {
  const [id, setId] = useState('')
  const selected = items.filter(item => id ? item.id === id : (item.links_tiendas?.locales?.length ?? 0) > 0)
  return <main className="catalog-main">
    <div className="auth-step"><span/> CONSULTA DE TIENDAS</div>
    <h1>Compara antes de elegir<span>.</span></h1>
    <p className="muted">Consulta el precio, la disponibilidad y el modelo directamente en cada tienda. PCdex no recibe cotizaciones en tiempo real.</p>
    <div className="module-filters"><label>Componente<select value={id} onChange={event => setId(event.target.value)}>
      <option value="">Tiendas recomendadas</option>{items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label></div>
    <section className="panel p-6"><h2>{id ? 'Enlaces disponibles' : 'Tiendas recomendadas'}</h2>
      <p className="muted">Estos enlaces no representan todas las tiendas ni garantizan existencias.</p>
      {selected.length ? selected.map(item => <div key={item.id}><h3>{item.name}</h3><StoreLinks links={item.links_tiendas}/></div>) : <p role="status">No hay enlaces disponibles para esta selección.</p>}
    </section>
  </main>
}
