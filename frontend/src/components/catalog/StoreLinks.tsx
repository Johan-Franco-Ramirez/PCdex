/* PCdex: Muestra enlaces externos de tiendas distinguiendo tipo de enlace, verificación comercial y procedencia del precio. */
import { ArrowUpRight, Clock, ShieldAlert } from 'lucide-react'
import { formatCOP } from '../../services/catalog'
import type { ProviderReferenceLink, StoreLinks as StoreLinksData } from '../../types/hardware'

/** Valida una dirección externa antes de mostrarla como enlace de tienda. */
function externalUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  try {
    const url = new URL(value.trim())
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return undefined
    return url.href
  } catch {
    return undefined
  }
}

export interface ProviderPriceSummary {
  price: number | null
  currency?: 'COP'
  priceKind?: 'DEMO' | 'ESTIMATED'
  priceSource?: string | null
  priceReferenceDate?: string | null
  brand?: string
  model?: string
}

type StoreEntry = {
  label: string
  url: string
  kind: 'PRODUCTO_DIRECTO' | 'BUSQUEDA'
  note: string
  observedPrice: number | null
  currency: 'COP'
  availability: string
  verificationLabel: string
  priceTypeLabel: string
  sourceLabel: string | null
  dateLabel: string | null
  commercialTerms: string
}

function priceKindText(
  observedPrice: number | null,
  summaryKind?: 'DEMO' | 'ESTIMATED',
  summaryPrice?: number | null,
  explicitCatalogKind?: ProviderReferenceLink['tipoPrecioCatalogo'],
): string {
  if (observedPrice !== null) return 'Precio consultado en fuente'
  const effectiveKind = explicitCatalogKind ?? (summaryPrice === null || summaryPrice === undefined ? 'NO_DISPONIBLE' : summaryKind)
  if (effectiveKind === 'DEMO') return 'Precio demostrativo (referencia)'
  if (effectiveKind === 'ESTIMATED') return 'Precio estimado de referencia'
  if (effectiveKind === 'CONSULTED') return 'Precio consultado (histórico)'
  return 'Precio no disponible'
}

