import { canvas, decodeImage, drawImage, encode } from './files.js'
import { framedImage, paintMasks } from './geometry.js'
import { finalizeJpeg } from './jpeg.mjs'

export async function fitJpeg(surface, minKB, maxKB, dpi) {
  const min = minKB * 1024,
    max = maxKB * 1024
  let lo = 0.01,
    hi = 0.98,
    best
  for (let attempt = 0; attempt < 10; attempt++) {
    const quality = attempt === 0 ? hi : attempt === 1 ? lo : (lo + hi) / 2
    const blob = await encode(surface, 'image/jpeg', quality)
    let output
    if (blob.size <= max) {
      try {
        output = finalizeJpeg(
          new Uint8Array(await blob.arrayBuffer()),
          dpi,
          min,
          max,
        )
      } catch (error) {
        if (!(error instanceof RangeError)) throw error
      }
    }
    if (output) {
      best = output
      if (attempt === 0) break
      lo = quality
    } else {
      if (attempt === 1) break
      hi = quality
    }
  }
  if (!best)
    throw new Error(
      'This image cannot fit the requested file size at these dimensions. Increase the maximum KB or choose smaller dimensions.',
    )
  return new Blob([best], { type: 'image/jpeg' })
}

function cleanSignature(image, sensitivity, transparent) {
  const scale = Math.min(1, 1800 / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale)),
    height = Math.max(1, Math.round(image.height * scale))
  const surface = drawImage(image, width, height)
  const ctx = surface.getContext('2d', { willReadFrequently: true })
  const pixels = ctx.getImageData(0, 0, width, height)
  const data = pixels.data,
    stride = width + 1
  const summed = new Uint32Array(stride * (height + 1))
  for (let y = 0; y < height; y++) {
    let row = 0
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      row += Math.round(
        0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2],
      )
      summed[(y + 1) * stride + x + 1] = summed[y * stride + x + 1] + row
    }
  }
  const radius = Math.max(10, Math.round(Math.min(width, height) / 12))
  let left = width,
    right = -1,
    top = height,
    bottom = -1
  for (let y = 0; y < height; y++) {
    const a = Math.max(0, y - radius),
      b = Math.min(height, y + radius + 1)
    for (let x = 0; x < width; x++) {
      const l = Math.max(0, x - radius),
        r = Math.min(width, x + radius + 1)
      const avg =
        (summed[b * stride + r] -
          summed[a * stride + r] -
          summed[b * stride + l] +
          summed[a * stride + l]) /
        ((b - a) * (r - l))
      const i = (y * width + x) * 4
      const light = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114
      const ink = light < avg - (54 - sensitivity * 0.47) || light < 35
      if (ink) {
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
      data[i] = data[i + 1] = data[i + 2] = ink ? 18 : 255
      data[i + 3] = !ink && transparent ? 0 : 255
    }
  }
  if (right < left)
    throw new Error(
      'No ink was found. Increase sensitivity or use a clearer signature photo.',
    )
  ctx.putImageData(pixels, 0, 0)
  const pad = Math.max(4, Math.round((right - left + 1) * 0.025))
  const crop = canvas(right - left + 1 + pad * 2, bottom - top + 1 + pad * 2)
  const out = crop.getContext('2d')
  if (!transparent) {
    out.fillStyle = '#fff'
    out.fillRect(0, 0, crop.width, crop.height)
  }
  out.drawImage(
    surface,
    left,
    top,
    right - left + 1,
    bottom - top + 1,
    pad,
    pad,
    right - left + 1,
    bottom - top + 1,
  )
  return crop
}

export async function processImage(file, slug, settings) {
  if (slug === 'signature-stacker') {
    const surface = canvas(+settings.width, +settings.height)
    const ctx = surface.getContext('2d')
    const h = Math.floor(surface.height / 3)
    if (h < 1 || file.length !== 3)
      throw new Error('Use three images and at least three pixels of height.')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, surface.width, surface.height)
    for (const [i, source] of file.entries()) {
      const signature = await decodeImage(source)
      try {
        const cleaned = settings.clean
          ? cleanSignature(signature, +settings.sensitivity, false)
          : signature
        ctx.drawImage(drawImage(cleaned, surface.width, h), 0, i * h)
      } finally {
        signature.close?.()
      }
    }
    return {
      blob: await fitJpeg(
        surface,
        +settings.minKB,
        +settings.maxKB,
        +settings.dpi,
      ),
      width: surface.width,
      height: surface.height,
    }
  }
  const img = await decodeImage(file)
  try {
    const width = img.naturalWidth || img.width,
      height = img.naturalHeight || img.height
    let surface, blob
    if (slug === 'redactor') {
      surface = paintMasks(drawImage(img, width, height), settings.masks, 1)
      blob = await encode(surface, 'image/png')
    } else if (slug === 'passport-photo' || slug === 'declaration') {
      surface = framedImage(img, settings)
      blob = await fitJpeg(
        surface,
        +settings.minKB,
        +settings.maxKB,
        +settings.dpi,
      )
    } else if (slug === 'photo-resizer') {
      surface = drawImage(img, +settings.width, +settings.height, settings.fit)
      blob = await fitJpeg(
        surface,
        +settings.minKB,
        +settings.maxKB,
        +settings.dpi,
      )
    } else if (slug === 'signature-cleaner') {
      surface = cleanSignature(
        img,
        +settings.sensitivity,
        settings.background === 'transparent',
      )
      blob = await encode(surface, 'image/png')
    } else if (slug === 'name-date-stamp') {
      const font = Math.max(12, Math.round(width * 0.047))
      const stripHeight = Math.ceil(font * 3.1)
      surface = canvas(width, height + stripHeight)
      const ctx = surface.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, width, surface.height)
      ctx.drawImage(img, 0, 0)
      ctx.fillStyle = '#171717'
      ctx.font = 'bold ' + font + 'px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(
        settings.name.trim(),
        width / 2,
        height + font * 1.2,
        width * 0.94,
      )
      ctx.font = Math.max(10, font * 0.8) + 'px sans-serif'
      ctx.fillText(settings.date, width / 2, height + font * 2.4, width * 0.94)
      blob = await encode(surface, 'image/jpeg', 0.94)
    } else {
      surface = drawImage(img, width, height)
      const jpeg = await encode(surface, 'image/jpeg', +settings.quality / 100)
      blob = new Blob(
        [
          finalizeJpeg(
            new Uint8Array(await jpeg.arrayBuffer()),
            96,
            0,
            Infinity,
          ),
        ],
        { type: 'image/jpeg' },
      )
    }
    return { blob, width: surface.width, height: surface.height }
  } finally {
    img.close?.()
  }
}
