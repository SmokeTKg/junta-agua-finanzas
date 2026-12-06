import { combinePresetAndAppleSplashScreens, defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Genera los íconos de la app y las pantallas de carga de iPhone a partir de public/favicon.svg:
//   npm run iconos
// Las etiquetas <link> de las pantallas de carga ya están en index.html.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: combinePresetAndAppleSplashScreens(
    minimal2023Preset,
    {
      padding: 0.38,
      resizeOptions: { background: '#ffffff', fit: 'contain' },
      linkMediaOptions: { log: true, addMediaScreen: true, basePath: '/', xhtml: false },
    },
    [
      'iPhone 17 Pro Max',
      'iPhone 17 Pro',
      'iPhone Air',
      'iPhone 17',
      'iPhone 16 Pro Max',
      'iPhone 16 Pro',
      'iPhone 16 Plus',
      'iPhone 16',
      'iPhone 16e',
      'iPhone 15 Pro Max',
      'iPhone 15',
      'iPhone 14 Plus',
      'iPhone 13 mini',
      'iPhone 11 Pro Max',
      'iPhone 11',
      'iPhone 8 Plus',
      'iPhone SE 4.7"',
    ],
  ),
  images: ['public/favicon.svg'],
})
