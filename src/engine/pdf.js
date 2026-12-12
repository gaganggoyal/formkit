import { PDFDocument, PageSizes } from 'pdf-lib'
import { decodeImage, drawImage, encode } from './files.js'

export async function makePdf(files, settings, signal) {
  const output = await PDFDocument.create()
  for (const file of files) {
    signal.throwIfAborted()
    const image = await decodeImage(file)
    const surface = drawImage(image, image.naturalWidth, image.naturalHeight)
    const jpeg = await encode(surface, 'image/jpeg', 0.92)
    const embedded = await output.embedJpg(await jpeg.arrayBuffer())
    // A4 pages follow each image's orientation so landscape scans fill them.
    const size =
      settings.paper === 'A4'
        ? embedded.width > embedded.height
          ? [PageSizes.A4[1], PageSizes.A4[0]]
          : PageSizes.A4
        : [embedded.width * 0.75, embedded.height * 0.75]
    const page = output.addPage(size)
    const margin = settings.paper === 'A4' ? 24 : 0
    const scale = Math.min(
      (page.getWidth() - margin * 2) / embedded.width,
      (page.getHeight() - margin * 2) / embedded.height,
    )
    const width = embedded.width * scale,
      height = embedded.height * scale
    page.drawImage(embedded, {
      x: (page.getWidth() - width) / 2,
      y: (page.getHeight() - height) / 2,
      width,
      height,
    })
    surface.width = 0
  }
  if (!output.getPageCount())
    throw new Error('These documents have no pages to export.')
  return {
    blob: new Blob([await output.save()], { type: 'application/pdf' }),
    pages: output.getPageCount(),
  }
}
