// Finds ink in a grayscale image (lightness 0–255, row by row). Each pixel is
// compared with the mean of its neighborhood. A pixel darker than the mean by
// `faint` is a candidate, and one darker by `faint + 60` is part of a stroke.
// Candidates stay only within four steps of a stroke, which removes ruled
// lines, shadow edges and table edges unless they touch the ink: they are
// much fainter than pen strokes.
export function findInk(light, width, height, sensitivity) {
  const stride = width + 1,
    size = width * height
  const summed = new Uint32Array(stride * (height + 1))
  for (let y = 0; y < height; y++) {
    let row = 0
    for (let x = 0; x < width; x++) {
      row += light[y * width + x]
      summed[(y + 1) * stride + x + 1] = summed[y * stride + x + 1] + row
    }
  }
  const radius = Math.max(10, Math.round(Math.min(width, height) / 12))
  const faint = 54 - sensitivity * 0.47,
    strong = faint + 60
  const candidate = new Uint8Array(size),
    weight = new Float32Array(size)
  let queue = new Int32Array(4096),
    count = 0,
    candidates = 0
  const push = (p) => {
    if (count === queue.length) {
      const grown = new Int32Array(count * 2)
      grown.set(queue)
      queue = grown
    }
    queue[count++] = p
  }
  for (let y = 0; y < height; y++) {
    const a = Math.max(0, y - radius),
      b = Math.min(height, y + radius + 1)
    for (let x = 0; x < width; x++) {
      const l = Math.max(0, x - radius),
        r = Math.min(width, x + radius + 1)
      const mean =
        (summed[b * stride + r] -
          summed[a * stride + r] -
          summed[b * stride + l] +
          summed[a * stride + l]) /
        ((b - a) * (r - l))
      const p = y * width + x,
        depth = mean - light[p]
      if (depth > faint || light[p] < 35) {
        candidate[p] = 1
        weight[p] = Math.max(1, depth - faint)
        candidates++
      }
      if (depth > strong) push(p)
    }
  }
  // A dim photo or a faint pen may have no strong strokes. Keep every candidate.
  if (count < Math.max(20, candidates * 0.01))
    return { mask: candidate, weight }
  const mask = new Uint8Array(size)
  for (let i = 0; i < count; i++) mask[queue[i]] = 1
  for (let step = 0, start = 0; step < 4; step++) {
    const end = count
    for (let i = start; i < end; i++) {
      const p = queue[i],
        x = p % width,
        y = (p - x) / width
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++)
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          const q = ny * width + nx
          if (candidate[q] && !mask[q]) {
            mask[q] = 1
            push(q)
          }
        }
    }
    start = end
  }
  return { mask, weight }
}

// Groups ink pixels into 8-connected regions. Returns a label for each pixel
// (0 where there is no ink) and the area, weight, bounds and pixel moments of
// every region.
export function inkRegions(mask, width, height, weight) {
  const labels = new Int32Array(width * height)
  const regions = []
  let stack = new Int32Array(4096)
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue
    const region = {
      id: regions.length + 1,
      area: 0,
      weight: 0,
      left: width,
      right: -1,
      top: height,
      bottom: -1,
      sx: 0,
      sy: 0,
      sxx: 0,
      syy: 0,
      sxy: 0,
    }
    labels[start] = region.id
    stack[0] = start
    let size = 1
    while (size) {
      const p = stack[--size],
        x = p % width,
        y = (p - x) / width
      region.area++
      region.weight += weight ? weight[p] : 1
      region.sx += x
      region.sy += y
      region.sxx += x * x
      region.syy += y * y
      region.sxy += x * y
      if (x < region.left) region.left = x
      if (x > region.right) region.right = x
      if (y < region.top) region.top = y
      if (y > region.bottom) region.bottom = y
      const x0 = Math.max(0, x - 1),
        x1 = Math.min(width - 1, x + 1),
        y1 = Math.min(height - 1, y + 1)
      for (let ny = Math.max(0, y - 1); ny <= y1; ny++)
        for (let nx = x0; nx <= x1; nx++) {
          const q = ny * width + nx
          if (!mask[q] || labels[q]) continue
          labels[q] = region.id
          if (size === stack.length) {
            const grown = new Int32Array(size * 2)
            grown.set(stack)
            stack = grown
          }
          stack[size++] = q
        }
    }
    regions.push(region)
  }
  return { labels, regions }
}

