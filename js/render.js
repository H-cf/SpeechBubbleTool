/* SpeechBubbleTool — render de la escena.
   Truco de fusión: primero se trazan TODOS los bordes del grupo (al doble de grosor)
   y luego se rellenan TODAS las formas: el contorno queda continuo entre cuerpo,
   colas y conectores, sin costuras. */
SB.render = (() => {
  const U = SB.util, S = SB.shapes, T = SB.text;
  let layer = null, layer2 = null;

  /* Lienzo auxiliar del tamaño del contexto con su misma transformación */
  function aux(ctx, which) {
    let c = which === 2 ? layer2 : layer;
    if (!c) { c = document.createElement('canvas'); if (which === 2) layer2 = c; else layer = c; }
    if (c.width !== ctx.canvas.width || c.height !== ctx.canvas.height) { c.width = ctx.canvas.width; c.height = ctx.canvas.height; }
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(ctx.getTransform());
    return g;
  }
  /* Pinta en g la unión de varias formas con una opacidad única (sin solapes más oscuros) */
  function unionAlpha(g, alpha, paint) {
    const h = aux(g, 2);
    paint(h);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.drawImage(h.canvas, 0, 0); g.restore();
  }

  function worldPts(o, pts) { return pts.map(p => U.toWorld(o, p)); }

  function sharpShape(o) { return o.shape === 'burst' || o.shape === 'electric'; }

  /* Construye los polígonos (mundo) de un grupo de burbujas unidas */
  function groupItems(members, cons, byId) {
    const items = [], decor = [], plates = [], lines = [];
    for (const b of members) {
      const body = S.body(b);
      const st = b.style;
      if (b.shape !== 'none' && !b.lasso) {
        items.push({ pts: worldPts(b, body), st, b, sharp: sharpShape(b) || (b.tails || []).some(t => S.isNotch(b, t)) });
        for (const t of b.tails || []) {
          for (const tp of S.tail(b, t, body)) {
            if (t.type === 'line') lines.push({ pts: worldPts(b, tp), color: st.strokeStyle === 'none' ? (st.stroke || '#111') : st.stroke });
            else items.push({ pts: worldPts(b, tp), st, b, tail: true, sharp: t.type === 'zigzag' });
          }
        }
      }
      if (b.shape === 'flash') {
        for (const lp of S.flashLines(b, body)) decor.push({ pts: worldPts(b, lp), color: st.stroke });
      }
      if (b.shape === 'dialog' && b.name) plates.push(b);
    }
    for (const c of cons) {
      const A = byId[c.a], B = byId[c.b];
      const g = S.connector(c, A, B);
      items.push({ pts: g.poly, st: A.style, b: A, sharp: false });
    }
    return { items, decor, plates, lines };
  }

  function rings(st) {
    const w = st.strokeWidth || 0;
    if (st.strokeStyle === 'none' || w <= 0) return [];
    if (st.strokeStyle === 'double') return [
      { w: w * 7, c: st.stroke }, { w: w * 4.4, c: st.fill }, { w: w * 2, c: st.stroke }];
    if (st.strokeStyle === 'dashed') return [{ w: w * 2, c: st.stroke, dash: [st.dashLen || w * 5, st.dashGap || w * 3.5] }];
    return [{ w: w * 2, c: st.stroke }];
  }

  /* ---------- relleno en degradado ---------- */
  function fillFor(g, it) {
    const st = it.st, b = it.b;
    const type = st.fillType || 'solid';
    if (type === 'solid' || !b || !st.grad || !(st.grad.stops || []).length) return st.fill;
    const G = st.grad;
    let stops = G.stops.slice().sort((p, q) => p.p - q.p);
    let gr;
    if (type === 'linear' || type === 'reflect') {
      const a = (G.angle ?? 90) * U.DEG;
      const ext = Math.abs(b.w / 2 * Math.cos(a)) + Math.abs(b.h / 2 * Math.sin(a));
      const d = U.rot(Math.cos(a), Math.sin(a), b.rot || 0);
      gr = g.createLinearGradient(b.x - d.x * ext, b.y - d.y * ext, b.x + d.x * ext, b.y + d.y * ext);
      if (type === 'reflect') stops = stops.map(q => ({ c: q.c, p: q.p / 2 })).concat(stops.slice().reverse().map(q => ({ c: q.c, p: 100 - q.p / 2 })));
    } else {
      const c = U.toWorld(b, { x: ((G.cx ?? 50) - 50) / 100 * b.w, y: ((G.cy ?? 50) - 50) / 100 * b.h });
      if (type === 'conic' && g.createConicGradient) gr = g.createConicGradient(((G.angle ?? 0) - 90 + (b.rot || 0)) * U.DEG, c.x, c.y);
      else gr = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, Math.max(1, Math.hypot(b.w / 2, b.h / 2) * (G.radius ?? 100) / 100));
    }
    stops.forEach(q => { try { gr.addColorStop(U.clamp(q.p, 0, 100) / 100, q.c); } catch (e) {} });
    return gr;
  }

  /* ---------- segundo borde: contorno desplazado del grupo (rasterizado y retrazado) ---------- */
  const offCache = new Map();
  function offsetContours(items, members, cons, off) {
    const key = JSON.stringify([members.map(b => [b.x, b.y, b.w, b.h, b.rot, b.seed, b.shape, b.params, b.tails]), cons.map(c => [c.a, c.b, c.width, c.pinch, c.bend, c.style]), off]);
    let v = offCache.get(key);
    if (v) return v;
    const all = []; items.forEach(it => it.pts.forEach(p => all.push(p)));
    const bb = U.bounds(all);
    const m = Math.max(0, off) + 6;
    const W0 = bb.w + m * 2, H0 = bb.h + m * 2;
    const sc = Math.min(2, 900 / Math.max(W0, H0, 1));
    const W = Math.ceil(W0 * sc) + 2, H = Math.ceil(H0 * sc) + 2;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.setTransform(sc, 0, 0, sc, (m - bb.x0) * sc + 1, (m - bb.y0) * sc + 1);
    g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = 'round';
    const paths = items.map(it => U.pathFrom(it.pts));
    paths.forEach(p => g.fill(p));
    if (off > 0) { g.lineWidth = off * 2; paths.forEach(p => g.stroke(p)); }
    else if (off < 0) { g.globalCompositeOperation = 'destination-out'; g.lineWidth = -off * 2; paths.forEach(p => g.stroke(p)); }
    const data = g.getImageData(0, 0, W, H).data;
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] > 127 ? 1 : 0;
    // cada pieza separada da su propio contorno
    const lab = new Int32Array(W * H); let n = 0; const comps = [];
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i] || lab[i]) continue;
      n++; const st = [i]; lab[i] = n; let cnt = 0;
      while (st.length) {
        const j = st.pop(); cnt++; const x = j % W;
        if (x > 0 && mask[j - 1] && !lab[j - 1]) { lab[j - 1] = n; st.push(j - 1); }
        if (x < W - 1 && mask[j + 1] && !lab[j + 1]) { lab[j + 1] = n; st.push(j + 1); }
        if (j >= W && mask[j - W] && !lab[j - W]) { lab[j - W] = n; st.push(j - W); }
        if (j + W < mask.length && mask[j + W] && !lab[j + W]) { lab[j + W] = n; st.push(j + W); }
      }
      if (cnt > 30) comps.push(n);
    }
    v = [];
    for (const id of comps) {
      const mk = new Uint8Array(W * H);
      for (let i = 0; i < mk.length; i++) mk[i] = lab[i] === id ? 1 : 0;
      const ct = SB.detect.trace(mk, W, H);
      if (ct.length < 6) continue;
      v.push(SB.detect.rdpClosed(ct, 0.6).map(q => ({ x: (q.x + 0.5 - 1) / sc - m + bb.x0, y: (q.y + 0.5 - 1) / sc - m + bb.y0 })));
    }
    offCache.set(key, v);
    if (offCache.size > 120) offCache.delete(offCache.keys().next().value);
    return v;
  }

  function drawBorder2(g, items, members, cons) {
    const owner = members.find(b => b.style && b.style.border2 && b.style.border2.on && !b.lasso);
    if (!owner) return;
    const st = owner.style, B2 = st.border2;
    const w1 = st.strokeStyle === 'none' ? 0 : (st.strokeWidth || 0);
    const w2 = Math.max(0.5, B2.width || 2);
    const gap = B2.offset ?? 10;
    // distancia medida entre bordes: por fuera desde el borde exterior del primero; por dentro desde la línea de contorno
    const off = gap >= 0 ? w1 + gap + w2 / 2 : gap - w2 / 2;
    // por dentro sigue solo el cuerpo (y conectores): no se mete en las colas
    const src = off < 0 ? items.filter(it => !it.tail) : items;
    const contours = offsetContours(src.length ? src : items, members, cons, off);
    g.save();
    g.lineJoin = 'round'; g.lineCap = B2.style === 'dashed' ? 'butt' : 'round';
    g.lineWidth = w2; g.strokeStyle = B2.color || st.stroke || '#111';
    if (B2.style === 'dashed') g.setLineDash([B2.dashLen || w2 * 4, B2.dashGap || w2 * 3]);
    contours.forEach(ct => g.stroke(U.pathFrom(ct)));
    g.restore();
  }

  function drawGroup(ctx, members, cons, byId) {
    const { items, decor, plates, lines } = groupItems(members, cons, byId);
    const needLayer = items.some(it => (it.st.fillOpacity ?? 1) < 1);
    const g = needLayer ? aux(ctx, 1) : ctx;
    const paths = items.map(it => U.pathFrom(it.pts));

    // 1) sombras: unión por color/opacidad/desplazamiento, sin solapes más oscuros
    const shadowSets = {};
    items.forEach((it, i) => {
      const st = it.st;
      if (!st.shadow) return;
      const k = [st.shadowColor, st.shadowAlpha, st.shadowX, st.shadowY].join('|');
      (shadowSets[k] = shadowSets[k] || { st, idx: [] }).idx.push(i);
    });
    for (const k in shadowSets) {
      const { st, idx } = shadowSets[k];
      unionAlpha(g, st.shadowAlpha ?? 0.35, h => {
        h.translate(st.shadowX ?? 10, st.shadowY ?? 10);
        h.fillStyle = h.strokeStyle = st.shadowColor || '#000000';
        h.lineJoin = 'round';
        idx.forEach(i => {
          const r = rings(items[i].st);
          if (r.length) { h.lineWidth = r[0].w; h.stroke(paths[i]); }
          h.fill(paths[i]);
        });
      });
    }

    // 2) bordes por anillos (exterior → interior)
    const rs = items.map(it => rings(it.st));
    const maxR = Math.max(0, ...rs.map(r => r.length));
    for (let k = 0; k < maxR; k++) {
      items.forEach((it, i) => {
        const r = rs[i][k];
        if (!r) return;
        g.save();
        g.lineJoin = it.sharp ? 'miter' : 'round';
        g.miterLimit = 3;
        g.lineCap = 'round';
        g.lineWidth = r.w;
        g.strokeStyle = r.c;
        if (r.dash) g.setLineDash(r.dash);
        g.stroke(paths[i]);
        g.restore();
      });
    }
    // líneas de flash
    for (const d of decor) { g.fillStyle = d.color; g.fill(U.pathFrom(d.pts)); }

    // 3) rellenos. Con transparencia, la unión de cuerpo + colas + conectores + hijas
    //    se pinta una sola vez: nada se transparenta por detrás.
    const fillItem = (h, it, i) => {
      const st = it.st;
      const fs = fillFor(h, it);
      if ((st.bleed || 0) > 0) { h.save(); h.lineJoin = 'round'; h.lineWidth = st.bleed * 2; h.strokeStyle = fs; h.stroke(paths[i]); h.restore(); }
      h.fillStyle = fs;
      h.fill(paths[i]);
    };
    if (needLayer) {
      g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
      paths.forEach((p, i) => {
        g.fill(p);
        const bl = items[i].st.bleed || 0;
        if (bl > 0) { g.lineWidth = bl * 2; g.lineJoin = 'round'; g.strokeStyle = '#000'; g.stroke(p); }
      });
      g.restore();
      const byAlpha = {};
      items.forEach((it, i) => { const a = it.st.fillOpacity ?? 1; if (a < 1) (byAlpha[a] = byAlpha[a] || []).push(i); });
      for (const a in byAlpha) unionAlpha(g, +a, h => byAlpha[a].forEach(i => fillItem(h, items[i], i)));
      items.forEach((it, i) => { if ((it.st.fillOpacity ?? 1) >= 1) fillItem(g, it, i); });
    } else {
      items.forEach((it, i) => fillItem(g, it, i));
    }

    // 3b) colas de trazo a mano: van encima del relleno y cruzan el borde
    for (const l of lines) { g.fillStyle = l.color; g.fill(U.pathFrom(l.pts)); }

    // 3c) segundo borde (por dentro o por fuera, el espacio entre ambos queda transparente)
    if (items.length) drawBorder2(g, items, members, cons);

    // 4) placas de nombre (cuadro de diálogo)
    for (const b of plates) drawPlate(g, b);

    if (needLayer) {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, 0, 0); ctx.restore();
    }

    // 5) texto
    for (const b of members) {
      if (!b.text || !b.text.content) continue;
      const lay = T.layout(b, S.body(b));
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate((b.rot || 0) * U.DEG);
      T.drawBubbleText(ctx, b, lay);
      ctx.restore();
    }
  }

  function plateGeom(b) {
    const size = b.nameSize || 40;
    const tf = { ...b.text, bold: true, italic: false, letterSpacing: 2 };
    T.setFont(T.mctx, tf, size);
    const tw = T.mctx.measureText(b.name).width;
    const pw = tw + size * 1.2, ph = size * 1.6;
    const cx = -b.w / 2 + pw / 2 + Math.min(40, b.w * 0.05), cy = -b.h / 2;
    return { size, tf, pw, ph, cx, cy };
  }

  function drawPlate(g, b) {
    const P = plateGeom(b);
    const st = b.style;
    g.save();
    g.translate(b.x, b.y); g.rotate((b.rot || 0) * U.DEG);
    const pts = S.roundRect(P.pw, P.ph, P.ph * 0.25).map(p => ({ x: p.x + P.cx, y: p.y + P.cy }));
    const path = U.pathFrom(pts);
    if (st.strokeStyle !== 'none' && st.strokeWidth > 0) {
      g.lineWidth = st.strokeWidth * 2; g.strokeStyle = st.stroke; g.lineJoin = 'round'; g.stroke(path);
    }
    g.fillStyle = b.nameFill || st.stroke;
    g.fill(path);
    T.setFont(g, P.tf, P.size);
    g.fillStyle = b.nameColor || '#fff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(b.name, P.cx, P.cy + P.size * 0.06);
    g.restore();
  }

  /* Calcula grupos (burbujas unidas por conectores) */
  function groups(objs) {
    const byId = {};
    objs.forEach(o => { byId[o.id] = o; });
    const parent = {};
    const find = x => {
      if (parent[x] === undefined) parent[x] = x;
      while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
      return x;
    };
    const bubbles = objs.filter(o => o.kind === 'bubble');
    bubbles.forEach(b => { parent[b.id] = b.id; });
    const cons = objs.filter(o => o.kind === 'connector' && byId[o.a] && byId[o.b] && byId[o.a].kind === 'bubble' && byId[o.b].kind === 'bubble');
    cons.forEach(c => { const ra = find(c.a), rb = find(c.b); if (ra !== rb) parent[ra] = rb; });
    const gm = {};
    bubbles.forEach(b => { const r = find(b.id); (gm[r] = gm[r] || { members: [], cons: [] }).members.push(b); });
    cons.forEach(c => { gm[find(c.a)].cons.push(c); });
    const rootOf = id => find(id);
    return { byId, gm, rootOf, cons };
  }

  /* opts: {baseImg, showBase, only:Set(ids)|null} */
  function scene(ctx, doc, opts = {}) {
    let objs = doc.objects.filter(o => !o.hidden);
    if (opts.only) objs = objs.filter(o => opts.only.has(o.id) || (o.kind === 'connector' && opts.only.has(o.a) && opts.only.has(o.b)));
    if (opts.baseImg && opts.showBase !== false) {
      ctx.save();
      ctx.globalAlpha = doc.baseOpacity ?? 1;
      ctx.drawImage(opts.baseImg, 0, 0, doc.width, doc.height);
      ctx.restore();
    }
    const G = groups(objs);
    // índice máximo por grupo → posición en el orden de dibujo
    const last = {};
    objs.forEach((o, i) => {
      if (o.kind === 'bubble') last[G.rootOf(o.id)] = i;
    });
    objs.forEach((o, i) => {
      if (o.kind === 'sfx') T.drawSfx(ctx, o);
      else if (o.kind === 'bubble') {
        const r = G.rootOf(o.id);
        if (last[r] === i) drawGroup(ctx, G.gm[r].members, G.gm[r].cons, G.byId);
      }
    });
  }

  /* Límites de mundo de un conjunto de objetos (para recortar) */
  function bounds(doc, ids) {
    const objs = doc.objects.filter(o => ids.has(o.id) && !o.hidden);
    const pts = [];
    let margin = 6;
    const byId = {}; doc.objects.forEach(o => { byId[o.id] = o; });
    for (const o of objs) {
      if (o.kind === 'bubble') {
        const body = S.body(o);
        body.forEach(p => pts.push(U.toWorld(o, p)));
        (o.tails || []).forEach(t => S.tail(o, t, body).forEach(tp => tp.forEach(p => pts.push(U.toWorld(o, p)))));
        if (o.shape === 'flash') S.flashLines(o, body).forEach(l => l.forEach(p => pts.push(U.toWorld(o, p))));
        if (o.shape === 'dialog' && o.name) {
          const P = plateGeom(o);
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => pts.push(U.toWorld(o, { x: P.cx + sx * P.pw / 2, y: P.cy + sy * P.ph / 2 })));
        }
        const st = o.style;
        const w = st.strokeStyle === 'double' ? st.strokeWidth * 3.5 : st.strokeWidth || 0;
        margin = Math.max(margin, w + (st.bleed || 0) + 4 + (st.shadow ? Math.max(Math.abs(st.shadowX || 0), Math.abs(st.shadowY || 0)) : 0));
        if (st.border2 && st.border2.on && (st.border2.offset ?? 10) > 0) margin = Math.max(margin, (st.strokeWidth || 0) + st.border2.offset + (st.border2.width || 2) + 6);
        if (o.text && o.text.content) {
          const lay = T.layout(o, body);
          if (lay.overflow) lay.lines.forEach(ln => {
            [ln.l, ln.r].forEach(x => pts.push(U.toWorld(o, U.rot(x, ln.y, o.text.rot || 0))));
          });
        }
      } else if (o.kind === 'sfx') {
        const L = T.sfxLayout(o);
        [[L.bb.x0, L.bb.y0], [L.bb.x1, L.bb.y0], [L.bb.x1, L.bb.y1], [L.bb.x0, L.bb.y1]]
          .forEach(([x, y]) => pts.push(U.toWorld(o, { x, y })));
        margin = Math.max(margin, (o.outline?.width || 0) + (o.outline2?.width || 0) + 6);
      } else if (o.kind === 'connector' && byId[o.a] && byId[o.b]) {
        S.connector(o, byId[o.a], byId[o.b]).poly.forEach(p => pts.push(p));
      }
    }
    if (!pts.length) return null;
    const bb = U.bounds(pts);
    return { x0: Math.floor(bb.x0 - margin), y0: Math.floor(bb.y0 - margin), x1: Math.ceil(bb.x1 + margin), y1: Math.ceil(bb.y1 + margin) };
  }

  return { scene, bounds, groups, plateGeom };
})();
