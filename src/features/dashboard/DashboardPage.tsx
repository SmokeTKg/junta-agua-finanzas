import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, ChartColumn, Inbox, TrendingDown, TrendingUp } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { desplazarMes, hoy, MESES, partes, rangoMes } from '@/lib/fechas'
import { lempiras, redondear } from '@/lib/formato'
import {
  normalizarMovimiento,
  normalizarResumen,
  SELECT_MOVIMIENTO,
  type Movimiento,
  type Resumen,
  type TipoMovimiento,
} from '@/lib/tipos'
import { usePendientes, type Pendiente } from '@/lib/colaOffline'
import { useConsulta } from '@/hooks/useConsulta'
import { useSesion } from '@/sesion'
import { Aviso, EncabezadoPagina, EstadoVacio, FilasCargando, Monto, SelectorMes } from '@/components/comunes'
import { FilaMovimiento } from '@/components/FilaMovimiento'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { PuntoDiario } from './GraficoSemanal'

// Recharts se descarga aparte para que la app abra rápido con poca señal
const GraficoSemanal = lazy(() => import('./GraficoSemanal').then((m) => ({ default: m.GraficoSemanal })))

export default function DashboardPage() {
  const { usuario } = useSesion()
  const [periodo, setPeriodo] = useState(() => partes(hoy()))
  const rango = rangoMes(periodo.anio, periodo.mes)
  const previo = desplazarMes(periodo.anio, periodo.mes, -1)
  const rangoPrevio = rangoMes(previo.anio, previo.mes)
  const pendientesMes = usePendientes(usuario?.id ?? null).filter((p) => p.fecha >= rango.desde && p.fecha <= rango.hasta)

  const resumen = useConsulta<Resumen[]>(
    () => supabase.rpc('resumen_periodo', { p_desde: rango.desde, p_hasta: rango.hasta }),
    [rango.desde, rango.hasta],
    `resumen-${rango.desde}`,
  )
  const resumenPrevio = useConsulta<Resumen[]>(
    () => supabase.rpc('resumen_periodo', { p_desde: rangoPrevio.desde, p_hasta: rangoPrevio.hasta }),
    [rangoPrevio.desde, rangoPrevio.hasta],
    `resumen-${rangoPrevio.desde}`,
  )
  const diario = useConsulta<{ fecha: string; total: number; categoria: { tipo: TipoMovimiento } }[]>(
    () =>
      supabase
        .from('movimientos')
        .select('fecha, total, categoria:categorias(tipo)')
        .gte('fecha', rango.desde)
        .lte('fecha', rango.hasta)
        .eq('anulado', false),
    [rango.desde, rango.hasta],
    `diario-${rango.desde}`,
  )
  const ultimos = useConsulta<Movimiento[]>(
    () =>
      supabase
        .from('movimientos')
        .select(SELECT_MOVIMIENTO)
        .gte('fecha', rango.desde)
        .lte('fecha', rango.hasta)
        .eq('anulado', false)
        .order('creado_en', { ascending: false })
        .limit(5),
    [rango.desde, rango.hasta],
    `ultimos-${rango.desde}`,
  )

  const r = resumen.datos ? normalizarResumen(resumen.datos[0]) : null
  const rPrevio = resumenPrevio.datos ? normalizarResumen(resumenPrevio.datos[0]) : null
  const puntos: PuntoDiario[] = (diario.datos ?? []).map((d) => ({
    fecha: d.fecha,
    total: Number(d.total),
    tipo: d.categoria.tipo,
  }))
  const nombreMes = MESES[periodo.mes - 1]
  const mesPrevioCorto = MESES[previo.mes - 1].slice(0, 3).toLowerCase()

  return (
    <div className="grid gap-4">
      <EncabezadoPagina
        titulo="Resumen"
        accion={<SelectorMes anio={periodo.anio} mes={periodo.mes} onChange={(anio, mes) => setPeriodo({ anio, mes, dia: 1 })} />}
      />

      {resumen.error && (
        <Aviso tipo={resumen.sinConexion ? 'sinSenal' : 'error'}>
          {resumen.sinConexion
            ? r
              ? 'Sin señal. Estos totales son de la última vez que hubo conexión.'
              : 'Sin señal y sin datos guardados de este mes. Puede seguir registrando.'
            : resumen.error}
        </Aviso>
      )}
      {pendientesMes.length > 0 && <Aviso tipo="sinSenal">{textoPendientes(pendientesMes)}</Aviso>}

      {/* Balance del mes (en tablet/computadora: balance a la izquierda, ingresos y egresos a la derecha) */}
      <Card className="md:grid md:grid-cols-2 md:items-center md:gap-0">
        <CardHeader>
          <CardDescription>Balance neto · {nombreMes}</CardDescription>
          {r ? (
            <CardTitle className="text-3xl font-semibold tracking-tight">
              <Monto valor={r.balance_neto} className={r.balance_neto < 0 ? 'text-destructive' : ''} />
            </CardTitle>
          ) : (
            <Skeleton className="h-9 w-48" />
          )}
          <CardDescription className="text-xs">
            {r ? `${r.num_movimientos} ${r.num_movimientos === 1 ? 'registro' : 'registros'}` : ' '}
          </CardDescription>
        </CardHeader>
        <Separator className="md:hidden" />
        <CardContent className="grid grid-cols-2 gap-4 md:border-l md:py-1 md:pl-6">
          <Indicador
            etiqueta="Ingresos"
            color="bg-serie-ingreso"
            valor={r?.total_ingresos}
            anterior={rPrevio?.total_ingresos}
            mesPrevio={mesPrevioCorto}
          />
          <Indicador
            etiqueta="Egresos"
            color="bg-serie-egreso"
            valor={r?.total_egresos}
            anterior={rPrevio?.total_egresos}
            mesPrevio={mesPrevioCorto}
          />
        </CardContent>
      </Card>

      {/* Gráfico */}
      <Card>
        <CardHeader>
          <CardTitle>Ingresos y egresos por semana</CardTitle>
          <CardDescription>Días del mes de {nombreMes.toLowerCase()}</CardDescription>
        </CardHeader>
        <CardContent className="px-2">
          {diario.datos && puntos.length === 0 ? (
            <EstadoVacio icono={ChartColumn} titulo="Sin movimientos este mes" texto="El gráfico aparecerá al registrar ingresos o egresos." />
          ) : diario.datos ? (
            <Suspense fallback={<Skeleton className="mx-2 h-56 md:h-72" />}>
              <GraficoSemanal puntos={puntos} anio={periodo.anio} mes={periodo.mes} />
            </Suspense>
          ) : (
            <Skeleton className="mx-2 h-56 md:h-72" />
          )}
        </CardContent>
      </Card>

      {/* Efectivo vs transferencia */}
      {r && <DesgloseMetodo r={r} />}

      {/* Actividad reciente */}
      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle>Actividad reciente</CardTitle>
          <CardAction>
            <Button variant="ghost" size="sm" asChild className="-mr-2 text-primary">
              <Link to="/movimientos">
                Ver todo <ArrowRight />
              </Link>
            </Button>
          </CardAction>
        </CardHeader>
        {ultimos.datos && ultimos.datos.length > 0 ? (
          <div className="divide-y">
            {ultimos.datos.map(normalizarMovimiento).map((m) => (
              <FilaMovimiento key={m.id} m={m} />
            ))}
          </div>
        ) : ultimos.cargando ? (
          <FilasCargando filas={3} />
        ) : (
          <EstadoVacio icono={Inbox} titulo="Sin registros este mes" texto="Los ingresos y egresos aparecerán aquí." />
        )}
      </Card>
    </div>
  )
}

