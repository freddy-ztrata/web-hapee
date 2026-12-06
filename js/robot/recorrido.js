// Hapee · el robot recorre la página (PRODUCCIÓN desde el 25-11-2026, aprobado por Sebastián sobre la maqueta
// /propuesta-home-v3k9/robot/?modo=mixto). Modo mixto: camina por el piso y vuela con propulsores entre secciones.
// Se carga con <script type="module" src="/js/robot/recorrido.js?p=home|agenda&v=N"> al final del body (lo inyecta
// ~/Sites/web-dna/_build/hapee-home/robot_recorrido.py; quitarlo = vuelta atrás).
// Reglas: lienzo fijo con pointer-events:none (nunca captura clics); nunca en reposo encima de botones, formularios,
// iframes (calendario, maquetas) ni del botón de WhatsApp: si su lugar choca, se cambia de lado y, si también choca,
// se esconde; mientras se mueve, si pasa sobre algo de eso se vuelve casi transparente.
// Sin nada con prefers-reduced-motion, sin WebGL, Save-Data o equipo modesto. Si el equipo no da, baja la resolución
// y, si aun así no da, se apaga solo (el hero vuelve a su robot de siempre).
// v17 (06-12-2026, «el robot tiene algunos fallos… optimizado sobre todo desktop y móvil», medido en /agenda-tu-demo es/en/pt):
// el bucle ya no lee scrollY/innerWidth/getBoundingClientRect por cuadro (SY cacheado del evento scroll, cajas de hero/pie y
// zonas prohibidas en coordenadas de documento); saltos de ancla o scroll rápido = desvanecer y reaparecer (no vuela cruzando
// el video ni el texto); el del hero viaja con la página y se desvanece bajo la barra; el del pie sigue el borde; en agenda
// three.js se pide tras «load»; hit-tests a la mitad y sin re-validar en cada cuadro (bug de histéresis en objetivoMovil).
import { kit, renderer, robot, particulas, propulsores, luces } from './recorrido-kit.js?v=2';

