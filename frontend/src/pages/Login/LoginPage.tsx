/* PCdex: Compone la pantalla de inicio de sesión mediante el formulario compartido. */
import AuthForm from './AuthForm'
import type { RegisterFormDraft } from '../../types/auth'
import type { AuthUser, LegalConsentStatus } from '../../services/api'
import type { Route } from '../../routes/navigation'

/** Compone la pantalla de inicio de sesión. */
export default function LoginPage(props: {
 onSuccess: (user: AuthUser, legal?: LegalConsentStatus) => void
 navigate: (route: Route) => void
 registerDraft?: RegisterFormDraft
 onRegisterDraftChange?: (draft: RegisterFormDraft) => void
}) {
 return <AuthForm mode="login" {...props} />
}
