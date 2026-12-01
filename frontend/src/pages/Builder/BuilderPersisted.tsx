// El constructor presenta tres modalidades y conserva el recorrido manual existente.
import { useEffect, useState } from 'react'
import { Save, Trash2 } from 'lucide-react'
import { ComponentImage } from '../../components/catalog/ComponentImage'
import { categories } from '../../data/categories'
import type { Build, CatalogComponent, Category } from '../../types/hardware'
import { api, toCatalog, type ApiBuild, type Compatibility, type Evaluation, type GeneratedBuild, type AuthUser } from '../../services/api'
import { formatCOP } from '../../services/catalog'
import type { ChatProfile } from '../../services/chat'
import './builder.css'

type BuilderMode = 'manual' | 'automatic' | 'mixed'
type GeneratedView = { componentIds: string[]; fixedIds: string[]; components: CatalogComponent[]; total: number; compatibility: Compatibility; warnings: string[] }
interface Props { items: CatalogComponent[]; selection: Build['selection']; setSelection: (value: Build['selection']) => void; budget: number; setBudget: (value: number) => void; profile: ChatProfile; setProfile: (value: ChatProfile) => void; user: AuthUser | null; onLogin: () => void }

const profiles = ['gaming', 'estudio', 'trabajo', 'oficina', 'diseño'] as const
const statusLabel = (status: Compatibility['status']) => status === 'COMPATIBLE' ? 'Compatible con las reglas comprobadas' : status === 'UNVERIFIED' ? 'Requiere revisión' : 'Incompatibilidad detectada'

function generatedView(result: GeneratedBuild): GeneratedView {
 return {
  componentIds: result.componente_ids,
  fixedIds: result.componente_ids_fijos,
  components: result.componentes.map(toCatalog),
  total: result.total,
  compatibility: result.diagnostico,
  warnings: result.advertencias,
 }
}

