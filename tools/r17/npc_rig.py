# -*- coding: utf-8 -*-
"""라운드 21 NPC 6인 — 플레이어와 같은 새 3/4 SD 스타일(작은 세로 타원 눈 · 레이어드 헤어 · 또렷한 옷차림).

라운드 21 전면 재설계:
  · 마커스  늠름한 기사 촌장 — 짧은 옆가르마 머리 + 단정한 턱수염 + 판금 갑옷·견갑·금장 벨트·남청 망토 + 세운 장검
  · 브론    든든한 대장장이 — 넓은 어깨·근육 팔 + 올리브 셔츠·가죽 앞치마(가슴 주머니) + 깔끔한 수염 + 손에 쥔 망치
  · 알데릭  온화한 상인/기록관 — 단정한 가르마 + 1px 둥근 안경 + 주황 조끼·크림 셔츠 + 가죽 장부
  · 실비아  물약 상인 — 흘러내리는 긴 갈색 머리·어깨 앞 땋은머리·나뭇잎 핀 + 크림 블라우스·올리브 앞치마 원피스 + 파란 물약
  · 경호원  보스방 수문장 — 은빛 투구(볏·코가리개) + 강철빛 제복 + 창과 방패
  · 스누즈  포탈지기 마법사 — 별 장식 삐죽 마법사 모자·로브 + 편안히 감은 눈 + 긴 흰 수염 + 빛나는 수정 지팡이
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from r17lib import Spr
import player_head as PH
import player_rig as R
from npc_pal import NPC_PAL

AX, GY, FOOTY = 34, 61, 57
FC = set('LSst')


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


def ground_shadow(fr, cx=34, y=61, hw=13):
    for k, (w, c) in enumerate(((hw, 'X'), (hw - 4, 'x'))):
        for x in range(cx - w, cx + w + 1):
            cur = fr.get(x, y + k)
            if cur in ('.',):
                fr.set(x, y + k, c)


def npc_head_blinkable(**kw):
    """PH.build_head 공용 머리 생성기 래퍼 (NPC 6인 모두 이걸 통해 같은 얼굴·눈·셰이딩을 쓴다)."""
    blink = kw.pop('blink', False)
    if blink:
        kw['blink'] = True
    return PH.build_head(**kw)


# ================================================================ 머리카락 표 (NPC 개성 · 라운드 22 돔 기준)
#   모두 플레이어와 같은 두개골 돔(PH.TOP)을 바탕으로 머리선(FRINGE)·잔머리(LOCKS)·목선(TAIL)만
#   캐릭터별로 바꾼다. 라운드 21 의 뒤통수 가발 덩어리(x=3..6)는 없다 — 뒷머리는 턱 뒤 목선으로 흘러내린다.
def _skull_top():
    return dict(PH.TOP)


# 마커스 — 짧고 단정한 옆가르마 (이마 넓게, 앞머리 짧게)
MARCUS_TOP = _skull_top()
MARCUS_TOP.update({5: 14, 6: 12, 7: 9, 8: 7, 9: 5, 10: 4})
MARCUS_FRINGE = {5: 15, 6: 14, 7: 17, 8: 19, 9: 17, 10: 13, 11: 11, 12: 10, 13: 10, 14: 10, 15: 10, 16: 10,
                 17: 11, 18: 11, 19: 11, 20: 11, 21: 11, 22: 11, 23: 12, 24: 12, 25: 13, 26: 15, 27: 17}
MARCUS_LOCKS = [[(11, 12)], [(16, 12), (17, 12)], [(24, 13), (25, 14)], [(26, 16)]]
MARCUS_TAIL = {6: (13, 14), 7: (15, 18), 8: (18, 20), 9: (19, 20)}

# 브론 — 두툼하게 부스스한 짧은 머리 (정수리 살짝 높고 앞머리 뭉툭)
BRON_TOP = _skull_top()
BRON_TOP.update({12: 2, 13: 2, 14: 1, 15: 1, 16: 1, 17: 1, 18: 2, 19: 2, 20: 2})
BRON_FRINGE = {5: 16, 6: 15, 7: 18, 8: 20, 9: 18, 10: 14, 11: 12, 12: 11, 13: 11, 14: 11, 15: 12, 16: 12,
               17: 13, 18: 12, 19: 12, 20: 11, 21: 11, 22: 11, 23: 12, 24: 13, 25: 14, 26: 16, 27: 18}
BRON_LOCKS = [[(10, 15), (11, 14)], [(15, 13), (16, 13)], [(17, 14)], [(24, 14), (25, 15)], [(26, 17)]]
BRON_TAIL = {6: (14, 15), 7: (16, 19), 8: (19, 22), 9: (20, 21)}

# 알데릭 — 가지런히 빗은 가르마 (이마 드러남)
ALDERIC_TOP = _skull_top()
ALDERIC_TOP.update({5: 14, 6: 12, 7: 9, 8: 7})
ALDERIC_FRINGE = {5: 15, 6: 14, 7: 17, 8: 19, 9: 17, 10: 13, 11: 11, 12: 10, 13: 9, 14: 9, 15: 10, 16: 10,
                  17: 10, 18: 10, 19: 10, 20: 10, 21: 10, 22: 11, 23: 12, 24: 12, 25: 13, 26: 15, 27: 17}
ALDERIC_LOCKS = [[(11, 12)], [(17, 11), (18, 11)], [(24, 13), (25, 14)], [(26, 16)]]
ALDERIC_TAIL = {6: (13, 14), 7: (15, 18), 8: (18, 20), 9: (19, 20)}

# 실비아 — 길게 흘러내리는 긴 머리 (옆·뒤로 어깨까지 — 뒤통수 머리결은 몸 뒤 bh 가 잇는다)
SYLVIA_TOP = _skull_top()
SYLVIA_FRINGE = {5: 17, 6: 19, 7: 22, 8: 24, 9: 23, 10: 18, 11: 13, 12: 11, 13: 11, 14: 11, 15: 11, 16: 12,
                 17: 12, 18: 12, 19: 12, 20: 11, 21: 11, 22: 11, 23: 12, 24: 13, 25: 15, 26: 18, 27: 21}
SYLVIA_LOCKS = [[(11, 12)], [(16, 13), (17, 14), (18, 14)], [(25, 16), (26, 19), (27, 22)]]
SYLVIA_TAIL = {6: (17, 21), 7: (19, 24), 8: (21, 25), 9: (22, 25)}

# 스누즈 — 마법사 모자 아래로 삐져나오는 옆머리 (머리카락 거의 없음)
SNOOZE_TOP = _skull_top()
SNOOZE_FRINGE = {5: 15, 6: 14, 7: 17, 8: 19, 9: 17, 10: 13, 11: 12, 12: 11, 13: 11, 14: 11, 15: 12, 16: 12,
                 17: 12, 18: 12, 19: 12, 20: 11, 21: 11, 22: 11, 23: 12, 24: 13, 25: 14, 26: 16, 27: 18}
SNOOZE_LOCKS = [[(10, 15), (11, 14)], [(24, 14), (25, 16)]]
SNOOZE_TAIL = {6: (13, 15), 7: (15, 18), 8: (18, 21), 9: (19, 21)}

# 경호원 — 투구 아래로 보이는 짧은 머리
GUARD_TOP = _skull_top()
GUARD_FRINGE = {5: 15, 6: 14, 7: 17, 8: 19, 9: 17, 10: 13, 11: 11, 12: 11, 13: 11, 14: 11, 15: 11, 16: 11,
                17: 11, 18: 11, 19: 11, 20: 11, 21: 11, 22: 11, 23: 12, 24: 13, 25: 14, 26: 16, 27: 18}
GUARD_LOCKS = [[(11, 12)], [(24, 14), (25, 15)]]
GUARD_TAIL = {6: (13, 14), 7: (15, 18), 8: (18, 20), 9: (19, 20)}


# ================================================================ 수염
def add_beard(head, mode='neat'):
    """머리에 수염을 그린다 (head 는 머리 로컬 Spr). 얼굴 아래턱 가장자리는 유지."""
    for y in range(19, 26):
        for x in range(6, 28):
            cur = head.get(x, y)
            if cur not in 'LSsmM':
                continue
            inside = ((x - PH.CX) / 8.2) ** 2 + ((y - PH.CY) / 8.0) ** 2 <= 1.0
            if not inside:
                continue
            put = False
            if mode == 'neat':          # 마커스 — 턱선을 따라 짧게
                if y >= 23:
                    put = True
                elif y in (21, 22) and (x <= 11 or x >= 23):
                    put = True
                if 16 <= x <= 21 and y <= 22:
                    put = False
            elif mode == 'full':        # 브론 — 빽빽한 턱수염 (입 주변만 비움)
                if y >= 21:
                    put = True
                elif y == 20 and (x <= 13 or x >= 21):
                    put = True
                if 16 <= x <= 21 and y <= 22:
                    put = False
            if not put:
                continue
            edge = any(head.get(x + dx, y + dy) in '.O' for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if y >= 25 or edge or x <= 8 or x >= 25:
                c = 'd'
            elif y == 23 and 14 <= x <= 21:
                c = 'h'
            else:
                c = 'H'
            head.set(x, y, c)
    return head


# ================================================================ 1) 마커스 (촌장 · 판금 기사 · 세워 든 검)
def build_marcus(blink=False):
    fr = Spr()
    # ---- 망토 (뒤): 왼쪽으로 바람에 흩날리는 남청 망토 ----
    cape = Spr()
    for y in range(37, 61):
        t = max(0.0, min(1.0, (y - 37) / 23.0))
        hw = 7.5 + t * 8.5
        cx = 31.5 - t * 1.8 + math.sin(t * 3.0) * 0.9
        if y >= 57:
            hw -= (y - 56) * 2.4
        x0 = int(round(cx - hw)); x1 = int(round(cx + hw))
        for x in range(x0, x1 + 1):
            c = 'A'
            if x <= x0 + 1: c = 'a'
            elif x >= x1 - 2: c = 'p'
            elif abs(x - int(round(cx - 5.0))) <= 0 and 42 <= y <= 56: c = 'p'
            elif abs(x - int(round(cx + 0.5))) <= 0 and 44 <= y <= 57: c = 'p'
            if y >= 58: c = 'a'
            cape.set(x, y, c)
    outline_spr(cape, 'O')
    fr.paste(cape)
    # ---- 다리(판금 정강이) · 장화 ----
    fr.paste(R._limb_spr([(38, 50), (38, 56)], 4.8, 'T', 'V', 'u', 'o'))
    fr.paste(R._limb_spr([(30, 50), (30, 56)], 4.8, 'T', 'V', 'u', 'o'))
    fr.paste(R.boot_at((38, FOOTY))); fr.paste(R.boot_at((30, FOOTY)))
    # ---- 몸통 판금 — 은빛 흉갑 + 금장 흉선 + 허리띠 ----
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if c in 'Tu7U':
            t.set(x, y, {'T': 'V', 'u': 'T', '7': 'V', 'U': 'u'}.get(c, c))
    for (x, y), c in list(t.px.items()):
        if c not in 'VTUu':
            continue
        if 39 <= y <= 40 and c in 'VT': t.set(x, y, 'R' if c == 'V' else 'e')   # 가슴 금장 띠
        if 45 <= y <= 46 and c in 'VTUu': t.set(x, y, 'N' if c != 'V' else 'n')  # 허리 가죽띠
        if 41 <= y <= 44 and abs(x - 36) == 0: t.set(x, y, 'n')                   # 흉갑 세로 능선
        if 41 <= y <= 44 and abs(x - 36) == 4 and c == 'V': t.set(x, y, 'T')
        if y == 47 and c in 'VU': t.set(x, y, 'u')
    fr.paste(R.neck_straight(35, 33, 42, 36))      # 목 기둥(라운드 22) — 넥라인보다 먼저
    fr.paste(t)
    # ---- 왼팔(판금 소매) + 왼쪽 어깨 견갑 ----
    fr.paste(R._limb_spr([(28, 41), (26, 45)], 3.8, 'T', 'V', 'u', 'o', hand=(26, 48), hand_r=2.4))
    p1 = Spr(); blob(p1, 26.5, 40.5, 4.6, 3.8, 'T', hi='V', shade='U')
    for (x, y) in list(p1.px.keys()):
        if y == 41 or (y == 42 and x < 28):
            p1.set(x, y, 'R' if x < 27 else 'e')                   # 견갑 금테
    outline_spr(p1, 'o'); fr.paste(p1)
    # ---- 머리 + 단정한 턱수염 ----
    head = npc_head_blinkable(top=MARCUS_TOP, fringe=MARCUS_FRINGE, locks=MARCUS_LOCKS, tailmap=MARCUS_TAIL,
                              blink=blink, brow_y=13)
    add_beard(head, 'neat')
    # 콧수염 — 입 위 짧은 한 줄
    for x in (16, 17, 20, 21):
        if head.get(x, 20) in FC:
            head.set(x, 20, 'd')
    fr.paste(head, 18, 11)                         # 라운드 22: 목이 드러나도록 2px 위
    # ---- 오른팔(판금) + 세워 든 장검 ----
    fr.paste(R._limb_spr([(41, 41), (45, 43)], 3.8, 'T', 'V', 'u', 'o', hand=(47, 44), hand_r=2.4))
    sword = Spr()
    # 자루·폼멜 (손 아래)
    for y in range(41, 49):
        for x in range(46, 49):
            sword.set(x, y, 'k' if x <= 47 else 'x')
    for (dx, dy, c) in [(-1, 0, 'R'), (0, -1, 'R'), (1, -1, 'e'), (0, 0, 'R'), (-1, 1, 'e'), (0, 1, 'R'), (1, 1, 'e'), (2, 0, 'R'), (1, 0, 'R')]:
        sword.set(47 + dx, 50 + dy, c)
    # 가드 (가로 금빛 막대 — 가운데 보석)
    for x in range(42, 53):
        sword.set(x, 39, 'R' if x < 48 else 'e')
        sword.set(x, 40, 'e' if x < 48 else 'R')
    sword.set(47, 39, 'V'); sword.set(47, 40, 'R')
    # 칼날 (세로로 뻗은 양날 검: 왼쪽 하이라이트 V · 가운데 흰 T · 오른쪽 그늘 N + 혈조)
    for y in range(13, 39):
        hw = 2 if y <= 33 else max(0, 2 - int((y - 33) * 1.1))
        if y <= 15:
            hw = 1 if y <= 14 else 2
        for x in range(47 - hw, 47 + hw + 1):
            if hw == 0:
                c = 'T'
            elif x < 47:
                c = 'V'
            elif x == 47:
                c = 'T' if y % 5 else 'u'
            else:
                c = 'N'
            sword.set(x, y, c)
    outline_spr(sword, 'O')
    fr.paste(sword)
    blob(fr, 47, 44, 2.5, 2.4, 'T', hi='V', shade='u')     # 갑옷 손(그립)
    ground_shadow(fr, 34, 61, 13)
    return fr


# ================================================================ 2) 브론 (대장장이 · 망치)
def build_bron(blink=False):
    fr = Spr()
    # ---- 다리(작업 바지) · 큰 장화 ----
    fr.paste(R._limb_spr([(39, 51), (39, 56)], 5.2, 'a', 'A', 'p', 'o'))
    fr.paste(R._limb_spr([(29, 51), (29, 56)], 5.2, 'a', 'A', 'p', 'o'))
    fr.paste(R.boot_at((39, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    fr.paste(R.boot_at((29, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    # ---- 몸통 (올리브 셔츠 + 가죽 앞치마) ----
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    bb = t.bbox()
    for y in range(bb[1], bb[3] + 1):
        row = [x for x in range(bb[0], bb[2] + 1) if t.get(x, y) != '.']
        if not row:
            continue
        for x in row:
            c = t.get(x, y)
            if c not in 'T7uU':
                continue
            lx = x - (bb[0] + bb[2]) / 2.0
            # 가죽 앞치마 — 가슴 받침(멜빵 2줄) + 배 앞 판
            if abs(lx) <= 2.0 and y >= bb[1] + 2:
                t.set(x, y, 'V' if c in 'T7' else ('N' if c in 'u' else 'n'))
            elif abs(lx) in (3.0, 4.0) and y <= bb[1] + 4:
                t.set(x, y, 'N')
            if y == bb[1] + 9 and abs(lx) <= 2.0 and c in 'Tu7':
                t.set(x, y, 'n')                     # 앞치마 주머니 선
            if y >= bb[3] - 1 and c in 'T7u':
                t.set(x, y, 'n' if abs(lx) <= 2.0 else 'u')
    fr.paste(R.neck_straight(35, 33, 42, 36))      # 목 기둥(라운드 22) — 넥라인보다 먼저
    fr.paste(t)
    # ---- 왼팔 (두툼한 민소매 근육 팔) ----
    armL = R._limb_spr([(28, 41), (24, 45)], 4.8, 'S', 'L', 's', 'o', hand=(25, 48), hand_r=2.8)
    fr.paste(armL)
    # ---- 오른쪽에 세워 쥔 대장장이 망치 (머리 뒤에 걸쳐 든다) ----
    hx, hy = 46, 45
    # 자루 (세로)
    for y in range(36, 55):
        for x in range(45, 48):
            fr.set(x, y, 'J' if x == 45 else ('G' if x == 46 else 'd'))
    for x in range(45, 48):
        fr.set(x, 55, 'O'); fr.set(x, 36, 'O')
    # 망치 머리 (강철 블록 + 결 띠)
    hh = Spr()
    ccx, ccy = 46, 33
    for y in range(ccy - 4, ccy + 5):
        for x in range(ccx - 7, ccx + 8):
            dx = abs(x - ccx); dy = abs(y - ccy)
            if dx > 7 or dy > 4 or (dx >= 7 and dy >= 3):
                continue
            c = 'C'
            if y <= ccy - 3: c = 'c'
            if y >= ccy + 3: c = 'Q'
            if x >= ccx + 5: c = 'Q' if y > ccy - 3 else 'C'
            if abs(x - ccx) <= 1:
                c = 'Q' if x <= ccx else 'Q'
            if x == ccx - 6 and y == ccy - 2: c = 'c'
            hh.set(x, y, c)
    for y in range(ccy - 3, ccy + 4):
        hh.set(ccx - 1, y, 'Q'); hh.set(ccx, y, 'C'); hh.set(ccx + 1, y, 'Q')
    outline_spr(hh, 'O')
    fr.paste(hh)
    # 오른팔 → 자루를 쥔 손
    fr.paste(R._limb_spr([(41, 42), (44, 43)], 4.4, 'S', 'L', 's', 'o'))
    blob(fr, hx, hy, 3.0, 2.9, 'S', hi='L', shade='s')
    # ---- 머리 + 빽빽한 턱수염 (망치 머리 앞에) ----
    head = npc_head_blinkable(top=BRON_TOP, fringe=BRON_FRINGE, locks=BRON_LOCKS, tailmap=BRON_TAIL,
                              blink=blink, mouth='grin', brow_y=12, tight_brows=True)
    add_beard(head, 'full')
    for x in (14, 15, 16, 20, 21, 22):
        if head.get(x, 20) in FC:
            head.set(x, 20, 'd')                     # 두툼한 콧수염
    fr.paste(head, 18, 11)                         # 라운드 22: 목이 드러나도록 2px 위
    ground_shadow(fr, 34, 61, 13)
    return fr


# ================================================================ 3) 알데릭 (전리품 상인 · 얇은 1px 안경 · 장부)
def build_alderic(blink=False):
    fr = Spr()
    fr.paste(R._limb_spr([(39, 51), (39, 56)], 4.4, 'a', 'A', 'p', 'o'))
    fr.paste(R._limb_spr([(30, 51), (30, 56)], 4.4, 'a', 'A', 'p', 'o'))
    fr.paste(R.boot_at((39, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    fr.paste(R.boot_at((30, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    # 크림 셔츠 + 주황 조끼(가운데 트임 · 단추) + 넥타이
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    bb = t.bbox()
    for (x, y), c in list(t.px.items()):
        if c not in 'Tu7U':
            continue
        lx = x - 34
        if 38 <= y <= 47 and not (-1 <= lx <= 1) and not (y <= 41 and abs(lx) < 4 - (y - 38)):
            t.set(x, y, 'V' if c in 'T7' else 'N')
        if y in (45, 46) and c == 'V':
            t.set(x, y, 'n')                                   # 조끼 밑단
        if y == 39 and c in 'V' and abs(lx) in (2, 4):
            t.set(x, y, 'R')                                   # 단추
        if y == 40 and abs(lx) <= 1 and c in 'Tu7':
            t.set(x, y, 'N' if lx == 0 else 'V')               # 짧은 넥타이
        if 41 <= y <= 43 and lx == 0 and c in 'Tu7':
            t.set(x, y, 'N')
    fr.paste(R.neck_straight(35, 33, 42, 36))      # 목 기둥(라운드 22) — 넥라인보다 먼저
    fr.paste(t)
    fr.paste(R._limb_spr([(28, 41), (26, 45)], 3.5, 'T', 'L', 'u', 'o', hand=(26, 48), hand_r=2.2))
    # ---- 머리 + 얇은 1px 둥근 안경 (렌즈는 비워 눈이 그대로 보인다) ----
    head = npc_head_blinkable(top=ALDERIC_TOP, fringe=ALDERIC_FRINGE, locks=ALDERIC_LOCKS, tailmap=ALDERIC_TAIL,
                              blink=blink, eye_n=(12, 16), eye_f=(21, 16), brow_y=13)
    def _ring(gx, gy, grx, gry, c='r'):
        ins = lambda x, y: ((x - gx) / grx) ** 2 + ((y - gy) / gry) ** 2 <= 1.0
        for y in range(int(gy - gry) - 1, int(gy + gry) + 2):
            for x in range(int(gx - grx) - 1, int(gx + grx) + 2):
                if not ins(x, y):
                    continue
                if all(ins(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    continue                    # 안쪽 → 테두리 픽셀만
                cur = head.get(x, y)
                if cur in '.Oo':
                    continue
                if cur in 'EIiWwMm':
                    continue                    # 눈·입은 가리지 않는다
                head.set(x, y, c)
    _ring(13.0, 17.4, 3.5, 3.6)                 # 왼쪽 렌즈 (근쪽 눈)
    _ring(22.0, 17.4, 3.2, 3.4)                 # 오른쪽 렌즈 (먼 쪽 눈)
    for x in (16, 17, 18):                      # 코다리 (1px)
        if head.get(x, 17) in 'LSs': head.set(x, 17, 'r')
    for (tx2, ty2) in ((25, 17), (26, 16), (27, 16)):   # 오른쪽 다리 — 옆머리로
        if head.get(tx2, ty2) in 'LSs': head.set(tx2, ty2, 'r')
    fr.paste(head, 18, 11)                         # 라운드 22: 목이 드러나도록 2px 위
    # ---- 오른팔: 가죽 장부를 몸 옆에 받쳐 든다 ----
    fr.paste(R._limb_spr([(41, 42), (44, 45)], 3.5, 'T', 'L', 'u', 'o', hand=(45, 46), hand_r=2.3))
    book = Spr()
    bx0, by0, bw, bh = 45, 39, 9, 11
    for y in range(by0, by0 + bh):
        for x in range(bx0, bx0 + bw):
            if x in (bx0, bx0 + bw - 1) or y in (by0, by0 + bh - 1):
                c = 'O'
            elif x <= bx0 + 1:
                c = 'V' if y < by0 + bh - 2 else 'N'
            elif y == by0 + bh - 1:
                c = 'e'
            else:
                c = 'R'
                if y >= by0 + bh - 2: c = 'e'
            book.set(x, y, c)
    for yy in (by0 + 3, by0 + 5, by0 + 7):
        for xx in (bx0 + 3, bx0 + 4, bx0 + 5):
            book.set(xx, yy, 'N')
    fr.paste(book)
    blob(fr, 45, 46, 2.3, 2.1, 'S', hi='L', shade='s')
    ground_shadow(fr, 34, 61, 12)
    return fr


# ================================================================ 4) 실비아 (물약 상인 · 긴 머리·땋은머리 · 앞치마 원피스)
def build_sylvia(blink=False):
    fr = Spr()
    # ---- 뒤로 흘러내리는 긴 갈색 머리 (몸 뒤) ----
    bh = Spr()
    for y in range(34, 53):
        t = max(0.0, min(1.0, (y - 34) / 18.0))
        x0 = int(round(21.0 - t * 1.5 + math.sin(y * 0.9) * 0.7))
        x1 = int(round(30.0 - t * 2.0 + math.sin(y * 0.7 + 1.0) * 0.8))
        if y >= 49:
            x0 += int((y - 48)); x1 -= int((y - 48) * 0.6)
        for x in range(x0, max(x0, x1) + 1):
            c = 'H'
            if x <= x0 + 1: c = 'h'
            elif x >= x1 - 1: c = 'd'
            if y >= 50: c = 'd'
            bh.set(x, y, c)
    outline_spr(bh, 'O')
    fr.paste(bh)
    # ---- 다리(맨다리) + 단화 ----
    fr.paste(R._limb_spr([(39, 56), (39, 57)], 3.8, 'S', 'L', 's', 'o'))
    fr.paste(R._limb_spr([(30, 56), (30, 57)], 3.8, 'S', 'L', 's', 'o'))
    fr.paste(R.boot_at((39, FOOTY))); fr.paste(R.boot_at((30, FOOTY)))
    # ---- 원피스 스커트(올리브 A라인 · 앞치마 단) ----
    dress = Spr()
    for y in range(43, 58):
        t = (y - 43) / 14.0
        hw = 7.4 + t * 4.8
        if y >= 56:
            hw -= (y - 55) * 1.7
        for x in range(int(round(34 - hw)), int(round(34 + hw)) + 1):
            c = 'V'
            if x <= 34 - hw + 1: c = 'N'
            elif x >= 34 + hw - 1: c = 'n'
            elif x in (30, 38) and y >= 47: c = 'N'        # 세로 주름 두 줄
            elif x in (26, 27, 28, 39, 40, 41) and y >= 44: c = 'n'   # 양옆 주름
            if y >= 57: c = 'n'
            dress.set(x, y, c)
    outline_spr(dress, 'o')
    fr.paste(dress)
    # 상의: 크림 블라우스 + 앞치마 상단(가슴) + 허리 리본
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if c in 'Tu7U' and 42 <= y <= 47 and abs(x - 34) <= 4:
            t.set(x, y, 'V' if c in 'T7' else 'N')
        if 43 <= y <= 44 and c in 'T7' and abs(x - 34) == 4:
            t.set(x, y, 'V')
        if y == 42 and c in 'T7' and abs(x - 34) <= 4:
            t.set(x, y, 'T')
    fr.paste(R.neck_straight(35, 33, 42, 36))      # 목 기둥(라운드 22) — 넥라인보다 먼저
    fr.paste(t)
    # 허리 리본 (왼쪽 어깨 옆 매듭)
    for (x, y, c) in [(31, 47, 'N'), (32, 47, 'V'), (33, 48, 'N'), (32, 48, 'n')]:
        fr.set(x, y, c)
    # 왼팔 (크림 퍼프 소매 + 손)
    fr.paste(R._limb_spr([(28, 41), (26, 45)], 3.6, 'T', 'L', 'u', 'o', hand=(26, 48), hand_r=2.2))
    # ---- 머리 (긴 머리 실루엣) ----
    head = npc_head_blinkable(top=SYLVIA_TOP, fringe=SYLVIA_FRINGE, locks=SYLVIA_LOCKS, tailmap=SYLVIA_TAIL,
                              blink=blink, brow_y=13)
    # 나뭇잎 핀 (왼쪽 위 머리)
    for (x, y, c) in [(8, 10, 'R'), (9, 10, 'R'), (10, 9, 'R'), (9, 11, 'e'), (10, 10, 'R'), (11, 9, 'e'), (8, 9, 'e')]:
        head.set(x, y, c)
    fr.paste(head, 18, 11)                         # 라운드 22: 목이 드러나도록 2px 위
    # 옆으로 흘러내린 땋은머리 — 가는 꼰 땋기 10마디, 어깨 앞을 지나 허리까지
    braid = Spr()
    for i in range(9):
        ccx = 22.6 + (0.8 if i % 2 else -0.8) - i * 0.15
        ccy = 35.5 + i * 2.3
        rx = 2.0 - i * 0.08
        ry = 1.5 - i * 0.05
        blob(braid, ccx, ccy, rx, ry, 'H', hi='J', shade='d')
    outline_spr(braid, 'O')
    fr.paste(braid)
    ex = int(round(22.6 - 8 * 0.15))
    for dx, c in ((-1, 'R'), (0, 'e'), (1, 'R')):
        fr.set(ex + dx, 56, c)
    fr.set(ex, 57, 'e')
    # ---- 오른팔 + 영롱한 파란 물약병 ----
    fr.paste(R._limb_spr([(41, 42), (44, 44)], 3.6, 'T', 'L', 'u', 'o', hand=(45, 44), hand_r=2.3))
    bot = Spr()
    cx3, cy3 = 48, 36
    blob(bot, cx3, cy3 + 4, 3.3, 3.5, '5', hi='f', shade='c')      # 유리병 몸통
    blob(bot, cx3, cy3 + 5, 2.5, 2.3, '6', hi='l', shade='Q')      # 파란 물약
    bot.rect(cx3 - 1, cy3 - 1, 3, 3, '5')                          # 목
    bot.rect(cx3 - 1, cy3 - 2, 3, 1, 'e')                          # 마개
    outline_spr(bot, 'O')
    fr.paste(bot)
    fr.set(cx3 - 2, cy3 + 2, 'f'); fr.set(cx3 + 5, cy3 - 4, 'f'); fr.set(cx3 + 6, cy3 - 5, 'f')
    ground_shadow(fr, 34, 61, 12)
    return fr


# ================================================================ 5) 스누즈 (포탈지기 · 별 마법사 모자·로브·감은 눈·긴 수염·수정 지팡이)
def _snooze_hat(head):
    """머리 로컬 좌표(y0=정수리)에 앉는 아늑한 마법사 모자 — 넓은 챙 + 오른쪽으로 꺾인 뾰족 끝 + 별·달."""
    hat = Spr()
    # 챙 (넓고 살짝 물결)
    for x in range(0, 32):
        wob = int(round(math.sin(x * 0.45) * 0.8))
        y = 8 + wob
        hat.set(x, y, 'V')
        hat.set(x, y + 1, 'N')
        if x >= 26:
            hat.set(x, y + 2, 'n')
    # 원뿔 — 밑동 넓게 시작해 위로 좁아지며 오른쪽으로 꺾인다
    for y in range(-6, 9):
        t = (8 - y) / 14.0             # 0 밑동 → 1 꼭대기
        hw = 9.5 * (1 - t) ** 0.9 + 0.9
        cx = 15.2 + (t ** 2.2) * 7.0 + math.sin(t * 2.2) * 0.8
        x0 = int(round(cx - hw)); x1 = int(round(cx + hw))
        for x in range(x0, x1 + 1):
            c = 'T'
            if x <= x0 + 1: c = 'V' if y > 0 else 'T'
            elif x >= x1 - 1: c = 'N'
            if y <= -3: c = 'N' if x > cx else 'T'
            hat.set(x, y, c)
    # 띠 (밝은 하늘빛 밴드) + 흰 별·초승달
    for x in range(7, 25):
        if hat.get(x, 6) != '.':
            hat.set(x, 6, '8' if x < 20 else '9')
            if hat.get(x, 7) != '.':
                hat.set(x, 7, '9' if x < 20 else 'N')
    for (x, y, c) in [(15, -1, 'f'), (14, 0, 'f'), (15, 0, 'f'), (16, 0, 'f'), (15, 1, '8'),
                      (20, 3, 'f'), (19, 4, 'f'), (20, 4, 'f'), (21, 4, 'f'), (20, 5, '8'),
                      (11, 3, '8'), (11, 4, '9')]:
        if hat.get(x, y) != '.':
            hat.set(x, y, c)
    outline_spr(hat, 'O')
    for (x, y), c in hat.px.items():
        head.set(x, y, c)
    return head


def build_snooze(stand=False, blink=False):
    fr = Spr()
    LIFT = 0 if stand else 6
    top_y = 36 + LIFT
    baseY = GY
    # ---- 뒤집어쓴 로브 실루엣 (어깨 둥글게 → 바닥까지 퍼짐) ----
    robe = Spr()
    wtop = 9.0 if stand else 10.6
    wbot = 12.6 if stand else 15.2
    for y in range(top_y, baseY + 1):
        t = (y - top_y) / max(1.0, (baseY - top_y))
        shoulder = 1.0 - (1.0 - min(1.0, (y - top_y) / 5.0)) ** 2
        hw = wtop * (0.70 + 0.30 * shoulder) + (wbot - wtop) * t
        for x in range(int(round(34 - hw)), int(round(34 + hw)) + 1):
            c = 'T'
            if x <= 34 - hw + 1: c = 'u'
            elif x >= 34 + hw - 2: c = 'U'
            elif y >= baseY - 2: c = 'V' if abs(x - 34) <= 3 else 'N'
            elif abs(x - 34) == 0 and y > top_y + 5: c = 'u'
            elif (x + y) % 9 == 0 and y > top_y + 7: c = 'N'
            robe.set(x, y, c)
    # 로브 앞 여밈 선 (V자)
    for i in range(0, 9):
        if top_y + i <= baseY:
            robe.set(33 - i // 3, top_y + 2 + i, 'N')
            robe.set(36 + i // 3, top_y + 2 + i, 'N')
    outline_spr(robe, 'O')
    fr.paste(robe)
    # 소매 (로브와 같은 천) — 오른팔은 지팡이를 잡는다
    hy = 44 if stand else 46
    fr.paste(R._limb_spr([(41, top_y + 5), (44, hy - 1)], 4.2, 'T', 'V', 'u', 'O', hand=(46, hy), hand_r=2.4))
    # 지팡이 (나무 자루 + 빛나는 수정)
    staff = Spr()
    for y in range(hy - 44, baseY - 1):
        staff.set(46, y, 'J'); staff.set(47, y, 'a')
    outline_spr(staff, 'O')
    fr.paste(staff)
    cx4, cy4 = 46, hy - 48
    for y in range(cy4 - 7, cy4 + 8):
        for x in range(cx4 - 6, cx4 + 7):
            dx = abs(x - cx4); dy = y - cy4
            if dx + abs(dy) * 0.85 <= 5.2:
                c = '8' if dx <= 1 and dy < 1 else ('c' if dx < 3 else 'C')
                if dy > 2: c = '9'
                if dx == 0 and dy < -1: c = 'f'
                fr.set(x, y, c)
    # ---- 머리: 편안히 감은 눈 + 긴 흰 수염, 그 위에 별 모자 ----
    hy0 = 11 + LIFT
    face = npc_head_blinkable(top=SNOOZE_TOP, fringe=SNOOZE_FRINGE, locks=SNOOZE_LOCKS, tailmap=SNOOZE_TAIL,
                              brows=True, brow_y=12, eye_near=PH.EYE_NEAR_BLINK, eye_far=PH.EYE_FAR_BLINK,
                              mouth='smile', blink=False)
    _snooze_hat(face)
    fr.paste(face, 18, hy0)
    # 긴 솜사탕 수염 — 턱에서 로브 가슴까지 흘러내린다
    beard = Spr()
    top = hy0 + 23
    for i in range(15):
        y = top + i
        t = i / 14.0
        hw = 6.6 - t * 5.0 - (i % 2) * 0.35
        if i == 0:
            hw -= 1.6                      # 턱 밑에서 시작해 입은 덮지 않는다
        for x in range(int(round(34 - hw)), int(round(34 + hw)) + 1):
            c = '5'
            if x < 34 - hw + 2: c = 'l'
            elif x > 34 + hw - 2: c = '6'
            if y >= top + 13: c = '6'
            beard.set(x, y, c)
    outline_spr(beard, 'l')
    fr.paste(beard)
    ground_shadow(fr, 34, 61 if stand else 62, 12 if stand else 15)
    return fr


# ================================================================ 6) 경호원 (보스방 수문장 · 은빛 투구 + 창·방패)
GUARD_BANGS = GUARD_FRINGE


def build_guard(blink=False):
    fr = Spr()
    # ---- 다리(제복 바지) + 장화 ----
    fr.paste(R._limb_spr([(39, 51), (39, 56)], 4.8, 'u', 'T', 'U', 'o'))
    fr.paste(R._limb_spr([(30, 51), (30, 56)], 4.8, 'u', 'T', 'U', 'o'))
    fr.paste(R.boot_at((39, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    fr.paste(R.boot_at((30, FOOTY)).recolor({'K': 'x', 'k': 'K', 'x': 'D', 'X': 'X'}))
    # ---- 제복 상의 — 가슴 단추 줄 · 금장 어깨끈 · 벨트 ----
    t = R.place_center(R.shade_torso(Spr.from_ascii(R.TORSO)), AX, 36)
    for (x, y), c in list(t.px.items()):
        if c in 'T7uU':
            t.set(x, y, {'T': 'T', '7': 'V', 'u': 'u', 'U': 'U'}.get(c, c))
    for (x, y), c in list(t.px.items()):
        if c not in 'TVUu':
            continue
        if 40 <= y <= 41 and c == 'V': t.set(x, y, 'R')          # 금장 어깨끈
        if 45 <= y <= 46 and c in 'TVUu': t.set(x, y, 'N' if c != 'T' else 'n')
        if 42 <= y <= 44 and abs(x - 36) == 0: t.set(x, y, 'R')   # 단추
        if 42 <= y <= 44 and abs(x - 36) == 6 and c == 'V': t.set(x, y, 'T')
    fr.paste(R.neck_straight(35, 33, 42, 36))      # 목 기둥(라운드 22) — 넥라인보다 먼저
    fr.paste(t)
    # 왼팔 + 방패 (왼쪽 팔 앞의 원형 방패)
    fr.paste(R._limb_spr([(28, 41), (26, 45)], 3.8, 'T', 'V', 'u', 'o', hand=(27, 47), hand_r=2.3))
    sh = Spr()
    blob(sh, 25.5, 46.0, 6.2, 7.4, 'T', hi='V', shade='u')
    for (x, y), c in list(sh.px.items()):
        rd = math.hypot((x - 25.5) / 6.2, (y - 46.0) / 7.4)
        if rd >= 0.80:
            sh.set(x, y, 'N')
        elif rd < 0.22:
            sh.set(x, y, 'R')
        elif 0.42 <= rd < 0.50:
            sh.set(x, y, 'V')
    outline_spr(sh, 'o')
    fr.paste(sh)
    # ---- 머리 + 은빛 투구 (반구 셸 + 볏 + 코가리개) ----
    head = npc_head_blinkable(top=GUARD_TOP, fringe=GUARD_FRINGE, locks=[], tailmap=GUARD_TAIL, blink=blink, brow_y=13)
    helm = Spr()
    ccx, ccy, crx, cry = 15.6, 9.4, 12.9, 8.6
    for y in range(0, 12):
        for x in range(0, 31):
            r2 = ((x - ccx) / crx) ** 2 + ((y - ccy) / cry) ** 2
            if r2 > 1.0 or y >= 11:
                continue
            rd = math.sqrt(r2)
            c = 'T'
            if x > ccx + 4.5: c = 'u'
            if x > ccx + 9.0: c = 'N'
            if 1.5 <= y <= 5 and x <= ccx - 1 and 0.36 <= rd <= 0.80: c = 'V'
            if y >= 8: c = 'u' if x > ccx else 'T'
            helm.set(x, y, c)
    # 챙 윗면 · 밑면 그늘 (앞으로 길게)
    for x in range(1, 30):
        helm.set(x, 10, 'V' if x < 18 else ('N' if x < 27 else 'n'))
    for x in range(0, 32):
        helm.set(x, 11, 'N' if x < 23 else 'n')
    for x in range(22, 33):
        helm.set(x, 12, 'n')
    # 볏 (정수리 앞→뒤로 흐르는 금장 깃)
    for (x, y, c) in [(14, 0, 'R'), (15, 0, 'R'), (16, 0, 'e'), (17, 0, 'e'), (18, 1, 'e'),
                      (13, 1, 'e'), (14, 1, 'R'), (15, 1, 'R'), (16, 1, 'R'), (17, 1, 'e'),
                      (13, 2, 'e'), (14, 2, 'e'), (15, 2, 'R'), (16, 2, 'e'), (12, 3, 'e'), (13, 3, 'e')]:
        if helm.get(x, y) != '.' or y <= 1:
            helm.set(x, y, c)
    # 코가리개 (챙 아래 세로 강철)
    for y in range(12, 17):
        helm.set(19, y, 'T'); helm.set(20, y, 'u')
    outline_spr(helm, 'O')
    for (x, y), c in helm.px.items():
        head.set(x, y, c)
    fr.paste(head, 18, 11)                         # 라운드 22: 목이 드러나도록 2px 위
    # ---- 오른팔 + 창 ----
    fr.paste(R._limb_spr([(41, 41), (44, 43)], 3.8, 'T', 'V', 'u', 'o', hand=(45, 44), hand_r=2.3))
    fr.paste(_spear(45, 44, -1.45, 46))
    ground_shadow(fr, 34, 61, 13)
    return fr


def _spear(hx, hy, ang, length):
    s = Spr()
    ca, sa = math.cos(ang), math.sin(ang)
    for u in range(-10, length + 1):
        x = hx + ca * u; y = hy + sa * u
        xi, yi = int(round(x)), int(round(y))
        if u <= length - 9:
            s.set(xi, yi, 'J'); s.set(xi + 1, yi, 'a')
        else:
            t = (u - (length - 9)) / 9.0
            hw = (1 - t * 0.92) * 3.4 + 0.2
            for v in range(int(-hw), int(hw) + 1):
                vx = -sa * v; vy = ca * v
                c = 'V' if v < 0 else 'N'
                if abs(v) <= hw * 0.4: c = 'T'
                s.set(int(round(x + vx)), int(round(y + vy)), c)
    outline_spr(s, 'O')
    return s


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
    from PIL import Image
    items = []
    for k in ['weapon', 'smith', 'loot', 'potion', 'guard', 'snooze']:
        try:
            s = BUILDERS[k](True, 0)
            items.append((k, s.to_image(NPC_PAL[k], 7, bg=(206, 226, 198, 255))))
        except Exception as e:
            print('skip', k, e)
    if items:
        W = sum(i.width for _, i in items) + 10 * len(items); H = max(i.height for _, i in items) + 10
        sheet = Image.new('RGB', (W, H), (206, 226, 198)); x = 5
        for k, i in items:
            sheet.paste(i.convert('RGB'), (x, 5)); x += i.width + 10
        sheet.save('/workspace/work/r21/npcs_wip.png')
        print('saved npcs_wip')
