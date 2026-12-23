// ============================================================
//  재의 성역 : 픽셀 연대기 — 게임 데이터
// ============================================================
window.RPG = window.RPG || {};

RPG.GAME_TITLE = '재의 성역';
RPG.GAME_SUB = '픽셀 연대기';

// ---------- 속성 ----------
RPG.ELEM = {
  phys:    { name: '물리', color: '#d8d8e0', icon: '⚔' },
  fire:    { name: '불',   color: '#ff8a3a', icon: '🔥' },
  ice:     { name: '빙',   color: '#7fd8ff', icon: '❄' },
  thunder: { name: '번개', color: '#ffe45a', icon: '⚡' },
  holy:    { name: '성',   color: '#fff0a8', icon: '✨' },
  dark:    { name: '암',   color: '#b48cff', icon: '🌑' },
};

// ---------- 스킬 ----------
// type: damage | heal | buff | debuff | special
RPG.SKILLS = {
  // 견습
  heavy_strike: { name: '강타', mp: 2, type: 'damage', element: 'phys', power: 1.35, desc: '기본에 충실한 내려치기 (위력 135%)' },
  first_aid:    { name: '응급처치', mp: 4, type: 'heal', healPct: 0.32, desc: '최대 HP의 32%를 회복' },
  // 검사
  slash:        { name: '일섬', mp: 4, type: 'damage', element: 'phys', power: 1.75, desc: '번뜩이는 베기 (위력 175%)' },
  guard_stance: { name: '방패 태세', mp: 4, type: 'buff', buffs: [{ stat: 'def', val: 0.55, turns: 3 }], desc: '3턴간 방어력 55% 증가' },
  whirl:        { name: '회전 베기', mp: 8, type: 'damage', element: 'phys', power: 1.15, target: 'all', desc: '모든 적에게 위력 115%' },
  // 마법사
  fireball:     { name: '파이어볼', mp: 5, type: 'damage', element: 'fire', power: 1.65, inflict: { burn: 0.3 }, desc: '불덩이 (불 165%, 화상 30%)' },
  ice_needle:   { name: '아이스 니들', mp: 5, type: 'damage', element: 'ice', power: 1.55, inflict: { freeze: 0.2 }, desc: '얼음 창 (빙 155%, 빙결 20%)' },
  thunderbolt:  { name: '썬더 볼트', mp: 7, type: 'damage', element: 'thunder', power: 1.95, desc: '낙뢰 (번개 195%)' },
  mana_spring:  { name: '마나 회복', mp: 0, type: 'mp', mpPct: 0.3, desc: 'MP 30% 회복' },
  // 궁수
  double_shot:  { name: '더블 샷', mp: 4, type: 'damage', element: 'phys', power: 0.95, hits: 2, desc: '2연사 (각 95%)' },
  poison_arrow: { name: '독화살', mp: 5, type: 'damage', element: 'phys', power: 1.3, inflict: { poison: 0.85 }, desc: '독을 입힌 화살 (독 85%)' },
  aim_shot:     { name: '정밀 사격', mp: 5, type: 'damage', element: 'phys', power: 2.0, critBonus: 0.35, desc: '치명률 +35% 저격 (위력 200%)' },
  // 도적
  ambush:       { name: '급습', mp: 4, type: 'damage', element: 'phys', power: 0.95, hits: 2, drain: 0.3, desc: '2연속 급습 + 피해 30% 흡혈' },
  smoke:        { name: '연막', mp: 4, type: 'buff', buffs: [{ stat: 'eva', val: 40, turns: 3 }], desc: '3턴간 회피율 +40%' },
  dagger_throw: { name: '단검 투척', mp: 5, type: 'damage', element: 'phys', power: 1.5, inflict: { poison: 0.45 }, desc: '위력 150% · 독 45%' },
  // 성기사
  holy_strike:  { name: '성스러운 일격', mp: 6, type: 'damage', element: 'holy', power: 1.9, drain: 0.2, desc: '성 190% · 피해의 20% 회복' },
  heal_light:   { name: '치유의 빛', mp: 7, type: 'heal', healPct: 0.45, desc: '최대 HP의 45% 회복' },
  aegis:        { name: '수호의 방패', mp: 7, type: 'buff', buffs: [{ stat: 'def', val: 0.3, turns: 3 }], barrierPct: 0.4, desc: '최대 HP 40% 보호막 + 3턴 방어↑' },
  // 광전사
  rage_cleave:  { name: '광폭 베기', mp: 6, type: 'damage', element: 'phys', power: 1.75, lowHpBonus: 1.0, desc: 'HP가 낮을수록 최대 2배 위력' },
  blood_thirst: { name: '피의 갈증', mp: 6, type: 'damage', element: 'phys', power: 1.5, hits: 2, drain: 0.28, desc: '2연타 + 피해 28% 흡혈' },
  berserk:      { name: '분노', mp: 5, type: 'buff', buffs: [{ stat: 'atk', val: 0.6, turns: 3 }, { stat: 'def', val: -0.3, turns: 3 }], desc: '3턴간 공격력 +60%, 방어력 -30%' },
  // 대현자
  meteor:       { name: '메테오', mp: 14, type: 'damage', element: 'fire', power: 2.4, target: 'all', desc: '모든 적에게 불 240%' },
  frost_storm:  { name: '빙결 폭풍', mp: 12, type: 'damage', element: 'ice', power: 2.1, target: 'all', inflict: { freeze: 0.3 }, desc: '모든 적에게 빙 210% · 빙결 30%' },
  mana_flow:    { name: '원소 수렴', mp: 0, type: 'mp', mpPct: 0.4, desc: 'MP 40% 회복' },
  // 흑마도사
  curse:        { name: '저주', mp: 7, type: 'damage', element: 'dark', power: 0.9, inflicts: [{ stat: 'atk', val: -0.3, turns: 3 }, { stat: 'def', val: -0.25, turns: 3 }], desc: '암 90% + 적 공격/방어 30%·25% 감소' },
  corruption:   { name: '부패의 손길', mp: 8, type: 'damage', element: 'dark', power: 1.5, inflict: { poison: 1.0, burn: 0.5 }, desc: '암 150% · 중독 100% · 화상 50%' },
  soul_drain:   { name: '영혼 흡수', mp: 8, type: 'damage', element: 'dark', power: 1.8, drain: 0.5, desc: '암 180% · 피해의 50% 회복' },
  // 신궁
  pierce_shot:  { name: '관통 저격', mp: 8, type: 'damage', element: 'phys', power: 2.25, pierce: true, critBonus: 1.0, desc: '방어 무시 · 확정 치명타 (위력 225%)' },
  barrage:      { name: '연발 사격', mp: 7, type: 'damage', element: 'phys', power: 0.8, hits: 3, desc: '3연사 (각 80%)' },
  hawk_eye:     { name: '매의 눈', mp: 5, type: 'buff', buffs: [{ stat: 'crit', val: 40, turns: 3 }, { stat: 'spd', val: 0.3, turns: 3 }], desc: '3턴간 치명 +40%, 속도 +30%' },
  // 정령사수
  flame_arrow:  { name: '불꽃 화살', mp: 6, type: 'damage', element: 'fire', power: 1.7, inflict: { burn: 0.35 }, desc: '불 170% · 화상 35%' },
  frost_arrow:  { name: '얼음 화살', mp: 6, type: 'damage', element: 'ice', power: 1.6, inflict: { freeze: 0.4 }, desc: '빙 160% · 빙결 40%' },
  spirit_grace: { name: '정령의 가호', mp: 8, type: 'buff', buffs: [{ stat: 'def', val: 0.3, turns: 3 }], healPct: 0.35, desc: 'HP 35% 회복 + 3턴 방어↑' },
  // 그림자 암살자
  shadow_rush:  { name: '연속 급습', mp: 7, type: 'damage', element: 'phys', power: 0.85, hits: 3, critBonus: 0.25, desc: '3연속 급습 (각 85%, 치명 +25%)' },
  death_mark:   { name: '그림자 일격', mp: 9, type: 'damage', element: 'phys', power: 2.0, critBonus: 1.0, desc: '확정 치명타 일격 (위력 200%)' },
  vanish:       { name: '은신', mp: 5, type: 'buff', buffs: [{ stat: 'eva', val: 60, turns: 2 }, { stat: 'crit', val: 30, turns: 3 }], desc: '2턴 회피 +60% · 3턴 치명 +30%' },
  // 환영 검사
  afterimage:   { name: '잔상 베기', mp: 7, type: 'damage', element: 'phys', power: 0.75, hits: 4, desc: '잔상을 남기며 4연타 (각 75%)' },
  counter_stance: { name: '반격 태세', mp: 6, type: 'buff', buffs: [{ stat: 'eva', val: 30, turns: 3 }, { stat: 'counter', val: 100, turns: 3 }], desc: '3턴간 회피 +30% · 피격 시 반격' },
  mirror_image: { name: '환영 분신', mp: 7, type: 'buff', buffs: [{ stat: 'atk', val: 0.4, turns: 3 }, { stat: 'eva', val: 25, turns: 3 }], desc: '3턴간 공격력 +40%, 회피 +25%' },
};

