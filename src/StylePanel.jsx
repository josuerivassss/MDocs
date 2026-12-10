import { Plus, Trash2 } from 'lucide-react'
import { FONTS, styleDefaults, CAP_SEPS } from './store.js'

const sizes = [
  ['sizeTitle', 'Título (pt)'],
  ['sizeSub', 'Subtítulo (pt)'],
  ['sizeH1', 'Encabezado 1 (pt)'],
  ['sizeH2', 'Encabezado 2 (pt)'],
  ['sizeH3', 'Encabezado 3 (pt)'],
  ['sizeBody', 'Texto normal (pt)'],
  ['tbWidth', 'Borde tabla (px)'],
  ['tbPad', 'Relleno tabla (px)']
]

const colors = [
  ['tbBorder', 'Borde'],
  ['tbHead', 'Fondo cabecera'],
  ['tbHeadText', 'Texto cabecera'],
  ['tbZebra', 'Filas alternas']
]

export function StylePanel({ S, st, vars }) {
  const set = (k, v) => S.style.set(k, v)
  const addVar = () => {
    const n = prompt('Nombre de la variable (letras, números, - y _)')
    if (n && /^[\w-]+$/.test(n) && !S.vars.has(n)) S.vars.set(n, '')
  }
  return (
    <div className="cover-panel">
      <button
        title="Aplica Times New Roman al texto y a los títulos"
        onClick={() => {
          set('fontBody', FONTS[0])
          set('fontHead', FONTS[0])
        }}
      >
        Usar Times New Roman en todo el documento
      </button>
      {[
        ['fontBody', 'Fuente del texto'],
        ['fontHead', 'Fuente de títulos']
      ].map(([k, l]) => (
        <label key={k} className="fld">
          <span>{l}</span>
          <select value={st[k] || FONTS[0]} onChange={(e) => set(k, e.target.value)}>
            {FONTS.map((f) => (
              <option key={f} value={f}>
                {f.split(',')[0]}
              </option>
            ))}
          </select>
        </label>
      ))}
      <div className="row">
        {sizes.map(([k, l]) => (
          <label key={k} className="fld">
            <span>{l}</span>
            <input type="number" style={{ width: 84 }} value={st[k] ?? styleDefaults[k]} onChange={(e) => set(k, Number(e.target.value))} />
          </label>
        ))}
      </div>
      <div className="row">
        {colors.map(([k, l]) => (
          <label key={k} className="fld">
            <span>{l}</span>
            <input type="color" value={st[k] || styleDefaults[k]} onChange={(e) => set(k, e.target.value)} />
          </label>
        ))}
      </div>
      <label className="fld">
        <span>Encabezado de página</span>
        <input value={st.header || ''} onChange={(e) => set('header', e.target.value)} />
      </label>
      <b>Pie de imagen: se escribe entre comillas después de la dirección</b>
      <div className="fgrid">
        <label className="fld s2">
          <span>Etiqueta</span>
          <input value={st.capLabel ?? styleDefaults.capLabel} onChange={(e) => set('capLabel', e.target.value)} />
        </label>
        <label className="fld s2">
          <span>Separador</span>
          <select value={st.capSep ?? styleDefaults.capSep} onChange={(e) => set('capSep', e.target.value)}>
            {CAP_SEPS.map((x) => (
              <option key={x} value={x}>
                {'Figura 1' + x + 'Texto'}
              </option>
            ))}
          </select>
        </label>
        <label className="fld s2">
          <span>Posición</span>
          <select value={st.capPos || 'below'} onChange={(e) => set('capPos', e.target.value)}>
            <option value="below">Debajo</option>
            <option value="above">Arriba</option>
          </select>
        </label>
        <label className="fld s2">
          <span>Alineación</span>
          <select value={st.capAlign || 'center'} onChange={(e) => set('capAlign', e.target.value)}>
            <option value="left">Izquierda</option>
            <option value="center">Centro</option>
            <option value="right">Derecha</option>
          </select>
        </label>
        <label className="fld s2">
          <span>Tamaño (pt)</span>
          <input type="number" value={st.capSize ?? styleDefaults.capSize} onChange={(e) => set('capSize', Number(e.target.value))} />
        </label>
        <label className="fld s2">
          <span>Color</span>
          <input type="color" value={st.capColor || styleDefaults.capColor} onChange={(e) => set('capColor', e.target.value)} />
        </label>
        <label className="row s2">
          <input type="checkbox" checked={st.capNumber ?? true} onChange={(e) => set('capNumber', e.target.checked)} /> Numerar
        </label>
        <label className="row s2">
          <input type="checkbox" checked={st.capBold ?? false} onChange={(e) => set('capBold', e.target.checked)} /> Negrita
        </label>
        <label className="row s2">
          <input type="checkbox" checked={st.capItalic ?? true} onChange={(e) => set('capItalic', e.target.checked)} /> Cursiva
        </label>
      </div>
      <b>Variables: usa @var(nombre) en el texto</b>
      {Object.keys(vars).map((n) => (
        <div className="row" key={n}>
          <code>@var({n})</code>
          <input value={vars[n]} onChange={(e) => S.vars.set(n, e.target.value)} />
          <button title="Eliminar variable" onClick={() => S.vars.delete(n)}>
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      <div className="row">
        <button title="Agregar variable" onClick={addVar}>
          <Plus size={14} /> Variable
        </button>
      </div>
    </div>
  )
}
