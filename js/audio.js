// ============================================================
//  모험왕국 — Web Audio 칩튠 BGM & 효과음
// ============================================================
(function () {
  const AK = window.AK;
  const S = AK.Sound = { ctx: null, master: null, bgmGain: null, sfxGain: null, noiseBuf: null, on: true, bgmOn: true, sfxOn: true, timer: null, track: null, step: 0 };

  const NOTE_IDX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function freq(n) { const m = /^([A-G]#?)(-?\d)$/.exec(n); if (!m) return 0; const midi = NOTE_IDX[m[1]] + (parseInt(m[2], 10) + 1) * 12; return 440 * Math.pow(2, (midi - 69) / 12); }

  // 32-step (8분음표) warm melodies
  const T = (bpm, layers) => ({ bpm, layers });
  const TRACKS = {
    title: T(92, [
      { w: 'triangle', v: 0.17, s: 'C5 . E5 . G5 . C6 . B5 . G5 . A5 . G5 . E5 . G5 . C6 . E6 . D6 . C6 . G5 . E5 .' },
      { w: 'sine', v: 0.2, s: 'C3 . . G3 . . C3 . . F3 . . G3 . . . A2 . . E3 . . F3 . . G3 . . C3 . . .' },
      { w: 'square', v: 0.035, s: 'E4 . G4 . C5 . G4 . E4 . G4 . C5 . G4 . F4 . A4 . C5 . A4 . G4 . B4 . D5 . G4 .' },
    ]),
    village: T(104, [
      { w: 'triangle', v: 0.17, s: 'E5 . G5 . C6 . G5 . A5 . G5 . E5 . D5 . E5 . G5 . A5 . G5 . E5 . D5 . C5 . . .' },
      { w: 'sine', v: 0.2, s: 'C3 . . G3 . . C3 . . F3 . . G3 . . . A2 . . E3 . . A2 . . F3 . . G3 . C3 .' },
      { w: 'square', v: 0.04, s: 'C4 . E4 . G4 . E4 . C4 . E4 . G4 . E4 . F4 . A4 . C5 . A4 . G4 . B4 . D5 . G4 .' },
      { w: 'noise', v: 0.05, s: 'k . h . s . h . k . h . s . h . k . h . s . h . k . h . s . h . h .' },
    ]),
    forest: T(112, [
      { w: 'triangle', v: 0.17, s: 'A4 . C5 . E5 . D5 . C5 . A4 . G4 . A4 . B4 . D5 . F5 . E5 . D5 . B4 . A4 . . .' },
      { w: 'sine', v: 0.19, s: 'A2 . A2 . E3 . A2 . . F2 . F2 . C3 . G2 . G2 . D3 . G2 . . E3 . E3 . B2 .' },
      { w: 'square', v: 0.035, s: 'A3 . E4 . C4 . E4 . A3 . E4 . C4 . E4 . B3 . F4 . D4 . F4 . G3 . D4 . B3 . D4 .' },
      { w: 'noise', v: 0.045, s: 'k . . . h . . . s . . . h . . . k . . . h . . . s . . . h . h .' },
    ]),
    hill: T(120, [
      { w: 'triangle', v: 0.17, s: 'D5 . F5 . A5 . G5 . F5 . D5 . C5 . D5 . E5 . G5 . B5 . A5 . G5 . E5 . D5 . . .' },
      { w: 'sine', v: 0.2, s: 'D3 . . A3 . . D3 . . C3 . . G3 . . . Bb2 . . F3 . . Bb2 . . A2 . . E3 . A2 .' },
      { w: 'square', v: 0.035, s: 'D4 . A4 . F4 . A4 . D4 . A4 . F4 . A4 . C4 . G4 . E4 . G4 . Bb3 . F4 . D4 . F4 .' },
      { w: 'noise', v: 0.05, s: 'k . h . s . h . k . h . s . h . k . h . s . h . k . h . s . h . h .' },
    ]),
    nest: T(96, [
      { w: 'triangle', v: 0.16, s: 'D4 . . F4 . . A4 . . G4 . . F4 . . E4 . D4 . . F4 . . C5 . . A4 . . G4 . . .' },
      { w: 'sine', v: 0.2, s: 'D2 . . . A2 . . . D2 . . . C3 . . . Bb1 . . . F2 . . . G2 . . . A2 . . .' },
      { w: 'square', v: 0.03, s: 'D3 . F3 . A3 . F3 . D3 . F3 . A3 . F3 . D3 . F3 . Bb3 . F3 . G3 . Bb3 . D4 . Bb3 .' },
    ]),
    boss: T(158, [
      { w: 'square', v: 0.10, s: 'D5 . D5 . F5 . A5 . G5 . F5 . E5 . D5 . A5 . . G5 . F5 . E5 . F5 . D5 . C5 . D5 .' },
      { w: 'triangle', v: 0.2, s: 'D2 . D2 D2 . D2 . A2 . D2 . D2 . D2 . Bb1 . Bb1 Bb1 . Bb1 . F2 . C2 . C2 . C2 .' },
      { w: 'square', v: 0.05, s: 'D4 A4 D4 A4 D4 A4 D4 A4 D4 A4 D4 A4 D4 A4 D4 A4 Bb3 F4 Bb3 F4 Bb3 F4 Bb3 F4 C4 G4 C4 G4 C4 G4 C4 G4' },
      { w: 'noise', v: 0.07, s: 'k h s h k h s h k k s h k h s s k h s h k h s h k k s h k s s s' },
    ]),
  };
  AK.TRACKS = Object.keys(TRACKS);

  S.init = function () {
    if (S.ctx) { if (S.ctx.state === 'suspended') S.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      S.ctx = new AC();
      S.master = S.ctx.createGain(); S.master.gain.value = (S.on ? 0.9 : 0); S.master.connect(S.ctx.destination);
      S.bgmGain = S.ctx.createGain(); S.bgmGain.gain.value = S.bgmOn ? 0.55 : 0; S.bgmGain.connect(S.master);
      S.sfxGain = S.ctx.createGain(); S.sfxGain.gain.value = S.sfxOn ? 0.85 : 0; S.sfxGain.connect(S.master);
      const len = S.ctx.sampleRate * 0.5; const buf = S.ctx.createBuffer(1, len, S.ctx.sampleRate); const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      S.noiseBuf = buf;
      if (S.ctx.state === 'suspended') S.ctx.resume();
      if (S.track && !S.timer) { const tk = S.track; S.track = null; S.bgm(tk); }
    } catch (e) { S.ctx = null; }
  };
  S.setEnabled = function (on) { S.on = on; if (S.master) S.master.gain.setTargetAtTime(on ? 0.9 : 0, S.ctx.currentTime, 0.02); };
  S.setBgm = function (on) { S.bgmOn = on; if (S.bgmGain) S.bgmGain.gain.setTargetAtTime(on ? 0.55 : 0, S.ctx.currentTime, 0.02); };
  S.setSfx = function (on) { S.sfxOn = on; if (S.sfxGain) S.sfxGain.gain.setTargetAtTime(on ? 0.85 : 0, S.ctx.currentTime, 0.02); };

  function tone(dest, f, t0, dur, wave, vol, slide) {
    if (!S.ctx) return;
    const o = S.ctx.createOscillator(), g = S.ctx.createGain();
    o.type = wave || 'square'; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(dest, t0, dur, vol, hp) {
    if (!S.ctx || !S.noiseBuf) return;
    const src = S.ctx.createBufferSource(); src.buffer = S.noiseBuf;
    const g = S.ctx.createGain(); const f = S.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(dest); src.start(t0); src.stop(t0 + dur + 0.02);
  }
  function playStep(tr, step) {
    const t = S.ctx.currentTime + 0.01; const stepDur = 60 / tr.bpm / 2;
    for (const L of tr.layers) {
      const tok = (L.s.split(/\s+/)[step] || '.'); if (!tok || tok === '.') continue;
      if (L.w === 'noise') {
        if (tok === 'k') { const o = S.ctx.createOscillator(), g = S.ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.1); g.gain.setValueAtTime(L.v * 2.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13); o.connect(g); g.connect(S.bgmGain); o.start(t); o.stop(t + 0.15); }
        else if (tok === 's') noise(S.bgmGain, t, 0.11, L.v * 1.8, 1400);
        else noise(S.bgmGain, t, 0.035, L.v * 1.1, 5000);
      } else { const f = freq(tok); if (f) tone(S.bgmGain, f, t, stepDur * 1.7, L.w, L.v); }
    }
  }
  S.bgm = function (name) {
    if (!TRACKS[name]) return;
    if (S.track === name && S.timer) return;
    S.stopBgm(); S.track = name; if (!S.ctx) return;
    const tr = TRACKS[name]; S.step = 0; const stepDur = 60 / tr.bpm / 2;
    const tick = () => { if (!S.ctx || S.track !== name) return; playStep(tr, S.step); S.step = (S.step + 1) % 32; };
    tick(); S.timer = setInterval(tick, stepDur * 1000);
  };
  S.stopBgm = function () { if (S.timer) clearInterval(S.timer); S.timer = null; S.track = null; };

  const SFX = {
    click: (t) => tone(S.sfxGain, 880, t, 0.045, 'square', 0.06),
    open: (t) => { tone(S.sfxGain, 660, t, 0.06, 'square', 0.06); tone(S.sfxGain, 990, t + 0.05, 0.08, 'square', 0.06); },
    close: (t) => { tone(S.sfxGain, 520, t, 0.05, 'square', 0.06); tone(S.sfxGain, 380, t + 0.05, 0.07, 'square', 0.06); },
    error: (t) => { tone(S.sfxGain, 220, t, 0.1, 'square', 0.08); tone(S.sfxGain, 180, t + 0.09, 0.12, 'square', 0.08); },
    jump: (t) => tone(S.sfxGain, 320, t, 0.14, 'square', 0.08, 760),
    land: (t) => noise(S.sfxGain, t, 0.06, 0.12, 400),
    pickup: (t) => { tone(S.sfxGain, 880, t, 0.05, 'square', 0.07); tone(S.sfxGain, 1320, t + 0.05, 0.1, 'square', 0.07); },
    coin: (t) => { tone(S.sfxGain, 988, t, 0.05, 'square', 0.07); tone(S.sfxGain, 1319, t + 0.05, 0.12, 'square', 0.07); },
    slash: (t) => { noise(S.sfxGain, t, 0.09, 0.2, 2200); tone(S.sfxGain, 760, t, 0.09, 'sawtooth', 0.06, 220); },
    hit: (t) => { noise(S.sfxGain, t, 0.1, 0.22, 600); tone(S.sfxGain, 200, t, 0.1, 'square', 0.12, 70); },
    crit: (t) => { noise(S.sfxGain, t, 0.14, 0.3, 900); tone(S.sfxGain, 520, t, 0.16, 'square', 0.14, 110); tone(S.sfxGain, 1040, t + 0.02, 0.1, 'square', 0.08); },
    skill_q: (t) => { for (let i = 0; i < 3; i++) noise(S.sfxGain, t + i * 0.09, 0.08, 0.18, 1800 + i * 500); tone(S.sfxGain, 600, t, 0.26, 'sawtooth', 0.07, 1300); },
    skill_e: (t) => { tone(S.sfxGain, 300, t, 0.32, 'sawtooth', 0.08, 1200); noise(S.sfxGain, t + 0.05, 0.25, 0.16, 2500); },
    skill_r: (t) => { noise(S.sfxGain, t, 0.22, 0.2, 700); tone(S.sfxGain, 180, t, 0.28, 'sawtooth', 0.1, 700); },
    guard: (t) => { tone(S.sfxGain, 660, t, 0.07, 'square', 0.07); tone(S.sfxGain, 990, t + 0.06, 0.14, 'triangle', 0.09); },
    block: (t) => { noise(S.sfxGain, t, 0.08, 0.16, 3000); tone(S.sfxGain, 880, t, 0.08, 'square', 0.07); },
    hurt: (t) => { tone(S.sfxGain, 340, t, 0.16, 'square', 0.11, 120); noise(S.sfxGain, t, 0.08, 0.15, 700); },
    die: (t) => { [392, 330, 262, 196].forEach((f, i) => tone(S.sfxGain, f, t + i * 0.14, 0.3, 'triangle', 0.1)); },
    monster_die: (t) => { tone(S.sfxGain, 500, t, 0.1, 'square', 0.08, 160); noise(S.sfxGain, t, 0.14, 0.14, 500); },
    shoot: (t) => tone(S.sfxGain, 700, t, 0.12, 'triangle', 0.08, 350),
    charge: (t) => { noise(S.sfxGain, t, 0.22, 0.14, 400); tone(S.sfxGain, 140, t, 0.25, 'sawtooth', 0.09, 420); },
    roar: (t) => { noise(S.sfxGain, t, 0.7, 0.3, 180); tone(S.sfxGain, 90, t, 0.75, 'sawtooth', 0.18, 45); tone(S.sfxGain, 180, t + 0.08, 0.6, 'square', 0.08, 70); },
    slam: (t) => { noise(S.sfxGain, t, 0.3, 0.32, 150); tone(S.sfxGain, 100, t, 0.3, 'sine', 0.22, 38); },
    potion: (t) => { [520, 660, 880].forEach((f, i) => tone(S.sfxGain, f, t + i * 0.05, 0.14, 'sine', 0.09)); },
    levelup: (t) => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(S.sfxGain, f, t + i * 0.09, 0.26, 'square', 0.08); tone(S.sfxGain, f / 2, t + i * 0.09, 0.26, 'triangle', 0.08); }); },
    quest: (t) => { [659, 784, 988, 1319].forEach((f, i) => tone(S.sfxGain, f, t + i * 0.08, 0.24, 'triangle', 0.1)); },
    portal: (t) => { tone(S.sfxGain, 400, t, 0.3, 'sine', 0.1, 1600); noise(S.sfxGain, t, 0.3, 0.08, 3000); },
    enhance: (t) => { noise(S.sfxGain, t, 0.12, 0.2, 1500); tone(S.sfxGain, 300, t, 0.1, 'square', 0.1, 900); tone(S.sfxGain, 1320, t + 0.12, 0.25, 'triangle', 0.1); },
    equip: (t) => { tone(S.sfxGain, 440, t, 0.06, 'square', 0.07); tone(S.sfxGain, 660, t + 0.05, 0.09, 'square', 0.07); },
  };
  S.sfx = function (name) { if (!S.ctx || !S.on || !S.sfxOn) return; const fn = SFX[name]; if (fn) { try { fn(S.ctx.currentTime + 0.001); } catch (e) { } } };
})();
