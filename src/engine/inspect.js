import { decodeImage, identify } from './files.js'
import { formatSize } from '../registry.js'

async function density(file) {
  const bytes = new Uint8Array(await file.slice(0, 65536).arrayBuffer())
  const view = new DataView(bytes.buffer)
  for (let i = 2; i + 18 <= bytes.length && bytes[i] === 255;) {
    const length = view.getUint16(i + 2)
    if (bytes[i + 1] === 0xda || length < 2) break
    if (
      bytes[i + 1] === 224 &&
      String.fromCharCode(...bytes.slice(i + 4, i + 9)) === 'JFIF\0'
    ) {
      const unit = bytes[i + 11]
      const factor = unit === 1 ? 1 : unit === 2 ? 2.54 : 0
      return [view.getUint16(i + 12) * factor, view.getUint16(i + 14) * factor]
    }
    i += 2 + length
  }
  return [0, 0]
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
  if (p.maxKB)
    check(
      'File size',
      formatSize(file.size) + ' · ' + file.size.toLocaleString() + ' bytes',
      file.size >= 1024 * p.minKB &&
        (p.exclusive
          ? file.size < 1024 * p.maxKB
          : file.size <= 1024 * p.maxKB),
    )
  if (pdf) {
    try {
      const { PDFDocument } = await import('pdf-lib')
      const source = await PDFDocument.load(await file.arrayBuffer())
      check(
        'Readable PDF',
        source.getPageCount() + ' pages',
        source.getPageCount() > 0,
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
    check(
      p.dimensions === 'preferred' ? 'Preferred dimensions' : 'Dimensions',
      w + ' × ' + h + ' px',
      !valid && p.dimensions === 'preferred' ? null : valid,
    )
    if (p.minDpi || p.print) {
      const [dx, dy] = await density(file)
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
