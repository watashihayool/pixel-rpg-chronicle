/* ============================================================
 * js/ui.js : 타이틀 · HUD · 상점/강화/인벤/퀘스트 · NPC 대화 · 터치
 *            + 소통창(채팅) · 스킬 슬롯/쿨타임 · 로그인/닉네임 UI
 * ============================================================ */
(function (global) {
  'use strict';
  const CFG = global.SL.CFG;
  const W = global.SL.World;
  const Engine = global.SL.Engine;
  const Render = global.SL.Render;
  const Audio = global.SL.Audio;
  const Net = global.SL.Net;

  let el = {};
  let screen = 'title';
  let modalOpen = false;
  let activePanel = null;       // 현재 열린 독 패널: 'status'|'weapon'|'inventory'|'quests'|null (Z/X/C/V 토글용)
  /* ---------- 12.28: 상점·대장간 화면 상태 / 공통 대화 / 분해 합성 4칸 ---------- */
  let shopCtx = null;           // { npcId, kind:'shop'|'forge' }
  let forgeTab = 'enhance';     // 'enhance' | 'stone'
  let forgeScreen = 'root';     // 'root' | 'weaponSelect' | 'weaponEnhance' | 'exchange' | 'synth'
  let forgeType = 'weapon';     // 'weapon' | 'armor'(준비 중)
  let forgeSort = 'recent';     // 'recent' | 'rarity' | 'enhance'
  let forgeNearOverride = false;
  let exchangeOpen = {};        // stageId -> true/false (아코디언 펼침)
  let enhSelUid = null;
  let enhSelStone = null;
  let enhProtect = false;       // 무기 파괴 방지권 사용 토글
  let enhLog = { text: '', cls: '' };
  let enhAnim = null;           // { phase: 'attempt'|'success'|'fail'|'destroy'|'protected', res }
  let enhBusy = false;
  let enhTimers = [];
  let synthSel = { stone: null, count: null, op: null, to: null, picker: null, result: null };
  let uiLock = false;           // 구매/판매/교환/합성/분해/제출 중복 클릭 잠금
  let dlg = null;               // 공통 대화 세션 (아래 startDialogue 참고)
  let dlgTimer = null;
  let resetArmed = false, resetTimer = null;
  let mapFrame = 0;
  let attackHeld = false;
  const portraitCache = {};
  const iconCache = {};

  function $(id) { return document.getElementById(id); }
  // 2026-12-28 라운드 12: 숫자 표시 공통 규칙 — 일반 수치 1자리 내림(+k/m 축약), 강화 확률만 2자리 내림
  function f2(v) { return CFG.Fmt.num(v); }
  function fprob(v) { return CFG.Fmt.prob(v); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ico(key) {
    if (!iconCache[key]) iconCache[key] = Render.iconURL(key);
    return '<img class="ico" src="' + iconCache[key] + '" alt="">';
  }

  /* ============================================================
   * 초기화
   * ============================================================ */
  function init() {
    el.title = $('title-screen'); el.hud = $('hud'); el.modal = $('modal');
    el.modalBox = el.modal ? el.modal.querySelector('.modal-box') : null;
    el.modalTitle = $('modal-title'); el.modalBody = $('modal-body');
    el.toastWrap = $('toast-wrap'); el.stage = $('stage');
    el.minimap = $('minimap'); el.btnTalk = $('btn-talk');
    // 12.28 공통 대화 레이어
    el.dlgLayer = $('dialogue-layer'); el.dlgDim = $('dialogue-dim'); el.dlgBox = $('dialogue-box');
    el.dlgName = $('dialogue-name'); el.dlgText = $('dialogue-text'); el.dlgHint = $('dialogue-hint');
    el.dlgActions = $('dialogue-actions'); el.dlgLogBtn = $('dialogue-log-btn');
    el.dlgLogPanel = $('dialogue-log-panel'); el.dlgLogList = $('dialogue-log-list'); el.dlgLogClose = $('dialogue-log-close');
    el.dlgPortrait = $('dialogue-portrait');

    $('btn-new').onclick = function () { Audio.unlock(); startNewGame(); };
    $('btn-continue').onclick = function () { Audio.unlock(); continueGame(); };
    $('btn-mute-title').onclick = toggleMute;
    $('btn-reset').onclick = onResetClick;
    $('btn-mute').onclick = toggleMute;
    $('modal-close').onclick = onModalCloseRequest;
    el.modal.addEventListener('pointerdown', function (e) { if (e.target === el.modal) onModalCloseRequest(); });
    if (el.dlgLayer) el.dlgLayer.addEventListener('pointerdown', onDialoguePointer);
    if (el.dlgLogBtn) el.dlgLogBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); toggleDialogueLog(); });
    if (el.dlgLogBtn) el.dlgLogBtn.addEventListener('click', function (e) { e.stopPropagation(); });
    if (el.dlgLogClose) el.dlgLogClose.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); closeDialogueLog(); });
    if (el.dlgLogClose) el.dlgLogClose.addEventListener('click', function (e) { e.stopPropagation(); });
    if (el.dlgLogPanel) el.dlgLogPanel.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    if (el.dlgActions) el.dlgActions.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    el.btnTalk.onclick = function () {
      const id = Engine.rt.nearbyNpc;
      if (id) openNpc(id);
    };
    document.querySelectorAll('#bottom-dock .dock-btn').forEach(function (b) {
      b.onclick = function () {
        if (screen !== 'game') return;
        togglePanel(b.dataset.open);
      };
    });

    // 터치 버튼
    bindHold($('t-left'), function () { Engine.rt.input.left = true; }, function () { Engine.rt.input.left = false; });
    bindHold($('t-right'), function () { Engine.rt.input.right = true; }, function () { Engine.rt.input.right = false; });
    bindTap($('t-jump'), function () { Engine.rt.jumpReq = true; });
    bindHold($('t-attack'), function () { attackHeld = true; Engine.attack(); }, function () { attackHeld = false; });
    bindTap($('t-skill'), function () { Engine.skill(); });
    bindTap($('t-potion'), function () { Engine.usePotion(); });

    // 중앙 하단 단축키 슬롯 (1·2·3) — 클릭/터치
    document.querySelectorAll('#quick-slots .quick-slot').forEach(function (b) {
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (screen !== 'game' || modalOpen) return;
        Engine.useQuickSlot(+b.dataset.qidx);
      });
    });

    // 캔버스 마우스/터치
    const gv = $('game');
    gv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    gv.addEventListener('pointerdown', onCanvasDown);
    window.addEventListener('pointerup', function () { attackHeld = false; });
    window.addEventListener('pointercancel', function () { attackHeld = false; });

    // 키보드
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // 소통창 · 스킬 슬롯 · 로그인 UI
    initChat();
    initSkillSlots();
    initAuth();

    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
    resize();
    showTitle();
  }

  function bindHold(btn, down, up) {
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); down(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { btn.addEventListener(ev, function (e) { e.preventDefault(); up(); }); });
  }
  function bindTap(btn, fn) {
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); fn(); });
  }

  function isTypingTarget(t) {
    if (!t) return false;
    if (t.isContentEditable || t.tagName === 'TEXTAREA') return true;
    if (t.tagName === 'INPUT') {
      const ty = String(t.type || 'text').toLowerCase();
      return !(ty === 'checkbox' || ty === 'radio' || ty === 'button' || ty === 'submit');
    }
    return false;
  }
  function clearMoveInput() { Engine.rt.input.left = false; Engine.rt.input.right = false; attackHeld = false; }

  function onKeyDown(e) {
    const typing = isTypingTarget(e.target);
    // 12.28: 대화 중에는 Space/Enter = 진행(타이핑 스킵 → 다음 대사), 그 밖의 게임 조작키는 모두 차단
    if (dlg) {
      if (typing) return;
      if (e.key === 'Escape') { if (dlg.logOpen) { closeDialogueLog(); } return; }
      if (e.key === ' ' || e.key === 'Enter' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (!dlg.logOpen) dialogueAdvance();
        return;
      }
      if (['a', 'A', 'd', 'D', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'z', 'Z', 'x', 'X', 'c', 'C', 'v', 'V', '1', '2', '3', '[' , ']', 'Tab'].indexOf(e.key) >= 0 || e.code === 'BracketLeft' || e.code === 'BracketRight') e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      if (typing) { e.target.blur(); return; }
      if (hideItemTip()) return;
      if (modalOpen) onModalCloseRequest();
      return;
    }
    if (typing) return; // 채팅·닉네임 입력 중에는 게임 조작키·단축키(Z/X/C/V)·Tab을 받지 않는다
    if (e.key === 'Tab') {
      // 2026-12-28 7차: 소통창 열기/닫기 토글 (모달이 떠 있을 때는 모달 뒤 소통창을 건드리지 않는다)
      if (screen !== 'game') return;
      e.preventDefault();
      if (modalOpen) return;
      toggleChat();
      return;
    }
    if (screen !== 'game') return;
    const k = e.key;
    // 2026-12-28 7차: 독 아이콘 단축키 Z(상태)·X(무기)·C(인벤토리)·V(퀘스트) — 열기/닫기 토글
    const lk = (k.length === 1) ? k.toLowerCase() : k;
    if (lk === 'z' || lk === 'x' || lk === 'c' || lk === 'v') {
      e.preventDefault();
      if (enhBusy) return;   // 강화 연출 중에는 창 전환 잠금
      togglePanel(lk === 'z' ? 'status' : lk === 'x' ? 'weapon' : lk === 'c' ? 'inventory' : 'quests');
      return;
    }
    // 2026-12-28 7차 추가 요청: [ = 마우스 좌클릭(평타) · ] = 마우스 우클릭(무기 스킬)
    if (e.code === 'BracketLeft' || k === '[') {
      e.preventDefault();
      if (modalOpen || Engine.rt.death) return;    // 모달 열림·사망 연출 중에는 좌클릭과 동일하게 차단
      attackHeld = true;
      Engine.attack();
      return;
    }
    if (e.code === 'BracketRight' || k === ']') {
      e.preventDefault();
      if (modalOpen || Engine.rt.death) return;    // 모달 열림·사망 연출 중 차단
      if (!Engine.equippedWeapon()) return;        // 맨손: 무기 스킬 없음 (우클릭과 동일)
      Engine.skill();
      return;
    }
    if (k === 'a' || k === 'A' || k === 'ArrowLeft') { Engine.rt.input.left = true; e.preventDefault(); }
    else if (k === 'd' || k === 'D' || k === 'ArrowRight') { Engine.rt.input.right = true; e.preventDefault(); }
    else if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp') { if (!modalOpen) Engine.rt.jumpReq = true; e.preventDefault(); }
    else if (k === '1' || k === '2' || k === '3') { if (!modalOpen) { Engine.useQuickSlot(+k - 1); e.preventDefault(); } }
  }
  function onKeyUp(e) {
    const k = e.key;
    if (e.code === 'BracketLeft' || k === '[') { attackHeld = false; return; }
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
    if (screen !== 'game' || modalOpen || dlg) return;
    const st = Engine.getState();
    if (!st) return;
    if (e.button === 2) { e.preventDefault(); Engine.skill(); return; }
    if (e.button !== 0) return;
    const w = canvasWorldXY(e);
    { const cid = Engine.npcAtWorld(w.x, w.y); if (cid) { openNpc(cid); return; } }
    const nearId = Engine.rt.nearbyNpc;
    if (nearId) { openNpc(nearId); return; }
    if (st.player.map === 'town') return;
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

  /* ============================================================
   * 로그인 · 닉네임 (Google 로그인 / 게스트 병행, 계정별 세이브 분리)
   * ============================================================ */
  function nickKey(uid) { return uid ? 'slime_rpg_nick_' + uid : 'slime_rpg_nick_guest'; }
  function readNick(uid) { try { return localStorage.getItem(nickKey(uid)) || ''; } catch (e) { return ''; } }
  function saveKeyFor(uid) { return uid ? (CFG.SAVE_KEY + '_u_' + uid) : CFG.SAVE_KEY; }

  function initAuth() {
    const login = $('btn-login'), logout = $('btn-logout'), nickBtn = $('btn-nick'), nickInp = $('nick-input');
    if (login) login.onclick = onLoginClick;
    if (logout) logout.onclick = onLogoutClick;
    if (nickBtn) nickBtn.onclick = onNickSave;
    if (nickInp) nickInp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); onNickSave(); }
    });
    if (Net) {
      Net.attach({
        auth: function (user) { applyUser(user); },
        status: function (st) { updateChatStatus(st); },
        chat: function (msgs) { onRemoteChat(msgs); },
        world: function (w) { if (Engine.applyRemoteWorld) Engine.applyRemoteWorld(w); },
      });
    }
    applyUser(null);
    if (Net) Net.autoInit();
  }

  function applyUser(user) {
    const uid = user ? user.uid : null;
    const name = user ? (readNick(uid) || user.name || '플레이어') : (readNick(null) || '게스트');
    const key = saveKeyFor(uid);
    if (screen === 'game') {
      // 진행 중에는 저장 키를 바꾸지 않고 이름/계정만 갱신
      Engine.setProfile({ uid: uid, name: name });
      startNetSession();
    } else {
      Engine.setProfile({ uid: uid, name: name, saveKey: key });
    }
    const ni = $('nick-input');
    if (ni && document.activeElement !== ni) ni.value = user ? readNick(uid) : (readNick(null) || '');
    refreshAuthUI(user);
    if (screen === 'game') updateHud();
  }

  function refreshAuthUI(user) {
    const chip = $('auth-chip'), login = $('btn-login'), logout = $('btn-logout');
    if (!chip) return;
    if (user) {
      chip.textContent = 'Google · ' + Engine.playerName();
      chip.classList.add('on');
      if (login) login.classList.add('hidden');
      if (logout) logout.classList.remove('hidden');
    } else {
      const gn = readNick(null);
      chip.textContent = gn ? ('게스트 · ' + gn) : '게스트';
      chip.classList.remove('on');
      if (login) login.classList.remove('hidden');
      if (logout) logout.classList.add('hidden');
    }
    if (screen === 'title') {
      const cont = $('btn-continue');
      if (cont) cont.disabled = !Engine.hasSave();
    }
  }

  function onLoginClick() {
    const msg = $('auth-msg');
    if (!Net) return;
    if (msg) { msg.textContent = 'Google 로그인 창을 여는 중…'; msg.className = 'auth-msg'; }
    Net.signIn().then(function (res) {
      if (!res) return;
      if (res.ok || res.redirect) { if (res.ok && msg) { msg.textContent = ''; } return; }
      const code = res.code || '';
      let text = '로그인하지 못했어요.';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') text = '';
      else if (code === 'auth/unauthorized-domain') text = '이 주소는 Google 로그인이 허용되지 않았어요.';
      else if (code === 'auth/operation-not-allowed') text = 'Google 로그인이 켜져 있지 않아요.';
      else if (code === 'auth/network-request-failed') text = '네트워크 문제로 로그인하지 못했어요.';
      else if (code === 'auth/popup-blocked') text = '팝업이 차단됐어요. 브라우저 팝업을 허용해 주세요.';
      else if (code === 'sdk-load-failed') text = '로그인 모듈을 불러오지 못했어요. (오프라인)';
      if (msg) { msg.textContent = text; msg.className = 'auth-msg' + (text ? ' bad' : ''); }
    });
  }
  function onLogoutClick() {
    if (!Net) return;
    Net.signOut();
  }
  function onNickSave() {
    const inp = $('nick-input'); if (!inp) return;
    const user = Net ? Net.user() : null;
    const uid = user ? user.uid : null;
    const v = inp.value.trim().slice(0, 12);
    try { if (v) localStorage.setItem(nickKey(uid), v); else localStorage.removeItem(nickKey(uid)); } catch (e) {}
    const name = v || (user ? (user.name || '플레이어') : '게스트');
    Engine.setProfile({ uid: uid, name: name });
    refreshAuthUI(user);
    const msg = $('auth-msg');
    if (msg) { msg.textContent = '닉네임을 저장했어요: ' + name; msg.className = 'auth-msg ok'; }
    if (screen === 'game') { updateHud(); }
    if (Net && Net.user() && Net.status() === 'connected') Net.updatePresence(presencePayload(), true);
  }

  function presencePayload() {
    const st = Engine.getState();
    return {
      name: Engine.playerName(),
      map: st ? st.player.map : 'town',
      x: Engine.P.x, facing: Engine.P.facing, lv: st ? st.player.lv : 1,
    };
  }
  function startNetSession() {
    if (!Net || !Net.user()) return;
    Net.startSession(presencePayload());
    chatFirstSnap = true;
  }

  /* ============================================================
   * 타이틀
   * ============================================================ */
  function showTitle() {
    screen = 'title';
    el.title.classList.remove('hidden');
    el.hud.classList.add('hidden');
    closeModal();
    Render.setTitle(true);
    refreshAuthUI(Net ? Net.user() : null);
    updateMuteLabels();
  }
  function startNewGame() {
    if (Engine.hasSave()) { confirmNewGame(); return; }
    doNewGame();
  }
  function confirmNewGame() {
    openModal('새 모험 시작');
    if (el.modalBox) el.modalBox.classList.add('modal-box-confirm');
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
    if (Net && Net.user()) startNetSession();
    if (msg) toast(msg);
    updateHud();
    updateSkillSlots();
    updateQuickSlots();
  }

  /* ---------- 토스트 ---------- */
  function toast(msg) {
    if (!el.toastWrap) return;
    const d = document.createElement('div');
    d.className = 'toast'; d.textContent = msg;
    el.toastWrap.appendChild(d);
    while (el.toastWrap.children.length > 4) el.toastWrap.removeChild(el.toastWrap.firstChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3200);
    // 2026-12-28 6차: 소통창에는 플레이어 채팅과 ‘킹 슬라임’ 공지 2종만 표시한다 — 토스트는 소통창에 넣지 않는다
  }

  /* ---------- 중복 클릭 방지 잠금 (12.28) ---------- */
  function withLock(fn) {
    if (uiLock) return;
    uiLock = true;
    try { fn(); } finally { setTimeout(function () { uiLock = false; }, 140); }
  }

  /* ---------- 모달 ---------- */
  function openModal(title) {
    hideItemTip();
    clearEnhTimers(); enhBusy = false; enhAnim = null;
    modalOpen = true;
    activePanel = null;
    shopCtx = null;
    forgeScreen = 'root'; forgeTab = 'enhance'; forgeNearOverride = false;
    synthSel = { stone: null, count: null, op: null, to: null, picker: null, result: null };
    if (el.modalBox) { el.modalBox.className = 'modal-box'; el.modalBox.removeAttribute('data-panel'); }
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = '';
    el.modal.classList.remove('hidden');
  }
  function closeModal() {
    modalOpen = false;
    activePanel = null;
    shopCtx = null;
    forgeScreen = 'root'; forgeNearOverride = false;
    synthSel = { stone: null, count: null, op: null, to: null, picker: null, result: null };
    hideItemTip();
    clearEnhTimers(); enhBusy = false; enhAnim = null;
    if (el.modalBox) { el.modalBox.className = 'modal-box'; el.modalBox.removeAttribute('data-panel'); }
    el.modal.classList.add('hidden');
    el.modalBody.innerHTML = '';
  }
  /* 모달 ✕ · ESC · 배경 클릭 · 하단 닫기 — 상점·대장간은 화면 스택을 따라가고, 최상위에서 닫으면 인사 대사 → 월드 (12.28) */
  function onModalCloseRequest() {
    if (enhBusy) return;
    if (shopCtx && shopCtx.kind === 'forge') {
      if (synthSel && synthSel.result) { synthSel.result = null; resetSynthSel(); buildForge(); return; }
      if (synthSel && synthSel.picker) { synthSel.picker = null; buildForge(); return; }
      if (forgeScreen === 'weaponEnhance') { forgeScreen = 'weaponSelect'; enhAnim = null; enhLog = { text: '', cls: '' }; buildForge(); return; }
      if (forgeScreen === 'weaponSelect') { forgeScreen = 'root'; forgeType = 'weapon'; buildForge(); return; }
      if (forgeScreen === 'exchange' || forgeScreen === 'synth') { forgeScreen = 'root'; buildForge(); return; }
      if (forgeTab === 'stone') { forgeTab = 'enhance'; forgeScreen = 'root'; buildForge(); return; }
      const npcId = shopCtx.npcId;
      closeModal();
      startFarewell(npcId);
      return;
    }
    if (shopCtx && shopCtx.kind === 'shop') {
      const npcId = shopCtx.npcId;
      closeModal();
      startFarewell(npcId);
      return;
    }
    closeModal();
  }
  function resetSynthSel() { synthSel = { stone: null, count: null, op: null, to: null, picker: null, result: null }; }
  /* 독 패널 열기/닫기 토글 (클릭·Z/X/C/V 공용) */
  function togglePanel(which) {
    if (screen !== 'game') return;
    if (modalOpen && activePanel === which) { closeModal(); return; }
    if (enhBusy) return;
    if (which === 'status') openStatus();
    else if (which === 'weapon') openWeapon();
    else if (which === 'inventory') openInventory();
    else if (which === 'quests') openQuests();
  }
  function clearEnhTimers() {
    enhTimers.forEach(function (id) { clearTimeout(id); });
    enhTimers = [];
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

  /* ============================================================
   * 패널: 무기
   * ============================================================ */
  function openWeapon() {
    openModal('무기');
    activePanel = 'weapon';
    if (el.modalBox) el.modalBox.dataset.panel = 'weapon';
    buildWeapon();
  }

  /* ============================================================
   * 패널: 상태 (2026-12-28 7차 신설 — 독 아이콘 Z)
   * ============================================================ */
  function personSilhouetteSVG() {
    return '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' +
      '<rect x="6" y="2" width="4" height="1"/><rect x="5" y="3" width="6" height="1"/>' +
      '<rect x="4" y="4" width="8" height="1"/><rect x="4" y="5" width="8" height="1"/><rect x="4" y="6" width="8" height="1"/>' +
      '<rect x="5" y="7" width="6" height="1"/><rect x="6" y="8" width="4" height="1"/>' +
      '<rect x="4" y="9" width="8" height="1"/><rect x="3" y="10" width="10" height="1"/><rect x="2" y="11" width="12" height="1"/>' +
      '<rect x="1" y="12" width="14" height="1"/><rect x="1" y="13" width="14" height="1"/><rect x="0" y="14" width="16" height="1"/><rect x="0" y="15" width="16" height="1"/></svg>';
  }
  function openStatus() {
    openModal('상태');
    activePanel = 'status';
    if (el.modalBox) el.modalBox.dataset.panel = 'status';
    buildStatus();
  }
  function buildStatus() {
    const st = Engine.getState();
    if (!st) return;
    const s = Engine.playerStats();
    const eq = Engine.equippedWeapon();
    const hpMax = s.hpMax, hp = Math.max(0, Math.min(hpMax, st.player.hp));
    const hpPct = hpMax > 0 ? (hp / hpMax * 100) : 0;
    const isMax = s.lv >= CFG.PLAYER.maxLevel;
    const expNeed = isMax ? null : CFG.expNeed(s.lv);
    const expPct = isMax ? 100 : Math.min(100, (st.player.exp / expNeed) * 100);
    const expTxt = isMax ? 'EXP MAX LEVEL' : ('EXP ' + f2(st.player.exp) + ' / ' + f2(expNeed));
    const killed = st.stats.killed || {};
    const totalKills = Object.keys(killed).reduce(function (n, k) { return n + (killed[k] || 0); }, 0);
    let eqHTML;
    if (eq) {
      const def = CFG.WEAPONS[eq.defId];
      const sk = CFG.SKILLS[def.skill];
      eqHTML = '<div class="status-eq"><img src="' + Render.iconURL('stick') + '" alt="">' +
        '<div class="se-main"><div class="se-name">' + esc(Engine.weaponDisplay(eq)) + ' <span class="se-grade">' + esc(def.grade) + ' ' + '★'.repeat(def.stars || 1) + '</span></div>' +
        '<div class="se-sub">무기 공격력 +' + esc(Engine.weaponAtkDisplay(eq)) + ' · 등급 ' + esc(def.grade) + (def.stars ? ' ' + '★'.repeat(def.stars) : '') + '</div>' +
        (sk ? '<div class="se-sub">우클릭 스킬 — ' + esc(sk.name) + ' (쿨다운 ' + sk.cooldown + '초)</div>' : '') +
        '</div></div>';
    } else {
      eqHTML = '<div class="m-note">맨손 상태입니다. 기본 공격력 ' + f2(s.atkBase) + '로 공격해요.</div>';
    }
    el.modalBody.innerHTML = '<div class="status-panel" id="status-panel">' +
      '<div class="status-hero">' +
        '<div class="status-avatar" aria-hidden="true">' + personSilhouetteSVG() + '</div>' +
        '<div class="status-id"><div class="status-name" id="status-name">' + esc(Engine.playerName()) + '</div>' +
          '<div class="status-lv" id="status-lv">Lv.' + s.lv + ' · ' + esc(CFG.MAPS[st.player.map].name) + '</div>' +
          '<div class="status-bar hp" id="status-hp"><i style="width:' + hpPct + '%"></i><span>HP ' + f2(hp) + ' / ' + f2(hpMax) + '</span></div>' +
          '<div class="status-bar exp" id="status-exp"><i style="width:' + expPct + '%"></i><span>' + expTxt + '</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="status-grid" id="status-grid">' +
        '<div class="status-cell"><small>최종 ATK</small><b id="status-atk">' + f2(s.finalAtk) + '</b></div>' +
        '<div class="status-cell"><small>골드</small><b id="status-gold">' + f2(st.player.gold) + ' G</b></div>' +
        '<div class="status-cell"><small>기본 ATK / 무기 ATK</small><b>' + f2(s.atkBase) + ' / +' + f2(s.weaponAtk) + '</b></div>' +
        '<div class="status-cell"><small>공격 속도</small><b>' + f2(s.atkSpeed) + '/초</b></div>' +
        '<div class="status-cell"><small>치명타</small><b>' + f2(s.critRate) + '%</b></div>' +
        '<div class="status-cell"><small>화상 / 관통</small><b>' + f2(s.burnRate) + '% / ' + f2(s.armorPen) + '%</b></div>' +
      '</div>' +
      '<div class="m-sec"><div class="m-h">장착 무기</div>' + eqHTML + '</div>' +
      '<div class="m-sec"><div class="m-h">통계</div><div class="status-stats" id="status-stats">' +
        '처치 합계 <b>' + totalKills + '</b> 마리 (그린 ' + (killed.green || 0) + ' · 옐로우 ' + (killed.yellow || 0) + ' · 레드 ' + (killed.red || 0) + ' · 분열체 ' + (killed.shard || 0) + ' · 킹 ' + (killed.king || 0) + ')<br>' +
        '사망 <b>' + (st.stats.deaths || 0) + '</b>회 · 보유 무기 <b>' + st.weapons.length + '</b>개 · 보유 물약 <b>' + f2(st.player.potions || 0) + '</b>개 · 골드 <b>' + f2(st.player.gold) + ' G</b>' +
      '</div></div>' +
    '</div>';
  }
  function buildWeapon() {
    const st = Engine.getState();
    const s = Engine.playerStats();
    const eq = Engine.equippedWeapon();
    const sk = CFG.SKILLS.STICK_SKILL;
    let rows = '';
    if (!st.weapons.length) {
      rows = '<div class="m-note">보유한 무기가 없어요. 초록샘 마을의 <b>마커스</b>(무기 상점)에게서 <b>막대기</b>(기본 공격력 +5)를 구매하세요.</div>';
    } else {
      st.weapons.forEach(function (w) {
        const def = CFG.WEAPONS[w.defId];
        const ws = Object.assign({}, def.stats, w.stats || {});
        const on = st.player.equippedUid === w.uid;
        rows += '<div class="m-row">' + ico('stick') +
          '<div class="m-main"><div class="m-name">' + def.name + (w.enh > 0 ? ' +' + w.enh : '') + (on ? '<span class="m-tag on">장착 중</span>' : '') + '</div>' +
          '<div class="m-sub">공격력 +' + Engine.weaponAtkDisplay(w) + ' · 등급 ' + def.grade + (def.stars ? ' ' + '★'.repeat(def.stars) : '') + ' · 추가 능력: 공속 +' + f2(CFG.Enhance.bonusStat(ws.attackSpeed, w.enh)) + ' / 치명 ' + f2(CFG.Enhance.bonusStat(ws.critRate, w.enh, true)) + '% / 화상 ' + f2(CFG.Enhance.bonusStat(ws.burnRate, w.enh, true)) + '% / 관통 ' + f2(CFG.Enhance.bonusStat(ws.armorPen, w.enh)) + '%</div></div>' +
          '<div class="m-act">' + (on ? '<button class="pix-btn" data-act="unequip">해제</button>' : '<button class="pix-btn" data-uid="' + w.uid + '" data-act="equip">장착</button>') + '</div></div>';
      });
    }
    const eqInfo = eq
      ? '<div class="m-enhbox"><div class="m-statline"><span>장착: <b>' + Engine.weaponDisplay(eq) + '</b></span><span>무기 공격력 <b>+' + Engine.weaponAtkDisplay(eq) + '</b></span><span>최종 공격력 <b>' + f2(s.finalAtk) + '</b></span></div>' +
        '<div class="m-note">우클릭 스킬 — <b>' + sk.name + '</b>: ' + sk.desc + ' · 쿨다운 ' + sk.cooldown + '초</div></div>'
      : '<div class="m-enhbox"><div class="m-note">맨손 상태입니다. 기본 공격력 ' + f2(s.atkBase) + '로 공격합니다.</div></div>';
    el.modalBody.innerHTML =
      '<div class="m-statline"><span>Lv.<b>' + s.lv + '</b></span><span>기본 ATK <b>' + f2(s.atkBase) + '</b></span><span>무기 ATK <b>+' + f2(s.weaponAtk) + '</b></span><span>최종 ATK <b>' + f2(s.finalAtk) + '</b></span><span>공속 <b>' + f2(s.atkSpeed) + '/초</b></span><span>치명 <b>' + f2(s.critRate) + '%</b></span><span>화상 <b>' + f2(s.burnRate) + '%</b></span><span>관통 <b>' + f2(s.armorPen) + '%</b></span></div>' +
      eqInfo + '<div class="m-sec"><div class="m-h">보유 무기</div>' + rows + '</div>' +
      '<div class="m-note" style="margin-top:.5em">무기 등급: ' + CFG.GRADE_ORDER.map(function (g) { const G = CFG.GRADES[g]; return G.name + ' ' + '★'.repeat(G.stars); }).join(' / ') + '</div>';
    el.modalBody.querySelectorAll('[data-act="equip"]').forEach(function (b) { b.onclick = function () { Engine.setEquip(+b.dataset.uid); buildWeapon(); }; });
    el.modalBody.querySelectorAll('[data-act="unequip"]').forEach(function (b) { b.onclick = function () { Engine.setEquip(null); buildWeapon(); }; });
  }

  /* ============================================================
   * 패널: 인벤토리 — 정사각형 슬롯 그리드 + 우클릭/길게 누르기 설명
   * ============================================================ */
  const LOOT_ORDER = ['slime_green', 'slime_yellow', 'slime_red', 'slime_black', 'shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'];

  function openInventory() {
    openModal('인벤토리');
    activePanel = 'inventory';
    if (el.modalBox) { el.modalBox.classList.add('modal-box-inv'); el.modalBox.dataset.panel = 'inventory'; }
    buildInventory();
  }
  function stoneStars(k) { const it = CFG.STONES[k]; return it ? '★'.repeat(it.stars || 0) : ''; }
  function buildInventory() {
    const st = Engine.getState();
    const lootKeys = LOOT_ORDER.filter(function (k) { return (st.items[k] || 0) > 0; });
    const stoneKeys = Object.keys(CFG.STONES).filter(function (k) { return (st.stones[k] || 0) > 0; });
    const hasPotion = (st.player.potions || 0) > 0 || (st.quickSlots || []).indexOf('potion') >= 0;
    const protectKeys = CFG.PROTECT.order.filter(function (k) { return (st.items[k] || 0) > 0; });
    let html = '<div class="m-gold">보유 골드 : <b>' + f2(st.player.gold) + ' G</b> · 물약 <b>' + f2(st.player.potions) + '개</b></div>';
    if (!hasPotion && !lootKeys.length && !stoneKeys.length && !protectKeys.length) {
      html += '<div class="inv-empty">보유한 아이템이 없어요.<br>몬스터를 처치해 전리품을 모아 보세요!</div>';
    } else {
      if (hasPotion) {
        const pn = st.player.potions || 0;
        html += '<div class="m-h">소비 아이템</div><div class="inv-grid">' +
          '<button type="button" class="inv-slot potion" data-key="potion" data-kind="potion" aria-label="' + esc(CFG.POTION.name) + '">' +
          '<span class="inv-qty">×' + pn + '</span>' +
          '<span class="inv-ico"><img class="inv-img" src="' + Render.iconURL('potion') + '" alt=""></span>' +
          '<span class="inv-name">' + esc(CFG.POTION.name) + '</span></button></div>';
      }
      if (lootKeys.length) {
        html += '<div class="m-h">전리품</div><div class="inv-grid">';
        lootKeys.forEach(function (k) {
          const it = CFG.ITEMS[k], n = st.items[k];
          html += '<button type="button" class="inv-slot' + (it.shiny ? ' shiny' : '') + '" data-key="' + k + '" data-kind="item" aria-label="' + esc(it.name) + '">' +
            '<span class="inv-qty">×' + n + '</span>' +
            '<span class="inv-ico"><img class="inv-img" src="' + Render.iconURL(k) + '" alt=""></span>' +
            '<span class="inv-name">' + esc(it.name) + '</span></button>';
        });
        html += '</div>';
      }
      if (stoneKeys.length) {
        html += '<div class="m-sec"><div class="m-h">강화석</div><div class="inv-grid">';
        stoneKeys.forEach(function (k) {
          const it = CFG.STONES[k], n = st.stones[k];
          html += '<button type="button" class="inv-slot stone" data-key="' + k + '" data-kind="stone" data-stars="' + (it.stars || 0) + '" aria-label="' + esc(it.name) + ' 별 ' + (it.stars || 0) + '개">' +
            '<span class="inv-qty">×' + n + '</span>' +
            '<span class="inv-ico"><img class="inv-img" src="' + Render.iconURL(k) + '" alt=""></span>' +
            '<span class="inv-stars" aria-hidden="true">' + stoneStars(k) + '</span>' +
            '<span class="inv-name">' + esc(it.name) + '</span></button>';
        });
        html += '</div></div>';
      }
      if (protectKeys.length) {
        html += '<div class="m-sec"><div class="m-h">강화 보조 — 무기 파괴 방지권</div><div class="inv-grid">';
        protectKeys.forEach(function (k) {
          const it = CFG.ITEMS[k], n = st.items[k];
          html += '<button type="button" class="inv-slot protect" data-key="' + k + '" data-kind="protect" data-stars="' + (it.stars || 0) + '" aria-label="' + esc(it.name) + ' ×' + n + '">' +
            '<span class="inv-qty">×' + n + '</span>' +
            '<span class="inv-ico"><img class="inv-img" src="' + Render.iconURL(k) + '" alt=""></span>' +
            '<span class="inv-name">' + esc(it.name) + '</span></button>';
        });
        html += '</div></div>';
      }
    }
    html += '<div class="m-note inv-hint" style="margin-top:.55em">아이템을 <b>우클릭</b>(모바일은 길게 누르기)하면 자세한 설명을 볼 수 있어요.</div>';
    el.modalBody.innerHTML = html;
    el.modalBody.querySelectorAll('.inv-slot').forEach(function (b) {
      const key = b.dataset.key, kind = b.dataset.kind;
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); showItemTip(key, kind, b); });
      let lp = null, suppress = false;
      b.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        suppress = false;
        clearTimeout(lp);
        lp = setTimeout(function () { lp = null; suppress = true; showItemTip(key, kind, b); }, 420);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
        b.addEventListener(ev, function () { if (lp) { clearTimeout(lp); lp = null; } });
      });
      b.addEventListener('click', function (e) {
        e.preventDefault();
        if (suppress) { suppress = false; return; }
        showItemTip(key, kind, b);
      });
    });
  }

  /* ---------- 아이템 설명 툴팁 ---------- */
  let tipEl = null, tipAnchor = null;
  function ensureTip() {
    if (tipEl) return tipEl;
    tipEl = document.createElement('div');
    tipEl.id = 'item-tip';
    tipEl.className = 'item-tip hidden';
    tipEl.setAttribute('role', 'tooltip');
    document.body.appendChild(tipEl);
    document.addEventListener('pointerdown', function (e) {
      if (!tipEl || tipEl.classList.contains('hidden')) return;
      if (tipEl.contains(e.target)) return;
      if (e.target.closest && e.target.closest('.inv-slot')) return;
      hideItemTip();
    }, true);
    return tipEl;
  }
  function hideItemTip() {
    if (!tipEl || tipEl.classList.contains('hidden')) return false;
    tipEl.classList.add('hidden');
    tipAnchor = null;
    return true;
  }
  function quickButtonsHTML(key) {
    const qs = (Engine.getState().quickSlots || []);
    let h = '<div class="tip-quick">';
    for (let i = 0; i < 3; i++) {
      const inIt = qs[i] === key;
      h += '<button type="button" class="tip-qbtn' + (inIt ? ' on' : '') + '" data-qslot="' + i + '">' + (inIt ? '해제' : '단축키 ' + (i + 1)) + '</button>';
    }
    return h + '</div>';
  }
  function itemTipHTML(key, kind) {
    const st = Engine.getState();
    if (kind === 'potion') {
      const it = CFG.POTION;
      return '<div class="tip-head"><img class="tip-ico" src="' + Render.iconURL('potion') + '" alt="">' +
        '<div><div class="tip-name">' + esc(it.name) + '</div><div class="tip-kind">' + esc(it.kind || '소비 아이템') + '</div></div></div>' +
        '<div class="tip-desc">' + esc(it.desc || '') + '</div>' +
        '<div class="tip-row"><span>보유</span><b>×' + f2(st.player.potions || 0) + '</b></div>' +
        '<div class="tip-row"><span>회복</span><b>최대 HP의 ' + f2(CFG.POTION.healPct * 100) + '%</b></div>' +
        '<div class="tip-row"><span>쿨타임</span><b>' + CFG.POTION.cooldown + '초</b></div>' +
        '<div class="tip-row"><span>가격</span><b>' + f2(it.price) + ' G</b></div>' + quickButtonsHTML(key);
    }
    if (kind === 'protect' || key === 'protectTicket' || String(key).indexOf('protect_') === 0 || key === 'protect') {
      const pk = (String(key).indexOf('protect_') === 0 && CFG.ITEMS[key]) ? key : CFG.PROTECT_KEY;
      const it = CFG.ITEMS[pk];
      if (it) {
        const prStars = CFG.PROTECT.starsOf(pk);
        const priceTxt = it.price != null ? (f2(it.price) + ' G (마커스의 무기 상점 · 판매 불가)') : '비매품 (획득처·가격 추후 결정)';
        return '<div class="tip-head"><img class="tip-ico" src="' + Render.iconURL(pk) + '" alt=""><div><div class="tip-name">' + esc(it.name) + '</div><div class="tip-kind">' + esc(it.kind || '강화 보조') + ' · 무기 파괴 방지권 ' + '★'.repeat(prStars) + '</div></div></div>' +
          '<div class="tip-desc">' + esc(it.desc || '') + '</div>' +
          '<div class="tip-row"><span>보유</span><b>×' + f2(st.items[pk] || 0) + '</b></div>' +
          '<div class="tip-row"><span>적용 가능 무기</span><b>' + esc(it.appliesText || '') + '</b></div>' +
          '<div class="tip-row"><span>필요 장수</span><b>+6~+10 1장 · +11~+15 2장 · +16~+20 3장</b></div>' +
          '<div class="tip-row"><span>소모</span><b>실제 파괴 판정 시에만 적용 가능한 가장 낮은 등급부터 필요 장수만큼 (성공·실패 시 미소모)</b></div>' +
          '<div class="tip-row"><span>가격</span><b>' + priceTxt + '</b></div>';
      }
    }
    if (kind === 'stone') {
      const it = CFG.STONES[key];
      const g = CFG.gradeForStars(it.stars);
      return '<div class="tip-head"><img class="tip-ico" src="' + Render.iconURL(key) + '" alt="">' +
        '<div><div class="tip-name">' + esc(it.name) + '</div><div class="tip-kind">' + esc(it.kind || '강화석') + ' <span class="tip-stars">' + stoneStars(key) + '</span></div></div></div>' +
        '<div class="tip-desc">' + esc(it.desc || '') + '</div>' +
        '<div class="tip-row"><span>보유</span><b>×' + f2(st.stones[key] || 0) + '</b></div>' +
        '<div class="tip-row"><span>사용 가능</span><b>' + (g ? g.name + ' ' + '★'.repeat(it.stars) : '★' + it.stars) + ' 무기 전용</b></div>' +
        '<div class="tip-row"><span>용도</span><b>브론의 대장간에서 무기 강화 재료로 사용</b></div>' + quickButtonsHTML(key);
    }
    const it = CFG.ITEMS[key];
    let html = '<div class="tip-head"><img class="tip-ico" src="' + Render.iconURL(key) + '" alt="">' +
      '<div><div class="tip-name">' + esc(it.name) + '</div><div class="tip-kind">' + esc(it.kind || '전리품') + '</div></div></div>' +
      '<div class="tip-desc">' + esc(it.desc || '') + '</div>' +
      '<div class="tip-row"><span>보유</span><b>×' + f2(st.items[key] || 0) + '</b></div>' +
      '<div class="tip-row"><span>판매가</span><b>' + f2(it.price) + ' G' + (it.shiny ? ' (일반 판매가 ×10)' : '') + '</b></div>';
    if (it.shiny && CFG.PROVISIONAL.SHINY_EXCHANGE[key]) {
      const ex = CFG.PROVISIONAL.SHINY_EXCHANGE[key];
      html += '<div class="tip-row"><span>브론의 대장간 교환</span><b>1개 → ' + esc(CFG.STONES[ex.stone].name) + ' ' + f2(ex.qty) + '개</b></div>';
    }
    html += quickButtonsHTML(key);
    return html;
  }
  function bindTipQuick(tip, key, kind) {
    tip.querySelectorAll('[data-qslot]').forEach(function (b) {
      b.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        const i = +b.dataset.qslot;
        const qs = Engine.getState().quickSlots || [];
        Engine.setQuickSlot(i, qs[i] === key ? null : key);
        tip.innerHTML = itemTipHTML(key, kind);
        bindTipQuick(tip, key, kind);
        updateQuickSlots();
      };
    });
  }
  function showItemTip(key, kind, anchor) {
    const tip = ensureTip();
    tip.innerHTML = itemTipHTML(key, kind);
    bindTipQuick(tip, key, kind);
    tip.classList.remove('hidden');
    tip.style.left = '0px'; tip.style.top = '0px';
    const tr = tip.getBoundingClientRect();
    const ar = anchor.getBoundingClientRect();
    let left = ar.left + ar.width / 2 - tr.width / 2;
    left = Math.max(8, Math.min(window.innerWidth - tr.width - 8, left));
    let top = ar.top - tr.height - 10;
    if (top < 8) top = Math.min(window.innerHeight - tr.height - 8, ar.bottom + 10);
    top = Math.max(8, top);
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
    tipAnchor = anchor;
  }

  /* ============================================================
   * 패널: 퀘스트 (메인 퀘스트 보상 표시 포함)
   * ============================================================ */
  function mainProgressText(i, st) {
    if (i === 1) {
      const fields = [['meadow', '1-1 초원'], ['swamp', '1-2 습지'], ['nest', '1-3 붉은 둥지']];
      const vis = st.flags.visited || {};
      const done = fields.filter(function (f) { return !!vis[f[0]]; }).length;
      return '초원 지대 탐사 ' + done + ' / 3 — ' + fields.map(function (f) { return f[1] + (vis[f[0]] ? ' ✓' : ' ✗'); }).join(' · ');
    }
    if (i === 2) {
      const slain = !!(st.flags.kingSlain || (st.stats.killed && st.stats.killed.king > 0));
      return (slain ? '킹 슬라임 처치 기록 있음 — 이전 퀘스트를 완료하면 자동 진행' : '킹 슬라임 처치 · 칠흑빛 점액 ' + f2(st.items.slime_black || 0) + '개 보유');
    }
    if (i === 3) {
      return st.flags.pathOpen ? '봉인된 길 개방 기록 있음 — 이전 퀘스트를 완료하면 자동 진행' : '봉인된 길 열기 · 칠흑빛 점액 ' + f2(st.items.slime_black || 0) + '개';
    }
    return '';
  }
  function subProgressText(q, st) {
    const status = st.quests.subs[q.id];
    if (status === 'ready') return '목표 달성! NPC에게 보고하세요.';
    if (status === 'done') return '완료 · 보상 ' + f2(q.reward) + 'G 수령';
    if (status === 'available') return '수령 대기 — ' + W.NPCS[q.npc].name + '에게 말을 거세요';
    if (q.type === 'kill') return '진행 ' + Math.min(q.count, st.quests.subProg[q.id] || 0) + ' / ' + q.count + ' 처치';
    if (q.type === 'collect') return '보유 ' + (st.items[q.item] || 0) + ' / ' + q.count + ' (' + CFG.ITEMS[q.item].name + ')';
    if (q.type === 'visit') return '1-2 습지 방문 대기';
    return '';
  }
  function openQuests() {
    openModal('퀘스트');
    activePanel = 'quests';
    if (el.modalBox) el.modalBox.dataset.panel = 'quests';
    const st = Engine.getState();
    let html = '<div class="m-h">메인 퀘스트 <span class="m-tag warn">자동 진행</span></div>';
    CFG.MAIN_QUESTS.forEach(function (q, i) {
      const done = st.quests.mainDone[i], cur = st.quests.main === i;
      const cls = done ? 'done' : cur ? 'cur' : '';
      const rw = CFG.rewardText(q.reward);
      html += '<div class="m-quest-item ' + cls + '"><b>' + (i + 1) + '. ' + q.title + '</b>' + (done ? ' <span class="m-tag on">완료</span>' : cur ? ' <span class="m-tag warn">진행 중</span>' : ' <span class="m-tag off">잠금</span>') +
        '<div class="q-desc">' + q.desc + '</div>' + (cur ? '<div class="q-prog">▶ ' + mainProgressText(i, st) + '</div>' : '') +
        (rw ? '<div class="q-reward">보상: ' + rw + (done ? ' <span class="q-done">(수령 완료)</span>' : '') + '</div>' : '') + '</div>';
    });
    if (st.quests.main >= CFG.MAIN_QUESTS.length) html += '<div class="m-note">지역 1 메인 퀘스트를 모두 완료했습니다! 다음 지역은 준비 중입니다.</div>';
    html += '<div class="m-sec"><div class="m-h">서브 퀘스트 <span class="m-tag">NPC 수령·보고</span></div>';
    CFG.SUB_QUESTS.forEach(function (q) {
      const status = st.quests.subs[q.id];
      const cls = status === 'done' ? 'done' : status === 'ready' ? 'cur' : '';
      const tag = status === 'done' ? '<span class="m-tag on">완료</span>' : status === 'ready' ? '<span class="m-tag warn">보고 가능</span>' : status === 'active' ? '<span class="m-tag warn">진행 중</span>' : status === 'available' ? '<span class="m-tag">수령 가능</span>' : '<span class="m-tag off">잠금</span>';
      html += '<div class="m-quest-item ' + cls + '"><b>' + q.title + '</b> ' + tag + ' <span class="m-note">(' + W.NPCS[q.npc].name + ')</span><div class="q-desc">' + q.desc + '</div><div class="q-prog">' + subProgressText(q, st) + '</div><div class="q-reward">보상: ' + q.reward + ' G</div></div>';
    });
    html += '</div>';
    el.modalBody.innerHTML = html;
  }

  /* ============================================================
   * 브론의 대장간 (12.28 개편) — [강화] [강화석] 2탭 · 화면 스택
   * ============================================================ */
  function nearBlacksmith() {
    if (forgeNearOverride) return true;
    const st = Engine.getState();
    if (!st || st.player.map !== 'town') return false;
    return Math.abs(Engine.P.x - W.NPCS.blacksmith.x) < 52;
  }
  function uiIco(kind) {
    return '<img class="ui-ico" src="' + Render.uiIconURL(kind) + '" alt="">';
  }
  function openEnhance(tab) {
    openForge({ tab: tab === 'stone' ? 'stone' : 'enhance', near: true });
  }
  function openForge(opts) {
    opts = opts || {};
    clearEnhTimers();
    openModal('브론의 대장간');
    shopCtx = { npcId: 'blacksmith', kind: 'forge' };
    forgeTab = opts.tab === 'stone' ? 'stone' : 'enhance';
    forgeScreen = 'root'; forgeType = 'weapon';
    forgeNearOverride = !!opts.near;
    enhSelUid = null; enhSelStone = null; enhProtect = false;
    enhLog = { text: '', cls: '' }; enhAnim = null; enhBusy = false;
    exchangeOpen = {};
    resetSynthSel();
    buildForge();
  }
  function enhFxSpans(kind, n, seed) {
    let out = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + seed;
      const dist = (kind === 'spark' ? 3.4 : kind === 'shard' ? 4.6 : kind === 'smoke' ? 2.4 : 2.6) + (i % 3) * 0.55;
      const dx = (Math.cos(a) * dist).toFixed(2) + 'em';
      const dy = (Math.sin(a) * dist - (kind === 'smoke' ? 1.8 : 0.7)).toFixed(2) + 'em';
      const rot = (((i * 67) % 360) - 180) + 'deg';
      const delay = ((i % 4) * 0.04).toFixed(2) + 's';
      out += '<i style="--dx:' + dx + ';--dy:' + dy + ';--rot:' + rot + ';--d:' + delay + '"></i>';
    }
    return out;
  }
  function weaponPickHTML(w, st) {
    const def = CFG.WEAPONS[w.defId];
    const on = enhSelUid === w.uid;
    const eq = st.player.equippedUid === w.uid;
    return '<button type="button" class="enh-pick' + (on ? ' on' : '') + '" data-pick="' + w.uid + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      '<img class="enh-pick-ico" src="' + Render.iconURL('stick') + '" alt="">' +
      '<span class="enh-pick-main"><span class="enh-pick-name">' + esc(Engine.weaponDisplay(w)) + (eq ? ' <em class="enh-eq">장착 중</em>' : '') + '</span>' +
      '<span class="enh-pick-sub">' + esc(def.grade) + (def.stars ? ' ' + '★'.repeat(def.stars) : '') + ' · 공격력 +' + Engine.weaponAtkDisplay(w) + '</span></span>' +
      '</button>';
  }
  /* 장비 정렬 — 장착 장비는 항상 최상단, 나머지는 선택한 기준(레어도 · 강화도 · 최신 획득) */
  function sortedWeapons(list, mode) {
    const arr = list.slice();
    const stars = function (w) { return CFG.weaponStars(CFG.WEAPONS[w.defId]); };
    if (mode === 'rarity') arr.sort(function (a, b) { return (stars(b) - stars(a)) || (b.enh - a.enh) || (b.uid - a.uid); });
    else if (mode === 'enhance') arr.sort(function (a, b) { return (b.enh - a.enh) || (b.uid - a.uid); });
    else arr.sort(function (a, b) { return b.uid - a.uid; });
    return arr;
  }
  /* [강화] 탭 최상위 화면 — 검(무기 강화) · 흉갑(방어구 강화) 정사각형 픽셀 아이콘 버튼 */
  function buildEnhanceRootHTML() {
    let html = '<div class="forge-types forge-types-root">' +
      '<button type="button" class="forge-type forge-type-big" data-forge-type="weapon" id="forge-type-weapon">' + uiIco('sword') + '<span>무기 강화</span></button>' +
      '<button type="button" class="forge-type forge-type-big" data-forge-type="armor" id="forge-type-armor">' + uiIco('armor') + '<span>방어구 강화</span></button>' +
      '</div>';
    if (forgeType === 'armor') html += '<div class="forge-soon" id="forge-armor-soon"><b>방어구 강화는 준비 중입니다.</b></div>';
    return html;
  }
  function buildForgeWeaponSelect(st) {
    const eq = Engine.equippedWeapon();
    const others = st.weapons.filter(function (w) { return !eq || w.uid !== eq.uid; });
    const sorted = sortedWeapons(others, forgeSort);
    let html = '<div class="m-h">무기를 선택해주세요</div>';
    html += '<div class="forge-sorts" id="forge-sorts"><span class="fs-label">정렬</span>' +
      [['rarity', '레어도 순'], ['enhance', '강화도 순'], ['recent', '최신 획득 순']].map(function (x) {
        return '<button type="button" class="fs-btn' + (forgeSort === x[0] ? ' on' : '') + '" data-sort="' + x[0] + '" aria-pressed="' + (forgeSort === x[0] ? 'true' : 'false') + '">' + x[1] + '</button>';
      }).join('') + '</div>';
    html += '<div class="enh-picks" id="forge-weapon-list">';
    if (eq) html += weaponPickHTML(eq, st);
    html += sorted.map(function (w) { return weaponPickHTML(w, st); }).join('');
    html += '</div>';
    html += '<div class="enh2-actions"><button type="button" class="pix-btn primary" id="btn-pick-go" ' + (enhSelUid == null ? 'disabled' : '') + '>강화하기</button></div>';
    return html;
  }
  function buildEnhanceStep2(st, near) {
    let w = st.weapons.find(function (x) { return x.uid === enhSelUid; });
    const anim = enhAnim && enhAnim.phase ? enhAnim.phase : 'idle';
    // 파괴된 무기는 엔진에서 이미 사라졌지만, 파괴 연출이 끝날 때까지는 저장해 둔 정보로 화면을 그린다
    const snap = (!w && enhAnim && enhAnim.snap) ? enhAnim.snap : null;
    if (!w && !snap) { forgeScreen = 'weaponSelect'; return buildForgeWeaponSelect(st); }
    const def = CFG.WEAPONS[w ? w.defId : snap.defId];
    // 연출 중에는 시도 직전 강화 단계를 그대로 보여 준다
    const enhBefore = (anim !== 'idle' && enhAnim.snap) ? enhAnim.snap.enh : (w ? w.enh : snap.enh);
    const dispName = def.name + (enhBefore > 0 ? ' +' + enhBefore : '');
    const m = CFG.weaponStars(def);
    const n = enhBefore + 1;
    const cost = CFG.Enhance.stoneCost(n, def.coeff != null ? def.coeff : CFG.PROVISIONAL.STICK_ENHANCE_COEFF);
    const keys = Object.keys(CFG.STONES).filter(function (k) { return CFG.STONES[k].stars === m; });
    if (!enhSelStone || !CFG.STONES[enhSelStone] || CFG.STONES[enhSelStone].stars !== m) enhSelStone = keys[0] || null;
    const selKey = enhSelStone, sel = selKey ? CFG.STONES[selKey] : null;
    const ownedRaw = selKey ? (st.stones[selKey] || 0) : 0;
    const owned = anim !== 'idle' ? ownedRaw + cost : ownedRaw;
    const ps = CFG.Enhance.successRate(n), pf = CFG.Enhance.failRate(n), pd = CFG.Enhance.destroyRate(n);
    // 12.28 최종: 등급별 무기 파괴 방지권 — 파괴 판정(확률>0, +6 이상)일 때만 노출.
    //   need = +6~+10 1장 · +11~+15 2장 · +16~+20 3장, 실제 파괴 판정 시에만 적용 가능한 가장 낮은 등급부터 need장 소모
    const canDestroy = pd > 0;
    const protNeed = CFG.PROTECT.need(n);
    const resAdd = (anim !== 'idle' && enhAnim && enhAnim.res && enhAnim.res.protected) ? (enhAnim.res.protectUsed || protNeed) : 0;
    const protCount = CFG.PROTECT.countApplicable(st.items, m) + resAdd;
    const hasProtect = protCount >= protNeed;
    const useProtect = canDestroy && enhProtect;
    const busy = enhBusy;
    const canDo = near && !busy && !!w && !!sel && sel.stars === m && ownedRaw >= cost && (!useProtect || hasProtect);
    let html = '<div class="enh2" data-step="enhance" data-anim="' + anim + '">';
    html += '<div class="enh2-head"><button type="button" class="pix-btn small" id="enh2-back" ' + (busy ? 'disabled' : '') + '>← 무기 선택</button>' +
      '<span class="enh2-target">' + esc(dispName) + ' 강화</span><span class="enh2-grade">' + esc(def.grade) + (def.stars ? ' ' + '★'.repeat(def.stars) : '') + '</span></div>';
    html += '<div class="enh2-stage' + (anim !== 'idle' ? ' anim-' + anim : '') + '" id="enh-stage" data-anim="' + anim + '">' +
      '<div class="enh2-fx" aria-hidden="true"></div>' +
      '<img class="enh2-weapon" src="' + Render.iconURL('stick') + '" alt="">' +
      '<div class="enh2-hammer" aria-hidden="true"></div>' +
      '<div class="enh2-sparks" aria-hidden="true">' + enhFxSpans('spark', 9, 0.3) + '</div>' +
      '<div class="enh2-smoke" aria-hidden="true">' + enhFxSpans('smoke', 6, 0.9) + '</div>' +
      '<div class="enh2-shards" aria-hidden="true">' + enhFxSpans('shard', 10, 0.5) + '</div>' +
      '<div class="enh2-shield" aria-hidden="true"></div>' +
      '</div>';
    const bannerTxt = busy && anim === 'attempt' ? '강화 중…' : (enhLog.text || '');
    if (bannerTxt) html += '<div class="enh2-banner m-log ' + (enhLog.cls || '') + '" id="enh-banner">' + esc(bannerTxt) + '</div>';
    html += '<div class="m-enhgrid"><div class="m-enhcell ok"><small>성공 확률</small><b>' + fprob(ps) + '%</b></div>' +
      '<div class="m-enhcell fail"><small>실패 확률</small><b>' + fprob(pf) + '%</b></div>' +
      '<div class="m-enhcell dest"><small>파괴 확률</small><b>' + fprob(pd) + '%</b></div></div>';
    // 현재 효과 → 강화 효과 (ATK +5 → ATK +6 (+1)) — 기존 강화 공식 그대로 · 라운드 12: 표시 1자리 내림
    const curAtk = CFG.Fmt.num(CFG.Enhance.weaponAtk(def.atk, enhBefore));
    const nextAtk = CFG.Fmt.num(CFG.Enhance.weaponAtk(def.atk, n));
    const diffAtk = CFG.Fmt.num(def.atk * (CFG.Enhance.atkPct(n) - CFG.Enhance.atkPct(enhBefore)) / 100);
    html += '<div class="enh2-ecmp" id="enh2-effect">' +
      '<div class="enh2-ecell cur"><small>현재 효과</small><b>ATK +' + curAtk + '</b></div>' +
      '<div class="enh2-ecell next"><small>강화 효과</small><b>ATK +' + nextAtk + ' <span class="enh2-ediff">(+' + diffAtk + ')</span></b></div>' +
      '</div>';
    // 강화 재료 — 강화석: 같은 별 수(1:1)만 사용 가능 — 다른 별은 '등급 불일치'로 비활성
    html += '<div class="enh2-mat-h">강화 재료</div>';
    html += '<div class="enh2-stones">';
    CFG.STONE_ORDER.forEach(function (k) {
      const it = CFG.STONES[k];
      const match = it.stars === m;
      const on = match && k === selKey;
      const haveShown = (st.stones[k] || 0) + (anim !== 'idle' && on ? cost : 0);
      html += '<button type="button" class="enh2-stone-btn' + (on ? ' on' : '') + (match ? '' : ' off') + '" data-enh-stone="' + k + '"' + (match && !busy ? '' : ' disabled') + ' aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<img src="' + Render.iconURL(k) + '" alt="">' +
        '<span class="enh2-sb-stars">' + stoneStars(k) + '</span>' +
        '<span class="enh2-sb-tag">' + (match ? (haveShown >= cost ? '사용 가능' : '부족') : '등급 불일치') + '</span></button>';
    });
    html += '</div>';
    if (sel) {
      html += '<div class="enh2-line' + (owned >= cost ? '' : ' lack') + '" id="enh2-stone"><img class="enh-stone-ico" src="' + Render.iconURL(selKey) + '" alt="">' +
        '<span class="enh2-stone-name">' + esc(sel.name) + ' <span class="stars-inline">' + stoneStars(selKey) + '</span></span>' +
        '<span class="enh2-stone-have">보유 ' + owned + '개 / 필요 ' + cost + '개</span></div>';
    }
    if (canDestroy) {
      const lackCheck = useProtect && !hasProtect;
      const protStatus = (useProtect && hasProtect) ? ('소모 예정: ' + protNeed + '장') : ('보유 ' + protCount + '장 · 필요 ' + protNeed + '장');
      const lackMsg = protCount === 0 ? '사용할 수 있는 파괴 방지권이 없습니다.' : ('적용 가능한 방지권이 부족합니다. (보유 ' + protCount + '장 / 필요 ' + protNeed + '장)');
      html += '<div class="enh2-protect-box" id="enh2-protect-box">' +
        '<div class="enh2-prot-head"><span class="enh2-p-label">무기 파괴 방지권</span><span class="enh2-prot-pick" id="enh2-prot-pick">' + protStatus + '</span></div>' +
        '<label class="enh2-protect' + (lackCheck ? ' lack' : '') + (busy ? ' busy' : '') + '" id="enh2-protect"><input type="checkbox" id="enh-protect" ' + (useProtect ? 'checked' : '') + (busy ? ' disabled' : '') + '>' +
        '<span class="enh2-p-label">파괴 방지권 사용</span><span class="enh2-protect-info">' + protStatus + '</span></label>';
      if (lackCheck) {
        html += '<div class="enh2-prot-note lack" id="enh2-prot-note">' + lackMsg + ' 체크를 해제하면 방지권 없이 강화할 수 있어요.</div>';
      } else if (useProtect && hasProtect) {
        html += '<div class="enh2-prot-note" id="enh2-prot-note">파괴 판정 시 무기 파괴 방지권 ' + protNeed + '장 소모 (성공·실패 시 미소모)</div>';
      } else if (!hasProtect) {
        html += '<div class="enh2-prot-note" id="enh2-prot-note">' + lackMsg + '</div>';
      }
      html += '</div>';
    }
    html += '<div class="enh2-actions"><button type="button" class="pix-btn primary" id="btn-do-enhance" ' + (canDo ? '' : 'disabled') + '>' + (busy && anim === 'attempt' ? '강화 중…' : '강화하기') + '</button></div>';
    html += '</div>';
    return html;
  }

  /* ---------- 강화석 [강화석] 탭 메뉴 / 교환 / 분해 합성 ---------- */
  function buildStoneMenuHTML() {
    return '<div class="m-h">강화석</div>' +
      '<div class="stone-menu">' +
      '<button type="button" class="stone-menu-btn" data-stone-menu="exchange" id="stone-menu-exchange">' + uiIco('exchange') +
      '<b>교환</b></button>' +
      '<button type="button" class="stone-menu-btn" data-stone-menu="synth" id="stone-menu-synth">' + uiIco('synth') +
      '<b>분해 합성</b></button>' +
      '</div>';
  }
  function buildExchangeHTML(st) {
    const stages = CFG.PROVISIONAL.SHINY_STAGES || [];
    const need = CFG.PROVISIONAL.SHINY_EXCHANGE_INPUT || 1;
    let html = '<div class="forge-subhead"><button type="button" class="pix-btn small" id="forge-back">← 강화석</button><span class="m-h">강화석 교환</span></div>';
    stages.forEach(function (stage) {
      const open = !!exchangeOpen[stage.id];
      const total = stage.items.reduce(function (s, k) { return s + (st.items[k] || 0); }, 0);
      html += '<div class="ex-stage' + (open ? ' open' : '') + '" data-stage="' + stage.id + '">' +
        '<div class="ex-head" data-stage-toggle="' + stage.id + '" role="button" tabindex="0" aria-expanded="' + (open ? 'true' : 'false') + '">' +
        '<span class="ex-name">' + esc(stage.name) + '</span>' +
        '<button type="button" class="pix-btn small" data-stage-all="' + stage.id + '" ' + (total > 0 ? '' : 'disabled') + '>전부 교환</button>' +
        '<span class="ex-caret" aria-hidden="true">' + (open ? '▲' : '▼') + '</span></div>';
      if (open) {
        html += '<div class="ex-body">';
        (stage.rows || []).forEach(function (row) {
          const k = row.item, it = CFG.ITEMS[k], have = st.items[k] || 0, ex = CFG.PROVISIONAL.SHINY_EXCHANGE[k];
          html += '<div class="ex-row" data-ex-row="' + k + '">' +
            '<span class="ex-branch" aria-hidden="true">└</span>' + ico(k) +
            '<div class="ex-main"><div class="ex-top"><span class="ex-item-name">' + esc(it.name) + '</span> <span class="m-tag ' + (have > 0 ? 'on' : 'off') + '">×' + f2(have) + '</span><span class="ex-area">' + esc(row.area) + '</span></div>' +
            '<div class="ex-sub">교환 시 ' + esc(CFG.STONES[ex.stone].name) + ' <span class="stars-inline">' + stoneStars(ex.stone) + '</span> ' + f2(ex.qty) + '개로 교환</div></div>' +
            '<div class="ex-act"><button type="button" class="pix-btn" data-exch="' + k + '" ' + (have >= need ? '' : 'disabled') + '>교환</button></div></div>';
        });
        html += '</div>';
      }
      html += '</div>';
    });
    return html;
  }
  function synthToInfo(stone, op) {
    const order = CFG.STONE_ORDER, i = order.indexOf(stone);
    if (i < 0) return null;
    if (op === 'synth') { if (i >= order.length - 1) return null; return { to: order[i + 1], per: CFG.STONE_RULES.synthSame, out: CFG.STONE_RULES.synthOut }; }
    if (op === 'decomp') { if (i <= 0) return null; return { to: order[i - 1], per: CFG.STONE_RULES.decompSame, out: CFG.STONE_RULES.decompOut }; }
    return null;
  }
  // 2026-12-28 라운드 12: 분해 목표 등급 선택지 — ★1 ~ ★(원본-1) · 결과 배수 2^(원본-목표)
  function decompOptions(stone) { return stone ? Engine.decompTargets(stone) : []; }
  function resultValidFor(stone, op, to) {
    if (!stone || !op || !to) return false;
    const inf = synthToInfo(stone, op);
    if (!inf) return false;
    if (op === 'synth') return to === inf.to;
    return decompOptions(stone).some(function (o) { return o.key === to; });
  }
  function synthPreview(syn) {
    if (!syn.stone || !syn.count || !syn.op) return null;
    const info = synthToInfo(syn.stone, syn.op);
    if (!info) return null;
    let got, need, to;
    if (syn.op === 'synth') {
      need = Math.floor(syn.count / CFG.STONE_RULES.synthSame) * CFG.STONE_RULES.synthSame;
      got = need > 0 ? (need / CFG.STONE_RULES.synthSame) * CFG.STONE_RULES.synthOut : 0;
      to = info.to;
    } else {
      // 분해: 목표 등급(syn.to) 미선택 시 결과 칸 비어 있음 → 실제 개수는 목표 선택 후 확정
      const opts = decompOptions(syn.stone);
      const pick = syn.to ? opts.find(function (o) { return o.key === syn.to; }) : null;
      if (!pick) return { to: null, need: syn.count * CFG.STONE_RULES.decompSame, got: 0, options: opts };
      need = syn.count * CFG.STONE_RULES.decompSame;
      got = syn.count * pick.mult;
      to = pick.key;
    }
    return { to: to, need: need, got: got };
  }
  function buildSynthHTML(st) {
    const syn = synthSel;
    const order = CFG.STONE_ORDER;
    const complete = !!(syn.stone && syn.count && syn.op && syn.to);
    const prev = synthPreview(syn);
    const have = syn.stone ? (st.stones[syn.stone] || 0) : 0;
    const infoTo = (syn.stone && syn.op) ? synthToInfo(syn.stone, syn.op) : null;
    const resOk = !!(syn.to && syn.stone && syn.op && resultValidFor(syn.stone, syn.op, syn.to));
    let html = '<div class="forge-subhead"><button type="button" class="pix-btn small" id="forge-back">← 강화석</button><span class="m-h">분해 합성</span></div>';
    html += '<div class="synth-slots" id="synth-slots">';
    html += '<button type="button" class="synth-slot' + (syn.stone ? ' filled' : '') + '" data-slot="stone" id="synth-slot-stone"><small>강화석</small>' +
      (syn.stone ? '<span class="ss-fill"><img src="' + Render.iconURL(syn.stone) + '" alt=""><b>' + esc(CFG.STONES[syn.stone].name) + '</b><em class="stars-inline">' + stoneStars(syn.stone) + '</em></span>' : '<span class="ss-empty">선택</span>') + '</button>';
    html += '<button type="button" class="synth-slot' + (syn.count ? ' filled' : '') + '" data-slot="count" id="synth-slot-count"><small>개수</small>' +
      (syn.count ? '<span class="ss-fill"><b>' + f2(syn.count) + '개</b></span>' : '<span class="ss-empty">선택</span>') + '</button>';
    const opLabel = syn.op === 'synth' ? '합성' : syn.op === 'decomp' ? '분해' : null;
    html += '<button type="button" class="synth-slot' + (syn.op ? ' filled' : '') + '" data-slot="op" id="synth-slot-op"><small>분해/합성</small>' +
      (syn.op ? '<span class="ss-fill">' + uiIco(syn.op === 'synth' ? 'synth' : 'decomp') + '<b>' + opLabel + '</b></span>' : '<span class="ss-empty">선택</span>') + '</button>';
    html += '<span class="synth-arrow" aria-hidden="true">▶</span>';
    let resHtml = '<span class="ss-empty">선택</span>';
    if (resOk) {
      const got = (prev && prev.need > 0) ? prev.got : 0;
      resHtml = '<span class="ss-fill"><img src="' + Render.iconURL(syn.to) + '" alt=""><b>' + esc(CFG.STONES[syn.to].name) + '</b><em class="stars-inline">' + stoneStars(syn.to) + '</em>' + (got ? '<i class="ss-got">×' + f2(got) + '</i>' : '') + '</span>';
    }
    html += '<button type="button" class="synth-slot result' + (resOk ? ' filled' : '') + '" data-slot="result" id="synth-slot-result"><small>결과</small>' + resHtml + '</button>';
    html += '</div>';
    if (!complete) {
      html += '<div class="synth-warn" id="synth-incomplete">모든 칸을 채워주세요</div>';
    } else {
      const opName = syn.op === 'synth' ? '합성하기' : '분해하기';
      const valid = !!prev && prev.need > 0 && prev.need <= have && resOk;
      let why = '';
      if (!infoTo) why = '이 강화석으로는 선택한 작업을 할 수 없어요.';
      else if (syn.op === 'synth' && prev && prev.need <= 0) why = '합성하려면 같은 강화석이 3개 이상 필요해요.';
      else if (!resOk) why = '결과 등급을 선택해 주세요.';
      else if (prev && prev.need > have) why = '보유량이 부족해요 (' + CFG.STONES[syn.stone].name + ' ' + f2(prev.need) + '개 필요 / 보유 ' + f2(have) + '개).';
      html += '<div class="synth-exec-row"><button type="button" class="pix-btn primary" id="synth-exec" ' + (valid ? '' : 'disabled') + '>' + opName + '</button>' +
        (why ? '<span class="synth-why" id="synth-why">' + esc(why) + '</span>' : '') + '</div>';
    }
    if (syn.picker === 'stone') {
      html += '<div class="sp-overlay" id="synth-picker"><div class="sp-box"><div class="sp-title">강화석 선택</div><div class="sp-list">' +
        order.map(function (k) {
          const it = CFG.STONES[k], n = st.stones[k] || 0, on = syn.stone === k;
          return '<button type="button" class="sp-row' + (on ? ' on' : '') + '" data-spick-stone="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
            '<span class="sp-check" aria-hidden="true">' + (on ? '■' : '□') + '</span><img src="' + Render.iconURL(k) + '" alt="">' +
            '<span class="sp-name">' + esc(it.name) + ' <span class="stars-inline">' + stoneStars(k) + '</span></span><span class="sp-have">(x' + f2(n) + ')</span></button>';
        }).join('') +
        '</div><div class="sp-foot"><button type="button" class="pix-btn" id="synth-picker-close">닫기</button></div></div></div>';
    } else if (syn.picker === 'count') {
      const max = have;
      const noStone = !syn.stone;
      const noHave = max <= 0;
      const cur = syn.count || 1;
      html += '<div class="sp-overlay" id="synth-picker"><div class="sp-box sp-count"><div class="sp-title">개수 선택</div>' +
        (noStone ? '<div class="sp-empty-note">강화석을 먼저 선택해 주세요.</div>' : noHave ? '<div class="sp-empty-note">보유량이 0개라 개수를 정할 수 없어요.</div>' :
          '<div class="sp-count-view"><button type="button" class="pix-btn small" data-cnt="inc" ' + (cur >= max ? 'disabled' : '') + '>▲</button>' +
          '<b id="sp-count-val">' + f2(cur) + '개</b>' +
          '<button type="button" class="pix-btn small" data-cnt="dec" ' + (cur <= 1 ? 'disabled' : '') + '>▼</button></div>' +
          // 2026-12-28 23:34 요청: [+10] [+100] [Max] 버튼만 (누르면 현재 값에 추가·1~최대 클램프, 불가능하면 최대)
          '<div class="sp-count-quick">' +
          '<button type="button" class="pix-btn small" data-cnt="10" ' + (cur >= max ? 'disabled' : '') + '>+10</button>' +
          '<button type="button" class="pix-btn small" data-cnt="100" ' + (cur >= max ? 'disabled' : '') + '>+100</button>' +
          '<button type="button" class="pix-btn small" data-cnt="max">Max</button></div>' +
          '<div class="sp-hint">보유 ' + f2(max) + '개 · 최소 1개 ~ 최대 ' + f2(max) + '개</div>') +
        '<div class="sp-foot"><button type="button" class="pix-btn" id="synth-picker-close">닫기</button></div></div></div>';
    } else if (syn.picker === 'op') {
      const dOk = !syn.stone || !!synthToInfo(syn.stone, 'decomp');
      const sOk = !syn.stone || !!synthToInfo(syn.stone, 'synth');
      html += '<div class="sp-overlay" id="synth-picker"><div class="sp-box"><div class="sp-title">분해 / 합성 선택</div><div class="sp-ops">' +
        '<button type="button" class="sp-op' + (syn.op === 'decomp' ? ' on' : '') + '" data-spick-op="decomp" ' + (dOk ? '' : 'disabled') + '>' + uiIco('decomp') + '<b>분해</b></button>' +
        '<button type="button" class="sp-op' + (syn.op === 'synth' ? ' on' : '') + '" data-spick-op="synth" ' + (sOk ? '' : 'disabled') + '>' + uiIco('synth') + '<b>합성</b></button>' +
        '</div><div class="sp-foot"><button type="button" class="pix-btn" id="synth-picker-close">닫기</button></div></div></div>';
    } else if (syn.picker === 'result') {
      if (!infoTo) {
        html += '<div class="sp-overlay" id="synth-picker"><div class="sp-box"><div class="sp-title">결과 선택</div>' +
          '<div class="sp-empty-note">강화석과 분해/합성을 먼저 선택해 주세요.</div>' +
          '<div class="sp-foot"><button type="button" class="pix-btn" id="synth-picker-close">닫기</button></div></div></div>';
      } else {
        // 합성: 바로 위 등급 1개 · 분해: ★1 ~ ★(원본-1) 등급을 골라 분해 (라운드 12)
        const rows = syn.op === 'decomp'
          ? decompOptions(syn.stone).map(function (o) { return { key: o.key, mult: o.mult }; })
          : [{ key: infoTo.to, mult: CFG.STONE_RULES.synthOut }];
        html += '<div class="sp-overlay" id="synth-picker"><div class="sp-box"><div class="sp-title">결과 선택</div><div class="sp-list">' +
          rows.map(function (o) {
            const rk = o.key, rit = CFG.STONES[rk], rn = st.stones[rk] || 0, ron = syn.to === rk;
            const gain = syn.op === 'decomp' ? ('×' + f2((syn.count || 1) * o.mult)) : '';
            return '<button type="button" class="sp-row' + (ron ? ' on' : '') + '" data-spick-result="' + rk + '" aria-pressed="' + (ron ? 'true' : 'false') + '">' +
              '<span class="sp-check" aria-hidden="true">' + (ron ? '■' : '□') + '</span><img src="' + Render.iconURL(rk) + '" alt="">' +
              '<span class="sp-name">' + esc(rit.name) + ' <span class="stars-inline">' + stoneStars(rk) + '</span></span>' +
              (gain ? '<span class="sp-gain">' + gain + '</span>' : '') +
              '<span class="sp-have">(x' + f2(rn) + ')</span></button>';
          }).join('') +
          '</div><div class="sp-foot"><button type="button" class="pix-btn" id="synth-picker-close">닫기</button></div></div></div>';
      }
    }
    if (syn.result) {
      const r = syn.result;
      html += '<div class="sp-overlay" id="synth-result"><div class="sp-box sp-result-box">' +
        '<div class="sp-result-text" id="synth-result-text"><img src="' + Render.iconURL(r.to) + '" alt=""><b>' + esc(CFG.STONES[r.to].name) + ' ' + stoneStars(r.to) + ' (x' + f2(r.got) + ') 획득!</b></div>' +
        '<div class="sp-foot"><button type="button" class="pix-btn primary" id="synth-result-close">닫기</button></div></div></div>';
    }
    return html;
  }
  function buildForge() {
    if (!modalOpen) return;
    const st = Engine.getState();
    if (!st) return;
    let html = '<div class="m-tabs forge-tabs"><button type="button" class="m-tab ' + (forgeTab === 'enhance' ? 'on' : '') + '" data-tab="enhance">강화</button><button type="button" class="m-tab ' + (forgeTab === 'stone' ? 'on' : '') + '" data-tab="stone">강화석</button></div>';
    if (forgeTab === 'enhance') {
      if (forgeScreen === 'weaponSelect') {
        const near = nearBlacksmith();
        if (!near) html += '<div class="m-log bad" style="margin-bottom:.45em">브론에게 가까이 가야 강화할 수 있어요. (초록샘 마을 · 브론 곁)</div>';
        if (!st.weapons.length) {
          html += '<div class="m-note">강화할 무기가 없어요. 무기 상인에게서 막대기를 먼저 구매하세요.</div>';
        } else {
          html += buildForgeWeaponSelect(st);
        }
      } else if (forgeScreen === 'weaponEnhance') {
        const near = nearBlacksmith();
        if (!near) html += '<div class="m-log bad" style="margin-bottom:.45em">브론에게 가까이 가야 강화할 수 있어요. (초록샘 마을 · 브론 곁)</div>';
        html += buildEnhanceStep2(st, near);
      } else {
        html += buildEnhanceRootHTML();
      }
    } else if (forgeScreen === 'exchange') {
      html += buildExchangeHTML(st);
    } else if (forgeScreen === 'synth') {
      html += buildSynthHTML(st);
    } else {
      html += buildStoneMenuHTML(st);
    }
    html += '<div class="m-foot"><button type="button" class="pix-btn" id="shop-close-btn">닫기</button></div>';
    el.modalBody.innerHTML = html;
    bindForge();
  }
  function bindForge() {
    const st = Engine.getState();
    el.modalBody.querySelectorAll('.m-tab[data-tab]').forEach(function (b) {
      b.onclick = function () {
        if (enhBusy) return;
        forgeTab = b.dataset.tab;
        forgeScreen = 'root';
        if (forgeTab === 'enhance') { enhAnim = null; enhLog = { text: '', cls: '' }; }
        buildForge();
      };
    });
    el.modalBody.querySelectorAll('[data-forge-type]').forEach(function (b) {
      b.onclick = function () {
        if (enhBusy) return;
        forgeType = b.dataset.forgeType;
        if (forgeType === 'weapon') forgeScreen = 'weaponSelect';
        buildForge();
      };
    });
    el.modalBody.querySelectorAll('[data-sort]').forEach(function (b) {
      b.onclick = function () { forgeSort = b.dataset.sort; buildForge(); };
    });
    el.modalBody.querySelectorAll('[data-pick]').forEach(function (b) {
      b.onclick = function () {
        if (enhBusy) return;
        enhSelUid = +b.dataset.pick; enhSelStone = null; enhLog = { text: '', cls: '' };
        buildForge();
      };
    });
    const go = $('btn-pick-go');
    if (go) go.onclick = function () {
      if (enhSelUid == null) return;
      forgeScreen = 'weaponEnhance'; enhSelStone = null; enhAnim = null; enhLog = { text: '', cls: '' };
      buildForge();
    };
    const back = $('enh2-back');
    if (back) back.onclick = function () {
      if (enhBusy) return;
      forgeScreen = 'weaponSelect'; enhAnim = null; enhLog = { text: '', cls: '' };
      buildForge();
    };
    const pcb = $('enh-protect');
    if (pcb) pcb.onchange = function () {
      if (enhBusy) { pcb.checked = enhProtect; return; }
      enhProtect = !!pcb.checked; buildForge();
    };
    el.modalBody.querySelectorAll('[data-enh-stone]').forEach(function (b) {
      if (b.disabled) return;
      b.onclick = function () { enhSelStone = b.dataset.enhStone; buildForge(); };
    });
    const btn = $('btn-do-enhance');
    if (btn) btn.onclick = onEnhanceAttempt;
    // 강화석 메뉴
    el.modalBody.querySelectorAll('[data-stone-menu]').forEach(function (b) {
      b.onclick = function () {
        forgeScreen = b.dataset.stoneMenu === 'synth' ? 'synth' : 'exchange';
        resetSynthSel();
        buildForge();
      };
    });
    const fback = $('forge-back');
    if (fback) fback.onclick = function () { forgeScreen = 'root'; buildForge(); };
    // 교환 아코디언
    el.modalBody.querySelectorAll('[data-stage-toggle]').forEach(function (h) {
      h.onclick = function (e) {
        if (e.target && e.target.closest && e.target.closest('[data-stage-all]')) return;
        const id = h.dataset.stageToggle;
        exchangeOpen[id] = !exchangeOpen[id];
        buildForge();
      };
    });
    el.modalBody.querySelectorAll('[data-stage-all]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        if (b.disabled) return;
        withLock(function () {
          const r = Engine.exchangeShinyStage(b.dataset.stageAll);
          if (!r.ok) { toast('교환할 빛나는 전리품이 없어요.'); Audio.play('deny'); }
          buildForge();
        });
      };
    });
    el.modalBody.querySelectorAll('[data-exch]').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        withLock(function () {
          const r = Engine.exchangeShiny(b.dataset.exch);
          if (!r.ok) { toast('교환할 빛나는 전리품이 없어요.'); Audio.play('deny'); }
          buildForge();
        });
      };
    });
    // 분해 합성 4칸
    el.modalBody.querySelectorAll('.synth-slot[data-slot]').forEach(function (b) {
      b.onclick = function () {
        if (synthSel.result) return;
        const slot = b.dataset.slot;
        if (slot === 'stone') synthSel.picker = 'stone';
        else if (slot === 'count') {
          if (synthSel.stone && !synthSel.count) { const hv = st.stones[synthSel.stone] || 0; if (hv > 0) synthSel.count = 1; }
          synthSel.picker = 'count';
        } else if (slot === 'op') synthSel.picker = 'op';
        else if (slot === 'result') synthSel.picker = 'result';
        buildForge();
      };
    });
    const pclose = $('synth-picker-close');
    if (pclose) pclose.onclick = function () { synthSel.picker = null; buildForge(); };
    el.modalBody.querySelectorAll('[data-spick-stone]').forEach(function (b) {
      b.onclick = function () {
        const k = b.dataset.spickStone;
        synthSel.stone = k;
        const hv = st.stones[k] || 0;
        if (synthSel.count && synthSel.count > hv) synthSel.count = hv > 0 ? hv : null;
        if (synthSel.op && !synthToInfo(k, synthSel.op)) synthSel.op = null;
        if (synthSel.to && !resultValidFor(k, synthSel.op, synthSel.to)) synthSel.to = null;
        buildForge();
      };
    });
    el.modalBody.querySelectorAll('[data-cnt]').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        const max = synthSel.stone ? (st.stones[synthSel.stone] || 0) : 0;
        if (max <= 0) return;
        let cur = synthSel.count || 1;
        const act = b.dataset.cnt;
        // 2026-12-28 23:34: [+10] [+100] [Max] — 누르면 현재 값에 추가(1~최대 클램프, 넘치면 최대)
        if (act === 'inc') cur = Math.min(max, cur + 1);
        else if (act === 'dec') cur = Math.max(1, cur - 1);
        else if (act === 'max') cur = max;
        else cur = Math.min(max, Math.max(1, cur + (+act || 0)));
        synthSel.count = cur;
        buildForge();
      };
    });
    el.modalBody.querySelectorAll('[data-spick-op]').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        synthSel.op = b.dataset.spickOp;
        if (synthSel.to && !resultValidFor(synthSel.stone, synthSel.op, synthSel.to)) synthSel.to = null;
        synthSel.picker = null;
        buildForge();
      };
    });
    el.modalBody.querySelectorAll('[data-spick-result]').forEach(function (b) {
      b.onclick = function () { synthSel.to = b.dataset.spickResult; buildForge(); };
    });
    const ex = $('synth-exec');
    if (ex) ex.onclick = function () { if (!ex.disabled) onSynthExec(); };
    const rclose = $('synth-result-close');
    if (rclose) rclose.onclick = function () { resetSynthSel(); buildForge(); };
    const sclose = $('shop-close-btn');
    if (sclose) sclose.onclick = function () { onModalCloseRequest(); };
  }
  function onSynthExec() {
    withLock(function () {
      const syn = synthSel;
      if (!syn.stone || !syn.count || !syn.op || !syn.to) return;
      if (!resultValidFor(syn.stone, syn.op, syn.to)) return;
      const r = syn.op === 'synth' ? Engine.synthesizeStone(syn.stone, syn.count) : Engine.decomposeStone(syn.stone, syn.count, syn.to);
      if (!r.ok) {
        toast(r.reason === 'stones' ? '보유량이 부족해요.' : r.reason === 'count' ? '개수가 부족해요.' : '실행할 수 없어요.');
        Audio.play('deny'); buildForge(); return;
      }
      synthSel.result = { op: syn.op, to: r.to, got: r.got, used: r.used };
      synthSel.picker = null;
      buildForge();
    });
  }
  function onEnhanceAttempt() {
    if (enhBusy) return;
    if (!nearBlacksmith()) { enhLog = { text: '브론 곁에서만 강화할 수 있어요.', cls: 'bad' }; buildForge(); return; }
    const _st = Engine.getState();
    const _w = _st.weapons.find(function (x) { return x.uid === enhSelUid; });
    const _snap = _w ? { defId: _w.defId, enh: _w.enh } : null;
    const res = Engine.enhanceWeapon(enhSelUid, enhSelStone, { protect: enhProtect });
    if (!res.ok) {
      if (res.reason === 'stones') enhLog = { text: '강화석이 부족해요. (' + CFG.STONES[res.stone].name + ' ' + res.need + '개 필요)', cls: 'bad' };
      else if (res.reason === 'star') enhLog = { text: '이 무기와 같은 별 수의 강화석만 쓸 수 있어요.', cls: 'bad' };
      else if (res.reason === 'protect') enhLog = { text: res.message || '사용할 수 있는 파괴 방지권이 부족합니다.', cls: 'bad' };
      else if (res.reason === 'weapon') enhLog = { text: '강화할 무기가 없어요.', cls: 'bad' };
      else enhLog = { text: '강화할 수 없어요.', cls: 'bad' };
      buildForge(); return;
    }
    enhBusy = true;
    enhAnim = { phase: 'attempt', res: res, snap: _snap };
    enhLog = { text: '', cls: '' };
    buildForge();
    clearEnhTimers();
    // 1단계: 강화 시도 연출 (약 0.8초 — 망치 내려치기 · 빛 모으기 · 흔들림, 진행 중 클릭 차단)
    enhTimers.push(setTimeout(function () {
      if (!enhAnim || !enhAnim.res) return;
      const r2 = enhAnim.res;
      const nm = CFG.STONES[r2.stone].name;
      if (r2.result === 'success') {
        enhLog = { text: '강화에 성공했습니다! (+' + r2.n + ' · ' + nm + ' ' + r2.cost + '개 사용)', cls: 'ok' };
        toast('강화에 성공했습니다! +' + r2.n);
      } else if (r2.result === 'protected') {
        enhLog = { text: '파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다. (무기 파괴 방지권 ' + r2.protectUsed + '장 소비 · +' + (r2.n - 1) + ' 유지 · ' + nm + ' ' + r2.cost + '개 사용)', cls: 'protect' };
        toast('파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.');
      } else if (r2.result === 'destroy') {
        enhLog = { text: '무기가 파괴되었습니다… (' + nm + ' ' + r2.cost + '개 사용)', cls: 'bad' };
        toast('무기가 파괴되었습니다…');
      } else {
        enhLog = { text: '강화에 실패했습니다. (단계 유지 · ' + nm + ' ' + r2.cost + '개 사용)', cls: '' };
        toast('강화에 실패했습니다. 단계는 유지됩니다.');
      }
      enhAnim = { phase: r2.result, res: r2, snap: enhAnim.snap };
      buildForge();
      // 2단계: 결과별 연출이 끝나면 다시 조작 가능 (파괴된 무기는 선택 화면으로 복귀)
      enhTimers.push(setTimeout(function () {
        enhBusy = false; enhAnim = null;
        if (r2.result === 'destroy') { enhSelUid = null; forgeScreen = 'weaponSelect'; }
        buildForge();
      }, 1300));
    }, 800));
  }


  /* ============================================================
   * 공통 대화 시스템 (12.28) — 왼쪽 초상화 + 하단 대화창
   *  · 타이핑 효과 → 클릭/Space/Enter로 스킵 → 다음 대사
   *  · 대화창 우측 상단 [대화 로그] (진행 상태 유지 · 이벤트 전파 차단)
   * ============================================================ */
  function portraitURL(look) {
    if (portraitCache[look]) return portraitCache[look];
    const c = document.createElement('canvas'); c.width = 28; c.height = 40;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    global.SL.Art.drawNpc(x, look, 14, 36, 0);
    portraitCache[look] = c.toDataURL();
    return portraitCache[look];
  }
  function drawDialoguePortrait(look) {
    const c = el.dlgPortrait; if (!c) return;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, c.width, c.height);
    const off = document.createElement('canvas'); off.width = 28; off.height = 40;
    const ox = off.getContext('2d'); ox.imageSmoothingEnabled = false;
    global.SL.Art.drawNpc(ox, look, 14, 36, 0);
    x.drawImage(off, 0, 0, 28, 40, 0, 0, c.width, c.height);
  }
  function stopDlgTimer() {
    if (dlgTimer) { clearInterval(dlgTimer); dlgTimer = null; }
    if (dlg && dlg.timer) { clearInterval(dlg.timer); dlg.timer = null; }
  }
  function startDialogue(npcId, lines, onDone) {
    const npc = W.NPCS[npcId];
    if (!npc) return;
    stopDlgTimer();
    clearMoveInput();
    hideItemTip();
    dlg = {
      npcId: npcId, speaker: npc.name, look: npc.look,
      lines: (lines || []).map(function (t) { return typeof t === 'string' ? { speaker: npc.name, text: t } : t; }),
      idx: 0, shown: 0, full: false, timer: null,
      log: [], onDone: onDone || null, phase: 'lines', logOpen: false,
    };
    if (!el.dlgLayer) return;
    el.dlgLayer.classList.remove('hidden');
    el.dlgLogPanel.classList.add('hidden');
    el.dlgActions.classList.add('hidden');
    el.dlgActions.innerHTML = '';
    el.dlgBox.classList.remove('action-mode');
    drawDialoguePortrait(npc.look);
    beginDlgLine();
  }
  function beginDlgLine() {
    if (!dlg) return;
    const L = dlg.lines[dlg.idx];
    if (!L) { endDialogue(); return; }
    const last = dlg.log[dlg.log.length - 1];
    if (!last || last.i !== dlg.idx) dlg.log.push({ i: dlg.idx, speaker: L.speaker || dlg.speaker, text: L.text });
    el.dlgName.textContent = L.speaker || dlg.speaker;
    el.dlgText.textContent = '';
    el.dlgHint.classList.add('hidden');
    startDlgTyping();
  }
  function startDlgTyping() {
    if (!dlg) return;
    if (dlg.timer) { clearInterval(dlg.timer); dlg.timer = null; }
    const L = dlg.lines[dlg.idx];
    if (!L) return;
    dlg.shown = 0; dlg.full = false;
    const ms = CFG.PROVISIONAL.DIALOGUE_TYPE_MS || 26;
    dlg.timer = setInterval(function () {
      if (!dlg) { stopDlgTimer(); return; }
      const cur = dlg.lines[dlg.idx];
      if (!cur) { finishDlgTyping(); return; }
      dlg.shown++;
      el.dlgText.textContent = cur.text.slice(0, dlg.shown);
      if (dlg.shown >= cur.text.length) finishDlgTyping();
    }, ms);
  }
  function finishDlgTyping() {
    if (!dlg) return;
    const cur = dlg.lines[dlg.idx];
    if (dlg.timer) { clearInterval(dlg.timer); dlg.timer = null; }
    if (cur) { dlg.shown = cur.text.length; el.dlgText.textContent = cur.text; }
    dlg.full = true;
    if (dlg.phase !== 'action') el.dlgHint.classList.remove('hidden');
  }
  function dialogueAdvance() {
    if (!dlg || dlg.logOpen || dlg.phase === 'action') return;
    if (!dlg.full) { finishDlgTyping(); return; }
    if (dlg.idx + 1 < dlg.lines.length) {
      dlg.idx++;
      beginDlgLine();
      return;
    }
    const cb = dlg.onDone;
    dlg.onDone = null;
    if (cb) { cb(); return; }
    endDialogue();
  }
  function endDialogue() {
    stopDlgTimer();
    dlg = null;
    if (el.dlgLayer) el.dlgLayer.classList.add('hidden');
    if (el.dlgLogPanel) el.dlgLogPanel.classList.add('hidden');
    if (el.dlgActions) { el.dlgActions.classList.add('hidden'); el.dlgActions.innerHTML = ''; }
    if (el.dlgBox) el.dlgBox.classList.remove('action-mode');
    if (el.dlgText) el.dlgText.textContent = '';
    updateHud();
  }
  function onDialoguePointer(e) {
    if (!dlg) return;
    const t = e.target;
    if (t && t.closest && t.closest('#dialogue-log-btn, #dialogue-log-panel, #dialogue-actions, button')) return;
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    if (dlg.logOpen) return;
    dialogueAdvance();
  }
  function toggleDialogueLog() {
    if (!dlg) return;
    if (dlg.logOpen) closeDialogueLog(); else openDialogueLog();
  }
  function openDialogueLog() {
    if (!dlg) return;
    dlg.logOpen = true;
    el.dlgLogList.innerHTML = dlg.log.map(function (e) {
      return '<div class="dlog-row"><b>' + esc(e.speaker) + '</b><span>' + esc(e.text) + '</span></div>';
    }).join('');
    el.dlgLogPanel.classList.remove('hidden');
    el.dlgLogList.scrollTop = el.dlgLogList.scrollHeight;
    // 진행 상태(현재 대사 위치·타이핑)는 그대로 유지
  }
  function closeDialogueLog() {
    if (!dlg) return;
    dlg.logOpen = false;
    el.dlgLogPanel.classList.add('hidden');
  }
  function showDialogueActions(list) {
    if (!dlg) return;
    dlg.phase = 'action';
    el.dlgHint.classList.add('hidden');
    el.dlgBox.classList.add('action-mode');
    el.dlgActions.innerHTML = '';
    el.dlgActions.classList.remove('hidden');
    list.forEach(function (a) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pix-btn' + (a.primary ? ' primary' : '');
      if (a.id) b.id = a.id;
      b.textContent = a.label;
      b.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); });
      b.addEventListener('click', function (e) { e.stopPropagation(); if (a.act) a.act(); });
      el.dlgActions.appendChild(b);
    });
  }
  function startFarewell(npcId) {
    const npc = W.NPCS[npcId];
    if (!npc) return;
    startDialogue(npcId, [npc.bye || '안녕히 가세요!'], function () { endDialogue(); });
  }

  /* ---------- 경호원 (12.28): 칠흑빛 점액 1개 제출 → 다음 마을 입장 해금 ---------- */
  function openGuardDialogue() {
    const st = Engine.getState();
    if (!st) return;
    const unlocked = !!(st.flags.gateUnlocked || st.flags.pathOpen);
    if (unlocked) {
      startDialogue('guard', ['이미 자격을 확인했군. 통과하게.'], function () { endDialogue(); });
      return;
    }
    const have = st.items.slime_black || 0;
    const intro = ['잠깐. 이 앞은 아무나 들어갈 수 없네.', '모험가의 증표, 칠흑빛 점액을 가진 자만 통과할 수 있어.'];
    if (have < 1) {
      startDialogue('guard', intro.concat(['칠흑빛 점액이 없군. 준비가 되면 다시 오게.']), function () {
        showDialogueActions([{ id: 'guard-close-btn', label: '닫기', act: function () { endDialogue(); } }]);
      });
    } else {
      startDialogue('guard', intro.concat(['칠흑빛 점액 1개를 제출하겠는가? 제출하면 통과시켜 주지.']), function () {
        showDialogueActions([
          { id: 'guard-submit-btn', label: '제출하고 입장', primary: true, act: onGuardSubmit },
          { id: 'guard-cancel-btn', label: '취소', act: function () { startDialogue('guard', ['마음이 바뀌면 다시 오게.'], function () { endDialogue(); }); } },
        ]);
      });
    }
  }
  function onGuardSubmit() {
    withLock(function () {
      const r = Engine.submitGate();
      if (!r.ok) {
        toast('칠흑빛 점액이 부족해요. (1개 필요)'); Audio.play('deny');
        startDialogue('guard', ['칠흑빛 점액이 없군. 준비가 되면 다시 오게.'], function () { endDialogue(); });
        return;
      }
      startDialogue('guard', ['좋아, 통과하게.'], function () {
        endDialogue();
        toast('경호원이 길을 열어 주었습니다! 다음 지역은 준비 중입니다.');
      });
    });
  }

  /* ============================================================
   * NPC 대화 / 상점
   * ============================================================ */
  function openNpc(npcId) {
    const npc = W.NPCS[npcId];
    if (!npc) return;
    if (npc.role === 'quest') { openModal(npc.name); buildNpcDialog(npcId); return; }
    if (npc.role === 'guard') { openGuardDialogue(); return; }
    const lines = (npc.greet && npc.greet.length) ? npc.greet.slice() : (npc.lines ? npc.lines.slice(0, 1) : []);
    startDialogue(npcId, lines, function () {
      endDialogue();
      openShopScreen(npcId);
    });
  }
  function openShopScreen(npcId) {
    const npc = W.NPCS[npcId];
    if (!npc) return;
    if (npc.role === 'smith') { openForge({ near: true }); return; }
    openShop(npcId);
  }
  function buildNpcDialog(npcId) {
    const npc = W.NPCS[npcId];
    const st = Engine.getState();
    let body = '';
    if (npc.role === 'quest') {
      const q = Engine.npcSubQuest(npcId);
      if (!q) {
        body = '<div class="dlg-text">' + npc.lines[0] + '<br>지금은 부탁할 일이 없어요. 도와줘서 고마워요!</div><div class="dlg-btns"><button class="pix-btn" data-act="close">닫기</button></div>';
      } else {
        const status = st.quests.subs[q.id];
        if (status === 'available') {
          body = '<div class="dlg-text">' + npc.lines[0] + '<br><br>“' + q.desc + '”<br>보상: <b>' + f2(q.reward) + ' G</b></div>' +
            '<div class="dlg-btns"><button class="pix-btn primary" data-act="accept" data-q="' + q.id + '">퀘스트 수령</button><button class="pix-btn" data-act="close">닫기</button></div>';
        } else if (status === 'active') {
          body = '<div class="dlg-text">진행 중인 부탁이 있어요.<br><b>' + q.title + '</b> — ' + q.desc + '<br>▶ ' + subProgressText(q, st) + '</div><div class="dlg-btns"><button class="pix-btn" data-act="close">닫기</button></div>';
        } else if (status === 'ready') {
          body = '<div class="dlg-text">' + npc.lines[0] + '<br><br><b>' + q.title + '</b> — 목표를 달성했네요! 보고해 주세요.<br>보상: <b>' + f2(q.reward) + ' G</b></div>' +
            '<div class="dlg-btns"><button class="pix-btn primary" data-act="report" data-q="' + q.id + '">보고하기 (+' + f2(q.reward) + 'G)</button><button class="pix-btn" data-act="close">닫기</button></div>';
        } else {
          body = '<div class="dlg-text">' + npc.lines[0] + '</div><div class="dlg-btns"><button class="pix-btn" data-act="close">닫기</button></div>';
        }
      }
    }
    el.modalBody.innerHTML = '<div class="dlg"><img class="dlg-portrait" src="' + portraitURL(npc.look) + '" alt=""><div class="dlg-main"><div class="dlg-name">' + npc.name + '</div>' + body + '</div></div>';
    el.modalBody.querySelectorAll('[data-act="close"]').forEach(function (b) { b.onclick = closeModal; });
    const acc = el.modalBody.querySelector('[data-act="accept"]');
    if (acc) acc.onclick = function () { Engine.acceptSub(acc.dataset.q); buildNpcDialog(npcId); };
    const rep = el.modalBody.querySelector('[data-act="report"]');
    if (rep) rep.onclick = function () { Engine.reportSub(rep.dataset.q); buildNpcDialog(npcId); };
  }

  function shopTitleOf(npc) { return npc.shopTitle || (npc.name + '의 상점'); }
  function openShop(npcId) {
    const npc = W.NPCS[npcId];
    if (!npc) return;
    openModal(shopTitleOf(npc));
    shopCtx = { npcId: npcId, kind: 'shop' };
    buildShop(npcId);
  }
  function buildShop(npcId) {
    const st = Engine.getState();
    let html = '<div class="m-gold">보유 골드 : <b>' + f2(st.player.gold) + ' G</b></div>';
    if (npcId === 'weapon_merchant') {
      const price = CFG.PROVISIONAL.STICK_PRICE;
      const pk = CFG.PROTECT_KEY;
      const pr = CFG.ITEMS[pk], pprice = pr.price, phave = st.items[pk] || 0;
      html += '<div class="m-row">' + ico('stick') + '<div class="m-main"><div class="m-name">막대기<span class="m-tag">COMMON ★</span></div><div class="m-sub">공격력 +5 · 고유 스킬 「메가 스매시」</div></div>' +
        '<div class="m-act"><span class="m-price">' + f2(price) + ' G</span><button type="button" class="pix-btn primary" data-buy="stick" ' + (st.player.gold >= price ? '' : 'disabled') + '>구매</button></div></div>' +
        '<div class="m-row">' + ico(pk) + '<div class="m-main"><div class="m-name">' + esc(pr.name) + '<span class="m-tag">무기 파괴 방지권</span><span class="m-tag on">보유 ' + f2(phave) + '개</span></div><div class="m-sub">' + esc(pr.appliesText) + ' · +6~+10 1장 · +11~+15 2장 · +16~+20 3장</div></div>' +
        '<div class="m-act"><span class="m-price">' + f2(pprice) + ' G</span><button type="button" class="pix-btn primary" data-buy="protect" ' + (st.player.gold >= pprice ? '' : 'disabled') + '>구매</button></div></div>';
    } else if (npcId === 'potion_merchant') {
      const price = CFG.POTION.price;
      html += '<div class="m-row">' + ico('potion') + '<div class="m-main"><div class="m-name">' + esc(CFG.POTION.name) + '<span class="m-tag on">보유 ' + f2(st.player.potions) + '개</span></div><div class="m-sub">최대 HP의 ' + f2(CFG.POTION.healPct * 100) + '% 회복 · 쿨타임 ' + CFG.POTION.cooldown + '초</div></div>' +
        '<div class="m-act"><span class="m-price">' + f2(price) + ' G</span><button type="button" class="pix-btn primary" data-buy="potion" ' + (st.player.gold < price ? 'disabled' : '') + '>구매</button></div></div>';
    } else if (npcId === 'loot_merchant') {
      LOOT_ORDER.forEach(function (k) {
        const it = CFG.ITEMS[k];
        const have = st.items[k] || 0;
        const sellable = Engine.itemSellable(k);
        let sub = '개당 ' + f2(it.price) + ' G' + (it.shiny === true ? ' (×10)' : '');
        html += '<div class="m-row" data-loot-row="' + k + '">' + ico(k) + '<div class="m-main"><div class="m-name">' + it.name + '<span class="m-tag ' + (have > 0 ? 'on' : 'off') + '">×' + f2(have) + '</span></div><div class="m-sub">' + sub + '</div></div>' +
          '<div class="m-act"><button type="button" class="pix-btn" data-sell="' + k + '" data-qty="1" ' + (sellable > 0 ? '' : 'disabled') + '>1개</button>' +
          '<button type="button" class="pix-btn" data-sell="' + k + '" data-qty="all" ' + (sellable > 0 ? '' : 'disabled') + '>전부(' + f2(sellable) + ')</button></div></div>';
      });
    }
    html += '<div class="m-foot"><button type="button" class="pix-btn" id="shop-close-btn">닫기</button></div>';
    el.modalBody.innerHTML = html;
    el.modalBody.querySelectorAll('[data-buy]').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        withLock(function () {
          let r;
          if (b.dataset.buy === 'stick') r = Engine.buyStick();
          else if (b.dataset.buy === 'protect') r = Engine.buyProtect();
          else r = Engine.buyPotion();
          if (!r.ok) {
            if (r.reason === 'gold') toast('골드가 부족해요. (' + f2(r.need) + ' G 필요)');
            Audio.play('deny');
          }
          buildShop(npcId);
        });
      };
    });
    el.modalBody.querySelectorAll('[data-sell]').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        withLock(function () {
          const k = b.dataset.sell;
          const qty = b.dataset.qty === 'all' ? null : 1;
          const r = Engine.sellItem(k, qty);
          if (r.ok) toast(CFG.ITEMS[k].name + ' ' + f2(r.qty) + '개 판매 → +' + f2(r.gold) + ' G');
          else { toast('판매할 아이템이 없어요.'); Audio.play('deny'); }
          buildShop(npcId);
        });
      };
    });
    const sclose = $('shop-close-btn');
    if (sclose) sclose.onclick = function () { onModalCloseRequest(); };
  }


  /* ============================================================
   * 스킬 슬롯 (우측 하단 · 평타 / 무기 스킬 · 시계형 쿨타임)
   * ============================================================ */
  let slotAttack = null, slotSkill = null;
  function initSkillSlots() {
    const a = $('slot-attack'), s = $('slot-skill');
    if (!a || !s) return;
    const ai = a.querySelector('.skill-img'), si = s.querySelector('.skill-img');
    if (ai) ai.src = Render.skillIconURL('attack');
    if (si) si.src = Render.skillIconURL('skill');
    const bind = function (btn, fn) {
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (screen !== 'game' || modalOpen) return;
        fn();
      });
    };
    bind(a, function () { Engine.attack(); });
    bind(s, function () { if (!Engine.equippedWeapon()) return; Engine.skill(); });
    slotAttack = { btn: a, ov: a.querySelector('.cd-overlay'), tx: a.querySelector('.cd-text') };
    slotSkill = { btn: s, ov: s.querySelector('.cd-overlay'), tx: s.querySelector('.cd-text') };
  }
  function setSkillSlotEmpty(o, empty) {
    if (!o || !o.btn) return;
    if (empty) {
      if (!o.btn.classList.contains('empty')) o.btn.classList.add('empty');
      o.btn.setAttribute('aria-disabled', 'true');
    } else {
      if (o.btn.classList.contains('empty')) o.btn.classList.remove('empty');
      o.btn.removeAttribute('aria-disabled');
    }
  }
  function paintCooldown(o, cd, max) {
    if (!o || !o.btn) return;
    if (cd > 0.04 && max > 0) {
      const frac = Math.max(0, Math.min(1, cd / max));
      const bright = ((1 - frac) * 360).toFixed(1);
      if (o.ov.style.display !== 'block') o.ov.style.display = 'block';
      o.ov.style.background = 'conic-gradient(rgba(10,8,18,0.06) 0deg ' + bright + 'deg, rgba(10,8,18,0.86) ' + bright + 'deg 360deg)';
      if (o.tx.style.display !== 'flex') o.tx.style.display = 'flex';
      o.tx.textContent = cd > 0.04 ? cd.toFixed(1) : '';
      o.btn.classList.add('cooling');
    } else {
      if (o.ov.style.display !== 'none') o.ov.style.display = 'none';
      if (o.tx.style.display !== 'none') o.tx.style.display = 'none';
      o.btn.classList.remove('cooling');
    }
  }
  function updateSkillSlots() {
    const st = Engine.getState(); if (!st) return;
    const s = Engine.playerStats();
    const atkMax = 1 / Math.max(0.1, s.atkSpeed);
    const w = Engine.equippedWeapon();
    paintCooldown(slotAttack, Engine.P.attackCd, atkMax);
    if (!w) {
      // 맨손: 무기 스킬 슬롯은 빈칸 (아이콘·배지·쿨타임 없음)
      setSkillSlotEmpty(slotSkill, true);
      paintCooldown(slotSkill, 0, 0);
      return;
    }
    setSkillSlotEmpty(slotSkill, false);
    const sk = CFG.SKILLS[CFG.WEAPONS[w.defId].skill];
    const skMax = sk ? sk.cooldown : 3;
    paintCooldown(slotSkill, Engine.P.skillCd, skMax);
  }

  /* ============================================================
   * 중앙 하단 단축키 슬롯 (1·2·3) — 좌상단 숫자 · 가운데 아이콘 · 우하단 xN
   * ============================================================ */
  function quickItemName(id) {
    if (id === 'potion') return CFG.POTION.name;
    if (CFG.STONES[id]) return CFG.STONES[id].name;
    if (CFG.ITEMS[id]) return CFG.ITEMS[id].name;
    return '';
  }
  function updateQuickSlots() {
    const st = Engine.getState(); if (!st) return;
    const qs = st.quickSlots || [];
    document.querySelectorAll('#quick-slots .quick-slot').forEach(function (b) {
      const i = +b.dataset.qidx, id = qs[i] || null;
      const img = b.querySelector('.quick-img'), cnt = b.querySelector('.quick-count');
      if (!b.__cd) b.__cd = { btn: b, ov: b.querySelector('.cd-overlay'), tx: b.querySelector('.cd-text') };
      if (!id) {
        if (!b.classList.contains('empty')) b.classList.add('empty');
        b.classList.remove('zero'); b.removeAttribute('data-item');
        if (img.style.display !== 'none') img.style.display = 'none';
        if (img.getAttribute('src')) img.removeAttribute('src');
        if (cnt.textContent !== '') cnt.textContent = '';
        if (cnt.style.display !== 'none') cnt.style.display = 'none';
        paintCooldown(b.__cd, 0, 0);
        return;
      }
      const n = Engine.quickSlotCount(id);
      if (b.classList.contains('empty')) b.classList.remove('empty');
      if (b.dataset.item !== id) b.dataset.item = id;
      const src = Render.iconURL(id);
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      if (img.style.display !== 'block') img.style.display = 'block';
      const txt = 'x' + n;
      if (cnt.textContent !== txt) cnt.textContent = txt;
      if (cnt.style.display !== 'block') cnt.style.display = 'block';
      b.classList.toggle('zero', n <= 0);
      b.setAttribute('aria-label', '단축키 ' + (i + 1) + ' ' + quickItemName(id) + ' x' + n);
      // 물약이 등록된 단축키 슬롯: 시계형 쿨타임 + 중앙 남은 초
      if (id === 'potion') paintCooldown(b.__cd, Engine.P.potionCd, CFG.POTION.cooldown);
      else paintCooldown(b.__cd, 0, 0);
    });
  }

  /* ============================================================
   * 좌측 하단 소통창
   * ============================================================ */
  let chat = {};
  let chatSeen = {}, chatFirstSnap = true;
  let chatCollapsed = false;
  function initChat() {
    chat.panel = $('chat-panel'); chat.log = $('chat-log'); chat.form = $('chat-form');
    chat.input = $('chat-input'); chat.toggle = $('chat-toggle'); chat.status = $('chat-status');
    if (!chat.panel) return;
    let saved = null;
    try { saved = localStorage.getItem('slime_rpg_chat_collapsed'); } catch (e) {}
    chatCollapsed = saved === null ? (window.innerWidth <= 760) : saved === '1';
    applyChatCollapsed();
    chat.toggle.addEventListener('click', toggleChat);
    chat.input.addEventListener('focus', function () { clearMoveInput(); });
    chat.form.addEventListener('submit', function (e) { e.preventDefault(); sendChatInput(); });
    updateChatStatus(Net ? Net.status() : 'guest');
  }
  function applyChatCollapsed() {
    if (!chat.panel) return;
    chat.panel.classList.toggle('collapsed', chatCollapsed);
    if (chat.toggle) chat.toggle.textContent = chatCollapsed ? '펼치기' : '접기';
  }
  /* 2026-12-28 7차: Tab 키와 「접기/펼치기」 버튼이 같은 상태(chatCollapsed)를 공유 */
  function toggleChat() {
    if (!chat.panel) return;
    chatCollapsed = !chatCollapsed;
    try { localStorage.setItem('slime_rpg_chat_collapsed', chatCollapsed ? '1' : '0'); } catch (e) {}
    applyChatCollapsed();
  }
  /* 소통창 표시 규칙 (2026-12-28 6차): 플레이어 채팅(me/other) + 특정 공지(notice)만.
   * 기존 시스템 안내(sys)는 소통창에 남기지 않는다 (토스트로만). */
  function chatPush(kind, name, text) {
    if (!chat.log) return;
    if (kind !== 'me' && kind !== 'other' && kind !== 'notice') return;
    const line = document.createElement('div');
    line.className = 'chat-line ' + kind;
    if (kind === 'notice') {
      line.textContent = '📢 ' + text;
    } else {
      const nm = document.createElement('b'); nm.className = 'chat-name'; nm.textContent = name + ': ';
      const tx = document.createElement('span'); tx.textContent = text;
      line.appendChild(nm); line.appendChild(tx);
    }
    chat.log.appendChild(line);
    while (chat.log.children.length > 60) chat.log.removeChild(chat.log.firstChild);
    chat.log.scrollTop = chat.log.scrollHeight;
  }
  // 특정 공지 2종만 소통창에 올린다: 「(이름)이/가 “킹 슬라임” 격퇴!」 · 「“킹 슬라임” 격퇴 실패…」
  function chatNotice(text) {
    const t = String(text || '');
    if (!/^(.+?이|.+?가) “킹 슬라임” 격퇴!$/.test(t) && t !== '“킹 슬라임” 격퇴 실패…') return false;
    chatPush('notice', null, t);
    return true;
  }
  function setBubble(text) {
    if (!text) return;
    Engine.rt.bubble = { text: String(text).slice(0, 60), until: Date.now() + 2600 };
  }
  function sendChatInput() {
    if (!chat.input) return;
    const txt = chat.input.value.trim();
    if (!txt) return;
    chat.input.value = '';
    chat.input.blur();
    clearMoveInput();
    const name = Engine.playerName();
    setBubble(txt);
    if (Net) Net.setBubble(Net.user() ? Net.user().uid : null, txt);
    if (Net && Net.user() && Net.status() === 'connected') {
      Net.sendChat({ name: name, text: txt }).then(function (res) {
        if (!res || !res.ok) chatPush('me', name, txt);
      });
    } else {
      chatPush('me', name, txt);
    }
  }
  function onRemoteChat(msgs) {
    const me = Net ? Net.user() : null;
    let lastOwn = null;
    msgs.forEach(function (m, i) {
      if (chatSeen[m.key]) return;
      chatSeen[m.key] = true;
      if (chatFirstSnap && i < msgs.length - 8) return;
      const isMe = me && m.uid === me.uid;
      chatPush(isMe ? 'me' : 'other', m.name || '모험가', m.text || '');
      if (!isMe) Net.setBubble(m.uid, m.text || '');
      else lastOwn = m;
    });
    chatFirstSnap = false;
    if (lastOwn && me) setBubble(lastOwn.text || '');
  }
  let lastChatStatus = null;
  function updateChatStatus(st) {
    if (!chat.status) return;
    const map = {
      guest: ['로컬', '로컬 채팅 — Google 로그인하면 친구들과 실시간으로 대화할 수 있어요.'],
      idle: ['로그인됨', ''],
      connecting: ['연결 중…', ''],
      connected: ['실시간', '실시간 소통창에 연결됐어요.'],
      denied: ['로컬 (권한 없음)', '실시간 서버 권한이 없어 이 기기에서만 채팅돼요.'],
      local: ['로컬', '실시간 서버에 연결할 수 없어 이 기기에서만 채팅돼요.'],
      error: ['로컬', '실시간 서버에 연결할 수 없어 이 기기에서만 채팅돼요.'],
    };
    const ent = map[st] || ['로컬', ''];
    chat.status.textContent = ent[0];
    chat.status.className = 'chat-status ' + st;
    lastChatStatus = st;
  }

  /* ============================================================
   * HUD 갱신
   * ============================================================ */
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
    const hn = $('hud-name');
    if (hn && hn.textContent !== Engine.playerName()) hn.textContent = Engine.playerName();
    const hpMax = s.hpMax, hp = Math.max(0, Math.min(hpMax, st.player.hp));
    $('hud-hp-fill').style.width = (hp / hpMax * 100) + '%';
    $('hud-hp-text').textContent = f2(hp) + ' / ' + f2(hpMax);
    if (s.lv >= CFG.PLAYER.maxLevel) {
      $('hud-exp-fill').style.width = '100%';
      $('hud-exp-text').textContent = 'MAX LEVEL';
    } else {
      $('hud-exp-fill').style.width = Math.min(100, st.player.exp / CFG.expNeed(s.lv) * 100) + '%';
      $('hud-exp-text').textContent = 'EXP ' + f2(st.player.exp) + ' / ' + f2(CFG.expNeed(s.lv));
    }
    $('hud-atk').textContent = f2(s.finalAtk);
    $('hud-gold').textContent = f2(st.player.gold);
    // 사망 · 리스폰 오버레이 (죽는 모션 뒤 화면 흑백 + 5.0 → 0.0 초 카운트다운)
    const dd = Engine.rt.death;
    const stageEl = el.stage, dov = $('death-overlay');
    if (dd && dd.phase === 'countdown') {
      if (!stageEl.classList.contains('death-bw')) stageEl.classList.add('death-bw');
      if (dov.classList.contains('hidden')) dov.classList.remove('hidden');
      const dtTxt = Math.max(0, dd.t).toFixed(1) + ' 초';
      const dte = $('death-time'); if (dte.textContent !== dtTxt) dte.textContent = dtTxt;
      const lt = dd.lostText || '';
      const dlo = $('death-lost'); if (dlo.textContent !== lt) dlo.textContent = lt;
    } else {
      if (stageEl.classList.contains('death-bw')) stageEl.classList.remove('death-bw');
      if (dov && !dov.classList.contains('hidden')) dov.classList.add('hidden');
    }
    const dpn = $('dock-potion-n');
    if (dpn) dpn.textContent = f2(st.player.potions);
    updateQuickSlots();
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
    // 보스 바 (1페이즈: 킹 슬라임 HP / 2페이즈: 블랙 3종 개별 HP + 블랙 레드 분열 진행 / 3페이즈: 최후의 발악 킹 슬라임 HP 200)
    const bossBar = $('boss-bar');
    const k = Engine.rt.king;
    bossBar.dataset.phase = String(k.phase);
    bossBar.dataset.mode = k.mode || '';
    if (st.player.map === 'boss' && ((k.alive && (k.phase === 1 || k.phase === 3)) || k.phase === 2)) {
      bossBar.classList.remove('hidden');
      if (k.phase === 2) {
        $('boss-name').textContent = '킹 슬라임 2페이즈';
        $('boss-phase').textContent = '검은 슬라임 3종';
        $('boss-track').classList.add('hidden');
        $('boss-phase2').classList.remove('hidden');
        ['b_green', 'b_yellow', 'b_red'].forEach(function (id) {
          const r = Engine.rt.monsters[id];
          if (!r) return;
          const hp2 = Math.max(0, r.hp), mx = r.maxHp;
          $('bps-' + id).style.width = (hp2 / mx * 100) + '%';
          $('bpn-' + id).textContent = f2(hp2) + ' / ' + f2(mx);
          const subAlive = !!(r.shards && r.shards.some(function (s) { return s.alive; }));
          const row = $('bpr-' + id);
          if (row) row.classList.toggle('dead', !r.alive && !subAlive && hp2 <= 0);
        });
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
      } else if (k.phase === 3) {
        $('boss-name').textContent = CFG.KING_FINAL.name;   // 최후의 발악 킹 슬라임
        $('boss-phase').textContent = '3페이즈 · ' + (k.mode === 'dizzy' ? '헤롱헤롱' : '구르기');
        $('boss-track').classList.remove('hidden');
        $('boss-phase2').classList.add('hidden');
        $('boss-fill').style.width = Math.max(0, k.hp / k.maxHp * 100) + '%';
        $('boss-hp-text').textContent = f2(Math.max(0, k.hp)) + ' / ' + f2(k.maxHp);
      } else {
        $('boss-name').textContent = '킹 슬라임';
        $('boss-phase').textContent = '1페이즈';
        $('boss-track').classList.remove('hidden');
        $('boss-phase2').classList.add('hidden');
        $('boss-fill').style.width = Math.max(0, k.hp / k.maxHp * 100) + '%';
        $('boss-hp-text').textContent = f2(Math.max(0, k.hp)) + ' / ' + f2(k.maxHp);
      }
    } else {
      bossBar.classList.add('hidden');
    }
    // 대화 버튼
    if (Engine.rt.nearbyNpc) { el.btnTalk.classList.remove('hidden'); el.btnTalk.textContent = W.NPCS[Engine.rt.nearbyNpc].name + ' 대화'; }
    else el.btnTalk.classList.add('hidden');
    // 스킬 슬롯 쿨타임
    updateSkillSlots();
    // 실시간 접속자 하트비트
    if (Net && Net.user() && (Net.status() === 'connected' || Net.status() === 'connecting')) {
      Net.updatePresence(presencePayload());
    }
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
    (Engine.mapData(mapId).portals || []).forEach(function (pt) {
      x.fillStyle = '#ffd94a';
      x.fillRect(pt.side === 'left' ? 3 : w - 6, gy - 5, 3, 5);
    });
    (Engine.mapData(mapId).npcs || []).forEach(function (id) {
      x.fillStyle = '#6fd8ff'; x.fillRect(Math.round(3 + W.NPCS[id].x * sx), gy - 4, 2, 3);
    });
    Object.values(Engine.rt.monsters).forEach(function (r) {
      if (r.map !== mapId) return;
      if (r.alive) { x.fillStyle = r.def.black ? '#b39cff' : '#ff5a4a'; x.fillRect(Math.round(3 + r.x * sx) - 1, gy - 4, 2, 2); }
      if (r.shards) r.shards.forEach(function (sh) { if (sh.alive) { x.fillStyle = '#ffb37a'; x.fillRect(Math.round(3 + sh.x * sx), gy - 3, 1, 1); } });
    });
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
    // 다른 플레이어
    if (Net && Net.players) {
      Net.players.forEach(function (pl) {
        if (!pl || pl.map !== mapId) return;
        if (Date.now() - (pl.ts || 0) > 20000) return;
        x.fillStyle = '#7ee36b'; x.fillRect(Math.round(3 + pl.x * sx) - 1, gy - 5, 2, 2);
      });
    }
    x.fillStyle = '#ffffff'; x.fillRect(Math.round(3 + Engine.P.x * sx) - 1, gy - 5, 2, 4);
  }

  global.SL.UI = {
    init: init, toast: toast, updateHud: updateHud,
    isModalOpen: function () { return modalOpen; },
    screen: function () { return screen; },
    attackHeld: function () { return attackHeld; },
    openNpc: openNpc, openShop: openShop, openEnhance: openEnhance, openForge: openForge, openGuardDialogue: openGuardDialogue, openQuests: openQuests, openWeapon: openWeapon, openStatus: openStatus,
    closeModal: closeModal, onModalCloseRequest: onModalCloseRequest,
    isDialogueOpen: function () { return !!dlg; },
    endDialogue: endDialogue,
    dialogueAdvance: dialogueAdvance, toggleDialogueLog: toggleDialogueLog, openDialogueLog: openDialogueLog, closeDialogueLog: closeDialogueLog,
    getDialogue: function () { return dlg; },
    openInventory: openInventory,
    hideItemTip: hideItemTip,
    chatPush: chatPush,
    chatNotice: chatNotice,
    applyUser: applyUser,
    refreshAuthUI: refreshAuthUI,
  };
})(window);
