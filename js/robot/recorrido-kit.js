// Hapee · kit del robot del recorrido (home y agenda), copia de propuesta-home-v3k9/robot/robokit.js (25-11-2026).
// Reusa el robot del arcade (/juegos/js/bot.js → /js/robot/robot.js) y le suma propulsores:
// llamas en las suelas, luz naranja, estela de partículas y polvo al aterrizar.
import { cargarThree, crearBot } from './recorrido-bot.js?v=3';

export async function kit() {
  const K = await cargarThree();
  return K;
}

export function renderer(K, canvas, opt = {}) {
  const { THREE } = K;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.preserve });
  R.setClearColor(0x000000, 0);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = opt.exp || 1.05;
  const pm = new THREE.PMREMGenerator(R);
  K.env = pm.fromScene(new K.RoomEnvironment(), .04).texture; pm.dispose();
  return R;
}

export async function robot(K) { return crearBot(K); }

// ── partículas aditivas (pool fijo, sin GC) ──
export function particulas(K, n = 700) {
  const { THREE } = K;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), tam = new Float32Array(n), alf = new Float32Array(n);
  const v = new Float32Array(n * 3), vida = new Float32Array(n), ini = new Float32Array(n), tam0 = new Float32Array(n), gr = new Float32Array(n);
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
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  let k = 0;
  const C1 = new THREE.Color('#FFE2A8'), C2 = new THREE.Color('#FA5000'), C3 = new THREE.Color('#CD2349'), tmp = new THREE.Color();
  function emite(x, y, z, vx, vy, vz, life, size, grav = 0, tipo = 0) {
    const i = k; k = (k + 1) % n;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    v[i * 3] = vx; v[i * 3 + 1] = vy; v[i * 3 + 2] = vz;
    vida[i] = life; ini[i] = life; tam0[i] = size; gr[i] = grav;
    col[i * 3] = tipo ? .75 : 1; col[i * 3 + 1] = tipo ? .7 : .9; col[i * 3 + 2] = tipo ? .68 : .6;
    tam[i] = size; alf[i] = 1; geo.userData['t' + i] = tipo; vivas++;
  }
  let vivas = 0;
  function paso(dt) {
    // v16: sin partículas vivas no recorre ni re-sube los 4 búferes (antes: cada cuadro, aunque el robot estuviera quieto)
    if (!vivas) return;
    vivas = 0;
    for (let i = 0; i < n; i++) {
      if (vida[i] <= 0) { if (alf[i] !== 0) { alf[i] = 0; tam[i] = 0; } continue; }
      vida[i] -= dt; vivas++;
      const u = 1 - Math.max(0, vida[i]) / ini[i];
      pos[i * 3] += v[i * 3] * dt; pos[i * 3 + 1] += v[i * 3 + 1] * dt; pos[i * 3 + 2] += v[i * 3 + 2] * dt;
      v[i * 3 + 1] -= gr[i] * dt; v[i * 3] *= .97; v[i * 3 + 2] *= .97;
      const tp = geo.userData['t' + i];
      if (tp === 2) { // v18 energía: blanca → naranja, persiste y se apaga al final
        tmp.copy(C1).lerp(C2, u); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
        tam[i] = tam0[i] * (1 - u * .5); alf[i] = 1 - u * u;
      } else if (tp) { // polvo: gris cálido, crece y se apaga
        tam[i] = tam0[i] * (1 + u * 1.6); alf[i] = (1 - u) * .45;
      } else { // fuego: amarillo → naranja → magenta, se achica
        if (u < .35) tmp.copy(C1).lerp(C2, u / .35); else tmp.copy(C2).lerp(C3, (u - .35) / .65);
        col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
        tam[i] = tam0[i] * (1 - u * .7); alf[i] = (1 - u) * (1 - u);
      }
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    geo.attributes.tam.needsUpdate = true; geo.attributes.alf.needsUpdate = true;
  }
  function limpia() { vida.fill(0); vivas = 1; }
  return { pts, emite, paso, mat, limpia };
}

