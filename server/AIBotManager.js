const MAP = require('../shared/mapData');

const AI_NAMES = [
  '민수(AI)', '지우(AI)', '현우(AI)', '서연(AI)', '도윤(AI)', '하은(AI)', '준서(AI)', '수빈(AI)'
];

// Key patrol points around The Skeld (all safely walkable room interiors)
const PATROL_SPOTS = [
  { room: 'M', name: '의무실', pos: { x: 24.0, z: 24.8 } },
  { room: 'L', name: '전기실', pos: { x: 26.8, z: 49.4 } },
  { room: 'A', name: '관리실', pos: { x: 54.4, z: 37.8 } },
  { room: 'T', name: '창고', pos: { x: 43.2, z: 54.0 } },
  { room: 'R', name: '원자로', pos: { x: 7.4, z: 30.0 } },
  { room: 'U', name: '상부 엔진', pos: { x: 16.6, z: 10.2 } },
  { room: 'D', name: '하부 엔진', pos: { x: 16.6, z: 52.0 } },
  { room: 'W', name: '무기고', pos: { x: 73.8, z: 15.2 } },
  { room: 'O', name: '산소실', pos: { x: 66.2, z: 28.4 } },
  { room: 'N', name: '항해실', pos: { x: 81.6, z: 32.0 } },
  { room: 'H', name: '실드', pos: { x: 74.6, z: 52.0 } },
  { room: 'K', name: '통신실', pos: { x: 66.0, z: 62.6 } },
  { room: 'C', name: '식당', pos: { x: MAP.CAFETERIA_OCTAGON.cx, z: MAP.CAFETERIA_OCTAGON.cz + 6.4 } }
];

