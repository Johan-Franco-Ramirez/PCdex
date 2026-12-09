import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { api, session, type AuthUser } from '../../services/api'
import TurnstileWidget from '../Login/TurnstileWidget'

/** Exige comprobar el correo nuevo y la contraseña de la cuenta actual. */
export default function EmailChangeForm({user,onUpdated}:{user:AuthUser;onUpdated:(user:AuthUser)=>void}) {
 const [email,setEmail]=useState(user.email),[current,setCurrent]=useState(''),[code,setCode]=useState('')
 const [available,setAvailable]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('')
 const [captcha,setCaptcha]=useState<{enabled:boolean;required:boolean;siteKey:string|null}|null>(null)
 const [captchaToken,setCaptchaToken]=useState(''),[captchaError,setCaptchaError]=useState(''),[captchaVersion,setCaptchaVersion]=useState(0)
 const requestLockRef=useRef(false)
 const submitLockRef=useRef(false)
 const onCaptchaToken=useCallback((value:string)=>setCaptchaToken(value),[])
 const onCaptchaError=useCallback((value:string)=>setCaptchaError(value),[])
 useEffect(()=>{let active=true;void session().then(data=>{if(active)setAvailable(data.emailVerificationRequired===true)}).catch(()=>{if(active)setError('No se pudo comprobar la verificación por correo.')});return()=>{active=false}},[])
 useEffect(()=>{if(!available)return;let active=true;void api<{enabled:boolean;required:boolean;siteKey:string|null}>('/api/auth/captcha/config').then(value=>{if(active)setCaptcha(value)}).catch(()=>{if(active)setCaptchaError('No se pudo comprobar la verificación de seguridad.')});return()=>{active=false}},[available])
 const captchaBlocked=available&&(!captcha||(captcha.required&&!captcha.enabled)||(captcha.enabled&&!captchaToken))
 async function requestCode(){
  if(requestLockRef.current||busy)return
  setError('');setMessage('')
  if(!email.trim()||email.trim().toLowerCase()===user.email.toLowerCase()){setError('Escribe un correo nuevo.');return}
  if(captchaBlocked){setError('Completa la verificación de seguridad antes de solicitar el código.');return}
  requestLockRef.current=true
  setBusy(true)
  let tokenSent=false
  try{tokenSent=Boolean(captchaToken);await api('/api/auth/verification/email','POST',{email,...(captchaToken?{captchaToken}:{})});setMessage('Si el correo puede usarse, recibirás un código. Revisa también spam.')}
  catch(failure){setError(failure instanceof Error?failure.message:'No se pudo enviar el código.')}
  finally{requestLockRef.current=false;setBusy(false);if(tokenSent){setCaptchaToken('');setCaptchaVersion(value=>value+1)}}
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  if(submitLockRef.current||busy)return
  setError('');setMessage('')
  if(!/^\d{6}$/.test(code)){setError('Introduce el código de seis dígitos.');return}
  submitLockRef.current=true
  setBusy(true)
  try{const result=await api<{user:AuthUser}>('/api/auth/perfil/correo','PATCH',{email,currentPassword:current,codigo:code});onUpdated(result.user);setEmail(result.user.email);setCurrent('');setCode('');setMessage('Correo actualizado. Las demás sesiones deben iniciar de nuevo.')}
  catch(failure){setError(failure instanceof Error?failure.message:'No se pudo cambiar el correo.')}
  finally{submitLockRef.current=false;setBusy(false)}
 }
 return <section className="panel p-6 profile-card"><h2>Cambiar correo</h2>
  <p className="muted">Necesitas tu contraseña actual y un código enviado al correo nuevo. Si tu cuenta no tiene contraseña, puedes intentar configurarla con Google.</p>
  {!available&&<p className="muted">El cambio de correo requiere que la verificación por correo esté activada.</p>}
  <form onSubmit={submit}>
   <label className="module-field">Correo nuevo<input type="email" autoComplete="email" required maxLength={254} value={email} onChange={event=>setEmail(event.target.value)}/></label>
   {available&&captcha?.enabled&&captcha.siteKey&&<TurnstileWidget key={captchaVersion} action="register" siteKey={captcha.siteKey} onToken={onCaptchaToken} onError={onCaptchaError}/>}
   {available&&captcha?.required&&!captcha.enabled&&<p className="field-error" role="alert">La verificación de seguridad no está disponible.</p>}
   {captchaError&&<p className="field-error" role="alert">{captchaError}</p>}
   <button type="button" className="module-button" disabled={busy||!available||captchaBlocked} onClick={()=>void requestCode()}>Enviar código al correo nuevo</button>
   <label className="module-field">Código del correo nuevo<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event=>setCode(event.target.value)}/></label>
   <label className="module-field">Contraseña actual para correo<input type="password" autoComplete="current-password" required minLength={8} maxLength={128} value={current} onChange={event=>setCurrent(event.target.value)}/></label>
   {error&&<p className="field-error" role="alert">{error}</p>}{message&&<p className="profile-success" role="status">{message}</p>}
   <button className="auth-submit profile-save" disabled={busy||!available} type="submit">{busy?'Actualizando…':'Actualizar correo'}</button>
  </form>
 </section>
}
