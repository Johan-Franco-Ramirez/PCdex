/* PCdex: Comparte el formulario de acceso, registro, segundo factor, consentimiento legal y recuperación. */
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import Brand from '../../components/layout/Brand'
import type { Route } from '../../routes/navigation'
import type { RegisterFormDraft } from '../../types/auth'
import { api, session, type AuthUser, type LegalConsentStatus, type PendingGoogleConsent } from '../../services/api'
import { completeGoogleRegistration } from '../../services/auth'
import TurnstileWidget from './TurnstileWidget'
import GoogleChallengeButton from './GoogleChallengeButton'

type AuthView = 'login' | 'request-reset' | 'reset' | 'google-consent'

const EMPTY_DRAFT: RegisterFormDraft = {
 username: '',
 email: '',
 emailCode: '',
 acceptTerms: false,
 acceptPrivacy: false,
}

/** Procesa acceso, registro, verificación, consentimiento legal y cambio de contraseña. */
export default function AuthForm({
 mode,
 onSuccess,
 navigate,
 registerDraft,
 onRegisterDraftChange,
}: {
 mode: 'login' | 'register'
 onSuccess: (user: AuthUser, legal?: LegalConsentStatus) => void
 navigate: (route: Route) => void
 registerDraft?: RegisterFormDraft
 onRegisterDraftChange?: (draft: RegisterFormDraft) => void
}) {
 const register = mode === 'register'
 const initialParams = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
 const initialResetToken = initialParams.get('reset_token') ?? ''
 const initialGoogleConsent = !register && initialParams.get('google_consent') === '1'
 const [authView, setAuthView] = useState<AuthView>(
  initialResetToken && !register ? 'reset' : initialGoogleConsent ? 'google-consent' : 'login',
 )
 const [resetToken, setResetToken] = useState(initialResetToken)
 const [username, setUsername] = useState(() => (register ? registerDraft?.username ?? '' : ''))
 const [email, setEmail] = useState(() => (register ? registerDraft?.email ?? '' : ''))
 const [password, setPassword] = useState('')
 const [confirmation, setConfirmation] = useState('')
 const [visible, setVisible] = useState(false)
 const [error, setError] = useState(() => {
  const code = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('google_error')
  const messages: Record<string, string> = {
   no_configurado: 'El acceso con Google aún no está configurado.',
   solicitud_invalida: 'La solicitud de Google venció o no es válida. Inténtalo de nuevo.',
   cancelado: 'No se completó el acceso con Google.',
   cuenta_existente: 'Ya existe una cuenta con este correo. Inicia sesión con su contraseña; la vinculación con Google aún no está disponible.',
   captcha_requerido: 'Completa la verificación de seguridad antes de continuar con Google.',
   admin_requiere_acceso: 'Para mantener el segundo factor, la administración debe iniciar sesión con contraseña y su código.',
   fallo: 'No se pudo completar el acceso con Google. Inténtalo de nuevo.',
  }
  return code ? messages[code] ?? messages.fallo : ''
 })
 const [busy, setBusy] = useState(false)
 const [pending, setPending] = useState(false)
 const [secret, setSecret] = useState('')
 const [uri, setUri] = useState('')
 const [code, setCode] = useState('')
 const [emailCode, setEmailCode] = useState(() => (register ? registerDraft?.emailCode ?? '' : ''))
 const [codeNotice, setCodeNotice] = useState('')
 const [sendingCode, setSendingCode] = useState(false)
 const [emailRequired, setEmailRequired] = useState(false)
 const [recoveryNotice, setRecoveryNotice] = useState('')
 const [captcha, setCaptcha] = useState<{ enabled: boolean; required: boolean; siteKey: string | null } | null>(null)
 const [captchaToken, setCaptchaToken] = useState('')
 const [captchaError, setCaptchaError] = useState('')
 const [captchaWidgetVersion, setCaptchaWidgetVersion] = useState(0)
 const [googleChallengeOpen, setGoogleChallengeOpen] = useState(false)
 const [registerCaptchaVerifiedEmail, setRegisterCaptchaVerifiedEmail] = useState('')
 const [acceptTerms, setAcceptTerms] = useState(() => (register ? registerDraft?.acceptTerms ?? false : false))
 const [acceptPrivacy, setAcceptPrivacy] = useState(() => (register ? registerDraft?.acceptPrivacy ?? false : false))
 const [pendingGoogle, setPendingGoogle] = useState<PendingGoogleConsent | null>(null)
 const submitLockRef = useRef(false)
 const codeLockRef = useRef(false)

 const syncRegisterDraft = useCallback(
  (patch: Partial<RegisterFormDraft>) => {
   if (!register || !onRegisterDraftChange) return
   onRegisterDraftChange({
    username: patch.username ?? username,
    email: patch.email ?? email,
    emailCode: patch.emailCode ?? emailCode,
    acceptTerms: patch.acceptTerms ?? acceptTerms,
    acceptPrivacy: patch.acceptPrivacy ?? acceptPrivacy,
   })
  },
  [acceptPrivacy, acceptTerms, email, emailCode, onRegisterDraftChange, register, username],
 )

 useEffect(() => {
  let active = true
  void api<{ enabled: boolean; required: boolean; siteKey: string | null }>('/api/auth/captcha/config')
   .then((config) => { if (active) setCaptcha(config) })
   .catch(() => { if (active) setCaptcha({ enabled: false, required: true, siteKey: null }) })
  return () => { active = false }
 }, [])

 const receiveCaptchaToken = useCallback((token: string) => setCaptchaToken(token), [])
 const showCaptchaError = useCallback((message: string) => setCaptchaError(message), [])
 const captchaAction = register ? 'register' : authView === 'login' ? 'login' : 'recovery'
 const normalizedEmail = email.trim().toLowerCase()
 const registerCaptchaPreverified = register && emailRequired && Boolean(registerCaptchaVerifiedEmail) && registerCaptchaVerifiedEmail === normalizedEmail

 function checkCaptcha() {
  if (registerCaptchaPreverified) return
  if (captcha === null) throw new Error('Espera a que se compruebe la configuración del CAPTCHA.')
  if (captcha.required && (!captcha.enabled || !captcha.siteKey)) throw new Error('La verificación de seguridad no está disponible.')
  if (captcha.enabled && !captchaToken) throw new Error('Completa la verificación de seguridad para continuar.')
 }

 function refreshCaptcha() {
  setCaptchaToken('')
  setCaptchaWidgetVersion((value) => value + 1)
 }

 useEffect(() => {
  let active = true
  void session()
   .then(async (data) => {
    if (!active) return
    setEmailRequired(data.emailVerificationRequired === true)
    if (data.pendingTotp) {
     setPending(true)
     if (data.pendingTotpNeedsSetup) {
      const enrollment = await api<{ secret: string; uri: string }>('/api/auth/totp/setup', 'POST', {})
      if (active) { setSecret(enrollment.secret); setUri(enrollment.uri) }
     }
     return
    }
    if (!register && data.pendingGoogleConsent) {
     setPendingGoogle(data.pendingGoogleConsent)
     setAuthView('google-consent')
    } else if (!register && initialGoogleConsent) {
     setAuthView('login')
     setError('La autorización pendiente de Google venció o no está disponible. Inténtalo de nuevo.')
    }
   })
   .catch(() => { if (active) setError('No se pudo comprobar la configuración del registro.') })
  return () => { active = false }
 }, [initialGoogleConsent, register])

 async function sendCode() {
  if (codeLockRef.current || sendingCode) return
  codeLockRef.current = true
  setError(''); setCodeNotice(''); setSendingCode(true)
  let tokenSent = false
  try {
   checkCaptcha()
   tokenSent = Boolean(captchaToken)
   const result = await api<{ message?: string; captchaVerifiedForRegister?: boolean }>('/api/auth/verification/email', 'POST', {
    email,
    ...(captchaToken ? { captchaToken } : {}),
   })
   if (result.captchaVerifiedForRegister && normalizedEmail) {
    setRegisterCaptchaVerifiedEmail(normalizedEmail)
    setCaptchaToken('')
   }
   setCodeNotice('Si el correo puede registrarse, recibirás un código. Revisa tu bandeja y correo no deseado.')
  } catch (e) {
   setError(e instanceof Error ? e.message : 'No se pudo enviar el código.')
   if (tokenSent) refreshCaptcha()
  } finally {
   codeLockRef.current = false
   setSendingCode(false)
  }
 }

 async function submit(event: FormEvent) {
  event.preventDefault()
  if (submitLockRef.current || busy) return
  submitLockRef.current = true
  setError(''); setRecoveryNotice(''); setBusy(true)
  let tokenSent = false
  let enteredPending = false
  try {
   if (authView === 'google-consent') {
    if (!acceptTerms) throw new Error('Debes aceptar los Términos y Condiciones de Uso de PCdex.')
    if (!acceptPrivacy) throw new Error('Debes autorizar la Política de Privacidad para completar tu registro.')
    const googleResult = await completeGoogleRegistration(true, true)
    if (googleResult.pendingTotp) {
     enteredPending = true
     setPending(true)
     setPendingGoogle(null)
     if (googleResult.pendingTotpNeedsSetup) {
      const enrollment = await api<{ secret: string; uri: string }>('/api/auth/totp/setup', 'POST', {})
      setSecret(enrollment.secret)
      setUri(enrollment.uri)
     }
    } else if (googleResult.user) {
     setPendingGoogle(null)
     onSuccess(googleResult.user, googleResult.legal)
    }
    return
   }

   if (register) {
    if (!acceptTerms) throw new Error('Debes leer y aceptar los Términos y Condiciones de Uso de PCdex.')
    if (!acceptPrivacy) throw new Error('Debes leer la Política de Privacidad y autorizar el tratamiento de tus datos personales.')
   }

   if (!pending) checkCaptcha()

   if (authView === 'request-reset') {
    tokenSent = Boolean(captchaToken)
    const result = await api<{ message: string }>('/api/auth/password-reset/request', 'POST', {
     email: email.trim(),
     ...(captchaToken ? { captchaToken } : {}),
    })
    setRecoveryNotice(result.message)
    return
   }

   if (authView === 'reset') {
    if (!/\S/u.test(password)) throw new Error('La contraseña no puede contener solo espacios.')
    if (password !== confirmation) throw new Error('Las contraseñas no coinciden.')
    tokenSent = Boolean(captchaToken)
    await api('/api/auth/password-reset/confirm', 'POST', {
     token: resetToken,
     newPassword: password,
     ...(captchaToken ? { captchaToken } : {}),
    })
    setPassword(''); setConfirmation(''); setResetToken(''); setAuthView('login')
    window.location.hash = '#/login'
    setRecoveryNotice('Tu contraseña cambió. Ya puedes iniciar sesión.')
    return
   }

   if (pending) {
    const result = await api<{ user: AuthUser }>('/api/auth/totp/verify', 'POST', { code })
    onSuccess(result.user)
    return
   }

   if (register && !/\S/u.test(password)) throw new Error('La contraseña no puede contener solo espacios.')
   if (register && password !== confirmation) throw new Error('Las contraseñas no coinciden.')
   tokenSent = !registerCaptchaPreverified && Boolean(captchaToken)

   const result = await api<{ user?: AuthUser; legal?: LegalConsentStatus; requiresTotp?: boolean; needsSetup?: boolean }>(
    `/api/auth/${register ? 'register' : 'login'}`,
    'POST',
    {
     email,
     password,
     ...(register
      ? {
         username,
         acceptTerms,
         acceptPrivacy,
         ...(emailRequired ? { codigo: emailCode } : {}),
        }
      : {}),
     ...(!registerCaptchaPreverified && captchaToken ? { captchaToken } : {}),
    },
   )

   setPassword(''); setConfirmation(''); setCaptchaToken(''); setRegisterCaptchaVerifiedEmail('')
   if (register) {
    setAcceptTerms(false); setAcceptPrivacy(false)
    onRegisterDraftChange?.(EMPTY_DRAFT)
   }

   if (result.requiresTotp) {
    enteredPending = true
    setPending(true)
    if (result.needsSetup) {
     const enrollment = await api<{ secret: string; uri: string }>('/api/auth/totp/setup', 'POST', {})
     setSecret(enrollment.secret); setUri(enrollment.uri)
    }
   } else if (result.user) {
    onSuccess(result.user, result.legal)
   }
  } catch (e) {
   setError(e instanceof Error ? e.message : 'Error de acceso.')
   if (registerCaptchaPreverified) setRegisterCaptchaVerifiedEmail('')
  } finally {
   submitLockRef.current = false
   setBusy(false)
   if (!pending && !enteredPending && tokenSent && authView !== 'google-consent') refreshCaptcha()
  }
 }

 function backToLogin() {
  setAuthView('login')
  setPendingGoogle(null)
  setResetToken('')
  setPassword('')
  setConfirmation('')
  setAcceptTerms(false)
  setAcceptPrivacy(false)
  setError('')
  setRecoveryNotice('')
  setGoogleChallengeOpen(false)
  refreshCaptcha()
  window.location.hash = '#/login'
 }

 const needsLegalConsent = register || (!pending && authView === 'google-consent')
 const recovery = authView === 'request-reset' || authView === 'reset'
 const googleConsentView = !pending && authView === 'google-consent'
 const title = pending
  ? 'Verifica tu acceso'
  : googleConsentView
   ? 'Acepta los términos legales'
   : authView === 'request-reset'
    ? 'Recupera tu cuenta'
    : authView === 'reset'
     ? 'Crea una contraseña nueva'
     : register
      ? 'Crea tu cuenta'
      : 'Bienvenido de nuevo'
 const intro = pending
  ? 'Introduce el código de seis dígitos de tu aplicación de autenticación.'
  : googleConsentView
   ? 'Tu cuenta de Google fue verificada. Antes de crear tu perfil en PCdex, revisa y acepta los documentos legales.'
   : recovery
    ? authView === 'reset'
      ? 'Elige una contraseña de entre 12 y 128 caracteres.'
      : 'Te enviaremos un enlace si existe una cuenta con contraseña asociada a ese correo.'
    : 'Tus configuraciones se guardan en tu cuenta.'
 const showFormTurnstile = !pending && !googleConsentView && !googleChallengeOpen && !registerCaptchaPreverified && Boolean(captcha?.enabled && captcha.siteKey)
 const captchaBlocksLogin = !pending && !googleConsentView && !registerCaptchaPreverified && (captcha === null || (captcha.required && !captcha.enabled) || (captcha.enabled && !captchaToken))
 const legalBlocksSubmit = needsLegalConsent && (!acceptTerms || !acceptPrivacy)

 return (
  <section className="auth-form-side">
   <a className="auth-back" href="#/home" onClick={(e) => { e.preventDefault(); navigate('home') }}>
    <ArrowLeft size={15} /> Seguir explorando
   </a>
   <div className="auth-mobile-brand"><Brand /></div>
   <div className="auth-form-container">
    <div className="auth-step"><span /> PCDEX / ACCESO SEGURO</div>
    <h1>{title}<span>.</span></h1>
    <p className="auth-intro">{intro}</p>
    {secret && (
     <div className="panel p-6">
      <h3>Configurar Google Authenticator</h3>
      <p>Añade una cuenta mediante clave de configuración. Guarda esta clave de forma privada; no se mostrará después de confirmar.</p>
      <code style={{ overflowWrap: 'anywhere' }}>{secret}</code>
      <p><a href={uri}>Abrir aplicación compatible</a></p>
     </div>
    )}
    <form onSubmit={submit}>
     {pending ? (
      <label className="module-field">
       Código de autenticación
       <input
        required
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
       />
      </label>
     ) : googleConsentView ? (
      <div className="auth-demo-note" style={{ display: 'grid', gap: 6 }}>
       <strong>CUENTA GOOGLE VERIFICADA</strong>
       <small>Nombre: {pendingGoogle?.name ?? 'Usuario Google'}</small>
       <small>Correo: {pendingGoogle?.email ?? 'Verificado en sesión'}</small>
      </div>
     ) : (
      <>
       {(authView === 'request-reset' || authView === 'login' || register) && (
        <>
         {register && (
          <label className="module-field">
           Nombre de usuario
           <input
            required
            maxLength={80}
            autoComplete="username"
            value={username}
            onChange={(e) => {
             const next = e.target.value
             setUsername(next)
             syncRegisterDraft({ username: next })
            }}
           />
          </label>
         )}
         <label className="module-field">
          Correo electrónico
          <input
           required
           type="email"
           autoComplete="email"
           maxLength={254}
           value={email}
           onChange={(e) => {
            const nextEmail = e.target.value
            setEmail(nextEmail)
            syncRegisterDraft({ email: nextEmail })
            if (registerCaptchaVerifiedEmail && nextEmail.trim().toLowerCase() !== registerCaptchaVerifiedEmail) {
             setRegisterCaptchaVerifiedEmail('')
            }
           }}
          />
         </label>
        </>
       )}
       {register && emailRequired && (
        <>
         <button
          type="button"
          className="module-button"
          disabled={sendingCode || !email.trim() || (!registerCaptchaPreverified && captchaBlocksLogin)}
          onClick={() => void sendCode()}
         >
          {sendingCode ? 'Enviando código…' : 'Enviar código al correo'}
         </button>
         {codeNotice && <p role="status" className="muted">{codeNotice}</p>}
         <label className="module-field">
          Código de verificación
          <input
           required
           inputMode="numeric"
           autoComplete="one-time-code"
           pattern="[0-9]{6}"
           maxLength={6}
           value={emailCode}
           onChange={(e) => {
            const nextCode = e.target.value
            setEmailCode(nextCode)
            syncRegisterDraft({ emailCode: nextCode })
           }}
          />
         </label>
        </>
       )}
       {(authView === 'reset' || authView === 'login' || register) && (
        <>
         <label className="module-field">
          {authView === 'reset' ? 'Nueva contraseña' : 'Contraseña'}
          <input
           required
           type={visible ? 'text' : 'password'}
           autoComplete={register || authView === 'reset' ? 'new-password' : 'current-password'}
           minLength={register || authView === 'reset' ? 12 : 8}
           maxLength={128}
           value={password}
           onChange={(e) => setPassword(e.target.value)}
          />
         </label>
         <button
          type="button"
          className="module-button"
          aria-label={visible ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
         >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />} {visible ? 'Ocultar' : 'Mostrar'}
         </button>
         <p className="muted">{register || authView === 'reset' ? 'Entre 12 y 128 caracteres.' : 'Usa la contraseña de tu cuenta.'}</p>
         {(register || authView === 'reset') && (
          <label className="module-field">
           Confirmar contraseña
           <input
            required
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
           />
          </label>
         )}
        </>
       )}
      </>
     )}

     {needsLegalConsent && (
      <div className="legal-consent-group" role="group" aria-label="Aceptación de documentos legales">
       <label className="legal-consent-item">
        <input
         type="checkbox"
         checked={acceptTerms}
         onChange={(e) => {
          const checked = e.target.checked
          setAcceptTerms(checked)
          syncRegisterDraft({ acceptTerms: checked })
         }}
        />
        <span>
         He leído y acepto los{' '}
         <a href="#/terms" onClick={(e) => { e.preventDefault(); navigate('terms') }}>
          Términos y Condiciones de Uso de PCdex
         </a>.
        </span>
       </label>
       <label className="legal-consent-item">
        <input
         type="checkbox"
         checked={acceptPrivacy}
         onChange={(e) => {
          const checked = e.target.checked
          setAcceptPrivacy(checked)
          syncRegisterDraft({ acceptPrivacy: checked })
         }}
        />
        <span>
         He leído la{' '}
         <a href="#/privacy" onClick={(e) => { e.preventDefault(); navigate('privacy') }}>
          Política de Privacidad
         </a>{' '}
         y autorizo el tratamiento de mis datos personales para las finalidades allí descritas.
        </span>
       </label>
      </div>
     )}

     {showFormTurnstile && (
      <TurnstileWidget
       key={`${captchaAction}-${captchaWidgetVersion}`}
       action={captchaAction}
       siteKey={captcha!.siteKey!}
       onToken={receiveCaptchaToken}
       onError={showCaptchaError}
      />
     )}
     {!pending && registerCaptchaPreverified && (
      <p role="status" className="muted">
       Verificación de seguridad completada para este correo; ya puedes crear tu cuenta sin repetir el CAPTCHA.
      </p>
     )}
     {!pending && !googleConsentView && captcha?.required && !captcha.enabled && (
      <p className="field-error" role="alert">El CAPTCHA es obligatorio, pero no está configurado en el servidor.</p>
     )}
     {!pending && !googleConsentView && !googleChallengeOpen && captchaError && (
      <p className="field-error" role="alert">{captchaError}</p>
     )}
     {error && <p className="field-error" role="alert">{error}</p>}
     {recoveryNotice && <p role="status" className="muted">{recoveryNotice}</p>}
     <button type="submit" className="auth-submit" disabled={busy || captchaBlocksLogin || googleChallengeOpen || legalBlocksSubmit}>
      {busy
       ? 'Procesando…'
       : pending
        ? 'Verificar código'
        : googleConsentView
         ? 'Confirmar y crear cuenta con Google'
         : authView === 'request-reset'
          ? 'Enviar enlace'
          : authView === 'reset'
           ? 'Guardar contraseña'
           : register
            ? 'Crear cuenta'
            : 'Iniciar sesión'}
      <ArrowRight size={18} />
     </button>
    </form>
    {!pending && authView === 'login' && (
     <GoogleChallengeButton
      open={googleChallengeOpen}
      onOpenChange={(open) => { setGoogleChallengeOpen(open); if (!open) refreshCaptcha() }}
      captchaConfig={captcha}
     />
    )}
    {pending ? (
     <button className="module-button" onClick={() => { setPending(false); setSecret(''); setUri(''); setCode('') }}>
      Volver al acceso
     </button>
    ) : googleConsentView || recovery ? (
     <button type="button" className="module-button mt-4" onClick={backToLogin}>
      Volver al inicio de sesión
     </button>
    ) : (
     <div className="auth-switch">
      {!register && (
       <button
        type="button"
        className="module-button"
        onClick={() => {
         setError(''); setRecoveryNotice(''); setGoogleChallengeOpen(false)
         setAuthView('request-reset'); refreshCaptcha()
        }}
       >
        ¿Olvidaste tu contraseña?
       </button>
      )}
      <button
       type="button"
       className="module-button"
       onClick={() => {
        setGoogleChallengeOpen(false)
        setRegisterCaptchaVerifiedEmail('')
        navigate(register ? 'login' : 'register')
       }}
      >
       {register ? 'Ya tengo una cuenta' : 'Crear una cuenta'}
      </button>
     </div>
    )}
    <div className="auth-session-note"><ShieldCheck size={14}/> Sesión protegida mediante cookie HttpOnly</div>
    <nav className="auth-legal-mini" aria-label="Documentos legales">
     <a href="#/terms" onClick={(e) => { e.preventDefault(); navigate('terms') }}>Términos y condiciones</a>
     <span aria-hidden="true">·</span>
     <a href="#/privacy" onClick={(e) => { e.preventDefault(); navigate('privacy') }}>Política de privacidad</a>
    </nav>
   </div>
  </section>
 )
}
