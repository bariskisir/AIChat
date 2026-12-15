import './styles/global.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { createLogger } from './services/LoggerService'

const logger = createLogger('EntryPoint')

window.addEventListener('error', (event) => {
  logger.error('Unhandled renderer error.', event.error ?? event.message)
})

window.addEventListener('unhandledrejection', (event) => {
  logger.error('Unhandled renderer promise rejection.', event.reason)
})

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Renderer root element was not found.')

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
