// ============================================================
//  모험왕국 (ADVENTURE KINGDOM) — 게임 데이터
//  직업·스킬·아이템·몬스터·NPC·퀘스트
// ============================================================
window.AK = window.AK || {};

AK.TITLE = '모험왕국';
AK.TITLE_EN = 'ADVENTURE KINGDOM';
AK.VER = 'v1.1.0 (도트 리뉴얼 · 싱글플레이 정적 배포판)';
AK.SAVE_KEY = 'adventure_kingdom_save_v1';
AK.PROFILE_KEY = 'adventure_kingdom_profiles_v1';

// ---------- 등급 ----------
AK.GRADES = {
  normal: { name: '일반', color: '#9aa4a8', glow: '#c8d0d4' },
  fine:   { name: '고급', color: '#3f9d4f', glow: '#8fe0a0' },
  rare:   { name: '희귀', color: '#2f7fe0', glow: '#8fc8ff' },
  hero:   { name: '영웅', color: '#b44fd8', glow: '#e8a8ff' },
  relic:  { name: '유물', color: '#e89a20', glow: '#ffe07a' },
};
AK.GRADE_ORDER = ['normal', 'fine', 'rare', 'hero', 'relic'];

// ---------- 직업 (1차 구현: 검사 / 5직업·10전직 로드맵은 문서와 데이터에 설계) ----------
AK.CLASSES = {
  swordsman: {
    id: 'swordsman', name: '검사', en: 'Swordsman', playable: true, tier: 0,
    desc: '검 하나에 모든 걸 거는 왕국 최고의 올라운더. 단단한 몸과 호쾌한 베기로 전장을 누빈다.',
    base: { STR: 6, DEX: 4, INT: 2, VIT: 6 },
    grow: { hp: 18, mp: 8 },
    future: ['검무사', '수호기사'],
  },
  // 아래 4직업은 '모험왕국 로드맵' 데이터 (이번 정적 배포판에서는 선택 UI에 「추후 업데이트」로 표시)
  mage:     { id: 'mage', name: '마법사', en: 'Mage', playable: false, tier: 0, desc: '원소의 힘으로 멀리서 적을 제압하는 지혜로운 마법사.', future: ['원소술사', '성휘술사'] },
  archer:   { id: 'archer', name: '궁수', en: 'Archer', playable: false, tier: 0, desc: '바람을 읽고 정확한 화살로 약점을 노리는 명사수.', future: ['명사수', '자연감시자'] },
  rogue:    { id: 'rogue', name: '도적', en: 'Rogue', playable: false, tier: 0, desc: '빠른 발놀림과 그림자 속 기습이 특기인 민첩한 도적.', future: ['그림자', '연무가'] },
  engineer: { id: 'engineer', name: '기계사', en: 'Engineer', playable: false, tier: 0, desc: '톱니와 화약, 발명품으로 싸우는 모험왕국의 기술자.', future: ['화포사', '격투가'] },
};
AK.ADVANCEMENT_ROADMAP = [
  { tier: 1, lv: 10, label: '1차 전직' }, { tier: 2, lv: 30, label: '2차 전직' },
  { tier: 3, lv: 60, label: '3차 전직' }, { tier: 4, lv: 100, label: '4차 전직' },
];
AK.MAX_LEVEL = 20;

// ---------- 스킬 (검사) ----------
AK.SKILLS = {
  basic: { id: 'basic', key: 'X', name: '기본 검격', mp: 0, cd: 0, power: 1.0, hits: 1, desc: '빠른 기본 베기. 공격 애니메이션에 맞춰 눈앞을 벤다.' },
  q:     { id: 'q', key: 'Q', name: '연속 베기', mp: 8, cd: 3500, power: 0.82, hits: 3, desc: '전방을 3번 연속으로 베어낸다. (각 82%)' },
  e:     { id: 'e', key: 'E', name: '회전 베기', mp: 12, cd: 6000, power: 1.5, hits: 1, aoe: true, desc: '빙글 돌며 주위 모든 적을 후려친다. (150% · 넉백)' },
  r:     { id: 'r', key: 'R', name: '돌진 베기', mp: 15, cd: 8000, power: 1.8, hits: 1, dash: true, desc: '앞으로 돌진하며 지나가는 모든 적을 벤다. (180% · 이동 중 무적)' },
  f:     { id: 'f', key: 'F', name: '방어 자세', mp: 6, cd: 10000, power: 0, hits: 0, guard: true, desc: '3.5초간 방어 자세. 받는 피해 70% 감소, 막을 때마다 MP 소량 회복.' },
};
AK.QUICK_KEYS = ['basic', 'q', 'e', 'r', 'f'];

