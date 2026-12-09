/* PCdex: Botón flotante permanente y ventana compacta del asistente IA para usuarios autenticados. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Bot } from 'lucide-react'
import type { ChatProfile, ChatRecommendationProposal } from '../../services/chat'
import type { DemoUser } from '../../types/auth'
import type { Build, CatalogComponent } from '../../types/hardware'
import ChatWorkspace from './ChatWorkspace'

interface ChatFloatingWidgetProps {
  open: boolean
  onToggle: () => void
  onClose: () => void
  onExpandPage: () => void
  onOpenBuilder: () => void
  onRequireLogin: () => void
  user: DemoUser
  items: CatalogComponent[]
  selection: Build['selection']
  budget: number
  profile: ChatProfile
  activeConversationId: string | null
  onActiveConversationChange: (id: string | null) => void
  onApplyProposal: (proposal: ChatRecommendationProposal) => void
}

export default function ChatFloatingWidget({
  open,
  onToggle,
  onClose,
  onExpandPage,
  onOpenBuilder,
  onRequireLogin,
  user,
  items,
  selection,
  budget,
  profile,
  activeConversationId,
  onActiveConversationChange,
  onApplyProposal,
}: ChatFloatingWidgetProps) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const closeWidget = useCallback(() => {
    setDrawerOpen(false)
    onClose()
    requestAnimationFrame(() => triggerRef.current?.focus())
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (drawerOpen && window.innerWidth < 1024) {
        setDrawerOpen(false)
        return
      }
      closeWidget()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closeWidget, drawerOpen, open])

  return (
    <div className="chat-floating-root">
      {open && (
        <div
          className={`chat-floating-panel${drawerOpen ? ' has-history' : ''}`}
          role="dialog"
          aria-modal="false"
          aria-label="Asistente IA de PCdex"
        >
          <ChatWorkspace
            mode="floating"
            user={user}
            items={items}
            selection={selection}
            budget={budget}
            profile={profile}
            activeConversationId={activeConversationId}
            onActiveConversationChange={onActiveConversationChange}
            onRequireLogin={onRequireLogin}
            onApplyProposal={onApplyProposal}
            drawerOpen={drawerOpen}
            onDrawerOpenChange={setDrawerOpen}
            onOpenBuilder={() => {
              closeWidget()
              onOpenBuilder()
            }}
            onExpandPage={() => {
              closeWidget()
              onExpandPage()
            }}
            onMinimize={closeWidget}
          />
        </div>
      )}

      {!open && (
        <button
          ref={triggerRef}
          type="button"
          className="chat-floating-trigger"
          aria-label="Asistente IA de PCdex"
          aria-expanded={open}
          title="Asistente IA de PCdex"
          onClick={onToggle}
        >
          <span className="chat-floating-dot" aria-hidden="true" />
          <Bot size={20} aria-hidden="true" />
          <span className="chat-floating-label">Asistente IA</span>
        </button>
      )}
    </div>
  )
}
