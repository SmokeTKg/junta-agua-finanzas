import { useEffect } from 'react'
import { useTheme } from 'next-themes'
import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Color de la barra del sistema (arriba en el teléfono) según el tema */
export const COLOR_BARRA = { light: '#f9fafb', dark: '#0f141c' } as const

type Tema = 'light' | 'dark'

/** Cambia el tema con un fundido suave de toda la pantalla (sin parpadeos) */
function cambiarTema(siguiente: Tema, aplicar: (t: Tema) => void) {
  const raiz = document.documentElement
  const ponerClase = () => {
    raiz.classList.toggle('dark', siguiente === 'dark')
    raiz.style.colorScheme = siguiente
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLOR_BARRA[siguiente])
    aplicar(siguiente)
  }

  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }

  if (sinMovimiento) return ponerClase()
  if (doc.startViewTransition) {
    // Chrome / Android / Safari reciente: fundido nativo entre el tema anterior y el nuevo
    doc.startViewTransition(ponerClase)
    return
  }
  // Otros navegadores: transición de colores por unos instantes
  raiz.classList.add('cambiando-tema')
  ponerClase()
  window.setTimeout(() => raiz.classList.remove('cambiando-tema'), 400)
}

/** Botón del encabezado: un toque cambia entre claro y oscuro */
export function SelectorTema() {
  const { resolvedTheme, setTheme } = useTheme()
  const oscuro = resolvedTheme === 'dark'

  return (
    <Button
      variant="ghost"
      size="icon"
      className="relative size-9 rounded-full text-muted-foreground"
      aria-label={oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      onClick={() => cambiarTema(oscuro ? 'light' : 'dark', setTheme)}
    >
      {/* Los dos íconos se cruzan con un giro suave */}
      <Sun className="absolute size-[18px] rotate-0 scale-100 opacity-100 transition-all duration-500 ease-out dark:-rotate-90 dark:scale-50 dark:opacity-0" />
      <Moon className="absolute size-[18px] rotate-90 scale-50 opacity-0 transition-all duration-500 ease-out dark:rotate-0 dark:scale-100 dark:opacity-100" />
    </Button>
  )
}

/** Mantiene el color de la barra del sistema igual al fondo de la app */
export function SincronizarBarra() {
  const { resolvedTheme } = useTheme()
  useEffect(() => {
    // Mientras se ve la animación de apertura, la barra va azul (la maneja index.html)
    if (document.getElementById('splash')) return
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLOR_BARRA[resolvedTheme === 'dark' ? 'dark' : 'light'])
  }, [resolvedTheme])
  return null
}
