import * as THREE from '/vendor/three/three.module.min.js';

/**
 * STARSHIP 3D - Mobile-Optimized First-Person Three.js Spaceship Engine
 */
export class SpaceshipEngine3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.MAP = window.MAP_DATA;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);
    this.scene.fog = new THREE.Fog(0x0c1426, 16, 44);

    // Main 1st-person camera
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 80);
    this.camera.rotation.order = 'YXZ';

    // Secondary CCTV camera
    this.cctvCamera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 60);
    this.activeCCTVIndex = -1; // -1 = normal 1st person

    // Renderer tuned for crisp visuals + high mobile FPS
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    // Dynamic lights
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.15);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.52);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    this.dirLight.position.set(20, 35, 15);
    this.scene.add(this.dirLight);

    // Player personal headlamp (crucial during Lights Out sabotage!)
    this.headLight = new THREE.PointLight(0xf8fafc, 1.4, 15, 1.4);
    this.scene.add(this.headLight);

    // Entity containers
    this.playerMeshes = new Map(); // id -> { group, leftLeg, rightLeg, label, data, targetPos, targetYaw }
    this.bodyMeshes = new Map();   // bodyId -> Group
    this.taskBeacons = new Map();  // taskId -> Mesh
    this.sabotageBeacons = {};     // lights/reactor -> Mesh
    this.cctvLeds = [];            // blinking red LEDs on ceiling cams
    this.cctvActive = false;

    this.wallTex = this.createSciFiWallTexture();
    this.floorTex = this.createSciFiFloorTexture();

    this.buildSpaceship();
    this.buildStarfield();

    window.addEventListener('resize', () => this.onResize());
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.cctvCamera.aspect = w / h;
    this.cctvCamera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  createSciFiWallTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 256, 256);

    // Upper & lower wall panels
    ctx.fillStyle = '#3f4f66';
    ctx.fillRect(8, 12, 240, 108);
    ctx.fillStyle = '#293548';
    ctx.fillRect(8, 136, 240, 108);

    // Glowing cyan sci-fi trim strip in middle
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 122, 256, 8);

    // Subtle rivets & seam lines
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.fillStyle = '#64748b';
    [22, 234].forEach(x => {
      [26, 104, 152, 228].forEach(y => {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createSciFiFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 124);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(64, 0); ctx.lineTo(64, 128);
    ctx.moveTo(0, 64); ctx.lineTo(128, 64);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createTextSprite(text, subText = '', bgColor = 'rgba(15,23,42,0.82)', textColor = '#f8fafc', borderColor = '#38bdf8') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 140;
    const ctx = c.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(10, 10, 492, 120, 20);
    } else {
      ctx.rect(10, 10, 492, 120);
    }
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(text, 256, subText ? 54 : 72);

    if (subText) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(subText, 256, 102);
    }

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.4, 0.66, 1);
    return sp;
  }

  buildStarfield() {
    const count = 400;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 140 + 30;
      positions[i * 3 + 1] = Math.random() * 25 - 6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 120 + 20;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.25 });
    this.scene.add(new THREE.Points(geo, mat));
  }

  buildSpaceship() {
    const MAP = this.MAP;
    const T = MAP.TILE_SIZE;
    const H = MAP.WALL_HEIGHT;

    // 1. Merge adjacent walls horizontally per row for low draw calls
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.wallTex,
      roughness: 0.55,
      metalness: 0.25
    });

    for (let r = 0; r < MAP.ROWS; r++) {
      let c = 0;
      while (c < MAP.COLS) {
        if (MAP.GRID[r][c] === '#') {
          const startC = c;
          while (c < MAP.COLS && MAP.GRID[r][c] === '#') c++;
          const runLen = c - startC;
          const geo = new THREE.BoxGeometry(runLen * T, H, T);
          const mesh = new THREE.Mesh(geo, wallMat);
          mesh.position.set((startC + runLen / 2) * T, H / 2, (r + 0.5) * T);
          this.scene.add(mesh);
        } else {
          c++;
        }
      }
    }

    // 2. Floor & Ceiling grouped by room code
    const floorGeosByRoom = {};
    for (let r = 0; r < MAP.ROWS; r++) {
      let c = 0;
      while (c < MAP.COLS) {
        const ch = MAP.GRID[r][c];
        if (ch !== '#') {
          const startC = c;
          while (c < MAP.COLS && MAP.GRID[r][c] === ch) c++;
          const runLen = c - startC;
          const room = MAP.ROOMS[ch] || MAP.ROOMS['.'];
          if (!floorGeosByRoom[ch]) {
            floorGeosByRoom[ch] = new THREE.MeshStandardMaterial({
              color: new THREE.Color(room.floorColor),
              map: this.floorTex,
              roughness: 0.72,
              metalness: 0.12
            });
          }
          const fGeo = new THREE.PlaneGeometry(runLen * T, T);
          const fMesh = new THREE.Mesh(fGeo, floorGeosByRoom[ch]);
          fMesh.rotation.x = -Math.PI / 2;
          fMesh.position.set((startC + runLen / 2) * T, 0, (r + 0.5) * T);
          this.scene.add(fMesh);
        } else {
          c++;
        }
      }
    }

    // Single crisp spaceship ceiling plane
    const ceilGeo = new THREE.PlaneGeometry(MAP.COLS * T, MAP.ROWS * T);
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x162033, roughness: 0.85 });
    const ceil = new THREE.Mesh(ceilGeo, ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set((MAP.COLS * T) / 2, H, (MAP.ROWS * T) / 2);
    this.scene.add(ceil);

    // 3. Hanging Room Signs + Ceiling Light Panels
    for (const [code, room] of Object.entries(MAP.ROOMS)) {
      if (code === '.') continue;
      // Glowing ceiling panel
      const lightPanel = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.1, 1.0),
        new THREE.MeshBasicMaterial({ color: room.accent })
      );
      lightPanel.position.set(room.center.x, H - 0.06, room.center.z);
      this.scene.add(lightPanel);

      // Floating room label near ceiling
      const sign = this.createTextSprite(room.name, room.eng, 'rgba(15,23,42,0.85)', '#ffffff', room.accent);
      sign.position.set(room.center.x, H - 0.85, room.center.z);
      sign.scale.set(2.8, 0.78, 1);
      this.scene.add(sign);
    }

    // 4. Cafeteria Emergency Table + Button
    const eb = MAP.EMERGENCY_BUTTON;
    const tableGroup = new THREE.Group();
    tableGroup.position.set(eb.x, 0, eb.z);
    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 0.95, 16),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.4 })
    );
    tableBase.position.y = 0.475;
    tableGroup.add(tableBase);

    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.25, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.5 })
    );
    tableTop.position.y = 1.0;
    tableGroup.add(tableTop);

    const redBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.42, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.6 })
    );
    redBtn.position.y = 1.16;
    tableGroup.add(redBtn);

    const ebLabel = this.createTextSprite('긴급 회의', 'EMERGENCY', 'rgba(127,29,29,0.88)', '#fecaca', '#ef4444');
    ebLabel.position.set(0, 2.05, 0);
    ebLabel.scale.set(1.9, 0.52, 1);
    tableGroup.add(ebLabel);
    this.scene.add(tableGroup);

    // 5. Task Consoles & Beacons
    for (const t of MAP.TASKS) {
      const g = new THREE.Group();
      g.position.set(t.pos.x, 0, t.pos.z);

      if (t.type === 'scan') {
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(1.0, 1.1, 0.12, 20),
          new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x065f46, emissiveIntensity: 0.6 })
        );
        pad.position.y = 0.06;
        g.add(pad);
      } else {
        const stand = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 1.25, 0.55),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.4 })
        );
        stand.position.y = 0.625;
        g.add(stand);

        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.46, 0.6),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        screen.position.y = 1.05;
        g.add(screen);
      }

      // Pulsing golden beacon ring (shown only if this task is assigned & incomplete for local player)
      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: false })
      );
      beacon.position.y = 1.95;
      beacon.visible = false;
      g.add(beacon);
      this.taskBeacons.set(t.id, beacon);

      this.scene.add(g);
    }

    // 6. Security CCTV Console + 4 Ceiling Cameras
    const cc = MAP.CCTV_CONSOLE;
    const cctvDesk = new THREE.Group();
    cctvDesk.position.set(cc.pos.x, 0, cc.pos.z);
    const deskMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 1.15, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
    );
    deskMesh.position.y = 0.575;
    cctvDesk.add(deskMesh);

    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.62, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x6366f1 })
    );
    monitor.position.set(0, 1.48, 0);
    cctvDesk.add(monitor);

    const cctvSign = this.createTextSprite('CCTV 보안실', 'SECURITY CAM', 'rgba(30,27,75,0.88)', '#c7d2fe', '#818cf8');
    cctvSign.position.set(0, 2.25, 0);
    cctvSign.scale.set(1.8, 0.5, 1);
    cctvDesk.add(cctvSign);
    this.scene.add(cctvDesk);

    // 4 ceiling cameras with blinking LED
    for (const camDef of MAP.CCTV_CAMERAS) {
      const camGroup = new THREE.Group();
      camGroup.position.set(camDef.pos.x, H - 0.35, camDef.pos.z);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.24, 0.48),
        new THREE.MeshStandardMaterial({ color: 0x475569 })
      );
      camGroup.add(body);
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x334155 })
      );
      led.position.set(0, -0.05, 0.28);
      camGroup.add(led);
      camGroup.lookAt(camDef.lookAt.x, camDef.lookAt.y, camDef.lookAt.z);
      this.cctvLeds.push(led);
      this.scene.add(camGroup);
    }

    // 7. Vents (floor grates)
    for (const v of MAP.VENTS) {
      const vent = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.08, 0.78),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 })
      );
      vent.position.set(v.pos.x, 0.04, v.pos.z);
      this.scene.add(vent);

      // Slats
      for (let i = -2; i <= 2; i++) {
        const slat = new THREE.Mesh(
          new THREE.BoxGeometry(0.88, 0.1, 0.06),
          new THREE.MeshBasicMaterial({ color: 0x0f172a })
        );
        slat.position.set(v.pos.x, 0.05, v.pos.z + i * 0.14);
        this.scene.add(slat);
      }
    }

    // 8. Sabotage Repair Panels (Electrical Lights + O2 Reactor)
    for (const [sType, sDef] of Object.entries(MAP.SABOTAGES)) {
      const sg = new THREE.Group();
      sg.position.set(sDef.pos.x, 0, sDef.pos.z);

      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 1.45, 0.55),
        new THREE.MeshStandardMaterial({ color: 0x7f1d1d, metalness: 0.4, roughness: 0.4 })
      );
      panel.position.y = 0.725;
      sg.add(panel);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      beacon.position.y = 2.05;
      beacon.visible = false;
      sg.add(beacon);
      this.sabotageBeacons[sType] = beacon;

      this.scene.add(sg);
    }
  }

  /**
   * Build stylized 3D Among Us bean character with visor, backpack, legs, hat & floating nameplate
   */
  createPlayerMesh(player, viewerIsImpostor) {
    const MAP = this.MAP;
    const colorDef = MAP.COLORS.find(c => c.id === player.color) || MAP.COLORS[0];
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorDef.hex),
      roughness: 0.35,
      metalness: 0.08,
      transparent: true,
      opacity: 1.0
    });

    // Capsule torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.55, 8, 16), bodyMat);
    torso.position.y = 1.05;
    group.add(torso);

    // Visor (+Z is front of model)
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.15,
      metalness: 0.6,
      transparent: true,
      opacity: 0.95
    });
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 0.22), visorMat);
    visor.position.set(0, 1.24, 0.31);
    group.add(visor);

    // Backpack (-Z is back)
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.24), bodyMat);
    pack.position.set(0, 1.02, -0.36);
    group.add(pack);

    // Legs
    const legGeo = new THREE.CapsuleGeometry(0.14, 0.26, 6, 10);
    const leftLeg = new THREE.Mesh(legGeo, bodyMat);
    leftLeg.position.set(-0.18, 0.32, 0);
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, bodyMat);
    rightLeg.position.set(0.18, 0.32, 0);
    group.add(rightLeg);

    // Hat on head (y ~ 1.72)
    const hatGroup = this.createHatMesh(player.hat);
    if (hatGroup) {
      hatGroup.position.y = 1.66;
      group.add(hatGroup);
    }

    // Nameplate
    const isPartnerImp = viewerIsImpostor && player.role === 'impostor';
    const nameColor = isPartnerImp ? '#f87171' : '#f8fafc';
    const borderColor = isPartnerImp ? '#ef4444' : colorDef.hex;
    const label = this.createTextSprite(player.name, '', 'rgba(15,23,42,0.78)', nameColor, borderColor);
    label.position.set(0, 2.25, 0);
    label.scale.set(1.75, 0.44, 1);
    group.add(label);

    return {
      group,
      bodyMat,
      visorMat,
      leftLeg,
      rightLeg,
      label,
      color: player.color,
      hat: player.hat,
      name: player.name,
      role: player.role,
      targetPos: new THREE.Vector3(player.x || 0, 0, player.z || 0),
      targetYaw: player.yaw || 0,
      walkPhase: 0
    };
  }

  createHatMesh(hatId) {
    if (!hatId || hatId === 'none') return null;
    const g = new THREE.Group();
    if (hatId === 'crown') {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.22, 0.2, 6),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.2 })
      );
      base.position.y = 0.1;
      g.add(base);
    } else if (hatId === 'party') {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.46, 12),
        new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.4 })
      );
      cone.position.y = 0.23;
      g.add(cone);
    } else if (hatId === 'sprout') {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0x22c55e })
      );
      stem.position.y = 0.12;
      g.add(stem);
      const leaf1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshStandardMaterial({ color: 0x4ade80 }));
      leaf1.scale.set(1.4, 0.45, 0.8);
      leaf1.position.set(0.11, 0.24, 0);
      g.add(leaf1);
      const leaf2 = leaf1.clone();
      leaf2.position.set(-0.11, 0.24, 0);
      g.add(leaf2);
    } else if (hatId === 'antenna') {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
      rod.position.y = 0.17;
      g.add(rod);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      orb.position.y = 0.36;
      g.add(orb);
    } else if (hatId === 'horns') {
      const hornGeo = new THREE.ConeGeometry(0.08, 0.26, 8);
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xdc2626 });
      const h1 = new THREE.Mesh(hornGeo, hornMat);
      h1.position.set(-0.18, 0.12, 0);
      h1.rotation.z = 0.35;
      g.add(h1);
      const h2 = new THREE.Mesh(hornGeo, hornMat);
      h2.position.set(0.18, 0.12, 0);
      h2.rotation.z = -0.35;
      g.add(h2);
    } else if (hatId === 'chef') {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      band.position.y = 0.09;
      g.add(band);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      puff.position.y = 0.28;
      g.add(puff);
    } else if (hatId === 'cap') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
      g.add(dome);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.32), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
      brim.position.set(0, 0.02, 0.26);
      g.add(brim);
    }
    return g;
  }

  createDeadBodyMesh(body) {
    const MAP = this.MAP;
    const colorDef = MAP.COLORS.find(c => c.id === body.color) || MAP.COLORS[0];
    const g = new THREE.Group();
    g.position.set(body.x, 0, body.z);

    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorDef.hex), roughness: 0.4 });
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.45, 14), mat);
    lower.position.y = 0.22;
    g.add(lower);

    // Classic white bone sticking out
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 8), boneMat);
    bone.position.y = 0.56;
    g.add(bone);
    const knob1 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), boneMat);
    knob1.position.set(-0.07, 0.74, 0);
    g.add(knob1);
    const knob2 = knob1.clone();
    knob2.position.set(0.07, 0.74, 0);
    g.add(knob2);

    return g;
  }

  syncPlayers(players, myId, viewerIsImpostor, viewerAlive) {
    const activeIds = new Set();

    for (const p of players) {
      if (p.id === myId) continue; // Don't render own body in 1st-person
      activeIds.add(p.id);

      let entry = this.playerMeshes.get(p.id);
      if (!entry || entry.color !== p.color || entry.hat !== p.hat || entry.name !== p.name || entry.role !== p.role) {
        if (entry) this.scene.remove(entry.group);
        entry = this.createPlayerMesh(p, viewerIsImpostor);
        entry.group.position.set(p.x, 0, p.z);
        this.scene.add(entry.group);
        this.playerMeshes.set(p.id, entry);
      }

      entry.targetPos.set(p.x, 0, p.z);
      entry.targetYaw = p.yaw || 0;
      entry.alive = p.alive;
      entry.inVent = Boolean(p.inVent);

      // Visibility rules:
      // - In vent -> hidden
      // - Ghost -> only visible if viewer is also dead
      if (p.inVent) {
        entry.group.visible = false;
      } else if (!p.alive) {
        entry.group.visible = !viewerAlive;
        entry.bodyMat.opacity = 0.42;
        entry.visorMat.opacity = 0.42;
      } else {
        entry.group.visible = true;
        entry.bodyMat.opacity = 1.0;
        entry.visorMat.opacity = 0.95;
      }
    }

    for (const [id, entry] of this.playerMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.group);
        this.playerMeshes.delete(id);
      }
    }
  }

  syncDeadBodies(deadBodies) {
    const activeIds = new Set();
    for (const b of deadBodies || []) {
      activeIds.add(b.id);
      if (!this.bodyMeshes.has(b.id)) {
        const mesh = this.createDeadBodyMesh(b);
        this.scene.add(mesh);
        this.bodyMeshes.set(b.id, mesh);
      }
    }
    for (const [id, mesh] of this.bodyMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.bodyMeshes.delete(id);
      }
    }
  }

  updateTaskBeacons(myTasks, role) {
    const incomplete = new Set((myTasks || []).filter(t => !t.completed).map(t => t.id));
    for (const [taskId, mesh] of this.taskBeacons.entries()) {
      mesh.visible = role === 'crewmate' && incomplete.has(taskId);
    }
  }

  setCCTVStatus(active) {
    this.cctvActive = Boolean(active);
  }

  setCCTVViewIndex(idx) {
    this.activeCCTVIndex = idx; // -1 = 1st person, 0..3 = CCTV camera
  }

  renderFrame({ me, sabotage, role, dt }) {
    const now = performance.now();

    // 1. Update camera & headlight
    if (me) {
      const bob = me.moving && me.alive && !me.inVent ? Math.sin(now * 0.014) * 0.045 : 0;
      const eyeY = me.inVent ? 0.55 : (this.MAP.EYE_HEIGHT + bob);
      this.camera.position.set(me.x, eyeY, me.z);
      this.camera.rotation.y = me.yaw;
      this.camera.rotation.x = me.pitch;
      this.headLight.position.set(me.x, eyeY + 0.2, me.z);
    }

    // 2. Smoothly interpolate other players & animate walking feet
    const lerpAlpha = Math.min(1, dt * 14);
    for (const entry of this.playerMeshes.values()) {
      const prevX = entry.group.position.x;
      const prevZ = entry.group.position.z;
      entry.group.position.x = THREE.MathUtils.lerp(prevX, entry.targetPos.x, lerpAlpha);
      entry.group.position.z = THREE.MathUtils.lerp(prevZ, entry.targetPos.z, lerpAlpha);

      // Ghosts float gently
      entry.group.position.y = entry.alive ? 0 : (0.3 + Math.sin(now * 0.005) * 0.14);

      const moved = Math.hypot(entry.group.position.x - prevX, entry.group.position.z - prevZ);
      if (moved > 0.004 && entry.alive) {
        entry.walkPhase += dt * 13;
        entry.leftLeg.rotation.x = Math.sin(entry.walkPhase) * 0.65;
        entry.rightLeg.rotation.x = -Math.sin(entry.walkPhase) * 0.65;
      } else {
        entry.leftLeg.rotation.x *= 0.82;
        entry.rightLeg.rotation.x *= 0.82;
      }

      // Smooth yaw rotation (server yaw: atan2(dx, dz) -> Three.js +Z forward matches rotation.y = yaw)
      let diff = entry.targetYaw - entry.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      entry.group.rotation.y += diff * Math.min(1, dt * 12);

      // Hide distant nameplates during Lights Out for Crewmates
      if (sabotage && sabotage.type === 'lights' && role !== 'impostor' && me) {
        const dist = Math.hypot(entry.group.position.x - me.x, entry.group.position.z - me.z);
        entry.label.visible = dist < 5.5;
      } else {
        entry.label.visible = true;
      }
    }

    // 3. Spin task beacons & sabotage beacons
    for (const mesh of this.taskBeacons.values()) {
      if (mesh.visible) {
        mesh.rotation.y += dt * 2.2;
        mesh.position.y = 1.9 + Math.sin(now * 0.006) * 0.14;
      }
    }
    for (const [sType, beacon] of Object.entries(this.sabotageBeacons)) {
      const isAct = Boolean(sabotage && sabotage.type === sType);
      beacon.visible = isAct;
      if (isAct) {
        const s = 0.85 + Math.sin(now * 0.015) * 0.25;
        beacon.scale.set(s, s, s);
      }
    }

    // 4. Blinking red LED on ceiling CCTV cameras when anyone watches CCTV
    const blinkOn = this.cctvActive && Math.floor(now / 450) % 2 === 0;
    for (const led of this.cctvLeds) {
      led.material.color.setHex(blinkOn ? 0xef4444 : 0x334155);
    }

    // 5. Dynamic Lighting for Sabotages (Lights Out vs Reactor vs Normal)
    const isLightsOut = sabotage && sabotage.type === 'lights' && role !== 'impostor' && me?.alive;
    const isReactor = sabotage && sabotage.type === 'reactor';

    if (isLightsOut && this.activeCCTVIndex < 0) {
      this.hemiLight.intensity = 0.08;
      this.ambientLight.intensity = 0.05;
      this.ambientLight.color.setHex(0x94a3b8);
      this.dirLight.intensity = 0.03;
      this.headLight.intensity = 1.85;
      this.headLight.distance = 8.5;
      this.scene.fog.near = 2.0;
      this.scene.fog.far = 9.0;
      this.scene.fog.color.setHex(0x020617);
    } else if (isReactor) {
      const alarm = 0.5 + 0.5 * Math.sin(now * 0.008);
      this.hemiLight.intensity = 0.9;
      this.ambientLight.intensity = 0.55;
      this.ambientLight.color.setRGB(1, 0.35 + 0.45 * (1 - alarm), 0.35 + 0.45 * (1 - alarm));
      this.dirLight.intensity = 0.35;
      this.headLight.intensity = 1.2;
      this.headLight.distance = 16;
      this.scene.fog.near = 14;
      this.scene.fog.far = 42;
      this.scene.fog.color.setHex(0x280c12);
    } else {
      this.hemiLight.intensity = 1.15;
      this.ambientLight.intensity = 0.55;
      this.ambientLight.color.setHex(0xffffff);
      this.dirLight.intensity = 0.45;
      this.headLight.intensity = 1.3;
      this.headLight.distance = 16;
      this.scene.fog.near = 16;
      this.scene.fog.far = 46;
      this.scene.fog.color.setHex(0x0c1426);
    }

    // 6. Render either CCTV camera or 1st-person player camera
    if (this.activeCCTVIndex >= 0 && this.activeCCTVIndex < this.MAP.CCTV_CAMERAS.length) {
      const camDef = this.MAP.CCTV_CAMERAS[this.activeCCTVIndex];
      this.cctvCamera.position.set(camDef.pos.x, camDef.pos.y, camDef.pos.z);
      const sway = Math.sin(now * 0.0012) * 1.4;
      this.cctvCamera.lookAt(camDef.lookAt.x + sway, camDef.lookAt.y, camDef.lookAt.z);
      this.renderer.render(this.scene, this.cctvCamera);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
