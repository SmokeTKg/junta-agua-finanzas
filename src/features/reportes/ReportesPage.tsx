import { useState } from 'react'
import { Download, Loader2, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { supabase } from '@/lib/supabase'
import { desplazarMes, hoy, partes, rangoMes, tituloPeriodo } from '@/lib/fechas'
import { numeroReporte } from '@/lib/formato'
import { normalizarFila, type FilaReporte, type Rango } from '@/lib/tipos'
import { usePendientes } from '@/lib/colaOffline'
import { useConsulta } from '@/hooks/useConsulta'
import { useSesion } from '@/sesion'
import { Aviso, EncabezadoPagina, Monto } from '@/components/comunes'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { generarPdfEstadoResultados, nombreArchivo, totalesReporte } from './generarPdf'

function rangosRapidos(): { id: string; etiqueta: string; rango: Rango }[] {
  const { anio, mes } = partes(hoy())
  const anterior = desplazarMes(anio, mes, -1)
  const antepasado = desplazarMes(anio, mes, -2)
  return [
    { id: 'mes', etiqueta: 'Este mes', rango: rangoMes(anio, mes) },
    { id: 'anterior', etiqueta: 'Mes anterior', rango: rangoMes(anterior.anio, anterior.mes) },
    {
      id: 'bimestre',
      etiqueta: 'Últimos 2 meses',
      rango: { desde: rangoMes(antepasado.anio, antepasado.mes).desde, hasta: rangoMes(anterior.anio, anterior.mes).hasta },
    },
    { id: 'anio', etiqueta: 'Este año', rango: { desde: `${anio}-01-01`, hasta: `${anio}-12-31` } },
  ]
}

export default function ReportesPage() {
  const rapidos = rangosRapidos()
  const [rango, setRango] = useState<Rango>(rapidos[2].rango)
  const [generando, setGenerando] = useState(false)
  const { usuario } = useSesion()
  const pendientes = usePendientes(usuario?.id ?? null).filter((p) => p.fecha >= rango.desde && p.fecha <= rango.hasta)

  const rangoValido = rango.desde !== '' && rango.hasta !== '' && rango.desde <= rango.hasta
  const { datos, cargando, error, sinConexion } = useConsulta<FilaReporte[]>(
    () => supabase.rpc('reporte_estado_resultados', { p_desde: rango.desde, p_hasta: rango.hasta }),
    [rango.desde, rango.hasta],
    `reporte-${rango.desde}-${rango.hasta}`,
  )
  const filas = rangoValido && datos ? datos.map(normalizarFila) : null
  const puedeCompartir = typeof navigator.canShare === 'function'
  const preset = rapidos.find((r) => r.rango.desde === rango.desde && r.rango.hasta === rango.hasta)?.id ?? ''

  async function exportar(modo: 'descargar' | 'compartir') {
    if (!filas) return
    setGenerando(true)
    try {
      const doc = generarPdfEstadoResultados(filas, rango)
      const nombre = nombreArchivo(rango)
      if (modo === 'compartir') {
        const archivo = new File([doc.output('blob')], nombre, { type: 'application/pdf' })
        if (navigator.canShare?.({ files: [archivo] })) {
          await navigator.share({ files: [archivo], title: `Reporte Financiero ${tituloPeriodo(rango)}` })
          return
        }
      }
      doc.save(nombre)
      toast.success('PDF generado', { description: nombre })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        toast.error('No se pudo generar el PDF', { description: e instanceof Error ? e.message : undefined })
      }
    } finally {
      setGenerando(false)
    }
  }

  return (
    <div className="grid gap-4">
      <EncabezadoPagina titulo="Reportes" descripcion="Estado de resultados en PDF" />

      {/* Computadora: período a la izquierda (fijo al bajar), vista previa a la derecha */}
      <div className="grid gap-4 lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-6">
      <Card className="lg:sticky lg:top-24">
        <CardHeader>
          <CardTitle>Período</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {/* Atajos: un solo control segmentado (mismo estilo que las pestañas de Movimientos) */}
          <ToggleGroup
            type="single"
            spacing={1}
            value={preset}
            onValueChange={(id) => {
              const r = rapidos.find((x) => x.id === id)
              if (r) setRango(r.rango)
            }}
            aria-label="Período rápido"
            className="grid w-full grid-cols-2 rounded-lg bg-muted p-1 sm:grid-cols-4 lg:grid-cols-2"
          >
            {rapidos.map((r) => (
              <ToggleGroupItem
                key={r.id}
                value={r.id}
                className="h-9 w-full min-w-0 rounded-md px-1.5 text-[13px] font-medium min-[360px]:px-2 min-[360px]:text-sm text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm dark:data-[state=on]:bg-input/60"
              >
                <span className="truncate">{r.etiqueta}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          {/* Desde / Hasta: un solo campo dividido en dos, con la etiqueta dentro */}
          <div className="grid grid-cols-1 divide-y overflow-hidden rounded-lg border border-input min-[360px]:grid-cols-2 min-[360px]:divide-x min-[360px]:divide-y-0 lg:grid-cols-1 lg:divide-x-0 lg:divide-y dark:bg-input/30">
            {(
              [
                ['desde', 'Desde'],
                ['hasta', 'Hasta'],
              ] as const
            ).map(([campo, etiqueta]) => (
              <label
                key={campo}
                htmlFor={campo}
                className="grid min-w-0 cursor-pointer gap-0.5 px-3 py-2 transition-colors focus-within:bg-muted/60 hover:bg-muted/40"
              >
                <span className="text-xs text-muted-foreground">{etiqueta}</span>
                <input
                  id={campo}
                  type="date"
                  value={rango[campo]}
                  onChange={(e) => setRango({ ...rango, [campo]: e.target.value })}
                  className="w-full min-w-0 bg-transparent leading-6 font-medium text-foreground outline-none"
                />
              </label>
            ))}
          </div>
          {!rangoValido && <Aviso tipo="error">La fecha inicial debe ser anterior o igual a la final.</Aviso>}
          <div className={cn('grid gap-2', puedeCompartir && 'grid-cols-2')}>
            <Button className="h-10" disabled={!filas || generando} onClick={() => void exportar('descargar')}>
              {generando ? <Loader2 className="animate-spin" /> : <Download />}
              Descargar PDF
            </Button>
            {puedeCompartir && (
              <Button variant="outline" className="h-10" disabled={!filas || generando} onClick={() => void exportar('compartir')}>
                <Share2 /> Compartir
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid min-w-0 gap-4">
      {pendientes.length > 0 && (
        <Aviso tipo="sinSenal">
          {pendientes.length === 1
            ? '1 registro de este período está guardado sin enviar y aún no aparece en el reporte.'
            : `${pendientes.length} registros de este período están guardados sin enviar y aún no aparecen en el reporte.`}
        </Aviso>
      )}
      {error && (
        <Aviso tipo={sinConexion ? 'sinSenal' : 'error'}>
          {sinConexion
            ? datos
              ? 'Sin señal. El reporte es de la última vez que hubo conexión para este período.'
              : 'Sin señal y sin datos guardados de este período.'
            : error}
        </Aviso>
      )}

      {rangoValido && !filas && cargando && <Skeleton className="h-96 rounded-xl" />}
      {filas && <VistaPrevia filas={filas} rango={rango} />}
      </div>
      </div>
    </div>
  )
}

function VistaPrevia({ filas, rango }: { filas: FilaReporte[]; rango: Rango }) {
  const t = totalesReporte(filas)
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="border-b">
        <CardDescription>Vista previa</CardDescription>
        <CardTitle>Reporte Financiero {tituloPeriodo(rango)}</CardTitle>
      </CardHeader>
      <TablaSeccion titulo="Ingresos" filas={filas.filter((f) => f.tipo === 'ingreso')} etiquetaTotal="Total ingresos" total={t.ingresos} />
      <TablaSeccion titulo="Egresos" filas={filas.filter((f) => f.tipo === 'egreso')} etiquetaTotal="Total egresos" total={t.egresos} />
      <div className="grid gap-2 border-t bg-muted/30 px-4 py-4 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Total ingresos</span>
          <Monto valor={t.ingresos} />
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Total egresos</span>
          <Monto valor={-t.egresos} />
        </div>
        <div className="mt-1 flex items-baseline justify-between border-t pt-3">
          <span className="font-medium">Balance neto</span>
          <Monto valor={t.balance} className={cn('text-lg font-semibold', t.balance < 0 && 'text-destructive')} />
        </div>
      </div>
    </Card>
  )
}

function TablaSeccion({
  titulo,
  filas,
  etiquetaTotal,
  total,
}: {
  titulo: string
  filas: FilaReporte[]
  etiquetaTotal: string
  total: number
}) {
  return (
    <section>
      <h3 className="px-4 pb-1 pt-4 text-xs font-medium uppercase tracking-wide text-muted-foreground">{titulo}</h3>
      <Table className="text-xs">
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Detalle</TableHead>
            <TableHead className="text-right">Cant.</TableHead>
            <TableHead className="text-right">Valor</TableHead>
            <TableHead className="pr-4 text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filas.map((f) => (
            <TableRow key={`${f.concepto}-${f.detalle}`} className={f.total ? '' : 'text-muted-foreground'}>
              <TableCell className="whitespace-normal py-2 pl-4">
                <div className="font-medium text-foreground/90">{f.detalle}</div>
                <div className="text-[11px] text-muted-foreground">{f.concepto}</div>
              </TableCell>
              <TableCell className="monto text-right">{f.cantidad || '—'}</TableCell>
              <TableCell className="monto text-right">{f.valor != null ? numeroReporte(f.valor) : '—'}</TableCell>
              <TableCell className="monto pr-4 text-right">{f.total ? numeroReporte(f.total) : '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={3} className="pl-4 font-medium">
              {etiquetaTotal}
            </TableCell>
            <TableCell className="monto pr-4 text-right font-semibold">{numeroReporte(total)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </section>
  )
}
