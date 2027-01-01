# -*- coding: utf-8 -*-
"""라운드 17 무기(나무 몽둥이) — 손그림 느낌의 굵은 SD 몽둥이를 각도별로 래스터화."""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from r17lib import Spr

# 몽둥이 팔레트 (나무 4단)
WOOD = {
    'O': '#2a160c',  # 외곽선
    '4': '#a9743f',  # 밝은 면
    '3': '#8a5a2f',  # 기본
    '2': '#6b4423',  # 그늘
    '1': '#4a2c16',  # 짙은 그늘
    '5': '#c9905a',  # 하이라이트
    '6': '#e8b877',  # 광택 점
}


def club(length=27, ang=-1.0, hx=0.0, hy=0.0, glow=False):
    """손(hx,hy)에서 ang 방향으로 뻗는 몽둥이 Spr (프레임 절대 좌표)."""
    s = Spr()
    ca, sa = math.cos(ang), math.sin(ang)
    # 로컬: u = 축 방향(0=손잡이 끝 ~ length=머리 끝), v = 수직(음수가 위/왼쪽)
    def rad(u):
        t = max(0.0, min(1.0, u / length))
        r = 1.15 + 1.9 * (t ** 1.6)
        if t < 0.12: r = 1.05 + t * 0.6
        return r
    # 바운딩 박스
    xs = [hx + ca * u for u in (-2, length + 2)]
    ys = [hy + sa * u for u in (-2, length + 2)]
    x0, x1 = int(min(xs) - 5), int(max(xs) + 5)
    y0, y1 = int(min(ys) - 5), int(max(ys) + 5)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            dx, dy = x - hx, y - hy
            u = dx * ca + dy * sa
            v = -dx * sa + dy * ca     # 화면 기준 왼쪽(위)이 음수
            if u < -1.5 or u > length + 2:
                continue
            r = rad(u)
            if u > length:
                dd = (u - length)
                if abs(v) > math.sqrt(max(0.0, r * r - dd * dd)):
                    continue
            if abs(v) > r:
                continue
            # 색 결정
            c = '3'
            if v < -r * 0.35:
                c = '4'
            if v < -r * 0.68:
                c = '5'
            if v > r * 0.45:
                c = '2'
            if v > r * 0.78:
                c = '1'
            # 손잡이 감개(그립) — 아래 8px 는 짙게 + 밴드 2줄
            if u < 8:
                c = '1' if v > 0 else '2'
            if 8 <= u < 10 or 12 <= u < 13:
                c = 'O'
                if v < -r * 0.5: c = '2'
            # 옹이 (중간 1개)
            if 16 <= u < 18 and -r <= v <= r * 0.4:
                c = '2' if c in ('4', '5', '3') else 'O'
            # 끝단 둥근 머리 강조
            if u > length - 2.5 and v < 0:
                c = '5'
            s.set(x, y, c)
    # 외곽선
    add = {}
    for (x, y) in list(s.px.keys()):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + dx, y + dy)
            if q not in s.px:
                add[q] = 'O'
    for k, v in add.items():
        s.set(k[0], k[1], v)
    if glow:
        # 발광: 머리 끝 주변 황금 반짝임 (무기 스킬 기모으기)
        tx, ty = int(round(hx + ca * (length + 1))), int(round(hy + sa * (length + 1)))
        for (dx, dy, c) in [(-1, -2, '6'), (2, -1, '6'), (-3, 1, '5'), (1, 2, '6'), (3, 0, '5')]:
            s.set(tx + dx, ty + dy, c)
    return s


if __name__ == '__main__':
    from r17lib import compose_sheet
    items, labels = [], []
    for i, a in enumerate([-1.6, -1.0, -0.3, 0.3, 0.8, 1.2, 2.2]):
        items.append(club(27, a, 0, 0))
        labels.append('%.1f rad' % a)
    sh = compose_sheet(items, WOOD, 6, cols=4, labels=labels)
    sh.convert('RGB').save(os.path.join(os.path.dirname(__file__), '_club_angles.png'))
