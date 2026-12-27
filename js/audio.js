/* ============================================================
 * js/audio.js : Web Audio 칩튠 SFX / BGM
 * ============================================================ */
(function (global) {
  'use strict';
  let ctx = null;
  let master = null;
  let muted = false;
  let bgmTimer = null;
  let bgmTrack = null;
  let bgmStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.22;
      master.connect(ctx.destination);
      return true;
    } catch (e) { ctx = null; return false; }
  }
  function resume() {
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
  }
  function setMuted(v) {
    muted = !!v;
    if (master) master.gain.value = muted ? 0 : 0.22;
  }
  function isMuted() { return muted; }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure() || muted) return;
    resume();
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.5, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, delay) {
    if (!ensure() || muted) return;
    resume();
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = vol || 0.3;
    src.connect(g); g.connect(master); src.start(t0);
  }

  const SFX = {
    jump()    { tone(520, 0.12, 'square', 0.25, 760); },
    swing()   { noise(0.07, 0.16); tone(300, 0.06, 'square', 0.12, 180); },
    hit()     { tone(180, 0.08, 'square', 0.32, 90); noise(0.05, 0.2); },
    crit()    { tone(520, 0.06, 'square', 0.3, 260); tone(780, 0.1, 'square', 0.24, 390, 0.04); },
    skill()   { tone(140, 0.22, 'sawtooth', 0.3, 60); noise(0.16, 0.28); },
    hurt()    { tone(240, 0.16, 'square', 0.3, 110); },
    kill()    { tone(440, 0.08, 'square', 0.26); tone(660, 0.09, 'square', 0.24, null, 0.07); },
    coin()    { tone(880, 0.06, 'square', 0.24); tone(1320, 0.1, 'square', 0.22, null, 0.05); },
    potion()  { tone(600, 0.1, 'triangle', 0.3, 900); tone(900, 0.14, 'triangle', 0.26, 1200, 0.1); },
    levelup() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.28, null, i * 0.09)); },
    enhanceOk() { [660, 880, 1320].forEach((f, i) => tone(f, 0.14, 'square', 0.26, null, i * 0.07)); },
    enhanceFail() { tone(300, 0.16, 'square', 0.26, 200); tone(220, 0.2, 'square', 0.24, 140, 0.12); },
    destroy() { tone(200, 0.2, 'sawtooth', 0.3, 80); noise(0.3, 0.3); },
    deny()    { tone(160, 0.1, 'square', 0.2, 120); },
    portal()  { tone(400, 0.16, 'triangle', 0.26, 900); },
    bossRoar(){ tone(90, 0.5, 'sawtooth', 0.34, 45); noise(0.4, 0.22); },
    slam()    { noise(0.3, 0.4); tone(70, 0.35, 'sawtooth', 0.36, 35); },
    quest()   { [784, 988, 1175].forEach((f, i) => tone(f, 0.14, 'triangle', 0.24, null, i * 0.08)); },
    equip()   { tone(500, 0.07, 'square', 0.2, 700); },
  };

  /* ---------- 간단 칩튠 BGM 시퀀서 ---------- */
  const TRACKS = {
    town: {
      bpm: 112,
      lead: [523, 0, 659, 0, 784, 0, 659, 0, 587, 0, 698, 0, 880, 0, 784, 0, 523, 0, 659, 0, 784, 0, 880, 0, 784, 0, 659, 0, 587, 0, 523, 0],
      bass: [131, 0, 131, 0, 175, 0, 175, 0, 147, 0, 147, 0, 196, 0, 196, 0, 131, 0, 131, 0, 175, 0, 175, 0, 165, 0, 165, 0, 131, 0, 131, 0],
    },
    field: {
      bpm: 126,
      lead: [392, 0, 440, 494, 523, 0, 494, 440, 392, 0, 330, 392, 440, 0, 392, 0, 523, 0, 587, 659, 698, 0, 659, 587, 523, 0, 494, 440, 392, 0, 0, 0],
      bass: [98, 0, 98, 0, 131, 0, 131, 0, 110, 0, 110, 0, 147, 0, 147, 0, 131, 0, 131, 0, 165, 0, 165, 0, 147, 0, 147, 0, 98, 0, 98, 0],
    },
    boss: {
      bpm: 148,
      lead: [220, 233, 220, 196, 220, 0, 262, 220, 233, 220, 196, 175, 196, 220, 233, 0, 294, 277, 262, 233, 220, 0, 196, 175, 196, 220, 247, 262, 294, 0, 262, 0],
      bass: [55, 55, 0, 55, 55, 0, 55, 55, 49, 49, 0, 49, 49, 0, 49, 49, 62, 62, 0, 62, 62, 0, 62, 62, 58, 58, 0, 58, 49, 0, 55, 0],
    },
  };

  function stopBgm() {
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
    bgmTrack = null;
  }
  function playBgm(name) {
    if (bgmTrack === name) return;
    stopBgm();
    const tr = TRACKS[name];
    if (!tr) return;
    bgmTrack = name; bgmStep = 0;
    const stepMs = (60 / tr.bpm) * 1000 / 2;
    bgmTimer = setInterval(function () {
      if (muted || !ctx) { bgmStep = (bgmStep + 1) % tr.lead.length; return; }
      const i = bgmStep % tr.lead.length;
      const l = tr.lead[i], b = tr.bass[i % tr.bass.length];
      if (l) tone(l, 0.16, 'square', 0.12, null, 0);
      if (b) tone(b, 0.2, 'triangle', 0.2, null, 0);
      bgmStep++;
    }, stepMs);
  }

  global.SL = global.SL || {};
  global.SL.Audio = { play(n) { const f = SFX[n]; if (f) { try { f(); } catch (e) {} } }, playBgm, stopBgm, setMuted, isMuted, unlock() { ensure(); resume(); } };
})(window);
