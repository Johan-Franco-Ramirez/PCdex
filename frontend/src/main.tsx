/* PCdex: Monta React en el elemento raíz de la página e importa los estilos generales. */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ConfirmationProvider } from './components/layout/ConfirmationDialog'
import { initialRouteForPath } from './routes/navigation'

if (!window.location.hash) window.history.replaceState(window.history.state, '', `#/${initialRouteForPath(window.location.pathname)}`)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfirmationProvider><App /></ConfirmationProvider>
  </StrictMode>,
)
