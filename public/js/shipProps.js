import * as THREE from '/vendor/three/three.module.min.js';

/**
 * STARSHIP 3D - Authentic 14-Room "The Skeld" Detailed Furniture, Machinery, Space Windows & Animations
 * Crafted for high visual realism while sharing materials/geometries for smooth 60fps mobile performance.
 */
export function buildSkeldDetails(scene, MAP) {
  const T = MAP.TILE_SIZE;
  const H = MAP.WALL_HEIGHT;
  const tw = (c, r) => MAP.tileToWorld(c, r);

  const animated = {
    engineRings: [],
    reactorCore: null,
    reactorRings: [],
    shieldHexes: [],
    blinkLeds: [],
    adminHolo: null,
    weaponsReticle: null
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

    // Subtle nebula glow
    const neb = ctx.createRadialGradient(360, 120, 10, 360, 120, 140);
    neb.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    neb.addColorStop(0.6, 'rgba(168, 85, 247, 0.12)');
    neb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, 512, 256);

    // Stars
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
      // Ringed sci-fi planet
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
      ctx.fillStyle = 'rgba(74, 222, 128, 0.8)';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('TARGET LOCK: ASTEROID FIELD', 18, 28);
    }

    // Metallic viewport struts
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
      ctx.fillStyle = '#38bdf8';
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
      // Radar / Nav chart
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
  const texMonCctv = createMonitorTexture('cctv');
  const texMonComms = createMonitorTexture('comms');
  const texMonAdmin = createMonitorTexture('admin');
  const texMonMed = createMonitorTexture('med');
  const texMonNav = createMonitorTexture('nav');

  // Helper: mount a glowing space viewport window flush against an outer wall
  function addSpaceWindow(x, y, z, w, h, rotY, tex = texSpace) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, h + 0.35, 0.16), matDarkSteel);
    g.add(frame);
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    pane.position.z = 0.09;
    g.add(pane);
    scene.add(g);
  }

  // Helper: swivel sci-fi operator chair
  function addChair(x, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 10), matDarkSteel);
    base.position.y = 0.04;
    g.add(base);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), matLightSteel);
    stem.position.y = 0.28;
    g.add(stem);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.52), matLeather);
    seat.position.y = 0.52;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.1), matLeather);
    back.position.set(0, 0.85, -0.22);
    g.add(back);
    scene.add(g);
  }

  // Helper: fuel canister
  function addFuelCan(x, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.24), matFuelRed);
    body.position.y = 0.27;
    g.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), matGold);
    cap.position.set(0.09, 0.58, 0);
    g.add(cap);
    scene.add(g);
  }

  // ================= 1. CAFETERIA (식당) =================
  // 4 iconic surrounding round dining tables with drink cups & food trays!
  const cafeTables = [
    tw(14.8, 1.7), tw(20.2, 1.7), tw(14.8, 4.4), tw(20.2, 4.4)
  ];
  const cupColors = [0xef4444, 0x38bdf8, 0x4ade80, 0xfacc15];
  cafeTables.forEach((p, idx) => {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 0.82, 12), matDarkSteel);
    ped.position.y = 0.41;
    g.add(ped);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.1, 18), matLightSteel);
    top.position.y = 0.85;
    g.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.04, 8, 22), matMidSteel);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.85;
    g.add(rim);

    // Tray & beverage cup on table
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.34), matMidSteel);
    tray.position.set(-0.2, 0.92, 0.1);
    tray.rotation.y = idx * 0.9;
    g.add(tray);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.055, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: cupColors[idx % cupColors.length], roughness: 0.4 })
    );
    cup.position.set(0.28, 0.99, -0.15);
    g.add(cup);

    // 4 small bench stools tucked under table
    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2 + 0.4;
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.48, 10), matMidSteel);
      stool.position.set(Math.cos(ang) * 0.96, 0.24, Math.sin(ang) * 0.96);
      g.add(stool);
    }
    scene.add(g);
  });

  // Cafeteria North panoramic space windows
  addSpaceWindow(tw(15.5, 0.5).x, 2.05, 1.02 * T, 5.2, 1.65, 0, texSpace);
  addSpaceWindow(tw(20.0, 0.5).x, 2.05, 1.02 * T, 5.2, 1.65, 0, texSpacePlanet);

  // Cafeteria Trash Chute on East-North wall
  {
    const tc = tw(22.2, 1.3);
    const g = new THREE.Group();
    g.position.set(tc.x, 0, tc.z);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.85, 1.0), matMidSteel);
    box.position.y = 0.92;
    g.add(box);
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.7), matTrimDark);
    chute.position.y = 1.05;
    g.add(chute);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.5), matGlowGreen);
    led.position.y = 1.62;
    g.add(led);
    scene.add(g);
  }

  // ================= 2. MEDBAY (의무실) =================
  // 3 Hospital Beds + Vital Sign Monitors along East wall
  [6.35, 7.6, 8.85].forEach((row) => {
    const bp = tw(12.0, row);
    const g = new THREE.Group();
    g.position.set(bp.x, 0, bp.z);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.45, 0.85), matLightSteel);
    frame.position.y = 0.28;
    g.add(frame);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.18, 0.78), matWhiteSheet);
    mattress.position.y = 0.56;
    g.add(mattress);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.8), matMedCyan);
    blanket.position.set(-0.22, 0.57, 0);
    g.add(blanket);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.54), matWhiteSheet);
    pillow.position.set(0.52, 0.7, 0);
    g.add(pillow);
    // Wall ECG monitor above head of bed
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.45, 0.65), matDarkSteel);
    mon.position.set(0.84, 1.6, 0);
    g.add(mon);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.36), new THREE.MeshBasicMaterial({ map: texMonMed }));
    scr.position.set(0.76, 1.6, 0);
    scr.rotation.y = -Math.PI / 2;
    g.add(scr);
    scene.add(g);
  });

  // MedBay Sample Analyzer with 5 Colorful Glowing Test Tubes on West wall!
  {
    const sp = tw(9.2, 6.7);
    const g = new THREE.Group();
    g.position.set(sp.x, 0, sp.z);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.95, 1.6), matLightSteel);
    desk.position.y = 0.475;
    g.add(desk);
    const tubeColors = [0x38bdf8, 0x4ade80, 0xf472b6, 0xfacc15, 0xa855f7];
    tubeColors.forEach((col, i) => {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.36, 10),
        new THREE.MeshBasicMaterial({ color: col })
      );
      tube.position.set(0.05, 1.15, -0.5 + i * 0.25);
      g.add(tube);
    });
    scene.add(g);
  }

  // MedBay Glowing Scanner Arch over scan pad
  {
    const mp = tw(10.5, 8.2);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.07, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(mp.x, 0.14, mp.z);
    scene.add(ring);
  }

  // ================= 3 & 4. UPPER & LOWER ENGINE (상·하부 엔진) =================
  [tw(6.3, 2.5), tw(6.3, 18.2)].forEach((ep) => {
    const g = new THREE.Group();
    g.position.set(ep.x, 0, ep.z);

    // Base octagonal housing
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.15, 1.0, 12), matDarkSteel);
    base.position.y = 0.5;
    g.add(base);

    // Glowing plasma core column
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 2.1, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.85, roughness: 0.2 })
    );
    core.position.y = 1.95;
    g.add(core);

    // Top cap
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.96, 0.72, 12), matMidSteel);
    cap.position.y = 3.2;
    g.add(cap);

    // Rotating glowing turbine rings
    [1.45, 2.05, 2.6].forEach((ry, ri) => {
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(0.86, 0.085, 8, 18),
        ri === 1 ? matGlowCyan : matGold
      );
      torus.rotation.x = Math.PI / 2;
      torus.position.y = ry;
      g.add(torus);
      animated.engineRings.push(torus);
    });

    // Heavy exhaust pipes running West into hull
    [-0.55, 0.55].forEach(pz => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.6, 10), matMidSteel);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(-1.7, 1.6, pz);
      g.add(pipe);
    });

    scene.add(g);
    addFuelCan(ep.x - 2.1, ep.z + 1.5, 0.4);
  });

  // ================= 5. REACTOR (원자로) =================
  {
    const rp = tw(1.15, 9.5);
    const g = new THREE.Group();
    g.position.set(rp.x, 0, rp.z);

    // Massive Nuclear Containment Chamber
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.75, 16), matDarkSteel);
    plinth.position.y = 0.375;
    g.add(plinth);

    const reactorMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.2,
      roughness: 0.15
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.6, 16), reactorMat);
    core.position.y = 2.0;
    g.add(core);
    animated.reactorCore = reactorMat;

    const glassCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 2.5, 16), matGlass);
    glassCyl.position.y = 2.0;
    g.add(glassCyl);

    [1.2, 2.0, 2.8].forEach((ry) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.08, 8, 20), matGlowCyan);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      g.add(ring);
      animated.reactorRings.push(ring);
    });

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.05, 0.55, 16), matDarkSteel);
    topCap.position.y = 3.5;
    g.add(topCap);
    scene.add(g);

    // Simon Says 3x3 LED grid on North wall
    const sp = tw(3.1, 7.0);
    const simon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.16), matDarkSteel);
    simon.position.set(sp.x, 1.7, sp.z - 0.9);
    scene.add(simon);
    for (let gy = 0; gy < 3; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.06), (gx + gy) % 2 === 0 ? matGlowCyan : matMidSteel);
        led.position.set(sp.x - 0.3 + gx * 0.3, 1.4 + gy * 0.3, sp.z - 0.8);
        scene.add(led);
      }
    }
  }

  // ================= 6. SECURITY (보안실) =================
  {
    const sc = MAP.CCTV_CONSOLE.pos;
    // Detailed 4-Screen Monitor Screen Overlay on CCTV console
    const monScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.04, 0.58),
      new THREE.MeshBasicMaterial({ map: texMonCctv })
    );
    monScreen.position.set(sc.x, 1.48, sc.z + 0.09);
    scene.add(monScreen);
    addChair(sc.x, sc.z + 1.05, Math.PI);

    // Security Server Rack in SE corner
    const sr = tw(12.2, 13.7);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.5, 0.75), matDarkSteel);
    rack.position.set(sr.x, 1.25, sr.z);
    scene.add(rack);
    [0.7, 1.15, 1.6, 2.05].forEach((ly, i) => {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.78), i % 2 === 0 ? matGlowGreen : matGlowCyan);
      led.position.set(sr.x, ly, sr.z);
      scene.add(led);
      animated.blinkLeds.push(led);
    });
  }

  // ================= 7. ELECTRICAL (전기실) =================
  {
    // High-voltage server & breaker wall along North side of Electrical
    [10.8, 12.2, 13.6].forEach((col, i) => {
      const p = tw(col, 15.1);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 0.55), matDarkSteel);
      cab.position.set(p.x, 1.3, p.z - 0.7);
      scene.add(cab);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.58), i === 1 ? matGlowAmber : matGlowCyan);
      stripe.position.set(p.x, 2.15, p.z - 0.7);
      scene.add(stripe);
      animated.blinkLeds.push(stripe);
    });

    // Overhead & wall industrial power conduits
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 8.8, 10), matGold);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(tw(12.0, 15.5).x, 3.25, tw(12.0, 15.5).z);
    scene.add(pipe);

    // Calibrate Distributor console on East wall
    const dp = tw(14.3, 17.5);
    const distBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.5, 1.2), matMidSteel);
    distBox.position.set(dp.x + 0.6, 0.75, dp.z);
    scene.add(distBox);
    [-0.32, 0, 0.32].forEach((dz, i) => {
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14), [matGlowAmber, matGlowCyan, matGlowGreen][i]);
      dial.rotation.z = Math.PI / 2;
      dial.position.set(dp.x + 0.36, 1.05, dp.z + dz);
      scene.add(dial);
    });
  }

  // ================= 8. STORAGE (창고) =================
  {
    // Central Cargo Crate Stack (matches STATIC_OBSTACLES stor_crates!)
    const sc = tw(20.5, 18.4);
    const crateConfigs = [
      [0, 0.55, 0, 1.35, 1.1, 1.35, 0.08],
      [-0.55, 0.42, 0.72, 0.85, 0.84, 0.85, -0.25],
      [0.12, 1.52, -0.05, 0.92, 0.88, 0.92, 0.42]
    ];
    crateConfigs.forEach(([ox, oy, oz, sx, sy, sz, ry]) => {
      const cg = new THREE.Group();
      cg.position.set(sc.x + ox, oy, sc.z + oz);
      cg.rotation.y = ry;
      cg.add(new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), matWoodCrate));
      cg.add(new THREE.Mesh(new THREE.BoxGeometry(sx + 0.04, 0.14, sz + 0.04), matCrateBand));
      scene.add(cg);
    });

    // Extra side crates & fuel canisters near walls
    const sideCrate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), matWoodCrate);
    sideCrate.position.set(tw(23.7, 16.5).x, 0.5, tw(23.7, 16.5).z);
    scene.add(sideCrate);
    addFuelCan(tw(23.2, 17.6).x, tw(23.2, 17.6).z, 0.5);
    addFuelCan(tw(22.6, 17.4).x, tw(22.6, 17.4).z, -0.3);
    addFuelCan(tw(18.0, 20.8).x, tw(18.0, 20.8).z, 0.9);
  }

  // ================= 9. ADMIN (관리실) =================
  {
    // Holographic projection floating above Admin Map Table
    const ac = MAP.ADMIN_CONSOLE.pos;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, 0.82),
      new THREE.MeshBasicMaterial({ map: texMonAdmin })
    );
    screen.rotation.x = -Math.PI / 2;
    screen.position.set(ac.x, 1.04, ac.z);
    scene.add(screen);

    const holo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.72, 0.45, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    holo.position.set(ac.x, 1.28, ac.z);
    scene.add(holo);
    animated.adminHolo = holo;

    addChair(tw(24.2, 12.2).x, tw(24.2, 12.2).z, -Math.PI / 2);
  }

  // ================= 10. WEAPONS (무기고) =================
  {
    // Space windows with targeting reticle on North & East walls
    addSpaceWindow(tw(29.0, 0.5).x, 2.0, 1.02 * T, 5.4, 1.65, 0, texSpaceWeapons);
    addSpaceWindow(31.98 * T, 2.0, tw(31.5, 2.5).z, 4.6, 1.65, -Math.PI / 2, texSpace);

    // Gunner Turret Chair facing the Weapons console!
    const wp = tw(29.5, 2.2);
    addChair(wp.x, wp.z, Math.PI / 2);

    // Ammo crates in NW corner
    const ammo = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 0.85), matMidSteel);
    ammo.position.set(tw(27.6, 1.4).x, 0.425, tw(27.6, 1.4).z);
    scene.add(ammo);
  }

  // ================= 11. O2 (산소실) =================
  {
    // Iconic O2 Botanical Tree inside lit glass cylinder!
    const tp = tw(23.5, 8.7);
    const g = new THREE.Group();
    g.position.set(tp.x, 0, tp.z);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.75, 0.55, 14), matMidSteel);
    pot.position.y = 0.275;
    g.add(pot);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.2, 1.2, 10),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    trunk.position.y = 1.05;
    g.add(trunk);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 });
    [[0, 1.85, 0, 0.55], [0.28, 1.65, 0.18, 0.36], [-0.26, 1.7, -0.15, 0.38]].forEach(([x, y, z, r]) => {
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), canopyMat);
      leaf.position.set(x, y, z);
      g.add(leaf);
    });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 2.8, 16, 1, true), matGlass);
    cyl.position.y = 1.9;
    g.add(cyl);
    scene.add(g);

    // Dual Pressurized O2 Tanks in NE corner
    [0, 0.65].forEach(ox => {
      const tank = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.24, 1.3, 8, 12),
        new THREE.MeshStandardMaterial({ color: 0x06b6d4, metalness: 0.45, roughness: 0.3 })
      );
      tank.position.set(tw(25.4, 6.2).x + ox - 0.3, 1.0, tw(25.4, 6.2).z);
      scene.add(tank);
    });
  }

  // ================= 12. NAVIGATION (항해실) =================
  {
    // Massive Panoramic Cockpit Space Window on the East hull wall!
    addSpaceWindow(34.96 * T, 2.0, tw(34.5, 9.5).z, 6.8, 2.05, -Math.PI / 2, texSpacePlanet);

    // Pilot Steering Helm & Dual Captain Chairs
    const np = tw(33.5, 9.5);
    const radar = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.65),
      new THREE.MeshBasicMaterial({ map: texMonNav })
    );
    radar.position.set(np.x + 0.25, 1.38, np.z);
    radar.rotation.y = -Math.PI / 2;
    scene.add(radar);

    addChair(tw(32.5, 8.7).x, tw(32.5, 8.7).z, Math.PI / 2);
    addChair(tw(32.5, 10.3).x, tw(32.5, 10.3).z, Math.PI / 2);
  }

  // ================= 13. SHIELDS (실드) =================
  {
    // Iconic 7 Glowing Hexagonal Shield Generator Tiles on East/South wall!
    const sp = tw(33.2, 18.0);
    const hexPositions = [
      [0, 0], [0, 0.62], [0, -0.62],
      [0.54, 0.31], [0.54, -0.31], [-0.54, 0.31], [-0.54, -0.31]
    ];
    hexPositions.forEach(([dz, dy], i) => {
      const hex = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.14, 6),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfef08a : 0xfacc15 })
      );
      hex.rotation.z = Math.PI / 2;
      hex.position.set(sp.x + 0.85, 1.85 + dy, sp.z + dz);
      scene.add(hex);
      animated.shieldHexes.push(hex);
    });

    // South space viewport window in Shields
    addSpaceWindow(tw(31.0, 20.5).x, 2.0, 20.98 * T, 5.2, 1.55, Math.PI, texSpace);
  }

  // ================= 14. COMMUNICATIONS (통신실) =================
  {
    // Radio Oscilloscope Console
    const kp = tw(26.0, 23.8);
    const mon = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.72),
      new THREE.MeshBasicMaterial({ map: texMonComms })
    );
    mon.position.set(kp.x, 1.55, kp.z + 0.52);
    mon.rotation.y = Math.PI;
    scene.add(mon);
    addChair(kp.x, kp.z - 0.8, 0);

    // Dual Comms Server Towers
    [tw(24.4, 24.1), tw(27.8, 24.1)].forEach(p => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.7, 0.85), matDarkSteel);
      tower.position.set(p.x, 1.35, p.z);
      scene.add(tower);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.88), matGlowRed);
      led.position.set(p.x, 2.35, p.z);
      scene.add(led);
      animated.blinkLeds.push(led);
    });
  }

  // ================= 15. CORRIDOR ARCHITECTURAL RIBS & CEILING ARCHES =================
  const archPositions = [
    // West vertical corridor
    { pos: tw(6.5, 6.0), rotY: 0 }, { pos: tw(6.5, 10.0), rotY: 0 }, { pos: tw(6.5, 14.0), rotY: 0 },
    // Center vertical corridor
    { pos: tw(17.5, 7.5), rotY: 0 }, { pos: tw(17.5, 11.5), rotY: 0 }, { pos: tw(17.5, 14.5), rotY: 0 },
    // East vertical corridor
    { pos: tw(28.5, 6.5), rotY: 0 }, { pos: tw(28.5, 11.0), rotY: 0 }, { pos: tw(28.5, 14.5), rotY: 0 },
    // Horizontal corridors
    { pos: tw(10.8, 2.5), rotY: Math.PI / 2 }, { pos: tw(24.5, 2.5), rotY: Math.PI / 2 },
    { pos: tw(12.5, 20.5), rotY: Math.PI / 2 }, { pos: tw(26.0, 19.5), rotY: Math.PI / 2 }
  ];

  archPositions.forEach(({ pos, rotY }) => {
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);
    g.rotation.y = rotY;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(T * 2.02, 0.28, 0.34), matDarkSteel);
    beam.position.y = H - 0.16;
    g.add(beam);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(T * 1.4, 0.06, 0.14), matGlowCyan);
    strip.position.y = H - 0.32;
    g.add(strip);
    scene.add(g);
  });

  // Return animation updater called every frame!
  return function updateSkeldAnimations(dt, nowMs, sabotage) {
    // Rotate engine plasma rings
    for (let i = 0; i < animated.engineRings.length; i++) {
      animated.engineRings[i].rotation.z += dt * (i % 2 === 0 ? 1.8 : -2.4);
    }

    // Pulse Reactor Core (blue normal -> angry red pulse during Reactor Meltdown!)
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

    // Shimmer Admin hologram
    if (animated.adminHolo) {
      animated.adminHolo.rotation.y += dt * 0.8;
    }

    // Subtle shimmer on Shields hex panels
    animated.shieldHexes.forEach((h, i) => {
      const p = 0.75 + 0.25 * Math.sin(nowMs * 0.005 + i * 0.9);
      h.scale.set(p, 1, p);
    });

    // Blinking server LEDs
    animated.blinkLeds.forEach((led, i) => {
      led.visible = Math.floor(nowMs / 600 + i) % 3 !== 0;
    });
  };
}
