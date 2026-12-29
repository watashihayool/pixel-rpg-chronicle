#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Nano Banana 2 6인 8비트 시트 → 1:1 정픽셀 PNG 추출 (라운드 14r · ?v=20261229r)

원본: browser/nano_banana_2_6chars_8bit-2026-12-29-194827.png (708×395 RGB)
  · 시트는 논리 240×134 격자가 2.95px 피치로 스케일된 이미지다 (708 / 240 = 2.95).
  · 그래서 실제 도트 격자 피치 PITCH=2.95 · 원점 OX=0.02, OY=1.35 를 측정해
    각 셀의 중심 3×3 픽셀의 중앙값을 샘플링한다 (단순 리사이즈/뭉개기 없음).
  · 배경(세이지그린 #c1d3bd 계열)은 셀 색 거리 + 바깥 연결 요소로만 제거하고,
    캐릭터 내부의 흰색·회색·파란색·초록색은 그대로 보존한다.
  · 실루엣 경계의 반투명/초록 번짐(halo) 셀은 [배경 + 안쪽 셀]의 선형 혼합으로 판정해 제거한다.
  · 색은 6인 공용 k-means 팔레트(k=32)로 스냅해 같은 그림체·깨끗한 8비트 색면을 만든다.
  · 6인 모두 같은 43×57 캔버스 · 가로 기준 열 AX=19(머리 중심) · 발밑 기준선 = 마지막 행(56).
    → pixelScale 1 로 (cx - 19, footY - 57) 에 그리면 6명의 발끝이 같은 GY 에 닿는다.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DEFAULT_SRC = os.path.join(os.path.dirname(os.path.dirname(ROOT)), 'browser', 'nano_banana_2_6chars_8bit-2026-12-29-194827.png')
if not os.path.isfile(DEFAULT_SRC):
    DEFAULT_SRC = os.path.join(os.path.dirname(ROOT), 'browser', 'nano_banana_2_6chars_8bit-2026-12-29-194827.png')
OUT_DIR = os.path.join(ROOT, 'assets', 'sprites', 'nb2')

# --- 도트 격자 피치 (측정값) ---
PITCH = 2.95
OX, OY = 0.02, 1.35
BG = np.array([193.0, 211.0, 189.0])     # 시트 배경 세이지그린 (#c1d3bd)
BG_THRESH = 16.0                          # 셀 중심색이 배경에서 이 거리 미만이면 배경 후보
BLEND_RES = 18.0                          # halo 혼합 판정 잔차 한계
K = 32                                    # 공용 팔레트 색 수
SEED = 11

# 6인 순서 (왼쪽→오른쪽) · 가로 기준 열 = 머리 위쪽 8행의 가운데 열(논리 격자 절대 열)
CHARS = [
    ('player',  26),
    ('marcus',  63),
    ('bron',    100),
    ('alderic', 137),
    ('sylvia',  173),
    ('snooze',  210),
]
W, H, AX = 43, 57, 19      # 공통 캔버스 · 기준 열
FOOT_ROW = H - 1           # 발밑 기준선 (마지막 행)


def sample_grid(src_path):
    im = Image.open(src_path).convert('RGB')
    a = np.array(im).astype(float)
    h, w = a.shape[:2]
    cw = int(round((w - OX) / PITCH)); ch = int(round((h - OY) / PITCH))
    grid = np.zeros((ch, cw, 3))
    for r in range(ch):
        for c in range(cw):
            x = OX + (c + 0.5) * PITCH; y = OY + (r + 0.5) * PITCH
            x0 = int(np.floor(x - 1.0)); y0 = int(np.floor(y - 1.0))
            vals = a[max(0, y0):y0 + 3, max(0, x0):x0 + 3].reshape(-1, 3)
            grid[r, c] = np.median(vals, axis=0)
    return grid


def kmeans(X, k, iters=80, seed=SEED):
    rng = np.random.default_rng(seed)
    C = [X[rng.integers(len(X))]]
    for _ in range(1, k):
        D = np.min(((X[:, None, :] - np.array(C)[None, :, :]) ** 2).sum(axis=2), axis=1)
        C.append(X[rng.choice(len(X), p=D / D.sum())])
    C = np.array(C)
    for _ in range(iters):
        D = ((X[:, None, :] - C[None, :, :]) ** 2).sum(axis=2)
        lbl = D.argmin(axis=1)
        for j in range(k):
            m = lbl == j
            if m.any(): C[j] = X[m].mean(axis=0)
    return C


def split_components(grid):
    """캐릭터 6명을 바깥 연결 요소로 분리 — 상단 UI 버튼·우하단 워터마크는 후보에서 제외된다."""
    ch, cw = grid.shape[:2]
    d = np.sqrt(((grid - BG) ** 2).sum(axis=2))
    mask = np.zeros((ch, cw), bool)
    # 캐릭터가 있는 띠(행 36~99 · 열 10~237)만 본다 (상단 y<36 버튼·하단 y>99 영역 원천 배제)
    mask[36:100, 10:238] = d[36:100, 10:238] > BG_THRESH
    lab, n = ndimage.label(mask, structure=np.ones((3, 3)))
    comps = []
    for lid in range(1, n + 1):
        ys, xs = np.where(lab == lid)
        if len(xs) > 200:
            comps.append((int(xs.min()), lid))
    comps.sort()
    assert len(comps) == 6, comps
    return lab, [lid for _, lid in comps]


def blend_test(c, nb):
    v = nb - BG
    denom = float((v * v).sum())
    if denom < 1: return None
    t = float(np.dot(c - BG, v) / denom)
    tc = min(0.95, max(0.06, t))
    pred = BG + tc * v
    res = float(np.sqrt(((c - pred) ** 2).sum()))
    return res, tc


def remove_halo(grid, m, rounds=3):
    """실루엣 경계에서 [배경 + 안쪽 셀] 혼합으로 보이는 halo 셀 제거."""
    ch, cw = grid.shape[:2]
    m = m.copy()
    for _ in range(rounds):
        inner = ndimage.binary_erosion(m, structure=np.ones((3, 3)))
        border = np.argwhere(m & ~inner)
        drop = []
        for y, x in border:
            c = grid[y, x]
            best = None
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if dx == 0 and dy == 0: continue
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < ch and 0 <= xx < cw and inner[yy, xx]:
                        r = blend_test(c, grid[yy, xx])
                        if r and (best is None or r[0] < best[0]): best = r
            if best and best[0] < BLEND_RES and best[1] < 0.9:
                drop.append((y, x))
        if not drop: break
        for y, x in drop: m[y, x] = False
        # 끊어진 조각 정리 — 가장 큰 연결 요소만 유지
        lab, n = ndimage.label(m, structure=np.ones((3, 3)))
        if n > 1:
            sizes = ndimage.sum(m, lab, range(1, n + 1))
            m = lab == (int(np.argmax(sizes)) + 1)
    return m


# ============================================================
# 보호구 4종 오버레이 (43×57 · NB2 player 실제 픽셀 좌표에 1:1 밀착 · 외곽선 #3b2a1e)
#  · armor_head.png  : 안전모(노랑 #f4c63c/#ffe27a/#e2b132) — 머리 실루엣(2~10행) + 챙(11~12행, 좌우 2px 넓게)
#  · armor_body.png  : 안전제일 조끼(주황 #f08a2c/#ffb45a/#c9661a + 반사띠 #fff6cc/#ffe066) — 탱크 26~39행
#  · armor_legs.png  : 작업복 바지(남색 #46618e/#5c7fb0/#3f5680) — 반바지·맨다리 40~50행
#  · armor_feet.png  : 낡은 운동화(흰색 #f2f0e8 + 빨간 스트라이프 #d9534a + 회색 밑창 #8a8880) — 부츠 51~56행
# ============================================================
ARMOR_OUT = (0x3b, 0x2a, 0x1e)


def _layer():
    return np.zeros((H, W, 4), dtype=np.uint8)


def _put(img, alpha, x, y, rgb):
    if 0 <= x < W and 0 <= y < H and alpha[y, x]:
        img[y, x] = [rgb[0], rgb[1], rgb[2], 255]


def _hspan(img, alpha, y, x0, x1, rgb):
    for x in range(x0, x1 + 1):
        _put(img, alpha, x, y, rgb)


def build_armor_layers(player_img):
    P = np.array(player_img)
    al = P[:, :, 3] > 0
    O = ARMOR_OUT
    # ---- 안전모 ----
    head = _layer()
    Y = (0xf4, 0xc6, 0x3c); HI = (0xff, 0xe2, 0x7a); SH = (0xe2, 0xb1, 0x32)
    for y in range(2, 11):
        hx = np.where(al[y, 8:33])[0] + 8
        x0, x1 = int(hx.min()), int(hx.max())
        _hspan(head, al, y, x0, x1, Y)
        _put(head, al, x0, y, O); _put(head, al, x1, y, O)
    hx = np.where(al[2, 8:33])[0] + 8
    _hspan(head, al, 2, int(hx.min()), int(hx.max()), O)
    for y in range(3, 11):
        _put(head, al, 19, y, HI); _put(head, al, 20, y, SH)
    for y, (a, b) in {3: (14, 17), 4: (13, 17), 5: (12, 16), 6: (11, 14), 7: (11, 13)}.items():
        _hspan(head, al, y, a, b, HI)
    for y, (a, b) in {4: (24, 25), 5: (25, 26), 6: (26, 27), 7: (27, 28), 8: (27, 28), 9: (28, 29), 10: (28, 29)}.items():
        _hspan(head, al, y, a, b, SH)
    for y in (11, 12):
        _hspan(head, al, y, 6, 32, Y if y == 11 else O)
        _put(head, al, 6, y, O); _put(head, al, 32, y, O)
    _hspan(head, al, 11, 7, 12, HI)
    # ---- 반사띠 조끼 ----
    body = _layer()
    V = (0xf0, 0x8a, 0x2c); VHI = (0xff, 0xb4, 0x5a); VSH = (0xc9, 0x66, 0x1a)
    ST = (0xff, 0xf6, 0xcc); ST2 = (0xff, 0xe0, 0x66)
    spans = {
        26: [(14, 15), (24, 25)], 27: [(14, 16), (23, 25)], 28: [(14, 17), (23, 25)],
        29: [(14, 25)], 30: [(14, 25)], 31: [(14, 25)], 32: [(14, 25)],
        33: [(13, 26)], 34: [(13, 27)], 35: [(13, 26)], 36: [(13, 26)], 37: [(13, 26)], 38: [(13, 26)],
        39: [(14, 24)],
    }
    for y, rs in spans.items():
        for a, b in rs:
            if y <= 27:
                _hspan(body, al, y, a, b, O)                 # 어깨끈 윗선
                continue
            for x in range(a, b + 1):
                c = V
                if x == a: c = VHI
                elif x == b: c = VSH
                if y == 39: c = O if x == 19 else (VHI if x == a else (VSH if x == b else VSH))
                _put(body, al, x, y, c)
    for (y0, y1) in [(32, 33), (36, 37)]:
        for a, b in spans[y0]:
            for x in range(a + 1, b):
                _put(body, al, x, y0, ST); _put(body, al, x, y1, ST2)
    for y in [29, 30, 31, 34, 35, 38]:
        for a, b in spans[y]:
            _put(body, al, 19, y, VSH)
    # ---- 작업복 바지 ----
    legs = _layer()
    N = (0x46, 0x61, 0x8e); NHI = (0x5c, 0x7f, 0xb0); NSH = (0x3f, 0x56, 0x80)
    lspans = {
        40: [(12, 26)], 41: [(12, 26)], 42: [(12, 26)], 43: [(12, 26)],
        44: [(12, 18), (22, 26)], 45: [(11, 17), (21, 26)], 46: [(11, 17), (21, 26)], 47: [(11, 17), (21, 26)],
        48: [(12, 17), (22, 25)], 49: [(12, 16), (22, 25)], 50: [(10, 17), (20, 26)],
    }
    for y, rs in lspans.items():
        for a, b in rs:
            for x in range(a, b + 1):
                if y == 40: c = NSH
                elif y == 41: c = NHI
                elif y in (47, 50): c = O
                elif x == a: c = NHI
                elif x == b: c = NSH
                else: c = N
                _put(legs, al, x, y, c)
    # ---- 운동화 ----
    feet = _layer()
    WT = (0xf2, 0xf0, 0xe8); RD = (0xd9, 0x53, 0x4a); SL = (0x8a, 0x88, 0x80); GR = (0xd0, 0xce, 0xc6)
    for y in range(51, 57):
        xs = np.where(al[y])[0]
        runs = []; s = xs[0]; p = xs[0]
        for x in xs[1:]:
            if x == p + 1: p = x
            else: runs.append((int(s), int(p))); s = x; p = x
        runs.append((int(s), int(p)))
        for a, b in runs:
            for x in range(a, b + 1):
                if y == 51: c = O
                elif y == 56: c = SL
                else: c = WT
                if x == a or x == b: c = O
                _put(feet, al, x, y, c)
            if y == 53:
                for x in range(a + 2, min(b - 1, a + 4) + 1):
                    _put(feet, al, x, y, RD)
            if y == 54:
                _put(feet, al, a + 1, y, GR)
    return {'head': head, 'body': body, 'legs': legs, 'feet': feet}


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_SRC
    grid = sample_grid(src)
    lab, lids = split_components(grid)
    masks = {}
    for (name, anchor), lid in zip(CHARS, lids):
        masks[name] = remove_halo(grid, lab == lid)
    # 공용 팔레트 (모든 캐릭터의 불투명 셀)
    allm = np.zeros(lab.shape, bool)
    for m in masks.values(): allm |= m
    cols = grid[allm]
    pal = kmeans(cols, K)
    pal = np.clip(np.round(pal), 0, 255).astype(np.uint8)
    os.makedirs(OUT_DIR, exist_ok=True)
    for name, anchor in CHARS:
        m = masks[name]
        ys, xs = np.where(m)
        r1 = int(ys.max())
        img = np.zeros((H, W, 4), dtype=np.uint8)
        for y, x in zip(ys, xs):
            c = grid[y, x]
            j = int(((pal.astype(float) - c) ** 2).sum(axis=1).argmin())
            cc = pal[j]
            sx = int(x) - anchor + AX
            sy = int(y) - r1 + FOOT_ROW
            assert 0 <= sx < W and 0 <= sy < H, (name, sx, sy)
            img[sy, sx] = [cc[0], cc[1], cc[2], 255]
        out = os.path.join(OUT_DIR, name + '.png')
        Image.fromarray(img, 'RGBA').save(out)
        print('saved', out, 'opaque', int((img[:, :, 3] > 0).sum()), 'bottom_row', int(np.where(img[:, :, 3].any(axis=1))[0].max()))
    # 보호구 4종 오버레이 (플레이어 PNG 위에 1:1 밀착)
    player_img = Image.open(os.path.join(OUT_DIR, 'player.png'))
    for slot, layer in build_armor_layers(player_img).items():
        out = os.path.join(OUT_DIR, 'armor_' + slot + '.png')
        Image.fromarray(layer, 'RGBA').save(out)
        print('saved', out, 'opaque', int((layer[:, :, 3] > 0).sum()))
    print('palette k=%d' % K)


if __name__ == '__main__':
    main()
