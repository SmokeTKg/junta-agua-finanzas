import type { MetodoPago, Rol } from './tipos'

const dosDecimales = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const entero = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

export const redondear = (v: number) => Math.round(v * 100) / 100

/** L. 1,234.50 */
export const lempiras = (v: number) => `L. ${dosDecimales.format(v)}`

/** 1,234.50 */
export const numero2 = (v: number) => dosDecimales.format(v)

/** Igual que el reporte en papel: 22,875 si es entero, 6,934.78 si tiene centavos */
export const numeroReporte = (v: number) =>
  Number.isInteger(redondear(v)) ? entero.format(v) : dosDecimales.format(v)

export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
}

export const ETIQUETA_ROL: Record<Rol, string> = {
  admin: 'Administrador',
  tesorero: 'Tesorero',
  consulta: 'Solo consulta',
}

/** Acepta "1,312.50", "1312.50" o "1312,50" */
export function parsearMonto(texto: string): number {
  let t = texto.trim().replace(/\s/g, '').replace(/^L\.?/i, '')
  if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.')
  else t = t.replace(/,/g, '')
  const n = Number(t)
  return Number.isFinite(n) && n > 0 ? redondear(n) : 0
}