// ---------- 아이템 ----------
// kind: use(소비) / material(재료) / quest(퀘스트) / equip(장비)
// slot: weapon helmet armor pants gloves shoes cape necklace ring
AK.ITEMS = {
  // --- 소비 ---
  potion_hp_s: { name: '회복 물약', kind: 'use', grade: 'normal', icon: 'potion_red', price: 30, heal: 60, desc: '따뜻한 허브가 든 물약. HP를 60 회복한다.' },
  potion_hp_m: { name: '고급 회복 물약', kind: 'use', grade: 'fine', icon: 'potion_red_big', price: 95, heal: 170, desc: '진하게 달인 물약. HP를 170 회복한다.' },
  potion_mp_s: { name: '마나 물약', kind: 'use', grade: 'normal', icon: 'potion_blue', price: 35, mp: 40, desc: '푸른 샘물이 든 물약. MP를 40 회복한다.' },
  potion_mp_m: { name: '고급 마나 물약', kind: 'use', grade: 'fine', icon: 'potion_blue_big', price: 100, mp: 110, desc: 'MP를 110 회복한다.' },
  apple:       { name: '초록 사과', kind: 'use', grade: 'normal', icon: 'apple', price: 10, heal: 25, desc: '아삭하고 달콤한 초록마을 특산 사과. HP 25 회복.' },

  // --- 재료 ---
  slime_jelly:    { name: '슬라임 젤리', kind: 'material', grade: 'normal', icon: 'mat_jelly', price: 12, desc: '말랑말랑한 풀잎 슬라임의 젤리.' },
  snail_shell:    { name: '달팽이 껍질', kind: 'material', grade: 'normal', icon: 'mat_shell', price: 16, desc: '나선무늬가 예쁜 달팽이 껍질.' },
  mushroom_spore: { name: '버섯 포자', kind: 'material', grade: 'normal', icon: 'mat_spore', price: 20, desc: '나무버섯이 흩뿌리는 포자 주머니.' },
  wolf_fang:      { name: '늑대 송곳니', kind: 'material', grade: 'fine', icon: 'mat_fang', price: 30, desc: '날카롭고 단단한 숲의 늑대 송곳니.' },
  hedgehog_quill: { name: '고슴도치 가시', kind: 'material', grade: 'normal', icon: 'mat_quill', price: 24, desc: '고슴도치의 뾰족한 등가시.' },
  golem_core:     { name: '골렘 핵', kind: 'material', grade: 'rare', icon: 'mat_core', price: 55, desc: '작은 골렘을 움직이던 단단한 핵.' },
  bat_wing:       { name: '박쥐 날개', kind: 'material', grade: 'normal', icon: 'mat_wing', price: 22, desc: '고목의 둥지에 사는 박쥐의 날개.' },
  enhance_shard:  { name: '강화의 파편', kind: 'material', grade: 'fine', icon: 'mat_shard', price: 60, desc: '대장장이 골드가 무기 강화에 쓰는 단단한 파편.' },
  morgan_leaf:    { name: '고목의 잎사귀', kind: 'material', grade: 'hero', icon: 'mat_leaf', price: 300, desc: '고목의 수호자에게서 떨어진 금빛 잎사귀.' },

  // --- 퀘스트 ---
  letter: { name: '소피의 편지', kind: 'quest', grade: 'normal', icon: 'quest_letter', price: 0, desc: '버섯숲 안내인 토토에게 전해 달라는 봉투.' },

  // --- 장비: 무기 ---
  wood_sword:   { name: '연습용 나무검', slot: 'weapon', kind: 'equip', grade: 'normal', icon: 'sw_wood', atk: 4, lvReq: 1, price: 40, look: 'wood', desc: '견습 검사에게 주는 가벼운 나무검.' },
  iron_sword:   { name: '강철 검', slot: 'weapon', kind: 'equip', grade: 'fine', icon: 'sw_iron', atk: 11, lvReq: 3, price: 180, look: 'iron', desc: '초록마을 대장장이 브란이 처음으로 벼려 준 튼튼한 검.' },
  forest_blade: { name: '숲바람 검', slot: 'weapon', kind: 'equip', grade: 'rare', icon: 'sw_forest', atk: 20, lvReq: 7, price: 560, look: 'forest', desc: '초록빛 바람이 감도는 가벼운 검.' },
  knight_sword: { name: '기사단 장검', slot: 'weapon', kind: 'equip', grade: 'hero', icon: 'sw_knight', atk: 28, lvReq: 10, price: 980, look: 'knight', desc: '왕국 기사단의 정식 장검.' },
  hero_sword:   { name: '모험왕의 검', slot: 'weapon', kind: 'equip', grade: 'hero', icon: 'sw_hero', atk: 32, lvReq: 12, price: 1250, look: 'hero', desc: '모험왕의 이름에 걸맞은 반짝이는 명검.' },
  morgan_blade: { name: '모르가의 고목검', slot: 'weapon', kind: 'equip', grade: 'hero', icon: 'sw_morgan', atk: 38, lvReq: 10, price: 0, look: 'morgan', desc: '고목의 수호자가 남긴 살아 있는 검. 금빛 잎이 함께 휘둘러진다.' },

  // --- 장비: 투구 ---
  cloth_cap:      { name: '천 모자', slot: 'helmet', kind: 'equip', grade: 'normal', icon: 'hat_cloth', def: 1, lvReq: 1, price: 25, look: 'cap_cloth', desc: '초록빛 천으로 만든 부드러운 모자.' },
  leather_cap:    { name: '가죽 모자', slot: 'helmet', kind: 'equip', grade: 'fine', icon: 'hat_leather', def: 3, lvReq: 2, price: 95, look: 'cap_leather', desc: '가죽을 덧댄 든든한 모험가 모자.' },
  iron_helm:      { name: '강철 투구', slot: 'helmet', kind: 'equip', grade: 'rare', icon: 'hat_iron', def: 6, lvReq: 5, price: 320, look: 'helm_iron', desc: '반짝이는 강철 투구. 이마의 문장이 포인트.' },
  guardian_helm:  { name: '수호자의 투구', slot: 'helmet', kind: 'equip', grade: 'hero', icon: 'hat_guardian', def: 10, lvReq: 10, price: 860, look: 'helm_guardian', desc: '고목의 기운이 깃든 뿔 달린 투구.' },

  // --- 장비: 상의 ---
  cloth_top:      { name: '수련복 상의', slot: 'armor', kind: 'equip', grade: 'normal', icon: 'top_cloth', def: 2, lvReq: 1, price: 30, look: 'top_cloth', desc: '초보 검사의 수수한 수련복.' },
  leather_top:    { name: '가죽 갑옷', slot: 'armor', kind: 'equip', grade: 'fine', icon: 'top_leather', def: 5, lvReq: 3, price: 150, look: 'top_leather', desc: '가죽끈으로 단단히 여민 갑옷.' },
  iron_top:       { name: '강철 판금', slot: 'armor', kind: 'equip', grade: 'rare', icon: 'top_iron', def: 10, lvReq: 7, price: 440, look: 'top_iron', desc: '강철 조각을 이어 붙인 판금 갑옷.' },
  guardian_top:   { name: '고목 수호자의 갑옷', slot: 'armor', kind: 'equip', grade: 'hero', icon: 'top_guardian', def: 16, lvReq: 10, price: 0, look: 'top_guardian', desc: '모르가의 껍질로 벼려 낸 갑옷. 은은한 초록빛이 흐른다.' },

  // --- 장비: 하의 ---
  cloth_pants:    { name: '수련복 바지', slot: 'pants', kind: 'equip', grade: 'normal', icon: 'pants_cloth', def: 1, lvReq: 1, price: 25, look: 'pants_cloth', desc: '편하게 움직일 수 있는 바지.' },
  leather_pants:  { name: '가죽 바지', slot: 'pants', kind: 'equip', grade: 'fine', icon: 'pants_leather', def: 3, lvReq: 3, price: 115, look: 'pants_leather', desc: '무릎이 덧대어진 가죽 바지.' },
  iron_pants:     { name: '강철 각반', slot: 'pants', kind: 'equip', grade: 'rare', icon: 'pants_iron', def: 6, lvReq: 7, price: 350, look: 'pants_iron', desc: '강철로 다리를 감싸는 각반.' },

  // --- 장비: 장갑 ---
  cloth_gloves:   { name: '천 장갑', slot: 'gloves', kind: 'equip', grade: 'normal', icon: 'gloves_cloth', def: 1, lvReq: 1, price: 20, look: 'gloves_cloth', desc: '손을 보호해 주는 천 장갑.' },
  leather_gloves: { name: '가죽 장갑', slot: 'gloves', kind: 'equip', grade: 'fine', icon: 'gloves_leather', def: 2, atk: 1, lvReq: 3, price: 90, look: 'gloves_leather', desc: '손바닥이 두꺼운 가죽 장갑.' },
  iron_gauntlets: { name: '강철 건틀릿', slot: 'gloves', kind: 'equip', grade: 'rare', icon: 'gloves_iron', def: 5, atk: 2, lvReq: 7, price: 320, look: 'gloves_iron', desc: '단단한 강철 건틀릿.' },

  // --- 장비: 신발 ---
  cloth_shoes:    { name: '천 신발', slot: 'shoes', kind: 'equip', grade: 'normal', icon: 'shoes_cloth', def: 1, lvReq: 1, price: 20, look: 'shoes_cloth', desc: '가벼운 천 신발.' },
  leather_boots:  { name: '가죽 장화', slot: 'shoes', kind: 'equip', grade: 'fine', icon: 'shoes_leather', def: 2, spd: 8, lvReq: 2, price: 110, look: 'shoes_leather', desc: '발목까지 오는 가죽 장화. 살짝 빨라진다.' },
  wind_boots:     { name: '바람의 장화', slot: 'shoes', kind: 'equip', grade: 'rare', icon: 'shoes_wind', def: 4, spd: 16, lvReq: 6, price: 380, look: 'shoes_wind', desc: '바람을 가르는 가벼운 장화.' },

  // --- 장비: 망토 ---
  cloak_init:     { name: '초보 망토', slot: 'cape', kind: 'equip', grade: 'normal', icon: 'cape_green', def: 1, lvReq: 1, price: 30, look: 'cloak_init', desc: '초록마을 모험가 길드가 나눠 주는 망토.' },
  cloak_forest:   { name: '숲빛 망토', slot: 'cape', kind: 'equip', grade: 'fine', icon: 'cape_forest', def: 3, spd: 4, lvReq: 3, price: 140, look: 'cloak_forest', desc: '숲의 바람을 닮은 망토.' },
  hero_cape:      { name: '모험왕의 망토', slot: 'cape', kind: 'equip', grade: 'hero', icon: 'cape_hero', def: 8, atk: 3, lvReq: 10, price: 0, look: 'cape_hero', desc: '위대한 모험을 이룬 자에게 어울리는 붉은 망토.' },

  // --- 장비: 목걸이 ---
  wood_amulet:    { name: '나무 목걸이', slot: 'necklace', kind: 'equip', grade: 'normal', icon: 'neck_wood', def: 1, hp: 10, lvReq: 1, price: 30, look: 'neck_wood', desc: '도토리를 깎아 만든 정겨운 목걸이.' },
  silver_necklace:{ name: '은 목걸이', slot: 'necklace', kind: 'equip', grade: 'fine', icon: 'neck_silver', atk: 2, def: 2, lvReq: 4, price: 190, look: 'neck_silver', desc: '은빛 사슬 목걸이.' },

  // --- 장비: 반지 ---
  copper_ring:    { name: '구리 반지', slot: 'ring', kind: 'equip', grade: 'normal', icon: 'ring_copper', atk: 2, lvReq: 1, price: 35, look: 'ring_copper', desc: '간단하지만 쓸모 있는 구리 반지.' },
  ruby_ring:      { name: '루비 반지', slot: 'ring', kind: 'equip', grade: 'rare', icon: 'ring_ruby', atk: 5, crit: 3, lvReq: 5, price: 360, look: 'ring_ruby', desc: '붉은 루비가 박힌 반지. 치명타율이 오른다.' },
  guard_ring:     { name: '수호의 반지', slot: 'ring', kind: 'equip', grade: 'hero', icon: 'ring_guard', def: 6, hp: 25, lvReq: 8, price: 760, look: 'ring_guard', desc: '단단한 가호가 깃든 반지.' },
};

