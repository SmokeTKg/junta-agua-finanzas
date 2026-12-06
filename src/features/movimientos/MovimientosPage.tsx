import { useState, type FormEvent, type ReactNode } from 'react'
import { Banknote, ChevronDown, Inbox, Landmark, Loader2, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { fechaCorta, fechaHora, fechaLarga, hoy, partes, rangoMes } from '@/lib/fechas'
import { ETIQUETA_METODO, lempiras, parsearMonto, redondear } from '@/lib/formato'
import { normalizarMovimiento, SELECT_MOVIMIENTO, type MetodoPago, type Movimiento, type TipoMovimiento } from '@/lib/tipos'
import { useCategorias } from '@/hooks/useCategorias'
import { avisarCambioMovimientos } from '@/lib/enVivo'
import { pendienteComoMovimiento, quitarPendiente, usePendientes, type Pendiente } from '@/lib/colaOffline'
import { traducirError, useConsulta } from '@/hooks/useConsulta'
import { useSesion } from '@/sesion'
import { Aviso, EncabezadoPagina, EstadoVacio, FilasCargando, Monto, SelectorMes } from '@/components/comunes'
import { FilaMovimiento } from '@/components/FilaMovimiento'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type Filtro = 'todos' | TipoMovimiento

export default function MovimientosPage() {
  const [periodo, setPeriodo] = useState(() => partes(hoy()))
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [seleccionado, setSeleccionado] = useState<Movimiento | null>(null)
  const [pendienteSel, setPendienteSel] = useState<Pendiente | null>(null)
  const { usuario } = useSesion()
  const pendientes = usePendientes(usuario?.id ?? null)
  const rango = rangoMes(periodo.anio, periodo.mes)

  const { datos, cargando, error, sinConexion } = useConsulta<Movimiento[]>(
    () =>
      supabase
        .from('movimientos')
        .select(SELECT_MOVIMIENTO)
        .gte('fecha', rango.desde)
        .lte('fecha', rango.hasta)
        .order('fecha', { ascending: false })
        .order('creado_en', { ascending: false }),
    [rango.desde, rango.hasta],
    `movimientos-${rango.desde}`,
  )

  const lista = (datos ?? []).map(normalizarMovimiento).filter((m) => filtro === 'todos' || m.categoria.tipo === filtro)

  // Agrupar por día (la lista ya viene ordenada) con el neto del día
  const grupos: { fecha: string; items: Movimiento[]; neto: number }[] = []
  for (const m of lista) {
    const valor = m.anulado ? 0 : m.categoria.tipo === 'ingreso' ? m.total : -m.total
    const ultimo = grupos[grupos.length - 1]
    if (ultimo && ultimo.fecha === m.fecha) {
      ultimo.items.push(m)
      ultimo.neto += valor
    } else grupos.push({ fecha: m.fecha, items: [m], neto: valor })
  }

  return (
    <div className="grid gap-4">
      <EncabezadoPagina
        titulo="Movimientos"
        accion={<SelectorMes anio={periodo.anio} mes={periodo.mes} onChange={(anio, mes) => setPeriodo({ anio, mes, dia: 1 })} />}
      />

      <Tabs value={filtro} onValueChange={(v) => setFiltro(v as Filtro)}>
        <TabsList className="h-9 w-full md:w-80">
          <TabsTrigger value="todos">Todos</TabsTrigger>
          <TabsTrigger value="ingreso">Ingresos</TabsTrigger>
          <TabsTrigger value="egreso">Egresos</TabsTrigger>
        </TabsList>
      </Tabs>

      {pendientes.length > 0 && (
        <section className="grid gap-2">
          <h2 className="px-1 text-xs font-medium text-amber-700 dark:text-amber-300">Sin enviar · {pendientes.length}</h2>
          <Card className="gap-0 divide-y border-amber-200 py-0 ring-amber-200 dark:border-amber-400/30 dark:ring-amber-400/30">
            {pendientes.map((p) => (
              <FilaMovimiento
                key={p.id}
                m={pendienteComoMovimiento(p)}
                pendiente
                error={p.error}
                onClick={() => setPendienteSel(p)}
              />
            ))}
          </Card>
        </section>
      )}

      {error && (
        <Aviso tipo={sinConexion ? 'sinSenal' : 'error'}>
          {sinConexion
            ? datos
              ? 'Sin señal. Se muestran los datos de la última vez que hubo conexión.'
              : 'Sin señal y sin datos guardados de este mes.'
            : error}
        </Aviso>
      )}

      {!datos && cargando && (
        <Card className="py-0">
          <FilasCargando filas={6} />
        </Card>
      )}
      {datos && grupos.length === 0 && (
        <Card className="py-0">
          <EstadoVacio icono={Inbox} titulo="Sin movimientos" texto="No hay registros en este mes." />
        </Card>
      )}

      {grupos.map((g) => (
        <section key={g.fecha} className="grid gap-2">
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-xs font-medium text-muted-foreground first-letter:uppercase">{fechaLarga(g.fecha)}</h2>
            <Monto valor={g.neto} signo className="text-xs text-muted-foreground" />
          </div>
          <Card className="gap-0 divide-y py-0">
            {g.items.map((m) => (
              <FilaMovimiento key={m.id} m={m} onClick={() => setSeleccionado(m)} />
            ))}
          </Card>
        </section>
      ))}

      <Drawer open={seleccionado !== null} onOpenChange={(abierto) => !abierto && setSeleccionado(null)}>
        <DrawerContent>
          {seleccionado && <DetalleMovimiento key={seleccionado.id} m={seleccionado} onListo={() => setSeleccionado(null)} />}
        </DrawerContent>
      </Drawer>

      <Drawer open={pendienteSel !== null} onOpenChange={(abierto) => !abierto && setPendienteSel(null)}>
        <DrawerContent>
          {pendienteSel && <DetallePendiente p={pendienteSel} onListo={() => setPendienteSel(null)} />}
        </DrawerContent>
      </Drawer>
    </div>
  )
}

function ListaDatos({ m }: { m: Movimiento }) {
  const datos: [string, ReactNode][] = [
    ['Concepto', m.categoria.nombre],
    ['Fecha', fechaCorta(m.fecha)],
    ['Método', ETIQUETA_METODO[m.metodo]],
    ['Cantidad', `${m.cantidad} × ${lempiras(m.monto_unitario)}`],
    ['Registrado', fechaHora(m.creado_en)],
  ]
  if (m.nota) datos.push(['Nota', m.nota])

  return (
    <dl className="divide-y rounded-lg border text-sm">
      {datos.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 px-3 py-2.5">
          <dt className="shrink-0 text-muted-foreground">{k}</dt>
          <dd className="monto text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Cabecera({ m, descripcion }: { m: Movimiento; descripcion: string }) {
  const ingreso = m.categoria.tipo === 'ingreso'
  return (
    <DrawerHeader className="text-left">
      <DrawerDescription>{descripcion}</DrawerDescription>
      <DrawerTitle className="text-lg font-semibold text-balance">{m.categoria.detalle}</DrawerTitle>
      <Monto
        valor={ingreso ? m.total : -m.total}
        signo
        className={`mt-1 text-2xl font-semibold tracking-tight ${m.anulado ? 'text-muted-foreground line-through' : ''}`}
      />
    </DrawerHeader>
  )
}

function DetalleMovimiento({ m, onListo }: { m: Movimiento; onListo: () => void }) {
  const { puedeRegistrar } = useSesion()
  const [editando, setEditando] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [eliminando, setEliminando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function eliminar() {
    if (!navigator.onLine) {
      setError('Para eliminar se necesita conexión a internet.')
      return
    }
    setEliminando(true)
    setError(null)
    const { error } = await supabase.from('movimientos').delete().eq('id', m.id)
    setEliminando(false)
    if (error) setError(traducirError(error.message))
    else {
      toast('Registro eliminado')
      avisarCambioMovimientos()
      onListo()
    }
  }

  if (editando) return <EditarMovimiento m={m} onCancelar={() => setEditando(false)} onListo={onListo} />

  if (confirmando)
    return (
      <ConfirmarEliminar
        m={m}
        texto="Se borrará para siempre y dejará de sumar en los totales."
        ocupado={eliminando}
        error={error}
        onConfirmar={() => void eliminar()}
        onCancelar={() => {
          setConfirmando(false)
          setError(null)
        }}
      />
    )

  return (
    <div className="mx-auto w-full max-w-lg overflow-y-auto">
      <Cabecera m={m} descripcion={m.categoria.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'} />
      <div className="grid grid-cols-1 gap-4 px-4">
        <ListaDatos m={m} />
        {error && <Aviso tipo="error">{error}</Aviso>}
      </div>
      <DrawerFooter className="pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {puedeRegistrar && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" className="h-10" onClick={() => setEditando(true)}>
              <Pencil /> Editar
            </Button>
            <Button variant="destructive" className="h-10" onClick={() => setConfirmando(true)}>
              <Trash2 /> Eliminar
            </Button>
          </div>
        )}
        <Button variant="outline" className="h-10" onClick={onListo}>
          Cerrar
        </Button>
      </DrawerFooter>
    </div>
  )
}

const MAX_CANTIDAD = 1000

function EditarMovimiento({ m, onCancelar, onListo }: { m: Movimiento; onCancelar: () => void; onListo: () => void }) {
  const { categorias } = useCategorias()
  const [categoriaId, setCategoriaId] = useState(m.categoria.id)
  const [metodo, setMetodo] = useState<MetodoPago>(m.metodo)
  const [monto, setMonto] = useState(String(m.monto_unitario))
  const [cantidad, setCantidad] = useState(m.cantidad)
  const [fecha, setFecha] = useState(m.fecha)
  const [nota, setNota] = useState(m.nota ?? '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Conceptos del mismo tipo (ingreso o egreso); se incluye el actual aunque ya no esté activo
  const opciones = categorias.filter((c) => c.tipo === m.categoria.tipo)
  if (!opciones.some((c) => c.id === m.categoria.id)) opciones.unshift({ ...m.categoria } as (typeof opciones)[number])

  const montoNum = parsearMonto(monto)
  const total = redondear(montoNum * cantidad)
  const fechaMax = hoy()
  const valido = montoNum > 0 && cantidad >= 1 && cantidad <= MAX_CANTIDAD && fecha !== '' && fecha <= fechaMax

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!valido || guardando) return
    if (!navigator.onLine) {
      setError('Para editar se necesita conexión a internet.')
      return
    }
    setGuardando(true)
    setError(null)
    const { error } = await supabase
      .from('movimientos')
      .update({ categoria_id: categoriaId, metodo, monto_unitario: montoNum, cantidad, fecha, nota: nota.trim() || null })
      .eq('id', m.id)
    setGuardando(false)
    if (error) setError(traducirError(error.message))
    else {
      toast.success('Cambios guardados')
      avisarCambioMovimientos()
      onListo()
    }
  }

  return (
    <form onSubmit={guardar} className="mx-auto w-full max-w-lg overflow-y-auto">
      <DrawerHeader className="text-left">
        <DrawerDescription>{m.categoria.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}</DrawerDescription>
        <DrawerTitle className="text-lg font-semibold">Editar registro</DrawerTitle>
      </DrawerHeader>
      <div className="grid grid-cols-1 gap-4 px-4">
        <div className="grid gap-2">
          <Label htmlFor="e-concepto">Concepto</Label>
          {/* Se ve el nombre completo (baja de línea si es largo); al tocar abre la lista del teléfono */}
          <div className="relative flex min-h-10 items-center gap-2 rounded-lg border border-input px-2.5 py-2 text-base transition-[color,box-shadow] has-[select:focus-visible]:border-ring has-[select:focus-visible]:ring-3 has-[select:focus-visible]:ring-ring/50 dark:bg-input/30">
            <span className="min-w-0 flex-1 leading-snug break-words md:text-sm">
              {opciones.find((c) => c.id === categoriaId)?.detalle ?? m.categoria.detalle}
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
            <select
              id="e-concepto"
              value={categoriaId}
              onChange={(e) => {
                const id = Number(e.target.value)
                setCategoriaId(id)
                // Igual que en Registrar: si el concepto tiene tarifa fija, se pone su monto
                const nueva = opciones.find((c) => c.id === id)
                if (nueva?.monto_predeterminado != null) setMonto(String(nueva.monto_predeterminado))
              }}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            >
              {opciones.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.detalle}
                </option>
              ))}
            </select>
          </div>
        </div>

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
            <ToggleGroupItem value="transferencia" className="h-10 flex-1 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">
              <Landmark /> Transferencia
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-2">
            <Label htmlFor="e-monto">Monto unitario</Label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">L.</span>
              <Input
                id="e-monto"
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
            <Label htmlFor="e-cantidad">Cantidad</Label>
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
                id="e-cantidad"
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
          <Label htmlFor="e-fecha">Fecha</Label>
          <Input id="e-fecha" type="date" max={fechaMax} value={fecha} onChange={(e) => setFecha(e.target.value)} className="h-10" />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="e-nota">
            Nota <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Input id="e-nota" maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} className="h-10" />
        </div>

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
      </div>
      <DrawerFooter className="pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <Button type="submit" className="h-10" disabled={!valido || guardando}>
          {guardando && <Loader2 className="animate-spin" />}
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </Button>
        <Button type="button" variant="outline" className="h-10" onClick={onCancelar}>
          Cancelar
        </Button>
      </DrawerFooter>
    </form>
  )
}

