/* PCdex: Comparte el formulario de acceso, registro, segundo factor y recuperación. */
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import Brand from '../../components/layout/Brand'
import type { Route } from '../../routes/navigation'
import { api, session, type AuthUser } from '../../services/api'
import TurnstileWidget from './TurnstileWidget'

type AuthView = 'login' | 'request-reset' | 'reset'

/** Procesa acceso, registro, verificación y cambio de contraseña. */
export default function AuthForm({ mode, onSuccess, navigate }: { mode: 'login' | 'register'; onSuccess: (user: AuthUser) => void; navigate: (route: Route) => void }) {
 const register = mode === 'register'
 const initialResetToken = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('reset_token') ?? ''
 const [authView, setAuthView] = useState<AuthView>(initialResetToken && !register ? 'reset' : 'login')
 const [resetToken, setResetToken] = useState(initialResetToken)
 const [username, setUsername] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [confirmation, setConfirmation] = useState('')
 const [visible, setVisible] = useState(false)
 const [error, setError] = useState(() => {
  const code = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('google_error')
  const messages: Record<string, string> = {
   no_configurado: 'El acceso con Google aún no está configurado.',
   solicitud_invalida: 'La solicitud de Google venció o no es válida. Inténtalo de nuevo.',
   cancelado: 'No se completó el acceso con Google.',
   cuenta_existente: 'Ya existe una cuenta con este correo. Inicia sesión con su contraseña; la vinculación con Google aún no está disponible.',
   admin_requiere_acceso: 'Para mantener el segundo factor, la administración debe iniciar sesión con contraseña y su código.',
   fallo: 'No se pudo completar el acceso con Google. Inténtalo de nuevo.'
  }
  return code ? messages[code] ?? messages.fallo : ''
 })
 const [busy, setBusy] = useState(false), [pending, setPending] = useState(false), [secret, setSecret] = useState(''), [uri, setUri] = useState(''), [code, setCode] = useState('')
 const [emailCode, setEmailCode] = useState(''), [codeNotice, setCodeNotice] = useState(''), [sendingCode, setSendingCode] = useState(false)
 const [emailRequired, setEmailRequired] = useState(false)
 const [recoveryNotice, setRecoveryNotice] = useState('')
 const [captcha, setCaptcha] = useState<{ enabled: boolean; required: boolean; siteKey: string | null } | null>(register ? { enabled: false, required: false, siteKey: null } : null)
 const [captchaToken, setCaptchaToken] = useState(''), [captchaError, setCaptchaError] = useState('')
 const [captchaWidgetVersion, setCaptchaWidgetVersion] = useState(0)

 useEffect(() => {
  if (register || authView !== 'login') return
  let active = true
  void api<{ enabled: boolean; required: boolean; siteKey: string | null }>('/api/auth/captcha/config')
   .then(config => { if (active) setCaptcha(config) })
   .catch(() => { if (active) setCaptcha({ enabled: false, required: true, siteKey: null }) })
  return () => { active = false }
 }, [register, authView])
 const receiveCaptchaToken = useCallback((token: string) => setCaptchaToken(token), [])
 const showCaptchaError = useCallback((message: string) => setCaptchaError(message), [])

 useEffect(() => {
  let active = true
  void session().then(data => { if (active) { setEmailRequired(data.emailVerificationRequired === true); if (data.pendingTotp) setPending(true) } })
   .catch(() => { if (active) setError('No se pudo comprobar la configuración del registro.') })
  return () => { active = false }
 }, [])

 async function sendCode() {
  setError(''); setCodeNotice(''); setSendingCode(true)
  try {
   await api('/api/auth/verification/email', 'POST', { email })
   setCodeNotice('Si el correo puede registrarse, recibirás un código. Revisa tu bandeja y correo no deseado.')
  } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo enviar el código.') }
  finally { setSendingCode(false) }
 }

 async function submit(event: FormEvent) {
  event.preventDefault(); setError(''); setRecoveryNotice(''); setBusy(true)
  try {
   if (authView === 'request-reset') {
    const result = await api<{ message: string }>('/api/auth/password-reset/request', 'POST', { email: email.trim() })
    setRecoveryNotice(result.message)
    return
   }
   if (authView === 'reset') {
    if (!/\S/u.test(password)) throw new Error('La contraseña no puede contener solo espacios.')
    if (password !== confirmation) throw new Error('Las contraseñas no coinciden.')
    await api('/api/auth/password-reset/confirm', 'POST', { token: resetToken, newPassword: password })
    setPassword(''); setConfirmation(''); setResetToken(''); setAuthView('login')
    window.location.hash = '#/login'
    setRecoveryNotice('Tu contraseña cambió. Ya puedes iniciar sesión.')
    return
   }
   if (pending) {
    const result = await api<{ user: AuthUser }>('/api/auth/totp/verify', 'POST', { code })
    onSuccess(result.user); return
   }
   if (register && !/\S/u.test(password)) throw new Error('La contraseña no puede contener solo espacios.')
   if (register && password !== confirmation) throw new Error('Las contraseñas no coinciden.')
   if (!register && captcha === null) throw new Error('Espera a que se compruebe la configuración del CAPTCHA.')
   if (!register && captcha?.required && (!captcha.enabled || !captcha.siteKey)) throw new Error('El CAPTCHA es obligatorio, pero todavía no está configurado en el servidor.')
   if (!register && captcha?.enabled && !captchaToken) throw new Error('Completa la verificación CAPTCHA antes de iniciar sesión.')
   const result = await api<{ user?: AuthUser; requiresTotp?: boolean; needsSetup?: boolean }>(`/api/auth/${register ? 'register' : 'login'}`, 'POST', {
    email, password,
    ...(register ? { username, ...(emailRequired ? { codigo: emailCode } : {}) } : { ...(captchaToken ? { captchaToken } : {}) })
   })
   setPassword(''); setConfirmation(''); setCaptchaToken('')
   if (result.requiresTotp) {
    setPending(true)
    if (result.needsSetup) {
     const enrollment = await api<{ secret: string; uri: string }>('/api/auth/totp/setup', 'POST', {})
     setSecret(enrollment.secret); setUri(enrollment.uri)
    }
   } else if (result.user) onSuccess(result.user)
  } catch (e) {
   setError(e instanceof Error ? e.message : 'Error de acceso.')
   if (!register && authView === 'login') { setCaptchaToken(''); setCaptchaWidgetVersion(value => value + 1) }
  } finally { setBusy(false) }
 }

 function backToLogin() {
  setAuthView('login'); setResetToken(''); setPassword(''); setConfirmation(''); setError(''); setRecoveryNotice('')
  window.location.hash = '#/login'
 }

 const recovery = authView !== 'login'
 const title = pending ? 'Verifica tu acceso' : authView === 'request-reset' ? 'Recupera tu cuenta' : authView === 'reset' ? 'Crea una contraseña nueva' : register ? 'Crea tu cuenta' : 'Bienvenido de nuevo'
 const intro = pending ? 'Introduce el código de seis dígitos de tu aplicación de autenticación.' : recovery ? authView === 'reset' ? 'Elige una contraseña de entre 12 y 128 caracteres.' : 'Te enviaremos un enlace si existe una cuenta con contraseña asociada a ese correo.' : 'Tus configuraciones se guardan en tu cuenta.'
 const captchaBlocksLogin = !pending && !register && authView === 'login' && (captcha === null || (captcha.required && !captcha.enabled) || (captcha.enabled && !captchaToken))

 return <section className="auth-form-side">
  <a className="auth-back" href="#/home" onClick={e => { e.preventDefault(); navigate('home') }}><ArrowLeft size={15}/> Seguir explorando</a>
  <div className="auth-mobile-brand"><Brand/></div>
  <div className="auth-form-container">
   <div className="auth-step"><span/> PCDEX / ACCESO SEGURO</div>
   <h1>{title}<span>.</span></h1>
   <p className="auth-intro">{intro}</p>
   {secret && <div className="panel p-6"><h3>Configurar Google Authenticator</h3><p>Añade una cuenta mediante clave de configuración. Guarda esta clave de forma privada; no se mostrará después de confirmar.</p><code style={{ overflowWrap: 'anywhere' }}>{secret}</code><p><a href={uri}>Abrir aplicación compatible</a></p></div>}
   <form onSubmit={submit}>
    {pending ? <label className="module-field">Código de autenticación<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}/></label> : <>
     {(authView === 'request-reset' || authView === 'login' || register) && <>
      {register && <label className="module-field">Nombre de usuario<input required maxLength={80} autoComplete="username" value={username} onChange={e => setUsername(e.target.value)}/></label>}
      <label className="module-field">Correo electrónico<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)}/></label>
     </>}
     {register && emailRequired && <><button type="button" className="module-button" disabled={sendingCode || !email.trim()} onClick={() => void sendCode()}>{sendingCode ? 'Enviando código…' : 'Enviar código al correo'}</button>{codeNotice && <p role="status" className="muted">{codeNotice}</p>}<label className="module-field">Código de verificación<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={emailCode} onChange={e => setEmailCode(e.target.value)}/></label></>}
     {(authView === 'reset' || authView === 'login' || register) && <>
      <label className="module-field">{authView === 'reset' ? 'Nueva contraseña' : 'Contraseña'}<input required type={visible ? 'text' : 'password'} autoComplete={register || authView === 'reset' ? 'new-password' : 'current-password'} minLength={register || authView === 'reset' ? 12 : 8} maxLength={128} value={password} onChange={e => setPassword(e.target.value)}/></label>
      <button type="button" className="module-button" aria-label={visible ? 'Ocultar contraseñas' : 'Mostrar contraseñas'} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={16}/> : <Eye size={16}/>} {visible ? 'Ocultar' : 'Mostrar'}</button>
      <p className="muted">{register || authView === 'reset' ? 'Entre 12 y 128 caracteres.' : 'Usa la contraseña de tu cuenta.'}</p>
      {(register || authView === 'reset') && <label className="module-field">Confirmar contraseña<input required type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={12} maxLength={128} value={confirmation} onChange={e => setConfirmation(e.target.value)}/></label>}
     </>}
    </>}
    {!pending && authView === 'login' && !register && captcha?.enabled && captcha.siteKey && <TurnstileWidget key={captchaWidgetVersion} siteKey={captcha.siteKey} onToken={receiveCaptchaToken} onError={showCaptchaError}/>}
    {!pending && authView === 'login' && !register && captcha?.required && !captcha.enabled && <p className="field-error" role="alert">El CAPTCHA es obligatorio, pero no está configurado en el servidor.</p>}
    {!pending && authView === 'login' && !register && captchaError && <p className="field-error" role="alert">{captchaError}</p>}
    {error && <p className="field-error" role="alert">{error}</p>}
    {recoveryNotice && <p role="status" className="muted">{recoveryNotice}</p>}
    <button type="submit" className="auth-submit" disabled={busy || captchaBlocksLogin}>
     {busy ? 'Procesando…' : pending ? 'Verificar código' : authView === 'request-reset' ? 'Enviar enlace' : authView === 'reset' ? 'Guardar contraseña' : register ? 'Crear cuenta' : 'Iniciar sesión'}<ArrowRight size={18}/>
    </button>
   </form>
   {!pending && authView === 'login' && <a className="module-button mt-4 flex min-h-11 items-center justify-center gap-2 rounded-lg border border-cyan-400/40 px-4 text-cyan-300" href={`${(import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')}/api/auth/google`}>Continuar con Google</a>}
   {pending ? <button className="module-button" onClick={() => { setPending(false); setSecret(''); setUri(''); setCode('') }}>Volver al acceso</button> : recovery ? <button type="button" className="module-button mt-4" onClick={backToLogin}>Volver al inicio de sesión</button> : <div className="auth-switch">
    {!register && <button type="button" className="module-button" onClick={() => { setError(''); setRecoveryNotice(''); setAuthView('request-reset') }}>¿Olvidaste tu contraseña?</button>}
    <button type="button" className="module-button" onClick={() => navigate(register ? 'login' : 'register')}>{register ? 'Ya tengo una cuenta' : 'Crear una cuenta'}</button>
   </div>}
   <div className="auth-session-note"><ShieldCheck size={14}/> Sesión protegida mediante cookie HttpOnly</div>
  </div>
 </section>
}
