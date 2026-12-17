import * as THREE from 'three';
import { COINS, ISLE } from './sim.js';
const $ = id => document.getElementById(id);
import { renderer, scene, cam, coins, avatar, update, render } from './gfx.js';
let prev = 0, pitch = 0;
const views = new Map(), keys = {};
let ws, myId, me, look = 0, first = false, drag = false;
let joyX = 0, joyY = 0, joyPointer = null, cameraPointer = null, lastPointer = null;
const coarse = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const send = m => ws?.readyState === 1 && ws.send(JSON.stringify(m));
const log = text => { const d = document.createElement('div'); d.textContent = text; $('log').append(d); while ($('log').children.length > 6) $('log').firstChild.remove(); };

$('play').onclick = () => {
  let token = Math.random().toString(36).slice(2) + Date.now().toString(36);
  try { token = localStorage.token ||= token; } catch {}
  $('play').blur();
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = () => send({ t:'join', token, name: $('name').value, room: $('room').value.trim() });
  ws.onclose = () => { $('menu').style.display = ''; log('Verbindung getrennt. Klicke auf Spielen.'); };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'welcome') { myId = m.id; $('menu').style.display = 'none'; views.forEach(v => scene.remove(v.man, v.car)); views.clear(); }
    if (m.t === 'chat') { log(`${m.from}: ${m.msg}`); }
    if (m.t === 'error') alert(m.msg);
    if (m.t !== 'state') return;
    for (const p of m.players) { if (!views.has(p.id)) views.set(p.id, avatar(p, p.id === myId)); views.get(p.id).s = p; }
    for (const [id,v] of views) if (!m.players.some(p => p.id === id)) { scene.remove(v.man, v.car); views.delete(id); }
    const was = me?.inCar; me = views.get(myId)?.s;
    if (was !== undefined && was !== me.inCar) look = was ? me.car.yaw + look : 0;
    $('list').innerText = 'Spieler\n' + m.players.map(p => p.name).join('\n');
  };
};

addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') { if (e.target.id === 'msg' && e.key === 'Enter') { if (e.target.value) send({ t:'chat', msg: e.target.value }); e.target.value = ''; e.target.blur(); } return; }
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyE') { send({ t:'act', a:'use' }); }
  if (e.code === 'KeyR') send({ t:'act', a:'repair' });
  if (e.code === 'KeyV') first = !first;
  if (e.code === 'Enter') { e.preventDefault(); $('msg').focus(); }
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; resetStick(); });
// Desktop mouse-look and mobile right-side swipe camera.
renderer.domElement.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') {
    if (e.clientX > innerWidth * 0.38) { cameraPointer = e.pointerId; lastPointer = { x:e.clientX, y:e.clientY }; }
  } else { drag = true; lastPointer = { x:e.clientX, y:e.clientY }; }
});
addEventListener('pointerup', e => {
  if (e.pointerId === cameraPointer) { cameraPointer = null; lastPointer = null; }
  drag = false;
});
addEventListener('pointercancel', e => { if (e.pointerId === cameraPointer) cameraPointer = null; drag = false; });
addEventListener('pointermove', e => {
  const active = (e.pointerType === 'touch' && e.pointerId === cameraPointer) || (e.pointerType !== 'touch' && drag);
  if (!active || !lastPointer) return;
  const dx = e.clientX - lastPointer.x, dy = e.clientY - lastPointer.y;
  lastPointer = { x:e.clientX, y:e.clientY };
  const k = $('sens').value * (e.pointerType === 'touch' ? 0.003 : 0.001);
  look -= dx*k; pitch = clamp(pitch + dy*k*0.4, -0.3, 0.8);
});

// Virtual joystick: forward is negative screen Y.
const stick = $('stickBase'), knob = $('stickKnob');
function updateStick(e) {
  const r = stick.getBoundingClientRect(), cx = r.left+r.width/2, cy = r.top+r.height/2;
  const max = r.width*0.34, dx = e.clientX-cx, dy = e.clientY-cy, len = Math.hypot(dx,dy), scale = len > max ? max/len : 1;
  joyX = clamp(dx*scale/max,-1,1); joyY = clamp(-dy*scale/max,-1,1);
  knob.style.transform = `translate(${dx*scale}px,${dy*scale}px)`;
}
function resetStick(){ joyPointer=null; joyX=joyY=0; knob.style.transform='translate(0,0)'; }
stick.addEventListener('pointerdown', e => { e.preventDefault(); joyPointer=e.pointerId; stick.setPointerCapture(e.pointerId); updateStick(e); });
stick.addEventListener('pointermove', e => { if(e.pointerId===joyPointer) updateStick(e); });
stick.addEventListener('pointerup', e => { if(e.pointerId===joyPointer) resetStick(); });
stick.addEventListener('pointercancel', resetStick);