// ---------- 직업 ----------
// grow: 레벨당 성장, base: Lv1 스탯, passive: 패시브
RPG.CLASSES = {
  apprentice: {
    name: '견습 모험가', tier: 0, title: '여명의 견습', next: ['warrior', 'mage', 'archer', 'rogue'],
    desc: '작은 마을 여명에서 자란 평범한 견습 모험가. 아직 길은 정해지지 않았다.',
    base: { hp: 46, mp: 12, atk: 10, def: 6, spd: 6, crit: 5, eva: 3 },
    grow: { hp: 8, mp: 3, atk: 1.5, def: 1.0, spd: 0.8, crit: 0.4, eva: 0.3 },
    skills: ['heavy_strike', 'first_aid'], passive: {},
    look: { skin: '#f2c9a0', hair: '#5a3a22', hairStyle: 'short', outfit: '#8a623a', outfit2: '#d8b06a', pants: '#4a3b30', boots: '#2e2420', weapon: 'sword', cape: null },
  },
  warrior: {
    name: '검사', tier: 1, title: '강철의 검', next: ['paladin', 'berserker'],
    desc: '단단한 갑옷과 큰 검으로 앞장서는 근접 전투의 정석.',
    base: { hp: 72, mp: 14, atk: 14, def: 11, spd: 6, crit: 7, eva: 3 },
    grow: { hp: 13, mp: 2.6, atk: 2.3, def: 1.9, spd: 0.7, crit: 0.5, eva: 0.3 },
    skills: ['slash', 'guard_stance', 'whirl', 'heavy_strike'],
    passive: { hpMul: 1.15, defFlat: 2 },
    look: { skin: '#f2c9a0', hair: '#3a2c26', hairStyle: 'short', outfit: '#9aa6b8', outfit2: '#e04a4a', pants: '#3a4050', boots: '#2a2e3a', weapon: 'greatsword', cape: '#c23a3a', aura: null },
  },
  mage: {
    name: '마법사', tier: 1, title: '별을 읽는 자', next: ['archsage', 'warlock'],
    desc: '원소의 힘을 빌려 약점을 찌르는 광역 마법의 달인.',
    base: { hp: 50, mp: 34, atk: 15, def: 6, spd: 7, crit: 6, eva: 4 },
    grow: { hp: 8, mp: 6.5, atk: 2.7, def: 1.0, spd: 0.8, crit: 0.5, eva: 0.4 },
    skills: ['fireball', 'ice_needle', 'thunderbolt', 'mana_spring'],
    passive: { mpMul: 1.3, mpRegen: 2 },
    look: { skin: '#f2c9a0', hair: '#cfd8ea', hairStyle: 'hat', outfit: '#3f4fa8', outfit2: '#8fd0ff', pants: '#2a2f5a', boots: '#1c1f3a', weapon: 'orbstaff', cape: '#2a3580', aura: '#6fb8ff' },
  },
  archer: {
    name: '궁수', tier: 1, title: '바람의 사수', next: ['sniper', 'spiritarcher'],
    desc: '빠른 발과 정확한 화살로 치명타를 노리는 원거리 전투의 달인.',
    base: { hp: 58, mp: 18, atk: 15, def: 7, spd: 10, crit: 14, eva: 7 },
    grow: { hp: 10, mp: 3.2, atk: 2.5, def: 1.2, spd: 1.3, crit: 1.1, eva: 0.7 },
    skills: ['double_shot', 'poison_arrow', 'aim_shot'],
    passive: { spdFlat: 2, critFlat: 6 },
    look: { skin: '#f2c9a0', hair: '#7a4a24', hairStyle: 'hood', outfit: '#2f7a4a', outfit2: '#d8c06a', pants: '#3a4a32', boots: '#2a241c', weapon: 'bow', cape: '#1e5a36', aura: null },
  },
  rogue: {
    name: '도적', tier: 1, title: '그림자 발끝', next: ['shadow', 'phantom'],
    desc: '빠른 속도와 회피, 흡혈로 상대를 흔드는 근접 암살자.',
    base: { hp: 56, mp: 18, atk: 14, def: 7, spd: 12, crit: 12, eva: 10 },
    grow: { hp: 9.5, mp: 3.2, atk: 2.4, def: 1.2, spd: 1.6, crit: 1.0, eva: 1.0 },
    skills: ['ambush', 'smoke', 'dagger_throw'],
    passive: { spdFlat: 3, evaFlat: 8, critFlat: 4 },
    look: { skin: '#e8bd94', hair: '#2a2230', hairStyle: 'hood', outfit: '#4a2a66', outfit2: '#38b8a8', pants: '#2a2238', boots: '#1c1824', weapon: 'daggers', cape: '#2f1c44', aura: null },
  },
  paladin: {
    name: '성기사', tier: 2, title: '빛의 방패', desc: '신성한 힘으로 스스로를 지키고 치유하는 수호의 검.',
    base: { hp: 100, mp: 30, atk: 22, def: 20, spd: 7, crit: 8, eva: 3 },
    grow: { hp: 17, mp: 4.2, atk: 3.1, def: 2.9, spd: 0.8, crit: 0.5, eva: 0.3 },
    skills: ['holy_strike', 'heal_light', 'aegis', 'slash'],
    passive: { hpMul: 1.2, defMul: 1.2, dmgTakenMul: 0.9 },
    look: { skin: '#f2c9a0', hair: '#e8d49a', hairStyle: 'short', outfit: '#e8e0c8', outfit2: '#e6b84a', pants: '#b8a878', boots: '#8a7840', weapon: 'holy_sword', offhand: 'shield', cape: '#3a6ad0', aura: '#ffe07a' },
  },
  berserker: {
    name: '광전사', tier: 2, title: '피의 폭풍', desc: '체력이 낮을수록 폭발하는 광폭한 도끼 전사.',
    base: { hp: 108, mp: 18, atk: 28, def: 14, spd: 8, crit: 12, eva: 3 },
    grow: { hp: 18, mp: 2.8, atk: 4.0, def: 2.0, spd: 0.9, crit: 1.0, eva: 0.3 },
    skills: ['rage_cleave', 'blood_thirst', 'berserk', 'whirl'],
    passive: { lowHpAtk: 0.5, hpMul: 1.12 },
    look: { skin: '#e0b088', hair: '#2a1c1c', hairStyle: 'spiky', outfit: '#8a2a2a', outfit2: '#2a2020', pants: '#3a2424', boots: '#221818', weapon: 'axe', cape: '#5a1a1a', aura: '#ff5a3a' },
  },
  archsage: {
    name: '대현자', tier: 2, title: '진리의 별', desc: '모든 원소를 다루는 최고의 마법사.',
    base: { hp: 70, mp: 60, atk: 26, def: 10, spd: 9, crit: 8, eva: 5 },
    grow: { hp: 11, mp: 10, atk: 4.2, def: 1.6, spd: 1.0, crit: 0.6, eva: 0.5 },
    skills: ['meteor', 'frost_storm', 'thunderbolt', 'mana_flow'],
    passive: { mpMul: 1.45, mpRegen: 3, spellPower: 1.15, hpMul: 1.15 },
    look: { skin: '#f2c9a0', hair: '#eef2ff', hairStyle: 'hat', outfit: '#dfe9f7', outfit2: '#5fb6ff', pants: '#8aa4d8', boots: '#4a6aa8', weapon: 'orbstaff', cape: '#7fc8ff', aura: '#8fe8ff' },
  },
  warlock: {
    name: '흑마도사', tier: 2, title: '심연의 속삭임', desc: '저주와 지속 피해, 영혼 흡수로 상대를 갉아먹는 금단의 마법사.',
    base: { hp: 76, mp: 52, atk: 27, def: 11, spd: 9, crit: 9, eva: 5 },
    grow: { hp: 12, mp: 8.5, atk: 4.2, def: 1.7, spd: 1.0, crit: 0.7, eva: 0.5 },
    skills: ['curse', 'corruption', 'soul_drain', 'fireball'],
    passive: { mpRegen: 2, statusBonus: 0.25, spellPower: 1.1 },
    look: { skin: '#d8b8c0', hair: '#1a1426', hairStyle: 'hood', outfit: '#241a36', outfit2: '#9b5cff', pants: '#1a1428', boots: '#120e1c', weapon: 'skullstaff', cape: '#3a1f66', aura: '#a860ff' },
  },
  sniper: {
    name: '신궁', tier: 2, title: '한 발의 섭리', desc: '확정 치명타와 관통 저격으로 한 방에 승부를 보는 궁술의 극한.',
    base: { hp: 80, mp: 30, atk: 28, def: 11, spd: 13, crit: 30, eva: 9 },
    grow: { hp: 13, mp: 4.2, atk: 3.9, def: 1.7, spd: 1.5, crit: 1.6, eva: 0.8 },
    skills: ['pierce_shot', 'barrage', 'hawk_eye', 'aim_shot'],
    passive: { critFlat: 15, critDmg: 0.3, spdFlat: 2 },
    look: { skin: '#f2c9a0', hair: '#d8d0b8', hairStyle: 'hood', outfit: '#cfd8c4', outfit2: '#2f6b4a', pants: '#3a4a3a', boots: '#2a2e24', weapon: 'longbow', cape: '#2f6b4a', aura: '#9fe86a' },
  },
  spiritarcher: {
    name: '정령사수', tier: 2, title: '숲의 계약자', desc: '속성 화살과 정령의 가호로 싸우는 자연의 궁수.',
    base: { hp: 84, mp: 42, atk: 25, def: 12, spd: 12, crit: 14, eva: 9 },
    grow: { hp: 13, mp: 6.4, atk: 3.4, def: 1.8, spd: 1.3, crit: 0.9, eva: 0.8 },
    skills: ['flame_arrow', 'frost_arrow', 'spirit_grace', 'double_shot'],
    passive: { elemBonus: 0.25, mpRegen: 1 },
    look: { skin: '#f2c9a0', hair: '#6fd8c8', hairStyle: 'ponytail', outfit: '#2f8f88', outfit2: '#f0c860', pants: '#2a4a48', boots: '#4a3a22', weapon: 'spirit_bow', cape: '#a8f0e0', aura: '#7fffe0' },
  },
  shadow: {
    name: '그림자 암살자', tier: 2, title: '이름 없는 칼날', desc: '연속 급습과 즉사급 치명타로 순식간에 목숨을 거두는 암살자.',
    base: { hp: 80, mp: 28, atk: 27, def: 11, spd: 17, crit: 24, eva: 16 },
    grow: { hp: 12, mp: 4.0, atk: 3.9, def: 1.6, spd: 2.0, crit: 1.5, eva: 1.4 },
    skills: ['shadow_rush', 'death_mark', 'vanish', 'ambush'],
    passive: { spdFlat: 5, critFlat: 14, evaFlat: 10 },
    look: { skin: '#dcb49a', hair: '#12121e', hairStyle: 'hood', outfit: '#161a2b', outfit2: '#3a4a8a', pants: '#10121e', boots: '#0a0c14', weapon: 'twin_dark', cape: '#1c1f38', aura: '#6a6aff' },
  },
  phantom: {
    name: '환영 검사', tier: 2, title: '거울의 검무', desc: '잔상 다단 베기와 반격으로 상대의 공격마저 베어내는 검사.',
    base: { hp: 90, mp: 30, atk: 26, def: 14, spd: 14, crit: 16, eva: 12 },
    grow: { hp: 14, mp: 4.2, atk: 3.7, def: 2.0, spd: 1.6, crit: 1.1, eva: 1.1 },
    skills: ['afterimage', 'counter_stance', 'mirror_image', 'slash'],
    passive: { counter: 0.25, evaFlat: 6, critFlat: 5 },
    look: { skin: '#f2c9a0', hair: '#f0e8e8', hairStyle: 'ponytail', outfit: '#b8324a', outfit2: '#f0e8e8', pants: '#3a2030', boots: '#2a1a24', weapon: 'phantom_blade', cape: '#f0d8e0', aura: '#ff9ad8' },
  },
};

