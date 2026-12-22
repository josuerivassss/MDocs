import { toJpeg } from 'html-to-image'
import { dataUrl } from './remoteImages.js'
import { prepareExportImages } from './ExportImages.jsx'

export async function exportPdf(root, name, ctx = {}, progress = () => {}) {
  const sheets = Array.from(root.querySelectorAll('.sheet'))
  if (!sheets.length) throw new Error('No hay hojas para exportar')
  const images = await prepareExportImages(Array.from(root.querySelectorAll('img')).map((im) => im.getAttribute('src')), ctx)
  const { jsPDF } = await import('jspdf')
  const holder = document.createElement('div')
  holder.className = 'capture'
  holder.style.cssText = 'position:fixed;left:-20000px;top:0;'
  Array.from(root.style).forEach((n) => {
    if (n.startsWith('--')) holder.style.setProperty(n, root.style.getPropertyValue(n))
  })
  document.body.appendChild(holder)
  let pdf = null
  let missing = 0
  try {
    for (let i = 0; i < sheets.length; i++) {
      progress(i + 1, sheets.length)
      const node = sheets[i].cloneNode(true)
      holder.appendChild(node)
      const land = node.classList.contains('land')
      for (const im of node.querySelectorAll('img')) {
        const image = images.get(im.getAttribute('src') || '')
        if (image) {
          im.setAttribute('src', dataUrl(image))
          await im.decode()
        }
      }
      const jpg = await toJpeg(node, { pixelRatio: 2, quality: 0.92, backgroundColor: '#ffffff', skipFonts: true, cacheBust: false })
      const orientation = land ? 'landscape' : 'portrait'
      if (!pdf) pdf = new jsPDF({ unit: 'in', format: [8.5, 11], orientation, compress: true })
      else pdf.addPage([8.5, 11], orientation)
      pdf.addImage(jpg, 'JPEG', 0, 0, land ? 11 : 8.5, land ? 8.5 : 11)
      holder.removeChild(node)
      await new Promise((r) => setTimeout(r, 0))
    }
  } finally {
    document.body.removeChild(holder)
  }
  pdf.save(name + '.pdf')
  return { missing }
}
