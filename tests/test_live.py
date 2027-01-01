#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""라이브(GitHub Pages) 검증 — 2026-12-29 라운드 14t 「모험의 숲 RPG 0.2v」 (?v=20270101e)
  · 14t: 포탈(32×80)·몬스터(1.75× · 킹 1.8×)·마을 소품(1.7×) 비율 스케일업 — NB2 캐릭터 43×57(SCALE 1) 불변 · 픽셀 블록 스케일(scaledBlit)
         마을 HP 회복·부활·레벨업 = 추가 HP 포함 전체 최대 HP(fullMaxHp) · 소수점 1자리 표시 전역 항상 내림(Fmt.floor1)
  · 14s: 추가 HP 강화 = 추가 공격력 강화와 같은 곡선(ATK_CUM +1 8% ~ +30 1505%)·공식(보호구 기본 추가 HP × (1 + 누적 증가율/100))
         강화창 「추가 HP 증가율 +X%」 → 다음, 장비창/상태 창 「추가 HP +값 (+X%)」 · 안전모·조끼·바지 강화창 라이브 확인
  · 14r: 제미나이 Nano Banana 2 6인 8비트 시트 → 정픽셀 PNG 43×57 (플레이어·NPC 5인 + 보호구 오버레이 4장)
         imageSmoothingEnabled=false · AX=19 · FOOT_ROW=56 · SCALE=1 · 좌우 반전 AX 축 · 걷기 보빙/발끝 오프셋
  · 메인 퀘스트 보상 조정(#34475): 「강화석 교환」 ×2 · 「무기 강화하기」 ×3
  · 14p 강화 시스템 · 640px 초록샘 마을 · 10분 자동 로그아웃 · 전리품 정렬 · HP=0 사망 5중 방어 · BGM 2곡 유지
"""
import os, json, re, io, base64
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

URL = 'https://watashihayool.github.io/pixel-rpg-chronicle/'
SHOTS = os.environ.get('SLIME_SHOTS', '/workspace/work/slime-rpg-shots')
VER = '?v=20270101f'
os.makedirs(SHOTS, exist_ok=True)
res = []


def check(name, cond, extra=''):
    res.append((name, bool(cond), str(extra))); print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


CMP_JS = """(() => {
  const A = SL.Art, W = 104, H = 96;   // 라운드 17: 88×80 스프라이트 프레임 여유 포함
  function plCells(P, opt, atk, skl, t) { opt = opt || {}; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    A.drawPlayer(x, Object.assign({ x: 50, y: 86, facing: 1, onGround: true, moving: false, animT: 0.3 }, P), t != null ? t : 0.3, true, atk || 0, skl || 0, 0, false, 0, null, opt.armor || null);
    const d = x.getImageData(0, 0, W, H).data; const o = []; let n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] >= 128) { n++; o.push(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); } else o.push(-1); } return { o: o, n: n }; }
  function npcCells(look, t, stand) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    A.drawNpc(x, look, 50, 86, t, { stand: stand !== false }); const d = x.getImageData(0, 0, W, H).data; const o = []; let n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] >= 128) { n++; o.push(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); } else o.push(-1); } return { o: o, n: n }; }
  const diff = (a, b2) => a.o.reduce((s, v, k) => s + (v !== b2.o[k] ? 1 : 0), 0);
  const out = { rig: ['r17DrawFrame', 'r17Bake', 'r17PickFrame', 'r17Flash', 'r17NpcFrame', 'r17NpcGlint'].every(k => typeof A[k] === 'function'),
    ch: Object.keys(A.R17.pal || {}), walk: ['walk0', 'walk1', 'walk2', 'walk3'].filter(k => !!A.R17.frames[k]).length, look: A.R17_LOOK || null };
  const idle = plCells({});
  out.idleN = idle.n;
  out.walkDiff = [0.1, 0.18, 0.26, 0.34].map(at => diff(idle, plCells({ moving: true, animT: at })));
  out.overDiff = diff(idle, plCells({ attackKind: 'over' }, null, A.ATT_ANIM * 0.54, 0, 0.3));
  out.riseDiff = diff(idle, plCells({ attackKind: 'rise' }, null, A.ATT_ANIM * 0.46, 0, 0.3));
  out.skillDiff = diff(idle, plCells({}, null, 0, A.SKL_ANIM * 0.52, 0.3));
  out.jumpDiff = diff(idle, plCells({ onGround: false, vy: -260 }));
  out.hurtDiff = diff(idle, plCells({}, null, 0, 0, 0.3));
  const arm = { head: 1, body: 1, legs: 1, feet: 1 };
  const af = plCells({}, { armor: arm });
  out.armorHasCols = ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'].every(c => { const v = parseInt(c.slice(1), 16); return af.o.includes(v); });
  const bare = plCells({});
  out.bareArmorFree = ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'].every(c => { const v = parseInt(c.slice(1), 16); return !bare.o.includes(v); });
  const looks = ['weapon', 'smith', 'loot', 'potion', 'snooze', 'guard'];
  const base = looks.map(l => npcCells(l, 0.4));
  out.npcCounts = base.map(b => b.n);
  out.npcMinPair = Math.min.apply(null, looks.flatMap((x, i) => looks.slice(i + 1).map(y => diff(base[looks.indexOf(x)], base[looks.indexOf(y)]))));
  out.npcSelf = looks.map(l => diff(npcCells(l, 0.4), npcCells(l, 1.9)));
  out.snoozeSit = diff(base[4], npcCells('snooze', 0.4, false));
  return JSON.stringify(out);
})()"""

errors, fails, statuses, nb2_ok, allreq = [], [], [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    page = b.new_context(viewport={'width': 1280, 'height': 720}).new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('request', lambda r: allreq.append(r.url))
    page.on('response', lambda r: (statuses.append((r.status, r.url)),
                                   fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None,
                                   nb2_ok.append(r.url) if ('assets/sprites/nb2/' in r.url and r.status == 200) else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))

    def dlg():
        return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? { npcId: d.npcId, lines: d.lines.map(l => l.text) } : null; })()")

    def adv(maxn=30):
        for _ in range(maxn):
            if not ev("!!__SLIME__.UI.getDialogue()"): return
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(40)

    def game_img():
        data = ev("document.getElementById('game').toDataURL('image/png')")
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')

    def span_has(im, x0, x1, colors, y0=150, y1=212):
        cnt = {c2: 0 for c2 in colors}
        for y in range(y0, y1):
            for x in range(max(0, int(x0)), min(im.width, int(x1))):
                hx = '#%02x%02x%02x' % im.getpixel((x, y))
                if hx in cnt: cnt[hx] += 1
        return cnt

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1800)
    check('라이브 HTTP 200', resp.status == 200, resp.status)
    html = page.evaluate("document.documentElement.outerHTML")
    check('타이틀 「모험의 숲 RPG 0.2v」 · 캐시 쿼리 ?v=20270101e 10곳(js 9+css 1) · 이전 s/r/q/p 0곳',
          page.is_visible('#title-screen') and page.title() == '모험의 숲 RPG 0.2v' and '0.2v' in page.inner_text('.logo-sub')
          and html.count(VER) == 10 and '?v=20261229s' not in html and '?v=20261229r' not in html and '?v=20261229q' not in html and '?v=20261229p' not in html,
          (page.title(), html.count(VER)))
    src = ev("""(async () => { let s = document.documentElement.outerHTML; for (const f of ['js/config.js', 'js/world.js', 'js/audio.js', 'js/art.js', 'js/engine.js', 'js/render.js', 'js/net.js', 'js/ui.js', 'js/main.js', 'css/style.css']) s += await (await fetch(f + '?live=' + Date.now())).text(); return s; })()""")
    check('라이브 소스 14r — NB2 모듈(43×57 · AX 19 · FOOT_ROW 56 · SCALE 1) · drawNb2Armor · drawSnoozeZzz · assets/sprites/nb2/ · 소스 14p 강화(STONE_COST·ATK_STEP·gradeMult·monAtkOf) · awayGuard · LOOT_NORMAL_ORDER · armorVisuals · 퀘스트 보상(m6 common 2 ×2 · m7 common 3 ×3)',
          'W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1' in src and 'function drawNb2Armor' in src and 'function drawSnoozeZzz' in src
          and "assets/sprites/nb2/" in src and 'const STONE_COST = [0,' in src and 'const ATK_STEP = [0,' in src and 'gradeMult(stars)' in src
          and 'function monAtkOf(r, base)' in src and 'AWAY_LOGOUT_MS = 10 * 60 * 1000' in src and 'LOOT_NORMAL_ORDER' in src and 'function armorVisuals()' in src
          and "reward: { stones: { common: 2 } }, rewardLabel: '일반 강화석 ★ ×2'" in src and "reward: { stones: { common: 3 } }, rewardLabel: '일반 강화석 ★ ×3'" in src
          and "['일반 강화석★ 2개를 획득했다!']" in src and 'const NB2_PORTRAIT = { cropX: 5, cropY: 0, cropW: 28, cropH: 40 };' in src
          and "hp:     { table: 'atk', label: '추가 HP 증가율', unit: '%' }" in src and "if (g.table === 'atk') return ATK_CUM[" in src
          and "curText: '추가 HP 증가율 +' + f1(Enhance.hpGrowth(n)) + '%'" in src and 'function statValueText(l)' in src,
          (len(src), "W: 43" in src))
    check('라이브 소스 14t/15 — WORLD_SCALE(portal 32×80·slime 1.75·shard 1.75·king 1.8·prop 1.7) · Fmt.floor1 · fullMaxHp · 포탈 라벨 GY-88 · 소품 prop(12, 26, 46 …) · 라운드 15 네이티브 픽셀 아트(SLIME_ART · drawBlobSlime · drawSquareSlime · drawKingBody · drawKingCrown · BG 캐시 · bakeSky/bakeBossWall · TILE_W 96 · PIXFONT/FSTYLES/floatSprite · 잔상 ghost)',
          'const WORLD_SCALE = {' in src and 'portal: { w: 32, h: 80 },' in src and 'const PORTAL = WS.portal;' in src and 'floor1(v) {' in src and 'return Math.floor(v * 10 + 1e-9) / 10;' in src
          and 'function fullMaxHp() { return playerStats().hpMax; }' in src and 'textOut(pt.label, V.W - 6, GY - 88, 6.6' in src
          and 'prop(12, 26, 46, function (px) {' in src and 'prop(12, 24, 22, function (px) {' in src and 'prop(12, 24, 24, function (px) {' in src and 'prop(12, 28, 42, function (px) {' in src
          and 'const SLIME_ART = {' in src and 'function drawBlobSlime(' in src and 'function drawSquareSlime(' in src and 'function drawKingBody(' in src and 'function drawKingCrown(' in src and 'scaledBlit' not in src
          and 'const BG = { sky: {}, strip: {}, tile: {}, tree: {}, img: {} };' in src and 'function bakeSky(mapId) {' in src and 'function bakeBossWall() {' in src and 'const TILE_W = 96, TILE_H = V.H - GY + 4;' in src
          and 'const PIXFONT = {' in src and 'const FSTYLES = {' in src and 'function floatSprite(text, styleKey, scaleAdd) {' in src and 'function drawPixelFloat(ctx, f, camX) {' in src
          and 'hud-hp-ghost' in src and 'boss-ghost' in src and '.bar i.ghost { background: linear-gradient' in src,
          (len(src), 'scaledBlit' in src))
    check('타이틀 UI: Google 로그인/게스트 · 대화 초상화 캔버스 56×80 · #btn-talk 없음',
          page.is_visible('#btn-login') and page.is_visible('#nick-input') and page.locator('#btn-talk').count() == 0
          and ev("document.getElementById('dialogue-portrait').width === 56 && document.getElementById('dialogue-portrait').height === 80"))
    page.screenshot(path=f'{SHOTS}/live_01_title.png')
    met = json.loads(ev("JSON.stringify({ all: SL.Art.NB2.allReady(), ready: SL.Art.NB2.keys.map(k => SL.Art.NB2.ready(k)), armor: SL.Art.NB2.armorKeys.map(s => SL.Art.NB2.layerReady(s)), failed: SL.Art.NB2.failed })"))
    check('라이브 NB2 이미지 10장 200 OK (6인 + 보호구 4장) · allReady · 로드 실패 0', met['all'] is True and met['ready'] == [True] * 6 and met['armor'] == [True] * 4 and met['failed'] == {} and len(nb2_ok) == 10, (met, len(nb2_ok)))

    page.click('#btn-new'); page.wait_for_timeout(900)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(450)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(400)
    s0 = st()
    check('새 모험 시작 → 초록샘 마을 x=44 · HP 100 · equipHidden 4종 false · 마을 폭 640 · NPC 5인 [118,218,336,432,562] · 히트박스 NB2 반폭 22/GY-57',
          ev("__SLIME__.UI.screen()") == 'game' and s0['map'] == 'town' and abs(s0['x'] - 44) < 0.5 and s0['hp'] == 100
          and s0['equipHidden'] == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False}
          and ev("SL.CFG.MAPS.town.w") == 640 and ev("JSON.stringify(SL.World.MAP_DATA.town.npcs.map(id => SL.World.NPCS[id].x))") == '[118,218,336,432,562]'
          and json.loads(ev("JSON.stringify(SL.Engine.npcHitBox(SL.World.NPCS.weapon_merchant))")) == {'half': 22, 'top': 151, 'bottom': 214},
          (s0['map'], s0['x'], s0['equipHidden']))

    cmp = json.loads(ev(CMP_JS))
    check('라이브 라운드 17 메이플풍 3/4 SD 손그림 스프라이트 — R17 팔레트 7인(player·weapon·smith·loot·potion·snooze·guard) · 걷기 4프레임 모두 다름 · 평타 1타(over)≠2타(rise) · 스킬·점프 픽셀 변화 · 보호구 4색(#f4c63c/#f08a2c/#46618e/#f2f0e8) 장착 시 존재·민몸 0 · NPC 6인 고유 외형(최소 쌍 차이 ≥150)·시간 변화(글린트)·스누즈 앉음≠섬',
          cmp['rig'] and cmp['ch'] == ['player', 'weapon', 'smith', 'loot', 'potion', 'snooze', 'guard'] and cmp['walk'] == 4 and min(cmp['walkDiff']) > 20 and cmp['overDiff'] > 20 and cmp['riseDiff'] > 20
          and cmp['skillDiff'] > 20 and cmp['jumpDiff'] > 20 and cmp['armorHasCols'] and cmp['bareArmorFree']
          and cmp['npcMinPair'] >= 150 and all(v > 0 for v in cmp['npcSelf']) and cmp['snoozeSit'] > 50 and 55 <= cmp['idleN'] <= 1800,
          {k: cmp[k] for k in ('rig', 'ch', 'walk', 'walkDiff', 'overDiff', 'riseDiff', 'skillDiff', 'jumpDiff', 'npcMinPair', 'npcSelf', 'snoozeSit', 'idleN', 'armorHasCols', 'bareArmorFree')})

    # 마을 왼쪽(카메라 0) — 플레이어 44 · 마커스 118 · 브론 218  (라운드 17 팔레트)
    ev("__SLIME__.Engine.debug.warp('town', 44)"); page.wait_for_timeout(450)
    im0 = game_img()
    c_player = span_has(im0, 20, 72, ['#fafaf6', '#7398cc'])
    c_marcus = span_has(im0, 98, 144, ['#b9bcc4', '#9397a1'])
    c_bron = span_has(im0, 196, 244, ['#8d8041', '#7a5230'])
    page.screenshot(path=f'{SHOTS}/live_02_town.png')
    check('라이브 마을(카메라 0) — 플레이어 44(흰 란닝구 #fafaf6·파란 줄무늬 #7398cc) · 마커스 118(은빛 판금 #b9bcc4/#9397a1) · 브론 218(올리브 셔츠 #8d8041·가죽 앞치마 #7a5230) 라운드 17 3/4 SD 스프라이트 표시',
          ev("Math.round(SL.Engine.rt.cam.x)") == 0 and c_player['#fafaf6'] >= 40 and c_player['#7398cc'] >= 10
          and c_marcus['#b9bcc4'] >= 40 and c_marcus['#9397a1'] >= 6 and c_bron['#8d8041'] >= 30 and c_bron['#7a5230'] >= 10,
          (c_player, c_marcus, c_bron))
    # 마을 오른쪽(카메라 160) — 알데릭 · 실비아 · 스누즈 · 포탈
    ev("__SLIME__.Engine.debug.warp('town', 480)"); page.wait_for_timeout(700)
    im1 = game_img()
    cam1 = ev("Math.round(SL.Engine.rt.cam.x)")
    c_alderic = span_has(im1, 336 - 160 - 24, 336 - 160 + 24, ['#c8742e', '#f0e6bf', '#5a4030'])
    c_sylvia = span_has(im1, 432 - 160 - 24, 432 - 160 + 24, ['#8d8041', '#f4ecd0', '#3956b0'])
    c_snooze = span_has(im1, 562 - 160 - 26, 562 - 160 + 26, ['#4b6b94', '#354c6e', '#eef1f6'])
    c_portal = span_has(im1, 615 - 160, 480, ['#a48cff', '#b9a6ff', '#7a5ce0', '#c8f2ff'])   # 라운드 15: 룬 석조 아치 + 소용돌이 코어(보랏빛·청백)
    page.screenshot(path=f'{SHOTS}/live_03_town_right.png')
    check('라이브 마을(카메라 160) — 알데릭 336(주황 조끼 #c8742e·크림 셔츠 #f0e6bf) · 실비아 432(올리브 앞치마 #8d8041·크림 블라우스 #f4ecd0·파란 물약 #3956b0) · 스누즈 562(파란 후드 로브 #4b6b94·흰 수염 #eef1f6) · 1-1 포탈',
          cam1 == 160 and c_alderic['#c8742e'] >= 40 and c_alderic['#f0e6bf'] >= 10
          and c_sylvia['#8d8041'] >= 40 and c_sylvia['#f4ecd0'] >= 15 and c_sylvia['#3956b0'] >= 3
          and c_snooze['#4b6b94'] >= 150 and c_snooze['#eef1f6'] >= 20 and c_portal['#a48cff'] + c_portal['#b9a6ff'] + c_portal['#7a5ce0'] + c_portal['#c8f2ff'] >= 20,
          (cam1, c_alderic, c_sylvia, c_snooze))

    # 대화 초상화 NB2 크롭 ×2 + 실비아 기본 문구
    ev("__SLIME__.Engine.debug.warp('town', 118)"); page.wait_for_timeout(400)
    ev("__SLIME__.UI.openNpc('weapon_merchant')"); page.wait_for_timeout(1200)
    port_m = json.loads(ev("""(() => { const c = document.getElementById('dialogue-portrait'); const got = c.getContext('2d').getImageData(0, 0, 56, 80).data; const t = document.createElement('canvas'); t.width = 56; t.height = 80; const tx = t.getContext('2d'); tx.imageSmoothingEnabled = false; tx.drawImage(SL.Art.NB2.img.marcus, 5, 0, 28, 40, 0, 0, 56, 80); const exp = tx.getImageData(0, 0, 56, 80).data; let diff = 0, n = 0; for (let i = 0; i < got.length; i += 4) { if (got[i + 3] >= 128) n++; if (got[i] !== exp[i] || got[i + 1] !== exp[i + 1] || got[i + 2] !== exp[i + 2] || got[i + 3] !== exp[i + 3]) diff++; } return JSON.stringify({ diff, n, name: document.getElementById('dialogue-name').textContent }); })()"""))
    page.screenshot(path=f'{SHOTS}/live_04_dialogue.png')
    ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.main = 7; s.quests.mainDone = [true, true, true, true, true, true, true, false, false, false, false]; s.quests.subs = { sq1: 'done', sq2: 'done' }; s.flags.sylviaM5Intro = true; s.flags.sylviaGiftShown = true; E.save(); })()""")
    ev("__SLIME__.Engine.debug.warp('town', 432)"); page.wait_for_timeout(400)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(400)
    sv = dlg()
    ev("__SLIME__.UI.endDialogue(); __SLIME__.UI.closeModal();"); page.wait_for_timeout(120)
    check('라이브 대화 초상화 — 56×80 == NB2 PNG 크롭(5,0,28,40) 2배 정픽셀 확대와 픽셀 동일(마커스) · 실비아 기본 문구 유지',
          port_m['diff'] == 0 and port_m['n'] >= 700 and port_m['name'] == '마커스'
          and sv and sv['lines'] == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'],
          (port_m, sv))

    # 보호구 4종 외형 (라이브 — 게임 캔버스) + 눈 토글
    ev("__SLIME__.Engine.debug.warp('town', 44)"); page.wait_for_timeout(400)
    bare_im = game_img(); bare_g = span_has(bare_im, 20, 70, ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'])
    for k in ['helmet', 'vest', 'pants', 'sneakers']:
        ev(f"(() => {{ const E = __SLIME__.Engine; const a = E.debug.grantArmor('{k}'); E.debug.setEquipArmor(a.uid); }})()")
    page.wait_for_timeout(350)
    full_im = game_img(); full_g = span_has(full_im, 20, 70, ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'])
    page.screenshot(path=f'{SHOTS}/live_05_armor.png')
    ev("__SLIME__.UI.openEquipment()"); page.wait_for_timeout(250)
    page.click('#eq-tab-armor'); page.wait_for_timeout(250)
    keys = ev("[...document.querySelectorAll('[data-equip-eye]')].map(b => b.dataset.equipEye).join(',')")
    page.click('[data-equip-eye=helmet]'); page.wait_for_timeout(200)
    vis1 = json.loads(ev("JSON.stringify((() => { const av = SL.Engine.armorVisuals(); return ['head', 'body', 'legs', 'feet'].filter(k => !!av[k]); })())"))
    for k in ['armor', 'pants', 'shoes']:
        page.click(f'[data-equip-eye={k}]'); page.wait_for_timeout(150)
    vis_all = json.loads(ev("JSON.stringify((() => { const av = SL.Engine.armorVisuals(); return ['head', 'body', 'legs', 'feet'].filter(k => !!av[k]); })())"))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(300)
    hid_im = game_img(); hid_g = span_has(hid_im, 20, 70, ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'])
    check('라이브 보호구 4종 외형 — 장착 시 게임 캔버스에 안전모 #f4c63c·조끼 #f08a2c·바지 #46618e·운동화 #f2f0e8(민몸 0) · 눈 토글 안전모만 숨김 → 나머지 3 · 4종 모두 숨김 → 게임 캔버스 색 0(원본 표시)',
          keys == 'helmet,armor,pants,shoes' and bare_g['#f4c63c'] == 0 and bare_g['#f08a2c'] == 0 and bare_g['#46618e'] == 0 and bare_g['#f2f0e8'] == 0
          and full_g['#f4c63c'] >= 30 and full_g['#f08a2c'] >= 30 and full_g['#46618e'] >= 30 and full_g['#f2f0e8'] >= 15
          and vis1 == ['body', 'legs', 'feet'] and vis_all == []
          and hid_g['#f4c63c'] == 0 and hid_g['#f08a2c'] == 0 and hid_g['#46618e'] == 0 and hid_g['#f2f0e8'] == 0,
          (bare_g, full_g, hid_g, vis1, vis_all))
    for k in ['helmet', 'armor', 'pants', 'shoes']:
        ev(f"SL.Engine.toggleEquipHidden('{k}')")

    # ---- 메인 퀘스트 보상 조정 (#34475) 라이브 실측 ----
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.quests.main = 5; s.quests.mainDone = [true, true, true, true, true, false, false, false, false, false, false];
      s.quests.mainProg = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      s.items.shiny_green = 1; s.stones = { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 };
      if (!s.weapons.length) E.debug.giveStick();
      s.player.equippedUid = s.weapons[0].uid; E.save(); E.debug.warp('town', 246);
    })()"""); page.wait_for_timeout(300)
    ev("__SLIME__.UI.openQuests()"); page.wait_for_timeout(250)
    q_cur = ev("document.getElementById('quest-current').innerText")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(150)
    adv(); page.wait_for_timeout(220)
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(250)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(200)
    page.click('[data-exch="shiny_green"]'); page.wait_for_timeout(220)
    s1 = st()
    for _ in range(8):
        if not ev("__SLIME__.UI.isModalOpen()"): break
        ev("__SLIME__.UI.onModalCloseRequest()"); page.wait_for_timeout(130)
    d_m6 = dlg()
    adv(); page.wait_for_timeout(150)
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(150)
    adv(); page.wait_for_timeout(250)
    page.click('#forge-type-weapon'); page.wait_for_timeout(250)
    page.click('[data-pick-uid]'); page.wait_for_timeout(180)
    page.click('#btn-pick-go'); page.wait_for_timeout(250)
    page.click('#btn-do-enhance'); page.wait_for_timeout(1200)
    s2 = st()
    check('라이브 메인 퀘스트 보상(#34475) — m6 퀘스트 창 「보수 : 일반 강화석 ★ ×2」 · 교환 후 1+2=3개 · 대사 「일반 강화석★ 2개를 획득했다!」 · m7 강화 후 3−1+3=5개 · 메인 8 진행',
          '일반 강화석 ★ ×2' in q_cur and s1['quests']['main'] == 6 and s1['stones']['common'] == 3
          and d_m6 is not None and d_m6['lines'] == ['일반 강화석★ 2개를 획득했다!']
          and s2['quests']['main'] == 7 and s2['weapons'][0]['enh'] == 1 and s2['stones']['common'] == 5,
          (s1['quests']['main'], s1['stones']['common'], d_m6 and d_m6['lines'], s2['quests']['main'], s2['stones']['common']))
    for _ in range(8):
        if not ev("__SLIME__.UI.isModalOpen()"): break
        ev("__SLIME__.UI.onModalCloseRequest()"); page.wait_for_timeout(130)
    if ev("!!__SLIME__.UI.getDialogue()"):
        adv(); page.wait_for_timeout(120)

    # 보호막 (NB2 키 57px 기준)
    ev("__SLIME__.Engine.debug.warp('town', 250)"); page.wait_for_timeout(600)
    ev("(() => { SL.Engine.P.shieldUntil = Date.now() + 30000; SL.Engine.rt.shieldUntil = Date.now() + 30000; })()"); page.wait_for_timeout(200)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; return { g, footY: Math.round(E.P.y), active: E.shieldActive() }; })())"))
    g = bub['g']
    check('라이브 정원형 보호막(NB2 키 57px) — 중심 footY-29 · 반지름 30~31 · 활성', bub['active'] is True and abs(g['cy'] - (bub['footY'] - 29)) <= 1 and 30 <= g['r'] <= 31, bub)
    ev("SL.Engine.P.shieldUntil = 0; SL.Engine.rt.shieldUntil = 0;")

    # ---- 라운드 14s: 보호구 강화창 라이브 확인 — 추가 HP 증가율이 추가 공격력 증가율과 같은 곡선·형식 ----
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState();
      const h = E.debug.grantArmor('helmet'); E.debug.setEnhArmor(h.uid, 9);
      const v = E.debug.grantArmor('vest'); E.debug.setEnhArmor(v.uid, 29);
      const p = E.debug.grantArmor('pants'); E.debug.setEnhArmor(p.uid, 19);
      s.stones.common = 500; s.items.protect_1 = 5; E.save(); E.debug.warp('town', 218);
      window.__av14 = v.uid; window.__ah14 = h.uid; window.__ap14 = p.uid; })()""")
    page.wait_for_timeout(250)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(220)
    page.click('#forge-type-armor'); page.wait_for_timeout(220)
    live_pick = page.locator('#forge-armor-list .enh-pick-sub').all_inner_texts()
    page.locator('#forge-armor-list .enh-pick[data-pick-uid="' + str(ev("window.__av14")) + '"]').click(); page.wait_for_timeout(160)
    page.click('#btn-pick-go'); page.wait_for_timeout(240)
    vcomp = page.inner_text('#enh-compare')
    vkeys = json.loads(ev("JSON.stringify([...document.querySelectorAll('#enh-compare .enh-cmp-line')].map(e => e.dataset.stat))"))
    page.screenshot(path=f'{SHOTS}/live_06_enhance_armor_hp.png')
    vhp = json.loads(ev("JSON.stringify({ g29: SL.CFG.Enhance.hpGrowth(29), g30: SL.CFG.Enhance.hpGrowth(30), add: SL.CFG.Enhance.addHp(30, 30) })"))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(150)
    check('라이브 14s 보호구 강화창 — 안전제일 조끼 +29 「추가 HP 증가율 +1366.0%」 → 다음(+30) 「추가 HP 증가율 +1505.0%」 · hp 2줄 · 강화 목록 「몸통 · 강화 +29 · 추가 HP +439.8 (+1366.0%)」 · hpGrowth(30)=1505 · addHp(30,30)=481.5',
          '추가 HP 증가율 +1366.0%' in vcomp and '추가 HP 증가율 +1505.0%' in vcomp and vkeys == ['hp', 'hp']
          and any('몸통 · 강화 +29 · 추가 HP +439.8 (+1366.0%)' in t for t in live_pick)
          and vhp['g29'] == 1366 and vhp['g30'] == 1505 and abs(vhp['add'] - 481.5) < 1e-9,
          (vcomp.replace('\n', ' / '), vkeys, live_pick[:3], vhp))
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState();
      const hm = s.armors.find(a => a.uid === window.__ah14), v = s.armors.find(a => a.uid === window.__av14), pt = s.armors.find(a => a.uid === window.__ap14);
      E.debug.setEnhArmor(hm.uid, 10); E.debug.setEnhArmor(v.uid, 30); E.debug.setEnhArmor(pt.uid, 30);
      E.setEquipArmor(hm.uid); E.setEquipArmor(v.uid); E.setEquipArmor(pt.uid); E.save(); })()""")
    page.wait_for_timeout(160)
    hpall = json.loads(ev("JSON.stringify((() => { const E = __SLIME__.Engine; const st = E.playerStats(); return { hpMax: st.hpMax, baseHp: st.baseHp, addHp: st.armorAddHp }; })())"))
    check('라이브 14s 최대 HP — 안전모 +10 · 조끼 +30 · 바지 +30 → 추가 HP 22.5 + 481.5 + 321.0 = 825.0 · 최대 HP = 레벨 기본 HP + 825.0 (기본 HP 에 곱하지 않음)',
          abs(hpall['addHp'] - 825.0) < 1e-9 and abs(hpall['hpMax'] - (hpall['baseHp'] + 825.0)) < 1e-9 and hpall['baseHp'] >= 100, hpall)

    # ---- 라운드 14t: 비율 스케일업 라이브 실측 ----
    BBL = json.loads(ev("""(() => {
      const A = SL.Art, GY = SL.CFG.VIEW.GROUND_Y;
      function bbox(w, h, draw) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false; draw(x);
        const d = x.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (d[(yy * w + xx) * 4 + 3] > 8) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
        return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
      }
      return JSON.stringify({
        portal: bbox(480, 270, x => A.drawPortalGlow(x, 'town', 160, 0.3, 640)),
        green: bbox(200, 250, x => A.drawSlime(x, 'green', 100, GY, 0, 1, 0.3, 0, 'idle', 0, null)),
        red: bbox(200, 250, x => A.drawSlime(x, 'red', 100, GY, 0, 1, 0.3, 0, 'idle', 0, null)),
        shard: bbox(200, 250, x => A.drawShard(x, 100, 0, 0.5, false, 0)),
        king: bbox(220, 250, x => A.drawKing(x, { x: 100, yOff: 0, mode: 'idle', hitFlash: 0, targetX: 100, phase: 1 }, 0.3)),
        weapon: bbox(300, 250, x => A.drawNpcProps(x, 'weapon', 100, GY, 0.3)),
        potion: bbox(300, 250, x => A.drawNpcProps(x, 'potion', 100, GY, 0.3)),
        sizes: SL.Engine.SIZES, kingW: SL.Engine.KING.w, kingH: SL.Engine.KING.h, kf: SL.CFG.KING_FINAL.w,
        nb: { W: SL.Art.NB2.W, H: SL.Art.NB2.H, SCALE: SL.Art.NB2.SCALE }
      });
    })()"""))
    check('라이브 14t/15 렌더 bbox — 포탈 후광 포함 52×105(> 캐릭터 57, 아치 코어 32×80) · 그린 29×24 · 레드 33×46 · 분열체 17×19 · 킹 103×111(101×79 + 보석 왕관·접지점액) · 무기 거치대 26×45 · 물약 선반 28×42 · SIZES 28×21/35×35/18×18 · KING 101×79 · 3페이즈 26 유지 · NB2 43×57 SCALE 1',
          (BBL['portal']['w'], BBL['portal']['h']) == (52, 105) and BBL['portal']['h'] > BBL['nb']['H']
          and (BBL['green']['w'], BBL['green']['h']) == (29, 24) and (BBL['red']['w'], BBL['red']['h']) == (33, 46)
          and (BBL['shard']['w'], BBL['shard']['h']) == (17, 19) and (BBL['king']['w'], BBL['king']['h']) == (103, 111)
          and (BBL['weapon']['w'], BBL['weapon']['h']) == (26, 45) and (BBL['potion']['w'], BBL['potion']['h']) == (28, 42)
          and BBL['sizes']['green'] == {'w': 28, 'h': 21} and BBL['sizes']['red'] == {'w': 35, 'h': 35} and BBL['sizes']['shard'] == {'w': 18, 'h': 18}
          and (BBL['kingW'], BBL['kingH'], BBL['kf']) == (101, 79, 26) and BBL['nb'] == {'W': 43, 'H': 57, 'SCALE': 1},
          (BBL['portal'], BBL['green'], BBL['king'], BBL['weapon'], BBL['potion']))
    heal_l = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine, s = E.getState(), ps = E.playerStats();
      E.debug.setHp(1); for (let i = 0; i < 500; i++) E.update(0.05, false);
      const afterHeal = s.player.hp;
      E.debug.setHp(1); E.debug.killPlayer(); E.debug.advanceDeath(10);
      const afterRevive = s.player.hp;
      E.debug.setHp(60); E.debug.gainExp(999999);
      const lv = s.player.lv, afterLv = s.player.hp, ps2 = E.playerStats();
      return { hpMax: ps.hpMax, baseHp: ps.baseHp, addHp: ps.armorAddHp, afterHeal, afterRevive, lv, afterLv, hpMax2: ps2.hpMax,
        f1: [11.25, 27.35, 7.35, 16.7, 80.25].map(v => SL.CFG.Fmt.fixed1(v)), fl: SL.CFG.Fmt.floor1(27.35) }; })())"""))
    check('라이브 14t 마을 HP 회복 = 전체 최대 HP — 추가 HP 포함 hpMax(기본 HP + 825)까지 1 → hpMax · 부활 hp == hpMax · 레벨업 hp == 새 hpMax · Fmt.fixed1 내림 11.2/27.3/7.3/16.7/80.2',
          heal_l['afterHeal'] == heal_l['hpMax'] and heal_l['hpMax'] > heal_l['baseHp'] + 100 and heal_l['afterRevive'] == heal_l['hpMax']
          and heal_l['afterLv'] == heal_l['hpMax2'] and heal_l['f1'] == ['11.2', '27.3', '7.3', '16.7', '80.2'] and heal_l['fl'] == 27.3, heal_l)
    ev("__SLIME__.Engine.debug.warp('meadow', 175)"); page.wait_for_function('SL.Engine.rt.monsters.green_A.alive === true', timeout=8000); page.wait_for_timeout(300)
    page.screenshot(path=f'{SHOTS}/live_07_meadow_scale.png')
    ev("__SLIME__.Engine.debug.warp('boss', 240)"); page.wait_for_timeout(500)
    page.screenshot(path=f'{SHOTS}/live_08_boss_scale.png')
    ev("__SLIME__.Engine.debug.warp('town', 218)"); page.wait_for_timeout(500)   # BGM 확인 전 마을로 복귀 (village 재생)
    check('라이브 14t 스크린샷 — live_07_meadow_scale.png · live_08_boss_scale.png (> 8000 bytes)',
          all(os.path.isfile(f'{SHOTS}/{n}') and os.path.getsize(f'{SHOTS}/{n}') > 8000 for n in ['live_07_meadow_scale.png', 'live_08_boss_scale.png']),
          [os.path.getsize(f'{SHOTS}/{n}') for n in ['live_07_meadow_scale.png', 'live_08_boss_scale.png']])

    bgm = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    check('BGM 2곡 유지 — 마을 village 재생 · boss 등록', bgm['track'] == 'village' and bgm['playing'] is True
          and bgm['files']['village'].endswith('assets/audio/bgm_green_spring_village.mp3') and bgm['files']['boss'].endswith('assets/audio/bgm_king_slime_boss.mp3'),
          (bgm['track'], bgm['playing']))

    check('라이브 콘솔 에러 0 · 페이지 에러 0', errors == [], errors[:3])
    check('라이브 실패 요청 0 · HTTP 4xx/5xx 0', fails == [] and all(s < 400 for s, _ in statuses), fails[:3])
    b.close()

passed = sum(1 for _, ok, _ in res if ok)
print(f'\n==== {passed} / {len(res)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in res], open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'tests', 'report_live.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