function DetallePendiente({ p, onListo }: { p: Pendiente; onListo: () => void }) {
  const m = pendienteComoMovimiento(p)
  const [confirmando, setConfirmando] = useState(false)

  if (confirmando)
    return (
      <ConfirmarEliminar
        m={m}
        texto="Se quitará de este dispositivo y no se enviará."
        onConfirmar={() => {
          quitarPendiente(p.id)
          toast('Registro eliminado')
          onListo()
        }}
        onCancelar={() => setConfirmando(false)}
      />
    )

  return (
    <div className="mx-auto w-full max-w-lg overflow-y-auto">
      <Cabecera m={m} descripcion="Guardado sin enviar" />
      <div className="grid grid-cols-1 gap-4 px-4">
        <ListaDatos m={m} />
        {p.error ? (
          <Aviso tipo="error" titulo="El servidor rechazó este registro">
            {p.error}. Elimínelo y regístrelo de nuevo.
          </Aviso>
        ) : (
          <Aviso tipo="sinSenal">Se enviará automáticamente cuando haya señal.</Aviso>
        )}
      </div>
      <DrawerFooter className="pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <Button variant="destructive" className="h-10" onClick={() => setConfirmando(true)}>
          <Trash2 /> Eliminar
        </Button>
        <Button variant="outline" className="h-10" onClick={onListo}>
          Cerrar
        </Button>
      </DrawerFooter>
    </div>
  )
}