// 전직 조건
RPG.EVOLVE_REQ = [
  { tier: 1, lv: 3, relics: 1, label: 'Lv.3 이상 + 기억의 조각 I' },
  { tier: 2, lv: 7, relics: 2, label: 'Lv.7 이상 + 기억의 조각 II' },
];

// ---------- 아이템 ----------
RPG.ITEMS = {
  potion_s:  { name: '회복약(소)', kind: 'use', heal: 60, price: 20, desc: 'HP를 60 회복한다.' },
  potion_m:  { name: '회복약(중)', kind: 'use', heal: 170, price: 55, desc: 'HP를 170 회복한다.' },
  potion_l:  { name: '회복약(대)', kind: 'use', heal: 380, price: 120, desc: 'HP를 380 회복한다.' },
  ether_s:   { name: '마나수(소)', kind: 'use', mp: 30, price: 30, desc: 'MP를 30 회복한다.' },
  ether_m:   { name: '마나수(중)', kind: 'use', mp: 70, price: 75, desc: 'MP를 70 회복한다.' },
  antidote:  { name: '해독초', kind: 'use', cure: true, price: 15, desc: '중독·화상·빙결을 치유한다.' },
  recall:    { name: '귀환의 깃털', kind: 'use', recall: true, price: 40, desc: '여명의 마을로 돌아간다.' },
  elixir:    { name: '만능 영약', kind: 'use', full: true, price: 220, desc: 'HP와 MP를 완전히 회복한다.' },
  doll:      { name: '낡은 인형', kind: 'quest', desc: '피오가 잃어버린 인형. 어딘가 따뜻한 기억이 남아 있다.' },
};

