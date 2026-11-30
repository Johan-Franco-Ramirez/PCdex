/* PCdex: Tarjeta estructurada y validada de recomendación de PC generada por el backend. */
import { AlertTriangle, CheckCircle2, Cpu, Layers, ShieldAlert, XCircle } from 'lucide-react'
import { ComponentImage } from '../../components/catalog/ComponentImage'
import { formatCopCurrency, type ChatRecommendationProposal } from '../../services/chat'

interface ProposalCardProps {
  proposal: ChatRecommendationProposal
  isActiveLatest: boolean
  disabled?: boolean
  onLoadInBuilder?: (proposal: ChatRecommendationProposal) => void
}

function statusBadge(proposal: ChatRecommendationProposal): { label: string; tone: 'ok' | 'warn' | 'err' } {
  if (proposal.status === 'VALID' && proposal.compatibilityStatus === 'COMPATIBLE') {
    return { label: 'COMPATIBLE Y VERIFICADO', tone: 'ok' }
  }
  if (proposal.status === 'INCOMPATIBLE' || proposal.compatibilityStatus === 'INCOMPATIBLE') {
    return { label: 'INCOMPATIBLE', tone: 'err' }
  }
  if (proposal.status === 'INSUFFICIENT_BUDGET') {
    return { label: 'PRESUPUESTO INSUFICIENTE', tone: 'warn' }
  }
  return { label: 'NO VERIFICADO', tone: 'warn' }
}

export default function ProposalCard({ proposal, isActiveLatest, disabled, onLoadInBuilder }: ProposalCardProps) {
  const badge = statusBadge(proposal)
  const canClickLoad = Boolean(proposal.canLoadInBuilder && isActiveLatest && onLoadInBuilder && !disabled)
  const effectiveDisableReason = !isActiveLatest
    ? 'Propuesta reemplazada por restricciones más recientes en la conversación.'
    : proposal.loadDisabledReason

  return (
    <section
      className={`chat-proposal-card ${!isActiveLatest ? 'superseded' : ''}`}
      aria-label={`Propuesta técnica ${proposal.title}`}
    >
      <div className="chat-proposal-head">
        <div>
          <span className="chat-proposal-kicker">
            <Cpu size={13} /> {proposal.profile.toUpperCase()} · PROPUESTA v{proposal.version}
          </span>
          <h3>{proposal.title}</h3>
        </div>
        <span className={`chat-proposal-badge ${badge.tone}`}>
          {badge.tone === 'ok' ? <CheckCircle2 size={13} /> : badge.tone === 'err' ? <XCircle size={13} /> : <AlertTriangle size={13} />}
          {badge.label}
        </span>
      </div>

      <div className="chat-proposal-metrics">
        <div>
          <span>PRESUPUESTO</span>
          <strong>{proposal.requestedBudget !== null ? formatCopCurrency(proposal.requestedBudget) : 'No definido'}</strong>
        </div>
        <div>
          <span>COSTO TOTAL</span>
          <strong>{proposal.totalCost !== null ? formatCopCurrency(proposal.totalCost) : 'No viable'}</strong>
        </div>
        <div>
          <span>{proposal.minimumViableAlternative ? 'DÉFICIT MÍNIMO' : 'SALDO RESTANTE'}</span>
          <strong>
            {proposal.minimumViableAlternative
              ? `+${formatCopCurrency(proposal.minimumViableAlternative.deficit)}`
              : proposal.remainingBudget !== null
                ? formatCopCurrency(proposal.remainingBudget)
                : 'N/D'}
          </strong>
        </div>
      </div>

      <p className="chat-proposal-justification">{proposal.technicalJustification}</p>

      {proposal.components.length > 0 && (
        <ul className="chat-proposal-list">
          {proposal.components.map(component => (
            <li key={component.id}>
              <ComponentImage item={{ id: component.id, name: component.name }} variant="thumb" />
              <div className="chat-proposal-item-main">
                <span className="chat-proposal-cat">{component.categoryLabel}</span>
                <strong>{component.name}</strong>
                {component.keySpecs.length > 0 && (
                  <small>{component.keySpecs.join(' · ')}</small>
                )}
                <small className="chat-proposal-reason">{component.reason}</small>
              </div>
              <span className="chat-proposal-price">
                {component.estimatedPrice !== null ? formatCopCurrency(component.estimatedPrice) : 'Sin precio'}
              </span>
            </li>
          ))}
        </ul>
      )}

      {proposal.minimumViableAlternative && (
        <div className="chat-proposal-alt">
          <div className="chat-proposal-alt-head">
            <ShieldAlert size={15} />
            <strong>{proposal.minimumViableAlternative.title}</strong>
            <span>{formatCopCurrency(proposal.minimumViableAlternative.totalCost)}</span>
          </div>
          <p>{proposal.minimumViableAlternative.note}</p>
          <ul className="chat-proposal-list compact">
            {proposal.minimumViableAlternative.components.map(component => (
              <li key={component.id}>
                <ComponentImage item={{ id: component.id, name: component.name }} variant="thumb" />
                <div className="chat-proposal-item-main">
                  <span className="chat-proposal-cat">{component.categoryLabel}</span>
                  <strong>{component.name}</strong>
                </div>
                <span className="chat-proposal-price">
                  {component.estimatedPrice !== null ? formatCopCurrency(component.estimatedPrice) : 'Sin precio'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {proposal.warnings.length > 0 && (
        <div className="chat-proposal-warnings">
          {proposal.warnings.map((warning, index) => (
            <p key={index}>• {warning}</p>
          ))}
        </div>
      )}

      {proposal.compatibilityChecks.length > 0 && (
        <details className="chat-proposal-checks">
          <summary>Ver {proposal.compatibilityChecks.length} reglas técnicas verificadas</summary>
          <ul>
            {proposal.compatibilityChecks.map((check, idx) => (
              <li key={`${check.rule}-${idx}`}>
                <strong>[{check.status}] {check.rule}:</strong> {check.message}
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="chat-proposal-note">{proposal.externalCostsNotice}</p>

      <div className="chat-proposal-actions">
        <button
          type="button"
          className="module-button chat-proposal-load-btn"
          disabled={!canClickLoad}
          onClick={() => canClickLoad && onLoadInBuilder?.(proposal)}
        >
          <Layers size={15} />
          {!isActiveLatest
            ? 'Propuesta anterior reemplazada'
            : proposal.canLoadInBuilder
              ? 'Cargar recomendación en el constructor'
              : 'Carga no disponible para esta propuesta'}
        </button>
        {!canClickLoad && effectiveDisableReason && (
          <small className="chat-proposal-disabled-reason">{effectiveDisableReason}</small>
        )}
      </div>
    </section>
  )
}
