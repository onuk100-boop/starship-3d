const MAP = require('../shared/mapData');
const AIBotManager = require('./AIBotManager');

const MAX_PLAYERS = 8;
const BASE_SPEED = 5.0; // meters per second

class GameRoom {
  constructor(code, io, onEmpty) {
    this.code = code;
    this.io = io;
    this.onEmpty = onEmpty;

    this.hostId = null;
    this.players = new Map();
    // lobby | intro | playing | meeting_discuss | meeting_vote | voteResult | gameover
    this.phase = 'lobby';

    this.settings = {
      gameMode: 'classic', // 'classic' | 'hide_and_seek'
      hideDuration: 180,   // Hide & Seek timer in seconds (120 / 180 / 240)
      impostorCount: 1,
      allowAiImpostor: true,
      visualTasks: true, // 확시 (의무실 스캔 3D 이펙트) ON/OFF!
      killCooldown: 20,
      moveSpeed: 1.0,
      tasksPerCrew: 4
    };

    this.hideStartReleaseAt = 0;
    this.hideEndTime = 0;
    this.finalHideAnnounced = false;
    this.seekerReleasedAnnounced = false;

    this.deadBodies = [];
    this.sabotage = null; // { type: 'lights'|'reactor'|'o2', startTime, endTime, fixedPanels: [] }
    this.reactorHolds = { reactor_top: new Set(), reactor_bot: new Set() };
    this.soloHoldSince = 0;
    this.sabotageCooldownEnd = 0;
    this.lockedDoors = {}; // roomId -> unlockTimestampMs (10s lock!)
    this.doorCooldowns = {}; // roomId -> independent cooldownEndTimestampMs per room!
    this.emergencyCooldownEnd = 0;

    this.meetingInfo = null;
    this.votingStartTime = 0;
    this.votes = new Map();
    this.chatLog = [];
    this.voteResult = null;
    this.gameOverInfo = null;

    this.aiManager = new AIBotManager(this);
    this.lastTick = Date.now();
    this.tickInterval = setInterval(() => this.tick(), 50);
    this.phaseTimer = null;
  }

  destroy() {
    clearInterval(this.tickInterval);
    if (this.phaseTimer) clearTimeout(this.phaseTimer);
  }

