#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2027-01-01 라운드 15b (?v=20270101b) 「대표 스크린샷 육안 점검 후 집중 폴리싱 3건」 검증

 A. 정적 검사
   A1  index.html 캐시 쿼리 ?v=20270101b 10곳 · 이전 ?v=20270101a 0곳 · 타이틀 0.2v · NB2 URL ?v=20261229r 유지
   A2  css/style.css 맨 끝 라운드 15b 모바일 블록 — 4줄 분리(터치 14px · 독 84px · 퀵/스킬 146px · 소통창 220px), px 고정
   A3  render.js 크리 별폭발 — 숫자 박스(inBox) 밖으로만 뻗음 · 밝은 금색(#fffbe0/#fff2a8/#ffe066) · 기존 주황 버스트 색 제거 · 숫자보다 먼저(뒤) 그림
   A4  engine.js 몬스터 피격 데미지 숫자 시작 y = cyp - 34 (30px 상향 · HP 바와 분리) · world.js 보스 표지판 GY - 146
   A5  README 라운드 15b 절 · ?v=20270101b · 라운드 15 절 유지

 B. 로컬 실행(Playwright)
   B1  로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · 실패 요청 0
   B2  PC 1440×810 하단 UI 박스(소통창·스킬·퀵·독) = 라운드 15 와 동일 (PC 레이아웃 불변)
   B3  PC 1280×720 하단 UI 박스 = 라운드 15 와 동일
   B4  모바일 390×844 — 터치 조작·메뉴 독·퀵슬롯·스킬 슬롯·소통창(접힘/펼침)·HUD·캔버스 서로 0px 겹침 · 화면 안
   B5  모바일 — 퀵슬롯·스킬 슬롯·독·터치버튼 모두 표시되고 캔버스(0~219) 아래에서 시작
   B6  해는 화면당 1개 — town(cam 44·480)·meadow(cam 175) 캔버스에서 해 코어(#fffbe4) 클러스터 = 1개, 위치 (422, 28)
   B7  마을 합성본 r15_village_full.png 에도 해 1개 (합성 스크립트 수정 확인)
   B8  치명타 숫자 가독성 — 강제 치명타 후 숫자 스프라이트가 HP 바·남은 HP 숫자 위로 완전히 분리 · 골드 램프/외곽선 선명 · 구 주황 버스트 색 0
"""
import functools, http.server, os, socketserver, threading, json, sys
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
VER = '?v=20270101b'
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


def sun_clusters_pil(im, y1=110):
    """PIL 이미지(640×270 또는 2× 합성본)에서 해 코어 #fffbe4 클러스터 목록 [(cx, cy, n)] 반환."""
    if im.size != (640, 270):
        im = im.resize((640, 270), Image.NEAREST)
    px = im.load()
    w, h = im.size
    hit = set()
    for yy in range(0, min(y1, h)):
        for xx in range(w):
            r, g, b = px[xx, yy]
            if abs(r - 255) <= 3 and abs(g - 251) <= 3 and abs(b - 228) <= 4:
                hit.add((xx, yy))
    seen = set(); clusters = []
    for pt in list(hit):
        if pt in seen: continue
        st = [pt]; seen.add(pt); n = 0; x0 = 999; x1 = -1; y0 = 999; y1b = -1
        while st:
            cx, cy = st.pop(); n += 1
            x0 = min(x0, cx); x1 = max(x1, cx); y0 = min(y0, cy); y1b = max(y1b, cy)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (cx + dx, cy + dy)
                if q in hit and q not in seen:
                    seen.add(q); st.append(q)
        if n >= 6: clusters.append(((x0 + x1) / 2, (y0 + y1b) / 2, n))
    return clusters


# ============================================================
# A. 정적 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
eng = js_src['engine.js']; rnd = js_src['render.js']; art = js_src['art.js']; wrl = js_src['world.js']
css = open(os.path.join(ROOT, 'css', 'style.css'), encoding='utf-8').read()
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20270101b 10곳 · 이전 ?v=20270101a 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 URL ?v=20261229r 유지',
      index_html.count(VER) == 10 and '?v=20270101a' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html
      and "assets/sprites/nb2/' + name + '.png?v=20261229r'" in art,
      index_html.count(VER))

mob = css[css.index('2027-01-01 라운드 15b — 모바일(390×844) 하단 UI 겹침 제거'):]
check('A2. style.css 맨 끝 라운드 15b 모바일 블록 — 독 bottom 84px(버튼 42px) · 퀵/스킬 bottom 146px(46px) · 소통창 bottom 220px · 터치 bottom 14px · px 고정 · PC 규칙 밖',
      '2027-01-01 라운드 15b — 모바일(390×844) 하단 UI 겹침 제거' in css
      and '@media (max-width: 760px), (max-height: 520px) and (pointer: coarse) {' in mob
      and '#bottom-dock { position: fixed; left: 50%; bottom: 84px; transform: translateX(-50%); gap: 3px; padding: 3px; font-size: 13px; z-index: 20; }' in mob
      and '.dock-btn { width: 42px; height: 42px; }' in mob
      and '#quick-slots { position: fixed; left: 50%; bottom: 146px; transform: translateX(-50%); gap: 6px; font-size: 10px; z-index: 21; }' in mob
      and '.quick-slot { width: 46px; height: 46px; }' in mob
      and '#skill-slots { position: fixed; right: 8px; bottom: 146px; gap: 4px; font-size: 10px; z-index: 22; }' in mob
      and '.skill-slot { width: 46px; height: 46px; }' in mob
      and '#chat-panel { position: fixed; left: 8px; bottom: 220px; width: 234px; font-size: 12px; z-index: 23; }' in mob
      and '#touch-left, #touch-right { position: fixed; bottom: 14px; }' in mob
      and css.rstrip().endswith('}') and mob.count('@media') == 1,
      len(mob))

check('A3. render.js 크리 별폭발 — 숫자 박스 비움(inBox · hw = sp.w/2+4 · hh = sp.h/2+3) · 박스 밖 2px 밝은 금색(#fffbe0/#fff2a8/#ffe066) · 투명도 0.66/0.8 · 구 주황 버스트(#c8480e/#e8641e/#ff8a2e) 제거 · 숫자보다 먼저(뒤) 그린다',
      'const hw = sp.w / 2 + 4, hh = sp.h / 2 + 3;' in rnd and 'const inBox = function (qx, qy)' in rnd
      and rnd.count('if (inBox(qx, qy)) continue;') == 2 and 'ctx.globalAlpha = alpha * 0.66;' in rnd and 'ctx.globalAlpha = alpha * 0.8;' in rnd
      and "'#fffbe0' : (d > len * 0.4 ? '#fff2a8' : '#ffe066')" in rnd
      and '#c8480e' not in rnd and '#e8641e' not in rnd and "'#ff8a2e'" not in rnd.split('function drawPixelFloat')[1].split('function drawFx')[0]
      and rnd.index('if (style === \'crit\') {\n      // 크리티컬 별폭발') < rnd.index('ctx.drawImage(sp.c, Math.round(px - sp.w / 2), dy);')
      and 'rt.fx.forEach(function (fx) { drawFx(g, fx, camX); });' in rnd
      and rnd.index('rt.fx.forEach(function (fx) { drawFx(g, fx, camX); });') < rnd.index('rt.floats.forEach(function (f) { if (floatStyleOf(f)) drawPixelFloat(g, f, camX); });'),
      'critburst')

check('A4. engine.js 몬스터 피격 데미지 숫자 시작 y = cyp - 34 (30px 상향) · 공격/치명 스타일·스태거·중력 그대로 · world.js 보스 표지판 GY - 146',
      "pushFloat(cxp, cyp - 34, (crit ? '치명 ' : '') + fmt2(Math.round(dmg * 100) / 100), crit ? '#ffd94a' : '#ffffff', { size: crit ? 10 : 8.2, life: 0.72, vy: crit ? -58 : -44, grav: 190, style: crit ? 'crit' : 'dmg' });" in eng
      and "f.oy = -(n % 3) * 9;" in eng and "if (f.grav) f.vy += f.grav * dt; else f.vy *= 0.96;" in eng
      and "{ x: 336, y: GY - 146, text: '왕의 영역' }" in wrl,
      'yoff')

check('A5. README 라운드 15b 절 — ?v=20270101b · 라운드 15 절 유지',
      '## 2027-01-01 라운드 15b' in readme and '?v=20270101b' in readme and '## 2027-01-01 라운드 15 ' in readme,
      'readme')

# ============================================================
# 로컬 서버
# ============================================================
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'

errors, fails = [], []
MEASURE = """(sels) => {
  const out = {};
  for (const s of sels) out[s] = Array.from(document.querySelectorAll(s)).map((el) => {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1), display: cs.display };
  });
  return JSON.stringify({ vw: innerWidth, vh: innerHeight, boxes: out });
}"""


def overlap(a, b):
    return not (a['right'] <= b['x'] + 0.01 or b['right'] <= a['x'] + 0.01 or a['bottom'] <= b['y'] + 0.01 or b['bottom'] <= a['y'] + 0.01)


with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])

    # ---------- PC 1440×810 ----------
    ctx = b.new_context(viewport={'width': 1440, 'height': 810})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(800)
    ev = lambda js, arg=None: page.evaluate(js) if arg is None else page.evaluate(js, arg)

    def fresh_desktop():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(600)
        page.click('#btn-new'); page.wait_for_timeout(400)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(350)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); __SLIME__.Engine.debug.warp('meadow', 175)")
        page.wait_for_timeout(400)

    fresh_desktop()
    check('B1. 로컬 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔/페이지 에러 0 · 실패 요청 0',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [] and fails == [], (resp.status, errors[:2], fails[:2]))

    SELS = ['#chat-panel', '#skill-slots', '#quick-slots', '#bottom-dock']
    d1440 = json.loads(ev(MEASURE, SELS))['boxes']
    EXP1440 = {'#chat-panel': (10.1, 631.2, 327.6, 138.5), '#skill-slots': (1270.9, 666.8, 155.7, 89.5),
               '#quick-slots': (621.2, 646.1, 197.6, 59.7), '#bottom-dock': (595.3, 734.8, 249.4, 66.8)}

    def box_ok(got, exp):
        g = got[0]
        return all(abs(g[k] - v) <= 0.8 for k, v in zip(['x', 'y', 'w', 'h'], exp))

    check('B2. PC 1440×810 하단 UI 박스 = 라운드 15 와 동일 (소통창 10.1,631.2 327.6×138.5 · 스킬 1270.9,666.8 155.7×89.5 · 퀵 621.2,646.1 197.6×59.7 · 독 595.3,734.8 249.4×66.8) — PC 레이아웃 불변',
          all(box_ok(d1440[k], EXP1440[k]) for k in SELS),
          {k: (d1440[k][0]['x'], d1440[k][0]['y'], d1440[k][0]['w'], d1440[k][0]['h']) for k in SELS})

    # ---------- PC 1280×720 ----------
    ctx2 = b.new_context(viewport={'width': 1280, 'height': 720})
    pg2 = ctx2.new_page()
    pg2.goto(URL, wait_until='load'); pg2.wait_for_timeout(700)
    pg2.click('#btn-new'); pg2.wait_for_timeout(400)
    if pg2.is_visible('#confirm-new-yes'):
        pg2.click('#confirm-new-yes'); pg2.wait_for_timeout(350)
    pg2.evaluate("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); __SLIME__.Engine.debug.warp('meadow', 175)")
    pg2.wait_for_timeout(400)
    d1280 = json.loads(pg2.evaluate(MEASURE, SELS))['boxes']
    EXP1280 = {'#chat-panel': (9.0, 562.5, 291.2, 121.7), '#skill-slots': (1113.5, 585.0, 154.5, 87.2),
               '#quick-slots': (542.2, 567.7, 195.6, 59.7), '#bottom-dock': (516.9, 646.7, 246.2, 65.9)}
    check('B3. PC 1280×720 하단 UI 박스 = 라운드 15 와 동일 — PC 레이아웃 불변',
          all(box_ok(d1280[k], EXP1280[k]) for k in SELS),
          {k: (d1280[k][0]['x'], d1280[k][0]['y'], d1280[k][0]['w'], d1280[k][0]['h']) for k in SELS})
    ctx2.close()

    # ---------- B6: 해는 화면당 1개 (PC 페이지) ----------
    SUN_JS = """(() => { const c = document.getElementById('game'); const d = c.getContext('2d').getImageData(0, 0, 480, 270).data;
      const hit = new Uint8Array(480 * 270);
      for (let i = 0; i < 480 * 270; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
        // 해 본체 3색(#ffef9a · #fff4b8 · #fffbe4) — 구름·하늘에는 없는 색 (구름에 일부 가려도 외곽 호가 남는다)
        if ((Math.abs(r - 255) <= 3 && Math.abs(g - 239) <= 3 && Math.abs(b - 154) <= 4) || (Math.abs(r - 255) <= 3 && Math.abs(g - 244) <= 3 && Math.abs(b - 184) <= 4) || (Math.abs(r - 255) <= 3 && Math.abs(g - 251) <= 3 && Math.abs(b - 228) <= 4)) hit[i] = 1; }
      const seen = new Uint8Array(480 * 270); const cl = [];
      for (let i = 0; i < 480 * 270; i++) { if (!hit[i] || seen[i]) continue;
        let n = 0, x0 = 999, x1 = -1, y0 = 999, y1 = -1; const st = [i]; seen[i] = 1;
        while (st.length) { const j = st.pop(); const x = j % 480, y = (j - x) / 480; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          if (x > 0 && hit[j - 1] && !seen[j - 1]) { seen[j - 1] = 1; st.push(j - 1); }
          if (x < 479 && hit[j + 1] && !seen[j + 1]) { seen[j + 1] = 1; st.push(j + 1); }
          if (y > 0 && hit[j - 480] && !seen[j - 480]) { seen[j - 480] = 1; st.push(j - 480); }
          if (y < 269 && hit[j + 480] && !seen[j + 480]) { seen[j + 480] = 1; st.push(j + 480); } }
        if (n >= 12) cl.push({ n: n, cx: Math.round((x0 + x1) / 2), cy: Math.round((y0 + y1) / 2), x0: x0, x1: x1, w: x1 - x0 + 1, h: y1 - y0 + 1 }); }
      return JSON.stringify(cl); })()"""
    suns = {}
    for mid, cam in [('town', 44), ('town', 480), ('meadow', 175)]:
        ev(f"__SLIME__.Engine.debug.warp('{mid}', {cam})"); page.wait_for_timeout(420)
        suns[f'{mid}@{cam}'] = json.loads(ev(SUN_JS))
    check('B6. 하늘의 해는 화면당 정확히 1개 (고정 패럴랙스) — town cam 44/480 · meadow cam 175 각 캔버스에 해(#ffef9a/#fff4b8/#fffbe4) 클러스터 1개 · 해 영역 x 400~446 · y 6~50 안 (구름에 일부 가려도 1개)',
          all(len(v) == 1 and 400 <= v[0]['cx'] <= 446 and 6 <= v[0]['cy'] <= 50 and v[0]['w'] <= 44 for v in suns.values()),
          suns)

    # ---------- B8: 치명타 숫자 가독성 (초원 · 강제 치명) ----------
    fresh_desktop()
    ev("""(() => { window.__rafQ = []; window.__vt = performance.now(); window.requestAnimationFrame = function (cb) { window.__rafQ.push(cb); return 0; }; })()""")
    page.wait_for_timeout(130)
    ev("document.getElementById('toast-wrap').style.visibility = 'hidden'; __SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue();")

    def step(n=1, ms=16):
        ev("""([n, ms]) => { for (let i = 0; i < n; i++) { const q = window.__rafQ; window.__rafQ = []; window.__vt += ms; const ts = window.__vt; q.forEach(function (cb) { cb(ts); }); } }""", [n, ms])

    ev("__SLIME__.Engine.debug.warp('meadow', 175)"); step(6)
    ev("""(() => { const E = SL.Engine; E.P.x = 170; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1; E.P.attackCd = 0;
      const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: 60 }); E.setEquip(w.uid);
      const g = E.rt.monsters.green_A; g.alive = true; g.hp = 388; g.maxHp = 388; g.hpGhost = 388; g.x = 214; g.homeX = 214; g.state = 'idle'; g.vx = 0; g.cd = 999; g.jy = 0; g.knockT = 0; g.knockVx = 0; g.hitFlash = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    step(3)
    ev("""(() => { const E = SL.Engine; E.P.attackCd = 0; const r = Math.random; Math.random = () => 0.0; E.attack(); Math.random = r; })()""")
    step(12)
    geo = json.loads(ev("""(() => { const E = SL.Engine, g = E.rt.monsters.green_A; const f = E.rt.floats.find(x => x.style === 'crit');
      const chars = String(f.text).replace(/^치명\\s*/, '').replace(/[^0-9.,]/g, '').length; const sc = 3;
      const w = 2 + chars * 6 * sc - sc, h = 2 + 7 * sc; const px = Math.round(f.x - E.rt.cam.x + (f.ox || 0)), py = Math.round(f.y + (f.oy || 0));
      const big = (f.t / f.life) < 0.07 ? 1 : 0; const dy = Math.round(py + 16 + (big ? 3 : 0) - (2 + 7 * (sc + big)));
      const topY = 208 + g.jy - E.SIZES.green.h - 12; const hpTextY = topY - 6.5;
      return JSON.stringify({ text: f.text, t: +f.t.toFixed(3), y: +f.y.toFixed(1), px: px, py: py, dy: dy, w: w, h: h, big: big,
        digitsTop: dy + 1, digitsBottom: dy + 22, hpBarTop: topY - 3.2, hpTextY: hpTextY, labelY: dy - 5 }); })()"""))
    crit_region = ev("""(() => { const x = document.getElementById('game').getContext('2d'); const d = x.getImageData(150, 90, 150, 80).data;
      let gold = 0, ol = 0, oldBurst = 0;
      for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2];
        if ((Math.abs(r - 255) <= 4 && Math.abs(g - 251) <= 4 && Math.abs(b - 224) <= 5) || (Math.abs(r - 255) <= 4 && Math.abs(g - 242) <= 5 && Math.abs(b - 168) <= 6) || (Math.abs(r - 255) <= 4 && Math.abs(g - 224) <= 5 && Math.abs(b - 102) <= 6) || (Math.abs(r - 255) <= 4 && Math.abs(g - 217) <= 5 && Math.abs(b - 74) <= 6)) gold++;
        if (Math.abs(r - 74) <= 4 && Math.abs(g - 20) <= 4 && Math.abs(b - 6) <= 4) ol++;
        if ((Math.abs(r - 200) <= 6 && Math.abs(g - 72) <= 6 && Math.abs(b - 14) <= 8) || (Math.abs(r - 232) <= 6 && Math.abs(g - 100) <= 6 && Math.abs(b - 30) <= 8) || (Math.abs(r - 255) <= 5 && Math.abs(g - 138) <= 5 && Math.abs(b - 46) <= 6)) oldBurst++; }
      return JSON.stringify({ gold: gold, ol: ol, oldBurst: oldBurst }); })()""")
    cr = json.loads(crit_region)
    check('B8. 치명타 숫자 가독성 — 강제 치명타 「치명 …」 · 숫자 스프라이트(23px)가 몬스터 HP 바·남은 HP 숫자 위로 완전히 분리(숫자 아래끝 < HP 숫자 중심-3) · 「치명」 라벨도 HP 줄 위 · 골드 램프 ≥ 120 · 외곽선 ≥ 120 · 구 주황 버스트 색(#c8480e/#e8641e/#ff8a2e) 0px',
          geo['text'].startswith('치명 ') and geo['digitsBottom'] < geo['hpTextY'] - 3 and geo['labelY'] < geo['hpTextY'] - 4
          and geo['digitsBottom'] < geo['hpBarTop'] and cr['gold'] >= 120 and cr['ol'] >= 120 and cr['oldBurst'] == 0,
          (geo, cr))
    page.screenshot(path=f'{SHOTS}/_r15b_crit_check.png')
    ctx.close()

    # ---------- B4·B5: 모바일 390×844 ----------
    mctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    mp = mctx.new_page()
    mp.on('console', lambda m: errors.append(f'[m:{m.type}] {m.text}') if m.type == 'error' else None)
    mp.on('pageerror', lambda e: errors.append(f'[m:pageerror] {e}'))
    mp.goto(URL, wait_until='load'); mp.wait_for_timeout(800)
    mp.tap('#btn-new'); mp.wait_for_timeout(600)
    if mp.is_visible('#confirm-new-yes'):
        mp.tap('#confirm-new-yes'); mp.wait_for_timeout(400)
    mp.evaluate("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); document.getElementById('toast-wrap').style.visibility = 'hidden'; __SLIME__.Engine.debug.warp('meadow', 190)")
    mp.wait_for_timeout(500)

    MSELS = ['#stage', '#hud-left', '#hud-right', '#chat-panel', '#skill-slots', '#quick-slots', '#bottom-dock', '#touch-left', '#touch-right']
    m = json.loads(mp.evaluate(MEASURE, MSELS))

    def first(boxes, k):
        return boxes[k][0]

    keys = ['#skill-slots', '#quick-slots', '#bottom-dock', '#touch-left', '#touch-right', '#chat-panel', '#hud-left', '#hud-right']
    coll = {}
    for k in keys:
        coll[k] = first(m['boxes'], k)
    stg = first(m['boxes'], '#stage')
    overlaps = []
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            if overlap(coll[keys[i]], coll[keys[j]]):
                overlaps.append((keys[i], keys[j]))
    inside = all(c['x'] >= -0.01 and c['y'] >= -0.01 and c['right'] <= 390.01 and c['bottom'] <= 844.01 for c in coll.values())
    ctrl_below_canvas = all(coll[k]['y'] >= stg['bottom'] for k in ('#skill-slots', '#quick-slots', '#bottom-dock', '#touch-left', '#touch-right'))
    check('B4. 모바일 390×844 (소통창 접힘) — 스킬 슬롯 · 퀵슬롯 · 메뉴 독 · 터치 좌/우 · 소통창 · HUD 어떤 쌍도 0px 겹침 없음 · 조작 UI 는 캔버스(0~219) 아래 · 모두 화면 안',
          overlaps == [] and inside and ctrl_below_canvas,
          {'overlaps': overlaps, 'inside': inside, 'ctrl_below_canvas': ctrl_below_canvas, 'boxes': {k: (coll[k]['x'], coll[k]['y'], coll[k]['right'], coll[k]['bottom']) for k in keys + ['#stage']}})

    # 펼친 소통창에서도 겹침 0
    mp.evaluate("(() => { const p = document.getElementById('chat-panel'); if (p.classList.contains('collapsed')) document.getElementById('chat-toggle').click(); })()")
    mp.wait_for_timeout(250)
    m2 = json.loads(mp.evaluate(MEASURE, MSELS))
    coll2 = {k: first(m2['boxes'], k) for k in keys}
    ov2 = []
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            if overlap(coll2[keys[i]], coll2[keys[j]]):
                ov2.append((keys[i], keys[j]))
    check('B4b. 모바일 390×844 (소통창 펼침) — 펼친 소통창(234×114)도 독·스킬·퀵·터치·HUD 와 0px 겹침 · 화면 안',
          ov2 == [] and all(c['x'] >= -0.01 and c['right'] <= 390.01 and c['bottom'] <= 844.01 for c in coll2.values()) and coll2['#chat-panel']['y'] >= coll['#stage']['bottom'],
          {'overlaps': ov2, 'chat': (coll2['#chat-panel']['x'], coll2['#chat-panel']['y'], coll2['#chat-panel']['right'], coll2['#chat-panel']['bottom'])})
    mp.evaluate("(() => { const p = document.getElementById('chat-panel'); if (!p.classList.contains('collapsed')) document.getElementById('chat-toggle').click(); })()")
    mp.wait_for_timeout(200)

    qs = json.loads(mp.evaluate("""JSON.stringify({ qs: Array.from(document.querySelectorAll('#quick-slots .quick-slot')).map(e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, vis: getComputedStyle(e.parentElement).display !== 'none' }; }),
      sk: Array.from(document.querySelectorAll('#skill-slots .skill-slot')).map(e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height }; }),
      dock: Array.from(document.querySelectorAll('#bottom-dock .dock-btn')).map(e => e.getBoundingClientRect().width),
      touch: ['t-left','t-right','t-jump','t-potion','t-skill','t-attack'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return { w: r.width, h: r.height }; }) })"""))
    check('B5. 모바일 — 퀵슬롯 3칸(46×46) · 스킬 슬롯 2칸(46×46) · 독 4버튼(42) · 터치 6버튼 모두 표시 · 캔버스(0~219) 아래에서 시작(겹침 0)',
          len(qs['qs']) == 3 and all(q['w'] == 46 and q['h'] == 46 and q['vis'] for q in qs['qs'])
          and len(qs['sk']) == 2 and all(s['w'] == 46 and s['h'] == 46 for s in qs['sk'])
          and len(qs['dock']) == 4 and all(abs(d - 42) <= 0.6 for d in qs['dock'])
          and len(qs['touch']) == 6 and all(t['w'] >= 48 and t['h'] >= 48 for t in qs['touch']),
          qs)

    vfull_path = f'{SHOTS}/r15_village_full.png'
    vfull = Image.open(vfull_path).convert('RGB') if os.path.isfile(vfull_path) else None
    vcl = sun_clusters_pil(vfull) if vfull is not None else []
    check('B7. 마을 합성본 r15_village_full.png 에도 해 1개 — 해 코어(#fffbe4) 클러스터 1개 · 중심 x ≈ 422 (왼쪽 뷰의 해) · 오른쪽 160px 몫에 두 번째 해 없음',
          vfull is not None and len(vcl) == 1 and abs(vcl[0][0] - 422) <= 3,
          (vfull.size if vfull is not None else None, vcl))
    check('B9. 콘솔 에러 0 · 페이지 에러 0 · 실패 요청 0', errors == [] and fails == [], (errors[:3], fails[:3]))
    mctx.close()
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:900]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round15b.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