const PAG = new URL(import.meta.url).searchParams.get('p') || 'home';
const GEN = PAG === 'gen';   // páginas sin paradas a medida: tramos de ~1 pantalla entre el encabezado y el pie
const LANG = (document.documentElement.lang || 'es').slice(0, 2).toLowerCase();
const T = ({
  es: { hola: '¡Hola! Soy Hapee. Te acompaño.', fin: 'Te espero en la demo.', cta: 'Agendar demo', fiesta: '¡Listo! Nos vemos en la demo.' },
  en: { hola: "Hi! I'm Hapee. I'll walk you through.", fin: 'See you at the demo.', cta: 'Book a demo', fiesta: 'Done! See you at the demo.' },
  pt: { hola: 'Oi! Sou o Hapee. Vou com você.', fin: 'Te espero na demo.', cta: 'Agendar demo', fiesta: 'Pronto! Nos vemos na demo.' }
})[LANG] || null;
const TX = T || { hola: '¡Hola! Soy Hapee. Te acompaño.', fin: 'Te espero en la demo.', cta: 'Agendar demo', fiesta: '¡Listo! Nos vemos en la demo.' };
const AGENDA = LANG === 'en' || LANG === 'pt' ? '/' + LANG + '/agenda-tu-demo' : '/agenda-tu-demo';
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
const io = x => { x = cl(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

// Paradas por página. «burb» = globo corto; «cta» = enlace del globo; «tipo»: hero (sale del robot del hero), pie.
const PARADAS = {
  home: [
    { sel: '.hero img.hero-robot', tipo: 'hero', pose: 'saluda', burb: '¡Hola! Soy Hapee. Bajemos juntos.' },
    { sel: '.video-section', pose: 'apunta', burb: 'Así trabajo, en un minuto y medio.' },
    { sel: '.stats', pose: 'celebra' },
    { sel: '#como', pose: 'piensa' },
    { sel: '#hapee-chat', pose: 'habla', burb: 'Pruébame aquí mismo.' },
    { sel: '#plataforma', pose: 'apunta' },
    { sel: '#integraciones', pose: 'apunta', burb: 'Me conecto con lo que ya usas.' },
    { sel: '#reemplaza', pose: 'piensa' },
    { sel: '#ahorro', pose: 'apunta' },
    { sel: '#planes', pose: 'apunta', burb: '¿Dudas entre planes? Lo vemos en la demo.', cta: ['Agendar demo', '/agenda-tu-demo'] },
    { sel: '.custom-widget', pose: 'saluda' },
    { sel: '.brands', pose: 'celebra' },
    { sel: '#faq', pose: 'piensa', burb: '¿Otra duda? Escríbenos.' },
    { sel: 'footer.footer', tipo: 'pie', pose: 'celebra', burb: 'Te espero en la demo.', cta: ['Agendar demo', '/agenda-tu-demo'] }
  ],
  agenda: [
    { sel: '#calendario', pose: 'apunta', burb: 'Elige aquí el día y la hora.', lado: -1 },
    { sel: '#conoce-hapee', pose: 'apunta' },
    { sel: '#casos', pose: 'celebra' },
    { sel: '#plataforma', pose: 'apunta' },
    { sel: '#hapee-chat', pose: 'habla' },
    { sel: '.stats', pose: 'celebra' },
    { sel: '.brands', pose: 'saluda' },
    { sel: '#faq', pose: 'piensa' },
    { sel: '.hn-fin', pose: 'apunta', burb: '¿Listo? Tu hora te espera arriba.', cta: ['Elegir mi hora', '#calendario'] },
    { sel: 'footer.footer', tipo: 'pie', pose: 'saluda' }
  ]
}[PAG] || [];
let cacheObs = null;
// lo que el robot nunca tapa en reposo
const PROHIBIDO = '.btn, a[href*="agenda"], iframe, form, input, textarea, select, button, video, #hapee-wa-fab, .hapee-wa, [data-hapee-calendar]';

const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const conn = navigator.connection || {};
const MODESTO = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '') || (navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2;
function webglOk() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }

function estilo() {
  const s = document.createElement('style'); s.id = 'hx-robo-css';
  s.textContent = `
#hx-robo{position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:60;opacity:0;transition:opacity .5s ease}
html.hx-on #hx-robo{opacity:1}
#hx-robo.doc{position:absolute;will-change:transform}
.hx-burb.doc{position:absolute}
html.hx-on .hero img.hero-robot,html.hx-on .hero .hr-live{opacity:0!important;transition:opacity .35s ease .15s}
.hx-burb{position:fixed;left:0;top:0;z-index:61;width:max-content;max-width:230px;padding:11px 15px;border-radius:16px 16px 16px 4px;background:#fff;color:#1a1a1a;
 font:700 14px/1.3 'Plus Jakarta Sans',system-ui,sans-serif;box-shadow:0 12px 34px rgba(8,8,8,.18);pointer-events:none;opacity:0;
 transform:translate3d(var(--bx,0px),var(--by,0px),0) translate(-50%,-100%);transition:opacity .25s ease;will-change:transform}
.hx-burb.der{border-radius:16px 16px 4px 16px}
.hx-burb.on{opacity:1;transform:translate3d(var(--bx,0px),var(--by,0px),0) translate(-50%,-100%)}
.hx-burb.on.cta{pointer-events:auto}
.hx-burb a{display:inline-block;margin-top:8px;padding:8px 14px;border-radius:999px;color:#fff;text-decoration:none;font-weight:800;font-size:13px;
 background:linear-gradient(135deg,#FA5000,#CD2349);min-height:36px;line-height:20px}
html.dark .hx-burb{background:#1a1a1a;color:#F5F3F0}
@media(max-width:600px){.hx-burb{max-width:180px;font-size:13px;padding:9px 12px}}`;
  document.head.appendChild(s);
}

async function arrancar() {
  const mk = n => { try { performance.mark('hx-' + n); } catch (e) {} };
  mk('arranca'); estilo();
  const cv = document.createElement('canvas'); cv.id = 'hx-robo'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  const burb = document.createElement('div'); burb.className = 'hx-burb'; burb.setAttribute('aria-live', 'polite'); document.body.appendChild(burb);
  burb.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    const h = a.getAttribute('href');
    if (h && h[0] === '#') { e.preventDefault(); const t = document.querySelector(h); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    try { window.gtag && gtag('event', 'robot_globo_cta', { pagina: PAG, destino: h }); } catch (er) {}
  });

  const K = await kit(), { THREE } = K; mk('kit');
  const TACTIL = matchMedia('(pointer:coarse)').matches;
  const esMovil = () => innerWidth < 760 || (TACTIL && innerHeight < 520);
  const V = { w: innerWidth, h: innerHeight, ch: 0, k: 1, movil: esMovil(), pr: 1, nav: 0 };
  // v17: posición del scroll cacheada desde el evento «scroll». Leer scrollY/innerWidth (o getBoundingClientRect) dentro del
  // bucle de rAF obliga al navegador a recalcular estilos y layout en ese momento: en las páginas con animaciones CSS/GSAP
  // (en/pt agenda, home) costaba ~75 ms/s de CPU con el robot QUIETO (perfil con CPU 4x: el 90 % del bucle era esa lectura).
  let SY = scrollY;
  addEventListener('scroll', () => { SY = scrollY; }, { passive: true });
  const R = renderer(K, cv); mk('renderer');
  const S = new THREE.Scene(); luces(K, S);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 60); cam.position.set(0, 0, 10);
  const bot = await robot(K); S.add(bot.g); mk('robot');
  const part = particulas(K, V.movil || TACTIL ? 260 : 600); S.add(part.pts);
  const jet = propulsores(K, bot, part);
  let sombra = null;
  if (!V.movil && !TACTIL) {
    sombra = new THREE.Mesh(new THREE.CircleGeometry(.5, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .22, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2 + .35; S.add(sombra);
  }
  // compila los shaders sin bloquear (KHR_parallel_shader_compile) antes del primer cuadro.
  // v16: DESPUÉS de sumar propulsores, partículas y sombra. Antes se compilaba sin la luz de los propulsores (PointLight):
  // esa luz cambia el programa de TODOS los materiales del robot, así que el «calentamiento» los recompilaba de forma
  // síncrona (tarea larga justo antes de aparecer).
  try { if (R.compileAsync) await R.compileAsync(S, cam); } catch (e) {}
  mk('compila');
  let calidad = 1;
  // caja del lienzo en modo documento (ver medir): ~2,4 × 1,9 veces el alto del robot, pies al 74 %, medidas en pasos de
  // 16 px (cambiar el tamaño del lienzo cuesta: solo al cambiar de escalón), nunca fuera del ancho ni del alto del documento
  // (si sobresaliera, la página ganaría scroll horizontal o crecería). La cámara recorta la misma vista que tendría a
  // pantalla completa (setViewOffset): el robot se ve idéntico.
  const B = { w: -1, h: -1, x: null, y: null };
  function caja() {
    const hb = Math.max(E.h || 0, 40), cw = V.cw || V.w;
    const bw = Math.min(cw, Math.ceil(hb * 2.4 / 16) * 16), bh = Math.ceil(hb * 1.9 / 16) * 16;
    const sx = cl(Math.round(E.x - bw / 2), 0, Math.max(0, cw - bw));
    let dy = Math.round(E.y + SY - V.org.y - bh * .74);
    if (V.doch) dy = Math.min(dy, V.doch - V.org.y - bh);
    dy = Math.max(0, dy);
    if (bw !== B.w || bh !== B.h) { B.w = bw; B.h = bh; R.setSize(bw, bh, false); cv.style.width = bw + 'px'; cv.style.height = bh + 'px'; }
    const dx = Math.round(sx - V.org.x);
    if (dx !== B.x || dy !== B.y) { B.x = dx; B.y = dy; cv.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)'; }
    cam.setViewOffset(V.w, V.ch, sx, dy + V.org.y - SY, bw, bh);
  }
  // v16: el lienzo (V.ch) puede ser más alto que la ventana (V.h). En el celular la barra de direcciones cambia el alto
  // de la ventana al hacer scroll (iOS/Android disparan «resize»): antes eso re-dimensionaba el lienzo (buffer nuevo,
  // un cuadro en blanco) y re-medía TODOS los huecos (~100-160 ms con CPU 4x) justo al empezar a hacer scroll. Ahora
  // un cambio solo de alto que cabe en el lienzo actualiza V.h y nada más (los huecos están en coordenadas de documento).
  function medir(forzar) {
    const w = innerWidth, h = innerHeight; SY = scrollY;
    const soloAlto = !forzar && V.ch && w === V.w && h <= V.ch && h > V.ch * .6;
    const cambioAncho = V.ch && w !== V.w;
    V.w = w; V.h = h;
    const nv = document.querySelector('.nav'); V.nav = nv ? Math.max(0, nv.getBoundingClientRect().bottom) : 0;
    if (soloAlto) return;
    V.movil = esMovil(); V.huecos = V.movil || GEN || V.w < 1400;  // huecos libres: celular, tabletas/pantallas angostas (márgenes chicos) y páginas genéricas
    // en táctiles, alto del lienzo = el mayor alto que puede tomar la ventana (barra escondida): un solo buffer para siempre
    V.ch = TACTIL ? Math.round(Math.max(h, Math.min((screen && screen.height) || h, h * 1.35))) : h;
    // v16: con huecos libres (celular, páginas genéricas, < 1400 px) el robot siempre está anclado a un lugar del DOCUMENTO.
    // Antes se dibujaba en un lienzo FIJO a pantalla completa y se re-posicionaba en cada cuadro leyendo scrollY: el scroll
    // del celular corre en otro hilo, así que el robot iba un cuadro atrás del texto (temblaba al hacer scroll) y, mientras
    // la página tenía una tarea larga (cargando), se quedaba quieto en la pantalla y el texto le pasaba por encima.
    // Ahora el lienzo es una caja chica alrededor del robot, con position:absolute en el documento: el navegador lo
    // desplaza junto con la página (sin JS, aunque el hilo principal esté ocupado) y pinta ~10 veces menos píxeles.
    V.doc = V.huecos;
    V.pr = Math.min(V.doc ? 1.5 : V.movil || TACTIL ? 1.25 : 1.5, devicePixelRatio || 1) * calidad;
    R.setPixelRatio(V.pr);
    cv.classList.toggle('doc', V.doc); burb.classList.toggle('doc', V.doc);
    cam.aspect = V.w / V.ch;
    if (V.doc) {
      B.w = B.h = -1; B.x = B.y = null; cv.style.transform = 'translate3d(0px,0px,0)';
      const r = cv.getBoundingClientRect(); V.org = { x: r.left, y: r.top + scrollY }; V.cw = document.documentElement.clientWidth || V.w;
      caja();
    } else { cam.clearViewOffset(); cv.style.transform = ''; R.setSize(V.w, V.ch, false); cv.style.width = V.w + 'px'; cv.style.height = V.ch + 'px'; }
    cam.updateProjectionMatrix();
    V.k = 2 * 10 * Math.tan(15 * Math.PI / 180) / V.ch;
    part.mat.uniforms.esc.value = V.ch * V.pr * .5;
    medirParadas();
    // giro del teléfono / cambio de ancho: todo se re-ubica; en vez de verlo cruzar la pantalla, desaparece y reaparece en su sitio nuevo
    if (cambioAncho) { E.op = 0; cv.style.opacity = '0'; primero = true; E.spotK = null; E.bp = null; burb.classList.remove('on'); }
  }

  // ── paradas ──
  let P = [];
  function paradasGen() {
    const L = [], sy = scrollY;
    const hero = document.querySelector('.hero img.hero-robot');
    if (hero) L.push({ sel: '.hero img.hero-robot', el: hero, tipo: 'hero', pose: 'saluda', burb: TX.hola });
    const pie = document.querySelector('footer.footer') || document.querySelector('body > footer') || document.querySelector('footer');
    const cab = document.querySelector('.nav, header');
    const ini = hero ? ((hero.closest('section') || hero).getBoundingClientRect().bottom + sy) : ((cab ? cab.getBoundingClientRect().bottom : 0) + sy);
    const fin = pie ? pie.getBoundingClientRect().top + sy : document.documentElement.scrollHeight;
    const paso = Math.max(V.h * .9, 520), poses = ['apunta', 'piensa', 'celebra', 'apunta', 'saluda', 'piensa'];
    let n = 0;
    for (let y = ini; y < fin - 160; y += paso, n++) L.push({ k: 'r' + n, reg: [y, Math.min(fin, y + paso)], el: document.body, pose: poses[n % poses.length], burb: !hero && n === 0 ? TX.hola : null });
    const enAgenda = /agenda-tu-demo/.test(location.pathname);
    if (pie) L.push({ k: 'pie', sel: 'footer', el: pie, tipo: 'pie', pose: 'celebra', burb: TX.fin, cta: enAgenda ? null : [TX.cta, AGENDA] });
    return L;
  }
  function medirParadas() {
    const out = []; let lado = 1; cacheObs = null; SY = scrollY;
    if (V.doc) { const d0 = cv.style.display; cv.style.display = 'none'; V.doch = document.documentElement.scrollHeight; cv.style.display = d0; }
    const lista = GEN ? paradasGen() : PARADAS;
    const contGen = GEN ? (document.querySelector('main .ctn, main .container, article, .post, main, .ctn, .container') || document.body) : null;
    V.margenGen = contGen ? Math.max(0, contGen.getBoundingClientRect().left) : 0;
    lista.forEach((d, idx) => {
      const el = d.el || document.querySelector(d.sel); if (!el) return;
      let top, alto;
      if (d.reg) { top = d.reg[0]; alto = d.reg[1] - d.reg[0]; }
      else { const r = el.getBoundingClientRect(); if (!r.height) return; top = r.top + scrollY; alto = r.height; d.__r = r; }
      const ancla = d.tipo === 'hero' ? top + alto * .5 : d.tipo === 'pie' ? top : top + Math.min(alto * .38, V.h * .42);
      if (!d.tipo) lado = d.lado || -lado;
      const cont = contGen || el.querySelector('.ctn,.container,.wrap,.inner,[class*="container"]') || el;
      const q = { ...d, el, ancla: idx === 0 && !d.tipo ? 0 : ancla, lado, margen: Math.max(0, cont.getBoundingClientRect().left) };
      // v17: caja del hero y del pie en coordenadas de documento (el bucle ya no lee getBoundingClientRect en cada cuadro).
      // Al hero se le descuenta su animación CSS de flotar (translateY): la caja queda en su lugar de reposo.
      if (d.tipo && d.__r) { let ty = 0; if (d.tipo === 'hero') { try { const m = getComputedStyle(el).transform; if (m && m !== 'none') ty = +m.replace(/^matrix\(|\)$/g, '').split(',')[5] || 0; } catch (e) {} }
        q.rc = { l: d.__r.left, w: d.__r.width, t: top - ty, h: alto }; }
      delete d.__r; delete q.__r;
      if (V.huecos && d.tipo !== 'hero') {
        const vj = P.find(x => (d.k ? x.k === d.k : x.el === el));
        q.spots = lugaresLibres(el, out.length, vj && vj.spots, d.reg); q.vista = d.reg ? true : !!(vj && vj.vista);
      }
      out.push(q);
    });
    out.sort((a, b) => a.ancla - b.ancla);
    out.forEach((q, i) => (q.spots || []).forEach(sp => (sp.i = i)));
    SP = V.huecos ? out.flatMap(q => q.spots || []) : [];
    out.forEach((q, i) => (q.spots || []).forEach(sp => { sp.i = i; sp.malo = MALOS.has(sp.k); }));
    out.forEach(q => { if (!q.__io && !q.reg) { q.__io = 1; ioS.observe(q.el); } });
    const maxF = document.documentElement.scrollHeight - V.h * .5 - 2;
    for (let i = out.length - 1; i >= 0; i--) { const tope = i === out.length - 1 ? maxF : out[i + 1].ancla - 40; if (out[i].ancla > tope) out[i].ancla = tope; }
    P = out;
  }

  const ALTO = () => V.movil ? Math.min(88, V.ch * .11, V.w * .22) : V.huecos ? Math.min(170, V.ch * .2) : Math.min(240, V.ch * .26);  // con el alto del lienzo: la barra del navegador no cambia su tamaño

  // ── celular: lugar libre por sección ──
  // Obstáculos = líneas de texto reales (Range.getClientRects), imágenes y todo lo PROHIBIDO, en coordenadas de documento.
  // El robot se para en un hueco donde no toca nada, completo (sin recortes) y del lado izquierdo si se puede (a la
  // derecha está el botón de WhatsApp); el lugar viaja con la página, así que el texto no le pasa por debajo.
  function obstaculos(raiz) {
    const sy = scrollY, out = [];
    const tw = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, { acceptNode: n => /\S/.test(n.nodeValue) ? 1 : 2 });
    const rg = document.createRange();
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const pe = n.parentElement; if (!pe || pe.closest('script,style,noscript')) continue;
      rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) if (r.width > 1 && r.height > 1) out.push([r.left - 6, r.top + sy - 6, r.right + 6, r.bottom + sy + 6]);
    }
    // obstáculos = texto, enlaces y botones, campos, iframes y videos (puede pararse sobre fondos e imágenes decorativas)
    raiz.querySelectorAll(PROHIBIDO + ', a, label, [role=button], [role=tab], select').forEach(e => {
      const r = e.getBoundingClientRect(); if (r.width > 4 && r.height > 4) out.push([r.left - 8, r.top + sy - 8, r.right + 8, r.bottom + sy + 8]);
    });
    // logos, insignias e íconos (imágenes chicas): también obstáculos; las imágenes grandes de fondo no
    raiz.querySelectorAll('img, svg, picture, video').forEach(e => {
      const r = e.getBoundingClientRect(); if (r.width > 4 && r.height > 4 && r.width < V.w * .6) out.push([r.left - 6, r.top + sy - 6, r.right + 6, r.bottom + sy + 6]);
    });
    // ventanas con contenido que cambia solo (chat de ejemplo, listas que se desplazan): cuentan enteras como obstáculo
    raiz.querySelectorAll('div,ul,ol,section').forEach(e => {
      if (e.clientHeight < 80) return;
      const cs = getComputedStyle(e);
      if (!/(auto|scroll)/.test(cs.overflowY) && !/(auto|scroll)/.test(cs.overflowX)) return;
      const r = e.getBoundingClientRect(); out.push([r.left - 8, r.top + sy - 8, r.right + 8, r.bottom + sy + 8]);
    });
    return out;
  }
  // todos los huecos de la sección donde el robot cabe completo sin tocar nada, separados ~media pantalla
  function lugaresLibres(el, iStop, viejos, reg) {
    let top, bot, obs;
    if (reg) { top = reg[0]; bot = reg[1]; cacheObs = cacheObs || obstaculos(document.body); obs = cacheObs.filter(o => o[3] > top - 200 && o[1] < bot + 200); }
    else { const r = el.getBoundingClientRect(); top = r.top + scrollY; bot = r.bottom + scrollY; obs = obstaculos(el); }
    const h = ALTO(), mw = h * .36;
    // 30 px libres sobre la cabeza: el aterrizaje baja desde ahí
    const libre = (x, y) => { const a = x - mw, b = x + mw, c = y - h - 30, d = y; for (const o of obs) if (o[2] > a && o[0] < b && o[3] > c && o[1] < d) return false; return true; };
    const out = [];
    // v16: un hueco ya conocido que sigue libre se conserva TAL CUAL (misma x, y y clave). Antes cada re-medición (1 s después
    // de entrar la sección, ResizeObserver) volvía a barrer desde arriba y la clave vieja quedaba en una «y» 40-100 px distinta:
    // el robot, parado y a la vista, saltaba dentro de la página (medido en en/ y pt/ 390 tras cada scroll).
    for (const v of viejos || []) {
      if (v.malo || MALOS.has(v.k) || v.y < top + h + 14 || v.y > bot - 6 || !libre(v.x, v.y)) continue;
      if (out.some(o => Math.abs(o.y - v.y) < V.h * .42)) continue;
      out.push({ k: v.k, x: v.x, y: v.y, lado: v.lado, i: iStop, malo: false, obs: obs.filter(o => o[3] > v.y - h - 160 && o[1] < v.y + 160) });
    }
    for (let y = top + h + 14; y <= bot - 6; y += 10) {
      if (out.some(o => Math.abs(o.y - y) < V.h * .42)) continue;
      let lado = 0, xx = 0;
      const mg = V.margenGen || 0, opciones = [];
      if (!V.movil && mg > mw * 2 + 16) opciones.push([-1, mg / 2], [1, V.w - mg / 2]);
      opciones.push([-1, mw + 6], [1, V.w - mw - 6]);  // izquierda primero: a la derecha está WhatsApp
      for (const [l, x] of opciones) { if (l > 0 && !V.movil && x > V.w - 110 - mw) continue; if (libre(x, y)) { lado = l; xx = x; break; } }
      if (!lado) continue;
      // conserva la clave del hueco equivalente de la medición anterior (si no, cada re-medición «movería» el destino)
      // el más cercano dentro de 220 px (si algo arriba creció, todo lo de abajo se corre: sigue siendo el mismo hueco)
      let eq = null;
      for (const v of viejos || []) if (v.lado === lado && Math.abs(v.y - y) < 220 && !out.some(o => o.k === v.k) && (!eq || Math.abs(v.y - y) < Math.abs(eq.y - y))) eq = v;
      const k = eq ? eq.k : iStop + ':' + Math.round(y) + ':' + lado;
      out.push({ k, x: xx, y, lado, i: iStop, malo: MALOS.has(k), obs: obs.filter(o => o[3] > y - h - 160 && o[1] < y + 160) });
    }
    out.sort((p, q) => p.y - q.y); out.forEach((o, j) => (o.primero = j === 0));
    return out;
  }
  const PISO = () => V.h - (V.movil ? 82 : 26);   // en celular, por encima del botón flotante de WhatsApp
  // botones flotantes fijos visibles (WhatsApp, selector de idioma, píldora «Reservar mi demo»); se re-miden cada ~100 ms
  const FLOT = '#hapee-wa-fab, .hl-sw, .demo-floating-pill, .demo-sticky-cta';
  let flotT = -1, flotL = [];
  const flotantes = () => {
    const t = performance.now(); if (t - flotT < 300) return flotL; flotT = t;  // v17: 300 ms (lee estilos: forzaba recálculo)
    flotL = [];
    for (const f of document.querySelectorAll(FLOT)) { const r = f.getBoundingClientRect(); if (!r.width || !r.height) continue; const c = getComputedStyle(f); if (c.position === 'fixed' && c.visibility !== 'hidden' && +c.opacity > .1) flotL.push({ f, r }); }
    return flotL;
  };
  // caja en pantalla de una parada con caja cacheada (hero, pie); sin caché, la lee (solo antes de la primera medición)
  function rect(p) {
    const c = p.rc; if (!c) return p.el.getBoundingClientRect();
    const top = c.t - SY; return { left: c.l, width: c.w, height: c.h, top, bottom: top + c.h };
  }
  function reposo(p) {
    if (p.tipo === 'pie') {
      const r = rect(p), h = ALTO();
      // de pie sobre el borde superior del pie de página; si ese borde ya salió por arriba, en el piso
      if (V.movil) return p.spot ? { x: p.spot.x, y: p.spot.y - SY, h, cara: p.spot.lado < 0 ? .5 : -.5, fijo: 1 } : { x: E.x, y: E.y, h, cara: 0, oculto: 1, fijo: 1 };
      // de pie sobre el borde superior del pie; si ese borde ya salió por arriba, se esconde (abajo solo hay enlaces del pie)
      // v17: «sigue» = parado sobre el borde del pie, viaja pegado a él (antes lo seguía con retraso y al hacer scroll los pies
      // se le hundían en los enlaces del pie: medido en 1440, «Cursos / Soporte / Instagram» bajo el robot)
      // al esconderse (el borde ya va muy arriba) sigue pegado al borde mientras se desvanece: antes caía hacia el piso
      // cruzando los enlaces del pie («Soporte», «Instagram») durante el desvanecido
      const sobre = r.top > h + 90, yp = Math.min(r.top + 2, PISO());
      return { x: V.w * .8, y: yp, h, cara: -.35, oculto: sobre ? 0 : 1, sigue: yp < PISO() };
    }
    if (p.tipo === 'hero') {
      const r = rect(p), x = r.left + r.width / 2;
      let y = r.bottom - r.height * .015, h = Math.max(60, r.height * .9);  // un poco más chico que la imagen: no roza las etiquetas del anillo
      // un botón flotante fijo (p. ej. «Reservar mi demo» abajo a la derecha) que cae sobre el robot: el robot se achica por encima
      for (const f of flotantes()) { const b = f.r; if (b.right > x - h * .32 && b.left < x + h * .32 && b.top < y && b.bottom > y - h) { const y2 = b.top - 8; h = Math.max(60, h - (y - y2)); y = y2; } }
      return { x, y, h, cara: 0 };
    }
    if (V.movil) {
      if (!p.spot) return { x: E.x || V.w / 2, y: E.y || V.h * .8, h: ALTO(), cara: 0, oculto: 1, fijo: 1 };
      return { x: p.spot.x, y: p.spot.y - SY, h: ALTO(), cara: p.spot.lado < 0 ? .6 : -.6, fijo: 1 };
    }
    const h = ALTO(), wR = h * .62;
    let x;
    if (p.margen > wR + 24) x = p.lado < 0 ? p.margen / 2 : V.w - p.margen / 2;
    else if (V.movil) x = p.lado < 0 ? wR * .2 : V.w - wR * .2;   // en celular se asoma desde el borde: tapa lo mínimo
    else x = p.lado < 0 ? wR * .62 + 6 : V.w - wR * .62 - 6;
    if (x > V.w / 2 && !V.movil) x = Math.min(x, V.w - 96 - wR * .5);
    return { x, y: PISO(), h, cara: p.lado < 0 ? (V.movil ? .9 : .55) : (V.movil ? -.9 : -.55) };
  }

  // ── zonas prohibidas visibles (IntersectionObserver mantiene la lista; los rectángulos se leen a demanda) ──
  const visibles = new Set();
  let zT = -1e9, zR = [];
  const ioZ = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? visibles.add(e.target) : visibles.delete(e.target)); zT = -1e9; }, { rootMargin: '80px' });
  const vigilar = () => document.querySelectorAll(PROHIBIDO + ', footer a, footer img, footer p').forEach(el => { if (!el.__hx && !cv.contains(el) && !burb.contains(el)) { el.__hx = 1; ioZ.observe(el); } });
  vigilar(); setTimeout(vigilar, 3000); setTimeout(vigilar, 9000);
  // v17: cajas de las zonas prohibidas visibles en coordenadas de documento, re-leídas a lo sumo cada 400 ms (antes,
  // getBoundingClientRect de cada una cada 3-4 cuadros: un recálculo de estilos forzado por cuadro en escritorio)
  function zonas() {
    const n = performance.now(); if (n - zT < 400) return zR; zT = n; zR = [];
    for (const el of visibles) { const r = el.getBoundingClientRect(); if (r.width && r.height) zR.push([r.left, r.top + SY, r.right, r.bottom + SY, el]); }
    return zR;
  }
  function choca(x, y, h) {
    const x0 = x - h * .3, x1 = x + h * .3, y0 = y - h * .98 + SY, y1 = y + SY;
    for (const z of zonas()) if (z[2] > x0 && z[0] < x1 && z[3] > y0 && z[1] < y1) return true;
    return false;
  }
  // decide dónde reposa: su lado, el lado opuesto o escondido
  function ubicar(X, p) {
    if (p.tipo === 'hero' || X.fijo) return X;
    if (!choca(X.x, X.y, X.h)) return X;
    const Y = { ...X, x: V.w - X.x, cara: -X.cara };
    if (!choca(Y.x, Y.y, Y.h)) return Y;
    return { ...X, oculto: 1 };
  }

  const E = { rapidoHasta: 0, x: 0, y: 0, h: 100, yaw: 0, fuerza: 0, tBot: 0, enVuelo: false, burbI: -1, mouseX: .5, mouseY: .5, posePara: -1, vx: 0, vy: 0, bank: 0, op: 1, fiesta: 0 };
  addEventListener('pointermove', e => { E.mouseX = e.clientX / V.w; E.mouseY = e.clientY / V.h; }, { passive: true });

  let SP = [];
  const MALOS = new Set();   // huecos que resultaron ocupados (contenido animado): no se vuelven a usar
  const ioS = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting || !V.huecos) return;
    const q = P.find(x => x.el === e.target && !x.reg); if (!q || q.tipo === 'hero') return;
    clearTimeout(q.__t); q.__t = setTimeout(() => {
      const i = P.indexOf(q); if (i < 0) return;
      q.spots = lugaresLibres(q.el, i, q.spots); q.vista = true;  // medida ya con la sección en pantalla (animaciones de entrada terminadas)
      SP = P.flatMap(x => x.spots || []);

    }, 1000);
  }), { rootMargin: '-12% 0px' });
  function objetivoMovil() {
    // hero: mientras el robot del hero esté a la vista, ahí
    const h0 = P[0] && P[0].tipo === 'hero' ? P[0] : null;
    if (h0) { const r = rect(h0); if (r.bottom - r.height * .45 > V.nav) return { p: h0, X: reposo(h0), key: 'hero' }; }
    const h = ALTO(), lo = V.nav + h + 24, hi = V.h - 26, ideal = V.h * .7;  // v17: lo (elegir) más exigente que «cur» (conservar)
    const ys = sp => sp.y - SY;
    // identidad estable por clave: re-medir (animaciones, ResizeObserver) no debe reiniciar el viaje
    const prev = E.spotK ? SP.find(c => c.k === E.spotK) : null;
    const cur = prev && !prev.malo && ys(prev) >= V.nav + h + 6 && ys(prev) <= V.h - 10 ? prev : null;  // cambia de hueco ANTES de llegar a la barra
    let sp = cur;
    if (!sp) { let best = 1e9; for (const c of SP) { if (c.malo || !(P[c.i] && P[c.i].vista)) continue; const y = ys(c); if (y < lo || y > hi - (document.querySelector('.hl-sw') || c.lado > 0 ? 90 : 0)) continue; const d = Math.abs(y - ideal); if (d < best) { if (!(c.okT > t - 1.5) && tocaAlgo(c.x, y, h)) { c.malo = true; MALOS.add(c.k); continue; } best = d; sp = c; } } }  // antes de saltar, comprueba en vivo que el hueco siga libre
    // sin hueco a la vista: se esconde, pero sigue pegado a su último hueco (no se queda fijo con el texto pasándole por debajo)
    if (!sp) return { p: E.pq || P[0], X: { x: prev ? prev.x : E.x, y: prev ? ys(prev) : E.y, h, cara: 0, oculto: 1, fijo: 1 }, key: 'nada' };
    if (sp !== cur) sp.okT = t;  // v17: validado recién: no se re-valida en cada cuadro (antes 70 hit-tests por cuadro en una franja de 12 px: tirones de 16-35 ms con CPU 4x)
    E.spot = sp; E.spotK = sp.k; const p = P[sp.i]; E.pq = p;
    return { p, X: { x: sp.x, y: ys(sp), h, cara: sp.lado < 0 ? .6 : -.6, fijo: 1 }, key: sp.k, spot: sp };
  }
  let cacheU = { t: -1 };
  function objetivo(fr) {
    if (!P.length) return null;
    const foco = SY + V.h * .5;
    let i = 0; while (i < P.length - 1 && P[i + 1].ancla <= foco) i++;
    const a = P[i], b = P[Math.min(i + 1, P.length - 1)];
    const u = a === b ? 0 : cl((foco - a.ancla) / (b.ancla - a.ancla), 0, 1);
    let A = reposo(a), B = reposo(b);
    // la detección de choques cuesta: cada 4 cuadros o si cambió de tramo
    if (fr % 4 === 0 || cacheU.i !== i) cacheU = { i, A: ubicar(A, a), B: ubicar(B, b) };
    A = { ...A, x: cacheU.A.x, cara: cacheU.A.cara, oculto: cacheU.A.oculto };
    B = { ...B, x: cacheU.B.x, cara: cacheU.B.cara, oculto: cacheU.B.oculto };
    return { a, b, A, B, u, v: ss((u - .42) / .48) };
  }
  addEventListener('resize', () => medir());
  let tMed = 0;
  let ultMedida = 0;
  new ResizeObserver(() => {
    if (tMed) return;
    tMed = setTimeout(() => { tMed = 0; ultMedida = performance.now(); medirParadas(); }, Math.max(0, 500 - (performance.now() - ultMedida)));
  }).observe(document.body);
  addEventListener('load', () => setTimeout(medirParadas, 300), { once: true });

  function mundo(px, py) { return [(px - V.w / 2) * V.k, (V.ch / 2 - py) * V.k]; }

  function globo(p, enReposo, visible, spot) {
    const idx = P.indexOf(p);
    const txt = E.fiesta > 0 ? TX.fiesta : p.burb;
    const mostrar = visible && (E.fiesta > 0 || (enReposo && p.burb && p.tipo !== 'hero')  /* el hero no lleva globo: taparía el anillo de canales */);
    const clave = E.fiesta > 0 ? 'fiesta' : idx;
    if (mostrar && E.burbI !== clave) {
      burb.innerHTML = txt + (p.cta && !E.fiesta ? `<br><a href="${p.cta[1]}">${p.cta[0]}</a>` : '');
      burb.classList.toggle('cta', !!p.cta && !E.fiesta); E.burbI = clave; E.bp = null; E.gw = E.gh = 0;
    }
    if (V.huecos && !E.fiesta && p.tipo !== 'hero') {
      if (!mostrar || !spot || !spot.primero) { burb.classList.remove('on'); return; }
      // celular: el lugar del globo se decide una vez por parada contra los mismos obstáculos (no tapa texto ni botones)
      if (!E.bp || E.bp.k !== spot.k) E.bp = { k: spot.k, pos: lugarGlobo(spot) };
      const g = E.bp.pos;
      if (!g || E.op < .6) { burb.classList.remove('on'); return; }
      burb.classList.toggle('der', g.der);
      if (!E.gh) E.gh = burb.offsetHeight;  // v17: medido una vez por texto (leerlo en cada cuadro forzaba un layout por cuadro)
      const gb = g.bot - SY, gh = E.gh || 40;
      if (gb - gh < V.nav + 6 || gb > V.h - 8) { burb.classList.remove('on'); return; }  // nunca bajo la barra ni cortado abajo
      // con transform: moverlo no es un salto de diseño (CLS). En modo documento, coordenadas de documento: viaja con la página sin JS
      if (V.doc) { burb.style.setProperty('--bx', (g.cx - V.org.x) + 'px'); burb.style.setProperty('--by', (g.bot - V.org.y) + 'px'); }
      else { burb.style.setProperty('--bx', g.cx + 'px'); burb.style.setProperty('--by', gb + 'px'); }
      if (fr % 16 === 4 && (E.cambio || fr % 96 === 4) && burb.classList.contains('on')) {
        const r = burb.getBoundingClientRect(); let mal = false; burb.style.pointerEvents = 'none';
        for (const fx of [.03, .25, .5, .75, .97]) for (const fy of [.1, .5, .9]) { if (tocaAlgo(r.left + r.width * fx, r.top + r.height * fy + 1, 2)) { mal = true; break; } }
        burb.style.pointerEvents = '';
        if (mal) { E.bp.pos = null; burb.classList.remove('on'); return; }
      }
      burb.classList.add('on');
      return;
    }
    burb.classList.toggle('on', !!mostrar);
    if (mostrar) {
      const der = E.x > V.w * .55; burb.classList.toggle('der', der);
      if (!E.gw) { E.gw = burb.offsetWidth; E.gh = burb.offsetHeight; }
      const bw = E.gw || 200, bh = E.gh || 40;
      let bx = cl(E.x + (der ? -E.h * .2 : E.h * .2), bw / 2 + 8, V.w - bw / 2 - 8);
      let by = Math.max(64 + bh, E.y - E.h * 1.02);
      // el globo tampoco puede tapar algo prohibido: si choca, no se muestra
      // (v17: solo cuando cambió el scroll o cada 10 cuadros; antes, getBoundingClientRect de cada zona en cada cuadro)
      if (E.cambio || fr % 10 === 0 || E.gTapa == null) {
        const r0 = { l: bx - bw / 2, r: bx + bw / 2, t: by - bh + SY, b: by + SY }; E.gTapa = false;
        for (const z of zonas()) { if (burb.contains(z[4])) continue; if (z[2] > r0.l && z[0] < r0.r && z[3] > r0.t && z[1] < r0.b) { E.gTapa = true; break; } }
      }
      if (E.gTapa) { burb.classList.remove('on'); return; }
      burb.style.setProperty('--bx', bx + 'px'); burb.style.setProperty('--by', by + 'px');
    }
  }

  function tocaAlgo(x, y, h) {
    if (h <= 4) return tocaPunto(x, y);  // v17: un punto (antes 7 columnas × 3 filas sobre el mismo píxel: 21 hit-tests por punto)
    const mw = h * .34;
    const filas = Math.max(2, Math.ceil(h / 11));  // una muestra cada ~11 px: ninguna línea de texto pasa entre dos filas
    for (const fx of [-1.05, -.7, -.35, 0, .35, .7, 1.05]) for (let fi = -1; fi <= filas; fi++) {  // 7 columnas: también las esquinas
      // fi = -1: 4 px bajo los pies (la caja de línea de un título sobresale del elemento y elementsFromPoint no la ve)
      if (tocaPunto(x + fx * mw, fi < 0 ? y + 4 : y - 2 - (h - 4) * fi / filas)) return true;
    }
    return false;
  }
  function tocaPunto(px, py) {
    if (px < 0 || py < 0 || px > V.w || py > V.h) return false;
    // v17: un solo hit-test por punto (la pila ya trae arriba lo que daba elementFromPoint): la mitad del costo
    const pila = document.elementsFromPoint(px, py), el = pila[0];
    if (el && el.closest && el.closest('.hx-burb')) return false;
    if (el && el.closest && el.closest(PROHIBIDO + ', a, label, [role=button], [role=tab]')) return true;
    if (el && /^(IMG|svg|path|PICTURE)$/i.test(el.tagName)) { const q = (el.closest('svg') || el).getBoundingClientRect(); if (q.width < V.w * .6) return true; }
    // texto bajo el punto: nodos de texto directos de los elementos apilados ahí (no depende de caretRangeFromPoint)
    for (let j = 0; j < Math.min(5, pila.length); j++) {
      const e = pila[j]; if (e === cv || e.closest('.hx-burb')) continue;
      for (const n of e.childNodes) {
        if (n.nodeType !== 3 || !/\S/.test(n.nodeValue)) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        for (const r of rg.getClientRects()) if (px >= r.left - 3 && px <= r.right + 3 && py >= r.top - 3 && py <= r.bottom + 3) return true;
      }
    }
    return false;
  }

  function lugarGlobo(sp) {
    const bw = burb.offsetWidth || 180, bh = burb.offsetHeight || 40, h = ALTO(), mw = h * .36;
    const izq = sp.lado < 0;
    const cands = [
      // encima de la cabeza, cargado hacia el centro
      { cx: izq ? sp.x - mw + bw / 2 : sp.x + mw - bw / 2, bot: sp.y - h - 6, der: !izq },
      // al lado de la cabeza, hacia el centro
      { cx: izq ? sp.x + mw + 8 + bw / 2 : sp.x - mw - 8 - bw / 2, bot: sp.y - h * .45, der: !izq }
    ];
    for (const c of cands) {
      c.cx = cl(c.cx, bw / 2 + 8, V.w - bw / 2 - 8);
      const a = c.cx - bw / 2 - 4, b = c.cx + bw / 2 + 4, t0 = c.bot - bh - 4, t1 = c.bot + 4;
      let ok = true;
      for (const o of sp.obs) if (o[2] > a && o[0] < b && o[3] > t0 && o[1] < t1) { ok = false; break; }
      // y en vivo (lo medido puede haber cambiado: tarjetas que cargan después, imágenes)
      if (ok) {
        const top = t0 + 4 - scrollY; burb.style.pointerEvents = 'none';
        for (const fx of [.03, .25, .5, .75, .97]) { for (const fy of [.1, .5, .9]) { const px = a + 4 + (bw) * fx, py = top + bh * fy; if (py > 0 && py < V.h && tocaAlgo(px, py, 2)) { ok = false; break; } } if (!ok) break; }
        burb.style.pointerEvents = '';
      }
      if (ok) return c;
    }
    return null;
  }

  // celebra cuando el calendario avisa que la cita quedó agendada (mismo mensaje que usa la conversión de la página)
  addEventListener('message', ev => {
    const d = ev.data;
    if (d && typeof d === 'object' && d.type === 'zentru_calendar_submitted') { E.fiesta = 4; bot.pose('celebra', 3.5); for (let i = 0; i < 3; i++) setTimeout(() => jet.polvo(E.h * V.k), i * 250); }
  });

  let t = 0, prev = performance.now(), primero = true, fr = 0, vivo = true, lentos = 0, muestras = 0, LIVIANO = false;
  let enCurso = false;
  const reanudar = () => { if (vivo && !document.hidden && !enCurso) { enCurso = true; prev = performance.now(); requestAnimationFrame(loop); } };
  document.addEventListener('visibilitychange', reanudar);
  addEventListener('pageshow', e => { if (e.persisted) { primero = true; E.fase = 'reposo'; medirParadas(); reanudar(); } });
  window.__hx = { E, bot, P: () => P, SP: () => SP, pag: PAG, perf: { lentos: 0, cuadros: 0, ms: [] }, toca: (x, y, h) => tocaAlgo(x, y, h) };

  function apagar() { // el equipo no da: se va y el hero recupera su robot
    vivo = false; burb.remove(); document.documentElement.classList.remove('hx-on');
    setTimeout(() => { cv.remove(); R.dispose(); }, 600);
    try { window.gtag && gtag('event', 'robot_apagado', { pagina: PAG }); } catch (er) {}
  }

  function loop(now) {
    if (!vivo || document.hidden) { enCurso = false; return; }
    const l0 = performance.now();
    const dtR = (now - prev) / 1000; prev = now;
    const dt = Math.min(.05, dtR); t += dt; fr++;
    if (SY !== E.ultSY || V.w !== E.ultW) {
      // velocidad del scroll: > 2,2 pantallas por segundo = salto (ancla, Inicio/Fin, arrastre del scrollbar, scroll muy rápido)
      if (E.ultSY != null && Math.abs(SY - E.ultSY) / Math.max(dtR, .008) > V.h * 2.2) E.rapidoHasta = t + .45;
      E.ultSY = SY; E.ultW = V.w; E.cambio = 1; E.tScroll = t;
    }
    const revisar = E.cambio || fr % 60 === 0;
    // vigía de rendimiento: si los cuadros pasan de 45 ms, baja la resolución; si sigue, se apaga
    // v16: solo cuenta con la página ya cargada (o 8 s después de arrancar) y no cuenta los cuadros de > 250 ms: esos son
    // tareas largas de la PÁGINA (scripts, videos, widgets que cargan), no el costo del robot. Antes, en celular, la carga de
    // la página bastaba para bajarle la calidad o apagarlo. Escalera: calidad 1 → .75 → .55 + modo liviano (sin estela ni
    // luz de propulsores) → apagado; así un equipo modesto ve un robot más simple pero fluido, nunca uno trabado.
    if (fr > 30 && !E.escPrev && dtR < .25 && (document.readyState === 'complete' || t > 8)) { muestras++; window.__hx.perf.cuadros = muestras; if (dtR > .045) { lentos++; window.__hx.perf.lentos++; } }
    if (muestras === 180) {
      if (lentos > 90) {
        if (calidad > .75) { calidad = .75; medir(true); }
        else if (calidad > .55) { calidad = .55; LIVIANO = true; part.limpia(); part.pts.visible = false; medir(true); }
        else return apagar();
        window.__hx.perf.calidad = calidad;
      }
      muestras = lentos = 0;
    }
    const o = !P.length ? null : V.huecos ? objetivoMovil() : objetivo(fr);
    if (o && (o.p || o.a)) {
      // Destino = la parada más cercana al foco. El viaje es POR TIEMPO (no por scroll): despega, vuela en arco,
      // aterriza un poco antes y camina los últimos pasos. Así nunca queda flotando a media pantalla sobre el texto.
      const p = o.p || (o.u >= .5 ? o.b : o.a), X = o.X || (o.u >= .5 ? o.B : o.A), idx = P.indexOf(p), clave = o.key || p.k || p.sel || idx;
      // v16: clave de TEXTO. Antes era el objeto de la parada, y cada re-medición (carga de imágenes, ResizeObserver, «load»)
      // crea objetos nuevos: el robot creía que tenía destino nuevo y despegaba hacia su mismo lugar. Medido en el home 1440:
      // justo al aparecer en el hero hacía un vuelo-rebote (crecía 20 %, propulsores, casi transparente) ~0,8 s.
      if (primero) { E.x = X.x; E.y = X.y; E.h = X.h; E.dest = clave; E.idxDest = idx; E.fase = 'reposo'; primero = false; if (!V.huecos && !p.tipo && !X.oculto) E.toca = tocaAlgo(X.x, X.y, X.h); if (X.oculto || E.toca) E.op = 0; }  // v17: nace escondido si su lugar tapa algo (antes se asomaba ~0,5 s con el globo sobre el video)  // v16: si arranca escondido no se asoma 2-3 cuadros
      if (E.dest !== clave && !(clave === 'nada')) {
        const d = Math.hypot(X.x - E.x, X.y - E.y);
        // v17: salto de ancla («Agendar demo» → #calendario), scroll muy rápido, tecla Inicio/Fin o una parada que no es la
        // vecina: antes volaba en arco cruzando media pantalla (casi siempre sobre el texto, el video o los botones; medido en
        // 1440 y 1920). Ahora se desvanece donde está y reaparece en su lugar nuevo, como en el celular.
        const lejos = E.idxDest != null && Math.abs(idx - E.idxDest) >= 2;
        E.idxDest = idx;
        // v17: en escritorio revisa el lugar de destino ANTES de llegar (con el lienzo sin eventos, elementFromPoint ve la página)
        if (!V.huecos && !p.tipo && !X.oculto) E.toca = tocaAlgo(X.x, X.y, X.h);
        E.dest = clave; E.t0 = t; E.sx = E.x; E.sy = E.y; E.sh = E.h; E.syDoc = E.y + SY;
        const anclado = !!p.tipo;  // hero/pie: aterriza justo ahí, sin caminar
        E.camina = !anclado && Math.abs(X.y - E.y) < 24 && d < X.h * 1.6;
        E.fase = V.huecos || lejos || t < E.rapidoHasta ? 'salta' : E.camina ? 'camina' : 'vuela';
        if (E.fase === 'salta') E.camina = false;
        E.dur = E.camina ? d / (X.h * 1.7) : cl(.75 + d / 1500, .8, 1.5);
        E.dentro = anclado || X.fijo ? 0 : (X.x < V.w / 2 ? 1 : -1) * X.h * .75; // aterriza hacia el centro y camina a su sitio
        E.alto = Math.min(V.h * .32, 80 + d * .28);
      }
      let tx = X.x, ty = X.y, th = X.h, fuerza = 0, camina = false;
      if (E.fase === 'salta') {
        // celular: no cruza el contenido. Despega en su sitio desvaneciéndose y aterriza en el nuevo hueco apareciendo
        const v = (t - E.t0) / .85;
        if (v < .4) { const e = ss(v / .4); tx = E.sx; ty = E.syDoc - SY - 22 * e; /* el despegue viaja con la página */ th = E.sh; fuerza = .95; E.vis = 1 - e; }
        else { const u2 = cl((v - .4) / .6, 0, 1); ty = X.y - 26 * (1 - io(u2)); fuerza = .95 * (1 - ss((u2 - .72) / .28)); E.vis = ss(u2 / .55); }
        if (v >= 1) { E.fase = 'reposo'; E.vis = 1; jet.polvo(th * V.k); }
        E.vis = Math.min(E.vis, cl((ty - th - V.nav) / 30, 0, 1), cl((V.h - ty + 10) / 30, 0, 1));  // nunca bajo la barra ni cortado abajo
      } else if (E.fase === 'vuela') {
        const v = cl((t - E.t0) / E.dur, 0, 1), e = io(v);
        const lx = X.x + E.dentro;
        tx = lerp(E.sx, lx, e); ty = lerp(E.sy, X.y, e) - Math.sin(Math.PI * v) * E.alto; th = lerp(E.sh, X.h, e) * (1 + (V.movil ? .1 : .22) * Math.sin(Math.PI * v));
        fuerza = (.55 + .45 * Math.sin(Math.PI * v)) * ss(v / .1) * (1 - ss((v - .88) / .12));
        if (v >= 1) { E.fase = E.dentro ? 'camina' : 'reposo'; E.t0 = t; E.sx = lx; E.sy = X.y; E.dur = Math.abs(E.dentro) / (X.h * 1.5); }
      } else if (E.fase === 'camina') {
        const v = cl((t - E.t0) / Math.max(.05, E.dur), 0, 1);
        tx = lerp(E.sx, X.x, v); ty = X.y; camina = v < 1;
        if (v >= 1) E.fase = 'reposo';
      }
      { const m = th * .38; tx = cl(tx, m, V.w - m); if (!(X.fijo || X.sigue || p.tipo === 'hero') || (E.fase !== 'reposo' && E.fase !== 'salta')) ty = Math.max(ty, V.nav + th * 1.04 + 6); }  // v17: el del hero viaja con la página (antes se quedaba pegado bajo la barra y el texto le pasaba por debajo)
      const pegado = E.fase === 'salta' || (E.fase === 'reposo' && (X.fijo || X.sigue || p.tipo === 'hero')); // en reposo viaja con la página, sin retraso
      // v16: en reposo, si su sitio se muda lejos (cambio de lado por un choque, re-medición), antes cruzaba la pantalla
      // deslizándose mientras se desvanecía (~300 px en un cuadro, medido en el home 1440). Ahora se esconde quieto, se muda y reaparece.
      let muda = false;
      if (E.fase === 'reposo' && !pegado && Math.abs(tx - E.x) > th * .5) { muda = true; if (E.op > .04) { tx = E.x; ty = E.y; } else { E.x = tx; E.y = ty; } }
      const kf = pegado ? 1 : 1 - Math.exp(-dt * (E.fase === 'reposo' ? 10 : 30)), ox = E.x, oy = E.y;
      E.x = lerp(E.x, tx, kf); E.y = lerp(E.y, ty, kf); E.h = lerp(E.h, th, 1 - Math.exp(-dt * 10));
      E.vx = (E.x - ox) / Math.max(dt, 1e-3); E.vy = (E.y - oy) / Math.max(dt, 1e-3);
      E.fuerza = lerp(E.fuerza, fuerza, 1 - Math.exp(-dt * 12));
      const dx = E.x - ox, vel = Math.abs(E.vx), enReposo = E.fase === 'reposo';
      // visibilidad: escondido si su lugar de reposo choca por ambos lados; casi transparente si al moverse pasa sobre algo
      let opT = (enReposo || !X.fijo) && X.oculto ? 0 : 1;  // en escritorio, si el destino no admite robot (pie ya pasado), se va desvaneciendo en el camino
      if (E.fase === 'salta') opT = E.vis;
      if (muda) opT = 0;
      // escritorio con paradas a medida: si en su lugar de reposo hay texto o un enlace (p. ej. el pie al final), se esconde
      // v17: también mientras aterriza tras un salto (antes se veía ~1 s sobre los números de .stats hasta la revisión siguiente)
      if (!V.huecos && p.tipo !== 'hero') { if (enReposo && fr % 10 === 0 && revisar) E.toca = tocaAlgo(E.x, E.y, E.h); if (E.toca && (enReposo || E.fase === 'salta')) opT = 0; } else E.toca = false;
      const htm = document.documentElement;
      if (htm.classList.contains('menu-open') || document.body.style.overflow === 'hidden') opT = 0;
      // botones flotantes fijos (WhatsApp, selector de idioma flotante): si el robot pasa por debajo, se esconde
      if (fr % 6 === 0) { E.wa = false; for (const { r } of flotantes()) { if (r.right > E.x - E.h * .32 && r.left < E.x + E.h * .32 && r.bottom > E.y - E.h && r.top < E.y) { E.wa = true; break; } } }
      if (E.wa) opT = 0;
      // v17: el del hero, al subir con la página bajo la barra, se desvanece (no queda cortado detrás de los botones del menú)
      if (p.tipo === 'hero' && enReposo) opT = Math.min(opT, cl((E.y - E.h * .5 - V.nav) / (E.h * .45), 0, 1));
      // fuera de la pantalla (la sección siguió de largo): nada que mostrar
      if (X.fijo && enReposo && (E.y - E.h < V.nav + 10 || E.y > V.h - 4)) opT = 0;
      // celular, en reposo: cada ~1/3 s comprueba que de verdad no toca texto ni botones; si toca, busca otro lugar
      // v17: en modo documento el robot viaja pegado al contenido, así que el scroll NO cambia lo que toca: la revisión (70 hit-tests,
      // 20-50 ms con CPU 4x) va una vez cuando el scroll se detiene y luego cada 4 s. Antes corría 3 veces por segundo DURANTE el scroll (tirones).
      const toca = V.doc ? (t - (E.tScroll || 0) > .25 && (E.tVal < E.tScroll || t - (E.tVal || 0) > 4)) : (fr % 20 === 0 && revisar);  // una vez al detenerse el scroll y luego cada 4 s
      if (V.huecos && o.spot && enReposo && E.op > .5 && toca) { E.tVal = t; if (tocaAlgo(E.x, E.y, E.h)) { o.spot.malo = true; MALOS.add(o.spot.k); E.spotK = null; E.bp = null; } }
      if (!enReposo && fr % 3 === 0) E.pasa = choca(E.x, E.y, E.h);
      if (!enReposo && E.pasa && E.fase !== 'salta') opT = Math.min(opT, .22);
      E.op = E.fase === 'salta' ? opT : lerp(E.op, opT, 1 - Math.exp(-dt * (opT < E.op ? 22 : 8)));  // se esconde rápido, aparece suave
      cv.style.opacity = E.op < .99 ? E.op.toFixed(2) : '';

      // pose
      if (E.fiesta > 0) { E.fiesta -= dt; E.tBot += dt; }
      else if (camina) { if (bot.st.pose !== 'corre') bot.pose('corre'); E.tBot += Math.abs(dx) / (E.h * 1.15) * .483 * .5; }
      else {
        E.tBot += dt;
        if (E.fuerza > .15) { if (bot.st.pose !== 'idle') bot.pose('idle'); }
        else if (enReposo && E.posePara !== idx) { bot.pose(p.pose, p.pose === 'saluda' ? 2.4 : p.pose === 'celebra' ? 1.8 : 0); E.posePara = idx; }
        else if (bot.st.pose === 'corre') bot.pose('idle');
      }
      if (!enReposo) E.posePara = -1;
      let yaw = X.cara;
      if (camina || (E.fuerza > .2 && vel > 30)) yaw = Math.sign(E.vx || 1) * (camina ? 1.25 : .7);
      E.yaw = lerp(E.yaw, yaw, 1 - Math.exp(-dt * 8));
      E.bank = lerp(E.bank, cl(-E.vx / 1400, -.45, .45) * (E.fuerza > .2 ? 1 : 0), 1 - Math.exp(-dt * 6));
      bot.st.mira = enReposo ? (V.movil ? -X.cara * .4 : cl((E.mouseX - E.x / V.w) * 1.4, -.6, .6)) : 0;
      bot.st.miraY = enReposo && !V.movil ? cl((E.mouseY - (E.y - E.h * .85) / V.h) * .6, -.3, .3) : 0;

      const [wx, wy] = mundo(E.x, E.y), esc = E.h * V.k;
      bot.g.position.set(wx, wy, 0); bot.g.scale.setScalar(esc);
      bot.g.rotation.set(E.fuerza > .2 ? cl(vel / 2600, 0, .3) : 0, E.yaw, E.bank);
      bot.update(E.tBot, dt);
      if (sombra && V.doc) sombra.visible = false;
      else if (sombra) {
        const altura = Math.max(0, PISO() - E.y), [sx, sy] = mundo(E.x, PISO());
        sombra.visible = E.y > V.h * .4; sombra.position.set(sx, sy, -.2); sombra.scale.setScalar(esc * .42 * (1 - Math.min(.6, altura / 500)));
        sombra.material.opacity = .2 * (1 - Math.min(1, altura / 400));
      }
      jet.paso(t, dt, E.fuerza, esc, { x: E.vx * V.k, y: -E.vy * V.k }, LIVIANO);
      const vuela = E.fuerza > .3;
      if (E.enVuelo && !vuela && !V.huecos) jet.polvo(esc);
      E.enVuelo = vuela;
      globo(p, enReposo, opT === 1 && E.op > .6, o.spot);
    }
    part.paso(dt);
    // A la vista se dibuja SIEMPRE a la tasa del monitor (levitación y propulsores fluidos; v11 bajaba a 20-30 cps en reposo
    // y en la primera carga se veía trabado). El ahorro va por otro lado: escondido/fuera de pantalla no se dibuja y el bucle
    // pasa a ~8 vueltas por segundo (solo para notar el scroll y volver a aparecer); pestaña oculta = bucle detenido;
    // las revisiones caras (toques, huecos) solo corren cuando cambió el scroll o cada 60 cuadros.
    if (fr % 10 === 9) E.cambio = 0;  // la marca de «algo cambió» dura un ciclo de revisiones
    const escondido = E.op < .01 && E.fase === 'reposo' && E.fuerza < .02;
    const l1 = performance.now();
    if (escondido) { if (!E.limpio) { R.clear(); E.limpio = true; } }
    else { E.limpio = false; if (V.doc) caja(); R.render(S, cam); }
    { const pm = window.__hx.perf.ms; if (pm.length < 4000) pm.push([Math.round(l0), +(l1 - l0).toFixed(1), +(performance.now() - l1).toFixed(1), escondido ? 0 : 1]); }
    E.escPrev = escondido;  // el vigía de rendimiento no cuenta las vueltas lentas a propósito
    if (escondido) setTimeout(() => requestAnimationFrame(loop), 110);
    else requestAnimationFrame(loop);
    if (E.alAparecer && !escondido) { E.alAparecer(); if (document.documentElement.classList.contains('hx-on')) E.alAparecer = null; }
  }

  medir();
  // calentamiento invisible (el lienzo sigue en opacidad 0 hasta «hx-on»): el primer dibujo sube geometrías, texturas y
  // programas a la GPU y es el más caro; así el primer cuadro VISIBLE ya es uno normal, sin tirón ni cuadro congelado
  try { R.render(S, cam); } catch (e) {}
  mk('calienta');
  enCurso = true;
  let cuadrosVivos = 0;
  E.alAparecer = () => { if (++cuadrosVivos === 2) { document.documentElement.classList.add('hx-on'); mk('on'); } };
  requestAnimationFrame(n => { prev = n; loop(n); });
}

