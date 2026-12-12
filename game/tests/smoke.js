'use strict';
global.DATA = require('../js/data.js');
const D = global.DATA;
const SIM = require('../js/sim.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const s=SIM.create();
ok(s.phase==='title','title');
SIM.start(s);ok(s.phase==='play','start');
ok(s.s.enemies.length===D.LEVELS[0].spawns.length,'all level-1 hostiles spawned');
ok(s.s.level.name.includes('LEVEL 1'),'level 1 loaded');
const NOP={up:false,down:false,left:false,right:false,fire:false,mouseFire:false,weaponKey:false,aimX:320,aimY:100};
function nearestEnemy(st){const p=st.player;let b=null,bd=1e9;for(const e of st.enemies){if(e.dead)continue;const d=Math.hypot(e.x-p.x,e.y-p.y);if(d<bd){bd=d;b=e;}}return b;}
// movement
const x0=s.s.player.x;
for(let i=0;i<60;i++)SIM.step(s,{...NOP,right:true},1/60);
ok(s.s.player.x>x0,'player moves right');
// weapon cycle
const w0=s.s.player.weapon;
SIM.step(s,{...NOP,weaponKey:true},1/60);
ok(s.s.player.weapon!==w0,'weapon switches');
// gun ammo decreases when firing gun
s.s.player.weapon='gun';const a0=s.s.player.ammo;
for(let i=0;i<60;i++)SIM.step(s,{...NOP,fire:true,aimX:s.s.player.x+100,aimY:s.s.player.y},1/60);
ok(s.s.player.ammo<a0,'gun consumes ammo');
// keep player alive through the firefight
s.s.player.hp=100000;s.s.player.iframes=0;s.s.player.weapon='gun';s.s.player.ammo=999;
// force kill via bullets: set hp 1 and shoot
s.s.enemies.forEach(e=>{e.hp=1;e.dead=false;});
for(let i=0;i<900&&s.s.enemies.some(e=>!e.dead);i++){
  const t=nearestEnemy(s.s);
  // if a pillar blocks line-of-fire, close distance like a player would
  if(i%90===89&&t){s.s.player.x=t.x-40;s.s.player.y=t.y;}
  SIM.step(s,{...NOP,fire:true,aimX:t?t.x:320,aimY:t?t.y:240},1/60);
}
ok(s.s.enemies.every(e=>e.dead),'all hostiles killable');
ok(s.s.exitOpen,'exit opens when area clear');
// reach exit -> level 2
const ex=s.s.level.exit;
s.s.player.x=ex[0];s.s.player.y=ex[1];
SIM.step(s,NOP,1/60);
ok(s.level===1&&s.s.level.name.includes('LEVEL 2'),'exit advances to level 2');
ok(s.score>0,'score accumulated');
// enemy bullets can hurt player
s2: {
  const s2=SIM.create();SIM.start(s2);
  s2.s.player.iframes=0;
  s2.s.bullets.push({x:s2.s.player.x,y:s2.s.player.y,vx:0,vy:0,life:1,dmg:50,friendly:false});
  SIM.step(s2,NOP,1/60);
  ok(s2.s.player.hp<100,'enemy bullet damages player');
}
// player death -> lose
const s3=SIM.create();SIM.start(s3);
s3.s.player.iframes=0;
for(let i=0;i<3000&&s3.phase==='play';i++){
  s3.s.enemies=s3.s.enemies.filter(e=>!e.dead);
  s3.s.enemies.push({type:'heavy',x:s3.s.player.x,y:s3.s.player.y-5,hp:9999,maxHp:9999,fireCd:0,hitT:0,dead:false,strafe:1});
  SIM.step(s3,NOP,1/60);
}
ok(s3.phase==='lose','lethal damage -> lose');
// full campaign -> win
const s4=SIM.create();SIM.start(s4);
for(let L=0;L<3;L++){
  s4.s.enemies.forEach(e=>{e.hp=1;});
  s4.s.player.hp=100000;s4.s.player.iframes=0;s4.s.player.weapon='gun';s4.s.player.ammo=9999;
  for(let i=0;i<3000&&s4.s.enemies.some(e=>!e.dead)&&s4.phase==='play';i++){
    const t=nearestEnemy(s4.s);
    if(i%90===89&&t){s4.s.player.x=t.x-40;s4.s.player.y=t.y;}
    SIM.step(s4,{...NOP,fire:true,aimX:t?t.x:320,aimY:t?t.y:240},1/60);
  }
  const ex=s4.s.level.exit;s4.s.player.x=ex[0];s4.s.player.y=ex[1];
  for(let i=0;i<30&&s4.phase==='play';i++)SIM.step(s4,NOP,1/60);
}
ok(s4.phase==='win','all 3 levels -> win');
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
