// ============================================================
//  Web Audio 칩튠 BGM & 효과음
// ============================================================
(function () {
  const R = window.RPG;
  const Snd = R.Sound = {
    ctx: null, master: null, noiseBuf: null, on: true,
    timer: null, track: null, step: 0, sfxGain: null, bgmGain: null,
  };

  const NOTE_IDX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function freq(n) {
    const m = /^([A-G]#?)(-?\d)$/.exec(n);
    if (!m) return 0;
    const midi = NOTE_IDX[m[1]] + (parseInt(m[2], 10) + 1) * 12;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // ---- tracks (32 steps = 8분음표 32개, 4마디) ----
  const T = (bpm, layers) => ({ bpm, layers, loop: true });
  const TRACKS = {
    title: T(78, [
      { wave: 'triangle', vol: 0.16, seq: 'A4 . . E5 . . D5 . C5 . . E5 . . A4 .  C5 . . G5 . . E5 . D5 . . C5 . . B4 .' },
      { wave: 'sine', vol: 0.20, seq: 'A2 . . . . . E3 . . . A2 . . . E3 .  F2 . . . . . C3 . . . G2 . . . E3 .' },
      { wave: 'square', vol: 0.035, seq: 'A3 . C4 . E4 . C4 . A3 . C4 . E4 . G4 .  F3 . A3 . C4 . A3 . G3 . B3 . D4 . B3 .' },
    ]),
    village: T(102, [
      { wave: 'triangle', vol: 0.17, seq: 'E5 . G5 . C6 . G5 . A5 . G5 . E5 . D5 .  E5 . G5 . A5 . G5 . E5 . D5 . C5 . . .' },
      { wave: 'sine', vol: 0.20, seq: 'C3 . . G3 . . C3 . . F3 . . G3 . . .  A2 . . E3 . . A2 . . F3 . . G3 . C3 .' },
      { wave: 'square', vol: 0.04, seq: 'C4 . E4 . G4 . E4 . C4 . E4 . G4 . E4 .  F4 . A4 . C5 . A4 . G4 . B4 . D5 . G4 .' },
      { wave: 'noise', vol: 0.05, seq: 'k . h . s . h . k . h . s . h . k . h . s . h . k . h . s . h . h .' },
    ]),
    field: T(110, [
      { wave: 'triangle', vol: 0.17, seq: 'A4 . C5 . E5 . D5 . C5 . A4 . G4 . A4 .  B4 . D5 . F5 . E5 . D5 . B4 . A4 . . .' },
      { wave: 'sine', vol: 0.19, seq: 'A2 . A2 . E3 . A2 . . F2 . F2 . C3 .  G2 . G2 . D3 . G2 . . E3 . E3 . B2 .' },
      { wave: 'square', vol: 0.035, seq: 'A3 . E4 . C4 . E4 . A3 . E4 . C4 . E4 .  B3 . F4 . D4 . F4 . G3 . D4 . B3 . D4 .' },
      { wave: 'noise', vol: 0.045, seq: 'k . . . h . . . s . . . h . . . k . . . h . . . s . . . h . h .' },
    ]),
    ruins: T(92, [
      { wave: 'triangle', vol: 0.16, seq: 'D4 . . F4 . . A4 . . G4 . . F4 . . E4 .  D4 . . F4 . . C5 . . A4 . . G4 . . .' },
      { wave: 'sine', vol: 0.2, seq: 'D2 . . . A2 . . . D2 . . . C3 . . .  Bb1 . . . F2 . . . G2 . . . A2 . . .' },
      { wave: 'square', vol: 0.045, seq: '. . . . . . . . . . . . . . . . . . . . k . . . . . s . . . . . .' },
      { wave: 'square', vol: 0.03, seq: 'D3 . F3 . A3 . F3 . D3 . F3 . A3 . F3 .  D3 . F3 . Bb3 . F3 . G3 . Bb3 . D4 . Bb3 .' },
    ]),
    canyon: T(118, [
      { wave: 'triangle', vol: 0.17, seq: 'E4 . E4 . G4 . A4 . B4 . A4 . G4 . E4 .  D4 . D4 . F4 . G4 . A4 . G4 . F4 . D4 .' },
      { wave: 'sine', vol: 0.21, seq: 'E2 . E2 . B2 . E2 . E2 . E2 . B2 . E2 .  C2 . C2 . G2 . C2 . D2 . D2 . A2 . D2 .' },
      { wave: 'square', vol: 0.04, seq: 'E3 . B3 . G3 . B3 . E3 . B3 . G3 . B3 .  C4 . G3 . E3 . G3 . D4 . A3 . F3 . A3 .' },
      { wave: 'noise', vol: 0.055, seq: 'k . h k . h . k . h k . h . k . k . h k . h . k . h k . s . h .' },
    ]),
    spire: T(104, [
      { wave: 'triangle', vol: 0.16, seq: 'C5 . Eb5 . G5 . F5 . Eb5 . C5 . Bb4 . C5 .  D5 . F5 . Ab5 . G5 . F5 . D5 . C5 . . .' },
      { wave: 'sine', vol: 0.2, seq: 'C3 . . G3 . . C3 . . Ab2 . . Eb3 . . .  F2 . . C3 . . F2 . . G2 . . D3 . . .' },
      { wave: 'square', vol: 0.035, seq: 'C4 . G4 . Eb4 . G4 . C4 . G4 . Eb4 . G4 .  D4 . Ab4 . F4 . Ab4 . G4 . D4 . Bb3 . D4 .' },
      { wave: 'noise', vol: 0.035, seq: 'k . . . h . . . s . . . h . . . k . . . h . . . s . . . h . h .' },
    ]),
    battle: T(152, [
      { wave: 'square', vol: 0.10, seq: 'A4 . C5 . E5 . A5 . G5 . E5 . C5 . D5 .  E5 . A5 . C6 . B5 . A5 . E5 . C5 . A4 .' },
      { wave: 'triangle', vol: 0.18, seq: 'A2 . A2 . E3 . A2 . A2 . A2 . E3 . A2 .  F2 . F2 . C3 . F2 . G2 . G2 . D3 . G2 .' },
      { wave: 'square', vol: 0.05, seq: 'A3 A3 . A3 E4 . A3 . A3 A3 . A3 E4 . A3 .  F3 F3 . F3 C4 . F3 . G3 G3 . G3 D4 . G3 .' },
      { wave: 'noise', vol: 0.06, seq: 'k . h . s . h . k . h k s . h . k . h . s . h . k . h k s . h .' },
    ]),
    boss: T(168, [
      { wave: 'square', vol: 0.10, seq: 'D5 . D5 . F5 . A5 . G5 . F5 . E5 . D5 .  A5 . . G5 . F5 . E5 . F5 . D5 . C5 . D5 .' },
      { wave: 'triangle', vol: 0.2, seq: 'D2 . D2 D2 . D2 . A2 . D2 . D2 . D2 .  Bb1 . Bb1 Bb1 . Bb1 . F2 . C2 . C2 . C2 .' },
      { wave: 'square', vol: 0.05, seq: 'D4 A4 D4 A4 D4 A4 D4 A4 D4 A4 D4 A4 D4 A4 D4 A4  Bb3 F4 Bb3 F4 Bb3 F4 Bb3 F4 C4 G4 C4 G4 C4 G4 C4 G4' },
      { wave: 'noise', vol: 0.07, seq: 'k h s h k h s h k k s h k h s s  k h s h k h s h k k s h k s s s' },
    ]),
    ending: T(86, [
      { wave: 'triangle', vol: 0.17, seq: 'C5 . E5 . G5 . C6 . B5 . G5 . A5 . G5 .  E5 . G5 . C6 . E6 . D6 . C6 . G5 . E5 .' },
      { wave: 'sine', vol: 0.2, seq: 'C3 . . G3 . . C3 . . F3 . . C3 . . .  A2 . . E3 . . F3 . . G3 . . C3 . . .' },
      { wave: 'square', vol: 0.035, seq: 'E4 . G4 . C5 . G4 . E4 . G4 . C5 . G4 .  F4 . A4 . C5 . A4 . G4 . B4 . D5 . G4 .' },
    ]),
  };
  R.TRACKS = Object.keys(TRACKS);

  Snd.init = function () {
    if (Snd.ctx) { if (Snd.ctx.state === 'suspended') Snd.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      Snd.ctx = new AC();
      Snd.master = Snd.ctx.createGain();
      Snd.master.gain.value = Snd.on ? 0.9 : 0;
      Snd.master.connect(Snd.ctx.destination);
      Snd.bgmGain = Snd.ctx.createGain(); Snd.bgmGain.gain.value = 0.55; Snd.bgmGain.connect(Snd.master);
      Snd.sfxGain = Snd.ctx.createGain(); Snd.sfxGain.gain.value = 0.8; Snd.sfxGain.connect(Snd.master);
      // noise buffer
      const len = Snd.ctx.sampleRate * 0.5;
      const buf = Snd.ctx.createBuffer(1, len, Snd.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      Snd.noiseBuf = buf;
      if (Snd.ctx.state === 'suspended') Snd.ctx.resume();
      if (Snd.track && !Snd.timer) { const t = Snd.track; Snd.track = null; Snd.bgm(t); }
    } catch (e) { Snd.ctx = null; }
  };

  Snd.setEnabled = function (on) {
    Snd.on = on;
    if (Snd.master) Snd.master.gain.setTargetAtTime(on ? 0.9 : 0, Snd.ctx.currentTime, 0.02);
    if (on && Snd.track && !Snd.timer && Snd.ctx) { const t = Snd.track; Snd.track = null; Snd.bgm(t); }
  };

  function tone(dest, f, t0, dur, wave, vol, slide) {
    if (!Snd.ctx) return;
    const o = Snd.ctx.createOscillator();
    const g = Snd.ctx.createGain();
    o.type = wave || 'square';
    o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(dest, t0, dur, vol, hp) {
    if (!Snd.ctx || !Snd.noiseBuf) return;
    const src = Snd.ctx.createBufferSource(); src.buffer = Snd.noiseBuf;
    const g = Snd.ctx.createGain();
    const f = Snd.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  function playStep(tr, step) {
    const t = Snd.ctx.currentTime + 0.01;
    const stepDur = 60 / tr.bpm / 2;
    for (const L of tr.layers) {
      const tok = (L.seq.split(/\s+/)[step] || '.');
      if (!tok || tok === '.' || tok === '-') continue;
      if (L.wave === 'noise') {
        if (tok === 'k') { // kick
          const o = Snd.ctx.createOscillator(); const g = Snd.ctx.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
          g.gain.setValueAtTime(L.vol * 2.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
          o.connect(g); g.connect(Snd.bgmGain); o.start(t); o.stop(t + 0.15);
        } else if (tok === 's') noise(Snd.bgmGain, t, 0.11, L.vol * 1.8, 1400);
        else noise(Snd.bgmGain, t, 0.035, L.vol * 1.1, 5000);
      } else {
        const f = freq(tok);
        if (f) tone(Snd.bgmGain, f, t, stepDur * 1.7, L.wave, L.vol);
      }
    }
  }

  Snd.bgm = function (name) {
    if (!TRACKS[name]) return;
    if (Snd.track === name && Snd.timer) return;
    Snd.stopBgm();
    Snd.track = name;
    if (!Snd.ctx) return;
    const tr = TRACKS[name];
    Snd.step = 0;
    const stepDur = 60 / tr.bpm / 2;
    const tick = () => {
      if (!Snd.ctx || Snd.track !== name) return;
      playStep(tr, Snd.step);
      Snd.step = (Snd.step + 1) % 32;
    };
    tick();
    Snd.timer = setInterval(tick, stepDur * 1000);
  };
  Snd.stopBgm = function () {
    if (Snd.timer) clearInterval(Snd.timer);
    Snd.timer = null; Snd.track = null;
  };

  // ---- SFX ----
  const SFX = {
    cursor:   (t) => tone(Snd.sfxGain, 880, t, 0.05, 'square', 0.06),
    confirm:  (t) => { tone(Snd.sfxGain, 660, t, 0.06, 'square', 0.07); tone(Snd.sfxGain, 990, t + 0.06, 0.09, 'square', 0.07); },
    cancel:   (t) => { tone(Snd.sfxGain, 440, t, 0.06, 'square', 0.06); tone(Snd.sfxGain, 330, t + 0.05, 0.08, 'square', 0.06); },
    hit:      (t) => { noise(Snd.sfxGain, t, 0.1, 0.22, 600); tone(Snd.sfxGain, 220, t, 0.1, 'square', 0.12, 70); },
    crit:     (t) => { noise(Snd.sfxGain, t, 0.14, 0.3, 900); tone(Snd.sfxGain, 520, t, 0.16, 'square', 0.14, 110); tone(Snd.sfxGain, 1040, t + 0.02, 0.1, 'square', 0.08); },
    slash:    (t) => { noise(Snd.sfxGain, t, 0.09, 0.2, 2600); tone(Snd.sfxGain, 900, t, 0.08, 'sawtooth', 0.06, 200); },
    magic:    (t) => { tone(Snd.sfxGain, 400, t, 0.22, 'sine', 0.12, 1400); tone(Snd.sfxGain, 800, t + 0.05, 0.2, 'triangle', 0.07, 2000); },
    fire:     (t) => { noise(Snd.sfxGain, t, 0.3, 0.2, 300); tone(Snd.sfxGain, 180, t, 0.3, 'sawtooth', 0.1, 60); },
    ice:      (t) => { tone(Snd.sfxGain, 1600, t, 0.08, 'sine', 0.1); tone(Snd.sfxGain, 2100, t + 0.05, 0.1, 'sine', 0.09); tone(Snd.sfxGain, 1300, t + 0.1, 0.14, 'triangle', 0.07); },
    thunder:  (t) => { noise(Snd.sfxGain, t, 0.25, 0.28, 200); tone(Snd.sfxGain, 120, t, 0.28, 'sawtooth', 0.14, 40); },
    holy:     (t) => { [660, 880, 1320, 1760].forEach((f, i) => tone(Snd.sfxGain, f, t + i * 0.05, 0.2, 'triangle', 0.09)); },
    dark:     (t) => { tone(Snd.sfxGain, 300, t, 0.3, 'sawtooth', 0.1, 120); tone(Snd.sfxGain, 150, t + 0.05, 0.3, 'square', 0.07, 70); },
    heal:     (t) => { [523, 659, 784, 1047].forEach((f, i) => tone(Snd.sfxGain, f, t + i * 0.07, 0.22, 'sine', 0.1)); },
    buff:     (t) => { [440, 554, 659].forEach((f, i) => tone(Snd.sfxGain, f, t + i * 0.05, 0.18, 'square', 0.06)); },
    debuff:   (t) => { [440, 370, 311].forEach((f, i) => tone(Snd.sfxGain, f, t + i * 0.05, 0.18, 'square', 0.06)); },
    item:     (t) => { tone(Snd.sfxGain, 740, t, 0.07, 'square', 0.07); tone(Snd.sfxGain, 1110, t + 0.07, 0.1, 'square', 0.07); },
    chest:    (t) => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(Snd.sfxGain, f, t + i * 0.06, 0.18, 'square', 0.06)); },
    encounter: (t) => { [200, 400, 200, 600, 200, 800].forEach((f, i) => tone(Snd.sfxGain, f, t + i * 0.06, 0.09, 'square', 0.1)); },
    transition: (t) => { noise(Snd.sfxGain, t, 0.32, 0.12, 300); tone(Snd.sfxGain, 300, t, 0.32, 'triangle', 0.08, 90); },
    levelup:  (t) => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(Snd.sfxGain, f, t + i * 0.08, 0.24, 'square', 0.08)); },
    victory:  (t) => { const m = [523, 659, 784, 1047, 0, 784, 1047, 1319, 1568]; m.forEach((f, i) => { if (f) { tone(Snd.sfxGain, f, t + i * 0.11, 0.26, 'square', 0.08); tone(Snd.sfxGain, f / 2, t + i * 0.11, 0.26, 'triangle', 0.08); } }); },
    classup:  (t) => { const m = [392, 523, 659, 784, 659, 784, 1047, 1319, 1568, 2093]; m.forEach((f, i) => { tone(Snd.sfxGain, f, t + i * 0.1, 0.3, 'square', 0.08); tone(Snd.sfxGain, f / 2, t + i * 0.1, 0.3, 'triangle', 0.1); }); noise(Snd.sfxGain, t + 1.0, 0.5, 0.1, 4000); },
    defeat:   (t) => { [392, 349, 311, 262, 196].forEach((f, i) => tone(Snd.sfxGain, f, t + i * 0.18, 0.4, 'triangle', 0.1)); },
    door:     (t) => { tone(Snd.sfxGain, 200, t, 0.12, 'square', 0.08, 120); noise(Snd.sfxGain, t, 0.08, 0.08, 500); },
  };
  Snd.sfx = function (name) {
    if (!Snd.ctx || !Snd.on) return;
    const fn = SFX[name];
    if (fn) { try { fn(Snd.ctx.currentTime + 0.001); } catch (e) { /* ignore */ } }
  };

  // one-shot music (no loop)
  Snd.jingle = function (name) {
    if (!Snd.ctx) return;
    Snd.sfx(name === 'victory' ? 'victory' : 'classup');
  };
})();