// 장비: slot weapon/armor/acc
RPG.EQUIP = {
  // 무기
  old_dagger:   { name: '낡은 단검', slot: 'weapon', atk: 3, price: 0, desc: '견습 모험가가 받은 첫 단검.' },
  iron_sword:   { name: '강철 검', slot: 'weapon', atk: 5, price: 120, desc: '대장장이 브란이 벼려낸 튼튼한 검.' },
  forest_bow:   { name: '숲의 단궁', slot: 'weapon', atk: 4, crit: 5, spd: 2, price: 140, desc: '가볍고 시위가 탄탄한 단궁.' },
  oak_staff:    { name: '참나무 지팡이', slot: 'weapon', atk: 4, mp: 15, price: 130, desc: '마력이 담긴 참나무 지팡이.' },
  twin_dagger:  { name: '쌍단검', slot: 'weapon', atk: 3, crit: 8, spd: 3, price: 150, desc: '한 손에 하나씩 드는 날렵한 단검.' },
  rune_blade:   { name: '룬 블레이드', slot: 'weapon', atk: 9, crit: 5, price: 320, desc: '룬 문양이 빛나는 검.' },
  sage_staff:   { name: '현자의 지팡이', slot: 'weapon', atk: 8, mp: 30, price: 340, desc: '별의 힘을 머금은 지팡이.' },
  storm_bow:    { name: '폭풍의 장궁', slot: 'weapon', atk: 8, crit: 8, spd: 2, price: 330, desc: '바람 소리를 내는 장궁.' },
  shade_dagger: { name: '그림자 단검', slot: 'weapon', atk: 7, crit: 10, spd: 4, price: 330, desc: '소리도 없이 빛을 삼키는 단검.' },
  holy_avenger: { name: '성스러운 심판', slot: 'weapon', atk: 14, def: 3, price: 620, desc: '빛이 감도는 성기사의 검.' },
  dragon_cleaver:{name: '용맥 도끼', slot: 'weapon', atk: 16, crit: 5, price: 640, desc: '용의 뼈로 벼린 거대한 도끼.' },
  star_rod:     { name: '성계의 홀', slot: 'weapon', atk: 15, mp: 45, price: 650, desc: '별자리를 휘젓는 대현자의 홀.' },
  abyss_grimoire:{name: '심연의 마도서', slot: 'weapon', atk: 15, mp: 35, crit: 5, price: 640, desc: '속삭이는 금서. 읽으면 마력이 솟는다.' },
  sky_rail:     { name: '하늘꿰뚫는 활', slot: 'weapon', atk: 15, crit: 12, spd: 2, price: 640, desc: '구름 위까지 닿는 명궁.' },
  spirit_bow:   { name: '정령의 활', slot: 'weapon', atk: 14, mp: 25, spd: 3, price: 630, desc: '정령들이 함께 당겨 주는 활.' },
  eclipse_blade:{ name: '월식 단검', slot: 'weapon', atk: 14, crit: 14, spd: 4, price: 650, desc: '달이 가려질 때만 날이 보인다.' },
  mirage_sword: { name: '환영검', slot: 'weapon', atk: 15, crit: 8, spd: 2, price: 640, desc: '여러 개의 잔상이 함께 휘둘러진다.' },
  // 방어구
  cloth_robe:   { name: '천 옷', slot: 'armor', def: 1, hp: 5, price: 0, desc: '여행용 평범한 옷.' },
  leather_armor:{ name: '가죽 갑옷', slot: 'armor', def: 4, hp: 15, price: 90, desc: '가볍고 튼튼한 가죽 갑옷.' },
  mage_robe:    { name: '마법사 로브', slot: 'armor', def: 3, hp: 8, mp: 20, price: 110, desc: '마력을 보존해 주는 로브.' },
  scale_mail:   { name: '비늘 갑옷', slot: 'armor', def: 6, hp: 25, price: 150, desc: '촘촘한 비늘을 엮은 갑옷.' },
  iron_plate:   { name: '강철 판금', slot: 'armor', def: 9, hp: 40, price: 330, desc: '두꺼운 강철 판금 갑옷.' },
  shadow_cloak: { name: '그림자 망토', slot: 'armor', def: 5, hp: 15, spd: 3, price: 300, desc: '그림자에 몸을 숨기는 망토.' },
  holy_aegis:   { name: '성기사의 성갑', slot: 'armor', def: 14, hp: 60, mp: 15, price: 600, desc: '신성한 빛으로 벼려낸 성갑.' },
  dragon_plate: { name: '용린 갑주', slot: 'armor', def: 13, hp: 75, price: 620, desc: '용의 비늘로 만든 갑주.' },
  sage_vestment:{ name: '현자의 예복', slot: 'armor', def: 10, hp: 30, mp: 50, price: 600, desc: '별빛 실로 짠 예복.' },
  dark_robe:    { name: '심연의 로브', slot: 'armor', def: 10, hp: 35, mp: 45, price: 600, desc: '그림자가 스며든 로브.' },
  wind_cloak:   { name: '바람의 망토', slot: 'armor', def: 10, hp: 35, spd: 4, price: 590, desc: '바람처럼 가벼운 망토.' },
  spirit_mail:  { name: '정령의 가죽', slot: 'armor', def: 11, hp: 45, mp: 25, price: 590, desc: '정령이 감싸 주는 가죽 갑옷.' },
  night_garb:   { name: '밤의 복식', slot: 'armor', def: 9, hp: 30, spd: 5, price: 600, desc: '밤에 녹아드는 암살자의 복식.' },
  mirage_robe:  { name: '환영의 도복', slot: 'armor', def: 11, hp: 30, crit: 5, spd: 2, price: 600, desc: '잔상이 겹쳐 보이는 도복.' },
  // 장신구
  power_ring:   { name: '힘의 반지', slot: 'acc', atk: 3, price: 120, desc: '공격력 +3.' },
  life_amulet:  { name: '생명의 목걸이', slot: 'acc', hp: 40, price: 130, desc: '최대 HP +40.' },
  mana_ring:    { name: '마력의 반지', slot: 'acc', mp: 25, price: 130, desc: '최대 MP +25.' },
  swift_boots:  { name: '신속의 장화', slot: 'acc', spd: 4, crit: 3, price: 160, desc: '속도 +4, 치명 +3%.' },
  guard_ring:   { name: '수호의 반지', slot: 'acc', def: 4, hp: 20, price: 180, desc: '방어력 +4, HP +20.' },
  sage_pendant: { name: '현자의 펜던트', slot: 'acc', mp: 35, atk: 4, price: 360, desc: 'MP +35, 공격력 +4.' },
  crit_fang:    { name: '치명의 송곳니', slot: 'acc', crit: 15, price: 420, desc: '치명타율 +15%.' },
  guardian_charm:{name: '수호자의 부적', slot: 'acc', def: 8, hp: 60, price: 450, desc: '방어력 +8, HP +60.' },
  hero_medal:   { name: '영웅의 훈장', slot: 'acc', atk: 8, hp: 50, def: 4, price: 480, desc: '공격력 +8, HP +50, 방어 +4.' },
};

