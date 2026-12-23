/**
 * STARSHIP 3D - Authentic Proportion 14-Room "The Skeld" Spaceship Map (42 x 28 Grid)
 * - Exact relative room sizes (large octagonal Cafeteria & Storage, partitioned Electrical,
 *   compact O2/Security/Comms, tall Reactor, symmetrical Engines, protruding Navigation cockpit).
 * - Full solid collision for ALL walls, locked doors, and ALL furniture/machinery props.
 * - Multi-pass substepped collision so NEITHER living players NOR ghosts can EVER clip through walls or props!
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

  // Exact 42 cols x 28 rows "The Skeld" (84m x 56m)
  // # = wall, . = corridor
  // U = Upper Engine, M = MedBay, C = Cafeteria, W = Weapons
  // R = Reactor, S = Security, A = Admin, O = O2, N = Navigation
  // D = Lower Engine, L = Electrical (with authentic central divider wall!), T = Storage, K = Comms, H = Shields
  const GRID = [
    '##########################################', // 0
    '#####UUUUUU#####CCCCCCCCCCCC#####WWWWWW###', // 1
    '####UUUUUUU....CCCCCCCCCCCCCC....WWWWWWW##', // 2
    '####UUUUUUU....CCCCCCCCCCCCCC....WWWWWWW##', // 3
    '####UUUUUUU#..#CCCCCCCCCCCCCC####WWWWWWW##', // 4
    '####UUUUUUU#..#CCCCCCCCCCCCCC####WWWWWW###', // 5
    '######..####..##CCCCCCCCCCCC######..######', // 6
    '######..###MMMMM#####..###########..######', // 7
    '#RRRR#..###MMMMM#####..#####OOOO##..######', // 8
    '#RRRR#..###MMMMM#####..#####OOOO##..######', // 9
    '#RRRR#..###MMMMM#####..#####OOOO.....NNNN#', // 10
    '#RRRR...###MMMMM#####..#####OOOO.....NNNN#', // 11
    '#RRRR...#############..###########..#NNNN#', // 12
    '#RRRR#...SSSS########..###AAAAAA##..#NNNN#', // 13
    '#RRRR#...SSSS########..###AAAAAA##..#NNNN#', // 14
    '#RRRR#..#SSSS########.....AAAAAA##..######', // 15
    '######..#SSSS########.....AAAAAA##..######', // 16
    '######..#############..###########..######', // 17
    '####DDDDDDD#LLLLLL###TTTTTTTT####HHHHHH###', // 18
    '####DDDDDDD#LLLLLL###TTTTTTTT####HHHHHHH##', // 19
    '####DDDDDDD###LLLL###TTTTTTTT####HHHHHHH##', // 20
    '####DDDDDDD###LLLL###TTTTTTTT....HHHHHHH##', // 21
    '####DDDDDDD####..####TTTTTTTT....HHHHHH###', // 22
    '####DDDDDDD..........TTTTTTTT#..##########', // 23
    '####DDDDDDD..........TTTTTTTT#KKKKK#######', // 24
    '##############################KKKKK#######', // 25
    '##############################KKKKK#######', // 26
    '##########################################'  // 27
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
    C: { id: 'C', name: '식당', eng: 'CAFETERIA', floorColor: '#3f4b5e', accent: '#60a5fa', center: tileToWorld(21.5, 3.5) },
    U: { id: 'U', name: '상부 엔진', eng: 'UPPER ENGINE', floorColor: '#4c4135', accent: '#fbbf24', center: tileToWorld(7.0, 3.0) },
    M: { id: 'M', name: '의무실', eng: 'MEDBAY', floorColor: '#2a4a48', accent: '#34d399', center: tileToWorld(13.0, 9.0) },
    W: { id: 'W', name: '무기고', eng: 'WEAPONS', floorColor: '#4a383d', accent: '#f87171', center: tileToWorld(36.0, 3.0) },
    R: { id: 'R', name: '원자로', eng: 'REACTOR', floorColor: '#353e59', accent: '#38bdf8', center: tileToWorld(2.5, 11.5) },
    S: { id: 'S', name: '보안실', eng: 'SECURITY', floorColor: '#37384f', accent: '#818cf8', center: tileToWorld(10.5, 14.5) },
    A: { id: 'A', name: '관리실', eng: 'ADMIN', floorColor: '#30494f', accent: '#22d3ee', center: tileToWorld(28.5, 14.5) },
    O: { id: 'O', name: '산소실', eng: 'O2', floorColor: '#2d4a39', accent: '#4ade80', center: tileToWorld(29.5, 9.5) },
    N: { id: 'N', name: '항해실', eng: 'NAVIGATION', floorColor: '#2a3954', accent: '#60a5fa', center: tileToWorld(38.5, 12.0) },
    D: { id: 'D', name: '하부 엔진', eng: 'LOWER ENGINE', floorColor: '#4c4135', accent: '#f59e0b', center: tileToWorld(7.0, 21.0) },
    L: { id: 'L', name: '전기실', eng: 'ELECTRICAL', floorColor: '#4d462b', accent: '#facc15', center: tileToWorld(15.5, 19.5) },
    T: { id: 'T', name: '창고', eng: 'STORAGE', floorColor: '#453b35', accent: '#fb923c', center: tileToWorld(24.5, 21.0) },
    K: { id: 'K', name: '통신실', eng: 'COMMS', floorColor: '#3d394c', accent: '#c084fc', center: tileToWorld(32.0, 25.0) },
    H: { id: 'H', name: '실드', eng: 'SHIELDS', floorColor: '#473e30', accent: '#facc15', center: tileToWorld(36.0, 20.0) },
    '.': { id: '.', name: '복도', eng: 'HALLWAY', floorColor: '#2c3444', accent: '#94a3b8', center: tileToWorld(21.5, 12.0) }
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
      iconPos: tileToWorld(21.5, 3.5),
      gates: [
        { orientation: 'v', tiles: [[14, 2], [14, 3]] },
        { orientation: 'v', tiles: [[29, 2], [29, 3]] },
        { orientation: 'h', tiles: [[21, 7], [22, 7]] }
      ]
    },
    U: {
      id: 'U',
      name: '상부 엔진',
      iconPos: tileToWorld(7.0, 3.0),
      gates: [
        { orientation: 'v', tiles: [[11, 2], [11, 3]] },
        { orientation: 'h', tiles: [[6, 6], [7, 6]] }
      ]
    },
    M: {
      id: 'M',
      name: '의무실',
      iconPos: tileToWorld(13.0, 9.0),
      gates: [
        { orientation: 'h', tiles: [[12, 6], [13, 6]] }
      ]
    },
    S: {
      id: 'S',
      name: '보안실',
      iconPos: tileToWorld(10.5, 14.5),
      gates: [
        { orientation: 'v', tiles: [[8, 13], [8, 14]] }
      ]
    },
    D: {
      id: 'D',
      name: '하부 엔진',
      iconPos: tileToWorld(7.0, 21.0),
      gates: [
        { orientation: 'h', tiles: [[6, 17], [7, 17]] },
        { orientation: 'v', tiles: [[11, 23], [11, 24]] }
      ]
    },
    L: {
      id: 'L',
      name: '전기실',
      iconPos: tileToWorld(15.5, 20.5),
      gates: [
        { orientation: 'h', tiles: [[15, 22], [16, 22]] }
      ]
    },
    T: {
      id: 'T',
      name: '창고',
      iconPos: tileToWorld(24.5, 21.0),
      gates: [
        { orientation: 'h', tiles: [[21, 17], [22, 17]] },
        { orientation: 'v', tiles: [[20, 23], [20, 24]] },
        { orientation: 'v', tiles: [[29, 21], [29, 22]] }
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

  // Emergency button in Cafeteria center
  const EMERGENCY_BUTTON = {
    x: tileToWorld(21.5, 3.5).x,
    z: tileToWorld(21.5, 3.5).z,
    radius: 2.4
  };

  // Admin Map Table console (exact center of Admin)
  const ADMIN_CONSOLE = {
    room: 'A',
    pos: tileToWorld(28.5, 14.8),
    radius: 2.5
  };

  // Spawn ring around Cafeteria central table (up to 6 players)
  const SPAWN_POINTS = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    SPAWN_POINTS.push({
      x: EMERGENCY_BUTTON.x + Math.cos(angle) * 3.1,
      z: EMERGENCY_BUTTON.z + Math.sin(angle) * 2.7,
      yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle))
    });
  }

  // Authentic Skeld Tasks (positioned neatly flush against walls / stations!)
  const TASKS = [
    { id: 'cafe_wire', type: 'wiring', room: 'C', title: '배선 수리 (식당)', pos: tileToWorld(23.5, 1.3) },
    { id: 'upper_fuel', type: 'download', room: 'U', title: '엔진 연료 공급 (상부 엔진)', pos: tileToWorld(5.3, 1.4) },
    { id: 'med_scan', type: 'scan', room: 'M', title: '의료 스캔 제출 (의무실)', pos: tileToWorld(12.2, 9.8) },
    { id: 'weap_ast', type: 'sequence', room: 'W', title: '소행성 파괴 (무기고)', pos: tileToWorld(38.2, 3.0) },
    { id: 'react_seq', type: 'sequence', room: 'R', title: '원자로 가동 (원자로)', pos: tileToWorld(3.6, 8.4) },
    { id: 'elec_wire', type: 'wiring', room: 'L', title: '전선 연결 (전기실)', pos: tileToWorld(13.2, 18.4) },
    { id: 'elec_dl', type: 'download', room: 'L', title: '데이터 다운로드 (전기실)', pos: tileToWorld(16.6, 18.4) },
    { id: 'lower_fuel', type: 'download', room: 'D', title: '엔진 연료 공급 (하부 엔진)', pos: tileToWorld(5.3, 23.6) },
    { id: 'stor_fuel', type: 'download', room: 'T', title: '연료통 채우기 (창고)', pos: tileToWorld(27.8, 19.2) },
    { id: 'admin_card', type: 'card', room: 'A', title: '카드 긁기 (관리실)', pos: tileToWorld(30.8, 14.0) },
    { id: 'o2_filter', type: 'wiring', room: 'O', title: '산소 필터 청소 (산소실)', pos: tileToWorld(28.5, 8.4) },
    { id: 'nav_chart', type: 'sequence', room: 'N', title: '항로 설정 (항해실)', pos: tileToWorld(39.6, 12.0) },
    { id: 'comms_dl', type: 'download', room: 'K', title: '통신 데이터 전송 (통신실)', pos: tileToWorld(32.0, 26.2) },
    { id: 'shields_prime', type: 'sequence', room: 'H', title: '방어막 가동 (실드)', pos: tileToWorld(38.2, 20.0) }
  ];

  // Authentic Skeld 4 Vent Networks (exact namu.wiki connections!)
  const VENTS = [
    // 1) MedBay <-> Security <-> Electrical (back corner behind divider!)
    { id: 'v_med', network: 'A', room: 'M', label: '의무실 벤트', pos: tileToWorld(11.6, 11.2) },
    { id: 'v_sec', network: 'A', room: 'S', label: '보안실 벤트', pos: tileToWorld(11.6, 16.2) },
    { id: 'v_elec', network: 'A', room: 'L', label: '전기실 벤트', pos: tileToWorld(12.4, 19.3) },

    // 2) Upper Engine <-> Reactor Top
    { id: 'v_ueng', network: 'B', room: 'U', label: '상부 엔진 벤트', pos: tileToWorld(4.6, 4.6) },
    { id: 'v_react_u', network: 'B', room: 'R', label: '원자로 상단 벤트', pos: tileToWorld(3.8, 9.2) },

    // 3) Lower Engine <-> Reactor Bottom
    { id: 'v_leng', network: 'C', room: 'D', label: '하부 엔진 벤트', pos: tileToWorld(4.6, 18.6) },
    { id: 'v_react_d', network: 'C', room: 'R', label: '원자로 하단 벤트', pos: tileToWorld(3.8, 14.6) },

    // 4) Cafeteria <-> Admin <-> East Hall / Weapons <-> Navigation <-> Shields
    { id: 'v_cafe', network: 'D', room: 'C', label: '식당 벤트', pos: tileToWorld(27.2, 5.2) },
    { id: 'v_admin', network: 'D', room: 'A', label: '관리실 벤트', pos: tileToWorld(26.6, 13.4) },
    { id: 'v_weap', network: 'D', room: 'W', label: '무기고 벤트', pos: tileToWorld(37.6, 4.6) },
    { id: 'v_nav', network: 'D', room: 'N', label: '항해실 벤트', pos: tileToWorld(37.4, 13.8) },
    { id: 'v_shield', network: 'D', room: 'H', label: '실드 벤트', pos: tileToWorld(34.0, 18.6) }
  ];

  // Security Room CCTV console & 4 hallway cameras
  const CCTV_CONSOLE = {
    room: 'S',
    pos: tileToWorld(10.5, 13.3),
    radius: 2.3
  };

  const CCTV_CAMERAS = [
    {
      id: 'cam_sec',
      name: 'CAM 1 - 서쪽 복도 (보안/원자로)',
      pos: { x: tileToWorld(6.5, 8.5).x, y: 3.1, z: tileToWorld(6.5, 8.5).z },
      lookAt: { x: tileToWorld(6.5, 14.5).x, y: 1.0, z: tileToWorld(6.5, 14.5).z }
    },
    {
      id: 'cam_med',
      name: 'CAM 2 - 의무실/식당 서쪽 복도',
      pos: { x: tileToWorld(13.8, 2.5).x, y: 3.1, z: tileToWorld(13.8, 2.5).z },
      lookAt: { x: tileToWorld(9.5, 2.5).x, y: 1.0, z: tileToWorld(9.5, 2.5).z }
    },
    {
      id: 'cam_nav',
      name: 'CAM 3 - 항해/산소 동쪽 복도',
      pos: { x: tileToWorld(34.5, 7.5).x, y: 3.1, z: tileToWorld(34.5, 7.5).z },
      lookAt: { x: tileToWorld(34.5, 14.5).x, y: 1.0, z: tileToWorld(34.5, 14.5).z }
    },
    {
      id: 'cam_admin',
      name: 'CAM 4 - 관리실/창고 중앙 복도',
      pos: { x: tileToWorld(21.5, 9.0).x, y: 3.1, z: tileToWorld(21.5, 9.0).z },
      lookAt: { x: tileToWorld(21.5, 16.5).x, y: 1.0, z: tileToWorld(21.5, 16.5).z }
    }
  ];

  // Authentic Skeld 3 Major Sabotages
  const SABOTAGES = {
    lights: {
      id: 'lights',
      name: '정전 (전력 복구)',
      icon: '💡',
      mapPos: tileToWorld(15.5, 19.2),
      mode: 'single',
      desc: '전기실 배전반에서 전력을 복구하세요!',
      panels: [
        { id: 'lights_elec', room: 'L', label: '전기실 배전반', pos: tileToWorld(14.5, 20.8) }
      ]
    },
    reactor: {
      id: 'reactor',
      name: '원자로 융해 경보',
      icon: '☢️',
      mapPos: tileToWorld(2.5, 11.5),
      mode: 'simultaneous',
      duration: 45,
      desc: '원자로 상·하단 2곳에서 동시에 손바닥 스캔을 누르세요!',
      panels: [
        { id: 'reactor_top', room: 'R', label: '원자로 상단 스캐너', pos: tileToWorld(2.2, 8.6) },
        { id: 'reactor_bot', room: 'R', label: '원자로 하단 스캐너', pos: tileToWorld(2.2, 14.6) }
      ]
    },
    o2: {
      id: 'o2',
      name: '산소 고갈 경보',
      icon: '🫧',
      mapPos: tileToWorld(29.5, 9.5),
      mode: 'both_fix',
      duration: 45,
      desc: '산소실과 관리실 2곳 모두에서 산소 공급을 복구하세요!',
      panels: [
        { id: 'o2_room', room: 'O', label: '산소실 제어판', pos: tileToWorld(30.6, 8.6) },
        { id: 'o2_admin', room: 'A', label: '관리실 산소 제어판', pos: tileToWorld(26.8, 16.2) }
      ]
    }
  };

  // ================= FULL SOLID FURNITURE COLLIDERS (ZERO CLIPPING!) =================
  // Circular solid props (tables, engine turbines, reactor core, O2 tree, tanks)
  const STATIC_CIRCLES = [
    // Cafeteria 4 iconic dining tables
    { id: 'cafe_tbl_nw', x: tileToWorld(17.5, 1.9).x, z: tileToWorld(17.5, 1.9).z, r: 0.95 },
    { id: 'cafe_tbl_ne', x: tileToWorld(25.5, 1.9).x, z: tileToWorld(25.5, 1.9).z, r: 0.95 },
    { id: 'cafe_tbl_sw', x: tileToWorld(17.5, 5.1).x, z: tileToWorld(17.5, 5.1).z, r: 0.95 },
    { id: 'cafe_tbl_se', x: tileToWorld(25.5, 5.1).x, z: tileToWorld(25.5, 5.1).z, r: 0.95 },
    // Upper & Lower Engine central turbine cores
    { id: 'ueng_core', x: tileToWorld(7.3, 3.0).x, z: tileToWorld(7.3, 3.0).z, r: 1.08 },
    { id: 'leng_core', x: tileToWorld(7.3, 21.0).x, z: tileToWorld(7.3, 21.0).z, r: 1.08 },
    // Reactor giant containment cylinder
    { id: 'reactor_core', x: tileToWorld(1.3, 11.5).x, z: tileToWorld(1.3, 11.5).z, r: 1.05 },
    // O2 Botanical Tree chamber
    { id: 'o2_tree', x: tileToWorld(28.5, 11.0).x, z: tileToWorld(28.5, 11.0).z, r: 0.78 }
  ];

  // Rectangular AABB solid props (beds, desks, cargo crates, server racks, consoles, trash chutes)
  // Format: { id, cx, cz, hx, hz } (center X/Z and half-width/half-depth in meters)
  function boxAt(id, col, row, width, depth) {
    const p = tileToWorld(col, row);
    return { id, cx: p.x, cz: p.z, hx: width / 2, hz: depth / 2 };
  }

  const STATIC_BOXES = [
    // Cafeteria trash chute on East wall
    boxAt('cafe_trash', 27.4, 1.6, 0.6, 1.1),

    // MedBay 3 Hospital Beds along East wall + Sample Analyzer desk along West wall
    boxAt('med_bed_1', 14.8, 7.6, 1.6, 0.9),
    boxAt('med_bed_2', 14.8, 9.1, 1.6, 0.9),
    boxAt('med_bed_3', 14.8, 10.6, 1.6, 0.9),
    boxAt('med_sample', 11.4, 7.9, 0.72, 1.6),

    // Security CCTV monitor desk + Server rack
    boxAt('sec_cctv', 10.5, 13.3, 1.4, 0.78),
    boxAt('sec_rack', 12.1, 15.8, 0.85, 0.85),

    // Electrical North high-voltage server cabinets + East distributor
    boxAt('elec_cab_1', 13.2, 18.1, 1.5, 0.65),
    boxAt('elec_cab_2', 15.5, 18.1, 1.5, 0.65),
    boxAt('elec_dist', 17.2, 20.0, 0.55, 1.3),

    // Storage central cargo crate clusters & side crate
    boxAt('stor_crate_main', 24.5, 20.6, 1.9, 1.7),
    boxAt('stor_crate_side', 27.9, 18.4, 1.15, 1.15),
    boxAt('stor_crate_south', 22.0, 23.8, 1.2, 1.1),

    // Admin central map table + Card swipe desk
    boxAt('admin_table', 28.5, 14.8, 1.65, 1.15),
    boxAt('admin_card_desk', 31.1, 14.0, 0.85, 1.3),

    // Weapons ammo crates + gunner station
    boxAt('weap_ammo', 33.6, 1.5, 1.3, 0.9),
    boxAt('weap_turret', 38.2, 3.0, 0.95, 1.1),

    // O2 twin oxygen tanks
    boxAt('o2_tanks', 31.2, 8.2, 1.0, 0.65),

    // Navigation steering console & cockpit instrument bank
    boxAt('nav_helm', 39.8, 12.0, 0.9, 2.2),

    // Shields generator panel bank
    boxAt('shields_gen', 38.4, 20.0, 0.85, 1.8),

    // Comms radio desk + dual server towers
    boxAt('comms_desk', 32.0, 26.2, 1.6, 0.75),
    boxAt('comms_tower_w', 30.4, 26.1, 0.95, 0.9),
    boxAt('comms_tower_e', 33.8, 26.1, 0.95, 0.9)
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

  /**
   * Single-pass push out of an axis-aligned rectangle [rxMin..rxMax, rzMin..rzMax]
   */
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

  /**
   * Rock-solid multi-pass collision resolver:
   * Resolves walls, locked doors, central Emergency table, ALL circular props & ALL rectangular AABB furniture!
   * Used for BOTH living players AND ghosts (so ghosts NEVER pass through walls, locked doors, or furniture — ONLY other players!).
   */
  function resolveCollision(x, z, radius = PLAYER_RADIUS, lockedDoors = null, prevX = null, prevZ = null) {
    // Substep large movements so fast players/lag spikes can NEVER tunnel through thin walls!
    if (prevX !== null && prevZ !== null) {
      const totalDist = Math.hypot(x - prevX, z - prevZ);
      const steps = Math.max(1, Math.min(10, Math.ceil(totalDist / 0.22)));
      let cx = prevX;
      let cz = prevZ;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const stepX = prevX + (x - prevX) * t;
        const stepZ = prevZ + (z - prevZ) * t;
        const res = resolvePoint(stepX, stepZ, radius, lockedDoors);
        // Reject step if somehow pushed inside a solid wall tile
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

    // 4 solver passes guarantee corners & furniture-adjacent-to-walls never push players into a wall!
    for (let pass = 0; pass < 4; pass++) {
      // 1. Cafeteria central Emergency Table
      {
        const tdx = nx - EMERGENCY_BUTTON.x;
        const tdz = nz - EMERGENCY_BUTTON.z;
        const tableR = 1.28 + radius;
        const tDistSq = tdx * tdx + tdz * tdz;
        if (tDistSq < tableR * tableR && tDistSq > 0.0001) {
          const tDist = Math.sqrt(tDistSq);
          nx = EMERGENCY_BUTTON.x + (tdx / tDist) * tableR;
          nz = EMERGENCY_BUTTON.z + (tdz / tDist) * tableR;
        }
      }

      // 2. Circular furniture & machinery (dining tables, engine cores, reactor core, O2 tree)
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

      // 3. Rectangular furniture & machinery (beds, desks, cargo crates, consoles, racks, tanks)
      for (const b of STATIC_BOXES) {
        const pushed = pushOutAABB(nx, nz, b.cx - b.hx, b.cx + b.hx, b.cz - b.hz, b.cz + b.hz, radius);
        nx = pushed.x;
        nz = pushed.z;
      }

      // 4. Solid Grid Walls & Locked Blast Doors (always last so walls ALWAYS win!)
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
    getTileCode,
    getRoomAtWorld,
    resolveCollision,
    hasLineOfSight,
    findPath
  };
}));
