import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Loader2 } from 'lucide-react'
import { supabaseConfigurado } from '@/lib/supabase'
import { SesionProvider, useSesion } from '@/sesion'
import Layout from '@/components/Layout'
import LoginPage from '@/features/auth/LoginPage'
import { SinConfiguracion, SinPerfil } from '@/features/auth/Pantallas'
import DashboardPage from '@/features/dashboard/DashboardPage'
import RegistroPage from '@/features/registro/RegistroPage'
import MovimientosPage from '@/features/movimientos/MovimientosPage'

// La pantalla de reportes carga la librería de PDF solo cuando se abre
const ReportesPage = lazy(() => import('@/features/reportes/ReportesPage'))

function Cargando() {
  return (
    <div className="grid min-h-[50dvh] place-items-center text-muted-foreground" role="status" aria-label="Cargando">
      <Loader2 className="size-5 animate-spin" />
    </div>
  )
}

/** Avisa a la animación de apertura (index.html) que la app ya está lista para mostrarse */
function useAvisarAppLista(lista: boolean) {
  useEffect(() => {
    if (lista) window.__appLista?.()
  }, [lista])
}

export default function App() {
  useAvisarAppLista(!supabaseConfigurado)
  if (!supabaseConfigurado) return <SinConfiguracion />
  return (
    <SesionProvider>
      <Rutas />
    </SesionProvider>
  )
}

function Rutas() {
  const { cargando, usuario, perfil, puedeRegistrar } = useSesion()
  useAvisarAppLista(!cargando)

  if (cargando) return <Cargando />
  if (!usuario) return <LoginPage />
  if (!perfil) return <SinPerfil />

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="registrar" element={puedeRegistrar ? <RegistroPage /> : <Navigate to="/" replace />} />
          <Route path="movimientos" element={<MovimientosPage />} />
          <Route
            path="reportes"
            element={
              <Suspense fallback={<Cargando />}>
                <ReportesPage />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
