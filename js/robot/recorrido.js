// Hapee · el robot acompaña la página (PRODUCCIÓN desde el 25-11-2026). Lo inyecta ~/Sites/web-dna/_build/hapee-home/robot_recorrido.py
// como <script type="module" src="/js/robot/recorrido.js?p=home|agenda|gen&v=N"> al final del body (quitarlo = vuelta atrás).
//
// v19 (13-12-2026, pedido de Sebastián: «los actos lo hacen más complicado… un tour guiado opcional… sin tour, solo scroll, lo más
// smooth posible: el mayor problema es que al scrollear tiende a desaparecer… al máximo optimizado para móvil»):
//  · MODO ACOMPAÑANTE (por defecto): el robot vive en un lienzo FIJO y chico en la esquina inferior izquierda (a la derecha está
//    WhatsApp). Nunca se esconde por el scroll: no busca huecos, no salta, no se desvanece. Acompaña con inercia (resorte
//    críticamente amortiguado): se inclina y enciende los propulsores según la velocidad del scroll y mira hacia donde vas.
//    En el hero sale del robot del hero y, al bajar, vuela a su esquina (y vuelve al subir). Solo se esconde con el menú abierto.
//    Si al detenerse el scroll queda sobre un botón, enlace, formulario o el calendario, se vuelve translúcido (no desaparece).
//    Sin trofeo, caos, energía ni órbita. Sin partículas ni luz de propulsores (solo llamas). Sin mediciones de huecos.
//  · TOUR GUIADO (solo el home es/en/pt): botón «Hazme un tour» (globo una vez por sesión + tocar el robot, o ?tour=1).
//    Lleva sección por sección con scroll automático y globos; ahí van los actos de v18 (trofeo en cifras, caos que se ordena,
//    energía en la plataforma, órbita en planes, saludo final). Se sale con Esc, ×, rueda, toque/arrastre o teclas de scroll.
// Reglas que siguen: lienzo con pointer-events:none; sin nada con prefers-reduced-motion, sin WebGL, Save-Data o equipo
// modesto; vigía de cuadros (baja resolución y, si no da, se apaga y el hero recupera su robot). ?hx=0 = página sin robot.
import { kit, renderer, robot, particulas, propulsores, luces, utileria } from './recorrido-kit.js?v=3';

