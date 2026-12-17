import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BUILDINGS, COINS, ISLE } from './sim.js';
const $ = id => document.getElementById(id), V = THREE.Vector3, R = Math.random;
const isCoarse = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
export const renderer = new THREE.WebGLRenderer({ antialias: !isCoarse, powerPreference: 'high-performance', alpha: false });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.6;
export const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xa9c8dd, 80, 900); scene.background = new THREE.Color();
export const cam = new THREE.PerspectiveCamera(70, 1, 0.5, 1500);
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(512,512), 0.35, 0.4, 0.9); composer.addPass(bloom); composer.addPass(new OutputPass());

function tex(size, draw, rx=1, ry=1) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx,ry); t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.colorSpace = THREE.SRGBColorSpace; return t; }
const grain = (base, n) => tex(128, g => { g.fillStyle = base; g.fillRect(0,0,128,128); for (let i = 0; i < 3000; i++) { g.fillStyle = i%2 ? '#ffffff18' : '#00000022'; g.fillRect(R()*128, R()*128, 2, 2); } }, n, n);
const std = (o) => new THREE.MeshStandardMaterial(typeof o === 'object' ? o : { color: o, roughness: 0.75 });
function mesh(geo, mat, x=0, y=0, z=0, parent=scene) { const m = new THREE.Mesh(geo, mat.isMaterial ? mat : std(mat)); m.position.set(x,y,z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }
const box = (w,h,d) => new THREE.BoxGeometry(w,h,d), cyl = (a,b,h,s=16) => new THREE.CylinderGeometry(a,b,h,s);
const glow = c => std({ color: 0x222222, emissive: c, emissiveIntensity: 0 });

// Himmel, Licht, Reflexionen
const sky = new Sky(); sky.scale.setScalar(1000); scene.add(sky);
const envScene = new THREE.Scene(), envSky = new THREE.Mesh(sky.geometry, sky.material); envSky.scale.setScalar(50); envScene.add(envSky);
const pmrem = new THREE.PMREMGenerator(renderer); let env, envAt = -1e9;
const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xbfdcff, 0x55483a, 1);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, far: 500 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target, hemi);

// Ozean mit Wellen
const wave = { uT: { value: 0 }, uA: { value: 0.2 } };
const water = std({ color: 0x0c4f6e, roughness: 0.12, metalness: 0.6 });
water.onBeforeCompile = s => { Object.assign(s.uniforms, wave); s.vertexShader = 'uniform float uT,uA;\n' + s.vertexShader
  .replace('#include <beginnormal_vertex>', 'float wa=position.x*0.09+uT, wb=position.y*0.13+uT*1.3; vec3 objectNormal=normalize(vec3(-cos(wa)*uA*0.5,-cos(wb)*uA*0.7,1.0));')
  .replace('#include <begin_vertex>', 'vec3 transformed=position+vec3(0.,0.,(sin(wa)+sin(wb))*uA);'); };
mesh(new THREE.PlaneGeometry(3000,3000,120,120), water, 0,-1.4,0).rotation.x = -Math.PI/2;

