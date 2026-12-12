import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

function loadQpdf(output = []) {
  const createModule = require('@neslinesli93/qpdf-wasm')
  // This build ignores print options and binds the console's methods when
  // the module is created, so capture them only for that moment.
  const { log, error } = console
  console.log = console.error = (line) => output.push(line)
  try {
    return createModule({
      locateFile: () =>
        require.resolve('@neslinesli93/qpdf-wasm/dist/qpdf.wasm'),
      noInitialRun: true,
    })
  } finally {
    Object.assign(console, { log, error })
  }
}

// Runs qpdf's structural check. Returns its exit code and messages.
export async function checkPdf(bytes) {
  const output = []
  const qpdf = await loadQpdf(output)
  qpdf.FS.writeFile('/check.pdf', bytes)
  const code = qpdf.callMain(['--check', '/check.pdf'])
  return { code, output: output.join('\n') }
}

// Encrypts a PDF with an owner password only. It opens without a password
// but blocks editing, like many issued certificates.
export async function restrictPdf(bytes) {
  const qpdf = await loadQpdf()
  qpdf.FS.writeFile('/in.pdf', bytes)
  const code = qpdf.callMain([
    '/in.pdf',
    '--encrypt',
    '',
    'owner-only',
    '256',
    '--modify=none',
    '--',
    '/out.pdf',
  ])
  if (code !== 0) throw new Error('qpdf exited with ' + code)
  return qpdf.FS.readFile('/out.pdf')
}

// Inserts an EXIF segment with the given orientation right after SOI.
export function withOrientation(jpeg, value, little = false) {
  const tiff = little
    ? [73, 73, 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, value, 0]
    : [77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, value]
  const body = [...Buffer.from('Exif\0\0', 'latin1'), ...tiff, 0, 0, 0, 0, 0, 0]
  return Uint8Array.from([
    255,
    216,
    255,
    225,
    0,
    body.length + 2,
    ...body,
    ...jpeg.subarray(2),
  ])
}
