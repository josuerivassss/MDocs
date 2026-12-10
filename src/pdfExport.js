import { toJpeg } from 'html-to-image'
import { loadImage, dataUrl } from './remoteImages.js'

const PLACE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

export async function exportPdf(root, name, ctx = {}, progress = () => {}) {
  const sheets = Array.from(root.querySelectorAll('.sheet'))
  if (!sheets.length) throw new Error('No hay hojas para exportar')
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
      await Promise.all(
        Array.from(node.querySelectorAll('img')).map(async (im) => {
          const src = im.getAttribute('src') || ''
          if (src.startsWith('data:')) return
          const r = src.startsWith('https://') ? await loadImage(src, ctx.room, ctx.key) : null
          if (r) im.setAttribute('src', dataUrl(r))
          else {
            im.setAttribute('src', PLACE)
            missing++
          }
        })
      )
      const jpg = await toJpeg(node, { pixelRatio: 2, quality: 0.92, backgroundColor: '#ffffff', skipFonts: true, cacheBust: false, imagePlaceholder: PLACE })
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
