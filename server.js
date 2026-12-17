import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { newPlayer, step, act } from './public/sim.js';

const root = import.meta.dirname, PORT = process.env.PORT || 3000;
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.webmanifest':'application/manifest+json; charset=utf-8', '.svg':'image/svg+xml' };
const server = http.createServer((req, res) => {
  let url = req.url.split('?')[0]; if (url === '/') url = '/index.html';
  const vendor = url.startsWith('/vendor/'), addon = url.startsWith('/addons/');
  const base = path.join(root, vendor ? 'node_modules/three/build' : addon ? 'node_modules/three/examples/jsm' : 'public');
  const file = path.join(base, path.normalize(vendor || addon ? url.slice(7) : url));
  if (!file.startsWith(base + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(data));
});

const saveFile = path.join(root, 'save.json');
let saves = {};
try { saves = JSON.parse(fs.readFileSync(saveFile)); } catch (e) { if (e.code !== 'ENOENT') { console.error('save.json defekt:', e.message); process.exit(1); } }
const persist = () => { fs.writeFileSync(saveFile + '.tmp', JSON.stringify(saves)); fs.renameSync(saveFile + '.tmp', saveFile); };

const clients = new Map();
const send = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
const toRoom = (room, m) => { for (const [ws, c] of clients) if (c.room === room) send(ws, m); };
const axis = v => Math.max(-1, Math.min(1, Number(v) || 0));
let nextId = 1;

new WebSocketServer({ server, maxPayload: 2048 }).on('connection', ws => {
  ws.on('error', console.error);
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m) return;
    let c = clients.get(ws);
    if (!c) {
      if (m.t !== 'join' || !/^[a-z0-9]{10,40}$/.test(m.token)) return;
      if ([...clients.values()].some(o => o.token === m.token)) return send(ws, { t:'error', msg:'Spielstand ist schon in einem anderen Tab aktiv.' });
      c = { id: nextId++, token: m.token, name: String(m.name || 'Gast').slice(0,16), room: String(m.room || 'public').slice(0,24), keys: { f:0, s:0, cam:0 }, p: saves[m.token] || newPlayer() };
      saves[c.token] = c.p; clients.set(ws, c);
      send(ws, { t:'welcome', id: c.id });
      toRoom(c.room, { t:'chat', from:'Server', msg: c.name + ' ist beigetreten' });
    } else if (m.t === 'in') c.keys = { f: axis(m.f), s: axis(m.s), run: !!m.run, jump: !!m.jump, cam: Number(m.cam) || 0 };
    else if (m.t === 'act') act(c.p, m.a);
    else if (m.t === 'chat') toRoom(c.room, { t:'chat', from: c.name, msg: String(m.msg).slice(0,200) });
  });
  ws.on('close', () => { const c = clients.get(ws); if (!c) return; clients.delete(ws); persist(); toRoom(c.room, { t:'chat', from:'Server', msg: c.name + ' ist gegangen' }); });
});

setInterval(() => {
  const rooms = {};
  for (const c of clients.values()) {
    step(c.p, c.keys, 1/30);
    (rooms[c.room] ||= []).push({ id: c.id, name: c.name, ...c.p });
  }
  for (const r in rooms) toRoom(r, { t:'state', players: rooms[r] });
}, 1000/30);
setInterval(persist, 5000);
server.listen(PORT, () => console.log(`Inselstadt läuft: http://localhost:${PORT}`));
