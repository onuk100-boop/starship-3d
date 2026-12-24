import * as THREE from '/vendor/three/three.module.min.js';

/**
 * STARSHIP 3D - Authentic 42x28 "The Skeld" 14-Room Furniture, Machinery, Space Windows & Animations
 * Every single solid prop's exact (x, z) matches MAP.STATIC_CIRCLES & MAP.STATIC_BOXES so visuals & collision are 1:1!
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
    adminHolo: null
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

  // ================= 1. CAFETERIA (식당 — 4 Iconic Round Tables + Windows + Trash Chute) =================
  const cupColors = [0xef4444, 0x38bdf8, 0x4ade80, 0xfacc15];
  ['cafe_tbl_nw', 'cafe_tbl_ne', 'cafe_tbl_sw', 'cafe_tbl_se'].forEach((id, idx) => {
    const c = getCircle(id);
    if (!c) return;
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 0.82, 12), matDarkSteel);
    ped.position.y = 0.41;
    g.add(ped);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(c.r, c.r, 0.1, 18), matLightSteel);
    top.position.y = 0.85;
    g.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(c.r, 0.04, 8, 22), matMidSteel);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.85;
    g.add(rim);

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

    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2 + 0.4;
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.46, 10), matMidSteel);
      stool.position.set(Math.cos(ang) * (c.r - 0.06), 0.23, Math.sin(ang) * (c.r - 0.06));
      g.add(stool);
    }
    scene.add(g);
  });

  // Cafeteria North panoramic space windows (aligned to expanded 16x8 Cafeteria!)
  addSpaceWindow(tw(19.5, 0.5).x, 2.05, 1.02 * T, 5.8, 1.7, 0, texSpace);
  addSpaceWindow(tw(25.5, 0.5).x, 2.05, 1.02 * T, 5.8, 1.7, 0, texSpacePlanet);

  // Cafeteria Trash Chute (aligned with cafe_trash collider)
  {
    const b = getBox('cafe_trash');
    if (b) {
      const g = new THREE.Group();
      g.position.set(b.cx, 0, b.cz);
      const box = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 2, 1.85, b.hz * 2), matMidSteel);
      box.position.y = 0.92;
      g.add(box);
      const chute = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 2 + 0.06, 0.72, b.hz * 1.4), matTrimDark);
      chute.position.y = 1.05;
      g.add(chute);
      const led = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 2 + 0.08, 0.12, b.hz * 1.1), matGlowGreen);
      led.position.y = 1.62;
      g.add(led);
      scene.add(g);
    }
  }

  // ================= 2. MEDBAY (의무실 — 3 Hospital Beds + Sample Tubes + Scan Arch) =================
  ['med_bed_1', 'med_bed_2', 'med_bed_3'].forEach((id) => {
    const b = getBox(id);
    if (!b) return;
    const g = new THREE.Group();
    g.position.set(b.cx, 0, b.cz);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 2, 0.45, b.hz * 2), matLightSteel);
    frame.position.y = 0.28;
    g.add(frame);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 1.9, 0.18, b.hz * 1.85), matWhiteSheet);
    mattress.position.y = 0.56;
    g.add(mattress);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 1.2, 0.2, b.hz * 1.9), matMedCyan);
    blanket.position.set(-0.22, 0.57, 0);
    g.add(blanket);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.52), matWhiteSheet);
    pillow.position.set(0.5, 0.7, 0);
    g.add(pillow);
    // Wall ECG Monitor
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.45, 0.65), matDarkSteel);
    mon.position.set(0.84, 1.6, 0);
    g.add(mon);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.36), new THREE.MeshBasicMaterial({ map: texMonMed }));
    scr.position.set(0.76, 1.6, 0);
    scr.rotation.y = -Math.PI / 2;
    g.add(scr);
    scene.add(g);
  });

  {
    const b = getBox('med_sample');
    if (b) {
      const g = new THREE.Group();
      g.position.set(b.cx, 0, b.cz);
      const desk = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 2, 0.95, b.hz * 2), matLightSteel);
      desk.position.y = 0.475;
      g.add(desk);
      const tubeColors = [0x38bdf8, 0x4ade80, 0xf472b6, 0xfacc15, 0xa855f7];
      tubeColors.forEach((col, i) => {
        const tube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.36, 10),
          new THREE.MeshBasicMaterial({ color: col })
        );
        tube.position.set(0.05, 1.15, -0.52 + i * 0.26);
        g.add(tube);
      });
      scene.add(g);
    }

    // MedBay glowing scan ring over scan pad
    const scanTask = MAP.TASKS.find(t => t.id === 'med_scan');
    if (scanTask) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.07, 10, 28), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(scanTask.pos.x, 0.14, scanTask.pos.z);
      scene.add(ring);
    }
  }

  // ================= 3 & 4. UPPER & LOWER ENGINE (상·하부 엔진) =================
  ['ueng_core', 'leng_core'].forEach((id) => {
    const c = getCircle(id);
    if (!c) return;
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(c.r - 0.04, c.r + 0.04, 1.0, 14), matDarkSteel);
    base.position.y = 0.5;
    g.add(base);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 2.1, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.85, roughness: 0.2 })
    );
    core.position.y = 1.95;
    g.add(core);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.96, 0.72, 14), matMidSteel);
    cap.position.y = 3.2;
    g.add(cap);

    [1.45, 2.05, 2.6].forEach((ry, ri) => {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.085, 8, 18), ri === 1 ? matGlowCyan : matGold);
      torus.rotation.x = Math.PI / 2;
      torus.position.y = ry;
      g.add(torus);
      animated.engineRings.push(torus);
    });

    [-0.55, 0.55].forEach(pz => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 4.6, 10), matMidSteel);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(-2.6, 2.4, pz);
      g.add(pipe);
    });

    scene.add(g);
    addFuelCan(c.x - 1.9, c.z + 1.4, 0.4);
  });

  // ================= 5. REACTOR (원자로) =================
  {
    const c = getCircle('reactor_core');
    if (c) {
      const g = new THREE.Group();
      g.position.set(c.x, 0, c.z);

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(c.r - 0.05, c.r + 0.05, 0.75, 16), matDarkSteel);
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

      const glassCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 2.5, 16), matGlass);
      glassCyl.position.y = 2.0;
      g.add(glassCyl);

      [1.2, 2.0, 2.8].forEach((ry) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.08, 8, 20), matGlowCyan);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = ry;
        g.add(ring);
        animated.reactorRings.push(ring);
      });

      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.0, 0.55, 16), matDarkSteel);
      topCap.position.y = 3.5;
      g.add(topCap);
      scene.add(g);
    }

    // Simon Says 3x3 LED grid on North wall of Reactor
    const sp = tw(3.2, 9.0);
    const simon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.16), matDarkSteel);
    simon.position.set(sp.x, 1.7, 9.04 * T);
    scene.add(simon);
    for (let gy = 0; gy < 3; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.06), (gx + gy) % 2 === 0 ? matGlowCyan : matMidSteel);
        led.position.set(sp.x - 0.3 + gx * 0.3, 1.4 + gy * 0.3, 9.1 * T);
        scene.add(led);
      }
    }
  }

  // ================= 6. SECURITY (보안실) =================
  {
    const sc = MAP.CCTV_CONSOLE.pos;
    const monScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.08, 0.6),
      new THREE.MeshBasicMaterial({ map: texMonCctv })
    );
    monScreen.position.set(sc.x, 1.48, sc.z + 0.09);
    scene.add(monScreen);
    addChair(sc.x, sc.z + 1.05, Math.PI);

    const sr = getBox('sec_rack');
    if (sr) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(sr.hx * 2, 2.5, sr.hz * 2), matDarkSteel);
      rack.position.set(sr.cx, 1.25, sr.cz);
      scene.add(rack);
      [0.7, 1.15, 1.6, 2.05].forEach((ly, i) => {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, sr.hz * 2 + 0.04), i % 2 === 0 ? matGlowGreen : matGlowCyan);
        led.position.set(sr.cx, ly, sr.cz);
        scene.add(led);
        animated.blinkLeds.push(led);
      });
    }
  }

  // ================= 7. ELECTRICAL (전기실 — with authentic interior divider wall + servers!) =================
  {
    ['elec_cab_1', 'elec_cab_2'].forEach((id, i) => {
      const b = getBox(id);
      if (!b) return;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 2, 2.6, b.hz * 2), matDarkSteel);
      cab.position.set(b.cx, 1.3, b.cz);
      scene.add(cab);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 1.8, 0.14, b.hz * 2 + 0.04), i === 0 ? matGlowAmber : matGlowCyan);
      stripe.position.set(b.cx, 2.15, b.cz);
      scene.add(stripe);
      animated.blinkLeds.push(stripe);
    });

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 11.0, 10), matGold);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(tw(15.0, 20.6).x, 3.25, tw(15.0, 20.6).z);
    scene.add(pipe);

    const dp = getBox('elec_dist');
    if (dp) {
      const distBox = new THREE.Mesh(new THREE.BoxGeometry(dp.hx * 2, 1.5, dp.hz * 2), matMidSteel);
      distBox.position.set(dp.cx, 0.75, dp.cz);
      scene.add(distBox);
      [-0.32, 0, 0.32].forEach((dz, i) => {
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14), [matGlowAmber, matGlowCyan, matGlowGreen][i]);
        dial.rotation.z = Math.PI / 2;
        dial.position.set(dp.cx - dp.hx - 0.04, 1.05, dp.cz + dz);
        scene.add(dial);
      });
    }
  }

  // ================= 8. STORAGE (창고 — Exact Iconic Skeld Giant Container & Crate Monument!) =================
  {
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

    // 5. Top-Left Diagonal Wall: 3 Blue Barrels + 1 Green Crate (exact screenshot top-left!)
    const nwb = getBox('stor_nw_barrels');
    if (nwb) {
      addBlueBarrel(nwb.cx - 0.15, nwb.cz + 0.75);
      addBlueBarrel(nwb.cx + 0.05, nwb.cz);
      addBlueBarrel(nwb.cx + 0.25, nwb.cz - 0.75);
    }
    const nwc = getBox('stor_nw_crate');
    if (nwc) {
      const c = createSciFiGreenCrate(1.08);
      c.position.set(nwc.cx, 0, nwc.cz);
      c.rotation.y = -0.22;
      scene.add(c);
    }

    // 6. Bottom-Right Storage Trash Chute with Yellow-Black Hazard Floor Border & Wall Lever!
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
      hctx.fillStyle = '#475569';
      hctx.fillRect(32, 32, 192, 192);
      hctx.strokeStyle = '#1e293b';
      hctx.lineWidth = 8;
      hctx.strokeRect(32, 32, 192, 192);
      const chutePos = tw(27.6, 28.8);
      const chuteFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 2.0),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc) })
      );
      chuteFloor.rotation.x = -Math.PI / 2;
      chuteFloor.position.set(chutePos.x, 0.025, chutePos.z);
      scene.add(chuteFloor);

      // Trash lever on right wall
      const leverBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.32), matDarkSteel);
      leverBase.position.set(28.92 * T, 1.35, chutePos.z - 0.6);
      scene.add(leverBase);
    }

    // 7. Top-Right Mop Bucket in NE corner (just like the screenshot!)
    {
      const mp = tw(28.2, 20.5);
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 12), matLightSteel);
      bucket.position.set(mp.x, 0.21, mp.z);
      scene.add(bucket);
      const mopStick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 8), matWoodCrate);
      mopStick.position.set(mp.x + 0.06, 0.72, mp.z);
      mopStick.rotation.z = -0.22;
      scene.add(mopStick);
    }
  }

  // ================= 9. ADMIN (관리실 — Holographic Map Table + Card Swipe Desk) =================
  {
    const ac = MAP.ADMIN_CONSOLE.pos;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.84),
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

    const cd = getBox('admin_card_desk');
    if (cd) {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(cd.hx * 2, 0.92, cd.hz * 2), matMidSteel);
      desk.position.set(cd.cx, 0.46, cd.cz);
      scene.add(desk);
      const reader = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.5), matDarkSteel);
      reader.position.set(cd.cx - 0.1, 1.03, cd.cz);
      scene.add(reader);
      addChair(cd.cx - 0.9, cd.cz, Math.PI / 2);
    }
  }

  // ================= 10. WEAPONS (무기고 — Turret Console + Space Windows + Ammo) =================
  {
    addSpaceWindow(tw(38.0, 0.5).x, 2.0, 1.02 * T, 5.4, 1.65, 0, texSpaceWeapons);
    addSpaceWindow(41.98 * T, 2.0, tw(41.5, 3.0).z, 4.8, 1.65, -Math.PI / 2, texSpace);

    const wt = getBox('weap_turret');
    if (wt) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(wt.hx * 2, 1.0, wt.hz * 2), matDarkSteel);
      base.position.set(wt.cx, 0.5, wt.cz);
      scene.add(base);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.9, 10), matGlowGreen);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(wt.cx + 0.35, 1.15, wt.cz);
      scene.add(barrel);
      addChair(wt.cx - 0.95, wt.cz, Math.PI / 2);
    }

    const ammo = getBox('weap_ammo');
    if (ammo) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(ammo.hx * 2, 0.86, ammo.hz * 2), matMidSteel);
      box.position.set(ammo.cx, 0.43, ammo.cz);
      scene.add(box);
    }
  }

  // ================= 11. O2 (산소실 — Glass Tree Terrarium + Twin O2 Tanks) =================
  {
    const tc = getCircle('o2_tree');
    if (tc) {
      const g = new THREE.Group();
      g.position.set(tc.x, 0, tc.z);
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
    }

    const tb = getBox('o2_tanks');
    if (tb) {
      [-0.26, 0.26].forEach(ox => {
        const tank = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.23, 1.3, 8, 12),
          new THREE.MeshStandardMaterial({ color: 0x06b6d4, metalness: 0.45, roughness: 0.3 })
        );
        tank.position.set(tb.cx + ox, 1.0, tb.cz);
        scene.add(tank);
      });
    }
  }

  // ================= 12. NAVIGATION (항해실 — Panoramic Cockpit Window + Helm + Pilot Chairs) =================
  {
    addSpaceWindow(42.96 * T, 2.0, tw(42.5, 13.0).z, 7.6, 2.1, -Math.PI / 2, texSpacePlanet);

    const nh = getBox('nav_helm');
    if (nh) {
      const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(nh.hx * 2, 1.05, nh.hz * 2), matDarkSteel);
      consoleBox.position.set(nh.cx, 0.525, nh.cz);
      scene.add(consoleBox);
      const radar = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.68), new THREE.MeshBasicMaterial({ map: texMonNav }));
      radar.position.set(nh.cx - nh.hx - 0.02, 1.36, nh.cz);
      radar.rotation.y = -Math.PI / 2;
      scene.add(radar);
      addChair(nh.cx - 1.35, nh.cz - 0.72, Math.PI / 2);
      addChair(nh.cx - 1.35, nh.cz + 0.72, Math.PI / 2);
    }
  }

  // ================= 13. SHIELDS (실드 — 7 Glowing Hex Shield Panels + Space Window) =================
  {
    const sg = getBox('shields_gen');
    if (sg) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(sg.hx * 2, 1.05, sg.hz * 2), matDarkSteel);
      base.position.set(sg.cx, 0.525, sg.cz);
      scene.add(base);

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
        hex.position.set(sg.cx + 0.45, 1.9 + dy, sg.cz + dz);
        scene.add(hex);
        animated.shieldHexes.push(hex);
      });
    }
    addSpaceWindow(tw(38.0, 24.5).x, 2.0, 24.98 * T, 5.2, 1.55, Math.PI, texSpace);
  }

  // ================= 14. COMMUNICATIONS (통신실 — Oscilloscope Desk + Dual Server Towers) =================
  {
    const cd = getBox('comms_desk');
    if (cd) {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(cd.hx * 2, 0.96, cd.hz * 2), matDarkSteel);
      desk.position.set(cd.cx, 0.48, cd.cz);
      scene.add(desk);
      const mon = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.72), new THREE.MeshBasicMaterial({ map: texMonComms }));
      mon.position.set(cd.cx, 1.48, cd.cz - 0.04);
      mon.rotation.y = Math.PI;
      scene.add(mon);
      addChair(cd.cx, cd.cz - 1.0, 0);
    }

    ['comms_tower_w', 'comms_tower_e'].forEach(id => {
      const b = getBox(id);
      if (!b) return;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 2, 2.7, b.hz * 2), matDarkSteel);
      tower.position.set(b.cx, 1.35, b.cz);
      scene.add(tower);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, b.hz * 2 + 0.04), matGlowRed);
      led.position.set(b.cx, 2.35, b.cz);
      scene.add(led);
      animated.blinkLeds.push(led);
    });
  }

  // ================= 15. CORRIDOR ARCHITECTURAL RIBS & CEILING ARCHES =================
  const archPositions = [
    { pos: tw(6.5, 8.0), rotY: 0 }, { pos: tw(6.5, 13.0), rotY: 0 }, { pos: tw(6.5, 17.5), rotY: 0 },
    { pos: tw(22.5, 10.5), rotY: 0 }, { pos: tw(22.5, 14.5), rotY: 0 }, { pos: tw(22.5, 18.0), rotY: 0 },
    { pos: tw(37.5, 8.5), rotY: 0 }, { pos: tw(37.5, 13.5), rotY: 0 }, { pos: tw(37.5, 17.5), rotY: 0 },
    { pos: tw(12.5, 3.5), rotY: Math.PI / 2 }, { pos: tw(32.5, 3.5), rotY: Math.PI / 2 },
    { pos: tw(15.0, 25.5), rotY: Math.PI / 2 }, { pos: tw(31.5, 23.5), rotY: Math.PI / 2 }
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

  return function updateSkeldAnimations(dt, nowMs, sabotage) {
    // Scroll multi-layer parallax stars across all spaceship windows!
    texStarsSlow.offset.x = (texStarsSlow.offset.x + dt * 0.045) % 1;
    texStarsFast.offset.x = (texStarsFast.offset.x + dt * 0.115) % 1;

    for (let i = 0; i < animated.engineRings.length; i++) {
      animated.engineRings[i].rotation.z += dt * (i % 2 === 0 ? 1.8 : -2.4);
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

    animated.shieldHexes.forEach((h, i) => {
      const p = 0.75 + 0.25 * Math.sin(nowMs * 0.005 + i * 0.9);
      h.scale.set(p, 1, p);
    });

    animated.blinkLeds.forEach((led, i) => {
      led.visible = Math.floor(nowMs / 600 + i) % 3 !== 0;
    });
  };
}
