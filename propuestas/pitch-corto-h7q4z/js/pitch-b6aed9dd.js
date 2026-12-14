// Hapee · Pitch corto animado — láminas, transiciones y coreografía del robot.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const Q = new URLSearchParams(location.search);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.get('rm') === '1';
const OFF = window.__OFF || null;
const html = document.documentElement;
const slides = $$('.s');
const N = slides.length;
const EASE = 'cubic-bezier(.16,.84,.24,1)';
let actual = -1, E = null, token = 0;

// ── modo celular vertical ──
function modo() {
  const port = innerWidth < 760 && innerHeight > innerWidth * 1.1;
  html.classList.toggle('port', port);
  return port;
}
let PORT = modo();
addEventListener('resize', () => { const p = PORT; PORT = modo(); if (p !== PORT && E) E.medir(); });
const U = () => PORT ? innerWidth / 980 : Math.min(innerWidth / 1920, innerHeight / 1080);

// ── carga de módulos (en la copia sin conexión vienen incrustados) ──
const blobs = {};
async function mod(nombre, url) {
  if (!OFF) return import(new URL(url, import.meta.url).href);
  if (!blobs[nombre]) {
    let src = OFF[nombre];
    if (nombre !== 'three') src = src.replace(/(['"])\.\.\/three\.module\.min\.js\1/g, JSON.stringify(blobs.three || ''));
    blobs[nombre] = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
  }
  return import(blobs[nombre]);
}

// ── texto: palabras con máscara ──
function partir(el) {
  const out = document.createDocumentFragment();
  for (const n of [...el.childNodes]) {
    if (n.nodeType === 3) {
      const partes = n.textContent.split(/(\s+)/);
      for (const p of partes) {
        if (!p) continue;
        if (/^\s+$/.test(p)) { out.appendChild(document.createTextNode(' ')); continue; }
        const w = document.createElement('span'); w.className = 'w'; const i = document.createElement('span'); i.textContent = p; w.appendChild(i); out.appendChild(w);
      }
    } else if (n.nodeType === 1) {
      if (n.hasAttribute('data-n')) { const w = document.createElement('span'); w.className = 'w'; const i = document.createElement('span'); i.appendChild(n); w.appendChild(i); out.appendChild(w); }
      else { partir(n); out.appendChild(n); }
    }
  }
  el.textContent = ''; el.appendChild(out);
}
$$('[data-a="w"]').forEach(partir);

// ── números que cuentan (formato chileno: 14.000 · 2,4) ──
const RX = /\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?/g;
$$('[data-n]').forEach(el => { el.dataset.fin = el.textContent; });
function fmt(v, molde) {
  const dec = molde.includes(',') ? molde.split(',')[1].length : 0;
  let s = v.toFixed(dec);
  let [e, d] = s.split('.');
  if (molde.includes('.')) e = e.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return d ? e + ',' + d : e;
}
function contar(el, retraso = 0) {
  const fin = el.dataset.fin;
  if (RM) { el.textContent = fin; return; }
  const nums = fin.match(RX) || [];
  const vals = nums.map(m => parseFloat(m.replace(/\./g, '').replace(',', '.')));
  const dur = 1500, t0 = performance.now() + retraso;
  el.textContent = fin.replace(RX, m => fmt(0, m));
  const tk = el._tk = (el._tk || 0) + 1;
  const paso = ahora => {
    if (el._tk !== tk) return;
    const u = cl((ahora - t0) / dur, 0, 1), e = u === 1 ? 1 : 1 - Math.pow(2, -10 * u);
    let i = 0; el.textContent = fin.replace(RX, m => fmt(vals[i++] * e, m));
    if (u < 1) requestAnimationFrame(paso); else el.textContent = fin;
  };
  requestAnimationFrame(paso);
}

// ── entradas y salidas ──
const px = v => v * U() + 'px';
function keyframes(tipo) {
  switch (tipo) {
    case 'k': return [{ clipPath: 'inset(0 100% 0 0)', opacity: 0, transform: `translateX(${px(-30)})` }, { clipPath: 'inset(0 0% 0 0)', opacity: 1, transform: 'none' }];
    case 'u': return [{ opacity: 0, transform: `translateY(${px(34)})`, filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }];
    case 'c': return [{ opacity: 0, transform: `perspective(1400px) translateY(${px(70)}) rotateX(-16deg) scale(.96)`, filter: 'blur(6px)' }, { opacity: 1, transform: 'perspective(1400px) none', filter: 'blur(0)' }];
    case 'g': return [{ opacity: 0, transform: `translate(${px(-18)},${px(8)}) skewX(-12deg)`, filter: 'blur(4px)' }, { opacity: .6, transform: `translate(${px(10)},0) skewX(8deg)`, offset: .45 }, { opacity: .9, transform: `translate(${px(-4)},0) skewX(-3deg)`, offset: .7 }, { opacity: 1, transform: 'none', filter: 'blur(0)' }];
    case 'r': return [{ clipPath: 'inset(0 100% 0 0 round 12px)', opacity: .2, transform: `translateX(${px(-40)})` }, { clipPath: 'inset(0 0% 0 0 round 12px)', opacity: 1, transform: 'none' }];
    case 'f': return [{ clipPath: 'inset(100% 0 0 0)', transform: `translateY(${px(40)})` }, { clipPath: 'inset(0% 0 0 0)', transform: 'none' }];
    case 'b': return [{ transform: 'scaleX(0)', transformOrigin: '0 50%', opacity: .4 }, { transform: 'scaleX(1)', transformOrigin: '0 50%', opacity: 1 }];
    case 'l': return [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }];
    case 't': return [{ clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% 0% -20% 0)' }];
    case 'p': return [{ opacity: 0, transform: `translateY(${px(30)}) scale(.86)`, filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }];
    default: return [{ opacity: 0 }, { opacity: 1 }];
  }
}
const DUR = { k: 700, u: 800, c: 950, g: 620, r: 700, f: 1250, b: 1000, l: 1500, t: 1300, p: 700, w: 900 };
const GAP = { k: 120, u: 90, c: 85, g: 55, r: 0, f: 110, b: 100, l: 120, t: 100, p: 50, w: 0 };
function entra(el, retraso = 0) {
  const tipo = el.dataset.a;
  el._entro = true;
  if (tipo === 'w') {
    const ws = $$('.w>span', el);
    ws.forEach((w, i) => w.animate([{ transform: 'translateY(108%) rotate(5deg)' }, { transform: 'none' }], { duration: RM ? 1 : DUR.w, delay: RM ? 0 : retraso + i * 55, easing: EASE, fill: 'both' }));
    $$('[data-n]', el).forEach(n => contar(n, retraso + 250));
    return ws.length * 55;
  }
  const a = el.animate(keyframes(tipo), { duration: RM ? 200 : DUR[tipo] || 800, delay: RM ? 0 : retraso, easing: tipo === 't' ? 'steps(28,end)' : EASE, fill: 'both' });
  if (tipo === 'b') { const br = $('.brillo', el); if (br) br.animate([{ transform: 'translateX(-120%)' }, { transform: 'translateX(120%)' }], { duration: 1300, delay: retraso + 700, easing: 'ease-in-out', fill: 'both' }); }
  if (tipo === 'f') { const im = $('img', el); if (im) im.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1.12)' }], { duration: 2200, delay: retraso, easing: EASE, fill: 'both' }); }
  // contadores dentro (salvo los que maneja el robot)
  if (!RM) $$('[data-n]', el).forEach(n => { if (!n.hasAttribute('data-esp') && !n.closest('[data-a="w"]')) contar(n, retraso + (tipo === 'c' ? 250 : 120)); });
  else $$('[data-n]', el).forEach(n => { n.textContent = n.dataset.fin; });
  return GAP[tipo] || 80;
}
function preparar(s) { // estado inicial oculto (antes de entrar)
  for (const el of $$('[data-a]', s)) {
    el.getAnimations().forEach(a => a.cancel()); $$('*', el).forEach(c => c.getAnimations().forEach(a => a.cancel()));
    el._entro = false;
    if (el.dataset.a === 'w') $$('.w>span', el).forEach(w => { w.style.transform = 'translateY(108%)'; });
    else el.style.opacity = '0';
    el.classList.remove('vis', 'luz');
  }
  $$('[data-n]', s).forEach(n => { n._tk = (n._tk || 0) + 1; n.textContent = n.dataset.fin.replace(RX, m => fmt(0, m)); });
}
function limpiarInline(s) { for (const el of $$('[data-a]', s)) { el.style.opacity = ''; if (el.dataset.a === 'w') $$('.w>span', el).forEach(w => { w.style.transform = ''; }); } }
function entrarLamina(s, base = 220) {
  limpiarInline(s);
  let t = base;
  for (const el of $$('[data-a]', s)) {
    if (el.hasAttribute('data-man')) { el.style.opacity = '0'; continue; }
    const d = +(el.dataset.d || 0);
    const g = entra(el, t + d);
    t += d + g;
    if (el.dataset.a === 'w') t += 120 + g * .35;
  }
}
function salirLamina(s) {
  const els = $$('[data-a]', s).filter(e => !e.closest('[data-a="w"]') || e.dataset.a === 'w');
  const dur = RM ? 150 : 420;
  els.forEach((el, i) => {
    el.getAnimations().forEach(a => a.cancel());
    el.animate([{ opacity: el.style.opacity === '0' ? 0 : 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: `translateY(${px(-26)})`, filter: 'blur(6px)' }], { duration: dur, delay: RM ? 0 : Math.min(i * 10, 220), easing: 'cubic-bezier(.5,0,.75,0)', fill: 'both' });
  });
  return dur + (RM ? 0 : 220);
}

// ── fondos: el nuevo se abre como un círculo desde el robot ──
const fondos = $('#fondos');
let fondoTipo = 'o';
function fondo(tipo, origen) {
  if (tipo === fondoTipo && fondos.children.length) return;
  fondoTipo = tipo;
  const d = document.createElement('div'); d.className = 'bg ' + tipo; d.innerHTML = '<div class="gl"></div>';
  fondos.appendChild(d);
  const st = $('#stage').getBoundingClientRect();
  const [x, y] = origen || [st.width * .75, st.height * .5];
  const ox = x - st.left, oy = y - st.top;
  if (RM) { d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'both' }).finished.then(() => limpiaFondos(d)); return; }
  d.animate([{ clipPath: `circle(0% at ${ox}px ${oy}px)` }, { clipPath: `circle(150% at ${ox}px ${oy}px)` }], { duration: 1300, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'both' }).finished.then(() => limpiaFondos(d)).catch(() => {});
}
function limpiaFondos(d) { for (const c of [...fondos.children]) if (c !== d && fondos.lastElementChild !== c) c.remove(); d.getAnimations().forEach(a => a.commitStyles && (a.commitStyles(), a.cancel())); d.style.clipPath = ''; }

// ── robot: utilidades de coreografía ──
const vivo = tk => tk === token;
const espera = (ms, tk) => new Promise(r => setTimeout(r, RM ? Math.min(ms, 120) : ms)).then(() => { if (!vivo(tk)) throw 0; });
function ancla(el, o = {}) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2 + (o.dx || 0), y: r.bottom + (o.dy || 0), h: (o.h != null ? o.h * U() : r.height * (o.k || .96)), z: o.z || 0, el: o.libre ? null : el, k: o.k || .96, dx: o.dx || 0, dy: o.dy || 0 };
}
const botDe = s => $('[data-bot]', s);
async function ir(dest, o = {}, tk) {
  if (!E) return;
  if (PORT && !o.siempre) { o = { ...o }; }
  await E.ir(dest, o);
  if (!vivo(tk)) throw 0;
}
function arriba(el, o = {}) { // punto sobre el borde superior de un elemento
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width * (o.fx != null ? o.fx : .5), y: r.top + (o.dy || 0), h: (o.h || 150) * U(), z: o.z || 0 };
}
function chispasEn(el, n = 36) { if (!E || RM) return; const r = el.getBoundingClientRect(); E.chispas(r.left + r.width / 2, r.top + r.height / 2, n); }
function utilFuera() { if (!E) return; for (const u of ['caos', 'iconos', 'plataforma', 'monedas', 'trofeo']) E.util(u, false); E.M.giro = 0; E.M.fzBase = null; E.U.plataforma.userData.fija = null; }
function visible(el) { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }

