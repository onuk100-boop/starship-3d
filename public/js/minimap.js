/**
 * 2D Authentic Skeld Minimap Renderer
 * - Always-visible larger Top-Right HUD Minimap & Expanded Map Modal & Admin Room Occupancy Map
 * - For Impostors (alive OR ghost!), renders directly tappable Sabotage (💡/☢️/🫧) & Door Lock (🚪) buttons
 *   right on the minimap — works WITHOUT even expanding the map!
 */
export class MinimapRenderer {
  constructor(canvas, compact = false) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.compact = compact;
    this.hitTargets = []; // [{ kind: 'sabotage'|'door', id, x, y, r }]
  }

  /**
   * Check if a click/tap at (clientX, clientY) hit near an Impostor Sabotage or Door Lock button!
   */
  hitTest(clientX, clientY) {
    if (!this.hitTargets.length) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const cx = ((clientX - rect.left) / rect.width) * this.canvas.width;
    const cy = ((clientY - rect.top) / rect.height) * this.canvas.height;

    let best = null;
    let bestDist = Infinity;
    for (const t of this.hitTargets) {
      const d = Math.hypot(cx - t.x, cy - t.y);
      // Generous touch hit radius around each button (easy to tap while walking on mobile!)
      const hitR = t.r + (this.compact ? 20 : 22);
      if (d <= hitR && d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  render({
    me,
    myTasks,
    sabotage,
    sabotageCooldownEnd = 0,
    lockedDoors = {},
    doorCooldowns = {},
    role,
    nowMs = Date.now(),
    adminCounts = null, // when non-null, draws Admin Table anonymous room occupancy!
    hideMode = false,
    hideFinalHide = false,
    radarTargets = null // Final Hide survivor ping coordinates for Seeker!
  }) {
    const MAP = window.MAP_DATA;
    if (!MAP || !this.ctx) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    this.hitTargets = [];

    ctx.fillStyle = '#070d1a';
    ctx.fillRect(0, 0, w, h);

    const pad = this.compact ? 8 : 16;
    const cellW = (w - pad * 2) / MAP.COLS;
    const cellH = (h - pad * 2) / MAP.ROWS;
    const cell = Math.min(cellW, cellH);
    const offX = (w - cell * MAP.COLS) / 2;
    const offY = (h - cell * MAP.ROWS) / 2;

    const worldToMap = (wx, wz) => ({
      x: offX + (wx / MAP.TILE_SIZE) * cell,
      y: offY + (wz / MAP.TILE_SIZE) * cell
    });

    // 1. Draw Skeld ship tiles (custom-shaped rooms rendered separately as crisp true polygons!)
    for (let r = 0; r < MAP.ROWS; r++) {
      for (let c = 0; c < MAP.COLS; c++) {
        const ch = MAP.GRID[r][c];
        if (
          ch === '#' || ch === 'G' || ch === ' ' ||
          ch === 'C' || ch === 'M' || ch === 'W' || ch === 'T' || ch === 'A' || ch === 'H' || ch === 'U' || ch === 'D' || ch === 'L' || ch === 'S' || ch === 'N' || ch === 'K' || ch === 'R' || ch === 'O'
        ) continue;
        const x = offX + c * cell;
        const y = offY + r * cell;
        const room = MAP.ROOMS[ch] || MAP.ROOMS['.'];
        ctx.fillStyle = room.floorColor;
        ctx.fillRect(x, y, cell + 0.6, cell + 0.6);
        if (!this.compact) {
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 0.5;
          ctx.strokeRect(x, y, cell, cell);
        }
      }
    }

    // 1b. Draw Cafeteria as a crisp mathematical 45-degree Regular Octagon + North Glass Window accent!
    if (MAP.CAFETERIA_OCTAGON) {
      const o = MAP.CAFETERIA_OCTAGON;
      const d = o.diagLimit - o.apothem; // 5.0m half-edge on each cardinal side
      const verts = [
        [o.cx - d, o.cz - o.apothem],
        [o.cx + d, o.cz - o.apothem],
        [o.cx + o.apothem, o.cz - d],
        [o.cx + o.apothem, o.cz + d],
        [o.cx + d, o.cz + o.apothem],
        [o.cx - d, o.cz + o.apothem],
        [o.cx - o.apothem, o.cz + d],
        [o.cx - o.apothem, o.cz - d]
      ].map(([wx, wz]) => worldToMap(wx, wz));

      ctx.beginPath();
      verts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.C.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#5c8ea5';
      ctx.lineWidth = this.compact ? 1.5 : 2.2;
      ctx.stroke();

      // Highlight the 6-pane North Glass Window along the top edge
      ctx.beginPath();
      ctx.moveTo(verts[0].x, verts[0].y);
      ctx.lineTo(verts[1].x, verts[1].y);
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = this.compact ? 2.5 : 3.5;
      ctx.stroke();
    }

    // 1c. Draw MedBay as its exact photo-accurate 6-vertex L/bevel polygon!
    if (MAP.MEDBAY_SHAPE) {
      const m = MAP.MEDBAY_SHAPE;
      const mVerts = [
        [m.xMin, m.zMin],
        [m.xMaxWard, m.zMin],
        [m.xMaxWard, m.zSplit],
        [m.xMaxAlcove, m.zMax],
        [m.zMax - m.swBevelLimit, m.zMax],
        [m.xMin, m.xMin + m.swBevelLimit]
      ].map(([wx, wz]) => worldToMap(wx, wz));

      ctx.beginPath();
      mVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.M.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#5ea5c7';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();
    }

    // 1d. Draw Weapons as its exact photo-accurate 6-vertex NE-window polygon!
    if (MAP.WEAPONS_SHAPE) {
      const wp = MAP.WEAPONS_SHAPE;
      const wVerts = [
        [wp.xMin, wp.zMin],
        [wp.neWinStartX, wp.zMin],
        [wp.xMax, wp.neWinEndZ],
        [wp.xMax, wp.zMax],
        [wp.zMax - wp.swBevelLimit, wp.zMax],
        [wp.xMin, wp.xMin + wp.swBevelLimit]
      ].map(([wx, wz]) => worldToMap(wx, wz));

      ctx.beginPath();
      wVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.W.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#a6323a';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();

      // Highlight the 45-degree NE Panoramic Glass Window!
      ctx.beginPath();
      ctx.moveTo(wVerts[1].x, wVerts[1].y);
      ctx.lineTo(wVerts[2].x, wVerts[2].y);
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = this.compact ? 2.5 : 3.5;
      ctx.stroke();
    }

    // 1e. Draw Storage as its exact photo-accurate 6-vertex NW+SW diagonal polygon!
    if (MAP.STORAGE_SHAPE) {
      const st = MAP.STORAGE_SHAPE;
      const sVerts = [
        [st.nwSumLimit - st.zMin, st.zMin],
        [st.xMax, st.zMin],
        [st.xMax, st.zMax],
        [st.zMax - st.swDiffLimit, st.zMax],
        [st.xMin, st.xMin + st.swDiffLimit],
        [st.xMin, st.nwSumLimit - st.xMin]
      ].map(([wx, wz]) => worldToMap(wx, wz));

      ctx.beginPath();
      sVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.T.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#9c8f4c';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();
    }

    // 1f. Draw Admin as its exact photo-accurate 5-vertex SE-bevel polygon!
    if (MAP.ADMIN_SHAPE) {
      const ad = MAP.ADMIN_SHAPE;
      const aVerts = [
        [ad.xMin, ad.zMin],
        [ad.xMax, ad.zMin],
        [ad.xMax, ad.seSumLimit - ad.xMax],
        [ad.seSumLimit - ad.zMax, ad.zMax],
        [ad.xMin, ad.zMax]
      ].map(([wx, wz]) => worldToMap(wx, wz));

      ctx.beginPath();
      aVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.A.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#a66d7e';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();
    }

    // 1g. Draw Shields as its exact photo-accurate 6-vertex NW + SE diagonal polygon!
    if (MAP.SHIELDS_SHAPE) {
      const sh = MAP.SHIELDS_SHAPE;
      const shVerts = [
        [sh.nwSumLimit - sh.zMin, sh.zMin],
        [sh.xMax, sh.zMin],
        [sh.xMax, sh.seSumLimit - sh.xMax],
        [sh.seSumLimit - sh.zMax, sh.zMax],
        [sh.xMin, sh.zMax],
        [sh.xMin, sh.nwSumLimit - sh.xMin]
      ].map(([wx, wz]) => worldToMap(wx, wz));

      ctx.beginPath();
      shVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.H.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#d9a036';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();
    }

    // 1h. Draw Upper & Lower Engine Rooms as exact photo-accurate 5-vertex NW / SW diagonal polygons!
    if (MAP.UPPER_ENGINE_SHAPE) {
      const u = MAP.UPPER_ENGINE_SHAPE;
      const uVerts = [
        [u.nwSumLimit - u.zMin, u.zMin],
        [u.xMax, u.zMin],
        [u.xMax, u.zMax],
        [u.xMin, u.zMax],
        [u.xMin, u.nwSumLimit - u.xMin]
      ].map(([wx, wz]) => worldToMap(wx, wz));
      ctx.beginPath();
      uVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.U.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#c27c35';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();
    }
    if (MAP.LOWER_ENGINE_SHAPE) {
      const d = MAP.LOWER_ENGINE_SHAPE;
      const dVerts = [
        [d.xMin, d.zMin],
        [d.xMax, d.zMin],
        [d.xMax, d.zMax],
        [d.zMax - d.swDiffLimit, d.zMax],
        [d.xMin, d.xMin + d.swDiffLimit]
      ].map(([wx, wz]) => worldToMap(wx, wz));
      ctx.beginPath();
      dVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.D.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#c27c35';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();
    }

    // 1i. Draw Electrical as its exact photo-accurate polygon WITH the iconic Center Divider Wall!
    if (MAP.ELECTRICAL_SHAPE) {
      const el = MAP.ELECTRICAL_SHAPE;
      const eVerts = [
        [el.xMin, el.zMin],
        [el.xMaxTop, el.zMin],
        [el.xMaxTop, el.neSumLimit - el.xMaxTop],
        [el.xMaxMid, el.zStepTop],
        [el.xMaxMid, el.zStepBot],
        [el.seSumLimit - el.zMax, el.zMax],
        [el.xMin, el.zMax]
      ].map(([wx, wz]) => worldToMap(wx, wz));

      ctx.beginPath();
      eVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.L.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#d4b84a';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();

      // Draw the iconic Center Divider Wall jutting from West wall inside Electrical!
      const dv = el.divider;
      const p1 = worldToMap(dv.xMin, dv.zMin);
      const p2 = worldToMap(dv.xMax, dv.zMax);
      ctx.fillStyle = '#070d1a';
      ctx.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
    }

    // 1j. Draw Security as its exact photo-accurate 6-vertex NW + NE bevel polygon!
    if (MAP.SECURITY_SHAPE) {
      const sc = MAP.SECURITY_SHAPE;
      const sVerts = [
        [sc.nwSumLimit - sc.zMin, sc.zMin],
        [sc.zMin + sc.neDiffLimit, sc.zMin],
        [sc.xMax, sc.xMax - sc.neDiffLimit],
        [sc.xMax, sc.zMax],
        [sc.xMin, sc.zMax],
        [sc.xMin, sc.nwSumLimit - sc.xMin]
      ].map(([wx, wz]) => worldToMap(wx, wz));
      ctx.beginPath();
      sVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.S.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();
    }

    // 1k. Draw Navigation as its exact photo-accurate 6-vertex 3-window nose bridge polygon!
    if (MAP.NAVIGATION_SHAPE) {
      const nv = MAP.NAVIGATION_SHAPE;
      const nVerts = [
        [nv.xMin, nv.zMin],
        [nv.zMin + nv.neDiffLimit, nv.zMin],
        [nv.xMax, nv.xMax - nv.neDiffLimit],
        [nv.xMax, nv.seSumLimit - nv.xMax],
        [nv.seSumLimit - nv.zMax, nv.zMax],
        [nv.xMin, nv.zMax]
      ].map(([wx, wz]) => worldToMap(wx, wz));
      ctx.beginPath();
      nVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.N.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#8e4760';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();

      // Highlight the 3-faceted panoramic glass nose cockpit!
      ctx.beginPath();
      ctx.moveTo(nVerts[1].x, nVerts[1].y);
      ctx.lineTo(nVerts[2].x, nVerts[2].y);
      ctx.lineTo(nVerts[3].x, nVerts[3].y);
      ctx.lineTo(nVerts[4].x, nVerts[4].y);
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = this.compact ? 2.2 : 3.2;
      ctx.stroke();
    }

    // 1l. Draw Communications as its exact photo-accurate 6-vertex SW + SE bottom-bevel studio polygon!
    if (MAP.COMMS_SHAPE) {
      const km = MAP.COMMS_SHAPE;
      const kVerts = [
        [km.xMin, km.zMin],
        [km.xMax, km.zMin],
        [km.xMax, km.seSumLimit - km.xMax],
        [km.seSumLimit - km.zMax, km.zMax],
        [km.zMax - km.swDiffLimit, km.zMax],
        [km.xMin, km.xMin + km.swDiffLimit]
      ].map(([wx, wz]) => worldToMap(wx, wz));
      ctx.beginPath();
      kVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.K.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();
    }

    // 1m. Draw Reactor as its exact photo-accurate 6-vertex NW + SW hull-slope polygon!
    if (MAP.REACTOR_SHAPE) {
      const rc = MAP.REACTOR_SHAPE;
      const rVerts = [
        [rc.nwSumLimit - rc.zMin, rc.zMin],
        [rc.xMax, rc.zMin],
        [rc.xMax, rc.zMax],
        [rc.zMax - rc.swDiffLimit, rc.zMax],
        [rc.xMin, rc.xMin + rc.swDiffLimit],
        [rc.xMin, rc.nwSumLimit - rc.xMin]
      ].map(([wx, wz]) => worldToMap(wx, wz));
      ctx.beginPath();
      rVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.R.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();
    }

    // 1n. Draw O2 as its exact photo-accurate 5-vertex NW-diagonal polygon!
    if (MAP.O2_SHAPE) {
      const o2 = MAP.O2_SHAPE;
      const oVerts = [
        [o2.nwSumLimit - o2.zMin, o2.zMin],
        [o2.xMax, o2.zMin],
        [o2.xMax, o2.zMax],
        [o2.xMin, o2.zMax],
        [o2.xMin, o2.nwSumLimit - o2.xMin]
      ].map(([wx, wz]) => worldToMap(wx, wz));
      ctx.beginPath();
      oVerts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();
      ctx.fillStyle = MAP.ROOMS.O.floorColor;
      ctx.fill();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = this.compact ? 1.5 : 2.0;
      ctx.stroke();
    }

    // 2. Highlight currently locked doors in bright red across doorways!
    for (const [roomId, unlockAt] of Object.entries(lockedDoors || {})) {
      if (unlockAt <= nowMs) continue;
      const dDef = MAP.DOOR_ROOMS[roomId];
      if (!dDef) continue;
      ctx.fillStyle = '#ef4444';
      for (const gate of dDef.gates) {
        for (const [gc, gr] of gate.tiles) {
          ctx.fillRect(offX + gc * cell, offY + gr * cell, cell + 0.5, cell + 0.5);
        }
      }
    }

    // 3. Room Labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = this.compact ? 'bold 10px sans-serif' : 'bold 12px sans-serif';
    for (const [code, room] of Object.entries(MAP.ROOMS)) {
      if (code === '.') continue;
      const p = worldToMap(room.center.x, room.center.z);
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.fillText(room.name, p.x + 1, p.y + 1);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(room.name, p.x, p.y);
    }

    // 4. ADMIN TABLE MODE: anonymous yellow crew icons per room (offline during Comms sabotage!)
    if (adminCounts) {
      if (sabotage && sabotage.type === 'comms') {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fca5a5';
        ctx.font = '900 22px sans-serif';
        ctx.fillText('📡 통신 장애 — 인원 지도 연결 끊김', w / 2, h / 2 - 12);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 14px sans-serif';
        ctx.fillText('통신실에서 주파수를 복구하면 다시 표시됩니다.', w / 2, h / 2 + 18);
        return;
      }
      for (const [code, count] of Object.entries(adminCounts)) {
        if (!count || !MAP.ROOMS[code]) continue;
        const p = worldToMap(MAP.ROOMS[code].center.x, MAP.ROOMS[code].center.z);
        const startX = p.x - ((count - 1) * 14) / 2;
        for (let i = 0; i < count; i++) {
          const ix = startX + i * 14;
          const iy = p.y + 16;
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(ix, iy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      return;
    }

    // 5. Crewmate uncompleted tasks -> yellow `!` badge (hidden during Comms sabotage!)
    const pulse = 0.88 + Math.sin(performance.now() * 0.008) * 0.12;
    const isCommsDown = Boolean(sabotage && sabotage.type === 'comms');
    if (Array.isArray(myTasks) && role === 'crewmate' && !isCommsDown) {
      const rBadge = this.compact ? 9.5 : 11;
      for (const t of myTasks) {
        if (t.completed) continue;
        const def = MAP.TASKS.find(d => d.id === t.id);
        if (!def) continue;
        const p = worldToMap(def.pos.x, def.pos.z);

        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rBadge * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = this.compact ? '900 13px sans-serif' : '900 15px sans-serif';
        ctx.fillText('!', p.x, p.y + 0.5);
      }
    }

    // 6. Active Sabotage Repair Beacons (for everyone)
    if (sabotage && MAP.SABOTAGES[sabotage.type]) {
      const sDef = MAP.SABOTAGES[sabotage.type];
      const fixedSet = new Set(sabotage.fixedPanels || []);
      for (const pn of sDef.panels) {
        if (fixedSet.has(pn.id)) continue;
        const p = worldToMap(pn.pos.x, pn.pos.z);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (this.compact ? 11 : 14) + Math.sin(performance.now() * 0.015) * 3, 0, Math.PI * 2);
        ctx.stroke();

        if (role !== 'impostor') {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(p.x, p.y, this.compact ? 8 : 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = this.compact ? 'bold 10px sans-serif' : 'bold 12px sans-serif';
          ctx.fillText('⚡', p.x, p.y + 0.5);
        }
      }
    }

    // 7. IMPOSTOR INTERACTIVE MINIMAP BUTTONS (Classic mode only — disabled in Hide & Seek!)
    if (role === 'impostor' && !hideMode) {
      const sabCdLeft = Math.max(0, Math.ceil((sabotageCooldownEnd - nowMs) / 1000));
      let maxDoorUnlock = 0;
      for (const exp of Object.values(lockedDoors || {})) {
        if (exp > maxDoorUnlock) maxDoorUnlock = exp;
      }
      const doorLockLeft = Math.max(0, Math.ceil((maxDoorUnlock - nowMs) / 1000));
      const anyDoorLocked = doorLockLeft > 0;
      const sabReady = !sabotage && sabCdLeft <= 0 && !anyDoorLocked;

      // 7a. 3 Major Sabotage Buttons (💡 Lights, ☢️ Reactor, 🫧 O2)
      const sabR = this.compact ? 13 : 18;
      for (const sDef of Object.values(MAP.SABOTAGES)) {
        const p = worldToMap(sDef.mapPos.x, sDef.mapPos.z);
        const isActive = sabotage && sabotage.type === sDef.id;
        ctx.fillStyle = isActive ? '#dc2626' : (sabReady ? 'rgba(220, 38, 38, 0.92)' : 'rgba(51, 65, 85, 0.88)');
        ctx.strokeStyle = sabReady ? '#fde047' : '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, sabR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fff';
        if (!sabReady && !isActive && anyDoorLocked) {
          ctx.font = this.compact ? '900 9.5px sans-serif' : '900 12px sans-serif';
          ctx.fillText(`🔒${doorLockLeft}`, p.x, p.y + 0.5);
        } else if (!sabReady && !isActive && sabCdLeft > 0) {
          ctx.font = this.compact ? '900 10px sans-serif' : '900 13px sans-serif';
          ctx.fillText(`${sabCdLeft}`, p.x, p.y + 0.5);
        } else {
          ctx.font = this.compact ? '13px sans-serif' : '18px sans-serif';
          ctx.fillText(sDef.icon, p.x, p.y + 1);
        }
        this.hitTargets.push({ kind: 'sabotage', id: sDef.id, x: p.x, y: p.y, r: sabR });
      }

      // 7b. 7 Lockable Room Door Buttons (🚪) — EACH ROOM HAS ITS OWN INDEPENDENT TIMER!
      const doorR = this.compact ? 11.5 : 15;
      for (const dDef of Object.values(MAP.DOOR_ROOMS)) {
        const p = worldToMap(dDef.iconPos.x, dDef.iconPos.z);
        // Offset Electrical door button slightly down so it doesn't overlap Lights 💡 button!
        const dy = dDef.id === 'L' ? (this.compact ? 14 : 20) : (this.compact ? 12 : 16);
        const bx = p.x;
        const by = p.y + dy;

        const lockLeft = Math.max(0, Math.ceil(((lockedDoors?.[dDef.id] || 0) - nowMs) / 1000));
        const roomCdLeft = Math.max(0, Math.ceil(((doorCooldowns?.[dDef.id] || 0) - nowMs) / 1000));
        const isLocked = lockLeft > 0;
        const ready = !isLocked && roomCdLeft <= 0;

        ctx.fillStyle = isLocked ? '#b91c1c' : (ready ? 'rgba(234, 88, 12, 0.92)' : 'rgba(30, 41, 59, 0.85)');
        ctx.strokeStyle = isLocked ? '#fca5a5' : (ready ? '#fed7aa' : '#64748b');
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(bx, by, doorR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fff';
        if (isLocked) {
          ctx.font = this.compact ? '900 9.5px sans-serif' : '900 12px sans-serif';
          ctx.fillText(`🔒${lockLeft}`, bx, by + 0.5);
        } else if (roomCdLeft > 0) {
          ctx.font = this.compact ? '900 10px sans-serif' : '900 12px sans-serif';
          ctx.fillText(`${roomCdLeft}`, bx, by + 0.5);
        } else {
          ctx.font = this.compact ? '12px sans-serif' : '15px sans-serif';
          ctx.fillText('🚪', bx, by + 1);
        }
        this.hitTargets.push({ kind: 'door', id: dDef.id, x: bx, y: by, r: doorR });
      }
    }

    // 7c. HIDE & SEEK FINAL HIDE SEEK PING RADAR (Shows alive survivors to the Seeker during last 45s!)
    if (hideMode && hideFinalHide && role === 'impostor' && Array.isArray(radarTargets)) {
      const pingR = (this.compact ? 8 : 11) + Math.sin(performance.now() * 0.014) * 3.2;
      for (const rt of radarTargets) {
        const p = worldToMap(rt.x, rt.z);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, pingR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.compact ? 4.5 : 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 8. ONLY my own current position + facing arrow!
    if (me) {
      const p = worldToMap(me.x, me.z);
      const colorDef = MAP.COLORS.find(c => c.id === me.color) || MAP.COLORS[0];
      ctx.save();
      ctx.translate(p.x, p.y);
      const angle = Math.atan2(-Math.cos(me.yaw), -Math.sin(me.yaw));
      ctx.rotate(angle);

      const coneR = this.compact ? 22 : 28;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, coneR, -0.5, 0.5);
      ctx.closePath();
      ctx.fill();

      const s = this.compact ? 0.95 : 1.15;
      ctx.fillStyle = colorDef.hex;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(9 * s, 0);
      ctx.lineTo(-6 * s, -5.5 * s);
      ctx.lineTo(-3 * s, 0);
      ctx.lineTo(-6 * s, 5.5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
