/* PCdex: Página completa del Chatbot IA con historial persistente en MySQL y tarjetas de recomendación. */
import { useEffect, useState } from 'react'
import { ArrowLeft, History, MessageSquarePlus, RefreshCw, Trash2 } from 'lucide-react'
import {
  ApiError,
} from '../../services/api'
import {
  createChatConversation,
  deleteChatConversation,
  listChatConversations,
  type ChatConversationSummary,
  type ChatProfile,
  type ChatRecommendationProposal,
} from '../../services/chat'
import type { DemoUser } from '../../types/auth'
import type { Build, CatalogComponent } from '../../types/hardware'
import { useConfirmation } from '../../components/layout/confirmation-context'
import ChatWorkspace from './ChatWorkspace'
import './chat.css'

interface ChatPageProps {
  user: DemoUser | null
  items: CatalogComponent[]
  selection: Build['selection']
  budget: number
  profile: ChatProfile
  activeConversationId: string | null
  onActiveConversationChange: (id: string | null) => void
  onRequireLogin: () => void
  onApplyProposal: (proposal: ChatRecommendationProposal) => void
  onOpenBuilder: () => void
}

export default function ChatPage({
  user,
  items,
  selection,
  budget,
  profile,
  activeConversationId,
  onActiveConversationChange,
  onRequireLogin,
  onApplyProposal,
  onOpenBuilder,
}: ChatPageProps) {
  const confirm = useConfirmation()
  const [conversations, setConversations] = useState<ChatConversationSummary[]>([])
  const [historyLoadedOwner, setHistoryLoadedOwner] = useState<string | null>(null)
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false)
  const [sidebarError, setSidebarError] = useState('')

  const visibleConversations = user ? conversations : []
  const historyLoading = Boolean(user && historyLoadedOwner !== user.id)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(min-width: 961px)')
    const sync = (event: MediaQueryListEvent | MediaQueryList) => {
      if (event.matches) setMobileHistoryOpen(false)
    }
    sync(media)
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', sync)
      return () => media.removeEventListener('change', sync)
    }
    media.addListener(sync)
    return () => media.removeListener(sync)
  }, [])

  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    void listChatConversations(controller.signal)
      .then(list => {
        if (!controller.signal.aborted) {
          setConversations(list)
          setHistoryLoadedOwner(user.id)
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setHistoryLoadedOwner(user.id)
          setSidebarError(
            err instanceof ApiError && err.status === 401
              ? 'Tu sesión expiró. Inicia sesión de nuevo.'
              : err instanceof Error
                ? err.message
                : 'No se pudo cargar el historial.',
          )
        }
      })
    return () => controller.abort()
  }, [user])

  async function retrySidebarHistory() {
    if (!user) return
    setSidebarError('')
    try {
      const list = await listChatConversations()
      setConversations(list)
      setHistoryLoadedOwner(user.id)
    } catch (err) {
      setSidebarError(err instanceof Error ? err.message : 'No se pudo cargar el historial.')
    }
  }

  async function handleNewConversation() {
    setSidebarError('')
    setMobileHistoryOpen(false)
    if (!user) {
      onRequireLogin()
      return
    }
    if (!activeConversationId) {
      try {
        const created = await createChatConversation()
        setConversations(prev => [created, ...prev])
        onActiveConversationChange(created.id)
      } catch (err) {
        setSidebarError(err instanceof Error ? err.message : 'No se pudo crear la conversación.')
      }
      return
    }
    onActiveConversationChange(null)
  }

  async function handleDelete(id: string) {
    if (!await confirm({ title: '¿Eliminar conversación?', message: 'Esta conversación se eliminará de tu historial y no se podrá recuperar.', confirmLabel: 'Eliminar', tone: 'danger' })) return
    setSidebarError('')
    try {
      await deleteChatConversation(id)
      setConversations(prev => prev.filter(item => item.id !== id))
      if (activeConversationId === id) {
        onActiveConversationChange(null)
      }
    } catch (err) {
      setSidebarError(err instanceof Error ? err.message : 'No se pudo eliminar la conversación.')
    }
  }

  return (
    <main className="catalog-main chat-page-main">
      <div className="auth-step">
        <span /> ASISTENTE ESPECIALIZADO DE HARDWARE / PCDEX AI
      </div>
      <h1>
        Asesor inteligente de PCdex<span>.</span>
      </h1>
      <p className="muted chat-page-lead">
        Recomendaciones reales por presupuesto en COP, compatibilidad verificada en el servidor e integración directa con el constructor.
      </p>

      <div className="chat-shell">
        <aside className={`chat-sidebar ${mobileHistoryOpen ? '' : 'collapsed'}`} aria-label="Historial de conversaciones">
          <div className="chat-sidebar-head">
            <h2>
              <History size={16} /> Historial
            </h2>
            <span>{visibleConversations.length}</span>
            <button
              type="button"
              className="module-button chat-mobile-back"
              onClick={() => setMobileHistoryOpen(false)}
            >
              <ArrowLeft size={14} /> Volver
            </button>
          </div>

          <button
            type="button"
            className="module-button chat-new-btn"
            onClick={() => void handleNewConversation()}
          >
            <MessageSquarePlus size={16} /> Nueva conversación
          </button>

          {sidebarError && (
            <div className="chat-history-error" style={{ marginBottom: 8 }}>
              <p className="field-error" role="alert" style={{ margin: 0 }}>
                {sidebarError}
              </p>
              <button type="button" className="module-button" onClick={() => void retrySidebarHistory()}>
                <RefreshCw size={13} /> Reintentar
              </button>
            </div>
          )}

          {!user ? (
            <p className="muted">Inicia sesión para guardar y consultar tu historial entre dispositivos.</p>
          ) : historyLoading && visibleConversations.length === 0 ? (
            <p className="muted" role="status">Cargando historial…</p>
          ) : visibleConversations.length === 0 ? (
            <p className="muted">Aún no tienes conversaciones guardadas. Envía tu primera consulta para crear una.</p>
          ) : (
            <div className="chat-history-list">
              {visibleConversations.map(item => (
                <div
                  key={item.id}
                  className={`chat-history-item ${activeConversationId === item.id ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="chat-history-select"
                    onClick={() => {
                      setMobileHistoryOpen(false)
                      onActiveConversationChange(item.id)
                    }}
                  >
                    <strong>{item.title}</strong>
                    <small>{item.messageCount} mensajes · {item.lastMessagePreview ?? 'Sin mensajes'}</small>
                  </button>
                  <button
                    type="button"
                    className="chat-history-delete"
                    aria-label={`Eliminar conversación ${item.title}`}
                    onClick={() => void handleDelete(item.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>

        <ChatWorkspace
          mode="page"
          user={user}
          items={items}
          selection={selection}
          budget={budget}
          profile={profile}
          activeConversationId={activeConversationId}
          onActiveConversationChange={onActiveConversationChange}
          onRequireLogin={onRequireLogin}
          onApplyProposal={onApplyProposal}
          onOpenBuilder={onOpenBuilder}
          mobileHistoryOpen={mobileHistoryOpen}
          onToggleMobileHistory={() => setMobileHistoryOpen(open => !open)}
          conversations={conversations}
          onConversationsLoaded={list => {
            setConversations(list)
            if (user) setHistoryLoadedOwner(user.id)
          }}
        />
      </div>
    </main>
  )
}