const FAKE_ALIBI_ROOMS = [
  '상부 엔진', '하부 엔진', '의무실', '관리실', '무기고', '산소실', '항해실', '창고', '실드', '통신실', '전기실'
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getBaseName(name) {
  return String(name || '').replace(/\(AI\)$/i, '').trim();
}

class AIBotManager {
  constructor(room) {
    this.room = room;
    this.brains = new Map();
    this.meetingContext = {
      bodyRoomStated: false,
      callerId: null,
      skipMentions: 0,
      calledOutSuspects: new Map() // targetId -> weight
    };
  }

  getNextAiName() {
    const used = new Set(Array.from(this.room.players.values()).map(p => p.name));
    for (const name of AI_NAMES) {
      if (!used.has(name)) return name;
    }
    return `봇${Math.floor(Math.random() * 90 + 10)}(AI)`;
  }

  // Assign random personalities:
  // - Crewmate AI: 'detective' (1 to max 2 per room) vs 'tasker' (remaining crew AIs)
  // - Impostor AI: cover style 'fake_tasker' or 'fake_detective'
  initForMatch() {
    this.brains.clear();
    const now = Date.now();

    const aiPlayers = Array.from(this.room.players.values()).filter(p => p.isAI);
    const crewAIs = aiPlayers.filter(p => p.role === 'crewmate');
    // Shuffle crew AIs to assign Detective role fairly & randomly
    for (let i = crewAIs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [crewAIs[i], crewAIs[j]] = [crewAIs[j], crewAIs[i]];
    }

    // Strictly 1 to max 2 Detective AIs per room (0 if no crewmate AI exists)
    let detectiveCount = 0;
    if (crewAIs.length === 1) {
      detectiveCount = 1;
    } else if (crewAIs.length >= 2) {
      detectiveCount = Math.random() < 0.55 ? 1 : 2;
    }
    const detectiveIds = new Set(crewAIs.slice(0, detectiveCount).map(p => p.id));

    for (const p of aiPlayers) {
      let personality = 'tasker';
      if (p.role === 'crewmate') {
        personality = detectiveIds.has(p.id) ? 'detective' : 'tasker';
      } else {
        personality = Math.random() < 0.35 ? 'fake_detective' : 'fake_tasker';
      }

      this.brains.set(p.id, {
        personality, // 'tasker' | 'detective' | 'fake_tasker' | 'fake_detective'
        path: [],
        goalPos: null,
        state: 'idle',
        targetTaskId: null,
        targetPanelId: null,
        targetVentId: null,
        ventStep: null,
        ventTimer: 0,
        patrolSpot: null,
        cctvEndTime: 0,
        lastCctvScan: 0,
        lastSightingScan: 0,
        waitUntil: now + 600 + Math.random() * 1400,

        // Anti-stuck tracker
        stuckCheckX: p.x,
        stuckCheckZ: p.z,
        stuckCheckAt: now,
        stuckCount: 0,

        // Memory & deduction
        roomHistory: [{ room: '식당', time: now }],
        sightings: new Map(),      // playerId -> { id, name, room, time, viaCCTV, camName }
        cctvSightings: [],         // recent CCTV log entries
        confirmedCrew: new Set(),  // players seen visibly scanning (확시)
        witnessedKill: null,       // { killerId, killerName, victimId, victimName, roomName, bodyPos, time, viaCCTV, camName }
        fleeingSuspect: null,      // { id, name, room, time }
        suspicion: new Map(),      // playerId -> numeric score
        sawBodyAt: 0,
        sawBodyId: null,

        // Impostor timers
        nextSabotageCheck: now + 12000 + Math.random() * 12000,
        nextDoorCheck: now + 10000 + Math.random() * 12000,
        fakeAlibiRoom: pick(FAKE_ALIBI_ROOMS),

        // Meeting chat & vote state
        chatQueue: [],
        spokenOpening: false,
        defenseRepliesSent: 0,
        sharedCctvInMeeting: false,
        meetingVoteTime: 0
      });
    }
  }

  // ================= CCTV VISION HELPER =================
  isVisibleOnAnyCCTV(x, z) {
    for (const cam of MAP.CCTV_CAMERAS) {
      const distCam = Math.hypot(cam.pos.x - x, cam.pos.z - z);
      const distLook = Math.hypot(cam.lookAt.x - x, cam.lookAt.z - z);
      if ((distCam <= 12.5 || distLook <= 8.5) && MAP.hasLineOfSight(cam.pos.x, cam.pos.z, x, z, this.room.lockedDoors)) {
        return { visible: true, cam };
      }
    }
    return { visible: false, cam: null };
  }

  // ================= REAL-TIME KILL EVENT HOOK =================
  onKillEvent(ev) {
    if (!ev) return;
    const now = Date.now();

    for (const bot of this.room.players.values()) {
      if (!bot.isAI || !bot.alive || bot.role !== 'crewmate') continue;
      const brain = this.brains.get(bot.id);
      if (!brain) continue;

      // 1) Direct Eyewitness (within sight & line of sight)
      const dist = Math.hypot(ev.x - bot.x, ev.z - bot.z);
      if (!bot.watchingCCTV && dist <= 10.5 && MAP.hasLineOfSight(bot.x, bot.z, ev.x, ev.z, this.room.lockedDoors)) {
        this.recordWitnessedKill(bot, brain, ev, false, null, now);
        continue;
      }

      // 2) Detective (or Crewmate) watching Security CCTV sees the kill live!
      if (bot.watchingCCTV) {
        const cctvCheck = this.isVisibleOnAnyCCTV(ev.x, ev.z);
        if (cctvCheck.visible) {
          this.room.setCCTV(bot.id, false);
          this.recordWitnessedKill(bot, brain, ev, true, cctvCheck.cam.name, now);
        }
      }
    }
  }

  recordWitnessedKill(bot, brain, ev, viaCCTV, camName, now) {
    if (bot.scanning) this.room.setScanning(bot.id, false);
    brain.witnessedKill = {
      killerId: ev.killerId,
      killerName: ev.killerName,
      victimId: ev.victimId,
      victimName: ev.victimName,
      roomName: ev.roomName || MAP.getRoomAtWorld(ev.x, ev.z).name,
      bodyPos: { x: ev.x, z: ev.z },
      bodyId: ev.body ? ev.body.id : null,
      time: now,
      viaCCTV,
      camName
    };
    brain.suspicion.set(ev.killerId, 100);
    brain.targetTaskId = null;
    brain.path = [];

    const canEmergency = !bot.emergencyUsed && !this.room.sabotage && now >= this.room.emergencyCooldownEnd;
    if (viaCCTV) {
      // Detective watching CCTV chooses: rush Cafeteria Emergency Button OR rush crime scene to report!
      const goEmergency = canEmergency && Math.random() < 0.52;
      brain.state = goEmergency ? 'rush_emergency' : 'rush_report';
    } else {
      // Direct eyewitness: usually reports body immediately, or runs to emergency if chased
      const goEmergency = canEmergency && Math.random() < 0.25;
      brain.state = goEmergency ? 'rush_emergency' : 'rush_report';
    }
  }

  // ================= MEETING LIFECYCLE =================
  onMeetingStart() {
    const now = Date.now();
    const info = this.room.meetingInfo;
    this.meetingContext = {
      bodyRoomStated: false,
      callerId: info ? info.callerId : null,
      skipMentions: 0,
      calledOutSuspects: new Map()
    };

    for (const p of this.room.players.values()) {
      if (!p.isAI) continue;
      const b = this.brains.get(p.id);
      if (!b) continue;
      b.path = [];
      b.goalPos = null;
      b.state = 'idle';
      b.targetPanelId = null;
      b.targetVentId = null;
      b.ventStep = null;
      b.sawBodyAt = 0;
      b.sawBodyId = null;
      b.chatQueue = [];
      b.spokenOpening = false;
      b.defenseRepliesSent = 0;
      b.sharedCctvInMeeting = false;
      b.meetingVoteTime = 0;

      // Refresh fake alibi for Impostors away from the crime room
      if (p.role === 'impostor') {
        const safeRooms = FAKE_ALIBI_ROOMS.filter(r => r !== this.room.lastMeetingBodyRoom);
        b.fakeAlibiRoom = pick(safeRooms.length > 0 ? safeRooms : FAKE_ALIBI_ROOMS);
      }

      if (!p.alive) continue;

      // Schedule natural staggered opening statements
      const isCaller = info && info.callerId === p.id;
      const isWitness = Boolean(b.witnessedKill && this.isPlayerAlive(b.witnessedKill.killerId) && now - b.witnessedKill.time < 90000);

      let openDelay = 3200 + Math.random() * 5800;
      if (isCaller) openDelay = 1200 + Math.random() * 1100;
      else if (isWitness) openDelay = 1800 + Math.random() * 1400;

      const openingLine = this.buildOpeningStatement(p, b, isCaller);
      if (openingLine) {
        this.queueChat(b, openingLine, openDelay);
      }
    }
  }

  onVotingStart() {
    const now = Date.now();
    for (const p of this.room.players.values()) {
      if (!p.isAI || !p.alive) continue;
      const b = this.brains.get(p.id);
      if (!b) continue;
      b.meetingVoteTime = now + 1800 + Math.random() * 3400;
    }
  }

  onRoundResume() {
    const now = Date.now();
    for (const p of this.room.players.values()) {
      if (!p.isAI) continue;
      const b = this.brains.get(p.id);
      if (!b) continue;
      b.path = [];
      b.goalPos = null;
      b.state = 'idle';
      b.targetTaskId = null;
      b.targetPanelId = null;
      b.targetVentId = null;
      b.ventStep = null;
      b.waitUntil = now + 600 + Math.random() * 1200;
      b.sawBodyAt = 0;
      b.sawBodyId = null;
      b.fleeingSuspect = null;
      b.chatQueue = [];
      b.stuckCount = 0;
      b.stuckCheckX = p.x;
      b.stuckCheckZ = p.z;
      b.stuckCheckAt = now;
      b.roomHistory = [{ room: '식당', time: now }];

      // Clear stale witnessed kill if that killer was already ejected
      if (b.witnessedKill && !this.isPlayerAlive(b.witnessedKill.killerId)) {
        b.witnessedKill = null;
      }
      // Decay old suspicion slightly each round
      for (const [sid, val] of b.suspicion.entries()) {
        if (!this.isPlayerAlive(sid)) {
          b.suspicion.delete(sid);
        } else {
          b.suspicion.set(sid, val * 0.55);
        }
      }
    }
  }

  isPlayerAlive(playerId) {
    const p = this.room.players.get(playerId);
    return Boolean(p && p.alive);
  }

  // ================= MAIN TICK =================
  tick(dt) {
    const now = Date.now();
    if (this.room.phase === 'playing') {
      for (const p of this.room.players.values()) {
        if (!p.isAI) continue;
        this.tickPlayingBot(p, dt, now);
      }
    } else if (this.room.phase === 'meeting_discuss' || this.room.phase === 'meeting_vote') {
      this.tickMeetingBots(now);
    }
  }

  tickPlayingBot(bot, dt, now) {
    const brain = this.brains.get(bot.id);
    if (!brain) return;

    // 0. Ghost AI behavior
    if (!bot.alive) {
      if (bot.role === 'crewmate') {
        this.handleCrewmateTasks(bot, brain, dt, now, false);
      } else {
        // Ghost Impostor AI still helps alive teammates with occasional sabotages/doors!
        this.tickGhostImpostor(bot, brain, now);
      }
      return;
    }

    // Track real room history for authentic alibis
    const curRoom = MAP.getRoomAtWorld(bot.x, bot.z);
    if (curRoom && curRoom.id !== '.') {
      const lastEntry = brain.roomHistory[brain.roomHistory.length - 1];
      if (!lastEntry || lastEntry.room !== curRoom.name) {
        brain.roomHistory.push({ room: curRoom.name, time: now });
        if (brain.roomHistory.length > 6) brain.roomHistory.shift();
      } else {
        lastEntry.time = now;
      }
    }

    // 1. Update visual sightings & MedBay scan confirmations (throttled ~0.35s)
    if (!bot.inVent && now - brain.lastSightingScan >= 350) {
      brain.lastSightingScan = now;
      this.scanEnvironment(bot, brain, now);
    }

    // 2. Impostor AI branch
    if (bot.role === 'impostor') {
      this.tickImpostorBot(bot, brain, dt, now);
      return;
    }

    // ================= CREWMATE AI PRIORITY TREE =================

    // PRIORITY 1: ACTIVE SABOTAGE — ALL living Crewmate AIs immediately go fix it regardless of personality!
    if (this.room.sabotage) {
      if (bot.watchingCCTV) this.room.setCCTV(bot.id, false);
      if (bot.scanning) this.room.setScanning(bot.id, false);
      const handled = this.handleCrewmateSabotage(bot, brain, dt, now);
      if (handled) return;
    } else if (brain.state === 'holding_reactor' || brain.state === 'moving_sabotage' || brain.state === 'fixing_sabotage') {
      this.room.clearReactorHoldFor(bot.id);
      brain.state = 'idle';
      brain.targetPanelId = null;
      brain.path = [];
      brain.goalPos = null;
    }

    // PRIORITY 2: WITNESSED KILL RESPONSE (Sprint to Emergency Button OR Crime Scene Report!)
    if (brain.state === 'rush_emergency' || brain.state === 'rush_report') {
      if (this.handleWitnessResponse(bot, brain, dt, now)) return;
    }

    // PRIORITY 3: NEARBY DEAD BODY DISCOVERY
    if (!bot.watchingCCTV && this.checkNearbyDeadBody(bot, brain, now)) {
      return;
    }

    // PRIORITY 4: PERSONALITY ROUTING ('detective' vs 'tasker')
    if (brain.personality === 'detective') {
      this.tickDetectiveBot(bot, brain, dt, now);
    } else {
      this.tickTaskerBot(bot, brain, dt, now);
    }
  }

  scanEnvironment(bot, brain, now) {
    // Active CCTV camera scan when watching Security console
    if (bot.watchingCCTV) {
      for (const other of this.room.players.values()) {
        if (other.id === bot.id || !other.alive || other.inVent) continue;
        const vis = this.isVisibleOnAnyCCTV(other.x, other.z);
        if (vis.visible) {
          const rm = MAP.getRoomAtWorld(other.x, other.z);
          const roomLabel = rm.id === '.' ? vis.cam.name.replace(/^CAM \d - /, '') : rm.name;
          brain.sightings.set(other.id, {
            id: other.id,
            name: other.name,
            room: roomLabel,
            time: now,
            viaCCTV: true,
            camName: vis.cam.name
          });
          const lastC = brain.cctvSightings[brain.cctvSightings.length - 1];
          if (!lastC || lastC.id !== other.id || now - lastC.time > 7000) {
            brain.cctvSightings.push({ id: other.id, name: other.name, room: roomLabel, time: now });
            if (brain.cctvSightings.length > 6) brain.cctvSightings.shift();
          }
        }
      }

      // Check if a dead body is sitting in view of any CCTV camera!
      if (bot.role === 'crewmate') {
        for (const body of this.room.deadBodies) {
          const vis = this.isVisibleOnAnyCCTV(body.x, body.z);
          if (vis.visible) {
            this.room.setCCTV(bot.id, false);
            brain.witnessedKill = brain.witnessedKill || {
              killerId: null,
              killerName: null,
              victimId: body.victimId,
              victimName: body.victimName,
              roomName: body.roomName,
              bodyPos: { x: body.x, z: body.z },
              bodyId: body.id,
              time: now,
              viaCCTV: true,
              camName: vis.cam.name
            };
            brain.state = 'rush_report';
            brain.path = [];
            return;
          }
        }
      }
      return;
    }

    // Direct visual sightings
    for (const other of this.room.players.values()) {
      if (other.id === bot.id || !other.alive || other.inVent) continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (d < 9.5 && MAP.hasLineOfSight(bot.x, bot.z, other.x, other.z, this.room.lockedDoors)) {
        const rm = MAP.getRoomAtWorld(other.x, other.z);
        brain.sightings.set(other.id, {
          id: other.id,
          name: other.name,
          room: rm.name,
          time: now,
          viaCCTV: false,
          camName: null
        });
        // Visual MedBay scan confirmation (확시!)
        if (other.scanning && this.room.settings.visualTasks) {
          brain.confirmedCrew.add(other.id);
        }
      }
    }
  }

  checkNearbyDeadBody(bot, brain, now) {
    for (const body of this.room.deadBodies) {
      const d = Math.hypot(body.x - bot.x, body.z - bot.z);
      if (d < 6.8 && MAP.hasLineOfSight(bot.x, bot.z, body.x, body.z, this.room.lockedDoors)) {
        // Notice anyone near the body fleeing!
        for (const other of this.room.players.values()) {
          if (other.id === bot.id || !other.alive || other.inVent) continue;
          const od = Math.hypot(other.x - body.x, other.z - body.z);
          if (od < 9.5 && !brain.confirmedCrew.has(other.id) && MAP.hasLineOfSight(bot.x, bot.z, other.x, other.z, this.room.lockedDoors)) {
            brain.fleeingSuspect = { id: other.id, name: other.name, room: body.roomName, time: now };
            brain.suspicion.set(other.id, (brain.suspicion.get(other.id) || 0) + 3.2);
          }
        }

        if (brain.sawBodyId !== body.id) {
          brain.sawBodyId = body.id;
          brain.sawBodyAt = now + 550 + Math.random() * 350;
        }
        if (now >= brain.sawBodyAt) {
          if (bot.scanning) this.room.setScanning(bot.id, false);
          brain.sawBodyAt = 0;
          brain.sawBodyId = null;
          this.room.triggerMeeting(bot.id, 'report', body);
          return true;
        }
        // Step closer to the body while reacting
        if (d > 3.6) {
          this.moveToward(bot, brain, body.x, body.z, 0.05, now, 1.0);
        }
        return true;
      }
    }
    return false;
  }

  handleWitnessResponse(bot, brain, dt, now) {
    const wk = brain.witnessedKill;
    if (!wk || (wk.killerId && !this.isPlayerAlive(wk.killerId)) || now - wk.time > 45000) {
      brain.state = 'idle';
      brain.path = [];
      return false;
    }

    if (brain.state === 'rush_emergency') {
      const canEmergency = !bot.emergencyUsed && !this.room.sabotage && now >= this.room.emergencyCooldownEnd;
      if (!canEmergency) {
        // Fallback to rushing crime scene if emergency unavailable
        const bodyExists = this.room.deadBodies.some(b => b.id === wk.bodyId || Math.hypot(b.x - wk.bodyPos.x, b.z - wk.bodyPos.z) < 2.5);
        if (bodyExists) {
          brain.state = 'rush_report';
          brain.path = [];
        } else {
          brain.state = 'idle';
          return false;
        }
      } else {
        const distBtn = Math.hypot(MAP.EMERGENCY_BUTTON.x - bot.x, MAP.EMERGENCY_BUTTON.z - bot.z);
        if (distBtn <= 2.95) {
          this.room.attemptReportOrEmergency(bot.id, 'emergency');
          return true;
        }
        if (brain.path.length === 0) {
          if (distBtn <= 4.2) {
            this.moveToward(bot, brain, MAP.EMERGENCY_BUTTON.x, MAP.EMERGENCY_BUTTON.z, dt, now, 1.0);
            return true;
          }
          this.setPathTo(bot, brain, MAP.EMERGENCY_BUTTON.x, MAP.EMERGENCY_BUTTON.z);
        }
        this.followPath(bot, brain, dt, now, 1.0);
        return true;
      }
    }

    if (brain.state === 'rush_report') {
      const targetBody = this.room.deadBodies.find(b => b.id === wk.bodyId) ||
        this.room.deadBodies.find(b => Math.hypot(b.x - wk.bodyPos.x, b.z - wk.bodyPos.z) < 3.0);
      if (!targetBody) {
        // Body gone; try emergency if killer is known
        const canEmergency = wk.killerId && !bot.emergencyUsed && !this.room.sabotage && now >= this.room.emergencyCooldownEnd;
        if (canEmergency) {
          brain.state = 'rush_emergency';
          brain.path = [];
          return true;
        }
        brain.state = 'idle';
        return false;
      }

      const distBody = Math.hypot(targetBody.x - bot.x, targetBody.z - bot.z);
      if (distBody <= 4.0 && MAP.hasLineOfSight(bot.x, bot.z, targetBody.x, targetBody.z, this.room.lockedDoors)) {
        this.room.triggerMeeting(bot.id, 'report', targetBody);
        return true;
      }
      if (brain.path.length === 0) {
        this.setPathTo(bot, brain, targetBody.x, targetBody.z);
      }
      this.followPath(bot, brain, dt, now, 1.0);
      return true;
    }

    return false;
  }

  // ================= DETECTIVE AI (추리형: CCTV + Patrol + Mission-Win Switch!) =================
  tickDetectiveBot(bot, brain, dt, now) {
    // Check Mission-Win Switch: if crew task progress >= 70% OR only 1 crewmate left to finish -> do remaining tasks!
    const hasPendingTasks = bot.tasks.some(t => !t.completed);
    if (hasPendingTasks) {
      const prog = this.room.getTaskProgress();
      const taskPct = prog.total > 0 ? prog.done / prog.total : 0;
      const crewLeft = prog.crewTotal - prog.crewCompleted;
      const nearMissionWin = taskPct >= 0.70 || prog.ratio >= 0.70 || (prog.crewTotal >= 2 && crewLeft <= 1);
      if (nearMissionWin) {
        if (bot.watchingCCTV) this.room.setCCTV(bot.id, false);
        if (brain.state === 'goto_cctv' || brain.state === 'watching_cctv' || brain.state === 'patrol' || brain.state === 'patrol_wait') {
          brain.state = 'idle';
          brain.path = [];
        }
        this.handleCrewmateTasks(bot, brain, dt, now, false);
        return;
      }
    }

    // Currently doing a task (detective occasionally does 1 task between patrols)
    if (brain.state === 'moving' || brain.state === 'doing_task') {
      this.handleCrewmateTasks(bot, brain, dt, now, false);
      return;
    }

    // Currently watching Security CCTV
    if (brain.state === 'watching_cctv') {
      const distCctv = Math.hypot(MAP.CCTV_CONSOLE.pos.x - bot.x, MAP.CCTV_CONSOLE.pos.z - bot.z);
      if (distCctv > 2.7) {
        this.room.setCCTV(bot.id, false);
        brain.state = 'idle';
        return;
      }
      if (!bot.watchingCCTV) {
        this.room.setCCTV(bot.id, true);
      }
      if (now >= brain.cctvEndTime) {
        this.room.setCCTV(bot.id, false);
        brain.state = 'idle';
        brain.waitUntil = now + 500 + Math.random() * 800;
      }
      return;
    }

    // Walking to Security CCTV console
    if (brain.state === 'goto_cctv') {
      const distCctv = Math.hypot(MAP.CCTV_CONSOLE.pos.x - bot.x, MAP.CCTV_CONSOLE.pos.z - bot.z);
      if (distCctv <= 2.2) {
        brain.path = [];
        brain.state = 'watching_cctv';
        brain.cctvEndTime = now + 9000 + Math.random() * 5500;
        bot.yaw = Math.PI; // face North monitor bank
        this.room.setCCTV(bot.id, true);
        return;
      }
      if (brain.path.length === 0) {
        this.setPathTo(bot, brain, MAP.CCTV_CONSOLE.pos.x, MAP.CCTV_CONSOLE.pos.z + 0.8);
        if (brain.path.length === 0) {
          brain.state = 'idle';
          brain.waitUntil = now + 1200;
          return;
        }
      }
      this.followPath(bot, brain, dt, now, 0.94);
      return;
    }

    // Patrolling rooms to investigate
    if (brain.state === 'patrol') {
      if (brain.path.length > 0) {
        this.followPath(bot, brain, dt, now, 0.93);
        return;
      }
      brain.state = 'patrol_wait';
      brain.waitUntil = now + 1600 + Math.random() * 1800;
      return;
    }

    if (brain.state === 'patrol_wait') {
      // Look around slightly while observing the room
      bot.yaw += dt * 0.7;
      if (now >= brain.waitUntil) {
        brain.state = 'idle';
        brain.waitUntil = now + 300;
      }
      return;
    }

    if (now < brain.waitUntil) return;

    // Pick next Detective action:
    // 42% watch Security CCTV (if not already right in Security), 38% patrol room, 20% knock out a task
    const curRoom = MAP.getRoomAtWorld(bot.x, bot.z);
    const roll = Math.random();
    if (roll < 0.42 && curRoom.id !== 'S') {
      const ok = this.setPathTo(bot, brain, MAP.CCTV_CONSOLE.pos.x, MAP.CCTV_CONSOLE.pos.z + 0.8);
      if (ok) {
        brain.state = 'goto_cctv';
        return;
      }
    } else if (roll > 0.80 && hasPendingTasks) {
      this.handleCrewmateTasks(bot, brain, dt, now, false);
      return;
    }

    // Patrol a room different from current room
    const candidates = PATROL_SPOTS.filter(s => s.room !== curRoom.id);
    const spot = pick(candidates.length > 0 ? candidates : PATROL_SPOTS);
    brain.patrolSpot = spot;
    if (this.setPathTo(bot, brain, spot.pos.x, spot.pos.z)) {
      brain.state = 'patrol';
    } else {
      brain.waitUntil = now + 1000;
    }
  }

  // ================= TASKER AI (미션형: All Tasks First, Then Patrol/CCTV!) =================
  tickTaskerBot(bot, brain, dt, now) {
    const hasPendingTasks = bot.tasks.some(t => !t.completed);
    if (hasPendingTasks || brain.state === 'doing_task' || (brain.state === 'moving' && brain.targetTaskId)) {
      if (bot.watchingCCTV) this.room.setCCTV(bot.id, false);
      this.handleCrewmateTasks(bot, brain, dt, now, false);
      return;
    }

    // All own tasks finished! Help patrol & occasionally check CCTV
    if (brain.state === 'watching_cctv') {
      if (now >= brain.cctvEndTime || Math.hypot(MAP.CCTV_CONSOLE.pos.x - bot.x, MAP.CCTV_CONSOLE.pos.z - bot.z) > 2.7) {
        this.room.setCCTV(bot.id, false);
        brain.state = 'idle';
        brain.waitUntil = now + 600;
      }
      return;
    }
    if (brain.state === 'goto_cctv') {
      if (Math.hypot(MAP.CCTV_CONSOLE.pos.x - bot.x, MAP.CCTV_CONSOLE.pos.z - bot.z) <= 2.2) {
        brain.path = [];
        brain.state = 'watching_cctv';
        brain.cctvEndTime = now + 6500 + Math.random() * 4000;
        this.room.setCCTV(bot.id, true);
        return;
      }
      if (brain.path.length > 0) {
        this.followPath(bot, brain, dt, now, 0.92);
        return;
      }
      brain.state = 'idle';
      return;
    }
    if (brain.state === 'patrol') {
      if (brain.path.length > 0) {
        this.followPath(bot, brain, dt, now, 0.92);
        return;
      }
      brain.state = 'idle';
      brain.waitUntil = now + 1200 + Math.random() * 1400;
      return;
    }

    if (now < brain.waitUntil) return;

    if (Math.random() < 0.25 && this.setPathTo(bot, brain, MAP.CCTV_CONSOLE.pos.x, MAP.CCTV_CONSOLE.pos.z + 0.8)) {
      brain.state = 'goto_cctv';
      return;
    }
    const curRoom = MAP.getRoomAtWorld(bot.x, bot.z);
    const candidates = PATROL_SPOTS.filter(s => s.room !== curRoom.id);
    const spot = pick(candidates.length > 0 ? candidates : PATROL_SPOTS);
    if (this.setPathTo(bot, brain, spot.pos.x, spot.pos.z)) {
      brain.state = 'patrol';
    } else {
      brain.waitUntil = now + 1000;
    }
  }

  // ================= SABOTAGE HANDLER (ALL CREWMATE AIs) =================
  handleCrewmateSabotage(bot, brain, dt, now) {
    const sab = this.room.sabotage;
    const sabDef = MAP.SABOTAGES[sab.type];
    if (!sabDef) return false;

    let panel = sabDef.panels.find(p => p.id === brain.targetPanelId);

    if (sab.type === 'o2') {
      if (!panel || sab.fixedPanels.includes(panel.id)) {
        const unfixed = sabDef.panels.filter(p => !sab.fixedPanels.includes(p.id));
        if (unfixed.length === 0) return false;
        unfixed.sort((a, b) => Math.hypot(a.pos.x - bot.x, a.pos.z - bot.z) - Math.hypot(b.pos.x - bot.x, b.pos.z - bot.z));
        panel = unfixed[0];
        brain.targetPanelId = panel.id;
        brain.path = [];
      }
    } else if (sab.type === 'reactor') {
      if (!panel) {
        const topCount = this.room.reactorHolds.reactor_top.size;
        const botCount = this.room.reactorHolds.reactor_bot.size;
        // Also count how many other AIs are already heading to top vs bot!
        let aiToTop = 0;
        let aiToBot = 0;
        for (const [oid, ob] of this.brains.entries()) {
          if (oid === bot.id) continue;
          if (ob.targetPanelId === 'reactor_top') aiToTop++;
          if (ob.targetPanelId === 'reactor_bot') aiToBot++;
        }
        const totalTop = topCount + aiToTop;
        const totalBot = botCount + aiToBot;
        if (totalTop < totalBot) panel = sabDef.panels[0];
        else if (totalBot < totalTop) panel = sabDef.panels[1];
        else panel = sabDef.panels[Math.random() < 0.5 ? 0 : 1];
        brain.targetPanelId = panel.id;
        brain.path = [];
      }
    } else {
      panel = sabDef.panels[0];
      brain.targetPanelId = panel.id;
    }

    const dist = Math.hypot(panel.pos.x - bot.x, panel.pos.z - bot.z);

    if (sab.type === 'reactor') {
      if (dist < 2.9) {
        brain.state = 'holding_reactor';
        this.room.setReactorHold(bot.id, panel.id, true);
        return true;
      }
      this.room.clearReactorHoldFor(bot.id);
    } else {
      if (dist < 2.9) {
        if (brain.state !== 'fixing_sabotage') {
          brain.state = 'fixing_sabotage';
          brain.waitUntil = now + 1800 + Math.random() * 900;
        } else if (now >= brain.waitUntil) {
          this.room.fixSabotagePanel(bot.id, panel.id);
          brain.state = 'idle';
          brain.targetPanelId = null;
        }
        return true;
      }
    }

    if (brain.state !== 'moving_sabotage' || brain.path.length === 0) {
      this.setPathTo(bot, brain, panel.pos.x, panel.pos.z);
      brain.state = 'moving_sabotage';
    }
    this.followPath(bot, brain, dt, now, 0.98);
    return true;
  }

  // ================= SMART IMPOSTOR AI (Vents + Doors + Sabotage + Fake Detective/Tasker) =================
  tickGhostImpostor(bot, brain, now) {
    // Ghost Impostor occasionally triggers sabotages or locks doors!
    if (!this.room.sabotage && now >= this.room.sabotageCooldownEnd && now >= brain.nextSabotageCheck) {
      brain.nextSabotageCheck = now + 22000 + Math.random() * 14000;
      if (Math.random() < 0.35) {
        this.room.triggerSabotage(bot.id, pick(['lights', 'reactor', 'o2']));
      }
    }
    if (now >= this.room.doorCooldownEnd && now >= brain.nextDoorCheck) {
      brain.nextDoorCheck = now + 18000 + Math.random() * 14000;
      if (Math.random() < 0.3) {
        const roomIds = Object.keys(MAP.DOOR_ROOMS);
        this.room.lockDoor(bot.id, pick(roomIds));
      }
    }
  }

  tickImpostorBot(bot, brain, dt, now) {
    // 1. Handle active Vent Escape sequence
    if (brain.state === 'vent_escape') {
      if (this.handleImpostorVentEscape(bot, brain, dt, now)) return;
    }

    // 2. Periodically trigger smart sabotage
    if (!this.room.sabotage && now >= this.room.sabotageCooldownEnd && now >= brain.nextSabotageCheck) {
      brain.nextSabotageCheck = now + 19000 + Math.random() * 14000;
      if (Math.random() < 0.48) {
        const type = pick(['lights', 'reactor', 'o2']);
        this.room.triggerSabotage(bot.id, type);
      }
    }

    // 3. Fleeing after kill
    if (brain.state === 'fleeing') {
      if (brain.path.length > 0) {
        this.followPath(bot, brain, dt, now, 0.98);
        return;
      }
      brain.state = 'idle';
      brain.waitUntil = now + 800;
    }

    // 4. Opportunistic Kill + Smart Door Trap + Vent Escape!
    if (!bot.inVent && now >= bot.killCooldownEnd) {
      let bestVictim = null;
      let bestDist = 7.8;

      for (const other of this.room.players.values()) {
        if (other.id === bot.id || !other.alive || other.role === 'impostor') continue;
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (d < bestDist && MAP.hasLineOfSight(bot.x, bot.z, other.x, other.z, this.room.lockedDoors)) {
          // Count living crewmate witnesses nearby
          let witnesses = 0;
          for (const w of this.room.players.values()) {
            if (w.id === bot.id || w.id === other.id || !w.alive || w.role === 'impostor') continue;
            const wd = Math.hypot(w.x - other.x, w.z - other.z);
            if (wd < 9.5 && MAP.hasLineOfSight(w.x, w.z, other.x, other.z, this.room.lockedDoors)) witnesses++;
          }
          // Slightly cautious if CCTV red light is on and victim is under camera!
          const anyCctvOn = Array.from(this.room.players.values()).some(p => p.alive && p.watchingCCTV);
          const underCam = anyCctvOn && this.isVisibleOnAnyCCTV(other.x, other.z).visible;
          if (witnesses === 0 && (!underCam || Math.random() < 0.25)) {
            bestDist = d;
            bestVictim = other;
          }
        }
      }

      if (bestVictim) {
        if (bot.watchingCCTV) this.room.setCCTV(bot.id, false);

        // Smart door lock: isolate victim inside a lockable room before killing!
        const vicRoom = MAP.getRoomAtWorld(bestVictim.x, bestVictim.z);
        if (MAP.DOOR_ROOMS[vicRoom.id] && now >= this.room.doorCooldownEnd && now >= brain.nextDoorCheck && Math.random() < 0.35) {
          brain.nextDoorCheck = now + 15000;
          this.room.lockDoor(bot.id, vicRoom.id);
        }

        if (bestDist <= 2.4) {
          const killed = this.room.attemptKill(bot.id, bestVictim.id);
          if (killed) {
            // Try locking room door behind kill to delay discovery
            const killRoom = MAP.getRoomAtWorld(bot.x, bot.z);
            if (MAP.DOOR_ROOMS[killRoom.id] && now >= this.room.doorCooldownEnd && Math.random() < 0.45) {
              this.room.lockDoor(bot.id, killRoom.id);
            }

            // Try smart Vent Escape if a vent is nearby and no witness sees us!
            const nearVent = this.findNearbyEscapeVent(bot);
            if (nearVent && Math.random() < 0.72) {
              brain.state = 'vent_escape';
              brain.targetVentId = nearVent.id;
              brain.ventStep = 'walk_to_vent';
              this.setPathTo(bot, brain, nearVent.pos.x, nearVent.pos.z);
              return;
            }

            // Otherwise flee cleanly to a distant room using furniture-safe pathfinding
            const farSpots = PATROL_SPOTS.filter(s => Math.hypot(s.pos.x - bot.x, s.pos.z - bot.z) > 16);
            const dest = (farSpots.length > 0 ? pick(farSpots) : pick(PATROL_SPOTS)).pos;
            this.setPathTo(bot, brain, dest.x, dest.z);
            brain.state = 'fleeing';
            return;
          }
        } else {
          // Chase victim safely without ever clipping through walls or furniture!
          this.moveToward(bot, brain, bestVictim.x, bestVictim.z, dt, now, 0.97);
          return;
        }
      }
    }

    // 5. Blend in with crew during active sabotage sometimes (walk toward sabotage!)
    if (this.room.sabotage && brain.state === 'idle' && Math.random() < 0.04) {
      const sabDef = MAP.SABOTAGES[this.room.sabotage.type];
      if (sabDef && sabDef.panels.length > 0) {
        const pn = pick(sabDef.panels);
        if (this.setPathTo(bot, brain, pn.pos.x, pn.pos.z)) {
          brain.state = 'fleeing';
          return;
        }
      }
    }

    // 6. Disguise behavior: fake_detective (occasional CCTV/patrol) vs fake_tasker
    if (brain.personality === 'fake_detective') {
      if (brain.state === 'watching_cctv') {
        if (now >= brain.cctvEndTime || Math.hypot(MAP.CCTV_CONSOLE.pos.x - bot.x, MAP.CCTV_CONSOLE.pos.z - bot.z) > 2.7) {
          this.room.setCCTV(bot.id, false);
          brain.state = 'idle';
          brain.waitUntil = now + 700;
        }
        return;
      }
      if (brain.state === 'goto_cctv') {
        if (Math.hypot(MAP.CCTV_CONSOLE.pos.x - bot.x, MAP.CCTV_CONSOLE.pos.z - bot.z) <= 2.2) {
          brain.path = [];
          brain.state = 'watching_cctv';
          brain.cctvEndTime = now + 4500 + Math.random() * 3500;
          this.room.setCCTV(bot.id, true);
          return;
        }
        if (brain.path.length > 0) {
          this.followPath(bot, brain, dt, now, 0.92);
          return;
        }
        brain.state = 'idle';
        return;
      }
      if (brain.state === 'idle' && now >= brain.waitUntil && Math.random() < 0.28) {
        if (this.setPathTo(bot, brain, MAP.CCTV_CONSOLE.pos.x, MAP.CCTV_CONSOLE.pos.z + 0.8)) {
          brain.state = 'goto_cctv';
          return;
        }
      }
    }

    this.handleCrewmateTasks(bot, brain, dt, now, true);
  }

  findNearbyEscapeVent(bot) {
    // Only vent if no living crewmate currently sees us
    for (const w of this.room.players.values()) {
      if (w.id === bot.id || !w.alive || w.role === 'impostor') continue;
      if (Math.hypot(w.x - bot.x, w.z - bot.z) < 9.5 && MAP.hasLineOfSight(w.x, w.z, bot.x, bot.z, this.room.lockedDoors)) {
        return null;
      }
    }
    let nearest = null;
    let minD = 6.2;
    for (const v of MAP.VENTS) {
      const d = Math.hypot(v.pos.x - bot.x, v.pos.z - bot.z);
      if (d < minD) {
        minD = d;
        nearest = v;
      }
    }
    return nearest;
  }

  handleImpostorVentEscape(bot, brain, dt, now) {
    const vent = MAP.VENTS.find(v => v.id === brain.targetVentId);
    if (!vent) {
      if (bot.inVent) this.room.handleVent(bot.id, 'toggle');
      brain.state = 'idle';
      brain.ventStep = null;
      return false;
    }

    if (brain.ventStep === 'walk_to_vent') {
      const d = Math.hypot(vent.pos.x - bot.x, vent.pos.z - bot.z);
      if (d <= 2.1) {
        // Double-check no witness walked in right before entering!
        const seen = Array.from(this.room.players.values()).some(
          w => w.id !== bot.id && w.alive && w.role !== 'impostor' &&
            Math.hypot(w.x - bot.x, w.z - bot.z) < 8.5 &&
            MAP.hasLineOfSight(w.x, w.z, bot.x, bot.z, this.room.lockedDoors)
        );
        if (seen) {
          brain.state = 'idle';
          brain.ventStep = null;
          return false;
        }
        this.room.handleVent(bot.id, 'toggle');
        brain.ventStep = 'in_vent_switch';
        brain.ventTimer = now + 650 + Math.random() * 450;
        brain.path = [];
        return true;
      }
      if (brain.path.length === 0) {
        if (!this.setPathTo(bot, brain, vent.pos.x, vent.pos.z)) {
          brain.state = 'idle';
          brain.ventStep = null;
          return false;
        }
      }
      this.followPath(bot, brain, dt, now, 1.0);
      return true;
    }

    if (brain.ventStep === 'in_vent_switch') {
      if (!bot.inVent) {
        brain.state = 'idle';
        brain.ventStep = null;
        return false;
      }
      if (now >= brain.ventTimer) {
        const networkVents = MAP.VENTS.filter(v => v.network === vent.network && v.id !== vent.id);
        if (networkVents.length > 0) {
          // Pick farthest vent in network for smart getaway!
          networkVents.sort((a, b) => Math.hypot(b.pos.x - vent.pos.x, b.pos.z - vent.pos.z) - Math.hypot(a.pos.x - vent.pos.x, a.pos.z - vent.pos.z));
          const destVent = networkVents[0];
          this.room.handleVent(bot.id, 'switch', destVent.id);
          brain.targetVentId = destVent.id;
        }
        brain.ventStep = 'in_vent_exit';
        brain.ventTimer = now + 750 + Math.random() * 600;
      }
      return true;
    }

    if (brain.ventStep === 'in_vent_exit') {
      if (!bot.inVent) {
        brain.state = 'idle';
        brain.ventStep = null;
        return false;
      }
      if (now >= brain.ventTimer) {
        // Wait briefly if a crewmate is standing right over the exit vent (up to +2.2s max)
        const someoneNear = Array.from(this.room.players.values()).some(
          w => w.id !== bot.id && w.alive && w.role !== 'impostor' &&
            Math.hypot(w.x - bot.x, w.z - bot.z) < 6.5 &&
            MAP.hasLineOfSight(w.x, w.z, bot.x, bot.z, this.room.lockedDoors)
        );
        if (someoneNear && now < brain.ventTimer + 2200) {
          return true;
        }
        this.room.handleVent(bot.id, 'toggle');
        brain.state = 'idle';
        brain.ventStep = null;
        brain.targetVentId = null;
        brain.waitUntil = now + 500;
        return false;
      }
      return true;
    }

    return false;
  }

  // ================= TASK EXECUTION (REALISTIC DURATIONS + VISUAL SCAN) =================
  handleCrewmateTasks(bot, brain, dt, now, fakeOnly = false) {
    if (brain.state === 'doing_task') {
      if (now >= brain.waitUntil) {
        if (bot.scanning) this.room.setScanning(bot.id, false);
        if (!fakeOnly && brain.targetTaskId) {
          this.room.completeTask(bot.id, brain.targetTaskId);
        }
        brain.targetTaskId = null;
        brain.state = 'idle';
        brain.waitUntil = now + 550 + Math.random() * 1100;
      }
      return;
    }

    if (brain.state === 'moving') {
      if (brain.path.length > 0) {
        this.followPath(bot, brain, dt, now, 0.92);
        return;
      }
      // Arrived at end of path: verify we actually reached the task station!
      const taskDef = brain.targetTaskId ? MAP.TASKS.find(t => t.id === brain.targetTaskId) : null;
      if (taskDef && Math.hypot(taskDef.pos.x - bot.x, taskDef.pos.z - bot.z) > 3.6) {
        // Blocked by locked door or interrupted -> repath instead of silently failing!
        brain.state = 'idle';
        brain.waitUntil = now + 700;
        return;
      }

      brain.state = 'doing_task';
      let duration = 2800 + Math.random() * 2400;
      if (taskDef) {
        if (taskDef.type === 'scan') {
          duration = 9800 + Math.random() * 800; // Authentic 10s MedBay scan!
          if (!fakeOnly && bot.alive && this.room.settings.visualTasks) {
            this.room.setScanning(bot.id, true);
          }
        } else if (taskDef.type === 'download') {
          duration = 11000 + Math.random() * 4000; // Authentic ~15s download!
        } else {
          duration = 3200 + Math.random() * 2600;
        }
      }
      brain.waitUntil = now + duration;
      return;
    }

    if (now < brain.waitUntil) return;

    let chosenTask = null;

    if (!fakeOnly) {
      const pending = bot.tasks.filter(t => !t.completed);
      if (pending.length > 0) {
        // Smart task selection: 70% pick one of the 2 closest tasks, 30% random for variety
        const pendingDefs = pending
          .map(t => MAP.TASKS.find(d => d.id === t.id))
          .filter(Boolean);
        pendingDefs.sort((a, b) => Math.hypot(a.pos.x - bot.x, a.pos.z - bot.z) - Math.hypot(b.pos.x - bot.x, b.pos.z - bot.z));
        if (Math.random() < 0.7 && pendingDefs.length > 1) {
          chosenTask = pendingDefs[Math.random() < 0.72 ? 0 : 1];
        } else {
          chosenTask = pick(pendingDefs);
        }
      }
    }

    if (!chosenTask) {
      // Impostor faking tasks: avoid faking med_scan when visualTasks (확시) is enabled!
      const pool = (fakeOnly && this.room.settings.visualTasks)
        ? MAP.TASKS.filter(t => t.type !== 'scan')
        : MAP.TASKS;
      chosenTask = pick(pool);
    }

    brain.targetTaskId = fakeOnly ? null : chosenTask.id;
    const ok = this.setPathTo(bot, brain, chosenTask.pos.x, chosenTask.pos.z);
    if (ok) {
      brain.state = 'moving';
    } else {
      // Locked door blocking that room -> try another task or patrol point right away!
      const fallback = pick(PATROL_SPOTS);
      if (this.setPathTo(bot, brain, fallback.pos.x, fallback.pos.z)) {
        brain.targetTaskId = null;
        brain.state = 'moving';
      } else {
        brain.waitUntil = now + 900;
      }
    }
  }

  // ================= SAFE NAVIGATION & ANTI-STUCK =================
  setPathTo(bot, brain, tx, tz) {
    const path = MAP.findPath(bot.x, bot.z, tx, tz, this.room.lockedDoors);
    if (path && path.length > 0) {
      brain.path = path;
      brain.goalPos = { x: tx, z: tz };
      brain.stuckCount = 0;
      brain.stuckCheckX = bot.x;
      brain.stuckCheckZ = bot.z;
      brain.stuckCheckAt = Date.now();
      return true;
    }
    brain.path = [];
    brain.goalPos = null;
    return false;
  }

  followPath(bot, brain, dt, now, speedMult = 0.92) {
    if (brain.path.length === 0) return;
    const next = brain.path[0];
    const dx = next.x - bot.x;
    const dz = next.z - bot.z;
    const dist = Math.hypot(dx, dz);
    const speed = this.room.getMoveSpeed() * speedMult;

    if (dist < 0.42) {
      brain.path.shift();
      return;
    }

    const step = Math.min(dist, speed * dt);
    const nx = bot.x + (dx / dist) * step;
    const nz = bot.z + (dz / dist) * step;
    bot.yaw = Math.atan2(dx, dz);

    // STRICT collision for BOTH alive and ghost bots (walls, diagonal walls, locked doors, furniture)!
    const resolved = MAP.resolveCollision(nx, nz, MAP.PLAYER_RADIUS, this.room.lockedDoors, bot.x, bot.z);
    bot.x = resolved.x;
    bot.z = resolved.z;

    // Anti-stuck check every 1.1s so NO bot can ever freeze on a table, corner, or closed door!
    if (now - brain.stuckCheckAt >= 1100) {
      const moved = Math.hypot(bot.x - brain.stuckCheckX, bot.z - brain.stuckCheckZ);
      brain.stuckCheckX = bot.x;
      brain.stuckCheckZ = bot.z;
      brain.stuckCheckAt = now;

      if (moved < 0.25) {
        brain.stuckCount++;
        if (brain.stuckCount === 1 && brain.goalPos) {
          // Recompute path around whatever blocked us (e.g. freshly locked door)
          const repathed = MAP.findPath(bot.x, bot.z, brain.goalPos.x, brain.goalPos.z, this.room.lockedDoors);
          if (repathed.length > 0) {
            brain.path = repathed;
            return;
          }
        }
        // Stuck twice or no route -> drop current path & pick a fresh destination cleanly!
        brain.path = [];
        brain.goalPos = null;
        brain.stuckCount = 0;
        if (brain.state !== 'rush_emergency' && brain.state !== 'rush_report' && brain.state !== 'moving_sabotage') {
          brain.state = 'idle';
          brain.targetTaskId = null;
          brain.waitUntil = now + 350;
        }
      } else {
        brain.stuckCount = 0;
      }
    }
  }

  moveToward(bot, brain, tx, tz, dt, now, speedMult = 0.96) {
    const dx = tx - bot.x;
    const dz = tz - bot.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.15) return;

    // Only walk straight if clear LOS AND midpoint is not inside any furniture!
    const midX = (bot.x + tx) * 0.5;
    const midZ = (bot.z + tz) * 0.5;
    const clearDirect = dist < 4.5 &&
      MAP.hasLineOfSight(bot.x, bot.z, tx, tz, this.room.lockedDoors) &&
      !MAP.isBlockedByFurniture(midX, midZ, 0.36);

    if (clearDirect) {
      const speed = this.room.getMoveSpeed() * speedMult;
      const step = Math.min(dist, speed * dt);
      bot.yaw = Math.atan2(dx, dz);
      const resolved = MAP.resolveCollision(
        bot.x + (dx / dist) * step,
        bot.z + (dz / dist) * step,
        MAP.PLAYER_RADIUS,
        this.room.lockedDoors,
        bot.x,
        bot.z
      );
      bot.x = resolved.x;
      bot.z = resolved.z;
    } else {
      if (brain.path.length === 0 || Math.hypot((brain.goalPos?.x || 0) - tx, (brain.goalPos?.z || 0) - tz) > 2.0) {
        this.setPathTo(bot, brain, tx, tz);
      }
      this.followPath(bot, brain, dt, now, speedMult);
    }
  }

  // ================= HUMAN-LIKE MEETING CHAT, ALIBIS & KEYWORD DEFENSE =================
  queueChat(brain, text, delayMs) {
    if (!text) return;
    const clean = String(text).trim();
    if (!clean) return;
    if (brain.chatQueue.some(q => q.text === clean)) return;
    if (brain.chatQueue.length >= 3) return;
    brain.chatQueue.push({ sendAt: Date.now() + delayMs, text: clean });
    brain.chatQueue.sort((a, b) => a.sendAt - b.sendAt);
  }

  getAlibiPhrase(bot, brain) {
    if (bot.role === 'impostor') {
      return brain.fakeAlibiRoom || '창고';
    }
    const hist = brain.roomHistory || [];
    if (hist.length >= 2) {
      const prev = hist[hist.length - 2].room;
      const last = hist[hist.length - 1].room;
      if (prev && last && prev !== last) return `${prev} 지나서 ${last}`;
    }
    if (hist.length >= 1) return hist[hist.length - 1].room;
    return '식당';
  }

  getRecentSighting(brain, excludeId = null, maxAgeMs = 32000) {
    const now = Date.now();
    let best = null;
    for (const s of brain.sightings.values()) {
      if (s.id === excludeId) continue;
      if (!this.isPlayerAlive(s.id)) continue;
      if (now - s.time > maxAgeMs) continue;
      if (!best || s.time > best.time) best = s;
    }
    return best;
  }

  buildOpeningStatement(bot, brain, isCaller) {
    const now = Date.now();
    const info = this.room.meetingInfo;
    const bodyRoom = this.room.lastMeetingBodyRoom;
    const alibi = this.getAlibiPhrase(bot, brain);

    // 1. Direct or CCTV Kill Eyewitness (highest priority!)
    if (bot.role === 'crewmate' && brain.witnessedKill && brain.witnessedKill.killerId && this.isPlayerAlive(brain.witnessedKill.killerId)) {
      const wk = brain.witnessedKill;
      if (wk.viaCCTV) {
        this.meetingContext.bodyRoomStated = true;
        brain.sharedCctvInMeeting = true;
        return pick([
          `보안실 CCTV 보다가 ${wk.killerName}님이 ${wk.roomName} 쪽에서 ${wk.victimName}님 죽이는 거 딱 봤어요! ${wk.killerName}님 확임포입니다!`,
          `CCTV에 다 찍혔어요! ${wk.killerName}님이 ${wk.roomName} 근처에서 킬하는 거 실시간으로 봤습니다. ${wk.killerName}님 몰아요!`
        ]);
      }
      this.meetingContext.bodyRoomStated = true;
      return pick([
        `방금 ${wk.roomName}에서 ${wk.killerName}님이 ${wk.victimName}님 죽이는 거 제 눈으로 직접 봤어요! 무조건 ${wk.killerName}님입니다!`,
        `목격자입니다! ${wk.roomName}에서 ${wk.killerName}님이 ${wk.victimName}님 킬하고 도망가는 거 바로 봤어요! ${wk.killerName}님 투표해요!`
      ]);
    }

    // 2. Meeting Caller (Body Reporter / Emergency Caller)
    if (isCaller) {
      if (info && info.reason === 'report' && bodyRoom) {
        this.meetingContext.bodyRoomStated = true;
        if (brain.fleeingSuspect && this.isPlayerAlive(brain.fleeingSuspect.id) && now - brain.fleeingSuspect.time < 25000) {
          const fs = brain.fleeingSuspect;
          return `${bodyRoom}에서 시체 발견했어요! 바로 근처에서 ${fs.name}님이 빠져나가는 거 봤는데 ${getBaseName(fs.name)}님 거기서 뭐 하셨어요?`;
        }
        return pick([
          `${bodyRoom}에서 ${info.victimName}님 시체 발견해서 신고했어요! 주변엔 아무도 안 보였는데 다들 어디 계셨어요?`,
          `시체 위치는 ${bodyRoom}입니다! 방금 지나가다가 발견했어요. 근처에 계셨던 분 있나요?`
        ]);
      }
      // Emergency caller without hard kill witness
      const s = this.getRecentSighting(brain);
      if (s) {
        return `아까 ${s.room} 쪽 동선이 좀 이상해서 회의 열었어요. ${s.name}님 아까 무슨 미션 하셨나요?`;
      }
      return '다들 동선 한번 정리하고 갈까요? 어디 계셨는지 말씀해주세요!';
    }

    // 3. Impostor Opening Chat (Realistic Fake Alibi / Blending In!)
    if (bot.role === 'impostor') {
      const s = this.getRecentSighting(brain);
      if (info && info.reason === 'report' && !this.meetingContext.bodyRoomStated && Math.random() < 0.35) {
        return pick([
          `어디서 시체가 나온 거예요? 저는 방금 ${alibi}에서 미션하고 있었어요.`,
          `시체 발견 위치가 어느 방이에요? 전 계속 ${alibi} 쪽에 있었는데...`
        ]);
      }
      if (s && Math.random() < 0.45) {
        return pick([
          `저는 ${alibi} 쪽에서 미션 중이었고, 아까 ${s.room} 근처에서 ${s.name}님 지나가는 거 봤어요.`,
          `전 ${alibi}에 있었어요! ${s.name}님도 아까 ${s.room} 쪽에 계시지 않았나요?`
        ]);
      }
      return pick([
        `저는 아까 ${alibi}에서 계속 미션하고 있었어요. 확실한 증거 없으면 스킵하는 게 낫지 않나요?`,
        `전 ${alibi} 쪽에서 미션 중이었어요! 혹시 보안실 CCTV 보신 분 계세요?`,
        `흠... 저는 ${alibi}에 있어서 못 봤네요. 다들 동선 공유해봐요.`
      ]);
    }

    // 4. Crewmate Opening Chat (Visual Scan Vouch / Detective CCTV Intel / Real Alibi)
    // Vouch for visually confirmed MedBay scan player!
    if (brain.confirmedCrew.size > 0 && Math.random() < 0.55) {
      const aliveConfirmed = Array.from(brain.confirmedCrew).filter(id => this.isPlayerAlive(id));
      if (aliveConfirmed.length > 0) {
        const cp = this.room.players.get(pick(aliveConfirmed));
        if (cp) {
          return `저 아까 의무실에서 ${cp.name}님 스캔하는 거 직접 봤어요! ${cp.name}님은 확시입니다. 전 지금 ${alibi} 쪽에 있었어요.`;
        }
      }
    }

    // Detective shares fresh CCTV intel!
    if (brain.personality === 'detective' && brain.cctvSightings.length > 0) {
      const recentCctv = brain.cctvSightings.filter(c => now - c.time < 38000 && this.isPlayerAlive(c.id));
      if (recentCctv.length > 0) {
        brain.sharedCctvInMeeting = true;
        const latest = recentCctv[recentCctv.length - 1];
        return pick([
          `저 방금 보안실 CCTV 보고 있었는데, ${latest.name}님이 ${latest.room} 쪽 지나가는 거 확인했어요.`,
          `CCTV 체크 중이었는데 ${latest.name}님이 ${latest.room} 복도로 이동하더라고요. 다른 분들은 어디 계셨나요?`
        ]);
      }
    }

    // Normal Crewmate real alibi + sighting
    const s = this.getRecentSighting(brain);
    if (s && Math.random() < 0.6) {
      return pick([
        `저는 ${alibi}에서 미션하고 있었어요. 아까 ${s.room} 쪽에서 ${s.name}님 마주쳤어요!`,
        `전 ${alibi} 쪽에서 미션 중이었고, ${s.name}님이 ${s.room}에 계신 건 봤어요.`,
        `${alibi}에서 미션하다가 왔어요. 아까 ${s.room}에서 ${s.name}님 봤는데 그쪽 근처였나요?`
      ]);
    }

    return pick([
      `저는 계속 ${alibi}에서 미션만 하고 있었어요! 혹시 목격자 계신가요?`,
      `전 ${alibi} 쪽에 있었어요. 시체 나온 방 근처에 있던 분 누구예요?`,
      `아까 ${alibi}에서 미션하고 있었습니다! 근거 없으면 일단 스킵해요.`
    ]);
  }

  // ================= REAL-TIME CHAT LISTENER (DEFENSE, LOCATION ANSWERS & DEDUCTION!) =================
  onChatMessage(entry) {
    if (!entry || !entry.text) return;
    const text = entry.text;
    const lower = text.toLowerCase();
    const sender = this.room.players.get(entry.senderId);
    if (!sender) return;

    const now = Date.now();
    const bodyRoom = this.room.lastMeetingBodyRoom;

    // Track if someone already announced the body room
    if (bodyRoom && text.includes(bodyRoom)) {
      this.meetingContext.bodyRoomStated = true;
    }

    // Track skip sentiment
    if (/스킵|skip|넘겨|증거\s*없/i.test(text)) {
      this.meetingContext.skipMentions++;
    }

    const isAccuseTone = /수상|의심|임포|범인|죽였|죽이|킬|투표|몰아|확임|거짓|구라|벤트|도망/i.test(text);
    const isWhereTone = /어디|위치|어느\s*방|뭐\s*했|뭐했|알리바이|어디서|어디였/i.test(text);
    const isBodyWhereTone = /(시체|발견|신고).*(어디|어느|위치)|(어디|위치|어느\s*방).*(시체|발견|신고|나왔|나온)/i.test(text) || /^어디\??$|^어디에요\??$|^어디야\??$/.test(text.trim());
    const isCctvTone = /cctv|씨씨티비|카메라|보안실/i.test(lower);

    // 1. Check which living players were mentioned by name in this chat message
    const mentionedPlayers = [];
    for (const p of this.room.players.values()) {
      if (!p.alive || p.id === entry.senderId) continue;
      const base = getBaseName(p.name);
      if (base.length >= 2 && text.includes(base)) {
        mentionedPlayers.push(p);
      }
    }

    // 2. Update Crewmate AI suspicion based on credible accusations in chat!
    if (isAccuseTone && mentionedPlayers.length > 0) {
      const strongWitnessClaim = /직접\s*봤|눈으로|cctv|찍혔|확임포|킬하는|죽이는/i.test(text);
      const boost = strongWitnessClaim ? 4.5 : (sender.isAI ? 1.4 : 2.1);

      for (const target of mentionedPlayers) {
        this.meetingContext.calledOutSuspects.set(
          target.id,
          (this.meetingContext.calledOutSuspects.get(target.id) || 0) + boost
        );
        for (const bot of this.room.players.values()) {
          if (!bot.isAI || !bot.alive || bot.role !== 'crewmate' || bot.id === target.id) continue;
          const b = this.brains.get(bot.id);
          if (!b) continue;
          // Never suspect someone we personally saw MedBay-scanning!
          if (b.confirmedCrew.has(target.id)) continue;
          b.suspicion.set(target.id, (b.suspicion.get(target.id) || 0) + boost);
        }
      }
    }

    // 3. If someone asks where the body was found -> AI reporter answers!
    if (isBodyWhereTone && bodyRoom && !this.meetingContext.bodyRoomStated) {
      const caller = this.room.players.get(this.meetingContext.callerId);
      if (caller && caller.isAI && caller.alive && caller.id !== entry.senderId) {
        const cb = this.brains.get(caller.id);
        if (cb && cb.defenseRepliesSent < 2) {
          this.meetingContext.bodyRoomStated = true;
          cb.defenseRepliesSent++;
          this.queueChat(cb, `${bodyRoom}에서 발견했어요!`, 1100 + Math.random() * 900);
        }
      }
    }

    // 4. If someone asks about CCTV -> Detective AI who watched CCTV shares info!
    if (isCctvTone && !sender.isAI) {
      for (const bot of this.room.players.values()) {
        if (!bot.isAI || !bot.alive || bot.id === entry.senderId) continue;
        const b = this.brains.get(bot.id);
        if (!b || b.personality !== 'detective' || b.sharedCctvInMeeting || b.defenseRepliesSent >= 2) continue;
        b.sharedCctvInMeeting = true;
        b.defenseRepliesSent++;
        const recent = b.cctvSightings.filter(c => now - c.time < 45000 && this.isPlayerAlive(c.id));
        if (recent.length > 0) {
          const latest = recent[recent.length - 1];
          this.queueChat(b, `저 보안실 CCTV 봤는데 ${latest.name}님이 ${latest.room} 복도 지나가는 거 보였어요!`, 1300 + Math.random() * 1100);
        } else {
          this.queueChat(b, '저 CCTV 보고 있었는데 제 카메라 쪽엔 특이사항이 없었어요.', 1400 + Math.random() * 1100);
        }
        break;
      }
    }

    // 5. Real-Time Personal Defense & Alibi Replies when an AI is mentioned!
    for (const target of mentionedPlayers) {
      if (!target.isAI || !target.alive) continue;
      const tb = this.brains.get(target.id);
      if (!tb || tb.defenseRepliesSent >= 2) continue;

      const alibi = this.getAlibiPhrase(target, tb);
      const witness = this.getRecentSighting(tb, entry.senderId);
      const senderBase = getBaseName(sender.name);

      if (isAccuseTone) {
        tb.defenseRepliesSent++;
        if (target.role === 'crewmate') {
          const lines = witness
            ? [
                `저 아니에요!! 아까 ${alibi}에서 미션하고 있었고 ${witness.name}님도 저 지나가는 거 봤을 거예요!`,
                `억울해요 진짜 시민인데... 저 ${alibi}에 있었어요. ${witness.name}님 저 보셨잖아요!`,
                `왜 저를 의심하세요? 전 계속 ${alibi}에서 미션 중이었는데 오히려 ${senderBase}님이 몰아가는 게 더 수상해요!`
              ]
            : [
                `저 진짜 시민이에요! 아까 ${alibi}에서 미션하고 있었습니다. 증거도 없이 몰아가지 마세요!`,
                `저 아닌데요?? 계속 ${alibi} 쪽에 있었는데 ${senderBase}님 본인은 어디 계셨는데요?`,
                `에이 저 결백해요! ${alibi}에서 미션하고 있었어요. 이번엔 일단 신중하게 봐요.`
              ];
          this.queueChat(tb, pick(lines), 1300 + Math.random() * 1400);
        } else {
          // Impostor calm defense + counter-deflection!
          const lines = [
            `무슨 소리예요 저 ${alibi}에서 미션하고 있었어요! ${senderBase}님이 괜히 저한테 뒤집어씌우는 거 아니에요?`,
            `저 아닙니다! 방금까지 ${alibi} 쪽에 있었는데 근거 없이 몰아가면 시민만 손해예요.`,
            `아니 저 진짜 억울하네... ${alibi}에서 미션 중이었어요. 오히려 ${senderBase}님 동선이 더 의심스러운데요?`
          ];
          this.queueChat(tb, pick(lines), 1400 + Math.random() * 1500);
        }
      } else if (isWhereTone || text.includes('?')) {
        tb.defenseRepliesSent++;
        const reply = witness
          ? `저는 아까 ${alibi}에서 미션하고 있었어요! 지나가다가 ${witness.name}님도 봤어요.`
          : `저는 방금 ${alibi} 쪽에서 미션 중이었어요!`;
        this.queueChat(tb, reply, 1200 + Math.random() * 1200);
      }
    }
  }

  // ================= MEETING TICK & SMART VOTING =================
  tickMeetingBots(now) {
    const isVotingPhase = this.room.phase === 'meeting_vote';
    const aliveHumans = Array.from(this.room.players.values()).filter(p => !p.isAI && p.alive);
    const allHumansVoted = isVotingPhase && aliveHumans.every(h => this.room.votes.has(h.id));

    for (const bot of this.room.players.values()) {
      // Dead AI cannot chat or vote
      if (!bot.isAI || !bot.alive) continue;
      const brain = this.brains.get(bot.id);
      if (!brain) continue;

      // Flush queued chat lines at natural human cadence
      if (brain.chatQueue.length > 0 && now >= brain.chatQueue[0].sendAt) {
        const item = brain.chatQueue.shift();
        this.room.addChatMessage(bot.id, item.text);
        brain.spokenOpening = true;
      }

      // Cast vote during voting phase
      if (isVotingPhase && !this.room.votes.has(bot.id)) {
        const voteReady = allHumansVoted
          ? (now >= this.room.votingStartTime + 900)
          : (now >= brain.meetingVoteTime);
        if (voteReady) {
          const choice = this.chooseVote(bot, brain);
          this.room.castVote(bot.id, choice);
        }
      }
    }
  }

  chooseVote(bot, brain) {
    const aliveOthers = Array.from(this.room.players.values()).filter(p => p.alive && p.id !== bot.id);
    if (aliveOthers.length === 0) return 'skip';

    const tally = new Map();
    for (const target of this.room.votes.values()) {
      if (target !== 'skip' && target !== bot.id) {
        tally.set(target, (tally.get(target) || 0) + 1);
      }
    }

    // 1. Impostor AI voting logic
    if (bot.role === 'impostor') {
      const crewOthers = aliveOthers.filter(p => p.role !== 'impostor');
      // Pile onto a crewmate who already has votes or chat suspicion!
      let bestCrew = null;
      let bestScore = 0;
      for (const c of crewOthers) {
        const score = (tally.get(c.id) || 0) * 3 + (this.meetingContext.calledOutSuspects.get(c.id) || 0);
        if (score > bestScore) {
          bestScore = score;
          bestCrew = c;
        }
      }
      if (bestCrew && bestScore >= 2.0) return bestCrew.id;
      if (Math.random() < 0.65) return 'skip';
      return crewOthers.length > 0 ? pick(crewOthers).id : 'skip';
    }

    // 2. Crewmate AI: 100% vote for directly/CCTV witnessed killer!
    if (brain.witnessedKill && brain.witnessedKill.killerId && this.isPlayerAlive(brain.witnessedKill.killerId)) {
      return brain.witnessedKill.killerId;
    }

    // 3. Evaluate accumulated suspicion + current tally (never vote visually confirmed crew!)
    let topSuspect = null;
    let topScore = 0;
    for (const other of aliveOthers) {
      if (brain.confirmedCrew.has(other.id)) continue;
      const susp = brain.suspicion.get(other.id) || 0;
      const voteBoost = (tally.get(other.id) || 0) * 1.4;
      const total = susp + voteBoost;
      if (total > topScore) {
        topScore = total;
        topSuspect = other;
      }
    }

    if (topSuspect && topScore >= 3.2) {
      return topSuspect.id;
    }
    if (topSuspect && topScore >= 2.0 && this.meetingContext.skipMentions < 2 && Math.random() < 0.65) {
      return topSuspect.id;
    }

    // No solid evidence -> smartly skip instead of random ejecting!
    return 'skip';
  }
}

module.exports = AIBotManager;