RPG.SHOP_ITEMS = {
  base: ['potion_s', 'potion_m', 'ether_s', 'antidote', 'recall'],
  ch3:  ['potion_l', 'ether_m', 'elixir'],
};

RPG.SHOP_GEAR = {
  base: ['iron_sword', 'forest_bow', 'oak_staff', 'twin_dagger', 'leather_armor', 'mage_robe', 'scale_mail', 'power_ring', 'life_amulet', 'mana_ring', 'swift_boots'],
  t2:   ['rune_blade', 'sage_staff', 'storm_bow', 'shade_dagger', 'iron_plate', 'shadow_cloak', 'guard_ring', 'crit_fang'],
  t3:   ['holy_avenger', 'dragon_cleaver', 'star_rod', 'abyss_grimoire', 'sky_rail', 'spirit_bow', 'eclipse_blade', 'mirage_sword',
         'holy_aegis', 'dragon_plate', 'sage_vestment', 'dark_robe', 'wind_cloak', 'spirit_mail', 'night_garb', 'mirage_robe',
         'sage_pendant', 'guardian_charm', 'hero_medal'],
};

// ---------- 적 ----------
// weak/resist: 속성 배열. art: 스프라이트 사양
RPG.ENEMIES = {
  leaf_slime:  { name: '수풀 슬라임', hp: 26, atk: 7, def: 2, spd: 4, exp: 16, gold: 9, weak: ['fire'], resist: [], art: { type: 'slime', c1: '#6fbf5a', c2: '#3d8a3a', eye: '#16260f' }, skills: ['물기'] },
  boar:        { name: '가시 멧돼지', hp: 36, atk: 9, def: 4, spd: 6, exp: 20, gold: 11, weak: ['ice'], resist: [], art: { type: 'boar', c1: '#8a5a3a', c2: '#5a3824', c3: '#e8d8b0' }, skills: ['돌진'] },
  crow:        { name: '속삭임 까마귀', hp: 22, atk: 8, def: 1, spd: 12, exp: 17, gold: 10, weak: ['thunder'], resist: [], art: { type: 'crow', c1: '#2a2a3a', c2: '#5a5a7a', c3: '#e8c84a' }, skills: ['부리 공격'] },
  // 숲 보스
  treant:      { name: '타락한 정령왕 모르간', hp: 145, atk: 14, def: 8, spd: 6, exp: 95, gold: 130, weak: ['fire'], resist: ['ice'], boss: true, art: { type: 'treant', c1: '#3d6b3a', c2: '#5a3a26', c3: '#c85aff' }, skills: ['가시 채찍', '뿌리 속박', '대지의 포효'] },
  // 유적
  clock_soldier: { name: '태엽 병사', hp: 58, atk: 16, def: 11, spd: 7, exp: 34, gold: 19, weak: ['thunder'], resist: ['ice'], art: { type: 'soldier', c1: '#8a8a9a', c2: '#b08a3a', c3: '#5ad8ff' }, skills: ['톱니 창'] },
  clock_ghost: { name: '유령 시계', hp: 46, atk: 18, def: 4, spd: 14, exp: 38, gold: 21, weak: ['holy'], resist: ['phys'], art: { type: 'ghost', c1: '#a8d8e8', c2: '#e8d070', c3: '#2a4a5a' }, skills: ['초침 베기'] },
  gear_golem:  { name: '톱니 골렘', hp: 92, atk: 20, def: 17, spd: 3, exp: 50, gold: 32, weak: ['thunder'], resist: ['fire'], art: { type: 'golem', c1: '#6a6a7a', c2: '#b08a3a', c3: '#5ad8ff' }, skills: ['강철 주먹'] },
  chronos:     { name: '시계 수호자 크로노스', hp: 400, atk: 26, def: 12, spd: 11, exp: 190, gold: 230, weak: ['thunder'], resist: ['ice'], boss: true, art: { type: 'clock', c1: '#8a8aa8', c2: '#e8c04a', c3: '#6ae0ff' }, skills: ['시곗바늘 베기', '톱니 폭풍', '시간 정지'] },
  // 협곡
  ember_imp:   { name: '잿불 임프', hp: 86, atk: 26, def: 10, spd: 16, exp: 58, gold: 32, weak: ['ice'], resist: ['fire'], art: { type: 'imp', c1: '#c84a2a', c2: '#ffb04a', c3: '#3a1a12' }, skills: ['불꽃 손톱'] },
  lava_slime:  { name: '용암 슬라임', hp: 124, atk: 28, def: 18, spd: 4, exp: 66, gold: 36, weak: ['ice'], resist: ['fire'], art: { type: 'slime', c1: '#e86a2a', c2: '#8a2a12', eye: '#ffe24a' }, skills: ['용암 분사'] },
  ash_wraith:  { name: '재의 망령', hp: 102, atk: 33, def: 12, spd: 12, exp: 74, gold: 42, weak: ['holy'], resist: ['dark'], art: { type: 'wraith', c1: '#5a5058', c2: '#ff8a3a', c3: '#2a2428' }, skills: ['재의 낫'] },
  ignis:       { name: '잿빛 파수꾼 이그니스', hp: 600, atk: 36, def: 20, spd: 12, exp: 280, gold: 340, weak: ['ice'], resist: ['fire'], boss: true, art: { type: 'lava', c1: '#8a3a22', c2: '#ff8a2a', c3: '#ffe04a' }, skills: ['화염 강타', '용암 폭발', '불의 심장'] },
  // 첨탑
  rift_shard:  { name: '균열의 파편', hp: 140, atk: 43, def: 20, spd: 18, exp: 105, gold: 48, weak: ['holy'], resist: ['dark'], art: { type: 'fragment', c1: '#7a4ad8', c2: '#c8a8ff', c3: '#2a1a4a' }, skills: ['균열 베기'] },
  twilight_priest: { name: '황혼의 사제', hp: 165, atk: 48, def: 17, spd: 14, exp: 125, gold: 58, weak: ['thunder'], resist: ['dark'], art: { type: 'cultist', c1: '#3a2a5a', c2: '#c8a84a', c3: '#b06aff' }, skills: ['황혼의 기도'] },
  lost_memory: { name: '타락한 기억', hp: 205, atk: 53, def: 25, spd: 12, exp: 155, gold: 72, weak: ['holy'], resist: ['dark'], art: { type: 'wraith', c1: '#4a3a8a', c2: '#d8b0ff', c3: '#1a1230' }, skills: ['망각의 손'] },
  arkes:       { name: '균열의 옛 수호자 아르케스', hp: 1300, atk: 48, def: 26, spd: 17, exp: 600, gold: 0, weak: ['holy'], resist: ['dark'], boss: true, final: true, art: { type: 'final', c1: '#3a2a6a', c2: '#d8b04a', c3: '#b86aff' }, skills: ['균열의 검', '황혼의 파동', '기억의 무게', '종말의 종소리'] },
};

