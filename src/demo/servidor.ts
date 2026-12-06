import { hoy } from '@/lib/fechas'
import { redondear } from '@/lib/formato'
import { CLAVE_BD_DEMO, USUARIOS_DEMO, type UsuarioDemo } from '@/lib/demo'
import { CATEGORIAS_DEMO, generarMovimientos, type FilaMovimiento } from './datos'

/**
 * Servidor falso que corre dentro del navegador. Responde, con el mismo formato que Supabase
 * (PostgREST + GoTrue), a las llamadas que hace la app: así la demo usa el cliente real de supabase-js
 * y todo el código de la app sin cambios, pero sin ninguna base de datos ni cuenta externa.
 */

type Bd = { mes: string; movimientos: FilaMovimiento[] }

// --- Base de datos en el navegador ------------------------------------------------------------

function cargarBd(): Bd {
  const mes = hoy().slice(0, 7)
  try {
    const guardada = JSON.parse(localStorage.getItem(CLAVE_BD_DEMO) ?? 'null') as Bd | null
    // Si pasó a otro mes, la demo se vuelve a generar para que siempre tenga datos recientes
    if (guardada && guardada.mes === mes) return guardada
  } catch {
    /* se regenera */
  }
  const nueva: Bd = { mes, movimientos: generarMovimientos(hoy()) }
  guardarBd(nueva)
  return nueva
}

function guardarBd(bd: Bd) {
  try {
    localStorage.setItem(CLAVE_BD_DEMO, JSON.stringify(bd))
  } catch {
    /* sin almacenamiento: los cambios duran hasta recargar */
  }
}

const conTotal = (m: FilaMovimiento) => ({ ...m, total: redondear(m.cantidad * m.monto_unitario) })

// --- Respuestas ----------------------------------------------------------------------------------

const json = (datos: unknown, status = 200) =>
  new Response(JSON.stringify(datos), { status, headers: { 'Content-Type': 'application/json' } })
const sinCuerpo = (status: number) => new Response(null, { status })
const errorRls = () =>
  json({ code: '42501', message: 'new row violates row-level security policy for table "movimientos"', details: null, hint: null }, 403)

// --- Autenticación (GoTrue) ----------------------------------------------------------------------

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')

function sesionDe(u: UsuarioDemo) {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365 * 10
  return {
    access_token: `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: u.id, exp, role: 'authenticated', aud: 'authenticated' })}.demo`,
    token_type: 'bearer',
    expires_in: 315360000,
    expires_at: exp,
    refresh_token: `demo-refresh-${u.id}`,
    user: {
      id: u.id, aud: 'authenticated', role: 'authenticated', email: u.correo,
      app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z',
    },
  }
}

function usuarioDelToken(init?: RequestInit): UsuarioDemo | null {
  const token = new Headers(init?.headers).get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  try {
    const sub = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub as string
    return USUARIOS_DEMO.find((u) => u.id === sub) ?? null
  } catch {
    return null
  }
}

