// Trò chơi đoán cờ: 7 màn, mỗi màn 10 câu
{
  const { $, by, icon, flag, store } = App, root = $('#game'), QUESTIONS = 10;
  const LEVELS = [
    { r: 'sea', n: 3, c: '#ffd766', pic: ['VN', 'LA', 'TH'] }, { r: 'asia', n: 4, c: '#ff9f8c', pic: ['JP', 'IN', 'KR'] }, { r: 'europe', n: 4, c: '#a6b1f2', pic: ['FR', 'DE', 'SE'] },
    { r: 'america', n: 6, c: '#8bdc9f', pic: ['US', 'BR', 'CA'] }, { r: 'africa', n: 6, c: '#f7b3d2', pic: ['ZA', 'KE', 'MA'] }, { r: 'oceania', n: 6, c: '#5fcfc4', pic: ['AU', 'FJ', 'KI'] }, { r: 'world', n: 8, c: '#bfe3f5', pic: ['CU', 'NP', 'GR', 'BT', 'JM', 'PG'] }];
  // cờ gần như giống hệt nhau: không bao giờ cùng xuất hiện trong một câu
  const TWINS = [['ID', 'MC'], ['TD', 'RO'], ['NL', 'LU'], ['ID', 'PL'], ['MC', 'PL'], ['SN', 'ML'], ['HN', 'SV'], ['NI', 'SV'], ['HN', 'NI'], ['AU', 'NZ']];
  // cờ dễ nhầm: dùng làm đáp án gây nhiễu ở màn khó
  const ALIKE = ['NO IS DK SE FI', 'SI SK RU RS HR', 'CO EC VE', 'QA BH', 'EG IQ SY YE SD', 'IE CI IT HU', 'ML GN CM BJ', 'AR UY GT HN', 'TR TN PK DZ', 'CU PH CZ SD', 'BE DE RO AD MD', 'FJ AU TV', 'JP BD PW LA', 'CH DK GE TO', 'JO PS KW AE SD', 'LV AT PE PL', 'EE BW LT', 'VN CN MA SO', 'US LR MY'].map(s => s.split(' '));
  const W = {
    vi: { title: 'Bé đoán cờ', lead: 'Nghe tên nước rồi chọn đúng lá cờ. Chọn một màn để bắt đầu.', level: 'Màn', flags: n => `Chọn 1 trong ${n} lá cờ`, back: 'Chọn màn khác', next: 'Câu tiếp', finish: 'Xem kết quả', again: 'Chơi lại', nextLv: 'Màn tiếp theo', score: (a, b) => `Đúng ngay lần đầu ${a} trên ${b} câu`, miss: 'Bấm để nghe lại những nước cần nhớ', head: ['Bé cố gắng thêm nhé!', 'Giỏi lắm!', 'Xuất sắc!'],
      ask: c => /^(Quần đảo|Thành) /.test(c.vi) ? `Đâu là lá cờ của ${c.vi}?` : `Đâu là lá cờ của nước ${c.vi}?` },
    en: { title: 'Guess the flag', lead: 'Listen to the country, then pick its flag. Choose a level to start.', level: 'Level', flags: n => `Pick 1 of ${n} flags`, back: 'Choose a level', next: 'Next', finish: 'See result', again: 'Play again', nextLv: 'Next level', score: (a, b) => `${a} of ${b} right on the first try`, miss: 'Tap to hear the ones to remember', head: ['Keep practising!', 'Great job!', 'Excellent!'],
      ask: c => `Which one is the flag of ${THE.has(c.k) ? 'the ' : ''}${c.en}?` }
  };
  const THE = new Set(['PH', 'MV', 'AE', 'NL', 'BS', 'GM', 'SB', 'MH', 'CG', 'CF', 'DO', 'GB', 'US', 'CD', 'KM', 'SC']);
  const w = () => W[App.lang], mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]] } return a };
  const twin = (a, b) => TWINS.some(t => t.includes(a) && t.includes(b)), stars = n => `<span class="stars">${[1, 2, 3].map(i => `<span class="${i <= n ? 'on' : ''}">${icon('star')}</span>`).join('')}</span>`;
  const pool = r => COUNTRIES.filter(c => r === 'world' || c.r === r || r === 'asia' && c.r === 'sea').map(c => c.k);
  let g = null; // ván đang chơi: { lv, qs, i, marks, wrong, done }

  function options(k, lv) {
    const all = pool(lv.r).filter(x => x !== k), out = [k], add = x => { if (out.length < lv.n && !out.includes(x) && !out.some(o => twin(o, x))) out.push(x) };
    if (lv.n >= 6) mix(ALIKE.filter(s => s.includes(k)).flat().filter(x => all.includes(x))).slice(0, lv.r === 'world' ? 4 : 2).forEach(add);
    mix(all).forEach(add); return mix(out);
  }
  function menu() {
    g = null; root.classList.remove('won'); window.Globe?.game(true); App.layout(); const best = store.get('co-stars', {});
    root.innerHTML = `<div class="wrap"><h2>${w().title}</h2><p class="lead">${w().lead}</p><div class="levels">${LEVELS.map((l, i) => `<button data-lv="${i}" style="--c:${l.c}"><span class="pic">${l.pic.map(k => `<img src="${flag(k)}" alt="">`).join('')}</span><b>${w().level} ${i + 1}: ${App.t(l.r)}</b><span class="foot"><small>${w().flags(l.n)}</small>${stars(best[l.r] || 0)}</span></button>`).join('')}</div></div>`;
  }
  function start(i) {
    const lv = LEVELS[i]; Voice.preload(App.lang, lv.r === 'world' ? 'common' : lv.r);
    g = { lv: i, i: 0, marks: [], missed: [], qs: mix(pool(lv.r)).slice(0, QUESTIONS).map(k => ({ k, o: options(k, lv) })) }; ask();
  }
  function ask() { g.wrong = []; g.done = false; window.Globe?.clear(); window.Globe?.game(true); draw(); App.layout(); root.scrollTop = 0; App.say(root.querySelector(`[data-say=${App.lang}]`), App.lang, g.qs[g.i].k + 'q') }
  function draw() {
    const { k, o } = g.qs[g.i], other = App.lang === 'vi' ? 'en' : 'vi', c = by[k], n = o.length;
    root.classList.toggle('won', g.done);
    const cls = x => g.wrong.includes(x) ? 'bad' : '';
    root.innerHTML = `<div class="wrap play"><div class="hud"><button data-act="menu" class="round" aria-label="${w().back}">${icon('x')}</button><div class="dots">${g.qs.map((q, i) => `<i class="${g.marks[i] ?? (i === g.i ? 'now' : '')}"></i>`).join('')}</div><span>${g.i + 1}/${g.qs.length}</span></div>
      <div class="ask"><p><span class="q1">${w().ask(c)}</span><br><span class="q2">${W[other].ask(c)}</span></p>${App.sayButtons()}</div>
      ${g.done ? `<div class="win"><img src="${flag(k)}" alt=""><b>${c[App.lang]}</b><small>${App.t('capital')}: ${App.lang === 'vi' ? c.cv : c.ce}</small><button class="next" data-act="next">${g.i + 1 < g.qs.length ? w().next : w().finish}</button></div></div>` : `<div class="opts ${n > 4 ? 'many' : ''}" style="--n:${n === 3 ? 3 : n === 4 ? 4 : n === 6 ? 3 : 4}">${o.map((x, i) => `<button data-pick="${x}" class="${cls(x)}" ${g.wrong.includes(x) ? 'disabled' : ''} aria-label="${g.wrong.includes(x) ? by[x][App.lang] : (App.lang === 'vi' ? 'Lá cờ ' : 'Flag ') + (i + 1)}"><img src="${flag(x)}" alt=""><span>${g.wrong.includes(x) ? by[x][App.lang] : ''}</span></button>`).join('')}</div></div>`}`;
  }
  function answer(x) {
    const { k } = g.qs[g.i]; if (g.done || g.wrong.includes(x)) return;
    if (x === k) {
      g.done = true; const first = !g.wrong.length; g.marks[g.i] = first ? 'ok' : 'no'; if (!first) g.missed.push(k);
      Voice.chime(true); party(first ? 70 : 30); window.Globe?.select(k); draw(); root.scrollTop = 0; App.layout();
      App.say(null, App.lang, 'ok' + (1 + Math.random() * 3 | 0), k + 'n', k + 'c');
    } else { g.wrong.push(x); Voice.chime(false); draw(); App.say(null, App.lang, x + 'n', 'no' + (1 + Math.random() * 2 | 0)) }
  }
  function result() {
    const ok = g.marks.filter(m => m === 'ok').length, s = ok >= 9 ? 3 : ok >= 6 ? 2 : 1, r = LEVELS[g.lv].r, best = store.get('co-stars', {});
    if (s > (best[r] || 0)) store.set('co-stars', { ...best, [r]: s }); g.end = { ok, s }; root.classList.remove('won'); window.Globe?.game(true); App.layout(); finish(); party(160); App.say(null, App.lang, 'end');
  }
  function finish() {
    const { ok, s } = g.end;
    root.innerHTML = `<div class="wrap end"><h2>${w().head[s - 1]}</h2>${stars(s)}<p>${w().score(ok, g.qs.length)}</p>${g.missed.length ? `<p>${w().miss}</p><div class="miss">${g.missed.map(k => `<button data-hear="${k}"><img src="${flag(k)}" alt="">${by[k][App.lang]}</button>`).join('')}</div>` : ''}
      <div class="acts"><button data-act="menu">${w().back}</button><button data-act="again" class="${g.lv === 6 ? 'main' : ''}">${w().again}</button>${g.lv < 6 ? `<button data-act="up" class="main">${w().nextLv}</button>` : ''}</div></div>`;
  }
  root.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.lv) start(+d.lv); else if (d.pick) answer(d.pick); else if (d.say) App.say(b, d.say, g.qs[g.i].k + 'q'); else if (d.hear) App.say(b, App.lang, d.hear + 'n', d.hear + 'c');
    else if (d.act === 'next') { g.i++; g.i < g.qs.length ? ask() : result() } else if (d.act === 'again') start(g.lv); else if (d.act === 'up') start(g.lv + 1); else if (d.act === 'menu') { Voice.stop(); menu() }
  };
  App.openGame = menu; App.redrawGame = () => g ? g.end ? finish() : draw() : menu();

  // pháo giấy
  const cv = $('#confetti'), x = cv.getContext('2d'); let bits = [];
  function party(n) {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; cv.width = innerWidth; cv.height = innerHeight; const idle = !bits.length;
    for (let i = 0; i < n; i++) bits.push({ x: cv.width / 2 + (Math.random() - .5) * cv.width * .5, y: cv.height * .45, vx: (Math.random() - .5) * 13, vy: -6 - Math.random() * 11, r: Math.random() * 6, s: 6 + Math.random() * 8, c: LEVELS[Math.random() * 6 | 0].c });
    if (idle) requestAnimationFrame(fall);
  }
  function fall() {
    x.clearRect(0, 0, cv.width, cv.height); bits = bits.filter(b => b.y < cv.height + 20);
    for (const b of bits) { b.vy += .4; b.vx *= .99; b.x += b.vx; b.y += b.vy; b.r += .15; x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.scale(1, Math.cos(b.r * 2)); x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * .66); x.restore() }
    if (bits.length) requestAnimationFrame(fall);
  }
}
