// Chữ giao diện, thẻ thông tin, tra cứu, chọn khu vực
{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const T = {
    vi: { brand: 'Địa cầu quốc kỳ', explore: 'Khám phá', game: 'Đoán cờ', space: 'Hệ Mặt Trời', overview: 'Xem tất cả', spaceHint: 'Bấm vào một hành tinh để làm quen', names: 'Hiện tên', find: 'Tra cứu', hint: 'Xoay quả địa cầu rồi bấm vào một nước', search: 'Tìm nước hoặc thủ đô', capital: 'Thủ đô', region: 'Khu vực', none: 'Không tìm thấy nước nào', close: 'Đóng', zin: 'Phóng to', zout: 'Thu nhỏ', extra: 'Vùng này không nằm trong danh sách 195 nước của trang.',
      sea: 'Đông Nam Á', asia: 'Châu Á', europe: 'Châu Âu', america: 'Châu Mỹ', africa: 'Châu Phi', oceania: 'Châu Đại Dương', world: 'Cả thế giới' },
    en: { brand: 'Globe of flags', explore: 'Explore', game: 'Flag quiz', space: 'Solar system', overview: 'See all', spaceHint: 'Tap a planet to meet it', names: 'Show names', find: 'Search', hint: 'Spin the globe, then tap a country', search: 'Find a country or capital', capital: 'Capital', region: 'Region', none: 'No country found', close: 'Close', zin: 'Zoom in', zout: 'Zoom out', extra: 'This area is not one of the 195 countries listed here.',
      sea: 'Southeast Asia', asia: 'Asia', europe: 'Europe', america: 'Americas', africa: 'Africa', oceania: 'Oceania', world: 'Whole world' }
  };
  const VI_EXTRA = { Antarctica: 'Châu Nam Cực', Greenland: 'Greenland (thuộc Đan Mạch)', Taiwan: 'Đài Loan', 'Hong Kong': 'Hồng Kông', Macao: 'Ma Cao', 'W. Sahara': 'Tây Sahara', 'Puerto Rico': 'Puerto Rico (thuộc Hoa Kỳ)', 'New Caledonia': 'New Caledonia (thuộc Pháp)', 'Falkland Is.': 'Quần đảo Falkland', 'Faeroe Is.': 'Quần đảo Faroe (thuộc Đan Mạch)', 'Fr. Polynesia': 'Polynésie thuộc Pháp' };
  const VIEW = { sea: [110, 7, .55], asia: [88, 32, .85], europe: [15, 52, .42], america: [-82, 12, 1], africa: [18, 3, .85], oceania: [152, -20, .8], world: [105, 14, 1] };
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } };
  const icon = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`, urls = {}, flag = k => urls[k] ||= URL.createObjectURL(new Blob([FLAGS[k]], { type: 'image/svg+xml' }));
  const App = window.App = { lang: store.get('co-lang', 'vi'), mode: 'explore', t: k => T[App.lang][k], store, icon, flag, $, by: Object.fromEntries(COUNTRIES.map(c => [c.k, c])) };
  const G = window.Globe || { select() {}, clear() {}, region() {}, zoom() {}, names() {}, lang() {}, shift() {}, game() {}, sleep() {} };
  let open = null, region = 'world';

  // nút loa: nhấp nháy trong lúc đọc
  App.say = async (btn, lang, ...ids) => {
    $$('.playing').forEach(b => b.classList.remove('playing')); btn?.classList.add('playing');
    const run = btn && (btn.run = {}); await Voice.say(lang, ...ids); if (btn && btn.run === run) btn.classList.remove('playing');
  };
  App.sayButtons = () => { const vi = App.lang === 'vi'; return `<div class="say"><button data-say="vi" class="${vi ? 'main' : ''}">${icon('sound')}Tiếng Việt</button><button data-say="en" class="${vi ? '' : 'main'}">${icon('sound')}English</button></div>` };

  function layout() {
    const phone = innerWidth <= 760;
    document.body.classList.toggle('has-card', !!open && App.mode === 'explore');
    if (App.mode === 'game') { const won = $('#game').classList.contains('won'); return G.shift(won && !phone ? -.13 : 0, won ? (phone ? -.07 : -.1) : phone ? .1 : 0) }
    const right = open && !phone ? Math.min(.17, 180 / innerWidth) : 0, left = !$('#finder').hidden && !phone ? Math.min(.14, 150 / innerWidth) : 0;
    G.shift(right - left, phone ? (open ? .09 : -.02) : -.015);
  }
  App.layout = layout;
  function show(k) {
    open = k; const c = App.by[k], l = App.lang, o = l === 'vi' ? 'en' : 'vi', card = $('#card');
    card.className = 'card'; card.hidden = true; void card.offsetWidth; card.hidden = false;
    card.innerHTML = `<button class="close round" aria-label="${App.t('close')}">${icon('x')}</button>
      <img class="flag" src="${flag(k)}" alt=""><div><h2>${c[l]}</h2><p class="other">${c[o]}</p></div>
      <dl><div><dt>${App.t('capital')}</dt><dd>${l === 'vi' ? c.cv : c.ce}</dd></div><div><dt>${App.t('region')}</dt><dd>${App.t(c.r)}</dd></div></dl>${App.sayButtons()}`;
    Voice.preload(l, c.r); $('#hint').hidden = true; layout();
  }
  function hide() { open = null; $('#card').hidden = true; G.clear(); layout() }
  App.select = k => { show(k); G.select(k) };
  G.onpick = (k, name) => {
    if (k) return App.select(k); hide();
    document.body.classList.toggle('has-card', !!name);
    if (name) {
      if (App.lang === 'vi') name = VI_EXTRA[name] || name;
      const c = $('#card'); c.className = 'card plain'; c.hidden = false; c.innerHTML = `<button class="close round" aria-label="${App.t('close')}">${icon('x')}</button><h2></h2><p>${App.t('extra')}</p>`; c.querySelector('h2').textContent = name }
  };
  $('#card').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.say) App.say(b, b.dataset.say, open + 'n', open + 'c'); else hide() };

  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  function list() {
    const q = plain($('#q').value.trim()), l = App.lang; let html = '';
    for (const r of ['sea', 'asia', 'europe', 'america', 'africa', 'oceania']) {
      const cs = COUNTRIES.filter(c => c.r === r && (!q || [c.vi, c.en, c.cv, c.ce].some(s => plain(s).includes(q)))).sort((a, b) => a[l].localeCompare(b[l], l));
      if (cs.length) html += `<li><h3>${App.t(r)} (${cs.length})</h3></li>` + cs.map(c => `<li><button data-k="${c.k}"><img src="${flag(c.k)}" alt="" loading="lazy"><span>${c[l]}<small>${l === 'vi' ? c.cv : c.ce}</small></span></button></li>`).join('');
    }
    $('#list').innerHTML = html || `<li><h3>${App.t('none')}</h3></li>`;
  }
  function finder(on) { $('#finder').hidden = !on; $('#btn-find').setAttribute('aria-expanded', on); if (on) { list(); if (innerWidth > 760) $('#q').focus() } layout() }
  $('#btn-find').onclick = () => finder($('#finder').hidden); $('#find-x').onclick = () => finder(false); $('#q').oninput = list;
  $('#list').onclick = e => { const b = e.target.closest('button'); if (b) { App.select(b.dataset.k); if (innerWidth <= 1000) finder(false) } };
  $('#btn-names').onclick = e => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); G.names(on) };
  $('#z-in').onclick = () => G.zoom(.62); $('#z-out').onclick = () => G.zoom(1.6);
  $('#regions').onclick = e => { const b = e.target.closest('button'); if (!b) return; region = b.dataset.r; hide(); regions(); G.region(...VIEW[region]) };
  function regions() { $('#regions').innerHTML = ['world', 'sea', 'asia', 'europe', 'america', 'africa', 'oceania'].map(r => `<button data-r="${r}" aria-pressed="${r === region}">${App.t(r)}</button>`).join('') }

  App.setMode = m => {
    App.mode = m; Voice.stop(); document.body.className = m; $('#explore').hidden = m !== 'explore'; $('#game').hidden = m !== 'game'; $('#space').hidden = $('#sky').hidden = $('#tags').hidden = m !== 'space'; $('#gl').hidden = $('#labels').hidden = m === 'space'; G.sleep(m === 'space');
    $$('nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); open = null; $('#card').hidden = true; G.game(m === 'game'); if (m === 'game') App.openGame?.(); layout(); if (m === 'space') App.openSpace(); else App.closeSpace();
    try { history.replaceState(null, '', '#' + m) } catch {}
  };
  $('nav').onclick = e => { const b = e.target.closest('button'); if (b) App.setMode(b.dataset.mode) };
  App.setLang = l => {
    App.lang = l; store.set('co-lang', l); document.documentElement.lang = l; G.lang(l); $$('[data-t]').forEach(n => n.textContent = App.t(n.dataset.t));
    $$('.lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l)); $('#q').placeholder = App.t('search'); $('#q').setAttribute('aria-label', App.t('search'));
    for (const [id, k] of [['#find-x', 'close'], ['#z-in', 'zin'], ['#z-out', 'zout']]) $(id).setAttribute('aria-label', App.t(k));
    regions(); if (!$('#finder').hidden) list(); if (open) show(open); if (App.mode === 'game') App.redrawGame?.(); App.redrawSpace?.();
  };
  $('.lang').onclick = e => { const b = e.target.closest('button'); if (b) App.setLang(b.dataset.lang) };
  addEventListener('resize', layout); addEventListener('keydown', e => { if (e.key === 'Escape' && App.mode === 'explore') hide() });
  App.setLang(App.lang);
  addEventListener('DOMContentLoaded', () => App.setMode(['game', 'space'].find(m => location.hash === '#' + m) || 'explore'));
}
