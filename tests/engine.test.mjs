import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { finalizeJpeg, sizeWindow } from '../src/engine/jpeg.mjs'
import { identify } from '../src/engine/files.js'
import { jpegHeader } from '../src/engine/inspect.js'
import { findInk, inkRegions, signatureRegions } from '../src/engine/ink.js'
import { formatDate } from '../src/engine/stamp.js'
import { withOrientation } from './fixtures.mjs'

const original = new Uint8Array(
  await readFile(new URL('../public/art/alpine-sample.jpg', import.meta.url)),
)
const baseSize = finalizeJpeg(original, 96, 0, Infinity).length

test('writes horizontal and vertical JFIF density without changing image bytes', () => {
  const bytes = finalizeJpeg(original, 300, 0, Infinity)
  assert.equal(String.fromCharCode(...bytes.subarray(6, 11)), 'JFIF\0')
  assert.deepEqual([...bytes.subarray(13, 18)], [1, 1, 44, 1, 44])
  assert.deepEqual(bytes.subarray(20), original.subarray(20))
})

test('inserts legal comment segments at small gaps and across segment boundaries', () => {
  for (const gap of [1, 3, 4, 5, 65537, 65538, 65539, 65540, 131075]) {
    const bytes = finalizeJpeg(
      original,
      200,
      baseSize + gap,
      baseSize + gap + 3,
    )
    let offset = 20
    while (bytes[offset] === 255 && bytes[offset + 1] === 254) {
      const length = bytes[offset + 2] * 256 + bytes[offset + 3]
      assert.ok(length >= 2)
      offset += length + 2
    }
    assert.equal(offset - 20, Math.max(4, gap))
    assert.deepEqual(bytes.subarray(offset), original.subarray(20))
  }
})

test('handles encoders without an existing JFIF segment and rejects impossible sizes', () => {
  const withoutJfif = Uint8Array.from([255, 216, ...original.slice(20)])
  const bytes = finalizeJpeg(withoutJfif, 144, 0, Infinity)
  assert.equal(bytes[15], 144)
  assert.deepEqual(bytes.subarray(20), original.subarray(20))
  assert.throws(
    () => finalizeJpeg(original, 72, baseSize + 1, baseSize + 1),
    /too small/,
  )
  assert.throws(() => finalizeJpeg(original, 72, 0, baseSize - 1), /too small/)
})

test('reads JFIF density and EXIF orientation in either byte order', () => {
  const dense = finalizeJpeg(original, 300, 0, Infinity)
  assert.deepEqual(jpegHeader(dense), { density: [300, 300], orientation: 1 })
  assert.deepEqual(jpegHeader(withOrientation(dense, 6)), {
    density: [300, 300],
    orientation: 6,
  })
  assert.equal(jpegHeader(withOrientation(dense, 8, true)).orientation, 8)
  const truncated = withOrientation(dense, 6).subarray(0, 30)
  assert.equal(jpegHeader(truncated).orientation, 1)
})

test('signature crop keeps strokes and nearby dots but drops distant specks', () => {
  const width = 400,
    height = 200,
    mask = new Uint8Array(width * height)
  const fill = (left, top, right, bottom) => {
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) mask[y * width + x] = 1
  }
  fill(50, 130, 250, 136) // underline
  fill(100, 60, 106, 136) // tall stroke joined to the underline
  fill(150, 40, 154, 44) // dot just above the strokes
  fill(380, 5, 382, 7) // speck in the corner
  const { labels, regions } = inkRegions(mask, width, height)
  assert.equal(regions.length, 3)
  const { keep, box } = signatureRegions(regions)
  assert.deepEqual(box, { left: 50, right: 250, top: 40, bottom: 136 })
  assert.equal(keep[labels[40 * width + 150]], 1)
  assert.equal(keep[labels[5 * width + 380]], 0)
  // Separate letters of a printed signature are all kept.
  fill(270, 100, 300, 170)
  const letters = signatureRegions(inkRegions(mask, width, height).regions)
  assert.deepEqual(letters.box, { left: 50, right: 300, top: 40, bottom: 170 })
})

test('routes based on content including renamed and unsupported files', async () => {
  assert.equal(
    await identify(new Blob([original], { type: 'application/pdf' })),
    'image/jpeg',
  )
  assert.equal(await identify(new Blob(['%PDF-1.7'])), 'application/pdf')
  assert.equal(await identify(new Blob(['RIFF0000WEBPVP8 '])), 'image/webp')
  await assert.rejects(
    identify(new Blob(['fake jpeg'], { type: 'image/jpeg' })),
    /unsupported/,
  )
})