/** Confirmación de borrado dentro de la propia app (nunca la ventana del navegador) */
function ConfirmarEliminar({
  m,
  texto,
  ocupado = false,
  error,
  onConfirmar,
  onCancelar,
}: {
  m: Movimiento
  texto: string
  ocupado?: boolean
  error?: string | null
  onConfirmar: () => void
  onCancelar: () => void
}) {
  return (
    <div className="mx-auto w-full max-w-lg overflow-y-auto">
      <DrawerHeader className="items-center text-center">
        <span className="mb-2 grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
          <Trash2 className="size-5" />
        </span>
        <DrawerTitle className="text-lg font-semibold">¿Eliminar este registro?</DrawerTitle>
        <DrawerDescription className="text-balance">{texto}</DrawerDescription>
      </DrawerHeader>
      <div className="grid grid-cols-1 gap-4 px-4">
        {/* Resumen del registro: centrado como el título, el concepto completo sin cortes */}
        <div className="grid justify-items-center gap-1 rounded-xl bg-muted/60 px-4 py-4 text-center">
          <Monto valor={m.categoria.tipo === 'ingreso' ? m.total : -m.total} signo className="text-xl font-semibold tracking-tight" />
          <p className="text-sm leading-snug font-medium text-balance break-words">{m.categoria.detalle}</p>
          <p className="text-xs text-muted-foreground">
            {ETIQUETA_METODO[m.metodo]} · {fechaCorta(m.fecha)}
            {m.cantidad > 1 && ` · ${m.cantidad} × ${lempiras(m.monto_unitario)}`}
          </p>
        </div>
        {error && <Aviso tipo="error">{error}</Aviso>}
      </div>
      <DrawerFooter className="pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <Button variant="destructive" className="h-10" disabled={ocupado} onClick={onConfirmar}>
          {ocupado && <Loader2 className="animate-spin" />}
          {ocupado ? 'Eliminando…' : 'Sí, eliminar'}
        </Button>
        <Button variant="outline" className="h-10" disabled={ocupado} onClick={onCancelar}>
          Cancelar
        </Button>
      </DrawerFooter>
    </div>
  )
}
