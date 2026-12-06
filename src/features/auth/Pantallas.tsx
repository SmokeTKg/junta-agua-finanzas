import { useSesion } from '@/sesion'
import { Aviso } from '@/components/comunes'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function SinConfiguracion() {
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Falta configurar Supabase</CardTitle>
          <CardDescription>
            Copie <code className="rounded bg-muted px-1 py-0.5 text-xs">.env.example</code> como{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">.env</code>, llene estos datos y reinicie la app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-lg border bg-muted/50 p-3 text-xs">
            VITE_SUPABASE_URL=...{'\n'}VITE_SUPABASE_ANON_KEY=...
          </pre>
        </CardContent>
      </Card>
    </div>
  )
}

export function SinPerfil() {
  const { usuario, errorPerfil, salir } = useSesion()
  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Usuario sin perfil</CardTitle>
          <CardDescription>
            <strong className="font-medium text-foreground">{usuario?.email}</strong> inició sesión, pero no está registrado
            como miembro de la junta. Pida al administrador que lo agregue.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {errorPerfil && <Aviso tipo="error">{errorPerfil}</Aviso>}
          <Button variant="outline" className="h-10" onClick={() => void salir()}>
            Cerrar sesión
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
