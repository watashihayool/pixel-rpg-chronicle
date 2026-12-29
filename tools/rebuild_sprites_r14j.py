#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
모험의 숲 RPG 0.3v — 라운드 14j (2026-12-29)
  사용자가 「굳」으로 확정한 3개 시안을 remove_bg → _slice_char/동일 픽셀 파이프라인으로 그대로 추출한다.
   1) player_equipped_4motions_preview.png  → 풀장착 플레이어 4모션 (assets/sprites/player/equip_idle|walk|run|attack.png, 높이 48px)
   2) npc_5_front_distinct_poses_preview.png → 정면 NPC 5인 (bron·marcus·sylvia·alderic·snooze_stand.png, 높이 48px)
   3) village_3_shops_matched_pixel_preview.png → 마을 상점 건물 3채 (assets/sprites/buildings/shop_forge|potion|loot.png, 동일 스케일 K=0.32 → 높이 92~102px)

  · 절대 평면 단색 ASCII/수제 도트로 다시 그리지 않는다 — 시안의 따뜻한 갈색 외곽선·부드러운 명암·팔레트를 100% 보존.
  · 캐릭터(플레이어 4모션 + NPC 5인)는 모두 높이 48px, 동일 1px 외곽선 밀도 (기존 NPC 파이프라인 remove_bg tol=40 fringe=72 → pixelize ncolors=56).
  · 건물 3채는 한 번의 공통 배율(0.32)로 슬라이스해 세 건물의 픽셀 굵기가 서로 같고, 48px 캐릭터가 문 앞에 섰을 때 자연스러운 비례(92~102px)가 되게 한다.
    대장간 연기(기둥 위 y<249)는 잘라내고, 바닥선(NPC 발 라인 GY)은 base 중심(ax)으로 NPC 바로 뒤에 정렬한다.
  · snooze_sit / snooze_mid / guard.png 는 기존 파일 그대로 (1-1 포탈 기능 유지).
"""
import os, sys, json, re
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
ART = os.environ.get('ART_CONCEPTS', '/workspace/work/art_concepts')
SPR = os.path.join(REPO, 'assets', 'sprites')
OUT_PLAYER = os.path.join(SPR, 'player')
OUT_BLD = os.path.join(SPR, 'buildings')
DATA_JS = os.path.join(REPO, 'js', 'r14_data.js')

sys.path.insert(0, HERE)
import build_assets_r14 as B

H_TGT = 48.0
NCOLORS = 56
BLD_K = 0.32          # 건물 공통 배율: 318→102(대장간) · 293→94(물약) · 288→92(전리품)
BLD_NCOLORS = 64
BLD_ALPHA = 0.44

SRC_PLAYER = 'player_equipped_4motions_preview.png'
SRC_NPC = 'npc_5_front_distinct_poses_preview.png'
SRC_BLD = 'village_3_shops_matched_pixel_preview.png'


def _load(name):
    return np.array(Image.open(os.path.join(ART, name)).convert('RGB')).astype(np.float32)


def head_anchor(rgba):
    """머리 실루엣(rows 3~13) 중심 x — 좌우 반전·포즈 전환 시 몸통 축이 튀지 않는 앵커."""
    op = rgba[:, :, 3] > 0
    mids = []
    for y in range(3, min(14, op.shape[0])):
        if op[y].any():
            q = np.where(op[y])[0]
            mids.append((q.min() + q.max()) / 2.0)
    return float(np.median(mids)) if mids else rgba.shape[1] / 2.0


def slice_char(src, mask, x0, x1, y0, y1, target_h=H_TGT, ncolors=NCOLORS):
    sub = src[y0:y1, x0:x1]
    sm = mask[y0:y1, x0:x1]
    ys, xs = np.where(sm)
    bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    k = target_h / (by1 - by0)
    rgb = sub[by0:by1, bx0:bx1]
    a = sm[by0:by1, bx0:bx1].astype(np.float32)
    rgba = B.pixelize(rgb, a, (bx1 - bx0) * k, (by1 - by0) * k, ncolors=ncolors)
    return rgba


def slice_char_scaled(src, mask, x0, x1, y0, y1, k, canvas_h, ncolors=NCOLORS):
    """공통 배율 k 로 슬라이스하고 canvas_h 행 캔버스 위쪽 정렬(머리 꼭대기 = 0행)로 패딩.
    시안 4포즈는 머리(안전모) 크기가 소스에서 172~173px 로 동일하고 다리 자세 때문에 bbox 높이만 다르다(406 vs 384).
    → 포즈마다 48px 로 늘이면 달리기/공격 포즈만 캐릭터가 6% 커지므로, 공통 배율로 잘라 머리 높이를 4포즈 모두 일치시킨다."""
    sub = src[y0:y1, x0:x1]
    sm = mask[y0:y1, x0:x1]
    ys, xs = np.where(sm)
    bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    rgb = sub[by0:by1, bx0:bx1]
    a = sm[by0:by1, bx0:bx1].astype(np.float32)
    cut = B.pixelize(rgb, a, (bx1 - bx0) * k, (by1 - by0) * k, ncolors=ncolors)
    h, w = cut.shape[:2]
    if h < canvas_h:
        out = np.zeros((canvas_h, w, 4), np.uint8)
        out[:h] = cut
        cut = out
    return cut


def save_rgba(rgba, path):
    """RGBA PNG 그대로 저장 — 팔레트 병합(FASTOCTREE) 없이 슬라이스된 56/64색 명암을 100% 보존."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(path, optimize=True)


