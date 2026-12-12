import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'
import { unzipSync } from 'fflate'
import { presets } from '../../src/presets.js'
import { tools } from '../../src/registry.js'

async function ready(page, path) {
  await page.goto(path)
  await page.locator('astro-island:not([ssr])').waitFor({ state: 'attached' })
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  )
}
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function sample(page, slug) {
  await ready(page, '/tools/' + slug + '/')
  await button(page, 'Try a sample').click()
  await page.locator('.file-row').first().waitFor()
}
async function exportFile(page) {
  await page.locator('.process-button').click()
  const pending = page.waitForEvent('download')
  await page.locator('a[download]').click()
  const download = await pending
  return readFile(await download.path())
}
test('all preset pages render their specific official instructions', async ({
  page,
}) => {
  await ready(page, '/presets/')
  await expect(page.locator('.preset-line')).toHaveCount(presets.length)
  for (const p of presets) {
    await ready(page, '/presets/' + p.id + '/')
    await expect(page.locator('.source a')).toHaveAttribute('href', p.source)
    await expect(page.locator('.settings select').first()).toHaveValue(p.id)
  }
})
test('browser-only processing works offline, including exact KB, PDF, password and ZIP', async ({
  page,
  context,
}) => {
  const unexpected = []
  context.on('request', (r) => {
    const u = new URL(r.url())
    if (
      r.method() !== 'GET' ||
      (u.protocol.startsWith('http') && u.hostname !== '127.0.0.1')
    )
      unexpected.push(r.url())
  })
  await ready(page, '/')
  await expect(page.locator('.tool-card')).toHaveCount(tools.length)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await context.setOffline(true)
  await sample(page, 'photo-resizer')
  await page.getByLabel('Minimum (KB)').fill('50')
  const jpeg = await exportFile(page)
  expect(jpeg.length).toBe(51200)
  expect(jpeg.subarray(6, 10).toString()).toBe('JFIF')
  await button(page, 'Add to pack').click()
  await button(page, 'Open ZIP tool').click()
  const zip = unzipSync(await exportFile(page))
  expect(Buffer.from(Object.values(zip)[0])).toEqual(jpeg)
  await sample(page, 'merge-pdf')
  await button(page, 'Move page 2 earlier').click()
  await button(page, 'Rotate page 1').click()
  const merged = await PDFDocument.load(await exportFile(page))
  expect(merged.getPageCount()).toBe(2)
  expect(merged.getPage(0).getRotation().angle).toBe(90)
  await sample(page, 'compress-pdf')
  await button(page, '200 KB').click()
  const small = await exportFile(page)
  expect(small.length).toBeLessThanOrEqual(204800)
  expect((await PDFDocument.load(small)).getPageCount()).toBe(1)
  await sample(page, 'pdf-password')
  await page.getByLabel('New password').fill('sample-test')
  await page.getByLabel('Confirm password').fill('sample-test')
  const protectedPdf = await exportFile(page)
  expect(protectedPdf.toString('latin1')).toContain('/Encrypt ')
  await page.locator('input[type=file]').setInputFiles({
    name: 'locked.pdf',
    mimeType: 'application/pdf',
    buffer: protectedPdf,
  })
  await expect(page.locator('.file-row')).toContainText('locked.pdf')
  await page.getByLabel('Operation').selectOption('unlock')
  await page.getByLabel('Current password', { exact: true }).fill('incorrect')
  await button(page, 'Unlock PDF').click()
  await expect(page.getByRole('alert')).toContainText(
    'Check the current password',
  )
  await expect(page.locator('a[download]')).toHaveCount(0)
  await page.getByLabel('Current password', { exact: true }).fill('sample-test')
  expect((await PDFDocument.load(await exportFile(page))).getPageCount()).toBe(
    1,
  )
  expect(unexpected).toEqual([])
})
test('phone layout supports the catalog, keyboard navigation, file transfer and automatic validation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await ready(page, '/')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360)
  await page.keyboard.press('Control+k')
  await page.keyboard.type('ibps csa xv')
  await page.keyboard.press('Enter')
  await button(page, 'Try a sample').click()
  await exportFile(page)
  await button(page, 'Check this file').click()
  await expect(page.locator('.output-panel')).toContainText(
    'File checks passed',
  )
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360)
})
test('resume analysis reads text, then redaction creates a new flattened page', async ({
  page,
}) => {
  await sample(page, 'ats-checker')
  await button(page, 'Compare resume').click()
  await expect(page.locator('.report')).toContainText('javascript')
  await sample(page, 'redactor')
  const frame = page.locator('.mask-frame')
  await frame.locator('img').evaluate((img) => img.decode())
  await frame.scrollIntoViewIfNeeded()
  const box = await frame.boundingBox()
  await page.mouse.move(box.x + 4, box.y + 5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.3)
  await page.mouse.up()
  const clean = await PDFDocument.load(await exportFile(page))
  expect(clean.getAuthor()).toBeUndefined()
  const resources = clean.getPage(0).node.Resources()
  expect(resources.toString()).toContain('/Image')
  expect(resources.toString()).not.toContain('Helvetica')
})

test('workspace recognizes pasted files by content and preserves names and favorites', async ({
  page,
}) => {
  await ready(page, '/')
  await button(page, 'Save Photo resizer to favorites').click()
  await page.reload()
  await expect(
    button(page, 'Remove Photo resizer from favorites'),
  ).toBeVisible()
  for (const event of ['paste', 'drop']) {
    await ready(page, '/')
    await page.evaluate((event) => {
      const data = new DataTransfer()
      const file = new File(
        [new Uint8Array([255, 216, 255, 224])],
        'mislabeled.pdf',
        { type: 'application/pdf' },
      )
      data.items.add(file)
      const init = { bubbles: true, cancelable: true }
      const input =
        event === 'paste'
          ? new ClipboardEvent('paste', { ...init, clipboardData: data })
          : new DragEvent('drop', { ...init, dataTransfer: data })
      document.querySelector('.intake').dispatchEvent(input)
    }, event)
    await expect(page.getByRole('dialog')).toContainText(
      'differs from its contents',
    )
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Photo resizer' })
      .click()
    await expect(page.locator('.file-row')).toContainText('mislabeled.pdf')
  }
})

test('image tools, bundling and metadata deliver usable outputs', async ({
  page,
}) => {
  for (const slug of [
    'signature-cleaner',
    'signature-stacker',
    'passport-photo',
    'declaration',
    'jpeg-converter',
    'name-date-stamp',
  ]) {
    await sample(page, slug)
    const bytes = await exportFile(page)
    expect(bytes.length).toBeGreaterThan(1000)
    expect(bytes[0]).toBe(slug === 'signature-cleaner' ? 137 : 255)
    const preview = page.getByAltText('Processed result')
    await preview.evaluate((img) => img.decode())
    expect(await preview.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)
  }
  await sample(page, 'images-to-pdf')
  const pdf = await PDFDocument.load(await exportFile(page))
  expect(pdf.getPageCount()).toBe(1)
  await sample(page, 'metadata')
  await button(page, 'Inspect PDF').click()
  await expect(page.locator('.report')).toContainText('Avery Shah')
})
