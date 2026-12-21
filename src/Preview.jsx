import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { CoverSheet } from './Cover.jsx'
import { splitSections, styleVars, useDebounced, gridHtml, cleanStyle, imgSpec, imgCap, capText } from './store.js'
import { cache, ensure, keyOf, isDiagram } from './diagrams.js'

const LOADED = new Set()
let CAP = cleanStyle({})
let FIG = 0
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

DOMPurify.addHook('afterSanitizeAttributes', (n) => {
  if (n.tagName === 'IMG') {
    if (!/^(data:image\/(png|jpeg|gif);base64,|https:\/\/)/.test(n.getAttribute('src') || '')) n.removeAttribute('src')
    n.setAttribute('referrerpolicy', 'no-referrer')
  }
  if (n.tagName === 'A') {
    n.setAttribute('rel', 'noopener noreferrer')
    n.setAttribute('target', '_blank')
  }
})

const CLEAN = {
  ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|#|data:image\/(?:png|jpeg|gif);base64,)/i,
  ADD_URI_SAFE_ATTR: ['colspan', 'rowspan', 'align', 'start', 'width', 'height'],
  FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe', 'object', 'embed']
}

let cur = []

marked.use({
  renderer: {
    code({ text, lang }) {
      if (lang === 'tabla') return gridHtml(text, (s) => marked.parseInline(s))
      if (!isDiagram(lang)) return false
      cur.push([lang, text])
      return `<div class="mmd" data-m="${cur.length - 1}"></div>`
    },
    image({ href, title, text }) {
      const t = title || ''
      if (t.indexOf('‖') < 0) return false
      const sp = imgSpec(t)
      const cap = imgCap(t)
      const st = []
      if (sp.w) st.push('width:' + (sp.w.endsWith('%') ? sp.w : sp.w + 'px'))
      if (sp.h) st.push('height:' + sp.h + 'px')
      if (sp.w && !sp.h) st.push('height:auto')
      if (sp.h && !sp.w) st.push('width:auto')
      st.push('max-width:100%')
      const img = '<img src="' + esc(href) + '" alt="' + esc(text) + '" style="' + st.join(';') + '">'
      if (!cap) return img
      const above = CAP.capPos === 'above'
      const c = '<span class="figcap">' + esc(capText(++FIG, cap, CAP)) + '</span>'
      return '<span class="fig' + (above ? ' above' : '') + '">' + (above ? c + img : img + c) + '</span>'
    }
  }
})

function render(s) {
  cur = []
  const found = cur
  const h = DOMPurify.sanitize(marked.parse(s), CLEAN)
  return h.replace(/<div class="mmd" data-m="(\d+)"><\/div>/g, (a, i) => `<div class="mmd">${cache.get(keyOf(found[i][0], found[i][1])) ?? `<span class="spin"></span> Renderizando diagrama…`}</div>`)
}

function paginate(el, limit) {
  const pages = [[]]
  let h = 0
  const mh = (c) => {
    const s = getComputedStyle(c)
    return c.offsetHeight + parseFloat(s.marginTop) + parseFloat(s.marginBottom)
  }
  const add = (html, ch) => {
    pages[pages.length - 1].push(html)
    h += ch
  }
  const brk = () => {
    pages.push([])
    h = 0
  }
  const items = (c) =>
    c.tagName === 'PRE'
      ? c.textContent.replace(/\n$/, '').split('\n')
      : c.tagName === 'TABLE'
        ? Array.from(c.tBodies[0] ? c.tBodies[0].rows : [])
        : Array.from(c.children)
  const shell = (c, its, from) => {
    const n = c.cloneNode(false)
    if (c.tagName === 'PRE') n.textContent = its.join('\n')
    else if (c.tagName === 'TABLE') {
      if (c.tHead) n.appendChild(c.tHead.cloneNode(true))
      const tb = document.createElement('tbody')
      its.forEach((r) => tb.appendChild(r.cloneNode(true)))
      n.appendChild(tb)
    } else its.forEach((i) => n.appendChild(i.cloneNode(true)))
    if (c.tagName === 'OL') n.setAttribute('start', String((c.start || 1) + from))
    return n
  }
  const size = (n) => {
    el.appendChild(n)
    const r = mh(n)
    el.removeChild(n)
    return r
  }
  Array.from(el.children).forEach((c) => {
    const ch = mh(c)
    if (ch <= limit - h) return add(c.outerHTML, ch)
    const splittable = ['PRE', 'TABLE', 'UL', 'OL'].includes(c.tagName)
    if (!splittable || (ch <= limit && c.tagName !== 'TABLE')) {
      if (pages[pages.length - 1].length) brk()
      return add(c.outerHTML, ch)
    }
    const its = items(c)
    let i = 0
    while (i < its.length) {
      const room = limit - h
      let k = 0
      while (i + k < its.length && size(shell(c, its.slice(i, i + k + 1), i)) <= room) k++
      if (k === 0) {
        if (pages[pages.length - 1].length) {
          brk()
          continue
        }
        k = 1
      }
      const n = shell(c, its.slice(i, i + k), i)
      add(n.outerHTML, size(n))
      i += k
      if (i < its.length) brk()
    }
  })
  return pages.map((p) => p.join(''))
}

