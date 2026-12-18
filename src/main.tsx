import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { EmbedWidget } from './components/EmbedWidget'
import './index.css'

const params = new URLSearchParams(window.location.search)
const isEmbed = params.get('embed') === '1'
const embedServerIp = params.get('server') || ''

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isEmbed ? <EmbedWidget serverIp={embedServerIp} /> : <App />}
  </StrictMode>,
)
