import { useEffect, useMemo, useState } from 'react'
import * as Y from 'yjs'
import { rid, useY } from './store.js'
import { ask } from './Dialog.jsx'

export const chooseFile = (accept) => new Promise((resolve) => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = accept
  input.onchange = () => resolve(input.files?.[0] || null)
  input.oncancel = () => resolve(null)
  input.click()
})

export function readSnapshot(S) {
  return {
    name: String(S.docs.get(S.id)?.get('name') || 'Documento'),
    md: S.text.toString(),
    meta: Object.fromEntries(S.meta.entries()),
    blocks: S.blocks.toArray(),
    vars: Object.fromEntries(S.vars.entries()),
    style: Object.fromEntries(S.style.entries())
  }
}

export function validSnapshot(d) {
  return d && typeof d.name === 'string' && typeof d.md === 'string' &&
    d.meta && typeof d.meta === 'object' && !Array.isArray(d.meta) &&
    Array.isArray(d.blocks) && d.vars && typeof d.vars === 'object' &&
    d.style && typeof d.style === 'object'
}

export function applySnapshot(S, d) {
  if (!validSnapshot(d)) throw new Error('Documento no compatible')
  S.doc.transact(() => {
    const old = S.text.toString()
    let a = 0, b = 0
    while (a < old.length && a < d.md.length && old[a] === d.md[a]) a++
    while (b < old.length - a && b < d.md.length - a && old[old.length - 1 - b] === d.md[d.md.length - 1 - b]) b++
    S.text.delete(a, old.length - a - b)
    S.text.insert(a, d.md.slice(a, d.md.length - b))
    for (const [target, data] of [[S.meta, d.meta], [S.vars, d.vars], [S.style, d.style]]) {
      for (const key of Array.from(target.keys())) if (!Object.hasOwn(data, key)) target.delete(key)
      for (const [key, value] of Object.entries(data)) target.set(key, value)
    }
    S.blocks.delete(0, S.blocks.length)
    if (d.blocks.length) S.blocks.insert(0, d.blocks)
    S.docs.get(S.id)?.set('name', d.name.slice(0, 60) || 'Documento')
  })
}

export function parseMarkdown(text) {
  const raw = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(raw)
  if (!match) return { md: raw, meta: {}, vars: {} }
  const meta = {}, vars = {}
  let inVars = false
  const keys = new Set(['institucion', 'tipo', 'titulo', 'subtitulo', 'autores', 'version', 'fecha', 'pie', 'numeracion'])
  const parseValue = (v) => {
    try { return JSON.parse(v) } catch { return v }
  }
  for (const line of match[1].split('\n')) {
    if (line === 'variables:') { inVars = true; continue }
    const variable = inVars && /^  ([\w-]+):\s*(.*)$/.exec(line)
    if (variable) { vars[variable[1]] = String(parseValue(variable[2])); continue }
    const field = /^([\w-]+):\s*(.*)$/.exec(line)
    if (!field || !keys.has(field[1])) return { md: raw, meta: {}, vars: {} }
    inVars = false
    const v = parseValue(field[2])
    if (typeof v === 'string' || (field[1] === 'numeracion' && typeof v === 'boolean')) meta[field[1]] = v
  }
  return { md: raw.slice(match[0].length).replace(/^\n/, ''), meta, vars }
}

const escapeRE = (s) => s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')

export function SearchPanel({ md, setMd, goTo }) {
  const [query, setQuery] = useState('')
  const [replacement, setReplacement] = useState('')
  const [matchCase, setMatchCase] = useState(false)
  const [at, setAt] = useState(-1)
  const matches = useMemo(() => {
    if (!query) return []
    return Array.from(md.matchAll(new RegExp(escapeRE(query), matchCase ? 'g' : 'gi')), (m) => ({ start: m.index, end: m.index + m[0].length }))
  }, [md, query, matchCase])
  const index = at < matches.length ? at : -1
  const step = (dir) => {
    if (!matches.length) return
    const next = index < 0 ? (dir > 0 ? 0 : matches.length - 1) : (index + dir + matches.length) % matches.length
    setAt(next)
    goTo(matches[next].start, matches[next].end)
  }
  const replace = () => {
    if (index < 0) { step(1); return }
    const m = matches[index]
    setMd(md.slice(0, m.start) + replacement + md.slice(m.end))
    setAt(-1)
  }
  const replaceAll = () => {
    if (!query) return
    setMd(md.replace(new RegExp(escapeRE(query), matchCase ? 'g' : 'gi'), () => replacement))
    setAt(-1)
  }
  return <div className="tool-stack">
    <label className="fld"><span>Buscar texto</span><input autoFocus value={query} onChange={(e) => { setQuery(e.target.value); setAt(-1) }} onKeyDown={(e) => e.key === 'Enter' && step(1)} /></label>
    <label className="fld"><span>Reemplazar por</span><input value={replacement} onChange={(e) => setReplacement(e.target.value)} /></label>
    <label className="row"><input type="checkbox" checked={matchCase} onChange={(e) => { setMatchCase(e.target.checked); setAt(-1) }} /> Distinguir mayúsculas</label>
    <div className="row"><button disabled={!matches.length} onClick={() => step(-1)}>Anterior</button><button disabled={!matches.length} onClick={() => step(1)}>Siguiente</button><span>{index < 0 ? 0 : index + 1} de {matches.length}</span></div>
    <div className="row"><button disabled={!matches.length} onClick={replace}>Reemplazar</button><button disabled={!matches.length} onClick={replaceAll}>Reemplazar todos</button></div>
  </div>
}

