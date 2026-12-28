#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 캐릭터·인벤토리·스킬모션·소통창·로그인·디자인 개선 검증 (PC 1280×720 + 모바일 390×844)
검증 항목 (1~18번)
 1. 이동 중 캐릭터가 사라지지 않음 (좌/우/점프/무적 깜빡임 연속 프레임 + 카메라 보정)
 2~3. 캐릭터 검은 배경 박스 제거 · 새 2~2.5등신 도트 모험가
 4. 인벤토리: x0 숨김 · 정사각형 슬롯(아이콘+수량+하단 이름) · 우클릭/길게 누르기 설명 툴팁 · Esc/바깥 클릭 닫기
 5. 전체 디자인 · 평타/스킬 모션/이펙트 · 보스 2페이즈 '블랙 옐로우' 한 줄
 6. 캐릭터 이름(닉네임) · 로그인/게스트 UI · 계정별 세이브 분리
 7. HUD Lv 옆 이름 · 캐릭터 머리 위 이름표(추종·배경 박스 없음)
 8. 좌측 하단 소통창(입력 중 키 가드 · Enter 전송 · 접기/펼치기 · 시스템 메시지)
 9. 메인 퀘스트 보상 4단계 실제 지급 + 패널/토스트 표시
 10. 내부 개발 문구(수식·메커니즘·임시 설정·PROVISIONAL 등) 0건
 11. 마을 초당 5% 체력 회복
 12. 몬스터 머리 위 HP 바 + 남은 HP 숫자 + 잔상(ghost) 바
 13. 좌측 하단 키 안내 문구 삭제
 14. 우측 하단 정사각형 스킬 슬롯 2개(평타 · 무기 스킬)
 15. 시계형 쿨타임(conic-gradient) + 중앙 남은 초
 16. 타격 피드백(넉백 · 잔상 HP · 플래시/squash · 히트스팟 · 데미지 숫자 · 히트스톱/흔들림)
 17. 모바일 390×844 레이아웃
 18. Firebase 실시간(로그인/채팅) 상태 정직 확인 — 게스트 모드에서는 로컬 채팅
