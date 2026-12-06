import { useSyncExternalStore } from 'react'

/** true si el error parece de falta de señal (y no un error de datos o permisos) */
export function esErrorDeRed(mensaje: string | undefined | null): boolean {
  return /failed to fetch|fetch failed|networkerror|network request failed|load failed|aborted|abort|tiempo de espera|sin conexión/i.test(
    mensaje ?? '',
  )
}

export class ErrorTiempoAgotado extends Error {
  constructor() {
    super('Tiempo de espera agotado (sin conexión)')
  }
}

/** Corta una promesa que tarda demasiado (señal muy débil) */
export function conLimite<T>(promesa: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = window.setTimeout(() => reject(new ErrorTiempoAgotado()), ms)
    Promise.resolve(promesa).then(
      (v) => {
        window.clearTimeout(t)
        resolve(v)
      },
      (e: unknown) => {
        window.clearTimeout(t)
        reject(e)
      },
    )
  })
}

function suscribirRed(aviso: () => void) {
  window.addEventListener('online', aviso)
  window.addEventListener('offline', aviso)
  return () => {
    window.removeEventListener('online', aviso)
    window.removeEventListener('offline', aviso)
  }
}

/** Estado de la conexión del teléfono (se actualiza solo) */
export function useEnLinea(): boolean {
  return useSyncExternalStore(suscribirRed, () => navigator.onLine)
}