const PAG = new URL(import.meta.url).searchParams.get('p') || 'home';
const LANG = (document.documentElement.lang || 'es').slice(0, 2).toLowerCase();
const L = (o) => o[LANG] || o.es;
const TX = L({
  es: { fiesta: '¡Listo! Nos vemos en la demo.', tour: 'Hazme un tour', invita: '¿Te muestro la web en un minuto?', sig: 'Siguiente', fin: 'Terminar', salir: 'Salir del tour', cerrar: 'Cerrar', cta: 'Agendar demo', robot: 'Hapee, el robot de la página' },
  en: { fiesta: 'Done! See you at the demo.', tour: 'Give me a tour', invita: 'Want a one-minute tour of the site?', sig: 'Next', fin: 'Finish', salir: 'Exit tour', cerrar: 'Close', cta: 'Book a demo', robot: 'Hapee, the page robot' },
  pt: { fiesta: 'Pronto! Nos vemos na demo.', tour: 'Quero um tour', invita: 'Quer um tour de um minuto pelo site?', sig: 'Próximo', fin: 'Concluir', salir: 'Sair do tour', cerrar: 'Fechar', cta: 'Agendar demo', robot: 'Hapee, o robô da página' }
});
const AGENDA = LANG === 'en' || LANG === 'pt' ? '/' + LANG + '/agenda-tu-demo' : '/agenda-tu-demo';
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
const io = x => { x = cl(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

// ── tour del home: pasos (sección, pose, acto de v18, texto, segundos a la vista) ──
const TOUR_OK = PAG === 'home';
const PASOS = [
  { sel: '.hero', tipo: 'hero', pose: 'saluda', dur: 4.5, txt: L({ es: '¡Hola! Soy Hapee. Te muestro la web en un minuto.', en: "Hi! I'm Hapee. Here's the site in one minute.", pt: 'Oi! Sou o Hapee. Te mostro o site em um minuto.' }) },
  { sel: '.video-section', pose: 'apunta', dur: 4.5, txt: L({ es: 'Así trabajo, en un minuto y medio.', en: 'This is how I work, in a minute and a half.', pt: 'É assim que eu trabalho, em um minuto e meio.' }) },
  { sel: '.stats', pose: 'trofeo', acto: 'trofeo', dur: 5.5, txt: L({ es: 'Las cifras hablan solas.', en: 'The numbers speak for themselves.', pt: 'Os números falam por si.' }) },
  { sel: '#como', pose: 'piensa', dur: 4.5, txt: L({ es: 'Resultados en 3 pasos: así de simple.', en: 'Results in 3 steps. That simple.', pt: 'Resultados em 3 passos. Simples assim.' }) },
  { sel: '#hapee-chat', pose: 'habla', dur: 5, txt: L({ es: 'Pruébame aquí mismo.', en: 'Try me right here.', pt: 'Me teste aqui mesmo.' }) },
  { sel: '#plataforma', pose: 'presenta', acto: 'energia', dur: 5, blanco: '#plataforma .hn-frame, #plataforma iframe, #plataforma .ps-stage, #plataforma img', txt: L({ es: 'Tu centro de control, en una pantalla.', en: 'Your control center, on one screen.', pt: 'Sua central de controle, em uma tela.' }) },
  { sel: '#integraciones', pose: 'apunta', dur: 4.5, txt: L({ es: 'Me conecto con lo que ya usas.', en: 'I connect with what you already use.', pt: 'Eu me conecto com o que você já usa.' }) },
  { sel: '#reemplaza', pose: 'cabeza', acto: 'caos', dur: 6.5, txt: L({ es: 'Más de 25 herramientas sueltas… ordenadas en una.', en: '25+ scattered tools… organized into one.', pt: 'Mais de 25 ferramentas soltas… organizadas em uma.' }) },
  { sel: '#planes', pose: 'presenta', acto: 'orbita', dur: 6, blanco: '#planes .pc.pop', alinea: '#planes .pc.pop', txt: L({ es: '¿Dudas entre planes? Lo vemos en la demo.', en: 'Not sure which plan? We’ll sort it out in the demo.', pt: 'Na dúvida entre planos? Vemos na demo.' }) },
  { sel: 'footer.footer', tipo: 'pie', pose: 'saluda', acto: 'aterriza', dur: 0, cta: true, txt: L({ es: 'Eso es todo. Te espero en la demo.', en: "That's it. See you at the demo.", pt: 'É isso. Te espero na demo.' }) }
];
// pose de cada sección cuando el scroll se detiene en el modo acompañante (sin utilería)
const POSE_SEC = PAG === 'home' ? [['.video-section', 'apunta'], ['.stats', 'celebra'], ['#como', 'piensa'], ['#hapee-chat', 'habla'], ['#plataforma', 'presenta'], ['#integraciones', 'apunta'], ['#reemplaza', 'piensa'], ['#planes', 'presenta'], ['#faq', 'piensa'], ['footer.footer', 'saluda']] : null;

// lo que el robot no tapa del todo en reposo (si queda encima, se vuelve translúcido)
const PROHIBIDO = '.btn, a, button, label, input, textarea, select, iframe, form, video, [role=button], [role=tab], [data-hapee-calendar]';
const FLOT = '#hapee-wa-fab, .hapee-wa, .hl-sw, .hl-sw-float, .demo-floating-pill, .demo-sticky-cta';

const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const conn = navigator.connection || {};
const MODESTO = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '') || (navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2;
function webglOk() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }

function estilo() {
  const s = document.createElement('style'); s.id = 'hx-robo-css';
  s.textContent = `
#hx-robo{position:fixed;left:0;top:0;width:2px;height:2px;pointer-events:none;z-index:60;opacity:0;transition:opacity .5s ease;will-change:transform}
html.hx-on #hx-robo{opacity:1}
html.hx-on .hero img.hero-robot,html.hx-on .hero .hr-live{opacity:0!important;transition:opacity .35s ease .15s}
#hx-safe{position:fixed;left:0;bottom:0;width:0;height:0;padding:0 0 env(safe-area-inset-bottom) env(safe-area-inset-left);visibility:hidden;pointer-events:none}
.hx-tbtn{position:fixed;left:0;top:0;z-index:61;margin:0;padding:0;border:0;border-radius:40% 40% 30% 30%;background:transparent;cursor:pointer;opacity:1;visibility:hidden;-webkit-tap-highlight-color:transparent}
.hx-tbtn.on{visibility:visible}
.hx-tbtn:focus-visible{outline:3px solid #FA5000;outline-offset:3px}
.hx-burb{position:fixed;left:0;top:0;z-index:990;box-sizing:border-box;width:max-content;max-width:270px;padding:12px 14px 13px;border-radius:16px;background:#fff;color:#1a1a1a;
 font:700 14px/1.35 'Plus Jakarta Sans',system-ui,sans-serif;box-shadow:0 12px 34px rgba(8,8,8,.2);pointer-events:none;opacity:0;visibility:hidden;
 transform:translate3d(var(--bx,0px),var(--by,0px),0);transition:opacity .25s ease,visibility 0s linear .25s;will-change:transform}
.hx-burb.on{opacity:1;visibility:visible;transition:opacity .25s ease}
.hx-burb.on.ctl{pointer-events:auto}
.hx-burb p{margin:0}
.hx-bc{display:flex;align-items:center;gap:6px;margin-top:10px}
.hx-bn{margin-right:auto;font-size:12px;font-weight:700;opacity:.6;letter-spacing:.02em}
.hx-bc button,.hx-bc a{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 15px;border-radius:999px;border:0;font:800 13px/1 'Plus Jakarta Sans',system-ui,sans-serif;cursor:pointer;text-decoration:none}
.hx-bc .hx-bs,.hx-bc a{background:#FA5000;color:#080808}
.hx-bc .hx-bs:hover,.hx-bc a:hover{background:#D44400;color:#fff}
.hx-bc .hx-bx{width:40px;padding:0;background:transparent;color:inherit;font-size:22px;font-weight:600;opacity:.65}
.hx-bc .hx-bx:hover{opacity:1}
.hx-bc button:focus-visible,.hx-bc a:focus-visible{outline:3px solid #FA5000;outline-offset:2px}
.hx-bp{position:absolute;left:14px;right:14px;bottom:5px;height:3px;border-radius:3px;background:rgba(250,80,0,.18);overflow:hidden}
.hx-bp i{position:absolute;inset:0;background:#FA5000;transform-origin:0 50%;transform:scaleX(0);animation:hx-bp var(--dur,5s) linear forwards}
@keyframes hx-bp{to{transform:scaleX(1)}}
html.dark .hx-burb{background:#1a1a1a;color:#F5F3F0}
@media(max-width:600px){.hx-burb{max-width:min(300px,calc(100vw - 24px));font-size:13.5px}}`;
  document.head.appendChild(s);
}

async function arrancar() {
  const mk = n => { try { performance.mark('hx-' + n); } catch (e) {} };
  mk('arranca'); estilo();
  const cv = document.createElement('canvas'); cv.id = 'hx-robo'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  const burb = document.createElement('div'); burb.className = 'hx-burb'; burb.setAttribute('role', 'status'); burb.setAttribute('aria-live', 'polite'); document.body.appendChild(burb);
  const safe = document.createElement('div'); safe.id = 'hx-safe'; document.body.appendChild(safe);
  let btn = null;
  if (TOUR_OK) { btn = document.createElement('button'); btn.type = 'button'; btn.className = 'hx-tbtn'; btn.setAttribute('aria-label', TX.tour); btn.title = TX.tour; document.body.appendChild(btn); }

  const K = await kit(), { THREE } = K; mk('kit');
  const TACTIL = matchMedia('(pointer:coarse)').matches;
  const esMovil = () => innerWidth < 760 || (TACTIL && innerHeight < 520);
  const V = { w: innerWidth, h: innerHeight, movil: esMovil(), nav: 0, sb: 0, sl: 0, k: 1 };
  let SY = scrollY;   // del evento scroll: leer scrollY en el rAF fuerza recálculo de estilos (v17)
  addEventListener('scroll', () => { SY = scrollY; }, { passive: true });
  const R = renderer(K, cv); mk('renderer');
  const S = new THREE.Scene(); luces(K, S);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 60); cam.position.set(0, 0, 10);
  const bot = await robot(K); S.add(bot.g); mk('robot');
  const part = particulas(K, V.movil || TACTIL ? 220 : 500); S.add(part.pts);
  const jet = propulsores(K, bot, part);
  let U = null;   // utilería de los actos: solo se crea al empezar el tour
  try { if (R.compileAsync) await R.compileAsync(S, cam); } catch (e) {}
  mk('compila');
  let calidad = 1;

  // ── lienzo: caja chica alrededor del robot (modo acompañante) o pantalla completa (tour: confeti, energía, órbita) ──
  // Fijo en la ventana: el scroll del navegador no lo arrastra (no hay un cuadro de atraso contra el texto ni saltos).
  // La cámara recorta la misma vista que tendría a pantalla completa (setViewOffset): el robot se ve idéntico.
  const B = { modo: null, w: 0, h: 0, x: null, y: null, pr: 0 };
  function prDe(full) { return Math.min(full ? (V.movil || TACTIL ? 1.25 : 1.5) : 2, devicePixelRatio || 1) * calidad; }
  function tam(w, h, pr) {
    if (w === B.w && h === B.h && pr === B.pr) return;
    B.w = w; B.h = h; B.pr = pr; R.setPixelRatio(pr); R.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    part.mat.uniforms.esc.value = V.h * pr * .5; if (U) U.confeti.mat.uniforms.esc.value = part.mat.uniforms.esc.value;
  }
  function caja(full) {
    if (full) {
      B.modo = 'full'; tam(V.w, V.h, prDe(true));
      if (B.x !== 0 || B.y !== 0) { B.x = B.y = 0; cv.style.transform = 'translate3d(0px,0px,0)'; }
      cam.setViewOffset(V.w, V.h, 0, 0, V.w, V.h); return;
    }
    // ancho 1,4 × alto (brazos abiertos, giro, inclinación), alto 1,8 × (cabeza arriba, llamas abajo); nunca más ancho que la ventana
    const hb = Math.max(E.h, E.hCaja || 0, 30);
    const bw = Math.min(Math.ceil(hb * 1.4 / 16) * 16, V.w), bh = Math.ceil(hb * 1.8 / 16) * 16;
    B.modo = 'caja'; tam(bw, bh, hb > 160 ? Math.min(prDe(false), 1.5 * calidad) : prDe(false));
    const bx = cl(Math.round(E.x - bw / 2), 0, Math.max(0, V.w - bw)), by = Math.round(E.y - bh * .73);
    if (bx !== B.x || by !== B.y) { B.x = bx; B.y = by; cv.style.transform = 'translate3d(' + bx + 'px,' + by + 'px,0)'; }
    cam.setViewOffset(V.w, V.h, bx, by, bw, bh);
  }

  // ── medidas (solo al cambiar el tamaño, al cargar y cuando la página crece; nunca por cuadro) ──
  let HERO = null, SECS = [], PIE = null;
  function medirPagina() {
    SY = scrollY;
    const nv = document.querySelector('.nav'); V.nav = nv ? Math.max(0, nv.getBoundingClientRect().bottom) : 0;
    const el = document.querySelector('.hero img.hero-robot');
    HERO = null;
    if (el) {
      const r = el.getBoundingClientRect();
      let ty = 0; try { const m = getComputedStyle(el).transform; if (m && m !== 'none') ty = +m.replace(/^matrix\(|\)$/g, '').split(',')[5] || 0; } catch (e) {}
      if (r.height > 40 && r.width > 20) HERO = { l: r.left, w: r.width, t: r.top + SY - ty, h: r.height };
    }
    SECS = [];
    if (POSE_SEC) for (const [sel, pose] of POSE_SEC) { const e = document.querySelector(sel); if (!e) continue; const r = e.getBoundingClientRect(); if (r.height) SECS.push([r.top + SY, r.bottom + SY, pose]); }
    const pie = document.querySelector('footer.footer') || document.querySelector('body > footer');
    PIE = pie ? pie.getBoundingClientRect().top + SY : null;
  }
  function medir() {
    const w = innerWidth, h = innerHeight, anchoCambio = w !== V.w;
    V.w = w; V.h = h; V.movil = esMovil();
    try { const cs = getComputedStyle(safe); V.sb = parseFloat(cs.paddingBottom) || 0; V.sl = parseFloat(cs.paddingLeft) || 0; } catch (e) {}
    V.k = 2 * 10 * Math.tan(15 * Math.PI / 180) / V.h;
    cam.aspect = V.w / V.h;
    B.w = -1;   // fuerza re-dimensionar el lienzo en el próximo cuadro
    medirPagina();
    if (anchoCambio) primero = true;   // giro del teléfono: se re-ubica sin cruzar la pantalla
  }
  let tMed = 0;
  addEventListener('resize', () => medir());
  new ResizeObserver(() => { if (!tMed) tMed = setTimeout(() => { tMed = 0; medirPagina(); }, 500); }).observe(document.body);
  addEventListener('load', () => setTimeout(medirPagina, 300), { once: true });

  function mundo(px, py) { return [(px - V.w / 2) * V.k, (V.h / 2 - py) * V.k]; }

  // botones flotantes fijos (WhatsApp, selector de idioma flotante, píldoras de demo): el robot se pone ENCIMA de ellos
  let flotT = -1e9, flotL = [];
  const flotantes = () => {
    const n = performance.now(); if (n - flotT < 400) return flotL; flotT = n; flotL = [];
    for (const f of document.querySelectorAll(FLOT)) { const r = f.getBoundingClientRect(); if (!r.width || !r.height) continue; const c = getComputedStyle(f); if (c.position === 'fixed' && c.visibility !== 'hidden' && +c.opacity > .1) flotL.push(r); }
    return flotL;
  };
  const ALTO = () => V.movil ? (V.w < 380 ? 58 : 64) : V.w < 1100 ? 92 : cl(V.h * .15, 104, 132);
  function rincon(h) {
    let x = V.sl + 12 + h * .34, y = V.h - V.sb - (V.movil ? 14 : 22);
    for (const r of flotantes()) if (r.left < x + h * .42 && r.right > x - h * .42 && r.bottom > y - h - 12 && r.top < y + 4) y = Math.min(y, r.top - 8);
    return { x, y, h, cara: .5 };
  }
  function enHero() {
    const r = { top: HERO.t - SY }, x = HERO.l + HERO.w / 2;
    let y = r.top + HERO.h * .985, h = Math.max(60, HERO.h * .9);
    for (const b of flotantes()) if (b.right > x - h * .32 && b.left < x + h * .32 && b.top < y && b.bottom > y - h) { const y2 = b.top - 8; h = Math.max(60, h - (y - y2)); y = y2; }
    return { x, y, h, cara: 0 };
  }

  const E = { x: 0, y: 0, h: 64, vx: 0, vy: 0, vh: 0, yaw: .5, bank: 0, z: 0, op: 1, fuerza: 0, sv: 0, tBot: 0, enHero: false, pin: false, fiesta: 0, tScroll: -9, tPose: -9, secPose: -1, translucido: false, tChk: -9, hCaja: 0, mouseX: .5, mouseY: .5, saludo: false };
  addEventListener('pointermove', e => { E.mouseX = e.clientX / V.w; E.mouseY = e.clientY / V.h; }, { passive: true });

  // objetivo del modo acompañante: el hero (mientras su robot esté a la vista) o la esquina
  function objetivo() {
    if (HERO) {
      const X = enHero(), cabeza = X.y - X.h;
      if (E.enHero) { if (cabeza < V.nav - X.h * .15 || X.y < V.nav + 40) E.enHero = false; }
      else if (cabeza > V.nav + 24 && X.y < V.h + X.h * .2) E.enHero = true;
      if (E.enHero) return { ...X, modo: 'hero' };
    }
    return { ...rincon(ALTO()), modo: 'rincon' };
  }

  // ¿quedó encima de algo que se usa? (botón, enlace, campo, iframe/calendario, video): solo con el scroll detenido.
  // Rejilla 3×4 sobre toda la caja del botón invisible del tour (.62h × .95h): con 5 puntos al centro el borde de
  // «Comprar» quedaba bajo el robot opaco y el toque abría el tour en vez del botón (QA 13-12).
  const PTS = []; for (const fx of [-.29, 0, .29]) for (const fy of [.06, .35, .62, .9]) PTS.push([fx, fy]);
  function sobreInteractivo() {
    const h = E.h;
    for (const [fx, fy] of PTS) {
      const px = E.x + fx * h, py = E.y - fy * h; if (px < 0 || py < 0 || px > V.w || py > V.h) continue;
      for (const el of document.elementsFromPoint(px, py)) {
        if (el === btn || el === cv || el === burb || burb.contains(el)) continue;
        if (el.closest && el.closest(PROHIBIDO)) return true;
        break;
      }
    }
    return false;
  }

  // ── globo ──
  const G = { tipo: null, w: 0, h: 0, hasta: 0 };
  function globoMostrar(tipo, html, ctl) {
    burb.innerHTML = html; burb.classList.toggle('ctl', !!ctl); G.tipo = tipo; G.w = burb.offsetWidth; G.h = burb.offsetHeight; G.x = G.y = null; globoUbicar(); burb.classList.add('on');
  }
  function globoOcultar() { if (!G.tipo) return; G.tipo = null; burb.classList.remove('on', 'ctl'); }
  function globoUbicar() {
    if (!G.tipo) return;
    const h = E.h; let gx, gy;
    const lado = !V.movil && TR.on && E.x < V.w * .5 && E.x + h * .4 + G.w + 16 < V.w;
    if (lado) { gx = E.x + h * .38 + 6; gy = cl(E.y - h * 1.02, V.nav + 8, V.h - G.h - 8); }
    else { gx = cl(E.x - h * .4, 8, V.w - G.w - 8); gy = E.y - h * 1.04 - G.h - 8; if (gy < V.nav + 6) gy = cl(E.y - h * .6 - G.h, V.nav + 6, V.h - G.h - 8); }
    gx = Math.round(gx); gy = Math.round(gy);
    if (gx !== G.x || gy !== G.y) { G.x = gx; G.y = gy; burb.style.setProperty('--bx', gx + 'px'); burb.style.setProperty('--by', gy + 'px'); }
  }
  burb.addEventListener('click', e => {
    const b = e.target.closest('button,a'); if (!b) return;
    const q = b.getAttribute('data-hx');
    if (q === 'tour') { e.preventDefault(); tourInicia('globo'); }
    else if (q === 'cerrar') { e.preventDefault(); globoOcultar(); }
    else if (q === 'sig') { e.preventDefault(); tourPaso(TR.i + 1); }
    else if (q === 'x' || q === 'fin') { e.preventDefault(); tourFin(q === 'fin' ? 'terminar' : 'cerrar'); }
    else if (b.tagName === 'A') { try { window.gtag && gtag('event', 'robot_globo_cta', { pagina: PAG, destino: b.getAttribute('href') }); } catch (er) {} }
  });

  // celebra cuando el calendario avisa que la cita quedó agendada
  addEventListener('message', ev => {
    const d = ev.data;
    if (d && typeof d === 'object' && d.type === 'zentru_calendar_submitted') { E.fiesta = 4; bot.pose('celebra', 3.5); globoMostrar('fiesta', '<p>' + TX.fiesta + '</p>'); G.hasta = t + 4.5; }
  });

  // ── tour guiado (home) ──
  const TR = { on: false, i: -1, fase: null, t0: 0, t1: 0, s0: 0, s1: 0, sd: 1, pasos: [], X: null, sb: '' };
  const A = { tipo: null, t0: 0, tiros: 0, fin: 0, ap: 0, orb: false };
  const vM = new THREE.Vector3();
  let mascara = false;
  function sinMascara() { if (!mascara) return; mascara = false; cv.style.webkitMaskImage = cv.style.maskImage = ''; }
  function conMascara(l, tp, w, h) {
    // hueco rectangular del tamaño de la tarjeta: lo que queda dentro no se pinta (el robot pasa por detrás)
    const st = cv.style;
    if (!mascara) { st.webkitMaskImage = st.maskImage = 'linear-gradient(#000,#000),linear-gradient(#000,#000)'; st.webkitMaskRepeat = st.maskRepeat = 'no-repeat'; st.webkitMaskComposite = 'xor'; st.maskComposite = 'exclude'; mascara = true; }
    st.webkitMaskSize = st.maskSize = '100% 100%,' + Math.round(w) + 'px ' + Math.round(h) + 'px';
    st.webkitMaskPosition = st.maskPosition = '0 0,' + Math.round(l) + 'px ' + Math.round(tp) + 'px';
  }
  function blanco(d) {
    if (!d.blanco) return null;
    for (const el of document.querySelectorAll(d.blanco)) { const r = el.getBoundingClientRect(); if (r.width > 60 && r.height > 60) return { el, r }; }
    return null;
  }
  function manoPx() { bot.g.updateMatrixWorld(true); bot.manoR.getWorldPosition(vM); return vM; }
  function actoFin() {
    A.tipo = null; E.orb = null; E.zObj = 0; sinMascara();
    if (U) { U.trofeo.visible = false; U.caos.visible = false; }
  }
  function posTour(d) {
    if (d.tipo === 'hero' && HERO) { const X = enHero(); return { ...X, h: Math.min(X.h, V.h * .5) }; }
    const h = V.movil ? Math.min(96, V.w * .25) : V.w < 1100 ? 120 : cl(V.h * .22, 140, 200);
    let x;
    if (V.movil) x = V.sl + 12 + h * .34;
    else { const mg = d.mg || 0; x = mg > h * .8 ? Math.max(mg / 2, h * .36 + 12) : h * .36 + 16; }
    let y = V.h - V.sb - (V.movil ? 16 : 26);
    for (const r of flotantes()) if (r.left < x + h * .42 && r.right > x - h * .42 && r.bottom > y - h - 12 && r.top < y + 4) y = Math.min(y, r.top - 8);
    return { x, y, h, cara: .55 };
  }
  function tourInicia(como) {
    if (!TOUR_OK || TR.on || !vivo) return;
    if (!U) {
      U = utileria(K, S); U.confeti.mat.uniforms.esc.value = part.mat.uniforms.esc.value;
      U.trofeo.visible = U.caos.visible = true;
      try { if (R.compileAsync) R.compileAsync(S, cam).then(() => { if (!A.tipo) { U.trofeo.visible = U.caos.visible = false; } }).catch(() => {}); } catch (e) {}
    }
    TR.pasos = PASOS.map(d => ({ ...d, el: document.querySelector(d.sel) })).filter(d => d.el && d.el.getBoundingClientRect().height > 0);
    if (!TR.pasos.length) return;
    TR.on = true; part.pts.visible = !LIVIANO;
    try { sessionStorage.setItem('hx-tour-inv', '1'); } catch (e) {}
    const he = document.documentElement; TR.sb = he.style.scrollBehavior; he.style.scrollBehavior = 'auto'; he.classList.add('hx-tour');
    globoOcultar();
    try { window.gtag && gtag('event', 'robot_tour_inicio', { pagina: PAG, origen: como }); } catch (er) {}
    tourPaso(0);
  }
  function tourPaso(i) {
    if (!TR.on) return;
    if (i >= TR.pasos.length) return tourFin('completo');
    TR.i = i; const d = TR.pasos[i];
    actoFin(); globoOcultar(); bot.pose('idle');
    if (d.mg == null) { const c = d.el.querySelector('.ctn,.container,.wrap,.inner,[class*="container"]') || d.el; d.mg = Math.max(0, c.getBoundingClientRect().left); }
    const ref = (d.alinea && document.querySelector(d.alinea)) || d.el, r = ref.getBoundingClientRect();
    const max = Math.max(0, document.documentElement.scrollHeight - V.h);
    let y = d.tipo === 'pie' ? max : d.tipo === 'hero' ? 0 : r.top + scrollY - V.nav - (d.alinea ? 28 : 14);
    TR.s0 = scrollY; TR.s1 = cl(Math.round(y), 0, max);
    TR.sd = cl(.45 + Math.abs(TR.s1 - TR.s0) / 2600, .55, 1.5); TR.t0 = t; TR.fase = 'scroll';
    E.posePara = -1;
  }
  function tourFin(como) {
    if (!TR.on) return;
    try { window.gtag && gtag('event', 'robot_tour_fin', { pagina: PAG, paso: TR.i + 1, de: TR.pasos.length, como }); } catch (er) {}
    TR.on = false; TR.fase = null; actoFin(); globoOcultar();
    const he = document.documentElement; he.style.scrollBehavior = TR.sb || ''; he.classList.remove('hx-tour');
    E.hCaja = Math.max(E.h, ALTO()); E.posePara = -1; bot.pose('idle');
  }
  function tourGlobo(d) {
    const n = TR.i + 1, N = TR.pasos.length, ult = n === N;
    const b = '<p>' + d.txt + '</p><div class="hx-bc"><span class="hx-bn">' + n + '/' + N + '</span>' +
      (ult ? '<a href="' + AGENDA + '">' + TX.cta + '</a><button type="button" class="hx-bx" data-hx="fin" aria-label="' + TX.fin + '" title="' + TX.fin + '">×</button>'
        : '<button type="button" class="hx-bs" data-hx="sig">' + TX.sig + '</button><button type="button" class="hx-bx" data-hx="x" aria-label="' + TX.salir + '" title="' + TX.salir + '">×</button>') +
      '</div>' + (d.dur ? '<span class="hx-bp" style="--dur:' + d.dur + 's"><i></i></span>' : '');
    globoMostrar('tour', b, true);
  }
  // salir del tour: Esc, rueda, arrastre táctil o teclas de scroll (el scroll automático no dispara estos eventos)
  const TECLAS = /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| |Spacebar)$/;
  addEventListener('keydown', e => { if (!TR.on) return; if (e.key === 'Escape' || e.key === 'Esc') tourFin('esc'); else if (TECLAS.test(e.key) && !(e.target && e.target.closest && e.target.closest('input,textarea,select,[contenteditable],.hx-burb'))) tourFin('teclado'); });
  addEventListener('wheel', () => { if (TR.on) tourFin('scroll'); }, { passive: true });
  addEventListener('touchmove', e => { if (TR.on && !(e.target && e.target.closest && e.target.closest('.hx-burb'))) tourFin('scroll'); }, { passive: true });
  if (btn) btn.addEventListener('click', () => tourInicia('robot'));

  function actos(d, llego, esc, X) {
    const ta = t - A.t0;
    if (!A.tipo && llego && d.acto && TR.fase === 'show' && t - TR.t1 > .15) {
      A.tipo = d.acto; A.t0 = t; A.tiros = 0; A.fin = 0; A.ap = 0; A.orb = false;
      if (d.acto === 'trofeo') { const m = manoPx(); U.confeti.rafaga(m.x, m.y + esc * .3, 0, V.movil ? 70 : 110, esc * .6, 110 * V.k); }
      if (d.acto === 'aterriza') { bot.pose('saluda', 2.6); jet.polvo(esc); }
    }
    if (!A.tipo) return;
    U.trofeo.visible = A.tipo === 'trofeo';
    if (U.trofeo.visible) {
      const m = manoPx();
      U.trofeo.scale.setScalar(esc * cl(ta / .35, .01, 1)); U.trofeo.position.set(m.x, m.y - .02 * esc, m.z + .03 * esc);
      U.trofeo.rotation.set(0, Math.sin(t * .8) * .3, Math.sin(t * 3) * .04);
      if (ta > 2.6 && !A.tiros) { A.tiros = 1; bot.pose('celebra', 1.1); setTimeout(() => A.tipo === 'trofeo' && bot.pose('trofeo'), 1200); }
    }
    if (A.tipo === 'caos') {
      if (!A.fin && ta > 3.4) { A.fin = t; bot.pose('celebra', 1.6); }
      const sal = A.fin ? cl((t - A.fin) / .6, 0, 1) : 0;
      A.ap = lerp(A.ap, 1, .08);
      const k = esc * (V.movil ? .72 : .9) * A.ap * (1 - ss(sal));
      U.caos.visible = k > esc * .02;
      if (U.caos.visible) {
        U.caos.position.copy(bot.g.position); U.caos.scale.setScalar(k); U.caos.rotation.y = t * .25;
        for (const m of U.vent) {
          const q = m.userData, a = q.a + t * q.v * (q.f > 5 ? 1 : -1), r = q.r * (1 + sal * 1.4);
          m.position.set(Math.cos(a) * r, q.y + .05 * Math.sin(t * 2.3 + q.f), Math.sin(a) * r);
          m.rotation.set(.3 * Math.sin(t * 1.3 + q.f), -a + Math.PI / 2 + .4 * Math.sin(t + q.f), .25 * Math.sin(t * 1.7 + q.f));
        }
      }
    } else U.caos.visible = false;
    if (A.tipo === 'energia') {
      const tiros = [.45, 1.35, 2.25];
      if (A.tiros < tiros.length && ta > tiros[A.tiros] - .2 && bot.st.pose !== 'lanza') bot.pose('lanza', .5);
      if (A.tiros < tiros.length && ta > tiros[A.tiros]) {
        A.tiros++;
        const b = blanco(d);
        if (b && b.r.bottom > V.nav && b.r.top < V.h) {
          const m = manoPx(), bx = cl(E.x < b.r.left ? b.r.left + 30 : E.x > b.r.right ? b.r.right - 30 : b.r.left + b.r.width / 2, 0, V.w), by = cl(b.r.top + b.r.height * (.3 + .2 * A.tiros), V.nav + 20, V.h - 20);
          const [gx, gy] = mundo(bx, by), dur = .42, n = V.movil ? 28 : 44;
          for (let i = 0; i < n; i++) { const u = Math.random() * .15; part.emite(lerp(m.x, gx, u), lerp(m.y, gy, u), m.z, (gx - m.x) / dur * (.85 + Math.random() * .3), (gy - m.y) / dur * (.85 + Math.random() * .3) + (Math.random() - .5) * esc * .6, 0, dur * (.9 + Math.random() * .3), (.05 + Math.random() * .05) * esc, 0, 2); }
          setTimeout(() => { try { b.el.animate([{ boxShadow: '0 0 0 0 rgba(250,80,0,0)' }, { boxShadow: '0 0 0 3px rgba(250,80,0,.55), 0 0 60px 8px rgba(250,80,0,.35)' }, { boxShadow: '0 0 0 0 rgba(250,80,0,0)' }], { duration: 900, easing: 'ease-out' }); } catch (e) {} }, dur * 1000);
        }
        if (A.tiros === 3) setTimeout(() => A.tipo === 'energia' && bot.pose('presenta', 2.5), 600);
      }
    }
    if (A.tipo === 'orbita' && !A.orb && ta > .4) {
      A.orb = true;
      const b = blanco(d);
      if (b && b.r.bottom > V.nav && b.r.top < V.h) {
        const cx = b.r.left + b.r.width / 2, rx = Math.max(40, Math.min(b.r.width / 2 + E.h * .42, cx - E.h * .25, V.w - cx - E.h * .25));
        const fila = !V.movil && b.el.parentElement && b.el.parentElement.children.length > 1 ? b.el.parentElement.getBoundingClientRect() : b.r;
        E.orb = { t0: t, dur: 3.4, cx, cy: cl(b.r.top + b.r.height / 2, V.nav + E.h, V.h - 20), rx, hh: E.h, a0: E.x > cx ? 0 : Math.PI, l: fila.left, tp: fila.top, w: fila.width, h: fila.height, X };
      }
    }
  }

  // ── invitación al tour (home): una vez por sesión, cuando ya acompaña en su esquina y el scroll se detuvo ──
  let invitado = true;
  try { invitado = !TOUR_OK || sessionStorage.getItem('hx-tour-inv') === '1'; } catch (e) { invitado = !TOUR_OK; }
  function invitar() {
    invitado = true; try { sessionStorage.setItem('hx-tour-inv', '1'); } catch (e) {}
    globoMostrar('invita', '<p>' + TX.invita + '</p><div class="hx-bc"><button type="button" class="hx-bs" data-hx="tour">' + TX.tour + '</button><button type="button" class="hx-bx" data-hx="cerrar" aria-label="' + TX.cerrar + '" title="' + TX.cerrar + '">×</button></div>', true);
    G.hasta = t + 9; G.sy = SY; bot.pose('saluda', 2);
  }

  let t = 0, prev = performance.now(), primero = true, fr = 0, vivo = true, lentos = 0, muestras = 0, LIVIANO = false;
  let enCurso = false;
  const reanudar = () => { if (vivo && !document.hidden && !enCurso) { enCurso = true; prev = performance.now(); requestAnimationFrame(loop); } };
  document.addEventListener('visibilitychange', reanudar);
  addEventListener('pageshow', e => { if (e.persisted) { primero = true; medir(); reanudar(); } });
  window.__hx = { E, bot, pag: PAG, V, B, perf: { lentos: 0, cuadros: 0, ms: [] }, tour: { inicia: () => tourInicia('api'), fin: () => tourFin('api'), estado: () => ({ on: TR.on, i: TR.i, fase: TR.fase, acto: A.tipo }) } };

  function apagar() { // el equipo no da: se va y el hero recupera su robot
    vivo = false; if (TR.on) tourFin('apagado'); burb.remove(); if (btn) btn.remove(); document.documentElement.classList.remove('hx-on');
    setTimeout(() => { cv.remove(); R.dispose(); }, 600);
    try { window.gtag && gtag('event', 'robot_apagado', { pagina: PAG }); } catch (er) {}
  }

  function loop(now) {
    if (!vivo || document.hidden) { enCurso = false; return; }
    const l0 = performance.now();
    const dtR = (now - prev) / 1000; prev = now;
    const dt = Math.min(.05, dtR); t += dt; fr++;
    // vigía de rendimiento (v16): cuenta con la página cargada, ignora cuadros > 250 ms (tareas de la página) y los escondidos
    if (fr > 30 && !E.escPrev && dtR < .25 && (document.readyState === 'complete' || t > 8)) { muestras++; window.__hx.perf.cuadros = muestras; if (dtR > .045) { lentos++; window.__hx.perf.lentos++; } }
    if (muestras === 180) {
      if (lentos > 90) {
        if (calidad > .75) calidad = .75;
        else if (calidad > .55) { calidad = .55; LIVIANO = true; part.limpia(); part.pts.visible = false; }
        else return apagar();
        B.w = -1; window.__hx.perf.calidad = calidad;
      }
      muestras = lentos = 0;
    }
    // velocidad del scroll (suavizada): inclinación, propulsores y mirada
    if (E.ultSY == null) E.ultSY = SY;
    if (SY !== E.ultSY) { E.tScroll = t; }
    const svR = TR.on ? 0 : cl((SY - E.ultSY) / Math.max(dtR, .008), -6000, 6000); E.ultSY = SY;
    E.sv = lerp(E.sv, svR, 1 - Math.exp(-dt * 9));
    const quieto = t - E.tScroll > .3;

    // ── destino ──
    let X, modo, d = null;
    if (TR.on) {
      d = TR.pasos[TR.i];
      if (TR.fase === 'scroll') {
        const v = (t - TR.t0) / TR.sd, y = Math.round(lerp(TR.s0, TR.s1, io(v)));
        if (Math.abs(scrollY - y) > 0) { try { scrollTo({ top: y, behavior: 'instant' }); } catch (e) { scrollTo(0, y); } SY = y; E.ultSY = y; }
        if (v >= 1) { TR.fase = 'show'; TR.t1 = t; TR.X = null; medirPagina(); tourGlobo(d); }
      } else if (TR.fase === 'show' && d.dur && t - TR.t1 > d.dur && !E.orb) tourPaso(TR.i + 1);
      if (TR.on) { d = TR.pasos[TR.i]; if (!TR.X || TR.fase === 'scroll') TR.X = posTour(d); X = TR.X; modo = 'tour'; }
    }
    if (!X) { const o = objetivo(); X = o; modo = o.modo; }
    if (primero) { E.x = X.x; E.y = X.y; E.h = X.h; E.vx = E.vy = E.vh = 0; E.yaw = X.cara; primero = false; E.modo = modo; }
    if (modo !== E.modo) { E.modo = modo; E.pin = false; E.hCaja = Math.max(E.h, X.h); }

    // ── movimiento: resorte críticamente amortiguado (inercia suave, sin rebote ni saltos) ──
    let tx = X.x, ty = X.y, th = X.h, fuerzaObj = 0;
    if (modo === 'rincon') ty += cl(-E.sv * .0055, -X.h * .16, X.h * .16);   // la página «lo arrastra» un poco al hacer scroll
    const ox = E.x, oy = E.y;
    if (E.orb) {
      const O = E.orb, v = cl((t - O.t0) / O.dur, 0, 1), e = io(v);
      const a = O.a0 + e * Math.PI * 2, k = ss(v / .16) * (1 - ss((v - .84) / .16));
      tx = lerp(X.x, O.cx + Math.cos(a) * O.rx, k); ty = lerp(X.y, O.cy + O.hh * .42 + Math.sin(a * 2) * O.hh * .08, k); th = X.h * lerp(1, .82, k);
      E.zObj = Math.sin(a) * 2.2 * k; fuerzaObj = .5 + .45 * k;
      E.x = tx; E.y = ty; E.vx = (E.x - ox) / Math.max(dt, 1e-3); E.vy = (E.y - oy) / Math.max(dt, 1e-3);
      if (E.z < -.25) conMascara(O.l, O.tp, O.w, O.h); else sinMascara();
      if (v >= 1) { E.orb = null; E.zObj = 0; sinMascara(); bot.pose('presenta', 2); }
    } else if (modo === 'hero' && E.pin) {
      // pegado al hero: viaja exactamente con la imagen (sin retraso ni propulsores)
      E.x = tx; E.y = ty; E.vx = E.vy = 0;
    } else {
      const w = modo === 'tour' ? 7.5 : modo === 'hero' ? 11 : 8.5, n = dt > .02 ? 2 : 1, h2 = dt / n;
      for (let i = 0; i < n; i++) {
        E.vx += (w * w * (tx - E.x) - 2 * w * E.vx) * h2; E.x += E.vx * h2;
        E.vy += (w * w * (ty - E.y) - 2 * w * E.vy) * h2; E.y += E.vy * h2;
      }
      if (modo === 'hero' && Math.hypot(tx - E.x, ty - E.y) < 2.5 && Math.abs(th - E.h) < 2) E.pin = true;
    }
    E.h = lerp(E.h, th, 1 - Math.exp(-dt * 7));
    const vel = Math.hypot(E.vx, E.vy);
    const asentado = vel < 4 && Math.abs(th - E.h) < 1;
    if (asentado && E.hCaja && !TR.on) E.hCaja = 0;
    if (!E.orb) fuerzaObj = cl(vel / (E.h * 4.5), 0, 1) + (modo === 'rincon' ? .35 * cl(Math.abs(E.sv) / 2500, 0, 1) : 0)
      + (TR.on && TR.fase === 'scroll' ? .45 * Math.sin(Math.PI * cl((t - TR.t0) / TR.sd, 0, 1)) : 0);   // en el tour «vuela» junto con la página
    E.fuerza = lerp(E.fuerza, cl(fuerzaObj, 0, 1), 1 - Math.exp(-dt * 10));
    E.z = lerp(E.z, E.zObj || 0, 1 - Math.exp(-dt * 12));

    // ── visibilidad: siempre a la vista; solo se esconde con el menú abierto o un modal ──
    const he = document.documentElement;
    let opT = 1;
    if (he.classList.contains('menu-open') || (!TR.on && document.body.style.overflow === 'hidden')) opT = 0;
    // encima de algo que se usa, con el scroll detenido: translúcido (no desaparece). Una revisión al detenerse y cada 1,5 s.
    if (!TR.on && modo === 'rincon' && asentado && quieto && (E.tChk < E.tScroll || t - E.tChk > 1.5)) { E.tChk = t; E.translucido = sobreInteractivo(); }
    if (TR.on || modo !== 'rincon') E.translucido = false;
    if (E.translucido && opT > .35) opT = .35;
    E.op = lerp(E.op, opT, 1 - Math.exp(-dt * (opT < E.op ? 14 : 8)));
    if (Math.abs(E.op - opT) < .01) E.op = opT;
    const opS = E.op < .995 ? E.op.toFixed(2) : '';
    if (opS !== E.opS) { E.opS = opS; cv.style.opacity = opS; }

    // ── pose y orientación ──
    if (E.fiesta > 0) { E.fiesta -= dt; }
    else if (TR.on) {
      if (TR.fase === 'show' && E.posePara !== TR.i && vel < 30 && !d.acto) { bot.pose(d.pose, d.pose === 'saluda' ? 2.4 : d.pose === 'celebra' ? 1.8 : 0); E.posePara = TR.i; }
      else if (TR.fase === 'show' && E.posePara !== TR.i && vel < 30 && d.acto && d.acto !== 'aterriza') { bot.pose(d.pose); E.posePara = TR.i; }
      else if (TR.fase === 'scroll' && bot.st.pose !== 'idle' && E.fuerza > .25) bot.pose('idle');
    } else {
      if (!E.saludo && t > .4) { E.saludo = true; bot.pose('saluda', 2.4); E.tPose = t; }
      // con el scroll detenido, la pose de la sección (sin utilería), a lo sumo cada 5 s
      if (quieto && asentado && t - E.tPose > 5 && E.fiesta <= 0 && bot.st.pose === 'idle') {
        const foco = SY + V.h * .5; let ps = null, k = -1;
        SECS.forEach((s, i) => { if (s[0] <= foco && s[1] > foco) { ps = s[2]; k = i; } });
        if (PIE != null && SY + V.h > PIE + 40) { ps = 'saluda'; k = 99; }
        if (ps && k !== E.secPose) { E.secPose = k; E.tPose = t; bot.pose(ps, ps === 'saluda' ? 2.2 : 1.8); }
      }
      if (E.fuerza > .45 && bot.st.pose !== 'idle' && !/saluda|celebra/.test(bot.st.pose)) bot.pose('idle');
    }
    E.tBot += dt;
    let yaw = X.cara;
    if (E.fuerza > .25 && Math.abs(E.vx) > 40) yaw = Math.sign(E.vx) * .7;
    E.yaw = lerp(E.yaw, yaw, 1 - Math.exp(-dt * 6));
    E.ax = lerp(E.ax || 0, (E.vx - (E.vxP || 0)) / Math.max(dt, 1e-3), 1 - Math.exp(-dt * 8)); E.vxP = E.vx;
    E.bank = lerp(E.bank, cl(-E.vx / 1500 - E.ax / 26000, -.45, .45) * (E.fuerza > .15 ? 1 : 0), 1 - Math.exp(-dt * 5));
    const tilt = cl(-E.vy / 3000, -.2, .25) + (modo === 'rincon' ? cl(E.sv / 9000, -.12, .12) : 0);
    E.tilt = lerp(E.tilt || 0, tilt, 1 - Math.exp(-dt * 6));
    bot.st.mira = V.movil || TACTIL ? -X.cara * .35 : cl((E.mouseX - E.x / V.w) * 1.4, -.6, .6);
    bot.st.miraY = modo === 'rincon' && Math.abs(E.sv) > 200 ? cl(E.sv / 3000, -.3, .3) : V.movil || TACTIL ? 0 : cl((E.mouseY - (E.y - E.h * .85) / V.h) * .6, -.3, .3);

    const [wx, wy] = mundo(E.x, E.y), esc = E.h * V.k;
    bot.g.position.set(wx, wy, E.z); bot.g.scale.setScalar(esc);
    bot.g.rotation.set(E.tilt, E.yaw, E.bank);
    bot.update(E.tBot, dt);
    // modo acompañante: solo las llamas (sin partículas ni luz: cuestan y la caja chica las recortaría)
    jet.paso(t, dt, E.fuerza, esc, { x: E.vx * V.k, y: -E.vy * V.k }, LIVIANO || !TR.on);
    if (TR.on && d) actos(d, vel < 25 && Math.abs(th - E.h) < 2, esc, X);

    // ── globo ──
    if (G.tipo === 'invita' && (t > G.hasta || Math.abs(SY - G.sy) > V.h * 1.2 || modo !== 'rincon')) globoOcultar();
    if (G.tipo === 'fiesta' && t > G.hasta) globoOcultar();
    if (!invitado && !TR.on && modo === 'rincon' && asentado && quieto && t > 3 && E.op > .9 && !G.tipo) invitar();
    if (G.tipo && E.op < .3) globoOcultar();
    globoUbicar();
    // botón del tour sobre el robot (solo home, a la vista y sin tapar algo que se usa)
    if (btn) {
      const on = !TR.on && E.op > .9 && !E.translucido;
      if (on !== E.btnOn) { E.btnOn = on; btn.classList.toggle('on', on); }
      if (on) {
        const bw = Math.round(E.h * .62), bh = Math.round(E.h * .95), bx = Math.round(E.x - bw / 2), by = Math.round(E.y - bh);
        if (bw !== E.bw) { E.bw = bw; btn.style.width = bw + 'px'; btn.style.height = bh + 'px'; }
        if (bx !== E.bbx || by !== E.bby) { E.bbx = bx; E.bby = by; btn.style.transform = 'translate3d(' + bx + 'px,' + by + 'px,0)'; }
      }
    }

    part.paso(dt);
    if (U) U.confeti.paso(dt, t, 3.4 * esc);
    // A la vista se dibuja SIEMPRE a la tasa del monitor (v13). Escondido (menú abierto) no se dibuja y el bucle va a ~9 Hz.
    const escondido = E.op < .01;
    const l1 = performance.now();
    if (escondido) { if (!E.limpio) { R.clear(); E.limpio = true; } }
    else {
      E.limpio = false;
      const full = TR.on || !!E.orb || (U && U.confeti.vivas() > 0);
      caja(full);
      R.render(S, cam);
    }
    { const pm = window.__hx.perf.ms; if (pm.length < 4000) pm.push([Math.round(l0), +(l1 - l0).toFixed(2), +(performance.now() - l1).toFixed(2), escondido ? 0 : 1]); }
    E.escPrev = escondido;
    if (escondido) setTimeout(() => requestAnimationFrame(loop), 110);
    else requestAnimationFrame(loop);
    if (E.alAparecer && !escondido) { E.alAparecer(); if (he.classList.contains('hx-on')) E.alAparecer = null; }
  }

  medir();
  { const X = objetivo(); E.x = X.x; E.y = X.y; E.h = X.h; E.modo = X.modo; primero = false; caja(false); }
  // calentamiento invisible (el lienzo sigue en opacidad 0 hasta «hx-on»): el primer dibujo sube todo a la GPU
  try { R.render(S, cam); } catch (e) {}
  mk('calienta');
  enCurso = true;
  let cuadrosVivos = 0;
  E.alAparecer = () => { if (++cuadrosVivos === 2) { document.documentElement.classList.add('hx-on'); mk('on'); if (TOUR_OK && /[?&]tour=1\b/.test(location.search)) setTimeout(() => tourInicia('url'), 900); } };
  requestAnimationFrame(n => { prev = n; loop(n); });
}

