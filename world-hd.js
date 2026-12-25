/* =========================================================================
   APEX CIRCUIT 3D — GTA 6 STYLE INTERCONNECTED REALISTIC METROPOLIS ENGINE
   Cross-Streets, Raised Sidewalks, Traffic Signals, 3D Overpass Traffic,
   10 Distinct Realistic Building Archetypes, Parked Cars & Coastal Beach!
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

    // 1) Wet-After-Rain Anti-Tiling PBR Asphalt Road + Real-Time Reflection Shader
    const wetAsphalt = window.ApexFX.createWetAsphaltSuite(aniso);
    const roadMat = new THREE.MeshStandardMaterial({
      map: wetAsphalt.map,
      normalMap: wetAsphalt.normalMap,
      normalScale: new THREE.Vector2(0.88, 0.88),
      roughnessMap: wetAsphalt.roughnessMap,
      roughness: 1.0,
      metalness: 0.12,
      envMapIntensity: 1.45,
      side: THREE.DoubleSide
    });
    const wetRoadUniforms = window.ApexFX.enhanceWetRoadMaterial(roadMat);

    // Side-street asphalt material (darker weathered urban avenue)
    const sideRoadMat = new THREE.MeshStandardMaterial({
      color: 0x2f333b,
      roughness: 0.86,
      metalness: 0.06,
      side: THREE.DoubleSide
    });

    // 2) Animated GLSL Coastal Bay Water Material
    const waterObj = window.ApexFX.createPhotorealWaterMaterial();

    // 3) 10 Realistic Architectural Facade PBR Suites (NO cheap neon stripes!)
    const facadeSuites = window.ApexFX.createBuildingFacadeSuites(isMobileDevice ? 2 : 8);
    const buildingMats = facadeSuites.map(s => new THREE.MeshStandardMaterial({
      map: s.map,
      emissive: 0xffe4b8,
      emissiveMap: s.emissiveMap,
      emissiveIntensity: 0.55,
      roughnessMap: s.roughnessMap,
      roughness: 0.84,
      metalness: 0.22,
      envMapIntensity: 1.35
    }));

    // Realistic tasteful commercial billboards (not overwhelming neon)
    const billboardTexs = window.ApexFX.createRichBillboards(isMobileDevice ? 2 : 8);
    const billboardMats = billboardTexs.map(tex => new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.10
    }));

    // 4) Realistic Motorsport Start/Finish Gantry Banner Texture
    function createGantryBannerTexture() {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 192;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#141922';
      ctx.fillRect(0, 0, 1024, 192);
      const sq = 24;
      for (let y = 0; y < 192; y += sq) {
        for (let x = 0; x < 144; x += sq) {
          const w = ((x / sq + y / sq) % 2 === 0);
          ctx.fillStyle = w ? '#f1f5f9' : '#181d26';
          ctx.fillRect(x, y, sq, sq);
          ctx.fillRect(1024 - 144 + x, y, sq, sq);
        }
      }
      ctx.strokeStyle = '#e5a93c';
      ctx.lineWidth = 6;
      ctx.strokeRect(156, 14, 712, 164);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 54px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VICE GRAND PRIX CIRCUIT', 512, 82);
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 22px Orbitron, sans-serif';
      ctx.fillText('6.4 KM METROPOLITAN STREET LOOP · SECTOR 01', 512, 144);
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = aniso;
      return tex;
    }

    // 5) Shared High-Craft Procedural Geometries
    function createPalmTrunkGeo() {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.45, 4.5, 0.2),
        new THREE.Vector3(1.15, 9.2, 0.35),
        new THREE.Vector3(1.55, 13.4, 0.4)
      ]);
      const geo = new THREE.TubeGeometry(curve, 10, 0.44, 7, false);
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
      const positions = [], normals = [], indices = [];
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
          const px = r * cosY, pz = r * sinY;
          const rx = -sinY * w, rz = cosY * w;
          positions.push(px - rx, y - 0.16 * w, pz - rz, px, y + 0.08, pz, px + rx, y - 0.16 * w, pz + rz);
          normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        }
        for (let s = 0; s < segs; s++) {
          const a = vOff + s * 3, b = a + 3;
          indices.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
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

    function createBroadleafCrownGeo() {
      const g = new THREE.IcosahedronGeometry(4.6, 1);
      const pos = g.attributes.position;
      const n = window.ApexFX.makeNoise2D(5521);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const f = n.fbm((x + 20) * 0.32, (z + 20) * 0.32 + y * 0.2, 2, 32, 32);
        const s = 0.78 + f * 0.44;
        pos.setXYZ(i, x * s, y * s * 0.85, z * s);
      }
      g.computeVertexNormals();
      return g;
    }

    // Sloped-crown skyscraper wedge geometry (distinct architectural roof!)
    function createSlopedCrownGeo() {
      const s = new THREE.Shape();
      s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 1.0); s.lineTo(-0.5, 0.25); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 1.0, bevelEnabled: false });
      g.translate(0, 0, -0.5);
      g.computeVertexNormals();
      return g;
    }

    function createModernLampGeo() {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 9.6, 0),
        new THREE.Vector3(0, 11.4, 0.8),
        new THREE.Vector3(0, 11.7, 3.0)
      ]);
      return new THREE.TubeGeometry(curve, 12, 0.20, 8, false);
    }

    function createCoastalRidgeGeo() {
      const g = new THREE.ConeGeometry(1.0, 1.0, 14, 6, false);
      const pos = g.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const n = window.ApexFX.makeNoise2D(7741);
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const hNorm = Math.max(0, Math.min(1, y + 0.5));
        const ridge = n.fbm((x + 4) * 2.4, (z + 4) * 2.4, 3, 32, 32);
        const crag = (1.0 - hNorm * 0.5) * (0.72 + ridge * 0.62);
        x *= crag; z *= crag;
        y += (ridge - 0.5) * 0.14 * (1.0 - Math.abs(hNorm - 0.5));
        pos.setXYZ(i, x, y, z);
        // Subtle lush tropical coastal foothills -> weathered stone ridges
        colors[i * 3]     = 0.20 + hNorm * 0.18 + ridge * 0.08;
        colors[i * 3 + 1] = 0.28 + hNorm * 0.14 + ridge * 0.08;
        colors[i * 3 + 2] = 0.22 + hNorm * 0.16 + ridge * 0.08;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.computeVertexNormals();
      return g;
    }

    // Realistic 3D Sedan Body Geometry for Parked & Live Traffic Cars!
    function createTrafficCarGeo() {
      const s = new THREE.Shape();
      s.moveTo(-2.2, 0.32); s.lineTo(2.2, 0.32); s.lineTo(2.25, 0.72);
      s.lineTo(1.25, 0.88); s.lineTo(0.75, 1.44); s.lineTo(-0.85, 1.44);
      s.lineTo(-1.45, 0.92); s.lineTo(-2.2, 0.82); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 1.85, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
      g.translate(0, 0, -0.925);
      g.rotateY(-Math.PI / 2);
      g.computeVertexNormals();
      return g;
    }

    const GEO = {
      unitBox: new THREE.BoxGeometry(1, 1, 1),
      octTower: new THREE.CylinderGeometry(0.55, 0.58, 1, 8),
      cylTower: new THREE.CylinderGeometry(0.52, 0.52, 1, 20),
      slopedCrown: createSlopedCrownGeo(),
      hipRoof: new THREE.ConeGeometry(0.76, 1, 4),
      gableRoof: new THREE.CylinderGeometry(0.55, 0.55, 1, 3),
      spire: new THREE.CylinderGeometry(0.06, 0.42, 1, 6),
      beacon: new THREE.SphereGeometry(0.65, 8, 6),
      palmTrunk: createPalmTrunkGeo(),
      palmCrown: createPalmCrownGeo(),
      treeTrunk: new THREE.CylinderGeometry(0.42, 0.68, 5.2, 7),
      broadCrown: createBroadleafCrownGeo(),
      coastalRidge: createCoastalRidgeGeo(),
      lampPole: createModernLampGeo(),
      lampHead: new THREE.BoxGeometry(1.1, 0.26, 1.75),
      lightPool: new THREE.PlaneGeometry(17.5, 17.5),
      standStep: new THREE.BoxGeometry(26, 1.8, 3.4),
      standSeat: new THREE.BoxGeometry(25, 0.65, 1.7),
      standRoof: new THREE.BoxGeometry(27, 0.75, 12.5),
      bbPole: new THREE.CylinderGeometry(0.36, 0.48, 10.5, 8),
      bbFrame: new THREE.BoxGeometry(14.8, 7.6, 0.55),
      bbBoard: new THREE.BoxGeometry(14.2, 7.0, 0.64),
      catEye: new THREE.BoxGeometry(0.34, 0.12, 0.50),
      railPost: new THREE.BoxGeometry(0.22, 1.25, 0.22),
      chevronSign: new THREE.BoxGeometry(1.8, 1.4, 0.16),
      trafficCar: createTrafficCarGeo(),
      umbrellaTop: new THREE.ConeGeometry(2.6, 1.1, 8),
      umbrellaPole: new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6),
      signalPole: new THREE.CylinderGeometry(0.22, 0.28, 8.2, 8),
      signalArm: new THREE.BoxGeometry(0.24, 0.24, 9.5),
      signalBox: new THREE.BoxGeometry(0.75, 1.85, 0.55),
      hydrant: new THREE.CylinderGeometry(0.22, 0.26, 1.05, 8),
      benchSeat: new THREE.BoxGeometry(2.6, 0.16, 0.85)
    };
    GEO.lightPool.rotateX(-Math.PI / 2);
    GEO.gableRoof.rotateZ(Math.PI / 2);

    function createChevronTex() {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#181c22'; ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(42, 22); ctx.lineTo(94, 64); ctx.lineTo(42, 106); ctx.stroke();
      const t = new THREE.CanvasTexture(c);
      t.encoding = THREE.sRGBEncoding;
      return t;
    }

    const MATS = {
      road: roadMat,
      sideRoad: sideRoadMat,
      water: waterObj.mat,
      buildings: buildingMats,
      billboards: billboardMats,
      gantryBanner: new THREE.MeshStandardMaterial({
        map: createGantryBannerTexture(),
        emissive: 0xffffff,
        emissiveMap: null,
        emissiveIntensity: 0.45,
        roughness: 0.35
      }),
      sidewalk: new THREE.MeshStandardMaterial({ color: 0x8f969e, roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide }),
      podiumStone: new THREE.MeshStandardMaterial({ color: 0x9c9384, roughness: 0.82, metalness: 0.06 }),
      concreteLt: new THREE.MeshStandardMaterial({ color: 0xb6bec8, roughness: 0.80, metalness: 0.06 }),
      concreteDk: new THREE.MeshStandardMaterial({ color: 0x4b5360, roughness: 0.86, metalness: 0.10 }),
      terracotta: new THREE.MeshStandardMaterial({ color: 0x9c4d35, roughness: 0.86, metalness: 0.04 }),
      awningStripe: [0xb91c1c, 0x0f766e, 0x1d4ed8, 0xd97706].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 })),
      balconyGlass: new THREE.MeshPhysicalMaterial({ color: 0x7cb4d4, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.55 }),
      spireMetal: new THREE.MeshStandardMaterial({ color: 0x788496, roughness: 0.35, metalness: 0.85 }),
      aviationRed: new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 2.6, roughness: 0.15 }),
      palmBark: new THREE.MeshStandardMaterial({ color: 0x6b5644, roughness: 0.94 }),
      palmLeaf: new THREE.MeshStandardMaterial({ color: 0x2d6b3c, roughness: 0.76, side: THREE.DoubleSide }),
      treeTrunk: new THREE.MeshStandardMaterial({ color: 0x4f3a2a, roughness: 0.95 }),
      broadLeaf: [0x2f6834, 0x3f7a38, 0x26542c].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.84 })),
      coastalRidge: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.03 }),
      lampPole: new THREE.MeshStandardMaterial({ color: 0x48505c, metalness: 0.72, roughness: 0.38 }),
      lampGlowWarm: new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffcf7a, emissiveIntensity: 2.4 }),
      lightPoolWarm: new THREE.MeshBasicMaterial({
        map: APEX_PBR.lightHalo, color: 0xffcf7a, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false
      }),
      standBase: new THREE.MeshStandardMaterial({ color: 0x565e6b, roughness: 0.82 }),
      standSeats: [0xdc2626, 0x2563eb, 0x0d9488, 0xeab308].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.62 })),
      standRoof: new THREE.MeshStandardMaterial({ color: 0xd1d8e0, roughness: 0.45, metalness: 0.45 }),
      bbPole: new THREE.MeshStandardMaterial({ color: 0x3b4352, metalness: 0.75, roughness: 0.38 }),
      concreteDeck: new THREE.MeshStandardMaterial({ color: 0x767e8a, roughness: 0.88, metalness: 0.08, side: THREE.DoubleSide }),
      pierConcrete: new THREE.MeshStandardMaterial({ color: 0x6b7380, roughness: 0.90, metalness: 0.06 }),
      curbRed: new THREE.MeshStandardMaterial({ color: 0xc82828, roughness: 0.68, metalness: 0.04, side: THREE.DoubleSide }),
      curbWhite: new THREE.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.68, metalness: 0.04, side: THREE.DoubleSide }),
      railSteel: new THREE.MeshStandardMaterial({ color: 0xaeb8c4, roughness: 0.32, metalness: 0.78, side: THREE.DoubleSide }),
      railPost: new THREE.MeshStandardMaterial({ color: 0x4c5462, roughness: 0.50, metalness: 0.70 }),
      catEyeAmber: new THREE.MeshStandardMaterial({ color: 0xffcf40, emissive: 0xffaa00, emissiveIntensity: 1.8 }),
      chevron: new THREE.MeshStandardMaterial({ map: createChevronTex(), emissive: 0xffaa00, emissiveIntensity: 0.55, roughness: 0.42 }),
      crosswalkWhite: new THREE.MeshStandardMaterial({ color: 0xe5e9ee, roughness: 0.78, side: THREE.DoubleSide }),
      signalHousing: new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.55, metalness: 0.4 }),
      sigGreen: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 2.6 }),
      sigRed: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 2.6 }),
      parkedCar: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.55, clearcoat: 0.9, clearcoatRoughness: 0.12 }),
      barricadeOrg: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 }),
      hydrantRed: new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.45, metalness: 0.3 }),
      woodBench: new THREE.MeshStandardMaterial({ color: 0x7a5132, roughness: 0.85 })
    };
    MATS.gantryBanner.emissiveMap = MATS.gantryBanner.map;
    registerSharedMats(MATS);

    const dynamicState = {
      gantryLightMats: [],
      trafficCarsInst: null,
      trafficRoutes: [],
      overpassCarsInst: null,
      overpassRoutes: [],
      rainPoints: null,
      aviationMat: MATS.aviationRed,
      oceanMesh: null
    };

    /* =========================================================================
       A. TRACK, RAISED SIDEWALKS, 18 CROSS-STREETS, TRAFFIC SIGNALS & OVERPASSES
       ========================================================================= */
    function buildTrackVisuals({ samples, halfW, trackWidth, startU, trackGroup, padGroup, checkerTex, jumpPadTex, boostPadTex, pads, getSampleAtU }) {
      const N = samples.length;
      const roadThickness = 1.65;

      // 1) Wet-After-Rain Anti-Tiling PBR Asphalt Ribbon
      const posArr = [], uvArr = [], idxArr = [];
      let distAcc = 0;
      for (let i = 0; i <= N; i++) {
        const s = samples[i % N];
        if (i > 0) distAcc += s.pos.distanceTo(samples[(i - 1) % N].pos);
        const left = s.pos.clone().addScaledVector(s.right, -halfW);
        const right = s.pos.clone().addScaledVector(s.right, halfW);
        posArr.push(left.x, left.y + 0.08, left.z, right.x, right.y + 0.08, right.z);
        uvArr.push(0, distAcc / 28, 1, distAcc / 28);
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

      // 2) Continuous Raised Urban Concrete Sidewalks along Ground-Level Boulevards (y < 10m)!
      const swPos = [];
      for (let i = 0; i < N; i++) {
        const s0 = samples[i];
        const s1 = samples[(i + 1) % N];
        if (s0.pos.y > 10.5 || s1.pos.y > 10.5) continue;
        [-1, 1].forEach(side => {
          const inOff = (halfW + 1.25) * side;
          const outOff = (halfW + 7.2) * side;
          const p0 = s0.pos.clone().addScaledVector(s0.right, inOff);
          const p1 = s0.pos.clone().addScaledVector(s0.right, outOff);
          const p2 = s1.pos.clone().addScaledVector(s1.right, inOff);
          const p3 = s1.pos.clone().addScaledVector(s1.right, outOff);
          const ySw = 0.24;
          if (side < 0) {
            swPos.push(
              p0.x, p0.y + ySw, p0.z, p2.x, p2.y + ySw, p2.z, p1.x, p1.y + ySw, p1.z,
              p1.x, p1.y + ySw, p1.z, p2.x, p2.y + ySw, p2.z, p3.x, p3.y + ySw, p3.z
            );
          } else {
            swPos.push(
              p0.x, p0.y + ySw, p0.z, p1.x, p1.y + ySw, p1.z, p2.x, p2.y + ySw, p2.z,
              p1.x, p1.y + ySw, p1.z, p3.x, p3.y + ySw, p3.z, p2.x, p2.y + ySw, p2.z
            );
          }
        });
      }
      if (swPos.length) {
        const swGeo = new THREE.BufferGeometry();
        swGeo.setAttribute('position', new THREE.Float32BufferAttribute(swPos, 3));
        swGeo.computeVertexNormals();
        const swMesh = new THREE.Mesh(swGeo, MATS.sidewalk);
        swMesh.receiveShadow = true;
        trackGroup.add(swMesh);
      }

      // 3) Sculpted Concrete Box-Girder Bridge Deck Underside
      const deckPos = [], deckIdx = [];
      for (let i = 0; i <= N; i++) {
        const s = samples[i % N];
        const lTop = s.pos.clone().addScaledVector(s.right, -halfW - 1.35);
        const rTop = s.pos.clone().addScaledVector(s.right, halfW + 1.35);
        const lBot = s.pos.clone().addScaledVector(s.right, -halfW - 0.55);
        const rBot = s.pos.clone().addScaledVector(s.right, halfW + 0.55);
        lBot.y -= roadThickness; rBot.y -= roadThickness;
        deckPos.push(lTop.x, lTop.y - 0.02, lTop.z, rTop.x, rTop.y - 0.02, rTop.z, lBot.x, lBot.y, lBot.z, rBot.x, rBot.y, rBot.z);
      }
      for (let i = 0; i < N; i++) {
        const base = i * 4, next = (i + 1) * 4;
        deckIdx.push(base, next, base + 2, next, next + 2, base + 2, base + 1, base + 3, next + 1, next + 1, base + 3, next + 3, base + 2, next + 2, base + 3, base + 3, next + 2, next + 3);
      }
      const deckGeo = new THREE.BufferGeometry();
      deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
      deckGeo.setIndex(deckIdx);
      deckGeo.computeVertexNormals();
      const deckMesh = new THREE.Mesh(deckGeo, MATS.concreteDeck);
      deckMesh.castShadow = true; deckMesh.receiveShadow = true;
      trackGroup.add(deckMesh);

      // 4) 3D Raised Curbs + Galvanized Steel Guardrails + Posts + Cat's-Eyes + Corner Chevrons
      const curbRedPos = [], curbWhtPos = [], railPos = [], railIdx = [];
      const postMats = [], catEyeMats = [], chevronMats = [];
      const dummy = new THREE.Object3D();

      for (let i = 0; i < N; i++) {
        const s0 = samples[i];
        const s1 = samples[(i + 1) % N];
        const turnDot = s0.tan.dot(s1.tan);
        const isCorner = turnDot < 0.9993;
        const yaw = Math.atan2(s0.tan.x, s0.tan.z);
        const crossY = s0.tan.x * s1.tan.z - s0.tan.z * s1.tan.x;

        [-1, 1].forEach(side => {
          const targetArr = (i % 2 === 0) ? curbRedPos : curbWhtPos;
          const inner = halfW * side, outer = (halfW + 1.25) * side;
          const p0 = s0.pos.clone().addScaledVector(s0.right, inner);
          const p1 = s0.pos.clone().addScaledVector(s0.right, outer);
          const p2 = s1.pos.clone().addScaledVector(s1.right, inner);
          const p3 = s1.pos.clone().addScaledVector(s1.right, outer);
          const yIn = 0.09, yOut = 0.26;
          if (side < 0) {
            targetArr.push(p0.x, p0.y + yIn, p0.z, p2.x, p2.y + yIn, p2.z, p1.x, p1.y + yOut, p1.z, p1.x, p1.y + yOut, p1.z, p2.x, p2.y + yIn, p2.z, p3.x, p3.y + yOut, p3.z);
          } else {
            targetArr.push(p0.x, p0.y + yIn, p0.z, p1.x, p1.y + yOut, p1.z, p2.x, p2.y + yIn, p2.z, p1.x, p1.y + yOut, p1.z, p3.x, p3.y + yOut, p3.z, p2.x, p2.y + yIn, p2.z);
          }

          const off = (halfW + 1.28) * side;
          const a0 = s0.pos.clone().addScaledVector(s0.right, off);
          const a1 = s1.pos.clone().addScaledVector(s1.right, off);
          const vb = railPos.length / 3;
          railPos.push(a0.x, a0.y + 0.42, a0.z, a0.x, a0.y + 1.16, a0.z, a1.x, a1.y + 0.42, a1.z, a1.x, a1.y + 1.16, a1.z);
          railIdx.push(vb, vb + 2, vb + 1, vb + 1, vb + 2, vb + 3);

          if (i % 3 === 0) {
            const pPos = s0.pos.clone().addScaledVector(s0.right, (halfW + 1.44) * side);
            dummy.position.set(pPos.x, pPos.y + 0.58, pPos.z);
            dummy.rotation.set(0, yaw, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
            postMats.push(dummy.matrix.clone());
          }
          if (i % 4 === 0) {
            const cPos = s0.pos.clone().addScaledVector(s0.right, (halfW - 0.32) * side);
            dummy.position.set(cPos.x, cPos.y + 0.12, cPos.z);
            dummy.rotation.set(0, yaw, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
            catEyeMats.push(dummy.matrix.clone());
          }
          if (isCorner && i % 4 === 0 && ((crossY > 0 && side < 0) || (crossY < 0 && side > 0))) {
            const chPos = s0.pos.clone().addScaledVector(s0.right, (halfW + 2.0) * side);
            dummy.position.set(chPos.x, chPos.y + 1.75, chPos.z);
            dummy.rotation.set(0, yaw + (side > 0 ? Math.PI : 0), 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
            chevronMats.push(dummy.matrix.clone());
          }
        });

        // Twin Concrete Viaduct Piers on Elevated Bridges
        if (i % 12 === 0 && s0.pos.y > 3.2) {
          const h = s0.pos.y - 0.6;
          const pierGrp = new THREE.Group();
          pierGrp.position.set(s0.pos.x, 0, s0.pos.z);
          pierGrp.rotation.y = yaw;
          const cap = new THREE.Mesh(new THREE.BoxGeometry(trackWidth * 0.88, 1.5, 2.8), MATS.pierConcrete);
          cap.position.y = h - 0.6; cap.castShadow = true; pierGrp.add(cap);
          [-halfW * 0.56, halfW * 0.56].forEach(px => {
            const col = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, h, 10), MATS.pierConcrete);
            col.position.set(px, h * 0.5 - 0.3, 0); col.castShadow = true; pierGrp.add(col);
          });
          trackGroup.add(pierGrp);
        }
      }

      if (curbRedPos.length) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(curbRedPos, 3)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, MATS.curbRed); m.receiveShadow = true; trackGroup.add(m);
      }
      if (curbWhtPos.length) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(curbWhtPos, 3)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, MATS.curbWhite); m.receiveShadow = true; trackGroup.add(m);
      }
      const railGeo = new THREE.BufferGeometry();
      railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPos, 3));
      railGeo.setIndex(railIdx); railGeo.computeVertexNormals();
      const railMesh = new THREE.Mesh(railGeo, MATS.railSteel);
      railMesh.castShadow = true; railMesh.receiveShadow = true; trackGroup.add(railMesh);

      function addInstBatch(geo, mat, matsArr) {
        if (!matsArr.length) return;
        const im = new THREE.InstancedMesh(geo, mat, matsArr.length);
        im.userData.sharedGeo = true;
        for (let k = 0; k < matsArr.length; k++) im.setMatrixAt(k, matsArr[k]);
        im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
        trackGroup.add(im);
      }
      addInstBatch(GEO.railPost, MATS.railPost, postMats);
      addInstBatch(GEO.catEye, MATS.catEyeAmber, catEyeMats);
      addInstBatch(GEO.chevronSign, MATS.chevron, chevronMats);

      // 5) 18 REAL INTERCONNECTED CITY CROSS-STREETS + ZEBRA CROSSWALKS + TRAFFIC SIGNALS + ROADBLOCKS!
      const crossUs = [0.025, 0.075, 0.115, 0.165, 0.205, 0.250, 0.475, 0.508, 0.545, 0.585, 0.620, 0.655, 0.688, 0.725, 0.770, 0.805, 0.945, 0.975];
      crossUs.forEach((cu, idx) => {
        const s = getSampleAtU(cu);
        if (s.pos.y > 9.5) return; // Only ground-level avenues get cross-streets
        const yaw = Math.atan2(s.tan.x, s.tan.z);
        const interGrp = new THREE.Group();
        interGrp.position.set(s.pos.x, s.pos.y, s.pos.z);
        interGrp.rotation.y = yaw;

        // Branching cross-street asphalt stretching 180m off BOTH left & right into the city blocks!
        const crossLen = 200;
        const crossW = 19;
        [-1, 1].forEach(side => {
          const roadBranch = new THREE.Mesh(new THREE.PlaneGeometry(crossLen, crossW), MATS.sideRoad);
          roadBranch.rotation.x = -Math.PI / 2;
          roadBranch.position.set(side * (halfW + crossLen * 0.5 + 0.5), 0.06, 0);
          roadBranch.receiveShadow = true;
          interGrp.add(roadBranch);
          // Dashed yellow center line running down the side-street
          for (let d = 14; d < crossLen - 12; d += 18) {
            const dash = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.45), MATS.curbWhite);
            dash.rotation.x = -Math.PI / 2;
            dash.position.set(side * (halfW + d), 0.09, 0);
            interGrp.add(dash);
          }
          // Striped orange/white street-race marshal barricade across the side-street entrance
          for (let b = -6; b <= 6; b += 4) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.15, 2.8), b === 0 ? MATS.barricadeOrg : MATS.curbWhite);
            bar.position.set(side * (halfW + 3.2), 0.62, b);
            interGrp.add(bar);
          }
        });

        // Crisp Painted White Zebra Crosswalk Stripes across the main racing boulevard!
        for (let zOff of [-10.5, 10.5]) {
          for (let x = -halfW + 2.5; x <= halfW - 2.5; x += 3.2) {
            const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.6), MATS.crosswalkWhite);
            stripe.rotation.x = -Math.PI / 2;
            stripe.position.set(x, 0.115, zOff);
            interGrp.add(stripe);
          }
        }

        // Cantilevered Traffic Signal Poles on opposite corners with Red/Green lights!
        [-1, 1].forEach((side, si) => {
          const poleX = side * (halfW + 2.8);
          const poleZ = side * 12.2;
          const pole = new THREE.Mesh(GEO.signalPole, MATS.lampPole);
          pole.userData.sharedGeo = true;
          pole.position.set(poleX, 4.1, poleZ);
          const arm = new THREE.Mesh(GEO.signalArm, MATS.lampPole);
          arm.userData.sharedGeo = true;
          arm.position.set(poleX - side * 4.5, 7.9, poleZ);
          arm.rotation.y = Math.PI / 2;
          const box = new THREE.Mesh(GEO.signalBox, MATS.signalHousing);
          box.userData.sharedGeo = true;
          box.position.set(poleX - side * 6.5, 7.2, poleZ);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), (idx + si) % 2 === 0 ? MATS.sigGreen : MATS.sigRed);
          bulb.position.set(poleX - side * 6.5, (idx + si) % 2 === 0 ? 6.75 : 7.65, poleZ - side * 0.30);
          interGrp.add(pole, arm, box, bulb);
        });

        trackGroup.add(interGrp);
      });

      // 6) 4 ELEVATED CROSSING HIGHWAY OVERPASSES (with Live Animated 3D Cars Driving Across Overhead!)
      dynamicState.overpassRoutes = [];
      const overpassUs = [0.09, 0.23, 0.56, 0.80];
      overpassUs.forEach((ou, oi) => {
        const s = getSampleAtU(ou);
        const yaw = Math.atan2(s.tan.x, s.tan.z);
        const bridgeH = s.pos.y + 13.5;
        const span = 240;
        const ovGrp = new THREE.Group();
        ovGrp.position.set(s.pos.x, 0, s.pos.z);
        ovGrp.rotation.y = yaw;
        // Elevated concrete highway deck crossing perpendicular (+X/-X) above your route!
        const deck = new THREE.Mesh(new THREE.BoxGeometry(span, 2.2, 18), MATS.concreteDeck);
        deck.position.y = bridgeH; deck.castShadow = true; deck.receiveShadow = true;
        const roadTop = new THREE.Mesh(new THREE.PlaneGeometry(span, 16), MATS.sideRoad);
        roadTop.rotation.x = -Math.PI / 2; roadTop.position.y = bridgeH + 1.15;
        // Concrete guard walls on the overpass
        [-8.6, 8.6].forEach(z => {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(span, 1.3, 0.7), MATS.concreteLt);
          wall.position.set(0, bridgeH + 1.75, z);
          ovGrp.add(wall);
        });
        // Heavy concrete bridge support columns flanking the road safely
        [-halfW - 14, halfW + 14, -halfW - 65, halfW + 65].forEach(px => {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, bridgeH, 10), MATS.pierConcrete);
          col.position.set(px, bridgeH * 0.5, 0); col.castShadow = true;
          ovGrp.add(col);
        });
        ovGrp.add(deck, roadTop);
        trackGroup.add(ovGrp);

        // Register 6 live animated 3D cars cruising across each overpass!
        for (let c = 0; c < 6; c++) {
          const laneSign = c % 2 === 0 ? 1 : -1;
          dynamicState.overpassRoutes.push({
            cx: s.pos.x, cz: s.pos.z,
            rx: s.right.x, rz: s.right.z,
            tx: s.tan.x, tz: s.tan.z,
            y: bridgeH + 1.15,
            yaw: yaw + (laneSign > 0 ? Math.PI / 2 : -Math.PI / 2),
            laneOff: laneSign * 4.2,
            dir: laneSign,
            speed: 28 + (c % 3) * 9,
            phase: (c / 6) * span,
            span
          });
        }
      });

      // 7) AAA Start/Finish Motorsport Truss Gantry + Live 5-Pod F1 Starting Lights
      const startIdx = Math.floor(startU * N) % N;
      const st = samples[startIdx];
      const gateGroup = new THREE.Group();
      gateGroup.position.copy(st.pos);
      gateGroup.rotation.y = Math.atan2(st.tan.x, st.tan.z);

      const trussMat = new THREE.MeshStandardMaterial({ color: 0x2a313e, roughness: 0.38, metalness: 0.82 });
      [-halfW - 1.8, halfW + 1.8].forEach(px => {
        [-0.9, 0.9].forEach(pz => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 11.4, 10), trussMat);
          leg.position.set(px, 5.7, pz); leg.castShadow = true; gateGroup.add(leg);
        });
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.6, 10.6, 2.2), trussMat);
        brace.position.set(px, 5.4, 0); gateGroup.add(brace);
      });
      const bridgeTop = new THREE.Mesh(new THREE.BoxGeometry(trackWidth + 5.2, 0.75, 2.8), trussMat);
      bridgeTop.position.set(0, 11.2, 0);
      const banner = new THREE.Mesh(new THREE.BoxGeometry(trackWidth + 4.4, 2.75, 1.4), MATS.gantryBanner);
      banner.position.set(0, 9.4, 0);
      gateGroup.add(bridgeTop, banner);

      dynamicState.gantryLightMats = [];
      const podMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.45, metalness: 0.7 });
      for (let p = -2; p <= 2; p++) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.65, 0.65), podMat);
        pod.position.set(p * 2.2, 7.1, 0.4);
        gateGroup.add(pod);
        const bulbMat = new THREE.MeshStandardMaterial({ color: 0x330808, emissive: 0xff1122, emissiveIntensity: 0.25, roughness: 0.1 });
        const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 16), bulbMat);
        bulb.rotation.x = Math.PI / 2; bulb.position.set(p * 2.2, 6.95, 0.76);
        gateGroup.add(bulb);
        dynamicState.gantryLightMats.push(bulbMat);
      }

      const finishStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(trackWidth, 3.6),
        new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.55, metalness: 0.06, side: THREE.DoubleSide })
      );
      finishStrip.rotation.x = -Math.PI / 2; finishStrip.position.set(0, 0.13, 0);
      gateGroup.add(finishStrip);
      trackGroup.add(gateGroup);

      // 8) Boost & Jump Pads
      pads.forEach((pad) => {
        const u = ((pad.u % 1) + 1) % 1;
        const s = getSampleAtU(u);
        const grp = new THREE.Group();
        grp.position.copy(s.pos);
        grp.rotation.order = 'YXZ';
        grp.rotation.y = Math.atan2(s.tan.x, s.tan.z);
        grp.rotation.x = -Math.asin(Math.max(-0.9, Math.min(0.9, s.tan.y)));
        if (pad.type === 'jump') {
          const ramp = new THREE.Mesh(new THREE.BoxGeometry(trackWidth * 0.56, 0.46, 11.8), new THREE.MeshStandardMaterial({ map: jumpPadTex, emissive: 0xFF6B00, emissiveIntensity: 0.85, roughness: 0.35 }));
          ramp.position.set(0, 0.95, 0); ramp.rotation.x = -0.18; grp.add(ramp);
        } else {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(trackWidth * 0.50, 0.16, 13.8), new THREE.MeshStandardMaterial({ map: boostPadTex, emissive: 0x00F5D4, emissiveIntensity: 0.95, roughness: 0.30 }));
          strip.position.set(0, 0.16, 0); grp.add(strip);
        }
        padGroup.add(grp);
      });

      return roadMesh;
    }

    /* =========================================================================
       B. SCENERY (COASTAL BAY OCEAN, PARKS, BEACH UMBRELLAS, LIVE 3D TRAFFIC)
       ========================================================================= */
    function buildScenery({ sceneryGroup, samples, trackWidth, startU, isPointNearAnyRoad, getSampleAtU, groundMesh }) {
      dynamicState.trafficCarsInst = null;
      dynamicState.trafficRoutes = [];
      dynamicState.overpassCarsInst = null;
      dynamicState.rainPoints = null;
      dynamicState.oceanMesh = null;

      if (groundMesh) groundMesh.visible = true;

      // 1) Coastal Bay Ocean Ring + Concrete Seawall Promenade
      const oceanGeo = new THREE.RingGeometry(1120, 4000, 84, 20);
      oceanGeo.rotateX(-Math.PI / 2);
      const oceanMesh = new THREE.Mesh(oceanGeo, MATS.water);
      oceanMesh.position.y = 0.22;
      sceneryGroup.add(oceanMesh);
      dynamicState.oceanMesh = oceanMesh;

      const seawall = new THREE.Mesh(
        new THREE.TorusGeometry(1122, 2.2, 8, 120),
        new THREE.MeshStandardMaterial({ color: 0x7c8490, roughness: 0.82, metalness: 0.08 })
      );
      seawall.rotation.x = Math.PI / 2; seawall.position.y = 1.0;
      sceneryGroup.add(seawall);

      // 2) Distant Coastal Mountain Ridge Horizon Ring
      const hillCount = 44;
      const peakInst = new THREE.InstancedMesh(GEO.coastalRidge, MATS.coastalRidge, hillCount);
      peakInst.userData.sharedGeo = true;
      const hDummy = new THREE.Object3D();
      for (let i = 0; i < hillCount; i++) {
        const ang = (i / hillCount) * Math.PI * 2 + (i % 3) * 0.05;
        const dist = 2250 + (i % 4) * 240;
        const radius = 260 + (i % 5) * 80;
        const height = 130 + ((i * 37) % 180);
        hDummy.position.set(Math.cos(ang) * dist, height * 0.44 - 10, Math.sin(ang) * dist);
        hDummy.rotation.set(0, i * 1.37, 0);
        hDummy.scale.set(radius, height, radius * (0.85 + (i % 3) * 0.15));
        hDummy.updateMatrix();
        peakInst.setMatrixAt(i, hDummy.matrix);
      }
      peakInst.instanceMatrix.needsUpdate = true; peakInst.frustumCulled = false;
      sceneryGroup.add(peakInst);

      // 3) Varied Distant Horizon Skyline (MIX of Octagonal, Cylindrical, Sloped & Stepped Towers!)
      const outerCount = isMobileDevice ? 36 : 68;
      const outerBuckets = new Map();
      const oDummy = new THREE.Object3D();
      for (let i = 0; i < outerCount; i++) {
        const ang = (i / outerCount) * Math.PI * 2 + 0.025;
        const dist = 1195 + (i % 4) * 90;
        const w = 32 + (i % 4) * 12;
        const d = 28 + ((i * 3) % 4) * 10;
        const h = 105 + ((i * 47) % 195);
        const mi = i % MATS.buildings.length;
        const geoType = i % 3 === 0 ? 'oct' : (i % 3 === 1 ? 'cyl' : 'box');
        const key = geoType + '_' + mi;
        if (!outerBuckets.has(key)) outerBuckets.set(key, { geo: geoType === 'oct' ? GEO.octTower : (geoType === 'cyl' ? GEO.cylTower : GEO.unitBox), mat: MATS.buildings[mi], mats: [] });
        oDummy.position.set(Math.cos(ang) * dist, h * 0.5 - 2, Math.sin(ang) * dist);
        oDummy.rotation.set(0, -ang, 0);
        oDummy.scale.set(w, h, d);
        oDummy.updateMatrix();
        outerBuckets.get(key).mats.push(oDummy.matrix.clone());
      }
      outerBuckets.forEach(b => {
        const im = new THREE.InstancedMesh(b.geo, b.mat, b.mats.length);
        im.userData.sharedGeo = true;
        b.mats.forEach((m, k) => im.setMatrixAt(k, m));
        im.instanceMatrix.needsUpdate = true; im.frustumCulled = false;
        sceneryGroup.add(im);
      });

      // 4) LIVE ANIMATED 3D TRAFFIC CARS (Both on 4 Crossing Highway Overpasses AND Coastal Beltway!)
      const carPalette = [0xe2e8f0, 0x1e293b, 0x991b1b, 0x1e3a8a, 0x475569, 0xd97706, 0x0f766e, 0xf8fafc];
      const colTmp = new THREE.Color();

      if (dynamicState.overpassRoutes.length) {
        const ovInst = new THREE.InstancedMesh(GEO.trafficCar, MATS.parkedCar, dynamicState.overpassRoutes.length);
        ovInst.userData.sharedGeo = true;
        ovInst.userData.dynamic = true;
        ovInst.frustumCulled = false;
        for (let i = 0; i < dynamicState.overpassRoutes.length; i++) {
          colTmp.setHex(carPalette[i % carPalette.length]);
          ovInst.setColorAt(i, colTmp);
        }
        if (ovInst.instanceColor) ovInst.instanceColor.needsUpdate = true;
        sceneryGroup.add(ovInst);
        dynamicState.overpassCarsInst = ovInst;
      }

      const ringCars = isMobileDevice ? 48 : 110;
      const ringInst = new THREE.InstancedMesh(GEO.trafficCar, MATS.parkedCar, ringCars);
      ringInst.userData.sharedGeo = true;
      ringInst.userData.dynamic = true;
      ringInst.frustumCulled = false;
      for (let i = 0; i < ringCars; i++) {
        const r = 1055 + (i % 3) * 18;
        const dir = i % 2 === 0 ? 1 : -1;
        dynamicState.trafficRoutes.push({ r, speed: (0.025 + (i % 5) * 0.007) * dir, phase: (i / ringCars) * Math.PI * 2, elev: 0.4, dir });
        colTmp.setHex(carPalette[i % carPalette.length]);
        ringInst.setColorAt(i, colTmp);
      }
      if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;
      sceneryGroup.add(ringInst);
      dynamicState.trafficCarsInst = ringInst;

      // 5) Central City Park Forest Grove + Ocean Drive Sandy Beach Umbrellas!
      const parkTrees = [];
      const umbrellaMats = [];
      const uPoleMats = [];
      const pDummy = new THREE.Object3D();
      // Lush Central Park around (140, 40)
      for (let k = 0; k < 56; k++) {
        const a = rngStatic() * Math.PI * 2;
        const rad = 35 + rngStatic() * 240;
        const tx = 140 + Math.cos(a) * rad;
        const tz = 40 + Math.sin(a) * rad;
        if (!isPointNearAnyRoad(tx, tz, 20)) {
          const sc = 1.1 + rngStatic() * 0.9;
          pDummy.position.set(tx, 0, tz); pDummy.rotation.set(0, rngStatic() * 6.28, 0); pDummy.scale.setScalar(sc); pDummy.updateMatrix();
          parkTrees.push(pDummy.matrix.clone());
        }
      }
      if (parkTrees.length) {
        const trk = new THREE.InstancedMesh(GEO.treeTrunk, MATS.treeTrunk, parkTrees.length);
        const crn = new THREE.InstancedMesh(GEO.broadCrown, MATS.broadLeaf[0], parkTrees.length);
        trk.userData.sharedGeo = true; crn.userData.sharedGeo = true;
        const mPos = new THREE.Vector3(), mQuat = new THREE.Quaternion(), mScl = new THREE.Vector3();
        parkTrees.forEach((m, i) => {
          m.decompose(mPos, mQuat, mScl);
          pDummy.position.set(mPos.x, 2.6 * mScl.y, mPos.z); pDummy.quaternion.copy(mQuat); pDummy.scale.copy(mScl); pDummy.updateMatrix();
          trk.setMatrixAt(i, pDummy.matrix);
          pDummy.position.set(mPos.x, 7.6 * mScl.y, mPos.z); pDummy.updateMatrix();
          crn.setMatrixAt(i, pDummy.matrix);
        });
        trk.instanceMatrix.needsUpdate = true; crn.instanceMatrix.needsUpdate = true;
        trk.frustumCulled = false; crn.frustumCulled = false;
        sceneryGroup.add(trk, crn);
      }

      // Colorful Miami Beach Umbrellas along the Eastern Sandy Beach (x: 925..1030)
      for (let z = -420; z <= 420; z += 36) {
        for (let row = 0; row < 2; row++) {
          const bx = 945 + row * 34 + (rngStatic() - 0.5) * 12;
          const bz = z + (rngStatic() - 0.5) * 14;
          if (!isPointNearAnyRoad(bx, bz, 24)) {
            pDummy.position.set(bx, 2.8, bz); pDummy.rotation.set(0.08, rngStatic() * 6.28, 0); pDummy.scale.set(1, 1, 1); pDummy.updateMatrix();
            umbrellaMats.push(pDummy.matrix.clone());
            pDummy.position.set(bx, 1.4, bz); pDummy.rotation.set(0, 0, 0); pDummy.updateMatrix();
            uPoleMats.push(pDummy.matrix.clone());
          }
        }
      }
      if (umbrellaMats.length) {
        const uTop = new THREE.InstancedMesh(GEO.umbrellaTop, MATS.awningStripe[1], umbrellaMats.length);
        const uPol = new THREE.InstancedMesh(GEO.umbrellaPole, MATS.concreteLt, uPoleMats.length);
        uTop.userData.sharedGeo = true; uPol.userData.sharedGeo = true;
        umbrellaMats.forEach((m, i) => uTop.setMatrixAt(i, m));
        uPoleMats.forEach((m, i) => uPol.setMatrixAt(i, m));
        uTop.instanceMatrix.needsUpdate = true; uPol.instanceMatrix.needsUpdate = true;
        sceneryGroup.add(uTop, uPol);
      }

      // 6) Architectural Pit-Lane Complex near Start/Finish Arch (Realistic Modern Concrete & Glass)
      if (samples.length > 0) {
        const st = getSampleAtU(startU);
        const yaw = Math.atan2(st.tan.x, st.tan.z);
        const halfW = trackWidth * 0.5;
        const pitPos = st.pos.clone().addScaledVector(st.right, -(halfW + 19));
        if (!isPointNearAnyRoad(pitPos.x, pitPos.z, 10)) {
          const pitGrp = new THREE.Group();
          pitGrp.position.set(pitPos.x, 0, pitPos.z); pitGrp.rotation.y = yaw;
          const wallMat = new THREE.MeshStandardMaterial({ color: 0xb8c0ca, roughness: 0.65, metalness: 0.12 });
          const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x2a4a6b, roughness: 0.08, metalness: 0.35, clearcoat: 1.0 });
          const bayLightMat = new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xffe0a0, emissiveIntensity: 1.4 });
          const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(14, 6.2, 48), wallMat);
          lowerBody.position.y = 3.1; lowerBody.castShadow = true;
          const upperObs = new THREE.Mesh(new THREE.BoxGeometry(12.4, 4.2, 42), glassMat);
          upperObs.position.y = 8.2;
          const canopy = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.85, 50), MATS.concreteDk);
          canopy.position.set(1.2, 10.7, 0);
          pitGrp.add(lowerBody, upperObs, canopy);
          for (let b = -2; b <= 2; b += 1) {
            const bay = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.6, 7.2), new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.8 }));
            bay.position.set(7.05, 2.3, b * 9.0);
            const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 6.8), bayLightMat);
            strip.position.set(7.08, 4.75, b * 9.0);
            pitGrp.add(bay, strip);
          }
          sceneryGroup.add(pitGrp);
        }
      }

      return null;
    }

    /* =========================================================================
       C. 10 GENUINELY DIFFERENT ARCHITECTURAL BUILDING ARCHETYPES + STREET LIFE
       (ZERO identical boxes! ZERO cheap cyan/pink neon rims on roofs!)
       ========================================================================= */
    function buildDecos({ decoGroup, decos }) {
      const batches = new Map();
      const parkedCarMats = [];
      const parentObj = new THREE.Object3D();
      const childObj = new THREE.Object3D();
      const worldMat = new THREE.Matrix4();

      function pushInst(key, geo, mat, castShadow, px, py, pz, rx, ry, rz, sx, sy, sz) {
        let b = batches.get(key);
        if (!b) { b = { geo, mat, castShadow, mats: [] }; batches.set(key, b); }
        childObj.position.set(px, py, pz);
        childObj.rotation.set(rx, ry, rz);
        childObj.scale.set(sx, sy, sz);
        childObj.updateMatrix();
        worldMat.multiplyMatrices(parentObj.matrix, childObj.matrix);
        b.mats.push(worldMat.clone());
      }

      decos.forEach((d, idx) => {
        const sc = d.scale || 1;
        parentObj.position.set(d.x, d.y || 0, d.z);
        parentObj.rotation.set(0, d.rot || 0, 0);
        parentObj.scale.setScalar(sc);
        parentObj.updateMatrix();

        if (d.type === 'building') {
          const arch = idx % 10; // 10 completely distinct architectural silhouettes!
          const w = 18 + (idx % 4) * 5;
          const dep = 16 + ((idx * 3) % 4) * 5;
          const h = 34 + ((idx * 23) % 86);
          const mi = idx % MATS.buildings.length;

          if (arch === 0) {
            // 0: Sloped-Crown Modern Glass Office Tower
            pushInst('p_st', GEO.unitBox, MATS.podiumStone, true, 0, 4, 0, 0, 0, 0, w + 3, 8, dep + 3);
            pushInst('b' + mi, GEO.unitBox, MATS.buildings[mi], true, 0, h * 0.5, 0, 0, 0, 0, w, h, dep);
            pushInst('sc' + mi, GEO.slopedCrown, MATS.buildings[mi], false, 0, h, 0, 0, 0, 0, w, 14, dep);
            pushInst('sp', GEO.spire, MATS.spireMetal, false, w * 0.3, h + 19, 0, 0, 0, 0, 1, 16, 1);
          } else if (arch === 1) {
            // 1: Miami Beach Terraced White Condo with Real 3D Wrap-Around Balconies!
            const ch = 36 + (idx % 5) * 11;
            pushInst('b2', GEO.unitBox, MATS.buildings[2], true, 0, ch * 0.5, 0, 0, 0, 0, w, ch, dep);
            for (let by = 8; by < ch; by += 7.5) {
              pushInst('c_lt', GEO.unitBox, MATS.concreteLt, false, 0, by, 0, 0, 0, 0, w + 3.2, 0.75, dep + 3.2);
              pushInst('b_gl', GEO.unitBox, MATS.balconyGlass, false, 0, by + 1.1, 0, 0, 0, 0, w + 3.0, 1.4, dep + 3.0);
            }
            pushInst('c_lt', GEO.unitBox, MATS.concreteLt, false, 0, ch + 1.2, 0, 0, 0, 0, w + 4.2, 1.4, dep + 4.2);
          } else if (arch === 2) {
            // 2: Historic Red-Brick Loft / Warehouse with Pitched Gable Roof + Water Tank!
            const bh = 18 + (idx % 4) * 6;
            pushInst('b3', GEO.unitBox, MATS.buildings[3], true, 0, bh * 0.5, 0, 0, 0, 0, w + 4, bh, dep + 2);
            pushInst('gb', GEO.gableRoof, MATS.terracotta, true, 0, bh + 3.5, 0, 0, 0, 0, 7, w + 4.4, dep + 2.4);
            pushInst('c_dk', GEO.unitBox, MATS.concreteDk, false, -w * 0.28, bh + 6.5, 0, 0, 0, 0, 3.6, 5.5, 3.6);
          } else if (arch === 3) {
            // 3: Art-Deco Coral/Cream Stepped Wedding-Cake Hotel + Storefront Awning
            const ah = 30 + (idx % 4) * 9;
            pushInst('b1', GEO.unitBox, MATS.buildings[1], true, 0, ah * 0.5, 0, 0, 0, 0, w + 2, ah, dep);
            pushInst('b1', GEO.unitBox, MATS.buildings[1], false, 0, ah + 7, 0, 0, 0, 0, w * 0.65, 14, dep * 0.72);
            pushInst('b1', GEO.unitBox, MATS.buildings[1], false, 0, ah + 16.5, 0, 0, 0, 0, w * 0.35, 7, dep * 0.45);
            pushInst('aw' + (idx % 4), GEO.unitBox, MATS.awningStripe[idx % 4], false, 0, 4.8, dep * 0.5 + 1.8, 0.25, 0, 0, w * 0.8, 0.45, 3.8);
          } else if (arch === 4) {
            // 4: L-Shaped Asymmetric Corporate Twin-Wing Office Complex
            pushInst('b' + mi, GEO.unitBox, MATS.buildings[mi], true, -w * 0.2, h * 0.5, 0, 0, 0, 0, w * 0.7, h, dep);
            pushInst('b' + ((mi + 2) % 10), GEO.unitBox, MATS.buildings[(mi + 2) % 10], true, w * 0.35, h * 0.28, dep * 0.2, 0, 0, 0, w * 0.75, h * 0.56, dep * 0.75);
            pushInst('c_dk', GEO.unitBox, MATS.concreteDk, false, -w * 0.2, h + 2.2, 0, 0, 0, 0, w * 0.42, 4.4, dep * 0.55);
          } else if (arch === 5) {
            // 5: Octagonal Chamfered Glass Skyscraper + Twin Comm Masts
            const oh = 55 + (idx % 5) * 16;
            pushInst('oct' + mi, GEO.octTower, MATS.buildings[mi], true, 0, oh * 0.5, 0, 0, Math.PI / 8, 0, w * 1.15, oh, w * 1.15);
            pushInst('oct' + mi, GEO.octTower, MATS.buildings[mi], false, 0, oh + 7, 0, 0, Math.PI / 8, 0, w * 0.75, 14, w * 0.75);
            pushInst('sp', GEO.spire, MATS.spireMetal, false, 0, oh + 24, 0, 0, 0, 0, 1, 20, 1);
            pushInst('av', GEO.beacon, MATS.aviationRed, false, 0, oh + 34.5, 0, 0, 0, 0, 1, 1, 1);
          } else if (arch === 6) {
            // 6: Mediterranean Terracotta Apartment Block with Hip Roof & Striped Awnings
            const mh = 16 + (idx % 4) * 5;
            pushInst('b6', GEO.unitBox, MATS.buildings[6], true, 0, mh * 0.5, 0, 0, 0, 0, w + 2, mh, dep + 2);
            pushInst('hp', GEO.hipRoof, MATS.terracotta, true, 0, mh + 3.6, 0, 0, Math.PI / 4, 0, w + 4, 7.2, dep + 4);
            pushInst('aw' + (idx % 4), GEO.unitBox, MATS.awningStripe[idx % 4], false, 0, 4.4, dep * 0.5 + 2.4, 0.28, 0, 0, w, 0.4, 3.2);
          } else if (arch === 7) {
            // 7: Brutalist Overhanging Concrete & Ribbon-Window Civic Building
            const ch = 26 + (idx % 4) * 8;
            pushInst('c_dk', GEO.unitBox, MATS.concreteDk, true, 0, 4, 0, 0, 0, 0, w * 0.76, 8, dep * 0.76);
            pushInst('b7', GEO.unitBox, MATS.buildings[7], true, 0, 8 + ch * 0.5, 0, 0, 0, 0, w + 4, ch, dep + 4);
            pushInst('c_lt', GEO.unitBox, MATS.concreteLt, false, 0, 8 + ch + 1.2, 0, 0, 0, 0, w + 5.2, 2.4, dep + 5.2);
          } else if (arch === 8) {
            // 8: Smooth Cylindrical High-Rise Tower with Terraced Crown
            const rh = 48 + (idx % 5) * 14;
            pushInst('cyl' + mi, GEO.cylTower, MATS.buildings[mi], true, 0, rh * 0.5, 0, 0, 0, 0, w * 1.1, rh, w * 1.1);
            pushInst('cyl' + mi, GEO.cylTower, MATS.buildings[mi], false, 0, rh + 5.5, 0, 0, 0, 0, w * 0.72, 11, w * 0.72);
          } else {
            // 9: Low-Rise Coastal Retail Strip / Cafe Row with Awnings & Rooftop HVACs
            pushInst('b4', GEO.unitBox, MATS.buildings[4], true, 0, 5.5, 0, 0, 0, 0, w + 8, 11, dep);
            pushInst('aw' + (idx % 4), GEO.unitBox, MATS.awningStripe[idx % 4], false, 0, 4.8, dep * 0.5 + 1.8, 0.30, 0, 0, w + 6, 0.45, 3.8);
            pushInst('c_dk', GEO.unitBox, MATS.concreteDk, false, -4, 12.1, 0, 0, 0, 0, 3.4, 2.2, 3.4);
            pushInst('c_dk', GEO.unitBox, MATS.concreteDk, false, 5, 11.9, -2, 0, 0, 0, 2.8, 1.8, 4.0);
          }
        } else if (d.type === 'palm') {
          pushInst('pt', GEO.palmTrunk, MATS.palmBark, true, 0, 0, 0, 0, 0, 0, 1, 1, 1);
          pushInst('pc', GEO.palmCrown, MATS.palmLeaf, false, 0, 0, 0, 0, 0, 0, 1, 1, 1);
        } else if (d.type === 'tree') {
          const bi = idx % MATS.broadLeaf.length;
          pushInst('tt', GEO.treeTrunk, MATS.treeTrunk, true, 0, 2.6, 0, 0, 0, 0, 1, 1, 1);
          pushInst('bc' + bi, GEO.broadCrown, MATS.broadLeaf[bi], true, 0, 7.8, 0, 0, 0, 0, 1, 1, 1);
        } else if (d.type === 'lamp') {
          pushInst('lp', GEO.lampPole, MATS.lampPole, false, 0, 0, 0, 0, 0, 0, 1, 1, 1);
          pushInst('lb', GEO.lampHead, MATS.lampGlowWarm, false, 0, 11.5, 3.1, 0, 0, 0, 1, 1, 1);
          pushInst('lpl', GEO.lightPool, MATS.lightPoolWarm, false, 0, 0.16, 4.2, 0, 0, 0, 1, 1, 1);
        } else if (d.type === 'parkedCar') {
          parkedCarMats.push(parentObj.matrix.clone());
        } else if (d.type === 'streetProp') {
          pushInst('hy', GEO.hydrant, MATS.hydrantRed, false, 0, 0.55, 0, 0, 0, 0, 1, 1, 1);
          pushInst('bn', GEO.benchSeat, MATS.woodBench, false, 0, 0.65, 3.6, 0, 0, 0, 1, 1, 1);
        } else if (d.type === 'stand') {
          for (let tier = 0; tier < 4; tier++) {
            pushInst('ss', GEO.standStep, MATS.standBase, false, 0, 0.9 + tier * 1.6, -tier * 2.5, 0, 0, 0, 1, 1, 1);
            pushInst('st' + tier, GEO.standSeat, MATS.standSeats[tier % 4], false, 0, 2.0 + tier * 1.6, -tier * 2.5, 0, 0, 0, 1, 1, 1);
          }
          pushInst('sr', GEO.standRoof, MATS.standRoof, false, 0, 10.9, -3.6, 0.14, 0, 0, 1, 1, 1);
        } else if (d.type === 'billboard') {
          const bi = idx % MATS.billboards.length;
          pushInst('bp', GEO.bbPole, MATS.bbPole, false, -5.0, 5.2, 0, 0, 0, 0, 1, 1, 1);
          pushInst('bp', GEO.bbPole, MATS.bbPole, false, 5.0, 5.2, 0, 0, 0, 0, 1, 1, 1);
          pushInst('bf', GEO.bbFrame, MATS.bbPole, false, 0, 10.2, 0, 0, 0, 0, 1, 1, 1);
          pushInst('bb' + bi, GEO.bbBoard, MATS.billboards[bi], false, 0, 10.2, 0, 0, 0, 0, 1, 1, 1);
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

      // Instanced Multi-Color Parked Roadside Cars!
      if (parkedCarMats.length) {
        const pColors = [0xf1f5f9, 0x1e293b, 0xb91c1c, 0x1d4ed8, 0x475569, 0xd97706, 0x047857, 0x64748b];
        const col = new THREE.Color();
        const pm = new THREE.InstancedMesh(GEO.trafficCar, MATS.parkedCar, parkedCarMats.length);
        pm.userData.sharedGeo = true;
        pm.castShadow = !isMobileDevice;
        pm.receiveShadow = true;
        parkedCarMats.forEach((m, i) => {
          pm.setMatrixAt(i, m);
          col.setHex(pColors[i % pColors.length]);
          pm.setColorAt(i, col);
        });
        pm.instanceMatrix.needsUpdate = true;
        if (pm.instanceColor) pm.instanceColor.needsUpdate = true;
        pm.frustumCulled = false;
        pm.matrixAutoUpdate = false;
        pm.updateMatrix();
        decoGroup.add(pm);
      }
    }

    /* =========================================================================
       D. PER-FRAME WORLD ANIMATION & TIME-OF-DAY LIGHTING SYNC
       ========================================================================= */
    const _tDummy = new THREE.Object3D();
    function updateWorld(dt, tSec, { carPos, carHeading, carDriftAngle, isBraking, boostIntensity, boostColorHex, timeMode, fogColor, fogDensity }) {
      const isNight = timeMode === 'night';
      const isSunset = timeMode === 'sunset';
      const isDay = timeMode === 'day';

      wetRoadUniforms.uTime.value = tSec;
      wetRoadUniforms.uDusk.value = isSunset ? 1.0 : 0.0;
      wetRoadUniforms.uDay.value = isDay ? 1.0 : 0.0;
      wetRoadUniforms.uIsCity.value = 1.0;
      if (carPos) {
        wetRoadUniforms.uCarPos.value.copy(carPos);
        const yaw = carHeading + carDriftAngle;
        wetRoadUniforms.uCarFwd.value.set(Math.sin(yaw), 0, Math.cos(yaw));
      }
      wetRoadUniforms.uBrakeIntensity.value = isBraking ? 1.0 : 0.25;
      wetRoadUniforms.uBoostIntensity.value = boostIntensity;
      if (boostColorHex !== undefined) wetRoadUniforms.uBoostColor.value.setHex(boostColorHex);

      waterObj.uniforms.uTime.value = tSec;
      waterObj.uniforms.uDusk.value = isSunset ? 1.0 : 0.0;
      waterObj.uniforms.uDay.value = isDay ? 1.0 : 0.0;
      waterObj.uniforms.uIsCity.value = 1.0;
      if (fogColor) waterObj.uniforms.uFogColor.value.copy(fogColor);
      if (fogDensity !== undefined) waterObj.uniforms.uFogDensity.value = fogDensity;

      // Blinking Red Aviation Beacons
      dynamicState.aviationMat.emissiveIntensity = (Math.sin(tSec * 3.8) > 0.15) ? 3.2 : 0.2;

      // Animate 3D Traffic Cars driving across the 4 Elevated Highway Overpasses!
      if (dynamicState.overpassCarsInst && dynamicState.overpassRoutes.length) {
        const routes = dynamicState.overpassRoutes;
        for (let i = 0; i < routes.length; i++) {
          const r = routes[i];
          const prog = ((r.phase + tSec * r.speed) % r.span) - r.span * 0.5;
          const dist = prog * r.dir;
          _tDummy.position.set(
            r.cx + r.rx * dist + r.tx * r.laneOff,
            r.y,
            r.cz + r.rz * dist + r.tz * r.laneOff
          );
          _tDummy.rotation.set(0, r.yaw, 0);
          _tDummy.scale.set(1.25, 1.25, 1.25);
          _tDummy.updateMatrix();
          dynamicState.overpassCarsInst.setMatrixAt(i, _tDummy.matrix);
        }
        dynamicState.overpassCarsInst.instanceMatrix.needsUpdate = true;
      }

      // Animate 3D Traffic Cars cruising along the Outer Coastal Beltway!
      if (dynamicState.trafficCarsInst && dynamicState.trafficRoutes.length) {
        const routes = dynamicState.trafficRoutes;
        for (let i = 0; i < routes.length; i++) {
          const rt = routes[i];
          const a = rt.phase + tSec * rt.speed;
          _tDummy.position.set(Math.cos(a) * rt.r, rt.elev, Math.sin(a) * rt.r);
          _tDummy.rotation.set(0, -a + (rt.dir > 0 ? 0 : Math.PI), 0);
          _tDummy.scale.set(1.3, 1.3, 1.3);
          _tDummy.updateMatrix();
          dynamicState.trafficCarsInst.setMatrixAt(i, _tDummy.matrix);
        }
        dynamicState.trafficCarsInst.instanceMatrix.needsUpdate = true;
      }
    }

    function setTimeOfDayVisuals(timeMode) {
      const isNight = timeMode === 'night';
      const isSunset = timeMode === 'sunset';
      const winEm = isNight ? 1.25 : (isSunset ? 0.55 : 0.08);
      MATS.buildings.forEach(m => { m.emissiveIntensity = winEm; });
      MATS.lampGlowWarm.emissiveIntensity = isNight ? 3.0 : (isSunset ? 1.4 : 0.15);
      MATS.lightPoolWarm.opacity = isNight ? 0.22 : (isSunset ? 0.09 : 0.0);
      MATS.gantryBanner.emissiveIntensity = isNight ? 0.85 : (isSunset ? 0.42 : 0.12);
      MATS.billboards.forEach(m => { m.emissiveIntensity = isNight ? 0.90 : (isSunset ? 0.45 : 0.12); });
    }

    function setGantryCountdownState(step) {
      const mats = dynamicState.gantryLightMats;
      if (!mats || !mats.length) return;
      mats.forEach((m, idx) => {
        if (step === 'GO') {
          m.color.setHex(0x10ff88); m.emissive.setHex(0x00ff88); m.emissiveIntensity = 3.6;
        } else if (step === 3) {
          const on = idx < 2; m.color.setHex(on ? 0xff2222 : 0x260808); m.emissive.setHex(0xff1111); m.emissiveIntensity = on ? 3.6 : 0.15;
        } else if (step === 2) {
          const on = idx < 4; m.color.setHex(on ? 0xff2222 : 0x260808); m.emissive.setHex(0xff1111); m.emissiveIntensity = on ? 3.6 : 0.15;
        } else if (step === 1) {
          m.color.setHex(0xff2222); m.emissive.setHex(0xff1111); m.emissiveIntensity = 4.0;
        } else {
          m.color.setHex(0x2a0808); m.emissive.setHex(0xff1122); m.emissiveIntensity = 0.22;
        }
      });
    }

    function updateTerrainTheme() { /* city-only world */ }

    return {
      buildTrackVisuals,
      buildScenery,
      buildDecos,
      updateWorld,
      setTimeOfDayVisuals,
      setGantryCountdownState,
      updateTerrainTheme,
      MATS
    };
  }

  window.ApexWorldHD = {
    createWorldSystem
  };
})();
