import { api } from './api'
import type { CatalogComponent } from '../types/hardware'

export type ChatProfile = 'gaming' | 'estudio' | 'trabajo' | 'oficina' | 'diseño'

export interface ChatStatusResponse {
  configured: boolean
  provider: string | null
  model: string | null
  requiredEnvVars: string[]
  maxMessageLength: number
  authenticated: boolean
}

export interface ChatConversationIntent {
  userName: string | null
  budgetCop: number | null
  profile: ChatProfile | null
  wantsDedicatedGpu: boolean | null
  preferences: string[]
  restrictions: string[]
  activeProposalVersion: number
}

export interface ChatProposalComponent {
  id: string
  category: string
  categoryLabel: string
  name: string
  brand: string
  estimatedPrice: number | null
  priceKind: 'DEMO' | 'ESTIMATED'
  keySpecs: string[]
  reason: string
}

export interface ChatProposalAlternative {
  title: string
  totalCost: number
  deficit: number
  compatibilityStatus: 'COMPATIBLE' | 'INCOMPATIBLE' | 'UNVERIFIED'
  components: ChatProposalComponent[]
  note: string
}

export type ChatProposalStatus = 'VALID' | 'INSUFFICIENT_BUDGET' | 'INCOMPATIBLE' | 'UNVERIFIED'

export interface ChatRecommendationProposal {
  version: number
  title: string
  profile: ChatProfile
  requestedBudget: number | null
  totalCost: number | null
  remainingBudget: number | null
  usesIntegratedGraphics: boolean
  status: ChatProposalStatus
  compatibilityStatus: 'COMPATIBLE' | 'INCOMPATIBLE' | 'UNVERIFIED'
  canLoadInBuilder: boolean
  loadDisabledReason: string | null
  components: ChatProposalComponent[]
  compatibilityChecks: Array<{ rule: string; status: 'COMPATIBLE' | 'INCOMPATIBLE' | 'UNVERIFIED'; message: string }>
  warnings: string[]
  technicalJustification: string
  externalCostsNotice: string
  minimumViableAlternative?: ChatProposalAlternative | null
}

export interface ChatMessageItem {
  id: string
  role: 'user' | 'assistant'
  content: string
  provider: string | null
  model: string | null
  createdAt: string
  proposal?: ChatRecommendationProposal | null
}

export interface ChatConversationSummary {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  messageCount: number
  lastMessagePreview: string | null
}

export interface ChatConversationDetail {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  messages: ChatMessageItem[]
  intent?: ChatConversationIntent | null
  activeProposal?: ChatRecommendationProposal | null
}

export interface ChatSendPayload {
  conversationId?: string
  message: string
  context?: {
    componentIds?: string[]
    budget?: number
    profile?: ChatProfile
  }
}

export interface ChatSendResponse {
  conversation: ChatConversationDetail
  reply: {
    role: 'assistant'
    content: string
    provider: string
    model: string
  }
  proposal: ChatRecommendationProposal | null
  intent: ChatConversationIntent
  grounding: {
    catalogCount: number
    detectedBudget: number | null
    detectedProfile: string | null
    evaluatedSelectionCount: number
    recommendedBuildIds: string[]
    proposalVersion?: number
    proposalStatus?: ChatProposalStatus | null
    canLoadInBuilder?: boolean
    outputGuarded?: boolean
  }
}

export const getChatStatus = (signal?: AbortSignal) =>
  api<ChatStatusResponse>('/api/chat/status', 'GET', undefined, signal)

export const listChatConversations = (signal?: AbortSignal) =>
  api<ChatConversationSummary[]>('/api/chat/conversations', 'GET', undefined, signal)

export const createChatConversation = (title?: string) =>
  api<ChatConversationSummary>('/api/chat/conversations', 'POST', title ? { title } : {})

export const getChatConversation = (id: string, signal?: AbortSignal) =>
  api<ChatConversationDetail>(`/api/chat/conversations/${encodeURIComponent(id)}`, 'GET', undefined, signal)

export const deleteChatConversation = (id: string) =>
  api<{ deleted: true; id: string }>(`/api/chat/conversations/${encodeURIComponent(id)}`, 'DELETE')

export const sendChatMessage = (payload: ChatSendPayload) => {
  const path = payload.conversationId
    ? `/api/chat/conversations/${encodeURIComponent(payload.conversationId)}/messages`
    : '/api/chat/messages'
  return api<ChatSendResponse>(path, 'POST', {
    message: payload.message,
    ...(payload.context ? { context: payload.context } : {}),
  })
}

export function formatCopCurrency(value: number) {
  return `${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(value)} COP`
}

export function buildContextFromSelection(
  selection: Record<string, string | undefined>,
  items: CatalogComponent[],
  budget: number,
  profile?: ChatProfile,
) {
  const validIds = new Set(items.map(item => item.id))
  const componentIds = Object.values(selection).filter((id): id is string => typeof id === 'string' && validIds.has(id))
  // Solo adjuntar presupuesto/perfil del constructor cuando existen piezas seleccionadas, para no contaminar consultas libres del chat.
  if (!componentIds.length) return undefined
  return {
    componentIds,
    ...(Number.isFinite(budget) && budget > 0 ? { budget } : {}),
    ...(profile ? { profile } : {}),
  }
}
