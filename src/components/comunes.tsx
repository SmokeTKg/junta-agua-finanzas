import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Info, TriangleAlert, WifiOff, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { desplazarMes, hoy, MESES, partes } from '@/lib/fechas'
import { numero2 } from '@/lib/formato'

/** Monto con el prefijo "L." discreto y dígitos alineados */
export function Monto({
  valor,
  signo = false,
  className,
}: {
  valor: number
  signo?: boolean
  className?: string
}) {
  const negativo = valor < 0
  const prefijo = negativo ? '−' : signo && valor > 0 ? '+' : ''
  return (
    <span className={cn('monto whitespace-nowrap', className)}>
      {prefijo}
      <span className="mr-[0.2em] text-[0.8em] font-normal text-muted-foreground">L.</span>
      {numero2(Math.abs(valor))}
    </span>
  )
}

/** Encabezado de página: título + acción opcional a la derecha */
export function EncabezadoPagina({ titulo, descripcion, accion }: { titulo: string; descripcion?: string; accion?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{titulo}</h1>
        {descripcion && <p className="text-sm text-muted-foreground">{descripcion}</p>}
      </div>
      {accion}
    </div>
  )
}

export function SelectorMes({
  anio,
  mes,
  onChange,
}: {
  anio: number
  mes: number
  onChange: (anio: number, mes: number) => void
}) {
  const actual = partes(hoy())
  const esActual = anio === actual.anio && mes === actual.mes
  const mover = (delta: number) => {
    const r = desplazarMes(anio, mes, delta)
    onChange(r.anio, r.mes)
  }

  return (
    <div className="flex items-center gap-1">
      {!esActual && (
        <Button variant="ghost" size="sm" className="text-primary" onClick={() => onChange(actual.anio, actual.mes)}>
          Hoy
        </Button>
      )}
      <div className="flex items-center rounded-lg border bg-card">
        <Button variant="ghost" size="icon" aria-label="Mes anterior" onClick={() => mover(-1)} className="size-9 rounded-r-none">
          <ChevronLeft />
        </Button>
        <span className="min-w-[7.5rem] px-1 text-center text-sm font-medium">
          {MESES[mes - 1]} {anio}
        </span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Mes siguiente"
          disabled={esActual}
          onClick={() => mover(1)}
          className="size-9 rounded-l-none"
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  )
}

const AVISOS: Record<'info' | 'sinSenal' | 'error', { icono: LucideIcon; clase: string }> = {
  info: { icono: Info, clase: '' },
  sinSenal: { icono: WifiOff, clase: 'border-amber-200 bg-amber-50 text-amber-900 *:data-[slot=alert-description]:text-amber-800 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-200 dark:*:data-[slot=alert-description]:text-amber-200/90' },
  error: { icono: TriangleAlert, clase: '' },
}

export function Aviso({
  tipo = 'info',
  titulo,
  children,
  className,
}: {
  tipo?: 'info' | 'sinSenal' | 'error'
  titulo?: string
  children?: ReactNode
  className?: string
}) {
  const { icono: Icono, clase } = AVISOS[tipo]
  return (
    <Alert variant={tipo === 'error' ? 'destructive' : 'default'} className={cn(clase, className)}>
      <Icono />
      {titulo && <AlertTitle>{titulo}</AlertTitle>}
      {children && <AlertDescription>{children}</AlertDescription>}
    </Alert>
  )
}

export function FilasCargando({ filas = 4 }: { filas?: number }) {
  return (
    <div className="divide-y" role="status" aria-label="Cargando">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-9 rounded-lg" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  )
}

export function EstadoVacio({ icono: Icono, titulo, texto }: { icono: LucideIcon; titulo: string; texto?: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 grid size-10 place-items-center rounded-lg border bg-muted/50 text-muted-foreground">
        <Icono className="size-5" />
      </div>
      <p className="text-sm font-medium">{titulo}</p>
      {texto && <p className="mt-1 text-sm text-muted-foreground">{texto}</p>}
    </div>
  )
}
