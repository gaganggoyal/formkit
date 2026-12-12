function request(worker, payload, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException('Canceled', 'AbortError'))
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) {
      abort()
      return
    }
    worker.onmessage = ({ data }) =>
      data.error ? reject(new Error(data.error)) : resolve(data)
    worker.onerror = () =>
      reject(new Error('Processing stopped. Try again with a smaller file.'))
    worker.postMessage(payload)
  }).finally(() => worker.terminate())
}
export async function runImage(file, slug, settings, signal) {
  if (
    typeof Worker === 'undefined' ||
    typeof OffscreenCanvas === 'undefined' ||
    typeof createImageBitmap === 'undefined'
  ) {
    return (await import('./images.js')).processImage(file, slug, settings)
  }
  return request(
    new Worker(new URL('./image.worker.js', import.meta.url), {
      type: 'module',
    }),
    { file, slug, settings },
    signal,
  )
}
export function passwordPdf(file, settings, signal) {
  const { password, mode } = settings
  if (
    !password ||
    password.includes('\0') ||
    new TextEncoder().encode(password).length > 127
  )
    throw new Error('Use a password of 1–127 bytes without null characters.')
  if (mode === 'protect' && password !== settings.confirm)
    throw new Error('The passwords must match.')
  return request(
    new Worker(new URL('./pdf-password.worker.js', import.meta.url), {
      type: 'module',
    }),
    { file, password, mode },
    signal,
  )
}
export async function decodeHeic(file, signal) {
  if (file.type !== 'image/heic') return file
  const { blob } = await request(
    new Worker(new URL('./heic.worker.js', import.meta.url), {
      type: 'module',
    }),
    file,
    signal,
  )
  return new File([blob], file.name, { type: 'image/png' })
}
