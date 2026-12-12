import { runImage, passwordPdf } from './process.js'
import { validate } from './inspect.js'
import { makeArchive } from './archive.js'
import { getPreset } from '../presets.js'

export async function runTool(tool, files, settings, signal, progress) {
  const s = settings,
    slug = tool.slug,
    file = files[0]
  if (+s.minKB > +s.maxKB)
    throw new Error('Minimum KB must be less than or equal to maximum KB.')
  if (slug === 'name-date-photo-maker' && !s.name.trim())
    throw new Error('Enter the name to print on the photo.')
  if (slug === 'redactor' && !s.masks.length)
    throw new Error(
      'Draw at least one box over the information you want to remove.',
    )
  if (slug === 'validator') return validate(file, getPreset(s.preset))
  if (slug === 'packager') return makeArchive(files, s.labels)
  if (slug === 'pdf-password') return passwordPdf(file, s, signal)
  if (slug === 'merge-pdf')
    return (await import('./pages.js')).organize(
      files,
      s.order,
      s.separate,
      signal,
    )
  if (slug === 'images-to-pdf')
    return (await import('./pdf.js')).makePdf(files, s, signal)
  if (slug === 'ats-checker' || slug === 'metadata') {
    if (slug === 'ats-checker' && !s.job.trim())
      throw new Error('Paste a job description to compare.')
    return (await import('./reader.js')).inspectPdf(
      file,
      slug === 'ats-checker' ? s.job : null,
      signal,
    )
  }
  if (file.type === 'application/pdf')
    return (await import('./reader.js')).processPdf(
      file,
      slug,
      s,
      signal,
      progress,
    )
  return runImage(tool.multiple ? files : file, slug, s, signal)
}
export function resultName(tool, file, result, s) {
  if (result.name) return result.name
  const preset = getPreset(s.preset)
  if (preset?.filename) return preset.filename
  const ext =
    result.blob.type === 'application/pdf'
      ? 'pdf'
      : result.blob.type === 'image/png'
        ? 'png'
        : 'jpg'
  const suffix =
    tool.slug === 'pdf-password' && s.mode === 'unlock'
      ? 'unlocked'
      : tool.suffix
  return (
    (file.name.replace(/\.[^.]+$/, '') || 'file') + '-' + suffix + '.' + ext
  )
}
