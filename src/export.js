import { saveAs } from 'file-saver'
import { marked } from 'marked'
import css from './styles.css?raw'
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ShadingType,
  AlignmentType,
  Footer,
  PageNumber,
  ImageRun,
  HorizontalPositionRelativeFrom,
  VerticalPositionRelativeFrom,
  Header,
  BorderStyle,
  PageOrientation,
  FrameAnchorType,
  TableOfContents,
  Tab,
  ExternalHyperlink,
  TabStopType
} from 'docx'
import { splitSections, safeImg, cleanStyle, styleVars, coverPos, blockPos, parseGrid, coverStyle, imgSpec, imgCap, capText, coverText } from './store.js'
import { loadImage, fitImage, dataUrl } from './remoteImages.js'
import { cache, keyOf, isDiagram, ensure, svgToPng } from './diagrams.js'

let ST = cleanStyle({})
let IMGS = new Map()
let REMOTE = new Map()
let FIGN = 0

const slug = (m) =>
  (m.titulo || 'documento')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const dec = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')

export const fileSlug = (m) => slug(m)

export function exportMd(md, m, vars) {
  const keys = ['institucion', 'tipo', 'titulo', 'subtitulo', 'autores', 'version', 'fecha', 'pie']
  const vs = Object.entries(vars).map(([k, x]) => `  ${k}: ${JSON.stringify(String(x))}`)
  const yaml = [
    '---',
    ...keys.map((k) => `${k}: ${JSON.stringify(String(m[k] ?? ''))}`),
    `numeracion: ${!!m.numeracion}`,
    ...(vs.length ? ['variables:', ...vs] : []),
    '---',
    '',
    ''
  ].join('\n')
  saveAs(new Blob([yaml + md], { type: 'text/markdown;charset=utf-8' }), slug(m) + '.md')
}

