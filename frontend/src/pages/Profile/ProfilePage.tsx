import { useState, type FormEvent } from 'react'
import { FileCheck2, Heart, Save, ShieldCheck, UserRound } from 'lucide-react'
import ComponentCard from '../../components/catalog/ComponentCard'
import PasswordChangeForm from './PasswordChangeForm'
import EmailChangeForm from './EmailChangeForm'
import GooglePasswordSetup from './GooglePasswordSetup'
import TwoFactorSettings from './TwoFactorSettings'
import { LEGAL_CONTROLLER_SUMMARY, LEGAL_UPDATED_AT, PRIVACY_VERSION, TERMS_VERSION } from '../../data/legal'
import type { Route } from '../../routes/navigation'
import type { LegalConsentStatus } from '../../services/api'
import { acceptLegalConsent, toDemoUser, updateProfile } from '../../services/auth'
import type { DemoUser, SavedAction, SavedComponent } from '../../types/auth'
import type { CatalogComponent } from '../../types/hardware'
import './profile.css'

type Props = {
 user: DemoUser
 favorites: CatalogComponent[]
 saved: Record<string, SavedComponent>
 loading: boolean
 error: string
 legalStatus: LegalConsentStatus | null
 onLegalAccepted: (next: LegalConsentStatus) => void
 onNavigate: (route: Route) => void
 onRetry: () => void
 onUser: (user: DemoUser) => void
 onOpen: (id: string) => void
 onSave: (action: SavedAction, id: string) => void
}

