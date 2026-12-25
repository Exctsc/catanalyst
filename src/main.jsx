import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { fetchAhead } from './components/artFiles.js'
import { themeNow } from './theme.js'

// Netlify's badge arrives whenever it likes; game.css keeps its corner clear.
const badge = () => document.documentElement.toggleAttribute('data-badge', Boolean(document.getElementById('nl-badge-frame')))
new MutationObserver(badge).observe(document.body, { childList: true })
window.addEventListener('load', badge)
window.addEventListener('load', () => fetchAhead(themeNow()))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
