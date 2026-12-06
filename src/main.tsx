import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from 'next-themes'
import './index.css'
import App from './App'
import { Toaster } from '@/components/ui/sonner'
import { SincronizarBarra } from '@/components/SelectorTema'

// Al abrir la app (o al entrar de nuevo) siempre se empieza en Resumen, no donde se quedó la vez anterior
if (location.pathname !== '/') history.replaceState(null, '', '/')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Tema: al principio sigue al teléfono; con el botón sol/luna se elige claro u oscuro y queda guardado */}
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="tema">
      <App />
      <SincronizarBarra />
      <Toaster position="top-center" offset={64} mobileOffset={{ top: 64, left: 16, right: 16 }} />
    </ThemeProvider>
  </StrictMode>,
)
