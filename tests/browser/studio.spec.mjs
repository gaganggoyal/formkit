import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { PDFDocument, PDFName } from 'pdf-lib'
import { unzipSync } from 'fflate'
import { forms, getForm, presets } from '../../src/presets.js'
import { tools } from '../../src/registry.js'
import {
  examHref,
  examPages,
  getExamPage,
  getSizePage,
  hubs,
  sizePages,
} from '../../src/seo.js'
import { restrictPdf, withOrientation } from '../fixtures.mjs'

async function ready(page, path) {
  await page.goto(path)
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  )
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function sample(page, slug) {
  await ready(page, '/tools/' + slug + '/')
  await button(page, 'Try a sample').click()
  await page.locator('.file-row').first().waitFor()
}
// Reads the pixel size from a JPEG's frame header.
function jpegSize(bytes) {
  for (let i = 2; i + 9 < bytes.length; i += 2 + bytes.readUInt16BE(i + 2)) {
    const marker = bytes[i + 1]
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
      return { width: bytes.readUInt16BE(i + 7), height: bytes.readUInt16BE(i + 5) }
  }
}
const field = (page, name) => page.getByLabel(name, { exact: true })
// A select's options are part of its label's text, so find it by role.
const choice = (page, name) =>
  page.getByRole('combobox', { name, exact: true })
