import createModule from '@neslinesli93/qpdf-wasm'
import wasmUrl from '@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url'

self.onmessage = async ({ data: { file, password, mode } }) => {
  try {
    const module = await createModule({
      locateFile: () => wasmUrl,
      noInitialRun: true,
      print: () => {},
      printErr: () => {},
    })
    const input = '/document.pdf',
      output = '/result.pdf'
    module.FS.writeFile(input, new Uint8Array(await file.arrayBuffer()))
    const owner = Array.from(
      crypto.getRandomValues(new Uint8Array(32)),
      (value) => value.toString(16).padStart(2, '0'),
    ).join('')
    const args =
      mode === 'unlock'
        ? ['--password=' + password, '--decrypt', input, output]
        : [input, '--encrypt', password, owner, '256', '--', output]
    const code = module.callMain(args)
    if (code !== 0 && code !== 3) throw new Error()
    const bytes = module.FS.readFile(output)
    if (!bytes.length) throw new Error()
    self.postMessage({ blob: new Blob([bytes], { type: 'application/pdf' }) })
  } catch {
    self.postMessage({
      error:
        mode === 'unlock'
          ? 'Unable to unlock this file. Check the current password and PDF.'
          : 'Unable to protect this file. Open an unprotected PDF and try again.',
    })
  }
}
