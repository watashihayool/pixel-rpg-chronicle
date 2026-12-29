#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
모험의 숲 RPG 0.3v (라운드 14 · 2026-12-29) 에셋 빌드 스크립트
  원본: /workspace/work/art_concepts/*.png (확정 컨셉 시트)
  결과: <repo>/assets/{sprites,portraits,bg,audio}/ + js/r14_data.js

  - 저도트: area-average 다운스케일 + 팔레트 양자화(안티앨리어싱 제거)
  - 중도트(배경/초상화): 원본 픽셀 유지(NEAREST) 크롭·축소 + 팔레트 최적화
  - 배경 투명화: 외곽 배경색 flood-fill + 얇은 후광 정리
  - 커마 파츠: 눈/코/입/머리 원본에서 특징 픽셀만 추출해 마커색으로 저장 (JS에서 팔레트 치환)
"""
import os, json, shutil
from collections import deque
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
ART = os.environ.get('ART_CONCEPTS', '/workspace/work/art_concepts')
OUT = os.path.join(REPO, 'assets')
TMP = '/workspace/work/_r14_tmp'
os.makedirs(TMP, exist_ok=True)

# ---------------------------------------------------------------- helpers
def load(name):
    return np.array(Image.open(os.path.join(ART, name)).convert('RGB')).astype(np.float32)

def estimate_bg(im):
    h, w, _ = im.shape
    patches = [im[0:10, 0:10], im[0:10, w - 10:w], im[h - 10:h, 0:10], im[h - 10:h, w - 10:w]]
    return np.median(np.concatenate([p.reshape(-1, 3) for p in patches]), axis=0)

def remove_bg(im, tol=42, fringe=70):
    h, w, _ = im.shape
    bg = estimate_bg(im)
    dist = np.abs(im - bg).sum(axis=2)
    cand = dist < tol
    vis = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cand[y, x] and not vis[y, x]: vis[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cand[y, x] and not vis[y, x]: vis[y, x] = True; q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not vis[ny, nx]:
                vis[ny, nx] = True; q.append((ny, nx))
    mask = ~vis
    mask &= ~(dist < tol * 0.75)
    for _ in range(2):
        trans = ~mask
        nb = np.zeros_like(trans)
        nb[1:, :] |= trans[:-1, :]; nb[:-1, :] |= trans[1:, :]
        nb[:, 1:] |= trans[:, :-1]; nb[:, :-1] |= trans[:, 1:]
        mask &= ~(mask & nb & (dist < fringe))
    return mask

def components(mask, minarea=1):
    h, w = mask.shape
    lab = np.full((h, w), -1, np.int32)
    out = []
    for y in range(h):
        for x in range(w):
            if mask[y, x] and lab[y, x] < 0:
                idx = len(out); q = deque([(y, x)]); lab[y, x] = idx
                xs = []; ys = []
                while q:
                    cy, cx = q.popleft(); xs.append(cx); ys.append(cy)
                    if cy > 0 and mask[cy - 1, cx] and lab[cy - 1, cx] < 0: lab[cy - 1, cx] = idx; q.append((cy - 1, cx))
                    if cy + 1 < h and mask[cy + 1, cx] and lab[cy + 1, cx] < 0: lab[cy + 1, cx] = idx; q.append((cy + 1, cx))
                    if cx > 0 and mask[cy, cx - 1] and lab[cy, cx - 1] < 0: lab[cy, cx - 1] = idx; q.append((cy, cx - 1))
                    if cx + 1 < w and mask[cy, cx + 1] and lab[cy, cx + 1] < 0: lab[cy, cx + 1] = idx; q.append((cy, cx + 1))
                if len(xs) >= minarea:
                    out.append({'area': len(xs), 'x0': min(xs), 'y0': min(ys), 'x1': max(xs) + 1, 'y1': max(ys) + 1, 'lab': idx})
    return out, lab

def dil(m, n=1):
    for _ in range(n):
        o = m.copy(); o[1:, :] |= m[:-1, :]; o[:-1, :] |= m[1:, :]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]; m = o
    return m

def ero(m, n=1):
    for _ in range(n):
        o = m.copy(); o[1:, :] &= m[:-1, :]; o[:-1, :] &= m[1:, :]; o[:, 1:] &= m[:, :-1]; o[:, :-1] &= m[:, 1:]
        o[0, :] = False; o[-1, :] = False; o[:, 0] = False; o[:, -1] = False; m = o
    return m

def dilate_colors(rgb, alpha, iters=14):
    rgb = rgb.astype(np.float32).copy()
    known = (alpha > 0)
    for _ in range(iters):
        if known.all(): break
        acc = np.zeros_like(rgb); cnt = np.zeros(known.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(rgb, (dy, dx), axis=(0, 1)); shk = np.roll(known, (dy, dx), axis=(0, 1))
            acc += sh * shk[..., None]; cnt += shk
        new = (~known) & (cnt > 0)
        rgb[new] = acc[new] / cnt[new][:, None]
        known = known | new
    return rgb

def area_downscale(rgb, alpha, out_w, out_h):
    """alpha 가중 area-average 다운스케일 → (rgb float, alpha float)"""
    h, w = alpha.shape
    out_w = max(1, int(out_w)); out_h = max(1, int(out_h))
    rgb = dilate_colors(rgb, alpha)
    ys0 = (np.arange(out_h) * h / out_h).astype(int); ys1 = np.maximum(ys0 + 1, ((np.arange(out_h) + 1) * h / out_h).astype(int))
    xs0 = (np.arange(out_w) * w / out_w).astype(int); xs1 = np.maximum(xs0 + 1, ((np.arange(out_w) + 1) * w / out_w).astype(int))
    a = alpha.astype(np.float32)
    ia = np.pad(a, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    ir = np.pad(rgb * a[..., None], ((1, 0), (1, 0), (0, 0))).cumsum(0).cumsum(1)
    A = (ia[np.ix_(ys1, xs1)] - ia[np.ix_(ys0, xs1)] - ia[np.ix_(ys1, xs0)] + ia[np.ix_(ys0, xs0)])
    Area = A / ((ys1 - ys0)[:, None] * (xs1 - xs0)[None, :])
    R = np.zeros((out_h, out_w, 3), np.float32)
    for c in range(3):
        Ic = ir[:, :, c]
        S = (Ic[np.ix_(ys1, xs1)] - Ic[np.ix_(ys0, xs1)] - Ic[np.ix_(ys1, xs0)] + Ic[np.ix_(ys0, xs0)])
        R[:, :, c] = np.where(A > 1e-6, S / np.maximum(A, 1e-6), 0)
    return R, Area

def nearest_downscale(rgb, alpha, out_w, out_h):
    """색은 최근접(중앙) 샘플, 알파는 area 비율 — 마커색을 그대로 유지할 때 사용"""
    h, w = alpha.shape
    out_w = max(1, int(out_w)); out_h = max(1, int(out_h))
    _, A = area_downscale(rgb, alpha, out_w, out_h)
    ys = np.clip(((np.arange(out_h) + 0.5) * h / out_h).astype(int), 0, h - 1)
    xs = np.clip(((np.arange(out_w) + 0.5) * w / out_w).astype(int), 0, w - 1)
    R = rgb[np.ix_(ys, xs)]
    return R, A

def quantize_to_palette(rgb, alpha_mask, ncolors):
    flat = rgb[alpha_mask]
    if len(flat) == 0: return rgb.astype(np.uint8)
    rf = dilate_colors(rgb, alpha_mask, 24)
    img = Image.fromarray(np.clip(rf, 0, 255).astype(np.uint8), 'RGB')
    q = img.quantize(colors=ncolors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    pal = np.array(q.getpalette()[:ncolors * 3]).reshape(-1, 3).astype(np.float32)
    out = rgb.copy()
    px = rgb[alpha_mask]
    idx = np.zeros(len(px), np.int32)
    for s in range(0, len(px), 8192):
        chunk = px[s:s + 8192]
        d = ((chunk[:, None, :] - pal[None, :, :]) ** 2).sum(axis=2)
        idx[s:s + 8192] = d.argmin(axis=1)
    out[alpha_mask] = pal[idx]
    return np.clip(out, 0, 255).astype(np.uint8)

def pixelize(rgb, alpha, out_w, out_h, ncolors=48, alpha_thr=0.42):
    R, A = area_downscale(rgb, alpha, out_w, out_h)
    am = A > alpha_thr
    q = quantize_to_palette(R, am, ncolors)
    rgba = np.zeros((R.shape[0], R.shape[1], 4), np.uint8)
    rgba[:, :, :3] = q; rgba[:, :, 3] = np.where(am, 255, 0)
    return rgba

def trim_rgba(rgba):
    a = rgba[:, :, 3] > 0
    ys, xs = np.where(a)
    if len(xs) == 0: return rgba, 0, 0
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    return rgba[y0:y1, x0:x1], int(x0), int(y0)

def save_png(rgba, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(path, optimize=True)

def save_optimized_png(rgba, path):
    """RGBA 팔레트(P)+tRNS 최적화 — 픽셀 값 동일"""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img = Image.fromarray(rgba, 'RGBA')
    q = img.quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    q.save(path, optimize=True)

def hexc(rgb):
    return '#%02x%02x%02x' % tuple(int(round(x)) for x in rgb)

# ---------------------------------------------------------------- look palettes
EYE_COLORS = ['#101010', '#54362b', '#e29e49', '#3f7eb4', '#4da664', '#c43f42', '#855ba7', '#b7b8ba']
BROW_COLORS = ['#12110f', '#51352a', '#e59e46', '#3e7fb5', '#4ca265', '#c43f44', '#845ba7', '#b4b5b9']
LIP_COLORS = ['#eaa989', '#ee7d6f', '#d16676', '#aa4567', '#823e63', '#eb99a7', '#b24b44', '#e9c4b4']
HAIR_SWATCH = ['#101010', '#53372c', '#835545', '#ecd297', '#9e9993', '#80303d', '#33476c', '#abdac6']

def parse_hex(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)

def shade_set(base_hex):
    """머리색 1색 → [outline, shadow, base, highlight]"""
    b = parse_hex(base_hex)
    lum = 0.3 * b[0] + 0.6 * b[1] + 0.1 * b[2]
    # 매우 어두운 색(블랙)은 보이도록 최소 밝기 보정
    def mix(c, d, t): return np.clip(c * (1 - t) + d * t, 0, 255)
    if lum < 60:
        base = np.clip(b + np.array([26, 26, 34]) * (1 - lum / 60), 0, 255)
    else:
        base = b
    outline = mix(base, np.array([10, 8, 14]), 0.62)
    shadow = mix(base, np.array([12, 8, 16]), 0.36)
    hi = mix(base, np.array([255, 240, 205]), 0.42)
    return [hexc(outline), hexc(shadow), hexc(base), hexc(hi)]

# markers
M_BROW = (255, 0, 255)
M_IRIS = (0, 255, 255)
M_LIP = (255, 0, 255)
M_LIPLINE = (128, 0, 128)
M_HAIR = [(255, 0, 255), (0, 255, 255), (255, 255, 0), (0, 255, 0)]  # d0..d3

# ---------------------------------------------------------------- face region
def face_region(cell, skin_thr=None):
    R, G, B = cell[:, :, 0], cell[:, :, 1], cell[:, :, 2]
    if skin_thr is None:
        skin = (R > 210) & (G > 160) & (B > 115) & (R - B > 22) & (G > 175)
    else:
        skin = skin_thr(R, G, B)
    comps, lab = components(skin, minarea=1)
    if not comps: return None, None
    main = max(comps, key=lambda c: c['area'])
    m = (lab == main['lab'])
    reg = np.zeros_like(m)
    for y in range(cell.shape[0]):
        xs = np.where(m[y])[0]
        if len(xs) > 2: reg[y, xs.min():xs.max() + 1] = True
    return reg, m

def bbox_of(mask):
    ys, xs = np.where(mask)
    if len(xs) == 0: return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1

# ---------------------------------------------------------------- player + parts
H_TGT = 48.0
POSE_COLS = [(104, 286), (398, 606), (702, 920), (1006, 1266)]
POSE_Y = (190, 600)

def build_player_base():
    src = load('base_char_maple_blank.png')
    mask = remove_bg(src, tol=40, fringe=72)
    poses = []
    for pi, (x0, x1) in enumerate(POSE_COLS):
        sub = src[POSE_Y[0]:POSE_Y[1], x0:x1]; sm = mask[POSE_Y[0]:POSE_Y[1], x0:x1]
        ys, xs = np.where(sm)
        bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        k = H_TGT / (by1 - by0)
        rgb = sub[by0:by1, bx0:bx1]; a = sm[by0:by1, bx0:bx1].astype(np.float32)
        rgba = pixelize(rgb, a, a.shape[1] * k, a.shape[0] * k, ncolors=56)
        # anchor: 하단 14% 발 영역의 x 중심
        fr = rgba.shape[0] - max(2, int(rgba.shape[0] * 0.14))
        fxs = np.where(rgba[fr:, :, 3] > 0)[1]
        ax = float(fxs.mean()) if len(fxs) else rgba.shape[1] / 2
        # 얼굴 피부 bbox (상반신)
        R = rgba[:, :, :3].astype(int); A = rgba[:, :, 3] > 0
        skin = A & (R[:, :, 0] > 215) & (R[:, :, 1] > 165) & (R[:, :, 1] < 232) & (R[:, :, 2] > 125) & (R[:, :, 2] < 205)
        skin[int(rgba.shape[0] * 0.52):, :] = False
        sk = np.where(skin)
        face = [int(sk[1].min()), int(sk[0].min()), int(sk[1].max()) + 1, int(sk[0].max()) + 1] if len(sk[0]) else [0, 0, 1, 1]
        # 얼굴 폭: 귀 포함(earW) · 귀 제외 타원(ovalW) — 원본 피부 마스크 행 폭에서 계산
        Rs, Gs, Bs = sub[:, :, 0], sub[:, :, 1], sub[:, :, 2]
        skm = sm & (Rs > 215) & (Gs > 165) & (Gs < 232) & (Bs > 125) & (Bs < 205)
        skm[int((by1 - by0) * 0.52):, :] = False
        wds = []
        for yy in range(skm.shape[0]):
            qx = np.where(skm[yy])[0]
            if len(qx) > 2: wds.append((yy, qx.max() - qx.min() + 1))
        if wds:
            earW = max(w for _, w in wds) * k
            y_top = min(yy for yy, _ in wds); y_bot = face[3] / k
            upper = [w for yy, w in wds if yy <= y_top + (y_bot - y_top) * 0.50]
            ovalW = (max(upper) if upper else earW / k) * k
        else:
            earW = float(face[2] - face[0]); ovalW = earW
        poses.append({'rgba': rgba, 'w': int(rgba.shape[1]), 'h': int(rgba.shape[0]), 'ax': round(ax, 2), 'ay': float(rgba.shape[0]),
                      'face': [round((face[0] + face[2]) / 2, 2), float(face[3])], 'faceBox': face,
                      'earW': round(float(earW), 2), 'ovalW': round(float(ovalW), 2)})
    return poses

def extract_face_features():
    """눈/코/입 8종 → (cell_rgb, mask, reg_cx, reg_bottom, reg_w)"""
    im = load('custom_eyes_nose_mouth_8.png')
    xs = [70, 222, 374, 528, 680, 834, 988, 1140]; cw, ch = 134, 88
    rows = {'eyes': 172, 'nose': 344, 'mouth': 516}
    out = {}
    for key, y0 in rows.items():
        cells = np.stack([im[y0:y0 + ch, x:x + cw] for x in xs], 0)
        med = np.median(cells, 0)
        reg, _ = face_region(med)
        inner = ero(reg, 5)
        rb = bbox_of(reg)
        info = {'reg_cx': (rb[0] + rb[2]) / 2.0, 'reg_bot': float(rb[3]), 'reg_w': float(rb[2] - rb[0]), 'cells': []}
        for i in range(8):
            d = np.abs(cells[i] - med).sum(axis=2)
            m = (d > 46) & inner
            nb = np.zeros_like(m, np.int32)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if dy == 0 and dx == 0: continue
                    nb += np.roll(np.roll(m.astype(np.int32), dy, 0), dx, 1)
            m &= nb >= 1
            # 가장자리 잡티 제거: 얼굴 중앙 열(±34% 폭)·중앙 행만 유지
            rb0 = bbox_of(reg)
            ccx = (rb0[0] + rb0[2]) / 2.0; rw = rb0[2] - rb0[0]; rh = rb0[3] - rb0[1]
            comps, lab = components(m, minarea=1)
            if comps:
                main = max(comps, key=lambda cc: cc['area'])
                keep = np.zeros_like(m)
                for cc in comps:
                    if cc['area'] >= main['area'] * 0.12:
                        keep |= (lab == cc['lab'])
                m = keep
            m[:, :int(ccx - rw * 0.36)] = False
            m[:, int(ccx + rw * 0.36) + 1:] = False
            m[:int(rb0[3] - rh * 0.80)] = False
            if key == 'nose':
                m[:, :int(ccx - rw * 0.18)] = False
                m[:, int(ccx + rw * 0.18) + 1:] = False
                m[:int(rb0[3] - rh * 0.42)] = False
            info['cells'].append((cells[i], m))
        out[key] = info
    return out

def extract_hair_parts():
    im = load('custom_hair_16_colors_8.png')
    col_x = [150, 420, 700, 985]; cw = 225
    row_y = [20, 198, 356, 518]; ch = 170
    parts = []
    for r in range(4):
        for c in range(4):
            ya = row_y[r]
            cell = im[ya:ya + ch, col_x[c]:col_x[c] + cw]
            m = remove_bg(cell, tol=40, fringe=68)
            R, G, B = cell[:, :, 0], cell[:, :, 1], cell[:, :, 2]
            skin = (R > 190) & (G > 0.72 * R) & (B > 0.5 * R) & (R - B > 18)
            mx = np.maximum(np.maximum(R, G), B); mn = np.minimum(np.minimum(R, G), B)
            white = (mn > 145) & ((mx - mn) < 38)
            hair = m & ~skin & ~white
            reg, _ = face_region(cell)
            if reg is not None:
                band = dil(reg, 5) & ~ero(reg, 4)
                ys = np.where(reg.any(axis=1))[0]; ytop, ybot = ys.min(), ys.max()
                brow = ytop + (ybot - ytop) * 0.42
                yy = np.arange(cell.shape[0])[:, None]
                hair &= ~(band & (yy > brow))
                hair &= ~(dil(reg, 1) & skin)   # 턱·목 피부 조각 제거
                hair = hair & ~(dil(reg, 1) & (yy > ytop + (ybot - ytop) * 0.55) & (mn > 120) & ((mx - mn) < 60))
            comps, lab = components(hair, minarea=1)
            if comps:
                main = max(comps, key=lambda cc: cc['area'])
                keep = np.zeros_like(hair)
                for cc in comps:
                    if cc['area'] < 120: continue
                    if cc['area'] < main['area'] * 0.12: continue
                    # 라벨 문자(왼쪽 여백) 제외: 주 덩어리와 가로 범위 겹침 30% 이상
                    ov = min(cc['x1'], main['x1']) - max(cc['x0'], main['x0'])
                    if ov < (cc['x1'] - cc['x0']) * 0.30: continue
                    keep |= (lab == cc['lab'])
                hair = keep
            rb = bbox_of(reg) if reg is not None else None
            # 14f: 얼굴 타원 좌우 바깥의 작은 피부 덩어리(귀) 둘레 3px 제거 — 귀의 어두운 외곽선이 머리카락으로 섞여
            #      얼굴 옆에 고리 모양으로 남던 것 정리 (긴 머리 스타일의 두꺼운 머리결은 그대로 유지)
            if rb is not None:
                brow_e = rb[1] + (rb[3] - rb[1]) * 0.42
                ccomps, clab = components(skin, minarea=40)
                ear = np.zeros_like(hair)
                for cc in ccomps:
                    if cc['area'] > 600 or cc['y0'] < brow_e: continue
                    if cc['x1'] <= rb[0] + 4 or cc['x0'] >= rb[2] - 4:
                        ear |= (clab == cc['lab'])
                if ear.any(): hair &= ~dil(ear, 3)
                comps2, lab2 = components(hair, minarea=1)
                if comps2:
                    main2 = max(comps2, key=lambda cc: cc['area'])
                    keep2 = np.zeros_like(hair)
                    for cc in comps2:
                        if cc['area'] < max(30, main2['area'] * 0.02): continue
                        keep2 |= (lab2 == cc['lab'])
                    hair = keep2
            parts.append({'rgb': cell, 'mask': hair,
                          'reg_cx': (rb[0] + rb[2]) / 2.0 if rb else 0, 'reg_bot': float(rb[3]) if rb else 0,
                          'reg_w': float(rb[2] - rb[0]) if rb else 1})
    return parts

def build_parts_assets(poses, feats, hairs):
    """마커색 파츠를 게임 스케일로 다운스케일해 저장 + 앵커 메타 반환"""
    earW_game = float(np.mean([p['earW'] for p in poses[:3]]))     # 귀 포함 얼굴 폭 (공격 포즈 제외)
    ovalW_game = float(np.mean([p['ovalW'] for p in poses[:3]]))   # 귀 제외 얼굴 타원 폭
    meta = {'faceW': ovalW_game, 'earW': earW_game, 'eyes': [], 'nose': [], 'mouth': [], 'hair': []}
    fw = earW_game

    def emit(key, idx, rgb, mask, reg_cx, reg_bot, reg_w, marker_fn, base_w=None):
        s = (base_w if base_w is not None else fw * 0.88) / reg_w
        bb = bbox_of(mask)
        if bb is None:
            meta[key].append({'src': None, 'w': 0, 'h': 0, 'dx': 0, 'dy': 0}); return
        x0, y0, x1, y1 = bb
        sub_rgb = rgb[y0:y1, x0:x1].copy(); sub_m = mask[y0:y1, x0:x1]
        sub_rgb = marker_fn(sub_rgb, sub_m, x0, y0)
        ow = max(1, int(round((x1 - x0) * s))); oh = max(1, int(round((y1 - y0) * s)))
        R, A = nearest_downscale(sub_rgb, sub_m.astype(np.float32), ow, oh)
        am = A > 0.34
        rgba = np.zeros((oh, ow, 4), np.uint8)
        rgba[:, :, :3] = np.clip(R, 0, 255).astype(np.uint8)
        rgba[:, :, 3] = np.where(am, 255, 0)
        rgba, tx, ty = trim_rgba(rgba)
        if rgba.shape[1] == 0:
            meta[key].append({'src': None, 'w': 0, 'h': 0, 'dx': 0, 'dy': 0}); return
        # 앵커: 얼굴 중심(x=0), 턱(reg_bot, y=0) 기준 상대 위치
        dx = (x0 + tx) * s - reg_cx * s
        dy = (y0 + ty) * s - reg_bot * s
        fn = f'{key}_{idx + 1}.png'
        save_png(rgba, os.path.join(OUT, 'sprites', 'player', fn))
        meta[key].append({'src': f'assets/sprites/player/{fn}', 'w': int(rgba.shape[1]), 'h': int(rgba.shape[0]), 'dx': round(dx, 2), 'dy': round(dy, 2)})

    def eyes_marker(rgb, m, ox, oy):
        out = rgb.copy()
        for (y, x) in zip(*np.where(m)):
            r, g, b = rgb[y, x]
            if min(r, g, b) > 165:  # 흰자·하이라이트 유지
                out[y, x] = (250, 250, 250); continue
            gy = y + oy
            out[y, x] = M_BROW if gy < 24 else M_IRIS
        return out

    def nose_marker(rgb, m, ox, oy):
        return rgb.copy()   # 코는 원본 피부 음영색 유지

    def mouth_marker(rgb, m, ox, oy):
        out = rgb.copy()
        for (y, x) in zip(*np.where(m)):
            r, g, b = rgb[y, x]
            if min(r, g, b) > 185:
                out[y, x] = (250, 250, 250)          # 치아 유지
            elif (r - g) > 45:
                out[y, x] = M_LIP                    # 입술/혀
            else:
                out[y, x] = M_LIPLINE                # 입선(입술색 어둡게 치환)
        return out

    h_lums = []
    for hp in hairs:
        h_lums.append(hp['rgb'][hp['mask']] @ np.array([0.3, 0.6, 0.1], np.float32))
    all_l = np.concatenate(h_lums)
    qs = np.quantile(all_l, [0.28, 0.62, 0.86])
    def hair_marker(rgb, m, ox, oy):
        out = rgb.copy()
        L = rgb @ np.array([0.3, 0.6, 0.1], np.float32)
        for (y, x) in zip(*np.where(m)):
            l = L[y, x]
            k = 0 if l < qs[0] else 1 if l < qs[1] else 2 if l < qs[2] else 3
            out[y, x] = M_HAIR[k]
        return out

    for i, (rgb, m) in enumerate(feats['eyes']['cells']):
        emit('eyes', i, rgb, m, feats['eyes']['reg_cx'], feats['eyes']['reg_bot'], feats['eyes']['reg_w'], eyes_marker)
    for i, (rgb, m) in enumerate(feats['nose']['cells']):
        emit('nose', i, rgb, m, feats['nose']['reg_cx'], feats['nose']['reg_bot'], feats['nose']['reg_w'], nose_marker)
    for i, (rgb, m) in enumerate(feats['mouth']['cells']):
        emit('mouth', i, rgb, m, feats['mouth']['reg_cx'], feats['mouth']['reg_bot'], feats['mouth']['reg_w'], mouth_marker)
    for i, hp in enumerate(hairs):
        emit('hair', i, hp['rgb'], hp['mask'], hp['reg_cx'], hp['reg_bot'], hp['reg_w'], hair_marker, base_w=ovalW_game)
    return meta, fw

# ---------------------------------------------------------------- sprites (NPC, slimes)
def build_npc_sprites():
    """NPC 5인 + 스누즈 3포즈 + 경호원 → 게임 스케일(높이 48) 스프라이트"""
    out = {}
    # NPC 5 (브론·마커스·실비아·알데릭·스누즈 순서)
    src = load('npc_5_exact_base_grid_v2.png')
    mask = remove_bg(src, tol=40, fringe=72)
    cols = [(102, 286), (336, 532), (572, 764), (812, 1010), (1038, 1240)]
    names = ['bron', 'marcus', 'sylvia', 'alderic', 'snooze_stand']
    y0, y1 = 185, 602
    for (x0, x1), nm in zip(cols, names):
        rgba, ax = _slice_char(src, mask, x0, x1, y0, y1, H_TGT, 56)
        save_optimized_png(rgba, os.path.join(OUT, 'sprites', nm + '.png'))
        out[nm] = {'src': f'assets/sprites/{nm}.png', 'w': int(rgba.shape[1]), 'h': int(rgba.shape[0]), 'ax': round(ax, 2), 'ay': int(rgba.shape[0])}
    # 스누즈 앉기/중간 (npc_snooze_sit_stand_motion.png: 1번=서기(동일), 2번=일어나는 중, 3번=앉기)
    sm = load('npc_snooze_sit_stand_motion.png')
    smask = remove_bg(sm, tol=40, fringe=72)
    for nm, (x0, x1), hgt in [('snooze_mid', (88, 406), H_TGT), ('snooze_sit', (524, 832), H_TGT * 0.80)]:
        yy = smask[:, x0:x1].any(axis=1); ys = np.where(yy)[0]
        rgba, ax = _slice_char(sm, smask, x0, x1, int(ys.min()) - 2, int(ys.max()) + 3, hgt, 56)
        save_optimized_png(rgba, os.path.join(OUT, 'sprites', nm + '.png'))
        out[nm] = {'src': f'assets/sprites/{nm}.png', 'w': int(rgba.shape[1]), 'h': int(rgba.shape[0]), 'ax': round(ax, 2), 'ay': int(rgba.shape[0])}
    # 경호원
    gs = load('npc_guard_sprite.png'); gmask = remove_bg(gs, tol=40, fringe=72)
    rgba, ax = _slice_char(gs, gmask, 524, 756, 150, 602, H_TGT, 56)
    save_optimized_png(rgba, os.path.join(OUT, 'sprites', 'guard.png'))
    out['guard'] = {'src': 'assets/sprites/guard.png', 'w': int(rgba.shape[1]), 'h': int(rgba.shape[0]), 'ax': round(ax, 2), 'ay': int(rgba.shape[0])}
    return out

def _slice_char(src, mask, x0, x1, y0, y1, target_h, ncolors):
    sub = src[y0:y1, x0:x1]; sm = mask[y0:y1, x0:x1]
    ys, xs = np.where(sm)
    bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    k = target_h / (by1 - by0)
    rgb = sub[by0:by1, bx0:bx1]; a = sm[by0:by1, bx0:bx1].astype(np.float32)
    rgba = pixelize(rgb, a, a.shape[1] * k, a.shape[0] * k, ncolors=ncolors)
    fr = rgba.shape[0] - max(2, int(rgba.shape[0] * 0.12))
    fxs = np.where(rgba[fr:, :, 3] > 0)[1]
    ax = float(fxs.mean()) if len(fxs) else rgba.shape[1] / 2
    return rgba, ax

def build_slime_sprites():
    """애니메이션 시트 4행×4열(Idle/Jump/Attack/Hurt) — 그린/옐로우/레드/킹"""
    im = load('monsters_slimes_animations_sheet.png')
    mask = remove_bg(im, tol=36, fringe=64)
    rows = [('green', 48, 176, 16.0), ('yellow', 209, 347, 19.0), ('red', 382, 511, 20.0), ('king', 529, 721, 56.0)]
    col_bands = [(100, 320), (400, 650), (690, 990), (1020, 1260)]
    meta = {'green': [], 'yellow': [], 'red': [], 'king': []}
    for ri, (nm, ya, yb, target_h) in enumerate(rows):
        # 프레임별 몸통(주요 컴포넌트) 중심·하단 찾기
        frames = []
        for ci, (xa, xb) in enumerate(col_bands):
            sub = im[ya:yb, xa:xb]; sm = mask[ya:yb, xa:xb]
            comps, lab = components(sm, minarea=30)
            if not comps: frames.append(None); continue
            main = max(comps, key=lambda cc: cc['area'])
            cx = (main['x0'] + main['x1']) / 2.0
            body_h = main['y1'] - main['y0']
            frames.append({'sub': sub, 'sm': sm, 'cx': cx, 'body_h': body_h, 'bb': (0, 0, sm.shape[1], sm.shape[0])})
        k = target_h / frames[0]['body_h']
        # 베이스라인: 몸통 하단 (프레임 공통) — main y1
        bottoms = []
        for ci, (xa, xb) in enumerate(col_bands):
            sub = im[ya:yb, xa:xb]; sm = mask[ya:yb, xa:xb]
            comps, lab = components(sm, minarea=30)
            main = max(comps, key=lambda cc: cc['area'])
            bottoms.append(main['y1'])
        base_y = int(round(np.median(bottoms)))
        for ci, fr in enumerate(frames):
            xa, xb = col_bands[ci]
            sub_all = im[ya:yb, xa:xb]; sm_all = mask[ya:yb, xa:xb]
            bottom = bottoms[ci]
            # 앵커 cx 기준 대칭 확장, 위로는 내용 전체 포함
            bb = bbox_of(sm_all)
            half = max(fr['cx'] - bb[0], bb[2] - fr['cx'])
            top = bb[1]
            H = max(bottom - top, int(round(base_y - top)))
            # 박스를 [cx-half, cx+half] × [bottom-H, bottom] 로 자른다
            x0f = fr['cx'] - half; x1f = fr['cx'] + half
            y0f = bottom - H; y1f = bottom
            if x0f < 0 or y0f < 0:
                pad = int(max(0, -x0f) + max(0, -y0f) + 2)
                sub_all = np.pad(sub_all, ((pad, pad), (pad, pad), (0, 0)), mode='edge')
                sm_all = np.pad(sm_all, ((pad, pad), (pad, pad)), mode='constant')
                x0f += pad; x1f += pad; y0f += pad; y1f += pad
            rgb = sub_all[int(y0f):int(round(y1f)), int(x0f):int(round(x1f))]
            a = sm_all[int(y0f):int(round(y1f)), int(x0f):int(round(x1f))].astype(np.float32)
            ow = max(1, int(round(rgb.shape[1] * k))); oh = max(1, int(round(rgb.shape[0] * k)))
            rgba = pixelize(rgb, a, ow, oh, ncolors=36)
            # 투명 여백 트림 (앵커 보정)
            rgba_t, tx, ty = trim_rgba(rgba)
            ax = (x1f - x0f) / 2.0 * k - tx
            ay = rgba.shape[0] - ty
            fn = f'slime_{nm}_{ci}.png'
            save_optimized_png(rgba_t, os.path.join(OUT, 'sprites', fn))
            meta[nm].append({'src': f'assets/sprites/{fn}', 'w': int(rgba_t.shape[1]), 'h': int(rgba_t.shape[0]), 'ax': round(ax, 2), 'ay': round(ay, 2)})
    return meta

# ---------------------------------------------------------------- portraits / bg
PORTRAITS = {
    'bron': 'npc_bron_stardew_clean.png', 'marcus': 'npc_marcus_stardew_clean.png',
    'sylvia': 'npc_sylvia_stardew_clean.png', 'alderic': 'npc_alderic_stardew_clean.png',
    'snooze': 'npc_snooze_stardew_clean.png', 'guard': 'npc_guard_portrait.png',
}

def build_portraits():
    meta = {}
    for key, fn in PORTRAITS.items():
        im = load(fn)
        m = remove_bg(im, tol=34, fringe=60)
        # 3:4 크롭 (가로 768, 세로 1023) — 얼굴 중심
        h, w = m.shape
        # 인물(불투명) 중심 x 로 크롭 중심
        ys, xs = np.where(m)
        cx = (xs.min() + xs.max()) / 2.0
        cw, chh = 768, 1023
        x0 = int(round(cx - cw / 2)); x0 = max(0, min(w - cw, x0)); y0 = 0
        sub = im[y0:y0 + chh, x0:x0 + cw]; sm = m[y0:y0 + chh, x0:x0 + cw]
        rgba = np.zeros((chh, cw, 4), np.uint8)
        rgba[:, :, :3] = np.clip(sub, 0, 255).astype(np.uint8)
        rgba[:, :, 3] = np.where(sm, 255, 0)
        img = Image.fromarray(rgba, 'RGBA').resize((256, 341), Image.Resampling.NEAREST)
        arr = np.array(img)
        # 팔레트 양자화(디더 없음) — 픽셀 블록 유지
        am = arr[:, :, 3] > 0
        q = quantize_to_palette(arr[:, :, :3].astype(np.float32), am, 96)
        arr[:, :, :3] = q
        out = os.path.join(OUT, 'portraits', key + '.png')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        Image.fromarray(arr, 'RGBA').save(out, optimize=True)
        meta[key] = {'src': f'assets/portraits/{key}.png', 'w': 256, 'h': 341}
    return meta

BG_FLOOR = {'village': 688, 'meadow': 682, 'cave': 606}
BG_SRC = {'village': 'bg_village_pixel.png', 'meadow': 'bg_meadow_pixel.png', 'cave': 'bg_boss_cave_pixel.png'}

def build_backgrounds():
    meta = {}
    for key, fn in BG_SRC.items():
        img = Image.open(os.path.join(ART, fn)).convert('RGB')
        img2 = img.resize((672, 378), Image.Resampling.NEAREST)
        q = img2.quantize(colors=255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        out = os.path.join(OUT, 'bg', key + '.png')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        q.save(out, optimize=True)
        fy = BG_FLOOR[key] / 2.0   # 672×378 기준 바닥선
        meta[key] = {'src': f'assets/bg/{key}.png', 'w': 672, 'h': 378, 'floorY': fy}
        print('bg', key, os.path.getsize(out) // 1024, 'KB')
    return meta

def build_audio():
    os.makedirs(os.path.join(OUT, 'audio'), exist_ok=True)
    shutil.copyfile(os.path.join(ART, 'bgm_green_spring_village.mp3'), os.path.join(OUT, 'audio', 'bgm_green_spring_village.mp3'))
    shutil.copyfile(os.path.join(ART, 'bgm_king_slime_boss.mp3'), os.path.join(OUT, 'audio', 'bgm_king_slime_boss.mp3'))
    return {
        'village': {'src': 'assets/audio/bgm_green_spring_village.mp3'},
        'boss': {'src': 'assets/audio/bgm_king_slime_boss.mp3'},
    }

# ---------------------------------------------------------------- main
def main():
    os.makedirs(OUT, exist_ok=True)
    # 1) 플레이어 기본 몸 4포즈
    poses = build_player_base()
    pose_meta = []
    for i, p in enumerate(poses):
        fn = f'base_{i}.png'
        save_png(p['rgba'], os.path.join(OUT, 'sprites', 'player', fn))
        pose_meta.append({'src': f'assets/sprites/player/{fn}', 'w': p['w'], 'h': p['h'], 'ax': p['ax'], 'ay': p['ay'],
                          'face': p['face'], 'faceBox': p['faceBox'], 'earW': p['earW'], 'ovalW': p['ovalW']})
    # 2) 커마 파츠
    feats = extract_face_features()
    hairs = extract_hair_parts()
    part_meta, fw = build_parts_assets(poses, feats, hairs)
    # 3) NPC
    npc = build_npc_sprites()
    # 4) 슬라임
    slimes = build_slime_sprites()
    # 5) 초상화
    portraits = build_portraits()
    # 6) 배경
    bgs = build_backgrounds()
    # 7) 오디오
    audio = build_audio()

    data = {
        'VERSION': '0.3v',
        'assetsBase': 'assets/',
        'look': {
            'eyes': part_meta['eyes'], 'nose': part_meta['nose'], 'mouth': part_meta['mouth'], 'hair': part_meta['hair'],
            'poses': pose_meta, 'faceW': fw,
            'colors': {
                'eye': EYE_COLORS, 'brow': BROW_COLORS, 'lip': LIP_COLORS,
                'hair': [shade_set(h) for h in HAIR_SWATCH], 'hairSwatch': HAIR_SWATCH,
            },
            'counts': {'eyes': 8, 'nose': 8, 'mouth': 8, 'hair': 16, 'eyeColor': 8, 'browColor': 8, 'lipColor': 8, 'hairColor': 8},
            'defaults': {'eyes': 1, 'nose': 1, 'mouth': 2, 'hair': 1, 'eyeColor': 2, 'browColor': 2, 'lipColor': 1, 'hairColor': 3},
            'markers': {'brow': list(M_BROW), 'iris': list(M_IRIS), 'lip': list(M_LIP), 'lipLine': list(M_LIPLINE), 'hair': [list(x) for x in M_HAIR]},
        },
        'npcs': npc,
        'npcPortrait': {'weapon': 'marcus', 'smith': 'bron', 'loot': 'alderic', 'potion': 'sylvia', 'guard': 'guard', 'snooze': 'snooze', 'villager': 'alderic', 'traveler': 'marcus'},
        'npcSprite': {'weapon': 'marcus', 'smith': 'bron', 'loot': 'alderic', 'potion': 'sylvia', 'guard': 'guard', 'snooze': 'snooze', 'villager': 'alderic', 'traveler': 'marcus'},
        'slimes': slimes,
        'portraits': portraits,
        'bg': bgs,
        'audio': audio,
    }
    js = '/* 자동 생성: tools/build_assets_r14.py — 모험의 숲 RPG 0.3v 에셋 메타데이터 */\n'
    js += '(function (global) {\n  global.SL = global.SL || {};\n  global.SL.R14 = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n})(window);\n'
    with open(os.path.join(REPO, 'js', 'r14_data.js'), 'w', encoding='utf-8') as f:
        f.write(js)
    print('poses', [(p['w'], p['h'], p['ax'], p['face']) for p in pose_meta])
    print('faceW', fw)
    for k in ['eyes', 'nose', 'mouth', 'hair']:
        print(k, [(m['w'], m['h'], m['dx'], m['dy']) for m in part_meta[k]])
    print('npcs', {k: (v['w'], v['h'], v['ax']) for k, v in npc.items()})
    print('slimes', {k: [(m['w'], m['h'], m['ax'], m['ay']) for m in v] for k, v in slimes.items()})

if __name__ == '__main__':
    main()