export default function BuilderPage({ items, selection, setSelection, budget, setBudget, profile, setProfile, user, onLogin }: Props) {
 const [mode, setMode] = useState<BuilderMode>('manual')
 const [name, setName] = useState('Mi próximo build')
 const [editing, setEditing] = useState<string | null>(null)
 const [builds, setBuilds] = useState<ApiBuild[]>([])
 const [extra, setExtra] = useState<CatalogComponent[]>([])
 const [changes, setChanges] = useState<string[]>([])
 const [fixedSelection, setFixedSelection] = useState<Partial<Record<Category, string>>>({})
 const [generated, setGenerated] = useState<GeneratedView | null>(null)
 const [busy, setBusy] = useState(false)
 const [notice, setNotice] = useState('')
 const [error, setError] = useState('')
 const [preview, setPreview] = useState<{ key: string; value?: Evaluation; error?: string } | null>(null)

 const selectedIds = Object.values(selection).filter((id): id is string => Boolean(id)).sort()
 const fixedIds = Object.values(fixedSelection).filter((id): id is string => Boolean(id)).sort()
 const key = JSON.stringify({ componentIds: selectedIds, budget, ...(editing ? { buildId: editing } : {}) })
 const available = [...items, ...extra.filter(item => !items.some(existing => existing.id === item.id))]

 useEffect(() => {
  if (!user) return
  const controller = new AbortController()
  void api<ApiBuild[]>('/api/builds', 'GET', undefined, controller.signal).then(setBuilds).catch((e: unknown) => {
   if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudieron cargar los ensambles.')
  })
  return () => controller.abort()
 }, [user])

 useEffect(() => {
  const controller = new AbortController()
  if (mode !== 'manual' || budget <= 0 || !Number.isFinite(budget)) return
  const timer = setTimeout(() => {
   void api<Evaluation>('/api/compatibility/check', 'POST', JSON.parse(key), controller.signal).then(value => {
    if (!controller.signal.aborted) setPreview({ key, value })
   }).catch((e: unknown) => {
    if (!controller.signal.aborted) setPreview({ key, error: e instanceof Error ? e.message : 'No se pudo verificar la selección.' })
   })
  }, 250)
  return () => { clearTimeout(timer); controller.abort() }
 }, [mode, key, budget])

 const evaluation = preview?.key === key ? preview.value : undefined
 const previewError = preview?.key === key ? preview.error : undefined

 async function reload() { setBuilds(await api<ApiBuild[]>('/api/builds')) }

 function changeMode(next: BuilderMode) {
  setMode(next)
  setGenerated(null)
  setError('')
  setNotice('')
 }

 async function saveManual() {
  if (!user) { onLogin(); return }
  setBusy(true); setError(''); setNotice('')
  try {
   const result = await api<ApiBuild>(editing ? `/api/builds/${editing}` : '/api/builds', editing ? 'PUT' : 'POST', { name, mode: 'manual', budget, profile, componentIds: selectedIds })
   setEditing(result.id)
   await reload()
   setNotice(result.draft ? 'Borrador guardado con su diagnóstico.' : 'Configuración guardada.')
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.') }
  finally { setBusy(false) }
 }

 async function generate() {
  if (!user) { onLogin(); return }
  if (mode === 'manual') return
  if (mode === 'mixed' && !fixedIds.length) { setError('Fija al menos un componente para completar el armado mixto.'); return }
  setBusy(true); setError(''); setNotice(''); setGenerated(null)
  try {
   const path = mode === 'automatic' ? '/api/v1/builds/generate' : '/api/v1/builds/mixed'
   const body = { presupuesto: budget, uso: profile, ...(mode === 'mixed' ? { componente_ids_fijos: fixedIds } : {}) }
   const result = await api<GeneratedBuild>(path, 'POST', body)
   setGenerated(generatedView(result))
   setNotice(mode === 'automatic' ? 'Propuesta automática lista para revisar.' : 'Propuesta mixta lista; se conservaron las piezas fijadas.')
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo generar la configuración.') }
  finally { setBusy(false) }
 }

 async function saveGenerated() {
  if (!user) { onLogin(); return }
  if (!generated) return
  setBusy(true); setError(''); setNotice('')
  try {
   const result = await api<ApiBuild>('/api/builds', 'POST', { name, mode, budget, profile, componentIds: generated.componentIds })
   await reload()
   setEditing(null)
   setNotice(result.draft ? 'Borrador privado guardado con su diagnóstico.' : 'Configuración privada guardada.')
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar la configuración.') }
  finally { setBusy(false) }
 }

 async function load(id: string) {
  setBusy(true); setError('')
  try {
   const result = await api<ApiBuild>(`/api/builds/${id}`)
   setMode('manual'); setGenerated(null); setEditing(result.id); setName(result.name); setProfile(result.profile as (typeof profiles)[number]); setBudget(result.budget)
   setExtra(result.components.map(toCatalog)); setSelection(Object.fromEntries(result.components.map(item => [toCatalog(item).category, item.id]))); setChanges(result.changes)
   setNotice('Configuración cargada en el constructor manual. El importe histórico está en la lista; al guardar se utilizan los precios actuales.')
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar.') }
  finally { setBusy(false) }
 }

 async function remove(id: string) {
  if (!window.confirm('¿Eliminar esta configuración privada?')) return
  setBusy(true); setError('')
  try {
   await api(`/api/builds/${id}`, 'DELETE')
   if (editing === id) setEditing(null)
   await reload(); setNotice('Configuración eliminada.')
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo eliminar.') }
  finally { setBusy(false) }
 }

 return <main className="catalog-main">
  <div className="auth-step"><span/> CONSTRUCTOR DE PC</div>
  <h1>Diseña tu próxima máquina<span>.</span></h1>
  <p className="muted">Elige cómo quieres construirla. Las propuestas automáticas usan reglas deterministas y precios de referencia del catálogo.</p>
  {error && <p role="alert" className="field-error">{error}</p>}
  {notice && <p role="status">{notice}</p>}
  {changes.map((change, index) => <p className="field-error" key={index}>{change}</p>)}

  <div className="builder-modes" role="group" aria-label="Modalidad del constructor">
   {([['manual', 'Manual'], ['automatic', 'Automático'], ['mixed', 'Mixto']] as const).map(([value, label]) => <button key={value} type="button" className={mode === value ? 'module-button selected' : 'module-button'} aria-pressed={mode === value} onClick={() => changeMode(value)}>{label}</button>)}
  </div>

  <fieldset disabled={busy} className="builder-grid" style={{ border: 0, padding: 0, minWidth: 0 }}>
   {mode === 'manual' ? <section className="panel p-6">
    <h3>Selección manual de componentes</h3>
    {categories.map(category => {
     const selected = available.find(item => item.id === selection[category])
     return <div className="builder-slot" key={category}>
      <label htmlFor={`slot-${category}`}>{category}</label>
      <div className="builder-slot-row">{selected && <ComponentImage item={selected} variant="thumb"/>}<select id={`slot-${category}`} value={selection[category] ?? ''} onChange={event => { const next = { ...selection }; if (event.target.value) next[category] = event.target.value; else delete next[category]; setSelection(next) }}>
       <option value="">Seleccionar componente</option>
       {available.filter(item => item.category === category).map(item => <option key={item.id} value={item.id}>{item.name} · {item.priceMissing ? 'Sin precio disponible' : formatCOP(item.price)}{items.some(current => current.id === item.id) ? '' : ' · Histórico / no disponible'}</option>)}
      </select></div>
     </div>
    })}
   </section> : <section className="panel p-6">
    <h3>{mode === 'automatic' ? 'Configurar propuesta automática' : 'Piezas que quieres conservar'}</h3>
    {mode === 'mixed' && <p className="muted">Fija al menos una pieza. PCdex mantendrá esas piezas y buscará opciones para las categorías restantes.</p>}
    {mode === 'mixed' && categories.map(category => {
     const selected = items.find(item => item.id === fixedSelection[category])
     return <div className="builder-slot" key={category}>
      <label htmlFor={`fixed-${category}`}>{category}</label>
      <div className="builder-slot-row">{selected && <ComponentImage item={selected} variant="thumb"/>}<select id={`fixed-${category}`} value={fixedSelection[category] ?? ''} onChange={event => setFixedSelection(previous => { const next = { ...previous }; if (event.target.value) next[category] = event.target.value; else delete next[category]; return next })}>
       <option value="">No fijar</option>
       {items.filter(item => item.category === category).map(item => <option key={item.id} value={item.id}>{item.name} · {item.priceMissing ? 'Precio desconocido' : formatCOP(item.price)}{item.priceMissing ? ' · no se puede presupuestar' : ''}</option>)}
      </select></div>
     </div>
    })}
    {mode === 'automatic' && <p className="muted">PCdex buscará una pieza para cada una de las ocho categorías. La propuesta es una heurística por perfil, precio y compatibilidad comprobable; no es una garantía de rendimiento.</p>}
   </section>}

   <aside className="panel p-6">
    <h3>{mode === 'manual' ? 'Resumen de configuración' : 'Presupuesto y perfil'}</h3>
    <label className="module-field">Presupuesto máximo (COP)<input required type="number" min="0.01" step="0.01" value={budget || ''} onChange={event => setBudget(Number(event.target.value))}/></label>
    <label className="module-field">Perfil de uso<select value={profile} onChange={event => setProfile(event.target.value as (typeof profiles)[number])}>{profiles.map(value => <option key={value}>{value}</option>)}</select></label>

    {mode === 'manual' ? <>
     {budget <= 0 ? <p role="alert" className="field-error">El presupuesto debe ser mayor que cero.</p> : previewError ? <p role="alert" className="field-error">{previewError}</p> : !evaluation ? <p role="status">Validando selección…</p> : <>
      <span className="card-price-label">TOTAL ESTIMADO POR EL SERVIDOR</span><div className="price">{formatCOP(evaluation.total)}</div>
      {evaluation.warnings.map((warning, index) => <p key={index} className="muted">{warning}</p>)}
      <span className="chip amber">{statusLabel(evaluation.compatibility.status)}</span>
      {evaluation.compatibility.status === 'COMPATIBLE' && <p className="muted">Esto no garantiza BIOS, conectores ni otros aspectos que no se han comprobado.</p>}
      <div className="diagnostics">{evaluation.compatibility.checks.map(check => <div className={`diagnostic ${check.status === 'INCOMPATIBLE' ? 'error' : check.status === 'COMPATIBLE' ? 'pass' : 'warning'}`} key={check.rule}><strong>{check.rule} / {check.status}</strong><p>{check.message}</p></div>)}</div>
      <p className="muted">{evaluation.compatibility.scope}</p>
     </>}
     <label className="module-field">Nombre del ensamble<input required maxLength={100} value={name} onChange={event => setName(event.target.value)}/></label>
     <button className="auth-submit" disabled={busy || !name.trim() || budget <= 0} onClick={() => void saveManual()}><Save size={16}/>{busy ? 'Guardando…' : editing ? 'Actualizar ensamble' : 'Guardar ensamble'}</button>
     {editing && <button className="module-button" onClick={() => { setEditing(null); setName('Mi próximo build'); setChanges([]); setNotice('Se guardará como una nueva configuración.') }}>Guardar como nuevo</button>}
    </> : <>
     {mode === 'mixed' && <p className="muted">Piezas fijadas: {fixedIds.length}. {fixedIds.length === 0 ? 'Elige al menos una para continuar.' : 'El presupuesto incluye sus precios conocidos.'}</p>}
     {budget <= 0 && <p role="alert" className="field-error">El presupuesto debe ser mayor que cero.</p>}
     <button className="auth-submit" disabled={busy || budget <= 0 || (mode === 'mixed' && fixedIds.length === 0)} onClick={() => void generate()}>{busy ? 'Buscando combinación…' : mode === 'automatic' ? 'Generar propuesta' : 'Completar piezas restantes'}</button>
    </>}
   </aside>
  </fieldset>

  {generated && mode !== 'manual' && <section className="panel p-6 module-section" aria-live="polite">
   <h2>Propuesta para revisar</h2>
   <p className="card-price-label">TOTAL ESTIMADO · COP</p><div className="price">{formatCOP(generated.total)}</div>
   <span className={`chip ${generated.compatibility.status === 'COMPATIBLE' ? 'cyan' : 'amber'}`}>{statusLabel(generated.compatibility.status)}</span>
   <div className="home-cards">{generated.components.map(item => <article key={item.id}>
    <ComponentImage item={item} variant="card"/>
    <span className="chip">{item.category}</span><h3>{item.name}</h3><p>{item.brand} · {item.priceMissing ? 'Precio desconocido' : formatCOP(item.price)}</p>
    {generated.fixedIds.includes(item.id) && <span className="chip cyan">Pieza fijada · conservada</span>}
    <p className="muted">{item.badge}</p>
   </article>)}</div>
   {generated.warnings.map((warning, index) => <p className="muted" key={index}>{warning}</p>)}
   <div className="diagnostics">{generated.compatibility.checks.map(check => <div className={`diagnostic ${check.status === 'INCOMPATIBLE' ? 'error' : check.status === 'COMPATIBLE' ? 'pass' : 'warning'}`} key={check.rule}><strong>{check.rule} / {check.status}</strong><p>{check.message}</p></div>)}</div>
   <p className="muted">{generated.compatibility.scope}</p>
   <label className="module-field">Nombre de la configuración<input required maxLength={100} value={name} onChange={event => setName(event.target.value)}/></label>
   <button className="auth-submit" disabled={busy || !name.trim()} onClick={() => void saveGenerated()}><Save size={16}/>{busy ? 'Guardando…' : 'Guardar configuración privada'}</button>
  </section>}

  <div className="catalog-results-heading"><h2>Mis configuraciones privadas <span>{user ? builds.length : 0}</span></h2></div>
  {!user ? <p>Inicia sesión para recuperar tus ensambles.</p> : <div className="home-cards">{builds.map(build => <article key={build.id}>
   <h3>{build.name}</h3><p>{build.componentIds.length} piezas · Total al guardar: {formatCOP(build.total)}</p><span className="chip amber">{build.draft ? 'BORRADOR' : build.compatibility.status}</span>
   <div className="actions"><button disabled={busy} onClick={() => void load(build.id)}>Cargar configuración</button><button disabled={busy} aria-label={`Eliminar ${build.name}`} onClick={() => void remove(build.id)}><Trash2 size={16}/></button></div>
  </article>)}</div>}
 </main>
}