AK.SLOTS = [
  { id: 'weapon', name: '무기' }, { id: 'helmet', name: '투구' }, { id: 'armor', name: '상의' },
  { id: 'pants', name: '하의' }, { id: 'gloves', name: '장갑' }, { id: 'shoes', name: '신발' },
  { id: 'cape', name: '망토' }, { id: 'necklace', name: '목걸이' }, { id: 'ring', name: '반지' },
];
AK.SLOT_NAME = Object.fromEntries(AK.SLOTS.map((s) => [s.id, s.name]));

// 상점 목록
AK.SHOPS = {
  weapon: ['wood_sword', 'iron_sword', 'forest_blade', 'knight_sword', 'hero_sword'],
  armor: ['cloth_cap', 'leather_cap', 'iron_helm', 'guardian_helm', 'cloth_top', 'leather_top', 'iron_top',
    'cloth_pants', 'leather_pants', 'iron_pants', 'cloth_gloves', 'leather_gloves', 'iron_gauntlets',
    'cloth_shoes', 'leather_boots', 'wind_boots', 'cloak_init', 'cloak_forest', 'wood_amulet', 'silver_necklace',
    'copper_ring', 'ruby_ring', 'guard_ring'],
  general: ['potion_hp_s', 'potion_hp_m', 'potion_mp_s', 'potion_mp_m', 'apple'],
};

