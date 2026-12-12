import { canvas } from './files.js'

export function framedImage(source, s) {
  const w = +s.width,
    h = +s.height
  const target = canvas(w, h)
  const ctx = target.getContext('2d')
  const iw = source.naturalWidth || source.width,
    ih = source.naturalHeight || source.height
  const ratio = (Math.max(w / iw, h / ih) * s.zoom) / 100
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.translate(w / 2 + (w * s.panX) / 100, h / 2 + (h * s.panY) / 100)
  ctx.rotate((s.angle * Math.PI) / 180)
  ctx.drawImage(
    source,
    (-iw * ratio) / 2,
    (-ih * ratio) / 2,
    iw * ratio,
    ih * ratio,
  )
  return target
}
export function paintMasks(surface, masks, page) {
  const ctx = surface.getContext('2d')
  ctx.fillStyle = '#000'
  for (const box of masks.filter((b) => b.page === page)) {
    const x = Math.floor(box.x * surface.width),
      y = Math.floor(box.y * surface.height)
    ctx.fillRect(
      x,
      y,
      Math.ceil((box.x + box.w) * surface.width) - x,
      Math.ceil((box.y + box.h) * surface.height) - y,
    )
  }
  return surface
}
