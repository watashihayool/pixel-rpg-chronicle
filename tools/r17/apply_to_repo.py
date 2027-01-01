# -*- coding: utf-8 -*-
"""_r17_data.js 를 tail_template.js 에 끼워 js/art.js 꼬리(라운드 17 블록)를 다시 쓴다."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
data = open(os.path.join(HERE, '_r17_data.js'), encoding='utf-8').read()
tpl = open(os.path.join(HERE, 'tail_template.js'), encoding='utf-8').read()
tail = tpl.replace('__R17_DATA__', data)
art_path = os.path.join(REPO, 'js', 'art.js')
art = open(art_path, encoding='utf-8').read()
m1 = "  /* ============================================================\n   * 2027-01-01 라운드 17 — 메이플풍 3/4 SD 손그림 정픽셀 스프라이트 (R17)"
m2 = "  /* ============================================================\n   * 2027-01-01 라운드 16 — 네이티브 픽셀 캐릭터 리그"
idx = art.find(m1)
if idx < 0:
    idx = art.find(m2)
if idx < 0:
    raise SystemExit('marker not found')
open(art_path, 'w', encoding='utf-8').write(art[:idx] + tail)
print('art.js tail replaced:', len(art[:idx]) + len(tail), 'bytes')
