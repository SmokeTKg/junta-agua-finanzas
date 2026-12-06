/**
 * Modo demo: la app funciona sin ningún servidor ni cuenta, con datos 100 % ficticios que viven
 * solo en el navegador de quien la prueba. Se activa con `npm run dev:demo` / `npm run build:demo`
 * (modo de Vite «demo»). En una compilación normal este código no se incluye.
 */
export const CLAVE_BD_DEMO = 'demo-bd-v1'

export type UsuarioDemo = { id: string; correo: string; clave: string; nombre: string; rol: 'admin' | 'consulta'; descripcion: string }

export const USUARIOS_DEMO: UsuarioDemo[] = [
  { id: 'demo-admin', correo: 'admin@ejemplo.com', clave: 'demo1234', nombre: 'Usuario Demo', rol: 'admin', descripcion: 'Administrador: registra, edita, elimina y descarga reportes' },
  { id: 'demo-consulta', correo: 'consulta@ejemplo.com', clave: 'demo1234', nombre: 'Auditor Demo', rol: 'consulta', descripcion: 'Solo consulta: ve el resumen, los movimientos y los reportes' },
]

/** Borra los datos de la demo (los movimientos que el visitante haya creado) y la vuelve a cargar */
export function reiniciarDemo() {
  try {
    localStorage.removeItem(CLAVE_BD_DEMO)
  } catch {
    /* almacenamiento no disponible */
  }
  location.reload()
}
