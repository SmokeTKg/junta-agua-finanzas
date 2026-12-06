import { useEffect, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { traducirError } from '@/hooks/useConsulta'
import { MARCA } from '@/lib/marca'
import { USUARIOS_DEMO } from '@/lib/demo'
import { Aviso } from '@/components/comunes'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function LoginPage() {
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Al cerrar sesión (o al pedir entrar) la próxima entrada siempre empieza en Resumen
  useEffect(() => {
    if (location.pathname !== '/') history.replaceState(null, '', '/')
  }, [])

  async function entrar(e: FormEvent) {
    e.preventDefault()
    await entrarCon(correo.trim(), clave)
  }

  async function entrarCon(email: string, password: string) {
    setEnviando(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setEnviando(false)
    if (error) {
      setError(
        /invalid login credentials/i.test(error.message) ? 'Correo o contraseña incorrectos.' : traducirError(error.message),
      )
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10 duration-500 animate-in fade-in-0">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          {/* Gota de la marca (la misma del ícono de la app y del encabezado), sin cuadro de fondo */}
          <svg viewBox="128 92 256 364" className="mb-4 h-[52px] w-[37px] text-primary" aria-hidden="true">
            <path d="M256 92c-62 86-128 160-128 236a128 128 0 0 0 256 0c0-76-66-150-128-236z" fill="currentColor" />
            <path d="M196 332a60 60 0 0 0 60 60" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="24" strokeLinecap="round" fill="none" />
          </svg>
          <h1 className="text-lg font-semibold tracking-tight">{MARCA.nombre}</h1>
          <p className="text-sm text-muted-foreground">{MARCA.comunidad}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Iniciar sesión</CardTitle>
            <CardDescription>Use el correo que le asignó la junta.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={entrar} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="correo">Correo</Label>
                <Input
                  id="correo"
                  type="email"
                  autoComplete="username"
                  inputMode="email"
                  placeholder="nombre@ejemplo.com"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  className="h-10"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="clave">Contraseña</Label>
                <Input
                  id="clave"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  className="h-10"
                />
              </div>
              {error && <Aviso tipo="error">{error}</Aviso>}
              <Button type="submit" disabled={enviando} className="h-10 w-full">
                {enviando && <Loader2 className="animate-spin" />}
                {enviando ? 'Entrando…' : 'Entrar'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {__MODO_DEMO__ ? (
          // Demo pública: un toque para entrar con un usuario ficticio (no hay cuentas ni servidor real)
          <div className="mt-4 grid gap-2 rounded-xl border border-dashed p-3">
            <p className="text-center text-xs text-muted-foreground">
              Demostración con datos ficticios. Entre con un usuario de ejemplo:
            </p>
            {USUARIOS_DEMO.map((u) => (
              <Button key={u.id} type="button" variant="outline" disabled={enviando} className="h-auto justify-start py-2 text-left" onClick={() => void entrarCon(u.correo, u.clave)}>
                <span className="grid gap-0.5">
                  <span className="text-sm font-medium">{u.rol === 'admin' ? 'Entrar como administrador' : 'Entrar solo para consultar'}</span>
                  <span className="text-xs font-normal whitespace-normal text-muted-foreground">{u.descripcion}</span>
                </span>
              </Button>
            ))}
          </div>
        ) : (
          <p className="mt-6 text-center text-xs text-muted-foreground">
            ¿No tiene usuario? Solicítelo al administrador de la junta.
          </p>
        )}
      </div>
    </div>
  )
}
