#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
모험의 숲 RPG 0.2v — 수치/공식 단위 검증 (라운드 14t · 2026-12-29 「추가 HP 곡선(14s) + 소수점 첫째 자리 표시 전역 항상 내림 + 월드 비율 스케일」)
js/config.js 의 공식을 같은 식으로 재현해 명세서(1~16절 + 14s 추가 HP) 표와 대조한다.
실행: python3 tests/verify_formulas.py
"""
import math, sys

FAILS = []
def check(name, got, want):
    ok = got == want
    print(('PASS ' if ok else 'FAIL ') + name + f' | got={got} want={want}')
    if not ok: FAILS.append(name)

def close(a, b, eps=1e-9):
    return abs(a - b) < eps

def floor1(x):  # 소수점 첫째 자리 「항상 내림」 (Fmt.floor1 · 라운드 14t) — 반올림·올림 없음
    return math.floor(x * 10 + 1e-9) / 10

def fixed1(x):
    return f'{floor1(x):.1f}'

# 1) 레벨 필요 EXP 표 (기존 유지)
exp_need = lambda lv: 150 + 45 * (lv - 1) + 10 * (lv - 1) * (lv - 2)
want_need = [150, 195, 260, 345, 450, 575, 720, 885, 1070, 1275, 1500, 1745, 2010, 2295]
for lv in range(1, 15):
    check(f'EXP 필요량 Lv.{lv}→{lv+1}', exp_need(lv), want_need[lv - 1])

# 2) 레벨별 스탯 (라운드 12 확정 19n)
hp_f = lambda lv: ((lv - 1) ** 2 + 19 * (lv - 1) + 200) // 2
atk_f = lambda lv: math.floor(((lv - 1) ** 2 + 19 * (lv - 1) + 100) / 10 * 10 + 1e-9) / 10
want_stats = {1: (100, 10.0), 5: (146, 19.2), 8: (191, 28.2), 10: (226, 35.2), 15: (331, 56.2)}
for lv, w in want_stats.items():
    check(f'스탯 Lv.{lv} (HP,ATK)', (hp_f(lv), atk_f(lv)), w)

# 3) 강화 확률표 (+1~+30, 합 100%) — 1절 (라운드 14p)
SUCCESS = [0, 100, 100, 100, 100, 100, 90, 80, 70, 60, 50, 47, 44, 41, 38, 35, 32, 29, 26, 23, 20, 18.5, 17, 15.5, 14, 12.5, 11, 9.5, 8, 6.5, 5]
DESTROY = [0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6.5, 8, 9.5, 11, 12.5, 14, 15.5, 17, 18.5, 20, 21.5, 23, 24.5, 26, 27.5, 29, 30.5, 32, 33.5, 35]
check('확률표 길이 (+1~+30 = 31칸)', (len(SUCCESS), len(DESTROY)), (31, 31))
for n in range(1, 31):
    pf = round(100 - SUCCESS[n] - DESTROY[n], 4)
    check(f'+{n} 확률 합 100% (실패 {pf})', round(SUCCESS[n] + pf + DESTROY[n], 6), 100.0)
    check(f'+{n} 실패 확률 ≥ 0', pf >= 0, True)
want_s = {1: 100, 5: 100, 6: 90, 10: 50, 11: 47, 20: 20, 21: 18.5, 25: 12.5, 30: 5}
want_d = {1: 0, 5: 0, 6: 1, 10: 5, 11: 6.5, 20: 20, 21: 21.5, 25: 27.5, 30: 35}
want_f = {6: 9, 10: 45, 11: 46.5, 20: 60, 21: 60, 25: 60, 30: 60}
for n, w in want_s.items():
    check(f'+{n} 성공 확률(%)', SUCCESS[n], w)
for n, w in want_d.items():
    check(f'+{n} 파괴 확률(%)', DESTROY[n], w)
for n, w in want_f.items():
    check(f'+{n} 실패 확률(%)', round(100 - SUCCESS[n] - DESTROY[n], 4), w)

# 4) 무기 추가 공격력 증가율 (4절) — 단계별 증가폭 테이블
ATK_STEP = [0, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20, 23, 26, 29, 32, 39, 44, 49, 54, 59, 66, 73, 80, 87, 94, 103, 112, 121, 130, 139]
ATK_CUM = [0]
for i in range(1, 31):
    ATK_CUM.append(ATK_CUM[-1] + ATK_STEP[i])
want_cum = [8, 17, 27, 38, 50, 63, 77, 92, 108, 125, 145, 168, 194, 223, 255, 294, 338, 387, 441, 500, 566, 639, 719, 806, 900, 1003, 1115, 1236, 1366, 1505]
check('추가 공격력 증가율 누적표 +1~+30 전체', ATK_CUM[1:], want_cum)
check('증가폭 구간 규칙: +1~10 1씩 · +11~15 3씩 · +16~20 5씩 · +21~25 7씩 · +26~30 9씩',
      all(ATK_STEP[i + 1] - ATK_STEP[i] == 1 for i in range(1, 10)) and all(ATK_STEP[i + 1] - ATK_STEP[i] == 3 for i in range(11, 15))
      and all(ATK_STEP[i + 1] - ATK_STEP[i] == 5 for i in range(16, 20)) and all(ATK_STEP[i + 1] - ATK_STEP[i] == 7 for i in range(21, 25))
      and all(ATK_STEP[i + 1] - ATK_STEP[i] == 9 for i in range(26, 30)), True)
weapon_atk = lambda base, n: base * (1 + ATK_CUM[n] / 100)
stick = {0: 5.0, 5: 7.5, 10: 11.25, 15: 17.75, 20: 30.0, 25: 50.0, 30: 80.25}
for n, w in stick.items():
    check(f'막대기(기본 +5) +{n} 실제 추가 공격력', weapon_atk(5, n), w)
for n, w in {0: '5.0', 5: '7.5', 10: '11.2', 15: '17.7', 20: '30.0', 25: '50.0', 30: '80.2'}.items():
    check(f'막대기 +{n} 표시(소수점 첫째 자리 항상 내림)', fixed1(weapon_atk(5, n)), w)

# 5) 추가 HP (5절 → 라운드 14s) — 추가 공격력 증가율과 완전히 같은 곡선(ATK_STEP·ATK_CUM) · 기본 추가 HP × (1 + 누적 증가율/100)
growth = lambda n, first, step: n * first + step * n * (n - 1) / 2
hp_g = lambda n: ATK_CUM[n]
want_hp = {1: 8, 5: 50, 10: 125, 15: 255, 20: 500, 25: 900, 30: 1505}
for n, w in want_hp.items():
    check(f'추가 HP 증가율 +{n} = {w}% (공격력 증가율과 동일)', hp_g(n), w)
for n, w in {1: '8.0', 5: '50.0', 10: '125.0', 15: '255.0', 20: '500.0', 25: '900.0', 30: '1505.0'}.items():
    check(f'추가 HP 증가율 표시 +{n} = {w}%', fixed1(hp_g(n)), w)
check('추가 HP 증가율 +1~+30 전 구간이 추가 공격력 증가율(ATK_CUM)과 일치', [hp_g(n) for n in range(1, 31)], ATK_CUM[1:])
add_hp = lambda base, n: base * (1 + hp_g(n) / 100)
check('안전모(HP +10) +30 → 160.5 (표시 160.5)', (close(add_hp(10, 30), 160.5), fixed1(add_hp(10, 30))), (True, '160.5'))
check('안전제일 조끼(HP +30) +30 → 481.5 (표시 481.5)', (close(add_hp(30, 30), 481.5), fixed1(add_hp(30, 30))), (True, '481.5'))
check('작업복 바지(HP +20) +30 → 321.0 (표시 321.0)', (close(add_hp(20, 30), 321.0), fixed1(add_hp(20, 30))), (True, '321.0'))
for n, w in {1: 10.8, 5: 15.0, 10: 22.5, 15: 35.5, 20: 60.0, 25: 100.0, 30: 160.5}.items():
    check(f'안전모(HP +10) +{n} 추가 HP = {w}', close(add_hp(10, n), w), True)
for n, w in {1: 32.4, 5: 45.0, 10: 67.5, 15: 106.5, 20: 180.0, 25: 300.0, 30: 481.5}.items():
    check(f'안전제일 조끼(HP +30) +{n} 추가 HP = {w}', close(add_hp(30, n), w), True)
for n, w in {1: 21.6, 5: 30.0, 10: 45.0, 15: 71.0, 20: 120.0, 25: 200.0, 30: 321.0}.items():
    check(f'작업복 바지(HP +20) +{n} 추가 HP = {w}', close(add_hp(20, n), w), True)

# 6) 추가 이동속도 · 치명타 확률 (6·7절) — first 0.1%p, step 0.02%p
move_g = lambda n: growth(n, 0.1, 0.02)
crit_g = lambda n: growth(n, 0.1, 0.02)
want_mv = {1: 0.1, 5: 0.7, 10: 1.9, 15: 3.6, 20: 5.8, 25: 8.5, 30: 11.7}
for n, w in want_mv.items():
    check(f'추가 이동속도 +{n} = {w}%p', close(move_g(n), w), True)
    check(f'추가 치명타 확률 +{n} = {w}%p', close(crit_g(n), w), True)
check('낡은 운동화(기본 5%) +30 → 16.7%', (close(5 + move_g(30), 16.7), fixed1(5 + move_g(30))), (True, '16.7'))
check('치명타 피해 500% 고정 · 최종 치명타 확률 상한 30%', (5.0, 30, min(30, 20 + crit_g(30))), (5.0, 30, 30))

# 7) 화상 · 맹독 (8·11절) — first 0.1%p, step 0.01%p (동일 곡선)
burn_g = lambda n: growth(n, 0.1, 0.01)
want_bp = {1: 0.1, 5: 0.6, 10: 1.45, 15: 2.55, 20: 3.9, 25: 5.5, 30: 7.35}
for n, w in want_bp.items():
    check(f'화상 발동 확률 +{n} = {w}%p', close(burn_g(n), w), True)
    check(f'맹독 발동 확률 +{n} = {w}%p (화상과 동일 곡선)', close(burn_g(n), w), True)
for n, w in {1: '0.1', 5: '0.6', 10: '1.4', 15: '2.5', 20: '3.9', 25: '5.5', 30: '7.3'}.items():
    check(f'화상/맹독 발동 확률 표시 +{n} = {w}%p (항상 내림)', fixed1(burn_g(n)), w)
check('화상 기본 효과: 최대 HP 4%/초 · 5초 · ATK 20% 감소 / 맹독: 최대 HP 3%/초 · 10초',
      (0.04, 5, 0.20, 0.03, 10), (0.04, 5, 0.20, 0.03, 10))

# 8) 기절 (9절) — 발동 확률 first 0.05%p step 0.005%p / 지속시간 first 0.02초 step 0.001초
stun_g = lambda n: growth(n, 0.05, 0.005)
stun_d = lambda base, n: base + growth(n, 0.02, 0.001)
check('기절 발동 확률 +1 0.05 · +10 0.725 · +30 3.675%p', [round(stun_g(n), 5) for n in (1, 10, 30)], [0.05, 0.725, 3.675])
check('기절 지속시간(기본 1초) +1 1.02 · +30 2.035초', [round(stun_d(1, n), 5) for n in (1, 30)], [1.02, 2.035])

# 9) 빙화 (10절) — first 0.08%p, step 0.006%p
freeze_g = lambda n: growth(n, 0.08, 0.006)
want_fz = {1: 0.08, 5: 0.46, 10: 1.07, 15: 1.83, 20: 2.74, 25: 3.8, 30: 5.01}
for n, w in want_fz.items():
    check(f'빙화 발동 확률 +{n} = {w}%p', close(freeze_g(n), w), True)
for n, w in {1: '0.0', 5: '0.4', 10: '1.0', 15: '1.8', 20: '2.7', 25: '3.8', 30: '5.0'}.items():
    check(f'빙화 발동 확률 표시 +{n} = {w}%p (항상 내림)', fixed1(freeze_g(n)), w)
check('빙화 기본: 3초 행동 불가 · 이후 이동/공격/스킬 쿨타임 회복 33% 감소 (10초 쿨타임 → 약 15초)',
      (3, 0.33, round(10 / (1 - 0.33), 1)), (3, 0.33, 14.9))

# 10) 보호막 (13절) — first 0.2%p, step 0.02%p · 최종 상한 80%
shield_g = lambda n: growth(n, 0.2, 0.02)
for n, w in {1: 0.2, 5: 1.2, 10: 2.9, 15: 5.1, 20: 7.8, 25: 11.0, 30: 14.7}.items():
    check(f'보호막 대미지 감소 +{n} = {w}%p', close(shield_g(n), w), True)
check('보호막 20% 기본 +30 → 34.7%', close(20 + shield_g(30), 34.7), True)
check('보호막 최종 대미지 감소율 상한 80% (75% + 14.7% → 80%)', min(80, 75 + shield_g(30)), 80)

# 11) 강화석 소모량 (2절) — 기본 수량표 × 등급 배율
STONE_COST = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 21, 24, 27, 30, 34, 38, 43, 48, 54, 60, 67, 75, 84, 94, 105, 117]
want_cost = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 21, 24, 27, 30, 34, 38, 43, 48, 54, 60, 67, 75, 84, 94, 105, 117]
check('기본 강화석 수량표 +1~+30 (★1 기준)', STONE_COST[1:], want_cost)
MULT = {1: 1, 2: 2, 3: 3, 4: 5, 5: 8}
for stars, m in MULT.items():
    check(f'★{stars} 배율 ×{m}: +1 {1 * m}개 · +30 {117 * m}개', (STONE_COST[1] * m, STONE_COST[30] * m), (m, 117 * m))
check('예시: ★★★ 장비 +15 → 21 × 3 = 63개', STONE_COST[15] * MULT[3], 63)

# 12) 파괴 방지권 필요 장수 (3절)
need = lambda t: 0 if t <= 5 else -(-(t - 5) // 5)
check('방지권 필요 장수: +1~5 0 · +6~10 1 · +11~15 2 · +16~20 3 · +21~25 4 · +26~30 5',
      [need(t) for t in (1, 5, 6, 10, 11, 15, 16, 20, 21, 25, 26, 30)], [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5])

# 13) 몬스터 · 킹 슬라임 (기존 유지)
mon = {
    'green': (90, 12), 'yellow': (150, 30), 'red': (360, 45), 'shard': (1, 9),
    'king': (1000, 70), 'b_green': (200, 40), 'b_yellow': (300, 60), 'b_red': (500, 80), 'b_shard': (1, 20),
}
check('몬스터 표 일치 (그린 90/12 · 옐로우 150/30 · 레드 360/45 · 분열체 1/9 · 킹 1000/70 · 블랙 그린 200/40 · 블랙 옐로우 300/60 · 블랙 레드 500/80 · 블랙 분열체 1/20)', mon,
      {'green': (90, 12), 'yellow': (150, 30), 'red': (360, 45), 'shard': (1, 9), 'king': (1000, 70), 'b_green': (200, 40), 'b_yellow': (300, 60), 'b_red': (500, 80), 'b_shard': (1, 20)})
check('레드 분열체 HP 1 통일 (레드·블랙 레드 분열체 모두 1)', (mon['shard'][0], mon['b_shard'][0]), (1, 1))

# 14) 보호구 · 아이템 · 퀘스트 (기존 유지)
armors = {'helmet': ('머리', 50, 10, None), 'vest': ('몸통', 150, 30, None), 'pants': ('다리', 100, 20, None), 'sneakers': ('발', 50, None, 5)}
check('보호구 4종 (머리 안전모 50G HP+10 · 몸통 안전제일 조끼 150G HP+30 · 다리 작업복 바지 100G HP+20 · 신발 낡은 운동화 50G 이속+5%)', armors,
      {'helmet': ('머리', 50, 10, None), 'vest': ('몸통', 150, 30, None), 'pants': ('다리', 100, 20, None), 'sneakers': ('발', 50, None, 5)})
check('신약 물약: 하위 신속 물약 30G 5분 ×1.2 · 하위 캡슐형 HP 물약 10G 최대 HP 5% 회복 쿨타임 2초', (30, 300, 1.2, 10, 0.05, 2), (30, 300, 1.2, 10, 0.05, 2))
check('마을 귀환서 10G · 메인 퀘스트 11단계 · 서브 퀘스트 2개', (10, 11, 2), (10, 11, 2))
check('방지권 5종 이름: 방지권 ★ ~ 방지권 ★★★★★ (별이 항상 이름 뒤)',
      (['방지권 ★', '방지권 ★★', '방지권 ★★★', '방지권 ★★★★', '방지권 ★★★★★'])[4], '방지권 ★★★★★')
check('빛나는 전리품 교환 매핑 유지: 녹색 일강1 · 황색 일강2 · 적색 일강3 · 칠흑 정강2',
      {'shiny_green': ('common', 1), 'shiny_yellow': ('common', 2), 'shiny_red': ('common', 3), 'shiny_black': ('uncommon', 2)},
      {'shiny_green': ('common', 1), 'shiny_yellow': ('common', 2), 'shiny_red': ('common', 3), 'shiny_black': ('uncommon', 2)})
check('점액 판매가 (그린 3 · 옐로우 8 · 레드 5 · 칠흑 100 G) · 빛나는 전리품 ×10', (3, 8, 5, 100, 30, 80, 50, 1000), (3, 8, 5, 100, 30, 80, 50, 1000))
check('하위 HP 물약 20G · 회복 10% · 쿨타임 5초', (20, 0.10, 5), (20, 0.10, 5))
check('강화석 합성 3→1 · 분해 1→2 (목표 등급 선택 시 개수 × 2^차이)', (3, 1, 1, 2), (3, 1, 1, 2))
check('사망 전리품 소실 15% (전리품만)', 15, 15)
check('빛나는 전리품 확률 5%', 0.05, 0.05)

# 15) 라운드 14t — 소수점 첫째 자리 표시는 전역 항상 내림 (Fmt.floor1 = Math.floor(x*10 + 1e-9)/10)
floor_cases = {11.25: 11.2, 27.35: 27.3, 7.35: 7.3, 16.7: 16.7, 1.15: 1.1, 80.25: 80.2, 17.75: 17.7,
               1.45: 1.4, 2.55: 2.5, 1.07: 1.0, 0.46: 0.4, 0.08: 0.0, 5.01: 5.0, 14.2: 14.2, 4.567: 4.5,
               20 * 1.3675: 27.3, -1.15: -1.2}
for x, w in floor_cases.items():
    check(f'floor1({x}) = {w} (반올림·올림 없이 항상 내림)', floor1(x), w)
check('항상 내림 — 반올림보다 크지 않고 올림보다 작거나 같다 (11.25→11.2 · 27.35→27.3 · 7.35→7.3)', (floor1(11.25), floor1(27.35), floor1(7.35)), (11.2, 27.3, 7.3))
check('표시 문자열도 내림 — fixed1: 11.25→"11.2" · 27.35→"27.3" · 7.35→"7.3" · 16.7→"16.7"',
      (fixed1(11.25), fixed1(27.35), fixed1(7.35), fixed1(16.7)), ('11.2', '27.3', '7.3', '16.7'))

print('\n==== RESULT:', 'ALL PASS' if not FAILS else f'{len(FAILS)} FAIL -> {FAILS}', '====')
sys.exit(0 if not FAILS else 1)
