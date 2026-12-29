#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
모험의 숲 RPG 0.3v — 라운드 14f (2026-12-29) 플레이어 원본 격자(33×72) 재정렬

  · /workspace/work/tmp_debug/true_base/true_base_0..3.png 를 그대로
    assets/sprites/player/base_0..3.png 로 복사 (바이트 동일 · 리사이즈/재양자화 없음)
  · true_base 스프라이트의 실제 픽셀에서 포즈 메타(w·h·ax·ay·face·faceBox·earW·ovalW)를 계산
  · 커마 파츠(눈 8·코 8·입 8·머리카락 16)를 새 얼굴 폭(earW≈31.7) 기준으로 다시 추출·저장
    (build_assets_r14.py 의 추출 함수 재사용 · nearest 샘플 유지)
  · js/r14_data.js 의 look 섹션(poses·faceW·eyes/nose/mouth/hair)만 갱신
"""
import os, sys, json, shutil, re
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import build_assets_r14 as B  # noqa: E402

TRUE_DIR = os.environ.get('TRUE_BASE_DIR', '/workspace/work/tmp_debug/true_base')
OUT_PLAYER = os.path.join(REPO, 'assets', 'sprites', 'player')
DATA_JS = os.path.join(REPO, 'js', 'r14_data.js')

# 얼굴 파츠 앵커 y — 새 33×72 격자에서 머리(윗머리 0 ~ 턱 30/31) 기준, 기존 48 격자의 anchor 24 × 1.5 = 36
FACE_ANCHOR_Y = 36.0
# 머리(피부)가 끝나는 턱 아래 첫 줄 — 포즈별 (행 인덱스, exclusive)
CHIN_ROW = [31, 32, 32, 32]


def load_true(i):
    return np.array(Image.open(os.path.join(TRUE_DIR, f'true_base_{i}.png')).convert('RGBA')).astype(int)


def pose_meta(i):
    a = load_true(i)
    A = a[:, :, 3] > 0
    R, G, Bc = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    H, W = A.shape
    # anchor x: 하단 14% 발 영역의 픽셀 x 평균 (기존 build_player_base 와 동일한 규칙)
    fr = H - max(2, int(H * 0.14))
    fxs = np.where(A[fr:, :])[1]
    ax = float(fxs.mean()) if len(fxs) else W / 2.0
    # 머리 피부(턱 위) — 얼굴 박스·중심·귀 폭·타원 폭
    skin = A & (R > 215) & (G > 165) & (G < 232) & (Bc > 125) & (Bc < 205)
    chin = CHIN_ROW[i]
    sk = skin.copy(); sk[chin:, :] = False
    ys, xs = np.where(sk)
    x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), chin
    wds = []
    for y in range(0, chin):
        q = np.where(skin[y])[0]
        if len(q) > 2:
            wds.append((y, int(q.min()), int(q.max())))
    earW = float(max(w[2] - w[1] + 1 for w in wds))
    upper = [w for w in wds if w[0] <= y0 + (y1 - y0) * 0.50]
    ovalW = float(max(w[2] - w[1] + 1 for w in upper)) if upper else earW
    return {
        'w': int(W), 'h': int(H), 'ax': round(ax, 2), 'ay': float(H),
        'face': [round((x0 + x1) / 2.0, 2), FACE_ANCHOR_Y],
        'faceBox': [x0, y0, x1, y1],
        'earW': round(earW, 2), 'ovalW': round(ovalW, 2),
    }


def main():
    os.makedirs(OUT_PLAYER, exist_ok=True)
    # 1) 원본 격자 베이스 복사 (바이트 동일)
    for i in range(4):
        src = os.path.join(TRUE_DIR, f'true_base_{i}.png')
        dst = os.path.join(OUT_PLAYER, f'base_{i}.png')
        shutil.copyfile(src, dst)
    # 2) 포즈 메타
    poses = []
    for i in range(4):
        m = pose_meta(i)
        m['rgba'] = None
        poses.append(m)
    # 3) 커마 파츠 재추출 (새 얼굴 폭 기준 배율)
    feats = B.extract_face_features()
    hairs = B.extract_hair_parts()
    part_meta, fw = B.build_parts_assets(poses, feats, hairs)
    # 4) r14_data.js look 섹션 갱신
    txt = open(DATA_JS, encoding='utf-8').read()
    m = re.search(r'global\.SL\.R14 = (\{.*\});\n\}\)\(window\);\s*$', txt, re.S)
    data = json.loads(m.group(1))
    look = data['look']
    look['poses'] = [
        {'src': f'assets/sprites/player/base_{i}.png', **{k: p[k] for k in ('w', 'h', 'ax', 'ay', 'face', 'faceBox', 'earW', 'ovalW')}}
        for i, p in enumerate(poses)
    ]
    look['faceW'] = fw
    for k in ('eyes', 'nose', 'mouth', 'hair'):
        look[k] = part_meta[k]
    js = '/* 자동 생성: tools/build_assets_r14.py — 모험의 숲 RPG 0.3v 에셋 메타데이터 */\n'
    js += '(function (global) {\n  global.SL = global.SL || {};\n  global.SL.R14 = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n})(window);\n'
    open(DATA_JS, 'w', encoding='utf-8').write(js)
    print('poses', [(p['w'], p['h'], p['ax'], p['face'], p['earW'], p['ovalW']) for p in poses])
    print('faceW', fw)
    for k in ('eyes', 'nose', 'mouth', 'hair'):
        print(k, [(x['w'], x['h'], x['dx'], x['dy']) for x in part_meta[k]])


if __name__ == '__main__':
    main()
