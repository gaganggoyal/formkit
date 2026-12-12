import { heicTo } from 'heic-to/csp'
self.onmessage = async ({ data: file }) => {
  try {
    const bitmap = await heicTo({ blob: file, type: 'bitmap' })
    if (bitmap.width * bitmap.height > 40000000) throw new Error()
    const surface = new OffscreenCanvas(bitmap.width, bitmap.height)
    surface.getContext('2d').drawImage(bitmap, 0, 0)
    bitmap.close()
    self.postMessage({
      blob: await surface.convertToBlob({ type: 'image/png' }),
    })
  } catch {
    self.postMessage({
      error:
        'Unable to decode this HEIC. Use a single still image under 40 megapixels.',
    })
  }
}