// ── propulsores en las suelas del robot ──
// bot.g mide ≈ 1 de alto con los pies en y = 0; las piernas están en x ≈ ±0,09.
export function propulsores(K, bot, part) {
  const { THREE } = K;
  const grupo = new THREE.Group();
  const llamas = [];
  const cono = (r, h, c, o) => {
    const g = new THREE.ConeGeometry(r, h, 18, 1, true); g.translate(0, h / 2, 0); g.rotateX(Math.PI);
    // tras girar: base ancha en y = 0 (la suela) y la punta hacia abajo, en y = -h
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  };
  for (const sx of [-.088, .088]) {
    const p = new THREE.Group(); p.position.set(sx, .012, .01);
    const a = cono(.06, .34, '#FA5000', .7), b = cono(.034, .22, '#FFE2B0', 1), c = cono(.085, .46, '#CD2349', .32);
    p.add(c, a, b); grupo.add(p); llamas.push(p);
  }
  // los conos se definen apuntando hacia abajo: escala y = largo de la llama
  const luz = new THREE.PointLight(0xff6a1a, 0, 3, 2); luz.position.set(0, -.05, .15); grupo.add(luz);
  bot.g.add(grupo);
  const wp = new THREE.Vector3(), wv = new THREE.Vector3();
  let acc = 0;
  // fuerza ∈ [0,1]; escala = tamaño del robot en mundo (para partículas)
  function paso(t, dt, fuerza, escala, vel, liviano) {
    const f = Math.max(0, fuerza);
    for (let i = 0; i < 2; i++) {
      const p = llamas[i], fl = 1 + .18 * Math.sin(t * 47 + i * 2.1) + .1 * Math.sin(t * 83 + i);
      p.visible = f > .02;
      p.scale.set(.6 + .5 * f, Math.max(.001, f * fl), .6 + .5 * f);
    }
    luz.intensity = liviano ? 0 : f * 3.2 * (1 + .15 * Math.sin(t * 40));
    if (!part || f < .05 || liviano) return;
    acc += dt * (60 + 240 * f);
    while (acc > 1) {
      acc -= 1;
      const p = llamas[Math.random() < .5 ? 0 : 1];
      p.getWorldPosition(wp);
      wv.set(0, -1, 0).transformDirection(bot.g.matrixWorld);
      const sp = (1.2 + 1.6 * f) * escala;
      part.emite(wp.x + (Math.random() - .5) * .03 * escala, wp.y - .04 * escala, wp.z,
        wv.x * sp + (Math.random() - .5) * .5 * escala - (vel ? vel.x * .35 : 0), wv.y * sp - (vel ? vel.y * .35 : 0), (Math.random() - .5) * .3 * escala,
        .3 + Math.random() * .35, (.11 + .12 * f) * escala, -.6 * escala, 0);
    }
  }
  function polvo(escala) {
    if (!part || !part.pts.visible) return;
    bot.g.getWorldPosition(wp);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, s = (.5 + Math.random() * .8) * escala;
      part.emite(wp.x + Math.cos(a) * .05 * escala, wp.y + .02 * escala, wp.z + Math.sin(a) * .05 * escala,
        Math.cos(a) * s, (.1 + Math.random() * .25) * escala, Math.sin(a) * s * .5, .5 + Math.random() * .4, .09 * escala, .4 * escala, 1);
    }
  }
  return { grupo, paso, polvo };
}

export function luces(K, S) {
  const { THREE } = K;
  S.environment = K.env;
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(2, 4, 5); S.add(key);
  const rim = new THREE.DirectionalLight(0xff6a2a, 2.0); rim.position.set(-3, 2.5, -3); S.add(rim);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x331a12, .5); S.add(hemi);
  return { key, rim, hemi };
}

