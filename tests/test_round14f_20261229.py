#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.3v — 2026-12-29 라운드 14f (?v=20261229f) 검증

 0. verify_formulas.py ALL PASS · base_0~3.png SHA-256 == true_base_0~3.png (33×72 / 39×75 / 41×75 / 49×72)
 1. 버전 0.3v 유지 · 캐시 쿼리 ?v=20261229f (index.html 12곳 · 옛 e/d 0개) · 원본 격자 1:1 픽셀 보존
 2. 모자는 머리카락 대신 — 안전모 표시 중 머리카락 레이어 0픽셀 · 모자만 · 숨김/해제 시 머리카락 복원
 3. 장비 창(보호구 탭) 눈 모양 토글 4종 — state.equipHidden 저장/복원 · 스탯(최대HP·ATK·이속·보호막) 불변
 4. 보호구 4종 오버레이 새 33×72 격자 정렬(idle·walk·attack) · 정원형 보호막(footY-36, r 43~44)
 5. handSocket 무기 독립 모션(새 손 좌표) · 원형 보호막 픽셀 바운딩 박스 · 콘솔 에러 0
 + 대표 스크린샷: r14f_true_base_player_zoom · r14f_helmet_replaces_hair_zoom · r14f_equip_eye_toggles ·
   r14f_helmet_hidden_hair_shown_zoom