function cuandoListo(fn) {
  // arranca con la primera interacción o ~0,2-0,7 s después de que el DOM está listo (no espera el «load» completo:
  // en el home el video y las maquetas lo retrasan mucho y el robot no aparecía)
  let ya = false; const go = () => { if (ya) return; ya = true; fn(); };
  ['scroll', 'pointerdown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, go, { once: true, passive: true }));
  // v13: antes esperaba 1,8 s + hasta 1,5 s de ocio y el robot del hero se veía «pegado» hasta el primer scroll
  const idle = () => setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 500 }) : go()), 200);
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', idle, { once: true }); else idle();
}

const APAGADO = new URLSearchParams(location.search).get('hx') === '0'; // ?hx=0 = la página sin el robot (comparar, soporte)
// v13: three.js y el robot se piden YA (solo si el robot va a salir), en paralelo con la espera de arranque; antes se pedían
// recién al arrancar y en celular lento el robot tardaba varios segundos más en aparecer
const SALE = (PARADAS.length || GEN) && !APAGADO && !REDUCE && !MODESTO && webglOk();
// v17: en /agenda-tu-demo (es/en/pt) lo primero es el calendario. three.js + la geometría del robot (~500 KB) ya no compiten
// con el LCP ni con el iframe del calendario: se piden con la primera interacción o cuando la página terminó de cargar
// (+ un momento de ocio). Arriba el robot no tiene lugar (el calendario ocupa la pantalla), así que no se nota la espera.
const DIFERIDO = /agenda-tu-demo/.test(location.pathname);
function cuandoCargada(fn) {
  let ya = false; const go = () => { if (ya) return; ya = true; fn(); };
  ['scroll', 'pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(e => addEventListener(e, go, { once: true, passive: true }));
  const tras = () => setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : go()), 400);
  if (document.readyState === 'complete') tras(); else addEventListener('load', tras, { once: true });
  setTimeout(go, 9000);  // tope: un iframe o un video que nunca termina de cargar no lo deja sin aparecer
}
const lanzar = () => cuandoListo(() => arrancar().catch(e => { console.warn('[hx] robot', e); document.documentElement.classList.remove('hx-on'); }));
if (SALE && DIFERIDO) cuandoCargada(() => { kit().catch(() => {}); lanzar(); });
else if (SALE) { kit().catch(() => {}); lanzar(); }
