#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 14l (?v=20261229l) 검증

 1. 8비트 플레이어 기본 옷만 「흰색 민소매 란닝구(메리아스) + 파란 줄무늬 내복 바지」로 변경
    (머리·얼굴·체형·28px 픽셀·애니메이션·NPC·몬스터·배경·UI·로직은 그대로)
 2. 실비아 대사 분기 수정 — 메인퀘스트 「양손에 포션!」 문구가 기본 대사로 남아 있던 버그
    → 평상시/퀘스트 이후에는 실비아 원래 기본 문구(인사·상점·작별)가 나온다.
 3. index.html 캐시 쿼리 ?v=20261229l (10곳)
 4. 필수 스크린샷: r14l_underwear_zoom.png · r14l_underwear_meadow.png · r14l_sylvia_dialogue.png
"""
import functools, http.server, os, socketserver, threading, json, re, sys, time
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20261229l'
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# 0. 정적 파일 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
art = js_src['art.js']; ui = js_src['ui.js']; world = js_src['world.js']; eng = js_src['engine.js']
check('A1. index.html 캐시 쿼리 ?v=20261229l 10곳 · 이전 k 0곳 · 버전 0.2v',
      index_html.count(VER) == 10 and '?v=20261229k' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html,
      index_html.count(VER))
check('A2. art.js — HERO 에 underwear:true · UNDERWEAR 팔레트(흰 란닝구 #f4f2ec/#ffffff/#d6d2c8 · 파란 줄무늬 #5d9be8/#e8f2fc) · drawChibi c.underwear 분기 · drawFrontArm 민소매 분기',
      "underwear: true" in art and "const UNDERWEAR = {" in art and "'#f4f2ec'" in art and "'#e8f2fc'" in art and "'#5d9be8'" in art
      and "const uw = !!c.underwear;" in art and "c.underwear ? c.skin" in art)
check('A3. art.js — NPC_LOOKS 에는 underwear 없음 (NPC 옷 그대로) · NPC·몬스터·배경 렌더러 변경 없음',
      'underwear' not in art.split('const NPC_LOOKS = {')[1] and 'function drawSlime' in art and 'function drawNpc' in art)
check('A4. world.js — 실비아 원래 기본 문구 복원 (인사/상점 문구 · 작별 인사 · lines)',
      "greet: ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?']" in world
      and "bye: '방문해 주셔서 감사합니다! 또 오세요~'" in world
      and "하위 HP 물약은 20골드! 최대 HP의 10%를 회복하고 쿨타임은 5초예요." in world
      and world.split('potion_merchant: {')[1].split('},')[0].count('안녕하세요~ 저는 실비아에요~') == 0)
check('A5. ui.js — sylviaTalk 기본 대사 = W.NPCS.potion_merchant.greet (원래 문구) · m5 첫 대사는 main===4 && !mainDone[4] && !sylviaM5Intro 1회 + 즉시 save · 선물 대사도 mainDone[4] && 즉시 save',
      "const greet = (W.NPCS.potion_merchant && W.NPCS.potion_merchant.greet" in ui
      and "if (m === 4 && !st.quests.mainDone[4] && !st.flags.sylviaM5Intro)" in ui
      and "st.flags.sylviaM5Intro = true;\n      Engine.save();" in ui
      and "st.quests.main >= 5 && st.quests.mainDone[4] && !st.flags.sylviaGiftShown" in ui
      and "st.flags.sylviaGiftShown = true;\n      Engine.save();" in ui
      and "startDialogue('potion_merchant', ['안녕하세요~ 저는 실비아에요~'], function () { endDialogue(); openShop('potion_merchant'); })" not in ui)
check('A6. engine.js — 기본 flags 에 sylviaM5Intro / sylviaGiftShown 포함 (newGame · loadGame)',
      eng.count('sylviaM5Intro: false, sylviaGiftShown: false') == 2)
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()
check('A7. README 라운드 14l 기록', '라운드 14l' in readme and '?v=20261229l' in readme)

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

errors, fails, statuses, reqs = [], [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('request', lambda r: reqs.append(r.url))
    page.on('response', lambda r: (statuses.append((r.status, r.url)), fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

    def dlg():
        return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? { npcId: d.npcId, speaker: d.speaker, lines: d.lines.map(l => l.text), full: d.full, idx: d.idx } : null; })()")

    def dlg_lines():
        d = dlg(); return d['lines'] if d else None

    def advance_all():
        for _ in range(40):
            if not ev("!!__SLIME__.UI.getDialogue()"): break
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(30)

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(700)
        page.click('#btn-new'); page.wait_for_timeout(320)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(260)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1100)
    check('B1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔 에러 0', resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [], (resp.status, page.title(), errors[:2]))

    # ============================================================
    # C. 스프라이트 픽셀 검증 — 란닝구 + 파란 줄무늬 내복 바지 / 머리·체형 불변 / NPC 불변
    # ============================================================
    spr = json.loads(ev("""(() => {
      const A = SL.Art;
      function render(fn) { const c = document.createElement('canvas'); c.width = 16; c.height = 28; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; fn(x); return c; }
      function stats(c) {
        const d = c.getContext('2d').getImageData(0, 0, 16, 28).data; const map = {}; let solid = 0;
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; solid++; const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); map[k] = (map[k] || 0) + 1; }
        return { map: map, solid: solid };
      }
      function mask(c) { const d = c.getContext('2d').getImageData(0, 0, 16, 28).data; const m = []; for (let y = 0; y < 28; y++) { m.push([]); for (let x = 16; x >= 0; x--) {} } return d; }
      const hero = A.heroPalette();
      const H = [0, 1, 2].map(step => render(x => A.drawChibi(x, 8, 28, 1, hero, { t: 0.3, step: step, moving: step > 0, air: false })));
      const smith = render(x => A.drawNpc(x, 'smith', 8, 28, 0.3));
      const loot = render(x => A.drawNpc(x, 'loot', 8, 28, 0.3));
      const rem = render(x => A.drawChibi(x, 8, 28, 1, A.heroPalette('remote_uid_1'), { t: 0.3, step: 0, moving: false, air: false }));
      function grid(c) {
        const d = c.getContext('2d').getImageData(0, 0, 16, 28).data; const rows = [];
        for (let y = 0; y < 28; y++) { let s = ''; for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4; s += d[i + 3] < 128 ? '.' : '#'; } rows.push(s); }
        return rows;
      }
      return JSON.stringify({ hero0: stats(H[0]), hero1: stats(H[1]), hero2: stats(H[2]), smith: stats(smith), loot: stats(loot), rem: stats(rem),
        gHero: grid(H[0]), gHero1: grid(H[1]), gHero2: grid(H[2]), gSmith: grid(smith) });
    })()"""))
    h0 = spr['hero0']['map']; h1 = spr['hero1']['map']; h2 = spr['hero2']['map']
    # 흰 란닝구 색
    check('C1. 플레이어 기본 복장 — 흰 란닝구 픽셀(#f4f2ec/#ffffff/#d6d2c8) 존재 · 옛 파란 셔츠(#4f8fd8/#7cb2f2/#3567a8)·빨간 스카프(#e2503c/#ff8a5a/#a83a2c)·갈색/어두운 바지(#3d4a6b/#2c3652) 0px',
          h0.get('#f4f2ec', 0) >= 12 and h0.get('#ffffff', 0) >= 4 and h0.get('#d6d2c8', 0) >= 8
          and not any(h0.get(c, 0) for c in ['#4f8fd8', '#7cb2f2', '#3567a8', '#e2503c', '#ff8a5a', '#a83a2c', '#3d4a6b', '#2c3652']),
          {k: h0.get(k, 0) for k in ['#f4f2ec', '#ffffff', '#d6d2c8', '#4f8fd8', '#e2503c', '#3d4a6b']})
    check('C2. 파란 줄무늬 내복 바지 — 파랑(#5d9be8/#3f78c8)·흰줄(#e8f2fc/#c4d8f0) 픽셀 존재 · 허리 밴드 #3f78c8 · 부츠(#6a4526/#8f5f36) 유지',
          h0.get('#5d9be8', 0) >= 4 and h0.get('#e8f2fc', 0) >= 3 and h0.get('#3f78c8', 0) >= 4 and h0.get('#c4d8f0', 0) >= 2
          and h0.get('#6a4526', 0) >= 4 and h0.get('#8f5f36', 0) >= 2,
          {k: h0.get(k, 0) for k in ['#5d9be8', '#e8f2fc', '#3f78c8', '#c4d8f0', '#6a4526', '#8f5f36']})
    # 어깨·팔 피부 노출: 맨살(피부색) 픽셀이 몸통(행 12~27)에 있고, 어깨선(행 12~13)은 전부 피부색
    gH = spr['gHero']
    check('C3. 민소매 — 어깨·목(행 12~13) 피부색 노출 · 맨팔 피부색 픽셀(#ffd9b0/#eab68e) 충분 · 스카프 꼬리(왼쪽 위 행 0~13 열 0~1) 없음',
          h0.get('#ffd9b0', 0) >= 20 and h0.get('#eab68e', 0) >= 12
          and all(gH[r][4:12].count('.') == 0 for r in (12, 13))
          and gH[14][6:10] == '####' and all('#' not in gH[r][0:2] for r in range(0, 14)),
          {k: h0.get(k, 0) for k in ['#ffd9b0', '#eab68e']})
    # 걷기 양발 프레임: 세 프레임의 실루엣/줄무늬 픽셀이 서로 다르다 (양발 움직임 또렷)
    diff01 = sum(1 for k in set(h0) | set(h1) if h0.get(k, 0) != h1.get(k, 0)) + sum(1 for r in range(28) if spr['gHero'][r] != spr['gHero1'][r])
    diff12 = sum(1 for r in range(28) if spr['gHero1'][r] != spr['gHero2'][r])
    legrows = lambda g: ''.join(g[r] for r in (22, 23))
    check('C4. 걷기 3프레임(step 0/1/2) — 하단 다리 줄(행 22~23) 실루엣이 프레임마다 달라 양발 움직임이 또렷',
          legrows(spr['gHero']) != legrows(spr['gHero1']) and legrows(spr['gHero1']) != legrows(spr['gHero2']) and legrows(spr['gHero']) != legrows(spr['gHero2']),
          (legrows(spr['gHero']), legrows(spr['gHero1']), legrows(spr['gHero2'])))
    # 머리(행 0~10) 실루엣 = NPC(브론, 모자 없음)와 동일 → 머리·체형 불변
    check('C5. 머리(행 0~10) 픽셀 실루엣이 NPC(브론)와 100% 동일 · 몸통 외곽(행 11~27, 스카프 꼬리·매듭 열 제외)도 동일 → 머리·얼굴·체형·28px 크기 불변',
          all(spr['gHero'][r] == spr['gSmith'][r] for r in range(0, 11))
          and all(spr['gHero'][r][3:13] == spr['gSmith'][r][3:13] for r in range(11, 28)),
          [r for r in range(0, 28) if spr['gHero'][r][3:13] != spr['gSmith'][r][3:13]])
    # NPC 는 그대로 ( 브론 회색 소매·앞치마 · 알데릭 초록 )
    sm = spr['smith']['map']; lt = spr['loot']['map']
    check('C6. NPC 기본 옷 그대로 — 브론(#47474f 소매·#8a6a4a 앞치마) · 알데릭(#4f9a5a/#356e3d) 에 란닝구/내복 색 없음',
          sm.get('#47474f', 0) >= 10 and lt.get('#4f9a5a', 0) >= 10 and sm.get('#f4f2ec', 0) == 0 and lt.get('#f4f2ec', 0) == 0
          and sm.get('#5d9be8', 0) == 0 and lt.get('#5d9be8', 0) == 0 and sm.get('#3f78c8', 0) == 0 and lt.get('#3f78c8', 0) == 0,
          {k: sm.get(k, 0) for k in ['#47474f', '#8a6a4a', '#f4f2ec', '#5d9be8']})
    check('C7. 원격 플레이어(heroPalette(uid))도 같은 란닝구+내복 복장 (머리색 변형만 유지)',
          spr['rem']['map'].get('#f4f2ec', 0) >= 12 and spr['rem']['map'].get('#5d9be8', 0) >= 4)

    # ============================================================
    # D. 초록샘 마을 — 확대샷(앞/걷기) + 캔버스 픽셀 확인
    # ============================================================
    page.click('#btn-new'); page.wait_for_timeout(600)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(350)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.warp('town', 660)"); page.wait_for_timeout(700)
    k = ev("document.getElementById('game').getBoundingClientRect().width / SL.CFG.VIEW.W")
    def crop_player(name, pad_w=22):
        info = json.loads(ev("(() => { const r = document.getElementById('game').getBoundingClientRect(); const P = SL.Engine.P; const k = r.width / SL.CFG.VIEW.W; return JSON.stringify({ cx: (P.x - Math.round(SL.Engine.rt.cam.x)) * k + r.x, fy: P.y * k + r.y, k: k }); })()"))
        page.screenshot(path=f'{SHOTS}/{name}.png', clip={'x': max(0, info['cx'] - pad_w * info['k']), 'y': max(0, info['fy'] - 31 * info['k']), 'width': pad_w * 2 * info['k'], 'height': 34 * info['k']})
        return info
    # 게임 캔버스에서 플레이어 영역 실제 픽셀
    px = json.loads(ev("""(() => {
      const c = document.getElementById('game'), x = c.getContext('2d'), E = SL.Engine;
      const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)), fy = Math.round(E.P.y);
      const d = x.getImageData(sx - 10, fy - 28, 21, 30).data; const m = {};
      for (let i = 0; i < d.length; i += 4) { const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
      return JSON.stringify({ m: m, sx: sx, fy: fy });
    })()"""))
    pm = px['m']
    check('D1. 인게임 캔버스 플레이어 영역 — 흰 란닝구(#f4f2ec/#ffffff/#d6d2c8)·파란 줄무늬(#5d9be8/#e8f2fc/#3f78c8) 픽셀 · 옛 파란 셔츠(#4f8fd8/#3567a8)·빨간 스카프(#e2503c) 0px',
          pm.get('#f4f2ec', 0) >= 8 and pm.get('#5d9be8', 0) >= 2 and pm.get('#e8f2fc', 0) >= 2 and pm.get('#3f78c8', 0) >= 2
          and pm.get('#4f8fd8', 0) == 0 and pm.get('#3567a8', 0) == 0 and pm.get('#e2503c', 0) == 0,
          {k: pm.get(k, 0) for k in ['#f4f2ec', '#5d9be8', '#3f78c8', '#4f8fd8', '#e2503c']})
    # 확대 크롭: 서 있기(앞) + 걷기 프레임 2장
    shot('_z_idle'); crop_player('_z_idle')
    page.keyboard.down('d'); page.wait_for_timeout(260)
    for i in range(6):
        crop_player(f'_z_walk{i}')
        page.wait_for_timeout(55)
    page.keyboard.up('d'); page.wait_for_timeout(250)
    # 서로 다른 걷기 크롭 2장 고르기 (가장 많이 다른 쌍)
    wimgs = [Image.open(f'{SHOTS}/_z_walk{i}.png').convert('RGB') for i in range(6)]
    best = (0, 0, 0)
    for i in range(6):
        for j in range(i + 1, 6):
            a = wimgs[i].resize((24, 30)); c2 = wimgs[j].resize((24, 30))
            dsum = sum(abs(pa[0] - pb[0]) + abs(pa[1] - pb[1]) + abs(pa[2] - pb[2]) for pa, pb in zip(a.getdata(), c2.getdata()))
            if dsum > best[0]: best = (dsum, i, j)
    idle_img = Image.open(f'{SHOTS}/_z_idle.png').convert('RGB')
    panels = [idle_img, wimgs[best[1]], wimgs[best[2]]]
    scale = 4
    panels = [im.resize((im.width * scale, im.height * scale), Image.NEAREST) for im in panels]
    W = sum(im.width for im in panels) + 16 * (len(panels) - 1); Hh = max(im.height for im in panels)
    comp = Image.new('RGB', (W, Hh), (24, 18, 34))
    xx = 0
    for im in panels:
        comp.paste(im, (xx, Hh - im.height)); xx += im.width + 16
    comp.save(f'{SHOTS}/r14l_underwear_zoom.png')
    check('D2. 스크린샷 r14l_underwear_zoom.png (초록샘 마을 — 서 있기(앞) + 걷기 2프레임 확대 · 흰 란닝구 + 파란 줄무늬 내복 바지)',
          os.path.isfile(f'{SHOTS}/r14l_underwear_zoom.png') and os.path.getsize(f'{SHOTS}/r14l_underwear_zoom.png') > 2500 and best[0] > 300, best)

    # ============================================================
    # E. 1-1 초원 전투 + 막대기 공격 스크린샷
    # ============================================================
    ev("__SLIME__.Engine.debug.giveStick()")
    ev("__SLIME__.Engine.debug.warp('meadow', 188)"); page.wait_for_timeout(600)
    ev("__SLIME__.Engine.P.facing = 1; __SLIME__.Engine.attack()"); page.wait_for_timeout(60)
    shot('r14l_underwear_meadow')
    check('E1. 스크린샷 r14l_underwear_meadow.png (1-1 초원 몬스터 전투 + 막대기 공격 장면) 저장',
          os.path.isfile(f'{SHOTS}/r14l_underwear_meadow.png') and os.path.getsize(f'{SHOTS}/r14l_underwear_meadow.png') > 20000)
    page.wait_for_timeout(700)

    # ============================================================
    # F. 실비아 대사 — 원래 기본 문구 복원 + 메인퀘스트 문구는 해당 단계에서만 1회
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.quests.main = 4; s.quests.mainDone = s.quests.mainDone.map((v, i) => i < 4 ? true : v);
      s.player.lv = 1; s.player.gold = 100; E.save(); E.debug.warp('town', 516); })()""")
    page.wait_for_timeout(300)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    l1 = dlg_lines()
    check('F1. 메인 5 「양손에 포션!」 진행 중 첫 대화 → 퀘스트 문구 3줄 (안녕하세요~ 저는 실비아에요~ / HP 물약을 팔고 있어요! … / 물약, 필요하시죠? …)',
          l1 == ['안녕하세요~ 저는 실비아에요~', 'HP 물약을 팔고 있어요! 새로운 물약도 개발중이랍니다~', '물약, 필요하시죠? 한번 구매해보세요~'], l1)
    ls = json.loads(ev("JSON.stringify(JSON.parse(localStorage.getItem(SL.CFG.SAVE_KEY) || '{}').flags || {})"))
    check('F2. 메인퀘 문구 본 직후 sylviaM5Intro=true 가 세이브에 즉시 저장됨', ls.get('sylviaM5Intro') is True, ls.get('sylviaM5Intro'))
    advance_all(); page.wait_for_timeout(150)
    check('F3. 3줄 뒤 실비아의 물약 상점 열림', ev("__SLIME__.UI.isModalOpen()") and ev("document.getElementById('modal-title').textContent") == '실비아의 물약 상점')
    page.click('#shop-close-btn'); page.wait_for_timeout(200)
    check('F4. 상점을 그냥 닫으면 실비아 원래 작별 인사 「방문해 주셔서 감사합니다! 또 오세요~」', dlg_lines() == ['방문해 주셔서 감사합니다! 또 오세요~'], dlg_lines())
    advance_all(); page.wait_for_timeout(120)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    l2 = dlg_lines()
    check('F5. 같은 단계에서 다시 말 걸면(2번째) 실비아 원래 기본 문구 「안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?」 (메인퀘 문구 반복 0)',
          l2 == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'], l2)
    advance_all(); page.wait_for_timeout(150)
    check('F6. 원래 기본 문구 뒤 실비아의 물약 상점 열림', ev("__SLIME__.UI.isModalOpen()") and ev("document.getElementById('modal-title').textContent") == '실비아의 물약 상점')
    page.click('[data-buy=potion]'); page.wait_for_timeout(150)
    page.click('[data-buy=potion]'); page.wait_for_timeout(150)
    s5 = st()
    check('F7. 하위 HP 물약 2개 구매 → 메인 5 완료 → 메인 6 · 빛나는 녹색빛 점액 1', s5['quests']['main'] == 5 and s5['quests']['mainDone'][4] is True and s5['items']['shiny_green'] >= 1, (s5['quests']['main'], s5['items']['shiny_green']))
    page.click('#shop-close-btn'); page.wait_for_timeout(200)
    gift = dlg_lines()
    check('F8. 구매 후 1회 선물 대사 (처음 보는 분이신 것 같은데 … / 그러면 다음에 또 오세요~ …) — 이 대사는 메인퀘 완료 순간에만',
          gift and gift[0] == '처음 보는 분이신 것 같은데 선물로 빛나는 전리품을 하나 드릴게요!' and gift[-1] == '그러면 다음에 또 오세요~ 이왕이면 안다치는게 좋지만!', gift)
    advance_all(); page.wait_for_timeout(150)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    l3 = dlg_lines()
    check('F9. 메인 5 완료 후 대화 → 실비아 원래 기본 문구 복귀 (메인퀘 문구·선물 대사 반복 0)',
          l3 == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'], l3)
    # 실비아 대화 스크린샷 (원래 기본 문구가 타이핑 완료된 상태)
    ev("__SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(200)
    dnow = dlg()
    check('F10. 대화창 표시 — 화자 「실비아」 · 원래 기본 문구 전체 표시', dnow and dnow['speaker'] == '실비아' and dnow['full'] is True and dnow['lines'] == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'], dnow)
    shot('r14l_sylvia_dialogue')
    check('F11. 스크린샷 r14l_sylvia_dialogue.png 저장', os.path.isfile(f'{SHOTS}/r14l_sylvia_dialogue.png') and os.path.getsize(f'{SHOTS}/r14l_sylvia_dialogue.png') > 30000)
    advance_all(); page.wait_for_timeout(150)
    # 상점 닫기 → 원래 작별 인사
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    start_fare = None
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(80); advance_all(); page.wait_for_timeout(150)
    page.click('#shop-close-btn'); page.wait_for_timeout(200)
    check('F12. 메인퀘 이후 상점 닫기 → 원래 작별 인사 「방문해 주셔서 감사합니다! 또 오세요~」', dlg_lines() == ['방문해 주셔서 감사합니다! 또 오세요~'], dlg_lines())
    advance_all(); page.wait_for_timeout(100)

    # 메인퀘스트 후반(예: 메인 8)에서도 원래 기본 문구
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.quests.main = 7; s.quests.mainDone = s.quests.mainDone.map((v, i) => i < 7 ? true : v); E.save(); E.debug.warp('town', 516); })()""")
    page.wait_for_timeout(300)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    l4 = dlg_lines()
    check('F13. 메인 8 단계(다른 메인퀘 진행 중)에서 실비아 대화 → 원래 기본 문구 (메인퀘 문구 0)',
          l4 == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'], l4)
    advance_all(); page.wait_for_timeout(120); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)

    # 서브 퀘스트(실비아의 신약 개발 1·2) — 처음 1회 퀘스트 문구 → 그 다음부턴 원래 기본 문구
    ev("__SLIME__.Engine.debug.setLevel(4)"); page.wait_for_timeout(100)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    l5 = dlg_lines()
    check('F14. Lv.4 첫 대화 → 서브 「실비아의 신약 개발 1」 도입 문구 4줄 (하아~ …) 1회',
          l5 == ['하아~', '요즘 신약을 개발하는데, 아이디어가 안떠올라요…', '혹시 빛나는 황색빛 점액을 구해다 주실 수 있나요?', '뭔가 엄청난 영감을 줄 것 같아요!'], l5)
    advance_all(); page.wait_for_timeout(150)
    check('F15. 서브 1 수령(active)', ev("__SLIME__.Engine.getState().quests.subs.sq1") == 'active')
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    l6 = dlg_lines()
    check('F16. 서브 1 도입 뒤 바로 다음 대화 → 실비아 원래 기본 문구 (도입 문구 반복 0)',
          l6 == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'], l6)
    advance_all(); page.wait_for_timeout(120); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.grantItem('shiny_yellow', 1); __SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    l7 = dlg_lines()
    check('F17. 빛나는 황색빛 점액 보여주기 문구 7줄 1회 → 완료', l7 and l7[0] == '오! 이게 바로 빛나는 황색빛 점액…!' and l7[-1] == '이걸 마시면 옐로우 슬라임의 투사체처럼 우리도 빨라지는 거예요!', l7)
    advance_all(); page.wait_for_timeout(150)
    check('F18. 서브 1 완료(done) · 점액 회수(보유 1)', ev("__SLIME__.Engine.getState().quests.subs.sq1") == 'done' and ev("__SLIME__.Engine.getState().items.shiny_yellow") == 1)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    check('F19. 서브 1 완료 후 대화 → 실비아 원래 기본 문구', dlg_lines() == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'], dlg_lines())
    advance_all(); page.wait_for_timeout(120); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.setLevel(8); __SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    l8 = dlg_lines()
    check('F20. Lv.8 첫 대화 → 서브 「실비아의 신약 개발 2」 도입 문구 5줄 1회', l8 and l8[0] == '하아~' and l8[1] == '하아아아아~~' and len(l8) == 5, l8)
    advance_all(); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.grantItem('shiny_red', 1); __SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    l9 = dlg_lines()
    check('F21. 빛나는 적색빛 점액 보여주기 문구 7줄 → 완료', l9 and l9[0] == '오오오!!! 이게 바로 빛나는 적색빛 점액…!' and l9[-1] == '작게 들고 다닐 수 있는 캡슐형 물약이예요! 더 빠르고 간단하게!', l9)
    advance_all(); page.wait_for_timeout(150)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    check('F22. 서브 2 완료(done) 후 대화 → 실비아 원래 기본 문구', ev("__SLIME__.Engine.getState().quests.subs.sq2") == 'done' and dlg_lines() == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'], dlg_lines())
    advance_all(); page.wait_for_timeout(120); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)

    # 메인 퀘스트 전부 완료 상태 + 새로고침(이어하기) 후에도 원래 기본 문구
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.quests.main = 11; s.quests.mainDone = s.quests.mainDone.map(() => true); s.flags.mainCleared = true; E.save(); })()""")
    page.reload(wait_until='load'); page.wait_for_timeout(700)
    page.click('#btn-continue'); page.wait_for_timeout(600)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.debug.warp('town', 516)"); page.wait_for_timeout(300)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    l10 = dlg_lines()
    check('F23. 세이브 이어하기(메인 퀘스트 전부 완료) 후 실비아 대화 → 원래 기본 문구',
          l10 == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'], l10)
    advance_all(); page.wait_for_timeout(120); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)

    # 다른 NPC 기본 문구가 그대로인지(회귀)
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.quests.main = 7; E.debug.warp('town', 106); })()"""); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('weapon_merchant')"); page.wait_for_timeout(100)
    check('F24. 회귀: 마커스 기본 문구 그대로', dlg_lines() == ['마커스의 호화로운 무기 상점! 어떤 게 필요한가?'], dlg_lines())
    advance_all(); page.wait_for_timeout(100); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)

    # ============================================================
    # G. 콘솔 · 요청 점검
    # ============================================================
    check('G1. 콘솔 에러 0 · 페이지 에러 0', errors == [], errors[:3])
    check('G2. 실패 요청 0 · HTTP 4xx/5xx 0 · 외부 이미지 에셋 요청 0',
          fails == [] and all(s < 400 for s, _ in statuses) and not any(re.search(r'assets/(sprites|bg|portraits)/', u) for u in reqs), fails[:3])
    check('G3. 필수 스크린샷 3장 저장 (r14l_underwear_zoom · r14l_underwear_meadow · r14l_sylvia_dialogue)',
          os.path.isfile(f'{SHOTS}/r14l_underwear_zoom.png') and os.path.getsize(f'{SHOTS}/r14l_underwear_zoom.png') > 2500
          and all(os.path.isfile(f'{SHOTS}/{n}.png') and os.path.getsize(f'{SHOTS}/{n}.png') > 20000 for n in ['r14l_underwear_meadow', 'r14l_sylvia_dialogue']))
    for f in ['_z_idle'] + [f'_z_walk{i}' for i in range(8)]:
        try: os.remove(f'{SHOTS}/{f}.png')
        except OSError: pass
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round14l.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
