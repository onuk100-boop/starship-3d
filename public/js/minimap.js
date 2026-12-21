/**
 * 2D Spaceship Minimap Renderer
 */
export class MinimapRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  render({ me, myTasks, sabotage, role }) {
    const MAP = window.MAP_DATA;
    if (!MAP || !this.ctx) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(0, 0, w, h);

    const pad = 12;
    const cellW = (w - pad * 2) / MAP.COLS;
    const cellH = (h - pad * 2) / MAP.ROWS;
    const cell = Math.min(cellW, cellH);
    const offX = (w - cell * MAP.COLS) / 2;
    const offY = (h - cell * MAP.ROWS) / 2;

    const worldToMap = (wx, wz) => ({
      x: offX + (wx / MAP.TILE_SIZE) * cell,
      y: offY + (wz / MAP.TILE_SIZE) * cell
    });

    // Draw grid tiles
    for (let r = 0; r < MAP.ROWS; r++) {
      for (let c = 0; c < MAP.COLS; c++) {
        const ch = MAP.GRID[r][c];
        const x = offX + c * cell;
        const y = offY + r * cell;
        if (ch === '#') {
          ctx.fillStyle = '#182235';
          ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
        } else {
          const room = MAP.ROOMS[ch] || MAP.ROOMS['.'];
          ctx.fillStyle = room.floorColor;
          ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 0.5;
          ctx.strokeRect(x, y, cell, cell);
        }
      }
    }

    // Room labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 11px sans-serif';
    for (const [code, room] of Object.entries(MAP.ROOMS)) {
      if (code === '.') continue;
      const p = worldToMap(room.center.x, room.center.z);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillText(room.name, p.x + 1, p.y + 1);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(room.name, p.x, p.y);
    }

    // Draw Vents for Impostor
    if (role === 'impostor') {
      for (const v of MAP.VENTS) {
        const p = worldToMap(v.pos.x, v.pos.z);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(p.x - 4, p.y - 3, 8, 6);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x - 4, p.y - 3, 8, 6);
      }
    }

    // Draw CCTV icon in Security
    const cctvP = worldToMap(MAP.CCTV_CONSOLE.pos.x, MAP.CCTV_CONSOLE.pos.z);
    ctx.fillStyle = '#818cf8';
    ctx.beginPath();
    ctx.arc(cctvP.x, cctvP.y, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Draw uncompleted tasks (!)
    const pulse = 0.75 + Math.sin(performance.now() * 0.008) * 0.25;
    if (Array.isArray(myTasks)) {
      for (const t of myTasks) {
        if (t.completed) continue;
        const def = MAP.TASKS.find(d => d.id === t.id);
        if (!def) continue;
        const p = worldToMap(def.pos.x, def.pos.z);
        ctx.fillStyle = role === 'impostor' ? 'rgba(250,204,21,0.45)' : '#facc15';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('!', p.x, p.y + 0.5);
      }
    }

    // Draw active sabotage warning
    if (sabotage && MAP.SABOTAGES[sabotage.type]) {
      const sDef = MAP.SABOTAGES[sabotage.type];
      const p = worldToMap(sDef.pos.x, sDef.pos.z);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9 + Math.sin(performance.now() * 0.014) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('⚡', p.x, p.y + 0.5);
    }

    // Draw my player position + facing arrow
    if (me) {
      const p = worldToMap(me.x, me.z);
      const colorDef = MAP.COLORS.find(c => c.id === me.color) || MAP.COLORS[0];
      ctx.save();
      ctx.translate(p.x, p.y);
      // Forward direction in world is (-sin(yaw), -cos(yaw))
      const angle = Math.atan2(-Math.cos(me.yaw), -Math.sin(me.yaw));
      ctx.rotate(angle);

      // View cone
      ctx.fillStyle = 'rgba(96, 165, 250, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 22, -0.5, 0.5);
      ctx.closePath();
      ctx.fill();

      // Arrow body
      ctx.fillStyle = colorDef.hex;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-6, -5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
