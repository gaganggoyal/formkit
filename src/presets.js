// A form lists the uploads its official notice specifies. Only fields in the
// published rule are checked.
export const formCategories = [
  'Exams',
  'Government jobs',
  'Bank jobs',
  'ID & travel',
]
const [exams, jobs, banks, travel] = formCategories

function image(label, width, height, minKB, maxKB, options = {}) {
  return {
    label,
    width,
    height,
    minKB,
    maxKB,
    format: 'JPEG',
    tool: 'photo-resizer',
    ...options,
  }
}
function documentPreset(label, minKB, maxKB, note) {
  return {
    label,
    format: 'PDF',
    minKB,
    maxKB,
    tool: 'compress-pdf',
    note: note || 'Check every page for readability before submission.',
  }
}
// A form's page lives at /exams/<slug>/, a name without the cycle, so links
// keep working when the next notice is out. `short` names the form in page
// titles, and `year` is the cycle of the notice the sizes come from.
function form(key, name, category, source, rows, page) {
  return {
    key,
    name,
    category,
    source,
    ...page,
    documents: rows.map((row) => {
      const doc = row.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      return {
        ...row,
        source,
        category,
        form: key,
        portal: name,
        doc,
        id: key + '-' + doc,
      }
    }),
  }
}
// IBPS notices also capture a live photo and accept certificates as PDFs.
function bank(key, name, source, page, ibps = true) {
  return form(key, name, banks, source, [
    image('Photograph', 200, 230, 20, 50, {
      dimensions: 'preferred',
      dpi: 200,
      note:
        'Use a recent color photograph with a light background.' +
        (ibps ? ' The application also captures a live photo.' : ''),
    }),
    image('Signature', 140, 60, 10, 20, {
      dimensions: 'preferred',
      dpi: 200,
      note:
        'Sign on white paper in black ink.' +
        (ibps ? ' Signatures in capital letters are not accepted.' : ''),
    }),
    image('Thumb impression', 240, 240, 20, 50, {
      dimensions: 'preferred',
      dpi: 200,
      note: 'Use the left thumb and check the alternatives in the notice if needed.',
    }),
    image('Declaration', 800, 400, 50, 100, {
      dimensions: 'preferred',
      dpi: 200,
      tool: 'declaration',
      note: 'Use your own handwriting in English on white paper with black ink.',
    }),
    ...(ibps
      ? [
          documentPreset(
            'Supporting document',
            0,
            500,
            'Save each certificate as an A4 PDF and check that it is readable.',
          ),
        ]
      : []),
  ], page)
}
function nta(key, name, source, upper, documents, page) {
  return form(key, name, exams, source, [
    image('Photograph', 600, 750, 10, 200, {
      note: 'Check face coverage, background, and the photo date in the bulletin. Complete any separate live capture on the portal.',
    }),
    image('Signature', 420, 180, 10, upper),
    image('Identity proof', 900, 600, 10, 200, {
      note: 'For applicants using an eligible alternative to Aadhaar or DigiLocker.',
    }),
    ...(key.startsWith('neet')
      ? [image('Finger impressions', 1000, 800, 10, 200)]
      : []),
    ...documents.map((label) => documentPreset(label, 50, 300)),
  ], page)
}

