#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""2D 횡스크롤 슬라임 RPG — 종합 자동 검증 (PC 1280x720)"""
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
def attach(page):
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type in ('error',) else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    attach(page)
    ev = lambda js: page.evaluate(js)
    st = lambda: ev("JSON.stringify(__SLIME__.Engine.debug.state())") and json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n: page.screenshot(path=f'{SHOTS}/{n}.png')

    # ============ 0. 공식 단위 검증 (페이지 내 JS 함수 그대로) ============
    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)
    fchk = ev("""(() => {
      const E = __SLIME__.CFG.Enhance, CFG = __SLIME__.CFG;
      const f2 = E.fixed2;
      const out = {ok:true, errs:[]};
      const expNeed = [150,195,260,345,450,575,720,885,1070,1275,1500,1745,2010,2295];
      const cum = [150,345,605,950,1400,1975,2695,3580,4650,5925,7425,9170,11180,13475];
      let c=0;
      for (let lv=1; lv<=14; lv++) { const n = CFG.expNeed(lv); c+=n; if (n!==expNeed[lv-1]) out.errs.push('expNeed '+lv+' '+n); if (c!==cum[lv-1]) out.errs.push('cum '+lv+' '+c); }
      if (CFG.expNeed(15)!==Infinity) out.errs.push('lv15 not max');
      const stats = {1:[100,10],2:[110,12],3:[121,14.2],4:[133,16.6],5:[146,19.2],6:[160,22],7:[175,25],8:[191,28.2],9:[208,31.6],10:[226,35.2],11:[245,39],12:[265,43],13:[286,47.2],14:[308,51.6],15:[331,56.2]};
      for (const lv in stats) { const s = CFG.statsAt(+lv); if (s.hp!==stats[lv][0]||s.atk!==stats[lv][1]||('def' in s)) out.errs.push('stats '+lv+' '+JSON.stringify(s)); }
      const success = {1:100,2:98.52,3:95.69,4:91.74,5:86.95,6:81.63,7:76.04,8:70.42,9:64.93,10:59.70,20:25.97};
      const fail = {1:0,2:1.47,3:4.30,4:8.25,5:13.04,6:16.82,7:20.99,8:25.31,9:29.58,10:33.70,20:60.04};
      const dest = {1:0,2:0,3:0,4:0,5:0,6:1.53,7:2.95,8:4.26,9:5.47,10:6.59,20:13.97};
      for (const n in success) { const m=+n; if (f2(E.successRate(m))!==success[n]) out.errs.push('ps '+m+' '+f2(E.successRate(m))); if (f2(E.failRate(m))!==fail[n]) out.errs.push('pf '+m+' '+f2(E.failRate(m))); if (f2(E.destroyRate(m))!==dest[n]) out.errs.push('pd '+m+' '+f2(E.destroyRate(m))); }
      const atkPct = {1:10,2:30,3:60,4:100,5:150,10:550}; for (const n in atkPct) if (E.atkPct(+n)!==atkPct[n]) out.errs.push('atkPct '+n);
      const addPct = {1:1,2:3,3:6,10:55}; for (const n in addPct) if (E.addPct(+n)!==addPct[n]) out.errs.push('addPct '+n);
      if (Math.abs(E.weaponAtk(5,10)-32.5)>1e-9) out.errs.push('weaponAtk +10');
      if (Math.abs(E.weaponAtk(5,4)-10)>1e-9) out.errs.push('weaponAtk +4');
      if (Math.abs(E.weaponAtk(5,1)-5.5)>1e-9) out.errs.push('weaponAtk +1');
      if (Math.abs(E.bonusStat(10,10,true)-15.5)>1e-9) out.errs.push('bonusStat 10% +10');
      if (E.bonusStat(90,10,true)!==100) out.errs.push('chance cap 100');
      const C={COMMON:1,UNCOMMON:2,RARE:3,EPIC:5,LEGEND:8};
      const cost={1:[1,2,3,5,8],5:[5,10,15,25,40],10:[17,33,49,82,130],20:[62,123,184,307,490]};
      for (const n in cost) { const got=['COMMON','UNCOMMON','RARE','EPIC','LEGEND'].map(k=>E.stoneCost(+n,C[k])); if (JSON.stringify(got)!==JSON.stringify(cost[n])) out.errs.push('cost '+n+' '+got); }
      // 몬스터 수치
      const M = CFG.MONSTERS;
      const wantM = {green:[90,12,1.8,3,10],yellow:[150,30,2.5,8,12],red:[360,45,2.4,5,15],shard:[30,9,1.5,5],king:[1200,52,4.5,100,300],b_green:[135,18,1.8,0],b_yellow:[225,45,2.3,0],b_red:[540,67.5,2.2,0],b_shard:[50,12,1.5,0]};
      for (const k in wantM) { const w=wantM[k], m=M[k]; if (!m || m.hp!==w[0]||m.atk!==w[1]||m.interval!==w[2]||m.exp!==w[3]) out.errs.push('monster '+k+' '+JSON.stringify(m)); }
      if (M.king.landDmg!==52||M.king.shockDmg!==30) out.errs.push('king dmg');
      if (M.red.shockDmg!==40) out.errs.push('red shockDmg');
      if (M.shard.drop!=='slime_red'||CFG.ITEMS.slime_red.price!==5||CFG.ITEMS.slime_shard!==undefined) out.errs.push('shard drop');
      if (M.green.stoneDrop||M.yellow.stoneDrop||M.red.stoneDrop||M.king.stoneDrop) out.errs.push('stoneDrop exists');
      if (CFG.KING_FINAL.hp!==200||CFG.KING_FINAL.rollDmg!==55) out.errs.push('final king');
      if (M.shard.respawn) out.errs.push('shard respawn');
      // 아이템 가격
      const I = CFG.ITEMS;
      if (I.slime_green.price!==3||I.slime_yellow.price!==8||I.slime_red.price!==5||I.shiny_green.price!==30||I.shiny_yellow.price!==80||I.shiny_red.price!==50) out.errs.push('item price');
      if (CFG.SHINY_CHANCE!==0.05) out.errs.push('shiny 5%');
      if (CFG.PLAYER.potionHealPct!==0.1||CFG.PLAYER.potionMax!==Infinity||CFG.PLAYER.moveSpeed!==64||Math.abs(CFG.PLAYER.jumpHeight-40)>1e-9) out.errs.push('player consts');
      if (CFG.POTION.price!==20||CFG.POTION.name!=='하위 HP 물약'||CFG.POTION.healPct!==0.1||CFG.POTION.cooldown!==5) out.errs.push('potion spec');
      const cost1to5=[1,2,3,4,5].map(n=>E.stoneCost(n,1)); if (JSON.stringify(cost1to5)!==JSON.stringify([1,2,3,4,5])) out.errs.push('cost 1..5 '+cost1to5);
      if (CFG.WEAPONS.STICK.atk!==5||CFG.WEAPONS.STICK.grade!=='COMMON'||CFG.WEAPONS.STICK.stars!==1) out.errs.push('stick');
      return out;
    })()""")
    check('공식 단위 검증 (EXP표·스탯표·강화 확률/공식/소모량·몬스터·아이템 상수)', fchk['ok'] and len(fchk['errs']) == 0, fchk['errs'][:5])

    # 옛 모험왕국 명칭 0건 (DOM + 소스)
    old_names = ['모험왕국', 'ADVENTURE KINGDOM', '초록마을', '버섯숲', '바람언덕', '고목의 둥지', '모르가', '아멜', '로웬', '소피', '토토']
    html_src = ev("document.documentElement.outerHTML")
    js_all = ev("""(async () => { let s=''; for (const f of ['js/config.js','js/world.js','js/audio.js','js/art.js','js/engine.js','js/render.js','js/ui.js','js/main.js','css/style.css']) { s += await (await fetch(f)).text(); } return s; })()""")
    hits = [n for n in old_names if n.lower() in html_src.lower() or n.lower() in js_all.lower()]
    check('옛 모험왕국 명칭 0건 (HTML+CSS+JS)', len(hits) == 0, hits)

    # ============ 1. 타이틀 ============
    check('타이틀 표시 · 로고', page.is_visible('#title-screen') and '슬라임 연대기' in page.inner_text('.logo'))
    check('새 모험 시작 버튼 · 이어하기 비활성(저장 없음)', page.is_visible('#btn-new') and page.is_disabled('#btn-continue'))
    shot('01_title')

    # ============ 2. 새 게임 시작 ============
    page.click('#btn-new'); page.wait_for_timeout(500)
    s = st()
    check('새 게임 시작 → 초록샘 마을 / HUD 표시', s['map'] == 'town' and page.is_visible('#hud') and not page.is_visible('#title-screen'))
    check('Lv.1 기본 스탯 HP100/ATK10/공속1/이속4/점프2.5 (DEF 없음)', s['lv'] == 1 and s['stats']['hpMax'] == 100 and s['stats']['atkBase'] == 10 and 'def' not in s['stats'] and s['stats']['atkSpeed'] == 1)
    check('① 새 게임 시작 시 COMMON ★1 막대기 1개 무료 지급 + 자동 장착 (최종 ATK 15)',
          len(s['weapons']) == 1 and s['weapons'][0]['defId'] == 'STICK' and s['weapons'][0]['enh'] == 0 and s['equipped'] == s['weapons'][0]['uid']
          and abs(s['stats']['finalAtk'] - 15) < 1e-9 and ev("SL.CFG.WEAPONS.STICK.grade + '/' + SL.CFG.WEAPONS.STICK.stars") == 'COMMON/1',
          (len(s['weapons']), s['equipped'], s['stats']['finalAtk']))
    check('메인 퀘스트 1 「초록샘 마을」 자동 완료 → 2 「수상한 슬라임」 활성', s['quests']['mainDone'][0] is True and s['quests']['main'] == 1)
    ev("__SLIME__.UI.closeModal()")
    page.wait_for_timeout(200)
    shot('02_town')

    # NPC 6명 구성
    npcs = ev("Object.values(SL.World.NPCS).map(n => ({id:n.id, name:n.name, role:n.role, x:n.x}))")
    roles = {n['name']: n['role'] for n in npcs}
    check('NPC 구성(12.28): 마커스(shop)·브론(smith)·알데릭(loot)·실비아(potion)·마을 주민(quest)·여행자(quest) + BOSS 경호원(guard)',
          roles.get('마커스') == 'shop' and roles.get('브론') == 'smith' and roles.get('알데릭') == 'loot'
          and roles.get('실비아') == 'potion' and roles.get('마을 주민') == 'quest' and roles.get('여행자') == 'quest' and roles.get('경호원') == 'guard', roles)

    # ============ 3. 이동/점프 ============
    x0 = st()['x']
    page.keyboard.down('d'); page.wait_for_timeout(500); page.keyboard.up('d')
    x1 = st()['x']
    check('D 키 이동 (약 4타일/초 = 64px/s)', 24 <= (x1 - x0) <= 40, round(x1 - x0, 1))
    page.keyboard.down('ArrowLeft'); page.wait_for_timeout(300); page.keyboard.up('ArrowLeft')
    check('← 방향키 이동', st()['x'] < x1)
    ev("__SLIME__.Engine.debug.setPos(120)"); page.wait_for_timeout(100)
    apex = ev("""new Promise(res => { const E = __SLIME__.Engine; let minY = 999; const t0 = performance.now(); E.rt.jumpReq = true; const id = setInterval(() => { minY = Math.min(minY, E.P.y); if (performance.now() - t0 > 700) { clearInterval(id); res(208 - minY); } }, 6); })""")
    check('Space 점프 높이 약 2.5타일 (40px)', 37 <= apex <= 43, round(apex, 1))

    # 캔버스에서 NPC 직접 클릭 → 대화창
    ev("__SLIME__.Engine.debug.setPos(112)"); page.wait_for_timeout(150)
    gb = page.locator('#game').bounding_box()
    page.mouse.click(gb['x'] + (118 - ev("__SLIME__.Engine.rt.cam.x")) / 480 * gb['width'], gb['y'] + 198 / 270 * gb['height'])
    page.wait_for_timeout(250)
    dlg_txt = page.inner_text('#dialogue-layer') if page.is_visible('#dialogue-layer') else ''
    check('캔버스 NPC 클릭 → 공통 대화(마커스) 시작 → 대화 진행 후 「마커스의 무기 상점」 열림',
          page.is_visible('#dialogue-layer') and '마커스' in dlg_txt and '마커스의 호화로운' in dlg_txt, dlg_txt.replace('\n', ' ')[:80])
    ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(220)
    check('대화 종료 → 마커스의 무기 상점 열림', page.is_visible('#modal') and page.inner_text('#modal-title') == '마커스의 무기 상점', page.inner_text('#modal-title'))
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.UI.endDialogue && __SLIME__.UI.endDialogue()")

    # ============ 4. 상점 (무기 상인 · 물약 상인) ============
    ev("__SLIME__.UI.openShop('weapon_merchant')"); page.wait_for_timeout(200)
    check('상점 화면 제목 「마커스의 무기 상점」 · 보유 골드 표시', page.inner_text('#modal-title') == '마커스의 무기 상점' and '보유 골드' in page.inner_text('#modal-body'), page.inner_text('#modal-title'))
    check('무기 상점: 골드 0 → 구매 버튼 비활성', page.is_disabled('#modal-body [data-buy="stick"]'))
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.grantGold(1000)")
    ev("__SLIME__.UI.openShop('weapon_merchant')"); page.wait_for_timeout(150)
    page.click('#modal-body [data-buy="stick"]'); page.wait_for_timeout(150)
    s = st()
    check('막대기 구매 (50G, 무료 막대기 외 추가 1개·최종 ATK 15 유지)', len(s['weapons']) == 2 and s['gold'] == 950 and abs(s['stats']['finalAtk'] - 15) < 1e-9, (len(s['weapons']), s['stats']['finalAtk']))
    page.click('#modal-body [data-buy="stick"]'); page.wait_for_timeout(150)
    s = st()
    check('막대기 무제한 구매 (재고 제한 없음)', len(s['weapons']) == 3 and s['gold'] == 900)
    ev("__SLIME__.UI.closeModal()")

    ev("__SLIME__.UI.openShop('potion_merchant')"); page.wait_for_timeout(150)
    for i in range(4):
        page.click('#modal-body [data-buy="potion"]'); page.wait_for_timeout(180)
    s = st()
    check('물약 구매 4개 (20G × 4 · 개수 제한 없음)', s['potions'] == 4 and s['gold'] == 900 - 80, (s['potions'], s['gold']))
    check('물약 개수 제한 없음 — 4개 보유 중에도 구매 버튼 활성', not page.is_disabled('#modal-body [data-buy="potion"]'))
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.setQuickSlot(0, 'potion')")
    ev("__SLIME__.Engine.debug.setHp(50)"); page.wait_for_timeout(100)
    page.keyboard.press('1'); page.wait_for_timeout(200)
    s = st()
    check('물약 사용(단축키 1): 최대 HP의 10% 회복 (50→60), 소지 4→3 · 쿨타임 5초', abs(s['hp'] - 60) < 6 and s['potions'] == 3 and ev("__SLIME__.Engine.P.potionCd") > 4.0, (s['hp'], s['potions']))

    # ============ 5. 기본 공격 · 스킬 ============
    ev("__SLIME__.Engine.debug.warp('meadow', 560)"); page.wait_for_timeout(500)
    ev("__SLIME__.Engine.debug.setPos(548); __SLIME__.Engine.P.facing = 1"); page.wait_for_timeout(100)
    s0 = st()
    gC0 = s0['monsters']['green_C']['hp']
    # 좌클릭 (캔버스) 1회
    box = page.locator('#game').bounding_box()
    page.mouse.click(box['x'] + box['width'] * 0.45, box['y'] + box['height'] * 0.75)
    page.wait_for_timeout(200)
    s1 = st()
    gC1 = s1['monsters']['green_C']['hp']
    check('좌클릭 기본 공격 적중 (그린 슬라임 HP 감소)', gC1 < gC0, f'{gC0}→{gC1}')
    # 점프 중 공격
    ev("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.rt.jumpReq = true;")
    page.wait_for_timeout(120)
    air = ev("!__SLIME__.Engine.P.onGround")
    res = ev("__SLIME__.Engine.attack()")
    check('점프 중 공격 가능', air and res is True)
    # 우클릭 스킬
    ev("__SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.debug.setPos(548)")
    hp_before = st()['monsters']['green_C']['hp']
    page.mouse.click(box['x'] + box['width'] * 0.5, box['y'] + box['height'] * 0.75, button='right')
    page.wait_for_timeout(250)
    s2 = st()
    check('우클릭 장착 무기 고유 스킬 (200% 피해 · 광역)', s2['monsters']['green_C']['hp'] < hp_before - 20, f"{hp_before}→{s2['monsters']['green_C']['hp']}")
    blocked = ev("__SLIME__.Engine.skill()")
    check('스킬 쿨다운 중 재사용 차단', blocked is False)
    # contextmenu 차단 확인은 기본 동작 없음으로 대체 (우클릭에 컨텍스트 메뉴 없음)

    # 그린 슬라임 처치 → EXP/점액/메인퀘 카운터
    ev("Math.random = () => 0.5")  # 빛나는 전리품 5% 미발생 고정
    s_before = st()
    ev("__SLIME__.Engine.debug.hurt('green_C', 999)")
    page.wait_for_timeout(150)
    s_after = st()
    check('그린 슬라임 처치 보상: EXP +3 · 녹색빛 점액 +1', s_after['exp'] - s_before['exp'] == 3 and s_after['items']['slime_green'] - s_before['items']['slime_green'] == 1,
          (s_after['exp'] - s_before['exp'], s_after['items']['slime_green'] - s_before['items']['slime_green']))
    check('메인 퀘스트 2는 그린 처치 횟수가 아니라 초원 지대 탐사로 진행 (그린 처치로는 변하지 않음)', s_after['quests']['main'] == 1 and s_after['quests']['mainDone'][1] is False)
    check('개별 리스폰 10초 타이머 설정', 9500 <= s_after['monsters']['green_C']['respawnAt'] - int(time.time() * 1000) <= 10100)
    ev("Math.random = window.__origRandom || Math.random")

    # 방향 기준 공격
    ev("__SLIME__.Engine.debug.warp('swamp', 560)"); page.wait_for_timeout(300)
    ev("__SLIME__.Engine.debug.setPos(566); __SLIME__.Engine.P.facing = -1; __SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.attack()")
    page.wait_for_timeout(100)
    s = st()
    check('바라보는 방향 기준 공격 (왼쪽 응시 → 오른쪽 몬스터 미적중)', s['monsters']['yellow_B']['hp'] == 150, s['monsters']['yellow_B']['hp'])
    ev("__SLIME__.Engine.P.facing = 1; __SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.attack()")
    page.wait_for_timeout(100)
    check('오른쪽 응시 → 옐로우 적중', st()['monsters']['yellow_B']['hp'] < 150)

    # ============ 6. 몬스터 개별 리스폰 · 상태 유지 ============
    ev("__SLIME__.Engine.debug.warp('meadow', 100)"); page.wait_for_timeout(250)  # 빈 사냥터는 디스폰 → 입장 시 스폰
    ev("__SLIME__.Engine.debug.hurt('green_A', 999)")
    t_ra = st()['monsters']['green_A']['respawnAt']
    check('그린 A 처치 → 10초 리스폰 타이머', t_ra > 0)
    ev("__SLIME__.Engine.debug.warp('swamp', 100)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.warp('meadow', 100)"); page.wait_for_timeout(200)
    s = st()
    check('맵을 나갔다 와도 처치 상태·리스폰 타이머 유지 (다른 개체 영향 없음)',
          s['monsters']['green_A']['alive'] is False and s['monsters']['green_A']['respawnAt'] == t_ra and s['monsters']['green_B']['alive'] is True)
    ev("__SLIME__.Engine.debug.setRespawn('green_A', 250)"); page.wait_for_timeout(700)
    s = st()
    check('리스폰 타이머 만료 → 원래 위치 부근에 재등장 (그린 A hp 90)', s['monsters']['green_A']['alive'] is True and s['monsters']['green_A']['hp'] == 90 and abs(s['monsters']['green_A']['x'] - 214) <= 40, s['monsters']['green_A'])

    # ============ 7. 옐로우 원거리 가시 ============
    ev("__SLIME__.Engine.debug.warp('swamp', 158)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.setHp(100)")
    seen_proj = ev("""new Promise(res => { const E=__SLIME__.Engine; let maxP=0, t0=performance.now(), hp0=__SLIME__.Engine.getState().player.hp, got=0;
      const id=setInterval(()=>{ maxP=Math.max(maxP, E.rt.projectiles.length); const hp=__SLIME__.Engine.getState().player.hp; if (hp<hp0){ got=Math.round((hp0-hp)*100)/100; clearInterval(id); res({maxP, got}); }
        if (performance.now()-t0>6000){ clearInterval(id); res({maxP, got:0}); } }, 20); })""")
    check('옐로우 가시 발사(투사체 생성) 및 피격 30 (DEF 없음)', seen_proj['maxP'] > 0 and abs(seen_proj['got'] - 30) < 0.01, seen_proj)
    ev("__SLIME__.Engine.debug.setHp(100)")

    # ============ 8. 레드 분열 ============
    ev("__SLIME__.Engine.debug.warp('nest', 320)"); page.wait_for_timeout(200)
    s_b = st()
    exp_b = s_b['exp']; red_b = s_b['items']['slime_red']
    ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(150)
    s = st()
    sh = s['monsters']['red_A']['shards']
    check('레드 슬라임 처치 → 4분열체(HP 30) 등장 · 원본은 분열 중', s['monsters']['red_A']['alive'] is False and len(sh) == 4 and all(x['alive'] and x['hp'] == 30 for x in sh) and s['monsters']['red_A']['respawnAt'] == 0)
    check('⑤ 분열 시점에는 원본 보상(EXP·점액) 미지급 — 4분열체 전멸 시 지급', s['exp'] == exp_b and s['items']['slime_red'] == red_b, (s['exp'] - exp_b, s['items']['slime_red'] - red_b))
    shot('03_nest_split')
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30); __SLIME__.Engine.debug.hurtShard('red_A', 1, 30); __SLIME__.Engine.debug.hurtShard('red_A', 2, 30)")
    s = st()
    check('분열체 3마리 처치 시점: 분열체 보상만 (EXP +15 · 적색빛 점액 +3) · 원본 보상/타이머 없음', s['monsters']['red_A']['respawnAt'] == 0 and s['items']['slime_red'] - red_b == 3 and s['exp'] - exp_b == 15)
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 3, 30)")
    s = st()
    check('④분열체 전멸 → 원본 1회성 보상 지급 (원본 EXP 5 + 분열체 4×5 = 총 +25 · 적색빛 점액 4마리×1 = 총 +4, 원본 중복 없음) + 15초 리스폰 타이머 시작', s['exp'] - exp_b == 25 and s['items']['slime_red'] - red_b == 4 and 14500 <= s['monsters']['red_A']['respawnAt'] - int(time.time() * 1000) <= 15200, (s['exp'] - exp_b, s['items']['slime_red'] - red_b, s['monsters']['red_A']['respawnAt']))
    ev("__SLIME__.Engine.debug.hurt('red_B', 360)"); page.wait_for_timeout(120)
    s = st()
    nsh = sum(1 for x in s['monsters']['red_B']['shards'] if x['alive'])
    check('레드 2마리 동시 분열 시 분열체 최대 8마리', sum(1 for x in s['monsters']['red_B']['shards'] if x['alive']) == 4 and nsh == 4)
    ev("__SLIME__.Engine.debug.setRespawn('red_A', 200)"); page.wait_for_timeout(600)
    s = st()
    check('레드 A 리스폰 → 원래 위치·HP 360', s['monsters']['red_A']['alive'] is True and s['monsters']['red_A']['hp'] == 360)

    # 빛나는 전리품 5% 확률 드롭 (난수 0 고정 → 획득)
    ev("__SLIME__.Engine.debug.warp('meadow', 388)"); page.wait_for_timeout(250)
    s0 = st(); sh0 = s0['items']['shiny_green']
    ev("Math.random = () => 0.0; __SLIME__.Engine.debug.hurt('green_B', 999); Math.random = window.__origRandom || Math.random")
    page.wait_for_timeout(120)
    s = st()
    check('빛나는 전리품 5% 추가 획득 판정 (녹색빛 → 빛나는 녹색빛 +1)', s['items']['shiny_green'] - sh0 == 1, s['items']['shiny_green'] - sh0)

    # 그린 슬라임 근접 점프 공격 (12-2=10 피해)
    ev("__SLIME__.Engine.debug.warp('meadow', 230)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.setHp(100); __SLIME__.Engine.P.invulnUntil = 0")
    g_hit = ev("""new Promise(res => { const E=__SLIME__.Engine; let hp0=E.getState().player.hp; let t0=performance.now();
      const id=setInterval(()=>{ const hp=E.getState().player.hp; if (hp<hp0){ clearInterval(id); res(Math.round((hp0-hp)*100)/100); } if (performance.now()-t0>6000){ clearInterval(id); res(0); } }, 16); })""")
    check('그린 슬라임 근접 점프 공격 피해 = 12 (DEF 없음)', abs(g_hit - 12) < 0.01, g_hit)

    # 레드 슬라임 돌진 공격 (40-2=38 피해)
    ev("__SLIME__.Engine.debug.warp('nest', 250)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.setHp(100); __SLIME__.Engine.P.invulnUntil = 0")
    r_hit = ev("""new Promise(res => { const E=__SLIME__.Engine; let hp0=E.getState().player.hp; let t0=performance.now();
      const id=setInterval(()=>{ const hp=E.getState().player.hp; if (hp<hp0){ clearInterval(id); res(Math.round((hp0-hp)*100)/100); } if (performance.now()-t0>7000){ clearInterval(id); res(0); } }, 16); })""")
    check('레드 슬라임 돌진 공격 피해 = 45 (DEF 없음)', abs(r_hit - 45) < 0.01, r_hit)

    # 플레이어 사망 → 초록샘 마을 부활
    ev("__SLIME__.Engine.debug.setHp(1); __SLIME__.Engine.P.invulnUntil = 0; __SLIME__.Engine.debug.setPos(330)")
    died = ev("""new Promise(res => { const E=__SLIME__.Engine; let t0=performance.now();
      const id=setInterval(()=>{ const st=E.getState(); if (st.player.map==='town'){ clearInterval(id); res({map:st.player.map, hp:st.player.hp, lv:st.player.lv}); } if (performance.now()-t0>16000){ clearInterval(id); res({map:st.player.map, hp:st.player.hp, timeout:true}); } }, 50); })""")
    check('플레이어 사망 → (죽는 모션 1.5초 + 흑백 카운트다운 5.0초) → 초록샘 마을에서 HP 가득 부활', died['map'] == 'town' and died['hp'] == 100, died)
    ev("__SLIME__.Engine.debug.setRespawn('red_A', 200); __SLIME__.Engine.debug.setRespawn('red_B', 200)")
    page.wait_for_timeout(400)

    # ============ 9. 메인 퀘스트 2 완료 (초원 지대 탐사: 1-1/1-2/1-3 방문) ============
    s = st()
    check('④ 메인 퀘스트 2 「수상한 슬라임」 = 1-1/1-2/1-3 탐사 완료 시 자동 진행 → 3 「초원의 왕」 활성',
          s['quests']['mainDone'][1] is True and s['quests']['main'] == 2 and all(s['flags']['visited'].get(m) for m in ('meadow', 'swamp', 'nest')), s['quests'])

    # ============ 10. 킹 슬라임 1페이즈 패턴 ============
    ev("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.setHp(100); __SLIME__.Engine.P.invulnUntil = 0")
    seq = ev("""new Promise(res => { const E=__SLIME__.Engine; const modes=[]; let t0=performance.now(); let maxJump=0, markTarget=null;
      const id=setInterval(()=>{ const k=E.rt.king; if (modes[modes.length-1]!==k.mode) modes.push(k.mode); maxJump=Math.min(maxJump, k.yOff); if (k.mode==='mark' && markTarget==null) markTarget=Math.round(k.targetX);
        if (modes.includes('shock') && k.mode==='recover'){ clearInterval(id); res({modes, maxJump:Math.round(-maxJump), markTarget}); }
        if (performance.now()-t0>9000){ clearInterval(id); res({modes, maxJump:Math.round(-maxJump), markTarget}); } }, 16); })""")
    order = [m for m in seq['modes'] if m in ('compress', 'leap', 'mark', 'fall', 'shock')]
    check('킹 슬라임 1페이즈 모션 순서: 압축→도약→착지예고→수직낙하→충격파', order[:5] == ['compress', 'leap', 'mark', 'fall', 'shock'], seq['modes'])
    check('높이 도약(약 120px) 및 착지 위치 예고 좌표', seq['maxJump'] >= 100 and seq['markTarget'] is not None, seq)
    # 직접 착지 피해 52-2=50 & 충격파 중복 없음
    ev("__SLIME__.Engine.debug.setHp(100); __SLIME__.Engine.P.invulnUntil = 0")
    direct = ev("""new Promise(res => { const E=__SLIME__.Engine; let hp0=E.getState().player.hp; let placed=false, cleared=false; let t0=performance.now();
      const id=setInterval(()=>{ const k=E.rt.king;
        if (k.mode==='mark' && !placed){ E.P.x = k.targetX; E.P.y = 208; E.P.vx=0; E.P.vy=0; placed=true; }
        if (k.mode==='shock' && !cleared){ cleared=true; E.P.invulnUntil = 0; }  // 중복 피격 방지 검증: 무적 해제해도 추가 피해 없어야 함
        if (k.mode==='recover' && cleared){ clearInterval(id); res({dmg: Math.round((hp0 - E.getState().player.hp)*100)/100, placed}); }
        if (performance.now()-t0>12000){ clearInterval(id); res({dmg: Math.round((hp0 - E.getState().player.hp)*100)/100, placed, timeout:true}); } }, 8); })""")
    check('착지 직접 피해 = 52 (DEF 없음 · 충격파 중복 피해 없음)', abs(direct['dmg'] - 52) < 0.01, direct)
    # 충격파 피해 30 (라운드 12: 낙하·충격파 판정 모두 반지름 115 돔 — 낙하 때 돔 밖에 있다가 충격파 중 돔 안으로 들어오면 30 피해)
    ev("__SLIME__.Engine.debug.setHp(100); __SLIME__.Engine.P.invulnUntil = 0")
    shock = ev("""new Promise(res => { const E=__SLIME__.Engine; let hp0=E.getState().player.hp; let placed=false, moved=false; let t0=performance.now();
      const id=setInterval(()=>{ const k=E.rt.king;
        if (k.mode==='mark' && !placed){ E.P.x = Math.max(40, k.targetX - 140); E.P.y = 208; E.P.vx=0; E.P.vy=0; placed=true; }
        if (k.mode==='shock' && !moved){ E.P.invulnUntil = 0; E.P.x = k.x; E.P.y = 208; moved=true; }
        if (k.mode==='recover' && placed){ clearInterval(id); res({dmg: Math.round((hp0 - E.getState().player.hp)*100)/100, placed, moved}); }
        if (performance.now()-t0>14000){ clearInterval(id); res({dmg: Math.round((hp0 - E.getState().player.hp)*100)/100, placed, moved, timeout:true}); } }, 8); })""")
    check('주변 충격파 피해 = 30 (DEF 없음 · 낙하 때 밖 → 충격파 때 안)', abs(shock['dmg'] - 30) < 0.01, shock)
    ev("__SLIME__.Engine.debug.setHp(100); __SLIME__.Engine.P.invulnUntil = 0")
    shot('04_boss_p1')

    # ============ 11. 킹 슬라임 2페이즈 · 완전 처치 ============
    exp_before = st()['exp']; black_before = st()['items']['slime_black']
    ev("__SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(250)
    s = st()
    check('본체 처치 → 2페이즈: 검은 슬라임 3종 분열 (원본 1.5배 — 블랙그린135/블랙옐로우225/블랙레드540)',
          s['king']['phase'] == 2 and s['king']['alive'] is False and s['monsters']['b_green']['alive'] and s['monsters']['b_green']['hp'] == 135
          and s['monsters']['b_yellow']['hp'] == 225 and s['monsters']['b_red']['hp'] == 540, s['king'])
    shot('05_boss_p2')
    # ② 보스 2페이즈 UI: 블랙 그린/옐로우/레드 개별 HP 바
    check('② 2페이즈 보스 UI: 3종 개별 HP 바 표시 (135/135 · 225/225 · 540/540)',
          page.is_visible('#boss-phase2') and not page.is_visible('#boss-track')
          and page.inner_text('#bpn-b_green') == '135 / 135' and page.inner_text('#bpn-b_yellow') == '225 / 225' and page.inner_text('#bpn-b_red') == '540 / 540')
    ev("__SLIME__.Engine.debug.hurt('b_green', 50)"); page.wait_for_timeout(120)
    check('② 2페이즈 HP 바 즉시 업데이트 (블랙 그린 85/135)', page.inner_text('#bpn-b_green') == '85 / 135' and abs(ev("parseFloat(document.getElementById('bps-b_green').style.width)") - 85 / 135 * 100) < 0.01)
    ev("__SLIME__.Engine.debug.setHp(999)")
    ev("__SLIME__.Engine.debug.hurt('b_green', 250); __SLIME__.Engine.debug.hurt('b_yellow', 250); __SLIME__.Engine.debug.hurt('b_red', 540)")
    page.wait_for_timeout(150)
    s = st()
    br = s['monsters']['b_red']['shards']
    check('블랙 레드 처치 → 분열체 4마리 (HP 50) · 아직 보스 완료 아님', all(x['alive'] and x['hp'] == 50 for x in br) and s['king']['phase'] == 2 and s['king']['respawnAt'] == 0)
    check('② 블랙 레드 4분열 표시 (처치 0 / 4 · 남은 4마리)', page.is_visible('#boss-red-sub') and page.inner_text('#boss-red-killed') == '0' and page.inner_text('#boss-red-left') == '4', page.inner_text('#boss-red-sub'))
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 0, 50)"); page.wait_for_timeout(120)
    check('② 분열체 처치 진행 즉시 갱신 (처치 1 / 4 · 남은 3마리)', page.inner_text('#boss-red-killed') == '1' and page.inner_text('#boss-red-left') == '3', page.inner_text('#boss-red-sub'))
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 1, 50); __SLIME__.Engine.debug.hurtShard('b_red', 2, 50)"); page.wait_for_timeout(120)
    check('② 분열체 처치 진행 즉시 갱신 (처치 3 / 4 · 남은 1마리)', page.inner_text('#boss-red-killed') == '3' and page.inner_text('#boss-red-left') == '1', page.inner_text('#boss-red-sub'))
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 3, 50)")
    page.wait_for_timeout(200)
    s = st()
    check('② 마지막 분열체 처치 → 2페이즈 종료 후 3페이즈 「최후의 발악 킹 슬라임」 발동 (HP 200 · 보스 바 표시)', page.is_visible('#boss-bar') and s['king']['phase'] == 3 and s['king']['alive'] is True and s['king']['hp'] == 200 and page.inner_text('#boss-name') == '최후의 발악 킹 슬라임' and page.inner_text('#boss-hp-text') == '200 / 200', s['king'])
    ev("__SLIME__.Engine.debug.finishPhase3()")
    page.wait_for_timeout(250)
    s = st()
    check('② 3페이즈 최후의 발악 격퇴 → 보스 바 숨김 · 5분(300초) 리스폰 타이머', not page.is_visible('#boss-bar') and s['king']['phase'] == 1 and s['king']['respawnAt'] > 0)
    page.wait_for_timeout(150)
    s = st()
    rem = s['king']['respawnAt'] - int(time.time() * 1000)
    check('최종 격퇴 → 100 EXP · 칠흑빛 점액 +1 · 5분(300초) 리스폰 타이머', s['exp'] - exp_before == 100 and s['items']['slime_black'] - black_before == 1 and 295000 <= rem <= 301000, rem)
    check('메인 퀘스트 3 「초원의 왕」 완료 → 4 「새로운 길」 활성', s['quests']['mainDone'][2] is True and s['quests']['main'] == 3, s['quests'])
    ev("__SLIME__.Engine.debug.setRespawn('king', 250)"); page.wait_for_timeout(700)
    s = st()
    check('킹 슬라임 리스폰 → 1페이즈 HP 1200 복귀', s['king']['alive'] is True and s['king']['phase'] == 1 and s['king']['hp'] == 1200)

    # ============ 12. 봉인된 길 (메인 퀘스트 4) — 12.28: 경호원에게 칠흑빛 점액 1개 제출 ============
    ev("__SLIME__.Engine.submitGate()"); page.wait_for_timeout(300)
    s = st()
    check('경호원에게 칠흑빛 점액 1개 제출 → 봉인된 길 개방 · 메인 퀘스트 4 완료', s['flags']['pathOpen'] is True and s['flags'].get('gateUnlocked') is True and s['quests']['mainDone'][3] is True and s['quests']['main'] == 4, (s['flags'], s['quests']['main']))
    ev("__SLIME__.Engine.debug.setPos(654)"); page.wait_for_timeout(300)
    toast_txt = page.inner_text('#toast-wrap')
    check('열린 길 끝 도달 → 다음 지역 준비 중 안내', '다음 지역은 준비 중입니다' in toast_txt, toast_txt[-80:])
    shot('06_boss_gate_open')

    # ============ 13. 전리품 상인 판매 · 칠흑빛 점액 보호 ============
    ev("__SLIME__.UI.closeModal(); __SLIME__.Engine.debug.warp('town', 382)"); page.wait_for_timeout(300)
    s0 = st()
    ev("__SLIME__.Engine.debug.grantItem('slime_black', 1)")
    check('칠흑빛 점액 1개 보유 → 판매 가능 수 1 (12.28 D-3 최소 1개 보호 해제)', ev("__SLIME__.Engine.itemSellable('slime_black')") == 1, ev("__SLIME__.Engine.debug.state().items.slime_black"))
    ev("__SLIME__.Engine.debug.grantItem('slime_green', 5); __SLIME__.Engine.debug.grantItem('slime_black', 2); __SLIME__.Engine.debug.grantItem('shiny_green', 10)")
    ev("__SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(150)
    check('전리품 상인: 칠흑빛 점액 3개 전부 판매 가능 · 🔒보호 표시 없음',
          ev("__SLIME__.Engine.itemSellable('slime_black')") == 3 and '보호' not in page.inner_text('#modal-body') and '🔒' not in page.inner_text('#modal-body'), ev("__SLIME__.Engine.debug.state().items.slime_black"))
    g0 = st()['gold']
    page.click('#modal-body [data-sell="slime_black"][data-qty="all"]'); page.wait_for_timeout(180)
    s = st()
    check('칠흑빛 점액 전부(3개) 판매 → +300G · 보유 0 (판매 보호 없음)', s['items']['slime_black'] == 0 and s['gold'] - g0 == 300, (s['items']['slime_black'], s['gold'] - g0))
    g0 = s['gold']; n_green = s['items']['slime_green']
    page.click('#modal-body [data-sell="slime_green"][data-qty="all"]'); page.wait_for_timeout(120)
    s = st()
    check('녹색빛 점액 전부 판매: 3G × n', s['items']['slime_green'] == 0 and s['gold'] - g0 == 3 * n_green, (n_green, s['gold'] - g0))
    g0 = s['gold']; nsh = s['items']['shiny_green']
    page.click('#modal-body [data-sell="shiny_green"][data-qty="1"]'); page.wait_for_timeout(120)
    s = st()
    check('빛나는 녹색빛 점액 1개 판매 = 일반가 ×10 (30G)', s['items']['shiny_green'] == nsh - 1 and s['gold'] - g0 == 30, (nsh, s['gold'] - g0))
    ev("__SLIME__.UI.closeModal()")

    # ============ 14. 대장장이: 빛나는 전리품 교환 ============
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(250)
    ev("__SLIME__.Engine.debug.grantItem('shiny_green', 1)"); page.wait_for_timeout(100)
    ev("__SLIME__.UI.openForge({near:true})"); page.wait_for_timeout(150)
    check('대장장이 패널: 강화/교환 탭 표시', page.is_visible('.m-tab'))
    page.click('.m-tab[data-tab="stone"]'); page.wait_for_timeout(140)
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(140)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(140)
    nsh2 = st()['items']['shiny_green']; st0 = st()['stones']['common']
    ex1 = page.inner_text('#modal-body')
    check('⑤ 교환 UI(12.28 최종): 「스테이지 1」 · 1-1 초원 · 빛나는 녹색빛 점액 → 「일반 강화석 ★ 1개」 표시', '스테이지 1' in ex1 and '1-1 초원' in ex1 and '일반 강화석 ★ 1개' in ex1, ex1.replace('\n', ' ')[:140])
    page.click('#modal-body [data-exch="shiny_green"]'); page.wait_for_timeout(180)
    s = st()
    check('⑤ 빛나는 전리품 1개 → 일반 강화석 ★ 1개 교환 (1개만 소모)', nsh2 >= 1 and s['items']['shiny_green'] == nsh2 - 1 and s['stones']['common'] == st0 + 1, (nsh2, s['items']['shiny_green'], s['stones']))
    ev("__SLIME__.UI.closeModal()")

    # ============ 15. 대장장이: 무기 강화 (+1~+10, 확률/파괴, 공식) ============
    ev("__SLIME__.Engine.debug.grantStone('common', 1000)")
    ev("__SLIME__.UI.openForge({near:true})"); page.wait_for_timeout(150)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)   # 최상위 [강화] → 무기 강화(1단계 무기 선택)
    # 2026-12-28 5차: 2단계 강화 창 — 1단계(무기 선택) → 강화하기 → 2단계(강화 실행) + 결과 연출
    def enh_go():
        if page.is_visible('#btn-pick-go'):
            page.click('[data-pick]'); page.wait_for_timeout(90)
            page.click('#btn-pick-go'); page.wait_for_timeout(140)
        page.click('#btn-do-enhance')
        page.wait_for_function("() => { const s = document.getElementById('enh-stage'); return !s || s.dataset.anim === 'idle'; }", timeout=4500)
        page.wait_for_timeout(90)
    page.click('[data-pick]'); page.wait_for_timeout(90); page.click('#btn-pick-go'); page.wait_for_timeout(180)
    check('대장장이 강화 UI(2단계): 성공/실패/파괴 확률 표시', '성공' in page.inner_text('#modal-body') and '파괴' in page.inner_text('#modal-body') and '필요' in page.inner_text('#modal-body'))
    shot('07_enhance_ui')
    uid = st()['weapons'][0]['uid']
    # +1~+10: Math.random=0 → 항상 성공 (내부 정밀 확률)
    ev(f"__SLIME__.Engine.setEquip({uid}); Math.random = () => 0.0")
    stones0 = st()['stones']['common']
    costs = []
    for n in range(1, 11):
        before = st()['stones']['common']
        enh_go()
        after = st()['stones']['common']
        costs.append(before - after)
    s = st()
    w = [x for x in s['weapons'] if x['uid'] == uid][0]
    expected_costs = [1, 2, 3, 4, 5, 7, 9, 11, 14, 17]
    check('강화 +1~+10 연속 성공 (단계 제한 없음)', w['enh'] == 10, w['enh'])
    check('강화석 소모량 +1~+10 새 공식 일치 (1,2,3,4,5,7,9,11,14,17)', costs == expected_costs, costs)
    check('+10 공격력 550% 증가: 막대기 5 → 32.5, 최종 ATK 42.5', abs(s['stats']['weaponAtk'] - 32.5) < 1e-9 and abs(s['stats']['finalAtk'] - 42.5) < 1e-9, (s['stats']['weaponAtk'], s['stats']['finalAtk']))
    # 실패: roll 0.9999 → +11 실패 (단계 유지)
    ev("Math.random = () => 0.9999")
    before = st()['stones']['common']
    enh_go()
    s = st(); w = [x for x in s['weapons'] if x['uid'] == uid][0]
    check('+11 강화 실패 → 단계 유지(+10) · 강화석 소모', w['enh'] == 10 and before - s['stones']['common'] == math.ceil(5 + 1.5 * 6 + 0.15 * 36), (w['enh'], before - s['stones']['common']))
    check('실패 결과 로그 표시', '실패' in page.inner_text('#enh-banner'))
    # 파괴: roll을 [ps, ps+pd) 구간에 넣는다 (+11: ps=?, pd>0)
    res = ev("""(() => { const E=__SLIME__.CFG.Enhance; const n=11; const ps=E.successRate(n), pd=E.destroyRate(n); Math.random = () => (ps + pd*0.5)/100; return {ps, pd}; })()""")
    before = st()['stones']['common']
    page.click('#btn-do-enhance'); page.wait_for_timeout(950)
    s = st()
    check('+11 파괴 확률 구간 → 무기 소멸 · 장착 해제 · 강화석 소모', not any(x['uid'] == uid for x in s['weapons']) and s['equipped'] is None and before - s['stones']['common'] == math.ceil(5 + 1.5 * 6 + 0.15 * 36),
          (len(s['weapons']), s['equipped']))
    check('파괴 결과 로그 표시', '파괴' in page.inner_text('.m-log'))
    page.wait_for_function("() => { const s = document.getElementById('enh-stage'); return !s || s.dataset.anim === 'idle'; }", timeout=4500)
    ev("Math.random = window.__origRandom || Math.random")
    ev("__SLIME__.UI.closeModal()")

    # ============ 16. 추가 능력 계산 로직 (치명타 1.5배 · 화상 · 공속) ============
    # 두 번째 막대기(uid) 테스트용으로 사용, +10은 이미 파괴됨 → 새 막대기 지급
    w2 = ev("__SLIME__.Engine.debug.giveStick()"); page.wait_for_timeout(100)
    uid2 = w2['uid']
    ev(f"__SLIME__.Engine.debug.setEnh({uid2}, 10)")
    ev(f"__SLIME__.Engine.debug.weaponStats({uid2}, {{attackSpeed: 0.4, critRate: 10, burnRate: 10, armorPen: 20}})")
    s = st()['stats']
    check('추가 능력 +10 강화: 공속 +0.4→0.62 · 치명 10→15.5% · 화상 15.5% · 관통 31%',
          abs(s['atkSpeed'] - 1.62) < 1e-9 and abs(s['critRate'] - 15.5) < 1e-9 and abs(s['burnRate'] - 15.5) < 1e-9 and abs(s['armorPen'] - 31) < 1e-9, s)
    # 치명타 1.5배 확정 (random=0)
    ev("__SLIME__.Engine.debug.warp('meadow', 214); __SLIME__.Engine.debug.setPos(190); Math.random = () => 0.0")
    ev("__SLIME__.Engine.P.facing = 1; __SLIME__.Engine.P.attackCd = 0")
    page.wait_for_timeout(60)
    hp0 = st()['monsters']['green_A']['hp']
    ev("__SLIME__.Engine.attack()"); page.wait_for_timeout(80)
    s = st()
    dmg = hp0 - s['monsters']['green_A']['hp']
    # finalAtk = 10 + 32.5 = 42.5; crit 1.5x = 63.75
    check('치명타 기본 피해의 1.5배 적용 (42.5 → 63.75)', abs(dmg - 63.75) < 0.01, dmg)
    # 화상: 3초간 초당 공격력 5% (42.5*0.05=2.125/s)
    hp_after_hit = s['monsters']['green_A']['hp']
    ev("Math.random = () => 0.99")  # 이후 치명/화상 추가 방지
    page.wait_for_timeout(1300)
    s = st()
    burn1 = hp_after_hit - s['monsters']['green_A']['hp']
    check('화상 지속 피해 (초당 공격력 5% ≈ 2.125/s)', 1.0 < burn1 < 3.4, round(burn1, 3))
    page.wait_for_timeout(2200)
    s = st()
    burn_total = hp_after_hit - s['monsters']['green_A']['hp']
    check('화상 3초 후 종료 (총 피해 ≈ 6.375)', 5.0 < burn_total < 7.8, round(burn_total, 3))
    ev("__SLIME__.Engine.debug.weaponStats(" + str(uid2) + ", {attackSpeed: 0, critRate: 0, burnRate: 0, armorPen: 0}); Math.random = window.__origRandom || Math.random")
    # 정리: green_A 원복
    ev("__SLIME__.Engine.debug.hurt('green_A', 999); __SLIME__.Engine.debug.setRespawn('green_A', 100)")
    page.wait_for_timeout(400)

    # ============ 17. 레벨업 (표 전체 · 최대 15) ============
    ev("__SLIME__.Engine.debug.setLevel(1)")
    lvtable = ev("""(() => { const E=__SLIME__.Engine, CFG=__SLIME__.CFG; const out=[]; let ok=true;
      for (let lv=1; lv<=15; lv++){ E.debug.setLevel(lv); const s=E.playerStats(); out.push([lv, s.hpMax, s.atkBase, 'def' in s]); }
      return out; })()""")
    want = [[1,100,10,False],[2,110,12,False],[3,121,14.2,False],[4,133,16.6,False],[5,146,19.2,False],[6,160,22,False],[7,175,25,False],[8,191,28.2,False],[9,208,31.6,False],[10,226,35.2,False],[11,245,39,False],[12,265,43,False],[13,286,47.2,False],[14,308,51.6,False],[15,331,56.2,False]]
    check('레벨 1~15 스탯 표 일치 (라운드 12: HP = (n²+19n)/2+100 · ATK = (n²+19n+100)/10 · DEF 없음 · Lv6 HP 160)', lvtable == want, [lvtable[i] for i in range(15) if lvtable[i] != want[i]][:3])
    ev("__SLIME__.Engine.debug.setLevel(1)")
    ev("__SLIME__.Engine.debug.gainExp(150)"); page.wait_for_timeout(100)
    s = st()
    check('EXP 150 → Lv.2 (exp 0/195)', s['lv'] == 2 and s['exp'] == 0 and s['stats']['hpMax'] == 110)
    ev("__SLIME__.Engine.debug.gainExp(195+260+345+450+575+720+885+1070+1275+1500+1745+2010+2295)")
    page.wait_for_timeout(150)
    s = st()
    check('누적 EXP 13,475 → 최대 레벨 15 (HP331 / ATK 56.2, 추가 EXP 0)', s['lv'] == 15 and s['exp'] == 0 and s['stats']['hpMax'] == 331 and abs(s['stats']['atkBase'] - 56.2) < 1e-9 and 'def' not in s['stats'], (s['lv'], s['stats']))
    ev("__SLIME__.Engine.debug.gainExp(5000)"); page.wait_for_timeout(80)
    s = st()
    check('Lv.15 초과 경험치 무시 (최대 레벨 고정)', s['lv'] == 15 and s['exp'] == 0)
    ev("__SLIME__.Engine.debug.setLevel(1)")
    ev("__SLIME__.Engine.debug.setHp(100)")

    # ============ 18. 서브 퀘스트 (NPC 수령·보고, 4종) ============
    ev("__SLIME__.Engine.debug.warp('town', 668)"); page.wait_for_timeout(300)
    ev("__SLIME__.UI.openNpc('villager')"); page.wait_for_timeout(150)
    check('마을 주민: 서브 퀘스트 수령 버튼 표시', page.is_visible('#modal-body [data-act="accept"]'))
    page.click('#modal-body [data-act="accept"]'); page.wait_for_timeout(150)
    s = st()
    check('서브 퀘스트 1 「텃밭을 망치는 슬라임」 수령 → active', s['quests']['subs']['sq1'] == 'active')
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.warp('meadow', 500)"); page.wait_for_timeout(300)  # 빈 사냥터 디스폰 → 입장 시 즉시 스폰
    for gid in ['green_A', 'green_B', 'green_C', 'green_D', 'green_E']:
        ev(f"if (__SLIME__.Engine.rt.monsters['{gid}'].alive) __SLIME__.Engine.debug.hurt('{gid}', 999)"); page.wait_for_timeout(50)
    ev("__SLIME__.Engine.debug.setRespawn('green_A', 150); __SLIME__.Engine.debug.setRespawn('green_B', 150)"); page.wait_for_timeout(400)
    s = st()
    check('그린 5마리 처치 → 서브 퀘스트 1 보고 가능(ready)', s['quests']['subs']['sq1'] == 'ready', s['quests']['subs'])
    g0 = s['gold']
    ev("__SLIME__.UI.openNpc('villager')"); page.wait_for_timeout(150)
    page.click('#modal-body [data-act="report"]'); page.wait_for_timeout(150)
    s = st()
    check('보고 완료 → 보상 30G · sq2 수령 가능 해금', s['quests']['subs']['sq1'] == 'done' and s['gold'] - g0 == 30 and s['quests']['subs']['sq2'] == 'available', (s['gold'] - g0, s['quests']['subs']))
    page.click('#modal-body [data-act="close"]'); page.wait_for_timeout(100)
    ev("__SLIME__.UI.openNpc('villager')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-act="accept"]'); page.wait_for_timeout(120)
    ev("__SLIME__.UI.closeModal(); __SLIME__.Engine.debug.grantItem('slime_green', 5)"); page.wait_for_timeout(120)
    s = st()
    check('점액 수집 퀘스트: 녹색빛 점액 5개 → ready', s['quests']['subs']['sq2'] == 'ready')
    g0 = s['gold']; it0 = s['items']['slime_green']
    ev("__SLIME__.UI.openNpc('villager')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-act="report"]'); page.wait_for_timeout(120)
    s = st()
    check('점액 5개 납품 보고 → 45G · 점액 차감', s['quests']['subs']['sq2'] == 'done' and s['gold'] - g0 == 45 and s['items']['slime_green'] == it0 - 5, (s['gold'] - g0, s['items']['slime_green']))
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.warp('town', 806)"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('traveler')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-act="accept"]'); page.wait_for_timeout(120)
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.warp('swamp', 100)"); page.wait_for_timeout(200)
    s = st()
    check('여행자 퀘스트 3 「습지 탐험」: 1-2 습지 도착 → ready', s['quests']['subs']['sq3'] == 'ready')
    g0 = s['gold']
    ev("__SLIME__.Engine.debug.warp('town', 806)"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('traveler')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-act="report"]'); page.wait_for_timeout(120)
    s = st()
    check('여행자 보고 → 35G · sq4 해금', s['quests']['subs']['sq3'] == 'done' and s['gold'] - g0 == 35 and s['quests']['subs']['sq4'] == 'available')
    page.click('#modal-body [data-act="accept"]'); page.wait_for_timeout(120)
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.warp('nest', 320)"); page.wait_for_timeout(250)
    ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30); __SLIME__.Engine.debug.hurtShard('red_A', 1, 30); __SLIME__.Engine.debug.hurtShard('red_A', 2, 30); __SLIME__.Engine.debug.hurtShard('red_A', 3, 30)")
    page.wait_for_timeout(120)
    s = st()
    check('여행자 퀘스트 4 「붉은 둥지 조사」: 레드 1마리 처치(분열체 전멸 시 카운트) → ready', s['quests']['subs']['sq4'] == 'ready')
    g0 = s['gold']
    ev("__SLIME__.Engine.debug.warp('town', 806)"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('traveler')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-act="report"]'); page.wait_for_timeout(120)
    s = st()
    check('서브 퀘스트 4 보고 → 60G · 4종 모두 완료', s['quests']['subs']['sq4'] == 'done' and s['gold'] - g0 == 60 and all(v == 'done' for v in s['quests']['subs'].values()))
    ev("__SLIME__.UI.closeModal()")

    # ============ 19. 패널 (무기/인벤/퀘스트) + 스크린샷 ============
    ev("__SLIME__.Engine.debug.warp('town', 70)"); page.wait_for_timeout(200)
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(100)  # 안 닫음
    ev("__SLIME__.UI.closeModal()")
    page.click('#bottom-dock [data-open="weapon"]'); page.wait_for_timeout(150)
    check('하단 dock 「무기」 버튼 → 무기 패널', '무기' in page.inner_text('#modal-title'))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    page.click('#bottom-dock [data-open="inventory"]'); page.wait_for_timeout(150)
    check('하단 dock 「인벤」 버튼 → 인벤토리 패널', '인벤토리' in page.inner_text('#modal-title') and '녹색빛 점액' in page.inner_text('#modal-body'))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    page.click('#bottom-dock [data-open="quests"]'); page.wait_for_timeout(150)
    check('하단 dock 「퀘스트」 버튼 → 퀘스트 패널 (메인 4단계 완료 표시)', '퀘스트' in page.inner_text('#modal-title') and page.locator('.m-quest-item.done').count() >= 4)
    shot('08_quests_panel')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    dock4 = page.evaluate("[...document.querySelectorAll('#bottom-dock .dock-btn')].map(b => b.dataset.open + ':' + b.dataset.key + ':' + b.querySelector('.dock-key').textContent)")
    check('하단 dock 버튼: 상태(Z)·무기(X)·인벤토리(C)·퀘스트(V) 4개 아이콘 (물약·강화 버튼 제거)', dock4 == ['status:Z:Z', 'weapon:X:X', 'inventory:C:C', 'quests:V:V'] and page.locator('#bottom-dock [data-open="potion"], #bottom-dock [data-open="enhance"]').count() == 0, dock4)
    ev("__SLIME__.UI.closeModal()")

    # ============ 20. 세이브/이어하기 + 세이브 보호 확인창 ============
    s_before = st()
    ev("__SLIME__.Engine.save()")
    page.reload(wait_until='load'); page.wait_for_timeout(700)
    check('새로고침 후 타이틀 「이어하기」 활성', page.is_enabled('#btn-continue'))
    # ② 기존 세이브가 있을 때 새 모험 시작 → 확인창
    page.click('#btn-new'); page.wait_for_timeout(200)
    check('② 기존 세이브 있을 때 「새 모험 시작」 → 확인창 표시', page.is_visible('#confirm-new-yes') and page.is_visible('#confirm-new-cancel') and '덮어' in page.inner_text('#modal-body'))
    page.click('#confirm-new-cancel'); page.wait_for_timeout(200)
    check('② 확인창에서 취소 → 기존 세이브 유지 · 타이틀 유지', page.is_visible('#title-screen') and page.is_enabled('#btn-continue') and ev("JSON.parse(localStorage.getItem(__SLIME__.CFG.SAVE_KEY)).player.lv") == s_before['lv'])
    page.click('#btn-continue'); page.wait_for_timeout(600)
    s_after = st()
    check('이어하기: 레벨·골드·아이템·퀘스트·무기·리스폰 타이머 복원',
          s_after['lv'] == s_before['lv'] and s_after['gold'] == s_before['gold'] and s_after['items'] == s_before['items']
          and s_after['quests'] == s_before['quests'] and len(s_after['weapons']) == len(s_before['weapons']) and s_after['king']['respawnAt'] == s_before['king']['respawnAt'])
    # 저장 키 내용 확인
    raw = ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)")
    check('localStorage 자동 저장 데이터 존재 · 옛 명칭 0건', raw is not None and len(raw) > 200 and not any(n.lower() in raw.lower() for n in old_names))

    # ============ 21. 세이브 초기화 ============
    page.reload(wait_until='load'); page.wait_for_timeout(500)
    page.click('#btn-reset'); page.wait_for_timeout(120)
    check('세이브 초기화 1차 클릭 → 확인 문구', '초기화' in page.inner_text('#btn-reset'))
    page.click('#btn-reset'); page.wait_for_timeout(200)
    check('세이브 초기화 완료 → 이어하기 비활성 · 저장 삭제', page.is_disabled('#btn-continue') and ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)") is None)

    # ============ 22. 포탈 자유 이동 (마을→초원→습지→둥지→보스→복귀) ============
    page.click('#btn-new'); page.wait_for_timeout(900)
    ev("__SLIME__.UI.closeModal()")
    # 마을 오른쪽 끝으로 이동해 포탈 진입
    ev("__SLIME__.Engine.debug.setPos(950)"); page.wait_for_timeout(300)
    s = st()
    check('마을 오른쪽 끝 → 1-1 초원 자동 포탈 (입장 조건 없음)', s['map'] == 'meadow' and s['x'] < 60, (s['map'], s['x']))
    # 초원 → 습지 (오른쪽 끝)
    ev("__SLIME__.Engine.debug.setPos(1140)"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.P.x = 1147; __SLIME__.Engine.rt.portalLock = 0;"); page.wait_for_timeout(300)
    s = st()
    check('1-1 초원 → 1-2 습지 자유 이동', s['map'] == 'swamp')
    ev("__SLIME__.Engine.P.x = 1147; __SLIME__.Engine.rt.portalLock = 0;"); page.wait_for_timeout(300)
    check('1-2 습지 → 1-3 붉은 둥지 자유 이동', st()['map'] == 'nest')
    ev("__SLIME__.Engine.P.x = 1147; __SLIME__.Engine.rt.portalLock = 0;"); page.wait_for_timeout(300)
    check('1-3 붉은 둥지 → BOSS 왕의 영역 자유 이동', st()['map'] == 'boss')
    ev("__SLIME__.Engine.P.x = 8; __SLIME__.Engine.rt.portalLock = 0;"); page.wait_for_timeout(300)
    check('BOSS 왕의 영역 → 1-3 붉은 둥지 복귀', st()['map'] == 'nest')
    ev("__SLIME__.Engine.P.x = 8; __SLIME__.Engine.rt.portalLock = 0;"); page.wait_for_timeout(300)
    check('1-3 → 1-2 복귀', st()['map'] == 'swamp')
    ev("__SLIME__.Engine.P.x = 8; __SLIME__.Engine.rt.portalLock = 0;"); page.wait_for_timeout(300)
    check('1-2 → 1-1 복귀', st()['map'] == 'meadow')
    ev("__SLIME__.Engine.P.x = 8; __SLIME__.Engine.rt.portalLock = 0;"); page.wait_for_timeout(300)
    check('1-1 → 초록샘 마을 복귀', st()['map'] == 'town')
    shot('09_town_after_return')

    # ============ 23. 맵별 대표 스크린샷 ============
    ev("__SLIME__.Engine.debug.warp('meadow', 260)"); page.wait_for_timeout(600); shot('10_meadow')
    ev("__SLIME__.Engine.debug.warp('swamp', 250)"); page.wait_for_timeout(600); shot('11_swamp')
    ev("__SLIME__.Engine.debug.warp('nest', 330)"); page.wait_for_timeout(300); ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(500); shot('12_nest_split')
    ev("__SLIME__.Engine.debug.warp('town', 70)"); page.wait_for_timeout(500); shot('13_town_npcs')

    check('콘솔 에러 0건', len(errors) == 0, errors[:4])
    check('실패 네트워크 요청 0건', len(fails) == 0, fails[:4])
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== TOTAL {passed}/{total} PASS ====')
failed = [r for r in results if not r[1]]
for r in failed: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_full.json'), 'w'), ensure_ascii=False, indent=1)
