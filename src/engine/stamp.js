export const dateFormats = [
  'DD-MM-YYYY',
  'DD/MM/YYYY',
  'DD.MM.YYYY',
  'YYYY-MM-DD',
  'DD MMM YYYY',
]
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

// Formats the value of a date input (YYYY-MM-DD) for printing on a photo.
export function formatDate(value, format = dateFormats[0]) {
  const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) || []
  if (!year) return value
  return format
    .replace('YYYY', year)
    .replace('MMM', months[+month - 1])
    .replace('MM', month)
    .replace('DD', day)
}
