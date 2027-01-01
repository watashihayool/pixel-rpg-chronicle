# -*- coding: utf-8 -*-
"""라운드 17 스프라이트 → js/art.js 내장용 JS 데이터 문자열 생성 (플레이어 29프레임 + NPC 6인×2)."""
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from r17lib import Spr
from player_pal import PAL
from npc_pal import NPC_PAL
import player_rig as R
import player_poses as PP
import npc_rig as NR

LAYER_ID = {'wback': 0, 'base': 1, 'ahead': 2, 'abody': 3, 'alegs': 4, 'afeet': 5, 'wfront': 6, 'grip': 7}
DRAW_ORDER = ['wback', 'base', 'ahead', 'abody', 'alegs', 'afeet', 'wfront', 'grip']


def enc_layer(spr):
    bb = spr.bbox()
    if not bb:
        return None
    x0, y0, x1, y1 = bb
    rows = []
    for y in range(y0, y1 + 1):
        rows.append(''.join(spr.get(x, y) for x in range(x0, x1 + 1)))
    return [x0, y0, '\n'.join(rows)]


def enc_frame(layers, pal_key, meta=None):
    out_l = []
    for k in DRAW_ORDER:
        if k in layers and layers[k].px:
            e = enc_layer(layers[k])
            if e:
                out_l.append([LAYER_ID[k], e[0], e[1], e[2]])
    f = {'p': pal_key, 'L': out_l}
    if meta:
        f.update(meta)
    return f


def build_player_frames():
    frames = {}
    for name, p in PP.FRAMES.items():
        L = R.build_layers(p, weapon=True)
        meta = {'hx': [p['aF']['hand'][0] + R.SHIFT_X, p['aF']['hand'][1] + R.SHIFT_Y], 'ang': round(p['w_ang'], 3), 'len': p['w_len'], 'glow': 1 if p['w_glow'] else 0}
        frames[name] = enc_frame(L, 'player', meta)
    return frames


def build_npc_frames():
    frames = {}
    for look, b in NR.BUILDERS.items():
        if look == 'snooze':
            frames['npc_snooze_sit_a'] = enc_frame({'base': b(False, 0)}, 'snooze')
            frames['npc_snooze_sit_b'] = enc_frame({'base': b(False, 1)}, 'snooze')
            frames['npc_snooze_stand_a'] = enc_frame({'base': b(True, 0)}, 'snooze')
            frames['npc_snooze_stand_b'] = enc_frame({'base': b(True, 1)}, 'snooze')
        else:
            frames['npc_%s_a' % look] = enc_frame({'base': b(True, 0)}, look)
            frames['npc_%s_b' % look] = enc_frame({'base': b(True, 1)}, look)
    return frames


def used_chars(frames):
    s = set()
    for f in frames.values():
        for (lid, x, y, rows) in f['L']:
            s |= set(ch for ch in rows if ch not in '.\n')
    return s


if __name__ == '__main__':
    pf = build_player_frames()
    nf = build_npc_frames()
    frames = {}
    frames.update(pf); frames.update(nf)
    pal = {'player': {c: PAL[c] for c in sorted(used_chars(pf)) if c in PAL}}
    for look in ['weapon', 'smith', 'loot', 'potion', 'snooze', 'guard']:
        sub = {k: v for k, v in nf.items() if v['p'] == look}
        chars = used_chars(sub)
        missing = [c for c in chars if c not in NPC_PAL[look]]
        if missing:
            print('MISSING', look, missing)
        pal[look] = {c: NPC_PAL[look][c] for c in sorted(chars) if c in NPC_PAL[look]}
    data = {'W': R.FRAME_W, 'H': R.FRAME_H, 'AX': R.FRAME_AX, 'AY': R.FRAME_AY, 'pal': pal, 'frames': frames}
    js = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_r17_data.js')
    open(out, 'w', encoding='utf-8').write(js)
    print('frames', len(frames), 'bytes', len(js))