export default function ProfilePage({
 user,
 favorites,
 saved,
 loading,
 error,
 legalStatus,
 onLegalAccepted,
 onNavigate,
 onRetry,
 onUser,
 onOpen,
 onSave,
}: Props) {
 const [name, setName] = useState(user.username)
 const [busy, setBusy] = useState(false)
 const [message, setMessage] = useState('')
 const [errorMessage, setErrorMessage] = useState('')

 const [acceptTerms, setAcceptTerms] = useState(false)
 const [acceptPrivacy, setAcceptPrivacy] = useState(false)
 const [legalBusy, setLegalBusy] = useState(false)
 const [legalError, setLegalError] = useState('')
 const [legalNotice, setLegalNotice] = useState('')

 async function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault()
  const next = name.trim()
  if (next.length < 2 || next.length > 80) {
   setErrorMessage('Escribe un nombre de entre 2 y 80 caracteres.')
   return
  }
  setBusy(true)
  setMessage('')
  setErrorMessage('')
  try {
   const result = await updateProfile(next)
   onUser(result.user)
   setName(result.user.username)
   setMessage('Perfil actualizado.')
  } catch (err) {
   setErrorMessage(err instanceof Error ? err.message : 'No se pudo actualizar el perfil.')
  } finally {
   setBusy(false)
  }
 }

 async function submitLegalConsent(event: FormEvent<HTMLFormElement>) {
  event.preventDefault()
  setLegalError('')
  setLegalNotice('')
  if (!acceptTerms || !acceptPrivacy) {
   setLegalError('Marca ambas casillas para registrar tu aceptación vigente.')
   return
  }
  setLegalBusy(true)
  try {
   const updated = await acceptLegalConsent(true, true)
   onLegalAccepted(updated)
   setAcceptTerms(false)
   setAcceptPrivacy(false)
   setLegalNotice('Consentimiento registrado en la sesión actual.')
  } catch (err) {
   setLegalError(err instanceof Error ? err.message : 'No se pudo registrar la aceptación.')
  } finally {
   setLegalBusy(false)
  }
 }

 const hasGoogleSetupHash = window.location.hash.includes('google_setup')
 const showGoogleSetup = user.hasPassword === false || hasGoogleSetupHash
 const showPasswordForms = user.hasPassword !== false

 return (
  <main className="catalog-main profile-main">
   <div className="auth-step"><span /> TU CUENTA / PCDEX</div>
   <h1>Mi perfil<span>.</span></h1>
   <p className="muted">Administra tu cuenta, consulta tus documentos legales y encuentra tus componentes favoritos.</p>

   <section className="panel p-6 profile-card">
    <h2><UserRound size={20} /> Información personal</h2>
    <form onSubmit={submit}>
     <label className="module-field">
      Nombre
      <input value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} autoComplete="name" />
     </label>
     <label className="module-field">
      Correo electrónico
      <input value={user.email} readOnly type="email" />
     </label>
     <p className="muted">El correo identifica tu cuenta.</p>
     {errorMessage && <p className="field-error" role="alert">{errorMessage}</p>}
     {message && <p className="profile-success" role="status">{message}</p>}
     <button className="auth-submit profile-save" disabled={busy || name.trim() === user.username} type="submit">
      <Save size={16} />{busy ? 'Guardando…' : 'Guardar cambios'}
     </button>
    </form>
   </section>

   <section className="panel p-6 profile-card profile-legal" aria-labelledby="profile-legal-title">
    <h2 id="profile-legal-title"><ShieldCheck size={20} /> Privacidad y documentos legales</h2>
    <p className="muted">
     Documentos vigentes: Términos v{legalStatus?.termsVersion ?? TERMS_VERSION} y Política de Privacidad v{legalStatus?.privacyVersion ?? PRIVACY_VERSION} (actualizado {legalStatus?.updatedAt ?? LEGAL_UPDATED_AT}).
    </p>
    <div className="profile-legal-links">
     <a
      className="module-button"
      href="#/terms"
      onClick={(e) => {
       e.preventDefault()
       onNavigate('terms')
      }}
     >
      Consultar Términos y Condiciones
     </a>
     <a
      className="module-button"
      href="#/privacy"
      onClick={(e) => {
       e.preventDefault()
       onNavigate('privacy')
      }}
     >
      Consultar Política de Privacidad
     </a>
    </div>

    {legalStatus?.accepted ? (
     <div className="profile-legal-status accepted" role="status">
      <p><strong><FileCheck2 size={15} /> Consentimiento vigente registrado en esta sesión</strong></p>
      <p>Términos aceptados: v{legalStatus.acceptedTermsVersion} · Privacidad aceptada: v{legalStatus.acceptedPrivacyVersion}</p>
      {legalStatus.acceptedAt && <p>Fecha registrada por el servidor: {new Date(legalStatus.acceptedAt).toLocaleString('es-CO')}</p>}
      <p className="muted">{legalStatus.persistenceNote}</p>
     </div>
    ) : (
     <form className="profile-legal-pending" onSubmit={submitLegalConsent}>
      <p className="field-error" role="status">
       No hay un registro histórico de aceptación confirmado para tu cuenta en la sesión actual. Si ya usabas PCdex antes de esta actualización, revisa los documentos y registra tu aceptación expresa:
      </p>
      <div className="legal-consent-group">
       <label className="legal-consent-item">
        <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
        <span>
         He leído y acepto los{' '}
         <a href="#/terms" onClick={(e) => { e.preventDefault(); onNavigate('terms') }}>
          Términos y Condiciones de Uso de PCdex
         </a>.
        </span>
       </label>
       <label className="legal-consent-item">
        <input type="checkbox" checked={acceptPrivacy} onChange={(e) => setAcceptPrivacy(e.target.checked)} />
        <span>
         He leído la{' '}
         <a href="#/privacy" onClick={(e) => { e.preventDefault(); onNavigate('privacy') }}>
          Política de Privacidad
         </a>{' '}
         y autorizo el tratamiento de mis datos personales para las finalidades allí descritas.
        </span>
       </label>
      </div>
      {legalError && <p className="field-error" role="alert">{legalError}</p>}
      <button type="submit" className="auth-submit profile-save" disabled={legalBusy || !acceptTerms || !acceptPrivacy}>
       {legalBusy ? 'Registrando…' : 'Registrar mi aceptación'}
      </button>
     </form>
    )}
    {legalNotice && <p className="profile-success" role="status">{legalNotice}</p>}
    <p className="muted" style={{ marginTop: 12 }}>
     <strong>Canal de derechos (Ley 1581 de 2012):</strong> {LEGAL_CONTROLLER_SUMMARY.canalAtencion}
    </p>
   </section>

   <TwoFactorSettings user={user} onUser={(updated) => onUser(toDemoUser(updated))} />
   {showPasswordForms && (
    <>
     <PasswordChangeForm />
     <EmailChangeForm user={user} onUpdated={(updated) => onUser(toDemoUser(updated))} />
    </>
   )}
   {showGoogleSetup && <GooglePasswordSetup onUpdated={(updated) => onUser(toDemoUser(updated))} />}

   <section className="profile-favorites">
    <div className="catalog-results-heading">
     <h2><Heart size={20} /> Mis favoritos <span>{favorites.length}</span></h2>
    </div>
    {loading ? (
     <p className="muted" role="status">Cargando favoritos…</p>
    ) : error ? (
     <div className="catalog-empty">
      <p role="alert">{error}</p>
      <button type="button" onClick={onRetry}>Volver a intentar</button>
     </div>
    ) : favorites.length ? (
     <div className="catalog-grid">
      {favorites.map((item) => (
       <ComponentCard key={item.id} item={item} saved={saved[item.id]} onOpen={onOpen} onSave={onSave} />
      ))}
     </div>
    ) : (
     <div className="catalog-empty">
      <Heart size={36} />
      <h3>Aún no tienes favoritos</h3>
      <p>Guarda componentes desde el catálogo para encontrarlos aquí.</p>
     </div>
    )}
   </section>
  </main>
 )
}
