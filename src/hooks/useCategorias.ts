import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { conLimite } from '../lib/red'
import type { Categoria } from '../lib/tipos'
import { traducirError } from './useConsulta'

const CLAVE_LOCAL = 'categorias-v1'

function leerGuardadas(): Categoria[] | null {
  try {
    const texto = localStorage.getItem(CLAVE_LOCAL)
    return texto ? (JSON.parse(texto) as Categoria[]) : null
  } catch {
    return null
  }
}

let enMemoria: Categoria[] | null = leerGuardadas()
let descarga: Promise<Categoria[]> | null = null

/**
 * Descarga las categorías activas y las guarda en el teléfono.
 * Se llama al abrir la app para que Registrar funcione aunque luego se vaya la señal.
 */
export function cargarCategorias(): Promise<Categoria[]> {
  if (!navigator.onLine) return Promise.reject(new Error('Sin conexión'))
  descarga ??= conLimite(
    supabase
      .from('categorias')
      .select('id, tipo, nombre, detalle, monto_predeterminado, metodo_predeterminado, desglosar_metodo, orden, activa')
      .eq('activa', true)
      .order('tipo')
      .order('orden'),
    15000,
  )
    .then(({ data, error }) => {
      if (error) throw new Error(error.message)
      const lista = (data as Categoria[]).map((c) => ({
        ...c,
        monto_predeterminado: c.monto_predeterminado == null ? null : Number(c.monto_predeterminado),
      }))
      enMemoria = lista
      try {
        localStorage.setItem(CLAVE_LOCAL, JSON.stringify(lista))
      } catch {
        /* almacenamiento no disponible */
      }
      return lista
    })
    .finally(() => {
      descarga = null
    })
  return descarga
}

/** Categorías activas: muestra al instante las guardadas y las actualiza si hay señal. */
export function useCategorias() {
  const [categorias, setCategorias] = useState<Categoria[]>(() => enMemoria ?? [])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let activo = true
    cargarCategorias().then(
      (lista) => {
        if (!activo) return
        setCategorias(lista)
        setError(null)
        setCargando(false)
      },
      (e: unknown) => {
        if (!activo) return
        setError(
          enMemoria
            ? null
            : `${traducirError(e instanceof Error ? e.message : String(e))} Abra la app una vez con señal para descargar las categorías.`,
        )
        setCargando(false)
      },
    )
    return () => {
      activo = false
    }
  }, [])

  return { categorias, cargando, error }
}