// coreografías por lámina (índice 0..17)
const C = [];
C[0] = async (s, tk, primera) => {
  if (!E) return;
  const a = ancla(botDe(s));
  if (primera && !RM) { E.colocar({ x: innerWidth + 260, y: innerHeight + 520, h: a.h * 1.4, z: 1.5 }); }
  await ir(a, { dur: primera ? 2.2 : 1.4, arco: primera ? 1.6 : undefined, zArc: primera ? 1.8 : .6, pose: 'saluda' }, tk);
  await espera(6000, tk); E.pose('saluda', 2.6);
  for (;;) { await espera(9000, tk); E.pose('saluda', 2.6); }
};
C[1] = async (s, tk) => {
  if (!E) return;
  E.util('caos', true);
  await ir(ancla(botDe(s)), { pose: 'cabeza', zArc: .5 }, tk);
  E.pose('cabeza');
};
C[2] = async (s, tk) => {
  if (!E) return;
  const a = ancla(botDe(s));
  E.U.plataforma.userData.fija = E.destino(a);
  E.util('plataforma', true); E.util('iconos', true);
  await ir(a, { pose: 'presenta' }, tk);
  await espera(2200, tk);
  if (PORT) return;
  const st = $('#st24', s), r = st.getBoundingClientRect();
  await E.orbitar({ x: r.left, y: r.top, w: r.width, h: r.height }, { vueltas: 1, dur: 3, rz: 2.4, alto: 150 * U(), margen: 70 * U() });
  if (!vivo(tk)) return;
  chispasEn(st, 50);
  await ir(ancla(botDe(s)), { pose: 'presenta' }, tk);
};
C[3] = async (s, tk) => {
  const filas = $$('.mods>div', s);
  filas.forEach(f => f.setAttribute('data-man', ''));
  const a = E ? ancla(botDe(s)) : null;
  if (E) await ir(a, { pose: 'idle' }, tk).catch(e => { throw e; });
  else await espera(500, tk);
  for (let i = 0; i < filas.length; i += 2) {
    const par = filas.slice(i, i + 2);
    if (E) E.pose('lanza', .55);
    await espera(160, tk);
    if (E && !RM) { const r = par[par.length - 1].getBoundingClientRect(); E.rayo(r.left + r.width * .5, r.top + r.height / 2); }
    await espera(220, tk);
    par.forEach(f => { f.style.opacity = ''; entra(f, 0); f.classList.add('luz'); setTimeout(() => f.classList.remove('luz'), 900); });
    await espera(260, tk);
  }
  if (E) E.pose('presenta', 2.5);
};
C[4] = async (s, tk) => {
  const w = $('#armw .w>span', s), antes = $('#antes', s), ahora = $('#ahora', s);
  const lis = $$('.ahora li', s); lis.forEach(l => l.setAttribute('data-man', ''));
  w.textContent = 'CRM.'; w.style.color = '#fff';
  if (E) await ir(arriba(antes, { fx: .88, h: 170 }), { pose: 'triste' }, tk);
  else await espera(600, tk);
  await espera(900, tk);
  // CRM → ARM
  const des = 'ARM.', ch = 'ACRMÆ#%·';
  for (let k = 0; k < 9; k++) { w.textContent = des.split('').map((c, j) => k > 5 + j * .6 ? c : ch[(Math.random() * ch.length) | 0]).join(''); await espera(55, tk); }
  w.textContent = des; w.style.color = '';
  w.animate([{ textShadow: '0 0 40px rgba(255,120,40,.9)' }, { textShadow: '0 0 0 rgba(255,120,40,0)' }], { duration: 1200, easing: 'ease-out' });
  if (E) await ir(arriba(ahora, { fx: .9, h: 190 }), { pose: 'celebra', zArc: 1.2, arco: 1.4 }, tk);
  ahora.classList.add('vis'); chispasEn(ahora, 60);
  for (const l of lis) { l.style.opacity = ''; entra(l, 0); await espera(260, tk); }
  if (E) { E.pose('presenta', 2); }
};
C[5] = async (s, tk) => {
  if (!E) return;
  const a = ancla(botDe(s));
  await ir(a, {}, tk);
  await espera(1300, tk);
  if (PORT) return;
  for (const c of $$('[data-hop]', s)) {
    await ir(arriba(c, { fx: .86, h: 120, dy: 4 }), { dur: .5, arco: .25, pose: 'apunta' }, tk);
    c.classList.add('vis'); chispasEn(c, 28);
    await espera(140, tk);
  }
  await ir(ancla(botDe(s)), { pose: 'presenta', zArc: .6 }, tk);
};
C[6] = async (s, tk) => {
  if (!E) return;
  await ir(ancla(botDe(s)), {}, tk);
  await espera(1500, tk);
  if (PORT) return;
  const hl = $('#hl7', s), r = hl.getBoundingClientRect();
  await E.orbitar({ x: r.left, y: r.top, w: r.width, h: r.height }, { vueltas: 1.25, dur: 3.4, rz: 3, alto: 170 * U(), margen: 60 * U() });
  if (!vivo(tk)) return;
  hl.classList.add('vis'); chispasEn(hl, 60);
  await ir(ancla(botDe(s)), { pose: 'celebra' }, tk);
  E.pose('celebra', 1.4);
};
C[7] = async (s, tk) => {
  if (!E) return;
  if (!PORT) {
    const g = $('.gal', s).getBoundingClientRect();
    await ir({ x: g.left + g.width * .5, y: g.top + g.height * .62, h: 230 * U(), z: 1.2 }, { dur: 1.1 }, tk);
  }
  await ir(ancla(botDe(s)), { pose: 'piensa' }, tk);
  await espera(2200, tk); E.pose('saluda', 2.4);
};
C[8] = async (s, tk) => {
  const nums = $$('.cuatro .num', s);
  if (E && !PORT) {
    const cards = $$('[data-hop]', s);
    await espera(700, tk);
    for (const c of cards) {
      await ir(arriba(c, { fx: .82, h: 130, dy: 4 }), { dur: .55, arco: .3, pose: 'apunta' }, tk);
      chispasEn(c, 30); contar($('.num', c), 0);
      await espera(150, tk);
    }
  } else { await espera(900, tk); nums.forEach((n, i) => contar(n, i * 180)); }
  if (!E) return;
  E.util('trofeo', true);
  await ir(ancla(botDe(s)), { pose: 'trofeo' }, tk);
  if (!RM) { const [x, y] = E.robotPantalla(); E.rafaga(x, y - 60, 140, 1); }
  for (;;) { await espera(7000, tk); E.pose('celebra', 1.2); await espera(1300, tk); E.pose('trofeo'); }
};
C[9] = async (s, tk) => {
  if (!E) return;
  await ir(ancla(botDe(s)), { pose: 'habla' }, tk);
  await espera(2000, tk);
  if (PORT) return;
  const gd = $('#gd', s), r = gd.getBoundingClientRect();
  await E.orbitar({ x: r.left, y: r.top, w: r.width, h: r.height }, { vueltas: 1, dur: 2.8, rz: 2.4, alto: 150 * U(), margen: 60 * U() });
  if (!vivo(tk)) return;
  chispasEn(gd, 50);
  await ir(ancla(botDe(s)), { pose: 'presenta' }, tk);
};
C[10] = async (s, tk) => {
  if (!E) return;
  await ir(ancla(botDe(s)), {}, tk);
  await espera(1600, tk);
  if (PORT) return;
  for (const p of $$('[data-hop]', s)) {
    await ir(arriba($('figure', p), { fx: .5, h: 96, dy: 6 }), { dur: .38, arco: .2, pose: 'apunta' }, tk);
    chispasEn($('figure', p), 22);
  }
  const sum = $('#sum11', s);
  await ir(arriba(sum, { fx: .93, h: 150, dy: 6 }), { dur: .7, pose: 'celebra' }, tk);
  chispasEn(sum, 40);
  await espera(1200, tk);
  await ir(ancla(botDe(s)), { pose: 'saluda' }, tk);
};
C[11] = async (s, tk) => {
  const cards = $$('.cinco .card', s);
  cards.forEach(c => c.setAttribute('data-man', ''));
  if (E && !PORT) {
    await espera(900, tk);
    for (const c of cards) {
      await ir(arriba(c, { fx: .5, h: 130, dy: -30 }), { dur: .6, arco: .3 }, tk);
      c.style.opacity = ''; entra(c, 0); chispasEn(c, 26);
      await espera(330, tk);
    }
    E.M.fzBase = 1;
    await ir(ancla(botDe(s)), { pose: 'celebra', zArc: 1.2, arco: 1.2 }, tk);
    E.pose('celebra', 1.6);
    await espera(1500, tk); E.M.fzBase = null;
  } else {
    if (E) await ir(ancla(botDe(s)), {}, tk); else await espera(700, tk);
    for (const c of cards) { c.style.opacity = ''; entra(c, 0); await espera(160, tk); }
  }
};
C[12] = async (s, tk) => {
  if (!E) return;
  E.util('trofeo', true);
  await ir(ancla(botDe(s)), { pose: 'trofeo', zArc: .8 }, tk);
  if (!RM) { const f = $('.foto13', s).getBoundingClientRect(); E.rafaga(f.left + f.width * .5, f.top + 30, 160, 1.1); }
  for (;;) { await espera(6500, tk); E.pose('celebra', 1.2); await espera(1300, tk); E.pose('trofeo'); }
};
C[13] = async (s, tk) => {
  if (!E) return;
  await ir(ancla(botDe(s)), { pose: 'celebra' }, tk);
  E.pose('celebra', 1.8);
  if (!RM) { const [x, y] = E.robotPantalla(); E.rafaga(x, y - 80, 130, 1); await espera(900, tk); E.rafaga(x - 140, y - 40, 90, .8); }
  await espera(2000, tk); E.pose('presenta', 2.5);
};
// 15 · crecimiento del MRR: las barras suben mes a mes y el robot salta de una a otra
C[14] = async (s, tk) => {
  const svg = $('.mrr svg', s), grupos = $$('.mb', s), ads = $('#ads', s), kp = $$('.kmrr .card', s);
  grupos.forEach(g => { g.classList.remove('fin'); $('.br', g).style.transform = 'scaleY(0)'; $('.vl', g).style.opacity = '0'; });
  ads.style.opacity = '0';
  const sobre = g => { // pies del robot sobre la etiqueta de la barra (px de viewport)
    const r = svg.getBoundingClientRect(), k = r.width / 1030;
    return { x: r.left + +g.dataset.cx * k, y: r.top + (+g.dataset.top - 62) * k, h: (PORT ? 0 : 150) * U(), z: 0 };
  };
  const crece = (g, d = 0) => {
    const br = $('.br', g), vl = $('.vl', g);
    br.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: RM ? 1 : 900, delay: RM ? 0 : d, easing: EASE, fill: 'forwards' }).finished.then(() => { br.style.transform = ''; }).catch(() => {});
    vl.style.opacity = ''; vl.animate([{ opacity: 0, transform: `translateY(${px(14)})` }, { opacity: 1, transform: 'none' }], { duration: RM ? 1 : 600, delay: RM ? 0 : d + 300, easing: EASE, fill: 'both' });
    contar(vl, d + 200);
  };
  const marcaAds = () => { ads.style.opacity = ''; if (!RM) ads.animate([{ opacity: 0, transform: `translateY(${px(-20)})` }, { opacity: 1, transform: 'none' }], { duration: 700, easing: EASE, fill: 'both' }); };
  const kpis = async () => { for (const c of kp) { c.style.opacity = ''; entra(c, 0); await espera(240, tk); } };
  await espera(RM ? 0 : 1100, tk);
  if (!E || PORT || RM) {
    if (E) ir(ancla(botDe(s)), { pose: 'presenta' }, tk).catch(() => {});
    for (let i = 0; i < grupos.length; i++) { if (i === 2) { marcaAds(); await espera(350, tk); } crece(grupos[i]); await espera(330, tk); }
    grupos[grupos.length - 1].classList.add('fin');
    await kpis();
    return;
  }
  for (let i = 0; i < grupos.length; i++) {
    const g = grupos[i];
    if (i === 2) { // hito: entran los ads
      const r = $('rect', ads).getBoundingClientRect();
      E.pose('lanza', .6); await espera(160, tk);
      E.rayo(r.left + r.width / 2, r.top + r.height / 2);
      await espera(240, tk); marcaAds(); chispasEn($('rect', ads), 34);
      await espera(420, tk);
    }
    crece(g);
    await espera(240, tk);
    const ult = i === grupos.length - 1;
    await ir(ult ? ancla(botDe(s)) : sobre(g), { dur: ult ? .9 : .55, arco: ult ? .6 : .3, zArc: ult ? 1 : 0, pose: ult ? 'celebra' : 'apunta' }, tk);
    chispasEn($('.vl', g), ult ? 60 : 24);
    await espera(ult ? 0 : 120, tk);
  }
  grupos[grupos.length - 1].classList.add('fin');
  E.pose('celebra', 1.8);
  { const [x, y] = E.robotPantalla(); E.rafaga(x, y - 60, 150, 1.1); }
  await kpis();
  for (;;) { await espera(7000, tk); E.pose('celebra', 1.4); }
};
C[15] = async (s, tk) => {
  if (!E) return;
  await ir(ancla(botDe(s)), { pose: 'apunta' }, tk);
  E.pose('apunta', 1.2);
  await espera(500, tk);
  E.util('monedas', true);
  await espera(2600, tk); E.pose('celebra', 1.2);
};
C[16] = async (s, tk) => {
  if (!E) return;
  await ir(ancla(botDe(s)), { pose: 'saluda' }, tk);
  E.M.giro = .45;
  for (;;) { await espera(8000, tk); E.pose('saluda', 2.4); }
};
C[17] = async (s, tk) => {
  // dona de uso de fondos
  $$('.seg', s).forEach(c => { c.setAttribute('stroke-dasharray', '0 100'); });
  const dona = async () => {
    await espera(1500, tk);
    for (const c of $$('.seg', s)) {
      const v = +c.dataset.v, o = +c.dataset.o, t0 = performance.now(), dur = RM ? 1 : 900;
      c.setAttribute('stroke-dashoffset', String(-o));
      await new Promise(res => { const f = n => { const u = cl((n - t0) / dur, 0, 1), e = 1 - Math.pow(1 - u, 3); c.setAttribute('stroke-dasharray', (v * e).toFixed(2) + ' 100'); if (u < 1 && vivo(tk)) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    }
  };
  dona().catch(() => {});
  if (!E) return;
  await ir(ancla(botDe(s)), { pose: 'presenta' }, tk);
  E.M.giro = -.5;
  await espera(1400, tk); E.pose('apunta', 1.6);
  await espera(3200, tk);
  // aterriza en el cierre
  E.M.giro = 0;
  const c = $('.cierre', s);
  if (PORT) { E.pose('saluda', 2.6); return; }
  const r = c.getBoundingClientRect(), b = botDe(s).getBoundingClientRect();
  await ir({ x: b.left + b.width / 2 + 40 * U(), y: r.top, h: 340 * U() }, { pose: 'saluda', aterriza: true, dur: 1.3, arco: .5 }, tk);
  E.pose('saluda', 2.6);
  for (;;) { await espera(8000, tk); E.pose('saluda', 2.4); }
};

// ── navegación ──
const numA = $('#numA'), barra = $('#barra');
$('#numT').textContent = '/ ' + N;
async function ir_a(i, o = {}) {
  i = cl(i, 0, N - 1);
  if (i === actual && !o.forzar) return;
  const prev = actual, s = slides[i], tk = ++token;
  // salida
  if (prev >= 0) {
    const sp = slides[prev];
    const d = salirLamina(sp);
    setTimeout(() => { if (actual !== prev) sp.classList.remove('on'); }, d);
  }
  actual = i;
  preparar(s);
  if (PORT) s.scrollTop = 0;
  s.classList.add('on');
  $('#stage').classList.toggle('portada', i === 0);
  numA.textContent = String(i + 1).padStart(2, '0');
  if (!RM) numA.animate([{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: EASE });
  barra.style.transform = `scaleX(${(i + 1) / N})`;
  history.replaceState(null, '', '#' + (i + 1));
  utilFuera();
  if (E) { E.M.ancla = null; E.st && E.pose('idle'); }
  // fondo: se abre desde donde está el robot
  const origen = E && !PORT ? E.robotPantalla() : null;
  fondo(s.dataset.bg, origen);
  entrarLamina(s, prev < 0 ? 400 : RM ? 0 : 260);
  if (E) E.brasas(s.dataset.bg === 'n' ? .8 : .45);
  try { await C[i](s, tk, prev < 0); } catch (e) { if (e !== 0) console.warn(e); }
}
const sig = () => ir_a(actual + 1), ant = () => ir_a(actual - 1);
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); sig(); ayudaFuera(); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); ant(); ayudaFuera(); }
  else if (k === 'Home') ir_a(0); else if (k === 'End') ir_a(N - 1);
  else if (k === 'f' || k === 'F') { if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); }
});
$('#stage').addEventListener('click', e => {
  if (PORT || e.target.closest('a')) return;
  const r = $('#stage').getBoundingClientRect();
  if (e.clientX - r.left < r.width * .28) ant(); else sig();
  ayudaFuera();
});
$('#sig').addEventListener('click', sig); $('#ant').addEventListener('click', ant);
let tx = 0, ty = 0, tt = 0;
addEventListener('touchstart', e => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY; tt = Date.now(); }, { passive: true });
addEventListener('touchend', e => {
  const t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3 && Date.now() - tt < 900) { dx < 0 ? sig() : ant(); ayudaFuera(); }
}, { passive: true });
let ayudaT = setTimeout(ayudaFuera, 7000);
function ayudaFuera() { clearTimeout(ayudaT); $('#ayuda').classList.add('off'); }
if (Q.get('shot')) ayudaFuera();

