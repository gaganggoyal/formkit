// Renders the PNG icons and the link preview image from public/icon.svg with
// Playwright's Chromium: node scripts/brand-assets.mjs
import { chromium } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const publicDir = new URL('../public/', import.meta.url)
const icon = await readFile(new URL('icon.svg', publicDir), 'utf8')
const fit = icon.replace('<svg ', '<svg style="display:block;width:100%;height:100%" ')
async function font(path) {
  return (
    'data:font/woff2;base64,' +
    (await readFile(require.resolve(path))).toString('base64')
  )
}
const sans = await font(
  '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
)
const mono = await font(
  '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2',
)

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
})
async function render(name, width, height, body, transparent = false) {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(
    `<!doctype html><style>
      @font-face { font-family: 'DM Sans'; src: url(${sans}); font-weight: 100 1000; }
      @font-face { font-family: 'Plex Mono'; src: url(${mono}); font-weight: 500; }
      html, body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; }
      body { background: ${transparent ? 'transparent' : '#8263ce'}; }
    </style>${body}`,
  )
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({
    path: new URL(name, publicDir).pathname,
    omitBackground: transparent,
  })
  await page.close()
  console.log('Wrote public/' + name)
}

// Browsers and install prompts show the rounded tile as it is.
for (const size of [192, 512])
  await render('app-icon-' + size + '.png', size, size, fit, true)
// iOS and Android crop their own shapes, so these fill the whole square.
// Maskable icons keep the mark inside the central safe zone.
await render('apple-touch-icon.png', 180, 180, fit)
await render(
  'app-icon-maskable-512.png',
  512,
  512,
  `<div style="padding:56px">${fit}</div>`,
)

const row = (label, spec) => `
  <div class="row"><div><b>${label}</b><small>${spec}</small></div><span>Prepare →</span></div>`
await render(
  'og-image.png',
  1200,
  630,
  `<style>
    body { background: #fcfcf9; font-family: 'DM Sans'; color: #25272b; display: flex;
      align-items: center; gap: 56px; padding: 0 72px; box-sizing: border-box; }
    .text { flex: 1; }
    .brand { display: flex; align-items: center; gap: 18px; font-size: 44px;
      font-weight: 780; letter-spacing: -2.4px; }
    .brand i { width: 72px; height: 72px; }
    .brand b { font-weight: 460; }
    h1 { font-size: 64px; line-height: 1.04; letter-spacing: -3px; font-weight: 650;
      margin: 44px 0 20px; }
    h1 em { color: #9271bf; font-style: normal; }
    p { font-size: 26px; line-height: 1.45; color: #64676c; margin: 0; }
    .domain { font-family: 'Plex Mono'; font-size: 22px; color: #69529c; margin-top: 40px; }
    .card { width: 430px; background: #fff; border: 1px solid #ddded9; border-radius: 18px;
      box-shadow: 0 18px 40px #2a1f3a18; overflow: hidden; }
    .card header { padding: 22px 26px; font-size: 21px; font-weight: 650;
      border-bottom: 1px solid #ddded9; background: #f6f6f1; }
    .card header span { color: #64676c; font-weight: 500; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 18px 26px; border-bottom: 1px solid #ecece6; }
    .row:last-child { border-bottom: 0; }
    .row b { display: block; font-size: 21px; font-weight: 650; }
    .row small { font-size: 16px; color: #64676c; }
    .row span { background: #302d35; color: #fff; font-size: 15px; font-weight: 600;
      border-radius: 8px; padding: 9px 12px; white-space: nowrap; }
  </style>
  <div class="text">
    <div class="brand"><i>${fit}</i><span>PhotoSize<b>KB</b></span></div>
    <h1>Resize photos and signatures to the exact KB<em>.</em></h1>
    <p>Sizes for exam, job, and visa forms. Your files never leave your device.</p>
    <div class="domain">photosizekb.com</div>
  </div>
  <div class="card">
    <header>Applying for <span>· IBPS PO XVI</span></header>
    ${row('Photograph', 'JPEG · 20–50 KB · 200 × 230 px')}
    ${row('Signature', 'JPEG · 10–20 KB · 140 × 60 px')}
    ${row('Thumb impression', 'JPEG · 20–50 KB · 240 × 240 px')}
    ${row('Declaration', 'JPEG · 50–100 KB · 800 × 400 px')}
  </div>`,
)
await browser.close()
