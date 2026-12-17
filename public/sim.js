// Welt + Physik. Läuft autoritativ auf dem Server; der Client nutzt nur die Weltdaten.
const rnd = i => Math.abs(Math.sin(i * 91.7) * 4375.5) % 1;
export const ISLE = { x: 400, z: 0, r: 90 };
export const BUILDINGS = [];
for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
  if (Math.abs(i) + Math.abs(j) < 2) continue; // Zentralplatz
  const n = i * 13 + j + 99;
  BUILDINGS.push({ x: i*40, z: j*40, w: 24, d: 24, h: 10 + rnd(n) ** 2 * (90 - 8*Math.hypot(i,j)) });
}
for (const [x,z] of [[380,-35],[405,-45],[432,-25],[385,40],[420,42]]) BUILDINGS.push({ x, z, w: 10, d: 10, h: 6 });
export const COINS = [[60,20],[-100,60],[20,-140],[180,180],[-180,-180],[260,0],[400,0],[460,10],[400,-75],[-60,100]];
export const isLand = (x,z) => (Math.abs(x) <= 200 && Math.abs(z) <= 200) || (x > 200 && x < 320 && Math.abs(z) <= 8) || Math.hypot(x-ISLE.x, z-ISLE.z) <= ISLE.r;
const hit = (x,z,r) => BUILDINGS.some(b => Math.abs(x-b.x) < b.w/2+r && Math.abs(z-b.z) < b.d/2+r);
export const newPlayer = () => ({ x:0, y:0, z:0, vy:0, yaw:0, inCar:false, money:0, got:[], car:{ x:8, z:10, yaw:0, speed:0, hp:100 } });

export function step(p, k, dt) {
  const c = p.car;
  if (p.inCar) {
    const max = 45 * (0.4 + 0.6 * c.hp / 100);
    if (k.f > 0) c.speed += 18*dt;
    else if (k.f < 0) c.speed -= (c.speed > 0 ? 40 : 10)*dt;
    else c.speed *= 1 - 0.5*dt;
    if (k.jump) c.speed *= 1 - 3*dt; // Handbremse
    c.speed = Math.max(-12, Math.min(max, c.speed));
    c.yaw += k.s * 2 * dt * Math.max(-1, Math.min(1, c.speed/12));
    const x = c.x + Math.sin(c.yaw)*c.speed*dt, z = c.z + Math.cos(c.yaw)*c.speed*dt;
    if (hit(x,z,2)) { c.hp = Math.max(0, c.hp - Math.abs(c.speed)*0.6); c.speed *= -0.3; }
    else if (!isLand(x,z)) c.speed = 0; // Leitplanke am Ufer
    else { c.x = x; c.z = z; }
    Object.assign(p, { x:c.x, y:0, z:c.z, yaw:c.yaw });
  } else {
    c.speed = 0;
    const swim = !isLand(p.x,p.z);
    let vx = Math.sin(k.cam)*k.f + Math.cos(k.cam)*k.s, vz = Math.cos(k.cam)*k.f - Math.sin(k.cam)*k.s;
    const len = Math.hypot(vx,vz);
    if (len) {
      const v = (swim ? 5 : k.run ? 14 : 7) / len; vx *= v; vz *= v;
      if (!hit(p.x+vx*dt, p.z, 0.6)) p.x += vx*dt;
      if (!hit(p.x, p.z+vz*dt, 0.6)) p.z += vz*dt;
      p.yaw = Math.atan2(vx,vz);
    }
    if (swim) { p.y = -1.3; p.vy = 0; }
    else { if (k.jump && p.y <= 0) p.vy = 8; p.vy -= 22*dt; p.y = Math.max(0, p.y + p.vy*dt); if (!p.y) p.vy = 0; }
  }
  COINS.forEach(([x,z], i) => { if (!p.got.includes(i) && Math.hypot(p.x-x, p.z-z) < 3) { p.got.push(i); p.money += 100; } });
}

export function act(p, a) {
  const c = p.car;
  if (a === 'repair' && p.inCar && Math.abs(c.speed) < 1) c.hp = 100;
  if (a !== 'use') return;
  if (p.inCar) {
    const x = c.x + Math.cos(c.yaw)*3, z = c.z - Math.sin(c.yaw)*3;
    p.inCar = false; c.speed = 0;
    if (!hit(x,z,0.6)) { p.x = x; p.z = z; }
  } else if (Math.hypot(p.x-c.x, p.z-c.z) < 5) p.inCar = true;
}