// 맵별 조우
RPG.ENCOUNTERS = {
  forest: { rate: 0.14, list: ['leaf_slime', 'leaf_slime', 'boar', 'crow', 'leaf_slime', 'crow'], bgm: 'field' },
  ruins:  { rate: 0.14, list: ['clock_soldier', 'clock_soldier', 'clock_ghost', 'gear_golem', 'clock_ghost'], bgm: 'ruins' },
  canyon: { rate: 0.15, list: ['ember_imp', 'ember_imp', 'lava_slime', 'ash_wraith', 'ash_wraith'], bgm: 'canyon' },
  spire:  { rate: 0.16, list: ['rift_shard', 'twilight_priest', 'lost_memory', 'rift_shard', 'twilight_priest'], bgm: 'spire' },
};

// ---------- 맵 메타 ----------
RPG.MAP_META = {
  village: { name: '여명의 마을', bgm: 'village', ambient: 'pollen' },
  forest:  { name: '속삭이는 숲', bgm: 'field', ambient: 'leaves' },
  ruins:   { name: '무너진 시계탑 유적', bgm: 'ruins', ambient: 'dust' },
  canyon:  { name: '잿빛 협곡', bgm: 'canyon', ambient: 'embers' },
  spire:   { name: '균열의 첨탑', bgm: 'spire', ambient: 'rift' },
};

