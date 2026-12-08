/* Vía by Hapee · kick-off — agentes 3D.
   Un solo WebGLRenderer y UN solo robot (copia de /js/robot/robot.js de hapee.ai) para todas
   las vistas [data-bot]: cada cuadro se dibuja con el color, la pantalla y la pose de cada
   agente y se copia al <canvas> 2D de su vista (mismo método que el robot del home).
   Atributos de cada vista:
     data-bot="full|bust"   encuadre
     data-c1 / data-c2      colores de acento (naranjo y rosado del robot original)
     data-pant              texto corto de la pantalla del pecho
     data-estado            espera | escucha | piensa | habla | saluda | alerta | ok  (lo cambia la página)
     data-yaw / data-mira   giro del cuerpo / de la cabeza (radianes)                        */
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0';

export async function iniciar(urlRobot) {
  const THREE = await import(`${CDN}/+esm`);
  const [{ RoundedBoxGeometry }, { RoomEnvironment }, { load }] = await Promise.all([
    import(`${CDN}/examples/jsm/geometries/RoundedBoxGeometry.js/+esm`),
    import(`${CDN}/examples/jsm/environments/RoomEnvironment.js/+esm`),
    import(urlRobot)
  ]);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setScissorTest(true);
  const src = renderer.domElement;
  let perdido = false;
  src.addEventListener('webglcontextlost', e => { e.preventDefault(); perdido = true; document.documentElement.classList.add('sin3d'); });

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  pm.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffb48a, 1.2); rim.position.set(-3, 2, -3); scene.add(rim);

  const bot = await load(THREE, { RoundedBoxGeometry });
  const { head, torso } = bot.parts;
  const screenMat = bot.screen.material;
  const tw = bot.screen.texture.image.width, th = bot.screen.texture.image.height;

  // materiales de acento del robot original
  let mO = null, mP = null;
  bot.root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (!m || !m.color) continue;
      const h = m.color.getHexString();
      if (h === 'ec5a00') mO = m; else if (h === 'cc0a5a') mP = m;
    }
  });

  // encuadre (igual que robot-view.js)
  const root = bot.root, box = new THREE.Box3();
  for (const [t, w] of [[0, 0], [.3, 1], [.55, 1], [.8, 1], [1.1, 0]]) { bot.animate(t, { wave: w }); root.updateMatrixWorld(true); box.union(new THREE.Box3().setFromObject(root, true)); }
  bot.animate(0, { wave: 0 }); root.updateMatrixWorld(true);
  const restBox = new THREE.Box3().setFromObject(root, true);
  const rest = restBox.getCenter(new THREE.Vector3());
  const ctr = box.getCenter(new THREE.Vector3()).setX(rest.x).setZ(rest.z);
  const size = new THREE.Vector3(2 * Math.max(box.max.x - rest.x, rest.x - box.min.x), box.max.y - box.min.y, 2 * Math.max(box.max.z - rest.z, rest.z - box.min.z));
  const restH = restBox.max.y - restBox.min.y, restTop = restBox.max.y - ctr.y;
  const off = new THREE.Group(); off.add(root); off.position.sub(ctr);
  const spin = new THREE.Group(); spin.add(off); scene.add(spin);

  function encuadrar(v) {
    const cam = v.cam, tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    cam.aspect = v.w / v.h;
    if (v.fit === 'bust') {
      const fh = restH * .66, cy = restTop - fh * .52;
      const dist = Math.max((fh / 2) / tanV, (fh * .56) / (tanV * cam.aspect)) * 1.04 + size.z / 2;
      cam.position.set(0, cy + restH * .03, dist); cam.lookAt(0, cy, 0);
    } else {
      const dist = Math.max((size.y / 2) / tanV, (size.x / 2) / (tanV * cam.aspect)) * 1.06 + size.z / 2;
      cam.position.set(0, size.y * .04, dist); cam.lookAt(0, size.y * .02, 0);
    }
    cam.updateProjectionMatrix();
  }

  // pantalla del pecho propia de cada agente (lienzo chico: barato de re-subir)
  const PW = 512, PH = Math.round(PW * th / tw);
  function pantalla(v) {
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
    const g = cv.getContext('2d');
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    let last = -1, modo = '';
    const fondo = (k) => {
      const lg = g.createLinearGradient(0, 0, PW, PH);
      lg.addColorStop(0, v.s1); lg.addColorStop(1, v.s2);
      g.fillStyle = lg; g.fillRect(0, 0, PW, PH);
      const rg = g.createRadialGradient(PW * .2, PH * .1, 0, PW * .2, PH * .1, PW * .8);
      rg.addColorStop(0, `rgba(255,255,255,${.28 + k})`); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, PW, PH);
    };
    const texto = (s, y, esc = 1) => {
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let fs = PH * .42 * esc; g.font = `800 ${fs}px PJ, system-ui, sans-serif`;
      const w = g.measureText(s).width; if (w > PW * .8) { fs *= PW * .8 / w; g.font = `800 ${fs}px PJ, system-ui, sans-serif`; }
      g.fillText(s, PW / 2, y);
    };
    const pill = (x, y, w, h) => { const r = Math.min(w, h) / 2; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); };
    function draw(t, m) {
      if (m === 'alerta') {
        const on = Math.sin(t * 10) > 0;
        g.fillStyle = on ? '#ffffff' : '#ffd3c2'; g.fillRect(0, 0, PW, PH);
        g.fillStyle = '#E0262F'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${PH * .7}px PJ, system-ui, sans-serif`; g.fillText('!', PW / 2, PH * .54);
      } else {
        fondo(m === 'habla' ? .1 * Math.abs(Math.sin(t * 6)) : 0);
        g.fillStyle = '#fff';
        if (m === 'piensa') {
          for (let i = 0; i < 3; i++) { const ph = Math.max(0, Math.sin(t * 6 - i * .9)); g.globalAlpha = .55 + .45 * ph; g.beginPath(); g.arc(PW * (.3 + .2 * i), PH * (.54 - .1 * ph), PW * .07, 0, 7); g.fill(); }
          g.globalAlpha = 1;
        } else if (m === 'habla') {
          texto(v.pant, PH * .36, .62);
          const n = 7, bw = PW * .055, gap = PW * .035, x0 = PW / 2 - (n * bw + (n - 1) * gap) / 2;
          for (let i = 0; i < n; i++) { const k = .35 + .65 * Math.abs(Math.sin(t * 7.3 + i * 1.7)), h = PH * (.06 + .26 * k); pill(x0 + i * (bw + gap), PH * .74 - h / 2, bw, Math.max(bw, h)); }
        } else if (m === 'espera') {
          // radar: escucha el registro del Centro de Control
          const cx = PW / 2, cy = PH * .52;
          for (let i = 0; i < 3; i++) { const k = ((t * .55 + i / 3) % 1); g.strokeStyle = `rgba(255,255,255,${(1 - k) * .9})`; g.lineWidth = PW * .018; g.beginPath(); g.arc(cx, cy, PW * (.06 + k * .34), 0, 7); g.stroke(); }
          g.beginPath(); g.arc(cx, cy, PW * .055, 0, 7); g.fill();
        } else if (m === 'ok') {
          g.lineWidth = PW * .06; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#fff';
          g.beginPath(); g.moveTo(PW * .34, PH * .54); g.lineTo(PW * .46, PH * .68); g.lineTo(PW * .68, PH * .34); g.stroke();
        } else texto(v.pant, PH * .53);
      }
      tx.needsUpdate = true;
    }
    return {
      tx, reset() { modo = ''; }, update(t, m) {
        const anim = m !== 'logo' && m !== 'ok' && m !== 'escucha' && m !== 'saluda';
        if (m === modo && (!anim || t - last < .066)) return;
        modo = m; last = t; draw(t, anim ? m : (m === 'ok' ? 'ok' : 'logo'));
      }
    };
  }

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let RW = 0, RH = 0;
  const els = [].slice.call(document.querySelectorAll('[data-bot]'));
  const views = els.map((el, i) => {
    const cv = document.createElement('canvas'); cv.className = 'bot-cv'; cv.setAttribute('aria-hidden', 'true');
    el.appendChild(cv);
    const d = el.dataset;
    const v = {
      el, cv, ctx: cv.getContext('2d'), fit: d.bot === 'bust' ? 'bust' : 'full',
      c1: new THREE.Color(d.c1 || '#ec5a00'), c2: new THREE.Color(d.c2 || '#cc0a5a'),
      s1: d.s1 || d.c1 || '#ff7a1a', s2: d.s2 || d.c2 || '#e0204a', pant: d.pant || 'vía',
      cam: new THREE.PerspectiveCamera(d.bot === 'bust' ? 24 : 26, 1, .01, 100), w: 0, h: 0, visible: false,
      fase: i * 1.37, est: '', t0: 0, yaw: 0, lookY: 0, lookX: 0, listo: false,
      P: { lean: 0, tilt: 0, up: 0 }
    };
    v.scr = pantalla(v);
    const medir = () => {
      const r = el.getBoundingClientRect();
      const tope = 1100;
      const esc = Math.min(dpr, tope / Math.max(1, r.width), tope / Math.max(1, r.height));
      v.w = Math.round(r.width * esc); v.h = Math.round(r.height * esc);
      if (!v.w || !v.h) return;
      if (cv.width !== v.w || cv.height !== v.h) { cv.width = v.w; cv.height = v.h; }
      if (v.w > RW || v.h > RH) { RW = Math.max(RW, v.w); RH = Math.max(RH, v.h); renderer.setSize(RW, RH, false); }
      encuadrar(v);
    };
    medir();
    if (window.ResizeObserver) new ResizeObserver(medir).observe(el); else addEventListener('resize', medir);
    new IntersectionObserver(es => { v.visible = es[es.length - 1].isIntersecting; if (v.visible) medir(); }, { rootMargin: '80px' }).observe(el);
    return v;
  });

  let px = null, py = null;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; }, { passive: true });

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const T0 = performance.now();
  let tPrev = T0;
  const env = (x, a, b) => x >= 0 && x < b ? Math.sin(clamp(Math.min(x / a, (b - x) / a), 0, 1) * Math.PI / 2) : 0;

  (function frame(now) {
    requestAnimationFrame(frame);
    if (perdido || document.hidden) return;
    const vis = views.filter(v => v.visible && v.w && v.h);
    if (!vis.length) return;
    const dt = Math.min(.1, (now - tPrev) / 1000); tPrev = now;
    const k = 1 - Math.pow(.002, dt);
    for (const v of vis) {
      const d = v.el.dataset, s = d.estado || 'logo';
      if ((d.c1 || '') + (d.pant || '') !== v.firma) {
        v.firma = (d.c1 || '') + (d.pant || '');
        v.c1.set(d.c1 || '#ec5a00'); v.c2.set(d.c2 || '#cc0a5a');
        v.s1 = d.s1 || d.c1 || '#ff7a1a'; v.s2 = d.s2 || d.c2 || '#e0204a'; v.pant = d.pant || 'vía'; v.scr.reset();
      }
      if (s !== v.est) { v.est = s; v.t0 = now; }
      const t = (now - T0) / 1000 + v.fase, de = (now - v.t0) / 1000;
      const P = v.P;
      P.lean = lerp(P.lean, s === 'escucha' ? .13 : s === 'habla' ? .05 : s === 'alerta' ? .1 : 0, k);
      P.tilt = lerp(P.tilt, s === 'piensa' ? .2 : 0, k);
      P.up = lerp(P.up, s === 'piensa' ? -.13 : s === 'escucha' ? .1 : s === 'espera' ? -.07 : s === 'alerta' ? .08 : 0, k);
      const wave = s === 'saluda' ? env(de, .45, 2.6) : s === 'alerta' ? env(de, .3, 1.4) : s === 'ok' ? env(de, .4, 1.8) * .8 : 0;
      bot.animate(t, { wave });
      // mirar: al cursor (escritorio) o hacia donde indique la vista
      let ly = parseFloat(d.mira || 0), lx = 0, peso = .6;
      if (px !== null && !d.mira) {
        const r = v.el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * (v.fit === 'bust' ? .35 : .25);
        ly = clamp((px - cx) / Math.max(320, innerWidth * .45), -1, 1) * .5;
        lx = clamp((py - cy) / Math.max(320, innerHeight * .5), -1, 1) * .28;
      }
      v.lookY = lerp(v.lookY, ly, k * .8); v.lookX = lerp(v.lookX, lx, k * .8);
      const lv = s === 'habla' ? .5 + .5 * Math.abs(Math.sin(t * 5.3) * Math.sin(t * 2.1 + 1)) : 0;
      head.rotation.y = lerp(head.rotation.y, v.lookY, peso);
      head.rotation.x = lerp(head.rotation.x, v.lookX, peso * .8) + P.up + (s === 'habla' ? lv * .07 * Math.sin(t * 9) : 0);
      head.rotation.z += P.tilt;
      torso.rotation.x += P.lean;
      torso.rotation.y += v.lookY * .2;
      const meta = parseFloat(d.yaw || 0) + (s === 'logo' || s === 'espera' ? Math.sin(t * .45) * .18 : 0);
      v.yaw = lerp(v.yaw, meta, k * .6);
      spin.rotation.y = v.yaw;
      if (mO) mO.color.copy(v.c1);
      if (mP) mP.color.copy(v.c2);
      v.scr.update(t, s);
      screenMat.emissiveMap = v.scr.tx;
      screenMat.emissiveIntensity = s === 'habla' ? 1 + lv * .3 : 1;
      renderer.setViewport(0, 0, v.w, v.h); renderer.setScissor(0, 0, v.w, v.h);
      renderer.render(scene, v.cam);
      v.ctx.clearRect(0, 0, v.w, v.h);
      v.ctx.drawImage(src, 0, RH - v.h, v.w, v.h, 0, 0, v.w, v.h);
      if (!v.listo) { v.listo = true; v.el.classList.add('bot-ok'); }
    }
  })(T0);
  document.documentElement.classList.add('con3d');
  return { views };
}
