// ============================================================
//  모험왕국 (ADVENTURE KINGDOM) v2.2 — 게임 데이터
//  스토리 4장+에필로그 · NPC 8명 · 퀘스트 16종 · 커스터마이징 · 밸런스
// ============================================================
window.AK = window.AK || {};

AK.TITLE = '모험왕국';
AK.TITLE_EN = 'ADVENTURE KINGDOM';
AK.VER = 'v2.3.0 (아기자기 2등신 도트)';
AK.SAVE_PREFIX = 'ak_save_v2_';
AK.LEGACY_SAVE_KEY = 'adventure_kingdom_save_v1';
AK.CUTSCENE_FLAGS_KEY = 'ak_flags_v2_';

// ---------- 등급 ----------
AK.GRADES = {
  normal: { name: '일반', color: '#9aa4a8', glow: '#c8d0d4' },
  fine:   { name: '고급', color: '#3f9d4f', glow: '#8fe0a0' },
  rare:   { name: '희귀', color: '#2f7fe0', glow: '#8fc8ff' },
  hero:   { name: '영웅', color: '#b44fd8', glow: '#e8a8ff' },
  relic:  { name: '유물', color: '#e89a20', glow: '#ffe07a' },
};
AK.GRADE_ORDER = ['normal', 'fine', 'rare', 'hero', 'relic'];