function Indicador({
  etiqueta,
  color,
  valor,
  anterior,
  mesPrevio,
}: {
  etiqueta: string
  color: string
  valor: number | undefined
  anterior: number | undefined
  mesPrevio: string
}) {
  const cambio = valor !== undefined && anterior ? ((valor - anterior) / anterior) * 100 : null
  const Flecha = cambio !== null && cambio < 0 ? TrendingDown : TrendingUp
  return (
    <div className="grid gap-1">
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className={`size-2 rounded-[2px] ${color}`} aria-hidden="true" />
        {etiqueta}
      </span>
      {valor !== undefined ? (
        <Monto valor={valor} className="text-base font-semibold" />
      ) : (
        <Skeleton className="h-6 w-24" />
      )}
      <span className="flex h-4 items-center gap-1 text-xs text-muted-foreground">
        {cambio !== null && Number.isFinite(cambio) && (
          <>
            <Flecha className="size-3.5" />
            {cambio > 0 ? '+' : ''}
            {cambio.toFixed(1)}% vs. {mesPrevio}
          </>
        )}
      </span>
    </div>
  )
}

function DesgloseMetodo({ r }: { r: Resumen }) {
  const filas = [
    { etiqueta: 'Ingresos', ef: r.ingresos_efectivo, tr: r.ingresos_transferencia },
    { etiqueta: 'Egresos', ef: -r.egresos_efectivo, tr: -r.egresos_transferencia },
  ]
  const netoEf = r.ingresos_efectivo - r.egresos_efectivo
  const netoTr = r.ingresos_transferencia - r.egresos_transferencia

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-3">
        <CardTitle>Efectivo y transferencias</CardTitle>
        <CardDescription>El neto en efectivo es lo que debería haber en caja.</CardDescription>
      </CardHeader>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Concepto</TableHead>
            <TableHead className="text-right">Efectivo</TableHead>
            <TableHead className="pr-4 text-right">Transferencia</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filas.map((f) => (
            <TableRow key={f.etiqueta}>
              <TableCell className="pl-4 text-muted-foreground">{f.etiqueta}</TableCell>
              <TableCell className="text-right">
                <Monto valor={f.ef} />
              </TableCell>
              <TableCell className="pr-4 text-right">
                <Monto valor={f.tr} />
              </TableCell>
            </TableRow>
          ))}
          <TableRow className="bg-muted/40 font-medium hover:bg-muted/40">
            <TableCell className="pl-4">Neto</TableCell>
            <TableCell className="text-right">
              <Monto valor={netoEf} />
            </TableCell>
            <TableCell className="pr-4 text-right">
              <Monto valor={netoTr} />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Card>
  )
}

function textoPendientes(lista: Pendiente[]): string {
  const n = lista.length
  const partesTexto = [
    sumar(lista, 'ingreso') > 0 ? `ingresos ${lempiras(sumar(lista, 'ingreso'))}` : '',
    sumar(lista, 'egreso') > 0 ? `egresos ${lempiras(sumar(lista, 'egreso'))}` : '',
  ].filter(Boolean)
  const inicio =
    n === 1
      ? '1 registro guardado sin enviar todavía no se suma'
      : `${n} registros guardados sin enviar todavía no se suman`
  return `${inicio} a estos totales (${partesTexto.join(', ')}). Se enviarán al volver la señal.`
}

function sumar(lista: Pendiente[], tipo: TipoMovimiento): number {
  return redondear(lista.filter((p) => p.categoria.tipo === tipo).reduce((s, p) => s + p.cantidad * p.monto_unitario, 0))
}
