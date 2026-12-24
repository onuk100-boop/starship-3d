import * as THREE from '/vendor/three/three.module.min.js';

/**
 * STARSHIP 3D - Authentic 44x34 "The Skeld" 14-Room Furniture, Machinery, Space Windows & Animations
 * - True 45-degree Regular Octagon Cafeteria with Teal/Pink two-tone walls, 5 Blue Curved-Bench Booth Tables,
 *   pizza slice, lunch box, trays, cups, NE menu board, wiring box & wall trash chute!
 * - Every solid prop's exact (x, z) matches MAP.STATIC_CIRCLES & MAP.STATIC_BOXES so visuals & collision are 1:1!
 */
export function buildSkeldDetails(scene, MAP) {
  const T = MAP.TILE_SIZE;
  const H = MAP.WALL_HEIGHT;
  const tw = (c, r) => MAP.tileToWorld(c, r);
  const getCircle = (id) => MAP.STATIC_CIRCLES.find(c => c.id === id);
  const getBox = (id) => MAP.STATIC_BOXES.find(b => b.id === id);

  const animated = {
    engineRings: [],
    reactorCore: null,
    reactorRings: [],
    shieldHexes: [],
    blinkLeds: [],
    adminHolo: null,
    weaponsHolo: null,
    tapeReels: [],
    o2Fans: []
  };

  // ================= SHARED MATERIALS =================
  const matDarkSteel = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
  const matMidSteel = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.55, roughness: 0.38 });
  const matLightSteel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.32 });
  const matTrimDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.5 });
  const matWoodCrate = new THREE.MeshStandardMaterial({ color: 0x926239, metalness: 0.08, roughness: 0.78 });
  const matCrateBand = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const matFuelRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.25, roughness: 0.4 });
  const matWhiteSheet = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
  const matMedCyan = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.45 });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.1,
    metalness: 0.2,
    transparent: true,
    opacity: 0.34
  });
  const matLeather = new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.75 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.25 });
  const matGlowCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const matGlowGreen = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const matGlowAmber = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const matGlowRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // ================= PROCEDURAL SCREEN & WINDOW TEXTURES =================
  function createSpaceWindowTexture(withPlanet = false, withCrosshair = false) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.55, '#0b1437');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const neb = ctx.createRadialGradient(360, 120, 10, 360, 120, 140);
    neb.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    neb.addColorStop(0.6, 'rgba(168, 85, 247, 0.12)');
    neb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 120; i++) {
      const sx = Math.random() * 512;
      const sy = Math.random() * 256;
      const r = Math.random() * 1.9 + 0.5;
      ctx.fillStyle = i % 7 === 0 ? '#93c5fd' : (i % 11 === 0 ? '#fde68a' : '#ffffff');
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (withPlanet) {
      const pg = ctx.createRadialGradient(335, 115, 12, 355, 130, 56);
      pg.addColorStop(0, '#60a5fa');
      pg.addColorStop(0.55, '#1d4ed8');
      pg.addColorStop(1, '#0f172a');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(350, 126, 48, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(350, 126, 86, 18, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (withCrosshair) {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(256, 128, 52, 0, Math.PI * 2);
      ctx.moveTo(185, 128); ctx.lineTo(327, 128);
      ctx.moveTo(256, 58); ctx.lineTo(256, 198);
      ctx.stroke();
      ctx.fillStyle = 'rgba(74, 222, 128, 0.85)';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('TARGET LOCK: ASTEROID FIELD', 18, 28);
    }

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 14;
    ctx.strokeRect(4, 4, 504, 248);
    return new THREE.CanvasTexture(c);
  }

  function createMonitorTexture(mode) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#04121f';
    ctx.fillRect(0, 0, 256, 160);

    if (mode === 'cctv') {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 252, 156);
      ctx.beginPath();
      ctx.moveTo(128, 0); ctx.lineTo(128, 160);
      ctx.moveTo(0, 80); ctx.lineTo(256, 80);
      ctx.stroke();
      const labels = [['CAM 1', 10, 20], ['CAM 2', 138, 20], ['CAM 3', 10, 100], ['CAM 4', 138, 100]];
      ctx.font = 'bold 13px monospace';
      labels.forEach(([t, x, y]) => {
        ctx.fillStyle = '#0f2942';
        ctx.fillRect(x - 4, y - 14, 112, 64);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(t, x + 2, y + 2);
        ctx.fillStyle = '#ef4444';
        ctx.fillText('● REC', x + 60, y + 2);
      });
    } else if (mode === 'comms') {
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 4) {
        const y = 80 + Math.sin(x * 0.08) * 34 + Math.cos(x * 0.19) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#86efac';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('SIGNAL: 98.4 MHz', 14, 24);
    } else if (mode === 'admin') {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, 20, 220, 120);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
      ctx.fillRect(92, 28, 72, 34);
      ctx.fillRect(30, 32, 46, 86);
      ctx.fillRect(182, 32, 46, 86);
      ctx.fillRect(96, 88, 64, 42);
      ctx.fillStyle = '#facc15';
      [[120, 45], [52, 74], [202, 72], [128, 108]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      });
    } else if (mode === 'med') {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 90); ctx.lineTo(60, 90); ctx.lineTo(75, 45); ctx.lineTo(92, 125);
      ctx.lineTo(108, 72); ctx.lineTo(122, 90); ctx.lineTo(180, 90); ctx.lineTo(195, 42);
      ctx.lineTo(212, 120); ctx.lineTo(228, 90); ctx.lineTo(256, 90);
      ctx.stroke();
      ctx.fillStyle = '#6ee7b7';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('BPM: 72  O2: 99%', 14, 24);
    } else {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      [28, 52, 72].forEach(r => {
        ctx.beginPath(); ctx.arc(128, 84, r, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(154, 62, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('COURSE: SKELD-01', 12, 20);
    }
    return new THREE.CanvasTexture(c);
  }

  const texSpace = createSpaceWindowTexture(false, false);
  const texSpacePlanet = createSpaceWindowTexture(true, false);
  const texSpaceWeapons = createSpaceWindowTexture(false, true);

  // Seamless transparent moving star layers for realistic parallax motion through space!
  function createMovingStarLayer(count, sizeMin, sizeMax) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 256);
    for (let i = 0; i < count; i++) {
      const sx = Math.random() * 512;
      const sy = Math.random() * 256;
      const r = sizeMin + Math.random() * (sizeMax - sizeMin);
      ctx.fillStyle = i % 6 === 0 ? '#93c5fd' : (i % 10 === 0 ? '#fde68a' : '#ffffff');
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  const texStarsSlow = createMovingStarLayer(85, 0.8, 1.8);
  const texStarsFast = createMovingStarLayer(45, 1.4, 2.7);
  const matStarsSlow = new THREE.MeshBasicMaterial({ map: texStarsSlow, transparent: true, depthWrite: false });
  const matStarsFast = new THREE.MeshBasicMaterial({ map: texStarsFast, transparent: true, depthWrite: false });

  const texMonCctv = createMonitorTexture('cctv');
  const texMonComms = createMonitorTexture('comms');
  const texMonAdmin = createMonitorTexture('admin');
  const texMonMed = createMonitorTexture('med');
  const texMonNav = createMonitorTexture('nav');

  function addSpaceWindow(x, y, z, w, h, rotY, tex = texSpace) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, h + 0.35, 0.16), matDarkSteel));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    pane.position.z = 0.09;
    g.add(pane);
    // Parallax moving stars layer 1 (far) & layer 2 (near)
    const s1 = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, h - 0.12), matStarsSlow);
    s1.position.z = 0.105;
    g.add(s1);
    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, h - 0.12), matStarsFast);
    s2.position.z = 0.12;
    g.add(s2);
    scene.add(g);
  }

  function addChair(x, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 10), matDarkSteel);
    base.position.y = 0.04;
    g.add(base);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.44, 8), matLightSteel);
    stem.position.y = 0.27;
    g.add(stem);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.48), matLeather);
    seat.position.y = 0.52;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.09), matLeather);
    back.position.set(0, 0.84, -0.2);
    g.add(back);
    scene.add(g);
  }

  function addFuelCan(x, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.24), matFuelRed);
    body.position.y = 0.26;
    g.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), matGold);
    cap.position.set(0.09, 0.56, 0);
    g.add(cap);
    scene.add(g);
  }

  // ================= 1. CAFETERIA (식당 — Regular Octagon Walls + 4 Blue Curved-Bench Booth Tables + Props!) =================
  {
    const oct = MAP.CAFETERIA_OCTAGON;

    // Two-tone Teal-Blue upper + Dusty Rose-Pink lower Cafeteria Wall Texture (photo match!)
    function createCafeWallTexture(repeatX = 1) {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');

      // Dark ceiling cornice
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(0, 0, 512, 34);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 34, 512, 10);

      // Upper calm teal-blue bulkhead band
      const upperGrad = ctx.createLinearGradient(0, 44, 0, 326);
      upperGrad.addColorStop(0, '#6294ab');
      upperGrad.addColorStop(1, '#55849a');
      ctx.fillStyle = upperGrad;
      ctx.fillRect(0, 44, 512, 282);

      // Subtle architectural panel lines
      ctx.strokeStyle = 'rgba(26, 48, 62, 0.25)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(256, 44); ctx.lineTo(256, 326);
      ctx.stroke();

      // Mid trim divider
      ctx.fillStyle = '#243442';
      ctx.fillRect(0, 326, 512, 14);

      // Lower dusty coral-pink wainscot stripe (signature Cafeteria look!)
      ctx.fillStyle = '#ae637c';
      ctx.fillRect(0, 340, 512, 126);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
      ctx.fillRect(0, 434, 512, 32);

      // Dark floor baseboard
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 466, 512, 46);

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(repeatX, 1);
      return tex;
    }

    const matCafeWallDiag = new THREE.MeshStandardMaterial({ map: createCafeWallTexture(3), roughness: 0.55, metalness: 0.12 });
    const matCafeWallSide = new THREE.MeshStandardMaterial({ map: createCafeWallTexture(1), roughness: 0.55, metalness: 0.12 });
    const matCafeBack = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

    // 1a. Four TRUE 45-degree Diagonal Octagon Walls (NW, NE, SW, SE — each ~10.0m long!)
    // Inner faces sit at exact mathematical |x - cx| + |z - cz| = 17.0m!
    const diagWallLen = 10.18;
    const diagThick = 0.28;
    const diagDefs = [
      { id: 'NW', mx: oct.cx - 8.5, mz: oct.cz - 8.5, nx: 0.7071, nz: 0.7071, rotY: Math.PI / 4 },
      { id: 'NE', mx: oct.cx + 8.5, mz: oct.cz - 8.5, nx: -0.7071, nz: 0.7071, rotY: -Math.PI / 4 },
      { id: 'SW', mx: oct.cx - 8.5, mz: oct.cz + 8.5, nx: 0.7071, nz: -0.7071, rotY: 3 * Math.PI / 4 },
      { id: 'SE', mx: oct.cx + 8.5, mz: oct.cz + 8.5, nx: -0.7071, nz: -0.7071, rotY: -3 * Math.PI / 4 }
    ];
    for (const d of diagDefs) {
      // Shift center outward by diagThick/2 along (-nx, -nz) so inner +Z face is at exact diagLimit!
      const wallMesh = new THREE.Mesh(
        new THREE.BoxGeometry(diagWallLen, H, diagThick),
        [matCafeBack, matCafeBack, matCafeBack, matCafeBack, matCafeWallDiag, matCafeBack]
      );
      wallMesh.position.set(d.mx - d.nx * (diagThick / 2), H / 2, d.mz - d.nz * (diagThick / 2));
      wallMesh.rotation.y = d.rotY;
      scene.add(wallMesh);
    }

    // 1b. Cardinal Inner Wall Liners (Teal-Blue + Dusty-Pink matching diagonal walls, leaving West/East/South exits open!)
    const addLiner = (x, z, len, rotY) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), matCafeWallSide);
      p.position.set(x, H / 2, z);
      p.rotation.y = rotY;
      scene.add(p);
    };
    // West wall (x = 32.03, z = 9..12 & 16..19)
    addLiner(oct.cx - oct.apothem + 0.03, oct.cz - 3.5, 3.06, Math.PI / 2);
    addLiner(oct.cx - oct.apothem + 0.03, oct.cz + 3.5, 3.06, Math.PI / 2);
    // East wall (x = 55.97, z = 9..12 & 16..19)
    addLiner(oct.cx + oct.apothem - 0.03, oct.cz - 3.5, 3.06, -Math.PI / 2);
    addLiner(oct.cx + oct.apothem - 0.03, oct.cz + 3.5, 3.06, -Math.PI / 2);
    // South wall (z = 25.97, x = 39..42 & 46..49)
    addLiner(oct.cx - 3.5, oct.cz + oct.apothem - 0.03, 3.06, Math.PI);
    addLiner(oct.cx + 3.5, oct.cz + oct.apothem - 0.03, 3.06, Math.PI);

    // 1c. NW 45° Diagonal Wall Detail: Small Framed Wall Panel (visible on left angled wall in photo!)
    {
      const nwGroup = new THREE.Group();
      nwGroup.position.set(oct.cx - 8.5, 0, oct.cz - 8.5);
      nwGroup.rotation.y = Math.PI / 4;
      const boxFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.1), matDarkSteel);
      boxFrame.position.set(0, 1.9, 0.05);
      nwGroup.add(boxFrame);
      const innerPanel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.12), matMidSteel);
      innerPanel.position.set(0, 1.9, 0.055);
      nwGroup.add(innerPanel);
      scene.add(nwGroup);
    }

    // 1d. NE 45° Diagonal Wall Details: Menu/Schedule Board + Wiring Panel + Wall Trash Chute & Lever (exact photo match!)
    {
      const neGroup = new THREE.Group();
      neGroup.position.set(oct.cx + 8.5, 0, oct.cz - 8.5);
      neGroup.rotation.y = -Math.PI / 4;

      // White Cafeteria Menu / Notice Board
      const mc = document.createElement('canvas');
      mc.width = 256; mc.height = 128;
      const mctx = mc.getContext('2d');
      mctx.fillStyle = '#dbe4ec';
      mctx.fillRect(0, 0, 256, 128);
      mctx.strokeStyle = '#334155';
      mctx.lineWidth = 10;
      mctx.strokeRect(5, 5, 246, 118);
      mctx.fillStyle = '#475569';
      mctx.fillRect(16, 16, 224, 20);
      mctx.fillStyle = '#64748b';
      for (let i = 0; i < 4; i++) {
        mctx.fillRect(20, 48 + i * 16, 94, 8);
        mctx.fillRect(136, 48 + i * 16, 94, 8);
      }
      const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.18, 0.09), matDarkSteel);
      boardFrame.position.set(-2.0, 2.02, 0.05);
      neGroup.add(boardFrame);
      const boardFace = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 1.04),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(mc) })
      );
      boardFace.position.set(-2.0, 2.02, 0.105);
      neGroup.add(boardFace);

      // Small Dark Wiring Panel right next to Menu Board
      const wireBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.84, 0.12), matDarkSteel);
      wireBox.position.set(0.15, 1.88, 0.06);
      neGroup.add(wireBox);
      [0xef4444, 0x3b82f6, 0xfacc15, 0xec4899].forEach((col, i) => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.03), new THREE.MeshBasicMaterial({ color: col }));
        w.position.set(0.15, 1.66 + i * 0.14, 0.125);
        neGroup.add(w);
      });

      // Wall-mounted Trash Chute & Lever further down the NE diagonal wall
      const chuteFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.25, 0.14), matMidSteel);
      chuteFrame.position.set(2.25, 1.48, 0.07);
      neGroup.add(chuteFrame);
      const chuteHole = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.16), matTrimDark);
      chuteHole.position.set(2.25, 1.4, 0.08);
      neGroup.add(chuteHole);

      const leverBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.14), matDarkSteel);
      leverBox.position.set(3.25, 1.58, 0.07);
      neGroup.add(leverBox);
      const leverHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), matLightSteel);
      leverHandle.position.set(3.25, 1.65, 0.22);
      leverHandle.rotation.x = 0.65;
      neGroup.add(leverHandle);
      const leverKnob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), matFuelRed);
      leverKnob.position.set(3.25, 1.78, 0.32);
      neGroup.add(leverKnob);

      scene.add(neGroup);
    }

    // 1e. 4 Outer Iconic Blue Round Cafeteria Booth Tables (curved 4-segment benches + exact photo food/cups!)
    const matBlueTop = new THREE.MeshStandardMaterial({ color: 0x477da3, roughness: 0.38, metalness: 0.18 });
    const matBlueSide = new THREE.MeshStandardMaterial({ color: 0x2f5a79, roughness: 0.45, metalness: 0.28 });
    const matBlueBench = new THREE.MeshStandardMaterial({ color: 0x457ba1, roughness: 0.46, metalness: 0.18 });
    const matBlueDark = new THREE.MeshStandardMaterial({ color: 0x1e3447, roughness: 0.52, metalness: 0.32 });
    const matTrayCream = new THREE.MeshStandardMaterial({ color: 0xe6dec8, roughness: 0.65 });
    const matCupBody = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35 });
    const matCupLid = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4 });
    const matPizzaCheese = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
    const matPizzaCrust = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 });
    const matLunchBox = new THREE.MeshStandardMaterial({ color: 0xd6c7a9, roughness: 0.7 });

    const addTray = (parent, x, z, rotY = 0) => {
      const tg = new THREE.Group();
      tg.position.set(x, 0.99, z);
      tg.rotation.y = rotY;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.34), matDarkSteel);
      tg.add(base);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.036, 0.28), matTrayCream);
      inner.position.y = 0.005;
      tg.add(inner);
      parent.add(tg);
    };

    const addSodaCup = (parent, x, z) => {
      const cg = new THREE.Group();
      cg.position.set(x, 0.99, z);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.19, 10), matCupBody);
      body.position.y = 0.095;
      cg.add(body);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.025, 10), matCupLid);
      lid.position.y = 0.195;
      cg.add(lid);
      parent.add(cg);
    };

    const addPizzaSlice = (parent, x, z, rotY = 0.5) => {
      const pg = new THREE.Group();
      pg.position.set(x, 0.995, z);
      pg.rotation.y = rotY;
      const tri = new THREE.Shape();
      tri.moveTo(0, 0.22);
      tri.lineTo(-0.14, -0.16);
      tri.lineTo(0.14, -0.16);
      tri.closePath();
      const sliceGeo = new THREE.ExtrudeGeometry(tri, { depth: 0.035, bevelEnabled: false });
      sliceGeo.rotateX(Math.PI / 2);
      const slice = new THREE.Mesh(sliceGeo, matPizzaCheese);
      slice.position.y = 0.035;
      pg.add(slice);
      const crust = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.05, 0.06), matPizzaCrust);
      crust.position.set(0, 0.025, -0.17);
      pg.add(crust);
      [[0, 0.03], [-0.05, -0.06], [0.05, -0.08]].forEach(([px, pz]) => {
        const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 8), matFuelRed);
        pep.position.set(px, 0.042, pz);
        pg.add(pep);
      });
      parent.add(pg);
    };

    const addLunchBox = (parent, x, z, rotY = -0.35) => {
      const lg = new THREE.Group();
      lg.position.set(x, 0.99, z);
      lg.rotation.y = rotY;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.34), matLunchBox);
      box.position.y = 0.11;
      lg.add(box);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.36), matTrayCream);
      flap.position.y = 0.23;
      lg.add(flap);
      parent.add(lg);
    };

    ['cafe_tbl_nw', 'cafe_tbl_ne', 'cafe_tbl_sw', 'cafe_tbl_se'].forEach((id) => {
      const c = getCircle(id);
      if (!c) return;
      const g = new THREE.Group();
      g.position.set(c.x, 0, c.z);

      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.64, 0.86, 16), matBlueDark);
      ped.position.y = 0.43;
      g.add(ped);

      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(1.16, 1.14, 0.12, 26),
        [matBlueSide, matBlueTop, matBlueDark]
      );
      top.position.y = 0.92;
      g.add(top);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.035, 8, 28), matBlueDark);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.95;
      g.add(rim);

      // 4 Curved Segmented Blue Booth Benches around every table (exact match to photo!)
      for (let s = 0; s < 4; s++) {
        const startAng = s * (Math.PI / 2) + 0.12;
        const arcLen = Math.PI / 2 - 0.24;
        const shape = new THREE.Shape();
        shape.absarc(0, 0, 1.82, startAng, startAng + arcLen, false);
        shape.absarc(0, 0, 1.40, startAng + arcLen, startAng, true);
        shape.closePath();

        const benchGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.44, bevelEnabled: false, curveSegments: 14 });
        benchGeo.rotateX(Math.PI / 2);
        const bench = new THREE.Mesh(benchGeo, [matBlueBench, matBlueDark]);
        bench.position.y = 0.44;
        g.add(bench);
      }

      // Exact Photo Tabletop Props per Quadrant!
      if (id === 'cafe_tbl_nw') {
        addPizzaSlice(g, -0.34, 0.22, 0.55);
        addSodaCup(g, -0.58, -0.32);
        addSodaCup(g, 0.56, 0.18);
      } else if (id === 'cafe_tbl_ne') {
        addTray(g, -0.42, -0.38, -0.45);
        addLunchBox(g, 0.34, 0.22, -0.35);
        addSodaCup(g, 0.66, 0.02);
        addSodaCup(g, 0.78, -0.06);
        addSodaCup(g, 0.68, -0.14);
      } else if (id === 'cafe_tbl_sw') {
        addTray(g, 0.18, -0.34, -0.42);
        addTray(g, 0.36, 0.24, 0.48);
        addSodaCup(g, 0.66, -0.16);
      } else if (id === 'cafe_tbl_se') {
        addTray(g, -0.42, -0.22, 0.38);
        addSodaCup(g, -0.58, -0.02);
      }

      scene.add(g);
    });
  }

  // ================= 2. MEDBAY (의무실 — Photo-Accurate Clinical Ward + Red Cross Walls + 4 Blue Beds + 45° SE Console!) =================
  {
    const med = MAP.MEDBAY_SHAPE;

    // 2a. Sterile Clinical Light-Grey + Sky-Blue Two-Tone MedBay Wall Texture (matching photo!)
    function createMedWallTexture(repeatX = 1, redCrossSide = 'none') {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d');

      // Ceiling trim
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 512, 32);

      // Upper sterile cool light-grey/white bulkhead
      ctx.fillStyle = '#cfdbe2';
      ctx.fillRect(0, 32, 512, 290);

      // Clean horizontal seam & vertical cabinet joint
      ctx.strokeStyle = '#6c808f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 118); ctx.lineTo(512, 118);
      ctx.moveTo(256, 32); ctx.lineTo(256, 468);
      ctx.stroke();

      // Lower bright clinical sky-blue band
      const blueGrad = ctx.createLinearGradient(0, 322, 0, 468);
      blueGrad.addColorStop(0, '#62add0');
      blueGrad.addColorStop(1, '#3f8bb1');
      ctx.fillStyle = blueGrad;
      ctx.fillRect(0, 322, 512, 146);

      // Dark baseboard
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 468, 512, 44);

      // Iconic Crimson-Red '+' Medical Cross on North entrance cabinets (matching photo!)
      if (redCrossSide !== 'none') {
        const cx = redCrossSide === 'right' ? 384 : 128;
        const cy = 220;
        ctx.fillStyle = '#be2b53';
        ctx.fillRect(cx - 42, cy - 14, 84, 28);
        ctx.fillRect(cx - 14, cy - 42, 28, 84);
      }

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(repeatX, 1);
      return tex;
    }

    const matMedWall1 = new THREE.MeshStandardMaterial({ map: createMedWallTexture(1), roughness: 0.45, metalness: 0.12 });
    const matMedWall2 = new THREE.MeshStandardMaterial({ map: createMedWallTexture(2), roughness: 0.45, metalness: 0.12 });
    const matMedWall3 = new THREE.MeshStandardMaterial({ map: createMedWallTexture(3), roughness: 0.45, metalness: 0.12 });
    const matMedNorthLeft = new THREE.MeshStandardMaterial({ map: createMedWallTexture(1, 'right'), roughness: 0.42, metalness: 0.14 });
    const matMedNorthRight = new THREE.MeshStandardMaterial({ map: createMedWallTexture(1, 'left'), roughness: 0.42, metalness: 0.14 });
    const matMedBack = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

    // 2b. MedBay Cardinal Inner Wall Liners (North left/right red-cross cabinets, West, East upper, South)
    const addMedLiner = (x, z, len, rotY, mat) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mat);
      p.position.set(x, H / 2, z);
      p.rotation.y = rotY;
      scene.add(p);
    };
    // North wall left of doorway (x = 18..22, z = 20.03) -> red '+' near right/doorway
    addMedLiner(20.0, med.zMin + 0.03, 4.02, 0, matMedNorthLeft);
    // North wall right of doorway (x = 26..30, z = 20.03) -> red '+' near left/doorway
    addMedLiner(28.0, med.zMin + 0.03, 4.02, 0, matMedNorthRight);
    // West wall (x = 18.03, z = 20..28.45)
    addMedLiner(med.xMin + 0.03, 24.22, 8.48, Math.PI / 2, matMedWall2);
    // East upper ward wall (x = 29.97, z = 20..26.05)
    addMedLiner(med.xMaxWard - 0.03, 23.0, 6.06, -Math.PI / 2, matMedWall2);
    // South wall (z = 29.97, x = 19.55..34.05)
    addMedLiner(26.8, med.zMax - 0.03, 14.52, Math.PI, matMedWall3);

    // Subtle clinical side-bay floor runner strips under the left & right beds (matching photo floor trim!)
    const matRunner = new THREE.MeshStandardMaterial({ color: 0x6f828f, roughness: 0.75 });
    [21.65, 26.35].forEach(rx => {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 9.8), matRunner);
      line.rotation.x = -Math.PI / 2;
      line.position.set(rx, 0.015, 25.0);
      scene.add(line);
    });

    // 2c. SW 45° Corner Bevel Wall: (18.0, 28.4) -> (19.6, 30.0)
    {
      const bevelThick = 0.26;
      const bevel = new THREE.Mesh(
        new THREE.BoxGeometry(2.45, H, bevelThick),
        [matMedBack, matMedBack, matMedBack, matMedBack, matMedWall1, matMedBack]
      );
      // Inward normal (+0.7071, -0.7071), so push box outward (-0.7071, +0.7071) by bevelThick/2
      bevel.position.set(18.8 - 0.7071 * (bevelThick / 2), H / 2, 29.2 + 0.7071 * (bevelThick / 2));
      bevel.rotation.y = 3 * Math.PI / 4;
      scene.add(bevel);
    }

    // 2d. SE 45° Diagonal Medical Console Wall: (30.0, 26.0) -> (34.0, 30.0)
    {
      const seGroup = new THREE.Group();
      seGroup.position.set(32.0, 0, 28.0);
      seGroup.rotation.y = -Math.PI / 4; // Local +Z faces SW into MedBay; Local +X runs NW->SE along wall!

      const diagThick = 0.28;
      const diagWall = new THREE.Mesh(
        new THREE.BoxGeometry(5.88, H, diagThick),
        [matMedBack, matMedBack, matMedBack, matMedBack, matMedWall2, matMedBack]
      );
      diagWall.position.set(0, H / 2, -diagThick / 2);
      seGroup.add(diagWall);

      // Left Monitor: Glowing Green Heartbeat / Sample Bar Monitor (from photo!)
      const gc = document.createElement('canvas');
      gc.width = 128; gc.height = 128;
      const gctx = gc.getContext('2d');
      gctx.fillStyle = '#072b16';
      gctx.fillRect(0, 0, 128, 128);
      gctx.fillStyle = '#4ade80';
      for (let i = 0; i < 6; i++) {
        gctx.fillRect(16 + i * 16, 22, 10, 84);
      }
      gctx.strokeStyle = '#86efac';
      gctx.lineWidth = 6;
      gctx.strokeRect(6, 6, 116, 116);

      const greenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.72, 0.16), matDarkSteel);
      greenFrame.position.set(-0.98, 1.66, 0.08);
      seGroup.add(greenFrame);
      const greenScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.58, 0.56),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc) })
      );
      greenScreen.position.set(-0.98, 1.66, 0.165);
      seGroup.add(greenScreen);

      // Right Monitor: Blue Crewmate X-Ray / Medical Blueprint Screen (exact match to photo!)
      const xc = document.createElement('canvas');
      xc.width = 256; xc.height = 160;
      const xctx = xc.getContext('2d');
      xctx.fillStyle = '#1b82d1';
      xctx.fillRect(0, 0, 256, 160);
      xctx.strokeStyle = '#bae6fd';
      xctx.lineWidth = 4;
      xctx.strokeRect(8, 8, 240, 144);
      // Crewmate silhouette outline on left side of screen
      xctx.strokeStyle = '#e0f2fe';
      xctx.lineWidth = 4;
      xctx.beginPath();
      xctx.arc(64, 58, 22, Math.PI, 0);
      xctx.lineTo(86, 116);
      xctx.lineTo(70, 116);
      xctx.lineTo(70, 98);
      xctx.lineTo(58, 98);
      xctx.lineTo(58, 116);
      xctx.lineTo(42, 116);
      xctx.closePath();
      xctx.stroke();
      xctx.strokeRect(64, 48, 22, 14); // visor
      // Medical readout text bars on right side
      xctx.fillStyle = '#e0f2fe';
      [34, 52, 74, 92, 110].forEach((ly, idx) => {
        xctx.fillRect(114, ly, idx % 2 === 0 ? 112 : 84, 7);
      });

      const blueFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.88, 0.16), matDarkSteel);
      blueFrame.position.set(0.52, 1.72, 0.08);
      seGroup.add(blueFrame);
      const blueScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.22, 0.72),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(xc) })
      );
      blueScreen.position.set(0.52, 1.72, 0.165);
      seGroup.add(blueScreen);

      // Curved Sky-Blue Keyboard Console Shelf + Keyboard + Mouse underneath!
      const matShelfBlue = new THREE.MeshStandardMaterial({ color: 0x5ca6cb, roughness: 0.4, metalness: 0.25 });
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.18, 0.44), matShelfBlue);
      shelf.position.set(0.52, 1.04, 0.22);
      seGroup.add(shelf);
      const kbd = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.24), matLightSteel);
      kbd.position.set(0.38, 1.15, 0.24);
      kbd.rotation.x = 0.12;
      seGroup.add(kbd);
      const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.16), matLightSteel);
      mouse.position.set(0.92, 1.14, 0.26);
      seGroup.add(mouse);

      scene.add(seGroup);

      // 2e. Two Curved Dark Power Cables on the floor connecting the 45° Console to the Scanner Pad!
      const matCable = new THREE.MeshStandardMaterial({ color: 0x3b3332, roughness: 0.8 });
      const scanPos = MAP.TASKS.find(t => t.id === 'med_scan')?.pos || { x: 28.6, z: 28.3 };
      const cablePaths = [
        [
          new THREE.Vector3(32.1, 0.96, 28.25),
          new THREE.Vector3(31.9, 0.05, 28.45),
          new THREE.Vector3(30.9, 0.035, 28.15),
          new THREE.Vector3(scanPos.x + 1.05, 0.06, scanPos.z - 0.18)
        ],
        [
          new THREE.Vector3(32.3, 0.96, 28.45),
          new THREE.Vector3(32.0, 0.05, 28.78),
          new THREE.Vector3(31.0, 0.035, 28.88),
          new THREE.Vector3(scanPos.x + 1.05, 0.06, scanPos.z + 0.24)
        ]
      ];
      for (const pts of cablePaths) {
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.028, 6, false), matCable);
        scene.add(tube);
      }
    }

    // 2f. 4 Symmetrical Cerulean-Blue Hospital Beds (2 Left + 2 Right + Folded White Towel on NW bed!)
    const matBedBlue = new THREE.MeshStandardMaterial({ color: 0x2d8dc2, roughness: 0.52 });
    const matBedTrim = new THREE.MeshStandardMaterial({ color: 0x1b5c85, roughness: 0.48 });
    const matPillow = new THREE.MeshStandardMaterial({ color: 0xe6edf2, roughness: 0.65 });

    [
      { id: 'med_bed_nw', side: 'left', hasTowel: true },
      { id: 'med_bed_sw', side: 'left', hasTowel: false },
      { id: 'med_bed_ne', side: 'right', hasTowel: false },
      { id: 'med_bed_se', side: 'right', hasTowel: false }
    ].forEach(({ id, side, hasTowel }) => {
      const b = getBox(id);
      if (!b) return;
      const g = new THREE.Group();
      g.position.set(b.cx, 0, b.cz);

      const w = b.hx * 2;
      const d = b.hz * 2;

      // Metallic under-legs & curved medical bed chassis
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, d * 0.82), matLightSteel);
      legL.position.set(-w * 0.38, 0.17, 0);
      g.add(legL);
      const legR = legL.clone();
      legR.position.x = w * 0.38;
      g.add(legR);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), matLightSteel);
      frame.position.y = 0.36;
      g.add(frame);

      // Cerulean-blue hospital mattress + dark blue bottom rim (exact photo look!)
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.1, d * 0.96), matBedTrim);
      trim.position.y = 0.48;
      g.add(trim);

      const mattress = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.18, d * 0.92), matBedBlue);
      mattress.position.y = 0.6;
      g.add(mattress);

      // White hospital pillow tucked against the outer wall
      const pillowDir = side === 'left' ? -1 : 1;
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, d * 0.72), matPillow);
      pillow.position.set(pillowDir * (w * 0.34), 0.76, 0);
      g.add(pillow);

      // Iconic folded white towel/blanket resting on top-left (NW) bed (exact detail from photo!)
      if (hasTowel) {
        const towel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.32), matPillow);
        towel.position.set(0.44, 0.75, -0.14);
        towel.rotation.y = 0.42;
        g.add(towel);
      }

      scene.add(g);
    });
  }

  // ================= 3 & 4. UPPER & LOWER ENGINE (상·하부 엔진실 — Photo-Accurate Giant Terracotta-Copper Engine + Glowing Cyan Dome + Gold Rails + Fuel Console!) =================
  {
    const matEngWallTan = new THREE.MeshStandardMaterial({ color: 0x878073, roughness: 0.62, metalness: 0.14 });
    const matEngWallDark = new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.6, metalness: 0.3 });
    const matEngRust = new THREE.MeshStandardMaterial({ color: 0xa6625c, metalness: 0.35, roughness: 0.45 });
    const matEngRustDark = new THREE.MeshStandardMaterial({ color: 0x6f3e3a, metalness: 0.4, roughness: 0.5 });
    const matEngPipeBronze = new THREE.MeshStandardMaterial({ color: 0xc27c35, metalness: 0.52, roughness: 0.38 });
    const matEngGoldRail = new THREE.MeshStandardMaterial({ color: 0xca9834, metalness: 0.55, roughness: 0.35 });
    const matEngTealConsole = new THREE.MeshStandardMaterial({ color: 0x5c7678, metalness: 0.35, roughness: 0.48 });
    const matEngTruss = new THREE.MeshStandardMaterial({ color: 0x6e5c45, metalness: 0.35, roughness: 0.55 });
    const matCyanCore = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    const matCyanBright = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

    function buildEngineRoom(shape, isUpper) {
      const zMin = shape.zMin;
      const zMax = shape.zMax;
      const xMin = shape.xMin;
      const xMax = shape.xMax;
      const engZ = isUpper ? 9.7 : 51.7;

      const addLiner = (x, z, len, rotY, mat = matEngWallTan) => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mat);
        p.position.set(x, H / 2, z);
        p.rotation.y = rotY;
        scene.add(p);
      };

      // Walls & 45° Diagonal Hull Slope
      if (isUpper) {
        // North wall right of NW diagonal (x = 10.2..20.0)
        addLiner(15.1, zMin + 0.03, 9.84, 0);
        // West wall below NW diagonal (z = 6.2..18.0)
        addLiner(xMin + 0.03, 12.1, 11.84, Math.PI / 2, matEngWallDark);
        // South wall left & right of South doorway (x = 6..12 & 16..20)
        addLiner(9.0, zMax - 0.03, 6.04, Math.PI, matEngWallDark);
        addLiner(18.0, zMax - 0.03, 4.04, Math.PI, matEngWallDark);
        // East wall above & below East doorway (z = 2..12 & 16..18)
        addLiner(xMax - 0.03, 7.0, 10.04, -Math.PI / 2, matEngWallDark);
        addLiner(xMax - 0.03, 17.0, 2.04, -Math.PI / 2, matEngWallDark);

        // NW 45° Diagonal Hull Wall: (6.0, 6.2) -> (10.2, 2.0)
        const nwWall = new THREE.Mesh(
          new THREE.BoxGeometry(6.1, H, 0.28),
          [matEngWallDark, matEngWallDark, matEngWallDark, matEngWallDark, matEngWallTan, matEngWallDark]
        );
        nwWall.position.set(8.1 - 0.1, H / 2, 4.1 - 0.1);
        nwWall.rotation.y = Math.PI / 4;
        scene.add(nwWall);

        // Circular industrial vent grate on NW diagonal wall (from Upper Engine photo!)
        const nwVent = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 16), matEngTruss);
        nwVent.rotation.z = Math.PI / 2;
        nwVent.rotation.y = Math.PI / 4;
        nwVent.position.set(8.65, 2.1, 3.65);
        scene.add(nwVent);
      } else {
        // North wall left & right of North doorway (x = 6..12 & 16..20)
        addLiner(9.0, zMin + 0.03, 6.04, 0);
        addLiner(18.0, zMin + 0.03, 4.04, 0);
        // West wall above SW diagonal (z = 44..55.8)
        addLiner(xMin + 0.03, 49.9, 11.84, Math.PI / 2, matEngWallDark);
        // South wall right of SW diagonal (x = 10.2..20.0)
        addLiner(15.1, zMax - 0.03, 9.84, Math.PI, matEngWallDark);
        // East wall above & below East doorway (z = 44..54 & 58..60)
        addLiner(xMax - 0.03, 49.0, 10.04, -Math.PI / 2, matEngWallDark);
        addLiner(xMax - 0.03, 59.0, 2.04, -Math.PI / 2, matEngWallDark);

        // SW 45° Diagonal Hull Wall: (6.0, 55.8) -> (10.2, 60.0)
        const swWall = new THREE.Mesh(
          new THREE.BoxGeometry(6.1, H, 0.28),
          [matEngWallDark, matEngWallDark, matEngWallDark, matEngWallDark, matEngWallDark, matEngWallDark]
        );
        swWall.position.set(8.1 - 0.1, H / 2, 57.9 + 0.1);
        swWall.rotation.y = (3 * Math.PI) / 4;
        scene.add(swWall);
      }

      // North Wall Architectural Details: Brown Ribbed Truss Pillars + White Divert-Power Panel + Copper Conduit!
      const trussXs = isUpper ? [11.2, 15.2] : [8.6, 17.6];
      trussXs.forEach(tx => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, H, 0.26), matEngTruss);
        pillar.position.set(tx, H / 2, zMin + 0.13);
        scene.add(pillar);
      });
      const panelX = isUpper ? 13.2 : 10.4;
      const dpFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.14), matDarkSteel);
      dpFrame.position.set(panelX, 1.85, zMin + 0.09);
      scene.add(dpFrame);
      const dpFace = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.46, 0.16), matWhiteSheet);
      dpFace.position.set(panelX, 1.85, zMin + 0.1);
      scene.add(dpFace);
      const dpPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.85, 8), matEngPipeBronze);
      dpPipe.position.set(panelX + 0.6, 2.75, zMin + 0.12);
      scene.add(dpPipe);

      // ===== GIANT HORIZONTAL TERRACOTTA-COPPER STARSHIP ENGINE MONUMENT =====
      const eg = new THREE.Group();
      eg.position.set(xMin, 0, engZ);

      // Rear heavy housing bolted into West wall
      const rearBlock = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.5, 4.4), matEngRustDark);
      rearBlock.position.set(1.05, 1.25, 0);
      eg.add(rearBlock);

      // Massive horizontal terracotta-rust main engine cylinder (fits cleanly under 3.8m ceiling!)
      const mainCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 5.4, 24), matEngRust);
      mainCyl.rotation.z = Math.PI / 2;
      mainCyl.position.set(4.5, 1.65, 0);
      eg.add(mainCyl);

      // Steel structural saddle cradles holding cylinder to floor
      [2.6, 6.2].forEach(sx => {
        const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.1, 4.1), matDarkSteel);
        cradle.position.set(sx, 0.55, 0);
        eg.add(cradle);
      });

      // Top & Side Ribbed Metallic Cooling Radiator Hatch with Glowing Ice-Blue Edges!
      const radFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 1.6), matDarkSteel);
      radFrame.position.set(4.2, 3.46, -0.2);
      eg.add(radFrame);
      for (let i = -3; i <= 3; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 1.4), matLightSteel);
        fin.position.set(4.2 + i * 0.26, 3.58, -0.2);
        eg.add(fin);
      }
      [-0.82, 0.82].forEach(rz => {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.1, 0.08), matCyanCore);
        strip.position.set(4.2, 3.5, -0.2 + rz);
        eg.add(strip);
      });
      const sideRad = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 0.22), matDarkSteel);
      sideRad.position.set(4.2, 1.75, 1.84);
      eg.add(sideRad);
      for (let i = -3; i <= 3; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.26), matLightSteel);
        fin.position.set(4.2 + i * 0.26, 1.75, 1.86);
        eg.add(fin);
      }
      [-0.46, 0.46].forEach(ry => {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.07, 0.24), matCyanCore);
        strip.position.set(4.2, 1.75 + ry, 1.85);
        eg.add(strip);
      });

      // Glowing Cyan-Blue Dome Thruster Nose Cone facing East (+X) with 8 Radial Ice-Blue Light Spokes!
      const domeGroup = new THREE.Group();
      domeGroup.position.set(7.2, 1.65, 0);

      const collarRing = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.12, 10, 26), matDarkSteel);
      collarRing.rotation.y = Math.PI / 2;
      domeGroup.add(collarRing);

      const noseDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.82, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        matEngRust
      );
      noseDome.rotation.z = -Math.PI / 2;
      noseDome.scale.set(1, 0.68, 1);
      domeGroup.add(noseDome);

      // Glowing central cyan plasma iris at nose tip
      const centerCore = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 12), matCyanBright);
      centerCore.scale.set(0.55, 1, 1);
      centerCore.position.x = 1.22;
      domeGroup.add(centerCore);

      // 8 Radial Glowing Ice-Blue Energy Fins wrapping the engine nose dome (exact photo signature!)
      const spokesGroup = new THREE.Group();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.18, 0.14), matCyanCore);
        spoke.position.set(0.75, Math.sin(a) * 1.12, Math.cos(a) * 1.12);
        spoke.rotation.x = -a;
        spoke.rotation.z = -0.45;
        spokesGroup.add(spoke);
      }
      domeGroup.add(spokesGroup);
      animated.engineRings.push(spokesGroup);
      eg.add(domeGroup);

      // Golden-Yellow Industrial Safety Handrail wrapping South Flank & East Nose of Engine!
      const addGoldRail = (x1, z1, x2, z2) => {
        const len = Math.hypot(x2 - x1, z2 - z1);
        const rg = new THREE.Group();
        rg.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
        rg.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
        [0.95, 0.52].forEach(ry => {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len + 0.06, 8), matEngGoldRail);
          bar.rotation.z = Math.PI / 2;
          bar.position.y = ry;
          rg.add(bar);
        });
        const posts = Math.max(2, Math.round(len / 1.1) + 1);
        for (let i = 0; i < posts; i++) {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.96, 8), matEngGoldRail);
          p.position.set(-len / 2 + (len * i) / (posts - 1), 0.48, 0);
          rg.add(p);
        }
        eg.add(rg);
      };
      addGoldRail(3.7, 2.95, 9.05, 2.95);
      addGoldRail(9.05, 2.95, 9.05, -2.65);

      // 2 Horizontal Ribbed Bronze Power Pipes running into the East Wall (low floor conduits + high ceiling pipes!)
      [-2.75, 2.75].forEach(pz => {
        // Low walkable floor trench pipe running from engine to East wall (x = 7.0..14.0)
        const floorPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 7.2, 10), matEngPipeBronze);
        floorPipe.rotation.z = Math.PI / 2;
        floorPipe.scale.set(1, 1, 1.35);
        floorPipe.position.set(10.4, 0.03, pz);
        eg.add(floorPipe);
        // Ribbed collars along pipe
        for (let rx = 7.6; rx <= 13.6; rx += 1.2) {
          const ring = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.42), matDarkSteel);
          ring.position.set(rx, 0.05, pz);
          eg.add(ring);
        }
        // Matching heavy overhead bronze pipe running into East wall at y = 3.2m
        const highPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 9.4, 12), matEngPipeBronze);
        highPipe.rotation.z = Math.PI / 2;
        highPipe.position.set(9.3, 3.22, pz);
        eg.add(highPipe);
      });

      // SW Slate-Teal Engine Fuel Control Console + Glowing Alignment Screen + Fuel Intake Hopper & Red Nozzle!
      const cg = new THREE.Group();
      cg.position.set(1.9, 0, 3.0);
      const cBody = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.38, 2.05), matEngTealConsole);
      cBody.position.y = 0.69;
      cg.add(cBody);
      const cTop = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 2.15), matMidSteel);
      cTop.position.y = 1.42;
      cg.add(cTop);
      // Glowing alignment/fuel screen on South-facing front of console
      const scFrame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.68, 0.12), matDarkSteel);
      scFrame.position.set(-0.35, 1.02, 1.04);
      cg.add(scFrame);
      const scFace = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.52, 0.14), matWhiteSheet);
      scFace.position.set(-0.35, 1.02, 1.05);
      cg.add(scFace);
      const scBar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.16), matGlowGreen);
      scBar.position.set(-0.35, 1.02, 1.06);
      cg.add(scBar);
      // Clean fuel cap & red fuel nozzle mounted neatly ON TOP of console (zero side protrusion!)
      const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.14, 14), matMidSteel);
      fuelCap.position.set(1.15, 1.55, 0.45);
      cg.add(fuelCap);
      const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.36), matFuelRed);
      nozzle.position.set(1.15, 1.7, 0.45);
      nozzle.rotation.y = 0.35;
      cg.add(nozzle);
      eg.add(cg);

      scene.add(eg);
    }

    buildEngineRoom(MAP.UPPER_ENGINE_SHAPE, true);
    buildEngineRoom(MAP.LOWER_ENGINE_SHAPE, false);
  }

  // ================= 5. REACTOR (원자로 — Photo-Accurate 6-Tube Glowing Cyan Core + Violet Floor + Neon Floor Bars + Dual Hand Scanners + 6-Dot Manifold!) =================
  {
    const rct = MAP.REACTOR_SHAPE;
    const matRctWall = new THREE.MeshStandardMaterial({ color: 0x5c587c, roughness: 0.55, metalness: 0.22 });
    const matRctDark = new THREE.MeshStandardMaterial({ color: 0x2e2d45, roughness: 0.55, metalness: 0.35 });
    const matRctPipe = new THREE.MeshStandardMaterial({ color: 0x525775, metalness: 0.48, roughness: 0.38 });
    const matRctCap = new THREE.MeshStandardMaterial({ color: 0x6b3256, metalness: 0.4, roughness: 0.42 });
    const matRctDeck = new THREE.MeshStandardMaterial({ color: 0x8e8aa8, roughness: 0.52, metalness: 0.18 });
    const matRctGlow = new THREE.MeshStandardMaterial({
      color: 0xbef6ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.35,
      roughness: 0.12
    });
    animated.reactorCore = matRctGlow;

    const addRctLiner = (x, z, len, rotY, mat = matRctWall) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mat);
      p.position.set(x, H / 2, z);
      p.rotation.y = rotY;
      scene.add(p);
    };

    // 5a. Perimeter Violet-Indigo Walls + Symmetrical NW & SW 45° Hull Slope Walls!
    addRctLiner(7.2, rct.zMin + 0.03, 5.64, 0);                        // North wall (x = 4.4..10.0)
    addRctLiner(7.2, rct.zMax - 0.03, 5.64, Math.PI, matRctDark);      // South wall (x = 4.4..10.0)
    addRctLiner(rct.xMin + 0.03, 30.0, 11.24, Math.PI / 2, matRctDark);// West wall between NW & SW slopes
    addRctLiner(rct.xMax - 0.03, 25.0, 6.04, -Math.PI / 2);            // East upper wall above doorway (z = 22..28)
    addRctLiner(rct.xMax - 0.03, 35.0, 6.04, -Math.PI / 2);            // East lower wall below doorway (z = 32..38)

    // NW 45° Slope Wall: (2.0, 24.4) -> (4.4, 22.0) (midpoint 3.2, 23.2; rotY = +PI/4)
    {
      const nwGroup = new THREE.Group();
      nwGroup.position.set(3.2, 0, 23.2);
      nwGroup.rotation.y = Math.PI / 4;
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(3.55, H, 0.28),
        [matRctDark, matRctDark, matRctDark, matRctDark, matRctWall, matRctDark]
      );
      wall.position.set(0, H / 2, -0.14);
      nwGroup.add(wall);

      // Unlock Manifolds Console Box with 6 Glowing Bright-Cyan Buttons mounted high on NW 45° wall!
      const manBox = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 0.45), matRctPipe);
      manBox.position.set(0.15, 1.85, 0.24);
      nwGroup.add(manBox);
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), matRctGlow);
          btn.rotation.x = Math.PI / 2;
          btn.position.set(-0.2 + c * 0.35, 1.68 + r * 0.32, 0.48);
          nwGroup.add(btn);
        }
      }
      scene.add(nwGroup);
    }

    // SW 45° Slope Wall: (2.0, 35.6) -> (4.4, 38.0) (midpoint 3.2, 36.8; rotY = +3*PI/4)
    {
      const sw = new THREE.Mesh(
        new THREE.BoxGeometry(3.55, H, 0.28),
        [matRctDark, matRctDark, matRctDark, matRctDark, matRctDark, matRctDark]
      );
      sw.position.set(3.2 - 0.1, H / 2, 36.8 + 0.1);
      sw.rotation.y = (3 * Math.PI) / 4;
      scene.add(sw);
    }

    // 5b. Bright Lavender-Grey Chamfered Center Floor Platform + 4 Glowing Ice-Blue Neon Floor Bars + Aura!
    {
      const plat = new THREE.Shape();
      plat.moveTo(2.0, 26.2);
      plat.lineTo(5.2, 26.2);
      plat.lineTo(7.4, 28.4);
      plat.lineTo(10.0, 28.4);
      plat.lineTo(10.0, 31.6);
      plat.lineTo(7.4, 31.6);
      plat.lineTo(5.2, 33.8);
      plat.lineTo(2.0, 33.8);
      plat.closePath();
      const platGeo = new THREE.ShapeGeometry(plat);
      platGeo.rotateX(Math.PI / 2);
      const platMesh = new THREE.Mesh(platGeo, matRctDeck);
      platMesh.position.y = 0.018;
      scene.add(platMesh);

      // 4 Iconic Glowing Ice-Blue Neon Floor Conduit Tubes radiating from Reactor platform!
      const addFloorLightBar = (x1, z1, x2, z2) => {
        const len = Math.hypot(x2 - x1, z2 - z1);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 10), matRctGlow);
        bar.rotation.z = Math.PI / 2;
        bar.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
        bar.position.set((x1 + x2) / 2, 0.06, (z1 + z2) / 2);
        scene.add(bar);
      };
      addFloorLightBar(7.4, 28.25, 11.8, 28.25); // North-East horizontal bar into entrance
      addFloorLightBar(7.4, 31.75, 11.8, 31.75); // South-East horizontal bar into entrance
      addFloorLightBar(6.0, 27.1, 9.7, 25.8);    // NE diagonal bar
      addFloorLightBar(6.0, 32.9, 9.7, 34.4);    // SE diagonal bar

      // Soft bright radial spotlight glow around Reactor Core!
      const sc = document.createElement('canvas');
      sc.width = 256; sc.height = 256;
      const sctx = sc.getContext('2d');
      const g = sctx.createRadialGradient(90, 128, 12, 116, 128, 122);
      g.addColorStop(0, 'rgba(186, 230, 253, 0.34)');
      g.addColorStop(0.65, 'rgba(147, 197, 253, 0.14)');
      g.addColorStop(1, 'rgba(147, 197, 253, 0.0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 256, 256);
      const aura = new THREE.Mesh(
        new THREE.PlaneGeometry(8.5, 9.5),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.set(5.4, 0.024, 30.0);
      scene.add(aura);
    }

    // 5c. MONUMENTAL 6-TUBE GLOWING CYAN REACTOR CORE TOWER + VERTICAL COOLANT PIPES + SIMON SAYS TERMINAL!
    {
      const c = getCircle('reactor_core');
      if (c) {
        const rg = new THREE.Group();
        rg.position.set(c.x, 0, c.z);

        // Heavy lower cylindrical containment base
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.5, 1.35, 22), matRctPipe);
        base.position.y = 0.675;
        rg.add(base);

        // Upper metallic core drum + magenta-rimmed top cap
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.26, 2.05, 20), matRctDark);
        drum.position.y = 2.32;
        rg.add(drum);
        const capRing = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.34, 0.22, 20), matRctCap);
        capRing.position.y = 3.42;
        rg.add(capRing);
        const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), matRctPipe);
        capDome.scale.set(1, 0.45, 1);
        capDome.position.y = 3.5;
        rg.add(capDome);

        // 6 Iconic Tall Vertical Glowing Ice-Cyan Plasma Tubes wrapping the Reactor Core!
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.25;
          const tube = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.48, 8, 12), matRctGlow);
          tube.position.set(Math.cos(a) * 1.24, 2.34, Math.sin(a) * 1.24);
          rg.add(tube);
        }

        // Glowing white-cyan curved coolant elbow nozzle on South side of core base (zero overlap with Simon Says!)
        const elbow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.16, 10, 14, Math.PI * 0.55), matRctGlow);
        elbow.position.set(0.15, 0.62, 1.48);
        elbow.rotation.y = Math.PI / 2;
        rg.add(elbow);

        // Start Reactor (Simon Says 3x3 LED Pad) cleanly on East face of Reactor Core (strictly below plasma tubes!)
        const simonG = new THREE.Group();
        simonG.position.set(1.66, 0.82, 0.0);
        simonG.rotation.y = Math.PI / 2;
        const sBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.86, 0.44), matRctPipe);
        simonG.add(sBox);
        const sBezel = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.06), matRctDark);
        sBezel.position.set(0, 0, 0.22);
        simonG.add(sBezel);
        for (let gy = 0; gy < 3; gy++) {
          for (let gx = 0; gx < 3; gx++) {
            const led = new THREE.Mesh(
              new THREE.BoxGeometry(0.15, 0.15, 0.05),
              (gx + gy) % 2 === 0 ? matRctGlow : matDarkSteel
            );
            led.position.set(-0.2 + gx * 0.2, -0.2 + gy * 0.2, 0.26);
            simonG.add(led);
          }
        }
        rg.add(simonG);

        // Floating animated containment energy rings
        [1.55, 2.35, 3.15].forEach((ry) => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.05, 8, 28), matGlowCyan);
          ring.rotation.x = Math.PI / 2;
          ring.position.y = ry;
          rg.add(ring);
          animated.reactorRings.push(ring);
        });

        scene.add(rg);

        // Thick North & South Vertical Coolant Pipes running along West wall with Glowing Window Segments!
        [
          { zStart: 24.8, zEnd: 28.4 },
          { zStart: 31.6, zEnd: 36.2 }
        ].forEach(({ zStart, zEnd }) => {
          const len = zEnd - zStart;
          const midZ = (zStart + zEnd) / 2;
          const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, len, 14), matRctPipe);
          pipe.rotation.x = Math.PI / 2;
          pipe.position.set(2.62, 0.65, midZ);
          scene.add(pipe);
          for (let wz = zStart + 0.8; wz <= zEnd - 0.6; wz += 1.65) {
            const win = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.82), matRctGlow);
            win.position.set(3.08, 0.78, wz);
            scene.add(win);
          }
        });
      }
    }

    // 5d. TOP & BOTTOM REACTOR MELTDOWN HAND-SCANNER CONSOLES (North & South Walls!) + Floor Trace Cables!
    {
      function createHandScanTex() {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 160;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, 128, 160);
        ctx.fillStyle = '#0f3d4c'; ctx.fillRect(12, 16, 104, 128);
        // Glowing cyan palm silhouette
        ctx.fillStyle = '#5eead4';
        ctx.beginPath(); ctx.arc(64, 96, 24, 0, Math.PI * 2); ctx.fill();
        [-22, -10, 2, 14, 24].forEach((fx, i) => {
          ctx.fillRect(60 + fx, 44 + (i === 4 ? 22 : (i === 0 ? 14 : 0)), 8, i === 4 ? 28 : 42);
        });
        ctx.strokeStyle = '#99f6e4'; ctx.lineWidth = 4;
        ctx.strokeRect(12, 16, 104, 128);
        return new THREE.CanvasTexture(c);
      }
      const texHand = createHandScanTex();

      [
        { z: rct.zMin + 0.1, rotY: 0, cablePts: [[3.9, 0.04, 28.4], [5.8, 0.04, 26.2], [7.5, 0.04, 24.4], [7.5, 0.04, 22.15]] },
        { z: rct.zMax - 0.1, rotY: Math.PI, cablePts: [[3.9, 0.04, 31.6], [4.3, 0.04, 34.4], [6.4, 0.04, 36.2], [7.5, 0.04, 37.85]] }
      ].forEach(({ z, rotY, cablePts }) => {
        const hg = new THREE.Group();
        hg.position.set(7.5, 0, z);
        hg.rotation.y = rotY;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.32, 0.18), matRctDark);
        frame.position.y = 1.62; hg.add(frame);
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.1), new THREE.MeshBasicMaterial({ map: texHand }));
        screen.position.set(0, 1.62, 0.1); hg.add(screen);
        scene.add(hg);

        const curve = new THREE.CatmullRomCurve3(cablePts.map(([x, y, cz]) => new THREE.Vector3(x, y, cz)));
        const trace = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.045, 6, false), matRctPipe);
        scene.add(trace);
      });

      // White Divert-Power Panel + Copper Pipe on Reactor's East Entrance Upper Wall!
      const dpF = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.84), matDarkSteel);
      dpF.position.set(rct.xMax - 0.08, 1.85, 26.5);
      scene.add(dpF);
      const dpS = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.68), matWhiteSheet);
      dpS.position.set(rct.xMax - 0.09, 1.85, 26.5);
      scene.add(dpS);
    }
  }

  // ================= 6. SECURITY (보안실 — Photo-Accurate Triple-Monitor CCTV + Green Floor Spotlight + Blinking Server Racks + Curved Wooden Desk!) =================
  {
    const sec = MAP.SECURITY_SHAPE;
    const matSecWall = new THREE.MeshStandardMaterial({ color: 0x5c736d, roughness: 0.58, metalness: 0.16 });
    const matSecDark = new THREE.MeshStandardMaterial({ color: 0x243330, roughness: 0.6, metalness: 0.3 });
    const matDeskWood = new THREE.MeshStandardMaterial({ color: 0x7a5943, roughness: 0.7, metalness: 0.05 });
    const matDeskDark = new THREE.MeshStandardMaterial({ color: 0x4f3828, roughness: 0.75 });
    const matOliveChair = new THREE.MeshStandardMaterial({ color: 0x7c8062, roughness: 0.68 });
    const matCctvBrown = new THREE.MeshStandardMaterial({ color: 0x6b5c4d, roughness: 0.55, metalness: 0.18 });
    const matMintScreen = new THREE.MeshBasicMaterial({ color: 0xb7f3dc });

    const addSecLiner = (x, z, len, rotY, mat = matSecWall) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mat);
      p.position.set(x, H / 2, z);
      p.rotation.y = rotY;
      scene.add(p);
    };

    // 6a. Perimeter Teal-Slate Walls + Symmetrical NW & NE 45° Diagonal Walls (Tall 4m x 10m Portrait!)
    addSecLiner(20.0, sec.zMin + 0.03, 1.3, 0);                      // North CCTV wall (x = 19.4..20.6)
    addSecLiner(sec.xMax - 0.03, 37.7, 8.64, -Math.PI / 2);          // East wall below NE diag (z = 33.4..42.0)
    addSecLiner(20.0, sec.zMax - 0.03, 4.04, Math.PI, matSecDark);   // South wall (x = 18..22)
    addSecLiner(sec.xMin + 0.03, 40.0, 4.04, Math.PI / 2, matSecDark); // West wall below doorway (z = 38..42)
    addSecLiner(sec.xMin + 0.03, 33.7, 0.64, Math.PI / 2, matSecWall); // West wall tiny segment above doorway (z = 33.4..34)

    // Subtle dark architectural side ribs on lower SW & SE walls (exact photo bottom detail!)
    [sec.xMin + 0.14, sec.xMax - 0.14].forEach(rx => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.6, 1.4), matDarkSteel);
      rib.position.set(rx, 1.3, 41.25);
      scene.add(rib);
    });

    // NW 45° Diagonal Wall: (18.0, 33.4) -> (19.4, 32.0) (midpoint 18.7, 32.7; length 1.98m; rotY = +PI/4)
    {
      const nwGroup = new THREE.Group();
      nwGroup.position.set(18.7, 0, 32.7);
      nwGroup.rotation.y = Math.PI / 4; // Local +Z faces SE into Security!
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, H, 0.28),
        [matSecDark, matSecDark, matSecDark, matSecDark, matSecWall, matSecDark]
      );
      wall.position.set(0, H / 2, -0.14);
      nwGroup.add(wall);

      // 2 Tall Dark Blinking Tape/Server Racks flush along the NW 45° diagonal wall (exact photo match!)
      [-0.4, 0.34].forEach((rx, idx) => {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.35, 0.42), matDarkSteel);
        rack.position.set(rx, 1.175, 0.21);
        nwGroup.add(rack);
        for (let r = 0; r < 6; r++) {
          const ly = 0.56 + r * 0.27;
          const slot = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.04), matTrimDark);
          slot.position.set(rx, ly, 0.43);
          nwGroup.add(slot);
          const led = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.06, 0.05),
            (r + idx) % 3 === 0 ? matGlowRed : ((r + idx) % 3 === 1 ? matGlowGreen : matGlowAmber)
          );
          led.position.set(rx + (r % 2 === 0 ? -0.16 : 0.16), ly, 0.44);
          nwGroup.add(led);
          animated.blinkLeds.push(led);
        }
      });
      scene.add(nwGroup);
    }

    // NE 45° Diagonal Wall: (20.6, 32.0) -> (22.0, 33.4) (midpoint 21.3, 32.7; length 1.98m; rotY = -PI/4)
    {
      const neGroup = new THREE.Group();
      neGroup.position.set(21.3, 0, 32.7);
      neGroup.rotation.y = -Math.PI / 4; // Local +Z faces SW into Security!
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, H, 0.28),
        [matSecDark, matSecDark, matSecDark, matSecDark, matSecWall, matSecDark]
      );
      wall.position.set(0, H / 2, -0.14);
      neGroup.add(wall);

      // White Divert-Power Panel + Vertical Copper Conduit Pipe on NE 45° wall (exact photo match!)
      const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.52, 0.12), matDarkSteel);
      pFrame.position.set(0.15, 1.72, 0.07);
      neGroup.add(pFrame);
      const pFace = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.38, 0.14), matWhiteSheet);
      pFace.position.set(0.15, 1.72, 0.08);
      neGroup.add(pFace);
      const copper = new THREE.MeshStandardMaterial({ color: 0xb4693a, metalness: 0.65, roughness: 0.35 });
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 8), copper);
      pipe.position.set(0.15, 2.95, 0.09);
      neGroup.add(pipe);
      scene.add(neGroup);
    }

    // 6b. Soft Pale-Mint Circular CCTV Floor Spotlight Glow (iconic atmospheric lighting from photo!)
    {
      const sc = document.createElement('canvas');
      sc.width = 256; sc.height = 256;
      const sctx = sc.getContext('2d');
      const g = sctx.createRadialGradient(128, 76, 10, 128, 112, 122);
      g.addColorStop(0, 'rgba(187, 247, 208, 0.38)');
      g.addColorStop(0.65, 'rgba(134, 239, 172, 0.18)');
      g.addColorStop(1, 'rgba(134, 239, 172, 0.0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 256, 256);
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.9, 4.4),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(20.0, 0.018, 34.4);
      scene.add(glow);
    }

    // 6c. ICONIC TRIPLE-MONITOR CCTV SURVEILLANCE CONSOLE + OLIVE SWIVEL CHAIR!
    {
      const cg = new THREE.Group();
      cg.position.set(20.0, 0, sec.zMin + 0.5);

      // Brownish-grey console desk base + keyboard + glowing trackball
      const deskBase = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.88, 0.72), matCctvBrown);
      deskBase.position.y = 0.44;
      cg.add(deskBase);
      const kbd = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.055, 0.24), matWhiteSheet);
      kbd.position.set(-0.18, 0.91, 0.1);
      cg.add(kbd);
      const trackball = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), matMintScreen);
      trackball.position.set(0.42, 0.92, 0.1);
      cg.add(trackball);

      // Center Wide Glowing CCTV Monitor
      const mainFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.88, 0.18), matDarkSteel);
      mainFrame.position.set(0, 1.48, -0.15);
      cg.add(mainFrame);
      const mainScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.22, 0.74),
        new THREE.MeshBasicMaterial({ map: texMonCctv })
      );
      mainScreen.position.set(0, 1.48, -0.05);
      cg.add(mainScreen);

      // Left & Right Angled Side Wing Monitors mounted on curved dark arms (exact photo signature!)
      [-1, 1].forEach(dir => {
        const wing = new THREE.Group();
        wing.position.set(dir * 1.06, 1.48, 0.18);
        wing.rotation.y = -dir * 0.65;
        const wFrame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.68, 0.14), matDarkSteel);
        wing.add(wFrame);
        const wScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.54), matMintScreen);
        wScreen.position.z = 0.075;
        wing.add(wScreen);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.58, 8), matDarkSteel);
        arm.position.set(0, -0.52, -0.06);
        wing.add(arm);
        cg.add(wing);
      });

      // Olive-Tan Swivel Chair sitting neatly in front of CCTV monitors!
      const ch = new THREE.Group();
      ch.position.set(-0.18, 0, 1.15);
      ch.rotation.y = -0.15;
      const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.07, 12), matDarkSteel);
      cBase.position.y = 0.035; ch.add(cBase);
      const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.38, 8), matMidSteel);
      cStem.position.y = 0.22; ch.add(cStem);
      const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.54), matOliveChair);
      cSeat.position.y = 0.46; ch.add(cSeat);
      const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.14), matOliveChair);
      cBack.position.set(0, 0.8, 0.22); ch.add(cBack);
      cg.add(ch);

      scene.add(cg);
    }

    // 6d. Mid-East Curved Warm-Brown Wooden L-Desk + Round Olive Stool + Pen Cup + Files + Cassettes!
    {
      const dg = new THREE.Group();
      dg.position.set(21.25, 0, 37.8);

      // Sleek L-shaped wooden desk hugging East wall (leaves wide walkable corridor on West!)
      const topArm = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 0.88), matDeskWood);
      topArm.position.set(0.02, 0.88, -0.78);
      dg.add(topArm);
      const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 2.42), matDeskWood);
      rightArm.position.set(0.32, 0.88, 0.0);
      dg.add(rightArm);

      // Dark wooden under-cabinet & support leg
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.82, 2.18), matDeskDark);
      cab.position.set(0.34, 0.41, 0.0);
      dg.add(cab);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.72), matDeskDark);
      leg.position.set(-0.62, 0.41, -0.78);
      dg.add(leg);

      // Tabletop props (exact photo details!)
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.16, 10), matDarkSteel);
      cup.position.set(-0.48, 1.0, -0.92);
      dg.add(cup);
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.22, 6), matMedCyan);
      pen.position.set(-0.45, 1.08, -0.92);
      pen.rotation.z = -0.25;
      dg.add(pen);

      const paper1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.3), matWhiteSheet);
      paper1.position.set(-0.04, 0.935, -0.78);
      paper1.rotation.y = 0.42;
      dg.add(paper1);
      const folder = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.028, 0.34),
        new THREE.MeshStandardMaterial({ color: 0xd6c39c, roughness: 0.7 })
      );
      folder.position.set(0.24, 0.94, -0.22);
      folder.rotation.y = -0.35;
      dg.add(folder);

      [[0.26, 0.46, 0.35, 0xa855f7], [0.46, 0.72, -0.22, 0x38bdf8]].forEach(([cx, cz, ry, col]) => {
        const tape = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.16), matDarkSteel);
        tape.position.set(cx, 0.945, cz);
        tape.rotation.y = ry;
        dg.add(tape);
        const lbl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.09), new THREE.MeshBasicMaterial({ color: col }));
        lbl.position.set(cx, 0.948, cz);
        lbl.rotation.y = ry;
        dg.add(lbl);
      });

      // Round olive-green swivel stool tucked cleanly inside the L-desk curve!
      const stBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.06, 12), matDarkSteel);
      stBase.position.set(-0.44, 0.03, 0.28); dg.add(stBase);
      const stStem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.44, 8), matMidSteel);
      stStem.position.set(-0.44, 0.25, 0.28); dg.add(stStem);
      const stTop = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.11, 16), matOliveChair);
      stTop.position.set(-0.44, 0.52, 0.28); dg.add(stTop);

      scene.add(dg);
    }
  }

  // ================= 7. ELECTRICAL (전기실 — Photo-Accurate Center Divider Wall + Switchgear Cabinets + North Racks + Colorful Floor Cables!) =================
  {
    const el = MAP.ELECTRICAL_SHAPE;
    const matElWall = new THREE.MeshStandardMaterial({ color: 0x8d8974, roughness: 0.65, metalness: 0.1 });
    const matElWallDark = new THREE.MeshStandardMaterial({ color: 0x3b3d38, roughness: 0.6, metalness: 0.25 });
    const matCabTeal = new THREE.MeshStandardMaterial({ color: 0x8aa1a3, metalness: 0.35, roughness: 0.45 });
    const matCabGrey = new THREE.MeshStandardMaterial({ color: 0x9ca49f, metalness: 0.32, roughness: 0.48 });
    const matCabDark = new THREE.MeshStandardMaterial({ color: 0x252d30, metalness: 0.45, roughness: 0.45 });

    const addElLiner = (x, z, len, rotY, mat = matElWall) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mat);
      p.position.set(x, H / 2, z);
      p.rotation.y = rotY;
      scene.add(p);
    };

    // 7a. Perimeter Olive-Tan Walls + Two 45° East Diagonal Hull Walls!
    addElLiner(29.0, el.zMin + 0.03, 14.04, 0);                 // North wall (x = 22..36)
    addElLiner(el.xMin + 0.03, 47.0, 10.04, Math.PI / 2, matElWallDark); // West wall (z = 42..52)
    addElLiner(el.xMaxTop - 0.03, 43.2, 2.44, -Math.PI / 2);    // NE short East wall (z = 42..44.4)
    addElLiner(el.xMaxMid - 0.03, 48.2, 2.86, -Math.PI / 2, matElWall); // Mid-East vertical wall (x = 33.6, z = 46.8..49.6)
    addElLiner(29.6, el.zMax - 0.03, 3.24, Math.PI, matElWallDark); // South wall right of SW doorway (x = 28..31.2)
    addElLiner(23.0, el.zMax - 0.03, 2.04, Math.PI, matElWallDark); // South wall left of SW doorway (x = 22..24)

    // Solid Mid-East filler backing behind x = 33.6..34.1 so zero gap
    const midEastBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, H, 2.95), matElWallDark);
    midEastBox.position.set(33.85, H / 2, 48.2);
    scene.add(midEastBox);

    // Upper-East 45° Diagonal Wall: (36.0, 44.4) -> (33.6, 46.8) (midpoint 34.8, 45.6; rotY = -3*PI/4)
    {
      const diag = new THREE.Mesh(
        new THREE.BoxGeometry(3.58, H, 0.28),
        [matElWallDark, matElWallDark, matElWallDark, matElWallDark, matElWall, matElWallDark]
      );
      diag.position.set(34.8 + 0.1, H / 2, 45.6 + 0.1);
      diag.rotation.y = -(3 * Math.PI) / 4;
      scene.add(diag);
    }

    // Lower-East 45° Diagonal Wall: (33.6, 49.6) -> (31.2, 52.0) (midpoint 32.4, 50.8; rotY = -3*PI/4)
    {
      const diag = new THREE.Mesh(
        new THREE.BoxGeometry(3.58, H, 0.28),
        [matElWallDark, matElWallDark, matElWallDark, matElWallDark, matElWall, matElWallDark]
      );
      diag.position.set(32.4 + 0.1, H / 2, 50.8 + 0.1);
      diag.rotation.y = -(3 * Math.PI) / 4;
      scene.add(diag);
    }

    // Helper: Yellow High-Voltage Warning Triangle Texture ('⚡')
    function createVoltageSignTexture() {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#9ca8a6';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 120, 120);
      // Yellow triangle
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(64, 22); ctx.lineTo(106, 102); ctx.lineTo(22, 102);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 5; ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 44px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⚡', 64, 72);
      return new THREE.CanvasTexture(c);
    }
    const texVoltageSign = createVoltageSignTexture();

    // Helper: Open Fuse / Relay Breaker Rack Texture (twin rows of red/green LEDs & dark wires!)
    function createFuseRackTexture() {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#14181a';
      ctx.fillRect(0, 0, 128, 256);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 120, 248);
      for (let r = 0; r < 10; r++) {
        const y = 24 + r * 21;
        ctx.fillStyle = r % 3 === 0 ? '#ef4444' : '#22c55e';
        ctx.fillRect(16, y, 16, 10);
        ctx.fillStyle = r % 2 === 0 ? '#ef4444' : '#facc15';
        ctx.fillRect(96, y, 16, 10);
        ctx.fillStyle = '#334155';
        ctx.fillRect(42, y - 2, 44, 14);
      }
      return new THREE.CanvasTexture(c);
    }
    const texFuseRack = createFuseRackTexture();

    // 7b. ICONIC CENTER DIVIDER WALL ('방 가운데 벽' jutting from West wall x = 22.0..29.2, z = 46.2..47.9!)
    {
      const db = getBox('elec_divider');
      if (db) {
        const dg = new THREE.Group();
        dg.position.set(db.cx, 0, db.cz);

        // Tall solid central partition bulkhead wall (blocks vision completely for authentic Electrical blind spot!)
        const partWall = new THREE.Mesh(new THREE.BoxGeometry(db.hx * 2, 2.55, 0.52), matCabTeal);
        partWall.position.set(0, 1.275, -0.45);
        dg.add(partWall);
        const wallCap = new THREE.Mesh(new THREE.BoxGeometry(db.hx * 2 + 0.06, 0.14, 0.62), matCabDark);
        wallCap.position.set(0, 2.6, -0.45);
        dg.add(wallCap);

        // Front-South 3 Heavy Switchgear Cabinets mounted flush on the South face of the divider wall!
        // 1. Left Cabinet: Steel-grey breaker box with Yellow High-Voltage '⚡' Sign!
        const cabLeft = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.05, 1.05), matCabGrey);
        cabLeft.position.set(-2.4, 1.025, 0.25);
        dg.add(cabLeft);
        const signLeft = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 1.15),
          new THREE.MeshBasicMaterial({ map: texVoltageSign })
        );
        signLeft.position.set(-2.4, 1.28, 0.79);
        dg.add(signLeft);

        // 2. Center Cabinet: 'Fix Lights' Power Switchgear Panel (interactive lights_elec!)
        const cabMid = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.05, 1.05), matCabTeal);
        cabMid.position.set(-0.15, 1.025, 0.25);
        dg.add(cabMid);
        const lightsLed = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.06), matGlowRed);
        lightsLed.position.set(0.42, 1.75, 0.79);
        dg.add(lightsLed);
        animated.blinkLeds.push(lightsLed);
        const lightsSwitches = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.08), matDarkSteel);
        lightsSwitches.position.set(-0.15, 1.22, 0.79);
        dg.add(lightsSwitches);

        // 3. Right Cabinet: Twin Tall Open Fuse / Relay Breaker Racks with Red/Green LEDs!
        const cabRight = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.05, 1.05), matCabGrey);
        cabRight.position.set(2.25, 1.025, 0.25);
        dg.add(cabRight);
        [-0.55, 0.55].forEach(rx => {
          const rackFace = new THREE.Mesh(
            new THREE.PlaneGeometry(0.92, 1.68),
            new THREE.MeshBasicMaterial({ map: texFuseRack })
          );
          rackFace.position.set(2.25 + rx, 1.05, 0.79);
          dg.add(rackFace);
        });

        scene.add(dg);
      }
    }

    // 7c. NORTH BACK WALL PROPS (Hidden Behind Divider Wall: Wi-Fi Download, Divert Panel, 3 Center Boxes & 3 NE Distributor Cabinets!)
    {
      // Far-Left (NW): Wi-Fi Download Data Screen (elec_dl)
      const wc = document.createElement('canvas');
      wc.width = 140; wc.height = 112;
      const wctx = wc.getContext('2d');
      wctx.fillStyle = '#252b33'; wctx.fillRect(0, 0, 140, 112);
      wctx.strokeStyle = '#cbd5e1'; wctx.lineWidth = 4;
      [14, 26, 38].forEach(r => { wctx.beginPath(); wctx.arc(70, 76, r, Math.PI * 1.22, Math.PI * 1.78); wctx.stroke(); });
      wctx.fillStyle = '#e2e8f0'; wctx.beginPath(); wctx.arc(70, 78, 5, 0, Math.PI * 2); wctx.fill();
      wctx.fillStyle = '#ef4444'; wctx.beginPath(); wctx.arc(118, 94, 5, 0, Math.PI * 2); wctx.fill();
      const wifiF = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.7, 0.14), matDarkSteel);
      wifiF.position.set(23.5, 1.92, el.zMin + 0.08);
      scene.add(wifiF);
      const wifiS = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.56), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wc) }));
      wifiS.position.set(23.5, 1.92, el.zMin + 0.155);
      scene.add(wifiS);

      // Center-Left: Small White Divert-Power Box
      const divBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.56, 0.14), matDarkSteel);
      divBox.position.set(25.2, 1.88, el.zMin + 0.08);
      scene.add(divBox);
      const divFace = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.16), matWhiteSheet);
      divFace.position.set(25.2, 1.88, el.zMin + 0.09);
      scene.add(divFace);

      // Center North: 3 Teal-Grey Breaker Boxes (elec_wire in center!)
      const nm = getBox('elec_north_mid');
      if (nm) {
        [-1.55, 0, 1.55].forEach((ox, idx) => {
          const box = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.25, 0.78), matCabTeal);
          box.position.set(nm.cx + ox, 1.125, nm.cz);
          scene.add(box);
          const screen = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.06), idx === 1 ? matDarkSteel : matLightSteel);
          screen.position.set(nm.cx + ox, idx === 1 ? 1.35 : 1.72, nm.cz + 0.41);
          scene.add(screen);
        });
      }

      // Far-Right (NE): 3 Heavy Distributor Cabinets with Yellow '⚡' Sign in middle!
      const ne = getBox('elec_north_ne');
      if (ne) {
        [-1.35, 0, 1.35].forEach((ox, idx) => {
          const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.45, 0.82), matCabGrey);
          box.position.set(ne.cx + ox, 1.225, ne.cz);
          scene.add(box);
          if (idx === 1) {
            const sign = new THREE.Mesh(
              new THREE.PlaneGeometry(0.96, 0.96),
              new THREE.MeshBasicMaterial({ map: texVoltageSign })
            );
            sign.position.set(ne.cx, 1.65, ne.cz + 0.42);
            scene.add(sign);
          }
        });
      }
    }

    // 7d. ICONIC SNAKING MULTI-COLOR POWER CABLES ON FLOOR & OVERHEAD (Yellow, Red, Blue, Black — Exact Photo Signature!)
    {
      const addFloorCable = (pts, hex, rad = 0.055) => {
        const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
        const mesh = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 24, rad, 6, false),
          new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65 })
        );
        scene.add(mesh);
      };

      // Bright Yellow snaking cable across SW entrance & up East side!
      addFloorCable([[22.3, 0.04, 51.4], [25.6, 0.04, 51.2], [24.2, 0.04, 50.2], [27.5, 0.04, 49.6], [26.8, 0.04, 48.8], [30.4, 0.04, 49.5], [31.5, 0.04, 51.0]], 0xeab308, 0.065);
      addFloorCable([[33.6, 0.04, 43.2], [32.4, 0.04, 44.8], [30.2, 0.04, 46.2], [32.5, 0.04, 47.4]], 0xeab308, 0.048);

      // Thick Black cable bundles spilling from Middle Divider Fuse Racks & NE Cabinet!
      addFloorCable([[27.3, 0.6, 47.8], [27.1, 0.05, 48.8], [28.2, 0.05, 49.4], [30.4, 0.05, 49.8], [31.6, 0.05, 51.1]], 0x18181b, 0.075);
      addFloorCable([[28.3, 0.6, 47.8], [28.5, 0.05, 48.9], [27.4, 0.05, 49.4], [22.4, 0.05, 49.6]], 0x18181b, 0.065);
      addFloorCable([[33.6, 0.7, 43.0], [33.2, 0.05, 44.4], [29.4, 0.05, 44.9], [25.0, 0.05, 45.2], [22.3, 0.05, 45.4]], 0x18181b, 0.075);

      // Crimson-Red snaking cables looping from Middle Divider Wall & NE!
      addFloorCable([[27.1, 0.5, 47.8], [25.2, 0.04, 48.4], [23.8, 0.04, 49.0], [26.6, 0.04, 49.5]], 0x991b1b, 0.05);
      addFloorCable([[33.4, 0.5, 43.0], [32.2, 0.04, 44.8], [29.6, 0.04, 45.6], [28.8, 0.04, 46.2]], 0x991b1b, 0.05);

      // Electric-Blue cables looping along the East corridor!
      addFloorCable([[32.8, 0.04, 46.4], [31.4, 0.04, 47.6], [31.8, 0.04, 48.8], [29.4, 0.04, 49.4], [31.3, 0.04, 50.9]], 0x2563eb, 0.048);

      // Overhead tangled red & black cables draped from West wall across top of Middle Divider Wall!
      addFloorCable([[22.1, 2.75, 45.4], [24.8, 2.68, 46.5], [27.8, 2.66, 46.8]], 0xb91c1c, 0.045);
      addFloorCable([[22.1, 2.95, 45.6], [25.2, 2.72, 46.7], [28.4, 2.68, 46.9]], 0x18181b, 0.055);
      // Overhead North ceiling cable festoon
      addFloorCable([[22.4, 3.3, 42.3], [26.0, 2.85, 42.5], [30.5, 3.15, 42.4], [35.4, 3.35, 42.4]], 0x18181b, 0.055);
    }
  }

  // ================= 8. STORAGE (창고 — Photo-Accurate Light-Grey Warehouse Walls + 45° NW/SW Diagonals + Giant Container Monument!) =================
  {
    const stor = MAP.STORAGE_SHAPE;

    // 8a. Light-Grey Industrial Warehouse Bulkhead Wall Texture (matching top walls of Storage photo!)
    function createStorageWallTexture(repeatX = 1) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 512, 34);
      const grad = ctx.createLinearGradient(0, 34, 0, 466);
      grad.addColorStop(0, '#b3bcc4');
      grad.addColorStop(0.75, '#9ea8b0');
      grad.addColorStop(1, '#828c96');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 34, 512, 432);
      // Recessed vertical industrial steel panel lines & rivets
      ctx.strokeStyle = '#606a75';
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 46, 234, 404);
      ctx.strokeRect(266, 46, 234, 404);
      ctx.fillStyle = '#475569';
      [26, 232, 280, 486].forEach(rx => [62, 434].forEach(ry => {
        ctx.beginPath(); ctx.arc(rx, ry, 5, 0, Math.PI * 2); ctx.fill();
      }));
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 466, 512, 46);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(repeatX, 1);
      return tex;
    }

    const matStorWall1 = new THREE.MeshStandardMaterial({ map: createStorageWallTexture(1), roughness: 0.55, metalness: 0.2 });
    const matStorWall2 = new THREE.MeshStandardMaterial({ map: createStorageWallTexture(2), roughness: 0.55, metalness: 0.2 });
    const matStorWall3 = new THREE.MeshStandardMaterial({ map: createStorageWallTexture(3), roughness: 0.55, metalness: 0.2 });
    const matStorBack = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

    const addStorLiner = (x, z, len, rotY, mat) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mat);
      p.position.set(x, H / 2, z);
      p.rotation.y = rotY;
      scene.add(p);
    };

    // North wall liners (left of door: x=40.6..42.0, right of door: x=46.0..58.0)
    addStorLiner(41.3, stor.zMin + 0.03, 1.44, 0, matStorWall1);
    addStorLiner(52.0, stor.zMin + 0.03, 12.04, 0, matStorWall3);
    // West wall liners (above West door: z=46.6..54.0, below West door: z=58.0..60.0)
    addStorLiner(stor.xMin + 0.03, 50.3, 7.46, Math.PI / 2, matStorWall2);
    addStorLiner(stor.xMin + 0.03, 59.0, 2.06, Math.PI / 2, matStorWall1);
    // East wall liners (above East door: z=44.0..50.0, below East door: z=54.0..66.0)
    addStorLiner(stor.xMax - 0.03, 47.0, 6.06, -Math.PI / 2, matStorWall2);
    addStorLiner(stor.xMax - 0.03, 60.0, 12.06, -Math.PI / 2, matStorWall3);
    // South wall liner (x=44.0..58.0)
    addStorLiner(51.0, stor.zMax - 0.03, 14.06, Math.PI, matStorWall3);

    // Small Electrical Wiring Box ('⚡') on North wall right beside the North doorway (exact photo detail!)
    {
      const ec = document.createElement('canvas');
      ec.width = 96; ec.height = 72;
      const ectx = ec.getContext('2d');
      ectx.fillStyle = '#7b848e';
      ectx.fillRect(0, 0, 96, 72);
      ectx.strokeStyle = '#1e293b';
      ectx.lineWidth = 8;
      ectx.strokeRect(4, 4, 88, 64);
      ectx.fillStyle = '#1e293b';
      ectx.font = 'bold 30px sans-serif';
      ectx.textAlign = 'center'; ectx.textBaseline = 'middle';
      ectx.fillText('⚡', 48, 38);
      const wireBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.5, 0.1), matDarkSteel);
      wireBox.position.set(41.3, 1.82, stor.zMin + 0.06);
      scene.add(wireBox);
      const wireFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.58, 0.42),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ec) })
      );
      wireFace.position.set(41.3, 1.82, stor.zMin + 0.115);
      scene.add(wireFace);
    }

    // 8b. NW 45° Diagonal Wall: (38.0, 46.6) -> (40.6, 44.0) (midpoint 39.3, 45.3; inward normal +0.707, +0.707 -> rotY = +PI/4)
    {
      const diagThick = 0.28;
      const nwWall = new THREE.Mesh(
        new THREE.BoxGeometry(3.85, H, diagThick),
        [matStorBack, matStorBack, matStorBack, matStorBack, matStorWall1, matStorBack]
      );
      nwWall.position.set(39.3 - 0.7071 * (diagThick / 2), H / 2, 45.3 - 0.7071 * (diagThick / 2));
      nwWall.rotation.y = Math.PI / 4;
      scene.add(nwWall);
    }

    // 8c. Long SW 45° Diagonal Wall: (38.0, 60.0) -> (44.0, 66.0) (midpoint 41.0, 63.0; inward normal +0.707, -0.707 -> rotY = +3*PI/4)
    {
      const diagThick = 0.28;
      const swWall = new THREE.Mesh(
        new THREE.BoxGeometry(8.68, H, diagThick),
        [matStorBack, matStorBack, matStorBack, matStorBack, matStorWall2, matStorBack]
      );
      swWall.position.set(41.0 - 0.7071 * (diagThick / 2), H / 2, 63.0 + 0.7071 * (diagThick / 2));
      swWall.rotation.y = (3 * Math.PI) / 4;
      scene.add(swWall);
    }

    // Crisp Among Us Sci-Fi Crate & Container Procedural Textures (zero z-fighting!)
    function createGreenCrateTexture(isTop = false) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#3f6a5a';
      ctx.fillRect(0, 0, 256, 256);

      // Outer dark rim & inner beveled frame
      ctx.strokeStyle = '#1f3a31';
      ctx.lineWidth = 16;
      ctx.strokeRect(8, 8, 240, 240);
      ctx.fillStyle = '#4e806d';
      ctx.fillRect(26, 26, 204, 204);
      ctx.strokeStyle = '#2d4f43';
      ctx.lineWidth = 5;
      ctx.strokeRect(26, 26, 204, 204);

      if (isTop) {
        // Subtle inner X-brace & corner bolts on crate lid
        ctx.strokeStyle = '#3b6455';
        ctx.lineWidth = 6;
        ctx.strokeRect(52, 52, 152, 152);
        ctx.fillStyle = '#94a3b8';
        [38, 218].forEach(x => [38, 218].forEach(y => {
          ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
        }));
      } else {
        // Iconic Among Us U-shaped top latch & horizontal seam line!
        ctx.fillStyle = '#2a4a3f';
        ctx.fillRect(20, 62, 216, 10);
        ctx.fillStyle = '#3a6253';
        ctx.beginPath();
        ctx.moveTo(86, 66);
        ctx.lineTo(170, 66);
        ctx.lineTo(154, 130);
        ctx.lineTo(102, 130);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1f3a31';
        ctx.lineWidth = 6;
        ctx.stroke();
        // Metallic handle highlight
        ctx.fillStyle = '#a7c4b8';
        ctx.fillRect(112, 88, 32, 10);
      }
      return new THREE.CanvasTexture(c);
    }

    function createContainerTexture(baseHex, darkHex, accentHex, ribbed = false) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 256, 256);

      if (ribbed) {
        for (let x = 16; x < 240; x += 22) {
          ctx.fillStyle = darkHex;
          ctx.fillRect(x, 16, 8, 224);
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(x + 8, 16, 4, 224);
        }
      } else {
        ctx.fillStyle = darkHex;
        ctx.fillRect(16, 16, 224, 96);
        ctx.fillStyle = baseHex;
        ctx.fillRect(24, 24, 208, 80);
        ctx.fillStyle = accentHex;
        ctx.fillRect(36, 142, 48, 8);
        ctx.fillRect(172, 142, 48, 8);
      }
      ctx.strokeStyle = darkHex;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, 242, 242);
      return new THREE.CanvasTexture(c);
    }

    const texCrateSide = createGreenCrateTexture(false);
    const texCrateTop = createGreenCrateTexture(true);
    const matCrateSide = new THREE.MeshStandardMaterial({ map: texCrateSide, roughness: 0.55, metalness: 0.22 });
    const matCrateTop = new THREE.MeshStandardMaterial({ map: texCrateTop, roughness: 0.52, metalness: 0.25 });
    const matCrateMats = [matCrateSide, matCrateSide, matCrateTop, matCrateTop, matCrateSide, matCrateSide];

    const matContBlue = new THREE.MeshStandardMaterial({
      map: createContainerTexture('#3e6282', '#263e54', '#93c5fd', true),
      metalness: 0.42, roughness: 0.46
    });
    const matContRed = new THREE.MeshStandardMaterial({
      map: createContainerTexture('#82444d', '#542930', '#fca5a5', false),
      metalness: 0.36, roughness: 0.48
    });
    const matContGreen = new THREE.MeshStandardMaterial({
      map: createContainerTexture('#527c6b', '#335246', '#a7f3d0', false),
      metalness: 0.38, roughness: 0.46
    });
    const matBarrelBlue = new THREE.MeshStandardMaterial({ color: 0x4b708f, metalness: 0.45, roughness: 0.38 });
    const matBarrelRed = new THREE.MeshStandardMaterial({ color: 0xc53030, roughness: 0.45 });

    // Clean, zero-z-fighting Among Us sage-green sci-fi crate!
    const createSciFiGreenCrate = (size = 1.05) => {
      const g = new THREE.Group();
      const bodyH = size * 0.84;
      const lidH = size * 0.16;
      // Body sits strictly from y=0 to y=bodyH
      const body = new THREE.Mesh(new THREE.BoxGeometry(size, bodyH, size), matCrateMats);
      body.position.y = bodyH / 2;
      g.add(body);
      // Slightly overhanging lid sits strictly ABOVE body (y=bodyH to y=size) -> ZERO overlapping faces!
      const lid = new THREE.Mesh(new THREE.BoxGeometry(size + 0.05, lidH, size + 0.05), matCrateTop);
      lid.position.y = bodyH + lidH / 2 + 0.002;
      g.add(lid);
      return g;
    };

    // Helper: blue industrial barrel with red stripe & dark top lid (no z-fighting!)
    const addBlueBarrel = (x, z) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.02, 14), matBarrelBlue);
      cyl.position.y = 0.51;
      g.add(cyl);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.418, 0.418, 0.22, 14), matBarrelRed);
      stripe.position.y = 0.62;
      g.add(stripe);
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 14), matDarkSteel);
      topCap.position.y = 1.065;
      g.add(topCap);
      scene.add(g);
    };

    // 1. Left-Back Tall Blue Corrugated Container
    const cb = getBox('stor_cont_blue');
    if (cb) {
      const g = new THREE.Group();
      g.position.set(cb.cx, 0, cb.cz);
      const body = new THREE.Mesh(new THREE.BoxGeometry(cb.hx * 2 - 0.04, 2.2, cb.hz * 2 - 0.04), matContBlue);
      body.position.y = 1.1;
      g.add(body);
      const topRim = new THREE.Mesh(new THREE.BoxGeometry(cb.hx * 2, 0.12, cb.hz * 2), matDarkSteel);
      topRim.position.y = 2.265;
      g.add(topRim);
      scene.add(g);
    }

    // 2. Right-Back Tall Burgundy Container (offset -0.05 Z so zero coplanar face with green container!)
    const cr = getBox('stor_cont_red');
    if (cr) {
      const g = new THREE.Group();
      g.position.set(cr.cx, 0, cr.cz - 0.06);
      const body = new THREE.Mesh(new THREE.BoxGeometry(cr.hx * 2 - 0.04, 2.36, cr.hz * 2 - 0.06), matContRed);
      body.position.y = 1.18;
      g.add(body);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(cr.hx * 2, 0.12, cr.hz * 2 - 0.02), matDarkSteel);
      rim.position.y = 2.425;
      g.add(rim);
      // Angled green crate perched cleanly on top-right
      const topR = createSciFiGreenCrate(0.92);
      topR.position.set(0.32, 2.49, -0.32);
      topR.rotation.y = 0.65;
      g.add(topR);
      scene.add(g);
    }

    // 3. Front-Center MASSIVE Sage-Green Container
    const cg = getBox('stor_cont_green');
    if (cg) {
      const g = new THREE.Group();
      g.position.set(cg.cx, 0, cg.cz + 0.04);
      const body = new THREE.Mesh(new THREE.BoxGeometry(cg.hx * 2 - 0.04, 2.04, cg.hz * 2 - 0.06), matContGreen);
      body.position.y = 1.02;
      g.add(body);
      const band = new THREE.Mesh(new THREE.BoxGeometry(cg.hx * 2, 0.14, cg.hz * 2 - 0.02), matCrateTop);
      band.position.y = 2.115;
      g.add(band);
      // Two angled green crates perched cleanly on top
      const topCenter = createSciFiGreenCrate(1.16);
      topCenter.position.set(-0.12, 2.19, -0.18);
      topCenter.rotation.y = 0.42;
      g.add(topCenter);

      const topLeft = createSciFiGreenCrate(0.94);
      topLeft.position.set(-1.18, 2.19, -0.52);
      topLeft.rotation.y = -0.35;
      g.add(topLeft);
      scene.add(g);

      addFuelCan(cg.cx - cg.hx - 0.35, cg.cz + 0.72, 0.25);
      addBlueBarrel(cg.cx + cg.hx + 0.48, cg.cz + 0.35);
    }

    // 4. Left-side & Front-floor angled green crates (matching screenshot!)
    const cl = getBox('stor_crate_left');
    if (cl) {
      const c = createSciFiGreenCrate(1.08);
      c.position.set(cl.cx, 0, cl.cz);
      c.rotation.y = 0.28;
      scene.add(c);
    }
    const cf = getBox('stor_crate_front');
    if (cf) {
      const c = createSciFiGreenCrate(1.16);
      c.position.set(cf.cx, 0, cf.cz);
      c.rotation.y = 0.55;
      scene.add(c);
    }

    // 5. Top-Left 45° NW Diagonal Wall: 3 Blue Red-Striped Barrels + 1 Green Crate (exact photo lineup!)
    {
      addBlueBarrel(38.65, 47.45);
      addBlueBarrel(39.42, 46.42);
      addBlueBarrel(40.18, 45.62);
    }
    const nwc = getBox('stor_nw_crate');
    if (nwc) {
      const c = createSciFiGreenCrate(1.12);
      c.position.set(nwc.cx, 0, nwc.cz);
      c.rotation.y = -0.25;
      scene.add(c);
    }

    // 6. Bottom-Right Storage Trash Chute with Yellow-Black Hazard Floor Border & Black Wall Pull Lever!
    {
      const hc = document.createElement('canvas');
      hc.width = 256; hc.height = 256;
      const hctx = hc.getContext('2d');
      hctx.fillStyle = '#facc15';
      hctx.fillRect(0, 0, 256, 256);
      hctx.fillStyle = '#0f172a';
      for (let i = -256; i < 512; i += 38) {
        hctx.beginPath();
        hctx.moveTo(i, 0); hctx.lineTo(i + 18, 0); hctx.lineTo(i - 238, 256); hctx.lineTo(i - 256, 256);
        hctx.closePath(); hctx.fill();
      }
      hctx.fillStyle = '#5a636e';
      hctx.fillRect(30, 30, 196, 196);
      hctx.strokeStyle = '#1e293b';
      hctx.lineWidth = 10;
      hctx.strokeRect(30, 30, 196, 196);
      const chutePos = { x: 56.3, z: 64.7 };
      const chuteFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(2.9, 2.2),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc) })
      );
      chuteFloor.rotation.x = -Math.PI / 2;
      chuteFloor.position.set(chutePos.x, 0.025, chutePos.z);
      scene.add(chuteFloor);

      // Detailed Black Pull-Lever on East wall right above the Trash Chute!
      const leverMount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.34), matDarkSteel);
      leverMount.position.set(stor.xMax - 0.1, 1.42, 63.1);
      scene.add(leverMount);
      const leverArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8), matTrimDark);
      leverArm.position.set(stor.xMax - 0.28, 1.54, 63.1);
      leverArm.rotation.z = 0.65;
      scene.add(leverArm);
      const leverHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.18, 10), matDarkSteel);
      leverHandle.position.set(stor.xMax - 0.42, 1.66, 63.1);
      leverHandle.rotation.x = Math.PI / 2;
      scene.add(leverHandle);
    }

    // 7. Top-Right Mop Bucket & Wooden Mop tucked cleanly in NE corner (exact photo match!)
    {
      const mp = { x: 57.15, z: 44.85 };
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.46, 12), matLightSteel);
      bucket.position.set(mp.x, 0.23, mp.z);
      scene.add(bucket);
      const mopStick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.48, 8), matWoodCrate);
      mopStick.position.set(mp.x + 0.08, 0.78, mp.z);
      mopStick.rotation.z = -0.24;
      scene.add(mopStick);
    }
  }

  // ================= 9. ADMIN (관리실 — Photo-Accurate 3-Booth Green Monitors + 3 Red Chairs + O2 Corner + Large Central Skeld Map Table!) =================
  {
    const adm = MAP.ADMIN_SHAPE;
    const matAdminWall = new THREE.MeshStandardMaterial({ color: 0x7b8994, roughness: 0.5, metalness: 0.22 });
    const matAdminWallDark = new THREE.MeshStandardMaterial({ color: 0x2b3640, roughness: 0.55, metalness: 0.35 });
    const matRedChair = new THREE.MeshStandardMaterial({ color: 0xa6293d, roughness: 0.58, metalness: 0.1 });
    const matRedChairDark = new THREE.MeshStandardMaterial({ color: 0x6f1927, roughness: 0.62 });
    const matTableTop = new THREE.MeshStandardMaterial({ color: 0x5c6f6d, metalness: 0.35, roughness: 0.42 });
    const matTableBase = new THREE.MeshStandardMaterial({ color: 0x334042, metalness: 0.48, roughness: 0.45 });

    // 9a. Clean Slate-Steel Wall Liners & SE 45° Bevel Wall: (62.0, 39.6) -> (59.6, 42.0)
    const addAdmLiner = (x, z, len, rotY) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), matAdminWall);
      p.position.set(x, H / 2, z);
      p.rotation.y = rotY;
      scene.add(p);
    };
    addAdmLiner(56.0, adm.zMin + 0.03, 12.04, 0);               // North wall
    addAdmLiner(adm.xMin + 0.03, 39.0, 6.04, Math.PI / 2);      // West wall below NW doorway (z = 36..42)
    addAdmLiner(adm.xMax - 0.03, 35.8, 7.64, -Math.PI / 2);     // East wall above SE bevel (z = 32..39.6)
    addAdmLiner(54.8, adm.zMax - 0.03, 9.64, Math.PI);          // South wall left of SE bevel (x = 50..59.6)

    // SE 45° Corner Bevel Wall: (62.0, 39.6) -> (59.6, 42.0) (midpoint 60.8, 40.8; inward normal -0.707, -0.707 -> rotY = -3*PI/4)
    {
      const bevelThick = 0.28;
      const seBevel = new THREE.Mesh(
        new THREE.BoxGeometry(3.55, H, bevelThick),
        [matAdminWallDark, matAdminWallDark, matAdminWallDark, matAdminWallDark, matAdminWall, matAdminWallDark]
      );
      seBevel.position.set(60.8 + 0.7071 * (bevelThick / 2), H / 2, 40.8 + 0.7071 * (bevelThick / 2));
      seBevel.rotation.y = -(3 * Math.PI) / 4;
      scene.add(seBevel);
    }

    // 9b. North-West Wi-Fi Upload Panel (right beside NW entrance!)
    {
      const wc = document.createElement('canvas');
      wc.width = 160; wc.height = 128;
      const wctx = wc.getContext('2d');
      wctx.fillStyle = '#2b323c';
      wctx.fillRect(0, 0, 160, 128);
      wctx.strokeStyle = '#cbd5e1';
      wctx.lineWidth = 5;
      [18, 32, 46].forEach(r => {
        wctx.beginPath(); wctx.arc(80, 86, r, Math.PI * 1.22, Math.PI * 1.78); wctx.stroke();
      });
      wctx.fillStyle = '#e2e8f0';
      wctx.beginPath(); wctx.arc(80, 88, 6, 0, Math.PI * 2); wctx.fill();
      wctx.fillStyle = '#ef4444';
      wctx.beginPath(); wctx.arc(136, 108, 6, 0, Math.PI * 2); wctx.fill();

      const wf = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.76, 0.12), matDarkSteel);
      wf.position.set(51.1, 1.85, adm.zMin + 0.08);
      scene.add(wf);
      const wFace = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wc) }));
      wFace.position.set(51.1, 1.85, adm.zMin + 0.145);
      scene.add(wFace);
    }

    // 9c. North Wall 3 Partitioned Green Monitor Workstations + 3 Crimson Swivel Chairs (middle chair rotated sideways!)
    {
      function createGreenBoothTexture(variant) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 144;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#14533a';
        ctx.fillRect(0, 0, 256, 144);
        ctx.fillStyle = '#5eead4';
        ctx.fillRect(8, 8, 240, 128);
        ctx.fillStyle = '#15803d';
        ctx.strokeStyle = '#065f46';
        ctx.lineWidth = 3;
        if (variant === 0) {
          // Bar chart left + 4 circular gauges right
          for (let i = 0; i < 8; i++) {
            const bh = 28 + ((i * 23) % 72);
            ctx.fillRect(18 + i * 13, 124 - bh, 8, bh);
          }
          [[158, 46], [212, 46], [158, 98], [212, 98]].forEach(([gx, gy]) => {
            ctx.beginPath(); ctx.arc(gx, gy, 20, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 12, gy - 10); ctx.stroke();
          });
        } else if (variant === 1) {
          // Data grid panels & text readouts
          ctx.strokeRect(18, 20, 102, 104);
          ctx.strokeRect(134, 20, 104, 104);
          for (let ly = 34; ly <= 108; ly += 14) {
            ctx.fillRect(26, ly, 82, 6);
            ctx.fillRect(142, ly, 84, 6);
          }
        } else {
          // Crewmate oval scan + system status circles
          ctx.beginPath(); ctx.ellipse(68, 72, 28, 42, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillRect(118, 28, 114, 10);
          ctx.fillRect(118, 48, 92, 8);
          ctx.beginPath(); ctx.arc(146, 94, 22, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(204, 94, 22, 0, Math.PI * 2); ctx.stroke();
        }
        return new THREE.CanvasTexture(c);
      }

      const boothStartX = 52.3;
      const boothW = 2.4;

      // 4 Dark Vertical Divider Ribs flanking the 3 computer booths!
      for (let i = 0; i <= 3; i++) {
        const rx = boothStartX + i * boothW;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.75, 0.95), matAdminWallDark);
        rib.position.set(rx, 1.375, adm.zMin + 0.48);
        scene.add(rib);
      }

      const addRedSwivelChair = (cx, cz, rotY = 0) => {
        const cg = new THREE.Group();
        cg.position.set(cx, 0, cz);
        cg.rotation.y = rotY;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 12), matDarkSteel);
        base.position.y = 0.04;
        cg.add(base);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), matMidSteel);
        stem.position.y = 0.25;
        cg.add(stem);
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.68), matRedChair);
        seat.position.y = 0.52;
        cg.add(seat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.88, 0.2), matRedChair);
        back.position.set(0, 0.96, 0.28);
        cg.add(back);
        const backTrim = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.12, 0.22), matRedChairDark);
        backTrim.position.set(0, 1.42, 0.28);
        cg.add(backTrim);
        scene.add(cg);
      };

      for (let i = 0; i < 3; i++) {
        const bx = boothStartX + (i + 0.5) * boothW;
        // Recessed workstation desk & keyboard console
        const desk = new THREE.Mesh(new THREE.BoxGeometry(boothW - 0.18, 0.88, 0.78), matAdminWallDark);
        desk.position.set(bx, 0.44, adm.zMin + 0.42);
        scene.add(desk);
        const kbdStrip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.24), matGlowGreen);
        kbdStrip.position.set(bx, 0.9, adm.zMin + 0.58);
        scene.add(kbdStrip);

        // Glowing Mint-Green Wide Monitor
        const monFrame = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.08, 0.18), matDarkSteel);
        monFrame.position.set(bx, 1.66, adm.zMin + 0.2);
        scene.add(monFrame);
        const monScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(1.8, 0.92),
          new THREE.MeshBasicMaterial({ map: createGreenBoothTexture(i) })
        );
        monScreen.position.set(bx, 1.66, adm.zMin + 0.3);
        scene.add(monScreen);

        // 3 Iconic Red Swivel Chairs — middle chair swiveled sideways just like the photo!
        const chairRot = i === 1 ? 1.32 : 0;
        addRedSwivelChair(bx, adm.zMin + 1.38, chairRot);
      }
    }

    // 9d. North-East 'O2' Wall Keypad + Silver Diamond-Plate Floor Corner + Vertical Pipe!
    {
      // Silver metal floor plate in NE corner (x = 59.7..62.0, z = 32.0..34.4)
      const dc = document.createElement('canvas');
      dc.width = 128; dc.height = 128;
      const dctx = dc.getContext('2d');
      dctx.fillStyle = '#9aa6b0';
      dctx.fillRect(0, 0, 128, 128);
      dctx.fillStyle = '#6c7985';
      for (let y = 8; y < 128; y += 16) {
        for (let x = 8; x < 128; x += 16) {
          dctx.fillRect(x, y, 6, 3);
          dctx.fillRect(x + 8, y + 8, 3, 6);
        }
      }
      dctx.strokeStyle = '#cbd5e1';
      dctx.lineWidth = 6;
      dctx.strokeRect(3, 3, 122, 122);
      const metalTile = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 2.4),
        new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(dc), metalness: 0.45, roughness: 0.4 })
      );
      metalTile.rotation.x = -Math.PI / 2;
      metalTile.position.set(60.85, 0.02, 33.2);
      scene.add(metalTile);

      // Vertical corner pipe
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, H, 14), matLightSteel);
      pipe.position.set(61.68, H / 2, 32.32);
      scene.add(pipe);

      // Wall 'O2' Label + Keypad Panel
      const oc = document.createElement('canvas');
      oc.width = 160; oc.height = 200;
      const octx = oc.getContext('2d');
      octx.fillStyle = '#808d99';
      octx.fillRect(0, 0, 160, 200);
      octx.fillStyle = '#f8fafc';
      octx.font = '900 54px sans-serif';
      octx.textAlign = 'center'; octx.textBaseline = 'middle';
      octx.fillText('O₂', 80, 52);
      octx.fillStyle = '#1e293b';
      octx.fillRect(36, 98, 88, 84);
      octx.fillStyle = '#94a3b8';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          octx.fillRect(46 + c * 24, 108 + r * 22, 18, 16);
        }
      }
      const o2Panel = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 1.45),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(oc) })
      );
      o2Panel.position.set(60.6, 1.75, adm.zMin + 0.08);
      scene.add(o2Panel);
    }

    // 9e. Octagonal Darker-Mauve Floor Trim Framing the Iconic Central Admin Map Table!
    {
      const cx = 56.0, cz = 37.8;
      const makeOctShape = (rx, rz, cut) => {
        const s = new THREE.Shape();
        s.moveTo(-rx + cut, -rz);
        s.lineTo(rx - cut, -rz);
        s.lineTo(rx, -rz + cut);
        s.lineTo(rx, rz - cut);
        s.lineTo(rx - cut, rz);
        s.lineTo(-rx + cut, rz);
        s.lineTo(-rx, rz - cut);
        s.lineTo(-rx, -rz + cut);
        s.closePath();
        return s;
      };
      const outer = makeOctShape(3.65, 2.25, 1.15);
      const hole = makeOctShape(3.35, 1.98, 1.0);
      outer.holes.push(hole);
      const ringGeo = new THREE.ShapeGeometry(outer);
      ringGeo.rotateX(Math.PI / 2);
      const ringMesh = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: 0x593a44, side: THREE.DoubleSide })
      );
      ringMesh.position.set(cx, 0.018, cz);
      scene.add(ringMesh);
    }

    // 9f. Iconic Large Central Admin Map Table (Left Map Button + Center Green Skeld Schematic + Right Card Swipe Reader!)
    {
      const tb = getBox('admin_table');
      if (tb) {
        const g = new THREE.Group();
        g.position.set(tb.cx, 0, tb.cz);
        const w = tb.hx * 2;
        const d = tb.hz * 2;

        // Heavy slate-steel base pedestal & wide tabletop
        const base = new THREE.Mesh(new THREE.BoxGeometry(w - 0.35, 0.84, d - 0.28), matTableBase);
        base.position.y = 0.42;
        g.add(base);

        const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), matTableTop);
        top.position.y = 0.92;
        g.add(top);

        // Center Glowing Emerald-Green Skeld Ship Blueprint Screen!
        const mc = document.createElement('canvas');
        mc.width = 512; mc.height = 256;
        const mctx = mc.getContext('2d');
        mctx.fillStyle = '#15803d';
        mctx.fillRect(0, 0, 512, 256);
        // Fine glowing grid
        mctx.strokeStyle = 'rgba(134, 239, 172, 0.28)';
        mctx.lineWidth = 2;
        for (let x = 0; x <= 512; x += 24) { mctx.beginPath(); mctx.moveTo(x, 0); mctx.lineTo(x, 256); mctx.stroke(); }
        for (let y = 0; y <= 256; y += 24) { mctx.beginPath(); mctx.moveTo(0, y); mctx.lineTo(512, y); mctx.stroke(); }
        // Crisp glowing Skeld ship schematic outline!
        mctx.strokeStyle = '#dcfce7';
        mctx.lineWidth = 5;
        // Cafeteria octagon
        mctx.strokeRect(216, 40, 86, 72);
        // Upper/Lower Engine + Reactor + Security
        mctx.strokeRect(110, 44, 56, 44);
        mctx.strokeRect(56, 98, 42, 62);
        mctx.strokeRect(110, 166, 56, 46);
        mctx.strokeRect(142, 114, 38, 34);
        // MedBay + Electrical + Storage + Admin
        mctx.strokeRect(174, 88, 36, 44);
        mctx.strokeRect(178, 154, 42, 42);
        mctx.strokeRect(226, 146, 62, 66);
        mctx.strokeRect(298, 118, 52, 42);
        // Weapons + O2 + Nav + Shields + Comms
        mctx.strokeRect(326, 44, 52, 56);
        mctx.strokeRect(334, 108, 32, 34);
        mctx.strokeRect(416, 104, 42, 48);
        mctx.strokeRect(344, 158, 50, 44);
        mctx.strokeRect(300, 186, 40, 32);

        const mapScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(2.35, 1.24),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(mc) })
        );
        mapScreen.rotation.x = -Math.PI / 2;
        mapScreen.position.set(0, 1.01, 0);
        g.add(mapScreen);

        // Subtle animated green-cyan hologram shimmer above the ship blueprint
        const holo = new THREE.Mesh(
          new THREE.CylinderGeometry(0.65, 0.85, 0.36, 18, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
        );
        holo.position.set(0, 1.22, 0);
        g.add(holo);
        animated.adminHolo = holo;

        // Left End of Table: Admin Live Map Activation Console (grey pad + bright green button!)
        const leftUnit = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 1.26), matDarkSteel);
        leftUnit.position.set(-1.62, 1.03, 0);
        g.add(leftUnit);
        const leftPad = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.62), matLightSteel);
        leftPad.position.set(-1.62, 1.08, -0.24);
        g.add(leftPad);
        const leftGreenBtn = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), matGlowGreen);
        leftGreenBtn.position.set(-1.62, 1.09, 0.34);
        g.add(leftGreenBtn);

        // Right End of Table: Card Swipe Terminal (keypad + dark card slot + green/red LEDs!)
        const rightUnit = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 1.24), matDarkSteel);
        rightUnit.position.set(1.62, 1.05, 0);
        g.add(rightUnit);
        const cardSlot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.56), matMidSteel);
        cardSlot.position.set(1.76, 1.16, -0.22);
        g.add(cardSlot);
        const cardLedG = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), matGlowGreen);
        cardLedG.position.set(1.52, 1.15, 0.38);
        g.add(cardLedG);
        const cardLedR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), matGlowRed);
        cardLedR.position.set(1.52, 1.15, 0.22);
        g.add(cardLedR);

        scene.add(g);
      }
    }
  }

  // ================= 10. WEAPONS (무기고 — Photo-Accurate 45° Glass Space Window + Cream Deck + Red Rails + Pipes + Gunner Chair & Green Hologram!) =================
  {
    const wp = MAP.WEAPONS_SHAPE;
    const matWeapTan = new THREE.MeshStandardMaterial({ color: 0x918b7a, roughness: 0.6, metalness: 0.12 });
    const matWeapRail = new THREE.MeshStandardMaterial({ color: 0xa6323a, metalness: 0.45, roughness: 0.36 });
    const matPipePlum = new THREE.MeshStandardMaterial({ color: 0x5d2440, metalness: 0.35, roughness: 0.48 });
    const matPipeRivet = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.4, roughness: 0.35 });
    const matSiloSlate = new THREE.MeshStandardMaterial({ color: 0x454c61, metalness: 0.55, roughness: 0.4 });
    const matSiloVent = new THREE.MeshBasicMaterial({ color: 0xe06c58 });
    const matTurretBase = new THREE.MeshStandardMaterial({ color: 0x778998, metalness: 0.48, roughness: 0.38 });
    const matSeatNavy = new THREE.MeshStandardMaterial({ color: 0x263f63, roughness: 0.58, metalness: 0.15 });
    const matWinGlass = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.14,
      roughness: 0.06,
      metalness: 0.15,
      depthWrite: false
    });

    // 10a. NE 45° REAL SEE-THROUGH PANORAMIC GLASS WINDOW: (74.0, 2.0) -> (82.0, 10.0)
    {
      const winGroup = new THREE.Group();
      winGroup.position.set(78.0, 0, 6.0);
      winGroup.rotation.y = -Math.PI / 4; // Local +Z faces SW into Weapons; Local +X runs NW->SE!

      const span = 11.45;
      const sillH = 0.96;
      const topY = 3.16;
      const paneH = topY - sillH;

      // Lower sill & upper header
      const sill = new THREE.Mesh(new THREE.BoxGeometry(span, sillH, 0.38), matDarkSteel);
      sill.position.set(0, sillH / 2, -0.18);
      winGroup.add(sill);

      const sillLedge = new THREE.Mesh(new THREE.BoxGeometry(span, 0.1, 0.48), matMidSteel);
      sillLedge.position.set(0, sillH, -0.16);
      winGroup.add(sillLedge);

      const header = new THREE.Mesh(new THREE.BoxGeometry(span, H - topY, 0.42), matDarkSteel);
      header.position.set(0, topY + (H - topY) / 2, -0.18);
      winGroup.add(header);

      // End posts + center divider mullion (2 huge panoramic glass panes matching the photo!)
      [-span / 2 + 0.15, -span / 2 + 4.2, span / 2 - 1.4, span / 2 - 0.15].forEach(mx => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, paneH + 0.04, 0.34), matDarkSteel);
        post.position.set(mx, sillH + paneH / 2, -0.18);
        winGroup.add(post);
      });

      // Real see-through glass plane (stars & 3D asteroids drift live outside!)
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(span - 0.3, paneH), matWinGlass);
      glass.position.set(0, sillH + paneH / 2, -0.16);
      winGroup.add(glass);

      // Far-East End White Divert-Power Panel right beside the right window post (from photo!)
      const pStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), matWeapTan);
      pStand.position.set(span / 2 - 0.85, 0.675, 0.16);
      winGroup.add(pStand);
      const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.12), matDarkSteel);
      pFrame.position.set(span / 2 - 0.85, 1.48, 0.16);
      winGroup.add(pFrame);
      const pScreen = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.14), matWhiteSheet);
      pScreen.position.set(span / 2 - 0.85, 1.48, 0.17);
      winGroup.add(pScreen);

      scene.add(winGroup);
    }

    // 10b. SW 45° Corner Bevel Wall: (66.0, 17.6) -> (68.4, 20.0)
    {
      const bevel = new THREE.Mesh(new THREE.BoxGeometry(3.55, H, 0.28), matDarkSteel);
      bevel.position.set(67.2 - 0.1, H / 2, 18.8 + 0.1);
      bevel.rotation.y = 3 * Math.PI / 4;
      scene.add(bevel);
    }

    // 10c. North Wall Warm Tan Cabinet Bulkhead + Wi-Fi Download Data Panel (above Floor Vent!)
    {
      const northLiner = new THREE.Mesh(new THREE.PlaneGeometry(8.0, H), matWeapTan);
      northLiner.position.set(70.0, H / 2, wp.zMin + 0.04);
      scene.add(northLiner);

      // Wi-Fi Download Screen Texture
      const wc = document.createElement('canvas');
      wc.width = 160; wc.height = 128;
      const wctx = wc.getContext('2d');
      wctx.fillStyle = '#2b323c';
      wctx.fillRect(0, 0, 160, 128);
      wctx.strokeStyle = '#cbd5e1';
      wctx.lineWidth = 5;
      [18, 32, 46].forEach(r => {
        wctx.beginPath();
        wctx.arc(80, 86, r, Math.PI * 1.22, Math.PI * 1.78);
        wctx.stroke();
      });
      wctx.fillStyle = '#e2e8f0';
      wctx.beginPath(); wctx.arc(80, 88, 6, 0, Math.PI * 2); wctx.fill();
      wctx.fillStyle = '#ef4444';
      wctx.beginPath(); wctx.arc(136, 108, 6, 0, Math.PI * 2); wctx.fill();

      const wifiBox = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 0.14), matDarkSteel);
      wifiBox.position.set(72.1, 1.85, wp.zMin + 0.08);
      scene.add(wifiBox);
      const wifiFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.88, 0.7),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wc) })
      );
      wifiFace.position.set(72.1, 1.85, wp.zMin + 0.155);
      scene.add(wifiFace);
    }

    // 10d. Raised Warm Cream/Beige Walkway Deck (leaves NW, SW, SE pits visibly sunken!)
    {
      const dc = document.createElement('canvas');
      dc.width = 256; dc.height = 256;
      const dctx = dc.getContext('2d');
      dctx.fillStyle = '#cfc9b8';
      dctx.fillRect(0, 0, 256, 256);
      dctx.strokeStyle = 'rgba(120, 113, 98, 0.25)';
      dctx.lineWidth = 3;
      for (let y = 0; y <= 256; y += 32) {
        dctx.beginPath(); dctx.moveTo(0, y); dctx.lineTo(256, y); dctx.stroke();
      }
      const deckTex = new THREE.CanvasTexture(dc);
      deckTex.wrapS = THREE.RepeatWrapping;
      deckTex.wrapT = THREE.RepeatWrapping;
      deckTex.repeat.set(0.5, 0.5);
      const matCreamDeck = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.65, metalness: 0.08 });
      const matDeckEdge = new THREE.MeshStandardMaterial({ color: 0x5c5749, roughness: 0.6, metalness: 0.3 });

      // Single clean 2D polygon tracing the exact walkable cream walkway around the 3 pits!
      // Remember: Shape (x, y) rotated X by +PI/2 maps (x, y) -> world (x, z)!
      const deckShape = new THREE.Shape();
      deckShape.moveTo(70.2, 2.0);
      deckShape.lineTo(74.0, 2.0);
      deckShape.lineTo(82.0, 10.0);
      deckShape.lineTo(82.0, 12.8);
      deckShape.lineTo(76.6, 12.8);
      deckShape.lineTo(76.6, 20.0);
      deckShape.lineTo(71.6, 20.0);
      deckShape.lineTo(71.6, 16.4);
      deckShape.lineTo(66.0, 16.4);
      deckShape.lineTo(66.0, 11.2);
      deckShape.lineTo(70.2, 11.2);
      deckShape.closePath();

      const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.028, bevelEnabled: false });
      deckGeo.rotateX(Math.PI / 2);
      const deckMesh = new THREE.Mesh(deckGeo, [matCreamDeck, matDeckEdge]);
      deckMesh.position.y = 0.032;
      scene.add(deckMesh);

      // Subtle painted circular deck ring around the central Gunner Turret Platform (matching photo!)
      const plazaRing = new THREE.Mesh(
        new THREE.RingGeometry(2.85, 3.02, 42),
        new THREE.MeshBasicMaterial({ color: 0x9c9583, side: THREE.DoubleSide })
      );
      plazaRing.rotation.x = -Math.PI / 2;
      plazaRing.position.set(73.8, 0.036, 11.2);
      scene.add(plazaRing);
    }

    // 10e. Iconic Crimson-Red Tubular Safety Handrails around NW, SW, and SE Pits!
    function addCrimsonRail(x1, z1, x2, z2) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const ang = -Math.atan2(z2 - z1, x2 - x1);

      const rg = new THREE.Group();
      rg.position.set(mx, 0, mz);
      rg.rotation.y = ang;

      // Top & mid horizontal bars
      [0.88, 0.48].forEach(ry => {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len + 0.06, 8), matWeapRail);
        bar.rotation.z = Math.PI / 2;
        bar.position.y = ry;
        rg.add(bar);
      });

      // Vertical posts every ~1.2m
      const posts = Math.max(2, Math.round(len / 1.2) + 1);
      for (let i = 0; i < posts; i++) {
        const px = -len / 2 + (len * i) / (posts - 1);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.9, 8), matWeapRail);
        post.position.set(px, 0.45, 0);
        rg.add(post);
      }
      scene.add(rg);
    }
    // NW pit rails
    addCrimsonRail(66.15, 11.15, 70.15, 11.15);
    addCrimsonRail(70.15, 11.15, 70.15, 2.15);
    // SW pit rails
    addCrimsonRail(66.15, 16.45, 71.55, 16.45);
    addCrimsonRail(71.55, 16.45, 71.55, 19.85);
    // SE pit rails
    addCrimsonRail(76.65, 19.85, 76.65, 12.85);
    addCrimsonRail(76.65, 12.85, 81.85, 12.85);

    // 10f. Giant Burgundy Riveted Pipes & Ribbed Domed Weapon Silo in the 3 Sunken Pits!
    {
      // NW Pit Giant Ribbed Weapon Silo (top-left of photo!)
      const siloG = new THREE.Group();
      siloG.position.set(67.7, 0, 3.6);
      const siloBase = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.24, 1.9, 16), matSiloSlate);
      siloBase.position.y = 0.95;
      siloG.add(siloBase);
      const siloDome = new THREE.Mesh(new THREE.SphereGeometry(1.18, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), matSiloSlate);
      siloDome.position.y = 1.9;
      siloG.add(siloDome);
      // Glowing warm coral-orange vertical vent slits on dome!
      for (let s = 0; s < 8; s++) {
        const a = (s / 8) * Math.PI * 2;
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), matSiloVent);
        slit.position.set(Math.cos(a) * 1.06, 2.22, Math.sin(a) * 1.06);
        slit.rotation.y = -a;
        siloG.add(slit);
      }
      scene.add(siloG);

      // NW Pit Huge Burgundy Riveted Pipe Trunk running along West wall behind rail!
      const nwPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 6.8, 14), matPipePlum);
      nwPipe.rotation.x = Math.PI / 2;
      nwPipe.position.set(67.5, 0.86, 7.6);
      scene.add(nwPipe);
      for (let rz = 4.9; rz <= 10.4; rz += 1.05) {
        const riv = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), matPipeRivet);
        riv.position.set(67.5, 1.66, rz);
        scene.add(riv);
        const rivSide = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), matPipeRivet);
        rivSide.position.set(68.26, 1.12, rz);
        scene.add(rivSide);
      }
      // Elbow branch toward silo
      const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.7, 12), matPipePlum);
      elbow.rotation.z = Math.PI / 2;
      elbow.position.set(68.8, 0.72, 5.2);
      scene.add(elbow);

      // SW Pit Pipe Continuation
      const swPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 2.8, 12), matPipePlum);
      swPipe.rotation.x = Math.PI / 2;
      swPipe.position.set(67.4, 0.68, 17.8);
      scene.add(swPipe);

      // SE Pit Massive Curved Burgundy Riveted Conduit Pipe (bottom-right of photo!)
      const seCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(81.5, 0.88, 14.3),
        new THREE.Vector3(78.9, 0.88, 15.6),
        new THREE.Vector3(78.3, 0.88, 17.8),
        new THREE.Vector3(80.6, 0.88, 19.6)
      ]);
      const sePipe = new THREE.Mesh(new THREE.TubeGeometry(seCurve, 22, 0.78, 12, false), matPipePlum);
      scene.add(sePipe);
      for (let t = 0.08; t <= 0.92; t += 0.14) {
        const pt = seCurve.getPoint(t);
        const riv = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), matPipeRivet);
        riv.position.set(pt.x, pt.y + 0.76, pt.z);
        scene.add(riv);
      }
    }

    // 10g. Centerpiece: Circular Gunner Turret Platform + 3 Red Conduits + Swivel Seat + Dual Red Joysticks + Floating Green Hologram!
    {
      const tc = getCircle('weap_turret');
      if (tc) {
        const tg = new THREE.Group();
        tg.position.set(tc.x, 0.05, tc.z);
        // Face North-East (+X, -Z) directly toward the 45° panoramic space window!
        tg.rotation.y = (3 * Math.PI) / 4;

        // Stepped metallic circular platform
        const lowerStep = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.78, 0.14, 28), matMidSteel);
        lowerStep.position.y = 0.07;
        tg.add(lowerStep);

        const upperDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.58, 0.14, 28), matTurretBase);
        upperDeck.position.y = 0.2;
        tg.add(upperDeck);

        // Radial red indicator strips on circular platform top (matching photo!)
        for (let r = 0; r < 8; r++) {
          const ang = (r / 8) * Math.PI * 2;
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.42), matWeapRail);
          strip.position.set(Math.sin(ang) * 1.12, 0.28, Math.cos(ang) * 1.12);
          strip.rotation.y = ang;
          tg.add(strip);
        }

        // 3 Curved Red/Burgundy Energy Conduits clamping onto the circular platform!
        [0.45, 2.55, 4.65].forEach(ang => {
          const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.13, 8, 12, Math.PI), matWeapRail);
          clamp.position.set(Math.sin(ang) * 1.54, 0.14, Math.cos(ang) * 1.54);
          clamp.rotation.y = ang + Math.PI / 2;
          tg.add(clamp);
        });

        // Dark-Blue Armored Swivel Gunner Chair facing NE (+Z in local group)
        const chairPed = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.34, 12), matDarkSteel);
        chairPed.position.set(0, 0.42, -0.18);
        tg.add(chairPed);
        const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.2, 0.78), matSeatNavy);
        seatBase.position.set(0, 0.66, -0.14);
        tg.add(seatBase);
        const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.96, 0.24), matSeatNavy);
        seatBack.position.set(0, 1.14, -0.46);
        seatBack.rotation.x = -0.14;
        tg.add(seatBack);
        [-0.44, 0.44].forEach(ax => {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.68), matSeatNavy);
          arm.position.set(ax, 0.84, -0.16);
          tg.add(arm);
        });

        // Two Upright Crimson Control Joysticks in front of the seat!
        [-0.24, 0.24].forEach(jx => {
          const jBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 10), matDarkSteel);
          jBase.position.set(jx, 0.34, 0.62);
          tg.add(jBase);
          const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.62, 10), matWeapRail);
          stick.position.set(jx, 0.68, 0.66);
          stick.rotation.x = 0.12;
          tg.add(stick);
          const grip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), matFuelRed);
          grip.position.set(jx, 1.0, 0.7);
          tg.add(grip);
        });

        // Floating Translucent Neon-Green Holographic Asteroid Targeting Screen!
        const hc = document.createElement('canvas');
        hc.width = 256; hc.height = 200;
        const hctx = hc.getContext('2d');
        hctx.fillStyle = 'rgba(74, 222, 128, 0.26)';
        hctx.fillRect(10, 10, 236, 180);
        // Glowing corner brackets
        hctx.strokeStyle = '#86efac';
        hctx.lineWidth = 6;
        [[10, 10, 1, 1], [246, 10, -1, 1], [10, 190, 1, -1], [246, 190, -1, -1]].forEach(([bx, by, dx, dy]) => {
          hctx.beginPath();
          hctx.moveTo(bx + dx * 28, by);
          hctx.lineTo(bx, by);
          hctx.lineTo(bx, by + dy * 28);
          hctx.stroke();
        });
        // Center targeting crosshair & asteroid silhouette
        hctx.strokeStyle = '#4ade80';
        hctx.lineWidth = 4;
        hctx.beginPath();
        hctx.arc(128, 100, 38, 0, Math.PI * 2);
        hctx.moveTo(72, 100); hctx.lineTo(184, 100);
        hctx.moveTo(128, 46); hctx.lineTo(128, 154);
        hctx.stroke();
        // Horizontal hologram scanlines
        hctx.fillStyle = 'rgba(187, 247, 208, 0.16)';
        for (let sy = 16; sy < 188; sy += 10) {
          hctx.fillRect(14, sy, 228, 3);
        }

        const holoScreen = new THREE.Mesh(
          new THREE.PlaneGeometry(1.95, 1.52),
          new THREE.MeshBasicMaterial({
            map: new THREE.CanvasTexture(hc),
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            depthWrite: false
          })
        );
        holoScreen.position.set(0, 1.78, 1.48);
        tg.add(holoScreen);
        animated.weaponsHolo = holoScreen;

        scene.add(tg);
      }
    }
  }

  // ================= 11. O2 (산소 공급실 — Photo-Accurate Glass Tree Terrarium + O2 Keypad + 6 Spinning Green Fans + Leaf Chute + 3 Twin Oxygen Tanks over Glowing Green Hydroponic Trough!) =================
  {
    const o2 = MAP.O2_SHAPE;
    const matO2Wall = new THREE.MeshStandardMaterial({ color: 0xb7c7c2, roughness: 0.5, metalness: 0.14 });
    const matO2Dark = new THREE.MeshStandardMaterial({ color: 0x354240, roughness: 0.55, metalness: 0.3 });
    const matO2Metal = new THREE.MeshStandardMaterial({ color: 0x8da6ab, metalness: 0.4, roughness: 0.38 });
    const matO2FanBlade = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x15803d, emissiveIntensity: 0.35, roughness: 0.4 });
    const matO2Glass = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.32,
      roughness: 0.1,
      metalness: 0.18,
      depthWrite: false
    });

    // Glowing Emerald Hydroponic Algae/Plant Floor Window Texture!
    function createHydroponicTex() {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#14533c');
      g.addColorStop(0.55, '#2b8a62');
      g.addColorStop(1, '#1d6b4d');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 128);
      // Leafy glowing botanical flecks inside glass planter
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(134, 239, 172, 0.55)' : 'rgba(74, 222, 128, 0.38)';
        ctx.beginPath();
        ctx.arc(16 + ((i * 53) % 224), 18 + ((i * 29) % 92), 5 + (i % 6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 246, 118);
      return new THREE.CanvasTexture(c);
    }
    const matHydroFloor = new THREE.MeshBasicMaterial({ map: createHydroponicTex() });

    const addO2Liner = (x, z, len, rotY, mat = matO2Wall) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mat);
      p.position.set(x, H / 2, z);
      p.rotation.y = rotY;
      scene.add(p);
    };

    // 11a. Perimeter Clean Lab Walls + NW 45° Fan & Leaf-Filter Wall!
    addO2Liner(67.8, o2.zMin + 0.03, 4.44, 0);                    // North wall (x = 65.6..70.0)
    addO2Liner(o2.xMin + 0.03, 29.8, 4.44, Math.PI / 2);          // West wall below NW diag (z = 27.6..32.0)
    addO2Liner(66.0, o2.zMax - 0.03, 8.04, Math.PI, matO2Dark);   // South wall (x = 62..70)
    addO2Liner(o2.xMax - 0.03, 25.0, 2.04, -Math.PI / 2);         // East wall above doorway (z = 24..26)
    addO2Liner(o2.xMax - 0.03, 31.0, 2.04, -Math.PI / 2, matO2Dark); // East wall below doorway (z = 30..32)

    // NW 45° Diagonal Wall: (62.0, 27.6) -> (65.6, 24.0) (midpoint 63.8, 25.8; length 5.09m; rotY = +PI/4)
    {
      const nwGroup = new THREE.Group();
      nwGroup.position.set(63.8, 0, 25.8);
      nwGroup.rotation.y = Math.PI / 4; // Local +Z faces SE into O2; Local +X runs SW -> NE!

      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(5.22, H, 0.28),
        [matO2Dark, matO2Dark, matO2Dark, matO2Dark, matO2Wall, matO2Dark]
      );
      wall.position.set(0, H / 2, -0.14);
      nwGroup.add(wall);

      // Helper: Spinning Green Circular Ventilation Fan!
      const addFan = (fx, fy) => {
        const fg = new THREE.Group();
        fg.position.set(fx, fy, 0.06);
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16), matDarkSteel);
        housing.rotation.x = Math.PI / 2;
        fg.add(housing);
        const rotor = new THREE.Group();
        rotor.position.z = 0.05;
        for (let b = 0; b < 3; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.03), matO2FanBlade);
          blade.rotation.z = (b * Math.PI) / 3;
          rotor.add(blade);
        }
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), matDarkSteel);
        hub.rotation.x = Math.PI / 2;
        rotor.add(hub);
        fg.add(rotor);
        animated.o2Fans.push(rotor);
        nwGroup.add(fg);
      };

      // 4 Lower-Left Fans (2x2 cluster) + 2 Upper-Right Fans (exact photo layout!)
      [[-2.05, 1.35], [-1.35, 1.35], [-2.05, 2.08], [-1.35, 2.08], [1.15, 2.08], [1.85, 2.08]].forEach(([fx, fy]) => addFan(fx, fy));

      // Wall Pull-Lever between the fan clusters!
      const lBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.14), matDarkSteel);
      lBase.position.set(-0.25, 1.65, 0.07);
      nwGroup.add(lBase);
      const lHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.48, 8), matLightSteel);
      lHandle.rotation.z = Math.PI / 2;
      lHandle.position.set(-0.25, 1.85, 0.24);
      nwGroup.add(lHandle);

      // Iconic O2 Leaf Filter Chute & Curved Duct Box ('o2_filter' Clean O2 Filter task!)
      const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.95, 14), matO2Metal);
      duct.rotation.z = Math.PI / 2;
      duct.position.set(1.05, 0.52, 0.36);
      nwGroup.add(duct);
      const chuteBox = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 0.68), matDarkSteel);
      chuteBox.position.set(1.75, 0.52, 0.38);
      nwGroup.add(chuteBox);
      const chuteGrate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.06), matMidSteel);
      chuteGrate.position.set(1.75, 0.52, 0.73);
      nwGroup.add(chuteGrate);

      // Glowing green floor planter strip right below the lower-left 4 fans!
      const nwPlanter = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), matHydroFloor);
      nwPlanter.rotation.x = -Math.PI / 2;
      nwPlanter.position.set(-1.65, 0.02, 0.52);
      nwGroup.add(nwPlanter);

      scene.add(nwGroup);
    }

    // 11b. North Wall Centerpiece: Large Glass Botanical Tree Terrarium + O2 Keypad ('o2_room') + Silver Trash Bin!
    {
      // Recessed glowing green hydroponic strip along North wall
      const nHydro = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.95), matHydroFloor);
      nHydro.rotation.x = -Math.PI / 2;
      nHydro.position.set(67.8, 0.02, o2.zMin + 0.55);
      scene.add(nHydro);

      const tc = getCircle('o2_tree');
      if (tc) {
        const g = new THREE.Group();
        g.position.set(tc.x, 0, tc.z);

        // Pale cyan-grey metallic circular terrarium pedestal
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.92, 0.95, 22), matO2Metal);
        ped.position.y = 0.475;
        g.add(ped);

        // Interactive O2 Sabotage Keypad mounted right on the front (+Z) of the terrarium pedestal (exact photo match!)
        const kc = document.createElement('canvas');
        kc.width = 96; kc.height = 96;
        const kctx = kc.getContext('2d');
        kctx.fillStyle = '#1e293b'; kctx.fillRect(0, 0, 96, 96);
        kctx.fillStyle = '#cbd5e1'; kctx.fillRect(10, 10, 76, 76);
        kctx.fillStyle = '#334155';
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            kctx.fillRect(18 + c * 22, 18 + r * 22, 14, 14);
          }
        }
        const keypad = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.5, 0.12),
          [matDarkSteel, matDarkSteel, matDarkSteel, matDarkSteel, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(kc) }), matDarkSteel]
        );
        keypad.position.set(0, 0.58, 0.88);
        g.add(keypad);

        // Soil bed + Lush 3D Botanical Tree inside the Glass Cylinder!
        const soil = new THREE.Mesh(
          new THREE.CylinderGeometry(0.8, 0.8, 0.1, 18),
          new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.9 })
        );
        soil.position.y = 0.98;
        g.add(soil);

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.18, 0.9, 10),
          new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.9 })
        );
        trunk.position.y = 1.4;
        g.add(trunk);

        const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });
        const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.68 });
        [[0, 2.02, 0, 0.56, leafMat], [0.3, 1.78, 0.2, 0.38, leafMat2], [-0.32, 1.82, -0.14, 0.4, leafMat], [0.05, 1.72, -0.32, 0.34, leafMat2]].forEach(([x, y, z, r, m]) => {
          const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), m);
          leaf.position.set(x, y, z);
          g.add(leaf);
        });

        // Translucent Sky-Blue Cylindrical Glass Terrarium Dome!
        const glassCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 1.85, 22, 1, true), matO2Glass);
        glassCyl.position.y = 1.88;
        g.add(glassCyl);
        const glassTop = new THREE.Mesh(new THREE.CircleGeometry(0.88, 22), matO2Glass);
        glassTop.rotation.x = -Math.PI / 2;
        glassTop.position.y = 2.8;
        g.add(glassTop);

        scene.add(g);
      }

      // NE Corner Round Silver Waste Bin right next to the Glass Tree (exact photo detail!)
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.9, 16), matO2Metal);
      bin.position.set(69.25, 0.45, 24.75);
      scene.add(bin);
      const binHole = new THREE.Mesh(new THREE.CircleGeometry(0.34, 16), matTrimDark);
      binHole.rotation.x = -Math.PI / 2;
      binHole.position.set(69.25, 0.91, 24.75);
      scene.add(binHole);
    }

    // 11c. South Wall: Full-Width Glowing Green Hydroponic Floor Trough + 3 Iconic Pairs of Twin Oxygen Canisters!
    {
      const sHydro = new THREE.Mesh(new THREE.PlaneGeometry(7.7, 1.15), matHydroFloor);
      sHydro.rotation.x = -Math.PI / 2;
      sHydro.position.set(66.0, 0.02, 31.35);
      scene.add(sHydro);

      // 3 Pairs of Pale-Cyan Metallic Twin Oxygen Canisters spanning over the glowing hydroponic floor!
      [63.1, 66.0, 68.9].forEach(tx => {
        const tg = new THREE.Group();
        tg.position.set(tx, 0, 31.32);

        const rack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 1.18), matO2Metal);
        rack.position.y = 0.425;
        tg.add(rack);

        // Twin upright circular canister caps (front & back on each pod, matching bottom of photo!)
        [-0.3, 0.3].forEach(oz => {
          const capRim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.14, 16), matDarkSteel);
          capRim.position.set(0, 0.9, oz);
          tg.add(capRim);
          const capInner = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 16), matLightSteel);
          capInner.position.set(0, 0.91, oz);
          tg.add(capInner);
        });

        scene.add(tg);
      });
    }
  }

  // ================= 12. NAVIGATION (항해실 — Photo-Accurate 3-Faceted Real Glass Space Cockpit + C-Helm + 3 Pilot Chairs + Magenta Floor Trim + 2 Benches!) =================
  {
    const nav = MAP.NAVIGATION_SHAPE;
    const matNavDark = new THREE.MeshStandardMaterial({ color: 0x26323c, metalness: 0.55, roughness: 0.42 });
    const matNavWall = new THREE.MeshStandardMaterial({ color: 0x3b4a57, metalness: 0.4, roughness: 0.48 });
    const matNavConsole = new THREE.MeshStandardMaterial({ color: 0x9aa9b5, metalness: 0.35, roughness: 0.38 });
    const matNavChair = new THREE.MeshStandardMaterial({ color: 0x374754, roughness: 0.58, metalness: 0.15 });
    const matNavBench = new THREE.MeshStandardMaterial({ color: 0x526e82, roughness: 0.48, metalness: 0.2 });
    const matNavStripe = new THREE.MeshBasicMaterial({ color: 0x8e4760, side: THREE.DoubleSide });
    const matNavWalkway = new THREE.MeshStandardMaterial({ color: 0x7c90a0, roughness: 0.55, metalness: 0.15 });
    const matNavGlass = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.15,
      roughness: 0.06,
      metalness: 0.18,
      depthWrite: false
    });

    // Helper: Build a real see-through panoramic cockpit glass window panel!
    const addCockpitWindow = (mx, mz, len, rotY) => {
      const wg = new THREE.Group();
      wg.position.set(mx, 0, mz);
      wg.rotation.y = rotY; // Local +Z faces INTO Navigation!
      const sillH = 0.98;
      const topY = 3.16;
      const paneH = topY - sillH;

      const sill = new THREE.Mesh(new THREE.BoxGeometry(len + 0.18, sillH, 0.34), matNavDark);
      sill.position.set(0, sillH / 2, -0.17);
      wg.add(sill);
      const header = new THREE.Mesh(new THREE.BoxGeometry(len + 0.18, H - topY, 0.38), matNavDark);
      header.position.set(0, topY + (H - topY) / 2, -0.17);
      wg.add(header);
      [-len / 2 + 0.08, 0, len / 2 - 0.08].forEach(px => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, paneH + 0.06, 0.3), matNavDark);
        post.position.set(px, sillH + paneH / 2, -0.17);
        wg.add(post);
      });
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(len, paneH), matNavGlass);
      glass.position.set(0, sillH + paneH / 2, -0.15);
      wg.add(glass);
      scene.add(wg);
    };

    // 12a. THREE REAL SEE-THROUGH PANORAMIC COCKPIT WINDOWS looking straight into 3D Outer Space!
    // 1. NE 45° Window: (82.0, 26.0) -> (86.0, 30.0) (midpoint 84.0, 28.0; inward normal -0.707, +0.707 -> rotY = -PI/4)
    addCockpitWindow(84.0, 28.0, 5.75, -Math.PI / 4);
    // 2. East Front Window: x = 86.0, z = 30.0..34.0 (inward normal -1, 0 -> rotY = -PI/2)
    addCockpitWindow(86.0, 32.0, 4.08, -Math.PI / 2);
    // 3. SE 45° Window: (86.0, 34.0) -> (82.0, 38.0) (midpoint 84.0, 36.0; inward normal -0.707, -0.707 -> rotY = -3*PI/4)
    addCockpitWindow(84.0, 36.0, 5.75, -(3 * Math.PI) / 4);

    // 12b. North Wall (x = 78..82, z = 26.03) with Divert Power + Wi-Fi Download Screen!
    {
      const nLiner = new THREE.Mesh(new THREE.PlaneGeometry(4.04, H), matNavWall);
      nLiner.position.set(80.0, H / 2, nav.zMin + 0.03);
      scene.add(nLiner);
      const sLiner = new THREE.Mesh(new THREE.PlaneGeometry(4.04, H), matNavDark);
      sLiner.position.set(80.0, H / 2, nav.zMax - 0.03);
      sLiner.rotation.y = Math.PI;
      scene.add(sLiner);

      // Left: White Divert-Power Panel + Horizontal Copper Pipe
      const dpF = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.56, 0.12), matDarkSteel);
      dpF.position.set(79.05, 1.85, nav.zMin + 0.08);
      scene.add(dpF);
      const dpS = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.14), matWhiteSheet);
      dpS.position.set(79.05, 1.85, nav.zMin + 0.09);
      scene.add(dpS);
      const copper = new THREE.MeshStandardMaterial({ color: 0xb4693a, metalness: 0.65, roughness: 0.35 });
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8), copper);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(78.42, 1.85, nav.zMin + 0.1);
      scene.add(pipe);

      // Right: Dark Wi-Fi Download Data Monitor
      const wc = document.createElement('canvas');
      wc.width = 140; wc.height = 112;
      const wctx = wc.getContext('2d');
      wctx.fillStyle = '#252b33'; wctx.fillRect(0, 0, 140, 112);
      wctx.strokeStyle = '#cbd5e1'; wctx.lineWidth = 4;
      [14, 26, 38].forEach(r => { wctx.beginPath(); wctx.arc(70, 76, r, Math.PI * 1.22, Math.PI * 1.78); wctx.stroke(); });
      wctx.fillStyle = '#e2e8f0'; wctx.beginPath(); wctx.arc(70, 78, 5, 0, Math.PI * 2); wctx.fill();
      wctx.fillStyle = '#ef4444'; wctx.beginPath(); wctx.arc(118, 94, 5, 0, Math.PI * 2); wctx.fill();
      const wifiF = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.66, 0.12), matDarkSteel);
      wifiF.position.set(81.05, 1.85, nav.zMin + 0.08);
      scene.add(wifiF);
      const wifiS = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.52), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wc) }));
      wifiS.position.set(81.05, 1.85, nav.zMin + 0.145);
      scene.add(wifiS);
    }

    // 12c. Signature Floor Details: Dusty Magenta-Rose Border Trim + Rounded Center Steel-Blue Walkway Strip!
    {
      // Magenta border strips framing the NW & SW back deck zones (exact photo detail!)
      const addStripe = (x, z, w, d) => {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), matNavStripe);
        s.rotation.x = -Math.PI / 2;
        s.position.set(x, 0.016, z);
        scene.add(s);
      };
      addStripe(79.95, 26.45, 3.8, 0.18); // North horizontal magenta stripe
      addStripe(81.8, 28.4, 0.18, 4.0);   // North-East vertical magenta divider
      addStripe(79.95, 37.55, 3.8, 0.18); // South horizontal magenta stripe
      addStripe(81.8, 35.6, 0.18, 4.0);   // South-East vertical magenta divider

      // Smooth pale steel-blue center walkway strip with rounded semicircular nose!
      const stripRect = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.65), matNavWalkway);
      stripRect.rotation.x = -Math.PI / 2;
      stripRect.position.set(80.2, 0.02, 32.0);
      scene.add(stripRect);
      const stripNose = new THREE.Mesh(new THREE.CircleGeometry(1.325, 22, -Math.PI / 2, Math.PI), matNavWalkway);
      stripNose.rotation.x = -Math.PI / 2;
      stripNose.position.set(82.4, 0.02, 32.0);
      scene.add(stripNose);
    }

    // 12d. Two Symmetrical Steel-Blue Crew Benches flanking the Center Walkway!
    ['nav_bench_n', 'nav_bench_s'].forEach(id => {
      const b = getBox(id);
      if (!b) return;
      const bg = new THREE.Group();
      bg.position.set(b.cx, 0, b.cz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 2, 0.42, b.hz * 2), matNavDark);
      base.position.y = 0.21;
      bg.add(base);
      [-0.46, 0.46].forEach(ox => {
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, b.hz * 2 - 0.06), matNavBench);
        cushion.position.set(ox, 0.48, 0);
        bg.add(cushion);
      });
      scene.add(bg);
    });

    // Helper: Dark-Slate High-Back Starfighter Pilot Chair!
    const addPilotChair = (cx, cz, rotY) => {
      const ch = new THREE.Group();
      ch.position.set(cx, 0, cz);
      ch.rotation.y = rotY; // Local +Z faces direction pilot looks!
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.1, 12), matDarkSteel);
      base.position.y = 0.05; ch.add(base);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.36, 8), matMidSteel);
      stem.position.y = 0.26; ch.add(stem);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.72), matNavChair);
      seat.position.y = 0.5; ch.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.92, 0.22), matNavChair);
      back.position.set(0, 0.96, -0.32); back.rotation.x = -0.14; ch.add(back);
      [-0.4, 0.4].forEach(ax => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.62), matNavChair);
        arm.position.set(ax, 0.68, -0.06); ch.add(arm);
      });
      scene.add(ch);
    };

    // 12e. Center Main Helm Console (C-Shaped Bridge Helm + Flight Yoke + Glowing Cyan Radar + Captain Chair!)
    {
      const nh = getBox('nav_helm');
      if (nh) {
        const hg = new THREE.Group();
        hg.position.set(nh.cx, 0, nh.cz);

        // Main center helm pedestal & tilted instrument cowl
        const centerDesk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.05, 1.55), matNavConsole);
        centerDesk.position.set(0.12, 0.525, 0);
        hg.add(centerDesk);
        // C-shaped side wings wrapping around the Captain's Chair!
        [-1.08, 1.08].forEach(wz => {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.98, 0.68), matNavConsole);
          wing.position.set(-0.18, 0.49, wz);
          hg.add(wing);
          const wingGlow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.38), matGlowCyan);
          wingGlow.position.set(-0.22, 1.0, wz);
          hg.add(wingGlow);
        });

        // Glowing Cyan Star-Navigation Radar Screen facing Captain (-X)
        const radar = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.62), new THREE.MeshBasicMaterial({ map: texMonNav }));
        radar.position.set(-0.44, 1.08, 0);
        radar.rotation.y = -Math.PI / 2;
        radar.rotation.z = 0;
        hg.add(radar);

        // Iconic Dark-Steel Starfighter Flight Steering Yoke!
        const yokeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.5, 8), matDarkSteel);
        yokeStem.rotation.z = Math.PI / 2;
        yokeStem.position.set(-0.62, 0.92, 0);
        hg.add(yokeStem);
        const yokeBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.68), matDarkSteel);
        yokeBar.position.set(-0.85, 0.92, 0);
        hg.add(yokeBar);
        [-0.32, 0.32].forEach(gz => {
          const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 8), matTrimDark);
          grip.position.set(-0.85, 1.04, gz);
          hg.add(grip);
        });

        scene.add(hg);
      }
      // Captain's Center Pilot Chair facing straight East (+X => rotY = +PI/2)!
      addPilotChair(83.35, 32.0, Math.PI / 2);
    }

    // 12f. NE 45° Angled Co-Pilot Console (Chart Course) + NE & SE Angled Pilot Chairs!
    {
      const neCon = new THREE.Group();
      neCon.position.set(83.75, 0, 28.45);
      neCon.rotation.y = -Math.PI / 4; // Local +Z faces SW into room!
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.96, 0.72), matNavConsole);
      body.position.y = 0.48;
      neCon.add(body);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.48), new THREE.MeshBasicMaterial({ map: texMonNav }));
      scr.rotation.x = -Math.PI / 2 + 0.35;
      scr.position.set(0, 1.0, 0.06);
      neCon.add(scr);
      [-0.78, 0.78].forEach(ox => {
        const sub = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.32), matGlowCyan);
        sub.position.set(ox, 0.99, 0.06);
        neCon.add(sub);
      });
      scene.add(neCon);

      // NE Co-Pilot Chair facing NE (+X, -Z => rotY = +3*PI/4)!
      addPilotChair(82.85, 29.4, (3 * Math.PI) / 4);
      // SE Co-Pilot Chair facing SE (+X, +Z => rotY = +PI/4)!
      addPilotChair(82.95, 35.1, Math.PI / 4);
    }
  }

  // ================= 13. SHIELDS (보호막 제어실 — Photo-Accurate Cream Emblem Deck + Golden Circuit Pits + Red Rails + 7 Glowing Pylons!) =================
  {
    const sh = MAP.SHIELDS_SHAPE;
    const matShTan = new THREE.MeshStandardMaterial({ color: 0x8f8877, roughness: 0.6, metalness: 0.14 });
    const matShDark = new THREE.MeshStandardMaterial({ color: 0x26313a, roughness: 0.55, metalness: 0.38 });
    const matShRail = new THREE.MeshStandardMaterial({ color: 0xa6323a, metalness: 0.45, roughness: 0.36 });
    const matShBulb = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef08a,
      emissiveIntensity: 1.15,
      roughness: 0.15
    });
    const matShHalo = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    });

    // 13a. Warm Tan Wall Liners + NW 45° Light-Pylon Wall + Long SE 45° Hull Slope Wall!
    const addShLiner = (x, z, len, rotY, mat = matShTan) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mat);
      p.position.set(x, H / 2, z);
      p.rotation.y = rotY;
      scene.add(p);
    };
    addShLiner(79.0, sh.zMin + 0.03, 6.04, 0);               // North wall right of doorway (x = 76..82)
    addShLiner(sh.xMax - 0.03, 48.2, 8.44, -Math.PI / 2);    // East wall above SE diagonal (z = 44..52.4)
    addShLiner(72.2, sh.zMax - 0.03, 8.44, Math.PI, matShDark); // South wall left of SE diagonal (x = 68..76.4)
    addShLiner(sh.xMin + 0.03, 56.0, 4.04, Math.PI / 2, matShDark); // West wall below doorway (z = 54..58)

    // NW 45° Diagonal Wall: (68.0, 48.2) -> (72.2, 44.0) (midpoint 70.1, 46.1; rotY = +PI/4)
    {
      const thick = 0.28;
      const nwWall = new THREE.Mesh(
        new THREE.BoxGeometry(6.1, H, thick),
        [matShDark, matShDark, matShDark, matShDark, matShTan, matShDark]
      );
      nwWall.position.set(70.1 - 0.7071 * (thick / 2), H / 2, 46.1 - 0.7071 * (thick / 2));
      nwWall.rotation.y = Math.PI / 4;
      scene.add(nwWall);
    }

    // Long SE 45° Diagonal Hull Wall: (82.0, 52.4) -> (76.4, 58.0) (midpoint 79.2, 55.2; rotY = -3*PI/4)
    {
      const thick = 0.28;
      const seWall = new THREE.Mesh(
        new THREE.BoxGeometry(8.1, H, thick),
        [matShDark, matShDark, matShDark, matShDark, matShDark, matShDark]
      );
      seWall.position.set(79.2 + 0.7071 * (thick / 2), H / 2, 55.2 + 0.7071 * (thick / 2));
      seWall.rotation.y = -(3 * Math.PI) / 4;
      scene.add(seWall);
    }

    // 13b. North-East Divert-Power Wall Panel + Copper Conduit Pipe (exact top-right photo detail!)
    {
      const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.12), matDarkSteel);
      pFrame.position.set(78.6, 1.82, sh.zMin + 0.08);
      scene.add(pFrame);
      const pFace = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.48, 0.14), matLightSteel);
      pFace.position.set(78.6, 1.82, sh.zMin + 0.09);
      scene.add(pFace);
      const copper = new THREE.MeshStandardMaterial({ color: 0xb4693a, metalness: 0.65, roughness: 0.35 });
      const pipeUp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.8, 8), copper);
      pipeUp.position.set(79.22, 2.72, sh.zMin + 0.1);
      scene.add(pipeUp);
      const pipeIn = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.28, 8), copper);
      pipeIn.rotation.z = Math.PI / 2;
      pipeIn.position.set(79.1, 1.82, sh.zMin + 0.1);
      scene.add(pipeIn);
    }

    // 13c. Raised Warm Cream/Beige Walkway Deck + Iconic Center Engraved Hexagonal Shield Crystal Emblem!
    {
      const dc = document.createElement('canvas');
      dc.width = 256; dc.height = 256;
      const dctx = dc.getContext('2d');
      dctx.fillStyle = '#cfc9b8';
      dctx.fillRect(0, 0, 256, 256);
      dctx.strokeStyle = 'rgba(120, 113, 98, 0.22)';
      dctx.lineWidth = 3;
      for (let x = 0; x <= 256; x += 32) {
        dctx.beginPath(); dctx.moveTo(x, 0); dctx.lineTo(x, 256); dctx.stroke();
      }
      const deckTex = new THREE.CanvasTexture(dc);
      deckTex.wrapS = THREE.RepeatWrapping;
      deckTex.wrapT = THREE.RepeatWrapping;
      deckTex.repeat.set(0.5, 0.5);
      const matCream = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.65, metalness: 0.08 });
      const matEdge = new THREE.MeshStandardMaterial({ color: 0x5c5749, roughness: 0.6, metalness: 0.3 });

      // Single clean 2D shape tracing the walkable cream deck around the 3 sunken golden-circuit pits!
      const deckShape = new THREE.Shape();
      deckShape.moveTo(72.0, 44.0);
      deckShape.lineTo(82.0, 44.0);
      deckShape.lineTo(82.0, 46.2);
      deckShape.lineTo(77.6, 46.2);
      deckShape.lineTo(77.6, 56.8);
      deckShape.lineTo(76.4, 58.0);
      deckShape.lineTo(68.0, 58.0);
      deckShape.lineTo(68.0, 55.8);
      deckShape.lineTo(72.2, 55.8);
      deckShape.lineTo(72.2, 53.6);
      deckShape.lineTo(68.0, 53.6);
      deckShape.lineTo(68.0, 49.8);
      deckShape.lineTo(72.0, 49.8);
      deckShape.closePath();

      const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.028, bevelEnabled: false });
      deckGeo.rotateX(Math.PI / 2);
      const deckMesh = new THREE.Mesh(deckGeo, [matCream, matEdge]);
      deckMesh.position.y = 0.032;
      scene.add(deckMesh);

      // Iconic Center Circular Emblem with Engraved Hexagonal Shield Crystal (exact photo centerpiece!)
      const ec = document.createElement('canvas');
      ec.width = 512; ec.height = 512;
      const ectx = ec.getContext('2d');
      ectx.clearRect(0, 0, 512, 512);
      ectx.strokeStyle = 'rgba(138, 130, 112, 0.65)';
      ectx.lineWidth = 9;
      // Outer circular plaza ring
      ectx.beginPath(); ectx.arc(256, 256, 236, 0, Math.PI * 2); ectx.stroke();
      // Large vertical hexagon shield emblem
      const hexPts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        hexPts.push([256 + Math.cos(a) * 168, 256 + Math.sin(a) * 185]);
      }
      ectx.beginPath();
      hexPts.forEach(([x, y], i) => (i === 0 ? ectx.moveTo(x, y) : ectx.lineTo(x, y)));
      ectx.closePath();
      ectx.stroke();
      // Inner faceted diamond/hexagon crystal lines (exact photo motif!)
      const innerPts = [
        [256, 174], [326, 214], [326, 298], [256, 338], [186, 298], [186, 214]
      ];
      ectx.lineWidth = 7;
      ectx.beginPath();
      innerPts.forEach(([x, y], i) => (i === 0 ? ectx.moveTo(x, y) : ectx.lineTo(x, y)));
      ectx.closePath();
      ectx.stroke();
      // Facet spokes connecting outer hex vertices to inner crystal
      ectx.beginPath();
      ectx.moveTo(hexPts[0][0], hexPts[0][1]); ectx.lineTo(innerPts[1][0], innerPts[1][1]);
      ectx.moveTo(hexPts[0][0], hexPts[0][1]); ectx.lineTo(innerPts[5][0], innerPts[5][1]);
      ectx.moveTo(hexPts[3][0], hexPts[3][1]); ectx.lineTo(innerPts[2][0], innerPts[2][1]);
      ectx.moveTo(hexPts[3][0], hexPts[3][1]); ectx.lineTo(innerPts[4][0], innerPts[4][1]);
      ectx.stroke();

      const emblem = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 5.6),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ec), transparent: true, depthWrite: false })
      );
      emblem.rotation.x = -Math.PI / 2;
      emblem.position.set(74.8, 0.036, 51.4);
      scene.add(emblem);
    }

    // 13d. Crimson-Red Tubular Safety Handrails around NW, SW, and East/SE Pits!
    function addShieldRail(x1, z1, x2, z2) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const rg = new THREE.Group();
      rg.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
      rg.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      [0.88, 0.48].forEach(ry => {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len + 0.06, 8), matShRail);
        bar.rotation.z = Math.PI / 2;
        bar.position.y = ry;
        rg.add(bar);
      });
      const posts = Math.max(2, Math.round(len / 1.15) + 1);
      for (let i = 0; i < posts; i++) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.9, 8), matShRail);
        post.position.set(-len / 2 + (len * i) / (posts - 1), 0.45, 0);
        rg.add(post);
      }
      scene.add(rg);
    }
    // NW pit rails
    addShieldRail(68.15, 49.75, 71.95, 49.75);
    addShieldRail(71.95, 49.75, 71.95, 44.15);
    // SW pit rails
    addShieldRail(68.15, 53.65, 72.15, 53.65);
    addShieldRail(72.15, 53.65, 72.15, 55.75);
    addShieldRail(72.15, 55.75, 68.15, 55.75);
    // East/SE pit rails
    addShieldRail(81.85, 46.25, 77.65, 46.25);
    addShieldRail(77.65, 46.25, 77.65, 56.65);

    // 13e. 7 Tall Glowing Warm-Cream Vertical Shield Energy Pylons (4 NW Diagonal + 3 East Wall!)
    const addGlowingPylon = (px, pz) => {
      const pg = new THREE.Group();
      pg.position.set(px, 0, pz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.5, 14), matMidSteel);
      base.position.y = 0.25;
      pg.add(base);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 14), matDarkSteel);
      collar.position.y = 0.54;
      pg.add(collar);
      const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.55, 8, 16), matShBulb);
      bulb.position.y = 1.55;
      pg.add(bulb);
      const halo = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.65, 8, 12), matShHalo);
      halo.position.y = 1.55;
      pg.add(halo);
      animated.shieldHexes.push(halo);
      scene.add(pg);
    };

    // 4 NW Diagonal Pylons (hugging the 45° NW wall behind crimson rail!)
    [[68.9, 48.8], [69.7, 48.0], [70.5, 47.2], [71.3, 46.4]].forEach(([x, z]) => addGlowingPylon(x, z));
    // 3 East Wall Pylons (lined up cleanly against East wall behind crimson rail!)
    [[81.1, 48.0], [81.1, 49.6], [81.1, 51.2]].forEach(([x, z]) => addGlowingPylon(x, z));

    // 13f. SW Prime Shields Control Box (7-Hexagon Shield Icon Box mounted on SW rail + conduit pipe!)
    {
      const hc = document.createElement('canvas');
      hc.width = 128; hc.height = 128;
      const hctx = hc.getContext('2d');
      hctx.fillStyle = '#334155';
      hctx.fillRect(0, 0, 128, 128);
      hctx.strokeStyle = '#94a3b8';
      hctx.lineWidth = 6;
      hctx.strokeRect(6, 6, 116, 116);
      // 7 miniature glowing shield hexagons on the console screen!
      const pts = [[64, 64], [64, 38], [64, 90], [42, 51], [42, 77], [86, 51], [86, 77]];
      pts.forEach(([x, y], i) => {
        hctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#93c5fd';
        hctx.beginPath(); hctx.arc(x, y, 10, 0, Math.PI * 2); hctx.fill();
      });

      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 8), matDarkSteel);
      stand.position.set(69.8, 0.575, 55.75);
      scene.add(stand);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.36), matLightSteel);
      box.position.set(69.8, 1.32, 55.75);
      scene.add(box);
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(0.68, 0.56),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc) })
      );
      face.position.set(69.8, 1.32, 55.94);
      scene.add(face);

      // Dark L-shaped SW wall base console connected by pipe (matching bottom-left of photo!)
      const swBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 0.45), matDarkSteel);
      swBase.position.set(69.8, 0.325, 57.72);
      scene.add(swBase);
    }
  }

  // ================= 14. COMMUNICATIONS (통신실 — Photo-Accurate Acoustic Studio + Spinning Reel-to-Reel Tape Rack + Radio Desk + Side Green Monitors + Teal Chair!) =================
  {
    const com = MAP.COMMS_SHAPE;
    const matComDark = new THREE.MeshStandardMaterial({ color: 0x262f36, metalness: 0.45, roughness: 0.48 });
    const matComWood = new THREE.MeshStandardMaterial({ color: 0x856a50, roughness: 0.68, metalness: 0.06 });
    const matComWoodDark = new THREE.MeshStandardMaterial({ color: 0x594533, roughness: 0.74 });
    const matTealChair = new THREE.MeshStandardMaterial({ color: 0x3ea09d, roughness: 0.56, metalness: 0.1 });
    const matHeadGreen = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.45 });
    const matScreenGreen = new THREE.MeshBasicMaterial({ color: 0x22c55e });

    // Pale mint-grey vertically slatted acoustic studio wall texture (matching North wall of Comms photo!)
    function createAcousticWallTex(repeatX = 1) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#899f97';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(42, 58, 54, 0.32)';
      ctx.lineWidth = 4;
      for (let x = 16; x < 256; x += 24) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
      }
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 256, 20);
      ctx.fillRect(0, 232, 256, 24);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, 1);
      return tex;
    }
    const matAcoustic1 = new THREE.MeshStandardMaterial({ map: createAcousticWallTex(1), roughness: 0.65 });
    const matAcoustic2 = new THREE.MeshStandardMaterial({ map: createAcousticWallTex(2), roughness: 0.65 });

    // 14a. Perimeter Studio Walls + Symmetrical SW & SE 45° Bottom Bevel Walls!
    const addComLiner = (x, z, len, rotY, mat) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mat);
      p.position.set(x, H / 2, z);
      p.rotation.y = rotY;
      scene.add(p);
    };
    addComLiner(61.0, com.zMin + 0.03, 2.04, 0, matAcoustic1);               // North left of doorway (x = 60..62)
    addComLiner(69.0, com.zMin + 0.03, 6.04, 0, matAcoustic2);               // North right of doorway (x = 66..72)
    addComLiner(com.xMin + 0.03, 62.1, 4.24, Math.PI / 2, matComDark);       // West wall above SW bevel
    addComLiner(com.xMax - 0.03, 62.1, 4.24, -Math.PI / 2, matComDark);      // East wall above SE bevel
    addComLiner(66.0, com.zMax - 0.03, 8.44, Math.PI, matComDark);           // South wall between bevels

    // SW 45° Bevel: (60.0, 64.2) -> (61.8, 66.0) (midpoint 60.9, 65.1; rotY = +3*PI/4)
    {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(2.7, H, 0.28), matComDark);
      sw.position.set(60.9 - 0.1, H / 2, 65.1 + 0.1);
      sw.rotation.y = (3 * Math.PI) / 4;
      scene.add(sw);
    }
    // SE 45° Bevel: (72.0, 64.2) -> (70.2, 66.0) (midpoint 71.1, 65.1; rotY = -3*PI/4)
    {
      const se = new THREE.Mesh(new THREE.BoxGeometry(2.7, H, 0.28), matComDark);
      se.position.set(71.1 + 0.1, H / 2, 65.1 + 0.1);
      se.rotation.y = -(3 * Math.PI) / 4;
      scene.add(se);
    }

    // 14b. Soft Overhead Studio Floor Spotlight Glow (exact cozy studio mood from photo!)
    {
      const sc = document.createElement('canvas');
      sc.width = 256; sc.height = 256;
      const sctx = sc.getContext('2d');
      const g = sctx.createRadialGradient(128, 165, 16, 128, 155, 124);
      g.addColorStop(0, 'rgba(186, 220, 235, 0.28)');
      g.addColorStop(0.65, 'rgba(148, 188, 208, 0.14)');
      g.addColorStop(1, 'rgba(148, 188, 208, 0.0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 256, 256);
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(10.5, 5.4),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(66.0, 0.018, 63.4);
      scene.add(glow);
    }

    // Helper: Studio Headphones (black band + twin green earcups!)
    const addHeadphones = (parent, x, y, z, rotY = 0) => {
      const hg = new THREE.Group();
      hg.position.set(x, y, z);
      hg.rotation.y = rotY;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 14, Math.PI), matTrimDark);
      band.position.y = 0.08;
      hg.add(band);
      [-0.16, 0.16].forEach(ex => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 10), matHeadGreen);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(ex, 0.08, 0);
        hg.add(cup);
      });
      parent.add(hg);
    };

    // 14c. North Wall Left of Doorway: White Divert-Power Panel + Vertical Copper Pipe!
    {
      const dpF = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.56, 0.12), matDarkSteel);
      dpF.position.set(61.0, 1.78, com.zMin + 0.08);
      scene.add(dpF);
      const dpS = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.42, 0.14), matWhiteSheet);
      dpS.position.set(61.0, 1.78, com.zMin + 0.09);
      scene.add(dpS);
      const copper = new THREE.MeshStandardMaterial({ color: 0xb4693a, metalness: 0.65, roughness: 0.35 });
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 8), copper);
      pipe.position.set(61.0, 2.95, com.zMin + 0.1);
      scene.add(pipe);
    }

    // 14d. North Wall Right of Doorway: Wooden Radio Table + Wi-Fi Screen + Spinning Reel-to-Reel Tape Recorder + Audio Amp Rack!
    {
      // Wooden Radio Table (comms_dl Download Data station!)
      const rt = getBox('comms_radio_tbl');
      if (rt) {
        const rg = new THREE.Group();
        rg.position.set(rt.cx, 0, rt.cz);
        const top = new THREE.Mesh(new THREE.BoxGeometry(rt.hx * 2, 0.12, rt.hz * 2), matComWood);
        top.position.y = 0.86; rg.add(top);
        const base = new THREE.Mesh(new THREE.BoxGeometry(rt.hx * 1.8, 0.8, rt.hz * 1.7), matComWoodDark);
        base.position.y = 0.4; rg.add(base);
        // Vintage silver/grey radio tuner box with circular tuning dial
        const radio = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.36), matLightSteel);
        radio.position.set(-0.56, 1.12, -0.08); rg.add(radio);
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14), matDarkSteel);
        dial.rotation.x = Math.PI / 2;
        dial.position.set(-0.56, 1.08, 0.12); rg.add(dial);
        // Scattered radio frequency notes + green headphones
        const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 0.35), matWhiteSheet);
        sheet.position.set(0.22, 0.93, 0.06); sheet.rotation.y = 0.35; rg.add(sheet);
        addHeadphones(rg, 0.36, 0.94, 0.06, -0.4);
        scene.add(rg);

        // Dark Wi-Fi Download Data Screen mounted above table
        const wc = document.createElement('canvas');
        wc.width = 140; wc.height = 112;
        const wctx = wc.getContext('2d');
        wctx.fillStyle = '#252b33'; wctx.fillRect(0, 0, 140, 112);
        wctx.strokeStyle = '#cbd5e1'; wctx.lineWidth = 4;
        [14, 26, 38].forEach(r => { wctx.beginPath(); wctx.arc(70, 76, r, Math.PI * 1.22, Math.PI * 1.78); wctx.stroke(); });
        wctx.fillStyle = '#e2e8f0'; wctx.beginPath(); wctx.arc(70, 78, 5, 0, Math.PI * 2); wctx.fill();
        wctx.fillStyle = '#ef4444'; wctx.beginPath(); wctx.arc(118, 94, 5, 0, Math.PI * 2); wctx.fill();
        const wf = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.66, 0.12), matDarkSteel);
        wf.position.set(rt.cx + 0.18, 1.88, com.zMin + 0.08);
        scene.add(wf);
        const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.52), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wc) }));
        ws.position.set(rt.cx + 0.18, 1.88, com.zMin + 0.145);
        scene.add(ws);
      }

      // Twin Tall Studio Equipment Cabinets (Spinning Reel-to-Reel Tape Deck + Multi-Deck Audio Amp!)
      const rk = getBox('comms_racks');
      if (rk) {
        const kg = new THREE.Group();
        kg.position.set(rk.cx, 0, rk.cz);

        // Left Cabinet: Iconic Twin Spinning Reel-to-Reel Tape Recorder!
        const reelCab = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.35, 0.92), matDarkSteel);
        reelCab.position.set(-0.76, 1.175, 0); kg.add(reelCab);
        const reelWindow = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.88, 0.08), matLightSteel);
        reelWindow.position.set(-0.76, 1.62, 0.45); kg.add(reelWindow);
        [-1.08, -0.44].forEach(rx => {
          const reel = new THREE.Group();
          reel.position.set(rx, 1.64, 0.51);
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 16), matMidSteel);
          disc.rotation.x = Math.PI / 2; reel.add(disc);
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.06), matDarkSteel);
          reel.add(bar);
          const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), matDarkSteel);
          reel.add(bar2);
          kg.add(reel);
          animated.tapeReels.push(reel);
        });

        // Right Cabinet: Multi-Deck Audio Equalizer & Radio Amplifier Rack!
        const ampCab = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.35, 0.92), matComDark);
        ampCab.position.set(0.76, 1.175, 0); kg.add(ampCab);
        [0.72, 1.12, 1.52, 1.92].forEach((ay, i) => {
          const deck = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.28, 0.06), matMidSteel);
          deck.position.set(0.76, ay, 0.46); kg.add(deck);
          const led = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.08), i % 2 === 0 ? matGlowGreen : matGlowAmber);
          led.position.set(0.76, ay, 0.47); kg.add(led);
          animated.blinkLeds.push(led);
        });

        scene.add(kg);
      }
    }

    // 14e. West & East Side Wooden Computer Desks with Tall Glowing Green Monitors!
    [
      { id: 'comms_desk_w', faceDir: 1 },
      { id: 'comms_desk_e', faceDir: -1 }
    ].forEach(({ id, faceDir }) => {
      const b = getBox(id);
      if (!b) return;
      const sg = new THREE.Group();
      sg.position.set(b.cx, 0, b.cz);
      const top = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 2, 0.1, b.hz * 2), matComWood);
      top.position.y = 0.86; sg.add(top);
      const base = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 1.7, 0.8, b.hz * 1.8), matComWoodDark);
      base.position.y = 0.4; sg.add(base);
      // Tall monitor facing into center of room
      const mFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 1.05), matDarkSteel);
      mFrame.position.set(-faceDir * 0.24, 1.32, 0); sg.add(mFrame);
      const mScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.58), matScreenGreen);
      mScreen.position.set(-faceDir * 0.16, 1.32, 0);
      mScreen.rotation.y = faceDir > 0 ? Math.PI / 2 : -Math.PI / 2;
      sg.add(mScreen);
      const kbd = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.62), matDarkSteel);
      kbd.position.set(faceDir * 0.14, 0.93, 0.05); sg.add(kbd);
      scene.add(sg);
    });

    // 14f. South Centerpiece: Curved Tan Radio Desk + Teal Swivel Chair + Headphones + Oscilloscope Monitor!
    {
      const cd = getBox('comms_desk');
      if (cd) {
        const dg = new THREE.Group();
        dg.position.set(cd.cx, 0, cd.cz);

        const deskTop = new THREE.Mesh(new THREE.BoxGeometry(cd.hx * 2, 0.12, cd.hz * 2), matComWood);
        deskTop.position.y = 0.88; dg.add(deskTop);
        const deskBase = new THREE.Mesh(new THREE.BoxGeometry(cd.hx * 1.85, 0.82, cd.hz * 1.75), matComWoodDark);
        deskBase.position.y = 0.41; dg.add(deskBase);

        // Left side of desk: Grey Radio Receiver Box + Green Studio Headphones resting on top!
        const recBox = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.44, 0.54), matLightSteel);
        recBox.position.set(-0.92, 1.16, 0.02); dg.add(recBox);
        addHeadphones(dg, -0.92, 1.38, 0.02, 0.3);

        // Right side of desk: Wide Angled Radio Oscilloscope Monitor!
        const monG = new THREE.Group();
        monG.position.set(0.75, 1.34, 0.04);
        monG.rotation.y = -0.22;
        const mBody = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.82, 0.28), matDarkSteel);
        monG.add(mBody);
        const mFace = new THREE.Mesh(
          new THREE.PlaneGeometry(1.2, 0.68),
          new THREE.MeshBasicMaterial({ map: texMonComms })
        );
        mFace.position.z = -0.15;
        mFace.rotation.y = Math.PI;
        monG.add(mFace);
        dg.add(monG);

        // Iconic Teal-Turquoise Swivel Studio Chair tucked right in front of the South desk!
        const ch = new THREE.Group();
        ch.position.set(-0.35, 0, -1.18);
        ch.rotation.y = 0.35;
        const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 12), matDarkSteel);
        cBase.position.y = 0.04; ch.add(cBase);
        const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.4, 8), matMidSteel);
        cStem.position.y = 0.24; ch.add(cStem);
        const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.64), matTealChair);
        cSeat.position.y = 0.48; ch.add(cSeat);
        const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.16), matTealChair);
        cBack.position.set(0, 0.9, -0.26); ch.add(cBack);
        dg.add(ch);

        scene.add(dg);
      }
    }
  }

  // ================= 15. HARMONIZED CORRIDOR ARCHITECTURAL RIBS & ROOM-COLOR-MATCHED ARCHES =================
  const archPositions = [
    // West Hall (Upper Engine bronze -> Reactor violet-cyan -> Security emerald -> Lower Engine bronze)
    { pos: tw(6.5, 9.5), rotY: 0, accent: 0xc27c35 },
    { pos: tw(6.5, 14.5), rotY: 0, accent: 0x7c74b8 },
    { pos: tw(6.5, 18.0), rotY: 0, accent: 0x6ee7b7 },
    { pos: tw(6.5, 20.5), rotY: 0, accent: 0xc27c35 },
    // Center Hall (Cafeteria sky-blue -> Admin rose-mauve -> Storage mustard-gold)
    { pos: tw(21.5, 14.0), rotY: 0, accent: 0x60a5fa },
    { pos: tw(21.5, 17.0), rotY: 0, accent: 0xa66d7e },
    { pos: tw(21.5, 20.5), rotY: 0, accent: 0x9c8f4c },
    // East Hall (Weapons green -> O2/Nav cyan -> Shields warm-amber)
    { pos: tw(36.5, 11.2), rotY: 0, accent: 0x4ade80 },
    { pos: tw(36.5, 15.5), rotY: 0, accent: 0x60a5fa },
    { pos: tw(36.5, 20.2), rotY: 0, accent: 0xd9a036 },
    // Upper West/East Wings (Upper Engine <-> MedBay <-> Cafeteria <-> Weapons)
    { pos: tw(12.2, 6.5), rotY: Math.PI / 2, accent: 0x5ea5c7 },
    { pos: tw(14.6, 6.5), rotY: Math.PI / 2, accent: 0x60a5fa },
    { pos: tw(30.5, 6.5), rotY: Math.PI / 2, accent: 0x4ade80 },
    // Lower West/East Wings (Lower Engine <-> Electrical <-> Storage <-> Comms/Shields)
    { pos: tw(12.5, 27.5), rotY: Math.PI / 2, accent: 0xd4b84a },
    { pos: tw(16.5, 27.5), rotY: Math.PI / 2, accent: 0x9c8f4c },
    { pos: tw(31.5, 25.5), rotY: Math.PI / 2, accent: 0xd9a036 }
  ];

  archPositions.forEach(({ pos, rotY, accent }) => {
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);
    g.rotation.y = rotY;
    // Sleek overhead ceiling arch beam + side pilasters matching Skeld corridors
    const beam = new THREE.Mesh(new THREE.BoxGeometry(T * 2.02, 0.28, 0.34), matMidSteel);
    beam.position.y = H - 0.16;
    g.add(beam);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(T * 1.45, 0.06, 0.14),
      new THREE.MeshBasicMaterial({ color: accent })
    );
    strip.position.y = H - 0.32;
    g.add(strip);
    // Clean floor threshold strip subtly echoing the nearby room accent
    const sill = new THREE.Mesh(
      new THREE.PlaneGeometry(T * 1.9, 0.18),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.35 })
    );
    sill.rotation.x = -Math.PI / 2;
    sill.position.y = 0.014;
    g.add(sill);
    scene.add(g);
  });

  return function updateSkeldAnimations(dt, nowMs, sabotage) {
    // Scroll multi-layer parallax stars across all spaceship windows!
    texStarsSlow.offset.x = (texStarsSlow.offset.x + dt * 0.045) % 1;
    texStarsFast.offset.x = (texStarsFast.offset.x + dt * 0.115) % 1;

    for (let i = 0; i < animated.engineRings.length; i++) {
      animated.engineRings[i].rotation.x += dt * (i % 2 === 0 ? 0.9 : -0.9);
    }

    if (animated.reactorCore) {
      const isMeltdown = sabotage && sabotage.type === 'reactor';
      const pulse = 0.75 + 0.35 * Math.sin(nowMs * (isMeltdown ? 0.012 : 0.004));
      if (isMeltdown) {
        animated.reactorCore.color.setHex(0xef4444);
        animated.reactorCore.emissive.setHex(0xdc2626);
      } else {
        animated.reactorCore.color.setHex(0x38bdf8);
        animated.reactorCore.emissive.setHex(0x0284c7);
      }
      animated.reactorCore.emissiveIntensity = pulse * 1.4;
      animated.reactorRings.forEach((r, idx) => {
        r.material.color.setHex(isMeltdown ? 0xf87171 : 0x38bdf8);
        r.position.y = 1.2 + idx * 0.8 + Math.sin(nowMs * 0.004 + idx) * 0.08;
      });
    }

    if (animated.adminHolo) {
      animated.adminHolo.rotation.y += dt * 0.8;
    }

    if (animated.weaponsHolo) {
      animated.weaponsHolo.position.y = 1.78 + Math.sin(nowMs * 0.0035) * 0.06;
    }

    for (let i = 0; i < animated.tapeReels.length; i++) {
      animated.tapeReels[i].rotation.z -= dt * 1.4;
    }

    for (let i = 0; i < animated.o2Fans.length; i++) {
      animated.o2Fans[i].rotation.z += dt * (4.2 + (i % 2) * 1.1);
    }

    animated.shieldHexes.forEach((h, i) => {
      const p = 0.75 + 0.25 * Math.sin(nowMs * 0.005 + i * 0.9);
      h.scale.set(p, 1, p);
    });

    animated.blinkLeds.forEach((led, i) => {
      led.visible = Math.floor(nowMs / 600 + i) % 3 !== 0;
    });
  };
}