export async function exportHtml(m, st, ctx = {}) {
  const root = document.querySelector('.sheets').cloneNode(true)
  let missing = 0
  await Promise.all(
    Array.from(root.querySelectorAll('img')).map(async (im) => {
      const src = im.getAttribute('src') || ''
      if (!src.startsWith('https://')) return
      const r = await loadImage(src, ctx.room, ctx.key)
      if (r) im.setAttribute('src', dataUrl(r))
      else missing++
    })
  )
  const body = root.innerHTML
  const v = Object.entries(styleVars(st))
    .map(([k, x]) => `${k}:${x}`)
    .join(';')
  const title = String(m.titulo || 'Documento').replace(/[<>&"]/g, '')
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: https:"><title>${title}</title><style>${css}</style></head><body class="standalone"><div class="sheets" style="${v}">${body}</div></body></html>`
  saveAs(new Blob([html], { type: 'text/html;charset=utf-8' }), slug(m) + '.html')
  return { missing }
}

const bd = () => {
  const b = { style: BorderStyle.SINGLE, size: Math.max(2, Math.round(ST.tbWidth * 6)), color: ST.tbBorder.slice(1) }
  return { top: b, bottom: b, left: b, right: b, insideHorizontal: b, insideVertical: b }
}

const al = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED }
const heads = [null, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6]

const inl = (ts, st = {}) =>
  (ts || []).flatMap((t) => {
    if (t.type === 'image') {
      const im = REMOTE.get(t.href)
      if (!im) return [new TextRun({ text: '[' + dec(t.text || 'imagen') + ']', italics: true, ...st })]
      return [
        new ImageRun({
          type: im.type,
          data: im.data,
          transformation: fitImage(im, imgSpec(t.title)),
          altText: { name: 'imagen', description: dec(t.text || ''), title: dec(t.text || '') }
        })
      ]
    }
    if (t.type === 'html') {
      const h = (t.text || t.raw || '').trim().toLowerCase()
      return /^<br\s*\/?>$/.test(h) ? [new TextRun({ break: 1 })] : []
    }
    if (t.type === 'strong') return inl(t.tokens, { ...st, bold: true })
    if (t.type === 'em') return inl(t.tokens, { ...st, italics: true })
    if (t.type === 'del') return inl(t.tokens, { ...st, strike: true })
    if (t.type === 'ins') return inl(t.tokens, { ...st, underline: {} })
    if (t.type === 'codespan') return [new TextRun({ text: dec(t.text), font: 'Consolas', ...st })]
    if (t.type === 'br') return [new TextRun({ break: 1 })]
    if (t.type === 'link' && /^(https?:|mailto:)/i.test(t.href)) return [new ExternalHyperlink({ link: t.href, children: inl(t.tokens, { ...st, underline: {} }) })]
    if (t.tokens) return inl(t.tokens, st)
    return [new TextRun({ text: dec(t.text || t.raw || ''), ...st })]
  })

const blk = (t, lv = 0) => {
  if (t.type === 'heading') {
    return [new Paragraph({ heading: heads[t.depth], children: inl(t.tokens), spacing: { before: 240, after: 120 } })]
  }
  if (t.type === 'paragraph' && t.tokens.length === 1 && t.tokens[0].type === 'image' && imgCap(t.tokens[0].title)) {
    const im = t.tokens[0]
    const below = ST.capPos !== 'above'
    const pic = new Paragraph({ alignment: al[ST.capAlign], keepNext: below, spacing: { before: 120, after: below ? 40 : 120 }, children: inl([im]) })
    const cap = new Paragraph({
      alignment: al[ST.capAlign],
      keepNext: !below,
      spacing: { after: 160 },
      children: [new TextRun({ text: capText(++FIGN, imgCap(im.title), ST), size: ST.capSize * 2, bold: ST.capBold, italics: ST.capItalic, color: ST.capColor.slice(1) })]
    })
    return below ? [pic, cap] : [cap, pic]
  }
  if (t.type === 'paragraph' && t.raw.startsWith('@@TOC@@')) {
    const [title, lv] = t.raw.slice(7).trim().split('@@')
    return [
      ...(title ? [new Paragraph({ children: [new TextRun({ text: title, bold: true })] })] : []),
      new TableOfContents('Contenido', { hyperlink: true, headingStyleRange: '1-' + (Number(lv) || 4) })
    ]
  }
  if (t.type === 'paragraph') return [new Paragraph({ children: inl(t.tokens), spacing: { after: 120 } })]
  if (t.type === 'blockquote') return t.tokens.flatMap((x) => blk(x, lv))
  if (t.type === 'code' && t.lang === 'tabla') {
    const g = parseGrid(t.text)
    const cell = (c, h, z) =>
      new TableCell({
        columnSpan: c.span,
        children: [
          new Paragraph({
            alignment: g.aligns[c.at] ? al[g.aligns[c.at]] : undefined,
            children: inl(marked.Lexer.lexInline(c.t), h ? { bold: true, color: ST.tbHeadText.slice(1) } : {})
          })
        ],
        margins: { top: ST.tbPad * 15, bottom: ST.tbPad * 15, left: 100, right: 100 },
        shading: h || z ? { type: ShadingType.CLEAR, fill: (h ? ST.tbHead : ST.tbZebra).slice(1) } : undefined
      })
    const body = g.rows.slice(g.head ? 1 : 0)
    return [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        columnWidths: Array(g.cols).fill(Math.floor(9360 / g.cols)),
        borders: bd(),
        rows: [
          ...(g.head ? [new TableRow({ tableHeader: true, children: g.rows[0].map((c) => cell(c, true, false)) })] : []),
          ...body.map((r, i) => new TableRow({ children: r.map((c) => cell(c, false, i % 2 === 1)) }))
        ]
      }),
      new Paragraph('')
    ]
  }
  if (t.type === 'code') {
    const im = isDiagram(t.lang) && IMGS.get(keyOf(t.lang, t.text))
    if (im) {
      return [new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: im.data, transformation: { width: im.w, height: im.h } })] })]
    }
    return t.text.split('\n').map(
      (l) =>
        new Paragraph({
          children: [new TextRun({ text: l, font: 'Consolas', size: 20 })],
          shading: { type: ShadingType.CLEAR, fill: 'F3F4F6' }
        })
    )
  }
  if (t.type === 'list') {
    return t.items.flatMap((it, i) => {
      const first = it.tokens.find((x) => x.type === 'text' || x.type === 'paragraph')
      const rest = it.tokens.filter((x) => x !== first)
      const head = new Paragraph({
        children: [...(t.ordered ? [new TextRun(`${i + (t.start || 1)}. `)] : []), ...inl(first ? first.tokens : [])],
        bullet: t.ordered ? undefined : { level: Math.min(lv, 8) },
        indent: t.ordered ? { left: 360 + lv * 360 } : undefined
      })
      return [head, ...rest.flatMap((x) => blk(x, lv + 1))]
    })
  }
  if (t.type === 'table') {
    const cell = (c, h, z, i) =>
      new TableCell({
        children: [new Paragraph({ alignment: al[t.align?.[i]], children: inl(c.tokens, h ? { bold: true, color: ST.tbHeadText.slice(1) } : {}) })],
        margins: { top: ST.tbPad * 15, bottom: ST.tbPad * 15, left: 100, right: 100 },
        shading: h || z ? { type: ShadingType.CLEAR, fill: (h ? ST.tbHead : ST.tbZebra).slice(1) } : undefined
      })
    return [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: bd(),
        rows: [
          new TableRow({ tableHeader: true, children: t.header.map((c, i) => cell(c, true, false, i)) }),
          ...t.rows.map((r, ri) => new TableRow({ children: r.map((c, i) => cell(c, false, ri % 2 === 1, i)) }))
        ]
      }),
      new Paragraph('')
    ]
  }
  if (t.type === 'html' && /^<br\s*\/?>/i.test(t.raw.trim())) return [new Paragraph('')]
  return []
}

