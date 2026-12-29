#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 14o (?v=20261229o) 검증

 1. 0.3v 정본 참고 8비트 코드 픽셀 NPC 5인 (32×32 SPR 맵 · 다크브라운 외곽선 #3b2a1e · 1×2 점 눈 · 흰자 없음)
    · 브론(대장장이·망치 어깨·앞치마·올리브 티·턱수염) · 마커스(기사 대장·은회색 흉갑·견갑·금 손잡이 검)
    · 실비아(보라 마녀 모자 폐기·땋은 머리·나뭇잎 핀·크림 퍼프소매·올리브 앞치마·작은 파란 물약병 1개)
    · 알데릭(초록 두건 폐기·가르마 머리·동그란 안경·크림 셔츠·갈색 조끼·돈주머니·펼친 장부)
    · 스누즈(파란 후드 망토·금 앞 단추·졸린 점 눈·회색 수염·굽은 나무 지팡이) + 앉기(snooze_sit)
 2. 측면 플레이어 20×32 (facing 자동 반전 · 1×2 점 눈 (10,6)(10,7) · 흰자 없음 · 뾰족 코 없음 · 흰 란닝구 · 파란 줄무늬 반바지 · 부츠)
    + 걷기 2프레임 · 점프 · 원격 플레이어 동일
 3. 보호구 4종 외형 (#34219): 안전모·안전제일 조끼·작업복 바지·운동화 — 장착 시 민몸과 픽셀 차이, 슬롯별 해당 부위만,
    눈 토글 숨김 시 비표시(민몸과 픽셀 동일) · 스탯 불변 · 필수 스크린샷 r14o_player_armor_zoom.png
 4. 640px 초록샘 마을 (44·118·218·336·432·562·포탈 621~637) · 집/텐트 없음 · 이름표 GY-44 · 보호막 cy -16 r 19~20
 5. 10분 자동 로그아웃 (#34206): 9분 59초 유지 · 10분 01초 저장 후 타이틀 복귀 + 안내 · 타이틀 중복 방어 · 3초 보호막 유지
 6. 전리품 정렬 (#34239): 일반 전리품 전체 먼저 → 빛나는 전리품 전체 (인벤토리 전리품 탭 · 알데릭 판매 창 DOM 순서)
 7. 필수 스크린샷 4장: r14o_npc_5_v03style_zoom.png · r14o_player_side_v03style_zoom.png · r14o_village_v03style.png · r14o_player_armor_zoom.png
"""
import functools, http.server, os, socketserver, threading, json, re, sys, base64, io
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20261229o'
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# 0. 정적 파일 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
art = js_src['art.js']; ui = js_src['ui.js']; world = js_src['world.js']; eng = js_src['engine.js']; cfg = js_src['config.js']; rnd = js_src['render.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20261229o 10곳 · 이전 n 0곳 · 0.2v · 초상화 캔버스 64×80',
      index_html.count(VER) == 10 and '?v=20261229n' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html
      and '<canvas id="dialogue-portrait" width="64" height="80"></canvas>' in index_html, index_html.count(VER))
check('A2. art.js — 0.3v 다크브라운 외곽선 #3b2a1e · SPR 맵(구성 20개) · 32×32 NPC / 20×32 플레이어 격자 상수',
      "const OUT = '#3b2a1e';" in art and 'const NPW = 32, NPH = 32;' in art and 'const PW = 20, PH = 32;' in art
      and all(("    %s: { pal:" % k) in art for k in ['bron', 'marcus', 'sylvia', 'alderic', 'snooze', 'snooze_sit', 'p_helmet', 'p_vest', 'p_hero_0', 'p_hero_1', 'p_hero_2', 'p_hero_air', 'p_pants_0', 'p_pants_1', 'p_pants_2', 'p_pants_air', 'p_shoes_0', 'p_shoes_1', 'p_shoes_2', 'p_shoes_air'])
      and 'function blitSpr(' in art and 'function sprCanvas(' in art and 'SPR, NPW, NPH, PW, PH,' in art)
check('A3. drawUnderwearHero — 맵 기반(20×32) + 보호구 오버레이(p_pants→p_shoes→p_vest→p_helmet) · drawPlayer 11번째 인자 armor',
      "function drawUnderwearHero(ctx, cx, footY, f, c, o)" in art and "blitSpr(ctx, 'p_hero_' + frame" in art
      and "if (ar.legs) blitSpr(ctx, 'p_pants_' + frame" in art and "if (ar.feet) blitSpr(ctx, 'p_shoes_' + frame" in art
      and "if (ar.body) blitSpr(ctx, 'p_vest'" in art and "if (ar.head) blitSpr(ctx, 'p_helmet'" in art
      and "function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal, armor)" in art
      and "drawChibi(ctx, sx, footY, f, c, { t: t, step: step, air: !P.onGround, moving: moving, bob: bob, armor: armor || null });" in art)
check('A4. render.js — armorVisuals 를 drawPlayer 세 곳(사망·부활·일반)에 전달 · 이름표 GY-44 · 보호막 cyOff -16/rBase 19 · 클릭 히트박스 GY-34',
      "const armorVis = E.armorVisuals ? E.armorVisuals() : null;" in rnd and rnd.count(', null, armorVis);') == 3
      and rnd.count('Math.round(GY - 44)') == 1 and "textOut(nm, x, GY - 39.5" in rnd
      and 'SHIELD_BUBBLE = { cyOff: -16, rBase: 19 }' in rnd
      and 'wy >= GY - 34' in eng)
check('A5. ui.js — 초상화 32×40 (drawNpc 16, 38) · 10분 자동 로그아웃 상수/핸들러/노출 · main.js 가드',
      'c.width = 32; c.height = 40;' in ui and 'global.SL.Art.drawNpc(x, look, 16, 38, 0);' in ui and 'global.SL.Art.drawNpc(ox, look, 16, 38, 0);' in ui
      and 'const AWAY_LOGOUT_MS = 10 * 60 * 1000;' in ui and "document.addEventListener('visibilitychange'" in ui
      and "window.addEventListener('blur'" in ui and "window.addEventListener('focus'" in ui
      and "try { Engine.save(); } catch (e) {}" in ui[ui.index('function autoLogoutToTitle'):ui.index('function awayCheck')]
      and "Audio.stopBgm()" in ui[ui.index('function autoLogoutToTitle'):ui.index('function awayCheck')]
      and "Net.signOut()" in ui[ui.index('function autoLogoutToTitle'):ui.index('function awayCheck')]
      and "if (screen !== 'game') return false;" in ui[ui.index('function autoLogoutToTitle'):ui.index('function awayCheck')]
      and 'awayGuard: { AWAY_LOGOUT_MS: AWAY_LOGOUT_MS' in ui
      and "else if (UI.screen() === 'game') Engine.onVisibilityVisible();" in js_src['main.js'])
check('A6. config.js — 전리품 정렬: 일반 전리품 전체가 먼저, 빛나는 전리품 전체가 뒤 (LOOT_NORMAL_ORDER → LOOT_SHINY_ORDER)',
      "const LOOT_NORMAL_ORDER = ['slime_green', 'slime_yellow', 'slime_red', 'slime_black'];" in cfg
      and "const LOOT_SHINY_ORDER = ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'];" in cfg
      and "const LOOT_ORDER = LOOT_NORMAL_ORDER.concat(LOOT_SHINY_ORDER);" in cfg
      and "LOOT_NORMAL_ORDER, LOOT_SHINY_ORDER" in cfg)
check('A7. drawNpcPose — 4인 SPR 맵(marcus·bron·alderic·sylvia) + 반짝임 · 스누즈 drawSnooze 맵(snooze/snooze_sit + Zzz) · drawNpcProps 소품 오른쪽 이동(겹침 없음)',
      "const name = look === 'weapon' ? 'marcus' : look === 'smith' ? 'bron' : look === 'loot' ? 'alderic' : 'sylvia';" in art
      and "blitSpr(ctx, name, x, footY, 1, 0);" in art
      and "blitSpr(ctx, stand ? 'snooze' : 'snooze_sit', x, footY, 1, 0);" in art
      and 'R(ctx, x + 18, footY - 22' in art and 'R(ctx, x + 18, footY - 8' in art and 'R(ctx, x + 17, footY - 12' in art and 'R(ctx, x + 18, footY - 16' in art)
wx = {k: int(re.search(r"id: '%s', name: '[^']+', role: '[^']+', x: (\d+)" % k, world).group(1)) for k in ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'snooze']}
xs = [wx['weapon_merchant'], wx['blacksmith'], wx['loot_merchant'], wx['potion_merchant'], wx['snooze']]
gaps = [xs[i + 1] - xs[i] for i in range(4)]
check('A8. world.js — 마커스 118 · 브론 218 · 알데릭 336 · 실비아 432 · 스누즈 562 (비균일 간격 100·118·96·130 · 간격 ≥ 16+33 소품 여유)',
      xs == [118, 218, 336, 432, 562] and gaps == [100, 118, 96, 130] and all(g >= 96 for g in gaps)
      and "role: 'snooze', x: 562, look: 'snooze', map: 'town'" in world,
      (xs, gaps))
check('A9. README 라운드 14o 기록 · ?v=20261229o · 보호구·자동 로그아웃·전리품 정렬 설명',
      '라운드 14o' in readme and '?v=20261229o' in readme and '보호구 4종 외형 복원' in readme and '10분 이상 자리 비움' in readme and '전리품 정렬' in readme)
check('A10. 이전 기능 보존 — HERO underwear:true · 실비아 원래 기본 문구 · HP=0 사망 방어 · 우하단 대화 버튼 없음 · 강화창 등급순 · 장비 눈 토글 · BGM 2곡',
      'underwear: true,' in art
      and "greet: ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?']" in world and "bye: '방문해 주셔서 감사합니다! 또 오세요~'" in world
      and 'if (rt.death || i >= rt.projectiles.length) return;' in eng and 'if (!rt.death && state.player.hp <= 0) onPlayerDeath();' in eng
      and '} catch (e) {' in js_src['main.js'] and 'if (!(state.player.hp > 0)) state.player.hp' in eng
      and 'btn-talk' not in index_html and 'btn-talk' not in ui and 'btnTalk' not in ui
      and "if (m === 4 && !st.quests.mainDone[4] && !st.flags.sylviaM5Intro)" in ui
      and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3'])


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

    def advance_all():
        for _ in range(40):
            if not ev("!!__SLIME__.UI.getDialogue()"): break
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(30)

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1100)
    check('B1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔 에러 0',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [], (resp.status, page.title(), errors[:2]))

    # ============================================================
    # C. SPR 맵 정적 픽셀 (SL.Art.SPR) — 0.3v 참고 NPC 5인
    # ============================================================
    SPR = json.loads(ev("JSON.stringify(SL.Art.SPR)"))

    def px(name, r, c):
        row = SPR[name]['rows'][r]
        ch = row[c] if c < len(row) else '.'
        return SPR[name]['pal'].get(ch, '.') if ch != '.' else '.'

    def hexcounts(name, keys=None):
        pal = SPR[name]['pal']; cnt = {}
        for row in SPR[name]['rows']:
            for ch in row:
                if ch == '.': continue
                h = pal[ch]; cnt[h] = cnt.get(h, 0) + 1
        if keys is None: return cnt
        return {k: cnt.get(k, 0) for k in keys}

    def bbox(name):
        from collections import defaultdict
        rows = SPR[name]['rows']; w = len(rows[0])
        pts = [(r, c) for r in range(len(rows)) for c in range(w) if rows[r][c] != '.']
        return (min(r for r, c in pts), max(r for r, c in pts), min(c for r, c in pts), max(c for r, c in pts))

    dims = {k: (len(SPR[k]['rows']), len(SPR[k]['rows'][0])) for k in SPR}
    bbs = {k: bbox(k) for k in ['bron', 'marcus', 'sylvia', 'alderic', 'snooze']}
    check('C1. SPR 맵 20개 — NPC 5인·앉은 스누즈 32×32 · 플레이어/보호구 20×32(전 캐릭터 높이 32행 동일 · 1px 격자) · NPC 5인 모두 꼭대기 0행·바닥 31행을 채움',
          len(SPR) == 20 and all(dims[k] == (32, 32) for k in ['bron', 'marcus', 'sylvia', 'alderic', 'snooze', 'snooze_sit'])
          and all(dims[k] == (32, 20) for k in ['p_hero_0', 'p_hero_1', 'p_hero_2', 'p_hero_air', 'p_pants_0', 'p_pants_1', 'p_pants_2', 'p_pants_air', 'p_shoes_0', 'p_shoes_1', 'p_shoes_2', 'p_shoes_air', 'p_helmet', 'p_vest'])
          and all(bb[0] == 0 and bb[1] == 31 for bb in bbs.values()),
          {k: (dims[k], bbs.get(k)) for k in ['bron', 'marcus', 'sylvia', 'alderic', 'snooze']})
    # 점 눈: 1×2 다크브라운 (흰자 없음) — 4인 정면은 (12,8)(12,9)(19,8)(19,9), 스누즈는 졸린 가로선 (12..13,8)(18..19,8)
    EYE = '#2e1e15'
    eyes_front = all(px(k, 8, 12) == EYE and px(k, 9, 12) == EYE and px(k, 8, 19) == EYE and px(k, 9, 19) == EYE for k in ['bron', 'marcus', 'sylvia', 'alderic'])
    no_white = all('#ffffff' not in hexcounts(k) for k in ['bron', 'marcus', 'sylvia', 'alderic', 'snooze'])
    out_all = all('#3b2a1e' in hexcounts(k) for k in SPR)
    check('C2. 0.3v 점 눈 통일 — 브론·마커스·실비아·알데릭 1×2 점 눈(12·19열 8~9행) · 스누즈 반쯤 감은 1px 가로 눈(12~13·18~19열 8행) · 전 NPC 흰자(#ffffff) 0px · 모든 맵 외곽선 #3b2a1e',
          eyes_front and '#ffffff' not in hexcounts('snooze') and px('snooze', 8, 12) == EYE and px('snooze', 8, 13) == EYE and px('snooze', 8, 18) == EYE and px('snooze', 8, 19) == EYE
          and no_white and out_all)
    mb = hexcounts('bron'); mm = hexcounts('marcus'); ms = hexcounts('sylvia'); ma = hexcounts('alderic'); mz = hexcounts('snooze')
    check('C3. 브론(대장장이) — 진갈색 머리(#5b3c2a/#7c563e) · 풍성한 수염(#4d3124/#664533) · 올리브 티(#77894e/#8fa062) · 가죽 앞치마(#966640/#ac7a4f) · 망치 철 머리(#b8c0ca/#868c96·6px+)와 나무 자루(#a9754a) · 갈색 부츠(#5a3a26)',
          mb['#5b3c2a'] >= 12 and mb['#7c563e'] >= 6 and mb['#4d3124'] >= 40 and mb['#664533'] >= 10
          and mb['#77894e'] >= 15 and mb['#8fa062'] >= 4 and mb['#966640'] >= 40 and mb['#ac7a4f'] >= 8
          and mb['#b8c0ca'] >= 5 and mb['#868c96'] >= 4 and mb['#a9754a'] >= 2 and mb['#5a3a26'] >= 6,
          {k: mb.get(k, 0) for k in ['#5b3c2a', '#4d3124', '#77894e', '#966640', '#b8c0ca', '#a9754a']})
    check('C4. 마커스(기사 대장) — 부스스한 갈색 머리(#6f513c/#96755c) · 짧은 수염(#684934) · 은회색 흉갑·견갑(#aab4bc/#7c868e/#525b64) · 갈색 허리띠(#8a5a34/#a9754a) · 금 손잡이(#e2b84a/#ffe89a) · 은빛 칼날(#e8eef4) · 옛 붉은 튜닉(#c94f3d)·흰 두건(#ffffff) 0',
          mm['#6f513c'] >= 15 and mm['#96755c'] >= 6 and mm['#684934'] >= 30
          and mm['#aab4bc'] >= 12 and mm['#7c868e'] >= 25 and mm['#525b64'] >= 25
          and mm['#8a5a34'] >= 8 and mm['#a9754a'] >= 6 and mm['#e2b84a'] >= 3 and mm['#ffe89a'] >= 3 and mm['#e8eef4'] >= 5
          and '#c94f3d' not in mm and '#ffffff' not in mm,
          {k: mm.get(k, 0) for k in ['#aab4bc', '#7c868e', '#e2b84a', '#e8eef4']})
    check('C5. 실비아(물약 상인) — 보라 마녀 모자·긴 보라 머리 완전 폐기(#8a5ad0/#b98ae8/#623a9c/#9a6ad0 0px) · 갈색 땋은 머리(#8a5a3a/#a56e48/#6a4229) + 초록 나뭇잎 핀(#6a9a48/#8cba62) · 크림 퍼프소매(#efe0c2/#fff2da) · 올리브 그린 앞치마(#74894f/#8aa162) · 작은 파란 물약병(#5a9ce4/#a8d8ff/#2f6cb8) · 코르크(#c9b890) · 옛 분홍 약병(#ff6fb0) 0',
          ms['#8a5a3a'] >= 25 and ms['#a56e48'] >= 8 and ms['#6a9a48'] >= 3 and ms['#8cba62'] >= 2
          and ms['#efe0c2'] >= 15 and ms['#fff2da'] >= 3 and ms['#74894f'] >= 40 and ms['#8aa162'] >= 3
          and ms['#5a9ce4'] >= 8 and ms['#a8d8ff'] >= 3 and ms['#2f6cb8'] >= 3 and ms['#c9b890'] >= 1
          and not any(ms.get(c, 0) for c in ['#8a5ad0', '#b98ae8', '#623a9c', '#9a6ad0', '#6a469c', '#ff6fb0', '#ffb0d8', '#c9437e', '#ffffff']),
          {k: ms.get(k, 0) for k in ['#8a5a3a', '#74894f', '#5a9ce4', '#8a5ad0']})
    check('C6. 알데릭(전리품 상인) — 초록 두건 완전 폐기(#356e3d/#4f9a5a/#254d2a 0px) · 가르마 갈색 머리(#6a472f/#8a5e40) · 동그란 안경 렌즈(#d8c8a4)+눈 · 크림 셔츠(#ece0c2/#fff4dc) · 갈색 조끼(#a86c3c/#c08450/#96643c) · 돈주머니(#8a5a34) · 펼친 장부(#f2e6c8 종이·#7a4e2c 표지)',
          ma['#6a472f'] >= 15 and ma['#8a5e40'] >= 5 and ma['#d8c8a4'] >= 4 and ma['#ece0c2'] >= 15 and ma['#fff4dc'] >= 4
          and ma['#a86c3c'] >= 40 and ma['#c08450'] >= 4 and ma['#96643c'] >= 3
          and ma['#8a5a34'] >= 15 and ma['#f2e6c8'] >= 4 and ma['#7a4e2c'] >= 4
          and not any(ma.get(c, 0) for c in ['#356e3d', '#4f9a5a', '#254d2a', '#ffffff']),
          {k: ma.get(k, 0) for k in ['#a86c3c', '#ece0c2', '#d8c8a4', '#356e3d']})
    check('C7. 스누즈(포탈지기) — 파란 후드 망토(#5a7e9c/#7397b6/#44597a/#2e415f) · 금색 앞 단추(#e8c050/#fff0a0) · 둥근 회색 수염(#c2c9d2/#e4e8ee) · 굽은 나무 지팡이(#a9754a/#8a5a34) · 앉은 맵(snooze_sit)은 0~3행 비고 걸상·부츠·지팡이 줄기 유지',
          mz['#5a7e9c'] >= 80 and mz['#7397b6'] >= 15 and mz['#44597a'] >= 30 and mz['#2e415f'] >= 10
          and mz['#e8c050'] >= 1 and mz['#fff0a0'] >= 1 and mz['#c2c9d2'] >= 60 and mz['#e4e8ee'] >= 10
          and mz['#a9754a'] >= 12 and mz['#8a5a34'] >= 10
          and bbox('snooze_sit')[0] >= 4 and '#8a5a34' in hexcounts('snooze_sit') and '#6a4526' in hexcounts('snooze_sit')
          and px('snooze_sit', 30, 8) == '#5f3b22' and px('snooze_sit', 30, 25) == '#5f3b22',
          {k: mz.get(k, 0) for k in ['#5a7e9c', '#c2c9d2', '#e8c050', '#a9754a']})
    looks = ['bron', 'marcus', 'sylvia', 'alderic', 'snooze']
    pair_diff = {}
    for i in range(5):
        for j in range(i + 1, 5):
            a2 = SPR[looks[i]]['rows']; b2 = SPR[looks[j]]['rows']
            pair_diff[looks[i] + '-' + looks[j]] = sum(1 for r in range(32) for c in range(32) if a2[r][c] != b2[r][c] or (a2[r][c] != '.' and px(looks[i], r, c) != px(looks[j], r, c)))
    check('C8. NPC 5인 100% 구별 — 모든 쌍이 32×32 격자에서 300칸 이상 다름 · 각자 고유 소품(철 망치·금 손잡이 검·파란 물약병·돈주머니와 장부·나무 지팡이) 보유',
          all(v >= 300 for v in pair_diff.values()), pair_diff)

    # ============================================================
    # D. 측면 플레이어 SPR 정적 픽셀
    # ============================================================
    ph = hexcounts('p_hero_0')
    check('D1. 측면 플레이어 팔레트 — 흰 란닝구(#f7f6f2/#ffffff/#d8d5cc) · 파란 줄무늬 반바지(#5b9be8/#f0f6ff/#3f78c8/#c4d8f0) · 갈색 부츠(#6a4526/#8f5f36/#33241a) · 갈색 머리(#6d462c/#8a5c3c/#4e3120) · 피부(#fbd0aa) · 볼 홍조(#f1a48c)',
          ph['#f7f6f2'] >= 20 and ph['#ffffff'] >= 2 and ph['#d8d5cc'] >= 6
          and ph['#5b9be8'] >= 8 and ph['#f0f6ff'] >= 4 and ph['#3f78c8'] >= 4 and ph['#c4d8f0'] >= 2
          and ph['#6a4526'] >= 6 and ph['#8f5f36'] >= 2 and ph['#33241a'] >= 4
          and ph['#6d462c'] >= 12 and ph['#8a5c3c'] >= 3 and ph['#4e3120'] >= 4 and ph['#fbd0aa'] >= 30 and ph['#f1a48c'] >= 2,
          {k: ph.get(k, 0) for k in ['#f7f6f2', '#5b9be8', '#6d462c', '#fbd0aa', '#f1a48c']})
    eye_ok = px('p_hero_0', 6, 10) == EYE and px('p_hero_0', 7, 10) == EYE
    eye_other = sum(1 for r in range(32) for c in range(20) if px('p_hero_0', r, c) == EYE and (c, r) not in [(10, 6), (10, 7)])
    head_white = sum(1 for r in range(0, 12) for c in range(20) if px('p_hero_0', r, c) == '#ffffff')
    head_cols = [c for r in range(0, 12) for c in range(20) if px('p_hero_0', r, c) != '.']
    check('D2. 점 눈 1×2 (10열 6~7행) 다크브라운 · 흰자 없음(머리 0~11행 #ffffff 0px) · 눈은 딱 그 2픽셀 · 뾰족 코 없음(머리 최대 열 15, 16~19열 머리 픽셀 0) · 둥근 두상(3~15열)',
          eye_ok and eye_other == 0 and head_white == 0 and max(head_cols) == 15 and min(head_cols) == 3,
          (eye_ok, eye_other, head_white, max(head_cols), min(head_cols)))
    low = lambda k: ''.join(SPR[k]['rows'][r] for r in (23, 24, 25, 26, 27, 28, 29, 30, 31))
    check('D3. 걷기 2프레임 — 하단(23~31행) 실루엣 서기/걷기1/걷기2 모두 다름 · 걷기1 뒷발 뒤(2~5열)·앞발 앞(9~14열) / 걷기2 앞발 앞(9~12열)·뒷발 뒤(1~7열) · 점프 프레임 다름',
          low('p_hero_0') != low('p_hero_1') and low('p_hero_1') != low('p_hero_2') and low('p_hero_0') != low('p_hero_2') and low('p_hero_0') != low('p_hero_air')
          and px('p_hero_1', 29, 11) == '#8f5f36' and px('p_hero_1', 29, 3) == '#6a4526'
          and px('p_hero_2', 29, 4) == '#8f5f36' and px('p_hero_2', 29, 10) == '#6a4526'
          and any(SPR['p_hero_air']['rows'][r] != SPR['p_hero_0']['rows'][r] for r in (27, 28, 29, 30, 31)),
          (px('p_hero_1', 29, 11), px('p_hero_2', 29, 4)))
    # 보호구 맵
    mhel = hexcounts('p_helmet'); mves = hexcounts('p_vest')
    pants_ok = all('#46618e' in hexcounts('p_pants_' + f) and '#5c7fb0' in hexcounts('p_pants_' + f) and '#5b9be8' not in hexcounts('p_pants_' + f) for f in ['0', '1', '2', 'air'])
    shoes_ok = all('#f2f0e8' in hexcounts('p_shoes_' + f) and '#d9534a' in hexcounts('p_shoes_' + f) and '#8a8880' in hexcounts('p_shoes_' + f) for f in ['0', '1', '2', 'air'])
    align_ok = True
    for f in ['0', '1', '2', 'air']:
        for r in range(21, 28):
            for c in range(20):
                if SPR['p_pants_' + f]['rows'][r][c] != '.' and SPR['p_hero_' + f]['rows'][r][c] == '.': align_ok = False
        for r in range(28, 32):
            for c in range(20):
                if SPR['p_shoes_' + f]['rows'][r][c] != '.' and SPR['p_hero_' + f]['rows'][r][c] == '.': align_ok = False
    check('D4. 보호구 맵 — 안전모(#f4c63c/#ffe27a·0~5행) · 안전제일 조끼(#f08a2c/#ffb45a/#ffe066/#fff6cc) · 작업복 바지 4프레임(#46618e/#5c7fb0, 옛 줄무늬 #5b9be8 없음) · 운동화 4프레임(#f2f0e8/#d9534a/#8a8880) · 다리·발 맵이 몸체 실루엣과 정확히 일치',
          mhel['#f4c63c'] >= 20 and mhel['#ffe27a'] >= 4 and bbox('p_helmet')[1] == 5
          and mves['#f08a2c'] >= 30 and mves['#ffb45a'] >= 6 and mves['#ffe066'] >= 3 and mves['#fff6cc'] >= 2
          and bbox('p_vest')[0] == 13 and bbox('p_vest')[1] == 20
          and pants_ok and shoes_ok and align_ok,
          (mhel.get('#f4c63c', 0), mves.get('#f08a2c', 0), pants_ok, shoes_ok, align_ok))

    # ============================================================
    # E. 새 모험 시작 → 마을 + 런타임 스프라이트 렌더
    # ============================================================
    page.click('#btn-new'); page.wait_for_timeout(800)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(400)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(500)
    s0 = st()
    world_rt = json.loads(ev("JSON.stringify({ w: SL.CFG.MAPS.town.w, cam: Math.round(SL.Engine.rt.cam.x), xs: SL.World.MAP_DATA.town.npcs.map(id => SL.World.NPCS[id].x), portal: SL.World.MAP_DATA.town.portals })"))
    check('E1. 새 모험 시작 → 초록샘 마을 x=44 · 마을 폭 640 · 카메라 0 · NPC xs [118,218,336,432,562] · 1-1 초원 포탈 유지',
          s0['map'] == 'town' and abs(s0['x'] - 44) < 0.5 and world_rt['w'] == 640 and world_rt['cam'] == 0
          and world_rt['xs'] == [118, 218, 336, 432, 562] and world_rt['portal'] == [{'side': 'right', 'to': 'meadow', 'label': '1-1 초원 →'}],
          (s0['map'], s0['x'], world_rt))

    # 런타임 스프라이트 덤프 (drawNpc / drawPlayer 실제 렌더)
    dump_js = """(() => {
      function npcCanvas(look, t, stand) {
        const c = document.createElement('canvas'); c.width = 32; c.height = 32;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawNpc(x, look, 16, 32, t != null ? t : 0.4, { stand: stand !== false });
        const d = x.getImageData(0, 0, 32, 32).data; const cells = [];
        for (let i = 0; i < d.length; i += 4) { cells.push(d[i + 3] < 128 ? '.' : ('#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''))); }
        return { png: c.toDataURL('image/png'), cells: cells };
      }
      function plCanvas(P, armor, w, h) {
        w = w || 20; h = h || 32;
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawPlayer(x, Object.assign({ x: w / 2, y: h, facing: 1, onGround: true, moving: false, animT: 0.3 }, P), 0.3, false, 0, 0, 0, false, 0, null, armor || null);
        const d = x.getImageData(0, 0, w, h).data; const cells = [];
        for (let i = 0; i < d.length; i += 4) { cells.push(d[i + 3] < 128 ? '.' : ('#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''))); }
        return { png: c.toDataURL('image/png'), cells: cells };
      }
      const A = { head: { defId: 'helmet' }, body: { defId: 'vest' }, legs: { defId: 'pants' }, feet: { defId: 'sneakers' } };
      const out = {};
      ['smith', 'weapon', 'potion', 'loot', 'snooze'].forEach(l => { out['npc_' + l] = npcCanvas(l); });
      out.npc_snooze_sit = npcCanvas('snooze', 0.4, false);
      out.npc_potion_t2 = npcCanvas('potion', 0.9);
      out.npc_potion_t1 = npcCanvas('potion', 0.4);
      out.p_idle = plCanvas({}); out.p_walk1 = plCanvas({ moving: true, animT: 0.095 }); out.p_walk2 = plCanvas({ moving: true, animT: 0.275 });
      out.p_left = plCanvas({ facing: -1 }); out.p_air = plCanvas({ onGround: false });
      out.p_armor = plCanvas({}, A); out.p_armor_walk1 = plCanvas({ moving: true, animT: 0.095 }, A); out.p_armor_walk2 = plCanvas({ moving: true, animT: 0.275 }, A); out.p_armor_left = plCanvas({ facing: -1 }, A);
      out.p_helmet_only = plCanvas({}, { head: A.head, body: null, legs: null, feet: null });
      out.p_vest_only = plCanvas({}, { head: null, body: A.body, legs: null, feet: null });
      out.p_pants_only = plCanvas({}, { head: null, body: null, legs: A.legs, feet: null });
      out.p_shoes_only = plCanvas({}, { head: null, body: null, legs: null, feet: A.feet });
      // 대화 초상화(대화 상자 캔버스는 실제 UI 경로로 검사 — 여기선 drawNpc 32×40 오프스크린만)
      out.p_remote = plCanvas({}, null);
      return JSON.stringify(out);
    })()"""
    D = json.loads(ev(dump_js))

    # 렌더된 NPC 5인 셀이 SPR 맵과 완전히 동일한지 (반짝임 픽셀 제외 — 0.4s 프레임)
    def same_as_map(canvas_cells, name):
        rows = SPR[name]['rows']; pal = SPR[name]['pal']
        for r in range(32):
            for c in range(32):
                ch = rows[r][c]; h = pal[ch] if ch != '.' else '.'
                if canvas_cells[r * 32 + c] != h: return False
        return True
    def match_tolerance(canvas_cells, name, allow):
        rows = SPR[name]['rows']; pal = SPR[name]['pal']
        diff = 0
        for r in range(32):
            for c in range(32):
                ch = rows[r][c]; h = pal[ch] if ch != '.' else '.'
                got = canvas_cells[r * 32 + c]
                if got != h and got not in allow: diff += 1
        return diff == 0
    SPARK = ('#ffffff', '#fff2a8', '#ffe066', '#c9961a')
    check('E2. drawNpc 런타임 렌더 == SPR 맵 (브론·스누즈 완전 일치 · 마커스·알데릭은 반짝임 1px·스누즈 앉기는 Zzz 픽셀만 차이 · 실비아는 E3)',
          same_as_map(D['npc_smith']['cells'], 'bron') and same_as_map(D['npc_snooze']['cells'], 'snooze')
          and match_tolerance(D['npc_weapon']['cells'], 'marcus', SPARK) and match_tolerance(D['npc_loot']['cells'], 'alderic', SPARK)
          and match_tolerance(D['npc_snooze_sit']['cells'], 'snooze_sit', SPARK)
          and sum(1 for i in range(1024) if D['npc_potion']['cells'][i] != D['npc_loot']['cells'][i]) > 300,
          sum(1 for i in range(1024) if D['npc_potion']['cells'][i] != D['npc_loot']['cells'][i]))
    # 실비아는 반짝임 픽셀(2프레임)이 추가될 수 있으므로 몸체(반짝임 제외)는 맵과 같고, 두 프레임이 다름
    def potion_matches(cells, t_frame):
        rows = SPR['sylvia']['rows']; pal = SPR['sylvia']['pal']
        diff = 0
        for r in range(32):
            for c in range(32):
                ch = rows[r][c]; h = pal[ch] if ch != '.' else '.'
                got = cells[r * 32 + c]
                if got != h:
                    # 반짝임은 노랑/흰 1px
                    if got in ('#ffffff', '#fff2a8'): continue
                    diff += 1
        return diff == 0
    check('E3. 실비아 런타임 렌더 — SPR 맵(땋은 머리·나뭇잎·크림 퍼프소매·올리브 앞치마·파란 물약병)과 일치(반짝임 1px 제외) · 반짝임 2프레임 변화 있음',
          potion_matches(D['npc_potion']['cells'], 0) and D['npc_potion']['cells'] != D['npc_potion_t2']['cells'],
          sum(1 for a2, b2 in zip(D['npc_potion']['cells'], D['npc_potion_t2']['cells']) if a2 != b2))
    # 플레이어 렌더 == SPR 맵
    def pl_same(cells, name, w=20, h=32):
        rows = SPR[name]['rows']
        for r in range(h):
            for c in range(w):
                ch = rows[r][c]; hx = SPR[name]['pal'][ch] if ch != '.' else '.'
                if cells[r * w + c] != hx: return False
        return True
    # drawPlayer 는 앞팔(drawFrontArm)을 몸체 위에 덧그리므로, 팔이 없는 열(0~10열 등)만 비교
    arm_overlay = lambda name: (lambda cells: [r * 20 + c for r in range(32) for c in range(20) if cells[r * 20 + c] != (SPR[name]['pal'].get(SPR[name]['rows'][r][c], '.') if SPR[name]['rows'][r][c] != '.' else '.')])
    idle_diff = arm_overlay('p_hero_0')(D['p_idle']['cells'])
    check('E4. drawPlayer 렌더 == p_hero 맵 + 앞팔 오버레이(어깨 11열 15행 → 손 12열 21행)만 차이 · 차이 픽셀은 10~14열·14~22행에만 존재(팔 외곽선 포함)',
          len(idle_diff) > 10 and all(10 <= (i % 20) <= 14 and 14 <= (i // 20) <= 22 for i in idle_diff),
          (len(idle_diff), idle_diff[:4]))
    def flip_cells(cells, w=20, h=32):
        return [cells[r * w + (w - 1 - c)] for r in range(h) for c in range(w)]
    check('E5. facing < 0 자동 좌우 반전 — 왼쪽 보기 캔버스가 오른쪽 보기 캔버스의 정확한 가로 뒤집기 (민몸·풀장착 모두 20×32 전 픽셀 일치)',
          flip_cells(D['p_idle']['cells']) == D['p_left']['cells'] and flip_cells(D['p_armor']['cells']) == D['p_armor_left']['cells'],
          sum(1 for a2, b2 in zip(flip_cells(D['p_idle']['cells']), D['p_left']['cells']) if a2 != b2))
    # 보호구 렌더 차이
    def diff_regions(a2, b2):
        rows = [r for r in range(32) for c in range(20) if a2[r * 20 + c] != b2[r * 20 + c]]
        return len(rows), (min(rows) if rows else None), (max(rows) if rows else None)
    d_hel = diff_regions(D['p_idle']['cells'], D['p_helmet_only']['cells'])
    d_ves = diff_regions(D['p_idle']['cells'], D['p_vest_only']['cells'])
    d_pan = diff_regions(D['p_idle']['cells'], D['p_pants_only']['cells'])
    d_sho = diff_regions(D['p_idle']['cells'], D['p_shoes_only']['cells'])
    d_full = diff_regions(D['p_idle']['cells'], D['p_armor']['cells'])
    d_full_w1 = diff_regions(D['p_walk1']['cells'], D['p_armor_walk1']['cells'])
    d_full_w2 = diff_regions(D['p_walk2']['cells'], D['p_armor_walk2']['cells'])
    check('E6. 보호구 4종 픽셀 차이 — 안전모 0~5행 · 조끼 12~20행 · 바지 21~27행 · 운동화 28~31행에만 각각 변화(>15px) · 풀장착 100px+ 변화 · 걷기 2프레임에서도 변화',
          d_hel[0] > 15 and d_hel[1] >= 0 and d_hel[2] <= 5
          and d_ves[0] > 15 and d_ves[1] >= 12 and d_ves[2] <= 20
          and d_pan[0] > 15 and d_pan[1] >= 21 and d_pan[2] <= 27
          and d_sho[0] > 15 and d_sho[1] >= 28 and d_sho[2] <= 31
          and d_full[0] > 100 and d_full_w1[0] > 100 and d_full_w2[0] > 100,
          (d_hel, d_ves, d_pan, d_sho, d_full, d_full_w1, d_full_w2))
    # 보호구 픽셀 실제 색: 안전모 노랑(#f4c63c) · 조끼 주황(#f08a2c)·반사줄(#ffe066/#fff6cc) · 바지 청(#46618e) · 운동화 흰(#f2f0e8)·빨강(#d9534a)
    ac = D['p_armor']['cells']; acnt = {}
    for h2 in ac:
        if h2 != '.': acnt[h2] = acnt.get(h2, 0) + 1
    check('E7. 풀장착 렌더 색 — 안전모 노랑(#f4c63c) · 조끼 주황(#f08a2c)과 반사 줄(#ffe066/#fff6cc) · 작업복 바지(#46618e/#5c7fb0) · 운동화 흰(#f2f0e8)·빨간 줄(#d9534a)·회색 바닥(#8a8880) · 발광 반짝임 외 옛 줄무늬(#5b9be8) 0',
          acnt.get('#f4c63c', 0) >= 20 and acnt.get('#f08a2c', 0) >= 20 and acnt.get('#ffe066', 0) >= 2 and acnt.get('#fff6cc', 0) >= 1
          and acnt.get('#46618e', 0) >= 6 and acnt.get('#5c7fb0', 0) >= 6 and acnt.get('#f2f0e8', 0) >= 10 and acnt.get('#d9534a', 0) >= 3 and acnt.get('#8a8880', 0) >= 6
          and acnt.get('#5b9be8', 0) == 0,
          {k: acnt.get(k, 0) for k in ['#f4c63c', '#f08a2c', '#ffe066', '#46618e', '#f2f0e8', '#d9534a', '#5b9be8']})

    # ---- 필수 스크린샷 1·2·4 (확대) ----
    def png_img(data):
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGBA')
    looks_key = ['npc_smith', 'npc_weapon', 'npc_potion', 'npc_loot', 'npc_snooze']
    comp = Image.new('RGBA', (5 * 320 + 6 * 16, 320 + 40), (205, 218, 200, 255))
    xx = 16
    for k in looks_key:
        comp.alpha_composite(png_img(D[k]['png']).resize((320, 320), Image.NEAREST), (xx, 20)); xx += 336
    comp.convert('RGB').save(f'{SHOTS}/r14o_npc_5_v03style_zoom.png')
    comp_p = Image.new('RGBA', (4 * 200 + 5 * 16, 320 + 40), (98, 204, 82, 255))
    xx = 16
    for k in ['p_idle', 'p_walk1', 'p_walk2', 'p_left']:
        comp_p.alpha_composite(png_img(D[k]['png']).resize((200, 320), Image.NEAREST), (xx, 20)); xx += 216
    comp_p.convert('RGB').save(f'{SHOTS}/r14o_player_side_v03style_zoom.png')
    comp_a = Image.new('RGBA', (8 * 200 + 9 * 12, 320 + 40), (98, 204, 82, 255))
    xx = 12
    for k in ['p_idle', 'p_armor', 'p_walk1', 'p_armor_walk1', 'p_walk2', 'p_armor_walk2', 'p_left', 'p_armor_left']:
        comp_a.alpha_composite(png_img(D[k]['png']).resize((200, 320), Image.NEAREST), (xx, 20)); xx += 212
    comp_a.convert('RGB').save(f'{SHOTS}/r14o_player_armor_zoom.png')
    check('E8. 필수 확대 스크린샷 저장 — r14o_npc_5_v03style_zoom.png(1696×360) · r14o_player_side_v03style_zoom.png(880×360) · r14o_player_armor_zoom.png(1708×360)',
          os.path.isfile(f'{SHOTS}/r14o_npc_5_v03style_zoom.png') and os.path.getsize(f'{SHOTS}/r14o_npc_5_v03style_zoom.png') > 4000
          and os.path.isfile(f'{SHOTS}/r14o_player_side_v03style_zoom.png') and os.path.getsize(f'{SHOTS}/r14o_player_side_v03style_zoom.png') > 1800
          and os.path.isfile(f'{SHOTS}/r14o_player_armor_zoom.png') and os.path.getsize(f'{SHOTS}/r14o_player_armor_zoom.png') > 3500
          and comp.width == 1696 and comp_p.width == 880 and comp_a.width == 1708)

    # ============================================================
    # F. 마을 전체 합성 + 배치 + 소품 + 히트박스
    # ============================================================
    def grab_canvas():
        data = ev("document.getElementById('game').toDataURL('image/png')")
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGBA')
    ev("__SLIME__.Engine.debug.warp('town', 44)"); page.wait_for_timeout(300)
    p1 = grab_canvas()
    ev("__SLIME__.Engine.debug.warp('town', 480)"); page.wait_for_timeout(500)
    cam160 = json.loads(ev("JSON.stringify({ cam: Math.round(SL.Engine.rt.cam.x), sx: Math.round(SL.Engine.P.x - SL.Engine.rt.cam.x) })"))
    p2 = grab_canvas()
    check('F1. 카메라 스크롤 — x=480으로 이동하면 카메라 160(최대 640-480) · 플레이어 화면 x=320',
          cam160['cam'] == 160 and cam160['sx'] == 320, cam160)
    full = Image.new('RGBA', (640, 270))
    full.paste(p1.crop((0, 0, 480, 270)), (0, 0))
    full.paste(p2.crop((320, 0, 480, 270)), (480, 0))
    full2 = full.resize((1280, 540), Image.NEAREST).convert('RGB')
    full2.save(f'{SHOTS}/r14o_village_v03style.png')
    full_px = full.convert('RGB')
    def span_has(x0, x1, colors, y0=170, y1=210):
        cnt = {c2: 0 for c2 in colors}
        for y in range(y0, y1):
            for x in range(max(0, int(x0)), min(640, int(x1))):
                pxx = full_px.getpixel((x, y)); hx = '#%02x%02x%02x' % pxx
                if hx in cnt: cnt[hx] += 1
        return cnt
    c_player = span_has(34, 62, ['#f7f6f2', '#5b9be8', '#f1a48c'])
    c_marcus = span_has(102, 134, ['#aab4bc', '#6f513c', '#e2b84a'])
    c_bron = span_has(202, 234, ['#77894e', '#966640', '#b8c0ca'])
    c_alderic = span_has(320, 352, ['#a86c3c', '#ece0c2', '#8a5a34'])
    c_sylvia = span_has(416, 448, ['#74894f', '#5a9ce4', '#8a5a3a'])
    c_snooze = span_has(546, 580, ['#5a7e9c', '#c2c9d2', '#a9754a'])
    c_portal = span_has(615, 640, ['#6a5a9a', '#8a7aba', '#7a6aba'])
    check('F2. 640px 마을 합성 픽셀 — 플레이어(흰 란닝구·파란 줄무늬) 44 · 마커스(은회색 흉갑·금 손잡이·갈색 머리) 118 · 브론(올리브 티·앞치마·강철 망치) 218 · 알데릭(갈색 조끼·크림 셔츠·돈주머니) 336 · 실비아(올리브 앞치마·파란 물약병·갈색 머리) 432 · 스누즈(파란 망토·회색 수염·지팡이) 562 · 1-1 포탈 모두 표시',
          c_player['#f7f6f2'] >= 8 and c_player['#5b9be8'] >= 3
          and c_marcus['#aab4bc'] >= 3 and c_marcus['#6f513c'] >= 3 and c_marcus['#e2b84a'] >= 1
          and c_bron['#77894e'] >= 3 and c_bron['#966640'] >= 5 and c_bron['#b8c0ca'] >= 2
          and c_alderic['#a86c3c'] >= 5 and c_alderic['#ece0c2'] >= 3 and c_alderic['#8a5a34'] >= 2
          and c_sylvia['#74894f'] >= 3 and c_sylvia['#5a9ce4'] >= 2 and c_sylvia['#8a5a3a'] >= 2
          and c_snooze['#5a7e9c'] >= 6 and c_snooze['#c2c9d2'] >= 3 and c_snooze['#a9754a'] >= 1
          and c_portal['#6a5a9a'] + c_portal['#8a7aba'] + c_portal['#7a6aba'] >= 20,
          (c_marcus, c_bron, c_alderic, c_sylvia, c_snooze, c_player))
    allpx = full_px.getcolors(maxcolors=300000)
    hexset = {'#%02x%02x%02x' % c2 for _, c2 in allpx}
    oldc = ['#e8d8b8', '#cbb894', '#4a6a9a', '#6a8aba', '#9a9aa2', '#7a7a82', '#efe0f0', '#cdb8d0', '#a87ae8', '#d97a3a', '#f2d0a0', '#5a4a3a',
            '#8a5ad0', '#b98ae8', '#623a9c', '#9a6ad0', '#356e3d', '#4f9a5a', '#254d2a', '#c94f3d', '#ff6fb0', '#ffb0d8', '#943426']
    check('F3. 마을 640px 전체에 옛 집·건물 색 0px · 옛 실비아 보라 마녀 모자·알데릭 초록 두건·마커스 붉은 튜닉 색 0px',
          not any(c2 in hexset for c2 in oldc), [c2 for c2 in oldc if c2 in hexset])
    check('F4. 스크린샷 r14o_village_v03style.png (640px 초록샘 마을 전체 합성 2패널 · 1280×540) 저장',
          os.path.isfile(f'{SHOTS}/r14o_village_v03style.png') and os.path.getsize(f'{SHOTS}/r14o_village_v03style.png') > 5000 and full2.size == (1280, 540))

    hit = json.loads(ev("""(() => { const E = SL.Engine, W = SL.World, GY = W.GY;
      const out = {};
      W.MAP_DATA.town.npcs.forEach(id => { const n = W.NPCS[id]; out[id] = { at: E.npcAtWorld(n.x, GY - 10), top: E.npcAtWorld(n.x, GY - 33), left: E.npcAtWorld(n.x - 16, GY - 10), right: E.npcAtWorld(n.x + 16, GY - 10), offL: E.npcAtWorld(n.x - 17, GY - 10), offR: E.npcAtWorld(n.x + 17, GY - 10) }; }); return JSON.stringify(out); })()"""))
    check('F5. NPC 클릭 히트박스(±16px · 높이 GY-34~GY+6 — 키 32px) — 각 NPC 중심·상단·±16은 그 NPC, ±17은 빈칸 (비균일 간격이라 서로 안 겹침)',
          all(v['at'] == k and v['top'] == k and v['left'] == k and v['right'] == k and v['offL'] is None and v['offR'] is None for k, v in hit.items()), hit)
    near = {}
    for nid, nx in [('weapon_merchant', 118), ('blacksmith', 218), ('loot_merchant', 336), ('potion_merchant', 432), ('snooze', 562)]:
        ev(f"__SLIME__.Engine.debug.warp('town', {nx})"); page.wait_for_timeout(140)
        near[nid] = st()['nearbyNpc']
    for label, spot in [('none@70', 70), ('none@168', 168), ('none@277', 277), ('none@384', 384), ('none@497', 497)]:
        ev(f"__SLIME__.Engine.debug.warp('town', {spot})"); page.wait_for_timeout(140)
        near[label] = st()['nearbyNpc']
    check('F6. NPC 근접(42px) — 각 NPC 좌표에서 nearbyNpc 일치 · 중간 지점(70·168·277·384·497)에서는 null (이름표·힌트 안 겹침)',
          near == {'weapon_merchant': 'weapon_merchant', 'blacksmith': 'blacksmith', 'loot_merchant': 'loot_merchant', 'potion_merchant': 'potion_merchant', 'snooze': 'snooze',
                   'none@70': None, 'none@168': None, 'none@277': None, 'none@384': None, 'none@497': None}, near)

    # ============================================================
    # G. 보호구 4종 런타임 (장착·표시·눈 토글 숨김·스탯 불변·인게임 렌더)
    # ============================================================
    ev("localStorage.clear()")
    page.reload(wait_until='load'); page.wait_for_timeout(700)
    page.click('#btn-new'); page.wait_for_timeout(320)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(260)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(250)

    def game_span(colors, x0=212, x1=268, y0=172, y1=212):
        data = ev("document.getElementById('game').toDataURL('image/png')")
        im = Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
        cnt = {c2: 0 for c2 in colors}
        for y in range(y0, y1):
            for x in range(x0, x1):
                hx = '#%02x%02x%02x' % im.getpixel((x, y))
                if hx in cnt: cnt[hx] += 1
        return cnt
    bare_g = game_span(['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'])
    armor_uids = json.loads(ev("""(() => { const E = __SLIME__.Engine, out = {};
      ['helmet', 'vest', 'pants', 'sneakers'].forEach(k => { const a = E.debug.grantArmor(k); E.debug.setEquipArmor(a.uid); out[k] = a.uid; });
      return JSON.stringify(out); })()"""))
    page.wait_for_timeout(250)
    av = json.loads(ev("JSON.stringify((() => { const v = SL.Engine.armorVisuals(); return { head: !!v.head, body: !!v.body, legs: !!v.legs, feet: !!v.feet }; })())"))
    full_g = game_span(['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'])
    check('G1. 보호구 4종 장착 → armorVisuals 4슬롯 모두 표시 · 인게임 게임 캔버스 플레이어 주변에 안전모 노랑(#f4c63c)·조끼 주황(#f08a2c)·작업복 바지(#46618e)·운동화 흰색(#f2f0e8)이 실제로 그려짐 (민몸에서는 0)',
          all(av.values()) and bare_g['#f4c63c'] == 0 and bare_g['#f08a2c'] == 0 and bare_g['#46618e'] == 0 and bare_g['#f2f0e8'] == 0
          and full_g['#f4c63c'] >= 15 and full_g['#f08a2c'] >= 20 and full_g['#46618e'] >= 6 and full_g['#f2f0e8'] >= 5,
          (bare_g, full_g, av))
    # 장비 창 눈 토글 → 숨김 슬롯 armorVisuals null → 렌더 비표시 · 스탯 불변
    st0 = json.loads(ev("JSON.stringify((() => { const s = SL.Engine.playerStats(); return { hpMax: s.hpMax, addHp: s.armorAddHp, movePct: s.movePct }; })())"))
    ev("__SLIME__.UI.openEquipment()"); page.wait_for_timeout(220)
    page.click('#eq-tab-armor'); page.wait_for_timeout(250)
    keys = ev("[...document.querySelectorAll('[data-equip-eye]')].map(b => b.dataset.equipEye).join(',')")
    page.click('[data-equip-eye=helmet]'); page.wait_for_timeout(200)
    hid1 = json.loads(ev("JSON.stringify(SL.Engine.equipHidden())"))
    av1 = json.loads(ev("JSON.stringify((() => { const v = SL.Engine.armorVisuals(); return { head: !!v.head, body: !!v.body, legs: !!v.legs, feet: !!v.feet }; })())"))
    st1 = json.loads(ev("JSON.stringify((() => { const s = SL.Engine.playerStats(); return { hpMax: s.hpMax, addHp: s.armorAddHp, movePct: s.movePct }; })())"))
    page.wait_for_timeout(200)
    hide_helm_g = game_span(['#f4c63c', '#f08a2c'])
    # 4종 모두 숨김 → 민몸과 픽셀 동일
    for k in ['armor', 'pants', 'shoes']:
        page.click(f'[data-equip-eye={k}]'); page.wait_for_timeout(150)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(200)
    av_all_hidden = json.loads(ev("JSON.stringify((() => { const v = SL.Engine.armorVisuals(); return { head: !!v.head, body: !!v.body, legs: !!v.legs, feet: !!v.feet }; })())"))
    hid_all = json.loads(ev("JSON.stringify(SL.Engine.equipHidden())"))
    ev("__SLIME__.UI.openEquipment()"); page.wait_for_timeout(200)
    # (닫힘 확인 후) 렌더 비교: 풀장착 캔버스(D['p_armor']) vs 전부 숨긴 상태로 drawPlayer
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    D2 = json.loads(ev("""(() => {
      function pl(armor) { const c = document.createElement('canvas'); c.width = 20; c.height = 32; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawPlayer(x, { x: 10, y: 32, facing: 1, onGround: true, moving: false, animT: 0.3 }, 0.3, false, 0, 0, 0, false, 0, null, armor);
        const d = x.getImageData(0, 0, 20, 32).data; const cells = []; for (let i = 0; i < d.length; i += 4) cells.push(d[i + 3] < 128 ? '.' : ('#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('')));
        return cells; }
      const bare = pl(null); const hid = pl(SL.Engine.armorVisuals()); const full = pl({ head: { defId: 'helmet' }, body: { defId: 'vest' }, legs: { defId: 'pants' }, feet: { defId: 'sneakers' } });
      return JSON.stringify({ bare, hid, full });
    })()"""))
    hide_all_g = game_span(['#f4c63c', '#f08a2c', '#46618e'])
    check('G2. 장비 창 눈 토글 — data-equip-eye 4종(helmet,armor,pants,shoes) · 안전모 숨김 → armorVisuals.head null(나머지 유지) · 인게임에서 노랑 사라지고 주황 유지 · 4종 모두 숨김 → armorVisuals 전부 null · 렌더가 민몸과 픽셀 완전 동일 · 인게임 옷 색 모두 사라짐 · 스탯 불변(HP 160)',
          keys == 'helmet,armor,pants,shoes' and hid1['helmet'] is True and av1 == {'head': False, 'body': True, 'legs': True, 'feet': True}
          and hide_helm_g['#f4c63c'] == 0 and hide_helm_g['#f08a2c'] >= 20
          and hid_all == {'helmet': True, 'armor': True, 'pants': True, 'shoes': True} and av_all_hidden == {'head': False, 'body': False, 'legs': False, 'feet': False}
          and D2['hid'] == D2['bare'] and D2['full'] != D2['bare']
          and hide_all_g['#f4c63c'] == 0 and hide_all_g['#f08a2c'] == 0 and hide_all_g['#46618e'] == 0
          and (st0['hpMax'], st0['addHp'], round(st0['movePct'], 4)) == (st1['hpMax'], st1['addHp'], round(st1['movePct'], 4)) and st0['hpMax'] == 160,
          (keys, hid1, av1, hide_helm_g, av_all_hidden, hide_all_g, st0, st1))
    # 눈 토글 원복 (숨김 해제)
    for k in ['helmet', 'armor', 'pants', 'shoes']:
        ev(f"SL.Engine.toggleEquipHidden('{k}')")
    check('G3. 눈 토글 원복 후 armorVisuals 4슬롯 다시 표시 (숨김 해제)',
          json.loads(ev("JSON.stringify((() => { const v = SL.Engine.armorVisuals(); return [!!v.head, !!v.body, !!v.legs, !!v.feet]; })())")) == [True, True, True, True])

    # ============================================================
    # H. 보호막·대화 초상화·실비아 문구·BGM·HP=0 사망
    # ============================================================
    ev("SL.Engine.P.shieldUntil = Date.now() + 30000; SL.Engine.rt.shieldUntil = Date.now() + 30000;"); page.wait_for_timeout(200)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; return { g, footY: Math.round(E.P.y), active: E.shieldActive() }; })())"))
    gg = bub['g']
    check('H1. 정원형 보호막(키 32px 기준) — 중심 footY-16 · 반지름 19~20 · 활성',
          bub['active'] is True and abs(gg['cy'] - (bub['footY'] - 16)) <= 1 and 19 <= gg['r'] <= 20, bub)
    ev("SL.Engine.P.shieldUntil = 0; SL.Engine.rt.shieldUntil = 0;")
    # 실비아 대화 + 초상화 64×80 (새 32×32 스프라이트 반영)
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.quests.main = 7; s.quests.mainDone = s.quests.mainDone.map((v, i) => i < 7 ? true : v); s.player.lv = 1; s.player.gold = 100;
      E.save(); E.debug.warp('town', 432); })()"""); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(150)
    svd = dlg(); advance_all(); page.wait_for_timeout(150)
    sv_shop = ev("document.getElementById('modal-title').textContent")
    page.click('#shop-close-btn'); page.wait_for_timeout(180)
    svb = dlg(); advance_all(); page.wait_for_timeout(100); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    check('H2. 실비아(432) 원래 기본 문구 유지 — 「안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?」 → 물약 상점 → 닫으면 「방문해 주셔서 감사합니다! 또 오세요~」',
          svd and svd['lines'] == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'] and sv_shop == '실비아의 물약 상점'
          and svb and svb['lines'] == ['방문해 주셔서 감사합니다! 또 오세요~'], (svd and svd['lines'], sv_shop, svb and svb['lines']))
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(400)
    port = json.loads(ev("""(() => { const c = document.getElementById('dialogue-portrait'); const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; const m = {}; let n = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; n++; const k = '#' + [d[i], d[i+1], d[i+2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
      return JSON.stringify({ n, m, w: c.width, h: c.height, dlg: !!__SLIME__.UI.getDialogue() }); })()"""))
    ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(60); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    check('H3. 대화 초상화(64×80 canvas)에 새 실비아 32×32 스프라이트(갈색 땋은 머리 #8a5a3a · 파란 물약병 #5a9ce4 · 올리브 앞치마 #74894f · 초록 잎 #6a9a48)가 잘림 없이 반영 · 옛 보라 #8a5ad0 0',
          port['dlg'] and port['w'] == 64 and port['h'] == 80 and port['n'] >= 900
          and port['m'].get('#8a5a3a', 0) >= 40 and port['m'].get('#5a9ce4', 0) >= 10 and port['m'].get('#74894f', 0) >= 30 and port['m'].get('#6a9a48', 0) >= 4
          and port['m'].get('#8a5ad0', 0) == 0, (port['n'], port['w'], port['h']))
    # 강화창 기본 정렬 등급순 (브론 218)
    ev("(() => { const E = __SLIME__.Engine; E.debug.giveStick(); E.debug.warp('town', 218); })()"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(200)
    page.click('#forge-type-weapon'); page.wait_for_timeout(220)
    sorts = page.locator('#forge-sorts [data-sort]').all_inner_texts()
    on0 = ev("document.querySelector('#forge-sorts [data-sort=rarity]').classList.contains('on') && document.querySelector('#forge-sorts [data-sort=rarity]').getAttribute('aria-pressed') === 'true'")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    check('H4. 강화창(브론 218) 무기 목록 기본 정렬 등급순 유지 (등급순 · 강화순 · 획득순 · rarity on)',
          sorts == ['등급순', '강화순', '획득순'] and on0, (sorts, on0))
    # 우하단 대화 버튼 없음 · E 대화
    ev("(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.mainDone[0] = true; s.quests.main = 7; E.save(); })()")
    ev("__SLIME__.Engine.debug.warp('town', 118)"); page.wait_for_timeout(250)
    page.keyboard.press('e'); page.wait_for_timeout(200)
    de = dlg(); ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(80)
    check('H5. 우하단 대화 버튼 없음 · 가까운 마커스(118) E 키 대화 열림', page.locator('#btn-talk').count() == 0 and de and de['npcId'] == 'weapon_merchant', de and de['npcId'])
    bgm = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    check('H6. BGM 2곡 유지 — 마을 village 재생 · boss 등록',
          bgm['track'] == 'village' and bgm['playing'] is True and bgm['files']['village'].endswith('assets/audio/bgm_green_spring_village.mp3')
          and bgm['files']['boss'].endswith('assets/audio/bgm_king_slime_boss.mp3'), (bgm['track'], bgm['playing']))
    # HP=0 사망 방어 + 부활 좌표 44
    ev("__SLIME__.Engine.debug.warp('swamp', 380)"); page.wait_for_timeout(400)
    errn = len(errors)
    ev("""(() => { const E = __SLIME__.Engine; E.debug.setHp(1); E.rt.projectiles.length = 0;
        E.rt.projectiles.push({x: E.P.x - 160, y: 200, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'});
        E.rt.projectiles.push({x: E.P.x, y: 200, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'}); })()""")
    page.wait_for_timeout(500)
    sE = st()
    ev("JSON.stringify(SL.Engine.debug.advanceDeath(10))"); page.wait_for_timeout(400)
    sF = st()
    check('H7. HP=0 사망 방어(투사체 2개 치명타 → 사망 · 콘솔 에러 0) · 부활 후 초록샘 마을 x=44 · HP 100',
          sE['hp'] == 0 and sE['death'] is not None and len(errors) == errn and sF['map'] == 'town' and sF['death'] is None
          and sF['hp'] == 100 and abs(sF['x'] - 44) < 0.6,
          (sE['death'] and sE['death']['phase'], sF['map'], round(sF['x'], 1), sF['hp']))

    # ============================================================
    # I. 전리품 정렬 (#34239) — 일반 전리품 전체 먼저 → 빛나는 전리품 전체
    # ============================================================
    loot_order = json.loads(ev("JSON.stringify(SL.CFG.LOOT_ORDER)"))
    NORMAL = ['slime_green', 'slime_yellow', 'slime_red', 'slime_black']
    SHINY = ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']
    check('I1. CFG.LOOT_ORDER — 일반 전리품 4종(녹색→황색→적색→칠흑) 전체가 먼저, 빛나는 전리품 4종이 뒤 (섞임 0)',
          loot_order == NORMAL + SHINY and json.loads(ev("JSON.stringify(SL.CFG.LOOT_NORMAL_ORDER)")) == NORMAL and json.loads(ev("JSON.stringify(SL.CFG.LOOT_SHINY_ORDER)")) == SHINY,
          loot_order)
    ev("""(() => { const E = __SLIME__.Engine;
      ['slime_green','slime_yellow','slime_red','slime_black','shiny_green','shiny_yellow','shiny_red','shiny_black'].forEach(k => E.debug.grantItem(k, 2));
      E.debug.grantItem('shiny_red', 3); E.debug.grantItem('slime_black', 1); })()""")
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(250)
    page.click('[data-inv-cat="전리품"]'); page.wait_for_timeout(250)
    inv_order = json.loads(ev("JSON.stringify([...document.querySelectorAll('#modal-body [data-inv-slot]')].map(e => e.dataset.invSlot))"))
    inv_loot = [k for k in inv_order if k in NORMAL + SHINY]
    idx_n = [inv_loot.index(k) for k in NORMAL]; idx_s = [inv_loot.index(k) for k in SHINY]
    check('I2. 인벤토리 「전리품」 탭 실제 DOM 순서 — 일반 전리품 4종이 모두 앞(인덱스 0~3), 빛나는 전리품 4종이 모두 뒤(인덱스 4~7) · 일반 최대 인덱스 < 빛나는 최소 인덱스',
          inv_loot == NORMAL + SHINY and max(idx_n) < min(idx_s), inv_loot)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    ev("SL.Engine.debug.warp('town', 336)"); page.wait_for_timeout(200)
    ev("__SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(250)
    shop_title = ev("document.getElementById('modal-title').textContent")
    shop_rows = json.loads(ev("JSON.stringify([...document.querySelectorAll('#modal-body [data-loot-row]')].map(e => e.dataset.lootRow))"))
    sn = [shop_rows.index(k) for k in NORMAL]; ss = [shop_rows.index(k) for k in SHINY]
    check('I3. 알데릭 전리품 판매 창 실제 DOM 순서 — 일반 전리품 4종 전체가 먼저, 빛나는 전리품 4종이 뒤 · 일반 최대 인덱스 < 빛나는 최소 인덱스',
          shop_title == '알데릭의 전리품 상점' and shop_rows == NORMAL + SHINY and max(sn) < min(ss), (shop_title, shop_rows))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)

    # ============================================================
    # J. 10분 자동 로그아웃 (#34206)
    # ============================================================
    ev("localStorage.clear()")
    page.reload(wait_until='load'); page.wait_for_timeout(650)
    # 타이틀 화면에서는 중복 로그아웃/알림 없음
    t_quiet = json.loads(ev("JSON.stringify((() => { const before = document.querySelectorAll('#toast-wrap .toast').length; const r = __SLIME__.UI.autoLogoutToTitle(); return { r, screen: __SLIME__.UI.screen(), added: document.querySelectorAll('#toast-wrap .toast').length - before }; })())"))
    check('J1. 타이틀 화면 방어 — autoLogoutToTitle() 은 false 반환 · 화면 그대로 title · 토스트/알림 추가 0',
          t_quiet == {'r': False, 'screen': 'title', 'added': 0}, t_quiet)
    page.click('#btn-new'); page.wait_for_timeout(400)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(300)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); __SLIME__.Engine.debug.warp('town', 218)"); page.wait_for_timeout(250)
    ev("(() => { const E = __SLIME__.Engine, s = E.getState(); s.player.gold = 456; s.quests.mainDone[0] = true; E.save(); })()")
    x_before = st()['x']
    ev("window.__realDateNow = Date.now; window.__T = Date.now(); Date.now = () => window.__T;")
    # (1) blur → 9분 59초 → focus : 유지
    ev("window.dispatchEvent(new Event('blur'))")
    since1 = ev("__SLIME__.UI.awayGuard.since() === window.__T && __SLIME__.UI.awayGuard.since() != null")
    ev("window.__T += 599000; window.dispatchEvent(new Event('focus'))")
    s_keep = st()
    since_after = ev("__SLIME__.UI.awayGuard.since()")
    check('J2. 게임 중 blur → 이탈 시각 기록 · 9분 59초(599,000ms) 뒤 focus 복귀 → 정상 플레이 유지(화면 game · 마을 x 유지 · gold 456 · awaySince 초기화)',
          since1 and since_after is None and ev("__SLIME__.UI.screen()") == 'game' and s_keep['map'] == 'town' and abs(s_keep['x'] - x_before) < 1 and s_keep['gold'] == 456,
          (since1, since_after, s_keep['map'], s_keep['gold']))
    # (2) 모달 열고 blur → 10분 01초 → focus : 저장 + 정리 + 타이틀
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(150)
    modal_open_before = ev("__SLIME__.UI.isModalOpen()")
    ev("window.dispatchEvent(new Event('blur'))")
    ev("window.__T += 601000; window.dispatchEvent(new Event('focus'))")
    page.wait_for_timeout(250)
    res = json.loads(ev("""JSON.stringify((() => {
      const st = __SLIME__.Engine.getState();
      const toasts = [...document.querySelectorAll('#toast-wrap .toast')].map(t => t.textContent);
      const am = document.getElementById('auth-msg');
      return { screen: __SLIME__.UI.screen(), titleHidden: document.getElementById('title-screen').classList.contains('hidden'),
               modalOpen: __SLIME__.UI.isModalOpen(), dlg: !!__SLIME__.UI.getDialogue(), bgm: SL.Audio.getBgmState().playing,
               toast: toasts.some(t => t.indexOf('10분 이상 자리를 비워 자동 로그아웃되었습니다.') >= 0), am: am ? am.textContent : '',
               savedGold: st.player.gold, gold: 456, saveExists: __SLIME__.Engine.hasSave(), contDisabled: document.getElementById('btn-continue').disabled };
    })())"""))
    check('J3. 10분 01초(601,000ms) 이탈 후 복귀 — ① 세이브 저장(gold 456 유지·hasSave) ② 열린 인벤토리 모달 닫힘 · 대화 없음 · BGM 정지 ③ 타이틀 화면 복귀(title 표시·screen title·이어하기 활성) ④ 안내 「10분 이상 자리를 비워 자동 로그아웃되었습니다.」 토스트 + auth-msg',
          modal_open_before is True and res['screen'] == 'title' and res['titleHidden'] is False and res['modalOpen'] is False and res['dlg'] is False
          and res['bgm'] is False and res['toast'] is True and res['am'] == '10분 이상 자리를 비워 자동 로그아웃되었습니다.'
          and res['savedGold'] == 456 and res['saveExists'] is True and res['contDisabled'] is False, res)
    # (3) visibilitychange 경로: 이어하기 후 hidden 10:01 → visible → 타이틀
    page.click('#btn-continue'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(200)
    ev("Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hidden }); window.__hidden = true; window.__T += 1000; document.dispatchEvent(new Event('visibilitychange'));")
    since_vis = ev("__SLIME__.UI.awayGuard.since() === window.__T")
    ev("window.__hidden = false; window.__T += 601000; document.dispatchEvent(new Event('visibilitychange'));")
    page.wait_for_timeout(250)
    res2 = json.loads(ev("JSON.stringify({ screen: __SLIME__.UI.screen(), titleHidden: document.getElementById('title-screen').classList.contains('hidden'), since: __SLIME__.UI.awayGuard.since() })"))
    check('J4. visibilitychange 경로 — 탭 숨김(hidden)에서 이탈 시각 기록 · 10분 01초 뒤 visible → 타이틀 화면 복귀 · awaySince 초기화',
          since_vis and res2['screen'] == 'title' and res2['titleHidden'] is False and res2['since'] is None, (since_vis, res2))
    # (4) 10분 미만 visibility 복귀 → 정상 유지 + 기존 3초 무적 보호막
    page.click('#btn-continue'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(200)
    ev("window.__hidden = true; window.__T += 1000; document.dispatchEvent(new Event('visibilitychange'));")
    ev("window.__hidden = false; window.__T += 599000; document.dispatchEvent(new Event('visibilitychange'));")
    page.wait_for_timeout(200)
    res3 = json.loads(ev("JSON.stringify((() => ({ screen: __SLIME__.UI.screen(), shield: SL.Engine.shieldActive ? SL.Engine.shieldActive() : false, until: SL.Engine.P.shieldUntil > Date.now(), since: __SLIME__.UI.awayGuard.since() }))())"))
    check('J5. 10분 미만 화면 이탈 복귀 — 정상 플레이 유지(game) · 기존 화면 이탈 3초 무적 보호막 활성(shieldUntil > now) · awaySince 초기화',
          res3['screen'] == 'game' and res3['until'] is True and res3['since'] is None, res3)
    ev("Date.now = window.__realDateNow; delete window.__realDateNow;")
    # 다시 타이틀로 돌려 두고 콘솔 확인
    ev("window.__hidden = false;")

    # ============================================================
    # K. 콘솔 · 요청 점검
    # ============================================================
    check('K1. 콘솔 에러 0 · 페이지 에러 0', errors == [], errors[:3])
    check('K2. 실패 요청 0 · HTTP 4xx/5xx 0 · 외부 이미지 에셋 요청 0',
          fails == [] and all(s < 400 for s, _ in statuses) and not any(re.search(r'assets/(sprites|bg|portraits)/', u) for u in reqs), fails[:3])
    check('K3. 필수 스크린샷 4장 저장 (r14o_npc_5_v03style_zoom · r14o_player_side_v03style_zoom · r14o_village_v03style · r14o_player_armor_zoom)',
          all(os.path.isfile(f'{SHOTS}/{n}.png') and os.path.getsize(f'{SHOTS}/{n}.png') > 1800 for n in
              ['r14o_npc_5_v03style_zoom', 'r14o_player_side_v03style_zoom', 'r14o_village_v03style', 'r14o_player_armor_zoom']))
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round14o.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
