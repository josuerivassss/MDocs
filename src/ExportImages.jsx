import { useState } from 'react'
import { askCustom } from './Dialog.jsx'
import { loadImage, provideImage } from './remoteImages.js'

function ImageExportDialog({ sources, done }) {
  const [ready, setReady] = useState({})
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState({})
  const pick = async (src, file) => {
    if (!file) return
    setBusy((v) => ({ ...v, [src]: true }))
    setReady((v) => ({ ...v, [src]: false }))
    setErrors((v) => ({ ...v, [src]: '' }))
    try {
      await provideImage(src, file)
      setReady((v) => ({ ...v, [src]: true }))
    } catch {
      setErrors((v) => ({ ...v, [src]: 'Usa una imagen PNG, JPG, GIF, WebP o BMP de hasta 8 MB.' }))
    } finally {
      setBusy((v) => ({ ...v, [src]: false }))
    }
  }
  return <div className="dlg-form">
    <div className="dlg-t">Imágenes pendientes de exportar</div>
    <p>El navegador no pudo leer estas imágenes para incluirlas en el archivo. Selecciona el archivo original de cada una para continuar.</p>
    {sources.map((src, i) => <label className="fld" key={src}>
      <span>Imagen {i + 1} {ready[src] ? '· lista' : ''}</span>
      <small style={{ overflowWrap: 'anywhere' }}>{src.startsWith('data:') ? 'Imagen incrustada' : src.slice(0, 160)}</small>
      <input type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/bmp" onChange={(e) => pick(src, e.target.files?.[0])} />
      {errors[src] && <span className="err">{errors[src]}</span>}
    </label>)}
    <div className="dlg-b">
      <button onClick={() => done(false)}>Cancelar</button>
      <button disabled={!sources.every((src) => ready[src] && !busy[src])} onClick={() => done(true)}>Continuar</button>
    </div>
  </div>
}

export async function prepareExportImages(sources, ctx = {}) {
  const unique = Array.from(new Set(sources.filter(Boolean)))
  const images = new Map()
  const missing = []
  await Promise.all(unique.map(async (src) => {
    const image = await loadImage(src, ctx.room, ctx.key)
    if (image) images.set(src, image)
    else missing.push(src)
  }))
  if (missing.length) {
    if (!(await askCustom((done) => <ImageExportDialog sources={missing} done={done} />))) {
      throw new Error('Exportación cancelada para evitar un archivo sin imágenes.')
    }
    for (const src of missing) {
      const image = await loadImage(src, ctx.room, ctx.key)
      if (!image) throw new Error('No se pudo preparar una imagen para exportar.')
      images.set(src, image)
    }
  }
  return images
}
