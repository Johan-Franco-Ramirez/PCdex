import { createContext, useContext } from 'react'

export type ConfirmOptions = {
 title: string
 message: string
 confirmLabel?: string
 cancelLabel?: string
 tone?: 'warning' | 'danger'
}

export type ConfirmAction = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmationContext = createContext<ConfirmAction | null>(null)

export function useConfirmation() {
 const confirm = useContext(ConfirmationContext)
 if (!confirm) throw new Error('useConfirmation debe utilizarse dentro de ConfirmationProvider.')
 return confirm
}
