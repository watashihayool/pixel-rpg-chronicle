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
  let forgeSort = 'rarity';     // 'rarity'(default · 등급순) | 'enhance' | 'recent'
  let forgeNearOverride = false;
  let exchangeOpen = {};        // stageId -> true/false (아코디언 펼침)
  let enhSelUid = null;
  let enhSelKind = 'weapon';
  let enhSelStone = null;
  let enhProtect = false;       // 무기 파괴 방지권 사용 토글
  let enhLog = { lines: [], cls: '' };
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
  // 라운드 13: 인벤토리가 카드형 상세로 바뀌어 별도 아이템 툴팁은 쓰지 않는다 (기존 호출 호환용)
  let tipEl = null, tipAnchor = null;
  function hideItemTip() {
    if (!tipEl || tipEl.classList.contains('hidden')) return false;
    tipEl.classList.add('hidden'); tipAnchor = null; return true;
  }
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
    el.minimap = $('minimap');
    // 12.28 공통 대화 레이어
    el.dlgLayer = $('dialogue-layer'); el.dlgDim = $('dialogue-dim'); el.dlgBox = $('dialogue-box');
    el.dlgName = $('dialogue-name'); el.dlgText = $('dialogue-text'); el.dlgHint = $('dialogue-hint');
    el.dlgActions = $('dialogue-actions'); el.dlgLogBtn = $('dialogue-log-btn');
    el.dlgLogPanel = $('dialogue-log-panel'); el.dlgLogList = $('dialogue-log-list'); el.dlgLogClose = $('dialogue-log-close');
    el.dlgPortrait = $('dialogue-portrait');

    $('btn-new').onclick = function () { Audio.unlock(); startNewGame(); };
    $('btn-continue').onclick = function () { Audio.unlock(); continueGame(); };
    const czTitleBtn = $('btn-customize');
    if (czTitleBtn) czTitleBtn.onclick = function () { Audio.unlock(); openCustomize('title'); };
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
    initCustomize();
    if (Engine.loadLookForProfile) Engine.loadLookForProfile();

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
    if (czOpen) {
      if (e.key === 'Escape') { e.preventDefault(); onCzCancel(); }
      return;
    }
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
    // 2026-12-29 라운드 14e: 우하단 노란 대화 버튼 삭제 — 가까운 NPC 와는 E / F 키로도 대화(캔버스 클릭/탭 유지)
    if (lk === 'e' || lk === 'f') {
      if (modalOpen) return;
      const nearTalk = Engine.rt.nearbyNpc;
      if (nearTalk) { e.preventDefault(); openNpc(nearTalk); }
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
    // 2026-12-29 라운드 13: NPC 상호작용은 가까이 다가섰을 때만 (원거리 클릭 불가)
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
    openCustomize('new');   // 0.3v: 첫 캐릭터 생성 → 외형 설정 화면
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
    if (yes) yes.onclick = function () { closeModal(); openCustomize('new'); };
  }
  function doNewGame() {
    closeModal();
    Engine.newGame();
    enterGameScreen('초록샘 마을에서 모험이 시작된다! 마커스에게 말을 걸어보자. (가까이 다가가 대화)');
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
    const st0 = Engine.getState();
    seenMainIdx = st0 ? st0.quests.main : -1;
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
    invDetailKey = null;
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
    invDetailKey = null;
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
    if (activePanel === 'inventory' && invDetailKey) { invDetailKey = null; buildInventory(); return; }   // 인벤 세부 팝업이 열려 있으면 팝업부터 닫는다
    if (shopCtx && shopCtx.kind === 'forge') {
      if (synthSel && synthSel.result) { synthSel.result = null; resetSynthSel(); buildForge(); return; }
      if (synthSel && synthSel.picker) { synthSel.picker = null; buildForge(); return; }
      if (forgeScreen === 'weaponEnhance' || forgeScreen === 'armorEnhance') { forgeScreen = forgeScreen === 'armorEnhance' ? 'armorSelect' : 'weaponSelect'; enhAnim = null; enhLog = { lines: [], cls: '' }; buildForge(); return; }
      if (forgeScreen === 'weaponSelect' || forgeScreen === 'armorSelect') { forgeScreen = 'root'; forgeType = 'weapon'; buildForge(); return; }
      if (forgeScreen === 'exchange' || forgeScreen === 'synth') { forgeScreen = 'root'; buildForge(); return; }
      if (forgeTab === 'stone') { forgeTab = 'enhance'; forgeScreen = 'root'; buildForge(); return; }
      const npcId = shopCtx.npcId, bm = shopCtx.beforeMain;
      closeModal();
      if (afterModalNpcClose(npcId, bm)) return;
      startFarewell(npcId);
      return;
    }
    if (shopCtx && shopCtx.kind === 'shop') {
      const npcId = shopCtx.npcId, bm = shopCtx.beforeMain;
      closeModal();
      if (afterModalNpcClose(npcId, bm)) return;
      startFarewell(npcId);
      return;
    }
    if (shopCtx && shopCtx.kind === 'snooze') {
      const wasFirst = shopCtx.beforeMain === 'first';
      closeModal();
      afterSnoozeShop(wasFirst);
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
   * 캐릭터 외형 설정 (라운드 14 · 0.3v · 14g 48px 정픽셀)
   *  · 눈 8 · 눈썹 8 · 코 8 · 입 8 · 머리카락 16 · 눈알/눈썹/입술/머리색 각 8색
   *  · 첫 캐릭터 생성(새 모험 시작) · 타이틀 [외형 변경] · 상태 창 [🎨 외형 변경]
   * ============================================================ */
  let czOpen = false, czMode = 'title', czDraft = null, czRaf = 0, czT0 = 0;
  const CZ_KINDS = ['eyes', 'brows', 'nose', 'mouth', 'hair', 'eyeColor', 'browColor', 'lipColor', 'hairColor'];
  const CZ_LABEL = { eyes: '눈', brows: '눈썹', nose: '코', mouth: '입', hair: '머리카락', eyeColor: '눈동자 색', browColor: '눈썹 색', lipColor: '입술 색', hairColor: '머리 색' };
  const CZ_THUMB = { eyes: [56, 28], brows: [56, 16], nose: [40, 24], mouth: [44, 24], hair: [52, 52], eyeColor: [26, 26], browColor: [26, 26], lipColor: [26, 26], hairColor: [26, 26] };
  const czThumbCanvases = {};   // kind -> [canvas...]
  function czLookDefaults() { return (global.SL.R14 && global.SL.R14.look.defaults) || { eyes: 1, brows: 1, nose: 1, mouth: 2, hair: 0, eyeColor: 2, browColor: 2, lipColor: 1, hairColor: 3 }; }
  function czCount(kind) {
    if (kind === 'hair') return 16;
    if (kind === 'eyes' || kind === 'brows' || kind === 'nose' || kind === 'mouth' || kind === 'eyeColor' || kind === 'browColor' || kind === 'lipColor' || kind === 'hairColor') return 8;
    return (Engine.LOOK_COUNTS && Engine.LOOK_COUNTS[kind]) || 8;
  }
  function initCustomize() {
    const scr = $('customize-screen'); if (!scr) return;
    $('cz-save').onclick = onCzSave;
    $('cz-cancel').onclick = onCzCancel;
    $('cz-random').onclick = function () { czDraft = randomLook(); refreshCz(); };
    $('cz-default').onclick = function () { czDraft = Engine.sanitizeLook(czLookDefaults()); refreshCz(); };
    buildCzOptions();
  }
  function randomLook() {
    const rnd = function (n) { return 1 + Math.floor(Math.random() * n); };
    return { eyes: rnd(8), brows: rnd(8), nose: rnd(8), mouth: rnd(8), hair: rnd(16), eyeColor: rnd(8), browColor: rnd(8), lipColor: rnd(8), hairColor: rnd(8) };
  }
  function buildCzOptions() {
    CZ_KINDS.forEach(function (kind) {
      const box = $('cz-' + kind); if (!box) return;
      const n = czCount(kind);
      box.innerHTML = '';
      czThumbCanvases[kind] = [];
      // 14h: 머리카락은 0(민머리) + 1..16 (기존 저장값 1..16 호환)
      const vals = (kind === 'hair') ? [0] : [];
      for (let v = 1; v <= n; v++) vals.push(v);
      vals.forEach(function (v) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cz-opt cz-opt-' + kind + (kind === 'hair' && v === 0 ? ' cz-opt-hair-none' : '');
        b.dataset.kind = kind; b.dataset.value = String(v);
        b.setAttribute('aria-label', (kind === 'hair' && v === 0) ? '민머리' : (CZ_LABEL[kind] + ' ' + v + '번'));
        b.setAttribute('aria-pressed', 'false');
        if (kind === 'eyeColor' || kind === 'browColor' || kind === 'lipColor' || kind === 'hairColor') {
          const sw = document.createElement('span');
          sw.className = 'cz-swatch';
          b.appendChild(sw);
          const num = document.createElement('span'); num.className = 'cz-num'; num.textContent = String(v);
          b.appendChild(num);
        } else {
          const c = document.createElement('canvas');
          c.className = 'cz-thumb'; c.width = CZ_THUMB[kind][0]; c.height = CZ_THUMB[kind][1];
          b.appendChild(c);
          czThumbCanvases[kind].push(c);
        }
        box.appendChild(b);
      });
      box.onclick = function (ev) {
        const btn = ev.target && ev.target.closest ? ev.target.closest('.cz-opt') : null;
        if (!btn) return;
        const pv = parseInt(btn.dataset.value, 10);
        czDraft[btn.dataset.kind] = isFinite(pv) ? pv : 1;
        Audio.play('equip');
        refreshCz();
      };
    });
  }
  const CZ_COLOR_KEY = { eyeColor: 'eye', browColor: 'brow', lipColor: 'lip', hairColor: 'hair' };
  function colorOfLook(colors, kind, val) {
    const key = CZ_COLOR_KEY[kind] || kind;
    const arr = colors && colors[key]; if (!arr) return '#888';
    const c = arr[val - 1];
    if (Array.isArray(c)) return c[2] || c[1] || c[0];   // 머리색 4단계 중 기본색
    if (c && typeof c === 'object' && c.base) return c.base;
    return c || '#888';
  }
  function drawCzThumbs() {
    const Art = global.SL.Art; if (!Art || !Art.getPartCanvas) return;
    ['brows', 'eyes', 'nose', 'mouth', 'hair'].forEach(function (kind) {
      const list = czThumbCanvases[kind] || [];
      list.forEach(function (c, i) {
        const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, c.width, c.height);
        // 칸 배경
        ctx.fillStyle = '#f4e6c8'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.fillStyle = '#e2cfa8'; ctx.fillRect(0, c.height - 2, c.width, 2);
        // 14h: 머리 0번(민머리) 칸 — 둥근 두상만 크롭해 보여준다
        if (kind === 'hair' && i === 0) {
          const comp = Art.getLookCanvas ? Art.getLookCanvas(0, Object.assign({}, czDraft, { hair: 0 }), { hideHair: true }) : null;
          if (comp) {
            const sw = 20, sh = 21, sx = Math.round(comp.pad), sy = Math.round(comp.pad - 1);
            const sc = Math.min((c.width - 4) / sw, (c.height - 4) / sh);
            ctx.drawImage(comp.canvas, sx, sy, sw, sh, Math.round((c.width - sw * sc) / 2), Math.round((c.height - sh * sc) / 2), Math.round(sw * sc), Math.round(sh * sc));
          }
          return;
        }
        const part = Art.getPartCanvas(kind, kind === 'hair' ? i - 1 : i, czDraft);
        if (!part) return;
        const sc = Math.max(1, Math.min(Math.floor((c.width - 4) / part.width), Math.floor((c.height - 4) / part.height)) || ((c.width - 4) / part.width));
        const dw = Math.max(1, Math.round(part.width * sc)), dh = Math.max(1, Math.round(part.height * sc));
        ctx.drawImage(part, 0, 0, part.width, part.height, Math.round((c.width - dw) / 2), Math.round((c.height - dh) / 2), dw, dh);
      });
    });
    ['eyeColor', 'browColor', 'lipColor', 'hairColor'].forEach(function (kind) {
      const box = $('cz-' + kind); if (!box) return;
      const colors = global.SL.R14 && global.SL.R14.look.colors;
      box.querySelectorAll('.cz-opt').forEach(function (b) {
        const v = parseInt(b.dataset.value, 10);
        const sw = b.querySelector('.cz-swatch');
        if (sw) sw.style.background = colorOfLook(colors, kind, v);
      });
    });
  }
  function refreshCz() {
    if (!czDraft) czDraft = Engine.sanitizeLook(Engine.getLook());
    CZ_KINDS.forEach(function (kind) {
      const box = $('cz-' + kind); if (!box) return;
      box.querySelectorAll('.cz-opt').forEach(function (b) {
        const on = parseInt(b.dataset.value, 10) === czDraft[kind];
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
    drawCzThumbs();
    drawCzPreview();
  }
  function drawCzPreview() {
    const c = $('cz-preview'); if (!c) return;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const W = c.width, H = c.height;
    // 하늘 · 구름 · 잔디 배경
    x.fillStyle = '#9fd6ef'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#c6ebf8'; x.fillRect(0, H * 0.42, W, H * 0.58);
    x.fillStyle = '#ffffff'; x.fillRect(W - 74, 22, 46, 12); x.fillRect(W - 62, 14, 28, 10);
    x.fillStyle = '#6fc85a'; x.fillRect(0, H - 46, W, 46);
    x.fillStyle = '#95e878'; x.fillRect(0, H - 46, W, 4);
    x.fillStyle = '#3fa23a'; x.fillRect(0, H - 14, W, 14);
    x.fillStyle = '#e8d8b8'; x.fillRect(0, H - 4, W, 4);
    const Art = global.SL.Art;
    const comp = (Art && Art.getLookCanvas) ? Art.getLookCanvas(0, czDraft) : null;
    if (!comp) {
      x.fillStyle = '#2a2030'; x.font = 'bold 15px sans-serif'; x.textAlign = 'center';
      x.fillText('불러오는 중…', W / 2, H / 2);
      return;
    }
    const S = 4;   // 14g: 48px 정픽셀 컴포지트(여백 18 포함 57×66) → 228×264 칸에 정확히 4배 픽셀
    const pad = comp.pad || 18;
    const bob = Math.floor((performance.now() - czT0) / 480) % 2 === 0 ? 0 : 1;
    x.fillStyle = 'rgba(0,0,0,0.22)';
    x.fillRect(Math.round(W / 2 - 32), H - 46, 64, 5);
    const dx = Math.round(W / 2 - (pad + comp.ax) * S);
    const dy = Math.round((H - 46) - (pad + comp.ay - bob) * S);
    x.drawImage(comp.canvas, dx, dy, comp.w * S, comp.h * S);
  }
  function czPreviewLoop() {
    if (!czOpen) return;
    drawCzPreview();
    czRaf = requestAnimationFrame(czPreviewLoop);
  }
  function openCustomize(mode) {
    const scr = $('customize-screen'); if (!scr) return;
    czMode = mode || 'title';
    if (czMode === 'new') czDraft = Engine.sanitizeLook(czLookDefaults());
    else czDraft = Engine.sanitizeLook((Engine.getLook ? Engine.getLook() : null) || czLookDefaults());
    czOpen = true; czT0 = performance.now();
    const sv = $('cz-save'); if (sv) sv.textContent = czMode === 'new' ? '저장하고 모험 시작' : '저장';
    if (el.title) el.title.classList.add('hidden');
    scr.classList.remove('hidden');
    refreshCz();
    cancelAnimationFrame(czRaf); czPreviewLoop();
  }
  function closeCustomize(showTitle) {
    const scr = $('customize-screen');
    czOpen = false; cancelAnimationFrame(czRaf);
    if (scr) scr.classList.add('hidden');
    if (czMode === 'new' && screen === 'title') { if (el.title && showTitle !== false) el.title.classList.remove('hidden'); }
    else if (czMode === 'title') { if (el.title && showTitle !== false) el.title.classList.remove('hidden'); }
    if (czMode === 'game' && modalOpen && activePanel === 'status') buildStatus();
  }
  function onCzSave() {
    if (!czOpen) return;
    const mode = czMode;
    const look = Engine.setLook(czDraft, { save: mode === 'game' });
    Audio.play('equip');
    if (mode === 'new') {
      closeCustomize(false);
      doNewGame();
      toast('외형을 저장했어요! 모험을 시작합니다.');
      return;
    }
    if (mode === 'title') { closeCustomize(); toast('외형을 저장했어요!'); return; }
    Engine.save();
    closeCustomize();
    toast('외형을 변경했어요!');
  }
  function onCzCancel() {
    if (!czOpen) return;
    const mode = czMode;
    closeCustomize();
    if (mode === 'new') toast('외형 설정을 닫았어요.');
  }

  /* ============================================================
   * 패널: 장비 (X) — 무기 / 보호구 (2026-12-29 라운드 13)
   * ============================================================ */
  let equipTab = 'weapon';       // 'weapon' | 'armor'
  let equipSort = 'grade';       // 'grade' | 'enh' | 'acquire' | 'name'
  let equipOpen = {};            // kind:uid -> true (▼ 상세 펼침)
  let equipArmorSlot = null;     // 'head' | 'body' | 'legs' | 'feet' | null

  function openWeapon() {
    openModal('장비');
    activePanel = 'weapon';
    if (el.modalBox) el.modalBox.dataset.panel = 'weapon';
    equipTab = 'weapon'; equipSort = 'grade'; equipOpen = {}; equipArmorSlot = null;
    buildEquipment();
  }
  function equipKindDef(kind, item) { return kind === 'armor' ? CFG.ARMORS[item.defId] : CFG.WEAPONS[item.defId]; }
  function equipKindName(kind, item) { return kind === 'armor' ? CFG.armorDisplayName(item) : CFG.weaponDisplayName(item); }
  function equipKindIcon(kind, item) { return kind === 'armor' ? item.defId : 'stick'; }

  // 정렬 — 선택한 기준 먼저, 같으면 [등급 → 강화 → 획득 → 가나다] 중 선택 기준을 제외한 우선순위
  function cmpEquip(kind, key, a, b) {
    const da = equipKindDef(kind, a), db = equipKindDef(kind, b);
    if (key === 'grade') {
      const g = (db.stars || 0) - (da.stars || 0);
      if (g) return g;
      return CFG.GRADE_ORDER.indexOf(db.grade) - CFG.GRADE_ORDER.indexOf(da.grade);
    }
    if (key === 'enh') return (b.enh | 0) - (a.enh | 0);
    if (key === 'acquire') return (a.uid | 0) - (b.uid | 0);              // 먼저 획득한 것 먼저
    if (key === 'name') return String(da.name).localeCompare(String(db.name), 'ko');
    return 0;
  }
  function sortEquipList(kind, list, mode) {
    const arr = list.slice();
    arr.sort(function (a, b) {
      let d = cmpEquip(kind, mode, a, b);
      if (d) return d;
      const order = ['grade', 'enh', 'acquire', 'name'];
      for (let i = 0; i < order.length; i++) {
        if (order[i] === mode) continue;
        d = cmpEquip(kind, order[i], a, b);
        if (d) return d;
      }
      return 0;
    });
    return arr;
  }
  function equippedEffectHTML(kind, item) {
    const def = equipKindDef(kind, item);
    const lines = CFG.equipStatLines(kind, def, item.enh);
    const rows = [];
    lines.forEach(function (l) {
      let t = l.curText;
      if (l.key === 'atk') t = '추가 ATK +' + f2(l.curVal) + ' (' + l.curText.replace('추가 공격력 증가율 ', '') + ')';
      rows.push('<div class="eq-stat" data-stat="' + l.key + '">' + esc(t) + '</div>');
    });
    if (kind === 'weapon') {
      const ws = Object.assign({}, def.stats || {}, item.stats || {});
      if (ws.attackSpeed) rows.push('<div class="eq-stat" data-stat="attackSpeed">공격 속도 +' + f2(ws.attackSpeed) + '/초</div>');
      if (ws.critRate) rows.push('<div class="eq-stat" data-stat="critRate">치명타 확률 +' + f2(ws.critRate) + '%</div>');
      if (ws.armorPen) rows.push('<div class="eq-stat" data-stat="armorPen">방어력 관통 +' + f2(ws.armorPen) + '%</div>');
    }
    return rows.join('') || '<div class="m-note">능력치 없음</div>';
  }
  function weaponSkillHTML(w) {
    const def = CFG.WEAPONS[w.defId];
    const s = Engine.playerStats();
    const sk = CFG.SKILLS[def.skill];
    const atkCd = 1 / Math.max(0.1, s.atkSpeed);
    let h = '<div class="eq-sec"><div class="eq-h">무기 스킬</div>';
    h += '<div class="eq-skill"><span>평타 (좌클릭)</span><b>쿨타임 : ' + f2(atkCd) + '초</b></div>';
    h += '<div class="eq-skill"><span>스킬 (우클릭)</span><b>쿨타임 : ' + (sk ? sk.cooldown : 0) + '초</b></div>';
    if (sk) h += '<div class="m-note">' + esc(sk.name) + ' — ' + esc(sk.desc) + '</div>';
    h += '</div>';
    return h;
  }
  function equipEffectDetailHTML(kind, def, enh) {
    const lines = CFG.equipStatLines(kind, def, enh);
    let h = '<div class="eq-detail-lines"><div class="eq-detail-cur">';
    lines.forEach(function (l) { h += '<div>' + esc(l.curText) + '</div>'; });
    h += '</div>';
    if ((enh | 0) < CFG.Enhance.MAX && lines.length) {
      h += '<div class="eq-detail-next"><small>다음 강화(+' + ((enh | 0) + 1) + ')</small>';
      lines.forEach(function (l) { h += '<div>' + esc(l.nextText) + '</div>'; });
      h += '</div>';
    }
    h += '</div>';
    return h;
  }
  function equipRowHTML(kind, item, onEquip) {
    const def = equipKindDef(kind, item);
    const open = !!equipOpen[kind + ':' + item.uid];
    const sk = kind === 'weapon' ? CFG.SKILLS[def.skill] : null;
    const detail = '<div class="eq-detail">' + equipEffectDetailHTML(kind, def, item.enh) +
      (sk ? '<div class="m-note">스킬 — ' + esc(sk.name) + ': ' + esc(sk.desc) + ' · 쿨타임 ' + sk.cooldown + '초</div>' : '') +
      '<div class="m-note">' + esc(def.desc || '') + '</div></div>';
    return '<div class="eq-row' + (onEquip ? ' on' : '') + (open ? ' open' : '') + '" data-eq-uid="' + item.uid + '" data-eq-kind="' + kind + '">' +
      '<img class="eq-ico" src="' + Render.iconURL(equipKindIcon(kind, item)) + '" alt="">' +
      '<div class="eq-main"><div class="eq-name">' + esc(equipKindName(kind, item)) + (onEquip ? '<span class="m-tag on">장착 중</span>' : '') + '</div>' +
      '<div class="eq-sub">' + esc(def.slotName || '무기') + ' · 강화 +' + (item.enh | 0) + ' · ' + CFG.starsOf(def.stars || 1) + '</div></div>' +
      '<div class="eq-act"><button type="button" class="pix-btn small" data-eq-act="' + (onEquip ? 'unequip' : 'equip') + '" data-eq-uid="' + item.uid + '" data-eq-kind="' + kind + '">' + (onEquip ? '해제' : '장착') + '</button>' +
      '<button type="button" class="eq-caret" data-eq-toggle="' + kind + ':' + item.uid + '" aria-expanded="' + (open ? 'true' : 'false') + '">' + (open ? '▲' : '▼') + '</button></div>' +
      (open ? detail : '') + '</div>';
  }
  function equipSortBarHTML() {
    return '<div class="forge-sorts" id="equip-sorts"><span class="fs-label">정렬</span>' +
      [['grade', '등급순'], ['enh', '강화순'], ['acquire', '획득순'], ['name', '가나다']].map(function (x) {
        return '<button type="button" class="fs-btn' + (equipSort === x[0] ? ' on' : '') + '" data-eq-sort="' + x[0] + '" aria-pressed="' + (equipSort === x[0] ? 'true' : 'false') + '">' + x[1] + '</button>';
      }).join('') + '</div>';
  }
  const EYE_ICON_OPEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5C6.5 5 2.3 8.5 1 12c1.3 3.5 5.5 7 11 7s9.7-3.5 11-7c-1.3-3.5-5.5-7-11-7zm0 11.4a4.4 4.4 0 1 1 0-8.8 4.4 4.4 0 0 1 0 8.8zm0-6.6a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z" fill="currentColor"/></svg>';
  const EYE_ICON_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.1 4.5 4.5 3.1l16.4 16.4-1.4 1.4-3.3-3.3C15 18.4 13.6 19 12 19c-5.5 0-9.7-3.5-11-7 .6-1.5 1.7-3.1 3.2-4.4L3.1 4.5zm6.2 6.2a4.4 4.4 0 0 0 5 5l-5-5zM12 5c5.5 0 9.7 3.5 11 7-.6 1.4-1.5 2.8-2.9 4l-2.4-2.4c.2-.5.3-1 .3-1.6a6 6 0 0 0-6-6c-.6 0-1.1.1-1.6.3L8.9 4.8C9.9 4.6 10.9 5 12 5z" fill="currentColor"/></svg>';
  // 14f: 장비 창 보호구 4종 슬롯 위 작은 눈 모양 버튼 (보이기/숨기기) — 슬롯 ↔ state.equipHidden 키
  const ARMOR_EYE_KEY = { head: 'helmet', body: 'armor', legs: 'pants', feet: 'shoes' };
  function armorEyeLabel(slot) {
    const id = CFG.ARMOR_ORDER.find(function (k) { return CFG.ARMORS[k] && CFG.ARMORS[k].slot === slot; });
    return (id && CFG.ARMORS[id].name) || CFG.ARMOR_SLOTS[slot];
  }
  function armorSilhouetteHTML(eqs) {
    const hid = Engine.equipHidden ? Engine.equipHidden() : { helmet: false, armor: false, pants: false, shoes: false };
    let h = '<div class="armor-sil">' +
      '<svg class="armor-person" viewBox="0 0 24 44" shape-rendering="crispEdges" aria-hidden="true">' +
      '<rect x="9" y="1" width="6" height="2"/><rect x="7" y="3" width="10" height="8"/><rect x="8" y="11" width="8" height="1"/>' +
      '<rect x="6" y="12" width="12" height="12"/><rect x="3" y="13" width="3" height="9"/><rect x="18" y="13" width="3" height="9"/>' +
      '<rect x="6" y="24" width="12" height="2"/><rect x="7" y="26" width="4" height="10"/><rect x="13" y="26" width="4" height="10"/>' +
      '<rect x="7" y="36" width="4" height="2"/><rect x="13" y="36" width="4" height="2"/>' +
      '<rect x="6" y="38" width="6" height="4"/><rect x="12" y="38" width="6" height="4"/></svg>' +
      '<div class="armor-slots">';
    CFG.ARMOR_SLOT_ORDER.forEach(function (sl) {
      const a = eqs[sl];
      const key = ARMOR_EYE_KEY[sl];
      const hidden = !!hid[key];
      const label = armorEyeLabel(sl);
      h += '<div class="armor-slot-wrap' + (hidden ? ' is-hidden' : '') + '">' +
        '<button type="button" class="armor-slot' + (equipArmorSlot === sl ? ' on' : '') + (a ? ' filled' : '') + '" data-armor-slot="' + sl + '" aria-label="' + CFG.ARMOR_SLOTS[sl] + ' 보호구">' +
        '<small>' + CFG.ARMOR_SLOTS[sl] + '</small>' +
        (a ? '<img src="' + Render.iconURL(a.defId) + '" alt=""><b>' + esc(CFG.armorDisplayName(a)) + '</b>' : '<span>비어 있음</span>') + '</button>' +
        '<button type="button" class="equip-eye' + (hidden ? ' off' : '') + '" data-equip-eye="' + key + '" data-eye-slot="' + sl + '" aria-pressed="' + (hidden ? 'false' : 'true') + '" aria-label="' + esc(label) + ' 외형 ' + (hidden ? '보이기' : '숨기기') + '" title="' + esc(label) + ' 외형 ' + (hidden ? '보이기' : '숨기기') + '">' + (hidden ? EYE_ICON_OFF : EYE_ICON_OPEN) + '</button>' +
        '</div>';
    });
    h += '</div></div>';
    return h;
  }
  function buildEquipment() {
    const st = Engine.getState();
    if (!st) return;
    let html = '<div class="m-tabs eq-tabs"><button type="button" class="m-tab ' + (equipTab === 'weapon' ? 'on' : '') + '" data-eq-tab="weapon" id="eq-tab-weapon">무기</button>' +
      '<button type="button" class="m-tab ' + (equipTab === 'armor' ? 'on' : '') + '" data-eq-tab="armor" id="eq-tab-armor">보호구</button></div>';
    if (equipTab === 'weapon') {
      const eq = Engine.equippedWeapon();
      if (eq) {
        const def = CFG.WEAPONS[eq.defId];
        html += '<div class="eq-top" id="eq-top-weapon"><div class="eq-top-h"><img class="eq-ico lg" src="' + Render.iconURL('stick') + '" alt=""><div><div class="eq-top-name">' + esc(Engine.weaponDisplay(eq)) + '</div><div class="eq-top-sub">무기 등급 ' + CFG.starsOf(def.stars || 1) + '</div></div></div>' +
          '<div class="eq-sec"><div class="eq-h">장착 효과</div>' + equippedEffectHTML('weapon', eq) + '</div>' + weaponSkillHTML(eq) + '</div>';
      } else {
        html += '<div class="eq-top" id="eq-top-weapon"><div class="m-note">맨손 상태입니다. 기본 공격력 ' + f2(Engine.playerStats().atkBase) + '로 공격해요.</div></div>';
      }
      html += '<div class="eq-divider"></div>';
      html += equipSortBarHTML();
      const others = st.weapons.filter(function (w) { return !eq || w.uid !== eq.uid; });
      const sorted = sortEquipList('weapon', others, equipSort);
      html += '<div class="eq-list" id="eq-weapon-list">';
      if (eq) html += equipRowHTML('weapon', eq, true);
      if (!st.weapons.length) html += '<div class="m-note">보유한 무기가 없어요. 마커스에게 말을 걸어 막대기를 받아 보세요.</div>';
      else html += sorted.map(function (w) { return equipRowHTML('weapon', w, false); }).join('');
      html += '</div>';
    } else {
      const eqs = Engine.equippedArmors();
      html += '<div class="armor-fig" id="armor-figure">' + armorSilhouetteHTML(eqs) + '</div>';
      if (equipArmorSlot) {
        const slot = equipArmorSlot;
        const list = st.armors.filter(function (a) { return CFG.ARMORS[a.defId] && CFG.ARMORS[a.defId].slot === slot; });
        const eq = eqs[slot];
        html += '<div class="forge-subhead"><button type="button" class="pix-btn small" id="eq-armor-back">← 부위 선택</button><span class="m-h">' + CFG.ARMOR_SLOTS[slot] + ' 보호구</span></div>';
        html += equipSortBarHTML();
        const others = list.filter(function (a) { return !eq || a.uid !== eq.uid; });
        const sorted = sortEquipList('armor', others, equipSort);
        html += '<div class="eq-list" id="eq-armor-list">';
        if (eq) html += equipRowHTML('armor', eq, true);
        if (!list.length) html += '<div class="m-note">보유한 ' + CFG.ARMOR_SLOTS[slot] + ' 보호구가 없어요. 마커스의 무기 상점에서 구매하세요.</div>';
        else html += sorted.map(function (a) { return equipRowHTML('armor', a, false); }).join('');
        html += '</div>';
      } else {
        html += '<div class="m-note" style="text-align:center;margin-top:.4em">머리 · 몸통 · 다리 · 발 부위를 클릭하면 보호구 목록이 열려요.</div>';
      }
    }
    html += '<div class="m-foot"><button type="button" class="pix-btn" data-foot-close>닫기</button></div>';
    el.modalBody.innerHTML = html;
    bindEquipment();
  }
  function bindEquipment() {
    const st = Engine.getState();
    el.modalBody.querySelectorAll('[data-eq-tab]').forEach(function (b) {
      b.onclick = function () { equipTab = b.dataset.eqTab; equipArmorSlot = null; equipOpen = {}; buildEquipment(); };
    });
    el.modalBody.querySelectorAll('[data-eq-sort]').forEach(function (b) {
      b.onclick = function () { equipSort = b.dataset.eqSort; buildEquipment(); };
    });
    el.modalBody.querySelectorAll('[data-armor-slot]').forEach(function (b) {
      b.onclick = function () { equipArmorSlot = b.dataset.armorSlot; buildEquipment(); };
    });
    el.modalBody.querySelectorAll('[data-equip-eye]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        Engine.toggleEquipHidden(b.dataset.equipEye);
        updateHud();
        buildEquipment();
      };
    });
    const ab = $('eq-armor-back');
    if (ab) ab.onclick = function () { equipArmorSlot = null; buildEquipment(); };
    el.modalBody.querySelectorAll('[data-eq-act]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        const uid = +b.dataset.eqUid, kind = b.dataset.eqKind;
        if (b.dataset.eqAct === 'equip') {
          if (kind === 'armor') Engine.setEquipArmor(uid); else Engine.setEquip(uid);
        } else {
          if (kind === 'armor') { const it = st.armors.find(function (x) { return x.uid === uid; }); if (it) Engine.unequipArmor(CFG.ARMORS[it.defId].slot); }
          else Engine.setEquip(null);
        }
        updateHud();
        if (modalOpen && activePanel === 'weapon') buildEquipment();
      };
    });
    el.modalBody.querySelectorAll('[data-eq-toggle]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); const k = b.dataset.eqToggle; equipOpen[k] = !equipOpen[k]; buildEquipment(); };
    });
    el.modalBody.querySelectorAll('[data-foot-close]').forEach(function (b) { b.onclick = function () { onModalCloseRequest(); }; });
  }

  /* ============================================================
   * 패널: 상태 (Z) — 라운드 13 개편 (상단 박스 유지 · 6개 작은 박스 삭제 · 칭호/장착무기/장착보호구/통계)
   * ============================================================ */
  function personSilhouetteSVG() {
    return '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' +
      '<rect x="6" y="2" width="4" height="1"/><rect x="5" y="3" width="6" height="1"/>' +
      '<rect x="4" y="4" width="8" height="1"/><rect x="4" y="5" width="8" height="1"/><rect x="4" y="6" width="8" height="1"/>' +
      '<rect x="5" y="7" width="6" height="1"/><rect x="6" y="8" width="4" height="1"/>' +
      '<rect x="4" y="9" width="8" height="1"/><rect x="3" y="10" width="10" height="1"/><rect x="2" y="11" width="12" height="1"/>' +
      '<rect x="1" y="12" width="14" height="1"/><rect x="1" y="13" width="14" height="1"/><rect x="0" y="14" width="16" height="1"/><rect x="0" y="15" width="16" height="1"/></svg>';
  }
  let statusKillOpen = false, statusStageOpen = false;
  function fmtPlayTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(h) + ':' + p(m) + ':' + p(s);
  }
  function fmtDate(ms) {
    const d = new Date(ms || Date.now());
    return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0');
  }
  function openStatus() {
    openModal('상태');
    activePanel = 'status';
    if (el.modalBox) { el.modalBox.dataset.panel = 'status'; el.modalBox.classList.add('modal-box-status'); }
    statusKillOpen = false; statusStageOpen = false;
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
    // 칭호
    let titleHTML = '';
    if (!st.titles.length) titleHTML = '<div class="m-note">아직 보유한 칭호가 없습니다.</div>';
    else {
      titleHTML = '<div class="title-list" id="title-list">';
      st.titles.forEach(function (tid) {
        const T = CFG.TITLES[tid]; if (!T) return;
        const on = st.player.title === tid;
        titleHTML += '<button type="button" class="title-row' + (on ? ' on' : '') + '" data-title="' + tid + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          '<span class="title-name">' + esc(T.prefix) + ' ' + esc(T.name) + '</span>' +
          '<span class="title-desc">' + esc(T.desc) + '</span>' +
          '<span class="title-act">' + (on ? '장착 중' : '장착') + '</span></button>';
      });
      titleHTML += '</div><div class="m-note">최대 1개 장착 · 이름 앞에 표시: ' + esc(Engine.displayName()) + '</div>';
    }
    // 장착 무기
    let eqHTML;
    if (eq) {
      const def = CFG.WEAPONS[eq.defId];
      eqHTML = '<div class="status-eq"><img src="' + Render.iconURL('stick') + '" alt="">' +
        '<div class="se-main"><div class="se-name">' + esc(Engine.weaponDisplay(eq)) + '</div>' +
        '<div class="se-sub">' + esc(equippedEffectHTML('weapon', eq).replace(/<[^>]+>/g, ' · ').replace(/^ · /, '')) + '</div></div></div>';
    } else eqHTML = '<div class="m-note">맨손 상태입니다. 기본 공격력 ' + f2(s.atkBase) + '로 공격해요.</div>';
    // 장착 보호구
    const eqs = Engine.equippedArmors();
    let armorHTML = '<div class="status-armors" id="status-armors">';
    CFG.ARMOR_SLOT_ORDER.forEach(function (sl) {
      const a = eqs[sl];
      armorHTML += '<div class="status-armor" data-slot="' + sl + '"><small>' + CFG.ARMOR_SLOTS[sl] + '</small>' +
        (a ? '<img src="' + Render.iconURL(a.defId) + '" alt=""><b>' + esc(CFG.armorDisplayName(a)) + '</b><span>' + esc(equippedEffectHTML('armor', a).replace(/<[^>]+>/g, ' · ').replace(/^ · /, '')) + '</span>' : '<span class="m-note">비어 있음</span>') + '</div>';
    });
    armorHTML += '</div>';
    // 통계
    const killed = st.stats.killed || {};
    const totalKills = Object.keys(killed).reduce(function (n, k) { return n + (killed[k] || 0); }, 0);
    const uniqWeapons = {};
    st.weapons.forEach(function (w) { uniqWeapons[w.defId] = true; });
    const uniqN = Object.keys(uniqWeapons).length;
    const playT = fmtPlayTime(st.stats.playTime || 0);
    let statsHTML = '<div class="status-stats" id="status-stats">' +
      '<div class="st-line"><span>플레이 타임</span><b id="stat-playtime">' + playT + '</b></div>' +
      '<div class="st-line"><span>첫 플레이</span><b id="stat-firstplay">' + fmtDate(st.createdAt) + '</b></div>' +
      '<div class="st-line"><span>누적 획득 골드</span><b id="stat-gold">' + f2(st.stats.goldEarned || 0) + 'G</b></div>' +
      '<div class="st-line"><span>누적 회복 HP량</span><b id="stat-healed">' + f2(st.stats.hpHealed || 0) + '</b></div>' +
      '<div class="st-line"><span>누적 가한 대미지</span><b id="stat-dmg">' + f2(st.stats.dmgDealt || 0) + '</b></div>' +
      '<div class="st-line"><span>보유 무기 (중복 제외)</span><b id="stat-weapons">' + uniqN + '개</b></div>' +
      '<button type="button" class="st-line st-toggle" id="stat-kills-toggle" data-stat-toggle="kills" aria-expanded="' + (statusKillOpen ? 'true' : 'false') + '"><span>처치 몬스터</span><b>' + totalKills + '마리 <em>' + (statusKillOpen ? '▲' : '▼') + '</em></b></button>';
    if (statusKillOpen) {
      statsHTML += '<div class="st-sub" id="stat-stage1">' +
        '<button type="button" class="st-line st-toggle sub" id="stat-stage-toggle" data-stat-toggle="stage" aria-expanded="' + (statusStageOpen ? 'true' : 'false') + '"><span>스테이지 1</span><b>' + totalKills + '마리 <em>' + (statusStageOpen ? '▲' : '▼') + '</em></b></button>';
      if (statusStageOpen) {
        statsHTML += '<div class="st-sub2" id="stat-mobs">' +
          '<div class="st-line"><span>그린 슬라임</span><b>' + (killed.green || 0) + '마리</b></div>' +
          '<div class="st-line"><span>옐로우 슬라임</span><b>' + (killed.yellow || 0) + '마리</b></div>' +
          '<div class="st-line"><span>레드 슬라임 (분열체)</span><b>' + (killed.shard || 0) + '마리</b></div>' +
          '<div class="st-line"><span>킹 슬라임</span><b>' + (killed.king || 0) + '마리</b></div></div>';
      }
      statsHTML += '</div><div class="st-line st-stage2"><span>스테이지 2</span><b class="m-note">준비 중</b></div>';
    }
    statsHTML += '</div>';

    el.modalBody.innerHTML = '<div class="status-panel" id="status-panel">' +
      '<div class="status-hero">' +
        '<div class="status-avatar" aria-hidden="true">' + personSilhouetteSVG() + '</div>' +
        '<div class="status-id"><div class="status-name" id="status-name">' + esc(Engine.displayName()) + '</div>' +
          '<div class="status-lv" id="status-lv">Lv.' + s.lv + ' · ' + esc(CFG.MAPS[st.player.map].name) + '</div>' +
          '<div class="status-bar hp" id="status-hp"><i style="width:' + hpPct + '%"></i><span>HP ' + f2(hp) + ' / ' + f2(hpMax) + '</span></div>' +
          '<div class="status-bar exp" id="status-exp"><i style="width:' + expPct + '%"></i><span>' + expTxt + '</span></div>' +
          '<button type="button" class="pix-btn small status-cz-btn" id="status-customize-btn" data-open-customize>🎨 외형 변경</button>' +
        '</div>' +
      '</div>' +
      '<div class="m-sec"><div class="m-h">칭호</div>' + titleHTML + '</div>' +
      '<div class="m-sec"><div class="m-h">장착 무기</div>' + eqHTML + '</div>' +
      '<div class="m-sec"><div class="m-h">장착 보호구</div>' + armorHTML + '</div>' +
      '<div class="m-sec"><div class="m-h">통계</div>' + statsHTML + '</div>' +
      '<div class="m-foot"><button type="button" class="pix-btn" data-foot-close>닫기</button></div>' +
    '</div>';
    el.modalBody.querySelectorAll('[data-title]').forEach(function (b) {
      b.onclick = function () {
        const id = b.dataset.title;
        Engine.setTitle(st.player.title === id ? null : id);
        updateHud(); buildStatus();
      };
    });
    el.modalBody.querySelectorAll('[data-stat-toggle]').forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.statToggle === 'kills') statusKillOpen = !statusKillOpen;
        else statusStageOpen = !statusStageOpen;
        buildStatus();
      };
    });
    el.modalBody.querySelectorAll('[data-foot-close]').forEach(function (b) { b.onclick = function () { onModalCloseRequest(); }; });
    const czBtn = $('status-customize-btn');
    if (czBtn) czBtn.onclick = function (e) { e.stopPropagation(); openCustomize('game'); };
  }

  /* ============================================================
   * 패널: 인벤토리 — 9열 정사각형 슬롯 · 4카테고리 · 클릭 세부 팝업 (라운드 13b)
   * ============================================================ */
  const INV_CATS = ['전리품', '회복 아이템', '강화 아이템', '이동 아이템'];
  let invFold = { '전리품': true, '회복 아이템': true, '강화 아이템': true, '이동 아이템': true };   // true = 접힘(▼)
  let invDetailKey = null;    // 세부 팝업으로 열린 아이템 키
  let invItemsByKey = {};     // 현재 목록 스냅샷 (세부 팝업 렌더용)

  function openInventory() {
    openModal('인벤토리');
    activePanel = 'inventory';
    invDetailKey = null;
    if (el.modalBox) { el.modalBox.classList.add('modal-box-inv'); el.modalBox.dataset.panel = 'inventory'; }
    buildInventory();
  }
  function stoneStars(k) { const it = CFG.STONES[k]; return it ? '★'.repeat(it.stars || 0) : ''; }
  function invQuickBtnsHTML(key) {
    const qs = (Engine.getState().quickSlots || []);
    let h = '<div class="ic-quick" data-quick-for="' + esc(key) + '">';
    for (let i = 0; i < 3; i++) {
      const on = qs[i] === key;
      h += '<button type="button" class="ic-qbtn' + (on ? ' on' : '') + '" data-qslot="' + i + '" data-qkey="' + esc(key) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (i + 1) + '</button>';
    }
    return h + '</div>';
  }
  // 정사각형 슬롯: 아이콘만 꽉 채우고 우측 하단에 보유 개수 배지 (이름·설명·버튼은 클릭 시 세부 팝업)
  function invSlotHTML(o) {
    return '<button type="button" class="inv-slot inv-' + o.kind + (o.shiny ? ' shiny' : '') + '" data-inv-slot="' + esc(o.key) + '" data-key="' + esc(o.key) + '" data-kind="' + o.kind + '" aria-label="' + esc(o.name) + ' 보유 ' + f2(o.qty) + '개">' +
      '<img class="inv-img" src="' + Render.iconURL(o.icon || o.key) + '" alt="">' +
      '<span class="inv-qty">×' + f2(o.qty) + '</span></button>';
  }
  // 클릭 시 세부 팝업: 아이콘 + 이름 + 간결한 설명 + 핵심 항목 + 사용 버튼(회복/이동) + 1/2/3 단축키 + 닫기(맨 아래 오른쪽)
  function invDetailHTML(o) {
    let h = '<div class="inv-detail" id="inv-detail" role="dialog" aria-label="' + esc(o.name) + ' 상세">' +
      '<div class="inv-detail-card inv-' + o.kind + '">' +
      '<div class="inv-detail-head"><img class="inv-detail-ico" src="' + Render.iconURL(o.icon || o.key) + '" alt="">' +
      '<div class="inv-detail-name">' + esc(o.name) + '</div></div>' +
      '<div class="inv-detail-desc">' + esc(o.desc || '') + '</div>' +
      '<div class="inv-detail-rows">' + (o.rows || []).map(function (r) {
        return '<div class="ic-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
      }).join('') + '</div>';
    if (o.usable) h += '<button type="button" class="pix-btn small ic-use" data-use="' + esc(o.key) + '">사용</button>';
    h += invQuickBtnsHTML(o.key) +
      '<div class="inv-detail-foot"><button type="button" class="pix-btn small" data-inv-detail-close>닫기</button></div>' +
      '</div></div>';
    return h;
  }
  function buildInventory() {
    const st = Engine.getState();
    if (!st) return;
    // 카테고리별 아이템 목록
    const healList = [];
    if ((st.player.potions || 0) > 0 || (st.quickSlots || []).indexOf('potion') >= 0) {
      healList.push({ key: 'potion', kind: 'potion', name: CFG.POTION.name, icon: 'potion', qty: st.player.potions || 0, desc: CFG.POTION.desc, usable: true,
        rows: [['보유', '×' + f2(st.player.potions || 0)], ['회복', '최대 HP의 ' + f2(CFG.POTION.healPct * 100) + '%'], ['쿨타임', CFG.POTION.cooldown + '초']] });
    }
    if ((st.items.capsule_potion || 0) > 0 || (st.quickSlots || []).indexOf('capsule_potion') >= 0) {
      healList.push({ key: 'capsule_potion', kind: 'potion', name: CFG.ITEMS.capsule_potion.name, icon: 'capsule_potion', qty: st.items.capsule_potion || 0, desc: CFG.ITEMS.capsule_potion.desc, usable: true,
        rows: [['보유', '×' + f2(st.items.capsule_potion || 0)], ['회복', '최대 HP의 ' + f2(CFG.POTION_EXTRA.capsule.healPct * 100) + '%'], ['쿨타임', CFG.POTION_EXTRA.capsule.cooldown + '초']] });
    }
    healList.sort(function (a, b) { return (CFG.ITEMS[b.key] ? CFG.ITEMS[b.key].rarity || 1 : CFG.POTION.rarity || 1) - (CFG.ITEMS[a.key] ? CFG.ITEMS[a.key].rarity || 1 : CFG.POTION.rarity || 1); });

    const enhList = [];
    CFG.PROTECT_ORDER.forEach(function (k) {
      if ((st.items[k] || 0) > 0) {
        const it = CFG.ITEMS[k];
        enhList.push({ key: k, kind: 'protect', name: it.name, icon: k, qty: st.items[k], stars: it.stars, desc: it.desc,
          rows: [['보유', '×' + f2(st.items[k])], ['대상', (it.appliesText || (CFG.starsOf(it.stars) + ' 이하')) + ' 장비']] });
      }
    });
    CFG.STONE_ORDER.forEach(function (k) {
      if ((st.stones[k] || 0) > 0) {
        const it = CFG.STONES[k];
        enhList.push({ key: k, kind: 'stone', name: it.name, icon: k, qty: st.stones[k], stars: it.stars, desc: it.desc,
          rows: [['보유', '×' + f2(st.stones[k])], ['대상', CFG.starsOf(it.stars) + ' 장비'], ['사용', '대장간에서 사용 가능']] });
      }
    });
    enhList.sort(function (a, b) { return (b.stars - a.stars) || ((a.kind === 'protect' ? 0 : 1) - (b.kind === 'protect' ? 0 : 1)); });

    const lootList = [];
    CFG.LOOT_ORDER.forEach(function (k) {
      if ((st.items[k] || 0) > 0) {
        const it = CFG.ITEMS[k];
        lootList.push({ key: k, kind: 'loot', shiny: !!it.shiny, name: it.name, icon: k, qty: st.items[k], desc: it.desc || '',
          rows: [['보유', '×' + f2(st.items[k])], ['판매가', f2(it.price) + ' G']] });
      }
    });
    const moveList = [];
    CFG.MOVE_ITEM_ORDER.forEach(function (k) {
      const it = CFG.ITEMS[k];
      if (!it) return;
      if ((st.items[k] || 0) > 0 || (st.quickSlots || []).indexOf(k) >= 0) {
        const rows = [['보유', '×' + f2(st.items[k] || 0)]];
        if (k === 'return_scroll') rows.push(['효과', '초록샘 마을로 이동'], ['주의', '보스룸 사용 불가']);
        else rows.push(['효과', '5분간 이동속도 ×' + CFG.POTION_EXTRA.speed.mult]);
        moveList.push({ key: k, kind: 'move', name: it.name, icon: k, qty: st.items[k] || 0, desc: it.desc, usable: true, rows: rows });
      }
    });
    const cats = { '전리품': lootList, '회복 아이템': healList, '강화 아이템': enhList, '이동 아이템': moveList };
    invItemsByKey = {};
    INV_CATS.forEach(function (cat) { (cats[cat] || []).forEach(function (o) { invItemsByKey[o.key] = o; }); });
    if (invDetailKey && !invItemsByKey[invDetailKey]) invDetailKey = null;   // 보유 0이 되어 목록에서 사라지면 팝업도 닫는다
    let html = '<div class="m-gold">보유 골드 : <b>' + f2(st.player.gold) + ' G</b> · 물약 <b>' + f2(st.player.potions) + '개</b></div>';
    const totalItems = lootList.length + healList.length + enhList.length + moveList.length;
    if (!totalItems) html += '<div class="inv-empty">보유한 아이템이 없어요.<br>몬스터를 처치해 전리품을 모아 보세요!</div>';
    INV_CATS.forEach(function (cat) {
      const list = cats[cat] || [];
      const folded = !!invFold[cat];
      html += '<section class="inv-cat" data-cat="' + cat + '">' +
        '<button type="button" class="inv-cat-head" data-inv-cat="' + cat + '" aria-expanded="' + (!folded ? 'true' : 'false') + '">' +
        '<span class="inv-cat-name">' + cat + '</span><span class="inv-cat-n">' + list.length + '종</span>' +
        '<span class="inv-cat-caret" aria-hidden="true">' + (folded ? '▼' : '▲') + '</span></button>';
      if (!folded) {
        if (!list.length) html += '<div class="inv-cat-empty m-note">해당하는 아이템이 없어요.</div>';
        else {
          html += '<div class="inv-grid-9">';
          list.forEach(function (o) { html += invSlotHTML(o); });
          html += '</div>';
        }
      }
      html += '</section>';
    });
    html += '<div class="m-foot"><button type="button" class="pix-btn" data-foot-close>닫기</button></div>';
    if (invDetailKey) html += invDetailHTML(invItemsByKey[invDetailKey]);
    el.modalBody.innerHTML = html;
    // 이벤트
    el.modalBody.querySelectorAll('[data-inv-cat]').forEach(function (b) {
      b.onclick = function () { const c = b.dataset.invCat; invFold[c] = !invFold[c]; buildInventory(); };
    });
    el.modalBody.querySelectorAll('[data-inv-slot]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); invDetailKey = b.dataset.invSlot; buildInventory(); };
    });
    const dt = $('inv-detail');
    if (dt) {
      dt.onclick = function (e) { if (e.target === dt) { invDetailKey = null; buildInventory(); } };
      const dc = dt.querySelector('[data-inv-detail-close]');
      if (dc) dc.onclick = function (e) { e.stopPropagation(); invDetailKey = null; buildInventory(); };
    }
    el.modalBody.querySelectorAll('[data-use]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        const k = b.dataset.use;
        Engine.useConsumable(k);
        updateHud(); updateQuickSlots(); buildInventory();
      };
    });
    el.modalBody.querySelectorAll('.ic-qbtn').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        const i = +b.dataset.qslot, key = b.dataset.qkey;
        const qs = Engine.getState().quickSlots || [];
        Engine.setQuickSlot(i, qs[i] === key ? null : key);
        updateQuickSlots(); buildInventory();
      };
    });
    el.modalBody.querySelectorAll('[data-foot-close]').forEach(function (b) { b.onclick = function () { onModalCloseRequest(); }; });
  }

  /* ============================================================
   * 패널: 퀘스트 — 라운드 13 (현재 메인 1개 + 이전 메인 ▼ · 서브 아코디언)
   * ============================================================ */
  let questPrevOpen = false;
  let questSubOpen = {};
  function mainProgressText(i, st) {
    const q = CFG.MAIN_QUESTS[i];
    if (!q) return '';
    const g = q.goal || {};
    const need = g.count || 1;
    const prog = Math.min(need, (st.quests.mainProg && st.quests.mainProg[i]) || 0);
    if (g.type === 'kill') {
      const nm = { green: '그린 슬라임', yellow: '옐로우 슬라임', shard: '레드 슬라임 (분열체)', king: '킹 슬라임' }[g.target] || g.target;
      return nm + ' ' + prog + ' / ' + need + '마리';
    }
    if (g.type === 'sell') return (CFG.ITEMS[g.item] ? CFG.ITEMS[g.item].name : g.item) + ' ' + prog + ' / ' + need + '개 판매';
    if (g.type === 'buy') return CFG.POTION.name + ' ' + prog + ' / ' + need + '개 구매';
    if (g.type === 'exchange') return '빛나는 전리품 강화석 교환 ' + prog + ' / ' + need;
    if (g.type === 'enhance') return '막대기 강화 ' + prog + ' / ' + need + '회';
    if (g.type === 'equip') return '장비 창(X)에서 막대기 장착하기';
    if (g.type === 'talk') return '마커스에게 말 걸기';
    if (g.type === 'show_token') return '경호원에게 모험가의 증표(칠흑빛 점액) 보여주기 · 보유 ' + f2(st.items.slime_black || 0) + '개';
    return prog + ' / ' + need;
  }
  function subStatusText(q, st) {
    const stt = st.quests.subs[q.id];
    if (stt === 'done') return '완료 — ' + q.rewardLabel;
    if (stt === 'active') return '진행 중 — ' + (CFG.ITEMS[q.item] ? CFG.ITEMS[q.item].name : q.item) + ' 보유 ' + f2(st.items[q.item] || 0) + ' / 1';
    if (stt === 'locked') return 'Lv.' + q.reqLv + '+ 실비아와 대화하면 시작';
    return '';
  }
  function openQuests() {
    openModal('퀘스트');
    activePanel = 'quests';
    if (el.modalBox) el.modalBox.dataset.panel = 'quests';
    questPrevOpen = false;
    questSubOpen = {};
    buildQuests();
  }
  function buildQuests() {
    const st = Engine.getState();
    if (!st) return;
    const cur = st.quests.main;
    let html = '';
    const doneCount = st.quests.mainDone.filter(Boolean).length;
    html += '<button type="button" class="q-acc-head" id="quest-prev-toggle" data-quest-toggle="prev" aria-expanded="' + (questPrevOpen ? 'true' : 'false') + '">' +
      '<span>이전 메인 퀘스트</span><em>' + (questPrevOpen ? '▲' : '▼') + '</em></button>';
    if (questPrevOpen) {
      html += '<div class="q-prev-list" id="quest-prev-list">';
      if (!doneCount) html += '<div class="m-note">완료한 메인 퀘스트가 없습니다.</div>';
      CFG.MAIN_QUESTS.forEach(function (q, i) {
        if (!st.quests.mainDone[i]) return;
        html += '<div class="m-quest-item done q-main-item"><b>[메인] ' + esc(q.title) + '</b> <span class="m-tag on">완료</span>' +
          '<div class="q-desc">내용 : ' + esc(q.desc) + '</div>' +
          '<div class="q-reward">보수 : ' + esc(CFG.questRewardLabel(q)) + ' <span class="q-done">(수령 완료)</span></div></div>';
      });
      html += '</div>';
    }
    if (cur >= CFG.MAIN_QUESTS.length) {
      html += '<div class="m-quest-item cur q-main-item"><b>[메인] 모든 메인 퀘스트 완료!</b><div class="q-desc">스테이지 2는 준비 중입니다.</div></div>';
    } else {
      const q = CFG.MAIN_QUESTS[cur];
      html += '<div class="m-quest-item cur q-main-item" id="quest-current"><b>[메인] ' + esc(q.title) + '</b> <span class="m-tag warn">진행 중</span>' +
        '<div class="q-desc">내용 : ' + esc(q.desc) + '</div>' +
        '<div class="q-reward">보수 : ' + esc(CFG.questRewardLabel(q)) + '</div>' +
        '<div class="q-prog">▶ ' + esc(mainProgressText(cur, st)) + '</div></div>';
    }
    html += '<div class="m-sec"><div class="m-h">서브 퀘스트</div>';
    CFG.SUB_QUESTS.forEach(function (q) {
      const open = !!questSubOpen[q.id];
      const stt = st.quests.subs[q.id];
      html += '<div class="q-sub' + (open ? ' open' : '') + (stt === 'done' ? ' done' : '') + '" data-sub="' + q.id + '">' +
        '<button type="button" class="q-acc-head q-sub-head" data-quest-sub="' + q.id + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
        '<span>[서브] ' + esc(q.title) + '</span><em>' + (open ? '▲' : '▼') + '</em></button>';
      if (open) {
        html += '<div class="q-sub-body"><div class="q-desc">내용 : ' + esc(q.desc) + '</div>' +
          '<div class="q-reward">보수 : ' + esc(q.rewardLabel) + '</div>' +
          '<div class="q-prog">' + esc(subStatusText(q, st)) + '</div></div>';
      }
      html += '</div>';
    });
    html += '</div>';
    html += '<div class="m-foot"><button type="button" class="pix-btn" data-foot-close>닫기</button></div>';
    el.modalBody.innerHTML = html;
    const pt = $('quest-prev-toggle');
    if (pt) pt.onclick = function () { questPrevOpen = !questPrevOpen; buildQuests(); };
    el.modalBody.querySelectorAll('[data-quest-sub]').forEach(function (b) {
      b.onclick = function () { const id = b.dataset.questSub; questSubOpen[id] = !questSubOpen[id]; buildQuests(); };
    });
    el.modalBody.querySelectorAll('[data-foot-close]').forEach(function (b) { b.onclick = function () { onModalCloseRequest(); }; });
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
    shopCtx = { npcId: 'blacksmith', kind: 'forge', beforeMain: Engine.getState().quests.main };
    forgeTab = opts.tab === 'stone' ? 'stone' : 'enhance';
    forgeScreen = 'root'; forgeType = 'weapon';
    forgeSort = 'rarity';   // 라운드 14e: 강화 목록 기본 정렬 = 등급순
    forgeNearOverride = !!opts.near;
    enhSelUid = null; enhSelKind = 'weapon'; enhSelStone = null; enhProtect = false;
    enhLog = { lines: [], cls: '' }; enhAnim = null; enhBusy = false;
    exchangeOpen = {};
    resetSynthSel();
    buildForge();
  }
  function enhFxSpans(kind, n, seed) {
    let out = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + seed;
      let dx, dy, rot, delay;
      if (kind === 'star') {
        // 성공: 위로 솟아오르는 반짝이 별
        const dist = 0.8 + (i % 4) * 0.5;
        dx = (Math.cos(a) * dist).toFixed(2) + 'em';
        dy = (-1.5 - ((i * 37) % 10) / 10 * 2.0).toFixed(2) + 'em';
        rot = (((i * 47) % 140) - 70) + 'deg';
        delay = ((i % 5) * 0.05).toFixed(2) + 's';
      } else if (kind === 'smoke') {
        // 실패·파괴: 위로 피어오르는 연기 퍼프
        const dist = 1.2 + (i % 3) * 0.8;
        dx = (Math.cos(a) * dist).toFixed(2) + 'em';
        dy = (-1.1 - ((i * 29) % 10) / 10 * 1.1).toFixed(2) + 'em';
        rot = (((i * 67) % 360) - 180) + 'deg';
        delay = ((i % 4) * 0.06).toFixed(2) + 's';
      } else if (kind === 'shard') {
        const dist = 3.2 + (i % 4) * 0.62;
        dx = (Math.cos(a) * dist).toFixed(2) + 'em';
        dy = (Math.sin(a) * dist * 0.82 - 0.5).toFixed(2) + 'em';
        rot = (((i * 67) % 360) - 180) + 'deg';
        delay = ((i % 5) * 0.035).toFixed(2) + 's';
      } else {
        // 불꽃 스파크
        const dist = 2.4 + (i % 4) * 0.62;
        dx = (Math.cos(a) * dist).toFixed(2) + 'em';
        dy = (Math.sin(a) * dist * 0.82 - 0.5).toFixed(2) + 'em';
        rot = (((i * 67) % 360) - 180) + 'deg';
        delay = ((i % 5) * 0.035).toFixed(2) + 's';
      }
      out += '<i style="--dx:' + dx + ';--dy:' + dy + ';--rot:' + rot + ';--d:' + delay + '"></i>';
    }
    return out;
  }
  /* 라운드 13b: 강화 컷신 아트 — 모루 · 망치 · 균열 · 육각 보호막 (픽셀 DOM SVG) */
  const ENH_ANVIL_SVG = '<svg viewBox="0 0 64 44" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' +
    '<rect x="6" y="6" width="52" height="2" fill="#1c1a24"/><rect x="2" y="8" width="60" height="12" fill="#1c1a24"/>' +
    '<rect x="22" y="20" width="20" height="10" fill="#1c1a24"/><rect x="12" y="30" width="40" height="12" fill="#1c1a24"/>' +
    '<rect x="8" y="8" width="48" height="4" fill="#9a9ab0"/><rect x="4" y="10" width="56" height="6" fill="#70708a"/>' +
    '<rect x="6" y="14" width="50" height="4" fill="#55556c"/>' +
    '<rect x="24" y="20" width="16" height="8" fill="#55556c"/><rect x="26" y="20" width="4" height="8" fill="#70708a"/>' +
    '<rect x="14" y="32" width="36" height="3" fill="#70708a"/><rect x="16" y="35" width="32" height="5" fill="#4a4a5e"/></svg>';
  const ENH_HAMMER_SVG = '<svg viewBox="0 0 32 48" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' +
    '<rect x="13" y="12" width="6" height="36" fill="#1c1a24"/>' +
    '<rect x="14" y="13" width="4" height="33" fill="#8a5a2a"/><rect x="14" y="13" width="1" height="33" fill="#b07a40"/>' +
    '<rect x="2" y="2" width="28" height="16" fill="#1c1a24"/>' +
    '<rect x="4" y="4" width="24" height="5" fill="#e8eef4"/><rect x="4" y="9" width="24" height="5" fill="#aeb8c4"/><rect x="4" y="14" width="24" height="2" fill="#6f7a88"/>' +
    '<rect x="0" y="9" width="4" height="6" fill="#c9961a"/><rect x="28" y="9" width="4" height="6" fill="#c9961a"/></svg>';
  const ENH_CRACK_SVG = '<svg viewBox="0 0 64 32" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' +
    '<path d="M4 16 L14 12 L18 17 L26 11 L30 16 L36 10 L40 16 L48 12 L54 17 L60 14" fill="none" stroke="#1c1a24" stroke-width="2"/>' +
    '<path d="M18 17 L20 24 L24 27" fill="none" stroke="#1c1a24" stroke-width="2"/>' +
    '<path d="M36 10 L38 4 L43 2" fill="none" stroke="#1c1a24" stroke-width="2"/>' +
    '<path d="M30 16 L33 21 L30 26" fill="none" stroke="#1c1a24" stroke-width="2"/>' +
    '<path d="M5 15 L14 11 L18 16 L26 10 L30 15 L36 9 L40 15 L48 11 L54 16 L59 13" fill="none" stroke="#fff2a8" stroke-width="1" opacity=".65"/></svg>';
  const ENH_SHIELD_SVG = '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
    '<polygon points="32,3 56,16 56,44 32,61 8,44 8,16" fill="rgba(70,150,255,0.22)" stroke="#6ab6ff" stroke-width="3"/>' +
    '<polygon points="32,8 51,18.5 51,42 32,55 13,42 13,18.5" fill="none" stroke="#ffd94a" stroke-width="2"/>' +
    '<polygon points="32,3 56,16 32,29 8,16" fill="rgba(255,217,74,0.16)"/>' +
    '<line x1="32" y1="3" x2="32" y2="61" stroke="rgba(180,220,255,0.4)" stroke-width="1"/></svg>';
  const ENH_POP_TEXT = { success: '강화 성공!', fail: '강화 실패...', destroy: '강화 실패...', protected: '파괴 방지!' };
  function equipPickHTML(kind, item) {
    const def = equipKindDef(kind, item);
    const on = enhSelKind === kind && enhSelUid === item.uid;
    const st = Engine.getState();
    const eq = kind === 'armor' ? (st.player.armor[def.slot] === item.uid) : (st.player.equippedUid === item.uid);
    const sub = kind === 'armor'
      ? (def.slotName + ' · 강화 +' + (item.enh | 0) + ' · ' + CFG.equipStatLines(kind, def, item.enh).map(function (l) { return l.curText; }).join(' · '))
      : ('강화 +' + (item.enh | 0) + ' · 추가 ATK +' + Engine.weaponAtkDisplay(item));
    return '<button type="button" class="enh-pick' + (on ? ' on' : '') + '" data-pick-uid="' + item.uid + '" data-pick-kind="' + kind + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      '<img class="enh-pick-ico" src="' + Render.iconURL(kind === 'armor' ? item.defId : 'stick') + '" alt="">' +
      '<span class="enh-pick-main"><span class="enh-pick-name">' + esc(equipKindName(kind, item)) + (eq ? ' <em class="enh-eq">장착 중</em>' : '') + '</span>' +
      '<span class="enh-pick-sub">' + esc(sub) + '</span></span></button>';
  }
  /* [강화] 탭 최상위 화면 — 검(무기 강화) · 흉갑(보호구 강화) 정사각형 픽셀 아이콘 버튼 */
  function buildEnhanceRootHTML() {
    return '<div class="forge-types forge-types-root">' +
      '<button type="button" class="forge-type forge-type-big" data-forge-type="weapon" id="forge-type-weapon">' + uiIco('sword') + '<span>무기 강화</span></button>' +
      '<button type="button" class="forge-type forge-type-big" data-forge-type="armor" id="forge-type-armor">' + uiIco('armor') + '<span>보호구 강화</span></button>' +
      '</div>';
  }
  function buildForgeSelect(st, kind) {
    const list = kind === 'armor' ? st.armors : st.weapons;
    const sorter = function (arr) {
      const out = arr.slice();
      out.sort(function (a, b) {
        const da = equipKindDef(kind, a), db = equipKindDef(kind, b);
        if (forgeSort === 'rarity') return ((db.stars || 0) - (da.stars || 0)) || (CFG.GRADE_ORDER.indexOf(db.grade) - CFG.GRADE_ORDER.indexOf(da.grade)) || (b.enh - a.enh) || (a.uid - b.uid);
        if (forgeSort === 'enhance') return (b.enh - a.enh) || (a.uid - b.uid);
        return a.uid - b.uid;
      });
      return out;
    };
    const eqUid = kind === 'weapon' ? st.player.equippedUid : null;
    const others = list.filter(function (x) { return eqUid == null || x.uid !== eqUid; });
    const sorted = sorter(others);
    let html = '<div class="m-h">' + (kind === 'armor' ? '보호구를 선택해주세요' : '무기를 선택해주세요') + '</div>';
    html += '<div class="forge-sorts" id="forge-sorts"><span class="fs-label">정렬</span>' +
      [['rarity', '등급순'], ['enhance', '강화순'], ['recent', '획득순']].map(function (x) {
        return '<button type="button" class="fs-btn' + (forgeSort === x[0] ? ' on' : '') + '" data-sort="' + x[0] + '" aria-pressed="' + (forgeSort === x[0] ? 'true' : 'false') + '">' + x[1] + '</button>';
      }).join('') + '</div>';
    html += '<div class="enh-picks" id="forge-' + kind + '-list">';
    if (kind === 'weapon') { const eq = Engine.equippedWeapon(); if (eq) html += equipPickHTML('weapon', eq); }
    html += sorted.map(function (x) { return equipPickHTML(kind, x); }).join('');
    html += '</div>';
    html += '<div class="enh2-actions"><button type="button" class="pix-btn primary" id="btn-pick-go" ' + ((enhSelKind !== kind || enhSelUid == null) ? 'disabled' : '') + '>강화하기</button></div>';
    return html;
  }
  function buildEnhanceStep2(st, near) {
    const kind = enhSelKind || 'weapon';
    const list = kind === 'armor' ? st.armors : st.weapons;
    const w = list.find(function (x) { return x.uid === enhSelUid; });
    const anim = enhAnim && enhAnim.phase ? enhAnim.phase : 'idle';
    const snap = (!w && enhAnim && enhAnim.snap) ? enhAnim.snap : null;
    if (!w && !snap) { forgeScreen = kind === 'armor' ? 'armorSelect' : 'weaponSelect'; return buildForgeSelect(st, kind); }
    const def = kind === 'armor' ? CFG.ARMORS[w ? w.defId : snap.defId] : CFG.WEAPONS[w ? w.defId : snap.defId];
    const enhBefore = (anim !== 'idle' && enhAnim.snap) ? enhAnim.snap.enh : (w ? w.enh : snap.enh);
    const baseName = def.name + ' ' + CFG.starsOf(def.stars || 1);
    const m = CFG.weaponStars(def);
    const n = enhBefore + 1;
    const coeff = def.coeff != null ? def.coeff : 1;
    const cost = CFG.Enhance.stoneCost(n, coeff);
    const keys = Object.keys(CFG.STONES).filter(function (k) { return CFG.STONES[k].stars === m; });
    if (!enhSelStone || !CFG.STONES[enhSelStone] || CFG.STONES[enhSelStone].stars !== m) enhSelStone = keys[0] || null;
    const selKey = enhSelStone, sel = selKey ? CFG.STONES[selKey] : null;
    const ownedRaw = selKey ? (st.stones[selKey] || 0) : 0;
    const owned = anim !== 'idle' ? ownedRaw + cost : ownedRaw;
    const ps = CFG.Enhance.successRate(n), pf = CFG.Enhance.failRate(n), pd = CFG.Enhance.destroyRate(n);
    const canDestroy = pd > 0;
    const protNeed = CFG.PROTECT.need(n);
    const resAdd = (anim !== 'idle' && enhAnim && enhAnim.res && enhAnim.res.protected) ? (enhAnim.res.protectUsed || protNeed) : 0;
    const protCount = CFG.PROTECT.countApplicable(st.items, m) + resAdd;
    const hasProtect = protCount >= protNeed;
    const useProtect = canDestroy && enhProtect;
    const busy = enhBusy;
    const canDo = near && !busy && !!w && !!sel && sel.stars === m && ownedRaw >= cost && (!useProtect || hasProtect) && enhBefore < CFG.Enhance.MAX;
    const lines = CFG.equipStatLines(kind, def, enhBefore);
    let html = '<div class="enh2 enh-v012" data-step="enhance" data-anim="' + anim + '" data-kind="' + kind + '">';
    html += '<div class="enh2-head"><button type="button" class="pix-btn small" id="enh2-back" ' + (busy ? 'disabled' : '') + '>← ' + (kind === 'armor' ? '보호구 선택' : '무기 선택') + '</button>' +
      '<span class="enh2-target" id="enh-title">' + esc(baseName) + '</span><span class="enh2-grade" id="enh-cur">현재 강화 : +' + enhBefore + '</span></div>';
    html += '<div class="enh2-stage' + (anim !== 'idle' ? ' anim-' + anim : '') + '" id="enh-stage" data-anim="' + anim + '">' +
      '<div class="enh2-fx" aria-hidden="true"></div>' +
      '<div class="enh2-floor" aria-hidden="true"></div>' +
      '<div class="enh2-anvil" aria-hidden="true">' + ENH_ANVIL_SVG + '</div>' +
      '<img class="enh2-weapon" src="' + Render.iconURL(kind === 'armor' ? (w ? w.defId : snap.defId) : 'stick') + '" alt="">' +
      '<div class="enh2-hammer" aria-hidden="true">' + ENH_HAMMER_SVG + '</div>' +
      '<div class="enh2-impact" aria-hidden="true"></div>' +
      '<div class="enh2-ring" aria-hidden="true"></div>' +
      '<div class="enh2-sparks" aria-hidden="true">' + enhFxSpans('spark', 16, 0.3) + '</div>' +
      '<div class="enh2-stars" aria-hidden="true">' + enhFxSpans('star', 10, 0.8) + '</div>' +
      '<div class="enh2-smoke" aria-hidden="true">' + enhFxSpans('smoke', 8, 0.9) + '</div>' +
      '<div class="enh2-cracks" aria-hidden="true">' + ENH_CRACK_SVG + '</div>' +
      '<div class="enh2-shards" aria-hidden="true">' + enhFxSpans('shard', 16, 0.5) + '</div>' +
      '<div class="enh2-shield" aria-hidden="true">' + ENH_SHIELD_SVG + '</div>' +
      '<div class="enh2-flash" aria-hidden="true"></div>' +
      (anim !== 'idle' && ENH_POP_TEXT[anim] ? '<div class="enh2-pop" id="enh-pop" aria-hidden="true">' + ENH_POP_TEXT[anim] + '</div>' : '') +
      '</div>';
    if (enhLog && enhLog.lines && enhLog.lines.length) {
      html += '<div class="enh2-banner m-log ' + (enhLog.cls || '') + '" id="enh-banner">' + enhLog.lines.map(function (t, i) { return '<div class="enh-res-line' + (i === 0 ? ' head' : '') + '">' + esc(t) + '</div>'; }).join('') + '</div>';
    } else if (busy) {
      html += '<div class="enh2-banner m-log" id="enh-banner">강화 중…</div>';
    }
    html += '<div class="enh-cmp" id="enh-compare">';
    html += '<div class="enh-cmp-col cur"><div class="enh-cmp-h">현재 효과</div>' + (lines.length ? lines.map(function (l) { return '<div class="enh-cmp-line" data-stat="' + l.key + '">' + esc(l.curText) + '</div>'; }).join('') : '<div class="m-note">능력치 없음</div>') + '</div>';
    html += '<div class="enh-cmp-col next"><div class="enh-cmp-h">다음 강화 효과' + (enhBefore < CFG.Enhance.MAX ? ' (+' + n + ')' : '') + '</div>' +
      (enhBefore >= CFG.Enhance.MAX ? '<div class="m-note">최대 강화(+' + CFG.Enhance.MAX + ')입니다.</div>' : lines.map(function (l) { return '<div class="enh-cmp-line" data-stat="' + l.key + '">' + esc(l.nextText) + '</div>'; }).join('')) + '</div>';
    html += '</div>';
    html += '<div class="enh-prob-h">강화 확률' + (enhBefore >= CFG.Enhance.MAX ? ' — 최대 강화' : ' (+' + n + ' 목표)') + '</div>';
    html += '<div class="m-enhgrid"><div class="m-enhcell ok"><small>성공 : </small><b id="enh-ps">' + fprob(ps) + '%</b></div>' +
      '<div class="m-enhcell fail"><small>실패 : </small><b id="enh-pf">' + fprob(pf) + '%</b></div>' +
      '<div class="m-enhcell dest"><small>파괴 : </small><b id="enh-pd">' + fprob(pd) + '%</b></div></div>';
    html += '<div class="enh2-mat-h">강화 재료</div>';
    html += '<div class="enh2-stones">';
    CFG.STONE_ORDER.forEach(function (k) {
      const it = CFG.STONES[k];
      const match = it.stars === m;
      const on = match && k === selKey;
      html += '<button type="button" class="enh2-stone-btn' + (on ? ' on' : '') + (match ? '' : ' off') + '" data-enh-stone="' + k + '"' + (match && !busy ? '' : ' disabled') + ' aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<img src="' + Render.iconURL(k) + '" alt=""><span class="enh2-sb-stars">' + stoneStars(k) + '</span>' +
        '<span class="enh2-sb-tag">' + (match ? ((st.stones[k] || 0) >= cost ? '사용 가능' : '부족') : '등급 불일치') + '</span></button>';
    });
    html += '</div>';
    html += '<div class="enh2-line' + (owned >= cost ? '' : ' lack') + '" id="enh2-stone"><img class="enh-stone-ico" src="' + Render.iconURL(selKey || 'common') + '" alt="">' +
      '<span class="enh2-stone-name">' + (sel ? (esc(sel.name) + ' <span class="stars-inline">' + stoneStars(selKey) + '</span>') : '') + '</span>' +
      '<span class="enh2-stone-have">필요 강화석 : <b id="enh-need">' + cost + '개</b> · 보유 강화석 : <b id="enh-have">' + owned + '개</b></span></div>';
    if (canDestroy || enhBefore >= CFG.Enhance.MAX) {
      const lackCheck = useProtect && !hasProtect;
      const protStatus = (useProtect && hasProtect) ? ('소모 예정 : ' + protNeed + '장') : ('보유 ' + protCount + '장 · 필요 ' + protNeed + '장');
      const lackMsg = protCount === 0 ? '사용할 수 있는 파괴 방지권이 없습니다.' : ('적용 가능한 방지권이 부족합니다. (보유 ' + protCount + '장 / 필요 ' + protNeed + '장)');
      html += '<div class="enh2-protect-box" id="enh2-protect-box">' +
        '<div class="enh2-prot-head"><span class="enh2-p-label">파괴 방지권 (' + CFG.starsOf(m) + ' 장비)</span><span class="enh2-prot-pick" id="enh2-prot-pick">' + protStatus + '</span></div>' +
        '<label class="enh2-protect' + (lackCheck ? ' lack' : '') + (busy ? ' busy' : '') + '" id="enh2-protect"><input type="checkbox" id="enh-protect" ' + (useProtect ? 'checked' : '') + (busy ? ' disabled' : '') + '>' +
        '<span class="enh2-p-label">파괴 방지권 사용</span><span class="enh2-protect-info">' + protStatus + '</span></label>';
      if (lackCheck) html += '<div class="enh2-prot-note lack" id="enh2-prot-note">' + lackMsg + ' 체크를 해제하면 방지권 없이 강화할 수 있어요.</div>';
      else if (useProtect && hasProtect) html += '<div class="enh2-prot-note" id="enh2-prot-note">파괴 판정 시 파괴 방지권 ' + protNeed + '장 소모 (성공·실패 시 미소모 · 방지 시 실패 처리·단계 유지)</div>';
      else if (!hasProtect) html += '<div class="enh2-prot-note" id="enh2-prot-note">' + lackMsg + '</div>';
      html += '</div>';
    }
    html += '<div class="enh2-actions"><button type="button" class="pix-btn primary" id="btn-do-enhance" ' + (canDo ? '' : 'disabled') + '>' + (busy && anim === 'attempt' ? '강화 중…' : (enhBefore >= CFG.Enhance.MAX ? '최대 강화 (+' + CFG.Enhance.MAX + ')' : '강화하기')) + '</button></div>';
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
      if (forgeScreen === 'weaponSelect' || forgeScreen === 'armorSelect') {
        const near = nearBlacksmith();
        const kind = forgeScreen === 'armorSelect' ? 'armor' : 'weapon';
        if (!near) html += '<div class="m-log bad" style="margin-bottom:.45em">브론에게 가까이 가야 강화할 수 있어요. (초록샘 마을 · 브론 곁)</div>';
        const list = kind === 'armor' ? st.armors : st.weapons;
        if (!list.length) {
          html += '<div class="m-note">' + (kind === 'armor' ? '강화할 보호구가 없어요. 마커스의 무기 상점에서 보호구를 먼저 구매하세요.' : '강화할 무기가 없어요. 마커스의 무기 상점에서 막대기를 먼저 구매하세요.') + '</div>';
        } else {
          html += buildForgeSelect(st, kind);
        }
      } else if (forgeScreen === 'weaponEnhance' || forgeScreen === 'armorEnhance') {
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
        if (forgeTab === 'enhance') { enhAnim = null; enhLog = { lines: [], cls: '' }; }
        buildForge();
      };
    });
    el.modalBody.querySelectorAll('[data-forge-type]').forEach(function (b) {
      b.onclick = function () {
        if (enhBusy) return;
        forgeType = b.dataset.forgeType;
        enhSelKind = forgeType; enhSelUid = null;
        forgeScreen = forgeType === 'armor' ? 'armorSelect' : 'weaponSelect';
        buildForge();
      };
    });
    el.modalBody.querySelectorAll('[data-sort]').forEach(function (b) {
      b.onclick = function () { forgeSort = b.dataset.sort; buildForge(); };
    });
    el.modalBody.querySelectorAll('[data-pick-uid]').forEach(function (b) {
      b.onclick = function () {
        if (enhBusy) return;
        enhSelKind = b.dataset.pickKind || 'weapon'; enhSelUid = +b.dataset.pickUid; enhSelStone = null; enhLog = { lines: [], cls: '' };
        buildForge();
      };
    });
    const go = $('btn-pick-go');
    if (go) go.onclick = function () {
      if (enhSelUid == null) return;
      forgeScreen = enhSelKind === 'armor' ? 'armorEnhance' : 'weaponEnhance'; enhSelStone = null; enhAnim = null; enhLog = { lines: [], cls: '' };
      buildForge();
    };
    const back = $('enh2-back');
    if (back) back.onclick = function () {
      if (enhBusy) return;
      forgeScreen = enhSelKind === 'armor' ? 'armorSelect' : 'weaponSelect'; enhAnim = null; enhLog = { lines: [], cls: '' };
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
    if (!nearBlacksmith()) { enhLog = { lines: ['브론 곁에서만 강화할 수 있어요.'], cls: 'bad' }; buildForge(); return; }
    const kind = enhSelKind || 'weapon';
    const _st = Engine.getState();
    const _list = kind === 'armor' ? _st.armors : _st.weapons;
    const _w = _list.find(function (x) { return x.uid === enhSelUid; });
    const _snap = _w ? { defId: _w.defId, enh: _w.enh } : null;
    const res = Engine.enhanceEquipment(kind, enhSelUid, enhSelStone, { protect: enhProtect });
    if (!res.ok) {
      let msg = '강화할 수 없어요.';
      if (res.reason === 'stones') msg = '강화석이 부족해요. (' + CFG.STONES[res.stone].name + ' ' + res.need + '개 필요)';
      else if (res.reason === 'star') msg = '이 장비와 같은 별 수의 강화석만 쓸 수 있어요.';
      else if (res.reason === 'protect') msg = res.message || '사용할 수 있는 파괴 방지권이 부족합니다.';
      else if (res.reason === 'max') msg = '이미 최대 강화(+' + CFG.Enhance.MAX + ')입니다.';
      else if (res.reason === 'weapon') msg = '강화할 장비가 없어요.';
      enhLog = { lines: [msg], cls: 'bad' };
      buildForge(); return;
    }
    enhBusy = true;
    enhAnim = { phase: 'attempt', res: res, snap: _snap, kind: kind };
    enhLog = { lines: [], cls: '' };
    buildForge();
    clearEnhTimers();
    // 1단계: 강화 시도 연출 — 모루 위 망치 3연타 임팩트 (0.85초)
    enhTimers.push(setTimeout(function () {
      if (!enhAnim || !enhAnim.res) return;
      const r2 = enhAnim.res;
      const def = kind === 'armor' ? CFG.ARMORS[r2.defId] : CFG.WEAPONS[r2.defId];
      const nameS = def.name + ' ' + CFG.starsOf(def.stars || 1);
      const lines = CFG.equipStatLines(kind, def, r2.result === 'success' ? r2.n : r2.prev);
      if (r2.result === 'success') {
        enhLog = { lines: ['강화 성공!', nameS + ' +' + r2.prev + ' → +' + r2.n].concat(lines.map(function (l) { return l.curText; })), cls: 'ok' };
        toast('강화 성공! ' + nameS + ' +' + r2.n);
      } else if (r2.result === 'protected') {
        enhLog = { lines: ['강화 실패...', '파괴 방지권이 사용되어 장비가 보존되었습니다.', '강화 단계는 유지됩니다.'], cls: 'protect' };
        toast('강화 실패... 파괴 방지권이 사용되어 장비가 보존되었습니다.');
      } else if (r2.result === 'destroy') {
        enhLog = { lines: ['강화 실패...', '장비가 파괴되었습니다.'], cls: 'bad' };
        toast('강화 실패... 장비가 파괴되었습니다.');
      } else {
        enhLog = { lines: ['강화 실패...', '강화 단계가 유지됩니다.'], cls: '' };
        toast('강화 실패... 강화 단계가 유지됩니다.');
      }
      enhAnim = { phase: r2.result, res: r2, snap: enhAnim.snap, kind: kind };
      buildForge();
      // 2단계: 결과 연출이 끝나면 다시 조작 가능 (파괴된 장비는 선택 화면으로 복귀)
      enhTimers.push(setTimeout(function () {
        enhBusy = false; enhAnim = null;
        if (r2.result === 'destroy') { enhSelUid = null; forgeScreen = kind === 'armor' ? 'armorSelect' : 'weaponSelect'; }
        buildForge();
      }, 1400));
    }, 850));
  }


  /* ============================================================
   * 공통 대화 시스템 (12.28) — 왼쪽 초상화 + 하단 대화창
   *  · 타이핑 효과 → 클릭/Space/Enter로 스킵 → 다음 대사
   *  · 대화창 우측 상단 [대화 로그] (진행 상태 유지 · 이벤트 전파 차단)
   * ============================================================ */
  /* 0.3v: 중도트 초상화 PNG (assets/portraits/*.png) — NPC 대화창 왼쪽 img[src] */
  function portraitURL(look) {
    const src = (global.SL.Art && global.SL.Art.portraitSrc) ? global.SL.Art.portraitSrc(look) : null;
    if (src) return src;
    if (portraitCache[look]) return portraitCache[look];
    const c = document.createElement('canvas'); c.width = 28; c.height = 40;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    global.SL.Art.drawNpc(x, look, 14, 36, 0);
    portraitCache[look] = c.toDataURL();
    return portraitCache[look];
  }
  function drawDialoguePortrait(look) {
    const c = el.dlgPortrait; if (!c) return;
    const src = (global.SL.Art && global.SL.Art.portraitSrc) ? global.SL.Art.portraitSrc(look) : null;
    if (c.tagName === 'IMG') {
      if (src) { c.src = src; c.alt = ''; c.dataset.look = look || ''; }
      return;
    }
    // 레거시 canvas 폴백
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

  /* ---------- 경호원 — 모험가의 증표(칠흑빛 점액) 보여주기 / 봉인된 길 (라운드 13) ---------- */
  function openGuardDialogue() {
    const st = Engine.getState();
    if (!st) return;
    const unlocked = !!(st.flags.gateUnlocked || st.flags.pathOpen);
    const have = st.items.slime_black || 0;
    if (unlocked && st.quests.main !== 10 && !st.flags.guardShown) {
      startDialogue('guard', ['이미 자격을 확인했군. 통과하게.'], function () { endDialogue(); });
      return;
    }
    if (have < 1) {
      const lines = ['잠깐. 이 앞은 아무나 들어갈 수 없네.', '모험가의 증표를 가진 자만 통과할 수 있어.', '증표가 없군. 준비가 되면 다시 오게.'];
      startDialogue('guard', lines, function () {
        if (st.quests.main === 10) showDialogueActions([{ id: 'guard-close-btn', label: '닫기', act: function () { endDialogue(); } }]);
        else endDialogue();
      });
      return;
    }
    startDialogue('guard', ['잠깐. 이 앞은 아무나 들어갈 수 없네.', '모험가의 증표를 가진 자만 통과할 수 있어.', '칠흑빛 점액… 모험가의 증표를 가져왔군! 보여주겠는가?'], function () {
      showDialogueActions([
        { id: 'guard-submit-btn', label: '보여주기', primary: true, act: onGuardSubmit },
        { id: 'guard-cancel-btn', label: '취소', act: function () { startDialogue('guard', ['마음이 바뀌면 다시 오게.'], function () { endDialogue(); }); } },
      ]);
    });
  }
  function onGuardSubmit() {
    withLock(function () {
      const r = Engine.submitGate();
      if (!r.ok) {
        toast('모험가의 증표(칠흑빛 점액)가 부족해요. (1개 필요)'); Audio.play('deny');
        startDialogue('guard', ['증표가 없군. 준비가 되면 다시 오게.'], function () { endDialogue(); });
        return;
      }
      updateHud();
      startDialogue('guard', ['훌륭하다! 진정한 모험가로 인정하지. 다음 지역으로 가는 길을 열어 주마.'], function () {
        endDialogue();
        toast('경호원이 길을 열어 주었습니다! 다음 지역은 준비 중입니다.');
      });
    });
  }

  /* ---------- 포탈지기 스누즈 — 초록샘 마을 귀환서 판매 (라운드 13) ---------- */
  let snoozeShopFirst = false;
  function runSnoozeTalk() {
    const st = Engine.getState();
    if (!st) return;
    if (!st.flags.diedOnce) {
      startDialogue('snooze', ['쿨쿨… (자는 것 같다)'], function () { endDialogue(); Engine.endSnoozeEvent(); });
      return;
    }
    snoozeShopFirst = !st.flags.scrollBoughtOnce;
    if (snoozeShopFirst) {
      startDialogue('snooze', ['이봐, 젊은 모험가.', '위험한 상황이거나 빨리 이동해야 할 때, 있지 않아?', '내가 그 때 유용한 물건이 있거든. 사용하자마자 이 마을로 이동이 된다고. 게으름뱅이인 나에게 안성맞춤이지.', '구매하겠어?'], function () {
        endDialogue(); openSnoozeShop();
      });
    } else {
      startDialogue('snooze', ['마을 귀환서가 필요한거지?'], function () { endDialogue(); openSnoozeShop(); });
    }
  }
  function onSnoozeBlock() {
    if (dlg || modalOpen) return;
    runSnoozeTalk();
  }
  function openSnoozeShop() {
    openModal('포탈지기 스누즈');
    shopCtx = { npcId: 'snooze', kind: 'snooze', beforeMain: snoozeShopFirst ? 'first' : 'again' };
    buildSnoozeShop();
  }
  function buildSnoozeShop() {
    const st = Engine.getState();
    const it = CFG.ITEMS.return_scroll;
    const price = CFG.PROVISIONAL.RETURN_SCROLL_PRICE;
    let html = '<div class="m-gold">보유 골드 : <b>' + f2(st.player.gold) + ' G</b></div>';
    html += '<div class="m-row"><img class="ico" src="' + Render.iconURL('return_scroll') + '" alt=""><div class="m-main"><div class="m-name">' + esc(it.name) + '<span class="m-tag on">보유 ' + f2(st.items.return_scroll || 0) + '개</span></div><div class="m-sub">초록샘 마을로 즉시 이동 · 보스룸 사용 불가</div></div>' +
      '<div class="m-act"><span class="m-price">가격 ' + f2(price) + 'G</span><button type="button" class="pix-btn primary" data-buy="scroll" ' + (st.player.gold >= price ? '' : 'disabled') + '>구매</button></div></div>';
    html += '<div class="m-foot"><button type="button" class="pix-btn" id="shop-close-btn">닫기</button></div>';
    el.modalBody.innerHTML = html;
    el.modalBody.querySelectorAll('[data-buy="scroll"]').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        withLock(function () {
          const r = Engine.buyReturnScroll();
          if (!r.ok) { toast('골드가 부족해요. (' + f2(r.need) + ' G 필요)'); Audio.play('deny'); }
          buildSnoozeShop();
        });
      };
    });
    const sc = $('shop-close-btn');
    if (sc) sc.onclick = function () { onModalCloseRequest(); };
  }
  function afterSnoozeShop(wasFirst) {
    const st = Engine.getState();
    const bought = !!(st && st.flags.scrollBoughtOnce);
    let lines;
    if (wasFirst && bought) lines = ['필요할 때 언제나 와.', '당신의 모험에 행운이 있기를!'];
    else if (wasFirst) lines = ['당신의 모험에 행운이 있기를!'];
    else lines = ['…행운이 있기를!'];
    startDialogue('snooze', lines, function () { endDialogue(); Engine.endSnoozeEvent(); });
  }

  /* ---------- 상점·대장간 마감 후 퀘스트 연출 대사 (라운드 13) ---------- */
  function afterModalNpcClose(npcId, beforeMain) {
    const st = Engine.getState();
    if (!st) return false;
    if (npcId === 'loot_merchant' && beforeMain === 3 && st.quests.main >= 4) {
      startDialogue('loot_merchant', ['헤헤… 다음에 또 팔아줘~'], function () { endDialogue(); });
      return true;
    }
    if (npcId === 'potion_merchant' && beforeMain === 4 && st.quests.main >= 5 && !st.flags.sylviaGiftShown) {
      st.flags.sylviaGiftShown = true;
      startDialogue('potion_merchant', ['처음 보는 분이신 것 같은데 선물로 빛나는 전리품을 하나 드릴게요!', '빛나는 녹색빛 점액을 획득했다!', '빛나는 전리품은 몬스터가 쓰러질 때 20번에 한번 꼴로 나오는 귀한 물건이에요!', '무기를 강화시켜주는 강화석으로 만들 수 있죠. 한번 브론에게 가보세요!', '그러면 다음에 또 오세요~ 이왕이면 안다치는게 좋지만!'], function () { endDialogue(); });
      return true;
    }
    if (npcId === 'blacksmith' && beforeMain === 5 && st.quests.main >= 6) {
      startDialogue('blacksmith', ['일반 강화석★을 획득했다!'], function () { endDialogue(); });
      return true;
    }
    if (npcId === 'blacksmith' && beforeMain === 6 && st.quests.main >= 7) {
      startDialogue('blacksmith', ['크하하하하! 성공이라고!', '무기를 강화하려면 언제든 날 찾아와라!'], function () { endDialogue(); });
      return true;
    }
    return false;
  }

  /* ============================================================
   * NPC 대화 / 상점 (라운드 13 — 새 퀘스트 대사 반영)
   * ============================================================ */
  function openNpc(npcId) {
    const npc = W.NPCS[npcId];
    if (!npc) return;
    const st = Engine.getState();
    if (!st) return;
    // 2026-12-29 라운드 13: NPC 상호작용은 반드시 플레이어가 가까이 다가섰을 때만 가능 (원거리 클릭·단축키 불가)
    const npcMap = npc.map || 'town';
    if (st.player.map !== npcMap || Math.abs(npc.x - Engine.P.x) > 42) {
      toast('가까이 다가가야 말을 걸 수 있어요.');
      return;
    }
    if (Engine.npcLocked && Engine.npcLocked(npcId)) {
      if (!st.quests.mainDone[0]) toast('마커스에게 먼저 말을 걸어보자!');
      else toast('아직 ' + npc.name + '에게 말을 걸 수 없어요.');
      Audio.play('deny');
      return;
    }
    if (npcId === 'snooze') { runSnoozeTalk(); return; }
    if (npcId === 'guard') { openGuardDialogue(); return; }
    if (npcId === 'weapon_merchant') { marcusTalk(); return; }
    if (npcId === 'loot_merchant') { aldricTalk(); return; }
    if (npcId === 'potion_merchant') { sylviaTalk(); return; }
    if (npcId === 'blacksmith') { bronTalk(); return; }
    const lines = (npc.greet && npc.greet.length) ? npc.greet.slice() : [];
    startDialogue(npcId, lines, function () { endDialogue(); openShopScreen(npcId); });
  }
  function marcusTalk() {
    const st = Engine.getState();
    const m = st.quests.main;
    if (m === 0) {
      startDialogue('weapon_merchant', ['음? 못보던 얼굴인데. 이 마을에는 왜 온거지?', '하하하! 그 꼴로 모험을 떠난다니!', '…그대의 모험의 대한 열정은 눈빛으로도 느껴지는군.', '이 막대기라도 가져가지! 공짜로 주마!', '막대기★를 획득했다!'], function () {
        endDialogue();
        Engine.questProg('talk', 'weapon_merchant', 1);
        updateHud();
      });
      return;
    }
    if (m === 1) {
      startDialogue('weapon_merchant', ['음? 막대기를 아직 장착하지 않았군.', '장비 창(X)에서 막대기를 장착해보게!'], function () { endDialogue(); });
      return;
    }
    startDialogue('weapon_merchant', ['마커스의 호화로운 무기 상점! 어떤 게 필요한가?'], function () { endDialogue(); openShop('weapon_merchant'); });
  }
  function aldricTalk() {
    const st = Engine.getState();
    if (st.quests.main === 3) {
      startDialogue('loot_merchant', ['넌 뭐야… 처음보는데…', '그, 그건…! 그린 슬라임의 점액??', '그거 나한테 팔면 안돼? 내가 슬라임을 엄청 좋아하거든~'], function () {
        endDialogue(); openShop('loot_merchant');
      });
      return;
    }
    startDialogue('loot_merchant', ['슬라임의 전리품… 나한테 팔아!'], function () { endDialogue(); openShop('loot_merchant'); });
  }
  function sylviaTalk() {
    const st = Engine.getState();
    const m = st.quests.main;
    if (m === 4 && !st.flags.sylviaM5Intro) {
      st.flags.sylviaM5Intro = true;
      startDialogue('potion_merchant', ['안녕하세요~ 저는 실비아에요~', 'HP 물약을 팔고 있어요! 새로운 물약도 개발중이랍니다~', '물약, 필요하시죠? 한번 구매해보세요~'], function () {
        endDialogue(); openShop('potion_merchant');
      });
      return;
    }
    const ev = Engine.sylviaEvent();
    if (ev && ev.type === 'intro') {
      const q = Engine.findSub(ev.id);
      const lines = ev.id === 'sq1'
        ? ['하아~', '요즘 신약을 개발하는데, 아이디어가 안떠올라요…', '혹시 빛나는 황색빛 점액을 구해다 주실 수 있나요?', '뭔가 엄청난 영감을 줄 것 같아요!']
        : ['하아~', '하아아아아~~', '신약을 더 개발해야 하는데, 그때만큼의 아이디어가 안떠올라요…', '혹시 빛나는 적색빛 점액을 구해다 주실 수 있나요?', '뭔가 더 엄청나고 신비로 영감을 줄 것 같아요!'];
      startDialogue('potion_merchant', lines, function () {
        endDialogue();
        Engine.sylviaIntro(ev.id);
        toast('서브 퀘스트 수령: 「' + q.title + '」');
      });
      return;
    }
    if (ev && ev.type === 'show') {
      const lines = ev.id === 'sq1'
        ? ['오! 이게 바로 빛나는 황색빛 점액…!', '옐로우 슬라임이 날리는 투사체의 원리를 알 수 있을지도…', '…', '!!!', '영감이… 떠올랐어요!', '신약은 바로바로… 하위 신속 물약!', '이걸 마시면 옐로우 슬라임의 투사체처럼 우리도 빨라지는 거예요!']
        : ['오오오!!! 이게 바로 빛나는 적색빛 점액…!', '엄청 작게까지 분열되는 기능이 있군요…', '…', '!!!', '영감이… 떠올랐어요!', '제 2의 신약은 바로바로… 하위 캡슐형 HP 물약!', '작게 들고 다닐 수 있는 캡슐형 물약이예요! 더 빠르고 간단하게!'];
      startDialogue('potion_merchant', lines, function () {
        endDialogue();
        const r = Engine.sylviaShow(ev.id);
        if (r.ok) {
          toast('「' + Engine.findSub(ev.id).title + '」 완료! ' + (r.unlockPotion === 'speed_potion' ? '하위 신속 물약' : '하위 캡슐형 HP 물약') + ' 상점 해금!');
          Audio.play('quest');
        }
      });
      return;
    }
    startDialogue('potion_merchant', ['안녕하세요~ 저는 실비아에요~'], function () { endDialogue(); openShop('potion_merchant'); });
  }
  function bronTalk() {
    const st = Engine.getState();
    const m = st.quests.main;
    if (m === 5) {
      startDialogue('blacksmith', ['너! 꽤 귀한 것을 가지고 있는걸!', '그걸 나 브론님께서 강화석으로 바꿔주도록 하지!'], function () {
        endDialogue(); openForge({ tab: 'stone', near: true });
      });
      return;
    }
    if (m === 6) {
      startDialogue('blacksmith', ['내가 방금 주긴 했지만… 그 강화석 한번 줘볼래?', '내가 너가 지닌 막대기를 더 강하게 만들어주지!'], function () {
        endDialogue(); openForge({ tab: 'enhance', near: true });
      });
      return;
    }
    startDialogue('blacksmith', ['나는 초록샘 마을의 최고 대장간 브론일세!'], function () { endDialogue(); openForge({ near: true }); });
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
    let body = '<div class="dlg-text">' + npc.lines[0] + '</div><div class="dlg-btns"><button class="pix-btn" data-act="close">닫기</button></div>';
    el.modalBody.innerHTML = '<div class="dlg"><img class="dlg-portrait" src="' + portraitURL(npc.look) + '" alt=""><div class="dlg-main"><div class="dlg-name">' + npc.name + '</div>' + body + '</div></div>';
    el.modalBody.querySelectorAll('[data-act="close"]').forEach(function (b) { b.onclick = closeModal; });
  }

  function shopTitleOf(npc) { return npc.shopTitle || (npc.name + '의 상점'); }
  function openShop(npcId) {
    const npc = W.NPCS[npcId];
    if (!npc) return;
    openModal(shopTitleOf(npc));
    shopCtx = { npcId: npcId, kind: 'shop', beforeMain: Engine.getState().quests.main };
    buildShop(npcId);
  }
  function buildShop(npcId) {
    const st = Engine.getState();
    let html = '<div class="m-gold">보유 골드 : <b>' + f2(st.player.gold) + ' G</b></div>';
    if (npcId === 'weapon_merchant') {
      const price = CFG.PROVISIONAL.STICK_PRICE;
      const pk = CFG.PROTECT_KEY;
      const pr = CFG.ITEMS[pk], pprice = pr.price, phave = st.items[pk] || 0;
      html += '<div class="m-row">' + ico('stick') + '<div class="m-main"><div class="m-name">' + esc(CFG.weaponDisplayName({ defId: 'STICK', enh: 0 })) + '</div><div class="m-sub">추가 공격력 +5 · 고유 스킬 「메가 스매시」</div></div>' +
        '<div class="m-act"><span class="m-price">' + f2(price) + ' G</span><button type="button" class="pix-btn primary" data-buy="stick" ' + (st.player.gold >= price ? '' : 'disabled') + '>구매</button></div></div>' +
        '<div class="m-row">' + ico(pk) + '<div class="m-main"><div class="m-name">' + esc(pr.name) + '<span class="m-tag">무기 파괴 방지권</span><span class="m-tag on">보유 ' + f2(phave) + '개</span></div><div class="m-sub">' + esc(pr.desc) + ' · +6~10 1장 · +11~15 2장 · +16~20 3장 · +21~25 4장 · +26~30 5장</div></div>' +
        '<div class="m-act"><span class="m-price">' + f2(pprice) + ' G</span><button type="button" class="pix-btn primary" data-buy="protect" ' + (st.player.gold >= pprice ? '' : 'disabled') + '>구매</button></div></div>';
      // 보호구 4종 (라운드 13)
      CFG.ARMOR_ORDER.forEach(function (k) {
        const a = CFG.ARMORS[k];
        const haveN = st.armors.filter(function (x) { return x.defId === k; }).length;
        const statTxt = a.addHp ? ('추가 HP ' + a.addHp) : ('추가 이동속도 ' + a.moveSpeedPct + '%');
        html += '<div class="m-row" data-armor-row="' + k + '"><img class="ico" src="' + Render.iconURL(k) + '" alt=""><div class="m-main"><div class="m-name">' + esc(a.name) + ' ' + CFG.starsOf(a.stars) + '<span class="m-tag">' + a.slotName + ' 보호구</span>' + (haveN ? '<span class="m-tag on">보유 ' + haveN + '개</span>' : '') + '</div><div class="m-sub">' + statTxt + ' · ' + esc(a.desc) + '</div></div>' +
          '<div class="m-act"><span class="m-price">' + f2(a.price) + ' G</span><button type="button" class="pix-btn primary" data-buy-armor="' + k + '" ' + (st.player.gold >= a.price ? '' : 'disabled') + '>구매</button></div></div>';
      });
    } else if (npcId === 'potion_merchant') {
      const price = CFG.POTION.price;
      html += '<div class="m-row">' + ico('potion') + '<div class="m-main"><div class="m-name">' + esc(CFG.POTION.name) + '<span class="m-tag on">보유 ' + f2(st.player.potions) + '개</span></div><div class="m-sub">최대 HP의 ' + f2(CFG.POTION.healPct * 100) + '% 회복 · 쿨타임 ' + CFG.POTION.cooldown + '초</div></div>' +
        '<div class="m-act"><span class="m-price">' + f2(price) + ' G</span><button type="button" class="pix-btn primary" data-buy="potion" ' + (st.player.gold < price ? 'disabled' : '') + '>구매</button></div></div>';
      if (st.quests.subs.sq1 === 'done') {
        const sp = CFG.ITEMS.speed_potion, sprice = sp.price;
        html += '<div class="m-row" data-potion-row="speed_potion">' + ico('speed_potion') + '<div class="m-main"><div class="m-name">' + esc(sp.name) + '<span class="m-tag on">보유 ' + f2(st.items.speed_potion || 0) + '개</span></div><div class="m-sub">5분간 이동속도 ×' + CFG.POTION_EXTRA.speed.mult + '</div></div>' +
          '<div class="m-act"><span class="m-price">' + f2(sprice) + ' G</span><button type="button" class="pix-btn primary" data-buy="speed_potion" ' + (st.player.gold < sprice ? 'disabled' : '') + '>구매</button></div></div>';
      }
      if (st.quests.subs.sq2 === 'done') {
        const cp = CFG.ITEMS.capsule_potion, cprice = cp.price;
        html += '<div class="m-row" data-potion-row="capsule_potion">' + ico('capsule_potion') + '<div class="m-main"><div class="m-name">' + esc(cp.name) + '<span class="m-tag on">보유 ' + f2(st.items.capsule_potion || 0) + '개</span></div><div class="m-sub">최대 HP의 ' + f2(CFG.POTION_EXTRA.capsule.healPct * 100) + '% 회복 · 쿨타임 ' + CFG.POTION_EXTRA.capsule.cooldown + '초</div></div>' +
          '<div class="m-act"><span class="m-price">' + f2(cprice) + ' G</span><button type="button" class="pix-btn primary" data-buy="capsule_potion" ' + (st.player.gold < cprice ? 'disabled' : '') + '>구매</button></div></div>';
      }
    } else if (npcId === 'loot_merchant') {
      CFG.LOOT_ORDER.forEach(function (k) {
        const it = CFG.ITEMS[k];
        const have = st.items[k] || 0;
        const sellable = Engine.itemSellable(k);
        const sub = '개당 ' + f2(it.price) + ' G' + (it.shiny === true ? ' (×10)' : '');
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
          const what = b.dataset.buy;
          if (what === 'stick') r = Engine.buyStick();
          else if (what === 'protect') r = Engine.buyProtect();
          else if (what === 'speed_potion') r = Engine.buySpeedPotion();
          else if (what === 'capsule_potion') r = Engine.buyCapsule();
          else r = Engine.buyPotion();
          if (!r.ok) {
            if (r.reason === 'gold') toast('골드가 부족해요. (' + f2(r.need) + ' G 필요)');
            Audio.play('deny');
          }
          updateHud();
          buildShop(npcId);
        });
      };
    });
    el.modalBody.querySelectorAll('[data-buy-armor]').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        withLock(function () {
          const r = Engine.buyArmor(b.dataset.buyArmor);
          if (!r.ok) {
            if (r.reason === 'gold') toast('골드가 부족해요. (' + f2(r.need) + ' G 필요)');
            Audio.play('deny');
          }
          updateHud();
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
          updateHud();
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
      else if (id === 'capsule_potion') paintCooldown(b.__cd, Engine.P.capsuleCd, CFG.POTION_EXTRA.capsule.cooldown);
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
  /* 소통창 표시 규칙 (라운드 13): 모든 메시지 오른쪽에 HH:MM 고정 여백(시간 열) — 긴 메시지가 줄바꿈되어도 시간 열을 침범하지 않는다 */
  function chatTimeStr(ts) {
    const d = new Date(ts || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function chatPush(kind, name, text, ts) {
    if (!chat.log) return;
    if (kind !== 'me' && kind !== 'other' && kind !== 'notice') return;
    const line = document.createElement('div');
    line.className = 'chat-line ' + kind;
    const main = document.createElement('span'); main.className = 'chat-main';
    if (kind === 'notice') {
      main.textContent = '📢 ' + text;
    } else {
      const nm = document.createElement('b'); nm.className = 'chat-name'; nm.textContent = name + ': ';
      const tx = document.createElement('span'); tx.className = 'chat-text'; tx.textContent = text;
      main.appendChild(nm); main.appendChild(tx);
    }
    const time = document.createElement('span'); time.className = 'chat-time'; time.textContent = chatTimeStr(ts);
    line.appendChild(main); line.appendChild(time);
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
    const name = Engine.displayName ? Engine.displayName() : Engine.playerName();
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
  let seenMainIdx = -1;
  // 메인 퀘스트 진행 변화 감지 — 메인 2 「몽둥이 마스터」 완료(막대기 장착) 시 마커스 축하 대사
  function watchQuestEvents() {
    const st = Engine.getState();
    if (!st) return;
    const cur = st.quests.main;
    if (seenMainIdx < 0) { seenMainIdx = cur; return; }
    if (cur > seenMainIdx) {
      seenMainIdx = cur;
      if (cur === 2 && !dlg) {
        if (modalOpen) closeModal();
        startDialogue('weapon_merchant', ['음! 이제 어엿한 모험가가 되었군!', '모험가 칭호 획득! (자동 장착)', '이제 모험을 떠나보게!'], function () { endDialogue(); });
      }
    } else if (cur < seenMainIdx) seenMainIdx = cur;
  }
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
    const dn = Engine.displayName ? Engine.displayName() : Engine.playerName();
    if (hn && hn.textContent !== dn) hn.textContent = dn;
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
    if (st.quests.main >= CFG.MAIN_QUESTS.length) qt = '모든 메인 퀘스트 완료! (스테이지 2 준비 중)';
    else {
      const q = CFG.MAIN_QUESTS[st.quests.main];
      qt = '[메인] ' + q.title + ' — ' + mainProgressText(st.quests.main, st);
    }
    const qe = $('quest-text');
    if (qe.textContent !== qt) qe.textContent = qt;
    watchQuestEvents();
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
    onSnoozeBlock: onSnoozeBlock,
    openEquipment: function () { openWeapon(); },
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
    openCustomize: openCustomize, closeCustomize: closeCustomize, onCzSave: onCzSave, onCzCancel: onCzCancel,
    isCustomizeOpen: function () { return czOpen; }, getCzDraft: function () { return Object.assign({}, czDraft); },
    getCzMode: function () { return czMode; },
  };
})(window);
