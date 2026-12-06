import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import { avisarCambioMovimientos } from './enVivo'
import { conLimite, esErrorDeRed } from './red'
import type { Categoria, MetodoPago, Movimiento } from './tipos'

/**
 * Cola de registros guardados en el teléfono cuando no hay señal.
 * Cada registro lleva su propio id (uuid) generado en el teléfono: si se envía dos veces,
 * la base de datos lo rechaza como duplicado y se da por enviado. Así nunca se duplica.
 */
export interface Pendiente {
  id: string
  categoria_id: number
  fecha: string
  metodo: MetodoPago
  cantidad: number
  monto_unitario: number
  nota: string | null
  creado_por: string
  creado_en: string
  /** copia de la categoría para mostrarla sin señal */
  categoria: Pick<Categoria, 'id' | 'tipo' | 'nombre' | 'detalle'>
  /** error de datos/permisos del último intento (no de señal) */
  error?: string
}

const CLAVE = 'cola-movimientos-v1'
const LIMITE_ENVIO_MS = 15000

function leer(): Pendiente[] {
  try {
    const t = localStorage.getItem(CLAVE)
    return t ? (JSON.parse(t) as Pendiente[]) : []
  } catch {
    return []
  }
}

let items: Pendiente[] = leer()
let enviando = false
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())

function guardar(nuevos: Pendiente[]) {
  items = nuevos
  try {
    localStorage.setItem(CLAVE, JSON.stringify(items))
  } catch {
    /* almacenamiento lleno o bloqueado */
  }
  avisar()
}

function suscribir(f: () => void) {
  oyentes.add(f)
  return () => oyentes.delete(f)
}

export function agregarPendiente(p: Pendiente) {
  guardar([...items.filter((i) => i.id !== p.id), p])
}

/** Devuelve true si estaba en la cola (aún no se había enviado) */
export function quitarPendiente(id: string): boolean {
  const estaba = items.some((i) => i.id === id)
  if (estaba) guardar(items.filter((i) => i.id !== id))
  return estaba
}

export function usePendientes(userId: string | null): Pendiente[] {
  const todos = useSyncExternalStore(suscribir, () => items)
  return useMemo(() => todos.filter((i) => i.creado_por === userId), [todos, userId])
}

export function useEnviando(): boolean {
  return useSyncExternalStore(suscribir, () => enviando)
}

/** Para mostrar un pendiente con el mismo diseño que un movimiento */
export function pendienteComoMovimiento(p: Pendiente): Movimiento {
  return {
    id: p.id,
    fecha: p.fecha,
    metodo: p.metodo,
    cantidad: p.cantidad,
    monto_unitario: p.monto_unitario,
    total: Math.round(p.cantidad * p.monto_unitario * 100) / 100,
    nota: p.nota,
    anulado: false,
    anulado_motivo: null,
    creado_en: p.creado_en,
    categoria: p.categoria,
  }
}

/** Separa los datos que van a la tabla `movimientos` */
export function filaParaInsertar(p: Pendiente) {
  return {
    id: p.id,
    categoria_id: p.categoria_id,
    fecha: p.fecha,
    metodo: p.metodo,
    cantidad: p.cantidad,
    monto_unitario: p.monto_unitario,
    nota: p.nota,
    creado_por: p.creado_por,
    creado_en: p.creado_en,
  }
}

/** Envía los pendientes del usuario. Se detiene al primer error de señal. */
export async function enviarPendientes(userId: string): Promise<number> {
  if (enviando || !navigator.onLine) return 0
  const propios = items.filter((i) => i.creado_por === userId)
  if (propios.length === 0) return 0

  enviando = true
  avisar()
  let enviados = 0
  try {
    for (const p of propios) {
      let mensaje: string | null = null
      let codigo: string | undefined
      try {
        const { error } = await conLimite(supabase.from('movimientos').insert(filaParaInsertar(p)), LIMITE_ENVIO_MS)
        mensaje = error?.message ?? null
        codigo = error?.code
      } catch (e) {
        mensaje = e instanceof Error ? e.message : String(e)
      }

      // 23505 = ya existe ese id: se había enviado antes
      if (mensaje === null || codigo === '23505') {
        quitarPendiente(p.id)
        enviados++
      } else if (esErrorDeRed(mensaje)) {
        break
      } else {
        guardar(items.map((i) => (i.id === p.id ? { ...i, error: mensaje ?? 'Error desconocido' } : i)))
      }
    }
  } finally {
    enviando = false
    avisar()
  }
  if (enviados > 0) avisarCambioMovimientos()
  return enviados
}

/** Envía la cola al abrir la app, al volver la señal y cada 30 s mientras haya pendientes */
export function useEnvioAutomatico(userId: string | null) {
  const pendientes = usePendientes(userId).length
  useEffect(() => {
    if (!userId) return
    const intentar = () => void enviarPendientes(userId)
    intentar()
    window.addEventListener('online', intentar)
    const alVolver = () => document.visibilityState === 'visible' && intentar()
    document.addEventListener('visibilitychange', alVolver)
    const intervalo = pendientes > 0 ? window.setInterval(intentar, 30000) : undefined
    return () => {
      window.removeEventListener('online', intentar)
      document.removeEventListener('visibilitychange', alVolver)
      window.clearInterval(intervalo)
    }
  }, [userId, pendientes])
}
