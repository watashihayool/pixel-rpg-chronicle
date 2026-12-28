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
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const playing = UI.screen() === 'game';
      const paused = !playing || UI.isModalOpen() || (UI.isDialogueOpen && UI.isDialogueOpen());
      if (playing && !paused && UI.attackHeld()) Engine.attack();
      Engine.update(dt, paused);
      Render.draw();
      if (playing) UI.updateHud();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && UI.screen() === 'game') Engine.save();
    });
    window.addEventListener('beforeunload', function () {
      if (UI.screen() === 'game') Engine.save();
    });
    global.__SLIME__ = { CFG: CFG, Engine: Engine, UI: UI, Render: Render, Audio: global.SL.Audio };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
