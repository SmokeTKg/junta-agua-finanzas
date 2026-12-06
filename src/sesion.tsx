import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { CLAVE_SESION, supabase } from './lib/supabase'
import { limpiarCache } from './lib/cacheLocal'
import { conLimite } from './lib/red'
import type { Perfil } from './lib/tipos'

export interface Usuario {
  id: string
  email: string | null
}

interface EstadoSesion {
  cargando: boolean
  usuario: Usuario | null
  /** true cuando se entra con la sesión guardada porque no hay señal para renovarla */
  sesionSinConexion: boolean
  perfil: Perfil | null
  errorPerfil: string | null
  puedeRegistrar: boolean
  salir: () => Promise<void>
}

const Contexto = createContext<EstadoSesion | null>(null)
const clavePerfil = (id: string) => `perfil-${id}`

/** Usuario de la última sesión guardada en el teléfono (aunque su token esté vencido) */
function usuarioGuardado(): Usuario | null {
  try {
    const s = JSON.parse(localStorage.getItem(CLAVE_SESION) ?? 'null') as { user?: { id?: string; email?: string } } | null
    return s?.user?.id ? { id: s.user.id, email: s.user.email ?? null } : null
  } catch {
    return null
  }
}

export function SesionProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [sesionSinConexion, setSesionSinConexion] = useState(false)
  const [sesionLista, setSesionLista] = useState(false)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [perfilDe, setPerfilDe] = useState<string | null>(null)
  const [errorPerfil, setErrorPerfil] = useState<string | null>(null)

  useEffect(() => {
    let activo = true

    const usarSinConexion = () => {
      const guardado = usuarioGuardado()
      setUsuario(guardado)
      setSesionSinConexion(guardado !== null)
    }

    const cargar = async () => {
      // Sin señal no se intenta renovar la sesión (tardaría mucho): se usa la guardada
      if (!navigator.onLine) {
        if (activo) {
          usarSinConexion()
          setSesionLista(true)
        }
        return
      }
      try {
        const { data, error } = await conLimite(supabase.auth.getSession(), 8000)
        if (!activo) return
        if (data.session) {
          setUsuario({ id: data.session.user.id, email: data.session.user.email ?? null })
          setSesionSinConexion(false)
        } else if (error) {
          usarSinConexion() // la renovación falló por la red; la sesión sigue guardada
        } else {
          setUsuario(null)
          setSesionSinConexion(false)
        }
      } catch {
        if (activo) usarSinConexion()
      }
      if (activo) setSesionLista(true)
    }

    void cargar()
    const { data } = supabase.auth.onAuthStateChange((evento, nueva) => {
      if (nueva) {
        setUsuario({ id: nueva.user.id, email: nueva.user.email ?? null })
        setSesionSinConexion(false)
        setSesionLista(true)
      } else if (evento === 'SIGNED_OUT') {
        setUsuario(null)
        setSesionSinConexion(false)
      }
    })
    const alVolverSenal = () => void cargar()
    window.addEventListener('online', alVolverSenal)

    return () => {
      activo = false
      data.subscription.unsubscribe()
      window.removeEventListener('online', alVolverSenal)
    }
  }, [])

  const userId = usuario?.id ?? null

  useEffect(() => {
    if (!userId) return
    let activo = true

    const usarGuardado = (mensaje: string) => {
      let guardado: Perfil | null = null
      try {
        guardado = JSON.parse(localStorage.getItem(clavePerfil(userId)) ?? 'null') as Perfil | null
      } catch {
        guardado = null
      }
      setPerfil(guardado)
      setErrorPerfil(guardado ? null : mensaje)
      setPerfilDe(userId)
    }

    if (!navigator.onLine || sesionSinConexion) {
      usarGuardado('Sin conexión y sin datos guardados de este usuario.')
      return
    }

    conLimite(supabase.from('perfiles').select('id, nombre, rol').eq('id', userId).maybeSingle(), 8000).then(
      ({ data, error }) => {
        if (!activo) return
        if (error) return usarGuardado(error.message)
        setPerfil((data as Perfil | null) ?? null)
        setErrorPerfil(null)
        setPerfilDe(userId)
        try {
          if (data) localStorage.setItem(clavePerfil(userId), JSON.stringify(data))
        } catch {
          /* almacenamiento no disponible */
        }
      },
      (e: unknown) => {
        if (activo) usarGuardado(e instanceof Error ? e.message : String(e))
      },
    )
    return () => {
      activo = false
    }
  }, [userId, sesionSinConexion])

  const perfilActual = userId && perfilDe === userId ? perfil : null
  const valor: EstadoSesion = {
    cargando: !sesionLista || (userId !== null && perfilDe !== userId),
    usuario,
    sesionSinConexion,
    perfil: perfilActual,
    errorPerfil: userId && perfilDe === userId ? errorPerfil : null,
    puedeRegistrar: perfilActual?.rol === 'admin' || perfilActual?.rol === 'tesorero',
    salir: async () => {
      limpiarCache()
      await supabase.auth.signOut({ scope: 'local' })
      setUsuario(null)
      setSesionSinConexion(false)
    },
  }

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useSesion(): EstadoSesion {
  const valor = useContext(Contexto)
  if (!valor) throw new Error('useSesion debe usarse dentro de <SesionProvider>')
  return valor
}
