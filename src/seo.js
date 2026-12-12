// Pages for search. Each form has one page at /exams/<slug>/ with all its
// uploads, common KB targets have pages at the site root, and three hubs list
// them. All text comes from the form data, so a page states only what its
// official instructions say.
import { forms, getForm, presets, specParts } from './presets.js'
import { getTool, tools } from './registry.js'
import { brand } from './brand.js'
import { sizeWindow } from './engine/jpeg.mjs'

// When the pages last changed for searchers: new pages, or a changed rule or
// tool, as a UTC date. Sitemaps report this date, or a form's own `updated`
// date, instead of the build time. Titles show a notice's year from this
// year on.
export const released = '2026-12-12'
const currentYear = +released.slice(0, 4)

const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const lower = (text) =>
  /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1)
const series = (items) =>
  items.length < 3
    ? items.join(' and ')
    : items.slice(0, -1).join(', ') + ', and ' + items.at(-1)
const absolute = (path) => new URL(path, brand.url).href

// The first title that fits in a search result, with the site name when
// there is room.
function fitTitle(...options) {
  const all = options.flatMap((t) => [t + ' · ' + brand.name, t])
  return all.find((t) => t.length <= 60) || options.at(-1)
}
const fitDescription = (...options) =>
  options.find((d) => d.length <= 155) || options.at(-1)
const privacyAnswer =
  'No. PhotoSizeKB reads and saves your files in your browser, so they never leave your device.'

export function kindOf(p) {
  if (p.format === 'PDF') return 'pdf'
  if (/signature/i.test(p.label)) return 'signature'
  if (/photo/i.test(p.label)) return 'photo'
  return 'other'
}
// The form's page, opened at the document. The first document needs no hash.
export function examHref(p) {
  const form = getForm(p.form)
  return (
    '/exams/' + form.slug + '/' + (p === form.documents[0] ? '' : '#' + p.doc)
  )
}
// "a JPEG of 20–50 KB, 200 × 230 px preferred"
function describe(p) {
  const { size, pixels, dpi, filename } = specParts(p)
  return [
    'a ' + p.format + (size ? (p.minKB ? ' of ' : ' ') + lower(size) : ''),
    pixels,
    dpi.replace('≥', 'at least'),
    filename && 'named ' + filename,
  ]
    .filter(Boolean)
    .join(', ')
}
// The bytes a JPEG lands on, passing whether a portal counts 1 KB as 1,000
// or 1,024 bytes.
function landing(minKB, maxKB) {
  const { min, max } = sizeWindow(minKB, maxKB)
  return min
    ? 'between ' + thousands(min) + ' and ' + thousands(max) + ' bytes'
    : 'under ' + thousands(max) + ' bytes'
}
const kbText = (minKB, maxKB) =>
  (minKB ? minKB + '–' + maxKB : 'up to ' + maxKB) + ' KB'

const toolLink = (slug) => ({
  href: '/tools/' + slug + '/',
  label: getTool(slug).name,
})
// Tools that help with a kind of file, besides the one on its page.
const related = {
  photo: ['passport-photo', 'name-date-photo-maker', 'validator'],
  signature: ['signature-cleaner', 'triple-signature-maker', 'validator'],
  pdf: ['merge-pdf', 'images-to-pdf', 'validator'],
}

// Pages for KB targets that application forms commonly ask for. Odd sizes
// are left to the tools' own fields.
const exactKB = [10, 15, 20, 30, 40, 50, 100, 150, 200, 300, 500]
const rangeKB = [
  ['photo', 20, 50],
  ['photo', 10, 200],
  ['photo', 20, 200],
  ['signature', 10, 20],
  ['signature', 10, 100],
  ['signature', 20, 100],
]
const pdfKB = [200, 300, 500]
// The longest side, in pixels, that a typical photo fills at good quality
// within the target. Larger photos are scaled down to it, never up.
const box = (kb) => Math.round(Math.sqrt(kb * 8800) / 10) * 10

