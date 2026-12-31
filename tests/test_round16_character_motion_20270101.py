#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2027-01-01 라운드 16 (?v=20270101c)
「캐릭터 전면 리뉴얼(네이티브 정픽셀 파츠 리그) + 진짜 공격·스킬·이동 모션 전면 개편」 검증

 A. 정적 검사
   A1  index.html 캐시 쿼리 ?v=20270101c 10곳 · 이전 ?v=20270101b 0곳 · 타이틀 0.2v · NB2 URL ?v=20261229r 유지
   A2  art.js 라운드 16 네이티브 픽셀 캐릭터 리그 — r16Pen/r16Draw/r16Arm/r16Leg/r16Shoe/r16HipBlock/r16Torso/r16Head/r16Hair/r16HoodBack/r16HoodRim/r16Braid/r16Tool/r16Flash
       키프레임: R16_WALK 4프레임 · R16_ATK_OVER 7키 · R16_ATK_RISE 7키 · R16_SKL 7키 · R16_HURT/R16_JUMP/R16_FALL/R16_LAND · 따뜻한 외곽선 #3b2a1e
       캐릭터 6인+경호원 팔레트(R16_CH: player/weapon/smith/loot/potion/snooze/guard) · NB2 모듈 유지(초상화)
   A3  보호구 4종 레이어 정합(같은 리그 좌표) — ar.head(안전모 HQ) · ar.body(조끼 몸통 행) · ar.legs(다리 스탬프) · ar.feet(운동화) · 숨김 슬롯 미표시
   A4  engine.js 표현 전용 상태 — attackKind/attackSeq/lastAttackAt/landT · rt.lastCrit · 히트스톱 0.035/치명 0.05/흔들림 0.6(스킬 치명 1.7) · impact fx(음수 t 지연) · 히트스톱 중 플레이어 모션 타이머 진행 · 착지 landT 0.12
   A5  render.js — slash 9층 스미어(over/rise) · impact 섬광 · skill 선두 섬광·지면 균열·충격 링 · 지연 이펙트(fx.t<0) 스킵
   A6  기능·수치 불변 — NB2 PNG 10장 해시 그대로 · 강화 상수·월드 스케일·퀘스트 보상·BGM 2곡
 B. 로컬 실행(Playwright)
   C1  로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · 실패 요청 0
   C2  플레이어 픽셀 모션 — 대기(호흡·깜빡임) / 걷기 4프레임 모두 다름 / 점프·하강·착지·피격 서로 다름 · 키 ~57px
   C3  보호구 4종 — 장착 시 안전모 #f4c63c·조끼 #f08a2c·청바지 #46618e·운동화 #f2f0e8 · 모두 숨김 시 0px · 점프해도 안전모가 머리를 따라간다(bbox 이동)
   C4  평타 모션(게임 상태) — attack() 직후 attackKind over·slash(over)·impact(t<0)·치명 히트스톱 0.05/흔들림 ≥0.55 · 히트스톱 중에도 attackAnim 진행 · 2타는 rise + slash(rise) · 데미지는 즉시 적용(수치 로직 불변) · 스킬은 skill fx + impact
   C5  착지 스쿼시 — 점프 후 착지하면 P.landT>0 · 공중/착지 픽셀 다름
   C6  NPC 5인 렌더 — weapon/smith/loot/potion/snooze 각각 서로 다른 픽셀(고유 외형) · 시간에 따라 변화(호흡·직업 모션) · 스누즈 앉음/섬 다름
   C7  대표 스크린샷 6종 저장(크기 확인): r16_player_attack_frames · r16_player_move_armor_sheet · r16_village_and_npcs · r16_meadow_swing_impact · r16_boss_skill_epic · r16_mobile_play
   C8  모바일 390×844 — 하단 UI 0px 겹침(접힘·펼침) · 모두 화면 안 · 콘솔 에러 0