async function auth(ruta: string, url: URL, metodo: string, cuerpo: Record<string, string>) {
  if (ruta === '/token') {
    if (url.searchParams.get('grant_type') === 'refresh_token') {
      const u = USUARIOS_DEMO.find((x) => `demo-refresh-${x.id}` === cuerpo.refresh_token)
      return u ? json(sesionDe(u)) : json({ code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' }, 400)
    }
    const u = USUARIOS_DEMO.find((x) => x.correo === cuerpo.email?.trim().toLowerCase() && x.clave === cuerpo.password)
    return u ? json(sesionDe(u)) : json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)
  }
  if (ruta === '/logout') return sinCuerpo(204)
  if (ruta === '/user' && metodo === 'GET') return json(null)
  return json({ code: 404, msg: 'No existe en la demo' }, 404)
}

// --- Consultas estilo PostgREST --------------------------------------------------------------------

const RESERVADOS = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'])

/** Filtros de la forma  columna=eq.valor | gte.valor | lte.valor | neq.valor */
function filtrar<T extends Record<string, unknown>>(filas: T[], params: URLSearchParams): T[] {
  let resultado = filas
  for (const [columna, valor] of params.entries()) {
    if (RESERVADOS.has(columna)) continue
    const punto = valor.indexOf('.')
    const op = valor.slice(0, punto)
    const ref = valor.slice(punto + 1)
    resultado = resultado.filter((f) => {
      const v = String(f[columna])
      if (op === 'eq') return v === ref
      if (op === 'neq') return v !== ref
      if (op === 'gte') return v >= ref
      if (op === 'lte') return v <= ref
      return true
    })
  }
  return resultado
}

function ordenar<T extends Record<string, unknown>>(filas: T[], params: URLSearchParams): T[] {
  const criterios = params.getAll('order').flatMap((o) => o.split(',')).map((o) => {
    const [columna, sentido] = o.split('.')
    return { columna, factor: sentido === 'desc' ? -1 : 1 }
  })
  if (criterios.length === 0) return filas
  return [...filas].sort((a, b) => {
    for (const { columna, factor } of criterios) {
      const x = String(a[columna]), y = String(b[columna])
      if (x !== y) return x < y ? -factor : factor
    }
    return 0
  })
}

/** Separa «id, fecha, categoria:categorias(id, tipo)» en columnas y relaciones incluidas */
function leerSelect(select: string | null) {
  const columnas: string[] = []
  const relaciones: { alias: string; tabla: string; campos: string[] }[] = []
  if (!select || select === '*') return { columnas: ['*'], relaciones }
  let nivel = 0, actual = ''
  const partes: string[] = []
  for (const ch of select) {
    if (ch === '(') nivel++
    if (ch === ')') nivel--
    if (ch === ',' && nivel === 0) { partes.push(actual); actual = '' } else actual += ch
  }
  partes.push(actual)
  for (const p of partes.map((x) => x.trim()).filter(Boolean)) {
    const rel = p.match(/^(?:(\w+):)?(\w+)\((.*)\)$/)
    if (rel) relaciones.push({ alias: rel[1] ?? rel[2], tabla: rel[2], campos: rel[3].split(',').map((c) => c.trim()) })
    else columnas.push(p)
  }
  return { columnas, relaciones }
}

const elegir = (fila: Record<string, unknown>, campos: string[]) =>
  campos.includes('*') ? fila : Object.fromEntries(campos.filter((c) => c in fila).map((c) => [c, fila[c]]))

function movimientosConSelect(filas: FilaMovimiento[], select: string | null) {
  const { columnas, relaciones } = leerSelect(select)
  return filas.map((m) => {
    const base = elegir(conTotal(m), columnas) as Record<string, unknown>
    for (const r of relaciones) {
      if (r.tabla === 'categorias') base[r.alias] = elegir(CATEGORIAS_DEMO.find((c) => c.id === m.categoria_id) as never, r.campos)
    }
    return base
  })
}

// --- Funciones del Estado de Resultados (mismas reglas que las funciones SQL) ------------------------

function resumen(desde: string, hasta: string) {
  const movs = cargarBd().movimientos.filter((m) => !m.anulado && m.fecha >= desde && m.fecha <= hasta).map(conTotal)
  const suma = (tipo: 'ingreso' | 'egreso', metodo?: string) =>
    redondear(
      movs
        .filter((m) => CATEGORIAS_DEMO.find((c) => c.id === m.categoria_id)?.tipo === tipo && (!metodo || m.metodo === metodo))
        .reduce((s, m) => s + m.total, 0),
    )
  const ing = suma('ingreso'), egr = suma('egreso')
  return [{
    total_ingresos: ing, total_egresos: egr, balance_neto: redondear(ing - egr),
    ingresos_efectivo: suma('ingreso', 'efectivo'), ingresos_transferencia: suma('ingreso', 'transferencia'),
    egresos_efectivo: suma('egreso', 'efectivo'), egresos_transferencia: suma('egreso', 'transferencia'),
    num_movimientos: movs.length,
  }]
}

function reporte(desde: string, hasta: string) {
  const movs = cargarBd().movimientos.filter((m) => !m.anulado && m.fecha >= desde && m.fecha <= hasta).map(conTotal)
  const filas: { tipo: string; orden: number; concepto: string; detalle: string; cantidad: number; valor: number | null; total: number; metodo: string | null }[] = []
  for (const c of CATEGORIAS_DEMO) {
    for (const metodo of c.desglosar_metodo ? (['efectivo', 'transferencia'] as const) : [null]) {
      const del = movs.filter((m) => m.categoria_id === c.id && (metodo === null || m.metodo === metodo))
      if (!c.activa && del.length === 0) continue
      const orden = metodo === 'efectivo' ? (c.orden_efectivo ?? c.orden) : metodo === 'transferencia' ? (c.orden_transferencia ?? c.orden) : c.orden
      // «Recibo mensual (comercio)» -> «Recibo mensual (comercio efectivo)»
      const detalle = metodo === null ? c.detalle : c.detalle.endsWith(')') ? `${c.detalle.slice(0, -1)} ${metodo})` : `${c.detalle} (${metodo})`
      const precios = new Set(del.map((m) => m.monto_unitario))
      filas.push({
        tipo: c.tipo, orden, concepto: c.nombre, detalle,
        cantidad: del.reduce((s, m) => s + m.cantidad, 0),
        valor: c.monto_predeterminado !== null && precios.size === 1 ? [...precios][0] : null,
        total: redondear(del.reduce((s, m) => s + m.total, 0)),
        metodo,
      })
    }
  }
  const rangoMetodo = (m: string | null) => (m === null ? 0 : m === 'efectivo' ? 1 : 2)
  filas.sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'ingreso' ? -1 : 1) || a.orden - b.orden || rangoMetodo(a.metodo) - rangoMetodo(b.metodo))
  return filas.map(({ metodo: _m, ...fila }) => fila)
}

