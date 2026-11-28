/* PCdex: Punto de entrada del componente principal de React; conecta la aplicación con su enrutador. */
import AppRouter from './routes/AppRouter'
import './components/layout/layout.css'
/** Conecta el componente principal con la navegación de la aplicación. */
export default function App() { return <AppRouter/> }
