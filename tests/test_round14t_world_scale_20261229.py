#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 14t (?v=20261229t) 검증
「포탈·몬스터·소품 비율 스케일업 (NB2 캐릭터 43×57 · SCALE 1 불변)」 + 「마을 HP 회복 = 추가 HP 포함 전체 최대 HP」 + 「소수점 1자리 표시 전역 항상 내림」

 A. 정적 검사: ?v=20261229t 10곳 · CFG.WORLD_SCALE · Fmt.floor1/round1/fixed1/fixed2 내림 · art.js scaledBlit/drawSlimeNative/drawShardNative/drawKingNative/버퍼크기/PORTAL/drawNpcProps 확대/꽃·덤불·언덕 ·
    engine.js SIZES wsSize · SHARD_OFFSETS · KING 101×79 · fullMaxHp/마을 회복/부활/레벨업 · 공격 박스 · 투사체 · render.js 포탈 라벨 GY-88·HP바·투사체 · ui.js 쿨타임·사망 카운트다운 내림 · README 14t
 B. NB2 PNG 10장 해시 무변경(6인 + 보호구 4) · 43×57 · 알파 0/255
 C. 로컬 실행(Playwright):
    C1 로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · NB2 10장 200 OK
    C2 런타임 스케일 상수 (WORLD_SCALE · SIZES · KING · SHARD_OFFSETS)
    C3 실제 렌더 크기(캔버스 픽셀 bbox): 포탈 32×78 > 캐릭터 57 · 그린/옐로우/레드/블랙 3종/분열체/킹 1페이즈(104×103) · 소품 4종 · 배율 1.5~2.0
    C4 히트박스 동기화: 렌더 bbox ↔ SIZES · 공격 판정 경계(x=170 맞음 / x=160 빗나감 = 확대 히트박스) · 분열체 스폰 간격 [-42,-14,14,42] · 킹 kingHit 101×79 · 데미지 숫자 높이 · 몬스터 HP 바/분열체 HP 바 위치(텍스트 레이어 픽셀) · 가시 투사체 13×7 · GY-11
    C5 마을 HP 회복: 안전모+10·조끼+30·바지+30 → 최대 925.0 · 2초 뒤 192(기본 100을 넘어 계속) · 20초 뒤 925/925(HUD) · 부활 = 925 · 레벨업 = 935 · 포션 = 최대 HP 10%
    C6 소수점 1자리 항상 내림: Fmt.floor1/fixed1/fixed2/round1 · 강화창·장비창·상태창·강화 목록·HUD ATK 67.4 · 사망 카운트다운 4.9 초 · 스킬 쿨타임 숫자 ≤ 남은 시간(반올림이면 더 커짐)
    C7 회귀: NB2 allReady · SCALE 1 · 43×57 · AX 19 · FOOT_ROW 56 · drawPlayer bbox
    C8 스크린샷 3장: r14t_village_scale.png (640px 마을 합성) · r14t_meadow_slime_scale.png · r14t_boss_king_scale.png
