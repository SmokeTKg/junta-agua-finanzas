// Genera, a partir del diseño de la marca:
//   - maskable-icon-512x512.png    → ícono de la app instalada en Android (de borde a borde, sin márgenes)
//   - apple-touch-icon-180x180.png → ícono en la pantalla de inicio del iPhone
//   - apple-splash-*.png           → pantallas de carga del iPhone (fondo azul y gota blanca centrada)
// Se ejecuta con: npm run iconos (después del generador normal, para reemplazar esos archivos).
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const raiz = fileURLToPath(new URL('..', import.meta.url))
const AZUL = '#1e4f8a'

// ---------- Íconos ----------
const svgIcono = await readFile(`${raiz}iconos/icono-completo.svg`)
for (const { archivo, tamano } of [
  { archivo: 'maskable-icon-512x512.png', tamano: 512 },
  { archivo: 'apple-touch-icon-180x180.png', tamano: 180 },
]) {
  await sharp(svgIcono, { density: 384 })
    .resize(tamano, tamano)
    .flatten({ background: AZUL }) // sin transparencias: iOS las pinta de negro
    .png({ compressionLevel: 9 })
    .toFile(`${raiz}public/${archivo}`)
  console.log(`✓ public/${archivo}`)
}

// ---------- Pantallas de carga del iPhone ----------
// Mismos nombres que enlaza index.html: apple-splash-(portrait|landscape)-ANCHOxALTO.png
const GOTA = 'M256 92c-62 86-128 160-128 236a128 128 0 0 0 256 0c0-76-66-150-128-236z'
const BRILLO = 'M196 332a60 60 0 0 0 60 60'

// Igual al primer cuadro de la animación de apertura (index.html): azul liso y la gota
// centrada de 94 px CSS de alto. Así la imagen fija y la animación se ven como una sola secuencia.
function svgPantalla(ancho, alto) {
  const densidad = Math.min(ancho, alto) >= 1080 ? 3 : 2 // píxeles por punto del iPhone
  const altoGota = 94 * densidad
  const escala = altoGota / 364 // la gota original mide 364 de alto
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}">
  <rect width="${ancho}" height="${alto}" fill="${AZUL}"/>
  <g transform="translate(${ancho / 2} ${alto / 2}) scale(${escala}) translate(-256 -274)">
    <path d="${GOTA}" fill="#ffffff"/>
    <path d="${BRILLO}" stroke="${AZUL}" stroke-width="22" stroke-linecap="round" fill="none"/>
  </g>
</svg>`
}

const pantallas = (await readdir(`${raiz}public`)).filter((f) => /^apple-splash-(portrait|landscape)-\d+x\d+\.png$/.test(f))
for (const archivo of pantallas) {
  const [, ancho, alto] = archivo.match(/(\d+)x(\d+)\.png$/).map(Number)
  await sharp(Buffer.from(svgPantalla(ancho, alto)))
    .png({ compressionLevel: 9 })
    .toFile(`${raiz}public/${archivo}`)
}
console.log(`✓ ${pantallas.length} pantallas de carga de iPhone`)