// ---------- 몬스터 ----------
AK.MONSTERS = {
  slime: {
    id: 'slime', name: '풀잎 슬라임', lv: 2, hp: 46, atk: 9, def: 1, exp: 15, gold: [4, 10], speed: 34, w: 30, h: 24,
    ai: 'hop', drops: [{ id: 'slime_jelly', p: 0.72 }, { id: 'potion_hp_s', p: 0.10 }, { id: 'enhance_shard', p: 0.03 }],
    desc: '머리에 풀잎이 달린 말랑한 슬라임. 깡충깡충 다가온다.',
  },
  snail: {
    id: 'snail', name: '달팽이', lv: 3, hp: 62, atk: 11, def: 3, exp: 19, gold: [5, 12], speed: 22, w: 36, h: 26,
    ai: 'patrol', drops: [{ id: 'snail_shell', p: 0.68 }, { id: 'apple', p: 0.10 }, { id: 'enhance_shard', p: 0.03 }],
    desc: '느릿느릿 기어 다니는 달팽이. 껍질이 단단하다.',
  },
  mushroom: {
    id: 'mushroom', name: '나무버섯', lv: 4, hp: 78, atk: 12, def: 4, exp: 25, gold: [6, 14], speed: 0, w: 34, h: 38,
    ai: 'ranged', drops: [{ id: 'mushroom_spore', p: 0.72 }, { id: 'potion_mp_s', p: 0.10 }, { id: 'enhance_shard', p: 0.04 }],
    desc: '한자리에 뿌리내린 버섯 몬스터. 포자를 쏘아 멀리서 공격한다.',
  },
  wolf: {
    id: 'wolf', name: '숲의 늑대', lv: 6, hp: 112, atk: 16, def: 5, exp: 36, gold: [10, 22], speed: 52, w: 46, h: 32,
    ai: 'charge', drops: [{ id: 'wolf_fang', p: 0.58 }, { id: 'potion_hp_s', p: 0.14 }, { id: 'enhance_shard', p: 0.05 }],
    desc: '바람언덕을 지키는 영리한 늑대. 가까이 가면 몸을 낮추고 돌진한다.',
  },
  hedgehog: {
    id: 'hedgehog', name: '고슴도치', lv: 7, hp: 124, atk: 17, def: 7, exp: 33, gold: [10, 20], speed: 40, w: 34, h: 28,
    ai: 'roll', drops: [{ id: 'hedgehog_quill', p: 0.62 }, { id: 'apple', p: 0.12 }, { id: 'enhance_shard', p: 0.05 }],
    desc: '몸을 말아 굴러오는 고슴도치. 가시가 사방으로 튀어나와 있다.',
  },
  golem: {
    id: 'golem', name: '작은 골렘', lv: 8, hp: 185, atk: 22, def: 10, exp: 50, gold: [18, 30], speed: 30, w: 44, h: 46,
    ai: 'slam', drops: [{ id: 'golem_core', p: 0.52 }, { id: 'enhance_shard', p: 0.42 }, { id: 'potion_hp_m', p: 0.10 }],
    desc: '돌덩이로 뭉친 작은 골렘. 느리지만 내려치는 주먹이 아주 아프다.',
  },
  bat: {
    id: 'bat', name: '고목 박쥐', lv: 5, hp: 56, atk: 12, def: 2, exp: 22, gold: [6, 12], speed: 60, w: 30, h: 22,
    ai: 'flyer', flying: true, drops: [{ id: 'bat_wing', p: 0.62 }, { id: 'potion_mp_s', p: 0.14 }, { id: 'enhance_shard', p: 0.04 }],
    desc: '고목의 둥지 위를 나는 박쥐. 하늘을 날며 플레이어를 노린다.',
  },
  morgan: {
    id: 'morgan', name: '고목의 수호자 모르가', lv: 10, hp: 1800, atk: 30, def: 10, exp: 380, gold: [0, 0], speed: 0, w: 120, h: 150,
    ai: 'boss', boss: true, drops: [], desc: '오래된 고목에 깃든 수호자. 오랜 세월 둥지를 지켜 왔다.',
  },
};