// --- Punto de entrada: reemplaza a fetch dentro del cliente de supabase-js -------------------------------

export async function demoFetch(entrada: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url)
  const metodo = (init?.method ?? 'GET').toUpperCase()
  const cuerpo = init?.body ? (JSON.parse(String(init.body)) as unknown) : {}
  await new Promise((r) => setTimeout(r, 90)) // un poco de latencia, como una red real

  if (url.pathname.startsWith('/auth/v1')) return auth(url.pathname.slice('/auth/v1'.length), url, metodo, cuerpo as Record<string, string>)

  const ruta = url.pathname.replace('/rest/v1/', '')
  const params = url.searchParams

  if (ruta === 'rpc/resumen_periodo') {
    const c = cuerpo as { p_desde: string; p_hasta: string }
    return json(resumen(c.p_desde, c.p_hasta))
  }
  if (ruta === 'rpc/reporte_estado_resultados') {
    const c = cuerpo as { p_desde: string; p_hasta: string }
    return json(reporte(c.p_desde, c.p_hasta))
  }
  if (ruta === 'rpc/ping') return json('ok')

  const usuario = usuarioDelToken(init)
  if (!usuario) return json({ code: '42501', message: 'permission denied (sin sesión)', details: null, hint: null }, 401)

  if (ruta === 'perfiles') {
    const filas = filtrar(USUARIOS_DEMO.map((u) => ({ id: u.id, nombre: u.nombre, rol: u.rol })), params)
    return json(filas.map((f) => elegir(f, leerSelect(params.get('select')).columnas)))
  }
  if (ruta === 'categorias') {
    const filas = ordenar(filtrar(CATEGORIAS_DEMO as unknown as Record<string, unknown>[], params), params)
    return json(filas.map((f) => elegir(f, leerSelect(params.get('select')).columnas)))
  }
  if (ruta !== 'movimientos') return json({ code: 'PGRST205', message: `Tabla no disponible en la demo: ${ruta}` }, 404)

  const bd = cargarBd()
  const puedeEscribir = usuario.rol === 'admin'

  if (metodo === 'GET') {
    let filas = ordenar(filtrar(bd.movimientos.map(conTotal) as unknown as Record<string, unknown>[], params), params) as unknown as FilaMovimiento[]
    const limite = Number(params.get('limit'))
    if (limite > 0) filas = filas.slice(0, limite)
    return json(movimientosConSelect(filas, params.get('select')))
  }

  if (!puedeEscribir) return errorRls()

  if (metodo === 'POST') {
    const nuevas = (Array.isArray(cuerpo) ? cuerpo : [cuerpo]) as Partial<FilaMovimiento>[]
    const insertadas: FilaMovimiento[] = []
    for (const n of nuevas) {
      if (n.id && bd.movimientos.some((m) => m.id === n.id)) {
        return json({ code: '23505', message: 'duplicate key value violates unique constraint "movimientos_pkey"', details: null, hint: null }, 409)
      }
      if (!(Number(n.monto_unitario) > 0) || !(Number(n.cantidad) >= 1 && Number(n.cantidad) <= 1000)) {
        return json({ code: '23514', message: 'new row violates check constraint', details: null, hint: null }, 400)
      }
      insertadas.push({
        ...(n as FilaMovimiento),
        // La base real fija estos campos (políticas RLS y triggers): el cliente no los decide
        anulado: false, anulado_motivo: null, nota: n.nota ?? null,
        id: n.id ?? crypto.randomUUID(), creado_por: usuario.id, creado_en: n.creado_en ?? new Date().toISOString(),
      })
    }
    bd.movimientos.push(...insertadas)
    guardarBd(bd)
    const quiereFilas = /return=representation/.test(new Headers(init?.headers).get('prefer') ?? '')
    return quiereFilas ? json(insertadas.map(conTotal), 201) : sinCuerpo(201)
  }

  if (metodo === 'PATCH') {
    const objetivos = filtrar(bd.movimientos as unknown as Record<string, unknown>[], params) as unknown as FilaMovimiento[]
    // creado_por y creado_en no se pueden cambiar (igual que el trigger de la base real)
    const { creado_por: _a, creado_en: _b, id: _c, ...cambios } = cuerpo as Partial<FilaMovimiento>
    for (const m of objetivos) Object.assign(m, cambios)
    guardarBd(bd)
    return sinCuerpo(204)
  }

  if (metodo === 'DELETE') {
    const borrar = new Set((filtrar(bd.movimientos as unknown as Record<string, unknown>[], params) as unknown as FilaMovimiento[]).map((m) => m.id))
    bd.movimientos = bd.movimientos.filter((m) => !borrar.has(m.id))
    guardarBd(bd)
    return sinCuerpo(204)
  }

  return json({ code: 405, message: 'Método no permitido' }, 405)
}
