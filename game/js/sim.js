'use strict';
const SIM = (() => {
  const D = DATA, W = D.WORLD;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  function create() { return { phase: 'title', level: 0, score: 0, msg: '', msgT: 0 }; }
  function loadLevel(s, idx) {
    const L = D.LEVELS[idx];
    s.level = idx;
    s.s = {
      level: L, time: 0,
      player: { x: 60, y: W.h / 2, hp: D.PLAYER.maxHp, weapon: 'fists', ammo: D.PLAYER.ammo,
        fireCd: 0, hurtT: 0, dead: false, iframes: 0 },
      enemies: [], bullets: [], parts: [],
      exitOpen: false, shake: 0,
    };
    // spawn enemies from level spawns, cycling types
    L.spawns.forEach((sp, i) => {
      const type = L.types[i % L.types.length];
      s.s.enemies.push({ type, x: sp[0], y: sp[1], hp: D.ENEMIES[type].hp, maxHp: D.ENEMIES[type].hp,
        fireCd: rand(0.5, 2), hitT: 0, dead: false, strafe: Math.random() < 0.5 ? 1 : -1 });
    });
    s.phase = 'play';
    s.msg = L.name; s.msgT = 2.5;
  }
  function start(s) { s.score = 0; loadLevel(s, 0); }
  function toast(s, m) { s.msg = m; s.msgT = 2; }

  function circleRect(cx, cy, r, rc) {
    const nx = clamp(cx, rc.x, rc.x + rc.w), ny = clamp(cy, rc.y, rc.y + rc.h);
    return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
  }
  function blocked(s, x, y, r) {
    if (x < r || x > W.w - r || y < r || y > W.h - r) return true;
    return s.s.level.walls.some(w => circleRect(x, y, r, { x: w[0], y: w[1], w: w[2], h: w[3] }));
  }
  function move(s, e, dx, dy) {
    if (!blocked(s, e.x + dx, e.y, e.r ?? 10)) e.x += dx;
    if (!blocked(s, e.x, e.y + dy, e.r ?? 10)) e.y += dy;
  }
  function burst(s, x, y, color, n) {
    for (let i = 0; i < n; i++) s.s.parts.push({ x, y, vx: rand(-90, 90), vy: rand(-90, 90), t: rand(0.3, 0.6), color });
  }

  function hurtPlayer(s, dmg) {
    const p = s.s.player;
    if (p.dead || p.iframes > 0) return;
    p.hp -= dmg; p.hurtT = 0.25; p.iframes = 0.4;
    burst(s, p.x, p.y, '#ef5350', 8); s.s.shake = 4;
    if (p.hp <= 0) { p.hp = 0; p.dead = true; s.phase = 'lose'; toast(s, 'MERCER DOWN'); s.msgT = 999; }
  }
  function killEnemy(s, e) {
    const t = D.ENEMIES[e.type];
    e.dead = true; s.score += t.score;
    burst(s, e.x, e.y, t.color, 18); burst(s, e.x, e.y, '#ff7043', 10);
    s.s.shake = 5;
    toast(s, `${e.type.toUpperCase()} DOWN +${t.score}`);
    if (s.s.enemies.every(x => x.dead)) { s.s.exitOpen = true; toast(s, 'AREA CLEAR — reach the exit'); }
  }

  function updatePlayer(s, inp, dt) {
    const p = s.s.player, P = D.PLAYER;
    if (p.dead) return;
    if (p.iframes > 0) p.iframes -= dt;
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.fireCd > 0) p.fireCd -= dt;
    // twin-stick: WASD move, mouse aim → aimX/aimY
    let mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), my = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    const ml = Math.hypot(mx, my) || 1;
    move(s, p, (mx / ml) * P.speed * dt, (my / ml) * P.speed * dt);
    p.aimX = inp.aimX ?? p.x + 50; p.aimY = inp.aimY ?? p.y;
    // fire (SPACE or mouse)
    if ((inp.fire || inp.mouseFire) && p.fireCd <= 0) {
      const w = P.weapons[p.weapon];
      if (p.weapon === 'gun' && p.ammo <= 0) { toast(s, 'OUT OF AMMO — fists or extinguisher'); p.weapon = 'fists'; }
      else {
        p.fireCd = 1 / w.rate;
        if (p.weapon === 'gun') p.ammo--;
        const a = Math.atan2(p.aimY - p.y, p.aimX - p.x);
        const spd = p.weapon === 'gun' ? 380 : 260;
        for (let i = 0; i < 1; i++)
          s.s.bullets.push({ x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14,
            vx: Math.cos(a + rand(-0.05, 0.05)) * spd,
            vy: Math.sin(a + rand(-0.05, 0.05)) * spd,
            life: w.range / spd, dmg: w.dmg, friendly: true });
        burst(s, p.x + Math.cos(a) * 16, p.y + Math.sin(a) * 16, '#fff59d', 3);
      }
    }
    // weapon switch
    if (inp.weaponKey) {
      const order = ['fists', 'extinguisher', 'gun'];
      const i = order.indexOf(p.weapon);
      p.weapon = order[(i + 1) % order.length];
      toast(s, `WEAPON: ${p.weapon.toUpperCase()}`);
      inp.weaponKey = false;
    }
    // exit
    if (s.s.exitOpen && Math.hypot(p.x - s.s.level.exit[0], p.y - s.s.level.exit[1]) < 26) {
      if (s.level + 1 >= D.LEVELS.length) {
        s.phase = 'win'; toast(s, `ALL LEVELS CLEAR — SCORE ${s.score}`); s.msgT = 999;
      } else { loadLevel(s, s.level + 1); }
    }
  }

  function updateEnemies(s, dt) {
    const p = s.s.player, W2 = D.WORLD;
    for (const e of s.s.enemies) {
      if (e.dead) continue;
      const t = D.ENEMIES[e.type];
      if (e.hitT > 0) e.hitT -= dt;
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      // approach until ~90px, then strafe; heavies hold at 140
      const hold = e.type === 'heavy' ? 140 : 90;
      let mx = 0, my = 0;
      if (d > hold) { mx = (dx / d) * t.speed; my = (dy / d) * t.speed; }
      else { mx = (-dy / d) * t.speed * 0.7 * e.strafe; my = (dx / d) * t.speed * 0.7 * e.strafe; }
      // wall slide: try full move, fallback axis-only
      if (!blocked(s, e.x + mx * dt, e.y + my * dt, t.r)) { e.x += mx * dt; e.y += my * dt; }
      else if (!blocked(s, e.x + mx * dt, e.y, t.r)) e.x += mx * dt;
      else if (!blocked(s, e.x, e.y + my * dt, t.r)) e.y += my * dt;
      else e.strafe *= -1;
      // shoot when in range & roughly facing
      e.fireCd -= dt;
      if (e.fireCd <= 0 && d < 240 && !p.dead) {
        e.fireCd = rand(0.9, 1.8) * (e.type === 'heavy' ? 1.4 : 1);
        const a = Math.atan2(p.y - e.y, p.x - e.x) + rand(-0.12, 0.12);
        s.s.bullets.push({ x: e.x + Math.cos(a) * t.r, y: e.y + Math.sin(a) * t.r,
          vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, life: 1.4, dmg: t.dmg, friendly: false });
      }
      // melee bump
      if (!p.dead && d < t.r + D.PLAYER.radius) hurtPlayer(s, t.dmg);
    }
  }
  function updateBullets(s, dt) {
    const st = s.s, p = st.player;
    for (let i = st.bullets.length - 1; i >= 0; i--) {
      const b = st.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let dead = b.life <= 0 || b.x < 0 || b.x > W.w || b.y < 0 || b.y > W.h;
      if (!dead && st.level.walls.some(w => b.x > w[0] && b.x < w[0] + w[2] && b.y > w[1] && b.y < w[1] + w[3])) dead = true;
      if (!dead && b.friendly) {
        for (const e of st.enemies) {
          if (e.dead) continue;
          const t = D.ENEMIES[e.type];
          if (Math.hypot(b.x - e.x, b.y - e.y) < t.r + 4) { e.hp -= b.dmg; e.hitT = 0.08; if (e.hp <= 0) killEnemy(s, e); dead = true; break; }
        }
      } else if (!dead && !b.friendly && !p.dead) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < D.PLAYER.radius + 3) { hurtPlayer(s, b.dmg); dead = true; }
      }
      if (dead) st.bullets.splice(i, 1);
    }
  }

  function step(s, inp, dt) {
    dt = Math.min(dt, 0.05);
    const st = s.s; if (!st) return;
    if (s.phase === 'title') return;
    if (['win', 'lose'].includes(s.phase)) {
      for (const pt of st.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
      st.parts = st.parts.filter(p => p.t > 0);
      if (s.msgT > 0 && s.msgT < 900) s.msgT -= dt;
      return;
    }
    st.time += dt;
    updatePlayer(s, inp, dt);
    if (s.phase === 'play') { updateEnemies(s, dt); updateBullets(s, dt); }
    for (const pt of st.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
    st.parts = st.parts.filter(p => p.t > 0);
    if (s.msgT > 0 && s.msgT < 900) s.msgT -= dt;
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 20);
  }
  return { create, start, loadLevel, step };
})();
if (typeof module !== 'undefined') module.exports = SIM;
