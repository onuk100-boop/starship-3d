/**
 * 2D Authentic Skeld Minimap Renderer
 * Works both as the always-visible Top-Right HUD Mini-Map AND expanded Map Modal.
 * Shows ONLY your own position, your uncompleted task `!` markers, and active sabotage alerts.
 */
export class MinimapRenderer {
  constructor(canvas, compact = false) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.compact = compact;
  }

  render({ me, myTasks, sabotage, role }) {
    const MAP = window.MAP_DATA;
    if (!MAP || !this.ctx) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#070d1a';
    ctx.fillRect(0, 0, w, h);

    const pad = this.compact ? 6 : 14;
    const cellW = (w - pad * 2) / MAP.COLS;
    const cellH = (h - pad * 2) / MAP.ROWS;
    const cell = Math.min(cellW, cellH);
    const offX = (w - cell * MAP.COLS) / 2;
    const offY = (h - cell * MAP.ROWS) / 2;

    const worldToMap = (wx, wz) => ({
      x: offX + (wx / MAP.TILE_SIZE) * cell,
      y: offY + (wz / MAP.TILE_SIZE) * cell
    });

    // Draw Skeld ship grid
    for (let r = 0; r < MAP.ROWS; r++) {
      for (let c = 0; c < MAP.COLS; c++) {
        const ch = MAP.GRID[r][c];
        if (ch === '#') continue;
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

    // Room labels (full on modal, concise on compact HUD minimap)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = this.compact ? 'bold 7.5px sans-serif' : 'bold 11px sans-serif';
    for (const [code, room] of Object.entries(MAP.ROOMS)) {
      if (code === '.') continue;
      const p = worldToMap(room.center.x, room.center.z);
      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      ctx.fillText(room.name, p.x + 1, p.y + 1);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(room.name, p.x, p.y);
    }

    // Vents shown only to Impostor on expanded map
    if (role === 'impostor' && !this.compact) {
      for (const v of MAP.VENTS) {
        const p = worldToMap(v.pos.x, v.pos.z);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(p.x - 3.5, p.y - 2.5, 7, 5);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x - 3.5, p.y - 2.5, 7, 5);
      }
    }

    // My uncompleted tasks -> yellow `!` badge
    const pulse = 0.85 + Math.sin(performance.now() * 0.008) * 0.15;
    if (Array.isArray(myTasks) && role === 'crewmate') {
      const rBadge = this.compact ? 6.2 : 8.5;
      for (const t of myTasks) {
        if (t.completed) continue;
        const def = MAP.TASKS.find(d => d.id === t.id);
        if (!def) continue;
        const p = worldToMap(def.pos.x, def.pos.z);

        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rBadge * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = this.compact ? '900 9px sans-serif' : '900 12px sans-serif';
        ctx.fillText('!', p.x, p.y + 0.5);
      }
    }

    // Active sabotage markers on unfixed panels
    if (sabotage && MAP.SABOTAGES[sabotage.type]) {
      const sDef = MAP.SABOTAGES[sabotage.type];
      const fixedSet = new Set(sabotage.fixedPanels || []);
      const rBase = this.compact ? 6.5 : 9;
      for (const pn of sDef.panels) {
        if (fixedSet.has(pn.id)) continue;
        const p = worldToMap(pn.pos.x, pn.pos.z);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rBase + Math.sin(performance.now() * 0.015) * 3, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.compact ? 4.5 : 6.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff';
        ctx.font = this.compact ? 'bold 8px sans-serif' : 'bold 10px sans-serif';
        ctx.fillText('⚡', p.x, p.y + 0.5);
      }
    }

    // ONLY my own current position + facing direction arrow!
    if (me) {
      const p = worldToMap(me.x, me.z);
      const colorDef = MAP.COLORS.find(c => c.id === me.color) || MAP.COLORS[0];
      ctx.save();
      ctx.translate(p.x, p.y);
      const angle = Math.atan2(-Math.cos(me.yaw), -Math.sin(me.yaw));
      ctx.rotate(angle);

      const coneR = this.compact ? 14 : 24;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, coneR, -0.5, 0.5);
      ctx.closePath();
      ctx.fill();

      const s = this.compact ? 0.72 : 1.05;
      ctx.fillStyle = colorDef.hex;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(8 * s, 0);
      ctx.lineTo(-6 * s, -5 * s);
      ctx.lineTo(-3 * s, 0);
      ctx.lineTo(-6 * s, 5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
