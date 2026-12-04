/* SpeechBubbleTool — editor de texto enriquecido (estilo por palabra) y selector de emojis */
SB.rte = (() => {
  const U = SB.util;

  const EMOJIS = {
    'Reacciones': '😀😂🤣😊😍🥰😘😳😱😭😡🤬😤🥺😏🙄😴🤔😅😇😈💀👀🙈',
    'Manga': '💢💦💧💨💤💥✨⭐🌟💫❗❕❓❔‼️⁉️♪♫🎵💡🔥⚡💯',
    'Corazones': '❤️🧡💛💚💙💜🖤🤍💕💞💓💗💖💘💔❣️',
    'Gestos': '👍👎👌✌️🤞👏🙏💪👋🤝🫶👉👈☝️',
    'Objetos': '🌸🍀🌙☀️☁️🌧️❄️🎉🎁🍰🍵☕🍜🍙🗡️💣',
  };

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function rgbHex(c) {
    if (!c) return null;
    if (c[0] === '#') return c.toLowerCase();
    const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    return m ? U.rgbToHex(+m[1], +m[2], +m[3]) : null;
  }

  /* runs → HTML del editor */
  function toHTML(runs) {
    return (runs || []).map(r => {
      const txt = esc(r.t).replace(/\n/g, '<br>');
      const st = [];
      if (r.b != null) st.push(`font-weight:${r.b ? 700 : 400}`);
      if (r.i != null) st.push(`font-style:${r.i ? 'italic' : 'normal'}`);
      if (r.c) st.push(`color:${r.c}`);
      if (r.s && r.s !== 1) st.push(`font-size:${r.s}em`);
      if (!st.length) return txt;
      return `<span ${r.s && r.s !== 1 ? `data-s="${r.s}" ` : ''}style="${st.join(';')}">${txt}</span>`;
    }).join('');
  }

  /* DOM del editor → runs relativos al estilo base */
  function parse(root, base) {
    const pieces = [];
    const push = (t, st) => pieces.push({ t, ...st });
    const walk = (node, st, first) => {
      if (node.nodeType === 3) { if (node.data) push(node.data.replace(/ /g, ' '), st); return; }
      if (node.nodeType !== 1) return;
      const el = node;
      if (el.tagName === 'BR') { push('\n', st); return; }
      const s2 = { ...st };
      const tag = el.tagName;
      if (tag === 'B' || tag === 'STRONG') s2.b = true;
      if (tag === 'I' || tag === 'EM') s2.i = true;
      const fw = el.style.fontWeight;
      if (fw) s2.b = fw === 'bold' || fw === 'bolder' || +fw >= 600;
      const fs = el.style.fontStyle;
      if (fs) s2.i = fs === 'italic' || fs === 'oblique';
      const col = el.style.color || (tag === 'FONT' && el.getAttribute('color'));
      if (col) s2.c = rgbHex(col);
      if (el.dataset && el.dataset.s) s2.s = +el.dataset.s;
      const block = tag === 'DIV' || tag === 'P';
      if (block && el !== root && pieces.length && !pieces[pieces.length - 1].t.endsWith('\n')) push('\n', st);
      el.childNodes.forEach(n => walk(n, s2));
    };
    walk(root, {});
    // normalizar contra la base y fusionar tramos iguales
    const baseC = (base.color || '#111111').toLowerCase();
    const runs = [];
    for (const p of pieces) {
      const r = { t: p.t };
      if (p.b != null && p.b !== !!base.bold) r.b = p.b;
      if (p.i != null && p.i !== !!base.italic) r.i = p.i;
      if (p.c && p.c !== baseC) r.c = p.c;
      if (p.s && Math.abs(p.s - 1) > 0.001) r.s = p.s;
      const last = runs[runs.length - 1];
      if (last && last.b === r.b && last.i === r.i && last.c === r.c && last.s === r.s) last.t += r.t;
      else runs.push(r);
    }
    // quitar saltos de línea finales (Chrome añade un <br> de relleno)
    while (runs.length && /\n$/.test(runs[runs.length - 1].t)) {
      const l = runs[runs.length - 1];
      l.t = l.t.replace(/\n+$/, '');
      if (!l.t) runs.pop(); else break;
    }
    const plain = runs.map(r => r.t).join('');
    const styled = runs.some(r => r.b != null || r.i != null || r.c || r.s);
    return { runs: styled ? runs : null, plain };
  }

  /* ---------- emojis ---------- */
  let emojiTarget = null;
  function emojiPop() {
    const pop = document.getElementById('emojiPop');
    if (!pop.dataset.built) {
      pop.dataset.built = '1';
      for (const [cat, str] of Object.entries(EMOJIS)) {
        const c = document.createElement('div'); c.className = 'cat'; c.textContent = cat; pop.appendChild(c);
        const g = document.createElement('div'); g.className = 'grid';
        const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(str)].map(x => x.segment) : Array.from(str);
        seg.forEach(e => {
          const sp = document.createElement('span'); sp.textContent = e;
          sp.onmousedown = ev => { ev.preventDefault(); if (emojiTarget) emojiTarget(e); };
          g.appendChild(sp);
        });
        pop.appendChild(g);
      }
      const n = document.createElement('p'); n.className = 'note';
      n.textContent = 'También puedes pegar cualquier emoji copiado del navegador (Win + . abre el panel de Windows).';
      pop.appendChild(n);
      document.addEventListener('mousedown', ev => {
        if (!pop.contains(ev.target) && !ev.target.closest('.emoji-btn')) pop.classList.remove('open');
      });
    }
    return pop;
  }

  /* ---------- kaomojis ---------- */
  let kaoTarget = null, kaoCat = 'Todas';
  function kaoPop() {
    const pop = document.getElementById('kaoPop');
    if (!pop.dataset.built) {
      pop.dataset.built = '1';
      const q = document.createElement('input'); q.type = 'text'; q.placeholder = 'Buscar categoría: amor, gato, enfado, mesa…';
      const cats = document.createElement('div'); cats.className = 'kao-cats';
      const list = document.createElement('div'); list.className = 'kao-list';
      pop.append(q, cats, list);
      const fold = x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const ALIAS = { 'Lucha y acción': 'pelea mesa tableflip arma', 'Indiferencia': 'shrug meh', 'Perros y animales': 'oso perro pez pajaro', 'Comida': 'comer', 'Dormir': 'sueño', 'Amor': 'beso corazon', 'Enfado': 'ira rabia' };
      const draw = () => {
        const f = fold(q.value.trim());
        cats.innerHTML = ''; list.innerHTML = '';
        const names = ['Todas'].concat(Object.keys(SB.jp.KAO));
        names.forEach(n => {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = n;
          if (n === kaoCat) b.className = 'on';
          b.onmousedown = e => e.preventDefault();
          b.onclick = () => { kaoCat = n; draw(); };
          cats.appendChild(b);
        });
        for (const [cat, arr] of Object.entries(SB.jp.KAO)) {
          if (kaoCat !== 'Todas' && cat !== kaoCat) continue;
          if (f && !fold(cat + ' ' + (ALIAS[cat] || '')).includes(f)) continue;
          const h = document.createElement('span'); h.className = 'cat'; h.textContent = cat; list.appendChild(h);
          arr.forEach(k => {
            const sp = document.createElement('span'); sp.textContent = k; sp.title = k;
            sp.onmousedown = ev => { ev.preventDefault(); if (kaoTarget) kaoTarget(k); };
            list.appendChild(sp);
          });
        }
        if (!list.children.length) list.innerHTML = '<span class="cat">Sin resultados</span>';
      };
      q.oninput = draw;
      q.onkeydown = e => e.stopPropagation();
      pop._draw = draw;
      draw();
      document.addEventListener('mousedown', ev => {
        if (!pop.contains(ev.target) && !ev.target.closest('.kao-btn')) pop.classList.remove('open');
      });
    }
    return pop;
  }

  /* Crea barra + editor para el objeto o (bubble o sfx). onChange(final) se llama tras editar. */
  function create(o, onChange) {
    const wrap = document.createElement('div');
    const bar = document.createElement('div'); bar.className = 'rte-bar';
    const ed = document.createElement('div'); ed.className = 'rte'; ed.contentEditable = 'true'; ed.spellcheck = false;
    wrap.append(bar, ed);

    const applyBase = () => {
      const t = o.text;
      ed.style.fontFamily = `"${t.font}", sans-serif, "Segoe UI Emoji", "Noto Color Emoji"`;
      ed.style.fontWeight = t.bold ? 700 : 400;
      ed.style.fontStyle = t.italic ? 'italic' : 'normal';
      ed.style.color = o.kind === 'sfx' ? (o.fill || '#111') : (t.color || '#111');
      ed.style.textTransform = t.upper ? 'uppercase' : 'none';
      const c = ed.style.color;
      const hex = rgbHex(c) || '#111111';
      const lum = parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11;
      ed.classList.toggle('dark', lum > 128);
    };
    const load = () => {
      const t = o.text;
      ed.innerHTML = t.runs && t.runs.length ? toHTML(t.runs) : esc(t.content || '').replace(/\n/g, '<br>');
      applyBase();
    };
    load();

    let saved = null;
    const saveSel = () => {
      const s = document.getSelection();
      if (s.rangeCount && ed.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange();
    };
    document.addEventListener('selectionchange', saveSel);
    const restore = () => {
      ed.focus();
      if (saved) { const s = document.getSelection(); s.removeAllRanges(); s.addRange(saved); }
    };
    const baseOf = () => ({ bold: o.text.bold, italic: o.text.italic, color: o.kind === 'sfx' ? (o.fill || '#ffffff') : o.text.color });
    const sync = (final) => {
      const r = parse(ed, baseOf());
      o.text.runs = r.runs;
      o.text.content = r.plain;
      onChange(final);
    };
    const cmd = (name, val) => {
      restore();
      document.execCommand('styleWithCSS', false, true);
      document.execCommand(name, false, val);
      sync(true);
    };
    const scale = s => {
      restore();
      document.execCommand('styleWithCSS', false, false);
      document.execCommand('fontSize', false, '7');
      document.execCommand('styleWithCSS', false, true);
      let lastSpan = null;
      ed.querySelectorAll('font[size="7"]').forEach(f => {
        const sp = document.createElement('span');
        sp.dataset.s = s; sp.style.fontSize = s + 'em';
        if (f.getAttribute('color')) sp.style.color = f.getAttribute('color');
        while (f.firstChild) sp.appendChild(f.firstChild);
        sp.querySelectorAll('[data-s]').forEach(n => { delete n.dataset.s; n.style.fontSize = ''; });
        f.replaceWith(sp);
        lastSpan = lastSpan || sp;
        lastSpan._end = sp;
      });
      if (lastSpan) {
        const r = document.createRange();
        r.setStartBefore(lastSpan); r.setEndAfter(lastSpan._end);
        const s = document.getSelection(); s.removeAllRanges(); s.addRange(r);
        saved = r.cloneRange();
      }
      sync(true);
    };

    const btn = (html, title, fn, cls) => {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.title = title;
      if (cls) b.className = cls;
      b.onmousedown = e => e.preventDefault();
      b.onclick = fn;
      bar.appendChild(b); return b;
    };
    btn('<b>B</b>', 'Negrita en lo seleccionado (Ctrl+B)', () => cmd('bold'));
    btn('<i>I</i>', 'Cursiva en lo seleccionado (Ctrl+I)', () => cmd('italic'));
    const col = document.createElement('input'); col.type = 'color'; col.value = '#e53935';
    col.title = 'Color de lo seleccionado';
    col.onmousedown = () => saveSel();
    col.onchange = () => cmd('foreColor', col.value);
    bar.appendChild(col);
    btn('A', 'Aplicar de nuevo el último color', () => cmd('foreColor', col.value)).style.color = '#ff6b6b';
    const sz = document.createElement('select');
    sz.title = 'Tamaño relativo de lo seleccionado';
    [['', 'Tam.'], ['0.6', '60%'], ['0.8', '80%'], ['1', '100%'], ['1.25', '125%'], ['1.5', '150%'], ['2', '200%']].forEach(([v, t]) => {
      const op = document.createElement('option'); op.value = v; op.textContent = t; sz.appendChild(op);
    });
    sz.onmousedown = () => saveSel();
    sz.onchange = () => { if (sz.value) scale(+sz.value); sz.value = ''; };
    bar.appendChild(sz);
    btn('⌫', 'Quitar formato de lo seleccionado', () => {
      restore();
      document.execCommand('removeFormat');
      const s = document.getSelection();
      if (s.rangeCount) ed.querySelectorAll('[data-s]').forEach(n => { if (s.containsNode(n, true)) { delete n.dataset.s; n.style.fontSize = ''; } });
      sync(true);
    });
    btn('⟲', 'Quitar TODO el formato por palabras', () => { o.text.runs = null; load(); onChange(true); });
    const eb = btn('😀', 'Emojis', e => {
      const pop = emojiPop();
      emojiTarget = em => {
        restore();
        const s = document.getSelection();
        if (s.rangeCount) s.collapseToEnd();
        document.execCommand('insertText', false, em); sync(true);
      };
      const r = eb.getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(window.innerWidth - 316, r.left - 260)) + 'px';
      pop.style.top = (r.bottom + 6) + 'px';
      pop.classList.toggle('open');
      document.getElementById('kaoPop').classList.remove('open');
    }, 'emoji-btn');
    const kb = btn('(^‿^)', 'Kaomojis por categoría', () => {
      const pop = kaoPop();
      kaoTarget = k => {
        restore();
        const s = document.getSelection();
        if (s.rangeCount) {
          s.collapseToEnd();
          const r = s.getRangeAt(0).cloneRange(); r.setStart(ed, 0);
          const before = r.toString();
          if (before && !/\s$/.test(before)) k = ' ' + k;
        }
        document.execCommand('insertText', false, k); sync(true);
      };
      const r = kb.getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(window.innerWidth - 396, r.left - 300)) + 'px';
      pop.style.top = (r.bottom + 6) + 'px';
      pop.classList.toggle('open');
      document.getElementById('emojiPop').classList.remove('open');
    }, 'kao-btn');

    ed.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); document.execCommand('insertLineBreak'); }
      e.stopPropagation();
    });
    ed.addEventListener('paste', e => {
      e.preventDefault();
      const txt = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, txt);
    });
    ed.addEventListener('input', () => sync(false));
    ed.addEventListener('blur', () => onChange(true));

    wrap.refreshBase = applyBase;
    wrap.reload = load;
    wrap.editor = ed;
    wrap.dispose = () => document.removeEventListener('selectionchange', saveSel);
    return wrap;
  }

  return { create, parse, toHTML };
})();
