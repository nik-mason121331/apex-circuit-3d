/* =========================================================================
   APEX CIRCUIT 3D — VERTICAL CIRCULAR TACTICAL ARENA (R = 220m)
   Full Wet-After-Rain PBR Asphalt (Normal + Roughness + Car Light Refl),
   GLSL Coastal Ocean & Lit Metro Skyline outside 220m Security Fence,
   2 Elevated 2nd-Floor Sniper Towers w/ Walkable Ramps, 4 Car Jump Ramps,
   Angled OBB Tactical Cover, Tire Stacks & Destructible Wooden Crates!
   ========================================================================= */
(() => {
  'use strict';

  function createArenaSystem() {
    const ARENA_RADIUS = 220;
    const PLAYER_MAX_R = 215.5;
    const CAR_MAX_R    = 212.0;

    function mulberry32(a) {
      return function () {
        let t = (a += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function makeConcreteTex(seed, baseRgb, dirty = true) {
      const W = 512, H = 512;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      const rng = mulberry32(seed);
      ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 6200; i++) {
        const x = rng() * W, y = rng() * H, sz = 1 + rng() * 3.5;
        const v = (rng() - 0.5) * 44;
        ctx.fillStyle = `rgba(${Math.max(0, Math.min(255, baseRgb[0] + v))},${Math.max(0, Math.min(255, baseRgb[1] + v))},${Math.max(0, Math.min(255, baseRgb[2] + v))},0.35)`;
        ctx.fillRect(x, y, sz, sz);
      }
      if (dirty) {
        for (let s = 0; s < 18; s++) {
          const sx = rng() * W, sw = 4 + rng() * 22;
          const grad = ctx.createLinearGradient(sx, 0, sx, H);
          grad.addColorStop(0, 'rgba(20,22,26,0.24)');
          grad.addColorStop(1, 'rgba(20,22,26,0.0)');
          ctx.fillStyle = grad;
          ctx.fillRect(sx, 0, sw, H * (0.3 + rng() * 0.7));
        }
        ctx.strokeStyle = 'rgba(20,22,26,0.28)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 256); ctx.lineTo(512, 256); ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeContainerTex(baseHex, darkHex, label) {
      const W = 512, H = 256;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      const rng = mulberry32(label.charCodeAt(0) * 997);
      ctx.fillStyle = baseHex; ctx.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x, 0, 5, H);
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 5, 0, 4, H);
      }
      for (let i = 0; i < 260; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(92,42,18,0.44)' : 'rgba(20,22,26,0.26)';
        ctx.fillRect(rng() * W, H - 58 + rng() * 58, 6 + rng() * 24, 3 + rng() * 14);
      }
      ctx.strokeStyle = darkHex; ctx.lineWidth = 14; ctx.strokeRect(7, 7, W - 14, H - 14);
      ctx.fillStyle = 'rgba(245,245,240,0.82)';
      ctx.font = 'bold 34px monospace'; ctx.fillText(label, 32, 74);
      ctx.font = 'bold 16px monospace'; ctx.fillText('MAX GROSS 30,480 KG · TARE 2,280 KG', 32, 102);
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeCrateTex() {
      const W = 256, H = 256;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#7c5a36'; ctx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 32) {
        ctx.fillStyle = y % 64 === 0 ? '#6e4e2e' : '#85623d'; ctx.fillRect(0, y, W, 30);
        ctx.fillStyle = '#3d2814'; ctx.fillRect(0, y + 30, W, 2);
      }
      ctx.strokeStyle = '#5a3d20'; ctx.lineWidth = 22; ctx.strokeRect(11, 11, W - 22, H - 22);
      ctx.beginPath(); ctx.moveTo(22, 22); ctx.lineTo(W - 22, H - 22); ctx.stroke();
      ctx.fillStyle = 'rgba(22,20,18,0.68)'; ctx.font = 'bold 20px monospace';
      ctx.fillText('ORDNANCE', 62, 62); ctx.fillText('BREAKABLE', 60, 212);
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeSandbagTex() {
      const W = 256, H = 128;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#9c8b6d'; ctx.fillRect(0, 0, W, H);
      const rng = mulberry32(4421);
      for (let y = 0; y < H; y += 4) { ctx.fillStyle = 'rgba(65,52,35,0.18)'; ctx.fillRect(0, y, W, 1); }
      for (let x = 0; x < W; x += 4) { ctx.fillStyle = 'rgba(255,245,220,0.10)'; ctx.fillRect(x, 0, 1, H); }
      ctx.strokeStyle = 'rgba(42,33,22,0.55)'; ctx.lineWidth = 4;
      for (let row = 0; row < 4; row++) {
        const y = row * 32;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        for (let x = (row % 2) * 32; x < W; x += 64) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke(); }
      }
      for (let i = 0; i < 500; i++) { ctx.fillStyle = 'rgba(40,32,20,0.14)'; ctx.fillRect(rng() * W, rng() * H, 2, 2); }
      const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeChainlinkTex() {
      const W = 128, H = 128;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3.2;
      for (let i = -H; i < W + H; i += 22) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i + H, 0); ctx.lineTo(i, H); ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(140, 4); tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    function makeRampStripeTex() {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#333840'; ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#eab308';
      for (let i = -256; i < 512; i += 48) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 24, 0); ctx.lineTo(i - 20, 256); ctx.lineTo(i - 44, 256); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(40,44,52,0.72)'; ctx.fillRect(28, 0, 200, 256);
      ctx.fillStyle = '#facc15';
      for (let y = 32; y < 240; y += 64) {
        ctx.beginPath(); ctx.moveTo(128, y); ctx.lineTo(174, y + 34); ctx.lineTo(154, y + 34); ctx.lineTo(128, y + 16); ctx.lineTo(102, y + 34); ctx.lineTo(82, y + 34); ctx.closePath(); ctx.fill();
      }
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    // GTA6-GRADE MATTE PHOTOREALISTIC COARSE-AGGREGATE TARMAC + BOARD CONCRETE + CORRUGATED STEEL PBR!
    const tacAsphalt = window.ApexFX.createTacticalAsphaltSuite(16);
    tacAsphalt.map.repeat.set(38, 38);
    tacAsphalt.normalMap.repeat.set(38, 38);
    tacAsphalt.roughnessMap.repeat.set(38, 38);
    const tarmacMat = new THREE.MeshStandardMaterial({
      map: tacAsphalt.map,
      normalMap: tacAsphalt.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: tacAsphalt.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.62
    });
    const wetArenaUniforms = window.ApexFX.enhanceTacticalGroundMaterial(tarmacMat);
    const waterObj = window.ApexFX.createPhotorealWaterMaterial();
    const skylineSuites = window.ApexFX.createBuildingFacadeSuites(8);
    const skylineMats = skylineSuites.slice(0, 4).map(s => new THREE.MeshStandardMaterial({
      map: s.map, emissive: 0xffe4b8, emissiveMap: s.emissiveMap, emissiveIntensity: 0.65,
      roughnessMap: s.roughnessMap, roughness: 0.82, metalness: 0.24, envMapIntensity: 1.2
    }));

    const boardConc = window.ApexFX.createBoardConcreteSuite(16);
    const cRed   = window.ApexFX.createCorrugatedSteelSuite('#7e2622', '#522214', 'VICE-01', 16);
    const cBlue  = window.ApexFX.createCorrugatedSteelSuite('#1f456b', '#522818', 'PORT-04', 16);
    const cOlive = window.ApexFX.createCorrugatedSteelSuite('#3a4833', '#522a16', 'MIL-09', 16);
    const cRust  = window.ApexFX.createCorrugatedSteelSuite('#6c3e26', '#4a2112', 'APEX-77', 16);

    const MAT = {
      tarmac: tarmacMat,
      concrete: new THREE.MeshStandardMaterial({ map: boardConc.map, normalMap: boardConc.normalMap, normalScale: new THREE.Vector2(1.15, 1.15), roughnessMap: boardConc.roughnessMap, roughness: 1.0, metalness: 0.04 }),
      steelDeck: new THREE.MeshStandardMaterial({ map: makeConcreteTex(312, [74, 80, 90], true), roughness: 0.72, metalness: 0.45 }),
      rampMat: new THREE.MeshStandardMaterial({ map: makeRampStripeTex(), roughness: 0.74, metalness: 0.22 }),
      containerRed:   new THREE.MeshStandardMaterial({ map: cRed.map,   normalMap: cRed.normalMap,   normalScale: new THREE.Vector2(1.4, 1.4), roughnessMap: cRed.roughnessMap,   roughness: 0.92, metalness: 0.42, envMapIntensity: 0.9 }),
      containerBlue:  new THREE.MeshStandardMaterial({ map: cBlue.map,  normalMap: cBlue.normalMap,  normalScale: new THREE.Vector2(1.4, 1.4), roughnessMap: cBlue.roughnessMap,  roughness: 0.92, metalness: 0.42, envMapIntensity: 0.9 }),
      containerOlive: new THREE.MeshStandardMaterial({ map: cOlive.map, normalMap: cOlive.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), roughnessMap: cOlive.roughnessMap, roughness: 0.92, metalness: 0.38, envMapIntensity: 0.85 }),
      containerRust:  new THREE.MeshStandardMaterial({ map: cRust.map,  normalMap: cRust.normalMap,  normalScale: new THREE.Vector2(1.4, 1.4), roughnessMap: cRust.roughnessMap,  roughness: 0.95, metalness: 0.34, envMapIntensity: 0.8 }),
      crate:   new THREE.MeshStandardMaterial({ map: makeCrateTex(), roughness: 0.86, metalness: 0.03 }),
      sandbag: new THREE.MeshStandardMaterial({ map: makeSandbagTex(), roughness: 0.94, metalness: 0.02 }),
      tire:    new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.94, metalness: 0.04 }),
      fencePost: new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.38, envMapIntensity: 1.1 }),
      fenceMesh: new THREE.MeshStandardMaterial({
        map: makeChainlinkTex(), transparent: true, alphaTest: 0.25,
        side: THREE.DoubleSide, metalness: 0.72, roughness: 0.42
      }),
      wreckBody:  new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.58, metalness: 0.48, envMapIntensity: 1.0 }),
      wreckGlass: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.14, metalness: 0.82, envMapIntensity: 1.4 }),
      floodGlow:  new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffd584, emissiveIntensity: 2.8 }),
      ocean: waterObj.material
    };

    // BATTLE ROYALE SHRINKING BLUE ZONE (자기장) STATE & 3D FORCEFIELD WALL!
    const ZONE_PHASES = [
      { wait: 18, shrink: 22, targetR: 145, dps: 4 },
      { wait: 16, shrink: 20, targetR:  92, dps: 7 },
      { wait: 14, shrink: 18, targetR:  52, dps: 11 },
      { wait: 12, shrink: 18, targetR:  24, dps: 16 }
    ];
    const blueZone = {
      radius: 212,
      targetRadius: 212,
      startRadius: 212,
      phase: 0,
      shrinking: false,
      timer: ZONE_PHASES[0].wait,
      dps: 4,
      tickAcc: 0,
      wallMesh: null,
      ringMesh: null
    };

    /* -----------------------------------------------------------------------
       2. OBB COVER, ELEVATED SURFACES/RAMPS & DESTRUCTIBLE DEBRIS REGISTRY
       ----------------------------------------------------------------------- */
    const coverBoxes = [];     // Oriented Box: { cx, cz, hx, hz, cos, sin, baseY, topY, label, matType, destructible, hp, maxHp, broken, respawnTimer, mesh }
    const walkableSurfaces = []; // Elevated decks & ramps: { cx, cz, hx, hz, cos, sin, yLow, yHigh, isRamp, isJumpRamp }
    const coverMeshes = [];    // Raycast targets (tarmac + walls + cover + towers)
    const debrisPlanks = [];   // Flying 3D wooden planks when destructible crates shatter!
    const jumpPads = [];       // On-foot aerial launch pads: { x, z, radius, launchVy, ringMesh, holoMesh }
    let floorMesh = null;
    let arenaRootRef = null;

    const plankGeo = new THREE.BoxGeometry(0.95, 0.14, 0.28);
    const plankMat = new THREE.MeshStandardMaterial({ color: 0x7c5a36, roughness: 0.88 });

    function shatterCoverBox(box, impactPos, impulseVel) {
      if (box.broken) return;
      box.broken = true;
      box.respawnTimer = 26.0;
      if (box.mesh) box.mesh.visible = false;

      if (!arenaRootRef) return;
      for (let i = 0; i < 10; i++) {
        const pm = new THREE.Mesh(plankGeo, plankMat);
        pm.position.set(box.cx + (Math.random() - 0.5) * 1.4, box.baseY + 0.4 + Math.random() * 1.0, box.cz + (Math.random() - 0.5) * 1.4);
        const ang = Math.random() * Math.PI * 2;
        const spd = 4.5 + Math.random() * 8.5;
        const vel = new THREE.Vector3(Math.cos(ang) * spd, 4.5 + Math.random() * 7.5, Math.sin(ang) * spd);
        if (impulseVel) vel.addScaledVector(impulseVel, 0.35);
        arenaRootRef.add(pm);
        debrisPlanks.push({
          mesh: pm, vel,
          rotVel: new THREE.Vector3(8 + Math.random() * 10, 6 + Math.random() * 10, 8 + Math.random() * 10),
          life: 1.8 + Math.random() * 0.6
        });
      }
    }

    function buildArena({ arenaGroup }) {
      while (arenaGroup.children.length) arenaGroup.remove(arenaGroup.children[0]);
      arenaRootRef = arenaGroup;
      coverBoxes.length = 0;
      walkableSurfaces.length = 0;
      coverMeshes.length = 0;
      debrisPlanks.length = 0;
      jumpPads.length = 0;

      // 1) Circular Wet-After-Rain PBR Asphalt Floor
      const floorGeo = new THREE.CircleGeometry(ARENA_RADIUS + 2, 72);
      floorGeo.rotateX(-Math.PI / 2);
      floorMesh = new THREE.Mesh(floorGeo, MAT.tarmac);
      floorMesh.position.y = 0.0;
      floorMesh.receiveShadow = true;
      floorMesh.userData.surfaceMat = 'tarmac';
      arenaGroup.add(floorMesh);
      coverMeshes.push(floorMesh);

      // Subtle weathered combat-zone tarmac lane stencil (weathered, not gym-bright)
      const laneMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.24, depthWrite: false });
      const ring1 = new THREE.RingGeometry(132, 132.7, 72); ring1.rotateX(-Math.PI / 2);
      const rMesh = new THREE.Mesh(ring1, laneMat); rMesh.position.y = 0.03; arenaGroup.add(rMesh);

      // Animated GLSL Coastal Ocean surrounding the 220m Compound Island!
      const outGeo = new THREE.RingGeometry(ARENA_RADIUS + 1.5, 3200, 72, 16);
      outGeo.rotateX(-Math.PI / 2);
      const outMesh = new THREE.Mesh(outGeo, MAT.ocean);
      outMesh.position.y = -0.18;
      arenaGroup.add(outMesh);

      // 2) Continuous Perimeter Security Fence + Concrete Blast Wall + 12 Stadium Floodlights
      const wallGeo = new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS, 1.8, 72, 1, true);
      const wallMesh = new THREE.Mesh(wallGeo, MAT.concrete);
      wallMesh.position.y = 0.9; wallMesh.material.side = THREE.DoubleSide;
      wallMesh.userData.surfaceMat = 'concrete';
      arenaGroup.add(wallMesh); coverMeshes.push(wallMesh);

      const fenceGeo = new THREE.CylinderGeometry(ARENA_RADIUS - 0.15, ARENA_RADIUS - 0.15, 7.2, 72, 1, true);
      const fenceMesh = new THREE.Mesh(fenceGeo, MAT.fenceMesh);
      fenceMesh.position.y = 5.4; fenceMesh.userData.surfaceMat = 'metal';
      arenaGroup.add(fenceMesh);

      const postGeo = new THREE.CylinderGeometry(0.18, 0.22, 9.2, 6);
      const postInst = new THREE.InstancedMesh(postGeo, MAT.fencePost, 72);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * (ARENA_RADIUS - 0.2), 4.6, Math.sin(a) * (ARENA_RADIUS - 0.2));
        dummy.rotation.set(0, -a, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        postInst.setMatrixAt(i, dummy.matrix);
      }
      postInst.instanceMatrix.needsUpdate = true; arenaGroup.add(postInst);

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const tower = new THREE.Group();
        tower.position.set(Math.cos(a) * (ARENA_RADIUS + 3.5), 0, Math.sin(a) * (ARENA_RADIUS + 3.5));
        tower.rotation.y = -a + Math.PI / 2;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 28, 8), MAT.fencePost); mast.position.y = 14;
        const head = new THREE.Mesh(new THREE.BoxGeometry(7.5, 2.2, 1.4), MAT.fencePost); head.position.set(0, 28.2, 0);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.5, 0.4), MAT.floodGlow); lamp.position.set(0, 28.0, 0.8);
        tower.add(mast, head, lamp); arenaGroup.add(tower);
      }

      // 3) Helper: Oriented Box Cover (supports ANY yaw angle + destructible crates + elevated cover!)
      function addCoverOBB(cx, cz, w, h, d, yaw, mat, surfaceMat, label, opts = {}) {
        const baseY = opts.baseY || 0;
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(cx, baseY + h * 0.5, cz);
        m.rotation.y = yaw;
        m.castShadow = true; m.receiveShadow = true;
        m.userData.surfaceMat = surfaceMat;
        arenaGroup.add(m);
        coverMeshes.push(m);

        const box = {
          cx, cz, hx: w * 0.5, hz: d * 0.5,
          cos: Math.cos(-yaw), sin: Math.sin(-yaw),
          yaw, baseY, topY: baseY + h,
          label, matType: surfaceMat,
          destructible: !!opts.destructible,
          hp: opts.hp || 45, maxHp: opts.hp || 45,
          broken: false, respawnTimer: 0,
          mesh: m
        };
        m.userData.coverBox = box;
        coverBoxes.push(box);
        return box;
      }

      // 4) TWO ELEVATED 2ND-FLOOR SNIPER WATCHTOWERS (y = 4.6m) WITH WALKABLE RAMPS!
      function buildSniperTower(tx, tz, yaw) {
        const deckY = 4.6, deckW = 11.0, deckD = 11.0;
        const grp = new THREE.Group();
        grp.position.set(tx, 0, tz); grp.rotation.y = yaw;
        // 4 Heavy Concrete Support Pillars
        [[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]].forEach(([px, pz]) => {
          const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, deckY, 1.1), MAT.concrete);
          p.position.set(px, deckY * 0.5, pz); p.castShadow = true; p.receiveShadow = true;
          p.userData.surfaceMat = 'concrete'; grp.add(p); coverMeshes.push(p);
        });
        // 2nd-Floor Steel/Concrete Deck
        const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.45, deckD), MAT.steelDeck);
        deck.position.set(0, deckY - 0.225, 0); deck.castShadow = true; deck.receiveShadow = true;
        deck.userData.surfaceMat = 'concrete'; grp.add(deck); coverMeshes.push(deck);

        // Waist-High Crouch Parapet Cover Walls on 3 sides (open on +Z ramp entrance!)
        const pN = new THREE.Mesh(new THREE.BoxGeometry(deckW, 1.25, 0.55), MAT.concrete);
        pN.position.set(0, deckY + 0.625, -deckD * 0.5 + 0.28); pN.userData.surfaceMat = 'concrete'; grp.add(pN); coverMeshes.push(pN);
        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.25, deckD), MAT.concrete);
        pL.position.set(-deckW * 0.5 + 0.28, deckY + 0.625, 0); pL.userData.surfaceMat = 'concrete'; grp.add(pL); coverMeshes.push(pL);
        const pR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.25, deckD), MAT.concrete);
        pR.position.set( deckW * 0.5 - 0.28, deckY + 0.625, 0); pR.userData.surfaceMat = 'concrete'; grp.add(pR); coverMeshes.push(pR);

        // Walkable Inclined Concrete Access Ramp on +Z side (length 14m, width 4.2m)
        const rampLen = 14.0, rampW = 4.2;
        const slopeAng = Math.atan2(deckY, rampLen);
        const hyp = Math.hypot(rampLen, deckY);
        const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.35, hyp), MAT.concrete);
        rampMesh.position.set(0, deckY * 0.5 - 0.1, deckD * 0.5 + rampLen * 0.5);
        rampMesh.rotation.x = slopeAng;
        rampMesh.castShadow = true; rampMesh.receiveShadow = true;
        rampMesh.userData.surfaceMat = 'concrete';
        grp.add(rampMesh); coverMeshes.push(rampMesh);
        arenaGroup.add(grp);

        // Register walkable deck + ramp in world coordinates!
        const c = Math.cos(-yaw), s = Math.sin(-yaw);
        walkableSurfaces.push({ cx: tx, cz: tz, hx: deckW * 0.5, hz: deckD * 0.5, cos: c, sin: s, yLow: deckY, yHigh: deckY, isRamp: false });
        const rampDist = deckD * 0.5 + rampLen * 0.5;
        const rcx = tx + Math.sin(yaw) * rampDist;
        const rcz = tz + Math.cos(yaw) * rampDist;
        // Local +z goes from -rampLen/2 (top at deckY) to +rampLen/2 (bottom at 0)
        walkableSurfaces.push({ cx: rcx, cz: rcz, hx: rampW * 0.5 + 0.3, hz: rampLen * 0.5 + 0.4, cos: c, sin: s, yLow: 0, yHigh: deckY, isRamp: true, isJumpRamp: false });

        // Collide with tower pillars on ground level (y < 4.0)
        const pillarOffs = [[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]];
        pillarOffs.forEach(([px, pz]) => {
          const wx = tx + px * Math.cos(yaw) + pz * Math.sin(yaw);
          const wz = tz - px * Math.sin(yaw) + pz * Math.cos(yaw);
          coverBoxes.push({ cx: wx, cz: wz, hx: 0.65, hz: 0.65, cos: c, sin: s, yaw, baseY: 0, topY: deckY, label: 'pillar', matType: 'concrete', destructible: false, broken: false });
        });
      }
      buildSniperTower( 72, 0, -Math.PI / 2); // East Sniper Watchtower
      buildSniperTower(-72, 0,  Math.PI / 2); // West Sniper Watchtower

      // 5) FOUR VEHICLE STUNT JUMP RAMPS AROUND WIDE HIGH-SPEED OUTER RING (R = 166m — completely clear for 220km/h drifting!)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const rx = Math.cos(a) * 166, rz = Math.sin(a) * 166;
        const yaw = -a;
        const rW = 10.0, rLen = 15.0, rH = 3.5;
        const hyp = Math.hypot(rLen, rH);
        const ang = Math.atan2(rH, rLen);
        const rGrp = new THREE.Group();
        rGrp.position.set(rx, 0, rz); rGrp.rotation.y = yaw;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(rW, 0.36, hyp), MAT.rampMat);
        deck.position.set(0, rH * 0.5 - 0.12, 0); deck.rotation.x = ang;
        deck.castShadow = true; deck.receiveShadow = true;
        deck.userData.surfaceMat = 'metal';
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(rW, rH, 0.5), MAT.concrete);
        backWall.position.set(0, rH * 0.5, -rLen * 0.5);
        rGrp.add(deck, backWall); arenaGroup.add(rGrp);
        coverMeshes.push(deck);
        walkableSurfaces.push({
          cx: rx, cz: rz, hx: rW * 0.5 + 0.5, hz: rLen * 0.5 + 0.5,
          cos: Math.cos(-yaw), sin: Math.sin(-yaw),
          yLow: 0, yHigh: rH, isRamp: true, isJumpRamp: true
        });
      }

      // 6) COMPACT ACTION-PACKED INNER COMBAT CORE (R = 20..96m) + OPEN HIGH-SPEED OUTER RING (R = 115..210m)!
      const centerBarriers = [
        [ 20,  15, 10.5, 2.8, 1.3,  0.32], [-20, -15, 10.5, 2.8, 1.3,  0.32],
        [ 22, -20,  9.0, 1.35, 1.1, -0.45], [-22,  20,  9.0, 1.35, 1.1, -0.45],
        [  0,  32, 10.5, 1.35, 1.1,  0.08], [  0, -32, 10.5, 1.35, 1.1, -0.06]
      ];
      centerBarriers.forEach(([x, z, w, h, d, yaw]) => addCoverOBB(x, z, w, h, d, yaw, MAT.concrete, 'concrete', 'barrier'));

      // 8 Angled Shipping Containers inside the Tactical Core (leaves outer driving highway 100% open!)
      const containers = [
        { x:  42, z:  42, yaw:  0.42, mat: MAT.containerRed },
        { x: -42, z:  42, yaw: -0.38, mat: MAT.containerBlue },
        { x:  42, z: -42, yaw: -0.44, mat: MAT.containerOlive },
        { x: -42, z: -42, yaw:  0.36, mat: MAT.containerRust },
        { x:  22, z:  78, yaw:  1.42, mat: MAT.containerBlue },
        { x: -24, z:  78, yaw:  1.72, mat: MAT.containerRed },
        { x:  24, z: -78, yaw: -1.45, mat: MAT.containerOlive },
        { x: -22, z: -78, yaw: -1.68, mat: MAT.containerRust }
      ];
      containers.forEach(c => {
        addCoverOBB(c.x, c.z, 12.2, 3.1, 2.8, c.yaw, c.mat, 'metal', 'container');
        const ox = c.x + Math.cos(c.yaw) * 7.6;
        const oz = c.z - Math.sin(c.yaw) * 7.6;
        addCoverOBB(ox, oz, 1.9, 1.5, 1.9, c.yaw + 0.18, MAT.crate, 'wood', 'crate', { destructible: true, hp: 38 });
        addCoverOBB(ox + 2.1, oz + 0.6, 1.7, 1.35, 1.7, c.yaw - 0.22, MAT.crate, 'wood', 'crate', { destructible: true, hp: 38 });
      });

      // Angled Sandbag Bunkers & Tire Stacks around Inner Ring (R = 50..92m)
      const tireGeo = new THREE.TorusGeometry(0.55, 0.24, 8, 14); tireGeo.rotateX(Math.PI / 2);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.28;
        const r = (i % 2 === 0) ? 50 : 90;
        const sx = Math.cos(a) * r, sz = Math.sin(a) * r;
        addCoverOBB(sx, sz, 6.2, 1.28, 1.45, -a + Math.PI / 2, MAT.sandbag, 'concrete', 'sandbag');
        const tx = sx + Math.cos(a + 0.08) * 4.4, tz = sz + Math.sin(a + 0.08) * 4.4;
        for (let ty = 0; ty < 3; ty++) {
          const tm = new THREE.Mesh(tireGeo, MAT.tire);
          tm.position.set(tx + (ty === 2 ? 0.15 : 0), 0.24 + ty * 0.44, tz);
          arenaGroup.add(tm);
        }
      }

      // 4 Glowing Cyan Aerial Launch Jump Pads around the Combat Core (R = 36m — step on to launch 15m into aerial Bullet-Time!)
      const jpBaseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 });
      const jpGlowMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
      const jpHoloMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const jx = Math.cos(a) * 36, jz = Math.sin(a) * 36;
        const padGrp = new THREE.Group();
        padGrp.position.set(jx, 0.04, jz);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.45, 0.18, 20), jpBaseMat);
        base.position.y = 0.09;
        const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.95, 24), jpGlowMat.clone());
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.21;
        const holo = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.75, 2.6, 16, 1, true), jpHoloMat.clone());
        holo.position.y = 1.4;
        padGrp.add(base, ring, holo);
        arenaGroup.add(padGrp);
        jumpPads.push({ x: jx, z: jz, radius: 2.35, launchVy: 19.5, ringMesh: ring, holoMesh: holo });
      }

      // Destructible Wooden Crate Clusters along the Outer Speed Ring (smash through at 200km/h for pure dopamine!)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const cx = Math.cos(a) * 145, cz = Math.sin(a) * 145;
        addCoverOBB(cx, cz, 2.0, 1.5, 2.0, a, MAT.crate, 'wood', 'crate', { destructible: true, hp: 32 });
        addCoverOBB(cx + Math.cos(a + 0.04) * 2.4, cz + Math.sin(a + 0.04) * 2.4, 1.8, 1.4, 1.8, a + 0.3, MAT.crate, 'wood', 'crate', { destructible: true, hp: 32 });
      }

      // Distant Lit Vice Metropolis Skyline across the ocean outside the fence!
      const bGeo = new THREE.BoxGeometry(1, 1, 1);
      skylineMats.forEach((sMat, mi) => {
        const count = 14;
        const bInst = new THREE.InstancedMesh(bGeo, sMat, count);
        for (let i = 0; i < count; i++) {
          const idx = i * skylineMats.length + mi;
          const a = (idx / (count * skylineMats.length)) * Math.PI * 2;
          const dist = 420 + (idx % 4) * 95;
          const h = 65 + ((idx * 37) % 165);
          dummy.position.set(Math.cos(a) * dist, h * 0.5 - 2, Math.sin(a) * dist);
          dummy.rotation.set(0, -a, 0);
          dummy.scale.set(28 + (idx % 3) * 14, h, 28 + ((idx * 2) % 3) * 12);
          dummy.updateMatrix();
          bInst.setMatrixAt(i, dummy.matrix);
        }
        bInst.instanceMatrix.needsUpdate = true;
        arenaGroup.add(bInst);
      });

      // Glowing Translucent Electric-Blue Battle Royale Storm Wall (자기장)
      const bzWallMat = new THREE.MeshBasicMaterial({
        color: 0x0ea5e9, transparent: true, opacity: 0.18,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      });
      blueZone.wallMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 72, 64, 1, true), bzWallMat);
      blueZone.wallMesh.position.y = 36;
      blueZone.wallMesh.scale.set(blueZone.radius, 1, blueZone.radius);
      arenaGroup.add(blueZone.wallMesh);

      const bzRingMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.72,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      });
      blueZone.ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.988, 1.0, 64), bzRingMat);
      blueZone.ringMesh.rotation.x = -Math.PI / 2;
      blueZone.ringMesh.position.y = 0.06;
      blueZone.ringMesh.scale.set(blueZone.radius, blueZone.radius, 1);
      arenaGroup.add(blueZone.ringMesh);

      return { floorMesh, coverCount: coverBoxes.length };
    }

    /* -----------------------------------------------------------------------
       3. FLOOR HEIGHT QUERY (RAMPS & 2ND-FLOOR TOWERS) + OBB COLLISION
       ----------------------------------------------------------------------- */
    function getFloorHeightAt(x, z, currentFootY = 0) {
      let bestY = 0;
      let onJumpLip = false;
      for (let i = 0; i < walkableSurfaces.length; i++) {
        const s = walkableSurfaces[i];
        const dx = x - s.cx, dz = z - s.cz;
        const lx = dx * s.cos - dz * s.sin;
        const lz = dx * s.sin + dz * s.cos;
        if (Math.abs(lx) <= s.hx && Math.abs(lz) <= s.hz) {
          let sy = s.yHigh;
          if (s.isRamp) {
            // t = 0 at +hz (ground entry), t = 1 at -hz (top lip)
            const t = Math.max(0, Math.min(1, (s.hz - lz) / (s.hz * 2)));
            sy = s.yLow + (s.yHigh - s.yLow) * t;
            if (s.isJumpRamp && t > 0.82) onJumpLip = true;
          }
          // Only step onto surface if within climbable height delta
          if (sy <= currentFootY + 1.65 && sy > bestY) bestY = sy;
        }
      }
      return { y: bestY, onJumpLip };
    }

    function resolveCircleCollision(pos, radius, isCar = false, speed = 0, impulseVel = null) {
      let hitWall = false;
      let smashedCrate = false;
      const footY = isCar ? (pos.y || 0) : Math.max(0, (pos.y || 1.72) - 1.5);

      const maxR = isCar ? CAR_MAX_R : PLAYER_MAX_R;
      const dist = Math.hypot(pos.x, pos.z);
      if (dist > maxR) {
        const s = maxR / dist;
        pos.x *= s; pos.z *= s;
        hitWall = true;
      }

      for (let i = 0; i < coverBoxes.length; i++) {
        const b = coverBoxes[i];
        if (b.broken) continue;
        // Skip ground obstacles if player/car is high above them (e.g. on 2nd floor or mid-jump!)
        if (footY >= b.topY - 0.15) continue;

        const dx = pos.x - b.cx, dz = pos.z - b.cz;
        const lx = dx * b.cos - dz * b.sin;
        const lz = dx * b.sin + dz * b.cos;
        const nearX = Math.max(-b.hx, Math.min(lx, b.hx));
        const nearZ = Math.max(-b.hz, Math.min(lz, b.hz));
        const ox = lx - nearX, oz = lz - nearZ;
        const dSq = ox * ox + oz * oz;

        if (dSq < radius * radius) {
          // Fast car SMASHES right through wooden destructible crates!!
          if (isCar && b.destructible && Math.abs(speed) > 10) {
            shatterCoverBox(b, pos, impulseVel);
            smashedCrate = true;
            continue;
          }
          hitWall = true;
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
          // Transform local push back to world XZ (inverse rotation: +yaw)
          pos.x += pushLX * b.cos + pushLZ * b.sin;
          pos.z += -pushLX * b.sin + pushLZ * b.cos;
        }
      }
      return { hitWall, smashedCrate };
    }

    function damageCoverMesh(mesh, dmg, hitPoint) {
      const box = mesh && mesh.userData ? mesh.userData.coverBox : null;
      if (!box || !box.destructible || box.broken) return false;
      box.hp -= dmg;
      if (box.hp <= 0) {
        shatterCoverBox(box, hitPoint, null);
        return true;
      }
      return false;
    }

    function updateArena(dt, tSec, timeMode, carPos, carHeading, opts = {}) {
      const isSunset = timeMode === 'sunset';
      const isDay = timeMode === 'day';
      const isNight = timeMode === 'night';

      wetArenaUniforms.uTime.value = tSec;
      wetArenaUniforms.uDusk.value = isSunset ? 1.0 : 0.0;
      wetArenaUniforms.uDay.value  = isDay ? 1.0 : 0.0;

      waterObj.uniforms.uTime.value = tSec;
      waterObj.uniforms.uDusk.value = isSunset ? 1.0 : 0.0;
      waterObj.uniforms.uDay.value  = isDay ? 1.0 : 0.0;
      waterObj.uniforms.uIsCity.value = 1.0;
      if (opts.fogColor) waterObj.uniforms.uFogColor.value.copy(opts.fogColor);
      if (opts.fogDensity !== undefined) waterObj.uniforms.uFogDensity.value = opts.fogDensity;

      const winEm = isNight ? 1.25 : (isSunset ? 0.55 : 0.08);
      skylineMats.forEach(m => { m.emissiveIntensity = winEm; });

      // Pulse Aerial Launch Jump Pads
      for (let i = 0; i < jumpPads.length; i++) {
        const jp = jumpPads[i];
        const pulse = 0.5 + 0.5 * Math.sin(tSec * 5.2 + i * 1.5);
        jp.ringMesh.scale.setScalar(0.92 + pulse * 0.14);
        jp.holoMesh.position.y = 1.15 + pulse * 0.65;
        jp.holoMesh.material.opacity = 0.20 + pulse * 0.22;
      }

      // Update flying shattered crate planks & respawn broken crates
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
      for (let i = 0; i < coverBoxes.length; i++) {
        const b = coverBoxes[i];
        if (b.broken) {
          b.respawnTimer -= safeDt;
          if (b.respawnTimer <= 0) {
            b.broken = false; b.hp = b.maxHp;
            if (b.mesh) b.mesh.visible = true;
          }
        }
      }
    }

    function resetBlueZone() {
      blueZone.radius = 212;
      blueZone.startRadius = 212;
      blueZone.targetRadius = ZONE_PHASES[0].targetR;
      blueZone.phase = 0;
      blueZone.shrinking = false;
      blueZone.timer = ZONE_PHASES[0].wait;
      blueZone.dps = ZONE_PHASES[0].dps;
      blueZone.tickAcc = 0;
      if (blueZone.wallMesh) blueZone.wallMesh.scale.set(blueZone.radius, 1, blueZone.radius);
      if (blueZone.ringMesh) blueZone.ringMesh.scale.set(blueZone.radius, blueZone.radius, 1);
    }

    function updateBlueZone(dt, tSec, playerPos, onZoneDamage, onShrinkStart) {
      const pCfg = ZONE_PHASES[Math.min(blueZone.phase, ZONE_PHASES.length - 1)];
      blueZone.dps = pCfg.dps;
      if (blueZone.phase < ZONE_PHASES.length) {
        blueZone.timer -= dt;
        if (!blueZone.shrinking) {
          if (blueZone.timer <= 0) {
            blueZone.shrinking = true;
            blueZone.startRadius = blueZone.radius;
            blueZone.targetRadius = pCfg.targetR;
            blueZone.timer = pCfg.shrink;
            if (onShrinkStart) onShrinkStart(blueZone.phase + 1);
          }
        } else {
          const p = 1.0 - Math.max(0, blueZone.timer / pCfg.shrink);
          blueZone.radius = blueZone.startRadius + (blueZone.targetRadius - blueZone.startRadius) * p;
          if (blueZone.timer <= 0) {
            blueZone.radius = blueZone.targetRadius;
            blueZone.shrinking = false;
            blueZone.phase++;
            if (blueZone.phase < ZONE_PHASES.length) {
              blueZone.timer = ZONE_PHASES[blueZone.phase].wait;
              blueZone.targetRadius = ZONE_PHASES[blueZone.phase].targetR;
            } else {
              blueZone.timer = 0;
            }
          }
        }
      }
      if (blueZone.wallMesh) {
        blueZone.wallMesh.scale.set(blueZone.radius, 1, blueZone.radius);
        blueZone.wallMesh.material.opacity = 0.14 + Math.sin(tSec * 4.5) * 0.05;
      }
      if (blueZone.ringMesh) {
        blueZone.ringMesh.scale.set(blueZone.radius, blueZone.radius, 1);
      }
      // Check if player is outside the safe zone!
      let outside = false;
      if (playerPos) {
        const dist = Math.hypot(playerPos.x, playerPos.z);
        outside = dist > blueZone.radius;
        if (outside) {
          blueZone.tickAcc += dt;
          if (blueZone.tickAcc >= 0.75) {
            blueZone.tickAcc = 0;
            if (onZoneDamage) onZoneDamage(blueZone.dps);
          }
        } else {
          blueZone.tickAcc = 0;
        }
      }
      return { outside, radius: blueZone.radius, targetRadius: blueZone.targetRadius, shrinking: blueZone.shrinking, timer: Math.max(0, blueZone.timer), phase: blueZone.phase + 1 };
    }

    function checkJumpPadAt(x, z, footY = 0) {
      if (footY > 1.2) return null;
      for (let i = 0; i < jumpPads.length; i++) {
        const jp = jumpPads[i];
        if (Math.hypot(x - jp.x, z - jp.z) <= jp.radius) return jp;
      }
      return null;
    }

    return {
      ARENA_RADIUS,
      PLAYER_MAX_R,
      CAR_MAX_R,
      buildArena,
      updateArena,
      resetBlueZone,
      updateBlueZone,
      getBlueZone: () => blueZone,
      getFloorHeightAt,
      checkJumpPadAt,
      getJumpPads: () => jumpPads,
      resolveCircleCollision,
      damageCoverMesh,
      getCoverBoxes: () => coverBoxes,
      getRaycastMeshes: () => coverMeshes.filter(m => m.visible !== false)
    };
  }

  window.ApexArena = {
    createArenaSystem
  };
})();