function matches(page, p) {
  if (page.kind === 'pdf') return p.format === 'PDF' && p.maxKB === page.maxKB
  if (p.format !== 'JPEG' || p.tool === 'validator') return false
  if (page.exact) return p.maxKB === page.maxKB
  return (
    kindOf(p) === page.kind &&
    p.minKB === page.minKB &&
    p.maxKB === page.maxKB
  )
}
// Links to the forms that ask for a size, one per form.
function formLinks(documents) {
  const seen = new Set()
  return documents
    .filter((p) => !seen.has(p.form) && seen.add(p.form))
    .map((p) => {
      const same = documents.filter((d) => d.form === p.form)
      return {
        href: examHref(p),
        label: getForm(p.form).short,
        detail: same.map((d) => d.label + ' · ' + specParts(d).size).join(', '),
      }
    })
}

function sizePage(kind, minKB, maxKB, exact = false) {
  const pdf = kind === 'pdf'
  const slug = pdf
    ? 'compress-pdf-to-' + maxKB + 'kb'
    : exact
      ? 'resize-photo-to-' + maxKB + 'kb'
      : 'resize-' + kind + '-' + minKB + 'kb-to-' + maxKB + 'kb'
  const page = { slug, path: '/' + slug + '/', kind, minKB, maxKB, exact }
  page.tool = pdf ? 'compress-pdf' : 'photo-resizer'
  page.settings = pdf
    ? { minKB: 0, maxKB }
    : {
        fit: 'inside',
        width: box(maxKB),
        height: box(maxKB),
        minKB: exact ? Math.floor(maxKB * 0.95) : minKB,
        maxKB,
      }
  page.label = pdf
    ? 'PDF to ' + maxKB + ' KB'
    : exact
      ? 'Photo to ' + maxKB + ' KB'
      : capital(kind) + ' ' + minKB + '–' + maxKB + ' KB'
  const uses = presets
    .filter((p) => matches(page, p))
    .sort((a, b) => (kindOf(b) === kind) - (kindOf(a) === kind))
  page.forms = formLinks(uses)
  const named = page.forms.slice(0, 2).map((f) => f.label)
  const asked = !named.length
    ? ''
    : exact
      ? ', the limit on ' + series(named) + ' uploads'
      : ', as ' + series(named) + ' forms ask'
  const noun = pdf ? 'PDF' : capital(kind)
  const bytes = pdf ? '' : landing(page.settings.minKB, maxKB)
  page.lastmod = released
  page.crumbs = [
    [brand.name, '/'],
    ['KB sizes', '/kb/'],
    [page.label, page.path],
  ]
  if (pdf) {
    page.h1 = 'Compress PDF to ' + maxKB + 'KB Online'
    page.title = fitTitle(
      'Compress PDF to ' + maxKB + 'KB Online Free (No Upload)',
      'Compress PDF to ' + maxKB + 'KB Online Free',
    )
    page.description = fitDescription(
      'Compress a PDF to under ' +
        maxKB +
        ' KB' +
        asked +
        '. Text stays sharp where possible, and it runs in your browser with no upload.',
      'Compress a PDF to under ' +
        maxKB +
        ' KB. Text stays sharp where possible, and it runs in your browser with no upload.',
    )
    page.intro =
      'Shrink a PDF to under ' +
      maxKB +
      ' KB for an application portal. It is compressed in your browser, so nothing is uploaded.'
    page.steps = [
      'Add a PDF of up to 50 MB.',
      'If it is already under ' +
        maxKB +
        ' KB, PhotoSizeKB keeps the original file.',
      'Otherwise it saves a compact copy with the same pages. If that is still too large, it turns the pages into images, a step at a time, until the file fits.',
      'Image-only pages lose selectable text, so check small print and seals before you submit.',
    ]
    page.faq = [
      {
        q: 'How do I compress a PDF to ' + maxKB + ' KB?',
        a:
          'Add your PDF above and select Compress PDF. PhotoSizeKB saves a copy under ' +
          maxKB +
          ' KB, or keeps your original if it already fits.',
      },
      {
        q: 'Will the text in my PDF stay sharp?',
        a: 'Yes, if a compact copy with the original pages fits. If the pages have to become images, PhotoSizeKB lowers their resolution only as far as the limit needs, so check small text before you submit.',
      },
      {
        q: 'What happens to a digital signature?',
        a: 'A saved copy loses it. If a portal verifies the signature, upload the original file.',
      },
      { q: 'Does PhotoSizeKB upload my PDF?', a: privacyAnswer },
    ]
  } else if (exact) {
    page.h1 = 'Resize Photo to Exact ' + maxKB + 'KB Online'
    page.title = fitTitle(
      'Resize Photo to ' + maxKB + 'KB Online Free (No Upload)',
      'Resize Photo to ' + maxKB + 'KB Online Free',
    )
    page.description = fitDescription(
      'Reduce or increase a photo’s file size to just under ' +
        maxKB +
        ' KB' +
        asked +
        '. Runs in your browser with no upload or sign-up.',
      'Reduce or increase a photo’s file size to just under ' +
        maxKB +
        ' KB. Runs in your browser with no upload or sign-up.',
    )
    page.intro =
      'Reduce or increase your photo’s file size to just under ' +
      maxKB +
      ' KB. It downloads at ' +
      bytes +
      ', so it passes a ' +
      maxKB +
      ' KB limit whether the portal counts 1 KB as 1,000 or 1,024 bytes.'
    page.faq = [
      {
        q:
          'Will a ' +
          maxKB +
          ' KB photo pass if the portal counts 1 KB as 1,000 bytes?',
        a:
          'Yes. The download stays under ' +
          thousands(maxKB * 1000) +
          ' bytes, which is under ' +
          maxKB +
          ' KB whichever way the portal counts.',
      },
      {
        q: 'What if my photo is already smaller than ' + maxKB + ' KB?',
        a:
          'PhotoSizeKB pads it with a JPEG comment, which leaves the picture unchanged, so it lands ' +
          bytes +
          '. Set Minimum (KB) to 0 to keep the smaller file.',
      },
    ]
  } else {
    page.h1 =
      'Resize ' + noun + ' Between ' + minKB + 'KB and ' + maxKB + 'KB'
    page.title = fitTitle(
      'Resize ' +
        noun +
        ' Between ' +
        minKB +
        'KB and ' +
        maxKB +
        'KB (No Upload)',
      'Resize ' + noun + ' to ' + minKB + '–' + maxKB + 'KB',
    )
    page.description = fitDescription(
      'Resize a ' +
        kind +
        ' to between ' +
        minKB +
        ' KB and ' +
        maxKB +
        ' KB' +
        asked +
        '. Runs in your browser with no upload or sign-up.',
      'Resize a ' +
        kind +
        ' to between ' +
        minKB +
        ' KB and ' +
        maxKB +
        ' KB. Runs in your browser with no upload or sign-up.',
    )
    page.intro =
      'Get a ' +
      kind +
      ' between ' +
      minKB +
      ' KB and ' +
      maxKB +
      ' KB. It downloads at ' +
      bytes +
      ', inside the range whether the portal counts 1 KB as 1,000 or 1,024 bytes.'
    page.faq = [
      {
        q:
          'How do I resize a ' +
          kind +
          ' to between ' +
          minKB +
          ' KB and ' +
          maxKB +
          ' KB?',
        a:
          'Add your ' +
          kind +
          ' above and select Resize photo. PhotoSizeKB saves the highest quality that fits, and the file lands ' +
          bytes +
          '.',
      },
      {
        q: 'Will it pass if the portal counts 1 KB as 1,000 bytes?',
        a:
          'Yes. A file ' +
          bytes +
          ' is inside ' +
          minKB +
          '–' +
          maxKB +
          ' KB whether 1 KB is 1,000 or 1,024 bytes.',
      },
    ]
  }
  if (!pdf) {
    const subject =
      kind === 'signature' ? 'a scan or photo of your signature' : 'a photo'
    page.steps = [
      'Add ' + subject + ' as a JPG, PNG, WebP, or HEIC file.',
      'PhotoSizeKB keeps its shape and fits it within ' +
        page.settings.width +
        ' × ' +
        page.settings.height +
        ' px, without enlarging it. For an exact pixel size, change Image fit and enter the width and height.',
      'It saves the highest JPEG quality that fits. If the file is still too small, an invisible comment pads it, so it lands ' +
        bytes +
        '.',
    ]
    if (kind === 'signature')
      page.steps.push(
        'To remove shadows and paper texture first, use the Signature cleaner.',
      )
    if (page.forms.length)
      page.faq.push({
        q:
          'Which forms ask for ' +
          (exact ? 'a ' + maxKB + ' KB file' : minKB + '–' + maxKB + ' KB') +
          '?',
        a:
          series(page.forms.map((f) => f.label + ' (' + f.detail + ')')) + '.',
      })
    page.faq.push({ q: 'Does PhotoSizeKB upload my ' + kind + '?', a: privacyAnswer })
  }
  page.eyebrow = pdf ? 'PDF size' : exact ? 'Exact KB' : 'KB range'
  page.tools = related[kind].map(toolLink)
  return page
}