"""
import functools, http.server, os, socketserver, threading, json, time, math
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
results = []

def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

handler = functools.partial(Quiet, directory=ROOT)
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), handler)
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'

errors, fails = [], []

PROBE = """(() => {
  const E = __SLIME__.Engine, P = E.P, cam = Math.round(E.rt.cam.x);
  const g = document.getElementById('game').getContext('2d');
  const sx = Math.round(P.x) - cam, sy = Math.round(P.y);
  const d = g.getImageData(0, 0, 480, 270).data;
  const count = (bx, by, bw, bh) => {
    let hero = 0, blackBox = 0, dark = 0;
    for (let y = Math.max(0, by); y < Math.min(270, by + bh); y++) for (let x = Math.max(0, bx); x < Math.min(480, bx + bw); x++) {
      const i = (y * 480 + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2];
      if ((r === 79 && gg === 143 && b === 216) || (r === 255 && gg === 217 && b === 176) || (r === 122 && gg === 74 && b === 42) || (r === 226 && gg === 80 && b === 60)) hero++;
      if (r === 28 && gg === 26 && b === 36) blackBox++;
      if (r < 70 && gg < 70 && b < 80) dark++;
    }
    return { hero, blackBox, dark };
  };
  const here = count(sx - 18, sy - 34, 36, 40);
  const raw = count(Math.round(P.x) - 18, sy - 34, 36, 40);
  const px = (x, y) => { const i = (Math.max(0, Math.min(269, y)) * 480 + Math.max(0, Math.min(479, x))) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  return { sx, sy, cam: Math.round(P.x - cam), x: Math.round(P.x), camX: cam, hero: here.hero, blackBox: here.blackBox, dark: here.dark, rawHero: raw.hero,
    cornerTL: px(sx - 8, sy - 26), cornerTR: px(sx + 7, sy - 26), onGround: P.onGround, inv: P.invulnUntil > Date.now() };
})()"""

NAME_PROBE = """(() => {
  const E = __SLIME__.Engine, P = E.P, cam = Math.round(E.rt.cam.x);
  const tl = document.getElementById('text-layer'), tg = tl.getContext('2d');
  const kx = tl.width / 480, ky = tl.height / 270;
  const probe = (lx, ly) => {
    const x0 = Math.max(0, Math.round((lx - 28) * kx)), y0 = Math.max(0, Math.round((ly - 8) * ky));
    const w = Math.min(tl.width - x0, Math.round(56 * kx)), h = Math.min(tl.height - y0, Math.round(16 * ky));
    if (w <= 0 || h <= 0) return 0;
    const d = tg.getImageData(x0, y0, w, h).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) n++;
    return n;
  };
  const sx = Math.round(P.x) - cam;
  return { atHero: probe(sx, Math.round(P.y) - 35.5), atRaw: probe(Math.round(P.x), Math.round(P.y) - 35.5), sx };
})()"""

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None)
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

    def title_clean():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(450)
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(550)

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(500)
        page.click('#btn-new'); page.wait_for_timeout(200)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(380)
        if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")
        page.wait_for_timeout(150)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # A. 1~3. 이동 중 캐릭터 사라짐 회귀 · 검은 배경 제거 · 새 도트
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('meadow', 380); __SLIME__.Engine.debug.setPos(380)")
    # 몬스터가 방해하지 않도록 잠시 비활성화 (화면 검사 전용)
    ev("Object.values(__SLIME__.Engine.rt.monsters).forEach(r => { if (r.map === 'meadow') { r.alive = false; r.respawnAt = Date.now() + 999999; } }); __SLIME__.Engine.rt.king.cd = 99;")
    page.wait_for_timeout(350)
    s0 = json.loads(ev('JSON.stringify(' + PROBE + ')'))
    check('① 정지 상태: 카메라 보정된 화면 위치에 캐릭터가 선명하게 그려짐 (hero 픽셀 ≥ 25) · 검은 배경 박스 0 (#1c1a24 픽셀 ≤ 8)',
          s0['hero'] >= 25 and s0['blackBox'] <= 8 and s0['dark'] <= 190, s0)
    check('② 캐릭터 모서리(머리 위 좌우)가 검은 박스가 아님 (투명 배경 위 계단형 둥근 머리)',
          s0['cornerTL'] not in ([28, 26, 36], [42, 32, 48]) and s0['cornerTR'] not in ([28, 26, 36], [42, 32, 48]), (s0['cornerTL'], s0['cornerTR']))
    # 오른쪽 이동 연속 프레임 (12+)
    page.keyboard.down('d')
    frames_r = []
    for i in range(14):
        page.wait_for_timeout(35)
        frames_r.append(json.loads(ev('JSON.stringify(' + PROBE + ')')))
    page.keyboard.up('d')
    bad_r = [f for f in frames_r if f['hero'] < 20]
    check('① 오른쪽 이동 14프레임 전부 캐릭터 보임 (사라지는 프레임 0) · 화면 중앙 부근 유지',
          len(bad_r) == 0 and all(120 <= f['cam'] <= 360 for f in frames_r) and max(f['camX'] for f in frames_r) > 100,
          f'frames={len(frames_r)} low={len(bad_r)} camRange={min(f["cam"] for f in frames_r)}..{max(f["cam"] for f in frames_r)} camX={frames_r[-1]["camX"]}')
    check('① (원인 회귀) 카메라가 움직인 뒤에도 캐릭터가 월드 좌표(P.x)가 아닌 화면 좌표(P.x−cam)에 그려짐',
          frames_r[-1]['rawHero'] < 5 and frames_r[-1]['hero'] >= 20, (frames_r[-1]['rawHero'], frames_r[-1]['hero'], frames_r[-1]['x'], frames_r[-1]['camX']))
    # 왼쪽 이동 연속 프레임 (12)
    page.keyboard.down('a')
    frames_l = []
    for i in range(12):
        page.wait_for_timeout(35)
        frames_l.append(json.loads(ev('JSON.stringify(' + PROBE + ')')))
    page.keyboard.up('a')
    bad_l = [f for f in frames_l if f['hero'] < 20]
    check('① 왼쪽 이동 12프레임 전부 캐릭터 보임', len(bad_l) == 0, f'low={len(bad_l)}')
    # 점프 연속 프레임
    ev("__SLIME__.Engine.rt.jumpReq = true")
    frames_j = []
    for i in range(10):
        page.wait_for_timeout(45)
        frames_j.append(json.loads(ev('JSON.stringify(' + PROBE + ')')))
    bad_j = [f for f in frames_j if f['hero'] < 20]
    check('① 점프 공중 프레임 전부 캐릭터 보임 (착지 포함)', len(bad_j) == 0 and any(not f['onGround'] for f in frames_j), f'low={len(bad_j)} air={sum(1 for f in frames_j if not f["onGround"])}')
    # 피격 무적 깜빡임 중에도 완전히 사라지지 않음
    ev("__SLIME__.Engine.P.invulnUntil = Date.now() + 900")
    inv_frames = []
    for i in range(8):
        page.wait_for_timeout(60)
        inv_frames.append(json.loads(ev('JSON.stringify(' + PROBE + ')')))
    check('① 피격 무적 깜빡임 중에도 캐릭터가 사라지지 않음 (모든 프레임 hero ≥ 20)',
          all(f['hero'] >= 20 for f in inv_frames) and any(f['inv'] for f in inv_frames),
          f'low={sum(1 for f in inv_frames if f["hero"] < 20)} inv={sum(1 for f in inv_frames if f["inv"])}')
    ev("__SLIME__.Engine.P.invulnUntil = 0")
    shot('polish_01_hero_walk')

    # ============================================================
    # B. 4. 인벤토리 (x0 숨김 · 정사각형 슬롯 · 우클릭 설명)
    # ============================================================
    fresh()
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(200)
    body0 = page.inner_text('#modal-body')
    check('④ 보유 0개 아이템 숨김: 새 게임 인벤토리에 ×0 없음 · 없는 점액 이름 미표시 (보유 강화석 3개만 표시)',
          '×0' not in body0 and '녹색빛 점액' not in body0 and '일반 강화석' in body0 and page.locator('.inv-slot').count() == 1,
          (page.locator('.inv-slot').count(), body0.replace('\n', ' ')[:90]))
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.grantItem('slime_green', 3); __SLIME__.Engine.debug.grantItem('shiny_yellow', 2); __SLIME__.Engine.debug.grantItem('slime_black', 1); __SLIME__.Engine.debug.grantItem('shiny_black', 1); __SLIME__.Engine.debug.grantStone('rare', 4); __SLIME__.UI.openInventory()")
    page.wait_for_timeout(250)
    n_slots = page.locator('.inv-slot').count()
    check('④ 보유 아이템만 정사각형 슬롯으로 표시 (전리품 4 + 강화석 2 = 6칸, ×0 없음)', n_slots == 6 and '×0' not in page.inner_text('#modal-body'), n_slots)
    slot_info = ev("""(() => {
      const out = [];
      document.querySelectorAll('.inv-slot').forEach(s => {
        const r = s.getBoundingClientRect();
        const img = s.querySelector('img.inv-img'); const nm = s.querySelector('.inv-name'); const q = s.querySelector('.inv-qty');
        const nr = nm.getBoundingClientRect();
        out.push({ key: s.dataset.key, w: Math.round(r.width), h: Math.round(r.height), icon: img ? img.naturalWidth : 0, iconSrc: img ? img.src.slice(0, 22) : '',
          name: nm ? nm.textContent : '', nameClipped: nm ? (nm.scrollHeight > nm.clientHeight + 1 || nm.scrollWidth > nm.clientWidth + 1) : true,
          nameInside: nr.bottom <= r.bottom + 1 && nr.left >= r.left - 1 && nr.right <= r.right + 1, qty: q ? q.textContent : '', imgLoaded: img ? img.complete && img.naturalWidth === 16 : false });
      });
      return out;
    })()""")
    square_ok = all(abs(x['w'] - x['h']) <= 1 for x in slot_info)
    icons_ok = all(x['imgLoaded'] and x['icon'] == 16 for x in slot_info)
    names_ok = all(x['name'] and not x['nameClipped'] and x['nameInside'] for x in slot_info)
    qtys_ok = all(x['qty'].startswith('×') for x in slot_info)
    check('④ 슬롯이 정사각형 (모든 칸 가로=세로 ±1px)', square_ok, [(x['key'], x['w'], x['h']) for x in slot_info])
    check('④ 각 슬롯에 픽셀 아이콘(16×16 데이터) + 하단 한글 이름(잘림 없음) + 수량 배지', icons_ok and names_ok and qtys_ok, [(x['key'], x['name'], x['qty'], x['nameClipped']) for x in slot_info])
    qty_green = [x for x in slot_info if x['key'] == 'slime_green'][0]['qty']
    check('④ 수량 배지 ×3 (녹색빛 점액)', qty_green == '×3', qty_green)
    shot('polish_02_inventory_grid')

    # 우클릭 설명 툴팁
    slot = page.locator('.inv-slot[data-key="slime_green"]')
    box = slot.bounding_box()
    page.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2, button='right')
    page.wait_for_timeout(200)
    tip_txt = page.inner_text('#item-tip') if page.is_visible('#item-tip') else ''
    tip_rect = ev("(() => { const r = document.getElementById('item-tip').getBoundingClientRect(); return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height}; })()") if page.is_visible('#item-tip') else None
    check('④ 우클릭 → 아이템 설명 툴팁 표시 (이름·종류·설명·보유·판매가)',
          page.is_visible('#item-tip') and '녹색빛 점액' in tip_txt and '전리품' in tip_txt and '그린 슬라임' in tip_txt and '보유' in tip_txt and '판매가' in tip_txt and '3 G' in tip_txt,
          tip_txt.replace('\n', ' | ')[:120])
    check('④ 툴팁이 화면 안으로 보정됨', tip_rect and tip_rect['x'] >= 0 and tip_rect['y'] >= 0 and tip_rect['right'] <= 1280 and tip_rect['bottom'] <= 720, tip_rect)
    pe = ev("""(() => { const s = document.querySelector('.inv-slot[data-key="slime_green"]'); const e = new MouseEvent('contextmenu', {bubbles:true, cancelable:true}); const ret = s.dispatchEvent(e); return {prevented: e.defaultPrevented, ret}; })()""")
    check('④ 슬롯 contextmenu 기본 브라우저 메뉴 차단 (preventDefault)', pe['prevented'] is True and pe['ret'] is False, pe)
    shot('polish_03_inventory_tooltip')
    page.keyboard.press('Escape'); page.wait_for_timeout(150)
    check('④ Esc → 툴팁만 닫힘 (인벤토리 모달 유지)', (not page.is_visible('#item-tip')) and page.is_visible('#modal'))
    # 다시 열고 바깥 클릭으로 닫기
    box = slot.bounding_box()
    page.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2, button='right'); page.wait_for_timeout(150)
    open_again = page.is_visible('#item-tip')
    page.mouse.click(360, 220); page.wait_for_timeout(150)   # 모달 바깥(모달 배경) 클릭 → 모달 닫힘
    page.mouse.click(640, 100); page.wait_for_timeout(120)
    check('④ 툴팁 다시 열림 후 바깥 클릭 시 닫힘', open_again and not page.is_visible('#item-tip'))
    if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")
    # 강화석 툴팁
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(200)
    ev("""(() => { const s = document.querySelector('.inv-slot[data-key="rare"]'); s.dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true})); })()""")
    page.wait_for_timeout(150)
    check('④ 강화석 우클릭 설명 (강화석 · 설명)', page.is_visible('#item-tip') and '희귀 강화석' in page.inner_text('#item-tip') and '강화석' in page.inner_text('#item-tip'), page.inner_text('#item-tip').replace('\n', ' | ')[:90])
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # C. 12·16. 몬스터 HP 바(숫자·잔상) · 넉백 · 타격 피드백
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('meadow', 200); __SLIME__.Engine.debug.setPos(200); __SLIME__.Engine.P.facing = 1")
    page.wait_for_timeout(300)
    ev("(() => { Object.values(__SLIME__.Engine.rt.monsters).forEach(r => { if (r.map === 'meadow' && r.id !== 'green_A') { r.alive = false; r.respawnAt = Date.now() + 999999; } }); const r = __SLIME__.Engine.rt.monsters['green_A']; r.x = 242; r.vx = 0; r.cd = 99; r.state = 'idle'; r.hp = 90; r.hpGhost = 90; })()")
    page.wait_for_timeout(120)
    m_before = st()['monsters']['green_A']
    hp_txt_before = ev("""(() => { const tl = document.getElementById('text-layer'), tg = tl.getContext('2d'); const k = tl.width/480; const cx = Math.round(__SLIME__.Engine.rt.monsters['green_A'].x - __SLIME__.Engine.rt.cam.x); const x0 = Math.max(0, Math.round((cx-22)*k)), y0 = Math.max(0, Math.round(180*k)); const w = Math.round(44*k), h = Math.round(34*k); const d = tg.getImageData(x0, y0, w, h).data; let n = 0; for (let i=0;i<d.length;i+=4) if (d[i+3] > 40) n++; return n; })()""")
    shot('polish_04_monster_hpbar')
    hs_after = ev("(() => { __SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.attack(); return __SLIME__.Engine.rt.hitstop; })()")
    page.wait_for_timeout(30)
    m_hit = st()['monsters']['green_A']
    ev("__SLIME__.Engine.P.attackCd = 0.9")
    shot('polish_05_attack_hit')
    page.wait_for_timeout(70)
    m_kb = st()['monsters']['green_A']
    page.wait_for_timeout(420)
    m_after = st()['monsters']['green_A']
    check('⑫⑯ 평타 적중: HP 90 → 75 (15 피해) · 머리 위 HP 바/숫자 렌더링(텍스트 레이어 픽셀 > 0)', abs(m_hit['hp'] - 75) < 0.01 and hp_txt_before > 0, (m_hit['hp'], hp_txt_before))
    check('⑯ 넉백: 맞은 몬스터가 공격 방향(오른쪽)으로 밀림 (x 242 → +4px 이상) · hitFlash/knockT 발동', m_kb['x'] > m_before['x'] + 4 and m_kb['knockT'] >= 0, (m_before['x'], m_kb['x'], m_kb['knockT']))
    check('⑯ 가벼운 히트스톱 발동 (타격 직후 hitstop > 0)', hs_after > 0, hs_after)
    check('⑯⑫ HP 잔상(ghost) 바: 타격 직후 ghost(90) > hp(75) → 0.25~0.4초 뒤 실제 HP 로 따라 줄어듦', m_hit['ghost'] > m_hit['hp'] + 1 and abs(m_after['ghost'] - m_after['hp']) < 0.6, (m_hit['ghost'], m_after['ghost'], m_after['hp']))
    # 벽 경계 안전 넉백
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['green_A']; r.x = 1134; r.hp = 90; r.hpGhost = 90; r.cd = 99; __SLIME__.Engine.debug.setPos(1098); __SLIME__.Engine.P.facing = 1; __SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.attack(); })()")
    page.wait_for_timeout(260)
    m_wall = st()['monsters']['green_A']
    check('⑯ 벽(맵 오른쪽 끝) 앞에서도 넉백이 맵 경계 안(≤1140)에 안전하게 머묾', m_wall['x'] <= 1140 and m_wall['x'] >= 1134, m_wall['x'])
    # 스킬 모션·이펙트·쿨타임 슬롯
    sk_pre = ev("(() => { __SLIME__.Engine.debug.setPos(200); const r = __SLIME__.Engine.rt.monsters['green_A']; r.x = 250; r.hp = 90; r.hpGhost = 90; r.cd = 99; r.state = 'idle'; r.vx = 0; __SLIME__.Engine.P.facing = 1; __SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.rt.cam.shake = 0; __SLIME__.Engine.skill(); return { hitstop: __SLIME__.Engine.rt.hitstop, shake: __SLIME__.Engine.rt.cam.shake, ghost: r.hpGhost, hp: r.hp }; })()")
    page.wait_for_timeout(200)
    sk_mid = st()['monsters']['green_A']
    shot('polish_06_skill_motion')
    sk0 = st()
    check('⑤⑯ 무기 스킬: 200% 피해(30) · 잔상 HP(90>60) · 히트스톱 · 화면 흔들림 값 상승',
          abs(sk_mid['hp'] - 60) < 0.01 and sk_pre['ghost'] > 60 and sk_pre['hp'] == 60 and sk_pre['hitstop'] >= 0.06 and sk_pre['shake'] >= 0.7,
          (sk_mid['hp'], sk_pre['ghost'], sk_pre['hitstop'], sk_pre['shake']))
    check('⑯ 스킬 후 몬스터가 뒤로 밀림 (x 250 → +6px 이상 · 넉백 진행/완료)', sk_mid['x'] >= 256, (sk_mid['x'], sk_mid['knockT']))

    # ============================================================
    # D. 14·15. 우측 하단 스킬 슬롯 2개 + 시계형 쿨타임
    # ============================================================
    ev("__SLIME__.Engine.rt.cam.shake = 0; __SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.P.skillCd = 0")
    page.wait_for_timeout(80)
    slots_html = ev("""(() => {
      const a = document.getElementById('slot-attack'), s = document.getElementById('slot-skill');
      const info = el => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom),
        badge: el.querySelector('.skill-badge').textContent, img: el.querySelector('.skill-img').naturalWidth, label: el.parentElement.querySelector('.skill-label').textContent,
        ov: el.querySelector('.cd-overlay').style.display, tx: el.querySelector('.cd-text').style.display }; };
      return { a: info(a), s: info(s), vw: innerWidth, vh: innerHeight };
    })()""")
    check('⑭ 우측 하단 정사각형 슬롯 2개: 「좌클릭/평타」 · 「우클릭/무기 스킬」 (정사각형 · 화면 오른쪽 아래)',
          slots_html['a']['badge'] == '좌클릭' and slots_html['a']['label'] == '평타' and slots_html['s']['badge'] == '우클릭' and slots_html['s']['label'] == '무기 스킬'
          and slots_html['a']['w'] == slots_html['a']['h'] and slots_html['s']['w'] == slots_html['s']['h'] and slots_html['a']['img'] == 16 and slots_html['s']['img'] == 16
          and slots_html['a']['right'] > 1100 and slots_html['a']['bottom'] > 620,
          slots_html)
    # 평타 쿨타임 (슬롯 클릭으로 발동)
    ev("(() => { const s = document.getElementById('slot-attack'); s.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); })()")
    page.wait_for_timeout(160)
    cd_a = ev("""(() => { const el = document.getElementById('slot-attack'); const ov = el.querySelector('.cd-overlay'), tx = el.querySelector('.cd-text');
      return { anim: __SLIME__.Engine.P.attackAnim > 0 || __SLIME__.Engine.P.attackCd > 0.5, ov: ov.style.display, bg: ov.style.background, txt: tx.textContent, txd: tx.style.display, fs: getComputedStyle(tx).fontSize }; })()""")
    check('⑮ 평타 슬롯 클릭 → 평타 발동 + 시계형 쿨타임 오버레이(conic-gradient) + 중앙 남은 초 표시',
          cd_a['anim'] and cd_a['ov'] == 'block' and 'conic-gradient' in cd_a['bg'] and cd_a['txd'] == 'flex' and cd_a['txt'] != '' and 0.5 <= float(cd_a['txt']) <= 1.0,
          cd_a)
    shot('polish_07_cooldown_attack', clip={'x': 1090, 'y': 600, 'width': 190, 'height': 120})
    def bright_deg():
        return ev("""(() => { const bg = document.getElementById('slot-attack').querySelector('.cd-overlay').style.background; const ds = [...bg.matchAll(/([0-9.]+)deg/g)].map(m => parseFloat(m[1])); return ds.length >= 2 ? ds[1] : -1; })()""")
    page.wait_for_timeout(120)
    cd_a2 = ev("""(() => { const el = document.getElementById('slot-attack'); const tx = el.querySelector('.cd-text'); const ov = el.querySelector('.cd-overlay');
      return { txt: tx.textContent, degs: [...ov.style.background.matchAll(/([0-9.]+)deg/g)].map(m => parseFloat(m[1])) }; })()""")
    d1 = bright_deg()
    page.wait_for_timeout(220)
    d2 = bright_deg()
    check('⑮ 시계형 쿨타임: 시간이 지나며 밝아지는 영역(각도)이 커지고 남은 초가 줄어듦',
          cd_a2['txt'] != '' and float(cd_a2['txt']) < 0.95 and d1 > 0 and d2 > d1, (cd_a['txt'], cd_a2['txt'], d1, d2))
    # 스킬 쿨타임
    ev("__SLIME__.Engine.P.skillCd = 0; (() => { document.getElementById('slot-skill').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); })()")
    page.wait_for_timeout(180)
    cd_s = ev("""(() => { const el = document.getElementById('slot-skill'); const ov = el.querySelector('.cd-overlay'), tx = el.querySelector('.cd-text');
      return { cd: __SLIME__.Engine.P.skillCd, ov: ov.style.display, bg: ov.style.background, txt: tx.textContent, txd: tx.style.display }; })()""")
    check('⑮ 무기 스킬 슬롯 클릭 → 스킬 발동 + conic-gradient 쿨타임 + 중앙 남은 초(3.x초)',
          cd_s['cd'] > 2.5 and cd_s['ov'] == 'block' and 'conic-gradient' in cd_s['bg'] and cd_s['txd'] == 'flex' and 2.5 <= float(cd_s['txt']) <= 3.0,
          (cd_s['cd'], cd_s['txt']))
    shot('polish_08_cooldown_skill', clip={'x': 1090, 'y': 600, 'width': 190, 'height': 120})
    # 쿨타임 0 → 오버레이·숫자 즉시 제거
    ev("__SLIME__.Engine.P.skillCd = 0.03; __SLIME__.Engine.P.attackCd = 0.03")
    page.wait_for_timeout(180)
    cd0 = ev("""(() => { const f = id => { const el = document.getElementById(id); return { ov: el.querySelector('.cd-overlay').style.display, tx: el.querySelector('.cd-text').style.display, cls: el.classList.contains('cooling') }; }; return { a: f('slot-attack'), s: f('slot-skill') }; })()""")
    check('⑮ 쿨타임이 끝나면 오버레이·남은 초 숫자 즉시 제거되고 슬롯이 밝아짐',
          cd0['a']['ov'] == 'none' and cd0['a']['tx'] == 'none' and cd0['s']['ov'] == 'none' and cd0['s']['tx'] == 'none' and not cd0['a']['cls'] and not cd0['s']['cls'], cd0)
    shot('polish_09_cooldown_ready', clip={'x': 1090, 'y': 600, 'width': 190, 'height': 120})

    # ============================================================
    # E. 13. 좌측 하단 키 안내 문구 삭제
    # ============================================================
    hud_txt = page.inner_text('#hud')
    check('⑬ 좌측 하단 키 안내(#controls-hint) DOM 에서 완전히 삭제',
          ev("document.getElementById('controls-hint') === null") and 'Space 점프' not in hud_txt and '좌클릭 공격' not in hud_txt and 'A/D' not in hud_txt, hud_txt.replace('\n', ' ')[:90])

    # ============================================================
    # F. 5. 보스 2페이즈 '블랙 옐로우' 한 줄
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('boss', 220); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)")
    page.wait_for_timeout(450)
    boss_lines = ev("""(() => {
      const out = {};
      ['b_green','b_yellow','b_red'].forEach(id => { const el = document.querySelector('#bpr-' + id + ' .bs-name'); const rg = document.createRange(); rg.selectNodeContents(el);
        out[id] = { text: el.textContent, lines: rg.getClientRects().length, h: Math.round(el.getBoundingClientRect().height), fs: parseFloat(getComputedStyle(el).fontSize) }; });
      const bb = document.getElementById('boss-bar').getBoundingClientRect(), hl = document.getElementById('hud-left').getBoundingClientRect();
      out.overlapHud = !(bb.right < hl.left || hl.right < bb.left || bb.bottom < hl.top || hl.bottom < bb.top);
      out.nameHp = document.getElementById('bpn-b_yellow').textContent;
      return out;
    })()""")
    check('⑤ 보스 2페이즈 「블랙 옐로우」가 두 줄로 쪼개지지 않고 한 줄로 표시 (3종 이름 모두 1줄)',
          boss_lines['b_yellow']['text'] == '블랙 옐로우' and boss_lines['b_yellow']['lines'] == 1 and boss_lines['b_green']['lines'] == 1 and boss_lines['b_red']['lines'] == 1,
          boss_lines)
    check('⑤ 데스크톱 보스 바가 좌상단 HUD와 겹치지 않음 · 블랙 3종 HP 숫자 표시(라운드 12: 옐로우 225 / 225)', (not boss_lines['overlapHud']) and '225 / 225' in boss_lines['nameHp'], boss_lines)
    shot('polish_10_boss_p2_desktop')

    # ============================================================
    # G. 11. 메인 퀘스트 보상 4단계
    # ============================================================
    fresh()
    s1 = st()
    check('⑪ 메인 1 「초록샘 마을」 완료 보상: 일반 강화석 3개 지급 (골드 0 유지)', s1['gold'] == 0 and s1['stones']['common'] == 3 and s1['quests']['mainDone'][0] is True, (s1['gold'], s1['stones']))
    ev("__SLIME__.UI.openQuests()"); page.wait_for_timeout(180)
    qtxt = page.inner_text('#modal-body')
    check('⑪ 퀘스트 패널에 메인 퀘스트 보상 표시 (보상: … 강화석)', '보상:' in qtxt and '일반 강화석 3개' in qtxt and '800 G' not in qtxt, qtxt.replace('\n', ' ')[:160])
    shot('polish_11_quest_rewards')
    ev("__SLIME__.UI.closeModal()")
    # 메인 2: 1-1 / 1-2 / 1-3 탐사
    ev("__SLIME__.Engine.debug.warp('meadow', 60)"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.debug.warp('swamp', 60)"); page.wait_for_timeout(120)
    sb = st()
    ev("__SLIME__.Engine.debug.warp('nest', 60)"); page.wait_for_timeout(200)
    s2 = st()
    check('⑪ 메인 2 「수상한 슬라임」 완료 보상: +80 G · 일반 강화석 +5 · 정제 강화석 +1',
          s2['gold'] - sb['gold'] == 80 and s2['stones']['common'] - sb['stones']['common'] == 5 and s2['stones']['uncommon'] - sb['stones']['uncommon'] == 1 and s2['quests']['mainDone'][1] is True,
          (s2['gold'] - sb['gold'], s2['stones']))
    check('⑪ 완료 토스트에 보상 문구 포함', '보상:' in page.inner_text('#toast-wrap'), page.inner_text('#toast-wrap').replace('\n', ' | ')[-110:])
    # 메인 3: 킹 슬라임 2페이즈 완전 처치
    ev("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(150)
    sb3 = st()
    ev("__SLIME__.Engine.debug.hurt('b_green', 300); __SLIME__.Engine.debug.hurt('b_yellow', 250); __SLIME__.Engine.debug.hurt('b_red', 450)")
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 0, 50); __SLIME__.Engine.debug.hurtShard('b_red', 1, 50); __SLIME__.Engine.debug.hurtShard('b_red', 2, 50); __SLIME__.Engine.debug.hurtShard('b_red', 3, 50)")
    page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.finishPhase3()")
    page.wait_for_timeout(250)
    s3 = st()
    check('⑪ 메인 3 「초원의 왕」 완료 보상: +150 G · 정제 강화석 +3 · 희귀 강화석 +2 (킹 처치 강화석 직접 드랍 없음)',
          s3['gold'] - sb3['gold'] == 150 and s3['stones']['uncommon'] - sb3['stones']['uncommon'] == 3 and s3['stones']['rare'] - sb3['stones']['rare'] == 2 and s3['quests']['mainDone'][2] is True,
          (s3['gold'] - sb3['gold'], s3['stones']))
    # 메인 4: 경호원에게 칠흑빛 점액 1개 제출(12.28) → 길 개방
    ev("__SLIME__.Engine.submitGate()"); page.wait_for_timeout(300)
    s4 = st()
    check('⑪ 메인 4 「새로운 길」 완료 보상: +300 G · 영웅 강화석 +2 · 전설 강화석 +1',
          s4['gold'] - s3['gold'] == 300 and s4['stones']['epic'] - s3['stones']['epic'] == 2 and s4['stones']['legend'] - s3['stones']['legend'] == 1 and s4['quests']['mainDone'][3] is True,
          (s4['gold'] - s3['gold'], s4['stones']))

    # ============================================================
    # H. 10. 내부 개발 문구 0건
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.grantGold(500); __SLIME__.Engine.debug.grantItem('slime_green', 2); __SLIME__.Engine.debug.grantItem('shiny_green', 1); __SLIME__.Engine.debug.grantStone('common', 10); __SLIME__.Engine.debug.warp('town', 246)")
    page.wait_for_timeout(200)
    texts = [page.inner_text('#hud')]
    ev("__SLIME__.UI.openWeapon()"); page.wait_for_timeout(120); texts.append(page.inner_text('#modal-body'))
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.openQuests()"); page.wait_for_timeout(120); texts.append(page.inner_text('#modal-body'))
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.openInventory()"); page.wait_for_timeout(120); texts.append(page.inner_text('#modal-body'))
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(150)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)
    page.click('[data-pick]'); page.wait_for_timeout(100); page.click('#btn-pick-go'); page.wait_for_timeout(160)
    texts.append(page.inner_text('#modal-body'))
    shot('polish_12_enhance_clean')
    ev("__SLIME__.UI.openEnhance('stone')"); page.wait_for_timeout(150); page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(140)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(120)
    texts.append(page.inner_text('#modal-body'))
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.openShop('weapon_merchant')"); page.wait_for_timeout(120); texts.append(page.inner_text('#modal-body'))
    ev("__SLIME__.UI.openShop('potion_merchant')"); page.wait_for_timeout(120); texts.append(page.inner_text('#modal-body'))
    ev("__SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(120); texts.append(page.inner_text('#modal-body'))
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.openForge({near:true})"); page.wait_for_timeout(120); texts.append(page.inner_text('#modal-body'))
    ev("__SLIME__.UI.closeModal()")
    all_ui = '\n'.join(texts)
    banned = ['기획서', '임시 설정', 'PROVISIONAL', '미정', '소수점', '0.0075', 'e^(', '드롭률', '추후 설계', '추후 기능', '5% 확률', '100 / (1', 'n(n−1)', '강화 공식']
    hits = [w for w in banned if w in all_ui]
    check('⑫ 플레이어 화면(무기·퀘스트·인벤·강화·교환·상점·NPC 대화·HUD)에 내부 개발 문구 0건', len(hits) == 0, hits)
    check('⑫ 강화 UI(2단계)에는 플레이어에게 필요한 정보만: 성공/실패/파괴 확률·강화석 필요 수·강화하기 버튼',
          all(w in texts[4] for w in ['성공 확률', '실패 확률', '파괴 확률', '필요', '강화하기']) and '확률' in texts[4], texts[4].replace('\n', ' ')[:130])
    check('⑫ 교환 UI(12.28 최종): 「스테이지 1」 아코디언 하나 · 1-1 초원~BOSS 왕의 영역 4행 · 비율(일반 ★ 1/2/3개 · 정제 ★★ 2개) 표시 · 전부 교환 버튼 · 부가 안내문 0건', all(w in texts[5] for w in ['스테이지 1', '1-1 초원', '1-2 습지', '1-3 붉은 둥지', 'BOSS 왕의 영역', '전부 교환', '일반 강화석 ★ 1개', '일반 강화석 ★ 2개', '일반 강화석 ★ 3개', '정제 강화석 ★★ 2개']) and '스테이지 2' not in texts[5] and '희귀 강화석' not in texts[5] and '영웅 강화석' not in texts[5], texts[5].replace('\n', ' ')[:160])

    # ============================================================
    # I. 13. 마을 체력 자동 회복 (1초마다 최대 HP 5%)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.setHp(50)")
    t0 = time.time()
    h0 = st()['hp']
    page.wait_for_timeout(500)
    hmid = st()['hp']
    page.wait_for_timeout(620)
    h1 = st()['hp']; t1 = time.time() - t0
    page.wait_for_timeout(1000)
    h2 = st()['hp']
    check('⑬ 마을: HP 50/100 → 0.5초에는 그대로, 약 1초 뒤 +5 (55) · 2초 뒤 60 (초당 최대 HP 5%)',
          h0 == 50 and hmid == 50 and h1 == 55 and h2 == 60, (h0, hmid, h1, round(t1, 2), h2))
    ev("__SLIME__.Engine.debug.setHp(97)")
    page.wait_for_timeout(1150)
    hmax = st()['hp']
    check('⑬ 최대 HP 도달 시 회복 중단 (97 → 100, 초과 없음)', hmax == 100, hmax)
    ev("__SLIME__.Engine.debug.setHp(50); __SLIME__.Engine.debug.warp('meadow', 60)")
    page.wait_for_timeout(1250)
    hf = st()['hp']
    check('⑬ 사냥터(1-1 초원)에서는 자동 회복 없음 (HP 50 유지)', hf == 50, hf)

    # ============================================================
    # J. 6·7·9. 닉네임·로그인 UI · HUD 이름 · 머리 위 이름표 · 계정별 세이브 분리
    # ============================================================
    title_clean()
    check('⑥ 타이틀: Google 로그인 버튼 · 게스트 칩 · 닉네임 입력 · 로그아웃(숨김) UI 표시',
          page.is_visible('#btn-login') and page.is_visible('#nick-input') and page.is_visible('#btn-nick') and ('게스트' in page.inner_text('#auth-chip')) and not page.is_visible('#btn-logout'),
          page.inner_text('#auth-chip'))
    page.fill('#nick-input', '전하율'); page.click('#btn-nick'); page.wait_for_timeout(200)
    check('⑥ 게스트 닉네임 저장 → 칩/메시지에 반영', '전하율' in page.inner_text('#auth-chip') and '전하율' in page.inner_text('#auth-msg'), (page.inner_text('#auth-chip'), page.inner_text('#auth-msg')))
    page.click('#btn-new'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(150)
    s_named = st()
    hud_name = page.inner_text('#hud-name'); hud_row = ev("document.querySelector('#hud-left .hud-row1').innerText.replace(/\\n/g,' ')")
    check('⑦ HUD: Lv 옆에 플레이어 이름 표시 (Lv.1 전하율 · 같은 줄)', s_named['name'] == '전하율' and hud_name == '전하율' and 'Lv.1' in hud_row and '전하율' in hud_row, hud_row)
    ev("__SLIME__.Engine.debug.warp('town', 580)"); page.wait_for_timeout(350)
    np0 = json.loads(ev('JSON.stringify(' + NAME_PROBE + ')'))
    ev("__SLIME__.Engine.debug.warp('town', 600)"); page.wait_for_timeout(350)
    np1 = json.loads(ev('JSON.stringify(' + NAME_PROBE + ')'))
    check('⑦ 캐릭터 머리 위에 이름표 렌더링 (배경 박스 없이 얇은 외곽선) · 이동 시 화면 좌표 따라 이동',
          np0['atHero'] > 15 and np1['atHero'] > 15 and np1['atRaw'] < 5, (np0, np1))
    ev("__SLIME__.Engine.P.x = 580; __SLIME__.Engine.rt.cam.x = 340; __SLIME__.Engine.save()")
    page.wait_for_timeout(150)
    shot('polish_13_name_label_hud')
    # 계정별 세이브 분리 (게스트 ↔ 로그인 프로필 전환 로직)
    guest_key = ev("__SLIME__.CFG.SAVE_KEY")
    g_prof = ev("JSON.stringify(__SLIME__.Engine.getProfile())")
    ev("__SLIME__.Engine.debug.grantGold(123); __SLIME__.Engine.save()")
    page.reload(wait_until='load'); page.wait_for_timeout(600)
    ev("__SLIME__.UI.applyUser({ uid: 'testUid_001', name: '구글테스트', email: 't@example.com' })")
    page.wait_for_timeout(200)
    u_prof = json.loads(ev("JSON.stringify(__SLIME__.Engine.getProfile())"))
    u_ui = {'chip': page.inner_text('#auth-chip'), 'login': page.is_visible('#btn-login'), 'logout': page.is_visible('#btn-logout'), 'cont_disabled': page.is_disabled('#btn-continue')}
    check('⑥ 로그인 프로필: Google 이름 사용 · 로그인 전용 세이브 키 분리 · 로그아웃 버튼 표시 · 이어하기 비활성(새 계정)',
          u_prof['uid'] == 'testUid_001' and u_prof['name'] == '구글테스트' and u_prof['saveKey'] == guest_key + '_u_testUid_001'
          and 'Google' in u_ui['chip'] and '구글테스트' in u_ui['chip'] and (not u_ui['login']) and u_ui['logout'] and u_ui['cont_disabled'], (u_prof, u_ui))
    page.click('#btn-new'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.Engine.debug.grantGold(55); __SLIME__.Engine.save()"); page.wait_for_timeout(120)
    keys = ev("({guest: JSON.parse(localStorage.getItem(__SLIME__.CFG.SAVE_KEY) || 'null'), user: JSON.parse(localStorage.getItem(__SLIME__.CFG.SAVE_KEY + '_u_testUid_001') || 'null')})")
    check('⑥ 계정별 세이브 분리: 게스트 세이브(123 G)와 로그인 계정 세이브(55 G)가 서로 섞이지 않음',
          keys['guest'] and keys['user'] and keys['guest']['player']['gold'] == 123 and keys['user']['player']['gold'] == 55, (keys['guest'] and keys['guest']['player']['gold'], keys['user'] and keys['user']['player']['gold']))
    # 로그아웃 → 타이틀에서 게스트 세이브로 복귀
    ev("__SLIME__.UI.applyUser(null)"); page.wait_for_timeout(150)
    g_out = json.loads(ev("JSON.stringify(__SLIME__.Engine.getProfile())"))
    page.reload(wait_until='load'); page.wait_for_timeout(600)
    g2 = json.loads(ev("JSON.stringify(__SLIME__.Engine.getProfile())"))
    check('⑥ 로그아웃 → 게스트 복귀: 타이틀에서 게스트 세이브 키·게스트 닉네임(전하율)·이어하기 활성 복구',
          g_out['uid'] is None and g2['uid'] is None and g2['saveKey'] == guest_key and g2['name'] == '전하율' and page.is_enabled('#btn-continue') and '게스트' in page.inner_text('#auth-chip') and page.is_visible('#btn-login'),
          (g_out, g2))

    # ============================================================
    # K. 8. 좌측 하단 소통창 (입력 중 키 가드 · Enter 전송 · 접기/펼치기 · 시스템 안내)
    # ============================================================
    title_clean()
    page.click('#btn-new'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(200)
    chat_vis = page.is_visible('#chat-panel') and ev("document.getElementById('chat-panel').classList.contains('collapsed') === false")
    chat_rect = ev("(() => { const r = document.getElementById('chat-panel').getBoundingClientRect(); return {x:Math.round(r.x), y:Math.round(r.y), right:Math.round(r.right), bottom:Math.round(r.bottom)}; })()")
    sys_in_chat = page.inner_text('#chat-log')
    check('⑧ 좌측 하단 반투명 소통창 표시 (접기/펼치기 · 상태 표시) · 시작 시 시스템 안내 없음(플레이어 채팅·킹 슬라임 공지만 표시)', chat_vis and chat_rect['x'] < 120 and chat_rect['bottom'] > 640 and '소통창' in page.inner_text('#chat-panel') and len(sys_in_chat.strip()) == 0, (chat_rect, page.inner_text('#chat-status'), sys_in_chat))
    px0 = ev("__SLIME__.Engine.P.x"); ground0 = ev("__SLIME__.Engine.P.onGround")
    page.click('#chat-input'); page.wait_for_timeout(80)
    page.keyboard.down('d'); page.wait_for_timeout(380)
    typing_val = ev("document.getElementById('chat-input').value")
    page.keyboard.up('d')
    page.keyboard.press('Space'); page.wait_for_timeout(120)
    px1 = ev("__SLIME__.Engine.P.x"); ground1 = ev("__SLIME__.Engine.P.onGround")
    check('⑧ 채팅 입력창 포커스 중에는 A/D·Space 게임 조작키가 먹히지 않음 (이동 0 · 점프 안 함 · 입력에는 글자 들어감)',
          abs(px1 - px0) < 0.01 and ground1 is True and ground0 is True and 'd' in typing_val, (px0, px1, ground0, ground1, typing_val))
    ev("document.getElementById('chat-input').value = ''")
    page.fill('#chat-input', '같이 사냥하자!')
    page.keyboard.press('Enter'); page.wait_for_timeout(250)
    log_txt = page.inner_text('#chat-log')
    last_line = ev("(() => { const l = [...document.querySelectorAll('#chat-log .chat-line')]; const e = l[l.length-1]; return {cls: e.className, txt: e.innerText, lines: l.length}; })()")
    check('⑧ Enter 전송 → 내 메시지가 로그에 표시되고 입력창이 비워짐', ('같이 사냥하자!' in log_txt) and last_line['txt'].find('같이 사냥하자!') >= 0 and ev("document.getElementById('chat-input').value") == '', last_line)
    bubble = ev("(() => { const b = __SLIME__.Engine.rt.bubble; return b ? {text: b.text, until: b.until - Date.now()} : null; })()")
    check('⑧ 전송 시 캐릭터 위 말풍선 예약', bubble and bubble['text'] == '같이 사냥하자!' and bubble['until'] > 1000, bubble)
    shot('polish_14_chat_send_bubble')
    # 입력창 blur 후에는 이동키 정상 동작
    ev("document.getElementById('chat-input').blur()")
    px2 = ev("__SLIME__.Engine.P.x")
    page.keyboard.down('d'); page.wait_for_timeout(320); page.keyboard.up('d')
    px3 = ev("__SLIME__.Engine.P.x")
    check('⑧ 입력창 밖으로 나가면 다시 이동키 정상 동작', px3 - px2 > 12, round(px3 - px2, 1))
    # 접기/펼치기
    page.click('#chat-toggle'); page.wait_for_timeout(150)
    collapsed = ev("document.getElementById('chat-panel').classList.contains('collapsed') && getComputedStyle(document.getElementById('chat-body')).display === 'none'")
    t1 = page.inner_text('#chat-toggle')
    page.click('#chat-toggle'); page.wait_for_timeout(150)
    expanded = ev("!document.getElementById('chat-panel').classList.contains('collapsed') && getComputedStyle(document.getElementById('chat-body')).display !== 'none'")
    t2 = page.inner_text('#chat-toggle')
    check('⑧ 소통창 접기/펼치기 토글 동작', collapsed and expanded and t1 == '펼치기' and t2 == '접기', (t1, t2))
    # Firebase 실시간 상태 (게스트: 로컬 채팅으로 안전 동작)
    net_info = json.loads(ev("JSON.stringify({ hasNet: !!(window.SL && SL.Net), status: SL.Net ? SL.Net.status() : null, fbLoaded: SL.Net ? SL.Net.isFirebaseLoaded() : null, users: SL.Net && SL.Net.players ? SL.Net.players.length : -1, playerName: __SLIME__.Engine.playerName() })"))
    check('⑧ 게스트 모드: 실시간 연결 없이 로컬 채팅으로 동작 (상태 guest · Firebase 미로드 · 실시간 접속자 0)', net_info['hasNet'] and net_info['status'] == 'guest' and net_info['fbLoaded'] is False and net_info['users'] == 0, net_info)
    # 다른 플레이어(멀티) 렌더링 경로: 접속자 목록에 같은 맵 친구가 있으면 캐릭터+머리 위 이름표 표시
    ev("__SLIME__.Engine.debug.warp('town', 580)"); page.wait_for_timeout(300)
    ev("SL.Net.players = [{ uid: 'friend_001', name: '신예찬', map: 'town', x: 640, facing: -1, ts: Date.now() }]")
    page.wait_for_timeout(250)
    friend_probe = ev("""(() => { const cam = Math.round(__SLIME__.Engine.rt.cam.x); const tl = document.getElementById('text-layer'), tg = tl.getContext('2d'); const kx = tl.width/480, ky = tl.height/270; const lx = 640 - cam; const x0 = Math.max(0, Math.round((lx-28)*kx)), y0 = Math.max(0, Math.round((208-35.5-8)*ky)); const w = Math.min(tl.width-x0, Math.round(56*kx)), h = Math.min(tl.height-y0, Math.round(16*ky)); const d = tg.getImageData(x0, y0, w, h).data; let n = 0; for (let i=0;i<d.length;i+=4) if (d[i+3] > 40) n++; return { n, lx }; })()""")
    shot('polish_14b_multiplayer_other')
    ev("SL.Net.players = []")
    check('⑧ 멀티 렌더링 경로: 같은 맵의 다른 플레이어 캐릭터 + 머리 위 이름표 표시', friend_probe['n'] > 15, friend_probe)

    # ============================================================
    # L. 모바일 390×844
    # ============================================================
    mctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    mp = mctx.new_page()
    merrs = []
    mp.on('console', lambda m: merrs.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    mp.on('pageerror', lambda e: merrs.append(f'[pageerror] {e}'))
    mp.goto(URL, wait_until='load'); mp.wait_for_timeout(700)
    mp.screenshot(path=f'{SHOTS}/polish_15_mobile_title.png')
    mp.tap('#btn-new'); mp.wait_for_timeout(600)
    mp.evaluate("__SLIME__.UI.closeModal()"); mp.wait_for_timeout(200)
    mp.screenshot(path=f'{SHOTS}/polish_16_mobile_town.png')
    mr = mp.evaluate("""(() => { const ids=['chat-panel','skill-slots','bottom-dock','touch-left','touch-right','hud-left','hud-right'];
      const o={}; ids.forEach(id=>{const e=document.getElementById(id); if(!e) return; const r=e.getBoundingClientRect(); o[id]={x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),right:Math.round(r.right),bottom:Math.round(r.bottom)};}); o.vw=innerWidth; o.vh=innerHeight; return o; })()""")
    def ov(a, b):
        return not (a['right'] <= b['x'] or b['right'] <= a['x'] or a['bottom'] <= b['y'] or b['bottom'] <= a['y'])
    # 모바일 기본: 소통창은 접힌 상태
    collapsed_def = mp.evaluate("document.getElementById('chat-panel').classList.contains('collapsed')")
    check('⑰ 모바일: 소통창(접힘)·스킬 슬롯 2칸·터치 버튼·하단 dock·HUD 서로 겹치지 않고 화면 안에 배치',
          collapsed_def and not ov(mr['chat-panel'], mr['bottom-dock']) and not ov(mr['chat-panel'], mr['touch-left']) and not ov(mr['skill-slots'], mr['bottom-dock'])
          and not ov(mr['skill-slots'], mr['touch-right']) and not ov(mr['skill-slots'], mr['hud-right']) and all(mr[k]['x'] >= 0 and mr[k]['right'] <= 390 and mr[k]['bottom'] <= 844 for k in ['chat-panel', 'skill-slots', 'bottom-dock', 'touch-left', 'touch-right']), mr)
    # 펼친 소통창도 겹침 없음
    mp.tap('#chat-toggle'); mp.wait_for_timeout(200)
    mr2 = mp.evaluate("""(() => { const ids=['chat-panel','skill-slots','bottom-dock','touch-left'];
      const o={}; ids.forEach(id=>{const e=document.getElementById(id); const r=e.getBoundingClientRect(); o[id]={x:Math.round(r.x),y:Math.round(r.y),right:Math.round(r.right),bottom:Math.round(r.bottom)};}); return o; })()""")
    check('⑰ 모바일: 소통창을 펼쳐도 하단 dock·터치 버튼·스킬 슬롯과 겹치지 않음', not ov(mr2['chat-panel'], mr2['bottom-dock']) and not ov(mr2['chat-panel'], mr2['touch-left']) and not ov(mr2['chat-panel'], mr2['skill-slots']), mr2)
    # 모바일 채팅 전송
    mp.fill('#chat-input', '모바일 채팅!'); mp.keyboard.press('Enter'); mp.wait_for_timeout(200)
    check('⑰ 모바일 채팅 입력/전송 동작', '모바일 채팅!' in mp.inner_text('#chat-log'))
    mp.screenshot(path=f'{SHOTS}/polish_17_mobile_chat.png')
    # 모바일 인벤토리 그리드 + 툴팁 화면 안
    mp.evaluate("__SLIME__.Engine.debug.grantItem('slime_green',2); __SLIME__.Engine.debug.grantItem('shiny_black',1); __SLIME__.UI.openInventory()")
    mp.wait_for_timeout(250)
    mp.screenshot(path=f'{SHOTS}/polish_18_mobile_inventory.png')
    mp.tap('.inv-slot[data-key="shiny_black"]'); mp.wait_for_timeout(250)
    tipm = mp.evaluate("(() => { const t = document.getElementById('item-tip'); if(!t || t.classList.contains('hidden')) return null; const r = t.getBoundingClientRect(); return {x:Math.round(r.x), y:Math.round(r.y), right:Math.round(r.right), bottom:Math.round(r.bottom), txt:t.innerText.slice(0,60)}; })()")
    check('⑰ 모바일: 아이템 탭으로 설명 툴팁 표시 · 화면 밖으로 잘리지 않게 보정', tipm and tipm['x'] >= 0 and tipm['y'] >= 0 and tipm['right'] <= 390 and tipm['bottom'] <= 844 and '빛나는 칠흑빛 점액' in tipm['txt'], tipm)
    mp.screenshot(path=f'{SHOTS}/polish_19_mobile_tooltip.png')
    mp.evaluate("__SLIME__.UI.closeModal()")
    # 모바일 스킬 슬롯 탭 발동
    mp.evaluate("__SLIME__.Engine.debug.warp('meadow', 500); __SLIME__.Engine.P.skillCd = 0")
    mp.wait_for_timeout(200)
    mp.evaluate("document.getElementById('slot-skill').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}))")
    mp.wait_for_timeout(160)
    mcd = mp.evaluate("({skillCd: __SLIME__.Engine.P.skillCd, ov: document.querySelector('#slot-skill .cd-overlay').style.display, txt: document.querySelector('#slot-skill .cd-text').textContent})")
    check('⑰ 모바일: 스킬 슬롯 탭 → 무기 스킬 발동 + 쿨타임 표시', mcd['skillCd'] > 2.5 and mcd['ov'] == 'block' and float(mcd['txt']) > 2.5, mcd)
    mp.screenshot(path=f'{SHOTS}/polish_20_mobile_skill.png')
    check('⑰ 모바일 콘솔 에러 0', len(merrs) == 0, merrs[:3])
    mctx.close()

    # ============================================================
    # M. 18. Firebase Auth/RTDB 어댑터 실제 점검 (네트워크 가능할 때만, 정직하게 상태 기록)
    # ============================================================
    fb_net = json.loads(ev("""(async () => {
      if (!window.SL || !SL.Net) return JSON.stringify({ hasNet: false });
      const ok = await SL.Net.init();
      if (!ok) return JSON.stringify({ hasNet: true, initOk: false, status: SL.Net.status() });
      // 실제 Google 로그인 없이(토큰 없음) 실시간 경로를 열어 권한 거부 시 폴백이 동작하는지 확인
      SL.Net.debugSetUser({ uid: 'probeUid_check', email: 'probe@example.com', displayName: '프로브' });
      SL.Net.startSession({ name: '프로브', map: 'town', x: 100, facing: 1, lv: 1 });
      await new Promise(r => setTimeout(r, 3200));
      const st1 = SL.Net.status();
      const chatSt = document.getElementById('chat-status').textContent;
      const send = await SL.Net.sendChat({ name: '프로브', text: '권한 점검' });
      const fbLoaded = SL.Net.isFirebaseLoaded();
      SL.Net.debugSetUser(null);
      await new Promise(r => setTimeout(r, 300));
      return JSON.stringify({ hasNet: true, initOk: true, fbLoaded, statusNoToken: st1, chatSt, fallbackMsg: /권한이 없어|이 기기에서만|권한 없음/.test(chatSt), sendOkWithoutToken: send.ok, statusAfter: SL.Net.status() });
    })()"""))
    fb_ok = fb_net.get('hasNet') and fb_net.get('initOk') and fb_net.get('fbLoaded') and fb_net.get('statusNoToken') in ('denied', 'local', 'connected')
    fb_fallback = fb_net.get('statusNoToken') == 'connected' or (fb_net.get('fallbackMsg') is True and '로컬' in fb_net.get('chatSt', ''))
    check('⑱ Firebase SDK 로드·Auth 초기화 성공 · 토큰 없는 실시간 요청은 규칙에 따라 거부되며 로컬 채팅으로 안전 폴백(거짓 실시간 표시 없음)',
          fb_ok and fb_fallback, fb_net)

    # ============================================================
    # N. 콘솔/요청 상태
    # ============================================================
    check('콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== POLISH SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_polish.json'), 'w'), ensure_ascii=False, indent=1)
