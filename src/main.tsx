import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { keepUpToDate } from './app/appUpdate'
import { applyTheme, watchSystemTheme } from './app/theme'
import './styles/index.css'

applyTheme()
watchSystemTheme()
keepUpToDate()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
