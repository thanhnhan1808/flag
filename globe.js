// Quả địa cầu 3D. Mọi thứ khác điều khiển nó qua window.Globe.
{
  const { THREE, feature, mesh, neighbors, geoEquirectangular, geoPath, geoContains, geoBounds, geoArea, geoGraticule10 } = LIB;
  const RAD = Math.PI / 180, FOV = 32, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const PASTEL = ['#ff9f8c', '#ffd766', '#8bdc9f', '#a6b1f2', '#5fcfc4', '#f7b3d2'];
  const BORDER = '#0b5560', byKey = Object.fromEntries(COUNTRIES.map(c => [c.k, c]));
  const ISLES = [ // nhãn riêng cho hai quần đảo quá nhỏ để vẽ thành hình
    { vi: 'Quần đảo Hoàng Sa (Việt Nam)', en: 'Hoàng Sa (Paracel) Islands', p: [112, 16.4], d: [[-.5, .3], [.2, .5], [.5, 0], [-.2, -.4], [.1, -.1]] },
    { vi: 'Quần đảo Trường Sa (Việt Nam)', en: 'Trường Sa (Spratly) Islands', p: [113.8, 9.6], d: [[-1.5, .3], [-.6, 1.4], [.5, 1], [.9, -.2], [-.3, -.6], [-1.3, -1.2], [.1, .3]] }];

  // ---- dữ liệu bản đồ
  const geoms = WORLD.objects.countries.geometries, near = neighbors(geoms), tint = [];
  geoms.forEach((g, i) => { const used = near[i].map(j => tint[j]); let c = i % 6; while (used.includes(c)) { c = (c + 1) % 6; if (c === i % 6) break } tint[i] = c });
  const lands = geoms.map((g, i) => {
    const f = feature(WORLD, g), k = g.properties.k;
    return { k, name: g.properties.n, f, b: geoBounds(f), color: k ? PASTEL[tint[i]] : g.properties.n === 'Antarctica' ? '#f4fbfb' : '#dfe7e2' };
  });
  const landOf = Object.fromEntries(lands.filter(l => l.k).map(l => [l.k, l]));

  const v3 = (lon, lat, r = 1) => new THREE.Vector3(r * Math.cos(lat * RAD) * Math.cos(lon * RAD), r * Math.sin(lat * RAD), -r * Math.cos(lat * RAD) * Math.sin(lon * RAD));
  for (const c of COUNTRIES) c.v = v3(...c.p);
  for (const s of ISLES) { s.v = v3(...s.p); s.dots = s.d.map(([x, y]) => v3(s.p[0] + x, s.p[1] + y)) }

  // ---- cảnh
  const el = document.getElementById('gl'), lab = document.getElementById('labels'), pen = lab.getContext('2d');
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .05, 60);
  scene.add(new THREE.HemisphereLight('#ffffff', '#bfe9ea', 2.3));
  const sun = new THREE.DirectionalLight('#fff6df', 1.3); sun.position.set(-3, 3, 4); scene.add(sun);
  const globe = new THREE.Group(); scene.add(globe);

  function paintMap(W) {
    const c = document.createElement('canvas'); c.width = W; c.height = W / 2;
    const x = c.getContext('2d'), pr = geoEquirectangular().scale(W / 2 / Math.PI).translate([W / 2, W / 4]), path = geoPath(pr, x);
    x.fillStyle = '#b5ebee'; x.fillRect(0, 0, W, W / 2);
    x.strokeStyle = '#8fd9de'; x.lineWidth = W / 4096; x.beginPath(); path(geoGraticule10()); x.stroke();
    x.lineJoin = 'round'; x.strokeStyle = '#8adbe0'; x.lineWidth = W / 340; x.beginPath(); for (const l of lands) path(l.f); x.stroke();
    x.lineWidth = W / 4096;
    for (const l of lands) { x.beginPath(); path(l.f); x.fillStyle = l.color; x.fill(); x.strokeStyle = l.color; x.stroke() }
    return c;
  }
  const tex = new THREE.CanvasTexture(paintMap(small ? 4096 : Math.min(8192, renderer.capabilities.maxTextureSize)));
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.MeshPhongMaterial({ map: tex, specular: '#335a5e', shininess: 28 }));
  globe.add(ball);

  { // biên giới là đường 3D nên luôn nét khi phóng to
    const pts = [];
    for (const line of mesh(WORLD, WORLD.objects.countries).coordinates) for (let i = 1; i < line.length; i++) pts.push(v3(...line[i - 1], 1.001), v3(...line[i], 1.001));
    globe.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: BORDER, transparent: true, opacity: .75 })));
  }
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.18, 64, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=normalize(q.xyz);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying vec3 n,p;void main(){float a=pow(clamp(dot(n,p)*1.75,0.,1.),3.2);gl_FragColor=vec4(.62,1.,.96,1.)*a*.75;}'
  })));
  { // sao
    const P = [], n = 900;
    for (let i = 0; i < n; i++) { const z = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - z * z), r = 14 + Math.random() * 14; P.push(r * s * Math.cos(a), r * z, r * s * Math.sin(a)) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const d = document.createElement('canvas'); d.width = d.height = 32; const x = d.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, '#fff'); gr.addColorStop(.3, '#ffffffcc'); gr.addColorStop(1, '#fff0'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    globe.stars = new THREE.Points(g, new THREE.PointsMaterial({ size: .16, map: new THREE.CanvasTexture(d), transparent: true, depthWrite: false, color: '#eafffb' }));
    scene.add(globe.stars);
  }
  const toy = (geo, color, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color, shininess: 50 })); m.position.set(x, y, z); return m };
  const moon = toy(new THREE.SphereGeometry(.17, 32, 24), '#fff1c4', -1.75, .95, -1.2);
  for (const [a, b, r] of [[.4, .5, .045], [-.3, .1, .06], [.35, -.35, .035]]) { const d = new THREE.Vector3(a, b, .8).setLength(.17 - r * .55); moon.add(toy(new THREE.SphereGeometry(r, 16, 12), '#f0d892', d.x, d.y, d.z)) }
  scene.add(moon);
  const plane = new THREE.Group(), orbit = new THREE.Group(); // máy bay đồ chơi, mũi hướng +x
  {
    const body = toy(new THREE.CapsuleGeometry(.016, .07, 6, 14), '#ffffff'); body.rotation.z = Math.PI / 2;
    const wing = toy(new THREE.BoxGeometry(.028, .005, .13), '#ff7a66'), tail = toy(new THREE.BoxGeometry(.016, .005, .05), '#ff7a66', -.046, .004), fin = toy(new THREE.BoxGeometry(.018, .03, .005), '#ffcf4a', -.046, .019);
    plane.add(body, wing, tail, fin); plane.position.set(0, 1.13, 0); orbit.add(plane); orbit.rotation.order = 'YXZ'; scene.add(orbit);
  }

  // ---- nước đang chọn: nhô lên khỏi mặt cầu, phủ quốc kỳ
  const raised = new THREE.Group(); globe.add(raised);
  let picked = null, rise = 0, height = .02;
  const flagCache = {};
  const flagImage = k => flagCache[k] ||= new Promise((ok, no) => {
    const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(FLAGS[k]);
  });
  function clearRaised() { for (const m of [...raised.children]) { raised.remove(m); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose() } }
  function raiseLand(k) {
    clearRaised(); picked = k; rise = 0;
    const land = landOf[k]; if (!land) return;
    let [[w, s], [e, n]] = land.b; if (e < w) e += 360;
    const pad = Math.max(.05, (n - s) * .02); w -= pad; e += pad; s = Math.max(-90, s - pad); n = Math.min(90, n + pad);
    const px = Math.min((small ? 1024 : 2048) / Math.max(e - w, n - s), 400), W = Math.max(8, Math.round((e - w) * px)), H = Math.max(8, Math.round((n - s) * px));
    const proj = geoEquirectangular().rotate([-(w + e) / 2, 0]).center([0, (s + n) / 2]).scale(px / RAD).translate([W / 2, H / 2]).precision(.1);
    const sheet = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); return [c, x, geoPath(proj, x)] };
    const layer = (c, r) => {
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const g = new THREE.SphereGeometry(1, Math.ceil(Math.max(12, (e - w) / 1.5)), Math.ceil(Math.max(12, (n - s) / 1.5)), (w + 180) * RAD, (e - w) * RAD, (90 - n) * RAD, (n - s) * RAD);
      const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ map: t, alphaTest: .5, specular: '#222', shininess: 10 })); m.userData.r = r; raised.add(m); return t;
    };
    const [side, sx, sp] = sheet(); sx.fillStyle = '#0b5560'; sx.beginPath(); sp(land.f); sx.fill();
    const N = 12; for (let i = 1; i < N; i++) layer(side, i / N);
    const [top, tx, tp] = sheet(), edge = Math.max(2, Math.min(W, H) / 90);
    const paint = img => {
      tx.clearRect(0, 0, W, H); tx.save(); tx.beginPath(); tp(land.f); tx.clip(); tx.fillStyle = land.color; tx.fillRect(0, 0, W, H);
      if (img) {
        const polys = land.f.geometry.type === 'Polygon' ? [land.f] : land.f.geometry.coordinates.map(c => ({ type: 'Polygon', coordinates: c }));
        const area = polys.map(p => geoArea(p)), big = Math.max(...area);
        const main = polys.filter((p, i) => area[i] > big * .25), [[x0, y0], [x1, y1]] = tp.bounds({ type: 'GeometryCollection', geometries: main.map(p => p.geometry || p) });
        if (k === 'VN') { // ngôi sao nằm trọn trên miền Bắc
          const [cx, cy] = proj([105, 21.75]), f = 5.4 * px, h = f * .75 * .95;
          tx.fillStyle = '#da251d'; tx.fillRect(0, 0, W, H); tx.drawImage(img, cx - f / 2, cy - h / 2, f, h);
        } else {
        tx.drawImage(img, 0, 0, W, H);
        // phủ kín phần lãnh thổ chính, giữ đúng tỉ lệ lá cờ trên mặt cầu
        const squeeze = Math.cos((s + n) / 2 * RAD), bw = (x1 - x0) * squeeze, bh = y1 - y0, fh = Math.max(bh, bw * .75), fw = fh / .75 / squeeze;
        tx.drawImage(img, (x0 + x1 - fw) / 2, (y0 + y1 - fh) / 2, fw, fh);
        }
      }
      tx.restore(); tx.beginPath(); tp(land.f); tx.strokeStyle = '#fff'; tx.lineWidth = edge; tx.lineJoin = 'round'; tx.stroke();
    };
    paint(); const t = layer(top, 1);
    height = Math.min(.035, Math.max(.0015, Math.sqrt(geoArea(land.f)) * .11));
    flagImage(k).then(i => { if (picked === k) { paint(i); t.needsUpdate = true } }).catch(() => {});
  }

  // ---- góc nhìn
  const now = { lon: 105, lat: 12, d: 4, ox: 0, oy: 0 }, want = { ...now }, spin = { x: 0, y: 0 };
  let W, H, home = 4, idle = true, names = false, playing = false, hover = null, lang = 'vi';
  const fit = part => 1 / Math.sin(Math.atan(part * Math.tan(FOV / 2 * RAD) * Math.min(1, W / H)));
  function size() {
    W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const r = Math.min(devicePixelRatio, 2); lab.width = W * r; lab.height = H * r; pen.setTransform(r, 0, 0, r, 0, 0);
    const was = home; home = fit(W < 760 ? .9 : .76); want.d *= home / was; now.d *= home / was;
  }
  size(); addEventListener('resize', size);
  const clampD = d => Math.min(home * 1.15, Math.max(1.12, d));
  const perPx = () => 2 * (now.d - 1) * Math.tan(FOV / 2 * RAD) / H / RAD;

  // ---- chạm, kéo, chụm hai ngón
  const fingers = new Map(); let moved = 0, pinch = 0;
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); if (fingers.size === 1) moved = 0; pinch = 0; idle = false; spin.x = spin.y = 0 });
  el.addEventListener('pointermove', e => {
    const p = fingers.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') aim(e); return }
    const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY; fingers.set(e.pointerId, e); moved += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 1) {
      const k = Math.min(perPx(), .4), kx = k / Math.max(.35, Math.cos(now.lat * RAD));
      want.lon = now.lon -= dx * kx; want.lat = now.lat = Math.max(-85, Math.min(85, now.lat + dy * k)); spin.x = -dx * kx; spin.y = dy * k;
    } else {
      const [a, b] = [...fingers.values()], gap = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) want.d = now.d = clampD(1 + (now.d - 1) * pinch / gap); pinch = gap; moved = 99;
    }
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId)) return; pinch = 0;
    if (e.type === 'pointerup' && moved < 8 && !playing) { const hit = pick(e.clientX, e.clientY); Globe.onpick?.(hit?.k || null, hit?.name) }
  };
  el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
  el.addEventListener('wheel', e => { e.preventDefault(); idle = false; want.d = clampD(1 + (want.d - 1) * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .004)) }, { passive: false });
  let aimed = 0;
  const aim = e => { const t = performance.now(); if (playing || t - aimed < 60) return; aimed = t; const h = pick(e.clientX, e.clientY); hover = h?.k ? h : null; el.classList.toggle('hot', !!h) };
  el.addEventListener('pointerleave', () => hover = null);

  const ray = new THREE.Raycaster(), tmp = new THREE.Vector3();
  function project(v, r = 1) { // toạ độ màn hình, hoặc null khi ở mặt sau
    tmp.copy(v).applyMatrix4(globe.matrixWorld); if (tmp.dot(camera.position) < 1.01) return null;
    tmp.multiplyScalar(r).project(camera); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H];
  }
  const pxRadius = c => Math.sqrt(c.a / Math.PI) / 6371 / RAD / perPx();
  const isDot = c => c.a < 7000 && pxRadius(c) < 9;
  function pick(x, y) {
    let best = null, bd = matchMedia('(pointer:coarse)').matches ? 18 : 11;
    for (const c of COUNTRIES) if (isDot(c)) { const p = project(c.v); if (p) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = c } } }
    if (best) return { k: best.k };
    ray.setFromCamera({ x: x / W * 2 - 1, y: 1 - y / H * 2 }, camera); const hit = ray.intersectObject(ball)[0]; if (!hit) return null;
    const p = globe.worldToLocal(hit.point), lat = Math.asin(p.y / p.length()) / RAD, lon = Math.atan2(-p.z, p.x) / RAD;
    for (const l of lands) { const [[w, s], [e, n]] = l.b; if (lat < s || lat > n || (w <= e ? lon < w || lon > e : lon < w && lon > e)) continue; if (geoContains(l.f, [lon, lat])) return l }
    // chạm vào biển giữa các đảo: lấy nước nhỏ gần nhất
    bd = 26; for (const c of COUNTRIES) if (c.a < 40000) { const q = project(c.v); if (q) { const d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = c } } }
    return best && { k: best.k };
  }

  // ---- chữ và chấm tròn
  function drawLabels() {
    pen.clearRect(0, 0, W, H); if (playing && !picked) return;
    const boxes = [], zoomed = now.d < 1.9;
    if (!playing) {
      for (const c of COUNTRIES) if (isDot(c) && c.k !== picked) { const p = project(c.v); if (!p) continue; pen.beginPath(); pen.arc(...p, hover?.k === c.k ? 7 : 4.5, 0, 7); pen.fillStyle = landOf[c.k]?.color || PASTEL[0]; pen.fill(); pen.lineWidth = 1.5; pen.strokeStyle = BORDER; pen.stroke() }
      for (const s of ISLES) for (const d of s.dots) { const p = project(d); if (p) { pen.beginPath(); pen.arc(...p, zoomed ? 2 : 1.2, 0, 7); pen.fillStyle = BORDER; pen.fill() } }
    }
    const put = (text, p, big, force) => {
      pen.font = `${big ? 800 : 700} ${big ? 17 : 13}px Nunito, sans-serif`; const w = pen.measureText(text).width + 6, h = big ? 22 : 16, b = [p[0] - w / 2, p[1] - h / 2, p[0] + w / 2, p[1] + h / 2];
      if (!force && boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return; boxes.push(b);
      pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round'; pen.lineWidth = big ? 5 : 3.5; pen.strokeStyle = '#fffdf8'; pen.strokeText(text, ...p); pen.fillStyle = '#07363d'; pen.fillText(text, ...p);
    };
    const over = (c, r, big) => { const p = project(c.v, r); if (p) { if (isDot(c)) p[1] -= 18; put(c[lang], p, big, true) } };
    if (picked) { const c = byKey[picked]; if (!landOf[picked] || isDot(c)) { const p = project(c.v); if (p) { pen.beginPath(); pen.arc(...p, 9, 0, 7); pen.fillStyle = '#ffcf4a'; pen.fill(); pen.lineWidth = 3; pen.strokeStyle = '#fff'; pen.stroke() } } over(c, 1 + height, true) }
    if (hover && hover.k !== picked && !playing) over(byKey[hover.k], 1, true);
    if (playing) return;
    if (names || zoomed) for (const s of ISLES) { const p = project(s.v); if (p) { p[0] += 55; p[1] += 6 + 1.3 / perPx(); put(s[lang], p, false, true) } }
    if (names) for (const c of bySize) { if (c.k === picked || c.k === hover?.k) continue; const p = project(c.v); if (p) { if (isDot(c)) p[1] -= 14; put(c[lang], p) } }
  }
  const bySize = [...COUNTRIES].sort((a, b) => b.a - a.a);

  // ---- vòng lặp
  let last = 0, awake = true;
  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t; const ease = still ? 1 : 1 - Math.exp(-dt * 5);
    if (!fingers.size) {
      if (idle && !still) want.lon += dt * 5;
      if (Math.abs(spin.x) + Math.abs(spin.y) > .002) { want.lon += spin.x; want.lat = Math.max(-85, Math.min(85, want.lat + spin.y)); now.lon = want.lon; now.lat = want.lat; const f = Math.exp(-dt * 4); spin.x *= f; spin.y *= f }
      now.lon += (want.lon - now.lon) * ease; now.lat += (want.lat - now.lat) * ease; now.d += (want.d - now.d) * ease;
    }
    now.ox += (want.ox - now.ox) * ease; now.oy += (want.oy - now.oy) * ease;
    globe.rotation.set(now.lat * RAD, -Math.PI / 2 - now.lon * RAD, 0); globe.stars.rotation.set(now.lat * RAD * .3, -now.lon * RAD * .3, 0);
    camera.position.z = now.d; camera.setViewOffset(W, H, now.ox * W, now.oy * H, W, H); camera.updateMatrixWorld(); globe.updateMatrixWorld();
    rise += (1 - rise) * (still ? 1 : 1 - Math.exp(-dt * 7)); for (const m of raised.children) m.scale.setScalar(1.0008 + height * m.userData.r * rise);
    orbit.visible = now.d > home * .7; orbit.rotation.set(.5, now.lon * -RAD * .2, -t * .00025);
    renderer.render(scene, camera); drawLabels();
  }
  if (!window.FREEZE) requestAnimationFrame(function loop(t) { if (awake) frame(t); else last = t; requestAnimationFrame(loop) });

  const turnTo = (lon, lat, d) => { idle = false; spin.x = spin.y = 0; want.lon = now.lon + ((lon - now.lon) % 360 + 540) % 360 - 180; want.lat = Math.max(-80, Math.min(80, lat)); if (d) want.d = clampD(d) };
  window.Globe = {
    sleep(s) { awake = !s }, onpick: null, frame, pick, project, now, want,
    select(k) { raiseLand(k); const c = byKey[k], deg = Math.sqrt(c.a) / 111; turnTo(...c.p, Math.min(home * .92, 1 + (.35 + deg * .062 + (c.a < 7000 ? 0 : .1)) * (W < 760 ? 1.3 : 1))) },
    clear() { picked = null; clearRaised() },
    region(lon, lat, part) { turnTo(lon, lat, 1 + (home - 1) * part) },
    zoom(f) { idle = false; want.d = clampD(1 + (want.d - 1) * f) },
    names(on) { names = on }, lang(l) { lang = l },
    shift(x, y) { want.ox = x; want.oy = y },
    game(on) { playing = on; hover = null; this.clear(); want.d = home; idle = true }
  };
}
