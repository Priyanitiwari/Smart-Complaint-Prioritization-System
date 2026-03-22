import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './civicai-full.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