// ── v18 (13-12-2026): utilería de los gestos por sección, la misma del pitch animado ──
// trofeo (copa dorada en la mano), caos operativo (ventanas de herramientas y cables enredados) y confeti.
// Todo en unidades del robot (alto 1); se crea una vez y se muestra/oculta (sin GC ni recompilar shaders).
export function utileria(K, S) {
  const { THREE } = K;
  const oro = new THREE.MeshPhysicalMaterial({ color: '#f3b23a', metalness: 1, roughness: .22, clearcoat: .5, clearcoatRoughness: .2 });
  const trofeo = new THREE.Group();
  {
    const perfil = [[0, 0], [.1, 0], [.1, .025], [.07, .035], [.03, .05], [.022, .1], [.03, .12], [.045, .13], [.09, .17], [.11, .22], [.115, .27], [.105, .275], [0, .26]].map(([x, y]) => new THREE.Vector2(x, y));
    trofeo.add(new THREE.Mesh(new THREE.LatheGeometry(perfil, 32), oro));
    for (const sd of [-1, 1]) {
      const asa = new THREE.Mesh(new THREE.TorusGeometry(.045, .011, 8, 20, Math.PI * 1.2), oro);
      asa.position.set(sd * .112, .215, 0); asa.rotation.z = sd > 0 ? -Math.PI * .6 : Math.PI * 1.6; trofeo.add(asa);
    }
    const base = new THREE.Mesh(new K.RoundedBoxGeometry(.17, .045, .13, 2, .012), new THREE.MeshPhysicalMaterial({ color: '#3a1712', roughness: .35, clearcoat: .6 }));
    base.position.y = -.022; trofeo.add(base);
    const est = new THREE.Mesh(new THREE.CircleGeometry(.03, 5), new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false }));
    est.position.set(0, .2, .108); trofeo.add(est);
  }
  trofeo.visible = false; S.add(trofeo);

  const caos = new THREE.Group(), vent = [];
  const tex = i => {
    const c = document.createElement('canvas'); c.width = 160; c.height = 120; const x = c.getContext('2d');
    x.fillStyle = '#f4eeee'; x.beginPath(); x.roundRect(3, 3, 154, 114, 12); x.fill();
    x.fillStyle = '#d9cfd0'; x.fillRect(3, 3, 154, 20);
    for (const [cx, cc] of [[18, '#ff5f57'], [31, '#febc2e'], [44, '#28c840']]) { x.fillStyle = cc; x.beginPath(); x.arc(cx, 13, 4, 0, 7); x.fill(); }
    x.fillStyle = '#b9aeb0';
    if (i % 3 === 0) for (let r = 0; r < 4; r++) x.fillRect(14, 34 + r * 18, 70 + (r * 37 % 60), 8);
    else if (i % 3 === 1) for (let r = 0; r < 4; r++) x.fillRect(18 + r * 34, 104 - (16 + r * 23 % 50), 22, 16 + r * 23 % 50);
    else { x.fillRect(14, 34, 56, 56); for (let r = 0; r < 4; r++) x.fillRect(80, 38 + r * 15, 64, 7); }
    if (i % 2) { x.strokeStyle = '#e0473a'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(118, 80); x.lineTo(140, 102); x.moveTo(140, 80); x.lineTo(118, 102); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.26, .195), new THREE.MeshBasicMaterial({ map: tex(i), transparent: true, opacity: .93, side: THREE.DoubleSide }));
    m.userData = { a: i / 7 * Math.PI * 2, r: .4 + (i % 3) * .07, y: .3 + (i * .37 % 1) * .75, v: .45 + (i % 4) * .12, f: i * 1.7 };
    caos.add(m); vent.push(m);
  }
  const cab = new THREE.MeshStandardMaterial({ color: '#2a1416', roughness: .5 });
  for (let j = 0; j < 5; j++) {
    const pts = [];
    for (let i = 0; i < 9; i++) { const a = j * 1.7 + i * 1.1; pts.push(new THREE.Vector3(Math.cos(a) * (.24 + .16 * Math.sin(i * 2.3 + j)), .22 + (i / 8) * .95 + .08 * Math.sin(i * 3 + j), Math.sin(a) * (.22 + .14 * Math.cos(i + j)))); }
    caos.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, .006, 5, false), cab));
  }
  caos.visible = false; S.add(caos);

  // confeti: cuadritos de marca con gravedad y giro aparente
  const n = 300, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), tam = new Float32Array(n), alf = new Float32Array(n), fase = new Float32Array(n), v = new Float32Array(n * 3), vida = new Float32Array(n);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('tam', new THREE.BufferAttribute(tam, 1)); geo.setAttribute('alf', new THREE.BufferAttribute(alf, 1)); geo.setAttribute('fase', new THREE.BufferAttribute(fase, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { esc: { value: 300 }, t: { value: 0 } }, transparent: true, depthWrite: false, vertexColors: true,
    vertexShader: 'attribute float tam;attribute float alf;attribute float fase;varying vec3 vC;varying float vA;varying float vF;uniform float esc;uniform float t;void main(){vC=color;vA=alf;vF=sin(t*9.+fase);vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=tam*esc/-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying vec3 vC;varying float vA;varying float vF;void main(){vec2 p=gl_PointCoord-.5;if(abs(p.x)>.5*abs(vF)+.06||abs(p.y)>.28)discard;gl_FragColor=vec4(vC*(.75+.25*vF),vA);}'
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; S.add(pts);
  const PAL = ['#FA5000', '#CD2349', '#FFB36B', '#FFFFFF', '#FF7A2E', '#F0407A'].map(c => new THREE.Color(c));
  let k = 0, vivas = 0;
  function rafaga(x, y, z, cant, fuerza, escala) {
    for (let j = 0; j < cant; j++) {
      const i = k; k = (k + 1) % n;
      const a = Math.random() * Math.PI * 2, s = (1 + Math.random() * 2.6) * fuerza;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      v[i * 3] = Math.cos(a) * s; v[i * 3 + 1] = Math.abs(Math.sin(a)) * s * 1.3 + 1.2 * fuerza; v[i * 3 + 2] = (Math.random() - .5) * 2;
      vida[i] = 1.8 + Math.random() * 1.4; const c = PAL[(Math.random() * PAL.length) | 0];
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; tam[i] = (.07 + Math.random() * .06) * escala; alf[i] = 1; fase[i] = Math.random() * 6.3; vivas++;
    }
  }
  function paso(dt, t, g) {
    mat.uniforms.t.value = t;
    if (!vivas) return; vivas = 0;
    for (let i = 0; i < n; i++) {
      if (vida[i] <= 0) { if (alf[i]) { alf[i] = 0; tam[i] = 0; } continue; }
      vida[i] -= dt; vivas++;
      v[i * 3 + 1] -= g * dt; v[i * 3] *= .985; v[i * 3 + 1] *= .985; v[i * 3 + 2] *= .985;
      pos[i * 3] += (v[i * 3] + Math.sin(fase[i] + vida[i] * 3) * .25 * g / 4) * dt; pos[i * 3 + 1] += v[i * 3 + 1] * dt; pos[i * 3 + 2] += v[i * 3 + 2] * dt;
      alf[i] = Math.min(1, vida[i] / .6);
    }
    for (const a of ['position', 'tam', 'alf', 'color']) geo.attributes[a].needsUpdate = true;
  }
  return { trofeo, caos, vent, confeti: { pts, mat, rafaga, paso, vivas: () => vivas } };
}