export function Outline({ md, goTo }) {
  const headings = useMemo(() => {
    let offset = 0, fence = ''
    const out = []
    for (const line of md.split('\n')) {
      const f = /^\s*(\x60{3,}|~{3,})/.exec(line)
      if (f) fence = fence ? '' : f[1][0]
      else if (!fence) {
        const h = /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line)
        if (h) out.push({ level: h[1].length, title: h[2], offset })
      }
      offset += line.length + 1
    }
    return out
  }, [md])
  return <div className="tool-stack">{headings.length ? headings.map((h) =>
    <button key={h.offset} className="outline-item" style={{ marginLeft: (h.level - 1) * 12 }} onClick={() => goTo(h.offset, h.offset)}>{h.title}</button>
  ) : <p>Agrega títulos Markdown para navegar por el documento.</p>}</div>
}

const mokaExample = 'use::usecase;\n$newActor[usuario; $setName[Usuario]]\n$newUseCase[entrar; $setName[Iniciar sesión]; $setOrder[1]]\n$connect[usuario;entrar]'

export function MokaHelp({ insert }) {
  return <div className="tool-stack">
    <p>Los bloques MokaDSL se escriben entre tres acentos graves con el lenguaje <code>moka</code>.</p>
    <details open><summary>Casos de uso</summary><pre>{mokaExample}</pre>
      <button onClick={() => insert(mokaExample)}>Insertar ejemplo</button>
    </details>
    <details><summary>Orden de casos</summary><p>Usa <code>$setOrder[1]</code> dentro de <code>$newUseCase</code>. Asigna números positivos distintos. Los casos sin número quedan al final.</p></details>
    <details><summary>Relaciones</summary><p>Usa <code>$connect[actor;caso]</code> para asociar un actor. Dentro del caso, <code>$includes[otro]</code> y <code>$extends[otro]</code> crean relaciones.</p></details>
  </div>
}

const historyMap = (S) => S.doc.getMap('mdocs-history')
const commentMap = (S) => S.doc.getMap('mdocs-comments')
const records = (map, id) => Array.from(map.values()).filter((r) => r.doc === id).sort((a, b) => b.created - a.created)

export function saveVersion(S, label = 'Versión', automatic = false) {
  const map = historyMap(S)
  const data = readSnapshot(S)
  const list = records(map, S.id)
  if (automatic && list.length && JSON.stringify(list[0].data) === JSON.stringify(data)) return false
  if (new TextEncoder().encode(JSON.stringify(data)).length > 2_000_000) {
    if (!automatic) throw new Error('La versión supera el límite de 2 MB para el historial compartido.')
    return false
  }
  const id = rid(12)
  S.doc.transact(() => {
    map.set(id, { id, doc: S.id, created: Date.now(), author: S.rtc.name, label, data })
    for (const old of list.slice(4)) map.delete(old.id)
  })
  return true
}

export function useVersionHistory(S) {
  useEffect(() => {
    const tick = () => saveVersion(S, 'Automática', true)
    const initial = setTimeout(tick, 1000)
    const timer = setInterval(tick, 300000)
    return () => { clearTimeout(initial); clearInterval(timer) }
  }, [S.doc, S.id])
}

function lineDiff(a, b) {
  const x = a.split('\n'), y = b.split('\n')
  if (x.length * y.length > 160000) return null
  const table = Array.from({ length: x.length + 1 }, () => new Uint32Array(y.length + 1))
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--)
    table[i][j] = x[i] === y[j] ? 1 + table[i + 1][j + 1] : Math.max(table[i + 1][j], table[i][j + 1])
  const out = []
  let i = 0, j = 0
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) { i++; j++ }
    else if (j < y.length && (i === x.length || table[i][j + 1] >= table[i + 1][j])) out.push({ kind: 'add', text: y[j++] })
    else out.push({ kind: 'del', text: x[i++] })
  }
  return out
}

