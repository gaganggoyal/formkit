export const categories = [
  'All tools',
  'Photo & image',
  'Signature',
  'PDF tools',
  'Resume',
  'Application',
]
const [, photo, ink, pdf, resume, application] = categories

export const tools = [
  {
    slug: 'photo-resizer',
    name: 'Photo resizer',
    category: photo,
    description:
      'Set exact dimensions, DPI, and file size for application photos.',
    action: 'Resize photo',
    suffix: 'resized',
  },
  {
    slug: 'signature-cleaner',
    name: 'Signature cleaner',
    category: ink,
    description:
      'Remove shadows and isolate ink on white or transparent paper.',
    action: 'Clean signature',
    suffix: 'clean',
  },
  {
    slug: 'merge-pdf',
    name: 'Merge & split PDFs',
    category: pdf,
    description:
      'Combine documents, reorder pages, or extract just the pages you need.',
    action: 'Save PDF',
    multiple: true,
    pdf: true,
    suffix: 'organized',
  },
  {
    slug: 'compress-pdf',
    name: 'Compress PDF',
    category: pdf,
    description: 'Fit a scan or certificate under a specific KB limit.',
    action: 'Compress PDF',
    pdf: true,
    suffix: 'compressed',
  },
  {
    slug: 'passport-photo',
    name: 'Passport & visa photo',
    category: photo,
    description:
      'Frame your face with head and eye guides for a passport or visa.',
    action: 'Crop photo',
    suffix: 'passport',
  },
  {
    slug: 'images-to-pdf',
    name: 'Images to PDF',
    category: pdf,
    description: 'Arrange photos and scans into a single multi-page document.',
    action: 'Create PDF',
    multiple: true,
    suffix: 'bundle',
  },
  {
    slug: 'triple-signature-maker',
    name: 'Triple signature maker',
    category: ink,
    description:
      'Stack three signature scans vertically in one size-limited JPEG.',
    action: 'Stack signatures',
    multiple: true,
    limit: 3,
    suffix: 'signatures',
  },
  {
    slug: 'name-date-photo-maker',
    name: 'Name & date photo maker',
    category: photo,
    description: 'Print a name and date below your application photo.',
    action: 'Stamp photo',
    suffix: 'stamped',
  },
  {
    slug: 'jpeg-converter',
    name: 'JPEG converter',
    category: photo,
    description:
      'Convert HEIC, PNG, and WebP to JPEG and remove camera metadata.',
    action: 'Convert to JPEG',
    suffix: 'converted',
  },
  {
    slug: 'pdf-password',
    name: 'PDF password',
    category: pdf,
    description:
      'Protect a PDF, or unlock a copy and remove its editing restrictions.',
    action: 'Protect PDF',
    pdf: true,
    suffix: 'protected',
  },
  {
    slug: 'declaration',
    name: 'Handwritten declaration',
    category: ink,
    description:
      'Straighten and crop your handwriting to the required pixels and KB.',
    action: 'Format declaration',
    suffix: 'declaration',
  },
  {
    slug: 'redactor',
    name: 'Redact personal details',
    category: application,
    description:
      'Permanently cover ID numbers, addresses, or other details on images and PDFs.',
    action: 'Apply redactions',
    mixed: true,
    suffix: 'redacted',
  },
  {
    slug: 'ats-checker',
    name: 'ATS keyword checker',
    category: resume,
    description:
      'Compare your PDF resume with a job description and check text extraction.',
    action: 'Compare resume',
    pdf: true,
    report: true,
  },
  {
    slug: 'metadata',
    name: 'Resume metadata',
    category: resume,
    description:
      'Inspect PDF author and title fields and preview copy-paste errors.',
    action: 'Inspect PDF',
    pdf: true,
    report: true,
  },
  {
    slug: 'validator',
    name: 'Portal readiness',
    category: application,
    description:
      'Check a file against an exam, job, or travel document preset.',
    action: 'Check file',
    mixed: true,
    report: true,
  },
  {
    slug: 'packager',
    name: 'Application ZIP',
    category: application,
    description: 'Rename your application files and bundle them in one ZIP.',
    action: 'Create ZIP',
    mixed: true,
    multiple: true,
    suffix: 'application',
  },
]
export const getTool = (slug) => tools.find((t) => t.slug === slug)
export const formatSize = (bytes) =>
  bytes < 1024
    ? bytes + ' B'
    : bytes < 1048576
      ? +(bytes / 1024).toFixed(2) + ' KB'
      : +(bytes / 1048576).toFixed(2) + ' MB'
export const imageTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
]
export function accepts(tool, files) {
  return (
    (tool.multiple || files.length === 1) &&
    files.length <= (tool.limit || 50) &&
    files.every(
      (file) =>
        tool.mixed ||
        (tool.pdf
          ? file.type === 'application/pdf'
          : imageTypes.includes(file.type)),
    )
  )
}

export function matchesSearch(query, label) {
  const normalize = (text) =>
    text
      .toLowerCase()
      .replace(/(\d)\s*(kb|mb)/g, '$1 $2')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
  const haystack = normalize(label)
  return normalize(query)
    .split(/\s+/)
    .every((term) => haystack.includes(term))
}
