const MAP = require('../shared/mapData');
const AIBotManager = require('./AIBotManager');

const MAX_PLAYERS = 6;
const BASE_SPEED = 4.9; // meters per second

class GameRoom {
  constructor(code, io, onEmpty) {
    this.code = code;
    this.io = io;
    this.onEmpty = onEmpty;

    this.hostId = null;
    this.players = new Map(); // id -> player
    this.phase = 'lobby'; // lobby | intro | playing | meeting | voteResult | gameover

    this.settings = {
      impostorCount: 1,
      allowAiImpostor: true,
      killCooldown: 20,
      moveSpeed: 1.0,
      meetingTime: 60,
      tasksPerCrew: 4
    };

    this.deadBodies = [];
    this.sabotage = null; // { type: 'lights'|'reactor', endTime?: number }
    this.sabotageCooldownEnd = 0;
    this.emergencyCooldownEnd = 0;

    this.meetingInfo = null; // { callerId, callerName, reason, victimName, victimColor, roomName }
    this.meetingStartTime = 0;
    this.meetingEndTime = 0;
    this.votes = new Map(); // voterId -> targetId | 'skip'
    this.chatLog = [];
    this.voteResult = null;
    this.gameOverInfo = null;

    this.aiManager = new AIBotManager(this);
    this.lastTick = Date.now();
    this.tickInterval = setInterval(() => this.tick(), 50); // 20Hz authoritative tick
    this.phaseTimer = null;
  }

  destroy() {
    clearInterval(this.tickInterval);
    if (this.phaseTimer) clearTimeout(this.phaseTimer);
  }

  getMoveSpeed() {
    return BASE_SPEED * (this.settings.moveSpeed || 1.0);
  }

  getAvailableColor() {
    const used = new Set(Array.from(this.players.values()).map(p => p.color));
    for (const c of MAP.COLORS) {
      if (!used.has(c.id)) return c.id;
    }
    return MAP.COLORS[0].id;
  }

  addHumanPlayer(socket, name, sessionId) {
    // Check reconnection via sessionId
    for (const [oldId, existing] of this.players.entries()) {
      if (!existing.isAI && existing.sessionId && existing.sessionId === sessionId) {
        this.players.delete(oldId);
        existing.id = socket.id;
        existing.connected = true;
        existing.disconnectTime = null;
        if (name && name.trim()) existing.name = name.trim().slice(0, 12);
        this.players.set(socket.id, existing);
        if (this.hostId === oldId) this.hostId = socket.id;

        // Re-map votes if meeting active
        if (this.votes.has(oldId)) {
          const v = this.votes.get(oldId);
          this.votes.delete(oldId);
          this.votes.set(socket.id, v);
        }
        for (const [vid, tid] of this.votes.entries()) {
          if (tid === oldId) this.votes.set(vid, socket.id);
        }

        socket.join(this.code);
        this.broadcastRoomState();
        return { ok: true, player: existing, reconnected: true };
      }
    }

    if (this.phase !== 'lobby') {
      return { ok: false, error: '이미 게임이 진행 중인 방입니다.' };
    }
    if (this.players.size >= MAX_PLAYERS) {
      return { ok: false, error: `방이 가득 찼습니다! (최대 ${MAX_PLAYERS}명)` };
    }

    const cleanName = (name || '플레이어').trim().slice(0, 12) || '플레이어';
    const player = {
      id: socket.id,
      sessionId: sessionId || socket.id,
      name: cleanName,
      isAI: false,
      color: this.getAvailableColor(),
      hat: 'none',
      alive: true,
      role: null,
      x: MAP.SPAWN_POINTS[0].x,
      z: MAP.SPAWN_POINTS[0].z,
      yaw: 0,
      pitch: 0,
      inVent: null,
      watchingCCTV: false,
      tasks: [],
      killCooldownEnd: 0,
      emergencyUsed: false,
      connected: true,
      disconnectTime: null
    };

    this.players.set(socket.id, player);
    if (!this.hostId) this.hostId = socket.id;
    socket.join(this.code);
    this.broadcastRoomState();
    return { ok: true, player };
  }