// 몬스터 등장 구역 (맵 좌표는 타일 단위)
AK.SPAWNERS = {
  forest: [
    { type: 'slime', x0: 12, x1: 26, count: 3 },
    { type: 'slime', x0: 30, x1: 42, count: 2 },
    { type: 'snail', x0: 44, x1: 58, count: 2 },
    { type: 'snail', x0: 4, x1: 12, count: 1 },
    { type: 'mushroom', x0: 60, x1: 70, count: 2 },
    { type: 'mushroom', x0: 78, x1: 92, count: 2 },
    { type: 'bat', x0: 48, x1: 62, count: 1, air: true },
  ],
  hill: [
    { type: 'wolf', x0: 8, x1: 24, count: 2 },
    { type: 'hedgehog', x0: 12, x1: 26, count: 2 },
    { type: 'wolf', x0: 30, x1: 46, count: 2 },
    { type: 'hedgehog', x0: 34, x1: 48, count: 1 },
    { type: 'golem', x0: 52, x1: 70, count: 2 },
    { type: 'wolf', x0: 56, x1: 74, count: 1 },
    { type: 'golem', x0: 78, x1: 94, count: 1 },
  ],
  nest: [
    { type: 'bat', x0: 6, x1: 20, count: 2, air: true },
    { type: 'bat', x0: 30, x1: 42, count: 2, air: true },
  ],
};

