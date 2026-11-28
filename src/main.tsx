import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@blocknote/core/fonts/inter.css'
import '@blocknote/mantine/style.css'
import './styles/globals.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)

