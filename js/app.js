/* SpeechBubbleTool — aplicación: estado, interacción, paneles, biblioteca, exportación */
(() => {
  const U = SB.util, S = SB.shapes, T = SB.text, R = SB.render, P = SB.presets;
  const $ = id => document.getElementById(id);
  const canvas = $('view');
  const ctx = canvas.getContext('2d');
  const LS_EXPORT = 'sbt.export.v1';
  const LS_UI = 'sbt.ui.v1';

  /* ---------------- estado ---------------- */
  const state = {
    doc: { width: 2432, height: 1664, baseOpacity: 1, showBase: true, objects: [] },
    baseImg: null, baseURL: null, baseData: null,
    sel: null, mode: 'select',
    view: { z: 0.4, x: 40, y: 40 },
    drag: null, spaceDown: false, hover: null,
    dirty: false,
  };
  const hist = { stack: [], i: -1 };
  let ui = { left: 236, right: 330, layers: 240, open: {} };
  try { ui = Object.assign(ui, JSON.parse(localStorage.getItem(LS_UI) || '{}')); } catch (e) {}
  const saveUI = () => { try { localStorage.setItem(LS_UI, JSON.stringify(ui)); } catch (e) {} };

  function snapshot() { return JSON.stringify(state.doc); }
  function commit() {
    const s = snapshot();
    if (hist.stack[hist.i] === s) return;
    hist.stack = hist.stack.slice(0, hist.i + 1);
    hist.stack.push(s);
    if (hist.stack.length > 150) hist.stack.shift();
    hist.i = hist.stack.length - 1;
    state.dirty = true;
    renderLayers();
    if (typeof scheduleDragPrep === 'function') scheduleDragPrep();
  }
  function restore(s) {
    state.doc = JSON.parse(s);
    if (state.sel && !getObj(state.sel)) state.sel = null;
    buildProps(); renderLayers(); requestRender();
  }
  function undo() { if (hist.i > 0) { hist.i--; restore(hist.stack[hist.i]); } }
  function redo() { if (hist.i < hist.stack.length - 1) { hist.i++; restore(hist.stack[hist.i]); } }

  const getObj = id => id ? state.doc.objects.find(o => o.id === id) : null;
  const sel = () => getObj(state.sel);
  const norm = a => Math.round((((a + 180) % 360 + 360) % 360 - 180) * 10) / 10;

  /* ---------------- jerarquía padre / hija ---------------- */
  const childrenOf = id => state.doc.objects.filter(o => o.kind === 'bubble' && o.parent === id);
  function descendants(id, acc = []) {
    for (const c of childrenOf(id)) if (!acc.includes(c)) { acc.push(c); descendants(c.id, acc); }
    return acc;
  }
  function captureRel(o) {
    if (o.kind !== 'bubble') return [];
    return descendants(o.id).map(c => ({ id: c.id, p: U.toLocal(o, c), r: (c.rot || 0) - (o.rot || 0) }));
  }
  function applyRel(o, rel) {
    rel.forEach(({ id, p, r }) => {
      const c = getObj(id); if (!c) return;
      const w = U.toWorld(o, p);
      c.x = Math.round(w.x * 10) / 10; c.y = Math.round(w.y * 10) / 10; c.rot = norm((o.rot || 0) + r);
    });
  }
  function isAncestor(maybeAnc, o) {
    let p = o, guard = 0;
    while (p && p.parent && guard++ < 100) { if (p.parent === maybeAnc.id) return true; p = getObj(p.parent); }
    return false;
  }
  function linkConnector(parentId, childId) {
    return state.doc.objects.find(o => o.kind === 'connector' && ((o.a === parentId && o.b === childId) || (o.a === childId && o.b === parentId)));
  }
  function unparent(child) {
    if (!child) return;
    child.parent = null;
    if ((!child.tails || !child.tails.length) && child.savedTails) child.tails = child.savedTails;
    delete child.savedTails;
  }
  function removeConnector(c) {
    state.doc.objects = state.doc.objects.filter(x => x !== c);
    const A = getObj(c.a), B = getObj(c.b);
    if (B && B.parent === c.a) unparent(B);
    if (A && A.parent === c.b) unparent(A);
  }

  /* ---------------- vista ---------------- */
  let raf = 0;
  function requestRender() { if (!raf) raf = requestAnimationFrame(draw); }
  const dpr = () => window.devicePixelRatio || 1;
  const toScreen = p => ({ x: p.x * state.view.z + state.view.x, y: p.y * state.view.z + state.view.y });
  const toDoc = p => ({ x: (p.x - state.view.x) / state.view.z, y: (p.y - state.view.y) / state.view.z });

  let checker = null;
  function checkerPattern() {
    if (checker) return checker;
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = '#d9d9de'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#b8b8c0'; g.fillRect(0, 0, 16, 16); g.fillRect(16, 16, 16, 16);
    checker = ctx.createPattern(c, 'repeat');
    return checker;
  }

  function draw() {
    raf = 0;
    const r = canvas.getBoundingClientRect();
    const d = dpr();
    if (canvas.width !== Math.round(r.width * d) || canvas.height !== Math.round(r.height * d)) {
      canvas.width = Math.round(r.width * d); canvas.height = Math.round(r.height * d);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const v = state.view, doc = state.doc;
    ctx.save();
    ctx.setTransform(d, 0, 0, d, d * v.x, d * v.y);
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24;
    ctx.fillStyle = checkerPattern();
    ctx.fillRect(0, 0, doc.width * v.z, doc.height * v.z);
    ctx.restore();
    ctx.setTransform(d * v.z, 0, 0, d * v.z, d * v.x, d * v.y);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, doc.width, doc.height); ctx.clip();
    R.scene(ctx, doc, { baseImg: state.baseImg, showBase: doc.showBase });
    ctx.restore();
    ctx.setTransform(d, 0, 0, d, 0, 0);
    drawOverlay();
    $('zoomInfo').textContent = `${doc.width}×${doc.height}px · ${Math.round(v.z * 100)}%`;
  }

  /* ---------------- tiradores ---------------- */
  function handles(o) {
    const H = [];
    if (!o) return H;
    const sc = p => toScreen(U.toWorld(o, p));
    if (o.kind === 'bubble') {
      const w = o.w / 2, h = o.h / 2;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], i) => H.push({ type: 'resize', i, p: sc({ x: sx * w, y: sy * h }), shape: 'sq' }));
      const top = sc({ x: 0, y: -h });
      const up = U.rot(0, -1, o.rot || 0);
      H.push({ type: 'rot', p: { x: top.x + up.x * 30, y: top.y + up.y * 30 }, from: top, shape: 'circle', color: '#6cc3ff' });
      const body = S.body(o);
      (o.tails || []).forEach((t, i) => {
        if (t.type === 'none') return;
        const g = S.tailGeom(o, t, body);
        H.push({ type: 'tip', i, p: sc({ x: t.tx, y: t.ty }), shape: 'circle', color: '#ff7a59' });
        if (t.customBase) H.push({ type: 'tbase', i, p: sc(g.B), shape: 'circle', color: '#57d38c' });
        H.push({ type: 'bend', i, p: sc(S.qAt(g.S, g.Q, g.T, 0.5)), shape: 'diamond', color: '#ffcf59' });
      });
      if (o.text) {
        const c = sc({ x: o.text.ox || 0, y: o.text.oy || 0 });
        const dir = U.rot(0, -1, (o.rot || 0) + (o.text.rot || 0));
        H.push({ type: 'tmove', p: c, shape: 'tsq', color: '#b48cff' });
        H.push({ type: 'trot', p: { x: c.x + dir.x * 42, y: c.y + dir.y * 42 }, from: c, shape: 'circle', color: '#b48cff' });
      }
    } else if (o.kind === 'sfx') {
      const L = T.sfxLayout(o);
      H.push({ type: 'sfxsize', p: sc({ x: L.bb.x1, y: L.bb.y1 }), shape: 'sq' });
      const top = sc({ x: 0, y: L.bb.y0 });
      const up = U.rot(0, -1, o.rot || 0);
      H.push({ type: 'rot', p: { x: top.x + up.x * 30, y: top.y + up.y * 30 }, from: top, shape: 'circle', color: '#6cc3ff' });
    } else if (o.kind === 'connector') {
      const A = getObj(o.a), B = getObj(o.b);
      if (A && B) H.push({ type: 'cbend', p: toScreen(S.connector(o, A, B).mid), shape: 'diamond', color: '#ffcf59' });
    }
    return H;
  }

  function outlineOf(o) {
    if (o.kind === 'bubble') {
      const w = o.w / 2, h = o.h / 2;
      return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => toScreen(U.toWorld(o, { x, y })));
    }
    if (o.kind === 'sfx') {
      const b = T.sfxLayout(o).bb;
      return [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => toScreen(U.toWorld(o, { x, y })));
    }
    if (o.kind === 'connector') {
      const A = getObj(o.a), B = getObj(o.b);
      if (!A || !B) return [];
      return S.connector(o, A, B).poly.map(toScreen);
    }
    return [];
  }

  function drawOverlay() {
    // las zonas de lazo son invisibles al exportar: aquí se marcan con una línea discontinua
    ctx.save();
    ctx.setLineDash([3, 4]); ctx.lineWidth = 1;
    state.doc.objects.forEach(o => {
      if (!o.lasso || o.hidden || o.id === state.sel) return;
      const pts = S.body(o).map(q => toScreen(U.toWorld(o, q)));
      ctx.strokeStyle = 'rgba(180,140,255,.75)'; ctx.stroke(U.pathFrom(pts));
    });
    ctx.restore();
    drawLassoPreview();
    const hv = state.hover && state.hover !== state.sel ? getObj(state.hover) : null;
    if (hv) {
      ctx.save(); ctx.strokeStyle = 'rgba(108,195,255,.55)'; ctx.setLineDash([4, 4]);
      ctx.stroke(U.pathFrom(outlineOf(hv))); ctx.restore();
    }
    const o = sel();
    if (!o) return;
    ctx.save();
    // hijas: contorno violeta para ver qué se moverá con el padre
    if (o.kind === 'bubble') {
      ctx.strokeStyle = 'rgba(180,140,255,.7)'; ctx.setLineDash([3, 5]);
      descendants(o.id).forEach(c => ctx.stroke(U.pathFrom(outlineOf(c))));
      const par = getObj(o.parent);
      if (par) {
        const a = toScreen(par), b = toScreen(o);
        ctx.strokeStyle = 'rgba(180,140,255,.5)'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    ctx.strokeStyle = '#ff7a59'; ctx.lineWidth = 1; ctx.setLineDash([5, 4]);
    ctx.stroke(U.pathFrom(outlineOf(o)));
    if (o.lasso) { ctx.strokeStyle = '#b48cff'; ctx.lineWidth = 1.5; ctx.stroke(U.pathFrom(S.body(o).map(q => toScreen(U.toWorld(o, q))))); ctx.lineWidth = 1; }
    ctx.setLineDash([]);
    if (o.kind === 'bubble') {
      const body = S.body(o);
      (o.tails || []).forEach(t => {
        if (t.type === 'none') return;
        const g = S.tailGeom(o, t, body);
        ctx.beginPath();
        const s0 = toScreen(U.toWorld(o, g.S));
        ctx.moveTo(s0.x, s0.y);
        for (let k = 1; k <= 20; k++) { const q = toScreen(U.toWorld(o, S.qAt(g.S, g.Q, g.T, k / 20))); ctx.lineTo(q.x, q.y); }
        ctx.strokeStyle = 'rgba(255,122,89,.6)'; ctx.stroke();
      });
    }
    for (const h of handles(o)) {
      if (h.from) { ctx.beginPath(); ctx.moveTo(h.from.x, h.from.y); ctx.lineTo(h.p.x, h.p.y); ctx.strokeStyle = h.color; ctx.stroke(); }
      ctx.beginPath();
      if (h.shape === 'circle') ctx.arc(h.p.x, h.p.y, 6, 0, Math.PI * 2);
      else if (h.shape === 'diamond') { ctx.moveTo(h.p.x, h.p.y - 7); ctx.lineTo(h.p.x + 7, h.p.y); ctx.lineTo(h.p.x, h.p.y + 7); ctx.lineTo(h.p.x - 7, h.p.y); ctx.closePath(); }
      else if (h.shape === 'tsq') { ctx.rect(h.p.x - 7, h.p.y - 7, 14, 14); }
      else ctx.rect(h.p.x - 5, h.p.y - 5, 10, 10);
      ctx.fillStyle = h.color || '#ffffff'; ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.stroke();
      if (h.shape === 'tsq') { ctx.fillStyle = '#111'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('T', h.p.x, h.p.y + 0.5); }
    }
    ctx.restore();
  }

  /* ---------------- hit test ---------------- */
  function hitObj(p) {
    const objs = state.doc.objects;
    for (let i = objs.length - 1; i >= 0; i--) {
      const o = objs[i];
      if (o.hidden || o.locked) continue;
      if (o.kind === 'bubble') {
        const lp = U.toLocal(o, p);
        const body = S.body(o);
        if (o.shape === 'none') { if (Math.abs(lp.x) <= o.w / 2 && Math.abs(lp.y) <= o.h / 2) return o; continue; }
        if (U.pointInPoly(lp, body)) return o;
        for (const t of o.tails || []) for (const tp of S.tail(o, t, body)) if (U.pointInPoly(lp, tp)) return o;
      } else if (o.kind === 'sfx') {
        const lp = U.toLocal(o, p), b = T.sfxLayout(o).bb;
        if (lp.x >= b.x0 && lp.x <= b.x1 && lp.y >= b.y0 && lp.y <= b.y1) return o;
      }
    }
    for (const o of objs) {
      if (o.kind !== 'connector' || o.hidden) continue;
      const A = getObj(o.a), B = getObj(o.b);
      if (A && B && U.pointInPoly(p, S.connector(o, A, B).poly)) return o;
    }
    return null;
  }

  function hitHandle(sp) {
    const o = sel();
    if (!o || o.locked) return null;
    const hs = handles(o);
    for (let i = hs.length - 1; i >= 0; i--) if (Math.hypot(hs[i].p.x - sp.x, hs[i].p.y - sp.y) <= 9) return hs[i];
    return null;
  }

  /* ---------------- interacción ---------------- */
  function evPt(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    const sp = evPt(e), p = toDoc(sp);
    if (e.button === 1 || e.button === 2 || state.spaceDown) { state.drag = { type: 'pan', sp, v: { ...state.view } }; return; }
    if (state.mode === 'detect') { doDetect(p); return; }
    if (state.mode === 'connect') { doConnect(p); return; }
    if (state.mode === 'lasso') { lassoDown(sp, p, e); return; }
    const h = hitHandle(sp);
    const o = sel();
    if (h) { state.drag = { type: h.type, i: h.i, id: o.id, start: p, orig: U.clone(o), rel: captureRel(o) }; return; }
    const hit = hitObj(p);
    if (hit) {
      if (state.sel !== hit.id) select(hit.id);
      if (hit.kind !== 'connector') state.drag = { type: 'move', id: hit.id, start: p, orig: U.clone(hit), rel: captureRel(hit) };
      return;
    }
    select(null);
    state.drag = { type: 'pan', sp, v: { ...state.view } };
  });

  canvas.addEventListener('pointermove', e => {
    const sp = evPt(e), p = toDoc(sp);
    const d = state.drag;
    if (state.mode === 'lasso' && !d) { lassoMove(sp, p); canvas.style.cursor = 'crosshair'; return; }
    if (!d) {
      const hv = state.mode !== 'detect' ? hitObj(p) : null;
      const nid = hv ? hv.id : null;
      if (nid !== state.hover) { state.hover = nid; requestRender(); }
      const h = hitHandle(sp);
      canvas.style.cursor = state.mode === 'detect' ? 'crosshair' : state.mode === 'connect' ? 'cell'
        : h ? (h.type === 'rot' || h.type === 'trot' ? 'grab' : 'pointer') : hv ? 'move' : 'default';
      return;
    }
    if (d.type === 'pan') {
      state.view.x = d.v.x + (sp.x - d.sp.x); state.view.y = d.v.y + (sp.y - d.sp.y);
      requestRender(); return;
    }
    const o = getObj(d.id);
    if (!o) return;
    const O = d.orig;
    const snap = a => e.shiftKey ? Math.round(a / 15) * 15 : a;
    switch (d.type) {
      case 'move':
        o.x = O.x + (p.x - d.start.x); o.y = O.y + (p.y - d.start.y);
        if (e.shiftKey) { if (Math.abs(p.x - d.start.x) > Math.abs(p.y - d.start.y)) o.y = O.y; else o.x = O.x; }
        o.x = Math.round(o.x * 10) / 10; o.y = Math.round(o.y * 10) / 10;
        applyRel(o, d.rel);
        break;
      case 'resize': {
        const lp = U.toLocal(O, p);
        let w = Math.max(30, Math.abs(lp.x) * 2), h = Math.max(30, Math.abs(lp.y) * 2);
        if (e.shiftKey) { const k = Math.max(w / O.w, h / O.h); w = O.w * k; h = O.h * k; }
        o.w = Math.round(w); o.h = Math.round(h);
        // con «la burbuja se adapta», agrandar la burbuja agranda el texto
        if (o.text && o.text.fit === 'grow' && canFit(o)) o.text.size = Math.max(6, Math.round(O.text.size * Math.min(o.w / O.w, o.h / O.h)));
        break;
      }
      case 'rot':
        o.rot = norm(snap(Math.atan2(p.y - O.y, p.x - O.x) / U.DEG + 90));
        applyRel(o, d.rel);
        break;
      case 'tbase': {
        const lp = U.toLocal(O, p);
        o.tails[d.i].bx = Math.round(lp.x); o.tails[d.i].by = Math.round(lp.y);
        break;
      }
      case 'tip': {
        const lp = U.toLocal(O, p);
        o.tails[d.i].tx = Math.round(lp.x); o.tails[d.i].ty = Math.round(lp.y);
        break;
      }
      case 'bend': {
        const lp = U.toLocal(O, p);
        const g = S.tailGeom(o, o.tails[d.i], S.body(o));
        o.tails[d.i].bend = Math.round(U.clamp(((lp.x - g.M0.x) * g.nx + (lp.y - g.M0.y) * g.ny) / (0.5 * g.L), -1.5, 1.5) * 100) / 100;
        break;
      }
      case 'tmove': {
        const lp = U.toLocal(O, p);
        o.text.ox = Math.round(lp.x); o.text.oy = Math.round(lp.y);
        break;
      }
      case 'trot': {
        const c = U.toWorld(O, { x: O.text.ox || 0, y: O.text.oy || 0 });
        o.text.rot = norm(snap(Math.atan2(p.y - c.y, p.x - c.x) / U.DEG + 90 - (O.rot || 0)));
        break;
      }
      case 'sfxsize': {
        const k = Math.hypot(p.x - O.x, p.y - O.y) / (Math.hypot(d.start.x - O.x, d.start.y - O.y) || 1);
        o.text.size = Math.max(10, Math.round(O.text.size * k));
        break;
      }
      case 'cbend': {
        const A = getObj(o.a), B = getObj(o.b);
        const L = Math.hypot(B.x - A.x, B.y - A.y) || 1;
        const nx = -(B.y - A.y) / L, ny = (B.x - A.x) / L;
        const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
        o.bend = Math.round(U.clamp(((p.x - M.x) * nx + (p.y - M.y) * ny) / (0.5 * L), -1.5, 1.5) * 100) / 100;
        break;
      }
    }
    requestRender();
    syncProps();
  });

  function endDrag() {
    if (state.mode === 'lasso' && !state.drag) { lassoUp(); return; }
    if (state.drag && state.drag.type !== 'pan' && state.drag.type !== 'move' && state.drag.type !== 'rot') { const o = getObj(state.drag.id); if (o && refit(o)) { requestRender(); syncProps(); } }
    if (state.drag && state.drag.type !== 'pan') commit();
    state.drag = null;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('dblclick', e => {
    if (state.mode === 'lasso') { finishLasso(); return; }
    const o = hitObj(toDoc(evPt(e)));
    if (o && o.kind !== 'connector') { select(o.id); focusEditor(true); }
  });

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const sp = evPt(e);
    const before = toDoc(sp);
    state.view.z = U.clamp(state.view.z * Math.exp(-e.deltaY * 0.0015), 0.03, 8);
    state.view.x = sp.x - before.x * state.view.z;
    state.view.y = sp.y - before.y * state.view.z;
    requestRender();
  }, { passive: false });

  function fit() {
    const r = canvas.getBoundingClientRect();
    const z = Math.min((r.width - 40) / state.doc.width, (r.height - 40) / state.doc.height);
    state.view.z = z;
    state.view.x = (r.width - state.doc.width * z) / 2;
    state.view.y = (r.height - state.doc.height * z) / 2;
    requestRender();
  }
  function zoom100() {
    const r = canvas.getBoundingClientRect();
    const c = toDoc({ x: r.width / 2, y: r.height / 2 });
    state.view.z = 1;
    state.view.x = r.width / 2 - c.x; state.view.y = r.height / 2 - c.y;
    requestRender();
  }
  function viewCenter() {
    const r = canvas.getBoundingClientRect();
    const c = toDoc({ x: r.width / 2, y: r.height / 2 });
    return { x: Math.round(U.clamp(c.x, 0, state.doc.width)), y: Math.round(U.clamp(c.y, 0, state.doc.height)) };
  }

  /* ---------------- modos ---------------- */
  function setMode(m, force) {
    state.mode = force ? m : (state.mode === m ? 'select' : m);
    $('btnDetect').classList.toggle('active', state.mode === 'detect');
    $('btnConnect').classList.toggle('active', state.mode === 'connect');
    $('btnLasso').classList.toggle('active', state.mode === 'lasso');
    if (state.mode !== 'lasso') { state.lasso = null; state.lassoEdit = null; }
    updateHint();
    requestRender();
  }
  function updateHint() {
    const hint = $('hint');
    if (state.mode === 'detect') {
      hint.textContent = state.baseImg ? 'Haz clic DENTRO de la burbuja de la imagen (en el fondo, no en una letra) · Esc para salir' : 'Primero importa una imagen base';
      hint.style.display = 'block';
    } else if (state.mode === 'connect') {
      const o = sel();
      hint.textContent = o && o.kind === 'bubble'
        ? 'Padre seleccionado: haz clic en las burbujas que serán sus hijas · Esc para terminar'
        : 'Haz clic en la burbuja PADRE (la que conserva la cola)';
      hint.style.display = 'block';
    } else if (state.mode === 'lasso') {
      const L = state.lasso;
      const E = state.lassoEdit;
      const pre = E ? (E.op === 'add' ? '➕ AÑADIR a la zona · ' : '➖ RESTAR de la zona · ') : '';
      hint.textContent = pre + (L && L.poly
        ? `Lazo por puntos: ${L.pts.length} punto(s) · clic para añadir · clic en el primer punto, doble clic o Enter para cerrar · Retroceso borra el último · Esc cancela`
        : 'Lazo: ARRASTRA para dibujar a mano alzada, o haz CLIC punto a punto · Mayús = añadir / Alt = restar a la zona seleccionada · Esc para salir');
      hint.style.display = 'block';
    } else hint.style.display = 'none';
  }

  /* ---------------- lazo: zona de texto transparente ---------------- */
  function lassoDown(sp, p, e) {
    const L = state.lasso;
    if (!L && !state.lassoEdit && e && (e.shiftKey || e.altKey) && sel() && sel().lasso) {
      state.lassoEdit = { id: sel().id, op: e.altKey ? 'sub' : 'add' };
      updateHint();
    }
    if (!L) { state.lasso = { pts: [p], down: true, start: sp, moved: false, poly: false, cursor: p }; requestRender(); return; }
    if (L.poly) {
      const f = toScreen(L.pts[0]);
      if (L.pts.length >= 3 && Math.hypot(f.x - sp.x, f.y - sp.y) < 10) { finishLasso(); return; }
      L.pts.push(p); L.down = true;
      updateHint(); requestRender();
    }
  }
  function lassoMove(sp, p) {
    const L = state.lasso;
    if (!L) return;
    L.cursor = p;
    if (L.down && !L.poly && (L.moved || Math.hypot(sp.x - L.start.x, sp.y - L.start.y) > 4)) {
      L.moved = true;
      const last = L.pts[L.pts.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) * state.view.z > 2.5) L.pts.push(p);
    }
    requestRender();
  }
  function lassoUp() {
    const L = state.lasso;
    if (!L || !L.down) return;
    L.down = false;
    if (L.moved && !L.poly) finishLasso();
    else if (!L.poly) { L.poly = true; updateHint(); }
  }
  function polyArea(pts) { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j].x * pts[i].y - pts[i].x * pts[j].y); return a / 2; }
  function polyCentroid(pts) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const f = pts[j].x * pts[i].y - pts[i].x * pts[j].y;
      a += f; cx += (pts[j].x + pts[i].x) * f; cy += (pts[j].y + pts[i].y) * f;
    }
    return a ? { x: cx / (3 * a), y: cy / (3 * a) } : null;
  }
  function finishLasso() {
    const L = state.lasso;
    if (!L) return;
    let pts = L.pts.slice();
    // quitar puntos repetidos al cerrar con doble clic
    pts = pts.filter((q, i) => i === 0 || Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) > 0.5);
    state.lasso = null;
    if (pts.length < 3 || Math.abs(polyArea(pts)) < 400) {
      toast('La zona es demasiado pequeña: dibuja un área más grande.', true);
      state.lasso = null; updateHint(); requestRender(); return;
    }
    const E = state.lassoEdit;
    if (E) {
      const target = getObj(E.id);
      state.lassoEdit = null;
      if (target && combineLasso(target, pts, E.op)) {
        commit(); setMode('select', true); select(target.id);
        toast(E.op === 'add' ? 'Zona ampliada.' : 'Zona recortada.');
      } else { setMode('select', true); }
      return;
    }
    const bb = U.bounds(pts);
    const cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2;
    const norm = pts.map(q => ({ x: (q.x - cx) / bb.w, y: (q.y - cy) / bb.h }));
    const o = P.makeCustom(norm, '#ffffff', cx, cy, Math.round(bb.w), Math.round(bb.h));
    o.detected = false;
    o.lasso = true;
    Object.assign(o.style, { fillOpacity: 0, strokeStyle: 'none', strokeWidth: 0, bleed: 0, shadow: false });
    const last = lastDetectedStyle();
    if (last) Object.assign(o.text, last);
    const c = polyCentroid(pts);
    if (c && U.pointInPoly(c, pts)) { o.text.ox = Math.round(c.x - cx); o.text.oy = Math.round(c.y - cy); }
    state.doc.objects.push(o);
    commit();
    setMode('select', true);
    select(o.id);
    toast('Zona de texto creada (fondo transparente). Escribe el texto a la derecha.');
    focusEditor(true);
  }
  function startLassoEdit(o, op) {
    setMode('lasso', true);
    state.lassoEdit = { id: o.id, op };
    state.sel = o.id;
    updateHint(); requestRender();
  }
  /* Suma o resta dos formas rasterizándolas y volviendo a trazar el contorno */
  function combineLasso(o, pts, op) {
    const cur = S.body(o).map(q => U.toWorld(o, q));
    const bb = U.bounds(op === 'add' ? cur.concat(pts) : cur);
    const pad = 4, sc = Math.min(2, 1400 / Math.max(bb.w, bb.h, 1));
    const W = Math.ceil(bb.w * sc) + pad * 2, H = Math.ceil(bb.h * sc) + pad * 2;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.setTransform(sc, 0, 0, sc, pad - bb.x0 * sc, pad - bb.y0 * sc);
    g.fillStyle = '#fff';
    g.fill(U.pathFrom(cur));
    if (op === 'sub') g.globalCompositeOperation = 'destination-out';
    g.fill(U.pathFrom(pts));
    const data = g.getImageData(0, 0, W, H).data;
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] > 127 ? 1 : 0;
    // quedarse con la parte más grande si la zona se divide en varias
    const lab = new Int32Array(W * H); let best = 0, bestN = 0, n = 0;
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i] || lab[i]) continue;
      n++; let cnt = 0; const st = [i]; lab[i] = n;
      while (st.length) {
        const j = st.pop(); cnt++;
        const x = j % W;
        for (const k of [j - 1, j + 1, j - W, j + W]) {
          if (k < 0 || k >= mask.length || lab[k] || !mask[k]) continue;
          if ((k === j - 1 && x === 0) || (k === j + 1 && x === W - 1)) continue;
          lab[k] = n; st.push(k);
        }
      }
      if (cnt > bestN) { bestN = cnt; best = n; }
    }
    if (!best || bestN < 50) { toast('La zona quedaría vacía: no se aplicó el cambio.', true); return false; }
    for (let i = 0; i < mask.length; i++) mask[i] = lab[i] === best ? 1 : 0;
    const contour = SB.detect.trace(mask, W, H);
    if (contour.length < 8) { toast('No se pudo calcular la nueva forma.', true); return false; }
    const simple = SB.detect.rdpClosed(contour, 0.8).map(q => ({ x: (q.x + 0.5 - pad) / sc + bb.x0, y: (q.y + 0.5 - pad) / sc + bb.y0 }));
    // conservar la posición y la rotación del texto en el mundo
    const tw = U.toWorld(o, { x: o.text.ox || 0, y: o.text.oy || 0 });
    const trot = (o.rot || 0) + (o.text.rot || 0);
    const nb = U.bounds(simple);
    const cx = (nb.x0 + nb.x1) / 2, cy = (nb.y0 + nb.y1) / 2;
    o.x = cx; o.y = cy; o.rot = 0; o.w = Math.round(nb.w); o.h = Math.round(nb.h); o.sizePct = 100;
    o.params.poly = simple.map(q => ({ x: (q.x - cx) / nb.w, y: (q.y - cy) / nb.h }));
    o.text.ox = Math.round(tw.x - cx); o.text.oy = Math.round(tw.y - cy); o.text.rot = norm(trot);
    if (!U.pointInPoly({ x: o.text.ox, y: o.text.oy }, S.body(o))) {
      const c2 = polyCentroid(simple);
      if (c2 && U.pointInPoly(c2, simple)) { o.text.ox = Math.round(c2.x - cx); o.text.oy = Math.round(c2.y - cy); }
    }
    return true;
  }

  function drawLassoPreview() {
    const L = state.lasso;
    if (!L || !L.pts.length) return;
    const pts = L.pts.map(toScreen);
    const cur = toScreen(L.cursor || L.pts[L.pts.length - 1]);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    pts.slice(1).forEach(q => ctx.lineTo(q.x, q.y));
    if (L.poly) ctx.lineTo(cur.x, cur.y);
    const E = state.lassoEdit;
    const col = !E ? '180,140,255' : E.op === 'add' ? '87,211,140' : '255,90,90';
    ctx.fillStyle = `rgba(${col},.15)`;
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.setLineDash([6, 5]); ctx.strokeStyle = `rgb(${col})`; ctx.stroke();
    ctx.setLineDash([]);
    if (L.poly) pts.forEach((q, i) => {
      ctx.beginPath(); ctx.arc(q.x, q.y, i === 0 ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? '#57d38c' : '#b48cff'; ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 1; ctx.stroke();
    });
    ctx.restore();
  }

  function getBaseData() {
    if (state.baseData) return state.baseData;
    const img = state.baseImg;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    state.baseData = g.getImageData(0, 0, c.width, c.height);
    return state.baseData;
  }

  function doDetect(p) {
    if (!state.baseImg) { toast('Primero importa una imagen base.', true); return; }
    const data = getBaseData();
    const kx = data.width / state.doc.width, ky = data.height / state.doc.height;
    const res = SB.detect.run(data, data.width, data.height, p.x * kx, p.y * ky, +$('detTol').value);
    if (res.error) { toast(res.error, true); return; }
    const poly = res.poly.map(q => ({ x: q.x / kx, y: q.y / ky }));
    const bb = U.bounds(poly);
    const cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2;
    const normd = poly.map(q => ({ x: (q.x - cx) / bb.w, y: (q.y - cy) / bb.h }));
    const o = P.makeCustom(normd, res.fill, cx, cy, Math.round(bb.w), Math.round(bb.h));
    const last = lastDetectedStyle();
    if (last) Object.assign(o.text, last);
    o.text.ox = Math.round(res.core.x / kx - cx);
    o.text.oy = Math.round(res.core.y / ky - cy);
    state.doc.objects.push(o);
    commit();
    setMode('select', true);
    select(o.id);
    toast('Burbuja detectada: interior borrado. Escribe tu texto a la derecha.');
    focusEditor(true);
  }
  function lastDetectedStyle() {
    const objs = state.doc.objects.filter(o => o.kind === 'bubble' && (o.detected || o.lasso));
    const o = objs[objs.length - 1];
    if (!o) return null;
    const t = o.text;
    return { font: t.font, bold: t.bold, italic: t.italic, color: t.color, upper: t.upper, size: t.size, lineHeight: t.lineHeight };
  }

  function doConnect(p) {
    const a = sel();
    const hit = hitObj(p);
    if (!a || a.kind !== 'bubble') {
      if (hit && hit.kind === 'bubble') { select(hit.id); updateHint(); }
      return;
    }
    if (!hit || hit.kind !== 'bubble' || hit.id === a.id) { toast('Haz clic en otra burbuja para hacerla hija.', true); return; }
    if (isAncestor(hit, a)) { toast('Esa burbuja ya es antecesora de la seleccionada.', true); return; }
    if (hit.parent) { const old = linkConnector(hit.parent, hit.id); if (old) state.doc.objects = state.doc.objects.filter(x => x !== old); }
    const c = { id: U.uid(), kind: 'connector', a: a.id, b: hit.id, width: Math.round(Math.min(a.w, a.h, hit.w, hit.h) * 0.28), pinch: 0.5, bend: 0, style: 'neck' };
    state.doc.objects.unshift(c);
    hit.parent = a.id;
    if (hit.tails && hit.tails.length) { hit.savedTails = hit.tails; hit.tails = []; }
    commit();
    renderLayers(); buildProps(); requestRender();
    toast('Unida como hija: se moverá y rotará con su padre. Sigue haciendo clic para añadir más o pulsa Esc.');
  }

  /* ---------------- selección y CRUD ---------------- */
  function select(id) {
    state.sel = id;
    buildProps();
    renderLayers();
    updateHint();
    requestRender();
  }

  function addObject(o) {
    state.doc.objects.push(o);
    if (o.text) SB.fonts.ensure(o.text.font);
    commit();
    select(o.id);
  }

  function addFromLibrary(id) {
    const c = viewCenter();
    const o = P.make(id, c.x, c.y);
    if (o.kind === 'bubble' && o.shape === 'dialog') { o.w = Math.min(o.w, state.doc.width - 120); o.x = state.doc.width / 2; o.y = state.doc.height - o.h / 2 - 60; }
    addObject(o);
  }

  function addRandom(isSfx, forceNew) {
    const cur = sel();
    const c = cur && cur._rand && !forceNew ? { x: cur.x, y: cur.y } : viewCenter();
    const fonts = SB.fonts.names().filter(n => !SB.fonts.SYSTEM.includes(n));
    const o = isSfx ? P.randomSfx(c.x, c.y, fonts) : P.randomBubble(c.x, c.y, fonts);
    o._rand = true;
    if (cur && cur._rand && !forceNew && cur.kind === o.kind && !descendants(cur.id).length && !cur.parent) {
      const i = state.doc.objects.indexOf(cur);
      state.doc.objects[i] = o;
      SB.fonts.ensure(o.text.font);
      commit(); select(o.id);
    } else addObject(o);
  }

  function removeObj(o) {
    if (!o) return;
    if (o.kind === 'connector') { removeConnector(o); }
    else {
      state.doc.objects.filter(x => x.kind === 'connector' && (x.a === o.id || x.b === o.id)).forEach(removeConnector);
      childrenOf(o.id).forEach(unparent);
      state.doc.objects = state.doc.objects.filter(x => x !== o);
    }
  }
  function removeSel() {
    const o = sel(); if (!o) return;
    removeObj(o);
    state.sel = null;
    commit(); buildProps(); renderLayers(); requestRender();
  }

  function duplicateSel() {
    const o = sel();
    if (!o || o.kind === 'connector') return;
    const c = U.clone(o);
    c.id = U.uid(); c.x += 40; c.y += 40;
    delete c.parent; delete c._rand;
    if (c.savedTails && (!c.tails || !c.tails.length)) c.tails = c.savedTails;
    delete c.savedTails;
    state.doc.objects.push(c);
    commit(); select(c.id);
  }

  function zorder(how) {
    const o = sel(); if (!o) return;
    const a = state.doc.objects, i = a.indexOf(o);
    a.splice(i, 1);
    if (how === 'top') a.push(o);
    else if (how === 'bottom') a.unshift(o);
    else if (how === 'up') a.splice(Math.min(a.length, i + 1), 0, o);
    else a.splice(Math.max(0, i - 1), 0, o);
    commit(); requestRender();
  }

  /* ---------------- toast ---------------- */
  let toastT = 0;
  function toast(msg, err) {
    const t = $('toast');
    t.textContent = msg; t.classList.toggle('err', !!err); t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), err ? 4500 : 3000);
  }

  /* ---------------- miniaturas, básicas y biblioteca ---------------- */
  function drawThumb(c, o) {
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    const b = R.bounds({ objects: [o] }, new Set([o.id]));
    if (!b) return;
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    const k = Math.min((c.width - 16) / bw, (c.height - 16) / bh);
    g.setTransform(k, 0, 0, k, c.width / 2 - cx * k, c.height / 2 - cy * k);
    R.scene(g, { width: 1, height: 1, objects: [o] }, {});
  }

  function galItem(it, onClick, w = 200, h = 140, lazy = false) {
    const el = document.createElement('div'); el.className = 'gal-item'; el.title = `${it.label} · ${it.theme}`;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    el.appendChild(c);
    const s = document.createElement('span'); s.textContent = it.label; el.appendChild(s);
    const sm = document.createElement('small'); sm.textContent = it.theme; el.appendChild(sm);
    el.onclick = e => onClick(it.id, e);
    el._draw = () => { drawThumb(c, P.make(it.id, 0, 0)); el._drawn = true; };
    if (!lazy) el._draw();
    return el;
  }

  function buildGallery() {
    const gal = $('gallery');
    gal.innerHTML = '';
    const t = document.createElement('div'); t.className = 'gal-title'; t.textContent = '⭐ Básicas'; gal.appendChild(t);
    const grid = document.createElement('div'); grid.className = 'gal-grid'; gal.appendChild(grid);
    P.BASICS.forEach(id => { const it = P.find(id); if (it) grid.appendChild(galItem(it, addFromLibrary)); });
    const n = document.createElement('p'); n.className = 'note';
    n.innerHTML = 'Clic para añadir al centro de la vista.<br>Rueda: zoom · Espacio o botón derecho: mover vista · Doble clic: editar texto.';
    gal.appendChild(n);
  }

  /* biblioteca */
  const lib = { mode: 'styles', cat: 'Todas', theme: '', q: '', onoCat: 'Todas', onoStyle: '', observer: null };
  const fold = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const ONO_COLORS = { fuego: '#ffb347', hielo: '#9fdcff', toxico: '#c8ff6a', sangre: '#ff6b6b', noche: '#c9a7ff', rosa: '#ffa6cf', oro: '#ffe08a', electrico: '#7ff3ff', mono: '#ffffff', tinta: '#d0d0d8' };

  function catRow(parent, name, count, on, fn, sub) {
    const d = document.createElement('div'); d.className = 'lib-cat' + (on ? ' on' : '') + (sub ? ' sub' : '');
    d.innerHTML = `<span>${name}</span><span>${count}</span>`;
    d.onclick = fn;
    parent.appendChild(d);
  }

  function buildLibrary() {
    $('libTabStyles').classList.toggle('on', lib.mode === 'styles');
    $('libTabOno').classList.toggle('on', lib.mode === 'ono');
    $('libTheme').style.display = lib.mode === 'styles' ? '' : 'none';
    $('libOnoStyle').style.display = lib.mode === 'ono' ? '' : 'none';
    $('libSearch').placeholder = lib.mode === 'ono' ? 'Buscar: doki, lluvia, beso, puerta, cigarra, golpe…' : 'Buscar: grito, neón, rosa, nube…';
    if (lib.mode === 'ono') return buildOno();
    const cats = $('libCats'); cats.innerHTML = '';
    const counts = {}; P.LIBRARY.forEach(it => { counts[it.cat] = (counts[it.cat] || 0) + 1; });
    ['Todas'].concat(P.CATS).forEach(c => catRow(cats, c, c === 'Todas' ? P.LIBRARY.length : counts[c] || 0, lib.cat === c, () => { lib.cat = c; buildLibrary(); }));
    const ts = $('libTheme');
    if (!ts.options.length) {
      const themes = [...new Set(P.LIBRARY.map(x => x.theme))];
      ts.innerHTML = '<option value="">Todos los estilos</option>' + themes.map(t => `<option>${t}</option>`).join('');
    }
    const items = P.LIBRARY.filter(it => (lib.cat === 'Todas' || it.cat === lib.cat) && (!lib.theme || it.theme === lib.theme)
      && (!lib.q || fold(`${it.label} ${it.theme} ${it.cat}`).includes(fold(lib.q))));
    $('libCount').textContent = `${items.length} estilos`;
    const grid = $('libGrid'); grid.innerHTML = ''; grid.classList.remove('ono');
    if (lib.observer) lib.observer.disconnect();
    lib.observer = new IntersectionObserver(ents => ents.forEach(en => {
      if (en.isIntersecting && !en.target._drawn) en.target._draw();
    }), { root: grid, rootMargin: '200px' });
    items.forEach(it => {
      const el = galItem(it, (id, e) => {
        addFromLibrary(id);
        if (!e.shiftKey) $('libDlg').close(); else toast('Añadida: ' + it.label + ' · ' + it.theme);
      }, 220, 150, true);
      grid.appendChild(el);
      lib.observer.observe(el);
    });
  }

  function buildOno() {
    const J = SB.jp;
    const cats = $('libCats'); cats.innerHTML = '';
    const counts = {}; J.ONO.forEach(o => { counts[o.cat] = (counts[o.cat] || 0) + 1; });
    catRow(cats, 'Todas', J.ONO.length, lib.onoCat === 'Todas', () => { lib.onoCat = 'Todas'; buildLibrary(); });
    J.ONO_CATS.forEach(c => catRow(cats, c, counts[c] || 0, lib.onoCat === c, () => { lib.onoCat = c; buildLibrary(); }, true));
    const ss = $('libOnoStyle');
    if (!ss.options.length) {
      let html = '<option value="">Estilo: automático por categoría</option>';
      P.SFX_KINDS.forEach(k => P.SFX_COLORS.forEach(c => { html += `<option value="${k.id}:${c.id}">${k.label} · ${c.label}</option>`; }));
      ss.innerHTML = html.replace('Estilo: automático por categoría', 'Estilo: automático según significado');
      ss.value = lib.onoStyle;
    }
    const q = fold(lib.q).trim();
    const qn = q.replace(/[\s\-']/g, '');
    const items = J.ONO.filter(o => (lib.onoCat === 'Todas' || o.cat === lib.onoCat)
      && (!q || fold(o.w).replace(/[\s\-']/g, '').includes(qn) || fold(o.m).includes(q) || fold(o.cat).includes(q)));
    // por búsqueda: primero las que empiezan por el texto buscado
    if (qn) items.sort((a, b) => (fold(b.w).replace(/\s/g, '').startsWith(qn) ? 1 : 0) - (fold(a.w).replace(/\s/g, '').startsWith(qn) ? 1 : 0));
    $('libCount').textContent = `${items.length} onomatopeyas`;
    const grid = $('libGrid'); grid.innerHTML = ''; grid.classList.add('ono');
    if (lib.observer) lib.observer.disconnect();
    lib.observer = new IntersectionObserver(ents => ents.forEach(en => {
      if (en.isIntersecting && !en.target._drawn) en.target._draw();
    }), { root: grid, rootMargin: '300px' });
    const frag = document.createDocumentFragment();
    items.forEach(o => {
      const el = document.createElement('div'); el.className = 'ono-card';
      const cv = document.createElement('canvas'); cv.width = 240; cv.height = 130;
      const m = document.createElement('div'); m.className = 'm'; m.innerHTML = `<b>${o.w}</b> · ${o.m}`;
      const c = document.createElement('div'); c.className = 'c'; c.textContent = o.cat;
      el.append(cv, m, c);
      el.title = 'Clic: añadir como SFX · Mayús+clic: añadir varias sin cerrar';
      el._draw = () => { drawThumb(cv, P.makeOno(o, 0, 0, lib.onoStyle || null)); el._drawn = true; };
      el.onclick = e => {
        const ctr = viewCenter();
        addObject(P.makeOno(o, ctr.x, ctr.y, lib.onoStyle || null));
        if (!e.shiftKey) $('libDlg').close(); else toast('Añadida: ' + o.w);
      };
      frag.appendChild(el);
      lib.observer.observe(el);
    });
    grid.appendChild(frag);
    if (!items.length) grid.innerHTML = '<p class="note">Sin resultados. Prueba con el significado en español (p. ej. «lluvia», «beso») o con el romaji.</p>';
  }

  $('btnLibrary').onclick = () => { lib.mode = 'styles'; buildLibrary(); $('libDlg').showModal(); $('libSearch').focus(); };
  $('btnOno').onclick = () => { lib.mode = 'ono'; buildLibrary(); $('libDlg').showModal(); $('libSearch').focus(); };
  $('libClose').onclick = () => $('libDlg').close();
  $('libSearch').oninput = e => { lib.q = e.target.value; buildLibrary(); };
  $('libSearch').onkeydown = e => e.stopPropagation();
  $('libTheme').onchange = e => { lib.theme = e.target.value; buildLibrary(); };
  $('libOnoStyle').onchange = e => { lib.onoStyle = e.target.value; buildLibrary(); };
  $('libTabStyles').onclick = () => { lib.mode = 'styles'; buildLibrary(); };
  $('libTabOno').onclick = () => { lib.mode = 'ono'; buildLibrary(); };
  $('btnRandB').onclick = e => addRandom(false, e.shiftKey);
  $('btnRandS').onclick = e => addRandom(true, e.shiftKey);
  $('btnRandB').title = 'Burbuja al azar. Si la seleccionada también es aleatoria, la reemplaza (Mayús+clic: añadir otra)';
  $('btnRandS').title = 'SFX al azar. Si el seleccionado también es aleatorio, lo reemplaza (Mayús+clic: añadir otro)';

  /* ---------------- fuentes (menú superior) ---------------- */
  function fontAdder(parent, onAdded) {
    const wrap = document.createElement('div'); wrap.className = 'font-add';
    const inp = document.createElement('input'); inp.type = 'text'; inp.placeholder = 'Nombre o URL de Google Fonts';
    const add = document.createElement('button'); add.type = 'button'; add.textContent = '＋ Google'; add.className = 'primary';
    const loc = document.createElement('button'); loc.type = 'button'; loc.textContent = 'Instalada';
    loc.title = 'Usar una fuente ya instalada en Windows con ese nombre';
    const msg = document.createElement('div'); msg.className = 'font-msg';
    const go = async local => {
      if (!inp.value.trim()) return;
      msg.className = 'font-msg'; msg.textContent = 'Cargando…';
      const r = await SB.fonts.add(inp.value, local);
      msg.className = 'font-msg ' + (r.ok ? 'ok' : 'err');
      msg.textContent = r.msg;
      if (r.ok) { inp.value = ''; if (onAdded) onAdded(r.name); }
    };
    add.onclick = () => go(false); loc.onclick = () => go(true);
    inp.onkeydown = e => { if (e.key === 'Enter') go(false); e.stopPropagation(); };
    wrap.append(inp, add, loc);
    parent.append(wrap, msg);
  }
  function buildFontsPop() {
    const pop = $('fontsPop');
    pop.innerHTML = '<div class="sec-title" style="margin-top:0">🔤 Fuentes</div>';
    fontAdder(pop, () => { buildFontsPop(); buildProps(); });
    const list = document.createElement('div'); list.className = 'font-list';
    SB.fonts.all().forEach(f => {
      const r = document.createElement('div');
      const n = document.createElement('span');
      n.textContent = f.name;
      n.style.fontFamily = `"${f.name}"`;
      const tag = document.createElement('small'); tag.className = 'muted';
      tag.textContent = f.source === 'local' ? ' instalada' : f.ok === false ? ' sin conexión' : '';
      n.appendChild(tag);
      const x = document.createElement('button'); x.className = 'sm'; x.textContent = '✕'; x.title = 'Quitar de la lista';
      x.onclick = () => { SB.fonts.remove(f.name); buildFontsPop(); buildProps(); };
      r.append(n, x); list.appendChild(r);
    });
    pop.appendChild(list);
    const note = document.createElement('p'); note.className = 'note';
    note.innerHTML = 'Ejemplos: <i>Bangers</i> o <i>https://fonts.google.com/specimen/Bangers</i>. El navegador no instala fuentes en Windows: las de Google se cargan al abrir la app.';
    pop.appendChild(note);
  }
  $('btnFonts').onclick = e => { e.stopPropagation(); const pop = $('fontsPop'); if (!pop.classList.contains('open')) buildFontsPop(); pop.classList.toggle('open'); };
  document.addEventListener('mousedown', e => { if (!e.target.closest('.pop-wrap')) $('fontsPop').classList.remove('open'); });

  /* ---------------- panel de propiedades ---------------- */
  const live = [];
  let rteCur = null;
  function syncProps() { live.forEach(f => f()); }

  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function getPath(o, path) { return path.split('.').reduce((a, k) => a == null ? a : a[k], o); }
  function setPath(o, path, v) { const ks = path.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => (a[k] = a[k] ?? {}), o); t[last] = v; }

  /* sección plegable que recuerda si estaba abierta */
  function card(parent, id, title, openDef = true) {
    const d = el('details', 'card');
    d.open = ui.open[id] ?? openDef;
    d.appendChild(el('summary', null, title));
    const body = el('div', 'body'); d.appendChild(body);
    d.ontoggle = () => { ui.open[id] = d.open; saveUI(); };
    parent.appendChild(d);
    return body;
  }

  function ctl(parent, o, label, path, type, opt = {}) {
    const row = el('div', 'row' + (type === 'check' ? ' chk' : ''));
    const onCh = () => { if (opt.after) opt.after(); if (o && o.kind === 'bubble' && path.startsWith('text.') && refit(o)) syncProps(); requestRender(); };
    if (type === 'check') {
      const lb = el('label'); const i = el('input'); i.type = 'checkbox';
      i.checked = !!getPath(o, path);
      i.onchange = () => { setPath(o, path, i.checked); onCh(); commit(); if (opt.rebuild) buildProps(); };
      lb.append(i, document.createTextNode(label)); row.appendChild(lb);
      parent.appendChild(row); return row;
    }
    row.appendChild(el('label', 'lbl', label));
    let i;
    if (type === 'select') {
      i = el('select');
      opt.options.forEach(([v, t]) => { const op = el('option', null, t); op.value = v; i.appendChild(op); });
      i.value = getPath(o, path);
      i.onchange = () => { setPath(o, path, opt.num ? +i.value : i.value); onCh(); commit(); if (opt.rebuild) buildProps(); };
      row.appendChild(i);
    } else if (type === 'range') {
      i = el('input'); i.type = 'range'; i.min = opt.min; i.max = opt.max; i.step = opt.step || 1;
      const mul = opt.mul || 1;
      const nb = numBox(opt.unit, (opt.step || 1) * mul);
      const show = x => Math.round(x * mul * 100) / 100;
      const upd = () => { const x = getPath(o, path) ?? 0; i.value = x; if (document.activeElement !== nb.input) nb.input.value = show(+x); };
      upd();
      const apply = val => {
        const rel = opt.tree ? captureRel(o) : null;
        setPath(o, path, val);
        if (rel) applyRel(o, rel);
        onCh();
      };
      i.oninput = () => { apply(+i.value); nb.input.value = show(+i.value); };
      i.onchange = () => commit();
      nb.input.oninput = () => {
        if (nb.input.value === '' || isNaN(+nb.input.value)) return;
        const val = U.clamp(+nb.input.value / mul, opt.min, opt.max);
        apply(val); i.value = val;
      };
      nb.input.onchange = () => { upd(); commit(); };
      row.append(i, nb.wrap);
      live.push(upd);
    } else if (type === 'color') {
      i = el('input'); i.type = 'color'; i.value = getPath(o, path) || '#000000';
      i.oninput = () => { setPath(o, path, i.value); onCh(); };
      i.onchange = () => commit();
      row.appendChild(i);
    } else if (type === 'text') {
      i = el('input'); i.type = 'text'; i.value = getPath(o, path) || '';
      i.oninput = () => { setPath(o, path, i.value); onCh(); };
      i.onchange = () => commit();
      i.style.flex = '1';
      row.appendChild(i);
    }
    if (opt.extra) row.appendChild(opt.extra);
    parent.appendChild(row);
    return row;
  }

  /* recuadro numérico junto a cada deslizador */
  function numBox(unit, step) {
    const wrap = el('span', 'numwrap');
    const input = el('input', 'num'); input.type = 'number'; input.step = step || 1;
    wrap.appendChild(input);
    if (unit) wrap.appendChild(el('span', 'unit', unit));
    return { wrap, input };
  }

  function button(label, fn, cls) { const b = el('button', cls || 'small', label); b.type = 'button'; b.onclick = fn; return b; }
  const degFmt = x => (Math.round(x * 10) / 10) + '°';

  function fontSelect(parent, o) {
    const row = el('div', 'row');
    row.appendChild(el('label', 'lbl', 'Fuente base'));
    const s = el('select');
    const names = SB.fonts.names();
    if (!names.includes(o.text.font)) names.unshift(o.text.font);
    names.forEach(n => { const op = el('option', null, n); op.value = n; op.style.fontFamily = `"${n}"`; s.appendChild(op); });
    s.value = o.text.font;
    s.onchange = () => { o.text.font = s.value; SB.fonts.ensure(s.value); T.clearCaches(); refreshRTE(); refit(o); requestRender(); syncProps(); commit(); };
    row.appendChild(s);
    const more = button('＋', e => { e.stopPropagation(); buildFontsPop(); $('fontsPop').classList.add('open'); });
    more.title = 'Añadir fuentes (menú 🔤 Fuentes)';
    row.appendChild(more);
    parent.appendChild(row);
  }

  function refreshRTE() { if (rteCur) rteCur.refreshBase(); }

  function focusEditor(selectAll) {
    if (!rteCur) return;
    const ed = rteCur.editor;
    ed.focus();
    if (selectAll) document.execCommand('selectAll');
  }

  function shapeParams(sec, o) {
    const r = (lab, k, min, max, step) => ctl(sec, o, lab, 'params.' + k, 'range', { min, max, step });
    switch (o.shape) {
      case 'oval': r('Cuadratura', 'squareness', 0, 1, 0.01); break;
      case 'cloud': r('Lóbulos', 'lobes', 4, 24, 1); r('Profundidad', 'lobeDepth', 0, 1, 0.01); break;
      case 'burst': r('Picos', 'spikes', 5, 40, 1); r('Profundidad', 'spikeDepth', 0.05, 1, 0.01); r('Curvatura', 'spikeCurve', 0, 1, 0.01); break;
      case 'wavy': r('Ondas', 'waves', 3, 80, 1); r('Amplitud', 'waveAmp', 0, 1.5, 0.01); break;
      case 'electric': r('Dientes', 'jags', 8, 80, 1); r('Amplitud', 'jagAmp', 0, 1.5, 0.01); r('Cuadratura', 'squareness', 0, 1, 0.01); break;
      case 'box': case 'dialog': r('Esquinas', 'corner', 0, 0.5, 0.01); break;
      case 'flash': r('Líneas', 'flashLines', 10, 200, 1); r('Largo', 'flashLen', 0.05, 1.5, 0.01); r('Grosor', 'flashWeight', 0.2, 3, 0.05); r('Cuadratura', 'squareness', 0, 1, 0.01); break;
    }
  }

  function buildProps() {
    live.length = 0;
    if (rteCur) { rteCur.dispose(); rteCur = null; }
    const box = $('props');
    const scroll = box.scrollTop;
    box.innerHTML = '';
    const o = sel();
    if (!o) buildDocProps(box);
    else if (o.kind === 'bubble') buildBubbleProps(box, o);
    else if (o.kind === 'sfx') buildSfxProps(box, o);
    else if (o.kind === 'connector') buildConnProps(box, o);
    box.scrollTop = scroll;
  }

  function headButtons(head, o) {
    if (o.kind !== 'connector') head.appendChild(button('⧉', duplicateSel)).title = 'Duplicar (Ctrl+D)';
    const del = button('🗑', removeSel, 'small danger'); del.title = 'Eliminar (Supr)';
    head.appendChild(del);
  }

  function buildDocProps(box) {
    const head = el('div', 'p-head'); head.appendChild(el('h3', null, '📄 Documento')); box.appendChild(head);
    const d = state.doc;
    const rr = () => { buildProps(); fit(); };
    const b = card(box, 'doc', '📐 Tamaño');
    ctl(b, d, 'Ancho', 'width', 'number', { min: 16 });
    ctl(b, d, 'Alto', 'height', 'number', { min: 16 });
    const br = el('div', 'btnrow');
    br.append(button('2432×1664', () => { d.width = 2432; d.height = 1664; commit(); rr(); }),
      button('1664×2432', () => { d.width = 1664; d.height = 2432; commit(); rr(); }));
    if (state.baseImg) br.appendChild(button('= imagen', () => { d.width = state.baseImg.naturalWidth; d.height = state.baseImg.naturalHeight; commit(); rr(); }));
    b.appendChild(br);
    const b2 = card(box, 'docbase', '🖼️ Imagen base');
    if (state.baseImg) {
      ctl(b2, d, 'Mostrar imagen base', 'showBase', 'check');
      ctl(b2, d, 'Opacidad', 'baseOpacity', 'range', { min: 0, max: 1, step: 0.01 });
      b2.appendChild(el('div', 'btnrow')).appendChild(button('Quitar imagen base', () => { state.baseImg = null; state.baseURL = null; state.baseData = null; buildProps(); requestRender(); }));
    } else {
      b2.appendChild(el('p', 'note', 'Importa una imagen base con 🖼️, arrastrándola aquí o pegándola con Ctrl+V. También puedes trabajar sin imagen y exportar solo las burbujas.'));
    }
    const b3 = card(box, 'dochelp', '💡 Ayuda rápida', false);
    b3.appendChild(el('p', 'note', '<b>Burbujas hijas:</b> selecciona la burbuja padre, pulsa 🔗 Unir y haz clic en las demás. Las hijas pierden la cola, se fusionan con el padre y lo siguen al moverlo o rotarlo.<br><br><b>Estilo por palabra:</b> selecciona una palabra en el editor de texto y cambia su color, negrita, cursiva o tamaño desde la barra.<br><br><b>Divisores:</b> arrastra los bordes entre paneles para redimensionarlos.'));
  }

  /* ---------- la burbuja se adapta al texto ---------- */
  const canFit = P.canFit;
  const fitBubbleToText = o => P.fitText(o);
  function refit(o) { return !!(o && o.kind === 'bubble' && o.text && o.text.fit === 'grow' && fitBubbleToText(o)); }
  function swapOrientation(o) {
    if (o.kind !== 'bubble' || o.shape === 'custom') return;
    const w = o.w; o.w = o.h; o.h = w;
    refit(o);
  }

  function textCard(box, o, isSfx) {
    const b = card(box, isSfx ? 'sfxtext' : 'text', '✏️ Texto');
    rteCur = SB.rte.create(o, final => {
      if (refit(o)) syncProps();
      requestRender();
      clearTimeout(textCard._t); textCard._t = setTimeout(renderLayers, 250);
      if (final) commit();
    });
    b.appendChild(rteCur);
    b.appendChild(el('p', 'note', 'Selecciona una palabra para darle su propio color, negrita, cursiva o tamaño.'));
    fontSelect(b, o);
    if (!isSfx) {
      const t = o.text;
      const mode = t.fit || (t.auto !== false ? 'auto' : 'fixed');
      const canGrow = canFit(o);
      const opts = [['auto', 'Automático: llena la burbuja'], ['fixed', 'Fijo']];
      if (canGrow) opts.push(['grow', 'Fijo: la burbuja se adapta']);
      const mrow = el('div', 'row');
      mrow.appendChild(el('label', 'lbl', 'Tamaño texto'));
      const ms = el('select');
      opts.forEach(([v, tx]) => { const op = el('option', null, tx); op.value = v; ms.appendChild(op); });
      ms.value = mode === 'grow' && !canGrow ? 'fixed' : mode;
      ms.onchange = () => {
        t.fit = ms.value; t.auto = ms.value === 'auto';
        if (ms.value !== 'auto' && t.auto === false) {
          // al pasar a fijo, partir del tamaño que se ve ahora
          const lay = T.layout({ ...o, text: { ...t, auto: true } }, S.body(o));
          if (lay && lay.size && mode === 'auto') t.size = lay.size;
        }
        refit(o); requestRender(); commit(); buildProps();
      };
      mrow.appendChild(ms);
      b.appendChild(mrow);
      // deslizador de tamaño (px): en modo automático es el tope máximo
      const srow = el('div', 'row');
      srow.appendChild(el('label', 'lbl', mode === 'auto' ? 'Tope (px)' : 'Tamaño (px)'));
      const si = el('input'); si.type = 'range'; si.min = 6; si.max = 300; si.step = 1;
      const sv = el('input', 'num'); sv.type = 'number'; sv.min = 6; sv.max = 600;
      const supd = () => { si.value = t.size; if (document.activeElement !== sv) sv.value = Math.round(t.size); };
      supd(); live.push(supd);
      const setSize = v => { t.size = U.clamp(+v || 6, 6, 600); refit(o); supd(); requestRender(); syncProps(); };
      si.oninput = () => setSize(si.value); si.onchange = () => commit();
      sv.oninput = () => { if (sv.value) setSize(sv.value); }; sv.onchange = () => commit();
      srow.append(si, sv);
      b.appendChild(srow);
      if (mode === 'grow') b.appendChild(el('p', 'note', 'La burbuja crece o encoge para que el texto quepa con este tamaño y el margen elegido.'));
      else if (!canGrow && o.kind === 'bubble' && (o.lasso || o.detected)) b.appendChild(el('p', 'note', 'Esta zona tiene forma fija: el texto se ajusta dentro de ella.'));
      ctl(b, o, 'Margen al borde', 'text.padding', 'range', { min: 0, max: 0.4, step: 0.005, mul: 100, unit: '%' });
      ctl(b, o, 'Color base', 'text.color', 'color', { after: refreshRTE });
    } else {
      ctl(b, o, 'Tamaño', 'text.size', 'range', { min: 20, max: 600 });
    }
    const flags = el('div', 'row chk');
    [['Negrita', 'bold'], ['Cursiva', 'italic'], ['MAYÚS', 'upper']].forEach(([lab, k]) => {
      const lb = el('label'); const i = el('input'); i.type = 'checkbox'; i.checked = !!o.text[k];
      i.onchange = () => { o.text[k] = i.checked; refreshRTE(); refit(o); requestRender(); syncProps(); commit(); };
      lb.append(i, document.createTextNode(lab)); flags.appendChild(lb);
    });
    b.appendChild(flags);
    if (!isSfx) {
      ctl(b, o, 'Alineación', 'text.align', 'select', { options: [['center', 'Centro'], ['left', 'Izquierda'], ['right', 'Derecha']] });
      const reset = button('0°', () => { o.text.rot = 0; requestRender(); commit(); syncProps(); });
      ctl(b, o, 'Rotar texto', 'text.rot', 'range', { min: -180, max: 180, step: 0.5, unit: '°', extra: reset });
      b.appendChild(el('div', 'btnrow')).appendChild(button('Centrar texto', () => { o.text.ox = 0; o.text.oy = 0; requestRender(); commit(); }));
    }
  }

  /* Escala proporcional en % (todo lo que mide la burbuja o el SFX); 100 % = tamaño al crearla */
  function scaleObj(o, f) {
    const r = v => Math.round(v * f * 100) / 100;
    if (o.kind === 'bubble') {
      o.w = Math.max(4, r(o.w)); o.h = Math.max(4, r(o.h));
      (o.tails || []).forEach(t => {
        t.tx = r(t.tx); t.ty = r(t.ty); t.width = Math.max(1, r(t.width));
        if (t.lineWidth) t.lineWidth = Math.max(0.5, r(t.lineWidth));
        if (t.bx != null) { t.bx = r(t.bx); t.by = r(t.by); }
      });
      o.text.size = Math.max(4, r(o.text.size));
      o.text.ox = r(o.text.ox || 0); o.text.oy = r(o.text.oy || 0);
      if (o.style) { o.style.strokeWidth = r(o.style.strokeWidth || 0); o.style.shadowX = r(o.style.shadowX || 0); o.style.shadowY = r(o.style.shadowY || 0); o.style.bleed = r(o.style.bleed || 0); }
      if (o.nameSize) o.nameSize = Math.max(6, r(o.nameSize));
    } else if (o.kind === 'sfx') {
      o.text.size = Math.max(4, r(o.text.size));
      if (o.outline) o.outline.width = r(o.outline.width || 0);
      if (o.outline2) o.outline2.width = r(o.outline2.width || 0);
      if (o.shadow) { o.shadow.x = r(o.shadow.x || 0); o.shadow.y = r(o.shadow.y || 0); }
    }
  }
  function setSizePct(o, p) {
    p = U.clamp(p, 5, 200);
    const cur = o.sizePct || 100;
    if (Math.abs(p - cur) < 0.01) return;
    scaleObj(o, p / cur);
    o.sizePct = p;
  }
  function sizeRow(parent, o) {
    const row = el('div', 'row');
    row.appendChild(el('label', 'lbl', 'Tamaño'));
    const i = el('input'); i.type = 'range'; i.min = 0; i.max = 200; i.step = 1;
    const nb = numBox('%', 1);
    const v = nb.wrap;
    const upd = () => { i.value = o.sizePct || 100; if (document.activeElement !== nb.input) nb.input.value = Math.round(o.sizePct || 100); };
    upd(); live.push(upd);
    i.oninput = () => { setSizePct(o, Math.max(5, +i.value)); upd(); requestRender(); syncProps(); };
    i.onchange = () => commit();
    nb.input.oninput = () => { if (nb.input.value === '' || isNaN(+nb.input.value)) return; setSizePct(o, Math.max(5, +nb.input.value)); i.value = o.sizePct; requestRender(); syncProps(); };
    nb.input.onchange = () => { upd(); commit(); };
    const reset = button('100%', () => { setSizePct(o, 100); upd(); requestRender(); syncProps(); commit(); });
    reset.title = 'Volver al tamaño original';
    row.append(i, v, reset);
    parent.appendChild(row);
  }

  /* valores iniciales de los trazos discontinuos */
  function dashDefaults(st) {
    const w = st.strokeWidth || 3;
    if (st.strokeStyle === 'dashed') { if (!st.dashLen) st.dashLen = Math.round(w * 5); if (!st.dashGap) st.dashGap = Math.round(w * 3.5); }
  }
  function dashControls(parent, o, base) {
    const st = getPath(o, base);
    if (!st || st.style !== 'dashed' && st.strokeStyle !== 'dashed') return;
    dashDefaults(st);
    if (base === 'style.border2') { if (!st.dashLen) st.dashLen = 12; if (!st.dashGap) st.dashGap = 8; }
    ctl(parent, o, 'Largo trazos', base + '.dashLen', 'range', { min: 1, max: 80, step: 0.5 });
    ctl(parent, o, 'Separación', base + '.dashGap', 'range', { min: 1, max: 80, step: 0.5 });
  }
  function border2Card(parent, o) {
    const B2 = o.style.border2;
    const cardEl = el('div', 'tail-card');
    const hd = el('div', 'row');
    hd.appendChild(el('label', 'lbl', '2.º borde'));
    const s = el('select');
    [['solid', 'Sólido'], ['dashed', 'Discontinuo']].forEach(([v, t]) => { const op = el('option', null, t); op.value = v; s.appendChild(op); });
    s.value = B2.style || 'solid';
    s.onchange = () => { B2.style = s.value; requestRender(); commit(); buildProps(); };
    hd.appendChild(s);
    hd.appendChild(button('✕', () => { B2.on = false; requestRender(); commit(); buildProps(); }, 'small danger'));
    cardEl.appendChild(hd);
    ctl(cardEl, o, 'Color', 'style.border2.color', 'color');
    ctl(cardEl, o, 'Grosor', 'style.border2.width', 'range', { min: 0.5, max: 24, step: 0.5 });
    ctl(cardEl, o, 'Distancia', 'style.border2.offset', 'range', { min: -80, max: 120, step: 0.5, unit: 'px' });
    cardEl.appendChild(el('p', 'note', 'Distancia negativa = por dentro de la burbuja; positiva = por fuera (el espacio entre ambos bordes queda transparente).'));
    dashControls(cardEl, o, 'style.border2');
    parent.appendChild(cardEl);
  }
  /* relleno sólido o en degradado */
  function fillControls(parent, o) {
    const st = o.style;
    const type = st.fillType || 'solid';
    const row = el('div', 'row');
    row.appendChild(el('label', 'lbl', 'Relleno'));
    const s = el('select');
    [['solid', 'Color sólido'], ['linear', 'Degradado lineal'], ['reflect', 'Degradado reflejado'], ['radial', 'Degradado radial'], ['conic', 'Degradado cónico']].forEach(([v, t]) => { const op = el('option', null, t); op.value = v; s.appendChild(op); });
    s.value = type;
    s.onchange = () => {
      st.fillType = s.value;
      if (s.value !== 'solid' && !(st.grad && st.grad.stops && st.grad.stops.length)) {
        st.grad = Object.assign({ angle: 90, cx: 50, cy: 50, radius: 100 }, st.grad || {}, { stops: [{ c: st.fill || '#ffffff', p: 0 }, { c: '#ffd6e7', p: 100 }] });
      }
      requestRender(); commit(); buildProps();
    };
    row.appendChild(s);
    if (type === 'solid') {
      const c = el('input'); c.type = 'color'; c.value = st.fill || '#ffffff';
      c.oninput = () => { st.fill = c.value; requestRender(); };
      c.onchange = () => commit();
      row.appendChild(c);
      parent.appendChild(row);
      return;
    }
    parent.appendChild(row);
    const G = st.grad;
    const box = el('div', 'tail-card');
    G.stops.forEach((q, i) => {
      const r = el('div', 'row');
      r.appendChild(el('label', 'lbl', 'Color ' + (i + 1)));
      const c = el('input'); c.type = 'color'; c.value = q.c;
      c.oninput = () => { q.c = c.value; if (i === 0) st.fill = c.value; requestRender(); };
      c.onchange = () => commit();
      const rg = el('input'); rg.type = 'range'; rg.min = 0; rg.max = 100; rg.step = 1; rg.value = q.p;
      const nb = numBox('%', 1); nb.input.value = q.p;
      rg.oninput = () => { q.p = +rg.value; nb.input.value = q.p; requestRender(); };
      rg.onchange = () => commit();
      nb.input.oninput = () => { if (nb.input.value === '') return; q.p = U.clamp(+nb.input.value, 0, 100); rg.value = q.p; requestRender(); };
      nb.input.onchange = () => commit();
      r.append(c, rg, nb.wrap);
      if (G.stops.length > 2) r.appendChild(button('✕', () => { G.stops.splice(i, 1); requestRender(); commit(); buildProps(); }, 'small danger'));
      box.appendChild(r);
    });
    const br = el('div', 'btnrow');
    if (G.stops.length < 8) br.appendChild(button('＋ Color', () => {
      const last = G.stops[G.stops.length - 1];
      G.stops.push({ c: last ? last.c : '#ffffff', p: 100 });
      if (last && last.p >= 100) last.p = 50;
      requestRender(); commit(); buildProps();
    }));
    br.appendChild(button('⇄ Invertir', () => { G.stops.forEach(q => { q.p = 100 - q.p; }); requestRender(); commit(); buildProps(); }));
    box.appendChild(br);
    if (type === 'linear' || type === 'reflect' || type === 'conic') ctl(box, o, 'Ángulo', 'style.grad.angle', 'range', { min: 0, max: 360, step: 1, unit: '°' });
    if (type === 'radial' || type === 'conic') {
      ctl(box, o, 'Centro X', 'style.grad.cx', 'range', { min: -50, max: 150, step: 1, unit: '%' });
      ctl(box, o, 'Centro Y', 'style.grad.cy', 'range', { min: -50, max: 150, step: 1, unit: '%' });
    }
    if (type === 'radial') ctl(box, o, 'Radio', 'style.grad.radius', 'range', { min: 5, max: 250, step: 1, unit: '%' });
    parent.appendChild(box);
  }

  function buildBubbleProps(box, o) {
    const head = el('div', 'p-head');
    const par = getObj(o.parent);
    const kids = childrenOf(o.id).length;
    const h3 = el('h3', null, o.lasso ? '✏️ Zona de texto (lazo)' : o.detected ? '🎯 Burbuja detectada' : '💬 Burbuja');
    if (par) h3.appendChild(el('span', 'badge', 'hija'));
    else if (kids) h3.appendChild(el('span', 'badge', `padre · ${kids}`));
    head.appendChild(h3);
    if (o.shape !== 'custom' && o.shape !== 'none') {
      const dice = button('🎲', () => { o.seed = Math.floor(Math.random() * 1e6) + 1; requestRender(); commit(); });
      dice.title = 'Nueva variación de la forma';
      head.appendChild(dice);
    }
    headButtons(head, o);
    box.appendChild(head);
    if (par) {
      const r = el('div', 'btnrow');
      r.appendChild(button('⬆ Seleccionar padre', () => select(par.id)));
      r.appendChild(button('✂ Desunir', () => { const c = linkConnector(par.id, o.id); if (c) removeConnector(c); else unparent(o); commit(); buildProps(); requestRender(); }));
      const c = linkConnector(par.id, o.id);
      if (c) r.appendChild(button('🔗 Conector', () => select(c.id)));
      box.appendChild(r);
    }

    textCard(box, o, false);

    const b = card(box, 'bubble', '💬 Burbuja');
    if (!o.detected && !o.lasso) {
      ctl(b, o, 'Forma', 'shape', 'select', { rebuild: true, options: [['oval', 'Óvalo'], ['cloud', 'Nube (pensamiento)'], ['burst', 'Picos (grito)'], ['wavy', 'Ondulada (miedo)'], ['electric', 'Eléctrica (radio)'], ['box', 'Caja'], ['dialog', 'Diálogo VN'], ['flash', 'Flash'], ['none', 'Sin burbuja']] });
    }
    const reset = button('0°', () => { const rel = captureRel(o); o.rot = 0; applyRel(o, rel); requestRender(); commit(); syncProps(); });
    ctl(b, o, 'Rotar todo', 'rot', 'range', { min: -180, max: 180, step: 0.5, unit: '°', extra: reset, tree: true });
    const wh = el('div', 'row');
    wh.appendChild(el('label', 'lbl', 'Ancho × alto'));
    const mkN = k => { const i = el('input'); i.type = 'number'; i.min = 20; const u = () => { if (document.activeElement !== i) i.value = Math.round(o[k]); }; u(); live.push(u); i.oninput = () => { if (i.value) { o[k] = Math.max(20, +i.value); requestRender(); } }; i.onchange = commit; return i; };
    wh.append(mkN('w'), mkN('h'));
    if (o.shape !== 'custom') {
      const ob = button(o.h > o.w ? '↔' : '↕', () => { swapOrientation(o); requestRender(); commit(); buildProps(); });
      ob.title = o.h > o.w ? 'Pasar a horizontal (intercambia ancho y alto)' : 'Pasar a vertical (intercambia ancho y alto)';
      wh.appendChild(ob);
    }
    b.appendChild(wh);
    sizeRow(b, o);
    if (o.lasso) {
      const lr = el('div', 'btnrow');
      const addB = button('➕ Añadir con lazo', () => startLassoEdit(o, 'add'), 'small');
      addB.title = 'Dibuja otra zona que se suma a esta (atajo: Mayús al empezar a dibujar con ✏️ Lazo)';
      const subB = button('➖ Restar con lazo', () => startLassoEdit(o, 'sub'), 'small');
      subB.title = 'Dibuja una zona que se recorta de esta (atajo: Alt al empezar a dibujar con ✏️ Lazo)';
      lr.append(addB, subB);
      b.appendChild(lr);
    }
    if (o.lasso) b.appendChild(el('p', 'note', 'Zona dibujada con el lazo: siempre transparente y sin borde. Solo sirve para colocar el texto dentro de la forma; se ve con línea discontinua morada en el editor, pero no al exportar.'));
    if (o.shape !== 'none' && !o.lasso) {
      if (o.detected) ctl(b, o, 'Relleno', 'style.fill', 'color');
      else fillControls(b, o);
      ctl(b, o, 'Opacidad relleno', 'style.fillOpacity', 'range', { min: 0, max: 1, step: 0.01 });
      const bopts = [['solid', 'Sólido'], ['dashed', 'Discontinuo'], ['none', 'Sin borde']];
      if (o.style.strokeStyle === 'double') bopts.push(['double', 'Doble (versión anterior)']);
      if (o.detected) {
        ctl(b, o, 'Expandir borrado', 'style.bleed', 'range', { min: 0, max: 12, step: 0.5 });
        ctl(b, o, 'Borde', 'style.strokeStyle', 'select', { rebuild: true, after: () => dashDefaults(o.style), options: [['none', 'Sin borde (usar el de la imagen)'], ['solid', 'Sólido'], ['dashed', 'Discontinuo']] });
        if (o.style.strokeStyle !== 'none') { ctl(b, o, 'Color borde', 'style.stroke', 'color'); ctl(b, o, 'Grosor', 'style.strokeWidth', 'range', { min: 0, max: 24, step: 0.5 }); dashControls(b, o, 'style'); }
      } else {
        ctl(b, o, 'Borde', 'style.stroke', 'color');
        ctl(b, o, 'Grosor', 'style.strokeWidth', 'range', { min: 0, max: 24, step: 0.5 });
        const trow = ctl(b, o, 'Tipo de borde', 'style.strokeStyle', 'select', { rebuild: true, after: () => dashDefaults(o.style), options: bopts });
        if (!(o.style.border2 && o.style.border2.on)) {
          const plus = button('＋', () => {
            o.style.border2 = Object.assign({ style: 'dashed', color: o.style.stroke || '#111111', width: Math.max(1.5, (o.style.strokeWidth || 3) * 0.75), offset: 10, dashLen: 12, dashGap: 8 }, o.style.border2 || {}, { on: true });
            requestRender(); commit(); buildProps();
          });
          plus.title = 'Añadir un segundo borde (por dentro o por fuera)';
          trow.appendChild(plus);
        }
        dashControls(b, o, 'style');
        if (o.style.border2 && o.style.border2.on) border2Card(b, o);
        ctl(b, o, 'Irregularidad', 'params.wobble', 'range', { min: 0, max: 1.5, step: 0.01 });
        if (['cloud', 'burst', 'wavy', 'electric'].includes(o.shape)) {
          const lab = { cloud: 'Variación lóbulos', burst: 'Variación picos', wavy: 'Variación ondas', electric: 'Variación dientes' }[o.shape];
          ctl(b, o, lab, 'params.variance', 'range', { min: 0, max: 1, step: 0.01 });
        }
      }
    }
    if (o.shape === 'dialog') {
      ctl(b, o, 'Nombre', 'name', 'text');
      ctl(b, o, 'Placa', 'nameFill', 'color');
      ctl(b, o, 'Texto placa', 'nameColor', 'color');
      ctl(b, o, 'Tamaño nombre', 'nameSize', 'range', { min: 12, max: 120 });
    }
    if (!['custom', 'none'].includes(o.shape)) {
      const det = el('details', 'sub'); det.appendChild(el('summary', null, 'Ajustes de la forma'));
      shapeParams(det, o);
      if (det.children.length > 1) b.appendChild(det);
    }

    if (o.shape !== 'none' && !o.lasso) {
      const tb = card(box, 'tails', '↪ Colas y uniones');
      if (par && !(o.tails || []).length) tb.appendChild(el('p', 'note', 'Como burbuja hija no necesita cola, pero puedes añadirle una.'));
      (o.tails || []).forEach((t, i) => {
        const cardEl = el('div', 'tail-card');
        const hd = el('div', 'row');
        hd.appendChild(el('label', 'lbl', 'Cola ' + (i + 1)));
        const s = el('select');
        [['point', 'Punta'], ['notch', 'Negativa (recorte)'], ['line', 'Línea a mano'], ['zigzag', 'Zigzag'], ['dots', 'Burbujitas'], ['none', 'Oculta']].forEach(([v, tx]) => { const op = el('option', null, tx); op.value = v; s.appendChild(op); });
        s.value = t.type; s.onchange = () => {
          t.type = s.value;
          if (t.type === 'notch' && !S.isNotch(o, t)) {
            // llevar la punta hacia dentro para que se vea el recorte
            const g = S.tailGeom(o, t, S.body(o));
            t.tx = Math.round(g.B.x * 0.4); t.ty = Math.round(g.B.y * 0.4);
            if (!t.width || t.width < 30) t.width = Math.round(Math.min(o.w, o.h) * 0.3);
          } requestRender(); commit(); buildProps(); };
        hd.appendChild(s);
        hd.appendChild(button('✕', () => { o.tails.splice(i, 1); commit(); buildProps(); requestRender(); }, 'small danger'));
        cardEl.appendChild(hd);
        if (t.type === 'line') {
          if (t.lineWidth == null) t.lineWidth = Math.max(2, (o.style.strokeWidth || 4) * 1.4);
          if (t.inset == null) t.inset = 0.2;
          ctl(cardEl, t, 'Grosor trazo', 'lineWidth', 'range', { min: 1, max: 40, step: 0.5 });
          ctl(cardEl, t, 'Entra en burbuja', 'inset', 'range', { min: 0, max: 0.6, step: 0.01 });
        } else ctl(cardEl, t, 'Ancho base', 'width', 'range', { min: 4, max: 400 });
        if (t.type === 'point' || t.type === 'zigzag' || t.type === 'line') ctl(cardEl, t, 'Afinado', 'taper', 'range', { min: 0.3, max: 3, step: 0.05 });
        if (t.type === 'zigzag') ctl(cardEl, t, 'Quiebres', 'zigs', 'range', { min: 2, max: 12 });
        if (t.type === 'dots') ctl(cardEl, t, 'Burbujitas', 'dots', 'range', { min: 2, max: 8 });
        ctl(cardEl, t, 'Curva', 'bend', 'range', { min: -1.5, max: 1.5, step: 0.01, after: () => refit(o) });
        if (S.isNotch(o, t)) cardEl.appendChild(el('p', 'note', 'Cola negativa: la punta está dentro de la burbuja y recorta una cuña (ideal para personajes fuera de escena). «Ancho base» es la abertura en el borde. Saca la punta fuera para volver a una cola normal.'));
        const adv = el('details', 'sub');
        adv.open = !!t.customBase;
        adv.appendChild(el('summary', null, 'Avanzado: origen de la cola'));
        ctl(adv, t, 'Origen personalizado (punto verde)', 'customBase', 'check', {
          rebuild: true,
          after: () => {
            if (t.customBase && !(t.bx || t.by)) {
              // empezar donde nace ahora (hacia la punta)
              const g = S.tailGeom(o, { ...t, customBase: false }, S.body(o));
              t.bx = Math.round(g.B.x); t.by = Math.round(g.B.y);
            }
          },
        });
        adv.appendChild(el('p', 'note', 'Arrastra el punto verde sobre la burbuja para elegir por dónde sale la cola, independiente de hacia dónde apunta.'));
        cardEl.appendChild(adv);
        tb.appendChild(cardEl);
      });
      const br = el('div', 'btnrow');
      br.appendChild(button('＋ Añadir cola', () => {
        o.tails = o.tails || [];
        const tt = P.defaultTail(o.shape === 'cloud' ? 'dots' : o.shape === 'burst' ? 'zigzag' : 'point', o.w, o.h);
        if (o.tails.length % 2 === 1) tt.tx = -tt.tx;
        o.tails.push(tt); commit(); buildProps(); requestRender();
      }));
      br.appendChild(button('🔗 Añadir hijas', () => setMode('connect', true)));
      tb.appendChild(br);
      tb.appendChild(el('p', 'note', 'Círculo naranja: apuntar · rombo amarillo: curvar.'));
    }

    const adv = card(box, 'adv', '⚙️ Avanzado', false);
    ctl(adv, o, 'Contorno texto', 'text.strokeColor', 'color');
    ctl(adv, o, 'Grosor contorno', 'text.strokeWidth', 'range', { min: 0, max: 20, step: 0.5 });
    ctl(adv, o, 'Interlineado', 'text.lineHeight', 'range', { min: 0.7, max: 2, step: 0.01 });
    ctl(adv, o, 'Espaciado', 'text.letterSpacing', 'range', { min: -10, max: 40, step: 0.5 });
    ctl(adv, o, 'Equilibrar líneas', 'text.balance', 'check');
    if (o.shape !== 'none' && !o.lasso) {
      ctl(adv, o, 'Sombra', 'style.shadow', 'check', { rebuild: true });
      if (o.style.shadow) {
        ctl(adv, o, 'Color sombra', 'style.shadowColor', 'color');
        ctl(adv, o, 'Opacidad', 'style.shadowAlpha', 'range', { min: 0, max: 1, step: 0.01 });
        ctl(adv, o, 'Desplaz. X', 'style.shadowX', 'range', { min: -60, max: 60 });
        ctl(adv, o, 'Desplaz. Y', 'style.shadowY', 'range', { min: -60, max: 60 });
      }
      if (!o.detected) ctl(adv, o, 'Expandir relleno', 'style.bleed', 'range', { min: 0, max: 12, step: 0.5 });
    }
  }

  function buildSfxProps(box, o) {
    const head = el('div', 'p-head');
    head.appendChild(el('h3', null, '💥 SFX'));
    const dice = button('🎲', () => { o.seed = Math.floor(Math.random() * 1e6) + 1; requestRender(); commit(); });
    dice.title = 'Nueva variación del temblor de letras';
    head.appendChild(dice);
    headButtons(head, o);
    box.appendChild(head);
    textCard(box, o, true);
    const b = card(box, 'sfxstyle', '🎨 Estilo');
    ctl(b, o, 'Relleno', 'fill', 'color', { after: refreshRTE });
    ctl(b, o, 'Degradado', 'gradient', 'check', { rebuild: true });
    if (o.gradient) ctl(b, o, 'Color 2', 'fill2', 'color');
    ctl(b, o, 'Contorno 1', 'outline.color', 'color');
    ctl(b, o, 'Grosor 1', 'outline.width', 'range', { min: 0, max: 40, step: 0.5 });
    ctl(b, o, 'Contorno 2', 'outline2.color', 'color');
    ctl(b, o, 'Grosor 2', 'outline2.width', 'range', { min: 0, max: 40, step: 0.5 });
    const b2 = card(box, 'sfxpers', '🌀 Personalidad');
    sizeRow(b2, o);
    ctl(b2, o, 'Temblor letras', 'jitter', 'range', { min: 0, max: 1.5, step: 0.01 });
    ctl(b2, o, 'Curvar', 'bend', 'range', { min: -1, max: 1, step: 0.01 });
    ctl(b2, o, 'Inclinar', 'skew', 'range', { min: -45, max: 45, step: 0.5, unit: '°' });
    const reset = button('0°', () => { o.rot = 0; requestRender(); commit(); syncProps(); });
    ctl(b2, o, 'Rotación', 'rot', 'range', { min: -180, max: 180, step: 0.5, unit: '°', extra: reset });
    ctl(b2, o, 'Espaciado', 'text.letterSpacing', 'range', { min: -20, max: 60, step: 0.5 });
    ctl(b2, o, 'Interlineado', 'text.lineHeight', 'range', { min: 0.6, max: 2, step: 0.01 });
    const adv = card(box, 'sfxshadow', '🌑 Sombra', false);
    o.shadow = o.shadow || { on: false, color: '#000000', x: 10, y: 10 };
    ctl(adv, o, 'Sombra', 'shadow.on', 'check');
    ctl(adv, o, 'Color', 'shadow.color', 'color');
    ctl(adv, o, 'Desplaz. X', 'shadow.x', 'range', { min: -80, max: 80 });
    ctl(adv, o, 'Desplaz. Y', 'shadow.y', 'range', { min: -80, max: 80 });
  }

  function buildConnProps(box, o) {
    const head = el('div', 'p-head');
    head.appendChild(el('h3', null, '🔗 Conector'));
    headButtons(head, o);
    box.appendChild(head);
    const A = getObj(o.a), B = getObj(o.b);
    const r = el('div', 'btnrow');
    if (A) r.appendChild(button('Padre', () => select(A.id)));
    if (B) r.appendChild(button('Hija', () => select(B.id)));
    box.appendChild(r);
    const b = card(box, 'conn', '〰 Forma del conector');
    ctl(b, o, 'Estilo', 'style', 'select', { rebuild: true, options: [['neck', 'Cuello orgánico'], ['bridge', 'Puente recto']] });
    ctl(b, o, 'Ancho', 'width', 'range', { min: 6, max: 400 });
    if (o.style !== 'bridge') ctl(b, o, 'Estrechamiento', 'pinch', 'range', { min: 0, max: 1, step: 0.01 });
    ctl(b, o, 'Curva', 'bend', 'range', { min: -1.5, max: 1.5, step: 0.01 });
    b.appendChild(el('p', 'note', 'Toma el estilo del padre y se fusiona con ambas burbujas en un solo contorno. Eliminarlo desune a la hija.'));
  }

  /* ---------------- capas (árbol) ---------------- */
  function label(o) {
    if (o.kind === 'connector') return '🔗 Conector';
    const t = (o.text && o.text.content || '').replace(/\s+/g, ' ').slice(0, 30);
    if (o.kind === 'sfx') return '💥 ' + (t || 'SFX');
    return (o.lasso ? '✏️ ' : o.detected ? '🎯 ' : '💬 ') + (t || '(vacía)');
  }
  function renderLayers() {
    const L = $('layers');
    L.innerHTML = '';
    const objs = state.doc.objects;
    const isLinkConn = c => { const B = getObj(c.b), A = getObj(c.a); return (B && B.parent === c.a) || (A && A.parent === c.b); };
    const roots = objs.slice().reverse().filter(o =>
      (o.kind === 'connector' ? !isLinkConn(o) : !(o.parent && getObj(o.parent))));
    const row = (o, depth) => {
      const r = el('div', 'layer' + (o.id === state.sel ? ' sel' : '') + (depth ? ' child' : ''));
      r.style.paddingLeft = (6 + depth * 18) + 'px';
      if (depth) r.appendChild(el('span', 'tree', '└'));
      const eye = el('span', 'ic' + (o.hidden ? ' off' : ''), '👁');
      eye.title = 'Mostrar/ocultar';
      eye.onclick = e => { e.stopPropagation(); o.hidden = !o.hidden; commit(); requestRender(); };
      const lock = el('span', 'ic' + (o.locked ? '' : ' off'), '🔒');
      lock.title = 'Bloquear (no se selecciona en el lienzo)';
      lock.onclick = e => { e.stopPropagation(); o.locked = !o.locked; commit(); };
      const nm = el('span', 'nm'); nm.textContent = label(o);
      r.append(eye, lock, nm);
      if (depth) {
        const c = linkConnector(o.parent, o.id);
        if (c) { const ci = el('span', 'ic', '🔗'); ci.title = 'Seleccionar el conector'; ci.onclick = e => { e.stopPropagation(); select(c.id); }; r.appendChild(ci); }
      }
      r.onclick = () => select(o.id);
      L.appendChild(r);
      if (o.kind === 'bubble') objs.slice().reverse().filter(c => c.kind === 'bubble' && c.parent === o.id).forEach(c => row(c, depth + 1));
    };
    roots.forEach(o => row(o, 0));
    if (!objs.length) L.appendChild(el('p', 'note', 'Sin objetos todavía.'));
  }
  document.querySelectorAll('.layer-actions button').forEach(b => { b.onclick = () => zorder(b.dataset.z); });

  /* ---------------- divisores de paneles ---------------- */
  function applyUI() {
    $('left').style.width = ui.left + 'px';
    $('right').style.width = ui.right + 'px';
    $('layersWrap').style.flexBasis = ui.layers + 'px';
    requestRender();
  }
  document.querySelectorAll('.splitter').forEach(sp => {
    sp.addEventListener('pointerdown', e => {
      e.preventDefault();
      sp.setPointerCapture(e.pointerId);
      sp.classList.add('drag');
      const k = sp.dataset.split;
      const start = { x: e.clientX, y: e.clientY, v: ui[k] };
      const move = ev => {
        if (k === 'left') ui.left = U.clamp(start.v + ev.clientX - start.x, 170, 520);
        else if (k === 'right') ui.right = U.clamp(start.v - (ev.clientX - start.x), 260, 640);
        else ui.layers = U.clamp(start.v - (ev.clientY - start.y), 60, $('right').clientHeight - 140);
        applyUI();
      };
      const up = () => { sp.classList.remove('drag'); sp.removeEventListener('pointermove', move); sp.removeEventListener('pointerup', up); saveUI(); };
      sp.addEventListener('pointermove', move);
      sp.addEventListener('pointerup', up);
    });
    sp.addEventListener('dblclick', () => {
      const k = sp.dataset.split;
      if (k === 'layers') ui.layers = ui.layers > 120 ? 60 : 260;
      else if (k === 'left') ui.left = 236; else ui.right = 330;
      applyUI(); saveUI();
    });
  });

  /* ---------------- imagen base / proyecto ---------------- */
  function loadBase(url, keepSize) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        state.baseImg = img; state.baseURL = url; state.baseData = null;
        if (!keepSize) { state.doc.width = img.naturalWidth; state.doc.height = img.naturalHeight; }
        commit(); buildProps(); fit(); res();
      };
      img.onerror = () => { toast('No se pudo abrir la imagen.', true); rej(); };
      img.src = url;
    });
  }
  function readFileAsURL(f) { return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); }); }
  async function importImageFile(f, handle = null) {
    if (!f || !f.type.startsWith('image/')) return;
    await loadBase(await readFileAsURL(f));
    state.baseHandle = handle;
    state.baseName = f.name && f.name !== 'image.png' ? f.name : null;
    state.quickHandle = null;
    toast(`Imagen base: ${state.baseName || 'pegada'} · ${state.doc.width}×${state.doc.height}px`);
    scheduleDragPrep();
  }
  const IMG_TYPES = [{ description: 'Imágenes', accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] } }];
  $('btnImg').onclick = async () => {
    if (window.showOpenFilePicker) {
      try {
        const [h] = await window.showOpenFilePicker({ id: 'sbt-base', types: IMG_TYPES });
        importImageFile(await h.getFile(), h);
      } catch (err) { if (!err || err.name !== 'AbortError') $('fileImg').click(); }
    } else $('fileImg').click();
  };
  $('fileImg').onchange = e => { importImageFile(e.target.files[0]); e.target.value = ''; };

  const stage = $('stage');
  stage.addEventListener('dragover', e => e.preventDefault());
  stage.addEventListener('drop', e => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (!f) return;
    const item = e.dataTransfer.items && e.dataTransfer.items[0];
    const hp = item && item.getAsFileSystemHandle ? item.getAsFileSystemHandle().catch(() => null) : Promise.resolve(null);
    if (f.type.startsWith('image/')) hp.then(h => importImageFile(f, h && h.kind === 'file' ? h : null));
    else if (f.name.endsWith('.json')) openProjectFile(f);
  });
  window.addEventListener('paste', e => {
    const ae = document.activeElement;
    if (/INPUT|TEXTAREA/.test(ae.tagName) || ae.isContentEditable) return;
    const it = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
    if (it) importImageFile(it.getAsFile());
  });

  async function saveBlob(blob, name, mime, ext) {
    if (window.showSaveFilePicker) {
      try {
        const opts = { id: ext === 'json' ? 'sbt-project' : 'sbt-export', suggestedName: name, types: [{ description: ext.toUpperCase(), accept: { [mime]: ['.' + ext] } }] };
        if (ext !== 'json' && (state.quickHandle || state.baseHandle)) opts.startIn = state.quickHandle || state.baseHandle;
        const h = await window.showSaveFilePicker(opts);
        const w = await h.createWritable(); await w.write(blob); await w.close();
        toast('Guardado: ' + h.name);
        return true;
      } catch (err) { if (err && err.name === 'AbortError') return false; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Descargado: ' + name);
    return true;
  }

  async function saveProject() {
    const data = { app: 'SpeechBubbleTool', version: 2, appVersion: SB.VERSION, doc: state.doc, base: state.baseURL || null, baseName: state.baseName || null, fonts: SB.fonts.all() };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    if (await saveBlob(blob, 'proyecto.sbt.json', 'application/json', 'json')) state.dirty = false;
  }
  async function openProjectFile(f) {
    try {
      const data = JSON.parse(await f.text());
      if (data.app !== 'SpeechBubbleTool') throw new Error('formato');
      for (const fo of data.fonts || []) if (fo.source === 'local') await SB.fonts.add(fo.name, true);
      state.doc = data.doc;
      state.sel = null;
      state.baseImg = null; state.baseURL = null; state.baseData = null;
      new Set(state.doc.objects.filter(o => o.text).map(o => o.text.font)).forEach(n => SB.fonts.ensure(n));
      hist.stack = []; hist.i = -1;
      state.baseHandle = null; state.quickHandle = null; state.baseName = data.baseName || null;
      if (data.base) await loadBase(data.base, true); else { commit(); fit(); }
      buildProps(); renderLayers();
      state.dirty = false;
      toast('Proyecto abierto.');
    } catch (e) { toast('No es un proyecto válido de SpeechBubbleTool.', true); }
  }
  $('btnSave').onclick = saveProject;
  $('btnOpen').onclick = () => $('fileProj').click();
  $('fileProj').onchange = e => { const f = e.target.files[0]; if (f) openProjectFile(f); e.target.value = ''; };
  $('btnNew').onclick = () => {
    if (state.doc.objects.length && !confirm('¿Descartar el documento actual?')) return;
    const ex = exportPrefs();
    state.doc = { width: ex.w, height: ex.h, baseOpacity: 1, showBase: true, objects: [] };
    state.baseImg = null; state.baseURL = null; state.baseData = null; state.sel = null;
    state.baseHandle = null; state.quickHandle = null; state.baseName = null;
    hist.stack = []; hist.i = -1; commit(); buildProps(); fit();
  };
  window.addEventListener('beforeunload', e => { if (state.dirty && state.doc.objects.length) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------------- exportación ---------------- */
  function exportPrefs() {
    const def = { w: 2432, h: 1664, scale: 1, name: 'burbujas', mode: 'all' };
    try { return Object.assign(def, JSON.parse(localStorage.getItem(LS_EXPORT) || '{}')); } catch (e) { return def; }
  }

  function selectionIds() {
    const o = sel();
    if (!o) return null;
    if (o.kind === 'sfx') return new Set([o.id]);
    const startId = o.kind === 'connector' ? o.a : o.id;
    const G = R.groups(state.doc.objects);
    const root = G.rootOf(startId);
    const ids = new Set();
    state.doc.objects.forEach(x => { if (x.kind === 'bubble' && G.rootOf(x.id) === root) ids.add(x.id); });
    return ids;
  }

  function updateExportUI() {
    const m = document.querySelector('input[name=emode]:checked').value;
    $('eCanvasRow').style.display = m === 'selCanvas' ? 'flex' : 'none';
    $('eScaleRow').style.display = m === 'selCanvas' ? 'none' : 'flex';
    const has = !!selectionIds();
    document.querySelectorAll('input[name=emode]').forEach(r => { if (r.value.startsWith('sel')) r.disabled = !has; });
    let note = '';
    if (m.startsWith('sel') && !has) note = 'Selecciona primero una burbuja o SFX en el lienzo.';
    else if (m.startsWith('sel')) note = 'Se exporta la selección con todas sus burbujas unidas (padre e hijas).';
    if (m === 'selCanvas' && has && (+$('eW').value !== state.doc.width || +$('eH').value !== state.doc.height))
      note += ` El documento mide ${state.doc.width}×${state.doc.height}: la posición se escala proporcionalmente.`;
    else if (m === 'all' && !state.baseImg) note = 'No hay imagen base: el resultado será igual a «Solo burbujas».';
    $('eNote').textContent = note;
  }

  function openExport() {
    const ex = exportPrefs();
    $('eW').value = ex.w; $('eH').value = ex.h; $('eScale').value = ex.scale; $('eName').value = ex.name;
    let mode = ex.mode;
    if (mode.startsWith('sel') && !selectionIds()) mode = 'all';
    document.querySelector(`input[name=emode][value=${mode}]`).checked = true;
    updateExportUI();
    $('exportDlg').showModal();
  }
  document.querySelectorAll('input[name=emode]').forEach(r => r.onchange = updateExportUI);
  ['eW', 'eH'].forEach(id => $(id).oninput = updateExportUI);
  $('eDocSize').onclick = () => { $('eW').value = state.doc.width; $('eH').value = state.doc.height; updateExportUI(); };
  $('btnExport').onclick = openExport;

  function renderExport(mode, opt) {
    const doc = state.doc;
    let c, g;
    if (mode === 'all' || mode === 'bubbles') {
      const s = opt.scale;
      c = document.createElement('canvas'); c.width = Math.round(doc.width * s); c.height = Math.round(doc.height * s);
      g = c.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0);
      R.scene(g, doc, { baseImg: mode === 'all' ? state.baseImg : null, showBase: true });
    } else if (mode === 'selCrop') {
      const ids = selectionIds();
      const b = R.bounds(doc, ids);
      const s = opt.scale;
      c = document.createElement('canvas'); c.width = Math.max(1, Math.round((b.x1 - b.x0) * s)); c.height = Math.max(1, Math.round((b.y1 - b.y0) * s));
      g = c.getContext('2d'); g.setTransform(s, 0, 0, s, -b.x0 * s, -b.y0 * s);
      R.scene(g, doc, { only: ids });
    } else {
      const ids = selectionIds();
      const W = opt.w, H = opt.h;
      const s = Math.min(W / doc.width, H / doc.height);
      c = document.createElement('canvas'); c.width = W; c.height = H;
      g = c.getContext('2d'); g.setTransform(s, 0, 0, s, (W - doc.width * s) / 2, (H - doc.height * s) / 2);
      R.scene(g, doc, { only: ids });
    }
    return c;
  }

  $('eCopy').onclick = () => {
    const mode = document.querySelector('input[name=emode]:checked').value;
    if (mode.startsWith('sel') && !selectionIds()) return;
    const opt = { scale: +$('eScale').value, w: Math.max(16, +$('eW').value | 0), h: Math.max(16, +$('eH').value | 0) };
    localStorage.setItem(LS_EXPORT, JSON.stringify({ ...exportPrefs(), w: opt.w, h: opt.h, scale: opt.scale, mode }));
    if (!navigator.clipboard || !window.ClipboardItem) { toast('Este navegador no permite copiar imágenes al portapapeles.', true); return; }
    const blobP = document.fonts.ready.then(() => new Promise(res => renderExport(mode, opt).toBlob(res, 'image/png')));
    navigator.clipboard.write([new ClipboardItem({ 'image/png': blobP })])
      .then(() => { $('exportDlg').close(); toast('📋 Imagen copiada: pégala con Ctrl+V'); })
      .catch(err => toast('No se pudo copiar al portapapeles: ' + (err && err.message || err), true));
  };

  $('eGo').onclick = async (e) => {
    e.preventDefault();
    const mode = document.querySelector('input[name=emode]:checked').value;
    if (mode.startsWith('sel') && !selectionIds()) return;
    const opt = { scale: +$('eScale').value, w: Math.max(16, +$('eW').value | 0), h: Math.max(16, +$('eH').value | 0) };
    const name = ($('eName').value || 'burbujas').replace(/[^\w\- .áéíóúñÁÉÍÓÚÑ]/g, '_');
    localStorage.setItem(LS_EXPORT, JSON.stringify({ w: opt.w, h: opt.h, scale: opt.scale, name, mode }));
    $('exportDlg').close();
    await document.fonts.ready;
    const c = renderExport(mode, opt);
    const suffix = { all: '', bubbles: '_burbujas', selCrop: '_recorte', selCanvas: `_${opt.w}x${opt.h}` }[mode];
    c.toBlob(b => saveBlob(b, `${name}${suffix}.png`, 'image/png', 'png'), 'image/png');
  };

  /* ---------------- guardado rápido (Ctrl+S) y arrastrar al Explorador ---------------- */
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
  const extOf = n => ((n || '').match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || 'png';
  const stemOf = n => (n || '').replace(/\.[a-z0-9]+$/i, '') || 'burbujas';
  const quickMode = () => state.baseImg ? 'all' : 'bubbles';
  function quickBlob(type) {
    return document.fonts.ready.then(() => new Promise(res => renderExport(quickMode(), { scale: 1 }).toBlob(res, type, 0.95)));
  }
  async function writeHandle(h) {
    let perm = await h.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted') perm = await h.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') { toast('Sin permiso para escribir en ese archivo.', true); return false; }
    const ext = extOf(h.name);
    if (ext !== 'png' && quickMode() === 'bubbles') toast('Ojo: ' + ext.toUpperCase() + ' no guarda transparencia.', true);
    const blob = await quickBlob(MIME[ext] || 'image/png');
    const w = await h.createWritable(); await w.write(blob); await w.close();
    toast('💾 Guardado: ' + h.name);
    return true;
  }
  async function saveAsImage() {
    const name = stemOf(state.baseName) + (state.baseName ? '_sbt' : '') + '.png';
    if (!window.showSaveFilePicker) {
      const b = await quickBlob('image/png');
      return saveBlob(b, name, 'image/png', 'png');
    }
    try {
      const opts = { id: 'sbt-save', suggestedName: name, types: [{ description: 'Imagen', accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/webp': ['.webp'] } }] };
      if (state.quickHandle || state.baseHandle) opts.startIn = state.quickHandle || state.baseHandle;
      const h = await window.showSaveFilePicker(opts);
      state.quickHandle = h;
      await writeHandle(h);
    } catch (err) { if (!err || err.name !== 'AbortError') toast('No se pudo guardar: ' + (err && err.message || err), true); }
  }
  function quickSave() {
    const target = state.quickHandle || state.baseHandle;
    if (!target) return saveAsImage();
    const isBase = target === state.baseHandle;
    $('qsText').innerHTML = `¿Sobrescribir <b>${target.name}</b>${isBase ? ' (la imagen base original)' : ''} con ${quickMode() === 'all' ? 'la imagen base + las burbujas' : 'las burbujas (sin imagen base)'}?`;
    $('qsNote').textContent = isBase
      ? 'Se reemplaza el archivo original en su carpeta. Si prefieres conservarlo, usa «Guardar copia…» (se abre en la misma carpeta).'
      : 'Es el archivo que guardaste la última vez. «Guardar copia…» abre el diálogo en esa misma carpeta.';
    $('qsDlg').showModal();
  }
  $('qsCancel').onclick = () => $('qsDlg').close();
  $('qsCopy').onclick = () => { $('qsDlg').close(); saveAsImage(); };
  $('qsOver').onclick = async () => {
    $('qsDlg').close();
    try { await writeHandle(state.quickHandle || state.baseHandle); }
    catch (err) { toast('No se pudo sobrescribir: ' + (err && err.message || err), true); }
  };
  $('btnQuick').onclick = e => e.shiftKey ? saveAsImage() : quickSave();

  /* miniatura arrastrable: Edge/Chrome guardan el PNG en la carpeta donde la sueltes */
  const drag = { url: null, busy: false, t: 0 };
  function prepDrag() {
    if (drag.busy) return;
    drag.busy = true;
    const c = renderExport(quickMode(), { scale: 1 });
    // miniatura
    const th = $('dragThumb'), g = th.getContext('2d');
    g.clearRect(0, 0, th.width, th.height);
    const k = Math.min(th.width / c.width, th.height / c.height);
    g.drawImage(c, (th.width - c.width * k) / 2, (th.height - c.height * k) / 2, c.width * k, c.height * k);
    // URL de datos: funciona también abriendo la app como archivo local (file://)
    c.toBlob(b => {
      const r = new FileReader();
      r.onload = () => { drag.url = r.result; drag.busy = false; };
      r.onerror = () => { drag.busy = false; };
      r.readAsDataURL(b);
    }, 'image/png');
  }
  function scheduleDragPrep() { clearTimeout(drag.t); drag.t = setTimeout(prepDrag, 700); }
  $('dragOut').addEventListener('pointerenter', prepDrag);
  $('dragOut').addEventListener('dragstart', e => {
    const name = stemOf(state.baseName) + '.png';
    if (!drag.url) { e.preventDefault(); toast('Preparando la imagen… vuelve a arrastrar en un momento.'); prepDrag(); return; }
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('DownloadURL', `image/png:${name}:${drag.url}`);
    e.dataTransfer.setData('text/uri-list', drag.url);
    const th = $('dragThumb');
    e.dataTransfer.setDragImage(th, th.width / 2, th.height / 2);
  });

  /* ---------------- teclado ---------------- */
  window.addEventListener('keydown', e => {
    const ae = document.activeElement;
    const typing = ae.isContentEditable || (/INPUT|TEXTAREA|SELECT/.test(ae.tagName) && ae.type !== 'checkbox' && ae.type !== 'range');
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 's') {
      e.preventDefault();
      if (e.altKey) saveProject(); else if (e.shiftKey) saveAsImage(); else quickSave();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && k === 'e') { e.preventDefault(); openExport(); return; }
    if (typing) { if (e.key === 'Escape') ae.blur(); return; }
    if ($('libDlg').open || $('exportDlg').open || $('qsDlg').open) return;
    if (e.code === 'Space') { state.spaceDown = true; canvas.style.cursor = 'grab'; e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); duplicateSel(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { removeSel(); return; }
    if (state.mode === 'lasso' && state.lasso) {
      if (e.key === 'Escape') { state.lasso = null; updateHint(); requestRender(); return; }
      if (e.key === 'Enter') { finishLasso(); return; }
      if (e.key === 'Backspace' && state.lasso.poly) { e.preventDefault(); state.lasso.pts.pop(); if (!state.lasso.pts.length) state.lasso = null; updateHint(); requestRender(); return; }
    }
    if (e.key === 'Escape') { if (state.mode !== 'select') setMode('select', true); else select(null); return; }
    const o = sel();
    if (o && o.kind !== 'connector' && e.key.startsWith('Arrow')) {
      e.preventDefault();
      const st = e.shiftKey ? 10 : 1;
      const rel = captureRel(o);
      if (e.key === 'ArrowLeft') o.x -= st; if (e.key === 'ArrowRight') o.x += st;
      if (e.key === 'ArrowUp') o.y -= st; if (e.key === 'ArrowDown') o.y += st;
      applyRel(o, rel);
      requestRender(); clearTimeout(o._t); o._t = setTimeout(() => { delete o._t; commit(); }, 400);
    }
  });
  window.addEventListener('keyup', e => { if (e.code === 'Space') { state.spaceDown = false; canvas.style.cursor = 'default'; } });

  /* ---------------- botones ---------------- */
  $('btnUndo').onclick = undo;
  $('btnRedo').onclick = redo;
  $('btnDetect').onclick = () => setMode('detect');
  $('btnConnect').onclick = () => setMode('connect');
  $('btnLasso').onclick = () => setMode('lasso');
  $('btnFit').onclick = fit;
  $('btn100').onclick = zoom100;
  $('detTol').oninput = () => { $('detTolV').value = $('detTol').value; };
  $('detTolV').oninput = () => { const v = U.clamp(+$('detTolV').value || 4, 4, 120); $('detTol').value = v; };
  window.addEventListener('resize', requestRender);

  SB.fonts.onChange(() => {
    state.doc.objects.forEach(o => refit(o));
    requestRender();
    clearTimeout(SB._galT);
    SB._galT = setTimeout(() => {
      buildGallery();
      if ($('libDlg').open) buildLibrary();
      if ($('fontsPop').classList.contains('open')) buildFontsPop();
    }, 200);
  });

  /* ---------------- inicio ---------------- */
  const ex = exportPrefs();
  state.doc.width = ex.w; state.doc.height = ex.h;
  applyUI();
  commit();
  buildGallery(); buildProps(); renderLayers();
  requestAnimationFrame(fit);
  SB.fonts.init();
  SB.app = { state, select, addFromLibrary, addRandom, commit, renderExport, doDetect, doConnect, selectionIds, fit, loadBase, requestRender,
             setMode, buildProps, getObj, removeSel, undo };
})();