async function cachedPaths(page) {
  return page.evaluate(async () => {
    const paths = []
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys())
        paths.push(new URL(request.url).pathname)
    return paths
  })
}
async function exportFile(page) {
  await page.locator('.process-button').click()
  const pending = page.waitForEvent('download')
  await page.locator('a[download]').click()
  const download = await pending
  return readFile(await download.path())
}
test('each form’s page has a tab with the official instructions for every upload', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await ready(page, '/exams/')
  await expect(page.locator('.preset-line')).toHaveCount(presets.length)
  await button(page, 'Bank jobs').click()
  await expect(page.locator('.preset-groups h2')).toHaveText([
    'IBPS PO XVI',
    'IBPS Clerk (CSA XVI)',
    'IBPS RRB XV',
    'SBI Junior Associate 2025',
  ])
  for (const form of forms) {
    const exam = getExamPage(form)
    await ready(page, exam.path)
    await expect(page).toHaveTitle(exam.title)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(exam.h1)
    await expect(page.locator('.spec-table tbody tr')).toHaveCount(
      form.documents.length,
    )
    for (const p of form.documents) {
      const tab = page.locator('.doc-tabs a[href="' + examHref(p) + '"]')
      await tab.click()
      await expect(tab).toHaveAttribute('aria-current', 'true')
      await expect
        .poll(() => new URL(page.url()).pathname + new URL(page.url()).hash)
        .toBe(examHref(p))
      await expect(page.locator('.source a')).toHaveAttribute('href', p.source)
      await expect(choice(page, 'Form')).toHaveValue(p.form)
      await expect(choice(page, 'Document')).toHaveValue(p.id)
    }
  }
  // A document's address opens its tab, and the browser's back button
  // returns to the previous one.
  await ready(page, '/exams/neet-ug/#signature')
  await expect(choice(page, 'Document')).toHaveValue('neet-ug-2026-signature')
  await page.locator('.doc-tabs a[href="/exams/neet-ug/"]').click()
  await expect(choice(page, 'Document')).toHaveValue('neet-ug-2026-photograph')
  await page.goBack()
  await expect(choice(page, 'Document')).toHaveValue('neet-ug-2026-signature')
  // Earlier addresses: a document's own page, a previous IBPS notice, and a
  // renamed tool.
  await ready(page, '/presets/ibps-po-xvi-signature/')
  await expect(page).toHaveURL(/\/exams\/ibps-po\/#signature$/)
  await expect(choice(page, 'Document')).toHaveValue('ibps-po-xvi-signature')
  await ready(page, '/presets/ibps-csa-xv-photograph/')
  await expect(page).toHaveURL(/\/exams\/ibps-clerk\/$/)
  await expect(choice(page, 'Document')).toHaveValue('ibps-csa-xvi-photograph')
  await ready(page, '/tools/signature-stacker/')
  await expect(page).toHaveURL(/\/tools\/triple-signature-maker\/$/)
})
test('a KB size page sets the tool to that size and links to the forms that ask for it', async ({
  page,
}) => {
  const size = getSizePage('resize-photo-to-20kb')
  await ready(page, size.path)
  await expect(page).toHaveTitle(size.title)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(size.h1)
  await expect(field(page, 'Minimum (KB)')).toHaveValue('19')
  await expect(field(page, 'Maximum (KB)')).toHaveValue('20')
  await expect(field(page, 'Width (px)')).toHaveValue('420')
  await expect(page.getByLabel('Image fit')).toHaveValue('inside')
  await button(page, 'Try a sample').click()
  const photo = await exportFile(page)
  // Just under 20 KB whether a portal counts 1,000 or 1,024 bytes per KB.
  expect(photo.length).toBeGreaterThanOrEqual(19592)
  expect(photo.length).toBeLessThanOrEqual(19864)
  // The photo keeps its shape within 420 × 420 px.
  const { width, height } = jpegSize(photo)
  expect(Math.max(width, height)).toBe(420)
  expect(Math.min(width, height)).toBeLessThan(420)
  await expect(page.locator('.faq-item')).toHaveCount(size.faq.length)
  // A form that asks for the size opens its page, and back returns here.
  await page.getByRole('link', { name: /^PAN Card/ }).click()
  await expect(page).toHaveURL(/\/exams\/pan-card\/$/)
  const pan = getExamPage(getForm('pan-card'))
  await expect(page).toHaveTitle(pan.title)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(pan.h1)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(size.h1)
  await expect(page.getByLabel('Image fit')).toHaveValue('inside')
  // The hubs list every size and form.
  await page.getByRole('link', { name: 'KB sizes', exact: false }).first().click()
  await expect(page).toHaveURL(/\/kb\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(hubs.kb.h1)
  await expect(page.locator('.size-group li')).toHaveCount(sizePages.length)
  await ready(page, '/')
  await expect(page.locator('.shortcuts .chip')).toHaveCount(
    8 + examPages.length,
  )
  await ready(page, '/tools/')
  await expect(page).toHaveTitle(hubs.library.title)
  await expect(page.locator('.tool-card')).toHaveCount(tools.length)
})
test('pages carry the site name, canonical address and link preview, and unknown addresses get a 404 page', async ({
  page,
}) => {
  await ready(page, '/')
  await expect(page).toHaveTitle(
    'Resize photos and signatures to exact KB · PhotoSizeKB',
  )
  await expect(page.locator('.brand')).toHaveText('PhotoSizeKB')
  // The support button is a plain link and loads nothing from that site.
  const coffee = page.getByRole('link', { name: /Buy me a coffee/ })
  await expect(coffee).toHaveAttribute('href', 'https://buymeacoffee.com/photosizekb')
  await expect(coffee).toHaveAttribute('target', '_blank')
  await expect(coffee).toHaveAttribute('rel', 'noreferrer')
  const head = (selector, name = 'content') =>
    page.locator('head ' + selector).getAttribute(name)
  expect(await head('link[rel=canonical]', 'href')).toBe('https://photosizekb.com/')
  expect(await head('meta[property="og:image"]')).toBe(
    'https://photosizekb.com/og-image.png',
  )
  await ready(page, '/exams/gate/#signature')
  expect(await head('link[rel=canonical]', 'href')).toBe(
    'https://photosizekb.com/exams/gate/',
  )
  expect(await head('meta[property="og:url"]')).toBe(
    'https://photosizekb.com/exams/gate/',
  )
  const data = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((items) => items.map((item) => JSON.parse(item.textContent)))
  expect(data.map((item) => item['@type'])).toEqual([
    'WebApplication',
    'BreadcrumbList',
    'FAQPage',
  ])
  // The questions in the data are the ones on the page.
  for (const { name } of data[2].mainEntity)
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  expect((await page.request.get('/og-image.png')).status()).toBe(200)
  const text = async (path) => (await page.request.get(path)).text()
  expect(await text('/robots.txt')).toContain(
    'Sitemap: https://photosizekb.com/sitemap-index.xml',
  )
  expect(await text('/sitemap-index.xml')).toContain(
    '<loc>https://photosizekb.com/sitemap-exams.xml</loc>',
  )
  // Every address in the sitemaps opens a page.
  for (const name of ['core', 'kb', 'exams']) {
    const xml = await text('/sitemap-' + name + '.xml')
    for (const [, url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const response = await page.request.get(new URL(url).pathname)
      expect(response.status(), url).toBe(200)
      expect(await response.text(), url).not.toContain('http-equiv="refresh"')
    }
  }
  const missing = await page.goto('/no-such-page/')
  expect(missing.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Page not found.',
  )
  await page.getByRole('link', { name: 'Find your form' }).click()
  await expect(page).toHaveURL(/\/exams\/$/)
})
test('choosing a form fills in every upload’s size, across tools and visits', async ({
  page,
}) => {
  await ready(page, '/')
  await page.getByLabel('Applying for').selectOption('ibps-po-xvi')
  const docs = page.locator('.form-docs li')
  await expect(docs).toHaveCount(getForm('ibps-po-xvi').documents.length)
  await expect(docs.first()).toContainText(
    'Photograph' + 'JPEG · 20–50 KB · 200 × 230 px preferred',
  )
  await button(page, 'Prepare Photograph').click()
  await expect(page).toHaveURL(/\/exams\/ibps-po\/$/)
  await expect(field(page, 'Width (px)')).toHaveValue('200')
  await expect(field(page, 'Height (px)')).toHaveValue('230')
  await button(page, 'Try a sample').click()
  const photo = await exportFile(page)
  expect(jpegSize(photo)).toEqual({ width: 200, height: 230 })
  // Within 20–50 KB whether a portal counts 1,000 or 1,024 bytes per KB.
  expect(photo.length).toBeGreaterThanOrEqual(20 * 1024)
  expect(photo.length).toBeLessThanOrEqual(50 * 1000)
  // A new document keeps the form, and a new form keeps the document.
  await choice(page, 'Document').selectOption('ibps-po-xvi-signature')
  await expect(field(page, 'Width (px)')).toHaveValue('140')
  await expect(page).toHaveURL(/\/exams\/ibps-po\/#signature$/)
  // A JPEG this small is padded to 10 KB plus a margin, so it passes whether
  // a portal counts 1,000 or 1,024 bytes per KB.
  expect((await exportFile(page)).length).toBe(10440)
  await choice(page, 'Form').selectOption('pan-card')
  await expect(choice(page, 'Document')).toHaveValue('pan-card-signature')
  await expect(page.locator('.source')).toContainText('Up to 10 KB · 45 × 20 mm')
  // Another form's document moves to that form's page.
  await expect(page).toHaveURL(/\/exams\/pan-card\/#signature$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    getExamPage(getForm('pan-card')).h1,
  )
  // A custom setting stays on the page.
  await field(page, 'Maximum (KB)').fill('12')
  await expect(choice(page, 'Form')).toHaveValue('')
  await expect(page).toHaveURL(/\/exams\/pan-card\/#signature$/)
  await expect(page.locator('.doc-tabs [aria-current]')).toHaveCount(0)
  // Other tools open with the remembered form's matching document.
  await ready(page, '/tools/passport-photo/')
  await expect(page).toHaveURL(/\/tools\/passport-photo\/$/)
  await expect(choice(page, 'Form')).toHaveValue('')
  await ready(page, '/')
  await expect(page.getByLabel('Applying for')).toHaveValue('pan-card')
  await page.getByLabel('Applying for').selectOption('jee-main-2026')
  await ready(page, '/tools/compress-pdf/')
  await expect(page).toHaveURL(
    /\/tools\/compress-pdf\/\?preset=jee-main-2026-class-10-certificate$/,
  )
  await page.reload()
  await expect(choice(page, 'Document')).toHaveValue(
    'jee-main-2026-class-10-certificate',
  )
  await choice(page, 'Form').selectOption('')
  await ready(page, '/')
  await expect(page.getByLabel('Applying for')).toHaveValue('')
  await expect(page.locator('.form-docs')).toHaveCount(0)
})
test('a PDF under the form’s minimum is padded, and the stamp can keep the photo size', async ({
  page,
}) => {
  const doc = await PDFDocument.create()
  doc.addPage().drawText('Marks statement')
  const original = Buffer.from(await doc.save())
  await ready(page, '/exams/jee-main/#class-10-certificate')
  await page.locator('input[type=file]').setInputFiles({
    name: 'marks.pdf',
    mimeType: 'application/pdf',
    buffer: original,
  })
  await expect(page.locator('.file-row')).toContainText('marks.pdf')
  const padded = await exportFile(page)
  // 50 KB at 1,024 bytes plus a margin, so both readings of 50 KB pass.
  expect(padded.length).toBe(54200)
  expect(padded.subarray(0, original.length)).toEqual(original)
  expect((await PDFDocument.load(padded)).getPageCount()).toBe(1)
  await expect(page.locator('.output-panel')).toContainText('padding')
  await sample(page, 'name-date-photo-maker')
  await expect(page.getByText('Prints 15-01-2026.')).toBeVisible()
  const below = jpegSize(await exportFile(page))
  await page.getByLabel('Strip position').selectOption('over')
  await page.getByLabel('Date format').selectOption('DD MMM YYYY')
  await expect(page.getByText('Prints 15 Jan 2026.')).toBeVisible()
  const over = jpegSize(await exportFile(page))
  expect(over.width).toBe(below.width)
  expect(over.height).toBeLessThan(below.height)
})
test('browser-only processing works offline, including exact KB, PDF, password and ZIP', async ({
  page,
  context,
  baseURL,
}) => {
  const unexpected = []
  const site = new URL(baseURL).hostname
  context.on('request', (r) => {
    const u = new URL(r.url())
    if (
      r.method() !== 'GET' ||
      (u.protocol.startsWith('http') && u.hostname !== site)
    )
      unexpected.push(r.url())
  })
  await ready(page, '/')
  await expect(page.locator('.tool-card')).toHaveCount(tools.length)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  // Files only some documents need are cached when first used.
  const core = await cachedPaths(page)
  expect(core).toContain('/')
  expect(
    core.filter((u) =>
      /heic\.worker|\/cmaps\/|^\/(presets|exams)\/.|^\/(resize|compress)-/.test(
        u,
      ),
    ),
  ).toEqual([])
  await context.setOffline(true)
  // Form and size pages that were never opened render from the app shell.
  await ready(page, '/exams/gate/#signature')
  await expect(choice(page, 'Document')).toHaveValue('gate-2027-signature')
  const gate = getExamPage(getForm('gate-2027'))
  await expect(page).toHaveTitle(gate.title)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(gate.h1)
  await choice(page, 'Form').selectOption('')
  await ready(page, '/resize-photo-to-50kb/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    getSizePage('resize-photo-to-50kb').h1,
  )
  await expect(field(page, 'Maximum (KB)')).toHaveValue('50')
  const offline = await cachedPaths(page)
  expect(offline).not.toContain('/exams/gate/')
  expect(offline).not.toContain('/resize-photo-to-50kb/')
  await sample(page, 'photo-resizer')
  await page.getByLabel('Minimum (KB)').fill('50')
  const jpeg = await exportFile(page)
  expect(jpeg.length).toBe(51200)
  expect(jpeg.subarray(6, 10).toString()).toBe('JFIF')
  await button(page, 'Add to pack').click()
  await button(page, 'Open ZIP tool').click()
  const zip = unzipSync(await exportFile(page))
  expect(Buffer.from(Object.values(zip)[0])).toEqual(jpeg)
  await sample(page, 'merge-pdf')
  await button(page, 'Move page 2 earlier').click()
  await button(page, 'Rotate page 1').click()
  const merged = await PDFDocument.load(await exportFile(page))
  expect(merged.getPageCount()).toBe(2)
  expect(merged.getPage(0).getRotation().angle).toBe(90)
  await sample(page, 'compress-pdf')
  await button(page, '200 KB').click()
  const small = await exportFile(page)
  expect(small.length).toBeLessThanOrEqual(204800)
  expect((await PDFDocument.load(small)).getPageCount()).toBe(1)
  await sample(page, 'pdf-password')
  await page.getByLabel('New password').fill('sample-test')
  await page.getByLabel('Confirm password').fill('sample-test')
  const protectedPdf = await exportFile(page)
  expect(protectedPdf.toString('latin1')).toContain('/Encrypt ')
  await page.locator('input[type=file]').setInputFiles({
    name: 'locked.pdf',
    mimeType: 'application/pdf',
    buffer: protectedPdf,
  })
  await expect(page.locator('.file-row')).toContainText('locked.pdf')
  await page.getByLabel('Operation').selectOption('unlock')
  await page.getByLabel('Current password', { exact: true }).fill('incorrect')
  await button(page, 'Unlock PDF').click()
  await expect(page.getByRole('alert')).toContainText(
    'Check the current password',
  )
  await expect(page.locator('a[download]')).toHaveCount(0)
  await page.getByLabel('Current password', { exact: true }).fill('sample-test')
  expect((await PDFDocument.load(await exportFile(page))).getPageCount()).toBe(
    1,
  )
  expect(unexpected).toEqual([])
})
test('phone layout supports the catalog, keyboard navigation, file transfer and automatic validation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'connection', {
      value: { saveData: true },
    }),
  )
  await ready(page, '/')
  await expect(page.getByRole('link', { name: /Buy me a coffee/ })).toBeVisible()
  // With Data Saver on, the studio skips the offline download.
  await page.waitForLoadState('load')
  await page.waitForTimeout(500)
  expect(
    await page.evaluate(
      async () => (await navigator.serviceWorker.getRegistrations()).length,
    ),
  ).toBe(0)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360)
  await page.keyboard.press('Control+k')
  await page.keyboard.type('ibps csa xv')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/exams\/ibps-clerk\/$/)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360)
  await button(page, 'Try a sample').click()
  await exportFile(page)
  await button(page, 'Check this file').click()
  await expect(page.locator('.output-panel')).toContainText(
    'File checks passed',
  )
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360)
})
test('resume analysis reads text, then redaction creates a new flattened page', async ({
  page,
}) => {
  await sample(page, 'ats-checker')
  await button(page, 'Compare resume').click()
  await expect(page.locator('.report')).toContainText('javascript')
  await sample(page, 'redactor')
  const frame = page.locator('.mask-frame')
  await frame.locator('img').evaluate((img) => img.decode())
  await frame.scrollIntoViewIfNeeded()
  const box = await frame.boundingBox()
  await page.mouse.move(box.x + 4, box.y + 5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.3)
  await page.mouse.up()
  const clean = await PDFDocument.load(await exportFile(page))
  expect(clean.getAuthor()).toBeUndefined()
  const resources = clean.getPage(0).node.Resources()
  expect(resources.toString()).toContain('/Image')
  expect(resources.toString()).not.toContain('Helvetica')
})

