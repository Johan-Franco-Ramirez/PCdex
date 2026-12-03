import { useCallback, useState } from 'react'
import { api } from '../../services/api'
import TurnstileWidget from './TurnstileWidget'

type Intent = '' | 'crear_contrasena' | 'configurar_2fa'
type Config = { enabled: boolean; required: boolean; siteKey: string | null }

/** Solicita una prueba para Google sin poner el token de CAPTCHA en la URL. */
export default function GoogleChallengeButton({ intent = '', label = 'Continuar con Google' }: { intent?: Intent; label?: string }) {
 const [open, setOpen] = useState(false)
 const [config, setConfig] = useState<Config | null>(null)
 const [token, setToken] = useState('')
 const [error, setError] = useState('')
 const [busy, setBusy] = useState(false)
 const [version, setVersion] = useState(0)
 const onToken = useCallback((value: string) => setToken(value), [])
 const onError = useCallback((value: string) => setError(value), [])
 async function begin() {
  setError('')
  if (!open || !config) {
   setOpen(true)
   try { setConfig(await api<Config>('/api/auth/captcha/config')) }
   catch { setError('No se pudo comprobar la verificación de seguridad.') }
   return
  }
  if (!config || (config.required && (!config.enabled || !config.siteKey))) { setError('La verificación de seguridad no está disponible.'); return }
  if (config.enabled && !token) { setError('Espera a que termine la verificación de seguridad.'); return }
  setBusy(true)
  try {
   const result = await api<{ url: string }>('/api/auth/google/prepare', 'POST', { intent, ...(token ? { captchaToken: token } : {}) })
   const destination = new URL(result.url)
   if (destination.origin !== 'https://accounts.google.com') throw new Error('La dirección de acceso con Google no es válida.')
   window.location.assign(destination.toString())
  } catch (failure) {
   setError(failure instanceof Error ? failure.message : 'No se pudo iniciar Google.')
   setToken(''); setVersion(value => value + 1)
  } finally { setBusy(false) }
 }
 return <div>
  {open && config?.enabled && config.siteKey && <TurnstileWidget key={version} siteKey={config.siteKey} action="google" onToken={onToken} onError={onError}/>}
  {error && <p className="field-error" role="alert">{error}</p>}
  <button type="button" className="module-button" onClick={() => void begin()} disabled={busy}>{busy ? 'Comprobando…' : open ? 'Continuar después de verificar' : label}</button>
 </div>
}
