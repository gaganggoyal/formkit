import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { PDFDocument } from 'pdf-lib'
import { getTool, accepts, tools } from '../src/registry.js'
import {
  forms,
  formCategories,
  getPreset,
  presets,
  presetSettings,
  renamed,
  requirements,
} from '../src/presets.js'
import { isSigned, padPdf } from '../src/engine/pdf-open.js'
import { makeArchive, packNames } from '../src/engine/archive.js'
import { resumeReport, validate } from '../src/engine/inspect.js'
import { identify } from '../src/engine/files.js'
import { organize } from '../src/engine/pages.js'
import { checkPdf, restrictPdf } from './fixtures.mjs'
import { brand } from '../src/brand.js'
import { GET as sitemap } from '../src/pages/sitemap.xml.js'
import { GET as robots } from '../src/pages/robots.txt.js'

test('each preset has a unique route, source and compatible editor', () => {
  assert.equal(new Set(tools.map((t) => t.slug)).size, 16)
  assert.equal(new Set(presets.map((p) => p.id)).size, presets.length)
  assert.ok(presets.length >= 30)
  for (const preset of presets) {
    assert.equal(new URL(preset.source).protocol, 'https:')
    assert.match(requirements(preset), /JPEG|PDF/)
    const editor = getTool(preset.tool)
    assert.ok(
      accepts(editor, [
        { type: preset.format === 'PDF' ? 'application/pdf' : 'image/jpeg' },
      ]),
      preset.id,
    )
    const { minKB, maxKB, width, height } = presetSettings(preset)
    assert.ok(maxKB >= minKB)
    if (preset.format === 'JPEG') assert.ok(width > 0 && height > 0)
  }
})
test('file identification handles HEIC and rejects AVIF mislabeled as HEIF', async () => {
  assert.equal(await identify(new Blob(['0000ftypheic'])), 'image/heic')
  await assert.rejects(
    identify(new Blob(['0000ftypmif10000avif'])),
    /unsupported/,
  )
})
test('mixed batches open the packager and preserve duplicate files with safe names', async () => {
  const files = [
    new File(['abc'], 'x.jpg', { type: 'image/jpeg' }),
    new File(['def'], 'X.png', { type: 'image/jpeg' }),
    new File(['pdf'], 'test.pdf', { type: 'application/pdf' }),
  ]
  assert.deepEqual(
    tools.filter((t) => accepts(t, files)).map((t) => t.slug),
    ['packager'],
  )
  const output = await makeArchive(files, ['../Photo', '../Photo', 'proof'])
  const entries = unzipSync(new Uint8Array(await output.blob.arrayBuffer()))
  assert.deepEqual(Object.keys(entries), [
    'Photo_1kb.jpg',
    'Photo_2_1kb.jpg',
    'proof_1kb.pdf',
  ])
  assert.equal(new TextDecoder().decode(entries['Photo_2_1kb.jpg']), 'def')
  assert.deepEqual(packNames(files, ['Photo (front)', '***', '']), [
    'Photo_front_1kb.jpg',
    'document_1kb.jpg',
    'test_1kb.pdf',
  ])
})
test('page order, rotation and removal survive PDF and split ZIP export', async () => {
  const doc = await PDFDocument.create()
  doc.addPage([100, 220])
  doc.addPage([120, 220])
  doc.addPage([140, 220])
  const files = [new Blob([await doc.save()])]
  const order = [
    { file: 0, page: 3, turn: 90 },
    { file: 0, page: 1 },
  ]
  const signal = new AbortController().signal
  const merged = await organize(files, order, false, signal)
  const result = await PDFDocument.load(await merged.blob.arrayBuffer())
  assert.deepEqual(
    result.getPages().map((p) => p.getWidth()),
    [140, 100],
  )
  assert.equal(result.getPage(0).getRotation().angle, 90)
  const split = await organize(files, order, true, signal)
  const entries = unzipSync(new Uint8Array(await split.blob.arrayBuffer()))
  assert.equal(Object.keys(entries).length, 2)
  assert.equal(
    (await PDFDocument.load(entries['page-001.pdf'])).getPageCount(),
    1,
  )
})
test('a PDF with editing restrictions explains how to unlock it', async () => {
  const doc = await PDFDocument.create()
  doc.addPage()
  const locked = new File([await restrictPdf(await doc.save())], 'marks.pdf')
  const nta = presets.find((p) => p.id === 'jee-main-2026-class-10-certificate')
  const { checks } = await validate(locked, nta)
  assert.deepEqual(checks.at(-1), {
    title: 'Readable PDF',
    value: 'Encrypted. PDF password can unlock a copy.',
    ok: false,
  })
  await assert.rejects(
    organize(
      [locked],
      [{ file: 0, page: 1 }],
      false,
      new AbortController().signal,
    ),
    /marks\.pdf has editing restrictions.*Leave the password empty/,
  )
})
test('validator checks the real document, inclusive lower bound and exclusive upper bound', async () => {
  const doc = await PDFDocument.create()
  doc.addPage()
  const bytes = await doc.save()
  const sized = (kb) =>
    new File([bytes, ' '.repeat(kb * 1024 - bytes.length)], 'document.pdf', {
      type: 'application/pdf',
    })
  const nta = presets.find((p) => p.id === 'jee-main-2026-class-10-certificate')
  const rrb = presets.find((p) => p.id === 'rrb-cen-08-2025-sc-st-certificate')
  assert.equal((await validate(sized(49), nta)).title, 'Changes needed')
  assert.equal((await validate(sized(50), nta)).title, 'File checks passed')
  assert.equal((await validate(sized(400), rrb)).title, 'Changes needed')
  assert.equal(
    (await validate(new File(['%PDF-1.4'], 'fake.pdf'), rrb)).title,
    'Changes needed',
  )
})
test('resume terms are distinct, preserve technology names, and flag broken text', () => {
  const result = resumeReport(
    'Skills JavaScript C++ SQL \uFFFD',
    {},
    1,
    'SQL sql C++ JavaScript Excel',
  )
  assert.deepEqual(result.matched, ['sql', 'c++', 'javascript'])
  assert.deepEqual(result.missing, ['excel'])
  assert.equal(result.checks[1].ok, false)
  const scan = resumeReport('', {}, 1, 'Python')
  assert.equal(scan.checks[0].ok, false)
})