test('workspace recognizes pasted files by content and preserves names and favorites', async ({
  page,
}) => {
  await ready(page, '/')
  await button(page, 'Save Photo resizer to favorites').click()
  await page.reload()
  await expect(
    button(page, 'Remove Photo resizer from favorites'),
  ).toBeVisible()
  for (const event of ['paste', 'drop']) {
    await ready(page, '/')
    await page.evaluate((event) => {
      const data = new DataTransfer()
      const file = new File(
        [new Uint8Array([255, 216, 255, 224])],
        'mislabeled.pdf',
        { type: 'application/pdf' },
      )
      data.items.add(file)
      const init = { bubbles: true, cancelable: true }
      const input =
        event === 'paste'
          ? new ClipboardEvent('paste', { ...init, clipboardData: data })
          : new DragEvent('drop', { ...init, dataTransfer: data })
      document.querySelector('.intake').dispatchEvent(input)
    }, event)
    await expect(page.getByRole('dialog')).toContainText(
      'differs from its contents',
    )
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Photo resizer' })
      .click()
    await expect(page.locator('.file-row')).toContainText('mislabeled.pdf')
  }
})

test('image tools, bundling and metadata deliver usable outputs', async ({
  page,
}) => {
  for (const slug of [
    'signature-cleaner',
    'triple-signature-maker',
    'passport-photo',
    'declaration',
    'jpeg-converter',
    'name-date-photo-maker',
  ]) {
    await sample(page, slug)
    const bytes = await exportFile(page)
    expect(bytes.length).toBeGreaterThan(1000)
    expect(bytes[0]).toBe(slug === 'signature-cleaner' ? 137 : 255)
    const preview = page.getByAltText('Processed result')
    await preview.evaluate((img) => img.decode())
    expect(await preview.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)
  }
  await sample(page, 'images-to-pdf')
  const pdf = await PDFDocument.load(await exportFile(page))
  expect(pdf.getPageCount()).toBe(1)
  // The landscape sample gets a landscape A4 page.
  expect(pdf.getPage(0).getSize()).toEqual({ width: 841.89, height: 595.28 })
  await sample(page, 'metadata')
  await button(page, 'Inspect PDF').click()
  await expect(page.locator('.report')).toContainText('Avery Shah')
})

