import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import "./style.scss"

// After an update, a tab that was already open asks for page files that are gone.
// Loading the site again gets the new ones. Not twice in a row, in case that doesn't help.
window.addEventListener("vite:preloadError", () => {
  const lastReload = Number(sessionStorage.getItem("reloadedAt"))
  if (Date.now() - lastReload < 30 * 1000) return

  sessionStorage.setItem("reloadedAt", String(Date.now()))
  window.location.reload()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
