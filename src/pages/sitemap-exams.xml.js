import { sitemaps, urlset, xml } from '../seo.js'

export const GET = ({ site }) => xml(urlset(sitemaps.exams, site))
