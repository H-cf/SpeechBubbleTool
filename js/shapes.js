/* SpeechBubbleTool — generadores de formas con "imperfección controlada".
   Todas las formas se generan en coordenadas locales (centro = 0,0). */
SB.shapes = (() => {
  const U = SB.util;
  const TAU = Math.PI * 2;

  /* Ruido periódico suave a partir de armónicos con fases aleatorias */
  function makeNoise(rng, kMin = 2, kMax = 7) {
    const h = [];
    for (let k = kMin; k <= kMax; k++) h.push({ k, a: (0.5 + rng()) / k, p: rng() * TAU });
    const norm = h.reduce((s, x) => s + x.a, 0) || 1;
    return th => h.reduce((s, x) => s + x.a * Math.sin(x.k * th + x.p), 0) / norm;
  }

  function ellipsePt(a, b, th, n = 2) {
    const c = Math.cos(th), s = Math.sin(th);
    const e = 2 / n;
    return { x: a * Math.sign(c) * Math.pow(Math.abs(c), e), y: b * Math.sign(s) * Math.pow(Math.abs(s), e) };
  }

  /* Ajusta los puntos para que su caja quepa exactamente en w x h */
  function fitTo(points, w, h) {
    const bb = U.bounds(points);
    const sx = w / (bb.w || 1), sy = h / (bb.h || 1);
    const cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2;
    return points.map(p => ({ x: (p.x - cx) * sx, y: (p.y - cy) * sy }));
  }

  function oval(o, rng) {
    const P = o.params, a = o.w / 2, b = o.h / 2;
    const n = 2 + (P.squareness || 0) * 6;
    const noise = makeNoise(rng);
    const wob = (P.wobble || 0) * 0.12;
    const pts = [];
    const N = 220;
    for (let i = 0; i < N; i++) {
      const th = i / N * TAU;
      const e = ellipsePt(a, b, th, n);
      const f = 1 + wob * noise(th);
      pts.push({ x: e.x * f, y: e.y * f });
    }
    return fitTo(pts, o.w, o.h);
  }

  function cloud(o, rng) {
    const P = o.params, a = o.w / 2, b = o.h / 2;
    const L = Math.max(4, Math.round(P.lobes || 9));
    const depth = (P.lobeDepth ?? 0.5) * 0.28;
    const irr = P.wobble ?? 0.4;
    const V = P.variance ?? 0.5;
    const noise = makeNoise(rng);
    // cada lóbulo con su propio ancho, altura y asimetría
    const lobes = [];
    for (let i = 0; i < L; i++) lobes.push({
      w: Math.max(0.25, 1 + (rng() - 0.5) * 2 * V * 0.9),
      amp: Math.max(0.3, 1 + (rng() - 0.5) * 2 * V * 0.75),
      peak: 0.5 + (rng() - 0.5) * V * 0.5,
    });
    const tot = lobes.reduce((s, x) => s + x.w, 0);
    const start = rng() * TAU;
    const pts = [];
    let acc = start;
    for (const lb of lobes) {
      const span = lb.w / tot * TAU;
      const S = 26;
      for (let j = 0; j < S; j++) {
        const t = j / S;
        const tt = t < lb.peak ? t / lb.peak * 0.5 : 0.5 + (t - lb.peak) / (1 - lb.peak) * 0.5;
        const th = acc + span * t;
        const bump = Math.sqrt(Math.max(0, 1 - Math.pow(2 * tt - 1, 2)));
        const sc = (1 - depth) + depth * bump * lb.amp;
        const e = ellipsePt(a, b, th);
        const f = sc * (1 + irr * 0.05 * noise(th));
        pts.push({ x: e.x * f, y: e.y * f });
      }
      acc += span;
    }
    return fitTo(pts, o.w, o.h);
  }

  function quadPts(A, C, B, n) {
    const out = [];
    for (let i = 1; i <= n; i++) {
      const t = i / n, mt = 1 - t;
      out.push({ x: mt * mt * A.x + 2 * mt * t * C.x + t * t * B.x, y: mt * mt * A.y + 2 * mt * t * C.y + t * t * B.y });
    }
    return out;
  }

  function burst(o, rng) {
    const P = o.params, a = o.w / 2, b = o.h / 2;
    const N = Math.max(5, Math.round(P.spikes || 14));
    const depth = (P.spikeDepth ?? 0.5);
    const irr = P.wobble ?? 0.5;
    const V = Math.max(P.variance ?? 0.5, irr * 0.3);
    const curve = P.spikeCurve ?? 0.5;
    const inner = 1 - depth * 0.5;
    const outer = [];
    const start = rng() * TAU;
    for (let i = 0; i < N; i++) {
      const th = start + (i + (rng() - 0.5) * 0.9 * V) / N * TAU;
      const e = ellipsePt(a, b, th);
      // picos de longitudes distintas; de vez en cuando uno muy corto
      let f = 1 - Math.pow(rng(), 1.3) * 0.5 * V;
      if (rng() < V * 0.18) f *= 0.82;
      outer.push({ x: e.x * f, y: e.y * f, th });
    }
    const pts = [];
    for (let i = 0; i < N; i++) {
      const A = outer[i], B = outer[(i + 1) % N];
      let thB = B.th; if (thB < A.th) thB += TAU;
      const thm = A.th + (thB - A.th) * (0.5 + (rng() - 0.5) * 0.55 * V);
      const e = ellipsePt(a, b, thm);
      const vf = inner * (1 + (rng() - 0.5) * 0.35 * V);
      const V2 = { x: e.x * vf, y: e.y * vf };
      pts.push({ x: A.x, y: A.y });
      const C = { x: 2 * V2.x - (A.x + B.x) / 2, y: 2 * V2.y - (A.y + B.y) / 2 };
      const n = 10;
      const curv = quadPts(A, C, B, n);
      const cv = U.clamp(curve + (rng() - 0.5) * 0.5 * V, 0, 1);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const lin = t <= 0.5
          ? { x: U.lerp(A.x, V2.x, t * 2), y: U.lerp(A.y, V2.y, t * 2) }
          : { x: U.lerp(V2.x, B.x, (t - 0.5) * 2), y: U.lerp(V2.y, B.y, (t - 0.5) * 2) };
        pts.push({ x: U.lerp(lin.x, curv[k - 1].x, cv), y: U.lerp(lin.y, curv[k - 1].y, cv) });
      }
    }
    return fitTo(pts, o.w, o.h);
  }

  function wavy(o, rng) {
    const P = o.params, a = o.w / 2, b = o.h / 2;
    const W = Math.max(3, Math.round(P.waves || 26));
    const amp = (P.waveAmp ?? 0.4) * 0.06;
    const irr = P.wobble ?? 0.4;
    const V = P.variance ?? 0.5;
    const noise = makeNoise(rng);
    // ondas de anchura y altura distintas, cada una un ciclo completo
    const segs = [];
    for (let i = 0; i < W; i++) segs.push({ w: Math.max(0.2, 1 + (rng() - 0.5) * 2 * V * 0.8), a: Math.max(0.1, 1 + (rng() - 0.5) * 2 * V * 0.9) });
    const tot = segs.reduce((s, x) => s + x.w, 0);
    const start = rng() * TAU;
    const pts = [];
    let acc = start;
    for (const sg of segs) {
      const span = sg.w / tot * TAU;
      const S = Math.max(8, Math.round(480 / W * sg.w));
      for (let j = 0; j < S; j++) {
        const t = j / S, th = acc + span * t;
        const e = ellipsePt(a, b, th);
        const jitter = (rng() - 0.5) * amp * 0.4 * irr;
        const f = 1 + amp * sg.a * Math.sin(TAU * t) + jitter + irr * 0.05 * noise(th);
        pts.push({ x: e.x * f, y: e.y * f });
      }
      acc += span;
    }
    return fitTo(pts, o.w, o.h);
  }

  function electric(o, rng) {
    const P = o.params, a = o.w / 2, b = o.h / 2;
    const M = Math.max(8, Math.round(P.jags || 34)) * 2;
    const amp = (P.jagAmp ?? 0.5) * 0.09;
    const irr = P.wobble ?? 0.5;
    const V = Math.max(P.variance ?? 0.5, irr * 0.3);
    const n = 2 + (P.squareness ?? 0.6) * 6;
    const pts = [];
    const ph = rng();
    for (let i = 0; i < M; i++) {
      const th = (i + ph + (rng() - 0.5) * 0.8 * V) / M * TAU;
      const e = ellipsePt(a, b, th, n);
      const f = 1 + (i % 2 ? amp : -amp) * Math.max(0.1, 1 + (rng() - 0.5) * 2 * V * 0.9);
      pts.push({ x: e.x * f, y: e.y * f });
    }
    return fitTo(pts, o.w, o.h);
  }

  function roundRect(w, h, r, samplesPerCorner = 10) {
    r = Math.min(r, w / 2, h / 2);
    const pts = [];
    const corners = [
      { cx: w / 2 - r, cy: -h / 2 + r, a0: -Math.PI / 2 },
      { cx: w / 2 - r, cy: h / 2 - r, a0: 0 },
      { cx: -w / 2 + r, cy: h / 2 - r, a0: Math.PI / 2 },
      { cx: -w / 2 + r, cy: -h / 2 + r, a0: Math.PI },
    ];
    for (const c of corners) {
      for (let i = 0; i <= samplesPerCorner; i++) {
        const a = c.a0 + (i / samplesPerCorner) * Math.PI / 2;
        pts.push({ x: c.cx + Math.cos(a) * r, y: c.cy + Math.sin(a) * r });
      }
    }
    return pts;
  }

  /* Densifica un polígono para poder deformarlo suavemente */
  function densify(pts, step) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const A = pts[i], B = pts[(i + 1) % pts.length];
      const d = Math.hypot(B.x - A.x, B.y - A.y);
      const n = Math.max(1, Math.ceil(d / step));
      for (let k = 0; k < n; k++) out.push({ x: U.lerp(A.x, B.x, k / n), y: U.lerp(A.y, B.y, k / n) });
    }
    return out;
  }

  function box(o, rng) {
    const P = o.params;
    const r = (P.corner ?? 0.1) * Math.min(o.w, o.h);
    let pts = densify(roundRect(o.w, o.h, r), 8);
    const wob = (P.wobble || 0);
    if (wob > 0) {
      const noise = makeNoise(rng, 3, 11);
      const per = pts.length;
      pts = pts.map((p, i) => {
        const th = i / per * TAU;
        const d = Math.hypot(p.x, p.y) || 1;
        const off = wob * 6 * noise(th) + (rng() - 0.5) * wob * 1.2;
        return { x: p.x + p.x / d * off, y: p.y + p.y / d * off };
      });
      pts = fitTo(pts, o.w, o.h);
    }
    return pts;
  }

  function flash(o, rng) {
    const P = { ...o.params, wobble: (o.params.wobble ?? 0.3) };
    return oval({ ...o, params: P }, rng);
  }

  /* Líneas radiales del "flash" manga, en local */
  function flashLines(o, body) {
    const P = o.params;
    const rng = U.mulberry32((o.seed || 1) * 7 + 3);
    const N = Math.round(P.flashLines || 70);
    const len = (P.flashLen ?? 0.5);
    const base = Math.min(o.w, o.h);
    const polys = [];
    for (let i = 0; i < N; i++) {
      const th = (i + rng() * 0.8) / N * TAU;
      const dx = Math.cos(th), dy = Math.sin(th);
      const r0 = U.rayDist(body, dx, dy) * (1.02 + rng() * 0.06);
      const L = base * len * (0.25 + rng() * 0.75);
      const hw = 1.5 + rng() * 3.5 * (P.flashWeight ?? 1);
      const px = -dy, py = dx;
      polys.push([
        { x: dx * r0 + px * hw, y: dy * r0 + py * hw },
        { x: dx * (r0 + L), y: dy * (r0 + L) },
        { x: dx * r0 - px * hw, y: dy * r0 - py * hw },
      ]);
    }
    return polys;
  }

  function custom(o) {
    const poly = o.params.poly || [];
    return poly.map(p => ({ x: p.x * o.w, y: p.y * o.h }));
  }

  function none(o) {
    const w = o.w / 2, h = o.h / 2;
    return [{ x: -w, y: -h }, { x: w, y: -h }, { x: w, y: h }, { x: -w, y: h }];
  }

  const GEN = { oval, cloud, burst, wavy, electric, box, dialog: box, flash, custom, none };

  /* Cache de cuerpo por firma de parámetros */
  const cache = new Map();
  /* forma base, sin recortes */
  function rawBody(o) {
    const key = o.shape + '|' + o.w + '|' + o.h + '|' + o.seed + '|' + JSON.stringify(o.params);
    let v = cache.get(key);
    if (!v) {
      const rng = U.mulberry32(o.seed || 1);
      v = (GEN[o.shape] || oval)(o, rng);
      cache.set(key, v);
      if (cache.size > 400) cache.delete(cache.keys().next().value);
    }
    return v;
  }

  /* cola negativa: una cola de punta cuya punta queda DENTRO de la burbuja recorta una cuña */
  function isNotch(o, t, raw) {
    return (t.type === 'point' || t.type === 'notch') && U.pointInPoly({ x: t.tx, y: t.ty }, raw || rawBody(o));
  }
  const ncache = new Map();
  function body(o) {
    const raw = rawBody(o);
    const notches = (o.tails || []).filter(t => isNotch(o, t, raw));
    if (!notches.length || o.shape === 'none') return raw;
    const key = o.shape + '|' + o.w + '|' + o.h + '|' + o.seed + '|' + JSON.stringify(o.params) + '|' + JSON.stringify(notches);
    let v = ncache.get(key);
    if (!v) {
      v = raw;
      for (const t of notches) v = applyNotch(v, raw, t, o);
      ncache.set(key, v);
      if (ncache.size > 200) ncache.delete(ncache.keys().next().value);
    }
    return v;
  }

  /* La cuña sigue la misma línea central que una cola normal (borde → punta), curvada con «Curva»
     y afinándose hacia la punta; luego se recorta del contorno. */
  function applyNotch(poly, raw, t, o) {
    const n = poly.length;
    const g = tailGeom(o, t);
    const { S, Q, T, dx, dy } = g;
    // borde atravesado por el rayo centro → dirección de la abertura
    let best = -1, bt = 0;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      const ex = b.x - a.x, ey = b.y - a.y;
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const tt = (a.x * ey - a.y * ex) / den;
      const u = (a.x * dy - a.y * dx) / den;
      if (tt > 0 && u >= 0 && u <= 1 && tt > bt) { bt = tt; best = i; }
    }
    if (best < 0) return poly;
    const B = { x: dx * bt, y: dy * bt };
    const half = Math.max(4, (t.width || 50) / 2);
    const walk = (dir) => {
      let cur = B, idx = dir > 0 ? (best + 1) % n : best, rem = half, steps = 0;
      while (steps++ < n) {
        const v = poly[(idx + n) % n];
        const d = Math.hypot(v.x - cur.x, v.y - cur.y);
        if (d >= rem) return { p: { x: cur.x + (v.x - cur.x) * rem / d, y: cur.y + (v.y - cur.y) * rem / d }, idx: (idx + n) % n };
        rem -= d; cur = v; idx += dir;
      }
      return null;
    };
    const F = walk(1), Bk = walk(-1);
    if (!F || !Bk) return poly;
    // lados de la cuña a partir de la línea central
    const taper = t.taper ?? 1;
    const N = 24;
    const sideP = [], sideM = [];
    for (let k = 1; k < N; k++) {
      const tt = k / N;
      const c = qAt(S, Q, T, tt), tg = qTan(S, Q, T, tt);
      const hw = half * Math.pow(1 - tt, taper);
      sideP.push({ x: c.x - tg.y * hw, y: c.y + tg.x * hw });
      sideM.push({ x: c.x + tg.y * hw, y: c.y - tg.x * hw });
    }
    const tg0 = qTan(S, Q, T, 0);
    const fOnPlus = (F.p.x - S.x) * -tg0.y + (F.p.y - S.y) * tg0.x > 0;
    const sideF = fOnPlus ? sideP : sideM, sideB = fOnPlus ? sideM : sideP;
    const out = [F.p];
    for (let i = F.idx, k = 0; k < n; i = (i + 1) % n, k++) {
      out.push(poly[i]);
      if (i === Bk.idx) break;
    }
    out.push(Bk.p);
    // los lados nunca salen de la burbuja: se descartan los puntos que quedarían fuera
    const inside = q => U.pointInPoly(q, raw);
    out.push(...sideB.filter(inside), { x: T.x, y: T.y }, ...sideF.slice().reverse().filter(inside));
    return out;
  }

  /* ---------- Colas ---------- */
  function tailGeom(o, t, bodyPts) {
    bodyPts = rawBody(o);
    const T = { x: t.tx, y: t.ty };
    // dirección de nacimiento: hacia la punta, o el punto verde si el origen es personalizado
    const custom = t.customBase && (t.bx || t.by);
    const bx = custom ? t.bx : T.x, by = custom ? t.by : T.y;
    const len0 = Math.hypot(bx, by) || 1;
    const dx = bx / len0, dy = by / len0;
    const rB = U.rayDist(bodyPts, dx, dy) || Math.min(o.w, o.h) / 2;
    const notch = isNotch(o, t, bodyPts);
    let sf = t.type === 'line' ? 1 - (t.inset ?? 0.2) : 0.45;
    if (custom && t.type !== 'line') sf = 0.9;
    if (notch) sf = 1;
    const S = { x: dx * rB * sf, y: dy * rB * sf };
    const B = { x: dx * rB, y: dy * rB };
    const L = Math.hypot(T.x - S.x, T.y - S.y) || 1;
    const nx = -(T.y - S.y) / L, ny = (T.x - S.x) / L;
    const bend = t.bend || 0;
    let Q, M0;
    if (custom) {
      // sale perpendicular al borde por el punto verde y luego curva hacia la punta
      const sgn = notch ? -1 : 1;              // la cuña entra hacia el centro
      const C0 = { x: S.x + sgn * dx * L * 0.55, y: S.y + sgn * dy * L * 0.55 };
      Q = { x: C0.x + nx * bend * L, y: C0.y + ny * bend * L };
      M0 = { x: 0.25 * S.x + 0.5 * C0.x + 0.25 * T.x, y: 0.25 * S.y + 0.5 * C0.y + 0.25 * T.y };
    } else {
      const M = { x: (S.x + T.x) / 2, y: (S.y + T.y) / 2 };
      Q = { x: M.x + nx * bend * L, y: M.y + ny * bend * L };
      M0 = M;
    }
    return { S, T, Q, L, rB, dx, dy, B, M0, nx, ny };
  }

  function qAt(S, Q, T, t) {
    const mt = 1 - t;
    return {
      x: mt * mt * S.x + 2 * mt * t * Q.x + t * t * T.x,
      y: mt * mt * S.y + 2 * mt * t * Q.y + t * t * T.y,
    };
  }
  function qTan(S, Q, T, t) {
    const x = 2 * (1 - t) * (Q.x - S.x) + 2 * t * (T.x - Q.x);
    const y = 2 * (1 - t) * (Q.y - S.y) + 2 * t * (T.y - Q.y);
    const l = Math.hypot(x, y) || 1;
    return { x: x / l, y: y / l };
  }

  function circlePoly(cx, cy, r, rng, wob = 0.08) {
    const pts = [];
    const n = 36;
    const noise = makeNoise(rng, 2, 4);
    for (let i = 0; i < n; i++) {
      const th = i / n * TAU;
      const f = 1 + wob * noise(th);
      pts.push({ x: cx + Math.cos(th) * r * f, y: cy + Math.sin(th) * r * f * 0.85 });
    }
    return pts;
  }

  /* Devuelve lista de polígonos (local) para una cola */
  function tail(o, t, bodyPts) {
    if (t.type === 'none') return [];
    if (isNotch(o, t)) return [];          // cola negativa: se dibuja como recorte del cuerpo
    const g = tailGeom(o, t, bodyPts);
    const { S, Q, T } = g;
    const W = t.width || 50;
    if (t.type === 'dots') {
      const rng = U.mulberry32((o.seed || 1) + 99);
      // inicio justo fuera del borde
      let t0 = 0;
      for (let k = 0; k <= 60; k++) {
        const p = qAt(S, Q, T, k / 60);
        if (!U.pointInPoly(p, bodyPts)) { t0 = k / 60; break; }
      }
      const count = Math.max(2, Math.round(t.dots || 3));
      const out = [];
      for (let i = 0; i < count; i++) {
        const tt = t0 + (1 - t0) * ((i + 0.6) / count);
        const p = qAt(S, Q, T, Math.min(1, tt));
        const r = W * 0.5 * (1 - i / count * 0.7);
        out.push(circlePoly(p.x, p.y, r, rng));
      }
      return out;
    }
    const left = [], right = [];
    const taper = t.taper ?? 1;
    if (t.type === 'line') {
      // trazo único a mano: arranca dentro de la burbuja, cruza el borde y se afina
      const lw = t.lineWidth || Math.max(2, ((o.style && o.style.strokeWidth) || 4) * 1.4);
      const rng = U.mulberry32((o.seed || 1) * 13 + 5);
      const n = 36;
      for (let i = 0; i <= n; i++) {
        const tt = i / n;
        const p = qAt(S, Q, T, tt);
        const tg = qTan(S, Q, T, tt);
        const nx = -tg.y, ny = tg.x;
        const press = Math.min(1, tt * 6);           // entrada del pincel
        const hw = Math.max(0.3, lw / 2 * (0.35 + 0.65 * press) * Math.pow(1 - tt, taper * 0.8)) * (1 + (rng() - 0.5) * 0.15);
        left.push({ x: p.x + nx * hw, y: p.y + ny * hw });
        right.push({ x: p.x - nx * hw, y: p.y - ny * hw });
      }
      return [left.concat(right.reverse())];
    }
    if (t.type === 'zigzag') {
      const segs = Math.max(3, Math.round(t.zigs || 5));
      for (let i = 0; i <= segs; i++) {
        const tt = i / segs;
        const p = qAt(S, Q, T, tt);
        const tg = qTan(S, Q, T, tt);
        const nx = -tg.y, ny = tg.x;
        const hw = W / 2 * Math.pow(1 - tt, taper);
        const z = (i > 0 && i < segs) ? (i % 2 ? 1 : -1) * W * 0.55 * (1 - tt) : 0;
        left.push({ x: p.x + nx * (hw + z), y: p.y + ny * (hw + z) });
        right.push({ x: p.x - nx * (hw - z), y: p.y - ny * (hw - z) });
      }
    } else {
      const n = 28;
      for (let i = 0; i <= n; i++) {
        const tt = i / n;
        const p = qAt(S, Q, T, tt);
        const tg = qTan(S, Q, T, tt);
        const nx = -tg.y, ny = tg.x;
        const hw = Math.max(0.4, W / 2 * Math.pow(1 - tt, taper));
        left.push({ x: p.x + nx * hw, y: p.y + ny * hw });
        right.push({ x: p.x - nx * hw, y: p.y - ny * hw });
      }
    }
    return [left.concat(right.reverse())];
  }

  /* ---------- Conectores (coordenadas de mundo) ---------- */
  function connector(c, A, B) {
    const S = { x: A.x, y: A.y }, T = { x: B.x, y: B.y };
    const L = Math.hypot(T.x - S.x, T.y - S.y) || 1;
    const nx = -(T.y - S.y) / L, ny = (T.x - S.x) / L;
    const M = { x: (S.x + T.x) / 2, y: (S.y + T.y) / 2 };
    const Q = { x: M.x + nx * (c.bend || 0) * L, y: M.y + ny * (c.bend || 0) * L };
    const W = c.width || 70;
    const pinch = c.style === 'bridge' ? 0 : (c.pinch ?? 0.5);
    const left = [], right = [];
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const tt = i / n;
      const p = qAt(S, Q, T, tt);
      const tg = qTan(S, Q, T, tt);
      const px = -tg.y, py = tg.x;
      const hw = W / 2 * (1 - pinch * 0.75 * Math.sin(Math.PI * tt));
      left.push({ x: p.x + px * hw, y: p.y + py * hw });
      right.push({ x: p.x - px * hw, y: p.y - py * hw });
    }
    return { poly: left.concat(right.reverse()), S, Q, T, mid: qAt(S, Q, T, 0.5) };
  }

  return { body, rawBody, isNotch, tail, tailGeom, qAt, connector, flashLines, roundRect, circlePoly, makeNoise };
})();