export const forms = [
  nta(
    'jee-main-2026',
    'JEE Main 2026',
    'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2025/11/202511021649722475.pdf#page=10',
    100,
    ['Class 10 certificate', 'Disability certificate'],
    { slug: 'jee-main', short: 'JEE Main', year: 2026 },
  ),
  nta(
    'neet-ug-2026',
    'NEET UG 2026',
    'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602231394640855.pdf#page=21',
    100,
    [
      'Category certificate',
      'Class 10 certificate',
      'Class 10 marksheet',
      'Grade conversion certificate',
      'Disability certificate',
      'Address proof',
      'Nationality proof',
    ],
    { slug: 'neet-ug', short: 'NEET UG', year: 2026 },
  ),
  nta(
    'cuet-ug-2026',
    'CUET UG 2026',
    'https://cdnbbsr.s3waas.gov.in/s3d1a21da7bca4abff8b0b61b87597de73/uploads/2026/01/202601031633478370.pdf#page=10',
    50,
    ['Disability certificate'],
    { slug: 'cuet-ug', short: 'CUET UG', year: 2026 },
  ),
  form(
    'gate-2027',
    'GATE 2027',
    exams,
    'https://gate2027.iitm.ac.in/photograph_and_signature',
    [
      image('Photograph', 530, 690, 5, 600, {
        dimensions: 'between',
        minimum: [200, 260],
        maximum: [530, 690],
        ratio: [0.66, 0.89],
        coverage: 65,
        tool: 'passport-photo',
        note: 'Use a color photograph on a white background. The face should cover 60–70% of the photo.',
      }),
      image('Signature', 580, 180, 3, 300, {
        dimensions: 'between',
        minimum: [250, 80],
        maximum: [580, 180],
        ratio: [2.75, 3.75],
        note: 'Sign in black or dark blue ink. The signature should cover 70–80% of the image.',
      }),
    ],
    { slug: 'gate', short: 'GATE', year: 2027 },
  ),
  form(
    'ctet-september-2026',
    'CTET September 2026',
    exams,
    'https://cdnbbsr.s3waas.gov.in/s3443dec3062d0286986e21dc0631734c9/uploads/2026/05/202605111250310617.pdf#page=3',
    [
      image('Photograph', 350, 450, 10, 100, {
        dpi: 254,
        print: [35, 45],
        note: 'The bulletin asks for a 3.5 × 4.5 cm scan. Use a recent photograph.',
      }),
      image('Signature', 350, 150, 3, 30, {
        dpi: 254,
        print: [35, 15],
        note: 'The bulletin asks for a 3.5 × 1.5 cm scan.',
      }),
    ],
    { slug: 'ctet', short: 'CTET', year: 2026 },
  ),
  form(
    'upsc',
    'UPSC registration',
    jobs,
    'https://upsconline.nic.in/ngrp/assets/PDF/instruction-photo-signature-upload-upsc.pdf',
    [
      image('Photograph', 600, 750, 20, 200, {
        filename: 'photo.jpg',
        coverage: 75,
        note: 'Use a recent color image with at least 75% face coverage. Follow any exam-specific capture instructions.',
      }),
      image('Signature', 400, 400, 20, 100, {
        filename: 'signature.jpg',
        dimensions: 'range',
        range: [350, 500],
        note: 'Use black ink on white paper. The registration guide specifies 350–500 pixels. Check your exam notice for the number of signatures.',
      }),
    ],
    {
      slug: 'upsc-cse',
      short: 'UPSC CSE',
      about:
        'UPSC’s online application uses these sizes for the Civil Services exam and its other exams.',
    },
  ),
  form(
    'ssc-cgl',
    'SSC CGL',
    jobs,
    'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2025.pdf#page=52',
    [
      image('Signature', 600, 200, 10, 20, {
        dpi: 254,
        print: [60, 20],
        note: 'The notice requests approximately 6 × 2 cm. Capture your photograph live on the portal.',
      }),
    ],
    {
      slug: 'ssc-cgl',
      short: 'SSC CGL',
      year: 2025,
      about:
        'The portal captures your photograph live, so the signature is the only image you upload.',
    },
  ),
  form(
    'rrb-cen-08-2025',
    'RRB CEN 08/2025',
    jobs,
    'https://www.rrbcdg.gov.in/uploads/2025/08-ISOL/082025-ISOL_CEN.pdf#page=21',
    [
      image('Signature', 350, 200, 30, 49, {
        dimensions: 'minimum',
        minimum: [140, 60],
        minDpi: 100,
        dpi: 254,
        note: 'Center the signature in the 35 × 20 mm box. Scan at 100 DPI or higher.',
      }),
      { ...documentPreset('SC ST certificate', 0, 400), exclusive: true },
    ],
    {
      slug: 'rrb-ministerial-isolated',
      short: 'RRB Ministerial & Isolated',
      year: 2025,
    },
  ),
  bank(
    'ibps-po-xvi',
    'IBPS PO XVI',
    'https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf#page=39',
    { slug: 'ibps-po', short: 'IBPS PO', year: 2026 },
  ),
  bank(
    'ibps-csa-xvi',
    'IBPS Clerk (CSA XVI)',
    'https://www.ibps.in/wp-content/uploads/Notification_CRP_CSA_XVI-Final.pdf#page=55',
    { slug: 'ibps-clerk', short: 'IBPS Clerk', year: 2026 },
  ),
  bank(
    'ibps-rrb-xv',
    'IBPS RRB XV',
    'https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification_Revised.pdf#page=58',
    { slug: 'ibps-rrb', short: 'IBPS RRB', year: 2026 },
  ),
  bank(
    'sbi-ja-2025',
    'SBI Junior Associate 2025',
    'https://sbi.co.in/documents/77530/52947104/JA%2B2025%2B-Detailed%2BAdvt.pdf/8f7ff18f-1972-21c8-9212-5a8cf85a7099?t=1754398573326#page=9',
    {
      slug: 'sbi-clerk',
      short: 'SBI Clerk',
      year: 2025,
      about: 'SBI recruits clerks as Junior Associates.',
    },
    false,
  ),
  form(
    'pan-card',
    'PAN card',
    travel,
    'https://tin.tin.proteantech.in/pan/InstructionDSC.html',
    [
      image('Photograph', 197, 276, 0, 20, {
        dpi: 200,
        print: [25, 35],
        note: 'From Protean’s guidelines for online applications signed with a DSC. Use a recent color photograph.',
      }),
      image('Signature', 354, 157, 0, 10, {
        dpi: 200,
        print: [45, 20],
        note: 'From Protean’s guidelines for online applications signed with a DSC. Scan the signature in color.',
      }),
    ],
    { slug: 'pan-card', short: 'PAN Card' },
  ),
  form(
    'india-passport',
    'Indian passport',
    travel,
    'https://mportal.passportindia.gov.in/pdf/Guidelines_for_ICAO_Compliant_Photographs_for_Passport_Applications.pdf',
    [
      image('ICAO photograph', 630, 810, 0, null, {
        dimensions: 'exact',
        coverage: 82,
        tool: 'validator',
        note: 'Use an unaltered color photograph on white with 80–85% face coverage. This guide specifies dimensions and composition.',
      }),
    ],
    { slug: 'indian-passport', short: 'Indian Passport' },
  ),
  form(
    'oci',
    'OCI card',
    travel,
    'https://ociservices.gov.in/Photo-Spec-FINAL.pdf',
    [
      image('Photograph', 602, 602, 0, null, {
        dpi: 300,
        print: [51, 51],
        coverage: 60,
        tool: 'passport-photo',
        note: 'Use a recent color photo on a plain light background. The head should measure 25–35 mm from the top of the hair to the chin. Check the portal for upload limits.',
      }),
    ],
    { slug: 'oci-card', short: 'OCI Card' },
  ),
  form(
    'us-visa',
    'US visa',
    travel,
    'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/photos/digital-image-requirements.html',
    [
      image('Digital photo', 600, 600, 0, 240, {
        dimensions: 'range',
        range: [600, 1200],
        square: true,
        coverage: 60,
        tool: 'passport-photo',
        note: 'Use a square color photo. Head height should span 50–69%, with eyes 56–69% from the bottom. Review compression and composition requirements.',
      }),
    ],
    { slug: 'us-visa', short: 'US Visa' },
  ),
  form(
    'uk-visa',
    'UK visa',
    travel,
    'https://www.gov.uk/guidance/how-to-take-a-photo-for-a-visa-application-or-permission',
    [
      image('Digital photo', 600, 750, 50, 6144, {
        dimensions: 'minimum',
        minimum: [600, 750],
        tool: 'validator',
        note: 'Submit an unaltered color photo. Use this check on the original image.',
      }),
    ],
    { slug: 'uk-visa', short: 'UK Visa' },
  ),
  form(
    'schengen-germany',
    'Schengen · Germany',
    travel,
    'https://india.diplo.de/in-en/service/schengen-visa-faq-2610538',
    [
      image('Print photo', 420, 540, 0, null, {
        print: [35, 45],
        dpi: 305,
        coverage: 75,
        tool: 'passport-photo',
        note: 'For German missions in India. Use a white or grey background, 70–80% face coverage, and a photo less than six months old.',
      }),
    ],
    { slug: 'schengen-visa-germany', short: 'Schengen Visa (Germany)' },
  ),
]
export const presets = forms.flatMap((f) => f.documents)

