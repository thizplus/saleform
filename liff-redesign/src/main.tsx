import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// ธีม: ค่าที่ผู้ใช้เลือก (localStorage) > data-theme ของหน้า > ค่าของระบบ
function initialDark() {
  try {
    const t = localStorage.getItem('theme')
    if (t) return t === 'dark'
  } catch { /* storage อาจใช้ไม่ได้ */ }
  const attr = document.documentElement.getAttribute('data-theme')
  if (attr) return attr === 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}
document.documentElement.classList.toggle('dark', initialDark())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
