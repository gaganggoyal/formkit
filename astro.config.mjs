import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import { cpSync } from 'node:fs'
import offline from './scripts/offline.mjs'
import { renamed } from './src/presets.js'
import { brand } from './src/brand.js'

for (const name of ['cmaps', 'standard_fonts', 'wasm']) {
  cpSync('node_modules/pdfjs-dist/' + name, 'public/pdf-resources/' + name, {
    recursive: true,
  })
}

export default defineConfig({
  site: brand.url,
  integrations: [react(), offline()],
  // Links to earlier cycles of a notice open the current one.
  redirects: Object.fromEntries(
    renamed.map(([from, to]) => ['/presets/' + from, '/presets/' + to + '/']),
  ),
  devToolbar: { enabled: false },
  vite: { worker: { format: 'es' } },
  output: 'static',
})
