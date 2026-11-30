/* PCdex: Presenta la imagen del componente con manifiesto verificado, lazy-loading y fallback sin bucles. */
import { useState } from 'react'
import { CircuitBoard } from 'lucide-react'
import { getCatalogImageEntry, type CatalogImageCandidate } from '../../data/catalogImageManifest'
import previousImages from '../../data/catalog-image-fallbacks.json'
import type { Category } from '../../types/hardware'
import { HardwareArt } from './HardwareArt'

export interface ComponentImageSubject {
  id: string
  name: string
  category?: Category
  image?: string | null
}

export type ComponentImageVariant = 'card' | 'detail' | 'thumb'

// Nginx y Vite sirven estos directorios desde public en la misma compilación.
const catalogPhotos = new Set(
  Object.keys(import.meta.glob('/public/assets/images/components/**/*')).map(path => path.slice('/public'.length)),
)
const catalogIllustrations = new Set(
  Object.keys(import.meta.glob('/public/images/catalog/**/*')).map(path => path.slice('/public'.length)),
)

/** Comprueba y prepara una URL de imagen local o remota antes de usarla en la interfaz. */
function normalizeComponentImageUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  try {
    const input = value.trim()
    if (input.startsWith('/') && !input.startsWith('//') && !input.includes('\\')) {
      const pathname = decodeURIComponent(input.split(/[?#]/, 1)[0])
      if (pathname.startsWith('/assets/images/components/') && !catalogPhotos.has(pathname)) return undefined
      if (pathname.startsWith('/images/catalog/') && !catalogIllustrations.has(pathname)) return undefined
      return input
    }
    const url = new URL(input)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return undefined
    return url.href
  } catch {
    return undefined
  }
}

/** Construye la lista ordenada de candidatos visuales evitando rutas ausentes o duplicadas. */
function resolveCatalogImageCandidates(item: ComponentImageSubject): CatalogImageCandidate[] {
  const candidates: CatalogImageCandidate[] = []
  const seen = new Set<string>()
  const push = (raw: unknown, exactModelPhoto: boolean, label: string) => {
    const valid = normalizeComponentImageUrl(raw)
    if (!valid || seen.has(valid)) return
    seen.add(valid)
    candidates.push({ src: valid, exactModelPhoto, label })
  }

  const manifest = getCatalogImageEntry(item.id)
  // La asociación anterior se usa únicamente si coinciden ID y nombre del catálogo.
  const previous = (previousImages as Record<string, { name: string; image: string }>)[item.id]
  if (previous?.name === item.name && previous.image.startsWith('/assets/images/components/')) {
    push(previous.image, true, 'Imagen de referencia')
  }
  if (item.image) {
    const isManifestFallback = manifest ? item.image === manifest.fallbackSrc : false
    const isExactPhoto = manifest ? (manifest.exactModelPhoto || (!isManifestFallback && manifest.kind !== 'category-illustration')) : true
    const validLocalPhoto = typeof item.image === 'string' && item.image.startsWith('/assets/images/components/')
    const exactLabel = validLocalPhoto || isExactPhoto ? 'Fotografía oficial' : 'Ilustración representativa'
    push(
      item.image,
      validLocalPhoto || isExactPhoto,
      manifest ? exactLabel : 'Imagen de referencia',
    )
  }

  if (manifest) {
    push(
      manifest.src,
      manifest.exactModelPhoto,
      manifest.kind === 'official-photo' ? 'Fotografía oficial' : 'Ilustración representativa',
    )
    push(manifest.fallbackSrc, false, 'Ilustración representativa')
  }

  return candidates
}

/** Presenta la fotografía oficial o ilustración representativa del componente, con alternativa segura. */
export function ComponentImage({
  item,
  variant = 'card',
  eager = false,
}: {
  item: ComponentImageSubject
  variant?: ComponentImageVariant
  eager?: boolean
}) {
  const candidates = resolveCatalogImageCandidates(item)
  const [failedSrcs, setFailedSrcs] = useState<string[]>([])
  const active = candidates.find(candidate => !failedSrcs.includes(candidate.src))

  const handleError = (failedUrl: string) => {
    setFailedSrcs(prev => (prev.includes(failedUrl) ? prev : [...prev, failedUrl]))
  }

  if (!active) {
    if (variant === 'thumb') {
      return (
        <span className="component-thumb component-thumb--empty" aria-hidden="true">
          <CircuitBoard size={18} />
        </span>
      )
    }
    const categoryLabel = item.category ?? 'Hardware'
    return (
      <div role="img" aria-label={`Ilustración genérica de ${categoryLabel}; fotografía no disponible`}>
        <HardwareArt category={item.category ?? 'Motherboards'} />
        <p className="component-image-note">Ilustración genérica</p>
      </div>
    )
  }

  const altText = active.exactModelPhoto
    ? item.name
    : `${item.name}${item.category ? ` — ilustración representativa de ${item.category}` : ' — ilustración representativa'}`

  if (variant === 'thumb') {
    return (
      <img
        className="component-thumb"
        src={active.src}
        alt={altText}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => handleError(active.src)}
      />
    )
  }

  return (
    <div className={`component-image-wrap ${variant === 'detail' ? 'component-image-wrap--detail' : ''}`}>
      <img
        className="component-image"
        src={active.src}
        alt={altText}
        loading={eager || variant === 'detail' ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => handleError(active.src)}
      />
      <span className={`component-image-kind ${active.exactModelPhoto ? 'official' : 'illustrative'}`}>
        {active.label}
      </span>
    </div>
  )
}
