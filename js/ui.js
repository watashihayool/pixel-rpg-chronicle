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
  let enhTab = 'enhance';
  let enhStep = 'select';       // 'select'(무기 선택) → 'enhance'(강화 실행)
  let enhSelUid = null;
  let enhSelStone = null;
  let enhProtect = false;       // 방지권 사용 토글
  let enhLog = { text: '', cls: '' };
  let enhAnim = null;           // { phase: 'attempt'|'success'|'fail'|'destroy'|'protected', res }
  let enhBusy = false;
  let enhTimers = [];
  let resetArmed = false, resetTimer = null;
  let mapFrame = 0;
  let attackHeld = false;
  const portraitCache = {};
  const iconCache = {};

  function $(id) { return document.getElementById(id); }
  function f2(v) { return String(CFG.Enhance.fixed2(v)); }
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
    if (e.key === 'Escape') {
      if (typing) { e.target.blur(); return; }
      if (hideItemTip()) return;
      if (modalOpen) closeModal();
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

  /* ---------- 모달 ---------- */
  function openModal(title) {
    hideItemTip();
    clearEnhTimers(); enhBusy = false; enhAnim = null;
    modalOpen = true;
    activePanel = null;
    if (el.modalBox) { el.modalBox.className = 'modal-box'; el.modalBox.removeAttribute('data-panel'); }
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = '';
    el.modal.classList.remove('hidden');
  }
  function closeModal() {
    modalOpen = false;
    activePanel = null;
    hideItemTip();
    clearEnhTimers(); enhBusy = false; enhAnim = null;
    if (el.modalBox) { el.modalBox.className = 'modal-box'; el.modalBox.removeAttribute('data-panel'); }
    el.modal.classList.add('hidden');
    el.modalBody.innerHTML = '';
  }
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
    const expTxt = isMax ? 'EXP MAX LEVEL' : ('EXP ' + st.player.exp + ' / ' + expNeed);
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
      eqHTML = '<div class="m-note">맨손 상태입니다. 기본 공격력 ' + s.atkBase + '로 공격해요.</div>';
    }
    el.modalBody.innerHTML = '<div class="status-panel" id="status-panel">' +
      '<div class="status-hero">' +
        '<div class="status-avatar" aria-hidden="true">' + personSilhouetteSVG() + '</div>' +
        '<div class="status-id"><div class="status-name" id="status-name">' + esc(Engine.playerName()) + '</div>' +
          '<div class="status-lv" id="status-lv">Lv.' + s.lv + ' · ' + esc(CFG.MAPS[st.player.map].name) + '</div>' +
          '<div class="status-bar hp" id="status-hp"><i style="width:' + hpPct + '%"></i><span>HP ' + Math.ceil(hp) + ' / ' + hpMax + '</span></div>' +
          '<div class="status-bar exp" id="status-exp"><i style="width:' + expPct + '%"></i><span>' + expTxt + '</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="status-grid" id="status-grid">' +
        '<div class="status-cell"><small>최종 ATK</small><b id="status-atk">' + f2(s.finalAtk) + '</b></div>' +
        '<div class="status-cell"><small>골드</small><b id="status-gold">' + st.player.gold + ' G</b></div>' +
        '<div class="status-cell"><small>기본 ATK / 무기 ATK</small><b>' + s.atkBase + ' / +' + f2(s.weaponAtk) + '</b></div>' +
        '<div class="status-cell"><small>공격 속도</small><b>' + f2(s.atkSpeed) + '/초</b></div>' +
        '<div class="status-cell"><small>치명타</small><b>' + f2(s.critRate) + '%</b></div>' +
        '<div class="status-cell"><small>화상 / 관통</small><b>' + f2(s.burnRate) + '% / ' + f2(s.armorPen) + '%</b></div>' +
      '</div>' +
      '<div class="m-sec"><div class="m-h">장착 무기</div>' + eqHTML + '</div>' +
      '<div class="m-sec"><div class="m-h">통계</div><div class="status-stats" id="status-stats">' +
        '처치 합계 <b>' + totalKills + '</b> 마리 (그린 ' + (killed.green || 0) + ' · 옐로우 ' + (killed.yellow || 0) + ' · 레드 ' + (killed.red || 0) + ' · 분열체 ' + (killed.shard || 0) + ' · 킹 ' + (killed.king || 0) + ')<br>' +
        '사망 <b>' + (st.stats.deaths || 0) + '</b>회 · 보유 무기 <b>' + st.weapons.length + '</b>개 · 보유 물약 <b>' + (st.player.potions || 0) + '</b>개 · 골드 <b>' + st.player.gold + ' G</b>' +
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
      rows = '<div class="m-note">보유한 무기가 없어요. 마을의 무기 상인에게서 <b>막대기</b>(기본 공격력 +5)를 구매하세요.</div>';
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
      : '<div class="m-enhbox"><div class="m-note">맨손 상태입니다. 기본 공격력 ' + s.atkBase + '로 공격합니다.</div></div>';
    el.modalBody.innerHTML =
      '<div class="m-statline"><span>Lv.<b>' + s.lv + '</b></span><span>기본 ATK <b>' + s.atkBase + '</b></span><span>무기 ATK <b>+' + f2(s.weaponAtk) + '</b></span><span>최종 ATK <b>' + f2(s.finalAtk) + '</b></span><span>공속 <b>' + f2(s.atkSpeed) + '/초</b></span><span>치명 <b>' + f2(s.critRate) + '%</b></span><span>화상 <b>' + f2(s.burnRate) + '%</b></span><span>관통 <b>' + f2(s.armorPen) + '%</b></span></div>' +
      eqInfo + '<div class="m-sec"><div class="m-h">보유 무기</div>' + rows + '</div>' +
      '<div class="m-note" style="margin-top:.5em">무기 등급: ' + CFG.GRADE_ORDER.map(function (g) { const G = CFG.GRADES[g]; return G.name + ' ' + '★'.repeat(G.stars); }).join(' / ') + '</div>';
    el.modalBody.querySelectorAll('[data-act="equip"]').forEach(function (b) { b.onclick = function () { Engine.setEquip(+b.dataset.uid); buildWeapon(); }; });
    el.modalBody.querySelectorAll('[data-act="unequip"]').forEach(function (b) { b.onclick = function () { Engine.setEquip(null); buildWeapon(); }; });
  }

  /* ============================================================
   * 패널: 인벤토리 — 정사각형 슬롯 그리드 + 우클릭/길게 누르기 설명
   * ============================================================ */
  const LOOT_ORDER = ['slime_green', 'slime_yellow', 'slime_red', 'slime_shard', 'slime_black', 'shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'];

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
    let html = '<div class="m-gold">골드 <b>' + st.player.gold + ' G</b> · 물약 <b>' + st.player.potions + '개</b></div>';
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
        html += '<div class="m-sec"><div class="m-h">강화 보조 — 파괴 방지권</div><div class="inv-grid">';
        protectKeys.forEach(function (k) {
          const it = CFG.ITEMS[k], n = st.items[k];
          html += '<button type="button" class="inv-slot protect" data-key="' + k + '" data-kind="protect" data-stars="' + it.stars + '" aria-label="' + esc(it.name) + ' ×' + n + '">' +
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
        '<div class="tip-row"><span>보유</span><b>×' + (st.player.potions || 0) + '</b></div>' +
        '<div class="tip-row"><span>회복</span><b>최대 HP의 ' + Math.round(CFG.POTION.healPct * 100) + '%</b></div>' +
        '<div class="tip-row"><span>쿨타임</span><b>' + CFG.POTION.cooldown + '초</b></div>' +
        '<div class="tip-row"><span>가격</span><b>' + it.price + ' G</b></div>' + quickButtonsHTML(key);
    }
    if (kind === 'protect' || String(key).indexOf('protect_') === 0 || key === 'protect') {
      const pk = key === 'protect' ? 'protect_1' : key;
      const it = CFG.ITEMS[pk];
      if (it) {
        const grades = CFG.GRADE_ORDER.filter(function (g) { return CFG.GRADES[g].stars <= it.stars; })
          .map(function (g) { return CFG.GRADES[g].name + ' ' + '★'.repeat(CFG.GRADES[g].stars); }).join(' · ');
        const priceRow = it.price != null
          ? '<div class="tip-row"><span>가격</span><b>' + it.price + ' G (상점 구매)</b></div>'
          : '<div class="tip-row"><span>가격</span><b>비매품 (획득처 추후 결정)</b></div>';
        return '<div class="tip-head"><img class="tip-ico" src="' + Render.iconURL(pk) + '" alt="">' +
          '<div><div class="tip-name">' + esc(it.name) + '</div><div class="tip-kind">' + esc(it.kind || '강화 보조') + ' <span class="tip-stars">' + '★'.repeat(it.stars) + '</span></div></div></div>' +
          '<div class="tip-desc">' + esc(it.desc || '') + '</div>' +
          '<div class="tip-row"><span>보유</span><b>×' + (st.items[pk] || 0) + '</b></div>' +
          '<div class="tip-row"><span>적용 가능 무기</span><b>' + esc(grades || it.appliesText || '') + '</b></div>' +
          '<div class="tip-row"><span>소모</span><b>파괴 판정 시 1장 (성공·실패 시 미소모)</b></div>' +
          priceRow;
      }
    }
    if (kind === 'stone') {
      const it = CFG.STONES[key];
      const g = CFG.gradeForStars(it.stars);
      return '<div class="tip-head"><img class="tip-ico" src="' + Render.iconURL(key) + '" alt="">' +
        '<div><div class="tip-name">' + esc(it.name) + '</div><div class="tip-kind">' + esc(it.kind || '강화석') + ' <span class="tip-stars">' + stoneStars(key) + '</span></div></div></div>' +
        '<div class="tip-desc">' + esc(it.desc || '') + '</div>' +
        '<div class="tip-row"><span>보유</span><b>×' + (st.stones[key] || 0) + '</b></div>' +
        '<div class="tip-row"><span>사용 가능</span><b>' + (g ? g.name + ' ' + '★'.repeat(it.stars) : '★' + it.stars) + ' 무기 전용</b></div>' +
        '<div class="tip-row"><span>용도</span><b>대장장이에게 무기 강화 재료로 사용</b></div>' + quickButtonsHTML(key);
    }
    const it = CFG.ITEMS[key];
    let html = '<div class="tip-head"><img class="tip-ico" src="' + Render.iconURL(key) + '" alt="">' +
      '<div><div class="tip-name">' + esc(it.name) + '</div><div class="tip-kind">' + esc(it.kind || '전리품') + '</div></div></div>' +
      '<div class="tip-desc">' + esc(it.desc || '') + '</div>' +
      '<div class="tip-row"><span>보유</span><b>×' + (st.items[key] || 0) + '</b></div>' +
      '<div class="tip-row"><span>판매가</span><b>' + it.price + ' G' + (it.shiny ? ' (일반 판매가 ×10)' : '') + '</b></div>';
    if (it.protectedMin != null) html += '<div class="tip-row"><span>보호</span><b>최소 ' + it.protectedMin + '개 판매 불가</b></div>';
    if (it.shiny && CFG.PROVISIONAL.SHINY_EXCHANGE[key]) {
      const ex = CFG.PROVISIONAL.SHINY_EXCHANGE[key];
      html += '<div class="tip-row"><span>대장장이 교환</span><b>1개 → ' + esc(CFG.STONES[ex.stone].name) + ' ' + ex.qty + '개</b></div>';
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
      return (slain ? '킹 슬라임 처치 기록 있음 — 이전 퀘스트를 완료하면 자동 진행' : '킹 슬라임 처치 · 칠흑빛 점액 ' + (st.items.slime_black || 0) + '개 보유');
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
    if (st.quests.main >= CFG.MAIN_QUESTS.length) html += '<div class="m-note">지역 1 메인 퀘스트를 모두 완료했습니다! 지역 2는 아직 준비 중이에요.</div>';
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
   * 패널: 대장장이 (강화 + 교환) — 플레이어에게 필요한 정보만 간결하게
   * ============================================================ */
  function nearBlacksmith() {
    const st = Engine.getState();
    if (!st || st.player.map !== 'town') return false;
    return Math.abs(Engine.P.x - W.NPCS.blacksmith.x) < 52;
  }
  function openEnhance(tab) {
    enhTab = tab || 'enhance';
    enhStep = 'select';
    enhSelUid = null; enhSelStone = null; enhProtect = false;
    enhLog = { text: '', cls: '' }; enhAnim = null; enhBusy = false;
    clearEnhTimers();
    openModal('대장장이 — 무기 강화');
    buildEnhance();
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
  function buildEnhanceStep1(st) {
    const eq = Engine.equippedWeapon();
    const others = st.weapons.filter(function (w) { return !eq || w.uid !== eq.uid; });
    let html = '<div class="m-h">강화할 무기 선택</div>';
    html += '<div class="enh-group-h">장착 중</div>';
    html += eq ? '<div class="enh-picks">' + weaponPickHTML(eq, st) + '</div>' : '<div class="m-note">장착 중인 무기가 없어요.</div>';
    html += '<div class="enh-group-h">다른 무기</div>';
    html += others.length ? '<div class="enh-picks">' + others.map(function (w) { return weaponPickHTML(w, st); }).join('') + '</div>' : '<div class="m-note">다른 무기가 없어요.</div>';
    html += '<div class="enh2-actions"><button class="pix-btn primary" id="btn-pick-go" ' + (enhSelUid == null ? 'disabled' : '') + '>강화하기</button></div>';
    return html;
  }
  function buildEnhanceStep2(st, near) {
    let w = st.weapons.find(function (x) { return x.uid === enhSelUid; });
    const anim = enhAnim && enhAnim.phase ? enhAnim.phase : 'idle';
    // 파괴된 무기는 엔진에서 이미 사라졌지만, 파괴 연출이 끝날 때까지는 저장해 둔 정보로 화면을 그린다
    const snap = (!w && enhAnim && enhAnim.snap) ? enhAnim.snap : null;
    if (!w && !snap) { enhStep = 'select'; return buildEnhanceStep1(st); }
    const def = CFG.WEAPONS[w ? w.defId : snap.defId];
    // 연출 중에는 시도 직전 강화 단계를 그대로 보여 준다
    const enhBefore = (anim !== 'idle' && enhAnim.snap) ? enhAnim.snap.enh : (w ? w.enh : snap.enh);
    const dispName = (enhBefore > 0 ? '+' + enhBefore + ' ' : '') + def.name;
    const m = CFG.weaponStars(def);
    const n = enhBefore + 1;
    const cost = CFG.Enhance.stoneCost(n, def.coeff != null ? def.coeff : CFG.PROVISIONAL.STICK_ENHANCE_COEFF);
    const keys = Object.keys(CFG.STONES).filter(function (k) { return CFG.STONES[k].stars === m; });
    if (!enhSelStone || !CFG.STONES[enhSelStone] || CFG.STONES[enhSelStone].stars !== m) enhSelStone = keys[0] || null;
    const selKey = enhSelStone, sel = selKey ? CFG.STONES[selKey] : null;
    const ownedRaw = selKey ? (st.stones[selKey] || 0) : 0;
    const owned = anim !== 'idle' ? ownedRaw + cost : ownedRaw;
    const ps = CFG.Enhance.successRate(n), pf = CFG.Enhance.failRate(n), pd = CFG.Enhance.destroyRate(n);
    // 2026-12-28 7차: 등급별 파괴 방지권 — 파괴 판정(확률>0, +6 이상)일 때만 적용, 파괴 시 적용 가능한 가장 낮은 등급 1장 소모
    const canDestroy = pd > 0;
    const resAdd = (anim !== 'idle' && enhAnim && enhAnim.res && enhAnim.res.protected && enhAnim.res.protectKey) ? enhAnim.res.protectKey : null;
    function protShown(k) { return (st.items[k] || 0) + (resAdd === k ? 1 : 0); }
    const protShownMap = {};
    CFG.PROTECT.order.forEach(function (k) { protShownMap[k] = protShown(k); });
    const applicableKeys = CFG.PROTECT.applicableKeys(m);
    const protCount = applicableKeys.reduce(function (sum, k) { return sum + protShownMap[k]; }, 0);
    const protPick = CFG.PROTECT.pick(protShownMap, m);
    const hasProtect = !!protPick;
    const useProtect = canDestroy && enhProtect;
    const busy = enhBusy;
    const canDo = near && !busy && !!w && !!sel && sel.stars === m && ownedRaw >= cost && (!useProtect || hasProtect);
    let html = '<div class="enh2" data-step="enhance" data-anim="' + anim + '">';
    html += '<div class="enh2-head"><button type="button" class="pix-btn small" id="enh2-back" ' + (busy ? 'disabled' : '') + '>← 무기 선택</button>' +
      '<span class="enh2-target">' + esc(dispName) + ' → +' + n + '</span><span class="enh2-grade">' + esc(def.grade) + (def.stars ? ' ' + '★'.repeat(def.stars) : '') + '</span></div>';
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
    html += '<div class="m-enhgrid"><div class="m-enhcell ok"><small>성공 확률</small><b>' + f2(ps) + '%</b></div>' +
      '<div class="m-enhcell fail"><small>실패 확률</small><b>' + f2(pf) + '%</b></div>' +
      '<div class="m-enhcell dest"><small>파괴 확률</small><b>' + f2(pd) + '%</b></div></div>';
    // 강화석: 같은 별 수(1:1)만 사용 가능 — 다른 별은 '등급 불일치'로 비활성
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
        '<span class="enh2-stone-have">×' + owned + ' / 필요 ' + cost + '개</span></div>';
    }
    if (canDestroy) {
      const lackCheck = useProtect && !hasProtect;
      html += '<div class="enh2-protect-box" id="enh2-protect-box">' +
        '<div class="enh2-prot-head"><span class="enh2-p-label">파괴 방지권 보유 현황</span><span class="enh2-prot-pick" id="enh2-prot-pick">' +
        (hasProtect ? ((useProtect ? '소모 예정: ' : '적용 가능 최저 등급: ') + esc(CFG.ITEMS[protPick].name) + ' 1장') : '적용 가능한 방지권 없음') +
        '</span></div><div class="enh2-prot-list">';
      CFG.PROTECT.order.forEach(function (k) {
        const it = CFG.ITEMS[k], have = protShownMap[k], ok = CFG.PROTECT.applicable(k, m);
        html += '<span class="enh2-prot-chip' + (have > 0 && ok ? ' on' : '') + (ok ? '' : ' off') + '" data-prot="' + k + '" title="' + esc(it.name) + '">' +
          '<img src="' + Render.iconURL(k) + '" alt=""><b>' + '★'.repeat(it.stars) + '</b><em>' + esc(it.name.replace(/^★+\s*/, '')) + ' ×' + have + '</em>' +
          (ok ? '' : '<small>등급 부족</small>') + '</span>';
      });
      html += '</div>' +
        '<label class="enh2-protect' + (lackCheck ? ' lack' : '') + (busy ? ' busy' : '') + '" id="enh2-protect"><input type="checkbox" id="enh-protect" ' + (useProtect ? 'checked' : '') + (busy ? ' disabled' : '') + '>' +
        '<span class="enh2-p-label">파괴 방지권 사용</span><span class="enh2-protect-info">필요 1장 · 적용 가능 ' + protCount + '장</span></label>';
      if (lackCheck) {
        html += '<div class="enh2-prot-note lack" id="enh2-prot-note">사용할 수 있는 파괴 방지권이 없습니다. 체크를 해제하면 방지권 없이 강화할 수 있어요.</div>';
      } else if (useProtect && hasProtect) {
        html += '<div class="enh2-prot-note" id="enh2-prot-note">파괴 판정 시 ' + esc(CFG.ITEMS[protPick].name) + ' 1장 소모 (성공·실패 시 미소모)</div>';
      } else if (!hasProtect) {
        html += '<div class="enh2-prot-note" id="enh2-prot-note">사용할 수 있는 파괴 방지권이 없습니다.</div>';
      }
      html += '</div>';
    }
    html += '<div class="enh2-actions"><button class="pix-btn primary" id="btn-do-enhance" ' + (canDo ? '' : 'disabled') + '>' + (busy && anim === 'attempt' ? '강화 중…' : '강화하기') + '</button></div>';
    html += '</div>';
    return html;
  }
  function buildEnhance() {
    const st = Engine.getState();
    let html = '<div class="m-tabs"><button class="m-tab ' + (enhTab === 'enhance' ? 'on' : '') + '" data-tab="enhance">무기 강화</button><button class="m-tab ' + (enhTab === 'exchange' ? 'on' : '') + '" data-tab="exchange">빛나는 전리품 교환</button><button class="m-tab ' + (enhTab === 'stone' ? 'on' : '') + '" data-tab="stone">강화석 합성·분해</button></div>';
    if (enhTab === 'enhance') {
      const near = nearBlacksmith();
      if (!near) html += '<div class="m-log bad" style="margin-bottom:.45em">대장장이에게 가까이 가야 강화할 수 있어요. (초록샘 마을 · 대장장이 NPC 곁)</div>';
      if (!st.weapons.length && !(enhAnim && enhAnim.snap)) {
        html += '<div class="m-note">강화할 무기가 없어요. 무기 상인에게서 막대기를 먼저 구매하세요.</div>';
      } else if (enhStep === 'enhance') {
        html += buildEnhanceStep2(st, near);
      } else {
        html += buildEnhanceStep1(st);
      }
    } else if (enhTab === 'stone') {
      html += '<div class="m-h">강화석 합성 · 분해</div><div class="stone-list">';
      CFG.STONE_ORDER.forEach(function (k, i) {
        const it = CFG.STONES[k];
        const have = st.stones[k] || 0;
        const up = CFG.STONE_ORDER[i + 1], down = CFG.STONE_ORDER[i - 1];
        const R = CFG.STONE_RULES;
        html += '<div class="stone-row" data-stone-row="' + k + '">' +
          '<img class="stone-row-ico" src="' + Render.iconURL(k) + '" alt="">' +
          '<div class="stone-row-main"><div class="stone-row-name">' + esc(it.name) + ' <span class="stars-inline">' + stoneStars(k) + '</span></div><div class="stone-row-have">×' + have + '</div></div>' +
          '<div class="stone-row-acts">' +
          (up ? '<button type="button" class="pix-btn small" data-synth="' + k + '" ' + (have >= R.synthSame ? '' : 'disabled') + '>합성 ' + R.synthSame + '개→' + R.synthOut + '개</button>' : '') +
          (down ? '<button type="button" class="pix-btn small" data-decomp="' + k + '" ' + (have >= R.decompSame ? '' : 'disabled') + '>분해 ' + R.decompSame + '개→' + R.decompOut + '개</button>' : '') +
          '</div></div>';
      });
      html += '</div>';
    } else {
      html += '<div class="m-h">빛나는 전리품 1개 → 강화석 교환 (강화석은 이 교환으로만 얻을 수 있어요)</div>';
      ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'].forEach(function (k) {
        const it = CFG.ITEMS[k];
        const have = st.items[k] || 0;
        const need = CFG.PROVISIONAL.SHINY_EXCHANGE_INPUT;
        const ex = CFG.PROVISIONAL.SHINY_EXCHANGE[k];
        const gain = ex.qty;
        html += '<div class="m-row">' + ico(k) + '<div class="m-main"><div class="m-name">' + it.name + '<span class="m-tag ' + (have >= need ? 'on' : 'off') + '">×' + have + ' / ' + need + '</span></div><div class="m-sub">→ ' + CFG.STONES[ex.stone].name + ' ' + gain + '개 <span class="stars-inline">' + stoneStars(ex.stone) + '</span></div></div><div class="m-act"><button class="pix-btn" data-exch="' + k + '" ' + (have >= need ? '' : 'disabled') + '>교환</button></div></div>';
      });
      html += '<div class="m-note" style="margin-top:.5em">빛나는 전리품은 사냥하다 보면 가끔(5%) 얻을 수 있어요. 대장장이에게 주면 — 빛나는 녹색 1개→일반 강화석 1개 · 빛나는 황색 1개→일반 2개 · 빛나는 적색 1개→일반 3개 · 빛나는 칠흑 1개→정제 강화석 1개 — 로 바꿔 주고, 전리품 상인에게 팔면 일반 점액 값의 10배를 받아요(둘 중 하나만). 몬스터를 잡을 때 강화석을 직접 주지는 않아요.</div>';
    }
    el.modalBody.innerHTML = html;
    el.modalBody.querySelectorAll('.m-tab').forEach(function (b) {
      b.onclick = function () {
        if (enhBusy) return;
        enhTab = b.dataset.tab; enhStep = 'select'; enhAnim = null; enhSelStone = null; enhLog = { text: '', cls: '' };
        buildEnhance();
      };
    });
    el.modalBody.querySelectorAll('[data-pick]').forEach(function (b) {
      b.onclick = function () {
        if (enhBusy) return;
        enhSelUid = +b.dataset.pick; enhSelStone = null; enhLog = { text: '', cls: '' };
        buildEnhance();
      };
    });
    const go = $('btn-pick-go');
    if (go) go.onclick = function () {
      if (enhSelUid == null) return;
      enhStep = 'enhance'; enhSelStone = null; enhAnim = null; enhLog = { text: '', cls: '' };
      buildEnhance();
    };
    const back = $('enh2-back');
    if (back) back.onclick = function () {
      if (enhBusy) return;
      enhStep = 'select'; enhAnim = null; enhLog = { text: '', cls: '' };
      buildEnhance();
    };
    const pcb = $('enh-protect');
    if (pcb) pcb.onchange = function () {
      if (enhBusy) { pcb.checked = enhProtect; return; }   // 강화 연출 중에는 변경 불가
      enhProtect = !!pcb.checked; buildEnhance();
    };
    el.modalBody.querySelectorAll('[data-enh-stone]').forEach(function (b) {
      if (b.disabled) return;
      b.onclick = function () { enhSelStone = b.dataset.enhStone; buildEnhance(); };
    });
    el.modalBody.querySelectorAll('[data-synth]').forEach(function (b) {
      b.onclick = function () { Engine.synthesizeStone(b.dataset.synth); buildEnhance(); };
    });
    el.modalBody.querySelectorAll('[data-decomp]').forEach(function (b) {
      b.onclick = function () { Engine.decomposeStone(b.dataset.decomp); buildEnhance(); };
    });
    const btn = $('btn-do-enhance');
    if (btn) btn.onclick = onEnhanceAttempt;
    el.modalBody.querySelectorAll('[data-exch]').forEach(function (b) {
      b.onclick = function () {
        const key = b.dataset.exch;
        Engine.exchangeShiny(key);
        buildEnhance();
      };
    });
  }
  function onEnhanceAttempt() {
    if (enhBusy) return;
    if (!nearBlacksmith()) { enhLog = { text: '대장장이 곁에서만 강화할 수 있어요.', cls: 'bad' }; buildEnhance(); return; }
    const _st = Engine.getState();
    const _w = _st.weapons.find(function (x) { return x.uid === enhSelUid; });
    const _snap = _w ? { defId: _w.defId, enh: _w.enh } : null;
    const res = Engine.enhanceWeapon(enhSelUid, enhSelStone, { protect: enhProtect });
    if (!res.ok) {
      if (res.reason === 'stones') enhLog = { text: '강화석이 부족해요. (' + CFG.STONES[res.stone].name + ' ' + res.need + '개 필요)', cls: 'bad' };
      else if (res.reason === 'star') enhLog = { text: '이 무기와 같은 별 수의 강화석만 쓸 수 있어요.', cls: 'bad' };
      else if (res.reason === 'protect') enhLog = { text: '사용할 수 있는 파괴 방지권이 없습니다.', cls: 'bad' };
      else if (res.reason === 'weapon') enhLog = { text: '강화할 무기가 없어요.', cls: 'bad' };
      else enhLog = { text: '강화할 수 없어요.', cls: 'bad' };
      buildEnhance(); return;
    }
    enhBusy = true;
    enhAnim = { phase: 'attempt', res: res, snap: _snap };
    enhLog = { text: '', cls: '' };
    buildEnhance();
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
        const pn = r2.protectKey && CFG.ITEMS[r2.protectKey] ? CFG.ITEMS[r2.protectKey].name : '파괴 방지권';
        enhLog = { text: '파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다. (' + pn + ' 1장 소비 · +' + (r2.n - 1) + ' 유지 · ' + nm + ' ' + r2.cost + '개 사용)', cls: 'protect' };
        toast('파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.');
      } else if (r2.result === 'destroy') {
        enhLog = { text: '무기가 파괴되었습니다… (' + nm + ' ' + r2.cost + '개 사용)', cls: 'bad' };
        toast('무기가 파괴되었습니다…');
      } else {
        enhLog = { text: '강화에 실패했습니다. (단계 유지 · ' + nm + ' ' + r2.cost + '개 사용)', cls: '' };
        toast('강화에 실패했습니다. 단계는 유지됩니다.');
      }
      enhAnim = { phase: r2.result, res: r2, snap: enhAnim.snap };
      buildEnhance();
      // 2단계: 결과별 연출이 끝나면 다시 조작 가능 (파괴된 무기는 선택 화면으로 복귀)
      enhTimers.push(setTimeout(function () {
        enhBusy = false; enhAnim = null;
        if (r2.result === 'destroy') { enhSelUid = null; enhStep = 'select'; }
        buildEnhance();
      }, 1300));
    }, 800));
  }


  /* ============================================================
   * NPC 대화 / 상점
   * ============================================================ */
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
      const pr = CFG.ITEMS.protect_1, pprice = pr.price, phave = st.items.protect_1 || 0;
      html += '<div class="m-row">' + ico('stick') + '<div class="m-main"><div class="m-name">막대기<span class="m-tag">COMMON ★</span></div><div class="m-sub">기본 공격력 +5 (Lv.1 최종 15) · 강화 가능 · 고유 스킬 보유 · <b>재고 무제한</b></div></div>' +
        '<div class="m-act"><span class="m-price">' + price + ' G</span><button class="pix-btn primary" data-buy="stick" ' + (st.player.gold >= price ? '' : 'disabled') + '>구매</button></div></div>' +
        '<div class="m-row">' + ico('protect_1') + '<div class="m-main"><div class="m-name">' + esc(pr.name) + '<span class="m-tag on">보유 ' + phave + '개</span></div><div class="m-sub">+6 이상 강화에서 파괴 판정 시 <b>1장 소모</b>해 무기를 지켜요 · 적용 가능 무기: COMMON ★1 · 성공·실패 시 미소모 · <b>재고 무제한</b></div></div>' +
        '<div class="m-act"><span class="m-price">' + pprice + ' G</span><button class="pix-btn primary" data-buy="protect" ' + (st.player.gold >= pprice ? '' : 'disabled') + '>구매</button></div></div>' +
        '<div class="m-note">막대기와 ★ 방지권 모두 재고가 무제한이라 필요한 만큼 살 수 있어요. ★★~★★★★★ 방지권은 상점에서 판매하지 않아요(획득처·가격 추후 결정).</div>';
    } else if (npcId === 'potion_merchant') {
      const price = CFG.POTION.price;
      html += '<div class="m-row">' + ico('potion') + '<div class="m-main"><div class="m-name">' + esc(CFG.POTION.name) + '<span class="m-tag on">보유 ' + st.player.potions + '개</span></div><div class="m-sub">최대 HP의 ' + Math.round(CFG.POTION.healPct * 100) + '% 회복 · 쿨타임 ' + CFG.POTION.cooldown + '초 · 인벤토리에서 단축키 1·2·3에 등록해 사용</div></div>' +
        '<div class="m-act"><span class="m-price">' + price + ' G</span><button class="pix-btn primary" data-buy="potion" ' + (st.player.gold < price ? 'disabled' : '') + '>구매</button></div></div>' +
        '<div class="m-note">물약은 개수 제한 없이 필요한 만큼 살 수 있어요.</div>';
    } else if (npcId === 'loot_merchant') {
      LOOT_ORDER.forEach(function (k) {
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
      html += '<div class="m-note">칠흑빛 점액은 봉인된 길을 여는 데 꼭 필요해서 최소 1개는 판매할 수 없게 보호되어 있어요.</div>';
    }
    el.modalBody.innerHTML = html;
    el.modalBody.querySelectorAll('[data-buy]').forEach(function (b) {
      b.onclick = function () {
        let r;
        if (b.dataset.buy === 'stick') r = Engine.buyStick();
        else if (b.dataset.buy === 'protect') r = Engine.buyProtect();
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
    const skMax = sk ? sk.cooldown : 3.5;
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
    $('hud-hp-text').textContent = Math.ceil(hp) + ' / ' + hpMax;
    if (s.lv >= CFG.PLAYER.maxLevel) {
      $('hud-exp-fill').style.width = '100%';
      $('hud-exp-text').textContent = 'MAX LEVEL';
    } else {
      $('hud-exp-fill').style.width = Math.min(100, st.player.exp / CFG.expNeed(s.lv) * 100) + '%';
      $('hud-exp-text').textContent = 'EXP ' + st.player.exp + ' / ' + CFG.expNeed(s.lv);
    }
    $('hud-atk').textContent = f2(s.finalAtk);
    $('hud-gold').textContent = st.player.gold;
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
    if (dpn) dpn.textContent = st.player.potions;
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
          $('bpn-' + id).textContent = Math.ceil(hp2) + ' / ' + mx;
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
        $('boss-hp-text').textContent = Math.ceil(Math.max(0, k.hp)) + ' / ' + k.maxHp;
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
    if (mapId === 'town') {
      Engine.mapData('town').npcs.forEach(function (id) {
        x.fillStyle = '#6fd8ff'; x.fillRect(Math.round(3 + W.NPCS[id].x * sx), gy - 4, 2, 3);
      });
    }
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
    openNpc: openNpc, openShop: openShop, openEnhance: openEnhance, openQuests: openQuests, openWeapon: openWeapon, openStatus: openStatus,
    closeModal: closeModal,
    openInventory: openInventory,
    hideItemTip: hideItemTip,
    chatPush: chatPush,
    chatNotice: chatNotice,
    applyUser: applyUser,
    refreshAuthUI: refreshAuthUI,
  };
})(window);
