import { decodeImage, identify } from './files.js'
import { formatSize } from '../registry.js'

// Reads the JFIF density in DPI and the EXIF orientation (1 = upright) from
// the segments that precede the image data.
export function jpegHeader(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const text = (start, length) =>
    String.fromCharCode(...bytes.subarray(start, start + length))
  const header = { density: [0, 0], orientation: 1 }
  for (let i = 2; i + 4 <= bytes.length && bytes[i] === 255; ) {
    const marker = bytes[i + 1],
      length = view.getUint16(i + 2)
    if (marker === 0xda || length < 2) break
    const start = i + 4,
      end = Math.min(bytes.length, i + 2 + length)
    if (marker === 0xe0 && end - start >= 12 && text(start, 5) === 'JFIF\0') {
      const unit = bytes[start + 7]
      const factor = unit === 1 ? 1 : unit === 2 ? 2.54 : 0
      header.density = [
        view.getUint16(start + 8) * factor,
        view.getUint16(start + 10) * factor,
      ]
    }
    if (marker === 0xe1 && end - start >= 14 && text(start, 6) === 'Exif\0\0')
      header.orientation = exifOrientation(view, start + 6, end) || 1
    i += 2 + length
  }
  return header
}
function exifOrientation(view, tiff, end) {
  const little = view.getUint16(tiff) === 0x4949
  const u16 = (at) => view.getUint16(at, little)
  if (u16(tiff + 2) !== 42) return 0
  const ifd = tiff + view.getUint32(tiff + 4, little)
  if (ifd + 2 > end) return 0
  for (let n = 0, count = u16(ifd); n < count; n++) {
    const entry = ifd + 2 + n * 12
    if (entry + 12 > end) return 0
    if (u16(entry) === 0x0112) return u16(entry + 8)
  }
  return 0
}
export async function validate(file, p) {
  const type = await identify(file)
  const pdf = type === 'application/pdf'
  const checks = []
  const check = (title, value, ok) => checks.push({ title, value, ok })
  check(
    'File content',
    type.split('/')[1].toUpperCase() + ' · expected ' + p.format,
    type === (p.format === 'PDF' ? 'application/pdf' : 'image/jpeg'),
  )
  check(
    'Filename',
    file.name + (p.filename ? ' · expected ' + p.filename : ''),
    p.filename
      ? file.name === p.filename
      : p.format === 'PDF'
        ? /\.pdf$/i.test(file.name)
        : /\.jpe?g$/i.test(file.name),
  )
  if (p.maxKB) {
    // A size over the limit when 1 KB = 1,000 bytes needs a second look.
    const under = (kb) =>
      p.exclusive ? file.size < kb * p.maxKB : file.size <= kb * p.maxKB
    const fits = file.size >= 1024 * p.minKB && under(1024)
    const strict = fits && under(1000)
    check(
      'File size',
      formatSize(file.size) +
        ' · ' +
        file.size.toLocaleString() +
        ' bytes' +
        (fits && !strict
          ? ' · over ' + p.maxKB + ' KB if a portal counts 1,000 bytes per KB'
          : ''),
      fits ? strict || null : false,
    )
  }
  if (pdf) {
    try {
      const { PDFDocument } = await import('pdf-lib')
      const source = await PDFDocument.load(await file.arrayBuffer(), {
        ignoreEncryption: true,
      })
      check(
        'Readable PDF',
        source.isEncrypted
          ? 'Encrypted. PDF password can unlock a copy.'
          : source.getPageCount() + ' pages',
        !source.isEncrypted && source.getPageCount() > 0,
      )
    } catch {
      check('Readable PDF', 'Protected or unreadable document', false)
    }
  } else if (type !== 'image/heic') {
    const img = await decodeImage(file)
    const w = img.naturalWidth,
      h = img.naturalHeight
    let valid = true
    if (p.dimensions === 'exact' || p.dimensions === 'preferred')
      valid = w === p.width && h === p.height
    if (p.range)
      valid =
        Math.min(w, h) >= p.range[0] &&
        Math.max(w, h) <= p.range[1] &&
        (!p.square || w === h)
    if (p.minimum) valid = w >= p.minimum[0] && h >= p.minimum[1]
    if (p.maximum) valid &&= w <= p.maximum[0] && h <= p.maximum[1]
    // Aspect ratios are width divided by height.
    if (p.ratio) valid &&= w / h >= p.ratio[0] && w / h <= p.ratio[1]
    check(
      p.dimensions === 'preferred' ? 'Preferred dimensions' : 'Dimensions',
      w +
        ' × ' +
        h +
        ' px' +
        (p.ratio ? ' · aspect ratio ' + (w / h).toFixed(2) : ''),
      !valid && p.dimensions === 'preferred' ? null : valid,
    )
    const {
      density: [dx, dy],
      orientation,
    } = jpegHeader(new Uint8Array(await file.slice(0, 65536).arrayBuffer()))
    // Browsers apply EXIF rotation. Many upload checks read the stored pixels.
    if (orientation > 1)
      check(
        'Orientation',
        (orientation >= 5
          ? 'Stored as ' + h + ' × ' + w + ' px and turned'
          : 'Turned') +
          ' by an EXIF tag. Some portals ignore the tag and show the photo sideways. JPEG converter saves an upright copy.',
        null,
      )
    if (p.minDpi || p.print) {
      if (p.minDpi)
        check(
          'JFIF resolution',
          dx && dy ? dx + ' × ' + dy + ' DPI' : 'Density unavailable',
          dx && dy ? Math.min(dx, dy) >= p.minDpi : null,
        )
      if (p.print) {
        const width = (w * 25.4) / dx,
          height = (h * 25.4) / dy
        check(
          'Print size',
          dx && dy
            ? width.toFixed(1) + ' × ' + height.toFixed(1) + ' mm'
            : 'Check physical size manually',
          dx && dy
            ? Math.abs(width - p.print[0]) < 0.5 &&
                Math.abs(height - p.print[1]) < 0.5
            : null,
        )
      }
    }
  }
  const passed = checks.every((c) => c.ok === true)
  return {
    title: passed
      ? 'File checks passed'
      : checks.some((c) => c.ok === false)
        ? 'Changes needed'
        : 'Review recommended',
    checks,
    note: 'Review legibility and content against the official instructions. This check covers file properties only.',
  }
}