// ---------- NPC ----------
AK.NPCS = {
  guild:  { id: 'guild', name: '길드장 로웬', role: '모험가 길드장', map: 'village', x: 43, y: 14, look: 'guild', shop: null, quests: ['q01', 'q02', 'q03', 'q05', 'q06', 'q12'],
    greet: '어서 오게, 젊은 모험가! 모험왕국의 문이 활짝 열려 있네.' },
  ben:    { id: 'ben', name: '무기 상인 벤', role: '무기 상인', map: 'village', x: 25, y: 14, look: 'ben', shop: 'weapon', quests: ['q07'],
    greet: '좋은 검이 있으면 모험도 즐거워지지! 천천히 둘러보게.' },
  ria:    { id: 'ria', name: '방어구 상인 리아', role: '방어구 상인', map: 'village', x: 33, y: 14, look: 'ria', shop: 'armor', quests: ['q11'],
    greet: '어서 오세요! 가벼운 천옷부터 번쩍이는 판금까지 다 있어요.' },
  gold:   { id: 'gold', name: '대장장이 골드', role: '대장장이', map: 'village', x: 37, y: 14, look: 'gold', shop: 'general', smith: true, quests: ['q10'],
    greet: '불꽃 활활! 무기 강화는 나에게 맡기게.' },
  sophie: { id: 'sophie', name: '안내인 소피', role: '초록마을 안내인', map: 'village', x: 15, y: 14, look: 'sophie', shop: null, quests: ['q04', 'q08', 'q09'],
    greet: '어서 와요! 궁금한 게 있으면 뭐든 물어보세요.' },
  toto:   { id: 'toto', name: '안내인 토토', role: '버섯숲 안내인', map: 'forest', x: 6, y: 24, look: 'toto', shop: null, quests: ['q13'],
    greet: '버섯숲에 오신 걸 환영해요! 발판과 밧줄을 잘 이용해 보세요.' },
  bin:    { id: 'bin', name: '안내인 빈', role: '바람언덕 안내인', map: 'hill', x: 3, y: 23, look: 'bin', shop: null, quests: [],
    greet: '바람이 솔솔 부는 언덕이죠. 늑대와 골렘은 힘이 세니 조심해요!' },
};

