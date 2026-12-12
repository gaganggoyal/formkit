// Portals count a KB as 1,024 or 1,000 bytes. When the range allows, aim for
// a size that passes both readings, with a margin of up to 1% of the maximum.
// Equal limits ask for an exact size of 1,024 bytes per KB.
export function sizeWindow(minKB, maxKB) {
  const low = minKB * 1024,
    high = maxKB * 1000
  if (!(low < high)) return { min: low, max: maxKB * 1024 }
  const margin = Math.min(maxKB * 10, (high - low) / 4)
  return {
    min: low ? Math.ceil(low + margin) : 0,
    max: Math.floor(high - margin),
  }
}
// Each COM segment includes a marker and a two-byte length field.
export function finalizeJpeg(input, dpi, minBytes, maxBytes) {
  if (input[0] !== 255 || input[1] !== 216)
    throw new Error('The browser could not encode a JPEG.')
  const hasJfif =
    input[2] === 255 &&
    input[3] === 224 &&
    String.fromCharCode(...input.subarray(6, 11)) === 'JFIF\0'
  const header = hasJfif
    ? input.slice(0, 20)
    : Uint8Array.of(
        255,
        216,
        255,
        224,
        0,
        16,
        74,
        70,
        73,
        70,
        0,
        1,
        2,
        1,
        0,
        0,
        0,
        0,
        0,
        0,
      )
  header[13] = 1
  const view = new DataView(header.buffer)
  view.setUint16(14, dpi)
  view.setUint16(16, dpi)
  const image = input.subarray(hasJfif ? 20 : 2)
  const baseSize = header.length + image.length
  const padding = baseSize < minBytes ? Math.max(4, minBytes - baseSize) : 0
  if (baseSize + padding > maxBytes)
    throw new RangeError(
      'This size range is too small. Raise the maximum KB or reduce the dimensions.',
    )
  const result = new Uint8Array(baseSize + padding)
  result.set(header)
  // Preserve the complete APP0 segment, including a thumbnail if one exists.
  const app0End = hasJfif ? 4 + (input[4] * 256 + input[5]) : 20
  const extra = app0End - 20
  result.set(image.subarray(0, extra), 20)
  let offset = app0End
  let remaining = padding
  while (remaining) {
    let length = Math.min(65537, remaining)
    const tail = remaining - length
    if (tail > 0 && tail < 4) length -= 4 - tail
    result.set([255, 254, (length - 2) >> 8, (length - 2) & 255], offset)
    offset += length
    remaining -= length
  }
  result.set(image.subarray(extra), offset)
  return result
}