const common = new Set(
  'and are as at be by can for from has have in into is it its of on or our should that the their this to using we will with you your required must years experience work team skills good strong knowledge ability looking candidate able role more about including working job also who through such well like any'.split(
    ' ',
  ),
)
function words(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}.+#-]*/gu) || [])
    .map((w) => w.replace(/[.-]+$/, ''))
    .filter(
      (w) =>
        !common.has(w) &&
        !/^\d+$/.test(w) &&
        (w.length > 1 || w === 'r' || w === 'c'),
    )
}
export function resumeReport(text, info, pages, job) {
  const count = text.trim().split(/\s+/).filter(Boolean).length
  const broken =
    text.match(/[\uFFFD\u0000\uE000-\uF8FF]|\(cid:\d+\)/gu)?.length || 0
  const checks = [
    {
      title: 'Extractable text',
      value:
        count + ' words across ' + pages + ' page' + (pages === 1 ? '' : 's'),
      ok: count > 0,
    },
    {
      title: 'Character encoding',
      value: broken
        ? broken + ' suspicious characters'
        : 'No common encoding errors found',
      ok: count ? broken === 0 : null,
    },
  ]
  const details = Object.entries(info).filter(
    ([key, value]) =>
      typeof value === 'string' && value.trim() && key !== 'PDFFormatVersion',
  )
  if (!job)
    return {
      title: 'PDF metadata',
      checks,
      details,
      text,
      note: 'These embedded fields can be visible to recipients. Review the extracted text for spacing and reading order.',
    }
  const found = new Set(words(text)),
    keywords = [...new Set(words(job))]
  if (!keywords.length)
    throw new Error(
      'Paste a job description with specific skills or responsibilities.',
    )
  const matched = keywords.filter((w) => found.has(w)),
    missing = keywords.filter((w) => !found.has(w))
  checks.push({
    title: 'Contact details',
    value: 'Email or phone in extracted text',
    ok: /\S+@\S+\.\S+|\d[\d ()+.-]{7,}\d/.test(text),
  })
  for (const [title, regex] of [
    ['Experience', /\b(experience|employment|projects|internships?)\b/i],
    ['Education', /\b(education|qualifications?|degrees?)\b/i],
    ['Skills', /\b(skills|technologies|competencies|expertise)\b/i],
  ]) {
    const present = regex.test(text)
    checks.push({
      title,
      value: present ? 'Section term detected' : 'Review the section heading',
      ok: present || null,
    })
  }
  return {
    title: matched.length + ' of ' + keywords.length + ' terms found',
    text,
    matched,
    missing,
    checks,
    note: count
      ? 'Exact word matches after removing common words. Check the reading order and include only skills you can demonstrate.'
      : 'No selectable text was detected. Use a text-based resume to compare terms.',
  }
}
