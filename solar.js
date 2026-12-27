// Cảnh hệ Mặt Trời. Chỉ khởi tạo khi mở mục này lần đầu, và chỉ chạy khi mục đang mở.
{
  const { THREE } = LIB, RAD = Math.PI / 180, FOV = 40, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const el = document.getElementById('sky'), lab = document.getElementById('tags'), pen = lab.getContext('2d');
  const YEAR = 48; // số giây Trái Đất đi một vòng
  let renderer, scene, camera, sky, dome, sunMat, belt, on = false, playing = true, time = 0, last = 0, W, H, lang = 'vi', picked = null, raf = 0;
  const bodies = {}, now = { rel: .5, el: .42, d: 90, ox: 0, oy: 0 }, want = { ...now }, target = new THREE.Vector3(), slide = new THREE.Vector3(), V = new THREE.Vector3();

  const pic = (name, use) => fetch(`space/${name}.webp`).then(r => { if (!r.ok) throw Error(r.status); return r.blob() }).then(b => new Promise((ok, no) => {
    const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(b);
  })).then(i => { const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; use(t) }).catch(e => console.warn('space/' + name, e));
  function glow(stops, size) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([a, k]) => g.addColorStop(a, k)); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(size); return s;
  }
  const rim = (color, r, power) => new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.ShaderMaterial({ // viền khí quyển, sáng ở phía Mặt Trời
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } },
    vertexShader: 'varying float f,s;void main(){vec4 w=modelMatrix*vec4(position,1.);vec3 n=normalize(mat3(modelMatrix)*normal);f=1.-max(dot(n,normalize(cameraPosition-w.xyz)),0.);s=smoothstep(-.35,.6,dot(n,normalize(-w.xyz)));gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform vec3 c;varying float f,s;void main(){gl_FragColor=vec4(c*pow(f,${power}.)*s*1.3,1.);}`
  }));
  function ring(r0, r1, mat) {
    const g = new THREE.RingGeometry(r0, r1, 160, 1), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - r0) / (r1 - r0), .5);
    const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; return m;
  }
  const loop = (r, color, opacity) => { const p = []; for (let i = 0; i < 256; i++) p.push(new THREE.Vector3(Math.cos(i / 128 * Math.PI) * r, 0, Math.sin(i / 128 * Math.PI) * r)); return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })) };

  function build() {
    renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor('#05061a');
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(FOV, 1, .05, 900);
    scene.add(new THREE.AmbientLight('#c4ccff', 1)); scene.add(new THREE.PointLight('#fff3dd', 3.4, 0, 0));
    // dải Ngân Hà
    dome = new THREE.Group(); sky = new THREE.Group(); sky.rotation.set(0, Math.PI * .5 - .75, 0); const lean = new THREE.Group(); lean.rotation.set(-.3, 0, .38); lean.add(sky); dome.add(lean); scene.add(dome);
    pic('milkyway', t => sky.add(new THREE.Mesh(new THREE.SphereGeometry(500, 64, 40), new THREE.MeshBasicMaterial({ map: t, color: '#b4b4d0', side: THREE.BackSide, depthWrite: false }))));
    { // sao gần, nhiều màu
      const P = [], C = [], tint = ['#ffffff', '#bcd0ff', '#ffe2b8', '#ffc9c9'].map(c => new THREE.Color(c));
      for (let i = 0; i < 1400; i++) { const z = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - z * z), k = tint[Math.random() * 4 | 0], b = .35 + Math.random() * .65; P.push(400 * s * Math.cos(a), 400 * z, 400 * s * Math.sin(a)); C.push(k.r * b, k.g * b, k.b * b) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      const dot = glow([[0, '#fff'], [.25, '#fffc'], [1, '#0000']], 1).material.map;
      sky.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 3.4, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    }
    for (const p of PLANETS) {
      const hub = new THREE.Group(), tilt = new THREE.Group(); hub.add(tilt); tilt.rotation.z = -p.tilt * RAD; scene.add(hub);
      const mat = p.id === 'sun' ? sunMat = new THREE.ShaderMaterial({
        uniforms: { t: { value: 0 }, m: { value: null }, on: { value: 0 } },
        vertexShader: 'varying vec2 u;varying float f;void main(){u=uv;vec4 q=modelViewMatrix*vec4(position,1.);f=dot(normalize(normalMatrix*normal),normalize(-q.xyz));gl_Position=projectionMatrix*q;}',
        fragmentShader: 'uniform float t,on;uniform sampler2D m;varying vec2 u;varying float f;void main(){vec3 a=texture2D(m,u+vec2(t*.004,0.)).rgb,b=texture2D(m,vec2(u.x-t*.003,u.y)+.03*sin(vec2(u.y*30.+t*.4,u.x*40.+t*.3))*.3).rgb;vec3 k=mix(vec3(1.,.62,.12),a*.55+b*.65,on);k=mix(vec3(1.,.5,.08),k*vec3(1.1,1.4,1.5),smoothstep(0.,.75,f))+vec3(.35,.2,.05)*pow(1.-max(f,0.),2.);gl_FragColor=vec4(k,1.);}'
      }) : new THREE.MeshStandardMaterial({ color: p.c, roughness: 1, metalness: 0 });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(p.r, 64, 48), mat); tilt.add(ball);
      const b = bodies[p.id] = { ...p, hub, tilt, ball, at: Math.random() * 6.283 };
      pic(p.id, t => { if (p.id === 'sun') { mat.uniforms.m.value = t; mat.uniforms.on.value = 1 } else { mat.map = t; mat.color.set('#fff'); mat.needsUpdate = true } });
      if (p.o && p.id !== 'moon') scene.add(b.line = loop(p.o, '#a9c0ff', .28));
    }
    bodies.sun.hub.add(glow([[0, '#fff2c0'], [.2, '#ffc45ccc'], [.42, '#ff8a2a55'], [1, '#0000']], 21), glow([[0, '#ffb45a66'], [.35, '#ff7a2a22'], [1, '#0000']], 52));
    const e = bodies.earth, cloud = new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, roughness: 1 });
    e.clouds = new THREE.Mesh(new THREE.SphereGeometry(1.018, 64, 48), cloud); e.tilt.add(e.clouds); pic('clouds', t => { t.colorSpace = THREE.NoColorSpace; cloud.alphaMap = t; cloud.opacity = .95; cloud.needsUpdate = true });
    e.hub.add(rim('#69b4ff', 1.05, 3), bodies.moon.line = loop(bodies.moon.o, '#ffffff', .3));
    bodies.venus.hub.add(rim('#ffdca0', .93, 3)); bodies.mars.hub.add(rim('#ff9a70', .74, 4)); bodies.uranus.hub.add(rim('#b8f6ff', 1.48, 3)); bodies.neptune.hub.add(rim('#6f9bff', 1.43, 3));
    const sr = new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.8, 1.5), side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false });
    bodies.saturn.tilt.add(ring(2.5, 4.7, sr)); pic('ring', t => { sr.map = t; sr.opacity = 1; sr.needsUpdate = true });
    bodies.uranus.tilt.add(ring(2.15, 2.22, new THREE.MeshBasicMaterial({ color: '#cfeff2', side: THREE.DoubleSide, transparent: true, opacity: .35, depthWrite: false })));
    { // vành đai tiểu hành tinh
      belt = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.07, 0), new THREE.MeshStandardMaterial({ color: '#a89a88', roughness: 1, flatShading: true }), 900); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      for (let i = 0; i < 900; i++) { const a = Math.random() * 6.283, r = 21.2 + (Math.random() + Math.random() - 1) * 1.1; q.set(Math.random(), Math.random(), Math.random(), 1).normalize(); s.setScalar(.4 + Math.random() ** 2 * 1.6); belt.setMatrixAt(i, m.compose(V.set(Math.cos(a) * r, (Math.random() - .5) * .8, Math.sin(a) * r), q, s)) }
      scene.add(belt);
    }
    addEventListener('resize', size); size(); place(0); now.d = want.d = far() * 1.6; want.d = far();
  }

  // ---- khung nhìn
  const fit = (r, part) => r / Math.sin(Math.atan(part * Math.tan(FOV / 2 * RAD) * Math.min(1, W / H)));
  const far = () => W < 760 ? fit(26, .95) : fit(38, .95);
  const reach = b => b.id === 'saturn' ? 4 : b.id === 'sun' ? 6 : b.r;
  function size() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; const r = Math.min(devicePixelRatio, 2); lab.width = W * r; lab.height = H * r; pen.setTransform(r, 0, 0, r, 0, 0); if (!picked) want.d = far() }
  const limit = d => picked ? Math.min(reach(bodies[picked]) * 30, Math.max(reach(bodies[picked]) * 1.7, d)) : Math.min(170, Math.max(14, d));
  const base = () => { if (!picked || picked === 'sun') return 0; const p = bodies[picked].hub.position; return Math.atan2(p.x, p.z) + Math.PI }; // hướng về phía Mặt Trời, để thấy mặt được chiếu sáng
  const wrap = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;

  function place(dt) {
    time += dt;
    for (const id in bodies) {
      const b = bodies[id];
      if (b.o && id !== 'moon') { const a = b.at + time * 2 * Math.PI / (YEAR * (b.y / 365) ** .62); b.hub.position.set(Math.cos(a) * b.o, 0, -Math.sin(a) * b.o) }
      if (b.d) b.ball.rotation.y += dt * Math.sign(b.d) * (id === 'sun' ? .05 : .55 * (24 / Math.abs(b.d)) ** .3);
    }
    const m = bodies.moon, a = m.at + time * 2 * Math.PI / 11; m.hub.position.set(Math.cos(a) * m.o, 0, -Math.sin(a) * m.o).add(bodies.earth.hub.position); m.ball.rotation.y = a + Math.PI; // luôn quay một mặt về Trái Đất
    bodies.earth.clouds.rotation.y = bodies.earth.ball.rotation.y * 1.08; belt.rotation.y = time * .035; sunMat.uniforms.t.value = time;
  }
  function frame(t) {
    const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; const ease = still ? 1 : 1 - Math.exp(-dt * 3.2);
    place(playing ? dt * (picked ? .45 : 1) : 0);
    if (!fingers.size && !picked && playing && !still) want.rel += dt * .02;
    for (const k of ['rel', 'el', 'd', 'ox', 'oy']) now[k] += (want[k] - now[k]) * ease; slide.multiplyScalar(1 - ease);
    target.copy(picked ? bodies[picked].hub.position : V.set(0, 0, 0)).add(slide);
    const az = base() + now.rel, c = Math.cos(now.el); camera.position.set(Math.sin(az) * c, Math.sin(now.el), Math.cos(az) * c).multiplyScalar(now.d).add(target); camera.lookAt(target);
    camera.setViewOffset(W, H, now.ox * W, now.oy * H, W, H); dome.position.copy(camera.position); dome.rotation.y = az * .85; camera.updateMatrixWorld();
    for (const id in bodies) if (bodies[id].line) bodies[id].line.material.opacity = id === picked ? .8 : id === 'moon' ? (now.d < 40 ? .35 : 0) : .28;
    renderer.render(scene, camera); tags();
  }
  const run = t => { if (!on) return; frame(t); raf = requestAnimationFrame(run) };

  // ---- vị trí trên màn hình: tâm, bán kính, độ xa
  function spot(b) { const z = b.hub.position.distanceTo(camera.position); V.copy(b.hub.position).project(camera); return V.z > 1 ? null : [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H, b.r / z / Math.tan(FOV / 2 * RAD) * H / 2, z] }
  function tags() {
    pen.clearRect(0, 0, W, H); const used = [], list = Object.values(bodies).filter(b => b.id !== picked).map(b => [b, spot(b)]).filter(x => x[1]).sort((a, b) => (a[0].id === 'moon') - (b[0].id === 'moon') || a[1][3] - b[1][3]);
    const sel = picked && spot(bodies[picked]);
    pen.font = '800 15px Nunito, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
    for (const [b, [x, y, r, z]] of list) {
      if (b.id === 'moon' && now.d > 40 || sel && z > sel[3] && Math.hypot(x - sel[0], y - sel[1]) < sel[2] + 10) continue;
      const w = pen.measureText(b[lang]).width / 2 + 5, ty = y + r + 14, k = [x - w, ty - 10, x + w, ty + 10]; if (used.some(u => k[0] < u[2] && k[2] > u[0] && k[1] < u[3] && k[3] > u[1])) continue; used.push(k);
      if (r < 5) { pen.beginPath(); pen.arc(x, y, 9, 0, 7); pen.strokeStyle = b.c; pen.lineWidth = 1.5; pen.stroke() }
      pen.lineWidth = 4; pen.strokeStyle = '#05061acc'; pen.strokeText(b[lang], x, ty); pen.fillStyle = '#fff'; pen.fillText(b[lang], x, ty);
    }
  }
  function pick(x, y) { // vật ở gần người xem được ưu tiên; hành tinh nhỏ có vùng chạm rộng hơn
    let best = null, score = 1; for (const b of Object.values(bodies)) { const s = spot(b); if (!s || b.id === 'moon' && now.d > 40) continue; const d = Math.hypot(s[0] - x, s[1] - y) / Math.max(s[2], b.id === 'moon' ? 16 : 24); if (d < score) { score = d; best = b.id } } return best;
  }

  const fingers = new Map(); let moved = 0, pinch = 0;
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); if (fingers.size === 1) moved = 0; pinch = 0 });
  el.addEventListener('pointermove', e => {
    const p = fingers.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && bodies.sun) el.classList.toggle('hot', !!pick(e.clientX, e.clientY)); return }
    const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY; fingers.set(e.pointerId, e); moved += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 1) { want.rel -= dx * .006; want.el = Math.max(-1.3, Math.min(1.45, want.el + dy * .005)) }
    else { const [a, b] = [...fingers.values()], gap = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) want.d = now.d = limit(now.d * pinch / gap); pinch = gap; moved = 99 }
  });
  const lift = e => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (e.type === 'pointerup' && moved < 8) Solar.onpick?.(pick(e.clientX, e.clientY)) };
  el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
  el.addEventListener('wheel', e => { e.preventDefault(); want.d = limit(want.d * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .003)) }, { passive: false });

  function focus(id) {
    const from = target.clone(), az = base() + now.rel; picked = id; const to = id ? bodies[id].hub.position : V.set(0, 0, 0); slide.copy(from).sub(to);
    now.rel = wrap(az - base()); want.rel = id && id !== 'sun' ? .75 : now.rel; want.el = id === 'saturn' ? .42 : id ? .22 : .42; want.d = id ? fit(reach(bodies[id]), W < 760 ? .54 : .5) : far();
  }
  window.Solar = {
    onpick: null, frame, now, want, spot: id => spot(bodies[id]), pick,
    open() { if (!renderer) build(); on = true; last = performance.now(); cancelAnimationFrame(raf); if (window.FREEZE) frame(0); else raf = requestAnimationFrame(run) },
    close() { on = false; if (renderer) { picked = null; focus(null) } },
    select: focus, zoom(f) { want.d = limit(want.d * f) }, play(p) { playing = p }, lang(l) { lang = l }, shift(x, y) { want.ox = x; want.oy = y }
  };
}