export default function Preview({ md: rawMd, m, bl, st, zoom, onMove, onResize, onPageChange, onImageResize }) {
  const md = useDebounced(rawMd, 250)
  const ref = useRef()
  const sheetsRef = useRef()
  const imageDrag = useRef(null)
  const [imageHandle, setImageHandle] = useState(null)
  const [pages, setPages] = useState([])
  const [tick, setTick] = useState(0)
  const vars = styleVars(st)
  const sk = JSON.stringify(cleanStyle(st))

  useEffect(() => {
    let dead = false
    const timer = setTimeout(async () => {
      const need = new Map()
      marked.walkTokens(marked.lexer(rawMd), (t) => {
        if (t.type !== 'code' || !isDiagram(t.lang)) return
        const k = keyOf(t.lang, t.text)
        if (!cache.has(k)) need.set(k, [t.lang, t.text])
      })
      for (const [l, t] of need.values()) {
        if (dead) return
        await ensure(l, t)
      }
      if (need.size && !dead) setTick((n) => n + 1)
    }, 250)
    return () => {
      dead = true
      clearTimeout(timer)
    }
  }, [rawMd])

  useLayoutEffect(() => {
    const el = ref.current
    CAP = cleanStyle(st)
    FIG = 0
    const secs = splitSections(md).filter((s) => s.md.trim())
    const out = []
    ;(secs.length ? secs : [{ o: 'v', md: '' }]).forEach((s) => {
      const land = s.o === 'h'
      el.style.width = (land ? 864 : 624) + 'px'
      el.innerHTML = render(s.md)
      el.querySelectorAll('img').forEach((im) => {
        if (im.complete || LOADED.has(im.src)) return
        im.addEventListener(
          'load',
          () => {
            LOADED.add(im.src)
            setTick((n) => n + 1)
          },
          { once: true }
        )
      })
      paginate(el, land ? 640 : 880).forEach((html) => out.push({ land, html }))
    })
    const where = []
    out.forEach((p, i) => {
      const n = (p.html.match(/<h[1-4][ >]/g) || []).length
      for (let k = 0; k < n; k++) where.push(i + 1)
    })
    setPages(
      out.map((p) => ({
        ...p,
        html: p.html.replace(/‹p([0-9]+)›/g, (a, i) => String(where[i] ?? ''))
      }))
    )
  }, [md, tick, sk])

  useEffect(() => {
    const root = sheetsRef.current
    const scroll = root?.closest('.pv-scroll')
    if (!scroll || !onPageChange) return
    const update = () => {
      const bounds = scroll.getBoundingClientRect()
      const sheets = Array.from(root.querySelectorAll('.sheet'))
      let current = 1, visible = -1
      sheets.forEach((sheet, i) => {
        const r = sheet.getBoundingClientRect()
        const height = Math.max(0, Math.min(r.bottom, bounds.bottom) - Math.max(r.top, bounds.top))
        if (height > visible) { visible = height; current = i + 1 }
      })
      onPageChange((old) => old.current === current && old.total === sheets.length ? old : { current, total: sheets.length || 1 })
    }
    update()
    scroll.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => { scroll.removeEventListener('scroll', update); window.removeEventListener('resize', update) }
  }, [pages, zoom, onPageChange])

  useEffect(() => {
    const scroll = sheetsRef.current?.closest('.pv-scroll')
    const hide = () => { if (!imageDrag.current) setImageHandle(null) }
    scroll?.addEventListener('scroll', hide)
    window.addEventListener('resize', hide)
    return () => { scroll?.removeEventListener('scroll', hide); window.removeEventListener('resize', hide) }
  }, [])
  const selectImage = (e) => {
    if (e.target.tagName !== 'IMG' || !e.target.closest('.content') || !onImageResize) return
    const r = e.target.getBoundingClientRect()
    setImageHandle({ img: e.target, left: r.right - 10, top: r.bottom - 10 })
  }
  const startImageResize = (e) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const r = imageHandle.img.getBoundingClientRect()
    imageDrag.current = { x: e.clientX, y: e.clientY, w: r.width, h: r.height, img: imageHandle.img, src: imageHandle.img.getAttribute('src') }
  }
  const moveImageResize = (e) => {
    const d = imageDrag.current
    if (!d) return
    const w = Math.max(30, d.w + e.clientX - d.x)
    const h = Math.max(20, d.h + e.clientY - d.y)
    d.next = { w: Math.round(w / zoom), h: Math.round(h / zoom) }
    d.img.style.width = d.next.w + 'px'
    d.img.style.height = d.next.h + 'px'
    setImageHandle((v) => ({ ...v, left: e.clientX - 10, top: e.clientY - 10 }))
  }
  const finishImageResize = () => {
    const d = imageDrag.current
    imageDrag.current = null
    setImageHandle(null)
    if (d?.next) onImageResize(d.src, d.next)
  }

  return (
    <>
      <div className="sheets" ref={sheetsRef} style={{ ...vars, zoom }} onClick={selectImage}>
        <CoverSheet m={m} bl={bl} zoom={zoom} onMove={onMove} onResize={onResize} />
        {pages.map((p, i) => (
          <section className={'sheet' + (p.land ? ' land' : '')} key={i}>
            {st.header && <header>{st.header}</header>}
            <div className="content" dangerouslySetInnerHTML={{ __html: p.html }} />
            <footer>
              <span>{m.pie}</span>
              {m.numeracion && <span>Página {i + 1}</span>}
            </footer>
          </section>
        ))}
      </div>
      {imageHandle && <span className="image-resize-handle" title="Arrastra para cambiar el tamaño" style={{ left: imageHandle.left, top: imageHandle.top }}
        onPointerDown={startImageResize} onPointerMove={moveImageResize} onPointerUp={finishImageResize} onPointerCancel={finishImageResize} />}
      <div ref={ref} className="measure content" style={vars} />
    </>
  )
}
