import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ShieldAlert } from 'lucide-react'
import './confirmation-dialog.css'

export type ConfirmOptions = {
 title: string
 message: string
 confirmLabel?: string
 cancelLabel?: string
 tone?: 'warning' | 'danger'
}
type ConfirmAction = (options: ConfirmOptions) => Promise<boolean>
const ConfirmationContext = createContext<ConfirmAction | null>(null)

export function ConfirmationProvider({ children }: { children: ReactNode }) {
 const [request, setRequest] = useState<ConfirmOptions | null>(null)
 const resolveRequest = useRef<((confirmed: boolean) => void) | null>(null)
 const returnFocus = useRef<HTMLElement | null>(null)
 const cancelButton = useRef<HTMLButtonElement>(null)

 const confirm = useCallback<ConfirmAction>(options => {
  if (resolveRequest.current) return Promise.resolve(false)
  returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  setRequest(options)
  return new Promise(resolve => { resolveRequest.current = resolve })
 }, [])

 const finish = useCallback((confirmed: boolean) => {
  const resolve = resolveRequest.current
  resolveRequest.current = null
  setRequest(null)
  resolve?.(confirmed)
  requestAnimationFrame(() => returnFocus.current?.focus())
 }, [])

 useEffect(() => {
  if (!request) return
  cancelButton.current?.focus()
  const onKeyDown = (event: KeyboardEvent) => {
   if (event.key === 'Escape') { event.preventDefault(); finish(false) }
   if (event.key === 'Tab') {
    const buttons = document.querySelectorAll<HTMLButtonElement>('.confirm-dialog__actions button:not(:disabled)')
    const first = buttons[0], last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
   }
  }
  window.addEventListener('keydown', onKeyDown)
  return () => window.removeEventListener('keydown', onKeyDown)
 }, [request, finish])

 return <ConfirmationContext.Provider value={confirm}>
  {children}
  {request && <div className="confirm-dialog__backdrop">
   <section className={`confirm-dialog confirm-dialog--${request.tone ?? 'warning'}`} role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-message">
    <div className="confirm-dialog__eyebrow"><span/> PCDEX / CONFIRMACIÓN</div>
    <div className="confirm-dialog__heading"><span className="confirm-dialog__icon"><ShieldAlert size={20}/></span><h2 id="confirm-dialog-title">{request.title}</h2></div>
    <p id="confirm-dialog-message">{request.message}</p>
    <div className="confirm-dialog__actions">
     <button ref={cancelButton} type="button" className="confirm-dialog__cancel" onClick={() => finish(false)}>{request.cancelLabel ?? 'Cancelar'}</button>
     <button type="button" className="confirm-dialog__accept" onClick={() => finish(true)}>{request.confirmLabel ?? 'Continuar'}</button>
    </div>
   </section>
  </div>}
 </ConfirmationContext.Provider>
}

export function useConfirmation() {
 const confirm = useContext(ConfirmationContext)
 if (!confirm) throw new Error('useConfirmation debe utilizarse dentro de ConfirmationProvider.')
 return confirm
}
