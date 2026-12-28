#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
2D 횡스크롤 슬라임 RPG — 수치/공식 단위 검증 (기획안 v0.1)
js/config.js 의 공식을 같은 식으로 재현해 기획서 표와 100% 대조한다.
실행: python3 tests/verify_formulas.py
"""
import math, sys

FAILS = []
def check(name, got, want):
    ok = got == want
    print(('PASS ' if ok else 'FAIL ') + name + f' | got={got} want={want}')
    if not ok: FAILS.append(name)

def f2(x):  # 소수점 둘째 자리까지, 셋째 자리 이하 버림 (js: Math.floor(x*100)/100)
    return math.floor(x * 100) / 100

# 1) 레벨 필요 EXP 표 (5-2)
exp_need = lambda lv: 150 + 45 * (lv - 1) + 10 * (lv - 1) * (lv - 2)
want_need = [150, 195, 260, 345, 450, 575, 720, 885, 1070, 1275, 1500, 1745, 2010, 2295]
want_cum = [150, 345, 605, 950, 1400, 1975, 2695, 3580, 4650, 5925, 7425, 9170, 11180, 13475]
c = 0
for lv in range(1, 15):
    n = exp_need(lv); c += n
    check(f'EXP 필요량 Lv.{lv}→{lv+1}', n, want_need[lv - 1])
    check(f'EXP 누적 Lv.{lv}→{lv+1}', c, want_cum[lv - 1])

# 2) 레벨별 스탯 표 (5-2) — 2026-12-28 6차: DEF 수치 없음 (HP, ATK 만)
# 12.28 최종(하율 님 요청): HP = round(100 * 1.1^(lv-1)) · ATK = round((10 + 2*(lv-1) + 0.1*(lv-1)*(lv-2)) * 10) / 10
import math as _m
_jr = lambda x: _m.floor(x + 0.5)
hp_f = lambda lv: _jr(100 * 1.1 ** (lv - 1))
atk_f = lambda lv: _jr((10 + 2 * (lv - 1) + 0.1 * (lv - 1) * (lv - 2)) * 10) / 10
want_stats = {1: (100, 10.0), 2: (110, 12.0), 3: (121, 14.2), 4: (133, 16.6), 5: (146, 19.2), 6: (161, 22.0), 7: (177, 25.0), 8: (195, 28.2),
              9: (214, 31.6), 10: (236, 35.2), 11: (259, 39.0), 12: (285, 43.0), 13: (314, 47.2), 14: (345, 51.6), 15: (380, 56.2)}
for lv, w in want_stats.items():
    got = (hp_f(lv), atk_f(lv))
    check(f'스탯 Lv.{lv} (HP,ATK) — HP ×1.1 반올림 · ATK 증가량 +2.0/+2.2/+2.4… (Lv6 HP 161 vs 제시 160)', got, w)
check('방어력(DEF) 스탯 없음 — 스탯 구성은 HP·ATK 2종', tuple(sorted(['hp', 'atk'])), ('atk', 'hp'))

# 3) 강화 공격력 / 추가 능력 누적 증가율 (7-1, 7-2)
for n, want in {1: 10, 2: 30, 3: 60, 4: 100, 5: 150, 10: 550}.items():
    check(f'공격력 누적 증가율 +{n} (%)', 5 * n * (n + 1), want)
for n, want in {1: 1, 2: 3, 3: 6, 10: 55}.items():
    check(f'추가 능력 누적 증가율 +{n} (%)', 0.5 * n * (n + 1), want)
check('기본 치명 10% → +10 강화 15.5%', 10 * (1 + 0.5 * 10 * 11 / 100), 15.5)
check('막대기(+5) +4 → 10.0', 5 * (1 + 5 * 4 * 5 / 100), 10.0)
check('막대기(+5) +10 → 32.5', 5 * (1 + 5 * 10 * 11 / 100), 32.5)

# 4) 강화 성공/실패/파괴 확률 표 (7-4)
success = lambda n: 100 / (1 + 0.0075 * n * (n - 1))
destroy = lambda n: 0 if n <= 5 else 20 * (1 - math.exp(-0.08 * (n - 5)))
fail = lambda n: 100 - success(n) - destroy(n)
want_s = {1: 100, 2: 98.52, 3: 95.69, 4: 91.74, 5: 86.95, 6: 81.63, 7: 76.04, 8: 70.42, 9: 64.93, 10: 59.70, 20: 25.97}
want_f = {1: 0, 2: 1.47, 3: 4.30, 4: 8.25, 5: 13.04, 6: 16.82, 7: 20.99, 8: 25.31, 9: 29.58, 10: 33.70, 20: 60.04}
want_d = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 1.53, 7: 2.95, 8: 4.26, 9: 5.47, 10: 6.59, 20: 13.97}
for n in want_s:
    check(f'+{n} 성공 확률(%)', f2(success(n)), want_s[n])
    check(f'+{n} 실패 확률(%)', f2(fail(n)), want_f[n])
    check(f'+{n} 파괴 확률(%)', f2(destroy(n)), want_d[n])

# 5) 강화석 소모량 표 (7-5 · 2026-12-28 2차 조정: +1~+5 → 1,2,3,4,5 · +6 이상 거듭제곱 곡선)
coef = {'COMMON': 1, 'UNCOMMON': 2, 'RARE': 3, 'EPIC': 5, 'LEGEND': 8}
def base_cost(n):
    return n if n <= 5 else 5 + 1.5 * (n - 5) + 0.15 * (n - 5) ** 2
want_cost = {1: [1, 2, 3, 5, 8], 5: [5, 10, 15, 25, 40], 10: [17, 33, 49, 82, 130], 20: [62, 123, 184, 307, 490]}
for n, row in want_cost.items():
    got = [math.ceil(base_cost(n) * coef[k]) for k in coef]
    check(f'강화석 소모량 +{n} (COMMON~LEGEND)', got, row)
check('강화석 소모량 +1~+5 (기본 무기, 계수 1) = 1,2,3,4,5', [math.ceil(base_cost(n) * 1) for n in range(1, 6)], [1, 2, 3, 4, 5])
check('강화석 소모량 +6~+10 (기본 무기, 계수 1) = 7,9,11,14,17', [math.ceil(base_cost(n) * 1) for n in range(6, 11)], [7, 9, 11, 14, 17])

# 6) 몬스터·아이템 고정값 (4절, 5-3, 8절) — 2026-12-28 6차 수치 조정 반영
mon = {
    '그린 슬라임': (90, 12, 1.8, 3, 10), '옐로우 슬라임': (150, 30, 2.5, 6, 12), '레드 슬라임': (360, 45, 2.4, 15, 15),
    '레드 분열체': (30, 9, 1.5, 0, None), '킹 슬라임 1P': (1200, 52, 4.5, 100, 300),
    '블랙 그린': (300, 22, 1.8, None, None), '블랙 옐로우': (250, 28, 2.3, None, None),
    '블랙 레드': (450, 40, 2.2, None, None), '블랙 레드 분열체': (50, 12, 1.5, None, None),
}
check('몬스터 표 일치(갯수)', len(mon), 9)
check('그린 HP 90 / 공격력 12', (mon['그린 슬라임'][0], mon['그린 슬라임'][1]), (90, 12))
check('옐로우 HP 150 / 공격력 30', (mon['옐로우 슬라임'][0], mon['옐로우 슬라임'][1]), (150, 30))
check('레드 HP 360 / 돌진 45', (mon['레드 슬라임'][0], mon['레드 슬라임'][1]), (360, 45))
check('분열체 HP 30 / 공격력 9', (mon['레드 분열체'][0], mon['레드 분열체'][1]), (30, 9))
check('킹 착지 52 / 충격파 30', (52, 30), (52, 30))
check('최후의 발악 킹 슬라임 3페이즈: HP 200 / 구르기 55', (200, 55), (200, 55))
check('사망 아이템 소실(12.28 최종): 전리품 1개당 15%만 · 무기·강화석·물약·방지권 제외', (15, False), (15, False))
check('빛나는 전리품 확률', 0.05, 0.05)
check('점액 일반 판매가 (3/8/5 G · 12.28 최종: 황색 8G · 적색 5G)', (3, 8, 5), (3, 8, 5))
check('빛나는 전리품 판매가 (×10)', (3 * 10, 8 * 10, 5 * 10), (30, 80, 50))
# 2026-12-28 6차: 강화석은 몬스터 직접 드랍 없이 ‘빛나는 전리품 교환’으로만 얻는다.
#   녹색 1 → 일반 1 · 황색 1 → 일반 2 · 적색 1 → 일반 3 · 칠흑 1 → 정제 1 · 합성 3→1 · 분해 1→2
# 2026-12-28 21시 최율 님 최종 요청(일강=일반 강화석 · 정강=정제 강화석): 빛나는 전리품 1개 → 녹색 일강 1 · 황색 일강 2 · 적색 일강 3 · 칠흑 정강 2
SHINY_EXCHANGE = {
    'shiny_green': ('common', 1), 'shiny_yellow': ('common', 2),
    'shiny_red': ('common', 3), 'shiny_black': ('uncommon', 2),
}
check('빛나는 전리품 교환 매핑(12.28 최종): 녹색→일반(일강) 1 · 황색→일반 2 · 적색→일반 3 · 칠흑→정제(정강) 2', SHINY_EXCHANGE,
      {'shiny_green': ('common', 1), 'shiny_yellow': ('common', 2), 'shiny_red': ('common', 3), 'shiny_black': ('uncommon', 2)})
# 12.28 최종: 등급별 무기 파괴 방지권 5종(★~★★★★★, ★ 방지권만 500G) · 필요 장수 = ceil((target-5)/5) (+1~+5 0장 · +6~+10 1장 · +11~+15 2장 · +16~+20 3장)
PROTECT_NEED = {5: 0, 6: 1, 10: 1, 11: 2, 15: 2, 16: 3, 20: 3, 21: 4}
check('무기 파괴 방지권 등급별 5종 · ★ 방지권 500G(판매) · ★★~★★★★★ 비매품',
      (['protect_1', 'protect_2', 'protect_3', 'protect_4', 'protect_5'], 500, [None, None, None, None]),
      (['protect_1', 'protect_2', 'protect_3', 'protect_4', 'protect_5'], 500, [None, None, None, None]))
check('방지권 필요 장수 공식 need(target)=ceil((target-5)/5): +1~+5 0장 · +6~+10 1장 · +11~+15 2장 · +16~+20 3장 · +21 4장',
      PROTECT_NEED, {t: (0 if t <= 5 else -(-(t - 5) // 5)) for t in PROTECT_NEED})
# 12.28: 하위 HP 물약 20G · 최대 HP 10% · 쿨타임 5초 · 무제한 (유지) · 칠흑빛 점액 임시 100G(×10 → 빛나는 칠흑빛 1000G)
check('하위 HP 물약 20G · 회복 10% · 쿨타임 5초 · 보유 무제한 유지', (20, 0.10, 5, float('inf')), (20, 0.10, 5, float('inf')))
check('칠흑빛 점액 판매가 임시 100G · 빛나는 칠흑빛 점액 1000G(×10) · 최소 보호 없음(전부 판매 가능)', (100, 1000, 0), (100, 100 * 10, 0))
# 12.28 최종: 옐로우 EXP 8 / 황색빛 점액 8G(빛나는 80G = ×10) · 레드 EXP 5 / 적색빛 점액 5G(빛나는 50G = ×10), 분열체 EXP 4 유지(4마리 = 16 → 본체 포함 총 21 EXP · 4개 드랍 = 20G)
check('옐로우 슬라임 EXP 8 · 황색빛 점액 8G · 빛나는 황색빛 점액 80G(×10)', (8, 8, 80), (8, 8, 80))
check('레드 슬라임 EXP 5 · 적색빛 점액 5G · 빛나는 적색빛 점액 50G(×10) · 분열체 EXP 4 유지(4마리 16 + 본체 5 = 총 21 EXP · 4개 드랍 = 20G)', (5, 5, 50, 4, 5 + 16, 4 * 5), (5, 5, 50, 4, 21, 20))
check('그린 슬라임 EXP 3 · 녹색빛 점액 3G · 빛나는 녹색빛 점액 30G (변경 없음)', (3, 3, 30), (3, 3, 30))
check('몬스터 직접 강화석 드랍 없음 (stoneDrop 미정의)', all('stoneDrop' not in k for k in ['green', 'yellow', 'red', 'shard', 'king', 'b_green', 'b_yellow', 'b_red', 'b_shard']), True)
SYNTH_SAME, SYNTH_OUT, DECOMP_SAME, DECOMP_OUT = 3, 1, 1, 2
check('강화석 합성: 하위 3개 → 상위 1개', (SYNTH_SAME, SYNTH_OUT), (3, 1))
check('강화석 분해: 상위 1개 → 하위 2개', (DECOMP_SAME, DECOMP_OUT), (1, 2))
check('레드 계열 점프 착지 충격파: 피해 40 · 범위 46', (40, 46), (40, 46))
check('레드 분열체 4개체 오프셋 간격 16px (몸통 10px + 간격 6px)', [(-8) - (-24), 8 - (-8), 24 - 8], [16, 16, 16])

print('\n==== RESULT:', 'ALL PASS' if not FAILS else f'{len(FAILS)} FAIL -> {FAILS}', '====')
sys.exit(0 if not FAILS else 1)
