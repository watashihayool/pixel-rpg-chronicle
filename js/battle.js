// ============================================================
//  재의 성역 : 픽셀 연대기 — 턴제 픽셀 배틀
// ============================================================
(function () {
  const R = window.RPG;
  const Sp = R.Sprites;
  const Snd = R.Sound;
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => R.sleep(ms);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const B = R.Battle = {
    active: false, enemies: [], player: null, opts: null, boss: null, canFlee: true,
    targetIdx: 0, popups: [], parts: [], fx: [], shake: 0, flash: 0, flashColor: '#fff',
    bgKey: 'forest', awaiting: null, pending: null, result: null, round: 0,
    lungeP: 0, enemyLunge: null, spellBonus: 0,
  };
  R.startBattle = function (opts) { B.start(opts); };

  function log(html) { $('battle-log').innerHTML = html; }

  // ---------- 스탯 계산 ----------
  function pEff(stat) {
    const p = B.player;
    let v = p[stat];
    const b = p.buffs[stat];
    if (b) v *= (1 + b.val);
    return v;
  }
  function pCrit() { const p = B.player; return p.crit + ((p.buffs.crit && p.buffs.crit.val) || 0); }
  function pEva() { const p = B.player; return clamp(p.eva + ((p.buffs.eva && p.buffs.eva.val) || 0), 0, 85); }
  function eEff(e, stat) {
    let v = e[stat];
    const b = e.debuffs[stat];
    if (b) v *= (1 + b.val);
    return v;
  }

  // ---------- 적 스킬 DB ----------
  const ES = {
    '가시 채찍': { power: 1.3, element: 'phys', msg: '가시 채찍을 휘둘렀다!' },
    '뿌리 속박': { power: 1.0, element: 'phys', stun: 0.35, msg: '뿌리가 발목을 휘감는다!' },
    '대지의 포효': { type: 'buff', atk: 0.2, healPct: 0.05, msg: '대지의 포효! 땅이 울리고 공격력이 높아진다!' },
    '물기': { power: 1.0, element: 'phys', msg: '몸통 박치기!' },
    '돌진': { power: 1.2, element: 'phys', msg: '돌진 공격!' },
    '부리 공격': { power: 1.1, element: 'phys', msg: '날카로운 부리!' },
    '톱니 창': { power: 1.25, element: 'phys', msg: '톱니 창을 찔러 온다!' },
    '초침 베기': { power: 0.8, element: 'phys', hits: 2, msg: '초침이 연달아 벤다!' },
    '강철 주먹': { power: 1.35, element: 'phys', msg: '강철 주먹을 내리친다!' },
    '시곗바늘 베기': { power: 1.3, element: 'phys', msg: '거대한 시곗바늘을 휘두른다!' },
    '톱니 폭풍': { power: 0.72, element: 'phys', hits: 2, msg: '톱니 폭풍이 몰아친다!' },
    '시간 정지': { power: 0.5, element: 'dark', stun: 0.65, msg: '시간이 멈춘다…!' },
    '불꽃 손톱': { power: 1.15, element: 'fire', msg: '불꽃 손톱으로 할퀸다!' },
    '용암 분사': { power: 1.3, element: 'fire', msg: '용암을 내뿜는다!' },
    '재의 낫': { power: 1.2, element: 'dark', msg: '재의 낫을 휘두른다!' },
    '화염 강타': { power: 1.25, element: 'fire', msg: '화염을 담아 강타한다!' },
    '용암 폭발': { power: 1.55, element: 'fire', msg: '용암이 폭발한다!' },
    '불의 심장': { type: 'buff', atk: 0.18, healPct: 0.08, msg: '불의 심장이 타오른다! 체력이 회복되고 공격력이 오른다!' },
    '균열 베기': { power: 1.15, element: 'dark', msg: '균열의 검을 휘두른다!' },
    '황혼의 파동': { power: 1.25, element: 'dark', debuffDef: 0.25, msg: '황혼의 파동이 밀려온다!' },
    '기억의 무게': { power: 1.4, element: 'dark', stun: 0.3, msg: '기억의 무게가 하율을 짓누른다!' },
    '종말의 종소리': { power: 1.65, element: 'dark', msg: '종말의 종소리가 첨탑을 울린다!' },
    '균열 베기2': { power: 1.2, element: 'dark', msg: '균열의 검을 휘두른다!' },
    '황혼의 기도': { power: 1.1, element: 'dark', healPct: 0.06, msg: '황혼의 기도를 읊조린다!' },
    '망각의 손': { power: 1.2, element: 'dark', stun: 0.2, msg: '망각의 손이 뻗어 온다!' },
    '균열의 검': { power: 1.15, element: 'dark', msg: '균열의 검이 공간을 가른다!' },
  };
  const BOSS_CYCLE = {
    treant: { 1: ['가시 채찍', '뿌리 속박', '가시 채찍'], 2: ['대지의 포효', '가시 채찍', '뿌리 속박', '가시 채찍'] },
    chronos: { 1: ['시곗바늘 베기', '톱니 폭풍', '시곗바늘 베기'], 2: ['시간 정지', '시곗바늘 베기', '톱니 폭풍', '시간 정지'] },
    ignis: { 1: ['화염 강타', '용암 폭발', '화염 강타'], 2: ['불의 심장', '용암 폭발', '화염 강타', '용암 폭발'] },
    arkes: { 1: ['균열의 검', '황혼의 파동', '균열의 검'], 2: ['황혼의 파동', '기억의 무게', '균열의 검', '황혼의 파동'], 3: ['종말의 종소리', '황혼의 파동', '기억의 무게', '종말의 종소리', '균열의 검'] },
  };

  // ---------- 시작 ----------
  B.start = function (opts) {
    const S = R.S;
    const st = R.stats();
    const cls = R.CLASSES[S.classId];
    B.opts = opts;
    B.active = true;
    B.bgKey = opts.bgKey || S.map;
    B.boss = opts.boss || null;
    B.canFlee = opts.canFlee !== false && !B.boss;
    B.enemies = opts.enemies.map((id, i) => {
      const d = R.ENEMIES[id];
      return {
        id, d, name: d.name, hp: d.hp, maxHp: d.hp, atk: d.atk, def: d.def, spd: d.spd, crit: 5,
        alive: true, st: [], debuffs: {}, phase: 1, boss: !!d.boss, final: !!d.final,
        hitFlash: 0, dieT: 1, actCount: 0, bx: 0, by: 0, scale: 3, bobSeed: i * 2.3,
      };
    });
    positionEnemies();
    const pass = cls.passive || {};
    B.player = {
      hp: S.hp, mp: S.mp, maxHp: st.maxHp, maxMp: st.maxMp,
      atk: st.atk, def: st.def, spd: st.spd, crit: st.crit, eva: st.eva,
      buffs: {}, guard: false, barrier: 0, stun: 0, pass,
      critDmg: pass.critDmg || 0,
      elemBonus: pass.elemBonus || 0, spellPower: pass.spellPower || 1,
      hitFlash: 0,
    };
    B.spellBonus = pass.statusBonus || 0;
    B.targetIdx = 0; B.popups = []; B.parts = []; B.fx = [];
    B.shake = 0; B.flash = 0; B.round = 0; B.result = null; B.awaiting = null; B.pending = null;
    B.lungeP = 0; B.enemyLunge = null;
    R.scene = 'battle';
    $('frame').dataset.mode = 'play';
    const bn = $('banner'); if (bn) bn.classList.remove('show');
    R.setPanel('battle');
    $('battle-sub').classList.add('hidden');
    $('battle-targets').classList.add('hidden');
    $('battle-cmds').innerHTML = '';
    Snd.bgm(opts.bgm || 'battle');
    log('적이 나타났다!');
    run();
  };
  function positionEnemies() {
    const n = B.enemies.length;
    B.enemies.forEach((e, i) => {
      if (n === 1) { e.bx = 352; e.by = e.boss ? 120 : 142; e.scale = e.boss ? 4 : 3; }
      else { e.bx = i === 0 ? 310 : 416; e.by = i === 0 ? 122 : 172; e.scale = 3; }
    });
  }

  // ---------- 메인 루프 ----------
  async function run() {
    await sleep(420);
    while (!B.result) {
      B.round++;
      const order = [];
      if (B.player.hp > 0) order.push({ side: 'p', spd: pEff('spd') + Math.random() * 2 });
      B.enemies.forEach((e, i) => { if (e.alive) order.push({ side: 'e', idx: i, spd: eEff(e, 'spd') + Math.random() * 2 }); });
      order.sort((a, b) => b.spd - a.spd);
      for (const t of order) {
        if (B.result) break;
        if (t.side === 'p') { if (B.player.hp > 0) await playerTurn(); }
        else { const e = B.enemies[t.idx]; if (e.alive) await enemyTurn(e); }
      }
      if (B.result) break;
      endRound();
    }
    await finishBattle();
  }

  function endRound() {
    const p = B.player;
    for (const k in p.buffs) { p.buffs[k].turns--; if (p.buffs[k].turns <= 0) delete p.buffs[k]; }
    B.enemies.forEach((e) => { for (const k in e.debuffs) { e.debuffs[k].turns--; if (e.debuffs[k].turns <= 0) delete e.debuffs[k]; } });
    const regen = (p.pass && p.pass.mpRegen) || 0;
    if (regen && p.mp < p.maxMp) p.mp = Math.min(p.maxMp, p.mp + regen);
    syncPlayer();
  }
  function syncPlayer() {
    const p = B.player;
    R.S.hp = p.hp; R.S.mp = p.mp;
    R.updateHUD();
  }

  // ---------- 플레이어 턴 ----------
  async function playerTurn() {
    const p = B.player;
    p.guard = false;
    if (p.stun > 0) {
      p.stun--;
      log('하율은(는) 몸이 굳어 움직일 수 없다!');
      await sleep(500);
      return;
    }
    const cmd = await new Promise((res) => { B.pending = res; B.awaiting = 'main'; showMain(); });
    if (B.result) return;
    if (cmd.cmd === 'attack') {
      const tgt = resolveTarget(cmd.target);
      if (!tgt) return;
      log(`<b>하율</b>의 공격!`);
      Snd.sfx('slash');
      B.lungeP = 1;
      await sleep(190);
      const opt = { power: 1.0, element: 'phys' };
      opt.inflict = null;
      await hitEnemy(tgt, opt);
    } else if (cmd.cmd === 'skill') {
      const sk = R.SKILLS[cmd.id];
      if (!sk) return;
      if (p.mp < sk.mp) { log('MP가 부족하다!'); Snd.sfx('cancel'); await sleep(380); return; }
      p.mp -= sk.mp; syncPlayer();
      await useSkill(sk, cmd.id, cmd.target);
    } else if (cmd.cmd === 'item') {
      await useItemInBattle(cmd.id);
    } else if (cmd.cmd === 'defend') {
      p.guard = true;
      const gain = Math.max(2, Math.round(p.maxMp * 0.08));
      p.mp = Math.min(p.maxMp, p.mp + gain); syncPlayer();
      log('방어 태세! 받는 피해가 줄어들고 MP가 조금 회복된다.');
      Snd.sfx('buff');
      addPopupAt(96, 150, `+${gain} MP`, '#7fc0ff');
      await sleep(420);
    } else if (cmd.cmd === 'flee') {
      await tryFlee();
    } else if (cmd.cmd === 'special') {
      log('<b>하율</b>: "아르케스. 당신은 잊히지 않았습니다."');
      Snd.sfx('holy');
      B.flash = 0.85; B.flashColor = '#fff6c8';
      await sleep(700);
      log('기억의 이름이 첨탑에 울려 퍼진다…');
      R.flash(0.8);
      await sleep(900);
      B.result = { type: 'trueEnding' };
    }
  }

  function canSpecial() {
    if (!B.boss || !R.S.flags.relics || R.S.flags.relics < 3) return false;
    return B.enemies.some((e) => e.final && e.alive && e.hp <= e.maxHp * 0.25);
  }
  function resolveTarget(idx) {
    let e = B.enemies[idx];
    if (e && e.alive) return e;
    e = B.enemies.find((x) => x.alive);
    return e || null;
  }

  // ---------- 데미지 계산 ----------
  function calcPlayerDamage(e, opt) {
    const p = B.player;
    const atk = pEff('atk');
    const power = opt.power || 1.0;
    const raw = atk * power * (0.9 + Math.random() * 0.2);
    const ddef = eEff(e, 'def');
    const defFactor = opt.pierce ? 100 / (100 + ddef * 0.4 * 2.4) : 100 / (100 + ddef * 2.4);
    let mult = defFactor;
    const elem = opt.element || 'phys';
    let weak = false, resist = false;
    if (elem !== 'phys') {
      mult *= p.spellPower || 1;
      if (p.elemBonus) mult *= 1 + p.elemBonus;
    }
    if (e.d.weak && e.d.weak.includes(elem)) { mult *= 1.6; weak = true; }
    if (e.d.resist && e.d.resist.includes(elem)) { mult *= 0.5; resist = true; }
    if (opt.lowHpBonus) mult *= 1 + opt.lowHpBonus * (1 - p.hp / p.maxHp);
    const pass = p.pass || {};
    if (pass.lowHpAtk && p.hp / p.maxHp <= 0.35 && elem === 'phys') mult *= 1 + pass.lowHpAtk;
    let crit = false;
    const critChance = clamp(pCrit() / 100 + (opt.critBonus || 0), 0, 1);
    if (Math.random() < critChance) { crit = true; mult *= 1.75 + (p.critDmg || 0); }
    const dmg = Math.max(1, Math.round(raw * mult));
    return { dmg, crit, weak, resist };
  }
  function calcEnemyDamage(e, opt) {
    const p = B.player;
    const atk = eEff(e, 'atk');
    const raw = atk * (opt.power || 1) * (0.9 + Math.random() * 0.2);
    const defFactor = 100 / (100 + pEff('def') * 2.4);
    let mult = defFactor;
    if (p.guard) mult *= 0.45;
    return Math.max(1, Math.round(raw * mult));
  }

  // ---------- 팝업/이펙트 ----------
  function addPopupAt(x, y, text, color) {
    B.popups.push({ x, y, text: String(text), color: color || '#fff', t: 0, life: 850, vy: -34, big: String(text).replace(/[^0-9]/g, '').length > 2 });
  }
  function addPopup(e, dmg, crit, weak, resist) {
    const col = weak ? '#ffe45a' : crit ? '#ff9a3a' : resist ? '#9aa4b8' : '#ffffff';
    addPopupAt(e.bx + (Math.random() * 16 - 8), e.by - 26, dmg, col);
    if (weak) B.popups.push({ x: e.bx, y: e.by - 44, text: '약점!', color: '#ffe45a', t: 0, life: 900, vy: -22, small: true });
    else if (crit) B.popups.push({ x: e.bx, y: e.by - 44, text: '치명타!', color: '#ff9a3a', t: 0, life: 900, vy: -22, small: true });
    else if (resist) B.popups.push({ x: e.bx, y: e.by - 44, text: '반감', color: '#9aa4b8', t: 0, life: 800, vy: -20, small: true });
  }
  const ELEM_COLOR = { phys: '#e8ecff', fire: '#ff8a3a', ice: '#7fd8ff', thunder: '#ffe45a', holy: '#fff0a8', dark: '#b48cff' };
  function burstFx(x, y, color, n, power) {
    B.fx.push({ type: 'burst', x, y, t: 0, life: 340, color });
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (0.7 + Math.random()) * (power || 1.6);
      B.parts.push({ x, y, vx: Math.cos(a) * sp * 2.2, vy: Math.sin(a) * sp * 2.2 - 0.6, life: 420 + Math.random() * 200, max: 620, color, size: Math.random() < 0.35 ? 2 : 1, grav: 0.05 });
    }
  }
  function slashFx(e, element, crit) {
    const color = ELEM_COLOR[element] || '#fff';
    B.fx.push({ type: 'slash', x: e.bx, y: e.by, t: 0, life: 190, color, crit });
    for (let i = 0; i < (crit ? 8 : 4); i++) {
      B.parts.push({ x: e.bx + (Math.random() * 30 - 15), y: e.by + (Math.random() * 30 - 15), vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2, life: 340, max: 340, color, size: 1, grav: 0.08 });
    }
  }
  function sfxForElement(el, crit) {
    if (crit) { Snd.sfx('crit'); return; }
    if (el === 'fire') Snd.sfx('fire');
    else if (el === 'ice') Snd.sfx('ice');
    else if (el === 'thunder') { Snd.sfx('thunder'); B.flash = 0.35; B.flashColor = '#fff6c8'; }
    else if (el === 'holy') Snd.sfx('holy');
    else if (el === 'dark') Snd.sfx('dark');
    else Snd.sfx('hit');
  }

  // ---------- 플레이어 공격 ----------
  async function hitEnemy(e, opt) {
    if (!e || !e.alive) return;
    const hits = opt.hits || 1;
    const elem = opt.element || 'phys';
    if (elem !== 'phys' && opt.type !== 'heal') sfxForElement(elem, false);
    for (let h = 0; h < hits; h++) {
      if (!e.alive || B.result) break;
      const r = calcPlayerDamage(e, opt);
      e.hp = Math.max(0, e.hp - r.dmg);
      e.hitFlash = 1;
      addPopup(e, r.dmg, r.crit, r.weak, r.resist);
      slashFx(e, elem, r.crit);
      if (h === 0) sfxForElement(elem, r.crit);
      B.shake = r.crit ? 9 : 5;
      if (r.weak) log(`<b>약점!</b> ${e.name}에게 <b>${r.dmg}</b> 피해!`);
      else if (r.crit) log(`<b>치명타!</b> ${e.name}에게 <b>${r.dmg}</b> 피해!`);
      else log(`${e.name}에게 <b>${r.dmg}</b> 피해!`);
      if (opt.drain) healPlayer(Math.max(1, Math.round(r.dmg * opt.drain)), false);
      await sleep(hits > 1 ? 190 : 60);
    }
    if (opt.inflict) {
      for (const k in opt.inflict) {
        if (e.alive && Math.random() < opt.inflict[k] + B.spellBonus) applyEnemyStatus(e, k);
      }
    }
    if (opt.inflicts) {
      for (const d of opt.inflicts) {
        if (!e.alive) break;
        e.debuffs[d.stat] = { val: d.val, turns: d.turns };
        log(`${e.name}의 ${d.stat === 'atk' ? '공격력' : '방어력'}이 약해졌다!`);
        Snd.sfx('debuff');
      }
    }
    if (e.alive && e.hp <= 0) killEnemy(e);
    if (e.alive) checkEnemyPhase(e);
    await sleep(90);
  }

  function healPlayer(amount, showLog) {
    const p = B.player;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    const gain = p.hp - before;
    syncPlayer();
    if (gain > 0) {
      addPopupAt(96, 150, `+${gain}`, '#8fe87a');
      if (showLog !== false) { log(`HP를 ${gain} 회복했다!`); Snd.sfx('heal'); }
      else Snd.sfx('heal');
      B.fx.push({ type: 'heal', x: 96, y: 170, t: 0, life: 420, color: '#a8ff9a' });
      for (let i = 0; i < 6; i++) B.parts.push({ x: 96 + (Math.random() * 32 - 16), y: 200, vx: (Math.random() - 0.5) * 0.6, vy: -1.2 - Math.random(), life: 520, max: 520, color: '#a8ff9a', size: 2, grav: 0 });
    }
  }
  function healMp(amount) {
    const p = B.player;
    const before = p.mp;
    p.mp = Math.min(p.maxMp, p.mp + amount);
    addPopupAt(96, 168, `+${p.mp - before} MP`, '#7fc0ff');
    syncPlayer();
  }

  function applyEnemyStatus(e, k) {
    const label = { poison: '중독', burn: '화상', freeze: '빙결', stun: '기절' }[k] || k;
    const turns = k === 'poison' ? 3 : k === 'burn' ? 3 : k === 'freeze' ? 2 : 1;
    const ex = e.st.find((s) => s.k === k);
    if (ex) ex.t = Math.max(ex.t, turns); else e.st.push({ k, t: turns });
    addPopupAt(e.bx + 12, e.by - 40, label + '!', k === 'poison' ? '#9be86a' : k === 'burn' ? '#ff9a4a' : k === 'freeze' ? '#7fd8ff' : '#ffe45a');
    log(`${e.name}이(가) ${label} 상태에 빠졌다!`);
  }

  function killEnemy(e) {
    if (!e.alive) return;
    e.alive = false; e.hp = 0; e.dieT = 1;
    burstFx(e.bx, e.by, e.d.art.c2 || '#fff', 16, 2.2);
    log(`<b>${e.name}</b>을(를) 쓰러뜨렸다!`);
    Snd.sfx('hit');
    if (!B.enemies.some((x) => x.alive)) {
      B.result = { type: 'win' };
    }
  }

  // ---------- 스킬 ----------
  async function useSkill(sk, id, targetIdx) {
    const p = B.player;
    log(`<b>${R.HERO_NAME}</b>의 ${sk.name}!`);
    if (sk.type === 'heal') {
      Snd.sfx('heal');
      healPlayer(Math.round(p.maxHp * sk.healPct), true);
      await sleep(520);
      return;
    }
    if (sk.type === 'mp') {
      Snd.sfx('magic');
      healMp(Math.round(p.maxMp * sk.mpPct));
      log('마력이 솟아오른다!');
      await sleep(480);
      return;
    }
    if (sk.type === 'buff') {
      Snd.sfx('buff');
      if (sk.healPct) healPlayer(Math.round(p.maxHp * sk.healPct), false);
      if (sk.barrierPct) { p.barrier = Math.max(p.barrier, Math.round(p.maxHp * sk.barrierPct)); addPopupAt(96, 140, '보호막', '#ffe07a'); }
      (sk.buffs || []).forEach((b) => {
        p.buffs[b.stat] = { val: b.val, turns: b.turns };
        const nm = { atk: '공격력', def: '방어력', spd: '속도', crit: '치명타', eva: '회피', counter: '반격' }[b.stat] || b.stat;
        addPopupAt(96, 150, `${nm} ${b.val > 0 ? '▲' : '▼'}`, b.val > 0 ? '#ffe07a' : '#ff9a9a');
      });
      B.fx.push({ type: 'heal', x: 96, y: 170, t: 0, life: 420, color: '#ffe07a' });
      log(`${sk.name}! ${sk.desc}`);
      await sleep(480);
      return;
    }
    // damage
    const targets = sk.target === 'all' ? B.enemies.filter((e) => e.alive) : [resolveTarget(targetIdx)].filter(Boolean);
    if (!targets.length) return;
    const elem = sk.element || 'phys';
    if (elem === 'fire') { B.flash = 0.22; B.flashColor = '#ff8a3a'; Snd.sfx('fire'); }
    else if (elem === 'ice') { B.flash = 0.18; B.flashColor = '#9fe0ff'; Snd.sfx('ice'); }
    else if (elem === 'thunder') { B.flash = 0.32; B.flashColor = '#fff6c0'; Snd.sfx('thunder'); }
    else if (elem === 'holy') { B.flash = 0.24; B.flashColor = '#fff0b0'; Snd.sfx('holy'); }
    else if (elem === 'dark') { B.flash = 0.22; B.flashColor = '#a86aff'; Snd.sfx('dark'); }
    if (elem === 'phys') { Snd.sfx('slash'); B.lungeP = 1; }
    else {
      targets.forEach((e) => burstFx(e.bx, e.by, ELEM_COLOR[elem], 10, 1.8));
    }
    await sleep(elem === 'phys' ? 180 : 260);
    const opt = {
      power: sk.power, element: elem, hits: sk.hits || 1, critBonus: sk.critBonus || 0,
      pierce: sk.pierce, drain: sk.drain, lowHpBonus: sk.lowHpBonus, inflict: sk.inflict, inflicts: sk.inflicts,
    };
    for (const t of targets) {
      if (B.result) break;
      await hitEnemy(t, opt);
    }
  }

  async function useItemInBattle(id) {
    const it = R.ITEMS[id];
    if (!it || !R.itemCount(id)) return;
    if (it.recall) { log('전투 중에는 쓸 수 없다!'); await sleep(350); return; }
    R.removeItem(id);
    const p = B.player;
    Snd.sfx('item');
    if (it.heal) { healPlayer(it.heal, true); log(`${it.name}을(를) 사용했다! HP가 회복됐다.`); }
    if (it.mp) { healMp(it.mp); log(`${it.name}을(를) 사용했다! MP가 회복됐다.`); }
    if (it.full) { p.hp = p.maxHp; p.mp = p.maxMp; syncPlayer(); addPopupAt(96, 150, 'FULL', '#8fe87a'); healPlayer(0, false); log(`${it.name}을(를) 사용했다! HP와 MP가 완전히 회복됐다!`); }
    if (it.cure) log(`${it.name}을(를) 사용했다!`);
    await sleep(420);
  }

  async function tryFlee() {
    if (!B.canFlee) { log('보스에게서는 도망칠 수 없다!'); Snd.sfx('cancel'); await sleep(380); return; }
    const alive = B.enemies.filter((e) => e.alive);
    const avg = alive.reduce((a, e) => a + eEff(e, 'spd'), 0) / Math.max(1, alive.length);
    const chance = clamp(0.55 + (pEff('spd') - avg) * 0.03, 0.25, 0.92);
    log('도망친다…!');
    await sleep(300);
    if (Math.random() < chance) { B.result = { type: 'flee' }; }
    else { log('도망치지 못했다!'); await sleep(420); }
  }

  // ---------- 적 턴 ----------
  async function tickEnemyStatuses(e) {
    let skip = false;
    for (let i = e.st.length - 1; i >= 0; i--) {
      const s = e.st[i];
      if (s.k === 'poison' || s.k === 'burn') {
        const base = s.k === 'poison' ? e.maxHp * 0.055 : e.maxHp * 0.045 + 3;
        const dmg = Math.max(1, Math.round(base * (1 + B.spellBonus)));
        e.hp = Math.max(0, e.hp - dmg);
        addPopupAt(e.bx + (Math.random() * 14 - 7), e.by - 22, (s.k === 'poison' ? '독 ' : '화상 ') + dmg, s.k === 'poison' ? '#9be86a' : '#ff9a4a');
        if (e.hp <= 0) { killEnemy(e); return true; }
      } else if (s.k === 'freeze' || s.k === 'stun') { skip = true; }
      s.t--;
      if (s.t <= 0) e.st.splice(i, 1);
    }
    if (skip) {
      log(`${e.name}은(는) 얼어붙어 움직일 수 없다!`);
      addPopupAt(e.bx, e.by - 34, s_k(e), '#9fe0ff');
      await sleep(450);
    }
    return skip;
  }
  function s_k(e) { return e.st.some((s) => s.k === 'freeze') ? '빙결' : '기절'; }

  function checkEnemyPhase(e) {
    if (!e.boss) return;
    if (e.final) {
      if (e.phase === 1 && e.hp <= e.maxHp * 0.6) {
        e.phase = 2; e.atk = Math.round(e.atk * 1.12);
        B.flash = 0.5; B.flashColor = '#c88aff'; B.shake = 10;
        log('<b>아르케스</b>: "…아직이다. 봉인이 울부짖는다!" <b>2페이즈!</b>');
      } else if (e.phase === 2 && e.hp <= e.maxHp * 0.25) {
        e.phase = 3; e.atk = Math.round(e.atk * 1.15);
        B.flash = 0.65; B.flashColor = '#ff9ad0'; B.shake = 12;
        log('<b>아르케스</b>: "…이것이 300년의 무게다…!" <b>최후의 국면!</b>');
        log('✦ 흔들리는 기억이 이름을 부르고 있다… <b>기억의 이름을 부를 수 있다!</b>');
      }
      return;
    }
    if (e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2; e.atk = Math.round(e.atk * 1.2);
      B.flash = 0.45; B.flashColor = '#ff9a6a'; B.shake = 9;
      const lines = { treant: '모르간: "…아직… 끝나지… 않았어…!"', chronos: '크로노스: "시간이… 다시… 흐른다…!"', ignis: '이그니스: "불꽃이… 타오른다…!"' };
      log(`<b>${lines[e.d.art.type] || ''}</b> 2페이즈!`);
    }
  }

  function enemyChoose(e) {
    e.actCount++;
    if (e.boss && BOSS_CYCLE[e.d.art.type]) {
      const cyc = BOSS_CYCLE[e.d.art.type][e.phase] || BOSS_CYCLE[e.d.art.type][1];
      const nm = cyc[(e.actCount - 1) % cyc.length];
      return Object.assign({ name: nm }, ES[nm] || { power: 1.2, element: 'phys' });
    }
    const list = e.d.skills || [];
    if (list.length) {
      const nm = list[(e.actCount - 1 + Math.floor(Math.random() * 2)) % list.length];
      return Object.assign({ name: nm }, ES[nm] || { power: 1.1, element: 'phys' });
    }
    return { name: '공격', power: 1.0, element: 'phys' };
  }

  async function enemyTurn(e) {
    if (!e.alive) return;
    const skip = await tickEnemyStatuses(e);
    if (!e.alive || B.result) return;
    checkEnemyPhase(e);
    if (skip) return;
    const sk = enemyChoose(e);
    log(`<b>${e.name}</b> — ${sk.msg || sk.name + '!'}`);
    if (sk.type === 'buff') {
      e.atk = Math.round(e.atk * (1 + (sk.atk || 0.2)));
      if (sk.healPct) {
        const heal = Math.round(e.maxHp * sk.healPct);
        e.hp = Math.min(e.maxHp, e.hp + heal);
        addPopupAt(e.bx, e.by - 30, `+${heal}`, '#8fe87a');
      }
      addPopupAt(e.bx, e.by - 46, '공격력 ▲', '#ff9a4a');
      burstFx(e.bx, e.by, e.d.art.c2 || '#ff8a3a', 10, 1.6);
      Snd.sfx('buff');
      await sleep(520);
      return;
    }
    B.enemyLunge = { e, p: 1 };
    await sleep(230);
    const hits = sk.hits || 1;
    for (let h = 0; h < hits; h++) {
      if (B.result || B.player.hp <= 0) break;
      if (e.st.some((s) => s.k === 'freeze' || s.k === 'stun')) break;
      if (Math.random() * 100 < pEva()) {
        addPopupAt(96, 150, '회피!', '#9fe8ff');
        log('하율은(는) 공격을 피했다!');
        Snd.sfx('cancel');
        await sleep(380);
        continue;
      }
      let dmg = calcEnemyDamage(e, sk);
      // barrier
      const p = B.player;
      if (p.barrier > 0) {
        const ab = Math.min(p.barrier, dmg); p.barrier -= ab; dmg -= ab;
        addPopupAt(96, 136, `보호막 -${ab}`, '#ffe07a');
        if (dmg <= 0) { log('보호막이 공격을 막아냈다!'); await sleep(340); continue; }
      }
      p.hp = Math.max(0, p.hp - dmg);
      p.hitFlash = 1;
      B.shake = 8;
      addPopupAt(96 + (Math.random() * 14 - 7), 150, dmg, '#ff6a6a');
      Snd.sfx('hit');
      if (sk.element && sk.element !== 'phys') { burstFx(96, 175, ELEM_COLOR[sk.element], 8, 1.4); B.flash = 0.16; B.flashColor = ELEM_COLOR[sk.element]; }
      log(`하율은(는) <b>${dmg}</b> 피해를 입었다!`);
      if (sk.debuffDef) { p.buffs.def = { val: -sk.debuffDef, turns: 3 }; log('방어력이 약해졌다!'); }
      syncPlayer();
      await sleep(280);
      if (p.hp <= 0) { B.result = { type: 'lose' }; return; }
      // counter
      const cchance = ((p.buffs.counter && p.buffs.counter.val) || 0) / 100 + ((p.pass && p.pass.counter) || 0);
      if (Math.random() < cchance && e.alive && (!sk.element || sk.element === 'phys')) {
        log('<b>반격!</b> 잔상이 스쳐 지나간다!');
        Snd.sfx('slash'); B.lungeP = 1;
        await sleep(150);
        const r = calcPlayerDamage(e, { power: 0.8, element: 'phys' });
        e.hp = Math.max(0, e.hp - r.dmg);
        e.hitFlash = 1; addPopup(e, r.dmg, r.crit, r.weak, r.resist); slashFx(e, 'phys', r.crit);
        log(`${e.name}에게 <b>${r.dmg}</b> 반격 피해!`);
        await sleep(280);
        if (e.hp <= 0) killEnemy(e);
      }
    }
    if (!B.result && e.alive && sk.stun && Math.random() < sk.stun) {
      B.player.stun = 1;
      addPopupAt(96, 128, '기절!', '#ffe45a');
      log('하율은(는) 몸이 굳어 버렸다!');
      await sleep(360);
    }
    await sleep(120);
  }

  // ---------- 전투 종료 ----------
  async function finishBattle() {
    B.awaiting = null; B.pending = null;
    $('battle-cmds').innerHTML = ''; $('battle-sub').classList.add('hidden'); $('battle-targets').classList.add('hidden');
    const res = B.result;
    const S = R.S, p = B.player;
    const opts = B.opts;
    if (res.type === 'win') {
      S.hp = Math.max(1, p.hp); S.mp = p.mp;
      Snd.stopBgm(); Snd.sfx('victory');
      log('<b>승리!</b>');
      await sleep(700);
      let exp = 0, gold = 0;
      B.enemies.forEach((e) => { exp += e.d.exp || 0; gold += e.d.gold || 0; });
      S.gold += gold;
      log(`경험치 +${exp} · 골드 +${gold} G`);
      Snd.sfx('item');
      await sleep(700);
      if (!B.boss && Math.random() < 0.18) {
        R.addItem('potion_s', 1);
        log('회복약(소)을 1개 얻었다.');
        await sleep(550);
      }
      S.exp += exp;
      syncPlayer();
      R.updateHUD();
      while (S.exp >= R.expNext(S.lv)) {
        S.exp -= R.expNext(S.lv);
        S.lv++;
        R.recalc(true);
        const st = R.stats();
        p.maxHp = st.maxHp; p.maxMp = st.maxMp; p.hp = st.maxHp; p.mp = st.maxMp;
        p.atk = st.atk; p.def = st.def; p.spd = st.spd; p.crit = st.crit; p.eva = st.eva;
        syncPlayer();
        Snd.sfx('levelup');
        B.fx.push({ type: 'heal', x: 96, y: 170, t: 0, life: 600, color: '#ffe07a' });
        log(`<b>레벨 업!</b> Lv.${S.lv} 달성 — HP ${st.maxHp} · MP ${st.maxMp} · 공격 ${st.atk} · 방어 ${st.def}`);
        await sleep(950);
      }
      R.updateHUD();
      const box = $('battle-cmds'); box.innerHTML = '';
      const btn = document.createElement('button');
      btn.dataset.act = 'b-continue'; btn.textContent = '계속 ▶'; btn.className = 'special';
      btn.addEventListener('click', () => { const r = B.pending; B.pending = null; if (r) r(); });
      box.appendChild(btn);
      await new Promise((r) => { B.pending = r; });
    } else if (res.type === 'lose') {
      Snd.stopBgm(); Snd.sfx('defeat');
      log('하율은(는) 쓰러졌다…');
      await sleep(1000);
    } else if (res.type === 'flee') {
      log('무사히 도망쳤다!');
      await sleep(500);
    } else if (res.type === 'trueEnding') {
      S.hp = p.maxHp; S.mp = p.maxMp;
    }
    B.active = false; B.pending = null; B.awaiting = null;
    $('battle-cmds').innerHTML = ''; $('battle-sub').classList.add('hidden'); $('battle-targets').classList.add('hidden');
    R.scene = 'overworld';
    R.setPanel('hint');
    $('frame').dataset.mode = 'play';
    R.updateHUD();
    B.opts = null;
    if (res.type === 'lose') { await R.onDefeat(); return; }
    if (res.type === 'flee') { Snd.bgm(R.MAP_META[S.map].bgm); return; }
    if (res.type === 'trueEnding') {
      if (opts && opts.onWin) await opts.onWin({ trueEnding: true });
      return;
    }
    Snd.bgm(R.MAP_META[S.map].bgm);
    if (opts && opts.onWin) await opts.onWin({ trueEnding: false });
  }

  // ---------- 전투 UI ----------
  function mkBtn(parent, label, act, cls) {
    const b = document.createElement('button');
    b.dataset.act = act; b.textContent = label; if (cls) b.className = cls;
    b.addEventListener('click', () => B.onCmd(act));
    parent.appendChild(b);
    return b;
  }
  function showMain() {
    B.awaiting = 'main';
    $('battle-sub').classList.add('hidden');
    $('battle-sub').innerHTML = '';
    renderTargets();
    const box = $('battle-cmds'); box.innerHTML = '';
    mkBtn(box, '⚔ 공격', 'b-attack');
    mkBtn(box, '✦ 스킬', 'b-skill');
    mkBtn(box, '🎒 아이템', 'b-item');
    mkBtn(box, '🛡 방어', 'b-defend');
    mkBtn(box, '🏃 도주', 'b-flee', 'danger');
    if (canSpecial()) mkBtn(box, '✧ 기억의 이름을 부른다', 'b-special', 'special');
  }
  function showSkillMenu() {
    B.awaiting = 'sub';
    const box = $('battle-sub'); box.innerHTML = '';
    const box2 = $('battle-cmds'); box2.innerHTML = '';
    box.classList.remove('hidden');
    const cls = R.CLASSES[R.S.classId];
    cls.skills.forEach((sid) => {
      const sk = R.SKILLS[sid];
      const b = document.createElement('button');
      b.dataset.act = 'b-sk-' + sid;
      b.innerHTML = `${sk.name} <small>[MP ${sk.mp}]</small><br><small>${sk.desc}</small>`;
      b.disabled = B.player.mp < sk.mp;
      b.addEventListener('click', () => B.onCmd('b-sk-' + sid));
      box.appendChild(b);
    });
    const back = mkBtn(box, '↩ 뒤로', 'b-back');
  }
  function showItemMenu() {
    B.awaiting = 'sub';
    const box = $('battle-sub'); box.innerHTML = '';
    $('battle-cmds').innerHTML = '';
    box.classList.remove('hidden');
    const keys = Object.keys(R.S.items).filter((id) => R.ITEMS[id] && R.ITEMS[id].kind === 'use' && !R.ITEMS[id].recall);
    if (!keys.length) {
      const n = document.createElement('span'); n.className = 'b-tag'; n.textContent = '사용할 수 있는 아이템이 없다.'; box.appendChild(n);
    }
    keys.forEach((id) => {
      const it = R.ITEMS[id];
      const b = document.createElement('button');
      b.dataset.act = 'b-it-' + id;
      b.innerHTML = `${it.name} ×${R.S.items[id]}<br><small>${it.desc}</small>`;
      b.addEventListener('click', () => B.onCmd('b-it-' + id));
      box.appendChild(b);
    });
    mkBtn(box, '↩ 뒤로', 'b-back');
  }
  function renderTargets() {
    const box = $('battle-targets');
    const alive = B.enemies.map((e, i) => ({ e, i })).filter((o) => o.e.alive);
    if (alive.length <= 1) { box.classList.add('hidden'); box.innerHTML = ''; if (alive[0]) B.targetIdx = alive[0].i; return; }
    if (!B.enemies[B.targetIdx] || !B.enemies[B.targetIdx].alive) B.targetIdx = alive[0].i;
    box.classList.remove('hidden'); box.innerHTML = '';
    const lab = document.createElement('span'); lab.className = 'b-tag'; lab.textContent = '대상:'; box.appendChild(lab);
    alive.forEach((o) => {
      const b = document.createElement('button');
      b.dataset.act = 'b-target-' + o.i;
      b.textContent = (B.targetIdx === o.i ? '▶ ' : '') + o.e.name + ` (${o.e.hp}/${o.e.maxHp})`;
      b.addEventListener('click', () => { B.targetIdx = o.i; renderTargets(); Snd.sfx('cursor'); });
      box.appendChild(b);
    });
  }
  B.onCmd = function (act) {
    if (B.awaiting === 'main') {
      const map = { 'b-attack': 'attack', 'b-skill': 'skill', 'b-item': 'item', 'b-defend': 'defend', 'b-flee': 'flee', 'b-special': 'special' };
      if (!map[act]) return;
      if (act === 'b-skill') { Snd.sfx('cursor'); showSkillMenu(); return; }
      if (act === 'b-item') { Snd.sfx('cursor'); showItemMenu(); return; }
      const r = B.pending; B.pending = null; B.awaiting = null;
      $('battle-sub').classList.add('hidden'); $('battle-cmds').innerHTML = '';
      Snd.sfx('cursor');
      r({ cmd: map[act], target: B.targetIdx });
    } else if (B.awaiting === 'sub') {
      if (act === 'b-back') { Snd.sfx('cancel'); showMain(); return; }
      const r = B.pending; if (!r) return;
      if (act.startsWith('b-sk-')) {
        const sid = act.slice(5);
        B.pending = null; B.awaiting = null; $('battle-sub').classList.add('hidden'); $('battle-sub').innerHTML = '';
        Snd.sfx('confirm');
        r({ cmd: 'skill', id: sid, target: B.targetIdx });
      } else if (act.startsWith('b-it-')) {
        const iid = act.slice(5);
        B.pending = null; B.awaiting = null; $('battle-sub').classList.add('hidden'); $('battle-sub').innerHTML = '';
        Snd.sfx('confirm');
        r({ cmd: 'item', id: iid });
      }
    }
  };
  B.clickAt = function (x, y) {
    if (!B.active || !B.awaiting) return;
    // choose enemy under cursor
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i]; if (!e.alive) continue;
      const sz = Sp.ENEMY_SIZE[e.d.art.type];
      const w = sz[0] * e.scale, h = sz[1] * e.scale;
      if (x >= e.bx - w / 2 - 8 && x <= e.bx + w / 2 + 8 && y >= e.by - h / 2 && y <= e.by + h / 2 + 10) {
        B.targetIdx = i; renderTargets(); Snd.sfx('cursor');
        return;
      }
    }
  };

  // ---------- 전투 렌더 ----------
  function drawBattleBg(ctx, t) {
    const k = B.bgKey;
    const pal = {
      forest: ['#0c1a14', '#143024', '#1e4a2c', '#2a5c34', '#1a2a1e', '#3a7a4a', '#7fd86a'],
      ruins:  ['#100e20', '#1c1834', '#2c2648', '#3a3260', '#221c3a', '#8a7ab8', '#c8b0ff'],
      canyon: ['#180a0c', '#2c1010', '#4a1810', '#6a2412', '#2a1210', '#ff7a2a', '#ffd24a'],
      spire:  ['#0c0820', '#1a1038', '#2a1c58', '#3a2878', '#1c1440', '#b06aff', '#f0d8ff'],
      village:['#0e1a14', '#163024', '#204a2c', '#2c5c34', '#1a2a1e', '#3a7a4a', '#7fd86a'],
    }[k] || ['#0c1a14', '#143024', '#1e4a2c', '#2a5c34', '#1a2a1e', '#3a7a4a', '#7fd86a'];
    // sky gradient bands
    for (let i = 0; i < 8; i++) { ctx.fillStyle = pal[Math.min(3, Math.floor(i / 2.4))]; ctx.fillRect(0, i * 14, 480, 14); }
    // horizon glow
    ctx.fillStyle = pal[2]; ctx.fillRect(0, 112, 480, 22);
    ctx.globalAlpha = 0.5; ctx.fillStyle = pal[5];
    ctx.beginPath(); ctx.ellipse(340, 132, 150, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    // silhouettes
    if (k === 'forest' || k === 'village') {
      for (let i = 0; i < 9; i++) {
        const x = i * 58 + (i % 2) * 14 - 10, h = 50 + (i * 37) % 34;
        ctx.fillStyle = pal[1]; ctx.beginPath(); ctx.arc(x, 140 - h, 26 + (i * 13) % 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(x - 5, 140 - h, 10, h + 6);
      }
    } else if (k === 'ruins') {
      for (let i = 0; i < 6; i++) {
        const x = 30 + i * 84;
        ctx.fillStyle = pal[1]; ctx.fillRect(x, 38, 22, 116); ctx.fillRect(x - 5, 32, 32, 8); ctx.fillRect(x - 5, 146, 32, 8);
        ctx.fillStyle = pal[2]; ctx.fillRect(x + 3, 44, 3, 100);
        ctx.fillStyle = pal[5]; ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t / 500 + i); ctx.fillRect(x + 8, 60 + (i % 2) * 24, 8, 12); ctx.globalAlpha = 1;
      }
      // gears
      for (let i = 0; i < 3; i++) {
        const gx = 90 + i * 140, gy = 80 + (i % 2) * 22, r = 16 + i * 4;
        ctx.strokeStyle = pal[4]; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(gx, gy, r, t / 2200 + i, t / 2200 + i + 5.4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx - r, gy); ctx.lineTo(gx + r, gy); ctx.moveTo(gx, gy - r); ctx.lineTo(gx, gy + r); ctx.stroke();
      }
    } else if (k === 'canyon') {
      ctx.fillStyle = pal[1];
      ctx.beginPath(); ctx.moveTo(0, 150); ctx.lineTo(70, 84); ctx.lineTo(130, 128); ctx.lineTo(200, 66); ctx.lineTo(280, 120); ctx.lineTo(360, 78); ctx.lineTo(440, 132); ctx.lineTo(480, 110); ctx.lineTo(480, 150); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal[5]; ctx.globalAlpha = 0.75;
      for (let i = 0; i < 7; i++) ctx.fillRect(20 + i * 66, 146, 26 + (i * 17) % 22, 3);
      ctx.globalAlpha = 1;
    } else if (k === 'spire') {
      for (let i = 0; i < 6; i++) {
        const x = 30 + i * 86, h = 70 + (i * 53) % 60;
        ctx.fillStyle = pal[1];
        ctx.beginPath(); ctx.moveTo(x, 156); ctx.lineTo(x - 16, 156 - h * 0.4); ctx.lineTo(x, 156 - h); ctx.lineTo(x + 16, 156 - h * 0.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = pal[5]; ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t / 400 + i);
        ctx.beginPath(); ctx.moveTo(x, 156); ctx.lineTo(x - 5, 156 - h * 0.45); ctx.lineTo(x, 156 - h * 0.9); ctx.lineTo(x + 5, 156 - h * 0.45); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = pal[6]; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t / 700);
      ctx.beginPath(); ctx.arc(240, 46, 26, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }
    // ground
    ctx.fillStyle = pal[4]; ctx.fillRect(0, 150, 480, 120);
    ctx.fillStyle = pal[3]; ctx.fillRect(0, 150, 480, 6);
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = pal[2]; ctx.fillRect((i * 53) % 480, 162 + (i * 31) % 100, 10, 2);
    }
    // drifting motes
    for (let i = 0; i < 18; i++) {
      const x = ((i * 97 + t / 30) % 500) - 10, y = 60 + ((i * 41) % 180) + Math.sin(t / 700 + i) * 6;
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t / 400 + i);
      ctx.fillStyle = pal[5]; ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  function drawPlatform(ctx, x, y, rx, ry) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.ellipse(x, y - 1, rx * 0.8, ry * 0.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  function drawEnemyBar(ctx, e) {
    const sz = Sp.ENEMY_SIZE[e.d.art.type];
    const w = sz[0] * e.scale, h = sz[1] * e.scale;
    const top = e.by - h / 2 - 16;
    const bw = e.boss ? 124 : 66;
    const bx = Math.round(e.bx - bw / 2), by = Math.round(Math.max(6, top));
    ctx.fillStyle = 'rgba(6,5,12,0.8)'; ctx.fillRect(bx - 2, by - 11, bw + 4, 21);
    ctx.fillStyle = e.boss ? '#ffd76a' : '#d8d2ee';
    ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(e.boss ? '☠ ' + e.name : e.name, e.bx, by - 3);
    ctx.fillStyle = '#1a1428'; ctx.fillRect(bx, by + 1, bw, 6);
    const ratio = clamp(e.hp / e.maxHp, 0, 1);
    ctx.fillStyle = e.phase >= 2 ? '#ff5a7a' : '#e2564e'; ctx.fillRect(bx, by + 1, Math.round(bw * ratio), 6);
    ctx.fillStyle = '#ff9a8a'; ctx.fillRect(bx, by + 1, Math.round(bw * ratio), 2);
    // statuses (tiny dots)
    let sx = bx;
    e.st.forEach((s) => {
      if (s.k === 'poison') { ctx.fillStyle = '#9be86a'; ctx.fillRect(sx, by + 8, 4, 3); sx += 5; }
      else if (s.k === 'burn') { ctx.fillStyle = '#ff9a4a'; ctx.fillRect(sx, by + 8, 4, 3); sx += 5; }
      else if (s.k === 'freeze' || s.k === 'stun') { ctx.fillStyle = '#7fd8ff'; ctx.fillRect(sx, by + 8, 4, 3); sx += 5; }
    });
    ctx.textAlign = 'left';
  }

  B.render = function (t) {
    const ctx = R._ctx || (R._ctx = $('canvas').getContext('2d'));
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    if (B.shake > 0.4) { ctx.translate((Math.random() - 0.5) * B.shake, (Math.random() - 0.5) * B.shake); B.shake *= 0.86; }
    else B.shake = 0;
    drawBattleBg(ctx, t);
    const p = B.player;
    // platforms
    drawPlatform(ctx, 96, 234, 52, 10);
    B.enemies.forEach((e) => {
      if (!e.alive) return;
      const sz = Sp.ENEMY_SIZE[e.d.art.type];
      drawPlatform(ctx, e.bx, e.by + sz[1] * e.scale / 2 + 2, sz[0] * e.scale * 0.48, 9);
    });
    // hero
    B.lungeP *= 0.84; if (B.lungeP < 0.01) B.lungeP = 0;
    const hx = Math.round(72 + B.lungeP * 30);
    const hy = 160;
    const heroFrame = Math.floor(t / 320) % 2;
    const hc = Sp.humanoid(R.heroLook(), 'right', heroFrame);
    // aura
    const look = R.heroLook();
    if (look.aura) {
      ctx.fillStyle = look.aura;
      for (let i = 0; i < 5; i++) {
        const a = t / 500 + i * 1.25;
        ctx.globalAlpha = 0.4 + 0.3 * Math.sin(t / 170 + i);
        ctx.fillRect(Math.round(hx + 24 + Math.cos(a) * 34), Math.round(hy + 36 + Math.sin(a * 1.3) * 40), 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    if (p.hitFlash > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t / 30));
    ctx.drawImage(hc, hx, hy, 48, 72);
    ctx.globalAlpha = 1;
    if (p.hitFlash > 0) {
      ctx.fillStyle = `rgba(255,80,80,${p.hitFlash * 0.55})`; ctx.fillRect(hx, hy, 48, 72);
      p.hitFlash -= 0.09; if (p.hitFlash < 0) p.hitFlash = 0;
    }
    // barrier bubble
    if (p.barrier > 0) {
      ctx.strokeStyle = `rgba(255,224,122,${0.5 + 0.3 * Math.sin(t / 200)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(hx + 24, hy + 40, 32, 40, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // guard shield
    if (p.guard) {
      ctx.fillStyle = 'rgba(140,200,255,0.35)'; ctx.fillRect(hx - 6, hy + 12, 8, 44);
    }
    // enemies
    let lunge = 0, lungeE = null;
    if (B.enemyLunge) { B.enemyLunge.p *= 0.85; lunge = B.enemyLunge.p; lungeE = B.enemyLunge.e; if (B.enemyLunge.p < 0.02) B.enemyLunge = null; }
    B.enemies.forEach((e, i) => {
      if (!e.alive && e.dieT <= 0) return;
      const art = Sp.enemyArt(e.d.art, e.phase >= 2 ? 2 : 1);
      const w = art.width * e.scale, h = art.height * e.scale;
      const bob = Math.round(Math.sin(t / 360 + e.bobSeed) * (e.boss ? 2 : 1.5));
      let dx = Math.round(e.bx - w / 2 - (lungeE === e ? lunge * 30 : 0));
      const dy = Math.round(e.by - h / 2 + bob);
      if (!e.alive) ctx.globalAlpha = Math.max(0, e.dieT);
      if (e.hitFlash > 0) dx += Math.round((Math.random() - 0.5) * 6);
      ctx.drawImage(art, dx, dy, w, h);
      ctx.globalAlpha = 1;
      if (e.hitFlash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${Math.min(0.75, e.hitFlash * 0.75)})`; ctx.fillRect(dx, dy, w, h);
        e.hitFlash -= 0.12; if (e.hitFlash < 0) e.hitFlash = 0;
      }
      if (!e.alive) { e.dieT -= 0.07; }
      // target arrow
      const aliveCount = B.enemies.filter((x) => x.alive).length;
      if (e.alive && aliveCount > 1 && B.awaiting && B.enemies[B.targetIdx] === e) {
        const ax = Math.round(e.bx), ay = Math.round(dy - 8 + Math.sin(t / 180) * 3);
        ctx.fillStyle = '#ffe06a'; ctx.fillRect(ax - 4, ay, 8, 2); ctx.fillRect(ax - 3, ay + 2, 6, 2); ctx.fillRect(ax - 2, ay + 4, 4, 2); ctx.fillRect(ax - 1, ay + 6, 2, 2);
      }
    });
    // enemy bars
    B.enemies.forEach((e) => { if (e.alive) drawEnemyBar(ctx, e); });
    // player hp/mp mini display under hero
    ctx.fillStyle = 'rgba(6,5,12,0.75)'; ctx.fillRect(14, 240, 168, 22);
    ctx.fillStyle = '#d8d2ee'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${R.HERO_NAME} · Lv.${R.S.lv} ${R.CLASSES[R.S.classId].name}`, 18, 249);
    ctx.fillStyle = '#1a1428'; ctx.fillRect(18, 252, 158, 4); ctx.fillRect(18, 257, 158, 3);
    ctx.fillStyle = '#e2564e'; ctx.fillRect(18, 252, Math.round(158 * clamp(p.hp / p.maxHp, 0, 1)), 4);
    ctx.fillStyle = '#4f9cf0'; ctx.fillRect(18, 257, Math.round(158 * clamp(p.mp / p.maxMp, 0, 1)), 3);
    // fx
    for (let i = B.fx.length - 1; i >= 0; i--) {
      const f = B.fx[i]; f.t += 16.7;
      const k = f.t / f.life;
      if (k >= 1) { B.fx.splice(i, 1); continue; }
      if (f.type === 'slash') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.color; ctx.lineWidth = f.crit ? 4 : 2.5;
        const r = 30 + k * 14;
        ctx.beginPath(); ctx.moveTo(f.x - r, f.y - r); ctx.lineTo(f.x + r, f.y + r); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(f.x + r, f.y - r * 0.7); ctx.lineTo(f.x - r, f.y + r * 0.7); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (f.type === 'burst') {
        ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = f.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(f.x, f.y, 8 + k * 44, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = f.color; ctx.globalAlpha = (1 - k) * 0.25;
        ctx.beginPath(); ctx.arc(f.x, f.y, 8 + k * 30, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (f.type === 'heal') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.color; ctx.lineWidth = 2;
        for (let j = 0; j < 3; j++) {
          const yy = f.y + 40 - k * 70 - j * 16;
          ctx.beginPath(); ctx.arc(f.x, yy, 16 + j * 5, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    // particles
    for (let i = B.parts.length - 1; i >= 0; i--) {
      const pt = B.parts[i];
      pt.x += pt.vx; pt.y += pt.vy; pt.vy += pt.grav || 0; pt.life -= 16.7;
      if (pt.life <= 0) { B.parts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color; ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size || 1, pt.size || 1);
    }
    ctx.globalAlpha = 1;
    // popups
    for (let i = B.popups.length - 1; i >= 0; i--) {
      const pp = B.popups[i]; pp.t += 16.7;
      const k = pp.t / pp.life;
      if (k >= 1) { B.popups.splice(i, 1); continue; }
      const yy = Math.round(pp.y + pp.vy * k);
      ctx.globalAlpha = k < 0.7 ? 1 : (1 - (k - 0.7) / 0.3);
      ctx.font = pp.small ? 'bold 9px sans-serif' : (pp.big ? 'bold 16px sans-serif' : 'bold 13px sans-serif');
      ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = '#0a0812';
      ctx.strokeText(pp.text, Math.round(pp.x), yy);
      ctx.fillStyle = pp.color; ctx.fillText(pp.text, Math.round(pp.x), yy);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
    ctx.restore();
    // screen flash
    if (B.flash > 0.01) {
      ctx.globalAlpha = B.flash; ctx.fillStyle = B.flashColor; ctx.fillRect(0, 0, 480, 270); ctx.globalAlpha = 1;
      B.flash *= 0.84;
    }
    // boss special hint
    if (canSpecial() && B.awaiting === 'main') {
      ctx.fillStyle = 'rgba(10,8,22,0.75)'; ctx.fillRect(120, 6, 240, 16);
      ctx.fillStyle = '#ffe66a'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('✦ 기억의 이름을 부를 수 있다 — [기억의 이름을 부른다]', 240, 17);
      ctx.textAlign = 'left';
    }
  };
})();
