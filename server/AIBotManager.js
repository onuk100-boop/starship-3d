const MAP = require('../shared/mapData');

const AI_NAMES = [
  '민수(AI)', '지우(AI)', '현우(AI)', '서연(AI)', '도윤(AI)', '하은(AI)', '준서(AI)', '수빈(AI)'
];

class AIBotManager {
  constructor(room) {
    this.room = room;
    this.brains = new Map();
  }

  getNextAiName() {
    const used = new Set(Array.from(this.room.players.values()).map(p => p.name));
    for (const name of AI_NAMES) {
      if (!used.has(name)) return name;
    }
    return `봇${Math.floor(Math.random() * 90 + 10)}(AI)`;
  }

  initForMatch() {
    this.brains.clear();
    for (const p of this.room.players.values()) {
      if (!p.isAI) continue;
      this.brains.set(p.id, {
        path: [],
        state: 'idle',
        targetTaskId: null,
        targetPanelId: null,
        waitUntil: Date.now() + 800 + Math.random() * 1400,
        lastSighting: null,
        sawBodyAt: 0,
        nextSabotageCheck: Date.now() + 12000 + Math.random() * 14000,
        meetingChatSent: false,
        meetingVoteTime: 0,
        meetingChatTime: 0
      });
    }
  }

  onMeetingStart() {
    const now = Date.now();
    for (const p of this.room.players.values()) {
      if (!p.isAI || !p.alive) continue;
      const b = this.brains.get(p.id);
      if (!b) continue;
      b.meetingChatSent = false;
      b.meetingChatTime = now + 2200 + Math.random() * 5000;
      b.meetingVoteTime = 0;
      b.path = [];
      b.state = 'idle';
      b.targetPanelId = null;
    }
  }

  onVotingStart() {
    const now = Date.now();
    for (const p of this.room.players.values()) {
      if (!p.isAI || !p.alive) continue;
      const b = this.brains.get(p.id);
      if (!b) continue;
      b.meetingVoteTime = now + 1800 + Math.random() * 3500;
    }
  }

  onRoundResume() {
    const now = Date.now();
    for (const b of this.brains.values()) {
      b.path = [];
      b.state = 'idle';
      b.targetTaskId = null;
      b.targetPanelId = null;
      b.waitUntil = now + 700 + Math.random() * 1200;
      b.sawBodyAt = 0;
    }
  }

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

    // Ghost AI: still walks through corridors (obeying walls!) and completes remaining tasks
    if (!bot.alive) {
      if (bot.role === 'crewmate') {
        this.handleCrewmateTasks(bot, brain, dt, now, false);
      }
      return;
    }

    // 1. Update sightings
    for (const other of this.room.players.values()) {
      if (other.id === bot.id || !other.alive || other.inVent) continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (d < 8.5 && MAP.hasLineOfSight(bot.x, bot.z, other.x, other.z)) {
        const rm = MAP.getRoomAtWorld(other.x, other.z);
        brain.lastSighting = {
          id: other.id,
          name: other.name,
          room: rm.name,
          time: now
        };
      }
    }

    // 2. Check for dead bodies to report
    for (const body of this.room.deadBodies) {
      const d = Math.hypot(body.x - bot.x, body.z - bot.z);
      if (d < 6.0 && MAP.hasLineOfSight(bot.x, bot.z, body.x, body.z)) {
        if (bot.role === 'impostor' && Math.random() > 0.015) continue;
        if (!brain.sawBodyAt) {
          brain.sawBodyAt = now + 850;
        } else if (now >= brain.sawBodyAt) {
          brain.sawBodyAt = 0;
          this.room.triggerMeeting(bot.id, 'report', body);
          return;
        }
      }
    }

    // 3. Impostor AI
    if (bot.role === 'impostor') {
      this.tickImpostorBot(bot, brain, dt, now);
      return;
    }

