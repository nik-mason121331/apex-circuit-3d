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
    let mapScale = 2; // 2 = 2x (R=720m, 1.44km) | 4 = 4x (R=1440m, 2.88km)
    let ARENA_RADIUS = 720;
    let PLAYER_MAX_R = 712.0;
    let CAR_MAX_R    = 706.0;

    function setMapScale(scale) {
      mapScale = (scale === 4) ? 4 : 2;
      ARENA_RADIUS = 360 * mapScale; // 720m (2x) or 1440m (4x)
      PLAYER_MAX_R = ARENA_RADIUS - 8.0;
      CAR_MAX_R    = ARENA_RADIUS - 14.0;
      rebuildZonePhases();
    }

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

    // GTA6-GRADE MATTE PHOTOREALISTIC COARSE-AGGREGATE TARMAC + ARCHITECTURAL FULL-PBR SUITES!
    const tacAsphalt = window.ApexFX.createTacticalAsphaltSuite(16);
    tacAsphalt.map.repeat.set(38, 38);
    tacAsphalt.normalMap.repeat.set(38, 38);
    tacAsphalt.roughnessMap.repeat.set(38, 38);
    const tarmacMat = new THREE.MeshStandardMaterial({
      map: tacAsphalt.map,
      normalMap: tacAsphalt.normalMap,
      normalScale: new THREE.Vector2(0.76, 0.76),
      roughnessMap: tacAsphalt.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.68
    });
    const wetArenaUniforms = window.ApexFX.enhanceTacticalGroundMaterial(tarmacMat);
    const waterObj = window.ApexFX.createPhotorealWaterMaterial();
    const blueZoneFx = window.ApexFX.createBlueZoneShaderMaterial();
    const skylineSuites = window.ApexFX.createBuildingFacadeSuites(16);
    const skylineMats = skylineSuites.map(s => new THREE.MeshStandardMaterial({
      map: s.map, emissive: 0xffe4b8, emissiveMap: s.emissiveMap, emissiveIntensity: 0.65,
      roughnessMap: s.roughnessMap, roughness: 0.80, metalness: 0.28, envMapIntensity: 1.25
    }));

    const archPBR   = window.ApexFX.createArchitecturalPBRSuites(16);
    const tirePBR   = window.ApexFX.createTirePBR(16);
    const boardConc = window.ApexFX.createBoardConcreteSuite(16);
    const cRed   = window.ApexFX.createCorrugatedSteelSuite('#7e2622', '#522214', 'VICE-01', 16);
    const cBlue  = window.ApexFX.createCorrugatedSteelSuite('#1f456b', '#522818', 'PORT-04', 16);
    const cOlive = window.ApexFX.createCorrugatedSteelSuite('#3a4833', '#522a16', 'MIL-09', 16);
    const cRust  = window.ApexFX.createCorrugatedSteelSuite('#6c3e26', '#4a2112', 'APEX-77', 16);

    const concreteMat = new THREE.MeshStandardMaterial({
      map: boardConc.map, normalMap: boardConc.normalMap, normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: boardConc.roughnessMap, roughness: 1.0, metalness: 0.04
    });
    window.ApexFX.enhanceArchitecturalPBR(concreteMat, { worldUvScale: 0.22, baseboardAO: 0.44, weathering: 0.28, cacheTag: 'urban_conc' });

    const bldgExtMat = new THREE.MeshStandardMaterial({
      map: boardConc.map, normalMap: boardConc.normalMap, normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: boardConc.roughnessMap, color: 0xd8dce2, roughness: 0.94, metalness: 0.05
    });
    window.ApexFX.enhanceArchitecturalPBR(bldgExtMat, { worldUvScale: 0.19, baseboardAO: 0.48, weathering: 0.30, cacheTag: 'urban_ext' });

    const bldgWallInMat = new THREE.MeshStandardMaterial({
      map: archPBR.plasterInterior.map, normalMap: archPBR.plasterInterior.normalMap, normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: archPBR.plasterInterior.roughnessMap, color: 0xd2d8e0, roughness: 1.0, metalness: 0.02
    });
    window.ApexFX.enhanceArchitecturalPBR(bldgWallInMat, { worldUvScale: 0.30, baseboardAO: 0.38, weathering: 0.16, cacheTag: 'urban_in' });

    const bldgTileMat = new THREE.MeshStandardMaterial({
      map: archPBR.ceramicTile.map, normalMap: archPBR.ceramicTile.normalMap, normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: archPBR.ceramicTile.roughnessMap, roughness: 0.92, metalness: 0.06
    });
    window.ApexFX.enhanceArchitecturalPBR(bldgTileMat, { worldUvScale: 0.38, baseboardAO: 0.0, weathering: 0.14, cacheTag: 'urban_tile' });

    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: boardConc.map, normalMap: boardConc.normalMap, normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: boardConc.roughnessMap, color: 0xbcc1c8, roughness: 0.96, metalness: 0.02
    });
    window.ApexFX.enhanceArchitecturalPBR(sidewalkMat, { worldUvScale: 0.26, baseboardAO: 0.0, weathering: 0.24, cacheTag: 'urban_sw' });

    const cafeWoodMat = new THREE.MeshStandardMaterial({
      map: archPBR.cafeWood.map, normalMap: archPBR.cafeWood.normalMap, normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: archPBR.cafeWood.roughnessMap, roughness: 0.92, metalness: 0.05
    });
    window.ApexFX.enhanceArchitecturalPBR(cafeWoodMat, { worldUvScale: 0.45, baseboardAO: 0.22, weathering: 0.12, cacheTag: 'urban_wood' });

    const MAT = {
      tarmac: tarmacMat,
      concrete: concreteMat,
      steelDeck: new THREE.MeshStandardMaterial({
        map: archPBR.steelChecker.map, normalMap: archPBR.steelChecker.normalMap, normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap: archPBR.steelChecker.roughnessMap, roughness: 0.88, metalness: 0.56
      }),
      rampMat: new THREE.MeshStandardMaterial({
        map: archPBR.hazardRamp.map, normalMap: archPBR.hazardRamp.normalMap, normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: archPBR.hazardRamp.roughnessMap, roughness: 0.92, metalness: 0.22
      }),
      containerRed:   new THREE.MeshStandardMaterial({ map: cRed.map,   normalMap: cRed.normalMap,   normalScale: new THREE.Vector2(1.3, 1.3), roughnessMap: cRed.roughnessMap,   roughness: 0.92, metalness: 0.42, envMapIntensity: 0.9 }),
      containerBlue:  new THREE.MeshStandardMaterial({ map: cBlue.map,  normalMap: cBlue.normalMap,  normalScale: new THREE.Vector2(1.3, 1.3), roughnessMap: cBlue.roughnessMap,  roughness: 0.92, metalness: 0.42, envMapIntensity: 0.9 }),
      containerOlive: new THREE.MeshStandardMaterial({ map: cOlive.map, normalMap: cOlive.normalMap, normalScale: new THREE.Vector2(1.3, 1.3), roughnessMap: cOlive.roughnessMap, roughness: 0.92, metalness: 0.38, envMapIntensity: 0.85 }),
      containerRust:  new THREE.MeshStandardMaterial({ map: cRust.map,  normalMap: cRust.normalMap,  normalScale: new THREE.Vector2(1.3, 1.3), roughnessMap: cRust.roughnessMap,  roughness: 0.95, metalness: 0.34, envMapIntensity: 0.8 }),
      crate: new THREE.MeshStandardMaterial({
        map: archPBR.woodCrate.map, normalMap: archPBR.woodCrate.normalMap, normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: archPBR.woodCrate.roughnessMap, roughness: 0.95, metalness: 0.04
      }),
      sandbag: new THREE.MeshStandardMaterial({
        map: archPBR.sandbagWoven.map, normalMap: archPBR.sandbagWoven.normalMap, normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: archPBR.sandbagWoven.roughnessMap, roughness: 0.98, metalness: 0.02
      }),
      tire: new THREE.MeshStandardMaterial({
        map: tirePBR.map, normalMap: tirePBR.normalMap, normalScale: new THREE.Vector2(1.2, 1.2),
        color: 0x262a32, roughness: 0.92, metalness: 0.04
      }),
      fencePost: new THREE.MeshStandardMaterial({
        map: archPBR.brushedSteel.map, normalMap: archPBR.brushedSteel.normalMap, normalScale: new THREE.Vector2(0.8, 0.8),
        roughnessMap: archPBR.brushedSteel.roughnessMap, color: 0x64748b, metalness: 0.78, roughness: 0.72, envMapIntensity: 1.0
      }),
      fenceMesh: new THREE.MeshStandardMaterial({
        map: makeChainlinkTex(), transparent: true, alphaTest: 0.25,
        side: THREE.DoubleSide, metalness: 0.72, roughness: 0.42
      }),
      wreckBody: new THREE.MeshStandardMaterial({
        map: archPBR.wreckMetal.map, normalMap: archPBR.wreckMetal.normalMap, normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap: archPBR.wreckMetal.roughnessMap, roughness: 0.90, metalness: 0.48, envMapIntensity: 0.95
      }),
      wreckGlass: new THREE.MeshPhysicalMaterial({ color: 0x111827, roughness: 0.12, metalness: 0.82, clearcoat: 0.8, envMapIntensity: 1.3 }),
      floodGlow:  new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffd584, emissiveIntensity: 2.2 }),
      // Architectural Building Interior & Urban Street FULL-PBR Materials!
      bldgExt:    bldgExtMat,
      bldgWallIn: bldgWallInMat,
      bldgTile:   bldgTileMat,
      cafeWood:   cafeWoodMat,
      darkSteel:  new THREE.MeshStandardMaterial({
        map: archPBR.brushedSteel.map, normalMap: archPBR.brushedSteel.normalMap, normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: archPBR.brushedSteel.roughnessMap, color: 0x3b4454, roughness: 0.76, metalness: 0.74
      }),
      deskMat:    new THREE.MeshStandardMaterial({
        map: archPBR.brushedSteel.map, normalMap: archPBR.brushedSteel.normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: archPBR.brushedSteel.roughnessMap, color: 0x525c6e, roughness: 0.74, metalness: 0.22
      }),
      screenGlow: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.7, roughness: 0.18 }),
      lampTube:   new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2f1ff, emissiveIntensity: 2.0 }),
      warmLamp:   new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffcf86, emissiveIntensity: 2.0 }),
      sidewalk:   sidewalkMat,
      // Physically lit weathered asphalt paint markings (react to Day/Sunset/Night instead of neon night-glow!)
      roadStripe: new THREE.MeshStandardMaterial({ color: 0xdbe3ee, alphaMap: archPBR.roadPaintAlpha, transparent: true, opacity: 0.76, roughness: 0.90, metalness: 0.02, depthWrite: false }),
      roadYellow: new THREE.MeshStandardMaterial({ color: 0xe89b14, alphaMap: archPBR.roadPaintAlpha, transparent: true, opacity: 0.82, roughness: 0.88, metalness: 0.02, depthWrite: false }),
      glassPane:  new THREE.MeshPhysicalMaterial({ color: 0xa5d8f3, roughness: 0.06, metalness: 0.12, clearcoat: 0.9, transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
      ocean: waterObj.mat
    };

    // BATTLE ROYALE SHRINKING BLUE ZONE (Dynamically scaled to 2x=720m or 4x=1440m -> Boss spawns at max shrink!)
    let ZONE_PHASES = [];
    function rebuildZonePhases() {
      const R = ARENA_RADIUS;
      const tScale = mapScale === 4 ? 1.55 : 1.0;
      ZONE_PHASES = [
        { wait: Math.round(28 * tScale), shrink: Math.round(40 * tScale), targetR: Math.round(R * 0.68), dps: 4 },
        { wait: Math.round(24 * tScale), shrink: Math.round(34 * tScale), targetR: Math.round(R * 0.42), dps: 6 },
        { wait: Math.round(20 * tScale), shrink: Math.round(28 * tScale), targetR: Math.round(R * 0.22), dps: 9 },
        { wait: 18, shrink: 24, targetR: Math.round(R * 0.11), dps: 13 },
        { wait: 15, shrink: 22, targetR: 48,                   dps: 18 }
      ];
    }
    rebuildZonePhases();
    const blueZone = {
      radius: 700,
      targetRadius: 700,
      startRadius: 700,
      phase: 0,
      shrinking: false,
      timer: ZONE_PHASES[0].wait,
      dps: 4,
      tickAcc: 0,
      maxShrunk: false,
      wallMesh: null,
      ringMesh: null
    };

    /* -----------------------------------------------------------------------
       2. OBB COVER, ELEVATED SURFACES/RAMPS & DESTRUCTIBLE DEBRIS REGISTRY
       ----------------------------------------------------------------------- */
    const coverBoxes = [];     // Oriented Box: { cx, cz, hx, hz, cos, sin, baseY, topY, label, matType, destructible, isGlass, hp, maxHp, broken, respawnTimer, mesh }
    const walkableSurfaces = []; // Elevated decks & ramps: { cx, cz, hx, hz, cos, sin, yLow, yHigh, isRamp, rampDir }
    const ceilingSlabs = [];   // Solid overhead ceilings/floors that prevent jumping up through roofs! { minX, maxX, minZ, maxZ, bottomY, topY }
    const coverMeshes = [];    // Raycast targets (tarmac + walls + cover + glass + buildings)
    const debrisPlanks = [];   // Flying 3D wooden planks & sparkling glass shards!
    const jumpPads = [];       // On-foot aerial launch pads: { x, z, radius, launchVy, ringMesh, holoMesh }
    let floorMesh = null;
    let arenaRootRef = null;

    const plankGeo = new THREE.BoxGeometry(0.95, 0.14, 0.28);
    const plankMat = new THREE.MeshStandardMaterial({ color: 0x7c5a36, roughness: 0.88 });
    const glassShardGeo = new THREE.ConeGeometry(0.14, 0.34, 4);
    const glassShardMat = new THREE.MeshPhysicalMaterial({ color: 0xcff4ff, roughness: 0.06, metalness: 0.18, transparent: true, opacity: 0.72 });

    function shatterCoverBox(box, impactPos, impulseVel) {
      if (box.broken) return;
      box.broken = true;
      box.respawnTimer = box.isGlass ? 45.0 : 26.0;
      if (box.mesh) box.mesh.visible = false;

      if (!arenaRootRef) return;
      const isGlass = !!box.isGlass;
      const count = isGlass ? 18 : 10;
      for (let i = 0; i < count; i++) {
        const pm = new THREE.Mesh(isGlass ? glassShardGeo : plankGeo, isGlass ? glassShardMat : plankMat);
        const sx = impactPos ? impactPos.x : box.cx;
        const sy = impactPos ? impactPos.y : (box.baseY + (box.topY - box.baseY) * 0.5);
        const sz = impactPos ? impactPos.z : box.cz;
        pm.position.set(sx + (Math.random() - 0.5) * 1.4, sy + (Math.random() - 0.5) * 1.1, sz + (Math.random() - 0.5) * 1.4);
        if (isGlass) pm.scale.setScalar(0.55 + Math.random() * 0.9);
        const ang = Math.random() * Math.PI * 2;
        const spd = isGlass ? (3.5 + Math.random() * 7.5) : (4.5 + Math.random() * 8.5);
        const vel = new THREE.Vector3(Math.cos(ang) * spd, (isGlass ? 2.5 : 4.5) + Math.random() * 6.0, Math.sin(ang) * spd);
        if (impulseVel) vel.addScaledVector(impulseVel, isGlass ? 0.55 : 0.35);
        arenaRootRef.add(pm);
        debrisPlanks.push({
          mesh: pm, vel,
          rotVel: new THREE.Vector3(10 + Math.random() * 14, 8 + Math.random() * 14, 10 + Math.random() * 14),
          life: isGlass ? (1.35 + Math.random() * 0.5) : (1.8 + Math.random() * 0.6)
        });
      }
    }

    function buildArena({ arenaGroup, scale, physicsWorld = null }) {
      if (scale === 2 || scale === 4) setMapScale(scale);
      while (arenaGroup.children.length) arenaGroup.remove(arenaGroup.children[0]);
      if (physicsWorld && physicsWorld.clearWorld) physicsWorld.clearWorld();
      arenaRootRef = arenaGroup;
      coverBoxes.length = 0;
      walkableSurfaces.length = 0;
      ceilingSlabs.length = 0;
      coverMeshes.length = 0;
      debrisPlanks.length = 0;
      jumpPads.length = 0;

      // Helper to register any shootable glass lamp/bulb or dynamic rigid-body physics prop!
      const regShootableLight = (mesh, matType = 'glass') => {
        mesh.userData.surfaceMat = matType;
        if (physicsWorld) {
          physicsWorld.registerRigidBody({
            mesh, pos: mesh.position, halfExtents: new THREE.Vector3(0.4, 0.2, 0.4),
            mass: 0, matType, lightBulb: true, kind: 'light'
          });
        } else {
          coverMeshes.push(mesh);
        }
      };
      const addDynamicProp = (mesh, opts) => {
        arenaGroup.add(mesh);
        if (physicsWorld) {
          physicsWorld.registerRigidBody({ mesh, pos: mesh.position, ...opts });
        } else {
          mesh.userData.surfaceMat = opts.matType || 'wood';
          coverMeshes.push(mesh);
        }
      };

      // Physically calibrated coarse-aggregate tarmac repeat (ZERO micro-tile worm aliasing!)
      const texRep = 38 * mapScale;
      if (MAT.tarmac.map) MAT.tarmac.map.repeat.set(texRep, texRep);
      if (MAT.tarmac.normalMap) MAT.tarmac.normalMap.repeat.set(texRep, texRep);
      if (MAT.tarmac.roughnessMap) MAT.tarmac.roughnessMap.repeat.set(texRep, texRep);
      if (waterObj && waterObj.uniforms && waterObj.uniforms.uArenaRadius) {
        waterObj.uniforms.uArenaRadius.value = ARENA_RADIUS;
      }

      // 1) Circular Matte Coarse-Aggregate Asphalt Floor
      const floorGeo = new THREE.CircleGeometry(ARENA_RADIUS + 2, 96);
      floorGeo.rotateX(-Math.PI / 2);
      floorMesh = new THREE.Mesh(floorGeo, MAT.tarmac);
      floorMesh.position.y = 0.0;
      floorMesh.receiveShadow = true;
      floorMesh.userData.surfaceMat = 'tarmac';
      arenaGroup.add(floorMesh);
      coverMeshes.push(floorMesh);

      // Subtle weathered combat-zone tarmac lane stencils (properly lit MeshStandardMaterial!)
      const laneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, alphaMap: archPBR.roadPaintAlpha, transparent: true, opacity: 0.26, roughness: 0.92, metalness: 0.02, depthWrite: false });
      [132, 320, mapScale === 4 ? 760 : 520].forEach(rad => {
        if (rad >= ARENA_RADIUS - 30) return;
        const ringG = new THREE.RingGeometry(rad, rad + 0.85, 84); ringG.rotateX(-Math.PI / 2);
        const rMesh = new THREE.Mesh(ringG, laneMat); rMesh.position.y = 0.03; arenaGroup.add(rMesh);
      });

      // Animated GLSL Coastal Ocean surrounding the Expanded City Island!
      const outGeo = new THREE.RingGeometry(ARENA_RADIUS + 1.5, ARENA_RADIUS + 4200, 96, 16);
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
      arenaGroup.add(fenceMesh); coverMeshes.push(fenceMesh);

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
          isGlass: !!opts.isGlass,
          hp: opts.hp || 45, maxHp: opts.hp || 45,
          broken: false, respawnTimer: 0,
          mesh: m
        };
        m.userData.coverBox = box;
        coverBoxes.push(box);
        return box;
      }

      function addBreakableGlass(cx, cz, w, h, d, baseY) {
        // Thin metallic window frame strips (visual only) + breakable 1-shot glass pane with solid hitbox until shattered!
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), MAT.glassPane);
        m.position.set(cx, baseY + h * 0.5, cz);
        m.userData.surfaceMat = 'glass';
        arenaGroup.add(m);
        coverMeshes.push(m);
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
        // dir: '-z' means climbs upward as z decreases (from +len/2 to -len/2); '+z' climbs as z increases; '+x' climbs as x increases
        const isX = (dir === '+x' || dir === '-x');
        const stepCount = Math.max(8, Math.round((yHigh - yLow) / 0.28));
        const stepH = (yHigh - yLow) / stepCount;
        const stepD = len / stepCount;
        // Visual real 3D concrete stair treads!
        for (let s = 0; s < stepCount; s++) {
          const frac = (s + 0.5) / stepCount;
          const sy = yLow + (s + 1) * stepH;
          const stMesh = new THREE.Mesh(new THREE.BoxGeometry(isX ? stepD + 0.05 : w, stepH, isX ? w : stepD + 0.05), MAT.concrete);
          if (dir === '-z') stMesh.position.set(cx, sy - stepH * 0.5, cz + len * 0.5 - frac * len);
          else if (dir === '+z') stMesh.position.set(cx, sy - stepH * 0.5, cz - len * 0.5 + frac * len);
          else if (dir === '+x') stMesh.position.set(cx - len * 0.5 + frac * len, sy - stepH * 0.5, cz);
          else stMesh.position.set(cx + len * 0.5 - frac * len, sy - stepH * 0.5, cz);
          stMesh.castShadow = true; stMesh.receiveShadow = true;
          stMesh.userData.surfaceMat = 'concrete';
          arenaGroup.add(stMesh); coverMeshes.push(stMesh);
        }
        // Smooth continuous sloped walkable collision plane over the stair treads (zero stair-stutter, zero TP!)
        walkableSurfaces.push({
          cx, cz, hx: (isX ? len : w) * 0.5 + 0.15, hz: (isX ? w : len) * 0.5 + 0.15,
          cos: 1, sin: 0, yLow, yHigh, isRamp: true, rampDir: dir
        });
      }

      // =======================================================================
      // 3B) REAL URBAN STREET NETWORK (MAIN AVENUE + CROSS BLVD + SIDEWALKS + CROSSWALKS + STREETLIGHTS!)
      // =======================================================================
      // Center Double-Yellow Lines spanning the FULL 2x (1.44km) / 4x (2.88km) Main Avenues!
      const roadHalf = ARENA_RADIUS - 32;
      const segLen = roadHalf - 18;
      const segMid = 18 + segLen * 0.5;
      [-0.35, 0.35].forEach(off => {
        const nsLine1 = new THREE.Mesh(new THREE.PlaneGeometry(0.24, segLen), MAT.roadYellow);
        nsLine1.rotation.x = -Math.PI / 2; nsLine1.position.set(off, 0.025, -segMid); arenaGroup.add(nsLine1);
        const nsLine2 = new THREE.Mesh(new THREE.PlaneGeometry(0.24, segLen), MAT.roadYellow);
        nsLine2.rotation.x = -Math.PI / 2; nsLine2.position.set(off, 0.025,  segMid); arenaGroup.add(nsLine2);
        const ewLine1 = new THREE.Mesh(new THREE.PlaneGeometry(segLen, 0.24), MAT.roadYellow);
        ewLine1.rotation.x = -Math.PI / 2; ewLine1.position.set(-segMid, 0.025, off); arenaGroup.add(ewLine1);
        const ewLine2 = new THREE.Mesh(new THREE.PlaneGeometry(segLen, 0.24), MAT.roadYellow);
        ewLine2.rotation.x = -Math.PI / 2; ewLine2.position.set( segMid, 0.025, off); arenaGroup.add(ewLine2);
      });
      // Zebra Crosswalks at Central Intersection (z = ±14, x = ±14)
      for (let i = -4; i <= 4; i++) {
        [-14, 14].forEach(cz => {
          const zBar = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.6), MAT.roadStripe);
          zBar.rotation.x = -Math.PI / 2; zBar.position.set(i * 2.1, 0.028, cz); arenaGroup.add(zBar);
        });
        [-14, 14].forEach(cx => {
          const zBar = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.1), MAT.roadStripe);
          zBar.rotation.x = -Math.PI / 2; zBar.position.set(cx, 0.028, i * 2.1); arenaGroup.add(zBar);
        });
      }
      // Raised Urban Sidewalks framing the 4 City Quadrants (flush 0.10m curb — smooth step up!)
      [[-32, -32, 34, 34], [32, -32, 34, 34], [-32, 32, 34, 34], [32, 32, 34, 34]].forEach(([sx, sz, sw, sd]) => {
        const swMesh = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.08, sd), MAT.sidewalk);
        swMesh.position.set(sx, 0.04, sz); swMesh.receiveShadow = true; swMesh.userData.surfaceMat = 'concrete';
        arenaGroup.add(swMesh); coverMeshes.push(swMesh);
      });
      // Realistic Streetlight Poles along Main Avenue & Cross Blvd (Full Metal Pole Hitboxes + Shootable Light Bulbs!)
      [[-12.5, -24], [12.5, -24], [-12.5, 24], [12.5, 24], [-24, -12.5], [24, -12.5], [-24, 12.5], [24, 12.5]].forEach(([lx, lz]) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 7.6, 8), MAT.darkSteel);
        pole.position.set(lx, 3.8, lz); pole.userData.surfaceMat = 'metal';
        arenaGroup.add(pole); coverMeshes.push(pole);
        coverBoxes.push({ cx: lx, cz: lz, hx: 0.22, hz: 0.22, cos: 1, sin: 0, yaw: 0, baseY: 0, topY: 7.6, label: 'lamp_pole', matType: 'metal', destructible: false, broken: false });
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), MAT.darkSteel);
        arm.position.set(lx + (lx < 0 ? 1.0 : -1.0), 7.5, lz); arm.userData.surfaceMat = 'metal';
        arenaGroup.add(arm); coverMeshes.push(arm);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.35), MAT.warmLamp);
        bulb.position.set(lx + (lx < 0 ? 1.9 : -1.9), 7.42, lz); arenaGroup.add(bulb);
        regShootableLight(bulb, 'glass');
      });

      // =======================================================================
      // 3C) BUILDING 1: 2-STORY TACTICAL COMMAND HQ (West Side: x = -34..-16, z = -34..-18)
      // Fully Enterable 1st & 2nd Floor, Interior Staircase, Breakable Glass Windows & Command Room Furniture!
      // =======================================================================
      (function buildCommandHQ() {
        const x0 = -34, x1 = -16, z0 = -34, z1 = -18; // 18m x 16m footprint (center: -25, -26)
        const H1 = 4.2, H2 = 8.2, T = 0.56;
        // 1st Floor Interior Tiled Floor
        const f1 = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.12, 15.8), MAT.bldgTile);
        f1.position.set(-25, 0.06, -26); f1.receiveShadow = true; f1.userData.surfaceMat = 'concrete';
        arenaGroup.add(f1); coverMeshes.push(f1);

        // --- 1ST FLOOR WALLS (y = 0..4.2) ---
        // East Wall (Facing Main Avenue, x = -16): Doorway at z = -26 (width 3.6m) + 2 Breakable Glass Windows!
        addCoverOBB(x1, -32.9, T, H1, 2.2, 0, MAT.bldgExt, 'concrete', 'hq_wall');
        addCoverOBB(x1, -29.8, T, 0.95, 4.0, 0, MAT.bldgExt, 'concrete', 'hq_sill');
        addCoverOBB(x1, -29.8, T, 0.95, 4.0, 0, MAT.bldgExt, 'concrete', 'hq_hdr', { baseY: 3.25 });
        addBreakableGlass(x1, -29.8, 0.12, 2.30, 4.0, 0.95); // Shootable Street Window 1!
        addCoverOBB(x1, -26.0, T, 1.0, 3.6, 0, MAT.bldgExt, 'concrete', 'hq_door_hdr', { baseY: 3.2 }); // Main Open Doorway!
        addCoverOBB(x1, -22.2, T, 0.95, 4.0, 0, MAT.bldgExt, 'concrete', 'hq_sill');
        addCoverOBB(x1, -22.2, T, 0.95, 4.0, 0, MAT.bldgExt, 'concrete', 'hq_hdr', { baseY: 3.25 });
        addBreakableGlass(x1, -22.2, 0.12, 2.30, 4.0, 0.95); // Shootable Street Window 2!
        addCoverOBB(x1, -19.1, T, H1, 2.2, 0, MAT.bldgExt, 'concrete', 'hq_wall');

        // West Wall (Solid x = -34) & North Wall (z = -34 with 2 Breakable Windows)
        addCoverOBB(x0, -26, T, H1, 16.0, 0, MAT.bldgExt, 'concrete', 'hq_wall');
        addCoverOBB(-31.2, z0, 5.6, H1, T, 0, MAT.bldgExt, 'concrete', 'hq_wall');
        addCoverOBB(-25.0, z0, 6.8, 0.95, T, 0, MAT.bldgExt, 'concrete', 'hq_sill');
        addCoverOBB(-25.0, z0, 6.8, 0.95, T, 0, MAT.bldgExt, 'concrete', 'hq_hdr', { baseY: 3.25 });
        addBreakableGlass(-25.0, z0, 6.8, 2.30, 0.12, 0.95); // Shootable North Window!
        addCoverOBB(-18.8, z0, 5.6, H1, T, 0, MAT.bldgExt, 'concrete', 'hq_wall');

        // South Wall (Facing Cross Blvd, z = -18): Open Side Doorway at x = -23 (width 3.6m)!
        addCoverOBB(-29.4, z1, 9.2, H1, T, 0, MAT.bldgExt, 'concrete', 'hq_wall');
        addCoverOBB(-23.0, z1, 3.6, 1.0, T, 0, MAT.bldgExt, 'concrete', 'hq_hdr', { baseY: 3.2 });
        addCoverOBB(-18.6, z1, 5.2, H1, T, 0, MAT.bldgExt, 'concrete', 'hq_wall');

        // --- 1ST FLOOR MODELED INTERIOR FURNITURE & LIGHTS ---
        // Command Desk + 3 Dynamic Rigid-Body Tactical Monitors (Shoot them off the desk with sparks & spin!)
        addCoverOBB(-24.5, -30.5, 4.8, 1.05, 1.3, 0, MAT.deskMat, 'wood', 'hq_desk');
        [-26.0, -24.5, -23.0].forEach(mx => {
          const monGrp = new THREE.Group();
          monGrp.position.set(mx, 1.36, -30.55);
          const mon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.58, 0.10), MAT.darkSteel);
          const scr = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.46, 0.03), MAT.screenGlow);
          scr.position.z = 0.06;
          monGrp.add(mon, scr);
          addDynamicProp(monGrp, { halfExtents: new THREE.Vector3(0.48, 0.30, 0.08), mass: 6.5, restitution: 0.32, matType: 'metal', destructible: true, hp: 38, kind: 'monitor' });
        });
        // Steel Tactical Lockers along Inner Partition & Shootable Fluorescent Ceiling Tubes
        addCoverOBB(-21.2, -26.5, 0.9, 2.2, 3.2, 0, MAT.darkSteel, 'metal', 'hq_locker');
        [-22, -28].forEach(lx => {
          const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.10, 0.35), MAT.lampTube);
          lamp.position.set(lx, H1 - 0.42, -26); arenaGroup.add(lamp);
          regShootableLight(lamp, 'glass');
        });

        // Wide Smooth Interior Concrete Staircase (West Side: x = -32.2..-29.0, climbs from y=0 at z=-20 to y=4.2 at z=-31!)
        addStairRamp(-30.6, -25.5, 3.2, 11.0, 0.0, H1, '-z');

        // --- 2ND FLOOR SLAB (With Clean Stairwell Opening on West Side x = -32.4..-28.8, z = -31.2..-19.8!) ---
        addFloorSlab(-22.4, -26.0, 12.8, 15.8, H1, 0.36, MAT.bldgTile, true);  // Main East/Center 2F Floor
        addFloorSlab(-31.2, -32.2,  5.4,  3.6, H1, 0.36, MAT.bldgTile, true);  // North Stair Landing (0.6m clean overlap!)

        // --- 2ND FLOOR WALLS & BREAKABLE SNIPER OVERLOOK WINDOWS (y = 4.2..8.2) ---
        // East Sniper Overlook Wall (x = -16) with 2 Giant Breakable Windows looking over Main Avenue!
        addCoverOBB(x1, -26.0, T, 1.05, 16.0, 0, MAT.bldgExt, 'concrete', 'hq2_sill', { baseY: H1 });
        addCoverOBB(x1, -26.0, T, 0.75, 16.0, 0, MAT.bldgExt, 'concrete', 'hq2_hdr',  { baseY: H2 - 0.75 });
        addBreakableGlass(x1, -29.6, 0.12, 2.20, 6.2, H1 + 1.05); // 2F Panoramic Window 1!
        addBreakableGlass(x1, -22.4, 0.12, 2.20, 6.2, H1 + 1.05); // 2F Panoramic Window 2!
        addCoverOBB(x0, -26.0, T, 4.0, 16.0, 0, MAT.bldgExt, 'concrete', 'hq2_wall', { baseY: H1 });
        addCoverOBB(-25.0, z0, 18.0, 4.0, T, 0, MAT.bldgExt, 'concrete', 'hq2_wall', { baseY: H1 });
        // South 2F Wall with Breakable Overlook Window
        addCoverOBB(-25.0, z1, 18.0, 1.05, T, 0, MAT.bldgExt, 'concrete', 'hq2_sill', { baseY: H1 });
        addCoverOBB(-25.0, z1, 18.0, 0.75, T, 0, MAT.bldgExt, 'concrete', 'hq2_hdr',  { baseY: H2 - 0.75 });
        addBreakableGlass(-25.0, z1, 10.0, 2.20, 0.12, H1 + 1.05);
        // 2nd Floor Modeled War-Room Tactical Table & Roof Slab
        addCoverOBB(-22.0, -26.0, 3.6, 1.0, 2.2, 0, MAT.deskMat, 'wood', 'hq2_table', { baseY: H1 });
        addFloorSlab(-25.0, -26.0, 18.4, 16.4, H2, 0.36, MAT.concrete, true);
      })();

      // =======================================================================
      // 3D) BUILDING 2: METRO GLASS CAFE & LOBBY (East Side: x = +16..+34, z = +18..+34)
      // Giant Shootable Storefront Glass + Modeled Cafe Bar, Tables, Chairs & Warm Lights!
      // =======================================================================
      (function buildMetroCafe() {
        const x0 = 16, x1 = 34, z0 = 18, z1 = 34; // 18m x 16m (center: 25, 26)
        const H = 4.6, T = 0.56;
        const flr = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.12, 15.8), MAT.cafeWood);
        flr.position.set(25, 0.06, 26); flr.receiveShadow = true; flr.userData.surfaceMat = 'wood';
        arenaGroup.add(flr); coverMeshes.push(flr);

        // West Storefront Wall (x = 16): Open Main Door at z = 26 (width 3.6m) + 2 Giant Breakable Glass Storefronts!
        addCoverOBB(x0, 19.1, T, H, 2.2, 0, MAT.bldgExt, 'concrete', 'cafe_wall');
        addCoverOBB(x0, 22.2, T, 0.85, 4.0, 0, MAT.bldgExt, 'concrete', 'cafe_sill');
        addCoverOBB(x0, 22.2, T, 1.05, 4.0, 0, MAT.bldgExt, 'concrete', 'cafe_hdr', { baseY: 3.55 });
        addBreakableGlass(x0, 22.2, 0.12, 2.70, 4.0, 0.85); // Storefront Glass 1!
        addCoverOBB(x0, 26.0, T, 1.2, 3.6, 0, MAT.bldgExt, 'concrete', 'cafe_door_hdr', { baseY: 3.4 });
        addCoverOBB(x0, 29.8, T, 0.85, 4.0, 0, MAT.bldgExt, 'concrete', 'cafe_sill');
        addCoverOBB(x0, 29.8, T, 1.05, 4.0, 0, MAT.bldgExt, 'concrete', 'cafe_hdr', { baseY: 3.55 });
        addBreakableGlass(x0, 29.8, 0.12, 2.70, 4.0, 0.85); // Storefront Glass 2!
        addCoverOBB(x0, 32.9, T, H, 2.2, 0, MAT.bldgExt, 'concrete', 'cafe_wall');

        // North Wall (Facing Cross Blvd, z = 18): Open Door at x = 22 + Huge Breakable Corner Window!
        addCoverOBB(18.2, z0, 4.4, H, T, 0, MAT.bldgExt, 'concrete', 'cafe_wall');
        addCoverOBB(22.2, z0, 3.6, 1.2, T, 0, MAT.bldgExt, 'concrete', 'cafe_door_hdr', { baseY: 3.4 });
        addCoverOBB(28.2, z0, 7.6, 0.85, T, 0, MAT.bldgExt, 'concrete', 'cafe_sill');
        addCoverOBB(28.2, z0, 7.6, 1.05, T, 0, MAT.bldgExt, 'concrete', 'cafe_hdr', { baseY: 3.55 });
        addBreakableGlass(28.2, z0, 7.6, 2.70, 0.12, 0.85); // Big North Glass Window!
        addCoverOBB(33.0, z0, 2.0, H, T, 0, MAT.bldgExt, 'concrete', 'cafe_wall');

        // East Wall (Back Alley Exit at z = 26) & South Solid Wall
        addCoverOBB(x1, 21.1, T, H, 6.2, 0, MAT.bldgExt, 'concrete', 'cafe_wall');
        addCoverOBB(x1, 26.0, T, 1.2, 3.6, 0, MAT.bldgExt, 'concrete', 'cafe_door_hdr', { baseY: 3.4 });
        addCoverOBB(x1, 30.9, T, H, 6.2, 0, MAT.bldgExt, 'concrete', 'cafe_wall');
        addCoverOBB(25.0, z1, 18.0, H, T, 0, MAT.bldgExt, 'concrete', 'cafe_wall');

        // Modeled Cafe Interior: Service Bar Counter, Dynamic Espresso Machine, Tables, Dynamic Chairs & Shootable Lights!
        addCoverOBB(28.5, 29.8, 6.2, 1.12, 1.35, 0, MAT.cafeWood, 'wood', 'cafe_bar');
        const espresso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.7), MAT.darkSteel);
        espresso.position.set(29.8, 1.46, 29.9);
        addDynamicProp(espresso, { halfExtents: new THREE.Vector3(0.55, 0.33, 0.35), mass: 14, restitution: 0.25, matType: 'metal', destructible: true, hp: 55, kind: 'espresso' });
        [[20.5, 22.0], [20.5, 29.5], [26.5, 23.0], [30.5, 22.0]].forEach(([tx, tz]) => {
          addCoverOBB(tx, tz, 1.35, 0.88, 1.35, 0, MAT.deskMat, 'wood', 'cafe_table');
          // Dynamic Physics Cafe Chair beside each table!
          const chGrp = new THREE.Group();
          chGrp.position.set(tx - 1.15, 0.50, tz);
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), MAT.cafeWood);
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.55), MAT.cafeWood); back.position.set(-0.24, 0.26, 0);
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.48, 8), MAT.darkSteel); leg.position.y = -0.24;
          chGrp.add(seat, back, leg);
          addDynamicProp(chGrp, { halfExtents: new THREE.Vector3(0.32, 0.48, 0.32), mass: 7.5, restitution: 0.32, matType: 'wood', destructible: true, hp: 32, kind: 'chair' });
        });
        [21, 29].forEach(lx => {
          const wL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.35), MAT.warmLamp);
          wL.position.set(lx, H - 0.42, 26); arenaGroup.add(wL);
          regShootableLight(wL, 'glass');
        });
        addFloorSlab(25.0, 26.0, 18.4, 16.4, H, 0.38, MAT.concrete, true);
      })();

      // =======================================================================
      // 3E) BUILDING 3: LOGISTICS WAREHOUSE (North-East: x = +16..+40, z = -38..-18)
      // Open Loading Bay Doors, Pallet Racks, Destructible Crates, Breakable Side Windows & Interior Catwalk!
      // =======================================================================
      (function buildWarehouse() {
        const x0 = 16, x1 = 40, z0 = -38, z1 = -18; // 24m x 20m (center: 28, -28)
        const H = 6.4, T = 0.58;
        const flr = new THREE.Mesh(new THREE.BoxGeometry(23.8, 0.12, 19.8), MAT.bldgTile);
        flr.position.set(28, 0.06, -28); flr.receiveShadow = true; flr.userData.surfaceMat = 'concrete';
        arenaGroup.add(flr); coverMeshes.push(flr);

        // South Wall (z = -18): Massive 6.4m Open Loading Bay Door at x = 28!
        addCoverOBB(20.4, z1, 8.8, H, T, 0, MAT.containerBlue, 'metal', 'wh_wall');
        addCoverOBB(28.0, z1, 6.4, 2.0, T, 0, MAT.darkSteel, 'metal', 'wh_bay_hdr', { baseY: 4.4 });
        addCoverOBB(35.6, z1, 8.8, H, T, 0, MAT.containerBlue, 'metal', 'wh_wall');

        // North Wall (z = -38): Matching 6.4m Open Loading Bay Door for Clean Flanking Routes!
        addCoverOBB(20.4, z0, 8.8, H, T, 0, MAT.containerBlue, 'metal', 'wh_wall');
        addCoverOBB(28.0, z0, 6.4, 2.0, T, 0, MAT.darkSteel, 'metal', 'wh_bay_hdr', { baseY: 4.4 });
        addCoverOBB(35.6, z0, 8.8, H, T, 0, MAT.containerBlue, 'metal', 'wh_wall');

        // West Wall (Facing Main Avenue, x = 16): Side Doorway (z = -28) + 2 Breakable Industrial Windows!
        addCoverOBB(x0, -35.8, T, H, 4.4, 0, MAT.containerBlue, 'metal', 'wh_wall');
        addCoverOBB(x0, -31.8, T, 1.1, 3.6, 0, MAT.containerBlue, 'metal', 'wh_sill');
        addCoverOBB(x0, -31.8, T, 3.0, 3.6, 0, MAT.containerBlue, 'metal', 'wh_hdr', { baseY: 3.4 });
        addBreakableGlass(x0, -31.8, 0.12, 2.30, 3.6, 1.1); // Industrial Glass 1!
        addCoverOBB(x0, -28.0, T, 3.0, 4.0, 0, MAT.containerBlue, 'metal', 'wh_door_hdr', { baseY: 3.4 });
        addCoverOBB(x0, -24.2, T, 1.1, 3.6, 0, MAT.containerBlue, 'metal', 'wh_sill');
        addCoverOBB(x0, -24.2, T, 3.0, 3.6, 0, MAT.containerBlue, 'metal', 'wh_hdr', { baseY: 3.4 });
        addBreakableGlass(x0, -24.2, 0.12, 2.30, 3.6, 1.1); // Industrial Glass 2!
        addCoverOBB(x0, -20.2, T, H, 4.4, 0, MAT.containerBlue, 'metal', 'wh_wall');

        // East Wall (Solid x = 40)
        addCoverOBB(x1, -28.0, T, H, 20.0, 0, MAT.containerBlue, 'metal', 'wh_wall');

        // Modeled Interior: Steel Pallet Racks, Destructible Crate Stacks, Catwalk & Overhead High-Bay Lamps!
        addCoverOBB(21.5, -24.0, 2.2, 2.6, 4.6, 0, MAT.darkSteel, 'metal', 'wh_rack');
        addCoverOBB(21.5, -32.0, 2.2, 2.6, 4.6, 0, MAT.darkSteel, 'metal', 'wh_rack');
        addCoverOBB(33.5, -26.0, 2.0, 1.5, 2.0, 0.12, MAT.crate, 'wood', 'wh_crate', { destructible: true, hp: 35 });
        addCoverOBB(33.5, -28.6, 1.9, 1.5, 1.9, -0.08, MAT.crate, 'wood', 'wh_crate', { destructible: true, hp: 35 });
        // Interior Catwalk along East Wall (y = 3.2m) + Smooth Stairs!
        addFloorSlab(37.6, -29.0, 3.8, 12.0, 3.2, 0.28, MAT.steelDeck, true);
        addStairRamp(37.6, -20.5, 3.2, 5.2, 0.0, 3.2, '-z');
        // High-Bay Industrial Shootable Lights & Roof
        [24, 32].forEach(lx => {
          const hb = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.6), MAT.lampTube);
          hb.position.set(lx, H - 0.45, -28); arenaGroup.add(hb);
          regShootableLight(hb, 'glass');
        });
        addFloorSlab(28.0, -28.0, 24.4, 20.4, H, 0.38, MAT.darkSteel, true);
      })();

      // =======================================================================
      // 3F) BUILDING 4: 2-STORY TACTICAL PRECINCT (South-West: x = -46..-24, z = +24..+42)
      // Enterable 1st & 2nd Floor, Booking Desk, Steel Cell Bars, Interior Stairs & Breakable Windows!
      // =======================================================================
      (function buildPrecinct() {
        const x0 = -46, x1 = -24, z0 = 24, z1 = 42; // 22m x 18m (center: -35, 33)
        const H1 = 4.2, H2 = 8.2, T = 0.56;
        const flr = new THREE.Mesh(new THREE.BoxGeometry(21.8, 0.12, 17.8), MAT.bldgTile);
        flr.position.set(-35, 0.06, 33); flr.receiveShadow = true; flr.userData.surfaceMat = 'concrete';
        arenaGroup.add(flr); coverMeshes.push(flr);

        // North Wall (Facing Cross Blvd, z = 24): Wide Open Door (x=-35) + 2 Breakable Glass Windows!
        addCoverOBB(-43.6, z0, 4.8, H1, T, 0, MAT.bldgExt, 'concrete', 'pc_wall');
        addCoverOBB(-39.2, z0, 4.0, 0.95, T, 0, MAT.bldgExt, 'concrete', 'pc_sill');
        addCoverOBB(-39.2, z0, 4.0, 0.95, T, 0, MAT.bldgExt, 'concrete', 'pc_hdr', { baseY: 3.25 });
        addBreakableGlass(-39.2, z0, 4.0, 2.30, 0.12, 0.95);
        addCoverOBB(-35.0, z0, 4.4, 1.0, T, 0, MAT.bldgExt, 'concrete', 'pc_door_hdr', { baseY: 3.2 });
        addCoverOBB(-30.8, z0, 4.0, 0.95, T, 0, MAT.bldgExt, 'concrete', 'pc_sill');
        addCoverOBB(-30.8, z0, 4.0, 0.95, T, 0, MAT.bldgExt, 'concrete', 'pc_hdr', { baseY: 3.25 });
        addBreakableGlass(-30.8, z0, 4.0, 2.30, 0.12, 0.95);
        addCoverOBB(-26.4, z0, 4.8, H1, T, 0, MAT.bldgExt, 'concrete', 'pc_wall');

        // East Wall (Facing Main Avenue, x = -24): Side Door (z=33) + Breakable Window!
        addCoverOBB(x1, 26.8, T, H1, 5.6, 0, MAT.bldgExt, 'concrete', 'pc_wall');
        addCoverOBB(x1, 33.0, T, 1.0, 4.0, 0, MAT.bldgExt, 'concrete', 'pc_door_hdr', { baseY: 3.2 });
        addCoverOBB(x1, 38.5, T, 0.95, 5.0, 0, MAT.bldgExt, 'concrete', 'pc_sill');
        addCoverOBB(x1, 38.5, T, 0.95, 5.0, 0, MAT.bldgExt, 'concrete', 'pc_hdr', { baseY: 3.25 });
        addBreakableGlass(x1, 38.5, 0.12, 2.30, 5.0, 0.95);
        // West & South Solid Walls
        addCoverOBB(x0, 33.0, T, H1, 18.0, 0, MAT.bldgExt, 'concrete', 'pc_wall');
        addCoverOBB(-35.0, z1, 22.0, H1, T, 0, MAT.bldgExt, 'concrete', 'pc_wall');

        // Modeled Interior: Booking Counter, Exact Steel Holding Cell Bar Hitboxes, Shootable Lights & Smooth Stairs to 2F!
        addCoverOBB(-33.5, 36.5, 6.2, 1.10, 1.35, 0, MAT.deskMat, 'wood', 'pc_desk');
        for (let b = 0; b < 6; b++) {
          const bz = 34.0 + b * 1.1;
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, H1, 6), MAT.darkSteel);
          bar.position.set(-40.5, H1 * 0.5, bz); bar.userData.surfaceMat = 'metal';
          arenaGroup.add(bar); coverMeshes.push(bar);
          coverBoxes.push({ cx: -40.5, cz: bz, hx: 0.10, hz: 0.10, cos: 1, sin: 0, yaw: 0, baseY: 0, topY: H1, label: 'cell_bar', matType: 'metal', destructible: false, broken: false });
        }
        [-31, -39].forEach(lx => {
          const l = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.35), MAT.lampTube);
          l.position.set(lx, H1 - 0.42, 33); arenaGroup.add(l);
          regShootableLight(l, 'glass');
        });
        addStairRamp(-43.6, 33.0, 3.2, 10.6, 0.0, H1, '+z');
        // 2F Slab (with stairwell opening on West side) + 2F Overlook Parapet & Breakable Sniper Windows!
        addFloorSlab(-32.8, 33.0, 17.6, 17.8, H1, 0.36, MAT.bldgTile, true);
        addFloorSlab(-43.6, 39.8,  4.8,  4.2, H1, 0.36, MAT.bldgTile, true);
        addCoverOBB(x1, 33.0, T, 1.05, 18.0, 0, MAT.bldgExt, 'concrete', 'pc2_sill', { baseY: H1 });
        addCoverOBB(x1, 33.0, T, 0.75, 18.0, 0, MAT.bldgExt, 'concrete', 'pc2_hdr',  { baseY: H2 - 0.75 });
        addBreakableGlass(x1, 33.0, 0.12, 2.20, 10.0, H1 + 1.05);
        addCoverOBB(x0, 33.0, T, 4.0, 18.0, 0, MAT.bldgExt, 'concrete', 'pc2_wall', { baseY: H1 });
        addCoverOBB(-35.0, z1, 22.0, 4.0, T, 0, MAT.bldgExt, 'concrete', 'pc2_wall', { baseY: H1 });
        addCoverOBB(-35.0, z0, 22.0, 1.15, T, 0, MAT.bldgExt, 'concrete', 'pc2_parapet', { baseY: H1 });
        addFloorSlab(-35.0, 33.0, 22.4, 18.4, H2, 0.36, MAT.concrete, true);
      })();

      // =======================================================================
      // 3G) BUILDING 5: INDUSTRIAL SERVICE HANGAR (South-East: x = +28..+56, z = +54..+76)
      // Dual 7.2m Bay Doors, Raised Control Room w/ Breakable Glass, Workbenches & Steel Crates!
      // =======================================================================
      (function buildHangar() {
        const x0 = 28, x1 = 56, z0 = 54, z1 = 76; // 28m x 22m (center: 42, 65)
        const H = 6.8, T = 0.58;
        const flr = new THREE.Mesh(new THREE.BoxGeometry(27.8, 0.12, 21.8), MAT.bldgTile);
        flr.position.set(42, 0.06, 65); flr.receiveShadow = true; flr.userData.surfaceMat = 'concrete';
        arenaGroup.add(flr); coverMeshes.push(flr);

        // North & South Walls with Massive 7.2m Open Hangar Bays!
        [z0, z1].forEach(zw => {
          addCoverOBB(33.2, zw, 10.4, H, T, 0, MAT.containerRust, 'metal', 'hg_wall');
          addCoverOBB(42.0, zw,  7.2, 2.2, T, 0, MAT.darkSteel, 'metal', 'hg_bay_hdr', { baseY: 4.6 });
          addCoverOBB(50.8, zw, 10.4, H, T, 0, MAT.containerRust, 'metal', 'hg_wall');
        });
        // West Wall (Door + 2 Breakable Glass Windows) & East Solid Wall
        addCoverOBB(x0, 56.8, T, H, 5.6, 0, MAT.containerRust, 'metal', 'hg_wall');
        addCoverOBB(x0, 61.8, T, 1.1, 4.4, 0, MAT.containerRust, 'metal', 'hg_sill');
        addCoverOBB(x0, 61.8, T, 3.4, 4.4, 0, MAT.containerRust, 'metal', 'hg_hdr', { baseY: 3.4 });
        addBreakableGlass(x0, 61.8, 0.12, 2.30, 4.4, 1.1);
        addCoverOBB(x0, 66.0, T, 3.4, 4.0, 0, MAT.containerRust, 'metal', 'hg_door_hdr', { baseY: 3.4 });
        addCoverOBB(x0, 71.8, T, H, 8.4, 0, MAT.containerRust, 'metal', 'hg_wall');
        addCoverOBB(x1, 65.0, T, H, 22.0, 0, MAT.containerRust, 'metal', 'hg_wall');

        // Interior Raised Control Deck + Smooth Stairs + Workbenches + Breakable Observation Window!
        addCoverOBB(35.0, 62.0, 2.4, 1.25, 5.6, 0, MAT.darkSteel, 'metal', 'hg_bench');
        addCoverOBB(35.0, 69.0, 2.0, 1.5, 2.0, 0.1, MAT.crate, 'wood', 'hg_crate', { destructible: true, hp: 35 });
        addFloorSlab(52.5, 63.3, 6.2, 12.6, 3.2, 0.28, MAT.steelDeck, true);
        addStairRamp(52.5, 71.8, 3.4, 5.6, 0.0, 3.2, '-z');
        addBreakableGlass(49.5, 63.0, 0.12, 2.20, 8.0, 3.2);
        [36, 48].forEach(lx => {
          const hb = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.6), MAT.warmLamp);
          hb.position.set(lx, H - 0.45, 65); arenaGroup.add(hb);
          regShootableLight(hb, 'glass');
        });
        addFloorSlab(42.0, 65.0, 28.4, 22.4, H, 0.38, MAT.darkSteel, true);
      })();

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
      buildSniperTower( 118, 0, -Math.PI / 2); // East Sniper Watchtower
      buildSniperTower(-118, 0,  Math.PI / 2); // West Sniper Watchtower
      buildSniperTower(0, -148, 0);            // North Sniper Watchtower
      buildSniperTower(0,  148, Math.PI);      // South Sniper Watchtower

      // =======================================================================
      // 4B) EXTRA TACTICAL HIDING SPOTS: ENTERABLE CONCRETE BUNKERS, GUARDHOUSES,
      //     CONTAINER MAZES & OUTER DISTRICT COMPOUNDS (Scaled for 2x & 4x Maps!)
      // =======================================================================
      function buildEnterableBunker(bx, bz, yaw = 0, w = 12, d = 10, h = 3.8) {
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const toW = (lx, lz) => [bx + lx * c + lz * s, bz - lx * s + lz * c];
        const T = 0.55;
        // Back wall, Left wall, Right wall, Front wall with 3.4m wide doorway + 2 peek slits!
        const [bwx, bwz] = toW(0, -d * 0.5);
        addCoverOBB(bwx, bwz, w, h, T, yaw, MAT.bldgExt, 'concrete', 'bunker_wall');
        const [lwx, lwz] = toW(-w * 0.5, 0);
        addCoverOBB(lwx, lwz, T, h, d, yaw, MAT.bldgExt, 'concrete', 'bunker_wall');
        const [rwx, rwz] = toW(w * 0.5, 0);
        addCoverOBB(rwx, rwz, T, h, d, yaw, MAT.bldgExt, 'concrete', 'bunker_wall');
        const sideW = (w - 3.6) * 0.5;
        const [flx, flz] = toW(-(1.8 + sideW * 0.5), d * 0.5);
        addCoverOBB(flx, flz, sideW, h, T, yaw, MAT.bldgExt, 'concrete', 'bunker_wall');
        const [frx, frz] = toW( (1.8 + sideW * 0.5), d * 0.5);
        addCoverOBB(frx, frz, sideW, h, T, yaw, MAT.bldgExt, 'concrete', 'bunker_wall');
        const [hdrx, hdrz] = toW(0, d * 0.5);
        addCoverOBB(hdrx, hdrz, 3.6, 0.9, T, yaw, MAT.bldgExt, 'concrete', 'bunker_hdr', { baseY: h - 0.9 });
        // Interior hiding partition + crate cover inside bunker!
        const [inX, inZ] = toW(w * 0.18, -0.6);
        addCoverOBB(inX, inZ, 2.8, 1.35, 1.2, yaw, MAT.sandbag, 'concrete', 'bunker_cover');
        // Solid roof slab (ceiling) so Boss missiles & gunfire can be dodged inside!
        const roofM = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.38, d + 0.6), MAT.concrete);
        roofM.position.set(bx, h + 0.19, bz); roofM.rotation.y = yaw;
        roofM.castShadow = true; roofM.receiveShadow = true; roofM.userData.surfaceMat = 'concrete';
        arenaGroup.add(roofM); coverMeshes.push(roofM);
        if (Math.abs(yaw) < 0.05 || Math.abs(Math.abs(yaw) - Math.PI) < 0.05) {
          ceilingSlabs.push({ minX: bx - w * 0.5, maxX: bx + w * 0.5, minZ: bz - d * 0.5, maxZ: bz + d * 0.5, bottomY: h, topY: h + 0.38 });
        }
      }

      // Inner Ring Tactical Hiding Bunkers & L-Shaped Ambush Alcoves (great for final circle & Boss cover!)
      [
        [  16,  -8, Math.PI],
        [ -16,   8, 0],
        [ -62, -14, Math.PI / 2],
        [  62,  14, -Math.PI / 2],
        [ -14, -76, 0],
        [  14,  76, Math.PI]
      ].forEach(([ax, az, yaw]) => {
        // L-shaped concrete ambush wall + sandbag hiding pocket
        addCoverOBB(ax, az, 5.2, 2.3, 0.55, yaw, MAT.concrete, 'concrete', 'ambush_wall');
        const sx = ax + Math.cos(yaw) * 2.4, sz = az - Math.sin(yaw) * 2.4;
        addCoverOBB(sx, sz, 0.55, 1.35, 3.6, yaw, MAT.sandbag, 'concrete', 'ambush_wing');
      });

      // Mid-Ring Enterable Concrete Bunkers (8 Bunkers around R = 185m..260m!)
      [
        [ 190,  110, Math.PI],
        [-190,  110, Math.PI],
        [ 190, -110, 0],
        [-190, -110, 0],
        [ 250,    0, -Math.PI / 2],
        [-250,    0,  Math.PI / 2],
        [   0,  250, Math.PI],
        [   0, -250, 0]
      ].forEach(([bx, bz, yaw]) => buildEnterableBunker(bx, bz, yaw, 13, 10, 3.9));

      // Outer 2x & 4x Districts: Enterable 2F Outposts, Bunkers, Silo Farms, Overpass Arches, Container Mazes & Street Cover!
      function buildOutpost2F(ox, oz) {
        // Enterable 14m x 12m 2-Story Tactical Outpost with Breakable Windows & Exterior Rooftop Stairs!
        const H = 4.2, T = 0.56, w = 14, d = 12;
        addCoverOBB(ox, oz - d * 0.5, w, H, T, 0, MAT.bldgExt, 'concrete', 'outpost_wall');
        addCoverOBB(ox - w * 0.5, oz, T, H, d, 0, MAT.bldgExt, 'concrete', 'outpost_wall');
        addCoverOBB(ox + w * 0.5, oz, T, H, d, 0, MAT.bldgExt, 'concrete', 'outpost_wall');
        // Front wall (+Z) with 3.8m doorway + 2 breakable glass windows
        addCoverOBB(ox - 4.4, oz + d * 0.5, 5.2, 1.0, T, 0, MAT.bldgExt, 'concrete', 'outpost_sill');
        addCoverOBB(ox - 4.4, oz + d * 0.5, 5.2, 1.0, T, 0, MAT.bldgExt, 'concrete', 'outpost_hdr', { baseY: 3.2 });
        addBreakableGlass(ox - 4.4, oz + d * 0.5, 4.6, 2.2, 0.12, 1.0);
        addCoverOBB(ox + 4.4, oz + d * 0.5, 5.2, 1.0, T, 0, MAT.bldgExt, 'concrete', 'outpost_sill');
        addCoverOBB(ox + 4.4, oz + d * 0.5, 5.2, 1.0, T, 0, MAT.bldgExt, 'concrete', 'outpost_hdr', { baseY: 3.2 });
        addBreakableGlass(ox + 4.4, oz + d * 0.5, 4.6, 2.2, 0.12, 1.0);
        addCoverOBB(ox, oz + d * 0.5, 3.8, 1.0, T, 0, MAT.bldgExt, 'concrete', 'outpost_door_hdr', { baseY: 3.2 });
        // Interior cover desk
        addCoverOBB(ox, oz - 1.5, 4.0, 1.15, 1.3, 0, MAT.deskMat, 'wood', 'outpost_desk');
        // Rooftop sniper deck + parapet cover + exterior staircase on East side!
        addFloorSlab(ox, oz, w + 0.5, d + 0.5, H, 0.36, MAT.concrete, true);
        addCoverOBB(ox, oz - d * 0.5, w, 1.15, 0.48, 0, MAT.concrete, 'concrete', 'outpost_parapet', { baseY: H });
        addCoverOBB(ox, oz + d * 0.5, w, 1.15, 0.48, 0, MAT.concrete, 'concrete', 'outpost_parapet', { baseY: H });
        addCoverOBB(ox - w * 0.5, oz, 0.48, 1.15, d, 0, MAT.concrete, 'concrete', 'outpost_parapet', { baseY: H });
        addStairRamp(ox + w * 0.5 + 1.8, oz, 3.0, 11.2, 0.0, H, '-z');
        addFloorSlab(ox + w * 0.5 + 1.8, oz - 6.2, 3.4, 2.6, H, 0.32, MAT.steelDeck, false);
      }

      function buildSiloCluster(sx, sz) {
        // Twin Industrial Fuel Silo Tanks + Concrete Blast Bund Wall (great flanking cover!)
        [-4.2, 4.2].forEach((off, idx) => {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 10.5, 16), idx === 0 ? MAT.steelDeck : MAT.containerRust);
          tank.position.set(sx + off, 5.25, sz); tank.castShadow = true; tank.receiveShadow = true;
          tank.userData.surfaceMat = 'metal';
          arenaGroup.add(tank); coverMeshes.push(tank);
          coverBoxes.push({ cx: sx + off, cz: sz, hx: 3.0, hz: 3.0, cos: 1, sin: 0, yaw: 0, baseY: 0, topY: 10.5, label: 'silo', matType: 'metal', destructible: false, broken: false });
        });
        addCoverOBB(sx, sz + 5.6, 13.0, 1.45, 0.9, 0, MAT.concrete, 'concrete', 'silo_bund');
        addCoverOBB(sx, sz - 5.6, 13.0, 1.45, 0.9, 0, MAT.concrete, 'concrete', 'silo_bund');
      }

      function buildOverpassArch(ax, az, alongX) {
        // Highway Overpass Viaduct Arch spanning across Main Avenues with thick cover pillars!
        const spanW = alongX ? 9.0 : 28.0;
        const spanD = alongX ? 28.0 : 9.0;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(spanW, 1.4, spanD), MAT.concrete);
        deck.position.set(ax, 7.6, az); deck.castShadow = true; deck.receiveShadow = true;
        deck.userData.surfaceMat = 'concrete'; arenaGroup.add(deck); coverMeshes.push(deck);
        [-12.5, 12.5].forEach(off => {
          const px = alongX ? ax : ax + off;
          const pz = alongX ? az + off : az;
          addCoverOBB(px, pz, 2.6, 7.0, 2.6, 0, MAT.concrete, 'concrete', 'overpass_pillar');
        });
        // Roadside Jersey barriers under the overpass!
        const bx1 = alongX ? ax : ax - 6.5, bz1 = alongX ? az - 6.5 : az;
        const bx2 = alongX ? ax : ax + 6.5, bz2 = alongX ? az + 6.5 : az;
        addCoverOBB(bx1, bz1, alongX ? 1.2 : 4.2, 1.25, alongX ? 4.2 : 1.2, 0, MAT.sandbag, 'concrete', 'road_cover');
        addCoverOBB(bx2, bz2, alongX ? 1.2 : 4.2, 1.25, alongX ? 4.2 : 1.2, 0, MAT.sandbag, 'concrete', 'road_cover');
      }

      // Highway Overpass Arches & Roadside Guard Cover along all 4 Main Avenues!
      const avenueDists = mapScale === 4 ? [210, 440, 720, 1020, 1260] : [200, 380, 560];
      avenueDists.forEach((d, idx) => {
        buildOverpassArch(0,  d, false);
        buildOverpassArch(0, -d, false);
        buildOverpassArch( d, 0, true);
        buildOverpassArch(-d, 0, true);
        // Alternating roadside military cover clusters between overpasses so avenues are packed with cover!
        const mid = d - 75;
        if (mid > 95) {
          addCoverOBB( 11,  mid, 2.4, 2.6, 8.5, 0.08, MAT.containerBlue, 'metal', 'road_container');
          addCoverOBB(-11, -mid, 2.4, 2.6, 8.5, -0.08, MAT.containerOlive, 'metal', 'road_container');
          addCoverOBB( mid,  11, 8.5, 2.6, 2.4, 0.08, MAT.containerRust, 'metal', 'road_container');
          addCoverOBB(-mid, -11, 8.5, 2.6, 2.4, -0.08, MAT.containerRed, 'metal', 'road_container');
        }
      });

      // =======================================================================
      // 4C) TALL VERTICAL LANDMARKS INSIDE THE PLAYABLE CITY:
      //     - 34m~68m Lit Urban Skyscrapers (with Enterable Ground Colonnade!)
      //     - 16.8m Climbable 4-Story Tactical Sniper High-Rises (Full Stairs to Roof!)
      //     - 44m~56m Construction Tower Cranes & Aviation-Beacon Radio Masts!
      // =======================================================================
      const beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
      const craneYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.45, roughness: 0.42 });

      function buildSkyscraperTower(tx, tz, w, d, h, styleIdx = 0) {
        const sMat = skylineMats[styleIdx % skylineMats.length];
        // Upper skyscraper tower shaft (y = 5.2 .. h) resting on 4 corner lobby pillars so players can run/hide underneath!
        const shaftH = h - 5.2;
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, shaftH, d), sMat);
        shaft.position.set(tx, 5.2 + shaftH * 0.5, tz);
        shaft.castShadow = true; shaft.receiveShadow = true;
        shaft.userData.surfaceMat = 'concrete';
        arenaGroup.add(shaft); coverMeshes.push(shaft);
        ceilingSlabs.push({ minX: tx - w * 0.5, maxX: tx + w * 0.5, minZ: tz - d * 0.5, maxZ: tz + d * 0.5, bottomY: 5.0, topY: 5.4 });
        // Solid central elevator core + 4 heavy corner columns (creates a cool enterable ground-floor lobby!)
        addCoverOBB(tx, tz, w * 0.46, 5.4, d * 0.46, 0, MAT.bldgExt, 'concrete', 'sky_core');
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
          addCoverOBB(tx + sx * (w * 0.5 - 1.2), tz + sz * (d * 0.5 - 1.2), 2.2, 5.4, 2.2, 0, MAT.concrete, 'concrete', 'sky_pillar');
        });
        // Stepped penthouse crown + twin antennas + shootable red aviation warning beacon on top!
        const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 4.2, d * 0.68), MAT.darkSteel);
        crown.position.set(tx, h + 2.1, tz); crown.userData.surfaceMat = 'metal'; arenaGroup.add(crown); coverMeshes.push(crown);
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.36, 12.0, 6), MAT.steelDeck);
        spire.position.set(tx, h + 10.2, tz); spire.userData.surfaceMat = 'metal'; arenaGroup.add(spire); coverMeshes.push(spire);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), beaconRedMat);
        beacon.position.set(tx, h + 16.4, tz); arenaGroup.add(beacon); regShootableLight(beacon, 'glass');
      }

      function buildClimbableHighRise(hx, hz) {
        // 4-Story (16.8m) Climbable Concrete Tactical Tower with Wrap-Around Exterior Stairs to 16.8m Rooftop Deck!
        const w = 13, d = 13, floorH = 4.2, floors = 4;
        const totalH = floorH * floors; // 16.8m!
        // Ground-to-4F solid core + breakable observation windows on 2F/3F
        addCoverOBB(hx, hz, w, totalH, d, 0, MAT.bldgExt, 'concrete', 'highrise_core');
        // Rooftop walkable sniper deck (y = 16.8m) + waist-high parapet walls on 3 sides!
        addFloorSlab(hx, hz, w + 0.6, d + 0.6, totalH, 0.38, MAT.concrete, true);
        addCoverOBB(hx, hz - d * 0.5, w, 1.2, 0.5, 0, MAT.concrete, 'concrete', 'hr_parapet', { baseY: totalH });
        addCoverOBB(hx, hz + d * 0.5, w, 1.2, 0.5, 0, MAT.concrete, 'concrete', 'hr_parapet', { baseY: totalH });
        addCoverOBB(hx - w * 0.5, hz, 0.5, 1.2, d, 0, MAT.concrete, 'concrete', 'hr_parapet', { baseY: totalH });
        // 4-Flight Exterior Switchback Staircase wrapping cleanly up to y = 16.8m!
        // Flight 1 (East side, -Z: 0 -> 4.2m) + Landing 1
        addStairRamp(hx + w * 0.5 + 1.7, hz, 3.0, 12.4, 0.0, 4.2, '-z');
        addFloorSlab(hx + w * 0.5 + 1.7, hz - d * 0.5 - 1.5, 3.4, 3.4, 4.2, 0.30, MAT.steelDeck, false);
        // Flight 2 (North side, -X: 4.2 -> 8.4m) + Landing 2
        addStairRamp(hx, hz - d * 0.5 - 1.7, 3.0, 12.4, 4.2, 8.4, '-x');
        addFloorSlab(hx - w * 0.5 - 1.5, hz - d * 0.5 - 1.5, 3.4, 3.4, 8.4, 0.30, MAT.steelDeck, false);
        // Flight 3 (West side, +Z: 8.4 -> 12.6m) + Landing 3
        addStairRamp(hx - w * 0.5 - 1.7, hz, 3.0, 12.4, 8.4, 12.6, '+z');
        addFloorSlab(hx - w * 0.5 - 1.5, hz + d * 0.5 + 1.5, 3.4, 3.4, 12.6, 0.30, MAT.steelDeck, false);
        // Flight 4 (South side, +X: 12.6 -> 16.8m) + Top Bridge onto Roof!
        addStairRamp(hx, hz + d * 0.5 + 1.7, 3.0, 12.4, 12.6, 16.8, '+x');
        addFloorSlab(hx + w * 0.5 + 1.4, hz + d * 0.5 + 1.4, 3.6, 3.6, 16.8, 0.30, MAT.steelDeck, false);
        addFloorSlab(hx + w * 0.5 + 0.6, hz + d * 0.5 - 1.4, 2.6, 3.2, 16.8, 0.30, MAT.steelDeck, false);
      }

      function buildTowerCrane(cx, cz, yaw = 0, h = 46) {
        const grp = new THREE.Group();
        grp.position.set(cx, 0, cz); grp.rotation.y = yaw;
        const mast = new THREE.Mesh(new THREE.BoxGeometry(2.4, h, 2.4), craneYellowMat);
        mast.position.y = h * 0.5; mast.castShadow = true; mast.userData.surfaceMat = 'metal'; grp.add(mast); coverMeshes.push(mast);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 3.6), MAT.darkSteel);
        cab.position.set(0, h - 1.6, 0); cab.userData.surfaceMat = 'metal'; grp.add(cab); coverMeshes.push(cab);
        const jib = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 46), craneYellowMat);
        jib.position.set(0, h + 0.8, 12); jib.castShadow = true; jib.userData.surfaceMat = 'metal'; grp.add(jib); coverMeshes.push(jib);
        const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 6.5), MAT.concrete);
        counter.position.set(0, h + 0.6, -13); counter.userData.surfaceMat = 'concrete'; grp.add(counter); coverMeshes.push(counter);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), beaconRedMat);
        tip.position.set(0, h + 3.2, 34); tip.userData.surfaceMat = 'glass'; grp.add(tip); coverMeshes.push(tip);
        arenaGroup.add(grp);
        addCoverOBB(cx, cz, 3.2, 6.0, 3.2, yaw, MAT.concrete, 'concrete', 'crane_base');
      }

      // Place Iconic Skyscrapers, Climbable 4F Sniper High-Rises & Giant Construction Cranes across the Playable City!
      const tallSkyscrapers = [
        // Inner Skyline Framing the Core Plaza (R = 95m..220m)
        [ -98,  -95, 22, 22, 54, 0],
        [  98,  -95, 24, 20, 62, 1],
        [ -98,  105, 20, 24, 48, 2],
        [ 108,  112, 24, 22, 58, 0],
        [-210, -190, 26, 24, 66, 1],
        [ 210, -190, 24, 26, 52, 2],
        [-210,  210, 26, 22, 60, 0],
        [ 210,  210, 24, 24, 68, 1],
        // Mid-Outer District High-Rises (R = 340m..580m)
        [-360, -240, 26, 26, 56, 2],
        [ 360, -240, 24, 26, 64, 0],
        [-360,  260, 26, 24, 50, 1],
        [ 360,  260, 28, 24, 62, 2],
        [-240,  460, 26, 24, 58, 0],
        [ 240,  460, 24, 26, 64, 1],
        [-240, -460, 26, 26, 54, 2],
        [ 240, -460, 24, 24, 60, 0]
      ];
      tallSkyscrapers.forEach(([x, z, w, d, h, si]) => buildSkyscraperTower(x, z, w, d, h, si));

      // Extra Ultra-Tall Skyscrapers in 4x Mega-City Outer Districts!
      if (mapScale === 4) {
        [
          [-680, -420, 30, 28, 72, 0], [ 680, -420, 28, 30, 66, 1],
          [-680,  420, 30, 28, 68, 2], [ 680,  420, 28, 30, 74, 0],
          [-420,  860, 28, 28, 64, 1], [ 420,  860, 30, 26, 70, 2],
          [-420, -860, 28, 28, 62, 0], [ 420, -860, 28, 30, 68, 1],
          [-960, -760, 32, 30, 76, 2], [ 960, -760, 30, 32, 72, 0],
          [-960,  760, 30, 30, 68, 1], [ 960,  760, 32, 28, 74, 2]
        ].forEach(([x, z, w, d, h, si]) => buildSkyscraperTower(x, z, w, d, h, si));
      }

      // 4 Climbable 16.8m 4-Story Tactical Sniper High-Rises (Walk ALL the way to the 16.8m roof!)
      [[ 78, -82], [-82,  78], [ 148, 152], [-148, -152]].forEach(([hx, hz]) => buildClimbableHighRise(hx, hz));
      if (mapScale === 4) {
        [[320, 520], [-320, 520], [320, -520], [-320, -520]].forEach(([hx, hz]) => buildClimbableHighRise(hx, hz));
      }

      // Giant 46m~54m Construction Tower Cranes framing the urban skyline!
      [[ 145, -145, 0.7, 48], [-155, 145, -0.8, 52], [ 440, 140, 1.2, 46], [-440, -140, -1.1, 50]].forEach(([cx, cz, yw, h]) => buildTowerCrane(cx, cz, yw, h));
      if (mapScale === 4) {
        [[ 820, 180, 0.5, 54], [-820, -180, -0.6, 52], [ 180, 920, 1.4, 50], [-180, -920, -1.3, 54]].forEach(([cx, cz, yw, h]) => buildTowerCrane(cx, cz, yw, h));
      }

      // Dense Multi-Ring Urban Compounds (2F Outposts, Bunkers, Silo Farms, Container Mazes, Watchtowers & Checkpoints!)
      const outerRings = mapScale === 4 ? [310, 480, 660, 860, 1080, 1280] : [295, 435, 575, 650];
      const cMats = [MAT.containerBlue, MAT.containerOlive, MAT.containerRust, MAT.containerRed];
      outerRings.forEach((ringR, rIdx) => {
        const count = rIdx === 0 ? 12 : (rIdx === 1 ? 16 : (rIdx === 2 ? 18 : 20));
        for (let k = 0; k < count; k++) {
          const ang = (k / count) * Math.PI * 2 + rIdx * 0.23;
          const cx = Math.cos(ang) * ringR;
          const cz = Math.sin(ang) * ringR;
          // Keep the 4 main avenues clear of central blockage!
          if (Math.abs(cx) < 22 || Math.abs(cz) < 22) continue;
          const mod = (k + rIdx) % 5;
          if (mod === 0) {
            buildOutpost2F(cx, cz);
          } else if (mod === 1) {
            buildEnterableBunker(cx, cz, -ang + Math.PI * 0.5, 14, 11, 4.0);
          } else if (mod === 2) {
            buildSiloCluster(cx, cz);
          } else if (mod === 3) {
            const y0 = -ang;
            addCoverOBB(cx, cz, 12.2, 3.1, 2.8, y0, cMats[(k + rIdx) % 4], 'metal', 'container');
            const lx = cx + Math.sin(y0) * 6.5, lz = cz + Math.cos(y0) * 6.5;
            addCoverOBB(lx, lz, 9.6, 3.1, 2.6, y0 + 0.55, cMats[(k + rIdx + 1) % 4], 'metal', 'container');
            addCoverOBB(cx - Math.sin(y0) * 5.2, cz - Math.cos(y0) * 5.2, 2.2, 1.5, 2.2, y0, MAT.crate, 'wood', 'crate', { destructible: true, hp: 35 });
          } else {
            // Elevated Watchtower or Fortified Trench!
            if (k % 2 === 0 && ringR < ARENA_RADIUS - 80) {
              buildSniperTower(cx, cz, -ang + Math.PI * 0.5);
            } else {
              addCoverOBB(cx, cz, 9.0, 1.38, 1.4, -ang + Math.PI * 0.5, MAT.sandbag, 'concrete', 'checkpoint');
              addCoverOBB(cx + Math.cos(ang) * 5.0, cz + Math.sin(ang) * 5.0, 5.2, 2.8, 1.2, -ang, MAT.concrete, 'concrete', 'checkpoint_wall');
              addCoverOBB(cx - Math.cos(ang) * 4.2, cz - Math.sin(ang) * 4.2, 2.0, 1.5, 2.0, -ang, MAT.crate, 'wood', 'crate', { destructible: true, hp: 35 });
            }
          }
        }
      });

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
        backWall.position.set(0, rH * 0.5, -rLen * 0.5); backWall.userData.surfaceMat = 'concrete';
        rGrp.add(deck, backWall); arenaGroup.add(rGrp);
        coverMeshes.push(deck, backWall);
        walkableSurfaces.push({
          cx: rx, cz: rz, hx: rW * 0.5 + 0.5, hz: rLen * 0.5 + 0.5,
          cos: Math.cos(-yaw), sin: Math.sin(-yaw),
          yLow: 0, yHigh: rH, isRamp: true, isJumpRamp: true
        });
      }

      // 6) CLEAN NON-OVERLAPPING STREET COVER (Zero overlaps with streets or the 3 Enterable Buildings!)
      const centerBarriers = [
        [  0,  34, 8.5, 1.32, 1.1,  0.0],
        [  0, -44, 8.5, 1.32, 1.1,  0.0],
        [-38,   0, 1.2, 1.32, 8.0,  0.0],
        [ 44,   0, 1.2, 1.32, 8.0,  0.0]
      ];
      centerBarriers.forEach(([x, z, w, h, d, yaw]) => addCoverOBB(x, z, w, h, d, yaw, MAT.concrete, 'concrete', 'barrier'));

      // 10 Angled Shipping Containers across the Expanded 720m Urban Yard (Zero Overlaps with Buildings/Streets!)
      const containers = [
        { x: -64, z:  64, yaw:  0.38, mat: MAT.containerBlue },
        { x:  74, z:  34, yaw: -0.44, mat: MAT.containerOlive },
        { x: -64, z: -56, yaw:  0.36, mat: MAT.containerRust },
        { x:  66, z: -56, yaw: -0.42, mat: MAT.containerRed },
        { x:   0, z:  92, yaw:  0.08, mat: MAT.containerOlive },
        { x:   0, z: -96, yaw: -0.08, mat: MAT.containerBlue },
        { x: -135, z: -85, yaw: 0.52, mat: MAT.containerRed },
        { x:  135, z: -85, yaw: -0.52, mat: MAT.containerRust },
        { x: -135, z:  95, yaw: -0.45, mat: MAT.containerOlive },
        { x:  135, z:  95, yaw:  0.45, mat: MAT.containerBlue }
      ];
      containers.forEach(c => {
        addCoverOBB(c.x, c.z, 12.2, 3.1, 2.8, c.yaw, c.mat, 'metal', 'container');
        const ox = c.x + Math.cos(c.yaw) * 7.6;
        const oz = c.z - Math.sin(c.yaw) * 7.6;
        addCoverOBB(ox, oz, 1.9, 1.5, 1.9, c.yaw + 0.18, MAT.crate, 'wood', 'crate', { destructible: true, hp: 38 });
      });

      // Sandbag Bunkers + REAL DYNAMIC PHYSICS TIRE STACKS (Bouncing/Rolling Rubber Tires!)
      const tireGeo = new THREE.TorusGeometry(0.55, 0.24, 8, 14); tireGeo.rotateX(Math.PI / 2);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.35;
        const sx = Math.cos(a) * 165, sz = Math.sin(a) * 165;
        addCoverOBB(sx, sz, 6.2, 1.28, 1.45, -a + Math.PI / 2, MAT.sandbag, 'concrete', 'sandbag');
        const tx = sx + Math.cos(a + 0.08) * 4.4, tz = sz + Math.sin(a + 0.08) * 4.4;
        for (let ty = 0; ty < 3; ty++) {
          const tm = new THREE.Mesh(tireGeo, MAT.tire);
          tm.position.set(tx + (ty === 2 ? 0.15 : 0), 0.24 + ty * 0.44, tz);
          addDynamicProp(tm, { halfExtents: new THREE.Vector3(0.68, 0.24, 0.68), radius: 0.68, mass: 12, restitution: 0.58, friction: 0.65, matType: 'wood', kind: 'tire' });
        }
      }

      // =======================================================================
      // 6B) INTERACTIVE RIGID-BODY PHYSICS PLAYGROUND PROPS ACROSS STREETS,
      //     OUTER SPAWN ROAD, BUNKERS & INDOOR COMPOUNDS!
      //     (Explosive Fuel Barrels, Steel Oil Drums, Crate Stacks, Traffic Cones & Tires!)
      // =======================================================================
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.52, metalness: 0.08 });
      const drumBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.62 });
      const barrelRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.40, metalness: 0.52 });
      const barrelStripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
      const coneGeo = new THREE.ConeGeometry(0.28, 0.78, 10);
      const drumGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.28, 14);
      const crateDynGeo = new THREE.BoxGeometry(1.05, 1.05, 1.05);

      const spawnDynamicBarrel = (x, y, z, explosive = false) => {
        const g = new THREE.Group();
        g.position.set(x, y + 0.64, z);
        const cyl = new THREE.Mesh(drumGeo, explosive ? barrelRedMat : drumBlueMat);
        g.add(cyl);
        if (explosive) {
          const band = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.22, 14), barrelStripeMat);
          g.add(band);
        }
        addDynamicProp(g, {
          halfExtents: new THREE.Vector3(0.46, 0.64, 0.46), radius: 0.48,
          mass: explosive ? 22 : 26, restitution: 0.36, friction: 0.60,
          matType: 'metal', destructible: explosive, explosive, hp: explosive ? 34 : 999,
          kind: explosive ? 'fuel_barrel' : 'oil_drum'
        });
      };
      const spawnDynamicCrate = (x, y, z) => {
        const m = new THREE.Mesh(crateDynGeo, MAT.crate);
        m.position.set(x, y + 0.525, z);
        addDynamicProp(m, {
          halfExtents: new THREE.Vector3(0.525, 0.525, 0.525), radius: 0.62,
          mass: 16, restitution: 0.26, friction: 0.78,
          matType: 'wood', destructible: true, hp: 48, kind: 'wood_crate'
        });
      };
      const spawnDynamicCone = (x, y, z) => {
        const m = new THREE.Mesh(coneGeo, coneMat);
        m.position.set(x, y + 0.39, z);
        addDynamicProp(m, {
          halfExtents: new THREE.Vector3(0.28, 0.39, 0.28), radius: 0.30,
          mass: 3.2, restitution: 0.45, friction: 0.65,
          matType: 'wood', destructible: false, kind: 'traffic_cone'
        });
      };

      // 1) Outer Spawn Approach Highway Props (Immediate physics interaction right where you spawn!)
      const spZ = ARENA_RADIUS - 56;
      [spZ - 16, spZ - 26, spZ - 42, spZ - 64].forEach((cz, idx) => {
        spawnDynamicCone(-6.5, 0, cz);
        spawnDynamicCone( 6.5, 0, cz);
        if (idx % 2 === 0) {
          spawnDynamicCrate(-9.5, 0, cz - 3);
          spawnDynamicCrate(-9.5, 1.06, cz - 3); // 2-high stack! Shoot bottom to topple top!
          spawnDynamicBarrel(9.2, 0, cz - 2, idx === 0);
        }
      });

      // 2) Central Plaza, Intersections & Building Entrance Physics Clusters!
      [
        [ 10, 12, true], [-10, -12, true], [ 14, -14, false], [-14, 14, false],
        [ 22, 16, true], [-20, -16, true], [ 24, -16, true], [-28, 22, true],
        [ 38, 52, true], [  0,  38, false], [  0, -40, false],
        [ 12, 200, true], [-12, 380, true], [ 12, 560, true]
      ].forEach(([bx, bz, isExp]) => {
        spawnDynamicBarrel(bx, 0, bz, isExp);
        spawnDynamicCrate(bx + 1.4, 0, bz + 0.6);
        spawnDynamicCrate(bx + 1.4, 1.06, bz + 0.6);
      });

      // 3) Traffic Cones along Central Crosswalks & Highway Overpasses!
      [-15, 15].forEach(z => {
        [-8, -4, 4, 8].forEach(x => spawnDynamicCone(x, 0, z));
      });
      // 4) Warehouse & Hangar Indoor Physics Crate Pyramids + Steel Oil Drums!
      [[27.0, 0.12, -26.0], [28.2, 0.12, -26.0], [27.6, 1.18, -26.0]].forEach(([x, y, z]) => spawnDynamicCrate(x, y, z));
      spawnDynamicBarrel(30.5, 0.12, -29.5, true);
      spawnDynamicBarrel(31.8, 0.12, -29.5, false);
      [[41.0, 0.12, 62.0], [42.2, 0.12, 62.0], [41.6, 1.18, 62.0]].forEach(([x, y, z]) => spawnDynamicCrate(x, y, z));
      spawnDynamicBarrel(44.2, 0.12, 64.5, true);

      // 4 Glowing Cyan Aerial Launch Jump Pads along the Wide Streets (Clear of buildings!)
      const jpBaseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 });
      const jpGlowMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
      const jpHoloMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
      [[0, -56], [0, 52], [-50, 0], [54, 0]].forEach(([jx, jz]) => {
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
      });

      // Destructible Wooden Crate Clusters along the Outer Speed Ring (smash through at 200km/h for pure dopamine!)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const cx = Math.cos(a) * 145, cz = Math.sin(a) * 145;
        addCoverOBB(cx, cz, 2.0, 1.5, 2.0, a, MAT.crate, 'wood', 'crate', { destructible: true, hp: 32 });
        addCoverOBB(cx + Math.cos(a + 0.04) * 2.4, cz + Math.sin(a + 0.04) * 2.4, 1.8, 1.4, 1.8, a + 0.3, MAT.crate, 'wood', 'crate', { destructible: true, hp: 32 });
      }

      // Distant Lit Vice Metropolis Skyline across the animated coastal ocean (uses ALL 8 facade suites + crowns!)
      const bGeo = new THREE.BoxGeometry(1, 1, 1);
      skylineMats.forEach((sMat, mi) => {
        const count = 8;
        const bInst = new THREE.InstancedMesh(bGeo, sMat, count);
        for (let i = 0; i < count; i++) {
          const idx = i * skylineMats.length + mi;
          const a = (idx / (count * skylineMats.length)) * Math.PI * 2;
          const dist = ARENA_RADIUS + 240 + (idx % 4) * 145;
          const h = 95 + ((idx * 37) % 210);
          dummy.position.set(Math.cos(a) * dist, h * 0.5 - 2, Math.sin(a) * dist);
          dummy.rotation.set(0, -a, 0);
          dummy.scale.set(34 + (idx % 3) * 16, h, 34 + ((idx * 2) % 3) * 14);
          dummy.updateMatrix();
          bInst.setMatrixAt(i, dummy.matrix);
        }
        bInst.instanceMatrix.needsUpdate = true;
        arenaGroup.add(bInst);
      });

      // Next-Gen Animated GLSL Hexagonal Tactical Storm Forcefield Wall (자기장)
      blueZone.wallMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 86, 80, 1, true), blueZoneFx.mat);
      blueZone.wallMesh.position.y = 43;
      blueZone.wallMesh.scale.set(blueZone.radius, 1, blueZone.radius);
      arenaGroup.add(blueZone.wallMesh);

      const bzRingMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.78,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      });
      blueZone.ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.988, 1.0, 80), bzRingMat);
      blueZone.ringMesh.rotation.x = -Math.PI / 2;
      blueZone.ringMesh.position.y = 0.06;
      blueZone.ringMesh.scale.set(blueZone.radius, blueZone.radius, 1);
      arenaGroup.add(blueZone.ringMesh);

      return { floorMesh, coverCount: coverBoxes.length };
    }

    /* -----------------------------------------------------------------------
       3. ZERO-TP BULLETPROOF FLOOR / CEILING / SUB-STEPPED 3D OBB COLLISION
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
            let t = 0;
            if (s.rampDir === '+z') t = (lz + s.hz) / (s.hz * 2);
            else if (s.rampDir === '+x') t = (lx + s.hx) / (s.hx * 2);
            else if (s.rampDir === '-x') t = (s.hx - lx) / (s.hx * 2);
            else t = (s.hz - lz) / (s.hz * 2); // default '-z'
            t = Math.max(0, Math.min(1, t));
            sy = s.yLow + (s.yHigh - s.yLow) * t;
            if (s.isJumpRamp && t > 0.82) onJumpLip = true;
          }
          // STRICT smooth step-up limit (<= 0.58m ONLY!) -> ZERO upward snapping/TP onto tall cover or 2nd floors!
          if (sy <= currentFootY + 0.58 && sy > bestY) bestY = sy;
        }
      }
      return { y: bestY, onJumpLip };
    }

    function getCeilingHeightAt(x, z, currentFootY = 0) {
      let lowestCeil = Infinity;
      for (let i = 0; i < ceilingSlabs.length; i++) {
        const c = ceilingSlabs[i];
        if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
          // Only ceilings strictly above our feet act as head-bump ceilings!
          if (c.bottomY > currentFootY + 0.45 && c.bottomY < lowestCeil) {
            lowestCeil = c.bottomY;
          }
        }
      }
      return lowestCeil;
    }

    function resolveCircleCollision(pos, radius, isCar = false, speed = 0, impulseVel = null, eyeHeight = 1.72) {
      let hitWall = false;
      let smashedCrate = false;
      const footY = isCar ? (pos.y || 0) : Math.max(0, (pos.y || eyeHeight) - eyeHeight);
      const headY = isCar ? (footY + 1.8) : (footY + Math.max(0.92, eyeHeight + 0.08));
      const maxR = isCar ? CAR_MAX_R : PLAYER_MAX_R;

      // 3-Iteration Multi-Wall Penetration Solver -> Smooth interior corners, ZERO jitter, ZERO TP!
      for (let iter = 0; iter < 3; iter++) {
        const dist = Math.hypot(pos.x, pos.z);
        if (dist > maxR) {
          const s = maxR / dist;
          pos.x *= s; pos.z *= s;
          hitWall = true;
        }

        let movedThisIter = false;
        for (let i = 0; i < coverBoxes.length; i++) {
          const b = coverBoxes[i];
          if (b.broken) continue;
          // True 3D vertical overlap test: skip if cleanly above OR cleanly below (e.g. walking under a door header or 2F wall!)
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
            // Clamp single-iteration push so corner math can never teleport a player!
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
      return { hitWall, smashedCrate };
    }

    // Sub-Stepped Swept Horizontal Movement -> Mathematically IMPOSSIBLE to tunnel/TP through walls even during 29 m/s Dash!
    function moveCircleWithCollision(pos, dx, dz, radius = 0.48, eyeHeight = 1.72) {
      const dist = Math.hypot(dx, dz);
      if (dist < 1e-6) return resolveCircleCollision(pos, radius, false, 0, null, eyeHeight);
      const steps = Math.max(1, Math.ceil(dist / 0.18));
      const sx = dx / steps, sz = dz / steps;
      let hitWall = false;
      for (let s = 0; s < steps; s++) {
        pos.x += sx;
        pos.z += sz;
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
      if (opts.sunDir && waterObj.uniforms.uSunDir) waterObj.uniforms.uSunDir.value.copy(opts.sunDir);
      if (opts.fogColor) waterObj.uniforms.uFogColor.value.copy(opts.fogColor);
      if (opts.fogDensity !== undefined) waterObj.uniforms.uFogDensity.value = opts.fogDensity;

      if (blueZoneFx && blueZoneFx.uniforms) {
        blueZoneFx.uniforms.uTime.value = tSec;
        blueZoneFx.uniforms.uRadius.value = blueZone.radius;
        blueZoneFx.uniforms.uUrgency.value = blueZone.shrinking ? 1.0 : (blueZone.phase >= 3 ? 0.65 : 0.15);
      }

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
      rebuildZonePhases();
      const startR = Math.round(ARENA_RADIUS * 0.97);
      blueZone.radius = startR;
      blueZone.startRadius = startR;
      blueZone.targetRadius = ZONE_PHASES[0].targetR;
      blueZone.phase = 0;
      blueZone.shrinking = false;
      blueZone.maxShrunk = false;
      blueZone.timer = ZONE_PHASES[0].wait;
      blueZone.dps = ZONE_PHASES[0].dps;
      blueZone.tickAcc = 0;
      if (blueZone.wallMesh) blueZone.wallMesh.scale.set(blueZone.radius, 1, blueZone.radius);
      if (blueZone.ringMesh) blueZone.ringMesh.scale.set(blueZone.radius, blueZone.radius, 1);
    }

    function updateBlueZone(dt, tSec, playerPos, onZoneDamage, onShrinkStart, onMaxShrink) {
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
              if (!blueZone.maxShrunk) {
                blueZone.maxShrunk = true;
                if (onMaxShrink) onMaxShrink();
              }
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
      return {
        outside,
        radius: blueZone.radius,
        targetRadius: blueZone.targetRadius,
        shrinking: blueZone.shrinking,
        timer: Math.max(0, blueZone.timer),
        phase: blueZone.phase + 1,
        maxShrunk: blueZone.maxShrunk
      };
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
      get ARENA_RADIUS() { return ARENA_RADIUS; },
      get PLAYER_MAX_R() { return PLAYER_MAX_R; },
      get CAR_MAX_R() { return CAR_MAX_R; },
      getMapScale: () => mapScale,
      setMapScale,
      buildArena,
      updateArena,
      resetBlueZone,
      updateBlueZone,
      getBlueZone: () => blueZone,
      getFloorHeightAt,
      getCeilingHeightAt,
      checkJumpPadAt,
      getJumpPads: () => jumpPads,
      resolveCircleCollision,
      moveCircleWithCollision,
      damageCoverMesh,
      getCoverBoxes: () => coverBoxes,
      getRaycastMeshes: () => coverMeshes.filter(m => m.visible !== false)
    };
  }

  window.ApexArena = {
    createArenaSystem
  };
})();