export const sizePages = [
  ...exactKB.map((kb) => sizePage('photo', 0, kb, true)),
  ...rangeKB.map(([kind, min, max]) => sizePage(kind, min, max)),
  ...pdfKB.map((kb) => sizePage('pdf', 0, kb)),
]
export const getSizePage = (slug) => sizePages.find((p) => p.slug === slug)
for (const page of sizePages)
  page.others = sizePages
    .filter(
      (other) =>
        other !== page &&
        (other.kind === 'pdf') === (page.kind === 'pdf'),
    )
    .map((other) => ({ href: other.path, label: other.label }))

function examPage(form) {
  const docs = form.documents
  const short = form.short
  const photo = docs.find((p) => kindOf(p) === 'photo')
  const signature = docs.find((p) => kindOf(p) === 'signature')
  const images = docs.filter((p) => p.format === 'JPEG')
  const subject =
    photo && signature ? 'Photo & Signature' : signature ? 'Signature' : 'Photo'
  const [noun, verb] = images.every((p) => p.tool === 'validator')
    ? ['Checker', 'Check']
    : images.every((p) => ['passport-photo', 'validator'].includes(p.tool))
      ? ['Maker', 'Make']
      : ['Resizer', 'Resize']
  const year = form.year >= currentYear ? ' ' + form.year : ''
  const lead = [photo, signature].find((p) => p?.maxKB)
  const kb =
    lead && lead.maxKB <= 1000
    ? ' (' +
      (lead.minKB ? lead.minKB + '–' + lead.maxKB : 'Up to ' + lead.maxKB) +
      'KB)'
    : ''
  const name = short + ' ' + subject + ' ' + noun
  const path = '/exams/' + form.slug + '/'
  const named = (full) =>
    series(
      [photo, signature].filter(Boolean).map((p) => {
        const { size, pixels } = specParts(p)
        const parts = full ? [size, pixels] : [size]
        const text = parts.filter(Boolean).join(', ')
        return lower(p.label) + (text ? ' (' + text + ')' : '')
      }),
    )
  const describeAll = (full) =>
    verb +
    ' your ' +
    short +
    year +
    ' ' +
    named(full) +
    ' in one click. It runs in your browser, with no upload.'
  const rejections = []
  if (docs.some((p) => p.maxKB))
    rejections.push(
      'A file outside its size range. Portals count 1 KB as either 1,000 or 1,024 bytes, so a file at the very edge can fail. PhotoSizeKB keeps a margin that passes both.',
    )
  if (images.length)
    rejections.push(
      'A PNG, HEIC, or other image renamed to .jpg. PhotoSizeKB always saves a real JPEG.',
    )
  if (docs.some((p) => p.dimensions && p.dimensions !== 'preferred'))
    rejections.push('Pixel dimensions outside the ones listed above.')
  if (docs.some((p) => p.format === 'PDF'))
    rejections.push('A PDF with a password, which the portal may not open.')
  const grouped = new Map()
  for (const p of docs)
    if (p.note) grouped.set(p.note, [...(grouped.get(p.note) || []), p.label])
  const notes = [...grouped].map(([text, labels]) => ({
    label: series(labels),
    text,
  }))
  const sentence = (p) =>
    'The ' +
    short +
    ' ' +
    lower(p.label) +
    ' should be ' +
    describe(p) +
    '.' +
    (p.note ? ' ' + p.note : '')
  const first = images.find((p) => p.tool !== 'validator') || images[0]
  const faq = []
  if (photo)
    faq.push({ q: 'What is the ' + short + ' photo size?', a: sentence(photo) })
  if (signature)
    faq.push({
      q: 'What is the ' + short + ' signature size?',
      a: sentence(signature),
    })
  if (first.tool === 'validator')
    faq.push({
      q: 'How do I check my ' + short + ' ' + lower(first.label) + '?',
      a:
        'Choose ' +
        first.label +
        ' above and add your file. PhotoSizeKB checks it against the official rules in your browser.',
    })
  else
    faq.push({
      q: 'How do I resize my ' + short + ' ' + lower(first.label) + '?',
      a:
        'Choose ' +
        first.label +
        ' above, add your file, and select ' +
        getTool(first.tool).action +
        '. PhotoSizeKB fills in the official size' +
        (first.maxKB
          ? ', and the download lands ' +
            landing(first.minKB, first.maxKB) +
            ', which passes whether the portal counts 1 KB as 1,000 or 1,024 bytes.'
          : '.'),
    })
  const others = docs.filter((p) => p !== photo && p !== signature)
  if (others.length)
    faq.push({
      q: 'What other files does ' + short + ' ask for?',
      a: others.map((p) => p.label + ': ' + describe(p) + '.').join(' '),
    })
  faq.push({ q: 'Does PhotoSizeKB upload my ' + short + ' files?', a: privacyAnswer })
  // Forms that share a photo or signature size, such as the IBPS family.
  const key = (p) => kindOf(p) + ':' + p.minKB + ':' + p.maxKB
  const own = new Set(images.filter((p) => p.maxKB).map(key))
  const peers = forms
    .filter((f) => f !== form)
    .map((f) => [f, f.documents.filter((p) => own.has(key(p)))])
    .filter(([, shared]) => shared.length)
    .map(([f, shared]) => ({
      href: '/exams/' + f.slug + '/',
      label: f.short,
      detail: shared.map((p) => p.label + ' · ' + specParts(p).size).join(', '),
    }))
  return {
    form,
    path,
    lastmod: form.updated || released,
    h1: short + year + ' ' + subject + ' ' + noun,
    title: fitTitle(name + year + kb, name + year, name),
    description: fitDescription(describeAll(true), describeAll(false)),
    eyebrow: form.category + ' · Official sizes',
    intro:
      'Sizes from the official ' +
      form.name +
      ' instructions, filled in for each upload. Choose a document, add your file, and download a copy that fits. Nothing is uploaded.' +
      (form.about ? ' ' + form.about : ''),
    table: docs.map((p) => {
      const { format, size, pixels, dpi, filename } = specParts(p)
      return {
        id: p.id,
        label: p.label,
        href: examHref(p),
        format,
        size,
        pixels: [pixels, dpi, filename].filter(Boolean).join(' · '),
      }
    }),
    notes,
    rejections,
    faq: faq.slice(0, 4),
    sizes: sizePages
      .filter((page) => docs.some((p) => matches(page, p)))
      .map((page) => ({ href: page.path, label: page.label })),
    peers,
    tools: [...new Set([...docs.map((p) => p.tool), 'validator'])].map(
      toolLink,
    ),
    crumbs: [
      [brand.name, '/'],
      ['Forms', '/exams/'],
      [short, path],
    ],
  }
}
export const examPages = forms.map(examPage)
export const getExamPage = (form) =>
  examPages.find((page) => page.form === form)