// Boden, Straßen
mesh(box(400,2,400), std({ map: grain('#8d8f86', 50) }), 0,-1,0);
mesh(box(130,2,16), std({ map: grain('#565b62', 6) }), 260,-1.03,0);
mesh(cyl(ISLE.r, ISLE.r+8, 2, 64), std({ map: grain('#e2c68a', 24) }), ISLE.x,-1,0);
mesh(cyl(60,60,0.1,64), std({ map: grain('#4c8a45', 20) }), ISLE.x,0,0);
const road = std({ map: grain('#33363b', 30), roughness: 0.9 }), paint = std(0xeeeadd);
for (let i = -5; i < 5; i++) { const o = i*40+20; mesh(box(9,0.1,400), road, o,0.02,0); mesh(box(400,0.1,9), road, 0,0.04,o); }
const inst = (geo, mat, pos) => { const m = new THREE.InstancedMesh(geo, mat, pos.length), o = new THREE.Object3D(); pos.forEach((p,i) => { o.position.set(...p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.receiveShadow = true; scene.add(m); };
const dashA = [], dashB = [], lamps = [];
for (let i = -5; i < 5; i++) for (let s = -198; s < 198; s += 8) { const o = i*40+20; if (Math.abs(((s % 40)+40) % 40 - 20) > 6) { dashA.push([o,0.1,s]); dashB.push([s,0.1,o]); } }
inst(box(0.25,0.02,3), paint, dashA); inst(box(3,0.02,0.25), paint, dashB);
for (let x = -180; x <= 180; x += 40) for (let z = -180; z <= 180; z += 40) lamps.push([x+5.5,3,z+5.5]);
inst(cyl(0.12,0.18,6,6), std(0x30343a), lamps);
const bulb = glow(0xffc878); inst(new THREE.SphereGeometry(0.45), bulb, lamps.map(([x,,z]) => [x,6.2,z]));

// Gebäude mit Fensterfassaden
const lit = tex(256, g => { g.fillStyle = '#000'; g.fillRect(0,0,256,256); for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) if (R() < 0.4) { g.fillStyle = R() < 0.8 ? '#ffd58a' : '#9fd8ff'; g.fillRect(x*32+6, y*32+6, 20, 22); } });
const facades = ['#7f98ad','#cdb795','#a85d50','#4d677f'].map(c => tex(256, g => { g.fillStyle = c; g.fillRect(0,0,256,256); for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { g.fillStyle = '#1d3346'; g.fillRect(x*32+6, y*32+6, 20, 22); g.fillStyle = '#ffffff30'; g.fillRect(x*32+6, y*32+6, 8, 22); } }));
const fronts = BUILDINGS.map((b,i) => { const map = facades[i%4].clone(), em = lit.clone(); for (const t of [map,em]) t.repeat.set(b.w/24, b.h/24);
  const m = std({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.25, metalness: 0.45 });
  mesh(box(b.w,b.h,b.d), m, b.x, b.h/2, b.z); mesh(box(b.w+0.8,0.8,b.d+0.8), 0x3d4148, b.x, b.h+0.4, b.z); return m; });

// Ampeln, Bäume, Wolken
const signal = [0xff2211, 0xffbb00, 0x22ff55].map(glow);
for (const x of [-25,25]) for (const z of [-25,25]) { mesh(cyl(0.1,0.1,4,6), 0x222222, x,2,z); mesh(box(0.5,1.5,0.5), 0x111111, x,4.6,z); signal.forEach((m,i) => mesh(new THREE.SphereGeometry(0.18), m, x,5.05-i*0.45,z+0.26)); }
const trees = [], leaf = std(0x2f7d43);
function tree(x,z,h) { const t = new THREE.Group(); t.position.set(x,0,z); scene.add(t); mesh(cyl(0.25,0.45,h,8), 0x7a5230, 0,h/2,0, t); for (let i = 0; i < 7; i++) { const f = mesh(new THREE.ConeGeometry(0.8,4,5), leaf, Math.cos(i*0.9)*1.6, h, Math.sin(i*0.9)*1.6, t); f.rotation.set(Math.sin(i*0.9)*1.9, 0, -Math.cos(i*0.9)*1.9); } trees.push(t); }
for (let i = 0; i < 40; i++) { const a = i*2.4, r = 62+i%5*5, z = Math.sin(a)*r; if (Math.abs(z) > 10) tree(ISLE.x+Math.cos(a)*r, z, 6+i%3); }
for (const x of [-12,12]) for (const z of [-12,-4,4,12]) tree(x, z, 4);
const puff = tex(128, g => { const r = g.createRadialGradient(64,64,0,64,64,64); r.addColorStop(0,'#fff'); r.addColorStop(1,'#fff0'); g.fillStyle = r; g.fillRect(0,0,128,128); });
const cloudMat = new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false });
const clouds = Array.from({ length: 70 }, () => { const s = new THREE.Sprite(cloudMat); s.position.set(R()*1200-600, 160+R()*60, R()*1200-600); s.scale.set(90+R()*80, 40, 1); scene.add(s); return s; });
export const coins = COINS.map(([x,z]) => mesh(new THREE.TorusGeometry(1,0.3,12,32), std({ color: 0xffd166, metalness: 1, roughness: 0.2, emissive: 0x664400 }), x,1.5,z));

// Regen
const drops = 5000, rp = new Float32Array(drops*6), rg = new THREE.BufferGeometry();
for (let i = 0; i < drops; i++) { const x = R()*80-40, y = R()*40, z = R()*80-40; rp.set([x,y,z,x,y+0.8,z], i*6); }
rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaaccee, transparent: true, opacity: 0.45 })); rain.frustumCulled = false; scene.add(rain);

