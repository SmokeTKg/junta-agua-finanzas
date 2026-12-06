import { useState, type ReactNode } from 'react'
import { EllipsisVertical, MonitorDown, Share } from 'lucide-react'
import { toast } from 'sonner'
import { instalarDirecto, plataforma, useInstalacion, type Plataforma } from '@/lib/instalacion'
import { Aviso } from '@/components/comunes'
import { MARCA } from '@/lib/marca'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerFooter, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'

/** Ícono pequeño dentro del texto, igual al que la persona ve en su navegador */
const Icono = ({ children }: { children: ReactNode }) => (
  <span className="mx-0.5 inline-grid size-6 -translate-y-px place-items-center rounded-md border bg-background align-middle text-foreground [&_svg]:size-3.5">
    {children}
  </span>
)

/** Dónde está el botón Compartir en el iPhone: abajo en Safari, arriba en Chrome */
function dondeCompartir(): string {
  return /CriOS/i.test(navigator.userAgent) ? ' arriba' : /FxiOS|EdgiOS/i.test(navigator.userAgent) ? '' : ' abajo'
}

/** Pasos cortos y directos según el dispositivo */
function instrucciones(p: Plataforma): { pasos: ReactNode[]; nota?: string } {
  switch (p) {
    case 'ios':
      return {
        pasos: [
          <>
            Toque{' '}
            <Icono>
              <Share />
            </Icono>
            {dondeCompartir()}
          </>,
          <>
            <b>Agregar a pantalla de inicio</b>
          </>,
          <>
            <b>Agregar</b>
          </>,
        ],
      }
    case 'android':
      return {
        pasos: [
          <>
            Toque{' '}
            <Icono>
              <EllipsisVertical />
            </Icono>{' '}
            arriba
          </>,
          <>
            <b>Instalar aplicación</b>
          </>,
          <>
            <b>Instalar</b>
          </>,
        ],
      }
    case 'mac-safari':
      return {
        pasos: [
          <>
            Menú <b>Archivo</b>
          </>,
          <>
            <b>Agregar al Dock</b>
          </>,
          <>
            <b>Agregar</b>
          </>,
        ],
      }
    case 'firefox':
      return { pasos: [], nota: 'Firefox no permite instalar apps. Use Chrome o Edge.' }
    default:
      return {
        pasos: [
          <>
            Clic en{' '}
            <Icono>
              <MonitorDown />
            </Icono>{' '}
            en la barra de direcciones
          </>,
          <>
            <b>Instalar</b>
          </>,
        ],
      }
  }
}

/**
 * Botón «Instalar» del encabezado.
 * Si el navegador lo permite, se instala directo (el navegador pide un toque de confirmación).
 * Si no (iPhone, Safari, Firefox), se muestran los pasos.
 */
export function useInstalar() {
  const { instalada, directa } = useInstalacion()
  const [abierto, setAbierto] = useState(false)

  async function instalar() {
    if (directa) {
      if (await instalarDirecto()) toast.success('App instalada')
      return
    }
    setAbierto(true)
  }

  const { pasos, nota } = instrucciones(plataforma())
  const ventana = (
    <Drawer open={abierto} onOpenChange={setAbierto}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-sm overflow-y-auto">
          <DrawerHeader className="items-center pb-2 text-center">
            <img src="/pwa-192x192.png" alt="" className="mb-2 size-12 rounded-xl shadow-sm ring-1 ring-foreground/10" />
            <DrawerTitle className="text-base font-semibold">Instalar {MARCA.nombre}</DrawerTitle>
          </DrawerHeader>
          <div className="grid grid-cols-1 gap-3 px-4 pt-1">
            {nota && <Aviso>{nota}</Aviso>}
            {pasos.length > 0 && (
              <ol className="grid gap-2.5">
                {pasos.map((texto, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                      {i + 1}
                    </span>
                    <span className="min-w-0">{texto}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <DrawerFooter className="pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <Button variant="outline" className="h-10" onClick={() => setAbierto(false)}>
              Listo
            </Button>
          </DrawerFooter>
        </div>
      </DrawerContent>
    </Drawer>
  )

  return { visible: !instalada, instalar, ventana }
}