test('forms group their uploads, and links to earlier notices open the current cycle', () => {
  assert.ok(forms.length >= 18)
  for (const form of forms) {
    assert.ok(formCategories.includes(form.category), form.key)
    assert.ok(form.documents.length > 0)
    for (const p of form.documents) assert.equal(p.form, form.key)
  }
  assert.equal(
    getPreset('ibps-csa-xv-photograph').id,
    'ibps-csa-xvi-photograph',
  )
  assert.equal(getPreset('ibps-rrb-xiv-signature').id, 'ibps-rrb-xv-signature')
  assert.ok(renamed.every(([from, to]) => getPreset(from) === getPreset(to)))
  assert.equal(
    requirements(getPreset('gate-2027-photograph')),
    'JPEG · 5–600 KB · 200 × 260 to 530 × 690 px',
  )
  assert.equal(
    requirements(getPreset('pan-card-signature')),
    'JPEG · Up to 10 KB · 45 × 20 mm',
  )
  // Print sizes come out within half a millimetre at the preset's DPI.
  for (const p of presets.filter((p) => p.print)) {
    const mm = (px) => (px * 25.4) / p.dpi
    assert.ok(Math.abs(mm(p.width) - p.print[0]) < 0.5, p.id)
    assert.ok(Math.abs(mm(p.height) - p.print[1]) < 0.5, p.id)
  }
})
test('small PDFs are padded after their original bytes to an exact size', async () => {
  for (const useObjectStreams of [false, true]) {
    const doc = await PDFDocument.create()
    doc.addPage().drawText('Certificate')
    doc.setTitle('Marks')
    const bytes = await doc.save({ useObjectStreams })
    const blob = await padPdf(new Blob([bytes]), 54200)
    const padded = new Uint8Array(await blob.arrayBuffer())
    assert.equal(padded.length, 54200)
    assert.deepEqual(padded.subarray(0, bytes.length), bytes)
    const copy = await PDFDocument.load(padded)
    assert.equal(copy.getPageCount(), 1)
    assert.equal(copy.getTitle(), 'Marks')
    const { code, output } = await checkPdf(padded)
    assert.equal(code, 0, output)
  }
  const locked = new Blob([await restrictPdf(await (await PDFDocument.create()).save())])
  await assert.rejects(padPdf(locked, 60000), /editing restrictions/)
})
test('signed PDFs are recognized by their signature byte range', async () => {
  const doc = await PDFDocument.create()
  doc.addPage()
  const plain = await doc.save()
  assert.equal(isSigned(plain), false)
  const signed = new TextEncoder().encode(
    '<< /Type /Sig /Filter /Adobe.PPKLite /ByteRange [0 840 960 240] >>',
  )
  assert.equal(isSigned(new Uint8Array([...plain, ...signed])), true)
})
test('sizes that fit only when 1 KB = 1,024 bytes are flagged for review', async () => {
  const doc = await PDFDocument.create()
  doc.addPage()
  const bytes = await doc.save()
  const sized = (n) =>
    new File([bytes, ' '.repeat(n - bytes.length)], 'document.pdf', {
      type: 'application/pdf',
    })
  const nta = getPreset('jee-main-2026-class-10-certificate')
  const review = await validate(sized(300500), nta)
  assert.equal(review.title, 'Review recommended')
  assert.match(
    review.checks[2].value,
    /over 300 KB if a portal counts 1,000 bytes per KB/,
  )
  assert.equal((await validate(sized(299000), nta)).title, 'File checks passed')
  assert.equal((await validate(sized(307201), nta)).title, 'Changes needed')
})

test('the sitemap lists each page once at the site address, without redirects', async () => {
  const site = new URL(brand.url)
  const xml = await sitemap({ site }).text()
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  assert.equal(new Set(urls).size, urls.length)
  assert.equal(urls.length, 3 + presets.length + tools.length)
  for (const url of urls) assert.match(url, /^https:\/\/photosizekb\.com\/(.+\/)?$/)
  assert.ok(urls.includes('https://photosizekb.com/presets/gate-2027-photograph/'))
  for (const [from] of renamed)
    assert.ok(!urls.some((url) => url.includes('/' + from + '/')), from)
  assert.match(
    await robots({ site }).text(),
    /^Sitemap: https:\/\/photosizekb\.com\/sitemap\.xml$/m,
  )
})