  removePlayer(socketId, forceImmediate = false) {
    const p = this.players.get(socketId);
    if (!p) return;

    if (this.phase !== 'lobby' && !forceImmediate && !p.isAI) {
      // Allow 45s grace period for mobile reconnect
      p.connected = false;
      p.disconnectTime = Date.now();
      this.ensureHost();
      this.broadcastRoomState();
      return;
    }

    this.players.delete(socketId);
    this.ensureHost();
    this.checkEmptyRoom();
    if (this.players.size > 0) {
      this.broadcastRoomState();
      if (this.phase === 'playing' || this.phase === 'meeting') {
        this.checkWinCondition();
      }
    }
  }

  ensureHost() {
    const currentHost = this.players.get(this.hostId);
    if (currentHost && !currentHost.isAI && currentHost.connected) return;
    for (const p of this.players.values()) {
      if (!p.isAI && p.connected) {
        this.hostId = p.id;
        return;
      }
    }
    for (const p of this.players.values()) {
      if (!p.isAI) {
        this.hostId = p.id;
        return;
      }
    }
    this.hostId = null;
  }

  checkEmptyRoom() {
    const hasHuman = Array.from(this.players.values()).some(p => !p.isAI);
    if (!hasHuman) {
      this.destroy();
      if (this.onEmpty) this.onEmpty(this.code);
    }
  }