test('resume tools read XMP metadata written by word processors', async ({
  page,
}) => {
  const doc = await PDFDocument.create()
  doc.addPage().drawText('Skills: JavaScript and accessibility')
  const xmp =
    '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
    '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">' +
    '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">Resume from XMP</rdf:li></rdf:Alt></dc:title>' +
    '</rdf:Description></rdf:RDF></x:xmpmeta>'
  const stream = doc.context.stream(xmp, { Type: 'Metadata', Subtype: 'XML' })
  doc.catalog.set(PDFName.of('Metadata'), doc.context.register(stream))
  const file = {
    name: 'resume.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await doc.save()),
  }
  await ready(page, '/tools/metadata/')
  await page.locator('input[type=file]').setInputFiles(file)
  await button(page, 'Inspect PDF').click()
  await expect(page.locator('.report')).toContainText('Resume from XMP')
  await ready(page, '/tools/ats-checker/')
  await page.locator('input[type=file]').setInputFiles(file)
  await button(page, 'Use sample job description').click()
  await button(page, 'Compare resume').click()
  await expect(page.locator('.report')).toContainText('accessibility')
})

test('a PDF with editing restrictions can be unlocked without a password, then merged', async ({
  page,
}) => {
  const doc = await PDFDocument.create()
  doc.addPage()
  doc.addPage()
  const file = {
    name: 'marksheet.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await restrictPdf(await doc.save())),
  }
  await ready(page, '/tools/merge-pdf/')
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.locator('.page-tile')).toHaveCount(2)
  await page.locator('.process-button').click()
  await expect(page.getByRole('alert')).toContainText(
    'Leave the password empty',
  )
  await ready(page, '/tools/pdf-password/')
  await page.locator('input[type=file]').setInputFiles(file)
  await page.getByLabel('Operation').selectOption('unlock')
  const unlocked = await exportFile(page)
  expect(unlocked.toString('latin1')).not.toContain('/Encrypt')
  await button(page, 'Use in another tool').click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Merge & split PDFs' })
    .click()
  await expect(page.locator('.page-tile')).toHaveCount(2)
  const merged = await PDFDocument.load(await exportFile(page))
  expect(merged.getPageCount()).toBe(2)
})

