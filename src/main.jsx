import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import GlobalLoader from './components/GlobalLoader'
import { ErmProvider } from './context/ErmContext'

// Note: the bearer token lives in sessionStorage — it already survives a
// reload and dies with the tab, which is the behaviour we want. We do NOT
// clear it on load: doing so would leave every screen calling the API with no
// token right after a refresh, producing silent 401s. A rejected/expired token
// is handled where it actually fails (see the 401 handler in the API client),
// which clears the session and routes back to login.

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErmProvider>
      <App />
      <GlobalLoader />
    </ErmProvider>
  </StrictMode>,
)