"""
import functools, http.server, os, socketserver, threading, json, re, subprocess, sys, hashlib, math
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
TRUE_DIR = '/workspace/work/tmp_debug/true_base'
results = []

def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'
VER = '?v=20261229f'
SHOT_NAMES = ['r14f_true_base_player_zoom', 'r14f_helmet_replaces_hair_zoom', 'r14f_equip_eye_toggles', 'r14f_helmet_hidden_hair_shown_zoom']

# ---------- 0. 베이스 스프라이트 = true_base 100% 동일 (SHA-256) ----------
TRUE_SHA_DEFAULT = {
    'true_base_0.png': '3304031cc59ddc2c3f5357da03ae613dc10b7bae9a8bd2727449dd89a0854399',
    'true_base_1.png': 'e77a7b76dbd6d56abc9ac2d63c7dc73e599485a3d080da39e0599b0825417fa6',
    'true_base_2.png': '1dcc9bd82e5b7dc2c4621b09f8605b55b3bb049a3fc360ff87f8d93f19cc3d12',
    'true_base_3.png': 'a000f21a8e4fd00b8ef54123378af9158bd0ce7132dc79183d4b20580d0fe682',
}
TRUE_SIZE = [(33, 72), (39, 75), (41, 75), (49, 72)]
for i in range(4):
    rp = os.path.join(ROOT, 'assets', 'sprites', 'player', f'base_{i}.png')
    raw = open(rp, 'rb').read()
    got = hashlib.sha256(raw).hexdigest()
    tp = os.path.join(TRUE_DIR, f'true_base_{i}.png')
    want = hashlib.sha256(open(tp, 'rb').read()).hexdigest() if os.path.isfile(tp) else TRUE_SHA_DEFAULT[f'true_base_{i}.png']
    check(f'0-{i}. base_{i}.png SHA-256 == true_base_{i}.png (원본 픽셀 그대로 · 리사이즈/재양자화 0)', got == want and got == TRUE_SHA_DEFAULT[f'true_base_{i}.png'], got[:16])
vf = subprocess.run([sys.executable, os.path.join(ROOT, 'tests', 'verify_formulas.py')], capture_output=True, text=True)
check('0. verify_formulas.py ALL PASS', 'ALL PASS' in vf.stdout and vf.returncode == 0, vf.stdout.strip().splitlines()[-1] if vf.stdout.strip() else vf.returncode)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    errors, fails, statuses = [], [], []
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: (statuses.append((r.status, r.url)), fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(700)
        page.click('#btn-new'); page.wait_for_timeout(320)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(260)
        if page.is_visible('#cz-save'):
            page.click('#cz-save'); page.wait_for_timeout(500)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)
        for _ in range(30):
            if ev("SL.Art.assetsStatus().ready"): break
            page.wait_for_timeout(200)

    def zoom_clip(px=44, up=86, w=88, h=100):
        info = page.evaluate("""(() => { const r = document.getElementById('game').getBoundingClientRect(); const W = SL.CFG.VIEW.W; const P = SL.Engine.P; const k = r.width / W; const cx = (P.x - Math.round(SL.Engine.rt.cam.x)) * k + r.x; const cy = SL.World.GY * k + r.y; return { x: cx, y: cy, k: k }; })()""")
        return {'x': max(0, info['x'] - px * info['k']), 'y': max(0, info['y'] - up * info['k']), 'width': w * info['k'], 'height': h * info['k']}

    page.goto(URL, wait_until='load'); page.wait_for_timeout(800); fresh()

    # ============================================================
    # A. 버전 · 에셋 메타 · 1:1 픽셀 보존
    # ============================================================
    html = ev("(async () => await (await fetch('index.html')).text())()")
    check('A1. index.html 캐시 버전 ?v=20261229f 12곳 · 이전 e/d 0개', html.count(VER) == 12 and '?v=20261229e' not in html and '?v=20261229d' not in html, html.count(VER))
    check('A2. 0.3v 표기 유지 (title · GAME_VERSION · GAME_FULL)', '<title>모험의 숲 RPG 0.3v</title>' in html
          and ev("SL.CFG.PROVISIONAL.GAME_VERSION") == '0.3v' and ev("SL.CFG.PROVISIONAL.GAME_FULL") == '모험의 숲 RPG 0.3v')
    nat = json.loads(ev("""(() => { const A = SL.Art, R14 = SL.R14; return JSON.stringify({
        poses: R14.look.poses.map(p => ({ w: p.w, h: p.h, ay: p.ay, face: p.face })),
        dims: R14.look.poses.map(p => { const im = new Image(); im.src = p.src; return [im.naturalWidth, im.naturalHeight]; }),
        counts: { eyes: R14.look.eyes.length, nose: R14.look.nose.length, mouth: R14.look.mouth.length, hair: R14.look.hair.length },
        loaded: SL.Art.assetsStatus().ready, total: SL.Art.assetsStatus().total }); })()"""))
    check('A3. 포즈 메타 = 원본 격자 33×72 / 39×75 / 41×75 / 49×72 · ay=높이 · 파츠 8/8/8/16 · 에셋 ready',
          [(x['w'], x['h']) for x in nat['poses']] == TRUE_SIZE and all(x['ay'] == x['h'] for x in nat['poses'])
          and nat['counts'] == {'eyes': 8, 'nose': 8, 'mouth': 8, 'hair': 16} and nat['loaded'] and nat['total'] >= 60, nat['counts'])
    # 1:1 픽셀 보존: 합성 캔버스의 베이스 영역(머리 아래 rows 36..h-1)이 base_N.png 원본 픽셀과 완전 일치 (4포즈)
    ident = json.loads(ev("""(async () => {
      const A = SL.Art, R14 = SL.R14, look = A.lookDefaults(); const out = [];
      for (let pi = 0; pi < 4; pi++) {
        const comp = A.getLookCanvas(pi, look, { hideHair: true });
        const pad = comp.pad, pw = R14.look.poses[pi].w, ph = R14.look.poses[pi].h;
        const im = new Image(); im.src = R14.look.poses[pi].src; await im.decode();
        const t = document.createElement('canvas'); t.width = pw; t.height = ph; const tx = t.getContext('2d'); tx.imageSmoothingEnabled = false; tx.drawImage(im, 0, 0);
        const bd = tx.getImageData(0, 0, pw, ph).data;
        const cd = comp.canvas.getContext('2d').getImageData(pad, pad, pw, ph).data;
        let n = 0, same = 0, bad = 0;
        for (let y = 36; y < ph; y++) for (let x = 0; x < pw; x++) {
          const i = (y * pw + x) * 4;
          if (bd[i + 3] === 0) continue;
          n++; if (bd[i] === cd[i] && bd[i+1] === cd[i+1] && bd[i+2] === cd[i+2] && bd[i+3] === cd[i+3]) same++; else bad++;
        }
        out.push({ pi: pi, n: n, same: same, bad: bad, compW: comp.w, compH: comp.h, pad: comp.pad });
      }
      return JSON.stringify(out);
    })()"""))
    check('A4. 합성 캔버스 베이스 영역(rows 36~끝)이 원본 base 픽셀과 1:1 완전 일치 — 4포즈 bad 0 (보간·리사이즈 없음)',
          all(x['bad'] == 0 and x['n'] > 300 for x in ident) and ident[0]['compW'] == 33 + 64 and ident[0]['compH'] == 72 + 32, [(x['pi'], x['n'], x['bad']) for x in ident])
    # 파란 줄무늬 반바지가 합성에서 그대로 보임 (rows 50~57 파란 픽셀 100+)
    blue = ev("""(() => { const A = SL.Art, look = A.lookDefaults(); const c = A.getLookCanvas(0, look, { hideHair: true }); const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data; let n = 0; for (let y = 50; y <= 57; y++) for (let x = 0; x < c.w; x++) { const i = ((y + c.pad) * c.w + x + c.pad) * 4; if (d[i+3] && d[i+2] > d[i] + 12 && d[i+2] > 95) n++; } return n; })()""")
    check('A5. 원본 파란 줄무늬 반바지 픽셀 보존 (rows 50~57 파란 픽셀 100+)', blue >= 100, blue)

    # ============================================================
    # B. 모자(안전모)는 머리카락 대신 — 픽셀 검증
    # ============================================================
    hc = json.loads(ev("""(() => {
      const A = SL.Art, R14 = SL.R14, look = A.lookDefaults();
      const hairCols = R14.look.colors.hair[look.hairColor - 1].map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
      const helm = [[255,210,63],[255,224,102],[229,184,50],[201,150,26],[255,242,168]];
      function cnt(c, cols) { const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data; let n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; for (const k of cols) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { n++; break; } } return n; }
      const cHair = A.getLookCanvas(0, look, { hideHair: false });
      const cNoHair = A.getLookCanvas(0, look, { hideHair: true });
      const cHelm = A.getLookCanvas(0, look, { hideHair: true, armor: { head: {} } });
      const cHelmLeak = A.getLookCanvas(0, look, { hideHair: false, armor: { head: {} } });
      return JSON.stringify({ hair: cnt(cHair, hairCols), noHair: cnt(cNoHair, hairCols), helm: cnt(cHelm, hairCols), leak: cnt(cHelmLeak, hairCols),
        helmYellow: cnt(cHelm, helm), noHairYellow: cnt(cNoHair, helm) });
    })()"""))
    check('B1. 머리카락 있는 합성 >500픽셀 · 머리카락 숨김(hideHair) 0픽셀 · 안전모+숨김 = 머리카락 0 + 모자 노랑 200+',
          hc['hair'] > 500 and hc['noHair'] == 0 and hc['helm'] == 0 and hc['helmYellow'] > 200 and hc['noHairYellow'] == 0, hc)
    check('B2. (대조) hideHair 를 끄고 helmet 만 얹으면 머리카락이 새어나옴 — drawPlayer 는 helmet 표시 시 hideHair 를 자동 적용해야 함', hc['leak'] > 100, hc['leak'])
    # drawPlayer 실제 렌더: 안전모 표시(armor.head)면 머리카락 0픽셀 + 모자 노랑 200+, 4포즈 모두 · 좌우 반전도
    dp = json.loads(ev("""(() => {
      const A = SL.Art, R14 = SL.R14, look = A.lookDefaults();
      const hairCols = R14.look.colors.hair[look.hairColor - 1].map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
      const helm = [[255,210,63],[255,224,102],[229,184,50],[201,150,26],[255,242,168]];
      const cases = [
        ['idle', { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, 0],
        ['walk1', { x: 64, y: 110, facing: 1, moving: true, onGround: true, animT: 0.14 }, 0],
        ['walk2', { x: 64, y: 110, facing: 1, moving: true, onGround: true, animT: 0.24 }, 0],
        ['attack', { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, 0.10],
        ['flip', { x: 64, y: 110, facing: -1, moving: false, onGround: true, animT: 0 }, 0],
      ];
      function counts(armor) {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, cs[1], 0.1, null, cs[2], 0, 0, false, 0, look, armor);
        const d = x.getImageData(0, 0, 128, 128).data; let h = 0, y = 0;
        for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; for (const k of hairCols) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { h++; break; } for (const k of helm) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { y++; break; } }
        return { hair: h, helm: y };
      }
      const out = {};
      let cs;
      for (cs of cases) {
        const bare = counts(null), withHelm = counts({ head: {} });
        out[cs[0]] = { bareHair: bare.hair, bareHelm: bare.helm, helmHair: withHelm.hair, helmY: withHelm.helm };
      }
      return JSON.stringify(out);
    })()"""))
    ok_dp = all(v['bareHair'] > 300 and v['helmHair'] == 0 and v['helmY'] > 200 and v['bareHelm'] == 0 for v in dp.values())
    check('B3. drawPlayer: 안전모 표시 시 5프레임(idle·walk2·attack·반전) 전부 머리카락 0픽셀 · 모자만 200+ (헬멧 없을 땐 머리카락 300+)',
          ok_dp, {k: (v['bareHair'], v['helmHair'], v['helmY']) for k, v in dp.items()})

    # ============================================================
    # C. state.equipHidden 기본값 · Engine API
    # ============================================================
    s0 = st()
    check('C1. 새 게임 state.equipHidden 기본값 = { helmet:false, armor:false, pants:false, shoes:false }',
          s0['equipHidden'] == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False}, s0['equipHidden'])
    check('C2. armorVisuals / equipHidden / toggleEquipHidden API 공개', ev("typeof SL.Engine.armorVisuals === 'function' && typeof SL.Engine.equipHidden === 'function' && typeof SL.Engine.toggleEquipHidden === 'function' && typeof SL.Engine.setEquipHidden === 'function'"))

    # ============================================================
    # D. 장비 창 — 눈 모양 토글 버튼 4종 (빈 슬롯에서도 동작)
    # ============================================================
    page.keyboard.press('x'); page.wait_for_timeout(300)
    page.click('#eq-tab-armor'); page.wait_for_timeout(300)
    eyes = json.loads(ev("""(() => { const bs = [...document.querySelectorAll('[data-equip-eye]')]; return JSON.stringify(bs.map(b => ({ key: b.dataset.equipEye, slot: b.dataset.eyeSlot, pressed: b.getAttribute('aria-pressed'), label: b.getAttribute('aria-label'), hasSvg: !!b.querySelector('svg'), off: b.classList.contains('off'), wrapHidden: b.closest('.armor-slot-wrap').classList.contains('is-hidden') }))); })()"""))
    check('D1. 보호구 탭 슬롯 4개 각각에 눈 모양 버튼(data-equip-eye: helmet·armor·pants·shoes · svg 아이콘 · aria-pressed=true)',
          [e['key'] for e in eyes] == ['helmet', 'armor', 'pants', 'shoes'] and all(e['hasSvg'] and e['pressed'] == 'true' and not e['off'] and not e['wrapHidden'] for e in eyes), eyes)
    check('D2. 눈 버튼은 .armor-slot-wrap 안에서 슬롯 버튼과 형제(중첩 button 아님) · 슬롯 4개 유지', ev("document.querySelectorAll('.armor-slot-wrap').length === 4 && document.querySelectorAll('[data-armor-slot]').length === 4 && document.querySelectorAll('button button').length === 0"))
    # 빈 슬롯에서도 토글 상태 유지 + 숨김 시 사선 눈 아이콘 + 흐리게
    page.click('[data-equip-eye="pants"]'); page.wait_for_timeout(200)
    pe = json.loads(ev("""(() => { const b = document.querySelector('[data-equip-eye=\"pants\"]'); const w = b.closest('.armor-slot-wrap'); const svg = b.querySelector('svg').innerHTML; return JSON.stringify({ pressed: b.getAttribute('aria-pressed'), off: b.classList.contains('off'), wrapHidden: w.classList.contains('is-hidden'), label: b.getAttribute('aria-label'), slash: svg !== '' && b.classList.contains('off'), state: SL.Engine.equipHidden(), slot: SL.Engine.getState().player.armor.legs, stored: JSON.parse(localStorage.getItem(SL.CFG.SAVE_KEY) || '{}').equipHidden }); })()"""))
    check('D3. 빈 슬롯에서 눈 클릭 → state.equipHidden.pants=true · off(사선 눈) + is-hidden(흐리게) · aria-pressed=false · 저장(localStorage)',
          pe['pressed'] == 'false' and pe['off'] and pe['wrapHidden'] and pe['state']['pants'] is True and pe['slot'] in (None, ) and pe['stored'] == {'helmet': False, 'armor': False, 'pants': True, 'shoes': False}, pe)
    page.click('[data-equip-eye="pants"]'); page.wait_for_timeout(200)
    pe2 = json.loads(ev("""(() => { const b = document.querySelector('[data-equip-eye=\"pants\"]'); return JSON.stringify({ pressed: b.getAttribute('aria-pressed'), off: b.classList.contains('off'), state: SL.Engine.equipHidden() }); })()"""))
    check('D4. 다시 클릭 → pants=false 복귀 · 아이콘 원복 · 상태 유지', pe2['pressed'] == 'true' and pe2['off'] is False and pe2['state']['pants'] is False, pe2)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(150)

    # ============================================================
    # E. 보호구 4종 장착 → 눈 토글: 스탯 불변 · 인게임 외형 숨김 · 모자 숨김 시 머리카락 복원
    # ============================================================
    ev("""(() => { const E = __SLIME__.Engine; ['helmet','vest','pants','sneakers'].forEach(d => { const a = E.debug.grantArmor(d); E.debug.setEquipArmor(a.uid); }); E.debug.warp('town', 320); })()""")
    page.wait_for_timeout(350)
    ev("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.townHealAcc = 0; E.rt.floats.length = 0; E.rt.fx.length = 0; })()")
    page.wait_for_timeout(200)
    stats0 = json.loads(ev("JSON.stringify((() => { const E = SL.Engine; const s = E.playerStats(); const b = E.armorBonus(); return { hpMax: s.hpMax, armorAddHp: s.armorAddHp, finalAtk: s.finalAtk, atkBase: s.atkBase, moveSpeed: s.moveSpeed, movePct: s.movePct, armorMovePct: s.armorMovePct, critRate: s.critRate, bonus: b }; })())"))
    av0 = json.loads(ev("JSON.stringify(SL.Engine.armorVisuals())"))
    check('E1. 보호구 4종 장착: 장착 상태 4슬롯 · armorVisuals 4/4 표시 · 기준 스탯 기록',
          all(av0.get(k) for k in ('head', 'body', 'legs', 'feet')) and stats0['armorAddHp'] == 60 and abs(stats0['armorMovePct'] - 5) < 1e-9, (stats0['hpMax'], stats0['armorAddHp'], stats0['movePct']))

    page.keyboard.press('x'); page.wait_for_timeout(300)
    page.click('#eq-tab-armor'); page.wait_for_timeout(250)
    # 1) 안전모 숨김
    page.click('[data-equip-eye="helmet"]'); page.wait_for_timeout(220)
    s_after_helm = json.loads(ev("JSON.stringify((() => { const E = SL.Engine; const s = E.playerStats(); const b = E.armorBonus(); return { hpMax: s.hpMax, armorAddHp: s.armorAddHp, finalAtk: s.finalAtk, atkBase: s.atkBase, moveSpeed: s.moveSpeed, movePct: s.movePct, armorMovePct: s.armorMovePct, critRate: s.critRate, bonus: b }; })())"))
    av1 = json.loads(ev("JSON.stringify(SL.Engine.armorVisuals())"))
    check('E2. 안전모 눈 클릭(숨김): state.equipHidden.helmet=true · 장착은 유지 · armorVisuals.head=null(외형만 숨김) · 스탯 완전 불변',
          ev("SL.Engine.equipHidden().helmet") is True and ev("!!SL.Engine.equippedArmor('head')") and av1['head'] is None and all(av1[k] for k in ('body', 'legs', 'feet'))
          and s_after_helm == stats0, (s_after_helm['hpMax'], s_after_helm['armorAddHp'], s_after_helm['movePct']))
    px1 = json.loads(ev("""(() => { const A = SL.Art, R14 = SL.R14, look = SL.Engine.getLook(); const hairCols = R14.look.colors.hair[look.hairColor - 1].map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
      const helm = [[229,184,50],[201,150,26]]; const armor = SL.Engine.armorVisuals();
      const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      A.drawPlayer(x, { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, 0.1, null, 0, 0, 0, false, 0, look, armor);
      const d = x.getImageData(0, 0, 128, 128).data; let h = 0, y = 0, orange = 0, navy = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; for (const k of hairCols) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { h++; break; } for (const k of helm) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { y++; break; } if (d[i] === 240 && d[i+1] === 122 && d[i+2] === 26) orange++; if (d[i] === 63 && d[i+1] === 90 && d[i+2] === 138) navy++; }
      return JSON.stringify({ hair: h, helm: y, orange: orange, navy: navy }); })()"""))
    check('E3. 안전모 숨김 인게임 외형: 머리카락 즉시 복원(300+) · 모자 0 · 조끼·바지 외형 유지(orange 100+ · navy 100+)',
          px1['hair'] > 300 and px1['helm'] == 0 and px1['orange'] > 100 and px1['navy'] > 100, px1)
    # 2) 운동화 숨김 → 일부 숨김 상태 스크린샷 (장비 창)
    page.click('[data-equip-eye="shoes"]'); page.wait_for_timeout(220)
    s_after_shoes = json.loads(ev("JSON.stringify((() => { const E = SL.Engine; const s = E.playerStats(); const b = E.armorBonus(); return { hpMax: s.hpMax, armorAddHp: s.armorAddHp, finalAtk: s.finalAtk, atkBase: s.atkBase, moveSpeed: s.moveSpeed, movePct: s.movePct, armorMovePct: s.armorMovePct, critRate: s.critRate, bonus: b }; })())"))
    av2 = json.loads(ev("JSON.stringify(SL.Engine.armorVisuals())"))
    check('E4. 운동화 눈 클릭(숨김): helmet·shoes 숨김 · armorVisuals.body/legs 유지 · 이동속도(+5%)·HP·ATK 스탯 불변',
          ev("SL.Engine.equipHidden().shoes") is True and av2['feet'] is None and av2['body'] and av2['legs'] and s_after_shoes == stats0, (s_after_shoes['movePct'], s_after_shoes['hpMax']))
    modal_state = json.loads(ev("""(() => { const o = {}; document.querySelectorAll('[data-equip-eye]').forEach(b => { o[b.dataset.equipEye] = { off: b.classList.contains('off'), pressed: b.getAttribute('aria-pressed'), wrapHidden: b.closest('.armor-slot-wrap').classList.contains('is-hidden') }; }); return JSON.stringify(o); })()"""))
    check('E5. 장비 창 일부 숨김 상태: helmet·shoes = off(사선 눈)+흐리게 · armor·pants = 정상 눈 아이콘',
          modal_state['helmet']['off'] and modal_state['shoes']['off'] and modal_state['helmet']['wrapHidden'] and modal_state['shoes']['wrapHidden']
          and not modal_state['armor']['off'] and not modal_state['pants']['off'] and not modal_state['armor']['wrapHidden'], modal_state)
    shot('r14f_equip_eye_toggles')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(250)
    ev("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.townHealAcc = 0; E.rt.floats.length = 0; E.rt.fx.length = 0; })()"); page.wait_for_timeout(180)

    # 3) 안전모 다시 보이기 → 모자만 (머리카락 0) : r14f_helmet_replaces_hair_zoom
    page.keyboard.press('x'); page.wait_for_timeout(280)
    page.click('#eq-tab-armor'); page.wait_for_timeout(220)
    page.click('[data-equip-eye="helmet"]'); page.wait_for_timeout(220)
    page.click('[data-equip-eye="shoes"]'); page.wait_for_timeout(220)   # 운동화도 다시 보이게 → 4종 완전 착용 상태
    av3 = json.loads(ev("JSON.stringify(SL.Engine.armorVisuals())"))
    check('E6. 안전모·운동화 눈 재클릭 → equipHidden 전부 false · armorVisuals 4/4 복귀 · 스탯 불변',
          ev("SL.Engine.equipHidden()") == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False} and all(av3.get(k) for k in ('head', 'body', 'legs', 'feet')), ev("JSON.stringify(SL.Engine.equipHidden())"))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(220)
    ev("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.townHealAcc = 0; E.rt.floats.length = 0; E.rt.fx.length = 0; })()"); page.wait_for_timeout(180)
    px2 = json.loads(ev("""(() => { const A = SL.Art, R14 = SL.R14, look = SL.Engine.getLook(); const hairCols = R14.look.colors.hair[look.hairColor - 1].map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
      const helm = [[255,210,63],[255,224,102],[229,184,50],[201,150,26],[255,242,168]]; const armor = SL.Engine.armorVisuals();
      const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      A.drawPlayer(x, { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, 0.1, null, 0, 0, 0, false, 0, look, armor);
      const d = x.getImageData(0, 0, 128, 128).data; let h = 0, y = 0, orange = 0, navy = 0, white = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; for (const k of hairCols) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { h++; break; } for (const k of helm) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { y++; break; } if (d[i] === 240 && d[i+1] === 122 && d[i+2] === 26) orange++; if (d[i] === 63 && d[i+1] === 90 && d[i+2] === 138) navy++; if (d[i] === 242 && d[i+1] === 242 && d[i+2] === 242) white++; }
      return JSON.stringify({ hair: h, helm: y, orange: orange, navy: navy, shoeWhite: white }); })()"""))
    check('E7. 안전모 표시 + 4종 착용: 머리카락 0픽셀(모자가 대신) · 모자·조끼·바지·운동화 모두 표시',
          px2['hair'] == 0 and px2['helm'] > 200 and px2['orange'] > 100 and px2['navy'] > 100 and px2['shoeWhite'] > 50, px2)
    page.wait_for_timeout(120)
    shot('r14f_helmet_replaces_hair_zoom', clip=zoom_clip())

    # 4) 안전모 숨김 (UI 눈 클릭) → 머리카락 복원 · 스탯 유지 : r14f_helmet_hidden_hair_shown_zoom
    page.keyboard.press('x'); page.wait_for_timeout(280)
    page.click('#eq-tab-armor'); page.wait_for_timeout(220)
    page.click('[data-equip-eye="helmet"]'); page.wait_for_timeout(220)
    s_after_hide2 = json.loads(ev("JSON.stringify((() => { const E = SL.Engine; const s = E.playerStats(); const b = E.armorBonus(); return { hpMax: s.hpMax, armorAddHp: s.armorAddHp, finalAtk: s.finalAtk, atkBase: s.atkBase, moveSpeed: s.moveSpeed, movePct: s.movePct, armorMovePct: s.armorMovePct, critRate: s.critRate, bonus: b }; })())"))
    check('E8. 안전모 숨김 토글 후에도 스탯(최대HP 160 · 추가HP +60 · ATK · 이속 +5% · 보호막) 완전 동일', s_after_hide2 == stats0 and ev("SL.Engine.equipHidden().helmet") is True and ev("!!SL.Engine.equippedArmor('head')"), (s_after_hide2['hpMax'], s_after_hide2['movePct']))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(220)
    ev("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.townHealAcc = 0; E.rt.floats.length = 0; E.rt.fx.length = 0; })()"); page.wait_for_timeout(180)
    px3 = json.loads(ev("""(() => { const A = SL.Art, R14 = SL.R14, look = SL.Engine.getLook(); const hairCols = R14.look.colors.hair[look.hairColor - 1].map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
      const helm = [[229,184,50],[201,150,26]]; const armor = SL.Engine.armorVisuals();
      const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      A.drawPlayer(x, { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, 0.1, null, 0, 0, 0, false, 0, look, armor);
      const d = x.getImageData(0, 0, 128, 128).data; let h = 0, y = 0, orange = 0, navy = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; for (const k of hairCols) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { h++; break; } for (const k of helm) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { y++; break; } if (d[i] === 240 && d[i+1] === 122 && d[i+2] === 26) orange++; if (d[i] === 63 && d[i+1] === 90 && d[i+2] === 138) navy++; }
      return JSON.stringify({ hair: h, helm: y, orange: orange, navy: navy }); })()"""))
    check('E9. 안전모 숨김 후 drawPlayer: 머리카락 복원(300+) · 모자 0 · 조끼/바지 유지', px3['hair'] > 300 and px3['helm'] == 0 and px3['orange'] > 100 and px3['navy'] > 100, px3)
    page.wait_for_timeout(120)
    shot('r14f_helmet_hidden_hair_shown_zoom', clip=zoom_clip())

    # ============================================================
    # F. 보호구 4종 새 33×72 격자 정렬 (idle·walk·attack)
    # ============================================================
    arm = json.loads(ev("""(() => {
      const A = SL.Art, look = A.lookDefaults();
      const cases = [
        { name: 'idle', P: { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0 },
        { name: 'walk1', P: { x: 64, y: 110, facing: 1, moving: true, onGround: true, animT: 0.14 }, t: 0.1, atk: 0 },
        { name: 'walk2', P: { x: 64, y: 110, facing: 1, moving: true, onGround: true, animT: 0.24 }, t: 0.1, atk: 0 },
        { name: 'attack1', P: { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0.20 },
        { name: 'attack2', P: { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0.10 },
        { name: 'flip_idle', P: { x: 64, y: 110, facing: -1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0 },
      ];
      const W = 128, H = 128, SX = 64, FY = 110;
      function pix(P, t, atk, armor) {
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, P, t, null, atk, 0, 0, false, 0, look, armor);
        return x.getImageData(0, 0, W, H).data;
      }
      const out = {};
      for (const cs of cases) {
        const m = A.getUnarmedMotion(cs.P, cs.t, cs.atk, 0);
        const pose = m.poseIdx, bob = m.bob;
        const comp = A.getLookCanvas(pose, look);
        const offX = Math.round(comp.pad + comp.ax) - comp.pad;
        const ay = comp.ay, f = cs.P.facing >= 0 ? 1 : -1;
        const base = pix(cs.P, cs.t, cs.atk, null);
        const res = { pose, bob, offX, ay, pieces: {} };
        for (const piece of ['head', 'body', 'legs', 'feet']) {
          const armed = pix(cs.P, cs.t, cs.atk, { [piece]: {} });
          const pts = [];
          for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
            const i = (yy * W + xx) * 4;
            if (base[i] !== armed[i] || base[i + 1] !== armed[i + 1] || base[i + 2] !== armed[i + 2] || base[i + 3] !== armed[i + 3]) {
              const px = (xx - SX) * f + offX;
              pts.push([px, yy - FY + ay - bob, base[i + 3] > 16]);
            }
          }
          let minx = 999, maxx = -999, miny = 999, maxy = -999, outside = 0;
          for (const [px, py, insil] of pts) {
            if (px < minx) minx = px; if (px > maxx) maxx = px; if (py < miny) miny = py; if (py > maxy) maxy = py;
            if (!insil) outside++;
          }
          res.pieces[piece] = { n: pts.length, minx, maxx, miny, maxy, outside };
        }
        out[cs.name] = res;
      }
      return JSON.stringify(out);
    })()"""))
    ok_arm = True; det = {}
    for nm, r in arm.items():
        P = r['pieces']; det[nm] = {k: (v['n'], v['miny'], v['maxy'], v['outside']) for k, v in P.items()}
        # 조끼: 몸통 rows 33~51 · 바지: 50~64 · 운동화: 66~74 · 헬멧: -8~20(머리카락 제거 포함)
        if not (P['body']['n'] > 150 and 33 <= P['body']['miny'] and P['body']['maxy'] <= 51): ok_arm = False
        if not (P['legs']['n'] > 150 and 50 <= P['legs']['miny'] and P['legs']['maxy'] <= 64 and P['legs']['outside'] <= 2): ok_arm = False
        if not (P['feet']['n'] > 80 and 66 <= P['feet']['miny'] and P['feet']['maxy'] <= 74): ok_arm = False
        if not (P['head']['n'] > 500 and -8 <= P['head']['miny'] and P['head']['maxy'] <= 20): ok_arm = False
    check('F1. 보호구 4종(헬멧·조끼·바지·운동화)이 6프레임(idle·walk2·attack2·반전)에서 새 33×72 격자 부위 대역에 정렬 — 바지 실루엣 밖 0~2px',
          ok_arm, det)
    # 헬멧 폭·조끼 폭이 과하지 않음: 헬멧 x 폭 ≤ 36 (brim 34 + 여유), 조끼 폭 11~15
    widths_ok = all((arm[k]['pieces']['body']['maxx'] - arm[k]['pieces']['body']['minx'] + 1) in range(11, 17) for k in ('idle', 'walk1', 'attack1')) \
        and all((arm[k]['pieces']['legs']['maxx'] - arm[k]['pieces']['legs']['minx'] + 1) <= 34 for k in ('idle', 'attack1'))
    check('F2. 조끼 폭 11~16px(몸통 실루엣) · 바지 폭 ≤ 34px(양다리 포함) — 과하게 넓지 않음', widths_ok,
          {k: (arm[k]['pieces']['body']['maxx'] - arm[k]['pieces']['body']['minx'] + 1, arm[k]['pieces']['legs']['maxx'] - arm[k]['pieces']['legs']['minx'] + 1) for k in ('idle', 'walk1', 'attack1')})

    # ============================================================
    # G. 원형 보호막 (footY-36 · r 43~44)
    # ============================================================
    ev("(() => { const P = SL.Engine.P; P.shieldUntil = Date.now() + 6000; })()")
    page.wait_for_timeout(250)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)); return { g, sx, footY: Math.round(E.P.y), active: E.shieldActive() }; })())"))
    g = bub['g']
    top_y = bub['footY'] - 72; bot_y = bub['footY']
    covers = (g['cy'] - g['r']) <= top_y - 4 and (g['cy'] + g['r']) >= bot_y + 4
    centered = abs(g['cy'] - (bub['footY'] - 36)) <= 1 and g['cx'] == bub['sx']
    check('G1. 보호막 = 정원 · 중심 = 72px 몸통 정중앙(footY-36) · 반지름 43~44 가 머리 끝(-72)~발 끝(0)을 여유 4px+ 덮음',
          centered and covers and 43 <= g['r'] <= 44, bub)
    ring = json.loads(ev("""(async () => {
      const c = document.getElementById('game'), x = c.getContext('2d'); const E = SL.Engine;
      const raf = () => new Promise(r => requestAnimationFrame(r));
      E.P.shieldUntil = 0; await raf(); await raf();
      const off = x.getImageData(0, 0, c.width, c.height).data.slice();
      E.P.shieldUntil = Date.now() + 9000; await raf(); await raf();
      const d = x.getImageData(0, 0, c.width, c.height).data;
      const W = c.width, H = c.height;
      let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1, n = 0;
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
        const i = (yy * W + xx) * 4;
        const dd = Math.abs(d[i] - off[i]) + Math.abs(d[i + 1] - off[i + 1]) + Math.abs(d[i + 2] - off[i + 2]);
        if (dd > 8 && d[i + 2] > d[i] + 12) { n++; if (xx < minx) minx = xx; if (xx > maxx) maxx = xx; if (yy < miny) miny = yy; if (yy > maxy) maxy = yy; }
      }
      const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)), footY = Math.round(E.P.y);
      return JSON.stringify({ n, minx, maxx, miny, maxy, sx, footY });
    })()"""))
    rw = ring['maxx'] - ring['minx'] + 1; rh = ring['maxy'] - ring['miny'] + 1
    rcx = (ring['minx'] + ring['maxx']) / 2; rcy = (ring['miny'] + ring['maxy']) / 2
    check('G2. 실제 캔버스 픽셀 diff: 그려진 보호막 바운딩 박스 = 정원(가로≈세로 84~92px) · 중심≈(플레이어 x, footY-36)',
          ring['n'] > 300 and abs(rw - rh) <= 5 and 84 <= rw <= 92 and abs(rcx - ring['sx']) <= 2.5 and abs(rcy - (ring['footY'] - 36)) <= 2.5,
          {'bbox_w': rw, 'bbox_h': rh, 'center': (rcx, rcy), 'expect': (ring['sx'], ring['footY'] - 36), 'n': ring['n'], 'miny': ring['miny'], 'maxy': ring['maxy']})
    ev("SL.Engine.P.shieldUntil = 0"); page.wait_for_timeout(150)
    check('G3. 보호막 비활성 시 shieldActive false', ev("SL.Engine.shieldActive()") is False)

    # ============================================================
    # H. handSocket 무기 독립 모션 — 새 33×72 손 좌표
    # ============================================================
    sock = json.loads(ev("""(() => {
      const A = SL.Art;
      const P = { x: 32, y: 54, facing: 1, moving: false, onGround: true, animT: 0 };
      const W1 = Object.assign({}, P, { moving: true, animT: 0.14 });
      const W0 = Object.assign({}, P, { moving: true, animT: 0.24 });
      const W2 = Object.assign({}, P, { moving: true, animT: 0.36 });
      const FL = Object.assign({}, P, { facing: -1 });
      const AIR = Object.assign({}, P, { onGround: false });
      const idle = A.getHandSocket(P, 1.0, 0, 0);
      const walk1 = A.getHandSocket(W1, 1.0, 0, 0);
      const walk0 = A.getHandSocket(W0, 1.0, 0, 0);
      const walk2 = A.getHandSocket(W2, 1.0, 0, 0);
      const atkA = A.getHandSocket(P, 1.0, 0.20, 0);
      const atkB = A.getHandSocket(P, 1.0, 0.10, 0);
      const skl = A.getHandSocket(P, 1.0, 0, 0.40);
      const flip = A.getHandSocket(FL, 1.0, 0, 0);
      const air = A.getHandSocket(AIR, 1.0, 0, 0);
      return JSON.stringify({ idle, walk1, walk0, walk2, atkA, atkB, skl, flip, air });
    })()"""))
    idle, walk1, walk0, walk2 = sock['idle'], sock['walk1'], sock['walk0'], sock['walk2']
    atkA, atkB, skl, flip, air = sock['atkA'], sock['atkB'], sock['skl'], sock['flip'], sock['air']
    check('H1. handSocket: 대기 pose 0 · 손 (10.7, -23+bob) · angle≈-0.85 · len 20 (72px 격자)',
          idle['motion'] == 'idle' and idle['pose'] == 0 and abs(idle['x'] - 10.7) < 1e-9 and -24.5 <= idle['y'] <= -22.5
          and abs(idle['angle'] - (-0.85 + math.sin(2.0) * 0.04)) < 1e-6 and idle['len'] == 20, idle)
    check('H2. 걷기: pose 1↔2 · 손 x 15.8/17.0 · 각도 -0.99/-0.85/-0.73 · len 20',
          walk1['motion'] == 'walk' and walk0['motion'] == 'walk' and walk2['motion'] == 'walk'
          and abs(walk1['angle'] - (-0.99)) < 1e-9 and abs(walk0['angle'] - (-0.85)) < 1e-9 and abs(walk2['angle'] - (-0.73)) < 1e-9
          and {round(walk1['x'], 1), round(walk0['x'], 1)} == {15.8, 17.0} and walk1['len'] == 20, [(walk1['pose'], walk1['x']), (walk0['pose'], walk0['x'])])
    check('H3. 공격(휘두르기): pose 3 · 손 (29.2, -37.5) · len 21→26 · 프레임 회전 Δ>1 rad',
          atkA['motion'] == 'attack' and atkB['motion'] == 'attack' and atkA['pose'] == 3 and atkB['pose'] == 3
          and abs(atkA['x'] - 29.2) < 1e-9 and abs(atkA['y'] - (-37.5)) < 1e-9 and atkA['len'] == 21 and atkB['len'] == 26
          and abs(atkB['angle'] - atkA['angle']) > 1.0, (round(atkA['angle'], 3), round(atkB['angle'], 3), atkA['len'], atkB['len']))
    check('H4. 스킬·점프·좌우 반전: skill glow len 22 · jump len 20 · facing -1 → x 부호 반전',
          skl['motion'] == 'skill' and skl['glow'] is True and skl['len'] == 22 and air['motion'] == 'jump' and air['len'] == 20
          and abs(air['angle'] - (-1.2)) < 1e-9 and abs(flip['x'] + idle['x']) < 1e-9 and flip['facing'] == -1, (skl['len'], air['len']))
    tr = json.loads(ev("""(() => {
      const A = SL.Art, look = A.lookDefaults();
      function draw(weapon, override, P, t, atk, skl) {
        A.setWeaponOverride(override || null);
        const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, P, t, weapon, atk || 0, skl || 0, 0, false, 0, look, null);
        const r = A.getWeaponTrace(); A.setWeaponOverride(null);
        return r ? { defId: r.defId, renderer: r.renderer, socket: r.socket, from: r.from, to: r.to } : null;
      }
      const P = { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 };
      const Pw = Object.assign({}, P, { moving: true, animT: 0.14 });
      const sIdle = draw({ defId: 'STICK' }, null, P, 1.0, 0, 0);
      const fIdle = draw(null, 'TEST_GLAIVE', P, 1.0, 0, 0);
      const sAtk = draw({ defId: 'STICK' }, null, P, 1.0, 0.10, 0);
      const fAtk2 = draw(null, 'TEST_GLAIVE', P, 1.0, 0.20, 0);
      const sWalk = draw({ defId: 'STICK' }, null, Pw, 1.0, 0, 0);
      let stickCalls = 0; const orig = A.drawStickLine; A.drawStickLine = function () { stickCalls++; return orig.apply(this, arguments); };
      draw({ defId: 'STICK' }, null, P, 1.0, 0, 0);
      A.drawStickLine = orig;
      return JSON.stringify({ sIdle, fIdle, sAtk, fAtk2, sWalk, stickCalls, expIdle: A.getHandSocket(P, 1.0, 0, 0), expAtk: A.getHandSocket(P, 1.0, 0.10, 0), stickArt: A.STICK_ART });
    })()"""))
    e0 = tr['expIdle']; e1 = tr['expAtk']
    exp_tx = 64 + e0['x'] + math.cos(e0['angle']) * e0['len']; exp_ty = 110 + e0['y'] + math.sin(e0['angle']) * e0['len']
    check('H5. 장착 막대기: 기본 렌더러(default-stick) · 손 소켓 (64+x, 110+y) → tip = 소켓+len(cosθ,sinθ) · drawStickLine 사용 · 3톤 팔레트 유지',
          tr['sIdle']['defId'] == 'STICK' and tr['sIdle']['renderer'] == 'default-stick' and tr['stickCalls'] > 0
          and abs(tr['sIdle']['from']['x'] - (64 + e0['x'])) < 1e-6 and abs(tr['sIdle']['from']['y'] - (110 + e0['y'])) < 1e-6
          and abs(tr['sIdle']['to']['x'] - exp_tx) < 1e-6 and abs(tr['sIdle']['to']['y'] - exp_ty) < 1e-6
          and tr['stickArt']['outline'] == '#33200f' and tr['stickArt']['body'] == '#a86a34' and tr['stickArt']['hi'] == '#c98b4a', (tr['sIdle']['to'], exp_tx, exp_ty))
    check('H6. 가상 무기 ID도 같은 소켓: idle·walk 완전 일치 · 공격 0.10 vs 0.20 회전(Δ>1 rad, tip 이동 >10px)',
          tr['fIdle']['renderer'] == 'default-stick' and tr['fIdle']['from'] == tr['sIdle']['from'] and tr['fIdle']['to'] == tr['sIdle']['to']
          and abs(tr['fAtk2']['socket']['angle'] - tr['sAtk']['socket']['angle']) > 1.0
          and abs(tr['fAtk2']['to']['x'] - tr['sAtk']['to']['x']) + abs(tr['fAtk2']['to']['y'] - tr['sAtk']['to']['y']) > 10, tr['sAtk']['socket'])
    # 라이브 프레임: 장착 막대기(또는 빈손)가 같은 프레임 handSocket에 부착
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(320)
    had_w = ev("__SLIME__.Engine.getState().player.equippedUid")
    ev("(() => { const E = SL.Engine; E.debug.grantItem ? 0 : 0; })()")
    ev("SL.Art.setWeaponOverride('TEST_GLAIVE')"); page.wait_for_timeout(180)
    t1 = json.loads(ev("JSON.stringify(SL.Art.getWeaponTrace())"))
    live_sock = json.loads(ev("JSON.stringify(SL.Art.getHandSocket(SL.Engine.P, SL.Art.getWeaponTrace().t, SL.Engine.P.attackAnim, SL.Engine.P.skillAnim))"))
    check('H7. 라이브 프레임: 가상 무기(TEST_GLAIVE)가 같은 프레임 handSocket 에 부착 (소켓 x·y·angle 일치)',
          t1 and t1['defId'] == 'TEST_GLAIVE' and t1['renderer'] == 'default-stick' and t1['from'] is not None
          and abs(t1['socket']['x'] - live_sock['x']) < 1e-6 and abs(t1['socket']['y'] - live_sock['y']) < 1e-6 and abs(t1['socket']['angle'] - live_sock['angle']) < 1e-6,
          (t1 and t1['socket'], live_sock))
    ev("SL.Art.setWeaponOverride(null)"); page.wait_for_timeout(120)

    # ============================================================
    # I. 저장/로드 호환 — equipHidden 유지 · 예전 세이브 기본값 false
    # ============================================================
    ev("(() => { const E = SL.Engine; E.setEquipHidden('helmet', true); E.setEquipHidden('pants', true); })()")
    stored = json.loads(ev("JSON.stringify(JSON.parse(localStorage.getItem(SL.CFG.SAVE_KEY) || '{}').equipHidden)"))
    page.reload(wait_until='load'); page.wait_for_timeout(900)
    page.click('#btn-continue'); page.wait_for_timeout(600)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)
    after = json.loads(ev("JSON.stringify((() => { const E = SL.Engine; const av = E.armorVisuals(); return { hid: E.equipHidden(), head: !!av.head, body: !!av.body, legs: !!av.legs, feet: !!av.feet, eq: Object.keys(E.equippedArmors()).filter(k => !!E.equippedArmors()[k]) }; })())"))
    check('I1. 장비 눈 토글 상태 저장·복원: helmet·pants=true 저장 → 새로고침 [이어하기] 후에도 동일 · armorVisuals.head/legs=null · 장착 4슬롯 유지',
          stored == {'helmet': True, 'armor': False, 'pants': True, 'shoes': False} and after['hid'] == {'helmet': True, 'armor': False, 'pants': True, 'shoes': False}
          and after['head'] is False and after['legs'] is False and after['body'] is True and after['feet'] is True and len(after['eq']) == 4, after)
    # 예전 세이브(equipHidden 없음) 호환
    old = json.loads(ev("""(() => { const k = SL.CFG.SAVE_KEY; const s = JSON.parse(localStorage.getItem(k)); delete s.equipHidden; localStorage.setItem(k, JSON.stringify(s));
      const E = SL.Engine; E.loadGame(); const av = E.armorVisuals();
      return JSON.stringify({ hid: E.equipHidden(), vis: ['head','body','legs','feet'].filter(k => !!av[k]) }); })()"""))
    check('I2. 예전 세이브(equipHidden 없음) 호환: 로드 시 기본값 전부 false(보임) · armorVisuals 4/4',
          old['hid'] == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False} and len(old['vis']) == 4, old)

    # ============================================================
    # J. 대표 스크린샷 — 원본 격자 베이스 + 커마 확대 (장비 없는 맨몸, 기본 외형)
    # ============================================================
    ev("""(() => { const E = SL.Engine; ['head','body','legs','feet'].forEach(sl => E.unequipArmor(sl)); E.setLook({eyes:1,nose:1,mouth:2,hair:1,eyeColor:2,browColor:2,lipColor:1,hairColor:3}); E.debug.warp('town', 320); })()""")
    page.wait_for_timeout(400)
    ev("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.townHealAcc = 0; E.rt.floats.length = 0; E.rt.fx.length = 0; const P = E.P; P.facing = 1; })()")
    page.wait_for_timeout(220)
    shot('r14f_true_base_player', clip=None)
    shot('r14f_true_base_player_zoom', clip=zoom_clip())

    # ============================================================
    # K. 콘솔·요청
    # ============================================================
    bad = [s for s in statuses if s[0] >= 400]
    check('K1. 콘솔 에러 0', len(errors) == 0, errors[:4])
    check('K2. 실패 요청 0 (requestfailed 0 · HTTP 4xx/5xx 0)', len(fails) == 0 and len(bad) == 0, (fails[:3], bad[:3]))
    check('K3. 대표 스크린샷 4장 저장', all(os.path.isfile(f'{SHOTS}/{n}.png') and os.path.getsize(f'{SHOTS}/{n}.png') > 6000 for n in SHOT_NAMES),
          {n: (os.path.getsize(f'{SHOTS}/{n}.png') if os.path.isfile(f'{SHOTS}/{n}.png') else 0) for n in SHOT_NAMES})
    b.close()

pass_n = sum(1 for _, ok, _ in results if ok)
print(f'\n==== ROUND 14f RESULT: {pass_n} / {len(results)} PASS ====')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round14f.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': ok, 'extra': e} for n, ok, e in results], f, ensure_ascii=False, indent=1)
sys.exit(0 if pass_n == len(results) else 1)