// ---------- 건물(마을) ----------
RPG.BUILDINGS = [
  { id: 'temple', map: 'village', x: 4, y: 3, w: 8, h: 4, style: 'temple', name: '여명의 신전' },
  { id: 'elder', map: 'village', x: 21, y: 3, w: 6, h: 4, style: 'house', roof: '#7a3a3a', name: '촌장의 집' },
  { id: 'smith', map: 'village', x: 20, y: 9, w: 6, h: 3, style: 'smith', roof: '#3a4a5a', name: '브란의 대장간' },
];

// ---------- NPC (외형/위치) ----------
RPG.NPCS = [
  { id: 'elder', name: '촌장 말든', map: 'village', x: 23, y: 7, dir: 'down', look: { skin: '#e8c09a', hair: '#cfcfd4', hairStyle: 'bald', beard: '#e0e0e4', outfit: '#5a6a44', outfit2: '#c8b070', pants: '#4a4034', boots: '#2a241c', weapon: 'staff' } },
  { id: 'priest', name: '신관 아렌', map: 'village', x: 8, y: 7, dir: 'down', look: { skin: '#f2c9a0', hair: '#e8d08a', hairStyle: 'long', outfit: '#eee8d8', outfit2: '#e6b84a', pants: '#d8cfb8', boots: '#8a7840', weapon: 'holy_staff', aura: '#fff0b0' } },
  { id: 'smith', name: '대장장이 브란', map: 'village', x: 22, y: 12, dir: 'down', look: { skin: '#d89a6a', hair: '#5a2a1a', hairStyle: 'bandana', beard: '#5a2a1a', outfit: '#6a4a2a', outfit2: '#c8a060', pants: '#3a2e24', boots: '#241c16', weapon: 'hammer' } },
  { id: 'merchant', name: '잡화상 밀라', map: 'village', x: 12, y: 12, dir: 'down', look: { skin: '#f2c9a0', hair: '#8a3a5a', hairStyle: 'bun', outfit: '#7a4a8a', outfit2: '#f0c860', pants: '#3a2a4a', boots: '#2a1c30', weapon: 'none' } },
  { id: 'pio', name: '아이 피오', map: 'village', x: 7, y: 11, dir: 'down', look: { skin: '#f2c9a0', hair: '#c87a3a', hairStyle: 'spiky', outfit: '#d8b84a', outfit2: '#4a8a5a', pants: '#4a5a3a', boots: '#3a2a1c', weapon: 'none' } },
  { id: 'lina', name: '정찰병 리나', map: 'forest', x: 22, y: 26, dir: 'down', look: { skin: '#e8b88a', hair: '#b84a3a', hairStyle: 'ponytail', outfit: '#2f7a4a', outfit2: '#d8c06a', pants: '#3a4a32', boots: '#2a241c', weapon: 'bow' } },
  { id: 'kyle', name: '기억 잃은 기사 카일', map: 'ruins', x: 17, y: 23, dir: 'down', look: { skin: '#c8b8a8', hair: '#8a8a94', hairStyle: 'long', outfit: '#7a6a5a', outfit2: '#9a8a6a', pants: '#4a4038', boots: '#2e2822', weapon: 'sword' } },
];

