import { useEffect, useState } from 'react'
import { NL } from './store.js'
import { imageInfo, uploadImage } from './images.js'
import { parseTemplate } from './docTemplate.js'

const Row = ({ label, children }) => (
  <label className='fld'>
    <span>{label}</span>
    {children}
  </label>
)

const Buttons = ({ done, ok, disabled }) => (
  <div className='dlg-b'>
    <button type='button' onClick={() => done(null)}>
      Cancelar
    </button>
    <button type='submit' className='primary' disabled={disabled}>
      {ok}
    </button>
  </div>
)

export function TocDialog({ done }) {
  const [title, setTitle] = useState('Contenido')
  const [pages, setPages] = useState(true)
  const [leader, setLeader] = useState('puntos')
  const [levels, setLevels] = useState(3)
  const clean = title.split(',').join(' ').split(']').join('').trim()
  const code = '[TOC' + (clean ? ' ' + clean : '') + (pages ? ', páginas, relleno=' + leader : '') + (levels < 4 ? ', niveles=' + levels : '') + ']'
  return (
    <form
      className='dlg-form'
      onSubmit={(e) => {
        e.preventDefault()
        done(code)
      }}
    >
      <div className='dlg-t'>Insertar índice</div>
      <Row label='Título del índice (opcional)'>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
      </Row>
      <label className='row'>
        <input type='checkbox' checked={pages} onChange={(e) => setPages(e.target.checked)} /> Mostrar números de página
      </label>
      <div className='fgrid'>
        <div className='s3'>
          <Row label='Relleno hasta el número'>
            <select disabled={!pages} value={leader} onChange={(e) => setLeader(e.target.value)}>
              <option value='puntos'>Puntos ........</option>
              <option value='guiones'>Guiones - - - -</option>
              <option value='linea'>Línea continua</option>
              <option value='ninguno'>Ninguno</option>
            </select>
          </Row>
        </div>
        <div className='s3'>
          <Row label='Niveles de título'>
            <select value={levels} onChange={(e) => setLevels(Number(e.target.value))}>
              <option value={1}>Solo nivel 1</option>
              <option value={2}>Hasta nivel 2</option>
              <option value={3}>Hasta nivel 3</option>
              <option value={4}>Hasta nivel 4</option>
            </select>
          </Row>
        </div>
      </div>
      <p className='mu small'>
        Se insertará: <code>{code}</code>
      </p>
      <p className='mu small'>
        Parámetros: un título, <code>páginas</code>, <code>relleno=puntos|guiones|linea|ninguno</code> y <code>niveles=1..4</code>, separados por comas.
        En Word el relleno siempre es de puntos, y el índice se actualiza al abrir el archivo.
      </p>
      <Buttons done={done} ok='Insertar' />
    </form>
  )
}

export function TableDialog({ done }) {
  const [rows, setRows] = useState(3)
  const [cols, setCols] = useState(3)
  const [head, setHead] = useState(true)
  const [uneven, setUneven] = useState(false)
  const [hov, setHov] = useState(null)
  const n = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || lo))
  const build = () => {
    const r = n(rows, 1, 40)
    const c = n(cols, 1, 12)
    const bar = (a) => '| ' + a.join(' | ') + ' |'
    const names = Array.from({ length: c }, (_, i) => (head ? 'Columna ' + (i + 1) : ' '))
    const blank = Array.from({ length: c }, () => ' ')
    const sep = Array.from({ length: c }, () => '---')
    const body = Array.from({ length: Math.max(0, r - 1) }, () => bar(blank))
    if (uneven && !head) return '```tabla' + NL + Array.from({ length: r }, () => bar(blank)).join(NL) + NL + '```'
    const lines = [bar(names), bar(sep), ...body].join(NL)
    return uneven ? '```tabla' + NL + lines + NL + '```' : lines
  }
  const shown = hov ? hov : [rows, cols]
  return (
    <form
      className='dlg-form'
      onSubmit={(e) => {
        e.preventDefault()
        done(build())
      }}
    >
      <div className='dlg-t'>Insertar tabla</div>
      <div className='tp-wrap'>
        <div className='tp' onMouseLeave={() => setHov(null)}>
          {Array.from({ length: 64 }, (_, i) => {
            const r = Math.floor(i / 8) + 1
            const c = (i % 8) + 1
            const on = r <= shown[0] && c <= shown[1]
            return (
              <i
                key={i}
                className={on ? 'on' : ''}
                onMouseEnter={() => setHov([r, c])}
                onClick={() => {
                  setRows(r)
                  setCols(c)
                }}
              />
            )
          })}
        </div>
        <div className='fgrid tp-in'>
          <div className='s3'>
            <Row label='Filas'>
              <input type='number' min='1' max='40' value={rows} onChange={(e) => setRows(e.target.value)} />
            </Row>
          </div>
          <div className='s3'>
            <Row label='Columnas'>
              <input type='number' min='1' max='12' value={cols} onChange={(e) => setCols(e.target.value)} />
            </Row>
          </div>
          <div className='s6 mu small'>
            Elige con el mouse en la cuadrícula o escribe los números. Vista: {shown[0]} × {shown[1]} (filas × columnas).
          </div>
        </div>
      </div>
      <label className='row'>
        <input type='checkbox' checked={head} onChange={(e) => setHead(e.target.checked)} /> Con fila de encabezado
      </label>
      <label className='row'>
        <input type='checkbox' checked={uneven} onChange={(e) => setUneven(e.target.checked)} /> Permitir filas con distinto número de celdas (bloque tabla)
      </label>
      <Buttons done={done} ok='Insertar' />
    </form>
  )
}

