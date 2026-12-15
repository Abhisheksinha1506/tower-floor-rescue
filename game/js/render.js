'use strict';
/* Tower Floor Rescue renderer: three floors of an office tower seen from
   above. A marble lobby with columns and a reception desk, a carpeted
   office corridor with partitions, and a night roof with vents, a
   helipad and the city glowing below. Mercer and the hostiles are drawn
   as shaded figures that face their targets. Reads the simulation state
   and draws it; it never changes the rules.

   The canvas keeps the 640 x 480 shape because game.js turns mouse
   positions into game positions with that shape. */
const RENDER = (() => {
  const D = DATA, W = D.WORLD.w, H = D.WORLD.h;
  const TAU = Math.PI * 2;
  const rnd = n => FX.rnd(n);
  const INK = '#0a0c12';
  const FONT = "'Trebuchet MS',Verdana,sans-serif";
  const MONO = "'Courier New',monospace";
  let ctx = null;
  const look = { last: 0, world: null, dead: new WeakSet(), shots: new WeakMap(), decals: [], hp: 0, hurt: 0, lights: [] };
  const calmQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function init(cv) { ctx = cv.getContext('2d'); }

  /** Sizes the canvas to its CSS box (kept at 4:3) and maps the 640 x 480 stage onto it. */
  function begin() {
    const c = ctx.canvas, ratio = Math.min(2, window.devicePixelRatio || 1), r = c.getBoundingClientRect();
    const pw = Math.max(1, Math.round((r.width || W) * ratio)), ph = Math.max(1, Math.round((r.height || H) * ratio));
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    const v = FX.view, now = performance.now() / 1000;
    v.dt = Math.min(0.05, look.last ? now - look.last : 0); look.last = now;
    v.t += v.dt; v.calm = calmQuery.matches;
    v.k = Math.min(pw / W, ph / H); v.x = 0; v.y = 0; v.w = W; v.h = H;
    ctx.setTransform(v.k, 0, 0, v.k, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    return v;
  }

  /** One cached canvas per key; rebuilt, and the old one dropped, when the scale changes. */
  const layers = {};
  function layer(key, w, h, paint, scale) {
    scale = scale || FX.view.k;
    const hit = layers[key];
    if (hit && hit.k === scale) return hit.canvas;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
    const g = c.getContext('2d'); g.scale(scale, scale); g.lineJoin = 'round'; g.lineCap = 'round';
    paint(g, w, h);
    layers[key] = { k: scale, canvas: c };
    return c;
  }

  // ---------- floors (painted once per level) ----------
  function paintLobby(g, L) {
    for (let y = 0; y < H; y += 40) for (let x = 0; x < W; x += 40) {
      const n = x * 7 + y * 13; g.fillStyle = (x + y) / 40 % 2 ? '#d9d4cc' : '#c9c2b8'; g.fillRect(x, y, 40, 40);
      g.strokeStyle = 'rgba(120,110,100,.25)'; g.lineWidth = 1; for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(x + rnd(n + k) * 40, y); g.bezierCurveTo(x + rnd(n + k + 1) * 40, y + 15, x + rnd(n + k + 2) * 40, y + 25, x + rnd(n + k + 3) * 40, y + 40); g.stroke(); }
      g.strokeStyle = 'rgba(0,0,0,.12)'; g.strokeRect(x + 0.5, y + 0.5, 39, 39);
    }
    g.fillStyle = 'rgba(140,20,30,.75)'; g.fillRect(0, 216, W, 48);
    g.strokeStyle = '#d4af37'; g.lineWidth = 2; g.strokeRect(0, 218, W, 44);
    const gr = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 400); gr.addColorStop(0, 'rgba(255,240,210,.15)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (const [x, y] of [[40, 40], [600, 40], [40, 440], [600, 440]]) plant(g, x, y);
    // left: entrance doors
    g.fillStyle = 'rgba(120,180,220,.5)'; g.fillRect(0, 196, 6, 88);
  }
  function paintCorridor(g) {
    g.fillStyle = '#3b4656'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4000; i++) { g.fillStyle = rnd(i) < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.05)'; g.fillRect(rnd(i + 1) * W, rnd(i + 2) * H, 2, 2); }
    g.strokeStyle = 'rgba(255,255,255,.04)'; g.lineWidth = 1; for (let x = 0; x < W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // desks and chairs in the open areas
    for (const [x, y] of [[40, 40], [40, 400], [200, 60], [400, 400], [560, 420], [420, 40], [220, 330]]) {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 4, y + 4, 52, 28);
      FX.box(g, x, y, 52, 28, 3); g.fillStyle = '#8d6e4f'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#1c2230'; g.fillRect(x + 16, y + 4, 20, 3); g.fillStyle = 'rgba(120,200,255,.6)'; g.fillRect(x + 17, y + 4.5, 18, 2);
      g.fillStyle = '#eceff1'; g.fillRect(x + 6, y + 10, 8, 10); g.fillRect(x + 40, y + 14, 7, 7);
      FX.disc(g, x + 26, y + 38, 7); g.fillStyle = '#263238'; g.fill(); g.stroke();
    }
    for (const [x, y] of [[300, 450], [610, 300]]) plant(g, x, y);
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(0,0,0,.2)'); gr.addColorStop(0.5, 'rgba(255,255,255,.03)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function paintRoof(g) {
    g.fillStyle = '#4a4d52'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 32) for (let x = 0; x < W; x += 32) { const n = x * 3 + y * 5; g.fillStyle = `rgba(${rnd(n) < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + rnd(n + 1) * 0.05})`; g.fillRect(x, y, 32, 32); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, 31, 31); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(0,0,0,.18)'; FX.disc(g, rnd(i) * W, rnd(i + 3) * H, 6 + rnd(i + 5) * 14, 4 + rnd(i + 6) * 8); g.fill(); }
    // helipad
    g.strokeStyle = '#f5f5f5'; g.lineWidth = 5; FX.disc(g, 520, 240, 70); g.stroke();
    g.strokeStyle = '#ffd600'; g.lineWidth = 2; FX.disc(g, 520, 240, 78); g.stroke();
    g.fillStyle = '#f5f5f5'; g.fillRect(498, 205, 10, 70); g.fillRect(532, 205, 10, 70); g.fillRect(498, 235, 44, 10);
    // parapet
    g.fillStyle = '#7a7d84'; g.fillRect(0, 0, W, 8); g.fillRect(0, H - 8, W, 8); g.fillRect(0, 0, 8, H); g.fillRect(W - 8, 0, 8, H);
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(0, 0, W, 2);
    for (const [x, y] of [[8, 8], [W - 8, 8], [8, H - 8], [W - 8, H - 8]]) { FX.glow(g, x, y, 18, '#ff1744', 0.6); }
  }
  function plant(g, x, y) {
    g.fillStyle = 'rgba(0,0,0,.35)'; FX.disc(g, x + 4, y + 5, 15); g.fill();
    FX.disc(g, x, y, 11); g.fillStyle = '#5d4037'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * 8, y + Math.sin(a) * 8, 9, 4, a, 0, TAU); g.fillStyle = k % 2 ? '#43a047' : '#2e7d32'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1; g.stroke(); }
  }
  function paintWalls(g, L, idx) {
    for (const [x, y, w, h] of L.walls) {
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 6, y + 7, w, h);
      if (idx === 0) {
        if (w === h) { // marble column
          FX.disc(g, x + w / 2, y + h / 2, w * 0.62); g.fillStyle = '#b8b0a4'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
          FX.disc(g, x + w / 2, y + h / 2, w * 0.5); g.fillStyle = FX.fade(g, x, y, x + w, y + h, ['#ffffff', '#e5e0d8', '#a8a095']); g.fill();
          g.strokeStyle = 'rgba(0,0,0,.15)'; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.beginPath(); g.moveTo(x + w / 2 + Math.cos(a) * w * 0.2, y + h / 2 + Math.sin(a) * w * 0.2); g.lineTo(x + w / 2 + Math.cos(a) * w * 0.5, y + h / 2 + Math.sin(a) * w * 0.5); g.stroke(); }
        } else { // reception desk
          FX.box(g, x, y, w, h, 6); g.fillStyle = FX.fade(g, x, y, x, y + h, ['#6d4c41', '#3e2723']); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
          FX.box(g, x + 4, y + 4, w - 8, h - 8, 4); g.fillStyle = '#efe6d8'; g.fill();
          g.fillStyle = '#1c2230'; g.fillRect(x + 10, y + 10, 14, 9); g.fillStyle = 'rgba(120,200,255,.7)'; g.fillRect(x + 11, y + 11, 12, 7);
          FX.disc(g, x + 34, y + 26, 4); g.fillStyle = '#d4af37'; g.fill();
        }
      } else if (idx === 1) { // office partitions
        g.fillStyle = FX.fade(g, x, y, x + w, y, ['#9aa7b5', '#7d8a99']); g.fillRect(x, y, w, h);
        g.fillStyle = '#5a6675'; g.fillRect(x + 3, y + 3, w - 6, h - 6);
        g.fillStyle = 'rgba(255,255,255,.08)'; for (let k = y + 8; k < y + h - 4; k += 10) g.fillRect(x + 5, k, w - 10, 2);
        g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
        g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, w, 2);
      } else { // roof vents and AC units
        FX.box(g, x, y, w, h, 4); g.fillStyle = FX.fade(g, x, y, x, y + h, ['#b0bec5', '#78909c']); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
        for (let k = x + 6; k < x + w - 6; k += 6) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(k, y + 4, 2, h - 8); }
        for (const fx of [x + w * 0.25, x + w * 0.75]) { FX.disc(g, fx, y + h / 2, h * 0.36); g.fillStyle = '#37474f'; g.fill(); g.stroke(); }
      }
    }
  }
  function floorLayer(st, idx, v) {
    return layer(`floor${idx}`, W, H, g => {
      if (idx === 0) paintLobby(g, st.level); else if (idx === 1) paintCorridor(g); else paintRoof(g);
      paintWalls(g, st.level, idx);
    }, v.k);
  }

  // ---------- exit ----------
  function exitPoint(st, idx, t, v) {
    const [x, y] = st.level.exit, open = st.exitOpen;
    if (idx === 2) { // the rescue helicopter waits on the pad; the boarding point is the exit itself
      const pulse = v.calm ? 0.5 : 0.5 + Math.sin(t * 4) * 0.3;
      if (open) {
        ctx.save(); ctx.translate(520, 240);
        ctx.fillStyle = 'rgba(0,0,0,.4)'; FX.disc(ctx, 10, 12, 30, 16); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 0, 26, 14, 0, 0, TAU); FX.ink(ctx, FX.fade(ctx, 0, -14, 0, 14, ['#e0e0e0', '#c62828', '#7f0000']), 1.5, INK);
        ctx.fillStyle = '#263238'; ctx.fillRect(-56, -3, 34, 6); ctx.fillRect(-60, -9, 5, 18);
        ctx.beginPath(); ctx.ellipse(12, 0, 10, 9, 0, 0, TAU); ctx.fillStyle = 'rgba(120,200,255,.8)'; ctx.fill();
        ctx.rotate(v.calm ? 0.3 : t * 30); ctx.strokeStyle = 'rgba(30,30,30,.75)'; ctx.lineWidth = 4; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(k * Math.PI / 2) * 44, Math.sin(k * Math.PI / 2) * 44); ctx.stroke(); }
        ctx.restore();
      }
      const col = open ? '#69f0ae' : '#ff5252';
      FX.glow(ctx, x, y, 40, col, open ? pulse : 0.3);
      ctx.strokeStyle = col; ctx.lineWidth = 3; if (!open) ctx.setLineDash([5, 5]); FX.disc(ctx, x, y, 20 + (open ? pulse * 4 : 0)); ctx.stroke(); ctx.setLineDash([]);
      FX.text(ctx, open ? 'EVAC' : 'LZ LOCKED', x - 6, y + 36, { size: 11, weight: 900, font: MONO, color: col, line: INK, width: 3 });
      return;
    }
    // elevator doors in the wall
    ctx.save(); ctx.translate(x, y);
    FX.box(ctx, -26, -24, 52, 48, 5); FX.ink(ctx, '#2b2f36', 1.5, INK);
    for (const sd of [-1, 1]) { ctx.fillStyle = FX.fade(ctx, sd * 20, -20, 0, 20, ['#cfd8dc', '#90a4ae']); ctx.fillRect(sd < 0 ? -22 : (open ? 12 : 1), -20, open ? 10 : 21, 40); }
    if (open) { ctx.fillStyle = 'rgba(255,248,220,.85)'; ctx.fillRect(-12, -20, 24, 40); FX.glow(ctx, 0, 0, 50, '#fff8dc', 0.5); }
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(-22, -20, 44, 40);
    FX.disc(ctx, -32, 0, 4); ctx.fillStyle = open ? '#69f0ae' : '#ff1744'; ctx.fill();
    FX.glow(ctx, -32, 0, 14, open ? '#69f0ae' : '#ff1744', 0.7 + (v.calm ? 0 : Math.sin(t * 5) * 0.2));
    ctx.restore();
    FX.text(ctx, open ? 'EXIT' : 'LOCKED', x, y + 38, { size: 11, weight: 800, font: MONO, color: open ? '#69f0ae' : '#ff8a80', line: INK, width: 3 });
  }

  // ---------- people ----------
  function figure(x, y, a, o) {
    const R = o.r, t = o.t;
    FX.shadow(ctx, x + 3, y + 4, R * 1.1, R * 0.8, 0.4);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    const step = o.moving ? Math.sin(t * 15 + (o.seed || 0)) * R * 0.35 : 0;
    for (const sd of [-1, 1]) { FX.box(ctx, step * sd - R * 0.3, sd * R * 0.42 - R * 0.17, R * 0.6, R * 0.34, R * 0.15); FX.ink(ctx, '#1b1b1b', 1, INK); }
    if (o.item) o.item(R);
    ctx.beginPath(); ctx.ellipse(0, 0, R * 0.62, R * (o.wide || 1), 0, 0, TAU); FX.ink(ctx, o.flash ? '#fff' : FX.fade(ctx, -R, -R, R, R, o.coat), 1.5, INK);
    if (o.vest) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-R * 0.4, -R * 0.7, R * 0.8, R * 1.4); }
    FX.disc(ctx, R * 0.05, 0, R * 0.46); FX.ink(ctx, o.head, 1.3, INK);
    if (o.hair) { ctx.beginPath(); ctx.arc(R * 0.05, 0, R * 0.46, Math.PI * 0.55, Math.PI * 1.45); ctx.lineTo(R * 0.05, 0); ctx.fillStyle = o.hair; ctx.fill(); }
    if (o.eyes) { ctx.fillStyle = o.eyes; ctx.fillRect(R * 0.3, -R * 0.22, R * 0.12, R * 0.12); ctx.fillRect(R * 0.3, R * 0.1, R * 0.12, R * 0.12); }
    ctx.restore();
  }
  const GUN = R => { ctx.fillStyle = '#212121'; ctx.fillRect(R * 0.5, R * 0.15, R * 1.1, R * 0.25); FX.disc(ctx, R * 0.55, R * 0.3, R * 0.22); FX.ink(ctx, '#d7a77f', 1, INK); };
  const RIFLE = R => { ctx.fillStyle = '#212121'; ctx.fillRect(R * 0.2, R * 0.12, R * 1.6, R * 0.28); for (const sd of [-1, 1]) { FX.disc(ctx, R * 0.6, sd * R * 0.3 + R * 0.2, R * 0.2); FX.ink(ctx, '#c99a76', 1, INK); } };
  function mercer(p, t, st) {
    const mm = FX.mem(p), moving = mm.px !== undefined && Math.hypot(p.x - mm.px, p.y - mm.py) > 0.01; mm.px = p.x; mm.py = p.y;
    const a = Math.atan2((p.aimY ?? p.y) - p.y, (p.aimX ?? p.x + 1) - p.x), R = D.PLAYER.radius * 1.15;
    const punch = p.fireCd > 0 && p.weapon === 'fists' ? p.fireCd * D.PLAYER.weapons.fists.rate : 0;
    const items = {
      fists: r => { for (const sd of [-1, 1]) { const ext = sd > 0 ? punch * r * 0.9 : 0; FX.disc(ctx, r * 0.55 + ext, sd * r * 0.55, r * 0.26); FX.ink(ctx, '#e0ac82', 1, INK); } },
      extinguisher: r => { FX.box(ctx, r * 0.3, -r * 0.05, r * 1.0, r * 0.5, r * 0.2); FX.ink(ctx, '#e53935', 1.2, INK); ctx.fillStyle = '#212121'; ctx.fillRect(r * 1.25, r * 0.08, r * 0.45, r * 0.2); },
      gun: GUN,
    };
    if (p.iframes > 0 && Math.floor(p.iframes * 15) % 2 === 0) ctx.globalAlpha = 0.5;
    figure(p.x, p.y, a, { r: R, t, moving, coat: ['#fff3e0', '#ffcc80', '#c58a42'], head: '#e0ac82', hair: '#3e2723', item: items[p.weapon], flash: p.hurtT > 0 });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,213,79,.45)'; ctx.lineWidth = 1.2;
    const ax = p.aimX ?? p.x, ay = p.aimY ?? p.y; FX.disc(ctx, ax, ay, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ax - 11, ay); ctx.lineTo(ax - 4, ay); ctx.moveTo(ax + 4, ay); ctx.lineTo(ax + 11, ay); ctx.moveTo(ax, ay - 11); ctx.lineTo(ax, ay - 4); ctx.moveTo(ax, ay + 4); ctx.lineTo(ax, ay + 11); ctx.stroke();
  }
  const ENEMY_LOOK = {
    thug: { coat: ['#bcaaa4', '#8d6e63', '#4e342e'], head: '#c99a76', hair: '#212121', item: GUN },
    heavy: { coat: ['#b0bec5', '#546e7a', '#263238'], head: '#37474f', vest: true, wide: 1.15, item: RIFLE },
    terrorist: { coat: ['#424242', '#212121', '#000000'], head: '#b71c1c', eyes: '#ffe0b2', item: RIFLE },
  };
  function hostile(e, t, p, i) {
    const T = D.ENEMIES[e.type], mm = FX.mem(e), moving = mm.px !== undefined && Math.hypot(e.x - mm.px, e.y - mm.py) > 0.01; mm.px = e.x; mm.py = e.y;
    const a = Math.atan2(p.y - e.y, p.x - e.x), blink = e.hitT > 0 && Math.floor(e.hitT * 15) % 2 === 0;
    figure(e.x, e.y, a, { ...ENEMY_LOOK[e.type], r: T.r * 1.15, t, moving, seed: i, flash: blink });
    if (e.hp < e.maxHp) FX.bar(ctx, e.x - 11, e.y - T.r - 10, 22, 4, e.hp / e.maxHp, ['#a5d6a7', '#43a047']);
  }
  function body(e) {
    const T = D.ENEMIES[e.type], L = ENEMY_LOOK[e.type], R = T.r * 1.15;
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(FX.mem(e).deadA || 0);
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.1, R * 0.6, 0, 0, TAU); FX.ink(ctx, L.coat[1], 1.2, INK);
    FX.disc(ctx, R * 1.15, 0, R * 0.42); FX.ink(ctx, L.head, 1.2, INK);
    ctx.restore();
  }

  // ---------- HUD ----------
  function hud(s, st) {
    const p = st.player;
    FX.box(ctx, 6, 6, W - 12, 42, 9); FX.ink(ctx, 'rgba(8,10,16,.82)', 1.2, 'rgba(255,204,128,.45)');
    FX.text(ctx, st.level.name, 18, 22, { size: 12, weight: 800, align: 'left', font: FONT, color: '#ffe0b2', fit: 170 });
    for (let i = 0; i < D.LEVELS.length; i++) { FX.box(ctx, 18 + i * 22, 30, 18, 10, 3); FX.ink(ctx, i < s.level ? '#66bb6a' : i === s.level ? '#ffd54f' : 'rgba(255,255,255,.08)', 1, 'rgba(0,0,0,.6)'); }
    FX.text(ctx, `F${s.level + 1}`, 90, 38, { size: 10, weight: 700, align: 'left', font: MONO, color: '#90a4ae' });
    FX.bar(ctx, 200, 16, 140, 12, p.hp / D.PLAYER.maxHp, p.hp > 30 ? ['#a5d6a7', '#43a047'] : ['#ff8a80', '#c62828']);
    FX.text(ctx, `${Math.ceil(p.hp)}`, 270, 23, { size: 10, weight: 700, color: '#fff' });
    FX.text(ctx, 'MERCER', 200, 40, { size: 10, weight: 700, align: 'left', font: MONO, color: '#ffcc80' });
    const wn = { fists: 'FISTS', extinguisher: 'EXTINGUISHER', gun: 'PISTOL' }[p.weapon];
    FX.text(ctx, wn, 360, 22, { size: 12, weight: 800, align: 'left', font: FONT, color: '#ffe082' });
    if (p.weapon === 'gun') for (let k = 0; k < D.PLAYER.ammo; k++) { ctx.fillStyle = k < p.ammo ? '#ffca28' : 'rgba(255,255,255,.1)'; ctx.fillRect(360 + k * 5, 32, 3, 9); }
    else FX.text(ctx, `ammo ${p.ammo}`, 360, 38, { size: 10, align: 'left', font: MONO, color: '#90a4ae' });
    const left = st.enemies.filter(e => !e.dead).length;
    FX.text(ctx, left ? `${left} hostiles` : 'clear', W - 18, 22, { size: 12, weight: 800, align: 'right', font: FONT, color: left ? '#ef9a9a' : '#69f0ae' });
    FX.text(ctx, String(s.score).padStart(6, '0'), W - 18, 39, { size: 13, weight: 700, align: 'right', font: MONO, color: '#ffe082' });
    if (s.msg && s.msgT > 0 && s.phase === 'play') { ctx.globalAlpha = Math.min(1, s.msgT * 2); FX.text(ctx, s.msg, W / 2, H - 22, { size: 16, weight: 900, font: FONT, color: '#fff3e0', line: INK, width: 5, fit: W - 40 }); ctx.globalAlpha = 1; }
  }

  // ---------- events seen between frames ----------
  function watch(s, st, v) {
    if (look.world !== st) { look.world = st; look.dead = new WeakSet(); look.shots = new WeakMap(); look.decals = []; look.lights = []; look.hp = st.player.hp; FX.clear(); }
    for (const e of st.enemies) if (e.dead && !look.dead.has(e)) {
      look.dead.add(e);
      FX.mem(e).deadA = Math.random() * TAU;
      look.decals.push({ x: e.x + (Math.random() - 0.5) * 6, y: e.y + (Math.random() - 0.5) * 6, r: 10 + Math.random() * 6 });
      FX.burst(14, 160, { x: e.x, y: e.y, life: 0.5, size: 3, color: '#ffcc80', kind: 'spark' });
      FX.emit({ x: e.x, y: e.y - 14, vy: -40, life: 0.9, size: 13, color: '#ffe082', kind: 'text', str: `+${D.ENEMIES[e.type].score}` });
    }
    for (const b of st.bullets) if (!look.shots.has(b)) {
      const kind = !b.friendly ? 'enemy' : Math.hypot(b.vx, b.vy) > 300 ? 'gun' : st.player.weapon === 'extinguisher' ? 'foam' : 'fist';
      look.shots.set(b, kind);
      if (kind === 'gun' || kind === 'enemy') look.lights.push({ x: b.x, y: b.y, t: 0.08, life: 0.08 });
    }
    for (const L of look.lights) L.t -= v.dt;
    look.lights = look.lights.filter(L => L.t > 0);
    if (st.player.hp < look.hp) look.hurt = 0.35;
    look.hp = st.player.hp; look.hurt = Math.max(0, look.hurt - v.dt);
  }

  // ---------- frame ----------
  function draw(s, dt) {
    const v = begin(), t = v.t, st = s.s;
    if (!st) { titleBackdrop(v); return; }
    watch(s, st, v);
    const idx = s.level;
    const sh = st.shake && !v.calm ? st.shake : 0;
    ctx.save(); ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    ctx.drawImage(floorLayer(st, idx, v), 0, 0, W, H);
    for (const d of look.decals) { ctx.fillStyle = 'rgba(120,10,10,.6)'; FX.disc(ctx, d.x, d.y, d.r, d.r * 0.7); ctx.fill(); }
    exitPoint(st, idx, t, v);
    for (const e of st.enemies) if (e.dead) body(e);
    st.enemies.forEach((e, i) => { if (!e.dead) hostile(e, t, st.player, i); });
    if (!st.player.dead) mercer(st.player, t, st);
    for (const b of st.bullets) {
      const kind = look.shots.get(b);
      if (kind === 'foam') { ctx.globalAlpha = 0.7; ctx.fillStyle = '#f5f5f5'; FX.disc(ctx, b.x, b.y, 7 + (1 - b.life / 0.23) * 6); ctx.fill(); ctx.globalAlpha = 1; if (!v.calm && Math.random() < 0.6) FX.emit({ x: b.x, y: b.y, life: 0.5, size: 4, grow: 10, color: '#eceff1', kind: 'smoke', alpha: 0.6 }); }
      else if (kind === 'fist') { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3; const a = Math.atan2(b.vy, b.vx); ctx.beginPath(); ctx.arc(b.x - Math.cos(a) * 6, b.y - Math.sin(a) * 6, 8, a - 0.9, a + 0.9); ctx.stroke(); }
      else { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = b.friendly ? '#fff59d' : '#ff8a80'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); ctx.stroke(); FX.glow(ctx, b.x, b.y, 6, b.friendly ? '#ffeb3b' : '#ff5252', 0.6); ctx.restore(); }
    }
    for (const L of look.lights) FX.glow(ctx, L.x, L.y, 26, '#ffd180', L.t / L.life);
    for (const pt of st.parts) { ctx.globalAlpha = Math.max(0, Math.min(1, pt.t * 2)); ctx.fillStyle = pt.color; FX.disc(ctx, pt.x, pt.y, 1.8); ctx.fill(); }
    ctx.globalAlpha = 1;
    FX.particles(ctx);
    ctx.restore();
    if (idx === 2) { const gr = ctx.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 420); gr.addColorStop(0, 'rgba(10,20,50,0)'); gr.addColorStop(1, 'rgba(10,20,50,.55)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
    FX.vignette(ctx, 0.45);
    if (look.hurt > 0) { ctx.fillStyle = `rgba(220,0,20,${look.hurt * 0.4})`; ctx.fillRect(0, 0, W, H); }
    hud(s, st);
  }

  // ---------- title / end (game.js calls these) ----------
  function titleBackdrop(v) {
    const t = v.t;
    const c = layer('title', W, H, g => {
      g.fillStyle = FX.fade(g, 0, 0, 0, H, ['#070a18', '#141c3a', '#2a2140']); g.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + rnd(i) * 0.5})`; g.fillRect(rnd(i + 1) * W, rnd(i + 2) * 200, 1.3, 1.3); }
      // skyline behind the tower
      for (let i = 0; i < 18; i++) { const x = i * 38 - 10, h = 80 + rnd(i + 30) * 140; g.fillStyle = '#0c1024'; g.fillRect(x, H - h, 36, h); for (let k = 0; k < 20; k++) if (rnd(i * 40 + k) < 0.35) { g.fillStyle = 'rgba(255,214,130,.55)'; g.fillRect(x + 4 + (k % 4) * 8, H - h + 8 + Math.floor(k / 4) * 14, 4, 6); } }
      // the tower
      g.fillStyle = FX.fade(g, 230, 0, 410, 0, ['#1a2238', '#28324f', '#161d33']); g.fillRect(230, 60, 180, H);
      g.fillStyle = '#10162a'; g.fillRect(222, 52, 196, 12); g.fillRect(310, 20, 4, 34);
      for (let r = 0; r < 26; r++) for (let c2 = 0; c2 < 8; c2++) { const lit = rnd(r * 9 + c2) < 0.3; g.fillStyle = lit ? 'rgba(255,220,150,.75)' : 'rgba(80,110,160,.25)'; g.fillRect(240 + c2 * 21, 74 + r * 16, 14, 9); }
    });
    ctx.drawImage(c, 0, 0, W, H);
    FX.glow(ctx, 312, 20, 12, '#ff1744', v.calm ? 0.8 : 0.5 + Math.sin(t * 3) * 0.4);
    // the three floors under attack flicker with muzzle flashes
    if (!v.calm) for (const fy of [394, 266, 138]) if (Math.random() < 0.08) FX.glow(ctx, 250 + Math.random() * 150, fy, 30, '#ffab40', 0.8);
    // helicopter searchlight
    const hx = 520 + (v.calm ? 0 : Math.sin(t * 0.5) * 40), hy = 70, sa = v.calm ? 2.2 : 2.1 + Math.sin(t * 0.9) * 0.35;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(hx, hy, 0, hx, hy, 380); gr.addColorStop(0, 'rgba(220,235,255,.3)'); gr.addColorStop(1, 'rgba(220,235,255,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.arc(hx, hy, 380, sa - 0.1, sa + 0.1); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#05070e'; ctx.beginPath(); ctx.ellipse(hx, hy, 18, 8, 0, 0, TAU); ctx.fill(); ctx.fillRect(hx + 10, hy - 2, 24, 4);
    ctx.strokeStyle = 'rgba(5,7,14,.8)'; ctx.lineWidth = 2; const ra = v.calm ? 0 : t * 25; ctx.beginPath(); ctx.moveTo(hx - Math.cos(ra) * 26, hy - 10); ctx.lineTo(hx + Math.cos(ra) * 26, hy - 10); ctx.stroke();
    FX.glow(ctx, hx - 16, hy + 2, 6, '#ff1744', 0.8);
  }
  /** Title text over the tower. game.js calls this every frame while on the title screen. */
  function title() {
    draw({ s: null }, 0);
    const v = FX.view, t = v.t;
    FX.vignette(ctx, 0.5);
    FX.text(ctx, 'TOWER FLOOR', W / 2, 92, { size: 56, weight: 900, font: FONT, color: FX.fade(ctx, 0, 50, 0, 100, ['#fff3e0', '#ffb74d', '#e65100']), line: INK, width: 7 });
    FX.text(ctx, 'RESCUE', W / 2, 146, { size: 44, weight: 900, font: FONT, color: '#eceff1', line: INK, width: 6 });
    FX.text(ctx, 'Clear the tower, floor by floor', W / 2, 178, { size: 16, font: FONT, color: '#ffe0b2', line: INK, width: 4 });
    FX.box(ctx, W / 2 - 230, 292, 460, 128, 12); FX.ink(ctx, 'rgba(8,10,18,.86)', 1.5, 'rgba(255,183,77,.5)');
    FX.text(ctx, 'Three floors. One way up.', W / 2, 318, { size: 15, weight: 700, font: FONT, color: '#fff' });
    ['WASD move · mouse aim · Space / click fire', 'Q/E switch weapon: fists → extinguisher → gun', 'clear all hostiles to open the exit'].forEach((l, i) => FX.text(ctx, l, W / 2, 344 + i * 22, { size: 13, font: FONT, color: '#cfd8dc' }));
    ctx.globalAlpha = v.calm ? 1 : 0.7 + Math.sin(t * 4) * 0.3;
    FX.text(ctx, 'Press Enter to start', W / 2, 456, { size: 22, weight: 900, font: FONT, color: '#ffd54f', line: INK, width: 5 });
    ctx.globalAlpha = 1;
  }
  /** Mission result panel over the last frame. */
  function end(s) {
    const win = s.phase === 'win';
    ctx.fillStyle = win ? 'rgba(4,12,8,.6)' : 'rgba(16,2,4,.7)'; ctx.fillRect(0, 0, W, H);
    FX.box(ctx, 110, 150, W - 220, 170, 14); FX.ink(ctx, 'rgba(8,10,18,.95)', 2, win ? '#66bb6a' : '#ef5350');
    FX.text(ctx, win ? 'MISSION COMPLETE' : 'MISSION FAILED', W / 2, 204, { size: 32, weight: 900, font: FONT, color: win ? '#66bb6a' : '#ef5350', line: INK, width: 5 });
    FX.text(ctx, `Score ${s.score}`, W / 2, 246, { size: 20, weight: 700, font: FONT, color: '#eceff1' });
    FX.text(ctx, 'Enter — play again', W / 2, 286, { size: 15, weight: 700, color: '#ffe082' });
  }
  return { init, draw, title, end };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