// Earlier cycles of the same notices. Their links open the current cycle.
const replaced = {
  'ibps-po-xv': 'ibps-po-xvi',
  'ibps-csa-xv': 'ibps-csa-xvi',
  'ibps-rrb-xiv': 'ibps-rrb-xv',
}
export const renamed = Object.entries(replaced).flatMap(([from, to]) =>
  presets
    .filter((p) => p.form === to)
    .map((p) => [from + p.id.slice(to.length), p.id]),
)
const aliases = new Map(renamed)
export const getPreset = (id) =>
  presets.find((p) => p.id === (aliases.get(id) || id))
export const getForm = (key) => forms.find((f) => f.key === key)
export const getFormBySlug = (slug) => forms.find((f) => f.slug === slug)

// The documents of a form that a tool can prepare or check.
export function presetsFor(tool, list = presets) {
  return list.filter((p) => {
    if (tool === 'validator') return true
    if (tool === 'photo-resizer')
      return p.format === 'JPEG' && p.tool !== 'validator'
    if (tool === 'passport-photo') return p.coverage && p.tool !== 'validator'
    return p.tool === tool
  })
}
// The parts of a document's rule: file type, size, pixels or print size,
// minimum DPI, and a required file name.
export function specParts(p) {
  const { width, height, dimensions, range, minimum, maximum, print } = p
  const size = p.maxKB
    ? (p.minKB ? p.minKB + '–' : p.exclusive ? 'Under ' : 'Up to ') +
      p.maxKB +
      ' KB'
    : ''
  let pixels = ''
  if (dimensions === 'range')
    pixels = range.join('–') + ' px' + (p.square ? ' square' : '')
  else if (dimensions === 'minimum')
    pixels = minimum.join(' × ') + ' px minimum'
  else if (dimensions === 'between')
    pixels = minimum.join(' × ') + ' to ' + maximum.join(' × ') + ' px'
  else if (dimensions)
    pixels =
      width +
      ' × ' +
      height +
      ' px' +
      (dimensions === 'preferred' ? ' preferred' : '')
  else if (print) pixels = print.join(' × ') + ' mm'
  return {
    format: p.format,
    size,
    pixels,
    dpi: p.minDpi ? '≥ ' + p.minDpi + ' DPI' : '',
    filename: p.filename || '',
  }
}
export function requirements(p) {
  const { format, size, pixels, dpi, filename } = specParts(p)
  return [format, size, pixels, dpi, filename].filter(Boolean).join(' · ')
}
export function presetSettings(p) {
  return {
    preset: p.id,
    width: p.width,
    height: p.height,
    dpi: p.dpi || 300,
    minKB: p.minKB,
    maxKB: p.maxKB ? p.maxKB - (p.exclusive ? 1 : 0) : 1000,
    coverage: p.coverage || 75,
  }
}
