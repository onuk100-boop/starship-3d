const path = require('path');
const os = require('os');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const GameRoom = require('./GameRoom');
const UserStore = require('./UserStore');

const PORT = Number(process.env.PORT) || 3000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingInterval: 10000,
  pingTimeout: 25000
});

const userStore = new UserStore();

app.use(express.json({ limit: '1mb' }));

// Global crash protection so transient errors never cause Render 502 Bad Gateway
process.on('uncaughtException', (err) => {
  console.error('[Server] Uncaught exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled rejection:', reason);
});

app.get('/healthz', (req, res) => {
  res.status(200).json({ ok: true, storage: userStore.storageMode });
});

function getBearerToken(req) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7).trim();
  return '';
}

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
  ips.sort((a, b) => {
    const score = ip => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3);
    return score(a.address) - score(b.address);
  });
  return ips;
}

// Serve static frontend + shared mapData + local Three.js
// Disable stale caching on app code so mobile/PC browsers never load mismatched JS versions after deploy!
const noCacheStatic = {
  etag: false,
  lastModified: false,
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
};
app.use(express.static(path.join(__dirname, '..', 'public'), noCacheStatic));
app.use('/shared', express.static(path.join(__dirname, '..', 'shared'), noCacheStatic));
app.use('/vendor/three', express.static(path.join(__dirname, '..', 'node_modules', 'three', 'build'), { maxAge: '7d' }));

// Initialize UserStore safely in background (never blocks Render port binding!)
const storeReadyPromise = userStore.init().catch((err) => {
  console.error('[Server] UserStore init fallback:', err);
  userStore.ensureAdmin();
});

// Ensure auth/admin API requests wait briefly for initial DB load on cold boot
app.use('/api', async (req, res, next) => {
  try {
    await storeReadyPromise;
  } catch {}
  next();
});

// ================= AUTH & ACCOUNT APIs =================
app.get('/api/auth/status', (req, res) => {
  const admin = userStore.users.admin;
  res.json({ adminNeedsSetup: Boolean(!admin || !admin.passwordHash) });
});

app.get('/api/auth/me', (req, res) => {
  const token = getBearerToken(req);
  const user = userStore.getUserByToken(token);
  if (!user) return res.json({ ok: false, user: null });

  let pendingCount = 0;
  if (user.role === 'admin') {
    const adminRes = userStore.listUsersForAdmin(token);
    if (adminRes.ok) pendingCount = adminRes.pendingCount;
  }
  res.json({ ok: true, user: userStore.sanitizeUser(user), pendingCount });
});

app.post('/api/auth/register', (req, res) => {
  const result = userStore.register(req.body || {});
  res.json(result);
});

app.post('/api/auth/login', (req, res) => {
  const result = userStore.login(req.body || {});
  res.json(result);
});

app.post('/api/auth/setup-password', (req, res) => {
  const result = userStore.setupInitialPassword(req.body || {});
  res.json(result);
});

app.post('/api/auth/logout', (req, res) => {
  const token = getBearerToken(req);
  userStore.logout(token);
  res.json({ ok: true });
});

app.post('/api/account/change-password', (req, res) => {
  const token = getBearerToken(req);
  const result = userStore.changePassword(token, req.body || {});
  res.json(result);
});

app.post('/api/account/nickname', (req, res) => {
  const token = getBearerToken(req);
  const result = userStore.updateNickname(token, req.body?.nickname);
  res.json(result);
});

// ================= ADMIN MEMBER MANAGEMENT APIs =================
app.get('/api/admin/users', (req, res) => {
  const token = getBearerToken(req);
  res.json(userStore.listUsersForAdmin(token));
});

app.post('/api/admin/approve', (req, res) => {
  const token = getBearerToken(req);
  res.json(userStore.approveUser(token, req.body?.username));
});

app.post('/api/admin/delete', (req, res) => {
  const token = getBearerToken(req);
  res.json(userStore.deleteUser(token, req.body?.username));
});

app.post('/api/admin/reset-password', (req, res) => {
  const token = getBearerToken(req);
  res.json(userStore.resetUserPassword(token, req.body?.username));
});

app.get('/api/admin/backup', (req, res) => {
  const token = getBearerToken(req);
  res.json(userStore.exportBackup(token));
});

app.post('/api/admin/restore', (req, res) => {
  const token = getBearerToken(req);
  res.json(userStore.importBackup(token, req.body?.data));
});

// ================= SERVER INFO & QR APIs =================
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

// ================= ROOM MANAGEMENT =================
const rooms = new Map();
const socketToRoom = new Map();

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
  socket.on('create_room', ({ name, sessionId, authToken } = {}, cb) => {
    const authedUser = userStore.getUserByToken(authToken);
    if (!authedUser) {
      if (cb) cb({ ok: false, error: '로그인된 승인 회원만 방을 만들 수 있습니다.', requireLogin: true });
      return;
    }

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

    const displayName = (name && name.trim()) ? name.trim() : authedUser.nickname;
    const res = room.addHumanPlayer(socket, displayName, sessionId);
    if (res.ok) {
      socketToRoom.set(socket.id, code);
      if (cb) cb({ ok: true, code, playerId: socket.id });
    } else {
      rooms.delete(code);
      if (cb) cb(res);
    }
  });

  socket.on('join_room', ({ code, name, sessionId, authToken } = {}, cb) => {
    const authedUser = userStore.getUserByToken(authToken);
    if (!authedUser) {
      if (cb) cb({ ok: false, error: '로그인된 승인 회원만 입장할 수 있습니다.', requireLogin: true });
      return;
    }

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

    const displayName = (name && name.trim()) ? name.trim() : authedUser.nickname;
    const res = room.addHumanPlayer(socket, displayName, sessionId);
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

  socket.on('lock_door', ({ roomId } = {}) => {
    const room = getRoomForSocket(socket);
    if (room && roomId) room.lockDoor(socket.id, roomId);
  });

  socket.on('set_scanning', ({ active } = {}) => {
    const room = getRoomForSocket(socket);
    if (room) room.setScanning(socket.id, Boolean(active));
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
  console.log(`   💻 내 PC 접속:      http://localhost:${PORT}`);
  if (ips.length > 0) {
    ips.forEach((ip, i) => {
      console.log(`   📱 같은 Wi-Fi 접속${i === 0 ? ' (추천)' : ''}: http://${ip.address}:${PORT}`);
    });
  }
  console.log('======================================================\n');
});