// ---------- 오브젝트(샘/상자/보스) ----------
RPG.OBJECTS = [
  // 기억의 샘 (회복+저장)
  { id: 'spring_village', type: 'spring', map: 'village', x: 13, y: 15, name: '회복샘' },
  { id: 'spring_forest',  type: 'spring', map: 'forest',  x: 13, y: 26, name: '기억의 샘' },
  { id: 'spring_ruins',   type: 'spring', map: 'ruins',   x: 15, y: 24, name: '기억의 샘' },
  { id: 'spring_canyon',  type: 'spring', map: 'canyon',  x: 5,  y: 16, name: '기억의 샘' },
  { id: 'spring_spire',   type: 'spring', map: 'spire',   x: 13, y: 22, name: '기억의 샘' },
  // 보물상자
  { id: 'chest_forest_1', type: 'chest', map: 'forest', x: 4,  y: 26, loot: { gold: 60, item: 'potion_m', n: 2 } },
  { id: 'chest_forest_2', type: 'chest', map: 'forest', x: 36, y: 2,  loot: { gold: 150 } },
  { id: 'chest_forest_doll', type: 'chest', map: 'forest', x: 11, y: 24, loot: { item: 'doll', n: 1 } },
  { id: 'chest_ruins_1',  type: 'chest', map: 'ruins',  x: 5,  y: 5,  loot: { equip: 'guard_ring' } },
  { id: 'chest_ruins_2',  type: 'chest', map: 'ruins',  x: 34, y: 6,  loot: { item: 'ether_m', n: 2 } },
  { id: 'chest_ruins_3',  type: 'chest', map: 'ruins',  x: 8,  y: 16, loot: { gold: 240 } },
  { id: 'chest_canyon_1', type: 'chest', map: 'canyon', x: 10, y: 4,  loot: { gold: 320 } },
  { id: 'chest_canyon_2', type: 'chest', map: 'canyon', x: 36, y: 24, loot: { item: 'elixir', n: 1 } },
  { id: 'chest_canyon_3', type: 'chest', map: 'canyon', x: 34, y: 12, loot: { item: 'potion_l', n: 2 } },
  { id: 'chest_spire_1',  type: 'chest', map: 'spire',  x: 5,  y: 20, loot: { item: 'elixir', n: 2 } },
  { id: 'chest_spire_2',  type: 'chest', map: 'spire',  x: 26, y: 3,  loot: { gold: 600 } },
  // 보스 (필드에 서 있는 개체)
  { id: 'boss_forest', type: 'boss', map: 'forest', x: 20, y: 4, enemy: 'treant', phaseVar: 1 },
  { id: 'boss_ruins',  type: 'boss', map: 'ruins',  x: 19, y: 6, enemy: 'chronos', phaseVar: 1 },
  { id: 'boss_canyon', type: 'boss', map: 'canyon', x: 21, y: 4, enemy: 'ignis', phaseVar: 1 },
  { id: 'boss_spire',  type: 'boss', map: 'spire',  x: 15, y: 6, enemy: 'arkes', phaseVar: 1 },
];

// ---------- 맵 출구 ----------
// 각 출구는 타일 위를 밟으면 발동
RPG.EXITS = [
  { map: 'village', x: 15, y: 0, to: 'forest', tx: 20, ty: 27, dir: 'up' },
  { map: 'village', x: 16, y: 0, to: 'forest', tx: 21, ty: 27, dir: 'up' },
  { map: 'forest',  x: 20, y: 28, to: 'village', tx: 15, ty: 2, dir: 'down' },
  { map: 'forest',  x: 21, y: 28, to: 'village', tx: 16, ty: 2, dir: 'down' },
  { map: 'forest',  x: 20, y: 0, to: 'ruins', tx: 19, ty: 25, dir: 'up', lock: 'boss_forest', lockMsg: '뒤틀린 나뭇가지들이 길을 가로막고 있다. 숲의 정령왕을 쓰러뜨려야 한다.' },
  { map: 'forest',  x: 21, y: 0, to: 'ruins', tx: 20, ty: 25, dir: 'up', lock: 'boss_forest', lockMsg: '뒤틀린 나뭇가지들이 길을 가로막고 있다. 숲의 정령왕을 쓰러뜨려야 한다.' },
  { map: 'ruins',   x: 19, y: 27, to: 'forest', tx: 20, ty: 27, dir: 'down' },
  { map: 'ruins',   x: 20, y: 27, to: 'forest', tx: 20, ty: 27, dir: 'down' },
  { map: 'ruins',   x: 39, y: 15, to: 'canyon', tx: 2, ty: 14, dir: 'right' },
  { map: 'ruins',   x: 39, y: 16, to: 'canyon', tx: 2, ty: 15, dir: 'right' },
  { map: 'canyon',  x: 0,  y: 14, to: 'ruins', tx: 37, ty: 15, dir: 'left' },
  { map: 'canyon',  x: 0,  y: 15, to: 'ruins', tx: 37, ty: 15, dir: 'left' },
  { map: 'canyon',  x: 20, y: 0,  to: 'spire', tx: 15, ty: 23, dir: 'up', lock: 'boss_canyon', lockMsg: '뜨거운 재의 장막이 길을 막고 있다. 잿빛 파수꾼을 쓰러뜨려야 한다.' },
  { map: 'canyon',  x: 21, y: 0,  to: 'spire', tx: 16, ty: 23, dir: 'up', lock: 'boss_canyon', lockMsg: '뜨거운 재의 장막이 길을 막고 있다. 잿빛 파수꾼을 쓰러뜨려야 한다.' },
  { map: 'spire',   x: 15, y: 25, to: 'canyon', tx: 20, ty: 2, dir: 'down' },
  { map: 'spire',   x: 16, y: 25, to: 'canyon', tx: 21, ty: 2, dir: 'down' },
];

// ---------- 퀘스트 문구 ----------
RPG.QUEST_TEXT = {
  0:  '촌장 말든을 만나 마을의 이상한 일을 들어 보자',
  1:  '여명의 마을 북쪽, 속삭이는 숲으로 향하자',
  2:  '숲 남쪽 입구의 정찰병 리나를 만나자',
  3:  '숲 깊은 곳, 타락한 정령왕 모르간을 쓰러뜨리자',
  4:  '기억의 조각 I을 얻었다! 신관 아렌을 찾아가 1차 전직하자 (Lv.3 이상)',
  5:  '무너진 시계탑 유적으로 향하자 (속삭이는 숲 북쪽)',
  6:  '유적 남쪽의 기억 잃은 기사 카일을 만나자',
  7:  '시계탑 깊은 곳, 시계 수호자 크로노스를 쓰러뜨리자',
  8:  '기억의 조각 II을 얻었다! 신관 아렌에게서 2차 전직하자 (Lv.7 이상)',
  9:  '잿빛 협곡으로 향하자 (무너진 시계탑 유적 동쪽)',
  10: '잿빛 협곡 북쪽, 잿빛 파수꾼 이그니스를 쓰러뜨리자',
  11: '재의 성물을 얻었다! 균열의 첨탑으로 향하자 (잿빛 협곡 북쪽)',
  12: '균열의 첨탑에 들어섰다. 옛 수호자를 만나자',
  13: '최종 보스, 균열의 옛 수호자 아르케스와 마주하자',
  14: '자유 탐험 — 남은 보물과 기억의 흔적을 찾아 떠나자',
};

RPG.DOLL_QUEST_TEXT = {
  0: '',
  1: '숲 어딘가에 떨어진 피오의 인형을 찾아 주자',
  2: '찾은 인형을 피오에게 돌려주자',
  3: '',
};
