const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

export async function imageInfo() {
  try {
    const r = await fetch(API + '/json/reqdocs/image-info')
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}

export async function uploadImage(file, room, key) {
  const f = new FormData()
  f.append('file', file)
  f.append('key', key)
  let r
  try {
    r = await fetch(`${API}/json/reqdocs/${room}/image`, { method: 'POST', body: f })
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }
  const j = await r.json().catch(() => ({}))
  if (!r.ok || typeof j.url !== 'string' || !j.url.startsWith('https://')) throw new Error(j.error || 'No se pudo subir la imagen')
  return j.url
}
