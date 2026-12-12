import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { finalizeJpeg } from '../src/engine/jpeg.mjs'
import { identify } from '../src/engine/files.js'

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
