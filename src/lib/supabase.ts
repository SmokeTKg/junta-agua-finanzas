import { createClient } from '@supabase/supabase-js'

// En modo demo no hay servidor: las llamadas las responde src/demo/servidor.ts dentro del navegador.
const url = __MODO_DEMO__ ? 'https://demo.invalid' : import.meta.env.VITE_SUPABASE_URL
const clave = __MODO_DEMO__ ? 'clave-demo' : import.meta.env.VITE_SUPABASE_ANON_KEY

/** false cuando falta el archivo .env: la app muestra instrucciones en vez de fallar */
export const supabaseConfigurado = __MODO_DEMO__ || Boolean(url && clave)

/** Donde supabase-js guarda la sesión en el dispositivo (sb-<proyecto>-auth-token) */
export const CLAVE_SESION = `sb-${new URL(url || 'http://localhost').hostname.split('.')[0]}-auth-token`

export const supabase = createClient(url || 'http://localhost', clave || 'sin-configurar', {
  auth: { persistSession: true, autoRefreshToken: true },
  // La condición es una constante de compilación: fuera del modo demo, este código no se incluye en el paquete
  global: __MODO_DEMO__
    ? { fetch: (entrada: RequestInfo | URL, init?: RequestInit) => import('../demo/servidor').then((m) => m.demoFetch(entrada, init)) }
    : undefined,
})
