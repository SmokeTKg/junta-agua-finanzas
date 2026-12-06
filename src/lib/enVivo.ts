import { useEffect, useRef } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './supabase'

// Un solo canal de Realtime para toda la app; cada pantalla se suscribe como oyente.
const oyentes = new Set<() => void>()
let canal: RealtimeChannel | null = null
let espera: number | undefined

function notificar() {
  window.clearTimeout(espera)
  espera = window.setTimeout(() => oyentes.forEach((f) => f()), 250)
}

/** Llamar después de registrar o anular en este teléfono */
export function avisarCambioMovimientos() {
  notificar()
}

/** Ejecuta `alCambiar` cuando cambian los movimientos (aquí o en otro teléfono) */
export function useAlCambiarMovimientos(alCambiar: () => void) {
  const ref = useRef(alCambiar)
  useEffect(() => {
    ref.current = alCambiar
  })

  useEffect(() => {
    const oyente = () => ref.current()
    oyentes.add(oyente)

    // En la demo no hay servidor remoto que avise de cambios; los cambios locales ya llaman a notificar()
    if (!canal && !__MODO_DEMO__) {
      canal = supabase
        .channel('movimientos-en-vivo')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'movimientos' }, notificar)
        .subscribe()
    }

    const alVolver = () => {
      if (document.visibilityState === 'visible') oyente()
    }
    document.addEventListener('visibilitychange', alVolver)

    return () => {
      oyentes.delete(oyente)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [])
}
