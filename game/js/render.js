'use strict';
const RENDER = (() => {
  const D = DATA, W = D.WORLD.w, H = D.WORLD.h;
  let ctx;
  function init(cv) { ctx = cv.getContext('2d'); }
  function draw(s, dt) {
    const st = s.s;
    // office-tower night floor
    ctx.fillStyle = '#1a1d24'; ctx.fillRect(0, 0, W, H);
    // floor grid
    ctx.strokeStyle = '#252a35'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    if (st) {
      const shx = st.shake ? (Math.random() - 0.5) * st.shake : 0;
      const shy = st.shake ? (Math.random() - 0.5) * st.shake : 0;
      ctx.save(); ctx.translate(shx, shy);
      // walls
      for (const w of st.level.walls) {
        ctx.fillStyle = '#3e4a5c'; ctx.fillRect(w[0], w[1], w[2], w[3]);
        ctx.strokeStyle = '#5a6b80'; ctx.strokeRect(w[0] + 0.5, w[1] + 0.5, w[2] - 1, w[3] - 1);
      }
      // exit marker
      const ex = st.level.exit;
      if (st.exitOpen) {
        ctx.fillStyle = '#66bb6a'; ctx.beginPath(); ctx.arc(ex[0], ex[1], 22 + Math.sin(performance.now() / 200) * 3, 0, 7); ctx.fill();
        ctx.fillStyle = '#0a1a0a'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
        ctx.fillText('EXIT', ex[0], ex[1] + 4);
      } else {
        ctx.strokeStyle = '#455a64'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(ex[0], ex[1], 20, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#546e7a'; ctx.font = '10px monospace'; ctx.textAlign = 'center';
        ctx.fillText('LOCKED', ex[0], ex[1] + 4);
      }
      // bullets
      for (const b of st.bullets) {
        ctx.strokeStyle = b.friendly ? '#ffd54f' : '#ef5350'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); ctx.stroke();
      }
      // enemies
      for (const e of st.enemies) {
        if (e.dead) continue;
        const t = D.ENEMIES[e.type];
        const blink = e.hitT > 0 && Math.floor(e.hitT * 15) % 2 === 0;
        // low-poly feel: chunky circle + direction tick
        ctx.fillStyle = blink ? '#fff' : t.color;
        ctx.beginPath(); ctx.arc(e.x, e.y, t.r, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
        // hp pip
        ctx.fillStyle = '#000'; ctx.fillRect(e.x - 10, e.y - t.r - 8, 20, 3);
        ctx.fillStyle = e.hp / e.maxHp > 0.4 ? '#66bb6a' : '#ef5350';
        ctx.fillRect(e.x - 10, e.y - t.r - 8, 20 * (e.hp / e.maxHp), 3);
      }
      // player (Mercer — tan tank silhouette)
      const p = st.player;
      if (!p.dead) {
        const blink = p.iframes > 0 && Math.floor(p.iframes * 15) % 2 === 0;
        ctx.fillStyle = blink ? '#fff' : '#ffcc80';
        ctx.beginPath(); ctx.arc(p.x, p.y, D.PLAYER.radius, 0, 7); ctx.fill();
        ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2; ctx.stroke();
        // aim line
        const a = Math.atan2(p.aimY - p.y, p.aimX - p.x);
        ctx.strokeStyle = 'rgba(255,213,79,0.4)'; ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 14);
        ctx.lineTo(p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40); ctx.stroke(); ctx.setLineDash([]);
      }
      // particles
      for (const pt of st.parts) {
        ctx.globalAlpha = Math.max(0, pt.t * 2); ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      hud(s);
      if (s.msg && s.msgT > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, H - 46, W, 30);
        ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
        ctx.fillText(s.msg, W / 2, H - 26);
      }
    }
  }
  function hud(s) {
    const st = s.s, p = st.player;
    ctx.fillStyle = 'rgba(10,10,16,0.75)'; ctx.fillRect(0, 0, W, 40);
    ctx.fillStyle = '#eceff1'; ctx.font = '11px monospace'; ctx.textAlign = 'left';
    ctx.fillText(st.level.name, 10, 16);
    ctx.fillText(`SCORE ${s.score}`, 10, 31);
    // hp
    ctx.fillStyle = '#263238'; ctx.fillRect(200, 10, 140, 10);
    ctx.fillStyle = p.hp > 30 ? '#66bb6a' : '#ef5350';
    ctx.fillRect(200, 10, 140 * (p.hp / D.PLAYER.maxHp), 10);
    ctx.fillStyle = '#b0bec5'; ctx.fillText('HP', 348, 19);
    // weapon + ammo
    ctx.fillStyle = '#ffd54f'; ctx.fillText(`WPN ${p.weapon.toUpperCase()}  AMMO ${p.weapon === 'gun' ? p.ammo : '—'}`, 480, 19);
    // enemies remaining
    const left = st.enemies.filter(e => !e.dead).length;
    ctx.fillStyle = '#ef5350'; ctx.fillText(`HOSTILES ${left}`, 480, 33);
    // level pips (3 ROM levels)
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < s.level ? '#66bb6a' : i === s.level ? '#ffd54f' : '#37474f';
      ctx.fillRect(560 + i * 20, 12, 14, 8);
    }
  }
  return { init, draw };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