test('sizes pass whether a portal counts 1,000 or 1,024 bytes per KB', () => {
  assert.deepEqual(sizeWindow(20, 50), { min: 20980, max: 49500 })
  assert.deepEqual(sizeWindow(10, 20), { min: 10440, max: 19800 })
  assert.deepEqual(sizeWindow(0, 240), { min: 0, max: 237600 })
  // Equal limits, or a range too narrow for both readings, use 1,024 bytes.
  assert.deepEqual(sizeWindow(50, 50), { min: 51200, max: 51200 })
  assert.deepEqual(sizeWindow(49, 50), { min: 50176, max: 51200 })
})

test('photo dates print in the chosen format', () => {
  assert.equal(formatDate('2026-01-15'), '15-01-2026')
  assert.equal(formatDate('2026-01-15', 'DD/MM/YYYY'), '15/01/2026')
  assert.equal(formatDate('2026-01-15', 'DD.MM.YYYY'), '15.01.2026')
  assert.equal(formatDate('2026-01-15', 'YYYY-MM-DD'), '2026-01-15')
  assert.equal(formatDate('2026-03-05', 'DD MMM YYYY'), '05 Mar 2026')
})

// Draws grayscale test photos: paper, filled rectangles and pen strokes.
function sheet(width, height, value) {
  return { width, height, light: new Uint8Array(width * height).fill(value) }
}
function rect(s, x0, y0, x1, y1, value) {
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) s.light[y * s.width + x] = value
}
function pen(s, points, r, value) {
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1],
      [bx, by] = points[i]
    const n = Math.ceil(Math.hypot(bx - ax, by - ay))
    for (let k = 0; k <= n; k++) {
      const cx = ax + ((bx - ax) * k) / n,
        cy = ay + ((by - ay) * k) / n
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++)
          if (x >= 0 && y >= 0 && x < s.width && y < s.height)
            if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r)
              s.light[y * s.width + x] = value
    }
  }
}
const wave = (x0, x1, y, amplitude) =>
  Array.from({ length: 41 }, (_, i) => [
    x0 + ((x1 - x0) * i) / 40,
    y + amplitude * Math.sin((i / 40) * Math.PI * 4),
  ])
function cropBox(s) {
  const { mask, weight } = findInk(s.light, s.width, s.height, 55)
  const { regions } = inkRegions(mask, s.width, s.height, weight)
  return signatureRegions(regions, s.width, s.height).box
}

test('signature crops ignore ruled lines, paper edges and printed boxes', () => {
  const signature = { left: 148, right: 452, top: 108, bottom: 192 }
  let s = sheet(600, 300, 235)
  for (let y = 15; y < 300; y += 30) rect(s, 0, y, 600, y + 2, 195)
  pen(s, wave(150, 450, 150, 40), 2.5, 40)
  assert.deepEqual(cropBox(s), signature)
  s = sheet(600, 300, 235)
  pen(s, [[50, 30], [550, 30], [550, 270], [50, 270], [50, 30]], 1.5, 30)
  pen(s, wave(150, 450, 150, 40), 2.5, 40)
  assert.deepEqual(cropBox(s), signature)
  // Paper on a black table, and a table edge crossing the photo.
  s = sheet(800, 600, 25)
  rect(s, 80, 60, 720, 540, 235)
  pen(s, wave(250, 550, 300, 50), 3, 40)
  assert.deepEqual(cropBox(s), { left: 247, right: 553, top: 248, bottom: 352 })
  s = sheet(900, 600, 235)
  rect(s, 760, 0, 900, 600, 20)
  pen(s, wave(200, 600, 300, 60), 3, 40)
  assert.deepEqual(cropBox(s), { left: 197, right: 603, top: 237, bottom: 363 })
})

test('signature crops keep tight crops, faint pens, initials and underlines', () => {
  let s = sheet(400, 120, 235)
  pen(s, wave(0, 399, 60, 40), 3, 40)
  assert.deepEqual(cropBox(s), { left: 0, right: 399, top: 18, bottom: 102 })
  // Without any strong ink, every faint candidate is kept.
  s = sheet(600, 300, 120)
  pen(s, wave(150, 450, 150, 40), 2.5, 80)
  assert.deepEqual(cropBox(s), { left: 148, right: 452, top: 108, bottom: 192 })
  s = sheet(600, 300, 235)
  pen(s, [[50, 250], [550, 250], [540, 60], [300, 200]], 3, 40)
  pen(s, [[60, 100], [90, 160], [120, 100]], 3, 40)
  assert.deepEqual(cropBox(s), { left: 47, right: 553, top: 57, bottom: 253 })
  s = sheet(600, 300, 235)
  pen(s, wave(150, 450, 140, 40), 2.5, 40)
  pen(s, [[140, 200], [460, 200]], 2, 40)
  assert.deepEqual(cropBox(s), { left: 138, right: 462, top: 98, bottom: 202 })
})
