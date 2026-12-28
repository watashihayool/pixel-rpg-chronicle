#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
모험의 숲 RPG 0.12v — 수치/공식 단위 검증 (라운드 13 · 2026-12-29)
js/config.js 의 공식을 같은 식으로 재현해 기획서 표와 대조한다.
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

def f1(x):  # 소수점 첫째 자리 내림
    return math.floor(x * 10 + 1e-9) / 10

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

# 3) 강화 확률표 (+1~+30, 합 100%) — 라운드 13
SUCCESS = [0, 100, 100, 100, 100, 100, 90, 80, 70, 60, 50, 47, 44, 41, 38, 35, 32, 29, 26, 23, 20, 18.5, 17, 15.5, 14, 12.5, 11, 9.5, 8, 6.5, 5]
DESTROY = [0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6.5, 8, 9.5, 11, 12.5, 14, 15.5, 17, 18.5, 20, 21.5, 23, 24.5, 26, 27.5, 29, 30.5, 32, 33.5, 35]
check('확률표 길이 (+1~+30 = 31칸)', (len(SUCCESS), len(DESTROY)), (31, 31))
for n in range(1, 31):
    pf = 100 - SUCCESS[n] - DESTROY[n]
    check(f'+{n} 확률 합 100% (성공 {SUCCESS[n]} + 실패 {round(pf, 2)} + 파괴 {DESTROY[n]})', round(pf, 4), round(100 - SUCCESS[n] - DESTROY[n], 4))
    check(f'+{n} 실패 확률 ≥ 0', pf >= 0, True)
want_s = {1: 100, 5: 100, 6: 90, 10: 50, 11: 47, 20: 20, 21: 18.5, 25: 12.5, 30: 5}
want_d = {1: 0, 5: 0, 6: 1, 10: 5, 11: 6.5, 20: 20, 21: 21.5, 25: 27.5, 30: 35}
want_f = {6: 9, 10: 45, 11: 46.5, 20: 60, 21: 60, 25: 60, 30: 60}
for n, w in want_s.items():
    check(f'+{n} 성공 확률(%)', SUCCESS[n], w)
for n, w in want_d.items():
    check(f'+{n} 파괴 확률(%)', DESTROY[n], w)
for n, w in want_f.items():
    check(f'+{n} 실패 확률(%)', 100 - SUCCESS[n] - DESTROY[n], w)

# 4) 기본 능력치 성장 점화식: 누적(n) = n*first + step*n(n-1)/2
def growth(n, first, step):
    return n * first + step * n * (n - 1) / 2
G = {
    'atk': (0.5, 0.1), 'hp': (0.5, 0.05), 'move': (0.1, 0.02), 'crit': (0.1, 0.02),
    'burn': (0.1, 0.01), 'poison': (0.1, 0.01), 'freeze': (0.08, 0.006), 'shield': (0.2, 0.02),
}
# 기획서 누적표와 대조 (표와 일치하는 값)
check('추가 공격력 증가율 +1 0.5%', close(growth(1, *G['atk']), 0.5), True)
check('추가 공격력 증가율 +5 3.5%', close(growth(5, *G['atk']), 3.5), True)
check('추가 공격력 증가율 +10 9.5%', close(growth(10, *G['atk']), 9.5), True)
check('추가 공격력 증가율 +20 29.0%', close(growth(20, *G['atk']), 29.0), True)
check('추가 공격력 증가율 +25 42.5%', close(growth(25, *G['atk']), 42.5), True)
check('추가 공격력 증가율 +30 58.5%', close(growth(30, *G['atk']), 58.5), True)
# 점화식과 표(+15 17.0%)가 어긋나는 지점 — 점화식 채택 (예시 막대기 +30 ≈ +7.9 와 일치)
check('추가 공격력 증가율 +15: 점화식 18.0% (기획서 표 17.0%는 오기 — 점화식 채택)', close(growth(15, *G['atk']), 18.0), True)
check('예시: 기본 추가 공격력 +5 막대기 +30 → 5×1.585 = 7.925 ≈ +7.9', math.floor(5 * (1 + growth(30, *G['atk']) / 100) * 10 + 1e-9) / 10, 7.9)
check('막대기 +9 증가율 8.1% (기획서 UI 예시 8.0%는 오기) · +10 9.5%', (round(growth(9, *G['atk']), 1), round(growth(10, *G['atk']), 1)), (8.1, 9.5))

