import { LEGAL_UPDATED_AT, PRIVACY_VERSION, TERMS_VERSION } from '../../data/legal'
import type { Route } from '../../routes/navigation'
import Brand from './Brand'

export default function SiteFooter({
 onNavigate,
}: {
 onNavigate: (route: Route) => void
}) {
 return (
  <footer className="site-footer" aria-label="Información legal e institucional">
   <div className="site-footer__brand">
    <Brand />
    <p className="site-footer__note">
     Plataforma educativa para explorar hardware, evaluar compatibilidad y calcular presupuestos propios en COP. No es tienda virtual ni entidad financiera.
    </p>
   </div>
   <div className="site-footer__links">
    <a
     href="#/terms"
     onClick={(e) => {
      e.preventDefault()
      onNavigate('terms')
     }}
    >
     Términos y condiciones (v{TERMS_VERSION})
    </a>
    <a
     href="#/privacy"
     onClick={(e) => {
      e.preventDefault()
      onNavigate('privacy')
     }}
    >
     Política de privacidad (v{PRIVACY_VERSION})
    </a>
    <a
     href="#/privacy#actualizaciones-contacto"
     onClick={(e) => {
      e.preventDefault()
      onNavigate('privacy')
     }}
    >
     Contacto y derechos · Act. {LEGAL_UPDATED_AT}
    </a>
   </div>
  </footer>
 )
}
