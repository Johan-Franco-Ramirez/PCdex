/* PCdex: Manifiesto estático verificable que vincula los 75 componentes oficiales con sus recursos visuales. */

export type CatalogCategoryId =
  | 'case'
  | 'cooler'
  | 'cpu'
  | 'gpu'
  | 'motherboard'
  | 'psu'
  | 'ram'
  | 'storage'

export type CatalogImageKind = 'official-photo' | 'category-illustration'

export interface CatalogImageEntry {
  id: string
  category: CatalogCategoryId
  kind: CatalogImageKind
  exactModelPhoto: boolean
  archetype: string
  src: string
  fallbackSrc: string
  transparent: boolean
  source: string
  license: string
}

const ARCHETYPE_BASE = '/images/catalog/illustrations'

const AI_STUDIO_SOURCE = 'Ilustración de estudio generada con IA (Antigravity, sin marcas ni texto)'
const AI_STUDIO_LICENSE = 'Generación propia para PCdex (uso libre en el proyecto, sin marcas comerciales)'

const PCDEX_STUDIO_SOURCE = 'Ilustración técnica de estudio renderizada para PCdex (sin marcas ni texto)'
const PCDEX_STUDIO_LICENSE = 'Activo gráfico propio de PCdex (uso libre en el proyecto, sin marcas comerciales)'

function aiIllustration(
  id: string,
  category: CatalogCategoryId,
  archetype: string,
): CatalogImageEntry {
  const path = `${ARCHETYPE_BASE}/${archetype}.webp`
  return {
    id,
    category,
    kind: 'category-illustration',
    exactModelPhoto: false,
    archetype,
    src: path,
    fallbackSrc: path,
    transparent: true,
    source: AI_STUDIO_SOURCE,
    license: AI_STUDIO_LICENSE,
  }
}

function studioIllustration(
  id: string,
  category: CatalogCategoryId,
  archetype: string,
): CatalogImageEntry {
  const path = `${ARCHETYPE_BASE}/${archetype}.webp`
  return {
    id,
    category,
    kind: 'category-illustration',
    exactModelPhoto: false,
    archetype,
    src: path,
    fallbackSrc: path,
    transparent: true,
    source: PCDEX_STUDIO_SOURCE,
    license: PCDEX_STUDIO_LICENSE,
  }
}

