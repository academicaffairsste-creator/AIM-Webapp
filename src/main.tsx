import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { StoreProvider } from './state/store'
import { SceneProvider } from './state/scene'
import { AuthProvider } from './state/auth'
import { Translator } from './components/Translator'
import './styles/index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SceneProvider>
      <StoreProvider>
        <AuthProvider>
          <App />
          <Translator />
        </AuthProvider>
      </StoreProvider>
    </SceneProvider>
  </StrictMode>,
)
