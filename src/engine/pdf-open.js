import { PDFDocument } from 'pdf-lib'

// A PDF can open without a password and still encrypt its content with an
// owner password that blocks editing. pdf-lib cannot decrypt those files.
export async function openPdf(file, options) {
  const doc = await PDFDocument.load(await file.arrayBuffer(), {
    ...options,
    ignoreEncryption: true,
  })
  if (doc.isEncrypted)
    throw new Error(
      (file.name || 'This PDF') +
        ' has editing restrictions. Use PDF password to unlock a copy. Leave the password empty if the file opens without one.',
    )
  return doc
}

const ascii = (bytes) => new TextDecoder('latin1').decode(bytes)

// A digital signature stores its byte range in plain text: it cannot sit in a
// compressed object stream.
export function isSigned(bytes) {
  const name = [...'/ByteRange'].map((c) => c.charCodeAt(0))
  for (let i = bytes.indexOf(47); i !== -1; i = bytes.indexOf(47, i + 1)) {
    let j = 1
    while (j < name.length && bytes[i + j] === name[j]) j++
    if (j === name.length) return true
  }
  return false
}

// Brings a PDF up to `target` bytes with an incremental update holding an
// unused stream. The original bytes, and any signature over them, stay
// unchanged, and readers never open the added object.
export async function padPdf(file, target) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const doc = await openPdf(file, { updateMetadata: false })
  const tail = ascii(bytes.subarray(Math.max(0, bytes.length - 1024)))
  const last = [...tail.matchAll(/startxref\s+(\d+)/g)].pop()
  const prev = last ? +last[1] : -1
  if (prev < 0 || prev >= bytes.length)
    throw new Error(
      'This PDF has an unusual structure. Save it with Merge & split PDFs, then try again.',
    )
  const section = ascii(bytes.subarray(prev))
  const table = /^\s*xref\b/.test(section)
  const listed = +(/\/Size\s+(\d+)/.exec(section)?.[1] || 0)
  const number = Math.max(listed, doc.context.largestObjectNumber + 1)
  const { Root, Info, ID } = doc.context.trailerInfo
  if (!Root)
    throw new Error(
      'This PDF has an unusual structure. Save it with Merge & split PDFs, then try again.',
    )
  const entries =
    '/Root ' +
    Root +
    (Info ? ' /Info ' + Info : '') +
    (ID ? ' /ID ' + ID : '') +
    ' /Prev ' +
    prev
  const encoder = new TextEncoder()
  function update(length) {
    const head = encoder.encode(
      '\n' + number + ' 0 obj\n<< /Length ' + length + ' >>\nstream\n',
    )
    const foot = encoder.encode('\nendstream\nendobj\n')
    const at = bytes.length + 1,
      xref = bytes.length + head.length + length + foot.length
    let end
    if (table)
      end = encoder.encode(
        'xref\n' +
          number +
          ' 1\n' +
          String(at).padStart(10, '0') +
          ' 00000 n \ntrailer\n<< /Size ' +
          (number + 1) +
          ' ' +
          entries +
          ' >>\nstartxref\n' +
          xref +
          '\n%%EOF\n',
      )
    else {
      // Files that use a cross-reference stream get one for the update too.
      const rows = new Uint8Array(14)
      const view = new DataView(rows.buffer)
      for (const [i, offset] of [at, xref].entries()) {
        rows[i * 7] = 1
        view.setUint32(i * 7 + 1, offset)
      }
      end = new Uint8Array([
        ...encoder.encode(
          number +
            1 +
            ' 0 obj\n<< /Type /XRef /Size ' +
            (number + 2) +
            ' /W [1 4 2] /Index [' +
            number +
            ' 2] ' +
            entries +
            ' /Length 14 >>\nstream\n',
        ),
        ...rows,
        ...encoder.encode(
          '\nendstream\nendobj\nstartxref\n' + xref + '\n%%EOF\n',
        ),
      ])
    }
    return [head, foot, end]
  }
  let length = 0
  for (let i = 0; i < 8; i++) {
    const total = (parts) =>
      bytes.length + length + parts.reduce((n, p) => n + p.length, 0)
    const gap = target - total(update(length))
    if (!gap || length + gap < 0) break
    length += gap
  }
  const [head, foot, end] = update(length)
  return new Blob(
    [bytes, head, new Uint8Array(length).fill(32), foot, end],
    { type: 'application/pdf' },
  )
}
