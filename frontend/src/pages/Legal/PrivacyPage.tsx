import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react'
import { LEGAL_CONTROLLER_SUMMARY, LEGAL_UPDATED_AT, PRIVACY_SECTIONS, PRIVACY_VERSION } from '../../data/legal'
import type { Route } from '../../routes/navigation'
import './legal.css'

export default function PrivacyPage({
 onNavigate,
 onBack,
}: {
 onNavigate: (route: Route) => void
 onBack?: () => void
}) {
 return (
  <main className="catalog-main legal-main">
   <header className="legal-header">
    <div className="auth-step"><span /> PCDEX / PROTECCIÓN DE DATOS PERSONALES</div>
    <h1>POLÍTICA DE PRIVACIDAD Y TRATAMIENTO DE <span>DATOS</span>.</h1>
    <div className="legal-meta">
     <span className="legal-badge"><ShieldCheck size={14} /> Versión {PRIVACY_VERSION}</span>
     <span className="legal-badge">Actualizado: {LEGAL_UPDATED_AT}</span>
     <span className="legal-badge">Ley 1581 de 2012 · Decreto 1074 de 2015</span>
    </div>
    <p className="muted">
     {LEGAL_CONTROLLER_SUMMARY.responsable} · {LEGAL_CONTROLLER_SUMMARY.referenciaNormativa}
    </p>
    <div className="legal-nav-actions">
     <button type="button" className="module-button" onClick={() => (onBack ? onBack() : onNavigate('home'))}>
      <ArrowLeft size={15} /> Volver
     </button>
     <button type="button" className="module-button" onClick={() => onNavigate('terms')}>
      <FileText size={15} /> Ver Términos y Condiciones
     </button>
    </div>
   </header>

   <div className="legal-note-banner" role="note">
    PCdex utiliza Google OAuth, Cloudflare Turnstile y Google Gemini según la configuración del servidor. Puedes consultar aquí qué información procesa cada proveedor y tus derechos como titular.
   </div>

   <div className="legal-sections" style={{ marginTop: 18 }}>
    {PRIVACY_SECTIONS.map((section) => (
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
