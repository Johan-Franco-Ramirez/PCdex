import { useCallback, useRef, useState } from 'react'
import { api } from '../../services/api'
import TurnstileWidget from './TurnstileWidget'

type Intent = '' | 'crear_contrasena' | 'configurar_2fa'
type Config = { enabled: boolean; required: boolean; siteKey: string | null }

/** Solicita una prueba para Google sin poner el token de CAPTCHA en la URL. */
export default function GoogleChallengeButton({
 intent = '',
 label = 'Continuar con Google',
 open: controlledOpen,
 onOpenChange,
 captchaConfig = null,
}: {
 intent?: Intent
 label?: string
 open?: boolean
 onOpenChange?: (open: boolean) => void
 captchaConfig?: Config | null
}) {
 const [internalOpen, setInternalOpen] = useState(false)
 const open = controlledOpen ?? internalOpen
 const setOpen = useCallback((value: boolean) => {
  if (onOpenChange) onOpenChange(value)
  else setInternalOpen(value)
 }, [onOpenChange])
 const [loadedConfig, setLoadedConfig] = useState<Config | null>(null)
 const config = captchaConfig ?? loadedConfig
 const [token, setToken] = useState('')
 const [error, setError] = useState('')
 const [busy, setBusy] = useState(false)
 const [version, setVersion] = useState(0)
 const lockRef = useRef(false)
 const onToken = useCallback((value: string) => setToken(value), [])
 const onError = useCallback((value: string) => setError(value), [])

 async function begin() {
  if (lockRef.current || busy) return
  setError('')
  let currentConfig = config
  if (!currentConfig) {
   lockRef.current = true
   setBusy(true)
   try {
    currentConfig = await api<Config>('/api/auth/captcha/config')
    setLoadedConfig(currentConfig)
   } catch {
    setError('No se pudo comprobar la verificación de seguridad.')
    lockRef.current = false
    setBusy(false)
    return
   }
   lockRef.current = false
   setBusy(false)
  }

  if (currentConfig.required && (!currentConfig.enabled || !currentConfig.siteKey)) {
   setError('La verificación de seguridad no está disponible.')
   return
  }

  if (currentConfig.enabled && !open) {
   setOpen(true)
   return
  }

  if (currentConfig.enabled && !token) {
   setError('Completa la verificación de seguridad antes de continuar con Google.')
   return
  }

  lockRef.current = true
  setBusy(true)
  let tokenSent = false
  try {
   tokenSent = Boolean(token)
   const result = await api<{ url: string }>('/api/auth/google/prepare', 'POST', { intent, ...(token ? { captchaToken: token } : {}) })
   const destination = new URL(result.url)
   if (destination.origin !== 'https://accounts.google.com') throw new Error('La dirección de acceso con Google no es válida.')
   window.location.assign(destination.toString())
  } catch (failure) {
   setError(failure instanceof Error ? failure.message : 'No se pudo iniciar Google.')
   if (tokenSent) {
    setToken('')
    setVersion(value => value + 1)
   }
  } finally {
   lockRef.current = false
   setBusy(false)
  }
 }

 function cancelChallenge() {
  setOpen(false)
  setToken('')
  setError('')
  setVersion(value => value + 1)
 }

 return <div className="google-challenge">
  {open && config?.enabled && config.siteKey && <TurnstileWidget key={`google-${version}`} siteKey={config.siteKey} action="google" onToken={onToken} onError={onError}/>}
  {error && <p className="field-error" role="alert">{error}</p>}
  <div className="google-challenge-actions">
   <button type="button" className="module-button" onClick={() => void begin()} disabled={busy || (open && Boolean(config?.enabled) && !token)}>
    {busy ? 'Comprobando…' : open ? 'Continuar después de verificar' : label}
   </button>
   {open && <button type="button" className="module-button" onClick={cancelChallenge} disabled={busy}>Cancelar</button>}
  </div>
 </div>
}