const img = (b, p) => {
  const [head, data] = b.src.split(',')
  const type = /png/.test(head) ? 'png' : /gif/.test(head) ? 'gif' : 'jpg'
  return new ImageRun({
    type,
    data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
    transformation: { width: p.w, height: Number(b.h) || p.w },
    floating: {
      horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: Math.round(p.x * 9525) },
      verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: Math.round(p.y * 9525) },
      behindDocument: b.z < 0,
      allowOverlap: true
    }
  })
}

const tw = (v) => Math.round(v * 15)

const framed = (text, p, size, o = {}) => {
  const value = coverText(text)
  const cpl = Math.max(1, Math.floor((p.w * 0.75) / (size * 0.5)))
  const lines = value.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / cpl)), 0)
  const run = { size: size * 2, bold: o.bold, italics: o.italic, color: o.color ? o.color.slice(1) : undefined, font: o.font ? o.font.split(',')[0] : undefined }
  return new Paragraph({
    alignment: al[p.align],
    frame: {
      type: 'absolute',
      position: { x: tw(p.x), y: tw(p.y) },
      width: tw(p.w),
      height: Math.round(lines * size * 1.4 * 20),
      anchor: { horizontal: FrameAnchorType.PAGE, vertical: FrameAnchorType.PAGE }
    },
    children: value.split('\n').flatMap((line, i) => (i ? [new TextRun({ break: 1 }), new TextRun({ text: line, ...run })] : [new TextRun({ text: line, ...run })]))
  })
}

const baseEl = (m, k, def) => {
  const s = coverStyle(m, k)
  const text = k === 'version' ? 'Versión ' + m.version + ' · ' + m.fecha : m[k]
  return framed(text, coverPos(m, k), s.size || def, {
    bold: s.bold,
    italic: s.italic,
    color: s.color,
    font: s.font || (k === 'titulo' || k === 'subtitulo' ? ST.fontHead : '')
  })
}

