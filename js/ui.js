// ============================================================
//  모험왕국 v2.0 — UI
//  HUD · 퀘스트 트래커/저널 · 커스터마이징 · NPC 대화 · 컷신 · 상점/인벤 · 설정/계정
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art, G = AK.G, Snd = AK.Sound;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const UI = AK.UI = {
    modal: { kind: null, tab: 'all', sel: null, selSlot: null, shopType: null, shopTab: 'buy', dropArm: false, titleArm: false },
    npc: { id: null, text: '', flavorIdx: 0 },
    cutscene: null,
    tickAcc: 0, bannerTimer: null, toastTimer: null,
    lastPortraitKey: '',
    lookDraft: null, createMode: false, previewPose: 'idle', previewT: 0,
    trackerCollapsed: false,
    authInfo: { status: 'loading', signedIn: false, guest: true },
  };

  // ---------------- init ----------------
  UI.init = function () {
    document.querySelectorAll('#menu-bar [data-open]').forEach((b) => {
      b.addEventListener('click', () => { Snd.sfx('open'); UI.openModal(b.dataset.open); });
    });
    $('btn-mobile-menu').addEventListener('click', () => { Snd.sfx('open'); UI.openModal('menu'); });
    $('modal-close').addEventListener('click', () => UI.closeModal());
    $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') UI.closeModal(); });
    $('npc-close').addEventListener('click', () => UI.closeNpc());
    $('cs-next').addEventListener('click', (e) => { e.stopPropagation(); G.advanceCutscene(); });
    $('cutscene').addEventListener('click', () => G.advanceCutscene());
    UI.buildQuickBar();
    UI.buildPotionBar();

    // 타이틀
    $('btn-google').addEventListener('click', () => UI.doGoogleLogin());
    $('btn-guest').addEventListener('click', () => { Snd.init(); Snd.sfx('open'); UI.newGameFlow(); });
    $('btn-continue').addEventListener('click', () => { Snd.init(); Snd.sfx('open'); UI.continueGame(); });

    // 캐릭터 생성
    $('btn-create-go').addEventListener('click', () => { Snd.init(); UI.createAndStart(); });
    $('btn-create-back').addEventListener('click', () => { Snd.sfx('close'); UI.showTitle(); });
    $('create-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); UI.createAndStart(); } });

    // 채팅/로그
    const ci = $('chat-input'), cbox = $('chat-box');
    const openChat = () => cbox.classList.add('open');
    const closeChatSoon = () => { setTimeout(() => { if (document.activeElement !== ci && !ci.value) cbox.classList.remove('open'); }, 1600); };
    ci.addEventListener('focus', openChat);
    ci.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        const v = ci.value.trim();
        if (v && G.S) { G.chat(`[${G.S.name}] ${v}`, 'me'); UI.renderChat(); G.save(true); }
        ci.value = ''; ci.blur(); closeChatSoon();
      } else if (e.key === 'Escape') { ci.blur(); cbox.classList.remove('open'); }
    });
    ci.addEventListener('blur', () => { if (!ci.value) closeChatSoon(); });
    cbox.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target === ci) return;
      cbox.classList.toggle('open');
      if (cbox.classList.contains('open')) ci.focus();
    });

    // 모달 내부 클릭 위임
    $('modal-body').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.disabled) return;
      UI.handleModalAct(b.dataset.act, b.dataset, b);
    });
    // 퀘스트 트래커 클릭
    $('quest-tracker').addEventListener('click', (e) => {
      const t = e.target.closest('[data-qt-toggle]');
      if (t) { UI.trackerCollapsed = !UI.trackerCollapsed; UI.renderQuestTracker(); return; }
      UI.openModal('quests');
    });
    // look 옵션 (생성 화면은 이벤트 위임)
    $('look-options').addEventListener('click', (e) => {
      const b = e.target.closest('[data-look]'); if (!b) return;
      UI.pickLookOption(b.dataset.look, b.dataset.val);
    });
    $('create-pose').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pose]'); if (!b) return;
      UI.previewPose = b.dataset.pose; UI.previewT = 0; UI.renderPoseButtons();
    });

    if (G) G.onEvent = (type, payload) => {
      if (type === 'chat') UI.renderChat();
      else if (type === 'toast') UI.toast(payload);
      else if (type === 'banner') UI.banner(payload.title, payload.sub, payload.color);
    };
  };

  // ---------------- 계정 / 타이틀 ----------------
  UI.doGoogleLogin = async function () {
    if (UI.authInfo.status === 'offline') { UI.toast('지금은 로그인 서버에 연결할 수 없어요 — 게스트로 시작해 보세요!'); return; }
    Snd.init(); Snd.sfx('open');
    const btn = $('btn-google'); const prev = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '<span class="g-ico">G</span>로그인 중…';
    const res = await AK.Auth.signIn();
    btn.disabled = false; btn.innerHTML = prev;
    if (!res.ok) { UI.toast(res.message || '로그인하지 못했어요'); }
    else if (!res.redirect) UI.toast('Google 로그인 완료!');
  };
  UI.doLogout = async function () {
    if (G.scene === 'play') G.save(true);
    await AK.Auth.signOut();
    UI.toast('로그아웃했어요 — 게스트 세이브로 전환됩니다');
    UI.showTitle();
  };
  UI.updateAccountUI = function (info) {
    UI.authInfo = info;
    const acc = $('title-account');
    const btnG = $('btn-google');
    const btnGuest = $('btn-guest');
    if (info.signedIn) {
      btnG.classList.add('hidden');
      acc.innerHTML = `<div class="acc-card">${info.photo ? `<img src="${esc(info.photo)}" alt="">` : `<span class="av">${esc((info.name || 'G')[0])}</span>`}<span><b>${esc(info.name)}</b>${info.email ? ` · ${esc(info.email)}` : ''}</span><button class="out" id="btn-logout">로그아웃</button></div>`;
      const lo = $('btn-logout'); if (lo) lo.addEventListener('click', () => UI.doLogout());
      btnGuest.textContent = '새 모험 시작';
      btnGuest.classList.remove('hidden');
    } else {
      btnG.classList.remove('hidden');
      acc.innerHTML = '';
      btnGuest.textContent = '게스트로 시작';
    }
    UI.refreshTitleSaveState();
    if (UI.modal.kind === 'settings') UI.renderModal();
  };
  UI.refreshTitleSaveState = function () {
    const btn = $('btn-continue'); if (!btn) return;
    const s = G.peekSave();
    if (s) {
      btn.disabled = false;
      btn.textContent = `이어하기 — ${s.name || '모험가'} Lv.${s.lv || 1}`;
    } else { btn.disabled = true; btn.textContent = '이어하기 (저장 없음)'; }
    const note = $('title-note');
    if (note) {
      if (UI.authInfo.signedIn) note.textContent = `${UI.authInfo.name} 계정의 세이브를 불러옵니다`;
      else if (UI.authInfo.status === 'offline') note.textContent = '로그인 서버에 연결할 수 없어요 — 게스트로 바로 플레이할 수 있어요';
      else note.textContent = '';
    }
  };
  UI.continueGame = function () {
    if (!G.hasSave()) { UI.toast('저장된 모험이 없어요'); return; }
    if (G.load()) {
      UI.hideOverlays();
      G.startPlay();
      UI.refreshAll();
      const ch = G.currentChapter();
      const C = AK.CHAPTERS[ch];
      UI.banner(C ? C.title : AK.MAPS[G.mapId].name, C ? C.sub : '다시 모험을 시작해요!');
      G.save(true);
    } else UI.toast('세이브를 불러오지 못했어요');
  };
  UI.showTitle = function () {
    G.scene = 'title'; G.paused = false; G.S = null; G.cutscene = null;
    $('hud').classList.add('hidden'); $('title-screen').classList.remove('hidden'); $('create-screen').classList.add('hidden');
    $('modal').classList.add('hidden'); $('npc-dialog').classList.add('hidden'); $('cutscene').classList.add('hidden');
    UI.modal.kind = null; UI.npc.id = null;
    UI.updateAccountUI(UI.authInfo);
    Snd.bgm('title');
  };
  UI.newGameFlow = function () {
    UI.pendingNew = true;
    UI.showCreate();
  };
  UI.showCreate = function () {
    $('title-screen').classList.add('hidden'); $('create-screen').classList.remove('hidden');
    UI.createMode = true;
    UI.lookDraft = Object.assign({}, AK.DEFAULT_LOOK);
    UI.previewPose = 'idle';
    $('create-title').textContent = '모험가 만들기';
    $('create-name').value = (UI.authInfo.signedIn && UI.authInfo.name) ? UI.authInfo.name.slice(0, 10) : '하율';
    $('btn-create-go').textContent = '모험 시작';
    $('btn-create-back').classList.remove('hidden');
    $('create-note').innerHTML = '언제든 게임 안에서 <b>V</b>로 다시 바꿀 수 있어요.';
    UI.renderLookOptions($('look-options'), UI.lookDraft);
    UI.renderPoseButtons();
    UI.drawCreatePreview(0);
  };
  UI.hideOverlays = function () {
    $('title-screen').classList.add('hidden'); $('create-screen').classList.add('hidden');
    $('hud').classList.remove('hidden'); $('modal').classList.add('hidden'); $('npc-dialog').classList.add('hidden');
    G.paused = false;
  };
  UI.createAndStart = function () {
    const name = ($('create-name').value || '').trim() || '모험가';
    const S = G.newState(name, UI.lookDraft || AK.DEFAULT_LOOK);
    S.classId = 'swordsman';
    G.S = S; G.time = 0; G.chatFocus = false;
    // 시작 장비: 연습용 나무검만 (옷은 커스터마이징 의상이 그대로 보임)
    S.equip.weapon = { id: 'wood_sword', uid: G.uid(), enh: 0 };
    S.inventory.push({ id: 'potion_hp_s', n: 3 }, { id: 'apple', n: 2 });
    AK.ART_LOOK = S.look;
    G.initPlayer();
    const st = G.calcStats(); S.hp = st.maxHp; S.mp = st.maxMp;
    UI.createMode = false;
    UI.hideOverlays();
    G.startPlay();
    UI.refreshAll();
    const C = AK.CHAPTERS[1];
    UI.banner(C.title, C.sub);
    G.chat(`모험왕국에 오신 걸 환영해요, ${S.name}님! 초록마을 길드장 로웬을 찾아가 보세요.`, 'sys');
    G.save(true);
    Snd.bgm('village');
  };

  // ---------------- 커스터마이징 ----------------
  UI.lookSummary = function (look) {
    const L = AK.LOOK;
    return [
      L.hairStyles[look.hair], L.hairColors[look.hairColor].name, '피부 ' + L.skins[look.skin].name,
      L.eyeStyles[look.eyes], L.eyeColors[look.eyeColor].name + ' 눈', L.outfits[look.outfit], L.outfitColors[look.outfitColor].name + ' 의상',
    ];
  };
  UI.renderLookOptions = function (root, look) {
    const L = AK.LOOK;
    const group = (key, title, sub, optsHtml) => `<div class="look-group"><div class="lg-title"><span>${title}</span><span>${sub}</span></div><div class="look-opts">${optsHtml}</div></div>`;
    let h = '';
    h += group('hair', '헤어 스타일', L.hairStyles[look.hair], L.hairStyles.map((n, i) => `<button class="look-opt ${look.hair === i ? 'sel' : ''}" data-look="hair" data-val="${i}">${esc(n)}</button>`).join(''));
    h += group('hairColor', '머리색', L.hairColors[look.hairColor].name, L.hairColors.map((c, i) => `<button class="look-opt ${look.hairColor === i ? 'sel' : ''}" data-look="hairColor" data-val="${i}" title="${esc(c.name)}"><span class="sw" style="background:${c.main}"></span></button>`).join(''));
    h += group('skin', '피부톤', L.skins[look.skin].name, L.skins.map((s, i) => `<button class="look-opt ${look.skin === i ? 'sel' : ''}" data-look="skin" data-val="${i}" title="${esc(s.name)}"><span class="sw" style="background:${s.base}"></span></button>`).join(''));
    h += group('eyes', '눈 스타일', L.eyeStyles[look.eyes], L.eyeStyles.map((n, i) => `<button class="look-opt ${look.eyes === i ? 'sel' : ''}" data-look="eyes" data-val="${i}">${esc(n)}</button>`).join(''));
    h += group('eyeColor', '눈색', L.eyeColors[look.eyeColor].name, L.eyeColors.map((c, i) => `<button class="look-opt ${look.eyeColor === i ? 'sel' : ''}" data-look="eyeColor" data-val="${i}" title="${esc(c.name)}"><span class="sw" style="background:${c.c2};border-color:${c.c1}"></span></button>`).join(''));
    h += group('outfit', '의상 스타일', L.outfits[look.outfit], L.outfits.map((n, i) => `<button class="look-opt ${look.outfit === i ? 'sel' : ''}" data-look="outfit" data-val="${i}">${esc(n)}</button>`).join(''));
    h += group('outfitColor', '의상 색상', L.outfitColors[look.outfitColor].name, L.outfitColors.map((c, i) => `<button class="look-opt ${look.outfitColor === i ? 'sel' : ''}" data-look="outfitColor" data-val="${i}" title="${esc(c.name)}"><span class="sw" style="background:${c.main};border-color:${c.dark}"></span></button>`).join(''));
    root.innerHTML = h;
  };
  UI.renderPoseButtons = function () {
    const el = $('create-pose'); if (!el) return;
    const list = [['idle', '대기'], ['walk', '걷기'], ['run', '달리기'], ['attack', '공격'], ['q', '연속 베기'], ['f', '방어']];
    el.innerHTML = list.map(([k, n]) => `<button class="look-opt ${UI.previewPose === k ? 'sel' : ''}" data-pose="${k}" style="min-width:0;padding:2px 7px;font-size:9.5px">${n}</button>`).join('');
  };
  UI.pickLookOption = function (key, val) {
    if (!UI.lookDraft) return;
    UI.lookDraft[key] = parseInt(val, 10);
    Snd.sfx('click');
    const root = UI.modal.kind === 'customize' ? $('customize-look') : $('look-options');
    if (root) UI.renderLookOptions(root, UI.lookDraft);
    if (UI.modal.kind === 'customize' && G.p) {
      // 즉시 반영
      G.S.look = Object.assign({}, UI.lookDraft);
      G.gear();
      UI.renderHud();
    }
  };
  UI.cyclePose = function (dir) {
    const list = ['idle', 'walk', 'run', 'attack', 'q', 'e', 'r', 'f'];
    let i = list.indexOf(UI.previewPose); i = (i + dir + list.length) % list.length;
    UI.previewPose = list[i]; UI.previewT = 0; UI.renderPoseButtons();
  };
  UI.previewFrame = function (t, look, gear) {
    const anim = UI.previewPose, nf = A.ANIM_FRAMES(anim);
    const fps = { idle: 3.5, walk: 9, run: 13, attack: 9, q: 9, e: 9, r: 9, f: 4 }[anim] || 4;
    const f = Math.floor(UI.previewT * fps) % nf;
    return A.heroFrame(anim, f, gear, look);
  };
  UI.drawCreatePreview = function (dt) {
    const cv = $('create-preview'); if (!cv || $('create-screen').classList.contains('hidden')) return;
    UI.previewT += dt || 0;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    const W = cv.width, H = cv.height;
    x.clearRect(0, 0, W, H);
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#fffaf0'); bg.addColorStop(1, '#eedfbe');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    const fl = x.createRadialGradient(W / 2, H * 0.42, 8, W / 2, H * 0.5, H * 0.62); fl.addColorStop(0, 'rgba(255,255,255,.8)'); fl.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = fl; x.fillRect(0, 0, W, H);
    const shd = x.createRadialGradient(W / 2, H - 22, 2, W / 2, H - 22, 56); shd.addColorStop(0, 'rgba(90,60,30,.28)'); shd.addColorStop(1, 'rgba(90,60,30,0)');
    x.save(); x.translate(W / 2, H - 22); x.scale(1, 0.24); x.translate(-W / 2, -(H - 22)); x.fillStyle = shd; x.beginPath(); x.arc(W / 2, H - 22, 56, 0, Math.PI * 2); x.fill(); x.restore();
    // 계절 나뭇잎 포인트
    x.fillStyle = 'rgba(120, 160, 90, .25)'; x.beginPath(); x.arc(W - 26, 30, 22, 0, Math.PI * 2); x.fill();
    const gear = A.defaultGear(UI.lookDraft);
    const fr = UI.previewFrame(UI.previewT, UI.lookDraft, gear);
    x.drawImage(fr, 0, 0, 144, 192, (W - 48 * 2.6) / 2, (H - 64 * 2.6) / 2 + 4, 48 * 2.6, 64 * 2.6);
  };

  // ---------------- HUD ----------------
  UI.onHud = function () { return G.scene === 'play' && G.S && !$('hud').classList.contains('hidden'); };
  UI.refreshAll = function () {
    if (!G.S) return;
    UI.renderHud(); UI.renderQuestTracker(); UI.renderChat(); UI.renderQuickBar(); UI.renderPotionBar();
    if (UI.modal.kind) UI.renderModal();
    if (UI.npc.id) UI.renderNpc();
    UI.invalidateMinimap();
    if (G.map && G.S && G.p) UI.drawMinimapStatic();
  };
  UI.renderHud = function () {
    if (!G.S) return; const S = G.S, st = G.calcStats();
    $('hud-name').textContent = S.name;
    $('hud-lv').textContent = `Lv.${S.lv} ${AK.CLASSES[S.classId].name}`;
    $('hud-hp').style.width = Math.max(0, Math.min(100, S.hp / st.maxHp * 100)) + '%';
    $('hud-mp').style.width = Math.max(0, Math.min(100, S.mp / st.maxMp * 100)) + '%';
    const need = G.expNext(S.lv), pct = S.lv >= AK.MAX_LEVEL ? 100 : (need ? S.exp / need * 100 : 100);
    $('hud-exp').style.width = Math.max(0, Math.min(100, pct)) + '%';
    $('hud-hp-txt').textContent = `${Math.ceil(S.hp)} / ${st.maxHp}`;
    $('hud-mp-txt').textContent = `${Math.floor(S.mp)} / ${st.maxMp}`;
    $('hud-loc').textContent = AK.MAPS[G.mapId].name;
    $('hud-chapter').textContent = G.currentChapter() >= 5 ? '에필로그' : `제${G.currentChapter()}장`;
    // 초상화
    const key = JSON.stringify(AK.ART_GEAR || {}) + JSON.stringify(S.look || {});
    if (key !== UI.lastPortraitKey) {
      UI.lastPortraitKey = key;
      const cvs = $('hud-portrait'); const x = cvs.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.clearRect(0, 0, 48, 48); x.drawImage(A.portrait('hero'), 0, 0, 128, 128, 0, 0, 48, 48);
    }
    // 보스 바
    const bb = $('boss-bar');
    const bossOn = !!(G.boss && !G.boss.dead);
    $('hud').classList.toggle('boss-active', bossOn);
    if (bossOn) {
      bb.classList.remove('hidden');
      $('boss-name').textContent = G.boss.def.name;
      $('boss-phase').textContent = G.boss.phase >= 2 ? '2페이즈' : '1페이즈';
      const w = Math.max(0, G.boss.hp / G.boss.maxHp * 100) + '%';
      $('boss-fill').style.width = w; $('boss-ghost').style.width = w;
    } else bb.classList.add('hidden');
  };
  UI.renderQuestTracker = function () {
    const box = $('quest-tracker'); if (!G.S) return; const S = G.S;
    const tid = G.trackedQuestId();
    const actCount = G.activeQuests().length;
    let h = `<div class="qt-head"><span class="qt-label">퀘스트</span><span class="qt-toggle" data-qt-toggle="1">${UI.trackerCollapsed ? '펼치기 ▸' : '접기 ▾'}</span></div>`;
    h += `<div class="qt-body">`;
    if (!tid) {
      h += `<div class="qt-empty">NPC 머리 위 <b style="color:#ffd66b">!</b> 표시를 찾아가 퀘스트를 받아 보세요.<br>저널: <b>J</b></div>`;
    } else {
      const q = AK.QUESTS[tid], prog = G.questProgress(tid), done = prog >= q.count;
      const giver = AK.NPCS[q.giver];
      const reportNpc = q.type === 'deliver' ? AK.NPCS[q.target] : giver;
      const objTxt = q.type === 'kill' ? `${monName(q.target)} 처치` : q.type === 'collect' ? `${itemName(q.target)} 모으기` : q.type === 'deliver' ? `${AK.NPCS[q.target].name}에게 전달` : q.type === 'chest' ? '보물상자 열기' : '대화하기';
      h += `<div class="qt-title">${esc(q.title)}<span class="tag">${q.chapter}장</span></div>`;
      h += `<div class="qt-obj">${esc(objTxt)} <b>${prog} / ${q.count}</b></div>`;
      h += `<div class="qt-bar ${done ? 'ready' : ''}"><i style="width:${Math.min(100, prog / q.count * 100)}%"></i></div>`;
      if (q.region) h += `<div class="qt-meta">${esc(q.region)}</div>`;
      if (done && q.type !== 'talk') h += `<div class="qt-report">→ ${esc(reportNpc.name)}에게 ${q.type === 'deliver' ? '전달' : '보고'} (${esc(AK.MAPS[reportNpc.map].name)})</div>`;
      if (actCount > 1) h += `<div class="qt-more">진행 중 ${actCount}개 · J</div>`;
    }
    h += `</div>`;
    box.innerHTML = h;
    box.classList.toggle('collapsed', UI.trackerCollapsed);
  };
  function monName(id) { return (AK.MONSTERS[id] || {}).name || id; }
  function itemName(id) { return (AK.ITEMS[id] || {}).name || id; }
  UI.renderChat = function () {
    const box = $('chat-log'); if (!G.S) return;
    const all = (G.S.chatLog || []).slice(-8);
    box.innerHTML = all.map((l) => `<div class="${l.type || 'sys'}">${esc(l.text)}</div>`).join('');
    const tk = $('chat-ticker');
    if (tk) tk.textContent = all.length ? all[all.length - 1].text : 'Enter — 메모 입력';
  };
  UI.toast = function (msg) {
    const el = $('toast'); if (!el) return; el.textContent = msg; el.classList.add('show');
    clearTimeout(UI.toastTimer); UI.toastTimer = setTimeout(() => el.classList.remove('show'), 1700);
  };
  UI.banner = function (title, sub, color) {
    const el = $('banner'); if (!el) return;
    el.innerHTML = `<div class="b-title" style="${color ? `color:${color}` : ''}">${esc(title)}</div>${sub ? `<div class="b-sub">${esc(sub)}</div>` : ''}`;
    el.classList.add('show');
    clearTimeout(UI.bannerTimer); UI.bannerTimer = setTimeout(() => el.classList.remove('show'), 2600);
  };
  UI.tickHud = function (dt) {
    UI.tickAcc += dt; if (UI.tickAcc < 0.09) return; UI.tickAcc = 0;
    if (!G.S) return;
    if (G.scene === 'play') {
      UI.renderHud();
      const p = G.p; if (!p) return;
      document.querySelectorAll('#quick-bar .qslot').forEach((el) => {
        const id = el.dataset.skill; const cd = p.cd[id] || 0; const def = AK.SKILLS[id];
        el.classList.toggle('on-cd', cd > 0.05);
        el.classList.toggle('no-mp', G.S.mp < def.mp);
        el.querySelector('.cd').textContent = cd > 0.05 ? cd.toFixed(1) : '';
      });
      UI.renderPotionBar();
      if (!UI._mmT || G.time - UI._mmT > 0.1) { UI._mmT = G.time; UI.drawMinimapDynamic(); }
    }
  };
  UI.tickPreview = function (dt) {
    if (!$('create-screen').classList.contains('hidden')) UI.drawCreatePreview(dt);
    if (UI.modal.kind === 'customize' && !$('modal').classList.contains('hidden')) UI.drawCustomizePreview(dt);
    if (UI.modal.kind === 'character' && !$('modal').classList.contains('hidden')) UI.drawCharPreview(dt);
  };

  // ---------------- 퀵슬롯 / 포션 ----------------
  UI.buildQuickBar = function () {
    const bar = $('quick-bar'); bar.innerHTML = '';
    AK.QUICK_KEYS.forEach((id) => {
      const def = AK.SKILLS[id];
      const el = document.createElement('div'); el.className = 'qslot'; el.dataset.skill = id;
      const keyTxt = `${def.key}${def.altKey ? ' / ' + def.altKey : ''}`;
      el.title = `${def.name} (${keyTxt}) — MP ${def.mp}${def.cd ? ' · 쿨타임 ' + (def.cd / 1000) + '초' : ''}${id === 'basic' ? ' · 길게 누르면 연속 공격' : ''}`;
      el.innerHTML = `<span class="k">${def.badge || def.key}</span><canvas width="40" height="40"></canvas><span class="cd"></span>`;
      drawSkillIcon(el.querySelector('canvas'), id);
      el.addEventListener('click', () => { if (G.scene === 'play' && !G.paused) G.trySkill(id); });
      bar.appendChild(el);
    });
  };
  UI.renderQuickBar = function () { if (!G.p) return; UI.tickAcc = 1; UI.tickHud(0); };
  UI.buildPotionBar = function () {
    const bar = $('potion-bar'); if (!bar) return;
    bar.innerHTML = `<div class="qslot potion" data-potion="hp" title="빠른 회복 물약 (1)"><span class="k">1</span><span class="pi">🧪</span><span class="cnt" id="pot-hp-cnt">0</span></div><div class="qslot potion" data-potion="mp" title="빠른 마나 물약 (2)"><span class="k">2</span><span class="pi">💧</span><span class="cnt" id="pot-mp-cnt">0</span></div>`;
    bar.querySelectorAll('[data-potion]').forEach((el) => {
      el.addEventListener('click', () => { if (G.scene === 'play' && !G.paused) G.usePotion(el.dataset.potion); });
    });
  };
  UI.renderPotionBar = function () {
    if (!G.S) return;
    const hp = G.countItem('potion_hp_s') + G.countItem('potion_hp_m') + G.countItem('apple');
    const mp = G.countItem('potion_mp_s') + G.countItem('potion_mp_m');
    const a = $('pot-hp-cnt'), b = $('pot-mp-cnt');
    if (a) { a.textContent = hp; a.parentElement.classList.toggle('empty', hp <= 0); }
    if (b) { b.textContent = mp; b.parentElement.classList.toggle('empty', mp <= 0); }
  };
  function drawSkillIcon(cvs, id) {
    const x = cvs.getContext('2d'); x.imageSmoothingEnabled = false; const S = 40;
    x.clearRect(0, 0, S, S);
    const P = (px, py, w, h, c) => { x.fillStyle = c; x.fillRect(px, py, w, h); };
    if (id === 'basic') {
      for (let i = 0; i < 16; i++) P(9 + i, 30 - i, 5, 5, i % 3 === 2 ? '#ffffff' : '#a8bcd8');
      P(6, 28, 6, 6, '#e8a63a'); P(4, 32, 6, 6, '#7a5230'); P(24, 6, 5, 5, '#e8a63a');
      x.strokeStyle = '#ff9a3a'; x.lineWidth = 3; x.beginPath(); x.arc(20, 20, 13, -1.2, 0.5); x.stroke();
    } else if (id === 'q') {
      x.strokeStyle = '#f08028'; x.lineWidth = 4; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(6, 8 + i * 9, 22, -0.4, 0.9); x.stroke(); }
      x.strokeStyle = '#fff0b8'; x.lineWidth = 1.5; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(6, 8 + i * 9, 22, -0.3, 0.8); x.stroke(); }
    } else if (id === 'e') {
      x.strokeStyle = '#f08028'; x.lineWidth = 5; x.beginPath(); x.ellipse(20, 22, 15, 7, 0, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = '#ffecac'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(20, 16, 7, 12, 0, 0, Math.PI * 2); x.stroke();
      P(18, 4, 4, 8, '#e86a3c'); P(20, 2, 3, 3, '#e86a3c');
    } else if (id === 'r') {
      for (let i = 0; i < 12; i++) P(4, 12 + i, 14 + i, 2, i % 2 ? '#f6c93c' : '#f08a30');
      for (let i = 0; i < 14; i++) P(20 + i, 26 - i, 4, 4, i === 13 ? '#ffffff' : '#a8bcd8');
      P(31, 7, 5, 5, '#ffffff');
    } else if (id === 'f') {
      P(10, 8, 20, 22, '#2f6fc4'); P(12, 10, 16, 18, '#7fbcf4'); P(16, 12, 8, 14, '#e8f4ff'); P(12, 10, 16, 4, '#c8e4ff'); P(18, 4, 4, 5, '#2f6fc4');
      P(18, 16, 4, 8, '#2f6fc4'); P(15, 19, 10, 4, '#2f6fc4');
    }
  }

  // ---------------- 미니맵 ----------------
  UI.invalidateMinimap = function () { UI._mmBase = null; UI._mmMap = null; };
  UI.drawMinimapStatic = function () {
    if (!G.map || !G.S) return;
    const cv = $('minimap'); const W = cv.width, H = cv.height;
    if (!UI._mmBase || UI._mmMap !== G.mapId) {
      const base = document.createElement('canvas'); base.width = W; base.height = H;
      const x = base.getContext('2d');
      const mw = G.mw, mh = G.mh;
      const sc = Math.min((W - 4) / mw, (H - 4) / mh);
      const ox = (W - mw * sc) / 2, oy = (H - mh * sc) / 2;
      UI._mm = { sc, ox, oy }; UI._mmBase = base; UI._mmMap = G.mapId;
      x.fillStyle = '#263421'; x.fillRect(0, 0, W, H);
      const th = A.THEMES[G.map.theme];
      x.fillStyle = th.sky[1]; x.globalAlpha = 0.25; x.fillRect(ox, oy, mw * sc, mh * sc); x.globalAlpha = 1;
      for (let ty = 0; ty < mh; ty++) for (let tx = 0; tx < mw; tx++) {
        const ch = G.rows[ty][tx];
        if (ch === '#' || ch === 'S') { x.fillStyle = th.mid; x.fillRect(ox + tx * sc, oy + ty * sc, Math.ceil(sc), Math.ceil(sc)); }
        else if (ch === '-') { x.fillStyle = '#c88a44'; x.fillRect(ox + tx * sc, oy + ty * sc, Math.max(1, Math.ceil(sc)), Math.max(1, Math.ceil(sc * 0.6))); }
        else if (ch === '~') { x.fillStyle = '#4a98e0'; x.fillRect(ox + tx * sc, oy + ty * sc, Math.ceil(sc), Math.ceil(sc)); }
        else if (ch === 'H' || ch === 'R') { x.fillStyle = '#a87a44'; x.fillRect(ox + tx * sc + 1, oy + ty * sc, Math.max(1, sc - 2), Math.ceil(sc)); }
      }
    }
    const x2 = cv.getContext('2d');
    x2.imageSmoothingEnabled = false;
    x2.clearRect(0, 0, W, H);
    x2.drawImage(UI._mmBase, 0, 0);
    UI.drawMinimapDynamic();
  };
  UI.drawMinimapDynamic = function () {
    if (!G.map || !G.S) return;
    if (!UI._mmBase || UI._mmMap !== G.mapId) { UI.drawMinimapStatic(); return; }
    const cv = $('minimap'); const x = cv.getContext('2d');
    const { sc, ox, oy } = UI._mm;
    // 베이스 다시 그리기
    x.clearRect(0, 0, cv.width, cv.height); x.drawImage(UI._mmBase, 0, 0);
    const t = performance.now();
    // 포탈
    for (const pt of G.portals) {
      const px = ox + pt.x * sc + sc / 2, py = oy + pt.y * sc + sc / 2;
      x.fillStyle = 'rgba(110, 190, 255, .28)'; x.beginPath(); x.arc(px, py, 4.5, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#6ac4ff'; x.beginPath(); x.arc(px, py, 2.4, 0, Math.PI * 2); x.fill();
    }
    // 상자
    for (const c of G.chests) if (!c.opened) { x.fillStyle = '#fff4c8'; x.fillRect(ox + c.x * sc + sc / 2 - 1.5, oy + c.y * sc + sc / 2 - 1.5, 3, 3); }
    // NPC 퀘스트 마커
    for (const n of G.npcs) {
      let mark = null;
      for (const qid in AK.QUESTS) { const q = AK.QUESTS[qid]; if (q.type === 'deliver' && q.target === n.id && G.questComplete(qid)) { mark = '?'; break; } }
      if (mark !== '?') for (const qid of n.quests || []) { const st = G.questState(qid); if (st === 'active' && G.questComplete(qid)) { mark = '?'; break; } if (st === 'available') mark = mark || '!'; }
      if (mark !== '!') for (const qid of n.quests || []) { const st = G.questState(qid); if (st === 'active' && !G.questComplete(qid)) { mark = mark || '...'; } }
      const px = ox + n.x * sc + sc / 2, py = oy + n.y * sc + sc / 2;
      if (mark === '!') { x.fillStyle = '#ffd84a'; x.beginPath(); x.arc(px, py, 4.2 + Math.sin(t / 260) * 0.5, 0, Math.PI * 2); x.fill(); x.fillStyle = '#4a2c10'; x.font = 'bold 7px sans-serif'; x.textAlign = 'center'; x.fillText('!', px, py + 2.5); }
      else if (mark === '?') { x.fillStyle = '#ffe07a'; x.beginPath(); x.arc(px, py, 4.4, 0, Math.PI * 2); x.fill(); x.fillStyle = '#5a3608'; x.font = 'bold 7.5px sans-serif'; x.textAlign = 'center'; x.fillText('?', px, py + 2.6); }
      else if (mark === '...') { x.fillStyle = 'rgba(150, 200, 240, .9)'; x.beginPath(); x.arc(px, py, 2.6, 0, Math.PI * 2); x.fill(); }
      else { x.fillStyle = 'rgba(255, 240, 200, .55)'; x.fillRect(px - 1, py - 1, 2, 2); }
    }
    // 추적 퀘스트 목표 하이라이트
    const tid = G.trackedQuestId();
    if (tid) {
      const gd = G.questGuide(tid);
      if (gd && gd.map === G.mapId && gd.tx != null) {
        const px = ox + gd.tx * sc + sc / 2, py = oy + gd.ty * sc + sc / 2;
        const r = 5 + Math.sin(t / 240) * 1.6;
        x.strokeStyle = '#ffe07a'; x.lineWidth = 1.6; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.stroke();
        x.fillStyle = 'rgba(255, 224, 122, .35)'; x.beginPath(); x.arc(px, py, r * 0.5, 0, Math.PI * 2); x.fill();
      }
    }
    // 보스
    if (G.boss && !G.boss.dead) { x.fillStyle = '#ff5a4a'; x.beginPath(); x.arc(ox + Math.floor(G.boss.x / 32) * sc + sc / 2, oy + Math.floor(G.boss.y / 32) * sc + sc / 2, 4, 0, Math.PI * 2); x.fill(); }
    // 플레이어
    const plx = ox + (G.p.x / 32) * sc, ply = oy + (G.p.y / 32) * sc - 1;
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(plx, ply, 3.2, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ff4a3a'; x.beginPath(); x.arc(plx, ply, 2, 0, Math.PI * 2); x.fill();
  };

  // ---------------- generic modal ----------------
  UI.openModal = function (kind, opts) {
    UI.modal.kind = kind; UI.modal.opts = opts || {};
    UI.modal.sel = null; UI.modal.dropArm = false; UI.modal.titleArm = false;
    if (kind === 'inventory') UI.modal.tab = 'all';
    if (kind === 'quests') UI.modal.tab = 'active';
    if (kind === 'shop') { UI.modal.shopType = (opts && opts.shopType) || 'weapon'; UI.modal.shopTab = 'buy'; }
    if (kind === 'customize') {
      UI.lookDraft = Object.assign({}, G.S.look || AK.DEFAULT_LOOK);
      UI.previewPose = 'idle'; UI.previewT = 0;
    }
    $('modal').classList.remove('hidden');
    G.paused = true;
    UI.renderModal();
  };
  UI.closeModal = function () {
    const wasCustom = UI.modal.kind === 'customize';
    let newName = null;
    if (wasCustom && G.S) { const ni = $('customize-name'); if (ni && ni.value.trim()) newName = ni.value.trim().slice(0, 10); }
    $('modal').classList.add('hidden'); UI.modal.kind = null; G.paused = !!UI.npc.id;
    Snd.sfx('close');
    if (wasCustom && G.S) {
      if (newName) G.S.name = newName;
      UI.applyLookAndSave();
      UI.toast('외형을 저장했어요!');
    }
  };
  UI.applyLookAndSave = function () {
    if (G.S && UI.lookDraft) { G.S.look = Object.assign({}, UI.lookDraft); G.gear(); }
    UI.lastPortraitKey = '';
    UI.refreshAll(); G.save(true);
  };
  UI.modalTitle = function () {
    const k = UI.modal.kind;
    return { inventory: '인벤토리', skills: '스킬', character: '캐릭터', quests: '퀘스트 저널', world: '월드맵', settings: '설정', menu: '메뉴', shop: '상점', enhance: '무기 강화', customize: '캐릭터 꾸미기' }[k] || '';
  };
  UI.renderModal = function () {
    $('modal-title').textContent = UI.modalTitle();
    const body = $('modal-body'); const k = UI.modal.kind; let h = '';
    if (k === 'inventory') h = UI.htmlInventory();
    else if (k === 'skills') h = UI.htmlSkills();
    else if (k === 'character') h = UI.htmlCharacter();
    else if (k === 'quests') h = UI.htmlQuests();
    else if (k === 'world') h = UI.htmlWorld();
    else if (k === 'shop') h = UI.htmlShop();
    else if (k === 'enhance') h = UI.htmlEnhance();
    else if (k === 'settings') h = UI.htmlSettings();
    else if (k === 'menu') h = UI.htmlMenu();
    else if (k === 'customize') h = UI.htmlCustomize();
    body.innerHTML = h;
    UI.fillIcons(body);
    if (k === 'character') UI.drawCharPreview(0);
    if (k === 'customize') { const lr = $('customize-look'); if (lr) UI.renderLookOptions(lr, UI.lookDraft); UI.renderPoseButtonsInto($('customize-pose')); UI.drawCustomizePreview(0); }
  };
  UI.htmlCustomize = function () {
    return `<div class="char-wrap"><div class="char-left">
        <div class="create-preview" style="width:150px;height:200px"><canvas id="customize-preview" width="150" height="200"></canvas></div>
        <div class="create-pose" id="customize-pose" style="display:flex;flex-wrap:wrap;gap:3px;justify-content:center;margin-top:5px"></div>
        <input id="customize-name" maxlength="10" value="${esc(G.S.name)}" placeholder="모험가 이름" style="margin-top:6px;width:100%;font-size:12px;padding:5px 8px;border-radius:8px;border:1.5px solid var(--line-d);background:#fffdf6;text-align:center">
        <div class="m-note" style="margin-top:5px;font-size:9.5px">장착 장비가 있으면 장비 외형이 함께 보여요.</div>
      </div><div>
        <div id="customize-look"></div>
        <div class="m-note" style="margin-top:7px">바뀌는 즉시 반영되고, 「완료」를 누르면 저장돼요.</div>
      </div></div>`;
  };
  UI.renderPoseButtonsInto = function (el) {
    if (!el) return;
    const list = [['idle', '대기'], ['walk', '걷기'], ['run', '달리기'], ['attack', '공격'], ['q', '연속'], ['f', '방어']];
    el.innerHTML = list.map(([k, n]) => `<button class="look-opt ${UI.previewPose === k ? 'sel' : ''}" data-act="cust-pose" data-pose="${k}" style="min-width:0;padding:2px 6px;font-size:9px">${n}</button>`).join('');
  };
  UI.drawCustomizePreview = function (dt) {
    const cv = $('customize-preview'); if (!cv) return;
    UI.previewT += dt || 0;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; const W = cv.width, H = cv.height;
    x.clearRect(0, 0, W, H);
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#fffaf0'); bg.addColorStop(1, '#eedfbe'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    const shd = x.createRadialGradient(W / 2, H - 18, 2, W / 2, H - 18, 48); shd.addColorStop(0, 'rgba(90,60,30,.26)'); shd.addColorStop(1, 'rgba(90,60,30,0)');
    x.save(); x.translate(W / 2, H - 18); x.scale(1, 0.24); x.translate(-W / 2, -(H - 18)); x.fillStyle = shd; x.beginPath(); x.arc(W / 2, H - 18, 48, 0, Math.PI * 2); x.fill(); x.restore();
    const gear = G.gear();
    const fr = UI.previewFrame(UI.previewT, UI.lookDraft, Object.assign({}, gear, { look: UI.lookDraft }));
    x.drawImage(fr, 0, 0, 144, 192, (W - 48 * 2.3) / 2, (H - 64 * 2.3) / 2 + 4, 48 * 2.3, 64 * 2.3);
  };
  UI.drawCharPreview = function (dt) {
    const cv = $('char-preview'); if (!cv) return; const x = cv.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    if (dt) UI.previewT += dt;
    x.clearRect(0, 0, cv.width, cv.height);
    const bg = x.createLinearGradient(0, 0, 0, cv.height); bg.addColorStop(0, '#fffaf0'); bg.addColorStop(1, '#eedfbe');
    x.fillStyle = bg; x.fillRect(0, 0, cv.width, cv.height);
    const fl = x.createRadialGradient(cv.width / 2, cv.height * 0.42, 6, cv.width / 2, cv.height * 0.5, cv.height * 0.62); fl.addColorStop(0, 'rgba(255,255,255,.8)'); fl.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = fl; x.fillRect(0, 0, cv.width, cv.height);
    const shd = x.createRadialGradient(cv.width / 2, cv.height - 12, 2, cv.width / 2, cv.height - 12, 44); shd.addColorStop(0, 'rgba(90,60,30,.26)'); shd.addColorStop(1, 'rgba(90,60,30,0)');
    x.save(); x.translate(cv.width / 2, cv.height - 12); x.scale(1, 0.24); x.translate(-cv.width / 2, -(cv.height - 12)); x.fillStyle = shd; x.beginPath(); x.arc(cv.width / 2, cv.height - 12, 44, 0, Math.PI * 2); x.fill(); x.restore();
    const f = Math.floor(performance.now() / 380) % 4;
    x.drawImage(A.heroFrame('idle', f, G.gear(), G.S.look), 0, 0, 144, 192, 8, 8, 112, 149);
  };

  // ---------------- inventory ----------------
  function itemStatLine(it) {
    const d = AK.ITEMS[it.id]; const parts = []; const e = it.enh || 0;
    const atk = (d.atk || 0) + (d.slot === 'weapon' ? e * 2 : 0);
    const def = (d.def || 0) + (d.slot && d.slot !== 'weapon' && d.slot !== 'necklace' && d.slot !== 'ring' ? e : 0);
    if (atk) parts.push(`공격 +${atk}`); if (def) parts.push(`방어 +${def}`);
    if (d.hp) parts.push(`HP +${d.hp}`); if (d.mp) parts.push(`MP +${d.mp}`); if (d.crit) parts.push(`치명 +${d.crit}%`); if (d.spd) parts.push(`이동 +${d.spd}`);
    return parts.join(' · ');
  }
  function itemDefVal(it, key) {
    const d = AK.ITEMS[it.id]; let v = d[key] || 0; const e = it.enh || 0;
    if (key === 'atk' && d.slot === 'weapon') v += e * 2;
    if (key === 'def' && d.slot && d.slot !== 'weapon' && d.slot !== 'necklace' && d.slot !== 'ring') v += e;
    return v;
  }
  UI.htmlInventory = function () {
    const S = G.S, st = G.calcStats(); const tab = UI.modal.tab;
    const tabs = [['all', '전체'], ['equip', '장비'], ['use', '소비'], ['material', '재료']];
    let h = `<div class="m-tabs">${tabs.map(([k, n]) => `<button class="${tab === k ? 'active' : ''}" data-act="inv-tab" data-tab="${k}">${n}</button>`).join('')}<span style="flex:1"></span><span class="m-note" style="align-self:center">🪙 <b>${S.gold}</b> G · 가방 ${S.inventory.length}/40</span><button class="m-btn" data-act="inv-sort">정렬</button></div>`;
    h += `<div class="inv-grid"><div>`;
    h += `<div class="m-title">장착 장비</div><div class="equip-grid">`;
    for (const sl of AK.SLOTS) {
      const it = S.equip[sl.id]; const d = it ? AK.ITEMS[it.id] : null;
      h += `<div class="eq-slot" data-act="inv-eqsel" data-slot="${sl.id}"><span class="sl">${sl.name}</span>${it ? `<canvas class="ic" width="30" height="30" data-icon="${d.icon}"></canvas><span class="en" style="color:${AK.GRADES[d.grade].color}">${it.enh ? '+' + it.enh + ' ' : ''}${d.name}</span>` : '<span class="en" style="opacity:.5">비어 있음</span>'}</div>`;
    }
    h += `</div><div class="m-title">능력치</div><div class="stat-grid"><div class="stat-row"><span>공격력</span><b>${st.atk}</b></div><div class="stat-row"><span>방어력</span><b>${st.def}</b></div><div class="stat-row"><span>최대 HP</span><b>${st.maxHp}</b></div><div class="stat-row"><span>최대 MP</span><b>${st.maxMp}</b></div><div class="stat-row"><span>치명타</span><b>${st.crit}%</b></div><div class="stat-row"><span>이동속도</span><b>${Math.round(st.speed)}</b></div></div>`;
    h += `</div><div>`;
    h += `<div class="m-title">가방 (${S.inventory.length}/40)</div><div class="inv-slots">`;
    const visible = S.inventory.map((it, idx) => ({ it, idx })).filter(({ it }) => {
      const d = AK.ITEMS[it.id]; if (!d) return false;
      if (tab === 'all') return true; if (tab === 'equip') return d.kind === 'equip'; if (tab === 'use') return d.kind === 'use'; return d.kind === 'material' || d.kind === 'quest';
    });
    for (let i = 0; i < Math.max(visible.length, 24); i++) {
      const v = visible[i];
      if (!v) { h += `<div class="inv-slot" style="opacity:.35"></div>`; continue; }
      const d = AK.ITEMS[v.it.id];
      h += `<div class="inv-slot ${UI.modal.sel === v.idx ? 'sel' : ''}" data-act="inv-sel" data-idx="${v.idx}" title="${esc(d.name)}"><canvas width="32" height="32" data-icon="${d.icon}"></canvas>${v.it.n > 1 ? `<span class="cnt">${v.it.n}</span>` : ''}${v.it.enh ? `<span class="enh">+${v.it.enh}</span>` : ''}</div>`;
    }
    h += `</div><div class="m-title">아이템 정보</div>${UI.invDetailHtml()}</div></div>`;
    return h;
  };
  UI.invDetailHtml = function () {
    const S = G.S;
    if (UI.modal.selSlot) {
      const sl = UI.modal.selSlot; const it = S.equip[sl]; const d = it ? AK.ITEMS[it.id] : null;
      if (!it) return `<div class="detail-box"><div class="m-note">[${AK.SLOT_NAME[sl]}] 슬롯이 비어 있어요.</div></div>`;
      return `<div class="detail-box"><div><span class="dn" style="color:${AK.GRADES[d.grade].color}">${it.enh ? '+' + it.enh + ' ' : ''}${esc(d.name)}</span><span class="dg grade" style="color:${AK.GRADES[d.grade].color}">[${AK.GRADES[d.grade].name} ${AK.SLOT_NAME[sl]}]</span></div><div class="dd">${esc(d.desc || '')}</div><div class="ds2">${itemStatLine(it)}</div><div class="detail-actions"><button class="m-btn" data-act="inv-unequip" data-slot="${sl}">장비 해제</button></div></div>`;
    }
    const idx = UI.modal.sel; if (idx === null || !S.inventory[idx]) return `<div class="detail-box"><div class="m-note">가방의 아이템을 눌러 보세요. 장비를 장착하면 캐릭터 외형과 능력치에 바로 반영돼요.</div></div>`;
    const it = S.inventory[idx]; const d = AK.ITEMS[it.id]; const gr = AK.GRADES[d.grade];
    let cmp = '';
    if (d.kind === 'equip') {
      const cur = S.equip[d.slot]; const keys = [['atk', '공격'], ['def', '방어'], ['hp', 'HP'], ['mp', 'MP'], ['crit', '치명%'], ['spd', '이동']];
      const parts = [];
      for (const [k, n] of keys) { const diff = itemDefVal(it, k) - (cur ? itemDefVal(cur, k) : 0); if (diff !== 0) parts.push(`<span class="${diff < 0 ? 'minus' : ''}">${n} ${diff > 0 ? '+' : ''}${diff}</span>`); }
      cmp = `<div class="ds2" style="margin-top:3px">장착 중인 ${cur ? '「' + esc(AK.ITEMS[cur.id].name) + '」' : '빈 슬롯'} 대비: ${parts.length ? parts.join(' · ') : '동일'}</div>`;
    }
    let actions = '';
    if (d.kind === 'use') actions += `<button class="m-btn green" data-act="inv-use" data-idx="${idx}">사용</button>`;
    if (d.kind === 'equip') actions += `<button class="m-btn green" data-act="inv-equip" data-idx="${idx}" ${d.lvReq > S.lv ? 'disabled' : ''}>장착${d.lvReq > S.lv ? ` (Lv.${d.lvReq})` : ''}</button>`;
    actions += `<button class="m-btn ${UI.modal.dropArm ? 'red' : ''}" data-act="inv-drop" data-idx="${idx}">${UI.modal.dropArm ? '한 번 더 누르면 버리기!' : '버리기'}</button>`;
    return `<div class="detail-box"><div><span class="dn" style="color:${gr.color}">${it.enh ? '+' + it.enh + ' ' : ''}${esc(d.name)}${it.n > 1 ? ' ×' + it.n : ''}</span><span class="dg grade" style="color:${gr.color}">[${gr.name}${d.kind === 'equip' ? ' · ' + AK.SLOT_NAME[d.slot] : d.kind === 'use' ? ' · 소비' : d.kind === 'material' ? ' · 재료' : ' · 퀘스트'}]</span></div><div class="dd">${esc(d.desc || '')}</div>${d.kind === 'equip' ? `<div class="ds2">${itemStatLine(it)}</div>${cmp}<div class="m-note" style="font-size:10px">사용 가능 레벨: Lv.${d.lvReq || 1}</div>` : d.heal ? `<div class="ds2">HP +${d.heal}</div>` : d.mp ? `<div class="ds2">MP +${d.mp}</div>` : ''}<div class="detail-actions">${actions}</div></div>`;
  };
  UI.handleModalAct = function (act, data) {
    const S = G.S; if (!S) return;
    switch (act) {
      case 'modal-close': UI.closeModal(); break;
      case 'inv-tab': UI.modal.tab = data.tab; UI.modal.sel = null; UI.modal.selSlot = null; UI.renderModal(); Snd.sfx('click'); break;
      case 'inv-sel': UI.modal.sel = parseInt(data.idx, 10); UI.modal.selSlot = null; UI.modal.dropArm = false; UI.renderModal(); Snd.sfx('click'); break;
      case 'inv-eqsel': UI.modal.selSlot = data.slot; UI.modal.sel = null; UI.modal.dropArm = false; UI.renderModal(); Snd.sfx('click'); break;
      case 'inv-sort': S.inventory.sort((a, b) => { const da = AK.ITEMS[a.id], db = AK.ITEMS[b.id]; const ord = { equip: 0, use: 1, material: 2, quest: 3 }; if (da.kind !== db.kind) return ord[da.kind] - ord[db.kind]; const ga = AK.GRADE_ORDER.indexOf(da.grade), gb = AK.GRADE_ORDER.indexOf(db.grade); if (ga !== gb) return gb - ga; return a.id < b.id ? -1 : 1; }); UI.modal.sel = null; UI.renderModal(); Snd.sfx('click'); break;
      case 'inv-use': UI.useInv(parseInt(data.idx, 10)); break;
      case 'inv-equip': UI.equipInv(parseInt(data.idx, 10)); break;
      case 'inv-unequip': UI.unequipSlot(data.slot); break;
      case 'inv-drop':
        if (!UI.modal.dropArm) { UI.modal.dropArm = true; UI.renderModal(); return; }
        { const idx = parseInt(data.idx, 10); const it = S.inventory[idx]; if (it) { UI.modal.dropArm = false; G.dropItem(it.id, 1, G.p.x + G.p.facing * 26, G.p.y - 30, { uid: it.uid, enh: it.enh }); S.inventory.splice(idx, 1); UI.modal.sel = null; Snd.sfx('close'); G.log(`${AK.ITEMS[it.id].name}을(를) 바닥에 버렸어요.`, 'sys'); UI.refreshAll(); G.save(true); } }
        break;
      case 'stat-plus': {
        if (S.statPoints <= 0) return; const st = data.stat; if (!(st in S.stats)) return;
        S.stats[st]++; S.statPoints--; const c = G.calcStats(); S.hp = Math.min(S.hp, c.maxHp); S.mp = Math.min(S.mp, c.maxMp);
        Snd.sfx('levelup'); UI.refreshAll(); G.save(true); break;
      }
      case 'q-tab': UI.modal.tab = data.tab; UI.renderModal(); Snd.sfx('click'); break;
      case 'q-track': G.setTracked(data.id); UI.renderModal(); Snd.sfx('click'); break;
      case 'goto-quest-m': {
        // 저널에서 빠르게 닫고 지도 표시
        UI.closeModal(); UI.openModal('world'); break;
      }
      case 'shop-tab': UI.modal.shopTab = data.tab; UI.renderModal(); Snd.sfx('click'); break;
      case 'shop-buy': UI.buy(data.id, data.kind); break;
      case 'shop-sell': UI.sell(parseInt(data.idx, 10)); break;
      case 'enhance-do': UI.doEnhance(); break;
      case 'set-bgm': Snd.setBgm(!Snd.bgmOn); S.settings.bgm = Snd.bgmOn; UI.renderModal(); Snd.sfx('click'); G.save(true); break;
      case 'set-sfx': Snd.setSfx(!Snd.sfxOn); S.settings.sfx = Snd.sfxOn; UI.renderModal(); Snd.sfx('click'); G.save(true); break;
      case 'set-shake': S.settings.shake = !S.settings.shake; UI.renderModal(); Snd.sfx('click'); G.save(true); break;
      case 'set-save': G.save(); Snd.sfx('open'); break;
      case 'set-login': UI.doGoogleLogin(); break;
      case 'set-logout': UI.closeModal(); UI.doLogout(); break;
      case 'set-title':
        if (!UI.modal.titleArm) { UI.modal.titleArm = true; UI.renderModal(); return; }
        G.save(true); UI.closeModal(); UI.showTitle(); break;
      case 'menu-open': UI.openModal(data.kind); break;
      case 'cust-pose': UI.previewPose = data.pose; UI.previewT = 0; UI.renderPoseButtonsInto($('customize-pose')); Snd.sfx('click'); break;
      case 'cust-reset': UI.lookDraft = Object.assign({}, AK.DEFAULT_LOOK); UI.renderLookOptions($('customize-look'), UI.lookDraft); G.applyLook(UI.lookDraft); Snd.sfx('click'); break;
      case 'look-pick': break;
      default: break;
    }
  };
  // look 옵션 클릭(모달 내부용) — modal-body 위임 클릭에서 data-look 처리
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#modal-body [data-look]');
    if (!b) return;
    UI.pickLookOption(b.dataset.look, b.dataset.val);
  });

  UI.useInv = function (idx) {
    const S = G.S, it = S.inventory[idx]; if (!it) return; const d = AK.ITEMS[it.id];
    if (d.kind !== 'use') return;
    const st = G.calcStats();
    if (d.heal && S.hp >= st.maxHp && !d.mp) { UI.toast('HP가 이미 가득해요'); return; }
    if (d.mp && !d.heal && S.mp >= st.maxMp) { UI.toast('MP가 이미 가득해요'); return; }
    if (d.heal) { const b = S.hp; S.hp = Math.min(st.maxHp, S.hp + d.heal); G.popup(G.p.x, G.p.y - 64, `+${Math.round(S.hp - b)}`, '#8fe87a'); }
    if (d.mp) { const b = S.mp; S.mp = Math.min(st.maxMp, S.mp + d.mp); G.popup(G.p.x, G.p.y - 76, `+${Math.round(S.mp - b)} MP`, '#8fc8ff'); }
    Snd.sfx('potion');
    if (it.n > 1) it.n--; else { S.inventory.splice(idx, 1); UI.modal.sel = null; }
    UI.refreshAll(); G.save(true);
  };
  UI.equipInv = function (idx) {
    const S = G.S, it = S.inventory[idx]; if (!it) return; const d = AK.ITEMS[it.id];
    if (!d || d.kind !== 'equip') return;
    if (d.lvReq > S.lv) { UI.toast(`Lv.${d.lvReq} 이상만 장착할 수 있어요`); Snd.sfx('error'); return; }
    S.inventory.splice(idx, 1);
    const old = S.equip[d.slot]; S.equip[d.slot] = it; if (old) S.inventory.push(old);
    const st = G.calcStats(); S.hp = Math.min(S.hp, st.maxHp); S.mp = Math.min(S.mp, st.maxMp);
    G.gear(); UI.modal.sel = null; Snd.sfx('equip');
    UI.lastPortraitKey = '';
    G.log(`【${d.name}】 장착! 외형이 바뀌었어요.`, 'sys');
    UI.refreshAll(); G.save(true);
  };
  UI.unequipSlot = function (slot) {
    const S = G.S; const it = S.equip[slot]; if (!it) return;
    if (S.inventory.length >= 40) { UI.toast('가방이 가득 찼어요'); return; }
    S.equip[slot] = null; S.inventory.push(it);
    const st = G.calcStats(); S.hp = Math.min(S.hp, st.maxHp); S.mp = Math.min(S.mp, st.maxMp);
    G.gear(); UI.modal.selSlot = null; Snd.sfx('equip'); UI.lastPortraitKey = ''; UI.refreshAll(); G.save(true);
  };

  // ---------------- skills ----------------
  UI.htmlSkills = function () {
    let h = `<div class="m-note" style="margin-bottom:6px">검사 스킬 5종 — <b>좌클릭</b> 기본 검격(캔버스 꾹 누르면 연속 · 3타 콤보, <b>X</b> 키도 가능) / <b>Q</b> 연속 베기 / <b>E</b> 회전 베기 / <b>R</b> 돌진 베기(무적 대시) / <b>F</b> 방어 자세. 빠른 물약은 <b>1</b>(HP)·<b>2</b>(MP).</div>`;
    AK.QUICK_KEYS.forEach((id) => {
      const d = AK.SKILLS[id];
      h += `<div class="skill-row"><canvas width="34" height="34" data-skillicon="${id}"></canvas><span class="keycap">${d.key}</span><div style="flex:1"><span class="sn">${d.name}</span> <span class="sm">· MP ${d.mp}${d.cd ? ' · 쿨타임 ' + (d.cd / 1000) + '초' : ''}${d.power ? ' · 위력 ' + Math.round(d.power * 100) + '%' + (d.hits > 1 ? ' ×' + d.hits : '') : ''}</span><div class="sd">${d.desc}</div></div></div>`;
    });
    h += `<div class="m-title">직업 정보</div><div class="m-note">현재 직업: <b>검사</b> · 최대 Lv.20.<br>로드맵: Lv.10 1차 전직(<b>검무사·수호기사</b> 등 5직업 × 2계열 = 10전직), Lv.30/60/100 차수별 전직, 최종 Lv.120. 정적 배포판에서는 검사 기본 스킬을 완성해 구현했어요.</div>`;
    return h;
  };

  // ---------------- character ----------------
  UI.htmlCharacter = function () {
    const S = G.S, st = G.calcStats(), cls = AK.CLASSES[S.classId];
    const need = G.expNext(S.lv), ch = G.currentChapter();
    const statRow = (k, label, tip) => `<div class="stat-row"><span>${label} <span style="color:#b0521c">${S.stats[k]}</span> <span class="m-note" style="font-size:10px">${tip}</span></span><button class="plus" data-act="stat-plus" data-stat="${k}" ${S.statPoints <= 0 ? 'disabled' : ''}>+</button></div>`;
    return `<div class="char-wrap"><div class="char-left">
        <canvas id="char-preview" width="128" height="164"></canvas>
        <div class="char-name">${esc(S.name)}</div>
        <div class="char-sub">Lv.${S.lv} ${cls.name} · ${AK.CHAPTERS[ch] ? AK.CHAPTERS[ch].title.split(' — ')[0] : ''}</div>
        <div class="m-note" style="margin-top:4px">EXP ${S.lv >= AK.MAX_LEVEL ? 'MAX' : `${S.exp} / ${need}`}</div>
        <div class="q-bar" style="margin:4px 10px"><i style="width:${S.lv >= AK.MAX_LEVEL ? 100 : S.exp / need * 100}%"></i></div>
        <div class="m-note" style="margin-top:6px">HP ${Math.ceil(S.hp)}/${st.maxHp} · MP ${Math.floor(S.mp)}/${st.maxMp}<br>🪙 ${S.gold} G · 플레이 ${Math.floor(G.time / 60)}분</div>
      </div><div>
        <div class="m-title">능력치 <span class="sp-badge">남은 포인트 ${S.statPoints}</span></div>
        <div class="stat-grid">${statRow('STR', 'STR', '공격력 +1.6')}${statRow('DEX', 'DEX', '치명 +0.35%')}${statRow('INT', 'INT', 'MP +3')}${statRow('VIT', 'VIT', 'HP +6 · 방어 +0.8')}</div>
        <div class="m-title">전투 능력치</div>
        <div class="stat-grid"><div class="stat-row"><span>공격력</span><b>${st.atk}</b></div><div class="stat-row"><span>방어력</span><b>${st.def}</b></div><div class="stat-row"><span>최대 HP</span><b>${st.maxHp}</b></div><div class="stat-row"><span>최대 MP</span><b>${st.maxMp}</b></div><div class="stat-row"><span>치명타율</span><b>${st.crit}%</b></div><div class="stat-row"><span>이동속도</span><b>${Math.round(st.speed)}</b></div></div>
        <div class="m-title">장착 장비</div>
        <div class="m-note">${AK.SLOTS.map((sl) => { const it = S.equip[sl.id]; return it ? `<b>${sl.name}</b> ${it.enh ? '+' + it.enh + ' ' : ''}${esc(AK.ITEMS[it.id].name)}` : `<span style="opacity:.55">${sl.name} —</span>`; }).join(' · ')}</div>
        <div class="m-title">외형</div>
        <div class="m-note">${UI.lookSummary(S.look).map(esc).join(' · ')} <button class="m-btn" style="margin-left:4px" data-act="menu-open" data-kind="customize">🎨 꾸미기 (V)</button></div>
        <div class="m-title">직업 로드맵</div>
        <div class="m-note">${cls.desc}<br>${cls.future ? '전직 계열: ' + cls.future.join(' / ') : ''} — 1차 Lv.10 · 2차 Lv.30 · 3차 Lv.60 · 4차 Lv.100 · 최종 Lv.120 (로드맵)</div>
      </div></div>`;
  };

  // ---------------- quest journal ----------------
  UI.htmlQuests = function () {
    const S = G.S; const tab = UI.modal.tab;
    const tabs = [['active', '진행 중'], ['available', '수락 가능'], ['done', '완료']];
    const counts = { active: 0, available: 0, done: 0 };
    for (const id in AK.QUESTS) { const st = G.questState(id); if (st === 'active') counts.active++; else if (st === 'available') counts.available++; else if (st === 'done') counts.done++; }
    let h = `<div class="m-tabs">${tabs.map(([k, n]) => `<button class="${tab === k ? 'active' : ''}" data-act="q-tab" data-tab="${k}">${n} ${counts[k]}</button>`).join('')}<span style="flex:1"></span><span class="m-note" style="align-self:center">NPC에게 말을 걸어 수락·보고 · <b>추적하기</b>로 트래커/미니맵 목표 변경</span></div>`;
    let list = Object.keys(AK.QUESTS).filter((id) => G.questState(id) === tab);
    if (!list.length) h += `<div class="m-note" style="padding:10px 4px">${tab === 'active' ? '진행 중인 퀘스트가 없어요. 초록마을에서 NPC 머리 위 <b style="color:#e6882e">!</b> 표시를 찾아가 보세요!' : tab === 'available' ? '지금 바로 받을 수 있는 퀘스트가 없어요. 다른 퀘스트를 완료하면 열려요.' : '아직 완료한 퀘스트가 없어요.'}</div>`;
    const tid = G.trackedQuestId();
    for (const id of list) {
      const q = AK.QUESTS[id]; const prog = G.questProgress(id); const giver = AK.NPCS[q.giver];
      const st = G.questState(id);
      const complete = st === 'active' && prog >= q.count && q.type !== 'deliver';
      const reportNpc = q.type === 'deliver' ? AK.NPCS[q.target] : giver;
      const isTracked = tid === id;
      const rwItems = (q.reward.items || []).map((i) => `<span><canvas width="20" height="20" data-icon="${AK.ITEMS[i.id].icon}"></canvas> ${esc(AK.ITEMS[i.id].name)}${i.n > 1 ? ' ×' + i.n : ''}</span>`).join('');
      h += `<div class="q-card ${isTracked ? 'tracked' : ''} ${st === 'done' ? 'done' : ''}">`;
      h += `<div><span class="qt">${esc(q.title)}</span><span class="q-tag">${q.chapter}장</span>${isTracked ? '<span class="q-tag track">추적 중</span>' : ''}${complete ? '<span class="q-tag complete">완료 가능!</span>' : ''}<span class="qg">의뢰인: ${esc(giver.name)} (${esc(AK.MAPS[giver.map].name)})</span></div>`;
      h += `<div class="qd">${esc(q.story)}</div>`;
      (q.steps || []).forEach((s, i) => {
        let done = false;
        if (st === 'done') done = true;
        else if (st === 'active') done = (i === 0) ? (q.type !== 'deliver' && prog >= q.count) : false;
        h += `<div class="q-step ${done ? 'done' : ''}"><span class="box">${done ? '✓' : ''}</span>${esc(s)}</div>`;
      });
      if (st !== 'done') { h += `<div style="margin-top:5px"><div class="q-bar ${complete ? 'ready' : ''}"><i style="width:${Math.min(100, prog / q.count * 100)}%"></i></div><div class="m-note" style="margin-top:2px">진행 ${prog} / ${q.count} · 📍 ${esc(q.region || '')}${(complete || q.type === 'deliver') ? ` · → ${esc(reportNpc.name)}에게 ${q.type === 'deliver' ? '전달' : '보고'} (${esc(AK.MAPS[reportNpc.map].name)})` : ''}</div></div>`; }
      else h += `<div class="m-note" style="margin-top:3px">📍 ${esc(q.region || '')} · 완료됨</div>`;
      h += `<div class="q-rewards"><span>보상:</span><span>EXP ${q.reward.exp || 0}</span><span>🪙 ${q.reward.gold || 0}G</span>${rwItems}</div>`;
      if (st === 'active') h += `<div class="q-foot"><span class="m-note">${isTracked ? '트래커·미니맵·포탈 안내에 표시 중' : '트래커에 표시되지 않음'}</span><button class="m-btn ${isTracked ? 'orange' : ''}" data-act="q-track" data-id="${id}">${isTracked ? '추적 해제' : '추적하기'}</button></div>`;
      h += `</div>`;
    }
    return h;
  };

  // ---------------- world map ----------------
  UI.htmlWorld = function () {
    const cur = G.mapId;
    const byMap = {};
    for (const id in AK.QUESTS) {
      const st = G.questState(id); if (st === 'locked' || st === 'done') continue;
      const q = AK.QUESTS[id]; const m = q.map || AK.NPCS[q.giver].map;
      (byMap[m] = byMap[m] || { avail: 0, active: 0, ready: 0 });
      if (st === 'available') byMap[m].avail++; else if (st === 'active') { if (G.questComplete(id)) byMap[m].ready++; else byMap[m].active++; }
    }
    let h = `<div class="m-legend"><span><b style="color:#d8951a">!</b> 수락 가능</span><span><b style="color:#e6882e">?</b> 완료 보고</span><span><b style="color:#3f8fd8">●</b> 진행 목표</span><span><b style="color:#c84a3a">◆</b> 현재 위치</span></div><div class="world-wrap">`;
    for (const m of AK.WORLD_MAPS) {
      const mk = byMap[m.id] || {}; const marks = [];
      if (mk.avail) marks.push(`<span style="color:#d8951a">! 수락 가능 ${mk.avail}</span>`);
      if (mk.ready) marks.push(`<span style="color:#e6882e">? 완료 ${mk.ready}</span>`);
      if (mk.active) marks.push(`<span style="color:#3f8fd8">● 진행 ${mk.active}</span>`);
      const conns = m.connects.map((c) => AK.MAPS[c].name).join(', ');
      h += `<div class="w-card ${m.id === cur ? 'cur' : ''}">${m.id === cur ? '<span class="w-here">현재 위치</span>' : ''}<div class="wb" style="background:linear-gradient(180deg, ${m.color} 0%, ${A.shade(m.color, 0.35)} 58%, #f8ecd0 58%, #e8d0a0 100%)"></div><div class="wn">${m.name}</div><div class="wl">${m.lv}</div><div class="wd">${m.sub}</div><div class="w-marks">${marks.join(' · ') || '<span style="opacity:.5">표시 없음</span>'}</div><div class="wc">연결: ${conns}</div></div>`;
    }
    h += `</div><div class="m-title">모험왕국 로드맵 (서버·콘텐츠 업데이트)</div><div class="m-note">해변마을 · 모래사막 · 눈꽃마을 · 얼음동굴 · 용의 계곡 · 고대유적 · 왕의 성 · 구름섬 · 지하광산 — 총 6개 대륙 30개 이상 사냥터를 목표로 해요.<br><b>솔직한 안내:</b> 지금 보고 있는 페이지는 GitHub Pages 정적 배포판이라 싱글플레이(계정별 로컬 저장)만 동작해요. 실시간 멀티플레이 서버는 별도 실행 환경이 필요하며 설계는 <b>docs/TECHNICAL_ARCHITECTURE.md</b>에 정리되어 있어요.</div>`;
    return h;
  };

  // ---------------- shop / enhance ----------------
  UI.htmlShop = function () {
    const S = G.S, type = UI.modal.shopType, tab = UI.modal.shopTab;
    const title = { weapon: '대장장이 벤의 대장간', armor: '방어구 상인 리아', general: '약사 미아의 약국' }[type] || '상점';
    let h = `<div class="m-tabs"><button class="${tab === 'buy' ? 'active' : ''}" data-act="shop-tab" data-tab="buy">구매</button><button class="${tab === 'sell' ? 'active' : ''}" data-act="shop-tab" data-tab="sell">판매</button><span style="flex:1"></span><span class="m-note" style="align-self:center">${title} · 🪙 <b>${S.gold}</b> G</span></div>`;
    if (tab === 'buy') {
      for (const id of AK.SHOPS[type] || []) {
        const d = AK.ITEMS[id]; const gr = AK.GRADES[d.grade];
        const stats = d.kind === 'equip' ? itemStatLine({ id, enh: 0 }) : (d.heal ? `HP +${d.heal}` : d.mp ? `MP +${d.mp}` : '');
        const lvOk = !d.lvReq || d.lvReq <= S.lv;
        h += `<div class="m-row"><canvas class="ic" width="30" height="30" data-icon="${d.icon}"></canvas><div style="flex:1;min-width:0"><span class="nm" style="color:${gr.color}">${esc(d.name)}</span> <span class="grade" style="font-size:10px;color:${gr.color}">[${gr.name}]</span> <span class="ds">${stats} · ${esc(d.desc || '')}${d.lvReq ? ` (Lv.${d.lvReq}+)` : ''}</span></div><span class="pr">${d.price} G</span><button class="m-btn green" data-act="shop-buy" data-id="${id}" data-kind="${d.kind === 'equip' ? 'equip' : 'item'}" ${S.gold < d.price || !lvOk ? 'disabled' : ''}>구매</button></div>`;
      }
    } else {
      if (!S.inventory.length) h += `<div class="m-note">판매할 아이템이 없어요.</div>`;
      S.inventory.forEach((it, idx) => {
        const d = AK.ITEMS[it.id]; if (!d || d.kind === 'quest' || !d.price) return; const gr = AK.GRADES[d.grade];
        const price = Math.floor(d.price * 0.4) + (it.enh ? it.enh * 30 : 0);
        h += `<div class="m-row"><canvas class="ic" width="30" height="30" data-icon="${d.icon}"></canvas><div style="flex:1;min-width:0"><span class="nm" style="color:${gr.color}">${it.enh ? '+' + it.enh + ' ' : ''}${esc(d.name)}${it.n > 1 ? ' ×' + it.n : ''}</span> <span class="ds">${esc(d.desc || '')}</span></div><span class="pr">${price} G</span><button class="m-btn orange" data-act="shop-sell" data-idx="${idx}">판매</button></div>`;
      });
    }
    return h;
  };
  UI.buy = function (id, kind) {
    const S = G.S, d = AK.ITEMS[id]; if (!d) return;
    if (S.gold < d.price) { UI.toast('골드가 부족해요'); Snd.sfx('error'); return; }
    if (d.kind === 'equip' && S.inventory.length >= 40) { UI.toast('가방이 가득 찼어요'); return; }
    S.gold -= d.price;
    if (kind === 'equip') S.inventory.push({ id, n: 1, uid: G.uid(), enh: 0 }); else G.addItem(id, 1);
    Snd.sfx('coin'); G.log(`${d.name}을(를) 구매했어요 (-${d.price}G)`, 'loot');
    UI.refreshAll(); G.save(true);
  };
  UI.sell = function (idx) {
    const S = G.S, it = S.inventory[idx]; if (!it) return; const d = AK.ITEMS[it.id];
    if (!d || d.kind === 'quest' || !d.price) return;
    const price = Math.floor(d.price * 0.4) + (it.enh ? it.enh * 30 : 0);
    S.gold += price;
    if (it.n > 1) it.n--; else S.inventory.splice(idx, 1);
    Snd.sfx('coin'); G.log(`${d.name}을(를) 판매했어요 (+${price}G)`, 'loot');
    UI.refreshAll(); G.save(true);
  };
  UI.htmlEnhance = function () {
    const S = G.S, it = S.equip.weapon;
    if (!it) return `<div class="m-note">먼저 무기를 장착해 주세요! (I: 인벤토리 → 무기 장착)</div>`;
    const d = AK.ITEMS[it.id]; const enh = it.enh || 0; const max = 5;
    const costGold = 80 + enh * 90, costShard = 1 + Math.floor(enh / 2);
    const shards = G.countItem('enhance_shard');
    let h = `<div class="m-note">대장장이 벤: "강화의 파편과 골드를 가져오면 무기를 더 단단하게 벼려 줄게!" — 강화 성공 확률 <b>100%</b>, 최대 <b>+${max}</b>, 강화 1당 공격력 +2.</div>`;
    h += `<div class="m-row"><canvas class="ic" width="30" height="30" data-icon="${d.icon}"></canvas><div style="flex:1"><span class="nm" style="color:${AK.GRADES[d.grade].color}">+${enh} ${esc(d.name)}</span> <span class="ds">현재 공격력 +${d.atk + enh * 2} → 다음 강화 시 <b>+${d.atk + (enh + 1) * 2}</b></span></div></div>`;
    if (enh >= max) h += `<div class="m-title">최대 강화 완료! (+${max})</div>`;
    else {
      h += `<div class="m-title">필요 재료</div><div class="m-note">🪙 골드 ${costGold} G (보유 ${S.gold} G) · 강화의 파편 ×${costShard} (보유 ${shards})</div>`;
      h += `<div style="margin-top:8px"><button class="m-btn orange" data-act="enhance-do" ${S.gold < costGold || shards < costShard ? 'disabled' : ''}>+${enh + 1} 강화하기</button></div>`;
    }
    h += `<div class="m-note" style="margin-top:8px">강화의 파편은 버섯숲·바람언덕의 몬스터에게서 가끔 떨어져요.</div>`;
    return h;
  };
  UI.doEnhance = function () {
    const S = G.S, it = S.equip.weapon; if (!it) return; const enh = it.enh || 0; if (enh >= 5) return;
    const costGold = 80 + enh * 90, costShard = 1 + Math.floor(enh / 2);
    if (S.gold < costGold || G.countItem('enhance_shard') < costShard) { Snd.sfx('error'); return; }
    S.gold -= costGold; G.removeItemById('enhance_shard', costShard);
    it.enh = enh + 1; Snd.sfx('enhance');
    G.log(`무기 강화 성공! 【+${it.enh} ${AK.ITEMS[it.id].name}】`, 'loot');
    UI.banner('강화 성공!', `+${it.enh} ${AK.ITEMS[it.id].name}`, '#ffb04a');
    UI.refreshAll(); G.save(true);
  };

  // ---------------- settings / menu ----------------
  UI.htmlSettings = function () {
    const S = G.S; const info = UI.authInfo;
    const acc = info.signedIn
      ? `<div class="account-chip">${info.photo ? `<img class="av" src="${esc(info.photo)}" alt="">` : `<div class="av">${esc((info.name || 'G')[0])}</div>`}<div style="flex:1"><div class="an">${esc(info.name)}</div><div class="ae">${esc(info.email || '')} · 이 계정 전용 세이브</div></div><button class="m-btn red" data-act="set-logout">로그아웃</button></div>`
      : `<div class="account-chip"><div class="av">G</div><div style="flex:1"><div class="an">게스트 플레이 중</div><div class="ae">Google로 로그인하면 계정별로 세이브가 따로 저장돼요</div></div><button class="m-btn green" data-act="set-login">Google로 로그인</button></div>`;
    return `<div class="set-grid">
      <div class="set-card" style="grid-column:1/-1"><h4>👤 계정</h4>${acc}<div class="m-note">Google 로그인(Firebase Auth)은 실제 계정 인증이며, 세이브는 계정별로 이 브라우저에 분리 저장돼요(<code>ak_save_v2_u_&lt;uid&gt;</code> / 게스트 <code>ak_save_v2_guest</code>). 클라우드 동기화는 다른 게임 데이터와 분리하기 위해 아직 쓰지 않아요.</div></div>
      <div class="set-card"><h4>🔊 소리</h4><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="toggle ${Snd.bgmOn ? 'on' : 'off'}" data-act="set-bgm">BGM ${Snd.bgmOn ? 'ON' : 'OFF'}</button><button class="toggle ${Snd.sfxOn ? 'on' : 'off'}" data-act="set-sfx">효과음 ${Snd.sfxOn ? 'ON' : 'OFF'}</button></div><div class="m-note" style="margin-top:5px">Web Audio 칩튠 BGM 6트랙 + 효과음 29종.</div></div>
      <div class="set-card"><h4>🖥 화면</h4><button class="toggle ${S.settings.shake ? 'on' : 'off'}" data-act="set-shake">화면 흔들림 ${S.settings.shake ? 'ON' : 'OFF'}</button><div class="m-note" style="margin-top:5px">기준 해상도 1280×720 · 모바일 390×844 터치 조작 지원.</div></div>
      <div class="set-card"><h4>💾 저장</h4><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="m-btn green" data-act="set-save">지금 저장하기</button><button class="m-btn ${UI.modal.titleArm ? 'red' : ''}" data-act="set-title">${UI.modal.titleArm ? '한 번 더 누르면 타이틀로!' : '타이틀로 돌아가기'}</button></div><div class="m-note" style="margin-top:5px">자동 저장: 8초마다 · 지역 이동 · 아이템/퀘스트/레벨업 시. 저장 위치: 브라우저 localStorage(계정별).</div></div>
      <div class="set-card"><h4>⌨ 조작법</h4><div class="m-note">이동 <b>A/D</b>·<b>←/→</b> · 달리기 <b>Shift</b> · 점프 <b>Space</b>(코요테 타임·버퍼 지원, ↓+Space로 발판 내려가기)<br>사다리·밧줄 <b>W/S</b> · 대화·포탈·상자 <b>W/↑</b><br>기본 공격 <b>좌클릭</b>(캔버스를 꾹 누르면 연속 · 클릭한 쪽을 바라보고 3타 콤보, <b>X</b> 키도 가능) · 스킬 <b>Q/E/R/F</b> · 줍기 <b>Z</b> · 빠른 물약 <b>1/2</b><br>인벤 <b>I</b> · 스킬 <b>K</b> · 캐릭터 <b>C</b> · 퀘스트 <b>J</b> · 월드맵 <b>M</b> · 꾸미기 <b>V</b> · 설정 <b>Esc</b></div></div>
      <div class="set-card" style="grid-column:1/-1"><h4>🌐 현재 버전 안내 — ${esc(AK.VER)}</h4><div class="m-note">이 페이지는 <b>GitHub Pages 정적 호스팅</b>에서 동작하는 <b>싱글플레이(계정별 로컬 저장) 클라이언트</b>예요. 실시간 멀티플레이(Colyseus + PostgreSQL) 서버는 Node.js 서버 환경이 필요해 여기서는 구동되지 않아요. 로그는 이 화면에만 표시되며, 다른 접속자·파티·길드·친구 기능은 로드맵입니다. (설계: docs/TECHNICAL_ARCHITECTURE.md)</div></div>
    </div>`;
  };
  UI.htmlMenu = function () {
    return `<div class="menu-grid">
      <button data-act="menu-open" data-kind="inventory">🎒<br>인벤토리</button><button data-act="menu-open" data-kind="skills">✨<br>스킬</button><button data-act="menu-open" data-kind="character">🧝<br>캐릭터</button>
      <button data-act="menu-open" data-kind="quests">📜<br>퀘스트</button><button data-act="menu-open" data-kind="world">🗺<br>월드맵</button><button data-act="menu-open" data-kind="customize">🎨<br>꾸미기</button>
      <button data-act="menu-open" data-kind="settings">⚙<br>설정</button>
    </div><div class="m-note" style="margin-top:8px">현재 버전: ${esc(AK.VER)} · 싱글플레이(계정별 로컬 저장).</div>`;
  };

  // ---------------- NPC dialogue ----------------
  UI.openNpc = function (id) {
    const npc = AK.NPCS[id]; if (!npc) return;
    UI.npc = { id, text: npc.line(G), flavorIdx: 0 };
    $('npc-dialog').classList.remove('hidden'); G.paused = true;
    Snd.sfx('open');
    UI.renderNpc();
  };
  UI.closeNpc = function () {
    $('npc-dialog').classList.add('hidden'); UI.npc.id = null; G.paused = !!UI.modal.kind;
    Snd.sfx('close');
    if (G.pendingCutscene && !UI.modal.kind) { /* update()에서 재생 */ }
  };
  UI.npcOptions = function (npc) {
    const opts = [];
    // 전달형 퀘스트
    for (const id in AK.QUESTS) {
      const q = AK.QUESTS[id];
      if (q.type === 'deliver' && q.target === npc.id && G.questState(id) === 'active') {
        const ok = G.questComplete(id);
        opts.push({ label: ok ? `✉ 편지 전달하기: ${q.title}` : `✉ ${q.title} — 아직 편지가 없어요`, cls: ok ? 'c' : '', disabled: !ok, act: () => {
          if (G.completeQuest(id)) { UI.npc.text = `편지를 잘 받았어요! ${q.title} 완료!\n${AK.NPCS[q.giver].name}에게도 고맙다고 전해 줘! ${UI.totoThanks(id)}`; UI.renderNpc(); }
        } });
      }
    }
    for (const id of npc.quests || []) {
      const q = AK.QUESTS[id]; const st = G.questState(id);
      if (st === 'available') {
        opts.push({ label: `📜 퀘스트 수락: ${q.title}`, cls: 'q', act: () => {
          if (G.acceptQuest(id)) {
            UI.npc.text = G.questState(id) === 'done' ? `${UI.thanksText(npc, q)}\n보상: EXP ${q.reward.exp || 0} · ${q.reward.gold || 0}G` : `${UI.acceptText(npc, q)}\n목표: ${q.steps[0]} (${q.region})\n보상: EXP ${q.reward.exp || 0} · ${q.reward.gold || 0}G${(q.reward.items || []).map((i) => ` · ${AK.ITEMS[i.id].name}${i.n > 1 ? '×' + i.n : ''}`).join('')}`;
            UI.renderNpc();
          }
        } });
      } else if (st === 'active') {
        const prog = G.questProgress(id); const ok = prog >= q.count;
        if (ok) opts.push({ label: `✅ 퀘스트 완료: ${q.title}`, cls: 'c', act: () => { if (G.completeQuest(id)) { UI.npc.text = UI.thanksText(npc, q); UI.renderNpc(); } } });
        else opts.push({ label: `⏳ 진행 중: ${q.title} (${prog}/${q.count})`, disabled: true, act: () => { } });
      }
    }
    if (npc.shop) opts.push({ label: `🛒 상점 열기 — ${npc.role}`, act: () => { UI.closeNpc(); UI.openModal('shop', { shopType: npc.shop }); } });
    if (npc.smith) opts.push({ label: '⚒ 무기 강화하기', act: () => { UI.closeNpc(); UI.openModal('enhance'); } });
    opts.push({ label: '💬 이야기 듣기', cls: 'talk', act: () => { const hints = npc.hints || ['좋은 하루예요!']; UI.npc.text = hints[UI.npc.flavorIdx++ % hints.length]; UI.renderNpc(); } });
    opts.push({ label: '닫기', act: () => UI.closeNpc() });
    return opts;
  };
  UI.acceptText = function (npc, q) {
    const map = { rowen: '좋아! 자세한 건 아래 목표를 보게.', sophie: '좋아요! 조심히 다녀오세요!', ben: '허허, 부탁하지!', mia: '음, 부탁할게요.', ria: '좋아요, 기대할게요!', toto: '와! 고마워, 모험가!', bin: '…부탁하지.', amel: '고맙네.' };
    return map[npc.id] || '좋아요!';
  };
  UI.thanksText = function (npc, q) {
    const done = { rowen: '정말 훌륭하네! 이 마을에 자네 같은 모험가가 있어 든든하군.', sophie: '고마워요! 이제 한결 마음이 놓여요.', ben: '하하! 역시 내 눈은 틀리지 않았어!', mia: '완벽해요. 연구가 한 걸음 나아갔어요.', ria: '와, 진짜 가져왔네요! 약속대로 드릴게요!', toto: '우와, 최고야! 이제 숲이 안전해질 거야!', bin: '…수고했다. 기록에 남겨 두지.', amel: '허허, 고맙네. 마을이 다시 숨을 쉬는군.' };
    return (done[npc.id] || '훌륭해요!') + ` 【${q.title}】 완료!`;
  };
  UI.totoThanks = function (id) {
    if (id === 'q08') return '화답으로 숲의 포자 관찰도 도와줄래?';
    return '';
  };
  UI.renderNpc = function () {
    const npc = AK.NPCS[UI.npc.id]; if (!npc) return;
    $('npc-name').textContent = npc.name;
    $('npc-role').textContent = npc.role;
    const ch = G.currentChapter();
    $('npc-chapter-tag').textContent = ch >= 5 ? '에필로그' : `제${ch}장`;
    $('npc-text').textContent = UI.npc.text;
    const cvs = $('npc-portrait'); const x = cvs.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.clearRect(0, 0, 64, 64); x.drawImage(A.portrait(npc.look), 0, 0, 128, 128, 0, 0, 64, 64);
    const box = $('npc-options'); box.innerHTML = '';
    const opts = UI.npcOptions(npc);
    opts.forEach((o, i) => {
      const b = document.createElement('button'); b.textContent = o.label; if (o.cls) b.className = o.cls; if (o.disabled) b.disabled = true; b.dataset.act = 'npc-opt-' + i;
      b.addEventListener('click', () => { if (!o.disabled) { Snd.sfx('click'); o.act(); UI.refreshAll(); } });
      box.appendChild(b);
    });
  };

  // ---------------- 스토리 컷신 ----------------
  UI.showCutscene = function (cs) {
    UI.cutscene = cs;
    $('cutscene').classList.remove('hidden');
    $('npc-dialog').classList.add('hidden'); $('modal').classList.add('hidden');
    UI.modal.kind = null; UI.npc.id = null;
    UI.renderCutscene();
  };
  UI.renderCutscene = function () {
    const cs = G.cutscene || UI.cutscene; if (!cs) return;
    const line = cs.lines[cs.idx] || { text: '' };
    let name = line.name || '', look = null;
    if (line.who === 'narrator') { name = ''; }
    else if (AK.NPCS[line.who]) { name = line.name || AK.NPCS[line.who].name; look = AK.NPCS[line.who].look; }
    else if (line.who === 'morgan') { name = '고목의 수호자 모르가'; look = 'morgan'; }
    $('cs-name').textContent = name;
    $('cs-text').textContent = line.text || '';
    $('cs-step').textContent = `${cs.idx + 1} / ${cs.lines.length}`;
    const cvs = $('cs-portrait'); const x = cvs.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.clearRect(0, 0, 72, 72);
    if (look === 'morgan') {
      // 모르가 실루엣 아이콘
      x.fillStyle = '#2a1c12'; x.fillRect(0, 0, 72, 72);
      const g = x.createRadialGradient(36, 42, 4, 36, 42, 40); g.addColorStop(0, 'rgba(255,160,80,.55)'); g.addColorStop(1, 'rgba(255,160,80,0)');
      x.fillStyle = g; x.fillRect(0, 0, 72, 72);
      x.fillStyle = '#6e4728'; x.beginPath(); x.ellipse(36, 54, 22, 24, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#cf6c30'; x.beginPath(); x.ellipse(36, 18, 26, 14, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffe07a'; x.beginPath(); x.arc(28, 42, 4, 0, Math.PI * 2); x.arc(44, 42, 4, 0, Math.PI * 2); x.fill();
    } else if (look) {
      const p = A.portrait(look); x.drawImage(p, 0, 0, 128, 128, 4, 4, 64, 64);
    } else {
      x.fillStyle = '#2c2116'; x.fillRect(0, 0, 72, 72);
      x.fillStyle = '#ffd66b'; x.font = 'bold 30px serif'; x.textAlign = 'center'; x.fillText('✦', 36, 46);
    }
  };
  UI.hideCutscene = function () { $('cutscene').classList.add('hidden'); UI.cutscene = null; };
  UI.skipCutscene = function () { while (G.cutscene) G.advanceCutscene(); };

  // ---------------- 아이콘 채우기 ----------------
  UI.fillIcons = function (root) {
    (root || document).querySelectorAll('canvas[data-icon]').forEach((cv) => {
      const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height);
      x.drawImage(A.icon(cv.dataset.icon), 0, 0, 32, 32, 0, 0, cv.width, cv.height);
    });
    (root || document).querySelectorAll('canvas[data-skillicon]').forEach((cv) => { drawSkillIcon(cv, cv.dataset.skillicon); });
  };
  UI.tickCharPreview = function (dt) { UI.tickPreview(dt || 0); };
})();
