/* =========================================================================
   APEX CIRCUIT 3D — 50 UNIQUE GTA-6 GRADE ARCHITECTURAL LANDMARKS & STRUCTURES
   Every single one of the 50 structures is a distinct, multi-part 3D build
   distributed organically across 6 Vice Metropolis city districts!
   ========================================================================= */
(() => {
  'use strict';

  function addM(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], cast = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.scale.set(scale[0], scale[1], scale[2]);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // Dynamic glowing architectural sign texture generator
  function makeSignTex(title, sub, bg1, bg2, accent, w = 512, h = 192) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, bg1); g.addColorStop(1, bg2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent; ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = accent; ctx.shadowBlur = 18;
    ctx.font = `900 ${Math.round(h * 0.34)}px Orbitron, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, w * 0.5, sub ? h * 0.42 : h * 0.52);
    if (sub) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(h * 0.16)}px Orbitron, sans-serif`;
      ctx.fillText(sub, w * 0.5, h * 0.76);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createLandmarkSystem(deps) {
    const { isMobileDevice, registerSharedMats, buildingMats } = deps;

    // Shared high-craft architectural PBR materials
    const M = {
      concrete:   new THREE.MeshStandardMaterial({ color: 0x454d5c, roughness: 0.84, metalness: 0.10 }),
      concreteLt: new THREE.MeshStandardMaterial({ color: 0x7a8596, roughness: 0.78, metalness: 0.08 }),
      concreteDk: new THREE.MeshStandardMaterial({ color: 0x202633, roughness: 0.82, metalness: 0.18 }),
      steel:      new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.34, metalness: 0.86 }),
      steelWhite: new THREE.MeshStandardMaterial({ color: 0xdde5f0, roughness: 0.32, metalness: 0.55 }),
      chrome:     new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.10, metalness: 0.96 }),
      gold:       new THREE.MeshStandardMaterial({ color: 0xd4a348, roughness: 0.22, metalness: 0.92 }),
      copper:     new THREE.MeshStandardMaterial({ color: 0xb46945, roughness: 0.34, metalness: 0.82 }),
      redPaint:   new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.35 }),
      bluePaint:  new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.35 }),
      yellowPaint:new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.28 }),
      tealPaint:  new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.44, metalness: 0.32 }),
      pastelPink: new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.55, metalness: 0.12 }),
      pastelMint: new THREE.MeshStandardMaterial({ color: 0x5eead4, roughness: 0.55, metalness: 0.12 }),
      pastelCream:new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.62, metalness: 0.08 }),
      brickRed:   new THREE.MeshStandardMaterial({ color: 0x7c2d23, roughness: 0.90, metalness: 0.05 }),
      wood:       new THREE.MeshStandardMaterial({ color: 0x6b442a, roughness: 0.88, metalness: 0.04 }),
      basalt:     new THREE.MeshStandardMaterial({ color: 0x181b24, roughness: 0.72, metalness: 0.28 }),
      glassBlue:  new THREE.MeshPhysicalMaterial({ color: 0x1e4068, emissive: 0x0d2642, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.45, clearcoat: 1.0, envMapIntensity: 1.9 }),
      glassClear: new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.06, metalness: 0.18, transparent: true, opacity: 0.46, clearcoat: 1.0, side: THREE.DoubleSide }),
      glassGold:  new THREE.MeshPhysicalMaterial({ color: 0x4a3b1a, emissive: 0x3a2a0d, emissiveIntensity: 0.45, roughness: 0.10, metalness: 0.62, clearcoat: 1.0, envMapIntensity: 1.8 }),
      waterPool:  new THREE.MeshStandardMaterial({ color: 0x0ea5b7, emissive: 0x06748a, emissiveIntensity: 0.45, roughness: 0.10, metalness: 0.2 }),
      // Tasteful architectural lighting & real-world accents (NO overpowering Tron neon spam!)
      neonCyan:   new THREE.MeshStandardMaterial({ color: 0x56d8c8, emissive: 0x22b8a6, emissiveIntensity: 0.85, roughness: 0.25 }),
      neonPink:   new THREE.MeshStandardMaterial({ color: 0xe86b92, emissive: 0xd94678, emissiveIntensity: 0.85, roughness: 0.25 }),
      neonAmber:  new THREE.MeshStandardMaterial({ color: 0xf5c048, emissive: 0xe69524, emissiveIntensity: 1.05, roughness: 0.22 }),
      neonBlue:   new THREE.MeshStandardMaterial({ color: 0x5ca4d9, emissive: 0x2b7ec2, emissiveIntensity: 0.85, roughness: 0.25 }),
      neonPurple: new THREE.MeshStandardMaterial({ color: 0xb672d6, emissive: 0x8e3ec4, emissiveIntensity: 0.85, roughness: 0.25 }),
      neonGreen:  new THREE.MeshStandardMaterial({ color: 0x38b878, emissive: 0x169c5b, emissiveIntensity: 0.90, roughness: 0.22 }),
      neonRed:    new THREE.MeshStandardMaterial({ color: 0xef3340, emissive: 0xdc1424, emissiveIntensity: 1.8, roughness: 0.18 }),
      neonWhite:  new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfff6e5, emissiveIntensity: 1.15, roughness: 0.20 }),
      warmWin:    new THREE.MeshStandardMaterial({ color: 0xffe4a8, emissive: 0xffb854, emissiveIntensity: 1.15, roughness: 0.22 }),
      beamCyan:   new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      beamPink:   new THREE.MeshBasicMaterial({ color: 0xf9a8d4, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      beamWarm:   new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      signGantry: new THREE.MeshStandardMaterial({ map: makeSignTex('DOWNTOWN ↗  OCEAN DR ↑', 'PORT VICE ↖   EXIT 01-06', '#0a3d24', '#0d4f2f', '#ffffff', 768, 192), emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.35 }),
      signHotel:  new THREE.MeshStandardMaterial({ map: makeSignTex('OCEAN PALACE', 'VICE BEACH RESORT & HOTEL', '#6e2845', '#9d3862', '#fde68a'), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.32 }),
      signDiner:  new THREE.MeshStandardMaterial({ map: makeSignTex('STARLIGHT DINER', 'OPEN 24 HOURS · DRIVE-IN', '#7c1d2a', '#991b1b', '#fef08a'), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.32 }),
      signGas:    new THREE.MeshStandardMaterial({ map: makeSignTex('NITRO FUEL 24H', '98 OCTANE · EXPRESS MART', '#1c2b3a', '#9a3412', '#fbbf24'), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.32 }),
      signShibuya:new THREE.MeshStandardMaterial({ map: makeSignTex('VICE SQUARE', 'DOWNTOWN ENTERTAINMENT', '#1e293b', '#9d174d', '#f8fafc', 512, 384), emissive: 0xffffff, emissiveIntensity: 0.65, roughness: 0.28 }),
      signClub:   new THREE.MeshStandardMaterial({ map: makeSignTex('CLUB PULSE', 'ROOFTOP LOUNGE & BAR', '#24143a', '#6b21a8', '#f5d0fe'), emissive: 0xffffff, emissiveIntensity: 0.60, roughness: 0.30 }),
      signPolice: new THREE.MeshStandardMaterial({ map: makeSignTex('VCPD PRECINCT', 'METROPOLITAN POLICE DEPT', '#0f2342', '#1e3a8a', '#f8fafc'), emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.35 }),
      signToll:   new THREE.MeshStandardMaterial({ map: makeSignTex('EXPRESS TOLL', 'AUTO PASS  ▼   ▼   ▼', '#162436', '#1e293b', '#4ade80', 768, 160), emissive: 0xffffff, emissiveIntensity: 0.48, roughness: 0.35 }),
      signWater:  new THREE.MeshStandardMaterial({ map: makeSignTex('VICE CITY', 'EST. 1986', '#334155', '#475569', '#f8fafc', 512, 256), emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.65 }),
      signDealer: new THREE.MeshStandardMaterial({ map: makeSignTex('APEX MOTORS', 'EXOTIC AUTO GALLERY', '#111827', '#1f2937', '#facc15'), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.28 })
    };
    ['signGantry', 'signHotel', 'signDiner', 'signGas', 'signShibuya', 'signClub', 'signPolice', 'signToll', 'signWater', 'signDealer'].forEach(k => {
      M[k].emissiveMap = M[k].map;
    });
    const bMat = (i) => (buildingMats && buildingMats.length) ? buildingMats[i % buildingMats.length] : M.glassBlue;
    registerSharedMats(M);

    // Animated landmark handles updated per frame
    const anims = {
      ferrisWheel: null,
      lighthouseBeam: null,
      monorailTrain: null,
      monorailBaseZ: 0,
      chopperRotor: null,
      clubBeams: [],
      flareFlame: null,
      radarDish: null,
      policeRed: null,
      policeBlue: null
    };

    /* =========================================================================
       50 COMPLETELY UNIQUE ARCHITECTURAL LANDMARK BUILDERS
       ========================================================================= */

    // 01. Cable-Stayed Suspension Bridge Tower North (Drive-through straddling highway!)
    function lm01_BridgeTowerNorth(roadW) {
      const g = new THREE.Group();
      const hw = roadW * 0.5 + 3.2;
      const towerH = 92;
      [-1, 1].forEach(s => {
        // Inclined A-frame concrete/steel tower legs rising 92m above deck
        const leg = new THREE.CylinderGeometry(1.6, 3.0, towerH, 8);
        addM(g, leg, M.steelWhite, [s * (hw + 2.2), towerH * 0.42 - 14, 0], [0, 0, s * 0.085]);
        addM(g, new THREE.BoxGeometry(0.45, towerH * 0.85, 0.45), M.neonCyan, [s * (hw - 0.6), towerH * 0.42 - 12, 1.6], [0, 0, s * 0.085], [1, 1, 1], false);
        // Aviation red beacon at crown
        addM(g, new THREE.SphereGeometry(1.1, 10, 8), M.neonRed, [s * (hw * 0.36), towerH * 0.88 - 10, 0], [0, 0, 0], [1, 1, 1], false);
        // Fanned Stay Cables sweeping down to deck along +Z and -Z!
        for (let k = 1; k <= 7; k++) {
          const topY = 26 + k * 7.6;
          const deckZ = k * 14.5;
          [-1, 1].forEach(dz => {
            const p0 = new THREE.Vector3(s * (hw * 0.62), topY, 0);
            const p1 = new THREE.Vector3(s * (hw - 0.4), 1.5, dz * deckZ);
            const c = new THREE.LineCurve3(p0, p1);
            addM(g, new THREE.TubeGeometry(c, 2, 0.16, 5, false), M.chrome, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
          });
        }
      });
      // Triple horizontal structural crossbeams + glowing arch crown
      [22, 48, 72].forEach((y, idx) => {
        const w = (hw * 2 + 4) * (1 - idx * 0.24);
        addM(g, new THREE.BoxGeometry(w, 3.2, 3.6), M.steelWhite, [0, y, 0]);
        addM(g, new THREE.BoxGeometry(w + 0.4, 0.55, 3.9), M.neonBlue, [0, y, 0], [0, 0, 0], [1, 1, 1], false);
      });
      return g;
    }

    // 02. Cable-Stayed Suspension Bridge Tower South (Curved Harp-Arch Pylon)
    function lm02_BridgeTowerSouth(roadW) {
      const g = new THREE.Group();
      const hw = roadW * 0.5 + 3.4;
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-hw - 3, -18, 0),
        new THREE.Vector3(-hw - 1, 26, 0),
        new THREE.Vector3(-hw * 0.55, 62, 0),
        new THREE.Vector3(0, 76, 0),
        new THREE.Vector3(hw * 0.55, 62, 0),
        new THREE.Vector3(hw + 1, 26, 0),
        new THREE.Vector3(hw + 3, -18, 0)
      ]);
      addM(g, new THREE.TubeGeometry(archCurve, 28, 2.2, 10, false), M.steelWhite);
      addM(g, new THREE.TubeGeometry(archCurve, 28, 0.42, 6, false), M.neonPink, [0, 0, 2.3], [0, 0, 0], [1, 1, 1], false);
      for (let k = 1; k <= 6; k++) {
        [-1, 1].forEach(s => {
          [-1, 1].forEach(dz => {
            const p0 = new THREE.Vector3(s * (hw * (1.0 - k * 0.08)), 22 + k * 7.8, 0);
            const p1 = new THREE.Vector3(s * (hw - 0.5), 1.4, dz * k * 14);
            addM(g, new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 2, 0.15, 5, false), M.chrome, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
          });
        });
      }
      addM(g, new THREE.SphereGeometry(1.1, 10, 8), M.neonRed, [0, 78.5, 0], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 03. Vice Eye Giant Rotating Ferris Wheel (16 Illuminated Glass Gondolas!)
    function lm03_FerrisWheel() {
      const g = new THREE.Group();
      const R = 36;
      const hubY = 44;
      // Heavy steel A-frame support legs + boarding platform
      addM(g, new THREE.BoxGeometry(28, 4, 18), M.concrete, [0, 2, 0]);
      [-1, 1].forEach(sz => {
        [-1, 1].forEach(sx => {
          const c = new THREE.LineCurve3(new THREE.Vector3(sx * 16, 2, sz * 6.5), new THREE.Vector3(0, hubY, sz * 3.8));
          addM(g, new THREE.TubeGeometry(c, 4, 1.15, 8, false), M.steelWhite);
        });
      });
      const wheelGrp = new THREE.Group();
      wheelGrp.position.set(0, hubY, 0);
      g.add(wheelGrp);
      [-2.2, 2.2].forEach(z => {
        addM(wheelGrp, new THREE.TorusGeometry(R, 0.72, 8, 48), M.steelWhite, [0, 0, z]);
        addM(wheelGrp, new THREE.TorusGeometry(R - 3.2, 0.32, 6, 48), z > 0 ? M.neonCyan : M.neonPink, [0, 0, z], [0, 0, 0], [1, 1, 1], false);
      });
      // Center illuminated hub + 16 radial spokes + 16 glowing passenger gondolas
      addM(wheelGrp, new THREE.CylinderGeometry(4.2, 4.2, 7.5, 16), M.neonPink, [0, 0, 0], [Math.PI / 2, 0, 0]);
      const gondGeo = new THREE.SphereGeometry(2.2, 10, 8);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const spoke = new THREE.BoxGeometry(0.32, R * 2, 0.32);
        if (i < 8) addM(wheelGrp, spoke, M.steel, [0, 0, 0], [0, 0, a], [1, 1, 1], false);
        const gx = Math.cos(a) * R, gy = Math.sin(a) * R;
        addM(wheelGrp, gondGeo, i % 2 === 0 ? M.glassClear : M.neonAmber, [gx, gy, 0], [0, 0, 0], [1, 1.15, 1.4], false);
      }
      anims.ferrisWheel = wheelGrp;
      return g;
    }

    // 04. Apex Arena Mega-Stadium (Elliptical Ribbed Roof + Corner Floodlight Towers)
    function lm04_MegaStadium() {
      const g = new THREE.Group();
      const bowl = new THREE.CylinderGeometry(52, 44, 24, 32, 1, true);
      addM(g, bowl, M.concreteLt, [0, 12, 0], [0, 0, 0], [1.22, 1, 0.88]);
      // Ribbed cantilevered roof halo
      const halo = new THREE.TorusGeometry(48, 3.8, 10, 36);
      halo.rotateX(Math.PI / 2);
      addM(g, halo, M.steelWhite, [0, 25, 0], [0, 0, 0], [1.22, 1, 0.88]);
      addM(g, new THREE.TorusGeometry(48, 0.85, 8, 36), M.neonCyan, [0, 27.6, 0], [Math.PI / 2, 0, 0], [1.22, 0.88, 1], false);
      addM(g, new THREE.TorusGeometry(51, 0.75, 8, 36), M.neonPink, [0, 14, 0], [Math.PI / 2, 0, 0], [1.22, 0.88, 1], false);
      // Glowing interior stadium pitch glow
      const pitch = new THREE.CircleGeometry(40, 32); pitch.rotateX(-Math.PI / 2);
      addM(g, pitch, M.neonGreen, [0, 4.5, 0], [0, 0, 0], [1.18, 1, 0.84], false);
      // 4 Towering Corner Floodlight Masts
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const x = Math.cos(a) * 58, z = Math.sin(a) * 44;
        addM(g, new THREE.CylinderGeometry(0.9, 1.6, 46, 8), M.steel, [x, 23, z]);
        addM(g, new THREE.BoxGeometry(9, 4, 2), M.neonWhite, [x, 46, z], [0.4, -a, 0], [1, 1, 1], false);
      }
      return g;
    }

    // 05. Starlight Broadcast Needle Tower (Skytree / CN Tower Observation Needle)
    function lm05_BroadcastTower() {
      const g = new THREE.Group();
      addM(g, new THREE.CylinderGeometry(11, 20, 18, 8), M.concreteDk, [0, 9, 0]);
      addM(g, new THREE.CylinderGeometry(5.5, 11.5, 125, 8), M.steelWhite, [0, 76, 0]);
      // Dual Glowing Glass Observation Pods
      addM(g, new THREE.CylinderGeometry(16.5, 13.5, 11, 16), M.glassBlue, [0, 112, 0]);
      addM(g, new THREE.TorusGeometry(16.8, 0.75, 8, 24), M.neonCyan, [0, 117, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.CylinderGeometry(11.5, 9.5, 8, 16), M.glassBlue, [0, 136, 0]);
      addM(g, new THREE.TorusGeometry(11.8, 0.65, 8, 24), M.neonPink, [0, 140, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
      // Spire Needle + Aviation Beacon
      addM(g, new THREE.CylinderGeometry(0.35, 3.2, 62, 8), M.chrome, [0, 170, 0]);
      addM(g, new THREE.SphereGeometry(1.4, 10, 8), M.neonRed, [0, 202, 0], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 06. Neon Glass Skybridge Overpass (Drive-under futuristic glass pedestrian arch!)
    function lm06_GlassSkybridge(roadW) {
      const g = new THREE.Group();
      const hw = roadW * 0.5 + 8.5;
      // Twin Flanking Glass Elevator/Lobby Towers
      [-hw, hw].forEach(x => {
        addM(g, new THREE.BoxGeometry(11, 34, 14), bMat(0), [x, 17, 0]);
        addM(g, new THREE.BoxGeometry(11.6, 0.8, 14.6), M.neonCyan, [x, 34.4, 0], [0, 0, 0], [1, 1, 1], false);
      });
      // Elevated Glass Skywalk Tube spanning OVER the highway at y=15m
      const span = hw * 2 - 4;
      addM(g, new THREE.BoxGeometry(span, 5.4, 7.6), M.glassClear, [0, 16.5, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(span, 1.1, 8.2), M.steel, [0, 13.4, 0]);
      addM(g, new THREE.BoxGeometry(span, 0.9, 8.2), M.steel, [0, 19.6, 0]);
      for (let i = -3; i <= 3; i++) {
        addM(g, new THREE.TorusGeometry(4.2, 0.28, 6, 16, Math.PI), M.neonCyan, [i * (span / 7), 15.8, 0], [0, Math.PI / 2, 0], [1, 1, 1], false);
      }
      return g;
    }

    // 07. Apex Control Tower & Rotating Airport Radar Dome
    function lm07_AirportControlTower() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(22, 10, 18), M.concrete, [0, 5, 0]);
      addM(g, new THREE.CylinderGeometry(4.8, 6.4, 48, 10), M.concreteLt, [0, 32, 0]);
      // Cantilevered slanted ATC Glass Observation Cab
      addM(g, new THREE.CylinderGeometry(11.5, 7.2, 7.5, 12), M.glassBlue, [0, 59, 0]);
      addM(g, new THREE.CylinderGeometry(12.2, 11.8, 1.6, 12), M.steelWhite, [0, 63.5, 0]);
      addM(g, new THREE.TorusGeometry(12.0, 0.45, 6, 20), M.neonGreen, [0, 55.2, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
      // Rotating Radar Dish on Roof
      const dishGrp = new THREE.Group(); dishGrp.position.set(0, 67.5, 0); g.add(dishGrp);
      addM(dishGrp, new THREE.CylinderGeometry(0.6, 0.8, 4.5, 8), M.steel, [0, -1, 0]);
      addM(dishGrp, new THREE.BoxGeometry(9.5, 2.2, 0.9), M.steelWhite, [0, 1.4, 0]);
      addM(dishGrp, new THREE.BoxGeometry(9.8, 0.4, 1.1), M.neonAmber, [0, 1.4, 0], [0, 0, 0], [1, 1, 1], false);
      anims.radarDish = dishGrp;
      return g;
    }

    // 08. Cyber Archway Highway Tunnel Portal Gallery (Drive-THROUGH glowing rib tunnel!)
    function lm08_CyberTunnelGallery(roadW) {
      const g = new THREE.Group();
      const hw = roadW * 0.5 + 2.4;
      const len = 58;
      // Side structural concrete walls + overhead translucent roof deck
      [-hw, hw].forEach(x => {
        addM(g, new THREE.BoxGeometry(2.6, 12.5, len), M.concreteDk, [x, 6.25, 0]);
        addM(g, new THREE.BoxGeometry(0.35, 0.55, len), M.neonCyan, [x + (x > 0 ? -1.4 : 1.4), 3.6, 0], [0, 0, 0], [1, 1, 1], false);
      });
      // 9 Sculpted Illuminated Overhead Arch Ribs
      for (let i = -4; i <= 4; i++) {
        const z = i * 6.8;
        const ribCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-hw, 12.2, z),
          new THREE.Vector3(-hw * 0.65, 16.2, z),
          new THREE.Vector3(0, 17.6, z),
          new THREE.Vector3(hw * 0.65, 16.2, z),
          new THREE.Vector3(hw, 12.2, z)
        ]);
        addM(g, new THREE.TubeGeometry(ribCurve, 14, 0.68, 6, false), M.steel);
        addM(g, new THREE.TubeGeometry(ribCurve, 14, 0.24, 6, false), i % 2 === 0 ? M.neonPink : M.neonCyan, [0, -0.75, 0], [0, 0, 0], [1, 1, 1], false);
      }
      return g;
    }

    // 09. Giant Illuminated Hillside Sign ("APEX" — Vinewood / Hollywood Style!)
    function lm09_ApexHillsideSign() {
      const g = new THREE.Group();
      // Steel truss scaffolding + glowing monumental block letters A-P-E-X
      const letters = [
        // A
        [[-22, 16, 0, 2.2, 22, 0.24], [-15, 16, 0, 2.2, 22, -0.24], [-18.5, 12, 0, 7.5, 2.2, 0]],
        // P
        [[-7, 16, 0, 2.4, 22, 0], [-2.5, 25.5, 0, 8.5, 2.4, 0], [-2.5, 17.0, 0, 8.5, 2.4, 0], [1.4, 21.2, 0, 2.4, 10, 0]],
        // E
        [[7, 16, 0, 2.4, 22, 0], [11.8, 25.6, 0, 9.5, 2.4, 0], [11.0, 16.0, 0, 8.0, 2.4, 0], [11.8, 6.4, 0, 9.5, 2.4, 0]],
        // X
        [[23.5, 16, 0, 2.4, 24, 0.36], [23.5, 16, 0, 2.4, 24, -0.36]]
      ];
      letters.forEach(parts => {
        parts.forEach(([x, y, z, w, h, rz]) => {
          addM(g, new THREE.BoxGeometry(w, h, 1.4), M.neonWhite, [x, y, z], [0, 0, rz], [1, 1, 1], false);
          addM(g, new THREE.BoxGeometry(w * 0.4, h * 0.9, 0.8), M.steel, [x, y - 2, z - 2.4], [0.22, 0, 0]);
        });
      });
      // Monumental illuminated concrete terrace base
      addM(g, new THREE.BoxGeometry(58, 5.2, 7.5), M.concreteDk, [1, 2.6, -1]);
      addM(g, new THREE.BoxGeometry(56, 0.65, 0.65), M.neonAmber, [1, 5.5, 2.6], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 10. Elevated Monorail Viaduct & Moving Mag-Lev Train
    function lm10_MonorailViaduct() {
      const g = new THREE.Group();
      const len = 140;
      // Sculpted Concrete T-Piers + Elevated Guideway Beam
      for (let z = -60; z <= 60; z += 30) {
        addM(g, new THREE.CylinderGeometry(1.4, 1.9, 16, 8), M.concrete, [0, 8, z]);
        addM(g, new THREE.BoxGeometry(6.8, 1.8, 2.6), M.concreteLt, [0, 16.2, z]);
      }
      addM(g, new THREE.BoxGeometry(2.8, 2.2, len), M.concreteLt, [0, 17.8, 0]);
      addM(g, new THREE.BoxGeometry(3.1, 0.35, len), M.neonCyan, [0, 17.8, 0], [0, 0, 0], [1, 1, 1], false);
      // Sleek 3-Car Illuminated Mag-Lev Monorail Train (Animated!)
      const train = new THREE.Group();
      train.position.set(0, 20.6, 0);
      [-11, 0, 11].forEach(cz => {
        addM(train, new THREE.BoxGeometry(3.4, 3.2, 9.8), M.steelWhite, [0, 0, cz]);
        addM(train, new THREE.BoxGeometry(3.55, 1.1, 8.6), M.neonBlue, [0, 0.4, cz], [0, 0, 0], [1, 1, 1], false);
      });
      addM(train, new THREE.BoxGeometry(2.8, 0.6, 0.5), M.neonWhite, [0, -0.4, 16.1], [0, 0, 0], [1, 1, 1], false);
      addM(train, new THREE.BoxGeometry(2.8, 0.6, 0.5), M.neonRed, [0, -0.4, -16.1], [0, 0, 0], [1, 1, 1], false);
      g.add(train);
      anims.monorailTrain = train;
      return g;
    }

    // 11. Art-Deco Pastel Neon Grand Hotel ("OCEAN PALACE")
    function lm11_ArtDecoHotel() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(36, 26, 22), M.pastelCream, [0, 13, 0]);
      addM(g, new THREE.BoxGeometry(22, 38, 18), M.pastelPink, [0, 19, -1]);
      addM(g, new THREE.BoxGeometry(10, 48, 12), M.pastelMint, [0, 24, -1]);
      // Vertical Art-Deco neon fins & curved porte-cochere awning
      [-12, 0, 12].forEach(x => addM(g, new THREE.BoxGeometry(0.65, 34, 1.2), M.neonPink, [x, 22, 11.2], [0, 0, 0], [1, 1, 1], false));
      addM(g, new THREE.BoxGeometry(18, 1.2, 7.5), M.pastelMint, [0, 6.2, 14]);
      addM(g, new THREE.BoxGeometry(18.4, 0.4, 7.8), M.neonCyan, [0, 6.8, 14], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(18, 6.8, 0.8), M.signHotel, [0, 32, 9.6], [0, 0, 0], [1, 1, 1], false);
      for (let r = 0; r < 4; r++) addM(g, new THREE.BoxGeometry(32, 1.5, 0.4), M.warmWin, [0, 9 + r * 5, 11.1], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 12. Luxury Superyacht Docked at Marina Pier
    function lm12_Superyacht() {
      const g = new THREE.Group();
      // Wooden marina dock pier + bollards
      addM(g, new THREE.BoxGeometry(7, 1.4, 48), M.wood, [-11, 1.1, 0]);
      for (let z = -20; z <= 20; z += 10) addM(g, new THREE.CylinderGeometry(0.4, 0.45, 2.2, 8), M.steel, [-8.5, 2.4, z]);
      // Sleek multi-deck white yacht hull + bow taper + tinted bridge
      addM(g, new THREE.BoxGeometry(10.5, 4.2, 34), M.steelWhite, [0, 2.2, 0]);
      const bow = new THREE.ConeGeometry(5.6, 12, 4); bow.rotateX(Math.PI / 2); bow.rotateZ(Math.PI / 4);
      addM(g, bow, M.steelWhite, [0, 2.4, 22.5], [0, 0, 0], [1.3, 0.65, 1]);
      addM(g, new THREE.BoxGeometry(8.2, 3.6, 22), M.steelWhite, [0, 6.0, -2]);
      addM(g, new THREE.BoxGeometry(8.5, 1.4, 18), M.glassBlue, [0, 6.4, -1]);
      addM(g, new THREE.BoxGeometry(6.2, 2.6, 11), M.steelWhite, [0, 9.0, -4]);
      addM(g, new THREE.CylinderGeometry(0.3, 0.6, 9, 8), M.chrome, [0, 14, -4]);
      // Turquoise underwater yacht stern glow
      addM(g, new THREE.BoxGeometry(11.6, 0.45, 36), M.neonCyan, [0, 0.35, 0], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 13. Coastal Lighthouse with Rotating Volumetric Searchlight Beam
    function lm13_Lighthouse() {
      const g = new THREE.Group();
      addM(g, new THREE.CylinderGeometry(11, 14, 4, 12), M.concrete, [0, 2, 0]);
      // Red & White Alternating Striped Tapered Tower
      for (let i = 0; i < 6; i++) {
        const rB = 6.2 - i * 0.52, rT = 6.2 - (i + 1) * 0.52;
        addM(g, new THREE.CylinderGeometry(rT, rB, 6.5, 16), i % 2 === 0 ? M.steelWhite : M.redPaint, [0, 6.5 + i * 6.5, 0]);
      }
      // Gallery Balcony + Glowing Lantern Room + Dome Roof
      addM(g, new THREE.CylinderGeometry(4.6, 4.2, 1.2, 16), M.steel, [0, 42.6, 0]);
      addM(g, new THREE.CylinderGeometry(3.2, 3.2, 5.2, 14), M.neonAmber, [0, 45.8, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.ConeGeometry(3.8, 3.6, 14), M.redPaint, [0, 50.2, 0]);
      // Rotating 360° Volumetric Searchlight Cones!
      const beamGrp = new THREE.Group(); beamGrp.position.set(0, 45.8, 0); g.add(beamGrp);
      const cone = new THREE.ConeGeometry(16, 110, 16, 1, true);
      cone.translate(0, -55, 0); cone.rotateX(Math.PI / 2);
      addM(beamGrp, cone, M.beamWarm, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
      addM(beamGrp, cone, M.beamWarm, [0, 0, 0], [0, Math.PI, 0], [1, 1, 1], false);
      anims.lighthouseBeam = beamGrp;
      return g;
    }

    // 14. Miami Beachfront Lifeguard Tower & Surf Shack
    function lm14_LifeguardTower() {
      const g = new THREE.Group();
      // Wooden Stilt Pilings + Deck + Pastel Booth + Pitched Roof
      [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]].forEach(([x, z]) => {
        addM(g, new THREE.CylinderGeometry(0.32, 0.36, 7, 8), M.wood, [x, 3.5, z]);
      });
      addM(g, new THREE.BoxGeometry(9.5, 0.6, 9.5), M.wood, [0, 6.8, 0]);
      addM(g, new THREE.BoxGeometry(6.6, 5.4, 6.6), M.pastelMint, [0, 9.8, 0]);
      addM(g, new THREE.BoxGeometry(6.9, 1.8, 6.9), M.warmWin, [0, 10.6, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.ConeGeometry(6.4, 3.6, 4), M.pastelPink, [0, 14.3, 0], [0, Math.PI / 4, 0]);
      // Colorful Leaning Surfboards
      [M.neonCyan, M.neonPink, M.neonAmber].forEach((mt, i) => {
        addM(g, new THREE.BoxGeometry(0.75, 4.4, 0.16), mt, [5.6 + i * 1.1, 2.2, 2.8], [0.22, 0.2, 0.12], [1, 1, 1], false);
      });
      return g;
    }

    // 15. Retro Chrome Neon Drive-In Diner ("STARLIGHT DINER")
    function lm15_RetroDiner() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(26, 6.8, 14), M.chrome, [0, 3.4, 0]);
      addM(g, new THREE.BoxGeometry(26.6, 2.2, 14.6), M.warmWin, [0, 3.6, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(28.5, 1.4, 16.5), M.redPaint, [0, 7.2, 0]);
      addM(g, new THREE.BoxGeometry(29.0, 0.42, 17.0), M.neonCyan, [0, 7.9, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(29.0, 0.42, 17.0), M.neonPink, [0, 6.5, 0], [0, 0, 0], [1, 1, 1], false);
      // Giant Rooftop Sign
      addM(g, new THREE.BoxGeometry(16, 5.8, 0.8), M.signDiner, [0, 12.2, 4.5], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 16. Tropical Botanical Glass Conservatory Dome
    function lm16_BotanicalDome() {
      const g = new THREE.Group();
      addM(g, new THREE.CylinderGeometry(24, 25, 4.5, 24), M.concreteLt, [0, 2.25, 0]);
      const dome = new THREE.SphereGeometry(23.5, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
      addM(g, dome, M.glassClear, [0, 4.4, 0], [0, 0, 0], [1, 0.92, 1], false);
      // Glowing Geodesic Steel Ribs
      for (let i = 0; i < 6; i++) {
        addM(g, new THREE.TorusGeometry(23.6, 0.35, 6, 28, Math.PI), M.steelWhite, [0, 4.4, 0], [0, (i / 6) * Math.PI, 0], [1, 0.92, 1], false);
      }
      // Illuminated lush emerald inner core
      addM(g, new THREE.CylinderGeometry(14, 17, 10, 12), M.neonGreen, [0, 9.5, 0], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 17. Sunset Rooftop Infinity Pool Beach Club
    function lm17_InfinityPoolClub() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(30, 10, 22), M.steelWhite, [0, 5, 0]);
      addM(g, new THREE.BoxGeometry(24, 1.4, 15), M.waterPool, [0, 10.6, 2], [0, 0, 0], [1, 1, 1], false);
      // Cantilevered upper DJ deck & glowing cabanas
      addM(g, new THREE.BoxGeometry(32, 1.2, 9), M.concreteDk, [0, 17, -7]);
      [-11, 11].forEach(x => addM(g, new THREE.CylinderGeometry(0.65, 0.65, 7, 8), M.chrome, [x, 13.5, -7]));
      addM(g, new THREE.BoxGeometry(32.4, 0.45, 9.4), M.neonPink, [0, 17.7, -7], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 18. Waterfront Marina Yacht Club & Fuel Dock
    function lm18_MarinaClubhouse() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(24, 1.6, 20), M.wood, [0, 0.8, 0]);
      addM(g, new THREE.BoxGeometry(18, 9, 14), M.glassBlue, [0, 6.2, -1]);
      // Sweeping Nautical Wing Roof
      addM(g, new THREE.BoxGeometry(24, 1.2, 18), M.steelWhite, [0, 11.8, -1], [-0.14, 0, 0]);
      addM(g, new THREE.BoxGeometry(24.4, 0.35, 0.4), M.neonAmber, [0, 12.6, 8], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.CylinderGeometry(0.18, 0.25, 18, 6), M.chrome, [10, 10, 7]);
      return g;
    }

    // 19. Boardwalk Roller Coaster Crest Loop (Glowing Steel Track!)
    function lm19_RollerCoaster() {
      const g = new THREE.Group();
      // Classic Vertical Coaster Loop + Support Columns + Approach Tracks
      const loopR = 18;
      addM(g, new THREE.TorusGeometry(loopR, 0.9, 8, 36), M.neonPink, [0, loopR + 6, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.TorusGeometry(loopR + 1.4, 0.45, 6, 36), M.steelWhite, [0, loopR + 6, 0]);
      const approach = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-42, 6, -4),
        new THREE.Vector3(-22, 22, -2),
        new THREE.Vector3(0, 6.2, 0),
        new THREE.Vector3(24, 28, 2),
        new THREE.Vector3(44, 10, 4)
      ]);
      addM(g, new THREE.TubeGeometry(approach, 28, 0.85, 8, false), M.neonCyan, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
      [-36, -22, 0, 24, 38].forEach((x, i) => {
        const h = [12, 22, 8, 28, 14][i];
        addM(g, new THREE.CylinderGeometry(0.5, 0.8, h, 8), M.steel, [x, h * 0.5, 0]);
      });
      return g;
    }

    // 20. Neon Palm Plaza Tiered Fountain Monument
    function lm20_PlazaFountain() {
      const g = new THREE.Group();
      addM(g, new THREE.CylinderGeometry(16, 17, 1.8, 24), M.concreteLt, [0, 0.9, 0]);
      addM(g, new THREE.CylinderGeometry(14.5, 14.5, 1.2, 24), M.waterPool, [0, 1.5, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.CylinderGeometry(8.2, 9.0, 2.8, 20), M.concreteLt, [0, 3.2, 0]);
      addM(g, new THREE.CylinderGeometry(7.2, 7.2, 1.0, 20), M.waterPool, [0, 4.4, 0], [0, 0, 0], [1, 1, 1], false);
      // Central Glowing Kinetic Sculpture Spire
      addM(g, new THREE.OctahedronGeometry(4.2, 0), M.gold, [0, 11.5, 0], [0, 0.6, 0], [0.65, 1.75, 0.65]);
      addM(g, new THREE.TorusGeometry(6.8, 0.35, 8, 28), M.neonCyan, [0, 10.5, 0], [0.5, 0.4, 0], [1, 1, 1], false);
      return g;
    }

    // 21. Twisted Helical Glass Skyscraper ("HELIX TOWER")
    function lm21_HelixSkyscraper() {
      const g = new THREE.Group();
      const tiers = 14;
      for (let i = 0; i < tiers; i++) {
        const s = 1.0 - i * 0.025;
        addM(g, new THREE.BoxGeometry(24 * s, 8.2, 24 * s), bMat(2), [0, 4.1 + i * 8, 0], [0, i * 0.14, 0]);
        if (i % 2 === 0) {
          addM(g, new THREE.BoxGeometry(24.6 * s, 0.45, 24.6 * s), M.neonCyan, [0, 8.1 + i * 8, 0], [0, i * 0.14, 0], [1, 1, 1], false);
        }
      }
      addM(g, new THREE.CylinderGeometry(0.4, 2.2, 28, 8), M.chrome, [0, tiers * 8 + 14, 0]);
      return g;
    }

    // 22. Cantilevered Brutalist Concrete & Diagrid Glass HQ
    function lm22_CantileverHQ() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(20, 44, 20), M.concreteDk, [0, 22, 0]);
      // Dramatic cantilevered upper glass slab jutting 16m outward!
      addM(g, new THREE.BoxGeometry(42, 24, 24), bMat(1), [10, 56, 0]);
      addM(g, new THREE.BoxGeometry(42.8, 0.9, 24.8), M.neonAmber, [10, 44, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(42.8, 0.9, 24.8), M.neonAmber, [10, 68.2, 0], [0, 0, 0], [1, 1, 1], false);
      // Diagonal structural steel mega-brace supporting overhang
      const brace = new THREE.LineCurve3(new THREE.Vector3(10, 14, 8), new THREE.Vector3(26, 44, 8));
      addM(g, new THREE.TubeGeometry(brace, 4, 1.4, 6, false), M.steel);
      const brace2 = new THREE.LineCurve3(new THREE.Vector3(10, 14, -8), new THREE.Vector3(26, 44, -8));
      addM(g, new THREE.TubeGeometry(brace2, 4, 1.4, 6, false), M.steel);
      return g;
    }

    // 23. Twin Petronas-Style Connected Sky-Towers
    function lm23_TwinSkyTowers() {
      const g = new THREE.Group();
      [-18, 18].forEach(x => {
        addM(g, new THREE.CylinderGeometry(11, 13, 86, 8), bMat(0), [x, 43, 0]);
        addM(g, new THREE.CylinderGeometry(7.5, 10.5, 24, 8), bMat(6), [x, 98, 0]);
        addM(g, new THREE.ConeGeometry(7.5, 26, 8), M.chrome, [x, 123, 0]);
        addM(g, new THREE.TorusGeometry(11.4, 0.55, 6, 16), M.neonBlue, [x, 86, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
      });
      // Mid-air illuminated skybridge linking both towers at y=58m!
      addM(g, new THREE.BoxGeometry(24, 5.5, 6.5), M.glassClear, [0, 58, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(24, 0.9, 7.0), M.neonCyan, [0, 55, 0], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 24. Blade-Runner Terraced Basalt Ziggurat Corporate Citadel
    function lm24_ZigguratCitadel() {
      const g = new THREE.Group();
      const levels = [
        { w: 54, h: 18, y: 9 },
        { w: 42, h: 18, y: 27 },
        { w: 30, h: 20, y: 46 },
        { w: 19, h: 18, y: 65 }
      ];
      levels.forEach(l => {
        addM(g, new THREE.BoxGeometry(l.w, l.h, l.w), M.basalt, [0, l.y, 0]);
        addM(g, new THREE.BoxGeometry(l.w + 0.8, 0.7, l.w + 0.8), M.neonAmber, [0, l.y + l.h * 0.5, 0], [0, 0, 0], [1, 1, 1], false);
      });
      // Illuminated diagonal corner buttresses
      addM(g, new THREE.BoxGeometry(10, 4, 10), M.glassGold, [0, 76, 0]);
      return g;
    }

    // 25. Curved Sail-Shaped Luxury Burj Hotel
    function lm25_SailHotel() {
      const g = new THREE.Group();
      const tiers = 12;
      for (let i = 0; i < tiers; i++) {
        const t = i / (tiers - 1);
        const w = 10 + Math.sin(t * Math.PI) * 24;
        const d = 14 - t * 6;
        addM(g, new THREE.BoxGeometry(w, 8.6, d), M.glassBlue, [w * 0.15, 4.3 + i * 8.4, 0]);
        if (i % 3 === 0) addM(g, new THREE.BoxGeometry(w + 1.4, 0.7, d + 1.4), M.steelWhite, [w * 0.15, 8.4 + i * 8.4, 0]);
      }
      // Vertical structural exoskeleton spine mast
      addM(g, new THREE.CylinderGeometry(1.4, 2.4, 124, 10), M.steelWhite, [-6, 62, 0]);
      addM(g, new THREE.BoxGeometry(0.6, 118, 0.6), M.neonCyan, [-6, 60, 2.2], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 26. Rooftop Helipad Tower with Parked 3D Helicopter (Spinning Rotor!)
    function lm26_HelipadTower() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(28, 42, 28), bMat(4), [0, 21, 0]);
      addM(g, new THREE.CylinderGeometry(15.5, 14.5, 2.2, 24), M.concreteDk, [0, 43.1, 0]);
      addM(g, new THREE.TorusGeometry(12.2, 0.5, 6, 28), M.neonAmber, [0, 44.3, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
      // Glowing H symbol
      addM(g, new THREE.BoxGeometry(1.4, 0.15, 9), M.neonWhite, [-3.4, 44.35, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(1.4, 0.15, 9), M.neonWhite, [3.4, 44.35, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(7.2, 0.15, 1.4), M.neonWhite, [0, 44.35, 0], [0, 0, 0], [1, 1, 1], false);
      // Parked 3D Sleek Helicopter
      const heli = new THREE.Group(); heli.position.set(0, 46.5, 0); g.add(heli);
      addM(heli, new THREE.SphereGeometry(2.6, 12, 10), M.basalt, [0, 0, 1], [0, 0, 0], [0.9, 0.78, 1.85]);
      addM(heli, new THREE.CylinderGeometry(0.35, 0.75, 9.5, 8), M.basalt, [0, 0.2, -6], [Math.PI / 2, 0, 0]);
      addM(heli, new THREE.BoxGeometry(0.25, 2.8, 1.4), M.redPaint, [0, 1.2, -10.2]);
      [-1.5, 1.5].forEach(x => addM(heli, new THREE.CylinderGeometry(0.14, 0.14, 5.5, 6), M.chrome, [x, -2.0, 0.8], [Math.PI / 2, 0, 0]));
      const rotor = new THREE.Group(); rotor.position.set(0, 2.6, 0.5); heli.add(rotor);
      addM(rotor, new THREE.BoxGeometry(14.5, 0.12, 0.55), M.steel, [0, 0, 0]);
      addM(rotor, new THREE.BoxGeometry(0.55, 0.12, 14.5), M.steel, [0, 0, 0]);
      anims.chopperRotor = rotor;
      return g;
    }

    // 27. Fluted Glass Cylinder Observatory Bank with Exterior Glass Elevator
    function lm27_CylinderBank() {
      const g = new THREE.Group();
      addM(g, new THREE.CylinderGeometry(16, 16, 78, 20), bMat(2), [0, 39, 0]);
      // Exterior vertical neon glass elevator shaft!
      addM(g, new THREE.BoxGeometry(4.4, 74, 4.4), M.glassClear, [0, 37, 17.5], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(3.2, 4.6, 3.2), M.neonAmber, [0, 48, 17.5], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.TorusGeometry(16.4, 0.85, 8, 28), M.neonGold || M.neonAmber, [0, 78, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 28. Multi-Level Open Concrete Parking Garage + Spiral Ramp
    function lm28_ParkingGarage() {
      const g = new THREE.Group();
      for (let f = 0; f < 5; f++) {
        addM(g, new THREE.BoxGeometry(32, 1.1, 22), M.concrete, [0, 1 + f * 4.6, 0]);
        addM(g, new THREE.BoxGeometry(32.2, 1.3, 0.5), M.concreteLt, [0, 2.1 + f * 4.6, 11]);
        addM(g, new THREE.BoxGeometry(28, 0.3, 18), M.warmWin, [0, 4.8 + f * 4.6, 0], [0, 0, 0], [1, 1, 1], false);
      }
      // Corner structural pillars + cylindrical spiral exit ramp tower!
      [[-15, -10], [15, -10], [-15, 10], [15, 10]].forEach(([x, z]) => {
        addM(g, new THREE.BoxGeometry(1.6, 24, 1.6), M.concreteDk, [x, 12, z]);
      });
      addM(g, new THREE.CylinderGeometry(7.2, 7.2, 23, 16, 1, true), M.concreteLt, [21, 11.5, 0]);
      addM(g, new THREE.BoxGeometry(3.6, 3.6, 0.6), M.neonBlue, [-12, 24, 11.2], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 29. Neo-Classical Courthouse / Bank Rotunda with Fluted Columns
    function lm29_ClassicalRotunda() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(36, 3.2, 28), M.concreteLt, [0, 1.6, 0]);
      addM(g, new THREE.BoxGeometry(30, 15, 22), M.pastelCream, [0, 10.5, -1]);
      // 8 Front Classical Fluted Columns + Triangular Pediment + Dome
      for (let i = -3.5; i <= 3.5; i++) {
        addM(g, new THREE.CylinderGeometry(0.85, 1.0, 14.5, 12), M.steelWhite, [i * 4.1, 10.4, 11.8]);
      }
      addM(g, new THREE.ConeGeometry(22, 7.5, 4), M.concreteLt, [0, 21.2, 0], [0, Math.PI / 4, 0], [1.15, 1, 0.85]);
      addM(g, new THREE.SphereGeometry(10.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), M.copper, [0, 23.5, -1]);
      addM(g, new THREE.BoxGeometry(31, 0.45, 0.45), M.neonAmber, [0, 3.5, 12.6], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 30. Deconstructivist Titanium Contemporary Art Museum
    function lm30_ModernArtMuseum() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(34, 2.2, 26), M.concreteDk, [0, 1.1, 0]);
      // Intersecting Tilted Titanium & Glass Geometric Volumes
      addM(g, new THREE.BoxGeometry(18, 16, 14), M.chrome, [-6, 10, 0], [0.12, 0.35, -0.18]);
      addM(g, new THREE.BoxGeometry(16, 22, 12), M.glassBlue, [8, 12, -2], [-0.14, -0.28, 0.16]);
      addM(g, new THREE.BoxGeometry(22, 9, 10), M.steelWhite, [0, 18, 4], [0.08, 0.12, 0.22]);
      addM(g, new THREE.TorusKnotGeometry(3.8, 0.75, 42, 8), M.neonPink, [-14, 7.5, 10], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 31. 24H Neon Gas Station & Canopy ("NITRO FUEL")
    function lm31_GasStation() {
      const g = new THREE.Group();
      // Convenience store back building
      addM(g, new THREE.BoxGeometry(24, 7.5, 10), M.concreteDk, [0, 3.75, -10]);
      addM(g, new THREE.BoxGeometry(18, 4.2, 0.5), M.warmWin, [0, 3.0, -4.9], [0, 0, 0], [1, 1, 1], false);
      // Glowing Illuminated Canopy over 4 Fuel Pump Islands
      addM(g, new THREE.BoxGeometry(26, 1.6, 14), M.steelWhite, [0, 7.8, 4]);
      addM(g, new THREE.BoxGeometry(26.5, 0.55, 14.5), M.neonAmber, [0, 8.2, 4], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(14, 3.6, 0.6), M.signGas, [0, 9.8, 11.2], [0, 0, 0], [1, 1, 1], false);
      [-9, 9].forEach(x => {
        [0, 8].forEach(z => addM(g, new THREE.CylinderGeometry(0.45, 0.55, 7.6, 8), M.steel, [x, 3.8, z]));
      });
      [-6, -2, 2, 6].forEach(x => {
        addM(g, new THREE.BoxGeometry(1.4, 2.6, 0.9), M.redPaint, [x, 1.3, 4]);
        addM(g, new THREE.BoxGeometry(1.1, 0.7, 0.95), M.neonCyan, [x, 2.0, 4], [0, 0, 0], [1, 1, 1], false);
      });
      // Tall Roadside Price Totem Pylon
      addM(g, new THREE.BoxGeometry(3.4, 15, 1.2), M.concreteDk, [16, 7.5, 9]);
      addM(g, new THREE.BoxGeometry(3.0, 6.2, 1.35), M.neonAmber, [16, 11.2, 9], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 32. Shibuya-Style Giant Curved 3D Corner LED Screen Building
    function lm32_ShibuyaCornerScreen() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(26, 52, 26), bMat(3), [0, 26, 0]);
      // Curved Wrap-Around Ultra-Bright Corner LED Jumbotron!
      const screen = new THREE.CylinderGeometry(16.2, 16.2, 18, 20, 1, true, -Math.PI * 0.25, Math.PI * 0.65);
      addM(g, screen, M.signShibuya, [4, 24, 4], [0, 0, 0], [1, 1, 1], false);
      // Stacked Vertical Cyberpunk Neon Blade Signs
      [M.neonPink, M.neonCyan, M.neonAmber, M.neonPurple].forEach((mt, i) => {
        addM(g, new THREE.BoxGeometry(0.8, 12, 3.4), mt, [14.2, 12 + i * 10, -8 + i * 5], [0, 0, 0], [1, 1, 1], false);
      });
      return g;
    }

    // 33. Metro Subway Station Arched Glass Entrance Canopy
    function lm33_SubwayEntrance() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(12, 1.2, 18), M.concrete, [0, 0.6, 0]);
      // Curved Glass & Steel Barrel Vault Canopy descending underground
      const vault = new THREE.CylinderGeometry(5.6, 5.6, 14, 16, 1, true, 0, Math.PI);
      vault.rotateZ(Math.PI / 2); vault.rotateY(Math.PI / 2);
      addM(g, vault, M.glassClear, [0, 1.2, 0], [0, 0, 0], [1, 0.85, 1], false);
      for (let z = -6; z <= 6; z += 3) {
        addM(g, new THREE.TorusGeometry(5.6, 0.24, 6, 16, Math.PI), M.steel, [0, 1.2, z], [0, 0, 0], [1, 0.85, 1]);
      }
      // Illuminated Metro Totem Sign ("M")
      addM(g, new THREE.CylinderGeometry(0.3, 0.35, 9.5, 8), M.steel, [7.2, 4.75, 7]);
      addM(g, new THREE.SphereGeometry(1.8, 14, 10), M.neonBlue, [7.2, 10.2, 7], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 34. Neon Arcade & Nightclub ("CLUB PULSE") with Sweeping Sky Spotlights!
    function lm34_Nightclub() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(28, 18, 20), M.basalt, [0, 9, 0]);
      // Pulsing Equalizer Vertical LED Facade Bars
      for (let i = -5; i <= 5; i++) {
        const h = 4 + ((Math.abs(i) * 3 + 5) % 9);
        addM(g, new THREE.BoxGeometry(1.1, h, 0.6), i % 2 === 0 ? M.neonPink : M.neonPurple, [i * 2.2, 4 + h * 0.5, 10.3], [0, 0, 0], [1, 1, 1], false);
      }
      addM(g, new THREE.BoxGeometry(18, 5.2, 0.8), M.signClub, [0, 16.5, 10.4], [0, 0, 0], [1, 1, 1], false);
      // Twin Rooftop Sky-Sweeping Volumetric Spotlight Beams (Animated!)
      const bCone = new THREE.ConeGeometry(11, 95, 14, 1, true);
      bCone.translate(0, 47.5, 0);
      [-8, 8].forEach((x, idx) => {
        const piv = new THREE.Group(); piv.position.set(x, 18.2, 0); g.add(piv);
        addM(piv, bCone, idx === 0 ? M.beamPink : M.beamCyan, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
        anims.clubBeams.push(piv);
      });
      return g;
    }

    // 35. Street-Side Izakaya & Ramen Alley Pavilion with Glowing Paper Lanterns
    function lm35_RamenAlley() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(22, 8.2, 12), M.wood, [0, 4.1, 0]);
      // Traditional Japanese Curved Overhanging Eave Roof
      addM(g, new THREE.BoxGeometry(26, 1.4, 16), M.basalt, [0, 8.8, 0.6], [0.16, 0, 0]);
      addM(g, new THREE.BoxGeometry(18, 4.0, 0.4), M.warmWin, [0, 3.4, 6.1], [0, 0, 0], [1, 1, 1], false);
      // Row of 7 Glowing Red & Amber Paper Lanterns along front eaves!
      for (let i = -3; i <= 3; i++) {
        addM(g, new THREE.SphereGeometry(0.85, 10, 8), i % 2 === 0 ? M.neonRed : M.neonAmber, [i * 3.1, 6.6, 7.6], [0, 0, 0], [0.85, 1.25, 0.85], false);
      }
      return g;
    }

    // 36. Luxury Supercar Dealership Glass Cube Showroom
    function lm36_SupercarDealership() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(32, 1.2, 22), M.concreteDk, [0, 0.6, 0]);
      addM(g, new THREE.BoxGeometry(30, 12, 20), M.glassClear, [0, 7.2, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(32, 2.4, 22), M.basalt, [0, 14.4, 0]);
      addM(g, new THREE.BoxGeometry(22, 4.2, 0.7), M.signDealer, [0, 15.2, 11.2], [0, 0, 0], [1, 1, 1], false);
      // Glowing Circular Display Turntables inside the glass cube
      [-8, 0, 8].forEach(x => {
        addM(g, new THREE.CylinderGeometry(3.2, 3.5, 0.6, 20), M.neonAmber, [x, 1.5, 0], [0, 0, 0], [1, 1, 1], false);
        addM(g, new THREE.BoxGeometry(2.6, 1.3, 5.4), M.redPaint, [x, 2.5, 0]);
      });
      return g;
    }

    // 37. High-Tech EV Hyper-Charging Solar Wing Hub
    function lm37_EVChargingHub() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(30, 0.6, 16), M.concreteDk, [0, 0.3, 0]);
      // Sculpted Gullwing Solar Canopy Roof
      [-7.5, 7.5].forEach(x => {
        addM(g, new THREE.BoxGeometry(15, 0.7, 14), M.glassBlue, [x, 8.6, 0], [0, 0, x > 0 ? 0.16 : -0.16]);
        addM(g, new THREE.BoxGeometry(15.2, 0.3, 14.2), M.neonCyan, [x, 8.1, 0], [0, 0, x > 0 ? 0.16 : -0.16], [1, 1, 1], false);
      });
      addM(g, new THREE.CylinderGeometry(1.1, 1.4, 8.4, 10), M.steelWhite, [0, 4.2, 0]);
      // 6 Glowing Cyan Hyper-Charger Stalls
      for (let i = -2.5; i <= 2.5; i++) {
        addM(g, new THREE.BoxGeometry(0.9, 2.8, 0.65), M.steelWhite, [i * 4.5, 1.7, -5.5]);
        addM(g, new THREE.BoxGeometry(0.65, 1.4, 0.72), M.neonCyan, [i * 4.5, 2.0, -5.5], [0, 0, 0], [1, 1, 1], false);
      }
      return g;
    }

    // 38. Rooftop Multi-Tier Neon Billboard Scaffolding Mega-Rig
    function lm38_BillboardMegaRig() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(22, 22, 16), bMat(5), [0, 11, 0]);
      // Towering Open Steel Truss Scaffolding with 3 Stacked Neon Displays
      [-9, 0, 9].forEach(x => addM(g, new THREE.CylinderGeometry(0.4, 0.5, 28, 6), M.steel, [x, 34, 0]));
      addM(g, new THREE.BoxGeometry(24, 7.5, 0.9), M.signShibuya, [0, 30, 1.2], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(18, 5.2, 0.9), M.signClub, [-3, 39, 1.2], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(12, 4.0, 0.9), M.neonCyan, [6, 46, 1.2], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 39. VCPD Metropolitan Police Precinct Station (Flashing Red/Blue Strobes!)
    function lm39_PolicePrecinct() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(34, 16, 22), M.concrete, [0, 8, 0]);
      addM(g, new THREE.BoxGeometry(34.6, 1.2, 22.6), M.bluePaint, [0, 15.8, 0]);
      addM(g, new THREE.BoxGeometry(20, 5.2, 0.8), M.signPolice, [0, 12.2, 11.4], [0, 0, 0], [1, 1, 1], false);
      // Rooftop Communications Mast + Alternating Red/Blue Strobe Beacons!
      addM(g, new THREE.CylinderGeometry(0.25, 0.75, 16, 6), M.steel, [10, 24, 0]);
      const pRed = new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 3.4 });
      const pBlue = new THREE.MeshStandardMaterial({ color: 0x2288ff, emissive: 0x0066ff, emissiveIntensity: 3.4 });
      addM(g, new THREE.BoxGeometry(2.8, 1.1, 1.1), pRed, [-12, 17.2, 11.2], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(2.8, 1.1, 1.1), pBlue, [12, 17.2, 11.2], [0, 0, 0], [1, 1, 1], false);
      anims.policeRed = pRed;
      anims.policeBlue = pBlue;
      return g;
    }

    // 40. Red-Brick Fire & Rescue Emergency Station with Watchtower
    function lm40_FireStation() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(26, 13, 18), M.brickRed, [0, 6.5, 0]);
      // 3 Red Truck Bay Doors + Glowing Emergency Bay Header Strip
      [-7.5, 0, 7.5].forEach(x => {
        addM(g, new THREE.BoxGeometry(5.6, 6.8, 0.6), M.steel, [x, 3.4, 9.1]);
        addM(g, new THREE.BoxGeometry(5.8, 0.5, 0.7), M.neonRed, [x, 7.2, 9.2], [0, 0, 0], [1, 1, 1], false);
      });
      // Tall Hose-Drying Brick Watchtower
      addM(g, new THREE.BoxGeometry(6.8, 28, 6.8), M.brickRed, [10.5, 14, -4]);
      addM(g, new THREE.BoxGeometry(7.2, 2.2, 7.2), M.warmWin, [10.5, 25.5, -4], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 41. Colossal Port Container Ship-to-Shore Gantry Crane
    function lm41_GantryCrane() {
      const g = new THREE.Group();
      // Twin Massive Red A-Frame Legs + High Operator Boom Jutting 48m Outward!
      [-9, 9].forEach(z => {
        [-10, 10].forEach(x => addM(g, new THREE.BoxGeometry(1.8, 42, 1.8), M.redPaint, [x, 21, z]));
        addM(g, new THREE.BoxGeometry(22, 2.2, 1.8), M.steelWhite, [0, 26, z]);
      });
      // Cantilevered Horizontal Boom Truss
      addM(g, new THREE.BoxGeometry(66, 3.2, 14), M.redPaint, [14, 38, 0]);
      addM(g, new THREE.BoxGeometry(6.5, 4.5, 5.5), M.steelWhite, [22, 34, 0]);
      addM(g, new THREE.BoxGeometry(3.2, 0.6, 5.8), M.neonAmber, [22, 33, 0], [0, 0, 0], [1, 1, 1], false);
      // Hanging Spreader & Container Suspended by Cables
      [-4, 4].forEach(x => addM(g, new THREE.CylinderGeometry(0.14, 0.14, 18, 5), M.steel, [28 + x, 27, 0]));
      addM(g, new THREE.BoxGeometry(11, 3.8, 3.8), M.tealPaint, [28, 17, 0]);
      return g;
    }

    // 42. Multi-Color Stacked Shipping Container Terminal Yard
    function lm42_ContainerYard() {
      const g = new THREE.Group();
      const palette = [M.redPaint, M.bluePaint, M.yellowPaint, M.tealPaint, M.concreteLt];
      const layout = [
        [-12, 0, -8, 0], [0, 0, -8, 1], [12, 0, -8, 2],
        [-12, 1, -8, 3], [0, 1, -8, 4], [-12, 2, -8, 0],
        [-8, 0, 4, 2], [4, 0, 4, 0], [14, 0, 4, 1],
        [-8, 1, 4, 1], [4, 1, 4, 3]
      ];
      layout.forEach(([x, tier, z, ci]) => {
        addM(g, new THREE.BoxGeometry(10.8, 3.8, 4.2), palette[ci], [x, 1.9 + tier * 3.9, z]);
      });
      // Industrial Yard Floodlight Mast
      addM(g, new THREE.CylinderGeometry(0.4, 0.7, 26, 8), M.steel, [18, 13, -12]);
      addM(g, new THREE.BoxGeometry(4.5, 1.6, 1.2), M.neonWhite, [18, 26, -12], [0.4, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 43. Anchored Colossal Cargo Freighter Ship
    function lm43_CargoFreighter() {
      const g = new THREE.Group();
      // Deep Rust-Red/Black Massive Hull + White Stern Bridge + Deck Containers
      addM(g, new THREE.BoxGeometry(22, 9, 86), M.concreteDk, [0, 4.5, 0]);
      addM(g, new THREE.BoxGeometry(22.4, 2.5, 86.4), M.brickRed, [0, 1.2, 0]);
      addM(g, new THREE.BoxGeometry(18, 18, 14), M.steelWhite, [0, 17, -32]);
      addM(g, new THREE.BoxGeometry(24, 3.4, 6), M.glassBlue, [0, 23, -30]);
      const cols = [M.redPaint, M.bluePaint, M.tealPaint, M.yellowPaint];
      for (let z = -14; z <= 28; z += 11) {
        [-5, 5].forEach((x, xi) => {
          addM(g, new THREE.BoxGeometry(7.5, 6.5, 9.5), cols[(Math.abs(z) + xi) % 4], [x, 12.2, z]);
        });
      }
      addM(g, new THREE.SphereGeometry(1.1, 8, 6), M.neonRed, [0, 32, -32], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 44. Industrial Petrochemical Refinery Silos & Flickering Flare Stack!
    function lm44_RefineryComplex() {
      const g = new THREE.Group();
      [-12, 12].forEach(x => {
        addM(g, new THREE.CylinderGeometry(9.5, 9.5, 18, 18), M.steelWhite, [x, 9, 0]);
        addM(g, new THREE.TorusGeometry(9.7, 0.35, 6, 20), M.yellowPaint, [x, 16, 0], [Math.PI / 2, 0, 0]);
      });
      // Overhead Steel Pipeline Bridge connecting silos
      addM(g, new THREE.CylinderGeometry(0.95, 0.95, 26, 8), M.chrome, [0, 16, 0], [0, 0, Math.PI / 2]);
      // Tall Refinery Flare Stack with Flickering Orange Plasma Flame!
      addM(g, new THREE.CylinderGeometry(0.85, 1.9, 44, 10), M.steel, [0, 22, -14]);
      const flare = addM(g, new THREE.ConeGeometry(3.2, 9.5, 10), M.neonAmber, [0, 48.5, -14], [0, 0, 0], [1, 1, 1], false);
      anims.flareFlame = flare;
      return g;
    }

    // 45. High-Voltage Steel Truss Power Substation & Arc Coils
    function lm45_PowerSubstation() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(30, 0.8, 22), M.concrete, [0, 0.4, 0]);
      [-9, 0, 9].forEach(x => {
        addM(g, new THREE.BoxGeometry(5.5, 6.2, 6.5), M.steel, [x, 3.5, 0]);
        // Glowing Cyan High-Voltage Ceramic Insulator Coils
        addM(g, new THREE.CylinderGeometry(0.6, 0.6, 5.2, 8), M.neonCyan, [x, 9.0, 0], [0, 0, 0], [1, 1, 1], false);
      });
      // Twin Lattice Transmission Pylons
      [-12, 12].forEach(x => {
        addM(g, new THREE.ConeGeometry(3.2, 32, 4), M.steel, [x, 16, -8]);
        addM(g, new THREE.BoxGeometry(11, 0.8, 0.8), M.steel, [x, 24, -8]);
      });
      return g;
    }

    // 46. Expressway Multi-Lane Toll Plaza Canopy Gate (Drive-THROUGH!)
    function lm46_TollPlaza(roadW) {
      const g = new THREE.Group();
      const hw = roadW * 0.5 + 3.2;
      // Wide Illuminated Canopy Roof straddling road
      addM(g, new THREE.BoxGeometry(hw * 2 + 4, 2.4, 12), M.steelWhite, [0, 9.6, 0]);
      addM(g, new THREE.BoxGeometry(hw * 2 + 4.4, 0.55, 12.4), M.neonGreen, [0, 10.9, 0], [0, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(hw * 1.6, 3.2, 0.7), M.signToll, [0, 12.8, 6.1], [0, 0, 0], [1, 1, 1], false);
      // Side Toll Booth Piers (clear of main racing line!)
      [-hw, hw].forEach(x => {
        addM(g, new THREE.BoxGeometry(3.6, 8.8, 8.5), M.concrete, [x, 4.4, 0]);
        addM(g, new THREE.BoxGeometry(3.8, 2.2, 4.5), M.warmWin, [x, 5.2, 0], [0, 0, 0], [1, 1, 1], false);
      });
      // Overhead Glowing Green Open-Lane Indicator Arrows
      [-8, 0, 8].forEach(x => addM(g, new THREE.BoxGeometry(2.2, 1.4, 0.5), M.neonGreen, [x, 7.8, 6.1], [0, 0, 0], [1, 1, 1], false));
      return g;
    }

    // 47. Classic Elevated Steel City Water Tower ("VICE CITY")
    function lm47_WaterTower() {
      const g = new THREE.Group();
      // 4 Cross-Braced Stilts supporting iconic riveted tank
      [[-5, -5], [5, -5], [-5, 5], [5, 5]].forEach(([x, z]) => {
        addM(g, new THREE.CylinderGeometry(0.45, 0.65, 22, 8), M.steel, [x, 11, z]);
      });
      addM(g, new THREE.CylinderGeometry(9.5, 9.5, 11, 20), M.signWater, [0, 27, 0]);
      addM(g, new THREE.ConeGeometry(10.2, 5.5, 20), M.steel, [0, 35.2, 0]);
      addM(g, new THREE.TorusGeometry(9.8, 0.35, 6, 24), M.neonBlue, [0, 21.6, 0], [Math.PI / 2, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 48. High-Rise Construction Site Steel Skeleton + Towering Yellow Jib Crane
    function lm48_ConstructionCrane() {
      const g = new THREE.Group();
      // Unfinished Concrete Core + Exposed Steel Floor Slabs
      for (let f = 0; f < 7; f++) {
        addM(g, new THREE.BoxGeometry(24, 0.9, 20), M.concrete, [0, 2 + f * 5.8, 0]);
      }
      [[-11, -9], [11, -9], [-11, 9], [11, 9]].forEach(([x, z]) => addM(g, new THREE.BoxGeometry(1.4, 42, 1.4), M.steel, [x, 21, z]));
      // Soaring Yellow Lattice Tower Crane Jib
      addM(g, new THREE.BoxGeometry(2.4, 68, 2.4), M.yellowPaint, [15, 34, 0]);
      addM(g, new THREE.BoxGeometry(48, 2.2, 2.2), M.yellowPaint, [26, 65, 0]);
      addM(g, new THREE.BoxGeometry(6, 4, 3.6), M.concreteDk, [4, 64, 0]); // Counterweight
      addM(g, new THREE.SphereGeometry(0.9, 8, 6), M.neonRed, [49, 66.5, 0], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    // 49. Satellite Telemetry Dish Array Station
    function lm49_SatelliteArray() {
      const g = new THREE.Group();
      addM(g, new THREE.BoxGeometry(20, 6.5, 14), M.concreteDk, [0, 3.25, -8]);
      addM(g, new THREE.BoxGeometry(14, 1.4, 0.5), M.neonCyan, [0, 4.8, -0.9], [0, 0, 0], [1, 1, 1], false);
      // 3 Tilted Parabolic White Telemetry Dishes on Concrete Pedestals
      [-11, 0, 11].forEach((x, idx) => {
        addM(g, new THREE.CylinderGeometry(1.8, 2.4, 5.5, 10), M.concreteLt, [x, 2.75, 6]);
        const dish = new THREE.SphereGeometry(5.2, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
        addM(g, dish, M.steelWhite, [x, 8.2, 6], [0.95 + idx * 0.12, idx * 0.35, 0]);
        addM(g, new THREE.SphereGeometry(0.65, 8, 6), M.neonAmber, [x, 10.6, 8.4], [0, 0, 0], [1, 1, 1], false);
      });
      return g;
    }

    // 50. Elevated Highway Digital Matrix Exit Sign Gantry (Drive-UNDER!)
    function lm50_HighwayExitGantry(roadW) {
      const g = new THREE.Group();
      const hw = roadW * 0.5 + 2.6;
      [-hw, hw].forEach(x => {
        addM(g, new THREE.CylinderGeometry(0.65, 0.85, 12.5, 8), M.steel, [x, 6.25, 0]);
      });
      addM(g, new THREE.BoxGeometry(hw * 2 + 2.5, 1.3, 1.6), M.steel, [0, 12.0, 0]);
      addM(g, new THREE.BoxGeometry(hw * 1.55, 4.2, 0.7), M.signGantry, [0, 11.4, 1.0], [0, 0, 0], [1, 1, 1], false);
      return g;
    }

    /* =========================================================================
       MASTER PLACEMENT PLAN — ALL 50 UNIQUE STRUCTURES ACROSS 6 CITY DISTRICTS
       ========================================================================= */
    const PLAN = [
      // DISTRICT 1: DOWNTOWN FINANCIAL EXPRESSWAY (u: 0.02 - 0.14) — Pulled right up to the sidewalk!
      { u: 0.032, side: -1, dist: 28, fn: lm21_HelixSkyscraper },
      { u: 0.050, onRoad: true,        fn: lm06_GlassSkybridge },
      { u: 0.068, side:  1, dist: 32, fn: lm23_TwinSkyTowers },
      { u: 0.085, side: -1, dist: 28, fn: lm22_CantileverHQ },
      { u: 0.102, side:  1, dist: 28, fn: lm27_CylinderBank },
      { u: 0.114, side: -1, dist: 26, fn: lm36_SupercarDealership },
      { u: 0.124, onRoad: true,        fn: lm50_HighwayExitGantry },
      { u: 0.136, side: -1, dist: 28, fn: lm26_HelipadTower },

      // DISTRICT 2: OCEAN DRIVE COASTAL BOULEVARD (u: 0.15 - 0.31)
      { u: 0.152, side:  1, dist: 28, fn: lm11_ArtDecoHotel },
      { u: 0.168, side: -1, dist: 28, fn: lm25_SailHotel },
      { u: 0.184, side:  1, dist: 24, fn: lm14_LifeguardTower },
      { u: 0.198, side:  1, dist: 36, fn: lm03_FerrisWheel },
      { u: 0.214, side: -1, dist: 24, fn: lm15_RetroDiner },
      { u: 0.228, side:  1, dist: 38, fn: lm12_Superyacht },
      { u: 0.242, side: -1, dist: 28, fn: lm17_InfinityPoolClub },
      { u: 0.256, side:  1, dist: 30, fn: lm18_MarinaClubhouse },
      { u: 0.270, side: -1, dist: 34, fn: lm19_RollerCoaster },
      { u: 0.286, side:  1, dist: 32, fn: lm13_Lighthouse },
      { u: 0.300, side: -1, dist: 30, fn: lm16_BotanicalDome },

      // DISTRICT 3: BAYSIDE CABLE-STAYED SUSPENSION BRIDGE & SKYWAY (u: 0.32 - 0.47)
      { u: 0.338, onRoad: true,        fn: lm01_BridgeTowerNorth },
      { u: 0.365, side: -1, dist: 38, fn: lm24_ZigguratCitadel },
      { u: 0.392, onRoad: true,        fn: lm02_BridgeTowerSouth },
      { u: 0.422, side:  1, dist: 32, fn: lm07_AirportControlTower },
      { u: 0.445, side: -1, dist: 32, fn: lm10_MonorailViaduct },
      { u: 0.464, side:  1, dist: 28, fn: lm20_PlazaFountain },

      // DISTRICT 4: DOWNTOWN ENTERTAINMENT & MIDTOWN STREETS (u: 0.48 - 0.69)
      { u: 0.488, side: -1, dist: 28, fn: lm32_ShibuyaCornerScreen },
      { u: 0.504, side:  1, dist: 22, fn: lm33_SubwayEntrance },
      { u: 0.520, onRoad: true,        fn: lm08_CyberTunnelGallery },
      { u: 0.542, side: -1, dist: 26, fn: lm34_Nightclub },
      { u: 0.558, side:  1, dist: 22, fn: lm35_RamenAlley },
      { u: 0.574, side: -1, dist: 28, fn: lm28_ParkingGarage },
      { u: 0.592, side:  1, dist: 28, fn: lm39_PolicePrecinct },
      { u: 0.610, side: -1, dist: 30, fn: lm30_ModernArtMuseum },
      { u: 0.628, side:  1, dist: 26, fn: lm38_BillboardMegaRig },
      { u: 0.646, side: -1, dist: 26, fn: lm31_GasStation },
      { u: 0.664, side:  1, dist: 26, fn: lm40_FireStation },
      { u: 0.680, side: -1, dist: 28, fn: lm29_ClassicalRotunda },

      // DISTRICT 5: PORT VICE INDUSTRIAL DOCKS & REFINERY (u: 0.70 - 0.83)
      { u: 0.700, side:  1, dist: 34, fn: lm41_GantryCrane },
      { u: 0.718, side: -1, dist: 30, fn: lm42_ContainerYard },
      { u: 0.734, side:  1, dist: 44, fn: lm43_CargoFreighter },
      { u: 0.750, onRoad: true,        fn: lm46_TollPlaza },
      { u: 0.768, side: -1, dist: 32, fn: lm44_RefineryComplex },
      { u: 0.786, side:  1, dist: 30, fn: lm45_PowerSubstation },
      { u: 0.804, side: -1, dist: 28, fn: lm47_WaterTower },
      { u: 0.822, side:  1, dist: 34, fn: lm48_ConstructionCrane },

      // DISTRICT 6: SUNSET HILLS OVERLOOK & APEX ARENA FINAL RUN (u: 0.84 - 0.98)
      { u: 0.848, side: -1, dist: 30, fn: lm49_SatelliteArray },
      { u: 0.872, side:  1, dist: 34, fn: lm09_ApexHillsideSign },
      { u: 0.902, side: -1, dist: 56, fn: lm04_MegaStadium },
      { u: 0.935, side:  1, dist: 34, fn: lm05_BroadcastTower },
      { u: 0.964, side: -1, dist: 26, fn: lm37_EVChargingHub }
    ];

    function buildLandmarks({ sceneryGroup, trackWidth, getSampleAtU, isPointNearAnyRoad }) {
      // Reset animated handles
      anims.ferrisWheel = null;
      anims.lighthouseBeam = null;
      anims.monorailTrain = null;
      anims.chopperRotor = null;
      anims.clubBeams = [];
      anims.flareFlame = null;
      anims.radarDish = null;
      anims.policeRed = null;
      anims.policeBlue = null;

      const root = new THREE.Group();
      root.userData.dynamic = true;
      const halfW = trackWidth * 0.5;
      let builtCount = 0;

      PLAN.forEach((item, idx) => {
        const s = getSampleAtU(item.u);
        const yaw = Math.atan2(s.tan.x, s.tan.z);

        if (item.onRoad) {
          const obj = item.fn(trackWidth);
          obj.position.set(s.pos.x, s.pos.y, s.pos.z);
          obj.rotation.y = yaw;
          root.add(obj);
          builtCount++;
          return;
        }

        // Smart safe placement beside road (tries primary side, pushed-out offsets, then opposite side so ALL 50 always spawn cleanly!)
        const tryOffsets = [
          [item.side, item.dist],
          [item.side, item.dist + 22],
          [-item.side, item.dist + 10],
          [-item.side, item.dist + 30]
        ];
        let placedPos = null;
        let usedSide = item.side;
        for (let k = 0; k < tryOffsets.length; k++) {
          const [sd, dt] = tryOffsets[k];
          const px = s.pos.x + s.right.x * ((halfW + dt) * sd);
          const pz = s.pos.z + s.right.z * ((halfW + dt) * sd);
          if (!isPointNearAnyRoad(px, pz, 18)) {
            placedPos = { x: px, z: pz };
            usedSide = sd;
            break;
          }
        }
        if (!placedPos) {
          placedPos = {
            x: s.pos.x + s.right.x * ((halfW + item.dist + 44) * item.side),
            z: s.pos.z + s.right.z * ((halfW + item.dist + 44) * item.side)
          };
        }

        const obj = item.fn(trackWidth);
        obj.position.set(placedPos.x, 0, placedPos.z);
        // Face cleanly toward the highway!
        obj.rotation.y = yaw + (usedSide > 0 ? -Math.PI / 2 : Math.PI / 2);
        root.add(obj);
        builtCount++;
      });

      sceneryGroup.add(root);
      return { root, count: builtCount };
    }

    function updateLandmarks(dt, tSec) {
      if (anims.ferrisWheel) anims.ferrisWheel.rotation.z = tSec * 0.22;
      if (anims.lighthouseBeam) anims.lighthouseBeam.rotation.y = tSec * 0.65;
      if (anims.monorailTrain) anims.monorailTrain.position.z = Math.sin(tSec * 0.35) * 46;
      if (anims.chopperRotor) anims.chopperRotor.rotation.y = tSec * 14.0;
      if (anims.radarDish) anims.radarDish.rotation.y = tSec * 1.1;
      if (anims.flareFlame) {
        const f = 0.85 + Math.sin(tSec * 18) * 0.22 + Math.cos(tSec * 29) * 0.12;
        anims.flareFlame.scale.set(0.9 + f * 0.18, f, 0.9 + f * 0.18);
      }
      if (anims.clubBeams.length) {
        anims.clubBeams.forEach((b, i) => {
          b.rotation.z = Math.sin(tSec * (1.2 + i * 0.3) + i * 2.1) * 0.55;
          b.rotation.x = Math.cos(tSec * (0.9 + i * 0.25)) * 0.45;
        });
      }
      if (anims.policeRed && anims.policeBlue) {
        const alt = Math.sin(tSec * 14) > 0;
        anims.policeRed.emissiveIntensity = alt ? 4.2 : 0.25;
        anims.policeBlue.emissiveIntensity = alt ? 0.25 : 4.2;
      }
    }

    function setTimeOfDayVisuals(timeMode) {
      const isNight = timeMode === 'night';
      const isSunset = timeMode === 'sunset';
      const accentEm = isNight ? 1.55 : (isSunset ? 0.65 : 0.12);
      const signEm   = isNight ? 0.95 : (isSunset ? 0.45 : 0.10);
      const beamOp   = isNight ? 0.085 : (isSunset ? 0.035 : 0.0);
      [M.neonCyan, M.neonPink, M.neonAmber, M.neonBlue, M.neonPurple, M.neonGreen, M.neonWhite, M.warmWin].forEach(m => {
        m.emissiveIntensity = accentEm;
      });
      [M.signGantry, M.signHotel, M.signDiner, M.signGas, M.signShibuya, M.signClub, M.signPolice, M.signToll, M.signWater, M.signDealer].forEach(m => {
        m.emissiveIntensity = signEm;
      });
      M.beamCyan.opacity = beamOp;
      M.beamPink.opacity = beamOp;
      M.beamWarm.opacity = isNight ? 0.11 : (isSunset ? 0.04 : 0.0);
    }

    return {
      buildLandmarks,
      updateLandmarks,
      setTimeOfDayVisuals,
      PLAN_COUNT: PLAN.length
    };
  }

  window.ApexLandmarksHD = {
    createLandmarkSystem
  };
})();
