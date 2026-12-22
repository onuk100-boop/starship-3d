const path = require('path');
const os = require('os');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const GameRoom = require('./GameRoom');

const PORT = Number(process.env.PORT) || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingInterval: 10000,
  pingTimeout: 25000
});

// Detect local Wi-Fi / Hotspot LAN IPv4 addresses for easy mobile joining
function getLocalIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push({ name, address: net.address });
      }
    }
  }
  // Prefer typical Wi-Fi / LAN subnets (192.168.*, 10.*, 172.*)
  ips.sort((a, b) => {
    const score = ip => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3);
    return score(a.address) - score(b.address);
  });
  return ips;
}

// Serve static frontend + shared mapData + local Three.js (works 100% offline on local hotspot!)
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/shared', express.static(path.join(__dirname, '..', 'shared')));
app.use('/vendor/three', express.static(path.join(__dirname, '..', 'node_modules', 'three', 'build')));

// Server network info API (helps host display both public URL & LAN IP QR code)
app.get('/api/server-info', (req, res) => {
  const hostHeader = req.headers.host || `localhost:${PORT}`;
  const proto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
  const ips = getLocalIPs();
  const lanUrl = ips.length > 0 ? `http://${ips[0].address}:${PORT}` : null;
  res.json({
    port: PORT,
    currentOrigin: `${proto}://${hostHeader}`,
    lanUrl,
    allLanUrls: ips.map(i => ({ name: i.name, url: `http://${i.address}:${PORT}` }))
  });
});

// Local QR code PNG/SVG generator (zero external API required!)
app.get('/api/qr', async (req, res) => {
  const targetUrl = String(req.query.url || '').slice(0, 300);
  if (!targetUrl) return res.status(400).send('Missing url');
  try {
    const svg = await QRCode.toString(targetUrl, {
      type: 'svg',
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' }
    });
    res.setHeader('Content-Type', 'image/svg+xml');
    res.send(svg);
  } catch (err) {
    res.status(500).send('QR error');
  }
});

// Room management
const rooms = new Map(); // code -> GameRoom
const socketToRoom = new Map(); // socket.id -> roomCode

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateRoomCode() {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function getRoomForSocket(socket) {
  const code = socketToRoom.get(socket.id);
  return code ? rooms.get(code) : null;
}

io.on('connection', (socket) => {
  socket.on('create_room', ({ name, sessionId } = {}, cb) => {
    const existingCode = socketToRoom.get(socket.id);
    if (existingCode && rooms.has(existingCode)) {
      rooms.get(existingCode).removePlayer(socket.id, true);
      socketToRoom.delete(socket.id);
    }

    const code = generateRoomCode();
    const room = new GameRoom(code, io, (emptyCode) => {
      rooms.delete(emptyCode);
    });
    rooms.set(code, room);

    const res = room.addHumanPlayer(socket, name, sessionId);
    if (res.ok) {
      socketToRoom.set(socket.id, code);
      if (cb) cb({ ok: true, code, playerId: socket.id });
    } else {
      rooms.delete(code);
      if (cb) cb(res);
    }
  });

  socket.on('join_room', ({ code, name, sessionId } = {}, cb) => {
    const cleanCode = String(code || '').trim().toUpperCase();
    const room = rooms.get(cleanCode);
    if (!room) {
      if (cb) cb({ ok: false, error: `'${cleanCode}' 방을 찾을 수 없습니다. 코드를 다시 확인해 주세요!` });
      return;
    }

    const prevCode = socketToRoom.get(socket.id);
    if (prevCode && prevCode !== cleanCode && rooms.has(prevCode)) {
      rooms.get(prevCode).removePlayer(socket.id, true);
    }

    const res = room.addHumanPlayer(socket, name, sessionId);
    if (res.ok) {
      socketToRoom.set(socket.id, cleanCode);
      if (cb) cb({ ok: true, code: cleanCode, playerId: socket.id, reconnected: Boolean(res.reconnected) });
    } else {
      if (cb) cb(res);
    }
  });

  socket.on('leave_room', () => {
    const room = getRoomForSocket(socket);
    if (room) {
      room.removePlayer(socket.id, true);
      socket.leave(room.code);
      socketToRoom.delete(socket.id);
    }
  });

  socket.on('update_style', (style) => {
    const room = getRoomForSocket(socket);
    if (room) room.updatePlayerStyle(socket.id, style || {});
  });

  socket.on('update_settings', (settings) => {
    const room = getRoomForSocket(socket);
    if (room) room.updateSettings(socket.id, settings || {});
  });

  socket.on('add_ai', () => {
    const room = getRoomForSocket(socket);
    if (room) room.addAI(socket.id);
  });

  socket.on('remove_ai', ({ aiId } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.removeAI(socket.id, aiId || null);
  });

  socket.on('start_game', (_, cb) => {
    const room = getRoomForSocket(socket);
    if (!room) return cb && cb({ ok: false, error: '방에 연결되어 있지 않습니다.' });
    const res = room.startGame(socket.id);
    if (cb) cb(res);
  });

  socket.on('return_lobby', () => {
    const room = getRoomForSocket(socket);
    if (room) room.returnToLobby(socket.id);
  });

  socket.on('player_move', (data) => {
    const room = getRoomForSocket(socket);
    if (room) room.handleMove(socket.id, data || {});
  });

  socket.on('complete_task', ({ taskId } = {}) => {
    const room = getRoomForSocket(socket);
    if (room && taskId) room.completeTask(socket.id, taskId);
  });

  socket.on('attempt_kill', ({ targetId } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.attemptKill(socket.id, targetId || null);
  });

  socket.on('vent_action', ({ action, targetVentId } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.handleVent(socket.id, action, targetVentId || null);
  });

  socket.on('set_cctv', ({ active } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.setCCTV(socket.id, Boolean(active));
  });

  socket.on('trigger_sabotage', ({ type } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.triggerSabotage(socket.id, type);
  });

  socket.on('fix_sabotage_panel', ({ panelId } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.fixSabotagePanel(socket.id, panelId);
  });

  socket.on('set_reactor_hold', ({ panelId, holding } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.setReactorHold(socket.id, panelId, Boolean(holding));
  });

  socket.on('start_voting', () => {
    const room = getRoomForSocket(socket);
    if (room) room.startVoting(socket.id);
  });

  socket.on('report_or_emergency', ({ mode } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.attemptReportOrEmergency(socket.id, mode);
  });

  socket.on('send_chat', ({ text } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.addChatMessage(socket.id, text);
  });

  socket.on('cast_vote', ({ targetId } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.castVote(socket.id, targetId);
  });

  socket.on('disconnect', () => {
    const room = getRoomForSocket(socket);
    if (room) {
      room.removePlayer(socket.id, false);
      socketToRoom.delete(socket.id);
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIPs();
  console.log('\n======================================================');
  console.log('   🚀 STARSHIP 3D (1인칭 어몽어스) 서버 실행 완료!');
  console.log('======================================================');
  console.log(`   💻 내 PC 접속:      http://localhost:${PORT}`);
  if (ips.length > 0) {
    ips.forEach((ip, i) => {
      console.log(`   📱 같은 Wi-Fi 접속${i === 0 ? ' (추천)' : ''}: http://${ip.address}:${PORT}`);
    });
  } else {
    console.log('   📱 Wi-Fi/핫스팟에 연결하면 휴대폰 접속 주소가 표시됩니다.');
  }
  console.log('======================================================\n');
});
