// Everything may be crawled, including /_astro/, which holds the CSS and
// JavaScript search engines need to render the pages.
export function GET({ site }) {
  return new Response(
    'User-agent: *\nAllow: /\n\nSitemap: ' +
      new URL('/sitemap-index.xml', site) +
      '\n',
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
}
