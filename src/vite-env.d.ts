/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Constante de compilación (vite.config.ts): true solo con `--mode demo`. Se usa directamente en las condiciones para que el código de la demo se elimine del paquete normal. */
declare const __MODO_DEMO__: boolean

interface Window {
  /** Definido en index.html: cierra la animación de apertura cuando la app terminó de cargar */
  __appLista?: () => void
}
