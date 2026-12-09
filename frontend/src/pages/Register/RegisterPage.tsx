/* PCdex: Compone la pantalla de registro mediante el formulario de autenticación compartido. */
import AuthForm from '../Login/AuthForm'
import type { RegisterFormDraft } from '../../types/auth'
import type { AuthUser, LegalConsentStatus } from '../../services/api'
import type { Route } from '../../routes/navigation'

/** Compone la pantalla de registro. */
export default function RegisterPage(props: {
 onSuccess: (user: AuthUser, legal?: LegalConsentStatus) => void
 navigate: (route: Route) => void
 registerDraft?: RegisterFormDraft
 onRegisterDraftChange?: (draft: RegisterFormDraft) => void
}) {
 return <AuthForm mode="register" {...props} />
}