"""
import functools, http.server, os, socketserver, threading, json, sys, io, base64, hashlib
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20261229t'
NB2_DIR = os.path.join(ROOT, 'assets', 'sprites', 'nb2')
# 2026-12-29 라운드 14r 에서 굽은 NB2 PNG 10장의 해시 — 14t 에서 1픽셀도 바뀌지 않았음을 확인한다
NB2_HASH = {
    'player.png': '200cf1cd17d677f21e789e85bd10d7e4789878820f06350368f1925d8ca9a2d8',
    'marcus.png': '18913f4814ac20c34f69bddf3cf7b403eed2981781be08d072d8ecba16bb4bc5',
    'bron.png': '7691ba09467a2877b92c0f86094f1e541571e24bbfa2b82747c2e0b07e315424',
    'alderic.png': '369f5d5639e8d808d9c44de0cfc04a95dfa1e475ab0ba0af270aa455e9380861',
    'sylvia.png': '0612624442857b76aa193c9bdaa562a417b486a24fd8cc460dd5be12d1eb58bc',
    'snooze.png': '43a7f0011f62c49d09b0fefc13d72bf07ac3263734a056fd82cc903cf20e9912',
    'armor_head.png': '14f16458ed3b934ced02217b440510087e4fac66fbe16141aaf186758dd57182',
    'armor_body.png': 'f724d20e4b170619b881e91af9e1a8154efdb6f3c938fdeab21b63c4664fdf20',
    'armor_legs.png': '5ec0206d2579e4c0c1cf330199a577f4dc8ffbc754044aa529761cf63d69e601',
    'armor_feet.png': 'e47c54c24048c5d758a1243ce877b7338ab97f06ad1195da40a59dee6df9b693',
}
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# A. 정적 파일 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
cfg = js_src['config.js']; eng = js_src['engine.js']; ui = js_src['ui.js']; art = js_src['art.js']; rnd = js_src['render.js']; world = js_src['world.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20261229t 10곳 · 이전 s/r/q/p 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 스프라이트 URL 은 ?v=20261229r 유지',
      index_html.count(VER) == 10 and '?v=20261229s' not in index_html and '?v=20261229r' not in index_html and '?v=20261229q' not in index_html and '?v=20261229p' not in index_html
      and '<title>모험의 숲 RPG 0.2v</title>' in index_html and "assets/sprites/nb2/' + name + '.png?v=20261229r'" in art,
      index_html.count(VER))
check('A2. config.js WORLD_SCALE — portal 32×80 · slime 1.75 · shard 1.75 · king 1.8 · prop 1.7 · projectile 1.4 (CFG export)',
      'const WORLD_SCALE = {' in cfg and 'portal: { w: 32, h: 80 },' in cfg and 'slime: 1.75,' in cfg and 'shard: 1.75,' in cfg
      and 'king: 1.8,' in cfg and 'prop: 1.7,' in cfg and 'projectile: 1.4,' in cfg and 'Fmt, SHOCK, shockZoneHit, WORLD_SCALE,' in cfg,
      'WORLD_SCALE')
check('A3. config.js Fmt — floor1(x)=Math.floor(x*10+1e-9)/10 · round1 은 내림 호환 · fixed1 은 floor1().toFixed(1) · fixed2 는 2자리 내림 (반올림 Math.round*10/100 제거)',
      'floor1(v) {' in cfg and 'return Math.floor(v * 10 + 1e-9) / 10;' in cfg and 'round1(v) { return Fmt.floor1(v); },' in cfg
      and 'const r = Fmt.floor1(v);' in cfg and 'return (Math.floor(v * 100 + 1e-9) / 100).toFixed(2);' in cfg
      and 'Math.round(v * 10 + (v >= 0 ? 1e-6 : -1e-6)) / 10' not in cfg and 'Math.round(v * 100 + (v >= 0 ? 1e-6 : -1e-6)) / 100' not in cfg,
      'floor1')
check('A4. art.js — 픽셀 블록 스케일: scaledBlit + SLIME_BUF/SHARD_BUF/KING_BUF + drawSlimeNative/drawShardNative/drawKingNative(noShadow) · NB2 모듈 불변(43×57 · AX 19 · FOOT_ROW 56 · SCALE 1)',
      'function scaledBlit(ctx, key, w, h, scale, cx, footY, drawFn) {' in art and 'imageSmoothingEnabled = false;' in art
      and 'const SLIME_BUF = {' in art and 'green: { w: 32, h: 32 }, yellow: { w: 32, h: 32 }, red: { w: 36, h: 72 },' in art
      and 'b_green: { w: 34, h: 34 }, b_yellow: { w: 34, h: 34 }, b_red: { w: 38, h: 74 },' in art
      and 'const SHARD_BUF = { w: 20, h: 24 };' in art and 'const KING_BUF = { w: 72, h: 64 };' in art
      and 'function drawSlimeNative(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn) {' in art
      and 'function drawShardNative(ctx, x, jy, t, black, hitFlash) {' in art and 'function drawKingNative(ctx, k, t) {' in art
      and 'noShadow: true' in art and 'if (!k.noShadow && sw >= 8)' in art
      and 'W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1' in art,
      'scaledBlit')
check('A5. art.js 포탈 32×80 아치(PORTAL = WS.portal · 반타원 링 · 빛기둥 · 빛 알갱이 10 · 보석) · 분열체 확대 · 킹 1.8배(1→2 컷신도 KS=WS.king 배율) · 3페이즈 drawKingFinal 은 그대로',
      'const PORTAL = WS.portal;' in art and 'const KING_SS = WS.king;' in art and 'function drawPortalGlow(ctx, mapId, camX, t, mapW) {' in art
      and 'const ow = Math.round(15.5 * Math.sqrt(1 - dyO * dyO));' in art and 'bx(16 - iw, y + 1, iw * 2, 1, \'#1e1830\');' in art
      and 'const KS = WS.king;' in art and 'const w = Math.round((56 + 22 * q) * KS), h = Math.round((44 + 10 * q) * KS);' in art
      and 'const SHARD_SS = WS.shard;' in art and 'function drawKingFinal(ctx, k, t) {' in art and 'const W3 = CFG.KING_FINAL.w, H3 = CFG.KING_FINAL.h, HD = CFG.KING_FINAL.dizzyH;' in art,
      'portal/king')
check('A6. art.js 소품 확대 — 무기 거치대 26×46 · 모루 24×22 · 자루 24×24 · 물약 선반 28×42 · 입구 이정표 24×38(x0..23) · 바닥 꽃 1.4× · 덤불 1.3× · 초원 나무 1.1/1.45 · 습지 1.3 · 둥지 바위 56 · 언덕 112/90',
      'prop(12, 26, 46, function (px) {' in art and 'prop(12, 24, 22, function (px) {' in art and 'prop(12, 24, 24, function (px) {' in art and 'prop(12, 28, 42, function (px) {' in art
      and "R(ctx, 0, GY - 38, 24, 14, '#1c1a24');" in art and "R(ctx, x + 1, footY - 7, 2, 7, '#3fa23a');" in art
      and 'drawTree(ctx, tx, GY, i % 2 ? 1.45 : 1.1' in art and "drawTree(ctx, tx, GY, 1.3, '#4a4030'" in art
      and 'R(ctx, rx - 17, GY - 56, 34, 56, \'#1c1a24\');' in art and 'R(ctx, bx, 112, 110, 46, th.hill2);' in art and 'R(ctx, bx, 135, 90, 35, th.hill1);' in art,
      'props')
check('A7. engine.js — SIZES wsSize(1.75×) · SHARD_OFFSETS [-24,-8,8,24]×1.75 · SHARD_MARGIN · KING 56×44×1.8 · 공격 박스 msz/csz/ssz · shardRect SIZES.shard · 투사체 WS.projectile · 분열체 AI 거리',
      'const WS = CFG.WORLD_SCALE;' in eng and 'function wsSize(w, h, sc) { return { w: Math.round(w * sc), h: Math.round(h * sc) }; }' in eng
      and 'green: wsSize(16, 12, WS.slime), yellow: wsSize(16, 12, WS.slime), red: wsSize(20, 20, WS.slime), shard: wsSize(10, 10, WS.shard),' in eng
      and 'b_green: wsSize(18, 14, WS.slime), b_yellow: wsSize(18, 14, WS.slime), b_red: wsSize(22, 22, WS.slime), b_shard: wsSize(10, 10, WS.shard),' in eng
      and 'const SHARD_OFFSETS = [-24, -8, 8, 24].map(function (v) { return Math.round(v * WS.shard); });' in eng
      and 'w: Math.round(56 * WS.king), h: Math.round(44 * WS.king),' in eng
      and 'const box = { x: r.x - msz.w / 2, y: GY + r.jy - msz.h - mpd, w: msz.w, h: msz.h + mpd };' in eng
      and 'const box = { x: r.x - csz.w / 2, y: GY - chh, w: csz.w, h: chh };' in eng
      and 'const ssz = SIZES.shard; const box = { x: sh.x - ssz.w / 2, y: GY + sh.jy - ssz.h, w: ssz.w, h: ssz.h };' in eng
      and 'function shardRect(sh) { const s = SIZES.shard; return { x: sh.x - s.w / 2, y: GY - s.h, w: s.w, h: s.h }; }' in eng
      and 'Math.round(10 * WS.projectile)' in eng and 'Math.round(9 * WS.projectile)' in eng
      and 'Math.round(22 * WS.shard)' in eng and 'Math.round(24 * WS.shard)' in eng,
      'engine scale')
check('A8. engine.js 마을 HP 회복·부활·레벨업 = fullMaxHp()(기본 HP + 보호구 추가 HP) · hpCap · 로드 clamp · debug.setLevel — 기본 HP(statsAt.hp)만 참조하던 곳 제거',
      'function fullMaxHp() { return playerStats().hpMax; }' in eng and 'const hpCap = fullMaxHp();' in eng
      and 'state.player.hp = Math.min(hpCap, before + heal);' in eng and 'state.player.hp = fullMaxHp();' in eng
      and 'state.player.hp = fullMaxHp();   // 14t: 레벨업 때도 보호구 추가 HP까지 포함한 전체 HP로 회복' in eng
      and 'P.hp = clamp(state.player.hp, 1, fullMaxHp());' in eng
      and 'state.player.hp = CFG.statsAt(state.player.lv).hp; save(); }' not in eng
      and 'toast(\'초록샘 마을에서 부활했습니다! HP \' + fmt2(state.player.hp) + \' / \' + fmt2(fullMaxHp())' in eng,
      'fullMaxHp')
check('A9. render.js — 포탈 라벨 GY-88 · 몬스터 HP 바 topY = GY + jy - sz.h - 12 · 폭 max(26, sz.w) · 분열체 HP 바 SIZES.shard(18) · 가시 투사체 14×11(판정 13×7) · 타이틀 나무 확대',
      'textOut(pt.label, V.W - 6, GY - 88, 6.6' in rnd and 'textOut(pt.label, 6, GY - 88, 6.6' in rnd
      and 'const topY = GY + r.jy - sz.h - 12;' in rnd and 'drawHpBar(mcx, topY, Math.max(26, sz.w), hp / mx' in rnd
      and 'const shSz = E.SIZES.shard || { w: 18, h: 18 };' in rnd and 'const topY = GY + shd.jy - shSz.h - 8;' in rnd
      and 'R2(g, x - 7, y - 1, 13, 3, d);' in rnd and 'R2(g, x - 2, y - 5, 3, 11, d);' in rnd
      and 'drawTree(g, 60, GY, 1.55' in rnd,
      'render')
check('A10. ui.js — 쿨타임 숫자·사망 카운트다운 내림(CFG.Fmt.fixed1) · world.js 왕의 영역 표지판 GY-122 · README 라운드 14t 표·수치 기록',
      "o.tx.textContent = cd >= 0.1 ? CFG.Fmt.fixed1(cd) : '';" in ui and "const dtTxt = CFG.Fmt.fixed1(Math.max(0, dd.t)) + ' 초';" in ui
      and "text: '왕의 영역' }" in world and 'GY - 122' in world
      and '라운드 14t' in readme and '?v=20261229t' in readme and '32×80' in readme and 'floor1' in readme
      and '| 킹 슬라임 (1페이즈) | 56×44 | **101×79** | 1.80× |' in readme and '라운드 14s' in readme,
      'ui/world/readme')

# ============================================================
# B. NB2 PNG 해시 무변경
# ============================================================
got_hash = {}
for f in sorted(NB2_HASH):
    p = os.path.join(NB2_DIR, f)
    got_hash[f] = hashlib.sha256(open(p, 'rb').read()).hexdigest() if os.path.isfile(p) else None
sizes = {f: Image.open(os.path.join(NB2_DIR, f)).size for f in sorted(NB2_HASH) if os.path.isfile(os.path.join(NB2_DIR, f))}
check('B1. NB2 PNG 10장 해시 무변경 — 14r 추출 원본 그대로 (player·marcus·bron·alderic·sylvia·snooze + armor_head/body/legs/feet) · 1픽셀도 수정 없음',
      got_hash == NB2_HASH and sorted(os.listdir(NB2_DIR)) == sorted(NB2_HASH), {k: (got_hash[k] == NB2_HASH[k]) for k in NB2_HASH})
check('B2. NB2 10장 모두 43×57 RGBA',
      all(v == (43, 57) for v in sizes.values()) and all(Image.open(os.path.join(NB2_DIR, f)).mode == 'RGBA' for f in NB2_HASH), sizes)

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

errors, fails, statuses, nb2_ok = [], [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: (statuses.append((r.status, r.url)),
                                   fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None,
                                   nb2_ok.append(r.url) if ('assets/sprites/nb2/' in r.url and r.status == 200) else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(700)
        page.click('#btn-new'); page.wait_for_timeout(400)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(350)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(220)

    def grab_canvas():
        data = ev("document.getElementById('game').toDataURL('image/png')")
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1100)
    check('C1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔/페이지 에러 0 · NB2 이미지 10장 200 OK · 실패 요청 0',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [] and len(nb2_ok) == 10 and fails == [],
          (resp.status, len(nb2_ok), errors[:2], fails[:2]))
    fresh()

    # ---- C2: 런타임 스케일 상수 ----
    W = json.loads(ev("JSON.stringify({ ws: SL.CFG.WORLD_SCALE, sizes: SL.Engine.SIZES, king: { w: SL.Engine.KING.w, h: SL.Engine.KING.h }, kf: SL.CFG.KING_FINAL, nb: { W: SL.Art.NB2.W, H: SL.Art.NB2.H, AX: SL.Art.NB2.AX, FOOT: SL.Art.NB2.FOOT_ROW, SCALE: SL.Art.NB2.SCALE, all: SL.Art.NB2.allReady() } })"))
    check('C2. 런타임 스케일 — WORLD_SCALE { portal 32×80 · slime 1.75 · shard 1.75 · king 1.8 · prop 1.7 · projectile 1.4 } · SIZES 그린/옐로우 28×21 · 레드 35×35 · 분열체 18×18 · 블랙 32×25 / 32×25 / 39×39 · KING 101×79 · 3페이즈 26×26 유지',
          W['ws'] == {'portal': {'w': 32, 'h': 80}, 'slime': 1.75, 'shard': 1.75, 'king': 1.8, 'prop': 1.7, 'projectile': 1.4}
          and W['sizes']['green'] == {'w': 28, 'h': 21} and W['sizes']['yellow'] == {'w': 28, 'h': 21} and W['sizes']['red'] == {'w': 35, 'h': 35}
          and W['sizes']['shard'] == {'w': 18, 'h': 18} and W['sizes']['b_green'] == {'w': 32, 'h': 25} and W['sizes']['b_yellow'] == {'w': 32, 'h': 25}
          and W['sizes']['b_red'] == {'w': 39, 'h': 39} and W['sizes']['b_shard'] == {'w': 18, 'h': 18}
          and W['king'] == {'w': 101, 'h': 79} and (W['kf']['w'], W['kf']['h'], W['kf']['dizzyH']) == (26, 26, 22)
          and W['nb'] == {'W': 43, 'H': 57, 'AX': 19, 'FOOT': 56, 'SCALE': 1, 'all': True},
          (W['sizes'], W['king']))

    # ---- C3: 실제 렌더 크기(픽셀 bbox) ----
    BB = json.loads(ev("""(() => {
      const A = SL.Art, GY = SL.CFG.VIEW.GROUND_Y;
      function bbox(w, h, draw) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false; draw(x);
        const d = x.getImageData(0, 0, w, h).data;
        let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
        for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
          if (d[(yy * w + xx) * 4 + 3] > 8) { n++; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
        }
        return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, n };
      }
      const R = {};
      ['green', 'yellow', 'red', 'b_green', 'b_yellow', 'b_red'].forEach(tp => {
        R['slime_' + tp] = bbox(200, 250, x => A.drawSlime(x, tp, 100, GY, 0, 1, 0.3, 0, 'idle', 0, null));
      });
      R.shard_r = bbox(200, 250, x => A.drawShard(x, 100, 0, 0.5, false, 0));
      R.shard_b = bbox(200, 250, x => A.drawShard(x, 100, 0, 0.5, true, 0));
      R.king = bbox(220, 250, x => A.drawKing(x, { x: 100, yOff: 0, mode: 'idle', hitFlash: 0, targetX: 100, phase: 1 }, 0.3));
      R.portal_town_r = bbox(480, 270, x => A.drawPortalGlow(x, 'town', 160, 0.3, 640));
      R.portal_meadow_l = bbox(480, 270, x => A.drawPortalGlow(x, 'meadow', 0, 0.3, 720));
      ['weapon', 'smith', 'loot', 'potion'].forEach(lk => { R['prop_' + lk] = bbox(300, 250, x => A.drawNpcProps(x, lk, 100, GY, 0.3)); });
      R.player = bbox(43, 57, x => A.drawPlayer(x, { x: 19, y: 57, facing: 1, onGround: true, moving: false, animT: 0.3 }, 0.3, false, 0, 0, 0, false, 0, null, null));
      return JSON.stringify(R);
    })()"""))
    check('C3. 포탈 실제 렌더 bbox 32×78 (왼쪽 포탈 x0=0·오른쪽 포탈 x1=479 · y 130..207) — 캐릭터 키 57px 보다 큼(78 > 57) · 높이 76~84 · 폭 28~36',
          BB['portal_town_r']['w'] == 32 and BB['portal_town_r']['h'] == 78 and BB['portal_town_r']['x1'] == 479 and BB['portal_town_r']['x0'] == 448
          and BB['portal_meadow_l']['w'] == 32 and BB['portal_meadow_l']['h'] == 78 and BB['portal_meadow_l']['x0'] == 0 and BB['portal_meadow_l']['x1'] == 31
          and BB['portal_town_r']['h'] > 57 and BB['portal_town_r']['y0'] == 130 and BB['portal_town_r']['y1'] == 207
          and 28 <= BB['portal_town_r']['w'] <= 36 and 76 <= BB['portal_town_r']['h'] <= 84,
          (BB['portal_town_r'], BB['portal_meadow_l']))
    g = BB['slime_green']; yl = BB['slime_yellow']; rd = BB['slime_red']; bg = BB['slime_b_green']; by = BB['slime_b_yellow']; br = BB['slime_b_red']
    # 이전(1×) 렌더 bbox: 그린·옐로우 18×14 / 18×16(가시) · 레드 22×26(뿔) · 블랙 그린 20×16 · 블랙 옐로우 20×18 · 블랙 레드 24×29 (외곽선·그림자 포함)
    oldbb = {'green': (18, 14), 'yellow': (18, 16), 'red': (22, 26), 'b_green': (20, 16), 'b_yellow': (20, 18), 'b_red': (24, 29)}
    nowbb = {'green': (g['w'], g['h']), 'yellow': (yl['w'], yl['h']), 'red': (rd['w'], rd['h']), 'b_green': (bg['w'], bg['h']), 'b_yellow': (by['w'], by['h']), 'b_red': (br['w'], br['h'])}
    ratios = {k: (round(nowbb[k][0] / oldbb[k][0], 2), round(nowbb[k][1] / oldbb[k][1], 2)) for k in oldbb}
    check('C4. 일반·블랙 슬라임 렌더 bbox — 그린 32×24 · 옐로우 32×28(가시) · 레드 39×45(뿔) · 블랙 그린 36×28 · 블랙 옐로우 32×32 · 블랙 레드 43×49 · 이전 렌더 bbox 대비 모두 1.6~1.9× (1.75× 정픽셀 블록)',
          (g['w'], g['h']) == (32, 24) and (yl['w'], yl['h']) == (32, 28) and (rd['w'], rd['h']) == (39, 45)
          and (bg['w'], bg['h']) == (36, 28) and (by['w'], by['h']) == (32, 32) and (br['w'], br['h']) == (43, 49)
          and all(1.6 <= ratios[k][0] <= 1.9 and 1.6 <= ratios[k][1] <= 1.9 for k in oldbb),
          ratios)
    check('C5. 분열체 렌더 bbox 19×19 (레드·블랙 동일 · 기존 10×10 → 1.75×) · 킹 슬라임 1페이즈 bbox 104×103 (몸통 56×44 → 왕관 포함 · 1.7~2.0×) · 캐릭터 drawPlayer bbox 28×55(43×57 캔버스 안)',
          (BB['shard_r']['w'], BB['shard_r']['h']) == (19, 19) and (BB['shard_b']['w'], BB['shard_b']['h']) == (19, 19)
          and (BB['king']['w'], BB['king']['h']) == (104, 103) and 1.7 <= BB['king']['w'] / 58 <= 2.0 and 1.7 <= BB['king']['h'] / 59 <= 2.0
          and BB['king']['y1'] == 208 and BB['player']['w'] == 28 and BB['player']['h'] == 55 and BB['player']['y1'] == 56,
          (BB['shard_r'], BB['king'], BB['player']))
    pw = BB['prop_weapon']; ps = BB['prop_smith']; pl = BB['prop_loot']; pp = BB['prop_potion']
    check('C6. 마을 소품 렌더 bbox — 무기 거치대 26×44 · 모루 24×21 · 자루 23×24 · 물약 선반 28×42 (각 기존 대비 1.6~2.0× · NPC 중심 100 에서 x0 ≥ 124 = +24px: NB2 스프라이트 오른쪽 끝 cx+24 와 겹치지 않음)',
          (pw['w'], pw['h']) == (26, 44) and (ps['w'], ps['h']) == (24, 21) and (pl['w'], pl['h']) == (23, 24) and (pp['w'], pp['h']) == (28, 42)
          and 1.5 <= pw['w'] / 14 <= 2.05 and 1.5 <= pw['h'] / 26 <= 1.9 and 1.5 <= ps['w'] / 12 <= 2.1 and 1.5 <= pp['h'] / 23 <= 1.9
          and min(pw['x0'], ps['x0'], pl['x0'], pp['x0']) >= 124 and max(pw['x1'], ps['x1'], pl['x1'], pp['x1']) <= 152
          and all(v['y1'] == 207 for v in (pw, ps, pl, pp)),
          (pw, ps, pl, pp))

    # ---- C7: 히트박스·판정·HP바·데미지 숫자·투사체 동기화 ----
    HS = json.loads(ev("""(() => { const E = SL.Engine; const out = {};
      // 확대 히트박스(28×21) 경계 — 플레이어 x=170 이면 hb 172..206 ↔ 몬스터 rect 200..228 → 맞음 / x=160 이면 hb 162..196 → 빗나감
      function swing(px) {
        E.debug.warp('meadow', px);
        const g = E.rt.monsters.green_A; g.alive = true; g.hp = 90; g.hpGhost = 90; g.x = 214; g.state = 'idle'; g.vx = 0; g.cd = 999; g.jy = 0;
        E.P.facing = 1; E.P.attackCd = 0; E.rt.floats.length = 0; E.attack();
        return g.hp;
      }
      out.hit170 = swing(170); out.hit160 = swing(160);
      // 데미지 숫자 높이 — 그린 슬라임 상단(208-21=187) 위 (rect.y-2-4 = 181)
      E.debug.warp('meadow', 170);
      const g2 = E.rt.monsters.green_A; g2.alive = true; g2.hp = 90; g2.hpGhost = 90; g2.x = 214; g2.state = 'idle'; g2.vx = 0; g2.cd = 999;
      E.P.attackCd = 0; E.rt.floats.length = 0; E.attack();
      out.floatY = E.rt.floats.length ? Math.round(E.rt.floats[0].y * 100) / 100 : null;
      out.floatText = E.rt.floats.length ? E.rt.floats[0].text : null;
      // 분열체 스폰 간격 — [-42,-14,14,42]
      E.debug.warp('nest', 200); const r = E.rt.monsters.red_A; r.alive = true; r.hp = 360; r.x = 372; r.homeX = 372;
      E.debug.hurt('red_A', 9999);
      out.shardX = r.shards.map(s => Math.round(s.x)); out.shardOffs = r.shards.map(s => Math.round(s.x - r.homeX));
      out.shardRect = (function () { const sh = r.shards[0]; return { w: SL.Engine.SIZES.shard.w, h: SL.Engine.SIZES.shard.h }; })();
      // 킹 히트박스 101×79
      E.debug.warp('boss', 240); out.kingHit = E.debug.state().kingHit;
      out.sizes = E.SIZES;
      return JSON.stringify(out); })()"""))
    check('C7. 판정 동기화 — 확대 히트박스(28×21) 경계: 플레이어 x=170 공격은 맞음(hp 90→80) · x=160 은 빗나감(hp 90) · 데미지 숫자 y=181(슬라임 상단 187 위) · 분열체 간격 [-42,-14,14,42] · kingHit {x 285.5, y 129, w 101, h 79}',
          HS['hit170'] == 80 and HS['hit160'] == 90 and HS['floatY'] == 181 and HS['shardOffs'] == [-42, -14, 14, 42]
          and HS['shardX'] == [330, 358, 386, 414] and HS['shardRect'] == {'w': 18, 'h': 18}
          and HS['kingHit'] == {'x': 285.5, 'y': 129, 'w': 101, 'h': 79}
          and HS['sizes']['green'] == {'w': 28, 'h': 21},
          (HS['hit170'], HS['hit160'], HS['floatY'], HS['shardOffs'], HS['kingHit']))
    check('C8. 렌더 bbox ↔ 히트박스(SIZES) 일치 — 외곽선 포함 폭 차이 ≤ 5px (그린 32↔28 · 레드 39↔35 · 분열체 19↔18 · 킹 104↔101 · 블랙 그린 36↔32 · 블랙 레드 43↔39)',
          abs(g['w'] - 28) <= 5 and abs(rd['w'] - 35) <= 5 and abs(BB['shard_r']['w'] - 18) <= 5 and abs(BB['king']['w'] - 101) <= 5
          and abs(bg['w'] - 32) <= 5 and abs(br['w'] - 39) <= 5 and abs(yl['w'] - 28) <= 5 and abs(by['w'] - 32) <= 5,
          (g['w'], rd['w'], bg['w'], br['w'], BB['shard_r']['w'], BB['king']['w']))

    # 몬스터 HP 바(텍스트 레이어) — 그린 슬라임: topY = 208-21-12 = 175 → 바 172..175 · 폭 28 · 중심 = 슬라임 x
    SCAN_JS = """(window.__scanColors = function (colors) {
      const c = document.getElementById('text-layer'); const x = c.getContext('2d');
      const d = x.getImageData(0, 0, c.width, c.height).data; const sx = c.width / 480, sy = c.height / 270;
      const want = {}; colors.forEach(h => { want[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; });
      const out = {}; colors.forEach(h => out[h] = []);
      for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) {
        const i = (yy * c.width + xx) * 4; if (d[i + 3] < 200) continue;
        for (const h in want) { const w = want[h];
          if (Math.abs(d[i] - w[0]) < 8 && Math.abs(d[i + 1] - w[1]) < 8 && Math.abs(d[i + 2] - w[2]) < 8) { out[h].push([xx / sx, yy / sy]); break; } }
      }
      const res = {};
      colors.forEach(h => { const pts = out[h]; if (!pts.length) { res[h] = null; return; }
        let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; pts.forEach(p => { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; });
        res[h] = { n: pts.length, x0: +x0.toFixed(2), y0: +y0.toFixed(2), x1: +x1.toFixed(2), y1: +y1.toFixed(2), pts: pts.map(p => [+p[0].toFixed(1), +p[1].toFixed(1)]) }; });
      return res;
    }); 1"""
    ev(SCAN_JS)
    ev("__SLIME__.Engine.debug.warp('meadow', 175)")
    page.wait_for_function("SL.Engine.rt.monsters.green_A.alive === true", timeout=8000)
    ev("(() => { const g = SL.Engine.rt.monsters.green_A; g.hp = g.maxHp; g.hpGhost = g.maxHp; })()")
    page.wait_for_timeout(90)
    bar = json.loads(ev("""JSON.stringify((() => { const g = SL.Engine.rt.monsters.green_A;
      const r = window.__scanColors(['#5ecf4f']);
      return { gx: Math.round(g.x), gy: g.jy, pts: r['#5ecf4f'] ? r['#5ecf4f'].pts.filter(p => Math.abs(p[0] - g.x) <= 16) : [] }; })())"""))
    pts = bar['pts']
    bx0 = min(p[0] for p in pts) if pts else None; bx1 = max(p[0] for p in pts) if pts else None
    by0 = min(p[1] for p in pts) if pts else None; by1 = max(p[1] for p in pts) if pts else None
    check('C9. 몬스터 HP 바 동기화(텍스트 레이어 픽셀) — 그린 슬라임(x 중심) 바 색 #5ecf4f 가 y 172~176 · 폭 26~30 · 중심이 슬라임 x 와 ±3px (topY = GY-21-12 = 175)',
          pts and 171 <= by0 <= 173.5 and 174 <= by1 <= 176.5 and 26 <= (bx1 - bx0) <= 30 and abs((bx0 + bx1) / 2 - bar['gx']) <= 3,
          (bar['gx'], bx0, bx1, by0, by1, len(pts)))
    # 분열체 HP 바 — 색 #ffb37a · topY = 208-18-8 = 182 → 바 179..182
    ev("__SLIME__.Engine.debug.warp('nest', 330)")
    page.wait_for_function("SL.Engine.rt.monsters.red_A.alive === true", timeout=8000)
    ev("(() => { const E = SL.Engine; const r = E.rt.monsters.red_A; r.hp = 360; r.hpGhost = 360; r.x = 372; r.respawnAt = 0; E.debug.hurt('red_A', 9999); })()")
    page.wait_for_timeout(180)
    shbar = json.loads(ev("JSON.stringify((() => { const r = window.__scanColors(['#ffb37a'])['#ffb37a']; const alive = SL.Engine.rt.monsters.red_A.shards.filter(s => s.alive).length; return { alive, ys: r ? [Math.min(...r.pts.map(p => p[1])), Math.max(...r.pts.map(p => p[1]))] : null, n: r ? r.n : 0 }; })())"))
    check('C10. 분열체 HP 바 동기화 — 색 #ffb37a 픽셀이 y 178~183 (topY = GY-18-8 = 182) 에 표시 · 화면에 살아있는 분열체 4마리',
          shbar['alive'] == 4 and shbar['ys'] is not None and 179 <= shbar['ys'][0] <= 181 and 181 <= shbar['ys'][1] <= 183.5 and shbar['n'] >= 20, shbar)
    # 가시 투사체 — 옐로우 슬라임이 발사: w 13 · h 7 · y GY-11(197)
    ev("__SLIME__.Engine.debug.warp('swamp', 330)")
    page.wait_for_function("SL.Engine.rt.projectiles.length > 0", timeout=9000)
    proj = json.loads(ev("JSON.stringify(SL.Engine.rt.projectiles.map(p => ({ w: p.w, h: p.h, y: p.y, kind: p.kind })))"))
    check('C11. 가시 투사체 동기화 — w 13 · h 7 (1.4×) · 발사 높이 y = GY-11 = 197',
          len(proj) >= 1 and all(p['w'] == 13 and p['h'] == 7 and p['y'] == 197 and p['kind'] == 'spike' for p in proj), proj)

    # ---- C12: 마을 HP 회복 = 추가 HP 포함 전체 최대 HP ----
    fresh()
    heal = json.loads(ev("""(() => { const E = SL.Engine; const s = E.getState();
      const h = E.debug.grantArmor('helmet'); E.debug.setEnhArmor(h.uid, 10); E.setEquipArmor(h.uid);
      const v = E.debug.grantArmor('vest'); E.debug.setEnhArmor(v.uid, 30); E.setEquipArmor(v.uid);
      const p = E.debug.grantArmor('pants'); E.debug.setEnhArmor(p.uid, 30); E.setEquipArmor(p.uid);
      E.debug.setHp(100);
      const ps0 = E.playerStats();
      // 마을 자동 회복 1초마다 최대 HP 5% — update(0.05) × 40 = 2초 → 100 + 2×46 = 192 (기본 HP 100 을 넘어 계속 찬다)
      for (let i = 0; i < 40; i++) E.update(0.05, false);
      const hp2s = s.player.hp;
      for (let i = 0; i < 400; i++) E.update(0.05, false);   // +20초 → 925.0 까지
      const hpFull = s.player.hp;
      SL.UI.updateHud();
      return JSON.stringify({ hpMax: ps0.hpMax, base: ps0.baseHp, add: ps0.armorAddHp, hp2s, hpFull, hud: document.getElementById('hud-hp-text').textContent,
        fill: document.getElementById('hud-hp-fill').style.width }); })()"""))
    check('C12. 마을 HP 회복 — 보호구 착용(안전모+10·조끼+30·바지+30) 최대 HP 925.0: 100 → 2초 뒤 192(기본 HP 100 을 넘어 계속) → 20초 더(총 22초) 925.0 · HUD 「925 / 925」 · 바 100%',
          abs(heal['hpMax'] - 925.0) < 1e-9 and heal['base'] == 100 and abs(heal['add'] - 825.0) < 1e-9
          and abs(heal['hp2s'] - 192) < 1e-9 and abs(heal['hpFull'] - 925.0) < 1e-9 and heal['hud'] == '925 / 925' and heal['fill'] == '100%', heal)
    # 부활 = 전체 최대 HP(925) · 레벨업 = 전체 최대 HP(935) · 포션 = 전체 최대 HP의 10%
    life = json.loads(ev("""(() => { const E = SL.Engine; const s = E.getState(); const out = {};
      E.debug.setHp(100); E.debug.killPlayer(); E.debug.advanceDeath(10);
      out.revive = { map: s.player.map, hp: s.player.hp, hpMax: E.playerStats().hpMax };
      E.debug.setHp(50); E.debug.gainExp(150);
      out.levelup = { lv: s.player.lv, hp: s.player.hp, hpMax: E.playerStats().hpMax };
      E.debug.setHp(1); s.player.potions = 1; E.rt.death = null; E.usePotion();
      out.potion = { hp: s.player.hp, heal: Math.floor(E.playerStats().hpMax * 0.10) };
      return JSON.stringify(out); })()"""))
    check('C13. 부활·레벨업·포션도 전체 최대 HP 기준 — 부활 hp 925.0(기본 100만 아님) · 레벨업 Lv2 hp 935.0(110+825) · 포션 회복 = floor(935×10%) = 93 → hp 94',
          life['revive'] == {'map': 'town', 'hp': 925, 'hpMax': 925}
          and life['levelup'] == {'lv': 2, 'hp': 935, 'hpMax': 935}
          and life['potion'] == {'hp': 94, 'heal': 93}, life)

    # ---- C14: 소수점 1자리 항상 내림 ----
    F = json.loads(ev("""JSON.stringify((() => { const F = SL.CFG.Fmt;
      return { floor1: [11.25, 27.35, 7.35, 16.7, 1.15, 80.25, 17.75, 1.45, 1.07, 0.46, -1.15].map(v => F.floor1(v)),
               round1: [11.25, 27.35, 7.35, 16.7].map(v => F.round1(v)),
               fixed1: [11.25, 27.35, 7.35, 16.7, 80.25, 0.08].map(v => F.fixed1(v)),
               fixed2: [86.95652173913044, 98.52216748768473, 91.74311926605505, 0.125].map(v => F.fixed2(v)),
               num: [67.45, 56.2, 14.25].map(v => F.num(v)),
               lines: SL.CFG.equipStatLines('weapon', SL.CFG.WEAPONS.STICK, 10).map(l => ({ key: l.key, cur: l.curValText, next: l.nextValText, curText: l.curText, nextText: l.nextText })),
               lines11: SL.CFG.equipStatLines('weapon', SL.CFG.WEAPONS.STICK, 11).map(l => ({ cur: l.curValText, next: l.nextValText }))
      }; })())"""))
    check('C14. Fmt.floor1 = 항상 내림 — 11.25→11.2 · 27.35→27.3 · 7.35→7.3 · 16.7→16.7 · 1.15→1.1 · 80.25→80.2 · 17.75→17.7 · 1.45→1.4 · 1.07→1.0 · 0.46→0.4 · -1.15→-1.2 (round1 도 같은 내림)',
          F['floor1'] == [11.2, 27.3, 7.3, 16.7, 1.1, 80.2, 17.7, 1.4, 1.0, 0.4, -1.2] and F['round1'] == [11.2, 27.3, 7.3, 16.7]
          and F['fixed1'] == ['11.2', '27.3', '7.3', '16.7', '80.2', '0.0'] and F['fixed2'] == ['86.95', '98.52', '91.74', '0.12']
          and F['num'] == ['67.4', '56.2', '14.2'], F)
    check('C15. equipStatLines 표시도 내림 — 막대기 +10 curValText 11.2(11.25) · nextValText 12.2(12.25) · +11 은 12.2 → 다음 13.4(13.4) · curText 「추가 공격력 증가율 +125.0%」 → nextText 「+145.0%」',
          F['lines'][0]['cur'] == '11.2' and F['lines'][0]['next'] == '12.2' and F['lines11'][0]['cur'] == '12.2' and F['lines11'][0]['next'] == '13.4'
          and F['lines'][0]['curText'] == '추가 공격력 증가율 +125.0%' and F['lines'][0]['nextText'] == '추가 공격력 증가율 +145.0%', F['lines'])
    # UI: 상태창·장비창·강화 목록·HUD ATK — 막대기 +10 장착 + Lv15 (ATK 56.2 + 11.25 = 67.45 → 67.4)
    ev("""(() => { const E = SL.Engine; const s = E.getState(); s.player.lv = 15; s.player.exp = 0;
      s.weapons.length = 0; const w = E.debug.giveStick(); E.debug.setEnh(w.uid, 10); E.setEquip(w.uid);
      s.stones.common = 100; E.debug.warp('town', 218); })()""")
    page.wait_for_timeout(320)
    hud_atk = ev("document.getElementById('hud-atk').textContent")
    ev("__SLIME__.UI.openStatus()"); page.wait_for_timeout(240)
    st_weapon = page.inner_text('.status-eq .se-sub') if page.locator('.status-eq .se-sub').count() else ''
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    ev("__SLIME__.UI.openEquipment()"); page.wait_for_timeout(240)
    eq_top = page.inner_text('#eq-top-weapon') if page.locator('#eq-top-weapon').count() else ''
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(220)
    page.click('#forge-type-weapon'); page.wait_for_timeout(220)
    forge_pick = page.locator('#forge-weapon-list .enh-pick-sub').all_inner_texts() if page.locator('#forge-weapon-list .enh-pick-sub').count() else []
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    check('C16. 상태창·장비창·강화 목록·HUD 내림 — Lv15 + 막대기 +10: HUD ATK 「67.4」(67.45, 반올림 67.5 아님) · 상태창 「추가 ATK +11.2 (+125.0%)」 · 장비창 장착 효과 「추가 ATK +11.2」 · 강화 목록 「강화 +10 · 추가 ATK +11.2」 · 11.3 없음',
          hud_atk == '67.4' and '추가 ATK +11.2 (+125.0%)' in st_weapon and '추가 ATK +11.2' in eq_top
          and any('강화 +10 · 추가 ATK +11.2' in t for t in forge_pick) and '11.3' not in st_weapon and '11.3' not in eq_top
          and not any('11.3' in t for t in forge_pick),
          (hud_atk, st_weapon.replace('\n', ' / '), eq_top.replace('\n', ' / ')[:120], forge_pick[:3]))
    # 사망 카운트다운 4.98 → 「4.9 초」 (반올림이면 5.0) · 스킬 쿨타임 숫자 ≤ 남은 시간
    dtxt = ev("""(() => { const E = SL.Engine; E.debug.killPlayer(); E.debug.advanceDeath(1.52); SL.UI.updateHud(); return document.getElementById('death-time').textContent; })()""")
    ev("__SLIME__.Engine.debug.advanceDeath(10);"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.warp('town', 218); __SLIME__.Engine.P.skillCd = 0;"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.skill()"); page.wait_for_timeout(40)
    cdinfo = json.loads(ev("""JSON.stringify((() => { const cd = SL.Engine.P.skillCd; const t = document.querySelector('#slot-skill .cd-text').textContent; return { cd, txt: t }; })())"""))
    check('C17. 타이머 숫자도 내림 — 사망 카운트다운 남은 4.98초 → 「4.9 초」(반올림 5.0 아님) · 스킬 쿨타임 표시 숫자 ≤ 실제 남은 시간(반올림이면 커짐) · 소스 CFG.Fmt.fixed1',
          dtxt == '4.9 초' and cdinfo['txt'] != '' and cdinfo['txt'].replace('.', '', 1).isdigit()
          and float(cdinfo['txt']) <= cdinfo['cd'] + 1e-9 and cdinfo['cd'] - float(cdinfo['txt']) < 0.11,
          (dtxt, cdinfo))

    # ---- C18: 회귀 — NB2 상태 ----
    nb = json.loads(ev("JSON.stringify({ all: SL.Art.NB2.allReady(), keys: SL.Art.NB2.keys, armor: SL.Art.NB2.armorKeys.map(s => SL.Art.NB2.layerReady(s)), url: SL.Art.NB2.url('player'), failed: SL.Art.NB2.failed })"))
    check('C18. NB2 회귀 0 — 6인+보호구 4장 로드 · URL assets/sprites/nb2/player.png?v=20261229r · 실패 0 · SCALE 1 · 43×57',
          nb['all'] is True and nb['armor'] == [True, True, True, True] and nb['url'] == 'assets/sprites/nb2/player.png?v=20261229r' and nb['failed'] == {}, nb)

    # ---- C19: 스크린샷 3장 ----
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 44)"); page.wait_for_timeout(500)
    im0 = grab_canvas()
    ev("__SLIME__.Engine.debug.warp('town', 480)"); page.wait_for_timeout(650)
    ev("window.__t_savedDP = SL.Art.drawPlayer; SL.Art.drawPlayer = function () {};")
    page.wait_for_timeout(110)
    im1 = grab_canvas()
    ev("SL.Art.drawPlayer = window.__t_savedDP; delete window.__t_savedDP;")
    full = Image.new('RGB', (640, 270))
    full.paste(im0.crop((0, 0, 480, 270)), (0, 0))
    full.paste(im1.crop((320, 0, 480, 270)), (480, 0))
    full.resize((1280, 540), Image.NEAREST).save(f'{SHOTS}/r14t_village_scale.png')
    ev("__SLIME__.Engine.debug.warp('meadow', 175)")
    page.wait_for_function("SL.Engine.rt.monsters.green_A.alive === true", timeout=8000)
    page.wait_for_timeout(350)
    page.screenshot(path=f'{SHOTS}/r14t_meadow_slime_scale.png')
    ev("__SLIME__.Engine.debug.warp('boss', 240)"); page.wait_for_timeout(550)
    page.screenshot(path=f'{SHOTS}/r14t_boss_king_scale.png')
    check('C19. 스크린샷 3장 저장 — r14t_village_scale.png(640px 마을 합성 · 1280×540) · r14t_meadow_slime_scale.png · r14t_boss_king_scale.png (> 8000 bytes)',
          all(os.path.isfile(f'{SHOTS}/{n}') and os.path.getsize(f'{SHOTS}/{n}') > 8000 for n in ['r14t_village_scale.png', 'r14t_meadow_slime_scale.png', 'r14t_boss_king_scale.png'])
          and Image.open(f'{SHOTS}/r14t_village_scale.png').size == (1280, 540),
          [os.path.getsize(f'{SHOTS}/{n}') if os.path.isfile(f'{SHOTS}/{n}') else None for n in ['r14t_village_scale.png', 'r14t_meadow_slime_scale.png', 'r14t_boss_king_scale.png']])
    check('C20. 콘솔 에러 0 · 페이지 에러 0 · 실패 요청 0 · HTTP 4xx/5xx 0', errors == [] and fails == [] and all(s < 400 for s, _ in statuses), (errors[:3], fails[:3]))
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round14t.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
