# Finalización visual del catálogo de PCdex (`75` componentes)

> **Fecha:** 29 de noviembre de 2026  
> **Rama:** `main`  
> **Entorno verificado:** Despliegue Docker en `http://localhost:8081` y suites aisladas MySQL + Chrome + Ollama

---

## 1. Estado anterior

La auditoría inicial de solo lectura sobre la API activa (`GET /api/components?limit=100`), MySQL oficial (`pcdex-mysql-pcdex-db-1`), Prisma (`backend/prisma/schema.prisma`), el frontend y el historial de Git arrojó:

- **Total de componentes activos en MySQL (`Component`):** **`75`** distribuidos en **8 categorías** (`case`: 9, `cooler`: 9, `cpu`: 7, `gpu`: 10, `motherboard`: 10, `psu`: 8, `ram`: 11, `storage`: 11). La tabla legacy `Componente` no existe en la base oficial.
- **Estado previo del campo `image` en MySQL:**
  - **`1` fotografía oficial válida (`motherboard-1` — MSI PRO B650-P WIFI):** `https://asset-us-store.msi.com/image/cache/catalog/Pd_page/Motherboard/B650PWIFI/B650PWIFI-1-1024x1024.png` (HTTP 200, PNG `1024×1024`, canal alfa real del `54.06 %` con las 4 esquinas en `[0, 0, 0, 0]`).
  - **`31` rutas locales huérfanas:** apuntaban a `/assets/images/components/<id>.webp`, archivos inexistentes en `frontend/public/` y ausentes en todo el historial Git; `ComponentImage.tsx` ya evitaba peticiones 404 mediante `import.meta.glob('/public/assets/images/components/**/*')` y caía a `<HardwareArt />` (`Ilustración genérica`).
  - **`43` registros con `image: null`:** también mostraban únicamente `<HardwareArt />` (`Ilustración genérica`).

---

## 2. Resumen e inventario verificable de los `75` componentes (manifiesto)

**Decisión arquitectónica sin tocar MySQL:** Toda la resolución visual se integró en un manifiesto estático tipado en frontend (`frontend/src/data/catalogImageManifest.ts`) acompañado de **19 activos WebP transparentes (`600×600`)** alojados en `frontend/public/images/catalog/illustrations/`. No se ejecutaron migraciones, alteraciones de esquema ni escrituras sobre `pcdex-mysql_pcdex-mysql-data`.

**Conteo veraz de recursos visuales finales (`75` de `75` resueltos):**
- **Fotografías exactas verificadas (`official-photo`):** **`1`** (`motherboard-1`, URL oficial MSI conservada + respaldo local `/images/catalog/illustrations/motherboard-atx.webp`).
- **Ilustraciones representativas generadas con IA sin marcas (`ai-image-generator`, 13 WebP):** **`53`** componentes.
- **Ilustraciones técnicas de estudio renderizadas en 3/4 para PCdex (`pcdex-studio-vector-render`, 6 WebP):** **`21`** componentes (usadas para los 6 arquetipos restantes después de que el servicio `image-generator` alcanzara su límite de cuota HTTP 429 `RESOURCE_EXHAUSTED`).
- **Imágenes rotas o vacías:** **`0`**.

> **Transparencia:** Ninguna ilustración generada se presenta ni etiqueta como fotografía oficial del fabricante. Cada tarjeta y ficha muestra explícitamente **«Fotografía oficial»** únicamente para `motherboard-1` y **«Ilustración representativa»** para los otros 74 componentes.

### Manifiesto completo de los `75` componentes

