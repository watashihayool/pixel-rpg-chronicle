# -*- coding: utf-8 -*-
"""라운드 17 픽셀 아트 스튜디오 공통 라이브러리 (손그림 ASCII 스프라이트 → PNG 미리보기 / JS 내보내기)."""
from PIL import Image, ImageDraw, ImageFont
import os, json

FONT_PATH = None
for cand in ['/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf', '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc']:
    if os.path.isfile(cand):
        FONT_PATH = cand
        break


def hex2rgba(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


class Spr:
    """(x,y) -> 팔레트 문자. '.' 은 투명."""
    def __init__(self, w=0, h=0):
        self.px = {}
        self.w = w
        self.h = h

    # ---- 생성 ----
    @staticmethod
    def from_ascii(text, ox=0, oy=0):
        s = Spr()
        rows = [r for r in text.split('\n')]
        while rows and rows[0].strip() == '':
            rows.pop(0)
        while rows and rows[-1].strip() == '':
            rows.pop()
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch not in '. \u3000':
                    s.px[(x + ox, y + oy)] = ch
        return s

    def copy(self):
        s = Spr(self.w, self.h)
        s.px = dict(self.px)
        return s

    def bbox(self):
        if not self.px:
            return None
        xs = [p[0] for p in self.px]
        ys = [p[1] for p in self.px]
        return min(xs), min(ys), max(xs), max(ys)

    def set(self, x, y, c):
        if c is None or c == '.':
            self.px.pop((x, y), None)
        else:
            self.px[(x, y)] = c

    def get(self, x, y):
        return self.px.get((x, y), '.')

    def rect(self, x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.set(xx, yy, c)

    def hline(self, x0, x1, y, c):
        for xx in range(min(x0, x1), max(x0, x1) + 1):
            self.set(xx, y, c)

    def vline(self, x, y0, y1, c):
        for yy in range(min(y0, y1), max(y0, y1) + 1):
            self.set(x, yy, c)

    def line(self, x0, y0, x1, y1, c, thick=1):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            t = i / max(1, n)
            x = int(round(x0 + (x1 - x0) * t))
            y = int(round(y0 + (y1 - y0) * t))
            if thick <= 1:
                self.set(x, y, c)
            else:
                h = thick // 2
                for a in range(thick):
                    for b in range(thick):
                        self.set(x - h + a, y - h + b, c)

    def disc(self, cx, cy, rx, ry, c):
        for yy in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for xx in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx = (xx - cx) / max(1e-6, rx)
                dy = (yy - cy) / max(1e-6, ry)
                if dx * dx + dy * dy <= 1.0:
                    self.set(xx, yy, c)

    def hspan(self, y, x0, x1, c):
        for xx in range(int(x0), int(x1) + 1):
            self.set(xx, y, c)

    def paste(self, other, dx=0, dy=0, mask_skip=None, only=None):
        for (x, y), c in other.px.items():
            if only and c not in only:
                continue
            if mask_skip and c in mask_skip:
                continue
            self.set(x + dx, y + dy, c)
        return self

    def replace(self, a, b):
        for k, v in list(self.px.items()):
            if v == a:
                self.px[k] = b
        return self

    def clear_rect(self, x, y, w, h):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.px.pop((xx, yy), None)

    def outline(self, c, diag=False):
        """외곽선(4방향 또는 8방향) 추가 — 투명 셀 중 채워진 셀과 인접한 곳."""
        add = {}
        for (x, y) in self.px:
            nb = [(1, 0), (-1, 0), (0, 1), (0, -1)]
            if diag:
                nb += [(1, 1), (-1, 1), (1, -1), (-1, -1)]
            for dx, dy in nb:
                q = (x + dx, y + dy)
                if q not in self.px:
                    add[q] = c
        for k, v in add.items():
            self.px[k] = v
        return self

    def mirror_x(self, axis2x):
        """x' = axis2x - x  (axis2x = x_left + x_right)"""
        s = Spr()
        for (x, y), c in self.px.items():
            s.px[(axis2x - x, y)] = c
        return s

    def shift(self, dx, dy):
        s = Spr()
        for (x, y), c in self.px.items():
            s.px[(x + dx, y + dy)] = c
        return s

    def recolor(self, mapping):
        s = Spr(self.w, self.h)
        for k, v in self.px.items():
            s.px[k] = mapping.get(v, v)
        return s

    def to_ascii(self, pad=0):
        bb = self.bbox()
        if not bb:
            return ''
        x0, y0, x1, y1 = bb
        out = []
        for y in range(y0 - pad, y1 + pad + 1):
            row = ''.join(self.get(x, y) for x in range(x0 - pad, x1 + pad + 1))
            out.append(row.rstrip('.'))
        return '\n'.join(out)

    # ---- 렌더 ----
    def to_image(self, pal, scale=6, bg=(206, 226, 198, 255), grid=False, pad=2):
        bb = self.bbox()
        if not bb:
            return Image.new('RGBA', (8, 8), bg)
        x0, y0, x1, y1 = bb
        x0 -= pad; y0 -= pad; x1 += pad; y1 += pad
        w = x1 - x0 + 1
        h = y1 - y0 + 1
        img = Image.new('RGBA', (w, h), bg)
        px = img.load()
        for (x, y), c in self.px.items():
            col = pal.get(c)
            if col is None:
                raise KeyError('팔레트에 없는 문자: %r' % c)
            px[x - x0, y - y0] = hex2rgba(col) if isinstance(col, str) else col
        big = img.resize((w * scale, h * scale), Image.NEAREST)
        if grid:
            d = ImageDraw.Draw(big)
            for i in range(0, w + 1):
                d.line([(i * scale, 0), (i * scale, h * scale)], fill=(0, 0, 0, 30))
            for j in range(0, h + 1):
                d.line([(0, j * scale), (w * scale, j * scale)], fill=(0, 0, 0, 30))
        return big


def compose_sheet(items, pal, scale=6, bg=(206, 226, 198, 255), cols=6, gap=10, labels=None, cell=None):
    """items: Spr 목록 → 격자 시트 PNG."""
    ims = [s.to_image(pal, scale, bg, pad=1) for s in items]
    cw = max(i.width for i in ims) if not cell else cell[0]
    chh = max(i.height for i in ims) if not cell else cell[1]
    lab_h = 22 if labels else 0
    rows = (len(ims) + cols - 1) // cols
    W = cols * (cw + gap) + gap
    H = rows * (chh + gap + lab_h) + gap
    sheet = Image.new('RGBA', (W, H), bg)
    d = ImageDraw.Draw(sheet)
    font = ImageFont.truetype(FONT_PATH, 16) if FONT_PATH else None
    for i, im in enumerate(ims):
        r, c = divmod(i, cols)
        x = gap + c * (cw + gap) + (cw - im.width) // 2
        y = gap + r * (chh + gap + lab_h) + (chh - im.height)
        if labels:
            d.text((gap + c * (cw + gap), y - 20), labels[i], fill=(20, 30, 20, 255), font=font)
        sheet.alpha_composite(im, (x, y))
    return sheet
