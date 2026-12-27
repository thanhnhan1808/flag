// Giao diện hệ Mặt Trời: thẻ thông tin, danh sách hành tinh, nút điều khiển
{
  const { $, icon } = App, card = $('#pcard'), byId = Object.fromEntries(PLANETS.map(p => [p.id, p]));
  const T = {
    vi: { play: 'Chạy tiếp', pause: 'Dừng lại', close: 'Đóng', listen: 'Nghe', zin: 'Phóng to', zout: 'Thu nhỏ', size: 'Đường kính', year: 'Bay quanh Mặt Trời', orbit: 'Bay quanh Trái Đất', spin: 'Tự quay một vòng', temp: 'Nhiệt độ bề mặt', away: 'Cách Trái Đất', fail: 'Máy này không mở được cảnh 3D, nhưng bạn vẫn bấm được tên hành tinh ở dưới.' },
    en: { play: 'Play', pause: 'Pause', close: 'Close', listen: 'Listen', zin: 'Zoom in', zout: 'Zoom out', size: 'Diameter', year: 'Trip around the Sun', orbit: 'Trip around Earth', spin: 'One spin takes', temp: 'Surface temperature', away: 'Distance from Earth', fail: 'This device cannot show the 3D scene, but you can still tap the names below.' }
  };
  let open = null, playing = true, broken = false; const t = k => T[App.lang][k], safe = f => { if (!broken) f() };

  function layout() {
    const phone = innerWidth <= 760; if (App.mode === 'space') document.body.classList.toggle('has-card', !!open);
    safe(() => Solar.shift(open && !phone ? Math.min(.17, 200 / innerWidth) : 0, phone ? (open ? .165 : 0) : 0));
  }
  function draw() {
    const l = App.lang, i = l === 'vi' ? 0 : 1;
    $('#planets').innerHTML = PLANETS.map(p => `<button data-p="${p.id}" aria-pressed="${p.id === open}"><i style="--c:${p.c}"></i>${p[l]}</button>`).join('');
    $('#sp-play').innerHTML = icon(playing ? 'pause' : 'play') + `<span>${t(playing ? 'pause' : 'play')}</span>`;
    $('#sp-in').setAttribute('aria-label', t('zin')); $('#sp-out').setAttribute('aria-label', t('zout')); $('#sp-hint').hidden = !!open && !broken; if (broken) $('#sp-hint').textContent = t('fail');
    safe(() => Solar.lang(l)); if (!open) return card.hidden = true, layout();
    const p = byId[open], say = k => `<button data-say="${k}" class="${k === l ? 'main' : ''}" aria-label="${t('listen')}: ${p[k]}">${icon('sound')}<span>${p[k]}<small>${k === 'vi' ? 'Tiếng Việt' : 'English'}</small></span></button>`;
    card.dataset.name = p[l]; card.hidden = false;
    card.innerHTML = `<button class="close round" aria-label="${t('close')}">${icon('x')}</button><div class="names">${say('vi')}${say('en')}</div>
      <p class="about" lang="${l}">${p['t' + l]}</p><dl>${Object.entries(p.facts).map(([k, v]) => `<div><dt>${t(k)}</dt><dd>${v[i]}</dd></div>`).join('')}</dl>`;
    layout();
  }
  function select(id) {
    if (id === open) return; open = id; safe(() => Solar.select(id)); if (id) { card.hidden = true; void card.offsetWidth; card.scrollTop = 0 } draw();
    $(`#planets [data-p="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  App.selectPlanet = select;
  App.openSpace = () => { open = null; try { Solar.open() } catch (e) { broken = true; console.warn(e) } Voice.preload(App.lang, 'space'); draw() };
  App.closeSpace = () => { open = null; card.hidden = true; safe(() => Solar.close()) };
  App.redrawSpace = () => { if (App.mode === 'space') draw() };
  Solar.onpick = id => select(id || null);
  $('#planets').onclick = e => { const b = e.target.closest('button'); if (b) select(b.dataset.p) };
  card.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.say) App.say(b, b.dataset.say, 's-' + open); else select(null) };
  $('#sp-play').onclick = () => { playing = !playing; safe(() => Solar.play(playing)); draw() };
  $('#sp-all').onclick = () => { select(null); safe(() => Solar.select(null)) };
  $('#sp-in').onclick = () => safe(() => Solar.zoom(.75)); $('#sp-out').onclick = () => safe(() => Solar.zoom(1.34));
  addEventListener('resize', layout); addEventListener('keydown', e => { if (e.key === 'Escape' && App.mode === 'space') select(null) });
}
