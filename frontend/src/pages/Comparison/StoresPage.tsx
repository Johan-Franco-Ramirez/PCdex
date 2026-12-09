/* Consulta enlaces de tiendas y compara especificaciones lado a lado; precios y disponibilidad se verifican en cada sitio. */
import { useState } from 'react'
import { ComponentImage } from '../../components/catalog/ComponentImage'
import { StoreLinks } from '../../components/catalog/StoreLinks'
import { categories } from '../../data/categories'
import { formatComponentPrice, formatCOP } from '../../services/catalog'
import { describeSpecification } from '../../services/specifications'
import type { CatalogComponent } from '../../types/hardware'

export default function ComparisonPage({ items }: { items: CatalogComponent[] }) {
  const [id, setId] = useState('')
  const [compareCategory, setCompareCategory] = useState('')
  const [leftId, setLeftId] = useState('')
  const [rightId, setRightId] = useState('')

  const selected = items.filter(item => id ? item.id === id : (item.links_tiendas?.locales?.length ?? 0) > 0)
  const comparable = compareCategory ? items.filter(item => item.category === compareCategory) : items
  const leftItem = comparable.find(item => item.id === leftId) ?? comparable[0]
  const rightItem = comparable.find(item => item.id === rightId) ?? comparable[1] ?? comparable[0]

  const leftSpecs = new Map(leftItem?.specs ?? [])
  const rightSpecs = new Map(rightItem?.specs ?? [])
  const specKeys = Array.from(new Set([...(leftItem?.specs.map(([key]) => key) ?? []), ...(rightItem?.specs.map(([key]) => key) ?? [])]))
  const priceDiff =
    leftItem && rightItem && leftItem.price !== null && rightItem.price !== null && leftItem.priceKnown !== false && !leftItem.priceMissing && rightItem.priceKnown !== false && !rightItem.priceMissing
      ? Math.abs(leftItem.price - rightItem.price)
      : null

  return <main className="catalog-main">
    <div className="auth-step"><span/> CONSULTA DE TIENDAS Y COMPARACIÓN</div>
    <h1>Compara antes de elegir<span>.</span></h1>
    <p className="muted">Consulta el precio, la disponibilidad y el modelo directamente en cada tienda, o compara especificaciones lado a lado. PCdex no recibe cotizaciones en tiempo real.</p>
    <div className="module-filters"><label>Componente<select value={id} onChange={event => setId(event.target.value)}>
      <option value="">Tiendas recomendadas</option>{items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label></div>
    <section className="panel p-6"><h2>{id ? 'Enlaces disponibles' : 'Tiendas recomendadas'}</h2>
      <p className="muted">Estos enlaces no representan todas las tiendas ni garantizan existencias. PCdex conserva el cálculo económico en el servidor; actualmente la base activa no incluye tabla de ofertas comerciales seleccionables por tienda (`Provider`/`ComponentOffer` fuera de migración sin conciliar).</p>
      {selected.length ? selected.map(item => <div key={item.id} style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #ffffff12' }}>
        <div className="badges" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <span className="chip cyan">{item.badge}</span>
          {item.priceSource && <span className="chip">Fuente: {item.priceSource}</span>}
          {item.priceReferenceDate && <span className="chip">Fecha: {item.priceReferenceDate}</span>}
          {item.referencia_fabricante?.sku && <span className="chip">SKU: {item.referencia_fabricante.sku}</span>}
        </div>
        <h3>{item.name} · {formatComponentPrice(item)}{item.price !== null && item.priceKnown !== false && !item.priceMissing ? ` ${item.currency ?? 'COP'}` : ''}</h3>
        <StoreLinks links={item.links_tiendas} providers={item.proveedores_referencia} sku={item.referencia_fabricante?.sku} priceSummary={{ price: item.price, currency: item.currency, priceKind: item.priceKind, priceSource: item.priceSource, priceReferenceDate: item.priceReferenceDate, brand: item.brand, model: item.model }}/>
      </div>) : <p role="status">No hay enlaces disponibles para esta selección.</p>}
    </section>

    <section className="panel p-6 module-section" aria-label="Comparación técnica de hardware">
      <h2>Comparar hardware lado a lado</h2>
      <p className="muted">Selecciona dos piezas del catálogo para revisar marca, precio de referencia en COP y especificaciones técnicas.</p>
      <div className="module-filters">
        <label>Categoría
          <select value={compareCategory} onChange={event => { setCompareCategory(event.target.value); setLeftId(''); setRightId('') }}>
            <option value="">Todas</option>
            {categories.map(category => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <label>Componente A
          <select aria-label="Componente A" value={leftItem?.id ?? ''} onChange={event => setLeftId(event.target.value)}>
            {comparable.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label>Componente B
          <select aria-label="Componente B" value={rightItem?.id ?? ''} onChange={event => setRightId(event.target.value)}>
            {comparable.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      </div>

      {leftItem && rightItem ? (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #00f2ff30', textAlign: 'left' }}>
                <th style={{ padding: '10px 8px' }}>Característica</th>
                <th style={{ padding: '10px 8px' }}>
                  <div className="compare-item-head">
                    <ComponentImage item={leftItem} variant="thumb" />
                    <span>{leftItem.name}</span>
                  </div>
                </th>
                <th style={{ padding: '10px 8px' }}>
                  <div className="compare-item-head">
                    <ComponentImage item={rightItem} variant="thumb" />
                    <span>{rightItem.name}</span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #ffffff12' }}>
                <td style={{ padding: '10px 8px', color: '#8da4b6' }}>Categoría</td>
                <td style={{ padding: '10px 8px' }}>{leftItem.category}</td>
                <td style={{ padding: '10px 8px' }}>{rightItem.category}</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #ffffff12' }}>
                <td style={{ padding: '10px 8px', color: '#8da4b6' }}>Marca</td>
                <td style={{ padding: '10px 8px' }}>{leftItem.brand}</td>
                <td style={{ padding: '10px 8px' }}>{rightItem.brand}</td>
              </tr>
              <tr style={{ borderBottom: '1px solid #ffffff12' }}>
                <td style={{ padding: '10px 8px', color: '#8da4b6' }}>Precio de referencia</td>
                <td style={{ padding: '10px 8px' }}>{formatComponentPrice(leftItem)}{!leftItem.priceMissing && leftItem.priceKnown !== false ? ' COP' : ''}</td>
                <td style={{ padding: '10px 8px' }}>{formatComponentPrice(rightItem)}{!rightItem.priceMissing && rightItem.priceKnown !== false ? ' COP' : ''}</td>
              </tr>
              {priceDiff !== null && leftItem.id !== rightItem.id && (
                <tr style={{ borderBottom: '1px solid #ffffff12' }}>
                  <td style={{ padding: '10px 8px', color: '#8da4b6' }}>Diferencia estimada</td>
                  <td colSpan={2} style={{ padding: '10px 8px', color: '#00f2ff' }}>{formatCOP(priceDiff)}</td>
                </tr>
              )}
              {specKeys.map(key => {
                const rawLeft = leftSpecs.get(key)
                const rawRight = rightSpecs.get(key)
                const descLeft = rawLeft !== undefined ? describeSpecification(key, rawLeft) : null
                const descRight = rawRight !== undefined ? describeSpecification(key, rawRight) : null
                const label = descLeft?.label ?? descRight?.label ?? key
                return (
                  <tr key={key} style={{ borderBottom: '1px solid #ffffff12' }}>
                    <td style={{ padding: '10px 8px', color: '#8da4b6' }}>{label}</td>
                    <td style={{ padding: '10px 8px' }}>{descLeft?.value ?? 'No especificado'}</td>
                    <td style={{ padding: '10px 8px' }}>{descRight?.value ?? 'No especificado'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p role="status">No hay componentes disponibles para comparar.</p>
      )}
    </section>
  </main>
}