/** Renderiza tarjetas de consulta en proveedores distinguiendo enlace directo, búsqueda y procedencia del precio. */
export function StoreLinks({
  links,
  providers,
  sku,
  priceSummary,
}: {
  links?: StoreLinksData | null
  providers?: ProviderReferenceLink[] | null
  sku?: string | null
  priceSummary?: ProviderPriceSummary
}) {
  const fromProviders: StoreEntry[] = (providers ?? [])
    .map(entry => {
      const url = externalUrl(entry.url)
      if (!url) return null
      const verified = entry.precioObservado !== null && entry.estadoVerificacion === 'VERIFICADO'
      return {
        label: entry.proveedor,
        url,
        kind: entry.tipoEnlace,
        note: entry.nota,
        observedPrice: entry.precioObservado,
        currency: entry.moneda ?? 'COP',
        availability:
          entry.disponibilidad === 'EN_STOCK'
            ? 'En stock informado'
            : entry.disponibilidad === 'AGOTADO'
              ? 'Agotado informado'
              : 'Disponibilidad desconocida',
        verificationLabel: verified
          ? 'Referencia verificada con fecha'
          : entry.estadoVerificacion === 'HISTORICO'
            ? 'Referencia histórica (confirmar vigencia)'
            : 'Pendiente de verificación en tienda',
        priceTypeLabel: priceKindText(
          entry.precioObservado,
          priceSummary?.priceKind,
          priceSummary?.price,
          entry.tipoPrecioCatalogo,
        ),
        sourceLabel: entry.fuentePrecioCatalogo ?? priceSummary?.priceSource ?? null,
        dateLabel: entry.fechaReferenciaCatalogo ?? priceSummary?.priceReferenceDate ?? null,
        commercialTerms: entry.condicionesComerciales ?? 'Impuestos, envío y existencias se verifican directamente en el comercio.',
      }
    })
    .filter((entry): entry is StoreEntry => Boolean(entry))

  const fromLinks: StoreEntry[] = [
    ...(links?.locales ?? []).map(link => ({
      label: link.store,
      url: externalUrl(link.url) ?? '',
      kind: 'PRODUCTO_DIRECTO' as const,
      note: 'Enlace directo al modelo en tienda; verifica precio y disponibilidad en el sitio.',
      observedPrice: null,
      currency: priceSummary?.currency ?? ('COP' as const),
      availability: 'Disponibilidad desconocida',
      verificationLabel: 'Pendiente de verificación en tienda',
      priceTypeLabel: priceKindText(null, priceSummary?.priceKind, priceSummary?.price),
      sourceLabel: priceSummary?.priceSource ?? null,
      dateLabel: priceSummary?.priceReferenceDate ?? null,
      commercialTerms: 'Impuestos, envío y existencias se verifican directamente en el comercio.',
    })),
    {
      label: 'Amazon',
      url: externalUrl(links?.amazon) ?? '',
      kind: 'BUSQUEDA' as const,
      note: 'Enlace de búsqueda; confirma modelo exacto, SKU, precio y disponibilidad.',
      observedPrice: null,
      currency: priceSummary?.currency ?? ('COP' as const),
      availability: 'Disponibilidad desconocida',
      verificationLabel: 'Pendiente de verificación en tienda',
      priceTypeLabel: priceKindText(null, priceSummary?.priceKind, priceSummary?.price),
      sourceLabel: priceSummary?.priceSource ?? null,
      dateLabel: priceSummary?.priceReferenceDate ?? null,
      commercialTerms: 'Impuestos, envío e importación se verifican directamente en Amazon.',
    },
    {
      label: 'Mercado Libre',
      url: externalUrl(links?.mercadolibre) ?? '',
      kind: 'BUSQUEDA' as const,
      note: 'Enlace de búsqueda; confirma modelo exacto, SKU, precio y disponibilidad.',
      observedPrice: null,
      currency: priceSummary?.currency ?? ('COP' as const),
      availability: 'Disponibilidad desconocida',
      verificationLabel: 'Pendiente de verificación en tienda',
      priceTypeLabel: priceKindText(null, priceSummary?.priceKind, priceSummary?.price),
      sourceLabel: priceSummary?.priceSource ?? null,
      dateLabel: priceSummary?.priceReferenceDate ?? null,
      commercialTerms: 'Impuestos, envío y vendedor se verifican directamente en Mercado Libre.',
    },
  ].filter(store => Boolean(store.url))

  const stores = fromProviders.length ? fromProviders : fromLinks

  if (!stores.length) return null

  return (
    <section className="mt-6" aria-label="Enlaces a tiendas">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-200">Consultar en tiendas y proveedores</h2>
        {sku && <span className="chip">SKU / Ref.: {sku}</span>}
      </div>
      {(priceSummary?.brand || priceSummary?.model) && (
        <p className="mb-3 text-xs text-slate-300">
          Coincidencia de catálogo:{' '}
          <strong>{[priceSummary.brand, priceSummary.model].filter(Boolean).join(' · ')}</strong>
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {stores.map(store => {
          const displayedPrice = store.observedPrice ?? priceSummary?.price ?? null
          return (
            <article
              key={`${store.label}-${store.kind}`}
              className="flex flex-col justify-between gap-3 rounded-lg border border-cyan-400/35 bg-slate-900/90 p-4 text-left"
            >
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm font-semibold text-slate-100">{store.label}</strong>
                  <span className={store.kind === 'PRODUCTO_DIRECTO' ? 'chip cyan' : 'chip'}>
                    {store.kind === 'PRODUCTO_DIRECTO' ? 'Enlace directo al producto' : 'Enlace de búsqueda'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="chip amber">
                    <ShieldAlert size={11} style={{ marginRight: 4 }} aria-hidden="true" />
                    {store.verificationLabel}
                  </span>
                  <span className="chip">{store.availability}</span>
                </div>
                <div className="rounded border border-white/10 bg-slate-950/70 p-2.5 text-xs">
                  <div className="font-mono text-sm font-semibold text-cyan-200">
                    {displayedPrice !== null ? `${formatCOP(displayedPrice)} ${store.currency}` : 'Precio no disponible'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-300">{store.priceTypeLabel}</div>
                  {(store.sourceLabel || store.dateLabel) && (
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <Clock size={11} aria-hidden="true" />
                      <span>
                        {store.sourceLabel ? `Fuente: ${store.sourceLabel}` : 'Sin fuente comercial externa'}
                        {store.dateLabel ? ` · Referencia: ${store.dateLabel}` : ''}
                      </span>
                    </div>
                  )}
                </div>
                <p className="m-0 text-[11px] leading-relaxed text-slate-400">{store.commercialTerms}</p>
              </div>
              <a
                href={store.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-cyan-400/45 bg-cyan-950/50 px-3.5 py-2.5 text-sm font-semibold text-cyan-200 hover:border-cyan-300 hover:bg-cyan-900/60"
              >
                <span>Ver en {store.label}</span>
                <ArrowUpRight size={16} aria-hidden="true" />
                <span className="sr-only"> ({store.note} — se abre en una nueva pestaña)</span>
              </a>
            </article>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Los enlaces de búsqueda no constituyen cotizaciones verificadas y los precios DEMO son únicamente referenciales. Verifica modelo, P/N o SKU, impuestos, envío y existencias directamente en cada tienda.
      </p>
    </section>
  )
}
