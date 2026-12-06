/**
 * Guarda en el teléfono la última respuesta de algunas consultas (dashboard, movimientos, reporte)
 * para poder mostrarlas sin señal. Se conservan solo las más recientes.
 */
const PREFIJO = 'cache-v1:'
const INDICE = 'cache-v1-indice'
const MAXIMO = 20

function leerIndice(): string[] {
  try {
    return JSON.parse(localStorage.getItem(INDICE) ?? '[]') as string[]
  } catch {
    return []
  }
}

export function leerCache<T>(clave: string): T | null {
  try {
    const t = localStorage.getItem(PREFIJO + clave)
    return t ? (JSON.parse(t) as T) : null
  } catch {
    return null
  }
}

export function guardarCache(clave: string, valor: unknown) {
  try {
    const indice = [clave, ...leerIndice().filter((k) => k !== clave)]
    for (const vieja of indice.slice(MAXIMO)) localStorage.removeItem(PREFIJO + vieja)
    localStorage.setItem(INDICE, JSON.stringify(indice.slice(0, MAXIMO)))
    localStorage.setItem(PREFIJO + clave, JSON.stringify(valor))
  } catch {
    /* almacenamiento lleno o bloqueado */
  }
}

export function limpiarCache() {
  try {
    for (const k of leerIndice()) localStorage.removeItem(PREFIJO + k)
    localStorage.removeItem(INDICE)
  } catch {
    /* sin acceso */
  }
}
