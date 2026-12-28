/* ============================================================
 * 2D 횡스크롤 RPG — 기획안 v0.1 (지역 1)
 * js/config.js : 모든 수치·공식·상수
 * ============================================================ */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------
   * 임시 설정 블록 (기획서 12절 "추가로 확정해야 할 사항")
   * ※ 기획서에서 아직 확정되지 않은 값입니다. 임의 확정이 아니며
   *   언제든 이 블록만 바꾸면 게임 전체에 반영됩니다.
   * ------------------------------------------------------------ */
  const PROVISIONAL = {
    note: '기획서 12절 미정 항목 임시 설정 — 확정값 아님',
    GAME_TITLE: '슬라임 연대기',          // 게임 이름 (미정)
    GAME_SUBTITLE: '초록샘의 왕',        // 부제 (표시용)
    TOWN_NAME: '초록샘 마을',             // 마을 이름 (확정 여부 미정)
    STICK_PRICE: 50,                      // 무기 상점: 막대기 가격
    POTION_PRICE: 20,                     // 물약 상점: 하위 HP 물약 가격
    PROTECT_PRICE: 500,                   // 무기 상점: 무기 파괴 방지권 가격
    STICK_ENHANCE_STONE: 'common',        // 막대기(COMMON ★1)가 쓰는 강화석 종류
    STICK_ENHANCE_COEFF: 1,               // 막대기(COMMON ★1) 강화석 소모 계수
    STICK_SKILL: {                        // 막대기 우클릭 고유 스킬
      name: '메가 스매시',
      desc: '전방을 크게 내려찍어 공격력 200% 피해 (모든 적 타격)',
      mult: 2.0,
      cooldown: 3,   // 2026-12-28 추가 요청: 3.5초 → 3초
      range: 52,
      height: 46,
    },
    STICK_ADVANCED_STATS: {               // 막대기 추가 능력 기본 수치 (미정 → 0)
      attackSpeed: 0,   // 초당 공격 횟수 증가
      critRate: 0,      // 치명타 확률 %
      burnRate: 0,      // 화상 확률 %
      armorPen: 0,      // 방어력 관통 %
    },
    BLACK_SLIME_PRICE: 100,               // 칠흑빛 점액 판매가 (임시 100G — 최종가 미정, C-2)
    SHINY_BLACK_PRICE: 1000,              // 빛나는 칠흑빛 점액 판매가 (일반가 ×10)
    // 2026-12-28 12.28 업데이트(D-1): 빛나는 전리품 1개 → 계열별 강화석 10개 (1:1 매칭은 강화에만 적용)
    //  2026-12-28 21시 최율 님 최종 요청: 빛나는 녹색=일반(일강) 1개 · 빛나는 황색=일반(일강) 2개 · 빛나는 적색=일반(일강) 3개 · 빛나는 칠흑=정제(정강) 2개
    //  (전설 ★★★★★ 교환 재료는 미정 — C-7, 임의 추가하지 않음)
    SHINY_EXCHANGE_INPUT: 1,              // 빛나는 전리품 소모 수량 (1개)
    SHINY_EXCHANGE: {
      shiny_green: { stone: 'common', qty: 1 },
      shiny_yellow: { stone: 'common', qty: 2 },
      shiny_red: { stone: 'common', qty: 3 },
      shiny_black: { stone: 'uncommon', qty: 2 },
    },
    // 강화석 교환 — 12.28 최종: 「스테이지 1」 아코디언 하나 안에 지역 4행
    //   (1-1 초원 → 빛나는 녹색 / 1-2 습지 → 빛나는 황색 / 1-3 붉은 둥지 → 빛나는 적색 / BOSS 왕의 영역 → 빛나는 칠흑). 스테이지 2·3은 아직 없음.
    SHINY_STAGES: [
      { id: 'stage1', name: '스테이지 1', items: ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'],
        rows: [
          { item: 'shiny_green', area: '1-1 초원' },
          { item: 'shiny_yellow', area: '1-2 습지' },
          { item: 'shiny_red', area: '1-3 붉은 둥지' },
          { item: 'shiny_black', area: 'BOSS 왕의 영역' },
        ] },
    ],
    DIALOGUE_TYPE_MS: 26,                 // 공통 대화 타이핑 효과 속도 (글자당 ms)
    TOWN_HEAL_INTERVAL: 1.0,              // 마을 체력 회복 주기(초)
    TOWN_HEAL_PCT: 0.05,                  // 마을 체력 회복 비율(최대 HP의 5%)
  };

  /* ---------- 화면 / 렌더 ---------- */
  const VIEW = { W: 480, H: 270, TILE: 16, GROUND_Y: 208 };

  /* ---------- 숫자 표시 공통 규칙 (2026-12-28 라운드 12 · 표시만 내림, 실제 값은 그대로) ----------
   *  · 일반 수치: 소수점 1자리까지 내림(floor) — 4.567 → 4.5
   *  · 강화 확률: 소수점 2자리까지 내림 — 86.9565 → 86.95
   *  · 단위 축약: >= 1,000 → k, >= 1,000,000 → m (소수점 1자리 내림) — 4,567 → 4.5k · 4,567,890 → 4.5m
   *  · 부동소수점 오차 보정: 142/10(=14.199999…) 같은 값이 14.1로 내려가지 않도록 상대 엡실론을 더한 뒤 내림
   */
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
  };

  /* ---------- 점프 충격파 판정 영역 (2026-12-28 라운드 12) ----------
   *  실제 대미지 판정과 빨간 경고가 같은 돔(반타원) 모양·같은 반지름을 쓴다.
   *  · 가로 반지름 = rx, 세로 높이 = rx × HEIGHT_RATIO (drawShockFx 돔과 동일한 0.55)
   *  · 플레이어의 발 위치(P.x, P.y)가 이 돔 안쪽이면 피격
   *  · 범위는 기존 대비 1.25배 (SCALE)
   */
  const SHOCK = { SCALE: 1.25, HEIGHT_RATIO: 0.55 };
  function shockZoneHit(dx, dy, rx) {
    if (!(rx > 0) || !(dy >= 0)) return false;
    const ry = rx * SHOCK.HEIGHT_RATIO;
    const nx = dx / rx, ny = dy / ry;
    return nx * nx + ny * ny <= 1;
  }

  /* ---------- 플레이어 기본 (기획서 5절) ----------
   * 2026-12-28 6차: 방어력 수치를 완전히 없앴다. 몬스터 공격력이 그대로 HP에서 깎인다.
   */
  const PLAYER = {
    baseHp: 100, hpPerLv: 10,
    baseAtk: 10, atkPerLv: 2,
    atkSpeed: 1,                       // 초당 1회
    moveSpeedTiles: 4,                 // 초당 4타일
    jumpTiles: 2.5,                    // 점프 높이 약 2.5타일
    potionHealPct: 0.10,               // 최대 HP의 10%
    potionMax: Infinity,               // 물약 소지량 제한 없음 (무제한)
    maxLevel: 15,
    invulnMs: 650,
    // 점프 물리 (jumpTiles=2.5타일을 정확히 내기 위해 v0 계산)
    gravity: 1150,                     // px/s^2
  };
  PLAYER.moveSpeed = PLAYER.moveSpeedTiles * VIEW.TILE;        // 64 px/s
  PLAYER.jumpHeight = PLAYER.jumpTiles * VIEW.TILE;             // 40 px
  PLAYER.jumpVel = Math.sqrt(2 * PLAYER.gravity * PLAYER.jumpHeight); // ≈303.3 px/s

  /* ---------- 레벨 테이블 (기획서 5-2) ---------- */
  // 필요 EXP: 150, 195, 260, 345, 450, 575, 720, 885, 1070, 1275, 1500, 1745, 2010, 2295
  // 공식: expNeed(lv) = 150 + 45*(lv-1) + 10*(lv-1)*(lv-2)
  function expNeed(lv) {
    if (lv >= PLAYER.maxLevel) return Infinity;
    return 150 + 45 * (lv - 1) + 10 * (lv - 1) * (lv - 2);
  }
  /* 2026-12-28 23:34 요청 + 하율 님 최종 확정(19n) (라운드 12): 레벨업 HP / ATK 공식 변경 (n = lv - 1)
   *  - HP  = (n^2)/2 + (19*n)/2 + 100 = (n^2 + 19n + 200) / 2  → n(n+19)이 항상 짝수라 정수
   *      Lv1 100 · Lv2 110 · Lv3 121 · Lv4 133 · Lv5 146 · Lv6 160 · Lv7 175 · Lv8 191
   *      · Lv9 208 · Lv10 226 · Lv11 245 · Lv12 265 · Lv13 286 · Lv14 308 · Lv15 331
   *  - ATK = (n^2 + 19*n + 100) / 10  (기존 공식과 동일)
   *      Lv1 10.0 · Lv2 12.0 · Lv3 14.2 · Lv4 16.6 · Lv5 19.2 · Lv6 22.0 … Lv15 56.2
   *  ※ 사용자가 함께 적어 준 표(Lv6 161 · Lv7 177 … Lv15 380)는 기존 100×1.1^(lv-1)
   *    반올림 값이라 새 공식은 Lv6 160부터 달라진다. 확정된 새 공식(19n)을 그대로 적용했다.
   *  ※ ATK는 정수 나눗셈(num/10)을 1자리 반올림해 부동소수점 오차 없이 저장하고, 표시는 Fmt(내림) 사용. */
  function statsAt(lv) {
    const n = lv - 1;
    const hpNum = n * n + 19 * n + 200;          // 항상 짝수
    const atkNum = n * n + 19 * n + 100;         // 정수 (÷10)
    return {
      hp: hpNum / 2,
      atk: Math.round(atkNum) / 10,
    };
  }
  // 표 검증용 (GDD 표와 일치해야 함)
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

  /* ---------- 한국어 조사 이/가 자동 판별 (공지 문구용) ----------
   * 마지막 글자에 받침이 있으면 '이', 없으면 '가'.
   * 한글 음절은 (코드 - 0xAC00) % 28 !== 0 이면 받침 있음.
   * 영문/숫자는 관례적으로 읽는 소리 기준(0 영·1 일·3 삼·6 육·7 칠·8 팔 → 받침 있음, 나머지 → 없음).
   */
  function josaIGa(str) {
    const s = String(str == null ? '' : str).trim();
    if (!s) return '가';
    const ch = s.charAt(s.length - 1);
    const code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) return ((code - 0xAC00) % 28) !== 0 ? '이' : '가';
    if (code >= 0x3131 && code <= 0x318E) return '이';   // 낱자 한글 자음/모음은 받침 있는 것으로 처리
    if (/[0-9]/.test(ch)) return ('013678'.indexOf(ch) >= 0) ? '이' : '가';
    if (/[A-Za-z]/.test(ch)) return ('aeiouAEIOUwyWY'.indexOf(ch) >= 0) ? '가' : '이';
    return '가';
  }

  /* ---------- 강화 시스템 (기획서 7절) ---------- */
  const Enhance = {
    // 공격력 누적 증가율(%) : +1 10%, +2 30%, +3 60%, +4 100%, +5 150%, +10 550%
    atkPct(n) { return 5 * n * (n + 1); },
    // 추가 능력 누적 증가율(%) : +1 1%, +2 3%, +3 6% … (+10 → 55%)
    addPct(n) { return 0.5 * n * (n + 1); },
    // 표시 규칙: 소수점 둘째 자리까지, 셋째 자리 이하 버림 (라운드 12: 부동소수점 보정 Fmt.floorTo 사용)
    fixed2(x) { return Fmt.floorTo(x, 2); },
    // 성공 확률(%) : 100 / (1 + 0.0075 * n * (n - 1))  (n = 목표 강화 단계)
    successRate(n) { return 100 / (1 + 0.0075 * n * (n - 1)); },
    // 파괴 확률(%) : n <= 5 → 0, n > 5 → 20 * (1 - e^(-0.08 (n-5)))
    destroyRate(n) { return n <= 5 ? 0 : 20 * (1 - Math.exp(-0.08 * (n - 5))); },
    // 실패 확률(%)
    failRate(n) { return 100 - Enhance.successRate(n) - Enhance.destroyRate(n); },
    // 강화석 소모량: +1~+5 → 1,2,3,4,5개 · +6 이상 → ceil((5 + 1.5(n-5) + 0.15(n-5)²) × C)
    stoneCost(n, C) {
      const base = n <= 5 ? n : 5 + 1.5 * (n - 5) + 0.15 * Math.pow(n - 5, 2);
      return Math.ceil(base * C);
    },
    // 강화 반영 공격력 (내부 정밀값)
    weaponAtk(baseAtk, n) { return baseAtk * (1 + Enhance.atkPct(n) / 100); },
    // 강화 반영 추가 능력 (확률형은 100% 상한)
    bonusStat(baseStat, n, isChance) {
      const v = baseStat * (1 + Enhance.addPct(n) / 100);
      return isChance ? Math.min(100, v) : v;
    },
  };

  /* ---------- 무기 등급 / 강화석 (기획서 6~7절) ----------
   * 2026-12-28 7차 정리 (5단계):
   *    무기 등급: COMMON ★1 · UNCOMMON ★2 · RARE ★3 · EPIC ★4 · LEGEND ★5
   *    강화석 5종: 일반 ★1(COMMON) · 정제 ★2(UNCOMMON) · 희귀 ★3(RARE) · 영웅 ★4(EPIC) · 전설 ★5(LEGEND)
   *  - 기본 무기(막대기)는 5차 지시대로 별 1개 COMMON 취급을 유지한다.
   *  - 강화석은 "같은 별 수"의 무기에만 쓸 수 있다 (m === n).
   *  (강화석 내부 키 common/uncommon/rare/epic/legend 는 세이브 호환을 위해 그대로 둔다)
   */
  const GRADES = {
    COMMON:   { key: 'COMMON',   name: 'COMMON',   stars: 1, stone: 'common',   coeff: 1, obtain: '상점 구매' },
    UNCOMMON: { key: 'UNCOMMON', name: 'UNCOMMON', stars: 2, stone: 'uncommon', coeff: 2, obtain: '추후 설계' },
    RARE:     { key: 'RARE',     name: 'RARE',     stars: 3, stone: 'rare',     coeff: 3, obtain: '추후 설계' },
    EPIC:     { key: 'EPIC',     name: 'EPIC',     stars: 4, stone: 'epic',     coeff: 5, obtain: '추후 설계' },
    LEGEND:   { key: 'LEGEND',   name: 'LEGEND',   stars: 5, stone: 'legend',   coeff: 8, obtain: '추후 설계' },
  };
  const GRADE_ORDER = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGEND'];
  // 강화석 5종 — 별 1~5개 (일반 ★1 · 정제 ★2 · 희귀 ★3 · 영웅 ★4 · 전설 ★5)
  const STONES = {
    common:   { key: 'common',   name: '일반 강화석', kind: '강화석', stars: 1, desc: '별 1개(COMMON) 무기 전용 기본 강화석. 빛나는 녹색빛 점액 1개 → 1개 · 빛나는 황색빛 점액 1개 → 2개 · 빛나는 적색빛 점액 1개 → 3개로 교환해요. 정제 강화석 1개를 분해해도 2개를 얻을 수 있어요.' },
    uncommon: { key: 'uncommon', name: '정제 강화석', kind: '강화석', stars: 2, desc: '별 2개(UNCOMMON) 무기 전용 정제 강화석. 빛나는 칠흑빛 점액 1개 → 2개로 교환하거나, 일반 강화석 3개를 합성해서 1개를 얻을 수 있어요.' },
    rare:     { key: 'rare',     name: '희귀 강화석', kind: '강화석', stars: 3, desc: '별 3개(RARE) 무기 전용 희귀 강화석. 정제 강화석 3개를 합성해서 얻을 수 있어요.' },
    epic:     { key: 'epic',     name: '영웅 강화석', kind: '강화석', stars: 4, desc: '별 4개(EPIC) 무기 전용 영웅 강화석. 희귀 강화석 3개를 합성해서 얻을 수 있어요.' },
    legend:   { key: 'legend',   name: '전설 강화석', kind: '강화석', stars: 5, desc: '별 5개(LEGEND) 무기 전용 — 가장 귀한 전설 강화석이에요. 영웅 강화석 3개를 합성해서 얻을 수 있고, 분해하면 영웅 강화석 2개가 돼요.' },
  };
  // 강화 별 규칙: 무기 별 수(m)와 강화석 별 수(n)가 "정확히 같을 때"만 강화 가능 (1:1 매칭).
  function weaponStars(def) { return def && def.stars ? def.stars : 0; }
  function canEnhanceWith(def, stoneKey) {
    const it = STONES[stoneKey];
    return !!(def && it && it.stars === weaponStars(def));
  }
  function gradeForStars(stars) {
    const k = GRADE_ORDER.find(function (g) { return GRADES[g].stars === stars; });
    return k ? GRADES[k] : null;
  }
  /* ---------- 무기 파괴 방지권 (2026-12-28 12.28 최종: 등급별 5종 + 구간별 필요 장수) ----------
   *  ★ 방지권(protect_1)      → COMMON ★1
   *  ★★ 방지권(protect_2)     → COMMON ★1 ~ UNCOMMON ★2
   *  ★★★ 방지권(protect_3)    → COMMON ★1 ~ RARE ★3
   *  ★★★★ 방지권(protect_4)   → COMMON ★1 ~ EPIC ★4
   *  ★★★★★ 방지권(protect_5)  → COMMON ★1 ~ LEGEND ★5
   *  - 상위 등급 방지권은 하위 등급 무기에도 사용할 수 있다 (ticket.stars >= weaponStars).
   *  - 12.28 하율 님 추가 요청: "+(n+1) ~ +(n+5)로 강화시키는 강화에서 파괴 시 n개의 해당 무기 등급의 방지권이 필요"
   *      need(target) = target <= 5 ? 0 : ceil((target - 5) / 5)
   *      → +1~+5: 0장(파괴 없음) · +6~+10: 1장 · +11~+15: 2장 · +16~+20: 3장 · 이후 5단계마다 +1장
   *  - 파괴 판정이 실제로 났을 때만 적용 가능한 가장 낮은 등급부터 정확히 need(target)장 소모 (성공·실패 시 미소모).
   *  - 상점 판매: ★ 방지권(protect_1) 1장 = 500 G만 판매. ★★~★★★★★는 비매품(획득처·가격 추후 결정).
   *  - 구 단일 방지권(protectTicket) 세이브는 ★ 방지권(protect_1)으로 합산 마이그레이션.
   */
  const PROTECT_KEY = 'protect_1';
  const PROTECT_ORDER = ['protect_1', 'protect_2', 'protect_3', 'protect_4', 'protect_5'];
  const PROTECT = {
    KEY: PROTECT_KEY,
    price: PROVISIONAL.PROTECT_PRICE,
    order: PROTECT_ORDER,
    minTarget: 6,                       // +6부터 파괴 판정 존재
    starsOf(key) { const m = /^protect_(\d)$/.exec(String(key || '')); return m ? +m[1] : 0; },
    applicable(ticketKey, weaponStars) { const s = PROTECT.starsOf(ticketKey); return s > 0 && weaponStars > 0 && s >= weaponStars; },
    applicableKeys(weaponStars) { return PROTECT_ORDER.filter(function (k) { return PROTECT.applicable(k, weaponStars); }); },
    /* 적용 가능한 방지권 중 가장 낮은 등급 1장 선택 (없으면 null) */
    pick(items, weaponStars) {
      for (let i = 0; i < PROTECT_ORDER.length; i++) {
        const k = PROTECT_ORDER[i];
        if (PROTECT.applicable(k, weaponStars) && ((items && items[k]) || 0) > 0) return k;
      }
      return null;
    },
    countApplicable(items, weaponStars) {
      let n = 0;
      PROTECT_ORDER.forEach(function (k) { if (PROTECT.applicable(k, weaponStars)) n += ((items && items[k]) || 0); });
      return n;
    },
    /* 실제 파괴 판정 시 소모할 방지권 목록 — 적용 가능한 가장 낮은 등급부터 count장 (부족하면 null) */
    take(items, weaponStars, count) {
      if (count <= 0) return [];
      const out = [];
      for (let i = 0; i < PROTECT_ORDER.length && out.length < count; i++) {
        const k = PROTECT_ORDER[i];
        if (!PROTECT.applicable(k, weaponStars)) continue;
        let q = Math.max(0, (items && items[k]) || 0);
        while (q > 0 && out.length < count) { out.push(k); q -= 1; }
      }
      return out.length === count ? out : null;
    },
    /* 목표 강화 단계(target)에 필요한 방지권 장수: +1~+5 0장 · +6~+10 1장 · +11~+15 2장 · +16~+20 3장 */
    need(target) { return target <= 5 ? 0 : Math.ceil((target - 5) / 5); },
  };
  // 강화석 합성·분해 규칙: 같은 단계 3개 → 바로 위 단계 1개 / 같은 단계 1개 → 바로 아래 단계 2개
  // (3 → 1 과 1 → 2 의 비대칭 비율이라 왕복해도 이득이 생기지 않음)
  const STONE_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legend'];
  const STONE_RULES = { synthSame: 3, synthOut: 1, decompSame: 1, decompOut: 2 };
  const WEAPONS = {
    STICK: {
      id: 'STICK', name: '막대기', grade: 'COMMON', stars: 1,
      atk: 5,                                   // 기본 공격력 +5 (Lv.1 최종 15)
      price: PROVISIONAL.STICK_PRICE,
      stone: PROVISIONAL.STICK_ENHANCE_STONE,   // PROVISIONAL
      coeff: PROVISIONAL.STICK_ENHANCE_COEFF,   // PROVISIONAL
      stats: Object.assign({}, PROVISIONAL.STICK_ADVANCED_STATS), // 미정 → 0
      skill: 'STICK_SKILL',
      desc: '기본 공격력 +5. 상점에서 무제한 구매 가능, 강화 가능.',
    },
    // 상위 등급 무기는 "추후 설계" — 등급 구조만 준비 (획득 시스템 없음)
  };
  const SKILLS = {
    STICK_SKILL: PROVISIONAL.STICK_SKILL,
  };

  /* ---------- 몬스터 (기획서 4절 · 2026-12-28 라운드 12 수치) ----------
   * 2026-12-28 6차: 방어력 제거와 함께 몬스터 공격력이 그대로 플레이어 HP에서 깎인다.
   *  그린 HP 90·공격력 12 / 옐로우 HP 150·공격력 30 / 레드 HP 360·돌진 45·충격파 40 / 분열체 HP 30·공격력 9
   * 2026-12-28 라운드 12:
   *  · 레드·킹 슬라임 점프 충격파 범위 1.25배 — 레드 shockRadius 46 → 57.5, 킹 92 → 115
   *  · 레드 슬라임 경험치·전리품 5 고정: 원본 exp 5 · 분열체 exp 4 → 5 · 적색빛 점액 판매가 5G (4가 뜨던 원인 = 분열체 exp 4)
   *  · 킹 슬라임 2페이즈 분열체(블랙 그린·옐로우·레드) 전투 수치 = 원본 그린·옐로우·레드의 1.5배 (BLACK_STAT_SCALE)
   *    대상: HP · 공격력(접촉/근접/돌진/가시) · 충격파 피해 · 충격파 범위. (공격 간격·이동 속도·인식 범위·경험치 0·드랍은 기존 유지)
   */
  const BLACK_STAT_SCALE = 1.5;
  const M_GREEN  = { name: '그린 슬라임',  hp: 90,  atk: 12, interval: 1.8, exp: 3,  drop: 'slime_green',  respawn: 10, speed: 26, aggro: 150, kind: 'melee' };
  const M_YELLOW = { name: '옐로우 슬라임', hp: 150, atk: 30, interval: 2.5, exp: 8,  drop: 'slime_yellow', respawn: 12, speed: 22, aggro: 210, kind: 'ranged' };
  const M_RED    = { name: '레드 슬라임',  hp: 360, atk: 45, interval: 2.4, exp: 5,  drop: 'slime_red',    respawn: 15, speed: 28, aggro: 180, kind: 'charge', split: 4, shockDmg: 40, shockRadius: 46 * SHOCK.SCALE };
  const MONSTERS = {
    green: M_GREEN,
    yellow: M_YELLOW,
    red: M_RED,
    // 2026-12-28 라운드 12: 분열체 1마리 경험치 4 → 5 ("자주 4로 뜬다"의 원인). 적색빛 점액(5G) 1개씩 → 4마리 = 4개(20G).
    // 원본(레드)의 1회성 보상(EXP 5 · 빛나는 적색빛 5% 판정 · 처치 통계 · 퀘스트 · 리스폰)은 4마리 전멸 시 1회.
    shard: { name: '레드 슬라임 분열체', hp: 30, atk: 9, interval: 1.5, exp: 5, drop: 'slime_red', respawn: 0, speed: 64, aggro: 260, kind: 'melee', square: true, isShard: true },
    king: { name: '킹 슬라임', hp: 1200, atk: 52, interval: 4.5, exp: 100, drop: 'slime_black', respawn: 300, isBoss: true,
                landDmg: 52, shockDmg: 30, shockRadius: 92 * SHOCK.SCALE },
    b_green:  { name: '블랙 그린',    hp: M_GREEN.hp * BLACK_STAT_SCALE,  atk: M_GREEN.atk * BLACK_STAT_SCALE,  interval: 1.8, exp: 0,  drop: 'slime_green',  speed: 28, aggro: 320, kind: 'melee', black: true },
    b_yellow: { name: '블랙 옐로우',  hp: M_YELLOW.hp * BLACK_STAT_SCALE, atk: M_YELLOW.atk * BLACK_STAT_SCALE, interval: 2.3, exp: 0,  drop: 'slime_yellow', speed: 24, aggro: 360, kind: 'ranged', black: true },
    b_red:    { name: '블랙 레드',    hp: M_RED.hp * BLACK_STAT_SCALE,     atk: M_RED.atk * BLACK_STAT_SCALE,     interval: 2.2, exp: 0,  drop: 'slime_red',    speed: 30, aggro: 340, kind: 'charge', split: 4, black: true, shockDmg: M_RED.shockDmg * BLACK_STAT_SCALE, shockRadius: M_RED.shockRadius * BLACK_STAT_SCALE },
    b_shard:  { name: '블랙 레드 분열체', hp: 50, atk: 12, interval: 1.5, exp: 0, drop: null, speed: 68, aggro: 300, kind: 'melee', square: true, isShard: true, black: true },
  };

  /* ---------- 킹 슬라임 3페이즈 — 「최후의 발악 킹 슬라임」 (2026-12-28 6차) ----------
   * 2페이즈 검은 슬라임 3마리를 모두 격퇴하면 발동. HP 200.
   * 둥글게 변해 굴러 돌진(구르기) → 멈춘 뒤 3초 헤롱헤롱 → 다시 돌진 반복.
   * 구르기 대미지(rollDmg)는 2026-12-28 6차에서 직접 정한 값:
   *   10레벨 최대 HP 190 · 레드 돌진 45 · 킹 낙하 52 사이에서 긴장감을 주되 3~4대 버틸 수 있는 55.
   */
  const KING_FINAL = {
    name: '최후의 발악 킹 슬라임',
    hp: 200,
    rollDmg: 55,
    rollSpeed: 155,
    rollTime: 1.5,
    dizzyTime: 3.0,
    // 2026-12-28 라운드 12: 3페이즈 크기 축소 — 플레이어 점프 높이(40px)로 뛰어넘을 수 있는 크기.
    //  구르기(원) 26×26 · 헤롱헤롱 26×22. 히트박스도 이 크기와 정확히 일치한다.
    w: 26, h: 26, dizzyH: 22,
  };
  // 킹 슬라임 페이즈 전환 컷신 길이(초) — 2026-12-28 라운드 12
  const CUTSCENE = { p1to2: 1.9, p2to3: 2.0 };

  /* ---------- 아이템 / 전리품 (기획서 8절) ---------- */
  const ITEMS = {
    slime_green: { key: 'slime_green', name: '녹색빛 점액', price: 3,  shinyDrop: 'shiny_green',  color: '#6fd45a', dark: '#3fa23a', kind: '전리품',
      desc: '그린 슬라임을 쓰러뜨리면 얻는 싱그러운 점액. 전리품 상인에게 팔거나 마을 주민의 부탁에 쓸 수 있어요.' },
    slime_yellow:{ key: 'slime_yellow', name: '황색빛 점액', price: 8,  shinyDrop: 'shiny_yellow', color: '#ffd94a', dark: '#c99a1e', kind: '전리품',
      desc: '옐로우 슬라임에게서 얻는 노란 점액. 한 개에 8골드예요.' },
    slime_red:   { key: 'slime_red',   name: '적색빛 점액', price: 5, shinyDrop: 'shiny_red',    color: '#e2533f', dark: '#9c2e24', kind: '전리품',
      desc: '레드 슬라임이 분열체 4마리로 쪼개질 때 하나씩 떨어뜨리는 붉은 점액. 한 개에 5골드로, 분열체를 모두 쓰러뜨리면 4개(20골드)를 얻을 수 있어요.' },
    slime_black: { key: 'slime_black', name: '칠흑빛 점액', price: PROVISIONAL.BLACK_SLIME_PRICE, shinyDrop: 'shiny_black', color: '#2b2b3a', dark: '#5a4a8a', kind: '전리품',
      desc: '킹 슬라임을 쓰러뜨리면 얻는 칠흑빛 점액. 모험가의 증표로, 왕의 영역 끝 경호원에게 1개를 제출하면 다음 마을로 통하는 길이 열려요. 전리품 상인에게 1개·전부 판매할 수도 있어요.' },
    shiny_green: { key: 'shiny_green', name: '빛나는 녹색빛 점액', price: 30,  shinyOf: 'slime_green',  stone: 'common',  color: '#9cff7a', dark: '#3fa23a', shiny: true, kind: '빛나는 전리품',
      desc: '가끔 몬스터에게서 나오는 반짝이는 녹색 점액. 대장장이에게 가져가면 일반 강화석 1개로 바꿔 줘요. 전리품 상인에게 팔면 일반 점액 값의 10배를 받아요.' },
    shiny_yellow:{ key: 'shiny_yellow',name: '빛나는 황색빛 점액', price: 80,  shinyOf: 'slime_yellow', stone: 'uncommon', color: '#fff08a', dark: '#c99a1e', shiny: true, kind: '빛나는 전리품',
      desc: '반짝이는 황색 점액. 대장장이에게 가져가면 일반 강화석 2개로 바꿔 줘요. 전리품 상인에게 팔면 일반 점액 값의 10배를 받아요.' },
    shiny_red:   { key: 'shiny_red',   name: '빛나는 적색빛 점액', price: 50,  shinyOf: 'slime_red',    stone: 'rare',    color: '#ff8a70', dark: '#9c2e24', shiny: true, kind: '빛나는 전리품',
      desc: '반짝이는 적색 점액. 대장장이에게 가져가면 일반 강화석 3개로 바꿔 줘요. 전리품 상인에게 팔면 일반 점액 값의 10배를 받아요.' },
    shiny_black: { key: 'shiny_black', name: '빛나는 칠흑빛 점액', price: PROVISIONAL.SHINY_BLACK_PRICE, shinyOf: 'slime_black', stone: 'epic', color: '#9a8cff', dark: '#5a4a8a', shiny: true, kind: '빛나는 전리품',
      desc: '킹 슬라임에게서 아주 가끔 나오는 반짝이는 칠흑빛 점액. 대장장이에게 가져가면 정제 강화석 2개로 바꿔 줘요. 전리품 상인에게 팔면 일반 점액 값의 10배를 받아요.' },
    // 2026-12-28 12.28 최종: 등급별 무기 파괴 방지권 5종 (★~★★★★★). ★ 방지권만 500G 판매, ★★~★★★★★는 비매품.
    protect_1: { key: 'protect_1', name: '★ 방지권', stars: 1, price: PROVISIONAL.PROTECT_PRICE, kind: '강화 보조', noSell: true, protect: true, appliesText: 'COMMON ★1',
      desc: '무기 파괴 방지권(★). +6 이상 강화에서 무기가 파괴될 때 필요 장수만큼 소모해 파괴를 막아 줘요. 적용 가능 무기: COMMON ★1 (상위 등급 방지권은 하위 등급 무기에도 사용 가능). 필요 장수: +6~+10 1장 · +11~+15 2장 · +16~+20 3장. 실제 파괴 판정이 났을 때만 소모되고, 성공·실패 시에는 소모되지 않아요.' },
    protect_2: { key: 'protect_2', name: '★★ 방지권', stars: 2, price: null, kind: '강화 보조', noSell: true, protect: true, appliesText: 'COMMON ★1 ~ UNCOMMON ★2',
      desc: '무기 파괴 방지권(★★). +6 이상 강화에서 무기가 파괴될 때 필요 장수만큼 소모해 파괴를 막아 줘요. 적용 가능 무기: COMMON ★1 ~ UNCOMMON ★2 (상위 등급 방지권은 하위 등급 무기에도 사용 가능). 필요 장수: +6~+10 1장 · +11~+15 2장 · +16~+20 3장. 획득처·가격은 추후 결정.' },
    protect_3: { key: 'protect_3', name: '★★★ 방지권', stars: 3, price: null, kind: '강화 보조', noSell: true, protect: true, appliesText: 'COMMON ★1 ~ RARE ★3',
      desc: '무기 파괴 방지권(★★★). +6 이상 강화에서 무기가 파괴될 때 필요 장수만큼 소모해 파괴를 막아 줘요. 적용 가능 무기: COMMON ★1 ~ RARE ★3 (상위 등급 방지권은 하위 등급 무기에도 사용 가능). 필요 장수: +6~+10 1장 · +11~+15 2장 · +16~+20 3장. 획득처·가격은 추후 결정.' },
    protect_4: { key: 'protect_4', name: '★★★★ 방지권', stars: 4, price: null, kind: '강화 보조', noSell: true, protect: true, appliesText: 'COMMON ★1 ~ EPIC ★4',
      desc: '무기 파괴 방지권(★★★★). +6 이상 강화에서 무기가 파괴될 때 필요 장수만큼 소모해 파괴를 막아 줘요. 적용 가능 무기: COMMON ★1 ~ EPIC ★4 (상위 등급 방지권은 하위 등급 무기에도 사용 가능). 필요 장수: +6~+10 1장 · +11~+15 2장 · +16~+20 3장. 획득처·가격은 추후 결정.' },
    protect_5: { key: 'protect_5', name: '★★★★★ 방지권', stars: 5, price: null, kind: '강화 보조', noSell: true, protect: true, appliesText: 'COMMON ★1 ~ LEGEND ★5',
      desc: '무기 파괴 방지권(★★★★★). +6 이상 강화에서 무기가 파괴될 때 필요 장수만큼 소모해 파괴를 막아 줘요. 적용 가능 무기: COMMON ★1 ~ LEGEND ★5 (상위 등급 방지권은 하위 등급 무기에도 사용 가능). 필요 장수: +6~+10 1장 · +11~+15 2장 · +16~+20 3장. 획득처·가격은 추후 결정.' },
  };
  const SHINY_CHANCE = 0.05;             // 몬스터 처치마다 5%
  const POTION = { key: 'potion', name: '하위 HP 물약', price: PROVISIONAL.POTION_PRICE, healPct: 0.10, cooldown: 5, max: Infinity, kind: '소비 아이템', desc: '마시면 최대 체력의 10%를 회복해요. 쿨타임 5초. 인벤토리에서 단축키 1·2·3에 등록해 쓸 수 있어요.' };

  /* ---------- 지역 (기획서 3절) ---------- */
  const MAPS = {
    town:   { id: 'town',   name: PROVISIONAL.TOWN_NAME,  short: '마을',  w: 60 * 16, safe: true },
    meadow: { id: 'meadow', name: '1-1 초원',             short: '초원',  w: 72 * 16 },
    swamp:  { id: 'swamp',  name: '1-2 습지',             short: '습지',  w: 72 * 16 },
    nest:   { id: 'nest',   name: '1-3 붉은 둥지',        short: '둥지',  w: 72 * 16 },
    boss:   { id: 'boss',   name: 'BOSS 왕의 영역',       short: '왕의 영역', w: 42 * 16, boss: true },
  };
  const MAP_ORDER = ['town', 'meadow', 'swamp', 'nest', 'boss'];

  /* ---------- 메인 퀘스트 (기획서 10절 · 지역 1 큰 목표 흐름) ----------
   * NPC에게 받지 않고 목표 달성 시 자동 진행. 앞선 퀘스트를 완료하기 전에는
   * 다음 퀘스트가 완료 처리되지 않으며, 이미 달성한 조건은 기록해 두었다가
   * 앞선 퀘스트가 끝나는 순간 자동으로 이어서 진행된다.
   */
  const MAIN_QUESTS = [
    { id: 'mq1', title: '초록샘 마을',     desc: '초록샘 마을에서 모험을 시작했다.', target: 1,
      reward: { stones: { common: 3 } } },
    { id: 'mq2', title: '수상한 슬라임',   desc: '초원에서 슬라임들이 평소와 다르게 행동하고 있어. 1-1 초원, 1-2 습지, 1-3 붉은 둥지를 탐사해 이상 행동을 조사하자.', target: 3, explore: ['meadow', 'swamp', 'nest'],
      reward: { gold: 80, stones: { common: 5, uncommon: 1 } } },
    { id: 'mq3', title: '초원의 왕',       desc: '초원 깊숙한 곳, 왕의 영역에서 킹 슬라임을 처치하고 칠흑빛 점액을 얻자.', target: 1,
      reward: { gold: 150, stones: { uncommon: 3, rare: 2 } } },
    { id: 'mq4', title: '새로운 길',       desc: '칠흑빛 점액(모험가의 증표)을 왕의 영역 끝 경호원에게 제출해 다음 마을로 통하는 길을 열자.', target: 1,
      reward: { gold: 300, stones: { epic: 2, legend: 1 } } },
  ];

  /* ---------- 서브 퀘스트 (NPC 직접 수령·보고) ---------- */
  const SUB_QUESTS = [
    { id: 'sq1', npc: 'villager', title: '텃밭을 망치는 슬라임', desc: '초원의 그린 슬라임 5마리를 처치해 주세요.', type: 'kill', target: 'green', count: 5, reward: 30, msgOk: '덕분에 텃밭을 지킬 수 있겠어요! 고마워요, 모험가님.' },
    { id: 'sq2', npc: 'villager', title: '점액 수집', desc: '녹색빛 점액 5개를 모아서 가져다 주세요.', type: 'collect', item: 'slime_green', count: 5, reward: 45, msgOk: '점액은 약재로 유용하답니다. 잘 받을게요!' },
    { id: 'sq3', npc: 'traveler', title: '습지 탐험', desc: '1-2 습지에 가서 길이 이어지는지 확인해 주세요.', type: 'visit', map: 'swamp', count: 1, reward: 35, msgOk: '역시 습지로 이어지는 길이 있었군요. 이 정보값이에요!' },
    { id: 'sq4', npc: 'traveler', title: '붉은 둥지 조사', desc: '1-3 붉은 둥지의 레드 슬라임을 1마리 처치해 주세요.', type: 'kill', target: 'red', count: 1, reward: 60, msgOk: '레드 슬라임이 정말 강하더군요… 대단해요, 모험가님!' },
  ];

  /* 메인 퀘스트 보상 표시 문구 */
  function rewardText(rw) {
    if (!rw) return '';
    const parts = [];
    if (rw.gold) parts.push(Fmt.num(rw.gold) + ' G');
    if (rw.exp) parts.push(Fmt.num(rw.exp) + ' EXP');
    if (rw.potions) parts.push('물약 ' + Fmt.num(rw.potions) + '개');
    if (rw.stones) Object.keys(rw.stones).forEach(function (k) { if (rw.stones[k]) parts.push(STONES[k].name + ' ' + Fmt.num(rw.stones[k]) + '개'); });
    return parts.join(' · ');
  }

  /* ---------- 세이브 ---------- */
  const SAVE_KEY = 'slime_rpg_save_v1';

  global.SL = global.SL || {};
  global.SL.CFG = {
    VERSION: '1.0.0',
    PROVISIONAL, VIEW, PLAYER,
    expNeed, statsAt, LEVEL_TABLE,
    Enhance, GRADES, GRADE_ORDER, gradeForStars, STONES, WEAPONS, SKILLS, weaponStars, canEnhanceWith, STONE_ORDER, STONE_RULES, PROTECT, PROTECT_ORDER,
    MONSTERS, KING_FINAL, CUTSCENE, BLACK_STAT_SCALE, ITEMS, SHINY_CHANCE, POTION, PROTECT_KEY,
    Fmt, SHOCK, shockZoneHit,
    MAPS, MAP_ORDER, MAIN_QUESTS, SUB_QUESTS, SAVE_KEY, rewardText, josaIGa,
  };
})(window);
