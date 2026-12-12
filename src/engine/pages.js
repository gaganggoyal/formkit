import { PDFDocument, degrees } from 'pdf-lib'
import { zipSync } from 'fflate'

export async function organize(files, order, separate, signal) {
  if (!order.length) throw new Error('Keep at least one page.')
  const sources = new Map()
  for (const index of new Set(order.map((item) => item.file))) {
    signal.throwIfAborted()
    sources.set(index, await PDFDocument.load(await files[index].arrayBuffer()))
  }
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
    }
  return {
    blob: new Blob([await result.save()], { type: 'application/pdf' }),
    pages: order.length,
  }
}
