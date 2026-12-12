import { PDFDocument, degrees } from 'pdf-lib'
import { zipSync } from 'fflate'
import { isSigned, openPdf } from './pdf-open.js'

export async function organize(files, order, separate, signal) {
  if (!order.length) throw new Error('Keep at least one page.')
  const sources = new Map()
  let signed = false
  for (const index of new Set(order.map((item) => item.file))) {
    signal.throwIfAborted()
    signed ||= isSigned(new Uint8Array(await files[index].arrayBuffer()))
    sources.set(index, await openPdf(files[index]))
  }
  const note = signed
    ? 'Digital signatures in the source PDFs do not carry over to this copy. Upload a signed original separately if the portal verifies it.'
    : undefined
  const result = await PDFDocument.create()
  const archive = {}
  // Copy a source in one pass to reuse embedded fonts and images across its pages.
  const copied = new Map()
  if (!separate) {
    for (const [index, doc] of sources) {
      signal.throwIfAborted()
      const indices = order
        .filter((item) => item.file === index)
        .map((item) => item.page - 1)
      const pages = await result.copyPages(doc, indices)
      copied.set(index, new Map(indices.map((n, i) => [n, pages[i]])))
    }
  }
  for (const [index, item] of order.entries()) {
    signal.throwIfAborted()
    const target = separate ? await PDFDocument.create() : result
    const page = separate
      ? (await target.copyPages(sources.get(item.file), [item.page - 1]))[0]
      : copied.get(item.file).get(item.page - 1)
    if (item.turn)
      page.setRotation(degrees((page.getRotation().angle + item.turn) % 360))
    target.addPage(page)
    if (separate)
      archive['page-' + String(index + 1).padStart(3, '0') + '.pdf'] =
        await target.save()
  }
  if (separate)
    return {
      blob: new Blob([zipSync(archive, { level: 0 })], {
        type: 'application/zip',
      }),
      count: order.length,
      name: 'split-pages.zip',
      note,
    }
  return {
    blob: new Blob([await result.save()], { type: 'application/pdf' }),
    pages: order.length,
    note,
  }
}
