#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
모험의 숲 RPG 0.3v — 라운드 14h (2026-12-29) NPC 동일 민머리·점 눈 플레이어 교체

  · 베이스 4포즈(base_0~3.png, 48px): 사용자 확정 시안 player_from_npc_bald_doteye.png /
    human_base_npc_matched.png 의 둥근 민머리·흰 민소매·파랑/흰 세로줄 반바지 실루엣을 48px 정픽셀로 재현.
      - 1px 갈색 외곽선(#3f2b29) · 9색 정제 팔레트 · 바이너리 알파
      - base_2(walk2)는 시안 2·3번 포즈가 같은 발 앞이던 것을 뒤집어 '반대 발 앞' 교차 보행으로 제작
  · 얼굴 파츠 8×4 (eyes·brows·nose·mouth): 작고 단정한 점 눈 규격(최대 2~3px 높이) · 바이너리 알파 · 마커 분리
  · 머리카락 16종(r14g 클린 파츠 유지) 앵커 재정렬 · 보호구 4종(헬멧·조끼·바지·운동화) 좌표를 베이스 픽셀에서 자동 정렬
  · js/r14_data.js look 섹션(poses·손 좌표·armor 좌표·parts·defaults) 갱신
"""
import os, sys, json, re
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
OUT = os.path.join(REPO, 'assets', 'sprites', 'player')
DATA_JS = os.path.join(REPO, 'js', 'r14_data.js')

# ---------------------------------------------------------------- base palette
PAL = {
    '.': (0, 0, 0, 0),
    'O': (63, 43, 41, 255),      # #3f2b29 outline
    'S': (251, 220, 189, 255),   # #fbdcbd skin
    's': (238, 196, 162, 255),   # #eec4a2 skin shade
    'd': (222, 172, 137, 255),   # #deac89 skin deep
    'W': (255, 255, 255, 255),   # white tank
    'w': (209, 216, 230, 255),   # #d1d8e6 white shade
    'B': (120, 150, 196, 255),   # #7896c4 blue stripe
    'b': (70, 95, 138, 255),     # #465f8a blue dark
    'T': (214, 229, 247, 255),   # #d6e5f7 stripe light
}


def row(w, spec):
    s = ['.'] * w
    for start, text in spec:
        for i, ch in enumerate(text):
            if 0 <= start + i < w:
                s[start + i] = ch
            else:
                raise ValueError('overflow %d %r (w=%d)' % (start, text, w))
    return ''.join(s)


def head_rows(L, W):
    """둥근 민머리 20줄 (p0 기준 left=2 → L 위치로 이동)."""
    S = lambda n: 'S' * n
    rows = [
        row(W, [(L + 6, 'OOOOOO')]),
        row(W, [(L + 4, 'O' + 's' + S(7) + 'O')]),
        row(W, [(L + 2, 'Oss' + S(9) + 'dO')]),
        row(W, [(L + 1, 'Osss' + S(10) + 'dO')]),
        row(W, [(L + 1, 'Osss' + S(10) + 'dO')]),
        row(W, [(L + 0, 'Osss' + S(11) + 'dO')]),
    ]
    for _ in range(5):
        rows.append(row(W, [(L + 0, 'Oss' + S(13) + 'dO')]))
    rows.append(row(W, [(L + 0, 'Ods' + S(13) + 'dO')]))
    rows.append(row(W, [(L - 1, 'Oss' + S(14) + 'dO')]))
    rows.append(row(W, [(L - 2, 'Osdd' + S(14) + 'dO')]))
    rows.append(row(W, [(L - 2, 'OSsd' + S(14) + 'dO')]))
    rows.append(row(W, [(L - 1, 'OSs' + S(14) + 'dO')]))
    rows.append(row(W, [(L + 0, 'OOss' + S(12) + 'dO')]))
    rows.append(row(W, [(L + 2, 'Os' + S(11) + 'dO')]))
    rows.append(row(W, [(L + 3, 'Os' + S(10) + 'dO')]))
    rows.append(row(W, [(L + 4, 'Os' + S(8) + 'dO')]))
    return rows


def build_p0():
    """idle (20 wide) — arms down, both feet planted."""
    W = 20
    R = head_rows(2, W)
    R.append(row(W, [(8, 'OddddddO')]))                                   # 20 chin/neck
    R.append(row(W, [(8, 'OsSSSO')]))                                     # 21 neck
    R.append(row(W, [(5, 'OSSWWSSSSWWO')]))                               # 22 shoulders + collar
    R.append(row(W, [(4, 'OSSO'), (8, 'WWSSSSWW'), (16, 'O')]))           # 23
    R.append(row(W, [(4, 'OSSO'), (8, 'WWSSSSWW'), (16, 'OSO')]))         # 24
    R.append(row(W, [(3, 'OSSS'), (7, 'O'), (8, 'WwSSSwWW'), (16, 'OSO')]))   # 25
    R.append(row(W, [(2, 'OsSSS'), (7, 'O'), (8, 'WwWWWWWW'), (16, 'OSO')]))  # 26
    R.append(row(W, [(2, 'OSSSSO'), (8, 'WWWWWWWW'), (16, 'OSO')]))       # 27
    R.append(row(W, [(2, 'OSSSSO'), (8, 'wWWWWWWW'), (16, 'OSO')]))       # 28
    R.append(row(W, [(2, 'OSSSSO'), (8, 'wwWWWWWW'), (16, 'OSO')]))       # 29
    R.append(row(W, [(2, 'OSSSSO'), (8, 'wwWWWWWW'), (16, 'OSO')]))       # 30
    R.append(row(W, [(2, 'OSSSSO'), (8, 'wwwWWWWW'), (16, 'OSSO')]))      # 31
    R.append(row(W, [(2, 'OSSSSO'), (8, 'wWWWWWWW'), (16, 'OSSO')]))      # 32
    R.append(row(W, [(2, 'OSSSO'), (7, 'bbbbbbbbb'), (16, 'OSO')]))       # 33 waist
    R.append(row(W, [(2, 'OSSSO'), (7, 'bBTBTBTBb'), (16, 'OSO')]))       # 34
    R.append(row(W, [(3, 'OSSO'), (7, 'bBTBTBTBb'), (16, 'OSO')]))        # 35
    R.append(row(W, [(3, 'OSSO'), (7, 'bBTBbBTBb'), (16, 'OO')]))         # 36
    R.append(row(W, [(6, 'O'), (7, 'bBTBbBTBb'), (16, 'O')]))             # 37
    R.append(row(W, [(6, 'O'), (7, 'bBTBbBTBb'), (16, 'O')]))             # 38
    R.append(row(W, [(5, 'Obbbb'), (10, 'O'), (11, 'bbbbO')]))            # 39 hem split
    R.append(row(W, [(6, 'OSssO'), (11, 'OsSSO')]))                       # 40
    R.append(row(W, [(6, 'OsSSO'), (11, 'OsSSO')]))                       # 41
    R.append(row(W, [(5, 'OsSSSO'), (11, 'OsSSSO')]))                     # 42
    R.append(row(W, [(5, 'OsSSO'), (12, 'OSSSO')]))                       # 43
    R.append(row(W, [(5, 'OsSSO'), (12, 'OSSSO')]))                       # 44
    R.append(row(W, [(5, 'OsSSO'), (12, 'OsSSSO')]))                      # 45
    R.append(row(W, [(5, 'OSSSO'), (12, 'OsSSSO')]))                      # 46
    R.append(row(W, [(5, 'OOOOO'), (12, 'OOOOOO')]))                      # 47
    assert len(R) == 48, len(R)
    return R


def build_p1():
    """walk1 (25 wide) — left arm back, right arm forward, right foot forward."""
    W = 25
    R = head_rows(4, W)
    R.append(row(W, [(10, 'OddddddO')]))                                  # 20
    R.append(row(W, [(10, 'OsSSSO')]))                                    # 21
    R.append(row(W, [(7, 'OSSWWSSSSWWSO')]))                              # 22
    R.append(row(W, [(5, 'OSSO'), (9, 'WWSSSSWW'), (17, 'OSO')]))         # 23
    R.append(row(W, [(4, 'OSSSO'), (9, 'WWSSSSWW'), (17, 'OSO')]))        # 24
    R.append(row(W, [(4, 'OSSSO'), (8, 'O'), (9, 'WwSSSwWW'), (17, 'OSO')]))  # 25
    R.append(row(W, [(3, 'OSSSSO'), (8, 'O'), (9, 'WwWWWWWW'), (17, 'OSOO')]))  # 26
    R.append(row(W, [(2, 'OSSSSSO'), (8, 'O'), (9, 'WwWWWWWW'), (17, 'OSSO')]))  # 27
    R.append(row(W, [(2, 'OSSSSO'), (8, 'O'), (9, 'wWWWWWWW'), (17, 'OSSSO')]))  # 28
    R.append(row(W, [(2, 'OSSSO'), (8, 'O'), (9, 'wWWWWWWW'), (17, 'OSSSO')]))   # 29
    R.append(row(W, [(1, 'OSSSO'), (8, 'O'), (9, 'wWWWWWWW'), (17, 'OSSSSO')]))  # 30
    R.append(row(W, [(1, 'OSSSO'), (8, 'O'), (9, 'wwWWWWWW'), (17, 'OSSSSO')]))  # 31
    R.append(row(W, [(0, 'OSSSO'), (8, 'O'), (9, 'wWWWWWWW'), (17, 'OSSSO')]))   # 32
    R.append(row(W, [(0, 'OSSSO'), (8, 'O'), (9, 'bbbbbbbb'), (17, 'O'), (19, 'OSSdO')]))   # 33 waist
    R.append(row(W, [(0, 'OSSSO'), (8, 'O'), (9, 'bBTBTBTb'), (17, 'O'), (19, 'OdSO')]))    # 34
    R.append(row(W, [(1, 'OOO'), (8, 'O'), (9, 'bBTBbBTb'), (17, 'O'), (21, 'OO')]))        # 35
    R.append(row(W, [(8, 'O'), (9, 'bBTBbBTb'), (17, 'O')]))              # 36
    R.append(row(W, [(8, 'O'), (9, 'bBTBbBTb'), (17, 'O')]))              # 37
    R.append(row(W, [(8, 'O'), (9, 'bBTBbBTb'), (17, 'O')]))              # 38
    R.append(row(W, [(8, 'Obbbb'), (13, 'ObbbbO')]))                      # 39 hem split
    R.append(row(W, [(9, 'OsSSO'), (13, 'OsSSO')]))                       # 40
    R.append(row(W, [(8, 'OsSSO'), (13, 'OsSSO')]))                       # 41
    R.append(row(W, [(7, 'OsSSSO'), (14, 'OsSSO')]))                      # 42
    R.append(row(W, [(6, 'OsSSO'), (14, 'OSSSO')]))                       # 43
    R.append(row(W, [(5, 'OsSSO'), (14, 'OsSSSO')]))                      # 44
    R.append(row(W, [(6, 'OsSO'), (15, 'OSSSdO')]))                       # 45
    R.append(row(W, [(7, 'OOOO'), (15, 'OsSSO')]))                        # 46
    R.append(row(W, [(15, 'OOOOOO')]))                                    # 47
    assert len(R) == 48, len(R)
    return R


def build_p2():
    """walk2 (27 wide) — left arm back, right arm forward, OPPOSITE foot forward (crossed stride)."""
    W = 27
    R = head_rows(5, W)
    R.append(row(W, [(11, 'OddddddO')]))                                  # 20
    R.append(row(W, [(11, 'OsSSSO')]))                                    # 21
    R.append(row(W, [(8, 'OSSWWSSSSWWSO')]))                              # 22
    R.append(row(W, [(6, 'OSSO'), (10, 'WWSSSSWW'), (18, 'OSO')]))        # 23
    R.append(row(W, [(5, 'OSSSO'), (10, 'WWSSSSWW'), (18, 'OSO')]))       # 24
    R.append(row(W, [(4, 'OSSSO'), (9, 'O'), (10, 'WwSSSwWW'), (18, 'OSO')]))   # 25
    R.append(row(W, [(3, 'OSSSSO'), (9, 'O'), (10, 'WwWWWWWW'), (18, 'OSOO')])) # 26
    R.append(row(W, [(2, 'OSSSSSO'), (9, 'O'), (10, 'WwWWWWWW'), (18, 'OSSO')])) # 27
    R.append(row(W, [(2, 'OSSSSO'), (9, 'O'), (10, 'wWWWWWWW'), (18, 'OSSSO')])) # 28
    R.append(row(W, [(2, 'OSSSO'), (9, 'O'), (10, 'wWWWWWWW'), (18, 'OSSSSO')])) # 29
    R.append(row(W, [(1, 'OSSSO'), (9, 'O'), (10, 'wwWWWWWW'), (17, 'OOSSSSO')]))  # 30
    R.append(row(W, [(0, 'OSSSO'), (9, 'O'), (10, 'wwWWWWWW'), (18, 'O'), (19, 'OSSSSO')]))  # 31
    R.append(row(W, [(0, 'OSSSO'), (9, 'O'), (10, 'wWWWWWWW'), (18, 'O'), (20, 'OSSSSO')]))  # 32
    R.append(row(W, [(0, 'OSSSO'), (9, 'O'), (10, 'bbbbbbbb'), (18, 'O'), (20, 'OSSdO')]))   # 33
    R.append(row(W, [(0, 'OSSSO'), (9, 'O'), (10, 'bBTBTBTb'), (18, 'O'), (20, 'OdSO')]))    # 34
    R.append(row(W, [(1, 'OOO'), (9, 'O'), (10, 'bBTBbBTb'), (18, 'O'), (22, 'OO')]))        # 35
    R.append(row(W, [(9, 'O'), (10, 'bBTBbBTb'), (18, 'O')]))             # 36
    R.append(row(W, [(9, 'O'), (10, 'bBTBbBTb'), (18, 'O')]))             # 37
    R.append(row(W, [(9, 'O'), (10, 'bBTBbBTb'), (18, 'O')]))             # 38
    R.append(row(W, [(9, 'Obbbb'), (14, 'ObbbbO')]))                      # 39 hem split
    # 교차 보행: 뒤로 가는 다리는 오른쪽 골반에서 왼쪽 뒤로(들린 발), 앞으로 나가는 다리는 왼쪽 골반에서 오른쪽 앞으로(디딘 발)
    rows = {}
    def put(y, x, s):
        rows.setdefault(y, []).append((x, s))
    put(40, 14, 'OsSSO')
    put(40, 10, 'OsSSO')
    put(41, 13, 'OsSSO'); put(41, 11, 'OsSSO')
    put(42, 11, 'OsSSO'); put(42, 12, 'OsSSO')
    put(43, 8, 'OsSSO'); put(43, 13, 'OsSSO')
    put(44, 5, 'OsSSO'); put(44, 14, 'OsSSSO')
    put(45, 6, 'OSSSdO'); put(45, 15, 'OSSSdO')
    put(46, 5, 'OOOOO'); put(46, 15, 'OsSSSO')
    put(47, 15, 'OOOOOO')
    for y in range(40, 48):
        R.append(row(W, rows.get(y, [])))
    assert len(R) == 48, len(R)
    return R


def build_p3():
    """attack (32 wide) — left arm bent back-left, right arm punched to the right, legs spread."""
    W = 32
    S = lambda n: 'S' * n
    R = []
    R.append(row(W, [(16, 'OOOOOO')]))                                     # 0
    R.append(row(W, [(13, 'Os' + S(8) + 'O')]))                            # 1
    R.append(row(W, [(11, 'Oss' + S(10) + 'dO')]))                         # 2
    R.append(row(W, [(10, 'Osss' + S(11) + 'dO')]))                        # 3
    R.append(row(W, [(9, 'Osss' + S(12) + 'dO')]))                         # 4
    R.append(row(W, [(9, 'Osss' + S(13) + 'dO')]))                         # 5
    for _ in range(5):
        R.append(row(W, [(8, 'Oss' + S(15) + 'dO')]))                      # 6..10
    R.append(row(W, [(8, 'Ods' + S(15) + 'dO')]))                          # 11
    R.append(row(W, [(7, 'Oss' + S(16) + 'dO')]))                          # 12
    R.append(row(W, [(7, 'Osdd' + S(16) + 'dO')]))                         # 13
    R.append(row(W, [(7, 'OSsd' + S(16) + 'dO')]))                         # 14
    R.append(row(W, [(8, 'OSs' + S(16) + 'dO')]))                          # 15
    R.append(row(W, [(8, 'OOss' + S(14) + 'dO')]))                         # 16
    R.append(row(W, [(11, 'Os' + S(12) + 'dO')]))                          # 17
    R.append(row(W, [(12, 'Os' + S(11) + 'dO')]))                          # 18
    R.append(row(W, [(13, 'Os' + S(9) + 'dO')]))                           # 19
    R.append(row(W, [(14, 'OddddddO')]))                                   # 20
    R.append(row(W, [(8, 'OSSSSO'), (14, 'OsSSSO'), (20, 'OSSSSO')]))      # 21
    R.append(row(W, [(6, 'OSSSSO'), (11, 'WWSSSSSWW'), (20, 'OSSSSSSSSO')]))               # 22
    R.append(row(W, [(4, 'OSSSSSSO'), (10, 'O'), (11, 'WWSSSSSWW'), (20, 'OSSSSSSSSSSO')]))  # 23
    R.append(row(W, [(3, 'OSSSSO'), (9, 'O'), (10, 'O'), (11, 'WwSSSwWWW'), (20, 'O'), (21, 'OSSSSSSSSSO')]))  # 24
    R.append(row(W, [(2, 'OSSSSO'), (10, 'O'), (11, 'WwWWWWWWW'), (20, 'O'), (21, 'OSSSSSSSSO')]))            # 25
    R.append(row(W, [(0, 'OOSSSSO'), (10, 'O'), (11, 'WwWWWWWWW'), (20, 'OOO')]))                             # 26
    R.append(row(W, [(0, 'OSSSSO'), (10, 'O'), (11, 'WwWWWWWWW'), (20, 'O')]))                               # 27
    R.append(row(W, [(0, 'OSSSO'), (10, 'O'), (11, 'wWWWWWWWW'), (20, 'O')]))                                # 28
    R.append(row(W, [(1, 'OSSO'), (10, 'O'), (11, 'wwWWWWWWW'), (20, 'O')]))                                 # 29
    R.append(row(W, [(2, 'OOO'), (10, 'O'), (11, 'wwwWWWWWW'), (20, 'O')]))                                  # 30
    R.append(row(W, [(10, 'O'), (11, 'wwwwWWWWW'), (20, 'O')]))                                              # 31
    R.append(row(W, [(10, 'O'), (11, 'bwwwTWWWW'), (20, 'O')]))                                              # 32
    # shorts rows 33..38 (interior 9..20, 12 wide)
    stripe12 = 'bBTBTBTBTBTb'
    crotch12 = 'bBTBTBbBTBTb'
    R.append(row(W, [(8, 'O'), (9, 'b' * 12), (21, 'O')]))                 # 33 waist
    R.append(row(W, [(8, 'O'), (9, stripe12), (21, 'O')]))                 # 34
    R.append(row(W, [(8, 'O'), (9, stripe12), (21, 'O')]))                 # 35
    R.append(row(W, [(8, 'O'), (9, crotch12), (21, 'O')]))                 # 36
    R.append(row(W, [(8, 'O'), (9, crotch12), (21, 'O')]))                 # 37
    R.append(row(W, [(7, 'O'), (8, 'b'), (9, 'bBTBTBbBTBTb'), (21, 'b'), (22, 'O')]))   # 38
    R.append(row(W, [(7, 'OsdddO'), (17, 'OdsSSSO')]))                     # 39
    R.append(row(W, [(6, 'OsSSSsO'), (18, 'OsSssO')]))                     # 40
    R.append(row(W, [(6, 'OssSsO'), (19, 'OsssO')]))                       # 41
    R.append(row(W, [(6, 'OsssO'), (19, 'OssdO')]))                        # 42
    R.append(row(W, [(5, 'OsssO'), (19, 'OssO')]))                         # 43
    R.append(row(W, [(4, 'OssssO'), (19, 'OssdO')]))                       # 44
    R.append(row(W, [(4, 'OSSSO'), (19, 'OsSSSO')]))                       # 45
    R.append(row(W, [(4, 'OSSSO'), (19, 'OOOOOOO')]))                      # 46
    R.append(row(W, [(4, 'OOOOO')]))                                       # 47
    assert len(R) == 48, len(R)
    return R


POSES = [build_p0, build_p1, build_p2, build_p3]

# ---------------------------------------------------------------- face parts
FPAL = {
    '.': (0, 0, 0, 0),
    'O': (58, 37, 25, 255),      # eyebrow/lid dark line (고정)
    'I': (0, 255, 255, 255),     # eyeColor marker
    'M': (255, 0, 255, 255),     # brow / lip marker
    'L': (255, 0, 255, 255),     # lip marker (입술색)
    'l': (128, 0, 128, 255),     # lipLine marker (입선)
    'W': (255, 255, 255, 255),   # white highlight / teeth
    'w': (246, 240, 232, 255),   # off-white shine
    'n': (227, 173, 136, 255),   # nose light shade
    'm': (196, 135, 95, 255),    # nose deep shade
}
S = lambda n: 'S' * n

EYES = [
    # 1 점 눈 (기본) — 단정한 1×2 검은 점 두 개
    ["I.......I",
     "I.......I"],
    # 2 웃는 눈 ^ ^
    [".I.....I.",
     "I.I...I.I"],
    # 3 졸린 반눈
    ["OO.....OO",
     "II.....II"],
    # 4 윙크 (왼쪽 점 눈 + 오른쪽 ^)
    ["I......I.",
     "I.....I.I"],
    # 5 살짝 큰 동그란 눈 (2×2)
    ["II.....II",
     "II.....II"],
    # 6 날카로운 눈
    ["II.....II",
     ".II...II."],
    # 7 반짝 점 눈 (아래 흰 반짝임)
    ["I.......I",
     "w.......w"],
    # 8 감은 눈 (일자)
    ["II.....II"],
]

BROWS = [
    ["MM.....MM"],                    # 1 일자
    ["MMM...MMM"],                    # 2 굵은 일자
    ["M.......M"],                    # 3 짧은 점 눈썹
    [".MM...MM."],                    # 4 둥근 아치
    ["M.......M", ".M.....M."],       # 5 화난 사선
    [".M.....M.", "M.......M"],       # 6 처진 눈썹
    ["..M...M..", ".M.....M."],       # 7 높은 아치
    ["MM.....MM", ".M.....M."],       # 8 굵은 사선
]

NOSES = [
    ["n"],            # 1 아주 연한 점 (기본)
    ["m"],            # 2 점
    ["nm"],           # 3 짧은 가로
    ["n", "m"],       # 4 세로 점
    ["mm"],           # 5 진한 가로
    [".n.", "..m"],   # 6 작은 곡선
    ["n.m"],          # 7 두 점
    ["nnm"],          # 8 긴 가로
]

MOUTHS = [
    ["lLLl"],              # 1 무표정 일자 (l=lipLine, L=lip)
    ["l...l", ".LLL."],    # 2 미소
    ["lLLl", "lLLl"],      # 3 작게 벌린 입
    ["LL"],                # 4 짧은 일자
    [".l.l.", "l.L.l"],    # 5 고양이 입
    ["lWWWl", ".LlL."],    # 6 활짝 웃음(이)
    [".LL.", "l..l"],      # 7 삐죽 입
    ["lLLLl", ".LLL."],    # 8 씨익 웃음
]


FACE_DY = {'brows': -15, 'eyes': -12, 'nose': -9, 'mouth': -7}
FACE_CX_OFF = 2.0   # 3/4 우측 향함 보정 — 얼굴 파츠 중심을 머리 중심에서 2px 오른쪽으로


def part_rows(kind, block):
    if kind in ('eyes', 'brows'):
        return block
    return block


def save_part(kind, idx, block):
    rows = part_rows(kind, block)
    w = max(len(r) for r in rows); h = len(rows)
    rgba = np.zeros((h, w, 4), np.uint8)
    for y, r in enumerate(rows):
        assert len(r) == w, (kind, idx, r)
        for x, ch in enumerate(r):
            rgba[y, x] = FPAL[ch]
    fn = f'{kind}_{idx + 1}.png'
    Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, fn), optimize=True)
    return {'src': f'assets/sprites/player/{fn}', 'w': w, 'h': h,
            'dx': round(-w / 2.0 + FACE_CX_OFF, 2), 'dy': float(FACE_DY[kind])}


# ---------------------------------------------------------------- base png + metrics
def outline_boundary(rows):
    """실루엣 경계(4방향 투명 이웃) 픽셀은 전부 1px 갈색 외곽선(#3f2b29)으로."""
    H = len(rows); W = max(len(r) for r in rows)
    g = [list(r.ljust(W, '.')) for r in rows]
    op = [[g[y][x] != '.' for x in range(W)] for y in range(H)]
    out = [row[:] for row in g]
    for y in range(H):
        for x in range(W):
            if not op[y][x]: continue
            nb = (y == 0 or not op[y - 1][x]) or (y == H - 1 or not op[y + 1][x]) or (x == 0 or not op[y][x - 1]) or (x == W - 1 or not op[y][x + 1])
            if nb: out[y][x] = 'O'
    return [''.join(r) for r in out]


def rows_to_rgba(rows):
    W = max(len(r) for r in rows); H = len(rows)
    a = np.zeros((H, W, 4), np.uint8)
    for y, r in enumerate(rows):
        assert len(r) == W, (y, len(r), r)
        for x, ch in enumerate(r):
            a[y, x] = PAL[ch]
    return a


def pose_meta(i, rows):
    a = rows_to_rgba(rows)
    H, W = a.shape[:2]
    op = a[:, :, 3] > 0
    fr = H - max(2, int(H * 0.12))
    fxs = np.where(op[fr:])[1]
    ax = float(fxs.mean()) if len(fxs) else W / 2.0
    wds = []
    for y in range(0, 22):
        q = np.where(op[y])[0]
        if len(q): wds.append((y, int(q.min()), int(q.max())))
    mids = [(lo + hi) / 2.0 for y, lo, hi in wds if 5 <= y <= 12]
    cx = float(np.median(mids)) if mids else W / 2.0
    skin = op & (a[:, :, 0] > 235) & (a[:, :, 1] > 200) & (a[:, :, 1] < 235) & (a[:, :, 2] > 165) & (a[:, :, 2] < 210)
    sk_rows = [y for y in range(0, 24) if skin[y].any()]
    chin = sk_rows[-1] + 1 if sk_rows else 20
    ys, xs = np.where(skin[:chin])
    face_box = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1] if len(xs) else None
    earW = float(max(hi - lo + 1 for y, lo, hi in wds if y <= 18))
    ovalW = float(max(hi - lo + 1 for y, lo, hi in wds if 3 <= y <= 13))
    return a, {
        'src': f'assets/sprites/player/base_{i}.png',
        'w': int(W), 'h': int(H), 'ax': round(ax, 2), 'ay': float(H),
        'face': [round(cx, 2), 24.0], 'faceBox': face_box,
        'earW': round(earW, 2), 'ovalW': round(ovalW, 2),
    }


# ---------------------------------------------------------------- armor geometry from base pixels
def spans_of(rowstr, chars, minlen=1):
    """연속 구간(문자열 인덱스) 목록."""
    out = []; s = None
    for x, ch in enumerate(rowstr + '.'):
        if ch in chars and s is None: s = x
        elif ch not in chars and s is not None:
            if x - s >= minlen: out.append((s, x - 1))
            s = None
    return out


def armor_for(rows):
    """보호구 4종 좌표를 실제 베이스 픽셀에서 계산."""
    H = len(rows)
    # ---- 조끼: rows 22..31, 흰 탱크(W/w) 좌우 ±1 (외곽선 포함) ----
    vest = []
    for y in range(22, 32):
        sp = spans_of(rows[y], 'Ww')
        if not sp: continue
        x0 = max(0, sp[0][0] - 1); x1 = min(len(rows[y]) - 1, sp[-1][1] + 1)
        vest.append([y, x0, x1])
    # ---- 바지: rows 33..38 반바지(b/B/T) 좌우 ±1, rows 39..43 다리(피부 S/s/d) 구간 ----
    pants = []
    for y in range(33, 39):
        sp = spans_of(rows[y], 'bBT')
        if not sp: continue
        x0 = max(0, sp[0][0] - 1); x1 = min(len(rows[y]) - 1, sp[-1][1] + 1)
        pants.append([y, x0, x1])
    for y in range(39, 44):
        sp = spans_of(rows[y], 'Ssd')
        if y == 39 and not sp:
            sp = spans_of(rows[y], 'bBT')
        for (a, b) in sp:
            pants.append([y, max(0, a - 1), min(len(rows[y]) - 1, b + 1)])
    # ---- 운동화: rows 44..47 발 실루엣(불투명 구간) — 왼발/오른발을 중심 x 로 추적 ----
    shoes = [[], []]
    centers = [None, None]
    for y in range(44, 48):
        comps = spans_of(rows[y], '.' + ''.join(k for k in PAL if k != '.')) if False else []
        # 불투명 연속 구간
        sp = []; st = None
        for x, ch in enumerate(rows[y] + '.'):
            if ch != '.' and st is None: st = x
            elif ch == '.' and st is not None:
                sp.append((st, x - 1)); st = None
        for (a, b) in sp:
            c = (a + b) / 2.0
            if centers[0] is None and centers[1] is None:
                k = 0 if len(sp) > 1 and a == sp[0][0] else 0
            if centers[0] is None:
                k = 0
            elif centers[1] is None:
                k = 0 if abs(c - centers[0]) <= 99 and len(shoes[1]) == 0 and y == 44 and (a, b) == sp[-1] and len(sp) > 1 and False else 1
            else:
                k = 0 if abs(c - centers[0]) <= abs(c - centers[1]) else 1
            if len(sp) == 2 and y == 44:
                k = 0 if (a, b) == sp[0] else 1
            shoes[k].append([y, a, b]); centers[k] = c if centers[k] is None else (centers[k] * 0.6 + c * 0.4)
    return vest, pants, shoes


def helmet_for(i):
    """새 둥근 두상에 밀착되는 공사 안전모 — 위쪽 돔 + 이마 챙 (옆면은 귀 위까지만)."""
    if i == 0:
        return [[0, 8, 13, 'top'], [1, 6, 15, 'dome'], [2, 5, 16, 'dome'], [3, 4, 17, 'dome'], [4, 3, 18, 'dome'],
                [5, 3, 18, 'band'], [6, 1, 19, 'brim'], [7, 5, 15, 'brimUnder']]
    if i == 1:
        return [[0, 10, 15, 'top'], [1, 8, 17, 'dome'], [2, 7, 18, 'dome'], [3, 6, 19, 'dome'], [4, 5, 20, 'dome'],
                [5, 5, 20, 'band'], [6, 3, 21, 'brim'], [7, 7, 17, 'brimUnder']]
    if i == 2:
        return [[0, 11, 16, 'top'], [1, 9, 18, 'dome'], [2, 8, 19, 'dome'], [3, 7, 20, 'dome'], [4, 6, 21, 'dome'],
                [5, 6, 21, 'band'], [6, 4, 22, 'brim'], [7, 8, 18, 'brimUnder']]
    return [[0, 15, 20, 'top'], [1, 13, 22, 'dome'], [2, 11, 24, 'dome'], [3, 10, 25, 'dome'], [4, 9, 26, 'dome'],
            [5, 9, 26, 'band'], [6, 7, 28, 'brim'], [7, 11, 24, 'brimUnder']]


# 오른손(무기 소켓) 중심 픽셀 — 포즈별 (col, row)
HAND_PX = [(17.5, 34.5), (20.5, 33.5), (21.5, 33.5), (28.5, 24.0)]


def main():
    os.makedirs(OUT, exist_ok=True)
    txt = open(DATA_JS, encoding='utf-8').read()
    m = re.search(r'global\.SL\.R14 = (\{.*\});\n\}\)\(window\);\s*$', txt, re.S)
    data = json.loads(m.group(1))
    look = data['look']

    # 1) base 4포즈 (외곽선 정리 전 원본에서 보호구 좌표를 먼저 뽑는다)
    raw_rows = [fn() for fn in POSES]
    poses = []
    final_rows = []
    for i, rr in enumerate(raw_rows):
        rws = outline_boundary(rr)
        final_rows.append(rws)
        a, meta = pose_meta(i, rws)
        Image.fromarray(a, 'RGBA').save(os.path.join(OUT, f'base_{i}.png'), optimize=True)
        hx, hy = HAND_PX[i]
        meta['hand'] = [round(hx - meta['ax'], 2), round(hy - meta['ay'], 2)]
        poses.append(meta)
    print('poses:', [(p['w'], p['h'], p['ax'], p['face'][0], p['hand']) for p in poses])

    # 2) 얼굴 파츠 (기존 매니페스트 순서 유지)
    for kind, blocks in [('eyes', EYES), ('brows', BROWS), ('nose', NOSES), ('mouth', MOUTHS)]:
        look[kind] = [save_part(kind, i, b) for i, b in enumerate(blocks)]
    for fn in os.listdir(OUT):
        if fn.startswith('brow_'):
            os.remove(os.path.join(OUT, fn))

    # 3) 머리카락 16종 — r14g 클린 파츠 유지, 앵커는 r14g 값을 그대로 (새 두상 face 중심에 맞춰 따라감)
    #    (hair 메타는 기존 look.hair 그대로 두되 파일 크기만 재확인)

    look['poses'] = poses
    look['faceW'] = round(float(np.mean([p['ovalW'] for p in poses[:3]])), 2)

    # 4) 보호구 4종 좌표 (베이스 픽셀에서 자동 정렬)
    armor = {'helmet': [], 'vest': [], 'pants': [], 'shoes': []}
    for i, rows in enumerate(raw_rows):
        vest, pants, shoes = armor_for(rows)
        armor['vest'].append(vest); armor['pants'].append(pants); armor['shoes'].append(shoes)
        armor['helmet'].append(helmet_for(i))
    look['armor'] = armor

    markers = look.setdefault('markers', {})
    markers['brow'] = [255, 0, 255]
    markers['iris'] = [0, 255, 255]
    markers['lip'] = [255, 0, 255]
    markers['lipLine'] = [128, 0, 128]
    markers['hair'] = [[255, 0, 255], [0, 255, 255], [255, 255, 0], [0, 255, 0]]
    counts = look.setdefault('counts', {})
    counts.clear()
    counts.update({'eyes': 8, 'brows': 8, 'nose': 8, 'mouth': 8, 'hair': 16,
                   'eyeColor': 8, 'browColor': 8, 'lipColor': 8, 'hairColor': 8})
    defaults = look.setdefault('defaults', {})
    defaults.clear()
    # 기본 외형 = 민머리(hair 0) · 점 눈(eyes 1) · 일자 눈썹 · 입 미소 · 기본 색
    defaults.update({'eyes': 1, 'brows': 1, 'nose': 1, 'mouth': 2, 'hair': 0,
                     'eyeColor': 2, 'browColor': 2, 'lipColor': 1, 'hairColor': 3})

    order = ['poses', 'faceW', 'colors', 'eyes', 'brows', 'nose', 'mouth', 'hair', 'armor', 'markers', 'counts', 'defaults']
    new_look = {k: look[k] for k in order if k in look}
    for k in look:
        if k not in new_look: new_look[k] = look[k]
    data['look'] = new_look
    js = '/* 자동 생성: tools/rebuild_player_r14h.py — 모험의 숲 RPG 0.3v 에셋 메타데이터 (48px NPC 동일 민머리·점 눈) */\n'
    js += '(function (global) {\n  global.SL = global.SL || {};\n  global.SL.R14 = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n})(window);\n'
    open(DATA_JS, 'w', encoding='utf-8').write(js)
    print('eyes:', [(p['w'], p['h'], p['dx'], p['dy']) for p in look['eyes']])
    print('brows:', [(p['w'], p['h']) for p in look['brows']])
    print('nose:', [(p['w'], p['h']) for p in look['nose']])
    print('mouth:', [(p['w'], p['h']) for p in look['mouth']])
    print('armor vest p0:', armor['vest'][0])
    print('armor pants p0:', armor['pants'][0])
    print('armor shoes p0:', armor['shoes'][0])


if __name__ == '__main__':
    main()
