/* SpeechBubbleTool — maquetación de texto enriquecido dentro de formas y SFX.
   El texto se guarda como "runs": [{t, b?, i?, c?, s?}] donde b=negrita, i=cursiva,
   c=color y s=escala sobrescriben el estilo base solo en ese tramo. */
SB.text = (() => {
  const U = SB.util;
  const mctx = document.createElement('canvas').getContext('2d');
  const BR = { br: true };
  const EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji"';

  function fontStr(st, size) {
    return `${st.italic ? 'italic ' : ''}${st.bold ? '700' : '400'} ${size}px "${st.font}", "Comic Neue", sans-serif, ${EMOJI}`;
  }

  function setFont(ctx, st, size) {
    ctx.font = fontStr(st, size);
    try { ctx.letterSpacing = ((st.letterSpacing || 0) * size / 100) + 'px'; } catch (e) { /* no soportado */ }
  }

  /* estilo efectivo de un tramo */
  function styleOf(t, r) {
    return {
      font: (r && r.f) || t.font,
      bold: r && r.b != null ? r.b : !!t.bold,
      italic: r && r.i != null ? r.i : !!t.italic,
      color: (r && r.c) || t.color || '#111111',
      scale: (r && r.s) || 1,
      letterSpacing: t.letterSpacing || 0,
    };
  }

  function runsOf(t) {
    return t.runs && t.runs.length ? t.runs : [{ t: t.content || '' }];
  }

  function plain(runs) { return runs.map(r => r.t).join(''); }

  /* palabras → segmentos con estilo; BR = salto de línea forzado */
  function tokens(t) {
    const out = [];
    let cur = null;
    const flush = () => { if (cur && cur.length) out.push(cur); cur = null; };
    for (const r of runsOf(t)) {
      const s = t.upper ? (r.t || '').toUpperCase() : (r.t || '');
      for (const ch of Array.from(s)) {
        if (ch === '\n') { flush(); out.push(BR); continue; }
        if (ch === ' ' || ch === '\t' || ch === ' ') { flush(); continue; }
        if (!cur) cur = [];
        const last = cur[cur.length - 1];
        if (last && last.r === r) last.t += ch; else cur.push({ t: ch, r });
      }
    }
    flush();
    return out;
  }

  /* Intervalo horizontal del polígono a la altura y */
  function spanAt(poly, y) {
    const xs = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[j], b = poly[i];
      if ((a.y > y) !== (b.y > y)) xs.push(a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y));
    }
    xs.sort((p, q) => p - q);
    let best = null;
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const s = { l: xs[k], r: xs[k + 1] };
      if (s.l <= 0 && s.r >= 0) return s;
      if (!best || s.r - s.l > best.r - best.l) best = s;
    }
    return best;
  }

  function bandSpan(poly, y0, y1, padH) {
    let l = -Infinity, r = Infinity;
    for (const y of [y0, (y0 + y1) / 2, y1, y0 + (y1 - y0) * 0.25, y0 + (y1 - y0) * 0.75]) {
      const s = spanAt(poly, y);
      if (!s) return null;
      l = Math.max(l, s.l); r = Math.min(r, s.r);
    }
    l += padH; r -= padH;
    return r > l ? { l, r } : null;
  }

  /* medidor con memoria para un tamaño base */
  function measurer(t, size) {
    const memo = new Map();
    const segW = seg => {
      const st = styleOf(t, seg.r);
      const k = st.font + st.bold + st.italic + st.scale + '|' + seg.t;
      let v = memo.get(k);
      if (v === undefined) { setFont(mctx, st, size * st.scale); v = mctx.measureText(seg.t).width; memo.set(k, v); }
      return v;
    };
    const tokW = tok => tok.reduce((s, g) => s + segW(g), 0);
    setFont(mctx, styleOf(t, null), size);
    const space = mctx.measureText(' ').width;
    return { segW, tokW, space };
  }

  function tryLayout(poly, t, toks, size, padH, padV, scaleW = 1) {
    const M = measurer(t, size);
    const lh = size * (t.lineHeight || 1.15);
    const bb = U.bounds(poly);
    const avail = bb.h - padV * 2;
    for (let n = 1; n <= 60; n++) {
      const blockH = n * lh;
      if (blockH > avail + 0.01) return null;
      const top = -blockH / 2;
      const lines = [];
      let wi = 0, ok = true;
      for (let i = 0; i < n; i++) {
        const y0 = top + i * lh, y1 = y0 + lh;
        const sp = bandSpan(poly, y0 - padV * 0.35, y1 + padV * 0.35, padH);
        if (!sp) { ok = false; break; }
        const cx = (sp.l + sp.r) / 2;
        const half = (sp.r - sp.l) / 2 * scaleW;
        const W = half * 2;
        const lt = [];
        let w = 0;
        while (wi < toks.length) {
          const tk = toks[wi];
          if (tk === BR) { wi++; break; }
          const tw = M.tokW(tk);
          const nw = lt.length ? w + M.space + tw : tw;
          if (nw <= W) { lt.push(tk); w = nw; wi++; }
          else { if (!lt.length) ok = false; break; }
        }
        if (!ok) break;
        lines.push({ toks: lt, l: cx - half, r: cx + half, y: (y0 + y1) / 2, w });
        if (wi >= toks.length && i < n - 1) { ok = false; break; }
      }
      if (ok && wi >= toks.length) return { size, lh, lines, space: M.space };
    }
    return null;
  }

  const cache = new Map();

  function textPoly(o, bodyPts) {
    const t = o.text;
    return bodyPts.map(p => U.rot(p.x - (t.ox || 0), p.y - (t.oy || 0), -(t.rot || 0)));
  }

  function layout(o, bodyPts) {
    const t = o.text;
    const B2 = o.style && o.style.border2 && o.style.border2.on && (o.style.border2.offset ?? 10) < 0 ? o.style.border2 : null;
    const key = JSON.stringify([t, o.w, o.h, o.shape, o.seed, o.params, B2, bodyPts.length]) + SB.fontsVersion;
    const c = cache.get(key);
    if (c) return c;
    const poly = textPoly(o, bodyPts);
    const toks = tokens(t);
    // un segundo borde por dentro también cuenta como margen
    const pad = (t.padding ?? 0.1) * Math.min(o.w, o.h) + (B2 ? -B2.offset + (B2.width || 2) : 0);
    const padH = pad, padV = pad * 0.8;
    let res = null;
    if (!toks.length) res = { size: t.size, lh: t.size, lines: [], space: 0 };
    else if (t.auto !== false) {
      let lo = 4, hi = Math.max(4, Math.round(t.size || 60)), best = null;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const r = tryLayout(poly, t, toks, mid, padH, padV);
        if (r) { best = r; lo = mid + 1; } else hi = mid - 1;
      }
      res = best;
    } else {
      res = tryLayout(poly, t, toks, t.size, padH, padV);
    }
    if (res && res.lines.length > 1 && t.balance !== false) {
      let lo = 0.4, hi = 1, best = res;
      for (let k = 0; k < 7; k++) {
        const mid = (lo + hi) / 2;
        const r = tryLayout(poly, t, toks, res.size, padH, padV, mid);
        if (r && r.lines.length === res.lines.length) { best = r; hi = mid; } else lo = mid;
      }
      const full = tryLayout(poly, t, toks, res.size, padH, padV, 1);
      if (full && full.lines.length === best.lines.length) {
        best.lines.forEach((ln, i) => { ln.l = full.lines[i].l; ln.r = full.lines[i].r; });
      }
      res = best;
    }
    if (!res) res = overflowLayout(poly, t, toks);
    cache.set(key, res);
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    return res;
  }

  function overflowLayout(poly, t, toks) {
    const size = t.auto !== false ? 4 : t.size;
    const M = measurer(t, size);
    const bb = U.bounds(poly);
    const W = bb.w * 0.8;
    const lines = [];
    let cur = [], w = 0;
    for (const tk of toks) {
      if (tk === BR) { lines.push({ toks: cur, w }); cur = []; w = 0; continue; }
      const tw = M.tokW(tk);
      const nw = cur.length ? w + M.space + tw : tw;
      if (nw > W && cur.length) { lines.push({ toks: cur, w }); cur = [tk]; w = tw; } else { cur.push(tk); w = nw; }
    }
    lines.push({ toks: cur, w });
    const lh = size * (t.lineHeight || 1.15);
    const top = -lines.length * lh / 2;
    return { size, lh, overflow: true, space: M.space, lines: lines.map((ln, i) => ({ ...ln, l: -W / 2, r: W / 2, y: top + (i + 0.5) * lh })) };
  }

  /* x inicial (izquierda) de una línea según alineación */
  function lineStart(ln, align) {
    if (align === 'left') return ln.l;
    if (align === 'right') return ln.r - ln.w;
    const c = ln.r - ln.l >= ln.w ? U.clamp(0, ln.l + ln.w / 2, ln.r - ln.w / 2) : (ln.l + ln.r) / 2;
    return c - ln.w / 2;
  }

  /* Dibuja el texto en el marco local de la burbuja */
  function drawBubbleText(ctx, o, lay) {
    const t = o.text;
    if (!lay || !lay.lines.length) return;
    ctx.save();
    ctx.translate(t.ox || 0, t.oy || 0);
    ctx.rotate((t.rot || 0) * U.DEG);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    const align = t.align || 'center';
    const dy = lay.size * (t.baselineFix ?? 0.06);
    const M = measurer(t, lay.size);
    const walk = fn => {
      for (const ln of lay.lines) {
        let x = lineStart(ln, align);
        ln.toks.forEach((tok, ti) => {
          if (ti) x += M.space;
          for (const seg of tok) {
            const st = styleOf(t, seg.r);
            setFont(ctx, st, lay.size * st.scale);
            fn(seg, st, x, ln.y + dy);
            x += M.segW(seg);
          }
        });
      }
    };
    if (t.strokeWidth > 0) {
      ctx.strokeStyle = t.strokeColor || '#ffffff';
      ctx.lineWidth = t.strokeWidth * 2 * lay.size / 60;
      walk((seg, st, x, y) => ctx.strokeText(seg.t, x, y));
    }
    walk((seg, st, x, y) => { ctx.fillStyle = st.color; ctx.fillText(seg.t, x, y); });
    ctx.restore();
  }

  /* ---------------- SFX ---------------- */
  const sfxCache = new Map();
  function sfxLayout(o) {
    const t = o.text;
    const key = JSON.stringify([t, o.jitter, o.bend, o.seed]) + SB.fontsVersion;
    let L = sfxCache.get(key);
    if (L) return L;
    const rng = U.mulberry32(o.seed || 1);
    const size = t.size || 120;
    const ls = (t.letterSpacing || 0) * size / 100;
    const lh = size * (t.lineHeight || 1.0);
    const jit = o.jitter || 0;
    // líneas de caracteres con su tramo
    const lines = [[]];
    for (const r of runsOf(t)) {
      const s = t.upper ? (r.t || '').toUpperCase() : (r.t || '');
      for (const ch of Array.from(s)) {
        if (ch === '\n') lines.push([]); else lines[lines.length - 1].push({ ch, r });
      }
    }
    const glyphs = [];
    lines.forEach((chars, li) => {
      const adv = chars.map(g => {
        const st = styleOf(t, g.r);
        setFont(mctx, { ...st, letterSpacing: 0 }, size * st.scale);
        return mctx.measureText(g.ch).width + ls;
      });
      const W = adv.reduce((s, x) => s + x, 0) - ls;
      let x = -W / 2;
      const yBase = (li - (lines.length - 1) / 2) * lh;
      const bend = o.bend || 0;
      const R = Math.abs(bend) > 0.01 ? Math.max(W, size) / (bend * Math.PI) : 0;
      chars.forEach((g, i) => {
        const cx = x + adv[i] / 2;
        x += adv[i];
        if (g.ch === ' ') return;
        let px = cx, py = yBase, ang = 0;
        if (R) { const phi = cx / R; px = R * Math.sin(phi); py = yBase + R * (1 - Math.cos(phi)); ang = phi; }
        const jr = (rng() - 0.5) * 2 * jit * 25 * U.DEG;
        const jy = (rng() - 0.5) * 2 * jit * 0.22 * size;
        const js = 1 + (rng() - 0.5) * 2 * jit * 0.3;
        glyphs.push({ ch: g.ch, r: g.r, x: px, y: py + jy, a: ang + jr, s: js });
      });
    });
    const pad = size * 0.6 * (1 + jit * 0.3);
    const xs = glyphs.map(g => g.x), ys = glyphs.map(g => g.y);
    const bb = glyphs.length
      ? { x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, y0: Math.min(...ys) - pad, y1: Math.max(...ys) + pad }
      : { x0: -size, x1: size, y0: -size / 2, y1: size / 2 };
    L = { glyphs, size, bb };
    sfxCache.set(key, L);
    if (sfxCache.size > 300) sfxCache.delete(sfxCache.keys().next().value);
    return L;
  }

  function drawSfx(ctx, o) {
    const L = sfxLayout(o);
    const t = o.text;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate((o.rot || 0) * U.DEG);
    if (o.skew) ctx.transform(1, 0, Math.tan(o.skew * U.DEG), 1, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const w1 = o.outline?.width || 0, w2 = o.outline2?.width || 0;
    const pass = (fn) => {
      for (const g of L.glyphs) {
        const st = styleOf(t, g.r);
        ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.a); ctx.scale(g.s, g.s);
        setFont(ctx, { ...st, letterSpacing: 0 }, L.size * st.scale);
        fn(g, st);
        ctx.restore();
      }
    };
    if (o.shadow?.on) {
      ctx.save();
      ctx.translate(o.shadow.x || 0, o.shadow.y || 0);
      ctx.fillStyle = ctx.strokeStyle = o.shadow.color || '#000';
      ctx.lineWidth = 2 * (w1 + w2);
      pass(g => { if (w1 + w2 > 0) ctx.strokeText(g.ch, 0, 0); ctx.fillText(g.ch, 0, 0); });
      ctx.restore();
    }
    if (w2 > 0) { ctx.strokeStyle = o.outline2.color; ctx.lineWidth = 2 * (w1 + w2); pass(g => ctx.strokeText(g.ch, 0, 0)); }
    if (w1 > 0) { ctx.strokeStyle = o.outline.color; ctx.lineWidth = 2 * w1; pass(g => ctx.strokeText(g.ch, 0, 0)); }
    let grad = null;
    if (o.gradient) {
      grad = ctx.createLinearGradient(0, L.bb.y0 + L.size * 0.4, 0, L.bb.y1 - L.size * 0.4);
      grad.addColorStop(0, o.fill || '#fff'); grad.addColorStop(1, o.fill2 || '#f80');
    }
    pass(g => {
      // un color propio del tramo gana al relleno del SFX
      ctx.fillStyle = g.r && g.r.c ? g.r.c : (grad || o.fill || '#fff');
      ctx.fillText(g.ch, 0, 0);
    });
    ctx.restore();
  }

  function clearCaches() { cache.clear(); sfxCache.clear(); }

  return { layout, drawBubbleText, sfxLayout, drawSfx, clearCaches, setFont, fontStr, styleOf, runsOf, plain, mctx };
})();
