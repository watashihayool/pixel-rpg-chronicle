/* ============================================================
 * js/world.js : 지역(맵) 정의 — 바닥/포탈/NPC/몬스터 고정 스폰
 *  2026-12-29 라운드 13~14 (모험의 숲 RPG 0.3v):
 *   · 초록샘 마을의 1-1 초원 포탈 앞에 포탈지기 스누즈(앉아 있음 → 첫 사망 후 포탈을 막고 마을 귀환서 판매) — 라운드 14d에서 1-1 초원 → 마을 포탈 앞으로 이동
 *   · 퀘스트 전면 교체로 마을 주민·여행자 제거, 마커스·알데릭·실비아·브론·경호원·스누즈만 유지
 *   · 라운드 14j: 초록샘 마을에 상점 건물 3채(대장간·전리품 상점·물약 상점) — 브론·알데릭·실비아 뒤에 배치
 * ============================================================ */
(function (global) {
  'use strict';
  const CFG = global.SL.CFG;
  const GY = CFG.VIEW.GROUND_Y; // 208

  const NPCS = {
    weapon_merchant: {
      id: 'weapon_merchant', name: '마커스', role: 'shop', x: 118, look: 'weapon', shopTitle: '마커스의 무기 상점',
      greet: ['마커스의 호화로운 무기 상점! 어떤 게 필요한가?'],
      bye: '방문해 줘서 고맙네!',
      lines: ['마커스의 호화로운 무기 상점! 어떤 게 필요한가?'],
    },
    blacksmith: {
      id: 'blacksmith', name: '브론', role: 'smith', x: 246, look: 'smith', shopTitle: '브론의 대장간',
      greet: ['나는 초록샘 마을의 최고 대장간 브론일세!'],
      bye: '다음에 또 오라고! 크하하!',
      lines: ['나는 초록샘 마을의 최고 대장간 브론일세!'],
    },
    loot_merchant: {
      id: 'loot_merchant', name: '알데릭', role: 'loot', x: 382, look: 'loot', shopTitle: '알데릭의 전리품 상점',
      greet: ['슬라임의 전리품… 나한테 팔아!'],
      bye: '헤헤… 또 얻게 되면 나한테 줘…',
      lines: ['슬라임의 전리품… 나한테 팔아!'],
    },
    potion_merchant: {
      id: 'potion_merchant', name: '실비아', role: 'potion', x: 516, look: 'potion', shopTitle: '실비아의 물약 상점',
      greet: ['안녕하세요~ 저는 실비아에요~'],
      bye: '그러면 다음에 또 오세요~ 이왕이면 안다치는게 좋지만!',
      lines: ['안녕하세요~ 저는 실비아에요~'],
    },
    guard: {
      id: 'guard', name: '경호원', role: 'guard', x: 606, look: 'guard', map: 'boss',
      greet: ['잠깐. 이 앞은 아무나 들어갈 수 없네.', '모험가의 증표를 가진 자만 통과할 수 있어.'],
      lines: ['잠깐. 이 앞은 아무나 들어갈 수 없네.', '모험가의 증표를 가진 자만 통과할 수 있어.'],
    },
    /* 2026-12-29 라운드 14d: 초록샘 마을 1-1 초원 포탈(오른쪽 끝, 포탈 아치 x 940~960) 바로 앞 x=912 (앉아 있다가 첫 사망 후 포탈을 막고 마을 귀환서 판매) */
    snooze: {
      id: 'snooze', name: '포탈지기 스누즈', role: 'snooze', x: 912, look: 'snooze', map: 'town',
      greet: ['쿨쿨… (자는 것 같다)'],
      bye: '당신의 모험에 행운이 있기를!',
      lines: ['쿨쿨… (자는 것 같다)'],
    },
  };

  /* 맵 데이터 */
  const MAP_DATA = {
    town: {
      id: 'town',
      w: CFG.MAPS.town.w,
      npcs: ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'snooze'],
      /* 2026-12-29 라운드 14j: 마을 상점 건물 3채 — 각 NPC 바로 뒤·같은 바닥선(GY)에 배치 (건물은 뒤 레이어, NPC·이름표가 앞) */
      buildings: [
        { key: 'shop_forge', npc: 'blacksmith' },
        { key: 'shop_loot', npc: 'loot_merchant' },
        { key: 'shop_potion', npc: 'potion_merchant' },
      ],
      portals: [
        { side: 'right', to: 'meadow', label: '1-1 초원 →' },
      ],
      signs: [
        { x: 60, y: GY - 42, text: '초록샘 마을', big: true },
        { x: 118, y: GY - 66, text: '마커스', npc: true },
        { x: 246, y: GY - 66, text: '브론', npc: true },
        { x: 382, y: GY - 66, text: '알데릭', npc: true },
        { x: 516, y: GY - 66, text: '실비아', npc: true },
      ],
    },
    meadow: {
      id: 'meadow',
      w: CFG.MAPS.meadow.w,
      portals: [
        { side: 'left', to: 'town', label: '← 초록샘 마을' },
        { side: 'right', to: 'swamp', label: '1-2 습지 →' },
      ],
      signs: [
        { x: 40, y: GY - 40, text: '← 마을' },
        { x: 420, y: GY - 76, text: '1-1 초원' },
      ],
      spawns: [
        { id: 'green_A', type: 'green', x: 214 }, { id: 'green_B', type: 'green', x: 388 },
        { id: 'green_C', type: 'green', x: 572 }, { id: 'green_D', type: 'green', x: 748 },
        { id: 'green_E', type: 'green', x: 986 },
      ],
    },
    swamp: {
      id: 'swamp',
      w: CFG.MAPS.swamp.w,
      portals: [
        { side: 'left', to: 'meadow', label: '← 1-1 초원' },
        { side: 'right', to: 'nest', label: '1-3 붉은 둥지 →' },
      ],
      signs: [
        { x: 420, y: GY - 76, text: '1-2 습지' },
      ],
      spawns: [
        { id: 'yellow_A', type: 'yellow', x: 306 }, { id: 'yellow_B', type: 'yellow', x: 590 },
        { id: 'yellow_C', type: 'yellow', x: 852 },
      ],
    },
    nest: {
      id: 'nest',
      w: CFG.MAPS.nest.w,
      portals: [
        { side: 'left', to: 'swamp', label: '← 1-2 습지' },
        { side: 'right', to: 'boss', label: 'BOSS 왕의 영역 →' },
      ],
      signs: [
        { x: 420, y: GY - 76, text: '1-3 붉은 둥지' },
      ],
      spawns: [
        { id: 'red_A', type: 'red', x: 372 }, { id: 'red_B', type: 'red', x: 868 },
      ],
    },
    boss: {
      id: 'boss',
      w: CFG.MAPS.boss.w,
      npcs: ['guard'],
      portals: [
        { side: 'left', to: 'nest', label: '← 1-3 붉은 둥지' },
      ],
      signs: [
        { x: 336, y: GY - 96, text: '왕의 영역' },
        { x: 606, y: GY - 66, text: '경호원', npc: true },
      ],
      spawns: [],
      sealedGateX: 628,
    },
  };

  const MONSTER_IDS = [];
  Object.values(MAP_DATA).forEach(function (m) {
    if (m.spawns) m.spawns.forEach(function (s) { MONSTER_IDS.push(s.id); });
  });

  global.SL.World = { NPCS: NPCS, MAP_DATA: MAP_DATA, MONSTER_IDS: MONSTER_IDS, GY: GY };
})(window);
