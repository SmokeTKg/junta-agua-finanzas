import type { Rango } from './tipos'

export const ZONA = 'America/Tegucigalpa'

export const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

const pad = (n: number) => String(n).padStart(2, '0')

/** Fecha de hoy en Honduras, formato YYYY-MM-DD */
export function hoy(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date())
}

export function partes(fecha: string) {
  const [anio, mes, dia] = fecha.split('-').map(Number)
  return { anio, mes, dia }
}

export function ultimoDia(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate()
}

export function rangoMes(anio: number, mes: number): Rango {
  return { desde: `${anio}-${pad(mes)}-01`, hasta: `${anio}-${pad(mes)}-${pad(ultimoDia(anio, mes))}` }
}

export function desplazarMes(anio: number, mes: number, delta: number) {
  const indice = anio * 12 + (mes - 1) + delta
  return { anio: Math.floor(indice / 12), mes: (indice % 12) + 1 }
}

/** 25/11/2026 */
export function fechaCorta(fecha: string): string {
  const { anio, mes, dia } = partes(fecha)
  return `${pad(dia)}/${pad(mes)}/${anio}`
}

/** mié 25 de noviembre */
export function fechaLarga(fecha: string): string {
  const { anio, mes, dia } = partes(fecha)
  const diaSemana = DIAS[new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay()]
  return `${diaSemana} ${dia} de ${MESES[mes - 1].toLowerCase()}`
}

export function fechaHora(iso: string): string {
  return new Intl.DateTimeFormat('es-HN', { timeZone: ZONA, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
}

/** "Octubre 2026", "Septiembre - Octubre 2026" o "01/10/2026 al 15/10/2026" */
export function tituloPeriodo({ desde, hasta }: Rango): string {
  const a = partes(desde)
  const b = partes(hasta)
  const mesesCompletos = a.dia === 1 && b.dia === ultimoDia(b.anio, b.mes)
  if (mesesCompletos) {
    if (a.anio === b.anio && a.mes === b.mes) return `${MESES[a.mes - 1]} ${a.anio}`
    if (a.anio === b.anio) {
      if (a.mes === 1 && b.mes === 12) return `Año ${a.anio}`
      return `${MESES[a.mes - 1]} - ${MESES[b.mes - 1]} ${b.anio}`
    }
    return `${MESES[a.mes - 1]} ${a.anio} - ${MESES[b.mes - 1]} ${b.anio}`
  }
  if (desde === hasta) return fechaCorta(desde)
  return `${fechaCorta(desde)} al ${fechaCorta(hasta)}`
}