| ID | Categoría | Fabricante | Nombre en MySQL | `image` en MySQL (intacto) | Ruta / recurso final en frontend | Clasificación y procedencia |
|---|---|---|---|---|---|---|
| `case-1` | `case` | Corsair | Corsair 4000D Airflow | `NULL` | `/images/catalog/illustrations/case-mid-tower.webp` | Ilustración representativa (Estudio PCdex 3/4 ATX Mid-Tower) |
| `case-2` | `case` | NZXT | NZXT H5 Flow | `NULL` | `/images/catalog/illustrations/case-mid-tower.webp` | Ilustración representativa (Estudio PCdex 3/4 ATX Mid-Tower) |
| `case-3` | `case` | Fractal | Fractal Pop Air | `NULL` | `/images/catalog/illustrations/case-mid-tower.webp` | Ilustración representativa (Estudio PCdex 3/4 ATX Mid-Tower) |
| `case-4` | `case` | Cooler | Cooler Master MasterBox Q300L | `NULL` | `/images/catalog/illustrations/case-matx-compact.webp` | Ilustración representativa (Estudio PCdex 3/4 Micro-ATX) |
| `case-5` | `case` | Corsair | Corsair 5000D Airflow | `NULL` | `/images/catalog/illustrations/case-mid-tower.webp` | Ilustración representativa (Estudio PCdex 3/4 ATX Mid-Tower) |
| `case-cooler-master-q300l-v3` | `case` | Cooler Master | Cooler Master Q300L V3 | `/assets/images/components/case-cooler-master-q300l-v3.webp` | `/images/catalog/illustrations/case-matx-compact.webp` | Ilustración representativa (Estudio PCdex 3/4 Micro-ATX) |
| `case-lian-li-lancool-216` | `case` | Lian Li | Lian Li LANCOOL 216 | `/assets/images/components/case-lian-li-lancool-216.webp` | `/images/catalog/illustrations/case-mid-tower.webp` | Ilustración representativa (Estudio PCdex 3/4 ATX Mid-Tower) |
| `case-nzxt-h7-flow` | `case` | NZXT | NZXT H7 Flow | `/assets/images/components/case-nzxt-h7-flow.webp` | `/images/catalog/illustrations/case-mid-tower.webp` | Ilustración representativa (Estudio PCdex 3/4 ATX Mid-Tower) |
| `ejemplo-case-4000d-airflow` | `case` | CORSAIR | CORSAIR 4000D AIRFLOW negro | `NULL` | `/images/catalog/illustrations/case-mid-tower.webp` | Ilustración representativa (Estudio PCdex 3/4 ATX Mid-Tower) |
| `cooler-1` | `cooler` | DeepCool | DeepCool AK400 | `NULL` | `/images/catalog/illustrations/cooler-air-single.webp` | Ilustración representativa (Estudio PCdex 3/4 Torre aire simple) |
| `cooler-2` | `cooler` | Thermalright | Thermalright Peerless Assassin 120 SE | `NULL` | `/images/catalog/illustrations/cooler-air-dual.webp` | Ilustración representativa (Estudio PCdex 3/4 Doble torre aire) |
| `cooler-3` | `cooler` | Noctua | Noctua NH-U12S | `NULL` | `/images/catalog/illustrations/cooler-air-single.webp` | Ilustración representativa (Estudio PCdex 3/4 Torre aire simple) |
| `cooler-4` | `cooler` | be | be quiet! Pure Rock 2 | `NULL` | `/images/catalog/illustrations/cooler-air-single.webp` | Ilustración representativa (Estudio PCdex 3/4 Torre aire simple) |
| `cooler-5` | `cooler` | Cooler | Cooler Master Hyper 212 Black | `NULL` | `/images/catalog/illustrations/cooler-air-single.webp` | Ilustración representativa (Estudio PCdex 3/4 Torre aire simple) |
| `cooler-arctic-liquid-freezer-iii-240` | `cooler` | ARCTIC | ARCTIC Liquid Freezer III 240 | `/assets/images/components/cooler-arctic-liquid-freezer-iii-240.webp` | `/images/catalog/illustrations/cooler-aio-240.webp` | Ilustración representativa (Estudio PCdex 3/4 Líquida AIO 240) |
| `cooler-arctic-liquid-freezer-iii-pro-240-argb-black` | `cooler` | ARCTIC | ARCTIC Liquid Freezer III Pro 240 A-RGB Black | `NULL` | `/images/catalog/illustrations/cooler-aio-240.webp` | Ilustración representativa (Estudio PCdex 3/4 Líquida AIO 240) |
| `cooler-noctua-nh-d15` | `cooler` | Noctua | Noctua NH-D15 | `/assets/images/components/cooler-noctua-nh-d15.webp` | `/images/catalog/illustrations/cooler-air-dual.webp` | Ilustración representativa (Estudio PCdex 3/4 Doble torre aire) |
| `cooler-thermalright-assassin-spirit-120-v2` | `cooler` | Thermalright | Thermalright Assassin Spirit 120 V2 | `/assets/images/components/cooler-thermalright-assassin-spirit-120-v2.webp` | `/images/catalog/illustrations/cooler-air-single.webp` | Ilustración representativa (Estudio PCdex 3/4 Torre aire simple) |
| `CPU-0042` | `cpu` | AMD | AMD Ryzen 7 7800X3D | `NULL` | `/images/catalog/illustrations/cpu-desktop-am5.webp` | Ilustración representativa (IA Estudio AM5 sin marcas) |
| `cpu-1` | `cpu` | AMD | AMD Ryzen 5 7600 | `NULL` | `/images/catalog/illustrations/cpu-desktop-am5.webp` | Ilustración representativa (IA Estudio AM5 sin marcas) |
| `cpu-2` | `cpu` | AMD | AMD Ryzen 7 7700 | `NULL` | `/images/catalog/illustrations/cpu-desktop-am5.webp` | Ilustración representativa (IA Estudio AM5 sin marcas) |
| `cpu-4` | `cpu` | Intel | Intel Core i5-12400F | `NULL` | `/images/catalog/illustrations/cpu-desktop-lga.webp` | Ilustración representativa (IA Estudio LGA sin marcas) |
| `cpu-5` | `cpu` | AMD | AMD Ryzen 5 5600 | `NULL` | `/images/catalog/illustrations/cpu-desktop-am4.webp` | Ilustración representativa (IA Estudio AM4 sin marcas) |
| `cpu-amd-ryzen-7-9800x3d` | `cpu` | AMD | AMD Ryzen 7 9800X3D | `/assets/images/components/cpu-amd-ryzen-7-9800x3d.webp` | `/images/catalog/illustrations/cpu-desktop-am5.webp` | Ilustración representativa (IA Estudio AM5 sin marcas) |
| `cpu-intel-core-i5-14600k` | `cpu` | Intel | Intel Core i5-14600K | `/assets/images/components/cpu-intel-core-i5-14600k.webp` | `/images/catalog/illustrations/cpu-desktop-lga.webp` | Ilustración representativa (IA Estudio LGA sin marcas) |
| `GPU-0001` | `gpu` | NVIDIA | NVIDIA GeForce RTX 4080 SUPER | `NULL` | `/images/catalog/illustrations/gpu-triple-fan.webp` | Ilustración representativa (IA Estudio GPU triple ventilador) |
| `gpu-1` | `gpu` | NVIDIA | NVIDIA GeForce RTX 4060 | `NULL` | `/images/catalog/illustrations/gpu-dual-fan.webp` | Ilustración representativa (IA Estudio GPU doble ventilador) |
| `gpu-2` | `gpu` | AMD | AMD Radeon RX 7600 | `NULL` | `/images/catalog/illustrations/gpu-dual-fan.webp` | Ilustración representativa (IA Estudio GPU doble ventilador) |
| `gpu-3` | `gpu` | NVIDIA | NVIDIA GeForce RTX 4070 | `NULL` | `/images/catalog/illustrations/gpu-dual-fan.webp` | Ilustración representativa (IA Estudio GPU doble ventilador) |
| `gpu-4` | `gpu` | AMD | AMD Radeon RX 7800 XT | `NULL` | `/images/catalog/illustrations/gpu-triple-fan.webp` | Ilustración representativa (IA Estudio GPU triple ventilador) |
| `gpu-msi-rtx-4060-ventus-2x-black-8g-oc` | `gpu` | MSI | MSI GeForce RTX 4060 VENTUS 2X BLACK 8G OC | `/assets/images/components/gpu-msi-rtx-4060-ventus-2x-black-8g-oc.webp` | `/images/catalog/illustrations/gpu-dual-fan.webp` | Ilustración representativa (IA Estudio GPU doble ventilador) |
| `gpu-msi-rtx-5070-12g-ventus-2x-oc` | `gpu` | MSI | MSI GeForce RTX 5070 12G VENTUS 2X OC | `/assets/images/components/gpu-msi-rtx-5070-12g-ventus-2x-oc.webp` | `/images/catalog/illustrations/gpu-dual-fan.webp` | Ilustración representativa (IA Estudio GPU doble ventilador) |
| `gpu-msi-rtx-5080-16g-ventus-3x-oc` | `gpu` | MSI | MSI GeForce RTX 5080 16G VENTUS 3X OC | `/assets/images/components/gpu-msi-rtx-5080-16g-ventus-3x-oc.webp` | `/images/catalog/illustrations/gpu-triple-fan.webp` | Ilustración representativa (IA Estudio GPU triple ventilador) |
| `gpu-sapphire-pulse-rx-7600-xt-16gb` | `gpu` | Sapphire | Sapphire PULSE AMD Radeon RX 7600 XT 16GB | `/assets/images/components/gpu-sapphire-pulse-rx-7600-xt-16gb.webp` | `/images/catalog/illustrations/gpu-dual-fan.webp` | Ilustración representativa (IA Estudio GPU doble ventilador) |
| `gpu-sapphire-pulse-rx-9070-xt-16gb` | `gpu` | Sapphire | Sapphire PULSE AMD Radeon RX 9070 XT 16GB | `/assets/images/components/gpu-sapphire-pulse-rx-9070-xt-16gb.webp` | `/images/catalog/illustrations/gpu-triple-fan.webp` | Ilustración representativa (IA Estudio GPU triple ventilador) |
| `mb-asus-prime-b760m-a-d4` | `motherboard` | ASUS | ASUS PRIME B760M-A D4 | `/assets/images/components/mb-asus-prime-b760m-a-d4.webp` | `/images/catalog/illustrations/motherboard-matx.webp` | Ilustración representativa (IA Estudio placa Micro-ATX) |
| `mb-msi-b550m-pro-vdh-wifi` | `motherboard` | MSI | MSI B550M PRO-VDH WIFI | `/assets/images/components/mb-msi-b550m-pro-vdh-wifi.webp` | `/images/catalog/illustrations/motherboard-matx.webp` | Ilustración representativa (IA Estudio placa Micro-ATX) |
| `mb-msi-b650-gaming-plus-wifi` | `motherboard` | MSI | MSI B650 GAMING PLUS WIFI | `/assets/images/components/mb-msi-b650-gaming-plus-wifi.webp` | `/images/catalog/illustrations/motherboard-atx.webp` | Ilustración representativa (IA Estudio placa ATX) |
| `mb-msi-mag-x870-tomahawk-wifi` | `motherboard` | MSI | MSI MAG X870 TOMAHAWK WIFI | `/assets/images/components/mb-msi-mag-x870-tomahawk-wifi.webp` | `/images/catalog/illustrations/motherboard-atx.webp` | Ilustración representativa (IA Estudio placa ATX) |
| `mb-msi-mag-z790-tomahawk-max-wifi` | `motherboard` | MSI | MSI MAG Z790 TOMAHAWK MAX WIFI | `/assets/images/components/mb-msi-mag-z790-tomahawk-max-wifi.webp` | `/images/catalog/illustrations/motherboard-atx.webp` | Ilustración representativa (IA Estudio placa ATX) |
| `motherboard-1` | `motherboard` | MSI | MSI PRO B650-P WIFI | `https://asset-us-store.msi.com/.../B650PWIFI-1-1024x1024.png` | URL oficial MSI (+ fallback `motherboard-atx.webp`) | **Fotografía exacta verificada** (MSI Store oficial, conservada de MySQL) |
| `motherboard-2` | `motherboard` | ASUS | ASUS TUF GAMING B650-PLUS | `NULL` | `/images/catalog/illustrations/motherboard-atx.webp` | Ilustración representativa (IA Estudio placa ATX) |
| `motherboard-3` | `motherboard` | Gigabyte | Gigabyte B650M DS3H | `NULL` | `/images/catalog/illustrations/motherboard-matx.webp` | Ilustración representativa (IA Estudio placa Micro-ATX) |
| `motherboard-4` | `motherboard` | MSI | MSI PRO B660M-A DDR4 | `NULL` | `/images/catalog/illustrations/motherboard-matx.webp` | Ilustración representativa (IA Estudio placa Micro-ATX) |
| `motherboard-5` | `motherboard` | MSI | MSI B550-A PRO | `NULL` | `/images/catalog/illustrations/motherboard-atx.webp` | Ilustración representativa (IA Estudio placa ATX) |
| `psu-1` | `psu` | Corsair | Corsair CX550 | `NULL` | `/images/catalog/illustrations/psu-standard-bronze.webp` | Ilustración representativa (Estudio PCdex 3/4 PSU estándar) |
| `psu-2` | `psu` | Corsair | Corsair RM650 | `NULL` | `/images/catalog/illustrations/psu-modular-gold.webp` | Ilustración representativa (IA Estudio PSU modular Gold) |
| `psu-3` | `psu` | Corsair | Corsair RM750e | `NULL` | `/images/catalog/illustrations/psu-modular-gold.webp` | Ilustración representativa (IA Estudio PSU modular Gold) |
| `psu-4` | `psu` | Corsair | Corsair RM850e | `NULL` | `/images/catalog/illustrations/psu-modular-gold.webp` | Ilustración representativa (IA Estudio PSU modular Gold) |
| `psu-5` | `psu` | Seasonic | Seasonic Focus GX-1000 | `NULL` | `/images/catalog/illustrations/psu-modular-gold.webp` | Ilustración representativa (IA Estudio PSU modular Gold) |
| `psu-corsair-cx650` | `psu` | Corsair | Corsair CX650 | `/assets/images/components/psu-corsair-cx650.webp` | `/images/catalog/illustrations/psu-standard-bronze.webp` | Ilustración representativa (Estudio PCdex 3/4 PSU estándar) |
| `psu-corsair-rm1000e` | `psu` | Corsair | Corsair RM1000e | `/assets/images/components/psu-corsair-rm1000e.webp` | `/images/catalog/illustrations/psu-modular-gold.webp` | Ilustración representativa (IA Estudio PSU modular Gold) |
| `psu-msi-mag-a650bn-pcie5-iii` | `psu` | MSI | MSI MAG A650BN PCIE5 III | `/assets/images/components/psu-msi-mag-a650bn-pcie5-iii.webp` | `/images/catalog/illustrations/psu-standard-bronze.webp` | Ilustración representativa (Estudio PCdex 3/4 PSU estándar) |
| `ejemplo-ram-kf432c16bbk2-16` | `ram` | Kingston | Kingston FURY Beast DDR4 16 GB kit | `NULL` | `/images/catalog/illustrations/ram-ddr4-kit.webp` | Ilustración representativa (IA Estudio kit DDR4) |
| `ram-1` | `ram` | Kingston | Kingston FURY Beast DDR5 16 GB | `NULL` | `/images/catalog/illustrations/ram-ddr5-kit.webp` | Ilustración representativa (IA Estudio kit DDR5) |
| `ram-2` | `ram` | Corsair | Corsair Vengeance DDR5 32 GB | `NULL` | `/images/catalog/illustrations/ram-ddr5-kit.webp` | Ilustración representativa (IA Estudio kit DDR5) |
| `ram-3` | `ram` | G.Skill | G.Skill Flare X5 DDR5 32 GB | `NULL` | `/images/catalog/illustrations/ram-ddr5-kit.webp` | Ilustración representativa (IA Estudio kit DDR5) |
| `ram-4` | `ram` | Kingston | Kingston FURY Beast DDR4 16 GB | `NULL` | `/images/catalog/illustrations/ram-ddr4-kit.webp` | Ilustración representativa (IA Estudio kit DDR4) |
| `ram-5` | `ram` | Corsair | Corsair Vengeance LPX DDR4 32 GB | `NULL` | `/images/catalog/illustrations/ram-ddr4-kit.webp` | Ilustración representativa (IA Estudio kit DDR4) |
| `ram-corsair-vengeance-32gb-ddr5-6000-cl30` | `ram` | Corsair | Corsair Vengeance 32GB (2x16GB) DDR5-6000 CL30 | `/assets/images/components/ram-corsair-vengeance-32gb-ddr5-6000-cl30.webp` | `/images/catalog/illustrations/ram-ddr5-kit.webp` | Ilustración representativa (IA Estudio kit DDR5) |
| `ram-corsair-vengeance-64gb-ddr5-6000-cl40` | `ram` | Corsair | Corsair Vengeance 64GB (2x32GB) DDR5-6000 CL40 | `/assets/images/components/ram-corsair-vengeance-64gb-ddr5-6000-cl40.webp` | `/images/catalog/illustrations/ram-ddr5-kit.webp` | Ilustración representativa (IA Estudio kit DDR5) |
| `ram-corsair-vengeance-lpx-16gb-ddr4-3200` | `ram` | Corsair | Corsair Vengeance LPX 16GB (2x8GB) DDR4-3200 CL16 | `/assets/images/components/ram-corsair-vengeance-lpx-16gb-ddr4-3200.webp` | `/images/catalog/illustrations/ram-ddr4-kit.webp` | Ilustración representativa (IA Estudio kit DDR4) |
| `ram-gskill-ripjaws-v-32gb-ddr4-3200` | `ram` | G.Skill | G.Skill Ripjaws V 32GB (2x16GB) DDR4-3200 CL16 | `/assets/images/components/ram-gskill-ripjaws-v-32gb-ddr4-3200.webp` | `/images/catalog/illustrations/ram-ddr4-kit.webp` | Ilustración representativa (IA Estudio kit DDR4) |
| `ram-kingston-fury-beast-32gb-ddr5-6000-cl30` | `ram` | Kingston | Kingston FURY Beast 32GB (2x16GB) DDR5-6000 CL30 | `/assets/images/components/ram-kingston-fury-beast-32gb-ddr5-6000-cl30.webp` | `/images/catalog/illustrations/ram-ddr5-kit.webp` | Ilustración representativa (IA Estudio kit DDR5) |
| `ejemplo-ssd-snv2s-1000g` | `storage` | Kingston | Kingston NV2 1 TB | `NULL` | `/images/catalog/illustrations/storage-nvme-m2.webp` | Ilustración representativa (IA Estudio SSD M.2 NVMe) |
| `storage-1` | `storage` | Kingston | Kingston NV2 500 GB | `NULL` | `/images/catalog/illustrations/storage-nvme-m2.webp` | Ilustración representativa (IA Estudio SSD M.2 NVMe) |
| `storage-2` | `storage` | Samsung | Samsung 990 PRO 1 TB | `NULL` | `/images/catalog/illustrations/storage-nvme-m2.webp` | Ilustración representativa (IA Estudio SSD M.2 NVMe) |
| `storage-3` | `storage` | Crucial | Crucial P3 1 TB | `NULL` | `/images/catalog/illustrations/storage-nvme-m2.webp` | Ilustración representativa (IA Estudio SSD M.2 NVMe) |
| `storage-4` | `storage` | Crucial | Crucial MX500 1 TB | `NULL` | `/images/catalog/illustrations/storage-sata-ssd.webp` | Ilustración representativa (IA Estudio SSD SATA 2.5") |
| `storage-5` | `storage` | Seagate | Seagate BarraCuda 2 TB | `NULL` | `/images/catalog/illustrations/storage-hdd-sata.webp` | Ilustración representativa (IA Estudio HDD 3.5") |
| `storage-crucial-p3-plus-1tb` | `storage` | Crucial | Crucial P3 Plus 1TB | `/assets/images/components/storage-crucial-p3-plus-1tb.webp` | `/images/catalog/illustrations/storage-nvme-m2.webp` | Ilustración representativa (IA Estudio SSD M.2 NVMe) |
| `storage-crucial-t705-2tb` | `storage` | Crucial | Crucial T705 2TB | `/assets/images/components/storage-crucial-t705-2tb.webp` | `/images/catalog/illustrations/storage-nvme-m2.webp` | Ilustración representativa (IA Estudio SSD M.2 NVMe) |
| `storage-kingston-nv3-1tb` | `storage` | Kingston | Kingston NV3 1TB | `/assets/images/components/storage-kingston-nv3-1tb.webp` | `/images/catalog/illustrations/storage-nvme-m2.webp` | Ilustración representativa (IA Estudio SSD M.2 NVMe) |
| `storage-samsung-990-pro-2tb` | `storage` | Samsung | Samsung 990 PRO 2TB | `/assets/images/components/storage-samsung-990-pro-2tb.webp` | `/images/catalog/illustrations/storage-nvme-m2.webp` | Ilustración representativa (IA Estudio SSD M.2 NVMe) |
| `storage-wd-black-sn770-1tb` | `storage` | Western Digital | WD_BLACK SN770 1TB | `/assets/images/components/storage-wd-black-sn770-1tb.webp` | `/images/catalog/illustrations/storage-nvme-m2.webp` | Ilustración representativa (IA Estudio SSD M.2 NVMe) |

---

## 3. Imágenes conservadas, incorporadas, procedencia y licenciamiento

- **Conservada:** `motherboard-1` mantiene intacta su URL oficial MSI (`https://asset-us-store.msi.com/image/cache/catalog/Pd_page/Motherboard/B650PWIFI/B650PWIFI-1-1024x1024.png`), servida directamente desde el origen registrado en MySQL sin redistribuirla dentro del repositorio y respaldada por fallback local ante fallos de red.
- **Nuevas incorporadas (`19` archivos WebP `600×600` con canal alfa real):**
  - `13` generadas con `image-generator` (sin textos, sin marcas de agua, sin logotipos comerciales) y procesadas mediante BFS flood-fill conectado desde el perímetro + descontaminación anti-halos blancos + centrado en `600×600`: `cpu-desktop-am4.webp`, `cpu-desktop-am5.webp`, `cpu-desktop-lga.webp`, `gpu-dual-fan.webp`, `gpu-triple-fan.webp`, `motherboard-atx.webp`, `motherboard-matx.webp`, `ram-ddr4-kit.webp`, `ram-ddr5-kit.webp`, `storage-nvme-m2.webp`, `storage-sata-ssd.webp`, `storage-hdd-sata.webp`, `psu-modular-gold.webp` (`22.4 KB`–`80.4 KB`, transparencia `30.68 %`–`82.90 %`).
  - `6` ilustraciones técnicas de estudio en perspectiva isométrica 3/4 renderizadas para PCdex en `<canvas>` `1200×1200` y escaladas a `600×600`: `psu-standard-bronze.webp`, `case-mid-tower.webp`, `case-matx-compact.webp`, `cooler-air-single.webp`, `cooler-air-dual.webp`, `cooler-aio-240.webp` (`25.1 KB`–`43.0 KB`, transparencia `53.24 %`–`71.25 %`).
- **Licencia y propiedad:** Todos los archivos nuevos en `frontend/public/images/catalog/illustrations/*.webp` son activos originales generados para PCdex sin marcas de terceros ni fotografías protegidas descargadas de tiendas o buscadores.

---

## 4. Archivos modificados/creados y configuraciones conservadas

### Nuevos en el repositorio
- `frontend/public/images/catalog/illustrations/*.webp` (`19` archivos)
- `frontend/src/data/catalogImageManifest.ts`
- `frontend/scripts/verify-catalog-images.mjs`
- `docs/seguimiento/catalogo-imagenes-final.md` *(este informe)*

### Modificados en el frontend
- `frontend/src/components/catalog/ComponentImage.tsx` (cadena de candidatos segura sin bucles `onError`, soporte `card`/`detail`/`thumb`, `loading="lazy"`/`"eager"`, etiquetas honestas).
- `frontend/src/components/catalog/ComponentCard.tsx`
- `frontend/src/pages/Home/HomePage.tsx`
- `frontend/src/pages/Catalog/CatalogPage.tsx`
- `frontend/src/pages/ComponentDetail/CatalogDetail.tsx`
- `frontend/src/pages/Builder/BuilderPersisted.tsx` (miniaturas junto a cada selector ocupado)
- `frontend/src/pages/Comparison/StoresPage.tsx` (miniaturas en encabezados del comparador)
- `frontend/src/pages/Chat/ProposalCard.tsx` (miniaturas en recomendaciones del chatbot y alternativa mínima)
- `frontend/src/pages/Catalog/catalog.css`, `frontend/src/components/layout/modules.css` (`object-fit: contain`, `object-position: center`, fondo transparente sobre retícula oscura `#0b121a`, `.component-thumb`, `.builder-slot-row`)
- `frontend/nginx.conf` (política de caché para `/images/catalog/*.webp|png` y `location /images/ { try_files $uri =404; }`)
- `frontend/package.json`, `frontend/scripts/test-store-links.mjs`

### Configuraciones y datos conservados intactos
- Backend TypeScript/Express, esquema Prisma, `backend/.env*`, contenedores/volúmenes de `pcdex-db` (`pcdex-mysql_pcdex-mysql-data`), `ollama` (`pcdex-mysql_ollama-models`) y `backend`, puerto `8081` y configuración de Google OAuth.

---

## 5. Resultados de compilación, pruebas y despliegue Docker

### A. Pruebas estáticas, unitarias y simuladas
- `npm --prefix frontend run lint`: **0 errores** (`eslint .`).
- `npm --prefix frontend run build`: **0 errores** (`tsc -b && vite build`, `2068` módulos, `dist/assets/index-HTUyQU_H.css` `59.98 kB`, `dist/assets/index--qmT-cSA.js` `306.33 kB`).
- `npm --prefix frontend test`: **aprobada** (`check-domain.cjs` + `test:auth-ui` con datos y respuestas HTTP simuladas).
- `npm --prefix frontend run test:store-links`: **aprobada** (incluye pruebas SSR de `motherboard-1` oficial, ruta local ausente en BD resuelta al manifiesto y componente `image: null` resuelto al manifiesto).
- `npm --prefix frontend run verify:catalog-images` (modo estático): **`75/75`** entradas, **`19`** WebP únicos con canal alfa `600×600` y 4 esquinas transparentes verificados en Chrome, **`0`** rotas/faltantes.
- `npm --prefix backend run typecheck`, `npm --prefix backend run build`, `npm --prefix backend exec -- prisma validate --schema=backend/prisma/schema.prisma`, `npm --prefix backend run test:unit:all` (**40/40 aprobadas**, usando transporte LLM simulado donde aplica) y `docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app --profile ia config --quiet`: todos aprobados.

### B. Reconstrucción Docker y pruebas reales (Chrome, Nginx, MySQL y Ollama)
- **Reconstrucción exclusiva del frontend:** `docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app up -d --build --no-deps --wait frontend` -> únicamente se reconstruyó y recreó `pcdex-mysql-frontend-1` (`Healthy`), conservando `pcdex-db`, `ollama` y `backend`.
- `npm --prefix frontend run test:docker` sobre `http://localhost:8081`: **aprobada**.
- `node frontend/scripts/verify-catalog-images.mjs --live` sobre `http://localhost:8081` en Chrome: **`75/75`** tarjetas renderizadas con `complete === true && naturalWidth > 0`, **`20`** respuestas de imagen HTTP 200 en red (19 WebP locales + 1 PNG oficial MSI), **`0`** errores 404/5xx, **`0`** excepciones JS, detalle `motherboard-1` (`Fotografía oficial`) y `cpu-1` (`Ilustración representativa`) verificados, comparador `#/comparison` con miniaturas válidas y **`0`** desbordamientos horizontales en `390×844`, `768×1024` y `1366×768`.
- **Inspección visual de capturas en tema oscuro (`http://localhost:8081`):** verificadas visualmente en Inicio, Catálogo y Ficha de detalle sin halos blancos, cortes ni solapamiento de etiquetas.
- `node backend/scripts/test-mysql-isolated.mjs`: **5/5 suites SQL aisladas aprobadas**.
- `node backend/scripts/test-mysql-isolated.mjs --browser` (Chrome + Ollama real `qwen2.5:1.5b` + MySQL aislado con `75` piezas): `smoke-docker.mjs` + **3/3 pruebas Playwright (`functional.spec.ts`) aprobadas**, más prueba de recuperación de Nginx ante cambio de backend.
- **Verificación de solo lectura en MySQL oficial (`pcdex-mysql-backend-1`):** `components: 75`, `activeComponents: 75`, `categories: 8`, `roles: 2`, `users: 1`, `builds: 1`, `favorites: 2`, `conversations: 2`, `messages: 6` — cero mutaciones o pérdidas de datos.

---

## 6. Comparación antes y después, pendientes y mantenimiento

| Aspecto | Antes | Después |
|---|---|---|
| Componentes con visual gráfico en tarjetas/detalle | `1` de `75` (`motherboard-1`); `74` mostraban icono SVG genérico | **`75` de `75`** con imagen raster WebP/PNG transparente |
| Peticiones a `/assets/images/components/*.webp` inexistentes | Bloqueadas por `ComponentImage.tsx` cayendo a icono genérico | Resueltas al manifiesto `/images/catalog/illustrations/*.webp` con `HTTP 200` y `0` errores 404 |
| Constructor, comparador y propuestas IA | Solo texto / selectores sin miniaturas | Miniaturas `44×44` transparentes alineadas en tema oscuro |
| Validación automatizada de las 75 imágenes | Inexistente | `npm --prefix frontend run verify:catalog-images` (estática y `--live`) |

### Pendientes externos y mejoras futuras (Jira propuesto localmente — NO creado en Jira)
1. **Incorporar fotografías oficiales por modelo exacto (`74` modelos restantes):** actualmente `74` componentes usan ilustraciones representativas de su arquetipo porque `image-generator` agotó cuota y no se descargaron fotos de terceros sin licencia verificada. Para sustituir un componente puntual por una foto oficial verificada:
   - Colocar el archivo `.webp`/`.png` transparente (`600×600`) en `frontend/public/assets/images/components/<id>.webp` **o** actualizar la entrada correspondiente en [catalogImageManifest.ts](../../frontend/src/data/catalogImageManifest.ts) marcando `kind: 'official-photo'`, `exactModelPhoto: true`, fuente y licencia.
   - Ejecutar `npm --prefix frontend run verify:catalog-images` y reconstruir únicamente `frontend` en Docker.
2. **Propuesta local para Jira — Adquisición de fotografías oficiales autorizadas por lote:** coordinar autorización de uso de packs de prensa de fabricantes (AMD, Intel, ASUS, MSI, Gigabyte, Corsair, Kingston, Sapphire, Noctua, DeepCool, NZXT, Lian Li, Fractal, Crucial, Seagate, WD, ARCTIC, Thermalright, Seasonic) y reemplazar gradualmente las ilustraciones representativas sin alterar IDs de MySQL.

## 30 de noviembre: restauración de imágenes anteriores

A petición del usuario se priorizaron las imágenes existentes en `frontend/public/assets/images/components` frente a las ilustraciones del manifiesto. Se recuperó del stash el mapa `frontend/src/data/catalog-image-fallbacks.json` sin aplicar ni eliminar el stash. `ComponentImage.tsx` usa la asociación solo cuando coinciden identificador y nombre; identifica esos recursos como «Imagen de referencia» sin afirmar procedencia oficial o licencia. Ante ausencia o fallo se conservan los candidatos y alternativas del manifiesto actual. La placa `motherboard-1` mantiene la URL externa del fabricante y la ilustración alternativa. No se modificó MySQL.

El frontend compiló y se reconstruyó y recreó sin dependencias; el backend y la base no se reiniciaron. `npm run verify:catalog-images -- --live` pasó en Chrome contra la aplicación local: 75 tarjetas con imágenes decodificadas, 74 rutas de archivos anteriores locales, cero errores de imagen y cero errores JavaScript; también comprobó fichas y miniaturas. Las 19 ilustraciones del manifiesto siguen disponibles como respaldo. La procedencia y licencia de los JPEG anteriores no se verificaron en este cambio.

Jira propuesta, no creada: **Verificar procedencia y uso de imágenes anteriores**. Pasos: inventariar archivos locales y fuentes, comprobar correspondencia y permisos por modelo, sustituir o documentar los recursos sin soporte. Aceptación: cada imagen tiene origen, permisos y representación documentados; el catálogo conserva una alternativa visible. Dependencia: información de las fuentes originales y revisión del equipo.

### 30 de noviembre: corrección del formulario de administración

El formulario ahora permite rutas locales de imágenes, además de URLs; el backend continúa validando las rutas. En una prueba de navegador con MySQL temporal se editó y guardó la ficha sin modificar la base de trabajo. El primer intento detectó el bloqueo del navegador y el segundo recorrido pasó. El frontend local se reconstruyó con la corrección.
