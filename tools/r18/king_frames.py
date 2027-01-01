# -*- coding: utf-8 -*-
"""라운드 18 킹 슬라임 — 프레임 목록 (1·2페이즈 대형 킹 + 3페이즈 미니 킹)."""
from r18lib import Spr
import king_body as KB
import king_art as KA
import king_mini as KM

CX, AY = KB.CX, KB.AY
FW, FH = KB.FW, KB.FH

# name: (W, H, expr, frame_idx, dy, crown_bounce, crown_gap, puddle)
BIG = {
    'idle0': dict(W=101, H=79, expr='idle', frame=0, bounce=0),
    'idle1': dict(W=99,  H=81, expr='idle', frame=1, bounce=1),
    'idle2': dict(W=102, H=77, expr='idle', frame=2, bounce=0),
    'idle3': dict(W=100, H=80, expr='idle', frame=3, bounce=1),
    'squash': dict(W=113, H=65, expr='focus', frame=0, bounce=0, gap=8),
    'jump':   dict(W=89,  H=94, expr='jump',  frame=1, bounce=2, gap=9),
    'slam':   dict(W=121, H=57, expr='slam',  frame=2, bounce=1, gap=7),
    'recover': dict(W=97, H=83, expr='idle', frame=1, bounce=1, gap=10),
    'hurt':   dict(W=103, H=75, expr='hurt', frame=3, bounce=1, gap=10),
    'roar':   dict(W=101, H=81, expr='roar', frame=1, bounce=0, gap=10),
    'crown_only': None,
}


def build_big(name):
    cfg = BIG[name]
    W, H = cfg['W'], cfg['H']
    gap = cfg.get('gap', 10)
    top = AY - H
    crown_base = top + gap
    s, _ = KA.build_body_sprite(W=W, H=H, expr=cfg['expr'], frame=cfg['frame'], crown=True,
                                crown_bounce=cfg['bounce'], crown_base=crown_base)
    return s


def split_layers(s, crown_spr, crown_rect):
    """본체 레이어(왕관 제외)와 왕관 레이어로 분리해 정규화."""
    body = Spr(FW, FH)
    for (x, y), c in s.px.items():
        body.set(x, y, c)
    # 왕관이 덮은 위쪽 픽셀은 본체 레이어에서 제거 (왕관 레이어가 그 위에 그려진다)
    for (x, y) in crown_spr.px:
        body.px.pop((x, y), None)
    return body, crown_spr


def build_all():
    """{'big': {name: (bodySpr, crownSpr)}, 'mini': {...}}"""
    big = {}
    for name in BIG:
        if BIG[name] is None:
            continue
        cfg = BIG[name]
        W, H = cfg['W'], cfg['H']
        gap = cfg.get('gap', 10)
        top = AY - H
        crown_base = top + gap
        s, _ = KA.build_body_sprite(W=W, H=H, expr=cfg['expr'], frame=cfg['frame'], crown=False)
        KA.add_crown_shadow(s, CX, crown_base, cfg['bounce'])
        crown = KA.KC.build_crown(CX, crown_base, cfg['bounce'])
        body, crown = split_layers(s, crown, None)
        big[name] = (body, crown)
    mini = {}
    for i in range(3):
        mini['dizzy%d' % i] = KM.build_mini_dizzy(i)
    for i in range(4):
        mini['roll%d' % i] = KM.build_mini_roll(i)
    return {'big': big, 'mini': mini}


if __name__ == '__main__':
    allf = build_all()
    for nm, (b, c) in allf['big'].items():
        bb = b.bbox(); cb = c.bbox()
        print('%-8s body %s  crown %s' % (nm, bb, cb))
    for nm, s in allf['mini'].items():
        print('%-8s %s' % (nm, s.bbox()))
