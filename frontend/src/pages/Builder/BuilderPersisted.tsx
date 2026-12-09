// El constructor presenta tres modalidades y conserva el recorrido manual existente.
import { useEffect, useRef, useState } from 'react'
import { Save, Trash2 } from 'lucide-react'
import { ComponentImage } from '../../components/catalog/ComponentImage'
import { categories } from '../../data/categories'
import type { Build, CatalogComponent, Category } from '../../types/hardware'
import { api, toCatalog, type ApiBuild, type BudgetSummary, type Compatibility, type Evaluation, type GeneratedBuild, type AuthUser } from '../../services/api'
import { formatCOP } from '../../services/catalog'
import type { ChatProfile } from '../../services/chat'
import { useConfirmation } from '../../components/layout/confirmation-context'
import BudgetSummaryPanel from './BudgetSummaryPanel'
import './builder.css'

type BuilderMode = 'manual' | 'automatic' | 'mixed'
type GeneratedView = { componentIds: string[]; fixedIds: string[]; components: CatalogComponent[]; total: number | null; subtotal: number; budgetVerifiable: boolean; budgetSummary?: BudgetSummary; compatibility: Compatibility; warnings: string[] }
type PendingManualChange = { key: string; action: 'Agregado' | 'Eliminado' | 'Reemplazado'; category: Category; previousComponent?: CatalogComponent; nextComponent?: CatalogComponent; previousEvaluation?: Evaluation }
interface Props { items: CatalogComponent[]; selection: Build['selection']; setSelection: (value: Build['selection']) => void; budget: number; setBudget: (value: number) => void; profile: ChatProfile; setProfile: (value: ChatProfile) => void; user: AuthUser | null; onLogin: () => void; hasPendingBuilderChanges: boolean; onUnsavedChangesChange: (dirty: boolean) => void }

const profiles = ['gaming', 'estudio', 'trabajo', 'oficina', 'diseño'] as const
const statusLabel = (status: Compatibility['status']) => status === 'COMPATIBLE' ? 'Compatible con las reglas comprobadas' : status === 'UNVERIFIED' ? 'Requiere revisión' : 'Incompatibilidad detectada'

function generatedView(result: GeneratedBuild): GeneratedView {
 return {
  componentIds: result.componente_ids,
  fixedIds: result.componente_ids_fijos,
  components: result.componentes.map(toCatalog),
  total: result.total,
  subtotal: result.subtotal_conocido,
  budgetVerifiable: result.presupuesto_verificable,
  budgetSummary: result.resumen_presupuesto,
  compatibility: result.diagnostico,
  warnings: result.advertencias.filter(warning => warning !== 'Presupuesto no verificable: hay componentes sin precio.'),
 }
}

