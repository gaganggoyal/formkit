import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import { cpSync } from 'node:fs'
import offline from './scripts/offline.mjs'

for (const name of ['cmaps', 'standard_fonts', 'wasm']) {
  cpSync('node_modules/pdfjs-dist/' + name, 'public/pdf-resources/' + name, {
    recursive: true,
  })
}

export default defineConfig({
  integrations: [react(), offline()],
  devToolbar: { enabled: false },
  vite: { worker: { format: 'es' } },
  output: 'static',
})