// parallax con el puntero
if (!RM) addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  const mx = (e.clientX / innerWidth - .5) * 2, my = (e.clientY / innerHeight - .5) * 2;
  const st = $('#stage').style; st.setProperty('--mx', mx.toFixed(3)); st.setProperty('--my', my.toFixed(3));
  if (E) { E.V.px = mx; E.V.py = my; const [rx, ry] = E.robotPantalla(); E.M.miraObj = cl((e.clientX - rx) / innerWidth * 1.6, -.7, .7); E.M.miraYObj = cl((e.clientY - ry) / innerHeight * .8, -.35, .35); }
});

// ── arranque ──
const barraCarga = $('#carga i');
async function arrancar() {
  const imgs = $$('img').map(i => i.currentSrc || i.src).filter(Boolean);
  let hechos = 0; const total = imgs.length + 3;
  const avance = () => { hechos++; barraCarga.style.width = Math.round(hechos / total * 100) + '%'; };
  const precarga = Promise.all(imgs.map(src => new Promise(r => { const im = new Image(); im.onload = im.onerror = () => { avance(); r(); }; im.src = src; })));
  let escena = null;
  const webgl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
  if (webgl && Q.get('bot') !== '0') {
    try {
      if (OFF) { window.__HX_GEO = OFF.geo; window.__HX_FONT = OFF.font; }
      else { window.__HX_GEO = new URL('robot/geo-3ed61566af.bin', import.meta.url).href; window.__HX_FONT = new URL('../fonts/poppins-600.woff2', import.meta.url).href; }
      const THREE = await mod('three', './three/three.module.min.js'); avance();
      const [{ RoundedBoxGeometry }, { RoomEnvironment }, { load }, { crearEscena }] = await Promise.all([
        mod('rbg', './three/addons/RoundedBoxGeometry.js'), mod('renv', './three/addons/RoomEnvironment.js'), mod('robot', './robot/robot-9c647395.js'), mod('escena', './escena-6898e349.js')]);
      avance();
      escena = await crearEscena({ THREE, RoundedBoxGeometry, RoomEnvironment, load }, $('#gl'), { preserve: !!Q.get('shot') });
      escena.V.reduce = RM;
      escena.onDetras = d => $('#gl').classList.toggle('detras', d);
      avance();
    } catch (e) { console.warn('robot 3D no disponible', e); escena = null; }
  }
  await precarga;
  await document.fonts.ready;
  E = escena;
  window.__pitch = { E, ir: n => ir_a(n - 1), get actual() { return actual + 1; }, listo: true };
  $('#carga').classList.add('off');
  const h = parseInt((location.hash || '').slice(1) || Q.get('s') || '1', 10);
  ir_a((h || 1) - 1);
}
// copia sin conexión: three.js se inyecta primero para que los addons lo importen por blob
if (OFF) { blobs.three = URL.createObjectURL(new Blob([OFF.three], { type: 'text/javascript' })); }
arrancar();
