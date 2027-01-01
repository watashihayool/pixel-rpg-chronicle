# -*- coding: utf-8 -*-
"""라운드 17 NPC 6인 — 플레이어와 같은 3/4 SD 손그림 규격(68×64 · 기준점 34,61)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from r17lib import Spr
import player_head as PH
import player_rig as R
from npc_pal import NPC_PAL

AX, GY, FOOTY = 34, 61, 57


def blob(spr, cx, cy, rx, ry, c, hi=None, shade=None):
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            dx = (x - cx) / max(1e-6, rx); dy = (y - cy) / max(1e-6, ry)
            if dx * dx + dy * dy <= 1.0:
                col = c
                if hi and dy < -0.4 and dx < 0.35: col = hi
                if shade and dy > 0.45: col = shade
                spr.set(x, y, col)
    return spr


def outline_spr(spr, c='O'):
    add = {}
    for (x, y) in list(spr.px.keys()):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in spr.px:
                add[q] = c
    for k, v in add.items():
        spr.set(k[0], k[1], v)
    return spr


def tool_blade(length, ang, hx, hy, kind='sword'):
    """손(hx,hy)에서 ang 방향 — sword: 자루(-u)·가드·칼날(+u) / spear: 자루+창끝 / staff: 자루만."""
    s = Spr()
    ca, sa = math.cos(ang), math.sin(ang)
    pts = [hx + ca * u for u in (-6, length + 3)] + [hy + sa * u for u in (-6, length + 3)]
    x0, x1 = int(min(pts[:2]) - 7), int(max(pts[:2]) + 7)
    y0, y1 = int(min(pts[2:]) - 7), int(max(pts[2:]) + 7)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            dx, dy = x - hx, y - hy
            u = dx * ca + dy * sa
            v = -dx * sa + dy * ca
            if u < -5 or u > length + 1.5:
                continue
            if kind == 'sword':
                if u < 0:
                    if abs(v) <= 1.5: s.set(x, y, 'x' if v > 0.3 else 'k')
                elif u <= 2.2:
                    if abs(v) <= 6.2: s.set(x, y, 'R' if v < -1.5 else ('e' if abs(v) <= 4.5 else 'e'))
                else:
                    t = (u - 2.2) / max(1.0, (length - 2.2))
                    hw = 2.35 * (1.0 - max(0.0, t - 0.8) * 4.4 * t) - (0.0 if t < 0.82 else (t - 0.82) * 8)
                    hw = max(0.4, min(2.35, hw))
                    if abs(v) <= hw:
                        c = 'V' if v < -0.5 else ('N' if v > hw * 0.45 else 'T')
                        s.set(x, y, c)
            elif kind == 'spear':
                if abs(v) <= 1.4 and -5 <= u <= length - 9: s.set(x, y, 'a' if v > 0.3 else 'J')
                if length - 9 <= u <= length:
                    t = (u - (length - 9)) / 9.0
                    hw = (1 - t * 0.9) * 3.8 + 0.3
                    if abs(v) <= hw: s.set(x, y, 'V' if v < 0 else 'N')
                    if abs(v) <= hw * 0.45: s.set(x, y, 'T')
            elif kind == 'staff':
                if abs(v) <= 1.5 and -5 <= u <= length: s.set(x, y, 'a' if v > 0.3 else 'J')
    add = {}
    for (x, y) in list(s.px.keys()):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in s.px: add[q] = 'O'
    for k, v in add.items(): s.set(k[0], k[1], v)
    return s


def npc_head(bangs, dome_args, brows=True, brow_y=14, eye_near=None, eye_far=None, mouth='smile', tight_brows=False, blink=False):
    """NPC 머리 — 플레이어와 같은 라운드 19 머리 생성기(매끄러운 타원 실루엣·부드러운 앞머리)를 공유."""
    cx, cy, rx, ry = dome_args[:4]
    return PH.build_head(dome=(cx, cy, rx, ry), bangs=bangs, brows=brows, brow_y=brow_y,
                         eye_near=eye_near, eye_far=eye_far, mouth=mouth, tight_brows=tight_brows, blink=blink)


# ================================================================ 1) 마커스
MARCUS_BANGS = {4: 15, 5: 14, 6: 13, 7: 12, 8: 11, 9: 11, 10: 12, 11: 11, 12: 10, 13: 11, 14: 12, 15: 13, 16: 13,
                17: 12, 18: 11, 19: 11, 20: 12, 21: 13, 22: 13, 23: 12, 24: 11, 25: 12, 26: 12, 27: 13}


def build_marcus(blink=False):
    fr = Spr()
    # 망토 (뒤) — 어깨에서 아래로 퍼지는 남청 망토
    cape = Spr()
    for y in range(37, 59):
        t = max(0.0, min(1.0, (y - 37) / 21.0))
        hw = 8.0 + t * 6.0
        cx = 31.0 - t * 1.5
        if y >= 56:                       # 밑단 — 둥글게 마감
            hw -= (y - 55) * 1.9
        x0 = int(round(cx - hw)); x1 = int(round(cx + hw))
        for x in range(x0, x1 + 1):
            c = 'A'
            if x <= x0 + 1: c = 'a'
            elif x >= x1 - 2: c = 'p'
            elif x == int(round(cx - 1.2)) and 41 <= y <= 55: c = 'p'   # 세로 주름 한 줄
            if y >= 57: c = 'a'
            cape.set(x, y, c)
    outline_spr(cape, 'O')
    fr.paste(cape)
    # 다리(판금) · 단화
    fr.paste(R._limb_spr([(39, 51), (39, 56)], 5.2, 'T', 'V', 'u', 'o'))
    fr.paste(R._limb_spr([(30, 51), (30, 56)], 5.2, 'T', 'V', 'u', 'o'))
    fr.paste(R.boot_at((39, FOOTY))); fr.paste(R.boot_at((30, FOOTY)))
    # 몸통 판금(금장 + 벨트)
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if 38 <= y <= 39 and c == 'T': t.set(x, y, 'R')
        if 46 <= y <= 47 and c in 'Tu7': t.set(x, y, 'N')
        if 43 <= y <= 44 and c == 'T' and x % 4 == 0: t.set(x, y, 'V')
    fr.paste(t)
    # 왼팔(판금)
    fr.paste(R._limb_spr([(27, 41), (25, 45)], 4.4, 'T', 'V', 'u', 'o', hand=(25, 47), hand_r=2.5))
    # 견갑 (왼쪽 어깨 둥근 판금 + 오른쪽 어깨)
    blob(fr, 26, 40, 4.6, 4.0, 'T', hi='V', shade='u'); outline_spr(fr, 'o')
    # 머리 + 짧은 수염
    head = npc_head(MARCUS_BANGS, (15.4, 11.6, 13.4, 11.0, 9), blink=blink)
    # 짧은 턱수염 — 턱 곡선을 따라 둥글게, 가장자리는 한 톤 어둡게
    for y in range(23, 26):
        hw = 6.8 - (y - 23) * 1.25
        x0 = int(round(16.6 - hw)); x1 = int(round(16.6 + hw))
        for x in range(x0, x1 + 1):
            cur = head.get(x, y)
            if cur not in '.SLslm':
                continue
            c = 'H'
            if y >= 25 or x <= x0 + 1 or x >= x1 - 1: c = 'd'
            head.set(x, y, c)
    # 콧수염 — 입 양옆 1px
    for x in (14, 15, 20, 21):
        if head.get(x, 22) in 'SLsl': head.set(x, 22, 'r')
    fr.paste(head, 18, 13)
    # 오른팔 + 검 (칼끝을 땅에 세움)
    fr.paste(R._limb_spr([(41, 41), (45, 42)], 4.4, 'T', 'V', 'u', 'o', hand=(46, 41), hand_r=2.5))
    fr.paste(tool_blade(19, 1.57, 46, 41, kind='sword'))
    return fr


# ================================================================ 2) 브론 (대장장이)
BRON_TORSO = """
..........oSSSSo..........
.........oSSSSSSo.........
.....oSSSTTTSSSTTTSo......
....oSSSTTTTSSSTTTTSo.....
....oSTTTTTTVVVTTTTTSo....
...oTTTTTTTTVVVTTTTTTo....
...oTTTTTTTTVVVTTTTTTo....
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTTVVVTTTTTTTo...
..oTTTTTTTTVVVVVTTTTTTo...
"""

BRON_BANGS = {4: 15, 5: 14, 6: 13, 7: 12, 8: 12, 9: 11, 10: 11, 11: 10, 12: 10, 13: 11, 14: 12, 15: 12, 16: 11,
              17: 11, 18: 10, 19: 10, 20: 11, 21: 12, 22: 12, 23: 11, 24: 10, 25: 10, 26: 11, 27: 12}


def build_bron(blink=False):
    fr = Spr()
    # 다리(작업 바지)·큰 장화
    fr.paste(R._limb_spr([(40, 52), (40, 56)], 5.6, 'a', 'A', 'p', 'o'))
    fr.paste(R._limb_spr([(29, 52), (29, 56)], 5.6, 'a', 'A', 'p', 'o'))
    fr.paste(R.boot_at((40, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    fr.paste(R.boot_at((29, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    # 몸통 (올리브 셔츠 + 가죽 앞치마)
    tor = Spr.from_ascii(BRON_TORSO)
    # 음영
    for y in range(30, 48):
        row = [x for x in range(tor.bbox()[0], tor.bbox()[2] + 1) if tor.get(x, y) != '.']
        if not row: continue
        tor.set(row[-1], y, 'u' if tor.get(row[-1], y) == 'T' else tor.get(row[-1], y))
        if len(row) > 3: tor.set(row[-2], y, 'u')
    t = R.place_center(tor, AX, 36)
    fr.paste(t)
    # 왼팔(민소매 두툼)
    fr.paste(R._limb_spr([(26, 42), (24, 46)], 5.2, 'S', 'L', 's', 'o', hand=(25, 48), hand_r=2.8))
    # 머리 + 풍성한 수염
    head = npc_head(BRON_BANGS, (15.4, 11.4, 13.6, 10.8, 9), mouth='grin', blink=blink)
    beard = Spr()
    for y in range(20, 33):
        t = (y - 20) / 12.0
        hw = 10.5 - abs(t - 0.45) * 9.5
        if y >= 30: hw = max(1.5, hw - 1.5)
        for x in range(int(16.4 - hw) + 3, int(16.4 + hw) + 4):
            if not (13 <= x <= 21 and y <= 22):     # 입 주변은 비워 입이 보이게
                c = 'H' if y < 24 else ('J' if (x % 5 == 0) else 'H')
                if y >= 29: c = 'd'
                if beard.get(x, y) == '.': beard.set(x, y, c)
    outline_spr(beard, 'O')
    for x in range(13, 22):
        if head.get(x, 20) in 'SLs': head.set(x, 20, 'd')   # 콧수염
    for (x, y), c in beard.px.items():
        if head.get(x, y) != '.' or True:
            if not (6 <= x <= 26 and y <= 25 and head.get(x, y) in 'SLs'):
                head.set(x, y, c)
    for x in range(15, 22):
        if head.get(x, 12) in 'SLs': head.set(x, 12, 'r')
    head.set(17, 22, 'M'); head.set(18, 22, 'm'); head.set(19, 22, 'M')
    fr.paste(head, 18, 13)
    # 오른팔 + 어깨에 멘 망치
    fr.paste(R._limb_spr([(41, 42), (45, 42)], 5.4, 'S', 'L', 's', 'o', hand=(46, 41), hand_r=2.9))
    hx, hy = 46, 41
    ang = -1.05; ln = 21
    tx, ty = int(round(hx + math.cos(ang) * ln)), int(round(hy + math.sin(ang) * ln))
    fr.paste(R._limb_spr([(hx, hy), (tx, ty)], 3.4, 'J', 'G', 'd', 'O'))
    hh = Spr()
    ccx, ccy = tx, ty - 2
    for y in range(ccy - 7, ccy + 8):
        for x in range(ccx - 10, ccx + 11):
            dx = abs(x - ccx); dy = abs(y - ccy)
            if dx > 9 or dy > 6:
                continue
            if dx >= 8 and dy >= 5:            # 모서리 깎아 둥근 직사각형
                continue
            c = 'C'
            if y <= ccy - 4: c = 'c'            # 윗면 밝은 면
            elif y >= ccy + 4: c = 'Q'          # 아랫면 그늘
            if x >= ccx + 6: c = 'Q' if y > ccy - 4 else 'C'
            if y == ccy - 1 and x <= ccx + 5: c = 'c'   # 가운데 밴드 하이라이트
            hh.set(x, y, c)
    outline_spr(hh, 'O')
    fr.paste(hh)
    return fr


# ================================================================ 3) 알데릭 (전리품 상인)
ALDERIC_BANGS = {4: 16, 5: 15, 6: 14, 7: 13, 8: 12, 9: 12, 10: 11, 11: 11, 12: 11, 13: 12, 14: 13, 15: 14, 16: 14,
                 17: 13, 18: 12, 19: 12, 20: 11, 21: 11, 22: 11, 23: 11, 24: 12, 25: 13, 26: 13, 27: 12}


def build_alderic(blink=False):
    fr = Spr()
    fr.paste(R._limb_spr([(39, 51), (39, 56)], 5.0, 'a', 'A', 'p', 'o'))
    fr.paste(R._limb_spr([(30, 51), (30, 56)], 5.0, 'a', 'A', 'p', 'o'))
    fr.paste(R.boot_at((39, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    fr.paste(R.boot_at((30, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    # 크림 셔츠 + 주황 조끼(가운데 트임)
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if c in 'Tu7':
            # 조끼: 몸통 대부분 덮고 가운데(셔츠) 세로 띠 + V넥
            lx = x - 34
            if 39 <= y <= 47 and not (-1 <= lx <= 1) and not (y <= 41 and abs(lx) < 4 - (y - 39)):
                t.set(x, y, 'V' if c in 'T7' else 'N')
        if 46 <= y <= 47 and c == 'V': t.set(x, y, 'n')
    fr.paste(t)
    fr.paste(R._limb_spr([(27, 41), (25, 45)], 4.2, 'T', 'L', 'u', 'o', hand=(25, 47), hand_r=2.4))
    # 머리 + 둥근 안경
    head = npc_head(ALDERIC_BANGS, (15.4, 11.8, 13.4, 11.0, 9), blink=blink)
    # 안경테 — 두 눈을 감싸는 매끄러운 타원 링(거리 밴드로 한 번에 그어 점선이 없다)
    for (gx, gy, grx, gry) in ((12.3, 17.8, 4.7, 4.1), (21.1, 17.8, 4.3, 3.9)):
        for y in range(int(gy - gry) - 1, int(gy + gry) + 2):
            for x in range(int(gx - grx) - 1, int(gx + grx) + 2):
                cur = head.get(x, y)
                if cur not in 'SLsEIiw':
                    continue
                rd = math.hypot((x - gx) / grx, (y - gy) / gry)
                if 0.88 <= rd <= 1.07:
                    head.set(x, y, 'r')
    for x in range(16, 19):                       # 코다리
        if head.get(x, 17) in 'SLs': head.set(x, 17, 'r')
    for (tx2, ty2) in ((26, 17), (27, 16)):        # 오른쪽 다리
        if head.get(tx2, ty2) in 'SLsEHhdJGD': head.set(tx2, ty2, 'r')
    fr.paste(head, 18, 13)
    # 오른팔 + 장부(책)
    fr.paste(R._limb_spr([(41, 41), (44, 44)], 4.2, 'T', 'L', 'u', 'o', hand=(45, 45), hand_r=2.4))
    book = Spr()
    for y in range(-10, 2):
        for x in range(-5, 5):
            if x in (-5, 4) or y in (-10, 1):
                c = 'O'                              # 표지 테두리
            elif x <= -2:
                c = 'V' if y < -1 else 'N'           # 책등(주황)
            else:
                c = 'R'                              # 페이지
                if y >= -1: c = 'e'
            book.set(45 + x, 40 + y, c)
    for yy in (-7, -5, -3):                          # 글줄 3줄
        for xx in (0, 1, 2):
            book.set(45 + xx, 40 + yy, 'N')
    fr.paste(book)
    return fr


# ================================================================ 4) 실비아 (물약 상인)
SYLVIA_BANGS = dict(PH.FRINGE_P)


def build_sylvia(blink=False):
    fr = Spr()
    # 다리(짧은 맨다리) + 단화
    fr.paste(R._limb_spr([(39, 56), (39, 57)], 4.2, 'S', 'L', 's', 'o'))
    fr.paste(R._limb_spr([(30, 56), (30, 57)], 4.2, 'S', 'L', 's', 'o'))
    fr.paste(R.boot_at((39, FOOTY))); fr.paste(R.boot_at((30, FOOTY)))
    # 앞치마 원피스(올리브) — 허리에서 아래로 퍼지는 A라인
    dress = Spr()
    for y in range(43, 57):
        t = (y - 43) / 13.0
        hw = 8 + t * 3.2
        for x in range(int(34 - hw), int(34 + hw) + 1):
            c = 'V'
            if x < 34 - hw + 2: c = 'N'
            elif x > 34 + hw - 2: c = 'n'
            if y >= 55: c = 'N'
            dress.set(x, y, c)
    outline_spr(dress, 'o')
    fr.paste(dress)
    # 상의: 크림 블라우스 + 앞치마 상단(가슴)
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if c in 'Tu7' and 42 <= y <= 47 and abs(x - 34) <= 4:
            t.set(x, y, 'V' if c in 'T7' else 'N')
    fr.paste(t)
    # 왼팔 (퍼프 소매 크림 + 손)
    fr.paste(R._limb_spr([(27, 41), (25, 45)], 4.2, 'T', 'L', 'u', 'o', hand=(25, 47), hand_r=2.4))
    # 머리
    head = npc_head(SYLVIA_BANGS, (15.4, 12.0, 13.8, 11.6, 9), blink=blink)
    # 나뭇잎 핀 (왼쪽 위 머리)
    for (x, y, c) in [(6, 11, 'R'), (7, 11, 'R'), (8, 10, 'R'), (7, 12, 'e'), (8, 11, 'R'), (9, 10, 'e'), (6, 10, 'e')]:
        head.set(x, y, c)
    fr.paste(head, 18, 13)
    # 옆 땋은머리 — 왼쪽 어깨 앞으로 흘러내리는 땋은 머리 (별도 레이어로 외곽선)
    braid = Spr()
    for i in range(7):
        ccx = 22.0 + (0.9 if i % 2 else -0.9) - i * 0.12
        ccy = 32.0 + i * 3.05
        blob(braid, ccx, ccy, 2.75 - i * 0.10, 2.35, 'H', hi='J', shade='d')
    outline_spr(braid, 'O')
    fr.paste(braid)
    fr.set(20, 52, 'R'); fr.set(21, 52, 'e'); fr.set(22, 52, 'R'); fr.set(23, 52, 'e')
    # 오른팔 + 파란 물약병
    fr.paste(R._limb_spr([(41, 41), (44, 43)], 4.2, 'T', 'L', 'u', 'o', hand=(45, 43), hand_r=2.4))
    bot = Spr()
    cx3, cy3 = 48, 36
    blob(bot, cx3, cy3 + 4, 3.6, 3.8, '5', hi='f', shade='c')      # 유리병 몸통
    blob(bot, cx3, cy3 + 5, 2.8, 2.6, '6', hi='l', shade='Q')     # 파란 물약
    bot.rect(cx3 - 1, cy3 - 1, 3, 3, '5')                          # 목
    bot.rect(cx3 - 1, cy3 - 2, 3, 1, 'e')                          # 마개
    outline_spr(bot, 'O')
    fr.paste(bot)
    # 반짝임
    fr.set(cx3 - 2, cy3 + 2, 'f'); fr.set(cx3 + 5, cy3 - 4, 'f'); fr.set(cx3 + 6, cy3 - 5, 'f')
    return fr


# ================================================================ 5) 스누즈 (포탈지기 · 앉음/섬)
SNOOZE_HOOD = """
............OOOOOOOOOO..........
..........OOJJJJJJJJJJOO........
.........OJJhhhHHHHhhJJJO.......
........OJhhHHHHHHHHHHhhJO......
.......OJhHHHHHHHHHHHHHHhJO.....
......OJhHHHHHHHHHHHHHHHHhJO....
.....OJhHHHHHHHHHHHHHHHHHHhJO...
.....OJHdHHHHHHHHHHHHHHHHdHJO...
....OJHHddHHHHHHHHHHHHHHddHJO...
....OJHdHHdHHHHHHHHHHHHdHHdJO...
...OJHHdHHddHHHHHHHHHHddHHdHJO..
...OJHHdHHHddHHHHHHHHddHHHdHJO..
...OJHdHHHHHddHHHHHHddHHHHHdJO..
...OJHdHHHHHHddHHHHddHHHHHHdJO..
...OJHdHHHHHHHddHHddHHHHHHHdJO..
...OJHHdHHHHHHHddddHHHHHHHdHJO..
...OJHHdHHHHHHHddddHHHHHHHdHJO..
"""

SNOOZE_CAP = """
.......OOOOOOOOOOOOOOOOOOOOOO
.....OOJJJJJJJJJJJJJJJJJJJJJJOO
....OJJJhhhhhhhhhhhhhhhhjjJJJJO
...OJJhhHHHHHHHHHHHHHHHHHHhhJJJO
"""


def build_snooze(stand=False, blink=False):
    fr = Spr()
    LIFT = 6 if not stand else 0        # 앉으면 전체가 6px 내려앉는다
    # 로브 몸통 (목부터 바닥까지 퍼지는 남색 로브)
    robe = Spr()
    top_y = 36 + (LIFT if not stand else 0)
    baseY = GY if stand else GY
    wtop = 9.5 if stand else 11.5
    wbot = 13.0 if stand else 16.0
    for y in range(top_y, baseY + 1):
        t = (y - top_y) / max(1.0, (baseY - top_y))
        hw = wtop + (wbot - wtop) * t
        for x in range(int(34 - hw), int(34 + hw) + 1):
            c = 'T'
            if x < 34 - hw + 2: c = 'u'
            elif x > 34 + hw - 2: c = 'U'
            elif y >= baseY - 1: c = 'V' if abs(x - 34) <= 3 else 'N'
            elif abs(x - 34) == 0: c = 'u'
            robe.set(x, y, c)
    outline_spr(robe, 'O')
    fr.paste(robe)
    # 팔 (로브 소매) — 오른팔은 지팡이를 잡음
    hy = 44 if stand else 46
    fr.paste(R._limb_spr([(42, top_y + 5), (45, hy - 1)], 5.2, 'T', 'V', 'u', 'O', hand=(46, hy), hand_r=2.6))
    # 지팡이
    staff = tool_blade(46 if stand else 44, -1.57, 46, hy, kind='staff')
    fr.paste(staff)
    # 수정 (하늘빛 다이아몬드 결정)
    cx4, cy4 = 46, hy - (46 if stand else 44) - 4
    for y in range(cy4 - 7, cy4 + 8):
        for x in range(cx4 - 6, cx4 + 7):
            dx = abs(x - cx4); dy = y - cy4
            if dx + abs(dy) * 0.85 <= 5.2:
                c = '8' if dx <= 1 and dy < 1 else ('c' if dx < 3 else 'C')
                if dy > 2: c = '9'
                if dx == 0 and dy < -1: c = 'f'
                fr.set(x, y, c)
    cr = Spr()
    for y in range(cy4 - 7, cy4 + 8):
        for x in range(cx4 - 6, cx4 + 7):
            if fr.get(x, y) in '89Cc': cr.set(x, y, fr.get(x, y))
    # (외곽선은 로브/지팡이와 함께 아래에서 한 번 더)
    # 머리: 얼굴을 먼저 그리고 후드를 위에
    hy0 = 13 + (LIFT if not stand else 0)
    face = npc_head({x: 9 for x in range(1, 31)}, (15.4, 12.0, 12.0, 10.0, 9), brows=True, brow_y=13,
                    eye_near=PH.EYE_NEAR_BLINK, eye_far=PH.EYE_FAR_BLINK, blink=False)   # 살짝 졸린 눈(가느다란 선)
    hood = Spr.from_ascii(SNOOZE_HOOD)
    for (x, y), c in hood.px.items():
        if y > 9 and 6 <= x <= 27 and face.get(x, y) != '.':
            continue                      # 얼굴 영역은 후드로 덮지 않는다
        face.set(x, y, c)
    fr.paste(face, 18, hy0)
    # 긴 솜사탕 수염 — 턱에서 로브 가슴까지 흘러내린다 (흰 회색 3~4단)
    beard = Spr()
    top = hy0 + 22
    for i in range(15):
        y = top + i
        t = i / 14.0
        hw = 7.2 - t * 5.2 - (i % 2) * 0.4
        for x in range(int(round(34 - hw)), int(round(34 + hw)) + 1):
            c = '5'
            if x < 34 - hw + 2: c = 'l'
            elif x > 34 + hw - 2: c = '6'
            if y >= top + 13: c = '6'
            beard.set(x, y, c)
    outline_spr(beard, 'l')
    fr.paste(beard)
    fr.set(34, top + 3, '8'); fr.set(35, top + 4, '8')
    return fr


# ================================================================ 6) 경호원 (보스방 · 강철빛 제복 + 창)
GUARD_BANGS = {4: 15, 5: 14, 6: 13, 7: 12, 8: 12, 9: 11, 10: 11, 11: 11, 12: 11, 13: 11, 14: 12, 15: 13, 16: 13,
               17: 12, 18: 11, 19: 11, 20: 11, 21: 12, 22: 13, 23: 12, 24: 11, 25: 11, 26: 12, 27: 13}


def build_guard(blink=False):
    fr = Spr()
    # 다리(제복 바지) + 장화
    fr.paste(R._limb_spr([(39, 51), (39, 56)], 5.2, 'u', 'T', 'U', 'o'))
    fr.paste(R._limb_spr([(30, 51), (30, 56)], 5.2, 'u', 'T', 'U', 'o'))
    fr.paste(R.boot_at((39, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    fr.paste(R.boot_at((30, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if 38 <= y <= 39 and c == 'T': t.set(x, y, 'V')
        if 45 <= y <= 46 and c in 'Tu7': t.set(x, y, 'N')
        if 41 <= y <= 44 and c == 'T' and x % 3 == 0: t.set(x, y, '7')
    fr.paste(t)
    fr.paste(R._limb_spr([(27, 41), (25, 45)], 4.4, 'T', 'V', 'u', 'o', hand=(25, 47), hand_r=2.5))
    blob(fr, 26, 40, 4.6, 4.0, 'T', hi='V', shade='u'); outline_spr(fr, 'o')
    head = npc_head(GUARD_BANGS, (15.4, 11.8, 13.2, 10.8, 9), mouth='smile', blink=blink)
    # 강철 모자 — 머리 돔에 맞춘 매끄러운 반구 + 챙(왼쪽 위 하이라이트·오른쪽 그늘)
    cap = Spr()
    ccx, ccy, crx, cry = 15.4, 8.8, 13.3, 8.6
    for y in range(0, 12):
        for x in range(-1, 32):
            r2 = ((x - ccx) / crx) ** 2 + ((y - ccy) / cry) ** 2
            if r2 > 1.0:
                continue
            c = 'T'
            rd = math.sqrt(r2)
            if x > ccx + 5.0: c = 'u'
            if x > ccx + 10.0: c = 'N'
            if rd < 0.84 and x <= ccx - 1 and y <= 4 and rd >= 0.42: c = 'V'
            if rd < 0.42: c = 'T'
            cap.set(x, y, c)
    for x in range(2, 30):                     # 챙 윗면
        cap.set(x, 10, 'V' if x < 20 else 'N')
    for x in range(1, 31):                     # 챙 밑면
        cap.set(x, 11, 'N' if x < 22 else 'n')
    for x in range(21, 32):                    # 앞챙(오른쪽으로 삐져나옴)
        cap.set(x, 12, 'n')
    outline_spr(cap, 'O')
    for (x, y), c in cap.px.items():
        head.set(x, y, c)
    fr.paste(head, 18, 13)
    # 오른팔 + 창
    fr.paste(R._limb_spr([(41, 41), (44, 43)], 4.4, 'T', 'V', 'u', 'o', hand=(45, 43), hand_r=2.5))
    fr.paste(tool_blade(43, -1.45, 45, 43, kind='spear'))
    return fr


_SB = R.SHIFT_X, R.SHIFT_Y
def _fin(spr):
    """공통 마무리 — 셀렉티브 아웃라인(옷 경계 'o' → 옷빛 외곽선) + 프레임 시프트."""
    R.selout(spr)
    return spr.shift(*_SB)


BUILDERS = {
    'weapon': lambda stand, f: _fin(build_marcus(blink=bool(f))),
    'smith': lambda stand, f: _fin(build_bron(blink=bool(f))),
    'loot': lambda stand, f: _fin(build_alderic(blink=bool(f))),
    'potion': lambda stand, f: _fin(build_sylvia(blink=bool(f))),
    'snooze': lambda stand, f: _fin(build_snooze(stand, blink=bool(f))),
    'guard': lambda stand, f: _fin(build_guard(blink=bool(f))),
}


if __name__ == '__main__':
    from r17lib import compose_sheet
    items, labels, pals = [], [], []
    for k, b in BUILDERS.items():
        for stand in ([True] if k != 'snooze' else [True, False]):
            items.append(b(stand, 0)); labels.append(k + ('_stand' if stand else '_sit')); pals.append(k)
    # 팔레트가 캐릭터별로 달라서 하나씩 그려 합성
    from PIL import Image
    ims = [it.to_image(NPC_PAL[p], 7) for it, p in zip(items, pals)]
    cw = max(i.width for i in ims); ch = max(i.height for i in ims)
    cols = 4; rows = (len(ims) + cols - 1) // cols
    from PIL import ImageDraw, ImageFont
    from r17lib import FONT_PATH
    font = ImageFont.truetype(FONT_PATH, 16) if FONT_PATH else None
    sheet = Image.new('RGBA', (cols * (cw + 8) + 8, rows * (ch + 28) + 8), (206, 226, 198, 255))
    d = ImageDraw.Draw(sheet)
    for i, im in enumerate(ims):
        r, c = divmod(i, cols)
        x = 8 + c * (cw + 8); y = 8 + r * (ch + 28)
        d.text((x, y), labels[i], fill=(20, 30, 20, 255), font=font)
        sheet.alpha_composite(im, (x + (cw - im.width) // 2, y + 22 + (ch - im.height)))
    sheet.convert('RGB').save(os.path.join(os.path.dirname(__file__), '_npcs_v1.png'))
