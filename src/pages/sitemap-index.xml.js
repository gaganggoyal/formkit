import { sitemapIndex, xml } from '../seo.js'

// The sitemap to submit. It lists the core, KB size, and form sitemaps.
export const GET = ({ site }) => xml(sitemapIndex(site))