// ---------- 직업 ----------
AK.CLASSES = {
  swordsman: {
    id: 'swordsman', name: '검사', en: 'Swordsman', playable: true, tier: 0,
    desc: '검 하나에 모든 걸 거는 왕국 최고의 올라운더. 단단한 몸과 호쾌한 베기로 전장을 누빈다.',
    base: { STR: 6, DEX: 4, INT: 2, VIT: 6 },
    grow: { hp: 18, mp: 8 },
    future: ['검무사', '수호기사'],
  },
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

// ---------- 캐릭터 커스터마이징 ----------
AK.LOOK = {
  hairStyles: ['단발', '뱅헤어', '사이드 포니', '트윈테일', '스파이크', '롱헤어'],
  hairColors: [
    { name: '밤갈색', main: '#5c3a22', light: '#8a5c38', dark: '#3a2212' },
    { name: '흑발',   main: '#3a3238', light: '#635862', dark: '#1e1a20' },
    { name: '밤색',   main: '#8a5a2a', light: '#b8844a', dark: '#5c3818' },
    { name: '금발',   main: '#e2b04a', light: '#f6d47e', dark: '#a87828' },
    { name: '주황',   main: '#d8742e', light: '#f4a058', dark: '#9a4a14' },
    { name: '분홍',   main: '#e8789a', light: '#f8a8c0', dark: '#a84a6c' },
    { name: '하늘',   main: '#6aa8d8', light: '#a0d0f4', dark: '#3f74a8' },
    { name: '민트',   main: '#5fb08a', light: '#94dcb8', dark: '#38785c' },
    { name: '은발',   main: '#b8bcc8', light: '#e0e4ee', dark: '#7e8494' },
    { name: '보라',   main: '#8a5cc0', light: '#b88ce8', dark: '#5a3688' },
  ],
  skins: [
    { name: '밝음',   base: '#ffe6d0', shade: '#eeb896', light: '#fff4e8' },
    { name: '생기',   base: '#ffd9b4', shade: '#e5ab84', light: '#ffead2' },
    { name: '햇볕',   base: '#f2c092', shade: '#d09668', light: '#fcdeb8' },
    { name: '구릿빛', base: '#cf9468', shade: '#a86e44', light: '#e4b088' },
    { name: '어두움', base: '#98663f', shade: '#744a2a', light: '#b48458' },
  ],
  eyeStyles: ['동그란 눈', '날카로운 눈', '반짝이는 눈', '졸린 눈'],
  eyeColors: [
    { name: '파랑', c1: '#3a6ad0', c2: '#7ab0f8' },
    { name: '초록', c1: '#3a8a4c', c2: '#78cc84' },
    { name: '호박', c1: '#a8642a', c2: '#e2a458' },
    { name: '보라', c1: '#7a4ac4', c2: '#b48cf2' },
    { name: '루비', c1: '#c04848', c2: '#f48888' },
    { name: '흑갈', c1: '#4a3e3a', c2: '#7c6c64' },
  ],
  outfits: ['여행자 튜닉', '모험가 조끼', '마을 로브', '레인저 재킷', '전사 휘갑', '학자 코트'],
  outfitColors: [
    { name: '초록', main: '#5a9a52', trim: '#e8d8a8', dark: '#3c6c3a' },
    { name: '하늘', main: '#4a86c4', trim: '#e4eef8', dark: '#2f5e94' },
    { name: '주황', main: '#d0803c', trim: '#f8e4bc', dark: '#9c5a24' },
    { name: '남색', main: '#3f4c86', trim: '#f0c85a', dark: '#2a345e' },
    { name: '자주', main: '#9a4a6c', trim: '#f4d8c0', dark: '#6c304c' },
    { name: '먹색', main: '#4c4642', trim: '#c8a868', dark: '#322e2c' },
    { name: '청록', main: '#3f8a84', trim: '#e0f0e4', dark: '#2a605c' },
    { name: '붉은', main: '#b84844', trim: '#f4dca8', dark: '#842e2c' },
  ],
};
AK.DEFAULT_LOOK = { hair: 1, hairColor: 2, skin: 1, eyes: 2, eyeColor: 0, outfit: 0, outfitColor: 0 };

// ---------- 스킬 (검사) ----------
// v2.3 왼손 밀집형 키 배치 — WASD 한 손 블록 안에 전투·물약·상호작용이 모두 모인다.
//   Q 연속  W ↑  E 회전  R 돌진
//   A ←    S ↓  D →    F 방어
//   Z 줍기  X 평타 C …
AK.SKILLS = {
  basic: { id: 'basic', key: '좌클릭', badge: '클릭', altKey: 'X', name: '기본 검격', mp: 0, cd: 0, power: 1.0, hits: 1, desc: '빠른 기본 베기. 캔버스를 좌클릭(꾹 누르면 연속 공격)하거나 X로 발동한다. 연달아 쓰면 3타째에 조금 더 세게 벤다.' },
  q:     { id: 'q', key: 'Q', name: '연속 베기', mp: 8, cd: 3500, power: 0.82, hits: 3, desc: '전방을 3번 연속으로 베어낸다. (각 82%)' },
  e:     { id: 'e', key: 'E', name: '회전 베기', mp: 12, cd: 6000, power: 1.5, hits: 1, aoe: true, desc: '빙글 돌며 주위 모든 적을 후려친다. (150% · 넉백)' },
  r:     { id: 'r', key: 'R', name: '돌진 베기', mp: 12, cd: 6500, power: 1.8, hits: 1, dash: true, desc: '앞으로 돌진하며 지나가는 모든 적을 벤다. (180% · 이동 중 무적)' },
  f:     { id: 'f', key: 'F', name: '방어 자세', mp: 6, cd: 10000, power: 0, hits: 0, guard: true, desc: '3.5초간 방어 자세. 받는 피해 70% 감소, 막을 때마다 MP 소량 회복.' },
};
AK.QUICK_KEYS = ['basic', 'q', 'e', 'r', 'f'];

// ---------- v2.3 밀집 키 배치표 (기본 키 + 보조 호환 키) ----------
// 전투·물약·상호작용 키를 모두 WASD 왼손 블록으로 모았다.
//   G = 회복 물약(HP)   T = 마나 물약(MP)   (기존 1/2 키는 보조로 계속 동작)
AK.KEYS = {
  potion_hp: { key: 'G', altKey: '1', label: '회복 물약' },
  potion_mp: { key: 'T', altKey: '2', label: '마나 물약' },
  pickup:    { key: 'Z', altKey: null, label: '줍기' },
  basicAlt:  { key: 'X', altKey: null, label: '보조 평타' },
  menu:      { key: 'Tab', altKey: null, label: '메뉴' },
  inventory: { key: 'I', altKey: null, label: '인벤토리' },
  skills:    { key: 'K', altKey: null, label: '스킬' },
  character: { key: 'C', altKey: null, label: '캐릭터' },
  quests:    { key: 'J', altKey: null, label: '퀘스트' },
  world:     { key: 'M', altKey: null, label: '월드맵' },
  customize: { key: 'V', altKey: null, label: '꾸미기' },
  settings:  { key: 'Esc', altKey: null, label: '설정' },
};

// ---------- 아이템 ----------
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
  golem_core:     { name: '골렘 핵', kind: 'material', grade: 'rare', icon: 'mat_core', price: 55, desc: '작은 골렘을 움직이던 단단한 핵. 옛 문양이 새겨져 있다.' },
  bat_wing:       { name: '박쥐 날개', kind: 'material', grade: 'normal', icon: 'mat_wing', price: 22, desc: '고목의 둥지에 사는 박쥐의 날개.' },
  enhance_shard:  { name: '강화의 파편', kind: 'material', grade: 'fine', icon: 'mat_shard', price: 60, desc: '대장장이 벤이 무기 강화에 쓰는 단단한 파편.' },
  morgan_leaf:    { name: '고목의 잎사귀', kind: 'material', grade: 'hero', icon: 'mat_leaf', price: 300, desc: '고목의 수호자에게서 떨어진 금빛 잎사귀.' },

  // --- 퀘스트 ---
  letter: { name: '소피의 편지', kind: 'quest', grade: 'normal', icon: 'quest_letter', price: 0, desc: '버섯숲 안내인 토토에게 전해 달라는 봉투.' },

  // --- 장비: 무기 ---
  wood_sword:   { name: '연습용 나무검', slot: 'weapon', kind: 'equip', grade: 'normal', icon: 'sw_wood', atk: 4, lvReq: 1, price: 40, look: 'wood', desc: '견습 검사에게 주는 가벼운 나무검.' },
  iron_sword:   { name: '강철 검', slot: 'weapon', kind: 'equip', grade: 'fine', icon: 'sw_iron', atk: 11, lvReq: 3, price: 180, look: 'iron', desc: '초록마을 대장장이 벤이 처음으로 벼려 준 튼튼한 검.' },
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

AK.SHOPS = {
  weapon: ['wood_sword', 'iron_sword', 'forest_blade', 'knight_sword', 'hero_sword'],
  armor: ['cloth_cap', 'leather_cap', 'iron_helm', 'guardian_helm', 'cloth_top', 'leather_top', 'iron_top',
    'cloth_pants', 'leather_pants', 'iron_pants', 'cloth_gloves', 'leather_gloves', 'iron_gauntlets',
    'cloth_shoes', 'leather_boots', 'wind_boots', 'cloak_init', 'cloak_forest', 'wood_amulet', 'silver_necklace',
    'copper_ring', 'ruby_ring', 'guard_ring'],
  general: ['potion_hp_s', 'potion_hp_m', 'potion_mp_s', 'potion_mp_m', 'apple'],
};

// ---------- 몬스터 (v2 밸런스: EXP 대폭 축소) ----------
AK.MONSTERS = {
  slime: {
    id: 'slime', name: '풀잎 슬라임', lv: 2, hp: 46, atk: 9, def: 1, exp: 10, gold: [4, 10], speed: 34, w: 30, h: 24,
    ai: 'hop', drops: [{ id: 'slime_jelly', p: 0.72 }, { id: 'potion_hp_s', p: 0.10 }, { id: 'enhance_shard', p: 0.03 }],
    desc: '머리에 풀잎이 달린 말랑한 슬라임. 깡충깡충 다가온다.',
  },
  snail: {
    id: 'snail', name: '달팽이', lv: 3, hp: 62, atk: 11, def: 3, exp: 12, gold: [5, 12], speed: 22, w: 36, h: 26,
    ai: 'patrol', drops: [{ id: 'snail_shell', p: 0.68 }, { id: 'apple', p: 0.10 }, { id: 'enhance_shard', p: 0.03 }],
    desc: '느릿느릿 기어 다니는 달팽이. 껍질이 단단하다.',
  },
  mushroom: {
    id: 'mushroom', name: '나무버섯', lv: 4, hp: 78, atk: 12, def: 4, exp: 18, gold: [6, 14], speed: 0, w: 34, h: 38,
    ai: 'ranged', drops: [{ id: 'mushroom_spore', p: 0.72 }, { id: 'potion_mp_s', p: 0.10 }, { id: 'enhance_shard', p: 0.04 }],
    desc: '한자리에 뿌리내린 버섯 몬스터. 포자를 쏘아 멀리서 공격한다.',
  },
  wolf: {
    id: 'wolf', name: '숲의 늑대', lv: 6, hp: 112, atk: 16, def: 5, exp: 32, gold: [10, 22], speed: 52, w: 46, h: 32,
    ai: 'charge', drops: [{ id: 'wolf_fang', p: 0.58 }, { id: 'potion_hp_s', p: 0.14 }, { id: 'enhance_shard', p: 0.05 }],
    desc: '바람언덕을 지키는 영리한 늑대. 가까이 가면 몸을 낮추고 돌진한다.',
  },
  hedgehog: {
    id: 'hedgehog', name: '고슴도치', lv: 7, hp: 124, atk: 17, def: 7, exp: 36, gold: [10, 20], speed: 40, w: 34, h: 28,
    ai: 'roll', drops: [{ id: 'hedgehog_quill', p: 0.62 }, { id: 'apple', p: 0.12 }, { id: 'enhance_shard', p: 0.05 }],
    desc: '몸을 말아 굴러오는 고슴도치. 가시가 사방으로 튀어나와 있다.',
  },
  golem: {
    id: 'golem', name: '작은 골렘', lv: 8, hp: 185, atk: 22, def: 10, exp: 54, gold: [18, 30], speed: 30, w: 44, h: 46,
    ai: 'slam', drops: [{ id: 'golem_core', p: 0.52 }, { id: 'enhance_shard', p: 0.42 }, { id: 'potion_hp_m', p: 0.10 }],
    desc: '돌덩이로 뭉친 작은 골렘. 느리지만 내려치는 주먹이 아주 아프다.',
  },
  bat: {
    id: 'bat', name: '고목 박쥐', lv: 5, hp: 56, atk: 12, def: 2, exp: 40, gold: [6, 12], speed: 60, w: 30, h: 22,
    ai: 'flyer', flying: true, drops: [{ id: 'bat_wing', p: 0.62 }, { id: 'potion_mp_s', p: 0.14 }, { id: 'enhance_shard', p: 0.04 }],
    desc: '고목의 둥지 위를 나는 박쥐. 하늘을 날며 플레이어를 노린다.',
  },
  morgan: {
    id: 'morgan', name: '고목의 수호자 모르가', lv: 10, hp: 1900, atk: 30, def: 10, exp: 420, gold: [0, 0], speed: 0, w: 120, h: 150,
    ai: 'boss', boss: true, drops: [], desc: '오래된 고목에 깃든 수호자. 오랜 세월 둥지를 지켜 왔다.',
  },
};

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

// ---------- 스토리 장 ----------
AK.CHAPTERS = {
  1: { title: '제1장 — 조용했던 초록마을의 균열', sub: '평화롭던 마을 외곽의 몬스터들이 이상하게 흥분하고, 상인들의 물자가 끊기기 시작했다.' },
  2: { title: '제2장 — 포자의 안개, 버섯숲', sub: '버섯숲의 포자 기운이 불안정해진 이유를 추적한다. 수호자의 기운이 흩어졌다는 단서.' },
  3: { title: '제3장 — 바람언덕의 오래된 기록', sub: '바람언덕의 기록은 말한다. 고목의 수호자 모르가가 원래 이 숲을 지키던 존재였다는 것을.' },
  4: { title: '제4장 — 고목의 둥지, 수호자와의 대면', sub: '폭주하는 모르가를 잠재우고 숲과 마을의 조화를 되찾아야 한다.' },
  5: { title: '에필로그 — 다시 숨 쉬는 숲', sub: '초록마을과 버섯숲에 평화가 돌아왔다. 자유롭게 모험을 이어 가자.' },
};

// ---------- NPC (8명 — 저마다 다른 체형·복장·성격·말투) ----------
// 대사는 스토리 장·퀘스트 상태에 따라 달라진다.
AK.NPCS = {
  rowen: {
    id: 'rowen', name: '길드장 로웬', role: '모험가 길드장', map: 'village', x: 43, y: 14, look: 'rowen',
    quests: ['q01', 'q02', 'q03', 'q06', 'q12', 'q14', 'q16'], shop: null, smith: false, apt: '길드 접수대',
    line(G) {
      const S = G.S, done = (id) => S.quests[id] === 'done', act = (id) => S.quests[id] && S.quests[id].active;
      if (S.bossDefeated) return '자네 덕분에 숲과 마을이 다시 숨을 쉬고 있네. 모르가도 제자리를 찾았지.\n모험왕국의 문은 언제나 자네를 위해 열려 있다네.';
      if (done('q14') || act('q16')) return '모르가는 원래 이 숲의 수호자였네. 부탁하네 — 그를 부수는 게 아니라, 폭주를 잠재워 주게.\n고목의 둥지는 바람언덕 꼭대기 포탈 너머에 있지.';
      if (done('q12') || act('q14')) return '바람언덕의 골렘들은 옛 수호자의 문양을 지키고 있지. 작은 골렘 세 마리를 상대해 보게.';
      if (act('q12') || done('q06')) return '포자 안개가 걷혔군. 이제 바람언덕으로 가 보게. 늑대들이 영역을 넓히고 있다더군.';
      if (act('q06') || done('q03')) return '달팽이 행렬의 원인은 버섯숲 깊은 곳에 있네. 나무버섯들이 흩뿌리는 포자를 조사해 주게.';
      if (act('q03') || done('q02')) return '슬라임을 잠잠하게 했군. 그런데 달팽이들이 짐수레 길을 막고 있다네. 한 번 쫓아내 주겠나?';
      if (act('q02') || done('q01')) return '모험가 등록은 끝났네. 마을 외곽(버섯숲 입구)의 슬라임들이 유난히 흥분해 있더군. 5마리만 잠재워 주게.';
      return '어서 오게, 젊은 모험가! 초록마을 모험가 길드장 로웬일세.\n요즘 외곽 몬스터들이 소란스러워서 말이지… 우선 모험가 등록부터 해 두겠나?';
    },
    hints: [
      '소피는 이 마을의 안내인이지. 길을 잃으면 언제든 그녀에게 물어보게.',
      '대장장이 벤은 무기와 강화를 맡고, 약사 미아는 물약을 만들어 주네. 방어구는 리아에게 가면 되지.',
      '바람언덕에는 경비 빈이 있네. 그가 오래된 기록을 잘 알고 있지.',
      '모르가는 사납지만, 두려움에 미쳐 날뛰고 있는 것일 뿐이네. 2단계로 들어서면 뿌리 지진을 조심하게.',
    ],
  },
  sophie: {
    id: 'sophie', name: '안내인 소피', role: '초록마을 안내인', map: 'village', x: 15, y: 14, look: 'sophie',
    quests: ['q08', 'q09'], shop: null, smith: false, apt: '안내소 앞',
    line(G) {
      const S = G.S, done = (id) => S.quests[id] === 'done', act = (id) => S.quests[id] && S.quests[id].active;
      if (S.bossDefeated) return '하율 님! 마을 광장에 축하 잔치 분위기예요. 숲이 다시 평화로워졌으니까요!\n이제 자유롭게 모험을 계속하셔도 좋아요.';
      if (done('q14') || act('q16')) return '고목의 둥지는 바람언덕 맨 위쪽 포탈 너머에 있어요… 모르가 님이 폭주하고 있다니 마음이 아프네요.';
      if (act('q09') || done('q04')) return '달팽이 껍질은 나선 무늬가 예쁘죠. 4개만 모아 오시면 이정표 등불을 만들 수 있답니다!';
      if (act('q08')) return '편지는 토토에게 잘 전해 주셨나요? 버섯숲 안내소에 있을 거예요. 토토는 어릴 적부터 숲을 좋아하던 친구랍니다.';
      if (done('q08')) return '토토가 잘 지내나요? 소식 들려줘서 고마워요. 버섯숲 안개가 점점 짙어진대요 — 미아 쌤이 포자 연구 중이에요.';
      if (done('q01')) return '마을에 오신 걸 환영해요! 벤 씨는 대장간, 미아 쌤은 약국, 리아 씨는 방어구점에 있어요.\n버섯숲에 가실 거면 이 편지를 토토에게 전해 주시겠어요?';
      return '어서 와요! 초록마을 안내인 소피예요.\n먼저 길드장 로웬 님께 가면 모험가 등록을 도와주실 거예요.';
    },
    hints: [
      '초록마을 오른쪽 포탈로 버섯숲에 갈 수 있어요. 발판과 밧줄을 잘 이용해 보세요!',
      '달팽이는 느리지만 껍질이 단단해요. 슬라임은 통통 튀어서 예측하기 쉬워요!',
      '바람언덕은 버섯숲 오른쪽 끝 포탈로 이어져요. 늑대는 몸을 낮추면 돌진 준비예요!',
      '퀘스트는 화면 오른쪽 트래커에서 확인하고, J키 퀘스트 저널에서 추적할 퀘스트를 바꿀 수 있어요.',
    ],
  },
  ben: {
    id: 'ben', name: '대장장이 벤', role: '대장장이 · 무기 상인', map: 'village', x: 38, y: 14, look: 'ben',
    quests: ['q07'], shop: 'weapon', smith: true, apt: '대장간',
    line(G) {
      const S = G.S, done = (id) => S.quests[id] === 'done', act = (id) => S.quests[id] && S.quests[id].active;
      if (S.bossDefeated) return '허! 모르가를 잠재웠다더군. 자네 같은 모험가가 있어서 이 동네가 산다, 진짜로!\n새로 벼린 검도 구경해 볼 텐가?';
      if (act('q07')) return '슬라임 젤리 3개면 쇠 담금질에 딱이지. 가져오면 내가 강철 검을 직접 벼려 주지!';
      if (done('q07')) return '그 강철 검 잘 쓰고 있나? 강화는 언제든 여기서 받을 수 있어. 강화의 파편만 가져오면 되지!';
      if (done('q01')) return '어서 와, 젊은이! 무기 제작도 강화도 내게 맡기게.\n좋은 쇠는 좋은 모험을 부르는 법이지. 마침 슬라임 젤리가 필요했는데…';
      return '불꽃 활활! 대장장이 벤이야. 검을 다루려면 먼저 길드장 로웬을 찾아가 보게.';
    },
    hints: [
      '강화의 파편은 버섯숲과 바람언덕 몬스터가 가끔 떨어뜨려. 모아 오면 반드시 +5까지 벼려 주지!',
      '미아 그 괴짜 약사가 자꾸 내 화로 재를 약에 넣겠다고 해… 허허, 못 말려.',
      '장비는 수치만 오르는 게 아니야. 입으면 모습도 달라져서 모험이 두 배로 신나지.',
    ],
  },
  mia: {
    id: 'mia', name: '약사 미아', role: '약사 · 연금술사', map: 'village', x: 22, y: 14, look: 'mia',
    quests: ['q10'], shop: 'general', smith: false, apt: '약국',
    line(G) {
      const S = G.S, done = (id) => S.quests[id] === 'done', act = (id) => S.quests[id] && S.quests[id].active;
      if (S.bossDefeated) return '포자 농도가 절반으로 줄었어요. 역시 수호자의 기운이 정상으로 돌아온 거지요. 실험 기록이 한 권 더 늘었습니다.';
      if (done('q06') || act('q10') || done('q10')) return '바람언덕 늑대의 송곳니에는 진통 성분이 있지요. 2개만 구해 오시겠어요? 사례는 톡톡히 해 드리죠.';
      if (done('q04') || done('q05')) return '포자 표본을 보니 기운이 한쪽으로 쏠려 있군요… 바람언덕 유적 쪽에서 뭔가 새어 나오는지도 몰라요.';
      if (done('q01')) return '어머, 새 모험가군요. 물약은 내가 드릴게요. 다치기 전에 사 두는 편이 좋아요.\n아, 혹시 포자 표본을 본 적 있나요? 요즘 숲이 심상치 않거든요.';
      return '어서 오세요. 약사 미아입니다. 약초가 모자라 연구실이 텅텅 비었지 뭐예요.';
    },
    hints: [
      '물약은 빠른 슬롯 1번(HP)·2번(MP)으로도 바로 마실 수 있어요.',
      '토토가 키우는 버섯 포자는 내 연구의 핵심이지요. 그 아이는 소피의 편지를 받으면 신나서 소리를 지를 거예요.',
      '고급 회복 물약은 모르가 같은 큰 상대에게 꼭 필요하답니다.',
    ],
  },
  amel: {
    id: 'amel', name: '촌장 아멜', role: '초록마을 촌장', map: 'village', x: 6, y: 14, look: 'amel',
    quests: [], shop: null, smith: false, apt: '마을 회관 앞',
    line(G) {
      const S = G.S, done = (id) => S.quests[id] === 'done', act = (id) => S.quests[id] && S.quests[id].active;
      if (S.bossDefeated) return '우리 마을이 이렇게 평화로운 건 자네 덕이네. 저녁에는 광장에 모여 함께 잔치를 하세!\n모르가도 다시 숲을 지켜 줄 것이야.';
      if (done('q14') || act('q16')) return '모르가는 옛날 내가 아장아장 걷던 시절에도 숲을 지켜 주었지…\n제발, 제정신을 되찾을 수 있도록 도와주게.';
      if (done('q06')) return '포자의 안개라… 내 어릴 적 어른신들이 "고목이 아플 때 숲도 아프다"고 하셨지.\n바람언덕의 빈이 그 기록을 읽을 줄 안다네.';
      if (done('q02') || done('q03')) return '몬스터들이 흥분하는 건 처음이야. 자네가 조사해 주니 마음이 놓이는군.\n물자가 끊긴 것도 사실이라, 벤과 미아에게 이야기를 나눠 보게.';
      if (done('q01')) return '모험가가 되어 주어 고맙네. 이 마을의 오랜 걱정거리를 자네에게 부탁하겠네.';
      return '허허, 어서 오게. 초록마을 촌장 아멜이오. 마을에 일이 생겨 걱정이 많다네.\n길드장 로웬이 자네를 기다리고 있소.';
    },
    hints: [
      '초록마을은 오래전 고목의 수호자 모르가가 지켜 주었다는 옛이야기가 전해지오.',
      '소피는 마을의 자랑이오. 그 아이 덕에 길 잃는 모험가가 없지.',
      '이 마을엔 대장장이 하나, 약사 하나, 방어구 상인 하나… 작지만 알찬 살림이오.',
    ],
  },
  ria: {
    id: 'ria', name: '방어구 상인 리아', role: '방어구 상인', map: 'village', x: 31, y: 14, look: 'ria',
    quests: ['q11'], shop: 'armor', smith: false, apt: '방어구점',
    line(G) {
      const S = G.S, done = (id) => S.quests[id] === 'done', act = (id) => S.quests[id] && S.quests[id].active;
      if (S.bossDefeated) return '모르가 전설이 진짜였네요! 오늘은 자유 탐험 기념으로 방어구 구경 오시면 제가 친절하게 설명해 드릴게요!';
      if (act('q11')) return '바람언덕 고슴도치 가시 3개만 모아 오시면 가죽 갑옷을 드릴게요! 고슴도치는 몸을 말고 굴러오니 점프로 피하세요!';
      if (done('q06') || done('q12')) return '가시 채집 부탁이에요! 고슴도치는 바람언덕에 있죠. 3개만 모아 오세요!';
      if (done('q02') || done('q01')) return '어서 오세요! 갑옷은 \'리아의 방어구점\'에서! 가죽 장비는 초반에 최고예요.\n바람언덕에 갈 때는 바람의 장화도 챙기고요!';
      return '어서 오세요~ 리아의 방어구점이에요! 갑옷을 입으면 외형도 바뀌고, 공격 한 대 더 버틸 수 있어요.';
    },
    hints: [
      '투구·상의·하의·장갑·신발·망토·목걸이·반지, 9칸을 다 채워 보세요!',
      '가죽 모자와 가죽 갑옷은 초반에 아주 든든해요. 강철 장비는 Lv.5부터!',
      '벤 씨가 내가 고른 가죽 재질을 보고는 "이건 내가 쓰던 걸 왜 달랑달랑 붙이냐"고 했지만… 무시했어요.',
    ],
  },
  toto: {
    id: 'toto', name: '숲 안내인 토토', role: '버섯숲 안내인', map: 'forest', x: 6, y: 24, look: 'toto',
    quests: ['q04', 'q05', 'q13'], shop: null, smith: false, apt: '버섯숲 안내소',
    line(G) {
      const S = G.S, done = (id) => S.quests[id] === 'done', act = (id) => S.quests[id] && S.quests[id].active;
      if (S.bossDefeated) return '모르가 할아버지가 돌아오셨어! 숲의 바람이 다시 따뜻해졌어. 고마워, 모험가!';
      if (done('q05') || act('q13')) return '높은 발판 위에 반짝이는 상자가 있어! 밧줄을 잘 타고 올라가 봐! S키로 내려가고 Space로 올라가면 돼!';
      if (act('q05')) return '고목 박쥐들은 위쪽 발판 근처를 날아다녀. 4마리만 쫓아내 줘!';
      if (act('q04')) return '나무버섯이 흩뿌린 포자를 4개만 모아 줘! 숲속 깊은 곳에 많아.';
      if (done('q04')) return '우와, 포자 색이 평소랑 달라! 위로 갈수록 더 진해… 박쥐들도 안절부절이고 있어!';
      if (done('q08')) return '소피 누나가 편지를 보냈다고? 헤헤, 나도 누나한테 답장 쓸래!\n그보다 숲이 이상해. 나무버섯 포자가 반짝거리면서 흩날려!';
      return '어! 초록마을에서 온 거야? 나는 버섯숲 안내인 토토야! 발판과 밧줄 조심해서 올라와!';
    },
    hints: [
      '밧줄 앞에서 W를 누르면 올라가거나 내려갈 수 있어요! 점프(Space)로 밧줄에서 뛰어내릴 수도 있고요!',
      '나무버섯은 포자를 멀리서 쏘아요. 한 대 치고 빠지면 쉬워요!',
      '오른쪽 끝 포탈로 바람언덕에 갈 수 있어요. 늑대는 몸을 낮추면 돌진 준비!',
    ],
  },
  bin: {
    id: 'bin', name: '탐험가 빈', role: '바람언덕 경비 · 기록지기', map: 'hill', x: 4, y: 23, look: 'bin',
    quests: ['q15'], shop: null, smith: false, apt: '바람언덕 초입',
    line(G) {
      const S = G.S, done = (id) => S.quests[id] === 'done', act = (id) => S.quests[id] && S.quests[id].active;
      if (S.bossDefeated) return '고목의 둥지가 조용해졌다. 오늘은 언덕 정상 위로 별이 잘 보이는군.\n…수고했다, 모험가.';
      if (act('q15')) return '골렘 핵 두 개를 모아 오면 유적의 문양을 해독할 수 있어. 돌아가는 골렘에게서 얻지.';
      if (done('q12') || done('q14')) return '기록에 따르면 고목의 수호자 모르가는 원래 이 숲을 지키던 존재였다.\n균열이 생긴 뒤로 폭주하고 있지. 유적 문양을 해독하려면 골렘 핵이 필요해.';
      if (done('q06')) return '여기까지 왔군. 바람언덕 유적에 오래된 기록이 남아 있다. 골렘들이 지키고 있어.';
      if (done('q01')) return '바람언덕 경비의 빈이다. 늑대와 골렘은 강하니 장비를 갖추고 오는 게 좋아.';
      return '…바람언덕은 지금 위험하다. 준비 없이 오지 마라.';
    },
    hints: [
      '골렘은 느리지만 내려치는 주먹이 아주 아프다. 팔을 든 기세가 보이면 뒤로 빠져라.',
      '고슴도치가 몸을 말고 굴러오면 점프로 넘거나 뒤로 빠지면 된다.',
      '언덕 꼭대기 포탈 너머가 고목의 둥지다. Lv.8 이상은 되어야 버틸 수 있을 것이다.',
    ],
  },
};
AK.NPC_LIST = Object.values(AK.NPCS);

// ---------- 퀘스트 (16종 — 스토리·체크리스트·지역·보상) ----------
// type: talk / kill / collect / deliver / chest
AK.QUESTS = {
  q01: {
    id: 'q01', title: '모험가 등록', chapter: 1, giver: 'rowen', type: 'talk', target: 'rowen', count: 1, map: 'village',
    story: '초록마을에 새로운 모험가가 찾아왔다. 최근 마을 외곽 몬스터들이 유난히 흥분하고 물자길이 끊겼다는 소문이 돌고 있다. 길드장 로웬에게 모험가 등록을 마치고, 마을의 걱정거리를 하나씩 풀어 보자.',
    steps: ['길드장 로웬과 대화해 모험가 등록하기'],
    region: '초록마을 · 길드 앞', report: '길드장 로웬에게 등록 확인',
    reward: { exp: 30, gold: 60, items: [{ id: 'potion_hp_s', n: 3 }, { id: 'apple', n: 2 }] },
    next: ['q02', 'q07', 'q08'],
  },
  q02: {
    id: 'q02', title: '외곽의 작은 소란', chapter: 1, giver: 'rowen', type: 'kill', target: 'slime', count: 5, map: 'forest',
    story: '평화롭던 버섯숲 입구의 풀잎 슬라임들이 갑자기 마을 외곽까지 내려와 통통 튀고 있다. 로웬은 녀석들을 잠재워 숲 입구의 흐름을 먼저 살펴보자고 한다.',
    steps: ['버섯숲 입구의 풀잎 슬라임 처치', '길드장 로웬에게 보고'],
    region: '버섯숲 입구', report: '길드장 로웬에게 보고',
    reward: { exp: 45, gold: 70, items: [{ id: 'potion_hp_s', n: 2 }] },
    next: ['q03'],
  },
  q03: {
    id: 'q03', title: '달팽이의 행렬', chapter: 1, giver: 'rowen', type: 'kill', target: 'snail', count: 4, map: 'forest',
    story: '달팽이들이 평소 가지 않던 짐수레 길로 줄지어 기어가며 상인들의 물자를 막고 있다. 짙은 안개 냄새가 나는 쪽으로 방향을 바꾼 것 같다.',
    steps: ['버섯숲의 달팽이 처치', '길드장 로웬에게 보고'],
    region: '버섯숲 · 풀밭 길', report: '길드장 로웬에게 보고',
    reward: { exp: 60, gold: 90, items: [{ id: 'potion_mp_s', n: 2 }, { id: 'apple', n: 2 }] },
    next: ['q06', 'q09'],
  },
  q06: {
    id: 'q06', title: '포자의 안개', chapter: 2, giver: 'rowen', type: 'kill', target: 'mushroom', count: 5, map: 'forest',
    story: '버섯숲 깊은 곳의 나무버섯들이 반짝이는 포자를 흩뿌리며 숲을 뒤덮고 있다. 포자 속에는 낯선 기운이 섞여 있다는 소문. 녀석들을 잠재우고 단서를 찾아보자.',
    steps: ['버섯숲 깊은 곳의 나무버섯 처치', '길드장 로웬에게 보고'],
    region: '버섯숲 · 깊은 곳', report: '길드장 로웬에게 보고',
    reward: { exp: 85, gold: 130, items: [{ id: 'potion_hp_s', n: 3 }] },
    next: ['q12', 'q10', 'q11'],
  },
  q07: {
    id: 'q07', title: '벤의 첫 거래', chapter: 1, giver: 'ben', type: 'collect', target: 'slime_jelly', count: 3, map: 'forest',
    story: '대장장이 벤은 슬라임 젤리가 쇠 담금질에 좋다며, 3개만 가져오면 직접 벌려 준 강철 검을 주겠다고 한다. 벤은 "좋은 쇠는 좋은 모험을 부른다"가 입버릇이다.',
    steps: ['풀잎 슬라임에게서 슬라임 젤리 모으기', '대장장이 벤에게 전달'],
    region: '버섯숲 입구', report: '대장장이 벤에게 전달',
    reward: { exp: 45, gold: 80, items: [{ id: 'iron_sword', n: 1 }] },
    next: [],
  },
  q08: {
    id: 'q08', title: '소피의 편지', chapter: 1, giver: 'sophie', type: 'deliver', target: 'toto', item: 'letter', count: 1, map: 'forest',
    story: '안내인 소피가 버섯숲 안내인 토토에게 편지를 보내 달라며 봉투를 건넸다. "토토가 어릴 적부터 숲을 좋아하던 친구라, 요즘 숲이 심상치 않아 걱정된다"고 한다.',
    steps: ['버섯숲 안내소의 토토에게 편지 전달'],
    region: '버섯숲 · 안내소', report: '안내인 토토에게 전달',
    reward: { exp: 40, gold: 60, items: [{ id: 'potion_hp_s', n: 3 }] },
    next: ['q04'],
  },
  q04: {
    id: 'q04', title: '토토의 포자 관찰', chapter: 2, giver: 'toto', type: 'collect', target: 'mushroom_spore', count: 4, map: 'forest',
    story: '토토는 숲의 포자가 평소와 다른 색으로 반짝인다며, 나무버섯이 흩뿌린 포자 주머니 4개를 모아 오면 함께 관찰하자고 한다. 수호자의 기운이 흩어졌다는 단서의 시작이다.',
    steps: ['나무버섯에게서 버섯 포자 모으기', '숲 안내인 토토에게 전달'],
    region: '버섯숲 · 깊은 곳', report: '숲 안내인 토토에게 전달',
    reward: { exp: 70, gold: 110, items: [{ id: 'leather_pants', n: 1 }] },
    next: ['q05', 'q13'],
  },
  q05: {
    id: 'q05', title: '숲의 박쥐들', chapter: 2, giver: 'toto', type: 'kill', target: 'bat', count: 4, map: 'forest',
    story: '고목 박쥐들이 둥지 쪽에서 날아와 버섯숲 상단 발판을 어지럽히고 있다. 토토는 박쥐들이 겁을 먹으면 둥지 쪽으로 돌아간다며, 4마리만 쫓아내 달라고 부탁한다.',
    steps: ['버섯숲 상단의 고목 박쥐 쫓아내기', '숲 안내인 토토에게 보고'],
    region: '버섯숲 · 상단 발판', report: '숲 안내인 토토에게 보고',
    reward: { exp: 80, gold: 120, items: [{ id: 'potion_mp_s', n: 2 }] },
    next: [],
  },
  q09: {
    id: 'q09', title: '달팽이 껍질 수집', chapter: 2, giver: 'sophie', type: 'collect', target: 'snail_shell', count: 4, map: 'forest',
    story: '소피는 나선무늬 달팽이 껍질로 버섯숲 이정표 등불을 만들고 싶어 한다. 안개가 짙어지면서 길 잃는 모험가가 늘고 있기 때문이다.',
    steps: ['달팽이에게서 달팽이 껍질 모으기', '안내인 소피에게 전달'],
    region: '버섯숲 · 풀밭 길', report: '안내인 소피에게 전달',
    reward: { exp: 65, gold: 100, items: [{ id: 'potion_mp_s', n: 2 }] },
    next: [],
  },
  q10: {
    id: 'q10', title: '진통제 한 첩', chapter: 3, giver: 'mia', type: 'collect', target: 'wolf_fang', count: 2, map: 'hill',
    story: '약사 미아는 바람언덕 늑대의 송곳니에 들어 있는 진통 성분으로 고급 물약을 만들겠다고 한다. 위험한 언덕이지만 사례가 톡톡하다.',
    steps: ['숲의 늑대에게서 늑대 송곳니 모으기', '약사 미아에게 전달'],
    region: '바람언덕', report: '약사 미아에게 전달',
    reward: { exp: 120, gold: 150, items: [{ id: 'potion_hp_m', n: 2 }, { id: 'potion_mp_m', n: 1 }] },
    next: [],
  },
  q11: {
    id: 'q11', title: '리아의 가시 주문', chapter: 3, giver: 'ria', type: 'collect', target: 'hedgehog_quill', count: 3, map: 'hill',
    story: '리아는 고슴도치 가시로 가벼운 가죽 갑옷 안감을 만들겠다고 한다. 바람언덕에서 굴러오는 고슴도치를 조심하라고 당부한다.',
    steps: ['바람언덕 고슴도치에게서 가시 모으기', '방어구 상인 리아에게 전달'],
    region: '바람언덕', report: '방어구 상인 리아에게 전달',
    reward: { exp: 110, gold: 160, items: [{ id: 'leather_top', n: 1 }] },
    next: [],
  },
  q12: {
    id: 'q12', title: '바람언덕의 늑대', chapter: 3, giver: 'rowen', type: 'kill', target: 'wolf', count: 5, map: 'hill',
    story: '버섯숲의 포자 안개가 걷히자 바람언덕의 늑대 무리가 영역을 넓히고 있다. 로웬은 언덕의 흐름을 잡아야 고목의 둥지로 가는 길이 열린다고 말한다.',
    steps: ['바람언덕의 숲의 늑대 처치', '길드장 로웬에게 보고'],
    region: '바람언덕', report: '길드장 로웬에게 보고',
    reward: { exp: 130, gold: 200, items: [{ id: 'potion_hp_m', n: 2 }] },
    next: ['q14', 'q15'],
  },
  q13: {
    id: 'q13', title: '높은 발판의 보물상자', chapter: 2, giver: 'toto', type: 'chest', target: 'ch_forest_top', count: 1, map: 'forest',
    story: '토토는 버섯숲 가장 높은 발판 위에 반짝이는 보물상자가 있다며, 밧줄을 잘 타고 올라가 열어 보라고 한다. 안개 너머에서 누가 남긴 것일까?',
    steps: ['버섯숲 상단 발판의 보물상자 열기', '숲 안내인 토토에게 이야기하기'],
    region: '버섯숲 · 상단 발판', report: '숲 안내인 토토에게 보고',
    reward: { exp: 90, gold: 150, items: [{ id: 'leather_cap', n: 1 }] },
    next: [],
  },
  q14: {
    id: 'q14', title: '작은 골렘 시험', chapter: 3, giver: 'rowen', type: 'kill', target: 'golem', count: 3, map: 'hill',
    story: '바람언덕 상단의 작은 골렘들은 옛 수호자의 문양을 지키며 돌아다닌다. 로웬은 녀석들을 상대해 보면 고목의 둥지에 들어갈 힘이 있는지 알 수 있다고 한다.',
    steps: ['바람언덕의 작은 골렘 처치', '길드장 로웬에게 보고'],
    region: '바람언덕 · 고지대', report: '길드장 로웬에게 보고',
    reward: { exp: 170, gold: 280, items: [{ id: 'iron_helm', n: 1 }] },
    next: ['q16'],
  },
  q15: {
    id: 'q15', title: '유적의 옛 기록', chapter: 3, giver: 'bin', type: 'collect', target: 'golem_core', count: 2, map: 'hill',
    story: '탐험가 빈은 바람언덕 유적의 문양을 해독하려면 골렘의 핵이 필요하다고 한다. 핵에 새겨진 문양은 오래전 이 숲을 지키던 수호자에 대한 기록이다.',
    steps: ['작은 골렘에게서 골렘 핵 모으기', '탐험가 빈에게 전달'],
    region: '바람언덕 · 고지대', report: '탐험가 빈에게 전달',
    reward: { exp: 150, gold: 220, items: [{ id: 'wind_boots', n: 1 }] },
    next: [],
  },
  q16: {
    id: 'q16', title: '고목의 수호자 모르가', chapter: 4, giver: 'rowen', type: 'kill', target: 'morgan', count: 1, map: 'nest',
    story: '기록은 말한다. 고목의 수호자 모르가가 원래 이 숲을 지키던 어진 존재였다는 것을. 균열로 인해 폭주하는 모르가를 물리쳐, 파괴가 아닌 진정으로 숲의 조화를 되찾자.',
    steps: ['고목의 둥지에서 모르가의 폭주 잠재우기', '초록마을 길드장 로웬에게 보고'],
    region: '고목의 둥지 · 깊은 곳', report: '길드장 로웬에게 보고',
    reward: { exp: 300, gold: 500, items: [{ id: 'hero_cape', n: 1 }] },
    next: [],
  },
};

// ---------- 스토리 컷신 ----------
AK.CUTSCENES = {
  ch2: [
    { who: 'narrator', name: '', text: '초록마을을 나선 지 얼마 지나지 않아, 버섯숲의 공기가 낯설게 반짝인다.' },
    { who: 'toto', text: '어! 숲의 포자가 평소랑 달라… 반짝이면서 어딘가로 흘러가고 있어!' },
    { who: 'narrator', name: '', text: '포자 너머, 흩어진 수호자의 기운이 숲을 불안하게 만들고 있다.' },
  ],
  ch3: [
    { who: 'narrator', name: '', text: '포자의 안개를 지나 바람언덕에 올랐다. 오래된 유적의 돌문이 숨을 쉬듯 빛난다.' },
    { who: 'bin', text: '…여기까지 왔군. 기록에 따르면 고목의 수호자 모르가는 원래 이 숲을 지키던 존재였다.' },
    { who: 'bin', text: '균열이 생긴 뒤로 폭주하고 있지. 부수려 하지 말고, 잠재워야 한다.' },
  ],
  ch4: [
    { who: 'narrator', name: '', text: '고목의 둥지. 거대한 고목의 뿌리가 마치 심장처럼 고동친다.' },
    { who: 'rowen', text: '모르가는 원래 이 숲의 수호자였네. 부탁하네 — 폭주를 잠재워 주게.' },
  ],
  boss: [
    { who: 'morgan', text: '…누구냐. 나의 숲에 발을 들인 자여…' },
    { who: 'morgan', text: '고통이… 멈추지 않는다… 숲을… 지켜야 하는데…!' },
    { who: 'narrator', name: '', text: '고목의 수호자 모르가의 눈이 붉게 타오른다. 폭주를 잠재우자!' },
  ],
  epilogue: [
    { who: 'morgan', text: '…아아, 바람이… 다시 숲의 냄새를 품고 있구나…' },
    { who: 'morgan', text: '작은 모험가여, 고맙다. 이제 이 숲은 다시 스스로 숨을 쉴 수 있겠지.' },
    { who: 'narrator', name: '', text: '고목의 잎사귀가 금빛으로 쏟아지며, 숲과 마을을 덮었던 안개가 걷힌다.' },
    { who: 'sophie', text: '하율 님! 마을 광장에 축하 잔치 분위기예요. 숲이 다시 평화로워졌어요!' },
    { who: 'narrator', name: '', text: '초록마을과 버섯숲에 평화가 돌아왔다. 이제 자유롭게 모험을 이어 가자.' },
  ],
};

// ---------- 월드맵 정보 ----------
AK.WORLD_MAPS = [
  { id: 'village', name: '초록마을', sub: '평화로운 시작의 마을', lv: 'Lv.1~', color: '#6fbf4a', connects: ['forest'] },
  { id: 'forest', name: '버섯숲', sub: '포자의 안개가 깃든 숲', lv: 'Lv.2~5', color: '#3f9d5a', connects: ['village', 'hill'] },
  { id: 'hill', name: '바람언덕', sub: '유적과 오래된 기록의 언덕', lv: 'Lv.5~9', color: '#d8b04a', connects: ['forest', 'nest'] },
  { id: 'nest', name: '고목의 둥지', sub: '고목의 수호자 모르가', lv: 'Lv.8~', color: '#c0692a', connects: ['hill'] },
];
AK.MAP_ORDER = ['village', 'forest', 'hill', 'nest'];
