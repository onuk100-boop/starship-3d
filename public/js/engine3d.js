import * as THREE from '/vendor/three/three.module.min.js';
import { buildSkeldDetails } from './shipProps.js?v=20261225j';

/**
 * STARSHIP 3D - Authentic 14-Room Skeld First-Person Engine
 * Includes real see-through glass windows looking into live 3D moving outer space,
 * bloody dead bodies, 3D slicing kill animation, ghosts & 3-type Skeld sabotage panels.
 */
export class SpaceshipEngine3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.MAP = window.MAP_DATA;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030712);
    this.scene.fog = new THREE.Fog(0x0c1426, 18, 48);

    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 165);
    this.camera.rotation.order = 'YXZ';

    this.cctvCamera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 65);
    this.activeCCTVIndex = -1;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.15);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.52);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    this.dirLight.position.set(25, 38, 18);
    this.scene.add(this.dirLight);

    this.headLight = new THREE.PointLight(0xf8fafc, 1.4, 15, 1.4);
    this.scene.add(this.headLight);

    this.playerMeshes = new Map();
    this.bodyMeshes = new Map();
    this.taskBeacons = new Map();
    this.sabotageBeacons = new Map(); // panelId -> Mesh
    this.cctvLeds = [];
    this.cctvActive = false;
    this.sliceEffects = [];
    this.doorMeshes = new Map();
    this.ventLids = new Map(); // ventId -> { pivot, openUntil }
    this.ventAnims = [];       // active 3D enter/exit impostor dive animations
    this.currentEyeY = this.MAP.EYE_HEIGHT;

    this.wallTex = this.createSciFiWallTexture();
    this.floorTex = this.createSciFiFloorTexture();
    this.cafeFloorTex = this.createCafeteriaDiamondFloorTexture();
    this.medFloorTex = this.createMedBayFloorTexture();
    this.storFloorTex = this.createStorageFloorTexture();
    this.adminFloorTex = this.createAdminCarpetTexture();
    this.shieldsSubfloorTex = this.createShieldsCircuitFloorTexture();
    this.engineFloorTex = this.createEngineFloorTexture();
    this.elecFloorTex = this.createElectricalFloorTexture();
    this.secFloorTex = this.createSecurityFloorTexture();
    this.navFloorTex = this.createNavigationFloorTexture();
    this.commsFloorTex = this.createCommsFloorTexture();
    this.reactorFloorTex = this.createReactorFloorTexture();
    this.o2FloorTex = this.createO2FloorTexture();
    this.hallFloorTex = this.createHallwayFloorTexture();
    this.doorTex = this.createBlastDoorTexture();

    this.exteriorSpace = null;
    this.buildExteriorSpace();
    this.buildSpaceship();
    this.buildBlastDoors();
    this.updateSkeldProps = buildSkeldDetails(this.scene, this.MAP);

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
    // Harmonized Skeld neutral industrial metallic slate-grey hallway bulkhead (blends cleanly with ALL 14 rooms!)
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#6a7582');
    grad.addColorStop(0.5, '#596370');
    grad.addColorStop(1, '#414a56');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Top ceiling cornice
    ctx.fillStyle = '#252e38';
    ctx.fillRect(0, 0, 512, 26);

    // Upper clean architectural steel bulkhead panel
    ctx.fillStyle = '#737f8c';
    ctx.fillRect(16, 36, 480, 194);
    ctx.strokeStyle = '#36414d';
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 36, 480, 194);

    // Subtle horizontal ventilation louvers
    ctx.fillStyle = '#47525e';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(48, 60 + i * 18, 124, 7);
      ctx.fillRect(340, 60 + i * 18, 124, 7);
    }

    // Mid molding rail with soft muted steel-blue accent (clean, never harsh!)
    ctx.fillStyle = '#2e3844';
    ctx.fillRect(0, 240, 512, 32);
    ctx.fillStyle = '#8aa8c2';
    ctx.fillRect(0, 252, 512, 8);

    // Lower wainscot steel panel
    ctx.fillStyle = '#535e6b';
    ctx.fillRect(16, 286, 480, 174);
    ctx.strokeStyle = '#313a45';
    ctx.lineWidth = 6;
    ctx.strokeRect(16, 286, 480, 174);

    // Dark floor baseboard
    ctx.fillStyle = '#212933';
    ctx.fillRect(0, 468, 512, 44);
    ctx.fillStyle = '#606d7a';
    ctx.fillRect(0, 466, 512, 4);

    // Recessed bolts
    ctx.fillStyle = '#9aa7b5';
    [34, 478].forEach(x => {
      [52, 212, 304, 442].forEach(y => {
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createBlastDoorTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#334155';
    ctx.fillRect(10, 10, 236, 236);
    // Hazard stripes across middle
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 106, 256, 44);
    ctx.fillStyle = '#0f172a';
    for (let x = -256; x < 512; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 106);
      ctx.lineTo(x + 18, 106);
      ctx.lineTo(x + 36, 150);
      ctx.lineTo(x + 18, 150);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 248);
    return new THREE.CanvasTexture(c);
  }

  buildBlastDoors() {
    const MAP = this.MAP;
    const T = MAP.TILE_SIZE;
    const H = MAP.WALL_HEIGHT;
    const doorMat = new THREE.MeshStandardMaterial({
      map: this.doorTex,
      roughness: 0.4,
      metalness: 0.65
    });

    for (const [roomId, def] of Object.entries(MAP.DOOR_ROOMS)) {
      const list = [];
      for (const gate of def.gates) {
        const xs = gate.tiles.map(([c]) => (c + 0.5) * T);
        const zs = gate.tiles.map(([, r]) => (r + 0.5) * T);
        const avgX = xs.reduce((a, b) => a + b, 0) / xs.length;
        const avgZ = zs.reduce((a, b) => a + b, 0) / zs.length;
        const span = gate.tiles.length * T;

        const geo = gate.orientation === 'h'
          ? new THREE.BoxGeometry(span, H, 0.36)
          : new THREE.BoxGeometry(0.36, H, span);

        const mesh = new THREE.Mesh(geo, doorMat);
        const openY = H * 1.55;
        const closedY = H / 2;
        mesh.position.set(avgX, openY, avgZ);
        mesh.visible = false;
        this.scene.add(mesh);
        list.push({ mesh, openY, closedY });
      }
      this.doorMeshes.set(roomId, list);
    }
  }

  createCafeteriaDiamondFloorTexture() {
    // 45-degree rotated beige/warm-grey diamond checkerboard floor matching the Cafeteria photo!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#c8c5bc';
    ctx.fillRect(0, 0, 256, 256);

    const drawDiamond = (cx, cy, r, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fill();
    };

    // Seamless periodic 45-deg checkerboard (tile size = 2m -> 4 diamonds across each 2m tile!)
    const step = 64;
    for (let y = -step; y <= 256 + step; y += step) {
      for (let x = -step; x <= 256 + step; x += step) {
        drawDiamond(x + step / 2, y + step / 2, step / 2, '#b4b1a6');
      }
    }

    // Subtle matte tile grout seams
    ctx.strokeStyle = 'rgba(92, 89, 80, 0.22)';
    ctx.lineWidth = 2;
    for (let i = -256; i <= 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(i, 256);
      ctx.lineTo(i + 256, 0);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createMedBayFloorTexture() {
    // Sterile pale blue-grey clinical slab floor matching the MedBay reference photo!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#97abb7';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle alternating clinical panel tone
    ctx.fillStyle = '#8fa4b1';
    ctx.fillRect(4, 4, 120, 248);
    ctx.fillStyle = '#9db1bd';
    ctx.fillRect(132, 4, 120, 120);
    ctx.fillStyle = '#93a8b5';
    ctx.fillRect(132, 132, 120, 120);

    // Clean recessed dark grey clinical tile joints
    ctx.strokeStyle = '#5c6f7c';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.beginPath();
    ctx.moveTo(128, 0); ctx.lineTo(128, 256);
    ctx.moveTo(128, 128); ctx.lineTo(256, 128);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createStorageFloorTexture() {
    // Signature Skeld Storage floor: slate-grey warehouse slabs separated by warm mustard-gold grid lines!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Mustard-yellow/olive warehouse painted grid border (exact match to photo!)
    ctx.fillStyle = '#8b8048';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle dark outer edge seam around grid lines
    ctx.fillStyle = '#525b66';
    ctx.fillRect(10, 10, 236, 236);

    // Main matte slate-grey industrial slab
    ctx.fillStyle = '#606975';
    ctx.fillRect(15, 15, 226, 226);

    // Inner beveled slab highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, 216, 216);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createAdminCarpetTexture() {
    // Signature Skeld Admin warm dusty-mauve/plum matte carpet texture!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7e5662';
    ctx.fillRect(0, 0, 256, 256);
    // Very fine woven carpet grain (clean matte look matching the photo!)
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        if ((x + y) % 8 === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
          ctx.fillRect(x, y, 2, 2);
        } else {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createShieldsCircuitFloorTexture() {
    // Signature Skeld Shields sunken subfloor: dark steel plate with glowing golden-amber power circuit traces!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3f4e5c';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#2b3640';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 248);

    // Golden-amber PCB / power bus circuit traces (exact match to Shields photo!)
    ctx.strokeStyle = '#cfa038';
    ctx.lineWidth = 10;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(0, 48); ctx.lineTo(96, 48); ctx.lineTo(128, 80); ctx.lineTo(256, 80);
    ctx.moveTo(64, 0); ctx.lineTo(64, 152); ctx.lineTo(148, 152); ctx.lineTo(148, 256);
    ctx.moveTo(192, 0); ctx.lineTo(192, 196); ctx.lineTo(256, 196);
    ctx.moveTo(0, 212); ctx.lineTo(104, 212); ctx.lineTo(104, 256);
    ctx.stroke();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 48); ctx.lineTo(96, 48); ctx.lineTo(128, 80); ctx.lineTo(256, 80);
    ctx.moveTo(64, 0); ctx.lineTo(64, 152); ctx.lineTo(148, 152); ctx.lineTo(148, 256);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createEngineFloorTexture() {
    // Signature Skeld Engine Room floor: warm industrial taupe-grey heavy steel deck tiles with seams & bolts!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6f6c68';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#797570';
    ctx.fillRect(8, 8, 240, 240);

    ctx.strokeStyle = '#4a4744';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 250);

    // Inner industrial panel divider & rivet dots
    ctx.strokeStyle = '#5c5854';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 8); ctx.lineTo(128, 248);
    ctx.stroke();

    ctx.fillStyle = '#474440';
    [22, 114, 142, 234].forEach(x => [24, 232].forEach(y => {
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }));

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createElectricalFloorTexture() {
    // Signature Skeld Electrical floor: warm olive-drab industrial concrete/metal floor slabs!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#797765';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#82806e';
    ctx.fillRect(6, 6, 244, 244);
    ctx.strokeStyle = '#5e5c4e';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 252);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createSecurityFloorTexture() {
    // Signature Skeld Security floor: calm deep teal-green surveillance room grid tiles!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2d6357';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#336e61';
    ctx.fillRect(4, 4, 248, 248);
    ctx.strokeStyle = '#1f4940';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.strokeStyle = 'rgba(20, 50, 44, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 0); ctx.lineTo(128, 256);
    ctx.moveTo(0, 128); ctx.lineTo(256, 128);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createNavigationFloorTexture() {
    // Signature Skeld Navigation floor: cool slate-blue metal bridge tiles!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#566978';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#607484';
    ctx.fillRect(6, 6, 244, 244);
    ctx.strokeStyle = '#3f4f5c';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.strokeStyle = 'rgba(42, 55, 66, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 0); ctx.lineTo(128, 256);
    ctx.moveTo(0, 128); ctx.lineTo(256, 128);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createCommsFloorTexture() {
    // Signature Skeld Comms floor: slate-blue-grey diagonally ribbed acoustic studio floor!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4c5f6b';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(30, 44, 54, 0.45)';
    ctx.lineWidth = 4;
    for (let i = -256; i <= 512; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - 256, 256);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createReactorFloorTexture() {
    // Signature Skeld Reactor floor: slate-violet/indigo sci-fi grid slabs!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c587a';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#656185';
    ctx.fillRect(6, 6, 244, 244);
    ctx.strokeStyle = '#3e3b57';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, 252, 252);
    ctx.strokeStyle = 'rgba(54, 50, 78, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 0); ctx.lineTo(128, 256);
    ctx.moveTo(0, 128); ctx.lineTo(256, 128);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createO2FloorTexture() {
    // Signature Skeld O2 floor: clean sage-grey horizontally ribbed botanical lab metal deck!
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7e8883';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(58, 66, 62, 0.32)';
    ctx.lineWidth = 3;
    for (let y = 12; y < 256; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createHallwayFloorTexture() {
    // Authentic Skeld neutral steel-grey hallway deck slabs (harmonizes naturally with every room!)
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#687380';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#737f8d';
    ctx.fillRect(8, 8, 240, 240);
    ctx.strokeStyle = '#48525e';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, 250, 250);
    ctx.strokeStyle = '#5a6573';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 8); ctx.lineTo(128, 248);
    ctx.moveTo(8, 128); ctx.lineTo(248, 128);
    ctx.stroke();
    ctx.fillStyle = '#47525e';
    [18, 238].forEach(x => [18, 238].forEach(y => {
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
    }));
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createSciFiFloorTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#dbe4ef';
    ctx.fillRect(8, 8, 240, 240);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 250);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(128, 8); ctx.lineTo(128, 248);
    ctx.moveTo(8, 128); ctx.lineTo(248, 128);
    ctx.stroke();

    ctx.fillStyle = 'rgba(100, 116, 139, 0.35)';
    for (let y = 32; y < 240; y += 32) {
      for (let x = 32; x < 240; x += 32) {
        if (x === 128 || y === 128) continue;
        ctx.fillRect(x - 3, y - 1, 6, 2);
      }
    }

    ctx.fillStyle = '#475569';
    [18, 238].forEach(x => [18, 238].forEach(y => {
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }));

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createTextSprite(text, subText = '', bgColor = 'rgba(15,23,42,0.84)', textColor = '#f8fafc', borderColor = '#38bdf8') {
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
    ctx.font = 'bold 50px sans-serif';
    ctx.fillText(text, 256, subText ? 54 : 72);

    if (subText) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(subText, 256, 102);
    }

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.4, 0.66, 1);
    return sp;
  }

  /**
   * Real Exterior 3D Outer Space (strictly OUTSIDE the ship at z < -6, never inside rooms!)
   * Visible directly through Cafeteria's 6-pane North Glass Window & Weapons' North Glass Window
   * with genuine 3D parallax, smoothly drifting stars, cosmic nebula, and a rotating ringed planet!
   */
  buildExteriorSpace() {
    const group = new THREE.Group();

    // 1. Deep cosmos backdrop wall far outside North hull (fog: false so stars shine against true space black!)
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 512;
    bgCanvas.height = 256;
    const bctx = bgCanvas.getContext('2d');
    const grad = bctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#01030b');
    grad.addColorStop(0.45, '#040a1e');
    grad.addColorStop(0.8, '#0b102d');
    grad.addColorStop(1, '#02040d');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, 512, 256);

    // Subtle cosmic nebula wisps
    const neb1 = bctx.createRadialGradient(220, 125, 10, 220, 125, 130);
    neb1.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    neb1.addColorStop(0.5, 'rgba(99, 102, 241, 0.11)');
    neb1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bctx.fillStyle = neb1;
    bctx.fillRect(0, 0, 512, 256);

    const neb2 = bctx.createRadialGradient(390, 110, 8, 390, 110, 95);
    neb2.addColorStop(0, 'rgba(192, 132, 252, 0.18)');
    neb2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bctx.fillStyle = neb2;
    bctx.fillRect(0, 0, 512, 256);

    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 110),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bgCanvas), fog: false })
    );
    backdrop.position.set(50, 8, -76);
    group.add(backdrop);

    // 1b. North-East / East Deep Cosmos Backdrop for Weapons' 45° Panoramic Glass Window!
    const neBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 110),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bgCanvas), fog: false })
    );
    neBackdrop.position.set(126, 8, -28);
    neBackdrop.rotation.y = -Math.PI / 4;
    group.add(neBackdrop);

    const eastBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 110),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bgCanvas), fog: false })
    );
    eastBackdrop.position.set(148, 8, 20);
    eastBackdrop.rotation.y = -Math.PI / 2;
    group.add(eastBackdrop);

    // 2. Round soft-glow star sprite texture (so stars look like crisp glowing stars, NEVER square pixels!)
    const starCanvas = document.createElement('canvas');
    starCanvas.width = 64;
    starCanvas.height = 64;
    const sctx = starCanvas.getContext('2d');
    const sg = sctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    sg.addColorStop(0, 'rgba(255, 255, 255, 1)');
    sg.addColorStop(0.28, 'rgba(224, 242, 254, 0.92)');
    sg.addColorStop(0.6, 'rgba(147, 197, 253, 0.28)');
    sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 64, 64);
    const starSpriteTex = new THREE.CanvasTexture(starCanvas);

    const makeStarLayer = (count, zMin, zMax, size, speed) => {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const palette = [
        new THREE.Color(0xffffff),
        new THREE.Color(0xbae6fd),
        new THREE.Color(0xfef08a),
        new THREE.Color(0xc4b5fd)
      ];
      for (let i = 0; i < count; i++) {
        positions[i * 3] = -25 + Math.random() * 165;           // x: -25..140
        positions[i * 3 + 1] = -20 + Math.random() * 54;        // y: -20..34
        positions[i * 3 + 2] = zMin + Math.random() * (zMax - zMin); // strictly z < -8!
        const col = palette[i % palette.length];
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.PointsMaterial({
        size,
        map: starSpriteTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
      });
      const points = new THREE.Points(geo, mat);
      group.add(points);
      return { points, positions, count, speed };
    };

    const farStars = makeStarLayer(460, -70, -34, 0.72, 1.45);
    const nearStars = makeStarLayer(240, -32, -10, 0.95, 3.6);

    // 2b. Dedicated NE / East Outer-Space Star Layer strictly outside Weapons' 45° NE Window!
    const makeEastStarLayer = (count, size, speed) => {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const palette = [
        new THREE.Color(0xffffff),
        new THREE.Color(0xbae6fd),
        new THREE.Color(0xfef08a),
        new THREE.Color(0xc4b5fd)
      ];
      for (let i = 0; i < count; i++) {
        positions[i * 3] = 92 + Math.random() * 52;
        positions[i * 3 + 1] = -18 + Math.random() * 48;
        positions[i * 3 + 2] = -46 + Math.random() * 116;
        const col = palette[i % palette.length];
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.PointsMaterial({
        size,
        map: starSpriteTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
      });
      const points = new THREE.Points(geo, mat);
      group.add(points);
      return { points, positions, count, speed, axis: 'z' };
    };
    const eastStars = makeEastStarLayer(380, 0.88, 2.2);

    // 3b. Distant Golden-Amber Planet floating outside Navigation's East Cockpit Windows!
    const navPlanet = new THREE.Mesh(
      new THREE.SphereGeometry(6.8, 26, 18),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6, fog: false })
    );
    navPlanet.position.set(134, 4.0, 29);
    const navRing = new THREE.Mesh(
      new THREE.RingGeometry(8.8, 12.2, 42),
      new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false })
    );
    navRing.rotation.x = Math.PI * 0.42;
    navRing.rotation.y = -0.3;
    navPlanet.add(navRing);
    group.add(navPlanet);

    // 3. Real 3D Blue Ringed Planet floating in outer space outside Cafeteria's window!
    const planetGroup = new THREE.Group();
    planetGroup.position.set(53, 5.2, -46);

    const pCanvas = document.createElement('canvas');
    pCanvas.width = 256;
    pCanvas.height = 128;
    const pctx = pCanvas.getContext('2d');
    const pGrad = pctx.createLinearGradient(0, 0, 0, 128);
    pGrad.addColorStop(0, '#1e3a8a');
    pGrad.addColorStop(0.28, '#2563eb');
    pGrad.addColorStop(0.48, '#60a5fa');
    pGrad.addColorStop(0.68, '#1d4ed8');
    pGrad.addColorStop(1, '#0f172a');
    pctx.fillStyle = pGrad;
    pctx.fillRect(0, 0, 256, 128);
    pctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
    pctx.fillRect(0, 38, 256, 12);
    pctx.fillRect(0, 74, 256, 8);

    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(5.6, 28, 20),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pCanvas), fog: false })
    );
    planetGroup.add(planet);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(7.2, 10.6, 48),
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        fog: false
      })
    );
    ring.rotation.x = Math.PI * 0.38;
    ring.rotation.y = 0.28;
    planetGroup.add(ring);
    group.add(planetGroup);

    // 4. Drifting 3D Asteroids right outside Weapons' 45° NE Panoramic Glass Window!
    const asteroids = [];
    const astMat = new THREE.MeshBasicMaterial({ color: 0x738294, fog: false });
    const astDarkMat = new THREE.MeshBasicMaterial({ color: 0x475569, fog: false });
    for (let i = 0; i < 10; i++) {
      const ast = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.85 + (i % 3) * 0.55, 0),
        i % 2 === 0 ? astMat : astDarkMat
      );
      ast.position.set(88 + (i % 5) * 9, -1.5 + (i % 4) * 2.2, -18 + i * 3.8);
      group.add(ast);
      asteroids.push({
        mesh: ast,
        vx: -1.6 - (i % 3) * 0.65,
        vz: -1.6 - (i % 3) * 0.65,
        rx: 0.45 + i * 0.12,
        ry: 0.35 + i * 0.1
      });
    }

    this.scene.add(group);
    this.exteriorSpace = { layers: [farStars, nearStars, eastStars], planet, planetGroup, asteroids };
  }

  updateExteriorSpace(dt) {
    if (!this.exteriorSpace) return;
    for (const layer of this.exteriorSpace.layers) {
      const pos = layer.positions;
      if (layer.axis === 'z') {
        for (let i = 0; i < layer.count; i++) {
          let z = pos[i * 3 + 2] - layer.speed * dt;
          if (z < -46) z += 116;
          pos[i * 3 + 2] = z;
        }
      } else {
        for (let i = 0; i < layer.count; i++) {
          let x = pos[i * 3] - layer.speed * dt;
          if (x < -25) x += 165;
          pos[i * 3] = x;
        }
      }
      layer.points.geometry.attributes.position.needsUpdate = true;
    }
    this.exteriorSpace.planet.rotation.y += dt * 0.08;
    for (const a of this.exteriorSpace.asteroids) {
      a.mesh.position.x += a.vx * dt;
      a.mesh.position.z += a.vz * dt;
      if (a.mesh.position.z < -26 || a.mesh.position.x < 78) {
        a.mesh.position.x += 26;
        a.mesh.position.z += 26;
      }
      a.mesh.rotation.x += a.rx * dt;
      a.mesh.rotation.y += a.ry * dt;
    }
  }

  createEmergencyTableTopTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Steel-blue tabletop matching the Cafeteria photo
    ctx.fillStyle = '#477da3';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle radial sheen & outer dark ring border
    ctx.strokeStyle = '#1e3a4f';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(256, 256, 245, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.stroke();

    // Yellow-and-black diagonal hazard square around the Emergency Button
    ctx.save();
    ctx.beginPath();
    ctx.rect(182, 182, 148, 148);
    ctx.clip();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(182, 182, 148, 148);
    ctx.fillStyle = '#111827';
    for (let i = -160; i < 360; i += 28) {
      ctx.beginPath();
      ctx.moveTo(182 + i, 182);
      ctx.lineTo(182 + i + 14, 182);
      ctx.lineTo(182 + i - 134, 330);
      ctx.lineTo(182 + i - 148, 330);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.fillRect(202, 202, 108, 108);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.strokeRect(182, 182, 148, 148);

    // Crisp white EMERGENCY text on South & North sides of the button (just like the photo!)
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EMERGENCY', 256, 366);

    ctx.save();
    ctx.translate(256, 146);
    ctx.rotate(Math.PI);
    ctx.fillText('EMERGENCY', 0, 0);
    ctx.restore();

    return new THREE.CanvasTexture(c);
  }

  buildGlassWindowRun(startC, runLen, row) {
    const T = this.MAP.TILE_SIZE;
    const H = this.MAP.WALL_HEIGHT;
    const isCafeNorth = (row === 0 && startC === 19 && runLen === 6);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.14,
      roughness: 0.06,
      metalness: 0.15,
      depthWrite: false
    });

    const zInner = (row + 1) * T; // z = 2.0m (inner wall plane)
    const zMid = zInner - 0.18;

    if (isCafeNorth) {
      // Exact 10.0m Cafeteria North octagon face: x = 39.0 .. 49.0 (with solid side cheeks at 38..39 & 49..50!)
      const xStart = 39.0;
      const xEnd = 49.0;
      const winW = xEnd - xStart; // 10.0m
      const cx = (xStart + xEnd) / 2;

      const sillH = 0.96;
      const topY = 3.16;
      const headerH = H - topY;
      const paneH = topY - sillH;

      // Side solid hull cheeks sealing diagonal seams
      const cheekGeo = new THREE.BoxGeometry(1.0, H, T);
      const leftCheek = new THREE.Mesh(cheekGeo, frameMat);
      leftCheek.position.set(38.5, H / 2, (row + 0.5) * T);
      this.scene.add(leftCheek);
      const rightCheek = new THREE.Mesh(cheekGeo, frameMat);
      rightCheek.position.set(49.5, H / 2, (row + 0.5) * T);
      this.scene.add(rightCheek);

      // Lower sill (dusty pink wainscot + dark baseboard matching the photo!)
      const sillBase = new THREE.Mesh(new THREE.BoxGeometry(winW, sillH, 0.42), frameMat);
      sillBase.position.set(cx, sillH / 2, zMid);
      this.scene.add(sillBase);

      const pinkStripe = new THREE.Mesh(
        new THREE.BoxGeometry(winW, 0.52, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xae637c, roughness: 0.55 })
      );
      pinkStripe.position.set(cx, 0.54, zInner + 0.02);
      this.scene.add(pinkStripe);

      const sillLedge = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.12, 0.12, 0.54), frameMat);
      sillLedge.position.set(cx, sillH, zMid);
      this.scene.add(sillLedge);

      // Upper header beam
      const header = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.12, headerH, 0.46), frameMat);
      header.position.set(cx, topY + headerH / 2, zMid);
      this.scene.add(header);

      // 7 vertical dark-steel mullions dividing the window into EXACTLY 6 PANES (matching the photo!)
      const panes = 6;
      for (let i = 0; i <= panes; i++) {
        const mx = xStart + (winW * i) / panes;
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.16, paneH + 0.06, 0.34), frameMat);
        mullion.position.set(mx, sillH + paneH / 2, zMid);
        this.scene.add(mullion);
      }

      // Thin real see-through glass pane
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, paneH), glassMat);
      glass.position.set(cx, sillH + paneH / 2, zMid);
      this.scene.add(glass);
    } else {
      // General panoramic glass window (e.g. Weapons North)
      const xStart = startC * T;
      const winW = runLen * T;
      const cx = xStart + winW / 2;
      const sillH = 1.0;
      const topY = 3.1;
      const paneH = topY - sillH;

      const sill = new THREE.Mesh(new THREE.BoxGeometry(winW, sillH, 0.42), frameMat);
      sill.position.set(cx, sillH / 2, zMid);
      this.scene.add(sill);

      const header = new THREE.Mesh(new THREE.BoxGeometry(winW, H - topY, 0.42), frameMat);
      header.position.set(cx, topY + (H - topY) / 2, zMid);
      this.scene.add(header);

      const panes = Math.max(2, runLen);
      for (let i = 0; i <= panes; i++) {
        const mx = xStart + (winW * i) / panes;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, paneH, 0.32), frameMat);
        m.position.set(mx, sillH + paneH / 2, zMid);
        this.scene.add(m);
      }

      const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, paneH), glassMat);
      glass.position.set(cx, sillH + paneH / 2, zMid);
      this.scene.add(glass);
    }
  }

  buildSpaceship() {
    const MAP = this.MAP;
    const T = MAP.TILE_SIZE;
    const H = MAP.WALL_HEIGHT;

    const wallMat = new THREE.MeshStandardMaterial({
      map: this.wallTex,
      roughness: 0.55,
      metalness: 0.25
    });

    // 1. Merged row walls ('#') & real see-through glass window runs ('G')
    for (let r = 0; r < MAP.ROWS; r++) {
      let c = 0;
      while (c < MAP.COLS) {
        const ch = MAP.GRID[r][c];
        if (ch === '#') {
          const startC = c;
          while (c < MAP.COLS && MAP.GRID[r][c] === '#') c++;
          const runLen = c - startC;
          const geo = new THREE.BoxGeometry(runLen * T, H, T);
          const wUv = geo.attributes.uv;
          for (let vi = 16; vi < 24; vi++) {
            wUv.setX(vi, wUv.getX(vi) * runLen);
          }
          const mesh = new THREE.Mesh(geo, wallMat);
          mesh.position.set((startC + runLen / 2) * T, H / 2, (r + 0.5) * T);
          this.scene.add(mesh);
        } else if (ch === 'G') {
          const startC = c;
          while (c < MAP.COLS && MAP.GRID[r][c] === 'G') c++;
          this.buildGlassWindowRun(startC, c - startC, r);
        } else {
          c++;
        }
      }
    }

    // 2. Merged floors per room (skip '#', 'G', and ' ' open outer-space tiles!)
    const floorMats = {};
    for (let r = 0; r < MAP.ROWS; r++) {
      let c = 0;
      while (c < MAP.COLS) {
        const ch = MAP.GRID[r][c];
        if (ch !== '#' && ch !== 'G' && ch !== ' ') {
          const startC = c;
          while (c < MAP.COLS && MAP.GRID[r][c] === ch) c++;
          const runLen = c - startC;
          const room = MAP.ROOMS[ch] || MAP.ROOMS['.'];
          if (!floorMats[ch]) {
            if (ch === 'C') {
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.cafeFloorTex,
                roughness: 0.78,
                metalness: 0.05
              });
            } else if (ch === 'M') {
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.medFloorTex,
                roughness: 0.62,
                metalness: 0.08
              });
            } else if (ch === 'W') {
              // Sunken mechanical dark steel subfloor under Weapons' cream raised walkway deck!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                color: new THREE.Color('#536370'),
                map: this.floorTex,
                roughness: 0.75,
                metalness: 0.25
              });
            } else if (ch === 'T') {
              // Signature Skeld Storage slate-grey slabs with mustard-gold warehouse grid lines!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.storFloorTex,
                roughness: 0.76,
                metalness: 0.1
              });
            } else if (ch === 'A') {
              // Signature Skeld Admin warm dusty-mauve/plum carpet floor!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.adminFloorTex,
                roughness: 0.92,
                metalness: 0.02
              });
            } else if (ch === 'H') {
              // Signature Skeld Shields sunken dark steel + glowing golden circuit subfloor!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.shieldsSubfloorTex,
                roughness: 0.65,
                metalness: 0.25
              });
            } else if (ch === 'U' || ch === 'D') {
              // Signature Skeld Upper & Lower Engine warm industrial steel deck floor!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.engineFloorTex,
                roughness: 0.72,
                metalness: 0.22
              });
            } else if (ch === 'L') {
              // Signature Skeld Electrical olive-drab industrial floor!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.elecFloorTex,
                roughness: 0.8,
                metalness: 0.08
              });
            } else if (ch === 'S') {
              // Signature Skeld Security deep teal-green surveillance room floor!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.secFloorTex,
                roughness: 0.72,
                metalness: 0.1
              });
            } else if (ch === 'N') {
              // Signature Skeld Navigation cool slate-blue bridge floor!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.navFloorTex,
                roughness: 0.68,
                metalness: 0.15
              });
            } else if (ch === 'K') {
              // Signature Skeld Comms diagonal blue-grey studio floor!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.commsFloorTex,
                roughness: 0.72,
                metalness: 0.12
              });
            } else if (ch === 'R') {
              // Signature Skeld Reactor violet-indigo floor!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.reactorFloorTex,
                roughness: 0.68,
                metalness: 0.16
              });
            } else if (ch === 'O') {
              // Signature Skeld O2 sage-grey ribbed botanical lab floor!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.o2FloorTex,
                roughness: 0.7,
                metalness: 0.14
              });
            } else if (ch === '.') {
              // Harmonized Skeld neutral steel-grey hallway floor!
              floorMats[ch] = new THREE.MeshStandardMaterial({
                map: this.hallFloorTex,
                roughness: 0.72,
                metalness: 0.14
              });
            } else {
              floorMats[ch] = new THREE.MeshStandardMaterial({
                color: new THREE.Color(room.floorColor),
                map: this.floorTex,
                roughness: 0.72,
                metalness: 0.12
              });
            }
          }
          const fGeo = new THREE.PlaneGeometry(runLen * T, T);
          const fUv = fGeo.attributes.uv;
          for (let vi = 0; vi < fUv.count; vi++) {
            fUv.setX(vi, fUv.getX(vi) * runLen);
          }
          const fMesh = new THREE.Mesh(fGeo, floorMats[ch]);
          fMesh.rotation.x = -Math.PI / 2;
          fMesh.position.set((startC + runLen / 2) * T, 0, (r + 0.5) * T);
          this.scene.add(fMesh);
        } else {
          c++;
        }
      }
    }

    // Ceiling merged per row (skipping ' ' open space tiles so NE Weapons window looks out to pure star sky!)
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x162033, roughness: 0.85 });
    for (let r = 0; r < MAP.ROWS; r++) {
      let c = 0;
      while (c < MAP.COLS) {
        if (MAP.GRID[r][c] !== ' ') {
          const startC = c;
          while (c < MAP.COLS && MAP.GRID[r][c] !== ' ') c++;
          const runLen = c - startC;
          const cMesh = new THREE.Mesh(new THREE.PlaneGeometry(runLen * T, T), ceilMat);
          cMesh.rotation.x = Math.PI / 2;
          cMesh.position.set((startC + runLen / 2) * T, H, (r + 0.5) * T);
          this.scene.add(cMesh);
        } else {
          c++;
        }
      }
    }

    // 3. Ceiling Light Panels (NO floating room name signs inside rooms — room names only on minimap!)
    for (const [code, room] of Object.entries(MAP.ROOMS)) {
      if (code === '.') continue;
      const lightPanel = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.1, 0.9),
        new THREE.MeshBasicMaterial({ color: room.accent })
      );
      lightPanel.position.set(room.center.x, H - 0.06, room.center.z);
      this.scene.add(lightPanel);
    }

    // 4. Cafeteria Central Blue Emergency Booth Table (Photo-Accurate!)
    const eb = MAP.EMERGENCY_BUTTON;
    const tableGroup = new THREE.Group();
    tableGroup.position.set(eb.x, 0, eb.z);

    const matTablePed = new THREE.MeshStandardMaterial({ color: 0x26384a, roughness: 0.48, metalness: 0.42 });
    const matTableSide = new THREE.MeshStandardMaterial({ color: 0x356284, roughness: 0.4, metalness: 0.25 });
    const matBenchBlue = new THREE.MeshStandardMaterial({ color: 0x457ba1, roughness: 0.45, metalness: 0.18 });
    const matBenchDark = new THREE.MeshStandardMaterial({ color: 0x1e3447, roughness: 0.55, metalness: 0.3 });

    const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.86, 18), matTablePed);
    tableBase.position.y = 0.43;
    tableGroup.add(tableBase);

    const topTex = this.createEmergencyTableTopTexture();
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.15, 0.13, 28),
      [
        matTableSide,
        new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.35, metalness: 0.12 }),
        matTablePed
      ]
    );
    tableTop.position.y = 0.92;
    tableGroup.add(tableTop);

    // 4 Curved Segmented Blue Booth Benches around the Emergency Table (exact match to photo!)
    for (let s = 0; s < 4; s++) {
      const startAng = s * (Math.PI / 2) + 0.12;
      const arcLen = Math.PI / 2 - 0.24;
      const shape = new THREE.Shape();
      const rIn = 1.42;
      const rOut = 1.84;
      shape.absarc(0, 0, rOut, startAng, startAng + arcLen, false);
      shape.absarc(0, 0, rIn, startAng + arcLen, startAng, true);
      shape.closePath();

      const benchGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.42, bevelEnabled: false, curveSegments: 14 });
      benchGeo.rotateX(Math.PI / 2);
      const bench = new THREE.Mesh(benchGeo, [matBenchBlue, matBenchDark]);
      bench.position.y = 0.46;
      tableGroup.add(bench);
    }

    // Raised Red Emergency Button + Clear Glass Dome
    const btnPedestal = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.1, 0.54),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.35 })
    );
    btnPedestal.position.y = 1.035;
    tableGroup.add(btnPedestal);

    const redBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.26, 0.16, 18),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.85 })
    );
    redBtn.position.y = 1.14;
    tableGroup.add(redBtn);

    const glassDome = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.28, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.28, roughness: 0.08, metalness: 0.2 })
    );
    glassDome.position.y = 1.18;
    tableGroup.add(glassDome);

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
        // Authentic Skeld MedBay Scanner Pad (pale cyan circular pedestal + 4 chunky corner prongs + glowing green cross lens!)
        const lc = document.createElement('canvas');
        lc.width = 256; lc.height = 256;
        const lctx = lc.getContext('2d');
        const rg = lctx.createRadialGradient(128, 128, 12, 128, 128, 118);
        rg.addColorStop(0, '#dcfce7');
        rg.addColorStop(0.45, '#4ade80');
        rg.addColorStop(0.85, '#15803d');
        rg.addColorStop(1, '#14532d');
        lctx.fillStyle = rg;
        lctx.fillRect(0, 0, 256, 256);
        // Subtle glowing white-mint cross & concentric scan ring from the photo!
        lctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        lctx.lineWidth = 10;
        lctx.beginPath();
        lctx.arc(128, 128, 92, 0, Math.PI * 2);
        lctx.moveTo(128, 22); lctx.lineTo(128, 234);
        lctx.moveTo(22, 128); lctx.lineTo(234, 128);
        lctx.stroke();
        lctx.strokeStyle = '#1e293b';
        lctx.lineWidth = 14;
        lctx.beginPath();
        lctx.arc(128, 128, 120, 0, Math.PI * 2);
        lctx.stroke();

        const matScanMetal = new THREE.MeshStandardMaterial({ color: 0x9ec0cc, metalness: 0.35, roughness: 0.38 });
        const matScanRim = new THREE.MeshStandardMaterial({ color: 0x334b59, metalness: 0.5, roughness: 0.4 });

        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.28, 0.16, 28), matScanMetal);
        base.position.y = 0.08;
        g.add(base);

        const outerRim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.055, 8, 28), matScanRim);
        outerRim.rotation.x = Math.PI / 2;
        outerRim.position.y = 0.15;
        g.add(outerRim);

        const lens = new THREE.Mesh(
          new THREE.CylinderGeometry(0.86, 0.86, 0.04, 24),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lc) })
        );
        lens.position.y = 0.17;
        g.add(lens);

        // 4 Iconic Chunky Corner Prongs around the scanner pad (just like the photo!)
        for (let p = 0; p < 4; p++) {
          const ang = p * (Math.PI / 2) + Math.PI / 4;
          const prong = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), matScanMetal);
          prong.scale.set(1.2, 0.72, 0.9);
          prong.position.set(Math.cos(ang) * 1.18, 0.14, Math.sin(ang) * 1.18);
          prong.rotation.y = -ang;
          g.add(prong);
        }
      } else if (
        t.id === 'weap_ast' ||
        t.id === 'stor_fuel' ||
        t.id === 'admin_card' ||
        t.id === 'shields_prime' ||
        t.id === 'upper_fuel' ||
        t.id === 'lower_fuel' ||
        t.id === 'elec_wire' ||
        t.id === 'elec_dl' ||
        t.id === 'nav_chart' ||
        t.id === 'comms_dl' ||
        t.id === 'react_seq' ||
        t.id === 'o2_filter'
      ) {
        // Custom props built in shipProps.js!
      } else {
        const stand = new THREE.Mesh(
          new THREE.BoxGeometry(0.72, 1.25, 0.52),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.4 })
        );
        stand.position.y = 0.625;
        g.add(stand);

        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.44, 0.58),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        screen.position.y = 1.05;
        g.add(screen);
      }

      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      beacon.position.y = 1.95;
      beacon.visible = false;
      g.add(beacon);
      this.taskBeacons.set(t.id, beacon);
      this.scene.add(g);
    }

    // 6. Security CCTV Floating Label (the photo-accurate Triple-Monitor CCTV Bank is built in shipProps.js!) + 4 Skeld Cameras
    const cc = MAP.CCTV_CONSOLE;
    const cctvSign = this.createTextSprite('CCTV', 'MONITOR', 'rgba(6,78,59,0.88)', '#a7f3d0', '#34d399');
    cctvSign.position.set(cc.pos.x, 2.35, cc.pos.z - 0.35);
    cctvSign.scale.set(1.6, 0.44, 1);
    this.scene.add(cctvSign);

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

    // 7. Hinged 3D Vents (flips open when an Impostor dives in or springs out!)
    const ventFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.35 });
    const ventLidMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.25 });
    const ventSlatMat = new THREE.MeshBasicMaterial({ color: 0x020617 });

    for (const v of MAP.VENTS) {
      // Dark recess pit on floor
      const pit = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.04, 0.82), ventFrameMat);
      pit.position.set(v.pos.x, 0.02, v.pos.z);
      this.scene.add(pit);

      // Hinged pivot at back edge (-Z) of the vent
      const pivot = new THREE.Group();
      pivot.position.set(v.pos.x, 0.05, v.pos.z - 0.38);

      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.76), ventLidMat);
      lid.position.set(0, 0, 0.38);
      pivot.add(lid);

      for (let i = -2; i <= 2; i++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.075, 0.06), ventSlatMat);
        slat.position.set(0, 0.005, 0.38 + i * 0.13);
        pivot.add(slat);
      }

      this.scene.add(pivot);
      this.ventLids.set(v.id, { pivot, openUntil: 0 });
    }

    // 8. Authentic Skeld Sabotage Panels (Lights + 2 Reactor Pads + 2 O2 Pads)
    for (const sDef of Object.values(MAP.SABOTAGES)) {
      for (const pn of sDef.panels) {
        const sg = new THREE.Group();
        sg.position.set(pn.pos.x, 0, pn.pos.z);

        if (
          pn.id !== 'o2_admin' &&
          pn.id !== 'o2_room' &&
          pn.id !== 'lights_elec' &&
          pn.id !== 'reactor_top' &&
          pn.id !== 'reactor_bot'
        ) {
          // All Skeld sabotage consoles use custom photo-accurate wall/terrarium panels built in shipProps.js!
          const panelColor = sDef.id === 'lights' ? 0x854d0e : sDef.id === 'o2' ? 0x14532d : 0x7f1d1d;
          const panel = new THREE.Mesh(
            new THREE.BoxGeometry(0.8, 1.45, 0.5),
            new THREE.MeshStandardMaterial({ color: panelColor, metalness: 0.4, roughness: 0.4 })
          );
          panel.position.y = 0.725;
          sg.add(panel);

          const screenMat = new THREE.MeshBasicMaterial({
            color: sDef.id === 'lights' ? 0xfacc15 : sDef.id === 'o2' ? 0x4ade80 : 0xef4444
          });
          const screen = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.54), screenMat);
          screen.position.y = 1.08;
          sg.add(screen);
        }

        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        beacon.position.y = 2.05;
        beacon.visible = false;
        sg.add(beacon);
        this.sabotageBeacons.set(pn.id, beacon);

        this.scene.add(sg);
      }
    }

    // 9. Admin Map Table floating label (the photo-accurate large Admin Map Table is built in shipProps.js!)
    if (MAP.ADMIN_CONSOLE) {
      const ac = MAP.ADMIN_CONSOLE;
      const sign = this.createTextSprite('인원 지도', 'LIVE MAP', 'rgba(6,78,59,0.88)', '#a7f3d0', '#34d399');
      sign.position.set(ac.pos.x, 1.95, ac.pos.z);
      sign.scale.set(1.65, 0.46, 1);
      this.scene.add(sign);
    }
  }

  createPlayerMesh(player, revealImpostors) {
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

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.55, 8, 16), bodyMat);
    torso.position.y = 1.05;
    group.add(torso);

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

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.24), bodyMat);
    pack.position.set(0, 1.02, -0.36);
    group.add(pack);

    const legGeo = new THREE.CapsuleGeometry(0.14, 0.26, 6, 10);
    const leftLeg = new THREE.Mesh(legGeo, bodyMat);
    leftLeg.position.set(-0.18, 0.32, 0);
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, bodyMat);
    rightLeg.position.set(0.18, 0.32, 0);
    group.add(rightLeg);

    const hatGroup = this.createHatMesh(player.hat);
    if (hatGroup) {
      hatGroup.position.y = 1.66;
      group.add(hatGroup);
    }

    // Impostor name is highlighted red for fellow Impostors AND for Ghosts!
    const showImpTag = revealImpostors && player.role === 'impostor';
    const labelText = showImpTag ? `🔪 ${player.name}` : player.name;
    const nameColor = showImpTag ? '#f87171' : '#f8fafc';
    const borderColor = showImpTag ? '#ef4444' : colorDef.hex;
    const label = this.createTextSprite(labelText, '', 'rgba(15,23,42,0.8)', nameColor, borderColor);
    label.position.set(0, 2.25, 0);
    label.scale.set(1.85, 0.45, 1);
    group.add(label);

    // Visual MedBay Scan Hologram Ring (other players can literally SEE you scanning!)
    const scanRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.045, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.9 })
    );
    scanRing.rotation.x = Math.PI / 2;
    scanRing.position.y = 1.0;
    scanRing.visible = false;
    group.add(scanRing);

    return {
      group,
      bodyMat,
      visorMat,
      leftLeg,
      rightLeg,
      label,
      scanRing,
      scanning: false,
      color: player.color,
      hat: player.hat,
      name: player.name,
      role: player.role,
      revealImpostors,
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

  /**
   * Dead Body with classic half-bean + white bone + crimson blood pool & splatter!
   */
  createDeadBodyMesh(body) {
    const MAP = this.MAP;
    const colorDef = MAP.COLORS.find(c => c.id === body.color) || MAP.COLORS[0];
    const g = new THREE.Group();
    g.position.set(body.x, 0, body.z);

    // Blood pool underneath & splatter spots around the corpse
    const bloodMat = new THREE.MeshBasicMaterial({ color: 0x991b1b, transparent: true, opacity: 0.92 });
    const brightBloodMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.88 });

    const mainPool = new THREE.Mesh(new THREE.CircleGeometry(0.82, 20), bloodMat);
    mainPool.rotation.x = -Math.PI / 2;
    mainPool.position.y = 0.02;
    g.add(mainPool);

    const innerPool = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), brightBloodMat);
    innerPool.rotation.x = -Math.PI / 2;
    innerPool.position.set(0.14, 0.025, 0.08);
    g.add(innerPool);

    const splats = [
      [0.85, 0.35, 0.24], [-0.78, 0.42, 0.2], [0.42, -0.82, 0.26],
      [-0.55, -0.68, 0.18], [1.05, -0.22, 0.14], [-0.96, -0.15, 0.15]
    ];
    for (const [sx, sz, sr] of splats) {
      const sp = new THREE.Mesh(new THREE.CircleGeometry(sr, 12), bloodMat);
      sp.rotation.x = -Math.PI / 2;
      sp.position.set(sx, 0.022, sz);
      g.add(sp);
    }

    // Lower half of sliced body
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorDef.hex), roughness: 0.4 });
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.46, 14), mat);
    lower.position.y = 0.23;
    g.add(lower);

    // Dark red sliced top cap
    const cutCap = new THREE.Mesh(new THREE.CircleGeometry(0.37, 14), brightBloodMat);
    cutCap.rotation.x = -Math.PI / 2;
    cutCap.position.y = 0.465;
    g.add(cutCap);

    // White bone sticking up
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 8), boneMat);
    bone.position.y = 0.62;
    g.add(bone);
    const knob1 = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), boneMat);
    knob1.position.set(-0.075, 0.81, 0);
    g.add(knob1);
    const knob2 = knob1.clone();
    knob2.position.set(0.075, 0.81, 0);
    g.add(knob2);

    return g;
  }

  /**
   * 3D Slicing-in-Half Kill Animation (glowing red slash + flying upper half + blood burst!)
   */
  spawnKillSliceEffect(x, z, victimColorId) {
    const colorDef = this.MAP.COLORS.find(c => c.id === victimColorId) || this.MAP.COLORS[0];
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Upper torso being sliced off and flying away
    const upperGroup = new THREE.Group();
    upperGroup.position.set(0, 0.95, 0);
    const topMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorDef.hex),
      roughness: 0.35,
      transparent: true,
      opacity: 1
    });
    const upperBody = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), topMat);
    upperGroup.add(upperBody);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.24, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 1 })
    );
    visor.position.set(0, 0.14, 0.3);
    upperGroup.add(visor);
    group.add(upperGroup);

    // Crimson blade slash arc
    const slashMat = new THREE.MeshBasicMaterial({ color: 0xff1e42, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    const slash = new THREE.Mesh(new THREE.RingGeometry(0.45, 1.35, 24, 1, 0, Math.PI * 1.15), slashMat);
    slash.rotation.x = -Math.PI / 2 + 0.18;
    slash.position.y = 0.72;
    group.add(slash);

    // Spraying blood droplets
    const droplets = [];
    const dropGeo = new THREE.SphereGeometry(0.075, 6, 6);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.95 });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.position.set(0, 0.75, 0);
      const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 1.6 + Math.random() * 2.2;
      group.add(m);
      droplets.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 1.8 + Math.random() * 2.2,
        vz: Math.sin(ang) * spd
      });
    }

    this.scene.add(group);
    this.sliceEffects.push({
      group,
      upperGroup,
      topMat,
      visorMat: visor.material,
      slash,
      slashMat,
      droplets,
      dropMat,
      age: 0,
      duration: 1.25
    });
  }

  /**
   * 3D Vent Enter / Exit Animation: flips hinged vent lid open + animates Impostor diving in or popping out!
   */
  spawnVentAnim(ventId, action, colorId, isLocalPlayer = false) {
    const lidEntry = this.ventLids.get(ventId);
    if (lidEntry) {
      lidEntry.openUntil = performance.now() + 680;
    }
    if (isLocalPlayer) return; // Local player sees 1st-person dive/pop-up camera animation

    const vDef = this.MAP.VENTS.find(v => v.id === ventId);
    if (!vDef) return;
    const colorDef = this.MAP.COLORS.find(c => c.id === colorId) || this.MAP.COLORS[0];

    const group = new THREE.Group();
    group.position.set(vDef.pos.x, action === 'enter' ? 0.2 : -1.2, vDef.pos.z);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorDef.hex),
      roughness: 0.35,
      transparent: true,
      opacity: 1
    });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.5, 8, 12), bodyMat);
    torso.position.y = 0.95;
    group.add(torso);

    const visorMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 1 });
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.2), visorMat);
    visor.position.set(0, 1.12, 0.3);
    group.add(visor);

    this.scene.add(group);
    this.ventAnims.push({
      group,
      bodyMat,
      visorMat,
      action,
      age: 0,
      duration: 0.45
    });
  }

  syncPlayers(players, myId, viewerIsImpostor, viewerAlive) {
    const activeIds = new Set();
    // Both Impostors AND Ghosts see who the Impostor(s) are!
    const revealImpostors = viewerIsImpostor || !viewerAlive;

    for (const p of players) {
      if (p.id === myId) continue;
      activeIds.add(p.id);

      let entry = this.playerMeshes.get(p.id);
      if (
        !entry ||
        entry.color !== p.color ||
        entry.hat !== p.hat ||
        entry.name !== p.name ||
        entry.role !== p.role ||
        entry.revealImpostors !== revealImpostors
      ) {
        if (entry) this.scene.remove(entry.group);
        entry = this.createPlayerMesh(p, revealImpostors);
        entry.group.position.set(p.x, 0, p.z);
        this.scene.add(entry.group);
        this.playerMeshes.set(p.id, entry);
      }

      entry.targetPos.set(p.x, 0, p.z);
      entry.targetYaw = p.yaw || 0;
      entry.alive = p.alive;
      entry.inVent = Boolean(p.inVent);
      entry.scanning = Boolean(p.scanning);

      // Visibility:
      // - In vent -> invisible
      // - Ghost -> invisible to living players, visible semi-transparently to other ghosts!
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
    this.activeCCTVIndex = idx;
  }

  renderFrame({ me, sabotage, lockedDoors = {}, role, dt, nowMs = Date.now(), hideMode = false, hideFinalHide = false }) {
    const now = performance.now();

    if (me) {
      const bob = me.moving && me.alive && !me.inVent ? Math.sin(now * 0.014) * 0.045 : 0;
      const targetEyeY = me.inVent ? 0.36 : (this.MAP.EYE_HEIGHT + bob);
      // Smooth 1st-person dive down into vent & spring up out of vent animation!
      this.currentEyeY = THREE.MathUtils.lerp(this.currentEyeY, targetEyeY, Math.min(1, dt * 11));
      this.camera.position.set(me.x, this.currentEyeY, me.z);
      this.camera.rotation.y = me.yaw;
      this.camera.rotation.x = me.pitch;
      this.headLight.position.set(me.x, this.currentEyeY + 0.2, me.z);
    }

    // Animate hinged 3D vent lids opening & closing
    for (const lidEntry of this.ventLids.values()) {
      const targetRot = now < lidEntry.openUntil ? -1.35 : 0;
      lidEntry.pivot.rotation.x = THREE.MathUtils.lerp(lidEntry.pivot.rotation.x, targetRot, Math.min(1, dt * 16));
    }

    // Animate 3rd-person Impostor diving into / springing out of vents
    for (let i = this.ventAnims.length - 1; i >= 0; i--) {
      const va = this.ventAnims[i];
      va.age += dt;
      const t = Math.min(1, va.age / va.duration);
      if (va.action === 'enter') {
        va.group.position.y = THREE.MathUtils.lerp(0.15, -1.35, t * t);
        va.group.scale.setScalar(1 - t * 0.25);
        va.bodyMat.opacity = 1 - t * 0.85;
        va.visorMat.opacity = 1 - t * 0.85;
      } else {
        const ease = 1 - Math.pow(1 - t, 3);
        va.group.position.y = THREE.MathUtils.lerp(-1.25, 0.05, ease);
        va.group.scale.setScalar(0.8 + ease * 0.2);
        va.bodyMat.opacity = Math.min(1, t * 2.5);
        va.visorMat.opacity = Math.min(1, t * 2.5);
      }
      if (t >= 1) {
        this.scene.remove(va.group);
        this.ventAnims.splice(i, 1);
      }
    }

    // Animate live 3D exterior outer space (moving stars, rotating planet & asteroids!)
    this.updateExteriorSpace(dt);

    // Animate 3D Skeld machinery (rotating engine turbines, pulsing reactor core, shields, LEDs)
    if (this.updateSkeldProps) {
      this.updateSkeldProps(dt, now, sabotage);
    }

    // Animate 3D Sliding Blast Doors!
    for (const [roomId, list] of this.doorMeshes.entries()) {
      const isLocked = Boolean(lockedDoors && lockedDoors[roomId] && lockedDoors[roomId] > nowMs);
      for (const item of list) {
        const targetY = isLocked ? item.closedY : item.openY;
        item.mesh.position.y = THREE.MathUtils.lerp(item.mesh.position.y, targetY, Math.min(1, dt * 12));
        item.mesh.visible = item.mesh.position.y < item.openY - 0.15;
      }
    }

    // Interpolate players
    const lerpAlpha = Math.min(1, dt * 14);
    for (const entry of this.playerMeshes.values()) {
      const prevX = entry.group.position.x;
      const prevZ = entry.group.position.z;
      entry.group.position.x = THREE.MathUtils.lerp(prevX, entry.targetPos.x, lerpAlpha);
      entry.group.position.z = THREE.MathUtils.lerp(prevZ, entry.targetPos.z, lerpAlpha);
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

      let diff = entry.targetYaw - entry.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      entry.group.rotation.y += diff * Math.min(1, dt * 12);

      if (sabotage && sabotage.type === 'lights' && role !== 'impostor' && me?.alive) {
        const dist = Math.hypot(entry.group.position.x - me.x, entry.group.position.z - me.z);
        entry.label.visible = dist < 5.5 && this.MAP.hasLineOfSight(me.x, me.z, entry.group.position.x, entry.group.position.z, lockedDoors);
      } else if (hideMode && me?.alive) {
        // In Hide & Seek, hide nametags through walls & beyond dark fog so hiding actually works!
        const dist = Math.hypot(entry.group.position.x - me.x, entry.group.position.z - me.z);
        entry.label.visible = dist < 11.5 && this.MAP.hasLineOfSight(me.x, me.z, entry.group.position.x, entry.group.position.z, lockedDoors);
      } else {
        entry.label.visible = true;
      }

      if (entry.scanRing) {
        entry.scanRing.visible = Boolean(entry.scanning && entry.alive);
        if (entry.scanRing.visible) {
          entry.scanRing.position.y = 0.95 + Math.sin(now * 0.008) * 0.65;
        }
      }
    }

    // Animate 3D kill slice effects
    for (let i = this.sliceEffects.length - 1; i >= 0; i--) {
      const fx = this.sliceEffects[i];
      fx.age += dt;
      const t = fx.age / fx.duration;
      if (t >= 1) {
        this.scene.remove(fx.group);
        this.sliceEffects.splice(i, 1);
        continue;
      }
      // Slash sweeps rapidly then fades
      fx.slash.rotation.z += dt * 18;
      fx.slashMat.opacity = Math.max(0, 1 - t * 3.2);
      // Upper half flies upward/sideways & spins
      fx.upperGroup.position.y = 0.95 + t * 1.15 - t * t * 1.4;
      fx.upperGroup.position.x = t * 0.75;
      fx.upperGroup.rotation.z = -t * 3.8;
      fx.upperGroup.rotation.x = t * 1.6;
      const fade = Math.max(0, 1 - Math.max(0, (t - 0.45) / 0.55));
      fx.topMat.opacity = fade;
      fx.visorMat.opacity = fade;
      // Droplets fall with gravity
      fx.dropMat.opacity = Math.max(0, 1 - t);
      for (const d of fx.droplets) {
        d.vy -= 9.5 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y = Math.max(0.04, d.mesh.position.y + d.vy * dt);
        d.mesh.position.z += d.vz * dt;
      }
    }

    // Spin task beacons
    for (const mesh of this.taskBeacons.values()) {
      if (mesh.visible) {
        mesh.rotation.y += dt * 2.2;
        mesh.position.y = 1.9 + Math.sin(now * 0.006) * 0.14;
      }
    }

    // Active sabotage beacons (only show on unfixed panels of active sabotage!)
    const activePanelIds = new Set();
    if (sabotage && this.MAP.SABOTAGES[sabotage.type]) {
      const fixed = new Set(sabotage.fixedPanels || []);
      for (const pn of this.MAP.SABOTAGES[sabotage.type].panels) {
        if (!fixed.has(pn.id)) activePanelIds.add(pn.id);
      }
    }
    for (const [panelId, beacon] of this.sabotageBeacons.entries()) {
      const show = activePanelIds.has(panelId);
      beacon.visible = show;
      if (show) {
        const s = 0.85 + Math.sin(now * 0.015) * 0.25;
        beacon.scale.set(s, s, s);
      }
    }

    // Blinking red LED on ceiling CCTV cameras
    const blinkOn = this.cctvActive && Math.floor(now / 450) % 2 === 0;
    for (const led of this.cctvLeds) {
      led.material.color.setHex(blinkOn ? 0xef4444 : 0x334155);
    }

    // Dynamic Lighting for Vent Peek Vision / Lights Out / Final Hide / Hide & Seek / Reactor-O2 / Normal
    const isPeekingVent = Boolean(me?.inVent) && this.activeCCTVIndex < 0;
    const isLightsOut = sabotage && sabotage.type === 'lights' && role !== 'impostor' && me?.alive;
    const isEmergency = (sabotage && (sabotage.type === 'reactor' || sabotage.type === 'o2')) || (hideMode && hideFinalHide);

    if (isPeekingVent) {
      // Restricted peeking range from inside the vent shaft!
      this.hemiLight.intensity = 0.55;
      this.ambientLight.intensity = 0.3;
      this.ambientLight.color.setHex(0xcbd5e1);
      this.dirLight.intensity = 0.2;
      this.headLight.intensity = 1.1;
      this.headLight.distance = 11.0;
      this.scene.fog.near = 2.0;
      this.scene.fog.far = 11.8;
      this.scene.fog.color.setHex(0x040914);
    } else if (isLightsOut && this.activeCCTVIndex < 0) {
      this.hemiLight.intensity = 0.08;
      this.ambientLight.intensity = 0.05;
      this.ambientLight.color.setHex(0x94a3b8);
      this.dirLight.intensity = 0.03;
      this.headLight.intensity = 1.85;
      this.headLight.distance = 8.5;
      this.scene.fog.near = 2.0;
      this.scene.fog.far = 9.0;
      this.scene.fog.color.setHex(0x020617);
    } else if (isEmergency) {
      const alarm = 0.5 + 0.5 * Math.sin(now * 0.008);
      this.hemiLight.intensity = hideMode ? 0.72 : 0.9;
      this.ambientLight.intensity = hideMode ? 0.42 : 0.55;
      this.ambientLight.color.setRGB(1, 0.3 + 0.4 * (1 - alarm), 0.3 + 0.4 * (1 - alarm));
      this.dirLight.intensity = 0.32;
      this.headLight.intensity = 1.35;
      this.headLight.distance = hideMode ? 15 : 16;
      this.scene.fog.near = hideMode ? 6 : 16;
      this.scene.fog.far = hideMode ? 22 : 46;
      this.scene.fog.color.setHex(0x280c12);
    } else if (hideMode && me?.alive) {
      // Suspenseful Hide & Seek lighting & tighter fog visibility!
      this.hemiLight.intensity = role === 'impostor' ? 0.78 : 0.64;
      this.ambientLight.intensity = role === 'impostor' ? 0.42 : 0.34;
      this.ambientLight.color.setHex(role === 'impostor' ? 0xfecaca : 0xcbd5e1);
      this.dirLight.intensity = 0.3;
      this.headLight.intensity = 1.5;
      this.headLight.distance = role === 'impostor' ? 18 : 15;
      this.scene.fog.near = role === 'impostor' ? 8 : 5.5;
      this.scene.fog.far = role === 'impostor' ? 27 : 21;
      this.scene.fog.color.setHex(0x080d1a);
    } else {
      this.hemiLight.intensity = 1.15;
      this.ambientLight.intensity = 0.55;
      this.ambientLight.color.setHex(0xffffff);
      this.dirLight.intensity = 0.45;
      this.headLight.intensity = 1.3;
      this.headLight.distance = 16;
      this.scene.fog.near = 18;
      this.scene.fog.far = 48;
      this.scene.fog.color.setHex(0x0c1426);
    }

    if (this.activeCCTVIndex >= 0 && this.MAP.CCTV_CAMERAS.length >= 4) {
      // Authentic Among Us 4-Camera Simultaneous 2x2 Quad-View Monitor!
      const w = window.innerWidth;
      const h = window.innerHeight;
      const halfW = Math.floor(w / 2);
      const halfH = Math.floor(h / 2);
      const topH = h - halfH;
      const rightW = w - halfW;

      // WebGL viewport origin (0,0) is bottom-left:
      // 0: Top-Left (CAM 1), 1: Top-Right (CAM 2), 2: Bottom-Left (CAM 3), 3: Bottom-Right (CAM 4)
      const viewports = [
        [0, halfH, halfW, topH],
        [halfW, halfH, rightW, topH],
        [0, 0, halfW, halfH],
        [halfW, 0, rightW, halfH]
      ];

      this.renderer.setScissorTest(true);
      this.renderer.autoClear = false;
      this.renderer.clear();

      for (let i = 0; i < 4; i++) {
        const camDef = this.MAP.CCTV_CAMERAS[i];
        const [vx, vy, vw, vh] = viewports[i];
        this.cctvCamera.aspect = Math.max(0.2, vw / Math.max(1, vh));
        this.cctvCamera.updateProjectionMatrix();
        this.cctvCamera.position.set(camDef.pos.x, camDef.pos.y, camDef.pos.z);
        const sway = Math.sin(now * 0.0011 + i * 1.55) * 1.3;
        this.cctvCamera.lookAt(camDef.lookAt.x + sway, camDef.lookAt.y, camDef.lookAt.z);

        this.renderer.setViewport(vx, vy, vw, vh);
        this.renderer.setScissor(vx, vy, vw, vh);
        this.renderer.clearDepth();
        this.renderer.render(this.scene, this.cctvCamera);
      }

      this.renderer.setScissorTest(false);
      this.renderer.autoClear = true;
      this.renderer.setViewport(0, 0, w, h);
    } else {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
      this.renderer.render(this.scene, this.camera);
    }
  }
}
