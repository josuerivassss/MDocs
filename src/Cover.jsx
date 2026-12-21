import { useState } from 'react'
import { ArrowUp, ArrowDown, Trash2, Type, ImagePlus, RefreshCw, Bold, Italic, RotateCcw } from 'lucide-react'
import { uid, safeImg, coverPos, blockPos, coverStyle, FONTS, PRESETS, coverText } from './store.js'

const fields = [
  ['institucion', 'Institución'],
  ['tipo', 'Tipo de documento'],
  ['titulo', 'Título'],
  ['subtitulo', 'Subtítulo'],
  ['autores', 'Autores'],
  ['version', 'Versión y fecha']
]

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export function CoverSheet({ m, bl, zoom = 1, onMove, onResize }) {
  const [drag, setDrag] = useState(null)
  const [resize, setResize] = useState(null)
  const resizeDown = (id, p) => (e) => {
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const font = parseFloat(getComputedStyle(e.currentTarget.parentElement).fontSize) || 16
    const height = e.currentTarget.parentElement.getBoundingClientRect().height / zoom
    setResize({ id, sx: e.clientX, sy: e.clientY, w0: p.w, h0: height, font, x: p.x, y: p.y, w: p.w, h: height })
  }
  const resizeMove = (e) => {
    if (!resize) return
    setResize({ ...resize, w: clamp(resize.w0 + (e.clientX - resize.sx) / zoom, 30, 816), h: clamp(resize.h0 + (e.clientY - resize.sy) / zoom, 10, 1056) })
  }
  const resizeUp = (e) => {
    e.stopPropagation()
    if (!resize) return
    onResize(resize.id, { x: resize.x, y: resize.y, w: Math.round(resize.w), h: Math.round(resize.h), font: clamp(resize.font * resize.w / resize.w0, 8, 128) })
    setResize(null)
  }
  const down = (id, p) => (e) => {
    if (!onMove) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ id, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y, x: p.x, y: p.y, w: p.w })
  }
  const move = (e) => {
    if (!drag) return
    setDrag({
      ...drag,
      x: clamp(drag.ox + (e.clientX - drag.sx) / zoom, 20 - drag.w, 796),
      y: clamp(drag.oy + (e.clientY - drag.sy) / zoom, 0, 1036)
    })
  }
  const up = () => {
    if (!drag) return
    onMove(drag.id, { x: Math.round(drag.x), y: Math.round(drag.y) })
    setDrag(null)
  }
  const box = (id, p, cls, extra, children) => {
    const q = resize && resize.id === id ? { ...p, w: resize.w } : drag && drag.id === id ? { ...p, x: drag.x, y: drag.y } : p
    const scale = resize && resize.id === id && cls !== 'cv-img' ? { fontSize: resize.font * resize.w / resize.w0 } : {}
    return (
      <div
        key={id}
        className={'cv-el ' + cls + (onMove ? ' mv' : '')}
        style={{ left: q.x, top: q.y, width: q.w, textAlign: q.align, ...extra, ...scale }}
        onPointerDown={down(id, p)}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {resize && resize.id === id && cls === 'cv-img' ? <img src={bl[id].src} alt="" style={{ width: '100%', height: resize.h }} /> : children}
        {onResize && <span className="cv-resize" title="Arrastra para cambiar el tamaño" onPointerDown={resizeDown(id, p)} onPointerMove={resizeMove} onPointerUp={resizeUp} onPointerCancel={() => setResize(null)} />}
      </div>
    )
  }
  const P = (k) => coverPos(m, k)
  const sty = (k) => {
    const s = coverStyle(m, k)
    return {
      fontFamily: s.font || undefined,
      fontSize: s.size ? s.size + 'pt' : undefined,
      fontWeight: s.bold ? 700 : 400,
      fontStyle: s.italic ? 'italic' : 'normal',
      color: s.color || undefined
    }
  }
  return (
    <section className='sheet cover'>
      {box('institucion', P('institucion'), 'cv-inst', sty('institucion'), coverText(m.institucion))}
      {box('tipo', P('tipo'), 'cv-tipo', sty('tipo'), coverText(m.tipo))}
      {box('titulo', P('titulo'), 'cv-title', sty('titulo'), coverText(m.titulo))}
      {box('subtitulo', P('subtitulo'), 'cv-sub', sty('subtitulo'), coverText(m.subtitulo))}
      {box('autores', P('autores'), 'cv-foot', sty('autores'), coverText(m.autores))}
      {box('version', P('version'), 'cv-foot', sty('version'), coverText('Versión ' + m.version + ' · ' + m.fecha))}
      {bl.map((b, i) => {
        if (b.kind !== 'txt' && !safeImg(b.src)) return null
        const p = blockPos(b, i)
        if (b.kind === 'txt') {
          const st = { fontSize: clamp(Number(b.size) || 16, 6, 96) + 'px', fontWeight: b.bold ? 700 : 400 }
          return box(i, p, 'cv-txt', st, coverText(b.text))
        }
        const img = (
          <img
            src={b.src}
            alt=''
            draggable={false}
            style={{ width: '100%', height: clamp(Number(b.h) || p.w, 5, 1056), opacity: clamp(Number(b.opacity) || 1, 0.05, 1), display: 'block' }}
          />
        )
        return box(i, p, 'cv-img', { zIndex: b.z < 0 ? -1 : 1 }, img)
      })}
    </section>
  )
}

