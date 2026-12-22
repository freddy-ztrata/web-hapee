// Hapee × Costanera Norte · robot guía (copia de la escena del pitch corto, 21-12-2026; cambio: la órbita sigue al elemento con el scroll).
// Hapee · Pitch corto animado — escena 3D: el robot del home (js/robot/robot.js de hapee.ai) con propulsores,
// partículas, utilería y un director de vuelo que lo lleva entre láminas.
// Basado en web-hapee js/robot/recorrido-kit.js (propulsores, partículas) y recorrido-bot.js (poses), 13-12-2026.
// Unidades: 1 unidad de mundo = 100 px CSS en el plano z = 0 (la cámara se ajusta al viewport).

const cl = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eo = t => 1 - Math.pow(1 - t, 3);

export async function crearEscena(K, canvas, opc = {}) {
  const { THREE } = K;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opc.preserve });
  R.setClearColor(0x000000, 0);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08;
  const pm = new THREE.PMREMGenerator(R);
  const env = pm.fromScene(new K.RoomEnvironment(), .04).texture; pm.dispose();
  const S = new THREE.Scene(); S.environment = env;
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(2, 4, 5); S.add(key);
  const rim = new THREE.DirectionalLight(0xff6a2a, 2.0); rim.position.set(-3, 2.5, -3); S.add(rim);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x331a12, .5); S.add(hemi);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 400);

  // ── viewport ──
  const V = { w: 1, h: 1, dpr: 1, D: 10, q: 1 };
  function medir() {
    V.w = innerWidth; V.h = innerHeight;
    V.dpr = Math.min(devicePixelRatio || 1, opc.dprMax || 1.75) * V.q;
    R.setPixelRatio(V.dpr); R.setSize(V.w, V.h, false);
    cam.aspect = V.w / V.h; V.D = (V.h / 200) / Math.tan(15 * Math.PI / 180);
    cam.position.set(0, 0, V.D); cam.updateProjectionMatrix();
    part.mat.uniforms.esc.value = V.h * V.dpr / (2 * Math.tan(15 * Math.PI / 180));
    confeti.mat.uniforms.esc.value = part.mat.uniforms.esc.value;
    brasas.mat.uniforms.esc.value = part.mat.uniforms.esc.value;
  }
  const aMundo = (px, py) => [(px - V.w / 2) / 100, (V.h / 2 - py) / 100];
  const aPantalla = (x, y, z = 0) => { const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * V.w, (1 - v.y) / 2 * V.h]; };

  // ── robot (el del home) ──
  const b = await K.load(THREE, { RoundedBoxGeometry: K.RoundedBoxGeometry });
  const root = b.root, hips = b.parts.hips, head = b.parts.head, torso = b.parts.torso;
  const sh = { R: root.getObjectByName('shoulderR'), L: root.getObjectByName('shoulderL') };
  const el = { R: root.getObjectByName('elbowR'), L: root.getObjectByName('elbowL') };
  const wr = { R: root.getObjectByName('wristR'), L: root.getObjectByName('wristL') };
  const legs = {};
  for (const c of hips.children) {
    const p = c.userData && c.userData.pivot;
    if (p && Math.abs(p[0]) === 66 && p[1] === 172) {
      const kn = c.children.find(k => k.userData && k.userData.pivot && k.userData.pivot[1] === 122);
      legs[p[0] < 0 ? 'R' : 'L'] = { hp: c, kn };
    }
  }
  const bot = new THREE.Group(); // contenedor de mundo (posición, escala)
  const cuerpo = new THREE.Group(); // inclinaciones de vuelo
  bot.add(cuerpo); cuerpo.add(root); S.add(bot);

  const POSES = ['saluda', 'celebra', 'piensa', 'habla', 'apunta', 'lanza', 'triste', 'presenta', 'cabeza', 'trofeo', 'vuela'];
  const st = { pose: 'idle', desde: 0, dur: 0, peso: {}, mira: 0, miraY: 0, t: 0 };
  for (const p of POSES) st.peso[p] = 0;
  function pose(p, dur) {
    st.pose = p; st.desde = st.t; st.dur = dur || 0;
    b.screen.set(p === 'piensa' ? 'dots' : (p === 'habla' || p === 'presenta') ? 'talk' : 'logo');
  }
  function animarBot(t, dt) {
    if (st.dur && t - st.desde > st.dur) pose('idle');
    const k9 = cl(dt * 8, 0, 1);
    for (const p of POSES) st.peso[p] = lerp(st.peso[p], p === st.pose ? 1 : 0, k9);
    const P = st.peso;
    b.animate(t, { wave: P.saluda });
    const nivel = (P.habla > .5 || P.presenta > .5) ? .5 + .5 * Math.abs(Math.sin(t * 11) * Math.sin(t * 3.7)) : 0;
    b.screen.update(t, nivel);
    head.rotation.y += st.mira * .55; head.rotation.x += st.miraY * .35;
    const A = (s, x, y, z) => { if (x != null) s.rotation.x = x; if (y != null) s.rotation.y = y; if (z != null) s.rotation.z = z; };
    const L = (o, prop, v, k) => { o.rotation[prop] = lerp(o.rotation[prop], v, k); };
    // vuelo: brazos atrás, piernas recogidas hacia atrás
    if (P.vuela > .01) {
      const k = P.vuela, o = Math.sin(t * 7) * .05;
      L(sh.R, 'x', .55 + o, k); L(sh.L, 'x', .55 - o, k); L(sh.R, 'z', -.55, k); L(sh.L, 'z', .55, k);
      L(el.R, 'x', -.25, k); L(el.L, 'x', -.25, k);
      for (const s of ['R', 'L']) { L(legs[s].hp, 'x', .28 + (s === 'R' ? o : -o), k); L(legs[s].kn, 'x', .55, k); }
      head.rotation.x -= .12 * k;
    } else {
      for (const s of ['R', 'L']) { legs[s].hp.rotation.x *= .85; legs[s].kn.rotation.x *= .85; }
    }
    if (P.celebra > .01) {
      const k = P.celebra, o = Math.sin(t * 10);
      L(sh.R, 'z', -2.5 + .15 * o, k); L(sh.L, 'z', 2.5 - .15 * o, k);
      L(el.R, 'z', -.4, k); L(el.L, 'z', .4, k);
      hips.position.y += Math.abs(Math.sin(t * 10)) * 14 * k; head.rotation.z += .1 * o * k;
    }
    if (P.trofeo > .01) {
      const k = P.trofeo, o = Math.sin(t * 3);
      L(sh.R, 'z', -2.55 + .06 * o, k); L(sh.R, 'x', -.15, k); L(el.R, 'z', .25, k); L(el.R, 'x', 0, k);
      L(sh.L, 'z', .55, k); L(el.L, 'z', -.9, k);
      head.rotation.z -= .06 * k; head.rotation.y += .15 * k;
    }
    if (P.presenta > .01) {
      const k = P.presenta, o = Math.sin(t * 2.2) * .06;
      L(sh.R, 'z', -.95 - o, k); L(sh.L, 'z', .95 + o, k); L(sh.R, 'x', -.35, k); L(sh.L, 'x', -.35, k);
      L(el.R, 'x', -.9, k); L(el.L, 'x', -.9, k); L(el.R, 'z', .1, k); L(el.L, 'z', -.1, k);
    }
    if (P.cabeza > .01) {
      const k = P.cabeza, o = Math.sin(t * 6);
      L(sh.R, 'z', -2.55, k); L(sh.L, 'z', 2.55, k); L(sh.R, 'x', -.25, k); L(sh.L, 'x', -.25, k);
      L(el.R, 'z', -1.9, k); L(el.L, 'z', 1.9, k);
      head.rotation.z += .09 * o * k; head.rotation.x += .12 * k; torso.rotation.y += .05 * o * k;
    }
    if (P.piensa > .01) {
      const k = P.piensa;
      L(sh.L, 'x', -.9, k); L(sh.L, 'z', .5, k); L(el.L, 'x', -2.1, k); head.rotation.z += .14 * k; head.rotation.x += .08 * k;
    }
    if (P.apunta > .01 || P.lanza > .01) {
      const k = Math.max(P.apunta, P.lanza), sw = P.lanza * Math.sin(cl((t - st.desde) * 9, 0, Math.PI));
      L(sh.R, 'x', -1.4 + 1.2 * sw, k); L(sh.R, 'z', -.25, k);
      L(el.R, 'x', -.3 - .5 * (1 - sw), k); torso.rotation.y += (-.25 + .45 * sw) * k;
    }
    if (P.triste > .01) {
      const k = P.triste;
      head.rotation.x += .35 * k; torso.rotation.x += .12 * k;
      L(sh.R, 'z', -.12, k); L(sh.L, 'z', .12, k);
    }
  }

  // ── partículas aditivas (fuego y polvo), pool fijo ──
  const part = particulas(1100);
  S.add(part.pts);
  function particulas(n) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), tam = new Float32Array(n), alf = new Float32Array(n);
    const v = new Float32Array(n * 3), vida = new Float32Array(n), ini = new Float32Array(n), tam0 = new Float32Array(n), gr = new Float32Array(n), tipo = new Uint8Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('tam', new THREE.BufferAttribute(tam, 1));
    geo.setAttribute('alf', new THREE.BufferAttribute(alf, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { esc: { value: 300 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: 'attribute float tam;attribute float alf;varying vec3 vC;varying float vA;uniform float esc;void main(){vC=color;vA=alf;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=tam*esc/-mv.z;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying vec3 vC;varying float vA;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);if(d>.5)discard;float a=smoothstep(.5,0.,d);gl_FragColor=vec4(vC*a*vA*1.6,a*vA);}'
    });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5;
    let k = 0, vivas = 0;
    const C1 = new THREE.Color('#FFE2A8'), C2 = new THREE.Color('#FA5000'), C3 = new THREE.Color('#CD2349'), tmp = new THREE.Color();
    function emite(x, y, z, vx, vy, vz, life, size, grav = 0, t = 0) {
      const i = k; k = (k + 1) % n;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      v[i * 3] = vx; v[i * 3 + 1] = vy; v[i * 3 + 2] = vz;
      vida[i] = life; ini[i] = life; tam0[i] = size; gr[i] = grav; tipo[i] = t;
      col[i * 3] = t === 1 ? .75 : 1; col[i * 3 + 1] = t === 1 ? .7 : .9; col[i * 3 + 2] = t === 1 ? .68 : .6;
      tam[i] = size; alf[i] = 1; vivas++;
    }
    function paso(dt) {
      if (!vivas) return;
      vivas = 0;
      for (let i = 0; i < n; i++) {
        if (vida[i] <= 0) { if (alf[i] !== 0) { alf[i] = 0; tam[i] = 0; } continue; }
        vida[i] -= dt; vivas++;
        const u = 1 - Math.max(0, vida[i]) / ini[i];
        pos[i * 3] += v[i * 3] * dt; pos[i * 3 + 1] += v[i * 3 + 1] * dt; pos[i * 3 + 2] += v[i * 3 + 2] * dt;
        v[i * 3 + 1] -= gr[i] * dt; v[i * 3] *= .97; v[i * 3 + 2] *= .97;
        if (tipo[i] === 1) { tam[i] = tam0[i] * (1 + u * 1.6); alf[i] = (1 - u) * .45; }
        else if (tipo[i] === 2) { // chispa de energía: blanca → naranja, persiste
          tmp.copy(C1).lerp(C2, u); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
          tam[i] = tam0[i] * (1 - u * .5); alf[i] = 1 - u * u;
        } else {
          if (u < .35) tmp.copy(C1).lerp(C2, u / .35); else tmp.copy(C2).lerp(C3, (u - .35) / .65);
          col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
          tam[i] = tam0[i] * (1 - u * .7); alf[i] = (1 - u) * (1 - u);
        }
      }
      for (const a of ['position', 'color', 'tam', 'alf']) geo.attributes[a].needsUpdate = true;
    }
    return { pts, emite, paso, mat };
  }

  // ── confeti (cuadritos de color con gravedad y giro aparente) ──
  const confeti = (() => {
    const n = 420, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), tam = new Float32Array(n), alf = new Float32Array(n), fase = new Float32Array(n);
    const v = new Float32Array(n * 3), vida = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('tam', new THREE.BufferAttribute(tam, 1)); geo.setAttribute('alf', new THREE.BufferAttribute(alf, 1)); geo.setAttribute('fase', new THREE.BufferAttribute(fase, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { esc: { value: 300 }, t: { value: 0 } }, transparent: true, depthWrite: false, vertexColors: true,
      vertexShader: 'attribute float tam;attribute float alf;attribute float fase;varying vec3 vC;varying float vA;varying float vF;uniform float esc;uniform float t;void main(){vC=color;vA=alf;vF=sin(t*9.+fase);vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=tam*esc/-mv.z;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying vec3 vC;varying float vA;varying float vF;void main(){vec2 p=gl_PointCoord-.5;if(abs(p.x)>.5*abs(vF)+.06||abs(p.y)>.28)discard;gl_FragColor=vec4(vC*(.75+.25*vF),vA);}'
    });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 6;
    const PAL = ['#FA5000', '#CD2349', '#FFB36B', '#FFFFFF', '#FF7A2E', '#F0407A'].map(c => new THREE.Color(c));
    let k = 0, vivas = 0;
    function rafaga(x, y, z, cant = 120, fuerza = 1) {
      for (let j = 0; j < cant; j++) {
        const i = k; k = (k + 1) % n;
        const a = Math.random() * Math.PI * 2, s = (1.2 + Math.random() * 3.2) * fuerza;
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        v[i * 3] = Math.cos(a) * s; v[i * 3 + 1] = Math.abs(Math.sin(a)) * s * 1.3 + 1.5 * fuerza; v[i * 3 + 2] = (Math.random() - .5) * 2.5;
        vida[i] = 2.2 + Math.random() * 1.6; const c = PAL[(Math.random() * PAL.length) | 0];
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; tam[i] = .09 + Math.random() * .08; alf[i] = 1; fase[i] = Math.random() * 6.3; vivas++;
      }
    }
    function paso(dt, t) {
      mat.uniforms.t.value = t;
      if (!vivas) return; vivas = 0;
      for (let i = 0; i < n; i++) {
        if (vida[i] <= 0) { if (alf[i]) { alf[i] = 0; tam[i] = 0; } continue; }
        vida[i] -= dt; vivas++;
        v[i * 3 + 1] -= 4.2 * dt; v[i * 3] *= .985; v[i * 3 + 1] *= .985; v[i * 3 + 2] *= .985;
        v[i * 3 + 1] = Math.max(v[i * 3 + 1], -1.6);
        pos[i * 3] += (v[i * 3] + Math.sin(fase[i] + vida[i] * 3) * .4) * dt; pos[i * 3 + 1] += v[i * 3 + 1] * dt; pos[i * 3 + 2] += v[i * 3 + 2] * dt;
        alf[i] = cl(vida[i] / .6, 0, 1);
      }
      for (const a of ['position', 'tam', 'alf', 'color']) geo.attributes[a].needsUpdate = true;
    }
    return { pts, rafaga, paso, mat };
  })();
  S.add(confeti.pts);

  // ── brasas de ambiente: puntos lentos detrás de todo ──
  const brasas = (() => {
    const n = 160, pos = new Float32Array(n * 3), sem = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * 30; pos[i * 3 + 1] = (Math.random() - .5) * 16; pos[i * 3 + 2] = -2 - Math.random() * 14; sem[i] = Math.random() * 100; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('sem', new THREE.BufferAttribute(sem, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { esc: { value: 300 }, t: { value: 0 }, a: { value: .55 }, alto: { value: 16 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float sem;uniform float esc;uniform float t;uniform float alto;varying float vA;void main(){vec3 p=position;p.y=mod(p.y+alto*.5+t*(.12+.1*fract(sem*.37)),alto)-alto*.5;p.x+=sin(t*.3+sem)*.4;vA=.35+.65*fract(sem*.71);vA*=.6+.4*sin(t*1.7+sem*3.);vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=(.035+.04*fract(sem*.53))*esc/-mv.z;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float a;varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float k=smoothstep(.5,0.,d);gl_FragColor=vec4(vec3(1.,.55,.25)*k*vA*a,k*vA*a);}'
    });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = -1;
    return { pts, mat };
  })();
  S.add(brasas.pts);

  // ── propulsores en las suelas ──
  const prop = (() => {
    const grupo = new THREE.Group(), llamas = [];
    const cono = (r, h, c, o) => {
      const g = new THREE.ConeGeometry(r, h, 18, 1, true); g.translate(0, h / 2, 0); g.rotateX(Math.PI);
      return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    };
    for (const sx of [-.088, .088]) {
      const p = new THREE.Group(); p.position.set(sx, .012, .01);
      p.add(cono(.085, .46, '#CD2349', .32), cono(.06, .34, '#FA5000', .7), cono(.034, .22, '#FFE2B0', 1)); grupo.add(p); llamas.push(p);
    }
    const luz = new THREE.PointLight(0xff6a1a, 0, 3, 2); luz.position.set(0, -.05, .15); grupo.add(luz);
    cuerpo.add(grupo);
    // los pies se mueven con las piernas: las llamas siguen a cada pie
    const pies = [legs.R.kn, legs.L.kn];
    const wp = new THREE.Vector3(), wv = new THREE.Vector3(), tmp = new THREE.Vector3();
    let acc = 0;
    function paso(t, dt, f, escala, vel) {
      for (let i = 0; i < 2; i++) {
        const p = llamas[i], fl = 1 + .18 * Math.sin(t * 47 + i * 2.1) + .1 * Math.sin(t * 83 + i);
        p.visible = f > .02;
        p.scale.set(.6 + .5 * f, Math.max(.001, f * fl), .6 + .5 * f);
        // seguir al pie: rodilla rota en x → la suela se desplaza
        const kn = pies[i], hp = kn.parent;
        p.rotation.x = hp.rotation.x + kn.rotation.x;
        p.position.z = .01 - Math.sin(hp.rotation.x) * .068 - Math.sin(hp.rotation.x + kn.rotation.x) * .166;
        p.position.y = .012 + (1 - Math.cos(hp.rotation.x)) * .068 + (1 - Math.cos(hp.rotation.x + kn.rotation.x)) * .166;
      }
      luz.intensity = f * 3.2 * (1 + .15 * Math.sin(t * 40));
      if (f < .05 || V.liviano) return;
      acc += dt * (50 + 230 * f);
      while (acc > 1) {
        acc -= 1;
        const p = llamas[Math.random() < .5 ? 0 : 1];
        p.getWorldPosition(wp);
        wv.set(0, -1, 0).applyQuaternion(p.getWorldQuaternion(new THREE.Quaternion()));
        const sp = (1.2 + 1.6 * f) * escala;
        part.emite(wp.x + (Math.random() - .5) * .03 * escala, wp.y - .04 * escala, wp.z,
          wv.x * sp + (Math.random() - .5) * .5 * escala - (vel ? vel.x * .35 : 0), wv.y * sp - (vel ? vel.y * .35 : 0), wv.z * sp + (Math.random() - .5) * .3 * escala,
          .3 + Math.random() * .35, (.11 + .12 * f) * escala, -.6 * escala, 0);
      }
    }
    function polvo(x, y, z, escala) {
      for (let i = 0; i < 34; i++) {
        const a = Math.random() * Math.PI * 2, s = (.5 + Math.random() * .9) * escala;
        part.emite(x + Math.cos(a) * .05 * escala, y + .02 * escala, z + Math.sin(a) * .05 * escala,
          Math.cos(a) * s, (.1 + Math.random() * .25) * escala, Math.sin(a) * s * .5, .6 + Math.random() * .5, .1 * escala, .4 * escala, 1);
      }
    }
    return { paso, polvo };
  })();

  // ── utilería ──
  const oro = new THREE.MeshPhysicalMaterial({ color: '#f3b23a', metalness: 1, roughness: .22, clearcoat: .5, clearcoatRoughness: .2 });
  const oroOsc = new THREE.MeshPhysicalMaterial({ color: '#c9801c', metalness: 1, roughness: .3 });
  const U = {};
  // trofeo (unidades del robot: alto 1)
  U.trofeo = (() => {
    const g = new THREE.Group();
    const perfil = [[0, 0], [.1, 0], [.1, .025], [.07, .035], [.03, .05], [.022, .1], [.03, .12], [.045, .13], [.09, .17], [.11, .22], [.115, .27], [.105, .275], [0, .26]].map(([x, y]) => new THREE.Vector2(x, y));
    const copa = new THREE.Mesh(new THREE.LatheGeometry(perfil, 40), oro); g.add(copa);
    for (const s of [-1, 1]) {
      const asa = new THREE.Mesh(new THREE.TorusGeometry(.045, .011, 10, 24, Math.PI * 1.2), oro);
      asa.position.set(s * .112, .215, 0); asa.rotation.z = s > 0 ? -Math.PI * .6 : Math.PI * 1.6; g.add(asa);
    }
    const base = new THREE.Mesh(new K.RoundedBoxGeometry(.17, .045, .13, 3, .012), new THREE.MeshPhysicalMaterial({ color: '#3a1712', roughness: .35, clearcoat: .6 }));
    base.position.y = -.022; g.add(base);
    const estrella = new THREE.Mesh(new THREE.CircleGeometry(.03, 5), new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false }));
    estrella.position.set(0, .2, .108); g.add(estrella);
    g.visible = false; S.add(g);
    return g;
  })();
  // monedas: tres pilas
  U.monedas = (() => {
    const g = new THREE.Group(), geo = new THREE.CylinderGeometry(.13, .13, .036, 40), canto = new THREE.CylinderGeometry(.11, .11, .038, 40);
    const pilas = [[0, 5], [.3, 9], [.62, 14]], items = [];
    for (const [x, n] of pilas) for (let i = 0; i < n; i++) {
      const m = new THREE.Group(); m.add(new THREE.Mesh(geo, oro)); const c = new THREE.Mesh(canto, oroOsc); m.add(c);
      m.userData = { x: x + (Math.random() - .5) * .02, y: .02 + i * .04, rz: (Math.random() - .5) * .08, i: items.length };
      g.add(m); items.push(m);
    }
    g.userData.items = items; g.visible = false; S.add(g);
    return g;
  })();
  // íconos en órbita (lámina «solución»)
  function iconoTex(dibuja) {
    const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 160, 160); gr.addColorStop(0, '#FFB36B'); gr.addColorStop(1, '#FA5000');
    x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, 160, 160);
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 10; x.shadowOffsetY = 4;
    x.fillStyle = gr; x.beginPath(); x.roundRect(14, 14, 132, 132, 34); x.fill();
    x.shadowColor = 'transparent'; x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round';
    dibuja(x);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const DIB = {
    chat: x => { x.beginPath(); x.roundRect(40, 46, 80, 56, 16); x.fill(); x.beginPath(); x.moveTo(56, 98); x.lineTo(50, 118); x.lineTo(74, 100); x.fill(); x.fillStyle = '#FA5000'; for (const cx of [60, 80, 100]) { x.beginPath(); x.arc(cx, 74, 6, 0, 7); x.fill(); } },
    cal: x => { x.beginPath(); x.roundRect(40, 48, 80, 70, 12); x.stroke(); x.beginPath(); x.moveTo(40, 68); x.lineTo(120, 68); x.stroke(); x.beginPath(); x.moveTo(60, 38); x.lineTo(60, 54); x.moveTo(100, 38); x.lineTo(100, 54); x.stroke(); for (const [a, b2] of [[58, 84], [80, 84], [102, 84], [58, 102], [80, 102]]) x.fillRect(a - 5, b2 - 5, 10, 10); },
    mail: x => { x.beginPath(); x.roundRect(36, 50, 88, 62, 10); x.stroke(); x.beginPath(); x.moveTo(40, 56); x.lineTo(80, 86); x.lineTo(120, 56); x.stroke(); },
    mega: x => { x.beginPath(); x.moveTo(42, 68); x.lineTo(70, 68); x.lineTo(112, 44); x.lineTo(112, 116); x.lineTo(70, 92); x.lineTo(42, 92); x.closePath(); x.fill(); x.beginPath(); x.moveTo(60, 92); x.lineTo(66, 118); x.stroke(); },
    graf: x => { x.fillRect(44, 92, 16, 24); x.fillRect(70, 74, 16, 42); x.fillRect(96, 54, 16, 62); x.beginPath(); x.moveTo(42, 70); x.lineTo(70, 54); x.lineTo(92, 60); x.lineTo(118, 38); x.stroke(); },
    wa: x => { x.beginPath(); x.arc(80, 78, 36, 0, 7); x.stroke(); x.beginPath(); x.moveTo(52, 102); x.lineTo(44, 122); x.lineTo(66, 112); x.fill(); },
  };
  U.iconos = (() => {
    const g = new THREE.Group(), items = [];
    for (const k of ['chat', 'cal', 'mail', 'mega', 'graf', 'wa']) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconoTex(DIB[k]), transparent: true, depthWrite: false }));
      s.scale.setScalar(.2); g.add(s); items.push(s);
    }
    g.userData.items = items; g.visible = false; S.add(g); return g;
  })();
  // caos (lámina «problema»): ventanitas de herramientas y cables enredados
  U.caos = (() => {
    const g = new THREE.Group(), vent = [];
    const tex = i => {
      const c = document.createElement('canvas'); c.width = 200; c.height = 150; const x = c.getContext('2d');
      x.fillStyle = '#f4eeee'; x.beginPath(); x.roundRect(4, 4, 192, 142, 14); x.fill();
      x.fillStyle = '#d9cfd0'; x.fillRect(4, 4, 192, 24);
      for (const [cx, cc] of [[22, '#ff5f57'], [38, '#febc2e'], [54, '#28c840']]) { x.fillStyle = cc; x.beginPath(); x.arc(cx, 16, 5, 0, 7); x.fill(); }
      x.fillStyle = '#b9aeb0';
      if (i % 3 === 0) { for (let r = 0; r < 5; r++) x.fillRect(18, 42 + r * 19, 90 + (r * 37 % 70), 9); }
      else if (i % 3 === 1) { for (let r = 0; r < 4; r++) x.fillRect(22 + r * 42, 120 - (20 + r * 23 % 60), 26, 20 + r * 23 % 60); }
      else { x.fillRect(18, 42, 70, 70); for (let r = 0; r < 4; r++) x.fillRect(100, 46 + r * 18, 80, 8); }
      x.strokeStyle = '#e0473a'; x.lineWidth = 7; x.lineCap = 'round'; if (i % 2) { x.beginPath(); x.moveTo(150, 100); x.lineTo(178, 128); x.moveTo(178, 100); x.lineTo(150, 128); x.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(.3, .225), new THREE.MeshBasicMaterial({ map: tex(i), transparent: true, opacity: .92, side: THREE.DoubleSide, depthWrite: true }));
      m.userData = { a: i / 9 * Math.PI * 2, r: .55 + (i % 3) * .1, y: .25 + (i * .37 % 1) * .85, v: .4 + (i % 4) * .12, f: Math.random() * 6 };
      g.add(m); vent.push(m);
    }
    const cab = new THREE.MeshStandardMaterial({ color: '#2a1416', roughness: .5 });
    for (let j = 0; j < 7; j++) {
      const pts = [];
      for (let i = 0; i < 9; i++) { const a = j * 1.7 + i * 1.1; pts.push(new THREE.Vector3(Math.cos(a) * (.35 + .25 * Math.sin(i * 2.3 + j)), .2 + (i / 8) * 1.0 + .1 * Math.sin(i * 3 + j), Math.sin(a) * (.3 + .2 * Math.cos(i + j)))); }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, .006, 5, false), cab));
    }
    g.userData.vent = vent; g.visible = false; S.add(g); return g;
  })();
  // plataforma luminosa (lámina «solución»)
  U.plataforma = (() => {
    const g = new THREE.Group();
    const tapa = new THREE.Mesh(new K.RoundedBoxGeometry(.7, .05, .45, 4, .022), new THREE.MeshPhysicalMaterial({ color: '#ff8a3d', emissive: '#ff6a1a', emissiveIntensity: 1.4, roughness: .35, clearcoat: .7 }));
    const borde = new THREE.Mesh(new K.RoundedBoxGeometry(.77, .06, .51, 4, .026), new THREE.MeshPhysicalMaterial({ color: '#cf4a12', roughness: .4, clearcoat: .5 }));
    borde.position.y = -.02; g.add(borde, tapa);
    const halo = new THREE.Mesh(new THREE.CircleGeometry(.9, 48), new THREE.MeshBasicMaterial({ color: '#ff6a1a', transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = .04; halo.scale.set(.62, .4, 1); g.add(halo);
    g.visible = false; S.add(g); return g;
  })();

  // ── estado de movimiento ──
  // M.base = dónde está el robot (mundo) cuando «flota»: pies en (x, y, z), alto h (unidades de mundo)
  const M = { x: 0, y: -8, z: 0, h: 3, modo: 'flota', fz: .35, fzObj: .35, tw: null, vel: new THREE.Vector3(), rotY: 0, rotZ: 0, rotX: 0, detras: false, ancla: null, sigue: null, flotar: 1 };
  const prev = new THREE.Vector3();
  let onDetras = () => {};

  function destino(d) { // {x,y,h,z} en px de viewport (pies al centro abajo) → mundo
    const [x, y] = aMundo(d.x, d.y);
    const z = d.z || 0, k = (V.D - z) / V.D; // compensar perspectiva: lo que está más lejos se ve más chico
    return { x: x * k, y: y * k, z, h: d.h / 100 * k };
  }
  function colocar(d) { const w = destino(d); M.x = w.x; M.y = w.y; M.z = w.z; M.h = w.h; M.modo = 'flota'; M.tw = null; M.ancla = d.el ? d : null; }
  function ir(d, o = {}) {
    const w = destino(d);
    if (V.reduce || o.salta) { colocar(d); M.ancla = d.el ? d : null; return Promise.resolve(); }
    const p0 = { x: M.x, y: M.y, z: M.z, h: M.h }, dist = Math.hypot(w.x - p0.x, w.y - p0.y);
    const dur = o.dur || cl(.55 + dist * .09, .7, 1.7);
    const arco = o.arco != null ? o.arco : Math.min(2.2, .25 + dist * .18);
    const zArc = o.zArc || 0;
    M.modo = 'vuelo'; M.ancla = null;
    pose('vuela');
    return new Promise(res => {
      M.tw = { p0, p1: w, t0: st.t, dur, arco, zArc, res, poseFin: o.pose, aterriza: o.aterriza, ancla: d.el ? d : null };
    });
  }
  function bez(a, b2, c, d2, t) { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b2 + 3 * u * t * t * c + t * t * t * d2; }
  function orbitar(d, o = {}) { // d = {x,y,w,h} rect en px; vueltas; el robot gira alrededor pasando por detrás
    if (V.reduce) return Promise.resolve();
    const c = destino({ x: d.x + d.w / 2, y: d.y + d.h / 2, h: o.alto || 160 });
    const rx = Math.max(.3, (d.w / 2 + (o.margen != null ? o.margen : 90)) / 100), rz = o.rz || 2.6;
    const ini = { x: M.x, y: M.y, z: M.z, h: M.h };
    M.modo = 'orbita'; M.ancla = null; pose('vuela');
    return new Promise(res => { M.tw = { orb: true, el: o.el || null, alto: o.alto || 160, c, rx, rz, ry: o.ry || .25, vueltas: o.vueltas || 1, t0: st.t, dur: o.dur || 2.6, res, ini, a0: Math.atan2(ini.z, ini.x - c.x) }; });
  }

  // ── bucle ──
  let tPrev = performance.now() / 1000, t = 0, corriendo = true, raf = 0;
  const mano = new THREE.Vector3();
  const fps = { n: 0, acc: 0, hist: [] };
  function paso() {
    raf = requestAnimationFrame(paso);
    const ahora = performance.now() / 1000; let dt = Math.min(.05, ahora - tPrev); tPrev = ahora;
    fps.acc += ahora - (fps.last || ahora); fps.last = ahora; fps.n++;
    if (fps.acc > 1) { fps.hist.push(fps.n / fps.acc); if (fps.hist.length > 60) fps.hist.shift(); adaptar(fps.n / fps.acc); fps.n = 0; fps.acc = 0; }
    t += dt; st.t = t;
    // movimiento
    if (M.tw && !M.tw.orb) {
      const T = M.tw, u = cl((t - T.t0) / T.dur, 0, 1), e = eio(u);
      const up = T.arco;
      const x = bez(T.p0.x, lerp(T.p0.x, T.p1.x, .2), lerp(T.p0.x, T.p1.x, .8), T.p1.x, e);
      const y = bez(T.p0.y, Math.max(T.p0.y, T.p1.y) + up, Math.max(T.p0.y, T.p1.y) + up, T.p1.y, e);
      const z = lerp(T.p0.z, T.p1.z, e) + T.zArc * Math.sin(Math.PI * e);
      M.x = x; M.y = y; M.z = z; M.h = lerp(T.p0.h, T.p1.h, e);
      M.fzObj = .55 + .45 * Math.sin(Math.PI * Math.min(1, u * 1.3));
      if (u >= 1) {
        M.tw = null; M.modo = T.aterriza ? 'piso' : 'flota'; M.ancla = T.ancla;
        pose(T.poseFin || 'idle', T.poseFin === 'saluda' ? 2.6 : 0);
        if (T.aterriza) prop.polvo(M.x, M.y, M.z, M.h);
        T.res();
      }
    } else if (M.tw && M.tw.orb) {
      const T = M.tw, u = cl((t - T.t0) / T.dur, 0, 1), e = eio(u);
      if (T.el && T.el.isConnected) { const r = T.el.getBoundingClientRect(); T.c = destino({ x: r.left + r.width / 2, y: r.top + r.height / 2, h: T.alto }); }
      const ent = cl(u / .18, 0, 1), sal = cl((1 - u) / .18, 0, 1), mezcla = eo(Math.min(ent, 1));
      const a = T.a0 + e * Math.PI * 2 * T.vueltas;
      const ox = T.c.x + Math.cos(a) * T.rx, oz = Math.sin(a) * T.rz, oy = T.c.y - T.c.h * .45 + Math.sin(a * 2) * T.ry;
      const k1 = mezcla * (u < .82 ? 1 : eo(sal));
      M.x = lerp(u < .5 ? T.ini.x : T.ini.x, ox, k1); M.y = lerp(T.ini.y, oy, k1); M.z = lerp(T.ini.z, oz, k1); M.h = lerp(T.ini.h, T.c.h, k1);
      M.fzObj = .8;
      if (u >= 1) { M.tw = null; M.modo = 'flota'; pose('idle'); T.res(); }
    } else if (M.ancla && M.ancla.el && M.ancla.el.isConnected) { // con movimiento reducido también sigue al scroll, sin suavizado
      // seguir al ancla (por si cambia el layout o hay parallax)
      const r = M.ancla.el.getBoundingClientRect();
      if (r.width) { const w = destino({ x: r.left + r.width / 2 + (M.ancla.dx || 0), y: r.bottom + (M.ancla.dy || 0), h: r.height * (M.ancla.k || 1), z: M.ancla.z }); const kk = V.reduce ? 1 : cl(dt * 6, 0, 1); M.x = lerp(M.x, w.x, kk); M.y = lerp(M.y, w.y, kk); M.h = lerp(M.h, w.h, kk); }
    }
    if (!M.tw) M.fzObj = M.modo === 'piso' ? 0 : M.fzBase != null ? M.fzBase : .32;
    M.fz = lerp(M.fz, M.fzObj, cl(dt * 6, 0, 1));
    // levitación
    const bob = M.modo === 'flota' && !V.reduce ? Math.sin(t * 1.9) * .045 * M.h * M.flotar : 0;
    bot.position.set(M.x, M.y + bob + (M.modo === 'piso' ? 0 : .02 * M.h), M.z);
    bot.scale.setScalar(M.h);
    // velocidad → inclinación
    const vx = (M.x - prev.x) / Math.max(dt, 1e-3), vy = (M.y - prev.y) / Math.max(dt, 1e-3), vz = (M.z - prev.z) / Math.max(dt, 1e-3);
    prev.set(M.x, M.y, M.z); M.vel.set(vx, vy, vz);
    const vuela = M.modo === 'vuelo' || M.modo === 'orbita';
    const objZ = vuela ? cl(-vx * .06, -.5, .5) : Math.sin(t * .9) * .03;
    const objX = vuela ? cl(.15 + Math.abs(vx) * .02 - vy * .02, -.2, .55) : 0;
    const objY = vuela ? cl(Math.atan2(vx, Math.max(.5, Math.abs(vz) + 1)) * .8 + (M.modo === 'orbita' ? -Math.atan2(vz, Math.abs(vx) + .3) * .6 : 0), -1.2, 1.2) : (M.giro || 0);
    M.rotZ = lerp(M.rotZ, objZ, cl(dt * 5, 0, 1)); M.rotX = lerp(M.rotX, objX, cl(dt * 5, 0, 1)); M.rotY = lerp(M.rotY, objY, cl(dt * 4, 0, 1));
    cuerpo.rotation.set(M.rotX, M.rotY, M.rotZ);
    // detrás/delante del contenido
    const det = M.z < -.35;
    if (det !== M.detras) { M.detras = det; onDetras(det); }
    // pose y mirada
    st.mira = lerp(st.mira, M.miraObj || 0, cl(dt * 4, 0, 1)); st.miraY = lerp(st.miraY, M.miraYObj || 0, cl(dt * 4, 0, 1));
    animarBot(t, dt);
    bot.updateMatrixWorld(true);
    prop.paso(t, dt, M.fz, M.h, M.vel);
    // utilería que sigue al robot
    if (U.trofeo.visible) {
      wr.R.getWorldPosition(mano);
      const k = M.h;
      U.trofeo.scale.setScalar(k * (U.trofeo.userData.s || 1));
      U.trofeo.position.set(mano.x, mano.y - .02 * k, mano.z + .03 * k);
      U.trofeo.rotation.set(0, Math.sin(t * .8) * .3, Math.sin(t * 3) * .04);
    }
    if (U.iconos.visible) {
      const it = U.iconos.userData.items, k = M.h, ap = U.iconos.userData.ap = lerp(U.iconos.userData.ap || 0, 1, cl(dt * 2, 0, 1));
      it.forEach((s, i) => {
        const a = t * .7 + i / it.length * Math.PI * 2;
        s.position.set(M.x + Math.cos(a) * .58 * k * ap, M.y + (.55 + .22 * Math.sin(a * 2 + i)) * k, M.z + Math.sin(a) * .5 * k);
        s.scale.setScalar(.2 * k * ap * (1 + .06 * Math.sin(t * 3 + i)));
      });
    }
    if (U.caos.visible) {
      const k = M.h, ap = U.caos.userData.ap = lerp(U.caos.userData.ap || 0, 1, cl(dt * 2.5, 0, 1));
      U.caos.position.set(M.x, M.y + bob, M.z); U.caos.scale.setScalar(k * ap); U.caos.rotation.y = t * .25;
      for (const m of U.caos.userData.vent) {
        const d = m.userData, a = d.a + t * d.v * (d.f > 3 ? 1 : -1);
        m.position.set(Math.cos(a) * d.r, d.y + .06 * Math.sin(t * 2.3 + d.f), Math.sin(a) * d.r);
        m.rotation.set(.3 * Math.sin(t * 1.3 + d.f), -a + Math.PI / 2 + .4 * Math.sin(t + d.f), .25 * Math.sin(t * 1.7 + d.f));
      }
    }
    if (U.plataforma.visible) {
      const f = U.plataforma.userData.fija, k = f ? f.h : M.h; U.plataforma.scale.setScalar(k); if (f) U.plataforma.position.set(f.x, f.y - .03 * k, f.z); else U.plataforma.position.set(M.x, M.y - .03 * k, M.z);
    }
    if (U.monedas.visible) {
      const g = U.monedas, k = M.h, t0 = g.userData.t0;
      g.position.set(M.x - .6 * k, M.y + .0, M.z + .35 * k); g.scale.setScalar(k * .55);
      for (const m of g.userData.items) {
        const d = m.userData, tl = (t - t0) - d.i * .07;
        const u = V.reduce ? 1 : cl(tl / .45, 0, 1);
        const caida = u < 1 ? (1 - u * u) * 2.2 : 0;
        const reb = u >= 1 ? Math.max(0, Math.sin(cl((tl - .45) * 14, 0, Math.PI))) * .02 * Math.exp(-(tl - .45) * 6) : 0;
        m.position.set(d.x, d.y + caida + reb, 0); m.rotation.set(0, 0, d.rz * (1 - u * .6)); m.visible = tl > 0;
      }
    }
    brasas.mat.uniforms.t.value = t;
    part.paso(dt); confeti.paso(dt, t);
    // cámara: parallax leve
    cam.position.x = lerp(cam.position.x, (V.px || 0) * .35, cl(dt * 3, 0, 1));
    cam.position.y = lerp(cam.position.y, (V.py || 0) * -.22, cl(dt * 3, 0, 1));
    cam.lookAt(cam.position.x * .6, cam.position.y * .6, 0);
    R.render(S, cam);
  }
  // calidad adaptativa: baja la resolución si no llega a ~50 fps
  function adaptar(f) {
    if (document.hidden) return;
    V.bajos = f < 48 ? (V.bajos || 0) + 1 : 0;
    if (V.bajos >= 3 && V.q > .6) { V.q = V.q > .9 ? .8 : .62; V.bajos = 0; medir(); }
    if (V.q <= .62 && f < 40) V.liviano = true;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); corriendo = false; } else if (!corriendo) { corriendo = true; tPrev = performance.now() / 1000; paso(); } });
  addEventListener('resize', medir);
  medir();
  await R.compileAsync(S, cam).catch(() => {});
  paso();

  return {
    THREE, R, S, cam, V, M, st, U, fps,
    medir, colocar, ir, orbitar, pose, aMundo, aPantalla, destino,
    set onDetras(f) { onDetras = f; },
    manoPantalla() { wr.R.getWorldPosition(mano); return aPantalla(mano.x, mano.y, mano.z); },
    robotPantalla() { const [x, y] = aPantalla(M.x, M.y + M.h * .5, M.z); return [x, y]; },
    rafaga(px, py, cant, fuerza) { const [x, y] = aMundo(px, py); confeti.rafaga(x, y, .3, cant, fuerza); },
    chispas(px, py, cant = 40) { // estallido de energía en un punto de la pantalla
      const [x, y] = aMundo(px, py);
      for (let i = 0; i < cant; i++) { const a = Math.random() * 6.283, s = .6 + Math.random() * 2.2; part.emite(x, y, .4, Math.cos(a) * s, Math.sin(a) * s, (Math.random() - .5), .5 + Math.random() * .5, .06 + Math.random() * .07, 0, 2); }
    },
    rayo(px, py, cant = 46) { // energía desde la mano hasta un punto
      wr.R.getWorldPosition(mano); const [x, y] = aMundo(px, py);
      for (let i = 0; i < cant; i++) {
        const u = Math.random(), dur = .35 + Math.random() * .2;
        const sx = mano.x, sy = mano.y, sz = mano.z;
        part.emite(lerp(sx, x, u * .15), lerp(sy, y, u * .15), sz, (x - sx) / dur * (.85 + Math.random() * .3), (y - sy) / dur * (.85 + Math.random() * .3) + (Math.random() - .5) * .8, -sz / dur, dur, .07 + Math.random() * .06, 0, 2);
      }
    },
    polvo() { prop.polvo(M.x, M.y, M.z, M.h); },
    util(nombre, on) {
      const u = U[nombre]; if (!u) return;
      if (on && !u.visible) { u.userData.ap = 0; u.userData.t0 = t; }
      u.visible = !!on;
    },
    brasas(a) { brasas.mat.uniforms.a.value = a; },
    detener() { cancelAnimationFrame(raf); corriendo = false; },
  };
}
