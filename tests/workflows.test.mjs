import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { PDFDocument } from 'pdf-lib'
import { getTool, accepts, tools } from '../src/registry.js'
import { presets, requirements, presetSettings } from '../src/presets.js'
import { makeArchive } from '../src/engine/archive.js'
import { resumeReport, validate } from '../src/engine/inspect.js'
import { identify } from '../src/engine/files.js'
import { organize } from '../src/engine/pages.js'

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
    '_Photo_1kb.jpg',
    '_Photo_2_1kb.jpg',
    'proof_1kb.pdf',
  ])
  assert.equal(new TextDecoder().decode(entries['_Photo_2_1kb.jpg']), 'def')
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