function titleCase(name) {
  return name
    .split(' ')
    .map((word, i) =>
      i && /^(to|and|or|a|of|for)$/.test(word) ? word : capital(word),
    )
    .join(' ')
}
export function toolPage(tool) {
  const path = '/tools/' + tool.slug + '/'
  return {
    path,
    title: fitTitle(
      titleCase(tool.name) + ' Online Free (No Upload)',
      titleCase(tool.name) + ' Online Free',
    ),
    description: fitDescription(
      tool.description +
        ' It runs in your browser, so your files never leave your device.',
      tool.description,
    ),
    crumbs: [
      [brand.name, '/'],
      ['Tools', '/tools/'],
      [tool.name, path],
    ],
  }
}

// The hubs, keyed by the app's view for them.
export const hubs = {
  exams: {
    path: '/exams/',
    crumb: 'Forms',
    title: fitTitle('Exam, Job & ID Photo and Signature Sizes'),
    description:
      'Official photo, signature, and document sizes for JEE, NEET, GATE, UPSC, SSC, IBPS, SBI, PAN, passport, and visa forms, each linked to its notice.',
    h1: 'Photo and signature sizes for every form',
    intro:
      'Each form lists its uploads from the official instructions. Open one to prepare every file at its exact size.',
  },
  kb: {
    path: '/kb/',
    crumb: 'KB sizes',
    title: fitTitle('Photo, Signature & PDF Sizes in KB'),
    description:
      'Resize a photo or signature to an exact KB size, or compress a PDF under a limit. Each size lists the forms that ask for it. No upload needed.',
    h1: 'Resize to an exact KB size',
    intro:
      'Pick the size your form asks for. Each page opens a tool set to that size and lists the forms that use it.',
    groups: [
      ['Photo to an exact size', (p) => p.exact],
      ['Photo size ranges', (p) => !p.exact && p.kind === 'photo'],
      ['Signature size ranges', (p) => p.kind === 'signature'],
      ['PDF size limits', (p) => p.kind === 'pdf'],
    ].map(([title, test]) => ({ title, pages: sizePages.filter(test) })),
  },
  library: {
    path: '/tools/',
    crumb: 'Tools',
    title: fitTitle('Free Photo, Signature & PDF Tools'),
    description:
      tools.length +
      ' free tools for application photos, signatures, PDFs, and resumes. Each one runs in your browser, so your files never leave your device.',
  },
}
export const privacyPage = {
  path: '/privacy/',
  title: fitTitle('Privacy and offline processing'),
  description:
    'How PhotoSizeKB edits photos, signatures, and PDFs in your browser: what it stores on your device, how offline use works, and how to check for uploads.',
  crumbs: [
    [brand.name, '/'],
    ['Privacy', '/privacy/'],
  ],
}
for (const hub of Object.values(hubs))
  hub.crumbs = [
    [brand.name, '/'],
    [hub.crumb, hub.path],
  ]

