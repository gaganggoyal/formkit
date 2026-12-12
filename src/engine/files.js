export async function identify(file) {
  const bytes = new Uint8Array(await file.slice(0, 64).arrayBuffer())
  const text = String.fromCharCode(...bytes)
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
    return 'image/jpeg'
  if (text.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png'
  if (text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP')
    return 'image/webp'
  if (
    text.slice(4, 8) === 'ftyp' &&
    /^(heic|heix|hevc|hevx|mif1|msf1)/.test(text.slice(8)) &&
    !text.includes('avif')
  )
    return 'image/heic'
  if (text.startsWith('%PDF-')) return 'application/pdf'
  throw new Error(
    file.name + ' is unsupported. Choose a JPG, PNG, WebP, HEIC, or PDF file.',
  )
}

export function canvas(width, height) {
  if (typeof document === 'undefined') return new OffscreenCanvas(width, height)
  const surface = document.createElement('canvas')
  surface.width = width
  surface.height = height
  return surface
}

export async function decodeImage(file) {
  if (typeof document === 'undefined') {
    const image = await createImageBitmap(file)
    if (image.width * image.height > 40_000_000) {
      image.close()
      throw new Error('Choose an image under 40 megapixels.')
    }
    return image
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (image.naturalWidth * image.naturalHeight > 40_000_000)
      throw new Error('Choose an image under 40 megapixels.')
    return image
  } catch (error) {
    throw new Error(
      error.message.includes('megapixels')
        ? error.message
        : 'This image could not be read. Try another file.',
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function encode(surface, type, quality) {
  if (surface.convertToBlob) return surface.convertToBlob({ type, quality })
  return new Promise((resolve, reject) =>
    surface.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error('Image encoding failed. Try a smaller image.')),
      type,
      quality,
    ),
  )
}

// contain: the whole image on a white box of the given size. cover: fills the
// box, cropped from the center. inside: keeps the image's shape and scales it
// down to fit within the box, never up.
export function drawImage(source, width, height, fit = 'contain') {
  const w = source.naturalWidth || source.width
  const h = source.naturalHeight || source.height
  let ratio =
    fit === 'cover'
      ? Math.max(width / w, height / h)
      : Math.min(width / w, height / h)
  if (fit === 'inside') {
    ratio = Math.min(ratio, 1)
    width = Math.max(1, Math.round(w * ratio))
    height = Math.max(1, Math.round(h * ratio))
  }
  const result = canvas(width, height)
  const context = result.getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(
    source,
    (width - w * ratio) / 2,
    (height - h * ratio) / 2,
    w * ratio,
    h * ratio,
  )
  return result
}

export function extensionMatches(file) {
  const extensions = {
    'application/pdf': ['pdf'],
    'image/jpeg': ['jpg', 'jpeg'],
    'image/png': ['png'],
    'image/webp': ['webp'],
    'image/heic': ['heic', 'heif'],
  }
  return extensions[file.type]?.includes(
    file.name.split('.').pop().toLowerCase(),
  )
}
