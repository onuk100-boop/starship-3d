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

const COLOR_ALIASES = {
  red: ['빨강', '빨간', '레드', '적색'],
  blue: ['파랑', '파란', '블루', '청색'],
  green: ['초록', '녹색', '그린'],
  pink: ['분홍', '핑크'],
  orange: ['주황', '오렌지'],
  yellow: ['노랑', '노란', '옐로', '옐로우'],
  black: ['검정', '검은', '블랙', '까망'],
  white: ['하양', '하얀', '흰색', '화이트'],
  purple: ['보라', '퍼플'],
  cyan: ['하늘', '민트', '시안', '청록'],
  lime: ['연두', '라임'],
  brown: ['갈색', '브라운']
};

const ROOM_KEYWORDS = [
  { name: '식당', keys: ['식당', '카페', '카페테리아', '중앙'] },
  { name: '상부 엔진', keys: ['상부 엔진', '상부엔진', '윗엔진', '상엔'] },
  { name: '하부 엔진', keys: ['하부 엔진', '하부엔진', '아랫엔진', '하엔'] },
  { name: '의무실', keys: ['의무실', '의무', '메드베이', '스캔'] },
  { name: '무기고', keys: ['무기고', '무기', '소행성'] },
  { name: '원자로', keys: ['원자로', '리액터'] },
  { name: '보안실', keys: ['보안실', '보안', '시큐리티'] },
  { name: '관리실', keys: ['관리실', '관리', '어드민'] },
  { name: '산소실', keys: ['산소실', '산소', 'o2', '오투'] },
  { name: '항해실', keys: ['항해실', '항해', '네비'] },
  { name: '전기실', keys: ['전기실', '전기', '배전'] },
  { name: '창고', keys: ['창고', '스토리지'] },
  { name: '통신실', keys: ['통신실', '통신', '컴즈'] },
  { name: '실드', keys: ['실드', '보호막', '쉴드'] }
];

function extractRoomFromText(text) {
  const lower = String(text || '').toLowerCase();
  for (const r of ROOM_KEYWORDS) {
    for (const k of r.keys) {
      if (lower.includes(k)) return r.name;
    }
  }
  return null;
}