const cleanAlt = (s) => s.split('[').join('').split(']').join('').split(NL).join(' ').trim() || 'imagen'

export function ImageDialog({ done, room, keyStr }) {
  const [tab, setTab] = useState('url')
  const [url, setUrl] = useState('')
  const [alt, setAlt] = useState('')
  const [file, setFile] = useState(null)
  const [info, setInfo] = useState(undefined)
  const [w, setW] = useState('')
  const [h, setH] = useState('')
  const [cap, setCap] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const okDim = (v) => (/^[0-9]+(px|%)?$/.test(v.trim()) ? v.trim().replace('px', '') : '')
  const extra = () => ({ w: okDim(w), h: okDim(h), cap: cap.trim() })
  useEffect(() => {
    imageInfo().then(setInfo)
  }, [])
  const pick = (f) => {
    setErr('')
    setFile(null)
    if (!f) return
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(f.type)) return setErr('Formato no permitido. Usa PNG, JPG, WebP o GIF.')
    if (f.size > 5e6) return setErr('La imagen supera los 5 MB.')
    setFile(f)
  }
  const canUpload = info && info.enabled
  const ready = tab === 'url' ? url.startsWith('https://') : !!file && canUpload
  const submit = async (e) => {
    e.preventDefault()
    if (!ready || busy) return
    if (tab === 'url') return done({ url, alt: cleanAlt(alt), ...extra() })
    setBusy(true)
    setErr('')
    try {
      done({ url: await uploadImage(file, room, keyStr), alt: cleanAlt(alt || file.name), ...extra() })
    } catch (x) {
      setErr(x.message)
      setBusy(false)
    }
  }
  return (
    <form className='dlg-form' onSubmit={submit}>
      <div className='dlg-t'>Insertar imagen</div>
      <div className='seg'>
        <button type='button' className={tab === 'url' ? 'on' : ''} onClick={() => setTab('url')}>
          Desde una URL
        </button>
        <button type='button' className={tab === 'file' ? 'on' : ''} onClick={() => setTab('file')}>
          Subir un archivo
        </button>
      </div>
      {tab === 'url' ? (
        <Row label='Dirección de la imagen (https)'>
          <input autoFocus placeholder='https://' value={url} onChange={(e) => setUrl(e.target.value)} />
        </Row>
      ) : canUpload ? (
        <>
          <Row label='Archivo (PNG, JPG, WebP o GIF, máximo 5 MB)'>
            <input type='file' accept='image/png,image/jpeg,image/webp,image/gif' onChange={(e) => pick(e.target.files[0])} />
          </Row>
          <p className='note'>
            Esta imagen se almacenará en <b>{info.storage}</b> por <b>{info.retention}</b>. Asegúrate de guardarla tú también de forma local. Quien tenga el enlace podrá verla,
            aunque MDocs no la publica en ningún listado. Es un servicio de terceros: no subas imágenes confidenciales. Por seguridad, el servidor vuelve a codificar la imagen y
            descarta cualquier dato oculto.
          </p>
        </>
      ) : (
        <p className='note'>{info === undefined ? 'Comprobando el almacenamiento…' : 'La subida de archivos no está configurada en este servidor. Usa una URL.'}</p>
      )}
      <div className='fgrid'>
        <div className='s2'>
          <Row label='Ancho (opcional)'>
            <input placeholder='300 o 50%' value={w} onChange={(e) => setW(e.target.value)} />
          </Row>
        </div>
        <div className='s2'>
          <Row label='Alto (opcional)'>
            <input placeholder='200' value={h} onChange={(e) => setH(e.target.value)} />
          </Row>
        </div>
        <div className='s6'>
          <Row label='Pie de imagen (opcional)'>
            <input placeholder='Texto que aparecerá debajo de la imagen' value={cap} onChange={(e) => setCap(e.target.value)} />
          </Row>
        </div>
      </div>
      <p className='mu small'>Ancho y alto en píxeles; el ancho también acepta porcentaje. Con uno solo, el otro se calcula.</p>
      <Row label='Texto alternativo (descripción)'>
        <input value={alt} onChange={(e) => setAlt(e.target.value)} />
      </Row>
      {err && <p className='err'>{err}</p>}
      <div className='dlg-b'>
        <button type='button' onClick={() => done(null)}>
          Cancelar
        </button>
        <button type='submit' className='primary' disabled={!ready || busy}>
          {busy ? (
            <>
              <span className='spin' /> Subiendo…
            </>
          ) : (
            'Insertar'
          )}
        </button>
      </div>
    </form>
  )
}

