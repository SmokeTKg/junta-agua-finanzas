export type TipoMovimiento = 'ingreso' | 'egreso'
export type MetodoPago = 'efectivo' | 'transferencia'
export type Rol = 'admin' | 'tesorero' | 'consulta'

export interface Perfil {
  id: string
  nombre: string
  rol: Rol
}

export interface Categoria {
  id: number
  tipo: TipoMovimiento
  nombre: string
  detalle: string
  monto_predeterminado: number | null
  metodo_predeterminado: MetodoPago
  desglosar_metodo: boolean
  orden: number
  activa: boolean
}

export interface Movimiento {
  id: string
  fecha: string
  metodo: MetodoPago
  cantidad: number
  monto_unitario: number
  total: number
  nota: string | null
  anulado: boolean
  anulado_motivo: string | null
  creado_en: string
  categoria: Pick<Categoria, 'id' | 'tipo' | 'nombre' | 'detalle'>
}

/** Columnas que se piden a Supabase para listar movimientos */
export const SELECT_MOVIMIENTO =
  'id, fecha, metodo, cantidad, monto_unitario, total, nota, anulado, anulado_motivo, creado_en, categoria:categorias(id, tipo, nombre, detalle)'

export interface Resumen {
  total_ingresos: number
  total_egresos: number
  balance_neto: number
  ingresos_efectivo: number
  ingresos_transferencia: number
  egresos_efectivo: number
  egresos_transferencia: number
  num_movimientos: number
}

export interface FilaReporte {
  tipo: TipoMovimiento
  orden: number
  concepto: string
  detalle: string
  cantidad: number
  valor: number | null
  total: number
}

export interface Rango {
  desde: string // YYYY-MM-DD
  hasta: string // YYYY-MM-DD
}

// Postgres "numeric" puede llegar como texto: se normaliza a número
const num = (v: unknown) => Number(v ?? 0)

export function normalizarMovimiento(m: Movimiento): Movimiento {
  return { ...m, cantidad: num(m.cantidad), monto_unitario: num(m.monto_unitario), total: num(m.total) }
}

export function normalizarResumen(r: Partial<Resumen> | undefined): Resumen {
  return {
    total_ingresos: num(r?.total_ingresos),
    total_egresos: num(r?.total_egresos),
    balance_neto: num(r?.balance_neto),
    ingresos_efectivo: num(r?.ingresos_efectivo),
    ingresos_transferencia: num(r?.ingresos_transferencia),
    egresos_efectivo: num(r?.egresos_efectivo),
    egresos_transferencia: num(r?.egresos_transferencia),
    num_movimientos: num(r?.num_movimientos),
  }
}

export function normalizarFila(f: FilaReporte): FilaReporte {
  return { ...f, cantidad: num(f.cantidad), valor: f.valor == null ? null : num(f.valor), total: num(f.total) }
}
