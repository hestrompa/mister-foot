import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { iniciarLingua } from './ui/lingua'
import { EstadoRede } from './ui/Rede'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

iniciarLingua()

// Aviso de rede/versão nova numa raiz à parte (aparece em qualquer ecrã).
const rede = document.createElement('div')
rede.id = 'rede'
document.body.appendChild(rede)
createRoot(rede).render(<EstadoRede />)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => {})
}
