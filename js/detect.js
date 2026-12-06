/* SpeechBubbleTool — detección de burbujas ya presentes en la imagen base.
   Clic dentro de la burbuja → relleno por inundación del color interior →
   se rellenan los huecos (el texto original) → se traza el contorno. */
SB.detect = (() => {
  const U = SB.util;

  function run(img, W, H, sx, sy, tol) {
    sx = Math.floor(sx); sy = Math.floor(sy);
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) return { error: 'Haz clic dentro de la imagen.' };
    const d = img.data;
    const i0 = (sy * W + sx) * 4;
    const r0 = d[i0], g0 = d[i0 + 1], b0 = d[i0 + 2];
    const region = new Uint8Array(W * H);
    const stack = [sy * W + sx];
    region[sy * W + sx] = 1;
    let x0 = sx, x1 = sx, y0 = sy, y1 = sy, count = 0;
    let sr = 0, sg = 0, sb = 0;
    const maxCount = W * H * 0.5;
    const ok = (i) => {
      const k = i * 4;
      return Math.abs(d[k] - r0) <= tol && Math.abs(d[k + 1] - g0) <= tol && Math.abs(d[k + 2] - b0) <= tol;
    };
    while (stack.length) {
      const i = stack.pop();
      const x = i % W, y = (i / W) | 0;
      count++;
      const k = i * 4; sr += d[k]; sg += d[k + 1]; sb += d[k + 2];
      if (count > maxCount) return { error: 'La zona es demasiado grande: la burbuja parece tener un hueco en el borde o la tolerancia es muy alta.' };
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) return { error: 'La zona toca el borde de la imagen: el contorno de la burbuja no está cerrado o la tolerancia es muy alta.' };
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const n = [i - 1, i + 1, i - W, i + W];
      for (const j of n) if (!region[j] && ok(j)) { region[j] = 1; stack.push(j); }
    }
    if (count < 50) return { error: 'Zona demasiado pequeña. Haz clic en el fondo de la burbuja, no sobre una letra.' };

    // rejilla local con 1 px de margen
    const bx = x0 - 1, by = y0 - 1, bw = x1 - x0 + 3, bh = y1 - y0 + 3;
    const reg = new Uint8Array(bw * bh);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (region[y * W + x]) reg[(y - by) * bw + (x - bx)] = 1;
    // exterior: inundación desde el borde de la rejilla por celdas que no son región
    const out = new Uint8Array(bw * bh);
    const st = [];
    for (let x = 0; x < bw; x++) { st.push(x, (bh - 1) * bw + x); }
    for (let y = 0; y < bh; y++) { st.push(y * bw, y * bw + bw - 1); }
    st.forEach(i => { out[i] = 1; });
    while (st.length) {
      const i = st.pop();
      const x = i % bw, y = (i / bw) | 0;
      if (x > 0 && !out[i - 1] && !reg[i - 1]) { out[i - 1] = 1; st.push(i - 1); }
      if (x < bw - 1 && !out[i + 1] && !reg[i + 1]) { out[i + 1] = 1; st.push(i + 1); }
      if (y > 0 && !out[i - bw] && !reg[i - bw]) { out[i - bw] = 1; st.push(i - bw); }
      if (y < bh - 1 && !out[i + bw] && !reg[i + bw]) { out[i + bw] = 1; st.push(i + bw); }
    }
    const mask = new Uint8Array(bw * bh);
    for (let i = 0; i < mask.length; i++) mask[i] = out[i] ? 0 : 1;

    // centro "más interior" (máxima distancia al borde) para colocar el texto lejos de la cola
    const dist = new Float32Array(bw * bh);
    const BIG = 1e9;
    for (let i = 0; i < dist.length; i++) dist[i] = mask[i] ? BIG : 0;
    const D1 = 1, D2 = 1.414;
    for (let y = 1; y < bh - 1; y++) for (let x = 1; x < bw - 1; x++) {
      const i = y * bw + x; if (!dist[i]) continue;
      dist[i] = Math.min(dist[i], dist[i - 1] + D1, dist[i - bw] + D1, dist[i - bw - 1] + D2, dist[i - bw + 1] + D2);
    }
    let best = 0, bi = 0;
    for (let y = bh - 2; y > 0; y--) for (let x = bw - 2; x > 0; x--) {
      const i = y * bw + x; if (!dist[i]) continue;
      dist[i] = Math.min(dist[i], dist[i + 1] + D1, dist[i + bw] + D1, dist[i + bw + 1] + D2, dist[i + bw - 1] + D2);
      if (dist[i] > best) { best = dist[i]; bi = i; }
    }
    // centroide de la zona casi máxima (una elipse ancha tiene una "cresta", no un punto)
    let cxs = 0, cys = 0, cn = 0;
    for (let i = 0; i < dist.length; i++) if (dist[i] >= best * 0.85) { cxs += i % bw; cys += (i / bw) | 0; cn++; }
    const core = cn ? { x: cxs / cn + bx + 0.5, y: cys / cn + by + 0.5 } : { x: (bi % bw) + bx + 0.5, y: ((bi / bw) | 0) + by + 0.5 };

    const contour = trace(mask, bw, bh);
    if (contour.length < 8) return { error: 'No pude trazar el contorno.' };
    const simple = rdpClosed(contour, 0.8).map(p => ({ x: p.x + bx + 0.5, y: p.y + by + 0.5 }));
    return {
      poly: simple,
      fill: U.rgbToHex(sr / count, sg / count, sb / count),
      bbox: { x0, y0, x1, y1 },
      core,
    };
  }

  const DIRS = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];
  function dirIndex(dx, dy) {
    for (let k = 0; k < 8; k++) if (DIRS[k][0] === dx && DIRS[k][1] === dy) return k;
    return 0;
  }

  /* Seguimiento de contorno de Moore */
  function trace(mask, w, h) {
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
    let s = -1;
    for (let i = 0; i < mask.length; i++) if (mask[i]) { s = i; break; }
    if (s < 0) return [];
    const sx = s % w, sy = (s / w) | 0;
    let cx = sx, cy = sy, bx = sx - 1, by = sy;
    const b0x = bx, b0y = by;
    const pts = [{ x: cx, y: cy }];
    const cap = w * h * 4;
    for (let it = 0; it < cap; it++) {
      const k = dirIndex(bx - cx, by - cy);
      let found = false;
      for (let i = 1; i <= 8; i++) {
        const idx = (k + i) % 8;
        const nx = cx + DIRS[idx][0], ny = cy + DIRS[idx][1];
        if (at(nx, ny)) {
          const pidx = (k + i - 1) % 8;
          bx = cx + DIRS[pidx][0]; by = cy + DIRS[pidx][1];
          cx = nx; cy = ny;
          found = true;
          break;
        }
      }
      if (!found) break;
      if (cx === sx && cy === sy && bx === b0x && by === b0y) break;
      if (cx === sx && cy === sy && pts.length > 2 && it > w * h) break;
      pts.push({ x: cx, y: cy });
    }
    return pts;
  }

  function rdp(pts, eps) {
    if (pts.length < 3) return pts;
    const a = pts[0], b = pts[pts.length - 1];
    let md = 0, mi = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const dd = U.distToSeg(pts[i], a, b);
      if (dd > md) { md = dd; mi = i; }
    }
    if (md > eps) {
      const l = rdp(pts.slice(0, mi + 1), eps), r = rdp(pts.slice(mi), eps);
      return l.slice(0, -1).concat(r);
    }
    return [a, b];
  }

  function rdpClosed(pts, eps) {
    let far = 0, fd = 0;
    for (let i = 1; i < pts.length; i++) {
      const dd = Math.hypot(pts[i].x - pts[0].x, pts[i].y - pts[0].y);
      if (dd > fd) { fd = dd; far = i; }
    }
    const A = rdp(pts.slice(0, far + 1), eps);
    const B = rdp(pts.slice(far).concat([pts[0]]), eps);
    return A.slice(0, -1).concat(B.slice(0, -1));
  }

  return { run, trace, rdpClosed };
})();