export function HistoryPanel({ S, notify }) {
  const map = historyMap(S)
  useY(map)
  const list = records(map, S.id)
  const [left, setLeft] = useState('')
  const [right, setRight] = useState('current')
  const [compare, setCompare] = useState(false)
  const chosen = (id) => id === 'current' ? readSnapshot(S) : map.get(id)?.data
  const diff = compare && chosen(left) && chosen(right) ? lineDiff(chosen(left).md, chosen(right).md) : undefined
  const save = () => {
    try { saveVersion(S, 'Manual'); notify('Versión guardada', 'success') } catch (e) { notify(e.message, 'warn') }
  }
  const restore = async (v) => {
    if (!(await ask({ title: 'Restaurar versión', text: 'El contenido actual se reemplazará para todos los colaboradores. Se guardará una versión previa si cabe en el historial.', ok: 'Restaurar', danger: true }))) return
    try { saveVersion(S, 'Antes de restaurar'); applySnapshot(S, v.data); notify('Versión restaurada', 'success') }
    catch (e) { notify(e.message, 'warn') }
  }
  return <div className="tool-stack">
    <button onClick={save}>Guardar versión actual</button>
    <small>Se conservan hasta cinco versiones compartidas. Se crea una versión automática cada cinco minutos si hay cambios.</small>
    {list.map((v) => <div className="tool-card" key={v.id}><b>{v.label}</b><span>{new Date(v.created).toLocaleString()} · {v.author}</span><button onClick={() => restore(v)}>Restaurar</button></div>)}
    {!list.length && <p>Aún no hay versiones.</p>}
    <b>Comparar texto</b>
    <label className="fld"><span>Desde</span><select value={left} onChange={(e) => { setLeft(e.target.value); setCompare(false) }}><option value="">Elegir versión</option><option value="current">Actual</option>{list.map((v) => <option key={v.id} value={v.id}>{new Date(v.created).toLocaleString()}</option>)}</select></label>
    <label className="fld"><span>Hasta</span><select value={right} onChange={(e) => { setRight(e.target.value); setCompare(false) }}><option value="current">Actual</option>{list.map((v) => <option key={v.id} value={v.id}>{new Date(v.created).toLocaleString()}</option>)}</select></label>
    <button disabled={!left || left === right} onClick={() => setCompare(true)}>Comparar</button>
    {compare && (diff === null ? <p>El texto es demasiado largo para esta comparación.</p> : diff?.length ? <pre className="diff-view">{diff.slice(0, 400).map((d, i) => <div key={i} className={d.kind}>{d.kind === 'add' ? '+ ' : '- '}{d.text || ' '}</div>)}</pre> : <p>Los textos son iguales.</p>)}
  </div>
}

export const encodePos = (text, i) => {
  const bytes = Y.encodeRelativePosition(Y.createRelativePositionFromTypeIndex(text, i))
  return btoa(String.fromCharCode(...bytes))
}
export const decodePos = (S, s) => {
  try {
    const pos = Y.decodeRelativePosition(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)))
    return Y.createAbsolutePositionFromRelativePosition(pos, S.doc)?.index
  } catch { return undefined }
}

export function CommentsPanel({ S, selection, goTo, notify }) {
  const map = commentMap(S)
  useY(map)
  const [body, setBody] = useState('')
  const [reply, setReply] = useState('')
  const [replyTo, setReplyTo] = useState('')
  const all = records(map, S.id)
  const threads = all.filter((c) => !c.parent)
  const add = () => {
    const range = selection()
    if (!range || range.start === range.end || !body.trim()) { notify('Selecciona texto en el editor y escribe un comentario.', 'warn'); return }
    const id = rid(12)
    map.set(id, { id, doc: S.id, created: Date.now(), author: S.rtc.name, body: body.trim(), quote: S.text.toString().slice(range.start, range.end).slice(0, 300), start: encodePos(S.text, range.start), end: encodePos(S.text, range.end), resolved: false })
    setBody('')
  }
  const jump = (c) => {
    const a = decodePos(S, c.start), b = decodePos(S, c.end)
    if (a === undefined || b === undefined) { notify('El fragmento ya no está disponible.', 'warn'); return }
    goTo(a, b)
  }
  const sendReply = () => {
    if (!reply.trim()) return
    const id = rid(12)
    map.set(id, { id, doc: S.id, parent: replyTo, created: Date.now(), author: S.rtc.name, body: reply.trim() })
    setReply(''); setReplyTo('')
  }
  return <div className="tool-stack">
    <p>Selecciona un fragmento del editor para comentarlo.</p>
    <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Escribe un comentario" />
    <button disabled={!body.trim()} onClick={add}>Agregar comentario</button>
    {threads.map((c) => <div className="tool-card" key={c.id}>
      <b>{c.author} · {c.resolved ? 'Resuelto' : 'Abierto'}</b>
      <button className="quote-link" onClick={() => jump(c)}>{c.quote}</button><span>{c.body}</span>
      {all.filter((r) => r.parent === c.id).reverse().map((r) => <div key={r.id}><b>{r.author}</b> {r.body}</div>)}
      <div className="row"><button onClick={() => map.set(c.id, { ...c, resolved: !c.resolved })}>{c.resolved ? 'Reabrir' : 'Resolver'}</button><button onClick={() => { setReplyTo(c.id); setReply('') }}>Responder</button></div>
      {replyTo === c.id && <div className="row"><input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Respuesta" /><button onClick={sendReply}>Enviar</button></div>}
    </div>)}
  </div>
}

