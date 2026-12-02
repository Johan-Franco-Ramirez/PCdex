/* PCdex: Espacio de trabajo reutilizable del Chatbot IA para vista de página completa y panel flotante. */
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  AlertTriangle,
  Bot,
  History,
  Layers,
  Loader2,
  LogIn,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { ApiError } from '../../services/api'
import {
  buildContextFromSelection,
  createChatConversation,
  deleteChatConversation,
  formatCopCurrency,
  getChatConversation,
  getChatStatus,
  listChatConversations,
  sendChatMessage,
  type ChatConversationDetail,
  type ChatConversationSummary,
  type ChatProfile,
  type ChatRecommendationProposal,
  type ChatStatusResponse,
} from '../../services/chat'
import type { DemoUser } from '../../types/auth'
import type { Build, CatalogComponent } from '../../types/hardware'
import { useConfirmation } from '../../components/layout/confirmation-context'
import ChatMarkdown from './ChatMarkdown'
import ProposalCard from './ProposalCard'

const SUGGESTED_PROMPTS = [
  'Quiero una PC gaming con presupuesto de 3 millones de pesos.',
  'Necesito un equipo para programación y Docker con 3.5 millones COP.',
  '¿Qué opciones hay para oficina y estudio en PCdex?',
  'Arma un equipo equilibrado para edición de video con 5 millones COP.',
]

interface ChatWorkspaceProps {
  mode: 'page' | 'floating'
  user: DemoUser | null
  items: CatalogComponent[]
  selection: Build['selection']
  budget: number
  profile: ChatProfile
  activeConversationId: string | null
  onActiveConversationChange: (id: string | null) => void
  onRequireLogin: () => void
  onApplyProposal: (proposal: ChatRecommendationProposal) => void
  onOpenBuilder?: () => void
  onExpandPage?: () => void
  onMinimize?: () => void
  mobileHistoryOpen?: boolean
  onToggleMobileHistory?: () => void
  conversations?: ChatConversationSummary[]
  onConversationsLoaded?: (items: ChatConversationSummary[]) => void
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

export default function ChatWorkspace({
  mode,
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
  onExpandPage,
  onMinimize,
  mobileHistoryOpen,
  onToggleMobileHistory,
  conversations: externalConversations,
  onConversationsLoaded,
}: ChatWorkspaceProps) {
  const confirm = useConfirmation()
  const [statusState, setStatusState] = useState<{ loadedFor: string; data: ChatStatusResponse | null }>({
    loadedFor: '',
    data: null,
  })
  const [internalConversations, setInternalConversations] = useState<ChatConversationSummary[]>([])
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [conversationState, setConversationState] = useState<{
    ownerId: string
    detail: ChatConversationDetail | null
    loadingId: string | null
  }>({ ownerId: '', detail: null, loadingId: null })
  const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [missingEnvVars, setMissingEnvVars] = useState<string[]>([])
  const [includeBuildContext, setIncludeBuildContext] = useState(true)
  const endRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const sendLockRef = useRef(false)

  const ownerKey = user?.id ?? 'guest'
  const statusLoading = statusState.loadedFor !== ownerKey
  const status = statusState.loadedFor === ownerKey ? statusState.data : null
  const conversations = externalConversations ?? internalConversations
  const visibleConversations = user ? conversations : []
  const activeConversation =
    user && conversationState.ownerId === user.id && conversationState.detail?.id === activeConversationId
      ? conversationState.detail
      : null
  const conversationLoading = Boolean(
    user && activeConversationId && conversationState.loadingId === activeConversationId && !activeConversation,
  )
  const selectedCount = Object.values(selection).filter(Boolean).length

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    void getChatStatus(controller.signal)
      .then(data => {
        if (!active) return
        setStatusState({ loadedFor: ownerKey, data })
        setMissingEnvVars(data.requiredEnvVars)
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) return
        setStatusState({ loadedFor: ownerKey, data: null })
        setError(err instanceof Error ? err.message : 'No se pudo consultar el estado del asistente.')
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [ownerKey])

  const refreshConversations = useCallback(async (signal?: AbortSignal) => {
    if (!user) return
    try {
      const list = await listChatConversations(signal)
      if (!signal?.aborted) {
        if (onConversationsLoaded) onConversationsLoaded(list)
        else setInternalConversations(list)
      }
    } catch (err) {
      if (!signal?.aborted) {
        setError(err instanceof Error ? err.message : 'No se pudo cargar el historial de conversaciones.')
      }
    }
  }, [onConversationsLoaded, user])

  useEffect(() => {
    if (!user || externalConversations) return
    const controller = new AbortController()
    void listChatConversations(controller.signal)
      .then(list => {
        if (!controller.signal.aborted) {
          if (onConversationsLoaded) onConversationsLoaded(list)
          else setInternalConversations(list)
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'No se pudo cargar el historial de conversaciones.')
        }
      })
    return () => controller.abort()
  }, [externalConversations, onConversationsLoaded, user])

