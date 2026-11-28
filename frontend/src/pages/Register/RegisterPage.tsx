/* PCdex: Compone la pantalla de registro mediante el formulario de autenticación compartido. */
import AuthForm from '../Login/AuthForm'
import type { AuthUser } from '../../services/api'
import type { Route } from '../../routes/navigation'
/** Compone la pantalla de registro. */
export default function RegisterPage(props: { onSuccess: (user: AuthUser) => void; navigate: (route: Route) => void }) { return <AuthForm mode="register" {...props}/> }
