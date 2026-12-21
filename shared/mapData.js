/**
 * STARSHIP 3D - Shared Map, Rooms, Tasks, Vents, Cameras, Colors & Hats
 * Single source of truth used by both Node.js server and Browser client.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MAP_DATA = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const TILE_SIZE = 2.4;
  const WALL_HEIGHT = 3.8;
  const PLAYER_RADIUS = 0.48;
  const EYE_HEIGHT = 1.48;

  // 26 x 18 tile map (62.4m x 43.2m)
  // # = wall, . = corridor
  // M = MedBay, C = Cafeteria, W = Weapons
  // E = Engine, S = Security, A = Admin, N = Navigation
  // L = Electrical, T = Storage, O = O2/Comms
  const GRID = [
    '##########################', // 0
    '#MMMMM##CCCCCCCCCC##WWWWW#', // 1
    '#MMMMM..CCCCCCCCCC..WWWWW#', // 2
    '#MMMMM..CCCCCCCCCC..WWWWW#', // 3
    '#MMMMM##CCCCCCCCCC##WWWWW#', // 4
    '###..#######..#######..###', // 5
    '#EEEE#..####..####..#NNNN#', // 6
    '#EEEE#..#SSS##AAA#..#NNNN#', // 7
    '#EEEE...#SSS..AAA#...NNNN#', // 8
    '#EEEE...#SSS..AAA#...NNNN#', // 9
    '#EEEE#..#SSS##AAA#..#NNNN#', // 10
    '###..#..####..####..#..###', // 11
    '#LLLLL#............#OOOOO#', // 12
    '#LLLLL...TTTTTTTT...OOOOO#', // 13
    '#LLLLL...TTTTTTTT...OOOOO#', // 14
    '#LLLLL#..TTTTTTTT..#OOOOO#', // 15
    '#LLLLL#..TTTTTTTT..#OOOOO#', // 16
    '##########################'  // 17
  ];

  const ROWS = GRID.length;
  const COLS = GRID[0].length;

  function tileToWorld(col, row) {
    return {
      x: (col + 0.5) * TILE_SIZE,
      z: (row + 0.5) * TILE_SIZE
    };
  }

  function worldToTile(x, z) {
    return {
      col: Math.floor(x / TILE_SIZE),
      row: Math.floor(z / TILE_SIZE)
    };
  }

  function isWall(col, row) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return true;
    return GRID[row][col] === '#';
  }

  function getTileCode(col, row) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return '#';
    return GRID[row][col];
  }

  const ROOMS = {
    C: { id: 'C', name: '식당', eng: 'CAFETERIA', floorColor: '#3a4659', accent: '#60a5fa', center: tileToWorld(12.5, 2.5) },
    M: { id: 'M', name: '의무실', eng: 'MEDBAY', floorColor: '#2d4a49', accent: '#34d399', center: tileToWorld(3, 2.5) },
    W: { id: 'W', name: '무기고', eng: 'WEAPONS', floorColor: '#4a3a3e', accent: '#f87171', center: tileToWorld(22, 2.5) },
    E: { id: 'E', name: '엔진실', eng: 'ENGINE', floorColor: '#4b4135', accent: '#fbbf24', center: tileToWorld(2.5, 8) },
    S: { id: 'S', name: '보안실', eng: 'SECURITY', floorColor: '#373b4f', accent: '#818cf8', center: tileToWorld(10, 8.5) },
    A: { id: 'A', name: '관리실', eng: 'ADMIN', floorColor: '#33484f', accent: '#38bdf8', center: tileToWorld(15, 8.5) },
    N: { id: 'N', name: '항해실', eng: 'NAVIGATION', floorColor: '#2b3952', accent: '#60a5fa', center: tileToWorld(22.5, 8) },
    L: { id: 'L', name: '전기실', eng: 'ELECTRICAL', floorColor: '#4a452e', accent: '#facc15', center: tileToWorld(3, 14) },
    T: { id: 'T', name: '창고', eng: 'STORAGE', floorColor: '#433b36', accent: '#fb923c', center: tileToWorld(12.5, 14.5) },
    O: { id: 'O', name: '산소실', eng: 'O2 / COMMS', floorColor: '#2e483c', accent: '#4ade80', center: tileToWorld(22, 14) },
    '.': { id: '.', name: '복도', eng: 'HALLWAY', floorColor: '#2c3342', accent: '#94a3b8', center: tileToWorld(12.5, 8.5) }
  };

  function getRoomAtWorld(x, z) {
    const { col, row } = worldToTile(x, z);
    const code = getTileCode(col, row);
    return ROOMS[code] || ROOMS['.'];
  }

  // Emergency button in Cafeteria center
  const EMERGENCY_BUTTON = {
    x: (12.5 + 0.5) * TILE_SIZE,
    z: (2.5 + 0.5) * TILE_SIZE,
    radius: 2.3
  };

  // Spawn ring around cafeteria table (up to 6 players)
  const SPAWN_POINTS = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    SPAWN_POINTS.push({
      x: EMERGENCY_BUTTON.x + Math.cos(angle) * 3.1,
      z: EMERGENCY_BUTTON.z + Math.sin(angle) * 2.5,
      yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle))
    });
  }

  // Interactive tasks around the spaceship
  const TASKS = [
    { id: 'wire_elec', type: 'wiring', room: 'L', title: '전선 연결 (전기실)', pos: tileToWorld(1.6, 13.0) },
    { id: 'wire_admin', type: 'wiring', room: 'A', title: '전선 연결 (관리실)', pos: tileToWorld(15.6, 7.5) },
    { id: 'card_admin', type: 'card', room: 'A', title: '카드 긁기 (관리실)', pos: tileToWorld(15.6, 9.8) },
    { id: 'med_scan', type: 'scan', room: 'M', title: '의료 스캔 (의무실)', pos: tileToWorld(3.0, 2.0) },
    { id: 'reactor_eng', type: 'sequence', room: 'E', title: '엔진 출력 정렬 (엔진실)', pos: tileToWorld(1.6, 8.0) },
    { id: 'weapons_seq', type: 'sequence', room: 'W', title: '방어 시스템 가동 (무기고)', pos: tileToWorld(23.2, 2.5) },
    { id: 'fuel_stor', type: 'download', room: 'T', title: '연료 주입 (창고)', pos: tileToWorld(12.5, 15.6) },
    { id: 'data_nav', type: 'download', room: 'N', title: '항로 데이터 전송 (항해실)', pos: tileToWorld(23.5, 8.0) },
    { id: 'o2_filter', type: 'wiring', room: 'O', title: '산소 필터 점검 (산소실)', pos: tileToWorld(23.2, 14.5) },
    { id: 'cafe_data', type: 'download', room: 'C', title: '식당 로그 업로드 (식당)', pos: tileToWorld(9.0, 1.5) }
  ];

  // Vents for Impostors (connected in networks)
  const VENTS = [
    { id: 'v_med', network: 'A', room: 'M', label: '의무실 벤트', pos: tileToWorld(1.5, 3.6) },
    { id: 'v_sec', network: 'A', room: 'S', label: '보안실 벤트', pos: tileToWorld(9.6, 10.2) },
    { id: 'v_elec', network: 'A', room: 'L', label: '전기실 벤트', pos: tileToWorld(4.4, 15.5) },

    { id: 'v_eng', network: 'B', room: 'E', label: '엔진실 벤트', pos: tileToWorld(1.6, 6.5) },
    { id: 'v_cafe', network: 'B', room: 'C', label: '식당 벤트', pos: tileToWorld(16.4, 1.5) },

    { id: 'v_weap', network: 'C', room: 'W', label: '무기고 벤트', pos: tileToWorld(23.5, 1.5) },
    { id: 'v_admin', network: 'C', room: 'A', label: '관리실 벤트', pos: tileToWorld(15.6, 10.3) },
    { id: 'v_nav', network: 'C', room: 'N', label: '항해실 벤트', pos: tileToWorld(23.5, 9.8) },
    { id: 'v_o2', network: 'C', room: 'O', label: '산소실 벤트', pos: tileToWorld(23.5, 15.6) }
  ];

  // Security Room CCTV console & 4 live camera viewpoints
  const CCTV_CONSOLE = {
    room: 'S',
    pos: tileToWorld(9.5, 7.6),
    radius: 2.3
  };

  const CCTV_CAMERAS = [
    {
      id: 'cam_center',
      name: 'CAM 1 - 식당/중앙 복도',
      pos: { x: tileToWorld(12.5, 5.0).x, y: 3.1, z: tileToWorld(12.5, 5.0).z },
      lookAt: { x: tileToWorld(12.5, 9.0).x, y: 1.0, z: tileToWorld(12.5, 9.0).z }
    },
    {
      id: 'cam_west',
      name: 'CAM 2 - 엔진/전기 서쪽 복도',
      pos: { x: tileToWorld(6.5, 6.5).x, y: 3.1, z: tileToWorld(6.5, 6.5).z },
      lookAt: { x: tileToWorld(6.5, 12.5).x, y: 1.0, z: tileToWorld(6.5, 12.5).z }
    },
    {
      id: 'cam_south',
      name: 'CAM 3 - 전기/창고 남쪽 복도',
      pos: { x: tileToWorld(8.5, 12.2).x, y: 3.1, z: tileToWorld(8.5, 12.2).z },
      lookAt: { x: tileToWorld(13.5, 14.0).x, y: 1.0, z: tileToWorld(13.5, 14.0).z }
    },
    {
      id: 'cam_east',
      name: 'CAM 4 - 항해/산소 동쪽 복도',
      pos: { x: tileToWorld(18.5, 6.5).x, y: 3.1, z: tileToWorld(18.5, 6.5).z },
      lookAt: { x: tileToWorld(18.5, 13.0).x, y: 1.0, z: tileToWorld(18.5, 13.0).z }
    }
  ];

  // Sabotage repair consoles
  const SABOTAGES = {
    lights: {
      id: 'lights',
      name: '정전 (전력 복구)',
      room: 'L',
      pos: tileToWorld(4.6, 12.6),
      desc: '전기실 배전반에서 전력을 복구하세요!'
    },
    reactor: {
      id: 'reactor',
      name: '원자로/산소 긴급 경보',
      room: 'O',
      pos: tileToWorld(20.6, 15.5),
      duration: 40,
      desc: '산소실 긴급 제어판에서 경보를 해제하세요!'
    }
  };

  // Player customization options
  const COLORS = [
    { id: 'red', name: '빨강', hex: '#ef4444' },
    { id: 'blue', name: '파랑', hex: '#3b82f6' },
    { id: 'green', name: '초록', hex: '#22c55e' },
    { id: 'pink', name: '분홍', hex: '#ec4899' },
    { id: 'orange', name: '주황', hex: '#f97316' },
    { id: 'yellow', name: '노랑', hex: '#eab308' },
    { id: 'black', name: '검정', hex: '#334155' },
    { id: 'white', name: '하양', hex: '#e2e8f0' },
    { id: 'purple', name: '보라', hex: '#a855f7' },
    { id: 'cyan', name: '하늘', hex: '#06b6d4' },
    { id: 'lime', name: '연두', hex: '#84cc16' },
    { id: 'brown', name: '갈색', hex: '#92400e' }
  ];

  const HATS = [
    { id: 'none', name: '없음', icon: '—' },
    { id: 'crown', name: '왕관', icon: '👑' },
    { id: 'party', name: '고깔모자', icon: '🎉' },
    { id: 'sprout', name: '새싹', icon: '🌱' },
    { id: 'antenna', name: '안테나', icon: '📡' },
    { id: 'horns', name: '악마 뿔', icon: '😈' },
    { id: 'chef', name: '요리사', icon: '👨‍🍳' },
    { id: 'cap', name: '야구모자', icon: '🧢' }
  ];

  // Circle vs Grid wall collision resolver (shared so server & client match!)
  function resolveCollision(x, z, radius = PLAYER_RADIUS) {
    let nx = x;
    let nz = z;

    const minCol = Math.floor((nx - radius) / TILE_SIZE);
    const maxCol = Math.floor((nx + radius) / TILE_SIZE);
    const minRow = Math.floor((nz - radius) / TILE_SIZE);
    const maxRow = Math.floor((nz + radius) / TILE_SIZE);

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        if (!isWall(c, r)) continue;
        const rxMin = c * TILE_SIZE;
        const rxMax = (c + 1) * TILE_SIZE;
        const rzMin = r * TILE_SIZE;
        const rzMax = (r + 1) * TILE_SIZE;

        const closestX = Math.max(rxMin, Math.min(nx, rxMax));
        const closestZ = Math.max(rzMin, Math.min(nz, rzMax));
        const dx = nx - closestX;
        const dz = nz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = radius - dist;
            nx += (dx / dist) * push;
            nz += (dz / dist) * push;
          } else {
            // Inside wall center fallback
            const penLeft = nx - rxMin;
            const penRight = rxMax - nx;
            const penTop = nz - rzMin;
            const penBottom = rzMax - nz;
            const minPen = Math.min(penLeft, penRight, penTop, penBottom);
            if (minPen === penLeft) nx = rxMin - radius;
            else if (minPen === penRight) nx = rxMax + radius;
            else if (minPen === penTop) nz = rzMin - radius;
            else nz = rzMax + radius;
          }
        }
      }
    }

    // Also collide slightly with Cafeteria central table
    const tdx = nx - EMERGENCY_BUTTON.x;
    const tdz = nz - EMERGENCY_BUTTON.z;
    const tableR = 1.25 + radius;
    const tDistSq = tdx * tdx + tdz * tdz;
    if (tDistSq < tableR * tableR && tDistSq > 0.0001) {
      const tDist = Math.sqrt(tDistSq);
      nx = EMERGENCY_BUTTON.x + (tdx / tDist) * tableR;
      nz = EMERGENCY_BUTTON.z + (tdz / tDist) * tableR;
    }

    return { x: nx, z: nz };
  }

  // Simple line-of-sight check on grid (used by AI and report/kill checks)
  function hasLineOfSight(x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / (TILE_SIZE * 0.35)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const { col, row } = worldToTile(x1 + dx * t, z1 + dz * t);
      if (isWall(col, row)) return false;
    }
    return true;
  }

  // Tile BFS pathfinder for AI bots
  function findPath(fromX, fromZ, toX, toZ) {
    const start = worldToTile(fromX, fromZ);
    const goal = worldToTile(toX, toZ);
    if (isWall(start.col, start.row) || isWall(goal.col, goal.row)) return [];
    if (start.col === goal.col && start.row === goal.row) return [{ x: toX, z: toZ }];

    const key = (c, r) => (r << 6) | c;
    const queue = [start];
    const visited = new Set([key(start.col, start.row)]);
    const parent = new Map();

    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1]
    ];

    let found = false;
    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.col === goal.col && cur.row === goal.row) {
        found = true;
        break;
      }
      for (const [dc, dr] of dirs) {
        const nc = cur.col + dc;
        const nr = cur.row + dr;
        if (isWall(nc, nr)) continue;
        const k = key(nc, nr);
        if (visited.has(k)) continue;
        visited.add(k);
        parent.set(k, cur);
        queue.push({ col: nc, row: nr });
      }
    }

    if (!found) return [];
    const path = [];
    let cur = goal;
    while (cur && !(cur.col === start.col && cur.row === start.row)) {
      path.push(tileToWorld(cur.col, cur.row));
      cur = parent.get(key(cur.col, cur.row));
    }
    path.reverse();
    if (path.length > 0) {
      path[path.length - 1] = { x: toX, z: toZ };
    }
    return path;
  }

  return {
    TILE_SIZE,
    WALL_HEIGHT,
    PLAYER_RADIUS,
    EYE_HEIGHT,
    GRID,
    ROWS,
    COLS,
    ROOMS,
    EMERGENCY_BUTTON,
    SPAWN_POINTS,
    TASKS,
    VENTS,
    CCTV_CONSOLE,
    CCTV_CAMERAS,
    SABOTAGES,
    COLORS,
    HATS,
    tileToWorld,
    worldToTile,
    isWall,
    getTileCode,
    getRoomAtWorld,
    resolveCollision,
    hasLineOfSight,
    findPath
  };
}));
