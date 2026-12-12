import { tools } from '../registry.js'
import { presets } from '../presets.js'

// Lists the pages for search engines. Links to earlier notices are left out
// because they redirect.
export function GET({ site }) {
  const paths = [
    '/',
    '/presets/',
    ...presets.map((p) => '/presets/' + p.id + '/'),
    ...tools.map((t) => '/tools/' + t.slug + '/'),
    '/privacy/',
  ]
  const urls = paths.map((path) => '  <url><loc>' + new URL(path, site) + '</loc></url>')
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.join('\n') +
      '\n</urlset>\n',
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  )
}
