const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 8080;
const server = http.createServer((req, res) => {
  if (req.url === '/' || req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  res.writeHead(404);
  res.end('Not found');
});
const wss = new WebSocketServer({ server, maxPayload: 4096 });
const rooms = new Map(); // code -> { members, history, state }

const current = s => s && {
  playing: s.playing, rate: s.rate,
  time: s.time + (s.playing ? (Date.now() - s.at) / 1000 * s.rate : 0)
};
const send = (ws, o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
const fmtTime = s => {
  const n = Math.max(0, Math.floor(s));
  const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), sec = String(n % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
const emitFlag = (room, kind, text, exclude) => {
  const msg = { system: true, kind, text, at: Date.now() };
  room.history = [...room.history, msg].slice(-100);
  room.members.forEach(c => c !== exclude && send(c, { type: 'chat', msg }));
};

wss.on('connection', ws => {
  let room, code, name;
  ws.on('error', () => {});
  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m) return;
    if (m.type === 'join' && !room) {
      code = String(m.room).slice(0, 36);
      name = String(m.name || 'Guest').slice(0, 30);
      room = rooms.get(code) || { members: new Set(), history: [], state: null };
      rooms.set(code, room);
      clearTimeout(room.expiry);
      room.members.add(ws);
      emitFlag(room, 'join', `${name} joined`, ws);
      send(ws, { type: 'welcome', state: current(room.state), history: room.history });
    } else if (room && m.type === 'sync') {
      const { playing, time, rate } = m.state || {};
      if (typeof playing !== 'boolean' || !Number.isFinite(time) || !(rate >= 0.1 && rate <= 16)) return;
      const prev = current(room.state);
      room.state = { playing, time, rate, at: Date.now() };
      room.members.forEach(c => c !== ws && send(c, { type: 'state', state: current(room.state) }));
      const t = fmtTime(time);
      if (!prev) emitFlag(room, playing ? 'play' : 'pause', `${name} ${playing ? 'started playing' : 'paused'} at ${t}`);
      else if (playing !== prev.playing) emitFlag(room, playing ? 'play' : 'pause', `${name} ${playing ? 'played' : 'paused'} at ${t}`);
      else if (Math.abs(rate - prev.rate) > 0.01) emitFlag(room, 'rate', `${name} set speed to ${Number(rate.toFixed(2))}×`);
      else if (Math.abs(time - prev.time) > 2) emitFlag(room, 'seek', `${name} jumped to ${t}`);
    } else if (room && m.type === 'chat') {
      const text = String(m.text || '').slice(0, 500).trim();
      if (!text) return;
      const msg = { name, text, at: Date.now() };
      room.history = [...room.history, msg].slice(-100);
      room.members.forEach(c => send(c, { type: 'chat', msg }));
    }
  });
  ws.on('close', () => {
    if (!room) return;
    room.members.delete(ws);
    if (room.members.size) emitFlag(room, 'leave', `${name} left`);
    else room.expiry = setTimeout(() => rooms.delete(code), 60000);
  });
});

// Drift correction
setInterval(() => rooms.forEach(r => r.state && r.members.forEach(
  c => send(c, { type: 'state', tick: true, state: current(r.state) }))), 5000);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Watch party server running on port ${PORT}`);
});
