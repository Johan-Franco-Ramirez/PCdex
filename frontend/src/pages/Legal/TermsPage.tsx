import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react'
import { LEGAL_UPDATED_AT, TERMS_SECTIONS, TERMS_VERSION } from '../../data/legal'
import type { Route } from '../../routes/navigation'
import './legal.css'

export default function TermsPage({
 onNavigate,
 onBack,
}: {
 onNavigate: (route: Route) => void
 onBack?: () => void
}) {
 return (
  <main className="catalog-main legal-main">
   <header className="legal-header">
    <div className="auth-step"><span /> PCDEX / DOCUMENTACIÓN LEGAL</div>
    <h1>TÉRMINOS Y CONDICIONES DE USO DE <span>PCDEX</span>.</h1>
    <div className="legal-meta">
     <span className="legal-badge"><FileText size={14} /> Versión {TERMS_VERSION}</span>
     <span className="legal-badge">Actualizado: {LEGAL_UPDATED_AT}</span>
    </div>
    <p className="muted">
     Documento público de consulta informativa sobre la naturaleza educativa, reglas de uso, presupuestos orientativos y alcance de PCdex.
    </p>
    <div className="legal-nav-actions">
     <button type="button" className="module-button" onClick={() => (onBack ? onBack() : onNavigate('home'))}>
      <ArrowLeft size={15} /> Volver
     </button>
     <button type="button" className="module-button" onClick={() => onNavigate('privacy')}>
      <ShieldCheck size={15} /> Ver Política de Privacidad
     </button>
    </div>
   </header>

   <div className="legal-note-banner" role="note">
    PCdex no concede préstamos, no ofrece financiación, no es una tienda virtual y no procesa pagos, ventas, pedidos ni envíos.
   </div>

   <div className="legal-sections" style={{ marginTop: 18 }}>
    {TERMS_SECTIONS.map((section) => (
     <article key={section.id} id={section.id} className="legal-card">
      <h2>{section.title}</h2>
      {section.paragraphs.map((text, index) => (
       <p key={index}>{text}</p>
      ))}
      {section.bullets && (
       <ul>
        {section.bullets.map((bullet, index) => (
         <li key={index}>{bullet}</li>
        ))}
       </ul>
      )}
     </article>
    ))}
   </div>
  </main>
 )
}
