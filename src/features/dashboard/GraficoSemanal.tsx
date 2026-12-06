import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { lempiras } from '@/lib/formato'
import { ultimoDia } from '@/lib/fechas'

export interface PuntoDiario {
  fecha: string
  total: number
  tipo: 'ingreso' | 'egreso'
}

const config = {
  ingresos: { label: 'Ingresos', color: 'var(--color-serie-ingreso)' },
  egresos: { label: 'Egresos', color: 'var(--color-serie-egreso)' },
} satisfies ChartConfig

/** Agrupa el mes en semanas de calendario simples: 1–7, 8–14, 15–21, 22–28, 29–fin */
function porSemana(puntos: PuntoDiario[], anio: number, mes: number) {
  const fin = ultimoDia(anio, mes)
  const semanas: { etiqueta: string; desde: number; hasta: number; ingresos: number; egresos: number }[] = []
  for (let inicio = 1; inicio <= fin; inicio += 7) {
    const hasta = Math.min(inicio + 6, fin)
    semanas.push({ etiqueta: `${inicio}–${hasta}`, desde: inicio, hasta, ingresos: 0, egresos: 0 })
  }
  for (const p of puntos) {
    const dia = Number(p.fecha.slice(8, 10))
    const s = semanas[Math.floor((dia - 1) / 7)]
    if (!s) continue
    if (p.tipo === 'ingreso') s.ingresos += p.total
    else s.egresos += p.total
  }
  return semanas.map((s) => ({ ...s, ingresos: Math.round(s.ingresos * 100) / 100, egresos: Math.round(s.egresos * 100) / 100 }))
}

const compacto = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v))

export function GraficoSemanal({ puntos, anio, mes }: { puntos: PuntoDiario[]; anio: number; mes: number }) {
  const datos = porSemana(puntos, anio, mes)

  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full md:h-72" aria-label="Ingresos y egresos por semana">
      <BarChart data={datos} barGap={2} barCategoryGap="24%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="0" />
        <XAxis dataKey="etiqueta" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={36} tickFormatter={compacto} tickCount={4} />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', radius: 6 }}
          content={
            <ChartTooltipContent
              labelFormatter={(etiqueta) => `Días ${String(etiqueta)}`}
              formatter={(valor, nombre) => {
                const clave = String(nombre) as keyof typeof config
                return (
                  <div className="flex w-full items-center justify-between gap-6">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <span className="size-2.5 rounded-[3px]" style={{ background: `var(--color-${clave})` }} />
                      {config[clave]?.label ?? clave}
                    </span>
                    <span className="monto font-medium text-foreground">{lempiras(Number(valor))}</span>
                  </div>
                )
              }}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} itemSorter={null} />
        <Bar dataKey="ingresos" fill="var(--color-ingresos)" radius={[4, 4, 0, 0]} maxBarSize={24} />
        <Bar dataKey="egresos" fill="var(--color-egresos)" radius={[4, 4, 0, 0]} maxBarSize={24} />
      </BarChart>
    </ChartContainer>
  )
}