// The document title for a state of the app, the same as the page's own
// <title> when the app opens there.
export function titleFor({ view, exam, size, preset, label }) {
  if (exam) return exam.title
  if (size) return size.title
  if (hubs[view]) return hubs[view].title
  if (view === 'privacy') return privacyPage.title
  const tool = getTool(view)
  if (tool && preset)
    return (
      preset.portal +
      ' ' +
      preset.label +
      ' · ' +
      Object.values(specParts(preset)).filter(Boolean).join(' · ') +
      ' · ' +
      brand.name
    )
  if (tool) return toolPage(tool).title
  return (label || brand.homeTitle) + ' · ' + brand.name
}

// Structured data for a page: the app itself, where the page sits, and its
// questions. There are no ratings to report, so none are claimed.
export function structuredData({
  path,
  name,
  description,
  crumbs,
  faq,
  app,
  site,
}) {
  const items = []
  if (site)
    items.push({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: brand.name,
      url: absolute('/'),
    })
  if (app)
    items.push({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name,
      url: absolute(path),
      description,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      publisher: {
        '@type': 'Organization',
        name: brand.name,
        url: absolute('/'),
      },
    })
  if (crumbs)
    items.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([crumb, href], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: crumb,
        item: absolute(href),
      })),
    })
  if (faq?.length)
    items.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    })
  return items
}

