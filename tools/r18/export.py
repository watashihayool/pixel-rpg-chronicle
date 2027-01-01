# -*- coding: utf-8 -*-
"""라운드 18 킹 슬라임 데이터 → _r18_data.js (프레임 레이어 ASCII + 팔레트 + 메타)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from r18lib import Spr
import king_frames as KF
import king_pal as KP
import king_body as KB

HERE = os.path.dirname(os.path.abspath(__file__))


def layer_entry(lid, spr, pad=0):
    bb = spr.bbox()
    if not bb:
        return None
    x0, y0, x1, y1 = bb
    rows = []
    for y in range(y0, y1 + 1):
        rows.append(''.join(spr.get(x, y) for x in range(x0, x1 + 1)).rstrip('.'))
    return [lid, x0, y0, '\n'.join(rows)]


def build():
    allf = KF.build_all()
    frames = {}
    for nm, (body, crown) in allf['big'].items():
        cfg = KF.BIG[nm]
        cb = (KB.AY - cfg['H']) + cfg.get('gap', 10) - cfg['bounce']
        L = []
        e = layer_entry(0, body)
        if e: L.append(e)
        e = layer_entry(1, crown)
        if e: L.append(e)
        gl = []
        for ox in (0, -17, 17, -24, 24):
            bot = __import__('king_crown').crown_bottom_row(KB.CX + ox, KB.CX, cb, 27, 5.0)
            gl.append([ox, int(bot - 5 - cb)])
        frames[nm] = {'L': L, 'cb': cb, 'gl': gl}
    mini = {}
    for nm, s in allf['mini'].items():
        mini[nm] = {'L': [layer_entry(0, s)]}
    return {
        'W': KB.FW, 'H': KB.FH, 'AX': KB.CX, 'AY': KB.AY,
        'pal': KP.make_pal(),
        'frames': frames,
        'mini': {'W': __import__('king_mini').MW, 'H': __import__('king_mini').MH,
                 'AX': __import__('king_mini').MAX, 'AY': __import__('king_mini').MAY, 'frames': mini},
    }


if __name__ == '__main__':
    data = build()
    js = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    out = os.path.join(HERE, '_r18_data.js')
    with open(out, 'w', encoding='utf-8') as f:
        f.write(js)
    print('frames', list(data['frames'].keys()), 'mini', list(data['mini']['frames'].keys()))
    print('bytes', len(js.encode('utf-8')))
