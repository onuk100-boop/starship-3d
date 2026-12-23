/**
 * STARSHIP 3D - Authentic 14-Room "The Skeld" Spaceship Map
 * Includes 7 lockable room door systems, Admin map console, 3 Sabotages, 4 Vent networks & 4 CCTV cams.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MAP_DATA = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const TILE_SIZE = 2.2;
  const WALL_HEIGHT = 3.8;
  const PLAYER_RADIUS = 0.45;
  const EYE_HEIGHT = 1.48;

  // Exact 14-Room "The Skeld" Grid (36 cols x 26 rows)
  const GRID = [
    '####################################', // 0
    '####UUUUU####CCCCCCCCCC####WWWWW####', // 1
    '####UUUUU....CCCCCCCCCC....WWWWW####', // 2
    '####UUUUU....CCCCCCCCCC....WWWWW####', // 3
    '####UUUUU#..#CCCCCCCCCC####WWWWW####', // 4
    '######..##..#CCCCCCCCCC#####..######', // 5
    '######..#MMMM####..####OOOO#..######', // 6
    '#RRRR#..#MMMM####..####OOOO#..######', // 7
    '#RRRR#..#MMMM####..####OOOO....NNNN#', // 8
    '#RRRR...#MMMM####..####OOOO....NNNN#', // 9
    '#RRRR...#########..#########..#NNNN#', // 10
    '#RRRR#...SSSS####..##AAAAA##..#NNNN#', // 11
    '#RRRR#...SSSS####..##AAAAA##..######', // 12
    '######..#SSSS####....AAAAA##..######', // 13
    '######..#SSSS####....AAAAA##..######', // 14
    '######..#########..#########..######', // 15
    '####DDDDD#LLLLL##TTTTTTTT###HHHHHH##', // 16
    '####DDDDD#LLLLL##TTTTTTTT###HHHHHH##', // 17
    '####DDDDD#LLLLL##TTTTTTTT###HHHHHH##', // 18
    '####DDDDD###..###TTTTTTTT...HHHHHH##', // 19
    '####DDDDD........TTTTTTTT...HHHHHH##', // 20
    '####DDDDD........TTTTTTTT..#########', // 21
    '########################KKKKK#######', // 22
    '########################KKKKK#######', // 23
    '########################KKKKK#######', // 24
    '####################################'  // 25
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
    C: { id: 'C', name: '식당', eng: 'CAFETERIA', floorColor: '#3f4b5e', accent: '#60a5fa', center: tileToWorld(17.5, 3.0) },
    U: { id: 'U', name: '상부 엔진', eng: 'UPPER ENGINE', floorColor: '#4c4135', accent: '#fbbf24', center: tileToWorld(6.0, 2.5) },
    M: { id: 'M', name: '의무실', eng: 'MEDBAY', floorColor: '#2a4a48', accent: '#34d399', center: tileToWorld(10.5, 7.5) },
    W: { id: 'W', name: '무기고', eng: 'WEAPONS', floorColor: '#4a383d', accent: '#f87171', center: tileToWorld(29.0, 2.5) },
    R: { id: 'R', name: '원자로', eng: 'REACTOR', floorColor: '#353e59', accent: '#38bdf8', center: tileToWorld(2.5, 9.5) },
    S: { id: 'S', name: '보안실', eng: 'SECURITY', floorColor: '#37384f', accent: '#818cf8', center: tileToWorld(10.5, 12.5) },
    A: { id: 'A', name: '관리실', eng: 'ADMIN', floorColor: '#30494f', accent: '#22d3ee', center: tileToWorld(23.0, 12.5) },
    O: { id: 'O', name: '산소실', eng: 'O2', floorColor: '#2d4a39', accent: '#4ade80', center: tileToWorld(24.5, 7.5) },
    N: { id: 'N', name: '항해실', eng: 'NAVIGATION', floorColor: '#2a3954', accent: '#60a5fa', center: tileToWorld(32.5, 9.5) },
    D: { id: 'D', name: '하부 엔진', eng: 'LOWER ENGINE', floorColor: '#4c4135', accent: '#f59e0b', center: tileToWorld(6.0, 18.5) },
    L: { id: 'L', name: '전기실', eng: 'ELECTRICAL', floorColor: '#4d462b', accent: '#facc15', center: tileToWorld(12.0, 17.0) },
    T: { id: 'T', name: '창고', eng: 'STORAGE', floorColor: '#453b35', accent: '#fb923c', center: tileToWorld(20.5, 18.5) },
    K: { id: 'K', name: '통신실', eng: 'COMMS', floorColor: '#3d394c', accent: '#c084fc', center: tileToWorld(26.0, 23.0) },
    H: { id: 'H', name: '실드', eng: 'SHIELDS', floorColor: '#473e30', accent: '#facc15', center: tileToWorld(30.5, 18.0) },
    '.': { id: '.', name: '복도', eng: 'HALLWAY', floorColor: '#2c3444', accent: '#94a3b8', center: tileToWorld(17.5, 10.0) }
  };

  function getRoomAtWorld(x, z) {
    const { col, row } = worldToTile(x, z);
    const code = getTileCode(col, row);
    return ROOMS[code] || ROOMS['.'];
  }

  // Authentic Skeld 7 Lockable Rooms (each locks all of its doorways for 10 seconds!)
  const DOOR_ROOMS = {
    C: {
      id: 'C',
      name: '식당',
      iconPos: tileToWorld(17.5, 3.0),
      gates: [
        { orientation: 'v', tiles: [[12, 2], [12, 3]] },
        { orientation: 'v', tiles: [[23, 2], [23, 3]] },
        { orientation: 'h', tiles: [[17, 6], [18, 6]] }
      ]
    },
    U: {
      id: 'U',
      name: '상부 엔진',
      iconPos: tileToWorld(6.0, 2.5),
      gates: [
        { orientation: 'v', tiles: [[9, 2], [9, 3]] },
        { orientation: 'h', tiles: [[6, 5], [7, 5]] }
      ]
    },
    M: {
      id: 'M',
      name: '의무실',
      iconPos: tileToWorld(10.5, 7.5),
      gates: [
        { orientation: 'h', tiles: [[10, 5], [11, 5]] }
      ]
    },
    S: {
      id: 'S',
      name: '보안실',
      iconPos: tileToWorld(10.5, 12.5),
      gates: [
        { orientation: 'v', tiles: [[8, 11], [8, 12]] }
      ]
    },
    D: {
      id: 'D',
      name: '하부 엔진',
      iconPos: tileToWorld(6.0, 18.5),
      gates: [
        { orientation: 'h', tiles: [[6, 15], [7, 15]] },
        { orientation: 'v', tiles: [[9, 20], [9, 21]] }
      ]
    },
    L: {
      id: 'L',
      name: '전기실',
      iconPos: tileToWorld(12.0, 18.2),
      gates: [
        { orientation: 'h', tiles: [[12, 19], [13, 19]] }
      ]
    },
    T: {
      id: 'T',
      name: '창고',
      iconPos: tileToWorld(20.5, 18.5),
      gates: [
        { orientation: 'h', tiles: [[17, 15], [18, 15]] },
        { orientation: 'v', tiles: [[16, 20], [16, 21]] },
        { orientation: 'v', tiles: [[25, 19], [25, 20]] }
      ]
    }
  };

  // Precompute tile -> doorRoomId lookup for O(1) collision checks
  const DOOR_TILE_LOOKUP = {};
  for (const [roomId, def] of Object.entries(DOOR_ROOMS)) {
    for (const gate of def.gates) {
      for (const [c, r] of gate.tiles) {
        DOOR_TILE_LOOKUP[`${c},${r}`] = roomId;
      }
    }
  }

  function isBlockedByLockedDoor(col, row, lockedDoors) {
    if (!lockedDoors) return false;
    const roomId = DOOR_TILE_LOOKUP[`${col},${row}`];
    if (!roomId) return false;
    return Boolean(lockedDoors[roomId]);
  }

  // Emergency button in Cafeteria center
  const EMERGENCY_BUTTON = {
    x: (17.5 + 0.5) * TILE_SIZE,
    z: (3.0 + 0.5) * TILE_SIZE,
    radius: 2.3
  };

  // Admin Map Table console (shows live anonymous room occupancy across The Skeld!)
  const ADMIN_CONSOLE = {
    room: 'A',
    pos: tileToWorld(23.0, 12.8),
    radius: 2.5
  };

  // Solid iconic Skeld furniture colliders (kept clear of all doors, spawns, tasks & vents!)
  const STATIC_OBSTACLES = [
    // Cafeteria 4 iconic dining tables
    { id: 'cafe_tbl_nw', x: tileToWorld(14.8, 1.7).x, z: tileToWorld(14.8, 1.7).z, r: 0.92 },
    { id: 'cafe_tbl_ne', x: tileToWorld(20.2, 1.7).x, z: tileToWorld(20.2, 1.7).z, r: 0.92 },
    { id: 'cafe_tbl_sw', x: tileToWorld(14.8, 4.4).x, z: tileToWorld(14.8, 4.4).z, r: 0.92 },
    { id: 'cafe_tbl_se', x: tileToWorld(20.2, 4.4).x, z: tileToWorld(20.2, 4.4).z, r: 0.92 },
    // Upper & Lower Engine turbine cores
    { id: 'ueng_core', x: tileToWorld(6.3, 2.5).x, z: tileToWorld(6.3, 2.5).z, r: 1.0 },
    { id: 'leng_core', x: tileToWorld(6.3, 18.2).x, z: tileToWorld(6.3, 18.2).z, r: 1.0 },
    // Admin central map table
    { id: 'admin_tbl', x: tileToWorld(23.0, 12.8).x, z: tileToWorld(23.0, 12.8).z, r: 0.92 },
    // Storage central cargo crate cluster
    { id: 'stor_crates', x: tileToWorld(20.5, 18.4).x, z: tileToWorld(20.5, 18.4).z, r: 1.1 }
  ];

  // Spawn ring around Cafeteria table (up to 6 players)
  const SPAWN_POINTS = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    SPAWN_POINTS.push({
      x: EMERGENCY_BUTTON.x + Math.cos(angle) * 3.1,
      z: EMERGENCY_BUTTON.z + Math.sin(angle) * 2.6,
      yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle))
    });
  }

  // Authentic Skeld Tasks
  const TASKS = [
    { id: 'cafe_wire', type: 'wiring', room: 'C', title: '배선 수리 (식당)', pos: tileToWorld(18.6, 1.2) },
    { id: 'upper_fuel', type: 'download', room: 'U', title: '엔진 연료 공급 (상부 엔진)', pos: tileToWorld(5.0, 1.6) },
    { id: 'med_scan', type: 'scan', room: 'M', title: '의료 스캔 제출 (의무실)', pos: tileToWorld(10.5, 8.2) },
    { id: 'weap_ast', type: 'sequence', room: 'W', title: '소행성 파괴 (무기고)', pos: tileToWorld(30.2, 2.0) },
    { id: 'react_seq', type: 'sequence', room: 'R', title: '원자로 가동 (원자로)', pos: tileToWorld(1.8, 9.5) },
    { id: 'elec_wire', type: 'wiring', room: 'L', title: '전선 연결 (전기실)', pos: tileToWorld(10.8, 16.5) },
    { id: 'elec_dl', type: 'download', room: 'L', title: '데이터 다운로드 (전기실)', pos: tileToWorld(13.4, 16.5) },
    { id: 'lower_fuel', type: 'download', room: 'D', title: '엔진 연료 공급 (하부 엔진)', pos: tileToWorld(5.0, 20.2) },
    { id: 'stor_fuel', type: 'download', room: 'T', title: '연료통 채우기 (창고)', pos: tileToWorld(23.5, 17.0) },
    { id: 'admin_card', type: 'card', room: 'A', title: '카드 긁기 (관리실)', pos: tileToWorld(24.4, 11.6) },
    { id: 'o2_filter', type: 'wiring', room: 'O', title: '산소 필터 청소 (산소실)', pos: tileToWorld(23.6, 7.0) },
    { id: 'nav_chart', type: 'sequence', room: 'N', title: '항로 설정 (항해실)', pos: tileToWorld(33.5, 9.5) },
    { id: 'comms_dl', type: 'download', room: 'K', title: '통신 데이터 전송 (통신실)', pos: tileToWorld(26.0, 23.6) },
    { id: 'shields_prime', type: 'sequence', room: 'H', title: '방어막 가동 (실드)', pos: tileToWorld(32.2, 18.0) }
  ];

  // Authentic Skeld 4 Vent Networks
  const VENTS = [
    { id: 'v_med', network: 'A', room: 'M', label: '의무실 벤트', pos: tileToWorld(9.5, 8.8) },
    { id: 'v_sec', network: 'A', room: 'S', label: '보안실 벤트', pos: tileToWorld(11.6, 13.6) },
    { id: 'v_elec', network: 'A', room: 'L', label: '전기실 벤트', pos: tileToWorld(10.6, 18.0) },

    { id: 'v_ueng', network: 'B', room: 'U', label: '상부 엔진 벤트', pos: tileToWorld(4.6, 3.6) },
    { id: 'v_react_u', network: 'B', room: 'R', label: '원자로 상단 벤트', pos: tileToWorld(3.6, 7.4) },

    { id: 'v_leng', network: 'C', room: 'D', label: '하부 엔진 벤트', pos: tileToWorld(4.6, 16.6) },
    { id: 'v_react_d', network: 'C', room: 'R', label: '원자로 하단 벤트', pos: tileToWorld(3.6, 11.8) },

    { id: 'v_cafe', network: 'D', room: 'C', label: '식당 벤트', pos: tileToWorld(21.6, 4.4) },
    { id: 'v_admin', network: 'D', room: 'A', label: '관리실 벤트', pos: tileToWorld(21.6, 11.4) },
    { id: 'v_weap', network: 'D', room: 'W', label: '무기고 벤트', pos: tileToWorld(30.6, 3.6) },
    { id: 'v_nav', network: 'D', room: 'N', label: '항해실 벤트', pos: tileToWorld(31.6, 10.6) },
    { id: 'v_shield', network: 'D', room: 'H', label: '실드 벤트', pos: tileToWorld(28.6, 16.6) }
  ];

  // Security Room CCTV console & 4 hallway cameras
  const CCTV_CONSOLE = {
    room: 'S',
    pos: tileToWorld(11.5, 11.6),
    radius: 2.3
  };

  const CCTV_CAMERAS = [
    {
      id: 'cam_sec',
      name: 'CAM 1 - 서쪽 복도 (보안/원자로)',
      pos: { x: tileToWorld(6.5, 7.2).x, y: 3.1, z: tileToWorld(6.5, 7.2).z },
      lookAt: { x: tileToWorld(6.5, 12.5).x, y: 1.0, z: tileToWorld(6.5, 12.5).z }
    },
    {
      id: 'cam_med',
      name: 'CAM 2 - 의무실/식당 복도',
      pos: { x: tileToWorld(12.2, 2.5).x, y: 3.1, z: tileToWorld(12.2, 2.5).z },
      lookAt: { x: tileToWorld(7.5, 2.5).x, y: 1.0, z: tileToWorld(7.5, 2.5).z }
    },
    {
      id: 'cam_nav',
      name: 'CAM 3 - 항해/산소 동쪽 복도',
      pos: { x: tileToWorld(28.5, 6.0).x, y: 3.1, z: tileToWorld(28.5, 6.0).z },
      lookAt: { x: tileToWorld(28.5, 12.5).x, y: 1.0, z: tileToWorld(28.5, 12.5).z }
    },
    {
      id: 'cam_admin',
      name: 'CAM 4 - 관리실/창고 중앙 복도',
      pos: { x: tileToWorld(17.5, 8.0).x, y: 3.1, z: tileToWorld(17.5, 8.0).z },
      lookAt: { x: tileToWorld(17.5, 15.0).x, y: 1.0, z: tileToWorld(17.5, 15.0).z }
    }
  ];

  // Authentic Skeld 3 Major Sabotages (with minimap button positions for Impostor!)
  const SABOTAGES = {
    lights: {
      id: 'lights',
      name: '정전 (전력 복구)',
      icon: '💡',
      mapPos: tileToWorld(12.2, 16.0),
      mode: 'single',
      desc: '전기실 배전반에서 전력을 복구하세요!',
      panels: [
        { id: 'lights_elec', room: 'L', label: '전기실 배전반', pos: tileToWorld(12.2, 16.4) }
      ]
    },
    reactor: {
      id: 'reactor',
      name: '원자로 융해 경보',
      icon: '☢️',
      mapPos: tileToWorld(2.5, 9.5),
      mode: 'simultaneous',
      duration: 45,
      desc: '원자로 상·하단 2곳에서 동시에 손바닥 스캔을 누르세요!',
      panels: [
        { id: 'reactor_top', room: 'R', label: '원자로 상단 스캐너', pos: tileToWorld(1.8, 7.6) },
        { id: 'reactor_bot', room: 'R', label: '원자로 하단 스캐너', pos: tileToWorld(1.8, 11.4) }
      ]
    },
    o2: {
      id: 'o2',
      name: '산소 고갈 경보',
      icon: '🫧',
      mapPos: tileToWorld(24.5, 7.5),
      mode: 'both_fix',
      duration: 45,
      desc: '산소실과 관리실 2곳 모두에서 산소 공급을 복구하세요!',
      panels: [
        { id: 'o2_room', room: 'O', label: '산소실 제어판', pos: tileToWorld(25.2, 7.2) },
        { id: 'o2_admin', room: 'A', label: '관리실 산소 제어판', pos: tileToWorld(21.6, 13.8) }
      ]
    }
  };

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

  /**
   * Circle vs Grid wall + optional locked doors collision resolver.
   * Ghosts pass lockedDoors=null (still collide with walls, pass through players & locked blast doors).
   */
  function resolveCollision(x, z, radius = PLAYER_RADIUS, lockedDoors = null) {
    let nx = x;
    let nz = z;

    const minCol = Math.floor((nx - radius) / TILE_SIZE);
    const maxCol = Math.floor((nx + radius) / TILE_SIZE);
    const minRow = Math.floor((nz - radius) / TILE_SIZE);
    const maxRow = Math.floor((nz + radius) / TILE_SIZE);

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        if (!isWall(c, r) && !isBlockedByLockedDoor(c, r, lockedDoors)) continue;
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

    // Cafeteria central table collision
    const tdx = nx - EMERGENCY_BUTTON.x;
    const tdz = nz - EMERGENCY_BUTTON.z;
    const tableR = 1.25 + radius;
    const tDistSq = tdx * tdx + tdz * tdz;
    if (tDistSq < tableR * tableR && tDistSq > 0.0001) {
      const tDist = Math.sqrt(tDistSq);
      nx = EMERGENCY_BUTTON.x + (tdx / tDist) * tableR;
      nz = EMERGENCY_BUTTON.z + (tdz / tDist) * tableR;
    }

    // Iconic furniture circular colliders (tables, engine cores, cargo crates)
    for (const obs of STATIC_OBSTACLES) {
      const odx = nx - obs.x;
      const odz = nz - obs.z;
      const minR = obs.r + radius;
      const oDistSq = odx * odx + odz * odz;
      if (oDistSq < minR * minR && oDistSq > 0.0001) {
        const oDist = Math.sqrt(oDistSq);
        nx = obs.x + (odx / oDist) * minR;
        nz = obs.z + (odz / oDist) * minR;
      }
    }

    return { x: nx, z: nz };
  }

  function hasLineOfSight(x1, z1, x2, z2, lockedDoors = null) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / (TILE_SIZE * 0.35)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const { col, row } = worldToTile(x1 + dx * t, z1 + dz * t);
      if (isWall(col, row) || isBlockedByLockedDoor(col, row, lockedDoors)) return false;
    }
    return true;
  }

  function findPath(fromX, fromZ, toX, toZ, lockedDoors = null) {
    const start = worldToTile(fromX, fromZ);
    const goal = worldToTile(toX, toZ);
    if (isWall(start.col, start.row) || isWall(goal.col, goal.row)) return [];
    if (start.col === goal.col && start.row === goal.row) return [{ x: toX, z: toZ }];

    const key = (c, r) => (r << 6) | c;
    const queue = [start];
    const visited = new Set([key(start.col, start.row)]);
    const parent = new Map();
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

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
        if (isWall(nc, nr) || isBlockedByLockedDoor(nc, nr, lockedDoors)) continue;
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
    DOOR_ROOMS,
    EMERGENCY_BUTTON,
    ADMIN_CONSOLE,
    STATIC_OBSTACLES,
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
    isBlockedByLockedDoor,
    getTileCode,
    getRoomAtWorld,
    resolveCollision,
    hasLineOfSight,
    findPath
  };
}));
