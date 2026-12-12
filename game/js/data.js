'use strict';
// Docs describe: third-person shooter as John Mercer, movie-inspired
// levels, per-level ROM structure. No gameplay data survives —
const DATA = (() => {
  const WORLD = { w: 640, h: 480 };
  const PLAYER = {
    x: 60, y: 240, speed: 150, radius: 11,
    hp: 100, maxHp: 100,
    weapon: 'fists', weapons: { fists: { dmg: 12, rate: 3.5, range: 34 }, extinguisher: { dmg: 8, rate: 4, range: 60 }, gun: { dmg: 34, rate: 6, range: 300, ammo: true } },
    ammo: 24, score: 0,
  };
  const ENEMIES = {
    thug:   { hp: 30, speed: 70, dmg: 8,  score: 100, color: '#8d6e63', r: 10 },
    heavy:  { hp: 70, speed: 45, dmg: 14, score: 250, color: '#546e7a', r: 13 },
    terrorist: { hp: 45, speed: 85, dmg: 10, score: 150, color: '#c62828', r: 11 },
  };
  // Three levels mirroring the three ROM files. Layouts: rects of walls
  // (x,y,w,h) + spawn points + exit.
  const LEVELS = [
    { name: 'LEVEL 1 — LOBBY', sub: 'FLOOR 1',
      walls: [[180,60,28,28],[180,392,28,28],[432,60,28,28],[432,392,28,28],[296,220,48,40]],
      spawns: [[500,120],[480,400],[350,420],[540,200],[280,120],[520,320]],
      exit: [600, 240], types: ['thug','thug','terrorist'] },
    { name: 'LEVEL 2 — CORRIDOR', sub: 'FLOOR 2',
      walls: [[120,60,24,180],[120,300,24,120],[330,0,24,160],[330,340,24,120],[500,140,24,200]],
      spawns: [[400,80],[540,380],[240,420],[200,240],[560,120],[360,300]],
      exit: [610, 60], types: ['thug','heavy','terrorist'] },
    { name: 'LEVEL 3 — ROOF', sub: 'FLOOR 3',
      walls: [[200,100,90,24],[350,100,90,24],[200,340,90,24],[350,340,90,24],[275,210,90,24]],
      spawns: [[500,100],[540,380],[120,380],[100,100],[300,400],[450,240],[240,240]],
      exit: [610, 240], types: ['heavy','terrorist','terrorist'] },
  ];
  return { WORLD, PLAYER, ENEMIES, LEVELS };
})();
if (typeof module !== 'undefined') module.exports = DATA;