  addAI(requesterId) {
    if (requesterId !== this.hostId || this.phase !== 'lobby') return;
    if (this.players.size >= MAX_PLAYERS) return;

    const aiId = `ai_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const randomHats = MAP.HATS.map(h => h.id);
    const bot = {
      id: aiId,
      sessionId: aiId,
      name: this.aiManager.getNextAiName(),
      isAI: true,
      color: this.getAvailableColor(),
      hat: randomHats[Math.floor(Math.random() * randomHats.length)],
      alive: true,
      role: null,
      x: MAP.SPAWN_POINTS[0].x,
      z: MAP.SPAWN_POINTS[0].z,
      yaw: 0,
      pitch: 0,
      inVent: null,
      watchingCCTV: false,
      tasks: [],
      killCooldownEnd: 0,
      emergencyUsed: false,
      connected: true
    };

    this.players.set(aiId, bot);
    this.broadcastRoomState();
  }

  removeAI(requesterId, specificAiId = null) {
    if (requesterId !== this.hostId || this.phase !== 'lobby') return;
    if (specificAiId) {
      const p = this.players.get(specificAiId);
      if (p && p.isAI) {
        this.players.delete(specificAiId);
        this.broadcastRoomState();
      }
      return;
    }
    // Remove last added AI
    const ais = Array.from(this.players.values()).filter(p => p.isAI);
    if (ais.length > 0) {
      this.players.delete(ais[ais.length - 1].id);
      this.broadcastRoomState();
    }
  }

  updatePlayerStyle(playerId, { color, hat, name }) {
    const p = this.players.get(playerId);
    if (!p || this.phase !== 'lobby') return;

    if (color && MAP.COLORS.some(c => c.id === color)) {
      const taken = Array.from(this.players.values()).some(other => other.id !== playerId && other.color === color);
      if (!taken) p.color = color;
    }
    if (hat && MAP.HATS.some(h => h.id === hat)) {
      p.hat = hat;
    }
    if (typeof name === 'string' && name.trim().length > 0) {
      p.name = name.trim().slice(0, 12);
    }
    this.broadcastRoomState();
  }

  updateSettings(requesterId, partial) {
    if (requesterId !== this.hostId || this.phase !== 'lobby') return;
    if (partial.impostorCount !== undefined) {
      this.settings.impostorCount = Math.max(1, Math.min(2, Number(partial.impostorCount) || 1));
    }
    if (partial.allowAiImpostor !== undefined) {
      this.settings.allowAiImpostor = Boolean(partial.allowAiImpostor);
    }
    if (partial.killCooldown !== undefined) {
      this.settings.killCooldown = Math.max(10, Math.min(45, Number(partial.killCooldown) || 20));
    }
    if (partial.moveSpeed !== undefined) {
      this.settings.moveSpeed = Math.max(0.75, Math.min(1.6, Number(partial.moveSpeed) || 1.0));
    }
    if (partial.meetingTime !== undefined) {
      this.settings.meetingTime = Math.max(20, Math.min(120, Number(partial.meetingTime) || 60));
    }
    if (partial.tasksPerCrew !== undefined) {
      this.settings.tasksPerCrew = Math.max(2, Math.min(6, Number(partial.tasksPerCrew) || 4));
    }
    this.broadcastRoomState();
  }

  startGame(requesterId) {
    if (requesterId !== this.hostId || this.phase !== 'lobby') return { ok: false, error: '방장만 시작할 수 있습니다.' };
    if (this.players.size < 2) {
      return { ok: false, error: '최소 2명 이상 필요합니다. (+AI 추가로 인원을 채워보세요!)' };
    }

    const allPlayers = Array.from(this.players.values());
    // Determine impostor candidate pool based on allowAiImpostor setting!
    let candidates = this.settings.allowAiImpostor
      ? [...allPlayers]
      : allPlayers.filter(p => !p.isAI);

    if (candidates.length === 0) {
      candidates = [...allPlayers];
    }

    // Clamp impostor count so impostors never start with >= half players (unless 2-player test mode)
    const maxImpostors = allPlayers.length >= 5 ? this.settings.impostorCount : 1;
    const impCount = Math.min(maxImpostors, candidates.length);

    // Shuffle candidates
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const impostorIds = new Set(candidates.slice(0, impCount).map(p => p.id));

    const now = Date.now();
    this.deadBodies = [];
    this.sabotage = null;
    this.sabotageCooldownEnd = now + 15000;
    this.emergencyCooldownEnd = now + 15000;
    this.chatLog = [];
    this.votes.clear();
    this.voteResult = null;
    this.gameOverInfo = null;

    allPlayers.forEach((p, idx) => {
      const sp = MAP.SPAWN_POINTS[idx % MAP.SPAWN_POINTS.length];
      p.alive = true;
      p.role = impostorIds.has(p.id) ? 'impostor' : 'crewmate';
      p.x = sp.x;
      p.z = sp.z;
      p.yaw = sp.yaw;
      p.pitch = 0;
      p.inVent = null;
      p.watchingCCTV = false;
      p.emergencyUsed = false;
      p.killCooldownEnd = now + this.settings.killCooldown * 1000 + 3500;

      // Assign unique random tasks
      const shuffledTasks = [...MAP.TASKS].sort(() => Math.random() - 0.5);
      p.tasks = shuffledTasks.slice(0, this.settings.tasksPerCrew).map(t => ({
        id: t.id,
        completed: false
      }));
    });

    this.phase = 'intro';
    this.aiManager.initForMatch();
    this.broadcastRoomState();

    // Send private role reveal to each human player
    const impostorList = allPlayers
      .filter(p => p.role === 'impostor')
      .map(p => ({ id: p.id, name: p.name, color: p.color }));

    for (const p of allPlayers) {
      if (p.isAI) continue;
      this.io.to(p.id).emit('role_reveal', {
        role: p.role,
        impostors: p.role === 'impostor' ? impostorList : [],
        impostorCount: impostorList.length,
        tasks: p.tasks
      });
    }

    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    this.phaseTimer = setTimeout(() => {
      if (this.phase !== 'intro') return;
      this.phase = 'playing';
      this.broadcastRoomState();
    }, 3800);

    return { ok: true };
  }

  returnToLobby(requesterId) {
    if (requesterId !== this.hostId) return;
    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    this.phase = 'lobby';
    this.deadBodies = [];
    this.sabotage = null;
    this.meetingInfo = null;
    this.voteResult = null;
    this.gameOverInfo = null;
    this.votes.clear();
    this.chatLog = [];
    for (const p of this.players.values()) {
      p.alive = true;
      p.role = null;
      p.inVent = null;
      p.watchingCCTV = false;
      p.tasks = [];
    }
    this.broadcastRoomState();
  }

  handleMove(playerId, data) {
    if (this.phase !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || p.isAI || p.inVent || p.watchingCCTV) return;

    const x = Number(data.x);
    const z = Number(data.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;

    // Limit max delta per packet to prevent wall clipping/teleport hacks
    const dx = x - p.x;
    const dz = z - p.z;
    const dist = Math.hypot(dx, dz);
    const maxStep = 2.5;
    let nx = x;
    let nz = z;
    if (dist > maxStep) {
      nx = p.x + (dx / dist) * maxStep;
      nz = p.z + (dz / dist) * maxStep;
    }

    if (p.alive) {
      const resolved = MAP.resolveCollision(nx, nz);
      p.x = resolved.x;
      p.z = resolved.z;
    } else {
      // Ghosts can float inside map bounds
      p.x = Math.max(MAP.TILE_SIZE, Math.min((MAP.COLS - 1) * MAP.TILE_SIZE, nx));
      p.z = Math.max(MAP.TILE_SIZE, Math.min((MAP.ROWS - 1) * MAP.TILE_SIZE, nz));
    }
    if (Number.isFinite(Number(data.yaw))) p.yaw = Number(data.yaw);
    if (Number.isFinite(Number(data.pitch))) p.pitch = Number(data.pitch);
  }

  completeTask(playerId, taskId) {
    if (this.phase !== 'playing') return false;
    const p = this.players.get(playerId);
    if (!p || p.role !== 'crewmate') return false;
    const task = p.tasks.find(t => t.id === taskId && !t.completed);
    if (!task) return false;

    const def = MAP.TASKS.find(t => t.id === taskId);
    if (def) {
      const dist = Math.hypot(def.pos.x - p.x, def.pos.z - p.z);
      if (dist > 3.8) return false;
    }

    task.completed = true;
    if (!p.isAI) {
      this.io.to(p.id).emit('task_completed', { taskId, tasks: p.tasks });
    }
    this.broadcastTaskProgress();
    this.checkWinCondition();
    return true;
  }

  attemptKill(killerId, targetId = null) {
    if (this.phase !== 'playing') return false;
    const killer = this.players.get(killerId);
    if (!killer || !killer.alive || killer.role !== 'impostor' || killer.inVent || killer.watchingCCTV) return false;
    const now = Date.now();
    if (now < killer.killCooldownEnd) return false;

    let victim = null;
    if (targetId) {
      const candidate = this.players.get(targetId);
      if (candidate && candidate.alive && candidate.role !== 'impostor') {
        const d = Math.hypot(candidate.x - killer.x, candidate.z - killer.z);
        if (d <= 3.0 && MAP.hasLineOfSight(killer.x, killer.z, candidate.x, candidate.z)) {
          victim = candidate;
        }
      }
    } else {
      // Pick closest valid crewmate
      let bestDist = 3.0;
      for (const p of this.players.values()) {
        if (!p.alive || p.role === 'impostor' || p.id === killer.id) continue;
        const d = Math.hypot(p.x - killer.x, p.z - killer.z);
        if (d <= bestDist && MAP.hasLineOfSight(killer.x, killer.z, p.x, p.z)) {
          bestDist = d;
          victim = p;
        }
      }
    }

    if (!victim) return false;

    victim.alive = false;
    victim.watchingCCTV = false;
    killer.killCooldownEnd = now + this.settings.killCooldown * 1000;

    // Move killer subtly toward victim spot
    const midX = killer.x + (victim.x - killer.x) * 0.45;
    const midZ = killer.z + (victim.z - killer.z) * 0.45;
    const resolved = MAP.resolveCollision(midX, midZ);
    killer.x = resolved.x;
    killer.z = resolved.z;

    const body = {
      id: `body_${victim.id}_${now}`,
      victimId: victim.id,
      victimName: victim.name,
      color: victim.color,
      x: victim.x,
      z: victim.z,
      roomName: MAP.getRoomAtWorld(victim.x, victim.z).name
    };
    this.deadBodies.push(body);

    if (!victim.isAI) {
      this.io.to(victim.id).emit('you_died', { killerName: killer.name, killerColor: killer.color });
    }
    if (!killer.isAI) {
      this.io.to(killer.id).emit('kill_confirmed', { killCooldownEnd: killer.killCooldownEnd });
    }

    this.io.to(this.code).emit('body_spawned', body);
    this.checkWinCondition();
    return true;
  }

  handleVent(playerId, action, targetVentId = null) {
    if (this.phase !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive || p.role !== 'impostor') return;

    if (action === 'toggle') {
      if (p.inVent) {
        const curVent = MAP.VENTS.find(v => v.id === p.inVent);
        if (curVent) {
          p.x = curVent.pos.x;
          p.z = curVent.pos.z;
        }
        p.inVent = null;
        this.io.to(this.code).emit('vent_fx', { playerId: p.id, ventId: curVent?.id, action: 'exit' });
      } else {
        // Find nearest vent
        let nearest = null;
        let minD = 2.4;
        for (const v of MAP.VENTS) {
          const d = Math.hypot(v.pos.x - p.x, v.pos.z - p.z);
          if (d < minD) {
            minD = d;
            nearest = v;
          }
        }
        if (nearest) {
          p.inVent = nearest.id;
          p.x = nearest.pos.x;
          p.z = nearest.pos.z;
          this.io.to(this.code).emit('vent_fx', { playerId: p.id, ventId: nearest.id, action: 'enter' });
        }
      }
    } else if (action === 'switch' && p.inVent) {
      const curVent = MAP.VENTS.find(v => v.id === p.inVent);
      if (!curVent) return;
      const networkVents = MAP.VENTS.filter(v => v.network === curVent.network);
      let nextVent = null;
      if (targetVentId) {
        nextVent = networkVents.find(v => v.id === targetVentId);
      } else {
        const idx = networkVents.findIndex(v => v.id === curVent.id);
        nextVent = networkVents[(idx + 1) % networkVents.length];
      }
      if (nextVent) {
        p.inVent = nextVent.id;
        p.x = nextVent.pos.x;
        p.z = nextVent.pos.z;
      }
    }

    if (!p.isAI) {
      this.io.to(p.id).emit('vent_state', {
        inVent: p.inVent,
        x: p.x,
        z: p.z
      });
    }
  }

  setCCTV(playerId, active) {
    if (this.phase !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive || p.inVent) return;

    if (active) {
      const d = Math.hypot(MAP.CCTV_CONSOLE.pos.x - p.x, MAP.CCTV_CONSOLE.pos.z - p.z);
      if (d > 2.8) return;
      p.watchingCCTV = true;
    } else {
      p.watchingCCTV = false;
    }
    this.broadcastCCTVStatus();
  }

  broadcastCCTVStatus() {
    const anyWatching = Array.from(this.players.values()).some(p => p.alive && p.watchingCCTV);
    this.io.to(this.code).emit('cctv_status', { active: anyWatching });
  }

  triggerSabotage(playerId, type) {
    if (this.phase !== 'playing') return false;
    const p = this.players.get(playerId);
    if (!p || p.role !== 'impostor') return false;
    if (this.sabotage) return false;
    const now = Date.now();
    if (now < this.sabotageCooldownEnd) return false;
    if (!MAP.SABOTAGES[type]) return false;

    const sabDef = MAP.SABOTAGES[type];
    this.sabotage = {
      type,
      startTime: now,
      endTime: sabDef.duration ? now + sabDef.duration * 1000 : null
    };
    this.io.to(this.code).emit('sabotage_update', { sabotage: this.sabotage, sabotageCooldownEnd: this.sabotageCooldownEnd });
    return true;
  }

  fixSabotage(playerId) {
    if (this.phase !== 'playing' || !this.sabotage) return false;
    const p = this.players.get(playerId);
    if (!p || !p.alive) return false;
    const sabDef = MAP.SABOTAGES[this.sabotage.type];
    if (!sabDef) return false;
    const d = Math.hypot(sabDef.pos.x - p.x, sabDef.pos.z - p.z);
    if (d > 3.5) return false;

    this.sabotage = null;
    this.sabotageCooldownEnd = Date.now() + 24000;
    this.io.to(this.code).emit('sabotage_update', { sabotage: null, sabotageCooldownEnd: this.sabotageCooldownEnd });
    this.io.to(this.code).emit('toast', { text: `${p.name}님이 ${sabDef.name}을(를) 복구했습니다!`, tone: 'good' });
    return true;
  }

  attemptReportOrEmergency(playerId, mode) {
    if (this.phase !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive || p.inVent) return;

    if (mode === 'report') {
      let nearestBody = null;
      let minD = 4.2;
      for (const body of this.deadBodies) {
        const d = Math.hypot(body.x - p.x, body.z - p.z);
        if (d < minD && MAP.hasLineOfSight(p.x, p.z, body.x, body.z)) {
          minD = d;
          nearestBody = body;
        }
      }
      if (nearestBody) {
        this.triggerMeeting(playerId, 'report', nearestBody);
      }
    } else if (mode === 'emergency') {
      if (this.sabotage) {
        this.io.to(playerId).emit('toast', { text: '사보타지 진행 중에는 긴급 회의를 소집할 수 없습니다!', tone: 'warn' });
        return;
      }
      if (p.emergencyUsed) {
        this.io.to(playerId).emit('toast', { text: '이미 이번 게임에서 긴급 회의를 사용했습니다.', tone: 'warn' });
        return;
      }
      if (Date.now() < this.emergencyCooldownEnd) {
        const left = Math.ceil((this.emergencyCooldownEnd - Date.now()) / 1000);
        this.io.to(playerId).emit('toast', { text: `긴급 회의 쿨타임: ${left}초 남음`, tone: 'warn' });
        return;
      }
      const d = Math.hypot(MAP.EMERGENCY_BUTTON.x - p.x, MAP.EMERGENCY_BUTTON.z - p.z);
      if (d <= 3.0) {
        p.emergencyUsed = true;
        this.triggerMeeting(playerId, 'emergency', null);
      }
    }
  }

  triggerMeeting(callerId, reason, body) {
    if (this.phase !== 'playing') return;
    const caller = this.players.get(callerId);
    if (!caller) return;

    this.phase = 'meeting';
    this.sabotage = null;
    this.deadBodies = [];
    this.votes.clear();
    this.voteResult = null;
    this.chatLog = [];

    const now = Date.now();
    this.meetingStartTime = now;
    this.meetingEndTime = now + this.settings.meetingTime * 1000;
    this.meetingInfo = {
      callerId: caller.id,
      callerName: caller.name,
      callerColor: caller.color,
      reason, // 'report' | 'emergency'
      victimName: body ? body.victimName : null,
      victimColor: body ? body.color : null,
      roomName: body ? body.roomName : '식당'
    };

    // Reset positions to cafeteria ring & clear vents/CCTV
    let idx = 0;
    for (const p of this.players.values()) {
      p.inVent = null;
      p.watchingCCTV = false;
      const sp = MAP.SPAWN_POINTS[idx % MAP.SPAWN_POINTS.length];
      p.x = sp.x;
      p.z = sp.z;
      p.yaw = sp.yaw;
      idx++;
    }

    this.aiManager.onMeetingStart();
    this.io.to(this.code).emit('sabotage_update', { sabotage: null, sabotageCooldownEnd: this.sabotageCooldownEnd });
    this.broadcastCCTVStatus();
    this.broadcastRoomState();

    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    this.phaseTimer = setTimeout(() => {
      if (this.phase === 'meeting') {
        this.finalizeVoting();
      }
    }, this.settings.meetingTime * 1000);
  }

  addChatMessage(playerId, text) {
    if (this.phase !== 'meeting' && this.phase !== 'voteResult' && this.phase !== 'lobby') return;
    const p = this.players.get(playerId);
    if (!p) return;
    const clean = String(text || '').trim().slice(0, 120);
    if (!clean) return;

    const entry = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: p.id,
      senderName: p.name,
      color: p.color,
      alive: p.alive,
      text: clean,
      time: Date.now()
    };
    this.chatLog.push(entry);
    if (this.chatLog.length > 60) this.chatLog.shift();

    // Dead players' chat during meeting only visible to ghosts!
    if (this.phase === 'meeting' && !p.alive) {
      for (const target of this.players.values()) {
        if (!target.isAI && !target.alive) {
          this.io.to(target.id).emit('chat_message', entry);
        }
      }
    } else {
      this.io.to(this.code).emit('chat_message', entry);
    }
  }

  castVote(voterId, targetId) {
    if (this.phase !== 'meeting') return;
    const voter = this.players.get(voterId);
    if (!voter || !voter.alive) return;
    if (this.votes.has(voterId)) return;

    if (targetId !== 'skip') {
      const target = this.players.get(targetId);
      if (!target || !target.alive) return;
    }

    this.votes.set(voterId, targetId);
    this.io.to(this.code).emit('vote_update', {
      votedIds: Array.from(this.votes.keys())
    });

    // Check if all alive players voted
    const alivePlayers = Array.from(this.players.values()).filter(p => p.alive);
    if (alivePlayers.every(p => this.votes.has(p.id))) {
      if (this.phaseTimer) clearTimeout(this.phaseTimer);
      this.phaseTimer = setTimeout(() => this.finalizeVoting(), 1200);
    }
  }

  finalizeVoting() {
    if (this.phase !== 'meeting') return;
    this.phase = 'voteResult';

    const tally = {}; // targetId|'skip' -> array of voter color ids
    for (const [voterId, targetId] of this.votes.entries()) {
      const voter = this.players.get(voterId);
      if (!voter) continue;
      if (!tally[targetId]) tally[targetId] = [];
      tally[targetId].push({ id: voter.id, color: voter.color, name: voter.name });
    }

    let topTarget = null;
    let topCount = 0;
    let tied = false;

    for (const [targetId, voters] of Object.entries(tally)) {
      if (voters.length > topCount) {
        topCount = voters.length;
        topTarget = targetId;
        tied = false;
      } else if (voters.length === topCount) {
        tied = true;
      }
    }

    let ejected = null;
    let message = '동률로 인해 아무도 추방되지 않았습니다.';
    if (topCount === 0) {
      message = '투표가 없어 아무도 추방되지 않았습니다.';
    } else if (tied) {
      message = '동률로 인해 아무도 추방되지 않았습니다.';
    } else if (topTarget === 'skip') {
      message = '투표 스킵! 아무도 추방되지 않았습니다.';
    } else {
      const target = this.players.get(topTarget);
      if (target && target.alive) {
        target.alive = false;
        ejected = {
          id: target.id,
          name: target.name,
          color: target.color,
          wasImpostor: target.role === 'impostor'
        };
        const remainingImps = Array.from(this.players.values()).filter(p => p.alive && p.role === 'impostor').length;
        message = target.role === 'impostor'
          ? `${target.name}님은 임포스터였습니다! (남은 임포스터: ${remainingImps}명)`
          : `${target.name}님은 임포스터가 아니었습니다... (남은 임포스터: ${remainingImps}명)`;
      }
    }

    this.voteResult = { tally, ejected, message };
    this.broadcastRoomState();

    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    this.phaseTimer = setTimeout(() => {
      if (this.phase !== 'voteResult') return;
      if (this.checkWinCondition()) return;

      // Resume playing!
      const now = Date.now();
      this.phase = 'playing';
      this.emergencyCooldownEnd = now + 15000;
      this.sabotageCooldownEnd = now + 15000;
      for (const p of this.players.values()) {
        if (p.role === 'impostor') {
          p.killCooldownEnd = now + this.settings.killCooldown * 1000;
        }
      }
      this.aiManager.onRoundResume();
      this.broadcastRoomState();
    }, 5200);
  }

  getTaskProgress() {
    let total = 0;
    let done = 0;
    for (const p of this.players.values()) {
      if (p.role === 'crewmate') {
        for (const t of p.tasks) {
          total++;
          if (t.completed) done++;
        }
      }
    }
    return { done, total, ratio: total > 0 ? done / total : 0 };
  }

  broadcastTaskProgress() {
    this.io.to(this.code).emit('task_progress', this.getTaskProgress());
  }

  checkWinCondition() {
    if (this.phase === 'lobby' || this.phase === 'gameover') return false;

    const all = Array.from(this.players.values());
    const aliveImps = all.filter(p => p.alive && p.role === 'impostor');
    const aliveCrew = all.filter(p => p.alive && p.role === 'crewmate');
    const taskProg = this.getTaskProgress();

    let winner = null;
    let reason = '';

    if (aliveImps.length === 0) {
      winner = 'crewmate';
      reason = '모든 임포스터를 찾아 추방했습니다!';
    } else if (taskProg.total > 0 && taskProg.done >= taskProg.total) {
      winner = 'crewmate';
      reason = '크루원들이 우주선 미션을 모두 완료했습니다!';
    } else if (aliveImps.length >= aliveCrew.length && all.length > 2) {
      winner = 'impostor';
      reason = '임포스터가 우주선을 장악했습니다!';
    } else if (aliveCrew.length === 0) {
      winner = 'impostor';
      reason = '생존한 크루원이 모두 제거되었습니다!';
    }

    if (winner) {
      this.endGame(winner, reason);
      return true;
    }
    return false;
  }

  endGame(winner, reason) {
    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    this.phase = 'gameover';
    this.sabotage = null;

    const impostors = Array.from(this.players.values())
      .filter(p => p.role === 'impostor')
      .map(p => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, isAI: p.isAI }));

    const crewmates = Array.from(this.players.values())
      .filter(p => p.role === 'crewmate')
      .map(p => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, alive: p.alive, isAI: p.isAI }));

    this.gameOverInfo = { winner, reason, impostors, crewmates };
    this.broadcastRoomState();
  }

  tick() {
    const now = Date.now();
    const dt = Math.min(0.15, (now - this.lastTick) / 1000);
    this.lastTick = now;

    // Clean up long-disconnected human players
    for (const p of Array.from(this.players.values())) {
      if (!p.isAI && !p.connected && p.disconnectTime && now - p.disconnectTime > 45000) {
        this.removePlayer(p.id, true);
      }
    }

    // Check reactor sabotage countdown
    if (this.phase === 'playing' && this.sabotage && this.sabotage.endTime) {
      if (now >= this.sabotage.endTime) {
        this.endGame('impostor', '긴급 산소/원자로 경보를 시간 내에 해제하지 못했습니다!');
        return;
      }
    }

    // Update AI bots
    this.aiManager.tick(dt);

    // Broadcast lightweight 20Hz snapshot during active gameplay
    if (this.phase === 'playing') {
      const positions = [];
      for (const p of this.players.values()) {
        positions.push({
          id: p.id,
          x: Number(p.x.toFixed(2)),
          z: Number(p.z.toFixed(2)),
          yaw: Number(p.yaw.toFixed(2)),
          alive: p.alive,
          inVent: Boolean(p.inVent),
          watchingCCTV: p.watchingCCTV
        });
      }
      this.io.to(this.code).emit('world_tick', {
        t: now,
        players: positions,
        sabotage: this.sabotage
      });
    }
  }

  serializeStateFor(viewerId) {
    const viewer = this.players.get(viewerId);
    const isImpostor = viewer && viewer.role === 'impostor';
    const revealAllRoles = this.phase === 'gameover';

    const players = Array.from(this.players.values()).map(p => ({
      id: p.id,
      name: p.name,
      isAI: p.isAI,
      color: p.color,
      hat: p.hat,
      alive: p.alive,
      connected: p.connected,
      x: p.x,
      z: p.z,
      yaw: p.yaw,
      inVent: Boolean(p.inVent),
      watchingCCTV: p.watchingCCTV,
      role: (revealAllRoles || p.id === viewerId || (isImpostor && p.role === 'impostor')) ? p.role : null
    }));

    return {
      code: this.code,
      hostId: this.hostId,
      phase: this.phase,
      maxPlayers: MAX_PLAYERS,
      settings: this.settings,
      players,
      deadBodies: this.deadBodies,
      sabotage: this.sabotage,
      sabotageCooldownEnd: this.sabotageCooldownEnd,
      emergencyCooldownEnd: this.emergencyCooldownEnd,
      taskProgress: this.getTaskProgress(),
      myTasks: viewer ? viewer.tasks : [],
      myKillCooldownEnd: viewer ? viewer.killCooldownEnd : 0,
      myEmergencyUsed: viewer ? viewer.emergencyUsed : false,
      myInVent: viewer ? viewer.inVent : null,
      meetingInfo: this.meetingInfo,
      meetingEndTime: this.meetingEndTime,
      votedIds: Array.from(this.votes.keys()),
      voteResult: this.voteResult,
      chatLog: this.phase === 'meeting'
        ? this.chatLog.filter(m => m.alive || (viewer && !viewer.alive))
        : this.chatLog,
      gameOverInfo: this.gameOverInfo,
      serverNow: Date.now()
    };
  }

  broadcastRoomState() {
    for (const p of this.players.values()) {
      if (p.isAI || !p.connected) continue;
      this.io.to(p.id).emit('room_state', this.serializeStateFor(p.id));
    }
  }
}

module.exports = GameRoom;
