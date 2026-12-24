// ============================================================
//  모험왕국 v2.0 — Google 로그인 (Firebase Auth compat, CDN)
//  · watashihayool.github.io 도메인은 기존 게임과 같은 Firebase 프로젝트에 승인되어 있음
//  · ALLOWED_DOMAIN = null (모든 Google 계정 허용)
//  · 네트워크/CDN 차단 시 게스트 모드로 조용히 폴백
//  · 세이브는 계정별로 분리: ak_save_v2_u_<uid> / ak_save_v2_guest
//    (RTDB 클라우드 저장은 다른 게임 데이터와 섞이지 않도록 건드리지 않고 로컬 저장만 사용)
// ============================================================
(function () {
  const AK = window.AK;

  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyDPranC7gfj1FQNM2qsRLZQ_SHSEs1zijc',
    authDomain: 'bible-quiz-racing.firebaseapp.com',
    projectId: 'bible-quiz-racing',
    storageBucket: 'bible-quiz-racing.firebasestorage.app',
    messagingSenderId: '560529102006',
    appId: '1:560529102006:web:565ff29b676f1459080217',
    databaseURL: 'https://bible-quiz-racing-default-rtdb.asia-southeast1.firebasedatabase.app',
  };
  const ALLOWED_DOMAIN = null; // 모든 Google 계정 허용
  const SDK = 'https://www.gstatic.com/firebasejs/11.0.2/';

  const Auth = AK.Auth = {
    status: 'loading', // loading | ready | offline
    user: null,
    auth: null,
    error: '',
    _subs: [],
    onChange(fn) { Auth._subs.push(fn); try { fn(Auth.info()); } catch (e) { } },
    _emit() { const info = Auth.info(); for (const fn of Auth._subs) { try { fn(info); } catch (e) { } } },
    info() {
      return {
        status: Auth.status, signedIn: !!Auth.user, guest: !Auth.user,
        name: Auth.user ? (Auth.user.displayName || '모험가') : '',
        email: Auth.user ? (Auth.user.email || '') : '',
        photo: Auth.user ? (Auth.user.photoURL || '') : '',
        uid: Auth.user ? Auth.user.uid : null,
      };
    },
    saveKey(uid) {
      if (uid === undefined) uid = Auth.user ? Auth.user.uid : null;
      return AK.SAVE_PREFIX + (uid ? 'u_' + uid : 'guest');
    },
  };

  function loadScript(src, timeout) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      let done = false;
      const to = setTimeout(() => { if (!done) { done = true; reject(new Error('timeout')); } }, timeout || 5000);
      s.onload = () => { if (!done) { done = true; clearTimeout(to); resolve(); } };
      s.onerror = () => { if (!done) { done = true; clearTimeout(to); reject(new Error('network')); } };
      document.head.appendChild(s);
    });
  }

  Auth.init = async function () {
    if (Auth._initPromise) return Auth._initPromise;
    Auth._initPromise = (async () => {
      try {
        if (!window.firebase || !window.firebase.auth) {
          await loadScript(SDK + 'firebase-app-compat.js', 5000);
          await loadScript(SDK + 'firebase-auth-compat.js', 5000);
        }
        if (!window.firebase || !window.firebase.apps) throw new Error('sdk');
        if (!window.firebase.apps.length) window.firebase.initializeApp(FIREBASE_CONFIG);
        const auth = window.firebase.auth();
        Auth.auth = auth;
        // 팝업 차단 환경 대비: 리디렉션 결과가 있으면 여기서 처리
        try { if (auth.getRedirectResult) await auth.getRedirectResult(); } catch (e) { /* ignore */ }
        auth.onAuthStateChanged((u) => {
          Auth.user = u || null;
          Auth.status = 'ready';
          Auth._emit();
        });
        if (!auth.currentUser) { /* onAuthStateChanged가 곧 호출됨 */ }
        // 안전장치: 2초 안에 콜백이 없으면 ready로 표시
        setTimeout(() => { if (Auth.status === 'loading') { Auth.status = 'ready'; Auth._emit(); } }, 1800);
      } catch (e) {
        Auth.status = 'offline';
        Auth.error = 'offline';
        Auth._emit();
      }
    })();
    return Auth._initPromise;
  };

  function friendlyError(err) {
    const code = (err && (err.code || err.message)) || '';
    if (code.includes('popup-closed-by-user')) return '로그인 창이 닫혔어요. 다시 시도해 주세요.';
    if (code.includes('popup-blocked')) return '팝업이 차단됐어요. 다시 시도해 주세요.';
    if (code.includes('unauthorized-domain')) return '이 주소에서는 Google 로그인을 쓸 수 없어요. 게스트로 시작해 주세요.';
    if (code.includes('network-request-failed')) return '네트워크에 연결할 수 없어요. 게스트로도 플레이할 수 있어요.';
    if (code.includes('operation-not-allowed')) return 'Google 로그인이 현재 비활성화되어 있어요. 게스트로 플레이해 주세요.';
    if (code.includes('cancelled-popup-request')) return '로그인 창이 이미 열려 있어요.';
    return 'Google 로그인에 실패했어요. 게스트로도 플레이할 수 있어요.';
  }

  Auth.signIn = async function () {
    await Auth.init();
    if (Auth.status !== 'ready' || !Auth.auth) {
      const msg = '지금은 로그인 서버에 연결할 수 없어요. 게스트로 바로 시작할 수 있어요!';
      Auth._emit();
      return { ok: false, message: msg };
    }
    const provider = new window.firebase.auth.GoogleAuthProvider();
    if (ALLOWED_DOMAIN) provider.setCustomParameters({ hd: ALLOWED_DOMAIN, prompt: 'select_account' });
    else provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await Auth.auth.signInWithPopup(provider);
      return { ok: true };
    } catch (err) {
      const code = (err && err.code) || '';
      // 팝업이 막힌 환경이면 리디렉션으로 한 번 더 시도
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        try { await Auth.auth.signInWithRedirect(provider); return { ok: true, redirect: true }; }
        catch (err2) { return { ok: false, message: friendlyError(err2) }; }
      }
      if (code === 'auth/cancelled-popup-request') return { ok: false, message: friendlyError(err) };
      return { ok: false, message: friendlyError(err) };
    }
  };

  Auth.signOut = async function () {
    try { if (Auth.auth) await Auth.auth.signOut(); } catch (e) { }
    Auth.user = null; Auth._emit();
  };
})();