const PART_LABELS = {
  portadaDiseno: ['Diseño de la portada', 'Posición y estilo de cada elemento, y los textos e imágenes adicionales.'],
  portadaTextos: ['Textos de la portada', 'Institución, tipo, título, subtítulo, autores, versión y fecha.'],
  estilo: ['Estilo general', 'Fuentes, tamaños, formato de tablas y encabezado de página.'],
  pie: ['Pie de página y numeración', 'Texto del pie y numeración automática.'],
  variables: ['Variables', 'Los valores que se usan con @var(nombre).']
}

const Checks = ({ keys, parts, setParts, extra = {} }) => (
  <div className='chk-list'>
    {keys.map((k) => (
      <label key={k}>
        <input type='checkbox' checked={!!parts[k]} onChange={(e) => setParts({ ...parts, [k]: e.target.checked })} />
        <span>
          <b>{PART_LABELS[k][0]}</b>
          <small>
            {PART_LABELS[k][1]} {extra[k] || ''}
          </small>
        </span>
      </label>
    ))}
  </div>
)

export function TemplateExportDialog({ done, info }) {
  const [parts, setParts] = useState({ portadaDiseno: true, portadaTextos: true, estilo: true, pie: true, variables: false })
  const [name, setName] = useState('mi-plantilla')
  const clean = name.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'plantilla'
  const any = Object.values(parts).some(Boolean)
  const extra = {
    portadaDiseno: `Ahora tiene ${info.bloques} elemento(s) adicional(es), ${info.imagenes} imagen(es) (se guardan dentro del archivo).`,
    variables: `Ahora hay ${info.variables}.`
  }
  return (
    <form
      className='dlg-form'
      onSubmit={(e) => {
        e.preventDefault()
        if (any) done({ parts, name: clean })
      }}
    >
      <div className='dlg-t'>Guardar plantilla de estilo y portada</div>
      <p className='mu small'>La plantilla no incluye el contenido del documento (texto, tablas ni diagramas), solo lo que elijas aquí.</p>
      <Checks keys={Object.keys(PART_LABELS)} parts={parts} setParts={setParts} extra={extra} />
      <Row label='Nombre del archivo'>
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </Row>
      <p className='mu small'>
        Se descargará como <code>{clean}.mdocs-plantilla.json</code>
      </p>
      <Buttons done={done} ok='Guardar' disabled={!any} />
    </form>
  )
}

export function TemplateImportDialog({ done }) {
  const [tpl, setTpl] = useState(null)
  const [parts, setParts] = useState({})
  const [err, setErr] = useState('')
  const pick = async (f) => {
    setErr('')
    setTpl(null)
    if (!f) return
    if (f.size > 8e6) return setErr('El archivo supera los 8 MB.')
    try {
      const t = parseTemplate(await f.text())
      setTpl(t)
      setParts(Object.fromEntries(Object.keys(t).map((k) => [k, k !== 'variables'])))
    } catch (x) {
      setErr(x.message)
    }
  }
  const any = Object.values(parts).some(Boolean)
  const extra = tpl
    ? {
        portadaDiseno: `Trae ${tpl.portadaDiseno ? tpl.portadaDiseno.bloques.length : 0} elemento(s) adicional(es).`,
        variables: `Trae ${tpl.variables ? Object.keys(tpl.variables).length : 0}; reemplazan las actuales.`
      }
    : {}
  return (
    <form
      className='dlg-form'
      onSubmit={(e) => {
        e.preventDefault()
        if (tpl && any) done({ tpl, parts })
      }}
    >
      <div className='dlg-t'>Cargar plantilla de estilo y portada</div>
      <Row label='Archivo de plantilla (.json)'>
        <input type='file' accept='.json,application/json' onChange={(e) => pick(e.target.files[0])} />
      </Row>
      {err && <p className='err'>{err}</p>}
      {tpl && (
        <>
          <p className='mu small'>Elige qué aplicar. Lo seleccionado reemplaza lo actual de este documento; el contenido no se toca.</p>
          <Checks keys={Object.keys(tpl)} parts={parts} setParts={setParts} extra={extra} />
        </>
      )}
      <Buttons done={done} ok='Aplicar' disabled={!tpl || !any} />
    </form>
  )
}
