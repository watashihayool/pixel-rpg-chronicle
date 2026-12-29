#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
모험의 숲 RPG 0.3v — 라운드 14i (2026-12-29)
  확정 시안 npc_lineup_with_bald_player_preview.png 의 4번째 캐릭터(민머리·점 눈·흰 메리아스·파란 줄무늬 반바지)를
  NPC(bron/alderic/sylvia/snooze/guard)와 동일한 파이프라인(remove_bg tol=40 fringe=72 → _slice_char H=48 ncolors=56)으로
  그대로 추출·48px 슬라이스한다.

  · base_0.png  : 확정 시안 4번째 캐릭터 직접 크롭 (원본 점 눈·따뜻한 음영·외곽선 100% 보존, 얼굴 레이어 덧그림 없음)
  · base_1.png  : images --edit 로 확정 캐릭터를 참조해 만든 walk1 (오른발 앞) → 48px 슬라이스
  · base_2.png  : walk1 원본의 좌/우 다리를 고해상도에서 교차 배치한 반대 발 앞(walk2) → 48px 슬라이스
                  (AI 재생성으로 발 위치가 고정되지 않아, 같은 픽셀 아트의 다리 클러스터를 교차시켜 반대 발 앞을 보장)
  · base_3.png  : images --edit 로 확정 캐릭터를 참조해 만든 attack(오른팔 뻗기·양다리 벌림) → 48px 슬라이스

  · 커스터마이징 UI/기능은 비활성화(사용자 지시 #33761): 얼굴·머리카락 파츠 레이어는 렌더하지 않는다.
  · 보호구 4종(안전모·조끼·바지·운동화) 좌표, 손 소켓, 얼굴 메타를 새 48px 4포즈 실루엣에서 자동 계산한다.
"""
import os, sys, json, re, shutil
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
ART = os.environ.get('ART_CONCEPTS', '/workspace/work/art_concepts')
OUT = os.path.join(REPO, 'assets', 'sprites', 'player')
SRC = os.path.join(HERE, 'r14i_src')
DATA_JS = os.path.join(REPO, 'js', 'r14_data.js')

sys.path.insert(0, HERE)
import build_assets_r14 as B

H_TGT = 48.0
NCOLORS = 56
SOURCE_LINEUP = os.path.join(ART, 'npc_lineup_with_bald_player_preview.png')
SOURCE_3POSE = os.path.join(ART, 'player_approved_3poses_v2.png')


def ensure_src():
    os.makedirs(SRC, exist_ok=True)
    # 확정 시안에서 4번째 캐릭터 주변 크롭(재현용)
    lineup = Image.open(SOURCE_LINEUP).convert('RGB')
    lineup.crop((790, 190, 1005, 610)).save(os.path.join(SRC, 'approved_lineup4_crop.png'))
    shutil.copyfile(SOURCE_3POSE, os.path.join(SRC, 'player_approved_3poses_v2.png'))


def extract_base0():
    src = np.array(Image.open(SOURCE_LINEUP).convert('RGB')).astype(np.float32)
    mask = B.remove_bg(src, tol=40, fringe=72)
    rgba, ax = B._slice_char(src, mask, 800, 1000, 190, 610, H_TGT, NCOLORS)
    return rgba, float(ax)


def extract_3pose_guides():
    src = np.array(Image.open(SOURCE_3POSE).convert('RGB')).astype(np.float32)
    # pose1 구역에서 다리 클러스터를 좌우 교차 배치 (walk2 반대 발 앞)
    #   뒷다리(원 왼쪽 클러스터) → +20px , 앞다리(원 오른쪽 클러스터) → -25px
    bg = np.array([202, 215, 197], np.float32)
    m = np.abs(src - bg).sum(axis=2) > 34
    Y0, Y1, X0, X1 = 590, 672, 150, 410
    maskL = np.zeros((Y1 - Y0, X1 - X0), bool)
    maskR = np.zeros_like(maskL)
    for y in range(Y0, Y1):
        for x in range(X0, X1):
            if m[y, x]:
                if x < 260:
                    maskL[y - Y0, x - X0] = True
                else:
                    maskR[y - Y0, x - X0] = True
    walk2 = src.copy()
    walk2[Y0:Y1, X0:X1] = bg

    def paste(mask, dx):
        h, w = mask.shape
        for y in range(h):
            for x in range(w):
                if mask[y, x]:
                    yy, xx = y + Y0, x + X0 + dx
                    if 0 <= yy < walk2.shape[0] and 0 <= xx < walk2.shape[1]:
                        walk2[yy, xx] = src[y + Y0, x + X0]

    paste(maskL, 20)
    paste(maskR, -25)
    Image.fromarray(walk2.astype(np.uint8)).save(os.path.join(SRC, 'walk2_crossed_source.png'))

    mask1 = B.remove_bg(src, tol=40, fringe=72)
    base1, ax1 = B._slice_char(src, mask1, 80, 460, 70, 700, H_TGT, NCOLORS)
    base3, ax3 = B._slice_char(src, mask1, 840, 1320, 70, 700, H_TGT, NCOLORS)
    mask2 = B.remove_bg(walk2, tol=40, fringe=72)
    base2, ax2 = B._slice_char(walk2, mask2, 80, 460, 70, 700, H_TGT, NCOLORS)
    return (base1, float(ax1)), (base3, float(ax3)), (base2, float(ax2))


# ---------------------------------------------------------------- armor coords
# 각 행: [py, x0, x1] — 그려질 때 x0/x1 외곽선 + 안쪽 채움.
ARMOR = {
    'helmet': [
        [[0, 7, 13, 'top'], [1, 5, 15, 'dome'], [2, 4, 16, 'dome'], [3, 3, 17, 'dome'],
         [4, 2, 18, 'dome'], [5, 1, 18, 'band'], [6, 0, 18, 'brim'], [7, 4, 15, 'brimUnder']],
        [[0, 9, 16, 'top'], [1, 7, 17, 'dome'], [2, 6, 19, 'dome'], [3, 5, 20, 'dome'],
         [4, 4, 21, 'dome'], [5, 4, 21, 'band'], [6, 2, 22, 'brim'], [7, 7, 17, 'brimUnder']],
        [[0, 9, 16, 'top'], [1, 7, 17, 'dome'], [2, 6, 19, 'dome'], [3, 5, 20, 'dome'],
         [4, 4, 21, 'dome'], [5, 4, 21, 'band'], [6, 2, 22, 'brim'], [7, 7, 17, 'brimUnder']],
        [[0, 14, 20, 'top'], [1, 11, 22, 'dome'], [2, 10, 23, 'dome'], [3, 9, 24, 'dome'],
         [4, 8, 25, 'dome'], [5, 8, 26, 'band'], [6, 6, 27, 'brim'], [7, 11, 23, 'brimUnder']],
    ],
    'vest': [
        [[22, 6, 14], [23, 6, 15], [24, 5, 16], [25, 5, 16], [26, 5, 16], [27, 5, 16],
         [28, 5, 16], [29, 5, 16], [30, 5, 16], [31, 5, 16], [32, 6, 16]],
        [[22, 8, 17], [23, 9, 18], [24, 9, 18], [25, 9, 18], [26, 9, 18], [27, 9, 18],
         [28, 9, 18], [29, 9, 18], [30, 9, 18], [31, 9, 18], [32, 9, 18]],
        [[22, 8, 17], [23, 9, 18], [24, 9, 18], [25, 9, 18], [26, 9, 18], [27, 9, 18],
         [28, 9, 18], [29, 9, 18], [30, 9, 18], [31, 9, 18], [32, 9, 18]],
        [[22, 12, 19], [23, 12, 19], [24, 13, 20], [25, 13, 20], [26, 13, 20], [27, 13, 20],
         [28, 12, 20], [29, 11, 19], [30, 9, 19], [31, 8, 20], [32, 8, 20]],
    ],
    'pants': [
        [[33, 7, 15], [34, 6, 16], [35, 6, 16], [36, 6, 16], [37, 5, 16], [38, 5, 16],
         [39, 5, 10], [39, 12, 16],
         [40, 5, 9], [40, 12, 16], [41, 5, 9], [41, 12, 16], [42, 4, 8], [42, 12, 15],
         [43, 4, 8], [43, 12, 15]],
        [[33, 7, 18], [34, 7, 18], [35, 7, 18], [36, 8, 18], [37, 8, 18], [38, 8, 18], [39, 7, 18],
         [40, 6, 10], [40, 13, 17], [41, 6, 10], [41, 13, 17], [42, 6, 10], [42, 14, 18],
         [43, 5, 9], [43, 15, 18]],
        [[33, 7, 18], [34, 7, 18], [35, 7, 18], [36, 8, 18], [37, 8, 18], [38, 8, 18], [39, 7, 17],
         [40, 6, 17], [41, 6, 17], [42, 7, 16], [43, 6, 19]],
        [[33, 7, 20], [34, 6, 21], [35, 6, 22], [36, 5, 23], [37, 5, 24],
         [38, 5, 12], [38, 15, 24], [39, 4, 12], [39, 16, 24], [40, 3, 11], [40, 17, 24]],
    ],
    'shoes': [
        [[[44, 4, 8], [45, 4, 8], [46, 4, 8], [47, 4, 8]],
         [[44, 11, 16], [45, 11, 16], [46, 11, 16], [47, 12, 17]]],
        [[[44, 5, 8], [45, 6, 9], [46, 6, 10]],
         [[44, 14, 22], [45, 15, 21], [46, 15, 20], [47, 16, 18]]],
        [[[44, 6, 10], [45, 7, 11], [46, 8, 11]],
         [[44, 12, 20], [45, 13, 19], [46, 13, 18], [47, 14, 16]]],
        [[[44, 1, 6], [45, 0, 5], [46, 0, 5], [47, 0, 5]],
         [[44, 21, 25], [45, 21, 26], [46, 21, 27]]],
    ],
}

# 오른손(무기 소켓) 중심 픽셀 — 포즈별 (col, row) in base_N.png local px
HAND_PX = [(17.5, 32.5), (23.0, 31.5), (23.0, 31.5), (32.0, 23.5)]


def pose_metrics(i, rgba, ax):
    h, w = rgba.shape[:2]
    op = rgba[:, :, 3] > 0
    # 머리(rows 0..20) 실루엣 중심
    mids = []
    for y in range(4, 13):
        q = np.where(op[y])[0]
        if len(q):
            mids.append((q.min() + q.max()) / 2.0)
    cx = float(np.median(mids)) if mids else w / 2.0
    # 얼굴 피부 bbox (rows 0..21)
    R = rgba[:, :, :3].astype(int)
    skin = op & (R[:, :, 0] > 200) & (R[:, :, 1] > 140) & (R[:, :, 0] - R[:, :, 2] > 25)
    skin[21:, :] = False
    ys, xs = np.where(skin)
    faceBox = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1] if len(xs) else None
    earW = max((int(np.where(op[y])[0].max() - np.where(op[y])[0].min()) + 1) for y in range(3, 19) if op[y].any())
    ovalW = max((int(np.where(op[y])[0].max() - np.where(op[y])[0].min()) + 1) for y in range(4, 14) if op[y].any())
    hx, hy = HAND_PX[i]
    return {
        'src': f'assets/sprites/player/base_{i}.png',
        'w': int(w), 'h': int(h), 'ax': round(float(ax), 2), 'ay': float(h),
        'face': [round(cx, 2), 21.0], 'faceBox': faceBox,
        'earW': float(earW), 'ovalW': float(ovalW),
        'hand': [round(hx - float(ax), 2), round(hy - float(h), 2)],
    }


def main():
    os.makedirs(OUT, exist_ok=True)
    ensure_src()
    b0 = extract_base0()
    b1, b3, b2 = extract_3pose_guides()
    # walk2(base_2)는 walk1(base_1)과 상체·머리가 같은 픽셀 열에 있으므로 앵커를 동일하게 맞춰
    # 걷기 1↔2 프레임 전환 시 몸통이 좌우로 1px 튀지 않게 한다 (다리만 교차).
    b2 = (b2[0], b1[1])
    poses_raw = [b0, b1, b2, b3]
    poses_meta = []
    for i, (rgba, ax) in enumerate(poses_raw):
        Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, f'base_{i}.png'), optimize=True)
        m = pose_metrics(i, rgba, ax)
        poses_meta.append(m)
        print(f'base_{i}: {m["w"]}x{m["h"]} ax={m["ax"]} face={m["face"]} hand={m["hand"]}')

    txt = open(DATA_JS, encoding='utf-8').read()
    m = re.search(r'global\.SL\.R14 = (\{.*\});\n\}\)\(window\);', txt, re.S)
    if m:
        data = json.loads(m.group(1))
    else:
        m2 = re.search(r'global\.SL\.R14 = (\{.*\});\s*\}\)\(window\);', txt, re.S)
        data = json.loads(m2.group(1))
    look = data['look']
    look['poses'] = poses_meta
    look['faceW'] = round(float(np.mean([p['ovalW'] for p in poses_meta[:3]])), 2)
    look['armor'] = ARMOR
    # 커스터마이징 비활성화 — 기본값은 고정(민머리·점 눈), 당겨진 값은 무시
    look['counts'] = {'eyes': 8, 'brows': 8, 'nose': 8, 'mouth': 8, 'hair': 0,
                      'eyeColor': 8, 'browColor': 8, 'lipColor': 8, 'hairColor': 0}
    look['defaults'] = {'eyes': 1, 'brows': 1, 'nose': 1, 'mouth': 2, 'hair': 0,
                        'eyeColor': 2, 'browColor': 2, 'lipColor': 1, 'hairColor': 3}
    data['look'] = look

    js = '/* 자동 생성: tools/rebuild_player_r14i.py — 모험의 숲 RPG 0.3v 에셋 메타데이터 (확정 NPC 동일 그림체 플레이어 직접 슬라이스) */\n'
    js += '(function (global) {\n  global.SL = global.SL || {};\n  global.SL.R14 = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n})(window);\n'
    open(DATA_JS, 'w', encoding='utf-8').write(js)
    print('updated', DATA_JS)


if __name__ == '__main__':
    main()