test('signature crops ignore distant specks and the validator flags EXIF rotation', async ({
  page,
}) => {
  await ready(page, '/tools/signature-cleaner/')
  const photo = await page.evaluate(async () => {
    const surface = document.createElement('canvas')
    surface.width = 1200
    surface.height = 600
    const ctx = surface.getContext('2d')
    ctx.fillStyle = '#f4f1e8'
    ctx.fillRect(0, 0, 1200, 600)
    ctx.strokeStyle = '#1d2140'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(200, 360)
    ctx.bezierCurveTo(300, 150, 420, 150, 480, 340)
    ctx.bezierCurveTo(540, 480, 700, 420, 800, 260)
    ctx.stroke()
    ctx.fillStyle = '#222'
    ctx.beginPath()
    ctx.arc(1150, 40, 4, 0, Math.PI * 2)
    ctx.fill()
    const blob = await new Promise((done) =>
      surface.toBlob(done, 'image/jpeg', 0.92),
    )
    return [...new Uint8Array(await blob.arrayBuffer())]
  })
  await page.locator('input[type=file]').setInputFiles({
    name: 'signature.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(photo),
  })
  await exportFile(page)
  const size = await page
    .getByAltText('Processed result')
    .evaluate(async (img) => {
      await img.decode()
      return [img.naturalWidth, img.naturalHeight]
    })
  // Strokes span about 640 × 260 px. Keeping the speck made it 1006 px wide.
  expect(size[0]).toBeLessThan(700)
  expect(size[1]).toBeLessThan(300)

  const portrait = await readFile(
    new URL('../../public/art/portrait.jpg', import.meta.url),
  )
  await ready(page, '/tools/validator/?preset=upsc-photograph')
  await page.locator('input[type=file]').setInputFiles({
    name: 'photo.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(withOrientation(portrait, 6)),
  })
  const report = page.locator('.output-panel')
  await expect(report).toContainText('Stored as 1000 × 1250 px')
  await expect(report).toContainText('Review recommended')
})
