/**
 * STARSHIP 3D - Authentic "The Skeld" Map (44 x 34 Grid)
 * - TRUE 45-degree Regular Octagon Cafeteria (24m x 24m, 8 equal ~10m sides!)
 * - Real see-through Glass Window tiles ('G') looking out into exterior 3D moving space!
 * - Zero gap between Cafeteria & MedBay, L-shaped Electrical, single-entrance Comms,
 *   expanded Storage (20m x 20m) with giant container stack, and 100% solid wall+prop collision.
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

  // Exact 44 cols x 34 rows "The Skeld" (88m x 68m)
  // # = solid bulkhead wall, G = real see-through Glass Window wall, ' ' = open outer space (solid for collision, no wall/ceiling!)
  // . = corridor
  // C = Cafeteria (True Regular Octagon cols 16..27, rows 1..12!)
  // U = Upper Engine, M = MedBay, W = Weapons (45-deg NE panoramic window + sunken pipe pits!)
  // R = Reactor, S = Security, A = Admin, O = O2, N = Navigation, D = Lower Engine, L = Electrical, T = Storage, K = Comms, H = Shields
  const GRID = [
    '###################GGGGGG############       ', // 0  (Cafeteria 6-pane North Window + Open Space NE!)
    '###UUUUUUU######CCCCCCCCCCCC#####WWWWW      ', // 1  (Upper Engine cols 3..9 with NW 45-deg hull wall!)
    '###UUUUUUU######CCCCCCCCCCCC#####WWWWWW     ', // 2
    '###UUUUUUU######CCCCCCCCCCCC#####WWWWWWW    ', // 3
    '###UUUUUUU######CCCCCCCCCCCC#####WWWWWWWW   ', // 4
    '###UUUUUUU######CCCCCCCCCCCC#####WWWWWWWW###', // 5
    '###UUUUUUU......CCCCCCCCCCCC.....WWWWWWWW###', // 6  (Upper Engine East -> Cafeteria West -> Weapons West!)
    '###UUUUUUU......CCCCCCCCCCCC.....WWWWWWWW###', // 7
    '###UUUUUUU#..###CCCCCCCCCCCC#####WWWWWWWW###', // 8  (MedBay branch cols 11..12, solid '#' at col 10!)
    '######..###..###CCCCCCCCCCCC#####WWWWWWWW###', // 9  (Upper Engine South exit cols 6..7 + MedBay door!)
    '######..#MMMMMM#CCCCCCCCCCCC########..######', // 10 (MedBay 4-bed ward + Weapons South exit -> East Hall!)
    '#RRRR#..#MMMMMM#CCCCCCCCCCCC########..######', // 11
    '#RRRR#..#MMMMMM###CCCCCCCCCC###OOOO#..###   ', // 12 (Solid '##' above Nav North wall + Open Space NE!)
    '#RRRR#..#MMMMMMMM####..########OOOO...#NNN  ', // 13 (O2 East doorway col 35 rows 13..14!)
    '#RRRR...#MMMMMMMM####..########OOOO...#NNNN ', // 14
    '#RRRR...#############..########OOOO#...NNNN ', // 15 (Solid '#' col 35 behind O2 South oxygen tanks!)
    '#RRRR#..#SS##########....AAAAAA#####...NNNN ', // 16 (Navigation East front panoramic glass window!)
    '#RRRR#...SS##########....AAAAAA#####..#NNNN ', // 17 (Navigation lower cockpit!)
    '#RRRR#...SS##########..##AAAAAA#####..#NNN  ', // 18 (Navigation SE 45-deg glass cockpit!)
    '######..#SS##########..##AAAAAA#####..###   ', // 19 (Solid '##' below Nav South wall + Open Space SE!)
    '######..#SS##########..##AAAAAA#####..######', // 20 (Security tall lower bay, solid '#' col 11!)
    '######..###LLLLLLL###..#############..######', // 21 (Electrical hidden back bay cols 11..17 + Center & East halls!)
    '###DDDDDDD#LLLLLLL#TTTTTTTTTT#####HHHHHHH###', // 22 (Solid '#' col 10 separates Lower Engine & Electrical!)
    '###DDDDDDD#LLLLLLL#TTTTTTTTTT#####HHHHHHH###', // 23 (col 17='L' so no '#' corner pokes through NE 45-deg wall!)
    '###DDDDDDD#LLLLLL##TTTTTTTTTT#####HHHHHHH###', // 24 (Solid '#####' above Storage-Shields hall!)
    '###DDDDDDD#LLLLLL##TTTTTTTTTT.....HHHHHHH###', // 25 (Electrical lower bay with SE 45-deg wall!)
    '###DDDDDDD##..#####TTTTTTTTTT.....HHHHHHH###', // 26 (Electrical SW entrance cols 12..13!)
    '###DDDDDDD.........TTTTTTTTTT##..#HHHHHHH###', // 27 (Lower Engine East -> Electrical & Storage!)
    '###DDDDDDD.........TTTTTTTTTT##..#HHHHHHH###', // 28
    '###DDDDDDD#########TTTTTTTTTT##..###########', // 29 (Lower Engine lower bay with SW 45-deg hull wall!)
    '###################TTTTTTTTTT#KKKKKK########', // 30 (Comms cols 30..35, 12m x 6m with SW/SE 45-deg corners!)
    '###################TTTTTTTTTT#KKKKKK########', // 31
    '###################TTTTTTTTTT#KKKKKK########', // 32
    '############################################'  // 33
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
    const ch = GRID[row][col];
    return ch === '#' || ch === 'G' || ch === ' ';
  }

  function getTileCode(col, row) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return '#';
    return GRID[row][col];
  }

  // Exact Mathematical Regular Octagon for Cafeteria (center = 44.0, 14.0, half-size = 12.0m!)
  // 4 cardinal walls at x = 32, 56 and z = 2, 26 (10.0m each)
  // 4 diagonal 45-deg walls at |x - 44| + |z - 14| = 17.0m (9.90m each)
  const CAFETERIA_OCTAGON = {
    cx: 22.0 * TILE_SIZE,     // 44.0
    cz: 7.0 * TILE_SIZE,      // 14.0
    apothem: 6.0 * TILE_SIZE, // 12.0m
    diagLimit: 17.0           // cuts 7.0m off each square corner at exact 45 degrees!
  };

  function isOutsideCafeteriaOctagon(x, z) {
    const o = CAFETERIA_OCTAGON;
    if (x >= o.cx - o.apothem && x <= o.cx + o.apothem && z >= o.cz - o.apothem && z <= o.cz + o.apothem) {
      return Math.abs(x - o.cx) + Math.abs(z - o.cz) > o.diagLimit;
    }
    return false;
  }

  // Exact Photo-Accurate MedBay Polygon (4-bed upper ward + SW 45° bevel + SE 45° scanner/console alcove!)
  // Upper ward: x in [18, 30], z in [20, 26]; Lower room + SE alcove: x in [18, 34], z in [26, 30]
  // SE 45° console diagonal: (30, 26) -> (34, 30)  => interior satisfies x - z <= 4.0
  // SW 45° corner bevel:     (18, 28.4) -> (19.6, 30) => interior satisfies z - x <= 10.4
  const MEDBAY_SHAPE = {
    xMin: 9.0 * TILE_SIZE,        // 18.0
    xMaxWard: 15.0 * TILE_SIZE,   // 30.0
    xMaxAlcove: 17.0 * TILE_SIZE, // 34.0
    zMin: 10.0 * TILE_SIZE,       // 20.0
    zSplit: 13.0 * TILE_SIZE,     // 26.0
    zMax: 15.0 * TILE_SIZE,       // 30.0
    seDiagLimit: 4.0,             // x - z <= 4.0
    swBevelLimit: 10.4            // z - x <= 10.4
  };

  function isOutsideMedBayShape(x, z) {
    const m = MEDBAY_SHAPE;
    if (x >= m.xMin && x <= m.xMaxAlcove && z >= m.zMin && z <= m.zMax) {
      if (z >= m.zSplit && x - z > m.seDiagLimit) return true;
      if (z - x > m.swBevelLimit) return true;
    }
    return false;
  }

  // Exact Photo-Accurate Weapons Polygon (NE 45° panoramic glass window + SW 45° bevel!)
  // Bounding box: x in [66, 82], z in [2, 20] (cols 33..40, rows 1..9)
  // NE 45° panoramic glass wall: (74, 2) -> (82, 10) => interior satisfies x - z <= 72.0
  // SW 45° corner bevel:         (66, 17.6) -> (68.4, 20) => interior satisfies z - x <= -48.4
  const WEAPONS_SHAPE = {
    xMin: 33.0 * TILE_SIZE,      // 66.0
    xMax: 41.0 * TILE_SIZE,      // 82.0
    zMin: 1.0 * TILE_SIZE,       // 2.0
    zMax: 10.0 * TILE_SIZE,      // 20.0
    neWinStartX: 74.0,
    neWinEndZ: 10.0,
    neDiagLimit: 72.0,           // x - z <= 72.0
    swBevelLimit: -48.4          // z - x <= -48.4
  };

  function isOutsideWeaponsShape(x, z) {
    const w = WEAPONS_SHAPE;
    if (x >= w.xMin && x <= w.xMax && z >= w.zMin && z <= w.zMax) {
      if (x - z > w.neDiagLimit) return true;
      if (z - x > w.swBevelLimit) return true;
    }
    return false;
  }

  // Exact Photo-Accurate Storage Polygon (NW 45° barrel corner + long SW 45° hull slope!)
  // Bounding box: x in [38, 58], z in [44, 66] (cols 19..28, rows 22..32)
  // NW 45° diagonal: (38.0, 46.6) -> (40.6, 44.0) => interior satisfies x + z >= 84.6
  // SW 45° diagonal: (38.0, 60.0) -> (44.0, 66.0) => interior satisfies z - x <= 22.0
  const STORAGE_SHAPE = {
    xMin: 19.0 * TILE_SIZE,      // 38.0
    xMax: 29.0 * TILE_SIZE,      // 58.0
    zMin: 22.0 * TILE_SIZE,      // 44.0
    zMax: 33.0 * TILE_SIZE,      // 66.0
    nwSumLimit: 84.6,            // x + z >= 84.6
    swDiffLimit: 22.0            // z - x <= 22.0
  };

  function isOutsideStorageShape(x, z) {
    const s = STORAGE_SHAPE;
    if (x >= s.xMin && x <= s.xMax && z >= s.zMin && z <= s.zMax) {
      if (x + z < s.nwSumLimit) return true;
      if (z - x > s.swDiffLimit) return true;
    }
    return false;
  }

  // Exact Photo-Accurate Admin Polygon (NW doorway + SE 45° beveled corner!)
  // Bounding box: x in [50, 62], z in [32, 42] (cols 25..30, rows 16..20)
  // SE 45° bevel: (62.0, 39.6) -> (59.6, 42.0) => interior satisfies x + z <= 101.6
  const ADMIN_SHAPE = {
    xMin: 25.0 * TILE_SIZE,      // 50.0
    xMax: 31.0 * TILE_SIZE,      // 62.0
    zMin: 16.0 * TILE_SIZE,      // 32.0
    zMax: 21.0 * TILE_SIZE,      // 42.0
    seSumLimit: 101.6            // x + z <= 101.6
  };

  function isOutsideAdminShape(x, z) {
    const a = ADMIN_SHAPE;
    if (x >= a.xMin && x <= a.xMax && z >= a.zMin && z <= a.zMax) {
      if (x + z > a.seSumLimit) return true;
    }
    return false;
  }

  // Exact Photo-Accurate Shields Polygon (NW 45° 4-pylon corner + long SE 45° hull slope!)
  // Bounding box: x in [68, 82], z in [44, 58] (cols 34..40, rows 22..28)
  // NW 45° diagonal: (68.0, 48.2) -> (72.2, 44.0) => interior satisfies x + z >= 116.2
  // SE 45° diagonal: (82.0, 52.4) -> (76.4, 58.0) => interior satisfies x + z <= 134.4
  const SHIELDS_SHAPE = {
    xMin: 34.0 * TILE_SIZE,      // 68.0
    xMax: 41.0 * TILE_SIZE,      // 82.0
    zMin: 22.0 * TILE_SIZE,      // 44.0
    zMax: 29.0 * TILE_SIZE,      // 58.0
    nwSumLimit: 116.2,           // x + z >= 116.2
    seSumLimit: 134.4            // x + z <= 134.4
  };

  function isOutsideShieldsShape(x, z) {
    const sh = SHIELDS_SHAPE;
    if (x >= sh.xMin && x <= sh.xMax && z >= sh.zMin && z <= sh.zMax) {
      if (x + z < sh.nwSumLimit) return true;
      if (x + z > sh.seSumLimit) return true;
    }
    return false;
  }

  // Exact Photo-Accurate Upper & Lower Engine Polygons (mirrored 14m x 16m rooms with NW / SW 45° hull slopes!)
  // Upper Engine: x in [6, 20], z in [2, 18] (cols 3..9, rows 1..8), NW 45° wall: (6, 6.2) -> (10.2, 2) => x + z >= 12.2
  // Lower Engine: x in [6, 20], z in [44, 60] (cols 3..9, rows 22..29), SW 45° wall: (6, 55.8) -> (10.2, 60) => z - x <= 49.8
  const UPPER_ENGINE_SHAPE = {
    xMin: 3.0 * TILE_SIZE,  // 6.0
    xMax: 10.0 * TILE_SIZE, // 20.0
    zMin: 1.0 * TILE_SIZE,  // 2.0
    zMax: 9.0 * TILE_SIZE,  // 18.0
    nwSumLimit: 12.2        // x + z >= 12.2
  };

  const LOWER_ENGINE_SHAPE = {
    xMin: 3.0 * TILE_SIZE,  // 6.0
    xMax: 10.0 * TILE_SIZE, // 20.0
    zMin: 22.0 * TILE_SIZE, // 44.0
    zMax: 30.0 * TILE_SIZE, // 60.0
    swDiffLimit: 49.8       // z - x <= 49.8
  };

  function isOutsideEngineShapes(x, z) {
    const u = UPPER_ENGINE_SHAPE;
    if (x >= u.xMin && x <= u.xMax && z >= u.zMin && z <= u.zMax) {
      if (x + z < u.nwSumLimit) return true;
    }
    const d = LOWER_ENGINE_SHAPE;
    if (x >= d.xMin && x <= d.xMax && z >= d.zMin && z <= d.zMax) {
      if (z - x > d.swDiffLimit) return true;
    }
    return false;
  }

  // Exact Photo-Accurate Electrical Polygon (SW doorway + 2 East 45° cuts + iconic Center Divider Wall!)
  // Bounding box: x in [22, 36], z in [42, 52] (cols 11..17, rows 21..25)
  // Upper-East 45°: (36.0, 44.4) -> (33.6, 46.8) => x + z <= 80.4 (for z < 46.8)
  // Mid-East wall:  x <= 33.6 (for z >= 46.8)
  // Lower-East 45°: (33.6, 49.6) -> (31.2, 52.0) => x + z <= 83.2 (for z >= 49.6)
  // Center Divider Wall jutting from West wall: x in [22.0, 29.2], z in [46.2, 47.9]
  const ELECTRICAL_SHAPE = {
    xMin: 11.0 * TILE_SIZE,      // 22.0
    xMaxTop: 18.0 * TILE_SIZE,   // 36.0
    xMaxMid: 33.6,
    zMin: 21.0 * TILE_SIZE,      // 42.0
    zMax: 26.0 * TILE_SIZE,      // 52.0
    neSumLimit: 80.4,
    seSumLimit: 83.2,
    zStepTop: 46.8,
    zStepBot: 49.6,
    divider: { xMin: 22.0, xMax: 29.2, zMin: 46.2, zMax: 47.9 }
  };

  function isOutsideElectricalShape(x, z) {
    const e = ELECTRICAL_SHAPE;
    if (x >= e.xMin && x <= e.xMaxTop && z >= e.zMin && z <= e.zMax) {
      if (z < e.zStepTop && x + z > e.neSumLimit) return true;
      if (z >= e.zStepTop && x > e.xMaxMid) return true;
      if (z >= e.zStepBot && x + z > e.seSumLimit) return true;
      const d = e.divider;
      if (x >= d.xMin && x <= d.xMax && z >= d.zMin && z <= d.zMax) return true;
    }
    return false;
  }

  // Exact Photo-Accurate Tall Portrait Security Polygon (4m wide x 10m tall, NW & NE 45° corners!)
  // Bounding box: x in [18, 22], z in [32, 42] (cols 9..10, rows 16..20)
  // NW 45° diagonal: (18.0, 33.4) -> (19.4, 32.0) => x + z >= 51.4
  // NE 45° diagonal: (20.6, 32.0) -> (22.0, 33.4) => x - z <= -11.4
  const SECURITY_SHAPE = {
    xMin: 9.0 * TILE_SIZE,       // 18.0
    xMax: 11.0 * TILE_SIZE,      // 22.0
    zMin: 16.0 * TILE_SIZE,      // 32.0
    zMax: 21.0 * TILE_SIZE,      // 42.0
    nwSumLimit: 51.4,            // x + z >= 51.4
    neDiffLimit: -11.4           // x - z <= -11.4
  };

  function isOutsideSecurityShape(x, z) {
    const s = SECURITY_SHAPE;
    if (x >= s.xMin && x <= s.xMax && z >= s.zMin && z <= s.zMax) {
      if (x + z < s.nwSumLimit) return true;
      if (x - z > s.neDiffLimit) return true;
    }
    return false;
  }

  // Exact Photo-Accurate Navigation Nose Bridge Polygon (3-faceted real glass space cockpit!)
  // Bounding box: x in [78, 86], z in [26, 38] (cols 39..42, rows 13..18)
  // NE 45° glass window: (82.0, 26.0) -> (86.0, 30.0) => x - z <= 56.0
  // East front window:   x = 86.0, z in [30.0, 34.0]
  // SE 45° glass window: (86.0, 34.0) -> (82.0, 38.0) => x + z <= 120.0
  const NAVIGATION_SHAPE = {
    xMin: 39.0 * TILE_SIZE,      // 78.0
    xMax: 43.0 * TILE_SIZE,      // 86.0
    zMin: 13.0 * TILE_SIZE,      // 26.0
    zMax: 19.0 * TILE_SIZE,      // 38.0
    neDiffLimit: 56.0,           // x - z <= 56.0
    seSumLimit: 120.0            // x + z <= 120.0
  };

  function isOutsideNavigationShape(x, z) {
    const n = NAVIGATION_SHAPE;
    if (x >= n.xMin && x <= n.xMax && z >= n.zMin && z <= n.zMax) {
      if (x - z > n.neDiffLimit) return true;
      if (x + z > n.seSumLimit) return true;
    }
    return false;
  }

  // Exact Photo-Accurate Communications Studio Polygon (symmetrical SW & SE 45° bottom bevels!)
  // Bounding box: x in [60, 72], z in [60, 66] (cols 30..35, rows 30..32)
  // SW 45° bevel: (60.0, 64.2) -> (61.8, 66.0) => z - x <= 4.2
  // SE 45° bevel: (72.0, 64.2) -> (70.2, 66.0) => x + z <= 136.2
  const COMMS_SHAPE = {
    xMin: 30.0 * TILE_SIZE,      // 60.0
    xMax: 36.0 * TILE_SIZE,      // 72.0
    zMin: 30.0 * TILE_SIZE,      // 60.0
    zMax: 33.0 * TILE_SIZE,      // 66.0
    swDiffLimit: 4.2,            // z - x <= 4.2
    seSumLimit: 136.2            // x + z <= 136.2
  };

  function isOutsideCommsShape(x, z) {
    const k = COMMS_SHAPE;
    if (x >= k.xMin && x <= k.xMax && z >= k.zMin && z <= k.zMax) {
      if (z - x > k.swDiffLimit) return true;
      if (x + z > k.seSumLimit) return true;
    }
    return false;
  }

  // Exact Photo-Accurate Reactor Chamber Polygon (tall symmetrical chamber with NW & SW 45° hull slopes!)
  // Bounding box: x in [2, 10], z in [22, 38] (cols 1..4, rows 11..18)
  // NW 45° slope: (2.0, 24.4) -> (4.4, 22.0) => x + z >= 26.4
  // SW 45° slope: (2.0, 35.6) -> (4.4, 38.0) => z - x <= 33.6
  const REACTOR_SHAPE = {
    xMin: 1.0 * TILE_SIZE,       // 2.0
    xMax: 5.0 * TILE_SIZE,       // 10.0
    zMin: 11.0 * TILE_SIZE,      // 22.0
    zMax: 19.0 * TILE_SIZE,      // 38.0
    nwSumLimit: 26.4,            // x + z >= 26.4
    swDiffLimit: 33.6            // z - x <= 33.6
  };

  function isOutsideReactorShape(x, z) {
    const r = REACTOR_SHAPE;
    if (x >= r.xMin && x <= r.xMax && z >= r.zMin && z <= r.zMax) {
      if (x + z < r.nwSumLimit) return true;
      if (z - x > r.swDiffLimit) return true;
    }
    return false;
  }

  // Exact Photo-Accurate O2 Room Polygon (NW 45° fan/filter wall + East doorway!)
  // Bounding box: x in [62, 70], z in [24, 32] (cols 31..34, rows 12..15)
  // NW 45° wall: (62.0, 27.6) -> (65.6, 24.0) => x + z >= 89.6
  const O2_SHAPE = {
    xMin: 31.0 * TILE_SIZE,      // 62.0
    xMax: 35.0 * TILE_SIZE,      // 70.0
    zMin: 12.0 * TILE_SIZE,      // 24.0
    zMax: 16.0 * TILE_SIZE,      // 32.0
    nwSumLimit: 89.6             // x + z >= 89.6
  };

  function isOutsideO2Shape(x, z) {
    const o = O2_SHAPE;
    if (x >= o.xMin && x <= o.xMax && z >= o.zMin && z <= o.zMax) {
      if (x + z < o.nwSumLimit) return true;
    }
    return false;
  }

  function isOutsideAnyRoomShape(x, z) {
    return (
      isOutsideCafeteriaOctagon(x, z) ||
      isOutsideMedBayShape(x, z) ||
      isOutsideWeaponsShape(x, z) ||
      isOutsideStorageShape(x, z) ||
      isOutsideAdminShape(x, z) ||
      isOutsideShieldsShape(x, z) ||
      isOutsideEngineShapes(x, z) ||
      isOutsideElectricalShape(x, z) ||
      isOutsideSecurityShape(x, z) ||
      isOutsideNavigationShape(x, z) ||
      isOutsideCommsShape(x, z) ||
      isOutsideReactorShape(x, z) ||
      isOutsideO2Shape(x, z)
    );
  }

  function isBlockedByFurniture(x, z, pad = 0.34) {
    // 1. Cafeteria central Emergency Booth Table
    const tdx = x - EMERGENCY_BUTTON.x;
    const tdz = z - EMERGENCY_BUTTON.z;
    const tblR = 1.9 + pad;
    if (tdx * tdx + tdz * tdz < tblR * tblR) return true;

    // 2. Circular furniture & machinery
    for (const obs of STATIC_CIRCLES) {
      const dx = x - obs.x;
      const dz = z - obs.z;
      const r = obs.r + pad;
      if (dx * dx + dz * dz < r * r) return true;
    }

    // 3. Rectangular furniture, pits & dividers
    for (const b of STATIC_BOXES) {
      if (x >= b.cx - b.hx - pad && x <= b.cx + b.hx + pad && z >= b.cz - b.hz - pad && z <= b.cz + b.hz + pad) {
        return true;
      }
    }
    return false;
  }

  const ROOMS = {
    C: { id: 'C', name: '식당', eng: 'CAFETERIA', floorColor: '#c2bfb5', accent: '#60a5fa', center: { x: CAFETERIA_OCTAGON.cx, z: CAFETERIA_OCTAGON.cz } },
    U: { id: 'U', name: '상부 엔진', eng: 'UPPER ENGINE', floorColor: '#6c6966', accent: '#38bdf8', center: { x: 13.0, z: 10.0 } },
    M: { id: 'M', name: '의무실', eng: 'MEDBAY', floorColor: '#8ba0ac', accent: '#34d399', center: { x: 24.0, z: 24.8 } },
    W: { id: 'W', name: '무기고', eng: 'WEAPONS', floorColor: '#cfc9b8', accent: '#4ade80', center: { x: 73.8, z: 11.2 } },
    R: { id: 'R', name: '원자로', eng: 'REACTOR', floorColor: '#5e5a7c', accent: '#38bdf8', center: { x: 6.4, z: 30.0 } },
    S: { id: 'S', name: '보안실', eng: 'SECURITY', floorColor: '#326b5e', accent: '#6ee7b7', center: { x: 20.0, z: 37.0 } },
    A: { id: 'A', name: '관리실', eng: 'ADMIN', floorColor: '#7c5460', accent: '#34d399', center: { x: 56.0, z: 37.2 } },
    O: { id: 'O', name: '산소실', eng: 'O2', floorColor: '#7b8480', accent: '#4ade80', center: { x: 66.2, z: 28.2 } },
    N: { id: 'N', name: '항해실', eng: 'NAVIGATION', floorColor: '#5b6f7e', accent: '#60a5fa', center: { x: 81.8, z: 32.0 } },
    D: { id: 'D', name: '하부 엔진', eng: 'LOWER ENGINE', floorColor: '#6c6966', accent: '#38bdf8', center: { x: 13.0, z: 52.0 } },
    L: { id: 'L', name: '전기실', eng: 'ELECTRICAL', floorColor: '#777564', accent: '#facc15', center: { x: 28.4, z: 47.2 } },
    T: { id: 'T', name: '창고', eng: 'STORAGE', floorColor: '#525866', accent: '#eab308', center: tileToWorld(23.5, 27.0) },
    K: { id: 'K', name: '통신실', eng: 'COMMS', floorColor: '#4a5c68', accent: '#4ade80', center: { x: 66.0, z: 63.0 } },
    H: { id: 'H', name: '실드', eng: 'SHIELDS', floorColor: '#cfc9b8', accent: '#facc15', center: { x: 74.8, z: 51.4 } },
    '.': { id: '.', name: '복도', eng: 'HALLWAY', floorColor: '#5a6473', accent: '#94a3b8', center: tileToWorld(21.5, 16.0) }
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
      iconPos: { x: CAFETERIA_OCTAGON.cx, z: CAFETERIA_OCTAGON.cz },
      gates: [
        { orientation: 'v', tiles: [[15, 6], [15, 7]] },
        { orientation: 'v', tiles: [[28, 6], [28, 7]] },
        { orientation: 'h', tiles: [[21, 13], [22, 13]] }
      ]
    },
    U: {
      id: 'U',
      name: '상부 엔진',
      iconPos: { x: 13.0, z: 10.0 },
      gates: [
        { orientation: 'v', tiles: [[10, 6], [10, 7]] },
        { orientation: 'h', tiles: [[6, 9], [7, 9]] }
      ]
    },
    M: {
      id: 'M',
      name: '의무실',
      iconPos: { x: 24.0, z: 24.8 },
      gates: [
        { orientation: 'h', tiles: [[11, 9], [12, 9]] }
      ]
    },
    S: {
      id: 'S',
      name: '보안실',
      iconPos: { x: 20.0, z: 37.0 },
      gates: [
        { orientation: 'v', tiles: [[8, 17], [8, 18]] }
      ]
    },
    D: {
      id: 'D',
      name: '하부 엔진',
      iconPos: { x: 13.0, z: 52.0 },
      gates: [
        { orientation: 'h', tiles: [[6, 21], [7, 21]] },
        { orientation: 'v', tiles: [[10, 27], [10, 28]] }
      ]
    },
    L: {
      id: 'L',
      name: '전기실',
      iconPos: { x: 28.4, z: 47.2 },
      gates: [
        { orientation: 'h', tiles: [[12, 26], [13, 26]] }
      ]
    },
    T: {
      id: 'T',
      name: '창고',
      iconPos: tileToWorld(23.5, 27.0),
      gates: [
        { orientation: 'h', tiles: [[21, 21], [22, 21]] },
        { orientation: 'v', tiles: [[18, 27], [18, 28]] },
        { orientation: 'v', tiles: [[29, 25], [29, 26]] }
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
          const midZ = (rzMin + rzMax) / 2;
          const goNorth = nz < midZ;
          const cand1Z = goNorth ? (rzMin - pad) : (rzMax + pad);
          const cand2Z = goNorth ? (rzMax + pad) : (rzMin - pad);
          const t1 = worldToTile(nx, cand1Z);
          nz = !isWall(t1.col, t1.row) ? cand1Z : cand2Z;
        } else {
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

  // Emergency button in dead center of Regular Octagon Cafeteria
  const EMERGENCY_BUTTON = {
    x: CAFETERIA_OCTAGON.cx,
    z: CAFETERIA_OCTAGON.cz,
    radius: 2.9
  };

  // Admin Map Table console (left side of large central Admin Table!)
  const ADMIN_CONSOLE = {
    room: 'A',
    pos: { x: 54.4, z: 37.8 },
    radius: 2.8
  };

  // Spawn ring around Cafeteria central booth table (8 players evenly spaced, r = 3.2m, clear of central 1.9m booth & 4 outer tables!)
  const SPAWN_POINTS = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
    SPAWN_POINTS.push({
      x: EMERGENCY_BUTTON.x + Math.cos(angle) * 3.2,
      z: EMERGENCY_BUTTON.z + Math.sin(angle) * 3.2,
      yaw: Math.atan2(-Math.cos(angle), -Math.sin(angle))
    });
  }

  // Authentic Skeld Tasks
  const TASKS = [
    { id: 'cafe_wire', type: 'wiring', room: 'C', title: '배선 수리 (식당)', pos: { x: CAFETERIA_OCTAGON.cx + 7.2, z: CAFETERIA_OCTAGON.cz - 8.2 } },
    { id: 'upper_fuel', type: 'download', room: 'U', title: '엔진 연료 공급 (상부 엔진)', pos: { x: 8.6, z: 14.3 } },
    { id: 'med_scan', type: 'scan', room: 'M', title: '의료 스캔 제출 (의무실)', pos: { x: 28.6, z: 28.3 } },
    { id: 'weap_ast', type: 'sequence', room: 'W', title: '소행성 파괴 (무기고)', pos: { x: 73.5, z: 12.2 } },
    { id: 'react_seq', type: 'sequence', room: 'R', title: '원자로 가동 (원자로)', pos: { x: 5.5, z: 31.3 } },
    { id: 'elec_wire', type: 'wiring', room: 'L', title: '전선 연결 (전기실)', pos: { x: 28.6, z: 43.1 } },
    { id: 'elec_dl', type: 'download', room: 'L', title: '데이터 다운로드 (전기실)', pos: { x: 23.6, z: 43.1 } },
    { id: 'lower_fuel', type: 'download', room: 'D', title: '엔진 연료 공급 (하부 엔진)', pos: { x: 8.6, z: 56.3 } },
    { id: 'stor_fuel', type: 'download', room: 'T', title: '연료통 채우기 (창고)', pos: { x: 45.2, z: 58.4 } },
    { id: 'admin_card', type: 'card', room: 'A', title: '카드 긁기 (관리실)', pos: { x: 57.6, z: 37.8 } },
    { id: 'o2_filter', type: 'wiring', room: 'O', title: '산소 필터 청소 (산소실)', pos: { x: 65.1, z: 25.8 } },
    { id: 'nav_chart', type: 'sequence', room: 'N', title: '항로 설정 (항해실)', pos: { x: 83.6, z: 32.0 } },
    { id: 'comms_dl', type: 'download', room: 'K', title: '통신 데이터 전송 (통신실)', pos: { x: 67.3, z: 61.4 } },
    { id: 'shields_prime', type: 'sequence', room: 'H', title: '방어막 가동 (실드)', pos: { x: 70.5, z: 56.9 } }
  ];

  // Authentic Skeld 4 Vent Networks (Cafeteria vent sits at SE floor just like the photo!)
  const VENTS = [
    { id: 'v_med', network: 'A', room: 'M', label: '의무실 벤트', pos: { x: 19.8, z: 27.6 } },
    { id: 'v_sec', network: 'A', room: 'S', label: '보안실 벤트', pos: { x: 20.9, z: 41.0 } },
    { id: 'v_elec', network: 'A', room: 'L', label: '전기실 벤트', pos: { x: 23.5, z: 44.5 } },

    { id: 'v_ueng', network: 'B', room: 'U', label: '상부 엔진 벤트', pos: { x: 18.4, z: 3.6 } },
    { id: 'v_react_u', network: 'B', room: 'R', label: '원자로 상단 벤트', pos: { x: 7.4, z: 25.4 } },

    { id: 'v_leng', network: 'C', room: 'D', label: '하부 엔진 벤트', pos: { x: 18.4, z: 58.4 } },
    { id: 'v_react_d', network: 'C', room: 'R', label: '원자로 하단 벤트', pos: { x: 7.4, z: 34.6 } },

    { id: 'v_cafe', network: 'D', room: 'C', label: '식당 벤트', pos: { x: CAFETERIA_OCTAGON.cx + 9.2, z: CAFETERIA_OCTAGON.cz + 3.2 } },
    { id: 'v_admin', network: 'D', room: 'A', label: '관리실 벤트', pos: { x: 51.4, z: 40.6 } },
    { id: 'v_weap', network: 'D', room: 'W', label: '무기고 벤트', pos: { x: 72.1, z: 5.0 } },
    { id: 'v_nav_top', network: 'D', room: 'N', label: '항해실 상단 벤트', pos: { x: 79.3, z: 27.6 } },
    { id: 'v_nav', network: 'D', room: 'N', label: '항해실 하단 벤트', pos: { x: 79.3, z: 36.4 } },
    { id: 'v_shield', network: 'D', room: 'H', label: '실드 벤트', pos: { x: 74.8, z: 56.6 } }
  ];

  // Security Room CCTV console & 4 hallway cameras
  const CCTV_CONSOLE = {
    room: 'S',
    pos: { x: 20.0, z: 33.1 },
    radius: 2.5
  };

  const CCTV_CAMERAS = [
    {
      id: 'cam_sec',
      name: 'CAM 1 - 서쪽 복도 (보안/원자로)',
      pos: { x: tileToWorld(6.5, 11.5).x, y: 3.1, z: tileToWorld(6.5, 11.5).z },
      lookAt: { x: tileToWorld(6.5, 17.5).x, y: 1.0, z: tileToWorld(6.5, 17.5).z }
    },
    {
      id: 'cam_med',
      name: 'CAM 2 - 의무실/식당 서쪽 복도',
      pos: { x: tileToWorld(13.8, 6.5).x, y: 3.1, z: tileToWorld(13.8, 6.5).z },
      lookAt: { x: tileToWorld(9.5, 6.5).x, y: 1.0, z: tileToWorld(9.5, 6.5).z }
    },
    {
      id: 'cam_nav',
      name: 'CAM 3 - 항해/산소 동쪽 복도',
      pos: { x: tileToWorld(36.5, 11.5).x, y: 3.1, z: tileToWorld(36.5, 11.5).z },
      lookAt: { x: tileToWorld(36.5, 18.5).x, y: 1.0, z: tileToWorld(36.5, 18.5).z }
    },
    {
      id: 'cam_admin',
      name: 'CAM 4 - 관리실/창고 중앙 복도',
      pos: { x: tileToWorld(21.5, 14.0).x, y: 3.1, z: tileToWorld(21.5, 14.0).z },
      lookAt: { x: tileToWorld(21.5, 20.5).x, y: 1.0, z: tileToWorld(21.5, 20.5).z }
    }
  ];

  // Authentic Skeld 3 Major Sabotages
  const SABOTAGES = {
    lights: {
      id: 'lights',
      name: '정전 (전력 복구)',
      icon: '💡',
      mapPos: { x: 28.4, z: 47.2 },
      mode: 'single',
      desc: '전기실 배전반에서 전력을 복구하세요!',
      panels: [
        { id: 'lights_elec', room: 'L', label: '전기실 배전반', pos: { x: 25.8, z: 48.6 } }
      ]
    },
    reactor: {
      id: 'reactor',
      name: '원자로 융해 경보',
      icon: '☢️',
      mapPos: { x: 6.4, z: 30.0 },
      mode: 'simultaneous',
      duration: 45,
      desc: '원자로 상·하단 2곳에서 동시에 손바닥 스캔을 누르세요!',
      panels: [
        { id: 'reactor_top', room: 'R', label: '원자로 상단 스캐너', pos: { x: 7.5, z: 23.0 } },
        { id: 'reactor_bot', room: 'R', label: '원자로 하단 스캐너', pos: { x: 7.5, z: 37.0 } }
      ]
    },
    o2: {
      id: 'o2',
      name: '산소 고갈 경보',
      icon: '🫧',
      mapPos: { x: 66.2, z: 28.2 },
      mode: 'both_fix',
      duration: 45,
      desc: '산소실과 관리실 2곳 모두에서 산소 공급을 복구하세요!',
      panels: [
        { id: 'o2_room', room: 'O', label: '산소실 제어판', pos: { x: 67.4, z: 26.2 } },
        { id: 'o2_admin', room: 'A', label: '관리실 산소 제어판', pos: { x: 60.8, z: 33.1 } }
      ]
    },
    comms: {
      id: 'comms',
      name: '통신 장애 (CCTV 차단)',
      icon: '📡',
      mapPos: { x: 66.0, z: 63.0 },
      mode: 'single',
      desc: '통신 장애 발생! CCTV·정보 차단 — 통신실에서 주파수를 복구하세요!',
      panels: [
        { id: 'comms_radio', room: 'K', label: '통신실 주파수 제어반', pos: { x: 67.3, z: 61.4 } }
      ]
    }
  };

  // ================= FULL SOLID FURNITURE COLLIDERS =================
  const STATIC_CIRCLES = [
    // 4 Iconic Blue Round Cafeteria Booth Tables symmetrically around Center Emergency Table!
    { id: 'cafe_tbl_nw', x: CAFETERIA_OCTAGON.cx - 5.4, z: CAFETERIA_OCTAGON.cz - 4.9, r: 1.85 },
    { id: 'cafe_tbl_ne', x: CAFETERIA_OCTAGON.cx + 5.4, z: CAFETERIA_OCTAGON.cz - 4.9, r: 1.85 },
    { id: 'cafe_tbl_sw', x: CAFETERIA_OCTAGON.cx - 5.4, z: CAFETERIA_OCTAGON.cz + 4.9, r: 1.85 },
    { id: 'cafe_tbl_se', x: CAFETERIA_OCTAGON.cx + 5.4, z: CAFETERIA_OCTAGON.cz + 4.9, r: 1.85 },
    // Weapons Central Circular Gunner Turret Platform (matching photo!)
    { id: 'weap_turret', x: 73.8, z: 11.2, r: 1.72 },
    // Reactor giant containment cylinder (photo-accurate vertical glowing cyan-tube tower!)
    { id: 'reactor_core', x: 3.55, z: 30.0, r: 1.55 },
    // O2 Botanical Glass Tree Terrarium (centered on North hydroponic ledge!)
    { id: 'o2_tree', x: 67.4, z: 25.05, r: 0.92 }
  ];

  function boxAt(id, col, row, width, depth) {
    const p = tileToWorld(col, row);
    return { id, cx: p.x, cz: p.z, hx: width / 2, hz: depth / 2 };
  }

  const STATIC_BOXES = [
    // Upper & Lower Engine Massive Horizontal Engine Assemblies + SW Fuel Consoles!
    { id: 'ueng_engine', cx: 10.6, cz: 9.7, hx: 4.6, hz: 3.1 },
    { id: 'ueng_console', cx: 7.9, cz: 12.7, hx: 1.8, hz: 1.1 },
    { id: 'leng_engine', cx: 10.6, cz: 51.7, hx: 4.6, hz: 3.1 },
    { id: 'leng_console', cx: 7.9, cz: 54.7, hx: 1.8, hz: 1.1 },

    // MedBay 4 Symmetrical Hospital Beds (2 Left + 2 Right — exact match to reference photo!)
    { id: 'med_bed_nw', cx: 19.15, cz: 21.65, hx: 1.05, hz: 0.62 },
    { id: 'med_bed_sw', cx: 19.15, cz: 24.35, hx: 1.05, hz: 0.62 },
    { id: 'med_bed_ne', cx: 28.85, cz: 21.65, hx: 1.05, hz: 0.62 },
    { id: 'med_bed_se', cx: 28.85, cz: 24.35, hx: 1.05, hz: 0.62 },

    // Security Triple-Monitor CCTV Console + Curved Wooden Desk (tall portrait photo layout!)
    { id: 'sec_cctv', cx: 20.0, cz: 32.5, hx: 1.05, hz: 0.48 },
    { id: 'sec_desk', cx: 21.25, cz: 37.8, hx: 0.72, hz: 1.25 },

    // Electrical Iconic Center Divider Wall + North Breaker/Distributor Banks (exact photo match!)
    { id: 'elec_divider', cx: 25.6, cz: 47.05, hx: 3.6, hz: 0.85 },
    { id: 'elec_north_mid', cx: 28.6, cz: 42.45, hx: 2.35, hz: 0.45 },
    { id: 'elec_north_ne', cx: 33.6, cz: 42.45, hx: 2.1, hz: 0.45 },

    // STORAGE GIANT CENTRAL CONTAINER & CRATE MONUMENT + NW 45° BARREL LINEUP
    boxAt('stor_cont_blue', 22.7, 26.6, 2.1, 2.7),
    boxAt('stor_cont_red', 25.0, 26.3, 2.2, 2.6),
    boxAt('stor_cont_green', 24.0, 27.6, 2.9, 2.6),
    boxAt('stor_crate_left', 21.1, 27.1, 1.15, 1.15),
    boxAt('stor_crate_front', 23.7, 29.2, 1.25, 1.25),
    { id: 'stor_nw_barrels', cx: 39.25, cz: 46.6, hx: 0.9, hz: 1.25 },
    { id: 'stor_nw_crate', cx: 41.05, cz: 44.85, hx: 0.62, hz: 0.62 },

    // Admin large central Map Table + North 3-station computer desk bank (exact photo layout!)
    { id: 'admin_table', cx: 56.0, cz: 37.8, hx: 2.2, hz: 0.96 },
    { id: 'admin_north_desks', cx: 55.9, cz: 32.55, hx: 3.65, hz: 0.55 },

    // Weapons 3 Recessed Pipe Pits bordered by Crimson Safety Handrails (walkway only!)
    { id: 'weap_pit_nw', cx: 68.1, cz: 6.6, hx: 2.1, hz: 4.6 },
    { id: 'weap_pit_sw', cx: 68.8, cz: 18.2, hx: 2.8, hz: 1.8 },
    { id: 'weap_pit_se', cx: 79.3, cz: 16.4, hx: 2.7, hz: 3.6 },

    // O2 South wall 3 pairs of twin oxygen canisters over glowing green hydroponic trough!
    { id: 'o2_tanks', cx: 66.0, cz: 31.35, hx: 3.85, hz: 0.6 },

    // Navigation Main Helm Console + 2 Symmetrical Crew Benches (exact photo layout!)
    { id: 'nav_helm', cx: 85.1, cz: 32.0, hx: 0.72, hz: 1.45 },
    { id: 'nav_bench_n', cx: 79.8, cz: 29.5, hx: 0.95, hz: 0.38 },
    { id: 'nav_bench_s', cx: 79.8, cz: 34.5, hx: 0.95, hz: 0.38 },

    // Shields 3 Sunken Golden-Circuit Pits bordered by Crimson Handrails (walkway only!)
    { id: 'shields_pit_nw', cx: 70.0, cz: 46.9, hx: 2.0, hz: 2.9 },
    { id: 'shields_pit_sw', cx: 70.1, cz: 54.7, hx: 2.1, hz: 1.1 },
    { id: 'shields_pit_e', cx: 79.8, cz: 51.9, hx: 2.2, hz: 5.7 },

    // Comms North radio table & audio/reel-to-reel racks + West/East desks + South curved console!
    { id: 'comms_radio_tbl', cx: 67.3, cz: 60.55, hx: 1.05, hz: 0.48 },
    { id: 'comms_racks', cx: 70.3, cz: 60.55, hx: 1.55, hz: 0.5 },
    { id: 'comms_desk_w', cx: 60.45, cz: 62.9, hx: 0.45, hz: 0.85 },
    { id: 'comms_desk_e', cx: 71.55, cz: 62.9, hx: 0.45, hz: 0.85 },
    { id: 'comms_desk', cx: 66.0, cz: 65.4, hx: 1.75, hz: 0.52 }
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
      const prevTile = worldToTile(prevX, prevZ);
      const prevInDoor = isBlockedByLockedDoor(prevTile.col, prevTile.row, lockedDoors);
      if (prevInDoor) {
        const roomId = DOOR_TILE_LOOKUP[`${prevTile.col},${prevTile.row}`];
        const ej = ejectFromDoor(prevX, prevZ, roomId, radius);
        prevX = ej.x;
        prevZ = ej.z;
      }

      const totalDist = Math.hypot(x - prevX, z - prevZ);
      const steps = Math.max(1, Math.min(12, Math.ceil(totalDist / 0.18)));
      let cx = prevX;
      let cz = prevZ;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const stepX = prevX + (x - prevX) * t;
        const stepZ = prevZ + (z - prevZ) * t;
        const res = resolvePoint(stepX, stepZ, radius, lockedDoors);
        const tile = worldToTile(res.x, res.z);
        if (
          isWall(tile.col, tile.row) ||
          isBlockedByLockedDoor(tile.col, tile.row, lockedDoors) ||
          isOutsideAnyRoomShape(res.x, res.z)
        ) {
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

    const oct = CAFETERIA_OCTAGON;
    const octMaxSum = oct.diagLimit - radius * Math.SQRT2;
    const med = MEDBAY_SHAPE;
    const medSeMax = med.seDiagLimit - radius * Math.SQRT2;
    const medSwMax = med.swBevelLimit - radius * Math.SQRT2;
    const weap = WEAPONS_SHAPE;
    const weapNeMax = weap.neDiagLimit - radius * Math.SQRT2;
    const weapSwMax = weap.swBevelLimit - radius * Math.SQRT2;
    const stor = STORAGE_SHAPE;
    const storNwMin = stor.nwSumLimit + radius * Math.SQRT2;
    const storSwMax = stor.swDiffLimit - radius * Math.SQRT2;
    const adm = ADMIN_SHAPE;
    const admSeMax = adm.seSumLimit - radius * Math.SQRT2;
    const shd = SHIELDS_SHAPE;
    const shdNwMin = shd.nwSumLimit + radius * Math.SQRT2;
    const shdSeMax = shd.seSumLimit - radius * Math.SQRT2;
    const ueng = UPPER_ENGINE_SHAPE;
    const uengNwMin = ueng.nwSumLimit + radius * Math.SQRT2;
    const leng = LOWER_ENGINE_SHAPE;
    const lengSwMax = leng.swDiffLimit - radius * Math.SQRT2;
    const elec = ELECTRICAL_SHAPE;
    const elecNeMax = elec.neSumLimit - radius * Math.SQRT2;
    const elecSeMax = elec.seSumLimit - radius * Math.SQRT2;
    const sec = SECURITY_SHAPE;
    const secNwMin = sec.nwSumLimit + radius * Math.SQRT2;
    const secNeMax = sec.neDiffLimit - radius * Math.SQRT2;
    const nav = NAVIGATION_SHAPE;
    const navNeMax = nav.neDiffLimit - radius * Math.SQRT2;
    const navSeMax = nav.seSumLimit - radius * Math.SQRT2;
    const com = COMMS_SHAPE;
    const comSwMax = com.swDiffLimit - radius * Math.SQRT2;
    const comSeMax = com.seSumLimit - radius * Math.SQRT2;
    const rct = REACTOR_SHAPE;
    const rctNwMin = rct.nwSumLimit + radius * Math.SQRT2;
    const rctSwMax = rct.swDiffLimit - radius * Math.SQRT2;
    const o2s = O2_SHAPE;
    const o2NwMin = o2s.nwSumLimit + radius * Math.SQRT2;

    for (let pass = 0; pass < 4; pass++) {
      // 1. Cafeteria central Emergency Booth Table (incl. curved benches!)
      {
        const tdx = nx - EMERGENCY_BUTTON.x;
        const tdz = nz - EMERGENCY_BUTTON.z;
        const tableR = 1.9 + radius;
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

      // 4. Cafeteria 45-degree Regular Octagon Diagonal Walls (smooth sliding along 45° corners!)
      if (
        nx >= oct.cx - oct.apothem &&
        nx <= oct.cx + oct.apothem &&
        nz >= oct.cz - oct.apothem &&
        nz <= oct.cz + oct.apothem
      ) {
        const dx = nx - oct.cx;
        const dz = nz - oct.cz;
        const sum = Math.abs(dx) + Math.abs(dz);
        if (sum > octMaxSum) {
          const excess = (sum - octMaxSum) * 0.5;
          nx -= Math.sign(dx || 1) * excess;
          nz -= Math.sign(dz || 1) * excess;
        }
      }

      // 4b. MedBay SE 45° Console Diagonal Wall & SW 45° Corner Bevel Wall
      if (nx >= med.xMin && nx <= med.xMaxAlcove && nz >= med.zMin && nz <= med.zMax) {
        if (nz >= med.zSplit - 0.5 && nx - nz > medSeMax) {
          const excess = ((nx - nz) - medSeMax) * 0.5;
          nx -= excess;
          nz += excess;
        }
        if (nz - nx > medSwMax) {
          const excess = ((nz - nx) - medSwMax) * 0.5;
          nx += excess;
          nz -= excess;
        }
      }

      // 4c. Weapons NE 45° Panoramic Glass Window & SW 45° Corner Bevel Wall
      if (nx >= weap.xMin && nx <= weap.xMax && nz >= weap.zMin && nz <= weap.zMax) {
        if (nx - nz > weapNeMax) {
          const excess = ((nx - nz) - weapNeMax) * 0.5;
          nx -= excess;
          nz += excess;
        }
        if (nz - nx > weapSwMax) {
          const excess = ((nz - nx) - weapSwMax) * 0.5;
          nx += excess;
          nz -= excess;
        }
      }

      // 4d. Storage NW 45° Barrel Corner Wall & SW 45° Hull Slope Wall
      if (nx >= stor.xMin && nx <= stor.xMax && nz >= stor.zMin && nz <= stor.zMax) {
        if (nx + nz < storNwMin) {
          const excess = (storNwMin - (nx + nz)) * 0.5;
          nx += excess;
          nz += excess;
        }
        if (nz - nx > storSwMax) {
          const excess = ((nz - nx) - storSwMax) * 0.5;
          nx += excess;
          nz -= excess;
        }
      }

      // 4e. Admin SE 45° Corner Bevel Wall
      if (nx >= adm.xMin && nx <= adm.xMax && nz >= adm.zMin && nz <= adm.zMax) {
        if (nx + nz > admSeMax) {
          const excess = ((nx + nz) - admSeMax) * 0.5;
          nx -= excess;
          nz -= excess;
        }
      }

      // 4f. Shields NW 45° Light-Pylon Wall & SE 45° Hull Slope Wall
      if (nx >= shd.xMin && nx <= shd.xMax && nz >= shd.zMin && nz <= shd.zMax) {
        if (nx + nz < shdNwMin) {
          const excess = (shdNwMin - (nx + nz)) * 0.5;
          nx += excess;
          nz += excess;
        }
        if (nx + nz > shdSeMax) {
          const excess = ((nx + nz) - shdSeMax) * 0.5;
          nx -= excess;
          nz -= excess;
        }
      }

      // 4g. Upper Engine NW 45° Hull Wall & Lower Engine SW 45° Hull Wall
      if (nx >= ueng.xMin && nx <= ueng.xMax && nz >= ueng.zMin && nz <= ueng.zMax) {
        if (nx + nz < uengNwMin) {
          const excess = (uengNwMin - (nx + nz)) * 0.5;
          nx += excess;
          nz += excess;
        }
      }
      if (nx >= leng.xMin && nx <= leng.xMax && nz >= leng.zMin && nz <= leng.zMax) {
        if (nz - nx > lengSwMax) {
          const excess = ((nz - nx) - lengSwMax) * 0.5;
          nx += excess;
          nz -= excess;
        }
      }

      // 4h. Electrical Stepped East Wall + NE & SE 45° Diagonal Cuts
      if (nx >= elec.xMin && nx <= elec.xMaxTop && nz >= elec.zMin && nz <= elec.zMax) {
        if (nz < elec.zStepTop && nx + nz > elecNeMax) {
          const excess = ((nx + nz) - elecNeMax) * 0.5;
          nx -= excess;
          nz -= excess;
        }
        if (nz >= elec.zStepTop && nx > elec.xMaxMid - radius) {
          nx = elec.xMaxMid - radius;
        }
        if (nz >= elec.zStepBot && nx + nz > elecSeMax) {
          const excess = ((nx + nz) - elecSeMax) * 0.5;
          nx -= excess;
          nz -= excess;
        }
      }

      // 4i. Security Symmetrical NW & NE 45° Corner Walls
      if (nx >= sec.xMin && nx <= sec.xMax && nz >= sec.zMin && nz <= sec.zMax) {
        if (nx + nz < secNwMin) {
          const excess = (secNwMin - (nx + nz)) * 0.5;
          nx += excess;
          nz += excess;
        }
        if (nx - nz > secNeMax) {
          const excess = ((nx - nz) - secNeMax) * 0.5;
          nx -= excess;
          nz += excess;
        }
      }

      // 4j. Navigation NE & SE 45° Panoramic Cockpit Glass Walls
      if (nx >= nav.xMin && nx <= nav.xMax && nz >= nav.zMin && nz <= nav.zMax) {
        if (nx - nz > navNeMax) {
          const excess = ((nx - nz) - navNeMax) * 0.5;
          nx -= excess;
          nz += excess;
        }
        if (nx + nz > navSeMax) {
          const excess = ((nx + nz) - navSeMax) * 0.5;
          nx -= excess;
          nz -= excess;
        }
      }

      // 4k. Communications Symmetrical SW & SE 45° Corner Bevel Walls
      if (nx >= com.xMin && nx <= com.xMax && nz >= com.zMin && nz <= com.zMax) {
        if (nz - nx > comSwMax) {
          const excess = ((nz - nx) - comSwMax) * 0.5;
          nx += excess;
          nz -= excess;
        }
        if (nx + nz > comSeMax) {
          const excess = ((nx + nz) - comSeMax) * 0.5;
          nx -= excess;
          nz -= excess;
        }
      }

      // 4l. Reactor Symmetrical NW & SW 45° Hull Slope Walls
      if (nx >= rct.xMin && nx <= rct.xMax && nz >= rct.zMin && nz <= rct.zMax) {
        if (nx + nz < rctNwMin) {
          const excess = (rctNwMin - (nx + nz)) * 0.5;
          nx += excess;
          nz += excess;
        }
        if (nz - nx > rctSwMax) {
          const excess = ((nz - nx) - rctSwMax) * 0.5;
          nx += excess;
          nz -= excess;
        }
      }

      // 4m. O2 NW 45° Fan & Leaf-Filter Wall
      if (nx >= o2s.xMin && nx <= o2s.xMax && nz >= o2s.zMin && nz <= o2s.zMax) {
        if (nx + nz < o2NwMin) {
          const excess = (o2NwMin - (nx + nz)) * 0.5;
          nx += excess;
          nz += excess;
        }
      }

      // 5. Solid Grid Walls ('#' & 'G') & Locked Blast Doors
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
    const steps = Math.max(1, Math.ceil(dist / 0.5));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const { col, row } = worldToTile(px, pz);
      if (
        isWall(col, row) ||
        isBlockedByLockedDoor(col, row, lockedDoors) ||
        isOutsideAnyRoomShape(px, pz)
      ) {
        return false;
      }
    }
    return true;
  }

  /**
   * Fine 1.0m Sub-Tile Furniture-Aware Pathfinding!
   * Routes cleanly around Cafeteria's central table, all 4 booth tables, Storage containers,
   * Electrical's center divider wall, diagonal hull walls & locked doors so AI NEVER gets stuck!
   */
  function findPath(fromX, fromZ, toX, toZ, lockedDoors = null) {
    const CELL = 1.0; // 1.0m sub-tile resolution (88 x 68 grid!)
    const W = COLS * 2;
    const H = ROWS * 2;

    const isCellWalkable = (gx, gz) => {
      if (gx < 2 || gx >= W - 2 || gz < 2 || gz >= H - 2) return false;
      const wx = (gx + 0.5) * CELL;
      const wz = (gz + 0.5) * CELL;
      const col = Math.floor(wx / TILE_SIZE);
      const row = Math.floor(wz / TILE_SIZE);
      if (isWall(col, row) || isBlockedByLockedDoor(col, row, lockedDoors)) return false;
      if (isOutsideAnyRoomShape(wx, wz)) return false;
      if (isBlockedByFurniture(wx, wz, 0.28)) return false;
      return true;
    };

    const snapNearestWalkable = (wx, wz) => {
      const sx = Math.floor(wx / CELL);
      const sz = Math.floor(wz / CELL);
      if (isCellWalkable(sx, sz)) return { gx: sx, gz: sz };
      for (let rad = 1; rad <= 4; rad++) {
        let best = null;
        let bestD = Infinity;
        for (let dz = -rad; dz <= rad; dz++) {
          for (let dx = -rad; dx <= rad; dx++) {
            if (Math.abs(dx) !== rad && Math.abs(dz) !== rad) continue;
            const nx = sx + dx;
            const nz = sz + dz;
            if (!isCellWalkable(nx, nz)) continue;
            const d = Math.hypot((nx + 0.5) * CELL - wx, (nz + 0.5) * CELL - wz);
            if (d < bestD) {
              bestD = d;
              best = { gx: nx, gz: nz };
            }
          }
        }
        if (best) return best;
      }
      return null;
    };

    const start = snapNearestWalkable(fromX, fromZ);
    const goal = snapNearestWalkable(toX, toZ);
    if (!start || !goal) return [];
    if (start.gx === goal.gx && start.gz === goal.gz) {
      return [{ x: (goal.gx + 0.5) * CELL, z: (goal.gz + 0.5) * CELL }];
    }

    const totalCells = W * H;
    const visited = new Uint8Array(totalCells);
    const parent = new Int32Array(totalCells);
    parent.fill(-1);

    const startIdx = start.gz * W + start.gx;
    const goalIdx = goal.gz * W + goal.gx;
    const queue = new Int32Array(totalCells);
    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = startIdx;
    visited[startIdx] = 1;

    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1]
    ];

    let found = false;
    while (qHead < qTail) {
      const curIdx = queue[qHead++];
      if (curIdx === goalIdx) {
        found = true;
        break;
      }
      const cx = curIdx % W;
      const cz = (curIdx - cx) / W;

      for (let i = 0; i < dirs.length; i++) {
        const dx = dirs[i][0];
        const dz = dirs[i][1];
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 2 || nx >= W - 2 || nz < 2 || nz >= H - 2) continue;
        const nIdx = nz * W + nx;
        if (visited[nIdx]) continue;
        if (!isCellWalkable(nx, nz)) continue;
        // Prevent diagonal corner cutting through walls/furniture!
        if (dx !== 0 && dz !== 0) {
          if (!isCellWalkable(cx + dx, cz) || !isCellWalkable(cx, cz + dz)) continue;
        }
        visited[nIdx] = 1;
        parent[nIdx] = curIdx;
        queue[qTail++] = nIdx;
      }
    }

    if (!found) return [];

    const raw = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
      const cx = cur % W;
      const cz = (cur - cx) / W;
      raw.push({ x: (cx + 0.5) * CELL, z: (cz + 0.5) * CELL });
      cur = parent[cur];
    }
    raw.reverse();

    // Smooth redundant collinear waypoints while keeping corners tight & safe
    if (raw.length <= 2) return raw;
    const smoothed = [];
    let prevDx = null;
    let prevDz = null;
    for (let i = 0; i < raw.length; i++) {
      const p = raw[i];
      if (i < raw.length - 1) {
        const next = raw[i + 1];
        const dx = Math.sign(next.x - p.x);
        const dz = Math.sign(next.z - p.z);
        if (dx === prevDx && dz === prevDz) continue;
        prevDx = dx;
        prevDz = dz;
      }
      smoothed.push(p);
    }
    return smoothed;
  }

  return {
    TILE_SIZE,
    WALL_HEIGHT,
    PLAYER_RADIUS,
    EYE_HEIGHT,
    GRID,
    ROWS,
    COLS,
    CAFETERIA_OCTAGON,
    MEDBAY_SHAPE,
    WEAPONS_SHAPE,
    STORAGE_SHAPE,
    ADMIN_SHAPE,
    SHIELDS_SHAPE,
    UPPER_ENGINE_SHAPE,
    LOWER_ENGINE_SHAPE,
    ELECTRICAL_SHAPE,
    SECURITY_SHAPE,
    NAVIGATION_SHAPE,
    COMMS_SHAPE,
    REACTOR_SHAPE,
    O2_SHAPE,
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
    isOutsideCafeteriaOctagon,
    isOutsideMedBayShape,
    isOutsideWeaponsShape,
    isOutsideStorageShape,
    isOutsideAdminShape,
    isOutsideShieldsShape,
    isOutsideEngineShapes,
    isOutsideElectricalShape,
    isOutsideSecurityShape,
    isOutsideNavigationShape,
    isOutsideCommsShape,
    isOutsideReactorShape,
    isOutsideO2Shape,
    isOutsideAnyRoomShape,
    isBlockedByFurniture,
    ejectFromDoor,
    getTileCode,
    getRoomAtWorld,
    resolveCollision,
    hasLineOfSight,
    findPath
  };
}));
