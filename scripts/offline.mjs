import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const paths = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name)
      return entry.isDirectory() ? listFiles(path) : path
    }),
  )
  return paths.flat()
}

// Files that only some documents need are cached when first used: HEIC
// decoding, pdf.js character maps and image decoders, and preset pages, which
// the app shell can render offline.
const optional = [
  /^_astro\/heic\.worker-[\w-]+\.js$/,
  /^pdf-resources\/(cmaps|wasm)\//,
  /^presets\/[^/]+\/index\.html$/,
]

// Files for search engines, link previews, and missing pages are never cached.
const skipped = new Set([
  '404.html',
  'og-image.png',
  'robots.txt',
  'sitemap.xml',
  'sw.js',
])

// Only URLs shipped with this build enter the app cache. User files are never cached.
export default function offline() {
  return {
    name: 'photosizekb-offline',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const root = fileURLToPath(dir)
        const hash = createHash('sha256')
        const urls = [],
          core = []
        const template = await readFile(
          new URL('./worker-template.js', import.meta.url),
          'utf8',
        )
        hash.update(template)
        for (const path of (await listFiles(root)).sort()) {
          const name = relative(root, path).split(sep).join('/')
          if (skipped.has(name)) continue
          const url = '/' + name.replace(/index\.html$/, '')
          hash.update(url)
          hash.update(await readFile(path))
          urls.push(url)
          if (!optional.some((pattern) => pattern.test(name))) core.push(url)
        }
        const version = 'photosizekb-v1-' + hash.digest('hex').slice(0, 16)
        const worker = template
          .replace('__CACHE_NAME__', JSON.stringify(version))
          .replace('__ASSET_URLS__', JSON.stringify(urls))
          .replace('__CORE_URLS__', JSON.stringify(core))
        await writeFile(join(root, 'sw.js'), worker)
      },
    },
  }
}
