/* ============================================================
 * js/world.js : 지역(맵) 정의 — 바닥/포탈/NPC/몬스터 고정 스폰
 *  · 2026-12-28 6차: 공중 지형(플랫폼) 완전 제거 — 모든 맵이 바닥 평지
 *  · 2026-12-28 6차: 레벨 안내 표지판 삭제
 *  · 2026-12-28 12.28 업데이트: NPC 4인 이름 통일(마커스·브론·실비아·알데릭),
 *    대화(greet/bye) 추가, BOSS 왕의 영역 끝에 경호원 NPC 배치
 * ============================================================ */
(function (global) {
  'use strict';
  const CFG = global.SL.CFG;
  const GY = CFG.VIEW.GROUND_Y; // 208

  /* NPC 6명 + 경호원 (기획서 9절 / 12.28 업데이트 2장) */
  const NPCS = {
    weapon_merchant: {
      id: 'weapon_merchant', name: '마커스', role: 'shop', x: 118, look: 'weapon', shopTitle: '마커스의 무기 상점',
      greet: ['마커스의 호화로운 무기 상점! 어떤 게 필요한가?'],
      bye: '방문해 줘서 고맙네!',
      lines: ['마커스의 호화로운 무기 상점! 어떤 게 필요한가?', '막대기 50G와 무기 파괴 방지권 500G를 재고 무제한으로 판매하고 있지!'],
    },
    blacksmith: {
      id: 'blacksmith', name: '브론', role: 'smith', x: 246, look: 'smith', shopTitle: '브론의 대장간',
      greet: ['나는 초록샘 마을 최고의 대장장이, 브론일세!'],
      bye: '다음에 또 오라고! 크하하!',
      lines: ['나는 초록샘 마을 최고의 대장장이, 브론일세!', '무기 강화는 단계 제한이 없어! +10, +20, +100까지 계속 올라가.'],
    },
    loot_merchant: {
      id: 'loot_merchant', name: '알데릭', role: 'loot', x: 382, look: 'loot', shopTitle: '알데릭의 전리품 상점',
      greet: ['슬라임의 전리품… 나한테 팔아!'],
      bye: '헤헤… 또 얻게 되면 나한테 줘…',
      lines: ['슬라임의 전리품… 나한테 팔아!', '점액은 내가 다 사지. 빛나는 전리품은 값이 10배야!'],
    },
    potion_merchant: {
      id: 'potion_merchant', name: '실비아', role: 'potion', x: 516, look: 'potion', shopTitle: '실비아의 물약 상점',
      greet: ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'],
      bye: '방문해 주셔서 감사합니다! 또 오세요~',
      lines: ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?', '하위 HP 물약은 20골드! 최대 HP의 10%를 회복하고 쿨타임은 5초예요.'],
    },
    villager: {
      id: 'villager', name: '마을 주민', role: 'quest', x: 668, look: 'villager',
      lines: ['요즘 초원 슬라임들이 평소와 다르게 공격적이래요…'],
    },
    traveler: {
      id: 'traveler', name: '여행자', role: 'quest', x: 806, look: 'traveler',
      lines: ['여기저기 돌아다니는 여행자예요. 습지 쪽 길을 알고 있어요.'],
    },
    /* 12.28: 다음 마을 입구 경호원 — 칠흑빛 점액(모험가의 증표) 1개 제출 시 통과 */
    guard: {
      id: 'guard', name: '경호원', role: 'guard', x: 606, look: 'guard', map: 'boss',
      greet: ['잠깐. 이 앞은 아무나 들어갈 수 없네.', '모험가의 증표, 칠흑빛 점액을 가진 자만 통과할 수 있어.'],
      lines: ['잠깐. 이 앞은 아무나 들어갈 수 없네.', '모험가의 증표, 칠흑빛 점액을 가진 자만 통과할 수 있어.'],
    },
  };

  /* 맵 데이터 */
  const MAP_DATA = {
    town: {
      id: 'town',
      w: CFG.MAPS.town.w,
      npcs: ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'villager', 'traveler'],
      portals: [
        { side: 'right', to: 'meadow', label: '1-1 초원 →' },
      ],
      signs: [
        { x: 60, y: GY - 42, text: '초록샘 마을', big: true },
        { x: 118, y: GY - 66, text: '마커스', npc: true },
        { x: 246, y: GY - 66, text: '브론', npc: true },
        { x: 382, y: GY - 66, text: '알데릭', npc: true },
        { x: 516, y: GY - 66, text: '실비아', npc: true },
        { x: 668, y: GY - 66, text: '마을 주민', npc: true },
        { x: 806, y: GY - 66, text: '여행자', npc: true },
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

  /* 모든 몬스터 ID 목록 (고정) */
  const MONSTER_IDS = [];
  Object.values(MAP_DATA).forEach(function (m) {
    if (m.spawns) m.spawns.forEach(function (s) { MONSTER_IDS.push(s.id); });
  });

  global.SL.World = { NPCS: NPCS, MAP_DATA: MAP_DATA, MONSTER_IDS: MONSTER_IDS, GY: GY };
})(window);