    // 4. Crewmate AI: react to active Skeld sabotages (lights / reactor 2-pad / o2 2-panel)
    if (this.room.sabotage) {
      const handled = this.handleCrewmateSabotage(bot, brain, dt, now);
      if (handled) return;
    } else if (brain.state === 'holding_reactor' || brain.state === 'moving_sabotage' || brain.state === 'fixing_sabotage') {
      brain.state = 'idle';
      brain.targetPanelId = null;
      brain.path = [];
    }

    // 5. Crewmate AI: do tasks
    this.handleCrewmateTasks(bot, brain, dt, now, false);
  }

  handleCrewmateSabotage(bot, brain, dt, now) {
    const sab = this.room.sabotage;
    const sabDef = MAP.SABOTAGES[sab.type];
    if (!sabDef) return false;

    // Pick appropriate panel
    let panel = sabDef.panels.find(p => p.id === brain.targetPanelId);

    if (sab.type === 'o2') {
      if (!panel || sab.fixedPanels.includes(panel.id)) {
        const unfixed = sabDef.panels.filter(p => !sab.fixedPanels.includes(p.id));
        if (unfixed.length === 0) return false;
        // Pick closest unfixed O2 panel
        unfixed.sort((a, b) => Math.hypot(a.pos.x - bot.x, a.pos.z - bot.z) - Math.hypot(b.pos.x - bot.x, b.pos.z - bot.z));
        panel = unfixed[0];
        brain.targetPanelId = panel.id;
        brain.path = [];
      }
    } else if (sab.type === 'reactor') {
      if (!panel) {
        // Choose whichever pad currently has fewer players holding it!
        const topCount = this.room.reactorHolds.reactor_top.size;
        const botCount = this.room.reactorHolds.reactor_bot.size;
        if (topCount < botCount) panel = sabDef.panels[0];
        else if (botCount < topCount) panel = sabDef.panels[1];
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
      if (dist < 1.9) {
        brain.state = 'holding_reactor';
        this.room.setReactorHold(bot.id, panel.id, true);
        return true;
      }
      this.room.clearReactorHoldFor(bot.id);
    } else {
      if (dist < 1.9) {
        if (brain.state !== 'fixing_sabotage') {
          brain.state = 'fixing_sabotage';
          brain.waitUntil = now + 2000;
        } else if (now >= brain.waitUntil) {
          this.room.fixSabotagePanel(bot.id, panel.id);
          brain.state = 'idle';
          brain.targetPanelId = null;
        }
        return true;
      }
    }

    if (brain.state !== 'moving_sabotage' || brain.path.length === 0) {
      brain.path = MAP.findPath(bot.x, bot.z, panel.pos.x, panel.pos.z);
      brain.state = 'moving_sabotage';
    }
    this.followPath(bot, brain, dt);
    return true;
  }

  tickImpostorBot(bot, brain, dt, now) {
    // Occasionally trigger sabotage (lights, reactor, or o2)
    if (!this.room.sabotage && now >= this.room.sabotageCooldownEnd && now >= brain.nextSabotageCheck) {
      brain.nextSabotageCheck = now + 20000 + Math.random() * 14000;
      if (Math.random() < 0.45) {
        const types = ['lights', 'reactor', 'o2'];
        const type = types[Math.floor(Math.random() * types.length)];
        this.room.triggerSabotage(bot.id, type);
      }
    }

    if (brain.state === 'fleeing') {
      if (brain.path.length > 0) {
        this.followPath(bot, brain, dt);
        return;
      }
      brain.state = 'idle';
      brain.waitUntil = now + 1000;
    }

    if (now >= bot.killCooldownEnd) {
      let bestVictim = null;
      let bestDist = 7.5;
      for (const other of this.room.players.values()) {
        if (other.id === bot.id || !other.alive || other.role === 'impostor') continue;
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (d < bestDist && MAP.hasLineOfSight(bot.x, bot.z, other.x, other.z)) {
          let witnesses = 0;
          for (const w of this.room.players.values()) {
            if (w.id === bot.id || w.id === other.id || !w.alive || w.role === 'impostor') continue;
            const wd = Math.hypot(w.x - other.x, w.z - other.z);
            if (wd < 8.5 && MAP.hasLineOfSight(w.x, w.z, other.x, other.z)) witnesses++;
          }
          if (witnesses === 0) {
            bestDist = d;
            bestVictim = other;
          }
        }
      }

      if (bestVictim) {
        if (bestDist <= 2.3) {
          const killed = this.room.attemptKill(bot.id, bestVictim.id);
          if (killed) {
            const farTasks = MAP.TASKS.filter(t => Math.hypot(t.pos.x - bot.x, t.pos.z - bot.z) > 16);
            const dest = farTasks.length > 0
              ? farTasks[Math.floor(Math.random() * farTasks.length)].pos
              : MAP.EMERGENCY_BUTTON;
            brain.path = MAP.findPath(bot.x, bot.z, dest.x, dest.z);
            brain.state = 'fleeing';
            return;
          }
        } else {
          this.moveDirectly(bot, bestVictim.x, bestVictim.z, dt);
          return;
        }
      }
    }

    this.handleCrewmateTasks(bot, brain, dt, now, true);
  }

  handleCrewmateTasks(bot, brain, dt, now, fakeOnly = false) {
    if (brain.state === 'doing_task') {
      if (now >= brain.waitUntil) {
        if (!fakeOnly && brain.targetTaskId) {
          this.room.completeTask(bot.id, brain.targetTaskId);
        }
        brain.targetTaskId = null;
        brain.state = 'idle';
        brain.waitUntil = now + 700 + Math.random() * 1200;
      }
      return;
    }

    if (brain.state === 'moving' && brain.path.length > 0) {
      this.followPath(bot, brain, dt);
      if (brain.path.length === 0) {
        brain.state = 'doing_task';
        brain.waitUntil = now + 2600 + Math.random() * 2400;
      }
      return;
    }

    if (now < brain.waitUntil) return;

    let targetPos = null;
    let targetTaskId = null;

    if (!fakeOnly) {
      const pending = bot.tasks.filter(t => !t.completed);
      if (pending.length > 0) {
        const chosen = pending[Math.floor(Math.random() * pending.length)];
        const taskDef = MAP.TASKS.find(t => t.id === chosen.id);
        if (taskDef) {
          targetPos = taskDef.pos;
          targetTaskId = taskDef.id;
        }
      }
    }

    if (!targetPos) {
      const randomTask = MAP.TASKS[Math.floor(Math.random() * MAP.TASKS.length)];
      targetPos = randomTask.pos;
    }

    brain.targetTaskId = targetTaskId;
    brain.path = MAP.findPath(bot.x, bot.z, targetPos.x, targetPos.z);
    if (brain.path.length > 0) {
      brain.state = 'moving';
    } else {
      brain.waitUntil = now + 1500;
    }
  }

  followPath(bot, brain, dt) {
    if (brain.path.length === 0) return;
    const next = brain.path[0];
    const dx = next.x - bot.x;
    const dz = next.z - bot.z;
    const dist = Math.hypot(dx, dz);
    const speed = this.room.getMoveSpeed() * 0.9;

    if (dist < 0.35) {
      brain.path.shift();
      return;
    }

    const step = Math.min(dist, speed * dt);
    const nx = bot.x + (dx / dist) * step;
    const nz = bot.z + (dz / dist) * step;
    bot.yaw = Math.atan2(dx, dz);

    // BOTH alive and ghost bots collide with walls, locked doors & furniture (only pass through players)
    const resolved = MAP.resolveCollision(nx, nz, MAP.PLAYER_RADIUS, this.room.lockedDoors, bot.x, bot.z);
    bot.x = resolved.x;
    bot.z = resolved.z;
  }

  moveDirectly(bot, tx, tz, dt) {
    const dx = tx - bot.x;
    const dz = tz - bot.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.1) return;
    const speed = this.room.getMoveSpeed() * 0.96;
    const step = Math.min(dist, speed * dt);
    bot.yaw = Math.atan2(dx, dz);
    const resolved = MAP.resolveCollision(bot.x + (dx / dist) * step, bot.z + (dz / dist) * step, MAP.PLAYER_RADIUS, this.room.lockedDoors, bot.x, bot.z);
    bot.x = resolved.x;
    bot.z = resolved.z;
  }

  tickMeetingBots(now) {
    const isVotingPhase = this.room.phase === 'meeting_vote';
    const aliveHumans = Array.from(this.room.players.values()).filter(p => !p.isAI && p.alive);
    const allHumansVoted = isVotingPhase && aliveHumans.every(h => this.room.votes.has(h.id));

    for (const bot of this.room.players.values()) {
      // Dead AI cannot chat or vote
      if (!bot.isAI || !bot.alive) continue;
      const brain = this.brains.get(bot.id);
      if (!brain) continue;

      if (!brain.meetingChatSent && now >= brain.meetingChatTime) {
        brain.meetingChatSent = true;
        const msg = this.generateChatLine(bot, brain);
        if (msg) this.room.addChatMessage(bot.id, msg);
      }

      if (isVotingPhase && !this.room.votes.has(bot.id)) {
        const voteReady = allHumansVoted ? (now >= this.room.votingStartTime + 900) : (now >= brain.meetingVoteTime);
        if (voteReady) {
          const choice = this.chooseVote(bot, brain);
          this.room.castVote(bot.id, choice);
        }
      }
    }
  }

  generateChatLine(bot, brain) {
    if (bot.role === 'impostor') {
      const bluffs = [
        '저 아까 미션하고 있었어요!',
        '누가 수상한지 모르겠네... 일단 스킵할까요?',
        '방금 복도에서 누구 지나가는 걸 본 것 같은데...',
        '난 결백함! 증거 있어?'
      ];
      return bluffs[Math.floor(Math.random() * bluffs.length)];
    }

    if (brain.lastSighting && Date.now() - brain.lastSighting.time < 25000) {
      const s = brain.lastSighting;
      const lines = [
        `아까 ${s.room} 쪽에서 ${s.name}님 봤어요.`,
        `${s.name}님이 ${s.room} 근처에 있던데 좀 수상한가요?`,
        `저는 미션 중이었고 ${s.name}님 지나가는 거 봤어요.`
      ];
      return lines[Math.floor(Math.random() * lines.length)];
    }

    const generic = [
      '전 계속 미션만 하고 있었어요!',
      '확실한 증거 없으면 일단 스킵해요.',
      '혹시 보안실 CCTV 보신 분 있나요?',
      '시체 발견된 위치가 어디였죠?'
    ];
    return generic[Math.floor(Math.random() * generic.length)];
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

    if (bot.role === 'impostor') {
      const crewOthers = aliveOthers.filter(p => p.role !== 'impostor');
      for (const [tid, count] of tally.entries()) {
        const tp = this.room.players.get(tid);
        if (tp && tp.role !== 'impostor' && count >= 1 && Math.random() < 0.7) return tid;
      }
      if (Math.random() < 0.55) return 'skip';
      return crewOthers.length > 0 ? crewOthers[Math.floor(Math.random() * crewOthers.length)].id : 'skip';
    }

    if (brain.lastSighting && Date.now() - brain.lastSighting.time < 18000) {
      const suspect = this.room.players.get(brain.lastSighting.id);
      if (suspect && suspect.alive && Math.random() < 0.45) return suspect.id;
    }

    let topTarget = null;
    let topCount = 0;
    for (const [tid, count] of tally.entries()) {
      if (count > topCount) {
        topCount = count;
        topTarget = tid;
      }
    }
    if (topTarget && topCount >= 2 && Math.random() < 0.65) return topTarget;
    if (Math.random() < 0.5) return 'skip';
    return aliveOthers[Math.floor(Math.random() * aliveOthers.length)].id;
  }
}

module.exports = AIBotManager;
