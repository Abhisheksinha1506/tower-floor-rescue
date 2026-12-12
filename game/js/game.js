'use strict';
(function () {
  const cv = document.getElementById('game');
  RENDER.init(cv);
  const s = SIM.create();
  const inp = { up: false, down: false, left: false, right: false, fire: false, mouseFire: false, weaponKey: false, aimX: 0, aimY: 0 };
  const keys = {};
  function sync() {
    inp.up = !!(keys.KeyW || keys.ArrowUp); inp.down = !!(keys.KeyS || keys.ArrowDown);
    inp.left = !!(keys.KeyA || keys.ArrowLeft); inp.right = !!(keys.KeyD || keys.ArrowRight);
    inp.fire = !!keys.Space; inp.mouseFire = mouse.down;
  }
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyQ' || e.code === 'KeyE') inp.weaponKey = true;
    if (e.code === 'Enter') {
      if (s.phase === 'title' || s.phase === 'win' || s.phase === 'lose') SIM.start(s);
    }
    sync();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; sync(); });
  const mouse = { down: false, x: 0, y: 0 };
  function toGame(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (640 / r.width), y: (e.clientY - r.top) * (480 / r.height) };
  }
  cv.addEventListener('mousemove', (e) => { const p = toGame(e); inp.aimX = p.x; inp.aimY = p.y; });
  cv.addEventListener('mousedown', (e) => { if (e.button === 0) { mouse.down = true; const p = toGame(e); inp.aimX = p.x; inp.aimY = p.y; sync(); } });
  window.addEventListener('mouseup', () => { mouse.down = false; sync(); });
  function title() {
    RENDER.draw({ s: null }, 0);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = 'rgba(5,8,14,0.75)'; ctx.fillRect(0, 0, 640, 480);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 30px monospace'; ctx.textAlign = 'center';
    ctx.fillText('TOWER FLOOR RESCUE', 320, 160);
    ctx.fillStyle = '#b0bec5'; ctx.font = '12px monospace';
    ctx.fillText('Clear the tower, floor by floor', 320, 186);
    ctx.fillText('Three floors. One way up.', 320, 206);
    ctx.fillStyle = '#eceff1';
    ['WASD move · mouse aim · SPACE / click fire', 'Q/E switch weapon: fists → extinguisher → gun', 'clear all hostiles to open the exit', 'ENTER start'].forEach((l, i) => ctx.fillText(l, 320, 280 + i * 24));
  }
  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000; last = now;
    if (s.phase === 'title') title();
    else {
      SIM.step(s, inp, dt);
      RENDER.draw(s, dt);
      if (s.phase === 'win' || s.phase === 'lose') {
        const ctx = cv.getContext('2d');
        ctx.fillStyle = 'rgba(5,8,14,0.65)'; ctx.fillRect(0, 170, 640, 140);
        ctx.fillStyle = s.phase === 'win' ? '#66bb6a' : '#ef5350';
        ctx.font = 'bold 24px monospace'; ctx.textAlign = 'center';
        ctx.fillText(s.phase === 'win' ? 'MISSION COMPLETE' : 'MISSION FAILED', 320, 225);
        ctx.fillStyle = '#eceff1'; ctx.font = '14px monospace';
        ctx.fillText(`SCORE ${s.score}`, 320, 260);
        ctx.fillStyle = '#ffd54f'; ctx.fillText('ENTER — PLAY AGAIN', 320, 290);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
