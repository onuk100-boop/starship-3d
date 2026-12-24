/**
 * STARSHIP 3D - Authentic Proportion 14-Room "The Skeld" Spaceship Map (44 x 31 Grid)
 * - Extra-spacious Octagonal Cafeteria (16x8 = 32m x 16m)
 * - Extra-spacious Storage Warehouse (10x10 = 20m x 20m) with iconic giant central container/crate monument!
 * - Authentic L-shaped Electrical, single-entrance Comms, full solid wall+furniture collision for living & ghosts.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MAP_DATA = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const TILE_SIZE = 2.0;
  const WALL_HEIGHT = 3.8;
  const PLAYER_RADIUS = 0.44;
  const EYE_HEIGHT = 1.48;

  // Exact 44 cols x 31 rows "The Skeld" (88m x 62m)
  // U = Upper Engine, M = MedBay, C = Cafeteria (16x8!), W = Weapons
  // R = Reactor, S = Security, A = Admin, O = O2, N = Navigation
  // D = Lower Engine, L = Electrical (L-shape!), T = Storage (10x10!), K = Comms (1 door!), H = Shields
  const GRID = [
    '############################################', // 0
    '#####UUUUUU#####CCCCCCCCCCCCCC#####WWWWWW###', // 1
    '####UUUUUUU####CCCCCCCCCCCCCCCC####WWWWWWW##', // 2
    '####UUUUUUU....CCCCCCCCCCCCCCCC....WWWWWWW##', // 3
    '####UUUUUUU....CCCCCCCCCCCCCCCC....WWWWWWW##', // 4
    '####UUUUUUU#..#CCCCCCCCCCCCCCCC####WWWWWW###', // 5
    '######..####..#CCCCCCCCCCCCCCCC######..#####', // 6
    '######..####..#CCCCCCCCCCCCCCCC######..#####', // 7
    '######..###MMMMM#CCCCCCCCCCCC########..#####', // 8
    '#RRRR#..###MMMMM######..#######OOOO##..#####', // 9
    '#RRRR#..###MMMMM######..#######OOOO##..#####', // 10
    '#RRRR#..###MMMMM######..#######OOOO.....NNN#', // 11
    '#RRRR...###MMMMM######..#######OOOO.....NNN#', // 12
    '#RRRR...##############..#############..#NNN#', // 13
    '#RRRR#...SSSS#########..####AAAAAA###..#NNN#', // 14
    '#RRRR#...SSSS#########..####AAAAAA###..#NNN#', // 15
    '#RRRR#..#SSSS#########......AAAAAA###..#####', // 16
    '######..#SSSS#########......AAAAAA###..#####', // 17
    '######..##############..#############..#####', // 18
    '######..##############..#############..#####', // 19
    '####DDDDDDD#LLLLLL##TTTTTTTTT######HHHHHH###', // 20
    '####DDDDDDD#LLLLLL#TTTTTTTTTT######HHHHHHH##', // 21
    '####DDDDDDD###LLLL#TTTTTTTTTT######HHHHHHH##', // 22
    '####DDDDDDD###LLLL#TTTTTTTTTT......HHHHHHH##', // 23
    '####DDDDDDD####..##TTTTTTTTTT......HHHHHH###', // 24
    '####DDDDDDD........TTTTTTTTTT##..###########', // 25
    '####DDDDDDD........TTTTTTTTTT##KKKKK########', // 26
    '###################TTTTTTTTTT##KKKKK########', // 27
    '###################TTTTTTTTTT##KKKKK########', // 28
    '####################TTTTTTTTT###############', // 29
    '############################################'  // 30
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
    C: { id: 'C', name: '식당', eng: 'CAFETERIA', floorColor: '#3f4b5e', accent: '#60a5fa', center: tileToWorld(22.5, 4.5) },
    U: { id: 'U', name: '상부 엔진', eng: 'UPPER ENGINE', floorColor: '#4c4135', accent: '#fbbf24', center: tileToWorld(7.0, 3.0) },
    M: { id: 'M', name: '의무실', eng: 'MEDBAY', floorColor: '#2a4a48', accent: '#34d399', center: tileToWorld(13.0, 10.0) },
    W: { id: 'W', name: '무기고', eng: 'WEAPONS', floorColor: '#4a383d', accent: '#f87171', center: tileToWorld(38.0, 3.0) },
    R: { id: 'R', name: '원자로', eng: 'REACTOR', floorColor: '#353e59', accent: '#38bdf8', center: tileToWorld(2.5, 12.5) },
    S: { id: 'S', name: '보안실', eng: 'SECURITY', floorColor: '#37384f', accent: '#818cf8', center: tileToWorld(10.5, 15.5) },
    A: { id: 'A', name: '관리실', eng: 'ADMIN', floorColor: '#30494f', accent: '#22d3ee', center: tileToWorld(30.5, 15.5) },
    O: { id: 'O', name: '산소실', eng: 'O2', floorColor: '#2d4a39', accent: '#4ade80', center: tileToWorld(32.5, 10.5) },
    N: { id: 'N', name: '항해실', eng: 'NAVIGATION', floorColor: '#2a3954', accent: '#60a5fa', center: tileToWorld(41.0, 13.0) },
    D: { id: 'D', name: '하부 엔진', eng: 'LOWER ENGINE', floorColor: '#4c4135', accent: '#f59e0b', center: tileToWorld(7.0, 23.0) },
    L: { id: 'L', name: '전기실', eng: 'ELECTRICAL', floorColor: '#4d462b', accent: '#facc15', center: tileToWorld(15.0, 21.5) },
    T: { id: 'T', name: '창고', eng: 'STORAGE', floorColor: '#525866', accent: '#eab308', center: tileToWorld(23.5, 24.5) },
    K: { id: 'K', name: '통신실', eng: 'COMMS', floorColor: '#3d394c', accent: '#c084fc', center: tileToWorld(33.0, 27.0) },
    H: { id: 'H', name: '실드', eng: 'SHIELDS', floorColor: '#473e30', accent: '#facc15', center: tileToWorld(38.0, 22.0) },
    '.': { id: '.', name: '복도', eng: 'HALLWAY', floorColor: '#2c3444', accent: '#94a3b8', center: tileToWorld(22.5, 14.0) }
  };

  function getRoomAtWorld(x, z) {
    const { col, row } = worldToTile(x, z);
    const code = getTileCode(col, row);
    return ROOMS[code] || ROOMS['.'];
  }

  // Authentic Skeld 7 Lockable Rooms
  const DOOR_ROOMS = {
    C: {
      id: 'C',
      name: '식당',
      iconPos: tileToWorld(22.5, 4.5),
      gates: [
        { orientation: 'v', tiles: [[14, 3], [14, 4]] },
        { orientation: 'v', tiles: [[31, 3], [31, 4]] },
        { orientation: 'h', tiles: [[22, 9], [23, 9]] }
      ]
    },
    U: {
      id: 'U',
      name: '상부 엔진',
      iconPos: tileToWorld(7.0, 3.0),
      gates: [
        { orientation: 'v', tiles: [[11, 3], [11, 4]] },
        { orientation: 'h', tiles: [[6, 6], [7, 6]] }
      ]
    },
    M: {
      id: 'M',
      name: '의무실',
      iconPos: tileToWorld(13.0, 10.0),
      gates: [
        { orientation: 'h', tiles: [[12, 7], [13, 7]] }
      ]
    },
    S: {
      id: 'S',
      name: '보안실',
      iconPos: tileToWorld(10.5, 15.5),
      gates: [
        { orientation: 'v', tiles: [[8, 14], [8, 15]] }
      ]
    },
    D: {
      id: 'D',
      name: '하부 엔진',
      iconPos: tileToWorld(7.0, 23.0),
      gates: [
        { orientation: 'h', tiles: [[6, 19], [7, 19]] },
        { orientation: 'v', tiles: [[11, 25], [11, 26]] }
      ]
    },
    L: {
      id: 'L',
      name: '전기실',
      iconPos: tileToWorld(15.0, 22.0),
      gates: [
        { orientation: 'h', tiles: [[15, 24], [16, 24]] }
      ]
    },
    T: {
      id: 'T',
      name: '창고',
      iconPos: tileToWorld(23.5, 24.5),
      gates: [
        { orientation: 'h', tiles: [[22, 19], [23, 19]] },
        { orientation: 'v', tiles: [[18, 25], [18, 26]] },
        { orientation: 'v', tiles: [[29, 23], [29, 24]] }
      ]
    }
  };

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

  /**
   * Immediately ejects a player standing inside a newly locked doorway
   * out to the nearest open side (inside room or hallway) so nobody ever gets stuck in a door!
   */
  function ejectFromDoor(x, z, roomId, radius = PLAYER_RADIUS) {
    const def = DOOR_ROOMS[roomId];
    if (!def) return { x, z, ejected: false };

    let nx = x;
    let nz = z;
    let ejected = false;
    const pad = radius + 0.16;

    for (const gate of def.gates) {
      let minC = Infinity, maxC = -Infinity, minR = Infinity, maxR = -Infinity;
      for (const [c, r] of gate.tiles) {
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
      }
      const rxMin = minC * TILE_SIZE;
      const rxMax = (maxC + 1) * TILE_SIZE;
      const rzMin = minR * TILE_SIZE;
      const rzMax = (maxR + 1) * TILE_SIZE;

      if (nx > rxMin - radius && nx < rxMax + radius && nz > rzMin - radius && nz < rzMax + radius) {
        ejected = true;
        if (gate.orientation === 'h') {
          // Horizontal doorway -> push cleanly North or South (whichever is closer & open)
          const midZ = (rzMin + rzMax) / 2;
          const goNorth = nz < midZ;
          const cand1Z = goNorth ? (rzMin - pad) : (rzMax + pad);
          const cand2Z = goNorth ? (rzMax + pad) : (rzMin - pad);
          const t1 = worldToTile(nx, cand1Z);
          nz = !isWall(t1.col, t1.row) ? cand1Z : cand2Z;
        } else {
          // Vertical doorway -> push cleanly West or East (whichever is closer & open)
          const midX = (rxMin + rxMax) / 2;
          const goWest = nx < midX;
          const cand1X = goWest ? (rxMin - pad) : (rxMax + pad);
          const cand2X = goWest ? (rxMax + pad) : (rxMin - pad);
          const t1 = worldToTile(cand1X, nz);
          nx = !isWall(t1.col, t1.row) ? cand1X : cand2X;
        }
      }
    }

    if (ejected) {
      const clean = resolvePoint(nx, nz, radius, { [roomId]: Date.now() + 10000 });
      return { x: clean.x, z: clean.z, ejected: true };
    }
    return { x, z, ejected: false };
  }

  // Emergency button in the grand center of Cafeteria
  const EMERGENCY_BUTTON = {
    x: tileToWorld(22.5, 4.5).x,
    z: tileToWorld(22.5, 4.5).z,
    radius: 2.5
  };

  // Admin Map Table console
  const ADMIN_CONSOLE = {
    room: 'A',
    pos: tileToWorld(30.5, 15.8),
    radius: 2.5
  };

  // Spawn ring around Cafeteria central table (up to 6 players)
  const SPAWN_POINTS = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    SPAWN_POINTS.push({
      x: EMERGENCY_BUTTON.x + Math.cos(angle) * 3.4,
      z: EMERGENCY_BUTTON.z + Math.sin(angle) * 3.0,
      yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle))
    });
  }

  // Authentic Skeld Tasks
  const TASKS = [
    { id: 'cafe_wire', type: 'wiring', room: 'C', title: '배선 수리 (식당)', pos: tileToWorld(25.0, 1.3) },
    { id: 'upper_fuel', type: 'download', room: 'U', title: '엔진 연료 공급 (상부 엔진)', pos: tileToWorld(5.3, 1.4) },
    { id: 'med_scan', type: 'scan', room: 'M', title: '의료 스캔 제출 (의무실)', pos: tileToWorld(12.2, 10.8) },
    { id: 'weap_ast', type: 'sequence', room: 'W', title: '소행성 파괴 (무기고)', pos: tileToWorld(40.2, 3.0) },
    { id: 'react_seq', type: 'sequence', room: 'R', title: '원자로 가동 (원자로)', pos: tileToWorld(3.6, 9.4) },
    { id: 'elec_wire', type: 'wiring', room: 'L', title: '전선 연결 (전기실)', pos: tileToWorld(13.2, 20.4) },
    { id: 'elec_dl', type: 'download', room: 'L', title: '데이터 다운로드 (전기실)', pos: tileToWorld(16.6, 20.4) },
    { id: 'lower_fuel', type: 'download', room: 'D', title: '엔진 연료 공급 (하부 엔진)', pos: tileToWorld(5.3, 25.6) },
    { id: 'stor_fuel', type: 'download', room: 'T', title: '연료통 채우기 (창고)', pos: tileToWorld(22.0, 26.8) },
    { id: 'admin_card', type: 'card', room: 'A', title: '카드 긁기 (관리실)', pos: tileToWorld(32.8, 15.0) },
    { id: 'o2_filter', type: 'wiring', room: 'O', title: '산소 필터 청소 (산소실)', pos: tileToWorld(31.5, 9.4) },
    { id: 'nav_chart', type: 'sequence', room: 'N', title: '항로 설정 (항해실)', pos: tileToWorld(41.6, 13.0) },
    { id: 'comms_dl', type: 'download', room: 'K', title: '통신 데이터 전송 (통신실)', pos: tileToWorld(33.0, 28.2) },
    { id: 'shields_prime', type: 'sequence', room: 'H', title: '방어막 가동 (실드)', pos: tileToWorld(40.2, 22.0) }
  ];

  // Authentic Skeld 4 Vent Networks
  const VENTS = [
    { id: 'v_med', network: 'A', room: 'M', label: '의무실 벤트', pos: tileToWorld(11.6, 12.2) },
    { id: 'v_sec', network: 'A', room: 'S', label: '보안실 벤트', pos: tileToWorld(11.6, 17.2) },
    { id: 'v_elec', network: 'A', room: 'L', label: '전기실 벤트', pos: tileToWorld(12.4, 21.3) },

    { id: 'v_ueng', network: 'B', room: 'U', label: '상부 엔진 벤트', pos: tileToWorld(4.6, 4.6) },
    { id: 'v_react_u', network: 'B', room: 'R', label: '원자로 상단 벤트', pos: tileToWorld(3.8, 10.2) },

    { id: 'v_leng', network: 'C', room: 'D', label: '하부 엔진 벤트', pos: tileToWorld(4.6, 20.6) },
    { id: 'v_react_d', network: 'C', room: 'R', label: '원자로 하단 벤트', pos: tileToWorld(3.8, 15.6) },

    { id: 'v_cafe', network: 'D', room: 'C', label: '식당 벤트', pos: tileToWorld(29.2, 6.8) },
    { id: 'v_admin', network: 'D', room: 'A', label: '관리실 벤트', pos: tileToWorld(28.6, 14.4) },
    { id: 'v_weap', network: 'D', room: 'W', label: '무기고 벤트', pos: tileToWorld(39.6, 4.6) },
    { id: 'v_nav', network: 'D', room: 'N', label: '항해실 벤트', pos: tileToWorld(40.4, 14.8) },
    { id: 'v_shield', network: 'D', room: 'H', label: '실드 벤트', pos: tileToWorld(36.0, 20.6) }
  ];

  // Security Room CCTV console & 4 hallway cameras
  const CCTV_CONSOLE = {
    room: 'S',
    pos: tileToWorld(10.5, 14.3),
    radius: 2.3
  };

  const CCTV_CAMERAS = [
    {
      id: 'cam_sec',
      name: 'CAM 1 - 서쪽 복도 (보안/원자로)',
      pos: { x: tileToWorld(6.5, 9.5).x, y: 3.1, z: tileToWorld(6.5, 9.5).z },
      lookAt: { x: tileToWorld(6.5, 15.5).x, y: 1.0, z: tileToWorld(6.5, 15.5).z }
    },
    {
      id: 'cam_med',
      name: 'CAM 2 - 의무실/식당 서쪽 복도',
      pos: { x: tileToWorld(13.8, 3.5).x, y: 3.1, z: tileToWorld(13.8, 3.5).z },
      lookAt: { x: tileToWorld(9.5, 3.5).x, y: 1.0, z: tileToWorld(9.5, 3.5).z }
    },
    {
      id: 'cam_nav',
      name: 'CAM 3 - 항해/산소 동쪽 복도',
      pos: { x: tileToWorld(37.5, 8.5).x, y: 3.1, z: tileToWorld(37.5, 8.5).z },
      lookAt: { x: tileToWorld(37.5, 15.5).x, y: 1.0, z: tileToWorld(37.5, 15.5).z }
    },
    {
      id: 'cam_admin',
      name: 'CAM 4 - 관리실/창고 중앙 복도',
      pos: { x: tileToWorld(22.5, 11.0).x, y: 3.1, z: tileToWorld(22.5, 11.0).z },
      lookAt: { x: tileToWorld(22.5, 18.0).x, y: 1.0, z: tileToWorld(22.5, 18.0).z }
    }
  ];

  // Authentic Skeld 3 Major Sabotages
  const SABOTAGES = {
    lights: {
      id: 'lights',
      name: '정전 (전력 복구)',
      icon: '💡',
      mapPos: tileToWorld(15.0, 21.2),
      mode: 'single',
      desc: '전기실 배전반에서 전력을 복구하세요!',
      panels: [
        { id: 'lights_elec', room: 'L', label: '전기실 배전반', pos: tileToWorld(14.5, 22.8) }
      ]
    },
    reactor: {
      id: 'reactor',
      name: '원자로 융해 경보',
      icon: '☢️',
      mapPos: tileToWorld(2.5, 12.5),
      mode: 'simultaneous',
      duration: 45,
      desc: '원자로 상·하단 2곳에서 동시에 손바닥 스캔을 누르세요!',
      panels: [
        { id: 'reactor_top', room: 'R', label: '원자로 상단 스캐너', pos: tileToWorld(2.2, 9.6) },
        { id: 'reactor_bot', room: 'R', label: '원자로 하단 스캐너', pos: tileToWorld(2.2, 15.6) }
      ]
    },
    o2: {
      id: 'o2',
      name: '산소 고갈 경보',
      icon: '🫧',
      mapPos: tileToWorld(32.5, 10.5),
      mode: 'both_fix',
      duration: 45,
      desc: '산소실과 관리실 2곳 모두에서 산소 공급을 복구하세요!',
      panels: [
        { id: 'o2_room', room: 'O', label: '산소실 제어판', pos: tileToWorld(33.6, 9.6) },
        { id: 'o2_admin', room: 'A', label: '관리실 산소 제어판', pos: tileToWorld(28.8, 17.2) }
      ]
    }
  };

  // ================= FULL SOLID FURNITURE COLLIDERS (ZERO CLIPPING!) =================
  const STATIC_CIRCLES = [
    // Spacious Cafeteria 4 iconic surrounding dining tables
    { id: 'cafe_tbl_nw', x: tileToWorld(18.0, 2.3).x, z: tileToWorld(18.0, 2.3).z, r: 1.05 },
    { id: 'cafe_tbl_ne', x: tileToWorld(27.0, 2.3).x, z: tileToWorld(27.0, 2.3).z, r: 1.05 },
    { id: 'cafe_tbl_sw', x: tileToWorld(18.0, 6.7).x, z: tileToWorld(18.0, 6.7).z, r: 1.05 },
    { id: 'cafe_tbl_se', x: tileToWorld(27.0, 6.7).x, z: tileToWorld(27.0, 6.7).z, r: 1.05 },
    // Upper & Lower Engine turbine cores
    { id: 'ueng_core', x: tileToWorld(7.3, 3.0).x, z: tileToWorld(7.3, 3.0).z, r: 1.08 },
    { id: 'leng_core', x: tileToWorld(7.3, 23.0).x, z: tileToWorld(7.3, 23.0).z, r: 1.08 },
    // Reactor giant containment cylinder
    { id: 'reactor_core', x: tileToWorld(1.3, 12.5).x, z: tileToWorld(1.3, 12.5).z, r: 1.05 },
    // O2 Botanical Tree chamber
    { id: 'o2_tree', x: tileToWorld(31.5, 12.0).x, z: tileToWorld(31.5, 12.0).z, r: 0.78 }
  ];

  function boxAt(id, col, row, width, depth) {
    const p = tileToWorld(col, row);
    return { id, cx: p.x, cz: p.z, hx: width / 2, hz: depth / 2 };
  }

  const STATIC_BOXES = [
    // Cafeteria trash chute on East-North wall
    boxAt('cafe_trash', 29.6, 2.2, 0.65, 1.15),

    // MedBay 3 Hospital Beds + Sample Analyzer desk
    boxAt('med_bed_1', 14.8, 8.6, 1.6, 0.9),
    boxAt('med_bed_2', 14.8, 10.1, 1.6, 0.9),
    boxAt('med_bed_3', 14.8, 11.6, 1.6, 0.9),
    boxAt('med_sample', 11.4, 8.9, 0.72, 1.6),

    // Security CCTV desk + Server rack
    boxAt('sec_cctv', 10.5, 14.3, 1.4, 0.78),
    boxAt('sec_rack', 12.1, 16.8, 0.85, 0.85),

    // Electrical North high-voltage server cabinets + East distributor
    boxAt('elec_cab_1', 13.2, 20.1, 1.5, 0.65),
    boxAt('elec_cab_2', 15.5, 20.1, 1.5, 0.65),
    boxAt('elec_dist', 17.2, 22.0, 0.55, 1.3),

    // STORAGE GIANT CENTRAL CONTAINER & CRATE MONUMENT (Matches uploaded Skeld screenshot!)
    // Giant central steel containers (blue left-back, burgundy right-back, huge sage-green front!)
    boxAt('stor_cont_blue', 22.7, 24.1, 2.1, 2.7),
    boxAt('stor_cont_red', 25.0, 23.8, 2.2, 2.6),
    boxAt('stor_cont_green', 24.0, 25.1, 2.9, 2.6),
    // Side green crate (left of blue container) & front green crate (front of big green container)
    boxAt('stor_crate_left', 21.1, 24.6, 1.15, 1.15),
    boxAt('stor_crate_front', 23.7, 26.7, 1.25, 1.25),
    // Top-left wall blue barrels & green crate (just like screenshot top-left!)
    boxAt('stor_nw_barrels', 19.6, 21.6, 1.1, 2.2),
    boxAt('stor_nw_crate', 20.6, 20.5, 1.2, 1.1),

    // Admin central map table + Card swipe desk
    boxAt('admin_table', 30.5, 15.8, 1.65, 1.15),
    boxAt('admin_card_desk', 33.1, 15.0, 0.85, 1.3),

    // Weapons ammo crates + gunner station
    boxAt('weap_ammo', 35.6, 1.5, 1.3, 0.9),
    boxAt('weap_turret', 40.2, 3.0, 0.95, 1.1),

    // O2 twin oxygen tanks
    boxAt('o2_tanks', 34.2, 9.2, 1.0, 0.65),

    // Navigation steering console & cockpit instrument bank
    boxAt('nav_helm', 41.8, 13.0, 0.9, 2.2),

    // Shields generator panel bank
    boxAt('shields_gen', 40.4, 22.0, 0.85, 1.8),

    // Comms radio desk + dual server towers
    boxAt('comms_desk', 33.0, 28.2, 1.6, 0.75),
    boxAt('comms_tower_w', 31.4, 28.1, 0.95, 0.9),
    boxAt('comms_tower_e', 34.8, 28.1, 0.95, 0.9)
  ];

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

  function pushOutAABB(nx, nz, rxMin, rxMax, rzMin, rzMax, radius) {
    const closestX = Math.max(rxMin, Math.min(nx, rxMax));
    const closestZ = Math.max(rzMin, Math.min(nz, rzMax));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        return { x: nx + (dx / dist) * push, z: nz + (dz / dist) * push };
      }
      const penLeft = nx - rxMin;
      const penRight = rxMax - nx;
      const penTop = nz - rzMin;
      const penBottom = rzMax - nz;
      const minPen = Math.min(penLeft, penRight, penTop, penBottom);
      if (minPen === penLeft) return { x: rxMin - radius, z: nz };
      if (minPen === penRight) return { x: rxMax + radius, z: nz };
      if (minPen === penTop) return { x: nx, z: rzMin - radius };
      return { x: nx, z: rzMax + radius };
    }
    return { x: nx, z: nz };
  }

  function resolveCollision(x, z, radius = PLAYER_RADIUS, lockedDoors = null, prevX = null, prevZ = null) {
    if (prevX !== null && prevZ !== null) {
      // If player started overlapping a newly locked door (network latency), push them straight out instead of freezing!
      const prevTile = worldToTile(prevX, prevZ);
      const prevInDoor = isBlockedByLockedDoor(prevTile.col, prevTile.row, lockedDoors);
      if (prevInDoor) {
        const roomId = DOOR_TILE_LOOKUP[`${prevTile.col},${prevTile.row}`];
        const ej = ejectFromDoor(prevX, prevZ, roomId, radius);
        prevX = ej.x;
        prevZ = ej.z;
      }

      const totalDist = Math.hypot(x - prevX, z - prevZ);
      const steps = Math.max(1, Math.min(10, Math.ceil(totalDist / 0.22)));
      let cx = prevX;
      let cz = prevZ;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const stepX = prevX + (x - prevX) * t;
        const stepZ = prevZ + (z - prevZ) * t;
        const res = resolvePoint(stepX, stepZ, radius, lockedDoors);
        const tile = worldToTile(res.x, res.z);
        if (isWall(tile.col, tile.row) || isBlockedByLockedDoor(tile.col, tile.row, lockedDoors)) {
          break;
        }
        cx = res.x;
        cz = res.z;
      }
      return { x: cx, z: cz };
    }
    return resolvePoint(x, z, radius, lockedDoors);
  }

  function resolvePoint(x, z, radius, lockedDoors) {
    let nx = Math.max(TILE_SIZE + radius, Math.min((COLS - 1) * TILE_SIZE - radius, x));
    let nz = Math.max(TILE_SIZE + radius, Math.min((ROWS - 1) * TILE_SIZE - radius, z));

    for (let pass = 0; pass < 4; pass++) {
      // 1. Cafeteria central Emergency Table
      {
        const tdx = nx - EMERGENCY_BUTTON.x;
        const tdz = nz - EMERGENCY_BUTTON.z;
        const tableR = 1.32 + radius;
        const tDistSq = tdx * tdx + tdz * tdz;
        if (tDistSq < tableR * tableR && tDistSq > 0.0001) {
          const tDist = Math.sqrt(tDistSq);
          nx = EMERGENCY_BUTTON.x + (tdx / tDist) * tableR;
          nz = EMERGENCY_BUTTON.z + (tdz / tDist) * tableR;
        }
      }

      // 2. Circular furniture & machinery
      for (const obs of STATIC_CIRCLES) {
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

      // 3. Rectangular furniture & containers
      for (const b of STATIC_BOXES) {
        const pushed = pushOutAABB(nx, nz, b.cx - b.hx, b.cx + b.hx, b.cz - b.hz, b.cz + b.hz, radius);
        nx = pushed.x;
        nz = pushed.z;
      }

      // 4. Solid Grid Walls & Locked Blast Doors
      const minCol = Math.floor((nx - radius) / TILE_SIZE);
      const maxCol = Math.floor((nx + radius) / TILE_SIZE);
      const minRow = Math.floor((nz - radius) / TILE_SIZE);
      const maxRow = Math.floor((nz + radius) / TILE_SIZE);

      for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
          if (!isWall(c, r) && !isBlockedByLockedDoor(c, r, lockedDoors)) continue;
          const pushed = pushOutAABB(nx, nz, c * TILE_SIZE, (c + 1) * TILE_SIZE, r * TILE_SIZE, (r + 1) * TILE_SIZE, radius);
          nx = pushed.x;
          nz = pushed.z;
        }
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
    STATIC_CIRCLES,
    STATIC_BOXES,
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
    ejectFromDoor,
    getTileCode,
    getRoomAtWorld,
    resolveCollision,
    hasLineOfSight,
    findPath
  };
}));