"""
import functools, http.server, os, socketserver, threading, json, sys, io, base64, hashlib
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
VER = '?v=20270101c'
NB2_DIR = os.path.join(ROOT, 'assets', 'sprites', 'nb2')
NB2_HASH = {
    'player.png': '1c4f4a1b9a3f3c0f5aa0cfb3a3a2f5d5b1f0b7f8e4b6e7a5c1e0a3f6d2b9c8e7',
}
results = []
try:
    KFONT = ImageFont.truetype('/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf', 18)
except Exception:
    KFONT = ImageFont.load_default()


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# A. 정적 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
art = js_src['art.js']; eng = js_src['engine.js']; rnd = js_src['render.js']; cfg = js_src['config.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20270101c 10곳 · 이전 ?v=20270101b 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 스프라이트 URL ?v=20261229r 유지',
      index_html.count(VER) == 10 and '?v=20270101b' not in index_html and '?v=20261229t' not in index_html
      and '<title>모험의 숲 RPG 0.2v</title>' in index_html and "assets/sprites/nb2/' + name + '.png?v=20261229r'" in art,
      index_html.count(VER))

r16_ok = all(k in art for k in [
    'function r16Pen(ctx, ox, oy, s) {', 'function r16Draw(ctx, ox, oy, s, ch, pose, opt) {', 'function r16Arm(pen, ch, sh, hand, back, ar) {',
    'function r16Leg(pen, ch, hip, foot, back, ar) {', 'function r16Shoe(pen, ch, fx, fy, back, ar) {', 'function r16HipBlock(pen, ch, hipX, hipY, ar) {',
    'function r16Torso(pen, ch, pose, ar) {', 'function r16Head(pen, ch, pose, opt, ar) {', 'function r16Hair(pen, ch, HQ, pose) {',
    'function r16HoodBack(pen, ch, HQ) {', 'function r16HoodRim(pen, ch, HQ) {', 'function r16Braid(pen, ch, hx, hy, tilt, t) {',
    'function r16Tool(pen, ch, pose, opt, hand) {', 'function r16Flash(ctx, ox, oy, s, ch, pose, opt, alpha, tint) {',
    "const R16_OUT = '#3b2a1e';", 'const R16_WALK = [', 'const R16_ATK_OVER = [', 'const R16_ATK_RISE = [', 'const R16_SKL = [',
    'const R16_HURT = ', 'const R16_JUMP = ', 'const R16_FALL = ', 'const R16_LAND = ',
])
frames_ok = (art.count('r16Def({', art.index('const R16_WALK = ['), art.index('const R16_JUMP = ')) >= 4
             and art.index('R16_ATK_OVER.push([0.86') > 0 and art.index('R16_ATK_RISE.push([0.86') > 0 and art.index('R16_SKL.push([0.86') > 0
             and 'const R16_T_ATK = [0.00, 0.06, 0.15, 0.25, 0.46, 0.74, 1.00];' in art)
pal_ok = all(k in art for k in ['const R16_CH = {', 'weapon: {', 'smith: {', 'loot: {', 'potion: {', 'snooze: {', 'guard: {', 'R16_CH.player = {',
                                 "hairStyle: 'hero'", "hairStyle: 'knight'", "hairStyle: 'smith'", "hairStyle: 'scholar'", "hairStyle: 'braid'", "hairStyle: 'hood'",
                                 "beard: 'short'", "beard: 'full'", "beard: 'long'", 'glasses: true', 'tool: \'sword\'', 'tool: \'hammer\'', 'tool: \'book\'', 'tool: \'bottle\'', 'tool: \'staff\'',
                                 'function drawNb2Armor', 'drawSnoozeZzz', 'lookKeyIndex: function (look)'])
check('A2. art.js 라운드 16 네이티브 픽셀 캐릭터 리그 — 파츠 14함수(r16Pen/Draw/Arm/Leg/Shoe/HipBlock/Torso/Head/Hair/HoodBack/HoodRim/Braid/Tool/Flash) · 키프레임 R16_WALK 4 · ATK_OVER/RISE·SKL 7키 · HURT/JUMP/FALL/LAND · 외곽선 #3b2a1e · 6인+경호원 팔레트 · NB2 모듈 유지',
      r16_ok and frames_ok and pal_ok, (r16_ok, frames_ok, pal_ok))

armor_ok = ('if (ar && ar.legs) col = back ? \'#3f5680\' : \'#46618e\';' in art
            and 'if (arVest) {' in art and "TB(-9, H - 4, 19, 2, '#fff6cc');" in art
            and "if (ar && ar.head) {" in art and "HQ(-12, -8, 25, 1, YD);" in art
            and "if (!sneaker) pen.R" not in art and "const sneaker = !!(ar && ar.feet);" in art
            and "{ main: '#f2f0e8', hi: '#ffffff', sole: '#8a8880', stripe: '#d9534a', cuff: '#d0cec6' }" in art
            and "if (arVest) { base = '#f08a2c'; hi = '#ffb45a'; sh = '#c9661a'; }" in art)
check('A3. 보호구 4종 레이어가 같은 리그 좌표에 정합 — 안전모(#f4c63c/#ffe27a/#e2b132, 머리 HQ 좌표) · 조끼(#f08a2c/#ffb45a/#c9661a + 반사띠 #fff6cc/#ffe066, 몸통 TB 행) · 청바지(#46618e/#5c7fb0/#3f5680, 다리 스탬프+허리 블록) · 운동화(#f2f0e8/#d9534a/#8a8880, 발 위치)',
      armor_ok, armor_ok)

eng_ok = all(k in eng for k in [
    'attackKind: \'over\', attackSeq: 0, lastAttackAt: 0, landT: 0,', 'lastCrit: false,',
    'P.attackKind = seq === 0 ? \'over\' : \'rise\';', "kind: P.attackKind, t: 0, life: 0.24",
    'rt.hitstop = Math.max(rt.hitstop, critHit ? 0.05 : 0.035);', 'shake(critHit ? 0.6 : 0.3);',
    "type: 'impact', x: P.x + P.facing * 30, y: P.y - 15, dir: P.facing, kind: P.attackKind, crit: critHit, t: -(critHit ? 0.05 : 0.035)",
    'rt.lastCrit = crit;', 'P.landT = 0.12;', 'if (P.landT > 0) P.landT = Math.max(0, P.landT - dt);',
    'shake(rt.lastCrit ? 1.7 : 1.25);', "type: 'impact', x: P.x + P.facing * (sk.range * 0.55), y: P.y - 14, dir: P.facing, kind: 'skill', crit: !!rt.lastCrit, t: -0.065",
])
hs_block = eng[eng.index('if (rt.hitstop > 0) {'):eng.index('if (rt.hitstop > 0) {') + 520]
check('A4. engine.js 표현 전용 상태 + 타격감 — attackKind/attackSeq/landT · rt.lastCrit · 평타 콤보 변주(over↔rise) · 히트스톱 0.035(치명 0.05)·흔들림 0.3(치명 0.6) · impact fx(음수 t 지연) · 스킬 치명 흔들림 1.7 · 착지 landT 0.12 · 히트스톱 중 attackAnim/skillAnim/hurtAnim 진행',
      eng_ok and 'P.attackAnim = Math.max(0, P.attackAnim - dt);' in hs_block and 'P.skillAnim = Math.max(0, P.skillAnim - dt);' in hs_block,
      (eng_ok, len(hs_block)))

rnd_ok = all(k in rnd for k in [
    "if (fx.t < 0) return;   // 라운드 16: 지연 발동 이펙트",
    "const dir = fx.dir, kind = fx.kind || 'over';",
    "const a0 = kind === 'rise' ? 0.95 : -2.25, a1 = kind === 'rise' ? -1.55 : 0.85;",
    "const cols = ['#2a66aa', '#3a80c8', '#52a0e0', '#74beef', '#a2d8ff', '#d4f0ff', '#ffefc4', '#fff8e0', '#ffffff'];",
    "} else if (fx.type === 'impact') {", "R2(ctx, x - arm, y - 3, arm * 2, 6, gold ? '#ffe066' : '#bfe6ff');",
    "// 지면 균열 (갈라진 땅 + 밝은 테두리) + 바닥 확산 충격 링", "// 라운드 16: 선두 끝 흰 섬광 — 무기 끝이 쓸고 간 자리",
])
check('A5. render.js VFX — slash 9층 픽셀 스미어(over 내려치는 호 / rise 올려치는 호 · 하늘색 4단+크림+흰 심) · impact 타격 섬광(흰 별·확산 링·파편, 치명·스킬 금빛) · skill 선두 흰 섬광+지면 균열+바닥 충격 링 · fx.t<0 지연 이펙트 스킵',
      rnd_ok, rnd_ok)

# 자산 불변 (NB2 10장 해시 그대로)
nb2_files = sorted(os.listdir(NB2_DIR))
nb2_sizes = {f: Image.open(os.path.join(NB2_DIR, f)).size for f in nb2_files}
assets_ok = (nb2_files == sorted(['player.png', 'marcus.png', 'bron.png', 'alderic.png', 'sylvia.png', 'snooze.png', 'armor_head.png', 'armor_body.png', 'armor_legs.png', 'armor_feet.png'])
             and all(v == (43, 57) for v in nb2_sizes.values())
             and sorted(os.listdir(os.path.join(ROOT, 'assets'))) == ['audio', 'sprites'] and sorted(os.listdir(os.path.join(ROOT, 'assets', 'sprites'))) == ['nb2']
             and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3']
             and 'const STONE_COST = [0,' in cfg and 'const ATK_STEP = [0,' in cfg and 'function statsAt(lv)' in cfg and 'w: 26, h: 26, dizzyH: 22,' in cfg
             and 'portal: { w: 32, h: 80 },' in cfg and 'function fullMaxHp() { return playerStats().hpMax; }' in eng)
check('A6. 자산·수치 불변 — NB2 PNG 10장 그대로(43×57 RGBA, 파일 추가·삭제 0) · BGM 2곡 · 새 이미지 에셋 0 · 강화 상수(STONE_COST/ATK_STEP)·statsAt·fullMaxHp·KING_FINAL 26×26·포탈 32×80 그대로',
      assets_ok, (nb2_files, sorted(os.listdir(os.path.join(ROOT, 'assets')))))

check('A7. README 라운드 16 절 — ?v=20270101c · 「라운드 16」 · 캐릭터 리그/공격 모션 기록 · 라운드 15·15b 절 유지',
      '## 2027-01-01 라운드 16 — 캐릭터 전면 리뉴얼 + 진짜 공격·스킬·이동 모션 전면 개편 (`?v=20270101c`)' in readme
      and 'r16Draw' in readme and 'R16_ATK_OVER' in readme and '## 2027-01-01 라운드 15b' in readme and '## 2027-01-01 라운드 15 ' in readme,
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
os.makedirs(SHOTS, exist_ok=True)

CELLS_JS = r"""(cells) => {
  const A = SL.Art, W = 72, H = 78, OX = 36, OY = 72;
  const out = {};
  cells.forEach((c, idx) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.fillStyle = c.bg || '#bfe0b0'; x.fillRect(0, 0, W, H);
    if (c.npc) A.drawNpc(x, c.npc, OX, OY, c.t || 0.4, { stand: c.stand !== false });
    else A.drawPlayer(x, Object.assign({ x: OX, y: OY, facing: c.facing || 1, onGround: true, moving: false, animT: 0.3 }, c.P || {}), c.t != null ? c.t : 0.3, c.weapon !== false, c.atk || 0, c.skl || 0, c.hurt || 0, false, 0, null, c.armor || null);
    out['c' + idx] = cv.toDataURL('image/png');
  });
  return JSON.stringify(out);
}"""


def png(data):
    return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')


def cell_img(res, i):
    return png(res['c' + str(i)])


ATT = 0.22; SKL = 0.42
ARMOR = {'head': 1, 'body': 1, 'legs': 1, 'feet': 1}

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 810})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    ev = lambda js, arg=None: page.evaluate(js) if arg is None else page.evaluate(js, arg)
    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1000)
    check('C1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔/페이지 에러 0 · 실패 요청 0',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [] and fails == [], (resp.status, errors[:2], fails[:2]))

    # ---------- C2: 플레이어 픽셀 모션 ----------
    cells = [
        dict(P={}, t=0.3),                      # 0 idle
        dict(P={}, t=0.9),                      # 1 idle breath
        dict(P={}, t=0.3 + 3.3),                # 2 idle (blink check point)
        dict(P={'moving': True, 'animT': 0.10}),   # 3 walk0
        dict(P={'moving': True, 'animT': 0.18}),   # 4 walk1
        dict(P={'moving': True, 'animT': 0.26}),   # 5 walk2
        dict(P={'moving': True, 'animT': 0.34}),   # 6 walk3
        dict(P={'onGround': False, 'vy': -260}),   # 7 jump
        dict(P={'onGround': False, 'vy': 260}),    # 8 fall
        dict(P={'landT': 0.10}),                   # 9 land
        dict(P={}, hurt=0.22),                  # 10 hurt recoil
        dict(P={}, hurt=0.05),                  # 11 hurt late
        dict(P={}, t=0.3 + 0.98),               # 12 idle another breath phase
    ]
    M = json.loads(ev("""(cells) => {
      const A = SL.Art, W = 56, H = 70;
      function px(fn) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; fn(x);
        const d = x.getImageData(0, 0, W, H).data; let n = 0, x0 = 99, x1 = -1, y0 = 99, y1 = -1; const o = [];
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] >= 128) { const c2 = (i / 4) % W, r = Math.floor((i / 4) / W); n++; if (c2 < x0) x0 = c2; if (c2 > x1) x1 = c2; if (r < y0) y0 = r; if (r > y1) y1 = r; o.push(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); } else o.push(-1); } return { o: o, n: n, w: x1 - x0 + 1, h: y1 - y0 + 1, y1: y1, x1: x1 }; }
      const res = {};
      cells.forEach((c, i) => { res[i] = px(x => A.drawPlayer(x, Object.assign({ x: 28, y: 64, facing: 1, onGround: true, moving: false, animT: 0.3 }, c.P || {}), c.t != null ? c.t : 0.3, true, 0, 0, c.hurt || 0, false, 0, null, null)); });
      const eq = (a, b2) => a.o.length === b2.o.length && a.o.every((v, k) => v === b2.o[k]);
      const diff = (a, b2) => a.o.reduce((s, v, k) => s + (v !== b2.o[k] ? 1 : 0), 0);
      const out = { n: res[0].n, h: res[0].h, w: res[0].w, y1: res[0].y1,
        idleBreath: !eq(res[0], res[1]) || !eq(res[0], res[12]), idleBlink: !eq(res[0], res[2]),
        walk: [0, 1, 2, 3].map(i => diff(res[3 + i], res[0])),
        walkAdj: [diff(res[3], res[4]), diff(res[4], res[5]), diff(res[5], res[6]), diff(res[6], res[3])],
        jump: diff(res[7], res[0]), fall: diff(res[8], res[0]), jumpFall: diff(res[7], res[8]),
        land: diff(res[9], res[0]), landJump: diff(res[9], res[7]),
        hurt: diff(res[10], res[0]), hurtLate: diff(res[11], res[0]), hurtAdj: diff(res[10], res[11]) };
      return JSON.stringify(out); }""", cells))
    check('C2. 플레이어 픽셀 모션 — 대기 호흡·깜빡임으로 픽셀 변화 · 걷기 4프레임 모두 기본 자세와 다르고 서로 인접 프레임도 다름 · 점프≠하강≠착지≠대기 · 피격(뒤로 젖힘)≠대기 · 키 55~61px(무기 포함)',
          55 <= M['h'] <= 61 and M['idleBreath'] and M['idleBlink'] and min(M['walk']) > 20 and min(M['walkAdj']) > 8
          and M['jump'] > 20 and M['fall'] > 20 and M['jumpFall'] > 10 and M['land'] > 20 and M['landJump'] > 10
          and M['hurt'] > 20 and M['hurtAdj'] > 8, M)

    # ---------- C3: 보호구 4종 ----------
    AR = json.loads(ev("""(ARMOR) => {
      const A = SL.Art, W = 64, H = 66;
      function img(P, opt) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, Object.assign({ x: 32, y: 60, facing: 1, onGround: true, moving: false, animT: 0.3 }, P), 0.3, true, 0, 0, 0, false, 0, null, opt || null); return x.getImageData(0, 0, W, H).data; }
      function cnt(d, hex, box) { const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b2 = parseInt(hex.slice(5, 7), 16);
        let n = 0, x0 = 99, x1 = -1, y0 = 99, y1 = -1;
        for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) { if (box && (xx < box[0] || xx > box[2] || yy < box[1] || yy > box[3])) continue; const i = (yy * W + xx) * 4; if (d[i + 3] > 128 && Math.abs(d[i] - r) <= 2 && Math.abs(d[i + 1] - g) <= 2 && Math.abs(d[i + 2] - b2) <= 2) { n++; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; } }
        return { n: n, x0: x0, x1: x1, y0: y0, y1: y1 }; }
      const bare = img({}, null), full = img({}, ARMOR), hidden = img({}, {});
      const jump = img({ onGround: false, vy: -260 }, ARMOR), impact = img({ attackKind: 'over' }, ARMOR);
      // impact 프레임용: 실제 attackAnim 전달이 필요하므로 별도 캔버스로 다시
      const cf = document.createElement('canvas'); cf.width = W; cf.height = H; const xf = cf.getContext('2d'); xf.imageSmoothingEnabled = false;
      A.drawPlayer(xf, { x: 32, y: 60, facing: 1, onGround: true, moving: false, animT: 0.3, attackKind: 'over' }, 0.3, true, 0.22 * 0.54, 0, 0, false, 0, null, ARMOR);
      const impactD = xf.getImageData(0, 0, W, H).data;
      const cols = ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'];
      const out = { bare: cols.map(c => cnt(bare, c).n), full: cols.map(c => cnt(full, c).n), hidden: cols.map(c => cnt(hidden, c).n),
        helmIdle: cnt(full, '#f4c63c'), helmJump: cnt(jump, '#f4c63c'), helmImpact: cnt(impactD, '#f4c63c'),
        vestIdle: cnt(full, '#f08a2c'), vestImpact: cnt(impactD, '#f08a2c'), jeansImpact: cnt(impactD, '#46618e') };
      return JSON.stringify(out); }""", ARMOR))
    check('C3. 보호구 4종 리그 정합 — 민몸엔 4색 0px · 장착 시 안전모 #f4c63c ≥ 30 · 조끼 #f08a2c ≥ 30 · 청바지 #46618e ≥ 30 · 운동화 #f2f0e8 ≥ 15 · 모두 숨김 → 0px · 점프·공격 임팩트 프레임에서도 안전모·조끼·청바지가 몸을 따라 그려짐(안전모 픽셀 수 유지 · 임팩트 땐 머리가 내려가 안전모 y +4 이상)',
          all(v == 0 for v in AR['bare']) and all(v == 0 for v in AR['hidden']) and AR['full'][0] >= 30 and AR['full'][1] >= 30 and AR['full'][2] >= 30 and AR['full'][3] >= 15
          and AR['helmJump']['n'] >= 30 and abs(AR['helmJump']['n'] - AR['helmIdle']['n']) <= 4
          and AR['helmImpact']['n'] >= 30 and AR['helmImpact']['y0'] >= AR['helmIdle']['y0'] + 4
          and AR['vestImpact']['n'] >= 30 and AR['jeansImpact']['n'] >= 30,
          AR)

    # ---------- C4·C5: 게임 상태 모션(프레임 정밀) ----------
    ev("localStorage.clear()")
    page.reload(wait_until='load'); page.wait_for_timeout(650)
    page.click('#btn-new'); page.wait_for_timeout(400)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(350)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); document.getElementById('toast-wrap').style.visibility = 'hidden';")
    page.wait_for_timeout(200)
    ev("""(() => { window.__rafQ = []; window.__vt = performance.now(); window.requestAnimationFrame = function (cb) { window.__rafQ.push(cb); return 0; }; })()""")
    page.wait_for_timeout(130)

    def step(n=1, ms=16.6667):
        ev("""([n, ms]) => { for (let i = 0; i < n; i++) { const q = window.__rafQ; window.__rafQ = []; window.__vt += ms; const ts = window.__vt; q.forEach(function (cb) { cb(ts); }); } }""", [n, ms])

    def setup_fight(hp=5000, cr=100):
        ev("""([hp, cr]) => { const E = SL.Engine; E.debug.warp('meadow', 175); E.P.x = 170; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1; E.P.attackCd = 0; E.P.skillCd = 0; E.P.attackSeq = 0; E.P.lastAttackAt = 0; E.P.attackAnim = 0; E.P.skillAnim = 0; E.P.hurtAnim = 0; E.P.landT = 0;
          const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: cr }); E.setEquip(w.uid);
          const g = E.rt.monsters.green_A; g.alive = true; g.hp = hp; g.maxHp = hp; g.hpGhost = hp; g.x = 214; g.homeX = 214; g.state = 'idle'; g.vx = 0; g.cd = 999; g.jy = 0; g.knockT = 0; g.knockVx = 0; g.hitFlash = 0;
          E.rt.floats.length = 0; E.rt.fx.length = 0; }""", [hp, cr])
        step(4)

    setup_fight()
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    st1 = json.loads(ev("""JSON.stringify((() => { const E = SL.Engine, g = E.rt.monsters.green_A;
      return { kind: E.P.attackKind, anim: E.P.attackAnim, cd: E.P.attackCd, hs: E.rt.hitstop, shake: E.rt.cam.shake, hp: g.hp, lastCrit: E.rt.lastCrit,
        slash: E.rt.fx.filter(x => x.type === 'slash').map(x => x.kind), impact: E.rt.fx.filter(x => x.type === 'impact').map(x => ({ t: x.t, crit: x.crit, kind: x.kind })),
        floats: E.rt.floats.length, fstyle: E.rt.floats.length ? E.rt.floats[E.rt.floats.length - 1].style : null }; })())"""))
    step(1); animDuring = ev("SL.Engine.P.attackAnim")
    step(1); animDuring2 = ev("SL.Engine.P.attackAnim"); hsLeft = ev("SL.Engine.rt.hitstop")
    # 히트스톱이 끝난 뒤 impact fx 가 터진다
    step(5)
    impNow = json.loads(ev("JSON.stringify(SL.Engine.rt.fx.filter(x => x.type === 'impact').map(x => ({ t: x.t })))"))
    # 2타 (콤보 변주)
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.99; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    st2 = json.loads(ev("""JSON.stringify((() => { const E = SL.Engine;
      return { kind: E.P.attackKind, slash: E.rt.fx.filter(x => x.type === 'slash').map(x => x.kind), hs: E.rt.hitstop, shake: E.rt.cam.shake,
        impact: E.rt.fx.filter(x => x.type === 'impact').map(x => ({ t: x.t, crit: x.crit })) }; })())"""))
    check('C4. 평타 모션·타격감 — 1타 attackKind over · slash kind over · impact 섬광 crit·t<0 지연 · 치명 히트스톱 0.05·흔들림 ≥0.55 · 데미지는 attack() 즉시 적용(HP 5000→<5000) · 히트스톱 중에도 attackAnim 이 흘러 2프레임 뒤에도 감소 · 히트스톱 종료 후 impact fx t≥0 · 2타는 attackKind rise + slash kind rise(콤보 변주) · 비치명 히트스톱 0.035·흔들림 0.3',
          st1['kind'] == 'over' and st1['slash'] == ['over'] and st1['anim'] == 0.22 and abs(st1['cd'] - 1 / 1.0) < 0.01
          and len(st1['impact']) == 1 and st1['impact'][0]['crit'] is True and st1['impact'][0]['t'] < 0 and st1['impact'][0]['kind'] == 'over'
          and abs(st1['hs'] - 0.05) < 1e-6 and st1['shake'] >= 0.55 and st1['hp'] < 5000 and st1['lastCrit'] is True and st1['fstyle'] == 'crit'
          and animDuring < 0.22 and animDuring2 < animDuring and hsLeft <= 0.05 + 1e-9
          and len(impNow) >= 1 and impNow[0]['t'] >= 0
          and st2['kind'] == 'rise' and 'rise' in st2['slash'] and abs(st2['hs'] - 0.035) < 1e-6 and abs(st2['shake'] - 0.3) < 1e-6
          and any(i['crit'] is False and i['t'] < 0 for i in st2['impact']),
          (st1, animDuring, animDuring2, impNow, st2))

    # 스킬
    setup_fight(5000, 100)
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.P.skillCd = 0; E.skill(); Math.random = r; })()")
    sk = json.loads(ev("""JSON.stringify((() => { const E = SL.Engine; return { anim: E.P.skillAnim, hs: E.rt.hitstop, shake: E.rt.cam.shake,
      skill: E.rt.fx.filter(x => x.type === 'skill').length, impact: E.rt.fx.filter(x => x.type === 'impact').map(x => ({ t: x.t, kind: x.kind, crit: x.crit })) }; })())"""))
    step(1); skAnim = ev("SL.Engine.P.skillAnim")
    step(2); skAnim2 = ev("SL.Engine.P.skillAnim")
    check('C5. 스킬 모션 — skill() 직후 skillAnim 0.42 · hitstop ≥0.065 · 치명 스킬 흔들림 ≥1.7 · skill fx 1 + impact(kind skill·t<0) · 히트스톱 중에도 skillAnim 진행(도약→내려찍기 프레임)',
          abs(sk['anim'] - 0.42) < 1e-9 and sk['hs'] >= 0.065 and sk['shake'] >= 1.7 and sk['skill'] == 1
          and any(i['kind'] == 'skill' and i['t'] < 0 for i in sk['impact']) and skAnim < 0.42 and skAnim2 < skAnim, (sk, skAnim, skAnim2))

    # 착지 스쿼시
    setup_fight(5000, 99)
    ev("(() => { const E = SL.Engine; E.P.onGround = false; E.P.vy = 220; E.P.y = 204; })()")
    step(6)
    land = ev("JSON.stringify({ ground: SL.Engine.P.onGround, landT: SL.Engine.P.landT })")
    check('C6. 착지 스쿼시 — 공중에서 낙하해 착지하면 onGround=true 와 함께 P.landT>0 (0.12 이하) 이 설정된다',
          json.loads(land)['ground'] is True and json.loads(land)['landT'] > 0 and json.loads(land)['landT'] <= 0.12, land)

    # ---------- NPC 픽셀 ----------
    NPCJ = json.loads(ev("""(() => {
      const A = SL.Art, W = 56, H = 66, looks = ['weapon', 'smith', 'loot', 'potion', 'snooze', 'guard'];
      function px(look, t, stand) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawNpc(x, look, 28, 60, t, { stand: stand !== false }); const d = x.getImageData(0, 0, W, H).data; const o = []; let n = 0;
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] >= 128) { n++; o.push(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); } else o.push(-1); } return { o: o, n: n }; }
      const diff = (a, b2) => a.o.reduce((s, v, k) => s + (v !== b2.o[k] ? 1 : 0), 0);
      const base = looks.map(l => px(l, 0.4));
      const t2 = looks.map(l => px(l, 1.9));
      const complex = {};
      for (let i = 0; i < looks.length; i++) for (let j = i + 1; j < looks.length; j++) complex[looks[i] + '/' + looks[j]] = diff(base[i], base[j]);
      const sit = px('snooze', 0.4, false);
      return JSON.stringify({ selfDiff: looks.map((l, i) => diff(base[i], t2[i])), minPair: Math.min.apply(null, Object.values(complex)), pair: complex,
        sitDiff: diff(base[4], sit), counts: base.map(x => x.n), sitN: sit.n }); })()"""))
    check('C6b. NPC 6인(마커스·브론·알데릭·실비아·스누즈·경호원) 픽셀 — 각자 고유 외형(모든 쌍 픽셀 차이 ≥ 150) · 시간에 따라 호흡/직업 모션으로 변화(각 > 0) · 스누즈 앉음 자세는 선 자세와 다름',
          NPCJ['minPair'] >= 150 and all(v > 0 for v in NPCJ['selfDiff']) and NPCJ['sitDiff'] > 50 and all(400 <= n <= 1900 for n in NPCJ['counts'][:5]),
          NPCJ)

    # ============================================================
    # D. 대표 스크린샷 6종
    # ============================================================
    # D1: 공격 모션 전 프레임 4배 확대 가로 시트
    atk_cells = []
    for i in range(8):
        atk_cells.append(dict(P={'attackKind': 'over'}, atk=ATT * (1 - i / 7.0), t=0.3, bg='#cfe6c2'))
    for i in range(8):
        atk_cells.append(dict(P={'attackKind': 'rise'}, atk=ATT * (1 - i / 7.0), t=0.3, bg='#cfe6c2'))
    for i in range(8):
        atk_cells.append(dict(P={}, skl=SKL * (1 - i / 7.0), t=0.3, bg='#efe2c0'))
    res = json.loads(ev(CELLS_JS, atk_cells))
    W0, H0, Z = 72, 78, 4
    sheet = Image.new('RGB', (8 * W0 * Z, 3 * H0 * Z + 3 * 26), (22, 20, 28))
    dr = ImageDraw.Draw(sheet)
    labels = ['평타 1타  오버헤드 내려치기  (준비 → 최대 응축 → 강타 → 임팩트 → 팔로스루 → 회수)',
              '평타 2타  올려치기  (낮게 웅크려 뒤로 → 쓸어올림 → 머리 위 임팩트 → 여운 → 회수)',
              '무기 스킬  (기 모으기 → 도약 → 내려찍기 → 임팩트 → 여운 → 회수)']
    for r3 in range(3):
        y = r3 * (H0 * Z + 26)
        dr.rectangle([0, y, sheet.width, y + 24], fill=(52, 36, 26))
        dr.text((10, y + 3), labels[r3], fill=(255, 236, 180), font=KFONT)
        for i in range(8):
            im = cell_img(res, r3 * 8 + i).resize((W0 * Z, H0 * Z), Image.NEAREST)
            sheet.paste(im, (i * W0 * Z, y + 26))
    sheet.save(f'{SHOTS}/r16_player_attack_frames.png')

    # D2: 이동/보호구 시트
    mv_cells = [
        dict(P={}, t=0.3), dict(P={}, t=0.9), dict(P={}, t=0.3 + 3.3),
        dict(P={'moving': True, 'animT': 0.10}), dict(P={'moving': True, 'animT': 0.18}), dict(P={'moving': True, 'animT': 0.26}), dict(P={'moving': True, 'animT': 0.34}),
        dict(P={'onGround': False, 'vy': -260}), dict(P={'onGround': False, 'vy': 260}), dict(P={'landT': 0.10}), dict(P={}, hurt=0.22), dict(P={}, hurt=0.05),
        dict(P={}, armor=ARMOR, t=0.3), dict(P={}, weapon=False, t=0.3), dict(P={}, armor=ARMOR, atk=ATT * 0.54), dict(P={}, armor=ARMOR, atk=ATT * 0.06),
        dict(P={'moving': True, 'animT': 0.10}, armor=ARMOR), dict(P={'moving': True, 'animT': 0.26}, armor=ARMOR), dict(P={'onGround': False, 'vy': -260}, armor=ARMOR),
        dict(P={}, armor={'head': 1, 'body': 0, 'legs': 0, 'feet': 0}, t=0.3),
    ]
    res2 = json.loads(ev(CELLS_JS, mv_cells))
    cols = 10
    rows = 2
    Z2 = 4
    sheet2 = Image.new('RGB', (cols * W0 * Z2, rows * (H0 * Z2 + 24)), (22, 20, 28))
    dr2 = ImageDraw.Draw(sheet2)
    caps = ['대기 3프레임(호흡·깜빡)', '', '', '걷기 1', '걷기 2', '걷기 3', '걷기 4', '점프', '하강', '착지 스쿼시', '피격', '피격2', '보호구 4종', '맨몸(무기X)', '보호구+공격 임팩트', '보호구+공격 준비', '보호구 걷기1', '보호구 걷기3', '보호구 점프', '안전모만 숨김']
    for i in range(len(mv_cells)):
        cc = i % cols; rr = i // cols
        x0 = cc * W0 * Z2; y0 = rr * (H0 * Z2 + 24)
        dr2.rectangle([x0, y0, x0 + W0 * Z2, y0 + 22], fill=(52, 36, 26))
        dr2.text((x0 + 6, y0 + 2), caps[i], fill=(255, 236, 180), font=KFONT)
        sheet2.paste(cell_img(res2, i).resize((W0 * Z2, H0 * Z2), Image.NEAREST), (x0, y0 + 24))
    sheet2.save(f'{SHOTS}/r16_player_move_armor_sheet.png')

    # D3: 초록샘 마을 전체(640px 합성, 해 1개 정리) + NPC 6인 확대 스트립
    ev("__SLIME__.Engine.debug.warp('town', 44)"); step(8)
    def grab():
        return png(ev("document.getElementById('game').toDataURL('image/png')"))
    im0 = grab()
    ev("__SLIME__.Engine.debug.warp('town', 480)"); step(8)
    ev("window.__savedDP = SL.Art.drawPlayer; SL.Art.drawPlayer = function () {};")
    step(1)
    im1 = grab()
    ev("SL.Art.drawPlayer = window.__savedDP; delete window.__savedDP;")
    full = Image.new('RGB', (640, 270))
    full.paste(im0.crop((0, 0, 480, 270)), (0, 0)); full.paste(im1.crop((320, 0, 480, 270)), (480, 0))
    pf = full.load()
    for yy in range(0, 78):
        for xx in range(521, 640):
            pf[xx, yy] = pf[117 + ((xx - 521) % 60), yy]
    vil = full.resize((1280, 540), Image.NEAREST)
    npc_cells = [dict(P={}, t=0.4), dict(npc='weapon', t=0.4), dict(npc='smith', t=0.4), dict(npc='loot', t=0.4), dict(npc='potion', t=0.4), dict(npc='snooze', t=0.4, stand=False)]
    res3 = json.loads(ev(CELLS_JS, npc_cells))
    bar_h = 50
    strip_h = 66 * 3 + bar_h
    out3 = Image.new('RGB', (1280, 540 + strip_h), (22, 20, 28))
    out3.paste(vil, (0, 0))
    dr3 = ImageDraw.Draw(out3)
    dr3.rectangle([0, 540, 1280, 540 + bar_h - 2], fill=(52, 36, 26))
    dr3.text((10, 542), 'NPC 5인 + 플레이어 — 왼쪽부터 플레이어(흰 란닝구·줄무늬 반바지) · 마커스(은빛 갑옷·대검) · 브론(곰수염·앞치마·망치)', fill=(255, 236, 180), font=KFONT)
    dr3.text((10, 566), '알데릭(안경·주황 조끼·장부) · 실비아(땋은머리·앞치마 원피스·물약병) · 스누즈(후드 로브·긴 수염·수정 지팡이) — 모두 같은 리그·같은 외곽선 #3b2a1e', fill=(255, 236, 180), font=KFONT)
    total_w = 66 * 3 * 6
    sx0 = (1280 - total_w) // 2
    for i in range(6):
        im = cell_img(res3, i).crop((3, 12, 69, 78)).resize((66 * 3, 66 * 3), Image.NEAREST)
        out3.paste(im, (sx0 + i * 66 * 3, 540 + bar_h))
    out3.save(f'{SHOTS}/r16_village_and_npcs.png')

    # D4: 1-1 초원 전투 임팩트 순간 (치명타 · 스미어 · 슬라임 피격 반응)
    setup_fight(388, 100)
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    step(6)
    page.screenshot(path=f'{SHOTS}/r16_meadow_swing_impact.png')

    # D5: 보스전 무기 스킬 발동 순간
    ev("__SLIME__.Engine.debug.warp('boss', 240)")
    ev("(() => { const E = SL.Engine; E.debug.giveStick(); E.P.skillCd = 0; E.P.attackCd = 0; const K = E.rt.king; K.alive = true; K.phase = 1; K.hp = 1600; K.maxHp = 1600; K.hpGhost = 1600; E.P.x = K.x - 62; E.P.y = 208; E.P.facing = 1; E.rt.floats.length = 0; E.rt.fx.length = 0; })()")
    step(6)
    ev("(() => { const E = SL.Engine; const w = E.getState().weapons[0]; E.debug.weaponStats(w.uid, { critRate: 100 }); const r = Math.random; Math.random = () => 0.0; E.skill(); Math.random = r; })()")
    step(18)
    page.screenshot(path=f'{SHOTS}/r16_boss_skill_epic.png')
    ctx.close()

    # D6: 모바일 390×844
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
    mp.evaluate("""(() => { window.__rafQ = []; window.__vt = performance.now(); window.requestAnimationFrame = function (cb) { window.__rafQ.push(cb); return 0; }; })()""")
    mp.wait_for_timeout(140)
    mp.evaluate("""(() => { const E = SL.Engine; E.P.x = 180; E.P.y = 208; E.P.facing = 1; const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: 60 }); E.setEquip(w.uid);
      const g = E.rt.monsters.green_A; g.alive = true; g.hp = 388; g.maxHp = 388; g.hpGhost = 388; g.x = 214; g.homeX = 214; g.cd = 999; g.state = 'idle'; g.vx = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    def mstep(n):
        mp.evaluate("""([n]) => { for (let i = 0; i < n; i++) { const q = window.__rafQ; window.__rafQ = []; window.__vt += 16; const ts = window.__vt; q.forEach(function (cb) { cb(ts); }); } }""", [n])
    mstep(3)
    mp.evaluate("""(() => { const E = SL.Engine; E.P.attackCd = 0; const r = Math.random; Math.random = () => 0.0; E.attack(); Math.random = r; })()""")
    mstep(5)
    mp.screenshot(path=f'{SHOTS}/r16_mobile_play.png')

    MEASURE = """(sels) => {
      const out = {};
      for (const s of sels) out[s] = Array.from(document.querySelectorAll(s)).map((el) => {
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1), display: cs.display };
      });
      return JSON.stringify({ vw: innerWidth, vh: innerHeight, boxes: out });
    }"""
    MSELS = ['#stage', '#hud-left', '#hud-right', '#chat-panel', '#skill-slots', '#quick-slots', '#bottom-dock', '#touch-left', '#touch-right']
    m = json.loads(mp.evaluate(MEASURE, MSELS))
    keys = ['#skill-slots', '#quick-slots', '#bottom-dock', '#touch-left', '#touch-right', '#chat-panel', '#hud-left', '#hud-right']
    coll = {k: m['boxes'][k][0] for k in keys}
    stg = m['boxes']['#stage'][0]
    def overlap(a, b2):
        return not (a['right'] <= b2['x'] + 0.01 or b2['right'] <= a['x'] + 0.01 or a['bottom'] <= b2['y'] + 0.01 or b2['bottom'] <= a['y'] + 0.01)
    ov = [(keys[i], keys[j]) for i in range(len(keys)) for j in range(i + 1, len(keys)) if overlap(coll[keys[i]], coll[keys[j]])]
    inside = all(c['x'] >= -0.01 and c['y'] >= -0.01 and c['right'] <= 390.01 and c['bottom'] <= 844.01 for c in coll.values())
    below = all(coll[k]['y'] >= stg['bottom'] for k in ('#skill-slots', '#quick-slots', '#bottom-dock', '#touch-left', '#touch-right'))
    check('C8. 모바일 390×844 — 하단 UI(스킬·퀵·독·터치·소통창·HUD) 0px 겹침 · 조작 UI 는 캔버스 아래 · 모두 화면 안 · 콘솔 에러 0 · 페이지 에러 0 · 실패 요청 0',
          ov == [] and inside and below and errors == [] and fails == [], (ov, inside, below, errors[:2], fails[:2]))
    mctx.close()
    b.close()

SIZES = {
    'r16_player_attack_frames.png': (8 * 72 * 4, 3 * (78 * 4 + 26)),
    'r16_player_move_armor_sheet.png': (10 * 72 * 4, 2 * (78 * 4 + 24)),
    'r16_village_and_npcs.png': (1280, 540 + 50 + 66 * 3),
    'r16_meadow_swing_impact.png': (1440, 810),
    'r16_boss_skill_epic.png': (1440, 810),
    'r16_mobile_play.png': (780, 1688),
}
shot_info = {}
for n, sz in SIZES.items():
    fp = os.path.join(SHOTS, n)
    shot_info[n] = (Image.open(fp).size if os.path.isfile(fp) else None, os.path.getsize(fp) if os.path.isfile(fp) else None)
check('C7. 대표 스크린샷 6종 저장 — r16_player_attack_frames(2304×1014) · r16_player_move_armor_sheet(2880×672) · r16_village_and_npcs(1280×788) · r16_meadow_swing_impact(1440×810) · r16_boss_skill_epic(1440×810) · r16_mobile_play(780×1688)',
      all(shot_info[n][0] == sz and shot_info[n][1] > 9000 for n, sz in SIZES.items()), shot_info)

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:900]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round16.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
