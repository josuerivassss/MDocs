import { COVER_DEFAULTS, cleanStyle, coverPos, coverStyle, safeImg, uid } from './store.js'

const POS_KEYS = Object.keys(COVER_DEFAULTS)
const TEXT_KEYS = ['institucion', 'tipo', 'titulo', 'subtitulo', 'autores', 'version', 'fecha']
const ALIGNS = ['left', 'center', 'right', 'justify']

const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o)
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '')
const num = (v, lo, hi) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : undefined
}
const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))

function cleanBlock(b) {
  if (!isObj(b)) return null
  const pos = { x: num(b.x, -816, 816), y: num(b.y, 0, 1056) }
  if (b.kind === 'txt') {
    return {
      id: uid(),
      kind: 'txt',
      text: str(b.text, 500),
      align: ALIGNS.includes(b.align) ? b.align : 'center',
      size: num(b.size, 6, 96) ?? 16,
      bold: !!b.bold,
      mode: 'free',
      ...defined({ ...pos, w: num(b.w, 40, 816) })
    }
  }
  if (b.kind === 'img' && safeImg(b.src)) {
    return {
      id: uid(),
      kind: 'img',
      src: b.src,
      w: num(b.w, 10, 816) ?? 120,
      h: num(b.h, 5, 1056) ?? 120,
      z: Number(b.z) < 0 ? -1 : 1,
      opacity: num(b.opacity, 0.05, 1) ?? 1,
      mode: 'free',
      ...defined(pos)
    }
  }
  return null
}

export function templateInfo(S) {
  const bl = S.blocks.toArray()
  return { bloques: bl.length, imagenes: bl.filter((b) => b.kind === 'img').length, variables: S.vars.size }
}

export function buildTemplate(S, parts) {
  const m = Object.fromEntries(S.meta.entries())
  const out = { formato: 'mdocs-plantilla', version: 1, creada: new Date().toISOString() }
  if (parts.portadaDiseno) {
    const pos = {}
    const sty = {}
    POS_KEYS.forEach((k) => {
      if (isObj(m['pos_' + k])) pos[k] = coverPos(m, k)
      if (isObj(m['sty_' + k])) sty[k] = coverStyle(m, k)
    })
    const bloques = S.blocks
      .toArray()
      .filter((b) => b.kind === 'txt' || safeImg(b.src))
      .map(({ id, ...rest }) => rest)
    out.portadaDiseno = { pos, sty, bloques }
  }
  if (parts.portadaTextos) out.portadaTextos = Object.fromEntries(TEXT_KEYS.map((k) => [k, str(m[k], 300)]))
  if (parts.estilo) out.estilo = cleanStyle(Object.fromEntries(S.style.entries()))
  if (parts.pie) out.pie = { texto: str(m.pie, 200), numeracion: !!m.numeracion }
  if (parts.variables) out.variables = Object.fromEntries(S.vars.entries())
  return JSON.stringify(out, null, 2)
}

export function parseTemplate(text) {
  if (text.length > 8_000_000) throw new Error('El archivo es demasiado grande')
  let j
  try {
    j = JSON.parse(text)
  } catch {
    throw new Error('El archivo no es una plantilla válida')
  }
  if (!isObj(j) || j.formato !== 'mdocs-plantilla' || j.version !== 1) throw new Error('El archivo no es una plantilla de MDocs compatible')
  const out = {}
  if (isObj(j.portadaDiseno)) {
    const d = j.portadaDiseno
    const pos = {}
    const sty = {}
    POS_KEYS.forEach((k) => {
      if (isObj(d.pos) && isObj(d.pos[k])) pos[k] = coverPos({ ['pos_' + k]: d.pos[k] }, k)
      if (isObj(d.sty) && isObj(d.sty[k])) sty[k] = coverStyle({ ['sty_' + k]: d.sty[k] }, k)
    })
    let imgs = 0
    const bloques = (Array.isArray(d.bloques) ? d.bloques.slice(0, 30) : [])
      .map(cleanBlock)
      .filter((b) => b && (b.kind !== 'img' || ++imgs <= 10))
    out.portadaDiseno = { pos, sty, bloques }
  }
  if (isObj(j.portadaTextos)) {
    out.portadaTextos = Object.fromEntries(TEXT_KEYS.filter((k) => typeof j.portadaTextos[k] === 'string').map((k) => [k, str(j.portadaTextos[k], 300)]))
  }
  if (isObj(j.estilo)) out.estilo = cleanStyle(j.estilo)
  if (isObj(j.pie)) out.pie = { texto: str(j.pie.texto, 200), numeracion: !!j.pie.numeracion }
  if (isObj(j.variables)) {
    out.variables = Object.fromEntries(
      Object.entries(j.variables)
        .filter(([k, v]) => /^[A-Za-z0-9][\w-]{0,39}$/.test(k) && typeof v === 'string')
        .slice(0, 100)
        .map(([k, v]) => [k, v.slice(0, 500)])
    )
  }
  if (!Object.keys(out).length) throw new Error('La plantilla está vacía')
  return out
}

export function applyTemplate(S, tpl, parts) {
  S.doc.transact(() => {
    if (parts.portadaDiseno && tpl.portadaDiseno) {
      const d = tpl.portadaDiseno
      POS_KEYS.forEach((k) => {
        if (d.pos[k]) S.meta.set('pos_' + k, d.pos[k])
        else S.meta.delete('pos_' + k)
        if (d.sty[k]) S.meta.set('sty_' + k, d.sty[k])
        else S.meta.delete('sty_' + k)
      })
      S.blocks.delete(0, S.blocks.length)
      S.blocks.insert(0, d.bloques)
    }
    if (parts.portadaTextos && tpl.portadaTextos) Object.entries(tpl.portadaTextos).forEach(([k, v]) => S.meta.set(k, v))
    if (parts.estilo && tpl.estilo) Object.entries(tpl.estilo).forEach(([k, v]) => S.style.set(k, v))
    if (parts.pie && tpl.pie) {
      S.meta.set('pie', tpl.pie.texto)
      S.meta.set('numeracion', tpl.pie.numeracion)
    }
    if (parts.variables && tpl.variables) {
      Array.from(S.vars.keys()).forEach((k) => S.vars.delete(k))
      Object.entries(tpl.variables).forEach(([k, v]) => S.vars.set(k, v))
    }
  })
}