// The pages each sitemap lists, with the date they last changed.
export const sitemaps = {
  core: [
    '/',
    hubs.kb.path,
    hubs.exams.path,
    hubs.library.path,
    privacyPage.path,
    ...tools.map((t) => toolPage(t).path),
  ].map((path) => ({ path, lastmod: released })),
  kb: sizePages.map((p) => ({ path: p.path, lastmod: p.lastmod })),
  exams: examPages.map((p) => ({ path: p.path, lastmod: p.lastmod })),
}
export function urlset(entries, site) {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries
      .map(
        ({ path, lastmod }) =>
          '  <url><loc>' +
          new URL(path, site) +
          '</loc><lastmod>' +
          lastmod +
          '</lastmod></url>',
      )
      .join('\n') +
    '\n</urlset>\n'
  )
}
const latest = (entries) =>
  entries.map((e) => e.lastmod).sort().at(-1)
export function sitemapIndex(site) {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    Object.entries(sitemaps)
      .map(
        ([name, entries]) =>
          '  <sitemap><loc>' +
          new URL('/sitemap-' + name + '.xml', site) +
          '</loc><lastmod>' +
          latest(entries) +
          '</lastmod></sitemap>',
      )
      .join('\n') +
    '\n</sitemapindex>\n'
  )
}
export const xml = (body) =>
  new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  })