// ---------- 퀘스트 ----------
AK.QUESTS = {
  q01: { id: 'q01', title: '모험가 등록', giver: 'guild', type: 'talk', target: 'guild', desc: '길드장 로웬에게 모험가 등록을 마치자.', reward: { exp: 30, gold: 60, items: [{ id: 'potion_hp_s', n: 3 }, { id: 'apple', n: 2 }] }, next: ['q02', 'q04', 'q07', 'q08', 'q11'] },
  q02: { id: 'q02', title: '초보 사냥꾼', giver: 'guild', type: 'kill', target: 'slime', count: 5, desc: '버섯숲의 풀잎 슬라임을 5마리 처치하자.', reward: { exp: 90, gold: 90, items: [{ id: 'potion_hp_s', n: 3 }] }, next: ['q03'] },
  q03: { id: 'q03', title: '버섯숲으로!', giver: 'guild', type: 'kill', target: 'mushroom', count: 5, desc: '버섯숲 깊은 곳의 나무버섯을 5마리 처치하자.', reward: { exp: 160, gold: 130, items: [{ id: 'potion_hp_s', n: 3 }, { id: 'potion_mp_s', n: 2 }] }, next: ['q05'] },
  q04: { id: 'q04', title: '달팽이 퇴치', giver: 'sophie', type: 'kill', target: 'snail', count: 4, desc: '버섯숲의 달팽이를 4마리 처치하자.', reward: { exp: 80, gold: 70, items: [{ id: 'potion_mp_s', n: 2 }, { id: 'apple', n: 3 }] }, next: [] },
  q05: { id: 'q05', title: '바람언덕의 늑대', giver: 'guild', type: 'kill', target: 'wolf', count: 5, desc: '바람언덕의 숲의 늑대를 5마리 처치하자.', reward: { exp: 280, gold: 220, items: [{ id: 'potion_hp_m', n: 2 }, { id: 'potion_mp_m', n: 1 }] }, next: ['q06'] },
  q06: { id: 'q06', title: '고목의 수호자', giver: 'guild', type: 'kill', target: 'morgan', count: 1, desc: '고목의 둥지에 깃든 고목의 수호자 모르가를 쓰러뜨리자.', reward: { exp: 500, gold: 600, items: [{ id: 'hero_cape', n: 1 }] }, next: [] },
  q07: { id: 'q07', title: '벤의 첫 거래', giver: 'ben', type: 'collect', target: 'slime_jelly', count: 3, desc: '풀잎 슬라임의 젤리 3개를 모아 무기 상인 벤에게 가져가자.', reward: { exp: 60, gold: 100, items: [{ id: 'iron_sword', n: 1 }] }, next: [] },
  q08: { id: 'q08', title: '소피의 편지', giver: 'sophie', type: 'deliver', target: 'toto', item: 'letter', count: 1, desc: '소피의 편지를 버섯숲 안내인 토토에게 전해 주자.', reward: { exp: 100, gold: 90, items: [{ id: 'potion_hp_s', n: 3 }] }, next: ['q09', 'q13'] },
  q09: { id: 'q09', title: '달팽이 껍질 수집', giver: 'sophie', type: 'collect', target: 'snail_shell', count: 4, desc: '달팽이 껍질 4개를 모아 안내인 소피에게 가져가자.', reward: { exp: 120, gold: 100, items: [{ id: 'potion_mp_s', n: 3 }, { id: 'leather_pants', n: 1 }] }, next: [] },
  q10: { id: 'q10', title: '대장장이의 부탁', giver: 'gold', type: 'collect', target: 'enhance_shard', count: 3, desc: '강화의 파편 3개를 모아 대장장이 골드에게 가져가자.', reward: { exp: 200, gold: 300, items: [{ id: 'leather_cap', n: 1 }] }, next: [] },
  q11: { id: 'q11', title: '고슴도치 가시', giver: 'ria', type: 'collect', target: 'hedgehog_quill', count: 3, desc: '바람언덕의 고슴도치 가시 3개를 모아 방어구 상인 리아에게 가져가자.', reward: { exp: 180, gold: 150, items: [{ id: 'leather_top', n: 1 }] }, next: [] },
  q12: { id: 'q12', title: '작은 골렘 시험', giver: 'guild', type: 'kill', target: 'golem', count: 3, desc: '바람언덕의 작은 골렘을 3마리 처치하자.', reward: { exp: 320, gold: 260, items: [{ id: 'iron_helm', n: 1 }] }, next: [] },
  q13: { id: 'q13', title: '토토의 버섯 포자', giver: 'toto', type: 'collect', target: 'mushroom_spore', count: 4, desc: '나무버섯의 포자 4개를 모아 버섯숲 안내인 토토에게 가져가자.', reward: { exp: 140, gold: 110, items: [{ id: 'leather_pants', n: 1 }] }, next: [] },
};

// ---------- 월드맵 정보 ----------
AK.WORLD_MAPS = [
  { id: 'village', name: '초록마을', sub: '평화로운 시작의 마을', lv: 'Lv.1~', color: '#6fbf4a', connects: ['forest'] },
  { id: 'forest', name: '버섯숲', sub: '발판과 밧줄이 얽힌 숲', lv: 'Lv.2~5', color: '#3f9d5a', connects: ['village', 'hill'] },
  { id: 'hill', name: '바람언덕', sub: '언덕 계단과 긴 밧줄', lv: 'Lv.5~9', color: '#d8b04a', connects: ['forest', 'nest'] },
  { id: 'nest', name: '고목의 둥지', sub: '고목의 수호자 모르가', lv: 'Lv.9~', color: '#c0692a', connects: ['hill'] },
];
