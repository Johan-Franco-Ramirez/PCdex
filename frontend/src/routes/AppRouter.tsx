import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, LogOut, Menu, ShieldCheck, X } from 'lucide-react'
import Brand from '../components/layout/Brand'
import SiteFooter from '../components/layout/SiteFooter'
import HomePage from '../pages/Home/HomePage'
import CatalogPage from '../pages/Catalog/CatalogPage'
import { CatalogDetail } from '../pages/ComponentDetail/CatalogDetail'
import BuilderPage from '../pages/Builder/BuilderPersisted'
import ComparisonPage from '../pages/Comparison/StoresPage'
import AdminPage from '../pages/Admin/AdminPage'
import LoginPage from '../pages/Login/LoginPage'
import RegisterPage from '../pages/Register/RegisterPage'
import ProfilePage from '../pages/Profile/ProfilePage'
import TermsPage from '../pages/Legal/TermsPage'
import PrivacyPage from '../pages/Legal/PrivacyPage'
import ChatPage from '../pages/Chat/ChatPage'
import ChatFloatingWidget from '../pages/Chat/ChatFloatingWidget'
import type { ChatProfile, ChatRecommendationProposal } from '../services/chat'
import type { Build, CatalogComponent } from '../types/hardware'
import { EMPTY_REGISTER_DRAFT, type DemoUser, type RegisterFormDraft, type SavedAction, type SavedComponent } from '../types/auth'
import { useToast } from '../hooks/useToast'
import { useConfirmation } from '../components/layout/confirmation-context'
import { isAdmin, navigationFor, readRoute, routeForUser, type Route } from './navigation'
import '../pages/Catalog/catalog.css'
import '../pages/ComponentDetail/component-detail.css'
import '../components/layout/modules.css'
import '../pages/Chat/chat.css'
import { ApiError, loadApiCatalog, session, type AuthUser, type LegalConsentStatus } from '../services/api'
import { getSession, listFavorites, setFavorite, signOut, toDemoUser } from '../services/auth'

const emptySaved = { favorite: false, added: false }

