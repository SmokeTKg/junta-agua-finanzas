import { useCallback, useEffect, useState } from 'react'
import { useAlCambiarMovimientos } from '../lib/enVivo'
import { guardarCache, leerCache } from '../lib/cacheLocal'
import { conLimite, esErrorDeRed } from '../lib/red'

interface Respuesta {
  data: unknown
  error: { message: string } | null
}

const LIMITE_MS = 15000

/**
 * Ejecuta una consulta a Supabase y la repite cuando:
 * cambian las dependencias, cambian los movimientos (en vivo) o la app vuelve a primer plano.
 * Con `claveCache`, guarda la última respuesta en el teléfono y la muestra si no hay señal.
 */
export function useConsulta<T>(consulta: () => PromiseLike<Respuesta>, dependencias: unknown[], claveCache?: string) {
  const [datos, setDatos] = useState<T | null>(() => (claveCache ? leerCache<T>(claveCache) : null))
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sinConexion, setSinConexion] = useState(false)
  const [version, setVersion] = useState(0)

  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  useAlCambiarMovimientos(recargar)

  useEffect(() => {
    const alVolver = () => recargar()
    window.addEventListener('online', alVolver)
    return () => window.removeEventListener('online', alVolver)
  }, [recargar])

  useEffect(() => {
    let activo = true
    setCargando(true)
    // Mostrar al instante lo guardado de este período mientras llega lo nuevo
    const previo = claveCache ? leerCache<T>(claveCache) : null
    if (previo !== null) setDatos(previo)

    const fallo = (mensaje: string) => {
      if (!activo) return
      const deRed = !navigator.onLine || esErrorDeRed(mensaje)
      const guardado = claveCache ? leerCache<T>(claveCache) : null
      setSinConexion(deRed)
      setError(traducirError(mensaje))
      // Sin señal: mostrar lo último guardado de este mismo período (o nada)
      if (deRed) setDatos(guardado)
      setCargando(false)
    }

    if (!navigator.onLine) {
      fallo('Sin conexión')
    } else {
      conLimite(consulta(), LIMITE_MS).then(
        ({ data, error }) => {
          if (!activo) return
          if (error) return fallo(error.message)
          setError(null)
          setSinConexion(false)
          setDatos(data as T)
          if (claveCache) guardarCache(claveCache, data)
          setCargando(false)
        },
        (e: unknown) => fallo(e instanceof Error ? e.message : String(e)),
      )
    }
    return () => {
      activo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencias, claveCache, version])

  return { datos, cargando, error, sinConexion, recargar }
}

export function traducirError(mensaje: string): string {
  if (esErrorDeRed(mensaje)) return 'Sin conexión a internet.'
  if (/row-level security/i.test(mensaje)) return 'Su usuario no tiene permiso para esta acción.'
  return mensaje
}
