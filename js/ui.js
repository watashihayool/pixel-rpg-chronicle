/* ============================================================
 * js/ui.js : 타이틀 · HUD · 상점/강화/인벤/퀘스트 · NPC 대화 · 터치
 * ============================================================ */
(function (global) {
  'use strict';
  const CFG = global.SL.CFG;
  const W = global.SL.World;
  const Engine = global.SL.Engine;
  const Render = global.SL.Render;
  const Audio = global.SL.Audio;

  let el = {};
  let screen = 'title';
  let modalOpen = false;
  let enhTab = 'enhance';
  let enhSelUid = null;
  let enhLog = { text: '강화 결과가 여기에 표시됩니다.', cls: '' };
  let resetArmed = false, resetTimer = null;
  let mapFrame = 0;
  const portraitCache = {};

  function $(id) { return document.getElementById(id); }
  function f2(v) { return String(CFG.Enhance.fixed2(v)); }
  function ico(key) { return '<img class="ico" src="' + Render.iconURL(key) + '" alt="">'; }

  /* ---------- 초기화 ---------- */
  function init() {
    el.title = $('title-screen'); el.hud = $('hud'); el.modal = $('modal');
    el.modalTitle = $('modal-title'); el.modalBody = $('modal-body');
    el.toastWrap = $('toast-wrap'); el.stage = $('stage');
    el.minimap = $('minimap'); el.btnTalk = $('btn-talk');

    $('btn-new').onclick = function () { Audio.unlock(); startNewGame(); };
    $('btn-continue').onclick = function () { Audio.unlock(); continueGame(); };
    $('btn-mute-title').onclick = toggleMute;
    $('btn-reset').onclick = onResetClick;
    $('btn-mute').onclick = toggleMute;
    $('modal-close').onclick = closeModal;
    el.modal.addEventListener('pointerdown', function (e) { if (e.target === el.modal) closeModal(); });
    el.btnTalk.onclick = function () {
      const id = Engine.rt.nearbyNpc;
      if (id) openNpc(id);
    };
    document.querySelectorAll('#bottom-dock .dock-btn').forEach(function (b) {
      b.onclick = function () {
        if (screen !== 'game') return;
        const which = b.dataset.open;
        if (which === 'weapon') openWeapon();
        else if (which === 'potion') Engine.usePotion();
        else if (which === 'inventory') openInventory();
        else if (which === 'enhance') openEnhance(enhTab);
        else if (which === 'quests') openQuests();
      };
    });

    // 터치 버튼
    bindHold($('t-left'), function () { Engine.rt.input.left = true; }, function () { Engine.rt.input.left = false; });
    bindHold($('t-right'), function () { Engine.rt.input.right = true; }, function () { Engine.rt.input.right = false; });
    bindTap($('t-jump'), function () { Engine.rt.jumpReq = true; });
    bindHold($('t-attack'), function () { attackHeld = true; Engine.attack(); }, function () { attackHeld = false; });
    bindTap($('t-skill'), function () { Engine.skill(); });
    bindTap($('t-potion'), function () { Engine.usePotion(); });

    // 캔버스 마우스/터치
    const gv = $('game');
    gv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    gv.addEventListener('pointerdown', onCanvasDown);
    window.addEventListener('pointerup', function () { attackHeld = false; });
    window.addEventListener('pointercancel', function () { attackHeld = false; });

    // 키보드
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
    resize();
    showTitle();
  }

  let attackHeld = false;
  function bindHold(btn, down, up) {
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); down(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { btn.addEventListener(ev, function (e) { e.preventDefault(); up(); }); });
  }
  function bindTap(btn, fn) {
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); fn(); });
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') { if (modalOpen) closeModal(); return; }
    if (screen !== 'game') return;
    const k = e.key;
    if (k === 'a' || k === 'A' || k === 'ArrowLeft') { Engine.rt.input.left = true; e.preventDefault(); }
    else if (k === 'd' || k === 'D' || k === 'ArrowRight') { Engine.rt.input.right = true; e.preventDefault(); }
    else if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp') { if (!modalOpen) Engine.rt.jumpReq = true; e.preventDefault(); }
    else if (k === '1') { if (!modalOpen) Engine.usePotion(); }
  }
  function onKeyUp(e) {
    const k = e.key;
    if (k === 'a' || k === 'A' || k === 'ArrowLeft') Engine.rt.input.left = false;
    else if (k === 'd' || k === 'D' || k === 'ArrowRight') Engine.rt.input.right = false;
  }

  function canvasWorldXY(e) {
    const gv = $('game');
    const r = gv.getBoundingClientRect();
    const vx = (e.clientX - r.left) / r.width * CFG.VIEW.W;
    const vy = (e.clientY - r.top) / r.height * CFG.VIEW.H;
    return { x: vx + Engine.rt.cam.x, y: vy, vx: vx, vy: vy };
  }
  function onCanvasDown(e) {
    if (screen !== 'game' || modalOpen) return;
    const st = Engine.getState();
    if (!st) return;
    if (e.button === 2) { e.preventDefault(); Engine.skill(); return; }
    if (e.button !== 0) return;
    const w = canvasWorldXY(e);
    if (st.player.map === 'town') {
      let id = Engine.npcAtWorld(w.x, w.y);
      if (!id) id = Engine.rt.nearbyNpc;
      if (id) openNpc(id);
      return;
    }
    attackHeld = true;
    Engine.attack();
  }

  /* ---------- 화면 크기 ---------- */
  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const mobile = vw <= 760;
    let fit;
    if (mobile) {
      fit = vw / CFG.VIEW.W;
      el.stage.style.width = vw + 'px';
      el.stage.style.height = Math.round(CFG.VIEW.H * fit) + 'px';
    } else {
      fit = Math.min(vw / CFG.VIEW.W, vh / CFG.VIEW.H);
      el.stage.style.width = Math.round(CFG.VIEW.W * fit) + 'px';
      el.stage.style.height = Math.round(CFG.VIEW.H * fit) + 'px';
    }
    el.stage.style.setProperty('--k', String(fit));
    Render.resizeText();
  }

  /* ---------- 타이틀 ---------- */
  function showTitle() {
    screen = 'title';
    el.title.classList.remove('hidden');
    el.hud.classList.add('hidden');
    closeModal();
    Render.setTitle(true);
    $('btn-continue').disabled = !Engine.hasSave();
    updateMuteLabels();
  }
  function startNewGame() {
    // ② 세이브 데이터 보호: 기존 세이브가 있으면 확인창을 띄우고, 확인을 눌렀을 때만 덮어쓴다
    if (Engine.hasSave()) { confirmNewGame(); return; }
    doNewGame();
  }
  function confirmNewGame() {
    openModal('새 모험 시작');
    el.modalBody.innerHTML =
      '<div class="dlg"><div class="dlg-main">' +
      '<div class="dlg-text">이미 저장된 모험이 있어요.<br><b>새 모험을 시작하면 기존 세이브가 덮어써져요.</b><br>정말 새로 시작할까요?</div>' +
      '<div class="m-note">취소를 누르면 기존 세이브를 그대로 유지하고, 타이틀에서 「이어하기」로 계속할 수 있어요.</div>' +
      '<div class="dlg-btns"><button class="pix-btn" data-act="new-cancel" id="confirm-new-cancel">취소 (기존 세이브 유지)</button>' +
      '<button class="pix-btn primary" data-act="new-yes" id="confirm-new-yes">새로 시작</button></div></div></div>';
    const cancel = $('confirm-new-cancel'), yes = $('confirm-new-yes');
    if (cancel) cancel.onclick = function () { closeModal(); toast('기존 세이브를 그대로 두었어요.'); };
    if (yes) yes.onclick = function () { doNewGame(); };
  }
  function doNewGame() {
    closeModal();
    Engine.newGame();
    enterGameScreen('초록샘 마을에서 모험이 시작된다! 막대기가 기본 장착되어 있어. (NPC 클릭/탭)');
  }
  function continueGame() {
    if (!Engine.loadGame()) { toast('저장된 모험이 없어요.'); return; }
    enterGameScreen('저장된 모험을 이어서 시작합니다.');
  }
  function enterGameScreen(msg) {
    screen = 'game';
    el.title.classList.add('hidden');
    el.hud.classList.remove('hidden');
    Render.setTitle(false);
    Render.resizeText();
    if (msg) toast(msg);
    updateHud();
  }

  /* ---------- 토스트 ---------- */
  function toast(msg) {
    if (!el.toastWrap) return;
    const d = document.createElement('div');
    d.className = 'toast'; d.textContent = msg;
    el.toastWrap.appendChild(d);
    while (el.toastWrap.children.length > 4) el.toastWrap.removeChild(el.toastWrap.firstChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3200);
  }

  /* ---------- 모달 ---------- */
  function openModal(title) {
    modalOpen = true;
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = '';
    el.modal.classList.remove('hidden');
  }
  function closeModal() {
    modalOpen = false;
    el.modal.classList.add('hidden');
    el.modalBody.innerHTML = '';
  }

  function toggleMute() {
    const m = !Audio.isMuted();
    Audio.setMuted(m);
    const st = Engine.getState();
    if (st) { st.settings.mute = m; Engine.save(); }
    updateMuteLabels();
  }
  function updateMuteLabels() {
    const on = !Audio.isMuted();
    const bt = $('btn-mute-title'), bm = $('btn-mute');
    if (bt) bt.textContent = on ? '사운드 ON' : '사운드 OFF';
    if (bm) bm.textContent = on ? '🔊' : '🔇';
  }
  function onResetClick() {
    const b = $('btn-reset');
    if (!resetArmed) {
      resetArmed = true;
      b.textContent = '한 번 더 누르면 초기화';
      clearTimeout(resetTimer);
      resetTimer = setTimeout(function () { resetArmed = false; b.textContent = '세이브 초기화'; }, 3000);
      return;
    }
    clearTimeout(resetTimer); resetArmed = false; b.textContent = '세이브 초기화';
    Engine.resetSave();
    $('btn-continue').disabled = true;
    toast('세이브를 초기화했어요.');
  }

  /* ---------- 패널: 무기 ---------- */
  function openWeapon() {
    openModal('무기');
    buildWeapon();
  }
  function buildWeapon() {
    const st = Engine.getState();
    const s = Engine.playerStats();
    const eq = Engine.equippedWeapon();
    const sk = CFG.SKILLS.STICK_SKILL;
    let rows = '';
    if (!st.weapons.length) {
      rows = '<div class="m-note">보유한 무기가 없어요. 마을의 무기 상인에게서 <b>막대기</b>(기본 공격력 +5)를 구매하세요.</div>';
    } else {
      st.weapons.forEach(function (w) {
        const def = CFG.WEAPONS[w.defId];
        const ws = Object.assign({}, def.stats, w.stats || {});
        const on = st.player.equippedUid === w.uid;
        rows += '<div class="m-row">' + ico('stick') +
          '<div class="m-main"><div class="m-name">' + def.name + (w.enh > 0 ? ' +' + w.enh : '') + (on ? '<span class="m-tag on">장착 중</span>' : '') + '</div>' +
          '<div class="m-sub">공격력 +' + Engine.weaponAtkDisplay(w) + ' · 등급 ' + def.grade + (def.stars ? ' ' + '★'.repeat(def.stars) : ' (별 없음)') + ' · 추가 능력: 공속 +' + f2(CFG.Enhance.bonusStat(ws.attackSpeed, w.enh)) + ' / 치명 ' + f2(CFG.Enhance.bonusStat(ws.critRate, w.enh, true)) + '% / 화상 ' + f2(CFG.Enhance.bonusStat(ws.burnRate, w.enh, true)) + '% / 관통 ' + f2(CFG.Enhance.bonusStat(ws.armorPen, w.enh)) + '% (기본 수치 미정=0)</div></div>' +
          '<div class="m-act">' + (on ? '<button class="pix-btn" data-act="unequip">해제</button>' : '<button class="pix-btn" data-uid="' + w.uid + '" data-act="equip">장착</button>') + '</div></div>';
      });
    }
    const eqInfo = eq
      ? '<div class="m-enhbox"><div class="m-statline"><span>장착: <b>' + Engine.weaponDisplay(eq) + '</b></span><span>무기 공격력 <b>+' + Engine.weaponAtkDisplay(eq) + '</b></span><span>최종 공격력 <b>' + f2(s.finalAtk) + '</b></span></div>' +
        '<div class="m-note">우클릭 고유 스킬 — <b>' + sk.name + '</b> (임시 설정 · 기획서 12절 미정): ' + sk.desc + ' · 쿨다운 ' + sk.cooldown + '초</div></div>'
      : '<div class="m-enhbox"><div class="m-note">맨손 상태입니다. 기본 공격력 ' + s.atkBase + '로 공격합니다.</div></div>';
    el.modalBody.innerHTML =
      '<div class="m-statline"><span>Lv.<b>' + s.lv + '</b></span><span>기본 ATK <b>' + s.atkBase + '</b></span><span>무기 ATK <b>+' + f2(s.weaponAtk) + '</b></span><span>최종 ATK <b>' + f2(s.finalAtk) + '</b></span><span>DEF <b>' + s.def + '</b></span><span>공속 <b>' + f2(s.atkSpeed) + '/초</b></span><span>치명 <b>' + f2(s.critRate) + '%</b></span><span>화상 <b>' + f2(s.burnRate) + '%</b></span><span>관통 <b>' + f2(s.armorPen) + '%</b></span></div>' +
      eqInfo + '<div class="m-sec"><div class="m-h">보유 무기</div>' + rows + '</div>' +
      '<div class="m-note" style="margin-top:.5em">등급: BASIC(별 없음·상점 구매) / COMMON ★ / UNCOMMON ★★ / RARE ★★★ / EPIC ★★★★ / LEGEND ★★★★★ — 상위 등급 획득 시스템은 추후 설계(미구현)입니다.</div>';
    el.modalBody.querySelectorAll('[data-act="equip"]').forEach(function (b) { b.onclick = function () { Engine.setEquip(+b.dataset.uid); buildWeapon(); }; });
    el.modalBody.querySelectorAll('[data-act="unequip"]').forEach(function (b) { b.onclick = function () { Engine.setEquip(null); buildWeapon(); }; });
  }

  /* ---------- 패널: 인벤토리 ---------- */
  function openInventory() {
    openModal('인벤토리');
    const st = Engine.getState();
    const order = ['slime_green', 'slime_yellow', 'slime_red', 'slime_black', 'shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'];
    let rows = '';
    order.forEach(function (k) {
      const it = CFG.ITEMS[k], n = st.items[k] || 0;
      let sub = '판매가 ' + it.price + ' G';
      if (it.protectedMin != null) sub += ' · 보호 ' + it.protectedMin + '개(판매 불가)';
      if (it.stone) sub += ' · 대장장이 교환: 빛나는 전리품 1개 → ' + CFG.STONES[it.stone].name + ' 10개';
      rows += '<div class="m-row">' + ico(k) + '<div class="m-main"><div class="m-name">' + it.name + '<span class="m-tag ' + (n > 0 ? 'on' : 'off') + '">×' + n + '</span></div><div class="m-sub">' + sub + '</div></div></div>';
    });
    let srows = '';
    Object.keys(CFG.STONES).forEach(function (k) {
      const n = st.stones[k] || 0;
      srows += '<div class="m-row">' + ico(k) + '<div class="m-main"><div class="m-name">' + CFG.STONES[k].name + '<span class="m-tag ' + (n > 0 ? 'on' : 'off') + '">×' + n + '</span></div></div></div>';
    });
    el.modalBody.innerHTML =
      '<div class="m-gold">골드 <b>' + st.player.gold + ' G</b> · 물약 <b>' + st.player.potions + ' / ' + CFG.PLAYER.potionMax + '</b></div>' +
      '<div class="m-h">전리품</div>' + rows +
      '<div class="m-sec"><div class="m-h">강화석</div>' + srows + '</div>' +
      '<div class="m-note" style="margin-top:.5em">빛나는 전리품은 몬스터 처치마다 5% 확률로 추가 획득됩니다(분열체 제외, 보스는 2페이즈 완전 처치 시 1회 판정).</div>';
  }

  /* ---------- 패널: 퀘스트 ---------- */
  function mainProgressText(i, st) {
    if (i === 1) {
      const fields = [['meadow', '1-1 초원'], ['swamp', '1-2 습지'], ['nest', '1-3 붉은 둥지']];
      const vis = st.flags.visited || {};
      const done = fields.filter(function (f) { return !!vis[f[0]]; }).length;
      return '초원 지대 탐사 ' + done + ' / 3 — ' + fields.map(function (f) { return f[1] + (vis[f[0]] ? ' ✓' : ' ✗'); }).join(' · ');
    }
    if (i === 2) {
      const slain = !!(st.flags.kingSlain || (st.stats.killed && st.stats.killed.king > 0));
      return slain ? '킹 슬라임 처치 기록 있음 — 이전 퀘스트를 완료하면 자동 진행' : '킹 슬라임 처치 · 칠흑빛 점액 ' + (st.items.slime_black || 0) + '개 보유';
    }
    if (i === 3) {
      return st.flags.pathOpen ? '봉인된 길 개방 기록 있음 — 이전 퀘스트를 완료하면 자동 진행' : '봉인된 길 열기 · 칠흑빛 점액 ' + (st.items.slime_black || 0) + '개';
    }
    return '';
  }
  function subProgressText(q, st) {
    const status = st.quests.subs[q.id];
    if (status === 'ready') return '목표 달성! NPC에게 보고하세요.';
    if (status === 'done') return '완료 · 보상 ' + q.reward + 'G 수령';
    if (status === 'available') return '수령 대기 — ' + W.NPCS[q.npc].name + '에게 말을 거세요';
    if (q.type === 'kill') return '진행 ' + Math.min(q.count, st.quests.subProg[q.id] || 0) + ' / ' + q.count + ' 처치';
    if (q.type === 'collect') return '보유 ' + (st.items[q.item] || 0) + ' / ' + q.count + ' (' + CFG.ITEMS[q.item].name + ')';
    if (q.type === 'visit') return '1-2 습지 방문 대기';
    return '';
  }
  function openQuests() {
    openModal('퀘스트');
    const st = Engine.getState();
    let html = '<div class="m-h">메인 퀘스트 <span class="m-tag warn">자동 진행</span></div>';
    CFG.MAIN_QUESTS.forEach(function (q, i) {
      const done = st.quests.mainDone[i], cur = st.quests.main === i;
      const cls = done ? 'done' : cur ? 'cur' : '';
      html += '<div class="m-quest-item ' + cls + '"><b>' + (i + 1) + '. ' + q.title + '</b>' + (done ? ' <span class="m-tag on">완료</span>' : cur ? ' <span class="m-tag warn">진행 중</span>' : ' <span class="m-tag off">잠금</span>') +
        '<div class="q-desc">' + q.desc + '</div>' + (cur ? '<div class="q-prog">▶ ' + mainProgressText(i, st) + '</div>' : '') + '</div>';
    });
    if (st.quests.main >= CFG.MAIN_QUESTS.length) html += '<div class="m-note">지역 1 메인 퀘스트를 모두 완료했습니다! 지역 2는 아직 준비 중이에요.</div>';
    html += '<div class="m-sec"><div class="m-h">서브 퀘스트 <span class="m-tag">NPC 수령·보고</span></div>';
    CFG.SUB_QUESTS.forEach(function (q) {
      const status = st.quests.subs[q.id];
      const cls = status === 'done' ? 'done' : status === 'ready' ? 'cur' : '';
      const tag = status === 'done' ? '<span class="m-tag on">완료</span>' : status === 'ready' ? '<span class="m-tag warn">보고 가능</span>' : status === 'active' ? '<span class="m-tag warn">진행 중</span>' : status === 'available' ? '<span class="m-tag">수령 가능</span>' : '<span class="m-tag off">잠금</span>';
      html += '<div class="m-quest-item ' + cls + '"><b>' + q.title + '</b> ' + tag + ' <span class="m-note">(' + W.NPCS[q.npc].name + ' · 보상 ' + q.reward + 'G)</span><div class="q-desc">' + q.desc + '</div><div class="q-prog">' + subProgressText(q, st) + '</div></div>';
    });
    html += '</div>';
    el.modalBody.innerHTML = html;
  }

  /* ---------- 패널: 대장장이 (강화 + 교환) ---------- */
  function nearBlacksmith() {
    const st = Engine.getState();
    if (!st || st.player.map !== 'town') return false;
    return Math.abs(Engine.P.x - W.NPCS.blacksmith.x) < 52;
  }
  function openEnhance(tab) {
    enhTab = tab || 'enhance';
    if (enhSelUid == null || !Engine.getState().weapons.some(function (w) { return w.uid === enhSelUid; })) {
      const eq = Engine.equippedWeapon();
      enhSelUid = eq ? eq.uid : (Engine.getState().weapons[0] ? Engine.getState().weapons[0].uid : null);
    }
    openModal('대장장이 — 무기 강화');
    buildEnhance();
  }
  function buildEnhance() {
    const st = Engine.getState();
    let html = '<div class="m-tabs"><button class="m-tab ' + (enhTab === 'enhance' ? 'on' : '') + '" data-tab="enhance">무기 강화</button><button class="m-tab ' + (enhTab === 'exchange' ? 'on' : '') + '" data-tab="exchange">빛나는 전리품 교환</button></div>';
    if (enhTab === 'enhance') {
      const near = nearBlacksmith();
      if (!near) html += '<div class="m-log bad" style="margin-bottom:.45em">대장장이에게 가까이 가야 강화할 수 있어요. (초록샘 마을 · 대장장이 NPC 곁)</div>';
      if (!st.weapons.length) {
        html += '<div class="m-note">강화할 무기가 없어요. 무기 상인에게서 막대기를 먼저 구매하세요.</div>';
      } else {
        // 무기 선택
        html += '<div class="m-h">강화할 무기</div><div class="d-lg-btns" style="display:flex;flex-wrap:wrap;gap:.3em;margin-bottom:.5em">';
        st.weapons.forEach(function (w) {
          html += '<button class="pix-btn small ' + (w.uid === enhSelUid ? 'primary' : '') + '" data-sel="' + w.uid + '">' + Engine.weaponDisplay(w) + (st.player.equippedUid === w.uid ? ' (장착)' : '') + '</button>';
        });
        html += '</div>';
        const w = st.weapons.find(function (x) { return x.uid === enhSelUid; });
        if (w) {
          const def = CFG.WEAPONS[w.defId];
          const n = w.enh + 1;
          const stoneType = def.grade === 'BASIC' ? CFG.PROVISIONAL.BASIC_ENHANCE_STONE : def.stone;
          const coeff = def.grade === 'BASIC' ? CFG.PROVISIONAL.BASIC_ENHANCE_COEFF : def.coeff;
          const cost = CFG.Enhance.stoneCost(n, coeff);
          const owned = st.stones[stoneType] || 0;
          const ps = CFG.Enhance.successRate(n), pf = CFG.Enhance.failRate(n), pd = CFG.Enhance.destroyRate(n);
          const atkNow = CFG.Enhance.weaponAtk(def.atk, w.enh), atkNext = CFG.Enhance.weaponAtk(def.atk, n);
          const canDo = near && owned >= cost;
          html += '<div class="m-enhbox"><div class="m-statline"><span>대상: <b>' + Engine.weaponDisplay(w) + '</b> → <b>+' + n + '</b></span><span>등급 ' + def.grade + '</span></div>' +
            '<div class="m-enhgrid">' +
            '<div class="m-enhcell ok"><small>성공</small><b>' + f2(ps) + '%</b></div>' +
            '<div class="m-enhcell fail"><small>실패(유지)</small><b>' + f2(pf) + '%</b></div>' +
            '<div class="m-enhcell dest"><small>파괴</small><b>' + f2(pd) + '%</b></div></div>' +
            '<div class="m-statline"><span>무기 공격력: <b>+' + f2(atkNow) + '</b> → <b>+' + f2(atkNext) + '</b></span><span>공격력 누적 증가율: <b>+' + (5 * n * (n + 1)) + '%</b></span><span>추가 능력 누적 증가율: <b>+' + f2(0.5 * n * (n + 1)) + '%</b></span></div>' +
            '<div class="m-statline"><span>필요 강화석: <b>' + CFG.STONES[stoneType].name + ' ' + cost + '개</b></span><span>보유: <b>' + owned + '개</b></span>' + (def.grade === 'BASIC' ? '<span class="m-note">BASIC 강화석 규칙은 임시 설정(기획서 12절)</span>' : '') + '</div>' +
            '<button class="pix-btn primary" id="btn-do-enhance" ' + (canDo ? '' : 'disabled') + '>+ ' + n + ' 강화하기 (강화석 ' + cost + '개)</button>' +
            '<div class="m-note" style="margin-top:.35em">성공 시 +1 · 실패 시 단계 유지 · 파괴 시 무기 소멸(장착 해제) · 강화석은 세 결과 모두 소모</div></div>';
        }
        html += '<div class="m-log ' + enhLog.cls + '">' + enhLog.text + '</div>';
      }
      html += '<div class="m-note" style="margin-top:.5em">• 최대 강화 단계 없음 (+10 · +20 · +50 · +100 …)<br>' +
        '• 성공 확률 = 100 / (1 + 0.0075 × n(n−1)) %, 파괴 확률 = n≤5: 0 / n&gt;5: 20(1 − e^(−0.08(n−5))) %<br>' +
        '• 강화석 소모량 = ⌈C × (1 + 0.1(n−1) + 0.02(n−1)²)⌉ · 표시는 소수점 둘째 자리까지 버림, 내부 계산은 정밀값<br>' +
        '• 추가 능력(공속·치명·화상·관통)은 각 단계 1%, 2%, 3%… 누적 (확률형 최대 100%) — 막대기 기본 수치는 미정(0)</div>';
    } else {
      html += '<div class="m-h">빛나는 전리품 1개 → 해당 계열 강화석 10개</div>';
      ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'].forEach(function (k) {
        const it = CFG.ITEMS[k];
        const have = st.items[k] || 0;
        const need = CFG.PROVISIONAL.SHINY_EXCHANGE_INPUT;
        const gain = CFG.PROVISIONAL.SHINY_EXCHANGE_STONES;
        html += '<div class="m-row">' + ico(k) + '<div class="m-main"><div class="m-name">' + it.name + '<span class="m-tag ' + (have >= need ? 'on' : 'off') + '">×' + have + ' / ' + need + '</span></div><div class="m-sub">→ ' + CFG.STONES[it.stone].name + ' ' + gain + '개 (빛나는 전리품 ' + need + '개 소모)</div></div><div class="m-act"><button class="pix-btn" data-exch="' + k + '" ' + (have >= need ? '' : 'disabled') + '>교환</button></div></div>';
      });
      html += '<div class="m-note" style="margin-top:.5em">빛나는 전리품 1개를 대장장이에게 전달하면 해당 계열 강화석 10개를 받아요. 또는 전리품 상인에게 팔면 일반 판매가의 10배를 받아요 — 둘 중 하나만 고를 수 있어요.<br>빛나는 전리품은 몬스터 처치마다 5% 확률로 추가 획득합니다. (분열체 제외 · 킹 슬라임은 2페이즈 완전 처치 시 1회 판정)<br>계열 매핑(녹색→일반 / 황색→정제 / 적색→희귀 / 칠흑→영웅)은 임시 설정(기획서 12절)입니다.</div>';
    }
    el.modalBody.innerHTML = html;
    el.modalBody.querySelectorAll('.m-tab').forEach(function (b) { b.onclick = function () { enhTab = b.dataset.tab; buildEnhance(); }; });
    el.modalBody.querySelectorAll('[data-sel]').forEach(function (b) { b.onclick = function () { enhSelUid = +b.dataset.sel; buildEnhance(); }; });
    const btn = $('btn-do-enhance');
    if (btn) btn.onclick = function () {
      if (!nearBlacksmith()) { enhLog = { text: '대장장이 곁에서만 강화할 수 있어요.', cls: 'bad' }; buildEnhance(); return; }
      const res = Engine.enhanceWeapon(enhSelUid);
      if (!res.ok) {
        enhLog = { text: res.reason === 'stones' ? '강화석이 부족해요. (' + CFG.STONES[res.stone].name + ' ' + res.need + '개 필요)' : '강화할 수 없어요.', cls: 'bad' };
      } else if (res.result === 'success') {
        enhLog = { text: '★ +' + res.n + ' 강화 성공! (성공 확률 ' + f2(res.ps) + '% · 추첨 ' + f2(res.roll) + ') — 강화석 ' + res.cost + '개 소모', cls: 'ok' };
        toast('+' + res.n + ' 강화 성공!');
        if (res.n === 1) { /* keep */ }
      } else if (res.result === 'destroy') {
        enhLog = { text: '💥 +' + res.n + ' 강화 파괴! 무기가 사라졌습니다. (파괴 확률 ' + f2(res.pd) + '% · 추첨 ' + f2(res.roll) + ') — 강화석 ' + res.cost + '개 소모', cls: 'bad' };
        toast('무기가 파괴되었습니다…');
        enhSelUid = null;
      } else {
        enhLog = { text: '+ ' + res.n + ' 강화 실패 — 단계 유지 (실패 확률 ' + f2(res.pf) + '% · 추첨 ' + f2(res.roll) + ') — 강화석 ' + res.cost + '개 소모', cls: '' };
        toast('강화 실패… 단계는 유지됩니다.');
      }
      buildEnhance();
    };
    el.modalBody.querySelectorAll('[data-exch]').forEach(function (b) {
      b.onclick = function () {
        const key = b.dataset.exch;
        const r = Engine.exchangeShiny(key);
        if (r.ok) toast(CFG.STONES[r.stone].name + ' ' + r.qty + '개로 교환!');
        buildEnhance();
      };
    });
  }

  /* ---------- NPC 대화 / 상점 ---------- */
  function portraitURL(look) {
    if (portraitCache[look]) return portraitCache[look];
    const c = document.createElement('canvas'); c.width = 28; c.height = 40;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    global.SL.Art.drawNpc(x, look, 14, 36, 0);
    portraitCache[look] = c.toDataURL();
    return portraitCache[look];
  }

  function openNpc(npcId) {
    const npc = W.NPCS[npcId];
    if (!npc) return;
    openModal(npc.name);
    buildNpcDialog(npcId);
  }
  function buildNpcDialog(npcId) {
    const npc = W.NPCS[npcId];
    const st = Engine.getState();
    let line = npc.lines[0];
    let body = '';
    if (npc.role === 'quest') {
      const q = Engine.npcSubQuest(npcId);
      if (!q) {
        body = '<div class="dlg-text">' + npc.lines[0] + '<br>지금은 부탁할 일이 없어요. 도와줘서 고마워요!</div><div class="dlg-btns"><button class="pix-btn" data-act="close">닫기</button></div>';
      } else {
        const status = st.quests.subs[q.id];
        if (status === 'available') {
          body = '<div class="dlg-text">' + npc.lines[0] + '<br><br>“' + q.desc + '”<br>보상: <b>' + q.reward + ' G</b></div>' +
            '<div class="dlg-btns"><button class="pix-btn primary" data-act="accept" data-q="' + q.id + '">퀘스트 수령</button><button class="pix-btn" data-act="close">닫기</button></div>';
        } else if (status === 'active') {
          body = '<div class="dlg-text">진행 중인 부탁이 있어요.<br><b>' + q.title + '</b> — ' + q.desc + '<br>▶ ' + subProgressText(q, st) + '</div><div class="dlg-btns"><button class="pix-btn" data-act="close">닫기</button></div>';
        } else if (status === 'ready') {
          body = '<div class="dlg-text">' + npc.lines[0] + '<br><br><b>' + q.title + '</b> — 목표를 달성했네요! 보고해 주세요.<br>보상: <b>' + q.reward + ' G</b></div>' +
            '<div class="dlg-btns"><button class="pix-btn primary" data-act="report" data-q="' + q.id + '">보고하기 (+' + q.reward + 'G)</button><button class="pix-btn" data-act="close">닫기</button></div>';
        } else {
          body = '<div class="dlg-text">' + npc.lines[0] + '</div><div class="dlg-btns"><button class="pix-btn" data-act="close">닫기</button></div>';
        }
      }
    } else {
      const btns = [];
      if (npc.role === 'shop') btns.push('<button class="pix-btn primary" data-act="shop">무기 상점 열기</button>');
      if (npc.role === 'loot') btns.push('<button class="pix-btn primary" data-act="shop">전리품 판매</button>');
      if (npc.role === 'potion') btns.push('<button class="pix-btn primary" data-act="shop">물약 상점 열기</button>');
      if (npc.role === 'smith') btns.push('<button class="pix-btn primary" data-act="shop">무기 강화 · 교환</button>');
      btns.push('<button class="pix-btn" data-act="close">닫기</button>');
      body = '<div class="dlg-text">' + npc.lines.join('<br>') + '</div><div class="dlg-btns">' + btns.join('') + '</div>';
    }
    el.modalBody.innerHTML = '<div class="dlg"><img class="dlg-portrait" src="' + portraitURL(npc.look) + '" alt=""><div class="dlg-main"><div class="dlg-name">' + npc.name + '</div>' + body + '</div></div>';
    el.modalBody.querySelectorAll('[data-act="close"]').forEach(function (b) { b.onclick = closeModal; });
    const shop = el.modalBody.querySelector('[data-act="shop"]');
    if (shop) shop.onclick = function () { if (npc.role === 'smith') openEnhance('enhance'); else openShop(npcId); };
    const acc = el.modalBody.querySelector('[data-act="accept"]');
    if (acc) acc.onclick = function () { Engine.acceptSub(acc.dataset.q); buildNpcDialog(npcId); };
    const rep = el.modalBody.querySelector('[data-act="report"]');
    if (rep) rep.onclick = function () { Engine.reportSub(rep.dataset.q); buildNpcDialog(npcId); };
  }

  function openShop(npcId) {
    const npc = W.NPCS[npcId];
    openModal(npc.name);
    buildShop(npcId);
  }
  function buildShop(npcId) {
    const st = Engine.getState();
    let html = '<div class="m-gold">골드 <b>' + st.player.gold + ' G</b></div>';
    if (npcId === 'weapon_merchant') {
      const price = CFG.PROVISIONAL.STICK_PRICE;
      html += '<div class="m-row">' + ico('stick') + '<div class="m-main"><div class="m-name">막대기<span class="m-tag">BASIC · 별 없음</span></div><div class="m-sub">기본 공격력 +5 (Lv.1 최종 15) · 강화 가능 · 고유 스킬 보유 · <b>재고 무제한</b></div></div>' +
        '<div class="m-act"><span class="m-price">' + price + ' G</span><button class="pix-btn primary" data-buy="stick" ' + (st.player.gold >= price ? '' : 'disabled') + '>구매</button></div></div>' +
        '<div class="m-note">상위 등급 무기 뽑기권은 추후 기능으로 보류되어 있습니다. 막대기 가격은 임시 설정(기획서 12절)입니다.</div>';
    } else if (npcId === 'potion_merchant') {
      const price = CFG.POTION.price;
      const full = st.player.potions >= CFG.PLAYER.potionMax;
      html += '<div class="m-row">' + ico('potion') + '<div class="m-main"><div class="m-name">체력 회복 물약<span class="m-tag ' + (full ? 'warn' : 'on') + '">보유 ' + st.player.potions + ' / ' + CFG.PLAYER.potionMax + '</span></div><div class="m-sub">최대 HP의 30% 회복 · 단축키 1 또는 하단 물약 버튼 · 최대 3개 소지</div></div>' +
        '<div class="m-act"><span class="m-price">' + price + ' G</span><button class="pix-btn primary" data-buy="potion" ' + (full || st.player.gold < price ? 'disabled' : '') + '>구매</button></div></div>' +
        '<div class="m-note">' + (full ? '물약을 최대 3개까지 보유 중이에요. 사용한 뒤 다시 구매하세요.' : '물약 가격은 임시 설정(기획서 12절)입니다.') + '</div>';
    } else if (npcId === 'loot_merchant') {
      const order = ['slime_green', 'slime_yellow', 'slime_red', 'slime_black', 'shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'];
      order.forEach(function (k) {
        const it = CFG.ITEMS[k];
        const have = st.items[k] || 0;
        const sellable = Engine.itemSellable(k);
        const prot = it.protectedMin != null;
        let sub = '개당 ' + it.price + ' G' + (it.shiny === true ? ' (일반 판매가 ×10)' : '');
        if (prot) sub += ' · 최소 ' + it.protectedMin + '개 보호(실수 판매 방지) · 판매 가능 ' + sellable + '개';
        html += '<div class="m-row">' + ico(k) + '<div class="m-main"><div class="m-name">' + it.name + '<span class="m-tag ' + (have > 0 ? 'on' : 'off') + '">×' + have + '</span>' + (prot ? '<span class="m-tag warn">🔒보호</span>' : '') + '</div><div class="m-sub">' + sub + '</div></div>' +
          '<div class="m-act"><button class="pix-btn" data-sell="' + k + '" data-qty="1" ' + (sellable > 0 ? '' : 'disabled') + '>1개</button>' +
          '<button class="pix-btn" data-sell="' + k + '" data-qty="all" ' + (sellable > 0 ? '' : 'disabled') + '>전부(' + sellable + ')</button></div></div>';
      });
      html += '<div class="m-note">칠흑빛 점액은 다음 마을 해금에 필요한 필수 아이템이라 최소 1개는 판매할 수 없게 보호되어 있습니다. (판매가·보호 규칙은 임시 설정 · 기획서 12절)</div>';
    }
    el.modalBody.innerHTML = html;
    el.modalBody.querySelectorAll('[data-buy]').forEach(function (b) {
      b.onclick = function () {
        let r;
        if (b.dataset.buy === 'stick') r = Engine.buyStick();
        else r = Engine.buyPotion();
        if (!r.ok) {
          if (r.reason === 'gold') toast('골드가 부족해요. (' + r.need + ' G 필요)');
          else if (r.reason === 'max') toast('물약은 최대 3개까지 소지할 수 있어요.');
          Audio.play('deny');
        }
        buildShop(npcId);
      };
    });
    el.modalBody.querySelectorAll('[data-sell]').forEach(function (b) {
      b.onclick = function () {
        const k = b.dataset.sell;
        const qty = b.dataset.qty === 'all' ? null : 1;
        const r = Engine.sellItem(k, qty);
        if (r.ok) toast(CFG.ITEMS[k].name + ' ' + r.qty + '개 판매 → +' + r.gold + ' G');
        else if (r.reason === 'protected') { toast('칠흑빛 점액은 최소 1개가 보호되어 판매할 수 없어요.'); Audio.play('deny'); }
        buildShop(npcId);
      };
    });
  }

  /* ---------- HUD 갱신 ---------- */
  function updateHud() {
    if (screen !== 'game') return;
    const st = Engine.getState();
    if (!st) return;
    const s = Engine.playerStats();
    const P = Engine.P;
    el.hudMap = el.hudMap || $('hud-map');
    el.hudMap.textContent = CFG.MAPS[st.player.map].name;
    $('hud-map-short').textContent = CFG.MAPS[st.player.map].short;
    $('hud-lv').textContent = 'Lv.' + s.lv;
    const hpMax = s.hpMax, hp = Math.max(0, Math.min(hpMax, st.player.hp));
    $('hud-hp-fill').style.width = (hp / hpMax * 100) + '%';
    $('hud-hp-text').textContent = Math.ceil(hp) + ' / ' + hpMax;
    if (s.lv >= CFG.PLAYER.maxLevel) {
      $('hud-exp-fill').style.width = '100%';
      $('hud-exp-text').textContent = 'MAX LEVEL';
    } else {
      $('hud-exp-fill').style.width = Math.min(100, st.player.exp / CFG.expNeed(s.lv) * 100) + '%';
      $('hud-exp-text').textContent = 'EXP ' + st.player.exp + ' / ' + CFG.expNeed(s.lv);
    }
    $('hud-atk').textContent = f2(s.finalAtk);
    $('hud-def').textContent = s.def;
    $('hud-gold').textContent = st.player.gold;
    $('dock-potion-n').textContent = st.player.potions;
    // 메인 퀘스트 한 줄
    let qt = '';
    if (st.quests.main >= CFG.MAIN_QUESTS.length) qt = '지역 1 메인 퀘스트 완료! (지역 2 준비 중)';
    else {
      const q = CFG.MAIN_QUESTS[st.quests.main];
      const prog = st.quests.main === 0 ? '마을 도착' : mainProgressText(st.quests.main, st);
      qt = q.title + ' — ' + prog;
    }
    const qe = $('quest-text');
    if (qe.textContent !== qt) qe.textContent = qt;
    // 보스 바 (1페이즈: 킹 슬라임 HP / 2페이즈: 블랙 3종 개별 HP + 블랙 레드 분열 진행)
    const bossBar = $('boss-bar');
    const k = Engine.rt.king;
    if (st.player.map === 'boss' && ((k.alive && k.phase === 1) || k.phase === 2)) {
      bossBar.classList.remove('hidden');
      if (k.phase === 2) {
        $('boss-name').textContent = '킹 슬라임 2페이즈';
        $('boss-phase').textContent = '검은 슬라임 3종';
        $('boss-track').classList.add('hidden');
        $('boss-phase2').classList.remove('hidden');
        ['b_green', 'b_yellow', 'b_red'].forEach(function (id) {
          const r = Engine.rt.monsters[id];
          if (!r) return;
          const hp = Math.max(0, r.hp), mx = r.maxHp;
          $('bps-' + id).style.width = (hp / mx * 100) + '%';
          $('bpn-' + id).textContent = Math.ceil(hp) + ' / ' + mx;
          const subAlive = !!(r.shards && r.shards.some(function (s) { return s.alive; }));
          const row = $('bpr-' + id);
          if (row) row.classList.toggle('dead', !r.alive && !subAlive && hp <= 0);
        });
        // 블랙 레드 분열: 남은 분열체 수 · 처치 진행 상황을 즉시 반영
        const br = Engine.rt.monsters['b_red'];
        const redSub = $('boss-red-sub');
        if (redSub && br && br.shards) {
          const aliveN = br.shards.filter(function (s) { return s.alive; }).length;
          const killedN = br.shards.length - aliveN;
          if (!br.alive) {
            redSub.classList.remove('hidden');
            $('boss-red-killed').textContent = killedN;
            $('boss-red-left').textContent = aliveN;
            redSub.classList.toggle('done', aliveN === 0);
          } else {
            redSub.classList.add('hidden');
          }
        }
      } else {
        $('boss-name').textContent = '킹 슬라임';
        $('boss-phase').textContent = '1페이즈';
        $('boss-track').classList.remove('hidden');
        $('boss-phase2').classList.add('hidden');
        $('boss-fill').style.width = Math.max(0, k.hp / k.maxHp * 100) + '%';
        $('boss-hp-text').textContent = Math.ceil(Math.max(0, k.hp)) + ' / ' + k.maxHp;
      }
    } else {
      bossBar.classList.add('hidden');
    }
    // 대화 버튼
    if (Engine.rt.nearbyNpc) { el.btnTalk.classList.remove('hidden'); el.btnTalk.textContent = W.NPCS[Engine.rt.nearbyNpc].name + ' 대화'; }
    else el.btnTalk.classList.add('hidden');
    // 미니맵
    mapFrame++;
    if (mapFrame % 4 === 0) drawMinimap();
  }

  function drawMinimap() {
    const st = Engine.getState();
    const c = el.minimap, x = c.getContext('2d'), w = c.width, h = c.height;
    x.fillStyle = '#161020'; x.fillRect(0, 0, w, h);
    const mapId = st.player.map, mw = Engine.mapWidth(mapId);
    const sx = (w - 6) / mw;
    const gy = h - 8;
    x.fillStyle = '#4a3a6a'; x.fillRect(2, gy, w - 4, 2);
    // 플랫폼
    (Engine.mapData(mapId).platforms || []).forEach(function (pl) {
      x.fillStyle = '#6a5a8a'; x.fillRect(3 + pl.x * sx, gy - Math.round((Engine.GY - pl.y) * 0.22) - 1, Math.max(2, pl.w * sx), 1);
    });
    // 포탈
    (Engine.mapData(mapId).portals || []).forEach(function (pt) {
      x.fillStyle = '#ffd94a';
      x.fillRect(pt.side === 'left' ? 3 : w - 6, gy - 5, 3, 5);
    });
    // NPC
    if (mapId === 'town') {
      Engine.mapData('town').npcs.forEach(function (id) {
        x.fillStyle = '#6fd8ff'; x.fillRect(Math.round(3 + W.NPCS[id].x * sx), gy - 4, 2, 3);
      });
    }
    // 몬스터
    Object.values(Engine.rt.monsters).forEach(function (r) {
      if (r.map !== mapId) return;
      if (r.alive) { x.fillStyle = r.def.black ? '#b39cff' : '#ff5a4a'; x.fillRect(Math.round(3 + r.x * sx) - 1, gy - 4, 2, 2); }
      if (r.shards) r.shards.forEach(function (sh) { if (sh.alive) { x.fillStyle = '#ffb37a'; x.fillRect(Math.round(3 + sh.x * sx), gy - 3, 1, 1); } });
    });
    // 킹
    if (mapId === 'boss') {
      const k = Engine.rt.king;
      if (k.phase === 2) {
        ['b_green', 'b_yellow', 'b_red'].forEach(function (id) {
          const r = Engine.rt.monsters[id];
          if (r && r.alive) { x.fillStyle = '#b39cff'; x.fillRect(Math.round(3 + r.x * sx) - 1, gy - 5, 3, 3); }
        });
      } else if (k.alive) { x.fillStyle = '#c07aff'; x.fillRect(Math.round(3 + k.x * sx) - 2, gy - 6, 5, 5); }
      if (st.flags.pathOpen) { x.fillStyle = '#9cff7a'; x.fillRect(w - 6, gy - 6, 3, 6); }
    }
    // 플레이어
    x.fillStyle = '#ffffff'; x.fillRect(Math.round(3 + Engine.P.x * sx) - 1, gy - 5, 2, 4);
  }

  global.SL.UI = {
    init: init, toast: toast, updateHud: updateHud,
    isModalOpen: function () { return modalOpen; },
    screen: function () { return screen; },
    attackHeld: function () { return attackHeld; },
    openNpc: openNpc, openShop: openShop, openEnhance: openEnhance,
    closeModal: closeModal,
  };
})(window);