class AIBotManager {
  constructor(room) {
    this.room = room;
    this.brains = new Map();
    this.meetingContext = {
      bodyRoomStated: false,
      callerId: null,
      skipMentions: 0,
      calledOutSuspects: new Map(),
      claimedAlibis: new Map(),
      spokenPlayers: new Set(),
      lastSpeakerId: null,
      lastAccusedId: null,
      lastBotSentAt: 0,
      lastChatActivityAt: 0,
      nextFollowUpAt: 0,
      followUpCount: 0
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
        lastSentAt: 0,
        spokenTexts: new Set(),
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
      calledOutSuspects: new Map(),
      claimedAlibis: new Map(),
      spokenPlayers: new Set(),
      lastSpeakerId: null,
      lastAccusedId: null,
      lastBotSentAt: 0,
      lastChatActivityAt: now,
      nextFollowUpAt: now + 11500 + Math.random() * 3500,
      followUpCount: 0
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
      b.lastSentAt = 0;
      b.spokenTexts = new Set();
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

      let openDelay = 3000 + Math.random() * 5200;
      if (isCaller) openDelay = 1200 + Math.random() * 1000;
      else if (isWitness) openDelay = 1800 + Math.random() * 1200;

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

    // 1b. HIDE & SEEK MODE AI BRANCH
    if (this.room.isHideAndSeek()) {
      if (bot.role === 'impostor') {
        this.tickHideSeekSeeker(bot, brain, dt, now);
      } else {
        this.tickHideSeekSurvivor(bot, brain, dt, now);
      }
      return;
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
    if (!bot.watchingCCTV && this.checkNearbyDeadBody(bot, brain, dt, now)) {
      return;
    }

    // PRIORITY 4: PERSONALITY ROUTING ('detective' vs 'tasker')
    if (brain.personality === 'detective') {
      this.tickDetectiveBot(bot, brain, dt, now);
    } else {
      this.tickTaskerBot(bot, brain, dt, now);
    }
  }

  // ================= HIDE & SEEK AI (SEEKER HUNT & SURVIVOR FLEE/HIDE!) =================
  tickHideSeekSeeker(bot, brain, dt, now) {
    // Frozen in Cafeteria during initial 10s hide countdown
    if (now < (this.room.hideStartReleaseAt || 0)) {
      bot.yaw += dt * 1.1;
      return;
    }

    const isFinalHide = Boolean(this.room.finalHideAnnounced);
    const speedMult = isFinalHide ? 1.24 : 1.10;

    // Look for living visible survivors (or radar-track nearest survivor during Final Hide!)
    let target = null;
    let bestDist = Infinity;
    for (const p of this.room.players.values()) {
      if (p.id === bot.id || !p.alive || p.inVent || p.role === 'impostor') continue;
      const d = Math.hypot(p.x - bot.x, p.z - bot.z);
      const visible = d <= 16.5 && MAP.hasLineOfSight(bot.x, bot.z, p.x, p.z, this.room.lockedDoors);
      if ((visible || isFinalHide) && d < bestDist) {
        bestDist = d;
        target = p;
      }
    }

    if (target) {
      if (bestDist <= 2.6 && now >= bot.killCooldownEnd && MAP.hasLineOfSight(bot.x, bot.z, target.x, target.z, this.room.lockedDoors)) {
        if (this.room.attemptKill(bot.id, target.id)) return;
      }
      this.moveToward(bot, brain, target.x, target.z, dt, now, speedMult);
      return;
    }

    // Sweep rooms briskly hunting for hidden survivors!
    if (brain.state === 'hunt_patrol' && brain.path.length > 0) {
      this.followPath(bot, brain, dt, now, speedMult);
      return;
    }
    const curRoom = MAP.getRoomAtWorld(bot.x, bot.z);
    const spots = PATROL_SPOTS.filter(s => s.room !== curRoom.id);
    const spot = pick(spots.length > 0 ? spots : PATROL_SPOTS);
    if (this.setPathTo(bot, brain, spot.pos.x, spot.pos.z)) {
      brain.state = 'hunt_patrol';
    }
  }

  tickHideSeekSurvivor(bot, brain, dt, now) {
    // Currently hiding inside a vent -> wait safely (auto-exits at 8s or when seeker leaves)
    if (bot.inVent) {
      return;
    }

    const seeker = Array.from(this.room.players.values()).find(p => p.alive && p.role === 'impostor');
    const inHeadStart = now < (this.room.hideStartReleaseAt || 0);

    if (seeker) {
      const distSeeker = Math.hypot(seeker.x - bot.x, seeker.z - bot.z);

      // Emergency vent hide if seeker is right on our heels!
      if (!inHeadStart && distSeeker < 7.5 && (bot.ventUsesLeft || 0) > 0 && Math.random() < 0.08) {
        for (const v of MAP.VENTS) {
          if (Math.hypot(v.pos.x - bot.x, v.pos.z - bot.z) < 2.2) {
            this.room.handleVent(bot.id, 'toggle');
            return;
          }
        }
      }

      // Flee urgently if Seeker is nearby OR scatter away from Cafeteria during initial 10s head start!
      const dangerDist = inHeadStart ? 18.0 : 14.5;
      if (distSeeker < dangerDist) {
        if (bot.scanning) this.room.setScanning(bot.id, false);
        if (brain.state !== 'flee_seeker' || brain.path.length === 0) {
          // Pick a patrol spot far away from the Seeker!
          const farSpots = PATROL_SPOTS
            .map(s => ({ s, d: Math.hypot(s.pos.x - seeker.x, s.pos.z - seeker.z) }))
            .sort((a, b) => b.d - a.d)
            .slice(0, 5);
          const chosen = pick(farSpots).s;
          if (this.setPathTo(bot, brain, chosen.pos.x, chosen.pos.z)) {
            brain.state = 'flee_seeker';
            brain.targetTaskId = null;
          }
        }
        if (brain.path.length > 0) {
          this.followPath(bot, brain, dt, now, 1.0);
          return;
        }
      } else if (brain.state === 'flee_seeker') {
        brain.state = 'idle';
        brain.path = [];
      }
    }

    // Safe for now -> complete tasks to shave -10s off the survival timer!
    this.handleCrewmateTasks(bot, brain, dt, now, false);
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

  checkNearbyDeadBody(bot, brain, dt, now) {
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
          this.moveToward(bot, brain, body.x, body.z, dt, now, 1.0);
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
        this.room.triggerSabotage(bot.id, pick(['lights', 'reactor', 'o2', 'comms']));
      }
    }
    if (now >= brain.nextDoorCheck) {
      brain.nextDoorCheck = now + 18000 + Math.random() * 14000;
      if (Math.random() < 0.3) {
        const readyRooms = Object.keys(MAP.DOOR_ROOMS).filter(rid => now >= (this.room.doorCooldowns?.[rid] || 0));
        if (readyRooms.length > 0) this.room.lockDoor(bot.id, pick(readyRooms));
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
        const type = pick(['lights', 'reactor', 'o2', 'comms']);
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
        if (MAP.DOOR_ROOMS[vicRoom.id] && now >= (this.room.doorCooldowns?.[vicRoom.id] || 0) && now >= brain.nextDoorCheck && Math.random() < 0.35) {
          brain.nextDoorCheck = now + 15000;
          this.room.lockDoor(bot.id, vicRoom.id);
        }

        if (bestDist <= 2.4) {
          const killed = this.room.attemptKill(bot.id, bestVictim.id);
          if (killed) {
            // Try locking room door behind kill to delay discovery
            const killRoom = MAP.getRoomAtWorld(bot.x, bot.z);
            if (MAP.DOOR_ROOMS[killRoom.id] && now >= (this.room.doorCooldowns?.[killRoom.id] || 0) && Math.random() < 0.45) {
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

  // ================= HUMAN-LIKE MULTI-TURN MEETING CHAT & CONVERSATION ENGINE =================
  queueChat(brain, text, delayMs) {
    if (!text) return;
    const clean = String(text).trim();
    if (!clean) return;
    if (brain.spokenTexts && brain.spokenTexts.has(clean)) return;
    if (brain.chatQueue.some(q => q.text === clean)) return;
    if (brain.chatQueue.length >= 2) return;
    brain.chatQueue.push({ sendAt: Date.now() + delayMs, text: clean });
    brain.chatQueue.sort((a, b) => a.sendAt - b.sendAt);
  }

  findMentionedPlayers(text, excludeId = null) {
    const mentioned = [];
    const lower = String(text || '').toLowerCase();
    for (const p of this.room.players.values()) {
      if (!p.alive || p.id === excludeId) continue;
      const base = getBaseName(p.name);
      let matched = false;
      if (base.length >= 2 && text.includes(base)) {
        matched = true;
      } else if (p.color && COLOR_ALIASES[p.color]) {
        for (const alias of COLOR_ALIASES[p.color]) {
          if (lower.includes(alias)) {
            matched = true;
            break;
          }
        }
      }
      if (matched) mentioned.push(p);
    }
    return mentioned;
  }

  getTopSuspectFor(bot, brain) {
    if (bot.role === 'crewmate' && brain.witnessedKill && brain.witnessedKill.killerId && this.isPlayerAlive(brain.witnessedKill.killerId)) {
      return this.room.players.get(brain.witnessedKill.killerId) || null;
    }
    let topP = null;
    let topScore = 0;
    for (const p of this.room.players.values()) {
      if (!p.alive || p.id === bot.id) continue;
      if (bot.role === 'impostor' && p.role === 'impostor') continue;
      if (bot.role === 'crewmate' && brain.confirmedCrew.has(p.id)) continue;
      const score = (brain.suspicion.get(p.id) || 0) + (this.meetingContext.calledOutSuspects.get(p.id) || 0) * 0.7;
      if (score > topScore) {
        topScore = score;
        topP = p;
      }
    }
    return topScore >= 1.5 ? topP : null;
  }

  getEligibleAliveAIs(excludeId = null, maxReplies = 8) {
    const now = Date.now();
    const list = [];
    for (const p of this.room.players.values()) {
      if (!p.isAI || !p.alive || p.id === excludeId) continue;
      const b = this.brains.get(p.id);
      if (!b) continue;
      if (b.defenseRepliesSent >= maxReplies) continue;
      if (b.chatQueue.length >= 2) continue;
      if (now - b.lastSentAt < 2200) continue;
      list.push({ bot: p, brain: b });
    }
    return list;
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

  getRecentSighting(brain, excludeId = null, maxAgeMs = 36000) {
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
      const s = this.getRecentSighting(brain);
      if (s) {
        return `아까 ${s.room} 쪽 동선이 좀 이상해서 회의 열었어요. ${s.name}님 아까 무슨 미션 하셨나요?`;
      }
      return '다들 동선 한번 정리하고 갈까요? 어디 계셨는지 말씀해주세요!';
    }

    // 3. Impostor Opening Chat (Realistic Fake Alibi / Blending In!)
    if (bot.role === 'impostor') {
      const s = this.getRecentSighting(brain);
      if (info && info.reason === 'report' && !this.meetingContext.bodyRoomStated && Math.random() < 0.4) {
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
    if (brain.confirmedCrew.size > 0 && Math.random() < 0.55) {
      const aliveConfirmed = Array.from(brain.confirmedCrew).filter(id => this.isPlayerAlive(id));
      if (aliveConfirmed.length > 0) {
        const cp = this.room.players.get(pick(aliveConfirmed));
        if (cp) {
          return `저 아까 의무실에서 ${cp.name}님 스캔하는 거 직접 봤어요! ${cp.name}님은 확시입니다. 전 지금 ${alibi} 쪽에 있었어요.`;
        }
      }
    }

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

  // ================= REAL-TIME CONVERSATION ENGINE (HUMAN <-> AI & AI <-> AI!) =================
  onChatMessage(entry) {
    if (!entry || !entry.text) return;
    const text = entry.text.trim();
    const lower = text.toLowerCase();
    const sender = this.room.players.get(entry.senderId);
    if (!sender) return;

    const now = Date.now();
    const isHuman = !sender.isAI;
    const senderBase = getBaseName(sender.name);
    const bodyRoom = this.room.lastMeetingBodyRoom;
    const prevSpeakerId = this.meetingContext.lastSpeakerId;

    this.meetingContext.spokenPlayers.add(sender.id);
    this.meetingContext.lastSpeakerId = sender.id;
    this.meetingContext.lastChatActivityAt = now;
    // Push back idle follow-up timer whenever someone chats
    this.meetingContext.nextFollowUpAt = now + 6200 + Math.random() * 3800;

    if (bodyRoom && text.includes(bodyRoom)) {
      this.meetingContext.bodyRoomStated = true;
    }

    const isSkipTone = /스킵|skip|넘겨|넘기|증거\s*없/i.test(text);
    if (isSkipTone) this.meetingContext.skipMentions++;

    const isAccuseTone = /수상|의심|임포|범인|죽였|죽이|킬|투표|몰아|찍자|찍어|찍을|확임|거짓|구라|벤트|도망|범인/i.test(text);
    const isWhereTone = /어디|위치|어느\s*방|뭐\s*했|뭐했|알리바이|어디서|어디였|어디에|동선/i.test(text);
    const isBodyWhereTone = /(시체|발견|신고|죽은|죽었).*(어디|어느|위치)|(어디|위치|어느\s*방).*(시체|발견|신고|나왔|나온|죽었)/i.test(text) || /^어디\??$|^어디에요\??$|^어디야\??$|^어디임\??$/.test(text);
    const isCctvTone = /cctv|씨씨티비|카메라|보안실/i.test(lower);
    const isAskWhoTone = /(누가|누구).*(임포|범인|수상|의심|찍|투표|죽|킬|갔)|의심.*사람|수상.*사람|누구\s*같|어떻게\s*생각|어쩌지|어떡/i.test(text);
    const isSelfDefenseTone = /(나|저|난|전).*(아니|시민|억울|결백|미션|안\s*죽|못\s*봤)|아니에요|아니야|아님|억울|진짜\s*시민/i.test(text);
    const isProofAskTone = /증거|진짜\??|확실|구라|거짓말|왜\s*의심|왜\s*수상|믿어도/i.test(text);
    const isAgreeTone = /^(맞아|ㅇㅇ|ㅇㅋ|오키|동의|인정|그러게|그래|좋아|콜|알겠|ㄱㄱ)/i.test(text) || /맞는\s*듯|인정|동의함|그럴\s*듯/i.test(text);
    const isMissionTone = /미션|태스크|몇\s*개|얼마나\s*남|다\s*했/i.test(text);
    const isScanTone = /확시|스캔|의무실.*같이/i.test(text);

    const mentionedPlayers = this.findMentionedPlayers(text, entry.senderId);
    const claimedRoom = extractRoomFromText(text);
    let anyReplied = false;

    // 1. Update suspicion when someone accuses a named/colored player
    if (isAccuseTone && mentionedPlayers.length > 0) {
      const strongWitnessClaim = /직접\s*봤|눈으로|cctv|찍혔|확임포|킬하는|죽이는/i.test(text);
      const boost = strongWitnessClaim ? 4.5 : (isHuman ? 2.4 : 1.4);

      for (const target of mentionedPlayers) {
        this.meetingContext.lastAccusedId = target.id;
        this.meetingContext.calledOutSuspects.set(
          target.id,
          (this.meetingContext.calledOutSuspects.get(target.id) || 0) + boost
        );
        for (const bot of this.room.players.values()) {
          if (!bot.isAI || !bot.alive || bot.role !== 'crewmate' || bot.id === target.id) continue;
          const b = this.brains.get(bot.id);
          if (!b || b.confirmedCrew.has(target.id)) continue;
          b.suspicion.set(target.id, (b.suspicion.get(target.id) || 0) + boost);
        }
      }
    }

    // 2. If someone asks where the body was found -> Reporter AI answers (or if human reported, AI asks!)
    if (isBodyWhereTone && bodyRoom) {
      const caller = this.room.players.get(this.meetingContext.callerId);
      if (caller && caller.isAI && caller.alive && caller.id !== entry.senderId) {
        const cb = this.brains.get(caller.id);
        if (cb && cb.defenseRepliesSent < 8) {
          this.meetingContext.bodyRoomStated = true;
          cb.defenseRepliesSent++;
          this.queueChat(cb, pick([
            `${bodyRoom}에서 발견했어요!`,
            `시체는 ${bodyRoom} 쪽에 있었어요! 혹시 근처에 계셨던 분 있나요?`
          ]), 1000 + Math.random() * 900);
          anyReplied = true;
        }
      } else if (isHuman && !this.meetingContext.bodyRoomStated) {
        const pool = this.getEligibleAliveAIs(entry.senderId, 7);
        if (pool.length > 0) {
          const { brain } = pick(pool);
          brain.defenseRepliesSent++;
          this.queueChat(brain, `어 그러게요, 신고하신 분이 아직 위치를 안 알려주셨는데 어느 방이었어요?`, 1300 + Math.random() * 1000);
          anyReplied = true;
        }
      }
    }

    // 3. Direct Mentions (by Name OR Color) -> Targeted AI responds (works for BOTH Human->AI and AI->AI!)
    for (const target of mentionedPlayers) {
      if (!target.isAI || !target.alive) continue;
      const tb = this.brains.get(target.id);
      if (!tb || tb.defenseRepliesSent >= 8) continue;
      // Avoid infinite AI-to-AI ping-pong loops
      if (!isHuman && tb.defenseRepliesSent >= 3) continue;

      const alibi = this.getAlibiPhrase(target, tb);
      const witness = this.getRecentSighting(tb, entry.senderId);

      if (isAccuseTone) {
        tb.defenseRepliesSent++;
        if (target.role === 'crewmate') {
          const lines = witness
            ? [
                `저 아니에요!! 아까 ${alibi}에서 미션하고 있었고 ${witness.name}님도 저 지나가는 거 봤을 거예요!`,
                `억울해요 진짜 시민인데... 저 ${alibi}에 있었어요. ${witness.name}님 저 보셨잖아요!`,
                `왜 저를 의심하세요? 전 계속 ${alibi}에서 미션 중이었는데 오히려 ${senderBase}님이 몰아가는 게 더 수상해요!`,
                `진짜 저 아니에요! 저 죽이면 시민만 손해예요. 아까 ${alibi}에서 미션 중이었다니까요!`
              ]
            : [
                `저 진짜 시민이에요! 아까 ${alibi}에서 미션하고 있었습니다. 증거도 없이 몰아가지 마세요!`,
                `저 아닌데요?? 계속 ${alibi} 쪽에 있었는데 ${senderBase}님 본인은 어디 계셨는데요?`,
                `에이 저 결백해요! ${alibi}에서 미션하고 있었어요. 이번엔 일단 신중하게 봐요.`,
                `제가 왜요?! 아까 ${alibi}에서 미션만 했는데요. ${senderBase}님이 자꾸 저한테 몰아가시네요?`
              ];
          this.queueChat(tb, pick(lines), 1300 + Math.random() * 1300);
        } else {
          const lines = [
            `무슨 소리예요 저 ${alibi}에서 미션하고 있었어요! ${senderBase}님이 괜히 저한테 뒤집어씌우는 거 아니에요?`,
            `저 아닙니다! 방금까지 ${alibi} 쪽에 있었는데 근거 없이 몰아가면 시민만 손해예요.`,
            `아니 저 진짜 억울하네... ${alibi}에서 미션 중이었어요. 오히려 ${senderBase}님 동선이 더 의심스러운데요?`,
            `증거도 없이 저 찍으시면 안 되죠! 저 계속 ${alibi} 쪽에 있었어요.`
          ];
          this.queueChat(tb, pick(lines), 1400 + Math.random() * 1400);
        }
        anyReplied = true;

        // Sometimes a 3rd AI chimes in to either defend or pile on!
        if (isHuman && Math.random() < 0.65) {
          const bystanders = this.getEligibleAliveAIs(target.id, 7).filter(x => x.bot.id !== entry.senderId);
          if (bystanders.length > 0) {
            const vouchBot = bystanders.find(x => x.bot.role === 'crewmate' && (x.brain.confirmedCrew.has(target.id) || x.brain.sightings.has(target.id)));
            if (vouchBot && Math.random() < 0.6) {
              const s = vouchBot.brain.sightings.get(target.id);
              vouchBot.brain.defenseRepliesSent++;
              this.queueChat(vouchBot.brain, s
                ? `잠깐만요, 아까 ${s.room} 쪽에서 ${target.name}님 지나가는 건 저도 봤어요. 확실한 증거 있어요?`
                : `${target.name}님은 아까 의무실 스캔하신 확시예요! 다른 분 찾아봐야 해요.`, 2700 + Math.random() * 1400);
            } else {
              const { bot: sideBot, brain: sideBrain } = pick(bystanders);
              sideBrain.defenseRepliesSent++;
              this.queueChat(sideBrain, pick([
                `오 저도 ${getBaseName(target.name)}님 아까부터 좀 조용해서 수상하게 보고 있었어요.`,
                `흠... ${senderBase}님 말이 일리 있는 것 같기도 하고, ${getBaseName(target.name)}님 동선이 좀 애매하긴 하네요.`,
                `진짜 ${getBaseName(target.name)}님 맞아요? 확실하면 저도 따라갈게요!`
              ]), 2800 + Math.random() * 1500);
            }
          }
        }
      } else if (isWhereTone || text.includes('?')) {
        tb.defenseRepliesSent++;
        const reply = witness
          ? pick([
              `저는 아까 ${alibi}에서 미션하고 있었어요! 지나가다가 ${witness.name}님도 봤어요.`,
              `전 ${alibi} 쪽에 있었어요! ${witness.name}님이랑 스쳐 지나갔는데 기억하시죠?`
            ])
          : pick([
              `저는 방금 ${alibi} 쪽에서 미션 중이었어요! ${senderBase}님은 어디 계셨어요?`,
              `아까 계속 ${alibi}에 있었어요! 별다른 건 못 봤네요.`
            ]);
        this.queueChat(tb, reply, 1200 + Math.random() * 1100);
        anyReplied = true;
      } else if (isHuman) {
        // Human mentioned this AI casually (without accuse/where keywords) -> still respond naturally!
        tb.defenseRepliesSent++;
        this.queueChat(tb, pick([
          `네 ${senderBase}님! 저는 ${alibi} 쪽에서 미션 중이었어요. 혹시 의심 가는 분 있으세요?`,
          `저 부르셨어요? 전 일단 ${alibi}에 있었는데, ${senderBase}님은 누구 의심하세요?`
        ]), 1300 + Math.random() * 1100);
        anyReplied = true;
      }
    }

    // 4. Follow-up aimed at the PREVIOUS AI speaker without repeating its name (e.g. "진짜?", "증거 있어?", "거짓말 아냐?")
    if (!anyReplied && isHuman && prevSpeakerId && prevSpeakerId !== entry.senderId) {
      const prevBot = this.room.players.get(prevSpeakerId);
      if (prevBot && prevBot.isAI && prevBot.alive) {
        const pb = this.brains.get(prevBot.id);
        if (pb && pb.defenseRepliesSent < 8 && (isProofAskTone || isWhereTone || isAccuseTone)) {
          pb.defenseRepliesSent++;
          const alibi = this.getAlibiPhrase(prevBot, pb);
          if (pb.witnessedKill && pb.witnessedKill.killerId && this.isPlayerAlive(pb.witnessedKill.killerId)) {
            this.queueChat(pb, `진짜예요!! 제가 ${pb.witnessedKill.viaCCTV ? '보안실 CCTV로' : '눈앞에서'} ${pb.witnessedKill.killerName}님 킬하는 걸 똑똑히 봤다니까요! 믿어주세요!`, 1200 + Math.random() * 900);
          } else if (isProofAskTone) {
            this.queueChat(pb, pick([
              `확실한 물증까지는 아닌데 동선이 딱 겹쳐서 의심되는 거예요! ${senderBase}님 생각은 어떠세요?`,
              `거짓말 아니에요! 저 진짜 ${alibi} 쪽에서 미션만 하고 있었어요.`,
              `제가 본 그대로 말씀드린 거예요! 다른 분들 알리바이랑 비교해보면 답 나올 것 같은데요?`
            ]), 1200 + Math.random() * 1000);
          } else {
            this.queueChat(pb, pick([
              `저는 아까 ${alibi} 쪽에 있었어요! ${senderBase}님은 아까 어디 계셨나요?`,
              `방금까지 ${alibi}에서 미션하고 있었어요. 저 말고 다른 분 동선도 들어봐요!`
            ]), 1200 + Math.random() * 1000);
          }
          anyReplied = true;
        }
      }
    }

    // 5. Human shares their own room/alibi -> AIs cross-check with REAL memory (vouch OR catch contradiction!)
    if (!anyReplied && isHuman && claimedRoom && !isBodyWhereTone) {
      this.meetingContext.claimedAlibis.set(sender.id, claimedRoom);
      const pool = this.getEligibleAliveAIs(entry.senderId, 8);
      if (pool.length > 0) {
        // Check if any Crewmate AI actually saw the human recently!
        let reacted = false;
        for (const { bot, brain } of pool) {
          if (bot.role !== 'crewmate') continue;
          const seen = brain.sightings.get(sender.id);
          if (seen && now - seen.time < 32000 && seen.room !== '복도') {
            brain.defenseRepliesSent++;
            if (seen.room === claimedRoom) {
              this.queueChat(brain, pick([
                `맞아요! 아까 ${claimedRoom} 쪽에서 ${senderBase}님 봤어요. 알리바이 인정합니다!`,
                `오 저도 ${claimedRoom} 지나갈 때 ${senderBase}님 마주쳤어요! ${senderBase}님은 괜찮은 것 같아요.`
              ]), 1200 + Math.random() * 1100);
            } else {
              brain.suspicion.set(sender.id, (brain.suspicion.get(sender.id) || 0) + 2.6);
              this.queueChat(brain, pick([
                `어? 잠깐만요, 아까 ${seen.room} 쪽에서 ${senderBase}님 본 것 같은데 왜 ${claimedRoom}에 있었다고 하세요??`,
                `잠깐, ${senderBase}님 아까 ${seen.room} 근처에서 지나가시지 않았어요? ${claimedRoom} 맞아요? 좀 수상한데...`
              ]), 1300 + Math.random() * 1200);
            }
            reacted = true;
            anyReplied = true;
            break;
          }
        }
        if (!reacted) {
          const { brain } = pick(pool);
          brain.defenseRepliesSent++;
          if (bodyRoom && claimedRoom === bodyRoom) {
            brain.suspicion.set(sender.id, (brain.suspicion.get(sender.id) || 0) + 1.5);
            this.queueChat(brain, `어?! 시체가 ${bodyRoom}에서 나왔는데 거기 계셨어요? 근처에서 다른 사람은 못 보셨나요?`, 1300 + Math.random() * 1100);
          } else {
            this.queueChat(brain, pick([
              `오 ${claimedRoom} 쪽에 계셨구나! 거기서 혹시 다른 분 지나가는 건 못 보셨어요?`,
              `알겠어요, ${senderBase}님은 ${claimedRoom}이셨네요. 그럼 ${bodyRoom ? bodyRoom + ' 근처에 있던 분' : '수상한 분'}이 누구지...`,
              `${claimedRoom}에서 미션 하셨군요! 혹시 지금 제일 의심 가는 사람 있어요?`
            ]), 1300 + Math.random() * 1100);
          }
          anyReplied = true;
        }
      }
    }

    // 6. CCTV question -> Detective AI (or any AI) replies!
    if (!anyReplied && isHuman && isCctvTone) {
      const pool = this.getEligibleAliveAIs(entry.senderId, 8);
      const det = pool.find(x => x.brain.personality === 'detective');
      if (det) {
        det.brain.sharedCctvInMeeting = true;
        det.brain.defenseRepliesSent++;
        const recent = det.brain.cctvSightings.filter(c => now - c.time < 45000 && this.isPlayerAlive(c.id));
        if (recent.length > 0) {
          const latest = recent[recent.length - 1];
          this.queueChat(det.brain, `저 보안실 CCTV 봤는데 ${latest.name}님이 ${latest.room} 복도 지나가는 거 보였어요!`, 1200 + Math.random() * 1000);
        } else {
          this.queueChat(det.brain, '저 CCTV 보고 있었는데 제 카메라 쪽엔 특이사항이 없었어요.', 1200 + Math.random() * 1000);
        }
        anyReplied = true;
      } else if (pool.length > 0) {
        const { brain } = pick(pool);
        brain.defenseRepliesSent++;
        this.queueChat(brain, pick([
          '이번 라운드엔 CCTV 본 사람이 없나 봐요... 다음 라운드에 누가 보안실 좀 봐줄래요?',
          '저는 미션하느라 보안실 쪽은 못 가봤어요!'
        ]), 1300 + Math.random() * 1000);
        anyReplied = true;
      }
    }

    // 7. Human asks "누가 임포 같아?" / "누구 찍을래?" -> 1~2 AIs share their deduction!
    if (!anyReplied && isHuman && isAskWhoTone) {
      const pool = this.getEligibleAliveAIs(entry.senderId, 8);
      if (pool.length > 0) {
        const responders = pool.sort(() => Math.random() - 0.5).slice(0, Math.min(2, pool.length));
        responders.forEach(({ bot, brain }, idx) => {
          brain.defenseRepliesSent++;
          const sus = this.getTopSuspectFor(bot, brain);
          const delay = (1200 + idx * 1700) + Math.random() * 900;
          if (sus) {
            this.queueChat(brain, pick([
              `저는 지금 ${sus.name}님이 제일 수상해 보여요. 동선이 좀 애매하지 않아요?`,
              `흠... 저는 ${sus.name}님 쪽에 한 표 두고 싶어요. ${senderBase}님은 어떻게 보세요?`
            ]), delay);
          } else {
            this.queueChat(brain, pick([
              `아직 확실한 증거가 없어서 이번엔 스킵하고 다음 라운드 동선 보는 게 안전할 것 같아요!`,
              `솔직히 감이 잘 안 잡히네요... 괜히 시민 날리면 손해니까 스킵할까요?`,
              `아직 누구라고 딱 찍기 애매한 것 같아요. ${senderBase}님은 의심 가는 분 있으세요?`
            ]), delay);
          }
        });
        anyReplied = true;
      }
    }

    // 8. Human mentions Skip / Vote -> AIs agree or object if they witnessed a kill!
    if (!anyReplied && isHuman && isSkipTone) {
      const pool = this.getEligibleAliveAIs(entry.senderId, 8);
      const witnessBot = pool.find(x => x.bot.role === 'crewmate' && x.brain.witnessedKill && x.brain.witnessedKill.killerId && this.isPlayerAlive(x.brain.witnessedKill.killerId));
      if (witnessBot) {
        witnessBot.brain.defenseRepliesSent++;
        this.queueChat(witnessBot.brain, `안 돼요!! 제가 ${witnessBot.brain.witnessedKill.killerName}님 킬하는 거 직접 봤는데 스킵하면 안 됩니다!`, 1100 + Math.random() * 800);
        anyReplied = true;
      } else if (pool.length > 0) {
        const responders = pool.sort(() => Math.random() - 0.5).slice(0, Math.min(2, pool.length));
        responders.forEach(({ brain }, idx) => {
          brain.defenseRepliesSent++;
          this.queueChat(brain, pick([
            '좋아요! 확실한 증거 없으니까 이번엔 스킵해요.',
            'ㅇㅋ 스킵하고 미션 빨리 끝냅시다!',
            '네, 무리하게 찍지 말고 스킵하죠. 투표 열어주시면 바로 누를게요!'
          ]), (1100 + idx * 1500) + Math.random() * 800);
        });
        anyReplied = true;
      }
    }

    // 9. Human asks about Missions -> AIs share real (or faked) remaining task count!
    if (!anyReplied && isHuman && isMissionTone) {
      const pool = this.getEligibleAliveAIs(entry.senderId, 8);
      const responders = pool.sort(() => Math.random() - 0.5).slice(0, Math.min(2, pool.length));
      responders.forEach(({ bot, brain }, idx) => {
        brain.defenseRepliesSent++;
        const delay = (1200 + idx * 1600) + Math.random() * 800;
        if (bot.role === 'crewmate') {
          const left = bot.tasks.filter(t => !t.completed).length;
          this.queueChat(brain, left === 0
            ? '저는 벌써 미션 다 끝냈어요! 이제 순찰이랑 CCTV 위주로 볼게요.'
            : `저는 미션 ${left}개 남았어요! 다음 라운드에 얼른 끝낼게요.`, delay);
        } else {
          this.queueChat(brain, pick([
            '저도 이제 미션 1~2개 정도 남았어요!',
            '거의 다 했어요, 다운로드만 끝나면 완료예요!'
          ]), delay);
        }
        anyReplied = true;
      });
    }

    // 10. Human mentions Visual Scan (확시)
    if (!anyReplied && isHuman && isScanTone) {
      const pool = this.getEligibleAliveAIs(entry.senderId, 8);
      if (pool.length > 0) {
        const { bot, brain } = pick(pool);
        brain.defenseRepliesSent++;
        const hasScan = bot.role === 'crewmate' && bot.tasks.some(t => t.id === 'med_scan' && !t.completed);
        this.queueChat(brain, hasScan
          ? `오 저도 의무실 스캔 미션 있어요! 다음 라운드에 같이 가서 서로 확시 해요!`
          : `좋아요! ${senderBase}님 확시 가능하시면 다음 턴에 제가 의무실 따라가서 봐드릴게요!`, 1200 + Math.random() * 1000);
        anyReplied = true;
      }
    }

    // 11. Human defends themselves ("나 아니야", "억울해", "진짜 시민")
    if (!anyReplied && isHuman && isSelfDefenseTone) {
      const pool = this.getEligibleAliveAIs(entry.senderId, 8);
      if (pool.length > 0) {
        const { bot, brain } = pick(pool);
        brain.defenseRepliesSent++;
        const sus = this.getTopSuspectFor(bot, brain);
        this.queueChat(brain, pick([
          `알겠어요, 일단 ${senderBase}님 말 믿어볼게요! 그럼 누가 제일 수상해 보이세요?`,
          `흠 진짜 시민이시라면 다행인데... 다음 라운드에 저랑 같이 다니실래요?`,
          sus && sus.id !== sender.id
            ? `오케이, 그럼 ${senderBase}님 말고 ${sus.name}님 쪽을 더 봐야겠네요.`
            : `일단 알리바이 들어보니 그럴듯하네요. 이번엔 신중하게 가죠!`
        ]), 1200 + Math.random() * 1100);
        anyReplied = true;
      }
    }

    // 12. Human agrees ("맞아", "ㅇㅇ", "좋아") or says anything else -> NEVER ignore the human!
    if (!anyReplied && isHuman) {
      const pool = this.getEligibleAliveAIs(entry.senderId, 8);
      if (pool.length > 0) {
        const { bot, brain } = pick(pool);
        brain.defenseRepliesSent++;
        const sus = this.getTopSuspectFor(bot, brain);
        if (isAgreeTone) {
          this.queueChat(brain, sus
            ? pick([
                `그렇죠! 그럼 이번엔 ${sus.name}님 쪽으로 의견 모이는 건가요?`,
                `맞아요, 슬슬 정리하고 투표 진행해도 될 것 같아요!`
              ])
            : pick([
                `그쵸! 다들 의견 정리됐으면 투표 시작해도 좋을 것 같아요.`,
                `좋아요, 다음 라운드엔 서로 동선 잘 체크해요!`
              ]), 1200 + Math.random() * 1000);
        } else {
          this.queueChat(brain, pick([
            `맞아요, ${senderBase}님은 이번 판 누가 제일 수상하다고 보세요?`,
            `저도 고민되네요... ${bodyRoom ? bodyRoom + ' 근처에 있던 사람' : '아까 말 없던 사람'}부터 확인해볼까요?`,
            `일단 다들 동선 한번씩만 더 맞춰보고 투표할까요?`,
            `오 그래요? ${senderBase}님 아까 미션하시면서 수상한 사람 못 보셨어요?`
          ]), 1300 + Math.random() * 1100);
        }
      }
    }
  }

  // Organic multi-turn AI <-> AI & AI -> Human follow-up discussion during quiet pauses
  triggerOrganicFollowUp(now) {
    if (this.room.phase !== 'meeting_discuss') return;
    if (this.meetingContext.followUpCount >= 9) return;
    if (now < this.meetingContext.nextFollowUpAt) return;

    const pool = this.getEligibleAliveAIs(null, 7);
    if (pool.length === 0) return;

    // Make sure opening statements have mostly finished first
    const spokenBots = pool.filter(x => x.brain.spokenOpening);
    if (spokenBots.length === 0) {
      this.meetingContext.nextFollowUpAt = now + 2500;
      return;
    }

    this.meetingContext.followUpCount++;
    this.meetingContext.nextFollowUpAt = now + 7000 + Math.random() * 4500;

    const { bot, brain } = pick(spokenBots);
    const bodyRoom = this.room.lastMeetingBodyRoom;

    // Option A: Ask a quiet player (often the human!) where they were!
    const quietPlayers = Array.from(this.room.players.values()).filter(
      p => p.alive && p.id !== bot.id && !this.meetingContext.spokenPlayers.has(p.id)
    );
    if (quietPlayers.length > 0 && Math.random() < 0.5) {
      const target = pick(quietPlayers);
      brain.defenseRepliesSent++;
      this.queueChat(brain, pick([
        `${target.name}님은 아까 어디 계셨어요? 조용하시네...`,
        `${target.name}님 동선도 좀 공유해주세요! 어느 방에 계셨어요?`
      ]), 500 + Math.random() * 600);
      return;
    }

    // Option B: Detective or Crewmate pushes on current top suspect!
    const sus = this.getTopSuspectFor(bot, brain);
    if (sus && Math.random() < 0.6) {
      brain.defenseRepliesSent++;
      this.queueChat(brain, pick([
        `정리해보면 ${sus.name}님이 제일 의심스러운데 다들 어떻게 생각하세요?`,
        `${sus.name}님, 아까 알리바이가 좀 애매한 것 같은데 정확히 어느 방에 계셨던 거예요?`,
        `저는 ${sus.name}님 찍을 생각인데 다른 분들은 누구 투표하실 거예요?`
      ]), 500 + Math.random() * 700);
      return;
    }

    // Option C: Cross-examine another alive player (including humans) or suggest moving to vote!
    const others = Array.from(this.room.players.values()).filter(p => p.alive && p.id !== bot.id);
    if (others.length > 0 && this.meetingContext.followUpCount <= 4 && Math.random() < 0.65) {
      const target = pick(others);
      brain.defenseRepliesSent++;
      this.queueChat(brain, bodyRoom
        ? `${target.name}님은 아까 ${bodyRoom} 근처 지나가신 적 없어요?`
        : `${target.name}님은 지금 누가 제일 수상해 보이세요?`, 500 + Math.random() * 700);
      return;
    }

    brain.defenseRepliesSent++;
    this.queueChat(brain, pick([
      '다들 얘기 어느 정도 나온 것 같은데 슬슬 투표 진행할까요?',
      '확실한 증거가 안 나오면 이번엔 스킵하고 다음 라운드에 CCTV랑 동선 잘 봐요!',
      '방장님, 토론 끝나면 투표 진행 눌러주세요!'
    ]), 500 + Math.random() * 700);
  }

  // ================= MEETING TICK & SMART VOTING =================
  tickMeetingBots(now) {
    const isVotingPhase = this.room.phase === 'meeting_vote';
    const aliveHumans = Array.from(this.room.players.values()).filter(p => !p.isAI && p.alive);
    const allHumansVoted = isVotingPhase && aliveHumans.every(h => this.room.votes.has(h.id));

    // Keep discussion lively with natural follow-up questions during pauses
    this.triggerOrganicFollowUp(now);

    for (const bot of this.room.players.values()) {
      // Dead AI cannot chat or vote
      if (!bot.isAI || !bot.alive) continue;
      const brain = this.brains.get(bot.id);
      if (!brain) continue;

      // Flush queued chat lines with natural global pacing (>= 1.1s between bots!)
      if (brain.chatQueue.length > 0 && now >= brain.chatQueue[0].sendAt && now - this.meetingContext.lastBotSentAt >= 1100) {
        const item = brain.chatQueue.shift();
        if (!brain.spokenTexts) brain.spokenTexts = new Set();
        brain.spokenTexts.add(item.text);
        brain.lastSentAt = now;
        this.meetingContext.lastBotSentAt = now;
        brain.spokenOpening = true;
        this.room.addChatMessage(bot.id, item.text);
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
