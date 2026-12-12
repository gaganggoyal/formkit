import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import { cpSync } from 'node:fs'
import offline from './scripts/offline.mjs'
import { getPreset, presets, renamed } from './src/presets.js'
import { examHref } from './src/seo.js'
import { brand } from './src/brand.js'

for (const name of ['cmaps', 'standard_fonts', 'wasm']) {
  cpSync('node_modules/pdfjs-dist/' + name, 'public/pdf-resources/' + name, {
    recursive: true,
  })
}

export default defineConfig({
  site: brand.url,
  integrations: [react(), offline()],
  // Earlier addresses: each document's page, now a tab of its form's page,
  // documents of earlier notice cycles, and renamed tools.
  redirects: {
    '/presets': '/exams/',
    ...Object.fromEntries([
      ...presets.map((p) => ['/presets/' + p.id, examHref(p)]),
      ...renamed.map(([from, to]) => [
        '/presets/' + from,
        examHref(getPreset(to)),
      ]),
    ]),
    '/tools/signature-stacker': '/tools/triple-signature-maker/',
    '/tools/name-date-stamp': '/tools/name-date-photo-maker/',
  },
  devToolbar: { enabled: false },
  vite: { worker: { format: 'es' } },
  output: 'static',
})