// Action buttons share the same input model as keyboard controls.
document.querySelectorAll('[data-action]').forEach(btn => {
  const action = btn.dataset.action;
  const down = e => {
    e.preventDefault();
    if (btn.setPointerCapture) btn.setPointerCapture(e.pointerId);
    if (action === 'gas') { keys.KeyW = true; keys.ShiftLeft = true; }
    if (action === 'brake') { if (me?.inCar) keys.KeyS = true; else keys.Space = true; }
    if (action === 'use') send({t:'act',a:'use'});
    if (action === 'repair') send({t:'act',a:'repair'});
    if (action === 'first') first = !first;
    if (action === 'camera') { look += Math.PI/2; }
  };
  const up = () => { if(action==='gas') { keys.KeyW=false; keys.ShiftLeft=false; } if(action==='brake') { keys.KeyS=false; keys.Space=false; } };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('contextmenu', e=>e.preventDefault());
});

setInterval(() => {
  const f = clamp((!!keys.KeyW - !!keys.KeyS) + joyY,-1,1);
  const side = clamp((!!keys.KeyA - !!keys.KeyD) + joyX,-1,1);
  send({ t:'in', f, s:side, run:!!keys.ShiftLeft, jump:!!keys.Space, cam:look });
}, 33);
const map = $('map').getContext('2d'), mx = x => (x+220)*0.22, mz = z => (z+220)*0.22;

renderer.setAnimationLoop(t => {
  if (document.hidden) return;
  coins.forEach((c,i) => { c.rotation.y = t/500; c.visible = !me?.got.includes(i); });
  const dt = Math.min(0.05, (t - prev)/1000); prev = t;
  for (const v of views.values()) if (v.s) v.animate(v.s, dt, t, first && v.s === me);
  if (me) {
    const gasButton = document.querySelector('[data-action="gas"]'), brakeButton = document.querySelector('[data-action="brake"]');
    if (gasButton) gasButton.textContent = me.inCar ? 'GAS' : 'SPRINT';
    if (brakeButton) brakeButton.textContent = me.inCar ? 'BREMS' : 'SPRING';
    const v = views.get(myId), pos = (me.inCar ? v.car : v.man).position;
    const a = me.inCar ? me.yaw + look : look, fx = Math.sin(a), fz = Math.cos(a), dist = first ? 0 : me.inCar ? 12 : 8;
    const want = new THREE.Vector3(pos.x - fx*dist, pos.y + (first ? 2.2 : Math.max(1, dist*(0.45+pitch))), pos.z - fz*dist);
    cam.position.lerp(want, first ? 1 : 1 - Math.exp(-10*dt));
    cam.lookAt(pos.x + fx*(first ? 10 : 0), pos.y + 2, pos.z + fz*(first ? 10 : 0));
    $('hud').innerText = `${me.money} € (${me.got.length}/${COINS.length} Schätze)\n` + (me.inCar ? `${Math.round(Math.abs(me.car.speed)*3.6)} km/h, Zustand ${Math.round(me.car.hp)} %` : 'E am eigenen Auto: einsteigen');
    map.fillStyle = '#1f7a9c'; map.fillRect(0,0,160,110);
    map.fillStyle = '#9aa'; map.fillRect(mx(-200),mz(-200),88,88); map.fillRect(mx(200),mz(-8),27,4);
    map.fillStyle = '#e8cf94'; map.beginPath(); map.arc(mx(ISLE.x),mz(0),ISLE.r*0.22,0,7); map.fill();
    for (const w of views.values()) { map.fillStyle = w.s === me ? '#e63946' : '#fff'; map.fillRect(mx(w.s.x)-2, mz(w.s.z)-2, 4, 4); }
  }
  update(t, dt, me ? views.get(myId).man.position.clone().set(me.x, 0, me.z) : new THREE.Vector3());
  render();
});