// A straight band at least half as long as the image's shorter side is an
// edge of the paper or the table. The spread compares a region's width across
// its main direction with its length. Signature strokes curve.
function isEdge(r, width, height) {
  if (r.sx === undefined) return false
  const n = r.area,
    mx = r.sx / n,
    my = r.sy / n
  const xx = r.sxx / n - mx * mx,
    yy = r.syy / n - my * my,
    xy = r.sxy / n - mx * my
  const half = (xx + yy) / 2,
    disc = Math.sqrt(Math.max(0, half * half - (xx * yy - xy * xy)))
  const long = half + disc,
    short = Math.max(0, half - disc)
  return (
    Math.sqrt(12 * long) >= Math.min(width, height) * 0.5 &&
    Math.sqrt(short / long) < 0.08
  )
}

// A paper or table edge photographed around a signature forms a large hollow
// region that spans most of the image and encloses the ink with a margin.
function isFrame(frame, regions, total, width, height) {
  const w = frame.right - frame.left + 1,
    h = frame.bottom - frame.top + 1
  if (w < width * 0.5 || h < height * 0.5 || frame.area > w * h * 0.15)
    return false
  const mx = w * 0.1,
    my = h * 0.1
  return regions.some(
    (r) =>
      r !== frame &&
      r.weight >= total * 0.005 &&
      r.left > frame.left + mx &&
      r.right < frame.right - mx &&
      r.top > frame.top + my &&
      r.bottom < frame.bottom - my,
  )
}

// Keeps the strokes of a signature and drops dust or specks far from them.
// Regions holding at least 2% of the ink weight are strokes. Smaller marks
// such as dots and accents stay when they lie close to the strokes.
export function signatureRegions(regions, width = Infinity, height = Infinity) {
  let total = 0
  for (const r of regions) total += r.weight
  const frames = regions.filter((r) =>
    isFrame(r, regions, total, width, height),
  )
  const pool =
    frames.length < regions.length
      ? regions.filter((r) => !frames.includes(r))
      : regions
  // Straight edges can join the strokes later, like an underline, if they are
  // close to them.
  const curved = pool.filter((r) => !isEdge(r, width, height))
  const seeds = curved.length ? curved : pool
  let heaviest = seeds[0],
    sum = 0
  for (const r of seeds) {
    sum += r.weight
    if (r.weight > heaviest.weight) heaviest = r
  }
  const keep = new Uint8Array(regions.length + 1)
  const box = {
    left: Infinity,
    right: -Infinity,
    top: Infinity,
    bottom: -Infinity,
  }
  const add = (r) => {
    keep[r.id] = 1
    box.left = Math.min(box.left, r.left)
    box.right = Math.max(box.right, r.right)
    box.top = Math.min(box.top, r.top)
    box.bottom = Math.max(box.bottom, r.bottom)
  }
  for (const r of seeds) if (r === heaviest || r.weight >= sum * 0.02) add(r)
  for (let pass = 0, changed = true; changed && pass < 10; pass++) {
    changed = false
    const reach = Math.max(
      12,
      (box.bottom - box.top + 1) * 0.25,
      (box.right - box.left + 1) * 0.04,
    )
    for (const r of pool) {
      if (
        keep[r.id] ||
        r.left > box.right + reach ||
        r.right < box.left - reach ||
        r.top > box.bottom + reach ||
        r.bottom < box.top - reach ||
        // A mark near the strokes never surrounds them.
        (r.left < box.left &&
          r.right > box.right &&
          r.top < box.top &&
          r.bottom > box.bottom)
      )
        continue
      add(r)
      changed = true
    }
  }
  return { keep, box }
}
