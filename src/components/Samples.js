import { canvas, encode } from '../engine/files.js'
import { signaturePath } from './ToolArt.jsx'
async function imageSample(path, name) {
  const image = new Image()
  image.src = '/art/' + path
  await image.decode()
  const page = canvas(image.width, image.height)
  page.getContext('2d').drawImage(image, 0, 0)
  return new File([await encode(page, 'image/jpeg', 0.94)], name, {
    type: 'image/jpeg',
  })
}
async function signature(index) {
  const page = canvas(650, 320),
    ctx = page.getContext('2d'),
    grad = ctx.createLinearGradient(0, 0, 650, 220)
  grad.addColorStop(0, '#bebaa8')
  grad.addColorStop(1, '#f8f4e8')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 650, 320)
  ctx.translate(65, 62 + index * 4)
  ctx.rotate(index * -0.02)
  ctx.scale(3.4, 3.4)
  ctx.strokeStyle = '#292725'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.stroke(new Path2D(signaturePath))
  return new File(
    [await encode(page, 'image/jpeg', 0.94)],
    'signature-' + (index + 1) + '.jpg',
    { type: 'image/jpeg' },
  )
}
export const sampleJob =
  'Looking for a product designer with Figma, user research, prototyping, interaction design, accessibility, HTML, CSS, and JavaScript.'
async function pdfSample(title, scan = false) {
  const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  pdf.setTitle(title + ' sample')
  pdf.setAuthor('Avery Shah')
  pdf.setSubject('Sample application')
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const page = pdf.addPage([540, 720])
  const line = (text, y, size = 13, heading = false) =>
    page.drawText(text, {
      x: 45,
      y,
      size,
      font: heading ? bold : undefined,
      color: rgb(0.16, 0.2, 0.26),
    })
  line('Avery Shah', 650, 28, true)
  line('Product designer', 620, 16)
  line('avery@example.org    |    +1 202 555 0148', 585)
  line(title === 'Resume' ? 'Experience' : title, 510, 18, true)
  line('2023 - Present    /    Product Designer', 470)
  line('User research, prototyping and interaction design.', 441)
  line('Skills', 360, 18, true)
  line('Figma, HTML, CSS, accessibility and illustration.', 321)
  line('Education', 250, 18, true)
  line('Bachelor of Design, 2023', 210)
  if (scan) {
    const image = await imageSample('alpine-sample.jpg', 'alpine.jpg')
    const picture = await pdf.embedJpg(await image.arrayBuffer())
    page.drawImage(picture, { x: 42, y: 48, width: 456, height: 300 })
  }
  return new File([await pdf.save()], title.toLowerCase() + '.pdf', {
    type: 'application/pdf',
  })
}
export async function demoFiles(tool, preset) {
  const slug = tool.slug
  if (slug === 'merge-pdf')
    return Promise.all([pdfSample('Application'), pdfSample('Certificate')])
  if (slug === 'packager')
    return Promise.all([
      imageSample('portrait.jpg', 'photo.jpg'),
      signature(0),
      pdfSample('Certificate'),
    ])
  if (tool.pdf || slug === 'redactor' || preset?.format === 'PDF')
    return [
      await pdfSample(
        slug === 'compress-pdf' ? 'Certificate' : 'Resume',
        slug === 'compress-pdf' || preset?.format === 'PDF',
      ),
    ]
  if (slug === 'triple-signature-maker') return Promise.all([0, 1, 2].map(signature))
  if (slug === 'signature-cleaner' || preset?.label === 'Signature')
    return [await signature(0)]
  if (slug === 'declaration') {
    const page = canvas(1200, 720),
      ctx = page.getContext('2d')
    ctx.fillStyle = '#fffcf2'
    ctx.fillRect(0, 0, 1200, 720)
    ctx.translate(100, 180)
    ctx.rotate(-0.05)
    ctx.font = 'italic 43px Georgia,serif'
    ctx.fillStyle = '#23293e'
    ;[
      'I declare that the information given in my',
      'application is true to the best of my knowledge.',
      'I have checked the enclosed documents.',
      'Avery Shah',
    ].forEach((t, i) => ctx.fillText(t, 0, i * 110, 1020))
    return [
      new File([await encode(page, 'image/jpeg', 0.9)], 'declaration.jpg', {
        type: 'image/jpeg',
      }),
    ]
  }
  if (['jpeg-converter', 'images-to-pdf'].includes(slug))
    return [await imageSample('alpine-sample.jpg', 'alpine-sample.jpg')]
  return [await imageSample('portrait.jpg', 'photo.jpg')]
}