  useEffect(() => {
    if (!user || !activeConversationId) return
    if (conversationState.ownerId === user.id && conversationState.detail?.id === activeConversationId) return
    const controller = new AbortController()
    void getChatConversation(activeConversationId, controller.signal)
      .then(detail => {
        if (!controller.signal.aborted) {
          setConversationState({ ownerId: user.id, detail, loadingId: null })
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setConversationState(prev => ({ ...prev, loadingId: null }))
          if (err instanceof ApiError && err.status === 404) {
            onActiveConversationChange(null)
          } else {
            setError(err instanceof Error ? err.message : 'No se pudo cargar la conversación.')
          }
        }
      })
    return () => controller.abort()
  }, [activeConversationId, conversationState.detail?.id, conversationState.ownerId, onActiveConversationChange, user])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' })
  }, [activeConversation?.messages.length, pendingUserMessage, sending])

  function resizeTextarea(element: HTMLTextAreaElement | null, value: string) {
    if (!element) return
    if (!value) {
      element.style.height = '52px'
      return
    }
    element.style.height = '52px'
    const nextHeight = Math.min(Math.max(element.scrollHeight, 52), 168)
    element.style.height = `${nextHeight}px`
  }

  async function selectConversation(id: string) {
    if (sending || !user) return
    setError('')
    setDrawerOpen(false)
    onActiveConversationChange(id)
    setConversationState({ ownerId: user.id, detail: null, loadingId: id })
    try {
      const detail = await getChatConversation(id)
      setConversationState({ ownerId: user.id, detail, loadingId: null })
    } catch (err) {
      setConversationState({ ownerId: user.id, detail: null, loadingId: null })
      setError(err instanceof Error ? err.message : 'No se pudo abrir la conversación.')
    }
  }

  async function startNewConversation() {
    if (sending) return
    setError('')
    setDrawerOpen(false)
    if (!user) {
      onRequireLogin()
      return
    }
    if (!activeConversationId) {
      try {
        const created = await createChatConversation()
        if (onConversationsLoaded) onConversationsLoaded([created, ...visibleConversations])
        else setInternalConversations(prev => [created, ...prev])
        onActiveConversationChange(created.id)
        setConversationState({ ownerId: user.id, detail: { ...created, messages: [] }, loadingId: null })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo iniciar una nueva conversación.')
      }
      return
    }
    onActiveConversationChange(null)
    setConversationState({ ownerId: user.id, detail: null, loadingId: null })
  }

  async function handleDeleteConversation(id: string) {
    if (sending || !user) return
    if (!await confirm({ title: '¿Eliminar conversación?', message: 'Esta conversación se eliminará de tu historial y no se podrá recuperar.', confirmLabel: 'Eliminar', tone: 'danger' })) return
    setError('')
    try {
      await deleteChatConversation(id)
      const remaining = visibleConversations.filter(item => item.id !== id)
      if (onConversationsLoaded) onConversationsLoaded(remaining)
      else setInternalConversations(remaining)
      if (activeConversationId === id) {
        onActiveConversationChange(null)
        setConversationState({ ownerId: user.id, detail: null, loadingId: null })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la conversación.')
    }
  }

  async function submitMessage(rawText: string) {
    const trimmed = rawText.trim()
    if (!trimmed || sendLockRef.current) return
    if (!user) {
      onRequireLogin()
      return
    }
    sendLockRef.current = true
    setSending(true)
    setError('')
    setPendingUserMessage(trimmed)
    setInput('')
    resizeTextarea(textareaRef.current, '')

    try {
      const context = includeBuildContext
        ? buildContextFromSelection(selection, items, budget, profile)
        : undefined
      const result = await sendChatMessage({
        conversationId: activeConversationId ?? undefined,
        message: trimmed,
        ...(context ? { context } : {}),
      })
      onActiveConversationChange(result.conversation.id)
      setConversationState({ ownerId: user.id, detail: result.conversation, loadingId: null })
      setPendingUserMessage(null)
      await refreshConversations()
    } catch (err) {
      setPendingUserMessage(null)
      setInput(trimmed)
      resizeTextarea(textareaRef.current, trimmed)
      if (err instanceof ApiError && err.requiredEnvVars?.length) {
        setMissingEnvVars(err.requiredEnvVars)
      }
      setError(err instanceof Error ? err.message : 'No se pudo obtener respuesta del asistente.')
    } finally {
      sendLockRef.current = false
      setSending(false)
    }
  }

  function handleFormSubmit(event: FormEvent) {
    event.preventDefault()
    void submitMessage(input)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void submitMessage(input)
    }
  }

  const maxLength = status?.maxMessageLength ?? 2000
  const displayedMessages = activeConversation?.messages ?? []
  const activeIntent = activeConversation?.intent ?? null
  const providerNotConfigured = !statusLoading && status?.configured === false

  let latestProposalMessageId: string | null = null
  for (let i = displayedMessages.length - 1; i >= 0; i--) {
    if (displayedMessages[i]?.proposal) {
      latestProposalMessageId = displayedMessages[i]!.id
      break
    }
  }

  return (
    <section
      className={`chat-workspace chat-workspace--${mode}`}
      aria-label="Ventana de conversación con PCdex AI"
    >
      <div className="chat-header">
        <div className="chat-header-title">
          <Bot size={20} aria-hidden="true" />
          <div className="chat-header-titles">
            <h2>{activeConversation?.title ?? 'PCdex AI · Asesor de Hardware'}</h2>
            <small>
              {statusLoading
                ? 'Comprobando conexión IA…'
                : status?.configured
                  ? `${status.provider?.toUpperCase()} (${status.model}) · ${items.length} piezas reales`
                  : 'Proveedor IA pendiente'}
            </small>
          </div>
        </div>

        <div className="chat-header-actions">
          {mode === 'page' && onToggleMobileHistory && (
            <button
              type="button"
              className="module-button chat-mobile-toggle"
              onClick={onToggleMobileHistory}
            >
              <History size={15} /> {mobileHistoryOpen ? 'Ocultar historial' : `Historial (${visibleConversations.length})`}
            </button>
          )}
          {mode === 'floating' && user && (
            <button
              type="button"
              className="module-button"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(open => !open)}
            >
              <History size={15} /> Historial ({visibleConversations.length})
            </button>
          )}
          <button
            type="button"
            className="module-button"
            disabled={sending}
            onClick={() => void startNewConversation()}
          >
            <MessageSquarePlus size={15} /> Nuevo chat
          </button>
          {onOpenBuilder && user && (
            <button type="button" className="module-button" onClick={onOpenBuilder}>
              <Layers size={15} /> Constructor
            </button>
          )}
          {mode === 'floating' && onExpandPage && (
            <button
              type="button"
              className="module-button"
              aria-label="Expandir chatbot a pantalla completa"
              title="Expandir a pantalla completa"
              onClick={onExpandPage}
            >
              <Maximize2 size={15} />
            </button>
          )}
          {mode === 'floating' && onMinimize && (
            <button
              type="button"
              className="module-button"
              aria-label="Minimizar chatbot"
              title="Minimizar"
              onClick={onMinimize}
            >
              <Minimize2 size={15} />
            </button>
          )}
        </div>
      </div>

      <div className="chat-top-banners">
        {statusLoading ? (
          <div className="chat-status-banner" role="status">
            <span>Comprobando conexión con el proveedor de inteligencia artificial…</span>
          </div>
        ) : providerNotConfigured ? (
          <div className="chat-status-banner" role="alert">
            <div>
              <strong>
                <AlertTriangle size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: 6 }} />
                Proveedor de IA pendiente de configuración en el backend.
              </strong>
              <div>
                Define al menos una variable en <code>backend/.env.mysql</code>:{' '}
                {(missingEnvVars.length ? missingEnvVars : ['GEMINI_API_KEY', 'OPENAI_API_KEY', 'GROQ_API_KEY']).map(v => (
                  <span key={v}>
                    <code>{v}</code>{' '}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : status?.configured ? (
          <div className="chat-status-banner ready" role="status">
            <span>
              Conectado a <strong>{status.provider?.toUpperCase()}</strong> ({status.model}) · Catálogo cargado:{' '}
              <strong>{items.length}</strong> componentes reales
            </span>
          </div>
        ) : null}

        {!user && (
          <div className="chat-status-banner">
            <span>Inicia sesión para consultar al asistente de IA y conservar tu historial de conversaciones.</span>
            <button type="button" className="module-button" onClick={onRequireLogin}>
              <LogIn size={15} /> Iniciar sesión
            </button>
          </div>
        )}

        {user && activeIntent && (activeIntent.userName || activeIntent.profile || activeIntent.budgetCop) && (
          <div className="chat-intent-bar" aria-label="Restricciones activas de la conversación">
            {activeIntent.userName && <span className="chat-intent-chip">Usuario: {activeIntent.userName}</span>}
            {activeIntent.profile && <span className="chat-intent-chip">Uso: {activeIntent.profile}</span>}
            {activeIntent.budgetCop && (
              <span className="chat-intent-chip">Presupuesto: {formatCopCurrency(activeIntent.budgetCop)}</span>
            )}
            {activeIntent.activeProposalVersion > 0 && (
              <span className="chat-intent-chip">Versión: v{activeIntent.activeProposalVersion}</span>
            )}
          </div>
        )}

        {mode === 'floating' && drawerOpen && user && (
          <div className="chat-floating-drawer" aria-label="Historial en panel flotante">
            {visibleConversations.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>Aún no tienes conversaciones guardadas.</p>
            ) : (
              visibleConversations.map(item => (
                <div
                  key={item.id}
                  className={`chat-history-item ${activeConversationId === item.id ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="chat-history-select"
                    disabled={sending}
                    onClick={() => void selectConversation(item.id)}
                  >
                    <strong>{item.title}</strong>
                    <small>{item.messageCount} mensajes · {item.lastMessagePreview ?? 'Sin mensajes'}</small>
                  </button>
                  <button
                    type="button"
                    className="chat-history-delete"
                    aria-label={`Eliminar conversación ${item.title}`}
                    disabled={sending}
                    onClick={() => void handleDeleteConversation(item.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <div className="chat-messages" role="log" aria-label="Mensajes del asistente" aria-live="polite">
        {conversationLoading ? (
          <div className="chat-empty-state" role="status">
            <Loader2 size={28} className="chat-spin" />
            <p>Cargando mensajes de la conversación…</p>
          </div>
        ) : displayedMessages.length === 0 && !pendingUserMessage ? (
          <div className="chat-empty-state">
            <Bot size={36} />
            <h3>¿Qué PC quieres diseñar o validar hoy?</h3>
            <p>
              Las propuestas se validan en el servidor con precios reales en COP y reglas de compatibilidad sobre los{' '}
              {items.length} componentes de MySQL.
            </p>
            <div className="chat-prompts">
              {SUGGESTED_PROMPTS.map(prompt => (
                <button
                  key={prompt}
                  type="button"
                  className="chat-prompt-btn"
                  disabled={sending}
                  onClick={() => void submitMessage(prompt)}
                >
                  <Sparkles size={14} />
                  <span>{prompt}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {displayedMessages.map(msg => {
              const isActiveLatest = Boolean(
                msg.proposal
                && msg.id === latestProposalMessageId
                && (!activeIntent || msg.proposal.version === activeIntent.activeProposalVersion),
              )
              return (
                <article key={msg.id} className={`chat-bubble ${msg.role}`}>
                  <div className="chat-bubble-meta">
                    <span>
                      {msg.role === 'assistant'
                        ? `PCDEX AI${msg.model ? ` · ${msg.model}` : ''}`
                        : 'TÚ'}
                    </span>
                    <span>{formatTime(msg.createdAt)}</span>
                  </div>
                  <div className="chat-bubble-body">
                    {msg.role === 'assistant' ? <ChatMarkdown content={msg.content} /> : msg.content}
                  </div>
                  {msg.role === 'assistant' && msg.proposal && (
                    <ProposalCard
                      proposal={msg.proposal}
                      isActiveLatest={isActiveLatest}
                      disabled={sending}
                      onLoadInBuilder={onApplyProposal}
                    />
                  )}
                </article>
              )
            })}
            {pendingUserMessage && (
              <article className="chat-bubble user">
                <div className="chat-bubble-meta">
                  <span>TÚ</span>
                  <span>Enviando…</span>
                </div>
                <div className="chat-bubble-body">{pendingUserMessage}</div>
              </article>
            )}
          </>
        )}

        {sending && (
          <div className="chat-thinking" role="status">
            <Loader2 size={15} className="chat-spin" />
            <span>Validando catálogo real, presupuesto y compatibilidad…</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="chat-composer-shell">
        {error && (
          <p className="field-error" role="alert" style={{ marginBottom: 8 }}>
            {error}
          </p>
        )}

        {selectedCount > 0 && (
          <div className="chat-context-bar">
            <label className="chat-context-toggle">
              <input
                type="checkbox"
                checked={includeBuildContext}
                disabled={sending}
                onChange={e => setIncludeBuildContext(e.target.checked)}
              />
              <span>
                Adjuntar selección del constructor ({selectedCount} piezas · {profile} · {formatCopCurrency(budget)})
              </span>
            </label>
          </div>
        )}

        <form className="chat-compose" onSubmit={handleFormSubmit}>
          <label className="sr-only" htmlFor={`chat-message-input-${mode}`}>
            Escribe tu consulta de hardware para PCdex AI
          </label>
          <textarea
            ref={textareaRef}
            id={`chat-message-input-${mode}`}
            rows={2}
            maxLength={maxLength}
            placeholder="Ej.: Quiero una PC de oficina de 2.5 millones o valida compatibilidad..."
            value={input}
            disabled={sending}
            onChange={e => {
              setInput(e.target.value)
              resizeTextarea(e.currentTarget, e.target.value)
            }}
            onKeyDown={handleKeyDown}
          />
          <button
            type="submit"
            className="auth-submit chat-send-btn"
            disabled={sending || !input.trim()}
          >
            {sending ? <Loader2 size={17} className="chat-spin" /> : <Send size={17} />}
            <span>{sending ? 'Enviando…' : 'Enviar'}</span>
          </button>
        </form>

        <div className="chat-footnote">
          <span>Enter para enviar · Shift + Enter para salto de línea</span>
          <span>
            {input.length} / {maxLength} caracteres
          </span>
        </div>
      </div>
    </section>
  )
}
