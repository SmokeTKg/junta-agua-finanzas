import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { CloudUpload, Download, FileText, LayoutGrid, ListOrdered, LogOut, Plus, RefreshCw, WifiOff } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cargarCategorias } from '@/hooks/useCategorias'
import { SelectorTema } from '@/components/SelectorTema'
import { useInstalar } from '@/components/InstalarApp'
import { enviarPendientes, useEnviando, useEnvioAutomatico, usePendientes } from '@/lib/colaOffline'
import { ETIQUETA_ROL } from '@/lib/formato'
import { MARCA } from '@/lib/marca'
import { reiniciarDemo } from '@/lib/demo'
import { useEnLinea } from '@/lib/red'
import { useSesion } from '@/sesion'

const ENLACES = [
  { a: '/', texto: 'Resumen', Icono: LayoutGrid, soloRegistro: false },
  { a: '/registrar', texto: 'Registrar', Icono: Plus, soloRegistro: true },
  { a: '/movimientos', texto: 'Movimientos', Icono: ListOrdered, soloRegistro: false },
  { a: '/reportes', texto: 'Reportes', Icono: FileText, soloRegistro: false },
]

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase() || '?'
}

export default function Layout() {
  const { perfil, usuario, puedeRegistrar, salir } = useSesion()
  const enlaces = ENLACES.filter((e) => puedeRegistrar || !e.soloRegistro)
  const pendientes = usePendientes(usuario?.id ?? null)
  useEnvioAutomatico(usuario?.id ?? null)

  // Descargar las categorías al abrir (y al volver la señal) para poder registrar sin señal
  useEffect(() => {
    const precargar = () => void cargarCategorias().catch(() => undefined)
    precargar()
    window.addEventListener('online', precargar)
    return () => window.removeEventListener('online', precargar)
  }, [])

  const instalacion = useInstalar()

  // Cierra sin preguntar, con una despedida breve (fundido) para que no sea un salto brusco.
  // Si quedaron registros sin enviar no se pierden: se envían al volver a entrar.
  const [saliendo, setSaliendo] = useState(false)
  const cerrarSesion = () => {
    if (saliendo) return
    const n = pendientes.length
    setSaliendo(true)
    window.setTimeout(() => {
      void salir().then(() => {
        if (n > 0)
          toast(`${n === 1 ? 'Quedó 1 registro guardado' : `Quedaron ${n} registros guardados`} en este dispositivo`, {
            description: 'Se enviarán cuando vuelva a entrar con este mismo usuario.',
          })
      })
    }, 1100)
  }

  return (
    <div className="flex min-h-dvh flex-col">
      {__MODO_DEMO__ && (
        <div role="note" className="flex flex-wrap items-center justify-center gap-x-3 bg-accent px-3 py-1.5 text-center text-xs text-accent-foreground">
          <span>Modo demo · datos ficticios guardados solo en este navegador</span>
          <button type="button" onClick={reiniciarDemo} className="font-medium underline underline-offset-2">
            Restablecer datos
          </button>
        </div>
      )}
      <header className="sticky top-0 z-30 border-b bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-lg items-center gap-3 px-4 md:h-16 md:max-w-4xl md:gap-4 md:px-6 lg:gap-6">
          {/* Logo + nombre: el bloque de texto mide lo mismo que el ícono (36 px) y queda centrado */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 md:flex-none">
            {/* Gota de la marca (la misma del ícono de la app), sin cuadro de fondo */}
            <svg viewBox="128 92 256 364" className="h-[30px] w-[21px] shrink-0 text-primary" aria-hidden="true">
              <path d="M256 92c-62 86-128 160-128 236a128 128 0 0 0 256 0c0-76-66-150-128-236z" fill="currentColor" />
              <path d="M196 332a60 60 0 0 0 60 60" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="24" strokeLinecap="round" fill="none" />
            </svg>
            <div className="flex h-9 min-w-0 -translate-y-[0.5px] flex-col justify-center">
              <div className="truncate text-[15px] leading-[18px] font-semibold tracking-tight">{MARCA.nombre}</div>
              <div className="truncate text-[12.5px] leading-4 text-muted-foreground">{MARCA.comunidad}</div>
            </div>
          </div>

          {/* Tablet y computadora: el menú va arriba, junto al nombre */}
          <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Secciones">
            {enlaces.map(({ a, texto, Icono }) => (
              <NavLink
                key={a}
                to={a}
                end={a === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors',
                    isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                <Icono className="hidden size-4 lg:block" />
                {texto}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1">
          {/* Instalar: visible y discreto; desaparece solo cuando la app ya está instalada */}
          {instalacion.visible && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void instalacion.instalar()}
              aria-label="Instalar la app"
              className="mr-1 h-8 gap-1.5 rounded-full border-primary/30 px-3 text-primary hover:bg-primary/10 hover:text-primary max-[359px]:px-2 dark:border-primary/40 dark:hover:bg-primary/15"
            >
              <Download className="size-4" />
              <span className="max-[359px]:hidden">Instalar</span>
            </Button>
          )}
          <SelectorTema />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-9 rounded-full" aria-label="Cuenta">
                <Avatar>
                  <AvatarFallback className="bg-accent text-xs font-medium text-accent-foreground">
                    {iniciales(perfil?.nombre ?? usuario?.email ?? '')}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="truncate text-sm font-medium text-foreground">{perfil?.nombre}</div>
                <div className="truncate text-xs text-muted-foreground">{usuario?.email}</div>
                {perfil && <div className="mt-1 text-xs text-muted-foreground">{ETIQUETA_ROL[perfil.rol]}</div>}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={cerrarSesion} variant="destructive">
                <LogOut />
                Cerrar sesión
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {instalacion.ventana}
          </div>
        </div>
        <EstadoConexion />
      </header>

      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 md:max-w-4xl md:px-6 md:pb-12 md:pt-8">
        <Outlet />
      </main>

      {/* Celular: menú abajo, al alcance del pulgar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${enlaces.length}, minmax(0, 1fr))` }}>
          {enlaces.map(({ a, texto, Icono }) => (
            <NavLink
              key={a}
              to={a}
              end={a === '/'}
              className={({ isActive }) =>
                cn(
                  'relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-x-6 top-0 h-0.5 rounded-b-full bg-primary" />}
                  <Icono className="size-5" strokeWidth={isActive ? 2.25 : 1.75} />
                  {texto}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      {saliendo && <Despedida />}
    </div>
  )
}

/** Pantalla breve al cerrar sesión: aparece con un fundido y luego entra la pantalla de inicio de sesión */
function Despedida() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] grid place-items-center bg-background duration-500 animate-in fade-in-0"
    >
      <div className="flex flex-col items-center text-center duration-700 animate-in fade-in-0 zoom-in-95">
        <svg viewBox="128 92 256 364" className="h-[52px] w-[37px] animate-pulse text-primary [animation-duration:1.6s]" aria-hidden="true">
          <path d="M256 92c-62 86-128 160-128 236a128 128 0 0 0 256 0c0-76-66-150-128-236z" fill="currentColor" />
          <path d="M196 332a60 60 0 0 0 60 60" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="24" strokeLinecap="round" fill="none" />
        </svg>
        <p className="mt-4 text-sm text-muted-foreground">Cerrando sesión…</p>
      </div>
    </div>
  )
}

/** Franja bajo el encabezado: sin señal, registros por enviar o con error */
function EstadoConexion() {
  const { usuario } = useSesion()
  const enLinea = useEnLinea()
  const enviando = useEnviando()
  const pendientes = usePendientes(usuario?.id ?? null)
  const conError = pendientes.filter((p) => p.error).length
  const n = pendientes.length
  const registros = (k: number) => `${k} ${k === 1 ? 'registro' : 'registros'}`

  if (enLinea && n === 0) return null

  let clase = 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200'
  let Icono = WifiOff
  let texto: string
  if (!enLinea) {
    texto =
      n > 0
        ? `Sin señal · ${registros(n)} ${n === 1 ? 'guardado' : 'guardados'}`
        : 'Sin señal · puede seguir registrando'
  } else if (conError > 0) {
    clase = 'border-red-200 bg-red-50 text-red-900 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-200'
    Icono = CloudUpload
    texto = `${registros(conError)} no se pudieron enviar · revise Movimientos`
  } else {
    clase = 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-200'
    Icono = enviando ? RefreshCw : CloudUpload
    texto = enviando ? `Enviando ${registros(n)}…` : `${registros(n)} por enviar`
  }

  return (
    <div role="status" className={cn('border-t text-xs font-medium', clase)}>
     <div className="mx-auto flex h-9 max-w-lg items-center gap-2 px-4 md:max-w-4xl md:px-6">
      <Icono className={cn('size-3.5 shrink-0', enviando && 'animate-spin')} />
      <span className="min-w-0 flex-1 truncate">{texto}</span>
      {enLinea && n > conError && usuario && (
        <Button
          variant="outline"
          size="xs"
          disabled={enviando}
          onClick={() => void enviarPendientes(usuario.id)}
          className="bg-white/70 dark:bg-white/10"
        >
          Enviar ahora
        </Button>
      )}
     </div>
    </div>
  )
}
