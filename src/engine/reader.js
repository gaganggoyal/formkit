import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { canvas, encode } from './files.js'
import { resumeReport } from './inspect.js'
import { paintMasks } from './geometry.js'

GlobalWorkerOptions.workerSrc = workerUrl
export async function withPdf(file, signal, run) {
  const base = location.origin + '/pdf-resources/'
  const task = getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    cMapUrl: base + 'cmaps/',
    cMapPacked: true,
    standardFontDataUrl: base + 'standard_fonts/',
    wasmUrl: base + 'wasm/',
    useWorkerFetch: true,
  })
  const abort = () => task.destroy()
  signal?.addEventListener('abort', abort, { once: true })
  try {
    signal?.throwIfAborted()
    const doc = await task.promise
    return await run(doc)
  } catch (error) {
    if (error.name === 'PasswordException')
      throw new Error(
        'This PDF is protected. Use PDF password to unlock a copy with the current password.',
      )
    if (error.name === 'InvalidPDFException')
      throw new Error('This PDF is damaged or unreadable. Choose another copy.')
    throw error
  } finally {
    signal?.removeEventListener('abort', abort)
    await task.destroy()
  }
}
async function render(doc, n, maxEdge, signal) {
  signal?.throwIfAborted()
  const page = await doc.getPage(n)
  const size = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({
    scale: maxEdge / Math.max(size.width, size.height),
  })
  const surface = canvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
  try {
    await page.render({ canvas: surface, viewport, background: 'white' })
      .promise
    return { surface, width: size.width, height: size.height }
  } finally {
    page.cleanup()
  }
}
export async function previews(files, signal, append) {
  for (const [index, file] of files.entries()) {
    await withPdf(file, signal, async (doc) => {
      for (let n = 1; n <= doc.numPages; n++) {
        const { surface } = await render(doc, n, 240, signal)
        append({
          file: index,
          page: n,
          src: surface.toDataURL('image/jpeg', 0.78),
        })
        surface.width = 0
      }
    })
  }
}
export const pagePreview = (file, page, signal) =>
  withPdf(file, signal, async (doc) => {
    const { surface } = await render(doc, page, 1500, signal)
    return { src: surface.toDataURL('image/png'), count: doc.numPages }
  })
export const inspectPdf = (file, job, signal) =>
  withPdf(file, signal, async (doc) => {
    const lines = []
    for (let n = 1; n <= doc.numPages; n++) {
      signal?.throwIfAborted()
      const page = await doc.getPage(n)
      const text = await page.getTextContent()
      lines.push(
        text.items
          .map((item) => item.str + (item.hasEOL ? '\n' : ' '))
          .join(''),
      )
      page.cleanup()
    }
    const { info, metadata } = await doc.getMetadata()
    const fields = { ...info, ...(info.Custom || {}) }
    // pdf.js exposes XMP metadata as an iterable of [name, value] pairs.
    for (const [name, value] of metadata ?? [])
      fields[name] = Array.isArray(value) ? value.join(', ') : value
    return resumeReport(lines.join('\n\n'), fields, doc.numPages, job)
  })
async function raster(
  doc,
  edge,
  quality,
  masks,
  signal,
  progress,
  limit = Infinity,
) {
  const { PDFDocument } = await import('pdf-lib')
  const output = await PDFDocument.create()
  let bytes = 0
  for (let n = 1; n <= doc.numPages; n++) {
    progress('Rendering page ' + n + ' of ' + doc.numPages)
    const { surface, width, height } = await render(doc, n, edge, signal)
    if (masks) paintMasks(surface, masks, n)
    const jpeg = await encode(surface, 'image/jpeg', quality)
    surface.width = 0
    bytes += jpeg.size
    if (bytes > limit) return null
    const img = await output.embedJpg(await jpeg.arrayBuffer())
    output
      .addPage([width, height])
      .drawImage(img, { x: 0, y: 0, width, height })
  }
  const blob = new Blob([await output.save()], { type: 'application/pdf' })
  return blob.size <= limit ? blob : null
}
export function processPdf(file, slug, s, signal, progress) {
  return withPdf(file, signal, async (doc) => {
    const pages = doc.numPages
    if (slug === 'redactor') {
      const blob = await raster(doc, 2200, 0.96, s.masks, signal, progress)
      return { pages, blob }
    }
    // Aim for a size that passes whether a portal counts 1,000 or 1,024
    // bytes per KB. A file that fits the 1,024-byte reading is kept as is.
    const { sizeWindow } = await import('./jpeg.mjs')
    const { openPdf, padPdf, isSigned } = await import('./pdf-open.js')
    const { min, max } = sizeWindow(+s.minKB, +s.maxKB)
    const floor = +s.minKB * 1024,
      ceiling = +s.maxKB * 1024
    const signed = isSigned(new Uint8Array(await file.arrayBuffer()))
    const kept = signed ? ' Its digital signature is unchanged.' : ''
    const extended = signed
      ? ' The digital signature still covers the original content. Some signature checkers list the padding as a later change.'
      : ''
    const lost = signed
      ? ' This copy no longer carries the original digital signature. Upload the original if the portal verifies signatures.'
      : ''
    const padded = async (source, note) => {
      const blob = await padPdf(source, min)
      if (blob.size > Math.max(max, ceiling))
        throw new Error(
          'This size range is too narrow for padding. Widen the KB range.',
        )
      return { blob, pages, note }
    }
    // Lossless results that only fit the 1,024-byte reading are kept rather
    // than turning the pages into images.
    const over = (size) =>
      size > max
        ? ' It is over ' +
          s.maxKB +
          ' KB for portals that count 1,000 bytes per KB. Lower the maximum KB to compress it further.'
        : ''
    if (file.size >= floor && file.size <= ceiling)
      return {
        blob: file,
        pages,
        note:
          'The original file already fits. It was kept intact.' +
          over(file.size) +
          kept,
      }
    if (file.size < floor)
      return padded(
        file,
        'Invisible padding after the original bytes brings the file up to the minimum. The pages are unchanged.' +
          extended,
      )
    const clean = await openPdf(file, { updateMetadata: false })
    const compact = new Blob([await clean.save({ useObjectStreams: true })], {
      type: 'application/pdf',
    })
    if (compact.size <= ceiling && compact.size >= min)
      return {
        blob: compact,
        pages,
        note:
          'The PDF fits with the original page content.' +
          over(compact.size) +
          lost,
      }
    if (compact.size < min)
      return padded(
        compact,
        'The PDF fits with the original page content. Invisible padding brings it up to the minimum.' +
          lost,
      )
    if (!s.flatten)
      throw new Error(
        'To meet this limit, allow image-only pages or increase the maximum size.',
      )
    for (const [edge, quality] of [
      [2200, 0.9],
      [1900, 0.82],
      [1600, 0.75],
      [1400, 0.66],
      [1250, 0.56],
      [1100, 0.46],
      [950, 0.38],
      [800, 0.3],
      [680, 0.24],
    ]) {
      const blob = await raster(doc, edge, quality, null, signal, progress, max)
      if (!blob) continue
      const note =
        'Image-only PDF. Check small text and seals before submitting.' + lost
      return blob.size < min ? padded(blob, note) : { blob, pages, note }
    }
    throw new Error(
      'This target would make the pages too small to read. Split the document or increase the KB limit.',
    )
  })
}
