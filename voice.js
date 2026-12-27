// Giọng đọc: các đoạn mp3 thu sẵn, ghép theo khu vực. CLIPS[tệp][mã] = [vị trí byte, độ dài].
// Mã đoạn: VNn = tên nước, VNc = thủ đô, VNq = câu hỏi; ok1, no1, end = lời khen / nhắc; s-earth = tên hành tinh.
{
  let ctx, src, turn = 0;
  const files = {}, regionOf = Object.fromEntries([...COUNTRIES.map(c => [c.k, c.r]), ['s-', 'space']]);
  const audio = () => {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      try { navigator.audioSession.type = 'playback' } catch {}
    }
    if (ctx.state !== 'running') ctx.resume();
    return ctx;
  };
  const load = f => files[f] ||= fetch(`audio/${f}.mp3?v=4`).then(r => {
    if (!r.ok) throw Error(r.status);
    return r.arrayBuffer();
  }).catch(e => { delete files[f]; throw e });
  const fileOf = (lang, id) => `${lang}-${regionOf[id.slice(0, 2)] || 'common'}`;

  // Dự phòng: giọng có sẵn trên máy
  function textOf(lang, id) {
    const c = COUNTRIES.find(c => c.k === id.slice(0, 2)), vi = lang === 'vi';
    if (id.startsWith('s-')) { const p = PLANETS.find(p => 's-' + p.id === id); return vi ? `Đây là ${p.vi}` : p.en }
    if (!c) return { ok: vi ? 'Đúng rồi!' : 'Correct!', no: vi ? 'Bé thử lại nhé!' : 'Try again!', en: vi ? 'Hoan hô!' : 'Hooray!' }[id.slice(0, 2)];
    return { n: c[lang], c: vi ? `Thủ đô là ${c.cv}` : `The capital is ${c.ce}`, q: vi ? `Đâu là lá cờ của ${c.vi}?` : `Which one is the flag of ${c.en}?` }[id[2]];
  }
  const deviceVoice = (lang, id) => new Promise(done => {
    if (!window.speechSynthesis) return done();
    const u = new SpeechSynthesisUtterance(textOf(lang, id));
    u.lang = lang === 'vi' ? 'vi-VN' : 'en-US'; u.rate = .9; u.onend = u.onerror = done;
    speechSynthesis.speak(u); setTimeout(done, 7000);
  });

  window.Voice = {
    stop() { turn++; try { src?.stop() } catch {} window.speechSynthesis?.cancel() },
    preload(lang, region) { load(`${lang}-${region}`).catch(() => {}); load(`${lang}-common`).catch(() => {}) },
    async say(lang, ...ids) {
      this.stop();
      const me = turn, ac = audio();
      for (const id of ids) {
        try {
          const f = fileOf(lang, id), [at, len] = CLIPS[f][id], buf = await load(f);
          const pcm = await ac.decodeAudioData(buf.slice(at, at + len));
          if (me !== turn) return;
          await new Promise(done => {
            src = ac.createBufferSource(); src.buffer = pcm; src.connect(ac.destination); src.onended = done; src.start();
          });
        } catch { if (me === turn) await deviceVoice(lang, id) }
        if (me !== turn) return;
      }
    },
    chime(good) {
      const ac = audio();
      (good ? [523, 659, 784, 1047] : [294, 233]).forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .09;
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + .3);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .32);
      });
    }
  };
}
