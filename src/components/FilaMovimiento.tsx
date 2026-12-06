import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { Monto } from '@/components/comunes'
import { ETIQUETA_METODO, lempiras } from '@/lib/formato'
import type { Movimiento } from '@/lib/tipos'

export function FilaMovimiento({
  m,
  onClick,
  pendiente,
  error,
}: {
  m: Movimiento
  onClick?: () => void
  pendiente?: boolean
  error?: string
}) {
  const ingreso = m.categoria.tipo === 'ingreso'
  const Icono = ingreso ? ArrowDownLeft : ArrowUpRight

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors enabled:hover:bg-muted/50 enabled:active:bg-muted"
    >
      <span
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-lg border',
          m.anulado ? 'text-muted-foreground/60' : ingreso ? 'text-serie-ingreso' : 'text-serie-egreso',
        )}
        aria-hidden="true"
      >
        <Icono className="size-4" />
      </span>

      <span className="min-w-0 flex-1">
        {/* Nombre completo: si es largo baja a una segunda línea en vez de cortarse */}
        <span className={cn('line-clamp-2 block text-sm leading-snug font-medium', m.anulado && 'text-muted-foreground line-through')}>
          {m.categoria.detalle}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="truncate">
            {ETIQUETA_METODO[m.metodo]}
            {m.cantidad > 1 && ` · ${m.cantidad} × ${lempiras(m.monto_unitario)}`}
            {m.nota && ` · ${m.nota}`}
          </span>
        </span>
        {(m.anulado || pendiente || error) && (
          <span className="mt-1 flex gap-1">
            {m.anulado && <Badge variant="secondary">Anulado</Badge>}
            {pendiente && !error && (
              <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300">
                Por enviar
              </Badge>
            )}
            {error && <Badge variant="destructive">No se pudo enviar</Badge>}
          </span>
        )}
      </span>

      <Monto
        valor={ingreso ? m.total : -m.total}
        signo
        className={cn('shrink-0 text-sm font-medium', m.anulado && 'text-muted-foreground line-through')}
      />
    </button>
  )
}
