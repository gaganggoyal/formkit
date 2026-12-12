// A target is a useful export size. Only fields in the published rule are checked.
const banks = [
  [
    'ibps-csa-xv',
    'IBPS CSA XV',
    'https://www.ibps.in/wp-content/uploads/DetailedNotification_CRP_CSA_XV_Final_for_Website_12.9.2025.pdf#page=55',
  ],
  [
    'ibps-po-xv',
    'IBPS PO XV',
    'https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XV_10.7.25.pdf#page=38',
  ],
  [
    'ibps-rrb-xiv',
    'IBPS RRB XIV',
    'https://www.ibps.in/wp-content/uploads/CRP-RRBs-XIV_Final_AD_31.08.25.pdf#page=52',
  ],
  [
    'sbi-ja-2025',
    'SBI Junior Associate 2025',
    'https://sbi.co.in/documents/77530/52947104/JA%2B2025%2B-Detailed%2BAdvt.pdf/8f7ff18f-1972-21c8-9212-5a8cf85a7099?t=1754398573326#page=9',
  ],
]
const exams = [
  [
    'jee-main-2026',
    'JEE Main 2026',
    'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2025/11/202511021649722475.pdf#page=10',
    100,
    ['Class 10 certificate', 'Disability certificate'],
  ],
  [
    'cuet-ug-2026',
    'CUET UG 2026',
    'https://cdnbbsr.s3waas.gov.in/s3d1a21da7bca4abff8b0b61b87597de73/uploads/2026/01/202601031633478370.pdf#page=10',
    50,
    ['Disability certificate'],
  ],
  [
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
  ],
]
const upsc =
  'https://upsconline.nic.in/ngrp/assets/PDF/instruction-photo-signature-upload-upsc.pdf'
const railway =
  'https://www.rrbcdg.gov.in/uploads/2025/08-ISOL/082025-ISOL_CEN.pdf#page=21'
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
function documentPreset(label, minKB, maxKB) {
  return {
    label,
    format: 'PDF',
    minKB,
    maxKB,
    tool: 'compress-pdf',
    note: 'Check every page for readability before submission.',
  }
}
function group(key, portal, source, rows) {
  return rows.map((row) => ({
    ...row,
    source,
    portal,
    id: key + '-' + row.label.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  }))
}
export const presets = [
  ...banks.flatMap(([id, name, source]) =>
    group(id, name, source, [
      image('Photograph', 200, 230, 20, 50, {
        dimensions: 'preferred',
        dpi: 200,
        note: 'Use a recent color photograph with a light background.',
      }),
      image('Signature', 140, 60, 10, 20, {
        dimensions: 'preferred',
        dpi: 200,
        note: 'Sign on white paper in black ink.',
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
      ...(id.startsWith('ibps')
        ? [documentPreset('Supporting document', 0, 500)]
        : []),
    ]),
  ),
  ...exams.flatMap(([id, name, source, upper, documents]) =>
    group(id, name, source, [
      image('Photograph', 600, 750, 10, 200, {
        note: 'Check face coverage, background, and the photo date in the bulletin. Complete any separate live capture on the portal.',
      }),
      image('Signature', 420, 180, 10, upper),
      image('Identity proof', 900, 600, 10, 200, {
        note: 'For applicants using an eligible alternative to Aadhaar or DigiLocker.',
      }),
      ...(id.startsWith('neet')
        ? [image('Finger impressions', 1000, 800, 10, 200)]
        : []),
      ...documents.map((label) => documentPreset(label, 50, 300)),
    ]),
  ),
  ...group(
    'ssc-cgl',
    'SSC CGL',
    'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2025.pdf#page=52',
    [
      image('Signature', 600, 200, 10, 20, {
        dpi: 254,
        print: [60, 20],
        note: 'The notice requests approximately 6 × 2 cm. Capture your photograph live on the portal.',
      }),
    ],
  ),
  ...group('upsc', 'UPSC registration', upsc, [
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
  ]),
  ...group('rrb-cen-08-2025', 'RRB CEN 08/2025', railway, [
    image('Signature', 350, 200, 30, 49, {
      dimensions: 'minimum',
      minimum: [140, 60],
      minDpi: 100,
      dpi: 254,
      note: 'Center the signature in the 35 × 20 mm box. Scan at 100 DPI or higher.',
    }),
    { ...documentPreset('SC ST certificate', 0, 400), exclusive: true },
  ]),
  ...group(
    'us-visa',
    'US visa',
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
  ),
  ...group(
    'uk-visa',
    'UK visa',
    'https://www.gov.uk/guidance/how-to-take-a-photo-for-a-visa-application-or-permission',
    [
      image('Digital photo', 600, 750, 50, 6144, {
        dimensions: 'minimum',
        minimum: [600, 750],
        tool: 'validator',
        note: 'Submit an unaltered color photo. Use this check on the original image.',
      }),
    ],
  ),
  ...group(
    'india-passport',
    'Indian passport',
    'https://mportal.passportindia.gov.in/pdf/Guidelines_for_ICAO_Compliant_Photographs_for_Passport_Applications.pdf',
    [
      image('ICAO photograph', 630, 810, 0, null, {
        dimensions: 'exact',
        coverage: 82,
        tool: 'validator',
        note: 'Use an unaltered color photograph on white with 80–85% face coverage. This guide specifies dimensions and composition.',
      }),
    ],
  ),
  ...group(
    'schengen-germany',
    'Schengen · Germany',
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
  ),
]
export const getPreset = (id) => presets.find((p) => p.id === id)
export function requirements(p) {
  const { width, height, dimensions, range, minimum, print } = p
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
  else if (dimensions)
    pixels =
      width +
      ' × ' +
      height +
      ' px' +
      (dimensions === 'preferred' ? ' preferred' : '')
  else if (print) pixels = print.join(' × ') + ' mm'
  return [
    p.format,
    size,
    pixels,
    p.minDpi && '≥ ' + p.minDpi + ' DPI',
    p.filename,
  ]
    .filter(Boolean)
    .join(' · ')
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