  isHideAndSeek() {
    return this.settings.gameMode === 'hide_and_seek';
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
    for (const [oldId, existing] of this.players.entries()) {
      if (!existing.isAI && existing.sessionId && existing.sessionId === sessionId) {
        this.players.delete(oldId);
        existing.id = socket.id;
        existing.connected = true;
        existing.disconnectTime = null;
        if (name && name.trim()) existing.name = name.trim().slice(0, 12);
        this.players.set(socket.id, existing);
        if (this.hostId === oldId) this.hostId = socket.id;

        if (this.votes.has(oldId)) {
          const v = this.votes.get(oldId);
          this.votes.delete(oldId);
          this.votes.set(socket.id, v);
        }
        for (const [vid, tid] of this.votes.entries()) {
          if (tid === oldId) this.votes.set(vid, socket.id);
        }
        this.clearReactorHoldFor(oldId);
        if (this.meetingInfo && this.meetingInfo.callerId === oldId) {
          this.meetingInfo.callerId = socket.id;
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
      scanning: false,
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

    this.clearReactorHoldFor(socketId);

    if (this.phase !== 'lobby' && !forceImmediate && !p.isAI) {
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
      if (this.phase === 'playing' || this.phase === 'meeting_discuss' || this.phase === 'meeting_vote') {
        this.checkWinCondition();
        if (this.phase === 'meeting_vote') this.checkAllVotesCast();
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
      scanning: false,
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
    if (partial.gameMode === 'classic' || partial.gameMode === 'hide_and_seek') {
      this.settings.gameMode = partial.gameMode;
    }
    if (partial.hideDuration !== undefined) {
      this.settings.hideDuration = Math.max(90, Math.min(300, Number(partial.hideDuration) || 180));
    }
    if (partial.impostorCount !== undefined) {
      this.settings.impostorCount = Math.max(1, Math.min(2, Number(partial.impostorCount) || 1));
    }
    if (partial.allowAiImpostor !== undefined) {
      this.settings.allowAiImpostor = Boolean(partial.allowAiImpostor);
    }
    if (partial.visualTasks !== undefined) {
      this.settings.visualTasks = Boolean(partial.visualTasks);
    }
    if (partial.killCooldown !== undefined) {
      this.settings.killCooldown = Math.max(10, Math.min(45, Number(partial.killCooldown) || 20));
    }
    if (partial.moveSpeed !== undefined) {
      this.settings.moveSpeed = Math.max(0.75, Math.min(1.6, Number(partial.moveSpeed) || 1.0));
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
    let candidates = this.settings.allowAiImpostor
      ? [...allPlayers]
      : allPlayers.filter(p => !p.isAI);

    if (candidates.length === 0) candidates = [...allPlayers];

    const hideMode = this.isHideAndSeek();
    const maxImpostors = hideMode ? 1 : (allPlayers.length >= 5 ? this.settings.impostorCount : 1);
    const impCount = Math.min(maxImpostors, candidates.length);

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const impostorIds = new Set(candidates.slice(0, impCount).map(p => p.id));

    const now = Date.now();
    this.deadBodies = [];
    this.sabotage = null;
    this.clearAllReactorHolds();
    this.lockedDoors = {};
    this.doorCooldowns = {};
    for (const rid of Object.keys(MAP.DOOR_ROOMS)) {
      this.doorCooldowns[rid] = now + 10000;
    }
    this.sabotageCooldownEnd = now + 15000;
    this.emergencyCooldownEnd = now + 15000;
    this.hideStartReleaseAt = 0;
    this.hideEndTime = 0;
    this.finalHideAnnounced = false;
    this.seekerReleasedAnnounced = false;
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
      p.ventUsesLeft = hideMode && p.role === 'crewmate' ? 1 : 0;
      p.ventExitAt = 0;
      p.watchingCCTV = false;
      p.scanning = false;
      p.emergencyUsed = false;
      p.killCooldownEnd = hideMode
        ? (now + 3800 + 10000)
        : (now + this.settings.killCooldown * 1000 + 3500);

      const shuffledTasks = [...MAP.TASKS].sort(() => Math.random() - 0.5);
      p.tasks = shuffledTasks.slice(0, this.settings.tasksPerCrew).map(t => ({
        id: t.id,
        completed: false
      }));
    });

    this.phase = 'intro';
    this.aiManager.initForMatch();
    this.broadcastRoomState();

    const impostorList = allPlayers
      .filter(p => p.role === 'impostor')
      .map(p => ({ id: p.id, name: p.name, color: p.color }));

    for (const p of allPlayers) {
      if (p.isAI) continue;
      this.io.to(p.id).emit('role_reveal', {
        role: p.role,
        gameMode: this.settings.gameMode,
        impostors: (p.role === 'impostor' || hideMode) ? impostorList : [],
        impostorCount: impostorList.length,
        tasks: p.tasks
      });
    }

    if (this.phaseTimer) clearTimeout(this.phaseTimer);
    this.phaseTimer = setTimeout(() => {
      if (this.phase !== 'intro') return;
      this.phase = 'playing';
      if (this.isHideAndSeek()) {
        const playNow = Date.now();
        this.hideStartReleaseAt = playNow + 10000;
        this.hideEndTime = playNow + 10000 + (this.settings.hideDuration || 180) * 1000;
        this.finalHideAnnounced = false;
        this.seekerReleasedAnnounced = false;
        for (const pl of this.players.values()) {
          if (pl.role === 'impostor') pl.killCooldownEnd = this.hideStartReleaseAt;
        }
        this.io.to(this.code).emit('toast', { text: '🏃 숨바꼭질 시작! 10초 동안 빨리 숨으세요!', tone: 'warn' });
      }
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
    this.clearAllReactorHolds();
    this.lockedDoors = {};
    this.doorCooldowns = {};
    this.hideStartReleaseAt = 0;
    this.hideEndTime = 0;
    this.finalHideAnnounced = false;
    this.seekerReleasedAnnounced = false;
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

    // In Hide & Seek, Seeker is frozen in Cafeteria during the initial 10s hide countdown!
    if (this.isHideAndSeek() && p.role === 'impostor' && Date.now() < this.hideStartReleaseAt) {
      return;
    }

    const x = Number(data.x);
    const z = Number(data.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;

    const dx = x - p.x;
    const dz = z - p.z;
    const dist = Math.hypot(dx, dz);
    const maxStep = this.isHideAndSeek() ? 3.2 : 2.6;
    let nx = x;
    let nz = z;
    if (dist > maxStep) {
      nx = p.x + (dx / dist) * maxStep;
      nz = p.z + (dz / dist) * maxStep;
    }

    // BOTH living players AND ghosts collide with walls, locked doors, and all furniture!
    // Ghosts ONLY pass through other players. Substepped from (p.x, p.z) so wall clipping is impossible!
    const resolved = MAP.resolveCollision(nx, nz, MAP.PLAYER_RADIUS, this.lockedDoors, p.x, p.z);
    p.x = resolved.x;
    p.z = resolved.z;

    if (Number.isFinite(Number(data.yaw))) p.yaw = Number(data.yaw);
    if (Number.isFinite(Number(data.pitch))) p.pitch = Number(data.pitch);

    // Release reactor hold if player walked away
    if (this.sabotage && this.sabotage.type === 'reactor') {
      for (const panel of MAP.SABOTAGES.reactor.panels) {
        if (this.reactorHolds[panel.id].has(playerId)) {
          if (Math.hypot(panel.pos.x - p.x, panel.pos.z - p.z) > 3.2) {
            this.setReactorHold(playerId, panel.id, false);
          }
        }
      }
    }
  }

  completeTask(playerId, taskId) {
    if (this.phase !== 'playing') return false;
    const p = this.players.get(playerId);
    // Both living crewmates AND crewmate ghosts can complete tasks!
    if (!p || p.role !== 'crewmate') return false;
    const task = p.tasks.find(t => t.id === taskId && !t.completed);
    if (!task) return false;

    const def = MAP.TASKS.find(t => t.id === taskId);
    if (def) {
      const dist = Math.hypot(def.pos.x - p.x, def.pos.z - p.z);
      if (dist > 3.8) return false;
    }

    const wasAllDone = p.tasks.every(t => t.completed);
    task.completed = true;
    const nowAllDone = p.tasks.every(t => t.completed);

    if (!p.isAI) {
      this.io.to(p.id).emit('task_completed', { taskId, tasks: p.tasks, allDone: nowAllDone });
    }
    if (this.isHideAndSeek() && this.hideEndTime > 0) {
      // Authentic Hide & Seek: completing a task reduces remaining survival timer by 10 seconds!
      this.hideEndTime = Math.max(Date.now() + 1000, this.hideEndTime - 10000);
      this.io.to(this.code).emit('toast', { text: '⚡ 미션 완료! 숨바꼭질 남은 시간 -10초!', tone: 'good' });
    } else if (!wasAllDone && nowAllDone) {
      this.io.to(this.code).emit('toast', { text: '✅ 시민 1명이 모든 미션을 완료했습니다! (+1칸)', tone: 'good' });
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
    if (this.isHideAndSeek() && now < this.hideStartReleaseAt) return false;
    if (now < killer.killCooldownEnd) return false;

    let victim = null;
    if (targetId) {
      const candidate = this.players.get(targetId);
      if (candidate && candidate.alive && !candidate.inVent && candidate.role !== 'impostor') {
        const d = Math.hypot(candidate.x - killer.x, candidate.z - killer.z);
        if (d <= 3.45 && MAP.hasLineOfSight(killer.x, killer.z, candidate.x, candidate.z, this.lockedDoors)) {
          victim = candidate;
        }
      }
    } else {
      let bestDist = 3.45;
      for (const p of this.players.values()) {
        if (!p.alive || p.inVent || p.role === 'impostor' || p.id === killer.id) continue;
        const d = Math.hypot(p.x - killer.x, p.z - killer.z);
        if (d <= bestDist && MAP.hasLineOfSight(killer.x, killer.z, p.x, p.z, this.lockedDoors)) {
          bestDist = d;
          victim = p;
        }
      }
    }

    if (!victim) return false;

    victim.alive = false;
    victim.watchingCCTV = false;
    victim.scanning = false;
    this.clearReactorHoldFor(victim.id);
    killer.killCooldownEnd = this.isHideAndSeek()
      ? (now + 3000)
      : (now + this.settings.killCooldown * 1000);

    // Step killer slightly toward victim (strict collision against walls, diagonal walls, doors & furniture)
    const midX = killer.x + (victim.x - killer.x) * 0.45;
    const midZ = killer.z + (victim.z - killer.z) * 0.45;
    const resolved = MAP.resolveCollision(midX, midZ, MAP.PLAYER_RADIUS, this.lockedDoors, killer.x, killer.z);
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

    // Notify AI manager of the kill so Detective AIs on CCTV or nearby eyewitnesses react immediately!
    this.aiManager.onKillEvent?.({
      killerId: killer.id,
      killerName: killer.name,
      victimId: victim.id,
      victimName: victim.name,
      x: victim.x,
      z: victim.z,
      roomName: body.roomName,
      body
    });

    // Emit dramatic slice kill event to everyone for 3D slice animation!
    this.io.to(this.code).emit('kill_event', {
      killerId: killer.id,
      killerName: killer.name,
      killerColor: killer.color,
      victimId: victim.id,
      victimName: victim.name,
      victimColor: victim.color,
      x: victim.x,
      z: victim.z,
      body
    });

    if (!victim.isAI) {
      this.io.to(victim.id).emit('you_died', {
        killerId: killer.id,
        killerName: killer.name,
        killerColor: killer.color,
        victimColor: victim.color,
        victimName: victim.name
      });
    }
    if (!killer.isAI) {
      this.io.to(killer.id).emit('kill_confirmed', { killCooldownEnd: killer.killCooldownEnd });
    }

    this.broadcastCCTVStatus();
    // Broadcast updated state so newly dead ghost immediately sees who the Impostors are!
    this.broadcastRoomState();
    this.checkWinCondition();
    return true;
  }

  handleVent(playerId, action, targetVentId = null) {
    if (this.phase !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;

    const hideMode = this.isHideAndSeek();
    // Classic: Impostors only. Hide & Seek: Survivors (Crewmates) only (up to 3 hides, 8s max, no switching)!
    if (hideMode) {
      if (p.role !== 'crewmate') return;
    } else {
      if (p.role !== 'impostor') return;
    }

    if (action === 'toggle') {
      if (p.inVent) {
        const curVent = MAP.VENTS.find(v => v.id === p.inVent);
        if (curVent) {
          p.x = curVent.pos.x;
          p.z = curVent.pos.z;
        }
        p.inVent = null;
        p.ventExitAt = 0;
        if (curVent) {
          this.io.to(this.code).emit('vent_fx', {
            playerId: p.id,
            ventId: curVent.id,
            action: 'exit',
            color: p.color,
            x: curVent.pos.x,
            z: curVent.pos.z
          });
        }
      } else {
        if (hideMode && (p.ventUsesLeft || 0) <= 0) {
          if (!p.isAI) this.io.to(p.id).emit('toast', { text: '벤트 숨기(1회)를 이미 사용했습니다!', tone: 'warn' });
          return;
        }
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
          p.scanning = false;
          p.x = nearest.pos.x;
          p.z = nearest.pos.z;
          if (hideMode) {
            p.ventUsesLeft = Math.max(0, (p.ventUsesLeft || 0) - 1);
            p.ventExitAt = Date.now() + 8000; // Max 8s hide in Hide & Seek!
          }
          this.io.to(this.code).emit('vent_fx', {
            playerId: p.id,
            ventId: nearest.id,
            action: 'enter',
            color: p.color,
            x: nearest.pos.x,
            z: nearest.pos.z
          });
        }
      }
    } else if (action === 'switch' && p.inVent && !hideMode) {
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
        z: p.z,
        killCooldownEnd: p.killCooldownEnd,
        ventUsesLeft: p.ventUsesLeft ?? 0,
        ventExitAt: p.ventExitAt || 0
      });
    }
  }

  setScanning(playerId, active) {
    if (this.phase !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || p.role !== 'crewmate') return;
    // Only broadcast visual scan hologram when Host enabled visualTasks (확시 ON)!
    p.scanning = Boolean(active && this.settings.visualTasks);
  }

  getMaxDoorUnlockTime(now = Date.now()) {
    let maxEnd = 0;
    for (const unlockAt of Object.values(this.lockedDoors)) {
      if (unlockAt > now && unlockAt > maxEnd) maxEnd = unlockAt;
    }
    return maxEnd;
  }

  lockDoor(playerId, roomId) {
    if (this.phase !== 'playing' || this.isHideAndSeek()) return false;
    const p = this.players.get(playerId);
    // Both living Impostors AND Ghost Impostors can lock doors from the minimap!
    if (!p || p.role !== 'impostor') return false;
    if (!MAP.DOOR_ROOMS[roomId]) return false;

    const now = Date.now();
    if (this.lockedDoors[roomId] && this.lockedDoors[roomId] > now) {
      return false;
    }
    const roomCdEnd = this.doorCooldowns[roomId] || 0;
    if (now < roomCdEnd) {
      const left = Math.ceil((roomCdEnd - now) / 1000);
      if (!p.isAI) {
        this.io.to(p.id).emit('toast', { text: `${MAP.DOOR_ROOMS[roomId].name} 문 쿨타임: ${left}초 남음`, tone: 'warn' });
      }
      return false;
    }

    this.lockedDoors[roomId] = now + 10000;   // This room's doors lock for 10 seconds!
    this.doorCooldowns[roomId] = now + 30000; // Independent per-room 30s timer (10s locked + 20s cooldown, authentic Skeld!)

    // Safely push any player/AI currently standing inside the closing doorway out to the nearest open side!
    for (const pl of this.players.values()) {
      if (pl.inVent) continue;
      const ej = MAP.ejectFromDoor(pl.x, pl.z, roomId);
      if (ej.ejected) {
        pl.x = ej.x;
        pl.z = ej.z;
      }
    }

    this.io.to(this.code).emit('doors_update', {
      lockedDoors: this.lockedDoors,
      doorCooldowns: this.doorCooldowns,
      justLockedRoom: roomId
    });
    return true;
  }

  setCCTV(playerId, active) {
    if (this.phase !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive || p.inVent) return;

    if (active) {
      // Cannot use Security CCTV while Communications Sabotage is active!
      if (this.sabotage && this.sabotage.type === 'comms') {
        if (!p.isAI) this.io.to(p.id).emit('toast', { text: '📡 통신 장애로 CCTV를 사용할 수 없습니다! 통신실에서 복구하세요.', tone: 'warn' });
        return;
      }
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

  // ================= AUTHENTIC 3-TYPE SKELD SABOTAGE =================
  clearAllReactorHolds() {
    this.reactorHolds.reactor_top.clear();
    this.reactorHolds.reactor_bot.clear();
    this.soloHoldSince = 0;
  }

  clearReactorHoldFor(playerId) {
    let changed = false;
    if (this.reactorHolds.reactor_top.delete(playerId)) changed = true;
    if (this.reactorHolds.reactor_bot.delete(playerId)) changed = true;
    if (changed && this.sabotage && this.sabotage.type === 'reactor') {
      this.broadcastSabotageUpdate();
    }
  }

  serializeSabotage() {
    if (!this.sabotage) return null;
    return {
      type: this.sabotage.type,
      startTime: this.sabotage.startTime,
      endTime: this.sabotage.endTime,
      fixedPanels: this.sabotage.fixedPanels || [],
      reactorHolds: {
        reactor_top: this.reactorHolds.reactor_top.size,
        reactor_bot: this.reactorHolds.reactor_bot.size
      }
    };
  }

  broadcastSabotageUpdate() {
    this.io.to(this.code).emit('sabotage_update', {
      sabotage: this.serializeSabotage(),
      sabotageCooldownEnd: this.sabotageCooldownEnd
    });
  }

  triggerSabotage(playerId, type) {
    if (this.phase !== 'playing' || this.isHideAndSeek()) return false;
    const p = this.players.get(playerId);
    // Both living Impostors AND Ghost Impostors can trigger major sabotages!
    if (!p || p.role !== 'impostor') return false;
    if (this.sabotage) return false;
    const now = Date.now();
    // Cannot trigger Sabotage while ANY door lock is currently active!
    const doorUnlockAt = this.getMaxDoorUnlockTime(now);
    if (doorUnlockAt > now) {
      const left = Math.ceil((doorUnlockAt - now) / 1000);
      if (!p.isAI) {
        this.io.to(p.id).emit('toast', { text: `문 잠금 중에는 사보타지를 사용할 수 없습니다! (${left}초 후 가능)`, tone: 'warn' });
      }
      return false;
    }
    if (now < this.sabotageCooldownEnd) {
      const left = Math.ceil((this.sabotageCooldownEnd - now) / 1000);
      if (!p.isAI) this.io.to(p.id).emit('toast', { text: `사보타지 쿨타임: ${left}초 남음`, tone: 'warn' });
      return false;
    }
    if (!MAP.SABOTAGES[type]) return false;

    const sabDef = MAP.SABOTAGES[type];
    this.clearAllReactorHolds();
    this.sabotage = {
      type,
      startTime: now,
      endTime: sabDef.duration ? now + sabDef.duration * 1000 : null,
      fixedPanels: []
    };
    // Communications sabotage immediately kicks everyone off CCTV and turns off hallway camera LEDs!
    if (type === 'comms') {
      for (const pl of this.players.values()) {
        if (pl.watchingCCTV) pl.watchingCCTV = false;
      }
      this.broadcastCCTVStatus();
    }
    this.broadcastSabotageUpdate();
    return true;
  }

  resolveSabotage(fixerName, label) {
    this.sabotage = null;
    this.clearAllReactorHolds();
    this.sabotageCooldownEnd = Date.now() + 30000; // 30s cooldown after sabotage!
    this.broadcastSabotageUpdate();
    this.io.to(this.code).emit('toast', { text: `${fixerName}님이 ${label}을(를) 복구했습니다!`, tone: 'good' });
  }

  fixSabotagePanel(playerId, panelId) {
    if (this.phase !== 'playing' || !this.sabotage) return false;
    const p = this.players.get(playerId);
    if (!p || !p.alive) return false;

    const sabDef = MAP.SABOTAGES[this.sabotage.type];
    if (!sabDef) return false;
    const panel = sabDef.panels.find(pn => pn.id === panelId) || sabDef.panels[0];
    if (!panel) return false;

    const d = Math.hypot(panel.pos.x - p.x, panel.pos.z - p.z);
    if (d > 3.5) return false;

    if (this.sabotage.type === 'lights' || this.sabotage.type === 'comms') {
      this.resolveSabotage(p.name, sabDef.name);
      return true;
    }

    if (this.sabotage.type === 'o2') {
      if (!this.sabotage.fixedPanels.includes(panel.id)) {
        this.sabotage.fixedPanels.push(panel.id);
      }
      if (this.sabotage.fixedPanels.length >= 2) {
        this.resolveSabotage(p.name, sabDef.name);
      } else {
        this.broadcastSabotageUpdate();
        this.io.to(this.code).emit('toast', { text: `✅ ${panel.label} 복구 완료! (1/2) 남은 1곳도 복구하세요!`, tone: 'good' });
      }
      return true;
    }

    return false;
  }

  setReactorHold(playerId, panelId, holding) {
    if (this.phase !== 'playing' || !this.sabotage || this.sabotage.type !== 'reactor') return;
    if (panelId !== 'reactor_top' && panelId !== 'reactor_bot') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;

    const panel = MAP.SABOTAGES.reactor.panels.find(pn => pn.id === panelId);
    if (!panel) return;

    if (holding) {
      if (Math.hypot(panel.pos.x - p.x, panel.pos.z - p.z) > 3.4) return;
      this.reactorHolds[panelId].add(playerId);
    } else {
      this.reactorHolds[panelId].delete(playerId);
    }

    const topHeld = this.reactorHolds.reactor_top.size > 0;
    const botHeld = this.reactorHolds.reactor_bot.size > 0;

    if (topHeld && botHeld) {
      this.resolveSabotage(p.name, MAP.SABOTAGES.reactor.name);
      return;
    }

    this.broadcastSabotageUpdate();
  }

  // ================= REPORT, EMERGENCY & NO-TIMER HOST-DRIVEN VOTING =================
  attemptReportOrEmergency(playerId, mode) {
    if (this.phase !== 'playing' || this.isHideAndSeek()) return;
    const p = this.players.get(playerId);
    if (!p || !p.alive || p.inVent) return;

    if (mode === 'report') {
      let nearestBody = null;
      let minD = 4.2;
      for (const body of this.deadBodies) {
        const d = Math.hypot(body.x - p.x, body.z - p.z);
        if (d < minD && MAP.hasLineOfSight(p.x, p.z, body.x, body.z, this.lockedDoors)) {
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
    if (this.phase !== 'playing' || this.isHideAndSeek()) return;
    const caller = this.players.get(callerId);
    if (!caller) return;

    // Start in discussion phase — NO time limit! Host clicks '진행(투표 시작)' when ready!
    this.phase = 'meeting_discuss';
    this.sabotage = null;
    this.clearAllReactorHolds();
    this.lockedDoors = {};
    this.deadBodies = [];
    this.votes.clear();
    this.voteResult = null;
    this.chatLog = [];

    this.lastMeetingBodyRoom = body ? body.roomName : null;

    // Do NOT expose report location (roomName) on the report/meeting screen! Players & AI discuss it in chat.
    this.meetingInfo = {
      callerId: caller.id,
      callerName: caller.name,
      callerColor: caller.color,
      reason,
      victimName: body ? body.victimName : null,
      victimColor: body ? body.color : null
    };

    let idx = 0;
    for (const p of this.players.values()) {
      p.inVent = null;
      p.watchingCCTV = false;
      p.scanning = false;
      const sp = MAP.SPAWN_POINTS[idx % MAP.SPAWN_POINTS.length];
      p.x = sp.x;
      p.z = sp.z;
      p.yaw = sp.yaw;
      idx++;
    }

    this.aiManager.onMeetingStart();
    this.broadcastSabotageUpdate();
    this.broadcastCCTVStatus();
    this.broadcastRoomState();
  }

  // Host (even if dead!) clicks '진행 (투표 시작)' -> opens voting with no timer!
  startVoting(requesterId) {
    if (requesterId !== this.hostId) return;
    if (this.phase !== 'meeting_discuss') return;
    this.phase = 'meeting_vote';
    this.votingStartTime = Date.now();
    this.votes.clear();
    this.aiManager.onVotingStart();
    this.broadcastRoomState();
  }

  addChatMessage(playerId, text) {
    if (this.phase !== 'meeting_discuss' && this.phase !== 'meeting_vote' && this.phase !== 'voteResult' && this.phase !== 'lobby') return;
    const p = this.players.get(playerId);
    if (!p) return;

    // Dead players CANNOT chat during meetings!
    if (this.phase !== 'lobby' && !p.alive) return;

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
    this.io.to(this.code).emit('chat_message', entry);

    // Let AI bots read chat messages during meetings to defend themselves, answer location questions & deduce!
    if (this.phase === 'meeting_discuss' || this.phase === 'meeting_vote') {
      this.aiManager.onChatMessage?.(entry);
    }
  }

  castVote(voterId, targetId) {
    if (this.phase !== 'meeting_vote') return;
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

    this.checkAllVotesCast();
  }

  checkAllVotesCast() {
    if (this.phase !== 'meeting_vote') return;
    const alivePlayers = Array.from(this.players.values()).filter(p => p.alive);
    if (alivePlayers.length > 0 && alivePlayers.every(p => this.votes.has(p.id))) {
      if (this.phaseTimer) clearTimeout(this.phaseTimer);
      this.phaseTimer = setTimeout(() => this.finalizeVoting(), 1000);
    }
  }

  finalizeVoting() {
    if (this.phase !== 'meeting_vote') return;
    this.phase = 'voteResult';

    const tally = {};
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

      const now = Date.now();
      this.phase = 'playing';
      this.emergencyCooldownEnd = now + 15000;
      this.sabotageCooldownEnd = now + 15000;
      this.lockedDoors = {};
      this.doorCooldowns = {};
      for (const rid of Object.keys(MAP.DOOR_ROOMS)) {
        this.doorCooldowns[rid] = now + 10000;
      }
      for (const p of this.players.values()) {
        if (p.role === 'impostor') {
          p.killCooldownEnd = now + this.settings.killCooldown * 1000;
        }
      }
      this.aiManager.onRoundResume();
      this.broadcastRoomState();
    }, 5200);
  }

  // Segmented Task Gauge: 1 segment per Crewmate (non-impostor), fills when that crewmate completes ALL their tasks!
  getTaskProgress() {
    let crewTotal = 0;
    let crewCompleted = 0;
    let totalTasks = 0;
    let doneTasks = 0;

    for (const p of this.players.values()) {
      if (p.role === 'crewmate') {
        crewTotal++;
        const pDone = p.tasks.filter(t => t.completed).length;
        totalTasks += p.tasks.length;
        doneTasks += pDone;
        if (p.tasks.length > 0 && pDone >= p.tasks.length) {
          crewCompleted++;
        }
      }
    }

    return {
      crewCompleted,
      crewTotal,
      done: doneTasks,
      total: totalTasks,
      ratio: crewTotal > 0 ? crewCompleted / crewTotal : 0
    };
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

    if (this.isHideAndSeek()) {
      const now = Date.now();
      if (aliveImps.length === 0) {
        winner = 'crewmate';
        reason = '술래가 게임을 떠나 생존자들이 승리했습니다!';
      } else if (aliveCrew.length === 0) {
        winner = 'impostor';
        reason = '술래가 제한 시간 안에 모든 생존자를 찾아냈습니다!';
      } else if (this.hideEndTime > 0 && now >= this.hideEndTime) {
        winner = 'crewmate';
        reason = '제한 시간 종료! 생존자들이 끝까지 살아남았습니다!';
      } else if (taskProg.crewTotal > 0 && taskProg.crewCompleted >= taskProg.crewTotal) {
        winner = 'crewmate';
        reason = '생존자들이 모든 미션을 완료해 탈출했습니다!';
      }
    } else if (aliveImps.length === 0) {
      winner = 'crewmate';
      reason = '모든 임포스터를 찾아 추방했습니다!';
    } else if (taskProg.crewTotal > 0 && taskProg.crewCompleted >= taskProg.crewTotal) {
      winner = 'crewmate';
      reason = '모든 시민이 미션을 완벽하게 완료했습니다!';
    } else if (aliveImps.length >= aliveCrew.length && all.length > 2) {
      winner = 'impostor';
      reason = '임포스터가 우주선을 장악했습니다!';
    } else if (aliveCrew.length === 0) {
      winner = 'impostor';
      reason = '생존한 시민이 모두 제거되었습니다!';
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
    this.clearAllReactorHolds();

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

    for (const p of Array.from(this.players.values())) {
      if (!p.isAI && !p.connected && p.disconnectTime && now - p.disconnectTime > 45000) {
        this.removePlayer(p.id, true);
      }
    }

    // Sabotage countdown + solo-survivor reactor safety fallback
    if (this.phase === 'playing' && this.sabotage) {
      if (this.sabotage.type === 'reactor') {
        const aliveCrewCount = Array.from(this.players.values()).filter(p => p.alive && p.role === 'crewmate').length;
        const anyHeld = this.reactorHolds.reactor_top.size > 0 || this.reactorHolds.reactor_bot.size > 0;
        if (aliveCrewCount <= 1 && anyHeld) {
          if (!this.soloHoldSince) this.soloHoldSince = now;
          else if (now - this.soloHoldSince >= 2500) {
            this.resolveSabotage('생존자', MAP.SABOTAGES.reactor.name);
          }
        } else {
          this.soloHoldSince = 0;
        }
      }

      if (this.sabotage && this.sabotage.endTime && now >= this.sabotage.endTime) {
        const msg = this.sabotage.type === 'o2'
          ? '산소 고갈 경보를 시간 내에 복구하지 못했습니다!'
          : '원자로 융해를 시간 내에 막지 못했습니다!';
        this.endGame('impostor', msg);
        return;
      }
    }

    // Expire 10s locked doors & pause kill cooldown while inside a vent (authentic Among Us!)
    if (this.phase === 'playing') {
      let doorsChanged = false;
      for (const [roomId, unlockAt] of Object.entries(this.lockedDoors)) {
        if (now >= unlockAt) {
          delete this.lockedDoors[roomId];
          doorsChanged = true;
        }
      }
      if (doorsChanged) {
        this.io.to(this.code).emit('doors_update', {
          lockedDoors: this.lockedDoors,
          doorCooldowns: this.doorCooldowns
        });
      }
      for (const p of this.players.values()) {
        if (p.alive && p.role === 'impostor' && p.inVent && p.killCooldownEnd > now) {
          p.killCooldownEnd += Math.round(dt * 1000);
        }
        // Hide & Seek: auto-eject survivor from vent after 8s hide limit!
        if (this.isHideAndSeek() && p.alive && p.role === 'crewmate' && p.inVent && p.ventExitAt && now >= p.ventExitAt) {
          this.handleVent(p.id, 'toggle');
        }
      }

      // Hide & Seek timer: Seeker release, Final Hide (45s), and Survival Victory!
      if (this.isHideAndSeek() && this.hideEndTime > 0) {
        if (!this.seekerReleasedAnnounced && now >= this.hideStartReleaseAt) {
          this.seekerReleasedAnnounced = true;
          this.io.to(this.code).emit('toast', { text: '🔪 술래 출발!! 모두 도망치세요!', tone: 'danger' });
        }
        if (!this.finalHideAnnounced && this.hideEndTime - now <= 45000 && now >= this.hideStartReleaseAt) {
          this.finalHideAnnounced = true;
          this.io.to(this.code).emit('toast', { text: '🔥 파이널 하이드 (마지막 45초)! 술래 속도 증가 + 생존자 레이더 발동!', tone: 'danger' });
        }
        if (now >= this.hideEndTime) {
          if (this.checkWinCondition()) return;
        }
      }
    }

    this.aiManager.tick(dt);

    if (this.phase === 'playing') {
      const positions = [];
      const adminCounts = {};
      for (const p of this.players.values()) {
        positions.push({
          id: p.id,
          x: Number(p.x.toFixed(2)),
          z: Number(p.z.toFixed(2)),
          yaw: Number(p.yaw.toFixed(2)),
          alive: p.alive,
          inVent: Boolean(p.inVent),
          watchingCCTV: p.watchingCCTV,
          scanning: Boolean(p.scanning)
        });
        if (p.alive && !p.inVent) {
          const rm = MAP.getRoomAtWorld(p.x, p.z);
          if (rm && rm.id !== '.') {
            adminCounts[rm.id] = (adminCounts[rm.id] || 0) + 1;
          }
        }
      }
      this.io.to(this.code).emit('world_tick', {
        t: now,
        players: positions,
        sabotage: this.serializeSabotage(),
        lockedDoors: this.lockedDoors,
        adminCounts,
        hideState: this.isHideAndSeek()
          ? { releaseAt: this.hideStartReleaseAt, endTime: this.hideEndTime, finalHide: this.finalHideAnnounced }
          : null
      });
    }
  }

  serializeStateFor(viewerId) {
    const viewer = this.players.get(viewerId);
    const isImpostor = viewer && viewer.role === 'impostor';
    const isGhost = viewer && !viewer.alive;
    // Ghosts CAN see who the Impostor(s) are; in Hide & Seek, EVERYONE sees who the Seeker is!
    const revealAllRoles = this.phase === 'gameover' || isGhost || this.isHideAndSeek();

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
      sabotage: this.serializeSabotage(),
      sabotageCooldownEnd: this.sabotageCooldownEnd,
      lockedDoors: this.lockedDoors,
      doorCooldowns: this.doorCooldowns,
      emergencyCooldownEnd: this.emergencyCooldownEnd,
      taskProgress: this.getTaskProgress(),
      myTasks: viewer ? viewer.tasks : [],
      myKillCooldownEnd: viewer ? viewer.killCooldownEnd : 0,
      myEmergencyUsed: viewer ? viewer.emergencyUsed : false,
      myInVent: viewer ? viewer.inVent : null,
      myVentUsesLeft: viewer ? (viewer.ventUsesLeft ?? 0) : 0,
      myVentExitAt: viewer ? (viewer.ventExitAt || 0) : 0,
      hideState: this.isHideAndSeek()
        ? { releaseAt: this.hideStartReleaseAt, endTime: this.hideEndTime, finalHide: this.finalHideAnnounced }
        : null,
      meetingInfo: this.meetingInfo,
      votedIds: Array.from(this.votes.keys()),
      voteResult: this.voteResult,
      chatLog: this.chatLog,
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
