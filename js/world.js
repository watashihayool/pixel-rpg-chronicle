/* ============================================================
 * js/world.js : 지역(맵) 정의 — 바닥/발판/포탈/NPC/몬스터 고정 스폰
 * ============================================================ */
(function (global) {
  'use strict';
  const CFG = global.SL.CFG;
  const GY = CFG.VIEW.GROUND_Y; // 208

  /* NPC 6명 (기획서 9절) */
  const NPCS = {
    weapon_merchant: { id: 'weapon_merchant', name: '무기 상인', role: 'shop', x: 118, look: 'weapon', lines: ['COMMON ★1 막대기와 무기 파괴 방지권(500G)을 판매하고 있어요! 재고는 무제한이에요.', '막대기는 기본 공격력이 +5 올라가고, 방지권은 +6 이상 강화에서 무기가 파괴되는 걸 막아 줘요.'] },
    blacksmith:      { id: 'blacksmith', name: '대장장이', role: 'smith', x: 246, look: 'smith', lines: ['무기 강화는 단계 제한이 없어! +10, +20, +100까지 계속 올라가.', '빛나는 전리품 1개만 가져오면 해당 계열 강화석 3개로 바꿔 줄게.'] },
    loot_merchant:   { id: 'loot_merchant', name: '전리품 상인', role: 'loot', x: 382, look: 'loot', lines: ['점액은 내가 다 사줄게. 빛나는 전리품은 값이 10배야!', '칠흑빛 점액은 소중하니까 최소 1개는 남겨 둘게.'] },
    potion_merchant: { id: 'potion_merchant', name: '물약 상인', role: 'potion', x: 516, look: 'potion', lines: ['하위 HP 물약은 최대 HP의 10%를 회복해 줘요. 쿨타임은 5초!', '물약은 20골드! 필요한 만큼 얼마든 챙겨 가세요.'] },
    villager:        { id: 'villager', name: '마을 주민', role: 'quest', x: 668, look: 'villager', lines: ['요즘 초원 슬라임들이 평소와 다르게 공격적이래요…'] },
    traveler:        { id: 'traveler', name: '여행자', role: 'quest', x: 806, look: 'traveler', lines: ['여기저기 돌아다니는 여행자예요. 습지 쪽 길을 알고 있어요.'] },
  };

  /* 맵 데이터 */
  const MAP_DATA = {
    town: {
      id: 'town',
      w: CFG.MAPS.town.w,
      platforms: [],
      npcs: ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'villager', 'traveler'],
      portals: [
        { side: 'right', to: 'meadow', label: '1-1 초원 →' },
      ],
      signs: [
        { x: 60, y: GY - 42, text: '초록샘 마을', big: true },
        { x: 118, y: GY - 66, text: '무기 상인' },
        { x: 246, y: GY - 66, text: '대장장이' },
        { x: 382, y: GY - 66, text: '전리품 상인' },
        { x: 516, y: GY - 66, text: '물약 상인' },
        { x: 668, y: GY - 66, text: '마을 주민' },
        { x: 806, y: GY - 66, text: '여행자' },
      ],
    },
    meadow: {
      id: 'meadow',
      w: CFG.MAPS.meadow.w,
      platforms: [
        { x: 176, y: 176, w: 88 }, { x: 264, y: 160, w: 96 }, { x: 520, y: 176, w: 88 }, { x: 608, y: 160, w: 80 }, { x: 840, y: 176, w: 96 },
      ],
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
      platforms: [
        { x: 168, y: 176, w: 80 }, { x: 248, y: 160, w: 88 }, { x: 540, y: 176, w: 88 }, { x: 628, y: 160, w: 80 }, { x: 860, y: 176, w: 88 },
      ],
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
      platforms: [
        { x: 252, y: 176, w: 92 }, { x: 344, y: 160, w: 80 }, { x: 620, y: 176, w: 88 }, { x: 708, y: 160, w: 88 },
      ],
      portals: [
        { side: 'left', to: 'swamp', label: '← 1-2 습지' },
        { side: 'right', to: 'boss', label: 'BOSS 왕의 영역 →' },
      ],
      signs: [
        { x: 420, y: GY - 76, text: '1-3 붉은 둥지' },
        { x: 420, y: GY - 64, text: '보스 권장 Lv.10' },
      ],
      spawns: [
        { id: 'red_A', type: 'red', x: 372 }, { id: 'red_B', type: 'red', x: 868 },
      ],
    },
    boss: {
      id: 'boss',
      w: CFG.MAPS.boss.w,
      platforms: [],
      portals: [
        { side: 'left', to: 'nest', label: '← 1-3 붉은 둥지' },
      ],
      signs: [
        { x: 336, y: GY - 96, text: '왕의 영역' },
        { x: 336, y: GY - 82, text: '권장 레벨 Lv.10' },
      ],
      spawns: [],
      sealedGateX: 628,
    },
  };

  /* 모든 몬스터 ID 목록 (고정) */
  const MONSTER_IDS = [];
  Object.values(MAP_DATA).forEach(function (m) {
    if (m.spawns) m.spawns.forEach(function (s) { MONSTER_IDS.push(s.id); });
  });

  global.SL.World = { NPCS: NPCS, MAP_DATA: MAP_DATA, MONSTER_IDS: MONSTER_IDS, GY: GY };
})(window);
