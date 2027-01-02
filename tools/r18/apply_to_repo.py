# -*- coding: utf-8 -*-
"""_r18_data.js + king_block.js → js/art.js 의 킹 슬라임 블록 교체 + SL.Art 공개 목록 추가."""
import os, sys, json

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.environ.get('RPG_REPO', os.path.abspath(os.path.join(HERE, '..', '..')))
ART = os.path.join(REPO, 'js', 'art.js')

START_OLD = '  /* ---------- 킹 슬라임 (1페이즈 — 101×79 + 보석 왕관) ---------- */'
START_NEW = '  /* ---------- 킹 슬라임 (라운드 18b — 흑요석 블랙 젤리 + 보석 왕관) ----------'
START_R18 = '  /* ---------- 킹 슬라임 (라운드 18 — 메이플풍 로열 에메랄드 젤리 + 보석 왕관) ----------'
END = '  /* ---------- 보스 페이즈 전환 컷신 (2026-12-28 라운드 12) ----------'


def main():
    art = open(ART, encoding='utf-8').read()
    data = open(os.path.join(HERE, '_r18_data.js'), encoding='utf-8').read()
    block = open(os.path.join(HERE, 'king_block.js'), encoding='utf-8').read()
    block = block.replace('__R18_DATA__', data)
    i0 = art.find('  /* ---------- 킹 슬라임 (')
    if i0 < 0:
        i0 = art.find(START_NEW)
    if i0 < 0:
        i0 = art.find(START_R18)
    if i0 < 0:
        i0 = art.find(START_OLD)
    i1 = art.find(END)
    if i0 < 0 or i1 < 0 or i1 < i0:
        raise SystemExit('king block markers not found: %s %s' % (i0, i1))
    art2 = art[:i0] + block + art[i1:]
    # SL.Art 공개 목록
    needle = "    r17Frames: Object.keys(R17.frames),\n"
    if needle not in art2:
        raise SystemExit('r17 export anchor missing')
    exp = ("    /* 라운드 18 킹 슬라임 (테스트·검증용 공개) */\n"
           "    R18, R18_FRAMES: Object.keys(R18.frames), R18_MINI_FRAMES: Object.keys(R18.mini.frames),\n"
           "    r18Bake, r18DrawSet, r18Flash, r18DrawScaled, r18KingFrame,\n")
    if 'R18, R18_FRAMES' not in art2:
        art2 = art2.replace(needle, needle + exp)
    open(ART, 'w', encoding='utf-8').write(art2)
    print('art.js updated:', len(art), '->', len(art2))


if __name__ == '__main__':
    main()