// Ton (synthetisch)
let ac, engine, engGain, rainGain, noiseBuf;
function noise(freq, gain) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.frequency.value = freq; g.gain.value = gain; s.connect(f).connect(g).connect(ac.destination); s.start(); return [s,g]; }
addEventListener('click', () => { if (ac) return; ac = new AudioContext(); noiseBuf = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R()*2-1;
  rainGain = noise(1800, 0)[1]; engine = ac.createOscillator(); engine.type = 'sawtooth'; const f = ac.createBiquadFilter(); f.frequency.value = 350; engGain = ac.createGain(); engGain.gain.value = 0; engine.connect(f).connect(engGain).connect(ac.destination); engine.start(); });

// Qualität
let count = drops;
// Mobile devices start with a conservative preset; players can still change it manually.
if (isCoarse) $('q').value = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ? 'low' : 'medium';
function quality() { const [ratio, shadow, fx, n] = { low: [0.75,0,false,1000], medium: [1,1024,false,2500], high: [1.5,2048,true,4000], ultra: [2,4096,true,5000] }[$('q').value];
  const dprCap = isCoarse ? 1.5 : 2;
  const pr = Math.min(devicePixelRatio || 1, ratio, dprCap); renderer.setPixelRatio(pr); composer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth/innerHeight; cam.updateProjectionMatrix(); sun.castShadow = !!shadow; if (shadow) { sun.shadow.mapSize.set(shadow, shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  bloom.enabled = fx && !isCoarse; count = n; rg.setDrawRange(0, n*2); $('q').blur(); }
addEventListener('resize', quality); $('q').onchange = quality; quality();

let night = 0, flash = 0, frames = 0, since = 0;
const WEATHER = [['Sonnig',0,0,900],['Bewölkt',0.7,0,700],['Regen',0.85,0.5,450],['Gewitter',1,1,320],['Nebel',0.8,0,130]];
export function update(t, dt, focus) {
  const hour = $('time').value === 'auto' ? (Date.now()/25000 + 10) % 24 : +$('time').value;
  const wi = $('wx').value === 'auto' ? Math.floor((Math.abs(Math.sin(Math.floor(Date.now()/90000))) * 997) % 5) : +$('wx').value;
  const [name, over, wet, far] = WEATHER[wi];
  const a = (hour-6)/12*Math.PI, dir = new V(Math.cos(a), Math.sin(a), 0.35).normalize(), day = THREE.MathUtils.clamp(dir.y*4+0.2, 0, 1); night = 1-day;
  sky.material.uniforms.sunPosition.value.copy(dir); sky.material.uniforms.turbidity.value = 4 + over*12; sky.material.uniforms.rayleigh.value = 2;
  sun.position.copy(focus).addScaledVector(dir, 200); sun.target.position.copy(focus);
  sun.color.setHSL(0.09, 0.9, 0.6 + 0.35*Math.min(1, Math.max(0, dir.y*2))); sun.intensity = 3*day*(1-over*0.8);
  if (wi === 3 && R() < dt*0.15) { flash = 1; if (ac) { const [s,g] = noise(150, 1); g.gain.setTargetAtTime(0, ac.currentTime+0.3, 0.6); s.stop(ac.currentTime+3); } }
  flash = Math.max(0, flash - dt*4); hemi.intensity = 0.35 + 0.8*day + flash*5;
  scene.fog.color.set(0x0a1020).lerp(new THREE.Color(over ? 0x7d8994 : 0xa9c8dd), day); scene.fog.far = far; scene.background.copy(scene.fog.color); sky.visible = over < 0.5;
  if (t - envAt > (isCoarse ? 60000 : 15000)) { envAt = t; const old = env; sky.visible = true; env = pmrem.fromScene(envScene); scene.environment = env.texture; old?.dispose(); sky.visible = over < 0.5; }
  scene.environmentIntensity = 0.15 + 0.5*day;
  fronts.forEach(m => m.emissiveIntensity = night*1.2); bulb.emissiveIntensity = night*4;
  const phase = Math.floor(Date.now()/4000) % 4; signal.forEach((m,i) => m.emissiveIntensity = i === [0,1,2,1][phase] ? 3 : 0);
  road.roughness = wet ? 0.12 : 0.9; road.metalness = wet ? 0.5 : 0;
  wave.uT.value = t/900; wave.uA.value = 0.15 + wet*0.4;
  trees.forEach((tr,i) => tr.rotation.z = Math.sin(t/700+i)*(0.015 + wet*0.06));
  cloudMat.opacity = 0.25 + over*0.6; cloudMat.color.setScalar(0.15 + day*(1-over*0.5));
  clouds.forEach(c => { c.position.x += dt*(3 + wet*10); if (c.position.x > 600) c.position.x = -600; });
  rain.visible = wet > 0; rain.position.set(cam.position.x, 0, cam.position.z);
  if (wet) { for (let i = 0; i < count; i++) { const k = i*6+1; let y = rp[k] - dt*35; if (y < 0) y += 40; rp[k] = y; rp[k+3] = y+0.8; } rg.attributes.position.needsUpdate = true; }
  if (ac) rainGain.gain.value = wet*0.15;
  frames++; if (t - since > 1000) { $('fps').textContent = `${frames} FPS, ${Math.floor(hour)} Uhr, ${name}`; frames = 0; since = t; }
}
export const render = () => {
  if (bloom.enabled) composer.render();
  else renderer.render(scene, cam);
};

const ease = (o, key, v, k) => o[key] += (v - o[key]) * k;
const turnTo = (o, v, k) => o.rotation.y += Math.atan2(Math.sin(v - o.rotation.y), Math.cos(v - o.rotation.y)) * k;
export function avatar(p, mine) {
  const man = new THREE.Group(), car = new THREE.Group(), body = new THREE.Group(), shell = new THREE.Group(); scene.add(man, car); man.add(body); car.add(shell);
  const col = mine ? 0xc1121f : 0x1d5fa8, shirt = std(col), skin = std(0xe8b48c), jeans = std(0x26324a);
  const limb = (r, len, mat, parent) => mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat, 0, -len/2-r/2, 0, parent);
  const joint = (x,y,parent) => { const g = new THREE.Group(); g.position.set(x,y,0); parent.add(g); return g; };
  mesh(new THREE.CapsuleGeometry(0.36,0.55,6,12), shirt, 0,1.45,0, body).scale.z = 0.7;
  const head = joint(0,2.22,body); mesh(new THREE.SphereGeometry(0.28,20,16), skin, 0,0,0, head); mesh(new THREE.SphereGeometry(0.3,20,10,0,7,0,1.4), 0x3b2314, 0,0.02,-0.03, head);
  const legs = [-0.2,0.2].map(x => { const hip = joint(x,1,body); limb(0.16,0.3,jeans,hip); const knee = joint(0,-0.5,hip); limb(0.13,0.32,jeans,knee); mesh(box(0.26,0.14,0.45), 0x151515, 0,-0.46,0.08, knee); return [hip,knee]; });
  const arms = [-0.5,0.5].map(x => { const sh = joint(x,1.75,body); limb(0.11,0.3,shirt,sh); const el = joint(0,-0.42,sh); limb(0.09,0.3,skin,el); return [sh,el]; });
  const lack = new THREE.MeshPhysicalMaterial({ color: col, metalness: 0.6, roughness: 0.3, clearcoat: 1 }), glass = std({ color: 0x0b1620, metalness: 0.9, roughness: 0.05 });
  const side = (pts, width, mat) => { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q))); const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 }); g.rotateY(-Math.PI/2); g.translate(width/2,0,0); mesh(g, mat, 0,0,0, shell); };
  side([[-2.2,0.55],[2.2,0.55],[2.3,0.95],[1.1,1.25],[-2.2,1.35]], 2.05, lack);
  side([[-1.6,1.3],[1,1.3],[0.2,1.95],[-1.1,1.98]], 1.75, glass);
  mesh(box(1.7,0.1,1.2), lack, 0,2.08,-0.5, shell);
  const head_ = glow(0xfff2cc), tail = glow(0xff1100), back = glow(0xffffff);
  for (const x of [-0.75,0.75]) { mesh(box(0.45,0.18,0.1), head_, x,0.92,2.4, shell); mesh(box(0.45,0.18,0.1), tail, x,1.1,-2.34, shell); mesh(box(0.2,0.12,0.1), back, x*0.55,0.85,-2.34, shell); }
  const wheels = []; for (const z of [1.5,-1.5]) for (const x of [-1.15,1.15]) { const hub = joint(x,0.55,car); hub.position.z = z; const spin = joint(0,0,hub); mesh(cyl(0.55,0.55,0.4,24), 0x0d0d0d, 0,0,0, spin).rotation.z = Math.PI/2; const rim = std({ color: 0xc8ccd2, metalness: 1, roughness: 0.25 }); for (const r of [0,1.05,2.1]) mesh(box(0.43,0.7,0.1), rim, 0,0,0, spin).rotation.x = r; wheels.push({ hub, spin, front: z > 0 }); }
  let beam; if (mine) { beam = new THREE.SpotLight(0xfff2cc, 0, 70, 0.55, 0.5, 1); beam.position.set(0,1,2.4); beam.target.position.set(0,0,14); car.add(beam, beam.target); }
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(256, g => { g.font = '32px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(p.name,128,140); }) })); tag.scale.set(5,5,1); tag.position.y = 3.1; man.add(tag);
  car.position.set(p.car.x,0,p.car.z); man.position.set(p.x,p.y,p.z);
  let pace = 0, step = 0, acc = 0, last = p.car.speed, px = p.x, pz = p.z, steer = 0;
  function animate(s, dt, t, hide) {
    const k = 1 - Math.exp(-12*dt), c = s.car;
    pace += (Math.min(16, Math.hypot(s.x-px, s.z-pz)/Math.max(dt,0.001)) - pace)*k*0.5; px = s.x; pz = s.z;
    man.position.lerp(new V(s.x,s.y,s.z), k); turnTo(man, s.yaw, k); man.visible = !s.inCar && !hide;
    const swim = s.y < -0.5, air = s.y > 0.15, amp = Math.min(1, pace/9); step += dt*(swim ? 4 : 2 + pace*0.8);
    ease(body.rotation, 'x', swim ? 1.3 : amp*0.2, k); body.position.y = swim ? 0 : Math.abs(Math.sin(step))*amp*0.12 + Math.sin(t/600)*0.015;
    legs.forEach(([hip,knee],i) => { const q = step + i*Math.PI; ease(hip.rotation, 'x', air ? -0.6 : swim ? Math.sin(q*2)*0.4 : Math.sin(q)*amp, k); ease(knee.rotation, 'x', air ? 1.2 : swim ? 0.2 : Math.max(0, -Math.cos(q))*amp*1.5, k); });
    arms.forEach(([sh,el],i) => { const q = step + i*Math.PI; ease(sh.rotation, 'x', swim ? -1.6 + Math.sin(q)*1.4 : air ? -2.2 : -Math.sin(q)*amp*0.9, k); ease(el.rotation, 'x', -amp*1.1 - 0.1, k); });
    head.rotation.y = Math.sin(t/1900)*0.35*(1-amp);
    const dy = Math.atan2(Math.sin(c.yaw - car.rotation.y), Math.cos(c.yaw - car.rotation.y));
    car.position.lerp(new V(c.x,0,c.z), k); turnTo(car, c.yaw, k); car.visible = !(hide && s.inCar);
    acc += ((c.speed - last)/Math.max(dt,0.001) - acc)*0.1; last = c.speed; steer += (THREE.MathUtils.clamp(dy*3, -0.5, 0.5) - steer)*k;
    ease(shell.rotation, 'x', THREE.MathUtils.clamp(-acc*0.002, -0.05, 0.07), k); ease(shell.rotation, 'z', steer*Math.abs(c.speed)*0.003, k);
    wheels.forEach(w => { w.spin.rotation.x += c.speed*dt/0.55; if (w.front) w.hub.rotation.y = steer; });
    head_.emissiveIntensity = s.inCar ? 0.5 + night*4 : 0; tail.emissiveIntensity = acc < -8 ? 5 : s.inCar ? night : 0; back.emissiveIntensity = c.speed < -0.5 ? 3 : 0;
    if (mine) { beam.intensity = s.inCar ? night*200 : 0; if (ac) { engine.frequency.value = 45 + Math.abs(c.speed)*3.5; engGain.gain.value = s.inCar ? 0.06 : 0; } }
  }
  return { man, car, animate };
}
