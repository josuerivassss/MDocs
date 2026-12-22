const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const MAX = 8_000_000
const OK = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/bmp']
const cache = new Map()

const fromDataUrl = (src) => {
  const i = src.indexOf(',')
  const mime = src.slice(5, i).split(';')[0]
  const bytes = Uint8Array.from(atob(src.slice(i + 1)), (c) => c.charCodeAt(0))
  return new Blob([bytes], { type: mime })
}

async function direct(url) {
  const r = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!r.ok) throw new Error('http ' + r.status)
  return r.blob()
}

async function viaApi(url, room, key) {
  if (!API || !room || !key) throw new Error('sin servidor')
  const f = new FormData()
  f.append('key', key)
  f.append('url', url)
  const r = await fetch(`${API}/json/reqdocs/${room}/image-fetch`, { method: 'POST', body: f })
  if (!r.ok) throw new Error('servidor ' + r.status)
  return r.blob()
}

async function normalize(blob) {
  if (!OK.includes(blob.type) || blob.size > MAX) throw new Error('formato')
  let bmp
  try {
    bmp = await createImageBitmap(blob)
  } catch {
    const url = URL.createObjectURL(blob)
    try {
      bmp = new Image()
      bmp.src = url
      await bmp.decode()
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  const w = bmp.width
  const h = bmp.height
  let out = blob
  let type = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif' }[blob.type]
  if (!type) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d').drawImage(bmp, 0, 0)
    out = await new Promise((ok) => c.toBlob(ok, 'image/png'))
    type = 'png'
  }
  bmp.close?.()
  if (!out) throw new Error('imagen')
  return { data: new Uint8Array(await out.arrayBuffer()), type, w, h }
}

export async function loadImage(src, room, key) {
  if (cache.has(src)) return cache.get(src)
  const job = (async () => {
    try {
      if (src.startsWith('data:')) return await normalize(fromDataUrl(src))
      if (!src.startsWith('https://')) return null
      try {
        return await normalize(await direct(src))
      } catch {
        return await normalize(await viaApi(src, room, key))
      }
    } catch {
      return null
    }
  })()
  cache.set(src, job)
  const r = await job
  if (!r) cache.delete(src)
  return r
}

export function fitImage(nat, spec, maxW = 600) {
  let w = spec.w ? (spec.w.endsWith('%') ? (parseFloat(spec.w) / 100) * 624 : Number(spec.w)) : 0
  let h = spec.h ? Number(spec.h) : 0
  if (w && !h) h = (nat.h * w) / nat.w
  else if (h && !w) w = (nat.w * h) / nat.h
  else if (!w && !h) {
    w = nat.w
    h = nat.h
  }
  if (w > maxW) {
    h = (h * maxW) / w
    w = maxW
  }
  return { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) }
}

export function dataUrl(im) {
  let s = ''
  for (let i = 0; i < im.data.length; i += 8192) s += String.fromCharCode(...im.data.subarray(i, i + 8192))
  return 'data:image/' + (im.type === 'jpg' ? 'jpeg' : im.type) + ';base64,' + btoa(s)
}

export async function provideImage(src, file) {
  const image = await normalize(file)
  cache.set(src, Promise.resolve(image))
  return image
}
