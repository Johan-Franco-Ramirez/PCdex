import { useState, type FormEvent } from 'react'
import { api, type AuthUser } from '../../services/api'

/** Solo permite completar el alta después de confirmar la cuenta Google vinculada. */
export default function GooglePasswordSetup({onUpdated}:{onUpdated:(user:AuthUser)=>void}) {
 const params=new URLSearchParams(window.location.hash.split('?')[1]??'')
 const verified=params.get('google_setup')==='1', verificationFailed=params.has('google_setup_error')
 const [next,setNext]=useState(''),[confirmation,setConfirmation]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('')
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError('');setMessage('')
  if(next.length<12||next.length>128){setError('La contraseña debe tener entre 12 y 128 caracteres.');return}
  if(!/\S/u.test(next)){setError('La contraseña no puede contener solo espacios.');return}
  if(next!==confirmation){setError('Las contraseñas no coinciden.');return}
  setBusy(true)
  try{const result=await api<{user:AuthUser}>('/api/auth/perfil/contrasena/crear','POST',{newPassword:next});onUpdated(result.user);setNext('');setConfirmation('');setMessage('Contraseña creada. Ya puedes usarla para iniciar sesión.')}
  catch(failure){setError(failure instanceof Error?failure.message:'No se pudo crear la contraseña.')}
  finally{setBusy(false)}
 }
 const googleUrl=`${(import.meta.env.VITE_API_URL??'').replace(/\/$/,'')}/api/auth/google?intent=crear_contrasena`
 return <section className="panel p-6 profile-card"><h2>Crear contraseña con Google</h2>
  <p className="muted">Disponible para cuentas vinculadas con Google que todavía no tienen contraseña. Primero confirma la misma cuenta de Google.</p>
  {verificationFailed&&<p className="field-error" role="alert">No se pudo confirmar la cuenta o esta opción no está disponible.</p>}
  {!verified?<a className="module-button" href={googleUrl}>Confirmar cuenta con Google</a>:<form onSubmit={submit}>
   <label className="module-field">Crear contraseña<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={next} onChange={event=>setNext(event.target.value)}/></label>
   <label className="module-field">Confirmar contraseña creada<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmation} onChange={event=>setConfirmation(event.target.value)}/></label>
   {error&&<p className="field-error" role="alert">{error}</p>}{message&&<p className="profile-success" role="status">{message}</p>}
   <button className="auth-submit profile-save" type="submit" disabled={busy||!!message}>{busy?'Creando…':'Crear contraseña'}</button>
  </form>}
 </section>
}
