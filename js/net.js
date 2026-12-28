/* ============================================================
 * js/net.js : Google 로그인(Firebase Auth) + 실시간 접속/채팅(RTDB) 어댑터
 *  · Firebase SDK 는 필요할 때만 동적 import (로그인 요청 또는 로그인 유지 중일 때)
 *  · RTDB 경로는 기존 bible-quiz-racing 프로젝트의 rooms/$roomCode/events 규칙을 재사용:
 *      rooms/slimeRpg_lobby/events/{chat, presence/<uid>}
 *  · 권한이 거부되면(permission_denied) 상태를 'denied'/'local' 로 두고 로컬 채팅으로 안전하게 동작
 * ============================================================ */
(function (global) {
  'use strict';

  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyDPranC7gfj1FQNM2qsRLZQ_SHSEs1zijc',
    authDomain: 'bible-quiz-racing.firebaseapp.com',
    projectId: 'bible-quiz-racing',
    storageBucket: 'bible-quiz-racing.firebasestorage.app',
    messagingSenderId: '560529102006',
    appId: '1:560529102006:web:565ff29b676f1459080217',
    databaseURL: 'https://bible-quiz-racing-default-rtdb.asia-southeast1.firebasedatabase.app',
  };
  const SDK = 'https://www.gstatic.com/firebasejs/11.0.2/';
  const EVENTS_PATH = 'rooms/slimeRpg_lobby/events';
  const CHAT_PATH = EVENTS_PATH + '/chat';
  const PRESENCE_PATH = EVENTS_PATH + '/presence';
  /* 2026-12-28 6차: 사냥터·보스 공유 상태 (모든 플레이어가 같은 타이머/스폰/보스 상태를 본다)
   * 경로: rooms/slimeRpg_lobby/world/maps/{mapId} (playerCount · spawns) · .../world/boss (phase · hp · maxHp · respawnAt · playerCount · lastAnnounce)
   * 권한이 없거나 로그인 전이면 로컬 폴백(Net.publishWorld 는 outbox 에만 기록) 으로 안전하게 동작한다. */
  const WORLD_PATH = EVENTS_PATH + '/world';
  const SESSION_FLAG = 'slime_rpg_was_logged_in';
  const PRESENCE_TTL = 20000;

  let fb = null;
  let loading = null;
  let currentUser = null;
  let status = 'guest';           // guest | idle(로그인됨, 실시간 미시작) | connecting | connected | denied | local | error
  let roster = [];
  let bubbleMap = {};
  let chatUnsub = null, presUnsub = null, worldUnsub = null, myPresenceRef = null;
  let chatRef = null, worldRef = null;
  let worldSnap = null, worldWritable = true, worldWarned = false;
  let worldOutbox = [];           // 로컬 폴백 포함 발행 기록 (검증용)
  let lastSent = null, lastSentAt = 0;
  let everAuth = false;
  const listeners = { auth: null, chat: null, status: null, world: null };
  const Net = { players: [] };

  function setStatus(s, detail) {
    if (status === s && !detail) return;
    status = s;
    if (listeners.status) { try { listeners.status(s, detail || null); } catch (e) {} }
  }

  async function loadFirebase() {
    if (fb) return fb;
    if (loading) return loading;
    loading = (async function () {
      const appMod = await import(SDK + 'firebase-app.js');
      const authMod = await import(SDK + 'firebase-auth.js');
      const dbMod = await import(SDK + 'firebase-database.js');
      const app = appMod.initializeApp(FIREBASE_CONFIG);
      const auth = authMod.getAuth(app);
      const db = dbMod.getDatabase(app);
      fb = { app: app, auth: auth, db: db, authMod: authMod, dbMod: dbMod, watched: false };
      return fb;
    })();
    try { return await loading; } catch (e) { loading = null; throw e; }
  }

  function publicUser(u) {
    return {
      uid: u.uid,
      email: u.email || '',
      name: u.displayName || (u.email ? u.email.split('@')[0] : '플레이어'),
      photoURL: u.photoURL || '',
    };
  }

  Net.attach = function (l) {
    if (l.auth) listeners.auth = l.auth;
    if (l.chat) listeners.chat = l.chat;
    if (l.status) listeners.status = l.status;
    if (l.world) listeners.world = l.world;
  };

  Net.init = async function () {
    try {
      const f = await loadFirebase();
      if (!f.watched) {
        f.watched = true;
        f.authMod.onAuthStateChanged(f.auth, function (u) {
          if (u) {
            everAuth = true;
            currentUser = publicUser(u);
            try { localStorage.setItem(SESSION_FLAG, '1'); } catch (e) {}
            setStatus('idle');
          } else {
            currentUser = null;
            try { localStorage.removeItem(SESSION_FLAG); } catch (e) {}
            stopRealtime();
            setStatus(everAuth ? 'guest' : 'guest');
            everAuth = true;
          }
          if (listeners.auth) { try { listeners.auth(currentUser); } catch (e) {} }
        });
        try { f.authMod.getRedirectResult(f.auth).catch(function () {}); } catch (e) {}
      }
      return true;
    } catch (e) {
      setStatus('error', e);
      return false;
    }
  };

  /* 페이지 로드시: 이전에 로그인한 적이 있을 때만 Firebase 를 불러와 로그인 상태를 복원 */
  Net.autoInit = function () {
    try { if (localStorage.getItem(SESSION_FLAG) === '1') return Net.init(); } catch (e) {}
    return Promise.resolve(false);
  };

  Net.signIn = async function () {
    try {
      const f = await loadFirebase();
      if (!f.watched) await Net.init();
      const provider = new f.authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        const res = await f.authMod.signInWithPopup(f.auth, provider);
        return { ok: true, user: publicUser(res.user) };
      } catch (err) {
        const code = (err && err.code) || '';
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          try { await f.authMod.signInWithRedirect(f.auth, provider); return { ok: false, redirect: true, code: code }; }
          catch (e2) { return { ok: false, code: (e2 && e2.code) || code, message: String((e2 && e2.message) || e2) }; }
        }
        return { ok: false, code: code, message: String((err && err.message) || err) };
      }
    } catch (e) {
      return { ok: false, code: 'sdk-load-failed', message: String((e && e.message) || e) };
    }
  };

  Net.signOut = async function () {
    if (!fb) return;
    try { await fb.authMod.signOut(fb.auth); } catch (e) {}
  };

  function stopRealtime() {
    try { if (chatUnsub) chatUnsub(); } catch (e) {}
    try { if (presUnsub) presUnsub(); } catch (e) {}
    try { if (worldUnsub) worldUnsub(); } catch (e) {}
    chatUnsub = null; presUnsub = null; worldUnsub = null; worldRef = null; worldSnap = null;
    if (fb && myPresenceRef) {
      try { fb.dbMod.remove(myPresenceRef).catch(function () {}); } catch (e) {}
    }
    myPresenceRef = null; chatRef = null; lastSent = null; lastSentAt = 0;
    roster = []; Net.players = [];
  }

  function onRealtimeError(err) {
    const msg = String((err && (err.code || err.message)) || err || '');
    const denied = /permission|denied/i.test(msg);
    stopRealtimeSafe();
    setStatus(denied ? 'denied' : 'local', err || null);
  }
  function stopRealtimeSafe() {
    try { if (chatUnsub) chatUnsub(); } catch (e) {}
    try { if (presUnsub) presUnsub(); } catch (e) {}
    try { if (worldUnsub) worldUnsub(); } catch (e) {}
    chatUnsub = null; presUnsub = null; worldUnsub = null; myPresenceRef = null; chatRef = null; worldRef = null;
    roster = []; Net.players = [];
  }

  /* 로그인된 사용자로 실시간 세션 시작 (채팅 구독 + 접속자 표시) */
  Net.startSession = function (me) {
    if (!fb || !currentUser) return;
    stopRealtime();
    const dbMod = fb.dbMod, db = fb.db;
    setStatus('connecting');
    try {
      chatRef = dbMod.ref(db, CHAT_PATH);
      const q = dbMod.query(chatRef, dbMod.limitToLast(30));
      chatUnsub = dbMod.onValue(q, function (snap) {
        const val = snap.val() || {};
        const msgs = Object.keys(val).map(function (k) { return Object.assign({ key: k }, val[k]); })
          .sort(function (a, b) { return (a.ts || 0) - (b.ts || 0) || (String(a.key) < String(b.key) ? -1 : 1); });
        if (listeners.chat) { try { listeners.chat(msgs); } catch (e) {} }
      }, function (err) { onRealtimeError(err); });
      const presRef = dbMod.ref(db, PRESENCE_PATH);
      presUnsub = dbMod.onValue(presRef, function (snap) {
        const val = snap.val() || {};
        const now = Date.now();
        roster = Object.keys(val).map(function (k) { return Object.assign({ uid: k }, val[k]); })
          .filter(function (p) { return p && p.uid && (!p.ts || Math.abs(now - p.ts) < PRESENCE_TTL); });
        Net.players = roster.map(function (p) {
          const b = bubbleMap[p.uid];
          return Object.assign({}, p, { bubble: b && b.until > now ? b.text : null, bubbleUntil: b ? b.until : 0 });
        });
      }, function (err) { onRealtimeError(err); });
      myPresenceRef = dbMod.ref(db, PRESENCE_PATH + '/' + currentUser.uid);
      try { dbMod.onDisconnect(myPresenceRef).remove().catch(function () {}); } catch (e) {}
      // 공유 월드 상태(사냥터 스폰 · 보스 타이머) 구독 — 권한이 없어도 채팅 세션은 끊지 않는다
      try {
        worldRef = dbMod.ref(db, WORLD_PATH);
        worldUnsub = dbMod.onValue(worldRef, function (snap) {
          worldSnap = snap.val() || {};
          if (listeners.world) { try { listeners.world(worldSnap); } catch (e) {} }
        }, function (err) {
          worldWritable = false; worldRef = null;
          if (!worldWarned) { worldWarned = true; console.warn('[SL.Net] 공유 월드 상태를 읽을 수 없어 로컬로 동작합니다:', String((err && (err.code || err.message)) || err)); }
        });
      } catch (e) { worldRef = null; }
      lastSent = null; lastSentAt = 0;
      Net.updatePresence(me, true);
    } catch (e) { onRealtimeError(e); }
  };

  /* 공유 월드 상태 발행 — RTDB 경로 예: maps/meadow · boss. 미연결/권한 없음이면 outbox 에만 쌓고 로컬로 계속 동작. */
  Net.publishWorld = function (path, value) {
    const rec = { path: String(path), value: value, ts: Date.now(), realtime: !!(fb && worldRef && worldWritable) };
    worldOutbox.push(rec);
    if (worldOutbox.length > 60) worldOutbox.shift();
    if (fb && worldRef && worldWritable && currentUser) {
      try {
        fb.dbMod.set(fb.dbMod.ref(fb.db, WORLD_PATH + '/' + path), value).catch(function (err) {
          worldWritable = false;
          if (!worldWarned) { worldWarned = true; console.warn('[SL.Net] 공유 월드 상태를 쓸 수 없어 로컬로 동작합니다:', String((err && (err.code || err.message)) || err)); }
        });
      } catch (e) { worldWritable = false; }
    }
    return rec;
  };
  /* 보스 공지(격퇴/실패)처럼 모든 플레이어에게 한 번만 보여야 하는 공지를 공유 월드에 남길 때 */
  Net.publishAnnounce = function (path, text) {
    return Net.publishWorld(path, { text: String(text || ''), ts: Date.now(), by: currentUser ? currentUser.uid : 'local' });
  };
  Net.world = function () { return worldSnap; };
  Net.worldOutbox = function () { return worldOutbox.slice(); };
  Net.worldWritable = function () { return !!(fb && worldRef && worldWritable); };
  /* 검증용: 실제 서버 대신 다른 플레이어가 쓴 공유 월드 스냅샷을 주입 */
  Net.debugSimulateWorld = function (obj) {
    worldSnap = obj || {};
    if (listeners.world) { try { listeners.world(worldSnap); } catch (e) {} }
    return true;
  };
  Net.debugClearOutbox = function () { worldOutbox = []; };

  Net.updatePresence = function (me, force) {
    if (!fb || !currentUser || !myPresenceRef) return;
    const now = Date.now();
    const data = me ? {
      uid: currentUser.uid,
      name: me.name || currentUser.name,
      map: me.map || 'town',
      x: Math.round(me.x || 0),
      facing: me.facing || 1,
      lv: me.lv || 1,
      ts: now,
    } : null;
    if (!data) return;
    if (!force) {
      if (now - lastSentAt < 700) return;
      if (lastSent && lastSent.map === data.map && lastSent.name === data.name && Math.abs(lastSent.x - data.x) < 3 && lastSent.facing === data.facing && now - lastSentAt < 2500) return;
    }
    lastSent = data; lastSentAt = now;
    try {
      fb.dbMod.set(myPresenceRef, data).then(function () {
        if (status === 'connecting' || status === 'idle') setStatus('connected');
      }).catch(function (err) { onRealtimeError(err); });
    } catch (e) { onRealtimeError(e); }
  };

  Net.sendChat = function (text) {
    if (!fb || !currentUser || !chatRef) return Promise.resolve({ ok: false, local: true });
    try {
      const ref = fb.dbMod.push(chatRef);
      return fb.dbMod.set(ref, {
        uid: currentUser.uid,
        name: String(text && text.name ? text.name : currentUser.name).slice(0, 16),
        text: String(text && text.text != null ? text.text : text).slice(0, 80),
        ts: Date.now(),
      }).then(function () { return { ok: true }; })
        .catch(function (err) { onRealtimeError(err); return { ok: false, error: err }; });
    } catch (e) { onRealtimeError(e); return Promise.resolve({ ok: false, error: e }); }
  };

  Net.setBubble = function (uid, text, ms) {
    if (!uid) return;
    bubbleMap[uid] = { text: String(text || '').slice(0, 60), until: Date.now() + (ms || 2600) };
    const now = Date.now();
    Net.players = roster.map(function (p) {
      const b = bubbleMap[p.uid];
      return Object.assign({}, p, { bubble: b && b.until > now ? b.text : null, bubbleUntil: b ? b.until : 0 });
    });
  };

  /* 개발·검증용: 실제 로그인 없이 로그인 상태·실시간 경로를 점검할 때만 사용 */
  Net.debugSetUser = function (u) {
    currentUser = u ? publicUser(u) : null;
    if (!u) { stopRealtime(); setStatus('guest'); }
    if (listeners.auth) { try { listeners.auth(currentUser); } catch (e) {} }
  };
  Net.user = function () { return currentUser; };
  Net.status = function () { return status; };
  Net.isFirebaseLoaded = function () { return !!fb; };
  Net.roster = function () { return roster.slice(); };

  global.SL = global.SL || {};
  global.SL.Net = Net;
})(window);
