/* PCdex: Encapsula el estado y las operaciones necesarias para mostrar avisos temporales en React. */
import { useEffect, useState } from 'react'
/** Proporciona el estado y las acciones del aviso temporal utilizado por la interfaz. */
export function useToast() {
  const [toast, setToast] = useState('')
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 4500); return () => clearTimeout(timer) }, [toast])
  return { toast, setToast }
}