def slice_building(src, mask, x0, x1, y0, y1):
    sub = src[y0:y1, x0:x1]
    sm = mask[y0:y1, x0:x1]
    ys, xs = np.where(sm)
    bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    w = int(round((bx1 - bx0) * BLD_K))
    h = int(round((by1 - by0) * BLD_K))
    rgb = sub[by0:by1, bx0:bx1]
    a = sm[by0:by1, bx0:bx1].astype(np.float32)
    rgba = B.pixelize(rgb, a, w, h, ncolors=BLD_NCOLORS, alpha_thr=BLD_ALPHA)
    return rgba


def main():
    os.makedirs(OUT_PLAYER, exist_ok=True)
    os.makedirs(OUT_BLD, exist_ok=True)

    # ---------------- 1) 풀장착 플레이어 4모션 ----------------
    src = _load(SRC_PLAYER)
    mask = B.remove_bg(src, tol=40, fringe=72)
    # (키, x0, x1, y0, y1) — 시안 4포즈의 연결 성분 bbox 기준 창
    POSES = [('idle', 80, 320, 180, 600), ('walk', 345, 610, 180, 600),
             ('run', 630, 935, 170, 570), ('attack', 955, 1290, 200, 600)]
    # 4포즈 공통 배율: 가장 큰 bbox 높이(서기/걷기 406px) → 48행. 머리 크기는 4포즈 모두 동일(48px 캔버스 위쪽 정렬).
    hs = []
    for nm, x0, x1, y0, y1 in POSES:
        ys, xs = np.where(mask[y0:y1, x0:x1])
        hs.append(int(ys.max() - ys.min() + 1))
    k_common = H_TGT / float(max(hs))
    print('player common scale k=%.6f (bbox heights %s)' % (k_common, hs))
    equip = {}
    for nm, x0, x1, y0, y1 in POSES:
        rgba = slice_char_scaled(src, mask, x0, x1, y0, y1, k_common, int(H_TGT))
        ax = head_anchor(rgba)
        save_rgba(rgba, os.path.join(OUT_PLAYER, 'equip_%s.png' % nm))
        equip[nm] = {'src': 'assets/sprites/player/equip_%s.png' % nm, 'w': int(rgba.shape[1]), 'h': int(rgba.shape[0]),
                     'ax': round(ax, 2), 'ay': int(rgba.shape[0])}
        op = rgba[:, :, 3] > 0
        print('equip_%-6s %2dx%2d ax=%.2f colors=%d opaque=%d' % (nm, rgba.shape[1], rgba.shape[0], ax,
              len(set(map(tuple, rgba[op][:, :3].tolist()))), int(op.sum())))

    # ---------------- 2) 정면 NPC 5인 ----------------
    src = _load(SRC_NPC)
    mask = B.remove_bg(src, tol=40, fringe=72)
    NPCS = [('bron', 60, 320, 185, 605), ('marcus', 330, 560, 185, 605), ('sylvia', 570, 775, 185, 605),
            ('alderic', 808, 1015, 185, 605), ('snooze_stand', 1032, 1280, 185, 605)]
    npcs_meta = {}
    for nm, x0, x1, y0, y1 in NPCS:
        rgba = slice_char(src, mask, x0, x1, y0, y1)
        ax = head_anchor(rgba)
        save_rgba(rgba, os.path.join(SPR, nm + '.png'))
        npcs_meta[nm] = {'src': 'assets/sprites/%s.png' % nm, 'w': int(rgba.shape[1]), 'h': int(rgba.shape[0]),
                         'ax': round(ax, 2), 'ay': int(rgba.shape[0])}
        op = rgba[:, :, 3] > 0
        print('%-12s %2dx%2d ax=%.2f colors=%d opaque=%d' % (nm, rgba.shape[1], rgba.shape[0], ax,
              len(set(map(tuple, rgba[op][:, :3].tolist()))), int(op.sum())))

    # ---------------- 3) 마을 상점 건물 3채 ----------------
    src = _load(SRC_BLD)
    mask = B.remove_bg(src, tol=40, fringe=72)
    # 대장간 연기 정리: 굴뚝 꼭대기(y≈249) 위의 연기 성분 제거
    mask[:249, 40:480] = False
    BLDS = [('shop_forge', 40, 480, 249, 600), ('shop_potion', 480, 890, 240, 600), ('shop_loot', 880, 1310, 240, 600)]
    bld_meta = {}
    for nm, x0, x1, y0, y1 in BLDS:
        rgba = slice_building(src, mask, x0, x1, y0, y1)
        op = rgba[:, :, 3] > 0
        bot = op[-6:]
        bx = np.where(bot.any(axis=0))[0]
        ax = float((bx.min() + bx.max()) / 2.0) if len(bx) else rgba.shape[1] / 2.0
        save_rgba(rgba, os.path.join(OUT_BLD, nm + '.png'))
        bld_meta[nm] = {'src': 'assets/sprites/buildings/%s.png' % nm, 'w': int(rgba.shape[1]), 'h': int(rgba.shape[0]),
                        'ax': round(ax, 2), 'ay': int(rgba.shape[0])}
        print('%-12s %3dx%3d ax=%.2f colors=%d opaque=%d' % (nm, rgba.shape[1], rgba.shape[0], ax,
              len(set(map(tuple, rgba[op][:, :3].tolist()))), int(op.sum())))

    # ---------------- 4) r14_data.js 갱신 ----------------
    txt = open(DATA_JS, encoding='utf-8').read()
    m = re.search(r'global\.SL\.R14 = (\{.*\});\n\}\)\(window\);', txt, re.S)
    if not m:
        m = re.search(r'global\.SL\.R14 = (\{.*\});\s*\}\)\(window\);', txt, re.S)
    data = json.loads(m.group(1))
    data['npcs'].update(npcs_meta)
    data['equip'] = equip
    data['buildings'] = bld_meta
    # 키 순서 정리: 기존 키 순서 유지 + equip/buildings 는 npcs 뒤에
    js = '/* 자동 생성: tools/rebuild_sprites_r14j.py — 모험의 숲 RPG 0.3v 에셋 메타데이터 (풀장착 4모션·정면 NPC 5인·상점 건물 3채) */\n'
    js += '(function (global) {\n  global.SL = global.SL || {};\n  global.SL.R14 = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n})(window);\n'
    open(DATA_JS, 'w', encoding='utf-8').write(js)
    print('updated', DATA_JS)


if __name__ == '__main__':
    main()