function cuandoListo(fn) {
  // arranca con la primera interacción o ~0,2-0,7 s después de que el DOM está listo (no espera el «load» completo)
  let ya = false; const go = () => { if (ya) return; ya = true; fn(); };
  ['scroll', 'pointerdown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, go, { once: true, passive: true }));
  const idle = () => setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 500 }) : go()), 200);
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', idle, { once: true }); else idle();
}

const APAGADO = new URLSearchParams(location.search).get('hx') === '0'; // ?hx=0 = la página sin el robot (comparar, soporte)
const SALE = !APAGADO && !REDUCE && !MODESTO && webglOk();
// v17: en /agenda-tu-demo lo primero es el calendario: three.js + la geometría (~500 KB) se piden tras «load» o la 1.ª interacción
const DIFERIDO = /agenda-tu-demo/.test(location.pathname);
function cuandoCargada(fn) {
  let ya = false; const go = () => { if (ya) return; ya = true; fn(); };
  ['scroll', 'pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(e => addEventListener(e, go, { once: true, passive: true }));
  const tras = () => setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : go()), 400);
  if (document.readyState === 'complete') tras(); else addEventListener('load', tras, { once: true });
  setTimeout(go, 9000);
}
const lanzar = () => cuandoListo(() => arrancar().catch(e => { console.warn('[hx] robot', e); document.documentElement.classList.remove('hx-on'); }));
if (SALE && DIFERIDO) cuandoCargada(() => { kit().catch(() => {}); lanzar(); });
else if (SALE) { kit().catch(() => {}); lanzar(); }
