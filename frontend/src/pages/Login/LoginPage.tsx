/* PCdex: Compone la pantalla de inicio de sesión mediante el formulario compartido. */
import AuthForm from './AuthForm'
import type { AuthUser } from '../../services/api'
import type { Route } from '../../routes/navigation'
/** Compone la pantalla de inicio de sesión. */
export default function LoginPage(props: { onSuccess: (user: AuthUser) => void; navigate: (route: Route) => void }) { return <AuthForm mode="login" {...props}/> }
