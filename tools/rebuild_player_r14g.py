#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
모험의 숲 RPG 0.3v — 라운드 14g (2026-12-29) 48px 정픽셀 플레이어 베이스 + 깔끔한 얼굴 파츠 + 48px 머리카락

  · 베이스(48px): art_concepts/base_char_maple_blank_npc48.png (NPC 규격 48px용으로 새로 뽑은 백지 내복 시트)를
    NPC 와 같은 파이프라인(build_assets_r14._slice_char → area 다운스케일 48px)으로 슬라이스한 뒤
    '정픽셀 클린 스냅'(clean_base)으로 다듬어 assets/sprites/player/base_0..3.png 로 저장.
      - 1px 갈색 외곽선(#3f2b29) · 2~3톤 셀 명암 · 선명한 파란/흰 세로 줄무늬 반바지 · 완전 백지 복숭아색 얼굴
      - base_0..3 = 21×48 / 24×48 / 26×48 / 32×48 (NPC bron 21×48 · alderic 23×48 과 동일 키·밀도)
  · 얼굴 파츠: AI 추출 잔여 픽셀 없이 손으로 설계한 정픽셀 파츠
      eyes 8(13×5) · brows 8(13×2) · nose 8 · mouth 8 — 바이너리 알파(0/255), 마커색(눈동자/눈썹/입술) 분리
      앵커: face=[머리 중심 x, 24] 기준  rows — brows 8..9, eyes 11..15, nose 16..17, mouth 18..19
  · 머리카락 16종: 라운드 14e 48px 파츠(tools/r14g_src/hair_1..16.png)에서 고립 잡티 제거 + 톤 다수결 필터
  · js/r14_data.js look 섹션(poses·faceW·eyes·brows·nose·mouth·hair·counts·defaults·markers) 갱신
"""
import os, sys, json, re
import numpy as np
from PIL import Image
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import build_assets_r14 as B  # noqa: E402

ART = os.environ.get('ART_CONCEPTS', '/workspace/work/art_concepts')
SHEET = os.path.join(ART, 'base_char_maple_blank_npc48.png')
HAIR_SRC = os.path.join(HERE, 'r14g_src')
OUT = os.path.join(REPO, 'assets', 'sprites', 'player')
DATA_JS = os.path.join(REPO, 'js', 'r14_data.js')

# ---------------------------------------------------------------- clean palette (base 48px snap)
OUTLINE = (63, 43, 41)     # #3f2b29 — NPC 외곽선 계열 1px 갈색
SKIN    = (251, 220, 189)  # #fbdcbd — 복숭아색 백지 얼굴
SKIN_SH = (238, 196, 162)  # #eec4a2 — 오른쪽/아래 내곽 명암
SKIN_DP = (222, 172, 137)  # #deac89 — 턱 밑/귀 안쪽 짙은 명암
WHITE   = (255, 255, 255)
WHITE_S = (209, 216, 230)  # #d1d8e6 — 민소매 셔츠 그림자
BLUE_D  = (70, 95, 138)    # #465f8a — 반바지 허리/밑단
BLUE_M  = (120, 150, 196)  # #7896c4 — 반바지 파랑 줄
STRIPE  = (214, 229, 247)  # #d6e5f7 — 반바지 흰 줄

# ---------------------------------------------------------------- face part palette
F_O  = (58, 37, 25, 255)    # #3a2519 — 얼굴 파츠 외곽선
F_W  = (255, 255, 255, 255) # 순백 흰자/하이라이트
F_w  = (246, 240, 232, 255) # 아주 연한 미색 흰자 그림자
F_I  = (0, 255, 255, 255)   # 눈동자 마커 → eyeColor
F_M  = (255, 0, 255, 255)   # 눈썹/입술 마커 → browColor / lipColor
F_L  = (128, 0, 128, 255)   # 입선 마커 → lipLine (입술색 어둡게)
F_n  = (227, 173, 136, 255) # 코 밝은 음영 #e3ad88
F_m  = (196, 135, 95, 255)  # 코 짙은 음영 #c4875f
FPAL = {'.': (0, 0, 0, 0), 'O': F_O, 'W': F_W, 'w': F_w, 'I': F_I, 'M': F_M, 'L': F_M, 'l': F_L, 'n': F_n, 'm': F_m}

# 얼굴 파츠 — 눈/눈썹은 왼쪽 눈 5px 블록(가운데 3px 간격 + 같은 블록 = 13px 한 쌍)
EYES = [
    [".OOO.", "OWWIO", "OWIIO", "OIIIO", ".OOO."],   # 1 둥근 반짝이
    [".OOO.", "OWWIO", "OIIIO", "OIIWO", ".OOO."],   # 2 큰 반짝이(하이라이트 2개)
    ["..OOO", ".OWIO", "OWIIO", "OIIIO", ".OOO."],   # 3 날렵한 눈
    ["OOOOO", "OWWIO", ".OIIO", "..OO.", "....."],   # 4 반쯤 감긴 눈
    ["..OO.", ".O..O", "O....", ".....", "....."],   # 5 웃는 눈 ^ ^
    [".....", ".OOO.", "OWIIO", ".OOO.", "....."],   # 6 가는 눈
    [".OOO.", "OWIIO", "OIIIO", ".OOO.", "....."],   # 7 졸린 눈
    [".OOO.", "OWIWO", "OIWIO", "OIIIO", ".OOO."],   # 8 별 반짝이
]
BROWS = [
    [".....", "MMMMM"],  # 1 일자 눈썹
    [".MMM.", "M...M"],  # 2 둥근 아치
    ["MMM..", "...MM"],  # 3 날렵한 사선
    ["...MM", "MMM.."],  # 4 처진 눈썹
    ["MMMMM", "MMMMM"],  # 5 굵은 눈썹
    ["MMMMM", "....."],  # 6 얇고 높은 눈썹
    ["MMM..", "....."],  # 7 짧은 눈썹
    ["..MM.", ".M..M"],  # 8 둥근 콤마
]
NOSES = [
    ["m"],            # 1 점
    [".n.", ".m."],   # 2 세로 짧은 선
    ["m", "m"],       # 3 세로 긴 선
    ["nmn"],          # 4 짧은 가로선
    ["n.", ".m"],     # 5 갈고리
    [".n.", "n.m"],   # 6 콧방울 곡선
    ["nm.", ".n."],   # 7 L자
    ["nnm."],         # 8 긴 가로선
]
MOUTHS = [
    ["lLLLl"],           # 1 일자 입
    ["l...l", ".LLL."],  # 2 미소
    ["lLLl", "lLLl"],    # 3 벌린 입
    ["lLLl"],            # 4 짧은 일자 입
    [".l.l.", "l.L.l"],  # 5 고양이 입
    ["lWWWl", ".LlL."],  # 6 활짝 웃음(이)
    [".LLL.", "l...l"],  # 7 삐죽 입
    ["lLLLl", ".LLL."],  # 8 씨익 웃음
]

# 얼굴 파츠 세로 위치 (face anchor y=24 기준 dy) — 턱(20)에서 살짝 올린 황금 비율
FACE_DY = {'brows': -16, 'eyes': -13, 'nose': -8, 'mouth': -6}

HAIR_MK = [(255, 0, 255), (0, 255, 255), (255, 255, 0), (0, 255, 0)]
# 라운드 14e 48px 머리카락 파츠의 앵커 (face=[cx,24] 기준, 트림 전 좌상단 기준)
HAIR_ANCHOR_48 = [
    (-13.38, -27.81), (-18.78, -33.72), (-19.51, -32.43), (-14.69, -27.55),
    (-15.04, -28.22), (-17.41, -29.06), (-18.1, -28.63), (-16.64, -28.22),
    (-17.13, -28.24), (-19.03, -29.81), (-13.5, -32.41), (-25.29, -28.82),
    (-18.64, -28.63), (-17.93, -31.19), (-19.97, -32.07), (-18.5, -32.21),
]


# ================================================================ base clean
def classify(r, g, b):
    lum = 0.3 * r + 0.6 * g + 0.1 * b
    mx, mn = max(r, g, b), min(r, g, b)
    if b - r >= 14 and 120 <= lum < 228:      # 반바지 파랑(흰 줄 포함)
        return 'B'
    if lum < 122: return 'O'
    if mn > 170 and mx - mn < 45: return 'W'
    if r > 178 and r - b > 18: return 'S'
    if lum < 150: return 'O'
    return 'W'


def clean_base(arr):
    a = arr.astype(int)
    H, W = a.shape[:2]
    op = a[:, :, 3] > 0
    lum = 0.3 * a[:, :, 0] + 0.6 * a[:, :, 1] + 0.1 * a[:, :, 2]
    cls = np.full((H, W), '.', dtype='<U1')
    for y in range(H):
        for x in range(W):
            if op[y, x]:
                cls[y, x] = classify(*a[y, x, :3])

    # isolated pixel denoise
    for _ in range(2):
        out = cls.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if cls[y, x] == '.': continue
                nb = [cls[y - 1, x], cls[y + 1, x], cls[y, x - 1], cls[y, x + 1]]
                if cls[y, x] not in nb:
                    vals = [c for c in nb if c != '.']
                    if vals:
                        c = max(set(vals), key=vals.count)
                        if vals.count(c) >= 2:
                            out[y, x] = c
        cls = out

    # silhouette boundary -> 1px outline
    bnd = np.zeros((H, W), bool)
    for y in range(H):
        for x in range(W):
            if not op[y, x]: continue
            if (y == 0 or not op[y - 1, x] or y == H - 1 or not op[y + 1, x] or
                    x == 0 or not op[y, x - 1] or x == W - 1 or not op[y, x + 1]):
                bnd[y, x] = True
    cls[bnd] = 'O'

    def neighbors(y, x):
        return [(y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)]

    # interior outline thinning
    for _ in range(3):
        out = cls.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if cls[y, x] != 'O' or bnd[y, x]: continue
                nb = [cls[yy, xx] for yy, xx in neighbors(y, x)]
                colors = [c for c in nb if c not in ('O', '.')]
                if colors and nb.count('O') >= 1:
                    nb_bnd = sum(1 for yy, xx in neighbors(y, x) if bnd[yy, xx])
                    if nb_bnd >= 1 and lum[y, x] >= 92 and nb.count('O') <= 2:
                        out[y, x] = max(set(colors), key=colors.count)
        cls = out

    # clutter inside tank/shorts
    for _ in range(4):
        out = cls.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if cls[y, x] != 'O' or bnd[y, x]: continue
                nb = [cls[yy, xx] for yy, xx in neighbors(y, x)]
                nb8 = [cls[yy, xx] for yy in range(y - 1, y + 2) for xx in range(x - 1, x + 2) if (yy, xx) != (y, x)]
                if all(c == '.' for c in nb):
                    out[y, x] = '.'
                elif nb.count('S') == 0 and 'W' in nb and nb.count('B') == 0:
                    out[y, x] = 'W'
                elif nb.count('S') == 0 and (nb.count('W') + nb.count('B')) >= 2 and nb.count('O') <= 1:
                    out[y, x] = 'W' if nb.count('W') >= nb.count('B') else 'B'
                elif (22 <= y <= 33) and nb.count('S') == 0 and 'W' in nb8 and nb.count('O') <= 2:
                    out[y, x] = 'W'
        cls = out

    # isolated opaque pixels (all 4-neighbors transparent)
    for _ in range(2):
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if cls[y, x] == '.': continue
                nb = [cls[y - 1, x], cls[y + 1, x], cls[y, x - 1], cls[y, x + 1]]
                if all(c == '.' for c in nb):
                    cls[y, x] = '.'

    # shorts band (rows with several bluish pixels) → crisp vertical stripes
    blue = (cls == 'B')
    row_b = blue.sum(axis=1)
    band_rows = [y for y in range(H) if row_b[y] >= 4]
    bands = []
    if band_rows:
        s = band_rows[0]; p = band_rows[0]
        for y in band_rows[1:]:
            if y - p > 1: bands.append((s, p)); s = y
            p = y
        bands.append((s, p))
    y0, y1 = bands[-1] if bands else (0, -1)
    if y0 > 0 and op[y0 - 1].any(): y0 -= 1
    if y1 < H - 1 and op[y1 + 1].any(): y1 += 1
    for y in range(H):
        if y < y0 or y > y1:
            cls[y][cls[y] == 'B'] = 'W'
    short_px = np.zeros((H, W), bool)
    for y in range(y0, y1 + 1):
        for x in range(W):
            if op[y, x] and cls[y, x] in ('B', 'W') and not bnd[y, x]:
                short_px[y, x] = True
    x0 = int(np.where(short_px)[1].min()) if short_px.any() else 0

    res = np.zeros((H, W, 4), np.uint8)
    for y in range(H):
        for x in range(W):
            if not op[y, x]: continue
            c = cls[y, x]
            if c == '.': continue
            if c == 'O':
                res[y, x] = (*OUTLINE, 255)
            elif c == 'S':
                nb_r = (x + 1 >= W) or (cls[y, x + 1] in ('O', '.'))
                nb_b = (y + 1 >= H) or (cls[y + 1, x] in ('O', '.'))
                nb_t = (y - 1 < 0) or (cls[y - 1, x] in ('O', '.'))
                if nb_r or nb_b:
                    res[y, x] = (*SKIN_SH, 255)
                elif nb_t and y >= 17:
                    res[y, x] = (*SKIN_DP, 255)
                else:
                    res[y, x] = (*SKIN, 255)
            elif c == 'W':
                nb_b = (y + 1 >= H) or (cls[y + 1, x] in ('O', '.'))
                nb_r = (x + 1 >= W) or (cls[y, x + 1] in ('O', '.'))
                res[y, x] = (*WHITE_S, 255) if (nb_b or nb_r) else (*WHITE, 255)
            else:
                res[y, x] = (*BLUE_M, 255)

    for y in range(y0, y1 + 1):
        xs = np.where(short_px[y])[0]
        if len(xs) == 0: continue
        runs = []; s = xs[0]; p = xs[0]
        for xx in xs[1:]:
            if xx - p > 1: runs.append((s, p)); s = xx
            p = xx
        runs.append((s, p))
        for (a0, a1) in runs:
            for xx in range(a0, a1 + 1):
                if not short_px[y, xx]: continue
                if y == y0 or y == y1:
                    res[y, xx] = (*BLUE_D, 255)
                else:
                    res[y, xx] = (*BLUE_M, 255) if ((xx - x0) % 2 == 0) else (*STRIPE, 255)
    return res


def build_base():
    src = B.load('base_char_maple_blank_npc48.png')
    mask = B.remove_bg(src, tol=40, fringe=72)
    xs = np.where(mask.any(axis=0))[0]
    groups = []; s = xs[0]; p = xs[0]
    for x in xs[1:]:
        if x - p > 15: groups.append((int(s), int(p + 1))); s = x
        p = x
    groups.append((int(s), int(p + 1)))
    assert len(groups) == 4, groups
    poses = []
    for (x0, x1) in groups:
        sm = mask[:, x0:x1]
        ys = np.where(sm.any(axis=1))[0]
        rgba, ax = B._slice_char(src, mask, x0, x1, int(ys.min()), int(ys.max()) + 1, 48, 56)
        rgba = clean_base(rgba)
        poses.append(rgba)
    return poses


def pose_meta(i, rgba):
    H, W = rgba.shape[:2]
    op = rgba[:, :, 3] > 0
    R, G, Bc = rgba[:, :, 0].astype(int), rgba[:, :, 1].astype(int), rgba[:, :, 2].astype(int)
    fr = H - max(2, int(H * 0.12))
    fxs = np.where(op[fr:])[1]
    ax = float(fxs.mean()) if len(fxs) else W / 2.0
    skin = op & (R > 235) & (G > 200) & (G < 235) & (Bc > 165) & (Bc < 210)
    # head = rows above neck (first row where opaque width < 60% of head max, below row 18)
    wds = []
    for y in range(0, 22):
        q = np.where(op[y])[0]
        if len(q): wds.append((y, int(q.min()), int(q.max())))
    # 머리 최대 폭 구간(rows 5..12)의 가운데 → 머리 중심 x
    mids = [(a + b) / 2.0 for y, a, b in wds if 5 <= y <= 12]
    cx = float(np.median(mids)) if mids else W / 2.0
    # chin: last row with head skin before neck
    sk_rows = [y for y in range(0, 24) if skin[y].any()]
    chin = sk_rows[-1] + 1 if sk_rows else 20
    face_box = None
    ys, xs = np.where(skin[:chin])
    if len(xs):
        face_box = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
    earW = float(max(b - a + 1 for y, a, b in wds if y <= 18))
    ovalW = float(max(b - a + 1 for y, a, b in wds if 3 <= y <= 13))
    return {
        'src': f'assets/sprites/player/base_{i}.png',
        'w': int(W), 'h': int(H), 'ax': round(ax, 2), 'ay': float(H),
        'face': [round(cx, 2), 24.0], 'faceBox': face_box,
        'earW': round(earW, 2), 'ovalW': round(ovalW, 2),
    }


# ================================================================ face parts
def part_rows(kind, block):
    if kind in ('eyes', 'brows'):
        out = []
        for r in block:
            assert len(r) == 5, r
            out.append(r + '...' + r)
        return out
    return block


def save_part(kind, idx, block):
    rows = part_rows(kind, block)
    w = max(len(r) for r in rows); h = len(rows)
    rgba = np.zeros((h, w, 4), np.uint8)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            rgba[y, x] = FPAL[ch]
    fn = f'{kind}_{idx + 1}.png'
    B.save_png(rgba, os.path.join(OUT, fn))
    return {'src': f'assets/sprites/player/{fn}', 'w': w, 'h': h,
            'dx': round(-w / 2.0, 2), 'dy': float(FACE_DY[kind])}


# ================================================================ hair clean
def _comps(mask):
    H, W = mask.shape
    lab = np.full((H, W), -1, np.int32)
    out = []
    for y in range(H):
        for x in range(W):
            if mask[y, x] and lab[y, x] < 0:
                idx = len(out); q = deque([(y, x)]); lab[y, x] = idx; cells = []
                while q:
                    cy, cx = q.popleft(); cells.append((cy, cx))
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and lab[ny, nx] < 0:
                            lab[ny, nx] = idx; q.append((ny, nx))
                out.append(cells)
    return out


def clean_hair(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(int)
    H, W = a.shape[:2]
    op = a[:, :, 3] > 0
    tone = np.full((H, W), -1, np.int32)
    for i, (r, g, b) in enumerate(HAIR_MK):
        m = op & (a[:, :, 0] == r) & (a[:, :, 1] == g) & (a[:, :, 2] == b)
        tone[m] = i
    for y, x in zip(*np.where(op & (tone < 0))):
        p = a[y, x, :3]
        tone[y, x] = int(np.argmin([abs(p[0] - c[0]) + abs(p[1] - c[1]) + abs(p[2] - c[2]) for c in HAIR_MK]))
    cs = _comps(op)
    if cs:
        main = max(len(c) for c in cs)
        for c in cs:
            if len(c) < max(8, main * 0.08):
                for (y, x) in c:
                    op[y, x] = False; tone[y, x] = -1
    for _ in range(2):
        nt = tone.copy()
        for y in range(H):
            for x in range(W):
                if not op[y, x]: continue
                cnt = [0, 0, 0, 0]
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        ny, nx = y + dy, x + dx
                        if 0 <= ny < H and 0 <= nx < W and op[ny, nx]:
                            cnt[tone[ny, nx]] += 1
                cnt[tone[y, x]] += 1
                nt[y, x] = int(np.argmax(cnt))
        tone = nt
    out = np.zeros((H, W, 4), np.uint8)
    for y in range(H):
        for x in range(W):
            if op[y, x]:
                out[y, x] = (*HAIR_MK[tone[y, x]], 255)
    # trim transparent border (remember offset so anchors stay valid)
    ys, xs = np.where(out[:, :, 3] > 0)
    tx, ty = int(xs.min()), int(ys.min())
    out = out[ty:ys.max() + 1, tx:xs.max() + 1]
    return out, tx, ty


def main():
    os.makedirs(OUT, exist_ok=True)
    txt = open(DATA_JS, encoding='utf-8').read()
    m = re.search(r'global\.SL\.R14 = (\{.*\});\n\}\)\(window\);\s*$', txt, re.S)
    data = json.loads(m.group(1))
    look = data['look']

    # 1) base 48px
    bases = build_base()
    poses = []
    for i, rgba in enumerate(bases):
        B.save_png(rgba, os.path.join(OUT, f'base_{i}.png'))
        poses.append(pose_meta(i, rgba))
    print('base:', [(p['w'], p['h'], p['ax'], p['face'], p['earW'], p['ovalW']) for p in poses])

    # 2) face parts
    look['eyes'] = [save_part('eyes', i, b) for i, b in enumerate(EYES)]
    look['brows'] = [save_part('brows', i, b) for i, b in enumerate(BROWS)]
    look['nose'] = [save_part('nose', i, b) for i, b in enumerate(NOSES)]
    look['mouth'] = [save_part('mouth', i, b) for i, b in enumerate(MOUTHS)]
    # stale brow parts from old extractions
    for fn in os.listdir(OUT):
        if fn.startswith('brow_'):
            os.remove(os.path.join(OUT, fn))

    # 3) hair (48px, cleaned)
    new_hair = []
    for i in range(1,17):
        rgba, tx, ty = clean_hair(os.path.join(HAIR_SRC, f'hair_{i}.png'))
        B.save_png(rgba, os.path.join(OUT, f'hair_{i}.png'))
        adx, ady = HAIR_ANCHOR_48[i - 1]
        new_hair.append({'src': f'assets/sprites/player/hair_{i}.png',
                         'w': int(rgba.shape[1]), 'h': int(rgba.shape[0]),
                         'dx': round(adx + tx, 2), 'dy': round(ady + ty, 2)})
    look['hair'] = new_hair
    print('hair sizes:', [(h['w'], h['h']) for h in new_hair])

    look['poses'] = poses
    look['faceW'] = round(float(np.mean([p['ovalW'] for p in poses[:3]])), 2)
    markers = look.setdefault('markers', {})
    markers['brow'] = [255, 0, 255]
    markers['iris'] = [0, 255, 255]
    markers['lip'] = [255, 0, 255]
    markers['lipLine'] = [128, 0, 128]
    markers['hair'] = [[255, 0, 255], [0, 255, 255], [255, 255, 0], [0, 255, 0]]
    counts = look.setdefault('counts', {})
    c2 = {'eyes': 8, 'brows': 8, 'nose': 8, 'mouth': 8, 'hair': 16,
          'eyeColor': 8, 'browColor': 8, 'lipColor': 8, 'hairColor': 8}
    counts.clear(); counts.update(c2)
    defaults = look.setdefault('defaults', {})
    d2 = {'eyes': 1, 'brows': 1, 'nose': 1, 'mouth': 2, 'hair': 1, 'eyeColor': 2, 'browColor': 2, 'lipColor': 1, 'hairColor': 3}
    defaults.clear(); defaults.update(d2)
    # preserve key order: VERSION, assetsBase, look{...}
    look_ordered = {k: look[k] for k in ['poses', 'faceW', 'colors', 'eyes', 'brows', 'nose', 'mouth', 'hair', 'markers', 'counts', 'defaults'] if k in look}
    for k in look:
        if k not in look_ordered: look_ordered[k] = look[k]
    data['look'] = look_ordered
    js = '/* 자동 생성: tools/rebuild_player_r14g.py — 모험의 숲 RPG 0.3v 에셋 메타데이터 (48px 정픽셀) */\n'
    js += '(function (global) {\n  global.SL = global.SL || {};\n  global.SL.R14 = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n})(window);\n'
    open(DATA_JS, 'w', encoding='utf-8').write(js)
    print('face parts:', [(p['w'], p['h'], p['dx'], p['dy']) for p in look['eyes']])
    print('brows:', [(p['w'], p['h'], p['dx'], p['dy']) for p in look['brows']])
    print('nose:', [(p['w'], p['h'], p['dx'], p['dy']) for p in look['nose']])
    print('mouth:', [(p['w'], p['h'], p['dx'], p['dy']) for p in look['mouth']])
    print('faceW', look['faceW'])


if __name__ == '__main__':
    main()
