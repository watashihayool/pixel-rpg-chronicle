# -*- coding: utf-8 -*-
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from r17lib import compose_sheet
from player_pal import PAL
import player_rig as R
import importlib

def render_set(names, armor=None, weapon=True, outfile='_preview.png', scale=5, cols=8):
    import player_poses as PP
    importlib.reload(PP)
    items, labels = [], []
    for n in names:
        p = PP.FRAMES[n]
        L = R.build_layers(p, weapon=weapon)
        items.append(R.compose_view(L, armor or {}, weapon))
        labels.append(n)
    sh = compose_sheet(items, PAL, scale, cols=cols, labels=labels, cell=(70*scale, 66*scale))
    sh.convert('RGB').save(outfile)
    return outfile

if __name__ == '__main__':
    which = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if which == 'attack':
        names = ['over0','over1','over2','over3','over4','over5','rise0','rise1','rise2','rise3','rise4','rise5','skl0','skl1','skl2','skl3','skl4','skl5']
        render_set(names, outfile='_poses_attack.png', scale=4, cols=6)
    elif which == 'move':
        names = ['idle0','idle1','idle0b','walk0','walk1','walk2','walk3','jump','fall','land','hurt']
        render_set(names, outfile='_poses_move.png', scale=4, cols=6)
    else:
        names = ['idle0','idle1','walk0','walk1','walk2','walk3','jump','fall','land','hurt','over1','over3','rise1','rise3','skl1','skl3']
        render_set(names, outfile='_poses_all.png', scale=4, cols=6)