export default function BuilderPage({ items, selection, setSelection, budget, setBudget, profile, setProfile, user, onLogin, hasPendingBuilderChanges, onUnsavedChangesChange }: Props) {
 const confirm = useConfirmation()
 const [mode, setMode] = useState<BuilderMode>('manual')
 const [name, setName] = useState('Mi próximo build')
 const [editing, setEditing] = useState<string | null>(null)
 const [builds, setBuilds] = useState<ApiBuild[]>([])
 const [extra, setExtra] = useState<CatalogComponent[]>([])
 const [changes, setChanges] = useState<string[]>([])
 const [fixedSelection, setFixedSelection] = useState<Partial<Record<Category, string>>>({})
 const [catalogQuery, setCatalogQuery] = useState('')
 const [catalogCategory, setCatalogCategory] = useState<Category | 'all'>('all')
 const [generated, setGenerated] = useState<GeneratedView | null>(null)
 const [busy, setBusy] = useState(false)
 const [generating, setGenerating] = useState(false)
 const [generationScrollVersion, setGenerationScrollVersion] = useState(0)
 const [manualDirty, setManualDirty] = useState(hasPendingBuilderChanges)
 const [proposalDirty, setProposalDirty] = useState(false)
 const [notice, setNotice] = useState('')
 const [error, setError] = useState('')
 const [generateError, setGenerateError] = useState('')
 const [preview, setPreview] = useState<{ key: string; value?: Evaluation; error?: string } | null>(null)
 const [lastChange, setLastChange] = useState<PendingManualChange | null>(null)
 const resultTopRef = useRef<HTMLElement | null>(null)
 const generateLockRef = useRef(false)

 const selectedIds = Object.values(selection).filter((id): id is string => Boolean(id)).sort()
 const fixedIds = Object.values(fixedSelection).filter((id): id is string => Boolean(id)).sort()
 const key = JSON.stringify({ componentIds: selectedIds, budget, profile, ...(editing ? { buildId: editing } : {}) })
 const available = [...items, ...extra.filter(item => !items.some(existing => existing.id === item.id))]
 const unpricedComponents = items.filter(item => item.priceMissing && (catalogCategory === 'all' || item.category === catalogCategory)
  && `${item.name} ${item.brand} ${item.category}`.toLocaleLowerCase().includes(catalogQuery.trim().toLocaleLowerCase()))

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
 const hasUnsavedChanges = manualDirty || proposalDirty

 useEffect(() => { onUnsavedChangesChange(hasUnsavedChanges) }, [hasUnsavedChanges, onUnsavedChangesChange])

 useEffect(() => {
  if (generationScrollVersion === 0 || !generated || mode === 'manual') return
  const target = resultTopRef.current
  if (target && typeof target.scrollIntoView === 'function') {
   target.scrollIntoView({ behavior: 'instant', block: 'start' })
  } else {
   window.scrollTo({ top: 0, behavior: 'instant' })
  }
 }, [generationScrollVersion, generated, mode])
 async function confirmProposalReplacement(action: string) {
  if (!generated) return true
  const confirmed = await confirm({ title: '¿Reemplazar la propuesta?', message: `${action} quitará de pantalla la propuesta actual. Si aún no la guardaste, se perderá. ¿Continuar?`, confirmLabel: 'Reemplazar' })
  if (!confirmed) return false
  setGenerated(null)
  setProposalDirty(false)
  return true
 }

 async function updateBudget(value: number) {
  if (!await confirmProposalReplacement('Cambiar el presupuesto')) return
  setBudget(value); setManualDirty(true)
 }

 async function updateProfile(value: ChatProfile) {
  if (!await confirmProposalReplacement('Cambiar el perfil')) return
  setProfile(value); setManualDirty(true)
 }

 async function reload() { setBuilds(await api<ApiBuild[]>('/api/builds')) }

 async function changeMode(next: BuilderMode) {
  if (next === mode) return
  if (!await confirmProposalReplacement('Cambiar el modo')) return
  setMode(next)
  setProposalDirty(fixedIds.length > 0)
  setError('')
  setGenerateError('')
  setNotice('')
 }

 async function saveManual() {
  if (!user) { onLogin(); return }
  setBusy(true); setError(''); setNotice('')
  try {
   const result = await api<ApiBuild>(editing ? `/api/builds/${editing}` : '/api/builds', editing ? 'PUT' : 'POST', { name, mode: 'manual', budget, profile, componentIds: selectedIds })
   setEditing(result.id)
   setManualDirty(false)
   await reload()
   setNotice(result.draft ? 'Borrador guardado con su diagnóstico.' : 'Configuración guardada.')
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.') }
  finally { setBusy(false) }
 }

 async function generate() {
  if (!user) { onLogin(); return }
  if (mode === 'manual') return
  if (generateLockRef.current || busy || generating) return
  if (mode === 'mixed' && !fixedIds.length) { setGenerateError('Fija al menos un componente para completar el armado mixto.'); return }
  generateLockRef.current = true
  try {
   if (generated) {
    const confirmed = await confirm({
     title: '¿Reemplazar la propuesta?',
     message: 'Generar otra propuesta reemplazará la propuesta actual cuando la nueva esté lista. Si aún no la guardaste, se perderá. ¿Continuar?',
     confirmLabel: 'Reemplazar',
    })
    if (!confirmed) return
   }
   setBusy(true); setGenerating(true); setError(''); setGenerateError(''); setNotice('')
   try {
    const path = mode === 'automatic' ? '/api/v1/builds/generate' : '/api/v1/builds/mixed'
    const body = { presupuesto: budget, uso: profile, ...(mode === 'mixed' ? { componente_ids_fijos: fixedIds } : {}) }
    const result = await api<GeneratedBuild>(path, 'POST', body)
    setGenerated(generatedView(result))
    setProposalDirty(true)
    setNotice(mode === 'automatic' ? 'Propuesta automática lista para revisar.' : 'Propuesta mixta lista; se conservaron las piezas fijadas.')
    setGenerationScrollVersion(value => value + 1)
   } catch (e) {
    setGenerateError(e instanceof Error ? e.message : 'No se pudo generar la configuración.')
   } finally {
    setBusy(false)
    setGenerating(false)
   }
  } finally {
   generateLockRef.current = false
  }
 }

 async function saveGenerated() {
  if (!user) { onLogin(); return }
  if (!generated) return
  setBusy(true); setError(''); setNotice('')
  try {
   const result = await api<ApiBuild>('/api/builds', 'POST', { name, mode, budget, profile, componentIds: generated.componentIds })
   setProposalDirty(false)
   await reload()
   setEditing(null)
   setNotice(result.draft ? 'Borrador privado guardado con su diagnóstico.' : 'Configuración privada guardada.')
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar la configuración.') }
  finally { setBusy(false) }
 }

 async function load(id: string) {
  const target = builds.find(build => build.id === id)
  if (hasUnsavedChanges && !await confirm({ title: '¿Cargar otro ensamble?', message: `Tienes cambios sin guardar. Si continúas, se descartarán para cargar “${target?.name ?? 'este ensamble'}”.`, confirmLabel: 'Cargar' })) return
  setBusy(true); setError('')
  try {
   const result = await api<ApiBuild>(`/api/builds/${id}`)
   setMode('manual'); setGenerated(null); setEditing(result.id); setName(result.name); setProfile(result.profile as (typeof profiles)[number]); setBudget(result.budget)
   setExtra(result.components.map(toCatalog)); setSelection(Object.fromEntries(result.components.map(item => [toCatalog(item).category, item.id]))); setChanges(result.changes)
   setFixedSelection({}); setManualDirty(false); setProposalDirty(false)
   setNotice('Configuración cargada en el constructor manual. El importe histórico está en la lista; al guardar se utilizan los precios actuales.')
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar.') }
  finally { setBusy(false) }
 }

 async function remove(id: string) {
  const target = builds.find(build => build.id === id)
  const details = target ? `“${target.name}” (${target.componentIds.length} piezas${target.draft ? ', borrador' : ''})` : 'esta configuración'
  if (!await confirm({ title: '¿Eliminar ensamble?', message: `Vas a eliminar ${details}. Esta acción no se puede deshacer.`, confirmLabel: 'Eliminar', tone: 'danger' })) return
  setBusy(true); setError('')
  try {
   await api(`/api/builds/${id}`, 'DELETE')
   if (editing === id) { setEditing(null); setManualDirty(true) }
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

  {generated && mode !== 'manual' && <section ref={resultTopRef} className="panel p-6 module-section builder-proposal" aria-live="polite" tabIndex={-1}>
   <div className="builder-proposal-head">
    <h2>Propuesta para revisar</h2>
    <div className="builder-proposal-meta">
     <span className="chip cyan">Modalidad: {mode === 'automatic' ? 'Automática' : 'Mixta'}</span>
     <span className="chip">Perfil: {profile}</span>
     <span className="chip">Presupuesto: {formatCOP(budget)}</span>
    </div>
   </div>
   {generated.budgetVerifiable && generated.total !== null ? <><p className="card-price-label">TOTAL ESTIMADO · COP</p><div className="price">{formatCOP(generated.total)}</div></> : <><p className="card-price-label">SUBTOTAL DE COMPONENTES CON PRECIO · COP</p><div className="price">{formatCOP(generated.subtotal)}</div><p role="alert" className="field-error">Presupuesto no verificable: hay componentes sin precio.</p></>}
   {generated.budgetSummary && <BudgetSummaryPanel summary={generated.budgetSummary}/>}
   <span className={`chip ${generated.compatibility.status === 'COMPATIBLE' ? 'cyan' : 'amber'}`}>{statusLabel(generated.compatibility.status)}</span>
   <div className="home-cards">{generated.components.map(item => <article key={item.id}>
    <ComponentImage item={item} variant="card"/>
    <span className="chip">{item.category}</span><h3>{item.name}</h3><p>{item.brand} · {item.price === null ? 'Precio desconocido' : formatCOP(item.price)}</p>
    {generated.fixedIds.includes(item.id) && <span className="chip cyan">Pieza fijada · conservada</span>}
    <p className="muted">{item.badge}</p>
   </article>)}</div>
   {generated.warnings.map((warning, index) => <p className="muted" key={index}>{warning}</p>)}
   <div className="diagnostics">{generated.compatibility.checks.map(check => <div className={`diagnostic ${check.status === 'INCOMPATIBLE' ? 'error' : check.status === 'COMPATIBLE' ? 'pass' : 'warning'}`} key={check.rule}><strong>{check.rule} / {check.status}</strong><p>{check.message}</p></div>)}</div>
   <p className="muted">{generated.compatibility.scope}</p>
   <label className="module-field">Nombre de la configuración<input required maxLength={100} value={name} onChange={event => { setName(event.target.value); setProposalDirty(true) }}/></label>
   <button className="auth-submit" disabled={busy || !name.trim()} onClick={() => void saveGenerated()}><Save size={16}/>{busy ? 'Guardando…' : generated.budgetVerifiable ? 'Guardar configuración privada' : 'Guardar borrador privado'}</button>
  </section>}

  <fieldset disabled={busy} className="builder-grid" style={{ border: 0, padding: 0, minWidth: 0 }}>
   {mode === 'manual' ? <section className="panel p-6">
    <h3>Selección manual de componentes</h3>
    {categories.map(category => {
     const selected = available.find(item => item.id === selection[category])
     return <div className="builder-slot" key={category}>
      <label htmlFor={`slot-${category}`}>{category}</label>
      <div className="builder-slot-row">{selected && <ComponentImage item={selected} variant="thumb"/>}<select id={`slot-${category}`} value={selection[category] ?? ''} onChange={event => {
       const nextId = event.target.value
       const next = { ...selection }
       if (nextId) next[category] = nextId
       else delete next[category]
       const nextComponent = nextId ? available.find(item => item.id === nextId) : undefined
       const nextSelectedIds = Object.values(next).filter((id): id is string => Boolean(id)).sort()
       const nextKey = JSON.stringify({ componentIds: nextSelectedIds, budget, profile, ...(editing ? { buildId: editing } : {}) })
       setLastChange({
        key: nextKey,
        action: !selected ? 'Agregado' : !nextComponent ? 'Eliminado' : 'Reemplazado',
        category,
        previousComponent: selected,
        nextComponent,
        previousEvaluation: evaluation,
       })
       setSelection(next); setManualDirty(true)
      }}>
       <option value="">Seleccionar componente</option>
       {available.filter(item => item.category === category).map(item => <option key={item.id} value={item.id}>{item.name} · {item.price === null ? 'Sin precio disponible' : formatCOP(item.price)}{items.some(current => current.id === item.id) ? '' : ' · Histórico / no disponible'}</option>)}
      </select></div>
     </div>
    })}
   </section> : <section className="panel p-6">
    <h3>{mode === 'automatic' ? 'Configurar propuesta automática' : 'Piezas que quieres conservar'}</h3>
    {mode === 'mixed' && <p className="muted">Fija al menos una pieza. PCdex mantendrá esas piezas y buscará opciones para las categorías restantes. Si alguna no tiene precio, mostrará el subtotal conocido y marcará el presupuesto como no verificable.</p>}
    {mode === 'mixed' && categories.map(category => {
     const selected = items.find(item => item.id === fixedSelection[category])
     return <div className="builder-slot" key={category}>
      <label htmlFor={`fixed-${category}`}>{category}</label>
      <div className="builder-slot-row">{selected && <ComponentImage item={selected} variant="thumb"/>}<select id={`fixed-${category}`} value={fixedSelection[category] ?? ''} onChange={async event => { const value = event.target.value; if (!await confirmProposalReplacement('Cambiar una pieza fijada')) return; setFixedSelection(previous => { const next = { ...previous }; if (value) next[category] = value; else delete next[category]; return next }); setProposalDirty(true) }}>
       <option value="">No fijar</option>
       {items.filter(item => item.category === category).map(item => <option key={item.id} value={item.id}>{item.name} · {item.price === null ? 'Precio desconocido · presupuesto no verificable' : formatCOP(item.price)}</option>)}
      </select></div>
     </div>
    })}
    {mode === 'automatic' && <p className="muted">PCdex buscará una pieza para cada una de las ocho categorías según el perfil y la compatibilidad. Puede incluir piezas sin precio si hacen falta para completar una propuesta compatible; en ese caso el presupuesto no será verificable.</p>}
    <details className="builder-unpriced">
     <summary>Explorar componentes sin precio <span className="chip amber">{unpricedComponents.length}</span></summary>
     <section className="module-section" aria-label="Componentes sin precio">
     <h3>Componentes sin precio estipulado</h3>
     <p className="muted">Puedes fijarlas en el modo mixto o permitir que el modo automático las considere. Si una propuesta incluye alguna, se mostrará el subtotal conocido y la advertencia de presupuesto no verificable.</p>
     <div className="module-filters">
      <label className="module-field">Buscar componente<input type="search" value={catalogQuery} onChange={event => setCatalogQuery(event.target.value)} placeholder="Nombre, marca o categoría"/></label>
      <label className="module-field">Categoría<select value={catalogCategory} onChange={event => setCatalogCategory(event.target.value as Category | 'all')}><option value="all">Todas</option>{categories.map(category => <option key={category} value={category}>{category}</option>)}</select></label>
     </div>
     {unpricedComponents.length === 0 ? <p role="status" className="muted">No hay componentes sin precio que coincidan con el filtro.</p> : <div className="home-cards">{unpricedComponents.map(item => <article key={item.id}>
      <ComponentImage item={item} variant="card"/>
      <span className="chip">{item.category}</span><h4>{item.name}</h4><p>{item.brand} · Precio desconocido</p><p>{item.summary}</p>
      <p className="muted">Sin precio estipulado. Su inclusión hace que el presupuesto no sea verificable.</p>
      {mode === 'mixed' && <button type="button" className="module-button" onClick={async () => { if (!await confirmProposalReplacement('Cambiar una pieza fijada')) return; setFixedSelection(previous => ({ ...previous, [item.category]: item.id })); setProposalDirty(true) }}>{fixedSelection[item.category] === item.id ? 'Pieza fijada' : 'Fijar para el modo mixto'}</button>}
     </article>)}</div>}
     </section>
    </details>
   </section>}

   <aside className="panel p-6">
    <h3>{mode === 'manual' ? 'Resumen de configuración' : 'Presupuesto y perfil'}</h3>
    <label className="module-field">Presupuesto máximo (COP)<input required type="number" min="0.01" step="0.01" value={budget || ''} onChange={event => updateBudget(Number(event.target.value))}/></label>
    <label className="module-field">Perfil de uso<select value={profile} onChange={event => updateProfile(event.target.value as (typeof profiles)[number])}>{profiles.map(value => <option key={value}>{value}</option>)}</select></label>

    {mode === 'manual' ? <>
     {budget <= 0 ? <p role="alert" className="field-error">El presupuesto debe ser mayor que cero.</p> : previewError ? <p role="alert" className="field-error">{previewError}</p> : !evaluation ? <p role="status">Validando selección…</p> : <>
      {evaluation.presupuestoVerificable && evaluation.total !== null ? <><span className="card-price-label">TOTAL ESTIMADO POR EL SERVIDOR</span><div className="price">{formatCOP(evaluation.total)}</div></> : <><span className="card-price-label">SUBTOTAL DE COMPONENTES CON PRECIO · COP</span><div className="price">{formatCOP(evaluation.subtotal)}</div><p role="alert" className="field-error">Presupuesto no verificable: hay componentes sin precio.</p></>}
      {evaluation.resumenPresupuesto && <BudgetSummaryPanel summary={evaluation.resumenPresupuesto}/>}
      {lastChange && lastChange.key === key && (() => {
       const prevEval = lastChange.previousEvaluation
       const prevAmount = prevEval ? (prevEval.presupuestoVerificable && prevEval.total !== null ? prevEval.total : prevEval.subtotal) : null
       const nextAmount = evaluation.presupuestoVerificable && evaluation.total !== null ? evaluation.total : evaluation.subtotal
       const delta = prevAmount !== null ? Math.round((nextAmount - prevAmount) * 100) / 100 : null
       const prevBad = new Set((prevEval?.compatibility.checks ?? []).filter(c => c.status === 'INCOMPATIBLE').map(c => c.rule))
       const nextBad = new Set(evaluation.compatibility.checks.filter(c => c.status === 'INCOMPATIBLE').map(c => c.rule))
       const newErrors = [...nextBad].filter(rule => !prevBad.has(rule))
       const resolvedErrors = [...prevBad].filter(rule => !nextBad.has(rule))
       const summary = evaluation.resumenPresupuesto
       return <div className="builder-impact-card" role="status">
        <div className="builder-impact-head">
         <strong>Impacto del último cambio ({lastChange.action} · {lastChange.category})</strong>
         <button type="button" className="module-button" onClick={() => setLastChange(null)}>Ocultar</button>
        </div>
        <p>
         Anterior: <strong>{lastChange.previousComponent?.name ?? 'Sin componente'}</strong> → Nuevo: <strong>{lastChange.nextComponent?.name ?? 'Sin componente'}</strong>
        </p>
        {prevAmount !== null && <p>
         Total/subtotal: {formatCOP(prevAmount)} → {formatCOP(nextAmount)} ({delta === null ? 'No verificable' : delta > 0 ? `+${formatCOP(delta)} incremento` : delta < 0 ? `−${formatCOP(Math.abs(delta))} ahorro` : 'Sin variación'})
        </p>}
        {summary && <p>
         {summary.saldoRestante !== null
          ? summary.saldoRestante >= 0
           ? `Saldo restante: ${formatCOP(summary.saldoRestante)}`
           : `Exceso sobre presupuesto: ${formatCOP(summary.exceso ?? 0)}`
          : 'Saldo restante no verificable por componentes sin precio.'}
        </p>}
        {newErrors.length > 0 && <p className="field-error">Nuevas incompatibilidades: {newErrors.join(', ')}.</p>}
        {resolvedErrors.length > 0 && <p className="profile-success">Incompatibilidades resueltas: {resolvedErrors.join(', ')}.</p>}
       </div>
      })()}
      {evaluation.warnings.filter(warning => warning !== 'Presupuesto no verificable: hay componentes sin precio.').map((warning, index) => <p key={index} className="muted">{warning}</p>)}
      <span className="chip amber">{statusLabel(evaluation.compatibility.status)}</span>
      {evaluation.compatibility.status === 'COMPATIBLE' && <p className="muted">Esto no garantiza BIOS, conectores ni otros aspectos que no se han comprobado.</p>}
      <div className="diagnostics">{evaluation.compatibility.checks.map(check => <div className={`diagnostic ${check.status === 'INCOMPATIBLE' ? 'error' : check.status === 'COMPATIBLE' ? 'pass' : 'warning'}`} key={check.rule}><strong>{check.rule} / {check.status}</strong><p>{check.message}</p></div>)}</div>
      <p className="muted">{evaluation.compatibility.scope}</p>
     </>}
     <label className="module-field">Nombre del ensamble<input required maxLength={100} value={name} onChange={event => { setName(event.target.value); setManualDirty(true) }}/></label>
     <button className="auth-submit" disabled={busy || !name.trim() || budget <= 0} onClick={() => void saveManual()}><Save size={16}/>{busy ? 'Guardando…' : editing ? 'Actualizar ensamble' : 'Guardar ensamble'}</button>
     {editing && <button className="module-button" onClick={() => { setEditing(null); setName('Mi próximo build'); setChanges([]); setManualDirty(true); setNotice('Se guardará como una nueva configuración.') }}>Guardar como nuevo</button>}
    </> : <>
     {mode === 'mixed' && <p className="muted">Piezas fijadas: {fixedIds.length}. {fixedIds.length === 0 ? 'Elige al menos una para continuar.' : fixedIds.some(id => items.find(item => item.id === id)?.price === null) ? 'Hay una pieza fijada sin precio; la propuesta mostrará un subtotal y el presupuesto no será verificable.' : 'El subtotal de las piezas fijadas se tendrá en cuenta en la propuesta.'}</p>}
     {budget <= 0 && <p role="alert" className="field-error">El presupuesto debe ser mayor que cero.</p>}
     {generateError && <p role="alert" className="field-error">{generateError}</p>}
     {generating && <p role="status" className="builder-generating-status">Buscando una configuración compatible para perfil <strong>{profile}</strong> con presupuesto de <strong>{formatCOP(budget)}</strong>…</p>}
     <button className="auth-submit" disabled={busy || generating || budget <= 0 || (mode === 'mixed' && fixedIds.length === 0)} onClick={() => void generate()}>{generating ? 'Buscando configuración…' : mode === 'automatic' ? 'Generar propuesta' : 'Completar piezas restantes'}</button>
    </>}
   </aside>
  </fieldset>

  <div className="catalog-results-heading"><h2>Mis configuraciones privadas <span>{user ? builds.length : 0}</span></h2></div>
  {!user ? <p>Inicia sesión para recuperar tus ensambles.</p> : <div className="home-cards">{builds.map(build => <article key={build.id}>
   <h3>{build.name}</h3><p>{build.componentIds.length} piezas · {build.presupuestoVerificable ? `Total al guardar: ${formatCOP(build.total ?? build.subtotal)}` : `Subtotal conocido: ${formatCOP(build.subtotal)} · Presupuesto no verificable`}</p><span className="chip amber">{build.draft ? 'BORRADOR' : build.compatibility.status}</span>
   <div className="actions"><button disabled={busy} onClick={() => void load(build.id)}>Cargar configuración</button><button disabled={busy} aria-label={`Eliminar ${build.name}`} onClick={() => void remove(build.id)}><Trash2 size={16}/></button></div>
  </article>)}</div>}
 </main>
}
