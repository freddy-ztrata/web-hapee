// Hapee × Costanera Norte · robot guía 3D (21-12-2026).
// El mismo robot del pitch corto (robot del home de hapee.ai con propulsores) acompaña la presentación:
// vuela de lámina en lámina según el scroll, se posa en un hueco SIN texto, presenta y orbita el
// elemento clave de cada lámina (pasa por detrás del contenido). Celular: hueco flotante en el título.
// prefers-reduced-motion: se coloca sin volar ni orbitar. Impresión / ?pdf=1 / ?bot=0: no se carga.
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0';
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export async function iniciar(base, ver) {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]rm=1/.test(location.search);
  const movil = () => matchMedia('(max-width:640px)').matches;
  const html = document.documentElement;
  globalThis.__HX_GEO = base + 'geo-3ed61566af.bin';
  globalThis.__HX_FONT = base + 'poppins-600.woff2';
  const THREE = await import(`${CDN}/+esm`);
  const [{ RoundedBoxGeometry }, { RoomEnvironment }, { load }, { crearEscena }] = await Promise.all([
    import(`${CDN}/examples/jsm/geometries/RoundedBoxGeometry.js/+esm`),
    import(`${CDN}/examples/jsm/environments/RoomEnvironment.js/+esm`),
    import(base + 'guia-robot.js?v=' + ver),
    import(base + 'guia-escena.js?v=' + ver)
  ]);
  const cv = document.createElement('canvas');
  cv.id = 'guia'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const E = await crearEscena({ THREE, RoundedBoxGeometry, RoomEnvironment, load }, cv, { dprMax: movil() ? 1.5 : 1.75 });
  E.V.reduce = RM;
  E.onDetras = d => cv.classList.toggle('detras', d);
  E.brasas(0); // sin puntos de ambiente: el deck tiene fondos propios
  html.classList.add('guia-ok');

  // ── huecos en el título (celular) ──
  for (const h of $$('.lam h2')) { if (h.closest('.lam').querySelector('.bot[data-hueco]')) continue; const s = document.createElement('span'); s.className = 'hueco'; s.setAttribute('aria-hidden', 'true'); h.prepend(s); }

  const secs = $$('main > .lam');
  const ORB = { escuchamos: '.oir', viaje: '.porticos', demo: '.llamada', whatsapp: '.tel', agentes: '.elenco', convive: '.col.hp', cobranza: '.escalera', seguridad: '.panel', respuestas: '.faq', pruebas: '.prue', marcha: '.gantt', escala: '.ocho' };
  const POSE = { explicador: 'apunta', escuchamos: 'piensa', viaje: 'presenta', demo: 'habla', canales: 'habla', whatsapp: 'apunta', agentes: 'presenta', convive: 'presenta', tickets: 'apunta', cobranza: 'apunta', seguridad: 'presenta', respuestas: 'habla', pruebas: 'celebra', marcha: 'presenta', escala: 'saluda', ahorro: 'presenta', web: 'apunta', inversion: 'presenta' };
  const OBST = 'h1,h2,h3,p,li,.k,.chip,.burb,.oir>div,.ruta,.pt,.llamada,.tel,.esc,.ag,.humano,.col,.cab,.fases>div,.esc4,.reglas>div,.seg>div,.panel,.faq>div,.estacion,.hito,.vid,.gantt,.dias,.kpi5>div,.decision,.ocho,.inv>div,.princ>div,.pasos,.firma,.nota,.lista,.bot,.expl,.expl-l,.can,.hilo,.mda,.via,.cmp,.cal,.web';
  // medio ancho en pantalla del robot (brazos abiertos al presentar) y de la órbita de íconos, en unidades de alto
  const MEDIO = .62, MEDIO_ICONOS = .8, MEDIO_ORBITA = .85, BORDE = 12;
  const anchoVista = () => document.documentElement.clientWidth;

  // ── hueco libre (escritorio y tablet): busca el robot más grande que cabe sin tocar texto ni tarjetas ──
  function rectsTexto(el) { // texto real (no el ancho máximo del bloque)
    const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].filter(x => x.width > 2 && x.height > 2);
  }
  function buscar(sec) {
    const rs = sec.getBoundingClientRect(), w = $('.w', sec).getBoundingClientRect();
    const obs = [];
    for (const el of $$(OBST, sec)) {
      if (el.closest('.hueco') || !el.offsetParent) continue;
      if (/^(H1|H2|H3|P|LI)$/.test(el.tagName) || el.classList.contains('k')) obs.push(...rectsTexto(el));
      else obs.push(el.getBoundingClientRect());
    }
    const pad = 14, top = rs.top + 70, bot = rs.bottom - 20;
    const hdr = $('h2', sec) ? $('h2', sec).getBoundingClientRect() : w;
    const xv = sec.id === 'explicador' && $('.expl', sec), xr = xv && xv.getBoundingClientRect();
    // preferencia: a la derecha del título; en el explicador, al lado del video (lo presenta sin taparlo)
    const px = xr ? xr.right + 70 : w.right, py = xr ? xr.bottom - xr.height * .12 : hdr.bottom;
    let cerca = null;
    const VW = anchoVista(), kw = sec.id === 'agentes' ? MEDIO_ICONOS : MEDIO;
    for (const h of [300, 270, 240, 215, 190, 170, 150, 132, 118]) {
      const aw = h * .66, arr = h * 1.02, abj = h * (sec.id === 'inversion' ? .5 : .14);
      let mejor = null, md = 1e9;
      const x0 = Math.max(w.left + aw / 2, BORDE + h * kw), x1 = Math.min(w.right + 60 - aw / 2, VW - BORDE - h * kw);
      for (let x = x0; x <= x1; x += 20) {
        for (let y = top + arr; y <= bot - abj; y += 20) {
          const L = x - aw / 2 - pad, R = x + aw / 2 + pad, T = y - arr - pad, B = y + abj + pad;
          let ok = true;
          for (const o of obs) { if (o.right > L && o.left < R && o.bottom > T && o.top < B) { ok = false; break; } }
          if (!ok) continue;
          const d = Math.hypot((x - px) * .6, y - py);
          if (d < md) { md = d; mejor = { x, y }; }
        }
      }
      if (mejor && !xr) return { x: mejor.x - rs.left, y: mejor.y - rs.top, h };
      if (mejor && (!cerca || md - h * .5 < cerca.p)) cerca = { x: mejor.x - rs.left, y: mejor.y - rs.top, h, p: md - h * .5 };
    }
    return cerca;
  }
  function marca(sec) { // marcador absoluto dentro de la lámina (la lámina es position:relative)
    let m = $(':scope > .guia-p', sec);
    if (!m) { m = document.createElement('i'); m.className = 'guia-p'; m.setAttribute('aria-hidden', 'true'); sec.appendChild(m); }
    return m;
  }
  function dock(sec) {
    const b = $('.bot[data-hueco]', sec);
    if (b) return { el: b, k: sec.id === 'inicio' && movil() ? .84 : .9, dy: sec.id === 'inicio' && movil() ? -44 : 0 };
    if (movil()) { const h = $('h2 .hueco', sec); return h && h.offsetWidth ? { el: h, k: 1 } : null; }
    const p = buscar(sec);
    if (!p) return null;
    const m = marca(sec);
    Object.assign(m.style, { left: (p.x - p.h * .33) + 'px', top: (p.y - p.h) + 'px', width: (p.h * .66) + 'px', height: p.h + 'px' });
    return { el: m, k: 1 };
  }
  const anc = d => { const r = d.el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom + (d.dy || 0), h: r.height * d.k, z: 0, el: d.el, k: d.k, dx: 0, dy: d.dy || 0 }; };

  // vuelo con arco acotado: la cabeza nunca sube sobre la barra superior (72 px) ni sale por arriba
  function irA(dst, o) {
    const M = E.M, cur = E.aPantalla(M.x, M.y + M.h, M.z)[1], top = dst.y - dst.h;
    const lim = Math.max(0, (Math.min(cur, top) - 72) / 100), arco = Math.min(lim, o.arco != null ? o.arco : 1.2);
    return E.ir(dst, Object.assign({}, o, { arco }));
  }
  // ── director ──
  let actual = null, token = 0, primera = true, viendo = false;
  const vivo = tk => tk === token;
  const espera = (ms, tk) => new Promise(r => setTimeout(r, RM ? Math.min(ms, 120) : ms)).then(() => { if (!vivo(tk)) throw 0; });
  const enPantalla = el => { const r = el.getBoundingClientRect(); return r.top > 40 && r.bottom < innerHeight + 80 && r.height < innerHeight * 1.1; };
  function chispasEn(el, n) { if (RM) return; const r = el.getBoundingClientRect(); E.chispas(r.left + r.width / 2, r.top + Math.min(r.height / 2, innerHeight / 2), n); }
  function apagar() { for (const u of ['iconos', 'trofeo', 'monedas', 'caos', 'plataforma']) E.util(u, false); E.M.giro = 0; }
  async function coreo(sec, tk) {
    const d = dock(sec);
    cv.classList.toggle('on', !!d);
    if (!d) { E.M.ancla = null; return; }
    const id = sec.id;
    if (primera && !RM) { primera = false; E.colocar({ x: innerWidth + 260, y: innerHeight + 420, h: anc(d).h * 1.2, z: 1.5 }); await irA(anc(d), { dur: 2, arco: 1.4, zArc: 1.6, pose: 'saluda' }); if (!vivo(tk)) return; }
    else { primera = false; await irA(anc(d), { pose: id === 'inicio' || id === 'cierre' ? 'saluda' : POSE[id] || 'presenta', zArc: .5 }); if (!vivo(tk)) return; }
    if (id === 'agentes') { const a = anc(d); if (a.x - a.h * MEDIO_ICONOS >= BORDE && a.x + a.h * MEDIO_ICONOS <= anchoVista() - BORDE) E.util('iconos', true); }
    if (id === 'explicador' && viendo) E.pose('presenta');
    if (id === 'cierre') { if (!RM) { const [x, y] = E.robotPantalla(); E.rafaga(x, y - 80, 140, 1); } E.pose('saluda', 2.6); }
    if (id === 'inicio' || id === 'cierre') { for (;;) { await espera(9000, tk); if (id === 'cierre') E.pose('saluda', 2.4); } }
    await espera(1700, tk);
    const sel = ORB[id], o = sel && $(sel, sec);
    if (o && !RM && !movil() && enPantalla(o)) { // en celular no orbita: los elementos ocupan todo el ancho
      const r = o.getBoundingClientRect(), hh = cl(anc(d).h * .62, 110, 170), cx = r.left + r.width / 2;
      // radio acotado: el robot (con los brazos) nunca sale de la pantalla en los extremos de la órbita
      const rxMax = Math.min(cx, anchoVista() - cx) - hh * (id === 'agentes' ? MEDIO_ORBITA + .35 : MEDIO_ORBITA) - BORDE, margen = Math.min(70, rxMax - r.width / 2);
      await E.orbitar({ x: r.left, y: r.top, w: r.width, h: r.height }, { el: o, vueltas: 1, dur: cl(2.4 + r.width / 900, 2.6, 3.6), rz: 2.6, alto: hh, margen });
      if (!vivo(tk)) return;
      chispasEn(o, 46);
      await irA(anc(dock(sec) || d), { pose: POSE[id] || 'presenta', zArc: .6 });
      if (!vivo(tk)) return;
    }
    E.pose(POSE[id] || 'presenta', 2.4);
    for (;;) { await espera(9000, tk); if (!viendo) E.pose(['saluda', 'apunta', POSE[id] || 'presenta'][(Math.random() * 3) | 0], 2.2); }
  }
  function activa() {
    const yv = innerHeight * .45;
    return secs.find(s => { const r = s.getBoundingClientRect(); return r.top <= yv && r.bottom > yv; }) || null;
  }
  function revisar(forzar) {
    const s = activa();
    if (!s || (s === actual && !forzar)) return;
    actual = s; const tk = ++token;
    apagar(); E.M.ancla = null;
    coreo(s, tk).catch(e => { if (e !== 0) console.warn('guía', e); });
  }
  let pend = false;
  addEventListener('scroll', () => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; revisar(); }); }, { passive: true });
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { E.medir(); revisar(true); }, 250); });

  // mirada y parallax leve con el puntero
  if (!RM) addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    E.V.px = (e.clientX / innerWidth - .5) * 2 * .4; E.V.py = (e.clientY / innerHeight - .5) * 2 * .4;
    const [rx, ry] = E.robotPantalla();
    E.M.miraObj = cl((e.clientX - rx) / innerWidth * 1.6, -.7, .7); E.M.miraYObj = cl((e.clientY - ry) / innerHeight * .8, -.35, .35);
  }, { passive: true });

  // la portada le pasa sus estados (escucha / piensa / habla / ok / saluda)
  const MAP = { escucha: 'idle', piensa: 'piensa', habla: 'habla', ok: 'celebra', saluda: 'saluda' };
  window.__guia = { E,
    video(on, fin) { // el explicador: mientras corre, el robot lo presenta quieto; al terminar celebra
      viendo = !!on;
      if (!actual || actual.id !== 'explicador' || E.M.tw) return;
      E.pose(on ? 'presenta' : fin ? 'celebra' : 'apunta', on ? 0 : 1.6);
    },
    estado(s) { if (actual && actual.id === 'inicio' && !E.M.tw) E.pose(MAP[s] || 'idle', s === 'ok' ? 1.4 : 0); }, get actual() { return actual && actual.id; } };
  await document.fonts.ready;
  revisar(true);
  return E;
}
