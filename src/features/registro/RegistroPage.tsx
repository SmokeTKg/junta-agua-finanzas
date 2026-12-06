import { useRef, useState, type FormEvent } from 'react'
import { Banknote, ChevronLeft, ChevronRight, Landmark, Loader2, Minus, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { supabase } from '@/lib/supabase'
import { hoy } from '@/lib/fechas'
import { ETIQUETA_METODO, lempiras, parsearMonto, redondear } from '@/lib/formato'
import type { Categoria, MetodoPago, TipoMovimiento } from '@/lib/tipos'
import { avisarCambioMovimientos } from '@/lib/enVivo'
import { agregarPendiente, filaParaInsertar, quitarPendiente, type Pendiente } from '@/lib/colaOffline'
import { conLimite, esErrorDeRed } from '@/lib/red'
import { traducirError } from '@/hooks/useConsulta'
import { useCategorias } from '@/hooks/useCategorias'
import { useSesion } from '@/sesion'
import { Aviso, EncabezadoPagina, FilasCargando, Monto } from '@/components/comunes'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const MAX_CANTIDAD = 1000

export default function RegistroPage() {
  const { usuario } = useSesion()
  const { categorias, cargando, error: errorCategorias } = useCategorias()

  const [tipo, setTipo] = useState<TipoMovimiento>('ingreso')
  const [categoria, setCategoria] = useState<Categoria | null>(null)
  const [monto, setMonto] = useState('')
  const [metodo, setMetodo] = useState<MetodoPago>('efectivo')
  const [cantidad, setCantidad] = useState(1)
  const [fecha, setFecha] = useState(hoy)
  const [nota, setNota] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const montoRef = useRef<HTMLInputElement>(null)

  const montoNum = parsearMonto(monto)
  const total = redondear(montoNum * cantidad)
  const fechaMax = hoy()
  const valido =
    categoria !== null && montoNum > 0 && cantidad >= 1 && cantidad <= MAX_CANTIDAD && fecha !== '' && fecha <= fechaMax

  function elegir(c: Categoria) {
    setCategoria(c)
    setMonto(c.monto_predeterminado != null ? String(c.monto_predeterminado) : '')
    setMetodo(c.metodo_predeterminado)
    setCantidad(1)
    setNota('')
    setError(null)
    if (c.monto_predeterminado == null) window.setTimeout(() => montoRef.current?.focus(), 50)
  }

  async function deshacer(id: string) {
    // Si todavía no se había enviado, basta con quitarlo del teléfono
    if (quitarPendiente(id)) {
      toast('Registro eliminado')
      return
    }
    if (!navigator.onLine) {
      toast.error('Sin señal', { description: 'Ese registro ya se envió. Para eliminarlo necesita conexión.' })
      return
    }
    const { error } = await supabase.from('movimientos').delete().eq('id', id)
    if (error) toast.error('No se pudo deshacer', { description: traducirError(error.message) })
    else {
      toast('Registro eliminado')
      avisarCambioMovimientos()
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!valido || !categoria || !usuario || guardando) return
    setGuardando(true)
    setError(null)

    const registro: Pendiente = {
      id: crypto.randomUUID(),
      categoria_id: categoria.id,
      fecha,
      metodo,
      cantidad,
      monto_unitario: montoNum,
      nota: nota.trim() || null,
      creado_por: usuario.id,
      creado_en: new Date().toISOString(),
      categoria: { id: categoria.id, tipo: categoria.tipo, nombre: categoria.nombre, detalle: categoria.detalle },
    }

    // Sin señal (o señal tan débil que no responde en 10 s): se guarda en el teléfono
    let enTelefono = !navigator.onLine
    if (!enTelefono) {
      let mensaje: string | null = null
      try {
        const { error } = await conLimite(supabase.from('movimientos').insert(filaParaInsertar(registro)), 10000)
        mensaje = error?.message ?? null
      } catch (err) {
        mensaje = err instanceof Error ? err.message : String(err)
      }
      if (mensaje !== null) {
        if (!esErrorDeRed(mensaje)) {
          setGuardando(false)
          setError(traducirError(mensaje))
          return
        }
        enTelefono = true
      }
    }
    if (enTelefono) agregarPendiente(registro)
    setGuardando(false)

    navigator.vibrate?.(30)
    const descripcion = `${cantidad > 1 ? `${cantidad} × ` : ''}${categoria.detalle} · ${ETIQUETA_METODO[metodo]} · ${lempiras(total)}`
    const accion = { label: 'Deshacer', onClick: () => void deshacer(registro.id) }
    if (enTelefono) {
      toast.warning('Guardado sin señal', { description: `Se enviará al volver la señal. ${descripcion}`, action: accion, duration: 8000 })
    } else {
      toast.success(categoria.tipo === 'ingreso' ? 'Ingreso registrado' : 'Egreso registrado', {
        description: descripcion,
        action: accion,
        duration: 8000,
      })
    }

    // Se queda en el mismo concepto para registrar el siguiente recibo rápido
    setCantidad(1)
    setNota('')
    if (categoria.monto_predeterminado == null) setMonto('')
    avisarCambioMovimientos()
  }

  if (!categoria) {
    const visibles = categorias.filter((c) => c.tipo === tipo)
    return (
      <div className="grid gap-4 md:mx-auto md:w-full md:max-w-xl">
        <EncabezadoPagina titulo="Nuevo registro" descripcion="Elija el concepto" />
        <Tabs value={tipo} onValueChange={(v) => setTipo(v as TipoMovimiento)}>
          <TabsList className="h-9 w-full">
            <TabsTrigger value="ingreso">Ingreso</TabsTrigger>
            <TabsTrigger value="egreso">Egreso</TabsTrigger>
          </TabsList>
        </Tabs>

        {errorCategorias && categorias.length === 0 && <Aviso tipo="sinSenal">{errorCategorias}</Aviso>}

        <Card className="gap-0 py-0">
          {cargando && categorias.length === 0 ? (
            <FilasCargando filas={5} />
          ) : (
            <ul className="divide-y">
              {visibles.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => elegir(c)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50 active:bg-muted"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{c.detalle}</span>
                      <span className="block text-xs text-muted-foreground">{c.nombre}</span>
                    </span>
                    {c.monto_predeterminado != null ? (
                      <Monto valor={c.monto_predeterminado} className="text-sm font-medium" />
                    ) : (
                      <span className="text-xs text-muted-foreground">Monto variable</span>
                    )}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
              {!cargando && visibles.length === 0 && (
                <li className="px-4 py-8 text-center text-sm text-muted-foreground">No hay conceptos de este tipo.</li>
              )}
            </ul>
          )}
        </Card>
      </div>
    )
  }

  const ingreso = categoria.tipo === 'ingreso'

  return (
    <form onSubmit={guardar} className="grid gap-4 md:mx-auto md:w-full md:max-w-xl">
      <div>
        <Button type="button" variant="ghost" size="sm" className="-ml-2 mb-2 text-muted-foreground" onClick={() => setCategoria(null)}>
          <ChevronLeft /> Cambiar concepto
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5">
            <span className={cn('size-1.5 rounded-full', ingreso ? 'bg-serie-ingreso' : 'bg-serie-egreso')} />
            {ingreso ? 'Ingreso' : 'Egreso'}
          </Badge>
          <span className="truncate text-xs text-muted-foreground">{categoria.nombre}</span>
        </div>
        <h1 className="mt-1.5 text-xl font-semibold tracking-tight">{categoria.detalle}</h1>
      </div>

      <Card>
        <CardContent className="grid gap-5">
          <div className="grid gap-2">
            <Label>Método de pago</Label>
            <ToggleGroup
              type="single"
              variant="outline"
              spacing={0}
              value={metodo}
              onValueChange={(v) => v && setMetodo(v as MetodoPago)}
              className="w-full"
            >
              <ToggleGroupItem value="efectivo" className="h-10 flex-1 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">
                <Banknote /> Efectivo
              </ToggleGroupItem>
              <ToggleGroupItem
                value="transferencia"
                className="h-10 flex-1 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
              >
                <Landmark /> Transferencia
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="monto">Monto unitario</Label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
                  L.
                </span>
                <Input
                  id="monto"
                  ref={montoRef}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  className="monto h-10 pl-8"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cantidad">Cantidad</Label>
              <div className="flex h-10">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Restar uno"
                  onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                  className="size-10 rounded-r-none"
                >
                  <Minus />
                </Button>
                <Input
                  id="cantidad"
                  inputMode="numeric"
                  value={cantidad === 0 ? '' : cantidad}
                  onChange={(e) => {
                    const n = parseInt(e.target.value.replace(/\D/g, ''), 10)
                    setCantidad(Number.isNaN(n) ? 0 : Math.min(MAX_CANTIDAD, n))
                  }}
                  onBlur={() => setCantidad((c) => Math.max(1, c))}
                  className="monto h-10 rounded-none border-x-0 text-center font-medium"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Sumar uno"
                  onClick={() => setCantidad((c) => Math.min(MAX_CANTIDAD, c + 1))}
                  className="size-10 rounded-l-none"
                >
                  <Plus />
                </Button>
              </div>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="fecha">Fecha</Label>
            <Input id="fecha" type="date" max={fechaMax} value={fecha} onChange={(e) => setFecha(e.target.value)} className="h-10" />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="nota">
              Nota <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Input
              id="nota"
              maxLength={500}
              placeholder="Ej.: recibos del 101 al 110"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              className="h-10"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between rounded-xl border bg-muted/40 px-4 py-3">
        <div className="text-sm text-muted-foreground">
          Total
          <div className="monto text-xs">
            {cantidad || 0} × {lempiras(montoNum)}
          </div>
        </div>
        <Monto valor={total} className="text-2xl font-semibold tracking-tight" />
      </div>

      {fecha > fechaMax && <Aviso tipo="error">La fecha no puede ser futura.</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}

      <Button type="submit" disabled={!valido || guardando} className="h-11 w-full text-sm">
        {guardando && <Loader2 className="animate-spin" />}
        {guardando ? 'Guardando…' : `Guardar ${categoria.tipo}`}
      </Button>
    </form>
  )
}
