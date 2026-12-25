/* =========================================================================
   APEX CIRCUIT 3D — PHOTOREALISTIC WORLD, WET TRACK, CITY & ALPINE MAPS
   GTA-6 Inspired Coastal Neon Metropolis + Sculpted Alpine Canyon Wilderness
   ========================================================================= */
(() => {
  'use strict';

  function createWorldSystem(deps) {
    const {
      isMobileDevice,
      registerSharedMats,
      APEX_PBR
    } = deps;

    const aniso = isMobileDevice ? 2 : 12;
    const rngStatic = window.ApexFX.mulberry32(20261225);

    // 1) Wet-After-Rain Asphalt Road Suite + Real-Time Reflection Shader Injection
    const wetAsphalt = window.ApexFX.createWetAsphaltSuite(aniso);
    const roadMat = new THREE.MeshStandardMaterial({
      map: wetAsphalt.map,
      normalMap: wetAsphalt.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: wetAsphalt.roughnessMap,
      roughness: 1.0,
      metalness: 0.14,
      envMapIntensity: 1.55,
      side: THREE.DoubleSide
    });
    const wetRoadUniforms = window.ApexFX.enhanceWetRoadMaterial(roadMat);

    // 2) Animated GLSL Ocean / Lake Water Material
    const waterObj = window.ApexFX.createPhotorealWaterMaterial();

    // 3) Architectural Skyscraper Facade PBR Suites (8 styles)
    const facadeSuites = window.ApexFX.createBuildingFacadeSuites(isMobileDevice ? 2 : 8);
    const buildingMats = facadeSuites.map(s => new THREE.MeshStandardMaterial({
      map: s.map,
      emissive: 0xffffff,
      emissiveMap: s.emissiveMap,
      emissiveIntensity: 1.15,
      roughnessMap: s.roughnessMap,
      roughness: 0.88,
      metalness: 0.32,
      envMapIntensity: 1.45
    }));

    const billboardTexs = window.ApexFX.createRichBillboards(isMobileDevice ? 2 : 8);
    const billboardMats = billboardTexs.map(tex => new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 1.05,
      roughness: 0.25,
      metalness: 0.15
    }));

    // 4) High-Res Start/Finish Gantry LED Banner Texture
    function createGantryBannerTexture() {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 192;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, 1024, 192);
      // Side checkered motorsport accents
      const sq = 24;
      for (let y = 0; y < 192; y += sq) {
        for (let x = 0; x < 144; x += sq) {
          const w = ((x / sq + y / sq) % 2 === 0);
          ctx.fillStyle = w ? '#f8fafc' : '#111622';
          ctx.fillRect(x, y, sq, sq);
          ctx.fillRect(1024 - 144 + x, y, sq, sq);
        }
      }
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 5;
      ctx.strokeRect(154, 12, 716, 168);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 58px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#00f5d4';
      ctx.shadowBlur = 18;
      ctx.fillText('APEX CIRCUIT GRAND PRIX', 512, 82);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 22px Orbitron, sans-serif';
      ctx.fillText('NIGHT EDITION · LIVE TELEMETRY · SECTOR 01', 512, 144);
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = aniso;
      return tex;
    }

    // 5) Shared Procedural Geometries (High-Craft Instanced Assets)
    // Curved Tropical Palm Trunk + Multi-Frond Crown (GTA 6 Vice City iconic look!)
    function createPalmTrunkGeo() {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.45, 4.5, 0.2),
        new THREE.Vector3(1.15, 9.2, 0.35),
        new THREE.Vector3(1.55, 13.4, 0.4)
      ]);
      const geo = new THREE.TubeGeometry(curve, 10, 0.44, 7, false);
      // Taper trunk radius upward
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const hNorm = Math.max(0, Math.min(1, y / 13.4));
        const cx = 1.55 * Math.pow(hNorm, 1.3);
        const cz = 0.4 * hNorm;
        const taper = 1.0 - hNorm * 0.56;
        pos.setX(i, cx + (pos.getX(i) - cx) * taper);
        pos.setZ(i, cz + (pos.getZ(i) - cz) * taper);
      }
      geo.computeVertexNormals();
      return geo;
    }

    function createPalmCrownGeo() {
      // Merge 9 arching palm fronds into one single InstancedMesh-ready BufferGeometry!
      const positions = [];
      const normals = [];
      const indices = [];
      const frondCount = 9;
      let vOff = 0;
      for (let f = 0; f < frondCount; f++) {
        const yaw = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.14;
        const droop = (f % 3 === 0) ? 0.52 : 0.34;
        const len = 5.4 + (f % 3) * 0.7;
        const segs = 6;
        const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
        for (let s = 0; s <= segs; s++) {
          const t = s / segs;
          const r = t * len;
          const y = Math.sin(t * Math.PI * 0.65) * (1.75 - droop) - t * t * (2.6 + droop * 1.4);
          const w = Math.sin(t * Math.PI) * 1.05;
          // Left, Center-spine (slightly raised), Right vertices
          const px = r * cosY;
          const pz = r * sinY;
          const rx = -sinY * w;
          const rz = cosY * w;
          positions.push(
            px - rx, y - 0.16 * w, pz - rz,
            px,      y + 0.08,     pz,
            px + rx, y - 0.16 * w, pz + rz
          );
          normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        }
        for (let s = 0; s < segs; s++) {
          const a = vOff + s * 3;
          const b = a + 3;
          indices.push(a, a + 1, b, a + 1, b + 1, b);
          indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
        }
        vOff += (segs + 1) * 3;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      g.translate(1.55, 13.3, 0.4);
      return g;
    }

    // Displaced Craggy Granite Boulder / Mountain Geometry
    function createCraggyRockGeo(radius = 8.5, detail = 1, seed = 101) {
      const g = new THREE.IcosahedronGeometry(radius, detail);
      const pos = g.attributes.position;
      const n = window.ApexFX.makeNoise2D(seed);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const f = n.fbm((x + 50) * 0.18, (z + 50) * 0.18 + y * 0.12, 3, 64, 64);
        const scale = 0.72 + f * 0.56;
        pos.setXYZ(i, x * scale, y * scale * (y < 0 ? 0.55 : 0.85), z * scale);
      }
      g.computeVertexNormals();
      return g;
    }

    // Jagged Alpine Mountain Peak with Snow-Cap Vertex Coloring
    function createAlpinePeakGeo() {
      const g = new THREE.ConeGeometry(1.0, 1.0, 14, 7, false);
      const pos = g.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const n = window.ApexFX.makeNoise2D(7741);
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const hNorm = Math.max(0, Math.min(1, y + 0.5)); // 0 at base, 1 at summit
        const ridge = n.fbm((x + 4) * 2.4, (z + 4) * 2.4, 3, 32, 32);
        const crag = (1.0 - hNorm * 0.5) * (0.72 + ridge * 0.62);
        x *= crag;
        z *= crag;
        y += (ridge - 0.5) * 0.16 * (1.0 - Math.abs(hNorm - 0.5));
        pos.setXYZ(i, x, y, z);

        // Elevation biome: deep forest base -> craggy granite mid -> moonlit snow summit
        let r, gr, b;
        if (hNorm > 0.68 + (ridge - 0.5) * 0.14) {
          r = 0.76; gr = 0.82; b = 0.90; // Snow peak
        } else if (hNorm > 0.30) {
          r = 0.22 + ridge * 0.12; gr = 0.25 + ridge * 0.12; b = 0.30 + ridge * 0.14; // Granite rock
        } else {
          r = 0.10 + ridge * 0.08; gr = 0.18 + ridge * 0.10; b = 0.14 + ridge * 0.06; // Alpine pine foothills
        }
        colors[i * 3] = r;
        colors[i * 3 + 1] = gr;
        colors[i * 3 + 2] = b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.computeVertexNormals();
      return g;
    }

    // Multi-Lobe Organic Broadleaf Tree Canopy
    function createBroadleafCrownGeo() {
      const g = new THREE.IcosahedronGeometry(4.4, 1);
      const pos = g.attributes.position;
      const n = window.ApexFX.makeNoise2D(5521);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const f = n.fbm((x + 20) * 0.32, (z + 20) * 0.32 + y * 0.2, 2, 32, 32);
        const s = 0.78 + f * 0.44;
        pos.setXYZ(i, x * s, y * s * 0.88, z * s);
      }
      g.computeVertexNormals();
      return g;
    }

    // Modern Curved Cobra-Head Highway Streetlamp Pole
    function createModernLampGeo() {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 9.6, 0),
        new THREE.Vector3(0, 11.4, 0.8),
        new THREE.Vector3(0, 11.7, 3.0)
      ]);
      return new THREE.TubeGeometry(curve, 12, 0.22, 8, false);
    }

    const GEO = {
      unitBox: new THREE.BoxGeometry(1, 1, 1),
      spire: new THREE.CylinderGeometry(0.06, 0.42, 1, 6),
      beacon: new THREE.SphereGeometry(0.75, 8, 6),
      palmTrunk: createPalmTrunkGeo(),
      palmCrown: createPalmCrownGeo(),
      pineTrunk: new THREE.CylinderGeometry(0.45, 0.92, 6.2, 7),
      pineTier1: new THREE.ConeGeometry(5.2, 7.6, 9),
      pineTier2: new THREE.ConeGeometry(4.1, 6.8, 9),
      pineTier3: new THREE.ConeGeometry(2.8, 5.4, 9),
      broadCrown: createBroadleafCrownGeo(),
      rock: createCraggyRockGeo(8.2, 1, 882),
      alpinePeak: createAlpinePeakGeo(),
      lampPole: createModernLampGeo(),
      lampHead: new THREE.BoxGeometry(1.15, 0.28, 1.9),
      lampHalo: new THREE.PlaneGeometry(6.8, 6.8),
      lightPool: new THREE.PlaneGeometry(17.5, 17.5),
      cottageWall: new THREE.BoxGeometry(12.5, 6.8, 10.0),
      cottageRoof: new THREE.ConeGeometry(10.2, 5.4, 4),
      cottageChimney: new THREE.BoxGeometry(1.6, 6.0, 1.6),
      cottageWin: new THREE.BoxGeometry(2.4, 2.2, 0.28),
      standStep: new THREE.BoxGeometry(26, 1.8, 3.4),
      standSeat: new THREE.BoxGeometry(25, 0.65, 1.7),
      standRoof: new THREE.BoxGeometry(27, 0.75, 12.5),
      bbPole: new THREE.CylinderGeometry(0.36, 0.48, 10.5, 8),
      bbFrame: new THREE.BoxGeometry(14.8, 7.6, 0.55),
      bbBoard: new THREE.BoxGeometry(14.2, 7.0, 0.64),
      floodTower: new THREE.CylinderGeometry(0.45, 0.95, 28, 8),
      floodHead: new THREE.BoxGeometry(5.8, 2.4, 1.2),
      floodBeam: new THREE.ConeGeometry(14, 38, 14, 1, true),
      catEye: new THREE.BoxGeometry(0.36, 0.14, 0.55),
      railPost: new THREE.BoxGeometry(0.22, 1.25, 0.22),
      chevronSign: new THREE.BoxGeometry(1.8, 1.4, 0.16)
    };
    GEO.lightPool.rotateX(-Math.PI / 2);

    // Chevron Corner Warning Texture
    function createChevronTex() {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#11151d'; ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#ffbe0b'; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(42, 22); ctx.lineTo(94, 64); ctx.lineTo(42, 106); ctx.stroke();
      const t = new THREE.CanvasTexture(c);
      t.encoding = THREE.sRGBEncoding;
      return t;
    }

    const MATS = {
      road: roadMat,
      water: waterObj.mat,
      buildings: buildingMats,
      billboards: billboardMats,
      gantryBanner: new THREE.MeshStandardMaterial({
        map: createGantryBannerTexture(),
        emissive: 0xffffff,
        emissiveMap: null,
        emissiveIntensity: 0.75,
        roughness: 0.28
      }),
      podiumDark: new THREE.MeshStandardMaterial({ color: 0x161b26, roughness: 0.75, metalness: 0.25 }),
      spireMetal: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.85 }),
      neonCrowns: [0x00F5D4, 0xFF3E78, 0x38BDF8, 0xFFB703].map(c => new THREE.MeshStandardMaterial({
        color: c, emissive: c, emissiveIntensity: 2.4, roughness: 0.2
      })),
      aviationRed: new THREE.MeshStandardMaterial({
        color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 3.4, roughness: 0.1
      }),
      palmBark: new THREE.MeshStandardMaterial({ color: 0x4b3b2f, roughness: 0.94 }),
      palmLeaf: new THREE.MeshStandardMaterial({ color: 0x1f5938, roughness: 0.78, side: THREE.DoubleSide }),
      pineTrunk: new THREE.MeshStandardMaterial({ color: 0x3a281e, roughness: 0.96 }),
      pineLeaf: [0x173e2b, 0x1f4d35, 0x133324].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 })),
      broadLeaf: [0x245232, 0x325e2e].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.86 })),
      rock: new THREE.MeshStandardMaterial({ color: 0x3e4652, roughness: 0.92, metalness: 0.08 }),
      alpinePeak: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.04 }),
      lampPole: new THREE.MeshStandardMaterial({ color: 0x3b4250, metalness: 0.75, roughness: 0.34 }),
      lampGlowCity: new THREE.MeshStandardMaterial({ color: 0xdff8ff, emissive: 0x7ceeff, emissiveIntensity: 3.2 }),
      lampGlowCountry: new THREE.MeshStandardMaterial({ color: 0xffe8b0, emissive: 0xffb703, emissiveIntensity: 3.2 }),
      lightPoolCity: new THREE.MeshBasicMaterial({
        map: APEX_PBR.lightHalo, color: 0x4de8ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false
      }),
      lightPoolCountry: new THREE.MeshBasicMaterial({
        map: APEX_PBR.lightHalo, color: 0xffb703, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false
      }),
      cottageWall: [0x5d4232, 0x4f3b31].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 })),
      cottageRoof: new THREE.MeshStandardMaterial({ color: 0x26201e, roughness: 0.90 }),
      cottageChimney: new THREE.MeshStandardMaterial({ color: 0x565a62, roughness: 0.94 }),
      cottageWin: new THREE.MeshStandardMaterial({ color: 0xffea94, emissive: 0xffaa22, emissiveIntensity: 2.8 }),
      standBase: new THREE.MeshStandardMaterial({ color: 0x2b313e, roughness: 0.82 }),
      standSeats: [0xFF5A36, 0x00B4D8, 0x06D6A0, 0xFFBE0B].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 })),
      standRoof: new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.45, metalness: 0.65 }),
      bbPole: new THREE.MeshStandardMaterial({ color: 0x2a313e, metalness: 0.78, roughness: 0.35 }),
      floodHead: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xd8ecff, emissiveIntensity: 3.4 }),
      floodBeam: new THREE.MeshBasicMaterial({
        color: 0xaad8ff, transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      }),
      concreteDeck: new THREE.MeshStandardMaterial({ color: 0x525a68, roughness: 0.86, metalness: 0.12, side: THREE.DoubleSide }),
      pierConcrete: new THREE.MeshStandardMaterial({ color: 0x454d5a, roughness: 0.90, metalness: 0.08 }),
      curbRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62, metalness: 0.06, side: THREE.DoubleSide }),
      curbWhite: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62, metalness: 0.06, side: THREE.DoubleSide }),
      railSteel: new THREE.MeshStandardMaterial({ color: 0xa6b4c8, roughness: 0.28, metalness: 0.82, side: THREE.DoubleSide }),
      railPost: new THREE.MeshStandardMaterial({ color: 0x3b4352, roughness: 0.48, metalness: 0.75 }),
      catEyeCity: new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00f5d4, emissiveIntensity: 2.6 }),
      catEyeCountry: new THREE.MeshStandardMaterial({ color: 0xffbe0b, emissive: 0xff9f1c, emissiveIntensity: 2.6 }),
      chevron: new THREE.MeshStandardMaterial({ map: createChevronTex(), emissive: 0xffb703, emissiveIntensity: 0.85, roughness: 0.35 })
    };
    MATS.gantryBanner.emissiveMap = MATS.gantryBanner.map;
    registerSharedMats(MATS);

    // Live animated references updated each frame
    const dynamicState = {
      gantryLightMats: [],
      trafficInst: null,
      trafficRoutes: [],
      mistPlanes: [],
      rainPoints: null,
      aviationMat: MATS.aviationRed,
      terrainMesh: null,
      oceanMesh: null,
      sampleTerrainY: () => 0
    };

    /* =========================================================================
       A. PHOTOREALISTIC WET TRACK + 3D CURBS + GUARDRAILS + F1 GANTRY
       ========================================================================= */
    function buildTrackVisuals({ samples, halfW, trackWidth, startU, trackGroup, padGroup, checkerTex, jumpPadTex, boostPadTex, pads, getSampleAtU, themeType }) {
      const N = samples.length;
      const isCity = themeType === 'city';
      const roadThickness = 1.45;

      // 1) Wet-After-Rain PBR Asphalt Ribbon
      const posArr = [], uvArr = [], idxArr = [];
      let distAcc = 0;
      for (let i = 0; i <= N; i++) {
        const s = samples[i % N];
        if (i > 0) distAcc += s.pos.distanceTo(samples[(i - 1) % N].pos);
        const left = s.pos.clone().addScaledVector(s.right, -halfW);
        const right = s.pos.clone().addScaledVector(s.right, halfW);
        posArr.push(left.x, left.y + 0.08, left.z, right.x, right.y + 0.08, right.z);
        uvArr.push(0, distAcc / 26, 1, distAcc / 26);
      }
      for (let i = 0; i < N; i++) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        idxArr.push(a, b, c, b, d, c);
      }
      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
      roadGeo.setIndex(idxArr);
      roadGeo.computeVertexNormals();
      const roadMesh = new THREE.Mesh(roadGeo, MATS.road);
      roadMesh.receiveShadow = true;
      trackGroup.add(roadMesh);

      // 2) Sculpted Concrete Box-Girder Bridge Deck Underside
      const deckPos = [], deckIdx = [];
      for (let i = 0; i <= N; i++) {
        const s = samples[i % N];
        const lTop = s.pos.clone().addScaledVector(s.right, -halfW - 1.35);
        const rTop = s.pos.clone().addScaledVector(s.right, halfW + 1.35);
        const lBot = s.pos.clone().addScaledVector(s.right, -halfW - 0.55);
        const rBot = s.pos.clone().addScaledVector(s.right, halfW + 0.55);
        lBot.y -= roadThickness;
        rBot.y -= roadThickness;
        deckPos.push(
          lTop.x, lTop.y - 0.02, lTop.z,
          rTop.x, rTop.y - 0.02, rTop.z,
          lBot.x, lBot.y, lBot.z,
          rBot.x, rBot.y, rBot.z
        );
      }
      for (let i = 0; i < N; i++) {
        const base = i * 4, next = (i + 1) * 4;
        deckIdx.push(base + 0, next + 0, base + 2, next + 0, next + 2, base + 2);
        deckIdx.push(base + 1, base + 3, next + 1, next + 1, base + 3, next + 3);
        deckIdx.push(base + 2, next + 2, base + 3, base + 3, next + 2, next + 3);
      }
      const deckGeo = new THREE.BufferGeometry();
      deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
      deckGeo.setIndex(deckIdx);
      deckGeo.computeVertexNormals();
      const deckMesh = new THREE.Mesh(deckGeo, MATS.concreteDeck);
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      trackGroup.add(deckMesh);

      // 3) 3D Raised Curbs + Continuous W-Beam Steel Guardrail + Instanced I-Beam Posts + Cat's-Eyes + Corner Chevrons
      const curbRedPos = [], curbWhtPos = [];
      const railPos = [], railIdx = [];
      const postMats = [];
      const catEyeMats = [];
      const chevronMats = [];
      const dummy = new THREE.Object3D();

      for (let i = 0; i < N; i++) {
        const s0 = samples[i];
        const s1 = samples[(i + 1) % N];
        const turnDot = s0.tan.dot(s1.tan);
        const isCorner = turnDot < 0.9992;
        const yaw = Math.atan2(s0.tan.x, s0.tan.z);

        // Determine outer side of sharp corner for glowing chevron boards
        const crossY = s0.tan.x * s1.tan.z - s0.tan.z * s1.tan.x;

        [-1, 1].forEach(side => {
          // 3D Raised Racing Curb (beveled upward lip from road edge to outer gutter!)
          const targetArr = (i % 2 === 0) ? curbRedPos : curbWhtPos;
          const inner = halfW * side;
          const outer = (halfW + 1.25) * side;
          const p0 = s0.pos.clone().addScaledVector(s0.right, inner);
          const p1 = s0.pos.clone().addScaledVector(s0.right, outer);
          const p2 = s1.pos.clone().addScaledVector(s1.right, inner);
          const p3 = s1.pos.clone().addScaledVector(s1.right, outer);
          const yIn = 0.09, yOut = 0.26;
          if (side < 0) {
            targetArr.push(
              p0.x, p0.y + yIn, p0.z, p2.x, p2.y + yIn, p2.z, p1.x, p1.y + yOut, p1.z,
              p1.x, p1.y + yOut, p1.z, p2.x, p2.y + yIn, p2.z, p3.x, p3.y + yOut, p3.z
            );
          } else {
            targetArr.push(
              p0.x, p0.y + yIn, p0.z, p1.x, p1.y + yOut, p1.z, p2.x, p2.y + yIn, p2.z,
              p1.x, p1.y + yOut, p1.z, p3.x, p3.y + yOut, p3.z, p2.x, p2.y + yIn, p2.z
            );
          }

          // Twin-Rib 3D Steel W-Beam Guardrail
          const off = (halfW + 1.28) * side;
          const a0 = s0.pos.clone().addScaledVector(s0.right, off);
          const a1 = s1.pos.clone().addScaledVector(s1.right, off);
          const vb = railPos.length / 3;
          railPos.push(
            a0.x, a0.y + 0.42, a0.z,
            a0.x, a0.y + 1.16, a0.z,
            a1.x, a1.y + 0.42, a1.z,
            a1.x, a1.y + 1.16, a1.z
          );
          railIdx.push(vb, vb + 2, vb + 1, vb + 1, vb + 2, vb + 3);

          // Steel Support Posts every 2 samples
          if (i % 2 === 0) {
            const pPos = s0.pos.clone().addScaledVector(s0.right, (halfW + 1.44) * side);
            dummy.position.set(pPos.x, pPos.y + 0.58, pPos.z);
            dummy.rotation.set(0, yaw, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            postMats.push(dummy.matrix.clone());
          }

          // Glowing Cat's-Eye Road Reflectors every 3 samples
          if (i % 3 === 0) {
            const cPos = s0.pos.clone().addScaledVector(s0.right, (halfW - 0.32) * side);
            dummy.position.set(cPos.x, cPos.y + 0.12, cPos.z);
            dummy.rotation.set(0, yaw, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            catEyeMats.push(dummy.matrix.clone());
          }

          // Glowing Corner Warning Chevron Boards on outside of tight turns!
          if (isCorner && i % 3 === 0 && ((crossY > 0 && side < 0) || (crossY < 0 && side > 0))) {
            const chPos = s0.pos.clone().addScaledVector(s0.right, (halfW + 2.0) * side);
            dummy.position.set(chPos.x, chPos.y + 1.75, chPos.z);
            dummy.rotation.set(0, yaw + (side > 0 ? Math.PI : 0), 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            chevronMats.push(dummy.matrix.clone());
          }
        });

        // Sculpted Twin Concrete Viaduct Bridge Piers + Hammerhead Cap Beam on elevated highway spans
        if (i % 9 === 0 && s0.pos.y > 2.6) {
          const h = s0.pos.y - 0.6;
          const pierGrp = new THREE.Group();
          pierGrp.position.set(s0.pos.x, 0, s0.pos.z);
          pierGrp.rotation.y = yaw;
          // Hammerhead top cross-beam
          const cap = new THREE.Mesh(new THREE.BoxGeometry(trackWidth * 0.88, 1.5, 2.8), MATS.pierConcrete);
          cap.position.y = h - 0.6;
          cap.castShadow = true;
          pierGrp.add(cap);
          // Twin fluted concrete columns
          [-halfW * 0.56, halfW * 0.56].forEach(px => {
            const col = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, h, 10), MATS.pierConcrete);
            col.position.set(px, h * 0.5 - 0.3, 0);
            col.castShadow = true;
            pierGrp.add(col);
          });
          trackGroup.add(pierGrp);
        }
      }

      if (curbRedPos.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(curbRedPos, 3));
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, MATS.curbRed); m.receiveShadow = true; trackGroup.add(m);
      }
      if (curbWhtPos.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(curbWhtPos, 3));
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, MATS.curbWhite); m.receiveShadow = true; trackGroup.add(m);
      }
      const railGeo = new THREE.BufferGeometry();
      railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPos, 3));
      railGeo.setIndex(railIdx);
      railGeo.computeVertexNormals();
      const railMesh = new THREE.Mesh(railGeo, MATS.railSteel);
      railMesh.castShadow = true; railMesh.receiveShadow = true;
      trackGroup.add(railMesh);

      function addInstBatch(geo, mat, matsArr, cast = false) {
        if (!matsArr.length) return;
        const im = new THREE.InstancedMesh(geo, mat, matsArr.length);
        im.userData.sharedGeo = true;
        im.castShadow = cast;
        for (let k = 0; k < matsArr.length; k++) im.setMatrixAt(k, matsArr[k]);
        im.instanceMatrix.needsUpdate = true;
        im.frustumCulled = false;
        trackGroup.add(im);
      }
      addInstBatch(GEO.railPost, MATS.railPost, postMats, false);
      addInstBatch(GEO.catEye, isCity ? MATS.catEyeCity : MATS.catEyeCountry, catEyeMats, false);
      addInstBatch(GEO.chevronSign, MATS.chevron, chevronMats, false);

      // 4) AAA Motorsport Start / Finish Steel Truss Gantry + Live 5-Pod F1 Starting Lights!
      const startIdx = Math.floor(startU * N) % N;
      const st = samples[startIdx];
      const gateGroup = new THREE.Group();
      gateGroup.position.copy(st.pos);
      gateGroup.rotation.y = Math.atan2(st.tan.x, st.tan.z);

      const trussMat = new THREE.MeshStandardMaterial({ color: 0x1e2432, roughness: 0.36, metalness: 0.85 });
      const accentMat = isCity ? MATS.neonCrowns[0] : MATS.neonCrowns[3];
      [-halfW - 1.8, halfW + 1.8].forEach(px => {
        // Twin steel truss legs + horizontal bracing per tower
        [-0.9, 0.9].forEach(pz => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 11.4, 10), trussMat);
          leg.position.set(px, 5.7, pz);
          leg.castShadow = true;
          gateGroup.add(leg);
        });
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.6, 10.6, 2.2), trussMat);
        brace.position.set(px, 5.4, 0);
        gateGroup.add(brace);
        const accent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 9.6, 0.24), accentMat);
        accent.position.set(px + (px > 0 ? -0.55 : 0.55), 5.4, 1.0);
        gateGroup.add(accent);
      });

      // Overhead Bridge Box-Truss + Glowing Digital LED Matrix Banner
      const bridgeTop = new THREE.Mesh(new THREE.BoxGeometry(trackWidth + 5.2, 0.75, 2.8), trussMat);
      bridgeTop.position.set(0, 11.2, 0);
      const banner = new THREE.Mesh(new THREE.BoxGeometry(trackWidth + 4.4, 2.75, 1.4), MATS.gantryBanner);
      banner.position.set(0, 9.4, 0);
      gateGroup.add(bridgeTop, banner);

      // 5 Live F1 Starting Light Pods hanging under the gantry!
      dynamicState.gantryLightMats = [];
      const podMat = new THREE.MeshStandardMaterial({ color: 0x0e1118, roughness: 0.4, metalness: 0.7 });
      for (let p = -2; p <= 2; p++) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.65, 0.65), podMat);
        pod.position.set(p * 2.2, 7.1, 0.4);
        gateGroup.add(pod);
        const bulbMat = new THREE.MeshStandardMaterial({
          color: 0x330808, emissive: 0xff1122, emissiveIntensity: 0.25, roughness: 0.1
        });
        const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 16), bulbMat);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(p * 2.2, 6.95, 0.76);
        gateGroup.add(bulb);
        dynamicState.gantryLightMats.push(bulbMat);
      }

      // Crisp Checkered Start/Finish Line Strip
      const finishStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(trackWidth, 3.6),
        new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.52, metalness: 0.08, side: THREE.DoubleSide })
      );
      finishStrip.rotation.x = -Math.PI / 2;
      finishStrip.position.set(0, 0.13, 0);
      gateGroup.add(finishStrip);
      trackGroup.add(gateGroup);

      // 5) Glowing Boost & Jump Pads (enhanced neon edges)
      pads.forEach((pad) => {
        const u = ((pad.u % 1) + 1) % 1;
        const s = getSampleAtU(u);
        const grp = new THREE.Group();
        grp.position.copy(s.pos);
        grp.rotation.order = 'YXZ';
        grp.rotation.y = Math.atan2(s.tan.x, s.tan.z);
        grp.rotation.x = -Math.asin(Math.max(-0.9, Math.min(0.9, s.tan.y)));

        if (pad.type === 'jump') {
          const ramp = new THREE.Mesh(
            new THREE.BoxGeometry(trackWidth * 0.58, 0.46, 11.8),
            new THREE.MeshStandardMaterial({ map: jumpPadTex, emissive: 0xFF6B00, emissiveIntensity: 1.05, roughness: 0.3 })
          );
          ramp.position.set(0, 0.95, 0);
          ramp.rotation.x = -0.18;
          grp.add(ramp);
        } else {
          const strip = new THREE.Mesh(
            new THREE.BoxGeometry(trackWidth * 0.52, 0.16, 13.8),
            new THREE.MeshStandardMaterial({ map: boostPadTex, emissive: 0x00F5D4, emissiveIntensity: 1.2, roughness: 0.25 })
          );
          strip.position.set(0, 0.16, 0);
          grp.add(strip);
        }
        padGroup.add(grp);
      });

      return roadMesh;
    }

    /* =========================================================================
       B. PHOTOREALISTIC WORLD SCENERY (OCEAN, SCULPTED TERRAIN, MOUNTAINS,
          TRAFFIC LIGHT STREAMS, PIT BUILDING, RAIN & MIST)
       ========================================================================= */
    function buildScenery({ sceneryGroup, samples, trackWidth, startU, themeType, isDark, isPointNearAnyRoad, getSampleAtU, groundMesh }) {
      const isCity = themeType === 'city';
      dynamicState.trafficInst = null;
      dynamicState.trafficRoutes = [];
      dynamicState.mistPlanes = [];
      dynamicState.rainPoints = null;
      dynamicState.terrainMesh = null;
      dynamicState.oceanMesh = null;

      let fireflyPoints = null;

      // 1) COUNTRY: True 140x140 Displaced 3D Sculpted Terrain Mesh (zero clipping with track!)
      //    CITY: Encircling Animated GLSL Coastal Bay Ocean surrounding the metropolis island!
      if (!isCity) {
        const segs = isMobileDevice ? 84 : 136;
        const size = 2500;
        const tGeo = new THREE.PlaneGeometry(size, size, segs, segs);
        tGeo.rotateX(-Math.PI / 2);
        const pos = tGeo.attributes.position;
        const colors = new Float32Array(pos.count * 3);
        const noise = window.ApexFX.makeNoise2D(4049);
        const lakeCenters = [
          { x: 0, z: 0, r: 120 },
          { x: -640, z: -460, r: 145 },
          { x: 640, z: 450, r: 132 }
        ];

        // Subsample road every 2nd sample for ultra-fast terrain distance blending
        const roadPts = [];
        for (let i = 0; i < samples.length; i += 2) roadPts.push(samples[i].pos);
        const flatRadius = trackWidth * 0.5 + 16;
        const blendSpan = 75;

        function evalCountryTerrain(x, z) {
          let minD2 = Infinity;
          for (let k = 0; k < roadPts.length; k++) {
            const dx = x - roadPts[k].x;
            const dz = z - roadPts[k].z;
            const d2 = dx * dx + dz * dz;
            if (d2 < minD2) minD2 = d2;
          }
          const roadDist = Math.sqrt(minD2);
          const roadBlend = Math.max(0, Math.min(1, (roadDist - flatRadius) / blendSpan));
          const smoothRoad = roadBlend * roadBlend * (3 - 2 * roadBlend);

          let lakeMask = 0;
          for (let l = 0; l < lakeCenters.length; l++) {
            const lc = lakeCenters[l];
            const ld = Math.hypot(x - lc.x, z - lc.z) / lc.r;
            if (ld < 1.35) {
              const lm = Math.max(0, 1.0 - ld / 1.35);
              lakeMask = Math.max(lakeMask, lm * lm);
            }
          }

          const f1 = noise.fbm((x + 1500) * 0.0022, (z + 1500) * 0.0022, 4, 64, 64);
          const f2 = noise.fbm((x + 800) * 0.0075, (z + 800) * 0.0075, 3, 64, 64);
          const radial = Math.max(0, (Math.hypot(x, z) - 520) / 720);
          let elev = (Math.pow(f1, 1.65) * 95 + f2 * 18 + radial * radial * 58) * smoothRoad;
          elev = elev * (1.0 - lakeMask) - lakeMask * 7.5;
          return { y: -0.18 + elev, elev, lakeMask, f2 };
        }
        dynamicState.sampleTerrainY = (x, z) => Math.max(-0.2, evalCountryTerrain(x, z).y);

        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const res = evalCountryTerrain(x, z);
          const { elev, lakeMask, f2 } = res;
          pos.setY(i, res.y);

          // Biome vertex coloring (lush valley grass -> rocky mountain slopes -> pebbled lakeshore)
          let r, g, b;
          if (lakeMask > 0.35) {
            r = 0.38; g = 0.36; b = 0.32; // Pebbled shoreline
          } else if (elev > 44) {
            r = 0.42; g = 0.44; b = 0.48; // Alpine granite rock
          } else if (elev > 16) {
            const t = (elev - 16) / 28;
            r = 0.24 + t * 0.18; g = 0.36 + t * 0.06; b = 0.22 + t * 0.22; // Pine slope transition
          } else {
            r = 0.22 + f2 * 0.14; g = 0.38 + f2 * 0.18; b = 0.22 + f2 * 0.08; // Lush valley grass
          }
          colors[i * 3] = r;
          colors[i * 3 + 1] = g;
          colors[i * 3 + 2] = b;
        }
        tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        tGeo.computeVertexNormals();
        const tSuite = window.ApexFX.createPhotorealGroundSuite(isDark, 'countryside', aniso);
        const tMat = new THREE.MeshStandardMaterial({
          map: tSuite.map,
          normalMap: tSuite.normalMap,
          normalScale: new THREE.Vector2(1.2, 1.2),
          vertexColors: true,
          roughness: 0.92,
          metalness: 0.02
        });
        const tMesh = new THREE.Mesh(tGeo, tMat);
        tMesh.receiveShadow = true;
        sceneryGroup.add(tMesh);
        dynamicState.terrainMesh = tMesh;
        if (groundMesh) groundMesh.visible = false;
      } else {
        dynamicState.sampleTerrainY = () => 0;
        if (groundMesh) groundMesh.visible = true;
        // GTA 6 Vice City Coastal Bay Ocean Ring encircling the metropolis horizon!
        const oceanGeo = new THREE.RingGeometry(560, 2600, 72, 18);
        oceanGeo.rotateX(-Math.PI / 2);
        const oceanMesh = new THREE.Mesh(oceanGeo, MATS.water);
        oceanMesh.position.y = 0.18;
        sceneryGroup.add(oceanMesh);
        dynamicState.oceanMesh = oceanMesh;

        // Glowing Coastal Seawall Promenade separating city island from the bay
        const seawall = new THREE.Mesh(
          new THREE.TorusGeometry(562, 1.6, 8, 96),
          new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.72, metalness: 0.22 })
        );
        seawall.rotation.x = Math.PI / 2;
        seawall.position.y = 0.85;
        sceneryGroup.add(seawall);
      }

      // 2) Outer Mountain / Distant Skyline Silhouette Ring
      const hillCount = isCity ? 36 : 42;
      const peakInst = new THREE.InstancedMesh(GEO.alpinePeak, MATS.alpinePeak, hillCount);
      peakInst.userData.sharedGeo = true;
      const hDummy = new THREE.Object3D();
      for (let i = 0; i < hillCount; i++) {
        const ang = (i / hillCount) * Math.PI * 2 + (i % 3) * 0.05;
        const dist = (isCity ? 1320 : 1120) + (i % 4) * 195;
        const radius = (isCity ? 180 : 210) + (i % 5) * 62;
        const height = (isCity ? 95 : 165) + ((i * 37) % (isCity ? 120 : 220));
        hDummy.position.set(Math.cos(ang) * dist, height * 0.44 - 8, Math.sin(ang) * dist);
        hDummy.rotation.set(0, i * 1.37, 0);
        hDummy.scale.set(radius, height, radius * (0.85 + (i % 3) * 0.15));
        hDummy.updateMatrix();
        peakInst.setMatrixAt(i, hDummy.matrix);
      }
      peakInst.instanceMatrix.needsUpdate = true;
      peakInst.frustumCulled = false;
      sceneryGroup.add(peakInst);

      // 3) CITY: Living Distant Highway Traffic Light Streams + Atmospheric Night Drizzle
      if (isCity) {
        // Outer perimeter city skyline super-towers along the coastal horizon (gives epic scale!)
        const outerCount = isMobileDevice ? 28 : 54;
        const outerBoxes = new Map();
        const oDummy = new THREE.Object3D();
        for (let i = 0; i < outerCount; i++) {
          const ang = (i / outerCount) * Math.PI * 2 + 0.03;
          const dist = 620 + (i % 4) * 75;
          const w = 26 + (i % 4) * 10;
          const d = 24 + ((i * 3) % 4) * 9;
          const h = 88 + ((i * 47) % 165);
          const mi = i % MATS.buildings.length;
          if (!outerBoxes.has(mi)) outerBoxes.set(mi, []);
          oDummy.position.set(Math.cos(ang) * dist, h * 0.5 - 2, Math.sin(ang) * dist);
          oDummy.rotation.set(0, -ang, 0);
          oDummy.scale.set(w, h, d);
          oDummy.updateMatrix();
          outerBoxes.get(mi).push(oDummy.matrix.clone());
        }
        outerBoxes.forEach((matsArr, mi) => {
          const im = new THREE.InstancedMesh(GEO.unitBox, MATS.buildings[mi], matsArr.length);
          im.userData.sharedGeo = true;
          matsArr.forEach((m, k) => im.setMatrixAt(k, m));
          im.instanceMatrix.needsUpdate = true;
          im.frustumCulled = false;
          sceneryGroup.add(im);
        });

        // Living Distant City Highway Traffic Light Streams (warm headlights & ruby taillights!)
        const carCount = isMobileDevice ? 44 : 110;
        const streakGeo = new THREE.BoxGeometry(1.1, 0.55, 4.2);
        const streakMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const trafficInst = new THREE.InstancedMesh(streakGeo, streakMat, carCount);
        trafficInst.frustumCulled = false;
        const col = new THREE.Color();
        const routes = [];
        for (let i = 0; i < carCount; i++) {
          const ringRadius = 515 + (i % 3) * 18;
          const dir = (i % 2 === 0) ? 1 : -1;
          const speed = (0.045 + (i % 5) * 0.012) * dir;
          const phase = (i / carCount) * Math.PI * 2;
          const elev = (i % 4 === 0) ? 14.5 : 1.6;
          routes.push({ r: ringRadius, speed, phase, elev, dir });
          // Headlights warm white vs tail lights vivid red
          col.setHex(dir > 0 ? 0xffefc2 : 0xff2238);
          trafficInst.setColorAt(i, col);
        }
        if (trafficInst.instanceColor) trafficInst.instanceColor.needsUpdate = true;
        sceneryGroup.add(trafficInst);
        trafficInst.userData.dynamic = true;
        dynamicState.trafficInst = trafficInst;
        dynamicState.trafficRoutes = routes;

        // Subtle Shimmering Night Drizzle / Mist Specks floating around the track
        if (!isMobileDevice) {
          const rCount = 420;
          const rPos = new Float32Array(rCount * 3);
          for (let i = 0; i < rCount; i++) {
            rPos[i * 3] = (rngStatic() - 0.5) * 180;
            rPos[i * 3 + 1] = rngStatic() * 48;
            rPos[i * 3 + 2] = (rngStatic() - 0.5) * 180;
          }
          const rGeo = new THREE.BufferGeometry();
          rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
          const rMat = new THREE.PointsMaterial({
            color: 0xaad8ff,
            size: 0.42,
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          });
          const rainPts = new THREE.Points(rGeo, rMat);
          rainPts.frustumCulled = false;
          rainPts.userData.dynamic = true;
          sceneryGroup.add(rainPts);
          dynamicState.rainPoints = rainPts;
        }
      } else {
        // COUNTRYSIDE: Photorealistic Animated GLSL Alpine Lakes + Valley Mist + Glowing Fireflies
        const lakeCandidates = [
          { x: 0, z: 0, rx: 118, rz: 82 },
          { x: -640, z: -460, rx: 140, rz: 98 },
          { x: 640, z: 450, rx: 128, rz: 88 }
        ];
        lakeCandidates.forEach(lc => {
          if (!isPointNearAnyRoad(lc.x, lc.z, Math.max(lc.rx, lc.rz) * 0.58)) {
            const lakeGeo = new THREE.CircleGeometry(1, 36);
            lakeGeo.rotateX(-Math.PI / 2);
            const lake = new THREE.Mesh(lakeGeo, MATS.water);
            lake.scale.set(lc.rx, 1, lc.rz);
            lake.position.set(lc.x, -0.35, lc.z);
            sceneryGroup.add(lake);

            // Soft drifting volumetric valley mist layer skimming above the lake!
            const mist = new THREE.Mesh(
              new THREE.PlaneGeometry(lc.rx * 2.2, lc.rz * 2.2),
              new THREE.MeshBasicMaterial({
                map: APEX_PBR.lightHalo,
                color: 0x9ec5e8,
                transparent: true,
                opacity: 0.12,
                depthWrite: false
              })
            );
            mist.rotation.x = -Math.PI / 2;
            mist.position.set(lc.x, 2.2, lc.z);
            mist.userData.dynamic = true;
            sceneryGroup.add(mist);
            dynamicState.mistPlanes.push(mist);
          }
        });

        const ffCount = isMobileDevice ? 95 : 280;
        const ffPos = new Float32Array(ffCount * 3);
        for (let i = 0; i < ffCount; i++) {
          ffPos[i * 3] = (rngStatic() - 0.5) * 1300;
          ffPos[i * 3 + 1] = 2.0 + rngStatic() * 26;
          ffPos[i * 3 + 2] = (rngStatic() - 0.5) * 1300;
        }
        const ffGeo = new THREE.BufferGeometry();
        ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
        const ffMat = new THREE.PointsMaterial({
          color: 0xE9FF70,
          size: 3.6,
          map: APEX_PBR.lightHalo,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        fireflyPoints = new THREE.Points(ffGeo, ffMat);
        fireflyPoints.userData.dynamic = true;
        sceneryGroup.add(fireflyPoints);
      }

      // 4) Detailed Multi-Bay Architectural Pit-Lane Complex near Start/Finish Arch
      if (samples.length > 0) {
        const st = getSampleAtU(startU);
        const yaw = Math.atan2(st.tan.x, st.tan.z);
        const halfW = trackWidth * 0.5;
        const pitPos = st.pos.clone().addScaledVector(st.right, -(halfW + 19));
        if (!isPointNearAnyRoad(pitPos.x, pitPos.z, 10)) {
          const pitGrp = new THREE.Group();
          pitGrp.position.set(pitPos.x, 0, pitPos.z);
          pitGrp.rotation.y = yaw;

          const wallMat = new THREE.MeshStandardMaterial({ color: isCity ? 0x1d2332 : 0x523f32, roughness: 0.58, metalness: 0.25 });
          const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x26415e, emissive: 0x1b3a56, emissiveIntensity: 0.8, roughness: 0.08, metalness: 0.4, clearcoat: 1.0 });
          const roofAccent = isCity ? MATS.neonCrowns[0] : MATS.neonCrowns[3];
          const bayLightMat = new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xffe4a0, emissiveIntensity: 1.8 });

          const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(14, 6.2, 48), wallMat);
          lowerBody.position.y = 3.1; lowerBody.castShadow = true;
          const upperObs = new THREE.Mesh(new THREE.BoxGeometry(12.4, 4.2, 42), glassMat);
          upperObs.position.y = 8.2;
          const canopy = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.85, 50), wallMat);
          canopy.position.set(1.2, 10.7, 0);
          const neonEdge = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 50.2), roofAccent);
          neonEdge.position.set(9.9, 10.7, 0);
          pitGrp.add(lowerBody, upperObs, canopy, neonEdge);

          for (let b = -2; b <= 2; b += 1) {
            const bay = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.6, 7.2), new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.8 }));
            bay.position.set(7.05, 2.3, b * 9.0);
            const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 6.8), bayLightMat);
            strip.position.set(7.08, 4.75, b * 9.0);
            pitGrp.add(bay, strip);
          }
          sceneryGroup.add(pitGrp);
        }
      }

      return fireflyPoints;
    }

    /* =========================================================================
       C. INSTANCED PHOTOREALISTIC DECORATIONS (MULTI-TIER SKYSCRAPERS, PALMS,
          VOLUMETRIC STREETLIGHTS, FLOODLIGHT TOWERS, ORGANIC FORESTS & CHALETS)
       ========================================================================= */
    function buildDecos({ decoGroup, decos, themeType }) {
      const batches = new Map();
      const isCity = themeType === 'city';
      const parentObj = new THREE.Object3D();
      const childObj = new THREE.Object3D();
      const worldMat = new THREE.Matrix4();

      function pushInst(key, geo, mat, castShadow, px, py, pz, rx, ry, rz, sx, sy, sz) {
        let b = batches.get(key);
        if (!b) {
          b = { geo, mat, castShadow, mats: [] };
          batches.set(key, b);
        }
        childObj.position.set(px, py, pz);
        childObj.rotation.set(rx, ry, rz);
        childObj.scale.set(sx, sy, sz);
        childObj.updateMatrix();
        worldMat.multiplyMatrices(parentObj.matrix, childObj.matrix);
        b.mats.push(worldMat.clone());
      }

      decos.forEach((d, idx) => {
        const sc = d.scale || 1;
        const baseY = (d.y !== undefined)
          ? d.y
          : (!isCity ? dynamicState.sampleTerrainY(d.x, d.z) : 0);
        parentObj.position.set(d.x, baseY, d.z);
        parentObj.rotation.set(0, d.rot || 0, 0);
        parentObj.scale.setScalar(sc);
        parentObj.updateMatrix();

        if (d.type === 'building') {
          const w = 18 + (idx % 4) * 6;
          const dep = 18 + ((idx * 3) % 4) * 6;
          const h = 44 + ((idx * 23) % 94);
          const mi = idx % MATS.buildings.length;
          const ri = idx % MATS.neonCrowns.length;

          // Architectural Podium Base
          pushInst('pod', GEO.unitBox, MATS.podiumDark, true, 0, 4.5, 0, 0, 0, 0, w + 3.4, 9, dep + 3.4);
          // Main Curtain-Wall Glass Tower Shaft
          pushInst('b' + mi, GEO.unitBox, MATS.buildings[mi], true, 0, h * 0.5, 0, 0, 0, 0, w, h, dep);
          // Stepped Setback Upper Tower (adds authentic iconic skyline silhouette!)
          if (idx % 3 !== 0) {
            const uh = 14 + (idx % 4) * 8;
            pushInst('b' + mi, GEO.unitBox, MATS.buildings[mi], false, 0, h + uh * 0.5, 0, 0, 0, 0, w * 0.68, uh, dep * 0.68);
            pushInst('nr' + ri, GEO.unitBox, MATS.neonCrowns[ri], false, 0, h + uh + 0.55, 0, 0, 0, 0, w * 0.72, 1.1, dep * 0.72);
            // Rooftop Spire + Blinking Red Aviation Beacon on tallest towers!
            if (h > 80) {
              const sh = 18 + (idx % 3) * 8;
              pushInst('sp', GEO.spire, MATS.spireMetal, false, 0, h + uh + sh * 0.5, 0, 0, 0, 0, 1, sh, 1);
              pushInst('av', GEO.beacon, MATS.aviationRed, false, 0, h + uh + sh + 0.6, 0, 0, 0, 0, 1, 1, 1);
            }
          } else {
            // Flat-top glowing architectural crown + rooftop HVAC box
            pushInst('nr' + ri, GEO.unitBox, MATS.neonCrowns[ri], false, 0, h + 0.65, 0, 0, 0, 0, w + 0.8, 1.3, dep + 0.8);
            pushInst('pod', GEO.unitBox, MATS.podiumDark, false, 0, h + 2.8, 0, 0, 0, 0, w * 0.45, 4.2, dep * 0.45);
          }
        } else if (d.type === 'palm') {
          // GTA 6 Iconic Curved Tropical Palm Tree!
          pushInst('pt', GEO.palmTrunk, MATS.palmBark, true, 0, 0, 0, 0, 0, 0, 1, 1, 1);
          pushInst('pc', GEO.palmCrown, MATS.palmLeaf, false, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        } else if (d.type === 'cottage') {
          const wi = idx % 2;
          // Stone foundation plinth extending beneath chalet so hillside placements never float!
          pushInst('cfound', GEO.unitBox, MATS.cottageChimney, false, 0, -2.2, 0, 0, 0, 0, 12.8, 4.8, 10.4);
          pushInst('cw' + wi, GEO.cottageWall, MATS.cottageWall[wi], true, 0, 3.4, 0, 0, 0, 0, 1, 1, 1);
          pushInst('cr', GEO.cottageRoof, MATS.cottageRoof, false, 0, 9.4, 0, 0, Math.PI / 4, 0, 1, 1, 1);
          pushInst('ch', GEO.cottageChimney, MATS.cottageChimney, false, 3.8, 9.2, -2.0, 0, 0, 0, 1, 1, 1);
          pushInst('cwn', GEO.cottageWin, MATS.cottageWin, false, -2.8, 3.5, 5.06, 0, 0, 0, 1, 1, 1);
          pushInst('cwn', GEO.cottageWin, MATS.cottageWin, false, 2.8, 3.5, 5.06, 0, 0, 0, 1, 1, 1);
          pushInst('lp_c', GEO.lightPool, MATS.lightPoolCountry, false, 0, 0.16, 7.6, 0, 0, 0, 0.85, 1, 0.85);
        } else if (d.type === 'tree') {
          if (idx % 3 === 0) {
            // Organic Broadleaf Canopy Tree
            const bi = idx % MATS.broadLeaf.length;
            pushInst('tt', GEO.pineTrunk, MATS.pineTrunk, true, 0, 3.1, 0, 0, 0, 0, 1.15, 1.1, 1.15);
            pushInst('bc' + bi, GEO.broadCrown, MATS.broadLeaf[bi], true, 0, 9.2, 0, 0, 0, 0, 1.15, 1.0, 1.15);
          } else {
            // 3-Tier Sculpted Alpine Evergreen Pine
            const li = idx % MATS.pineLeaf.length;
            pushInst('tt', GEO.pineTrunk, MATS.pineTrunk, true, 0, 3.0, 0, 0, 0, 0, 1, 1, 1);
            pushInst('p1_' + li, GEO.pineTier1, MATS.pineLeaf[li], true, 0, 7.6, 0, 0, 0, 0, 1, 1, 1);
            pushInst('p2_' + li, GEO.pineTier2, MATS.pineLeaf[li], false, 0, 11.4, 0, 0, 0.5, 0, 1, 1, 1);
            pushInst('p3_' + li, GEO.pineTier3, MATS.pineLeaf[li], false, 0, 14.8, 0, 0, 1.1, 0, 1, 1, 1);
          }
        } else if (d.type === 'lamp') {
          pushInst('lp', GEO.lampPole, MATS.lampPole, false, 0, 0, 0, 0, 0, 0, 1, 1, 1);
          pushInst('lb', GEO.lampHead, isCity ? MATS.lampGlowCity : MATS.lampGlowCountry, false, 0, 11.5, 3.1, 0, 0, 0, 1, 1, 1);
          pushInst(isCity ? 'lpl_c' : 'lpl_r', GEO.lightPool, isCity ? MATS.lightPoolCity : MATS.lightPoolCountry, false, 0, 0.14, 4.2, 0, 0, 0, 1, 1, 1);
        } else if (d.type === 'stand') {
          for (let tier = 0; tier < 4; tier++) {
            pushInst('ss', GEO.standStep, MATS.standBase, false, 0, 0.9 + tier * 1.6, -tier * 2.5, 0, 0, 0, 1, 1, 1);
            pushInst('st' + tier, GEO.standSeat, MATS.standSeats[tier % 4], false, 0, 2.0 + tier * 1.6, -tier * 2.5, 0, 0, 0, 1, 1, 1);
          }
          pushInst('sr', GEO.standRoof, MATS.standRoof, false, 0, 10.9, -3.6, 0.14, 0, 0, 1, 1, 1);
          // Stadium Floodlight Mast beside Grandstand with volumetric sky shaft!
          pushInst('ft', GEO.floodTower, MATS.lampPole, false, -13.5, 14.0, -7.2, 0, 0, 0, 1, 1, 1);
          pushInst('fh', GEO.floodHead, MATS.floodHead, false, -13.5, 28.0, -6.5, 0.42, 0, 0, 1, 1, 1);
          pushInst('fb', GEO.floodBeam, MATS.floodBeam, false, -13.5, 14.5, 4.5, -0.52, 0, 0, 1, 1, 1);
        } else if (d.type === 'billboard') {
          const bi = idx % MATS.billboards.length;
          pushInst('bp', GEO.bbPole, MATS.bbPole, false, -5.0, 5.2, 0, 0, 0, 0, 1, 1, 1);
          pushInst('bp', GEO.bbPole, MATS.bbPole, false, 5.0, 5.2, 0, 0, 0, 0, 1, 1, 1);
          pushInst('bf', GEO.bbFrame, MATS.bbPole, false, 0, 10.2, 0, 0, 0, 0, 1, 1, 1);
          pushInst('bb' + bi, GEO.bbBoard, MATS.billboards[bi], false, 0, 10.2, 0, 0, 0, 0, 1, 1, 1);
        } else if (d.type === 'rock') {
          pushInst('rk', GEO.rock, MATS.rock, true, 0, 3.4, 0, 0, 0, 0, 1.35, 0.85, 1.2);
        }
      });

      batches.forEach(b => {
        const im = new THREE.InstancedMesh(b.geo, b.mat, b.mats.length);
        im.userData.sharedGeo = true;
        im.castShadow = b.castShadow && !isMobileDevice;
        im.receiveShadow = true;
        for (let i = 0; i < b.mats.length; i++) im.setMatrixAt(i, b.mats[i]);
        im.instanceMatrix.needsUpdate = true;
        im.frustumCulled = false;
        im.matrixAutoUpdate = false;
        im.updateMatrix();
        decoGroup.add(im);
      });
    }

    /* =========================================================================
       D. PER-FRAME WORLD ANIMATIONS (WATER, TRAFFIC STREAMS, BEACONS, RAIN, MIST, F1 LIGHTS)
       ========================================================================= */
    const _tDummy = new THREE.Object3D();
    function updateWorld(dt, tSec, { carPos, carHeading, carDriftAngle, isBraking, boostIntensity, boostColorHex, isDark, isCity, fogColor, fogDensity }) {
      // Update Wet Road Dynamic Car Reflection Uniforms
      wetRoadUniforms.uTime.value = tSec;
      wetRoadUniforms.uDusk.value = isDark ? 0.0 : 1.0;
      wetRoadUniforms.uIsCity.value = isCity ? 1.0 : 0.0;
      if (carPos) {
        wetRoadUniforms.uCarPos.value.copy(carPos);
        const yaw = carHeading + carDriftAngle;
        wetRoadUniforms.uCarFwd.value.set(Math.sin(yaw), 0, Math.cos(yaw));
      }
      wetRoadUniforms.uBrakeIntensity.value = isBraking ? 1.0 : 0.25;
      wetRoadUniforms.uBoostIntensity.value = boostIntensity;
      if (boostColorHex !== undefined) wetRoadUniforms.uBoostColor.value.setHex(boostColorHex);

      // Update GLSL Animated Water Shader
      waterObj.uniforms.uTime.value = tSec;
      waterObj.uniforms.uDusk.value = isDark ? 0.0 : 1.0;
      waterObj.uniforms.uIsCity.value = isCity ? 1.0 : 0.0;
      if (fogColor) waterObj.uniforms.uFogColor.value.copy(fogColor);
      if (fogDensity !== undefined) waterObj.uniforms.uFogDensity.value = fogDensity;

      // Blinking Red Aviation Beacons on Skyscraper Spires
      dynamicState.aviationMat.emissiveIntensity = (Math.sin(tSec * 3.8) > 0.15) ? 4.2 : 0.2;

      // Animate Distant City Highway Traffic Light Streams
      if (dynamicState.trafficInst && dynamicState.trafficRoutes.length) {
        const routes = dynamicState.trafficRoutes;
        for (let i = 0; i < routes.length; i++) {
          const rt = routes[i];
          const a = rt.phase + tSec * rt.speed;
          const x = Math.cos(a) * rt.r;
          const z = Math.sin(a) * rt.r;
          _tDummy.position.set(x, rt.elev, z);
          _tDummy.rotation.set(0, -a + (rt.dir > 0 ? 0 : Math.PI), 0);
          _tDummy.scale.set(1, 1, 1);
          _tDummy.updateMatrix();
          dynamicState.trafficInst.setMatrixAt(i, _tDummy.matrix);
        }
        dynamicState.trafficInst.instanceMatrix.needsUpdate = true;
      }

      // Gently drift valley mist over Alpine Lakes
      for (let i = 0; i < dynamicState.mistPlanes.length; i++) {
        const m = dynamicState.mistPlanes[i];
        m.position.y = 2.0 + Math.sin(tSec * 0.7 + i * 1.9) * 0.75;
        m.rotation.z = tSec * 0.025 * (i % 2 === 0 ? 1 : -1);
      }

      // Subtle Night Drizzle Raindrops following the car in City Night
      if (dynamicState.rainPoints && carPos) {
        dynamicState.rainPoints.visible = isDark && isCity;
        if (dynamicState.rainPoints.visible) {
          dynamicState.rainPoints.position.set(carPos.x, carPos.y, carPos.z);
          const posAttr = dynamicState.rainPoints.geometry.attributes.position;
          for (let i = 0; i < posAttr.count; i++) {
            let y = posAttr.getY(i) - dt * 28.0;
            if (y < -2) y += 48;
            posAttr.setY(i, y);
          }
          posAttr.needsUpdate = true;
        }
      }
    }

    // Update Physical F1 Gantry Starting Lights during 3-2-1-GO countdown!
    function setGantryCountdownState(step) {
      const mats = dynamicState.gantryLightMats;
      if (!mats || !mats.length) return;
      mats.forEach((m, idx) => {
        if (step === 'GO') {
          m.color.setHex(0x10ff88);
          m.emissive.setHex(0x00ff88);
          m.emissiveIntensity = 3.8;
        } else if (step === 3) {
          const on = idx < 2;
          m.color.setHex(on ? 0xff2222 : 0x260808);
          m.emissive.setHex(0xff1111);
          m.emissiveIntensity = on ? 3.8 : 0.15;
        } else if (step === 2) {
          const on = idx < 4;
          m.color.setHex(on ? 0xff2222 : 0x260808);
          m.emissive.setHex(0xff1111);
          m.emissiveIntensity = on ? 3.8 : 0.15;
        } else if (step === 1) {
          m.color.setHex(0xff2222);
          m.emissive.setHex(0xff1111);
          m.emissiveIntensity = 4.2;
        } else {
          m.color.setHex(0x2a0808);
          m.emissive.setHex(0xff1122);
          m.emissiveIntensity = 0.25;
        }
      });
    }

    function updateTerrainTheme(isDark) {
      if (!dynamicState.terrainMesh || !dynamicState.terrainMesh.material) return;
      const mat = dynamicState.terrainMesh.material;
      if (mat.map) mat.map.dispose();
      if (mat.normalMap) mat.normalMap.dispose();
      const suite = window.ApexFX.createPhotorealGroundSuite(isDark, 'countryside', aniso);
      mat.map = suite.map;
      mat.normalMap = suite.normalMap;
      mat.needsUpdate = true;
    }

    return {
      buildTrackVisuals,
      buildScenery,
      buildDecos,
      updateWorld,
      setGantryCountdownState,
      updateTerrainTheme,
      MATS
    };
  }

  window.ApexWorldHD = {
    createWorldSystem
  };
})();
