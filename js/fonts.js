/* SpeechBubbleTool — gestor de fuentes (Google Fonts por nombre o URL) */
SB.fontsVersion = 0;
SB.fonts = (() => {
  const LS_KEY = 'sbt.fonts.v1';
  const DEFAULTS = ['Comic Neue', 'Bangers', 'Patrick Hand', 'Permanent Marker', 'Luckiest Guy', 'Kalam', 'Rubik Mono One', 'Creepster'];
  const SYSTEM = ['Arial', 'Comic Sans MS', 'Impact', 'Georgia'];
  let list = [];
  const loaded = new Set();
  const listeners = [];

  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function notify() {
    SB.fontsVersion++;
    if (SB.text) SB.text.clearCaches();
    listeners.forEach(fn => fn());
  }

  /* "Bangers", "https://fonts.google.com/specimen/Bangers", "...css2?family=Bangers:wght@400" */
  function parseName(input) {
    let s = (input || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        const fam = u.searchParams.get('family') || u.searchParams.getAll('family')[0];
        if (fam) s = fam.split(':')[0];
        else {
          const m = u.pathname.match(/specimen\/([^/?#]+)/);
          if (m) s = decodeURIComponent(m[1]);
        }
      } catch (e) {}
    }
    return s.replace(/\+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function addLink(href) {
    return new Promise((res) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.onload = () => res(true);
      l.onerror = () => { l.remove(); res(false); };
      document.head.appendChild(l);
    });
  }

  async function loadGoogle(name) {
    if (loaded.has(name)) return true;
    const fam = encodeURIComponent(name).replace(/%20/g, '+');
    let ok = await addLink(`https://fonts.googleapis.com/css2?family=${fam}:ital,wght@0,400;0,700;1,400;1,700&display=swap`);
    if (!ok) ok = await addLink(`https://fonts.googleapis.com/css2?family=${fam}:wght@400;700&display=swap`);
    if (!ok) ok = await addLink(`https://fonts.googleapis.com/css2?family=${fam}&display=swap`);
    if (!ok) return false;
    try {
      const faces = await document.fonts.load(`40px "${name}"`);
      await document.fonts.load(`bold 40px "${name}"`).catch(() => {});
      if (!faces.length) return false;
    } catch (e) { return false; }
    loaded.add(name);
    return true;
  }

  async function init() {
    try { list = JSON.parse(localStorage.getItem(LS_KEY) || 'null') || []; } catch (e) { list = []; }
    if (!list.length) list = DEFAULTS.map(n => ({ name: n, source: 'google' }));
    const jobs = list.filter(f => f.source === 'google').map(f => loadGoogle(f.name).then(ok => { f.ok = ok; }));
    await Promise.all(jobs);
    notify();
  }

  /* Devuelve {ok, name, msg} */
  async function add(input, asLocal = false) {
    const name = parseName(input);
    if (!name) return { ok: false, msg: 'Escribe un nombre o pega una URL de Google Fonts.' };
    if (list.some(f => f.name.toLowerCase() === name.toLowerCase())) return { ok: true, name, msg: `«${name}» ya está en la lista.` };
    if (asLocal) {
      list.push({ name, source: 'local' });
      save(); notify();
      return { ok: true, name, msg: `«${name}» añadida como fuente instalada en Windows.` };
    }
    const ok = await loadGoogle(name);
    if (!ok) return { ok: false, name, msg: `No encontré «${name}» en Google Fonts (revisa mayúsculas/espacios o tu conexión).` };
    list.push({ name, source: 'google', ok: true });
    save(); notify();
    return { ok: true, name, msg: `«${name}» lista para usar.` };
  }

  function remove(name) {
    list = list.filter(f => f.name !== name);
    save(); notify();
  }

  async function ensure(name) {
    if (!name || SYSTEM.includes(name)) return;
    const f = list.find(x => x.name === name);
    if (f && f.source === 'local') return;
    if (!loaded.has(name)) {
      const ok = await loadGoogle(name);
      if (ok && !f) { list.push({ name, source: 'google', ok: true }); save(); }
      notify();
    }
  }

  function names() { return list.map(f => f.name).concat(SYSTEM); }
  function all() { return list.slice(); }
  function onChange(fn) { listeners.push(fn); }

  document.fonts && document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', () => notify());

  return { init, add, remove, ensure, names, all, onChange, parseName, SYSTEM };
})();
