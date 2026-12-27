/* =========================================================================
   APEX STRIKE 3D — SECTOR-8 TACTICAL COMPLEX (300m x n00m, 8 THEMED ROOMS)
   - Rectangular 300m (W) x 200m / 400m / 600m / 800m (L) Megastructure
   - 8 Distinct Hand-Crafted Themed Rooms with Custom Cover, Walkable Decks,
     Breakable Glass Windows, Destructible Killhouse Walls & 3D Physics Props:
       01. 컨테이너 야드 (Container Bay)
       02. 서버 코어실 (Cyber Server Core)
       03. 화학 정유 공장 (Chemical Foundry)
       04. 유리 아트리움 (Glass Atrium Office)
       05. 군수 병기 격납고 (Armory Hangar)
       06. 메트로 터미널 (Metro Train Terminal)
       07. CQB 킬하우스 (Tactical Killhouse)
       08. 커맨드 헬기장 (Command Helipad)
   - 100% Compatible Interface with ApexArena (Zero-TP OBB Collision & Physics!)
   ========================================================================= */
(() => {
  'use strict';

  function createSector8System() {
    const MAP_WIDTH = 300;   // X: -150 .. +150
    let mapLength = 400;     // Z: -mapLength/2 .. +mapLength/2 (200 | 400 | 600 | 800)
    let halfW = MAP_WIDTH * 0.5;
    let halfL = mapLength * 0.5;

    function setLength(len) {
      const allowed = [200, 400, 600, 800];
      mapLength = allowed.includes(Number(len)) ? Number(len) : 400;
      halfL = mapLength * 0.5;
    }

    function getEnemyTargetCount() {
      if (mapLength <= 200) return 100;
      if (mapLength <= 400) return 250;
      if (mapLength <= 600) return 380;
      return 500;
    }

    // Procedural High-Detail Room Textures
    function makeGridFloorTex(baseHex, lineHex, accentHex, seed = 1) {
      const W = 512, H = 512;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex; ctx.fillRect(0, 0, W, H);
      let s = seed >>> 0;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 6, 2 + rnd() * 6);
      }
      ctx.strokeStyle = lineHex; ctx.lineWidth = 2;
      for (let i = 0; i <= 8; i++) {
        const p = (i / 8) * W;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(W, p); ctx.stroke();
      }
      if (accentHex) {
        ctx.fillStyle = accentHex; ctx.globalAlpha = 0.16;
        ctx.fillRect(0, 0, W, 14); ctx.fillRect(0, H - 14, W, 14);
        ctx.globalAlpha = 1;
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeServerRackTex() {
      const W = 256, H = 512;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
      for (let y = 12; y < H - 12; y += 22) {
        ctx.fillStyle = '#1e293b'; ctx.fillRect(14, y, W - 28, 16);
        for (let x = 24; x < W - 36; x += 18) {
          const on = ((x * 7 + y * 13) % 11) > 2;
          ctx.fillStyle = on ? (((x + y) % 5 === 0) ? '#facc15' : '#00f5d4') : '#334155';
          ctx.fillRect(x, y + 5, 7, 5);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    const boardConc = window.ApexFX.createBoardConcreteSuite();
    const steelBlue = window.ApexFX.createCorrugatedSteelSuite('#23405c', '#15283a', 'CARGO 01');
    const steelRed  = window.ApexFX.createCorrugatedSteelSuite('#6e2c26', '#421915', 'HAZMAT');
    const steelOlv  = window.ApexFX.createCorrugatedSteelSuite('#3f4c36', '#252e20', 'MIL-SPEC');
    const steelRust = window.ApexFX.createCorrugatedSteelSuite('#69452c', '#3d2718', 'FOUNDRY');

    const floorConcreteTex = makeGridFloorTex('#2a303a', 'rgba(148,163,184,0.22)', null, 11);
    const floorServerTex   = makeGridFloorTex('#0d1626', 'rgba(0,245,212,0.24)', '#00f5d4', 22);
    const floorFoundryTex  = makeGridFloorTex('#282524', 'rgba(245,158,11,0.22)', '#f59e0b', 33);
    const floorAtriumTex   = makeGridFloorTex('#42382f', 'rgba(255,235,205,0.20)', null, 44);
    const floorHangarTex   = makeGridFloorTex('#2d333b', 'rgba(250,204,21,0.20)', '#facc15', 55);
    const floorMetroTex    = makeGridFloorTex('#1f2630', 'rgba(148,163,184,0.25)', '#38bdf8', 66);
    const floorKillTex     = makeGridFloorTex('#302b24', 'rgba(217,119,6,0.22)', null, 77);
    const floorHeliTex     = makeGridFloorTex('#252d38', 'rgba(56,189,248,0.24)', '#38bdf8', 88);

    const serverTex = makeServerRackTex();

    const MAT = {
      wallOuter: new THREE.MeshStandardMaterial({ map: boardConc.map, bumpMap: boardConc.bumpMap, bumpScale: 0.03, color: 0x475569, roughness: 0.86, metalness: 0.14 }),
      wallInner: new THREE.MeshStandardMaterial({ map: boardConc.map, bumpMap: boardConc.bumpMap, bumpScale: 0.025, color: 0x64748b, roughness: 0.84, metalness: 0.10 }),
      concrete:  new THREE.MeshStandardMaterial({ map: boardConc.map, bumpMap: boardConc.bumpMap, bumpScale: 0.02, color: 0x7c8594, roughness: 0.88, metalness: 0.08 }),
      steelDark: new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.44, metalness: 0.72 }),
      steelDeck: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.56, metalness: 0.58 }),
      contBlue:  new THREE.MeshStandardMaterial({ map: steelBlue.map, bumpMap: steelBlue.bumpMap, bumpScale: 0.04, roughness: 0.62, metalness: 0.36 }),
      contRed:   new THREE.MeshStandardMaterial({ map: steelRed.map,  bumpMap: steelRed.bumpMap,  bumpScale: 0.04, roughness: 0.62, metalness: 0.36 }),
      contOlv:   new THREE.MeshStandardMaterial({ map: steelOlv.map,  bumpMap: steelOlv.bumpMap,  bumpScale: 0.04, roughness: 0.62, metalness: 0.36 }),
      contRust:  new THREE.MeshStandardMaterial({ map: steelRust.map, bumpMap: steelRust.bumpMap, bumpScale: 0.04, roughness: 0.65, metalness: 0.36 }),
      server:    new THREE.MeshStandardMaterial({ map: serverTex, emissiveMap: serverTex, emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 0.75, roughness: 0.32, metalness: 0.65 }),
      pipeYel:   new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.52 }),
      woodDesk:  new THREE.MeshStandardMaterial({ color: 0x6b4c32, roughness: 0.74, metalness: 0.06 }),
      plywood:   new THREE.MeshStandardMaterial({ color: 0x9c7648, roughness: 0.88, metalness: 0.04 }),
      sandbag:   new THREE.MeshStandardMaterial({ color: 0x7a6b52, roughness: 0.94, metalness: 0.02 }),
      apcArmor:  new THREE.MeshStandardMaterial({ color: 0x384232, roughness: 0.68, metalness: 0.38 }),
      trainBody: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.68 }),
      trainTrim: new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.32, metalness: 0.45 }),
      crate:     new THREE.MeshStandardMaterial({ color: 0x8a653a, roughness: 0.86, metalness: 0.05 }),
      tire:      new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92, metalness: 0.04 }),
      cone:      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.50, metalness: 0.08 }),
      drumBlue:  new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.62 }),
      barrelRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.40, metalness: 0.52 }),
      barrelStr: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }),
      screenGlow:new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2 }),
      lampCyan:  new THREE.MeshStandardMaterial({ color: 0xe0f7ff, emissive: 0x38bdf8, emissiveIntensity: 2.6 }),
      lampWarm:  new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffcf86, emissiveIntensity: 2.6 }),
      glassPane: new THREE.MeshPhysicalMaterial({ color: 0xa5d8f3, roughness: 0.08, metalness: 0.12, transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
      heliLine:  new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85, depthWrite: false })
    };

    const ROOM_DEFS = [
      { id: 0, code: '01', name: '컨테이너 야드',   col: 0, row: 3, floorTex: floorConcreteTex, accent: 0x38bdf8 },
      { id: 1, code: '02', name: '서버 코어실',     col: 1, row: 3, floorTex: floorServerTex,   accent: 0x00f5d4 },
      { id: 2, code: '03', name: '화학 정유 공장',   col: 0, row: 2, floorTex: floorFoundryTex,  accent: 0xf59e0b },
      { id: 3, code: '04', name: '유리 아트리움',    col: 1, row: 2, floorTex: floorAtriumTex,   accent: 0xfde047 },
      { id: 4, code: '05', name: '군수 병기 격납고', col: 0, row: 1, floorTex: floorHangarTex,   accent: 0x4ade80 },
      { id: 5, code: '06', name: '메트로 터미널',    col: 1, row: 1, floorTex: floorMetroTex,    accent: 0x38bdf8 },
      { id: 6, code: '07', name: 'CQB 킬하우스',    col: 0, row: 0, floorTex: floorKillTex,     accent: 0xf97316 },
      { id: 7, code: '08', name: '커맨드 헬기장',    col: 1, row: 0, floorTex: floorHeliTex,     accent: 0xfacc15 }
    ];

    const coverBoxes = [];
    const walkableSurfaces = [];
    const ceilingSlabs = [];
    const coverMeshes = [];
    const debrisPlanks = [];
    const jumpPads = [];
    const roomsMeta = [];   // { id, code, name, x0, x1, z0, z1, cx, cz }
    const spawnSpots = [];  // Rich hardcoded + scaled tactical spawn points inside all 8 rooms!
    let arenaRootRef = null;

    const plankGeo = new THREE.BoxGeometry(0.95, 0.14, 0.28);
    const plankMat = new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.88 });
    const glassShardGeo = new THREE.ConeGeometry(0.14, 0.34, 4);
    const glassShardMat = new THREE.MeshPhysicalMaterial({ color: 0xcff4ff, roughness: 0.06, metalness: 0.18, transparent: true, opacity: 0.72 });

    function shatterCoverBox(box, impactPos, impulseVel) {
      if (box.broken) return;
      box.broken = true;
      box.respawnTimer = 99999; // Stay breached during the Sector-8 room-clearing run!
      if (box.mesh) box.mesh.visible = false;
      if (!arenaRootRef) return;
      const isGlass = !!box.isGlass;
      const count = isGlass ? 16 : 10;
      for (let i = 0; i < count; i++) {
        const pm = new THREE.Mesh(isGlass ? glassShardGeo : plankGeo, isGlass ? glassShardMat : plankMat);
        const sx = impactPos ? impactPos.x : box.cx;
        const sy = impactPos ? impactPos.y : (box.baseY + (box.topY - box.baseY) * 0.5);
        const sz = impactPos ? impactPos.z : box.cz;
        pm.position.set(sx + (Math.random() - 0.5) * 1.4, sy + (Math.random() - 0.5) * 1.1, sz + (Math.random() - 0.5) * 1.4);
        const ang = Math.random() * Math.PI * 2;
        const spd = 4 + Math.random() * 7;
        const vel = new THREE.Vector3(Math.cos(ang) * spd, 3 + Math.random() * 5.5, Math.sin(ang) * spd);
        if (impulseVel) vel.addScaledVector(impulseVel, 0.45);
        arenaRootRef.add(pm);
        debrisPlanks.push({
          mesh: pm, vel,
          rotVel: new THREE.Vector3(10 + Math.random() * 12, 8 + Math.random() * 12, 10 + Math.random() * 12),
          life: 1.5
        });
      }
    }

    function buildArena({ arenaGroup, length = null, physicsWorld = null }) {
      if (length) setLength(length);
      while (arenaGroup.children.length) arenaGroup.remove(arenaGroup.children[0]);
      if (physicsWorld && physicsWorld.clearWorld) physicsWorld.clearWorld();
      arenaRootRef = arenaGroup;
      coverBoxes.length = 0;
      walkableSurfaces.length = 0;
      ceilingSlabs.length = 0;
      coverMeshes.length = 0;
      debrisPlanks.length = 0;
      jumpPads.length = 0;
      roomsMeta.length = 0;
      spawnSpots.length = 0;

      const roomW = MAP_WIDTH * 0.5;   // 150m
      const roomD = mapLength * 0.25;  // 50m / 100m / 150m / 200m
      const wallH = 12.0;
      const T = 0.85;

      function addCoverOBB(cx, cz, w, h, d, yaw, mat, surfaceMat, label, opts = {}) {
        const baseY = opts.baseY || 0;
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(cx, baseY + h * 0.5, cz);
        m.rotation.y = yaw;
        m.castShadow = true; m.receiveShadow = true;
        m.userData.surfaceMat = surfaceMat;
        arenaGroup.add(m); coverMeshes.push(m);
        const box = {
          cx, cz, hx: w * 0.5, hz: d * 0.5,
          cos: Math.cos(-yaw), sin: Math.sin(-yaw),
          yaw, baseY, topY: baseY + h,
          label, matType: surfaceMat,
          destructible: !!opts.destructible,
          isGlass: !!opts.isGlass,
          hp: opts.hp || 45, maxHp: opts.hp || 45,
          broken: false, respawnTimer: 0, mesh: m
        };
        m.userData.coverBox = box;
        coverBoxes.push(box);
        return box;
      }

      function addBreakableGlass(cx, cz, w, h, d, baseY) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), MAT.glassPane);
        m.position.set(cx, baseY + h * 0.5, cz);
        m.userData.surfaceMat = 'glass';
        arenaGroup.add(m); coverMeshes.push(m);
        const box = {
          cx, cz, hx: Math.max(0.24, w * 0.5), hz: Math.max(0.24, d * 0.5),
          cos: 1, sin: 0, yaw: 0, baseY, topY: baseY + h,
          label: 'glass', matType: 'glass',
          destructible: true, isGlass: true, hp: 1, maxHp: 1,
          broken: false, respawnTimer: 0, mesh: m
        };
        m.userData.coverBox = box;
        coverBoxes.push(box);
        return box;
      }

      function addFloorSlab(cx, cz, w, d, topY, thickness, mat, isCeiling = false) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, thickness, d), mat);
        m.position.set(cx, topY - thickness * 0.5, cz);
        m.castShadow = true; m.receiveShadow = true;
        m.userData.surfaceMat = 'concrete';
        arenaGroup.add(m); coverMeshes.push(m);
        walkableSurfaces.push({ cx, cz, hx: w * 0.5, hz: d * 0.5, cos: 1, sin: 0, yLow: topY, yHigh: topY, isRamp: false });
        if (isCeiling) {
          ceilingSlabs.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, bottomY: topY - thickness, topY });
        }
      }

      function addStairRamp(cx, cz, w, len, yLow, yHigh, dir) {
        const isX = (dir === '+x' || dir === '-x');
        const stepCount = Math.max(8, Math.round((yHigh - yLow) / 0.30));
        const stepH = (yHigh - yLow) / stepCount;
        const stepD = len / stepCount;
        for (let s = 0; s < stepCount; s++) {
          const frac = (s + 0.5) / stepCount;
          const sy = yLow + (s + 1) * stepH;
          const stMesh = new THREE.Mesh(new THREE.BoxGeometry(isX ? stepD + 0.05 : w, stepH, isX ? w : stepD + 0.05), MAT.steelDeck);
          if (dir === '-z') stMesh.position.set(cx, sy - stepH * 0.5, cz + len * 0.5 - frac * len);
          else if (dir === '+z') stMesh.position.set(cx, sy - stepH * 0.5, cz - len * 0.5 + frac * len);
          else if (dir === '+x') stMesh.position.set(cx - len * 0.5 + frac * len, sy - stepH * 0.5, cz);
          else stMesh.position.set(cx + len * 0.5 - frac * len, sy - stepH * 0.5, cz);
          stMesh.userData.surfaceMat = 'metal';
          arenaGroup.add(stMesh); coverMeshes.push(stMesh);
        }
        walkableSurfaces.push({
          cx, cz, hx: (isX ? len : w) * 0.5 + 0.18, hz: (isX ? w : len) * 0.5 + 0.18,
          cos: 1, sin: 0, yLow, yHigh, isRamp: true, rampDir: dir
        });
      }

      const addDynProp = (mesh, opts) => {
        arenaGroup.add(mesh);
        if (physicsWorld) physicsWorld.registerRigidBody({ mesh, pos: mesh.position, ...opts });
        else { mesh.userData.surfaceMat = opts.matType || 'wood'; coverMeshes.push(mesh); }
      };
      const drumGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.28, 12);
      const crateGeo = new THREE.BoxGeometry(1.05, 1.05, 1.05);
      const tireGeo = new THREE.TorusGeometry(0.55, 0.24, 8, 12); tireGeo.rotateX(Math.PI / 2);
      const coneGeo = new THREE.ConeGeometry(0.28, 0.78, 8);

      const spawnBarrel = (x, y, z, explosive = true) => {
        const g = new THREE.Group(); g.position.set(x, y + 0.64, z);
        g.add(new THREE.Mesh(drumGeo, explosive ? MAT.barrelRed : MAT.drumBlue));
        if (explosive) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.22, 12), MAT.barrelStr));
        addDynProp(g, { halfExtents: new THREE.Vector3(0.46, 0.64, 0.46), radius: 0.48, mass: 22, restitution: 0.36, matType: 'metal', destructible: explosive, explosive, hp: explosive ? 34 : 999, kind: explosive ? 'fuel_barrel' : 'oil_drum' });
      };
      const spawnCrate = (x, y, z) => {
        const m = new THREE.Mesh(crateGeo, MAT.crate); m.position.set(x, y + 0.525, z);
        addDynProp(m, { halfExtents: new THREE.Vector3(0.525, 0.525, 0.525), radius: 0.62, mass: 16, restitution: 0.26, matType: 'wood', destructible: true, hp: 46, kind: 'wood_crate' });
      };
      const spawnTire = (x, y, z) => {
        const m = new THREE.Mesh(tireGeo, MAT.tire); m.position.set(x, y + 0.24, z);
        addDynProp(m, { halfExtents: new THREE.Vector3(0.68, 0.24, 0.68), radius: 0.68, mass: 12, restitution: 0.58, matType: 'wood', kind: 'tire' });
      };
      const spawnCone = (x, y, z) => {
        const m = new THREE.Mesh(coneGeo, MAT.cone); m.position.set(x, y + 0.39, z);
        addDynProp(m, { halfExtents: new THREE.Vector3(0.28, 0.39, 0.28), radius: 0.30, mass: 3.2, restitution: 0.45, matType: 'wood', kind: 'traffic_cone' });
      };
      const spawnChair = (x, y, z) => {
        const g = new THREE.Group(); g.position.set(x, y + 0.50, z);
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), MAT.woodDesk));
        const bk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.55), MAT.woodDesk); bk.position.set(-0.24, 0.26, 0); g.add(bk);
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.48, 8), MAT.steelDark); lg.position.y = -0.24; g.add(lg);
        addDynProp(g, { halfExtents: new THREE.Vector3(0.32, 0.48, 0.32), mass: 7.5, restitution: 0.32, matType: 'wood', destructible: true, hp: 30, kind: 'chair' });
      };
      const spawnMonitor = (x, y, z) => {
        const g = new THREE.Group(); g.position.set(x, y + 0.32, z);
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.58, 0.10), MAT.steelDark));
        const scr = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.46, 0.03), MAT.screenGlow); scr.position.z = 0.06; g.add(scr);
        addDynProp(g, { halfExtents: new THREE.Vector3(0.48, 0.30, 0.08), mass: 6.5, restitution: 0.32, matType: 'metal', destructible: true, hp: 34, kind: 'monitor' });
      };
      const spawnLamp = (x, y, z, warm = false) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.18, 0.55), warm ? MAT.lampWarm : MAT.lampCyan);
        m.position.set(x, y, z); arenaGroup.add(m);
        if (physicsWorld) physicsWorld.registerRigidBody({ mesh: m, pos: m.position, halfExtents: new THREE.Vector3(2.2, 0.15, 0.3), mass: 0, matType: 'glass', lightBulb: true, kind: 'light' });
        else { m.userData.surfaceMat = 'glass'; coverMeshes.push(m); }
      };

      // 1) OUTER REINFORCED MEGASTRUCTURE PERIMETER WALLS (300m x mapLength)
      addCoverOBB(0, -halfL, MAP_WIDTH + 2, wallH, T * 1.4, 0, MAT.wallOuter, 'concrete', 'outer_N');
      addCoverOBB(0,  halfL, MAP_WIDTH + 2, wallH, T * 1.4, 0, MAT.wallOuter, 'concrete', 'outer_S');
      addCoverOBB(-halfW, 0, T * 1.4, wallH, mapLength + 2, 0, MAT.wallOuter, 'concrete', 'outer_W');
      addCoverOBB( halfW, 0, T * 1.4, wallH, mapLength + 2, 0, MAT.wallOuter, 'concrete', 'outer_E');

      // 2) INTERIOR ROOM PARTITION WALLS WITH WIDE 16m BREACH DOORWAYS & 12m BREAKABLE GLASS WINDOWS!
      // Vertical Center Spine Wall (x = 0) dividing West rooms (01,03,05,07) & East rooms (02,04,06,08)
      for (let r = 0; r < 4; r++) {
        const z0 = -halfL + r * roomD;
        const cz = z0 + roomD * 0.5;
        const doorW = 16;
        const winW = 12;
        const sideSeg = Math.max(4, (roomD - doorW) * 0.5);
        // Doorway lintel header at cz
        addCoverOBB(0, cz, T, wallH - 4.4, doorW, 0, MAT.wallInner, 'concrete', 'spine_hdr', { baseY: 4.4 });
        // North & South wing of spine wall with breakable tactical glass observation windows!
        const nMid = cz - doorW * 0.5 - sideSeg * 0.5;
        const sMid = cz + doorW * 0.5 + sideSeg * 0.5;
        if (sideSeg > winW + 4) {
          const endLen = (sideSeg - winW) * 0.5;
          [nMid, sMid].forEach(wm => {
            addCoverOBB(0, wm - winW * 0.5 - endLen * 0.5, T, wallH, endLen, 0, MAT.wallInner, 'concrete', 'spine_wall');
            addCoverOBB(0, wm + winW * 0.5 + endLen * 0.5, T, wallH, endLen, 0, MAT.wallInner, 'concrete', 'spine_wall');
            addCoverOBB(0, wm, T, 1.15, winW, 0, MAT.wallInner, 'concrete', 'spine_sill');
            addCoverOBB(0, wm, T, wallH - 3.9, winW, 0, MAT.wallInner, 'concrete', 'spine_whdr', { baseY: 3.9 });
            addBreakableGlass(0, wm, 0.14, 2.75, winW, 1.15);
          });
        } else {
          addCoverOBB(0, nMid, T, wallH, sideSeg, 0, MAT.wallInner, 'concrete', 'spine_wall');
          addCoverOBB(0, sMid, T, wallH, sideSeg, 0, MAT.wallInner, 'concrete', 'spine_wall');
        }
      }

      // 3 Horizontal Cross-Bulkhead Walls (z = -L/4, 0, +L/4) with 18m Breach Doorways + Breakable Glass per Wing!
      for (let b = 1; b <= 3; b++) {
        const zb = -halfL + b * roomD;
        [-75, 75].forEach(cx => {
          const doorW = 18;
          const winW = 14;
          const halfSpan = (roomW - doorW) * 0.5; // 66m
          const endW = (halfSpan - winW) * 0.5;   // 26m
          addCoverOBB(cx, zb, doorW, wallH - 4.4, T, 0, MAT.wallInner, 'concrete', 'bulk_hdr', { baseY: 4.4 });
          [-1, 1].forEach(dir => {
            const segCenter = cx + dir * (doorW * 0.5 + halfSpan * 0.5);
            addCoverOBB(segCenter - winW * 0.5 - endW * 0.5, zb, endW, wallH, T, 0, MAT.wallInner, 'concrete', 'bulk_wall');
            addCoverOBB(segCenter + winW * 0.5 + endW * 0.5, zb, endW, wallH, T, 0, MAT.wallInner, 'concrete', 'bulk_wall');
            addCoverOBB(segCenter, zb, winW, 1.15, T, 0, MAT.wallInner, 'concrete', 'bulk_sill');
            addCoverOBB(segCenter, zb, winW, wallH - 3.9, T, 0, MAT.wallInner, 'concrete', 'bulk_whdr', { baseY: 3.9 });
            addBreakableGlass(segCenter, zb, winW, 2.75, 0.14, 1.15);
          });
        });
      }

      // 3) BUILD ALL 8 UNIQUE THEMED ROOMS (Scaled cleanly to 300m x 200/400/600/800m!)
      const zRepeats = Math.max(1, Math.round(roomD / 52)); // 1 on 200m, 2 on 400m, 3 on 600m, 4 on 800m!
      const cMats = [MAT.contBlue, MAT.contRed, MAT.contOlv, MAT.contRust];

      ROOM_DEFS.forEach(def => {
        const x0 = def.col === 0 ? -halfW : 0;
        const x1 = def.col === 0 ? 0 : halfW;
        const z0 = -halfL + def.row * roomD;
        const z1 = z0 + roomD;
        const cx = (x0 + x1) * 0.5;
        const cz = (z0 + z1) * 0.5;
        roomsMeta.push({ id: def.id, code: def.code, name: def.name, x0, x1, z0, z1, cx, cz });

        // Distinct Room Floor Slab with custom texture repeat
        def.floorTex.repeat.set(Math.round(roomW / 12), Math.round(roomD / 12));
        const flMat = new THREE.MeshStandardMaterial({ map: def.floorTex, roughness: 0.76, metalness: 0.12 });
        const flMesh = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.2, 0.2, roomD - 0.2), flMat);
        flMesh.position.set(cx, -0.1, cz); flMesh.receiveShadow = true; flMesh.userData.surfaceMat = 'concrete';
        arenaGroup.add(flMesh); coverMeshes.push(flMesh);

        // Overhead Industrial Steel Trusses & Shootable Room Lighting Strips!
        for (let t = 0; t < zRepeats; t++) {
          const tz = z0 + roomD * ((t + 0.5) / zRepeats);
          const beam = new THREE.Mesh(new THREE.BoxGeometry(roomW - 4, 0.65, 0.9), MAT.steelDark);
          beam.position.set(cx, wallH - 0.5, tz); beam.userData.surfaceMat = 'metal';
          arenaGroup.add(beam); coverMeshes.push(beam);
          spawnLamp(cx - 34, wallH - 1.1, tz, def.id === 3 || def.id === 6);
          spawnLamp(cx + 34, wallH - 1.1, tz, def.id === 3 || def.id === 6);
        }

        // Helper to push enemy spawn hotspot safely inside this room
        const addSpot = (x, y, z, role) => {
          spawnSpots.push({ x, y, z, role, roomId: def.id });
        };

        // ---- ROOM-SPECIFIC BESPOKE ARCHITECTURE & INTERACTIVE STRUCTURES ----
        if (def.id === 0) {
          // 01. CONTAINER BAY (SW): Stacked Shipping Containers, Walkable Ramp Deck, Crate Pyramids & Explosive Barrels!
          for (let r = 0; r < zRepeats; r++) {
            const rz = z0 + roomD * ((r + 0.5) / zRepeats);
            // Keep player spawn corner (x = -125, z = halfL - 16) clean!
            [-42, 0, 42].forEach((ox, ci) => {
              const bx = cx + ox;
              if (Math.hypot(bx - (-125), rz - (halfL - 16)) < 22) return;
              const yaw = (ci % 2 === 0 ? 0.18 : -0.18);
              addCoverOBB(bx, rz, 14.5, 3.2, 3.0, yaw, cMats[(ci + r) % 4], 'metal', 'r1_cont');
              if (ci === 1) {
                // Walkable 2nd-story container sniper deck + ramp!
                addFloorSlab(bx, rz, 14.5, 3.2, 3.25, 0.25, MAT.steelDeck, false);
                addStairRamp(bx + 10.5, rz, 3.0, 7.5, 0, 3.25, '-x');
                addSpot(bx, 3.25, rz, 'sniper');
              } else {
                addSpot(bx + 8, 0, rz + 4, ci === 0 ? 'rusher' : 'assault');
              }
              spawnCrate(bx - 8.5, 0, rz); spawnCrate(bx - 8.5, 1.06, rz);
              spawnBarrel(bx + 8.5, 0, rz - 2.5, (ci + r) % 2 === 0);
            });
          }
          // Immediate physics cones & barrels along player entry lane
          [-108, -96, -84].forEach(kx => spawnCone(kx, 0, halfL - 16));
        } else if (def.id === 1) {
          // 02. CYBER SERVER CORE (SE): Glowing LED Server Rack Aisles + Glass Mainframe Core + Physics Monitors!
          for (let r = 0; r < zRepeats; r++) {
            const rz = z0 + roomD * ((r + 0.5) / zRepeats);
            // 6 long cyber server rack rows forming tight tactical corridors!
            [-54, -34, -14, 14, 34, 54].forEach((ox, si) => {
              addCoverOBB(cx + ox, rz - 8, 2.2, 3.6, 12.0, 0, MAT.server, 'metal', 'r2_rack');
              addCoverOBB(cx + ox, rz + 10, 2.2, 3.6, 10.0, 0, MAT.server, 'metal', 'r2_rack');
              if (si % 2 === 0) addSpot(cx + ox + 8, 0, rz, si === 0 ? 'rusher' : 'assault');
            });
            // Central Breakable-Glass Mainframe Control Room!
            addCoverOBB(cx, rz, 8.0, 1.1, 1.5, 0, MAT.steelDark, 'metal', 'r2_console');
            spawnMonitor(cx - 2.2, 1.1, rz); spawnMonitor(cx, 1.1, rz); spawnMonitor(cx + 2.2, 1.1, rz);
            addBreakableGlass(cx, rz - 6.5, 14.0, 3.2, 0.12, 0.1);
            addBreakableGlass(cx, rz + 6.5, 14.0, 3.2, 0.12, 0.1);
            addSpot(cx, 0, rz + 2.5, 'heavy');
          }
        } else if (def.id === 2) {
          // 03. CHEMICAL FOUNDRY (Mid-SW): Giant Silos, Elevated Steel Catwalk (4.2m) & Explosive Fuel Barrel Farms!
          for (let r = 0; r < zRepeats; r++) {
            const rz = z0 + roomD * ((r + 0.5) / zRepeats);
            // Elevated East-West Steel Catwalk Bridge across the Foundry + Stairs!
            addFloorSlab(cx, rz, 68, 4.2, 4.2, 0.30, MAT.steelDeck, true);
            addStairRamp(cx - 38.5, rz, 3.4, 9.5, 0, 4.2, '+x');
            addStairRamp(cx + 38.5, rz, 3.4, 9.5, 0, 4.2, '-x');
            addSpot(cx - 14, 4.2, rz, 'sniper');
            addSpot(cx + 14, 4.2, rz, 'assault');
            // 4 Giant Industrial Chemical Silos + Yellow Overhead Pipes + Explosive Barrels!
            [[-44, -14], [-18, -14], [18, 14], [44, 14]].forEach(([ox, oz], si) => {
              const sx = cx + ox, sz = rz + oz;
              const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 9.5, 16), si % 2 === 0 ? MAT.contRust : MAT.steelDeck);
              tank.position.set(sx, 4.75, sz); tank.userData.surfaceMat = 'metal';
              arenaGroup.add(tank); coverMeshes.push(tank);
              coverBoxes.push({ cx: sx, cz: sz, hx: 3.3, hz: 3.3, cos: 1, sin: 0, yaw: 0, baseY: 0, topY: 9.5, label: 'r3_silo', matType: 'metal', destructible: false, broken: false });
              spawnBarrel(sx + 5.2, 0, sz, true);
              spawnBarrel(sx + 5.2, 0, sz + 1.5, true);
              addSpot(sx - 6, 0, sz, si % 2 === 0 ? 'heavy' : 'rusher');
            });
            const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 92, 10), MAT.pipeYel);
            pipe.rotation.z = Math.PI / 2; pipe.position.set(cx, 7.8, rz - 14); pipe.userData.surfaceMat = 'metal';
            arenaGroup.add(pipe); coverMeshes.push(pipe);
          }
        } else if (def.id === 3) {
          // 04. GLASS ATRIUM OFFICE (Mid-SE): Shatterable Glass Executive Cubicles, Desks, Dynamic Chairs & Monitors!
          for (let r = 0; r < zRepeats; r++) {
            const rz = z0 + roomD * ((r + 0.5) / zRepeats);
            [[-42, -10], [0, -10], [42, -10], [-42, 12], [0, 12], [42, 12]].forEach(([ox, oz], ci) => {
              const bx = cx + ox, bz = rz + oz;
              // Glass-walled executive pod (break ANY glass wall to breach!)
              addCoverOBB(bx, bz - 5.5, 14, 3.4, 0.45, 0, MAT.woodDesk, 'wood', 'r4_wall');
              addBreakableGlass(bx - 7.0, bz, 0.12, 3.1, 11.0, 0.1);
              addBreakableGlass(bx + 7.0, bz, 0.12, 3.1, 11.0, 0.1);
              addBreakableGlass(bx, bz + 5.5, 9.0, 3.1, 0.12, 0.1);
              // Desk + Dynamic Monitor + Dynamic Chair!
              addCoverOBB(bx, bz - 1.2, 4.4, 1.0, 1.3, 0, MAT.woodDesk, 'wood', 'r4_desk');
              spawnMonitor(bx, 1.0, bz - 1.2);
              spawnChair(bx, 0, bz + 0.8);
              addSpot(bx + 2.5, 0, bz + 2.0, ci % 3 === 0 ? 'sniper' : 'assault');
            });
          }
        } else if (def.id === 4) {
          // 05. ARMORY HANGAR (Mid-NW): Armored APC Cover Hulls, Sandbag Nests, Elevated Command Balcony & Tires/Crates!
          for (let r = 0; r < zRepeats; r++) {
            const rz = z0 + roomD * ((r + 0.5) / zRepeats);
            // 3 Armored Tactical APC Vehicle Hulls as dramatic cover!
            [-44, 0, 44].forEach((ox, ai) => {
              const ax = cx + ox;
              addCoverOBB(ax, rz, 4.4, 2.2, 9.8, ai === 1 ? 0.35 : -0.25, MAT.apcArmor, 'metal', 'r5_apc');
              addCoverOBB(ax, rz - 1.0, 2.2, 0.9, 2.6, ai === 1 ? 0.35 : -0.25, MAT.steelDark, 'metal', 'r5_turret', { baseY: 2.2 });
              spawnTire(ax + 3.6, 0, rz + 3.2); spawnTire(ax + 3.6, 0.46, rz + 3.2);
              spawnCrate(ax - 4.2, 0, rz - 2.0); spawnCrate(ax - 4.2, 1.06, rz - 2.0);
              addSpot(ax + 5.0, 0, rz - 3.0, ai === 1 ? 'heavy' : 'assault');
            });
            // Sandbag Bunkers + Elevated 4.2m Observation Deck on West Wall!
            addCoverOBB(cx - 22, rz + 14, 9.0, 1.35, 1.5, 0, MAT.sandbag, 'concrete', 'r5_sand');
            addCoverOBB(cx + 22, rz - 14, 9.0, 1.35, 1.5, 0, MAT.sandbag, 'concrete', 'r5_sand');
            addFloorSlab(x0 + 10, rz, 16, 22, 4.2, 0.32, MAT.steelDeck, true);
            addStairRamp(x0 + 19.5, rz, 3.2, 10.0, 0, 4.2, '-z');
            addSpot(x0 + 10, 4.2, rz, 'sniper');
          }
        } else if (def.id === 5) {
          // 06. METRO TERMINAL (Mid-NE): Enterable Armored Subway Train Cars w/ Breakable Windows & Station Pillars!
          for (let r = 0; r < zRepeats; r++) {
            const rz = z0 + roomD * ((r + 0.5) / zRepeats);
            // Twin Parallel Subway Train Cars (walk INSIDE them or shoot through their breakable windows!)
            [-36, 36].forEach((ox, ti) => {
              const tx = cx + ox;
              // Train Front & Back Bulkheads + Roof
              addCoverOBB(tx, rz - 13, 4.6, 3.5, 0.6, 0, MAT.trainBody, 'metal', 'r6_train');
              addCoverOBB(tx, rz + 13, 4.6, 3.5, 0.6, 0, MAT.trainBody, 'metal', 'r6_train');
              addFloorSlab(tx, rz, 4.8, 26.5, 3.6, 0.28, MAT.trainTrim, true);
              // Side walls with 3 open doors & breakable train windows!
              [-2.25, 2.25].forEach(sx => {
                addCoverOBB(tx + sx, rz - 8.5, 0.32, 1.1, 8.2, 0, MAT.trainBody, 'metal', 'r6_sill');
                addBreakableGlass(tx + sx, rz - 8.5, 0.12, 1.7, 7.6, 1.1);
                addCoverOBB(tx + sx, rz + 8.5, 0.32, 1.1, 8.2, 0, MAT.trainBody, 'metal', 'r6_sill');
                addBreakableGlass(tx + sx, rz + 8.5, 0.12, 1.7, 7.6, 1.1);
              });
              addSpot(tx, 0, rz - 6, 'rusher');
              addSpot(tx, 0, rz + 6, 'assault');
            });
            // Central Station Concrete Columns + Benches + Traffic Cones!
            [-14, 0, 14].forEach(pz => {
              addCoverOBB(cx, rz + pz, 2.4, wallH - 1, 2.4, 0, MAT.concrete, 'concrete', 'r6_pillar');
            });
            spawnCone(cx - 8, 0, rz); spawnCone(cx + 8, 0, rz);
            spawnBarrel(cx, 0, rz + 7, true);
            addSpot(cx, 0, rz - 8, 'heavy');
          }
        } else if (def.id === 6) {
          // 07. CQB KILLHOUSE (NW): Tight SWAT Breaching Maze with Destructible Plywood Walls & Observer Catwalk!
          for (let r = 0; r < zRepeats; r++) {
            const rz = z0 + roomD * ((r + 0.5) / zRepeats);
            // Grid of SWAT Killhouse Rooms (mix of solid concrete & DESTRUCTIBLE plywood breach walls!)
            [-46, -16, 16, 46].forEach((ox, ki) => {
              const kx = cx + ox;
              addCoverOBB(kx, rz - 10, 14, 3.1, 0.45, 0, MAT.plywood, 'wood', 'r7_ply', { destructible: true, hp: 45 });
              addCoverOBB(kx, rz + 10, 14, 3.1, 0.45, 0, MAT.concrete, 'concrete', 'r7_wall');
              addCoverOBB(kx - 7, rz, 0.45, 3.1, 14, 0, ki % 2 === 0 ? MAT.plywood : MAT.concrete, ki % 2 === 0 ? 'wood' : 'concrete', 'r7_side', ki % 2 === 0 ? { destructible: true, hp: 45 } : {});
              spawnCrate(kx + 2, 0, rz);
              spawnBarrel(kx - 2, 0, rz + 4, ki % 2 === 1);
              addSpot(kx, 0, rz, ki % 2 === 0 ? 'rusher' : 'assault');
            });
            // Overhead SWAT Observer Catwalk (y = 4.2m) overlooking the entire Killhouse!
            addFloorSlab(cx, rz, 108, 3.6, 4.2, 0.28, MAT.steelDeck, true);
            addStairRamp(cx - 58, rz, 3.0, 9.5, 0, 4.2, '+x');
            addSpot(cx, 4.2, rz, 'sniper');
          }
        } else {
          // 08. COMMAND HELIPAD (NE): Giant Painted H Helipad, Radial Blast Walls, Twin 4.6m Control Towers & Barrels!
          // Giant Painted H Helipad Stencil in Center
          const hRing = new THREE.Mesh(new THREE.RingGeometry(15.5, 17.0, 48), MAT.heliLine);
          hRing.rotation.x = -Math.PI / 2; hRing.position.set(cx, 0.04, cz); arenaGroup.add(hRing);
          const hL = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 16), MAT.heliLine); hL.rotation.x = -Math.PI / 2; hL.position.set(cx - 5.5, 0.04, cz); arenaGroup.add(hL);
          const hR = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 16), MAT.heliLine); hR.rotation.x = -Math.PI / 2; hR.position.set(cx + 5.5, 0.04, cz); arenaGroup.add(hR);
          const hM = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.2), MAT.heliLine); hM.rotation.x = -Math.PI / 2; hM.position.set(cx, 0.04, cz); arenaGroup.add(hM);

          // Radial Concrete Blast Deflectors around Helipad
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const bx = cx + Math.cos(a) * 26, bz = cz + Math.sin(a) * 26;
            addCoverOBB(bx, bz, 9.5, 1.85, 1.3, -a + Math.PI * 0.5, MAT.concrete, 'concrete', 'r8_blast');
            spawnBarrel(bx + Math.cos(a) * 3.5, 0, bz + Math.sin(a) * 3.5, k % 2 === 0);
            addSpot(bx - Math.cos(a) * 4, 0, bz - Math.sin(a) * 4, k % 2 === 0 ? 'heavy' : 'assault');
          }
          // Twin 2-Story Command Control Towers (y = 4.6m) with Ramps & Breakable Glass!
          for (let r = 0; r < zRepeats; r++) {
            const rz = z0 + roomD * ((r + 0.5) / zRepeats);
            [-50, 50].forEach(ox => {
              const tx = cx + ox;
              addFloorSlab(tx, rz, 14, 14, 4.6, 0.34, MAT.steelDeck, true);
              addCoverOBB(tx, rz - 7, 14, 1.25, 0.5, 0, MAT.concrete, 'concrete', 'r8_para', { baseY: 4.6 });
              addCoverOBB(tx, rz + 7, 14, 1.25, 0.5, 0, MAT.concrete, 'concrete', 'r8_para', { baseY: 4.6 });
              addBreakableGlass(tx + (ox < 0 ? 7 : -7), rz, 0.14, 2.4, 10, 4.6);
              addStairRamp(tx, rz + 12.2, 3.4, 10.6, 0, 4.6, '-z');
              spawnCrate(tx, 0, rz); spawnCrate(tx + 1.2, 0, rz);
              addSpot(tx, 4.6, rz, 'sniper');
            });
          }
        }
      });

      return { coverCount: coverBoxes.length, roomCount: roomsMeta.length };
    }

    function getRoomAt(x, z) {
      for (let i = 0; i < roomsMeta.length; i++) {
        const r = roomsMeta[i];
        if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r;
      }
      return roomsMeta[0] || { code: '01', name: '컨테이너 야드' };
    }

    function getFloorHeightAt(x, z, currentFootY = 0) {
      let bestY = 0;
      for (let i = 0; i < walkableSurfaces.length; i++) {
        const s = walkableSurfaces[i];
        const dx = x - s.cx, dz = z - s.cz;
        const lx = dx * s.cos - dz * s.sin;
        const lz = dx * s.sin + dz * s.cos;
        if (Math.abs(lx) <= s.hx && Math.abs(lz) <= s.hz) {
          let sy = s.yHigh;
          if (s.isRamp) {
            let t = 0;
            if (s.rampDir === '+z') t = (lz + s.hz) / (s.hz * 2);
            else if (s.rampDir === '+x') t = (lx + s.hx) / (s.hx * 2);
            else if (s.rampDir === '-x') t = (s.hx - lx) / (s.hx * 2);
            else t = (s.hz - lz) / (s.hz * 2);
            t = Math.max(0, Math.min(1, t));
            sy = s.yLow + (s.yHigh - s.yLow) * t;
          }
          if (sy <= currentFootY + 0.58 && sy > bestY) bestY = sy;
        }
      }
      return { y: bestY, onJumpLip: false };
    }

    function getCeilingHeightAt(x, z, currentFootY = 0) {
      let lowestCeil = Infinity;
      for (let i = 0; i < ceilingSlabs.length; i++) {
        const c = ceilingSlabs[i];
        if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
          if (c.bottomY > currentFootY + 0.45 && c.bottomY < lowestCeil) lowestCeil = c.bottomY;
        }
      }
      return lowestCeil;
    }

    function resolveCircleCollision(pos, radius, isCar = false, speed = 0, impulseVel = null, eyeHeight = 1.72) {
      let hitWall = false;
      const footY = isCar ? (pos.y || 0) : Math.max(0, (pos.y || eyeHeight) - eyeHeight);
      const headY = isCar ? (footY + 1.8) : (footY + Math.max(0.92, eyeHeight + 0.08));
      const maxX = halfW - 1.2, maxZ = halfL - 1.2;

      for (let iter = 0; iter < 3; iter++) {
        if (pos.x < -maxX) { pos.x = -maxX; hitWall = true; }
        else if (pos.x > maxX) { pos.x = maxX; hitWall = true; }
        if (pos.z < -maxZ) { pos.z = -maxZ; hitWall = true; }
        else if (pos.z > maxZ) { pos.z = maxZ; hitWall = true; }

        let movedThisIter = false;
        for (let i = 0; i < coverBoxes.length; i++) {
          const b = coverBoxes[i];
          if (b.broken) continue;
          if (footY >= b.topY - 0.12) continue;
          if (headY <= b.baseY + 0.08) continue;

          const dx = pos.x - b.cx, dz = pos.z - b.cz;
          const lx = dx * b.cos - dz * b.sin;
          const lz = dx * b.sin + dz * b.cos;
          const nearX = Math.max(-b.hx, Math.min(lx, b.hx));
          const nearZ = Math.max(-b.hz, Math.min(lz, b.hz));
          const ox = lx - nearX, oz = lz - nearZ;
          const dSq = ox * ox + oz * oz;

          if (dSq < radius * radius) {
            hitWall = true;
            movedThisIter = true;
            let pushLX = 0, pushLZ = 0;
            if (dSq > 1e-6) {
              const d = Math.sqrt(dSq);
              const push = radius - d;
              pushLX = (ox / d) * push; pushLZ = (oz / d) * push;
            } else {
              const dl = Math.abs(lx + b.hx), dr = Math.abs(b.hx - lx);
              const dt = Math.abs(lz + b.hz), db = Math.abs(b.hz - lz);
              const m = Math.min(dl, dr, dt, db);
              if (m === dl) pushLX = -(b.hx + radius + lx);
              else if (m === dr) pushLX = (b.hx + radius - lx);
              else if (m === dt) pushLZ = -(b.hz + radius + lz);
              else pushLZ = (b.hz + radius - lz);
            }
            const pLen = Math.hypot(pushLX, pushLZ);
            if (pLen > radius * 1.35) {
              const sc = (radius * 1.35) / pLen;
              pushLX *= sc; pushLZ *= sc;
            }
            pos.x += pushLX * b.cos + pushLZ * b.sin;
            pos.z += -pushLX * b.sin + pushLZ * b.cos;
          }
        }
        if (!movedThisIter) break;
      }
      return { hitWall, smashedCrate: false };
    }

    function moveCircleWithCollision(pos, dx, dz, radius = 0.48, eyeHeight = 1.72) {
      const dist = Math.hypot(dx, dz);
      if (dist < 1e-6) return resolveCircleCollision(pos, radius, false, 0, null, eyeHeight);
      const steps = Math.max(1, Math.ceil(dist / 0.18));
      const sx = dx / steps, sz = dz / steps;
      let hitWall = false;
      for (let s = 0; s < steps; s++) {
        pos.x += sx; pos.z += sz;
        if (resolveCircleCollision(pos, radius, false, 0, null, eyeHeight).hitWall) hitWall = true;
      }
      return { hitWall };
    }

    function damageCoverMesh(mesh, dmg, hitPoint, hitDir = null) {
      const box = mesh && mesh.userData ? mesh.userData.coverBox : null;
      if (!box || !box.destructible || box.broken) return { destroyed: false, isGlass: false };
      box.hp -= dmg;
      if (box.hp <= 0) {
        shatterCoverBox(box, hitPoint, hitDir ? hitDir.clone().multiplyScalar(8.5) : null);
        return { destroyed: true, isGlass: !!box.isGlass };
      }
      return { destroyed: false, isGlass: !!box.isGlass };
    }

    function updateArena(dt) {
      const safeDt = Math.min(0.05, dt || 0.016);
      for (let i = debrisPlanks.length - 1; i >= 0; i--) {
        const dp = debrisPlanks[i];
        dp.life -= safeDt;
        dp.vel.y -= 20 * safeDt;
        dp.mesh.position.addScaledVector(dp.vel, safeDt);
        if (dp.mesh.position.y < 0.08) { dp.mesh.position.y = 0.08; dp.vel.y *= -0.38; dp.vel.x *= 0.6; dp.vel.z *= 0.6; }
        dp.mesh.rotation.x += dp.rotVel.x * safeDt;
        dp.mesh.rotation.y += dp.rotVel.y * safeDt;
        dp.mesh.rotation.z += dp.rotVel.z * safeDt;
        if (dp.life <= 0) {
          if (arenaRootRef) arenaRootRef.remove(dp.mesh);
          debrisPlanks.splice(i, 1);
        }
      }
    }

    return {
      isSector8: true,
      get ARENA_RADIUS() { return Math.hypot(halfW, halfL); },
      get MAP_WIDTH() { return MAP_WIDTH; },
      get MAP_LENGTH() { return mapLength; },
      getBounds: () => ({ minX: -halfW, maxX: halfW, minZ: -halfL, maxZ: halfL, width: MAP_WIDTH, length: mapLength }),
      setLength,
      getEnemyTargetCount,
      getRooms: () => roomsMeta,
      getRoomAt,
      getSpawnSpots: () => spawnSpots,
      getPlayerSpawn: () => ({ x: -125, y: 0, z: halfL - 16, heading: Math.PI }),
      buildArena,
      updateArena,
      // Sector-8 is Pure All-Elimination (no shrinking storm wall!)
      resetBlueZone: () => {},
      updateBlueZone: () => ({ outside: false, radius: 9999, targetRadius: 9999, shrinking: false, timer: 0, phase: 1, maxShrunk: false, disabled: true }),
      getBlueZone: () => ({ radius: 9999, dps: 0, disabled: true }),
      getFloorHeightAt,
      getCeilingHeightAt,
      checkJumpPadAt: () => null,
      getJumpPads: () => jumpPads,
      resolveCircleCollision,
      moveCircleWithCollision,
      damageCoverMesh,
      getCoverBoxes: () => coverBoxes,
      getRaycastMeshes: () => coverMeshes.filter(m => m.visible !== false)
    };
  }

  window.ApexSector8 = { createSector8System };
})();
