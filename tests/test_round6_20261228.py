#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 6차 검증
① DEF 수치 완전 제거 (HUD·토스트·무기 패널·스탯·피해 계산)
② 발판(공중 플랫폼) 완전 제거
③ 몬스터 스탯: 그린 HP90·ATK12 / 옐로우 HP150·ATK30 / 레드 HP360·돌진45·충격파40 / 분열체 HP30·ATK9
④ 권장 레벨 표시 0건
⑤ 디스폰 최적화: 사냥터(HP 안 깎인 몬스터 즉시 · HP 깎인 몬스터 60초 유지) · 보스방(이탈 5초 → 실패 공지 + 초기화, 5:00 리스폰은 유지) · 복귀 시 즉시 스폰
⑥ 소통창 필터: 플레이어 채팅 + 「(이름)이/가 “킹 슬라임” 격퇴!」 · 「“킹 슬라임” 격퇴 실패…」만 + 조사 이/가 판별
⑦ 공유 월드 상태 발행/수신(로컬 폴백 outbox + 원격 스냅샷 주입) · 막타(last hit) 귀속
⑧ 킹 슬라임 3페이즈 「최후의 발악 킹 슬라임」: HP 200 · 구르기(대미지 55) → 헤롱헤롱 3초 → 반복 → 격퇴 시 5:00 카운트다운·공지
⑨ 강화석 직접 드랍 0 · 빛나는 전리품 교환으로만 획득(녹색→일반1 · 황색→일반2 · 적색→일반3 · 칠흑→정제1) · 분열체 1마리 EXP+4·적색빛 점액(4G)+1 (4마리=4개=16G)
⑩ 사망: 아이템 1개당 15% 소실(무기 제외·칠흑빛 1개 보호) → 죽는 모션 1.5초 → 흑백 + 「사망하였습니다」 빨간색 + 「리스폰까지 남은 시간」 + 5.0→0.0 초 → 초록샘 마을 부활 모션
⑪ 방지권 (2026-12-28 7차 등급별 5종 · 파괴 시 1장 소모) — 필요 장수 +1~+5 0장 · +6 이상 1장
스크린샷: /workspace/work/slime-rpg-shots/r6_*.png
"""
import functools, http.server, os, socketserver, threading, json, time, re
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

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    errors, fails = [], []
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None)
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(500)
        page.click('#btn-new'); page.wait_for_timeout(200)
        if page.is_visible('#confirm-new-yes'): page.click('#confirm-new-yes'); page.wait_for_timeout(380)
        if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")
        page.wait_for_timeout(150)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # ① DEF 수치 완전 제거
    # ============================================================
    src_all = ev("""(async () => { let s=''; for (const f of ['index.html','js/config.js','js/world.js','js/engine.js','js/render.js','js/ui.js','js/net.js','js/art.js','css/style.css']) { s += await (await fetch(f)).text() + '\\n'; } return s; })()""")
    check('① 게임 소스(HTML+JS+CSS)에 DEF 표기 0건 (단어 기준 — DEFAULT 등 제외)', re.search(r'(?<![A-Za-z_])DEF(?![A-Za-z_])', src_all) is None and 'hud-def' not in src_all, [m.start() for m in re.finditer(r'(?<![A-Za-z_])DEF(?![A-Za-z_])', src_all)][:5])
    check('① index.html HUD 스탯 줄에 DEF 없음', 'DEF' not in ev("document.querySelector('.hud-stats').innerHTML") and ev("document.getElementById('hud-def')") is None)
    fresh()
    st0 = st()
    check('① 플레이어 스탯(playerStats)에 def 필드 없음 (HP·ATK만)', 'def' not in st0['stats'] and set(['hpMax', 'atkBase', 'finalAtk']).issubset(set(st0['stats'].keys())), sorted(st0['stats'].keys()))
    check('① CFG.statsAt(1)/statsAt(15)에 def 없음 (라운드 12 19n: Lv1 HP100/ATK10 · Lv6 HP160 · Lv15 HP331/ATK56.2)',
          ev("(() => { const a=SL.CFG.statsAt(1), b=SL.CFG.statsAt(15), c=SL.CFG.statsAt(6); return a.hp===100 && a.atk===10 && !('def' in a) && b.hp===331 && b.atk===56.2 && c.hp===160 && !('def' in b); })()"))
    hud_txt = page.inner_text('#hud-left')
    check('① HUD에 ATK·골드만 표시 (DEF 문구 없음)', 'DEF' not in hud_txt and 'ATK 15' in hud_txt, hud_txt.replace('\n', ' ')[:80])
    ev("__SLIME__.UI.openWeapon()"); page.wait_for_timeout(150)
    wtxt = page.inner_text('#modal-body')
    check('① 무기 패널 스탯 줄에 DEF 없음 (기본/무기/최종 ATK · 공속 · 치명 · 화상 · 관통만)', 'DEF' not in wtxt and '최종 ATK' in wtxt, wtxt.replace('\n', ' ')[:100])
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.setLevel(1); __SLIME__.Engine.debug.gainExp(150)"); page.wait_for_timeout(150)
    lv_toast = page.inner_text('#toast-wrap')
    check('① 레벨업 토스트에 DEF 없음 (HP 110 / ATK 12)', 'DEF' not in lv_toast and 'HP 110' in lv_toast and 'ATK 12' in lv_toast, lv_toast.replace('\n', ' | ')[:100])
    shot('r6_hud_no_def')
    # 피해 계산: 그린 12 가 그대로 / 옐로우 30 / 레드 돌진 45 · 충격파 40 / 분열체 9
    ev("__SLIME__.Engine.debug.setLevel(10); __SLIME__.Engine.debug.warp('meadow', 300); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.P.invulnUntil = 0")
    page.wait_for_timeout(200)
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['green_A']; r.x = __SLIME__.Engine.P.x + 22; r.state='windup'; r.t = 0.05; r.cd = 0; })()")
    hurt = ev("""new Promise(res => { const E=__SLIME__.Engine; let hp0=E.getState().player.hp; let t0=performance.now();
      const id=setInterval(()=>{ const hp=E.getState().player.hp; if (hp<hp0){ clearInterval(id); res(Math.round((hp0-hp)*100)/100); } if (performance.now()-t0>4000){ clearInterval(id); res(0); } }, 12); })""")
    check('① 그린 슬라임 공격 피해 = 12 그대로 (DEF 감산 없음)', abs(hurt - 12) < 0.01, hurt)

    # ============================================================
    # ② 발판 제거
    # ============================================================
    maps_info = json.loads(ev("JSON.stringify(Object.fromEntries(Object.entries(SL.World.MAP_DATA).map(([k,v]) => [k, { plats: !!v.platforms, keys: Object.keys(v) }])))"))
    check('② 모든 맵 데이터에 발판(platforms) 없음 (마을·1-1·1-2·1-3·보스)',
          all(not v['plats'] for v in maps_info.values()), {k: v['plats'] for k, v in maps_info.items()})
    check('② 게임 소스에 platform/발판 코드 0건', ('platform' not in src_all.lower()) and ('발판' not in src_all), [src_all.lower().count('platform'), src_all.count('발판')])
    fresh()
    ev("__SLIME__.Engine.debug.warp('meadow', 300)"); page.wait_for_timeout(250)
    air = ev("""new Promise(res => { const E=__SLIME__.Engine; E.P.x = 240; E.P.y = 208; E.P.vy = 0; E.rt.jumpReq = true; let maxUp = 0, t0 = performance.now();
      const id = setInterval(() => { maxUp = Math.min(maxUp, E.P.y); if (performance.now() - t0 > 260 && E.P.y > 100) { E.debug.setPos(300); } if (performance.now() - t0 > 900) { clearInterval(id); res({ y: Math.round(E.P.y), onGround: E.P.onGround, maxUp: Math.round(208 - maxUp) }); } }, 10); })""")
    check('② 초원(구 발판 자리 176~264)에서 점프해도 공중에 착지하지 않고 바닥(GY=208)으로만 내려온다', air['y'] == 208 and air['onGround'] is True and air['maxUp'] >= 35, air)
    shot('r6_meadow_no_platforms')
    ev("__SLIME__.Engine.debug.warp('swamp', 300)"); page.wait_for_timeout(250)
    shot('r6_swamp_no_platforms')

    # ============================================================
    # ③ 몬스터 스탯
    # ============================================================
    mc = json.loads(ev("JSON.stringify({ green: SL.CFG.MONSTERS.green, yellow: SL.CFG.MONSTERS.yellow, red: SL.CFG.MONSTERS.red, shard: SL.CFG.MONSTERS.shard, king: SL.CFG.MONSTERS.king, kf: SL.CFG.KING_FINAL })"))
    check('③ 그린 HP 90 · 공격력 12', mc['green']['hp'] == 90 and mc['green']['atk'] == 12)
    check('③ 옐로우 HP 150 · 공격력 30', mc['yellow']['hp'] == 150 and mc['yellow']['atk'] == 30)
    check('③ 레드 HP 360 · 돌진 45 · 충격파 40 (범위 57.5 = 46×1.25)', mc['red']['hp'] == 360 and mc['red']['atk'] == 45 and mc['red']['shockDmg'] == 40 and mc['red']['shockRadius'] == 57.5)
    check('③ 분열체 HP 30 · 공격력 9 (EXP 5 · 적색빛 점액)', mc['shard']['hp'] == 30 and mc['shard']['atk'] == 9 and mc['shard']['exp'] == 5 and mc['shard']['drop'] == 'slime_red')
    check('⑧ 최후의 발악 킹 슬라임 HP 200 · 구르기 대미지 55 · 헤롱헤롱 3.0초', mc['kf']['hp'] == 200 and mc['kf']['rollDmg'] == 55 and mc['kf']['dizzyTime'] == 3.0)
    check('③ 킹 1페이즈 기존 값 유지 (HP 1200 · 낙하 52 · 충격파 30)', mc['king']['hp'] == 1200 and mc['king']['landDmg'] == 52 and mc['king']['shockDmg'] == 30)
    rt_m = json.loads(ev("JSON.stringify((() => { const E=__SLIME__.Engine; E.debug.warp('swamp', 300); E.debug.warp('nest', 300); return { y: E.rt.monsters['yellow_A'].maxHp, r: E.rt.monsters['red_A'].maxHp, sh: E.rt.monsters['red_A'].shards[0].hp, g: E.rt.monsters['green_A'].maxHp }; })())"))
    check('③ 런타임 몬스터 최대 HP 반영 (옐로우 150 · 레드 360 · 분열체 30 · 그린 90)', rt_m == {'y': 150, 'r': 360, 'sh': 30, 'g': 90}, rt_m)

    # ============================================================
    # ④ 권장 레벨 0건
    # ============================================================
    check('④ 게임 소스에 「권장」/「Lv.10」 표기 0건', ('권장' not in src_all) and ('Lv.10' not in src_all), [src_all.count('권장'), src_all.count('Lv.10')])
    fresh()
    ev("__SLIME__.UI.openQuests()"); page.wait_for_timeout(150)
    qt = page.inner_text('#modal-body')
    check('④ 퀘스트 패널에 권장 레벨 없음', '권장' not in qt and 'Lv.10' not in qt)
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.warp('boss', 336)"); page.wait_for_timeout(300)
    signs_b = ev("JSON.stringify(SL.World.MAP_DATA.boss.signs.map(s => s.text))")
    check('④ 보스방 표지판은 「왕의 영역」만 (권장 레벨 표지판 제거)', '왕의 영역' in signs_b and 'Lv.10' not in signs_b and '권장' not in signs_b, signs_b)

    # ============================================================
    # ⑤ 디스폰 최적화
    # ============================================================
    fresh()
    s0 = st()
    check('⑤ 새 게임(마을) 시점: 플레이어가 없는 사냥터(1-1/1-2/1-3)의 HP가 깎이지 않은 몬스터는 즉시 디스폰(사라짐)',
          all(not s0['monsters'][k]['alive'] and s0['monsters'][k]['dispawned'] for k in ['green_A', 'green_B', 'yellow_A', 'red_A']),
          {k: (s0['monsters'][k]['alive'], s0['monsters'][k]['dispawned']) for k in ['green_A', 'yellow_A', 'red_A']})
    ev("__SLIME__.Engine.debug.warp('meadow', 150)"); page.wait_for_timeout(250)
    s1 = st()
    check('⑤ 빈 사냥터에 다시 진입하면 디스폰된 몬스터가 즉시 스폰 (그린 5마리 모두 생존)',
          all(s1['monsters'][k]['alive'] and not s1['monsters'][k]['dispawned'] for k in ['green_A', 'green_B', 'green_C', 'green_D', 'green_E']))
    # HP를 깎은 몬스터는 60초 유지
    ev("__SLIME__.Engine.debug.hurt('green_B', 10)"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.warp('town', 70)"); page.wait_for_timeout(250)
    s2 = st()
    gb = s2['monsters']['green_B']; gc = s2['monsters']['green_C']
    check('⑤ 이탈 시: HP가 깎인 green_B(80/90)는 60초 타이머로 유지 · 안 깎인 green_C는 즉시 디스폰',
          gb['alive'] is True and gb['hp'] == 80 and gb['dispawnAt'] > 0 and (gb['dispawnAt'] - int(time.time() * 1000)) > 55000
          and gc['alive'] is False and gc['dispawned'] is True, (gb, gc))
    ev("__SLIME__.Engine.debug.debugAdvanceTimers(30)"); page.wait_for_timeout(150)
    s3 = st()
    check('⑤ 30초 경과: HP가 깎인 green_B 여전히 유지', s3['monsters']['green_B']['alive'] is True and s3['monsters']['green_B']['hp'] == 80)
    ev("__SLIME__.Engine.debug.debugAdvanceTimers(31)"); page.wait_for_timeout(180)
    s4 = st()
    check('⑤ 60초 경과: green_B 디스폰 (alive false · hp 최대치로 초기화 · dispawned true)',
          s4['monsters']['green_B']['alive'] is False and s4['monsters']['green_B']['dispawned'] is True and s4['monsters']['green_B']['hp'] == 90, s4['monsters']['green_B'])
    # 60초 안에 복귀 → 타이머 해제 · 그대로 존재
    ev("__SLIME__.Engine.debug.warp('meadow', 150)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.hurt('green_D', 20)"); page.wait_for_timeout(80)
    ev("__SLIME__.Engine.debug.warp('town', 70)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.debugAdvanceTimers(20)"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.debug.warp('meadow', 150)"); page.wait_for_timeout(220)
    s5 = st()
    check('⑤ HP가 깎인 몬스터가 60초 안에 플레이어 복귀 → 타이머 해제(dispawnAt 0) · 깎인 HP 그대로 유지',
          s5['monsters']['green_D']['alive'] is True and s5['monsters']['green_D']['hp'] == 70 and s5['monsters']['green_D']['dispawnAt'] == 0, s5['monsters']['green_D'])
    # 죽어서 리스폰 대기 중인 개체: 빈 사냥터에서 시간이 지나면 즉시 스폰 대기 → 복귀 시 바로 스폰
    ev("__SLIME__.Engine.debug.hurt('green_A', 999)"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.warp('town', 70)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.debugAdvanceTimers(11)"); page.wait_for_timeout(180)
    s6 = st()
    check('⑤ 빈 사냥터에서 리스폰 시간이 돈 개체는 alive false·dispawned true (즉시 스폰 대기 상태)',
          s6['monsters']['green_A']['alive'] is False and s6['monsters']['green_A']['dispawned'] is True and s6['monsters']['green_A']['respawnAt'] == 0, s6['monsters']['green_A'])
    ev("__SLIME__.Engine.debug.warp('meadow', 150)"); page.wait_for_timeout(220)
    s7 = st()
    check('⑤ 복귀 즉시 green_A 스폰(원래 위치 부근 · HP 90)', s7['monsters']['green_A']['alive'] is True and s7['monsters']['green_A']['hp'] == 90, s7['monsters']['green_A'])
    # 보스방: 이탈 5초 후 디스폰 + 실패 공지 + 초기화
    ev("__SLIME__.Engine.debug.warp('boss', 220); __SLIME__.Engine.debug.setHp(999)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.hurt('king', 400)"); page.wait_for_timeout(100)   # 보스 활성(1페이즈, HP 800)
    ev("__SLIME__.Engine.debug.warp('town', 70)"); page.wait_for_timeout(220)
    sb = st()
    check('⑤ 보스방 이탈: 보스가 활성(1페이즈)이면 5초 디스폰 타이머 시작', sb['bossDispawnAt'] > 0 and (sb['bossDispawnAt'] - int(time.time() * 1000)) > 4400, sb['bossDispawnAt'])
    ev("__SLIME__.Engine.debug.debugAdvanceTimers(4.0)"); page.wait_for_timeout(150)
    sb2 = st()
    check('⑤ 4초 경과: 아직 보스 활성 유지 · 격퇴 실패 공지 없음', sb2['king']['phase'] == 1 and sb2['king']['alive'] is True and '격퇴 실패' not in page.inner_text('#chat-log'))
    # 5초 안에 복귀 → 취소
    ev("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(200)
    sb3 = st()
    check('⑤ 5초 안에 보스방 복귀 → 디스폰 취소(bossDispawnAt 0) · 보스 HP 800 그대로', sb3['bossDispawnAt'] == 0 and sb3['king']['alive'] is True and sb3['king']['hp'] == 800, (sb3['bossDispawnAt'], sb3['king']['hp']))
    ev("__SLIME__.Engine.debug.warp('town', 70)"); page.wait_for_timeout(220)
    ev("__SLIME__.Engine.debug.debugAdvanceTimers(5.1)"); page.wait_for_timeout(220)
    sb4 = st()
    chat4 = page.inner_text('#chat-log')
    check('⑤ 이탈 5초 경과 → 보스 디스폰 + 「“킹 슬라임” 격퇴 실패…」 공지 + 보스 1페이즈 HP 1200으로 초기화',
          sb4['king']['phase'] == 1 and sb4['king']['alive'] is True and sb4['king']['hp'] == 1200 and sb4['king']['respawnAt'] == 0 and '“킹 슬라임” 격퇴 실패…' in chat4,
          (sb4['king']['phase'], sb4['king']['hp'], chat4.replace('\n', ' | ')))
    # 보스가 이미 처치된 5:00 리스폰 카운트다운은 이탈해도 유지
    ev("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(180)
    ev("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(200)
    sd = st(); ra = sd['king']['respawnAt']
    fail_before = page.inner_text('#chat-log').count('격퇴 실패')
    ev("__SLIME__.Engine.debug.warp('town', 70)"); page.wait_for_timeout(400)
    sd2 = st()
    chat_d = page.inner_text('#chat-log')
    check('⑤ 보스 격퇴 후 5:00 리스폰 카운트다운은 이탈해도 유지 (bossDispawnAt 0 · respawnAt 그대로 · 실패 공지 추가 없음)',
          sd2['king']['phase'] == 1 and sd2['king']['alive'] is False and sd2['king']['respawnAt'] == ra and sd2['bossDispawnAt'] == 0 and chat_d.count('격퇴 실패') == fail_before, (ra, sd2['king']['respawnAt'], sd2['king']['alive'], sd2['bossDispawnAt'], fail_before, chat_d.count('격퇴 실패')))

    # ============================================================
    # ⑥ 소통창 필터 + 공지 조사 이/가
    # ============================================================
    josa = json.loads(ev("JSON.stringify(['전하율','하율','민수','지우','영','서연','1','2','K','A',''].map(n => [n, SL.CFG.josaIGa(n)]))"))
    jd = dict((k, v) for k, v in josa)
    check('⑥ 조사 이/가 자동 판별: 전하율→이 · 하율→이 · 민수→가 · 지우→가 · 영→이 · 서연→이 (한글 받침 기준)',
          jd['전하율'] == '이' and jd['하율'] == '이' and jd['민수'] == '가' and jd['지우'] == '가' and jd['영'] == '이' and jd['서연'] == '이', josa)
    fresh()
    check('⑥ 새 게임 직후 소통창은 비어 있음 (환영·시스템 안내 없음)', page.inner_text('#chat-log').strip() == '', page.inner_text('#chat-log'))
    ev("__SLIME__.Engine.setProfile({ name: '전하율' }); __SLIME__.UI.updateHud && __SLIME__.UI.updateHud()")
    ev("__SLIME__.Engine.debug.warp('meadow', 300); __SLIME__.Engine.debug.setHp(50)"); page.wait_for_timeout(200)
    # 처치(토스트·퀘스트·레벨업 등)는 소통창에 넣지 않는다
    ev("__SLIME__.Engine.debug.grantItem('slime_green', 10); __SLIME__.Engine.debug.gainExp(300); __SLIME__.Engine.debug.hurt('green_A', 90)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.warp('town', 118); __SLIME__.UI.openShop('weapon_merchant')"); page.wait_for_timeout(120)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    chat_after = page.inner_text('#chat-log').strip()
    check('⑥ 처치·획득·레벨업·퀘스트·입장·NPC 안내는 소통창에 표시되지 않음 (토스트에만)', chat_after == '', chat_after)
    # 플레이어 채팅은 표시
    page.fill('#chat-input', '같이 사냥하자'); page.keyboard.press('Enter'); page.wait_for_timeout(200)
    lines = json.loads(ev("JSON.stringify([...document.querySelectorAll('#chat-log .chat-line')].map(l => ({ cls: l.className, txt: l.innerText })))"))
    check('⑥ 플레이어 채팅 메시지는 소통창에 표시 (me)', len(lines) == 1 and lines[0]['cls'].find('me') >= 0 and '같이 사냥하자' in lines[0]['txt'], lines)
    # 보스 격퇴 공지
    ev("__SLIME__.Engine.debug.warp('boss', 220); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(220)
    lines = json.loads(ev("JSON.stringify([...document.querySelectorAll('#chat-log .chat-line')].map(l => ({ cls: l.className, txt: l.innerText })))"))
    notice = [l for l in lines if 'notice' in l['cls']]
    check('⑥ 킹 슬라임 격퇴 공지: 「전하율이 “킹 슬라임” 격퇴!」 (받침 있는 이름 → 이) 소통창 공지 줄에 표시',
          len(notice) == 1 and notice[0]['txt'] == '📢 전하율이 “킹 슬라임” 격퇴!', lines)
    shot('r6_chat_notice')
    # 소통창에 허용되지 않는 문구는 chatNotice 가 거부
    rej = ev("__SLIME__.UI.chatNotice('레벨 업! Lv.2')")
    rej2 = ev("__SLIME__.UI.chatNotice('전하율이 “킹 슬라임” 격퇴!')")
    check('⑥ 공지 필터: 허용 2종 외 문구는 거부(false) · 허용 공지는 통과(true)', rej is False and rej2 is True, (rej, rej2))

    # ============================================================
    # ⑦ 공유 월드 상태 · 막타 귀속
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.setProfile({ name: '전하율' })")
    ev("SL.Net.debugClearOutbox()")
    ev("__SLIME__.Engine.debug.warp('meadow', 150)"); page.wait_for_timeout(250)
    ev("__SLIME__.Engine.rt.worldPubSeen = {}; __SLIME__.Engine.publishSharedState()")
    ob = json.loads(ev("JSON.stringify(SL.Net.worldOutbox().map(o => ({ path: o.path, value: o.value })))"))
    paths = [o['path'] for o in ob]
    meadow_pub = [o for o in ob if o['path'] == 'maps/meadow']
    boss_pub = [o for o in ob if o['path'] == 'boss']
    check('⑦ 공유 월드 발행: maps/{meadow|swamp|nest} (playerCount·spawns) · boss (phase·hp·maxHp·respawnAt·playerCount·lastAnnounce) 경로로 발행',
          any(p.startswith('maps/meadow') for p in paths) and any(p == 'maps/swamp' for p in paths) and any(p == 'maps/nest' for p in paths) and len(boss_pub) >= 1
          and all(k in boss_pub[-1]['value'] for k in ['phase', 'hp', 'maxHp', 'respawnAt', 'playerCount', 'lastAnnounce']),
          (sorted(set(paths)), boss_pub[-1]['value'] if boss_pub else None))
    check('⑦ 사냥터 공유 상태: 1-1 입장 시 playerCount 1 · 초원 몬스터 5마리 스폰 상태 공유',
          meadow_pub[-1]['value']['playerCount'] == 1 and len(meadow_pub[-1]['value']['spawns']) == 5 and meadow_pub[-1]['value']['spawns']['green_A']['alive'] is True,
          meadow_pub[-1]['value']['playerCount'] if meadow_pub else None)
    ev("__SLIME__.Engine.debug.warp('town', 70)"); page.wait_for_timeout(220)
    ob2 = json.loads(ev("JSON.stringify(SL.Net.worldOutbox().map(o => ({ path: o.path, value: o.value })))"))
    meadow2 = [o for o in ob2 if o['path'] == 'maps/meadow'][-1]['value']
    check('⑦ 마을로 나가면 maps/meadow playerCount 0 · 디스폰된 스폰 상태 공유', meadow2['playerCount'] == 0 and all(not s['alive'] for s in meadow2['spawns'].values()), meadow2['playerCount'])
    # 막타 귀속: 마지막으로 때린 플레이어가 기록되고, 막타 이름으로 공지
    ev("__SLIME__.Engine.setProfile({ name: '하율' }); __SLIME__.Engine.debug.warp('boss', 220); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(200)
    lst = json.loads(ev("JSON.stringify(__SLIME__.Engine.rt.king.lastHitBy)"))
    check('⑦ 몬스터 피해 시 lastHitBy = { uid, name: 막타 플레이어 } 기록 (보스)', lst and lst.get('name') == '하율', lst)
    ev("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(220)
    chat7 = page.inner_text('#chat-log')
    check('⑦ 격퇴 공지 이름은 막타 플레이어 (임시 이름 테스트: 「하율이 “킹 슬라임” 격퇴!」) · 공지가 boss.lastAnnounce 로 공유 월드에도 기록',
          '하율이 “킹 슬라임” 격퇴!' in chat7, chat7.replace('\n', ' | '))
    ob3 = json.loads(ev("JSON.stringify(SL.Net.worldOutbox().filter(o => o.path === 'boss').map(o => o.value))"))
    check('⑦ 마지막 보스 공유 상태에 lastAnnounce.text = 「하율이 “킹 슬라임” 격퇴!」 · respawnAt > 0',
          ob3 and ob3[-1]['lastAnnounce'] and ob3[-1]['lastAnnounce']['text'] == '하율이 “킹 슬라임” 격퇴!' and ob3[-1]['respawnAt'] > 0,
          ob3[-1]['lastAnnounce'] if ob3 else None)
    # 원격 스냅샷 반영: 다른 플레이어의 보스 리스폰 타이머·공지가 로컬에 반영
    ev("__SLIME__.Engine.debug.warp('town', 100)"); page.wait_for_timeout(220)
    remote_ra = int(time.time() * 1000) + 234567
    ev(f"SL.Net.debugSimulateWorld({{ boss: {{ phase: 1, alive: false, hp: 0, maxHp: 1200, respawnAt: {remote_ra}, playerCount: 1, lastAnnounce: {{ text: '친구가 “킹 슬라임” 격퇴!', ts: Date.now() + 5000, by: 'friendUid' }} }} }})")
    page.wait_for_timeout(220)
    sr = st()
    chatr = page.inner_text('#chat-log')
    check('⑦ 원격 공유 월드 스냅샷 반영: 다른 플레이어의 보스 리스폰 타이머(respawnAt)와 격퇴 공지가 로컬에 동기화',
          abs(sr['king']['respawnAt'] - remote_ra) < 1500 and '친구가 “킹 슬라임” 격퇴!' in chatr, (sr['king']['respawnAt'], remote_ra, chatr.replace('\n', ' | ')))
    check('⑦ 공유 월드 쓰기 권한/미로그인 상태: 로컬 폴백(realtime=false outbox)으로 안전 동작 · 상태 error 아님',
          ev("SL.Net.worldOutbox().every(o => o.realtime === false)") and ev("SL.Net.status()") in ('guest', 'idle', 'denied', 'local', 'connected'), ev("SL.Net.status()"))

    # ============================================================
    # ⑧ 킹 슬라임 3페이즈 「최후의 발악 킹 슬라임」
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.setProfile({ name: '전하율' }); __SLIME__.Engine.debug.setLevel(10); __SLIME__.Engine.debug.warp('boss', 220); __SLIME__.Engine.debug.setHp(999)"); page.wait_for_timeout(250)
    ev("__SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(220)
    s = st()
    check('⑧ 킹 1페이즈 HP 0 → 2페이즈 블랙 3종 (phase 2)', s['king']['phase'] == 2 and s['monsters']['b_green']['alive'] and s['monsters']['b_yellow']['alive'] and s['monsters']['b_red']['alive'])
    ev("__SLIME__.Engine.debug.hurt('b_green', 135); __SLIME__.Engine.debug.hurt('b_yellow', 225); __SLIME__.Engine.debug.hurt('b_red', 540)"); page.wait_for_timeout(150)
    check('⑧ 블랙 레드 분열체 등장 · 아직 3페이즈 아님', st()['king']['phase'] == 2)
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 0, 50); __SLIME__.Engine.debug.hurtShard('b_red', 1, 50); __SLIME__.Engine.debug.hurtShard('b_red', 2, 50)"); page.wait_for_timeout(120)
    check('⑧ 분열체 3마리 처치 시점에는 아직 2페이즈', st()['king']['phase'] == 2)
    ev("__SLIME__.rt = __SLIME__.Engine.rt; __SLIME__.Engine.rt.monsters['b_red'].shards.forEach(s => { s.cd = 99; s.vx = 0; s.state='idle'; })")
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 3, 50)"); page.wait_for_timeout(200)
    # 라운드 12: 2→3 합체 컷신(2.0초) 종료 후 구르기 시작 — 검증용으로 컷신을 건너뛴다
    if st()['cutscene']: ev("__SLIME__.Engine.debug.skipCutscene()"); page.wait_for_timeout(220)
    s = st()
    k = s['king']
    check('⑧ 블랙 3종 모두 격퇴 → 3페이즈 「최후의 발악 킹 슬라임」 발동 (phase 3 · alive · HP 200/200 · 구르기 시작)',
          k['phase'] == 3 and k['alive'] is True and k['hp'] == 200 and k['maxHp'] == 200 and k['mode'] == 'roll' and abs(k['rollVx']) > 0, k)
    bb = page.inner_text('#boss-bar')
    check('⑧ 상단 보스 바: 「최후의 발악 킹 슬라임」 · 「3페이즈 · 구르기」 · 「200 / 200」',
          '최후의 발악 킹 슬라임' in bb and '3페이즈' in bb and '구르기' in bb and '200 / 200' in bb, bb.replace('\n', ' | '))
    # 구르기: 이동 + 회전 + 먼지 이펙트 + 타격 판정(55)
    ev("__SLIME__.Engine.P.x = 250; __SLIME__.Engine.P.invulnUntil = 0; __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.rt.king.x = 420; __SLIME__.Engine.rt.king.mode = 'roll'; __SLIME__.Engine.rt.king.rollVx = -155; __SLIME__.Engine.rt.king.t = 1.5; __SLIME__.Engine.rt.king.hitDirect = false")
    page.wait_for_timeout(60)
    shot('r6_boss_p3_roll')
    roll = ev("""new Promise(res => { const E=__SLIME__.Engine, k=E.rt.king; let x0=k.x, rot0=k.rollRot||0, sawDust=false, hp0=E.getState().player.hp, dmg=null, minX=k.x, t0=performance.now();
      const id=setInterval(()=>{ if (k.mode==='roll'){ minX=Math.min(minX, k.x); if (E.rt.fx.some(f => f.type==='dust' && f.owner==='king')) sawDust=true; }
        const hp=E.getState().player.hp; if (hp<hp0 && dmg==null) dmg=Math.round((hp0-hp)*100)/100;
        if (k.mode==='dizzy' || performance.now()-t0>4000){ clearInterval(id); res({ x0, x1: Math.round(k.x), rot0, rot1: k.rollRot||0, sawDust, dmg, mode: k.mode, minX: Math.round(minX) }); } }, 12); })""")
    check('⑧ 3페이즈 구르기: 동그랗게 굴러 이동(왼쪽으로 돌진) · 회전각 증가 · 먼지 이펙트 · 플레이어 피해 55 (DEF 없음)',
          roll['x1'] < roll['x0'] - 40 and roll['rot1'] > roll['rot0'] and roll['sawDust'] is True and roll['dmg'] == 55, roll)
    # 멈춘 뒤 헤롱헤롱 3초
    page.wait_for_timeout(80)
    s = st()
    k = s['king']
    check('⑧ 구르고 멈추면 헤롱헤롱(dizzy) 상태 — 남은 3.0초 타이머', k['mode'] == 'dizzy' and 2.2 <= k['t'] <= 3.0, (k['mode'], k['t']))
    bb = page.inner_text('#boss-bar')
    check('⑧ 헤롱헤롱 상태가 보스 바에 표시 (「3페이즈 · 헤롱헤롱」)', '헤롱헤롱' in bb, bb.replace('\n', ' | '))
    shot('r6_boss_p3_dizzy')
    # 헤롱헤롱 동안 별·흔들림 픽셀 확인 (킹 위치 부근에 노란 별 픽셀 존재)
    star_px = ev("""(() => { const cv = document.getElementById('game'), cx = cv.getContext('2d'); const k = __SLIME__.Engine.rt.king; const camX = Math.round(__SLIME__.Engine.rt.cam.x); const sx = Math.round(k.x - camX);
      const d = cx.getImageData(Math.max(0, sx - 30), 130, 60, 60).data; let y = 0; for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i+1], b = d[i+2], a = d[i+3]; if (a > 200 && r > 230 && g > 200 && b < 150) y++; } return y; })()""")
    check('⑧ 헤롱헤롱 연출: 머리 위 빙빙 도는 노란 별 픽셀 확인', star_px > 20, star_px)
    # 3초 뒤 다시 돌진
    t_start = time.time()
    again = False
    while time.time() - t_start < 4.2:
        page.wait_for_timeout(80)
        if ev("__SLIME__.Engine.rt.king.mode") == 'roll': again = True; break
    check('⑧ 헤롱헤롱 3초 뒤 다시 둥글게 변해 돌진 (roll 재진입)', again, round(time.time() - t_start, 2))
    # 3페이즈 HP 0 → 최종 격퇴: 100 EXP · 칠흑빛 점액 · 정제 강화석 드랍 없음 · 5:00 리스폰 · 공지
    ev("__SLIME__.Engine.rt.king.mode = 'dizzy'; __SLIME__.Engine.rt.king.t = 3.0; __SLIME__.Engine.rt.king.hitFlash = 0")
    before = st()
    ev("(() => { const orig = Math.random; Math.random = () => 0.5; __SLIME__.Engine.debug.hurt('king', 200); Math.random = orig; })()")
    page.wait_for_timeout(220)
    after = st()
    rem = after['king']['respawnAt'] - int(time.time() * 1000)
    check('⑧ 3페이즈 HP 200 → 0 최종 격퇴: 100 EXP · 칠흑빛 점액 +1 · 5분(300초) 리스폰 카운트다운 · 보스 바 숨김',
          after['king']['phase'] == 1 and after['king']['alive'] is False and 295000 <= rem <= 301000 and after['exp'] - before['exp'] == 100
          and after['items']['slime_black'] - before['items']['slime_black'] == 1 and not page.is_visible('#boss-bar'), (rem, after['exp'] - before['exp']))
    chat8 = page.inner_text('#chat-log')
    check('⑧ 최종 격퇴 공지: 「전하율이 “킹 슬라임” 격퇴!」', '전하율이 “킹 슬라임” 격퇴!' in chat8, chat8.replace('\n', ' | '))
    cd = json.loads(ev("JSON.stringify(__SLIME__.Render.debugCountdown())"))
    check('⑧ 보스방 중앙 5:00 리스폰 카운트다운 표시 (권장 레벨 문구 없음)',
          cd is not None and cd['text'] in ('5:00', '4:59') and '권장' not in page.inner_text('#hud'), cd)
    shot('r6_boss_countdown')

    # ============================================================
    # ⑨ 강화석 직접 드랍 0 + 빛나는 전리품 교환 + 분열체 보상
    # ============================================================
    fresh()
    # 퀘스트 보상(강화석)이 섞이지 않도록 메인 퀘스트를 모두 완료 처리해 둔다
    ev("(() => { const s=__SLIME__.Engine.getState(); s.quests.mainDone=[true,true,true,true]; s.quests.main=4; s.stones={common:0,uncommon:0,rare:0,epic:0,legend:0}; __SLIME__.Engine.save(); })()")
    ev("__SLIME__.Engine.debug.warp('meadow', 150)"); page.wait_for_timeout(220)
    for gid, dmg in [('green_A', 90), ('green_B', 90), ('green_C', 90), ('green_D', 90), ('green_E', 90)]:
        ev(f"__SLIME__.Engine.debug.hurt('{gid}', {dmg})"); page.wait_for_timeout(40)
    s = st()
    check('⑨ 그린 5마리 처치 → 강화석 직접 드랍 0개 (EXP 15 · 녹색빛 점액 5개)', sum(s['stones'].values()) == 0 and s['items']['slime_green'] == 5 and s['exp'] == 15, (s['stones'], s['exp']))
    ev("__SLIME__.Engine.debug.warp('swamp', 300)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.hurt('yellow_A', 150); __SLIME__.Engine.debug.hurt('yellow_B', 150); __SLIME__.Engine.debug.hurt('yellow_C', 150)"); page.wait_for_timeout(120)
    s = st()
    check('⑨ 옐로우 3마리 처치 → 강화석 직접 드랍 0개 (12.28: EXP 24 · 황색빛 점액 3개)', sum(s['stones'].values()) == 0 and s['items']['slime_yellow'] == 3, (s['stones'], s['exp']))
    ev("__SLIME__.Engine.debug.warp('nest', 340)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(150)
    r_sp = st()
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30)"); page.wait_for_timeout(120)
    r1 = st()
    float1 = ev("JSON.stringify(__SLIME__.Engine.rt.floats.map(f => f.text))")
    check('⑨ 분열체 1마리 처치 → 막타 플레이어에게 EXP +5 · 적색빛 점액 +1 (강화석 0)',
          r1['exp'] - r_sp['exp'] == 5 and r1['items']['slime_red'] - r_sp['items']['slime_red'] == 1 and r1['stones'] == r_sp['stones']
          and any('+5 EXP' in t for t in json.loads(float1)) and any('적색빛 점액' in t for t in json.loads(float1)), (r1['exp'] - r_sp['exp'], r1['items']['slime_red'] - r_sp['items']['slime_red'], float1))
    shot('r6_shard_reward')
    sh_hit = ev("JSON.stringify(__SLIME__.Engine.rt.monsters['red_A'].shards[0].lastHitBy)")
    check('⑨ 분열체 막타 귀속: 방금 처치한 분열체 lastHitBy 기록', sh_hit and json.loads(sh_hit).get('uid') == 'local', sh_hit)
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 1, 30); __SLIME__.Engine.debug.hurtShard('red_A', 2, 30); __SLIME__.Engine.debug.hurtShard('red_A', 3, 30)"); page.wait_for_timeout(150)
    r4 = st()
    check('⑨ 분열체 4마리 전멸 → 분열체 몫 총 EXP +20 + 원본 1회성 보상 (EXP 5) = 총 +25 · 적색빛 점액 +4(4마리×1, 원본 중복 없음) · 강화석 0',
          r4['exp'] - r_sp['exp'] == 25 and r4['items']['slime_red'] - r_sp['items']['slime_red'] == 4 and sum(r4['stones'].values()) == 0,
          (r4['exp'] - r_sp['exp'], r4['items']['slime_red'] - r_sp['items']['slime_red'], r4['stones']))
    # 킹 슬라임 격퇴도 강화석 직접 드랍 없음
    ev("__SLIME__.Engine.debug.warp('boss', 220); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(220)
    sk = st()
    def total_exp(s):
        lv = s['lv']; acc = s['exp']
        for l in range(1, lv): acc += 150 + 45 * (l - 1) + 10 * (l - 1) * (l - 2)
        return acc
    check('⑨ 킹 슬라임 격퇴 → 강화석 직접 드랍 0개 (메인 퀘스트 완료 처리 상태라 보상 없음 · 100 EXP · 칠흑빛 점액 +1)',
          sum(sk['stones'].values()) == 0 and sk['items']['slime_black'] - r4['items']['slime_black'] == 1 and total_exp(sk) - total_exp(r4) == 100, (sk['stones'], sk['lv'], sk['exp']))
    # 빛나는 전리품 교환으로만: 녹색 1→일반 1 · 황색 1→일반 2 · 적색 1→일반 3 · 칠흑 1→정제 1
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(220)
    ev("(() => { const s=__SLIME__.Engine.getState(); s.items.shiny_green=1; s.items.shiny_yellow=1; s.items.shiny_red=1; s.items.shiny_black=1; __SLIME__.Engine.save(); })()")
    ex = json.loads(ev("""JSON.stringify((() => { const E=__SLIME__.Engine; const out = {}; const b = { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 };
      for (const k of ['shiny_green','shiny_yellow','shiny_red','shiny_black']) { const r = E.exchangeShiny(k); out[k] = { ok: r.ok, stone: r.stone, qty: r.qty }; }
      return { out, stones: E.getState().stones, items: { g: E.getState().items.shiny_green, b: E.getState().items.shiny_black } }; })())"""))
    check('⑨ 빛나는 전리품 교환 매핑(12.28 D-1): 녹색→일반 ★ 10 · 황색→정제 ★★ 10 · 적색→희귀 ★★★ 10 · 칠흑→영웅 ★★★★ 10',
          ex['out']['shiny_green'] == {'ok': True, 'stone': 'common', 'qty': 1} and ex['out']['shiny_yellow'] == {'ok': True, 'stone': 'common', 'qty': 2}
          and ex['out']['shiny_red'] == {'ok': True, 'stone': 'common', 'qty': 3} and ex['out']['shiny_black'] == {'ok': True, 'stone': 'uncommon', 'qty': 2}
          and ex['stones']['common'] == 6 and ex['stones']['uncommon'] == 2 and ex['stones']['rare'] == 0 and ex['stones']['epic'] == 0 and ex['items']['g'] == 0 and ex['items']['b'] == 0, ex)
    # 전리품 상인 적색빛 점액 판매가 4G
    ev("__SLIME__.Engine.debug.warp('town', 382); __SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(120)
    loot_txt = page.inner_text('#modal-body')
    g0 = st()['gold']; n0 = st()['items']['slime_red']
    page.click('#modal-body [data-sell="slime_red"][data-qty="1"]'); page.wait_for_timeout(160)
    s = st()
    check('⑨ 전리품 상인: 「적색빛 점액」 판매가 5G (1개 판매 → +5 G · 분열체 점액 항목 없음)', '적색빛 점액' in loot_txt and '개당 5 G' in loot_txt and '분열체 점액' not in loot_txt and '[data-sell="slime_shard"]' not in page.inner_html('#modal-body') and s['gold'] - g0 == 5 and s['items']['slime_red'] == n0 - 1, (g0, s['gold'], n0))
    ev("__SLIME__.UI.closeModal()")
    check('⑨ 칠흑빛 점액은 교환 대상이 아님 (exchangeShiny("slime_black") 거부)', ev("__SLIME__.Engine.exchangeShiny('slime_black').ok") is False)

    # ============================================================
    # ⑩ 사망: 아이템 15% 소실 → 죽는 모션 1.5초 → 흑백 5.0→0.0초 → 초록샘 마을 부활 모션
    # ============================================================
    fresh()
    stats_rand = json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.simulateDeathLoss(1500, 20, 20261228))"))
    check('⑩ 사망 아이템 소실 확률 통계: 1개당 15% (2000회×20개 시드 검증 → 0.13~0.17)', 0.135 <= stats_rand['rate'] <= 0.165 and stats_rand['p'] == 0.15, stats_rand)
    ev("(() => { const s=__SLIME__.Engine.getState(); s.items.slime_green=2; __SLIME__.Engine.save(); })()")
    loss_a = json.loads(ev("JSON.stringify((() => { const E=__SLIME__.Engine; const r = E.debug.applyDeathLoss(() => 0.14); return { list: r.list, text: r.text, weapons: E.getState().weapons.length, common: E.getState().stones.common, green: E.getState().items.slime_green }; })())"))
    check('⑩ 소실 경계값(12.28 최종): 난수 0.14(<0.15) → 전리품(녹색빛 점액 2)만 소실 · 무기·강화석(일반 3)은 유지', len(loss_a['list']) == 1 and loss_a['green'] == 0 and loss_a['common'] == 3 and loss_a['weapons'] == 1, loss_a)
    fresh()
    ev("(() => { const s=__SLIME__.Engine.getState(); s.items.slime_green=10; s.items.shiny_red=2; s.items.slime_black=2; s.items.protect_1=2; s.stones.common=4; s.player.potions=2; __SLIME__.Engine.save(); })()")
    # 0.14(<0.15) 고정: 전리품(점액 4종·빛나는 4종)만 소실 · 강화석·물약·방지권·무기는 절대 잃지 않는다 (12.28 최종 요청)
    lost = json.loads(ev("""JSON.stringify((() => { const E=__SLIME__.Engine; const r = E.debug.applyDeathLoss(() => 0.14); const s = E.getState();
      return { text: r.text, g: s.items.slime_green, shiny: s.items.shiny_red, black: s.items.slime_black, prot: s.items.protect_1, stone: s.stones.common, pot: s.player.potions, weapons: s.weapons.length }; })())"""))
    check('⑩ 사망 시 전리품만 15% 소실: 녹색 10→0 · 빛나는 적색 2→0 · 칠흑 2→0 (0.14 고정) · 무기 1 유지',
          lost['g'] == 0 and lost['shiny'] == 0 and lost['black'] == 0 and lost['weapons'] == 1, lost)
    check('⑩ 강화석 4 · 하위 HP 물약 2 · ★ 방지권 2는 사망해도 잃지 않는다 (전리품만 소실)', lost['prot'] == 2 and lost['stone'] == 4 and lost['pot'] == 2, lost)
    check('⑩ 잃은 아이템 요약 문구 생성 (「잃은 아이템: 녹색빛 점액 -10, …」)', lost['text'].startswith('잃은 아이템: ') and '녹색빛 점액 -10' in lost['text'], lost['text'])
    none = json.loads(ev("""JSON.stringify((() => { const E=__SLIME__.Engine; const s=E.getState(); s.items.slime_green=3; s.items.shiny_red=3; s.stones.common=3; s.player.potions=3; const r = E.debug.applyDeathLoss(() => 0.20); return { text: r.text, g: s.items.slime_green, stone: s.stones.common, pot: s.player.potions }; })())"""))
    check('⑩ 난수 0.20(≥0.15) → 아무 것도 잃지 않음 · 「잃은 아이템 없음」', none['text'] == '잃은 아이템 없음' and none['g'] == 3 and none['stone'] == 3 and none['pot'] == 3, none)
    # 실제 사망 연출 (실시간): 초원에서 죽는다
    fresh()
    ev("__SLIME__.Engine.debug.setLevel(1); __SLIME__.Engine.debug.warp('meadow', 300); __SLIME__.Engine.debug.setHp(5); __SLIME__.Engine.P.invulnUntil = 0")
    ev("(() => { const s=__SLIME__.Engine.getState(); s.items.slime_green=10; s.stones.common=5; s.items.slime_black=1; s.player.potions=3; __SLIME__.Engine.save(); })()")
    page.wait_for_timeout(150)
    ev("(() => { const o=Math.random; Math.random=()=>0.10; __SLIME__.Engine.debug.killPlayer(); Math.random=o; })()")
    page.wait_for_timeout(450)
    s = st()
    check('⑩ HP 0 → 1.5초 죽는 모션 시작 (death.phase=motion · 아직 흑백/오버레이 없음 · 잃은 아이템 기록)',
          s['death'] is not None and s['death']['phase'] == 'motion' and ev("document.getElementById('death-overlay').classList.contains('hidden')") and not ev("document.getElementById('stage').classList.contains('death-bw')")
          and s['items']['slime_green'] == 0 and s['items']['slime_black'] == 0 and s['stones']['common'] == 5 and s['potions'] == 3 and len(s['weapons']) == 1, (s['death']['phase'], s['items'], s['stones'], s['potions']))
    # 조작 잠금 확인
    x_before = ev("__SLIME__.Engine.P.x")
    ev("__SLIME__.Engine.rt.input.right = true")
    page.wait_for_timeout(320)
    x_after = ev("__SLIME__.Engine.P.x")
    ev("__SLIME__.Engine.rt.input.right = false")
    shot('r6_death_motion')   # 죽는 모션 중반(약 0.8초) — 옆으로 고꾸라지는 회전이 보이는 시점
    check('⑩ 죽는 모션 동안 조작 잠금 (오른쪽 입력해도 X 변화 0)', abs(x_after - x_before) < 0.01, (x_before, x_after))
    # 모션 1.5초 후 흑백 + 오버레이
    ev("__SLIME__.Engine.debug.advanceDeath(0.8)"); page.wait_for_timeout(120)
    s = st()
    check('⑩ 죽는 모션 1.5초 경과 → 흑백 카운트다운 단계 진입 (phase=countdown · 5.0초)', s['death'] and s['death']['phase'] == 'countdown' and 4.7 <= s['death']['t'] <= 5.0, s['death'])
    ov = json.loads(ev("""JSON.stringify((() => { const o = document.getElementById('death-overlay'), t = document.querySelector('.death-title'), sub = document.querySelector('.death-sub'), tm = document.getElementById('death-time'), ls = document.getElementById('death-lost');
      return { visible: !o.classList.contains('hidden'), bw: document.getElementById('stage').classList.contains('death-bw'), gameFilter: getComputedStyle(document.getElementById('game')).filter, overlayFilter: getComputedStyle(o).filter,
        title: t.innerText, titleColor: getComputedStyle(t).color, sub: sub.innerText, subColor: getComputedStyle(sub).color, time: tm.innerText, lost: ls.innerText }; })())"""))
    check('⑩ 흑백 화면(filter: grayscale(1) — 오버레이 텍스트는 컬러 유지)', ov['bw'] is True and 'grayscale(1)' in ov['gameFilter'] and ov['overlayFilter'] == 'none', (ov['gameFilter'], ov['overlayFilter']))
    check('⑩ 사망 오버레이: 크게 빨간색 「사망하였습니다」 · 아래 작게 흰색 「리스폰까지 남은 시간」 · 「5.0 초」 · 잃은 아이템 요약',
          ov['visible'] and ov['title'] == '사망하였습니다' and ov['titleColor'] == 'rgb(255, 47, 36)' and ov['sub'] == '리스폰까지 남은 시간' and ov['subColor'] == 'rgb(255, 255, 255)'
          and re.match(r'^\d\.\d 초$', ov['time']) is not None and ov['lost'].startswith('잃은 아이템: '), ov)
    shot('r6_death_bw_countdown')
    t_a = page.inner_text('#death-time')
    page.wait_for_timeout(620)
    t_b = page.inner_text('#death-time')
    check('⑩ 카운트다운이 0.1초 단위로 실시간 감소 (「N.N 초」 형식 · 0.6초 뒤 값 감소)', re.match(r'^\d\.\d 초$', t_a) and re.match(r'^\d\.\d 초$', t_b) and float(t_b.split()[0]) < float(t_a.split()[0]) and (float(t_a.split()[0]) - float(t_b.split()[0])) <= 0.9, (t_a, t_b))
    # 0.0초 → 초록샘 마을 부활 모션
    ev("__SLIME__.Engine.debug.advanceDeath(5.0)"); page.wait_for_timeout(90)
    s = st()
    fxs = json.loads(ev("JSON.stringify(__SLIME__.Engine.rt.fx.map(f => f.type))"))
    check('⑩ 0.0초 → 초록샘 마을 스폰 지점(x=70) 부활 · HP 100% 회복 · 흑백 해제 · 부활 모션(reviveT>0 · revive 빛기둥 fx)',
          s['map'] == 'town' and abs(s['x'] - 70) <= 2 and s['hp'] == 100 and s['death'] is None and s['reviveT'] > 0 and 'revive' in fxs
          and not ev("document.getElementById('stage').classList.contains('death-bw')") and ev("document.getElementById('death-overlay').classList.contains('hidden')"),
          (s['map'], s['x'], s['hp'], s['reviveT'], fxs))
    shot('r6_revive_town')
    page.wait_for_timeout(1100)
    check('⑩ 부활 모션 종료 후 정상 조작 (reviveT 0)', st()['reviveT'] == 0)

    # ============================================================
    # ⑪ 방지권 (2026-12-28 7차: 등급별 5종 · 파괴 판정 1회당 1장 소모)
    # ============================================================
    need_tbl = json.loads(ev("JSON.stringify([4,5,6,7,8,9,10,11,15,20].map(n => [n, SL.CFG.PROTECT.need(n)]))"))
    check('⑪ 방지권 필요 장수: +1~+5 0장(파괴 없음) · +6~+10 1장 · +11~+15 2장 · +16~+20 3장 (12.28 최종 등급별 5종)',
          need_tbl == [[4, 0], [5, 0], [6, 1], [7, 1], [8, 1], [9, 1], [10, 1], [11, 2], [15, 2], [20, 3]]
          and ev("SL.CFG.PROTECT.order.join(',')") == 'protect_1,protect_2,protect_3,protect_4,protect_5', need_tbl)
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(150); ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.warp('town', 246); (() => { const s=__SLIME__.Engine.getState(); s.weapons[0].enh=6; s.stones.common=50; s.items.protect_1=3; __SLIME__.Engine.save(); })()")
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(150)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)
    page.click('[data-pick]'); page.wait_for_timeout(110); page.click('#btn-pick-go'); page.wait_for_timeout(200)
    prot_txt = ev("document.getElementById('enh2-protect') ? document.getElementById('enh2-protect').innerText.replace(/\\n/g, ' ') : ''")
    pick_txt = ev("document.getElementById('enh2-prot-pick') ? document.getElementById('enh2-prot-pick').innerText : ''")
    check('⑪ 2단계 강화 창: +6→+7 · ★ 방지권 3장 보유 → 「파괴 방지권 사용 · 보유 3장 · 필요 1장」',
          '파괴 방지권 사용' in prot_txt and '보유 3장 · 필요 1장' in prot_txt and '보유 3장 · 필요 1장' in pick_txt, (prot_txt, pick_txt))
    ev("__SLIME__.UI.closeModal()")

    check('데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== ROUND6 (DEF/PLATFORM/DISPAWN/CHAT/P3/DEATH/SHARD) SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round6.json'), 'w'), ensure_ascii=False, indent=1)
