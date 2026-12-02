import { useState, type FormEvent } from 'react'
import { api } from '../../services/api'

/** Cambia la contraseña usando la sesión y la protección CSRF existentes. */
export default function PasswordChangeForm() {
 const [current,setCurrent]=useState(''),[next,setNext]=useState(''),[confirmation,setConfirmation]=useState('')
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('')
 async function submit(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();setMessage('');setError('')
  if(next.length<12||next.length>128){setError('La contraseña nueva debe tener entre 12 y 128 caracteres.');return}
  if(!/\S/u.test(next)){setError('La contraseña no puede contener solo espacios.');return}
  if(next!==confirmation){setError('Las contraseñas nuevas no coinciden.');return}
  if(next===current){setError('La contraseña nueva debe ser distinta.');return}
  setBusy(true)
  try {
   await api('/api/auth/perfil/contrasena','PATCH',{currentPassword:current,newPassword:next})
   setCurrent('');setNext('');setConfirmation('')
   setMessage('Contraseña actualizada. Las demás sesiones deben iniciar de nuevo.')
  } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo cambiar la contraseña.') }
  finally { setBusy(false) }
 }
 return <section className="panel p-6 profile-card"><h2>Cambiar contraseña</h2>
  <p className="muted">Necesitas tu contraseña actual. Si tu cuenta no tiene contraseña, puedes intentar configurarla con Google.</p>
  <form onSubmit={submit}>
   <label className="module-field">Contraseña actual<input type="password" autoComplete="current-password" required minLength={8} maxLength={128} value={current} onChange={event=>setCurrent(event.target.value)}/></label>
   <label className="module-field">Contraseña nueva<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={next} onChange={event=>setNext(event.target.value)}/></label>
   <label className="module-field">Confirmar contraseña nueva<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmation} onChange={event=>setConfirmation(event.target.value)}/></label>
   {error&&<p className="field-error" role="alert">{error}</p>}{message&&<p className="profile-success" role="status">{message}</p>}
   <button className="auth-submit profile-save" disabled={busy} type="submit">{busy?'Actualizando…':'Actualizar contraseña'}</button>
  </form>
 </section>
}