export const CATALOG_IMAGE_MANIFEST: Record<string, CatalogImageEntry> = {
  // ===== CASE (9) =====
  'case-1': studioIllustration('case-1', 'case', 'case-mid-tower'),
  'case-2': studioIllustration('case-2', 'case', 'case-mid-tower'),
  'case-3': studioIllustration('case-3', 'case', 'case-mid-tower'),
  'case-4': studioIllustration('case-4', 'case', 'case-matx-compact'),
  'case-5': studioIllustration('case-5', 'case', 'case-mid-tower'),
  'case-cooler-master-q300l-v3': studioIllustration('case-cooler-master-q300l-v3', 'case', 'case-matx-compact'),
  'case-lian-li-lancool-216': studioIllustration('case-lian-li-lancool-216', 'case', 'case-mid-tower'),
  'case-nzxt-h7-flow': studioIllustration('case-nzxt-h7-flow', 'case', 'case-mid-tower'),
  'ejemplo-case-4000d-airflow': studioIllustration('ejemplo-case-4000d-airflow', 'case', 'case-mid-tower'),

  // ===== COOLER (9) =====
  'cooler-1': studioIllustration('cooler-1', 'cooler', 'cooler-air-single'),
  'cooler-2': studioIllustration('cooler-2', 'cooler', 'cooler-air-dual'),
  'cooler-3': studioIllustration('cooler-3', 'cooler', 'cooler-air-single'),
  'cooler-4': studioIllustration('cooler-4', 'cooler', 'cooler-air-single'),
  'cooler-5': studioIllustration('cooler-5', 'cooler', 'cooler-air-single'),
  'cooler-arctic-liquid-freezer-iii-240': studioIllustration('cooler-arctic-liquid-freezer-iii-240', 'cooler', 'cooler-aio-240'),
  'cooler-arctic-liquid-freezer-iii-pro-240-argb-black': studioIllustration(
    'cooler-arctic-liquid-freezer-iii-pro-240-argb-black',
    'cooler',
    'cooler-aio-240',
  ),
  'cooler-noctua-nh-d15': studioIllustration('cooler-noctua-nh-d15', 'cooler', 'cooler-air-dual'),
  'cooler-thermalright-assassin-spirit-120-v2': studioIllustration(
    'cooler-thermalright-assassin-spirit-120-v2',
    'cooler',
    'cooler-air-single',
  ),

  // ===== CPU (7) =====
  'CPU-0042': aiIllustration('CPU-0042', 'cpu', 'cpu-desktop-am5'),
  'cpu-1': aiIllustration('cpu-1', 'cpu', 'cpu-desktop-am5'),
  'cpu-2': aiIllustration('cpu-2', 'cpu', 'cpu-desktop-am5'),
  'cpu-4': aiIllustration('cpu-4', 'cpu', 'cpu-desktop-lga'),
  'cpu-5': aiIllustration('cpu-5', 'cpu', 'cpu-desktop-am4'),
  'cpu-amd-ryzen-7-9800x3d': aiIllustration('cpu-amd-ryzen-7-9800x3d', 'cpu', 'cpu-desktop-am5'),
  'cpu-intel-core-i5-14600k': aiIllustration('cpu-intel-core-i5-14600k', 'cpu', 'cpu-desktop-lga'),

  // ===== GPU (10) =====
  'GPU-0001': aiIllustration('GPU-0001', 'gpu', 'gpu-triple-fan'),
  'gpu-1': aiIllustration('gpu-1', 'gpu', 'gpu-dual-fan'),
  'gpu-2': aiIllustration('gpu-2', 'gpu', 'gpu-dual-fan'),
  'gpu-3': aiIllustration('gpu-3', 'gpu', 'gpu-dual-fan'),
  'gpu-4': aiIllustration('gpu-4', 'gpu', 'gpu-triple-fan'),
  'gpu-msi-rtx-4060-ventus-2x-black-8g-oc': aiIllustration('gpu-msi-rtx-4060-ventus-2x-black-8g-oc', 'gpu', 'gpu-dual-fan'),
  'gpu-msi-rtx-5070-12g-ventus-2x-oc': aiIllustration('gpu-msi-rtx-5070-12g-ventus-2x-oc', 'gpu', 'gpu-dual-fan'),
  'gpu-msi-rtx-5080-16g-ventus-3x-oc': aiIllustration('gpu-msi-rtx-5080-16g-ventus-3x-oc', 'gpu', 'gpu-triple-fan'),
  'gpu-sapphire-pulse-rx-7600-xt-16gb': aiIllustration('gpu-sapphire-pulse-rx-7600-xt-16gb', 'gpu', 'gpu-dual-fan'),
  'gpu-sapphire-pulse-rx-9070-xt-16gb': aiIllustration('gpu-sapphire-pulse-rx-9070-xt-16gb', 'gpu', 'gpu-triple-fan'),

  // ===== MOTHERBOARD (10) =====
  'mb-asus-prime-b760m-a-d4': aiIllustration('mb-asus-prime-b760m-a-d4', 'motherboard', 'motherboard-matx'),
  'mb-msi-b550m-pro-vdh-wifi': aiIllustration('mb-msi-b550m-pro-vdh-wifi', 'motherboard', 'motherboard-matx'),
  'mb-msi-b650-gaming-plus-wifi': aiIllustration('mb-msi-b650-gaming-plus-wifi', 'motherboard', 'motherboard-atx'),
  'mb-msi-mag-x870-tomahawk-wifi': aiIllustration('mb-msi-mag-x870-tomahawk-wifi', 'motherboard', 'motherboard-atx'),
  'mb-msi-mag-z790-tomahawk-max-wifi': aiIllustration('mb-msi-mag-z790-tomahawk-max-wifi', 'motherboard', 'motherboard-atx'),
  'motherboard-1': {
    id: 'motherboard-1',
    category: 'motherboard',
    kind: 'official-photo',
    exactModelPhoto: true,
    archetype: 'official-msi-pro-b650-p-wifi',
    src: 'https://asset-us-store.msi.com/image/cache/catalog/Pd_page/Motherboard/B650PWIFI/B650PWIFI-1-1024x1024.png',
    fallbackSrc: `${ARCHETYPE_BASE}/motherboard-atx.webp`,
    transparent: true,
    source: 'MSI Store oficial (URL registrada originalmente en MySQL)',
    license: 'URL oficial del fabricante conservada de MySQL (enlace remoto sin redistribución local)',
  },
  'motherboard-2': aiIllustration('motherboard-2', 'motherboard', 'motherboard-atx'),
  'motherboard-3': aiIllustration('motherboard-3', 'motherboard', 'motherboard-matx'),
  'motherboard-4': aiIllustration('motherboard-4', 'motherboard', 'motherboard-matx'),
  'motherboard-5': aiIllustration('motherboard-5', 'motherboard', 'motherboard-atx'),

  // ===== PSU (8) =====
  'psu-1': studioIllustration('psu-1', 'psu', 'psu-standard-bronze'),
  'psu-2': aiIllustration('psu-2', 'psu', 'psu-modular-gold'),
  'psu-3': aiIllustration('psu-3', 'psu', 'psu-modular-gold'),
  'psu-4': aiIllustration('psu-4', 'psu', 'psu-modular-gold'),
  'psu-5': aiIllustration('psu-5', 'psu', 'psu-modular-gold'),
  'psu-corsair-cx650': studioIllustration('psu-corsair-cx650', 'psu', 'psu-standard-bronze'),
  'psu-corsair-rm1000e': aiIllustration('psu-corsair-rm1000e', 'psu', 'psu-modular-gold'),
  'psu-msi-mag-a650bn-pcie5-iii': studioIllustration('psu-msi-mag-a650bn-pcie5-iii', 'psu', 'psu-standard-bronze'),

  // ===== RAM (11) =====
  'ejemplo-ram-kf432c16bbk2-16': aiIllustration('ejemplo-ram-kf432c16bbk2-16', 'ram', 'ram-ddr4-kit'),
  'ram-1': aiIllustration('ram-1', 'ram', 'ram-ddr5-kit'),
  'ram-2': aiIllustration('ram-2', 'ram', 'ram-ddr5-kit'),
  'ram-3': aiIllustration('ram-3', 'ram', 'ram-ddr5-kit'),
  'ram-4': aiIllustration('ram-4', 'ram', 'ram-ddr4-kit'),
  'ram-5': aiIllustration('ram-5', 'ram', 'ram-ddr4-kit'),
  'ram-corsair-vengeance-32gb-ddr5-6000-cl30': aiIllustration(
    'ram-corsair-vengeance-32gb-ddr5-6000-cl30',
    'ram',
    'ram-ddr5-kit',
  ),
  'ram-corsair-vengeance-64gb-ddr5-6000-cl40': aiIllustration(
    'ram-corsair-vengeance-64gb-ddr5-6000-cl40',
    'ram',
    'ram-ddr5-kit',
  ),
  'ram-corsair-vengeance-lpx-16gb-ddr4-3200': aiIllustration(
    'ram-corsair-vengeance-lpx-16gb-ddr4-3200',
    'ram',
    'ram-ddr4-kit',
  ),
  'ram-gskill-ripjaws-v-32gb-ddr4-3200': aiIllustration(
    'ram-gskill-ripjaws-v-32gb-ddr4-3200',
    'ram',
    'ram-ddr4-kit',
  ),
  'ram-kingston-fury-beast-32gb-ddr5-6000-cl30': aiIllustration(
    'ram-kingston-fury-beast-32gb-ddr5-6000-cl30',
    'ram',
    'ram-ddr5-kit',
  ),

  // ===== STORAGE (11) =====
  'ejemplo-ssd-snv2s-1000g': aiIllustration('ejemplo-ssd-snv2s-1000g', 'storage', 'storage-nvme-m2'),
  'storage-1': aiIllustration('storage-1', 'storage', 'storage-nvme-m2'),
  'storage-2': aiIllustration('storage-2', 'storage', 'storage-nvme-m2'),
  'storage-3': aiIllustration('storage-3', 'storage', 'storage-nvme-m2'),
  'storage-4': aiIllustration('storage-4', 'storage', 'storage-sata-ssd'),
  'storage-5': aiIllustration('storage-5', 'storage', 'storage-hdd-sata'),
  'storage-crucial-p3-plus-1tb': aiIllustration('storage-crucial-p3-plus-1tb', 'storage', 'storage-nvme-m2'),
  'storage-crucial-t705-2tb': aiIllustration('storage-crucial-t705-2tb', 'storage', 'storage-nvme-m2'),
  'storage-kingston-nv3-1tb': aiIllustration('storage-kingston-nv3-1tb', 'storage', 'storage-nvme-m2'),
  'storage-samsung-990-pro-2tb': aiIllustration('storage-samsung-990-pro-2tb', 'storage', 'storage-nvme-m2'),
  'storage-wd-black-sn770-1tb': aiIllustration('storage-wd-black-sn770-1tb', 'storage', 'storage-nvme-m2'),
}

export function getCatalogImageEntry(id: string): CatalogImageEntry | undefined {
  return Object.prototype.hasOwnProperty.call(CATALOG_IMAGE_MANIFEST, id)
    ? CATALOG_IMAGE_MANIFEST[id]
    : undefined
}

export interface CatalogImageCandidate {
  src: string
  exactModelPhoto: boolean
  label: string
}
