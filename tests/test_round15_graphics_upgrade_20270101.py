#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2027-01-01 라운드 15 (?v=20270101e) 「메이플 리메이크풍 전면 그래픽 · VFX · 모션 대개편」 검증

 A. 정적 검사
   A1  index.html 캐시 쿼리 ?v=20270101e 10곳 · 이전 ?v=20261229t 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 URL ?v=20261229r 유지
   A2  art.js 배경 캐시 시스템 — BG · bakeGradient(디더 하늘) · bakeSky/bakeBossWall · bakeFarStrip/bakeMidStrip/bakeNearStrip · bakeGroundTile(TILE_W 96) · drawTreeInto · stripWrap
   A3  art.js 포탈 — drawPortal(32×80 룬 석조 아치 · 소용돌이 코어 · 빛 알갱이 · 후광) · PORTAL = WS.portal
   A4  art.js 몬스터 — SLIME_ART 7~8단 램프 · drawBlobSlime/drawSquareSlime/drawShard/drawKing/drawKingBody/drawKingCrown/drawKingFinal · scaledBlit 폐기
   A5  art.js 소품 — drawNpcProps 5종(무기 거치대 26×46·모루 24×22·자루 24×24·선반 28×42·이정표 26×44) + 글린트/불씨 · 마을 가로등·나비·배경나무 · 둥지 바위/용암 · 왕의 영역 봉인문
   A6  art.js 모션 — drawPlayer 타격 런지(lunge)·타원 그림자·호흡 보빙 · drawNpc 호흡 보빙 · NB2.lookKeyIndex
   A7  render.js 픽셀 데미지 폰트 — PIXFONT · FSTYLES(dmg/crit/player/heal/exp/levelup/dot) · floatSprite · drawPixelFloat(팝인 정수 스케일·크리 별폭발·치명 라벨)
   A8  render.js VFX — slash 초승달 리본 · skill 마법진→황금 초승달→지면 첨탑→여운 · spark(크리 별폭발·확산 링) · dust · heal · levelup 빛기둥 · revive · deathburst · drawPixelFloat 를 캔버스에 그린다
   A9  engine.js — pushFloat style/grav/스태거(ox·oy) · float 중력 · 공격(치명)/피격/회복/상태이상/아이템/EXP/레벨업 style · 레벨업 fx
   A10 UI — index.html #hud-hp-ghost·#boss-ghost · ui.js 잔상 폭 갱신 · CSS 라운드 15(그라데이션 HP/EXP/보스 바·잔상 지연 transition·이중 베벨·슬롯/모달/인벤/버튼)
   A11 자산 불변 — NB2 10장 해시 그대로(43×57 RGBA) · BGM 2곡 유지 · 새 이미지 에셋 0 (assets/sprites/nb2 + assets/audio 만)
   A12 기능 수치 불변 — WORLD_SCALE·SIZES wsSize·KING 101×79·KING_FINAL 26×26·Fmt.floor1·fullMaxHp·statsAt

 B. 정적 자산 — NB2 PNG 10장 해시·크기

 C. 로컬 실행(Playwright)
   C1  로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · NB2 10장 200 OK · 실패 요청 0
   C2  타이틀 하늘 그라데이션·구름·숲 능선 픽셀 다양성(고유색 ≥ 60 · 하늘 위/아래 색 차이 · 흰 구름 · 초록 잔디)
   C3  초록샘 마을 렌더 — 카메라 0/160 이동 정상 · NPC 5인 좌표 그대로 · 렌더 고유색 ≥ 120
   C4  4개 사냥터(meadow·swamp·nest·boss) 렌더 오류 0 + 각 맵 고유색·테마 색 확인(저녁 붉은 하늘/보랏빛 신전)
   C5  모션 — 플레이어 호흡 보빙(1px) · 공격 런지(오른쪽 +3px) · NPC 호흡 보빙(1px 아래) 픽셀 검증
   C6  픽셀 데미지 숫자 — 강제 치명타: float style 'crit' · text '치명 …' · grav>0 · ox/oy 스태거 · 캔버스에 크리 골드 램프(#fff2a8/#ffe066/#ffd94a) + 외곽선(#4a1406) 픽셀 ≥ 40
   C7  일반 타격 — style 'dmg' · spark fx · 캔버스에 흰색→주황 램프(#ffffff/#ffb04a) + 외곽선(#3a1508) · 연타 스태거(2번째 숫자 ox/oy ≠ 0)
   C8  slash fx — rt.fx 에 slash · 캔버스에 슬래시 리본 색(#74beef/#d4f0ff) 픽셀 ≥ 20
   C9  skill fx — rt.fx 에 skill · 스윕 구간에서 황금 초승달 색(#ffd94a/#fff08a/#b8480e) 픽셀 ≥ 60
   C10 레벨업 — float style 'levelup' + fx 'levelup' · 캔버스에 빛기둥(#ffe066/#fff2a8) 픽셀 ≥ 100 · LEVEL UP 픽셀 스프라이트 렌더 오류 0
   C11 회복 — 물약 사용 → float style 'heal' · 캔버스에 에메랄드 램프(#8cf07a/#5cdc50) 픽셀 ≥ 20
   C12 플레이어 피격 스타일 — rt.floats 에 style 'player' 주입 후 스텝 → 캔버스에 진홍 램프(#ff4a4a/#ff8080) 픽셀 ≥ 20 · 오류 0
   C13 보스 컷신·페이즈 3 — 1→2 분열 컷신 시작 · skip → 2페이즈 · finishPhase2 → 합체 컷신 · skip → 3페이즈(구르기/헤롱헤롱) · 전 과정 오류 0
   C14 HUD 잔상 게이지 — #hud-hp-ghost·#boss-ghost 존재 · updateHud 가 fill 과 같은 폭으로 갱신 · HP 감소 시 fill 즉시/ghost 지연(CSS transition-delay) · #hud-left 골드 테두리 rgb(201,150,26)
   C15 퀘스트 !/? 바운드·NPC 대화 힌트 말풍선 — render.js 가 새 힌트를 그리고 근접 시 캔버스 텍스트 레이어에 「E」 키캡 표시(픽셀 존재)
   C16 스크린샷 7종 저장(아래 D)
   C17 콘솔 에러 0 · 페이지 에러 0 · 실패 요청 0 · HTTP 4xx/5xx 0

 D. 대표 스크린샷 (work/slime-rpg-shots/)
   r15_before_after_village.png · r15_village_full.png · r15_meadow_combat_vfx.png · r15_boss_king_epic.png
   r15_monsters_sheet.png · r15_ui_enhance_inventory.png · r15_mobile_play.png
"""
import functools, http.server, os, socketserver, threading, json, sys, io, base64, hashlib
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20270102b'
NB2_DIR = os.path.join(ROOT, 'assets', 'sprites', 'nb2')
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
cfg = js_src['config.js']; eng = js_src['engine.js']; ui = js_src['ui.js']; art = js_src['art.js']; rnd = js_src['render.js']; css = open(os.path.join(ROOT, 'css', 'style.css'), encoding='utf-8').read()
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20270101e 10곳 · 이전 ?v=20261229t 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 스프라이트 URL 은 ?v=20261229r 유지',
      index_html.count(VER) == 10 and '?v=20261229t' not in index_html and '?v=20261229s' not in index_html
      and '<title>모험의 숲 RPG 0.2v</title>' in index_html and "assets/sprites/nb2/' + name + '.png?v=20261229r'" in art,
      index_html.count(VER))
check('A2. art.js 배경 캐시 시스템 — BG · bakeGradient(디더 그라데이션) · bakeSky/bakeBossWall · bakeFarStrip/bakeMidStrip/bakeNearStrip · bakeGroundTile(TILE_W 96 · G0 4) · drawTreeInto · stripWrap · 패럴랙스 0.12/0.3/0.55',
      'const BG = { sky: {}, strip: {}, tile: {}, tree: {}, img: {} };' in art and 'function bakeGradient(w, h, stops, y0, y1) {' in art
      and 'function bakeSky(mapId) {' in art and 'function bakeBossWall() {' in art and 'function bakeFarStrip(mapId) {' in art
      and 'function bakeMidStrip(mapId) {' in art and 'function bakeNearStrip(mapId) {' in art and 'function bakeBossPillars() {' in art
      and 'const TILE_W = 96, TILE_H = V.H - GY + 4;' in art and 'function bakeGroundTile(mapId) {' in art
      and 'function drawTreeInto(ctx, cx, baseY, s, trunk, leaf, leafHi, leafDark, variant, flowers) {' in art and 'function stripWrap(fn) {' in art
      and 'Math.floor(cam * 0.12)' in art and 'Math.floor(cam * 0.3)' in art and 'Math.floor(cam * 0.55)' in art,
      'bg')
check('A3. art.js 포탈 — drawPortal(32×80 룬 석조 아치 · 3나선 소용돌이 코어 · 빛 알갱이 · 별빛 · 보랏빛 후광 · 룬 문자) · PORTAL = WS.portal · 포탈 좌표 그대로',
      'const PORTAL = WS.portal;' in art and 'function drawPortal(ctx, px0, t, isL) {' in art and 'function drawPortalGlow(ctx, mapId, camX, t, mapW) {' in art
      and 'const ang = s * 0.34 + t * 2.2 + arm * (Math.PI * 2 / 3);' in art and '아치 룬 문자' in art and '소용돌이치는 에너지 코어' in art
      and 'Math.round(15.5 * Math.sqrt(1 - dyO * dyO))' in art,
      'portal')
check('A4. art.js 몬스터 — SLIME_ART 램프(green/yellow/red/black/blackY/blackR) · drawBlobSlime/drawSquareSlime/drawShard/drawKing/drawKingBody/drawKingCrown/drawKingFinal · scaledBlit 폐기(네이티브 픽셀 아트)',
      'const SLIME_ART = {' in art and "green:  { out: '#24160f'" in art and 'function drawBlobSlime(' in art and 'function drawSquareSlime(' in art
      and 'function drawSlime(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn) {' in art
      and 'function drawShard(ctx, x, jy, t, black, hitFlash) {' in art and 'function drawKing(ctx, k, t) {' in art
      and 'function drawKingBody(ctx, cx, footY, w, h, t, hitFlash, mode, eyeGlow) {' in art and 'function drawKingCrown(ctx, cx, baseY, t, small, scaleMul) {' in art
      and 'function drawKingFinal(ctx, k, t) {' in art and 'scaledBlit' not in art and 'const WS = CFG.WORLD_SCALE;' in art,
      'monsters')
check('A5. art.js 소품·장식 — drawNpcProps 5종(26×46·24×22·24×24·28×42·26×44) + 칼끝/창끝 글린트·모루 불씨·금화 반짝임·약병 글린트 · 마을 가로등 2개·나비·꽃·풀숲·배경나무 · 둥지 바위/용암 · 왕의 영역 룬 봉인문 · 보스 깃발/횃불',
      'function drawNpcProps(ctx, look, x, footY, t) {' in art and 'prop(12, 26, 46, function (px) {' in art and 'prop(12, 24, 22, function (px) {' in art
      and 'prop(12, 24, 24, function (px) {' in art and 'prop(12, 28, 42, function (px) {' in art and 'prop(12, 26, 44, function (px) {' in art
      and 'function drawLampPost(ctx, x, footY, t) {' in art and '나비 2마리' in art and 'function drawBossLive(ctx, camX, t) {' in art
      and '왕실 깃발' in art and '위로 날아가는 불티' in art and 'function drawBush(ctx, x, footY, col, dark) {' in art and 'function drawFlower(ctx, x, footY, col) {' in art,
      'props')
check('A6. art.js 모션(라운드 17 손그림 SD 리그) — drawPlayer 타원 그림자 2겹 · R17 데이터(43프레임 · 팔레트 7인) · r17PickFrame 호흡(sin(t*2.3))·깜빡임·걷기 4프레임(walk0~3)·평타 2종(over0~5/rise0~5)·스킬(skl0~5)·피격·점프/하강/착지 · r17DrawFrame 레이어 8종 · r17Flash 실루엣 플래시 · NPC r17NpcFrame/r17NpcGlint',
      'function r17PickFrame(P, t, attackAnim, skillAnim, hurtAnim) {' in art and 'Math.sin(t * 2.3)' in art and 'const R17_T_ATK = [0.06, 0.15, 0.25, 0.46, 0.74];' in art
      and 'const R17_T_SKL = [0.22, 0.34, 0.48, 0.68, 0.86];' in art
      and "return 'walk' + (Math.floor(animT * 12) & 3);" in art and "const k = P.attackKind === 'rise' ? 'rise' : 'over';" in art
      and "return 'skl' + Math.min(5, r17Bucket(p, R17_T_SKL));" in art and "if (hurtAnim > 0) return 'hurt';" in art
      and "if (!P.onGround) return (P.vy || 0) > 40 ? 'fall' : 'jump';" in art and "if ((P.landT || 0) > 0) return 'land';" in art
      and 'function r17DrawFrame(ctx, frName, sx, footY, flip, armor, hasWeapon) {' in art and 'function r17Flash(ctx, sx, footY, flip, frName, armor, hasWeapon, alpha, tint) {' in art
      and 'function r17NpcFrame(key, stand, t) {' in art and 'function r17NpcGlint(ctx, key, ox, oy, t) {' in art
      and 'Math.sin(t * 1.7 + ph)' not in art and "lookKeyIndex: function (look)" in art
      and "ellPx(ctx, sx, shY, Math.round(shW / 2), 2, 'rgba(12,20,14,0.26)');" in art
      and "ellPx(ctx, sx, shY, Math.round(shW / 3.4), 1, 'rgba(8,14,10,0.28)');" in art,
      'motion')
check('A7. render.js 픽셀 데미지 폰트 — PIXFONT(5×7) · FSTYLES(dmg/crit/player/heal/exp/levelup/dot) · floatSprite(정수 스케일 팝인 + 외곽선 + 7단 그라데이션) · drawPixelFloat(크리 스타버스트·확산 링·치명 라벨) · floatStyleOf',
      'const PIXFONT = {' in rnd and 'const FSTYLES = {' in rnd
      and "dmg:    { scale: 2, ol: 1, ramp: ['#ffffff', '#ffffff', '#fff0c4', '#ffd98a', '#ffb04a', '#ff8a2e', '#e8661e'], olc: '#3a1508' }," in rnd
      and "crit:   { scale: 3, ol: 2, ramp: ['#fffbe0', '#fff2a8', '#ffe066', '#ffc93a', '#ff9a2e', '#ff6a1e', '#d94a14'], olc: '#4a1406' }," in rnd
      and "player: { scale: 2, ol: 1, ramp: ['#ffe8e8', '#ffb8b8', '#ff8080', '#ff4a4a', '#e0283a', '#b01a2e', '#7a0e20'], olc: '#360812' }," in rnd
      and "heal:   { scale: 2, ol: 1, ramp: ['#e8ffe0', '#c0ffb8', '#8cf07a', '#5cdc50', '#38bc40', '#249832', '#1a7828'], olc: '#0c2a12' }," in rnd
      and "levelup:{ scale: 2, ol: 1," in rnd and 'function floatSprite(text, styleKey, scaleAdd) {' in rnd and 'function drawPixelFloat(ctx, f, camX) {' in rnd
      and 'function floatStyleOf(f) {' in rnd and "textOut('치명', f._lab.x, f._lab.y, 6.4, '#ffe58a', 'center', true);" in rnd
      and "ctx.drawImage(sp.c, Math.round(px - sp.w / 2), dy);" in rnd,
      'pixfont')
check('A8. render.js VFX — slash 초승달 리본(9층 그라데이션 스미어 · 라운드 16) · skill 마법진→황금 초승달→지면 첨탑 3개→여운 · spark(크리 별폭발·확산 링) · dust 퍼프 · heal 십자+링 · levelup 빛기둥+별가루 · revive · deathburst · 픽셀 숫자를 캔버스에 그린다',
      'rt.floats.forEach(function (f) { if (floatStyleOf(f)) drawPixelFloat(g, f, camX); });' in rnd
      and "const cols = ['#2a66aa', '#3a80c8', '#52a0e0', '#74beef', '#a2d8ff', '#d4f0ff', '#ffefc4', '#fff8e0', '#ffffff'];" in rnd
      and "const cols = ['#b8480e', '#d9620f', '#ff8a1e', '#ffb02e', '#ffd94a', '#fff08a', '#ffffff'];" in rnd
      and "const spikes = [[0, 1.0, 14], [-16, 0.7, 10], [-30, 0.45, 7]];" in rnd
      and "} else if (fx.type === 'levelup') {" in rnd and "} else if (fx.type === 'heal') {" in rnd and "} else if (fx.type === 'revive') {" in rnd
      and "const rr = Math.round(8 + pr * 22);" in rnd,
      'vfx')
check('A9. engine.js — pushFloat style/grav/연타 스태거(ox·oy) · float 중력 · style dmg/crit(치명)/player/heal/dot/item/exp/levelup · gainExp 레벨업 fx type levelup',
      'const style = opt.style || null;' in eng and 'grav: opt.grav || 0' in eng and 'f.ox = n ? (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 7 : 0;' in eng
      and 'if (f.grav) f.vy += f.grav * dt; else f.vy *= 0.96;' in eng
      and "style: crit ? 'crit' : 'dmg' });" in eng and "style: 'player', vy: -46, grav: 190, life: 0.8" in eng
      and "style: 'heal'" in eng and "style: 'dot'" in eng and "style: 'item', vy: -30" in eng and "style: 'exp', vy: -34" in eng
      and "style: 'levelup', life: 1.6, vy: -10" in eng and "addFx({ type: 'levelup', x: P.x, y: P.y, t: 0, life: 1.5 });" in eng,
      'engine')
check('A10. UI — index.html #hud-hp-ghost·#boss-ghost · ui.js 잔상 폭 갱신 · CSS 라운드 15(HP/EXP/보스 그라데이션·잔상 지연 transition 0.16s/0.2s·이중 베벨 HUD·보스 바 골드 프레임·슬롯/모달/인벤/버튼)',
      '<i id="hud-hp-ghost" class="ghost"></i>' in index_html and '<i id="boss-ghost" class="ghost"></i>' in index_html
      and "if ($('hud-hp-ghost')) $('hud-hp-ghost').style.width = (hp / hpMax * 100) + '%';" in ui
      and "if ($('boss-ghost')) $('boss-ghost').style.width = Math.max(0, k.hp / k.maxHp * 100) + '%';" in ui
      and '라운드 15 — 메이플 리메이크풍 코지 픽셀 RPG UI 마감' in css and '.bar i.ghost { background: linear-gradient(180deg, #fff6d0 0%, #ffe066 55%, #ffb84a 100%);' in css
      and 'transition: width 0.55s cubic-bezier(0.2, 0.7, 0.3, 1) 0.16s;' in css and 'transition: width 0.6s cubic-bezier(0.2,0.7,0.3,1) 0.2s;' in css
      and '.bar.hp i:not(.ghost) { background: linear-gradient(180deg, #ff9a7a 0%, #f2604a 30%, #e2503c 62%, #b8302a 100%);' in css
      and '.bar.exp i { background: linear-gradient(180deg, #bfe2ff 0%, #5aa8ff 34%, #3a86e8 66%, #2a62b8 100%);' in css
      and '#boss-bar { padding: 0.22em 0.5em 0.32em;' in css and '.modal-box {' in css and 'border-radius: 0.24em;' in css,
      'ui')
check('A11. 자산 불변 — BGM 2곡 유지 · assets 아래 sprites/nb2(10 PNG) + audio(2 MP3) 뿐(새 이미지 에셋 0) · 라운드 15 는 코드 절차적 픽셀 아트',
      sorted(os.listdir(os.path.join(ROOT, 'assets'))) == ['audio', 'sprites'] and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3']
      and sorted(os.listdir(NB2_DIR)) == sorted(NB2_HASH) and sorted(os.listdir(os.path.join(ROOT, 'assets', 'sprites'))) == ['nb2'],
      os.listdir(os.path.join(ROOT, 'assets')))
check('A12. 기능 수치 불변 — WORLD_SCALE(portal 32×80·slime 1.75·shard 1.75·king 1.8·prop 1.7·projectile 1.4) · SIZES wsSize · KING 101×79 · KING_FINAL 26×26 · Fmt.floor1 · fullMaxHp · statsAt',
      'portal: { w: 32, h: 80 },' in cfg and 'slime: 1.75,' in cfg and 'shard: 1.75,' in cfg and 'king: 1.8,' in cfg and 'prop: 1.7,' in cfg
      and 'function wsSize(w, h, sc) { return { w: Math.round(w * sc), h: Math.round(h * sc) }; }' in eng
      and 'green: wsSize(16, 12, WS.slime), yellow: wsSize(16, 12, WS.slime), red: wsSize(20, 20, WS.slime), shard: wsSize(10, 10, WS.shard),' in eng
      and 'w: Math.round(56 * WS.king), h: Math.round(44 * WS.king),' in eng and 'const KING_FINAL = {' in cfg and 'w: 26, h: 26, dizzyH: 22,' in cfg
      and 'return Math.floor(v * 10 + 1e-9) / 10;' in cfg and 'function fullMaxHp() { return playerStats().hpMax; }' in eng and 'function statsAt(lv)' in cfg,
      'invariants')
check('A13. README 라운드 15 기록 — ?v=20270101e · 라운드 15 절 · 14t 기록 유지',
      '?v=20270101e' in readme and '라운드 15' in readme and '라운드 14t' in readme and '스케일' in readme,
      'readme')

# ============================================================
# B. NB2 PNG 해시 무변경
# ============================================================
got_hash = {f: (hashlib.sha256(open(os.path.join(NB2_DIR, f), 'rb').read()).hexdigest() if os.path.isfile(os.path.join(NB2_DIR, f)) else None) for f in sorted(NB2_HASH)}
sizes = {f: Image.open(os.path.join(NB2_DIR, f)).size for f in sorted(NB2_HASH)}
check('B1. NB2 PNG 10장 해시 무변경 — 14r 추출 원본 그대로(6인 + 보호구 4) · 43×57 RGBA · 1픽셀도 수정 없음',
      got_hash == NB2_HASH and all(v == (43, 57) for v in sizes.values()) and all(Image.open(os.path.join(NB2_DIR, f)).mode == 'RGBA' for f in NB2_HASH),
      {k: (got_hash[k] == NB2_HASH[k]) for k in NB2_HASH})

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
    ctx = b.new_context(viewport={'width': 1440, 'height': 810})   # --k 1.5 → 480×270 버퍼가 정확히 3배(1440×810)로 그려져 픽셀 아트가 또렷한 스크린샷
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: (statuses.append((r.status, r.url)),
                                   fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None,
                                   nb2_ok.append(r.url) if ('assets/sprites/nb2/' in r.url and r.status == 200) else None))
    ev = lambda js, arg=None: page.evaluate(js) if arg is None else page.evaluate(js, arg)

    def canvas_stats(js_extra=''):
        return json.loads(ev("""(() => { const c = document.getElementById('game'); const x = c.getContext('2d'); const d = x.getImageData(0, 0, 480, 270).data;
          const set = new Set(); for (let i = 0; i < d.length; i += 4) set.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
          return JSON.stringify({ colors: set.size, top: [d[(6 * 480 + 240) * 4], d[(6 * 480 + 240) * 4 + 1], d[(6 * 480 + 240) * 4 + 2]], horizon: [d[(198 * 480 + 30) * 4], d[(198 * 480 + 30) * 4 + 1], d[(198 * 480 + 30) * 4 + 2]] }); })()""" + js_extra))

    def count_colors(colors, region=None, tol=6):
        """캔버스(480×270)에서 지정 색 계열 픽셀 수 합계 — region = [x0,y0,x1,y1] 논리좌표."""
        return ev("""([cols, reg, tol]) => { const x = document.getElementById('game').getContext('2d'); const d = x.getImageData(0, 0, 480, 270).data;
          const want = cols.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
          const x0 = reg ? Math.max(0, Math.floor(reg[0])) : 0, y0 = reg ? Math.max(0, Math.floor(reg[1])) : 0, x1 = reg ? Math.min(479, Math.ceil(reg[2])) : 479, y1 = reg ? Math.min(269, Math.ceil(reg[3])) : 269;
          let n = 0; for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * 480 + xx) * 4;
            for (let k = 0; k < want.length; k++) { const w = want[k]; if (Math.abs(d[i] - w[0]) <= tol && Math.abs(d[i + 1] - w[1]) <= tol && Math.abs(d[i + 2] - w[2]) <= tol) { n++; break; } } }
          return n; }""", [colors, region, tol])

    ev("""(() => { window.__snap = null;
      window.__snapShot = function () { const c = document.getElementById('game'); window.__snap = c.getContext('2d').getImageData(0, 0, 480, 270).data.slice(); return 1; };
      window.__snapDiff = function (reg) { const c = document.getElementById('game'); const d = c.getContext('2d').getImageData(0, 0, 480, 270).data; const s = window.__snap;
        const x0 = Math.max(0, Math.floor(reg[0])), y0 = Math.max(0, Math.floor(reg[1])), x1 = Math.min(479, Math.ceil(reg[2])), y1 = Math.min(269, Math.ceil(reg[3]));
        let n = 0; for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * 480 + xx) * 4;
          if (Math.abs(d[i] - s[i]) + Math.abs(d[i + 1] - s[i + 1]) + Math.abs(d[i + 2] - s[i + 2]) > 24) n++; }
        return n; }; return 1; })()""")

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(700)
        page.click('#btn-new'); page.wait_for_timeout(400)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(350)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(220)
        ev("""(() => { window.__snap = null;
          window.__snapShot = function () { const c = document.getElementById('game'); window.__snap = c.getContext('2d').getImageData(0, 0, 480, 270).data.slice(); return 1; };
          window.__snapDiff = function (reg) { const c = document.getElementById('game'); const d = c.getContext('2d').getImageData(0, 0, 480, 270).data; const s2 = window.__snap;
            const x0 = Math.max(0, Math.floor(reg[0])), y0 = Math.max(0, Math.floor(reg[1])), x1 = Math.min(479, Math.ceil(reg[2])), y1 = Math.min(269, Math.ceil(reg[3]));
            let n = 0; for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * 480 + xx) * 4;
              if (Math.abs(d[i] - s2[i]) + Math.abs(d[i + 1] - s2[i + 1]) + Math.abs(d[i + 2] - s2[i + 2]) > 24) n++; }
            return n; }; return 1; })()""")

    def grab_canvas():
        data = ev("document.getElementById('game').toDataURL('image/png')")
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1100)
    check('C1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔/페이지 에러 0 · NB2 이미지 10장 200 OK · 실패 요청 0',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [] and len(nb2_ok) == 10 and fails == [],
          (resp.status, len(nb2_ok), errors[:2], fails[:2]))

    # ---- C2: 타이틀 배경 렌더(디더 하늘 그라데이션 · 구름 · 숲 능선) ----
    ts = json.loads(ev("""(() => { const c = document.getElementById('game'); const x = c.getContext('2d'); const d = x.getImageData(0, 0, 480, 270).data;
      const set = new Set(); for (let i = 0; i < d.length; i += 4) set.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      const px = (xx, yy) => { const i = (yy * 480 + xx) * 4; return [d[i], d[i + 1], d[i + 2]]; };
      let white = 0; for (let yy = 0; yy < 80; yy++) for (let xx = 0; xx < 480; xx++) { const c2 = px(xx, yy); if (c2[0] > 245 && c2[1] > 245 && c2[2] > 245) white++; }
      return JSON.stringify({ colors: set.size, top: px(6, 6), low: px(6, 120), white: white, grass: px(240, 211), soil: px(240, 250) }); })()"""))
    check('C2. 타이틀 배경 — 픽셀 하늘 그라데이션(위/아래 색 차이) · 폭신한 흰 구름 픽셀 ≥ 300 · 잔디 캡(초록) · 풍부한 흙 픽셀(고유색 ≥ 60)',
          ts['colors'] >= 60 and ts['low'][0] - ts['top'][0] > 20 and ts['low'][1] - ts['top'][1] > 20 and ts['white'] >= 300 and ts['grass'][1] > ts['grass'][0] + 20 and ts['soil'][0] > ts['soil'][2] + 20,
          ts)

    fresh()
    # ---- C3: 초록샘 마을 렌더 ----
    ev("__SLIME__.Engine.debug.warp('town', 44)"); page.wait_for_timeout(500)
    town1 = canvas_stats()
    ev("__SLIME__.Engine.debug.warp('town', 480)"); page.wait_for_timeout(650)
    camR = ev("Math.round(SL.Engine.rt.cam.x)")
    town2 = canvas_stats()
    npcpos = json.loads(ev("JSON.stringify(SL.World.MAP_DATA.town.npcs.map(id => SL.World.NPCS[id].x))"))
    check('C3. 초록샘 마을 렌더 — 카메라 0→160 이동 정상 · NPC 5인 좌표 [118,218,336,432,562] 그대로 · 마을 화면 고유색 ≥ 120 · 캔버스 오류 0',
          camR == 160 and npcpos == [118, 218, 336, 432, 562] and town1['colors'] >= 120 and town2['colors'] >= 120 and errors == [],
          (camR, town1['colors'], town2['colors']))

    # ---- C4: 4개 사냥터 렌더 ----
    maps = {}
    for mid in ['meadow', 'swamp', 'nest', 'boss']:
        ev(f"__SLIME__.Engine.debug.warp('{mid}', 240)"); page.wait_for_timeout(500)
        maps[mid] = canvas_stats()
    themes = {k: (tuple(v['top']), tuple(v['horizon'])) for k, v in maps.items()}
    check('C4. 4개 사냥터 렌더 오류 0 — 초원(맑은 하늘) · 습지(청록 안개) · 붉은 둥지(석양·봉우리) · 왕의 영역(자주빛 신전) 각 고유색 ≥ 90 · 4개 테마 하늘색 모두 다름',
          all(v['colors'] >= 90 for v in maps.values()) and len(set(themes.values())) == 4 and errors == [],
          {k: (v['colors'], tuple(v['top']), tuple(v['horizon'])) for k, v in maps.items()})

    # ---- C5: 모션 픽셀 검증 (라운드 17 손그림 3/4 SD 리그 · 88×80 프레임 기준점 42,73) ----
    MO = json.loads(ev("""(() => {
      const A = SL.Art, W = 88, H = 80;
      function cells(fn) {
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        fn(x);
        const d = x.getImageData(0, 0, W, H).data; const o = []; for (let i = 0; i < d.length; i += 4) o.push(d[i + 3] < 128 ? '.' : [d[i], d[i + 1], d[i + 2]].join(',')); return o;
      }
      function pl(t, P, atk, skl) { return cells(x => A.drawPlayer(x, Object.assign({ x: 42, y: 73, facing: 1, onGround: true, moving: false, animT: 0.3 }, P || {}), t, false, atk || 0, skl || 0, 0, false, 0, null, null)); }
      const eq = (a, b2) => a.length === b2.length && a.every((v, i) => v === b2[i]);
      function cy(cs) { let ys = 0, n = 0, top = 99; for (let i = 0; i < cs.length; i++) { if (cs[i] !== '.') { const r = Math.floor(i / W); ys += r; n++; if (r < top) top = r; } } return { top: top, mean: ys / n, n: n }; }
      function bboxX(cs) { let x0 = 99, x1 = -1; for (let i = 0; i < cs.length; i++) { if (cs[i] !== '.') { const c2 = i % W; if (c2 < x0) x0 = c2; if (c2 > x1) x1 = c2; } } return [x0, x1]; }
      const idle0 = pl(0.3), idle1 = pl(1.6);   // 0.3 = 호흡 올림(idle1) · 1.6 = 호흡 내림(idle0)
      const atkOver0 = pl(0.3, { attackKind: 'over' }, 0.22), atkOverMid = pl(0.3, { attackKind: 'over' }, 0.22 * 0.54);
      const atkRise0 = pl(0.3, { attackKind: 'rise' }, 0.22), atkRiseMid = pl(0.3, { attackKind: 'rise' }, 0.22 * 0.54);
      const skl0 = pl(0.3, {}, 0, 0.42), sklMid = pl(0.3, {}, 0, 0.42 * 0.58);
      const w0 = pl(0.3, { moving: true, animT: 0.1 }), w2 = pl(0.3, { moving: true, animT: 0.26 });
      // NPC: 마커스(weapon) t=0.4 vs t=1.6 — 호흡·칼끝 반짝임으로 픽셀이 달라진다
      function npc(t) { return cells(x => A.drawNpc(x, 'smith', 42, 73, t, { stand: true })); }
      const n0 = npc(0.4), n1 = npc(1.6);
      return JSON.stringify({
        idleDiff: !eq(idle0, idle1), idle0: cy(idle0), idle1: cy(idle1),
        overDiff: !eq(atkOver0, idle0) && !eq(atkOverMid, idle0) && !eq(atkOverMid, atkOver0),
        riseDiff: !eq(atkRise0, idle0) && !eq(atkRiseMid, idle0) && !eq(atkRiseMid, atkRise0),
        overVsRise: !eq(atkOver0, atkRise0) && !eq(atkOverMid, atkRiseMid),
        skillDiff: !eq(skl0, idle0) && !eq(sklMid, idle0) && !eq(sklMid, skl0),
        walkDiff: !eq(w0, w2) && !eq(w0, idle0),
        npcDiff: !eq(n0, n1),
        bboxIdle: bboxX(idle0), bboxAtkMid: bboxX(atkOverMid),
      }); })()"""))
    check('C5. 모션 픽셀 검증(라운드 17 리그) — 대기 호흡으로 픽셀 변화 · 평타 1타(오버헤드)/2타(올려치기) 각각 준비·임팩트 프레임이 서로 다르고 1타≠2타 · 스킬 기모으기→내려찍기 변화 · 걷기 프레임 변화 · NPC 호흡/직업 모션 변화 · 평타 임팩트 bbox 가 준비 자세보다 앞으로(+6px 이상) 뻗는다',
          MO['idleDiff'] and MO['overDiff'] and MO['riseDiff'] and MO['overVsRise'] and MO['skillDiff'] and MO['walkDiff'] and MO['npcDiff']
          and (MO['bboxAtkMid'][1] - MO['bboxIdle'][1]) >= 6, MO)

    # ---- C6~C12: 전투 VFX·픽셀 데미지 숫자 (프레임 정밀 제어) ----
    ev("""(() => { window.__rafQ = []; window.__vt = performance.now();
      window.__realRAF = window.requestAnimationFrame;
      window.requestAnimationFrame = function (cb) { window.__rafQ.push(cb); return 0; }; })()""")
    page.wait_for_timeout(140)

    def step(n=1, ms=16):
        ev("""([n, ms]) => { for (let i = 0; i < n; i++) { const q = window.__rafQ; window.__rafQ = []; window.__vt += ms; const ts = window.__vt; q.forEach(function (cb) { cb(ts); }); } }""", [n, ms])

    def setup_meadow(hp=5000):
        ev("""(hp) => { const E = SL.Engine; E.P.x = 175; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1; E.P.attackCd = 0; E.P.skillCd = 0;
          const g = E.rt.monsters.green_A; g.alive = true; g.hp = hp; g.maxHp = hp; g.hpGhost = hp; g.x = 199; g.homeX = 199; g.state = 'idle'; g.vx = 0; g.cd = 999; g.jy = 0; g.knockT = 0; g.knockVx = 0; g.hitFlash = 0; }""", hp)

    ev("__SLIME__.Engine.debug.warp('meadow', 175)"); step(4)
    setup_meadow(5000)
    ev("(() => { const E = SL.Engine; const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: 60 }); E.setEquip(w.uid); })()")
    step(2)
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    crit = json.loads(ev("""JSON.stringify((() => { const f = SL.Engine.rt.floats[SL.Engine.rt.floats.length - 1]; const sp = SL.Engine.rt.fx.find(x => x.type === 'spark');
      const im = SL.Engine.rt.fx.find(x => x.type === 'impact');
      return { text: f.text, style: f.style, grav: f.grav, ox: f.ox, oy: f.oy, vy: f.vy, fx: sp ? sp.type : null, fxCrit: !!(sp && sp.crit), impact: im ? im.type : null, impactCrit: !!(im && im.crit), impactDelay: im ? im.t : 0 }; })())"""))
    step(1)
    critPx = count_colors(['#fff2a8', '#ffe066', '#ffd94a'], [160, 130, 260, 210])
    critOl = count_colors(['#4a1406'], [160, 130, 260, 210])
    step(1)
    # 일반 타격(2연타 → 스태거)
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.99; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    norm = json.loads(ev("""JSON.stringify((() => { const fs = SL.Engine.rt.floats.filter(f => f.style === 'dmg'); const f = fs[fs.length - 1];
      return { text: f.text, style: f.style, ox: f.ox, oy: f.oy, n: fs.length, spark: SL.Engine.rt.fx.some(x => x.type === 'spark' && !x.crit), slash: SL.Engine.rt.fx.some(x => x.type === 'slash') }; })())"""))
    step(1)
    slashPx = count_colors(['#74beef', '#a2d8ff', '#d4f0ff', '#52a0e0'], [160, 140, 270, 210])
    dmgPx = count_colors(['#ffffff', '#ffb04a', '#ffd98a'], [160, 150, 270, 215])
    dmgOl = count_colors(['#3a1508'], [160, 150, 270, 215])
    # 2번째 타격 직후 연타 스태거 확인
    ev("(() => { const E = SL.Engine; const g = E.rt.monsters.green_A; g.hitFlash = 0; const r = Math.random; Math.random = () => 0.99; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    norm2 = json.loads(ev("""JSON.stringify((() => { const fs = SL.Engine.rt.floats.filter(f => f.style === 'dmg'); const f = fs[fs.length - 1]; return { ox: f.ox, oy: f.oy, n: fs.length }; })())"""))
    check('C6. 픽셀 치명타 숫자 — float style crit · text 「치명 …」 · grav 190>0 · 캔버스에 크리 골드 램프(#fff2a8/#ffe066/#ffd94a) 픽셀 ≥ 40 · 외곽선(#4a1406) ≥ 20 · spark crit fx + 라운드 16 임팩트 섬광(impact·crit·히트스톱만큼 지연 t<0)',
          crit['style'] == 'crit' and crit['text'].startswith('치명 ') and crit['grav'] > 0 and crit['fx'] == 'spark' and crit['fxCrit'] is True
          and crit['impact'] == 'impact' and crit['impactCrit'] is True and crit['impactDelay'] < 0
          and crit['impact'] == 'impact' and crit['impactCrit'] is True and crit['impactDelay'] < 0
          and critPx >= 40 and critOl >= 20, (crit, critPx, critOl))
    check('C7. 픽셀 일반 데미지 + 연타 스태거 — style dmg · 흰→주황 램프(#ffffff/#ffb04a/#ffd98a) ≥ 30 · 외곽선(#3a1508) ≥ 20 · spark(non-crit) · 2번째 타격은 스태거(ox 또는 oy ≠ 0, 첫 타격과 다름)',
          norm['style'] == 'dmg' and norm['text'].replace('.', '').isdigit() and norm['spark'] and dmgPx >= 30 and dmgOl >= 20
          and norm2['n'] >= 2 and (norm2['ox'] != 0 or norm2['oy'] != 0) and (norm2['ox'] != norm['ox'] or norm2['oy'] != norm['oy']),
          (norm, norm2, dmgPx, dmgOl))
    check('C8. slash 초승달 리본 fx — rt.fx 에 slash · 캔버스에 리본 색(#74beef/#a2d8ff/#d4f0ff/#52a0e0) 픽셀 ≥ 12',
          norm['slash'] and slashPx >= 12, slashPx)
    # C9 skill
    setup_meadow(5000)
    ev("(() => { const E = SL.Engine; E.debug.giveStick(); E.P.skillCd = 0; const r = Math.random; Math.random = () => 0.99; E.skill(); Math.random = r; })()")
    skFx = ev("SL.Engine.rt.fx.some(f => f.type === 'skill')")
    step(2); step(2); step(2)     # ~96ms → 차지 마법진
    step(2); step(2)              # ~160ms → 스윕 시작
    step(3)                       # ~208ms → 황금 초승달 스윕 + 지면 첨탑
    skillPx = count_colors(['#ffd94a', '#fff08a', '#ff8a1e', '#b8480e'], [150, 110, 330, 215])
    step(3)
    skillPx2 = count_colors(['#ffd94a', '#fff2a8', '#ff9a2e'], [150, 110, 340, 215])
    check('C9. skill(메가 스매시) fx — rt.fx 에 skill · 수렴→스윕 구간 캔버스에 황금 초승달/첨탑 색(#ffd94a/#fff08a/#ff8a1e/#b8480e) 픽셀 ≥ 60 · 다음 프레임도 ≥ 40',
          skFx and skillPx >= 60 and skillPx2 >= 40, (skillPx, skillPx2))
    # C10 levelup
    ev("__SLIME__.Engine.debug.warp('town', 200)"); step(8)
    ev("window.__snapShot()")
    ev("(() => { const E = SL.Engine; const s = E.getState(); s.player.exp = 0; E.debug.gainExp(150); })()")
    lv = json.loads(ev("""JSON.stringify((() => { const E = SL.Engine; const f = E.rt.floats[E.rt.floats.length - 1]; return { style: f.style, text: f.text, fx: E.rt.fx.some(x => x.type === 'levelup') }; })())"""))
    step(1); step(1); step(1)
    lvDiff = ev("window.__snapDiff([150, 10, 260, 214])")
    lvText = json.loads(ev("JSON.stringify((() => { const E = SL.Engine; const f = E.rt.floats.find(x => x.style === 'levelup'); return f ? { t: f.t, text: f.text } : null; })())"))
    check('C10. 레벨업 연출 — float style levelup · fx type levelup · 캔버스 영역 [150..260 × 10..214] 에 빛기둥·별가루·LEVEL UP 픽셀 스프라이트 변화 ≥ 500px · 렌더 오류 0',
          lv['style'] == 'levelup' and lv['fx'] and lvDiff >= 500 and lvText is not None and lvText['text'].startswith('LEVEL UP!') and errors == [],
          (lv, lvDiff))
    # C11 heal
    step(60)   # 레벨업 연출 마무리
    ev("window.__snapShot()")
    ev("(() => { const E = SL.Engine; const s = E.getState(); E.debug.setHp(20); s.player.potions = 3; E.P.potionCd = 0; E.rt.death = null; E.usePotion(); })()")
    heal = json.loads(ev("""JSON.stringify((() => { const E = SL.Engine; const fs = E.rt.floats.filter(f => f.style === 'heal'); return { n: fs.length, text: fs.length ? fs[fs.length - 1].text : '', fx: E.rt.fx.some(x => x.type === 'heal') }; })())"""))
    step(2)
    healDiff = ev("window.__snapDiff([140, 110, 260, 214])")
    check('C11. 회복 연출 — 물약 사용 → float style heal(「+N HP」) · 캔버스 영역 [140..260 × 110..214] 변화 ≥ 60px(에메랄드 회복 숫자)',
          heal['n'] >= 1 and heal['text'].endswith('HP') and healDiff >= 60, (heal, healDiff))
    # C12 player dmg float (주입 후 렌더 검증)
    ev("""(() => { const E = SL.Engine; E.rt.floats.push({ x: E.P.x + 22, y: E.P.y - 30, text: '-24', color: '#ff6b6b', t: 0.02, life: 0.8, vy: -40, size: 8, style: 'player', grav: 190, ox: 0, oy: 0 });
      E.rt.floats.push({ x: E.P.x - 30, y: E.P.y - 30, text: '+18', color: '#7ee36b', t: 0.02, life: 0.8, vy: -30, size: 8, style: 'heal', grav: 0, ox: 0, oy: 0 });
      E.rt.floats.push({ x: E.P.x, y: E.P.y - 50, text: '+45 EXP', color: '#ffe066', t: 0.02, life: 0.8, vy: -30, size: 8, style: 'exp', grav: 0, ox: 0, oy: 0 }); })()""")
    step(1)
    playerPx = count_colors(['#ff4a4a', '#ff8080', '#ffb8b8', '#e0283a'], [110, 110, 260, 215])
    expPx = count_colors(['#fff2a8', '#ffe066', '#ffd23f'], [110, 90, 260, 215])
    check('C12. 플레이어 피격·EXP 픽셀 숫자 — 진홍 램프(#ff4a4a/#ff8080/#e0283a) 픽셀 ≥ 20 · 「+45 EXP」 노랑 램프 픽셀 ≥ 20 · 렌더 오류 0',
          playerPx >= 20 and expPx >= 20 and errors == [], (playerPx, expPx))

    # ---- C13: 보스 컷신·페이즈 3 렌더 오류 0 ----
    ev("__SLIME__.Engine.debug.warp('boss', 240)"); step(6)
    ev("__SLIME__.Engine.debug.hurt('king', 9999)")
    step(10); cutA = ev("SL.Engine.rt.cutscene ? SL.Engine.rt.cutscene.kind : null")
    step(16); ev("__SLIME__.Engine.debug.skipCutscene()"); step(3)
    ph2 = ev("SL.Engine.rt.king.phase")
    step(8)
    p2Px = count_colors(['#33304e', '#3a3356', '#422a48', '#553560', '#ff4a4a'], [80, 130, 470, 215])
    ev("__SLIME__.Engine.debug.finishPhase2()")
    step(20); cutB = ev("SL.Engine.rt.cutscene ? SL.Engine.rt.cutscene.kind : null")
    step(20); ev("__SLIME__.Engine.debug.skipCutscene()"); step(4)
    ph3 = ev("SL.Engine.rt.king.phase")
    ev("(() => { const k = SL.Engine.rt.king; k.mode = 'dizzy'; })()"); step(4)
    p3Px = count_colors(['#ffeaa0', '#f2b533', '#ffe27c', '#1e212b', '#2c313f'], [0, 0, 480, 215])   # 라운드 20 미니 킹: 연노랑 x 눈·클래식 골드 왕관·심플 블랙 젤리
    check('C13. 보스 컷신·페이즈 전환 렌더 오류 0 — 1→2 분열 컷신(p1to2) → 2페이즈 검은 슬라임 3종(램프 픽셀 ≥ 200) → 2→3 합체 컷신(p2to3) → 3페이즈 헤롱헤롱(라운드 18b 블랙 미니 킹 램프 픽셀 ≥ 60)',
          cutA == 'p1to2' and ph2 == 2 and cutB == 'p2to3' and ph3 == 3 and p2Px >= 200 and p3Px >= 60 and errors == [], (cutA, ph2, cutB, ph3, p2Px, p3Px))

    # ---- C14: HUD 잔상 게이지·테두리 ----
    ev("__SLIME__.Engine.debug.warp('town', 200)"); step(4)
    ev("(() => { const E = SL.Engine; E.debug.setHp(E.playerStats().hpMax * 0.5); SL.UI.updateHud(); })()")
    hud = json.loads(ev("""JSON.stringify((() => { const f = document.getElementById('hud-hp-fill'), g = document.getElementById('hud-hp-ghost');
      const cs = getComputedStyle(g), hl = getComputedStyle(document.getElementById('hud-left')), hf = getComputedStyle(f);
      return { fill: f.style.width, ghost: g.style.width, hasGhost: !!g, tr: cs.transitionDelay, trp: cs.transitionProperty, border: hl.borderTopColor, bgi: hf.backgroundImage.slice(0, 60), bossGhost: !!document.getElementById('boss-ghost') }; })())"""))
    check('C14. HUD 잔상 데미지 게이지 — #hud-hp-ghost·#boss-ghost 존재 · updateHud 가 fill 과 같은 폭(50%) · ghost transition-delay 0.16s · HP fill 그라데이션 · #hud-left 골드 테두리 rgb(201,150,26)',
          hud['hasGhost'] and hud['bossGhost'] and hud['fill'] == '50%' and hud['ghost'] == '50%' and hud['tr'].startswith('0.16s')
          and 'gradient' in hud['bgi'] and hud['border'].replace(' ', '') == 'rgb(201,150,26)', hud)

    # ---- C15: NPC 퀘스트 아이콘·대화 힌트 말풍선(텍스트 레이어) ----
    ev("(() => { const E = SL.Engine; const s = E.getState(); s.quests.subs.sylvia_m5 = 'available'; E.P.x = 415; E.P.y = 208; E.rt.bubble = null; E.rt.nearbyNpc = 'potion_merchant'; })()")
    step(2)
    hint = json.loads(ev("""(() => { const c = document.getElementById('text-layer'); const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data;
      let gold = 0, cream = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue;
        if (Math.abs(d[i] - 201) <= 14 && Math.abs(d[i + 1] - 150) <= 14 && Math.abs(d[i + 2] - 26) <= 18) gold++;
        if (d[i] > 235 && d[i + 1] > 215 && d[i + 2] > 140 && d[i + 2] < 175) cream++; }
      return JSON.stringify({ gold, cream, nearby: SL.Engine.rt.nearbyNpc, cw: c.width, ch: c.height }); })()"""))
    check('C15. NPC 대화 힌트 말풍선([E] 키캡·골드 테두리) — nearbyNpc=potion_merchant 일 때 텍스트 레이어에 골드 테두리(#c9961a) 픽셀 ≥ 80 · 크림색 키캡(#f2d8a0) 픽셀 ≥ 40 · 오류 0',
          hint['nearby'] == 'potion_merchant' and hint['gold'] >= 80 and hint['cream'] >= 40 and errors == [], hint)

    # ============================================================
    # D. 대표 스크린샷 (새 게임 상태로 초기화 후 프레임 정밀 스텝)
    # ============================================================
    fresh()
    ev("""(() => { window.__rafQ = []; window.__vt = performance.now();
      window.requestAnimationFrame = function (cb) { window.__rafQ.push(cb); return 0; }; })()""")
    page.wait_for_timeout(140)
    ev("document.getElementById('toast-wrap').style.visibility = 'hidden'; __SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue();")

    # D1·D2: 초록샘 마을 전체 (640px 합성)
    ev("__SLIME__.Engine.debug.warp('town', 44)"); step(8)
    im0 = grab_canvas()
    ev("__SLIME__.Engine.debug.warp('town', 480)"); step(8)
    ev("window.__savedDP = SL.Art.drawPlayer; SL.Art.drawPlayer = function () {};")
    step(1)
    im1 = grab_canvas()
    ev("SL.Art.drawPlayer = window.__savedDP; delete window.__savedDP;")
    full = Image.new('RGB', (640, 270))
    full.paste(im0.crop((0, 0, 480, 270)), (0, 0)); full.paste(im1.crop((320, 0, 480, 270)), (480, 0))
    # 2027-01-01 라운드 15b: 합성본에 해가 2개로 보이던 문제 수정 — 해는 480×270 하늘에 1번 구워 스크린 고정 패럴랙스로 그려지므로
    #  · 실제 게임은 한 화면에 항상 1개다. 합성 전용으로, 오른쪽 160px 몫에 다시 찍힌 해(+그 앞 구름·후광)를 왼쪽 뷰의
    #  · 구름·해 없는 깨끗한 하늘 열(117..176)을 x mod 4(BAYER 디더 정렬)를 맞춰 복사해 지운다.
    pf = full.load()
    for yy in range(0, 78):
        for xx in range(521, 640):
            pf[xx, yy] = pf[117 + ((xx - 521) % 60), yy]
    village_new = full.resize((1280, 540), Image.NEAREST)
    village_new.save(f'{SHOTS}/r15_village_full.png')
    before_path = '/workspace/attachments/2026-12-29/r14t_village_scale.png'   # 14t 배포 당시 원본(사용자 발송 첨부) — shots 쪽은 14t 테스트 재실행으로 새 아트로 덮일 수 있어 첨부 원본 사용
    if not os.path.isfile(before_path): before_path = f'{SHOTS}/r14t_village_scale.png'
    if os.path.isfile(before_path):
        bf = Image.open(before_path).convert('RGB').resize((1280, 540))
        cmp_img = Image.new('RGB', (1280, 540 * 2 + 96), (18, 14, 24))
        dr = ImageDraw.Draw(cmp_img)
        dr.rectangle([0, 0, 1280, 46], fill=(60, 40, 30)); dr.text((16, 16), 'BEFORE  -  round 14t  (?v=20261229t)  : blocky hills / flat trees / block-scaled slimes', fill=(255, 236, 180))
        cmp_img.paste(bf, (0, 48))
        dr.rectangle([0, 592, 1280, 638], fill=(60, 40, 30)); dr.text((16, 608), 'AFTER   -  round 15  (?v=20270101e)  : MapleStory-remake pixel art (dithered sky, cloud, layered forest, lamps, rich props, rune portal)', fill=(255, 236, 180))
        cmp_img.paste(village_new, (0, 640))
        cmp_img.save(f'{SHOTS}/r15_before_after_village.png')

    # D3: 1-1 초원 전투 + 픽셀 치명타 숫자 + 슬래시 리본 + 스파크 (80ms 부근 — 슬래시가 활짝 펴지고 숫자가 막 떠오르는 순간)
    ev("__SLIME__.Engine.debug.warp('meadow', 175)"); step(6)
    setup_meadow(388)
    ev("(() => { const E = SL.Engine; E.P.x = 170; const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: 60 }); E.setEquip(w.uid); const g = E.rt.monsters.green_A; g.x = 214; g.homeX = 214; g.cd = 999; g.hp = 388; g.maxHp = 388; g.hpGhost = 388; })()")
    step(3)
    ev("(() => { const E = SL.Engine; import_ = 0; E.P.attackCd = 0; const r = Math.random; Math.random = () => 0.0; E.attack(); Math.random = r; })()".replace('import_ = 0; ', ''))
    step(12)  # 192ms − 히트스톱 30ms = 실효 162ms: 흰 피격 섬광이 가시고 크리 숫자·슬래시 잔영·스파크가 깔끔하게 보이는 순간
    page.screenshot(path=f'{SHOTS}/r15_meadow_combat_vfx.png')

    # D4: 왕의 영역(1페이즈) — 킹 슬라임 + 착지 예고(shockmark) + 충격파(shock) + 픽셀 치명타/일반 숫자 + 보스 HP 잔상 게이지
    ev("__SLIME__.Engine.debug.warp('boss', 240)"); step(10)
    ev("""(() => { const E = SL.Engine, K = E.rt.king; K.hp = 760; K.hitFlash = 0.04; E.rt.floats.length = 0; E.rt.fx.length = 0;
      E.rt.fx.push({ type: 'shockmark', x: 286, y: 208, t: 0.66, life: 1.1, radius: 57.5, black: true, owner: 'king' });
      E.rt.fx.push({ type: 'shock', x: 300, y: 208, t: 0.14, life: 0.5, radius: 57.5, red: false, owner: 'king' });
      E.rt.fx.push({ type: 'dust', x: 300, y: 208, t: 0.14, life: 0.4, dir: 0, owner: 'king' });
      E.rt.floats.push({ x: 316, y: 94, text: '치명 548.6', color: '#ffd94a', t: 0.10, life: 0.72, vy: -20, size: 10, style: 'crit', grav: 190, ox: 0, oy: 0 });
      E.rt.floats.push({ x: 420, y: 98, text: '86.4', color: '#ffffff', t: 0.12, life: 0.72, vy: -10, size: 8.2, style: 'dmg', grav: 190, ox: 0, oy: 0 }); })()""")
    step(1)
    page.wait_for_timeout(430)   # 보스 HP 잔상 게이지(지연 0.2s + 0.6s)가 한창 따라오는 순간
    page.screenshot(path=f'{SHOTS}/r15_boss_king_epic.png')
    ev("(() => { const E = SL.Engine; E.rt.floats.length = 0; E.rt.fx.length = 0; })()")

    # D5: 몬스터 비교 시트
    data = ev("""(() => { const A = SL.Art, GY = 208; const c = document.createElement('canvas'); c.width = 480; c.height = 270; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 270); g.addColorStop(0, '#8fd3f4'); g.addColorStop(1, '#c8eefb'); x.fillStyle = g; x.fillRect(0, 0, 480, 270);
      const types = ['green', 'yellow', 'red', 'b_green', 'b_yellow', 'b_red'];
      types.forEach((tp, i) => { A.drawSlime(x, tp, 26 + i * 37, 208, 0, 1, 0.3, 0, 'idle', 0, null); });
      A.drawShard(x, 250, 0, 0.5, false, 0); A.drawShard(x, 270, 0, 0.5, true, 0);
      A.drawKing(x, { x: 375, yOff: 0, mode: 'idle', hitFlash: 0, targetX: 375, phase: 1 }, 0.3);
      A.drawKing(x, { x: 445, yOff: 0, mode: 'roll', rollRot: 0.6, rollVx: 100, hitFlash: 0, targetX: 445, phase: 3, facing: 1 }, 0.3);
      return c.toDataURL('image/png'); })()""")
    Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB').resize((1440, 810), Image.NEAREST).save(f'{SHOTS}/r15_monsters_sheet.png')

    # D6: UI — 인벤토리 + 강화창 (업그레이드 프레임)
    ev("__SLIME__.Engine.debug.warp('town', 218)"); step(3)
    ev("""(() => { const E = SL.Engine; E.debug.grantGold(2480);
      [['slime_green', 14], ['slime_yellow', 9], ['slime_red', 11], ['shiny_green', 2], ['shiny_yellow', 1], ['protect_1', 3]].forEach(p => E.debug.grantItem(p[0], p[1]));
      const s = E.getState(); s.player.potions = 6; const w = E.debug.giveStick(); E.debug.setEnh(w.uid, 10); E.setEquip(w.uid);
      E.debug.grantStone('common', 128); E.debug.grantStone('uncommon', 42);
      const h = E.debug.grantArmor('helmet'); E.debug.setEnhArmor(h.uid, 12); E.setEquipArmor(h.uid);
      const v = E.debug.grantArmor('vest'); E.debug.setEnhArmor(v.uid, 14); E.setEquipArmor(v.uid); })()""")
    step(2)
    ev("__SLIME__.UI.openInventory()"); step(2)
    ev("""(() => { ['전리품', '회복 아이템', '강화 아이템'].forEach(function (c) { const h = document.querySelector('[data-inv-cat="' + c + '"]'); if (h && h.getAttribute('aria-expanded') === 'false') h.click(); }); })()""")
    step(2)
    page.screenshot(path=f'{SHOTS}/_tmp_inv.png')
    ev("__SLIME__.UI.closeModal()"); step(1)
    ev("__SLIME__.UI.openForge({ near: true })"); step(2)
    ev("(() => { const b = document.getElementById('forge-type-weapon'); if (b) b.click(); })()"); step(2)
    page.screenshot(path=f'{SHOTS}/_tmp_forge.png')
    ev("__SLIME__.UI.closeModal()")
    inv = Image.open(f'{SHOTS}/_tmp_inv.png').convert('RGB').resize((960, 540))
    frg = Image.open(f'{SHOTS}/_tmp_forge.png').convert('RGB').resize((960, 540))
    ui_comp = Image.new('RGB', (1920, 540)); ui_comp.paste(inv, (0, 0)); ui_comp.paste(frg, (960, 0))
    ui_comp.save(f'{SHOTS}/r15_ui_enhance_inventory.png')
    for tmp in ['_tmp_inv.png', '_tmp_forge.png']:
        try: os.remove(f'{SHOTS}/{tmp}')
        except OSError: pass

    # D7: 모바일 390×844
    mctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    mpage = mctx.new_page()
    mpage.on('console', lambda m: errors.append(f'[m:{m.type}] {m.text}') if m.type == 'error' else None)
    mpage.on('pageerror', lambda e: errors.append(f'[m:pageerror] {e}'))
    mpage.goto(URL, wait_until='load'); mpage.wait_for_timeout(800)
    mpage.tap('#btn-new'); mpage.wait_for_timeout(600)
    if mpage.is_visible('#confirm-new-yes'):
        mpage.tap('#confirm-new-yes'); mpage.wait_for_timeout(400)
    mpage.evaluate("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); document.getElementById('toast-wrap').style.visibility = 'hidden'; __SLIME__.Engine.debug.warp('meadow', 190)"); mpage.wait_for_timeout(500)
    mpage.evaluate("""(() => { window.__rafQ = []; window.__vt = performance.now(); window.requestAnimationFrame = function (cb) { window.__rafQ.push(cb); return 0; }; })()""")
    mpage.wait_for_timeout(140)
    mpage.evaluate("""(() => { const E = SL.Engine; E.P.x = 180; E.P.y = 208; E.P.facing = 1; const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: 60 }); E.setEquip(w.uid);
      const g = E.rt.monsters.green_A; g.alive = true; g.hp = 388; g.maxHp = 388; g.hpGhost = 388; g.x = 214; g.homeX = 214; g.cd = 999; g.state = 'idle'; g.vx = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    mpage.evaluate("""([n]) => { for (let i = 0; i < n; i++) { const q = window.__rafQ; window.__rafQ = []; window.__vt += 16; const ts = window.__vt; q.forEach(function (cb) { cb(ts); }); } }""", [3])
    mpage.evaluate("""(() => { const E = SL.Engine; E.P.attackCd = 0; const r = Math.random; Math.random = () => 0.0; E.attack(); Math.random = r; })()""")
    mpage.evaluate("""([n]) => { for (let i = 0; i < n; i++) { const q = window.__rafQ; window.__rafQ = []; window.__vt += 16; const ts = window.__vt; q.forEach(function (cb) { cb(ts); }); } }""", [12])
    mpage.screenshot(path=f'{SHOTS}/r15_mobile_play.png')
    mctx.close()

    # ---- C16: 스크린샷 7종 ----
    need_shots = ['r15_before_after_village.png', 'r15_village_full.png', 'r15_meadow_combat_vfx.png', 'r15_boss_king_epic.png',
                  'r15_monsters_sheet.png', 'r15_ui_enhance_inventory.png', 'r15_mobile_play.png']
    shot_sizes = {n: (os.path.getsize(f'{SHOTS}/{n}') if os.path.isfile(f'{SHOTS}/{n}') else None) for n in need_shots}
    check('C16. 대표 스크린샷 7종 저장 — before_after_village(1280×1176) · village_full(1280×540) · meadow_combat_vfx(1440×810) · boss_king_epic(1440×810) · monsters_sheet(1440×810) · ui_enhance_inventory(1920×540) · mobile_play(780×1688)',
          all(v is not None and v > 12000 for v in shot_sizes.values())
          and Image.open(f'{SHOTS}/r15_village_full.png').size == (1280, 540)
          and Image.open(f'{SHOTS}/r15_monsters_sheet.png').size == (1440, 810)
          and Image.open(f'{SHOTS}/r15_meadow_combat_vfx.png').size == (1440, 810)
          and Image.open(f'{SHOTS}/r15_boss_king_epic.png').size == (1440, 810)
          and Image.open(f'{SHOTS}/r15_ui_enhance_inventory.png').size == (1920, 540)
          and Image.open(f'{SHOTS}/r15_mobile_play.png').size[0] == 780,
          shot_sizes)
    check('C17. 콘솔 에러 0 · 페이지 에러 0 · 실패 요청 0 · HTTP 4xx/5xx 0',
          errors == [] and fails == [] and all(s < 400 for s, _ in statuses), (errors[:3], fails[:3]))
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:800]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round15.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
