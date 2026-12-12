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
// decoding, pdf.js character maps and image decoders, and the form, size,
// and redirect pages, which the app shell can render offline.
const optional = [
  /^_astro\/heic\.worker-[\w-]+\.js$/,
  /^pdf-resources\/(cmaps|wasm)\//,
  /^exams\/[^/]+\/index\.html$/,
  /^(resize|compress)-[\w-]+\/index\.html$/,
]
const redirect = /<meta http-equiv="refresh"/

// Files for search engines, link previews, and missing pages are never cached.
const skipped = new Set(['404.html', 'og-image.png', 'robots.txt', 'sw.js'])
const sitemap = /^sitemap[\w-]*\.xml$/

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
          if (skipped.has(name) || sitemap.test(name)) continue
          const url = '/' + name.replace(/index\.html$/, '')
          const body = await readFile(path)
          hash.update(url)
          hash.update(body)
          urls.push(url)
          const later =
            optional.some((pattern) => pattern.test(name)) ||
            (name.endsWith('.html') && redirect.test(body.toString()))
          if (!later) core.push(url)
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