const cover = (m, bl) => [
  baseEl(m, 'institucion', 16),
  baseEl(m, 'tipo', 13),
  baseEl(m, 'titulo', ST.sizeTitle),
  baseEl(m, 'subtitulo', ST.sizeSub),
  baseEl(m, 'autores', 11),
  baseEl(m, 'version', 11),
  ...bl.flatMap((b, i) => {
    if (b.kind === 'txt') {
      return [framed(b.text, blockPos(b, i), Math.min(96, Math.max(6, Number(b.size) || 16)), { bold: b.bold })]
    }
    if (!safeImg(b.src)) return []
    return [new Paragraph({ children: [img(b, blockPos(b, i))] })]
  })
]

export async function exportDocx(md, m, bl, st, ctx = {}) {
  ST = cleanStyle(st)
  FIGN = 0
  const urls = new Set()
  const collect = (t) => {
    if (t.type === 'image' && t.href) urls.add(t.href)
    if (t.type === 'code' && t.lang === 'tabla') {
      parseGrid(t.text).rows.forEach((r) => r.forEach((c) => marked.walkTokens(marked.Lexer.lexInline(c.t), collect)))
    }
  }
  marked.walkTokens(marked.lexer(md || ''), collect)
  REMOTE = new Map()
  let missing = 0
  await Promise.all(
    Array.from(urls).map(async (u) => {
      const r = await loadImage(u, ctx.room, ctx.key)
      if (r) REMOTE.set(u, r)
      else missing++
    })
  )
  const found = new Map()
  marked.walkTokens(marked.lexer(md || ''), (t) => {
    if (t.type === 'code' && isDiagram(t.lang)) found.set(keyOf(t.lang, t.text), [t.lang, t.text])
  })
  IMGS = new Map()
  for (const [k, [l, t]] of found) {
    await ensure(l, t)
    try {
      const r = await svgToPng(cache.get(k))
      if (r) IMGS.set(k, r)
    } catch {
      continue
    }
  }
  const fb = ST.fontBody.split(',')[0]
  const fh = ST.fontHead.split(',')[0]
  const margin = { top: 1440, right: 1440, bottom: 1440, left: 1440 }
  const size = (o) => ({ width: 12240, height: 15840, orientation: o === 'h' ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT })
  const foot = (o) =>
    new Footer({
      children: [
        new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: o === 'h' ? 12960 : 9360 }],
          children: [
            new TextRun({ text: m.pie || '', size: 18, color: '4B5563' }),
            ...(m.numeracion ? [new TextRun({ children: [new Tab(), 'Página ', PageNumber.CURRENT], size: 18, color: '4B5563' })] : [])
          ]
        })
      ]
    })
  const head = () =>
    new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: ST.header, size: 18, color: '4B5563' })] })] })
  const secs = splitSections(md || '').filter((s) => s.md.trim())
  const content = (secs.length ? secs : [{ o: 'v', md: '' }]).map((s, i) => ({
    properties: { page: { size: size(s.o), margin, ...(i === 0 ? { pageNumbers: { start: 1 } } : {}) } },
    ...(ST.header ? { headers: { default: head() } } : {}),
    footers: { default: foot(s.o) },
    children: marked.lexer(s.md).flatMap((t) => blk(t))
  }))
  const hs = [
    [1, ST.sizeH1],
    [2, ST.sizeH2],
    [3, ST.sizeH3]
  ].map(([n, z]) => ({
    id: 'Heading' + n,
    name: 'heading ' + n,
    basedOn: 'Normal',
    next: 'Normal',
    quickFormat: true,
    run: { size: z * 2, bold: true, font: fh },
    paragraph: { spacing: { before: 240, after: 120 } }
  }))
  const doc = new Document({
    features: { updateFields: true },
    styles: { default: { document: { run: { font: fb, size: ST.sizeBody * 2 } } }, paragraphStyles: hs },
    sections: [{ properties: { page: { size: size('v'), margin } }, children: cover(m, bl) }, ...content]
  })
  saveAs(await Packer.toBlob(doc), slug(m) + '.docx')
  return { missing }
}
