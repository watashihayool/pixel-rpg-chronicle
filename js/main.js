/* ============================================================
 * js/main.js : 부트스트랩 · 메인 루프
 * ============================================================ */
(function (global) {
  'use strict';
  const CFG = global.SL.CFG;
  const Engine = global.SL.Engine;
  const Render = global.SL.Render;
  const UI = global.SL.UI;

  function boot() {
    Render.init();
    UI.init();
    let last = performance.now();
    function frame(now) {
      // 0.2v 수정(HP=0 사망 버그): 프레임 안에서 예외가 나도 requestAnimationFrame 사슬이 끊기지 않게 한다
      //  (예전에는 update() 예외 한 번으로 루프가 영구 정지해 HP 0 인 채 사망 연출이 멈췄다)
      try {
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        const playing = UI.screen() === 'game';
        // 2026-12-29 라운드 13: 인벤토리/장비/상태/퀘스트/상점·대화 창을 열어도 시간·쿨타임·점프 물리·몬스터가 계속 진행된다
        const paused = !playing;
        if (playing && !UI.isModalOpen() && !(UI.isDialogueOpen && UI.isDialogueOpen()) && UI.attackHeld()) Engine.attack();
        Engine.update(dt, paused);
        Render.draw();
        if (playing) UI.updateHud();
      } catch (e) {
        if (global.console && console.error) console.error('[frame]', e);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', function () {
      if (UI.screen() !== 'game') return;
      // 2026-12-29 라운드 13: 화면 이탈 동안 무적 보호막 · 복귀 후 3초 유지
      // 2026-12-29 라운드 14o: 10분 이상 이탈은 UI 의 awayGuard 가 먼저 타이틀로 되돌린다 — 그땐 화면이 이미 title 이라 여기서 멈춘다
      if (document.hidden) { Engine.onVisibilityHidden(); Engine.save(); }
      else if (UI.screen() === 'game') Engine.onVisibilityVisible();
    });
    window.addEventListener('beforeunload', function () {
      if (UI.screen() === 'game') Engine.save();
    });
    global.__SLIME__ = { CFG: CFG, Engine: Engine, UI: UI, Render: Render, Audio: global.SL.Audio };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