const Num = ({ v, on, t, w = 62 }) => (
  <input type='number' title={t} style={{ width: w }} value={v} onChange={(e) => on(Number(e.target.value))} />
)

const AlignSelect = ({ value, onChange, label = 'Alineación' }) => (
  <select className='align-select' title={label} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
    <option value='left'>Izquierda</option>
    <option value='right'>Derecha</option>
    <option value='center'>Centro</option>
    <option value='justify'>Justificado</option>
  </select>
)

const preset = (p, v) => {
  const [y, a] = PRESETS[v]
  const x = a === 'left' ? 96 : a === 'right' ? 720 - p.w : (816 - p.w) / 2
  return { x: Math.round(x), y, align: a }
}

const PosRow = ({ p, on, width }) => (
  <div className='row'>
    <select value='' onChange={(e) => e.target.value && on(preset(p, e.target.value))}>
      <option value=''>Ubicar…</option>
      {Object.keys(PRESETS).map((k) => (
        <option key={k} value={k}>
          {k}
        </option>
      ))}
    </select>
    <Num t='X (px)' v={Math.round(p.x)} on={(v) => on({ x: v })} />
    <Num t='Y (px)' v={Math.round(p.y)} on={(v) => on({ y: v })} />
    {width && (
      <>
        <Num t='Ancho (px)' v={Math.round(p.w)} on={(v) => on({ w: v })} />
        <AlignSelect value={p.align} onChange={(align) => on({ align })} label='Alineación del texto' />
      </>
    )}
  </div>
)

const StyleRow = ({ s, on, reset }) => (
  <div className='row'>
    <select title='Fuente' value={s.font} onChange={(e) => on({ font: e.target.value })}>
      <option value=''>Fuente predeterminada</option>
      {FONTS.map((f) => (
        <option key={f} value={f}>
          {f.split(',')[0]}
        </option>
      ))}
    </select>
    <Num t='Tamaño en pt (0 = predeterminado)' v={s.size} on={(v) => on({ size: v })} w={56} />
    <button className={'tg' + (s.bold ? ' on' : '')} title='Negrita' onClick={() => on({ bold: !s.bold })}>
      <Bold size={14} />
    </button>
    <button className={'tg' + (s.italic ? ' on' : '')} title='Cursiva' onClick={() => on({ italic: !s.italic })}>
      <Italic size={14} />
    </button>
    <input type='color' title='Color' value={s.color || '#000000'} onChange={(e) => on({ color: e.target.value })} />
    <button title='Restablecer estilo' onClick={reset}>
      <RotateCcw size={14} />
    </button>
  </div>
)

