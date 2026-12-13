'use strict';
// Tower Floor Rescue — canvas renderer.
// Top-down office-tower floors: themed floors (lobby marble, corridor
// carpet, roof gravel), cubicle walls, suited agents/enemies, tracers,
// exit elevator, styled HUD.
const RENDER = (() => {
  const D = DATA, W = D.WORLD.w, H = D.WORLD.h;
  const FX = (typeof window !== 'undefined' ? window.FX : require('./fx.js'));
  let ctx, T = 0;
  function init(cv) { ctx = cv.getContext('2d'); }

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, ((n >> 16) & 255) * (1 + f)));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) * (1 + f)));
    const b = Math.max(0, Math.min(255, (n & 255) * (1 + f)));
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }

  // ---------- floor themes ----------
  function floorTheme(li) {
    return [
      { name: 'LOBBY', a: '#3a4048', b: '#2e343c', line: 'rgba(255,255,255,0.06)', wall: '#4a5568', wallTop: '#5a6b80', accent: '#ffd54f' },
      { name: 'CORRIDOR', a: '#3a2e3a', b: '#2e2430', line: 'rgba(255,255,255,0.05)', wall: '#4a3a50', wallTop: '#5a4a62', accent: '#ab47bc' },
      { name: 'ROOF', a: '#3a3630', b: '#2c2824', line: 'rgba(255,255,255,0.05)', wall: '#5a5048', wallTop: '#6a6058', accent: '#ff8a65' },
    ][li] || { name: 'FLOOR', a: '#333a44', b: '#282e38', line: 'rgba(255,255,255,0.05)', wall: '#46536a', wallTop: '#5a6b80', accent: '#ffd54f' };
  }

  function floorBase(s) {
    const th = floorTheme(s.level);
    ctx.fillStyle = th.b; ctx.fillRect(0, 0, W, H);
    // tile grid
    ctx.strokeStyle = th.line; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); ctx.stroke(); }
    // accent carpet strips / marble veins
    ctx.strokeStyle = th.accent + '22'; ctx.lineWidth = 3;
    if (s.level === 0) {
      // marble veins
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo((i * 137) % W, 0);
        ctx.bezierCurveTo((i * 137) % W + 40, H * 0.3, (i * 211) % W - 40, H * 0.7, (i * 97) % W, H);
        ctx.stroke();
      }
    } else if (s.level === 1) {
      ctx.fillStyle = 'rgba(171,71,188,0.08)';
      ctx.fillRect(0, H * 0.45, W, 30); ctx.fillRect(0, H * 0.55, W, 30);
    } else {
      // gravel noise
      for (let i = 0; i < 300; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.02 + (i % 5) * 0.01})`;
        ctx.fillRect((i * 53) % W, (i * 97) % H, 2, 2);
      }
    }
    // wall trim under each wall rect handled in wall drawing
    return th;
  }

  function drawWall(ctx2, w, th) {
    const [x, y, ww, wh] = w;
    // drop shadow
    ctx2.fillStyle = 'rgba(0,0,0,0.4)';
    ctx2.fillRect(x + 4, y + 5, ww, wh);
    // body
    const g = ctx2.createLinearGradient(x, y, x, y + wh);
    g.addColorStop(0, th.wallTop); g.addColorStop(1, th.wall);
    ctx2.fillStyle = g; ctx2.fillRect(x, y, ww, wh);
    // top highlight
    ctx2.fillStyle = 'rgba(255,255,255,0.15)';
    ctx2.fillRect(x, y, ww, 3);
    // panel seams
    ctx2.strokeStyle = 'rgba(0,0,0,0.3)'; ctx2.lineWidth = 1;
    ctx2.strokeRect(x + 0.5, y + 0.5, ww - 1, wh - 1);
    if (ww > 30) { ctx2.beginPath(); ctx2.moveTo(x + ww / 2, y + 4); ctx2.lineTo(x + ww / 2, y + wh - 4); ctx2.stroke(); }
    // rivets
    ctx2.fillStyle = 'rgba(0,0,0,0.3)';
    for (const [rx, ry] of [[x + 5, y + 5], [x + ww - 5, y + 5], [x + 5, y + wh - 5], [x + ww - 5, y + wh - 5]]) {
      ctx2.beginPath(); ctx2.arc(rx, ry, 1.6, 0, 7); ctx2.fill();
    }
  }

  // ---------- actors ----------
  function person(ctx2, x, y, r, body, opts) {
    opts = opts || {};
    // shadow
    ctx2.fillStyle = 'rgba(0,0,0,0.35)';
    ctx2.beginPath(); ctx2.ellipse(x, y + r * 0.8, r * 0.95, r * 0.4, 0, 0, 7); ctx2.fill();
    // body disc
    const g = ctx2.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
    g.addColorStop(0, shade(body, 0.3)); g.addColorStop(1, shade(body, -0.25));
    ctx2.fillStyle = g; ctx2.beginPath(); ctx2.arc(x, y, r, 0, 7); ctx2.fill();
    ctx2.strokeStyle = 'rgba(0,0,0,0.55)'; ctx2.lineWidth = 1.8; ctx2.stroke();
    // head
    ctx2.fillStyle = '#f0c8a0'; ctx2.beginPath(); ctx2.arc(x, y - r * 0.15, r * 0.48, 0, 7); ctx2.fill();
    // hair / cap
    ctx2.fillStyle = opts.hair || '#2a2018';
    ctx2.beginPath(); ctx2.arc(x, y - r * 0.32, r * 0.44, Math.PI, 0); ctx2.fill();
    // eyes toward aim
    const ex = opts.fx || 0, ey = opts.fy || 0;
    ctx2.fillStyle = '#1a2430';
    ctx2.beginPath(); ctx2.arc(x - r * 0.18 + ex * 1.5, y - r * 0.1 + ey * 1.5, r * 0.09, 0, 7); ctx2.fill();
    ctx2.beginPath(); ctx2.arc(x + r * 0.18 + ex * 1.5, y - r * 0.1 + ey * 1.5, r * 0.09, 0, 7); ctx2.fill();
    return g;
  }

  function draw(s, dt) {
    T += dt || 1 / 60;
    const st = s.s;
    if (!st) { // title backdrop handled by game.js overlay; draw plain floor
      ctx.fillStyle = '#14181f'; ctx.fillRect(0, 0, W, H);
      return;
    }
    const th = floorBase(s);

    ctx.save();
    if (st.shake) ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);

    // walls
    for (const w of st.level.walls) drawWall(ctx, w, th);

    // exit elevator
    const ex = st.level.exit;
    ctx.save(); ctx.translate(ex[0], ex[1]);
    if (st.exitOpen) {
      FX.glow(ctx, 0, 0, 46, '#66bb6a', 0.5 + 0.15 * Math.sin(T * 4));
      ctx.fillStyle = '#1a3a1a'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.fill();
      ctx.strokeStyle = '#66bb6a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 22 + Math.sin(T * 5) * 2, 0, 7); ctx.stroke();
      // elevator doors
      ctx.fillStyle = '#c8d0dc'; ctx.fillRect(-10, -16, 8, 32); ctx.fillRect(2, -16, 8, 32);
      ctx.strokeStyle = '#5a6b80'; ctx.lineWidth = 1.5;
      ctx.strokeRect(-10, -16, 8, 32); ctx.strokeRect(2, -16, 8, 32);
      FX.text(ctx, 'EXIT', 0, 32, 10, '#66bb6a', { bold: true });
    } else {
      ctx.fillStyle = '#2a3038'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill();
      ctx.strokeStyle = '#455a64'; ctx.setLineDash([4, 4]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#546e7a';
      ctx.fillRect(-10, -14, 8, 28); ctx.fillRect(2, -14, 8, 28);
      FX.text(ctx, 'LOCKED', 0, 32, 9, '#78909c');
    }
    ctx.restore();

    // bullets — tracers
    for (const b of st.bullets) {
      if (b.friendly) FX.glow(ctx, b.x, b.y, 10, '#ffd54f', 0.4);
      ctx.strokeStyle = b.friendly ? '#ffd54f' : '#ef5350';
      ctx.lineWidth = b.friendly ? 2.5 : 2;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.035, b.y - b.vy * 0.035); ctx.stroke();
      if (b.friendly) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, 2, 0, 7); ctx.fill(); }
    }

    // enemies
    for (const e of st.enemies) {
      if (e.dead) continue;
      const t = D.ENEMIES[e.type];
      const blink = e.hitT > 0 && Math.floor(e.hitT * 15) % 2 === 0;
      person(ctx, e.x, e.y, t.r, blink ? '#fff' : t.color, {
        hair: e.type === 'terrorist' ? '#c62828' : e.type === 'heavy' ? '#263238' : '#4e342e',
        fx: Math.sign(Math.cos(Math.atan2(st.player.y - e.y, st.player.x - e.x))) * 0.6,
        fy: Math.sign(Math.sin(Math.atan2(st.player.y - e.y, st.player.x - e.x))) * 0.6,
      });
      // hp bar
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(e.x - 12, e.y - t.r - 10, 24, 4);
      ctx.fillStyle = e.hp / e.maxHp > 0.4 ? '#66bb6a' : '#ef5350';
      ctx.fillRect(e.x - 12, e.y - t.r - 10, 24 * Math.max(0, e.hp / e.maxHp), 4);
      // weapon tick for terrorist
      if (e.type === 'terrorist') {
        const a = Math.atan2(st.player.y - e.y, st.player.x - e.x);
        ctx.strokeStyle = '#263238'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(a) * (t.r + 8), e.y + Math.sin(a) * (t.r + 8)); ctx.stroke();
      }
    }

    // player Mercer — tan agent
    const p = st.player;
    if (!p.dead) {
      const blink = p.iframes > 0 && Math.floor(p.iframes * 15) % 2 === 0;
      const a = Math.atan2(p.aimY - p.y, p.aimX - p.x);
      // aim line
      ctx.strokeStyle = 'rgba(255,213,79,0.35)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 14);
      ctx.lineTo(p.x + Math.cos(a) * 42, p.y + Math.sin(a) * 42); ctx.stroke(); ctx.setLineDash([]);
      person(ctx, p.x, p.y, D.PLAYER.radius + 1, blink ? '#fff' : '#ffcc80', {
        hair: '#3a2c1c', fx: Math.cos(a) * 0.6, fy: Math.sin(a) * 0.6,
      });
      // weapon in hands
      const wlen = p.weapon === 'gun' ? 16 : p.weapon === 'extinguisher' ? 14 : 10;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
      if (p.weapon === 'gun') {
        ctx.fillStyle = '#37474f'; ctx.fillRect(6, -2.5, wlen, 5);
        ctx.fillStyle = '#8d6e63'; ctx.fillRect(6, -1, 5, 2);
      } else if (p.weapon === 'extinguisher') {
        ctx.fillStyle = '#ef5350'; ctx.fillRect(6, -3, wlen, 6);
        ctx.fillStyle = '#78909c'; ctx.fillRect(6 + wlen, -1.5, 5, 3);
      } else {
        ctx.strokeStyle = '#ffcc80'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(6 + wlen, 0); ctx.stroke();
      }
      ctx.restore();
      // agent tag
      FX.text(ctx, 'MERCER', p.x, p.y - D.PLAYER.radius - 12, 9, '#ffd54f', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.8)' });
    }

    // particles
    for (const pt of st.parts) {
      ctx.globalAlpha = Math.max(0, pt.t * 2); ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r || 2, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    hud(s);
    FX.vignette(ctx, W, H, 0.35);
  }

  function hud(s) {
    const st = s.s, p = st.player;
    FX.panel(ctx, 8, 6, W - 16, 40, { radius: 10, fill: 'rgba(8,10,16,0.88)', border: 'rgba(255,213,79,0.3)' });
    FX.text(ctx, st.level.name, 16, 18, 12, '#ffd54f', { align: 'left', bold: true });
    FX.text(ctx, `SCORE ${s.score}`, 16, 33, 11, '#c8d4e8', { align: 'left' });
    // hp bar
    FX.bar(ctx, 190, 12, 150, 12, p.hp / D.PLAYER.maxHp, { fg: p.hp > 30 ? '#66bb6a' : '#ef5350', fg2: p.hp > 30 ? '#9ccc65' : '#ff8a80' });
    FX.text(ctx, 'HP', 182, 18, 9, '#9fb2cc', { align: 'right' });
    // weapon + ammo
    const wnames = { fists: 'FISTS', extinguisher: 'EXTINGUISHER', gun: 'GUN' };
    FX.text(ctx, `WPN ${wnames[p.weapon]}  AMMO ${p.weapon === 'gun' ? p.ammo : '—'}`, 360, 18, 11, '#ffd54f', { align: 'left', bold: true });
    // hostiles
    const left = st.enemies.filter(e => !e.dead).length;
    FX.text(ctx, `HOSTILES ${left}`, 360, 33, 10, left ? '#ef5350' : '#66bb6a', { align: 'left', bold: true });
    // level pips
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < s.level ? '#66bb6a' : i === s.level ? '#ffd54f' : 'rgba(255,255,255,0.15)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(560 + i * 24, 10, 18, 10, 3); else ctx.rect(560 + i * 24, 10, 18, 10);
      ctx.fill();
    }
    // controls hint
    FX.text(ctx, 'WASD move · mouse aim · SPACE/click fire · Q/E weapon', W - 12, H - 10, 10, '#5a6a80', { align: 'right' });
    if (s.msg && s.msgT > 0) {
      FX.panel(ctx, W / 2 - 220, H - 46, 440, 30, { radius: 8, fill: 'rgba(10,12,18,0.9)', border: '#ffd54f' });
      FX.text(ctx, s.msg, W / 2, H - 31, 13, '#ffd54f', { bold: true });
    }
  }

  return { init, draw };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
