/* SpeechBubbleTool — valores por defecto, biblioteca (formas × temas) y generador aleatorio */
SB.presets = (() => {
  const U = SB.util;

  const TEXT = {
    content: '', runs: null, font: 'Comic Neue', bold: true, italic: false, size: 64, auto: false, fit: 'grow',
    color: '#111111', strokeColor: '#ffffff', strokeWidth: 0, lineHeight: 1.12,
    letterSpacing: 0, align: 'center', upper: false, rot: 0, ox: 0, oy: 0,
    padding: 0.1, balance: true,
  };
  const STYLE = {
    fill: '#ffffff', fillOpacity: 1, stroke: '#111111', strokeWidth: 4, strokeStyle: 'solid',
    shadow: false, shadowColor: '#000000', shadowAlpha: 0.35, shadowX: 10, shadowY: 10, bleed: 0,
  };
  const PARAMS = {
    wobble: 0.35, squareness: 0, lobes: 9, lobeDepth: 0.5, spikes: 14, spikeDepth: 0.5,
    spikeCurve: 0.5, waves: 26, waveAmp: 0.4, jags: 34, jagAmp: 0.5, corner: 0.1,
    flashLines: 70, flashLen: 0.5, flashWeight: 1, variance: 0.5,
  };

  const LOUD = { font: 'Bangers', bold: false, upper: true, letterSpacing: 2 };

  /* ---------- formas ---------- */
  const SHAPES = [
    { id: 'habla', label: 'Habla', cat: 'Habla', b: { shape: 'oval', w: 440, h: 300 }, tail: 'point', text: 'Hola, ¿qué tal?' },
    { id: 'habla-suave', label: 'Habla suave', cat: 'Habla', b: { shape: 'oval', w: 460, h: 300, params: { wobble: 0.08, squareness: 0.35 } }, tail: 'point', text: 'Así de tranquilo.' },
    { id: 'habla-loca', label: 'Habla nerviosa', cat: 'Habla', b: { shape: 'oval', w: 440, h: 310, params: { wobble: 1.1 } }, tail: 'point', text: '¡Espera, espera!' },
    { id: 'habla-trazo', label: 'Habla a mano', cat: 'Habla', b: { shape: 'oval', w: 440, h: 300, params: { wobble: 0.55, variance: 0.6 } }, tail: 'line', text: 'Bueno… si tú lo dices.' },
    { id: 'habla-ancha', label: 'Habla ancha', cat: 'Habla', b: { shape: 'oval', w: 620, h: 230, params: { wobble: 0.25 } }, tail: 'point', text: 'Una frase un poco más larga de lo normal.' },
    { id: 'pensamiento', label: 'Pensamiento', cat: 'Pensamiento', b: { shape: 'cloud', w: 480, h: 320, params: { wobble: 0.5 } }, tail: 'dots', text: 'Mmm… ¿y si…?' },
    { id: 'pensamiento-denso', label: 'Nube densa', cat: 'Pensamiento', b: { shape: 'cloud', w: 480, h: 320, params: { lobes: 16, lobeDepth: 0.35, wobble: 0.6 } }, tail: 'dots', text: 'Seguro que no se dio cuenta…' },
    { id: 'pensamiento-esponja', label: 'Nube esponjosa', cat: 'Pensamiento', b: { shape: 'cloud', w: 480, h: 330, params: { lobes: 6, lobeDepth: 0.85, wobble: 0.3 } }, tail: 'dots', text: 'Qué sueño…' },
    { id: 'grito', label: 'Grito', cat: 'Grito', b: { shape: 'burst', w: 520, h: 360, style: { strokeWidth: 5 } }, tail: 'zigzag', text: '¡¡NO PUEDE SER!!', t: LOUD },
    { id: 'explosion', label: 'Explosión', cat: 'Grito', b: { shape: 'burst', w: 520, h: 380, params: { spikes: 22, spikeDepth: 0.75, spikeCurve: 0.1, wobble: 0.8 }, style: { strokeWidth: 5 } }, tail: 'none', text: '¡¡AAAH!!', t: LOUD },
    { id: 'impacto', label: 'Impacto', cat: 'Grito', b: { shape: 'burst', w: 500, h: 380, params: { spikes: 9, spikeDepth: 0.9, spikeCurve: 0.85, wobble: 0.6 }, style: { strokeWidth: 5 } }, tail: 'zigzag', text: '¡CALLA!', t: LOUD },
    { id: 'miedo', label: 'Miedo', cat: 'Emoción', b: { shape: 'wavy', w: 440, h: 300, params: { waves: 34, waveAmp: 0.35, wobble: 0.6 }, style: { strokeWidth: 3 } }, tail: 'point', text: 'N-no… ¿quién anda ahí?', t: { font: 'Patrick Hand', bold: false } },
    { id: 'nervioso', label: 'Nervioso', cat: 'Emoción', b: { shape: 'wavy', w: 440, h: 300, params: { waves: 9, waveAmp: 0.7, wobble: 0.5 } }, tail: 'point', text: 'Eh… bueno… yo…' },
    { id: 'frio', label: 'Temblor de frío', cat: 'Emoción', b: { shape: 'wavy', w: 440, h: 300, params: { waves: 60, waveAmp: 0.2, wobble: 0.3 }, style: { strokeWidth: 2.5 } }, tail: 'point', text: 'Q-qué frío…' },
    { id: 'radio', label: 'Radio / robot', cat: 'Tecnológica', b: { shape: 'electric', w: 460, h: 280 }, tail: 'point', text: 'TRANSMISIÓN RECIBIDA', t: { font: 'Rubik Mono One', bold: false, upper: true } },
    { id: 'electrica', label: 'Descarga', cat: 'Tecnológica', b: { shape: 'electric', w: 470, h: 300, params: { jags: 20, jagAmp: 1.2, wobble: 1, squareness: 0.2 } }, tail: 'zigzag', text: '¡¡BZZT!!', t: LOUD },
    { id: 'pantalla', label: 'Pantalla', cat: 'Tecnológica', b: { shape: 'box', w: 480, h: 260, params: { corner: 0.06, wobble: 0 }, style: { strokeWidth: 2.5, border2: { on: true, style: 'solid', color: '#111111', width: 2, offset: -7 } } }, tail: 'point', text: '> Sistema en línea_', t: { font: 'Rubik Mono One', bold: false } },
    { id: 'flash', label: 'Flash', cat: 'Flash', b: { shape: 'flash', w: 420, h: 300, style: { strokeStyle: 'none' } }, tail: 'none', text: '¡¿EH?!', t: LOUD },
    { id: 'flash-denso', label: 'Flash intenso', cat: 'Flash', b: { shape: 'flash', w: 420, h: 300, params: { flashLines: 140, flashLen: 0.9, flashWeight: 0.7 }, style: { strokeStyle: 'none' } }, tail: 'none', text: '¡¿QUÉ?!', t: LOUD },
    { id: 'flash-borde', label: 'Flash con borde', cat: 'Flash', b: { shape: 'flash', w: 420, h: 300, params: { flashLines: 50, flashLen: 0.4 }, style: { strokeWidth: 3 } }, tail: 'point', text: '¡Lo sabía!' },
    { id: 'narracion', label: 'Narración', cat: 'Cajas', b: { shape: 'box', w: 520, h: 200, params: { corner: 0, wobble: 0 }, style: { strokeWidth: 3 } }, tail: 'none', text: 'Mientras tanto, en la ciudad…', t: { bold: false, italic: true, font: 'Patrick Hand', align: 'left' } },
    { id: 'caja-mano', label: 'Caja a mano', cat: 'Cajas', b: { shape: 'box', w: 480, h: 240, params: { corner: 0.12, wobble: 0.6 } }, tail: 'point', text: 'Una caja con trazo a mano.' },
    { id: 'caja-redonda', label: 'Caja redonda', cat: 'Cajas', b: { shape: 'box', w: 480, h: 260, params: { corner: 0.45, wobble: 0 } }, tail: 'point', text: 'Esquinas suaves.' },
    { id: 'dialogo', label: 'Diálogo VN', cat: 'Cajas', b: { shape: 'dialog', w: 1600, h: 320, params: { corner: 0.12, wobble: 0 }, name: 'Nombre', nameSize: 44 }, tail: 'none', text: 'Este es un cuadro de diálogo estilo novela visual.', t: { align: 'left', auto: false, size: 52, bold: false, padding: 0.18 } },
    { id: 'libre', label: 'Texto libre', cat: 'Cajas', b: { shape: 'none', w: 420, h: 220 }, tail: 'none', text: 'Texto sin burbuja', t: { strokeWidth: 6 } },
  ];

  /* ---------- temas de color/estilo ---------- */
  const THEMES = [
    { id: 'clasico', label: 'Clásico', s: {}, t: {} },
    { id: 'tinta', label: 'Tinta gruesa', s: { strokeWidth: 8 }, t: {} },
    { id: 'fino', label: 'Trazo fino', s: { strokeWidth: 2 }, t: {} },
    { id: 'susurro', label: 'Susurro', s: { strokeStyle: 'dashed', strokeWidth: 2.5, stroke: '#555555' }, t: { italic: true, color: '#444444' } },
    { id: 'doble', label: 'Doble borde', s: { strokeWidth: 3, border2: { on: true, style: 'solid', color: '#111111', width: 2, offset: -8 } }, t: {} },
    { id: 'halo', label: 'Halo discontinuo', s: { strokeWidth: 3, border2: { on: true, style: 'dashed', color: '#111111', width: 2.5, offset: 10, dashLen: 12, dashGap: 9 } }, t: {} },
    { id: 'atardecer', label: 'Degradado atardecer', s: { fillType: 'linear', grad: { angle: 90, stops: [{ c: '#fff4d6', p: 0 }, { c: '#ffc2d6', p: 100 }] }, stroke: '#7a2f4f', strokeWidth: 4 }, t: { color: '#4a1430' } },
    { id: 'aurora', label: 'Degradado radial', s: { fillType: 'radial', grad: { cx: 50, cy: 45, radius: 100, stops: [{ c: '#ffffff', p: 0 }, { c: '#dff3ff', p: 55 }, { c: '#b9dcff', p: 100 }] }, stroke: '#1f4e8c', strokeWidth: 3 }, t: { color: '#123a6b' } },
    { id: 'pop', label: 'Pop art', s: { fill: '#fffbe6', strokeWidth: 5, shadow: true, shadowAlpha: 1, shadowX: 10, shadowY: 10 }, t: {} },
    { id: 'sombra', label: 'Sombra suave', s: { shadow: true, shadowAlpha: 0.3, shadowX: 8, shadowY: 12 }, t: {} },
    { id: 'noche', label: 'Noche', s: { fill: '#1b1b2a', stroke: '#ffffff', strokeWidth: 3 }, t: { color: '#ffffff' } },
    { id: 'rosa', label: 'Pastel rosa', s: { fill: '#ffe3ef', stroke: '#e75480' }, t: { color: '#8a1c4a' } },
    { id: 'azul', label: 'Pastel azul', s: { fill: '#e3f1ff', stroke: '#3a7bd5' }, t: { color: '#123a6b' } },
    { id: 'menta', label: 'Menta', s: { fill: '#e3fff3', stroke: '#1f9e6e' }, t: { color: '#0d4d35' } },
    { id: 'limon', label: 'Limón', s: { fill: '#fff8c4', stroke: '#b08f00' }, t: { color: '#4d3f00' } },
    { id: 'lavanda', label: 'Lavanda', s: { fill: '#f0e6ff', stroke: '#7e57c2' }, t: { color: '#3b1f73' } },
    { id: 'sepia', label: 'Sepia antiguo', s: { fill: '#f3e3c3', stroke: '#6b4a2b', strokeWidth: 3 }, t: { color: '#3d2a17', font: 'Patrick Hand', bold: false } },
    { id: 'fuego', label: 'Fuego', s: { fill: '#fff1d6', stroke: '#ff4500', strokeWidth: 5 }, t: { color: '#c1121f' } },
    { id: 'hielo', label: 'Hielo', s: { fill: '#eafcff', stroke: '#5bc0eb' }, t: { color: '#1b6f99' } },
    { id: 'sangre', label: 'Sangre', s: { fill: '#ffffff', stroke: '#b00020', strokeWidth: 6 }, t: { color: '#b00020' } },
    { id: 'neon', label: 'Neón', s: { fill: '#0a0a12', stroke: '#00e5ff', strokeWidth: 3, shadow: true, shadowColor: '#00e5ff', shadowAlpha: 0.5, shadowX: 0, shadowY: 8 }, t: { color: '#7ff3ff' } },
    { id: 'veneno', label: 'Veneno', s: { fill: '#2b0f3a', stroke: '#7cff4f', strokeWidth: 3 }, t: { color: '#c8ff9e' } },
    { id: 'fantasma', label: 'Fantasma', s: { fill: '#ffffff', fillOpacity: 0.6, stroke: '#ffffff', strokeWidth: 3 }, t: { color: '#222222' } },
    { id: 'cristal', label: 'Cristal', s: { fill: '#ffffff', fillOpacity: 0.22, stroke: '#ffffff', strokeWidth: 3 }, t: { color: '#ffffff', strokeWidth: 5, strokeColor: '#111111' } },
    { id: 'oscuro-trans', label: 'Velo oscuro', s: { fill: '#000000', fillOpacity: 0.6, stroke: '#000000', strokeWidth: 0, strokeStyle: 'none' }, t: { color: '#ffffff' } },
  ];

  /* ---------- SFX: personalidades × colores ---------- */
  const SFX_KINDS = [
    { id: 'impacto', label: 'Impacto', word: '¡BOOM!', s: { text: { font: 'Bangers', size: 170, letterSpacing: 4, upper: true }, jitter: 0.35, bend: 0, skew: -8, rot: -8 } },
    { id: 'terror', label: 'Terror', word: 'Gogogo', s: { text: { font: 'Creepster', size: 150, letterSpacing: 2, upper: true }, jitter: 0.7, bend: 0, skew: 0, rot: 6 } },
    { id: 'suave', label: 'Suave', word: 'fufu~', s: { text: { font: 'Luckiest Guy', size: 120, letterSpacing: 6, upper: false }, jitter: 0.15, bend: 0.35, skew: 0, rot: -4 } },
    { id: 'velocidad', label: 'Velocidad', word: 'ZOOM', s: { text: { font: 'Rubik Mono One', size: 130, letterSpacing: 0, upper: true }, jitter: 0.05, bend: 0, skew: -22, rot: -6, shadow: { on: true, x: 18, y: 10 } } },
    { id: 'temblor', label: 'Temblor', word: 'BRRR', s: { text: { font: 'Bangers', size: 150, letterSpacing: 8, upper: true }, jitter: 1.1, bend: 0, skew: 0, rot: 0 } },
    { id: 'arco', label: 'Arco', word: '¡TA-DA!', s: { text: { font: 'Luckiest Guy', size: 130, letterSpacing: 4, upper: true }, jitter: 0.1, bend: -0.45, skew: 0, rot: 0 } },
    { id: 'golpe', label: 'Golpe seco', word: 'PAF', s: { text: { font: 'Bangers', size: 200, letterSpacing: 0, upper: true }, jitter: 0.2, bend: 0.15, skew: 10, rot: 12 } },
    { id: 'susurro', label: 'Susurro', word: 'shhh…', s: { text: { font: 'Patrick Hand', size: 110, letterSpacing: 10, upper: false }, jitter: 0.25, bend: 0.2, skew: -10, rot: -6 } },
    { id: 'pesado', label: 'Pesado', word: 'DOSHIN', s: { text: { font: 'Rubik Mono One', size: 170, letterSpacing: 2, upper: true }, jitter: 0.12, bend: 0, skew: 0, rot: 3, shadow: { on: true, x: 0, y: 16 } } },
    { id: 'goteo', label: 'Goteo', word: 'POTA POTA', s: { text: { font: 'Creepster', size: 140, letterSpacing: 4, upper: true }, jitter: 0.3, bend: -0.2, skew: 0, rot: 4 } },
    { id: 'burbujas', label: 'Burbujeante', word: 'PUKU PUKU', s: { text: { font: 'Luckiest Guy', size: 130, letterSpacing: 6, upper: true }, jitter: 0.45, bend: 0.2, skew: 0, rot: -5 } },
  ];
  const SFX_COLORS = [
    { id: 'fuego', label: 'Fuego', s: { fill: '#ffe14d', fill2: '#ff5a00', gradient: true, outline: { color: '#1a1a1a', width: 9 }, outline2: { color: '#ffffff', width: 7 }, shadow: { color: '#7a1b00' } } },
    { id: 'hielo', label: 'Hielo', s: { fill: '#ffffff', fill2: '#7fd3ff', gradient: true, outline: { color: '#0d47a1', width: 8 }, outline2: { color: '#ffffff', width: 5 }, shadow: { color: '#0d47a1' } } },
    { id: 'toxico', label: 'Tóxico', s: { fill: '#d8ff6a', fill2: '#2e7d32', gradient: true, outline: { color: '#111111', width: 8 }, outline2: { color: '#ffffff', width: 5 }, shadow: { color: '#1b5e20' } } },
    { id: 'sangre', label: 'Sangre', s: { fill: '#ff4d4d', fill2: '#6a0000', gradient: true, outline: { color: '#000000', width: 7 }, outline2: { color: '#ffffff', width: 0 }, shadow: { color: '#2a0000' } } },
    { id: 'noche', label: 'Noche', s: { fill: '#b388ff', fill2: '#311b92', gradient: true, outline: { color: '#ffffff', width: 5 }, outline2: { color: '#000000', width: 4 }, shadow: { color: '#000000' } } },
    { id: 'rosa', label: 'Rosa', s: { fill: '#ffb6d9', fill2: '#ff6fa8', gradient: true, outline: { color: '#ffffff', width: 7 }, outline2: { color: '#c2185b', width: 3 }, shadow: { color: '#c2185b' } } },
    { id: 'oro', label: 'Oro', s: { fill: '#fff3b0', fill2: '#c99700', gradient: true, outline: { color: '#3e2723', width: 8 }, outline2: { color: '#fff8e1', width: 4 }, shadow: { color: '#3e2723' } } },
    { id: 'electrico', label: 'Eléctrico', s: { fill: '#ffffff', fill2: '#00e5ff', gradient: true, outline: { color: '#0d1b4c', width: 7 }, outline2: { color: '#00e5ff', width: 4 }, shadow: { color: '#0d1b4c' } } },
    { id: 'mono', label: 'Blanco y negro', s: { fill: '#ffffff', gradient: false, outline: { color: '#000000', width: 9 }, outline2: { color: '#ffffff', width: 0 }, shadow: { color: '#000000' } } },
    { id: 'tinta', label: 'Tinta', s: { fill: '#111111', gradient: false, outline: { color: '#ffffff', width: 7 }, outline2: { color: '#000000', width: 0 }, shadow: { color: '#000000' } } },
    { id: 'naranja', label: 'Naranja', s: { fill: '#ffd180', fill2: '#ff6d00', gradient: true, outline: { color: '#3e1a00', width: 8 }, outline2: { color: '#ffffff', width: 5 }, shadow: { color: '#3e1a00' } } },
    { id: 'verde', label: 'Verde natural', s: { fill: '#d4f59a', fill2: '#4caf50', gradient: true, outline: { color: '#1b3a1b', width: 7 }, outline2: { color: '#ffffff', width: 5 }, shadow: { color: '#1b3a1b' } } },
    { id: 'cielo', label: 'Cielo', s: { fill: '#ffffff', fill2: '#64b5f6', gradient: true, outline: { color: '#0d3c61', width: 7 }, outline2: { color: '#ffffff', width: 4 }, shadow: { color: '#0d3c61' } } },
    { id: 'lavanda', label: 'Lavanda', s: { fill: '#f3e5ff', fill2: '#9575cd', gradient: true, outline: { color: '#311b92', width: 6 }, outline2: { color: '#ffffff', width: 5 }, shadow: { color: '#311b92' } } },
    { id: 'aura', label: 'Aura', s: { fill: '#d1a8ff', fill2: '#5e1fa8', gradient: true, outline: { color: '#120020', width: 8 }, outline2: { color: '#e9d8ff', width: 3 }, shadow: { color: '#120020' } } },
    { id: 'cafe', label: 'Café', s: { fill: '#ffe0b2', fill2: '#a1887f', gradient: true, outline: { color: '#3e2723', width: 7 }, outline2: { color: '#fff8e1', width: 5 }, shadow: { color: '#3e2723' } } },
    { id: 'menta', label: 'Menta', s: { fill: '#e0fff4', fill2: '#26a69a', gradient: true, outline: { color: '#004d40', width: 6 }, outline2: { color: '#ffffff', width: 5 }, shadow: { color: '#004d40' } } },
    { id: 'gris', label: 'Gris', s: { fill: '#f5f5f5', fill2: '#9e9e9e', gradient: true, outline: { color: '#212121', width: 5 }, outline2: { color: '#ffffff', width: 0 }, shadow: { color: '#212121' } } },
  ];

  function deepMerge(a, b) {
    const out = U.clone(a);
    for (const k in (b || {})) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && out[k] && typeof out[k] === 'object') out[k] = deepMerge(out[k], b[k]);
      else out[k] = U.clone(b[k]);
    }
    return out;
  }

  function defaultTail(type, w, h) {
    if (type === 'line') return { type, tx: Math.round(-w * 0.3), ty: Math.round(h * 0.85), bend: 0.3, width: Math.round(Math.min(w, h) * 0.2), taper: 1, inset: 0.2, dots: 3, zigs: 5 };
    return { type: type || 'point', tx: Math.round(-w * 0.28), ty: Math.round(h * 0.95), bend: 0.18, width: Math.round(Math.min(w, h) * 0.2), taper: 1, dots: 3, zigs: 5 };
  }

  /* ---------- catálogo completo ---------- */
  const LIBRARY = [];
  for (const sh of SHAPES) for (const th of THEMES) {
    if (sh.id === 'libre' && !['clasico', 'noche', 'fuego', 'neon', 'rosa', 'azul'].includes(th.id)) continue;
    LIBRARY.push({ id: `${sh.id}:${th.id}`, kind: 'bubble', label: sh.label, theme: th.label, cat: sh.cat, shape: sh, th });
  }
  for (const k of SFX_KINDS) for (const c of SFX_COLORS) {
    LIBRARY.push({ id: `sfx:${k.id}:${c.id}`, kind: 'sfx', label: k.label, theme: c.label, cat: 'SFX', k, c });
  }
  const CATS = ['Habla', 'Pensamiento', 'Grito', 'Emoción', 'Tecnológica', 'Flash', 'Cajas', 'SFX'];

  /* Básicas de acceso rápido */
  const BASICS = ['habla:clasico', 'habla-suave:clasico', 'pensamiento:clasico', 'grito:clasico', 'explosion:clasico', 'habla:susurro',
    'miedo:clasico', 'nervioso:clasico', 'radio:azul', 'flash:clasico', 'narracion:limon', 'caja-mano:clasico', 'dialogo:noche', 'libre:clasico',
    'sfx:impacto:fuego', 'sfx:terror:noche', 'sfx:suave:rosa', 'sfx:velocidad:electrico'];

  function find(id) { return LIBRARY.find(x => x.id === id); }

  function makeBubbleFrom(sh, th, x, y, seed) {
    const b = sh.b;
    const o = {
      id: U.uid(), kind: 'bubble', shape: b.shape, x, y, w: b.w, h: b.h, rot: 0,
      seed: seed || Math.floor(Math.random() * 1e6) + 1,
      params: deepMerge(PARAMS, b.params),
      style: deepMerge(deepMerge(STYLE, b.style), th.s),
      text: deepMerge(deepMerge(TEXT, Object.assign({ content: sh.text }, sh.t || {})), th.t),
      tails: [],
    };
    if (sh.tail !== 'none') o.tails.push(defaultTail(sh.tail, b.w, b.h));
    if (b.shape === 'flash' && o.style.strokeStyle === 'none' && th.s.stroke) o.style.stroke = th.s.stroke;
    if (b.name) {
      Object.assign(o, { name: b.name, nameSize: b.nameSize, nameFill: th.s.stroke && th.id !== 'clasico' && !/^#f{3,6}$/i.test(th.s.stroke) ? th.s.stroke : '#e75480', nameColor: '#ffffff' });
      if (th.id === 'noche') o.style.fillOpacity = 0.88;
    }
    fitNew(o);
    return o;
  }

  /* ---------- la burbuja se adapta al texto (modo por defecto) ---------- */
  const canFit = o => o.kind === 'bubble' && !o.lasso && !o.detected && o.shape !== 'custom';
  function fitText(o) {
    const t = o.text;
    if (!canFit(o) || !t || t.fit !== 'grow' || !t.content || !t.content.trim()) return false;
    const T = SB.text, S = SB.shapes;
    const wide = o.shape === 'dialog';              // los cuadros de diálogo solo cambian de alto
    const w0 = o.w, h0 = o.h;
    const dims = k => wide ? { w: w0, h: h0 * k } : { w: w0 * k, h: h0 * k };
    const fits = k => { const tmp = { ...o, ...dims(k) }; const lay = T.layout(tmp, S.body(tmp)); return lay && !lay.overflow; };
    let lo = 0.02, hi = 1, guard = 0;
    while (!fits(hi) && guard++ < 12) { lo = hi; hi *= 1.6; }
    if (!fits(hi)) return false;
    for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    const d = dims(hi * 1.02);                    // un pelín de holgura para que no se salga al redondear
    const w = Math.max(40, Math.ceil(d.w)), h = Math.max(wide ? 200 : 40, Math.ceil(d.h));
    if (w === o.w && h === o.h) return false;
    o.w = w; o.h = h;
    return true;
  }
  /* al crear: ajustar y llevar las colas en proporción al nuevo tamaño */
  function fitNew(o) {
    const w0 = o.w, h0 = o.h;
    if (!fitText(o)) return;
    const kx = o.w / w0, ky = o.h / h0;
    (o.tails || []).forEach(t => { t.tx = Math.round(t.tx * kx); t.ty = Math.round(t.ty * ky); t.width = Math.max(6, Math.round(t.width * Math.min(kx, ky))); });
  }

  function makeSfxFrom(k, c, x, y, seed) {
    const base = {
      id: U.uid(), kind: 'sfx', x, y, rot: 0, seed: seed || Math.floor(Math.random() * 1e6) + 1,
      text: { content: k.word, runs: null, font: 'Bangers', bold: false, italic: false, size: 150, upper: true, letterSpacing: 2, lineHeight: 1 },
      fill: '#ffffff', fill2: '#ff8800', gradient: false,
      outline: { color: '#000000', width: 8 }, outline2: { color: '#ffffff', width: 0 },
      jitter: 0.3, bend: 0, skew: 0, shadow: { on: false, color: '#000000', x: 10, y: 10 },
    };
    return deepMerge(deepMerge(base, c.s), k.s);
  }

  /* id de la biblioteca → objeto nuevo (semilla fija = lo que ves en la miniatura) */
  function make(id, x, y, keepSeed = true) {
    const it = find(id) || LIBRARY[0];
    const seed = keepSeed ? previewSeed(it) : 0;
    return it.kind === 'sfx' ? makeSfxFrom(it.k, it.c, x, y, seed) : makeBubbleFrom(it.shape, it.th, x, y, seed);
  }
  function previewSeed(it) {
    let h = 7;
    for (const ch of it.id) h = (h * 31 + ch.charCodeAt(0)) % 999983;
    return h + 1;
  }

  /* ---------- aleatorio ---------- */
  const SAMPLES = ['¡No puede ser!', '¿En serio?', 'Te estaba esperando…', '¡Corre!', 'Mmm… interesante.', 'Ni lo pienses.',
    '¡Lo logramos!', '¿Quién eres tú?', 'Ya es tarde…', '¡Cuidado!', 'Eso no estaba en el plan.', 'Hmph.', '¡Kyaa!', '…Gracias.'];
  const SFX_WORDS = ['¡BAM!', 'DOKI DOKI', 'ZAS', '¡CRASH!', 'GOGOGO', 'FUSH', 'BOING', '¡POW!', 'TSK', 'KRAK', 'WHOOSH', 'DON'];
  const pick = (a, r) => a[Math.floor(r() * a.length)];
  const rnd = (r, a, b) => a + (b - a) * r();

  function hsl(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return U.rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
  }

  function randomBubble(x, y, fonts) {
    const r = Math.random;
    const shapes = SHAPES.filter(s => s.id !== 'libre' && s.id !== 'dialogo');
    const sh = pick(shapes, r);
    let th = pick(THEMES, r);
    if (r() < 0.45) {
      // paleta inventada
      const h = Math.floor(r() * 360);
      const dark = r() < 0.25;
      th = { id: 'rand', s: dark
        ? { fill: hsl(h, 45, 14), stroke: hsl(h, 85, 70), strokeWidth: Math.round(rnd(r, 2, 6)) }
        : { fill: hsl(h, rnd(r, 55, 95), rnd(r, 88, 96)), stroke: hsl(h, rnd(r, 50, 80), rnd(r, 18, 40)), strokeWidth: Math.round(rnd(r, 2, 7)) },
        t: { color: dark ? hsl(h, 80, 85) : hsl(h, 70, 18) } };
      if (r() < 0.2) { th.s.strokeStyle = 'dashed'; }
      if (r() < 0.2) th.s.border2 = { on: true, style: pick(['solid', 'dashed'], r), color: th.s.stroke, width: Math.round(rnd(r, 1.5, 4) * 2) / 2, offset: Math.round(rnd(r, -10, 14)), dashLen: Math.round(rnd(r, 6, 16)), dashGap: Math.round(rnd(r, 4, 12)) };
      if (r() < 0.3) { const h2 = (h + Math.round(rnd(r, 20, 90))) % 360; th.s.fillType = pick(['linear', 'radial', 'reflect'], r); th.s.grad = { angle: Math.round(rnd(r, 0, 180)), cx: 50, cy: 50, radius: 100, stops: [{ c: th.s.fill, p: 0 }, { c: hsl(h2, dark ? 45 : 80, dark ? 22 : 86), p: 100 }] }; }
      if (r() < 0.25) Object.assign(th.s, { shadow: true, shadowColor: hsl(h, 60, 20), shadowAlpha: rnd(r, 0.3, 1), shadowX: Math.round(rnd(r, -12, 12)), shadowY: Math.round(rnd(r, 4, 14)) });
      if (r() < 0.15) th.s.fillOpacity = Math.round(rnd(r, 0.5, 0.9) * 100) / 100;
    }
    const o = makeBubbleFrom(sh, th, x, y);
    const P = o.params;
    P.wobble = Math.round(rnd(r, 0, 1.1) * 100) / 100;
    P.variance = Math.round(rnd(r, 0.2, 1) * 100) / 100;
    if (o.shape === 'oval') P.squareness = Math.round(rnd(r, 0, 0.6) * 100) / 100;
    if (o.shape === 'cloud') { P.lobes = Math.round(rnd(r, 5, 18)); P.lobeDepth = Math.round(rnd(r, 0.25, 0.9) * 100) / 100; }
    if (o.shape === 'burst') { P.spikes = Math.round(rnd(r, 7, 28)); P.spikeDepth = Math.round(rnd(r, 0.3, 0.95) * 100) / 100; P.spikeCurve = Math.round(r() * 100) / 100; }
    if (o.shape === 'wavy') { P.waves = Math.round(rnd(r, 6, 60)); P.waveAmp = Math.round(rnd(r, 0.15, 0.8) * 100) / 100; }
    if (o.shape === 'electric') { P.jags = Math.round(rnd(r, 14, 50)); P.jagAmp = Math.round(rnd(r, 0.3, 1.2) * 100) / 100; P.squareness = Math.round(r() * 100) / 100; }
    if (o.shape === 'box') { P.corner = Math.round(rnd(r, 0, 0.45) * 100) / 100; }
    if (o.shape === 'flash') { P.flashLines = Math.round(rnd(r, 30, 150)); P.flashLen = Math.round(rnd(r, 0.25, 1) * 100) / 100; }
    o.w = Math.round(o.w * rnd(r, 0.85, 1.2)); o.h = Math.round(o.h * rnd(r, 0.85, 1.2));
    o.rot = Math.round(rnd(r, -8, 8));
    o.text.content = pick(SAMPLES, r);
    if (fonts && fonts.length && r() < 0.6) o.text.font = pick(fonts, r);
    if (o.tails.length) {
      const t = o.tails[0];
      t.type = o.shape === 'cloud' ? 'dots' : pick(['point', 'point', 'line', 'zigzag', 'dots'], r);
      const a = rnd(r, 0, Math.PI * 2);
      t.tx = Math.round(Math.cos(a) * o.w * 0.75); t.ty = Math.round(Math.sin(a) * o.h * 0.85);
      if (Math.abs(t.ty) < o.h * 0.5) t.ty = Math.round(o.h * 0.9);
      t.bend = Math.round(rnd(r, -0.5, 0.5) * 100) / 100;
      t.width = Math.round(rnd(r, 0.12, 0.3) * Math.min(o.w, o.h));
    }
    fitNew(o);
    return o;
  }

  function randomSfx(x, y, fonts) {
    const r = Math.random;
    const k = pick(SFX_KINDS, r);
    let c = pick(SFX_COLORS, r);
    if (r() < 0.5) {
      const h = Math.floor(r() * 360);
      c = { s: { fill: hsl(h, 90, 75), fill2: hsl((h + rnd(r, 10, 60)) % 360, 85, 40), gradient: r() < 0.8,
        outline: { color: hsl(h, 60, 12), width: Math.round(rnd(r, 4, 10)) }, outline2: { color: r() < 0.6 ? '#ffffff' : hsl(h, 70, 60), width: Math.round(rnd(r, 0, 8)) },
        shadow: { color: hsl(h, 60, 15) } } };
    }
    const o = makeSfxFrom(k, c, x, y);
    o.text.content = pick(SFX_WORDS, r);
    if (fonts && fonts.length && r() < 0.4) o.text.font = pick(fonts, r);
    o.jitter = Math.round(rnd(r, 0, 1) * 100) / 100;
    o.bend = Math.round(rnd(r, -0.5, 0.5) * 100) / 100;
    o.skew = Math.round(rnd(r, -20, 20));
    o.rot = Math.round(rnd(r, -15, 15));
    o.shadow.on = r() < 0.3;
    return o;
  }

  /* ---------- onomatopeyas: estilo según categoría y significado ---------- */
  const R2 = (a, b) => [a, b];
  const ONO_PROFILE = {
    'Golpes y combate':        { st: ['golpe:fuego', 'impacto:fuego', 'golpe:mono', 'impacto:naranja', 'pesado:fuego'], jit: R2(0.25, 0.6), rot: R2(-16, 16), skew: R2(-14, 14), bend: R2(-0.15, 0.2), size: R2(1, 1.25), shadow: 0.4 },
    'Armas y metal':           { st: ['velocidad:electrico', 'velocidad:mono', 'velocidad:gris', 'golpe:electrico'], jit: R2(0, 0.15), rot: R2(-18, 6), skew: R2(-30, -12), bend: R2(-0.05, 0.05), size: R2(0.9, 1.1), shadow: 0.6 },
    'Explosiones y disparos':  { st: ['impacto:fuego', 'impacto:naranja', 'pesado:fuego', 'temblor:fuego'], jit: R2(0.35, 0.8), rot: R2(-12, 12), skew: R2(-8, 8), bend: R2(-0.3, 0.3), size: R2(1.1, 1.35), shadow: 0.5 },
    'Rotura y crujidos':       { st: ['temblor:mono', 'temblor:gris', 'golpe:tinta', 'temblor:tinta'], jit: R2(0.7, 1.2), rot: R2(-10, 10), skew: R2(-6, 6), bend: R2(-0.1, 0.1), size: R2(0.9, 1.1), shadow: 0.1 },
    'Puertas y casa':          { st: ['golpe:mono', 'golpe:cafe', 'pesado:gris', 'arco:cafe'], jit: R2(0.1, 0.35), rot: R2(-10, 10), skew: R2(-6, 6), bend: R2(-0.1, 0.25), size: R2(0.85, 1.05), shadow: 0.2, stack: 0.5 },
    'Pasos y movimiento':      { st: ['velocidad:mono', 'golpe:tinta', 'arco:cafe', 'velocidad:gris', 'pesado:mono'], jit: R2(0.1, 0.4), rot: R2(-8, 8), skew: R2(-20, 4), bend: R2(-0.2, 0.2), size: R2(0.75, 1), shadow: 0.3, stack: 0.4 },
    'Caídas y giros':          { st: ['arco:oro', 'golpe:naranja', 'burbujas:cielo', 'arco:mono'], jit: R2(0.2, 0.5), rot: R2(-25, 25), skew: R2(-10, 10), bend: R2(-0.6, 0.6), size: R2(0.9, 1.15), shadow: 0.3 },
    'Lluvia y agua':           { st: ['susurro:hielo', 'burbujas:cielo', 'goteo:hielo', 'suave:cielo'], jit: R2(0.15, 0.45), rot: R2(-6, 10), skew: R2(8, 22), bend: R2(-0.25, 0.1), size: R2(0.8, 1.05), shadow: 0.1, stack: 0.4 },
    'Viento, fuego y clima':   { st: ['velocidad:cielo', 'susurro:hielo', 'velocidad:hielo'], jit: R2(0.1, 0.4), rot: R2(-14, 4), skew: R2(-28, -8), bend: R2(-0.35, 0.35), size: R2(0.9, 1.15), shadow: 0.3 },
    'Luz y brillo':            { st: ['arco:oro', 'suave:oro', 'arco:electrico', 'suave:cielo'], jit: R2(0.05, 0.25), rot: R2(-8, 8), skew: R2(-6, 6), bend: R2(-0.45, -0.1), size: R2(0.85, 1.05), shadow: 0.2 },
    'Insectos y animales':     { st: ['suave:verde', 'burbujas:verde', 'suave:oro', 'arco:naranja'], jit: R2(0.15, 0.45), rot: R2(-10, 10), skew: R2(-6, 6), bend: R2(-0.3, 0.35), size: R2(0.75, 1), shadow: 0.2, stack: 0.45 },
    'Besos y romance':         { st: ['suave:rosa', 'burbujas:rosa', 'arco:rosa', 'suave:lavanda'], jit: R2(0.1, 0.35), rot: R2(-12, 12), skew: R2(-6, 6), bend: R2(0.15, 0.45), size: R2(0.8, 1.05), shadow: 0.3 },
    'Corazón y emoción':       { st: ['temblor:rosa', 'suave:rosa', 'burbujas:rosa', 'arco:oro'], jit: R2(0.3, 0.75), rot: R2(-10, 10), skew: R2(-6, 6), bend: R2(-0.2, 0.3), size: R2(0.9, 1.15), shadow: 0.3, stack: 0.55 },
    'Miedo y sorpresa':        { st: ['temblor:noche', 'temblor:hielo', 'temblor:lavanda', 'terror:noche'], jit: R2(0.7, 1.2), rot: R2(-10, 10), skew: R2(-8, 8), bend: R2(-0.15, 0.15), size: R2(0.9, 1.15), shadow: 0.3 },
    'Enfado':                  { st: ['impacto:sangre', 'temblor:sangre', 'impacto:fuego', 'pesado:sangre'], jit: R2(0.45, 0.9), rot: R2(-14, 14), skew: R2(-10, 10), bend: R2(-0.15, 0.15), size: R2(1, 1.25), shadow: 0.4 },
    'Tristeza y llanto':       { st: ['goteo:hielo', 'susurro:hielo', 'susurro:lavanda', 'goteo:cielo'], jit: R2(0.15, 0.4), rot: R2(-4, 10), skew: R2(-4, 6), bend: R2(-0.4, -0.1), size: R2(0.75, 0.95), shadow: 0.1, stack: 0.4 },
    'Risas y sonrisas':        { st: ['arco:oro', 'burbujas:oro', 'suave:naranja', 'arco:rosa'], jit: R2(0.3, 0.6), rot: R2(-14, 14), skew: R2(-6, 6), bend: R2(-0.35, 0.35), size: R2(0.85, 1.1), shadow: 0.3 },
    'Miradas':                 { st: ['velocidad:noche', 'velocidad:tinta', 'pesado:noche', 'velocidad:aura'], jit: R2(0, 0.2), rot: R2(-6, 6), skew: R2(-16, 0), bend: R2(-0.05, 0.05), size: R2(0.8, 1), shadow: 0.5 },
    'Tensión y aura':          { st: ['temblor:aura', 'pesado:aura', 'terror:aura', 'temblor:noche'], jit: R2(0.35, 0.7), rot: R2(-12, 4), skew: R2(-14, -2), bend: R2(-0.1, 0.1), size: R2(1, 1.3), shadow: 0.6, stack: 0.35 },
    'Silencio y ambiente':     { st: ['susurro:gris', 'susurro:tinta', 'susurro:mono', 'suave:gris'], jit: R2(0, 0.2), rot: R2(-4, 4), skew: R2(-6, 6), bend: R2(-0.1, 0.1), size: R2(0.7, 0.95), shadow: 0 },
    'Comida y bebida':         { st: ['suave:cafe', 'burbujas:naranja', 'suave:oro', 'burbujas:rosa'], jit: R2(0.2, 0.5), rot: R2(-12, 12), skew: R2(-6, 6), bend: R2(-0.3, 0.35), size: R2(0.8, 1.05), shadow: 0.3, stack: 0.4 },
    'Cuerpo y salud':          { st: ['arco:rosa', 'temblor:rosa', 'golpe:naranja', 'suave:menta'], jit: R2(0.2, 0.6), rot: R2(-12, 12), skew: R2(-8, 8), bend: R2(-0.25, 0.25), size: R2(0.8, 1.05), shadow: 0.2 },
    'Sueño y cansancio':       { st: ['susurro:lavanda', 'suave:lavanda', 'susurro:noche', 'suave:cielo'], jit: R2(0.1, 0.35), rot: R2(-16, -4), skew: R2(-6, 6), bend: R2(-0.45, -0.1), size: R2(0.7, 0.95), shadow: 0.1 },
    'Objetos y tecnología':    { st: ['golpe:mono', 'velocidad:gris', 'pesado:gris', 'velocidad:electrico'], jit: R2(0.05, 0.3), rot: R2(-10, 10), skew: R2(-12, 8), bend: R2(-0.1, 0.1), size: R2(0.75, 1), shadow: 0.3, stack: 0.3 },
    'Vehículos y máquinas':    { st: ['velocidad:electrico', 'velocidad:gris', 'pesado:mono', 'velocidad:naranja'], jit: R2(0.05, 0.3), rot: R2(-10, 2), skew: R2(-30, -14), bend: R2(-0.05, 0.05), size: R2(0.95, 1.2), shadow: 0.7 },
    'Terror y sobrenatural':   { st: ['terror:noche', 'goteo:sangre', 'terror:aura', 'terror:toxico'], jit: R2(0.45, 0.9), rot: R2(-10, 10), skew: R2(-8, 8), bend: R2(-0.3, 0.2), size: R2(0.95, 1.2), shadow: 0.4 },
    'Texturas y estados':      { st: ['suave:rosa', 'burbujas:cielo', 'suave:menta', 'suave:cafe'], jit: R2(0.15, 0.45), rot: R2(-10, 10), skew: R2(-6, 6), bend: R2(-0.3, 0.3), size: R2(0.8, 1), shadow: 0.2 },
  };
  // el significado manda sobre la categoría cuando es claro
  const ONO_KEYWORDS = [
    [/sangre/, 'goteo:sangre'], [/fuego|llama|arder|chisporrote|parrilla|abrasador|sol de/, 'impacto:fuego'],
    [/el[eé]ctric|chispa|descarga|trueno|rayo|relámpago|interferencia/, 'temblor:electrico'],
    [/beso/, 'suave:rosa'], [/abrazo|acariciar|frotarse/, 'burbujas:rosa'], [/flechazo|enamor/, 'temblor:rosa'],
    [/llanto|lágrima|sollozo|llorar|llorosos/, 'goteo:hielo'], [/nieve|frío|congelad|tiritar|escalofr/, 'temblor:hielo'],
    [/lluvia|gota|chapote|salpic|ola|zambull|chapuzón|agua/, 'burbujas:cielo'], [/burbuj|gaseosa|hervir/, 'burbujas:cielo'],
    [/viento|brisa|ráfaga|ventarr/, 'velocidad:cielo'], [/cigarra|grillo|rana|insecto|mosquito|abejorro/, 'suave:verde'],
    [/perr|gañido/, 'burbujas:naranja'], [/gato|ronroneo|maull|miau/, 'suave:lavanda'], [/pájaro|gorrión|pollito|cuervo|búho|paloma|ruiseñor|gallo|pato/, 'arco:cielo'],
    [/villano|malvad|siniestr|macabr|espeluzn|fantasm|espectral/, 'terror:noche'], [/dormir|ronc|ronquido|bostezo|sueño|adormil/, 'susurro:lavanda'],
    [/amenaz|aura|tensión|presión|imparable|energía/, 'temblor:aura'], [/silencio|quietud|nadie responde/, 'susurro:gris'],
    [/espada|filo|tajo|cuchill|apuñal|desenvainar|metal/, 'velocidad:electrico'], [/enfad|rabia|ira\b|furia|cabreo|irrita|estribos/, 'impacto:sangre'],
    [/rico|dulzura|cremoso|meloso|esponjoso|blandito/, 'suave:rosa'], [/brillo|destello|reluciente|centelle|resplandor/, 'arco:oro'],
    [/risa|carcajada|sonris|risita/, 'arco:oro'], [/explosi|estallido|disparo|bala|metralleta/, 'impacto:fuego'],
  ];
  function onoHash(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) || 1; }

  /* Onomatopeya → SFX con personalidad. style: "personalidad:color" para forzar uno */
  function makeOno(ono, x, y, style) {
    const prof = ONO_PROFILE[ono.cat] || ONO_PROFILE['Golpes y combate'];
    const seed = onoHash(ono.cat + '|' + ono.w);
    const r = U.mulberry32(seed);
    const rr = ([a, b]) => a + (b - a) * r();
    let st = style;
    if (!st) {
      const kw = ONO_KEYWORDS.find(([re]) => re.test(ono.m));
      st = kw && r() < 0.75 ? kw[1] : prof.st[Math.floor(r() * prof.st.length)];
    }
    const [kid, cid] = st.split(':');
    const k = SFX_KINDS.find(q => q.id === kid) || SFX_KINDS[0];
    const c = SFX_COLORS.find(q => q.id === cid) || SFX_COLORS[0];
    const o = makeSfxFrom(k, c, x, y, seed);
    // texto: palabras repetidas a veces apiladas, como en el manga
    let word = ono.w;
    const parts = word.split(' ');
    if (parts.length === 2 && parts[0] === parts[1] && r() < (prof.stack || 0)) word = parts[0] + '\n' + parts[1];
    if (!word.includes('\n') && word.length <= 6 && r() < 0.35 && /[aeiou]$/.test(word)) word += r() < 0.5 ? '!' : '…';
    o.text.content = word;
    o.text.runs = null;
    o.text.size = Math.round((k.s.text.size || 150) * rr(prof.size));
    o.text.letterSpacing = Math.round((k.s.text.letterSpacing || 2) + (r() - 0.3) * 6);
    o.jitter = Math.round(rr(prof.jit) * 100) / 100;
    o.rot = Math.round(rr(prof.rot));
    o.skew = Math.round(rr(prof.skew));
    o.bend = Math.round(rr(prof.bend) * 100) / 100;
    o.shadow = Object.assign({}, o.shadow, { on: r() < prof.shadow || !!(k.s.shadow && k.s.shadow.on), x: Math.round(rr([-6, 16])), y: Math.round(rr([6, 16])) });
    o.text.lineHeight = 0.95;
    o.ono = ono.w;
    return o;
  }

  /* SFX con un estilo "personalidad:color" y una palabra concreta */
  function makeStyled(style, word, x, y) {
    const [kid, cid] = (style || 'impacto:fuego').split(':');
    const k = SFX_KINDS.find(q => q.id === kid) || SFX_KINDS[0];
    const c = SFX_COLORS.find(q => q.id === cid) || SFX_COLORS[0];
    const o = makeSfxFrom(k, c, x, y);
    o.text.content = word;
    o.text.runs = null;
    return o;
  }

  function makeCustom(poly, fill, x, y, w, h) {
    return {
      id: U.uid(), kind: 'bubble', shape: 'custom', x, y, w, h, rot: 0, seed: 1,
      params: deepMerge(PARAMS, { poly, wobble: 0 }),
      style: deepMerge(STYLE, { fill, strokeStyle: 'none', strokeWidth: 0, bleed: 2 }),
      text: deepMerge(TEXT, { content: 'Texto', fit: 'auto', auto: true }),
      tails: [], detected: true,
    };
  }

  return { LIBRARY, CATS, BASICS, THEMES, SHAPES, SFX_KINDS, SFX_COLORS, TEXT, STYLE, PARAMS, find, make,
           randomBubble, randomSfx, makeCustom, makeStyled, makeOno, fitText, canFit, defaultTail, deepMerge };
})();