/** Decide qué pantalla presentar y coordina el estado compartido de navegación y sesión. */
export default function AppRouter() {
 const [requestedRoute, setRoute] = useState<Route>(readRoute)
 const [user, setUser] = useState<DemoUser | null>(null)
 const [legalStatus, setLegalStatus] = useState<LegalConsentStatus | null>(null)
 const [registerDraft, setRegisterDraft] = useState<RegisterFormDraft>(EMPTY_REGISTER_DRAFT)
 const [lastNonLegalRoute, setLastNonLegalRoute] = useState<Route>(() => {
  const initial = readRoute()
  return initial === 'terms' || initial === 'privacy' ? 'home' : initial
 })
 const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
 const mobileMenuButtonRef = useRef<HTMLButtonElement | null>(null)
 const navRef = useRef<HTMLElement | null>(null)
 const [sessionReady, setSessionReady] = useState(false)
 const route = routeForUser(requestedRoute, user)
 const administrator = isAdmin(user)
 const [items, setItems] = useState<CatalogComponent[]>([])
 const [apiStatus, setApiStatus] = useState<'connecting' | 'connected' | 'offline'>('connecting')
 const [selectedId, setSelectedId] = useState(() => new URLSearchParams(location.hash.split('?')[1]).get('id') ?? '')
 const [category, setCategory] = useState('')
 const [favoritesState, setFavoritesState] = useState<{
  owner: string
  refresh: number
  items: CatalogComponent[]
  status: 'ready' | 'error'
  error: string
 }>({ owner: '', refresh: -1, items: [], status: 'ready', error: '' })
 const [favoritesRefresh, setFavoritesRefresh] = useState(0)
 const favoriteBusy = useRef(new Set<string>())
 const [pending, setPending] = useState<{ action: SavedAction; id: string } | null>(null)
 const resume = useRef<Route>('home')
 const builderHasUnsavedChanges = useRef(false)
 const [builderDirty, setBuilderDirty] = useState(false)
 const currentRoute = useRef(route)
 const reportBuilderChanges = useCallback((dirty: boolean) => {
  builderHasUnsavedChanges.current = dirty
  setBuilderDirty(dirty)
 }, [])
 const [selection, setSelection] = useState<Build['selection']>({})
 const [budget, setBudget] = useState(10000000)
 const [builderProfile, setBuilderProfile] = useState<ChatProfile>('gaming')
 const [activeChatId, setActiveChatId] = useState<string | null>(null)
 const [floatingChatOpen, setFloatingChatOpen] = useState(false)
 const { toast, setToast } = useToast()
 const confirm = useConfirmation()
 const sessionRevision = useRef(0)

 useEffect(() => {
  if (!builderDirty) return
  const warnBeforeUnload = (event: BeforeUnloadEvent) => {
   event.preventDefault()
   event.returnValue = ''
  }
  window.addEventListener('beforeunload', warnBeforeUnload)
  return () => window.removeEventListener('beforeunload', warnBeforeUnload)
 }, [builderDirty])

 useEffect(() => {
  let active = true
  void loadApiCatalog()
   .then((data) => {
    if (active) {
     setItems(data)
     setApiStatus('connected')
    }
   })
   .catch(() => {
    if (active) setApiStatus('offline')
   })
  return () => { active = false }
 }, [])

 useEffect(() => {
  let active = true
  const revision = sessionRevision.current
  void getSession()
   .then((result) => {
    if (active && revision === sessionRevision.current) {
     setUser(result.user)
     setLegalStatus(result.legal ?? null)
    }
   })
   .catch((error) => {
    if (active && revision === sessionRevision.current && !(error instanceof ApiError && error.status === 401)) {
     setToast('No se pudo comprobar la sesión.')
    }
   })
   .finally(() => {
    if (active && revision === sessionRevision.current) setSessionReady(true)
   })
  return () => { active = false }
 }, [setToast])

 const owner = user?.email.toLowerCase() ?? ''
 const favorites = favoritesState.owner === owner ? favoritesState.items : []
 const favoritesLoading = favoritesState.owner !== owner || favoritesState.refresh !== favoritesRefresh
 const favoritesReady = !!owner && !favoritesLoading && favoritesState.status === 'ready'
 const saved: Record<string, SavedComponent> = {}
 Object.values(selection).forEach((id) => {
  if (id) saved[id] = { ...(saved[id] ?? emptySaved), added: true }
 })
 favorites.forEach((item) => {
  saved[item.id] = { ...(saved[item.id] ?? emptySaved), favorite: true }
 })

 const itemsRef = useRef<CatalogComponent[]>([])
 useEffect(() => { itemsRef.current = items }, [items])

 useEffect(() => {
  if (typeof window.matchMedia !== 'function') return
  const media = window.matchMedia('(min-width: 761px)')
  const handleViewportChange = (event: MediaQueryListEvent | MediaQueryList) => {
   if (event.matches) setMobileMenuOpen(false)
  }
  handleViewportChange(media)
  if (typeof media.addEventListener === 'function') {
   media.addEventListener('change', handleViewportChange)
   return () => media.removeEventListener('change', handleViewportChange)
  }
  media.addListener(handleViewportChange)
  return () => media.removeListener(handleViewportChange)
 }, [])

 useEffect(() => {
  if (!mobileMenuOpen) return
  const handleKeyDown = (event: KeyboardEvent) => {
   if (event.key === 'Escape') {
    event.preventDefault()
    setMobileMenuOpen(false)
    requestAnimationFrame(() => mobileMenuButtonRef.current?.focus())
   }
  }
  window.addEventListener('keydown', handleKeyDown)
  return () => window.removeEventListener('keydown', handleKeyDown)
 }, [mobileMenuOpen])
 const activeSelectedId = selectedId || (items[0]?.id ?? '')
 const selected = items.find((i) => i.id === activeSelectedId)

 useEffect(() => {
  let active = true
  if (!owner) return
  void listFavorites(itemsRef.current)
   .then((favItems) => {
    if (active) setFavoritesState({ owner, refresh: favoritesRefresh, items: favItems, status: 'ready', error: '' })
   })
   .catch((err) => {
    if (active) {
     setFavoritesState({
      owner,
      refresh: favoritesRefresh,
      items: [],
      status: 'error',
      error: err instanceof Error ? err.message : 'No se pudieron cargar los favoritos.',
     })
    }
   })
  return () => { active = false }
 }, [owner, favoritesRefresh])

 useEffect(() => { currentRoute.current = route }, [route])

 useEffect(() => {
  const listener = () => {
   const next = readRoute()
   if (next !== 'builder' && builderHasUnsavedChanges.current) {
    void confirm({
     title: '¿Salir del constructor?',
     message: 'Tienes cambios sin guardar. Si sales, se perderán el nombre, el estado de edición y cualquier propuesta no guardada. La selección, el presupuesto y el perfil se conservarán en esta sesión.',
     confirmLabel: 'Salir',
     tone: 'warning',
    }).then((accepted) => {
     if (!accepted) {
      window.location.hash = `#/${currentRoute.current}`
      return
     }
     reportBuilderChanges(false)
     setMobileMenuOpen(false)
     if (next !== 'terms' && next !== 'privacy') setLastNonLegalRoute(next)
     setRoute(next)
     if (next === 'component') {
      setSelectedId(new URLSearchParams(location.hash.split('?')[1]).get('id') ?? itemsRef.current[0]?.id ?? '')
     }
    })
    return
   }
   setMobileMenuOpen(false)
   if (next !== 'terms' && next !== 'privacy') setLastNonLegalRoute(next)
   setRoute(next)
   if (next === 'component') {
    setSelectedId(new URLSearchParams(location.hash.split('?')[1]).get('id') ?? itemsRef.current[0]?.id ?? '')
   }
  }
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
 }, [confirm, reportBuilderChanges])

 useEffect(() => {
  if (sessionReady && requestedRoute !== route) {
   if (!user && (requestedRoute === 'builder' || requestedRoute === 'profile')) resume.current = requestedRoute
   window.location.replace(`#/${route}`)
  }
 }, [requestedRoute, route, sessionReady, user])

 useEffect(() => {
  const titles: Record<Route, string> = {
   ai: 'PCdex AI',
   home: 'Inicio',
   catalog: 'Catálogo',
   component: selected?.name ?? 'Ficha',
   builder: 'Constructor',
   comparison: 'Ofertas',
   admin: 'Administración',
   profile: 'Mi perfil',
   login: 'Iniciar sesión',
   register: 'Registro',
   terms: 'Términos y condiciones',
   privacy: 'Política de privacidad',
  }
  document.title = `PCDex · ${titles[route]}`
 }, [route, selected?.name])

 async function mayLeaveBuilder(next: Route, consume = true) {
  if (next === 'builder' || !builderHasUnsavedChanges.current) return true
  const accepted = await confirm({
   title: '¿Salir del constructor?',
   message: 'Tienes cambios sin guardar. Si sales, se perderán el nombre, el estado de edición y cualquier propuesta no guardada. La selección, el presupuesto y el perfil se conservarán en esta sesión.',
   confirmLabel: 'Salir',
   tone: 'warning',
  })
  if (!accepted) return false
  if (consume) reportBuilderChanges(false)
  return true
 }

 async function navigate(next: Route) {
  if (next !== route && !(await mayLeaveBuilder(next))) return
  setMobileMenuOpen(false)
  if (next !== 'terms' && next !== 'privacy') setLastNonLegalRoute(next)
  setRoute(next)
  location.hash = next === 'component' && activeSelectedId ? `/component?id=${activeSelectedId}` : `/${next}`
  window.scrollTo(0, 0)
 }

 async function open(id: string, confirmExit = true) {
  if (confirmExit && !(await mayLeaveBuilder('component'))) return
  setMobileMenuOpen(false)
  setLastNonLegalRoute('component')
  setSelectedId(id)
  setRoute('component')
  location.hash = `/component?id=${id}`
  window.scrollTo(0, 0)
 }

 function requireLogin(target: Route) {
  resume.current = target
  void navigate('login')
  setToast('Inicia sesión o regístrate para continuar.')
 }

 function updateSelection(id: string, add: boolean) {
  const item = items.find((i) => i.id === id)
  if (item) {
   setSelection((previous) => {
    const next = { ...previous }
    if (add) next[item.category] = id
    else if (next[item.category] === id) delete next[item.category]
    return next
   })
   reportBuilderChanges(true)
  }
 }

 async function applyAiRecommendation(proposal: ChatRecommendationProposal) {
  if (!user) {
   requireLogin('builder')
   return
  }
  if (!proposal.canLoadInBuilder || proposal.status !== 'VALID') {
   setToast(proposal.loadDisabledReason ?? 'Esta recomendación no está validada para cargarse en el constructor.')
   return
  }
  const byId = new Map(items.map((item) => [item.id, item]))
  const nextSelection: Build['selection'] = {}
  const missingNames: string[] = []
  for (const component of proposal.components) {
   const found = byId.get(component.id)
   if (!found) {
    missingNames.push(component.name)
   } else {
    nextSelection[found.category] = found.id
   }
  }
  if (missingNames.length > 0 || !Object.keys(nextSelection).length) {
   setToast(`Algunas piezas ya no están activas en el catálogo: ${missingNames.join(', ')}. Solicita una nueva recomendación.`)
   return
  }
  if (Object.values(selection).some(Boolean)) {
   const confirmed = await confirm({
    title: '¿Reemplazar la selección?',
    message: 'Ya tienes componentes seleccionados en el constructor. ¿Quieres reemplazarlos por esta recomendación?',
    confirmLabel: 'Reemplazar',
    tone: 'warning',
   })
   if (!confirmed) return
  }
  setSelection(nextSelection)
  reportBuilderChanges(true)
  if (typeof proposal.requestedBudget === 'number' && Number.isFinite(proposal.requestedBudget) && proposal.requestedBudget > 0) {
   setBudget(proposal.requestedBudget)
  }
  setBuilderProfile(proposal.profile)
  setFloatingChatOpen(false)
  setToast(`Se cargaron ${Object.keys(nextSelection).length} piezas verificadas (${proposal.profile}) en el constructor.`)
  void navigate('builder')
 }

 async function saveFavorite(id: string, add: boolean) {
  if (!favoritesReady) {
   setToast('Espera a que carguen tus favoritos o vuelve a intentarlo desde tu perfil.')
   return
  }
  const key = `${owner}:${id}`
  if (favoriteBusy.current.has(key)) return
  favoriteBusy.current.add(key)
  const revision = sessionRevision.current
  try {
   await setFavorite(id, add)
   if (revision !== sessionRevision.current) return
   const item = items.find((i) => i.id === id) ?? favorites.find((i) => i.id === id)
   setFavoritesState((previous) => (
    previous.owner !== owner
     ? previous
     : { ...previous, items: add && item ? [item, ...previous.items.filter((i) => i.id !== id)] : previous.items.filter((i) => i.id !== id) }
   ))
   setToast(add ? 'Añadido a favoritos.' : 'Retirado de favoritos.')
  } catch (err) {
   if (revision === sessionRevision.current) setToast(err instanceof Error ? err.message : 'No se pudo actualizar favoritos.')
  } finally {
   favoriteBusy.current.delete(key)
  }
 }

 function save(action: SavedAction, id = activeSelectedId) {
  if (!id) return
  if (!user) {
   setPending({ action, id })
   setSelectedId(id)
   requireLogin('component')
   return
  }
  if (action === 'favorite') {
   void saveFavorite(id, !saved[id]?.favorite)
   return
  }
  const nextAdded = !saved[id]?.added
  updateSelection(id, nextAdded)
  setToast(nextAdded ? 'Componente añadido al ensamble durante esta sesión.' : 'Componente retirado del ensamble.')
 }

 function login(authUser: AuthUser, legal?: LegalConsentStatus) {
  const profile = toDemoUser(authUser)
  sessionRevision.current++
  setUser(profile)
  setRegisterDraft(EMPTY_REGISTER_DRAFT)
  if (legal) {
   setLegalStatus(legal)
  } else {
   const revision = sessionRevision.current
   void session()
    .then((data) => {
     if (revision === sessionRevision.current) setLegalStatus(data.legal ?? null)
    })
    .catch(() => {})
  }

  if (isAdmin(profile)) {
   setPending(null)
   resume.current = 'home'
   void navigate('admin')
   setToast(`Bienvenido, ${profile.username}.`)
   return
  }
  if (pending) {
   if (pending.action === 'favorite') {
    const id = pending.id
    const revision = sessionRevision.current
    void setFavorite(id, true)
     .then(() => {
      if (revision === sessionRevision.current) {
       setFavoritesRefresh((value) => value + 1)
       setToast('Añadido a favoritos.')
      }
     })
     .catch((err) => {
      if (revision === sessionRevision.current) setToast(err instanceof Error ? err.message : 'No se pudo guardar el favorito.')
     })
   } else {
    updateSelection(pending.id, true)
    setToast('Sesión iniciada. Componente añadido al ensamble durante esta sesión.')
   }
   void open(pending.id, false)
   setPending(null)
  } else {
   setToast(`Bienvenido, ${profile.username}.`)
   void navigate(routeForUser(resume.current, profile))
  }
  resume.current = 'home'
 }

 async function logout() {
  if (!(await mayLeaveBuilder('home', false))) return
  try {
   await signOut()
   reportBuilderChanges(false)
   sessionRevision.current++
   setFavoritesState({ owner: '', refresh: -1, items: [], status: 'ready', error: '' })
   setUser(null)
   setLegalStatus(null)
   setSelection({})
   setPending(null)
   setActiveChatId(null)
   setFloatingChatOpen(false)
   setMobileMenuOpen(false)
   void navigate('home')
   setToast('Sesión cerrada.')
  } catch (err) {
   setToast(err instanceof Error ? err.message : 'No se pudo cerrar la sesión.')
  }
 }

 function changeItems(next: CatalogComponent[]) {
  setItems(next)
  const valid = new Set(next.map((i) => i.id))
  setSelection((previous) => Object.fromEntries(Object.entries(previous).filter(([, id]) => valid.has(id))))
 }

 function catalogAt(value = '') {
  setCategory(value)
  void navigate('catalog')
 }

 const auth = route === 'login' || route === 'register'
 const profileRevision = sessionRevision.current
 const hideFloatingWidget = route === 'ai' || route === 'terms' || route === 'privacy' || route === 'login' || route === 'register'

 if (!sessionReady) {
  return (
   <main className="catalog-main" role="status" aria-live="polite">
    <Brand />
    <p>Comprobando sesión…</p>
   </main>
  )
 }

 return (
  <>
   {auth ? (
    <div className="auth-shell">
     <aside className="auth-story">
      <Brand />
      <div className="auth-story-content">
       <div className="auth-step"><span /> PCDEX / ACCESO</div>
       <h2>Conoce cada pieza.<br />Construye <span>sin límites.</span></h2>
       <p>Accede a tu cuenta para continuar explorando PCdex.</p>
       <div className="auth-core">
        <div className="core-ring" />
        <div className="core-chip"><Brand variant="icon" /></div>
       </div>
      </div>
     </aside>
     {route === 'login' ? (
      <LoginPage
       onSuccess={login}
       registerDraft={registerDraft}
       onRegisterDraftChange={setRegisterDraft}
       navigate={(next) => {
        if (next === 'home') {
         setPending(null)
         resume.current = 'home'
        }
        void navigate(next)
       }}
      />
     ) : (
      <RegisterPage
       onSuccess={login}
       registerDraft={registerDraft}
       onRegisterDraftChange={setRegisterDraft}
       navigate={(next) => {
        if (next === 'home') {
         setPending(null)
         resume.current = 'home'
        }
        void navigate(next)
       }}
      />
     )}
    </div>
   ) : (
    <div className={`home-shell${user ? '' : ' guest'}${hideFloatingWidget ? ' no-floating-widget' : ''}`}>
     <header className="home-header">
      <button className="brand-link" onClick={() => void navigate('home')} aria-label="PCDex inicio">
       <Brand />
      </button>
      <div className="home-header-actions">
       {user ? (
        <>
         <button className="home-user" onClick={() => void navigate('profile')} aria-label="Abrir mi perfil">
          {user.username} · Mi perfil
         </button>
         <button onClick={() => void logout()}>
          <LogOut size={16} /> Cerrar sesión
         </button>
        </>
       ) : (
        <div className="guest-actions">
         <button onClick={() => { resume.current = route; void navigate('login') }}>Iniciar sesión</button>
         <button onClick={() => { resume.current = route; void navigate('register') }}>Registrarse</button>
        </div>
       )}
       <button
        ref={mobileMenuButtonRef}
        type="button"
        className="mobile-nav-toggle"
        aria-expanded={mobileMenuOpen}
        aria-controls="main-module-nav"
        aria-label={mobileMenuOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
        onClick={() => setMobileMenuOpen((v) => !v)}
       >
        {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
        <span>Menú</span>
       </button>
      </div>
     </header>
     <nav
      ref={navRef}
      id="main-module-nav"
      className={`module-nav${mobileMenuOpen ? ' is-open' : ''}`}
      aria-label="Navegación principal"
     >
      {navigationFor(user).map(([value, label]) => (
       <a
        key={value}
        href={`#/${value}`}
        aria-current={route === value ? 'page' : undefined}
        onClick={(e) => {
         e.preventDefault()
         void navigate(value)
        }}
       >
        {label}
       </a>
      ))}
     </nav>
     {route !== 'admin' && (
      <p className={`api-connection ${apiStatus}`} role="status">
       {apiStatus === 'connecting'
        ? 'Conectando con el backend…'
        : apiStatus === 'connected'
         ? `Catálogo conectado al backend · ${items.length} piezas por descubrir`
         : 'Backend sin conexión · catálogo no disponible'}
      </p>
     )}
     {user && legalStatus && !legalStatus.accepted && route !== 'profile' && route !== 'terms' && route !== 'privacy' && (
      <div className="legal-banner-existing" role="region" aria-label="Actualización legal pendiente">
       <ShieldCheck size={16} />
       <span>
        Aún no registras aceptación vigente de nuestros{' '}
        <a href="#/terms" onClick={(e) => { e.preventDefault(); void navigate('terms') }}>Términos</a>{' '}
        y{' '}
        <a href="#/privacy" onClick={(e) => { e.preventDefault(); void navigate('privacy') }}>Privacidad</a>.
       </span>
       <button type="button" className="module-button" onClick={() => void navigate('profile')}>
        Revisar en Mi perfil
       </button>
      </div>
     )}
     {route === 'home' && (
      <HomePage
       items={items}
       saved={saved}
       onOpen={open}
       onSave={save}
       onCatalog={catalogAt}
       onBuilder={() => void navigate('builder')}
       onChat={() => void navigate('ai')}
      />
     )}
     {route === 'catalog' && (
      <CatalogPage key={category} items={items} initialCategory={category} saved={saved} onOpen={open} onSave={save} />
     )}
     {route === 'component' && (
      <>
       <div className="catalog-main detail-back">
        <button className="module-button" onClick={() => void navigate('catalog')}>
         <ArrowLeft size={15} /> Volver al catálogo
        </button>
       </div>
       {selected ? (
        <CatalogDetail item={selected} saved={saved[activeSelectedId] ?? emptySaved} onSave={save} />
       ) : (
        <main className="catalog-main">
         <h1>Componente no encontrado</h1>
         <button className="module-button" onClick={() => void navigate('catalog')}>Ver catálogo</button>
        </main>
       )}
      </>
     )}
     {route === 'builder' && user && (
      <BuilderPage
       key={user.id}
       items={items}
       selection={selection}
       setSelection={setSelection}
       budget={budget}
       setBudget={setBudget}
       profile={builderProfile}
       setProfile={setBuilderProfile}
       user={user}
       onLogin={() => requireLogin('builder')}
       hasPendingBuilderChanges={builderDirty}
       onUnsavedChangesChange={reportBuilderChanges}
      />
     )}
     {route === 'ai' && (
      <ChatPage
       user={user}
       items={items}
       selection={selection}
       budget={budget}
       profile={builderProfile}
       activeConversationId={activeChatId}
       onActiveConversationChange={setActiveChatId}
       onRequireLogin={() => requireLogin('ai')}
       onApplyProposal={applyAiRecommendation}
       onOpenBuilder={() => void navigate('builder')}
      />
     )}
     {route === 'comparison' && <ComparisonPage items={items} />}
     {route === 'profile' && user && (
      <ProfilePage
       user={user}
       favorites={favorites}
       saved={saved}
       loading={favoritesLoading}
       error={!favoritesLoading ? favoritesState.error : ''}
       legalStatus={legalStatus}
       onLegalAccepted={(next) => setLegalStatus(next)}
       onNavigate={(next) => void navigate(next)}
       onRetry={() => setFavoritesRefresh((value) => value + 1)}
       onUser={(updated) => {
        if (profileRevision !== sessionRevision.current) return
        setUser(updated)
       }}
       onOpen={open}
       onSave={save}
      />
     )}
     {route === 'terms' && <TermsPage onNavigate={(next) => void navigate(next)} onBack={() => void navigate(lastNonLegalRoute)} />}
     {route === 'privacy' && <PrivacyPage onNavigate={(next) => void navigate(next)} onBack={() => void navigate(lastNonLegalRoute)} />}
     {route === 'admin' && administrator && (
      <AdminPage onChanged={async () => { const next = await loadApiCatalog(); changeItems(next) }} />
     )}
     <SiteFooter onNavigate={(next) => void navigate(next)} />
     {user && !hideFloatingWidget && (
      <ChatFloatingWidget
       open={floatingChatOpen}
       onToggle={() => setFloatingChatOpen((v) => !v)}
       onClose={() => setFloatingChatOpen(false)}
       onExpandPage={() => void navigate('ai')}
       onOpenBuilder={() => void navigate('builder')}
       onRequireLogin={() => requireLogin('ai')}
       user={user}
       items={items}
       selection={selection}
       budget={budget}
       profile={builderProfile}
       activeConversationId={activeChatId}
       onActiveConversationChange={setActiveChatId}
       onApplyProposal={applyAiRecommendation}
      />
     )}
    </div>
   )}
   {toast && (
    <div className="hud auth-hud" role="status">
     <Check size={18} />
     <div>
      <strong>PCDEX / SISTEMA</strong>
      <p>{toast}</p>
     </div>
     <button aria-label="Cerrar notificación" onClick={() => setToast('')}>
      <X size={17} />
     </button>
    </div>
   )}
  </>
 )
}
