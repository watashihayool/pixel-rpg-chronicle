/* ============================================================
 * js/audio.js : Web Audio 칩튠 SFX + MP3 배경음악(BGM) 2곡
 *  2026-12-29 라운드 14 (모험의 숲 RPG 0.2v · BGM 2곡 유지):
 *   · BGM = assets/audio/bgm_green_spring_village.mp3 (마을·사냥터) / bgm_king_slime_boss.mp3 (킹 슬라임 보스전)
 *   · 브라우저 자동재생 정책 대응: 첫 사용자 클릭/키 입력(unlock) 시 재생
 *   · 지역 전환 시 크로스페이드, 우상단 음소거/사운드 버튼(setMuted)과 100% 연동
 * ============================================================ */
(function (global) {
  'use strict';
  let ctx = null;
  let master = null;
  let muted = false;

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

  /* ============================================================
   * BGM — MP3 2곡 (마을·사냥터 / 킹 슬라임 보스)
   * ============================================================ */
  const BGM_FILES = {
    village: 'assets/audio/bgm_green_spring_village.mp3',
    boss: 'assets/audio/bgm_king_slime_boss.mp3',
  };
  const BGM_ALIAS = { town: 'village', field: 'village', village: 'village', meadow: 'village', swamp: 'village', nest: 'village', boss: 'boss' };
  const BGM_VOL = 0.55;
  const bgm = { current: null, els: {}, unlocked: false, pending: null, fadeTimers: {}, playCount: 0, log: [] };

  function bgmEl(track) {
    if (bgm.els[track]) return bgm.els[track];
    const a = new Audio(BGM_FILES[track]);
    a.loop = true; a.preload = 'auto'; a.volume = 0;
    a.addEventListener('loadedmetadata', function () { /* 준비 완료 */ });
    bgm.els[track] = a;
    return a;
  }
  function clearFade(track) {
    if (bgm.fadeTimers[track]) { clearInterval(bgm.fadeTimers[track]); delete bgm.fadeTimers[track]; }
  }
  function fadeVolume(track, target, ms) {
    const a = bgmEl(track); clearFade(track);
    const from = a.volume, steps = Math.max(1, Math.round((ms || 400) / 30));
    let i = 0;
    bgm.fadeTimers[track] = setInterval(function () {
      i++;
      try { a.volume = Math.max(0, Math.min(1, from + (target - from) * (i / steps))); } catch (e) {}
      if (i >= steps) { clearFade(track); }
    }, 30);
  }
  function tryPlay(track) {
    const a = bgmEl(track);
    let pr = null;
    try { pr = a.play(); } catch (e) { pr = null; }
    if (pr && pr.catch) pr.catch(function () { if (bgm.current === track) bgm.pending = track; });
  }
  function playBgm(name) {
    const track = BGM_ALIAS[name] || name;
    if (!BGM_FILES[track]) return;
    if (bgm.current === track) {
      const a = bgmEl(track);
      if (!muted && bgm.unlocked && a.paused) { tryPlay(track); fadeVolume(track, BGM_VOL, 400); }
      return;
    }
    const prev = bgm.current;
    bgm.current = track;
    bgm.playCount++;
    bgm.log.push(track);
    if (bgm.log.length > 20) bgm.log.shift();
    if (prev) {
      const pa = bgmEl(prev);
      fadeVolume(prev, 0, 520);
      setTimeout(function () { if (bgm.current !== prev) { try { pa.pause(); pa.currentTime = 0; } catch (e) {} clearFade(prev); } }, 560);
    }
    const a = bgmEl(track);
    try { a.currentTime = 0; } catch (e) {}
    a.volume = 0;
    if (muted) return;
    tryPlay(track);
    if (bgm.unlocked) fadeVolume(track, BGM_VOL, 600);
    else bgm.pending = track;
  }
  function stopBgm() {
    Object.keys(bgm.els).forEach(function (k) {
      clearFade(k);
      try { bgm.els[k].pause(); bgm.els[k].currentTime = 0; bgm.els[k].volume = 0; } catch (e) {}
    });
    bgm.current = null; bgm.pending = null;
  }
  function setMuted(v) {
    muted = !!v;
    if (master) master.gain.value = muted ? 0 : 0.22;
    Object.keys(bgm.els).forEach(function (k) {
      const a = bgm.els[k];
      if (muted) { clearFade(k); try { a.pause(); } catch (e) {} }
      else if (bgm.current === k) { tryPlay(k); fadeVolume(k, BGM_VOL, 280); }
    });
  }
  function isMuted() { return muted; }
  function unlock() {
    ensure(); resume();
    bgm.unlocked = true;
    const t = bgm.current || bgm.pending;
    if (t && !muted) {
      const a = bgmEl(t);
      if (a.paused) tryPlay(t);
      if (a.volume < BGM_VOL - 0.01) fadeVolume(t, BGM_VOL, 400);
      bgm.pending = null;
    }
  }
  /* 첫 사용자 클릭/키 입력에서 자동재생 잠금 해제 */
  if (global.addEventListener) {
    const once = function () {
      unlock();
      global.removeEventListener('pointerdown', once, true);
      global.removeEventListener('keydown', once, true);
      global.removeEventListener('touchstart', once, true);
    };
    global.addEventListener('pointerdown', once, true);
    global.addEventListener('keydown', once, true);
    global.addEventListener('touchstart', once, true);
  }
  function getBgmState() {
    const cur = bgm.current;
    const a = cur ? bgm.els[cur] : null;
    return {
      track: cur, muted: muted, unlocked: bgm.unlocked, pending: bgm.pending,
      playing: !!(a && !a.paused), volume: a ? Math.round(a.volume * 100) / 100 : 0, targetVolume: BGM_VOL,
      src: a ? a.src : null, files: Object.assign({}, BGM_FILES), playCount: bgm.playCount, log: bgm.log.slice(),
      duration: a && isFinite(a.duration) ? Math.round(a.duration * 10) / 10 : 0,
      elements: Object.keys(bgm.els).reduce(function (o, k) { o[k] = { paused: bgm.els[k].paused, volume: Math.round(bgm.els[k].volume * 100) / 100, src: bgm.els[k].src, readyState: bgm.els[k].readyState, error: bgm.els[k].error ? bgm.els[k].error.code : null }; return o; }, {}),
    };
  }

  global.SL = global.SL || {};
  global.SL.Audio = {
    play(n) { const f = SFX[n]; if (f) { try { f(); } catch (e) {} } },
    playBgm, stopBgm, setMuted, isMuted, unlock, getBgmState,
    BGM_FILES, BGM_ALIAS,
  };
})(window);
