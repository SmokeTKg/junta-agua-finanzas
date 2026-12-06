import { desplazarMes, partes, rangoMes, ultimoDia } from '@/lib/fechas'
import { redondear } from '@/lib/formato'
import type { Categoria, MetodoPago } from '@/lib/tipos'

/** Datos 100 % ficticios. Los mismos conceptos están en supabase/seed.sql */
export type CategoriaDemo = Categoria & { orden_efectivo: number | null; orden_transferencia: number | null }

const cat = (
  id: number,
  tipo: Categoria['tipo'],
  nombre: string,
  detalle: string,
  monto: number | null,
  metodo: MetodoPago,
  desglosar: boolean,
  orden: number,
  ordenEf: number | null = null,
  ordenTr: number | null = null,
): CategoriaDemo => ({
  id, tipo, nombre, detalle,
  monto_predeterminado: monto, metodo_predeterminado: metodo, desglosar_metodo: desglosar,
  orden, activa: true, orden_efectivo: ordenEf, orden_transferencia: ordenTr,
})

export const CATEGORIAS_DEMO: CategoriaDemo[] = [
  cat(1, 'ingreso', 'Cuota de agua', 'Recibo de pago mensual', 150, 'efectivo', true, 10, 10, 40),
  cat(2, 'ingreso', 'Cuota de agua', 'Recibo de pago mensual (comercio)', 250, 'efectivo', true, 20, 20, 30),
  cat(3, 'ingreso', 'Conexión nueva', 'Recibo por derecho de conexión', null, 'efectivo', true, 30, 60, 50),
  cat(4, 'ingreso', 'Multa', 'Multa por incumplimiento de turno', 100, 'efectivo', true, 40, 80, 70),
  cat(5, 'ingreso', 'Reconexión', 'Reconexión del servicio', 120, 'efectivo', false, 90),
  cat(6, 'ingreso', 'Proyecto', 'Aporte para proyecto comunitario', null, 'efectivo', false, 100),
  cat(7, 'ingreso', 'Otros ingresos', 'Otros ingresos', null, 'efectivo', false, 110),
  cat(8, 'egreso', 'Fontanero', 'Pago mensual del fontanero', 8000, 'efectivo', false, 10),
  cat(9, 'egreso', 'Mantenimiento', 'Gastos administrativos, reparación y mantenimiento', null, 'efectivo', false, 20),
  cat(10, 'egreso', 'Energía eléctrica', 'Pago de energía eléctrica (transferencia)', null, 'transferencia', false, 30),
]

export type FilaMovimiento = {
  id: string
  categoria_id: number
  fecha: string
  metodo: MetodoPago
  cantidad: number
  monto_unitario: number
  nota: string | null
  anulado: boolean
  anulado_motivo: string | null
  creado_por: string | null
  creado_en: string
}

/** Generador pseudoaleatorio con semilla: la misma demo se ve igual en cada visita del mismo mes */
function mulberry32(semilla: number) {
  let a = semilla
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Plan = { dia: number; categoria: number; metodo: MetodoPago; cantidad: [number, number]; monto?: [number, number]; nota?: string; probabilidad?: number }

const PLAN: Plan[] = [
  { dia: 3, categoria: 1, metodo: 'efectivo', cantidad: [24, 34] },
  { dia: 4, categoria: 1, metodo: 'transferencia', cantidad: [6, 12] },
  { dia: 5, categoria: 2, metodo: 'efectivo', cantidad: [4, 7] },
  { dia: 6, categoria: 2, metodo: 'transferencia', cantidad: [1, 3] },
  { dia: 8, categoria: 4, metodo: 'efectivo', cantidad: [1, 3] },
  { dia: 10, categoria: 5, metodo: 'efectivo', cantidad: [1, 2], probabilidad: 0.6 },
  { dia: 13, categoria: 3, metodo: 'efectivo', cantidad: [1, 1], monto: [1200, 2200], nota: 'Vivienda nueva, sector norte', probabilidad: 0.6 },
  { dia: 14, categoria: 3, metodo: 'transferencia', cantidad: [1, 1], monto: [1200, 2200], probabilidad: 0.35 },
  { dia: 2, categoria: 8, metodo: 'efectivo', cantidad: [1, 1] },
  { dia: 18, categoria: 9, metodo: 'efectivo', cantidad: [1, 1], monto: [900, 4200], nota: 'Reparación de tubería principal' },
  { dia: 4, categoria: 10, metodo: 'transferencia', cantidad: [1, 1], monto: [1100, 1900] },
  { dia: 23, categoria: 6, metodo: 'transferencia', cantidad: [1, 1], monto: [3000, 6000], nota: 'Aporte para el cercado del tanque', probabilidad: 0.5 },
  { dia: 24, categoria: 7, metodo: 'efectivo', cantidad: [1, 1], monto: [150, 600], probabilidad: 0.4 },
]

/** Movimientos del mes actual (hasta hoy) y de los dos anteriores */
export function generarMovimientos(fechaHoy: string): FilaMovimiento[] {
  const { anio, mes } = partes(fechaHoy)
  const filas: FilaMovimiento[] = []
  let n = 0
  for (const delta of [-2, -1, 0]) {
    const p = desplazarMes(anio, mes, delta)
    const azar = mulberry32(p.anio * 100 + p.mes)
    const entre = ([a, b]: [number, number]) => a + Math.floor(azar() * (b - a + 1))
    for (const paso of PLAN) {
      const usar = azar() <= (paso.probabilidad ?? 1)
      const cantidad = entre(paso.cantidad)
      const montoAzar = paso.monto ? Math.round(entre(paso.monto) / 50) * 50 : null
      const dia = Math.min(paso.dia, ultimoDia(p.anio, p.mes))
      const fecha = `${rangoMes(p.anio, p.mes).desde.slice(0, 8)}${String(dia).padStart(2, '0')}`
      if (!usar || fecha > fechaHoy) continue
      const c = CATEGORIAS_DEMO.find((x) => x.id === paso.categoria)!
      n++
      filas.push({
        id: `demo-${n}`,
        categoria_id: c.id,
        fecha,
        metodo: paso.metodo,
        cantidad,
        monto_unitario: redondear(c.monto_predeterminado ?? montoAzar ?? 100),
        nota: paso.nota ?? null,
        anulado: false,
        anulado_motivo: null,
        creado_por: 'demo-admin',
        creado_en: `${fecha}T${String(14 + (n % 5)).padStart(2, '0')}:${String((n * 7) % 60).padStart(2, '0')}:00Z`,
      })
    }
  }
  return filas
}