export function CoverPanel({ S, m, bl }) {
  const [tab, setTab] = useState('datos')
  const set = (k, v) => S.meta.set(k, v)
  const setPos = (k, patch) => S.meta.set('pos_' + k, { ...coverPos(m, k), ...patch })
  const setSty = (k, patch) => S.meta.set('sty_' + k, { ...coverStyle(m, k), ...patch })
  const upd = (i, p) =>
    S.doc.transact(() => {
      S.blocks.delete(i, 1)
      S.blocks.insert(i, [{ ...bl[i], ...p }])
    })
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= bl.length) return
    S.doc.transact(() => {
      S.blocks.delete(i, 1)
      S.blocks.insert(j, [bl[i]])
    })
  }
  const addText = () =>
    S.blocks.push([{ id: uid(), kind: 'txt', text: 'Nuevo texto', align: 'center', size: 16, bold: false }])
  const addImage = (f) => {
    if (!f || f.size > 1e6) return
    const r = new FileReader()
    r.onload = () =>
      S.blocks.push([{ id: uid(), kind: 'img', src: r.result, w: 120, h: 120, mode: 'free', opacity: 1, z: 1 }])
    r.readAsDataURL(f)
  }
  const field = (cls, label, k, alignKey = k) => (
    <label className={'fld ' + cls}>
      <span>{label}</span>
      <div className='row nogap'>
        <input value={m[k] || ''} onChange={(e) => set(k, e.target.value)} />
        {alignKey && <AlignSelect value={coverPos(m, alignKey).align} onChange={(align) => setPos(alignKey, { align })} label={'Alineación de ' + label.toLowerCase()} />}
      </div>
    </label>
  )
  const today = () => new Date().toLocaleDateString('en-CA')
  return (
    <div className='cover-panel'>
      <div className='seg'>
        <button className={tab === 'datos' ? 'on' : ''} onClick={() => setTab('datos')}>
          Datos
        </button>
        <button className={tab === 'estilo' ? 'on' : ''} onClick={() => setTab('estilo')}>
          Posición y estilo
        </button>
        <button className={tab === 'bloques' ? 'on' : ''} onClick={() => setTab('bloques')}>
          Textos e imágenes
        </button>
      </div>
      {tab === 'datos' && (
        <>
          <div className='fgrid'>
            {field('s6', 'Institución', 'institucion')}
            {field('s6', 'Título', 'titulo')}
            {field('s6', 'Subtítulo', 'subtitulo')}
            {field('s3', 'Tipo de documento', 'tipo')}
            {field('s3', 'Autores', 'autores')}
            {field('s2', 'Versión', 'version', null)}
            <div className='fld s4'>
              <span>Fecha</span>
              <div className='row nogap'>
                <input value={m.fecha || ''} onChange={(e) => set('fecha', e.target.value)} />
                <button title='Poner la fecha de hoy' onClick={() => set('fecha', today())}>
                  <RefreshCw size={14} />
                </button>
                <AlignSelect value={coverPos(m, 'version').align} onChange={(align) => setPos('version', { align })} label='Alineación de versión y fecha' />
              </div>
            </div>
            {field('s6', 'Texto del pie de página', 'pie', null)}
          </div>
          <label className='row'>
            <input type='checkbox' checked={!!m.numeracion} onChange={(e) => set('numeracion', e.target.checked)} />
            Numeración automática de páginas
          </label>
        </>
      )}
      {tab === 'estilo' && (
        <>
          <p className='mu small'>También puedes arrastrar cada elemento directamente en la hoja de portada.</p>
          {fields.map(([k, l]) => (
            <div className='el-card' key={k}>
              <b>{l}</b>
              <PosRow p={coverPos(m, k)} on={(patch) => setPos(k, patch)} width />
              <StyleRow s={coverStyle(m, k)} on={(patch) => setSty(k, patch)} reset={() => S.meta.delete('sty_' + k)} />
            </div>
          ))}
        </>
      )}
      {tab === 'bloques' && (
        <>
          <div className='row'>
            <button title='Agregar bloque de texto' onClick={addText}>
              <Type size={16} /> Texto
            </button>
            <label className='btn' title='Subir imagen (máximo 1 MB)'>
              <ImagePlus size={16} /> Imagen
              <input type='file' accept='image/png,image/jpeg,image/gif' hidden onChange={(e) => addImage(e.target.files[0])} />
            </label>
          </div>
          {bl.length === 0 && <p className='mu small'>Aún no hay textos ni imágenes adicionales en la portada.</p>}
          {bl.map((b, i) => (
            <div className='el-card' key={b.id}>
              <div className='row'>
                <b>{b.kind === 'txt' ? 'Texto' : 'Imagen'}</b>
                <button title='Subir' onClick={() => move(i, -1)}>
                  <ArrowUp size={14} />
                </button>
                <button title='Bajar' onClick={() => move(i, 1)}>
                  <ArrowDown size={14} />
                </button>
                <button title='Eliminar' onClick={() => S.blocks.delete(i, 1)}>
                  <Trash2 size={14} />
                </button>
              </div>
              <PosRow p={blockPos(b, i)} on={(patch) => upd(i, { ...patch, mode: 'free' })} width={b.kind === 'txt'} />
              {b.kind === 'txt' ? (
                <div className='row'>
                  <input value={b.text} onChange={(e) => upd(i, { text: e.target.value })} />
                  <Num t='Tamaño (px)' v={b.size} on={(v) => upd(i, { size: v })} />
                  <label className='row'>
                    <input type='checkbox' checked={!!b.bold} onChange={(e) => upd(i, { bold: e.target.checked })} />
                    Negrita
                  </label>
                </div>
              ) : (
                <div className='row'>
                  <Num t='Ancho (px)' v={b.w} on={(v) => upd(i, { w: v })} />
                  <Num t='Alto (px)' v={b.h} on={(v) => upd(i, { h: v })} />
                  <select value={b.z} onChange={(e) => upd(i, { z: Number(e.target.value) })}>
                    <option value={1}>Al frente</option>
                    <option value={-1}>Detrás</option>
                  </select>
                  <input type='range' min='0.1' max='1' step='0.05' value={b.opacity} onChange={(e) => upd(i, { opacity: Number(e.target.value) })} />
                </div>
              )}
            </div>
          ))}
        <
/>
      )}
    </div>
  )
}
