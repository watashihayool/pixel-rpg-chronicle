// ============================================================
//  모험왕국 — UI (HUD · 대화 · 인벤토리 · 상점 · 퀘스트 · 월드맵 · 설정)
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art, G = AK.G, Snd = AK.Sound;
  const $ = (id) => document.getElementById(id);
  const UI = AK.UI = {
    modal: { kind: null, tab: 'all', sel: null, selSlot: null, shopType: null, shopTab: 'buy', dropArm: false, titleArm: false, menuReturn: null },
    npc: { id: null, text: '', flavorIdx: 0 },
    tickAcc: 0, bannerTimer: null, toastTimer: null,
    lastPortraitGear: '',
  };

  UI.init = function () {
    // HUD 메뉴 버튼
    document.querySelectorAll('#menu-bar [data-open]').forEach((b) => {
      b.addEventListener('click', () => { Snd.sfx('open'); UI.openModal(b.dataset.open); });
    });
    $('btn-mobile-menu').addEventListener('click', () => { Snd.sfx('open'); UI.openModal('menu'); });
    $('modal-close').addEventListener('click', () => UI.closeModal());
    $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') UI.closeModal(); });
    $('npc-close').addEventListener('click', () => UI.closeNpc());
    // 퀵슬롯
    UI.buildQuickBar();
    // 타이틀/생성 버튼
    $('btn-new').addEventListener('click', () => { Snd.init(); Snd.sfx('open'); UI.pendingName = ($('title-name').value || '').trim() || '모험가'; UI.showCreate(); });
    $('btn-continue').addEventListener('click', () => { Snd.init(); Snd.sfx('open'); if (G.load()) { UI.hideOverlays(); G.startPlay(); UI.refreshAll(); UI.banner('초록마을', '다시 모험을 시작해요!'); } });
    $('btn-create-go').addEventListener('click', () => { Snd.init(); UI.createAndStart(); });
    $('btn-create-back').addEventListener('click', () => { UI.showTitle(); });
    // 채팅 입력 / 접힘–펼침
    const ci = $('chat-input');
    const cbox = $('chat-box');
    const openChat = () => cbox.classList.add('open');
    const closeChatSoon = () => { setTimeout(() => { if (document.activeElement !== ci && !ci.value) cbox.classList.remove('open'); }, 1600); };
    ci.addEventListener('focus', openChat);
    ci.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        const v = ci.value.trim();
        if (v) { G.chat(`[${G.S.name}] ${v}`, 'me'); UI.renderChat(); G.save(true); }
        ci.value = ''; ci.blur(); closeChatSoon();
      } else if (e.key === 'Escape') { ci.blur(); cbox.classList.remove('open'); }
    });
    ci.addEventListener('blur', () => { if (!ci.value) closeChatSoon(); });
    $('chat-box').addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target === ci) return;
      cbox.classList.toggle('open');
      if (cbox.classList.contains('open')) ci.focus();
    });
    // modal body 범용 클릭 위임
    $('modal-body').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      UI.handleModalAct(b.dataset.act, b.dataset);
    });
    // 퀘스트 트래커 클릭 → 퀘스트 창
    $('quest-tracker').addEventListener('click', () => UI.openModal('quests'));
    if (G) G.onEvent = (type, payload) => {
      if (type === 'chat') UI.renderChat();
      else if (type === 'toast') UI.toast(payload);
      else if (type === 'banner') UI.banner(payload.title, payload.sub, payload.color);
    };
  };

  // ---------------- overlays ----------------
  UI.hideOverlays = function () {
    $('title-screen').classList.add('hidden'); $('create-screen').classList.add('hidden');
    $('hud').classList.remove('hidden'); $('modal').classList.add('hidden'); $('npc-dialog').classList.add('hidden');
    G.paused = false;
  };
  UI.showTitle = function () {
    G.scene = 'title'; G.paused = false; G.S = null;
    $('hud').classList.add('hidden'); $('title-screen').classList.remove('hidden'); $('create-screen').classList.add('hidden');
    $('modal').classList.add('hidden'); $('npc-dialog').classList.add('hidden');
    UI.modal.kind = null;
    const btn = $('btn-continue');
    if (G.hasSave()) {
      btn.disabled = false;
      try { const s = JSON.parse(localStorage.getItem(AK.SAVE_KEY)); btn.textContent = `이어하기 — ${s.name} Lv.${s.lv}`; } catch (e) { btn.textContent = '이어하기'; }
    } else { btn.disabled = true; btn.textContent = '이어하기 (저장 없음)'; }
    if ($('title-name') && !$('title-name').value) $('title-name').value = '하율';
    Snd.bgm('title');
  };
  UI.showCreate = function () {
    $('title-screen').classList.add('hidden'); $('create-screen').classList.remove('hidden');
    const wrap = $('class-cards'); wrap.innerHTML = '';
    UI.selClass = 'swordsman';
    Object.values(AK.CLASSES).forEach((c) => {
      const card = document.createElement('div');
      card.className = 'ccard' + (c.playable ? ' sel' : ' locked');
      card.dataset.cls = c.id;
      let look = A.defaultGear();
      if (c.id === 'swordsman') look = Object.assign({}, look, { weapon: 'wood', top: 'top_cloth', cape: 'cloak_init' });
      const cvs = document.createElement('canvas'); cvs.width = 60; cvs.height = 80; const cx = cvs.getContext('2d'); cx.imageSmoothingEnabled = false;
      cx.drawImage(A.heroFrame('idle', 0, look), 0, 0, 48, 64, 0, 0, 60, 80);
      card.appendChild(cvs);
      const cn = document.createElement('div'); cn.className = 'cn'; cn.textContent = c.name; card.appendChild(cn);
      const ce = document.createElement('div'); ce.className = 'ce'; ce.textContent = c.en.toUpperCase(); card.appendChild(ce);
      const cb = document.createElement('div'); cb.className = 'cb'; cb.textContent = c.playable ? '플레이 가능' : '추후 업데이트'; card.appendChild(cb);
      const cd = document.createElement('div'); cd.className = 'cd2'; cd.textContent = c.playable ? '근접 검격 · 연속/회전/돌진/방어' : ('전직: ' + c.future.join(' · ')); card.appendChild(cd);
      card.addEventListener('click', () => {
        if (!c.playable) { UI.toast(`${c.name}은(는) 추후 업데이트에서 만나요! (로드맵)`); Snd.sfx('error'); return; }
        UI.selClass = c.id; Snd.sfx('click');
        wrap.querySelectorAll('.ccard').forEach((el) => el.classList.toggle('sel', el === card));
      });
      wrap.appendChild(card);
    });
    $('create-name').value = UI.pendingName || '하율';
  };
  UI.createAndStart = function () {
    const name = ($('create-name').value || '').trim() || '모험가';
    const S = G.newState(name);
    S.classId = UI.selClass || 'swordsman';
    G.S = S; G.time = 0;
    // 기본 장비 지급 (외형에 바로 반영)
    const eq = (id) => ({ id, uid: G.uid(), enh: 0 });
    S.equip.weapon = eq('wood_sword'); S.equip.armor = eq('cloth_top'); S.equip.pants = eq('cloth_pants');
    S.equip.shoes = eq('cloth_shoes'); S.equip.cape = eq('cloak_init'); S.equip.gloves = eq('cloth_gloves');
    S.inventory.push({ id: 'potion_hp_s', n: 3 }, { id: 'apple', n: 2 });
    G.initPlayer();
    const st = G.calcStats(); S.hp = st.maxHp; S.mp = st.maxMp;
    UI.hideOverlays();
    G.startPlay();
    UI.refreshAll();
    UI.banner('초록마을', '모험왕국에 오신 걸 환영해요!');
    G.save(true);
    Snd.bgm('village');
  };

  // ---------------- HUD ----------------
  UI.onHud = function () { return G.scene === 'play' && G.S && !$('hud').classList.contains('hidden'); };
  UI.refreshAll = function () {
    if (!G.S) return;
    UI.renderHud(); UI.renderQuestTracker(); UI.renderChat(); UI.renderQuickBar();
    if (UI.modal.kind) UI.renderModal();
    if (UI.npc.id) UI.renderNpc();
    UI.drawMinimapStatic();
  };
  UI.renderHud = function () {
    if (!G.S) return; const S = G.S, st = G.calcStats();
    $('hud-name').textContent = S.name;
    $('hud-lv').textContent = `Lv.${S.lv} ${AK.CLASSES[S.classId].name}`;
    $('hud-hp').style.width = Math.max(0, Math.min(100, S.hp / st.maxHp * 100)) + '%';
    $('hud-mp').style.width = Math.max(0, Math.min(100, S.mp / st.maxMp * 100)) + '%';
    const need = G.expNext(S.lv), pct = S.lv >= AK.MAX_LEVEL ? 100 : S.exp / need * 100;
    $('hud-exp').style.width = Math.max(0, Math.min(100, pct)) + '%';
    $('hud-hp-txt').textContent = `${Math.ceil(S.hp)} / ${st.maxHp}`;
    $('hud-mp-txt').textContent = `${Math.floor(S.mp)} / ${st.maxMp}`;
    $('hud-exp-txt').textContent = S.lv >= AK.MAX_LEVEL ? 'MAX' : `${(S.exp / need * 100).toFixed(0)}%`;
    $('hud-loc').textContent = AK.MAPS[G.mapId].name;
    if (AK.ART_GEAR) {
      const gk = JSON.stringify(AK.ART_GEAR);
      if (gk !== UI.lastPortraitGear) {
        UI.lastPortraitGear = gk;
        const cvs = $('hud-portrait'); const x = cvs.getContext('2d'); x.imageSmoothingEnabled = false;
        x.clearRect(0, 0, 44, 44); x.drawImage(A.portrait('hero'), 0, 0, 64, 64, 0, 0, 44, 44);
      }
    }
    // 보스 바
    const bb = $('boss-bar');
    if (G.boss && !G.boss.dead) {
      bb.classList.remove('hidden');
      $('boss-name').textContent = G.boss.def.name;
      $('boss-phase').textContent = G.boss.phase >= 2 ? '— 2단계 분노' : '';
      $('boss-fill').style.width = Math.max(0, G.boss.hp / G.boss.maxHp * 100) + '%';
    } else bb.classList.add('hidden');
  };
  UI.renderQuestTracker = function () {
    const box = $('quest-tracker'); if (!G.S) return; const S = G.S;
    let h = '<h4>진행 중인 퀘스트</h4>'; let n = 0;
    for (const id in S.quests) {
      const st = S.quests[id]; if (!st || !st.active) continue;
      const q = AK.QUESTS[id]; const prog = G.questProgress(id);
      const done = prog >= q.count;
      h += `<div class="qt-item"><div class="t">${q.title}${done ? ' <span class="done">✓완료</span>' : ''}</div><div class="p">${q.type === 'kill' ? `처치 ${prog}/${q.count}` : q.type === 'collect' ? `수집 ${prog}/${q.count}` : `전달 ${prog}/${q.count}`} · ${AK.NPCS[q.giver].name}</div></div>`;
      n++;
      if (n >= 3) break;
    }
    if (!n) h += '<div class="qt-empty">NPC의 ! 표시를 찾아가 퀘스트를 받아 보세요.</div>';
    box.innerHTML = h;
  };
  UI.renderChat = function () {
    const box = $('chat-log'); if (!G.S) return;
    const all = G.S.chatLog || [];
    box.innerHTML = all.slice(-6).map((l) => `<div class="${l.type || 'sys'}">${escapeHtml(l.text)}</div>`).join('');
    const tk = $('chat-ticker');
    if (tk) tk.textContent = all.length ? all[all.length - 1].text : '채팅 (오프라인) — Enter 또는 클릭';
  };
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  UI.toast = function (msg) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(UI.toastTimer); UI.toastTimer = setTimeout(() => el.classList.remove('show'), 1500);
  };
  UI.banner = function (title, sub, color) {
    const el = $('banner');
    el.innerHTML = `<div class="b-title" style="${color ? `color:${color}` : ''}">${escapeHtml(title)}</div>${sub ? `<div class="b-sub">${escapeHtml(sub)}</div>` : ''}`;
    el.classList.add('show');
    clearTimeout(UI.bannerTimer); UI.bannerTimer = setTimeout(() => el.classList.remove('show'), 2200);
  };
  UI.tickHud = function (dt) {
    UI.tickAcc += dt; if (UI.tickAcc < 0.1) return; UI.tickAcc = 0;
    if (!G.S) return;
    UI.renderHud();
    // quick cooldowns
    const p = G.p; if (!p) return;
    document.querySelectorAll('#quick-bar .qslot').forEach((el) => {
      const id = el.dataset.skill; const cd = p.cd[id] || 0; const def = AK.SKILLS[id];
      el.classList.toggle('on-cd', cd > 0.05);
      el.classList.toggle('no-mp', G.S.mp < def.mp);
      el.querySelector('.cd').textContent = cd > 0.05 ? cd.toFixed(1) : '';
    });
    // 1초마다 미니맵 갱신
    if (!UI._mmT || G.time - UI._mmT > 0.12) { UI._mmT = G.time; UI.drawMinimapDynamic(); }
  };

  // ---------------- quick bar ----------------
  UI.buildQuickBar = function () {
    const bar = $('quick-bar'); bar.innerHTML = '';
    AK.QUICK_KEYS.forEach((id) => {
      const def = AK.SKILLS[id];
      const el = document.createElement('div'); el.className = 'qslot'; el.dataset.skill = id;
      el.title = `${def.name} (${def.key}) — MP ${def.mp}${def.cd ? ' · 쿨타임 ' + (def.cd / 1000) + '초' : ''}`;
      el.innerHTML = `<span class="k">${def.key}</span><canvas width="40" height="40"></canvas><span class="cd"></span>`;
      drawSkillIcon(el.querySelector('canvas'), id);
      el.addEventListener('click', () => { if (G.scene === 'play' && !G.paused) G.trySkill(id); });
      bar.appendChild(el);
    });
  };
  UI.renderQuickBar = function () { if (!G.p) return; UI.tickAcc = 1; UI.tickHud(0); };
  function drawSkillIcon(cvs, id) {
    const x = cvs.getContext('2d'); x.imageSmoothingEnabled = false; const S = 40;
    x.clearRect(0, 0, S, S);
    const P = (px, py, w, h, c) => { x.fillStyle = c; x.fillRect(px, py, w, h); };
    if (id === 'basic') {
      for (let i = 0; i < 16; i++) P(9 + i, 30 - i, 5, 5, i % 3 === 2 ? '#ffffff' : '#8fa4c0');
      P(6, 28, 6, 6, '#d8962a'); P(4, 32, 6, 6, '#6e4624'); P(24, 6, 5, 5, '#d8962a');
      x.strokeStyle = '#e8892e'; x.lineWidth = 3; x.beginPath(); x.arc(20, 20, 13, -1.2, 0.5); x.stroke();
    } else if (id === 'q') {
      x.strokeStyle = '#d8701e'; x.lineWidth = 4; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(6, 8 + i * 9, 22, -0.4, 0.9); x.stroke(); }
      x.strokeStyle = '#ffe8a0'; x.lineWidth = 1.5; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(6, 8 + i * 9, 22, -0.3, 0.8); x.stroke(); }
    } else if (id === 'e') {
      x.strokeStyle = '#d8701e'; x.lineWidth = 5; x.beginPath(); x.ellipse(20, 22, 15, 7, 0, 0, Math.PI * 2); x.stroke();
      x.strokeStyle = '#ffe08a'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(20, 16, 7, 12, 0, 0, Math.PI * 2); x.stroke();
      P(18, 4, 4, 8, '#d85a34'); P(20, 2, 3, 3, '#d85a34');
    } else if (id === 'r') {
      for (let i = 0; i < 12; i++) P(4, 12 + i, 14 + i, 2, i % 2 ? '#f6c93c' : '#e8892e');
      for (let i = 0; i < 14; i++) P(20 + i, 26 - i, 4, 4, i === 13 ? '#ffffff' : '#8fa4c0');
      P(31, 7, 5, 5, '#ffffff');
    } else if (id === 'f') {
      P(10, 8, 20, 22, '#2f6fc4'); P(12, 10, 16, 18, '#7fbcf4'); P(16, 12, 8, 14, '#e8f4ff'); P(12, 10, 16, 4, '#c8e4ff'); P(18, 4, 4, 5, '#2f6fc4');
      P(18, 16, 4, 8, '#2f6fc4'); P(15, 19, 10, 4, '#2f6fc4');
    }
  }

  // ---------------- minimap ----------------
  UI.drawMinimapStatic = function () {
    if (!G.map || !G.S) return;
    const cv = $('minimap'); const x = cv.getContext('2d');
    const mw = G.mw, mh = G.mh, W = cv.width, H = cv.height;
    const sc = Math.min((W - 6) / mw, (H - 6) / mh);
    const ox = (W - mw * sc) / 2, oy = (H - mh * sc) / 2;
    UI._mm = { sc, ox, oy };
    x.fillStyle = '#2f4a2a'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#9fd08a'; x.fillRect(ox, oy, mw * sc, mh * sc);
    const th = A.THEMES[G.map.theme];
    for (let ty = 0; ty < mh; ty++) for (let tx = 0; tx < mw; tx++) {
      const ch = G.rows[ty][tx];
      if (ch === '#' || ch === 'S') { x.fillStyle = th.mid; x.fillRect(ox + tx * sc, oy + ty * sc, Math.ceil(sc), Math.ceil(sc)); }
      else if (ch === '-') { x.fillStyle = '#c88a44'; x.fillRect(ox + tx * sc, oy + ty * sc, Math.max(1, Math.ceil(sc)), Math.max(1, Math.ceil(sc))); }
      else if (ch === '~') { x.fillStyle = '#4a98e0'; x.fillRect(ox + tx * sc, oy + ty * sc, Math.ceil(sc), Math.ceil(sc)); }
    }
    UI.drawMinimapDynamic();
  };
  UI.drawMinimapDynamic = function () {
    if (!UI._mm || !G.map) return; const cv = $('minimap'); const x = cv.getContext('2d');
    UI.drawMinimapStaticBg ? 0 : 0;
    // redraw static base then dots (cheap)
    const { sc, ox, oy } = UI._mm;
    for (const pt of G.portals) { x.fillStyle = '#4a8aff'; x.fillRect(ox + pt.x * sc - 1, oy + pt.y * sc - 1, Math.ceil(sc) + 2, Math.ceil(sc) + 2); }
    for (const n of G.npcs) { x.fillStyle = '#ffd24a'; x.fillRect(ox + n.x * sc, oy + n.y * sc - 1, Math.ceil(sc) + 1, Math.ceil(sc) + 1); }
    for (const c of G.chests) if (!c.opened) { x.fillStyle = '#ffffff'; x.fillRect(ox + c.x * sc, oy + c.y * sc, Math.ceil(sc), Math.ceil(sc)); }
    if (G.boss && !G.boss.dead) { x.fillStyle = '#c04aff'; x.fillRect(ox + Math.floor(G.boss.x / 32) * sc - 2, oy + Math.floor(G.boss.y / 32) * sc - 2, Math.ceil(sc) + 4, Math.ceil(sc) + 4); }
    x.fillStyle = '#ff3a2a'; x.fillRect(ox + Math.floor(G.p.x / 32) * sc - 1, oy + Math.floor(G.p.y / 32) * sc - 2, Math.ceil(sc) + 2, Math.ceil(sc) + 3);
    x.strokeStyle = '#fff'; x.lineWidth = 1; x.strokeRect(ox + Math.floor(G.p.x / 32) * sc - 1.5, oy + Math.floor(G.p.y / 32) * sc - 2.5, Math.ceil(sc) + 3, Math.ceil(sc) + 4);
  };

  // ---------------- generic modal ----------------
  UI.openModal = function (kind, opts) {
    UI.modal.kind = kind; UI.modal.opts = opts || {};
    UI.modal.sel = null; UI.modal.dropArm = false; UI.modal.titleArm = false;
    if (kind === 'inventory') UI.modal.tab = 'all';
    if (kind === 'quests') UI.modal.tab = 'active';
    if (kind === 'shop') { UI.modal.shopType = (opts && opts.shopType) || 'weapon'; UI.modal.shopTab = 'buy'; }
    $('modal').classList.remove('hidden');
    G.paused = true;
    UI.renderModal();
  };
  UI.closeModal = function () {
    $('modal').classList.add('hidden'); UI.modal.kind = null; G.paused = !!UI.npc.id;
    Snd.sfx('close');
  };
  UI.modalTitle = function () {
    const k = UI.modal.kind;
    return { inventory: '인벤토리', skills: '스킬', character: '캐릭터', quests: '퀘스트', world: '월드맵', settings: '설정', menu: '메뉴', shop: '상점', enhance: '무기 강화' }[k] || '';
  };
  UI.renderModal = function () {
    $('modal-title').textContent = UI.modalTitle();
    const body = $('modal-body');
    const k = UI.modal.kind;
    let h = '';
    if (k === 'inventory') h = UI.htmlInventory();
    else if (k === 'skills') h = UI.htmlSkills();
    else if (k === 'character') h = UI.htmlCharacter();
    else if (k === 'quests') h = UI.htmlQuests();
    else if (k === 'world') h = UI.htmlWorld();
    else if (k === 'shop') h = UI.htmlShop();
    else if (k === 'enhance') h = UI.htmlEnhance();
    else if (k === 'settings') h = UI.htmlSettings();
    else if (k === 'menu') h = UI.htmlMenu();
    body.innerHTML = h;
    // char canvas
    if (k === 'character') UI.drawCharPreview();
  };
  UI.drawCharPreview = function () {
    const cv = $('char-preview'); if (!cv) return; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, cv.width, cv.height);
    x.fillStyle = 'rgba(255,250,235,.6)'; x.fillRect(0, 0, cv.width, cv.height);
    x.fillStyle = 'rgba(160,120,70,.25)'; x.beginPath(); x.ellipse(cv.width / 2, cv.height - 16, 42, 10, 0, 0, Math.PI * 2); x.fill();
    x.drawImage(A.heroFrame('idle', Math.floor(performance.now() / 400) % 4, AK.ART_GEAR), 0, 0, 48, 64, 12, 12, 104, 138);
  };

  // ---------------- inventory ----------------
  function itemStatLine(it) {
    const d = AK.ITEMS[it.id]; const parts = [];
    const e = it.enh || 0;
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
    const S = G.S, st = G.calcStats();
    const tab = UI.modal.tab;
    const tabs = [['all', '전체'], ['equip', '장비'], ['use', '소비'], ['material', '재료']];
    let h = `<div class="m-tabs">${tabs.map(([k, n]) => `<button class="${tab === k ? 'active' : ''}" data-act="inv-tab" data-tab="${k}">${n}</button>`).join('')}<span style="flex:1"></span><span class="m-note" style="align-self:center">🪙 <b>${S.gold}</b> G · 가방 ${S.inventory.length}/40</span><button class="m-btn" data-act="inv-sort">정렬</button></div>`;
    // equipment
    h += `<div class="inv-grid"><div>`;
    h += `<div class="m-title">장착 장비</div><div class="equip-grid">`;
    for (const sl of AK.SLOTS) {
      const it = S.equip[sl.id]; const d = it ? AK.ITEMS[it.id] : null;
      h += `<div class="eq-slot" data-act="inv-eqsel" data-slot="${sl.id}"><span class="sl">${sl.name}</span>${it ? `<canvas class="ic" width="30" height="30" data-icon="${d.icon}"></canvas><span class="en" style="color:${AK.GRADES[d.grade].color}">${it.enh ? '+' + it.enh + ' ' : ''}${d.name}</span>` : '<span class="en" style="opacity:.5">비어 있음</span>'}</div>`;
    }
    h += `</div>`;
    h += `<div class="m-title">능력치</div><div class="stat-grid"><div class="stat-row"><span>공격력</span><b>${st.atk}</b></div><div class="stat-row"><span>방어력</span><b>${st.def}</b></div><div class="stat-row"><span>최대 HP</span><b>${st.maxHp}</b></div><div class="stat-row"><span>최대 MP</span><b>${st.maxMp}</b></div><div class="stat-row"><span>치명타</span><b>${st.crit}%</b></div><div class="stat-row"><span>이동속도</span><b>${Math.round(st.speed)}</b></div></div>`;
    h += `</div><div>`;
    // inventory grid
    h += `<div class="m-title">가방 (${S.inventory.length}/40)</div><div class="inv-slots">`;
    const visible = S.inventory.map((it, idx) => ({ it, idx })).filter(({ it }) => {
      const d = AK.ITEMS[it.id]; if (!d) return false;
      if (tab === 'all') return true; if (tab === 'equip') return d.kind === 'equip'; if (tab === 'use') return d.kind === 'use'; return d.kind === 'material' || d.kind === 'quest';
    });
    for (let i = 0; i < Math.max(visible.length, 24); i++) {
      const v = visible[i];
      if (!v) { h += `<div class="inv-slot" style="opacity:.35"></div>`; continue; }
      const d = AK.ITEMS[v.it.id];
      h += `<div class="inv-slot ${UI.modal.sel === v.idx ? 'sel' : ''}" data-act="inv-sel" data-idx="${v.idx}" title="${d.name}"><canvas width="32" height="32" data-icon="${d.icon}"></canvas>${v.it.n > 1 ? `<span class="cnt">${v.it.n}</span>` : ''}${v.it.enh ? `<span class="enh">+${v.it.enh}</span>` : ''}</div>`;
    }
    h += `</div>`;
    // detail
    h += `<div class="m-title">아이템 정보</div>`;
    h += UI.invDetailHtml();
    h += `</div></div>`;
    return h;
  };
  UI.invDetailHtml = function () {
    const S = G.S;
    if (UI.modal.selSlot) {
      const sl = UI.modal.selSlot; const it = S.equip[sl]; const d = it ? AK.ITEMS[it.id] : null;
      if (!it) return `<div class="detail-box"><div class="m-note">[${AK.SLOT_NAME[sl]}] 슬롯이 비어 있어요.</div></div>`;
      return `<div class="detail-box"><div><span class="dn" style="color:${AK.GRADES[d.grade].color}">${it.enh ? '+' + it.enh + ' ' : ''}${d.name}</span><span class="dg grade" style="color:${AK.GRADES[d.grade].color}">[${AK.GRADES[d.grade].name} ${AK.SLOT_NAME[sl]}]</span></div><div class="dd">${d.desc || ''}</div><div class="ds2">${itemStatLine(it)}</div><div class="detail-actions"><button class="m-btn" data-act="inv-unequip" data-slot="${sl}">장비 해제</button></div></div>`;
    }
    const idx = UI.modal.sel; if (idx === null || !S.inventory[idx]) return `<div class="detail-box"><div class="m-note">가방의 아이템을 눌러 보세요. 장비는 「장착」하면 캐릭터 외형과 능력치에 바로 반영돼요.</div></div>`;
    const it = S.inventory[idx]; const d = AK.ITEMS[it.id]; const gr = AK.GRADES[d.grade];
    let cmp = '';
    if (d.kind === 'equip') {
      const cur = S.equip[d.slot]; const keys = [['atk', '공격'], ['def', '방어'], ['hp', 'HP'], ['mp', 'MP'], ['crit', '치명%'], ['spd', '이동']];
      let parts = [];
      for (const [k, n] of keys) { const diff = itemDefVal(it, k) - (cur ? itemDefVal(cur, k) : 0); if (diff !== 0) parts.push(`<span class="${diff < 0 ? 'minus' : ''}">${n} ${diff > 0 ? '+' : ''}${diff}</span>`); }
      cmp = `<div class="ds2" style="margin-top:3px">장착 중인 ${cur ? '「' + AK.ITEMS[cur.id].name + '」' : '빈 슬롯'} 대비: ${parts.length ? parts.join(' · ') : '동일'}</div>`;
    }
    let actions = '';
    if (d.kind === 'use') actions += `<button class="m-btn green" data-act="inv-use" data-idx="${idx}">사용</button>`;
    if (d.kind === 'equip') {
      actions += `<button class="m-btn green" data-act="inv-equip" data-idx="${idx}" ${d.lvReq > S.lv ? 'disabled' : ''}>장착${d.lvReq > S.lv ? ` (Lv.${d.lvReq})` : ''}</button>`;
    }
    actions += `<button class="m-btn ${UI.modal.dropArm ? 'red' : ''}" data-act="inv-drop" data-idx="${idx}">${UI.modal.dropArm ? '한 번 더 누르면 버리기!' : '버리기'}</button>`;
    return `<div class="detail-box"><div><span class="dn" style="color:${gr.color}">${it.enh ? '+' + it.enh + ' ' : ''}${d.name}${it.n > 1 ? ' ×' + it.n : ''}</span><span class="dg grade" style="color:${gr.color}">[${gr.name}${d.kind === 'equip' ? ' · ' + AK.SLOT_NAME[d.slot] : d.kind === 'use' ? ' · 소비' : d.kind === 'material' ? ' · 재료' : ' · 퀘스트'}]</span></div><div class="dd">${d.desc || ''}</div>${d.kind === 'equip' ? `<div class="ds2">${itemStatLine(it)}</div>${cmp}<div class="m-note" style="font-size:10.5px">사용 가능 레벨: Lv.${d.lvReq || 1}</div>` : d.heal ? `<div class="ds2">HP +${d.heal}</div>` : d.mp ? `<div class="ds2">MP +${d.mp}</div>` : ''}<div class="detail-actions">${actions}</div></div>`;
  };
  UI.handleModalAct = function (act, data) {
    const S = G.S; if (!S) return;
    switch (act) {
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
      // ---- character ----
      case 'stat-plus': {
        if (S.statPoints <= 0) return; const st = data.stat; if (!(st in S.stats)) return;
        S.stats[st]++; S.statPoints--; const c = G.calcStats(); S.hp = Math.min(S.hp, c.maxHp); S.mp = Math.min(S.mp, c.maxMp);
        Snd.sfx('levelup'); UI.refreshAll(); G.save(true); break;
      }
      // ---- quests ----
      case 'q-tab': UI.modal.tab = data.tab; UI.renderModal(); Snd.sfx('click'); break;
      // ---- shop ----
      case 'shop-tab': UI.modal.shopTab = data.tab; UI.renderModal(); Snd.sfx('click'); break;
      case 'shop-buy': UI.buy(data.id, data.kind); break;
      case 'shop-sell': UI.sell(parseInt(data.idx, 10)); break;
      case 'enhance-do': UI.doEnhance(); break;
      // ---- settings ----
      case 'set-bgm': Snd.setBgm(!Snd.bgmOn); S.settings.bgm = Snd.bgmOn; UI.renderModal(); Snd.sfx('click'); G.save(true); break;
      case 'set-sfx': Snd.setSfx(!Snd.sfxOn); S.settings.sfx = Snd.sfxOn; UI.renderModal(); Snd.sfx('click'); G.save(true); break;
      case 'set-shake': S.settings.shake = !S.settings.shake; UI.renderModal(); Snd.sfx('click'); G.save(true); break;
      case 'set-save': G.save(); Snd.sfx('open'); break;
      case 'set-title':
        if (!UI.modal.titleArm) { UI.modal.titleArm = true; UI.renderModal(); return; }
        G.save(true); UI.closeModal(); UI.showTitle(); break;
      // ---- menu grid ----
      case 'menu-open': UI.openModal(data.kind); break;
      default: break;
    }
  };

  UI.useInv = function (idx) {
    const S = G.S, it = S.inventory[idx]; if (!it) return; const d = AK.ITEMS[it.id];
    if (d.kind !== 'use') return;
    const st = G.calcStats();
    if (d.heal && S.hp >= st.maxHp && !d.mp) { UI.toast('HP가 이미 가득해요'); return; }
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
    const old = S.equip[d.slot];
    S.equip[d.slot] = it;
    if (old) S.inventory.push(old);
    const st = G.calcStats(); S.hp = Math.min(S.hp, st.maxHp); S.mp = Math.min(S.mp, st.maxMp);
    G.gear(); UI.modal.sel = null; Snd.sfx('equip');
    G.log(`【${[[d.name]]}] 장착! 외형이 바뀌었어요.`, 'sys');
    UI.refreshAll(); G.save(true);
  };
  UI.unequipSlot = function (slot) {
    const S = G.S; const it = S.equip[slot]; if (!it) return;
    if (S.inventory.length >= 40) { UI.toast('가방이 가득 찼어요'); return; }
    S.equip[slot] = null; S.inventory.push(it);
    const st = G.calcStats(); S.hp = Math.min(S.hp, st.maxHp); S.mp = Math.min(S.mp, st.maxMp);
    G.gear(); UI.modal.selSlot = null; Snd.sfx('equip'); UI.refreshAll(); G.save(true);
  };

  // ---------------- skills ----------------
  UI.htmlSkills = function () {
    const S = G.S;
    let h = `<div class="m-note">검사 스킬 5종 — <b>X</b> 기본 검격 / <b>Q</b> 연속 베기 / <b>E</b> 회전 베기 / <b>R</b> 돌진 베기 / <b>F</b> 방어 자세. 스킬마다 고유 애니메이션·타격 판정·이펙트·쿨타임이 있어요.</div>`;
    AK.QUICK_KEYS.forEach((id) => {
      const d = AK.SKILLS[id];
      h += `<div class="skill-row"><canvas width="34" height="34" data-skillicon="${id}"></canvas><span class="keycap">${d.key}</span><div style="flex:1"><span class="sn">${d.name}</span> <span class="sm">· MP ${d.mp}${d.cd ? ' · 쿨타임 ' + (d.cd / 1000) + '초' : ''}${d.power ? ' · 위력 ' + Math.round(d.power * 100) + '%' + (d.hits > 1 ? ' ×' + d.hits : '') : ''}</span><div class="sd">${d.desc}</div></div></div>`;
    });
    h += `<div class="m-title">직업 정보</div><div class="m-note">현재 직업: <b>검사</b> (1차 전직 전 · 최대 Lv.20).<br>로드맵: Lv.10 1차 전직(<b>검무사·수호기사</b> 등 5직업 × 2계열 = 10전직), Lv.30/60/100 차수별 전직, 최종 Lv.120. 정적 배포판에서는 검사 기본 스킬만 구현되어 있어요.</div>`;
    return h;
  };

  // ---------------- character ----------------
  UI.htmlCharacter = function () {
    const S = G.S, st = G.calcStats(), cls = AK.CLASSES[S.classId];
    const need = G.expNext(S.lv);
    const statRow = (k, label, tip) => `<div class="stat-row"><span>${label} <span style="color:#b0521c">${S.stats[k]}</span> <span class="m-note" style="font-size:10px">${tip}</span></span><button class="plus" data-act="stat-plus" data-stat="${k}" ${S.statPoints <= 0 ? 'disabled' : ''}>+</button></div>`;
    return `<div class="char-wrap"><div class="char-left">
        <canvas id="char-preview" width="128" height="164"></canvas>
        <div class="char-name">${escapeHtml(S.name)}</div>
        <div class="char-sub">Lv.${S.lv} ${cls.name} · ${cls.en}</div>
        <div class="m-note" style="margin-top:4px">EXP ${S.lv >= AK.MAX_LEVEL ? 'MAX' : `${S.exp} / ${need}`}</div>
        <div class="q-bar" style="margin:4px 10px"><i style="width:${S.lv >= AK.MAX_LEVEL ? 100 : S.exp / need * 100}%"></i></div>
        <div class="m-note" style="margin-top:6px">HP ${Math.ceil(S.hp)}/${st.maxHp} · MP ${Math.floor(S.mp)}/${st.maxMp}<br>🪙 ${S.gold} G · 플레이 ${Math.floor(G.time / 60)}분</div>
      </div><div>
        <div class="m-title">능력치 <span class="sp-badge">남은 포인트 ${S.statPoints}</span></div>
        <div class="stat-grid">${statRow('STR', 'STR', '공격력 +1.6')}${statRow('DEX', 'DEX', '치명 +0.35%')}${statRow('INT', 'INT', 'MP +3')}${statRow('VIT', 'VIT', 'HP +6 · 방어 +0.8')}</div>
        <div class="m-title">전투 능력치</div>
        <div class="stat-grid"><div class="stat-row"><span>공격력</span><b>${st.atk}</b></div><div class="stat-row"><span>방어력</span><b>${st.def}</b></div><div class="stat-row"><span>최대 HP</span><b>${st.maxHp}</b></div><div class="stat-row"><span>최대 MP</span><b>${st.maxMp}</b></div><div class="stat-row"><span>치명타율</span><b>${st.crit}%</b></div><div class="stat-row"><span>이동속도</span><b>${Math.round(st.speed)}</b></div></div>
        <div class="m-title">장착 장비</div>
        <div class="m-note">${AK.SLOTS.map((sl) => { const it = S.equip[sl.id]; return it ? `<b>${sl.name}</b> ${it.enh ? '+' + it.enh + ' ' : ''}${AK.ITEMS[it.id].name}` : `<span style="opacity:.55">${sl.name} —</span>`; }).join(' · ')}</div>
        <div class="m-title">직업 로드맵</div>
        <div class="m-note">${cls.desc}<br>${cls.future ? '전직 계열: ' + cls.future.join(' / ') : ''} — 1차 Lv.10 · 2차 Lv.30 · 3차 Lv.60 · 4차 Lv.100 · 최종 Lv.120 (로드맵)</div>
      </div></div>`;
  };

  // ---------------- quests ----------------
  UI.htmlQuests = function () {
    const S = G.S; const tab = UI.modal.tab;
    const tabs = [['active', '진행 중'], ['available', '받을 수 있음'], ['done', '완료']];
    let h = `<div class="m-tabs">${tabs.map(([k, n]) => `<button class="${tab === k ? 'active' : ''}" data-act="q-tab" data-tab="${k}">${n}</button>`).join('')}<span class="m-note" style="align-self:center;margin-left:6px">수락·완료는 NPC에게 말을 걸어요 (↑ 대화)</span></div>`;
    let list = [];
    if (tab === 'active') list = Object.keys(AK.QUESTS).filter((id) => G.questState(id) === 'active');
    else if (tab === 'available') list = Object.keys(AK.QUESTS).filter((id) => G.questState(id) === 'available');
    else list = Object.keys(AK.QUESTS).filter((id) => G.questState(id) === 'done');
    if (!list.length) h += `<div class="m-note">${tab === 'active' ? '진행 중인 퀘스트가 없어요. 길드장 로웬(초록마을)에게 먼저 말을 걸어 보세요!' : tab === 'available' ? '지금 바로 받을 수 있는 퀘스트가 없어요. 다른 퀘스트를 완료하면 열려요.' : '아직 완료한 퀘스트가 없어요.'}</div>`;
    for (const id of list) {
      const q = AK.QUESTS[id]; const prog = G.questProgress(id); const giver = AK.NPCS[q.giver];
      const complete = G.questState(id) === 'active' && prog >= q.count;
      const rw = [q.reward.exp ? `EXP ${q.reward.exp}` : '', q.reward.gold ? `${q.reward.gold}G` : '', ...(q.reward.items || []).map((i) => `${AK.ITEMS[i.id].name}${i.n > 1 ? '×' + i.n : ''}`)].filter(Boolean).join(' · ');
      h += `<div class="q-card ${tab === 'done' ? 'done' : ''}"><span class="qt">${q.title}</span>${q.type === 'kill' ? '<span class="q-tag">사냥</span>' : q.type === 'collect' ? '<span class="q-tag">수집</span>' : q.type === 'deliver' ? '<span class="q-tag">전달</span>' : '<span class="q-tag">대화</span>'}${complete ? '<span class="q-tag complete">완료 가능!</span>' : ''}<span class="qg">의뢰인: ${giver.name} (${AK.MAPS[giver.map].name})</span><div class="qd">${q.desc}</div>${tab === 'done' ? '' : `<div class="q-bar"><i style="width:${Math.min(100, prog / q.count * 100)}%"></i></div><div class="m-note">진행 ${prog}/${q.count} · 보상: ${rw}</div>`}${tab === 'done' ? `<div class="m-note">보상: ${rw}</div>` : ''}</div>`;
    }
    return h;
  };

  // ---------------- world map ----------------
  UI.htmlWorld = function () {
    const cur = G.mapId;
    let h = `<div class="m-note" style="margin-bottom:6px">모험왕국의 첫 번째 지역들 — 포털 앞에서 <b>↑</b>를 누르면 이동해요. 현재 정적 배포판은 <b>4개 지역</b>(초록마을·버섯숲·바람언덕·고목의 둥지)을 플레이할 수 있어요.</div><div class="world-wrap">`;
    for (const m of AK.WORLD_MAPS) {
      const conns = m.connects.map((c) => AK.MAPS[c].name).join(', ');
      h += `<div class="w-card ${m.id === cur ? 'cur' : ''}">${m.id === cur ? '<span class="w-here">현재 위치</span>' : ''}<div class="wb" style="background:linear-gradient(180deg, ${m.color} 0%, ${A.shade(m.color, 0.35)} 55%, #f8ecd0 55%, #e8d0a0 100%)"></div><div class="wn">${m.name}</div><div class="wl">${m.lv}</div><div class="wd">${m.sub}</div><div class="wc">연결: ${conns}</div></div>`;
    }
    h += `</div><div class="m-title">더 넓은 모험왕국 로드맵 (서버·콘텐츠 업데이트)</div><div class="m-note">해변마을 · 모래사막 · 눈꽃마을 · 얼음동굴 · 용의 계곡 · 고대유적 · 왕의 성 · 구름섬 · 지하광산 — 총 6개 대륙 30개 이상 사냥터를 목표로 해요.<br><b>솔직한 안내:</b> 지금 보고 있는 페이지는 GitHub Pages 정적 배포판이라 싱글플레이(로컬 저장)만 동작해요. 실시간 멀티플레이(Colyseus + PostgreSQL) 서버는 별도 실행 환경이 필요하며, 설계는 <b>docs/TECHNICAL_ARCHITECTURE.md</b>에 정리되어 있어요.</div>`;
    return h;
  };

  // ---------------- shop ----------------
  UI.htmlShop = function () {
    const S = G.S, type = UI.modal.shopType, tab = UI.modal.shopTab;
    const title = { weapon: '무기 상인 벤', armor: '방어구 상인 리아', general: '대장장이 골드의 잡화' }[type] || '상점';
    let h = `<div class="m-tabs"><button class="${tab === 'buy' ? 'active' : ''}" data-act="shop-tab" data-tab="buy">구매</button><button class="${tab === 'sell' ? 'active' : ''}" data-act="shop-tab" data-tab="sell">판매</button><span style="flex:1"></span><span class="m-note" style="align-self:center">${title} · 🪙 <b>${S.gold}</b> G</span></div>`;
    if (tab === 'buy') {
      for (const id of AK.SHOPS[type] || []) {
        const d = AK.ITEMS[id]; const gr = AK.GRADES[d.grade];
        const stats = d.kind === 'equip' ? itemStatLine({ id, enh: 0 }) : (d.heal ? `HP +${d.heal}` : d.mp ? `MP +${d.mp}` : '');
        const lvOk = !d.lvReq || d.lvReq <= S.lv;
        h += `<div class="m-row"><canvas class="ic" width="30" height="30" data-icon="${d.icon}"></canvas><div style="flex:1;min-width:0"><span class="nm" style="color:${gr.color}">${d.name}</span> <span class="grade" style="font-size:10.5px;color:${gr.color}">[${gr.name}]</span> <span class="ds">${stats} · ${d.desc || ''}${d.lvReq ? ` (Lv.${d.lvReq}+)` : ''}</span></div><span class="pr">${d.price} G</span><button class="m-btn green" data-act="shop-buy" data-id="${id}" data-kind="${d.kind === 'equip' ? 'equip' : 'item'}" ${S.gold < d.price || !lvOk ? 'disabled' : ''}>구매</button></div>`;
      }
    } else {
      if (!S.inventory.length) h += `<div class="m-note">판매할 아이템이 없어요.</div>`;
      S.inventory.forEach((it, idx) => {
        const d = AK.ITEMS[it.id]; if (!d || d.kind === 'quest' || !d.price) return; const gr = AK.GRADES[d.grade];
        const price = Math.floor(d.price * 0.4) + (it.enh ? it.enh * 30 : 0);
        h += `<div class="m-row"><canvas class="ic" width="30" height="30" data-icon="${d.icon}"></canvas><div style="flex:1;min-width:0"><span class="nm" style="color:${gr.color}">${it.enh ? '+' + it.enh + ' ' : ''}${d.name}${it.n > 1 ? ' ×' + it.n : ''}</span> <span class="ds">${d.desc || ''}</span></div><span class="pr">${price} G</span><button class="m-btn orange" data-act="shop-sell" data-idx="${idx}">판매</button></div>`;
      });
    }
    return h;
  };
  UI.buy = function (id, kind) {
    const S = G.S, d = AK.ITEMS[id]; if (!d) return;
    if (S.gold < d.price) { UI.toast('골드가 부족해요'); Snd.sfx('error'); return; }
    if (S.inventory.length >= 40) { UI.toast('가방이 가득 찼어요'); return; }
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

  // ---------------- enhance ----------------
  UI.htmlEnhance = function () {
    const S = G.S, it = S.equip.weapon;
    if (!it) return `<div class="m-note">먼저 무기를 장착해 주세요! (I: 인벤토리 → 무기 장착)</div>`;
    const d = AK.ITEMS[it.id]; const enh = it.enh || 0; const max = 5;
    const costGold = 80 + enh * 90, costShard = 1 + Math.floor(enh / 2);
    const shards = G.countItem('enhance_shard');
    let h = `<div class="m-note">대장장이 골드: "강화의 파편과 골드를 가져오면 무기를 더 단단하게 벼려 줄게!" — 강화 성공 확률 <b>100%</b>, 최대 <b>+${max}</b>, 강화 1당 공격력 +2.</div>`;
    h += `<div class="m-row"><canvas class="ic" width="30" height="30" data-icon="${d.icon}"></canvas><div style="flex:1"><span class="nm" style="color:${AK.GRADES[d.grade].color}">+${enh} ${d.name}</span> <span class="ds">현재 공격력 +${d.atk + enh * 2} → 다음 강화 시 <b>+${d.atk + (enh + 1) * 2}</b></span></div></div>`;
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

  // ---------------- settings ----------------
  UI.htmlSettings = function () {
    const S = G.S;
    return `<div class="set-grid">
      <div class="set-card"><h4>🔊 소리</h4><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="toggle ${Snd.bgmOn ? 'on' : 'off'}" data-act="set-bgm">BGM ${Snd.bgmOn ? 'ON' : 'OFF'}</button><button class="toggle ${Snd.sfxOn ? 'on' : 'off'}" data-act="set-sfx">효과음 ${Snd.sfxOn ? 'ON' : 'OFF'}</button></div><div class="m-note" style="margin-top:5px">Web Audio로 만든 칩튠 BGM 6트랙 + 효과음 30종.</div></div>
      <div class="set-card"><h4>🖥 화면</h4><button class="toggle ${S.settings.shake ? 'on' : 'off'}" data-act="set-shake">화면 흔들림 ${S.settings.shake ? 'ON' : 'OFF'}</button><div class="m-note" style="margin-top:5px">기준 해상도 1280×720 · 모바일 390×844 반응형 터치 조작 지원.</div></div>
      <div class="set-card"><h4>💾 저장</h4><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="m-btn green" data-act="set-save">지금 저장하기</button><button class="m-btn ${UI.modal.titleArm ? 'red' : ''}" data-act="set-title">${UI.modal.titleArm ? '한 번 더 누르면 타이틀로!' : '타이틀로 돌아가기'}</button></div><div class="m-note" style="margin-top:5px">자동 저장: 8초마다 · 지역 이동 · 아이템/퀘스트/레벨업 시. 저장 위치: 브라우저 localStorage.</div></div>
      <div class="set-card"><h4>⌨ 조작법</h4><div class="m-note">이동 <b>A/D</b> 또는 <b>←/→</b> · 달리기 <b>Shift</b> · 점프 <b>Space</b> (발판 아래로 내려가기: <b>↓+Space</b>)<br>사다리·밧줄 <b>W/S</b> · 대화·포탈·상자 <b>W/↑</b><br>기본 공격 <b>X</b> · 스킬 <b>Q/E/R/F</b> · 줍기 <b>Z</b><br>인벤토리 <b>I</b> · 스킬 <b>K</b> · 캐릭터 <b>C</b> · 퀘스트 <b>J</b> · 월드맵 <b>M</b> · 채팅 <b>Enter</b> · 닫기 <b>Esc</b></div></div>
      <div class="set-card" style="grid-column:1/-1"><h4>🌐 현재 버전 안내 — ${AK.VER}</h4><div class="m-note">이 페이지는 <b>GitHub Pages 정적 호스팅</b>에서 동작하는 <b>싱글플레이(로컬 저장) 클라이언트</b>예요. 실시간 멀티플레이(Colyseus + PostgreSQL) 서버는 Node.js 서버 환경이 필요해 여기서는 구동되지 않아요. 채팅도 이 컴퓨터에만 표시되는 오프라인 채팅이며, 다른 접속자·파티·길드·친구 기능은 로드맵입니다. (설계: docs/TECHNICAL_ARCHITECTURE.md)</div></div>
    </div>`;
  };
  UI.htmlMenu = function () {
    return `<div class="menu-grid">
      <button data-act="menu-open" data-kind="inventory">🎒<br>인벤토리</button><button data-act="menu-open" data-kind="skills">✨<br>스킬</button><button data-act="menu-open" data-kind="character">🧝<br>캐릭터</button>
      <button data-act="menu-open" data-kind="quests">📜<br>퀘스트</button><button data-act="menu-open" data-kind="world">🗺<br>월드맵</button><button data-act="menu-open" data-kind="settings">⚙<br>설정</button>
    </div><div class="m-note" style="margin-top:8px">현재 버전: 싱글플레이(로컬 저장) · 진행 상황은 자동으로 저장돼요.</div>`;
  };

  // ---------------- NPC dialogue ----------------
  UI.openNpc = function (id) {
    const npc = AK.NPCS[id]; if (!npc) return;
    UI.npc = { id, text: npc.greet, flavorIdx: 0 };
    $('npc-dialog').classList.remove('hidden'); G.paused = true;
    Snd.sfx('open');
    UI.renderNpc();
  };
  UI.closeNpc = function () {
    $('npc-dialog').classList.add('hidden'); UI.npc.id = null; G.paused = !!UI.modal.kind;
    Snd.sfx('close');
  };
  UI.npcOptions = function (npc) {
    const opts = [];
    // deliver quests targeting this npc
    for (const id in AK.QUESTS) {
      const q = AK.QUESTS[id];
      if (q.type === 'deliver' && q.target === npc.id && G.questState(id) === 'active') {
        const ok = G.questComplete(id);
        opts.push({ label: ok ? `✉ 전달하기: ${q.title}` : `✉ ${q.title} — 편지가 아직 없어요`, cls: ok ? 'c' : '', disabled: !ok, act: () => { if (G.completeQuest(id)) { UI.npc.text = `편지를 잘 받았어요! ${q.title} 완료! ${AK.NPCS[q.giver].name}에게도 감사 인사를 전해 주세요.`; UI.renderNpc(); } } });
      }
    }
    for (const id of npc.quests || []) {
      const q = AK.QUESTS[id]; const st = G.questState(id);
      if (st === 'available') {
        opts.push({ label: `📜 퀘스트 수락: ${q.title}`, cls: 'q', act: () => { if (G.acceptQuest(id)) { UI.npc.text = G.questState(id) === 'done' ? `등록 완료! 이제 ${G.S.name}님도 어엿한 모험왕국 모험가예요!` : `좋아요! ${q.desc}\n보상: EXP ${q.reward.exp || 0} · ${q.reward.gold || 0}G`; UI.renderNpc(); } } });
      } else if (st === 'active') {
        const prog = G.questProgress(id);
        const ok = prog >= q.count;
        if (ok) opts.push({ label: `✅ 퀘스트 완료: ${q.title}`, cls: 'c', act: () => { if (G.completeQuest(id)) { UI.npc.text = `정말 훌륭해요! 【${q.title}】 완료! 보상을 챙겨 가세요.`; UI.renderNpc(); } } });
        else opts.push({ label: `⏳ 진행 중: ${q.title} (${prog}/${q.count})`, disabled: true, act: () => { } });
      }
    }
    if (npc.shop) opts.push({ label: `🛒 상점 열기 — ${npc.role}`, act: () => { UI.closeNpc(); UI.openModal('shop', { shopType: npc.shop }); } });
    if (npc.smith) opts.push({ label: '⚒ 무기 강화하기', act: () => { UI.closeNpc(); UI.openModal('enhance'); } });
    opts.push({ label: '💬 이야기 듣기', act: () => { const hints = UI.NPC_HINTS[npc.id] || ['좋은 하루예요!']; UI.npc.text = hints[UI.npc.flavorIdx++ % hints.length]; UI.renderNpc(); } });
    opts.push({ label: '닫기', act: () => UI.closeNpc() });
    return opts;
  };
  UI.NPC_HINTS = {
    guild: ['버섯숲은 초록마을 오른쪽 포탈로 갈 수 있어요. 발판과 밧줄을 잘 타면 숨겨진 보물상자도 있답니다!', '바람언덕의 작은 골렘은 느리지만 내려치는 주먹이 아주 아파요. 내려치기 전에 뒤로 빠지면 돼요!', '고목의 둥지에는 고목의 수호자 모르가가 살아요. 위험한 바닥이 빨갛게 빛나면 바로 피하세요!', 'Lv.10이 되면 1차 전직이 열릴 예정이에요 (검무사·수호기사). 지금은 Lv.20까지 성장할 수 있어요.'],
    ben: ['강철 검은 Lv.3부터 쓸 수 있어요. 골드가 모이면 숲바람 검도 구경해 보세요!', '무기는 대장장이 골드에게서 강화할 수도 있어요 (+1당 공격력 +2).', '가방이 가득 차면 안 쓰는 재료를 나에게 팔아도 좋아요.'],
    ria: ['장비를 바꾸면 캐릭터 외형도 바로 바뀌어요. 거울처럼 신나죠!', '투구·상의·하의·장갑·신발·망토·목걸이·반지, 9칸을 다 채워 보세요!', '가죽 모자와 가죽 갑옷은 초반에 아주 든든해요.'],
    gold: ['강화의 파편은 버섯숲과 바람언덕 몬스터가 가끔 떨어뜨려요.', '무기 강화는 +5까지 가능해요. 파편 3개를 모아 주면 내가 특별히 챙겨 줄게!', '불꽃 활활! 좋은 무기는 모험을 즐겁게 만들지.'],
    sophie: ['초록마을 오른쪽 포탈로 버섯숲에 갈 수 있어요. 준비가 되면 떠나 보세요!', '달팽이는 느리지만 껍질이 단단해요. 슬라임은 통통 튀어서 예측하기 쉬워요!', '모험가 길드장 로웬님이 퀘스트를 많이 주신답니다.'],
    toto: ['위로 올라가면 밧줄과 사다리가 이어져 있어요. 가장 위 발판에는 숨겨진 보물상자도 있어요!', '나무버섯은 포자를 멀리서 쏘아요. 가까이 붙으면 위험하니 한 대 치고 빠지면 쉬워요!', '오른쪽 포탈로 바람언덕으로 갈 수 있어요. 늑대는 돌진 전에 몸을 낮춘답니다!'],
    bin: ['늑대는 주황색 ! 표시가 뜨고 몸을 낮추면 돌진을 준비하는 거예요. 그때 점프로 피하면 돼요!', '고슴도치가 몸을 말고 굴러오면 점프로 넘거나 뒤로 빠지세요.', '가장 위 언덕의 포탈로 고목의 둥지에 들어갈 수 있어요. Lv.9 이상을 추천해요!'],
  };
  UI.renderNpc = function () {
    const npc = AK.NPCS[UI.npc.id]; if (!npc) return;
    $('npc-name').textContent = npc.name;
    $('npc-role').textContent = npc.role;
    $('npc-text').textContent = UI.npc.text;
    const cvs = $('npc-portrait'); const x = cvs.getContext('2d'); x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, 64, 64); x.drawImage(A.portrait(npc.look), 0, 0);
    const box = $('npc-options'); box.innerHTML = '';
    const opts = UI.npcOptions(npc);
    opts.forEach((o, i) => {
      const b = document.createElement('button'); b.textContent = o.label; if (o.cls) b.className = o.cls; if (o.disabled) b.disabled = true; b.dataset.act = 'npc-opt-' + i;
      b.addEventListener('click', () => { if (!o.disabled) { Snd.sfx('click'); o.act(); UI.refreshAll(); } });
      box.appendChild(b);
    });
  };

  // 아이콘 캔버스 지연 채우기 (innerHTML 이후 호출)
  UI.fillIcons = function (root) {
    (root || document).querySelectorAll('canvas[data-icon]').forEach((cv) => {
      const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height);
      x.drawImage(A.icon(cv.dataset.icon), 0, 0, 32, 32, 0, 0, cv.width, cv.height);
    });
    (root || document).querySelectorAll('canvas[data-skillicon]').forEach((cv) => { drawSkillIcon(cv, cv.dataset.skillicon); });
  };
  // renderModal 후 아이콘 채우기: 모달 body innerHTML 변경 직후 실행되도록 래핑
  const _origRenderModal = UI.renderModal;
  UI.renderModal = function () { _origRenderModal(); UI.fillIcons($('modal-body')); };
  const _origRenderNpc = UI.renderNpc;
  UI.renderNpc = function () { _origRenderNpc(); };
  // 캐릭터 미리보기 애니메이션은 character 모달 열려 있을 때만 갱신 (main 루프에서 호출)
  UI.tickCharPreview = function () {
    if (UI.modal.kind === 'character' && !$('modal').classList.contains('hidden')) UI.drawCharPreview();
  };
})();
