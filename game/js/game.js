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
    RENDER.title();
  }
  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000; last = now;
    if (s.phase === 'title') title();
    else {
      SIM.step(s, inp, dt);
      RENDER.draw(s, dt);
      if (s.phase === 'win' || s.phase === 'lose') RENDER.end(s);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