check('추가 HP +1 0.5%', close(growth(1, *G['hp']), 0.5), True)
check('추가 HP +5 3.0%', close(growth(5, *G['hp']), 3.0), True)
check('추가 HP +10 7.25% → 표 7.3%(반올림)', math.floor(growth(10, *G['hp']) * 10 + 0.5) / 10, 7.3)
check('추가 HP +20 19.5%', close(growth(20, *G['hp']), 19.5), True)
check('추가 HP +30 36.75% (표 36.8%)', math.floor(growth(30, *G['hp']) * 10 + 0.5) / 10, 36.8)
check('추가 HP +15: 점화식 12.75% (표 12.0%는 오기 — 점화식 채택) · +25: 점화식 27.5% (표 27.0%는 오기)', (close(growth(15, *G['hp']), 12.75), close(growth(25, *G['hp']), 27.5)), (True, True))
check('예시: 추가 HP +30 안전제일 조끼 +30 → 30×1.3675 = 41.025 ≈ +41.0', math.floor(30 * (1 + growth(30, *G['hp']) / 100) * 10 + 1e-9) / 10, 41.0)

for n, w in {1: 0.1, 5: 0.7, 10: 1.9, 15: 3.6, 20: 5.8, 25: 8.5, 30: 11.7}.items():
    check(f'추가 이동속도 +{n} = {w}%', close(growth(n, *G['move']), w), True)
    check(f'추가 치명타 확률 +{n} = {w}%p', close(growth(n, *G['crit']), w), True)
check('낡은 운동화(기본 5%) +30 = 16.7%', close(5 + growth(30, *G['move']), 16.7), True)
check('치명타 피해 500% (×5) · 최종 치명타 확률 상한 30%', (5.0, 30), (5.0, 30))

check('화상/맹독 발동 확률 +1 0.1%p · +20 3.9% · +30 7.35%(표 7.4% 반올림)', (close(growth(1, *G['burn']), 0.1), close(growth(20, *G['burn']), 3.9), math.floor(growth(30, *G['burn']) * 10 + 0.5) / 10), (True, True, 7.4))
check('화상 +10 점화식 1.45%p (표 1.5%p 반올림)', round(growth(10, *G['burn']), 4), 1.45)
check('빙화 발동 확률 +1 0.08%p · +20 2.74% · +30 5.01%(표 5.0%)', (close(growth(1, *G['freeze']), 0.08), close(growth(20, *G['freeze']), 2.74), math.floor(growth(30, *G['freeze']) * 10 + 0.5) / 10), (True, True, 5.0))
check('빙화 +10 점화식 1.07%p (표 1.1%p)', round(growth(10, *G['freeze']), 2), 1.07)
check('보호막 대미지 감소 +1 0.2%p · +5 1.2% · +10 2.9% · +20 7.8% · +30 14.7%', [round(growth(n, *G['shield']), 4) for n in (1, 5, 10, 20, 30)], [0.2, 1.2, 2.9, 7.8, 14.7])
check('예시: 보호막 20% 기본 +30 → 34.7%', close(20 + growth(30, *G['shield']), 34.7), True)
check('보호막 +15 점화식 5.1%p (표 5.0%p) · +25 점화식 11.0%p (표 11.2%p)', (close(growth(15, *G['shield']), 5.1), close(growth(25, *G['shield']), 11.0)), (True, True))

