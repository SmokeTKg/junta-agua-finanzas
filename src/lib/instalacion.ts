import { useSyncExternalStore } from 'react'

/**
 * Instalar la app en el dispositivo (celular, tablet o computadora).
 * - Android y computadora con Chrome/Edge/Brave: el navegador tiene su propia ventana de instalación.
 * - iPhone/iPad y Safari en Mac: Apple no permite esa ventana; se instala desde el menú del navegador.
 */
interface EventoInstalacion extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type Plataforma = 'ios' | 'android' | 'mac-safari' | 'firefox' | 'escritorio'

/** true si ya se está usando como app instalada (no dentro del navegador) */
function esModoApp(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

export function plataforma(): Plataforma {
  const ua = navigator.userAgent
  const ipadComoMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  if (/iphone|ipad|ipod/i.test(ua) || ipadComoMac) return 'ios'
  if (/android/i.test(ua)) return 'android'
  if (/firefox/i.test(ua)) return 'firefox'
  if (/macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome|chromium|edg\//i.test(ua)) return 'mac-safari'
  return 'escritorio'
}

let evento: EventoInstalacion | null = null
let instalada = esModoApp()
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())

// El navegador avisa una sola vez, muy temprano, que se puede instalar.
// Se guarda el aviso (y se evita que el navegador muestre su propio cartel por su cuenta).
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  evento = e as EventoInstalacion
  avisar()
})
window.addEventListener('appinstalled', () => {
  evento = null
  instalada = true
  avisar()
})

function suscribir(f: () => void) {
  oyentes.add(f)
  return () => oyentes.delete(f)
}

type Estado = 'instalada' | 'directa' | 'manual'
const estadoActual = (): Estado => (instalada ? 'instalada' : evento ? 'directa' : 'manual')

export function useInstalacion() {
  const estado = useSyncExternalStore(suscribir, estadoActual)
  return {
    /** Ya se abrió como app instalada: no hace falta ofrecer instalarla */
    instalada: estado === 'instalada',
    /** El navegador puede mostrar su propia ventana de instalación */
    directa: estado === 'directa',
  }
}

/** Abre la ventana de instalación del navegador. Devuelve true si se aceptó. */
export async function instalarDirecto(): Promise<boolean> {
  if (!evento) return false
  const e = evento
  await e.prompt()
  const { outcome } = await e.userChoice
  evento = null
  avisar()
  return outcome === 'accepted'
}
