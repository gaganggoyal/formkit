const formats = {
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/png': 'png',
  'image/heic': 'heic',
  'application/pdf': 'pdf',
}
export function packNames(files, labels) {
  const taken = new Set()
  return files.map((file, i) => {
    const base =
      (labels[i]?.trim() || file.name.replace(/\.[^.]+$/, ''))
        .normalize('NFC')
        .replace(/[^\p{L}\p{N}_-]+/gu, '_')
        .slice(0, 90)
        .replace(/^_+|_+$/g, '') || 'document'
    const suffix =
      '_' +
      Math.max(1, Math.round(file.size / 1024)) +
      'kb.' +
      formats[file.type]
    let name = base + suffix
    for (let n = 2; taken.has(name.toLowerCase()); n++)
      name = base + '_' + n + suffix
    taken.add(name.toLowerCase())
    return name
  })
}
export async function makeArchive(files, labels) {
  const { zipSync } = await import('fflate')
  const names = packNames(files, labels)
  const contents = Object.create(null)
  for (const [index, file] of files.entries())
    contents[names[index]] = new Uint8Array(await file.arrayBuffer())
  const blob = new Blob([zipSync(contents, { level: 0 })], {
    type: 'application/zip',
  })
  return { blob, name: 'application.zip', count: files.length }
}