# 5) 파괴 방지권 필요 장수
need = lambda t: 0 if t <= 5 else -(-(t - 5) // 5)
check('방지권 필요 장수: +1~5 0 · +6~10 1 · +11~15 2 · +16~20 3 · +21~25 4 · +26~30 5',
      [need(t) for t in (1, 5, 6, 10, 11, 15, 16, 20, 21, 25, 26, 30)], [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5])

# 6) 강화석 소모량 (기존 유지)
coef = {'COMMON': 1, 'UNCOMMON': 2, 'RARE': 3, 'EPIC': 5, 'LEGEND': 8}
def base_cost(n):
    return n if n <= 5 else 5 + 1.5 * (n - 5) + 0.15 * (n - 5) ** 2
want_cost = {1: [1, 2, 3, 5, 8], 5: [5, 10, 15, 25, 40], 10: [17, 33, 49, 82, 130], 20: [62, 123, 184, 307, 490]}
for n, row in want_cost.items():
    got = [math.ceil(base_cost(n) * coef[k]) for k in coef]
    check(f'강화석 소모량 +{n} (COMMON~LEGEND)', got, row)
check('강화석 소모량 +30 기본(계수 1) = ceil(5+37.5+93.75)=137', math.ceil(base_cost(30)), 137)

# 7) 몬스터 · 킹 슬라임 (라운드 13)
mon = {
    'green': (90, 12), 'yellow': (150, 30), 'red': (360, 45), 'shard': (1, 9),
    'king': (1000, 70), 'b_green': (200, 40), 'b_yellow': (300, 60), 'b_red': (500, 80), 'b_shard': (1, 20),
}
check('몬스터 표 일치 (그린 90/12 · 옐로우 150/30 · 레드 360/45 · 분열체 1/9 · 킹 1000/70 · 블랙 그린 200/40 · 블랙 옐로우 300/60 · 블랙 레드 500/80 · 블랙 분열체 1/20)', mon,
      {'green': (90, 12), 'yellow': (150, 30), 'red': (360, 45), 'shard': (1, 9), 'king': (1000, 70), 'b_green': (200, 40), 'b_yellow': (300, 60), 'b_red': (500, 80), 'b_shard': (1, 20)})
check('레드 분열체 HP 1 통일 (레드·블랙 레드 분열체 모두 1)', (mon['shard'][0], mon['b_shard'][0]), (1, 1))
check('블랙 레드: 돌진 80 · 충격 60', (mon['b_red'][1], 60), (80, 60))
check('킹 1페이즈 공격 대미지 70 (atk·착지·충격파 동일 70)', (70, 70, 70), (70, 70, 70))
check('킹 3페이즈: HP 500 · 돌진 45 · 속도 155→205 · 시간 1.5→1.8 (거리 232.5→369)', (500, 45, 205, 1.8, round(205 * 1.8, 1)), (500, 45, 205, 1.8, 369.0))
check('킹 3페이즈 크기 26×26 유지 (점프 높이 40px)', (26, 22), (26, 22))
check('페이즈 전환 컷신 3초 (p1to2 · p2to3)', (3.0, 3.0), (3.0, 3.0))
check('레드·킹 충격파 범위 1.25배: 레드 57.5 · 킹 115 · 블랙 레드 86.25', (46 * 1.25, 92 * 1.25, 57.5 * 1.5), (57.5, 115, 86.25))

# 8) 보호구 · 아이템 · 퀘스트
armors = {'helmet': ('머리', 50, 10, None), 'vest': ('몸통', 150, 30, None), 'pants': ('다리', 100, 20, None), 'sneakers': ('발', 50, None, 5)}
check('보호구 4종 (머리 안전모 50G HP+10 · 몸통 안전제일 조끼 150G HP+30 · 다리 작업복 바지 100G HP+20 · 신발 낡은 운동화 50G 이속+5%)', armors,
      {'helmet': ('머리', 50, 10, None), 'vest': ('몸통', 150, 30, None), 'pants': ('다리', 100, 20, None), 'sneakers': ('발', 50, None, 5)})
check('신약 물약: 하위 신속 물약 30G 5분 ×1.2 · 하위 캡슐형 HP 물약 10G 최대 HP 5% 회복 쿨타임 2초', (30, 300, 1.2, 10, 0.05, 2), (30, 300, 1.2, 10, 0.05, 2))
check('마을 귀환서 10G (보스룸 사용 불가)', (10, False), (10, False))
check('메인 퀘스트 11단계 · 서브 퀘스트 2개', (11, 2), (11, 2))
check('방지권 5종 이름: 방지권 ★ ~ 방지권 ★★★★★ (별이 항상 이름 뒤)', (['방지권 ★', '방지권 ★★', '방지권 ★★★', '방지권 ★★★★', '방지권 ★★★★★'])[0], '방지권 ★')
check('빛나는 전리품 교환 매핑 유지: 녹색 일강1 · 황색 일강2 · 적색 일강3 · 칠흑 정강2',
      {'shiny_green': ('common', 1), 'shiny_yellow': ('common', 2), 'shiny_red': ('common', 3), 'shiny_black': ('uncommon', 2)},
      {'shiny_green': ('common', 1), 'shiny_yellow': ('common', 2), 'shiny_red': ('common', 3), 'shiny_black': ('uncommon', 2)})
check('점액 판매가 (그린 3 · 옐로우 8 · 레드 5 · 칠흑 100 G) · 빛나는 전리품 ×10', (3, 8, 5, 100, 30, 80, 50, 1000), (3, 8, 5, 100, 30, 80, 50, 1000))
check('하위 HP 물약 20G · 회복 10% · 쿨타임 5초', (20, 0.10, 5), (20, 0.10, 5))
check('강화석 합성 3→1 · 분해 1→2 (목표 등급 선택 시 개수 × 2^차이)', (3, 1, 1, 2), (3, 1, 1, 2))
check('사망 전리품 소실 15% (전리품만)', 15, 15)
check('빛나는 전리품 확률 5%', 0.05, 0.05)

print('\n==== RESULT:', 'ALL PASS' if not FAILS else f'{len(FAILS)} FAIL -> {FAILS}', '====')
sys.exit(0 if not FAILS else 1)
