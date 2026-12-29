/* ============================================================
 * 2D 횡스크롤 RPG — 모험의 숲 RPG 0.2v (지역 1)
 * js/config.js : 모든 수치·공식·상수
 * ============================================================ */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------
   * 임시 설정 블록 (기획서 12절 "추가로 확정해야 할 사항")
   * ------------------------------------------------------------ */
  const PROVISIONAL = {
    note: '기획서 12절 미정 항목 임시 설정 — 확정값 아님',
    GAME_TITLE: '모험의 숲 RPG',          // 2026-12-29 라운드 13: 게임 이름 수정
    GAME_VERSION: '0.2v',                // 아직 정식 버전이 아님
    GAME_FULL: '모험의 숲 RPG 0.2v',
    GAME_SUBTITLE: '초록샘의 왕',        // 부제 (표시용)
    TOWN_NAME: '초록샘 마을',             // 마을 이름
    STICK_PRICE: 50,                      // 무기 상점: 막대기 가격 (기존 호환)
    POTION_PRICE: 20,                     // 물약 상점: 하위 HP 물약 가격
    PROTECT_PRICE: 500,                   // 무기 상점: 무기 파괴 방지권 가격
    STICK_ENHANCE_STONE: 'common',        // 막대기(★1)가 쓰는 강화석 종류
    STICK_ENHANCE_COEFF: 1,               // 막대기(★1) 강화석 소모 계수
    STICK_SKILL: {                        // 막대기 우클릭 고유 스킬
      name: '메가 스매시',
      desc: '전방을 크게 내려찍어 공격력 200% 피해 (모든 적 타격)',
      mult: 2.0,
      cooldown: 3,
      range: 52,
      height: 46,
    },
    BLACK_SLIME_PRICE: 100,               // 칠흑빛 점액 판매가
    SHINY_BLACK_PRICE: 1000,              // 빛나는 칠흑빛 점액 판매가 (일반가 ×10)
    SHINY_EXCHANGE_INPUT: 1,              // 빛나는 전리품 소모 수량 (1개)
    SHINY_EXCHANGE: {
      shiny_green: { stone: 'common', qty: 1 },
      shiny_yellow: { stone: 'common', qty: 2 },
      shiny_red: { stone: 'common', qty: 3 },
      shiny_black: { stone: 'uncommon', qty: 2 },
    },
    SHINY_STAGES: [
      { id: 'stage1', name: '스테이지 1', items: ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'],
        rows: [
          { item: 'shiny_green', area: '1-1 초원' },
          { item: 'shiny_yellow', area: '1-2 습지' },
          { item: 'shiny_red', area: '1-3 붉은 둥지' },
          { item: 'shiny_black', area: 'BOSS 왕의 영역' },
        ] },
    ],
    DIALOGUE_TYPE_MS: 26,
    TOWN_HEAL_INTERVAL: 1.0,
    TOWN_HEAL_PCT: 0.05,
    RETURN_SCROLL_PRICE: 10,              // 2026-12-29: 초록샘 마을 귀환서 10G (포탈지기 스누즈)
    CAPSULE_PRICE: 10,                    // 하위 캡슐형 HP 물약
    SPEED_POTION_PRICE: 30,               // 하위 신속 물약
    SPEED_POTION_MULT: 1.2,               // 5분간 이동속도 ×1.2
    SPEED_POTION_TIME: 300,               // 300초 (5분)
    CAPSULE_HEAL_PCT: 0.05,               // 최대 HP 5% 회복
    CAPSULE_COOLDOWN: 2,                  // 쿨타임 2초
    SHIELD_AFTER_RETURN_MS: 3000,         // 화면 복귀 후 보호막 3초 유지
  };

  /* ---------- 화면 / 렌더 ---------- */
  const VIEW = { W: 480, H: 270, TILE: 16, GROUND_Y: 208 };

  /* ---------- 월드 비율 스케일 (2026-12-29 라운드 14t) ----------
   * NB2 캐릭터(43×57 · SCALE 1)는 1픽셀도 건드리지 않고,
   * 포탈·몬스터(슬라임 3종 + 블랙 3종 + 분열체)·마을 소품·투사체를 캐릭터 키 57px 에 맞춰 키운다.
   *  · portal     : 32×80  (기존 20×40 → 캐릭터 57px 보다 큰 80px 아치)
   *  · slime 1.75 : 그린 16×12→28×21 · 옐로우 16×12→28×21 · 레드 20×20→35×35
   *                 블랙 그린 18×14→32×25 · 블랙 옐로우 18×14→32×25 · 블랙 레드 22×22→39×39
   *  · shard 1.75 : 분열체 10×10→18×18 (좌우 간격 16→28)
   *  · king  1.8  : 킹 슬라임 1페이즈 56×44→101×79  (3페이즈 최후의 발악 26×26 은 점프 회피 설계라 그대로)
   *  · prop  1.7  : 마을 소품(무기 거치대·모루·자루·물약 선반·이정표) 1.5~1.8배
   *  · projectile 1.4 : 옐로우 가시 9×5→13×7
   */
  const WORLD_SCALE = {
    portal: { w: 32, h: 80 },
    slime: 1.75,
    shard: 1.75,
    king: 1.8,
    prop: 1.7,
    projectile: 1.4,
  };

  /* ---------- 숫자 표시 공통 규칙 (라운드 12) ---------- */
  const Fmt = {
    K: 1000, M: 1000000,
    floorTo(v, d) {
      if (typeof v !== 'number' || !isFinite(v)) return v;
      const p = Math.pow(10, d);
      const sign = v < 0 ? -1 : 1;
      const a = Math.abs(v);
      const scaled = a * p + a * p * Number.EPSILON * 8 + 1e-12;
      return sign * Math.floor(scaled) / p;
    },
    num(v) {
      if (typeof v !== 'number' || !isFinite(v)) return String(v);
      const sign = v < 0 ? '-' : '';
      const a = Math.abs(v);
      if (a >= Fmt.M) return sign + String(Fmt.floorTo(a / Fmt.M, 1)) + 'm';
      if (a >= Fmt.K) return sign + String(Fmt.floorTo(a / Fmt.K, 1)) + 'k';
      return sign + String(Fmt.floorTo(a, 1));
    },
    prob(v) {
      if (typeof v !== 'number' || !isFinite(v)) return String(v);
      return String(Fmt.floorTo(v, 2));
    },
    /* 2026-12-29 라운드 14t: 소수점 첫째 자리 표시는 반올림·올림 없이 전역 「항상 내림」
     *  · floor1(x) = Math.floor(x * 10 + 1e-9) / 10  — 1.15*10=11.4999… 같은 부동소수점 오차 보정
     *  · 예: 11.25 → 11.2 · 27.35 → 27.3 · 7.35 → 7.3 · 16.7 → 16.7 (음수도 항상 아래로 내림) */
    floor1(v) {
      if (typeof v !== 'number' || !isFinite(v)) return v;
      return Math.floor(v * 10 + 1e-9) / 10;
    },
    // 구 이름 호환 — 14t부터 round1 도 항상 내림(floor1)과 같은 값
    round1(v) { return Fmt.floor1(v); },
    fixed1(v) {
      const r = Fmt.floor1(v);
      return (typeof r === 'number' && isFinite(r)) ? r.toFixed(1) : String(v);
    },
    fixed2(v) {
      if (typeof v !== 'number' || !isFinite(v)) return String(v);
      return (Math.floor(v * 100 + 1e-9) / 100).toFixed(2);
    },
  };

  /* ---------- 점프 충격파 판정 영역 (라운드 12) ---------- */
  const SHOCK = { SCALE: 1.25, HEIGHT_RATIO: 0.55 };
  function shockZoneHit(dx, dy, rx) {
    if (!(rx > 0) || !(dy >= 0)) return false;
    const ry = rx * SHOCK.HEIGHT_RATIO;
    const nx = dx / rx, ny = dy / ry;
    return nx * nx + ny * ny <= 1;
  }

  /* ---------- 플레이어 기본 ---------- */
  const PLAYER = {
    baseHp: 100, hpPerLv: 10,
    baseAtk: 10, atkPerLv: 2,
    atkSpeed: 1,
    moveSpeedTiles: 4,
    jumpTiles: 2.5,
    potionHealPct: 0.10,
    potionMax: Infinity,
    maxLevel: 15,
    invulnMs: 650,
    gravity: 1150,
    critCap: 30,          // 2026-12-29 라운드 13: 최종 치명타 확률 상한 30%
    critMult: 5.0,        // 치명타 대미지 = 일반 공격 대미지의 500%
  };
  PLAYER.moveSpeed = PLAYER.moveSpeedTiles * VIEW.TILE;        // 64 px/s
  PLAYER.jumpHeight = PLAYER.jumpTiles * VIEW.TILE;             // 40 px
  PLAYER.jumpVel = Math.sqrt(2 * PLAYER.gravity * PLAYER.jumpHeight);

  /* ---------- 레벨 테이블 ---------- */
  // 공식: expNeed(lv) = 150 + 45*(lv-1) + 10*(lv-1)*(lv-2)
  function expNeed(lv) {
    if (lv >= PLAYER.maxLevel) return Infinity;
    return 150 + 45 * (lv - 1) + 10 * (lv - 1) * (lv - 2);
  }
  // 레벨업 HP/ATK 공식 (n = lv - 1, 라운드 12 확정 19n): HP=(n²+19n)/2+100 · ATK=(n²+19n+100)/10
  function statsAt(lv) {
    const n = lv - 1;
    const hpNum = n * n + 19 * n + 200;
    const atkNum = n * n + 19 * n + 100;
    return { hp: hpNum / 2, atk: Math.round(atkNum) / 10 };
  }
  const LEVEL_TABLE = [];
  (function () {
    let cum = 0;
    for (let lv = 1; lv <= PLAYER.maxLevel; lv++) {
      const need = expNeed(lv);
      if (lv < PLAYER.maxLevel) cum += need;
      const s = statsAt(lv);
      LEVEL_TABLE.push({ lv, need: lv < PLAYER.maxLevel ? need : null, cum: lv < PLAYER.maxLevel ? cum : null, hp: s.hp, atk: s.atk });
    }
  })();

  /* ---------- 한국어 조사 이/가 자동 판별 ---------- */
  function josaIGa(str) {
    const s = String(str == null ? '' : str).trim();
    if (!s) return '가';
    const ch = s.charAt(s.length - 1);
    const code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) return ((code - 0xAC00) % 28) !== 0 ? '이' : '가';
    if (code >= 0x3131 && code <= 0x318E) return '이';
    if (/[0-9]/.test(ch)) return ('013678'.indexOf(ch) >= 0) ? '이' : '가';
    if (/[A-Za-z]/.test(ch)) return ('aeiouAEIOUwyWY'.indexOf(ch) >= 0) ? '가' : '이';
    return '가';
  }

  /* ============================================================
   * 강화 시스템 — 라운드 14p (2026-12-29) 「대규모 업데이트 3 : 강화 시스템 전면 개편」 · 최대 +30 · 무기/보호구 공통
   *  · 성공/실패/파괴 확률표: 목표 강화 단계(+1~+30) 기준, 합은 항상 100%
   *  · 강화석 소모량: 기본 수량표 STONE_COST × 장비 등급 배율(★×1 ★★×2 ★★★×3 ★★★★×5 ★★★★★×8)
   *  · 성장 곡선
   *    - 추가 공격력 증가율: 단계별 증가폭 ATK_STEP(+1 8 · +2 9 … +10 17 · +11 20 … +30 139) 누적 ATK_CUM → +30 1505%
   *    - 추가 HP            : 라운드 14s — 추가 공격력 증가율과 완전히 같은 곡선(ATK_STEP·ATK_CUM)을 그대로 쓴다
   *                          → +1 8 · +5 50 · +10 125 · +15 255 · +20 500 · +25 900 · +30 1505 (보호구 기본 추가 HP × (1 + 누적 증가율/100))
   *    - 추가 이동속도/치명  : first 0.1%p, step 0.02%p  → +1 0.1 · +5 0.7 · +10 1.9 · +30 11.7 (치명 최종 상한 30%)
   *    - 화상/맹독 발동확률  : first 0.1%p, step 0.01%p  → +1 0.1 · +10 1.45 · +20 3.9 · +30 7.35
   *    - 기절 발동확률       : first 0.05%p, step 0.005%p / 지속시간 first 0.02초, step 0.001초
   *    - 빙화 발동확률       : first 0.08%p, step 0.006%p → +1 0.08 · +10 1.07 · +20 2.74 · +30 5.01
   *    - 보호막 대미지 감소  : first 0.2%p, step 0.02%p → +30 14.7 (최종 대미지 감소율 상한 80%)
   *  · 표시: 강화 수치·확률은 소수점 첫째 자리 「항상 내림」(Fmt.floor1 · Fmt.fixed1 — 라운드 14t). 계산은 내림 없이 진행하고 최종 표시만 내림
   *    (5×2.25=11.25 → 11.2 · 5×16.05=80.25 → 80.2 · 20×1.3675=27.35 → 27.3 · 7.35 → 7.3)
   * ============================================================ */
  const ENH_MAX = 30;
  // 목표 강화 단계(+1~+30)별 성공 / 파괴 확률(%) — 실패 = 100 − 성공 − 파괴
  const ENH_SUCCESS = [0,
    100, 100, 100, 100, 100,
    90, 80, 70, 60, 50,
    47, 44, 41, 38, 35,
    32, 29, 26, 23, 20,
    18.5, 17, 15.5, 14, 12.5,
    11, 9.5, 8, 6.5, 5];
  const ENH_DESTROY = [0,
    0, 0, 0, 0, 0,
    1, 2, 3, 4, 5,
    6.5, 8, 9.5, 11, 12.5,
    14, 15.5, 17, 18.5, 20,
    21.5, 23, 24.5, 26, 27.5,
    29, 30.5, 32, 33.5, 35];
  // 강화석 기본 소모량(+1~+30, ★1 기준) — 라운드 14p 표 그대로
  const STONE_COST = [0,
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    12, 14, 16, 18, 21, 24, 27, 30, 34, 38,
    43, 48, 54, 60, 67, 75, 84, 94, 105, 117];
  // 장비 등급별 강화석 소모 배율 (별 개수 기준)
  const GRADE_MULT = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 8 };
  // 무기 추가 공격력 증가율 — 단계별 증가폭(%p)과 누적 증가율(%)
  const ATK_STEP = [0,
    8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
    20, 23, 26, 29, 32, 39, 44, 49, 54, 59,
    66, 73, 80, 87, 94, 103, 112, 121, 130, 139];
  const ATK_CUM = [0];
  for (let ai = 1; ai <= ENH_MAX; ai++) ATK_CUM.push(ATK_CUM[ai - 1] + ATK_STEP[ai]);
  const GROWTH_DEF = {
    atk:    { table: 'atk', label: '추가 공격력 증가율', unit: '%' },
    hp:     { table: 'atk', label: '추가 HP 증가율', unit: '%' },   // 라운드 14s: 추가 공격력 증가율과 같은 표(ATK_CUM)
    move:   { first: 0.1, step: 0.02,  label: '추가 이동속도', unit: '%p' },
    crit:   { first: 0.1, step: 0.02,  label: '추가 치명타 확률', unit: '%p' },
    burn:   { first: 0.1, step: 0.01,  label: '화상 발동 확률', unit: '%p' },
    poison: { first: 0.1, step: 0.01,  label: '맹독 발동 확률', unit: '%p' },
    freeze: { first: 0.08, step: 0.006, label: '빙화 발동 확률', unit: '%p' },
    stun:   { first: 0.05, step: 0.005, label: '기절 발동 확률', unit: '%p' },
    shield: { first: 0.2, step: 0.02,  label: '보호막 대미지 감소', unit: '%p' },
  };
  const SHIELD_CAP = 80;   // 보호막 최종 대미지 감소율 상한 80%
  function growthAt(key, n) {
    if (!GROWTH_DEF[key] || !(n > 0)) return 0;
    const g = GROWTH_DEF[key];
    // 라운드 14s: 추가 공격력 증가율(atk)과 추가 HP 증가율(hp)은 같은 누적표 ATK_CUM 을 쓴다
    if (g.table === 'atk') return ATK_CUM[Math.min(ENH_MAX, Math.floor(n))];
    return n * g.first + g.step * n * (n - 1) / 2;
  }

  const Enhance = {
    MAX: ENH_MAX,
    GROWTH: GROWTH_DEF,
    STONE_COST: STONE_COST,
    GRADE_MULT: GRADE_MULT,
    ATK_STEP: ATK_STEP,
    ATK_CUM: ATK_CUM,
    SHIELD_CAP: SHIELD_CAP,
    growth(key, n) { return growthAt(key, n); },
    gradeMult(stars) { return GRADE_MULT[stars] || 1; },
    // 목표 강화 단계 n(+1~+30)의 확률(%)
    successRate(n) { return (n >= 1 && n <= ENH_MAX) ? ENH_SUCCESS[n] : 0; },
    destroyRate(n) { return (n >= 1 && n <= ENH_MAX) ? ENH_DESTROY[n] : 0; },
    failRate(n) {
      if (!(n >= 1 && n <= ENH_MAX)) return 0;
      return Math.round((100 - ENH_SUCCESS[n] - ENH_DESTROY[n]) * 100) / 100;
    },
    probs(n) { return { ps: Enhance.successRate(n), pf: Enhance.failRate(n), pd: Enhance.destroyRate(n) }; },
    // 성장 누적값
    atkGrowth(n) { return growthAt('atk', n); },
    hpGrowth(n) { return growthAt('hp', n); },
    moveGrowth(n) { return growthAt('move', n); },
    critGrowth(n) { return growthAt('crit', n); },
    burnGrowth(n) { return growthAt('burn', n); },
    poisonGrowth(n) { return growthAt('poison', n); },
    freezeGrowth(n) { return growthAt('freeze', n); },
    stunGrowth(n) { return growthAt('stun', n); },
    shieldGrowth(n) { return growthAt('shield', n); },
    // 표시 규칙 (라운드 12 계승)
    fixed2(x) { return Fmt.floorTo(x, 2); },
    // 강화석 소모량 — 기본 수량표(STONE_COST) × 배율(등급 배율 또는 장비 계수). ★★★ +15 → 21×3 = 63개
    stoneCost(n, mult) {
      if (!(n >= 1 && n <= ENH_MAX)) return 0;
      const m = mult != null ? mult : 1;
      return Math.round(STONE_COST[n] * m);
    },
    // 무기 추가 공격력 = 기본 추가 공격력 × (1 + 누적 증가율/100) — 캐릭터 기본 ATK 제외
    weaponAtk(baseAddAtk, n) { return baseAddAtk * (1 + Enhance.atkGrowth(n) / 100); },
    // 보호구 추가 HP = 기본 추가 HP × (1 + 누적 증가율/100) — 추가 공격력과 같은 곡선·공식, 캐릭터 기본 HP 제외
    addHp(baseHp, n) { return baseHp * (1 + Enhance.hpGrowth(n) / 100); },
    // 추가 이동속도(%) = 기본 + 누적 증가
    moveSpeedPct(basePct, n) { return (basePct || 0) + Enhance.moveGrowth(n); },
    // 추가 치명타 확률(%) = 기본 + 누적 증가 · 최종 상한 30%
    critPct(basePct, n) { return Math.min(PLAYER.critCap, (basePct || 0) + Enhance.critGrowth(n)); },
    // 보호막 대미지 감소(%p) = 기본 + 누적 증가 · 최종 상한 80%
    shieldPct(basePct, n) { return Math.min(SHIELD_CAP, (basePct || 0) + Enhance.shieldGrowth(n)); },
    // 상태 이상 발동 확률(%) = 기본 + 누적 증가
    procPct(kind, basePct, n) { return (basePct || 0) + growthAt(kind, n); },
    // 기절 지속시간(초) = 기본 + 소폭 증가 (first 0.02s, step 0.001s)
    stunDuration(baseSec, n) { return (baseSec || 0) + (n > 0 ? n * 0.02 + 0.001 * n * (n - 1) / 2 : 0); },
  };

  /* ============================================================
   * 상태 이상 · 보호막 강화 프레임워크 데이터 (라운드 13)
   *  무기 고유 능력 · 장비에 설정된 능력치만 강화 목록에 표시한다.
   * ============================================================ */
  const STATUS_INFO = {
    burn:    { key: 'burn',    name: '화상',  growth: 'burn',   kind: 'proc',
      desc: '대상 최대 HP의 4% 피해 · 매초 · 지속시간 5초 · 대상 ATK 20% 감소 (강화 시 발동 확률만 증가)' },
    stun:    { key: 'stun',    name: '기절',  growth: 'stun',   kind: 'proc_dur',
      desc: '일정 시간 동안 대상이 행동할 수 없다 (강화 시 발동 확률 + 지속시간 소폭 증가)' },
    freeze:  { key: 'freeze',  name: '빙화',  growth: 'freeze', kind: 'proc',
      desc: '3초 동안 행동 불가 · 이후 이동속도/공격속도/스킬 쿨타임 회복 속도 33% 감소 (강화 시 발동 확률만 증가)' },
    poison:  { key: 'poison',  name: '맹독',  growth: 'poison', kind: 'proc',
      desc: '대상 최대 HP의 3% 피해 · 매초 · 지속시간 10초 (강화 시 발동 확률만 증가)' },
    lifesteal: { key: 'lifesteal', name: '흡혈', growth: null, kind: 'unique',
      desc: '입힌 대미지를 바탕으로 HP 회복 (무기마다 고유 설정 · 공통 확률/회복 비율 없음)' },
    shield:  { key: 'shield',  name: '보호막', growth: 'shield', kind: 'shield',
      desc: '일정 시간 동안 받는 대미지 감소 (강화 시 대미지 감소량만 증가 · 지속시간 불변)' },
  };
  // 상태 이상 공통 규칙 상수
  const STATUS_RULES = {
    burnPctPerSec: 0.04, burnSeconds: 5, burnAtkCut: 0.20,
    poisonPctPerSec: 0.03, poisonSeconds: 10,
    freezeLockSec: 3, freezeSlowPct: 0.33,
    shieldCap: 80,      // 보호막 최종 대미지 감소율 상한 80%
    critCap: 30,        // 최종 치명타 확률 상한 30% (치명타 피해 500% 고정)
    stack: false, // 같은 상태 이상은 중첩되지 않고 지속시간 갱신 · 서로 다른 상태 이상은 동시 적용
  };

  /* ============================================================
   * 등급 — 별 개수로만 표시 (라운드 13: COMMON 같은 등급 영문명은 UI에 쓰지 않는다)
   * ============================================================ */
  const GRADES = {
    COMMON:   { key: 'COMMON',   stars: 1, stone: 'common',   coeff: 1, obtain: '상점 구매' },
    UNCOMMON: { key: 'UNCOMMON', stars: 2, stone: 'uncommon', coeff: 2, obtain: '추후 설계' },
    RARE:     { key: 'RARE',     stars: 3, stone: 'rare',     coeff: 3, obtain: '추후 설계' },
    EPIC:     { key: 'EPIC',     stars: 4, stone: 'epic',     coeff: 5, obtain: '추후 설계' },
    LEGEND:   { key: 'LEGEND',   stars: 5, stone: 'legend',   coeff: 8, obtain: '추후 설계' },
  };
  const GRADE_ORDER = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGEND'];
  function starsOf(n) { return '★'.repeat(Math.max(0, n | 0)); }
  // 강화석 5종 — ★1~★5 (라운드 13: 설명 간결화 · 등급 영문명 제거)
  const STONES = {
    common:   { key: 'common',   name: '일반 강화석', kind: '강화석', stars: 1, price: 0, desc: '★ 무기·보호구 강화에 사용할 수 있다.' },
    uncommon: { key: 'uncommon', name: '정제 강화석', kind: '강화석', stars: 2, price: 0, desc: '★★ 무기·보호구 강화에 사용할 수 있다.' },
    rare:     { key: 'rare',     name: '희귀 강화석', kind: '강화석', stars: 3, price: 0, desc: '★★★ 무기·보호구 강화에 사용할 수 있다.' },
    epic:     { key: 'epic',     name: '영웅 강화석', kind: '강화석', stars: 4, price: 0, desc: '★★★★ 무기·보호구 강화에 사용할 수 있다.' },
    legend:   { key: 'legend',   name: '전설 강화석', kind: '강화석', stars: 5, price: 0, desc: '★★★★★ 무기·보호구 강화에 사용할 수 있다.' },
  };
  function weaponStars(def) { return def && def.stars ? def.stars : 0; }
  function canEnhanceWith(def, stoneKey) {
    const it = STONES[stoneKey];
    return !!(def && it && it.stars === weaponStars(def));
  }
  function gradeForStars(stars) {
    const k = GRADE_ORDER.find(function (g) { return GRADES[g].stars === stars; });
    return k ? GRADES[k] : null;
  }

  /* ---------- 파괴 방지권 (★~★★★★★ · 방지권 ★ 처럼 별이 항상 이름 뒤) ---------- */
  const PROTECT_KEY = 'protect_1';
  const PROTECT_ORDER = ['protect_1', 'protect_2', 'protect_3', 'protect_4', 'protect_5'];
  const PROTECT = {
    KEY: PROTECT_KEY,
    price: PROVISIONAL.PROTECT_PRICE,
    order: PROTECT_ORDER,
    minTarget: 6,
    starsOf(key) { const m = /^protect_(\d)$/.exec(String(key || '')); return m ? +m[1] : 0; },
    applicable(ticketKey, itemStars) { const s = PROTECT.starsOf(ticketKey); return s > 0 && itemStars > 0 && s >= itemStars; },
    applicableKeys(itemStars) { return PROTECT_ORDER.filter(function (k) { return PROTECT.applicable(k, itemStars); }); },
    pick(items, itemStars) {
      for (let i = 0; i < PROTECT_ORDER.length; i++) {
        const k = PROTECT_ORDER[i];
        if (PROTECT.applicable(k, itemStars) && ((items && items[k]) || 0) > 0) return k;
      }
      return null;
    },
    countApplicable(items, itemStars) {
      let n = 0;
      PROTECT_ORDER.forEach(function (k) { if (PROTECT.applicable(k, itemStars)) n += ((items && items[k]) || 0); });
      return n;
    },
    // 실제 파괴 판정 시 소모할 방지권 목록 — 적용 가능한 가장 낮은 등급부터 count장 (부족하면 null)
    take(items, itemStars, count) {
      if (count <= 0) return [];
      const out = [];
      for (let i = 0; i < PROTECT_ORDER.length && out.length < count; i++) {
        const k = PROTECT_ORDER[i];
        if (!PROTECT.applicable(k, itemStars)) continue;
        let q = Math.max(0, (items && items[k]) || 0);
        while (q > 0 && out.length < count) { out.push(k); q -= 1; }
      }
      return out.length === count ? out : null;
    },
    // 목표 강화 단계(target)에 필요한 방지권 장수: +1~+5 0 · +6~+10 1 · +11~+15 2 · +16~+20 3 · +21~+25 4 · +26~+30 5
    need(target) { return target <= 5 ? 0 : Math.ceil((target - 5) / 5); },
  };
  const STONE_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legend'];
  const STONE_RULES = { synthSame: 3, synthOut: 1, decompSame: 1, decompOut: 2 };

  /* ---------- 무기 (라운드 13: 추가 공격력 기본값 + 강화 증가율은 Enhance.atkGrowth) ---------- */
  const WEAPONS = {
    STICK: {
      id: 'STICK', name: '막대기', grade: 'COMMON', stars: 1,
      atk: 5,                                   // 기본 추가 공격력 +5
      addAtk: 5,
      price: PROVISIONAL.STICK_PRICE,
      stone: PROVISIONAL.STICK_ENHANCE_STONE,
      coeff: PROVISIONAL.STICK_ENHANCE_COEFF,
      stats: { attackSpeed: 0, critRate: 0, burnRate: 0, armorPen: 0 },
      effects: {},                              // 상태 이상/흡혈/보호막 프레임워크 (막대기는 없음)
      skill: 'STICK_SKILL',
      desc: '기본 공격력 +5. 막대기로 만든 든든한 몽둥이.',
    },
  };
  const SKILLS = { STICK_SKILL: PROVISIONAL.STICK_SKILL };
  function weaponDisplayName(w) {
    const def = WEAPONS[w.defId];
    return (w.enh > 0 ? '+' + w.enh + ' ' : '') + def.name + ' ' + starsOf(def.stars || 1);
  }

  /* ---------- 보호구 4종 (라운드 13 대규모 1) — 마커스 무기 상점 구매 ---------- */
  const ARMOR_ORDER = ['helmet', 'vest', 'pants', 'sneakers'];
  const ARMOR_SLOT_ORDER = ['head', 'body', 'legs', 'feet'];
  const ARMOR_SLOTS = { head: '머리', body: '몸통', legs: '다리', feet: '발' };
  const ARMORS = {
    helmet:   { id: 'helmet',   name: '안전모',       slot: 'head', slotName: '머리', stars: 1, price: 50,  addHp: 10, coeff: 1, desc: '추가 HP 10. 머리를 단단히 보호해 주는 안전모.' },
    vest:     { id: 'vest',     name: '안전제일 조끼', slot: 'body', slotName: '몸통', stars: 1, price: 150, addHp: 30, coeff: 1, desc: '추가 HP 30. 안전이 제일인 두툼한 조끼.' },
    pants:    { id: 'pants',    name: '작업복 바지',   slot: 'legs', slotName: '다리', stars: 1, price: 100, addHp: 20, coeff: 1, desc: '추가 HP 20. 튼튼한 작업복 바지.' },
    sneakers: { id: 'sneakers', name: '낡은 운동화',   slot: 'feet', slotName: '발',   stars: 1, price: 50,  moveSpeedPct: 5, coeff: 1, desc: '추가 이동속도 5%. 낡았지만 발은 가볍다.' },
  };
  function armorDisplayName(a) {
    const def = ARMORS[a.defId];
    return (a.enh > 0 ? '+' + a.enh + ' ' : '') + def.name + ' ' + starsOf(def.stars || 1);
  }
  // 장비(무기/보호구) 강화 능력치 목록 — 장비가 보유한 능력치만 반환 (라운드 14p → 14t: 수치는 소수점 첫째 자리 항상 내림 표시)
  //  각 항목: { key, name, unit, growthKey, base, curVal, nextVal, curPct, nextPct, curText, nextText }
  function equipStatLines(kind, def, enh) {
    const n = Math.max(0, enh | 0);
    const out = [];
    const f1 = function (v) { return Fmt.fixed1(v); };
    function pushHp(base) {
      // 라운드 14s: 추가 공격력 증가율(atk)과 똑같은 형식 — 「추가 HP 증가율 +X%」로 비교하고 실제 추가 HP 는 curVal/nextVal
      out.push({
        key: 'hp', name: '추가 HP 증가율', unit: '%', growthKey: 'hp', base: base,
        curPct: Enhance.hpGrowth(n), nextPct: Enhance.hpGrowth(n + 1),
        curVal: Enhance.addHp(base, n), nextVal: Enhance.addHp(base, n + 1),
        curValText: f1(Enhance.addHp(base, n)), nextValText: f1(Enhance.addHp(base, n + 1)),
        curText: '추가 HP 증가율 +' + f1(Enhance.hpGrowth(n)) + '%',
        nextText: '추가 HP 증가율 +' + f1(Enhance.hpGrowth(n + 1)) + '%',
      });
    }
    function pushMove(base) {
      out.push({
        key: 'move', name: '추가 이동속도', unit: '%', growthKey: 'move', base: base,
        curPct: Enhance.moveGrowth(n), nextPct: Enhance.moveGrowth(n + 1),
        curVal: Enhance.moveSpeedPct(base, n), nextVal: Enhance.moveSpeedPct(base, n + 1),
        curText: '추가 이동속도 +' + f1(Enhance.moveSpeedPct(base, n)) + '%',
        nextText: '추가 이동속도 +' + f1(Enhance.moveSpeedPct(base, n + 1)) + '%',
      });
    }
    function pushCrit(base) {
      out.push({
        key: 'crit', name: '추가 치명타 확률', unit: '%p', growthKey: 'crit', base: base,
        curPct: Enhance.critGrowth(n), nextPct: Enhance.critGrowth(n + 1),
        curVal: Enhance.critPct(base, n), nextVal: Enhance.critPct(base, n + 1),
        curText: '추가 치명타 확률 +' + f1(Enhance.critPct(base, n)) + '%p',
        nextText: '추가 치명타 확률 +' + f1(Enhance.critPct(base, n + 1)) + '%p',
      });
    }
    if (kind === 'weapon') {
      const baseAtk = def.addAtk != null ? def.addAtk : def.atk;
      out.push({
        key: 'atk', name: '추가 공격력 증가율', unit: '%', growthKey: 'atk',
        base: baseAtk, curPct: Enhance.atkGrowth(n), nextPct: Enhance.atkGrowth(n + 1),
        curVal: Enhance.weaponAtk(baseAtk, n), nextVal: Enhance.weaponAtk(baseAtk, n + 1),
        curValText: f1(Enhance.weaponAtk(baseAtk, n)), nextValText: f1(Enhance.weaponAtk(baseAtk, n + 1)),
        curText: '추가 공격력 증가율 +' + f1(Enhance.atkGrowth(n)) + '%',
        nextText: '추가 공격력 증가율 +' + f1(Enhance.atkGrowth(n + 1)) + '%',
      });
      const ws = def.stats || {};
      if (ws.critRate) pushCrit(ws.critRate);
    } else {
      if (def.addHp) pushHp(def.addHp);
      if (def.moveSpeedPct) pushMove(def.moveSpeedPct);
      if (def.critPct) pushCrit(def.critPct);
      if (def.shieldPct) out.push({
        key: 'shield', name: '보호막 대미지 감소', unit: '%p', growthKey: 'shield', base: def.shieldPct,
        curPct: Enhance.shieldGrowth(n), nextPct: Enhance.shieldGrowth(n + 1),
        curVal: Enhance.shieldPct(def.shieldPct, n), nextVal: Enhance.shieldPct(def.shieldPct, n + 1),
        curText: '보호막 대미지 감소 +' + f1(Enhance.shieldPct(def.shieldPct, n)) + '%p',
        nextText: '보호막 대미지 감소 +' + f1(Enhance.shieldPct(def.shieldPct, n + 1)) + '%p',
      });
    }
    // 상태 이상·흡혈·보호막 (장비 고유 능력 — 있는 것만)
    const eff = def.effects || {};
    Object.keys(eff).forEach(function (k) {
      const e = eff[k]; const info = STATUS_INFO[k];
      if (!info || !e) return;
      const base = e.chance != null ? e.chance : (e.base != null ? e.base : 0);
      if (k === 'lifesteal') {
        out.push({ key: 'lifesteal', name: '흡혈', unit: '', growthKey: null, base: e.pct || 0,
          curPct: 0, nextPct: 0, curVal: e.pct || 0, nextVal: e.pct || 0,
          curText: '흡혈 ' + (e.pct || 0) + '%' + (e.chance != null ? ' (발동 ' + e.chance + '%)' : ''),
          nextText: '흡혈 ' + (e.pct || 0) + '% (강화로 변하지 않음)' });
      } else if (k === 'shield') {
        const basePct = base, dur = e.duration || 0;
        out.push({ key: 'shield', name: '보호막', unit: '%p', growthKey: 'shield', base: basePct,
          curPct: Enhance.shieldGrowth(n), nextPct: Enhance.shieldGrowth(n + 1),
          curVal: Enhance.shieldPct(basePct, n), nextVal: Enhance.shieldPct(basePct, n + 1),
          curText: '보호막 대미지 감소 +' + f1(Enhance.shieldPct(basePct, n)) + '%p (' + dur + '초)',
          nextText: '보호막 대미지 감소 +' + f1(Enhance.shieldPct(basePct, n + 1)) + '%p (' + dur + '초)' });
      } else if (k === 'stun') {
        const dur = e.duration || 1;
        out.push({ key: 'stun', name: '기절', unit: '%', growthKey: 'stun', base: base,
          curPct: Enhance.stunGrowth(n), nextPct: Enhance.stunGrowth(n + 1),
          curVal: Enhance.procPct('stun', base, n), nextVal: Enhance.procPct('stun', base, n + 1),
          curText: '기절 확률 +' + f1(Enhance.procPct('stun', base, n)) + '% (' + Fmt.fixed2(Enhance.stunDuration(dur, n)) + '초)',
          nextText: '기절 확률 +' + f1(Enhance.procPct('stun', base, n + 1)) + '% (' + Fmt.fixed2(Enhance.stunDuration(dur, n + 1)) + '초)' });
      } else {
        const gk = info.growth;
        out.push({ key: k, name: info.name, unit: '%', growthKey: gk, base: base,
          curPct: Enhance.growth(gk, n), nextPct: Enhance.growth(gk, n + 1),
          curVal: Enhance.procPct(gk, base, n), nextVal: Enhance.procPct(gk, base, n + 1),
          curText: info.name + ' 확률 +' + f1(Enhance.procPct(gk, base, n)) + '%',
          nextText: info.name + ' 확률 +' + f1(Enhance.procPct(gk, base, n + 1)) + '%' });
      }
    });
    return out;
  }

  /* ---------- 칭호 (라운드 13) ---------- */
  const TITLE_ORDER = ['adventurer', 'slime_doctor'];
  const TITLES = {
    adventurer:    { id: 'adventurer',    name: '모험가',     prefix: '[모험가]',     desc: '효과 없음', slimeDmgMult: 1 },
    slime_doctor:  { id: 'slime_doctor',  name: '슬라임 박사', prefix: '[슬라임 박사]', desc: '슬라임 몬스터에게 가하는 대미지 1.1배', slimeDmgMult: 1.1 },
  };
  function titlePrefix(id) { const t = id && TITLES[id]; return t ? t.prefix : ''; }

  /* ============================================================
   * 몬스터 (라운드 13 킹 슬라임 개편 · 레드 분열체 HP 1)
   *  · 그린 HP 90·ATK 12 / 옐로우 HP 150·ATK 30 / 레드 HP 360·돌진 45·충격파 40
   *  · 레드 분열체 HP 1 (ATK 9 유지)
   *  · 킹 슬라임 1페이즈: HP 1000 · 공격 대미지 70
   *  · 킹 슬라임 2페이즈: 블랙 그린 HP 200/ATK 40 · 블랙 옐로우 HP 300/ATK 60 ·
   *                       블랙 레드 HP 500/돌진 80·충격 60 · 블랙 레드 분열체 HP 1/ATK 20
   *  · 킹 슬라임 3페이즈: HP 500 · 돌진 대미지 45 · 돌진 거리·속도 증가 (26×26 유지)
   *  · 페이즈 전환 컷신: 약 3초 (p1to2 · p2to3), 컷신 중 킹 슬라임 무적·공격 안 함 · 플레이어는 재정비 가능
   * ============================================================ */
  const M_GREEN  = { name: '그린 슬라임',  hp: 90,  atk: 12, interval: 1.8, exp: 3,  drop: 'slime_green',  respawn: 10, speed: 26, aggro: 150, kind: 'melee' };
  const M_YELLOW = { name: '옐로우 슬라임', hp: 150, atk: 30, interval: 2.5, exp: 8,  drop: 'slime_yellow', respawn: 12, speed: 22, aggro: 210, kind: 'ranged' };
  const M_RED    = { name: '레드 슬라임',  hp: 360, atk: 45, interval: 2.4, exp: 5,  drop: 'slime_red',    respawn: 15, speed: 28, aggro: 180, kind: 'charge', split: 4, shockDmg: 40, shockRadius: 46 * SHOCK.SCALE };
  const MONSTERS = {
    green: M_GREEN,
    yellow: M_YELLOW,
    red: M_RED,
    shard: { name: '레드 슬라임 분열체', hp: 1, atk: 9, interval: 1.5, exp: 5, drop: 'slime_red', respawn: 0, speed: 64, aggro: 260, kind: 'melee', square: true, isShard: true },
    king: { name: '킹 슬라임', hp: 1000, atk: 70, interval: 4.5, exp: 100, drop: 'slime_black', respawn: 300, isBoss: true,
            landDmg: 70, shockDmg: 70, shockRadius: 92 * SHOCK.SCALE, slime: true },
    b_green:  { name: '블랙 그린',    hp: 200, atk: 40, interval: 1.8, exp: 0, drop: 'slime_green',  speed: 28, aggro: 320, kind: 'melee', black: true, slime: true },
    b_yellow: { name: '블랙 옐로우',  hp: 300, atk: 60, interval: 2.3, exp: 0, drop: 'slime_yellow', speed: 24, aggro: 360, kind: 'ranged', black: true, slime: true },
    b_red:    { name: '블랙 레드',    hp: 500, atk: 80, interval: 2.2, exp: 0, drop: 'slime_red',    speed: 30, aggro: 340, kind: 'charge', split: 4, black: true, shockDmg: 60, shockRadius: 57.5 * 1.5, slime: true },
    b_shard:  { name: '블랙 레드 분열체', hp: 1, atk: 20, interval: 1.5, exp: 0, drop: null, speed: 68, aggro: 300, kind: 'melee', square: true, isShard: true, black: true, slime: true },
  };
  // 분열체·보스 모두 '슬라임 몬스터' (슬라임 박사 칭호 1.1배 대상)
  ['green', 'yellow', 'red', 'shard', 'king', 'b_green', 'b_yellow', 'b_red', 'b_shard'].forEach(function (k) { MONSTERS[k].slime = true; });

  // 킹 슬라임 3페이즈 「최후의 발악 킹 슬라임」 — HP 500 · 돌진 45 · 돌진 거리·속도 증가 (26×26 소형 유지)
  const KING_FINAL = {
    name: '최후의 발악 킹 슬라임',
    hp: 500,
    rollDmg: 45,
    rollSpeed: 205,     // 기존 155 → 205 (속도 증가)
    rollTime: 1.8,      // 기존 1.5초 → 1.8초 (거리 232.5px → 369px, 거리 증가)
    dizzyTime: 3.0,
    w: 26, h: 26, dizzyH: 22,
  };
  // 페이즈 전환 컷신 길이(초) — 약 3초 (라운드 13)
  const CUTSCENE = { p1to2: 3.0, p2to3: 3.0 };

  /* ============================================================
   * 아이템 / 전리품 / 소비 아이템
   * ============================================================ */
  const ITEMS = {
    slime_green: { key: 'slime_green', name: '녹색빛 점액', price: 3,  shinyDrop: 'shiny_green',  color: '#6fd45a', dark: '#3fa23a', kind: '전리품',
      desc: '그린 슬라임을 쓰러뜨리면 얻는 싱그러운 점액.' },
    slime_yellow:{ key: 'slime_yellow', name: '황색빛 점액', price: 8,  shinyDrop: 'shiny_yellow', color: '#ffd94a', dark: '#c99a1e', kind: '전리품',
      desc: '옐로우 슬라임에게서 얻는 노란 점액.' },
    slime_red:   { key: 'slime_red',   name: '적색빛 점액', price: 5, shinyDrop: 'shiny_red',    color: '#e2533f', dark: '#9c2e24', kind: '전리품',
      desc: '레드 슬라임 분열체가 하나씩 떨어뜨리는 붉은 점액.' },
    slime_black: { key: 'slime_black', name: '칠흑빛 점액', price: PROVISIONAL.BLACK_SLIME_PRICE, shinyDrop: 'shiny_black', color: '#2b2b3a', dark: '#5a4a8a', kind: '전리품',
      desc: '킹 슬라임을 쓰러뜨리면 얻는 칠흑빛 점액. 모험가의 증표.' },
    shiny_green: { key: 'shiny_green', name: '빛나는 녹색빛 점액', price: 30,  shinyOf: 'slime_green',  stone: 'common',  color: '#9cff7a', dark: '#3fa23a', shiny: true, kind: '빛나는 전리품',
      desc: '가끔 몬스터에게서 나오는 반짝이는 녹색 점액.' },
    shiny_yellow:{ key: 'shiny_yellow',name: '빛나는 황색빛 점액', price: 80,  shinyOf: 'slime_yellow', stone: 'uncommon', color: '#fff08a', dark: '#c99a1e', shiny: true, kind: '빛나는 전리품',
      desc: '반짝이는 황색 점액.' },
    shiny_red:   { key: 'shiny_red',   name: '빛나는 적색빛 점액', price: 50,  shinyOf: 'slime_red',    stone: 'rare',    color: '#ff8a70', dark: '#9c2e24', shiny: true, kind: '빛나는 전리품',
      desc: '반짝이는 적색 점액.' },
    shiny_black: { key: 'shiny_black', name: '빛나는 칠흑빛 점액', price: PROVISIONAL.SHINY_BLACK_PRICE, shinyOf: 'slime_black', stone: 'epic', color: '#9a8cff', dark: '#5a4a8a', shiny: true, kind: '빛나는 전리품',
      desc: '킹 슬라임에게서 아주 가끔 나오는 반짝이는 칠흑빛 점액.' },
    // 2026-12-29 라운드 13: 이름을 「방지권 ★」 형식으로 통일 (별은 항상 이름 뒤)
    protect_1: { key: 'protect_1', name: '방지권 ★', stars: 1, price: PROVISIONAL.PROTECT_PRICE, kind: '강화 보조', noSell: true, protect: true, appliesText: '★',
      desc: '★ 무기의 파괴를 방지해주는 유용한 도구.' },
    protect_2: { key: 'protect_2', name: '방지권 ★★', stars: 2, price: null, kind: '강화 보조', noSell: true, protect: true, appliesText: '★★ 이하',
      desc: '★★ 이하 무기의 파괴를 방지해주는 유용한 도구.' },
    protect_3: { key: 'protect_3', name: '방지권 ★★★', stars: 3, price: null, kind: '강화 보조', noSell: true, protect: true, appliesText: '★★★ 이하',
      desc: '★★★ 이하 무기의 파괴를 방지해주는 유용한 도구.' },
    protect_4: { key: 'protect_4', name: '방지권 ★★★★', stars: 4, price: null, kind: '강화 보조', noSell: true, protect: true, appliesText: '★★★★ 이하',
      desc: '★★★★ 이하 무기의 파괴를 방지해주는 유용한 도구.' },
    protect_5: { key: 'protect_5', name: '방지권 ★★★★★', stars: 5, price: null, kind: '강화 보조', noSell: true, protect: true, appliesText: '★★★★★ 이하',
      desc: '★★★★★ 이하 무기의 파괴를 방지해주는 유용한 도구.' },
    // 소비 · 이동 아이템 (라운드 13)
    capsule_potion: { key: 'capsule_potion', name: '하위 캡슐형 HP 물약', price: PROVISIONAL.CAPSULE_PRICE, kind: '회복 아이템', consumable: 'capsule', rarity: 2,
      desc: '작게 들고 다니는 캡슐형 물약. 빠르고 간단하게 HP를 회복한다.' },
    return_scroll: { key: 'return_scroll', name: '초록샘 마을 귀환서', price: PROVISIONAL.RETURN_SCROLL_PRICE, kind: '이동 아이템', consumable: 'scroll', rarity: 1,
      desc: '사용하면 초록샘 마을로 즉시 이동한다. 보스룸에서는 사용할 수 없다.' },
    speed_potion: { key: 'speed_potion', name: '하위 신속 물약', price: PROVISIONAL.SPEED_POTION_PRICE, kind: '이동 아이템', consumable: 'speed', rarity: 2,
      desc: '마시면 5분 동안 이동속도가 1.2배가 된다.' },
  };
  const SHINY_CHANCE = 0.05;
  // 하위 HP 물약 (기존 potion — state.player.potions) · 설명 한 줄로 간결화
  const POTION = {
    key: 'potion', name: '하위 HP 물약', price: PROVISIONAL.POTION_PRICE, healPct: 0.10, cooldown: 5, max: Infinity, kind: '회복 아이템', rarity: 1,
    desc: '산딸기가 재료라서 상큼한 맛이 난다고 한다.',
  };
  const POTION_EXTRA = {
    capsule: { healPct: PROVISIONAL.CAPSULE_HEAL_PCT, cooldown: PROVISIONAL.CAPSULE_COOLDOWN },
    speed: { mult: PROVISIONAL.SPEED_POTION_MULT, duration: PROVISIONAL.SPEED_POTION_TIME },
  };
  // 인벤토리 4카테고리
  const INV_CATEGORIES = ['전리품', '회복 아이템', '강화 아이템', '이동 아이템'];
  /* 2026-12-29 라운드 14o (#34239): 전리품 정렬 — 일반 전리품 전체(진행 순서: 녹색→황색→적색→칠흑)를 먼저, 빛나는 전리품 전체를 뒤에!
     인벤토리 「전리품」 탭 · 알데릭 전리품 판매 창이 모두 이 순서를 쓴다. */
  const LOOT_NORMAL_ORDER = ['slime_green', 'slime_yellow', 'slime_red', 'slime_black'];
  const LOOT_SHINY_ORDER = ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'];
  const LOOT_ORDER = LOOT_NORMAL_ORDER.concat(LOOT_SHINY_ORDER);
  const MOVE_ITEM_ORDER = ['return_scroll', 'speed_potion'];

  /* ---------- 지역 ---------- */
  const MAPS = {
    // 2026-12-29 라운드 14n: 마을 폭 480 → 640 (40×16) — NPC 5인을 역할·동선에 맞게 비균일 간격으로 여유 있게 배치 (카메라 스크롤)
    town:   { id: 'town',   name: PROVISIONAL.TOWN_NAME,  short: '마을',  w: 40 * 16, safe: true },
    meadow: { id: 'meadow', name: '1-1 초원',             short: '초원',  w: 72 * 16 },
    swamp:  { id: 'swamp',  name: '1-2 습지',             short: '습지',  w: 72 * 16 },
    nest:   { id: 'nest',   name: '1-3 붉은 둥지',        short: '둥지',  w: 72 * 16 },
    boss:   { id: 'boss',   name: 'BOSS 왕의 영역',       short: '왕의 영역', w: 42 * 16, boss: true },
  };
  const MAP_ORDER = ['town', 'meadow', 'swamp', 'nest', 'boss'];

  /* ============================================================
   * 퀘스트 — 라운드 13 전면 교체 (기존 메인/서브 삭제)
   *  메인 11단계 순차 해금 · 서브 2개(실비아의 신약 개발 1·2)
   * ============================================================ */
  const MAIN_QUESTS = [
    { id: 'm1', title: '마커스에게 말을 걸어보자!', desc: '마커스에게 말 걸어보기',
      goal: { type: 'talk', npc: 'weapon_merchant', count: 1 }, reward: { weapon: 'STICK' }, rewardLabel: '막대기 ★' },
    { id: 'm2', title: '몽둥이 마스터', desc: '막대기 장착하기',
      goal: { type: 'equip', defId: 'STICK', count: 1 }, reward: { title: 'adventurer' }, rewardLabel: '모험가 칭호' },
    { id: 'm3', title: '그린 슬라임 5마리 처치', desc: '1-1의 그린 슬라임 5마리 처치하기',
      goal: { type: 'kill', target: 'green', count: 5 }, reward: { gold: 10 }, rewardLabel: '10G · 알데릭과의 상호작용' },
    { id: 'm4', title: '슬라임 오타쿠', desc: '알데릭에게 녹색빛 점액 5개 판매하기',
      goal: { type: 'sell', item: 'slime_green', count: 5 }, reward: { gold: 15 }, rewardLabel: '15G · 실비아와의 상호작용' },
    { id: 'm5', title: '양손에 포션!', desc: '하위 HP 물약 2개 구매하기',
      goal: { type: 'buy', item: 'potion', count: 2 }, reward: { items: { shiny_green: 1 } }, rewardLabel: '빛나는 녹색빛 점액 · 브론과의 상호작용' },
    { id: 'm6', title: '반짝반짝 눈이부셔', desc: '빛나는 전리품을 강화석으로 교환하기',
      goal: { type: 'exchange', count: 1 }, reward: { stones: { common: 2 } }, rewardLabel: '일반 강화석 ★ ×2' },
    { id: 'm7', title: '강해져버린 몽둥이', desc: '막대기 1회 강화하기',
      goal: { type: 'enhance', defId: 'STICK', count: 1 }, reward: { stones: { common: 3 } }, rewardLabel: '일반 강화석 ★ ×3' },
    { id: 'm8', title: '저격수 슬라임?', desc: '옐로우 슬라임 5마리 처치하기',
      goal: { type: 'kill', target: 'yellow', count: 5 }, reward: { gold: 50 }, rewardLabel: '50G' },
    { id: 'm9', title: '1 = 4', desc: '레드 슬라임 20마리 처치하기 (분열체 기준)',
      goal: { type: 'kill', target: 'shard', count: 20 }, reward: { gold: 200 }, rewardLabel: '200G' },
    { id: 'm10', title: 'KING OF SLIME', desc: '킹 슬라임 처치하기',
      goal: { type: 'kill', target: 'king', count: 1 }, reward: { title: 'slime_doctor' }, rewardLabel: '슬라임 박사 칭호' },
    { id: 'm11', title: '진정한 모험가', desc: '모험가의 증표를 경호원에게 보여주기',
      goal: { type: 'show_token', npc: 'guard', count: 1 }, reward: { gold: 500 }, rewardLabel: '500G' },
  ];
  const SUB_QUESTS = [
    { id: 'sq1', npc: 'potion_merchant', title: '실비아의 신약 개발 1', desc: '실비아에게 빛나는 황색빛 점액 가져다주기',
      type: 'show', item: 'shiny_yellow', reqLv: 4, rewardLabel: '하위 신속 물약 상점 해금', unlockPotion: 'speed_potion' },
    { id: 'sq2', npc: 'potion_merchant', title: '실비아의 신약 개발 2', desc: '실비아에게 빛나는 적색빛 점액 가져다주기',
      type: 'show', item: 'shiny_red', reqLv: 8, rewardLabel: '하위 캡슐형 HP 물약 상점 해금', unlockPotion: 'capsule_potion' },
  ];
  // 하위 호환용 보수 문구
  function rewardText(rw) {
    if (!rw) return '';
    const parts = [];
    if (rw.gold) parts.push(Fmt.num(rw.gold) + ' G');
    if (rw.exp) parts.push(Fmt.num(rw.exp) + ' EXP');
    if (rw.potions) parts.push('물약 ' + Fmt.num(rw.potions) + '개');
    if (rw.stones) Object.keys(rw.stones).forEach(function (k) { if (rw.stones[k]) parts.push(STONES[k].name + ' ' + Fmt.num(rw.stones[k]) + '개'); });
    if (rw.items) Object.keys(rw.items).forEach(function (k) { if (rw.items[k]) parts.push(ITEMS[k].name + ' ' + Fmt.num(rw.items[k]) + '개'); });
    if (rw.weapon) parts.push(WEAPONS[rw.weapon].name + ' ' + starsOf(WEAPONS[rw.weapon].stars || 1));
    if (rw.title) parts.push(TITLES[rw.title].name + ' 칭호');
    return parts.join(' · ');
  }
  function questRewardLabel(q) { return q.rewardLabel || rewardText(q.reward); }

  /* ---------- 세이브 ---------- */
  const SAVE_KEY = 'slime_rpg_save_v1';
  const SAVE_QUEST_VERSION = 13;

  global.SL = global.SL || {};
  global.SL.CFG = {
    VERSION: '0.13.0',
    PROVISIONAL, VIEW, PLAYER,
    expNeed, statsAt, LEVEL_TABLE,
    Enhance, ENH_MAX, GROWTH_DEF, growthAt,
    GRADES, GRADE_ORDER, gradeForStars, starsOf, STONES, WEAPONS, SKILLS, weaponStars, canEnhanceWith, weaponDisplayName, STONE_ORDER, STONE_RULES, PROTECT, PROTECT_ORDER,
    ARMORS, ARMOR_ORDER, ARMOR_SLOTS, ARMOR_SLOT_ORDER, armorDisplayName, equipStatLines,
    TITLES, TITLE_ORDER, titlePrefix,
    STATUS_INFO, STATUS_RULES,
    MONSTERS, KING_FINAL, CUTSCENE, BLACK_STAT_SCALE: 1.5, ITEMS, SHINY_CHANCE, POTION, POTION_EXTRA, PROTECT_KEY,
    INV_CATEGORIES, LOOT_ORDER, LOOT_NORMAL_ORDER, LOOT_SHINY_ORDER, MOVE_ITEM_ORDER,
    Fmt, SHOCK, shockZoneHit, WORLD_SCALE,
    MAPS, MAP_ORDER, MAIN_QUESTS, SUB_QUESTS, SAVE_KEY, SAVE_QUEST_VERSION, rewardText, questRewardLabel, josaIGa,
  };
})(window);
