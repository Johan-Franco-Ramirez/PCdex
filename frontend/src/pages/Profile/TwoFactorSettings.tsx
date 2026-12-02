import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ShieldCheck } from 'lucide-react'
import { api, type AuthUser } from '../../services/api'

const googleReauthenticationUrl = `${(import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')}/api/auth/google?intent=configurar_2fa`

/** Permite activar o desactivar TOTP de seis dígitos para una cuenta normal. */
export default function TwoFactorSettings({ user, onUser }: { user: AuthUser; onUser: (user: AuthUser) => void }) {
 const [enabled, setEnabled] = useState(user.secondFactorEnabled === true)
 const [hasPassword, setHasPassword] = useState(user.hasPassword !== false)
 const [googleConnected, setGoogleConnected] = useState(false)
 const [password, setPassword] = useState(''), [code, setCode] = useState('')
 const [secret, setSecret] = useState(''), [uri, setUri] = useState('')
 const [busy, setBusy] = useState(false), [googleConfirmed, setGoogleConfirmed] = useState(false)
 const [error, setError] = useState(''), [message, setMessage] = useState('')
 const processedGoogleReturn = useRef(false)
 const isAdmin = user.roles.includes('ADMIN')

 useEffect(() => {
  if (isAdmin) return
  let active = true
  void api<{ enabled: boolean; hasPassword: boolean; googleConnected: boolean }>('/api/auth/perfil/totp')
   .then(async status => {
    if (!active) return
    setEnabled(status.enabled); setHasPassword(status.hasPassword); setGoogleConnected(status.googleConnected)
    const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
    if (params.has('google_2fa_error')) setError('No se pudo confirmar esta cuenta de Google. Vuelve a intentarlo con la cuenta vinculada.')
    if (params.get('google_2fa') !== '1' || processedGoogleReturn.current) return
    processedGoogleReturn.current = true
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/profile`)
    if (status.enabled) { setGoogleConfirmed(true); setMessage('Cuenta de Google confirmada. Introduce el código actual para desactivar el segundo factor.') }
    else {
     setBusy(true)
     try { const enrollment = await api<{ secret: string; uri: string }>('/api/auth/perfil/totp/setup', 'POST', {}); setSecret(enrollment.secret); setUri(enrollment.uri); setGoogleConfirmed(false) }
     catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo iniciar la configuración.') }
     finally { setBusy(false) }
    }
   })
   .catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'No se pudo cargar la configuración.') })
  return () => { active = false }
 }, [isAdmin])

 async function startSetup(event: FormEvent<HTMLFormElement>) {
  event.preventDefault(); setBusy(true); setError(''); setMessage('')
  try {
   const enrollment = await api<{ secret: string; uri: string }>('/api/auth/perfil/totp/setup', 'POST', hasPassword ? { currentPassword: password } : {})
   setSecret(enrollment.secret); setUri(enrollment.uri); setPassword('')
  } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo iniciar la configuración.') }
  finally { setBusy(false) }
 }

 async function confirmSetup(event: FormEvent<HTMLFormElement>) {
  event.preventDefault(); setBusy(true); setError(''); setMessage('')
  try {
   const result = await api<{ user: AuthUser }>('/api/auth/perfil/totp/confirm', 'POST', { code })
   onUser(result.user); setEnabled(true); setSecret(''); setUri(''); setCode(''); setGoogleConfirmed(false); setMessage('Verificación en dos pasos activada.')
  } catch (failure) { setError(failure instanceof Error ? failure.message : 'El código no es válido.') }
  finally { setBusy(false) }
 }

 async function disable(event: FormEvent<HTMLFormElement>) {
  event.preventDefault(); setBusy(true); setError(''); setMessage('')
  try {
   const result = await api<{ user: AuthUser }>('/api/auth/perfil/totp/disable', 'POST', { code, ...(hasPassword ? { currentPassword: password } : {}) })
   onUser(result.user); setEnabled(false); setSecret(''); setUri(''); setCode(''); setPassword(''); setGoogleConfirmed(false); setMessage('Verificación en dos pasos desactivada. Se cerraron las demás sesiones.')
  } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo desactivar el segundo factor.') }
  finally { setBusy(false) }
 }

 if (isAdmin) return <section className="panel p-6 profile-card"><h2><ShieldCheck size={20}/> Verificación en dos pasos</h2><p className="muted">La cuenta administradora requiere el código de seis dígitos en cada acceso. Su configuración se completa desde la pantalla de inicio de sesión.</p></section>

 return <section className="panel p-6 profile-card"><h2><ShieldCheck size={20}/> Verificación en dos pasos</h2>
  <p className="muted">Usa una aplicación de autenticación para generar un código temporal de seis dígitos cada vez que inicies sesión.</p>
  <p role="status" className={enabled ? 'profile-success' : 'muted'}>{enabled ? 'Estado: activada' : 'Estado: desactivada'}</p>
  {!enabled && !secret && <form onSubmit={startSetup}>
   {hasPassword ? <label className="module-field">Contraseña actual<input type="password" value={password} onChange={event=>setPassword(event.target.value)} autoComplete="current-password" required maxLength={128}/></label> : googleConnected ? <p className="muted">Confirma la cuenta de Google vinculada antes de mostrar la clave de configuración.</p> : <p className="muted">Esta cuenta no tiene contraseña ni una cuenta Google vinculada para confirmar la identidad.</p>}
   {error&&<p className="field-error" role="alert">{error}</p>}
   {hasPassword ? <button className="auth-submit profile-save" type="submit" disabled={busy}>{busy?'Comprobando…':'Configurar segundo factor'}</button> : googleConnected ? <a className="module-button" href={googleReauthenticationUrl}>Confirmar con Google</a> : null}
  </form>}
  {secret && <form onSubmit={confirmSetup}>
   <h3>Vincula tu aplicación</h3><p className="muted">Abre el enlace en una aplicación compatible o introduce manualmente esta clave. Solo se muestra durante la configuración.</p>
   <code style={{display:'block',overflowWrap:'anywhere',margin:'12px 0',color:'#00f2ff'}}>{secret}</code><p><a href={uri}>Abrir aplicación compatible</a></p>
   <label className="module-field">Código de seis dígitos<input value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label>
   {error&&<p className="field-error" role="alert">{error}</p>}
   <button className="auth-submit profile-save" type="submit" disabled={busy||code.length!==6}>{busy?'Verificando…':'Confirmar y activar'}</button>
  </form>}
  {enabled && <form onSubmit={disable}>
   {hasPassword ? <label className="module-field">Contraseña actual<input type="password" value={password} onChange={event=>setPassword(event.target.value)} autoComplete="current-password" required maxLength={128}/></label> : googleConnected && !googleConfirmed ? <><p className="muted">Confirma de nuevo la cuenta de Google vinculada para desactivar esta protección.</p><a className="module-button" href={googleReauthenticationUrl}>Confirmar con Google</a></> : null}
   <label className="module-field">Código actual<input value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label>
   {error&&<p className="field-error" role="alert">{error}</p>}
   <button className="module-button" type="submit" disabled={busy||code.length!==6||(!hasPassword&&!googleConfirmed)}>{busy?'Verificando…':'Desactivar segundo factor'}</button>
  </form>}
  {message&&<p role="status" className="profile-success">{message}</p>}
 </section>
}
