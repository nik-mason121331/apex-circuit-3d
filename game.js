    (() => {
      'use strict';

      // Prevent iOS Safari double-tap & pinch zoom
      let lastTouchEnd = 0;
      ['gesturestart', 'gesturechange', 'gestureend', 'dblclick'].forEach(ev => {
        document.addEventListener(ev, e => e.preventDefault(), { passive: false });
      });
      document.addEventListener('touchend', (e) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300 && !e.target.closest('button')) {
          e.preventDefault();
        }
        lastTouchEnd = now;
      }, { passive: false });

      /* =========================================================
         0. STRICT DESKTOP VS MOBILE DETECTION
         ========================================================= */
      const isMobileDevice = window.matchMedia('(pointer: coarse)').matches ||
        (('ontouchstart' in window) && navigator.maxTouchPoints > 0 && window.innerWidth <= 1024);

      if (!isMobileDevice) {
        document.body.classList.add('is-desktop');
      }

      /* =========================================================
         1. TWO DARK NIGHT PRESETS
         ========================================================= */
      const PRESETS = {
        city: {
          name: '도시 나이트',
          themeType: 'city',
          width: 30,
          startU: 0.0,
          points: [
            { x: 0, y: 0, z: 270 },
            { x: 230, y: 4, z: 265 },
            { x: 400, y: 18, z: 160 },
            { x: 250, y: 22, z: 65 },
            { x: 410, y: 26, z: -60 },
            { x: 310, y: 16, z: -230 },
            { x: 110, y: 12, z: -155 },
            { x: -10, y: 4, z: -280 },
            { x: -210, y: 14, z: -250 },
            { x: -170, y: 18, z: -90 },
            { x: -395, y: 22, z: -115 },
            { x: -415, y: 10, z: 105 },
            { x: -245, y: 2, z: 250 }
          ],
          pads: [
            { type: 'boost', u: 0.08 },
            { type: 'jump', u: 0.36 },
            { type: 'boost', u: 0.72 }
          ],
        },
        countryside: {
          name: '시골 나이트',
          themeType: 'countryside',
          width: 28,
          startU: 0.0,
          points: [
            { x: 0, y: 0, z: 370 },
            { x: 245, y: 6, z: 360 },
            { x: 490, y: 24, z: 265 },
            { x: 345, y: 32, z: 125 },
            { x: 545, y: 38, z: 20 },
            { x: 340, y: 24, z: -95 },
            { x: 475, y: 12, z: -295 },
            { x: 250, y: 28, z: -435 },
            { x: 105, y: 34, z: -255 },
            { x: -75, y: 38, z: -390 },
            { x: -275, y: 28, z: -290 },
            { x: -165, y: 16, z: -130 },
            { x: -495, y: 26, z: -185 },
            { x: -375, y: 12, z: 25 },
            { x: -530, y: 22, z: 225 },
            { x: -300, y: 6, z: 355 }
          ],
          pads: [
            { type: 'boost', u: 0.06 },
            { type: 'jump', u: 0.25 },
            { type: 'boost', u: 0.45 },
            { type: 'jump', u: 0.66 },
            { type: 'boost', u: 0.89 }
          ],
        }
      };

      const state = {
        mode: 'editor', // 'editor' | 'drive'
        dark: true,     // Dark mode DEFAULT ON
        soundOn: true,
        touchUI: isMobileDevice,

        presetKey: 'city',
        track: {
          name: '도시 나이트',
          themeType: 'city',
          width: 30,
          startU: 0.0,
          points: [],
          pads: [],
          decos: []
        },
        samples: [],
        curve: null,
        totalLength: 1000
      };

      const SAMPLE_COUNT = isMobileDevice ? 220 : 340;

      /* =========================================================
         2. THREE.JS SCENE, RENDERER, NIGHT SKY DOME & LIGHTING
         ========================================================= */
      const container = document.getElementById('canvas-container');
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0D1322);
      scene.fog = new THREE.FogExp2(0x111726, 0.00010);

      const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, isMobileDevice ? 2900 : 4200);
      const renderer = new THREE.WebGLRenderer({ antialias: !isMobileDevice, powerPreference: 'default' });
      renderer.setSize(window.innerWidth, window.innerHeight);
      // Mobile: 1.0 DPR + no MSAA + no shadow pass for locked 60fps; Desktop: capped at 1.35 DPR
      let mobileDpr = 1.0;
      renderer.setPixelRatio(isMobileDevice ? mobileDpr : Math.min(window.devicePixelRatio, 1.35));
      renderer.shadowMap.enabled = !isMobileDevice;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = !isMobileDevice;
      container.appendChild(renderer.domElement);

      const hemiLight = new THREE.HemisphereLight(0x88A8E8, 0x1A2228, isMobileDevice ? 0.62 : 0.52);
      scene.add(hemiLight);

      const dirLight = new THREE.DirectionalLight(0xB4CCFF, isMobileDevice ? 0.72 : 0.62);
      dirLight.position.set(320, 520, 260);
      dirLight.castShadow = !isMobileDevice;
      dirLight.shadow.mapSize.set(1024, 1024);
      dirLight.shadow.camera.near = 50;
      dirLight.shadow.camera.far = 1800;
      const dCam = 720;
      dirLight.shadow.camera.left = -dCam;
      dirLight.shadow.camera.right = dCam;
      dirLight.shadow.camera.top = dCam;
      dirLight.shadow.camera.bottom = -dCam;
      dirLight.shadow.bias = -0.0005;
      scene.add(dirLight);

      // Starry Night Sky Dome with Glowing Moon (or Dusk/Morning when Light UI toggled)
      function createSkyTexture(isDark) {
        const c = document.createElement('canvas');
        c.width = 1024; c.height = 512;
        const ctx = c.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 0, 512);
        if (isDark) {
          grad.addColorStop(0.0, '#070B16');
          grad.addColorStop(0.42, '#101930');
          grad.addColorStop(0.68, '#1B2742');
          grad.addColorStop(1.0, '#121826');
        } else {
          grad.addColorStop(0.0, '#2B4C8C');
          grad.addColorStop(0.42, '#5F7BB5');
          grad.addColorStop(0.66, '#D9A7A0');
          grad.addColorStop(1.0, '#E8D5C4');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1024, 512);

        // Stars
        const starCount = isDark ? 520 : 120;
        for (let i = 0; i < starCount; i++) {
          const x = Math.random() * 1024;
          const y = Math.random() * 280;
          const r = Math.random() * 1.5 + 0.4;
          const a = Math.random() * 0.75 + 0.25;
          ctx.fillStyle = `rgba(255, 252, 235, ${a})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Glowing Moon
        const mx = 740, my = 128;
        const moonGlow = ctx.createRadialGradient(mx, my, 10, mx, my, 88);
        moonGlow.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
        moonGlow.addColorStop(0.24, 'rgba(225, 238, 255, 0.55)');
        moonGlow.addColorStop(1, 'rgba(180, 210, 255, 0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(mx, my, 88, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFBE6';
        ctx.beginPath();
        ctx.arc(mx, my, 22, 0, Math.PI * 2);
        ctx.fill();

        return new THREE.CanvasTexture(c);
      }

      const skyMat = new THREE.MeshBasicMaterial({
        map: createSkyTexture(true),
        side: THREE.BackSide,
        fog: false
      });
      const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 20), skyMat);
      skyDome.matrixAutoUpdate = false;
      skyDome.updateMatrix();
      scene.add(skyDome);

      // Night Ground Texture (Urban Dark Concrete/Turf vs Rural Dark Meadow)
      function createGroundTexture(isDark, themeType) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        const isCity = themeType === 'city';

        if (isDark) {
          ctx.fillStyle = isCity ? '#1A1E26' : '#19261E';
        } else {
          ctx.fillStyle = isCity ? '#4B525E' : '#4E7A48';
        }
        ctx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 200; i++) {
          const x = Math.random() * 512;
          const y = Math.random() * 512;
          const r = 12 + Math.random() * 36;
          ctx.fillStyle = isCity
            ? (Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.12)')
            : (Math.random() > 0.5 ? 'rgba(46, 86, 56, 0.25)' : 'rgba(12, 24, 16, 0.24)');
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        for (let i = 0; i < 5500; i++) {
          ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
          ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 3);
        }

        // Subtle grid
        ctx.strokeStyle = isCity ? 'rgba(100, 180, 255, 0.05)' : 'rgba(255, 255, 255, 0.04)';
        ctx.lineWidth = 1.5;
        for (let x = 0; x <= 512; x += 64) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, x); ctx.lineTo(512, x); ctx.stroke();
        }

        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(48, 48);
        tex.anisotropy = isMobileDevice ? 1 : 4;
        return tex;
      }

      const groundMat = new THREE.MeshStandardMaterial({
        map: createGroundTexture(true, 'city'),
        roughness: 0.94,
        metalness: 0.04
      });
      const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), groundMat);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.y = -0.14;
      groundMesh.receiveShadow = true;
      groundMesh.matrixAutoUpdate = false;
      groundMesh.updateMatrix();
      scene.add(groundMesh);

      // Groups
      const sceneryGroup = new THREE.Group();
      const trackGroup = new THREE.Group();
      const padGroup = new THREE.Group();
      const decoGroup = new THREE.Group();
      const skidGroup = new THREE.Group();
      scene.add(sceneryGroup, trackGroup, padGroup, decoGroup, skidGroup);

      /* =========================================================
         3. PROCEDURAL CANVAS TEXTURES
         ========================================================= */
      function createAsphaltTexture() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#2A2E37';
        ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 14000; i++) {
          const v = 34 + Math.floor(Math.random() * 28);
          ctx.fillStyle = `rgb(${v},${v},${v + 5})`;
          ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
        }
        ctx.fillStyle = '#E8EEF5';
        ctx.fillRect(18, 0, 14, 512);
        ctx.fillRect(480, 0, 14, 512);
        ctx.fillStyle = '#FFD166';
        for (let y = 16; y < 512; y += 64) {
          ctx.fillRect(250, y, 12, 36);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = isMobileDevice ? 2 : 8;
        return tex;
      }

      function createCheckerTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 64;
        const ctx = c.getContext('2d');
        const sz = 16;
        for (let y = 0; y < 64; y += sz) {
          for (let x = 0; x < 256; x += sz) {
            ctx.fillStyle = ((x / sz + y / sz) % 2 === 0) ? '#FFFFFF' : '#181A1F';
            ctx.fillRect(x, y, sz, sz);
          }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }

      function createPadTexture(type) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = type === 'jump' ? '#2A180D' : '#08262C';
        ctx.fillRect(0, 0, 256, 512);
        ctx.strokeStyle = type === 'jump' ? '#FF8800' : '#00F5D4';
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < 4; i++) {
          const y = 90 + i * 115;
          ctx.beginPath();
          ctx.moveTo(40, y + 48);
          ctx.lineTo(128, y - 24);
          ctx.lineTo(216, y + 48);
          ctx.stroke();
        }
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 8;
        ctx.strokeRect(8, 8, 240, 496);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }

      const buildingTexturesNight = [];
      function createBuildingTexture(seed) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 512;
        const ctx = c.getContext('2d');
        const palettes = ['#1C202B', '#181D27', '#222634', '#161A24', '#242838'];
        ctx.fillStyle = palettes[seed % 5];
        ctx.fillRect(0, 0, 256, 512);
        const cols = 4 + (seed % 3);
        const rows = 10 + (seed % 6);
        const padX = 14, padY = 12;
        const w = (256 - padX * (cols + 1)) / cols;
        const h = (512 - padY * (rows + 1)) / rows;
        for (let r = 0; r < rows; r++) {
          for (let col = 0; col < cols; col++) {
            const lit = ((r * 13 + col * 7 + seed * 11) % 4) !== 0;
            if (lit) {
              ctx.fillStyle = (r + col + seed) % 3 === 0 ? '#FFE8A3' : '#7CEEFF';
            } else {
              ctx.fillStyle = '#0F131B';
            }
            ctx.fillRect(padX + col * (w + padX), padY + r * (h + padY), w, h);
          }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }
      for (let i = 0; i < 5; i++) buildingTexturesNight.push(createBuildingTexture(i));

      function createBillboardTexture(idx) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 256;
        const ctx = c.getContext('2d');
        const bg = ['#FF2E63', '#00B4D8', '#7B2CBF', '#FF9F1C'][idx % 4];
        const texts = ['NIGHT APEX', 'CYBER DRIFT', 'NEON TURBO', 'MIDNIGHT RUN'];
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 512, 256);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.arc(430, 50, 120, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 56px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(texts[idx % 4], 256, 128);
        return new THREE.CanvasTexture(c);
      }
      const billboardTextures = [0, 1, 2, 3].map(createBillboardTexture);

      const asphaltTex = createAsphaltTexture();
      const checkerTex = createCheckerTexture();
      const jumpPadTex = createPadTexture('jump');
      const boostPadTex = createPadTexture('boost');

      /* =========================================================
         4. APEX STUDIO 3D — ALL 10 PROCEDURAL CARS (r128 COMPAT)
         ========================================================= */
      const APEX_CAR_SCALE = 1.46;

      // Lightweight PMREM Environment Map so clearcoat/chrome/gold gleams at night
      (function buildNightEnvMap() {
        if (!THREE.PMREMGenerator) return;
        try {
          const pmrem = new THREE.PMREMGenerator(renderer);
          const envScene = new THREE.Scene();
          envScene.background = new THREE.Color(0x162038);
          const strips = [
            { p: [0, 7.5, 0], r: [Math.PI / 2, 0, 0], s: [16, 2.5], c: 0xd8ecff },
            { p: [-7, 4.8, 4], look: true, s: [12, 1.8], c: 0x7ceeff },
            { p: [7, 4.8, -4], look: true, s: [12, 1.8], c: 0xffc899 },
            { p: [0, 2.5, -8], look: true, s: [14, 1.2], c: 0xffffff }
          ];
          strips.forEach(st => {
            const m = new THREE.Mesh(
              new THREE.PlaneGeometry(st.s[0], st.s[1]),
              new THREE.MeshBasicMaterial({ color: st.c })
            );
            m.position.set(...st.p);
            if (st.look) m.lookAt(0, 0, 0);
            else m.rotation.set(...st.r);
            envScene.add(m);
          });
          const rt = pmrem.fromScene(envScene, 0.04);
          scene.environment = rt.texture;
          pmrem.dispose();
        } catch (e) { /* safe fallback if PMREM unavailable */ }
      })();

      const TIER_INFO = {
        1: { key: 'common', label: 'COMMON', color: '#CBD5E1', weight: 50 },
        2: { key: 'rare',   label: 'RARE',   color: '#38BDF8', weight: 30 },
        3: { key: 'epic',   label: 'EPIC',   color: '#E879F9', weight: 15 },
        4: { key: 'mythic', label: 'MYTHIC', color: '#FACC15', weight: 5  }
      };

      // 4-Tier Distribution: COMMON(4), RARE(3), EPIC(2), MYTHIC(1) with tight competitive balance
      const APEX_CAR_META = [
        {
          id: 0, num: '01', tier: 1, name: 'VALKYRIE APEX', short: '01 VALKYRIE', classTag: 'STEALTH V12 HYPERCAR',
          powertrain: '6.5L Twin-Turbo V12 Hybrid', color: '#D4AF37', boostColor: 0x38bdf8,
          stats: { spd: 76, hdl: 78, bst: 75 },
          phys: { maxSpeed: 76, accel: 42, turnRate: 1.24, driftTurn: 2.15, boostPower: 33, boostCharge: 1.00, roughResist: 0.80 },
          audio: { base: 102, type: 'sawtooth', harm: 2.0, boostMult: 2.15 }
        },
        {
          id: 1, num: '02', tier: 2, name: 'KUROGANE X9', short: '02 KUROGANE', classTag: 'CYBERPUNK INTERCEPTOR',
          powertrain: 'Dual Rail-Flux Plasma Drive', color: '#E879F9', boostColor: 0x22d3ee,
          stats: { spd: 82, hdl: 81, bst: 88 },
          phys: { maxSpeed: 79, accel: 45, turnRate: 1.31, driftTurn: 2.26, boostPower: 38, boostCharge: 1.14, roughResist: 0.83 },
          audio: { base: 64, type: 'sawtooth', harm: 1.5, boostMult: 2.45 }
        },
        {
          id: 2, num: '03', tier: 4, name: 'STRATO-V MACH', short: '03 STRATO-V', classTag: 'SUPERSONIC LAND-JET',
          powertrain: 'Afterburning Axial Turbojet', color: '#3B82F6', boostColor: 0x60a5fa,
          stats: { spd: 96, hdl: 92, bst: 98 },
          phys: { maxSpeed: 86, accel: 51, turnRate: 1.44, driftTurn: 2.48, boostPower: 44, boostCharge: 1.22, roughResist: 0.89 },
          audio: { base: 148, type: 'triangle', harm: 2.5, boostMult: 2.35 }
        },
        {
          id: 3, num: '04', tier: 2, name: 'KAZE SPEC-Z', short: '04 KAZE Z', classTag: 'JDM WIDEBODY TOUGE',
          powertrain: '3.2L Twin-Turbo Inline-6 + NOS', color: '#8B5CF6', boostColor: 0x818cf8,
          stats: { spd: 80, hdl: 88, bst: 80 },
          phys: { maxSpeed: 78, accel: 44, turnRate: 1.40, driftTurn: 2.40, boostPower: 35, boostCharge: 1.08, roughResist: 0.84 },
          audio: { base: 84, type: 'sawtooth', harm: 1.75, boostMult: 2.05 }
        },
        {
          id: 4, num: '05', tier: 3, name: 'FORMULA VOLT GP', short: '05 VOLT GP', classTag: 'HYBRID OPEN-WHEEL F1',
          powertrain: '1.6L V6 Turbo + 600kW ERS', color: '#DC2626', boostColor: 0x38bdf8,
          stats: { spd: 89, hdl: 94, bst: 86 },
          phys: { maxSpeed: 83, accel: 49, turnRate: 1.46, driftTurn: 2.50, boostPower: 39, boostCharge: 1.14, roughResist: 0.78 },
          audio: { base: 176, type: 'sawtooth', harm: 2.25, boostMult: 2.15 }
        },
        {
          id: 5, num: '06', tier: 1, name: 'IRONCLAD BRAWLER', short: '06 IRONCLAD', classTag: 'ARMORED MUSCLE BEAST',
          powertrain: '7.4L Supercharged V8 + Nitro', color: '#F97316', boostColor: 0xff5500,
          stats: { spd: 78, hdl: 72, bst: 80 },
          phys: { maxSpeed: 76, accel: 43, turnRate: 1.16, driftTurn: 2.02, boostPower: 35, boostCharge: 0.96, roughResist: 0.90 },
          audio: { base: 48, type: 'sawtooth', harm: 1.25, boostMult: 1.85 }
        },
        {
          id: 6, num: '07', tier: 3, name: 'ZEPHYR H7', short: '07 ZEPHYR H7', classTag: 'ANTI-GRAVITY HOVER',
          powertrain: 'Quad-Core Repulsor Gyro', color: '#06B6D4', boostColor: 0x22d3ee,
          stats: { spd: 88, hdl: 90, bst: 90 },
          phys: { maxSpeed: 82, accel: 48, turnRate: 1.40, driftTurn: 2.40, boostPower: 41, boostCharge: 1.18, roughResist: 1.00 },
          audio: { base: 120, type: 'sine', harm: 2.0, boostMult: 2.3 }
        },
        {
          id: 7, num: '08', tier: 1, name: 'GRAVEL FANG B', short: '08 GRAVEL B', classTag: 'GROUP-B RALLY MONSTER',
          powertrain: '2.2L Turbo Boxer + Anti-Lag', color: '#EF4444', boostColor: 0xf97316,
          stats: { spd: 74, hdl: 82, bst: 74 },
          phys: { maxSpeed: 74, accel: 41, turnRate: 1.30, driftTurn: 2.24, boostPower: 31, boostCharge: 1.04, roughResist: 0.95 },
          audio: { base: 72, type: 'sawtooth', harm: 1.6, boostMult: 1.98 }
        },
        {
          id: 8, num: '09', tier: 2, name: 'SOLARIS LUMIÈRE', short: '09 SOLARIS', classTag: 'PHOTONIC DIAMOND GT',
          powertrain: 'Photonic Solar Fusion Drive', color: '#E5A98A', boostColor: 0xfde047,
          stats: { spd: 83, hdl: 83, bst: 83 },
          phys: { maxSpeed: 80, accel: 46, turnRate: 1.34, driftTurn: 2.30, boostPower: 37, boostCharge: 1.09, roughResist: 0.84 },
          audio: { base: 136, type: 'sine', harm: 1.5, boostMult: 2.2 }
        },
        {
          id: 9, num: '10', tier: 1, name: 'TITAN MANTIS 6X', short: '10 MANTIS 6X', classTag: '6x6 CYBER HYPER-TRUCK',
          powertrain: '6x6 Twin-Rocket Hybrid', color: '#EA580C', boostColor: 0xf59e0b,
          stats: { spd: 74, hdl: 74, bst: 81 },
          phys: { maxSpeed: 74, accel: 39, turnRate: 1.18, driftTurn: 2.05, boostPower: 35, boostCharge: 1.00, roughResist: 0.96 },
          audio: { base: 56, type: 'sawtooth', harm: 2.1, boostMult: 2.0 }
        }
      ];

      // Procedural textures from APEX STUDIO 3D
      function createCarbonTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#121418'; ctx.fillRect(0, 0, 128, 128);
        for (let y = 0; y < 128; y += 8) {
          for (let x = 0; x < 128; x += 8) {
            const off = ((y / 8) % 2) * 4;
            const g = ctx.createLinearGradient(x, y, x + 8, y + 8);
            g.addColorStop(0, '#323742'); g.addColorStop(0.5, '#101216'); g.addColorStop(1, '#282d36');
            ctx.fillStyle = g;
            ctx.fillRect((x + off) % 128, y, 4, 8);
          }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(8, 8);
        return tex;
      }

      function createBrushedMetalTexture() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#9ea5ae'; ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 700; i++) {
          const y = Math.random() * 256;
          const a = Math.random() * 0.16;
          ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
          ctx.fillRect(0, y, 256, 1 + Math.random() * 1.4);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
        return tex;
      }

      function createHexGrilleTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#090b0e'; ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#3b4250'; ctx.lineWidth = 2.4;
        const r = 10, h = r * Math.sqrt(3);
        for (let row = -1; row < 12; row++) {
          for (let col = -1; col < 10; col++) {
            const cx = col * r * 1.5, cy = row * h + (col % 2 ? h / 2 : 0);
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (Math.PI / 3) * i;
              const px = cx + r * Math.cos(a), py = cy + r * Math.sin(a);
              i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
            ctx.closePath(); ctx.stroke();
          }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(4, 2);
        return tex;
      }

      function createBrakeRotorTexture() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        const cx = 128, cy = 128;
        const grad = ctx.createRadialGradient(cx, cy, 32, cx, cy, 124);
        grad.addColorStop(0, '#32363e'); grad.addColorStop(0.30, '#464b56');
        grad.addColorStop(0.34, '#adb4c0'); grad.addColorStop(0.88, '#c8ceda'); grad.addColorStop(1, '#646a76');
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#20242c'; ctx.lineWidth = 3.2;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
          ctx.lineTo(cx + Math.cos(a + 0.30) * 118, cy + Math.sin(a + 0.30) * 118);
          ctx.stroke();
          ctx.fillStyle = '#14161c';
          for (let d = 60; d <= 108; d += 15) {
            ctx.beginPath();
            ctx.arc(cx + Math.cos(a + 0.15) * d, cy + Math.sin(a + 0.15) * d, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        return new THREE.CanvasTexture(c);
      }

      function createTireTreadTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#191b20'; ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#090a0c'; ctx.lineWidth = 5;
        for (let y = 0; y < 128; y += 16) {
          ctx.beginPath();
          ctx.moveTo(0, y); ctx.lineTo(54, y + 10);
          ctx.moveTo(128, y); ctx.lineTo(74, y + 10);
          ctx.stroke();
        }
        ctx.fillStyle = '#07080a'; ctx.fillRect(58, 0, 12, 128);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 7);
        return tex;
      }

      function createHudTexture() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 96;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#070b14'; ctx.fillRect(0, 0, 256, 96);
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(54, 54, 28, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
        ctx.beginPath(); ctx.arc(202, 54, 28, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = i < 6 ? '#10b981' : (i < 8 ? '#f59e0b' : '#ef4444');
          ctx.fillRect(92 + i * 7.2, 18, 5, 10);
        }
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('348', 128, 56);
        ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 9px sans-serif';
        ctx.fillText('KM/H · APEX TELEMETRY', 128, 74);
        return new THREE.CanvasTexture(c);
      }

      function createAlcantaraTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#1b1d24'; ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#353945'; ctx.lineWidth = 1.5;
        for (let i = -128; i < 256; i += 24) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128); ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
        return tex;
      }

      function createTechDecalTexture() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#262a32'; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#14171c'; ctx.lineWidth = 3;
        ctx.strokeRect(8, 8, 240, 240);
        ctx.strokeRect(20, 140, 216, 96);
        ctx.fillStyle = '#6c7382';
        for (let x = 22; x <= 234; x += 26) {
          ctx.beginPath(); ctx.arc(x, 18, 2.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(x, 238, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#f59e0b';
        for (let x = 24; x < 120; x += 16) {
          ctx.beginPath(); ctx.moveTo(x, 126); ctx.lineTo(x + 8, 126); ctx.lineTo(x + 2, 134); ctx.lineTo(x - 6, 134); ctx.closePath(); ctx.fill();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }

      function createSoftSpriteTexture() {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
        g.addColorStop(0.7, 'rgba(255,255,255,0.15)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
      }

      const APEX_TEX = {
        carbon: createCarbonTexture(),
        brushed: createBrushedMetalTexture(),
        grille: createHexGrilleTexture(),
        rotor: createBrakeRotorTexture(),
        tread: createTireTreadTexture(),
        hud: createHudTexture(),
        alcantara: createAlcantaraTexture(),
        techDecal: createTechDecalTexture(),
        sprite: createSoftSpriteTexture()
      };

      // Volumetric Smoke & Spark Pools (scaled on mobile to eliminate transparent overdraw drops)
      const MAX_APEX_SMOKE = isMobileDevice ? 36 : 96;
      const apexSmokePool = [];
      for (let i = 0; i < MAX_APEX_SMOKE; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: APEX_TEX.sprite, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
        sp.visible = false;
        scene.add(sp);
        apexSmokePool.push({ mesh: sp, life: 0, maxLife: 1, vel: new THREE.Vector3(), grow: 1, rise: 0.6 });
      }

      const MAX_APEX_SPARKS = isMobileDevice ? 28 : 72;
      const apexSparkPool = [];
      const apexSparkGeo = new THREE.BoxGeometry(0.032, 0.032, 0.28);
      for (let i = 0; i < MAX_APEX_SPARKS; i++) {
        const m = new THREE.Mesh(apexSparkGeo, new THREE.MeshBasicMaterial({ color: 0xffcc44, transparent: true, opacity: 0, blending: THREE.AdditiveBlending }));
        m.visible = false;
        scene.add(m);
        apexSparkPool.push({ mesh: m, life: 0, maxLife: 0.35, vel: new THREE.Vector3(), grav: 6.5 });
      }

      let apexSmokeIdx = 0, apexSparkIdx = 0;
      function spawnSmoke(pos, vel, colorHex, size = 1.0, opacity = 0.52, rise = 0.65) {
        const p = apexSmokePool[apexSmokeIdx];
        apexSmokeIdx = (apexSmokeIdx + 1) % MAX_APEX_SMOKE;
        p.mesh.position.copy(pos);
        p.mesh.material.color.setHex(colorHex);
        p.mesh.material.opacity = opacity;
        p.mesh.scale.set(size * 0.42, size * 0.42, 1);
        p.mesh.visible = true;
        p.life = 0; p.maxLife = 0.5 + Math.random() * 0.4;
        p.vel.copy(vel); p.grow = size; p.rise = rise;
      }

      function spawnSpark(pos, vel, colorHex, grav = 6.5) {
        const p = apexSparkPool[apexSparkIdx];
        apexSparkIdx = (apexSparkIdx + 1) % MAX_APEX_SPARKS;
        p.mesh.position.copy(pos);
        p.mesh.material.color.setHex(colorHex);
        p.mesh.material.opacity = 1.0;
        p.mesh.visible = true;
        p.life = 0; p.maxLife = 0.18 + Math.random() * 0.22;
        p.vel.copy(vel); p.grav = grav;
      }

      const _sparkLookTmp = new THREE.Vector3();
      function updateApexParticles(dt) {
        for (let i = 0; i < MAX_APEX_SMOKE; i++) {
          const p = apexSmokePool[i];
          if (!p.mesh.visible) continue;
          p.life += dt;
          if (p.life >= p.maxLife) { p.mesh.visible = false; continue; }
          const r = p.life / p.maxLife;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.y += dt * p.rise;
          const s = p.grow * (0.45 + r * 1.65);
          p.mesh.scale.set(s, s, 1);
          p.mesh.material.opacity = (1 - r) * 0.46;
        }
        for (let i = 0; i < MAX_APEX_SPARKS; i++) {
          const p = apexSparkPool[i];
          if (!p.mesh.visible) continue;
          p.life += dt;
          if (p.life >= p.maxLife) { p.mesh.visible = false; continue; }
          const r = p.life / p.maxLife;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.y -= dt * p.grav;
          _sparkLookTmp.copy(p.mesh.position).add(p.vel);
          p.mesh.lookAt(_sparkLookTmp);
          p.mesh.material.opacity = 1 - r;
        }
      }

      // Shared PBR Materials (r128 safe: crisp transparent glass without slow transmission pass)
      function makePaint(color, metalness = 0.65, roughness = 0.16, clearcoat = 1.0) {
        return new THREE.MeshPhysicalMaterial({
          color, metalness, roughness, clearcoat, clearcoatRoughness: 0.08, envMapIntensity: 1.35
        });
      }

      const MAT = {
        carbon: new THREE.MeshPhysicalMaterial({ map: APEX_TEX.carbon, bumpMap: APEX_TEX.carbon, bumpScale: 0.016, roughness: 0.28, metalness: 0.30, clearcoat: 0.85, clearcoatRoughness: 0.14 }),
        matteBlack: new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.78, metalness: 0.22 }),
        gunmetal: new THREE.MeshStandardMaterial({ color: 0x3b414d, map: APEX_TEX.brushed, roughness: 0.30, metalness: 0.88 }),
        techArmor: new THREE.MeshStandardMaterial({ color: 0x454b56, map: APEX_TEX.techDecal, bumpMap: APEX_TEX.techDecal, bumpScale: 0.015, roughness: 0.42, metalness: 0.72 }),
        chrome: new THREE.MeshStandardMaterial({ color: 0xf4f7fc, roughness: 0.08, metalness: 1.0 }),
        gold: new THREE.MeshStandardMaterial({ color: 0xd9a848, roughness: 0.20, metalness: 0.92 }),
        roseGold: new THREE.MeshStandardMaterial({ color: 0xe5a98a, roughness: 0.18, metalness: 0.92 }),
        titanium: new THREE.MeshStandardMaterial({ color: 0xa4aebc, map: APEX_TEX.brushed, roughness: 0.24, metalness: 0.90 }),
        grille: new THREE.MeshStandardMaterial({ map: APEX_TEX.grille, roughness: 0.60, metalness: 0.48 }),
        tire: new THREE.MeshStandardMaterial({ color: 0x181a1f, bumpMap: APEX_TEX.tread, bumpScale: 0.028, roughness: 0.86, metalness: 0.05 }),
        alcantara: new THREE.MeshStandardMaterial({ map: APEX_TEX.alcantara, bumpMap: APEX_TEX.alcantara, bumpScale: 0.012, roughness: 0.88, metalness: 0.04 }),
        glass: new THREE.MeshPhysicalMaterial({ color: 0x111a26, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.62, clearcoat: 1.0 }),
        glassCyan: new THREE.MeshPhysicalMaterial({ color: 0x165570, roughness: 0.06, metalness: 0.22, transparent: true, opacity: 0.60, clearcoat: 1.0 }),
        headlight: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef6ff, emissiveIntensity: 3.4, roughness: 0.1 }),
        taillight: new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 2.6, roughness: 0.1 }),
        cyanGlow: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 3.2, roughness: 0.1 }),
        magentaGlow: new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xe879f9, emissiveIntensity: 3.0, roughness: 0.1 }),
        orangeGlow: new THREE.MeshStandardMaterial({ color: 0xff8833, emissive: 0xff5500, emissiveIntensity: 3.4, roughness: 0.1 }),
        goldGlow: new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 3.2, roughness: 0.1 }),
        emeraldGlow: new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 3.0, roughness: 0.1 }),
        redGlow: new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0xff1100, emissiveIntensity: 3.2, roughness: 0.1 }),
        hud: new THREE.MeshBasicMaterial({ map: APEX_TEX.hud })
      };

      function addMesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], cast = true) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(pos[0], pos[1], pos[2]);
        m.rotation.set(rot[0], rot[1], rot[2]);
        m.scale.set(scale[0], scale[1], scale[2]);
        m.castShadow = cast;
        m.receiveShadow = true;
        parent.add(m);
        return m;
      }

      function createAngularExtrude(pts2D, width = 1.6, bevelSize = 0.035, bevelThickness = 0.035) {
        const shape = new THREE.Shape();
        pts2D.forEach((p, i) => (i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1])));
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: width,
          bevelEnabled: true,
          bevelSegments: 1,
          steps: 1,
          bevelSize,
          bevelThickness
        });
        geo.translate(0, 0, -width / 2);
        geo.rotateY(-Math.PI / 2);
        geo.computeVertexNormals();
        return geo;
      }

      function addTurnSignal(apexCar, parent, side, pos, size = [0.16, 0.035, 0.05], rot = [0, 0, 0]) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x4a2c00, emissive: new THREE.Color(0xff9900), emissiveIntensity: 0.0, roughness: 0.14
        });
        const m = addMesh(parent, new THREE.BoxGeometry(size[0], size[1], size[2]), mat, pos, rot, [1, 1, 1], false);
        if (side === 'left') apexCar.leftSignals.push(mat);
        else apexCar.rightSignals.push(mat);
        return m;
      }

      function addAngularMirrors(apexCar, parent, paintMat, x = 0.96, y = 0.74, z = 0.56) {
        [-1, 1].forEach(s => {
          addMesh(parent, new THREE.BoxGeometry(0.14, 0.026, 0.05), MAT.carbon, [s * (x - 0.06), y - 0.02, z], [0, 0, s * 0.25]);
          addMesh(parent, new THREE.BoxGeometry(0.16, 0.065, 0.09), paintMat, [s * (x + 0.04), y + 0.01, z - 0.02], [0, s * 0.18, 0]);
          addTurnSignal(apexCar, parent, s > 0 ? 'left' : 'right', [s * (x + 0.05), y + 0.01, z + 0.03], [0.10, 0.016, 0.02]);
        });
      }

      function createDetailedWheelAssembly({
        radius = 0.36, width = 0.29, spokeCount = 8, style = 'yspoke',
        rimMat = MAT.gunmetal, caliperColor = 0xdc2626, accentRingColor = null,
        isLeft = true, springColor = 0xd9a848, showSuspension = true
      }) {
        const assembly = new THREE.Group();
        const pivot = new THREE.Group();
        const spinGroup = new THREE.Group();
        assembly.add(pivot);
        pivot.add(spinGroup);

        const s = isLeft ? 1 : -1;
        const w2 = width * 0.5;
        const rIn = radius * 0.67;

        const tirePts = [
          [rIn, -w2 * 0.94], [radius * 0.95, -w2], [radius, -w2 * 0.82],
          [radius, w2 * 0.82], [radius * 0.95, w2], [rIn, w2 * 0.94]
        ];
        const tireGeo = new THREE.LatheGeometry(tirePts.map(p => new THREE.Vector2(p[0], p[1])), 24);
        tireGeo.rotateZ(Math.PI / 2);
        addMesh(spinGroup, tireGeo, MAT.tire);

        if (accentRingColor !== null) {
          const ringGeo = new THREE.TorusGeometry(radius * 0.84, 0.010, 8, 24);
          ringGeo.rotateY(Math.PI / 2);
          addMesh(spinGroup, ringGeo, new THREE.MeshStandardMaterial({ color: accentRingColor, emissive: accentRingColor, emissiveIntensity: 0.6 }), [s * (w2 * 0.96), 0, 0], [0, 0, 0], [1, 1, 1], false);
        }

        const lipGeo = new THREE.TorusGeometry(rIn + 0.008, 0.028, 8, 24);
        lipGeo.rotateY(Math.PI / 2);
        addMesh(spinGroup, lipGeo, rimMat, [s * (w2 * 0.84), 0, 0]);
        const barrelGeo = new THREE.CylinderGeometry(rIn, rIn, width * 0.88, 20, 1, true);
        barrelGeo.rotateZ(Math.PI / 2);
        addMesh(spinGroup, barrelGeo, MAT.matteBlack);

        const spokeX = s * (w2 * 0.52);
        if (style === 'turbofan') {
          const discGeo = new THREE.CylinderGeometry(rIn * 0.96, rIn * 0.96, 0.025, 20);
          discGeo.rotateZ(Math.PI / 2);
          addMesh(spinGroup, discGeo, rimMat, [spokeX, 0, 0]);
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            addMesh(spinGroup, new THREE.BoxGeometry(0.032, rIn * 0.78, 0.032), MAT.matteBlack, [spokeX + s * 0.012, Math.sin(a) * rIn * 0.5, Math.cos(a) * rIn * 0.5], [a + 0.25, 0, 0]);
          }
        } else {
          for (let i = 0; i < spokeCount; i++) {
            const a = (i / spokeCount) * Math.PI * 2;
            if (style === 'yspoke') {
              [-0.14, 0.14].forEach(da => {
                addMesh(spinGroup, new THREE.BoxGeometry(0.024, rIn * 0.92, 0.026), rimMat, [spokeX, Math.sin(a + da) * rIn * 0.48, Math.cos(a + da) * rIn * 0.48], [a + da * 1.4, 0, -s * 0.14]);
              });
            } else {
              addMesh(spinGroup, new THREE.BoxGeometry(0.028, rIn * 0.94, 0.034), rimMat, [spokeX, Math.sin(a) * rIn * 0.48, Math.cos(a) * rIn * 0.48], [a, 0, -s * 0.12]);
            }
          }
        }

        const hubGeo = new THREE.CylinderGeometry(radius * 0.13, radius * 0.16, 0.07, 6);
        hubGeo.rotateZ(Math.PI / 2);
        addMesh(spinGroup, hubGeo, MAT.gold, [s * (w2 * 0.64), 0, 0]);

        const rotorMat = new THREE.MeshStandardMaterial({
          map: APEX_TEX.rotor, roughness: 0.34, metalness: 0.88,
          emissive: new THREE.Color(0xff2200), emissiveIntensity: 0
        });
        const rotorGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.036, 20);
        rotorGeo.rotateZ(Math.PI / 2);
        addMesh(spinGroup, rotorGeo, rotorMat, [s * (w2 * 0.14), 0, 0], [0, 0, 0], [1, 1, 1], false);

        const calMat = new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.26, metalness: 0.58 });
        addMesh(pivot, new THREE.BoxGeometry(0.085, radius * 0.36, radius * 0.22), calMat, [s * (w2 * 0.18), radius * 0.16, -radius * 0.36]);
        addMesh(pivot, new THREE.BoxGeometry(0.095, radius * 0.24, 0.06), MAT.gunmetal, [s * (w2 * 0.20), radius * 0.16, -radius * 0.36]);

        if (showSuspension) {
          const susp = new THREE.Group();
          assembly.add(susp);
          [-0.12, 0.12].forEach(dy => {
            [-0.11, 0.11].forEach(dz => {
              addMesh(susp, new THREE.BoxGeometry(0.36, 0.024, 0.028), MAT.gunmetal, [-s * 0.22, dy, dz * 0.5], [0, s * dz * 2.2, 0], [1, 1, 1], false);
            });
          });
          const shock = new THREE.Group();
          shock.position.set(-s * 0.24, 0.14, 0);
          shock.rotation.z = s * 0.32;
          susp.add(shock);
          addMesh(shock, new THREE.CylinderGeometry(0.022, 0.022, 0.32, 8), MAT.chrome, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
          const sprMat = new THREE.MeshStandardMaterial({ color: springColor, roughness: 0.3, metalness: 0.6 });
          for (let k = -2; k <= 2; k++) {
            addMesh(shock, new THREE.TorusGeometry(0.042, 0.011, 6, 12), sprMat, [0, k * 0.042, 0], [Math.PI / 2 + 0.14, 0, 0], [1, 1, 1], false);
          }
        }

        return { assembly, pivot, spinGroup, rotorMat, radius };
      }

      function createDetailedCockpit(apexCar, parent, { y = 0.56, z = 0.0, width = 1.12, singleSeat = false, cageColor = 0x3b414d, harnessColor = 0xdc2626 }) {
        const g = new THREE.Group();
        g.position.set(0, y, z);
        parent.add(g);

        addMesh(g, new THREE.BoxGeometry(width, 0.05, 1.32), MAT.matteBlack, [0, -0.15, 0], [0, 0, 0], [1, 1, 1], false);
        const seatX = singleSeat ? [0] : [-width * 0.25, width * 0.25];
        const hMat = new THREE.MeshStandardMaterial({ color: harnessColor, roughness: 0.65 });
        seatX.forEach(sx => {
          addMesh(g, new THREE.BoxGeometry(0.36, 0.08, 0.44), MAT.alcantara, [sx, -0.07, 0.06], [0, 0, 0], [1, 1, 1], false);
          [-0.17, 0.17].forEach(bx => addMesh(g, new THREE.BoxGeometry(0.05, 0.18, 0.42), MAT.carbon, [sx + bx, 0.02, 0.04], [0, 0, 0], [1, 1, 1], false));
          addMesh(g, new THREE.BoxGeometry(0.34, 0.52, 0.08), MAT.alcantara, [sx, 0.20, -0.16], [-0.22, 0, 0], [1, 1, 1], false);
          [-0.08, 0.08].forEach(hx => addMesh(g, new THREE.BoxGeometry(0.036, 0.42, 0.02), hMat, [sx + hx, 0.22, -0.11], [-0.22, 0, 0], [1, 1, 1], false));
        });

        addMesh(g, new THREE.BoxGeometry(width * 0.92, 0.16, 0.34), MAT.carbon, [0, 0.12, 0.52], [0, 0, 0], [1, 1, 1], false);
        addMesh(g, new THREE.BoxGeometry(0.16, 0.12, 0.72), MAT.carbon, [0, -0.02, 0.14], [0, 0, 0], [1, 1, 1], false);
        const swX = singleSeat ? 0 : -width * 0.25;
        addMesh(g, new THREE.PlaneGeometry(0.30, 0.11), MAT.hud, [swX, 0.18, 0.345], [0, Math.PI, 0], [1, 1, 1], false);

        const swGroup = new THREE.Group();
        swGroup.position.set(swX, 0.16, 0.30);
        swGroup.rotation.x = 0.24;
        g.add(swGroup);
        addMesh(swGroup, new THREE.BoxGeometry(0.24, 0.032, 0.026), MAT.carbon, [0, 0.075, 0], [0, 0, 0], [1, 1, 1], false);
        addMesh(swGroup, new THREE.BoxGeometry(0.20, 0.032, 0.026), MAT.carbon, [0, -0.075, 0], [0, 0, 0], [1, 1, 1], false);
        [-0.11, 0.11].forEach(x => addMesh(swGroup, new THREE.BoxGeometry(0.032, 0.16, 0.028), MAT.alcantara, [x, 0, 0], [0, 0, 0], [1, 1, 1], false));
        addMesh(swGroup, new THREE.BoxGeometry(0.18, 0.038, 0.03), MAT.gunmetal, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
        addMesh(swGroup, new THREE.BoxGeometry(0.04, 0.018, 0.032), MAT.redGlow, [0, 0.085, 0], [0, 0, 0], [1, 1, 1], false);
        apexCar.steeringWheel = swGroup;

        const cageMat = new THREE.MeshStandardMaterial({ color: cageColor, roughness: 0.3, metalness: 0.8 });
        const w2 = width * 0.43;
        [-w2, w2].forEach(x => {
          addMesh(g, new THREE.CylinderGeometry(0.020, 0.020, 0.56, 8), cageMat, [x, 0.22, -0.34], [0, 0, 0], [1, 1, 1], false);
          addMesh(g, new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8), cageMat, [x, 0.48, 0.02], [Math.PI / 2, 0, 0], [1, 1, 1], false);
        });
        addMesh(g, new THREE.CylinderGeometry(0.020, 0.020, w2 * 2, 8), cageMat, [0, 0.50, -0.34], [0, 0, Math.PI / 2], [1, 1, 1], false);
        addMesh(g, new THREE.CylinderGeometry(0.018, 0.018, Math.hypot(w2 * 1.9, 0.52), 8), cageMat, [0, 0.22, -0.34], [0, 0, Math.atan2(w2 * 1.9, 0.52)], [1, 1, 1], false);
      }

      function createShockDiamondFlame(color = 0x38bdf8, length = 1.45, radius = 0.14, diamonds = 4) {
        const g = new THREE.Group();
        const outerMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false });
        const innerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
        const outer = new THREE.Mesh(new THREE.ConeGeometry(radius, length, 12, 1, true), outerMat);
        outer.rotation.x = -Math.PI / 2; outer.position.z = -length / 2;
        g.add(outer);
        for (let i = 0; i < diamonds; i++) {
          const frac = (i + 0.5) / diamonds;
          const dScale = (1 - frac * 0.62) * radius * 0.76;
          const d = new THREE.Mesh(new THREE.OctahedronGeometry(dScale, 0), innerMat);
          d.scale.set(0.85, 0.85, 1.85);
          d.position.z = -frac * length * 0.85;
          g.add(d);
        }
        g.scale.set(0.001, 0.001, 0.001);
        return g;
      }

      function createCarBase() {
        const group = new THREE.Group();
        const body = new THREE.Group();
        group.add(body);
        return {
          group, body,
          wheels: [], frontSteerPivots: [], rearSteerPivots: [],
          brakeDiscs: [], leftSignals: [], rightSignals: [],
          flames: [], steeringWheel: null,
          update: () => { }
        };
      }

      // --- 01. VALKYRIE APEX ---
      function buildCar01() {
        const apex = createCarBase();
        const ivory = makePaint(0xF4EFE6, 0.36, 0.12, 1.0);
        const coreGeo = createAngularExtrude([
          [-2.20, 0.22], [2.16, 0.19], [2.26, 0.34], [1.84, 0.54], [0.92, 0.68],
          [0.44, 1.04], [-0.42, 1.06], [-1.05, 0.84], [-2.12, 0.72], [-2.26, 0.46]
        ], 1.48, 0.035, 0.035);
        addMesh(apex.body, coreGeo, ivory);
        const fenderGeo = createAngularExtrude([
          [-2.04, 0.24], [2.00, 0.22], [2.12, 0.44], [1.56, 0.72], [0.76, 0.58],
          [-0.72, 0.58], [-1.32, 0.82], [-2.08, 0.72]
        ], 0.30, 0.025, 0.025);
        [-0.82, 0.82].forEach(x => addMesh(apex.body, fenderGeo, ivory, [x, 0, 0]));
        [-0.98, 0.98].forEach(x => {
          const s = x > 0 ? 1 : -1;
          addMesh(apex.body, new THREE.BoxGeometry(0.18, 0.024, 0.36), MAT.carbon, [x, 0.34, 1.98], [0.18, s * 0.22, s * -0.15]);
          addMesh(apex.body, new THREE.BoxGeometry(0.16, 0.024, 0.30), MAT.carbon, [x, 0.44, 1.84], [0.18, s * 0.22, s * -0.15]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(0.84, 0.06, 0.68), MAT.carbon, [0, 0.56, 1.42], [0.16, 0, 0]);
        addMesh(apex.body, new THREE.BoxGeometry(0.76, 0.04, 0.54), MAT.grille, [0, 0.58, 1.42], [0.16, 0, 0]);
        [-0.64, 0.64].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.08, 0.14, 1.45), MAT.carbon, [x, 0.90, -1.08], [-0.14, 0, 0]);
          addMesh(apex.body, new THREE.BoxGeometry(0.03, 0.32, 0.62), MAT.gold, [x * 1.54, 0.48, -0.35], [0, x > 0 ? 0.18 : -0.18, 0]);
        });
        createDetailedCockpit(apex, apex.body, { y: 0.54, z: 0.16, width: 1.06, cageColor: 0xd9a848, harnessColor: 0x1e2025 });
        const canopyGeo = createAngularExtrude([[-0.76, 0.78], [0.84, 0.68], [0.42, 1.06], [-0.40, 1.06]], 1.08, 0.02, 0.02);
        addMesh(apex.body, canopyGeo, MAT.glass, [0, 0.01, 0.14]);
        addAngularMirrors(apex, apex.body, ivory, 0.98, 0.74, 0.66);
        const v12Turbines = [];
        [-0.22, 0.22].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.18, 0.12, 0.86), MAT.gold, [x, 0.66, -1.16]);
          for (let k = 0; k < 6; k++) addMesh(apex.body, new THREE.CylinderGeometry(0.026, 0.032, 0.09, 8), MAT.titanium, [x, 0.74, -0.86 - k * 0.12]);
          v12Turbines.push(addMesh(apex.body, new THREE.TorusGeometry(0.11, 0.032, 8, 12), MAT.goldGlow, [x, 0.76, -1.52], [0, Math.PI / 2, 0]));
        });
        for (let i = -2.5; i <= 2.5; i++) addMesh(apex.body, new THREE.BoxGeometry(0.03, 0.24, 0.52), MAT.carbon, [i * 0.30, 0.26, -2.08]);
        addMesh(apex.body, new THREE.BoxGeometry(0.08, 0.12, 0.05), MAT.redGlow, [0, 0.32, -2.28]);
        [-0.74, 0.74].forEach(x => {
          const s = x > 0 ? 1 : -1;
          addMesh(apex.body, new THREE.BoxGeometry(0.32, 0.03, 0.12), MAT.headlight, [x, 0.52, 2.04], [0, -s * 0.28, 0]);
          addMesh(apex.body, new THREE.BoxGeometry(0.18, 0.03, 0.12), MAT.headlight, [x - s * 0.12, 0.56, 1.98], [0, s * 0.35, 0]);
          addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.45, 2.12], [0.24, 0.03, 0.04]);
          addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.58, -2.26], [0.26, 0.035, 0.04]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.76, 0.035, 0.06), MAT.taillight, [0, 0.66, -2.24]);
        const clamL = new THREE.Group(); clamL.position.set(0.44, 0.80, -1.16); apex.body.add(clamL);
        const clamR = new THREE.Group(); clamR.position.set(-0.44, 0.80, -1.16); apex.body.add(clamR);
        [clamL, clamR].forEach((cl, i) => {
          const s = i === 0 ? -1 : 1;
          addMesh(cl, new THREE.BoxGeometry(0.42, 0.05, 0.98), MAT.glass, [s * 0.18, 0.04, 0]);
          for (let k = 0; k < 4; k++) addMesh(cl, new THREE.BoxGeometry(0.34, 0.025, 0.08), MAT.carbon, [s * 0.18, 0.07, -0.32 + k * 0.22], [0.28, 0, 0]);
        });
        const sideL = addMesh(apex.body, new THREE.BoxGeometry(0.14, 0.24, 1.56), MAT.carbon, [0.96, 0.36, -0.05]);
        const sideR = addMesh(apex.body, new THREE.BoxGeometry(0.14, 0.24, 1.56), MAT.carbon, [-0.96, 0.36, -0.05]);
        const splitter = addMesh(apex.body, new THREE.BoxGeometry(2.04, 0.045, 0.54), MAT.carbon, [0, 0.18, 2.02]);
        const wingGroup = new THREE.Group(); wingGroup.position.set(0, 0.88, -2.02); apex.body.add(wingGroup);
        [-0.46, 0.46].forEach(x => addMesh(wingGroup, new THREE.BoxGeometry(0.04, 0.32, 0.16), MAT.carbon, [x, -0.08, 0.06], [0.22, 0, 0]));
        addMesh(wingGroup, new THREE.BoxGeometry(2.04, 0.04, 0.32), MAT.carbon, [0, 0.10, -0.04]);
        const drsFlap = addMesh(wingGroup, new THREE.BoxGeometry(2.04, 0.035, 0.16), MAT.gold, [0, 0.15, -0.22]);
        const heatRings = [];
        [-0.36, -0.14, 0.14, 0.36].forEach(x => {
          const hex = new THREE.CylinderGeometry(0.068, 0.075, 0.28, 6); hex.rotateX(Math.PI / 2);
          addMesh(apex.body, hex, MAT.titanium, [x, 0.50, -2.22]);
          const fl = createShockDiamondFlame(0x38bdf8, 1.65, 0.10, 4);
          fl.position.set(x, 0.50, -2.36);
          apex.body.add(fl); apex.flames.push(fl);
        });
        for (let i = 0; i < 3; i++) heatRings.push(addMesh(apex.body, new THREE.TorusGeometry(0.28 + i * 0.14, 0.015, 8, 24), MAT.goldGlow, [0, 0.50, -2.6 - i * 0.45], [0, 0, 0], [0.001, 0.001, 0.001], false));
        [
          { pos: [0.94, 0.35, 1.32], front: true, left: true },
          { pos: [-0.94, 0.35, 1.32], front: true, left: false },
          { pos: [0.98, 0.38, -1.26], front: false, left: true },
          { pos: [-0.98, 0.38, -1.26], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.35 : 0.38, width: ws.front ? 0.28 : 0.34, spokeCount: 5, style: 'yspoke', rimMat: MAT.gold, caliperColor: 0x1e2025, isLeft: ws.left, springColor: 0xd9a848 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
          else apex.rearSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          clamL.rotation.z = -m * 0.66;
          clamR.rotation.z = m * 0.66;
          sideL.position.x = 0.96 + m * 0.22;
          sideR.position.x = -0.96 - m * 0.22;
          splitter.position.z = 2.02 + m * 0.26;
          wingGroup.position.y = 0.88 + m * 0.34;
          drsFlap.rotation.x = m * 0.46;
          v12Turbines.forEach((tb, i) => {
            tb.position.y = 0.76 + m * 0.16;
            tb.rotation.x += (0.08 + m * 0.55) * (i === 0 ? 1 : -1);
          });
          heatRings.forEach((hr, i) => {
            const s = m > 0.2 ? m * (0.85 + Math.sin(t * 22 - i * 1.4) * 0.22) : 0.001;
            hr.scale.setScalar(s);
          });
          apex.body.position.y = -m * 0.08;
        };
        return apex;
      }

      // --- 02. KUROGANE X9 ---
      function buildCar02() {
        const apex = createCarBase();
        const obsidian = makePaint(0x161820, 0.52, 0.34, 0.35);
        const coreGeo = createAngularExtrude([
          [-2.22, 0.22], [2.18, 0.18], [2.28, 0.36], [1.72, 0.54], [0.84, 0.66],
          [0.32, 1.04], [-0.62, 1.04], [-1.45, 0.86], [-2.22, 0.74]
        ], 1.52, 0.025, 0.025);
        addMesh(apex.body, coreGeo, obsidian);
        addMesh(apex.body, new THREE.CylinderGeometry(0.11, 0.14, 0.10, 8), MAT.gunmetal, [0.28, 1.08, -0.15]);
        addMesh(apex.body, new THREE.CylinderGeometry(0.09, 0.09, 0.04, 8), MAT.cyanGlow, [0.28, 1.12, -0.15]);
        [-0.58, -0.48].forEach((x, idx) => addMesh(apex.body, new THREE.CylinderGeometry(0.008, 0.012, 0.52 + idx * 0.16, 6), MAT.gunmetal, [x, 1.15, -0.95], [-0.25, 0, 0]));
        [-0.96, 0.96].forEach(x => addMesh(apex.body, new THREE.BoxGeometry(0.12, 0.04, 2.35), MAT.cyanGlow, [x, 0.22, 0]));
        [-0.36, 0.36].forEach(x => {
          const cap = new THREE.CylinderGeometry(0.08, 0.08, 0.62, 10); cap.rotateX(Math.PI / 2);
          addMesh(apex.body, cap, MAT.cyanGlow, [x, 0.68, -1.68]);
          addMesh(apex.body, new THREE.BoxGeometry(0.05, 0.05, 0.52), MAT.gunmetal, [x * 1.45, 0.58, -1.72]);
        });
        createDetailedCockpit(apex, apex.body, { y: 0.54, z: 0.12, width: 1.12, cageColor: 0x06B6D4, harnessColor: 0xe879f9 });
        addMesh(apex.body, createAngularExtrude([[-0.68, 0.76], [0.84, 0.66], [0.30, 1.04], [-0.58, 1.04]], 1.14, 0.02, 0.02), MAT.glassCyan, [0, 0.01, 0.12]);
        addAngularMirrors(apex, apex.body, obsidian, 0.98, 0.74, 0.58);
        addMesh(apex.body, new THREE.BoxGeometry(1.78, 0.04, 0.08), MAT.cyanGlow, [0, 0.44, 2.24]);
        addMesh(apex.body, new THREE.BoxGeometry(1.86, 0.045, 0.08), MAT.magentaGlow, [0, 0.72, -2.24]);
        [-0.78, 0.78].forEach(x => {
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.36, 2.26], [0.24, 0.03, 0.04]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.64, -2.26], [0.24, 0.035, 0.04]);
        });
        const flankL = new THREE.Group(); flankL.position.set(0.92, 0.54, -0.05); apex.body.add(flankL);
        const flankR = new THREE.Group(); flankR.position.set(-0.92, 0.54, -0.05); apex.body.add(flankR);
        [flankL, flankR].forEach((fl, i) => {
          const s = i === 0 ? 1 : -1;
          addMesh(fl, new THREE.BoxGeometry(0.28, 0.38, 2.55), MAT.techArmor, [s * 0.08, 0, 0]);
          addMesh(fl, new THREE.BoxGeometry(0.54, 0.06, 0.18), MAT.magentaGlow, [-s * 0.16, 0.06, 0.65]);
          addMesh(fl, new THREE.BoxGeometry(0.54, 0.06, 0.18), MAT.magentaGlow, [-s * 0.16, 0.06, -0.65]);
          for (let k = 0; k < 5; k++) addMesh(fl, new THREE.BoxGeometry(0.16, 0.22, 0.14), MAT.cyanGlow, [-s * 0.10, 0, -0.8 + k * 0.4]);
        });
        const cyberWing = new THREE.Group(); cyberWing.position.set(0, 0.82, -1.96); apex.body.add(cyberWing);
        addMesh(cyberWing, new THREE.BoxGeometry(1.94, 0.04, 0.22), MAT.cyanGlow, [0, 0.24, 0]);
        addMesh(cyberWing, new THREE.BoxGeometry(1.72, 0.04, 0.18), MAT.magentaGlow, [0, 0.40, -0.14]);
        const diffL = addMesh(apex.body, new THREE.BoxGeometry(0.68, 0.22, 0.32), MAT.carbon, [0.42, 0.26, -2.18]);
        const diffR = addMesh(apex.body, new THREE.BoxGeometry(0.68, 0.22, 0.32), MAT.carbon, [-0.42, 0.26, -2.18]);
        const hexRings = [];
        for (let i = 0; i < 3; i++) hexRings.push(addMesh(apex.body, new THREE.TorusGeometry(0.35 + i * 0.18, 0.018, 6, 6), i % 2 === 0 ? MAT.cyanGlow : MAT.magentaGlow, [0, 0.46, -2.55 - i * 0.48], [0, 0, 0], [0.001, 0.001, 0.001], false));
        [-0.48, 0.48].forEach(x => {
          const fl = createShockDiamondFlame(0x22d3ee, 1.85, 0.15, 4);
          fl.position.set(x, 0.46, -2.28);
          apex.body.add(fl); apex.flames.push(fl);
        });
        [
          { pos: [0.96, 0.36, 1.30], front: true, left: true },
          { pos: [-0.96, 0.36, 1.30], front: true, left: false },
          { pos: [0.98, 0.39, -1.26], front: false, left: true },
          { pos: [-0.98, 0.39, -1.26], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.36 : 0.39, width: 0.30, spokeCount: 6, style: 'split', rimMat: MAT.matteBlack, caliperColor: 0xe879f9, accentRingColor: 0x06B6D4, isLeft: ws.left, springColor: 0x06B6D4 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          flankL.position.x = 0.92 + m * 0.36;
          flankR.position.x = -0.92 - m * 0.36;
          cyberWing.position.y = 0.82 + m * 0.42;
          cyberWing.scale.set(1, 0.1 + m * 0.9, 1);
          diffL.position.x = 0.42 + m * 0.24;
          diffR.position.x = -0.42 - m * 0.24;
          hexRings.forEach((hr, i) => {
            const s = m > 0.25 ? m * (0.85 + Math.sin(t * 25 - i * 1.5) * 0.25) : 0.001;
            hr.scale.setScalar(s);
            hr.rotation.z = t * (i % 2 === 0 ? 3 : -3);
          });
        };
        return apex;
      }

      // --- 03. STRATO-V MACH ---
      function buildCar03() {
        const apex = createCarBase();
        const silver = makePaint(0xD4DCE6, 0.90, 0.16, 0.9);
        const cobalt = makePaint(0x1D4ED8, 0.72, 0.16, 1.0);
        const orange = makePaint(0xF97316, 0.45, 0.22, 0.9);
        const fuseGeo = createAngularExtrude([
          [-2.25, 0.28], [2.15, 0.24], [2.42, 0.42], [1.45, 0.64], [0.55, 1.04],
          [-0.35, 1.04], [-1.35, 0.84], [-2.25, 0.76]
        ], 0.94, 0.03, 0.03);
        addMesh(apex.body, fuseGeo, silver);
        addMesh(apex.body, new THREE.BoxGeometry(0.06, 0.34, 1.75), orange, [0, 1.04, -1.25], [-0.14, 0, 0]);
        [-0.48, 0.48].forEach(x => addMesh(apex.body, new THREE.BoxGeometry(0.06, 0.06, 2.8), orange, [x, 0.66, -0.3]));
        [-0.84, 0.84].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.46, 0.42, 2.35), silver, [x, 0.48, -0.25]);
          addMesh(apex.body, new THREE.BoxGeometry(0.42, 0.36, 0.08), MAT.grille, [x, 0.48, 0.94]);
          addMesh(apex.body, new THREE.BoxGeometry(0.05, 0.36, 0.34), MAT.carbon, [x - (x > 0 ? 0.18 : -0.18), 0.48, 1.05]);
        });
        createDetailedCockpit(apex, apex.body, { y: 0.56, z: 0.28, width: 0.78, singleSeat: true, cageColor: 0x1D4ED8, harnessColor: 0xF97316 });
        addMesh(apex.body, createAngularExtrude([[-0.45, 0.76], [0.92, 0.68], [0.46, 1.06], [-0.32, 1.06]], 0.78, 0.02, 0.02), MAT.glass, [0, 0.01, 0.26]);
        addAngularMirrors(apex, apex.body, cobalt, 0.92, 0.72, 0.56);
        [-0.84, 0.84].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.32, 0.04, 0.08), MAT.headlight, [x, 0.64, 0.95]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.58, 0.98], [0.20, 0.03, 0.04]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.58, -1.46], [0.20, 0.03, 0.04]);
        });
        const noseGroup = new THREE.Group(); noseGroup.position.set(0, 0.44, 2.05); apex.body.add(noseGroup);
        const cone = new THREE.ConeGeometry(0.34, 0.96, 6); cone.rotateX(Math.PI / 2);
        addMesh(noseGroup, cone, cobalt, [0, 0, 0.42]);
        addMesh(noseGroup, new THREE.CylinderGeometry(0.01, 0.018, 0.42, 6), MAT.chrome, [0, 0, 1.05], [Math.PI / 2, 0, 0]);
        const compFan = new THREE.Group(); compFan.position.set(0, 0.44, 1.98); apex.body.add(compFan);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          addMesh(compFan, new THREE.BoxGeometry(0.03, 0.24, 0.04), MAT.cyanGlow, [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0], [0, 0, a]);
        }
        const wingL = new THREE.Group(); wingL.position.set(0.68, 0.52, -0.25); apex.body.add(wingL);
        const wingR = new THREE.Group(); wingR.position.set(-0.68, 0.52, -0.25); apex.body.add(wingR);
        addMesh(wingL, new THREE.BoxGeometry(1.18, 0.045, 0.58), cobalt, [0.54, 0, -0.15]);
        addMesh(wingR, new THREE.BoxGeometry(1.18, 0.045, 0.58), cobalt, [-0.54, 0, -0.15]);
        const tailL = new THREE.Group(); tailL.position.set(0.52, 0.72, -1.72); apex.body.add(tailL);
        const tailR = new THREE.Group(); tailR.position.set(-0.52, 0.72, -1.72); apex.body.add(tailR);
        addMesh(tailL, new THREE.BoxGeometry(0.05, 0.72, 0.88), cobalt, [0, 0.34, 0], [-0.30, 0, 0]);
        addMesh(tailR, new THREE.BoxGeometry(0.05, 0.72, 0.88), cobalt, [0, 0.34, 0], [-0.30, 0, 0]);
        const petals = [];
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const p = new THREE.Group();
          p.position.set(Math.cos(a) * 0.36, 0.52 + Math.sin(a) * 0.28, -2.18);
          p.rotation.z = a;
          addMesh(p, new THREE.BoxGeometry(0.14, 0.055, 0.42), MAT.gunmetal, [0, 0, -0.18]);
          apex.body.add(p); petals.push(p);
        }
        const jetFlame = createShockDiamondFlame(0x60a5fa, 2.4, 0.25, 6);
        jetFlame.position.set(0, 0.52, -2.35);
        apex.body.add(jetFlame); apex.flames.push(jetFlame);
        const machCone = addMesh(apex.body, new THREE.ConeGeometry(1.48, 1.58, 24, 1, true), new THREE.MeshBasicMaterial({
          color: 0xeef8ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
        }), [0, 0.56, -0.45], [-Math.PI / 2, 0, 0], [0.001, 0.001, 0.001], false);
        [
          { pos: [0.98, 0.35, 1.38], front: true, left: true },
          { pos: [-0.98, 0.35, 1.38], front: true, left: false },
          { pos: [1.02, 0.38, -1.26], front: false, left: true },
          { pos: [-1.02, 0.38, -1.26], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.35 : 0.38, width: 0.28, spokeCount: 8, style: 'turbofan', rimMat: MAT.titanium, caliperColor: 0x1D4ED8, isLeft: ws.left, springColor: 0xF97316 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m, turnAmt, driftDir) => {
          noseGroup.position.z = 2.05 + m * 0.48;
          compFan.rotation.z += 0.1 + m * 0.6;
          wingL.rotation.y = -0.95 + m * 0.72;
          wingR.rotation.y = 0.95 - m * 0.72;
          tailL.rotation.z = -0.78 + m * 0.52 + driftDir * 0.22;
          tailR.rotation.z = 0.78 - m * 0.52 + driftDir * 0.22;
          petals.forEach(p => { p.rotation.y = m * (0.34 + Math.sin(t * 24) * 0.05); });
          const mc = m > 0.38 ? (m - 0.38) / 0.62 : 0.001;
          machCone.scale.set(mc, mc, mc);
        };
        return apex;
      }

      // --- 04. KAZE SPEC-Z ---
      function buildCar04() {
        const apex = createCarBase();
        const purple = makePaint(0x3B1D6E, 0.78, 0.14, 1.0);
        const coreGeo = createAngularExtrude([
          [-2.10, 0.24], [2.06, 0.22], [2.16, 0.52], [1.84, 0.68], [0.84, 0.78],
          [0.44, 1.18], [-0.55, 1.20], [-1.32, 0.86], [-2.12, 0.74]
        ], 1.56, 0.03, 0.03);
        addMesh(apex.body, coreGeo, purple);
        [-0.92, 0.92].forEach(x => {
          const s = x > 0 ? 1 : -1;
          addMesh(apex.body, new THREE.BoxGeometry(0.24, 0.38, 0.94), purple, [x, 0.44, 1.26]);
          addMesh(apex.body, new THREE.BoxGeometry(0.26, 0.42, 1.02), purple, [x, 0.46, -1.24]);
          for (let k = -2; k <= 2; k++) {
            addMesh(apex.body, new THREE.BoxGeometry(0.02, 0.025, 0.025), MAT.chrome, [x + s * 0.125, 0.60, 1.26 + k * 0.16], [0, 0, 0], [1, 1, 1], false);
            addMesh(apex.body, new THREE.BoxGeometry(0.02, 0.025, 0.025), MAT.chrome, [x + s * 0.135, 0.63, -1.24 + k * 0.18], [0, 0, 0], [1, 1, 1], false);
          }
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.18, 0.28, 0.14), MAT.titanium, [0, 0.36, 2.08]);
        addMesh(apex.body, new THREE.BoxGeometry(1.10, 0.22, 0.16), MAT.grille, [0, 0.36, 2.09]);
        addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.12, 0.08), MAT.gold, [0.46, 0.26, 2.16], [0.22, -0.18, 0]);
        addMesh(apex.body, new THREE.BoxGeometry(2.04, 0.04, 0.32), MAT.carbon, [0, 0.19, 2.10]);
        [-0.48, 0.48].forEach(x => addMesh(apex.body, new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), MAT.chrome, [x, 0.30, 2.16], [0.25, 0, 0]));
        for (let k = 0; k < 5; k++) addMesh(apex.body, new THREE.BoxGeometry(1.16, 0.03, 0.10), MAT.carbon, [0, 1.14 - k * 0.06, -0.68 - k * 0.14], [0.35, 0, 0]);
        createDetailedCockpit(apex, apex.body, { y: 0.62, z: -0.08, width: 1.22, cageColor: 0x84cc16, harnessColor: 0x84cc16 });
        addMesh(apex.body, createAngularExtrude([[-1.04, 0.84], [0.64, 0.78], [0.38, 1.18], [-0.52, 1.18]], 1.24, 0.02, 0.02), MAT.glass, [0, 0.01, -0.05]);
        addAngularMirrors(apex, apex.body, MAT.carbon, 0.96, 0.84, 0.48);
        [-0.68, 0.68].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.36, 0.08, 0.08), MAT.headlight, [x, 0.58, 2.12]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 1.15, 0.50, 2.14], [0.16, 0.04, 0.05]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 1.12, 0.60, -2.14], [0.16, 0.04, 0.05]);
        });
        [-0.64, -0.42, 0.42, 0.64].forEach(x => {
          const tl = new THREE.CylinderGeometry(0.072, 0.072, 0.06, 14); tl.rotateX(Math.PI / 2);
          addMesh(apex.body, tl, MAT.taillight, [x, 0.64, -2.12]);
        });
        [-0.58, -0.40].forEach(x => {
          const p = new THREE.CylinderGeometry(0.056, 0.056, 0.48, 12); p.rotateX(Math.PI / 2);
          addMesh(apex.body, p, MAT.titanium, [x, 0.28, -2.22], [0.18, -0.24, 0]);
          const fl = createShockDiamondFlame(0x818cf8, 1.45, 0.11, 3);
          fl.position.set(x - 0.06, 0.30, -2.44);
          apex.body.add(fl); apex.flames.push(fl);
        });
        const hoodPivot = new THREE.Group(); hoodPivot.position.set(0, 0.78, 0.74); apex.body.add(hoodPivot);
        addMesh(hoodPivot, new THREE.BoxGeometry(1.18, 0.06, 1.16), MAT.carbon, [0, 0.02, 0.58]);
        const turboL = addMesh(apex.body, new THREE.TorusGeometry(0.13, 0.045, 8, 14), MAT.orangeGlow, [0.24, 0.72, 1.32], [0, Math.PI / 2, 0]);
        const turboR = addMesh(apex.body, new THREE.TorusGeometry(0.13, 0.045, 8, 14), MAT.orangeGlow, [-0.24, 0.72, 1.32], [0, Math.PI / 2, 0]);
        const gtWing = new THREE.Group(); gtWing.position.set(0, 1.18, -1.96); apex.body.add(gtWing);
        [-0.64, 0.64].forEach(x => addMesh(gtWing, new THREE.BoxGeometry(0.04, 0.54, 0.16), MAT.matteBlack, [x, -0.22, 0]));
        const gtBlade = addMesh(gtWing, new THREE.BoxGeometry(2.16, 0.045, 0.34), MAT.carbon, [0, 0.04, 0]);
        [-1.08, 1.08].forEach(x => addMesh(gtBlade, new THREE.BoxGeometry(0.04, 0.26, 0.44), purple, [x, 0, 0]));
        [
          { pos: [0.96, 0.35, 1.26], front: true, left: true },
          { pos: [-0.96, 0.35, 1.26], front: true, left: false },
          { pos: [0.98, 0.36, -1.24], front: false, left: true },
          { pos: [-0.98, 0.36, -1.24], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.35 : 0.36, width: 0.30, spokeCount: 6, style: 'yspoke', rimMat: MAT.gold, caliperColor: 0x84cc16, isLeft: ws.left, springColor: 0x84cc16 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          hoodPivot.rotation.x = -m * 0.48;
          turboL.rotation.x += 0.1 + m * 0.6;
          turboR.rotation.x -= 0.1 + m * 0.6;
          gtBlade.rotation.x = m * 0.30;
        };
        return apex;
      }

      // --- 05. FORMULA VOLT GP ---
      function buildCar05() {
        const apex = createCarBase();
        const crimson = makePaint(0xDC2626, 0.56, 0.14, 1.0);
        const monoGeo = createAngularExtrude([
          [-2.08, 0.18], [2.46, 0.16], [2.56, 0.28], [1.45, 0.52], [0.42, 0.64],
          [-0.25, 0.96], [-1.15, 0.92], [-2.08, 0.54]
        ], 0.54, 0.025, 0.025);
        addMesh(apex.body, monoGeo, crimson);
        addMesh(apex.body, new THREE.BoxGeometry(1.76, 0.04, 3.38), MAT.carbon, [0, 0.15, -0.25]);
        createDetailedCockpit(apex, apex.body, { y: 0.42, z: 0.18, width: 0.48, singleSeat: true, cageColor: 0x15171c, harnessColor: 0x38bdf8 });
        addMesh(apex.body, new THREE.BoxGeometry(0.05, 0.05, 0.54), MAT.titanium, [0, 0.72, 0.34], [0.22, 0, 0]);
        [-0.24, 0.24].forEach(x => addMesh(apex.body, new THREE.BoxGeometry(0.045, 0.045, 0.62), MAT.titanium, [x, 0.68, 0.08], [0, x > 0 ? -0.35 : 0.35, 0]));
        addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.04, 0.06), MAT.gold, [0, 1.06, -0.26]);
        addMesh(apex.body, new THREE.BoxGeometry(0.03, 0.36, 1.45), MAT.carbon, [0, 0.92, -1.22]);
        const fwGroup = new THREE.Group(); fwGroup.position.set(0, 0.17, 2.50); apex.body.add(fwGroup);
        addMesh(fwGroup, new THREE.BoxGeometry(2.06, 0.035, 0.44), MAT.carbon);
        const fwFlap = addMesh(fwGroup, new THREE.BoxGeometry(2.04, 0.03, 0.18), crimson, [0, 0.065, -0.14], [0.24, 0, 0]);
        [-1.03, 1.03].forEach(x => {
          addMesh(fwGroup, new THREE.BoxGeometry(0.04, 0.24, 0.48), crimson, [x, 0.10, 0]);
          addTurnSignal(apex, fwGroup, x > 0 ? 'left' : 'right', [x, 0.22, 0.16], [0.06, 0.04, 0.12]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 0.56, 0.88, -2.06], [0.06, 0.10, 0.05]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(0.08, 0.14, 0.05), MAT.redGlow, [0, 0.34, -2.12]);
        [-0.14, 0.14].forEach(x => {
          const fl = createShockDiamondFlame(0x38bdf8, 1.65, 0.09, 4);
          fl.position.set(x, 0.44, -2.18);
          apex.body.add(fl); apex.flames.push(fl);
        });
        const gillL = new THREE.Group(); gillL.position.set(0.62, 0.40, -0.35); apex.body.add(gillL);
        const gillR = new THREE.Group(); gillR.position.set(-0.62, 0.40, -0.35); apex.body.add(gillR);
        [gillL, gillR].forEach((sp, i) => {
          const s = i === 0 ? 1 : -1;
          addMesh(sp, new THREE.BoxGeometry(0.50, 0.30, 1.70), crimson);
          addMesh(sp, new THREE.BoxGeometry(0.16, 0.20, 1.25), MAT.cyanGlow, [-s * 0.18, 0.02, 0]);
          addMesh(sp, new THREE.BoxGeometry(0.14, 0.12, 0.85), MAT.goldGlow, [-s * 0.20, 0.02, 0]);
        });
        const rwGroup = new THREE.Group(); rwGroup.position.set(0, 0.94, -2.02); apex.body.add(rwGroup);
        [-0.58, 0.58].forEach(x => addMesh(rwGroup, new THREE.BoxGeometry(0.04, 0.62, 0.48), MAT.carbon, [x, -0.18, 0]));
        addMesh(rwGroup, new THREE.BoxGeometry(1.16, 0.04, 0.34), MAT.carbon, [0, -0.06, 0]);
        const drsFlap = addMesh(rwGroup, new THREE.BoxGeometry(1.16, 0.04, 0.22), crimson, [0, 0.08, -0.06], [0.45, 0, 0]);
        [
          { pos: [1.02, 0.36, 1.62], front: true, left: true },
          { pos: [-1.02, 0.36, 1.62], front: true, left: false },
          { pos: [1.05, 0.38, -1.45], front: false, left: true },
          { pos: [-1.05, 0.38, -1.45], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.36 : 0.38, width: ws.front ? 0.34 : 0.42, style: 'turbofan', rimMat: MAT.matteBlack, caliperColor: 0xd9a848, accentRingColor: 0x38bdf8, isLeft: ws.left, springColor: 0xd9a848 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          fwFlap.rotation.x = 0.24 - m * 0.22;
          drsFlap.rotation.x = 0.45 - m * 0.78;
          gillL.position.x = 0.62 + m * 0.24;
          gillR.position.x = -0.62 - m * 0.24;
        };
        return apex;
      }

      // --- 06. IRONCLAD BRAWLER ---
      function buildCar06() {
        const apex = createCarBase();
        const steel = makePaint(0x3B404A, 0.76, 0.28, 0.45);
        const hazard = makePaint(0xF59E0B, 0.42, 0.28, 0.75);
        const coreGeo = createAngularExtrude([
          [-2.20, 0.26], [2.18, 0.26], [2.26, 0.62], [2.04, 0.80], [0.76, 0.84],
          [0.44, 1.24], [-0.58, 1.24], [-1.58, 0.88], [-2.20, 0.82]
        ], 1.72, 0.025, 0.025);
        addMesh(apex.body, coreGeo, steel);
        addMesh(apex.body, new THREE.BoxGeometry(2.12, 0.16, 0.30), MAT.techArmor, [0, 0.28, 2.28]);
        [-0.78, 0.78].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.12, 0.42, 0.14), MAT.gunmetal, [x, 0.48, 2.34], [-0.18, 0, 0]);
          addMesh(apex.body, new THREE.TorusGeometry(0.055, 0.018, 6, 12), hazard, [x * 0.75, 0.26, 2.44]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.12, 0.08, 0.12), MAT.orangeGlow, [0, 1.30, 0.18]);
        createDetailedCockpit(apex, apex.body, { y: 0.68, z: -0.18, width: 1.28, cageColor: 0xF59E0B, harnessColor: 0xF97316 });
        addMesh(apex.body, createAngularExtrude([[-1.12, 0.88], [0.48, 0.82], [0.36, 1.22], [-0.54, 1.22]], 1.32, 0.02, 0.02), MAT.glass, [0, 0.01, -0.06]);
        addAngularMirrors(apex, apex.body, steel, 1.02, 0.86, 0.36);
        [-0.76, 0.76].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.36, 0.10, 0.08), MAT.headlight, [x, 0.62, 2.26]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.48, 2.28], [0.22, 0.04, 0.05]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.56, -2.24], [0.24, 0.05, 0.05]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.84, 0.10, 0.08), MAT.taillight, [0, 0.66, -2.22]);
        [-1.04, 1.04].forEach(x => {
          [-0.22, -0.50].forEach(z => {
            const p = new THREE.CylinderGeometry(0.055, 0.055, 0.24, 10); p.rotateZ(Math.PI / 2);
            addMesh(apex.body, p, MAT.chrome, [x, 0.28, z]);
            const fl = createShockDiamondFlame(0xff5500, 0.90, 0.08, 2);
            fl.position.set(x + (x > 0 ? 0.12 : -0.12), 0.28, z);
            fl.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
            apex.body.add(fl); apex.flames.push(fl);
          });
        });
        const blower = new THREE.Group(); blower.position.set(0, 0.96, 1.24); apex.body.add(blower);
        addMesh(blower, new THREE.BoxGeometry(0.58, 0.36, 0.74), MAT.chrome);
        const pulley = addMesh(blower, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), MAT.gunmetal, [0, -0.02, 0.40], [Math.PI / 2, 0, 0]);
        const valves = [];
        [-0.18, 0, 0.18].forEach(x => valves.push(addMesh(blower, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12), MAT.redGlow, [x, 0.12, 0.38], [Math.PI / 2, 0, 0])));
        const podL = new THREE.Group(); podL.position.set(0.92, 0.56, -1.55); apex.body.add(podL);
        const podR = new THREE.Group(); podR.position.set(-0.92, 0.56, -1.55); apex.body.add(podR);
        [podL, podR].forEach(pd => {
          const c = new THREE.CylinderGeometry(0.14, 0.16, 0.72, 10); c.rotateX(Math.PI / 2);
          addMesh(pd, c, MAT.techArmor);
          const fl = createShockDiamondFlame(0xff4500, 1.95, 0.17, 4);
          fl.position.set(0, 0, -0.40);
          pd.add(fl); apex.flames.push(fl);
        });
        const wheelieBar = new THREE.Group(); wheelieBar.position.set(0, 0.28, -2.18); apex.body.add(wheelieBar);
        [-0.38, 0.38].forEach(x => addMesh(wheelieBar, new THREE.BoxGeometry(0.05, 0.05, 0.92), MAT.gunmetal, [x, -0.08, -0.46]));
        addMesh(wheelieBar, new THREE.CylinderGeometry(0.08, 0.08, 0.10, 12), MAT.tire, [0, -0.14, -0.88], [0, 0, Math.PI / 2]);
        [
          { pos: [0.98, 0.36, 1.36], front: true, left: true },
          { pos: [-0.98, 0.36, 1.36], front: true, left: false },
          { pos: [1.02, 0.43, -1.28], front: false, left: true },
          { pos: [-1.02, 0.43, -1.28], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.front ? 0.36 : 0.43, width: ws.front ? 0.28 : 0.42, spokeCount: 5, style: 'split', rimMat: MAT.chrome, caliperColor: 0xF97316, isLeft: ws.left, springColor: 0xF59E0B });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          pulley.rotation.z += 0.15 + m * 0.7;
          valves.forEach(v => { v.rotation.x = Math.PI / 2 + m * 1.35; });
          podL.position.x = 0.92 + m * 0.32;
          podR.position.x = -0.92 - m * 0.32;
          wheelieBar.rotation.x = -0.68 + m * 0.68;
        };
        return apex;
      }

      // --- 07. ZEPHYR H7 ---
      function buildCar07() {
        const apex = createCarBase();
        const ceramic = makePaint(0xF8FAFC, 0.26, 0.10, 1.0);
        const coreGeo = createAngularExtrude([
          [-2.14, 0.30], [2.18, 0.26], [2.34, 0.42], [1.55, 0.62], [0.42, 1.04],
          [-0.45, 1.04], [-1.42, 0.80], [-2.14, 0.58]
        ], 1.44, 0.03, 0.03);
        addMesh(apex.body, coreGeo, ceramic);
        createDetailedCockpit(apex, apex.body, { y: 0.56, z: 0.14, width: 1.02, cageColor: 0x06B6D4, harnessColor: 0x22d3ee });
        addMesh(apex.body, createAngularExtrude([[-0.76, 0.76], [0.94, 0.66], [0.40, 1.05], [-0.42, 1.05]], 1.08, 0.02, 0.02), MAT.glassCyan, [0, 0.01, 0.14]);
        [-0.78, 0.78].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.05, 0.05, 2.45), MAT.cyanGlow, [x, 0.46, 0]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 0.85, 0.40, 2.28], [0.22, 0.03, 0.05]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 0.85, 0.52, -2.16], [0.22, 0.03, 0.05]);
        });
        const crystalL = new THREE.Group(); crystalL.position.set(0.36, 0.92, -1.15); apex.body.add(crystalL);
        const crystalR = new THREE.Group(); crystalR.position.set(-0.36, 0.92, -1.15); apex.body.add(crystalR);
        addMesh(crystalL, new THREE.BoxGeometry(0.38, 0.06, 0.98), ceramic, [-0.16, 0, 0]);
        addMesh(crystalR, new THREE.BoxGeometry(0.38, 0.06, 0.98), ceramic, [0.16, 0, 0]);
        const gyro1 = addMesh(apex.body, new THREE.TorusGeometry(0.24, 0.024, 8, 20), MAT.cyanGlow, [0, 0.84, -1.15]);
        const gyro2 = addMesh(apex.body, new THREE.TorusGeometry(0.16, 0.024, 8, 20), MAT.headlight, [0, 0.84, -1.15]);
        [-0.44, 0.44].forEach(x => {
          const fl = createShockDiamondFlame(0x22d3ee, 1.85, 0.16, 5);
          fl.position.set(x, 0.48, -2.18);
          apex.body.add(fl); apex.flames.push(fl);
        });
        const floorRing = addMesh(apex.group, new THREE.RingGeometry(1.18, 1.42, 36), new THREE.MeshBasicMaterial({
          color: 0x22d3ee, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
        }), [0, 0.18, 0], [-Math.PI / 2, 0, 0], [1, 1, 1], false);
        const wheelArms = [];
        [
          { pos: [1.02, 0.36, 1.36], front: true, left: true },
          { pos: [-1.02, 0.36, 1.36], front: true, left: false },
          { pos: [1.04, 0.36, -1.30], front: false, left: true },
          { pos: [-1.04, 0.36, -1.30], front: false, left: false }
        ].forEach(ws => {
          const arm = new THREE.Group(); arm.position.set(...ws.pos); apex.body.add(arm);
          const w = createDetailedWheelAssembly({ radius: 0.36, width: 0.26, style: 'turbofan', rimMat: MAT.titanium, caliperColor: 0x06B6D4, accentRingColor: 0x22d3ee, isLeft: ws.left, showSuspension: false });
          arm.add(w.assembly);
          wheelArms.push({ arm, w, baseX: ws.pos[0], left: ws.left });
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m, turnAmt, driftDir) => {
          apex.body.position.y = m * (0.64 + Math.sin(t * 4.5) * 0.06) + (driftDir !== 0 ? 0.28 : 0);
          wheelArms.forEach(wa => {
            const s = wa.left ? 1 : -1;
            wa.arm.position.x = wa.baseX + s * m * 0.26;
            wa.w.pivot.rotation.z = m * (s * Math.PI / 2);
          });
          crystalL.rotation.z = -m * 0.78;
          crystalR.rotation.z = m * 0.78;
          gyro1.position.y = 0.84 + m * 0.32; gyro1.rotation.x += 0.08 + m * 0.35; gyro1.rotation.y += 0.06 + m * 0.28;
          gyro2.position.y = 0.84 + m * 0.32; gyro2.rotation.y -= 0.1 + m * 0.45;
          floorRing.material.opacity = m * (0.55 + Math.sin(t * 14) * 0.2);
          floorRing.scale.setScalar(0.85 + m * (0.35 + Math.sin(t * 8) * 0.08));
        };
        return apex;
      }

      // --- 08. GRAVEL FANG B ---
      function buildCar08() {
        const apex = createCarBase();
        const white = makePaint(0xF8FAFC, 0.22, 0.16, 0.95);
        const red = makePaint(0xDC2626, 0.45, 0.18, 0.9);
        const blue = makePaint(0x1D4ED8, 0.45, 0.18, 0.9);
        const coreGeo = createAngularExtrude([
          [-2.00, 0.28], [2.00, 0.28], [2.08, 0.56], [1.86, 0.80], [0.84, 0.84],
          [0.46, 1.34], [-1.26, 1.34], [-1.92, 0.88], [-2.06, 0.62]
        ], 1.58, 0.025, 0.025);
        addMesh(apex.body, coreGeo, white);
        addMesh(apex.body, new THREE.BoxGeometry(1.82, 0.08, 3.92), red, [0, 0.48, 0]);
        addMesh(apex.body, new THREE.BoxGeometry(1.84, 0.05, 3.92), blue, [0, 0.41, 0]);
        [-0.96, 0.96].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.44, 0.96), white, [x, 0.48, 1.18]);
          addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.44, 0.98), white, [x, 0.48, -1.16]);
          addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.24, 0.03), red, [x, 0.22, 0.72]);
          addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.24, 0.03), red, [x, 0.22, -1.66]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.36, 0.06, 0.56), MAT.titanium, [0, 0.24, 1.98], [-0.32, 0, 0]);
        [-0.42, 0.42].forEach(x => addMesh(apex.body, new THREE.TorusGeometry(0.05, 0.016, 6, 12), red, [x, 0.34, 2.12]));
        const spotBeams = [];
        [-0.42, -0.14, 0.14, 0.42].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.22, 0.20, 0.16), MAT.carbon, [x, 0.84, 1.92]);
          const lens = new THREE.CylinderGeometry(0.085, 0.085, 0.06, 14); lens.rotateX(Math.PI / 2);
          addMesh(apex.body, lens, MAT.headlight, [x, 0.84, 1.99]);
          const beam = addMesh(apex.body, new THREE.ConeGeometry(0.45, 2.8, 12, 1, true), new THREE.MeshBasicMaterial({
            color: 0xfff8dc, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          }), [x, 0.80, 3.38], [-Math.PI / 2, 0, 0], [1, 1, 1], false);
          spotBeams.push(beam);
        });
        const wing = new THREE.Group(); wing.position.set(0, 1.38, -1.86); apex.body.add(wing);
        [-0.84, 0, 0.84].forEach(x => addMesh(wing, new THREE.BoxGeometry(0.05, 0.46, 0.48), white, [x, 0, 0]));
        addMesh(wing, new THREE.BoxGeometry(1.74, 0.045, 0.42), MAT.carbon, [0, 0.18, 0]);
        addMesh(wing, new THREE.BoxGeometry(1.74, 0.04, 0.32), red, [0, -0.06, 0.04]);
        createDetailedCockpit(apex, apex.body, { y: 0.72, z: -0.14, width: 1.26, cageColor: 0xDC2626, harnessColor: 0x1D4ED8 });
        addMesh(apex.body, createAngularExtrude([[-1.18, 0.88], [0.76, 0.84], [0.42, 1.30], [-1.18, 1.30]], 1.28, 0.02, 0.02), MAT.glass, [0, 0.01, 0]);
        addAngularMirrors(apex, apex.body, red, 0.96, 0.92, 0.52);
        [-0.76, 0.76].forEach(x => {
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.62, 2.08], [0.18, 0.05, 0.05]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.66, -2.06], [0.18, 0.05, 0.05]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.66, 0.10, 0.08), MAT.taillight, [0, 0.74, -2.04]);
        const scoopL = addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.10, 0.42), MAT.carbon, [0.30, 1.36, -0.15]);
        const scoopR = addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.10, 0.42), MAT.carbon, [-0.30, 1.36, -0.15]);
        const rallyFlame = createShockDiamondFlame(0xf97316, 1.55, 0.14, 4);
        rallyFlame.position.set(-0.54, 0.34, -2.14);
        apex.body.add(rallyFlame); apex.flames.push(rallyFlame);
        [
          { pos: [0.98, 0.38, 1.18], front: true, left: true },
          { pos: [-0.98, 0.38, 1.18], front: true, left: false },
          { pos: [0.98, 0.38, -1.16], front: false, left: true },
          { pos: [-0.98, 0.38, -1.16], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: 0.38, width: 0.30, style: 'turbofan', rimMat: white, caliperColor: 0xDC2626, isLeft: ws.left, springColor: 0xDC2626 });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m, turnAmt, driftDir) => {
          scoopL.rotation.x = -m * 0.42;
          scoopR.rotation.x = -m * 0.42;
          spotBeams.forEach(b => { b.material.opacity = 0.08 + m * 0.22; });
          apex.body.position.y = -m * 0.10 + (driftDir !== 0 ? Math.abs(Math.sin(t * 14)) * 0.09 : 0);
        };
        return apex;
      }

      // --- 09. SOLARIS LUMIÈRE ---
      function buildCar09() {
        const apex = createCarBase();
        const obsidian = makePaint(0x14161D, 0.72, 0.12, 1.0);
        const coreGeo = createAngularExtrude([
          [-2.34, 0.28], [2.34, 0.24], [2.46, 0.44], [1.65, 0.68], [0.42, 1.10],
          [-0.52, 1.12], [-1.52, 0.86], [-2.34, 0.62]
        ], 1.62, 0.03, 0.03);
        addMesh(apex.body, coreGeo, obsidian);
        [-0.86, 0.86].forEach(x => addMesh(apex.body, new THREE.BoxGeometry(0.04, 0.04, 3.85), MAT.roseGold, [x, 0.56, 0]));
        for (let i = -3; i <= 3; i++) addMesh(apex.body, new THREE.BoxGeometry(0.025, 0.24, 0.04), MAT.goldGlow, [i * 0.18, 0.38, 2.40], [0, 0, i % 2 === 0 ? 0.35 : -0.35]);
        createDetailedCockpit(apex, apex.body, { y: 0.60, z: -0.14, width: 1.24, cageColor: 0xe5a98a, harnessColor: 0xd9a848 });
        addMesh(apex.body, createAngularExtrude([[-1.12, 0.82], [0.68, 0.78], [0.36, 1.12], [-0.48, 1.12]], 1.26, 0.02, 0.02), MAT.glass, [0, 0.01, -0.12]);
        addAngularMirrors(apex, apex.body, MAT.roseGold, 0.98, 0.78, 0.42);
        addMesh(apex.body, new THREE.BoxGeometry(1.88, 0.035, 0.06), MAT.headlight, [0, 0.52, 2.42]);
        addMesh(apex.body, new THREE.BoxGeometry(1.82, 0.035, 0.06), MAT.goldGlow, [0, 0.60, -2.36]);
        [-0.78, 0.78].forEach(x => {
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.44, 2.44], [0.22, 0.03, 0.04]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.52, -2.38], [0.22, 0.03, 0.04]);
        });
        const lotusGroup = new THREE.Group(); lotusGroup.position.set(0, 0.74, -1.78); apex.body.add(lotusGroup);
        const petals = [];
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const pPivot = new THREE.Group(); pPivot.rotation.y = a;
          addMesh(pPivot, new THREE.BoxGeometry(0.24, 0.04, 0.82), MAT.roseGold, [0, 0, 0.38]);
          lotusGroup.add(pPivot); petals.push(pPivot);
        }
        const sunCore = addMesh(lotusGroup, new THREE.OctahedronGeometry(0.24, 1), MAT.goldGlow, [0, 0.05, 0]);
        const ring1 = addMesh(lotusGroup, new THREE.TorusGeometry(0.44, 0.02, 8, 24), MAT.goldGlow, [0, 0.25, 0], [Math.PI / 2, 0, 0]);
        const ring2 = addMesh(lotusGroup, new THREE.TorusGeometry(0.34, 0.018, 8, 24), MAT.roseGold, [0, 0.25, 0], [0, Math.PI / 2, 0]);
        const gtFlame = createShockDiamondFlame(0xfde047, 1.65, 0.16, 4);
        gtFlame.position.set(0, 0.44, -2.42);
        apex.body.add(gtFlame); apex.flames.push(gtFlame);
        [
          { pos: [0.96, 0.37, 1.56], front: true, left: true },
          { pos: [-0.96, 0.37, 1.56], front: true, left: false },
          { pos: [0.96, 0.37, -1.48], front: false, left: true },
          { pos: [-0.96, 0.37, -1.48], front: false, left: false }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: 0.37, width: 0.28, spokeCount: 6, style: 'yspoke', rimMat: MAT.roseGold, caliperColor: 0xd9a848, isLeft: ws.left, springColor: 0xe5a98a });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.front) apex.frontSteerPivots.push(w.pivot);
          else apex.rearSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          petals.forEach(p => { p.rotation.x = -0.15 - m * 0.78; });
          sunCore.position.y = 0.05 + m * 0.60; sunCore.rotation.y += 0.08 + m * 0.28; sunCore.scale.setScalar(0.2 + m * 1.05);
          ring1.position.y = 0.05 + m * 0.60; ring1.rotation.x = Math.PI / 2 + Math.sin(t * 3) * 0.4; ring1.scale.setScalar(0.01 + m * 1.15);
          ring2.position.y = 0.05 + m * 0.60; ring2.rotation.y += 0.12 + m * 0.3; ring2.scale.setScalar(0.01 + m * 1.15);
        };
        return apex;
      }

      // --- 10. TITAN MANTIS 6X ---
      function buildCar10() {
        const apex = createCarBase();
        const titanium = makePaint(0x4E5560, 0.68, 0.32, 0.45);
        const orange = makePaint(0xEA580C, 0.55, 0.22, 0.85);
        const coreGeo = createAngularExtrude([
          [-2.36, 0.34], [2.30, 0.34], [2.42, 0.64], [1.98, 0.84], [0.76, 0.94],
          [0.24, 1.32], [-1.18, 1.24], [-2.36, 0.88]
        ], 1.36, 0.025, 0.025);
        addMesh(apex.body, coreGeo, titanium);
        [-0.72, 0.72].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.06, 0.06, 3.85), MAT.gunmetal, [x, 1.22, -0.35]);
          addMesh(apex.body, new THREE.BoxGeometry(0.06, 0.52, 0.06), MAT.gunmetal, [x, 0.98, 0.72], [-0.35, 0, 0]);
          addMesh(apex.body, new THREE.BoxGeometry(0.06, 0.48, 0.06), MAT.gunmetal, [x, 0.98, -2.18], [0.22, 0, 0]);
        });
        addMesh(apex.body, new THREE.BoxGeometry(1.68, 0.18, 0.28), MAT.techArmor, [0, 0.42, 2.42]);
        addMesh(apex.body, new THREE.BoxGeometry(0.96, 0.08, 0.12), MAT.headlight, [0, 1.36, 0.32]);
        createDetailedCockpit(apex, apex.body, { y: 0.68, z: 0.16, width: 0.98, singleSeat: true, cageColor: 0xEA580C, harnessColor: 0xF59E0B });
        addMesh(apex.body, new THREE.BoxGeometry(1.06, 0.42, 1.38), MAT.glass, [0, 1.00, 0.18], [0.10, 0, 0]);
        addAngularMirrors(apex, apex.body, orange, 0.88, 0.98, 0.62);
        [-0.58, 0.58].forEach(x => {
          addMesh(apex.body, new THREE.BoxGeometry(0.28, 0.08, 0.08), MAT.headlight, [x, 0.68, 2.38]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.56, 2.40], [0.20, 0.05, 0.05]);
          addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x, 0.62, -2.40], [0.20, 0.05, 0.05]);
        });
        const hatchL = new THREE.Group(); hatchL.position.set(0.56, 1.08, -1.28); apex.body.add(hatchL);
        const hatchR = new THREE.Group(); hatchR.position.set(-0.56, 1.08, -1.28); apex.body.add(hatchR);
        addMesh(hatchL, new THREE.BoxGeometry(0.56, 0.10, 1.56), MAT.techArmor, [-0.22, 0, 0]);
        addMesh(hatchR, new THREE.BoxGeometry(0.56, 0.10, 1.56), MAT.techArmor, [0.22, 0, 0]);
        const rocketGroup = new THREE.Group(); rocketGroup.position.set(0, 0.98, -1.96); apex.body.add(rocketGroup);
        [-0.44, 0.44].forEach(x => {
          const pod = new THREE.CylinderGeometry(0.18, 0.22, 0.88, 12); pod.rotateX(Math.PI / 2);
          addMesh(rocketGroup, pod, MAT.gunmetal, [x, 0, 0]);
          const fl = createShockDiamondFlame(0xf59e0b, 2.15, 0.20, 5);
          fl.position.set(x, 0, -0.48);
          rocketGroup.add(fl); apex.flames.push(fl);
        });
        [
          { pos: [0.98, 0.38, 1.66], r: 0.38, w: 0.32, left: true, role: 'front' },
          { pos: [-0.98, 0.38, 1.66], r: 0.38, w: 0.32, left: false, role: 'front' },
          { pos: [1.02, 0.42, -0.18], r: 0.42, w: 0.36, left: true, role: 'mid' },
          { pos: [-1.02, 0.42, -0.18], r: 0.42, w: 0.36, left: false, role: 'mid' },
          { pos: [1.06, 0.46, -1.64], r: 0.46, w: 0.42, left: true, role: 'rear' },
          { pos: [-1.06, 0.46, -1.64], r: 0.46, w: 0.42, left: false, role: 'rear' }
        ].forEach(ws => {
          const w = createDetailedWheelAssembly({ radius: ws.r, width: ws.w, spokeCount: 6, style: 'split', rimMat: MAT.gunmetal, caliperColor: 0xEA580C, isLeft: ws.left, springColor: 0xEA580C });
          w.assembly.position.set(...ws.pos);
          apex.group.add(w.assembly);
          apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
          if (ws.role === 'front') apex.frontSteerPivots.push(w.pivot);
          if (ws.role === 'rear') apex.rearSteerPivots.push(w.pivot);
        });
        apex.update = (dt, t, st, m) => {
          hatchL.rotation.z = -m * 0.92;
          hatchR.rotation.z = m * 0.92;
          rocketGroup.position.z = -1.96 - m * 0.46;
          rocketGroup.position.y = 0.98 + m * 0.16;
          apex.body.position.y = -m * 0.09;
        };
        return apex;
      }

      const APEX_CAR_BUILDERS = [
        buildCar01, buildCar02, buildCar03, buildCar04, buildCar05,
        buildCar06, buildCar07, buildCar08, buildCar09, buildCar10
      ];

      // Container attached to physics transform
      const carGroup = new THREE.Group();
      const carBodyPivot = new THREE.Group();
      carGroup.add(carBodyPivot);

      const carModelRoot = new THREE.Group();
      carModelRoot.scale.setScalar(APEX_CAR_SCALE);
      carBodyPivot.add(carModelRoot);

      // Active Night Headlights SpotLight
      const headSpot = new THREE.SpotLight(0xFFF6D6, 3.8, 125, Math.PI / 4.2, 0.52, 1.05);
      headSpot.position.set(0, 1.18, 2.8);
      const headTarget = new THREE.Object3D();
      headTarget.position.set(0, 0.1, 30);
      carBodyPivot.add(headSpot, headTarget);
      headSpot.target = headTarget;

      let selectedCarIdx = 0;
      let currentApexCar = null;
      let apexRawMorph = 0;
      const apexCarCache = [];

      function applyCarAudioProfile() {
        if (!audio.ready) return;
        const meta = APEX_CAR_META[selectedCarIdx];
        audio.engOsc1.type = meta.audio.type;
        audio.engOsc2.type = meta.audio.type === 'sine' ? 'triangle' : 'sawtooth';
      }

      function selectCar(idx, announce = true) {
        selectedCarIdx = ((idx % APEX_CAR_BUILDERS.length) + APEX_CAR_BUILDERS.length) % APEX_CAR_BUILDERS.length;
        if (currentApexCar) {
          carModelRoot.remove(currentApexCar.group);
        }
        if (!apexCarCache[selectedCarIdx]) {
          apexCarCache[selectedCarIdx] = APEX_CAR_BUILDERS[selectedCarIdx]();
        }
        currentApexCar = apexCarCache[selectedCarIdx];
        carModelRoot.add(currentApexCar.group);
        apexRawMorph = 0;
        currentApexCar.body.position.set(0, 0, 0);
        currentApexCar.body.rotation.set(0, 0, 0);
        currentApexCar.flames.forEach(fl => fl.scale.set(0.001, 0.001, 0.001));

        applyCarAudioProfile();

        if (announce) {
          const m = APEX_CAR_META[selectedCarIdx];
          showToast(`${m.num} ${m.name} 선택!`);
          if (state.mode === 'drive') showBanner(`${m.num} · ${m.name}`);
        }
      }

      carGroup.visible = false;
      scene.add(carGroup);

      /* =========================================================
         5. WORLD SCENERY (MOUNTAINS, LAKE, FIREFLIES, PIT GARAGE)
         ========================================================= */
      let hillMat = new THREE.MeshStandardMaterial({ color: 0x1B2635, roughness: 0.92 });
      let mountainMat = new THREE.MeshStandardMaterial({ color: 0x141D2B, roughness: 0.95 });
      let lakeMat = new THREE.MeshStandardMaterial({ color: 0x143252, roughness: 0.14, metalness: 0.35 });
      let fireflyPoints = null;

      function buildWorldScenery() {
        clearGroup(sceneryGroup);
        fireflyPoints = null;
        const isCity = state.track.themeType === 'city';

        // 1) Outer Mountain / Skyline Ring (InstancedMesh: 34 cones -> 2 draw calls)
        const hillCount = 34;
        const hillGeo = new THREE.ConeGeometry(1, 1, 7);
        const evenCount = Math.ceil(hillCount / 2);
        const oddCount = Math.floor(hillCount / 2);
        const hillInstEven = new THREE.InstancedMesh(hillGeo, hillMat, evenCount);
        const hillInstOdd = new THREE.InstancedMesh(hillGeo, mountainMat, oddCount);
        hillInstEven.userData.sharedGeo = false;
        hillInstOdd.userData.sharedGeo = true;
        const _hDummy = new THREE.Object3D();
        let eIdx = 0, oIdx = 0;
        for (let i = 0; i < hillCount; i++) {
          const ang = (i / hillCount) * Math.PI * 2 + (i % 3) * 0.05;
          const dist = 1050 + (i % 4) * 180;
          const radius = 150 + (i % 5) * 48;
          const height = 80 + ((i * 29) % 150);
          _hDummy.position.set(Math.cos(ang) * dist, height * 0.42, Math.sin(ang) * dist);
          _hDummy.rotation.set(0, i * 1.1, 0);
          _hDummy.scale.set(radius, height, radius);
          _hDummy.updateMatrix();
          if (i % 2 === 0) hillInstEven.setMatrixAt(eIdx++, _hDummy.matrix);
          else hillInstOdd.setMatrixAt(oIdx++, _hDummy.matrix);
        }
        hillInstEven.instanceMatrix.needsUpdate = true;
        hillInstOdd.instanceMatrix.needsUpdate = true;
        hillInstEven.frustumCulled = false;
        hillInstOdd.frustumCulled = false;
        sceneryGroup.add(hillInstEven, hillInstOdd);

        // 2) Countryside Moonlit Lake & Floating Fireflies
        if (!isCity) {
          const lakeCandidates = [
            { x: 0, z: 0, rx: 110, rz: 74 },
            { x: -640, z: -460, rx: 130, rz: 90 },
            { x: 640, z: 450, rx: 118, rz: 82 }
          ];
          lakeCandidates.forEach(lc => {
            if (!isPointNearAnyRoad(lc.x, lc.z, Math.max(lc.rx, lc.rz) * 0.65)) {
              const lake = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.32, 24), lakeMat);
              lake.scale.set(lc.rx, 1, lc.rz);
              lake.position.set(lc.x, 0.02, lc.z);
              sceneryGroup.add(lake);
            }
          });

          // Glowing floating fireflies
          const ffCount = isMobileDevice ? 90 : 240;
          const ffPos = new Float32Array(ffCount * 3);
          for (let i = 0; i < ffCount; i++) {
            ffPos[i * 3] = (Math.random() - 0.5) * 1250;
            ffPos[i * 3 + 1] = 2.5 + Math.random() * 26;
            ffPos[i * 3 + 2] = (Math.random() - 0.5) * 1250;
          }
          const ffGeo = new THREE.BufferGeometry();
          ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
          const ffMat = new THREE.PointsMaterial({
            color: 0xE9FF70,
            size: 3.4,
            transparent: true,
            opacity: 0.85
          });
          fireflyPoints = new THREE.Points(ffGeo, ffMat);
          sceneryGroup.add(fireflyPoints);
        }

        // 3) Pit-Lane Garage near Start/Finish Arch
        if (state.samples.length > 0) {
          const st = getSampleAtU(state.track.startU);
          const yaw = Math.atan2(st.tan.x, st.tan.z);
          const halfW = state.track.width * 0.5;
          const pitPos = st.pos.clone().addScaledVector(st.right, -(halfW + 17));
          if (!isPointNearAnyRoad(pitPos.x, pitPos.z, 10)) {
            const pitGrp = new THREE.Group();
            pitGrp.position.set(pitPos.x, 0, pitPos.z);
            pitGrp.rotation.y = yaw;

            const wallMat = new THREE.MeshStandardMaterial({ color: isCity ? 0x262B38 : 0x5A4332, roughness: 0.65 });
            const roofMat = new THREE.MeshStandardMaterial({
              color: isCity ? 0x00F5D4 : 0xFFB703,
              emissive: isCity ? 0x00B4D8 : 0xE07A00,
              emissiveIntensity: 0.45
            });
            const doorMat = new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.7 });

            const body = new THREE.Mesh(new THREE.BoxGeometry(12, 7.5, 42), wallMat);
            body.position.y = 3.75;
            body.castShadow = true;
            const roofB = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 44), roofMat);
            roofB.position.y = 8.1;
            pitGrp.add(body, roofB);

            for (let b = -1.5; b <= 1.5; b += 1) {
              const bay = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.6, 6.8), doorMat);
              bay.position.set(6.05, 2.3, b * 9.5);
              pitGrp.add(bay);
            }
            sceneryGroup.add(pitGrp);
          }
        }
      }

      /* =========================================================
         6. TRACK GEOMETRY (SEALED GUARDRAILS)
         ========================================================= */
      let trackSurfaceMesh = null;

      const SHARED_MAT_SET = new Set();
      function registerSharedMats(obj) {
        Object.values(obj).forEach(v => {
          if (!v) return;
          if (Array.isArray(v)) v.forEach(m => { if (m && m.isMaterial) SHARED_MAT_SET.add(m); });
          else if (v.isMaterial) SHARED_MAT_SET.add(v);
        });
      }

      function disposeObjectTree(root) {
        root.traverse(obj => {
          if (obj.geometry && !(obj.userData && obj.userData.sharedGeo)) {
            obj.geometry.dispose();
          }
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach(mat => {
              if (mat && !SHARED_MAT_SET.has(mat)) {
                mat.dispose();
              }
            });
          }
        });
      }

      function clearGroup(grp) {
        while (grp.children.length > 0) {
          const ch = grp.children[0];
          grp.remove(ch);
          disposeObjectTree(ch);
        }
      }

      function freezeStaticGroup(grp, skipObj = null) {
        grp.traverse(obj => {
          if (obj === grp || obj === skipObj) return;
          obj.updateMatrix();
          obj.matrixAutoUpdate = false;
        });
      }

      function uDistCircular(u1, u2) {
        let d = Math.abs(u1 - u2);
        return d > 0.5 ? 1 - d : d;
      }

      function rebuildTrack() {
        clearGroup(trackGroup);
        clearGroup(padGroup);

        const pts = state.track.points.map(p => new THREE.Vector3(p.x, p.y, p.z));
        if (pts.length < 3) return;

        const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
        state.curve = curve;
        state.totalLength = curve.getLength();

        const samples = [];
        const upWorld = new THREE.Vector3(0, 1, 0);
        for (let i = 0; i < SAMPLE_COUNT; i++) {
          const u = i / SAMPLE_COUNT;
          const pos = curve.getPointAt(u);
          const tan = curve.getTangentAt(u).normalize();
          const right = new THREE.Vector3().crossVectors(tan, upWorld);
          if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
          right.normalize();
          const normal = new THREE.Vector3().crossVectors(right, tan).normalize();
          samples.push({ u, pos, tan, right, normal });
        }
        state.samples = samples;

        const halfW = state.track.width * 0.5;
        const roadThickness = 1.1;

        // 1) Main Road Surface Ribbon (Upward winding + DoubleSide)
        const posArr = [], uvArr = [], idxArr = [];
        let distAcc = 0;

        for (let i = 0; i <= SAMPLE_COUNT; i++) {
          const s = samples[i % SAMPLE_COUNT];
          if (i > 0) distAcc += s.pos.distanceTo(samples[(i - 1) % SAMPLE_COUNT].pos);
          const left = s.pos.clone().addScaledVector(s.right, -halfW);
          const right = s.pos.clone().addScaledVector(s.right, halfW);
          posArr.push(left.x, left.y + 0.08, left.z, right.x, right.y + 0.08, right.z);
          uvArr.push(0, distAcc / 22, 1, distAcc / 22);
        }
        for (let i = 0; i < SAMPLE_COUNT; i++) {
          const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
          idxArr.push(a, b, c, b, d, c);
        }
        const roadGeo = new THREE.BufferGeometry();
        roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
        roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
        roadGeo.setIndex(idxArr);
        roadGeo.computeVertexNormals();

        const roadMat = new THREE.MeshStandardMaterial({
          map: asphaltTex,
          roughness: 0.85,
          metalness: 0.06,
          side: THREE.DoubleSide
        });
        trackSurfaceMesh = new THREE.Mesh(roadGeo, roadMat);
        trackSurfaceMesh.receiveShadow = true;
        trackGroup.add(trackSurfaceMesh);

        // 1B) Diverse 3D Track Obstacles (Shared Geometries & Materials, Zero Fall-Off!)
        rebuildObstacles(samples, halfW);

        // Underside Concrete Bridge Deck
        const deckPos = [], deckIdx = [];
        for (let i = 0; i <= SAMPLE_COUNT; i++) {
          const s = samples[i % SAMPLE_COUNT];
          const lTop = s.pos.clone().addScaledVector(s.right, -halfW - 1.1);
          const rTop = s.pos.clone().addScaledVector(s.right, halfW + 1.1);
          const lBot = lTop.clone().setY(lTop.y - roadThickness);
          const rBot = rTop.clone().setY(rTop.y - roadThickness);
          deckPos.push(
            lTop.x, lTop.y - 0.02, lTop.z,
            rTop.x, rTop.y - 0.02, rTop.z,
            lBot.x, lBot.y, lBot.z,
            rBot.x, rBot.y, rBot.z
          );
        }
        for (let i = 0; i < SAMPLE_COUNT; i++) {
          const base = i * 4, next = (i + 1) * 4;
          deckIdx.push(base + 0, next + 0, base + 2, next + 0, next + 2, base + 2);
          deckIdx.push(base + 1, base + 3, next + 1, next + 1, base + 3, next + 3);
          deckIdx.push(base + 2, next + 2, base + 3, base + 3, next + 2, next + 3);
        }
        const deckGeo = new THREE.BufferGeometry();
        deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
        deckGeo.setIndex(deckIdx);
        deckGeo.computeVertexNormals();
        const concreteMat = new THREE.MeshStandardMaterial({ color: 0x69707C, roughness: 0.9, side: THREE.DoubleSide });
        const deckMesh = new THREE.Mesh(deckGeo, concreteMat);
        deckMesh.castShadow = true;
        deckMesh.receiveShadow = true;
        trackGroup.add(deckMesh);

        // 2) Curbs & Guardrails (Continuous Sealed Loop)
        const curbRedMat = new THREE.MeshStandardMaterial({ color: 0xE63946, roughness: 0.7, side: THREE.DoubleSide });
        const curbWhtMat = new THREE.MeshStandardMaterial({ color: 0xF8F9FA, roughness: 0.7, side: THREE.DoubleSide });
        const railMat = new THREE.MeshStandardMaterial({ color: 0xA8B2C2, roughness: 0.35, metalness: 0.65, side: THREE.DoubleSide });
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0x5A606B, roughness: 0.9 });

        const curbGeoL_R = [], curbGeoL_W = [];
        const railPos = [], railIdx = [];

        for (let i = 0; i < SAMPLE_COUNT; i++) {
          const s0 = samples[i];
          const s1 = samples[(i + 1) % SAMPLE_COUNT];
          const turnDot = s0.tan.dot(s1.tan);
          const isCorner = turnDot < 0.9994;

          [-1, 1].forEach(side => {
            if (isCorner || i % 2 === 0) {
              const targetArr = (i % 2 === 0) ? curbGeoL_R : curbGeoL_W;
              const inner = halfW * side;
              const outer = (halfW + 1.1) * side;
              const p0 = s0.pos.clone().addScaledVector(s0.right, inner);
              const p1 = s0.pos.clone().addScaledVector(s0.right, outer);
              const p2 = s1.pos.clone().addScaledVector(s1.right, inner);
              const p3 = s1.pos.clone().addScaledVector(s1.right, outer);
              const yOff = 0.11;
              if (side < 0) {
                targetArr.push(
                  p0.x, p0.y + yOff, p0.z, p2.x, p2.y + yOff, p2.z, p1.x, p1.y + yOff, p1.z,
                  p1.x, p1.y + yOff, p1.z, p2.x, p2.y + yOff, p2.z, p3.x, p3.y + yOff, p3.z
                );
              } else {
                targetArr.push(
                  p0.x, p0.y + yOff, p0.z, p1.x, p1.y + yOff, p1.z, p2.x, p2.y + yOff, p2.z,
                  p1.x, p1.y + yOff, p1.z, p3.x, p3.y + yOff, p3.z, p2.x, p2.y + yOff, p2.z
                );
              }
            }

            const off = (halfW + 1.2) * side;
            const a0 = s0.pos.clone().addScaledVector(s0.right, off);
            const a1 = s1.pos.clone().addScaledVector(s1.right, off);
            const vBase = railPos.length / 3;
            railPos.push(
              a0.x, a0.y + 0.35, a0.z,
              a0.x, a0.y + 1.08, a0.z,
              a1.x, a1.y + 0.35, a1.z,
              a1.x, a1.y + 1.08, a1.z
            );
            railIdx.push(vBase, vBase + 2, vBase + 1, vBase + 1, vBase + 2, vBase + 3);
          });

          if (i % 10 === 0 && s0.pos.y > 2.4) {
            const h = s0.pos.y - 0.5;
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, h, 8), pillarMat);
            pillar.position.set(s0.pos.x, h * 0.5 - 0.1, s0.pos.z);
            pillar.castShadow = true;
            trackGroup.add(pillar);
          }
        }

        if (curbGeoL_R.length) {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(curbGeoL_R, 3));
          g.computeVertexNormals();
          trackGroup.add(new THREE.Mesh(g, curbRedMat));
        }
        if (curbGeoL_W.length) {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(curbGeoL_W, 3));
          g.computeVertexNormals();
          trackGroup.add(new THREE.Mesh(g, curbWhtMat));
        }

        const railGeo = new THREE.BufferGeometry();
        railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPos, 3));
        railGeo.setIndex(railIdx);
        railGeo.computeVertexNormals();
        trackGroup.add(new THREE.Mesh(railGeo, railMat));

        // 3) Glowing Night Start / Finish Arch Gate
        const startIdx = Math.floor(state.track.startU * SAMPLE_COUNT) % SAMPLE_COUNT;
        const st = samples[startIdx];
        const gateGroup = new THREE.Group();
        gateGroup.position.copy(st.pos);
        gateGroup.rotation.y = Math.atan2(st.tan.x, st.tan.z);

        const pillarMatG = new THREE.MeshStandardMaterial({ color: 0x222630, roughness: 0.4, metalness: 0.6 });
        const leftP = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 9.5, 10), pillarMatG);
        leftP.position.set(-halfW - 1.4, 4.75, 0);
        const rightP = leftP.clone();
        rightP.position.x = halfW + 1.4;

        const banner = new THREE.Mesh(
          new THREE.BoxGeometry(state.track.width + 3.6, 2.2, 0.9),
          new THREE.MeshStandardMaterial({ map: checkerTex, emissive: 0x333333, emissiveIntensity: 0.35 })
        );
        banner.position.set(0, 8.8, 0);

        const finishStrip = new THREE.Mesh(
          new THREE.PlaneGeometry(state.track.width, 3.2),
          new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.7, side: THREE.DoubleSide })
        );
        finishStrip.rotation.x = -Math.PI / 2;
        finishStrip.position.set(0, 0.14, 0);

        gateGroup.add(leftP, rightP, banner, finishStrip);
        trackGroup.add(gateGroup);

        // 4) Special Pads (Jump & Boost)
        state.track.pads.forEach((pad, idx) => {
          const u = ((pad.u % 1) + 1) % 1;
          const s = getSampleAtU(u);
          const grp = new THREE.Group();
          grp.position.copy(s.pos);
          grp.rotation.order = 'YXZ';
          grp.rotation.y = Math.atan2(s.tan.x, s.tan.z);
          grp.rotation.x = -Math.asin(Math.max(-0.9, Math.min(0.9, s.tan.y)));

          if (pad.type === 'jump') {
            const ramp = new THREE.Mesh(
              new THREE.BoxGeometry(state.track.width * 0.58, 0.45, 11.5),
              new THREE.MeshStandardMaterial({ map: jumpPadTex, emissive: 0xFF6B00, emissiveIntensity: 0.65 })
            );
            ramp.position.set(0, 0.95, 0);
            ramp.rotation.x = -0.18;
            grp.add(ramp);
          } else {
            const strip = new THREE.Mesh(
              new THREE.BoxGeometry(state.track.width * 0.52, 0.16, 13.5),
              new THREE.MeshStandardMaterial({ map: boostPadTex, emissive: 0x00F5D4, emissiveIntensity: 0.75 })
            );
            strip.position.set(0, 0.16, 0);
            grp.add(strip);
          }
          padGroup.add(grp);
        });

      }

      function getSampleAtU(u) {
        const f = (((u % 1) + 1) % 1) * SAMPLE_COUNT;
        const i0 = Math.floor(f) % SAMPLE_COUNT;
        const i1 = (i0 + 1) % SAMPLE_COUNT;
        const t = f - Math.floor(f);
        const a = state.samples[i0];
        const b = state.samples[i1];
        const pos = new THREE.Vector3().lerpVectors(a.pos, b.pos, t);
        const tan = new THREE.Vector3().lerpVectors(a.tan, b.tan, t).normalize();
        const right = new THREE.Vector3().lerpVectors(a.right, b.right, t).normalize();
        return { pos, tan, right, u };
      }

      /* =========================================================
         7. THEME-APPROPRIATE NIGHT DECORATIONS (INSTANCED BATCHED)
         ========================================================= */
      const DECO_GEO = {
        unitBox: new THREE.BoxGeometry(1, 1, 1),
        cottageWall: new THREE.BoxGeometry(11, 6.2, 9),
        cottageRoof: new THREE.ConeGeometry(8.5, 4.6, 4),
        cottageWin: new THREE.BoxGeometry(2.1, 2.0, 0.25),
        treeTrunk: new THREE.CylinderGeometry(0.65, 1.0, 5.2, 6),
        treeCone1: new THREE.ConeGeometry(4.8, 8.2, 7),
        treeCone2: new THREE.ConeGeometry(3.4, 6.6, 7),
        lampPole: new THREE.CylinderGeometry(0.24, 0.34, 11.5, 8),
        lampArm: new THREE.BoxGeometry(0.26, 0.26, 3.2),
        lampBulb: new THREE.BoxGeometry(1.0, 0.34, 1.5),
        standStep: new THREE.BoxGeometry(24, 1.8, 3.2),
        standSeat: new THREE.BoxGeometry(23, 0.6, 1.6),
        standRoof: new THREE.BoxGeometry(25, 0.7, 11),
        bbPole: new THREE.CylinderGeometry(0.35, 0.45, 9, 8),
        bbBoard: new THREE.BoxGeometry(13, 6.2, 0.6),
        rock: new THREE.DodecahedronGeometry(8.5, 0)
      };

      const DECO_MAT = {
        building: buildingTexturesNight.map(tex => new THREE.MeshStandardMaterial({
          map: tex, emissive: 0x45526E, emissiveMap: tex, emissiveIntensity: 0.72, roughness: 0.7
        })),
        neonRim: [0x00F5D4, 0xFF5A36].map(c => new THREE.MeshStandardMaterial({
          color: c, emissive: c, emissiveIntensity: 0.85
        })),
        cottageWall: [0x5C4033, 0x4E3B31].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })),
        cottageRoof: new THREE.MeshStandardMaterial({ color: 0x2F2420, roughness: 0.9 }),
        cottageWin: new THREE.MeshStandardMaterial({ color: 0xFFE57F, emissive: 0xFFB703, emissiveIntensity: 2.2 }),
        treeTrunk: new THREE.MeshStandardMaterial({ color: 0x3E2B22, roughness: 0.95 }),
        treeLeaf: [0x1E4632, 0x163828].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })),
        lampPole: new THREE.MeshStandardMaterial({ color: 0x353A44, metalness: 0.6, roughness: 0.4 }),
        lampGlowCity: new THREE.MeshStandardMaterial({ color: 0xD8F8FF, emissive: 0x7CEEFF, emissiveIntensity: 2.6 }),
        lampGlowCountry: new THREE.MeshStandardMaterial({ color: 0xFFE6A7, emissive: 0xFFB703, emissiveIntensity: 2.6 }),
        standBase: new THREE.MeshStandardMaterial({ color: 0x3A3F4A, roughness: 0.8 }),
        standSeats: [0xFF5A36, 0x00B4D8, 0x06D6A0, 0xFFBE0B].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })),
        standRoof: new THREE.MeshStandardMaterial({ color: 0x1E222B }),
        bbPole: new THREE.MeshStandardMaterial({ color: 0x2F343E, metalness: 0.6 }),
        bbBoard: billboardTextures.map(tex => new THREE.MeshStandardMaterial({
          map: tex, emissive: 0xFFFFFF, emissiveMap: tex, emissiveIntensity: 0.65
        })),
        rock: new THREE.MeshStandardMaterial({ color: 0x3E434D, roughness: 0.95 })
      };
      registerSharedMats(DECO_MAT);

      function rebuildDecos() {
        clearGroup(decoGroup);
        const batches = new Map();
        const isCity = state.track.themeType === 'city';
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

        state.track.decos.forEach((d, idx) => {
          const sc = d.scale || 1;
          parentObj.position.set(d.x, 0, d.z);
          parentObj.rotation.set(0, d.rot || 0, 0);
          parentObj.scale.setScalar(sc);
          parentObj.updateMatrix();

          if (d.type === 'building') {
            const w = 16 + (idx % 4) * 5;
            const dep = 16 + ((idx * 3) % 4) * 5;
            const h = 38 + ((idx * 19) % 72);
            const mi = idx % 5;
            pushInst('b' + mi, DECO_GEO.unitBox, DECO_MAT.building[mi], true, 0, h / 2, 0, 0, 0, 0, w, h, dep);
            const ri = idx % 2;
            pushInst('nr' + ri, DECO_GEO.unitBox, DECO_MAT.neonRim[ri], false, 0, h + 0.65, 0, 0, 0, 0, w + 0.9, 1.3, dep + 0.9);
          } else if (d.type === 'cottage') {
            const wi = idx % 2;
            pushInst('cw' + wi, DECO_GEO.cottageWall, DECO_MAT.cottageWall[wi], true, 0, 3.1, 0, 0, 0, 0, 1, 1, 1);
            pushInst('cr', DECO_GEO.cottageRoof, DECO_MAT.cottageRoof, false, 0, 8.4, 0, 0, Math.PI / 4, 0, 1, 1, 1);
            pushInst('cwn', DECO_GEO.cottageWin, DECO_MAT.cottageWin, false, -2.4, 3.3, 4.55, 0, 0, 0, 1, 1, 1);
            pushInst('cwn', DECO_GEO.cottageWin, DECO_MAT.cottageWin, false, 2.4, 3.3, 4.55, 0, 0, 0, 1, 1, 1);
          } else if (d.type === 'tree') {
            const li = idx % 2;
            pushInst('tt', DECO_GEO.treeTrunk, DECO_MAT.treeTrunk, false, 0, 2.6, 0, 0, 0, 0, 1, 1, 1);
            pushInst('tc1_' + li, DECO_GEO.treeCone1, DECO_MAT.treeLeaf[li], false, 0, 7.8, 0, 0, 0, 0, 1, 1, 1);
            pushInst('tc2_' + li, DECO_GEO.treeCone2, DECO_MAT.treeLeaf[li], false, 0, 12.0, 0, 0, 0, 0, 1, 1, 1);
          } else if (d.type === 'lamp') {
            pushInst('lp', DECO_GEO.lampPole, DECO_MAT.lampPole, false, 0, 5.75, 0, 0, 0, 0, 1, 1, 1);
            pushInst('la', DECO_GEO.lampArm, DECO_MAT.lampPole, false, 0, 11.4, 1.4, 0, 0, 0, 1, 1, 1);
            pushInst('lb', DECO_GEO.lampBulb, isCity ? DECO_MAT.lampGlowCity : DECO_MAT.lampGlowCountry, false, 0, 11.15, 2.7, 0, 0, 0, 1, 1, 1);
          } else if (d.type === 'stand') {
            for (let tier = 0; tier < 4; tier++) {
              pushInst('ss', DECO_GEO.standStep, DECO_MAT.standBase, false, 0, 0.9 + tier * 1.6, -tier * 2.4, 0, 0, 0, 1, 1, 1);
              pushInst('st' + tier, DECO_GEO.standSeat, DECO_MAT.standSeats[tier % 4], false, 0, 2.0 + tier * 1.6, -tier * 2.4, 0, 0, 0, 1, 1, 1);
            }
            pushInst('sr', DECO_GEO.standRoof, DECO_MAT.standRoof, false, 0, 10.6, -3.5, 0.14, 0, 0, 1, 1, 1);
          } else if (d.type === 'billboard') {
            const bi = idx % 4;
            pushInst('bp', DECO_GEO.bbPole, DECO_MAT.bbPole, false, -4.5, 4.5, 0, 0, 0, 0, 1, 1, 1);
            pushInst('bp', DECO_GEO.bbPole, DECO_MAT.bbPole, false, 4.5, 4.5, 0, 0, 0, 0, 1, 1, 1);
            pushInst('bb' + bi, DECO_GEO.bbBoard, DECO_MAT.bbBoard[bi], false, 0, 9.2, 0, 0, 0, 0, 1, 1, 1);
          } else if (d.type === 'rock') {
            pushInst('rk', DECO_GEO.rock, DECO_MAT.rock, false, 0, 4.2, 0, 0, 0, 0, 1.4, 0.85, 1.2);
          }
        });

        batches.forEach(b => {
          const im = new THREE.InstancedMesh(b.geo, b.mat, b.mats.length);
          im.userData.sharedGeo = true;
          im.castShadow = b.castShadow;
          for (let i = 0; i < b.mats.length; i++) im.setMatrixAt(i, b.mats[i]);
          im.instanceMatrix.needsUpdate = true;
          im.frustumCulled = false;
          im.matrixAutoUpdate = false;
          im.updateMatrix();
          decoGroup.add(im);
        });
      }

      function isPointNearAnyRoad(x, z, margin) {
        const minDist = state.track.width * 0.5 + margin;
        const minDistSq = minDist * minDist;
        for (let i = 0; i < state.samples.length; i += 2) {
          const p = state.samples[i].pos;
          const dx = p.x - x, dz = p.z - z;
          if (dx * dx + dz * dz < minDistSq) return true;
        }
        return false;
      }

      function generateAutoDecos() {
        const decos = [];
        const halfW = state.track.width * 0.5;
        const isCity = state.track.themeType === 'city';

        for (let i = 0; i < state.samples.length; i += 5) {
          const s = state.samples[i];
          const yaw = Math.atan2(s.tan.x, s.tan.z);

          // Streetlights
          if (i % 15 === 0 && s.pos.y < 5.0) {
            const side = (i % 30 === 0) ? 1 : -1;
            const lp = s.pos.clone().addScaledVector(s.right, (halfW + 4.8) * side);
            if (!isPointNearAnyRoad(lp.x, lp.z, 2.8)) {
              decos.push({ type: 'lamp', x: lp.x, z: lp.z, rot: yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2), scale: 1 });
            }
          }

          if (isCity) {
            // City: Grandstands, Neon Billboards & Dense Glowing Skyscrapers
            if (i % 30 === 0) {
              const side = (i % 60 === 0) ? 1 : -1;
              const gp = s.pos.clone().addScaledVector(s.right, (halfW + 19) * side);
              if (!isPointNearAnyRoad(gp.x, gp.z, 13.5)) {
                decos.push({
                  type: i % 60 === 0 ? 'stand' : 'billboard',
                  x: gp.x, z: gp.z,
                  rot: yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
                  scale: 1
                });
              }
            }
            [-1, 1].forEach(side => {
              const dist = halfW + 24 + Math.random() * 75;
              const p = s.pos.clone().addScaledVector(s.right, dist * side);
              if (!isPointNearAnyRoad(p.x, p.z, 16)) {
                decos.push({
                  type: Math.random() < 0.78 ? 'building' : 'tree',
                  x: Math.round(p.x * 10) / 10,
                  z: Math.round(p.z * 10) / 10,
                  rot: yaw + (Math.random() > 0.5 ? 0 : Math.PI / 2),
                  scale: 0.9 + Math.random() * 0.5
                });
              }
            });
          } else {
            // Countryside: Dense Pine Forests, Cozy Cottages & Rocks
            [-1, 1].forEach(side => {
              const dist = halfW + 20 + Math.random() * 78;
              const p = s.pos.clone().addScaledVector(s.right, dist * side);
              if (!isPointNearAnyRoad(p.x, p.z, 13)) {
                const r = Math.random();
                if (r < 0.16) {
                  decos.push({
                    type: 'cottage',
                    x: Math.round(p.x * 10) / 10,
                    z: Math.round(p.z * 10) / 10,
                    rot: yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
                    scale: 1.0 + Math.random() * 0.25
                  });
                } else if (r < 0.86) {
                  const count = 1 + Math.floor(Math.random() * 2);
                  for (let k = 0; k < count; k++) {
                    const tx = p.x + (Math.random() - 0.5) * 16;
                    const tz = p.z + (Math.random() - 0.5) * 16;
                    if (!isPointNearAnyRoad(tx, tz, 10)) {
                      decos.push({
                        type: 'tree',
                        x: Math.round(tx * 10) / 10,
                        z: Math.round(tz * 10) / 10,
                        rot: Math.random() * Math.PI * 2,
                        scale: 0.85 + Math.random() * 0.75
                      });
                    }
                  }
                } else {
                  decos.push({
                    type: 'rock',
                    x: Math.round(p.x * 10) / 10,
                    z: Math.round(p.z * 10) / 10,
                    rot: Math.random() * Math.PI * 2,
                    scale: 0.8 + Math.random() * 0.65
                  });
                }
              }
            });
          }
        }

        state.track.decos = decos;
        rebuildDecos();
      }

      /* =========================================================
         8. CONTINUOUS TRACK SURFACE PROJECTION
         ========================================================= */
      const _trackInfoPool = [
        { idx: 0, u: 0, roadX: 0, roadY: 0, roadZ: 0, tan: new THREE.Vector3(), right: new THREE.Vector3(), lateral: 0, absLat: 0, distSq: 0 },
        { idx: 0, u: 0, roadX: 0, roadY: 0, roadZ: 0, tan: new THREE.Vector3(), right: new THREE.Vector3(), lateral: 0, absLat: 0, distSq: 0 }
      ];
      let _trackInfoToggle = 0;

      function getContinuousTrackInfo(x, z, hintIdx = -1) {
        const N = state.samples.length;
        if (N < 3) return null;

        let bestDistSq = Infinity;
        let bestI = 0;
        let bestT = 0;

        function testSegment(i) {
          const a = state.samples[i].pos;
          const b = state.samples[(i + 1) % N].pos;
          const abx = b.x - a.x;
          const abz = b.z - a.z;
          const lenSq = abx * abx + abz * abz;
          let t = 0;
          if (lenSq > 1e-6) {
            t = ((x - a.x) * abx + (z - a.z) * abz) / lenSq;
            if (t < 0) t = 0;
            else if (t > 1) t = 1;
          }
          const px = a.x + abx * t;
          const pz = a.z + abz * t;
          const dx = x - px;
          const dz = z - pz;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestI = i;
            bestT = t;
          }
        }

        if (hintIdx >= 0 && hintIdx < N) {
          for (let off = -16; off <= 16; off++) testSegment((hintIdx + off + N) % N);
        }
        if (bestDistSq > 1600 || hintIdx < 0) {
          for (let i = 0; i < N; i++) testSegment(i);
        }

        const sA = state.samples[bestI];
        const sB = state.samples[(bestI + 1) % N];
        const roadX = sA.pos.x + (sB.pos.x - sA.pos.x) * bestT;
        const roadY = sA.pos.y + (sB.pos.y - sA.pos.y) * bestT;
        const roadZ = sA.pos.z + (sB.pos.z - sA.pos.z) * bestT;
        const out = _trackInfoPool[_trackInfoToggle];
        _trackInfoToggle ^= 1;
        out.tan.lerpVectors(sA.tan, sB.tan, bestT).normalize();
        out.right.lerpVectors(sA.right, sB.right, bestT).normalize();
        const lateral = (x - roadX) * out.right.x + (z - roadZ) * out.right.z;
        out.idx = bestI;
        out.u = ((bestI + bestT) / N) % 1;
        out.roadX = roadX;
        out.roadY = roadY;
        out.roadZ = roadZ;
        out.lateral = lateral;
        out.absLat = Math.abs(lateral);
        out.distSq = bestDistSq;
        return out;
      }

      /* =========================================================
         9. WEB AUDIO API PROCEDURAL SOUND ENGINE
         ========================================================= */
      const audio = {
        ctx: null, master: null, engOsc1: null, engOsc2: null,
        engGain: null, skidGain: null, boostGain: null, ready: false
      };

      function initAudio() {
        if (audio.ready) {
          if (audio.ctx.state === 'suspended') audio.ctx.resume();
          return;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audio.ctx = new AC();
        audio.master = audio.ctx.createGain();
        audio.master.gain.value = state.soundOn ? 0.35 : 0;
        audio.master.connect(audio.ctx.destination);

        const engFilter = audio.ctx.createBiquadFilter();
        engFilter.type = 'lowpass';
        engFilter.frequency.value = 340;
        audio.engGain = audio.ctx.createGain();
        audio.engGain.gain.value = 0;

        audio.engOsc1 = audio.ctx.createOscillator();
        audio.engOsc1.type = 'sawtooth';
        audio.engOsc1.frequency.value = 55;
        audio.engOsc2 = audio.ctx.createOscillator();
        audio.engOsc2.type = 'triangle';
        audio.engOsc2.frequency.value = 110;

        audio.engOsc1.connect(engFilter);
        audio.engOsc2.connect(engFilter);
        engFilter.connect(audio.engGain);
        audio.engGain.connect(audio.master);
        audio.engOsc1.start();
        audio.engOsc2.start();

        const buf = audio.ctx.createBuffer(1, audio.ctx.sampleRate * 2, audio.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

        const skidSrc = audio.ctx.createBufferSource();
        skidSrc.buffer = buf; skidSrc.loop = true;
        const skidFilter = audio.ctx.createBiquadFilter();
        skidFilter.type = 'bandpass'; skidFilter.frequency.value = 1350; skidFilter.Q.value = 5.5;
        audio.skidGain = audio.ctx.createGain(); audio.skidGain.gain.value = 0;
        skidSrc.connect(skidFilter); skidFilter.connect(audio.skidGain); audio.skidGain.connect(audio.master);
        skidSrc.start();

        const boostSrc = audio.ctx.createBufferSource();
        boostSrc.buffer = buf; boostSrc.loop = true;
        const boostFilter = audio.ctx.createBiquadFilter();
        boostFilter.type = 'bandpass'; boostFilter.frequency.value = 420; boostFilter.Q.value = 1.2;
        audio.boostGain = audio.ctx.createGain(); audio.boostGain.gain.value = 0;
        boostSrc.connect(boostFilter); boostFilter.connect(audio.boostGain); audio.boostGain.connect(audio.master);
        boostSrc.start();

        audio.ready = true;
      }

      function playSFX(type) {
        if (!state.soundOn) return;
        initAudio();
        if (!audio.ready) return;
        const now = audio.ctx.currentTime;
        const osc = audio.ctx.createOscillator();
        const g = audio.ctx.createGain();
        osc.connect(g);
        g.connect(audio.master);

        if (type === 'boostPad' || type === 'nitro') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(340, now);
          osc.frequency.exponentialRampToValueAtTime(1020, now + 0.25);
          g.gain.setValueAtTime(0.36, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
          osc.start(now); osc.stop(now + 0.3);
        } else if (type === 'boostReady') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(660, now);
          osc.frequency.setValueAtTime(990, now + 0.08);
          g.gain.setValueAtTime(0.28, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
          osc.start(now); osc.stop(now + 0.28);
        } else if (type === 'jump') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
          g.gain.setValueAtTime(0.3, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          osc.start(now); osc.stop(now + 0.26);
        } else if (type === 'land') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(115, now);
          osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
          g.gain.setValueAtTime(0.42, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.start(now); osc.stop(now + 0.19);
        } else if (type === 'lap') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(523.25, now);
          osc.frequency.setValueAtTime(659.25, now + 0.09);
          osc.frequency.setValueAtTime(783.99, now + 0.18);
          osc.frequency.setValueAtTime(1046.5, now + 0.27);
          g.gain.setValueAtTime(0.32, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
          osc.start(now); osc.stop(now + 0.56);
        } else if (type === 'count') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(520, now);
          g.gain.setValueAtTime(0.30, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.start(now); osc.stop(now + 0.2);
        } else if (type === 'go') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(880, now);
          osc.frequency.setValueAtTime(1174.66, now + 0.08);
          g.gain.setValueAtTime(0.36, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
          osc.start(now); osc.stop(now + 0.38);
        }
      }

      /* =========================================================
         10. DRIVING PHYSICS (REDUCED NORMAL TURN + 2-STOCK BOOSTER)
         ========================================================= */
      const keys = { up: false, down: false, left: false, right: false, drift: false };
      const touchInput = { up: false, down: false, left: false, right: false, drift: false };

      const car = {
        x: 0, y: 0, z: 0,
        vy: 0,
        speed: 0,
        heading: 0,
        pitch: 0,
        roll: 0,
        steerVisual: 0,
        wheelSpin: 0,
        isDrifting: false,
        driftDir: 0,
        driftAngle: 0,
        driftTimer: 0,
        driftSwitchTimer: 0,
        miniTurboTimer: 0,
        padBoostTimer: 0,
        boostGauge: 0,        // 0 ~ 100 charging gauge
        boostStocks: 0,       // 0 ~ 2 accumulated booster stocks
        activeBoostTimer: 0,  // 2.4s nitro duration when triggered
        isAirborne: false,
        airTime: 0,
        lastTrackIdx: -1,
        lastU: 0,
        lap: 1,
        lapTime: 0,
        bestLap: null,
        checkpoints: [false, false, false, false],
        padCooldown: 0,
        wallBounceVel: 0
      };

      function addBoostGauge(amount) {
        if (car.boostStocks >= 2) {
          car.boostGauge = 100;
          return;
        }
        car.boostGauge += amount;
        while (car.boostGauge >= 100 && car.boostStocks < 2) {
          car.boostStocks += 1;
          car.boostGauge -= 100;
          playSFX('boostReady');
          showBanner(`BOOST READY (${car.boostStocks}/2)`);
        }
        if (car.boostStocks >= 2) car.boostGauge = 100;
      }

      let raceCountdown = 0;
      let lastCountdownStep = 0;
      let cdHideTimer = null;

      const cdOverlay = document.getElementById('countdown-overlay');
      const cdFillText = document.getElementById('cd-text-fill');
      const cdStrokeText = document.getElementById('cd-text-stroke');
      const cdGhostText = document.getElementById('cd-text-ghost');
      const cdSubText = document.getElementById('cd-sub-text');

      function triggerCountdownVisual(step) {
        clearTimeout(cdHideTimer);
        const isGo = step === 'GO';
        const label = isGo ? 'GO!' : String(step);
        const subMap = { 3: 'READY', 2: 'SET', 1: 'IGNITE', GO: 'FULL THROTTLE' };
        const gradId = isGo ? 'url(#cd-grad-go)' : `url(#cd-grad-${step})`;
        const fontSize = isGo ? '122' : '156';
        const textY = isGo ? '248' : '258';

        [cdFillText, cdStrokeText, cdGhostText].forEach(el => {
          el.textContent = label;
          el.setAttribute('font-size', fontSize);
          el.setAttribute('y', textY);
        });
        cdFillText.setAttribute('fill', gradId);
        cdSubText.textContent = subMap[step] || '';

        cdOverlay.classList.remove('step-3', 'step-2', 'step-1', 'step-go', 'cd-beat', 'fade-out');
        cdOverlay.classList.add('active', isGo ? 'step-go' : `step-${step}`);
        void cdOverlay.offsetWidth; // Force reflow so SVG/CSS animations restart cleanly
        cdOverlay.classList.add('cd-beat');

        if (isGo) {
          cdHideTimer = setTimeout(() => {
            cdOverlay.classList.add('fade-out');
            cdHideTimer = setTimeout(() => hideCountdownVisual(), 380);
          }, 680);
        }
      }

      function hideCountdownVisual() {
        clearTimeout(cdHideTimer);
        cdOverlay.classList.remove('active', 'cd-beat', 'fade-out', 'step-3', 'step-2', 'step-1', 'step-go');
      }

      function startRaceCountdown() {
        raceCountdown = 3.0;
        lastCountdownStep = 3;
        triggerCountdownVisual(3);
        playSFX('count');
      }

      function triggerNitroBoost() {
        if (state.mode !== 'drive' || raceCountdown > 0) return;
        if (car.boostStocks > 0 && car.activeBoostTimer <= 0.15) {
          car.boostStocks -= 1;
          if (car.boostStocks < 2 && car.boostGauge >= 100) car.boostGauge = 0;
          car.activeBoostTimer = 2.4;
          car.speed = Math.max(car.speed + 18, 60);
          playSFX('nitro');
          showBanner('NITRO BOOST');
        }
      }

      const camState = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 62 };
      const MAX_SKIDS = isMobileDevice ? 100 : 240;
      const skidGeo = new THREE.PlaneGeometry(0.55, 1.35);
      skidGeo.rotateX(-Math.PI / 2);
      const skidMat = new THREE.MeshBasicMaterial({ color: 0x101216, transparent: true, opacity: 0.48, depthWrite: false, side: THREE.DoubleSide });
      const skidInst = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
      skidInst.frustumCulled = false;
      skidInst.count = 0;
      skidGroup.add(skidInst);
      let skidWriteIdx = 0;
      let skidActiveCount = 0;
      const _skidDummy = new THREE.Object3D();
      _skidDummy.rotation.order = 'YXZ';

      function spawnSkid(x, y, z, yaw, pitch) {
        _skidDummy.position.set(x, y + 0.13, z);
        _skidDummy.rotation.set(pitch, yaw, 0);
        _skidDummy.updateMatrix();
        skidInst.setMatrixAt(skidWriteIdx, _skidDummy.matrix);
        skidWriteIdx = (skidWriteIdx + 1) % MAX_SKIDS;
        if (skidActiveCount < MAX_SKIDS) {
          skidActiveCount++;
          skidInst.count = skidActiveCount;
        }
        skidInst.instanceMatrix.needsUpdate = true;
      }

      function resetCarToStart(keepLaps = false, latOffset = 0) {
        const info = getSampleAtU(state.track.startU);
        car.x = info.pos.x + info.right.x * latOffset;
        car.y = info.pos.y;
        car.z = info.pos.z + info.right.z * latOffset;
        car.vy = 0;
        car.speed = 0;
        car.heading = Math.atan2(info.tan.x, info.tan.z);
        car.pitch = 0;
        car.roll = 0;
        car.isDrifting = false;
        car.driftAngle = 0;
        car.driftTimer = 0;
        car.driftSwitchTimer = 0;
        car.miniTurboTimer = 0;
        car.padBoostTimer = 0;
        car.boostGauge = 0;
        car.boostStocks = 0;
        car.activeBoostTimer = 0;
        car.isAirborne = false;
        car.airTime = 0;
        car.lastTrackIdx = Math.floor(state.track.startU * SAMPLE_COUNT) % SAMPLE_COUNT;
        car.lastU = state.track.startU;
        car.padCooldown = 0;
        car.wallBounceVel = 0;
        resetAllCones();

        if (!keepLaps) {
          car.lap = 1;
          car.lapTime = 0;
          car.checkpoints = [false, false, false, false];
        }

        syncCarTransform();
        const back = new THREE.Vector3(-Math.sin(car.heading), 0, -Math.cos(car.heading));
        camState.pos.set(car.x + back.x * 13, car.y + 5.8, car.z + back.z * 13);
        camState.look.set(car.x, car.y + 1.5, car.z);
      }

      function recoverCarToNearestTrack() {
        const info = getContinuousTrackInfo(car.x, car.z, -1);
        if (!info) return;
        car.x = info.roadX;
        car.y = info.roadY + 0.1;
        car.z = info.roadZ;
        car.vy = 0;
        car.speed = 0;
        car.heading = Math.atan2(info.tan.x, info.tan.z);
        car.isDrifting = false;
        car.driftAngle = 0;
        car.driftTimer = 0;
        car.driftSwitchTimer = 0;
        car.isAirborne = false;
        car.airTime = 0;
        car.lastTrackIdx = info.idx;
        car.wallBounceVel = 0;
        showBanner('트랙 복귀!');
      }

      function syncCarTransform() {
        if (!Number.isFinite(car.x) || !Number.isFinite(car.y) || !Number.isFinite(car.z)) {
          recoverCarToNearestTrack();
          return;
        }
        carGroup.position.set(car.x, car.y, car.z);
        carGroup.rotation.order = 'YXZ';
        carGroup.rotation.y = car.heading + car.driftAngle;
        carGroup.rotation.x = car.pitch;
        carGroup.rotation.z = car.roll;
      }

      let bannerTimeout = null;
      function showBanner(text) {
        const el = document.getElementById('center-banner');
        el.textContent = text;
        el.classList.add('show');
        clearTimeout(bannerTimeout);
        bannerTimeout = setTimeout(() => el.classList.remove('show'), 1150);
      }

      const _desiredCamPos = new THREE.Vector3();
      const _desiredLook = new THREE.Vector3();
      const _driftPos = new THREE.Vector3();
      const _driftVel = new THREE.Vector3();
      // =========================================================
      // 6B. HIGH-CRAFT 3D TRACK OBSTACLES (5 TYPES, SHARED GEO/TEX/MAT)
      // =========================================================
      const obstacleGroup = new THREE.Group();
      scene.add(obstacleGroup);
      const trackObstacles = [];
      const dynamicCones = [];
      let obstacleCooldown = 0;
      let coneSfxCooldown = 0;
      let coneBannerCooldown = 0;

      // Procedural Hazard Stripe Texture (Yellow/Black Diagonal)
      function createHazardStripeTex() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 64;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#181A1F'; ctx.fillRect(0, 0, 256, 64);
        ctx.fillStyle = '#FFB703';
        for (let x = -64; x < 320; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, 64); ctx.lineTo(x + 24, 64);
          ctx.lineTo(x + 56, 0); ctx.lineTo(x + 32, 0);
          ctx.closePath(); ctx.fill();
        }
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1);
        return t;
      }

      // Procedural Scrolling EMP Slow-Zone Chevron Texture
      function createSlowZoneTex() {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#160B29'; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#A855F7'; ctx.lineWidth = 18;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let y = 32; y < 256; y += 64) {
          ctx.beginPath();
          ctx.moveTo(32, y - 16); ctx.lineTo(128, y + 20); ctx.lineTo(224, y - 16);
          ctx.stroke();
        }
        ctx.strokeStyle = '#E879F9'; ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, 248, 248);
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
      }

      const obsHazardTex = createHazardStripeTex();
      const obsSlowTex = createSlowZoneTex();

      // Trapezoidal Jersey Barrier Extrude Geometry
      function createJerseyBarrierGeo(len = 6.8) {
        const s = new THREE.Shape();
        s.moveTo(-0.68, 0);
        s.lineTo(0.68, 0);
        s.lineTo(0.62, 0.34);
        s.lineTo(0.32, 0.92);
        s.lineTo(0.24, 1.48);
        s.lineTo(-0.24, 1.48);
        s.lineTo(-0.32, 0.92);
        s.lineTo(-0.62, 0.34);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
        g.translate(0, 0, -len * 0.5);
        g.rotateY(Math.PI / 2);
        g.computeVertexNormals();
        return g;
      }

      const OBS_GEO = {
        coneBase: new THREE.CylinderGeometry(0.62, 0.70, 0.16, 8),
        coneBody: new THREE.ConeGeometry(0.46, 1.55, 12),
        coneCollar1: new THREE.CylinderGeometry(0.25, 0.31, 0.18, 12, 1, true),
        coneCollar2: new THREE.CylinderGeometry(0.14, 0.20, 0.16, 12, 1, true),
        beaconBulb: new THREE.SphereGeometry(0.18, 10, 8),
        jersey: createJerseyBarrierGeo(6.8),
        hazardPanel: new THREE.BoxGeometry(6.4, 0.42, 0.08),
        railBar: new THREE.BoxGeometry(6.6, 0.10, 0.12),
        bracket: new THREE.BoxGeometry(0.18, 0.26, 0.26),
        bumperBase: new THREE.CylinderGeometry(1.78, 1.95, 0.28, 8),
        bumperCore: new THREE.CylinderGeometry(1.22, 1.38, 2.05, 16),
        bumperRing: new THREE.TorusGeometry(1.42, 0.19, 10, 24),
        bumperHalo: new THREE.TorusGeometry(1.95, 0.09, 8, 28),
        bumperFin: new THREE.BoxGeometry(0.16, 1.75, 0.58),
        bumperCap: new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        slowMat: new THREE.BoxGeometry(7.2, 0.14, 10.6),
        slowBorder: new THREE.BoxGeometry(7.6, 0.20, 11.0),
        slowPylon: new THREE.CylinderGeometry(0.26, 0.34, 0.85, 8),
        slowBar: new THREE.BoxGeometry(7.0, 0.08, 0.16),
        sweeperCarriage: new THREE.BoxGeometry(6.0, 1.55, 1.18),
        sweeperFace: new THREE.BoxGeometry(5.6, 0.56, 0.08),
        sweeperBlade: new THREE.BoxGeometry(0.24, 1.25, 1.34),
        sweeperTrack: new THREE.BoxGeometry(1, 0.16, 0.42),
        sweeperPost: new THREE.CylinderGeometry(0.32, 0.42, 2.35, 8)
      };

      const OBS_MAT = {
        rubber: new THREE.MeshStandardMaterial({ color: 0x16181D, roughness: 0.92, metalness: 0.1 }),
        orange: new THREE.MeshStandardMaterial({ color: 0xFF5A1F, emissive: 0x7C2200, emissiveIntensity: 0.35, roughness: 0.48 }),
        reflector: new THREE.MeshStandardMaterial({ color: 0xF8FAFC, emissive: 0xE2E8F0, emissiveIntensity: 0.72, roughness: 0.22 }),
        concrete: new THREE.MeshStandardMaterial({ color: 0x4A5160, roughness: 0.84, metalness: 0.12 }),
        steel: new THREE.MeshStandardMaterial({ color: 0x2F3542, roughness: 0.36, metalness: 0.84 }),
        hazard: new THREE.MeshStandardMaterial({ map: obsHazardTex, emissive: 0x442200, emissiveIntensity: 0.35, roughness: 0.42 }),
        redStrobe: new THREE.MeshStandardMaterial({ color: 0xFF3B3B, emissive: 0xFF1A1A, emissiveIntensity: 2.8, roughness: 0.15 }),
        amberStrobe: new THREE.MeshStandardMaterial({ color: 0xFFCC33, emissive: 0xFFB703, emissiveIntensity: 2.6, roughness: 0.15 }),
        cyanCore: new THREE.MeshStandardMaterial({ color: 0x102A38, roughness: 0.30, metalness: 0.82 }),
        cyanGlow: new THREE.MeshStandardMaterial({ color: 0x00F5D4, emissive: 0x00E5FF, emissiveIntensity: 2.2, roughness: 0.16 }),
        slowSurf: new THREE.MeshStandardMaterial({ map: obsSlowTex, emissive: 0x7C3AED, emissiveMap: obsSlowTex, emissiveIntensity: 1.05, roughness: 0.6 }),
        slowFrame: new THREE.MeshStandardMaterial({ color: 0x1E1B2E, roughness: 0.65, metalness: 0.5 }),
        violetGlow: new THREE.MeshStandardMaterial({ color: 0xE879F9, emissive: 0xA855F7, emissiveIntensity: 2.4, roughness: 0.18 })
      };
      registerSharedMats(OBS_MAT);

      function addObsPart(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
        const m = new THREE.Mesh(geo, mat);
        m.userData.sharedGeo = true;
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, rz);
        parent.add(m);
        return m;
      }

      function buildSingleCone(parent, x, z, withBeacon) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        addObsPart(g, OBS_GEO.coneBase, OBS_MAT.rubber, 0, 0.08, 0);
        addObsPart(g, OBS_GEO.coneBody, OBS_MAT.orange, 0, 0.90, 0);
        addObsPart(g, OBS_GEO.coneCollar1, OBS_MAT.reflector, 0, 0.72, 0);
        addObsPart(g, OBS_GEO.coneCollar2, OBS_MAT.reflector, 0, 1.18, 0);
        if (withBeacon) addObsPart(g, OBS_GEO.beaconBulb, OBS_MAT.amberStrobe, 0, 1.76, 0);
        parent.add(g);
        return g;
      }

      function spawnInteractiveCone(x, y, z, yaw, withBeacon) {
        const g = buildSingleCone(obstacleGroup, x, z, withBeacon);
        g.position.set(x, y, z);
        g.rotation.set(0, yaw, 0);
        dynamicCones.push({
          mesh: g,
          homeX: x, homeY: y, homeZ: z, homeYaw: yaw,
          x, y, z,
          vx: 0, vy: 0, vz: 0,
          rx: 0, ry: yaw, rz: 0,
          avx: 0, avy: 0, avz: 0,
          hit: false,
          hitCooldown: 0,
          respawnTimer: 0
        });
      }

      function resetAllCones() {
        for (let i = 0; i < dynamicCones.length; i++) {
          const c = dynamicCones[i];
          c.x = c.homeX; c.y = c.homeY; c.z = c.homeZ;
          c.vx = 0; c.vy = 0; c.vz = 0;
          c.rx = 0; c.ry = c.homeYaw; c.rz = 0;
          c.avx = 0; c.avy = 0; c.avz = 0;
          c.hit = false;
          c.hitCooldown = 0;
          c.respawnTimer = 0;
          c.mesh.position.set(c.homeX, c.homeY, c.homeZ);
          c.mesh.rotation.set(0, c.homeYaw, 0);
        }
      }

      function spawnConePack(samples, u, halfW, pattern, latFrac) {
        const si = Math.floor(u * SAMPLE_COUNT) % SAMPLE_COUNT;
        const s = samples[si];
        const yaw = Math.atan2(s.tan.x, s.tan.z);
        const centerLat = latFrac * halfW;
        const maxSafeLat = halfW - 2.2;
        const place = (latOff, fwdOff, beacon) => {
          const clampedLat = Math.max(-maxSafeLat, Math.min(maxSafeLat, centerLat + latOff));
          const x = s.pos.x + s.right.x * clampedLat + s.tan.x * fwdOff;
          const z = s.pos.z + s.right.z * clampedLat + s.tan.z * fwdOff;
          spawnInteractiveCone(x, s.pos.y, z, yaw, beacon);
        };
        if (pattern === 'wall') {
          for (let i = -3; i <= 3; i++) {
            place(i * 2.05, Math.abs(i) * 0.35, i === -3 || i === 0 || i === 3);
          }
        } else if (pattern === 'wedge') {
          place(0, -3.2, true);
          place(-1.8, -1.0, false); place(1.8, -1.0, false);
          place(-3.6, 1.4, true); place(0, 1.4, false); place(3.6, 1.4, true);
        } else if (pattern === 'double') {
          for (let i = 0; i < 4; i++) {
            const off = (i - 1.5) * 2.55;
            place(off, -2.0, i === 0 || i === 3);
            place(off + 1.15, 2.2, i === 1);
          }
        } else if (pattern === 'slalom') {
          for (let k = -2; k <= 2; k++) {
            const sIdx = (si + k * 2 + SAMPLE_COUNT) % SAMPLE_COUNT;
            const sk = samples[sIdx];
            const slYaw = Math.atan2(sk.tan.x, sk.tan.z);
            const sLat = Math.max(-maxSafeLat, Math.min(maxSafeLat, centerLat + k * 2.35));
            spawnInteractiveCone(
              sk.pos.x + sk.right.x * sLat,
              sk.pos.y,
              sk.pos.z + sk.right.z * sLat,
              slYaw,
              k === -2 || k === 2
            );
          }
        } else {
          // cluster (6 staggered cones)
          place(0, -2.1, true);
          place(-2.1, -0.5, false); place(2.1, -0.5, false);
          place(-1.1, 1.7, false); place(1.1, 1.7, false);
          place(0, 3.6, true);
        }
      }

      function buildObstacleVisual(type, halfW) {
        const root = new THREE.Group();
        const anim = {};
        if (type === 'cone') {
          // 3-Cone Professional Racing Chicane Cluster
          buildSingleCone(root, 0, 0.45, true);
          buildSingleCone(root, -1.05, -0.45, false);
          buildSingleCone(root, 1.05, -0.45, false);
        } else if (type === 'barrier') {
          // Concrete Jersey Barrier + Hazard Stripe Plate + Steel Rail + Twin Red Strobes
          addObsPart(root, OBS_GEO.jersey, OBS_MAT.concrete, 0, 0.06, 0);
          addObsPart(root, OBS_GEO.hazardPanel, OBS_MAT.hazard, 0, 0.76, 0.40);
          addObsPart(root, OBS_GEO.hazardPanel, OBS_MAT.hazard, 0, 0.76, -0.40);
          addObsPart(root, OBS_GEO.railBar, OBS_MAT.steel, 0, 1.66, 0);
          [-2.8, 0, 2.8].forEach(bx => addObsPart(root, OBS_GEO.bracket, OBS_MAT.steel, bx, 1.54, 0));
          addObsPart(root, OBS_GEO.beaconBulb, OBS_MAT.redStrobe, -3.05, 1.86, 0);
          addObsPart(root, OBS_GEO.beaconBulb, OBS_MAT.redStrobe, 3.05, 1.86, 0);
        } else if (type === 'bumper') {
          // Energy Kinetic Pinball Bumper Pillar
          addObsPart(root, OBS_GEO.bumperBase, OBS_MAT.steel, 0, 0.14, 0);
          addObsPart(root, OBS_GEO.bumperCore, OBS_MAT.cyanCore, 0, 1.18, 0);
          addObsPart(root, OBS_GEO.bumperRing, OBS_MAT.cyanGlow, 0, 0.78, 0, Math.PI / 2, 0, 0);
          addObsPart(root, OBS_GEO.bumperRing, OBS_MAT.cyanGlow, 0, 1.54, 0, Math.PI / 2, 0, 0);
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2;
            addObsPart(root, OBS_GEO.bumperFin, OBS_MAT.steel, Math.cos(a) * 1.18, 1.18, Math.sin(a) * 1.18, 0, -a, 0);
          }
          addObsPart(root, OBS_GEO.bumperCap, OBS_MAT.cyanGlow, 0, 2.18, 0);
          anim.halo = addObsPart(root, OBS_GEO.bumperHalo, OBS_MAT.cyanGlow, 0, 1.18, 0, Math.PI / 2 + 0.25, 0, 0);
        } else if (type === 'slow') {
          // EMP Slow-Zone Rumble Mat + Corner Pylons + Scanning Laser Bar
          addObsPart(root, OBS_GEO.slowBorder, OBS_MAT.slowFrame, 0, 0.08, 0);
          addObsPart(root, OBS_GEO.slowMat, OBS_MAT.slowSurf, 0, 0.14, 0);
          [[-3.65, -5.2], [3.65, -5.2], [-3.65, 5.2], [3.65, 5.2]].forEach(([px, pz]) => {
            addObsPart(root, OBS_GEO.slowPylon, OBS_MAT.steel, px, 0.44, pz);
            addObsPart(root, OBS_GEO.beaconBulb, OBS_MAT.violetGlow, px, 0.94, pz);
          });
          anim.scanBar = addObsPart(root, OBS_GEO.slowBar, OBS_MAT.violetGlow, 0, 0.38, 0);
        } else if (type === 'sweeper') {
          // Monorail Armored Sweeper Gate (anchor rail stays fixed while carriage slides!)
          const carriage = new THREE.Group();
          addObsPart(carriage, OBS_GEO.sweeperCarriage, OBS_MAT.steel, 0, 0.98, 0);
          addObsPart(carriage, OBS_GEO.sweeperFace, OBS_MAT.hazard, 0, 1.02, 0.61);
          addObsPart(carriage, OBS_GEO.sweeperFace, OBS_MAT.hazard, 0, 1.02, -0.61);
          [-2.0, 0, 2.0].forEach(bx => addObsPart(carriage, OBS_GEO.sweeperBlade, OBS_MAT.amberStrobe, bx, 0.98, 0));
          addObsPart(carriage, OBS_GEO.beaconBulb, OBS_MAT.amberStrobe, -2.5, 1.92, 0);
          addObsPart(carriage, OBS_GEO.beaconBulb, OBS_MAT.amberStrobe, 2.5, 1.92, 0);
          anim.carriage = carriage;
          // Static track rail + anchor posts across full road width
          const rail = addObsPart(root, OBS_GEO.sweeperTrack, OBS_MAT.steel, 0, 0.16, 0);
          rail.scale.x = halfW * 2 - 1.2;
          addObsPart(root, OBS_GEO.sweeperPost, OBS_MAT.steel, -halfW + 0.85, 1.18, 0);
          addObsPart(root, OBS_GEO.sweeperPost, OBS_MAT.steel, halfW - 0.85, 1.18, 0);
          addObsPart(root, OBS_GEO.beaconBulb, OBS_MAT.amberStrobe, -halfW + 0.85, 2.48, 0);
          addObsPart(root, OBS_GEO.beaconBulb, OBS_MAT.amberStrobe, halfW - 0.85, 2.48, 0);
          root.add(carriage);
        }
        return { root, anim };
      }

      function clearObstacles() {
        while (obstacleGroup.children.length > 0) {
          obstacleGroup.remove(obstacleGroup.children[0]);
        }
        trackObstacles.length = 0;
        dynamicCones.length = 0;
      }

      function rebuildObstacles(samples, halfW) {
        clearObstacles();
        const isCountry = state.presetKey === 'countryside';
        const conePacks = isCountry
          ? [
              { u: 0.11, pattern: 'wall',    lat: -0.22 },
              { u: 0.19, pattern: 'slalom',  lat: 0.10 },
              { u: 0.35, pattern: 'double',  lat: 0.05 },
              { u: 0.56, pattern: 'wedge',   lat: 0.25 },
              { u: 0.65, pattern: 'cluster', lat: -0.28 },
              { u: 0.80, pattern: 'wall',    lat: 0.18 }
            ]
          : [
              { u: 0.13, pattern: 'wall',    lat: 0.16 },
              { u: 0.28, pattern: 'double',  lat: -0.10 },
              { u: 0.49, pattern: 'wedge',   lat: 0.14 },
              { u: 0.69, pattern: 'slalom',  lat: -0.08 },
              { u: 0.91, pattern: 'cluster', lat: 0.20 }
            ];
        conePacks.forEach(p => spawnConePack(samples, p.u, halfW, p.pattern, p.lat));

        const layout = isCountry
          ? [
              { u: 0.22, type: 'barrier', lat: 0.38 },
              { u: 0.31, type: 'slow',    lat: -0.20 },
              { u: 0.40, type: 'bumper',  lat: 0.0 },
              { u: 0.50, type: 'sweeper', lat: 0.0, amp: 0.54, spd: 1.55 },
              { u: 0.69, type: 'barrier', lat: -0.36 },
              { u: 0.76, type: 'slow',    lat: 0.25 },
              { u: 0.84, type: 'bumper',  lat: -0.28 },
              { u: 0.92, type: 'sweeper', lat: 0.0, amp: 0.52, spd: 1.85 }
            ]
          : [
              { u: 0.24, type: 'barrier', lat: -0.36 },
              { u: 0.33, type: 'bumper',  lat: 0.15 },
              { u: 0.44, type: 'sweeper', lat: 0.0, amp: 0.52, spd: 1.45 },
              { u: 0.54, type: 'slow',    lat: -0.22 },
              { u: 0.63, type: 'barrier', lat: 0.36 },
              { u: 0.75, type: 'bumper',  lat: -0.20 },
              { u: 0.86, type: 'sweeper', lat: 0.0, amp: 0.54, spd: 1.75 }
            ];

        layout.forEach((def, idx) => {
          const si = Math.floor(def.u * SAMPLE_COUNT) % SAMPLE_COUNT;
          const s = samples[si];
          const yaw = Math.atan2(s.tan.x, s.tan.z);
          const baseLat = def.type === 'sweeper' ? 0 : def.lat * halfW;

          const { root, anim } = buildObstacleVisual(def.type, halfW);
          root.position.set(
            s.pos.x + s.right.x * baseLat,
            s.pos.y,
            s.pos.z + s.right.z * baseLat
          );
          root.rotation.y = yaw;
          obstacleGroup.add(root);

          trackObstacles.push({
            type: def.type,
            root,
            anim,
            baseX: s.pos.x,
            baseZ: s.pos.z,
            rightX: s.right.x,
            rightZ: s.right.z,
            amp: (def.amp || 0) * halfW,
            spd: def.spd || 0,
            phase: idx * 1.15,
            hitHalfW: def.type === 'cone' ? 2.1 : (def.type === 'bumper' ? 2.4 : (def.type === 'slow' ? 4.4 : 3.9)),
            hitHalfZ: def.type === 'slow' ? 6.0 : 2.1,
            x: root.position.x,
            y: s.pos.y,
            z: root.position.z
          });
        });
      }

      function updateObstacles(tSec, dt) {
        if (obstacleCooldown > 0) obstacleCooldown -= dt;
        if (coneSfxCooldown > 0) coneSfxCooldown -= dt;
        if (coneBannerCooldown > 0) coneBannerCooldown -= dt;
        // Scroll EMP slow-zone chevron texture & pulse strobes
        obsSlowTex.offset.y += dt * 1.45;
        const pulse = Math.sin(tSec * 8.5) > 0;
        OBS_MAT.redStrobe.emissiveIntensity = pulse ? 3.2 : 0.45;
        OBS_MAT.amberStrobe.emissiveIntensity = pulse ? 0.55 : 2.9;

        const isRace = gameScreen === 'race';
        const carPhys = APEX_CAR_META[selectedCarIdx].phys;
        const carFwdX = Math.sin(car.heading);
        const carFwdZ = Math.cos(car.heading);

        // Interactive flying cone physics (per-cone tumble, bounce, respawn)
        for (let i = 0; i < dynamicCones.length; i++) {
          const c = dynamicCones[i];
          if (c.hitCooldown > 0) c.hitCooldown -= dt;
          if (c.hit) {
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.z += c.vz * dt;
            c.vy -= 38 * dt;
            c.rx += c.avx * dt;
            c.ry += c.avy * dt;
            c.rz += c.avz * dt;
            const floorY = c.homeY + 0.08;
            if (c.y < floorY) {
              c.y = floorY;
              if (Math.abs(c.vy) > 2.2) {
                c.vy = Math.abs(c.vy) * 0.42;
              } else {
                c.vy = 0;
              }
              const gDamp = Math.exp(-3.6 * dt);
              c.vx *= gDamp; c.vz *= gDamp;
              const rDamp = Math.exp(-3.0 * dt);
              c.avx *= rDamp; c.avy *= rDamp; c.avz *= rDamp;
            } else {
              const aDamp = Math.exp(-0.35 * dt);
              c.vx *= aDamp; c.vz *= aDamp;
            }
            c.mesh.position.set(c.x, c.y, c.z);
            c.mesh.rotation.set(c.rx, c.ry, c.rz);
            c.respawnTimer -= dt;
            if (c.respawnTimer <= 0) {
              c.x = c.homeX; c.y = c.homeY; c.z = c.homeZ;
              c.vx = 0; c.vy = 0; c.vz = 0;
              c.rx = 0; c.ry = c.homeYaw; c.rz = 0;
              c.avx = 0; c.avy = 0; c.avz = 0;
              c.hit = false; c.hitCooldown = 0;
              c.mesh.position.set(c.homeX, c.homeY, c.homeZ);
              c.mesh.rotation.set(0, c.homeYaw, 0);
            }
          }
          if (!isRace || c.hitCooldown > 0) continue;
          const dx = c.x - car.x, dz = c.z - car.z;
          const distSq = dx * dx + dz * dz;
          if (distSq < 4.6 && Math.abs(car.y - c.y) < 2.6) {
            const dist = Math.sqrt(distSq) || 0.001;
            const ox = dx / dist, oz = dz / dist;
            const spd = Math.max(20, Math.abs(car.speed));
            const moveSign = car.speed >= -2 ? 1 : -1;
            c.vx = carFwdX * moveSign * spd * (0.95 + Math.random() * 0.45) + ox * (10 + Math.random() * 14);
            c.vz = carFwdZ * moveSign * spd * (0.95 + Math.random() * 0.45) + oz * (10 + Math.random() * 14);
            c.vy = 10 + Math.min(18, spd * 0.24) + Math.random() * 6;
            c.avx = (Math.random() - 0.5) * 20;
            c.avy = (Math.random() - 0.5) * 16;
            c.avz = (Math.random() - 0.5) * 20;
            c.hit = true;
            c.hitCooldown = 0.45;
            c.respawnTimer = 7.5;
            car.speed *= 0.985;
            car.roll += (Math.random() > 0.5 ? 1 : -1) * 0.03;
            if (coneSfxCooldown <= 0) {
              coneSfxCooldown = 0.09;
              playSFX('land');
            }
            if (coneBannerCooldown <= 0) {
              coneBannerCooldown = 1.1;
              showBanner('CONE SMASH');
            }
          }
        }

        for (let i = 0; i < trackObstacles.length; i++) {
          const o = trackObstacles[i];
          if (o.type === 'sweeper' && o.anim.carriage) {
            const lat = Math.sin(tSec * o.spd + o.phase) * o.amp;
            o.anim.carriage.position.x = -lat; // local X is aligned with -right
            o.x = o.baseX + o.rightX * lat;
            o.z = o.baseZ + o.rightZ * lat;
          } else if (o.type === 'bumper' && o.anim.halo) {
            o.anim.halo.rotation.z = tSec * 2.2 + o.phase;
            o.anim.halo.position.y = 1.2 + Math.sin(tSec * 3.5 + o.phase) * 0.22;
          } else if (o.type === 'slow' && o.anim.scanBar) {
            o.anim.scanBar.position.z = Math.sin(tSec * 3.2 + o.phase) * 4.4;
          }
          if (!isRace) continue;
          const dx = car.x - o.x, dz = car.z - o.z;
          const distSq = dx * dx + dz * dz;
          const maxR = Math.max(o.hitHalfW, o.hitHalfZ) + 1.0;
          if (distSq > maxR * maxR || Math.abs(car.y - o.y) > 3.2) continue;

          if (o.type === 'slow') {
            const damp = carPhys.roughResist >= 0.99 ? 1.0 : (0.72 + (carPhys.roughResist - 0.70) * 0.65);
            car.speed *= Math.pow(damp, dt * 6);
            if (car.speed > 12 && carPhys.roughResist < 0.99) {
              car.y += Math.sin(tSec * 42) * 0.08;
            }
          } else if (obstacleCooldown <= 0) {
            obstacleCooldown = 0.45;
            if (o.type === 'cone') {
              car.speed *= 0.80;
              car.roll += (Math.random() > 0.5 ? 1 : -1) * 0.14;
              showBanner('CONE HIT');
            } else if (o.type === 'barrier' || o.type === 'sweeper') {
              const pushSign = ((car.x - o.x) * o.rightX + (car.z - o.z) * o.rightZ) >= 0 ? 1 : -1;
              car.wallBounceVel = pushSign * (14 + Math.min(12, Math.abs(car.speed) * 0.2));
              car.speed *= 0.56;
              car.roll += -pushSign * 0.18;
              playSFX('land');
              showBanner('BARRIER HIT');
            } else if (o.type === 'bumper') {
              const pushSign = ((car.x - o.x) * o.rightX + (car.z - o.z) * o.rightZ) >= 0 ? 1 : -1;
              car.wallBounceVel = pushSign * 24;
              car.speed *= 0.76;
              playSFX('land');
              showBanner('BUMPER BOUNCE');
            }
          }
        }
      }

      const hudEl = {
        speed: document.getElementById('val-speed'),
        boostBar: document.getElementById('boost-bar'),
        boostLabel: document.getElementById('boost-label'),
        slot1: document.getElementById('boost-slot-1'),
        slot2: document.getElementById('boost-slot-2'),
        lap: document.getElementById('val-lap'),
        time: document.getElementById('val-time'),
        best: document.getElementById('val-best'),
        cp: document.getElementById('val-cp')
      };
      const hudPrev = { spd: -1, bar: -1, stk: -1, lap: -1, best: null, cp: -1, time: '' };

      function updateHUD() {
        const spd = Math.round(Math.abs(car.speed) * 3.1);
        if (spd !== hudPrev.spd) { hudPrev.spd = spd; hudEl.speed.textContent = spd; }
        const bar = Math.round(Math.min(100, car.boostGauge) * 2) * 0.5;
        if (bar !== hudPrev.bar) { hudPrev.bar = bar; hudEl.boostBar.style.width = `${bar}%`; }
        if (car.boostStocks !== hudPrev.stk) {
          hudPrev.stk = car.boostStocks;
          hudEl.boostLabel.textContent = `BOOST ${car.boostStocks}/2`;
          hudEl.slot1.classList.toggle('filled', car.boostStocks >= 1);
          hudEl.slot2.classList.toggle('filled', car.boostStocks >= 2);
        }
        if (car.lap !== hudPrev.lap) { hudPrev.lap = car.lap; hudEl.lap.textContent = car.lap; }
        const timeStr = formatTime(car.lapTime);
        if (timeStr !== hudPrev.time) { hudPrev.time = timeStr; hudEl.time.textContent = timeStr; }
        if (car.bestLap !== hudPrev.best) {
          hudPrev.best = car.bestLap;
          hudEl.best.textContent = car.bestLap ? formatTime(car.bestLap) : '--:--.--';
        }
        const cpCount = (car.checkpoints[0] ? 1 : 0) + (car.checkpoints[1] ? 1 : 0) + (car.checkpoints[2] ? 1 : 0) + (car.checkpoints[3] ? 1 : 0);
        if (cpCount !== hudPrev.cp) { hudPrev.cp = cpCount; hudEl.cp.textContent = `${cpCount} / 4`; }
      }

      function updateDriving(dt) {
        if (raceCountdown > 0) {
          raceCountdown -= dt;
          if (raceCountdown <= 0) {
            raceCountdown = 0;
            lastCountdownStep = 0;
            triggerCountdownVisual('GO');
            playSFX('go');
          } else {
            const step = Math.ceil(raceCountdown); // 3 -> 2 -> 1
            if (step !== lastCountdownStep) {
              lastCountdownStep = step;
              triggerCountdownVisual(step);
              playSFX('count');
            }
          }
          car.speed = 0;
          syncCarTransform();
          const camYaw0 = car.heading;
          _desiredCamPos.set(car.x - Math.sin(camYaw0) * 10.2, car.y + 4.0, car.z - Math.cos(camYaw0) * 10.2);
          _desiredLook.set(car.x + Math.sin(car.heading) * 6.5, car.y + 1.5, car.z + Math.cos(car.heading) * 6.5);
          camState.pos.lerp(_desiredCamPos, Math.min(1, 7.5 * dt));
          camState.look.lerp(_desiredLook, Math.min(1, 10 * dt));
          camera.position.copy(camState.pos);
          camera.lookAt(camState.look);
          if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); }
          updateHUD();
          drawMinimap();
          return;
        }

        const brake = keys.down || touchInput.down;
        const gas = keys.up || (isMobileDevice && !brake);
        const steerIn = (keys.left || touchInput.left ? 1 : 0) - (keys.right || touchInput.right ? 1 : 0);
        const driftKey = keys.drift || touchInput.drift;

        car.lapTime += dt;
        if (car.padCooldown > 0) car.padCooldown -= dt;
        if (car.miniTurboTimer > 0) car.miniTurboTimer -= dt;
        if (car.padBoostTimer > 0) car.padBoostTimer -= dt;
        if (car.activeBoostTimer > 0) car.activeBoostTimer -= dt;

        const info = getContinuousTrackInfo(car.x, car.z, car.lastTrackIdx);
        const halfW = state.track.width * 0.5;
        const onMainRoad = !!info;
        if (info) car.lastTrackIdx = info.idx;

        const carPhys = APEX_CAR_META[selectedCarIdx].phys;
        const isBoosting = car.activeBoostTimer > 0 || car.padBoostTimer > 0 || car.miniTurboTimer > 0;
        const baseMaxSpeed = carPhys.maxSpeed;
        const maxSpeed = isBoosting ? (carPhys.maxSpeed + carPhys.boostPower) : baseMaxSpeed;

        // Chargeable 2-Stock Booster Gauge (scaled per car!)
        if (car.speed > 22 && !car.isAirborne) {
          addBoostGauge(2.4 * carPhys.boostCharge * dt);
        }

        let slopeAccel = 0;
        const activeTan = onMainRoad && info ? info.tan : null;
        if (!car.isAirborne && activeTan) {
          const fwdX = Math.sin(car.heading);
          const fwdZ = Math.cos(car.heading);
          const align = fwdX * activeTan.x + fwdZ * activeTan.z;
          slopeAccel = -(activeTan.y * align) * 22;
        }

        if (gas) {
          const acc = isBoosting ? carPhys.accel * 1.65 : carPhys.accel;
          car.speed += (acc + slopeAccel) * dt;
        } else if (brake) {
          if (car.speed > 2) car.speed -= 70 * dt;
          else car.speed -= 28 * dt;
        } else {
          const drag = 15;
          if (Math.abs(car.speed) < 0.8) car.speed = 0;
          else car.speed -= Math.sign(car.speed) * drag * dt;
          car.speed += slopeAccel * dt;
        }

        if (car.speed > maxSpeed) car.speed += (maxSpeed - car.speed) * Math.min(1, 5 * dt);
        if (car.speed < -24) car.speed = -24;

        // Smooth Arcade Drift Physics with Instant S-Corner Switching & Analog Steering
        const steerMag = Math.abs(steerIn);
        const steerSign = steerMag > 0.15 ? Math.sign(steerIn) : 0;
        const canDrift = !car.isAirborne && driftKey && car.speed > 18;
        if (canDrift) {
          if (!car.isDrifting) {
            car.isDrifting = true;
            car.driftDir = steerSign;
            car.driftSwitchTimer = 0;
          } else if (car.driftDir === 0 && steerSign !== 0) {
            car.driftDir = steerSign;
            car.driftSwitchTimer = 0;
          }
          if (car.driftDir !== 0) {
            car.driftTimer += dt;
            addBoostGauge(24 * carPhys.boostCharge * dt);
            // S-Corner Instant Switch: holding opposite direction flips drift side smoothly
            if (steerSign === -car.driftDir && steerMag > 0.35) {
              car.driftSwitchTimer += dt;
              if (car.driftSwitchTimer >= 0.18) {
                car.driftDir = -car.driftDir;
                car.driftSwitchTimer = 0;
              }
            } else {
              car.driftSwitchTimer = 0;
            }
            const alignSteer = steerIn * car.driftDir;
            const targetSlip = car.driftDir * (0.30 + alignSteer * 0.12);
            car.driftAngle += (targetSlip - car.driftAngle) * Math.min(1, 8.5 * dt);
          } else {
            car.driftAngle *= Math.exp(-6 * dt);
          }
        } else {
          if (car.isDrifting) {
            car.isDrifting = false;
            car.driftDir = 0;
            car.driftTimer = 0;
            car.driftSwitchTimer = 0;
          }
          car.driftAngle *= Math.exp(-9 * dt);
          if (Math.abs(car.driftAngle) < 0.002) car.driftAngle = 0;
        }

        // Steering: analog-scaled arc during drift & normal driving
        const speedFactor = Math.min(1, Math.abs(car.speed) / 14);
        const revSign = car.speed >= -0.1 ? 1 : -1;
        const airSteerMult = car.isAirborne ? 0.35 : 1.0;
        if (car.isDrifting && car.driftDir !== 0) {
          const alignSteer = steerIn * car.driftDir;
          const baseDrift = carPhys.driftTurn * 0.50;
          const driftTurnRate = alignSteer >= 0
            ? (baseDrift + alignSteer * baseDrift * 1.10)
            : (baseDrift + alignSteer * baseDrift * 0.55);
          car.heading += car.driftDir * driftTurnRate * speedFactor * revSign * dt;
        } else {
          car.heading += steerIn * carPhys.turnRate * speedFactor * revSign * airSteerMult * dt;
        }

        // Smooth lateral slide direction + decaying wall bounce velocity (no teleport!)
        const moveAngle = car.heading - car.driftAngle * 0.28;
        car.x += Math.sin(moveAngle) * car.speed * dt;
        car.z += Math.cos(moveAngle) * car.speed * dt;
        if (Math.abs(car.wallBounceVel) > 0.05 && info) {
          car.x += info.right.x * car.wallBounceVel * dt;
          car.z += info.right.z * car.wallBounceVel * dt;
          car.wallBounceVel *= Math.exp(-7.5 * dt);
        } else {
          car.wallBounceVel = 0;
        }

        // Re-query surface after XZ move
        const info2 = getContinuousTrackInfo(car.x, car.z, car.lastTrackIdx);
        const onMain2 = !!info2;
        if (info2) car.lastTrackIdx = info2.idx;

        // Unconditional Guardrail Containment + Smooth Velocity-Based Rebound
        if (info2) {
          const maxLat = Math.max(2, halfW - 1.05);
          if (info2.absLat > maxLat) {
            const sign = Math.sign(info2.lateral) || 1;
            const hitStrength = Math.min(1, Math.abs(car.speed) / 60);
            // Clamp flush to the rail (zero teleport jump!)
            car.x = info2.roadX + info2.right.x * (maxLat * sign);
            car.z = info2.roadZ + info2.right.z * (maxLat * sign);

            // Impart smooth inward rebound velocity that glides the car off the wall
            car.wallBounceVel = -sign * (10 + hitStrength * 14);

            // Gently deflect heading slightly inward toward the road direction
            const fwdX = Math.sin(car.heading);
            const fwdZ = Math.cos(car.heading);
            const intoWall = (fwdX * info2.right.x + fwdZ * info2.right.z) * sign;
            if (intoWall > 0) {
              const roadYaw = Math.atan2(info2.tan.x, info2.tan.z);
              let diff = roadYaw - car.heading;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              car.heading += diff * (0.22 + hitStrength * 0.18);
            }
            car.driftAngle *= -0.20;
            car.speed *= 0.90;
            if (hitStrength > 0.25) {
              car.roll += -sign * 0.12 * hitStrength;
            }
          }
        }

        // Unconditional Road Ground Y (never drops to 0 off elevated decks!)
        const targetGroundY = info2 ? info2.roadY : car.y;

        if (!car.isAirborne) {
          car.y = targetGroundY;
          car.vy = 0;
        } else {
          car.airTime += dt;
          car.vy -= 42 * dt;
          car.y += car.vy * dt;
          if (car.y <= targetGroundY) {
            car.y = targetGroundY;
            car.vy = 0;
            car.isAirborne = false;
            if (car.airTime > 0.38) {
              playSFX('land');
              showBanner(`AIR TIME ${car.airTime.toFixed(2)}s!`);
            }
            car.airTime = 0;
          }
        }

        // Pitch & Roll
        let targetPitch = 0;
        const tan2 = onMain2 && info2 ? info2.tan : null;
        if (!car.isAirborne && tan2) {
          const fwdX = Math.sin(car.heading);
          const fwdZ = Math.cos(car.heading);
          const align = fwdX * tan2.x + fwdZ * tan2.z;
          targetPitch = -Math.asin(Math.max(-0.85, Math.min(0.85, tan2.y * align)));
        } else if (car.isAirborne) {
          targetPitch = Math.max(-0.45, Math.min(0.45, -car.vy * 0.015));
        }
        car.pitch += (targetPitch - car.pitch) * Math.min(1, 10 * dt);
        const targetRoll = -steerIn * (car.isDrifting ? 0.14 : 0.06) * speedFactor;
        car.roll += (targetRoll - car.roll) * Math.min(1, 10 * dt);

        car.steerVisual += (steerIn * 0.44 - car.steerVisual) * Math.min(1, 12 * dt);
        car.wheelSpin += car.speed * dt * 1.45;
        if (currentApexCar) {
          const meta = APEX_CAR_META[selectedCarIdx];
          const targetMorph = isBoosting ? 1 : 0;
          apexRawMorph += (targetMorph - apexRawMorph) * Math.min(1, dt * 4.2);
          if (Math.abs(targetMorph - apexRawMorph) < 0.002) apexRawMorph = targetMorph;
          const m = apexRawMorph < 0.5
            ? 4 * apexRawMorph * apexRawMorph * apexRawMorph
            : 1 - Math.pow(-2 * apexRawMorph + 2, 3) / 2;

          const tSec = performance.now() * 0.001;
          const driftDir = car.isDrifting ? (car.driftAngle >= 0 ? 1 : -1) : 0;
          const animState = isBoosting ? 'boost' : (car.isDrifting ? (driftDir >= 0 ? 'driftLeft' : 'driftRight') : (steerIn > 0 ? 'turnLeft' : (steerIn < 0 ? 'turnRight' : (Math.abs(car.speed) > 1 ? 'drive' : 'idle'))));

          syncCarTransform();
          currentApexCar.update(dt, tSec, animState, m, steerIn, driftDir);

          // Wheel spin, front steer, 4WS/6x6 rear steer & cockpit steering wheel
          currentApexCar.wheels.forEach(w => { w.spinGroup.rotation.x = car.wheelSpin; });
          const frontSteer = car.isDrifting ? (steerIn * 0.56 - driftDir * 0.22) : car.steerVisual;
          currentApexCar.frontSteerPivots.forEach(p => { p.rotation.y = frontSteer; });
          const rearSteer = car.isDrifting ? (driftDir * 0.26) : (-car.steerVisual * 0.16);
          currentApexCar.rearSteerPivots.forEach(p => { p.rotation.y = rearSteer; });
          if (currentApexCar.steeringWheel) {
            currentApexCar.steeringWheel.rotation.z = frontSteer * 1.9;
          }

          // Brake lights, turn signals & cherry-red brake rotors
          MAT.taillight.emissiveIntensity = brake ? 5.2 : 2.6;
          const blinkOn = Math.sin(tSec * Math.PI * 3.4) > 0;
          currentApexCar.leftSignals.forEach(mat => { mat.emissiveIntensity = (steerIn > 0 && blinkOn && !car.isDrifting) ? 4.2 : 0; });
          currentApexCar.rightSignals.forEach(mat => { mat.emissiveIntensity = (steerIn < 0 && blinkOn && !car.isDrifting) ? 4.2 : 0; });
          const heatTarget = (car.isDrifting || brake) ? (selectedCarIdx === 6 ? 0.0 : 1.35) : 0;
          currentApexCar.brakeDiscs.forEach(rm => { rm.emissiveIntensity += (heatTarget - rm.emissiveIntensity) * Math.min(1, dt * 4); });

          // Shock-diamond afterburner flames & dynamic underglow
          currentApexCar.flames.forEach((fl, idx) => {
            if (m > 0.10) {
              const flick = 0.85 + Math.sin(tSec * 48 + idx * 1.9) * 0.22;
              fl.scale.set(m * flick, m * flick, m * (0.90 + flick * 0.35));
            } else {
              fl.scale.set(0.001, 0.001, 0.001);
            }
          });

          // Zephyr H7 hover roll inversion
          if (selectedCarIdx === 6 && car.isDrifting) {
            car.roll += (car.driftDir * 0.22 - car.roll) * Math.min(1, 8 * dt);
          }
        }

        // Main Track Pads Check
        if (info2 && onMain2 && car.padCooldown <= 0 && !car.isAirborne) {
          for (let i = 0; i < state.track.pads.length; i++) {
            const pad = state.track.pads[i];
            if (uDistCircular(info2.u, pad.u) * state.totalLength < 7.5 && info2.absLat < halfW * 0.65) {
              car.padCooldown = 0.7;
              if (pad.type === 'jump') {
                car.isAirborne = true;
                car.vy = Math.max(19, Math.abs(car.speed) * 0.44);
                car.airTime = 0;
                playSFX('jump');
                showBanner('JUMP!');
              } else {
                car.padBoostTimer = 1.15;
                addBoostGauge(35);
                car.speed = Math.min(car.speed + 24, baseMaxSpeed + 38);
                playSFX('boostPad');
                showBanner('SPEED BOOST!');
              }
              break;
            }
          }
        }

        // Range-Crossing Checkpoints & Lap Logic
        if (info2) {
          const relU = (((info2.u - state.track.startU) % 1) + 1) % 1;
          const prevRelU = (((car.lastU - state.track.startU) % 1) + 1) % 1;
          const deltaU = relU - prevRelU;

          if (deltaU > 0 && deltaU < 0.45) {
            const cpTargets = [0.20, 0.45, 0.70, 0.90];
            for (let c = 0; c < 4; c++) {
              if (prevRelU <= cpTargets[c] && relU >= cpTargets[c]) {
                car.checkpoints[c] = true;
              }
            }
          }

          if (prevRelU > 0.80 && relU < 0.20 && car.checkpoints.every(Boolean)) {
            const finishedTime = car.lapTime;
            const reward = calcLapReward(finishedTime);
            if (mp.inRace) {
              broadcastRoom('mp_finish', { nick: player.nickname, lap: car.lap, time: finishedTime });
              if (!mp.finished) {
                mp.finished = true;
                const won = !mp.rivalFinished;
                showBanner(won ? `1ST VICTORY! ${formatTime(finishedTime)} +${reward.pts}P` : `2ND FINISH ${formatTime(finishedTime)} +${reward.pts}P`);
              }
            } else if (car.bestLap === null || finishedTime < car.bestLap) {
              car.bestLap = finishedTime;
              showBanner(`NEW BEST ${formatTime(car.bestLap)}  +${reward.pts}P`);
            } else {
              showBanner(`LAP ${car.lap}  +${reward.pts}P (${reward.rank})`);
            }
            playSFX('lap');
            recordLapCompletion(finishedTime, reward);
            car.lap += 1;
            car.lapTime = 0;
            car.checkpoints = [false, false, false, false];
          }
          car.lastU = info2.u;
        }

        // Road Skidmarks + Bespoke APEX Drift Smoke / Dirt / Gravel Dust & Sparks
        const visualYaw = car.heading + car.driftAngle;
        const sinY = Math.sin(visualYaw), cosY = Math.cos(visualYaw);
        if (car.isDrifting && car.driftDir !== 0 && !car.isAirborne && car.speed > 18) {
          const smokeColors = [0xf8fafc, 0xc084fc, 0xdbeafe, 0xede9fe, 0x64748b, 0x4b5563, 0x22d3ee, 0xc29b61, 0xfef08a, 0x9ca3af];
          const smokeSizes = [1.0, 1.2, 0.9, 1.65, 0.7, 1.55, 0.8, 1.6, 1.15, 1.5];
          const sparkColors = [0xfde047, 0x22d3ee, 0x93c5fd, 0xffaa33, 0xfacc15, 0xff5500, 0x22d3ee, 0xf97316, 0xfde047, 0xf59e0b];
          const isCountry = state.track.themeType === 'countryside';
          const pMult = isMobileDevice ? 0.52 : 1.0;
          [-1.08, 1.08].forEach(sx => {
            const rx = car.x + cosY * sx - sinY * 1.45;
            const rz = car.z - sinY * sx - cosY * 1.45;
            if (selectedCarIdx !== 6 && (!isMobileDevice || Math.random() < 0.6)) spawnSkid(rx, car.y, rz, visualYaw, car.pitch);
            _driftPos.set(rx, car.y + 0.25, rz);
            if (selectedCarIdx === 6) {
              if (Math.random() < 0.65 * pMult) {
                _driftVel.set(-car.driftDir * 2.2, 0.25, -sinY * 1.2);
                spawnSmoke(_driftPos, _driftVel, 0x22d3ee, 0.85, 0.52, 0.2);
              }
            } else {
              if (Math.random() < 0.72 * pMult) {
                const dustColor = isCountry ? 0xc29b61 : smokeColors[selectedCarIdx];
                _driftVel.set(-cosY * car.driftDir * (1.8 + Math.random() * 1.6), 0.55 + Math.random() * 0.65, sinY * car.driftDir * (1.8 + Math.random() * 1.6));
                spawnSmoke(_driftPos, _driftVel, dustColor, smokeSizes[selectedCarIdx] * 1.05, 0.52, 0.68);
              }
              const sparkChance = (selectedCarIdx === 4 ? 0.85 : 0.42) * pMult;
              if (Math.random() < sparkChance) {
                _driftVel.set(-cosY * car.driftDir * (2.6 + Math.random() * 2.4) - sinY * 1.5, 1.5 + Math.random() * 1.8, sinY * car.driftDir * (2.6 + Math.random() * 2.4) - cosY * 1.5);
                spawnSpark(_driftPos, _driftVel, sparkColors[selectedCarIdx]);
              }
            }
          });
        }

        syncCarTransform();

        // Steady Chase Camera (zero-allocation)
        const camYaw = car.heading + car.driftAngle * 0.25;
        _desiredCamPos.set(car.x - Math.sin(camYaw) * 10.2, car.y + 4.0, car.z - Math.cos(camYaw) * 10.2);
        _desiredLook.set(car.x + Math.sin(car.heading) * 6.5, car.y + 1.5, car.z + Math.cos(car.heading) * 6.5);
        camState.pos.lerp(_desiredCamPos, Math.min(1, 7.5 * dt));
        camState.look.lerp(_desiredLook, Math.min(1, 10 * dt));
        camera.position.copy(camState.pos);
        camera.lookAt(camState.look);

        if (camera.fov !== 60) {
          camera.fov = 60;
          camera.updateProjectionMatrix();
        }

        if (audio.ready && state.soundOn) {
          const aMeta = APEX_CAR_META[selectedCarIdx].audio;
          const spd = Math.abs(car.speed);
          const rpm = aMeta.base + spd * (1.85 + aMeta.base * 0.008) * (isBoosting ? (aMeta.boostMult * 0.58) : 1.0);
          audio.engOsc1.frequency.setTargetAtTime(rpm, audio.ctx.currentTime, 0.05);
          audio.engOsc2.frequency.setTargetAtTime(rpm * aMeta.harm, audio.ctx.currentTime, 0.05);
          audio.engGain.gain.setTargetAtTime(0.18 + Math.min(0.2, spd / 280), audio.ctx.currentTime, 0.05);
          audio.skidGain.gain.setTargetAtTime(car.isDrifting && !car.isAirborne ? 0.24 : 0, audio.ctx.currentTime, 0.04);
          audio.boostGain.gain.setTargetAtTime(isBoosting ? 0.30 : 0, audio.ctx.currentTime, 0.05);
        }

        // Dirty-checked HUD updates (zero unnecessary DOM writes)
        updateHUD();
        drawMinimap();
      }

      function formatTime(sec) {
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        const cs = Math.floor((sec * 100) % 100);
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
      }

      /* =========================================================
         11. MINIMAP HUD RENDERER
         ========================================================= */
      const mmCanvas = document.getElementById('minimap-canvas');
      const mmCtx = mmCanvas.getContext('2d');
      const mmBgCanvas = document.createElement('canvas');
      mmBgCanvas.width = mmCanvas.width;
      mmBgCanvas.height = mmCanvas.height;
      const mmBgCtx = mmBgCanvas.getContext('2d');
      const mmMetrics = { minX: 0, minZ: 0, scale: 1, ox: 0, oz: 0, dirty: true };

      function rebuildMinimapCache() {
        const W = mmBgCanvas.width, H = mmBgCanvas.height;
        mmBgCtx.clearRect(0, 0, W, H);
        if (!state.samples.length) return;

        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const s of state.samples) {
          if (s.pos.x < minX) minX = s.pos.x;
          if (s.pos.x > maxX) maxX = s.pos.x;
          if (s.pos.z < minZ) minZ = s.pos.z;
          if (s.pos.z > maxZ) maxZ = s.pos.z;
        }
        const pad = 22;
        const span = Math.max(maxX - minX, maxZ - minZ, 1);
        const scale = (W - pad * 2) / span;
        const ox = (W - (maxX - minX) * scale) * 0.5;
        const oz = (H - (maxZ - minZ) * scale) * 0.5;
        mmMetrics.minX = minX; mmMetrics.minZ = minZ;
        mmMetrics.scale = scale; mmMetrics.ox = ox; mmMetrics.oz = oz;
        mmMetrics.dirty = false;

        const mapX = x => ox + (x - minX) * scale;
        const mapZ = z => oz + (z - minZ) * scale;

        mmBgCtx.beginPath();
        state.samples.forEach((s, i) => {
          const mx = mapX(s.pos.x), mz = mapZ(s.pos.z);
          if (i === 0) mmBgCtx.moveTo(mx, mz);
          else mmBgCtx.lineTo(mx, mz);
        });
        mmBgCtx.closePath();
        mmBgCtx.strokeStyle = state.dark ? 'rgba(255,255,255,0.75)' : 'rgba(40,42,48,0.75)';
        mmBgCtx.lineWidth = 7;
        mmBgCtx.lineJoin = 'round';
        mmBgCtx.stroke();

        const st = getSampleAtU(state.track.startU);
        mmBgCtx.fillStyle = '#06D6A0';
        mmBgCtx.beginPath();
        mmBgCtx.arc(mapX(st.pos.x), mapZ(st.pos.z), 5, 0, Math.PI * 2);
        mmBgCtx.fill();
      }

      let lastMinimapTs = 0;
      function drawMinimap() {
        if (!state.samples.length) return;
        const now = performance.now();
        const minGap = isMobileDevice ? 58 : 32;
        if (!mmMetrics.dirty && (now - lastMinimapTs) < minGap) return;
        lastMinimapTs = now;
        if (mmMetrics.dirty) rebuildMinimapCache();
        mmCtx.clearRect(0, 0, mmCanvas.width, mmCanvas.height);
        mmCtx.drawImage(mmBgCanvas, 0, 0);

        const cx = mmMetrics.ox + (car.x - mmMetrics.minX) * mmMetrics.scale;
        const cz = mmMetrics.oz + (car.z - mmMetrics.minZ) * mmMetrics.scale;
        if (mp.inRace && mp.rival.active) {
          const rx = mmMetrics.ox + (mp.rival.x - mmMetrics.minX) * mmMetrics.scale;
          const rz = mmMetrics.oz + (mp.rival.z - mmMetrics.minZ) * mmMetrics.scale;
          mmCtx.fillStyle = '#E879F9';
          mmCtx.beginPath();
          mmCtx.arc(rx, rz, 6.2, 0, Math.PI * 2);
          mmCtx.fill();
          mmCtx.strokeStyle = '#FFFFFF';
          mmCtx.lineWidth = 2;
          mmCtx.stroke();
        }
        mmCtx.fillStyle = '#FF5A36';
        mmCtx.beginPath();
        mmCtx.arc(cx, cz, 6.5, 0, Math.PI * 2);
        mmCtx.fill();
        mmCtx.strokeStyle = '#FFFFFF';
        mmCtx.lineWidth = 2;
        mmCtx.stroke();
      }

      renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());

      /* =========================================================
         13. KEYBOARD & MOBILE MULTI-TOUCH CONTROLS
         ========================================================= */
      window.addEventListener('keydown', (e) => {
        const code = e.code;

        if (code === 'Escape') {
          if (gameScreen === 'howto') {
            setGameScreen('title');
          } else if (gameScreen === 'gift') {
            setGameScreen(giftReturnScreen);
          } else if (gameScreen === 'multi') {
            setGameScreen('title');
          } else if (gameScreen === 'race') {
            if (mp.inRace) {
              mp.inRace = false;
              disposeRivalCar();
              setGameScreen('multi');
            } else {
              setGameScreen('map');
            }
          } else if (gameScreen === 'car') {
            setGameScreen(carReturnScreen);
          } else if (gameScreen === 'map') {
            setGameScreen('title');
          }
          return;
        }

        if (gameScreen === 'gift' || gameScreen === 'multi') return;

        if (gameScreen === 'howto') {
          if (code === 'Enter' || code === 'Space') setGameScreen('title');
          return;
        }

        if (gameScreen === 'title') {
          if (code === 'Enter' || code === 'Space') { e.preventDefault(); setGameScreen('map'); }
          return;
        }
        if (gameScreen === 'map') {
          if (code === 'Enter') {
            if (!isCarOwned(selectedCarIdx)) selectCar(player.ownedCars[0] || 0, false);
            car.bestLap = getBestForMap(state.presetKey);
            setGameScreen('race');
          }
          return;
        }
        if (gameScreen === 'car') {
          if (code === 'ArrowLeft') selectCar(selectedCarIdx - 1, false);
          else if (code === 'ArrowRight') selectCar(selectedCarIdx + 1, false);
          else if (code === 'Enter') setGameScreen('race');
          return;
        }

        if (code === 'KeyW' || code === 'ArrowUp') keys.up = true;
        if (code === 'KeyS' || code === 'ArrowDown') keys.down = true;
        if (code === 'KeyA' || code === 'ArrowLeft') keys.left = true;
        if (code === 'KeyD' || code === 'ArrowRight') keys.right = true;
        if (code === 'ShiftLeft' || code === 'ShiftRight') keys.drift = true;
        if (code === 'ControlLeft' || code === 'ControlRight') {
          e.preventDefault();
          if (!e.repeat) triggerNitroBoost();
        }
        if (code === 'KeyR') recoverCarToNearestTrack();
      });

      window.addEventListener('keyup', (e) => {
        const code = e.code;
        if (code === 'KeyW' || code === 'ArrowUp') keys.up = false;
        if (code === 'KeyS' || code === 'ArrowDown') keys.down = false;
        if (code === 'KeyA' || code === 'ArrowLeft') keys.left = false;
        if (code === 'KeyD' || code === 'ArrowRight') keys.right = false;
        if (code === 'ShiftLeft' || code === 'ShiftRight') keys.drift = false;
      });

      // Mobile Touch Controls (bound cleanly, hidden on Desktop)
      const steerPad = document.getElementById('touch-steer-pad');
      const steerL = document.getElementById('steer-left');
      const steerR = document.getElementById('steer-right');
      let steerPointerId = null;

      function updateSteerFromX(clientX) {
        const rect = steerPad.getBoundingClientRect();
        const rel = (clientX - rect.left) / rect.width;
        touchInput.left = rel < 0.48;
        touchInput.right = rel > 0.52;
        steerL.classList.toggle('pressed', touchInput.left);
        steerR.classList.toggle('pressed', touchInput.right);
      }
      function clearSteer() {
        steerPointerId = null;
        touchInput.left = false;
        touchInput.right = false;
        steerL.classList.remove('pressed');
        steerR.classList.remove('pressed');
      }
      steerPad.addEventListener('pointerdown', (e) => {
        e.preventDefault(); initAudio();
        steerPointerId = e.pointerId;
        steerPad.setPointerCapture(e.pointerId);
        updateSteerFromX(e.clientX);
      });
      steerPad.addEventListener('pointermove', (e) => { if (e.pointerId === steerPointerId) updateSteerFromX(e.clientX); });
      steerPad.addEventListener('pointerup', (e) => { if (e.pointerId === steerPointerId) clearSteer(); });
      steerPad.addEventListener('pointercancel', (e) => { if (e.pointerId === steerPointerId) clearSteer(); });
      steerPad.addEventListener('lostpointercapture', clearSteer);

      function bindTouchBtn(id, prop, isTrigger = false) {
        const el = document.getElementById(id);
        const activeIds = new Set();
        const clearBtn = () => {
          activeIds.clear();
          if (!isTrigger) touchInput[prop] = false;
          el.classList.remove('pressed');
        };
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault(); initAudio();
          activeIds.add(e.pointerId);
          el.setPointerCapture(e.pointerId);
          el.classList.add('pressed');
          if (isTrigger) triggerNitroBoost();
          else touchInput[prop] = true;
        });
        const rel = (e) => {
          activeIds.delete(e.pointerId);
          if (activeIds.size === 0) clearBtn();
        };
        el.addEventListener('pointerup', rel);
        el.addEventListener('pointercancel', rel);
        el.addEventListener('lostpointercapture', clearBtn);
      }
      bindTouchBtn('tbtn-brake', 'down');
      bindTouchBtn('tbtn-drift', 'drift');
      bindTouchBtn('tbtn-boost', 'boost', true);

      /* =========================================================
         14. GAME FLOW, 3D GARAGE SHOWCASE & 3D CAR THUMBNAILS
         ========================================================= */
      let gameScreen = 'title'; // 'title' | 'map' | 'car' | 'race'
      let garageCarIdx = 0;
      let garagePreviewBoost = false;
      let garageMorph = 0;
      let garageAngle = 0.55;
      let garagePitch = 0.30;
      let garageDist = 6.8;
      let garageDistTarget = 6.8;
      let garageDragging = false;
      let garageIdleTimer = 0;
      let carThumbUrls = [];

      // Dedicated 3D Showroom Garage Stage (placed high away from track scenery)
      const GARAGE_POS = new THREE.Vector3(0, 600, 0);
      const garageStage = new THREE.Group();
      garageStage.position.copy(GARAGE_POS);
      scene.add(garageStage);

      const gFloorMat = new THREE.MeshStandardMaterial({ color: 0x101624, roughness: 0.25, metalness: 0.55 });
      const gPlatform = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.36, 48), gFloorMat);
      gPlatform.position.y = -0.18;
      gPlatform.receiveShadow = true;
      garageStage.add(gPlatform);

      const gRingMat = new THREE.MeshBasicMaterial({ color: 0x00F5D4, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
      const gRing = new THREE.Mesh(new THREE.RingGeometry(4.55, 4.78, 64), gRingMat);
      gRing.rotation.x = -Math.PI / 2;
      gRing.position.y = 0.02;
      garageStage.add(gRing);

      const gOuterRing = new THREE.Mesh(
        new THREE.RingGeometry(5.42, 5.56, 64),
        new THREE.MeshBasicMaterial({ color: 0xFF5A36, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      gOuterRing.rotation.x = -Math.PI / 2;
      gOuterRing.position.y = 0.02;
      garageStage.add(gOuterRing);

      const gKeyLight = new THREE.PointLight(0xFFF6E8, 2.2, 26);
      gKeyLight.position.set(5, 6.5, 6);
      const gFillLight = new THREE.PointLight(0x38BDF8, 1.8, 24);
      gFillLight.position.set(-6, 3.8, -4);
      const gRimLight = new THREE.PointLight(0xFF7B54, 1.6, 22);
      gRimLight.position.set(0, 4.5, -6.5);
      garageStage.add(gKeyLight, gFillLight, gRimLight);

      const garageCarSlot = new THREE.Group();
      garageCarSlot.scale.setScalar(1.42);
      garageStage.add(garageCarSlot);

      let garageShownCar = null;
      function showGarageCar(idx) {
        garageCarIdx = ((idx % APEX_CAR_BUILDERS.length) + APEX_CAR_BUILDERS.length) % APEX_CAR_BUILDERS.length;
        if (garageShownCar) garageCarSlot.remove(garageShownCar.group);
        if (!apexCarCache[garageCarIdx]) apexCarCache[garageCarIdx] = APEX_CAR_BUILDERS[garageCarIdx]();
        garageShownCar = apexCarCache[garageCarIdx];
        garageShownCar.body.position.set(0, 0, 0);
        garageShownCar.body.rotation.set(0, 0, 0);
        garageCarSlot.add(garageShownCar.group);
        syncStageInfoUI(garageCarIdx);
      }

      function syncStageInfoUI(idx) {
        const meta = APEX_CAR_META[idx];
        const numEl = document.getElementById('stage-car-num');
        const tierEl = document.getElementById('stage-car-tier');
        const nameEl = document.getElementById('stage-car-name');
        const clsEl = document.getElementById('stage-car-class');
        const tier = TIER_INFO[meta.tier || 1];
        if (numEl) numEl.textContent = `${meta.num} / 10`;
        if (tierEl) {
          tierEl.textContent = tier.label;
          tierEl.className = `tier-badge tier-${tier.key}`;
        }
        if (nameEl) nameEl.textContent = meta.name;
        if (clsEl) clsEl.textContent = `${meta.classTag} · ${meta.powertrain}`;
        const spd = document.getElementById('stat-spd');
        const hdl = document.getElementById('stat-hdl');
        const bst = document.getElementById('stat-bst');
        if (spd) spd.style.width = `${meta.stats.spd}%`;
        if (hdl) hdl.style.width = `${meta.stats.hdl}%`;
        if (bst) bst.style.width = `${meta.stats.bst}%`;
        const spdv = document.getElementById('stat-spd-val');
        const hdlv = document.getElementById('stat-hdl-val');
        const bstv = document.getElementById('stat-bst-val');
        if (spdv) spdv.textContent = meta.stats.spd;
        if (hdlv) hdlv.textContent = meta.stats.hdl;
        if (bstv) bstv.textContent = meta.stats.bst;
        gRingMat.color.setHex(meta.boostColor);
      }

      // Register shared car materials so car disposal never frees shared textures/materials
      registerSharedMats(MAT);

      function releaseUnusedCars(keepIdx) {
        for (let i = 0; i < apexCarCache.length; i++) {
          if (i === keepIdx || !apexCarCache[i]) continue;
          const unused = apexCarCache[i];
          if (unused.group.parent) unused.group.parent.remove(unused.group);
          disposeObjectTree(unused.group);
          apexCarCache[i] = null;
        }
      }

      function dataUrlToBlobUrl(dataUrl) {
        try {
          const [head, body] = dataUrl.split(',');
          const mime = (head.match(/:(.*?);/) || [])[1] || 'image/webp';
          const bin = atob(body);
          const buf = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
          return URL.createObjectURL(new Blob([buf], { type: mime }));
        } catch (e) {
          return dataUrl;
        }
      }

      function generateCarThumbnails() {
        const thumbW = 640, thumbH = 360;
        const prevSize = new THREE.Vector2();
        renderer.getSize(prevSize);
        const prevRatio = renderer.getPixelRatio();
        const prevTone = renderer.toneMapping;
        const prevExp = renderer.toneMappingExposure;
        const prevShadowAuto = renderer.shadowMap.autoUpdate;
        const prevEnv = scene.environment;

        // Revoke previous blob URLs if re-generated
        carThumbUrls.forEach(u => {
          if (u && u.startsWith('blob:')) URL.revokeObjectURL(u);
        });

        const thumbScene = new THREE.Scene();
        thumbScene.background = new THREE.Color(0x0d1424);
        thumbScene.environment = prevEnv;
        // Balanced studio lighting so bright/metallic cars never blow out to white
        const thHemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.58);
        const thKey = new THREE.DirectionalLight(0xfffaf0, 0.90);
        const thRim = new THREE.DirectionalLight(0x38bdf8, 0.52);
        thumbScene.add(thHemi, thKey, thRim);

        const thCam = new THREE.PerspectiveCamera(32, thumbW / thumbH, 0.1, 60);
        const camDir = new THREE.Vector3(0.72, 0.30, 0.78).normalize();
        const box = new THREE.Box3();
        const meshBox = new THREE.Box3();
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();

        const scratch = document.createElement('canvas');
        scratch.width = thumbW;
        scratch.height = thumbH;
        const sctx = scratch.getContext('2d');

        renderer.setPixelRatio(1);
        renderer.setSize(thumbW, thumbH, false);
        renderer.setViewport(0, 0, thumbW, thumbH);
        renderer.shadowMap.autoUpdate = false;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.88;

        carThumbUrls = [];
        for (let i = 0; i < APEX_CAR_BUILDERS.length; i++) {
          const meta = APEX_CAR_META[i];
          const tempCar = apexCarCache[i] || APEX_CAR_BUILDERS[i]();
          const prevPos = tempCar.group.position.clone();
          const prevRot = tempCar.group.rotation.clone();
          const prevScale = tempCar.group.scale.clone();

          tempCar.group.position.set(0, 0, 0);
          tempCar.group.rotation.set(0, 0, 0);
          tempCar.group.scale.set(1, 1, 1);
          tempCar.body.position.set(0, 0, 0);
          tempCar.body.rotation.set(0, 0, 0);
          tempCar.flames.forEach(fl => fl.scale.set(0.001, 0.001, 0.001));
          tempCar.update(0.016, 0, 'idle', 0, 0, 0);
          tempCar.group.updateMatrixWorld(true);

          // Exact bounding box across visible non-flame meshes for dead-center framing
          const flameSet = new Set(tempCar.flames);
          box.makeEmpty();
          tempCar.group.traverse(obj => {
            if (!obj.isMesh || !obj.visible || flameSet.has(obj)) return;
            if (obj.parent && flameSet.has(obj.parent)) return;
            meshBox.setFromObject(obj);
            if (isFinite(meshBox.min.x) && isFinite(meshBox.max.x)) box.union(meshBox);
          });
          if (box.isEmpty()) {
            center.set(0, 0.55, 0);
            size.set(2.2, 1.2, 4.6);
          } else {
            box.getCenter(center);
            box.getSize(size);
          }

          // Project car size onto camera axes so every vehicle fills the 16:9 card evenly
          const maxSpan = Math.max(size.x * 1.15, size.z * 0.92, size.y * 1.95);
          const vFov = THREE.MathUtils.degToRad(thCam.fov);
          const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * thCam.aspect);
          const fitDist = Math.max(
            (maxSpan * 0.56) / Math.tan(Math.min(vFov, hFov) * 0.5),
            size.y * 1.8
          ) * 0.86;

          thCam.position.copy(center).addScaledVector(camDir, fitDist);
          thCam.lookAt(center.x, center.y - size.y * 0.04, center.z);
          thKey.position.set(center.x + 5, center.y + 7, center.z + 6);
          thRim.position.set(center.x - 6, center.y + 3.5, center.z - 5);

          thumbScene.add(tempCar.group);
          renderer.render(thumbScene, thCam);
          thumbScene.remove(tempCar.group);

          sctx.clearRect(0, 0, thumbW, thumbH);
          sctx.drawImage(renderer.domElement, 0, 0, thumbW, thumbH);
          // Subtle color accent strip along bottom edge
          sctx.fillStyle = meta.color;
          sctx.fillRect(0, thumbH - 5, thumbW, 5);
          carThumbUrls.push(dataUrlToBlobUrl(scratch.toDataURL('image/webp', 0.86)));

          if (apexCarCache[i]) {
            tempCar.group.position.copy(prevPos);
            tempCar.group.rotation.copy(prevRot);
            tempCar.group.scale.copy(prevScale);
          } else {
            // Immediately free GPU memory for cars not currently selected
            disposeObjectTree(tempCar.group);
          }
        }

        // Release scratch canvas backing store
        scratch.width = 1;
        scratch.height = 1;

        renderer.toneMapping = prevTone;
        renderer.toneMappingExposure = prevExp;
        renderer.shadowMap.autoUpdate = prevShadowAuto;
        renderer.setPixelRatio(prevRatio);
        renderer.setSize(prevSize.x, prevSize.y, false);
        renderer.setViewport(0, 0, prevSize.x, prevSize.y);
      }

      function buildCarThumbStrip() {
        const strip = document.getElementById('car-thumb-strip');
        if (!strip) return;
        strip.innerHTML = '';
        let unownedCount = 0;
        APEX_CAR_META.forEach((meta, i) => {
          const qty = getCarCount(i);
          if (qty <= 0) {
            unownedCount++;
            return;
          }
          const btn = document.createElement('button');
          btn.dataset.carIdx = String(i);
          btn.className = 'car-thumb-card' + (i === selectedCarIdx ? ' active' : '');
          const imgHtml = carThumbUrls[i]
            ? `<img src="${carThumbUrls[i]}" alt="${meta.name}">`
            : `<span style="font-size:12px; color:#94a3b8;">${meta.num}</span>`;
          const tier = TIER_INFO[meta.tier || 1];
          const qtyHtml = qty >= 2 ? `<span class="car-thumb-qty">x${qty}</span>` : '';
          btn.innerHTML = `
        <div class="car-thumb-img-wrap">
          ${imgHtml}
          ${qtyHtml}
          <span class="car-thumb-num">${meta.num}</span>
          <span class="car-thumb-tier" style="color:${tier.color}">${tier.label}</span>
          <span class="car-thumb-boost-tag">BOOST</span>
        </div>
        <div class="car-thumb-name">
          <span class="car-dot" style="background:${meta.color}"></span>
          <span>${meta.short}</span>
        </div>`;

          // Hover / focus -> switch 3D garage car & trigger FULL 3D BOOST MORPH
          const onEnter = () => {
            if (gameScreen !== 'car') return;
            showGarageCar(i);
            garagePreviewBoost = true;
            const bp = document.getElementById('stage-boost-pill');
            if (bp) { bp.classList.add('boosting'); bp.textContent = '부스터 변신 미리보기'; }
          };
          const onLeave = () => {
            garagePreviewBoost = false;
            showGarageCar(selectedCarIdx);
            const bp = document.getElementById('stage-boost-pill');
            if (bp) { bp.classList.remove('boosting'); bp.textContent = '차량에 손을 올려 부스터 미리보기'; }
          };

          btn.addEventListener('mouseenter', onEnter);
          btn.addEventListener('focus', onEnter);
          btn.addEventListener('mouseleave', onLeave);
          btn.addEventListener('blur', onLeave);
          btn.addEventListener('click', () => {
            selectCar(i, false);
            showGarageCar(i);
            saveProfile();
            document.querySelectorAll('.car-thumb-card').forEach(el => {
              el.classList.toggle('active', Number(el.dataset.carIdx) === i);
            });
          });
          strip.appendChild(btn);
        });

        if (unownedCount > 0) {
          const sum = document.createElement('div');
          sum.className = 'car-unowned-summary';
          sum.innerHTML = `<span>미보유 차량</span><strong>${unownedCount}대</strong>`;
          strip.appendChild(sum);
        }
      }

      // Draw crisp track previews on Map Select cards
      function drawMapPreview(key, canvasId) {
        const cv = document.getElementById(canvasId);
        if (!cv) return;
        const ctx = cv.getContext('2d');
        const W = cv.width, H = cv.height;
        ctx.clearRect(0, 0, W, H);
        const p = PRESETS[key];
        if (!p) return;

        const pts = p.points.map(pt => new THREE.Vector3(pt.x, pt.y, pt.z));
        const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
        const samples = [];
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < 120; i++) {
          const pt = curve.getPointAt(i / 120);
          samples.push(pt);
          if (pt.x < minX) minX = pt.x;
          if (pt.x > maxX) maxX = pt.x;
          if (pt.z < minZ) minZ = pt.z;
          if (pt.z > maxZ) maxZ = pt.z;
        }
        const pad = 34;
        const span = Math.max(maxX - minX, maxZ - minZ, 1);
        const scale = Math.min((W - pad * 2) / (maxX - minX || 1), (H - pad * 2) / (maxZ - minZ || 1));
        const ox = (W - (maxX - minX) * scale) * 0.5;
        const oz = (H - (maxZ - minZ) * scale) * 0.5;
        const mx = x => ox + (x - minX) * scale;
        const mz = z => oz + (z - minZ) * scale;

        // Glow backdrop road
        const accent = key === 'city' ? '#00F5D4' : '#FFB703';
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // Main loop
        ctx.setLineDash([]);
        ctx.beginPath();
        samples.forEach((pt, i) => (i === 0 ? ctx.moveTo(mx(pt.x), mz(pt.z)) : ctx.lineTo(mx(pt.x), mz(pt.z))));
        ctx.closePath();
        ctx.strokeStyle = key === 'city' ? 'rgba(0, 245, 212, 0.25)' : 'rgba(255, 183, 3, 0.25)';
        ctx.lineWidth = 14;
        ctx.stroke();
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 5;
        ctx.stroke();

        // Start marker
        const st = curve.getPointAt(p.startU || 0);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(mx(st.x), mz(st.z), 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      let toastTimer = null;
      function showToast(msg) {
        const t = document.getElementById('toast');
        if (!t) return;
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
      }

      function updateAtmosphere() {
        const dark = state.dark;
        const isDrive = gameScreen === 'race';
        scene.fog.color.setHex(dark ? 0x111726 : 0xA8B8D8);
        scene.fog.density = dark ? (isDrive ? 0.00024 : (gameScreen === 'car' ? 0.00001 : 0.00012)) : (isDrive ? 0.00018 : 0.00008);
        scene.background.setHex(dark ? 0x0D1322 : 0x5F7BB5);
      }

      function applyTheme(dark) {
        state.dark = dark;
        document.body.classList.toggle('dark', dark);
        document.getElementById('btn-theme-toggle').textContent = dark ? 'NIGHT' : 'DUSK';

        updateAtmosphere();
        skyMat.map.dispose();
        skyMat.map = createSkyTexture(dark);
        skyMat.needsUpdate = true;

        hemiLight.intensity = dark ? 0.56 : 0.88;
        dirLight.intensity = dark ? 0.68 : 0.98;
        headSpot.intensity = dark ? 3.8 : 1.2;

        groundMat.map.dispose();
        groundMat.map = createGroundTexture(dark, state.track.themeType);
        groundMat.needsUpdate = true;
        mmMetrics.dirty = true;
      }

      function setGameScreen(name, opts = {}) {
        gameScreen = name;
        state.mode = name === 'race' ? 'drive' : 'editor';
        if (name !== 'race') {
          raceCountdown = 0;
          lastCountdownStep = 0;
          hideCountdownVisual();
          if (mp.inRace) {
            mp.inRace = false;
            disposeRivalCar();
          }
        }

        document.getElementById('screen-title').classList.toggle('active', name === 'title');
        document.getElementById('screen-map').classList.toggle('active', name === 'map');
        document.getElementById('screen-car').classList.toggle('active', name === 'car');
        document.getElementById('screen-howto').classList.toggle('active', name === 'howto');
        const giftEl = document.getElementById('screen-gift');
        if (giftEl) giftEl.classList.toggle('active', name === 'gift');
        const multiEl = document.getElementById('screen-multi');
        if (multiEl) multiEl.classList.toggle('active', name === 'multi');
        document.getElementById('drive-hud').classList.toggle('visible', name === 'race');
        document.getElementById('touch-controls').classList.toggle('visible', name === 'race' && state.touchUI && isMobileDevice);
        const mpHudRow = document.getElementById('hud-mp-row');
        if (mpHudRow) mpHudRow.style.display = (name === 'race' && mp.inRace) ? '' : 'none';

        if (name === 'gift') {
          renderGiftScreen();
          refreshGiftInbox(true);
        } else if (name === 'multi') {
          renderMultiScreen();
        }

        carGroup.visible = name === 'race' || name === 'title';
        garageStage.visible = name === 'car';
        updateAtmosphere();
        renderer.shadowMap.needsUpdate = true;

        if (name === 'car') {
          const backBtn = document.getElementById('btn-car-back');
          if (backBtn) backBtn.textContent = carReturnScreen === 'title' ? '타이틀로' : '맵 선택';
          garagePreviewBoost = false;
          garageMorph = 0;
          showGarageCar(selectedCarIdx);
          document.querySelectorAll('.car-thumb-card').forEach(el => {
            el.classList.toggle('active', Number(el.dataset.carIdx) === selectedCarIdx);
          });
          if (audio.ready) {
            audio.engGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
            audio.skidGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
            audio.boostGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
          }
        } else if (name === 'race') {
          const driveCarIdx = typeof opts.carIdx === 'number' ? opts.carIdx : selectedCarIdx;
          selectCar(driveCarIdx, false);
          releaseUnusedCars(driveCarIdx);
          initAudio();
          applyCarAudioProfile();
          resetCarToStart(false, opts.lateral || 0);
          if (opts.instant) {
            raceCountdown = 0;
            lastCountdownStep = 0;
            hideCountdownVisual();
            showBanner('GO! 2P RACE!');
          } else {
            startRaceCountdown();
          }
        } else {
          // Title or Map select: place hero car at start line for live showcase
          const heroIdx = isCarOwned(selectedCarIdx) ? selectedCarIdx : player.ownedCars[0];
          selectCar(heroIdx, false);
          resetCarToStart(false, 0);
          if (audio.ready) {
            audio.engGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
            audio.skidGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
            audio.boostGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
          }
        }
        updateLobbyPresenceState();
      }

      function loadPreset(key, silent = false) {
        const p = PRESETS[key];
        if (!p) return;
        state.presetKey = key;
        state.track.name = p.name;
        state.track.themeType = p.themeType;
        state.track.width = p.width;
        state.track.startU = p.startU;
        state.track.points = p.points.map(pt => ({ x: pt.x, y: pt.y, z: pt.z }));
        state.track.pads = p.pads.map(pd => ({ type: pd.type, u: pd.u }));

        groundMat.map.dispose();
        groundMat.map = createGroundTexture(state.dark, p.themeType);
        groundMat.needsUpdate = true;

        rebuildTrack();
        freezeStaticGroup(trackGroup);
        freezeStaticGroup(padGroup);
        buildWorldScenery();
        freezeStaticGroup(sceneryGroup, fireflyPoints);
        generateAutoDecos();
        mmMetrics.dirty = true;
        renderer.shadowMap.needsUpdate = true;

        if (!silent) showToast(`${p.name} 선택!`);
      }

      // Global Utility Buttons
      document.getElementById('btn-theme-toggle').addEventListener('click', () => {
        applyTheme(!state.dark);
        saveProfile();
      });
      document.getElementById('btn-sound-toggle').addEventListener('click', () => {
        state.soundOn = !state.soundOn;
        document.getElementById('btn-sound-toggle').textContent = state.soundOn ? 'SFX ON' : 'SFX OFF';
        if (audio.ready) audio.master.gain.value = state.soundOn ? 0.35 : 0;
        saveProfile();
      });

      // =========================================================
      // SUPABASE NICKNAME LOGIN & AUTO-SAVE
      // =========================================================
      const SUPABASE_URL = 'https://hwettiyjbvcssxhbiwnj.supabase.co';
      const SUPABASE_KEY = 'sb_publishable_Wrnz9RqJnP1MuBseV_gKMw_reMC3wj-';
      const STORAGE_NICK_KEY = 'apex_circuit_nickname';
      const LOCAL_GIFTS_KEY = 'apex_local_gifts';
      const GIFT_POINTS_MAX = 10000;
      const MULTI_DRAW_UNLOCK_COST = 500;
      const MULTI_DRAW_COST = 950;
      const MASON_SECRET_GIFT_AMT = 68;
      const MASON_SECRET_VC_REWARD = 5000000000;
      const VC_POINT_PACKS = [
        { pts: 1000, cost: 100, label: 'STARTER' },
        { pts: 10000, cost: 900, label: 'RALLY' },
        { pts: 100000, cost: 8000, label: 'TURBO' },
        { pts: 1000000, cost: 75000, label: 'HYPER' }
      ];
      const VC_CAR_PRICES = { 1: 50000, 2: 250000, 3: 1000000, 4: 5000000 };

      const sbClient = (window.supabase && window.supabase.createClient)
        ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
        : null;

      const player = {
        nickname: null,
        totalLaps: 0,
        points: 0,
        vCurrency: 0,
        multiDrawUnlocked: false,
        carCounts: { 0: 1 },
        ownedCars: [0], // Derived from carCounts (count > 0)
        friends: [],
        bestCity: null,
        bestCountry: null
      };

      // =========================================================
      // 2P REAL-TIME MULTIPLAYER & FRIENDS (SUPABASE REALTIME + LOCAL BC)
      // =========================================================
      const localRt = (typeof BroadcastChannel !== 'undefined') ? new BroadcastChannel('apex_local_rt') : null;
      const mpRivalGroup = new THREE.Group();
      scene.add(mpRivalGroup);
      const mp = {
        tab: 'room',
        lobbyChan: null,
        roomChan: null,
        onlineUsers: new Set(),
        roomCode: null,
        isHost: false,
        hostNick: '',
        guestNick: '',
        mapKey: 'city',
        tierFilter: 1, // 1=COMMON, 2=RARE, 3=EPIC, 4=MYTHIC
        hostCarIdx: 0,
        guestCarIdx: 0,
        myCarIdx: 0,
        inRace: false,
        finished: false,
        rivalFinished: false,
        lastPosSend: 0,
        pendingInvite: null,
        inviteTimer: null,
        rival: {
          active: false,
          nick: '',
          carIdx: 0,
          meshObj: null,
          labelSprite: null,
          x: 0, y: 0, z: 0,
          tx: 0, ty: 0, tz: 0,
          h: 0, th: 0,
          da: 0, tda: 0,
          p: 0, tp: 0,
          r: 0, tr: 0,
          spd: 0, bst: false,
          morph: 0,
          lap: 1, u: 0
        }
      };

      function getTierCars(tierNum) {
        const list = [];
        APEX_CAR_META.forEach((m, i) => {
          if ((m.tier || 1) === Number(tierNum)) list.push(i);
        });
        return list.length ? list : [0];
      }

      function pickDefaultCarForTier(tierNum) {
        const list = getTierCars(tierNum);
        const ownedInTier = list.find(idx => isCarOwned(idx));
        return ownedInTier != null ? ownedInTier : list[0];
      }

      function normalizeFriends(arr) {
        const seen = new Set();
        const out = [];
        if (Array.isArray(arr)) {
          arr.forEach(n => {
            const s = String(n || '').trim().slice(0, 20);
            const low = s.toLowerCase();
            if (s.length >= 2 && !seen.has(low) && (!player.nickname || low !== player.nickname.toLowerCase())) {
              seen.add(low);
              out.push(s);
            }
          });
        }
        return out;
      }

      function disposeRivalCar() {
        mp.rival.active = false;
        while (mpRivalGroup.children.length > 0) {
          const ch = mpRivalGroup.children[0];
          mpRivalGroup.remove(ch);
          if (ch.material && ch.material.map) ch.material.map.dispose();
          disposeObjectTree(ch);
        }
        mp.rival.meshObj = null;
        mp.rival.labelSprite = null;
      }

      function createRivalNameSprite(nick) {
        const cv = document.createElement('canvas');
        cv.width = 256; cv.height = 64;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = 'rgba(10, 16, 32, 0.82)';
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(8, 10, 240, 44, 22) : ctx.rect(8, 10, 240, 44);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 24px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(nick || 'RIVAL').slice(0, 14), 128, 33);
        const tex = new THREE.CanvasTexture(cv);
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
        const sp = new THREE.Sprite(mat);
        sp.scale.set(4.8, 1.2, 1);
        sp.position.set(0, 3.6, 0);
        return sp;
      }

      function spawnRivalCar(carIdx, nick, latOffset) {
        disposeRivalCar();
        const idx = Math.max(0, Math.min(APEX_CAR_BUILDERS.length - 1, Number(carIdx) || 0));
        const built = APEX_CAR_BUILDERS[idx]();
        built.group.scale.set(APEX_CAR_SCALE, APEX_CAR_SCALE, APEX_CAR_SCALE);
        built.flames.forEach(fl => fl.scale.set(0.001, 0.001, 0.001));
        mpRivalGroup.add(built.group);
        const label = createRivalNameSprite(nick);
        mpRivalGroup.add(label);

        const info = getSampleAtU(state.track.startU);
        const yaw = Math.atan2(info.tan.x, info.tan.z);
        const sx = info.pos.x + info.right.x * latOffset;
        const sy = info.pos.y;
        const sz = info.pos.z + info.right.z * latOffset;

        Object.assign(mp.rival, {
          active: true, nick: nick || 'RIVAL', carIdx: idx,
          meshObj: built, labelSprite: label,
          x: sx, y: sy, z: sz, tx: sx, ty: sy, tz: sz,
          h: yaw, th: yaw, da: 0, tda: 0, p: 0, tp: 0, r: 0, tr: 0,
          spd: 0, bst: false, morph: 0, lap: 1, u: state.track.startU
        });
        mpRivalGroup.position.set(sx, sy, sz);
        mpRivalGroup.rotation.set(0, yaw, 0, 'YXZ');
      }

      function angleLerp(a, b, t) {
        let d = b - a;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return a + d * t;
      }

      function updateMultiplayerRace(dt, tSec) {
        if (!mp.inRace) return;
        const now = performance.now();
        if (now - mp.lastPosSend >= 40) {
          mp.lastPosSend = now;
          broadcastRoom('mp_pos', {
            nick: player.nickname,
            x: Number(car.x.toFixed(2)),
            y: Number(car.y.toFixed(2)),
            z: Number(car.z.toFixed(2)),
            h: Number(car.heading.toFixed(3)),
            da: Number(car.driftAngle.toFixed(3)),
            p: Number(car.pitch.toFixed(3)),
            r: Number(car.roll.toFixed(3)),
            spd: Number(car.speed.toFixed(1)),
            bst: car.activeBoostTimer > 0,
            lap: car.lap,
            u: Number(car.lastU.toFixed(4)),
            carIdx: mp.myCarIdx
          });
        }
        if (mp.rival.active && mp.rival.meshObj) {
          const k = 1 - Math.exp(-16 * dt);
          mp.rival.x += (mp.rival.tx - mp.rival.x) * k;
          mp.rival.y += (mp.rival.ty - mp.rival.y) * k;
          mp.rival.z += (mp.rival.tz - mp.rival.z) * k;
          mp.rival.h = angleLerp(mp.rival.h, mp.rival.th, k);
          mp.rival.da += (mp.rival.tda - mp.rival.da) * k;
          mp.rival.p += (mp.rival.tp - mp.rival.p) * k;
          mp.rival.r += (mp.rival.tr - mp.rival.r) * k;

          mpRivalGroup.position.set(mp.rival.x, mp.rival.y, mp.rival.z);
          mpRivalGroup.rotation.order = 'YXZ';
          mpRivalGroup.rotation.set(mp.rival.p, mp.rival.h + mp.rival.da, mp.rival.r);

          const tm = mp.rival.bst ? 1 : 0;
          mp.rival.morph += (tm - mp.rival.morph) * Math.min(1, dt * 6);
          mp.rival.meshObj.update(dt, tSec, mp.rival.bst ? 'boost' : 'idle', mp.rival.morph, 0, Math.abs(mp.rival.spd) * 0.42);
          mp.rival.meshObj.flames.forEach((fl, i) => {
            if (mp.rival.morph > 0.12) {
              const flick = 0.85 + Math.sin(tSec * 46 + i * 1.7) * 0.2;
              fl.scale.set(mp.rival.morph * flick, mp.rival.morph * flick, mp.rival.morph * (0.9 + flick * 0.35));
            } else {
              fl.scale.set(0.001, 0.001, 0.001);
            }
          });

          // Soft side-by-side bump when two cars touch on the same road
          const dx = car.x - mp.rival.x, dz = car.z - mp.rival.z;
          const distSq = dx * dx + dz * dz;
          if (distSq > 0.01 && distSq < 9.2 && Math.abs(car.y - mp.rival.y) < 2.2) {
            const info = getContinuousTrackInfo(car.x, car.z, car.lastTrackIdx);
            if (info) {
              const pushSign = (dx * info.right.x + dz * info.right.z) >= 0 ? 1 : -1;
              car.wallBounceVel = pushSign * 11;
            }
          }

          // Live 1ST / 2ND HUD readout
          const myRelU = (((car.lastU - state.track.startU) % 1) + 1) % 1;
          const rvRelU = (((mp.rival.u - state.track.startU) % 1) + 1) % 1;
          const myProg = car.lap + myRelU;
          const rvProg = mp.rival.lap + rvRelU;
          const posEl = document.getElementById('val-mp-pos');
          const rvEl = document.getElementById('val-mp-rival');
          if (posEl) posEl.textContent = myProg >= rvProg ? '1ST' : '2ND';
          if (rvEl) rvEl.textContent = `VS ${mp.rival.nick}`;
        }
      }

      function updateLobbyPresenceState() {
        if (!mp.lobbyChan || !player.nickname) return;
        try {
          mp.lobbyChan.track({
            nick: player.nickname,
            screen: gameScreen,
            room: mp.roomCode || ''
          });
        } catch (e) {}
      }

      function syncPresencePill() {
        const pill = document.getElementById('mp-presence-pill');
        if (pill) {
          const on = !!player.nickname && (!!mp.lobbyChan || !!localRt);
          pill.classList.toggle('online', on);
          pill.textContent = on ? `ONLINE (${mp.onlineUsers.size})` : 'OFFLINE';
        }
        const badge = document.getElementById('mp-online-count');
        if (badge) {
          const onlineFriends = player.friends.filter(f => mp.onlineUsers.has(f.toLowerCase())).length;
          badge.textContent = String(onlineFriends);
        }
      }

      function showGlobalInviteBanner(inv) {
        if (!inv || !inv.roomCode || !player.nickname) return;
        if (String(inv.to || '').toLowerCase() !== player.nickname.toLowerCase()) return;
        mp.pendingInvite = inv;
        const mapName = inv.mapKey === 'countryside' ? '시골 나이트' : '도시 나이트';
        const tierLabel = (TIER_INFO[inv.tierFilter || 1] || TIER_INFO[1]).label;
        const msgEl = document.getElementById('mp-inv-msg');
        if (msgEl) msgEl.textContent = `${inv.from}님이 멀티 방(${inv.roomCode})에 초대했습니다 (${mapName} / ${tierLabel} 전용)`;
        const banner = document.getElementById('mp-invite-banner');
        if (banner) banner.classList.add('show');
        playGachaRevealFanfare(2);
        clearTimeout(mp.inviteTimer);
        mp.inviteTimer = setTimeout(() => {
          if (banner) banner.classList.remove('show');
        }, 25000);
      }

      function connectGlobalLobby() {
        disconnectGlobalLobby();
        if (!player.nickname) { syncPresencePill(); return; }
        mp.onlineUsers.add(player.nickname.toLowerCase());
        if (sbClient) {
          const chan = sbClient.channel('apex-lobby', {
            config: { presence: { key: player.nickname.toLowerCase() }, broadcast: { self: false } }
          });
          chan.on('presence', { event: 'sync' }, () => {
            const st = chan.presenceState();
            const set = new Set();
            Object.keys(st).forEach(k => set.add(k.toLowerCase()));
            mp.onlineUsers = set;
            syncPresencePill();
            if (gameScreen === 'multi') renderMultiScreen();
          });
          chan.on('broadcast', { event: 'mp_invite' }, ({ payload }) => {
            showGlobalInviteBanner(payload);
          });
          chan.subscribe(status => {
            if (status === 'SUBSCRIBED') {
              updateLobbyPresenceState();
              syncPresencePill();
            }
          });
          mp.lobbyChan = chan;
        }
        syncPresencePill();
      }

      function disconnectGlobalLobby() {
        if (mp.lobbyChan && sbClient) {
          try { sbClient.removeChannel(mp.lobbyChan); } catch (e) {}
        }
        mp.lobbyChan = null;
        mp.onlineUsers.clear();
        syncPresencePill();
      }

      function broadcastLobbyInvite(payload) {
        if (mp.lobbyChan) {
          mp.lobbyChan.send({ type: 'broadcast', event: 'mp_invite', payload });
        }
        if (localRt) {
          localRt.postMessage({ scope: 'lobby', event: 'mp_invite', payload });
        }
      }

      function broadcastRoom(event, payload) {
        if (!mp.roomCode) return;
        const msg = { ...payload, roomCode: mp.roomCode };
        if (mp.roomChan) {
          mp.roomChan.send({ type: 'broadcast', event, payload: msg });
        }
        if (localRt) {
          localRt.postMessage({ scope: 'room', roomCode: mp.roomCode, event, payload: msg });
        }
      }

      function handleRoomEvent(event, p) {
        if (!p || !mp.roomCode || p.roomCode !== mp.roomCode) return;
        if (p.nick && player.nickname && p.nick.toLowerCase() === player.nickname.toLowerCase()) return;

        if (event === 'room_hello') {
          if (mp.isHost) {
            mp.guestNick = p.nick;
            mp.guestCarIdx = typeof p.carIdx === 'number' ? p.carIdx : pickDefaultCarForTier(mp.tierFilter);
            broadcastRoom('room_sync', {
              nick: player.nickname,
              hostNick: mp.hostNick,
              guestNick: mp.guestNick,
              mapKey: mp.mapKey,
              tierFilter: mp.tierFilter,
              hostCarIdx: mp.hostCarIdx,
              guestCarIdx: mp.guestCarIdx
            });
            showToast(`${p.nick}님이 방에 참가했습니다.`);
            renderMultiScreen();
          }
        } else if (event === 'room_sync') {
          mp.hostNick = p.hostNick || mp.hostNick;
          mp.guestNick = p.guestNick || mp.guestNick;
          const mapChanged = p.mapKey && p.mapKey !== mp.mapKey;
          const tierChanged = p.tierFilter && Number(p.tierFilter) !== mp.tierFilter;
          mp.mapKey = p.mapKey === 'countryside' ? 'countryside' : 'city';
          mp.tierFilter = Number(p.tierFilter) || 1;
          mp.hostCarIdx = Number(p.hostCarIdx) || 0;
          if (!mp.isHost) {
            if (tierChanged || !getTierCars(mp.tierFilter).includes(mp.myCarIdx)) {
              mp.myCarIdx = pickDefaultCarForTier(mp.tierFilter);
              mp.guestCarIdx = mp.myCarIdx;
              broadcastRoom('room_car', { nick: player.nickname, carIdx: mp.myCarIdx, isHost: false });
            } else if (typeof p.guestCarIdx === 'number') {
              mp.guestCarIdx = p.guestCarIdx;
            }
          }
          // Pre-load track immediately so start has ZERO delay!
          if (mapChanged || state.presetKey !== mp.mapKey) loadPreset(mp.mapKey, true);
          renderMultiScreen();
        } else if (event === 'room_car') {
          if (p.isHost) mp.hostCarIdx = Number(p.carIdx) || 0;
          else mp.guestCarIdx = Number(p.carIdx) || 0;
          renderMultiScreen();
        } else if (event === 'room_start') {
          // ZERO-DELAY INSTANT RACE START FOR GUEST!
          mp.mapKey = p.mapKey === 'countryside' ? 'countryside' : 'city';
          mp.tierFilter = Number(p.tierFilter) || 1;
          mp.hostCarIdx = Number(p.hostCarIdx) || 0;
          mp.guestCarIdx = Number(p.guestCarIdx) || mp.myCarIdx;
          if (!mp.isHost) mp.myCarIdx = mp.guestCarIdx;
          startMultiplayerRaceNow();
        } else if (event === 'mp_pos') {
          if (mp.inRace && mp.rival.active) {
            mp.rival.tx = Number(p.x) || 0;
            mp.rival.ty = Number(p.y) || 0;
            mp.rival.tz = Number(p.z) || 0;
            mp.rival.th = Number(p.h) || 0;
            mp.rival.tda = Number(p.da) || 0;
            mp.rival.tp = Number(p.p) || 0;
            mp.rival.tr = Number(p.r) || 0;
            mp.rival.spd = Number(p.spd) || 0;
            mp.rival.bst = !!p.bst;
            mp.rival.lap = Number(p.lap) || 1;
            mp.rival.u = Number(p.u) || 0;
          }
        } else if (event === 'mp_finish') {
          mp.rivalFinished = true;
          if (mp.inRace && !mp.finished) {
            showToast(`${p.nick}님이 먼저 완주했습니다! (${formatTime(Number(p.time) || 0)})`);
          }
        } else if (event === 'room_leave') {
          if (mp.isHost) {
            mp.guestNick = '';
            showToast(`${p.nick}님이 방을 나갔습니다.`);
            if (mp.inRace) {
              mp.inRace = false;
              disposeRivalCar();
              setGameScreen('multi');
            } else {
              renderMultiScreen();
            }
          } else {
            showToast('호스트가 방을 종료했습니다.');
            leaveMultiRoom(true);
            setGameScreen('multi');
          }
        }
      }

      if (localRt) {
        localRt.onmessage = (ev) => {
          const d = ev.data;
          if (!d) return;
          if (d.scope === 'lobby' && d.event === 'mp_invite') {
            showGlobalInviteBanner(d.payload);
          } else if (d.scope === 'room') {
            handleRoomEvent(d.event, d.payload);
          }
        };
      }

      function subscribeRoomChannel(code) {
        if (mp.roomChan && sbClient) {
          try { sbClient.removeChannel(mp.roomChan); } catch (e) {}
        }
        mp.roomChan = null;
        if (!sbClient) return;
        const chan = sbClient.channel(`apex-room-${code}`, {
          config: { broadcast: { self: false } }
        });
        ['room_hello', 'room_sync', 'room_car', 'room_start', 'mp_pos', 'mp_finish', 'room_leave'].forEach(evt => {
          chan.on('broadcast', { event: evt }, ({ payload }) => handleRoomEvent(evt, payload));
        });
        chan.subscribe(status => {
          if (status === 'SUBSCRIBED' && !mp.isHost) {
            broadcastRoom('room_hello', { nick: player.nickname, carIdx: mp.myCarIdx });
          }
        });
        mp.roomChan = chan;
      }

      function createMultiRoom() {
        if (!player.nickname) { showToast('먼저 타이틀에서 닉네임으로 로그인하세요.'); return; }
        leaveMultiRoom(true);
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = '';
        for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
        mp.roomCode = code;
        mp.isHost = true;
        mp.hostNick = player.nickname;
        mp.guestNick = '';
        mp.mapKey = state.presetKey || 'city';
        mp.tierFilter = 1;
        mp.myCarIdx = pickDefaultCarForTier(1);
        mp.hostCarIdx = mp.myCarIdx;
        mp.guestCarIdx = mp.myCarIdx;
        // Pre-load track now so race launch has 0ms delay
        if (state.presetKey !== mp.mapKey) loadPreset(mp.mapKey, true);
        subscribeRoomChannel(code);
        updateLobbyPresenceState();
        renderMultiScreen();
        showToast(`방(${code})을 만들었습니다.`);
      }

      function joinMultiRoom(rawCode, preMeta = null) {
        if (!player.nickname) { showToast('먼저 타이틀에서 닉네임으로 로그인하세요.'); return; }
        const code = String(rawCode || '').trim().toUpperCase().slice(0, 8);
        if (code.length < 4) { showToast('올바른 방 코드를 입력하세요.'); return; }
        leaveMultiRoom(true);
        mp.roomCode = code;
        mp.isHost = false;
        mp.hostNick = (preMeta && preMeta.from) ? preMeta.from : 'HOST';
        mp.guestNick = player.nickname;
        mp.mapKey = (preMeta && preMeta.mapKey === 'countryside') ? 'countryside' : 'city';
        mp.tierFilter = (preMeta && Number(preMeta.tierFilter)) || 1;
        mp.myCarIdx = pickDefaultCarForTier(mp.tierFilter);
        mp.guestCarIdx = mp.myCarIdx;
        if (state.presetKey !== mp.mapKey) loadPreset(mp.mapKey, true);
        subscribeRoomChannel(code);
        // Immediate local fallback hello too
        setTimeout(() => {
          if (mp.roomCode === code && !mp.isHost) {
            broadcastRoom('room_hello', { nick: player.nickname, carIdx: mp.myCarIdx });
          }
        }, 120);
        updateLobbyPresenceState();
        mp.tab = 'room';
        setGameScreen('multi');
        showToast(`방(${code})에 참가했습니다.`);
      }

      function leaveMultiRoom(silent = false) {
        if (mp.roomCode) {
          broadcastRoom('room_leave', { nick: player.nickname });
        }
        if (mp.roomChan && sbClient) {
          try { sbClient.removeChannel(mp.roomChan); } catch (e) {}
        }
        mp.roomChan = null;
        mp.roomCode = null;
        mp.isHost = false;
        mp.hostNick = '';
        mp.guestNick = '';
        mp.inRace = false;
        disposeRivalCar();
        updateLobbyPresenceState();
        if (!silent) {
          renderMultiScreen();
          showToast('방을 나갔습니다.');
        }
      }

      function sendRoomInviteTo(targetNick) {
        if (!player.nickname) { showToast('먼저 로그인하세요.'); return; }
        const target = String(targetNick || '').trim().slice(0, 20);
        if (target.length < 2) { showToast('초대할 닉네임을 2글자 이상 입력하세요.'); return; }
        if (target.toLowerCase() === player.nickname.toLowerCase()) { showToast('자기 자신은 초대할 수 없습니다.'); return; }
        if (!mp.roomCode) createMultiRoom();
        broadcastLobbyInvite({
          to: target,
          from: player.nickname,
          roomCode: mp.roomCode,
          mapKey: mp.mapKey,
          tierFilter: mp.tierFilter,
          ts: Date.now()
        });
        playGachaTick(740);
        showToast(`${target}님에게 초대를 보냈습니다.`);
      }

      function startMultiplayerRaceNow() {
        if (!mp.roomCode) return;
        // Ensure map is ready immediately
        if (state.presetKey !== mp.mapKey) loadPreset(mp.mapKey, true);
        mp.inRace = true;
        mp.finished = false;
        mp.rivalFinished = false;
        const myLat = mp.isHost ? -4.2 : 4.2;
        const rivalLat = mp.isHost ? 4.2 : -4.2;
        const rivalNick = mp.isHost ? (mp.guestNick || 'GUEST') : (mp.hostNick || 'HOST');
        const rivalCar = mp.isHost ? mp.guestCarIdx : mp.hostCarIdx;
        car.bestLap = getBestForMap(mp.mapKey);
        setGameScreen('race', { instant: true, lateral: myLat, carIdx: mp.myCarIdx });
        spawnRivalCar(rivalCar, rivalNick, rivalLat);
      }

      function renderMultiScreen() {
        syncPresencePill();
        const warn = document.getElementById('mp-login-warn');
        if (warn) warn.style.display = player.nickname ? 'none' : '';
        document.querySelectorAll('.mp-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === mp.tab));
        ['room', 'friends'].forEach(t => {
          const p = document.getElementById(`mp-panel-${t}`);
          if (p) p.classList.toggle('active', t === mp.tab);
        });

        const entryView = document.getElementById('mp-entry-view');
        const roomView = document.getElementById('mp-room-view');
        if (entryView) entryView.style.display = mp.roomCode ? 'none' : '';
        if (roomView) roomView.style.display = mp.roomCode ? 'flex' : 'none';

        if (mp.roomCode) {
          const codeEl = document.getElementById('mp-room-code');
          if (codeEl) codeEl.textContent = mp.roomCode;
          const hostNickEl = document.getElementById('mp-host-nick');
          const hostCarEl = document.getElementById('mp-host-car');
          const guestNickEl = document.getElementById('mp-guest-nick');
          const guestCarEl = document.getElementById('mp-guest-car');
          const slotHost = document.getElementById('mp-slot-host');
          const slotGuest = document.getElementById('mp-slot-guest');

          if (hostNickEl) hostNickEl.textContent = mp.hostNick || '-';
          if (hostCarEl) hostCarEl.textContent = APEX_CAR_META[mp.hostCarIdx] ? APEX_CAR_META[mp.hostCarIdx].short : '-';
          if (slotHost) slotHost.classList.add('filled');

          const hasGuest = !!mp.guestNick;
          if (guestNickEl) guestNickEl.textContent = hasGuest ? mp.guestNick : '대기 중...';
          if (guestCarEl) guestCarEl.textContent = hasGuest && APEX_CAR_META[mp.guestCarIdx] ? APEX_CAR_META[mp.guestCarIdx].short : '초대하여 참가';
          if (slotGuest) slotGuest.classList.toggle('filled', hasGuest);

          document.querySelectorAll('.mp-map-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.map === mp.mapKey);
            b.disabled = !mp.isHost;
          });
          document.querySelectorAll('.mp-tier-btn').forEach(b => {
            b.classList.toggle('active', Number(b.dataset.tier) === mp.tierFilter);
            b.disabled = !mp.isHost;
          });

          // Render eligible cars for chosen tier
          const tierInfo = TIER_INFO[mp.tierFilter] || TIER_INFO[1];
          const lbl = document.getElementById('mp-car-pick-label');
          if (lbl) lbl.textContent = `출전 차량 선택 (${tierInfo.label} 전용)`;
          const carGrid = document.getElementById('mp-car-pick-grid');
          if (carGrid) {
            carGrid.innerHTML = '';
            const cars = getTierCars(mp.tierFilter);
            if (!cars.includes(mp.myCarIdx)) mp.myCarIdx = pickDefaultCarForTier(mp.tierFilter);
            cars.forEach(idx => {
              const m = APEX_CAR_META[idx];
              const owned = isCarOwned(idx);
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'mp-car-pick' + (mp.myCarIdx === idx ? ' active' : '');
              btn.innerHTML = `
                <img src="${carThumbUrls[idx] || ''}" alt="${m.name}">
                ${owned ? '' : '<span class="mp-loaner-tag">방 대여</span>'}
                <div class="mp-car-pick-lbl"><span>${m.num} ${m.short.replace(/^\d+\s*/, '')}</span></div>
              `;
              btn.addEventListener('click', () => {
                mp.myCarIdx = idx;
                if (mp.isHost) mp.hostCarIdx = idx; else mp.guestCarIdx = idx;
                broadcastRoom('room_car', { nick: player.nickname, carIdx: idx, isHost: mp.isHost });
                renderMultiScreen();
              });
              carGrid.appendChild(btn);
            });
          }

          // Online friends quick invite inside room
          const rf = document.getElementById('mp-room-friends');
          if (rf) {
            rf.innerHTML = '';
            const onlineFriends = player.friends.filter(f => mp.onlineUsers.has(f.toLowerCase()));
            if (onlineFriends.length === 0) {
              rf.innerHTML = '<div class="inbox-empty" style="padding:14px;">현재 온라인인 친구가 없습니다. 위에서 닉네임으로 바로 초대할 수 있습니다.</div>';
            } else {
              onlineFriends.forEach(f => {
                const row = document.createElement('div');
                row.className = 'mp-friend-row';
                row.innerHTML = `
                  <div class="mp-friend-left"><span class="mp-status-dot online"></span><span>${f}</span></div>
                  <button type="button" class="mp-mini-btn">초대</button>
                `;
                row.querySelector('button').addEventListener('click', () => sendRoomInviteTo(f));
                rf.appendChild(row);
              });
            }
          }

          const startBtn = document.getElementById('btn-mp-start');
          const startHint = document.getElementById('mp-start-hint');
          if (startBtn) {
            startBtn.style.display = mp.isHost ? '' : 'none';
            startBtn.disabled = !hasGuest;
            startBtn.style.opacity = hasGuest ? '1' : '0.45';
          }
          if (startHint) {
            startHint.textContent = mp.isHost
              ? (hasGuest ? '준비 완료! 시작 버튼을 누르면 딜레이 없이 즉시 출발합니다.' : '친구나 닉네임을 초대해 2명이 모이면 시작할 수 있습니다.')
              : '호스트가 시작을 누르면 딜레이 없이 즉시 레이스가 시작됩니다.';
          }
        }

        // Render Friends tab list
        const fl = document.getElementById('mp-friends-list');
        if (fl && mp.tab === 'friends') {
          fl.innerHTML = '';
          if (player.friends.length === 0) {
            fl.innerHTML = '<div class="inbox-empty">등록된 친구가 없습니다. 위에서 닉네임으로 친구를 추가하세요.</div>';
          } else {
            player.friends.forEach(f => {
              const isOn = mp.onlineUsers.has(f.toLowerCase());
              const row = document.createElement('div');
              row.className = 'mp-friend-row';
              row.innerHTML = `
                <div class="mp-friend-left">
                  <span class="mp-status-dot ${isOn ? 'online' : ''}"></span>
                  <span>${f}</span>
                  <span style="font-size:10px; color:${isOn ? '#00F5D4' : '#64748B'};">${isOn ? 'ONLINE' : 'OFFLINE'}</span>
                </div>
                <div class="mp-friend-actions">
                  ${isOn ? '<button type="button" class="mp-mini-btn inv">방 초대</button>' : ''}
                  <button type="button" class="mp-mini-btn del">삭제</button>
                </div>
              `;
              const invBtn = row.querySelector('.inv');
              if (invBtn) invBtn.addEventListener('click', () => {
                mp.tab = 'room';
                sendRoomInviteTo(f);
                renderMultiScreen();
              });
              row.querySelector('.del').addEventListener('click', async () => {
                player.friends = player.friends.filter(x => x.toLowerCase() !== f.toLowerCase());
                renderMultiScreen();
                await saveProfile();
                showToast(`${f}님을 친구 목록에서 삭제했습니다.`);
              });
              fl.appendChild(row);
            });
          }
        }
      }

      let carReturnScreen = 'map';
      let giftReturnScreen = 'title';
      let giftActiveTab = 'send';
      let giftSelectedType = 'points';
      let giftSelectedCarIdx = 0;
      let giftInboxItems = [];

      function isMasonUser() {
        return !!player.nickname && player.nickname.trim().toLowerCase() === 'mason';
      }

      function normalizeCarCounts(rawCounts, fallbackOwned) {
        const counts = {};
        if (rawCounts && typeof rawCounts === 'object' && !Array.isArray(rawCounts)) {
          Object.keys(rawCounts).forEach(k => {
            const idx = Math.floor(Number(k));
            const val = Math.floor(Number(rawCounts[k]));
            if (idx >= 0 && idx < APEX_CAR_BUILDERS.length && val > 0) {
              counts[idx] = val;
            }
          });
        }
        if (Array.isArray(fallbackOwned)) {
          fallbackOwned.forEach(v => {
            const idx = Math.floor(Number(v));
            if (idx >= 0 && idx < APEX_CAR_BUILDERS.length && !counts[idx]) {
              counts[idx] = 1;
            }
          });
        }
        if (Object.keys(counts).length === 0) counts[0] = 1;
        return counts;
      }

      function syncOwnedFromCounts() {
        const arr = [];
        for (let i = 0; i < APEX_CAR_BUILDERS.length; i++) {
          if ((player.carCounts[i] || 0) > 0) arr.push(i);
        }
        if (arr.length === 0) {
          player.carCounts[0] = 1;
          arr.push(0);
        }
        player.ownedCars = arr;
      }

      function getCarCount(idx) {
        return Math.max(0, Math.floor(Number(player.carCounts[idx]) || 0));
      }

      function getTotalCarUnits() {
        let sum = 0;
        for (let i = 0; i < APEX_CAR_BUILDERS.length; i++) sum += getCarCount(i);
        return sum;
      }

      function isCarOwned(idx) {
        return getCarCount(idx) > 0;
      }

      function normalizeOwnedCars(arr) {
        const set = new Set([0]);
        if (Array.isArray(arr)) {
          arr.forEach(v => {
            const n = Math.floor(Number(v));
            if (n >= 0 && n < APEX_CAR_BUILDERS.length) set.add(n);
          });
        }
        return Array.from(set).sort((a, b) => a - b);
      }

      function getBestForMap(mapKey) {
        return mapKey === 'countryside' ? player.bestCountry : player.bestCity;
      }

      let displayPoints = 0;
      let ptsAnimTimer = null;
      function animatePointsCounter(target) {
        if (ptsAnimTimer) clearInterval(ptsAnimTimer);
        const start = displayPoints;
        const diff = target - start;
        if (diff === 0) {
          updatePointsText(target);
          return;
        }
        const steps = 16;
        let cur = 0;
        ptsAnimTimer = setInterval(() => {
          cur++;
          const val = Math.round(start + diff * (cur / steps));
          displayPoints = val;
          updatePointsText(val);
          if (cur >= steps) {
            clearInterval(ptsAnimTimer);
            ptsAnimTimer = null;
            displayPoints = target;
            updatePointsText(target);
          }
        }, 22);
      }

      function updatePointsText(val) {
        const comma = Math.max(0, Math.round(val)).toLocaleString('ko-KR');
        const ptsEl = document.getElementById('car-points-val');
        const hudPts = document.getElementById('val-pts');
        if (ptsEl) ptsEl.textContent = `POINTS ${comma}P`;
        if (hudPts) hudPts.textContent = comma;
      }

      function showPointsFloat(txt) {
        const el = document.getElementById('pts-pop-float');
        if (!el) return;
        el.textContent = txt;
        el.classList.remove('show');
        void el.offsetWidth;
        el.classList.add('show');
      }

      function syncEconomyUI() {
        syncOwnedFromCounts();
        animatePointsCounter(player.points);
        const ownEl = document.getElementById('car-owned-val');
        const vcEl = document.getElementById('car-vc-val');
        const gachaBtn = document.getElementById('btn-car-gacha');
        const gacha10Btn = document.getElementById('btn-car-gacha10');
        const barEl = document.getElementById('car-pts-bar');
        const subEl = document.getElementById('car-pts-sub');
        const cityBestEl = document.getElementById('map-best-city');
        const countryBestEl = document.getElementById('map-best-countryside');
        const totalUnits = getTotalCarUnits();
        if (ownEl) ownEl.textContent = `OWNED ${player.ownedCars.length}/10 (${totalUnits}대)`;
        if (vcEl) {
          const showVc = player.vCurrency > 0 || isMasonUser();
          vcEl.style.display = showVc ? '' : 'none';
          vcEl.textContent = `VC ${player.vCurrency.toLocaleString('ko-KR')}`;
        }
        const draws = Math.floor(player.points / 300);
        if (barEl) barEl.style.width = `${Math.min(100, draws > 0 ? 100 : (player.points / 300) * 100)}%`;
        if (subEl) {
          if (draws > 0) subEl.textContent = `뽑기 가능 (${draws}회)`;
          else subEl.textContent = `${Math.max(0, 300 - player.points)}P 부족`;
        }
        if (gachaBtn) {
          gachaBtn.textContent = draws > 0 ? `뽑기 (300P / ${draws}회)` : '뽑기 (300P)';
          gachaBtn.classList.toggle('ready', draws > 0);
        }
        if (gacha10Btn) {
          if (!player.multiDrawUnlocked) {
            gacha10Btn.textContent = `10연 해금 (${MULTI_DRAW_UNLOCK_COST}P)`;
            gacha10Btn.classList.toggle('ready', player.points >= MULTI_DRAW_UNLOCK_COST);
          } else {
            const draws10 = Math.floor(player.points / MULTI_DRAW_COST);
            gacha10Btn.textContent = draws10 > 0 ? `10연 뽑기 (${MULTI_DRAW_COST}P / ${draws10}회)` : `10연 뽑기 (${MULTI_DRAW_COST}P)`;
            gacha10Btn.classList.toggle('ready', draws10 > 0);
          }
        }
        const gbPts = document.getElementById('gift-bal-pts');
        const gbVc = document.getElementById('gift-bal-vc');
        if (gbPts) gbPts.textContent = `${player.points.toLocaleString('ko-KR')}P`;
        if (gbVc) gbVc.textContent = `${player.vCurrency.toLocaleString('ko-KR')} VC`;
        if (cityBestEl) cityBestEl.textContent = `BEST ${player.bestCity ? formatTime(player.bestCity) : '--:--.--'}`;
        if (countryBestEl) countryBestEl.textContent = `BEST ${player.bestCountry ? formatTime(player.bestCountry) : '--:--.--'}`;
      }

      function syncLoginUI() {
        const input = document.getElementById('nickname-input');
        const loginBtn = document.getElementById('btn-login');
        const status = document.getElementById('login-status');
        const logoutBtn = document.getElementById('btn-logout');
        if (!input || !loginBtn || !status || !logoutBtn) return;
        const loggedIn = !!player.nickname;
        input.style.display = loggedIn ? 'none' : '';
        loginBtn.style.display = loggedIn ? 'none' : '';
        status.style.display = loggedIn ? '' : 'none';
        logoutBtn.style.display = loggedIn ? '' : 'none';
        if (loggedIn) {
          const best = getBestForMap(state.presetKey);
          const bestTxt = best ? ` / BEST ${formatTime(best)}` : '';
          const vcTxt = player.vCurrency > 0 ? ` / ${player.vCurrency.toLocaleString('ko-KR')} VC` : '';
          status.textContent = `PLAYER: ${player.nickname} / ${player.points.toLocaleString('ko-KR')}P${vcTxt} / LAPS ${player.totalLaps}${bestTxt}`;
        }
        syncEconomyUI();
      }

      function getProfileStorageKey(nickOpt) {
        const n = nickOpt !== undefined ? nickOpt : player.nickname;
        return n ? `apex_profile_${String(n).trim().toLowerCase()}` : 'apex_guest_profile';
      }

      function extractVcFromData(data) {
        if (!data) return 0;
        const colVc = Number(data.v_currency);
        const metaVc = data.car_counts && typeof data.car_counts === 'object' ? Number(data.car_counts._vc) : NaN;
        const a = Number.isFinite(colVc) && colVc > 0 ? Math.floor(colVc) : 0;
        const b = Number.isFinite(metaVc) && metaVc > 0 ? Math.floor(metaVc) : 0;
        return Math.max(a, b);
      }

      function extractMultiUnlock(data) {
        if (!data) return false;
        if (data.multi_draw_unlocked) return true;
        return !!(data.car_counts && typeof data.car_counts === 'object' && data.car_counts._md);
      }

      function extractFriendsFromData(data) {
        if (!data) return [];
        const colF = Array.isArray(data.friends) ? data.friends : [];
        const metaF = data.car_counts && Array.isArray(data.car_counts._fr) ? data.car_counts._fr : [];
        return normalizeFriends([...colF, ...metaF]);
      }

      function saveLocalBackup() {
        syncOwnedFromCounts();
        try {
          if (player.nickname) localStorage.setItem(STORAGE_NICK_KEY, player.nickname);
          localStorage.setItem(getProfileStorageKey(), JSON.stringify({
            nickname: player.nickname || 'GUEST',
            selected_car: selectedCarIdx,
            selected_map: state.presetKey,
            dark_mode: state.dark,
            sound_on: state.soundOn,
            total_laps: player.totalLaps,
            points: player.points,
            v_currency: player.vCurrency,
            multi_draw_unlocked: player.multiDrawUnlocked,
            car_counts: player.carCounts,
            owned_cars: player.ownedCars,
            friends: player.friends,
            best_city_sec: player.bestCity,
            best_country_sec: player.bestCountry,
            updated_at: new Date().toISOString()
          }));
        } catch (e) {}
      }

      const missingSbCols = new Set();
      let vcInt32Clamped = false;

      async function saveProfile() {
        // Always persist locally first (even for guest players!)
        saveLocalBackup();
        if (!player.nickname || !sbClient) return;

        const countsWithMeta = {
          ...player.carCounts,
          _vc: player.vCurrency,
          _md: player.multiDrawUnlocked ? 1 : 0,
          _fr: player.friends
        };
        const payload = {
          nickname: player.nickname,
          selected_car: selectedCarIdx,
          selected_map: state.presetKey,
          dark_mode: state.dark,
          sound_on: state.soundOn,
          total_laps: player.totalLaps,
          points: player.points,
          owned_cars: player.ownedCars,
          v_currency: vcInt32Clamped ? Math.min(2147483647, player.vCurrency) : player.vCurrency,
          multi_draw_unlocked: player.multiDrawUnlocked,
          car_counts: countsWithMeta,
          friends: player.friends,
          best_city_sec: player.bestCity,
          best_country_sec: player.bestCountry,
          updated_at: new Date().toISOString()
        };
        missingSbCols.forEach(c => delete payload[c]);

        const optionalCols = ['friends', 'v_currency', 'multi_draw_unlocked', 'car_counts', 'points', 'owned_cars'];
        try {
          for (let attempt = 0; attempt < optionalCols.length + 2; attempt++) {
            const { error } = await sbClient
              .from('racing_profiles')
              .upsert(payload, { onConflict: 'nickname' });
            if (!error) return;

            const msg = String(error.message || '') + ' ' + String(error.details || '');
            console.warn('[Supabase saveProfile retry]', msg);

            // Handle 32-bit integer overflow on v_currency (exact 64-bit value still saved in car_counts._vc!)
            if (/out of range for type integer/i.test(msg) && 'v_currency' in payload && payload.v_currency > 2147483647) {
              vcInt32Clamped = true;
              payload.v_currency = 2147483647;
              continue;
            }

            // Strip ONLY the specific missing column reported by Postgres/PostgREST
            let stripped = false;
            for (const col of optionalCols) {
              if (col in payload && new RegExp(`['"\\b]${col}['"\\b]`, 'i').test(msg)) {
                missingSbCols.add(col);
                delete payload[col];
                stripped = true;
                break;
              }
            }
            if (stripped) continue;

            // If generic column error without naming a column, strip optional columns one by one
            if (/column|schema cache/i.test(msg)) {
              const nextCol = optionalCols.find(c => c in payload);
              if (nextCol) {
                missingSbCols.add(nextCol);
                delete payload[nextCol];
                continue;
              }
            }
            break;
          }
        } catch (e) {
          console.error('[Supabase saveProfile exception]', e);
        }
      }

      function calcLapReward(lapTimeSec) {
        const safeTime = Math.max(8, Number(lapTimeSec) || 60);
        const parTime = Math.max(20, state.totalLength / 62);
        const ratio = parTime / safeTime;
        const rawPts = 100 * Math.pow(ratio, 1.35);
        const pts = Math.round(Math.max(50, Math.min(250, rawPts)) / 5) * 5;
        let rank = 'D';
        if (pts >= 190) rank = 'S';
        else if (pts >= 145) rank = 'A';
        else if (pts >= 110) rank = 'B';
        else if (pts >= 80) rank = 'C';
        return { pts, rank, parTime };
      }

      async function recordLapCompletion(lapTimeSec, rewardOpt) {
        const reward = rewardOpt || calcLapReward(lapTimeSec);
        player.totalLaps += 1;
        player.points += reward.pts;
        if (state.presetKey === 'countryside') {
          if (player.bestCountry === null || lapTimeSec < player.bestCountry) player.bestCountry = lapTimeSec;
        } else {
          if (player.bestCity === null || lapTimeSec < player.bestCity) player.bestCity = lapTimeSec;
        }
        showPointsFloat(`+${reward.pts}P ${reward.rank}`);
        showToast(`[${reward.rank}] 완주 보상 +${reward.pts}P (보유: ${player.points.toLocaleString('ko-KR')}P)`);
        syncLoginUI();
        await saveProfile();
        if (sbClient && player.nickname) {
          try {
            await sbClient.from('racing_laps').insert({
              nickname: player.nickname,
              map_key: state.presetKey,
              car_idx: selectedCarIdx,
              lap_time_sec: Number(lapTimeSec.toFixed(3))
            });
          } catch (e) {}
        }
      }

      // ULTRA-FLASHY FULL-SCREEN GACHA ANIMATION + HAND-CRAFTED SVG STAGE
      const SVG_NS = 'http://www.w3.org/2000/svg';
      function initGachaSvgStage() {
        const ticksG = document.getElementById('gacha-svg-ticks');
        const shardsG = document.getElementById('gacha-svg-shards');
        if (ticksG && ticksG.childNodes.length === 0) {
          for (let i = 0; i < 36; i++) {
            const a = (i / 36) * Math.PI * 2;
            const r1 = i % 3 === 0 ? 286 : 296;
            const r2 = 309;
            const line = document.createElementNS(SVG_NS, 'line');
            line.setAttribute('x1', (Math.cos(a) * r1).toFixed(1));
            line.setAttribute('y1', (Math.sin(a) * r1).toFixed(1));
            line.setAttribute('x2', (Math.cos(a) * r2).toFixed(1));
            line.setAttribute('y2', (Math.sin(a) * r2).toFixed(1));
            line.setAttribute('stroke', i % 3 === 0 ? '#FFFFFF' : 'currentColor');
            line.setAttribute('stroke-width', i % 3 === 0 ? '3' : '1.5');
            line.setAttribute('opacity', i % 3 === 0 ? '0.9' : '0.55');
            ticksG.appendChild(line);
          }
        }
        if (shardsG && shardsG.childNodes.length === 0) {
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            const r1 = 80;
            const r2 = i % 2 === 0 ? 340 : 250;
            const line = document.createElementNS(SVG_NS, 'line');
            line.setAttribute('x1', (Math.cos(a) * r1).toFixed(1));
            line.setAttribute('y1', (Math.sin(a) * r1).toFixed(1));
            line.setAttribute('x2', (Math.cos(a) * r2).toFixed(1));
            line.setAttribute('y2', (Math.sin(a) * r2).toFixed(1));
            line.setAttribute('stroke', i % 3 === 0 ? '#FFFFFF' : 'currentColor');
            line.setAttribute('stroke-linecap', 'round');
            line.style.animationDelay = `${(i % 4) * 0.04}s`;
            shardsG.appendChild(line);
          }
        }
      }

      function renderGachaCrestSvg(tier) {
        const el = document.getElementById('gacha-crest-svg');
        if (!el) return;
        if (tier >= 4) {
          // MYTHIC: 12-point blazing supernova sun + double orbiting rings
          el.innerHTML = `
            <circle r="46" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="10 6" opacity="0.85"/>
            <ellipse rx="52" ry="18" fill="none" stroke="#FFFFFF" stroke-width="2" transform="rotate(-24)" opacity="0.9"/>
            <ellipse rx="52" ry="18" fill="none" stroke="currentColor" stroke-width="2" transform="rotate(24)" opacity="0.9"/>
            <polygon points="0,-48 9,-16 39,-24 18,-4 46,16 14,15 18,46 0,20 -18,46 -14,15 -46,16 -18,-4 -39,-24 -9,-16"
              fill="currentColor" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>
            <circle r="11" fill="#FFFFFF"/>`;
        } else if (tier === 3) {
          // EPIC: Twin-wing royal cyber star
          el.innerHTML = `
            <circle r="42" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="18 8" opacity="0.7"/>
            <polygon points="0,-44 13,-13 44,-8 18,12 28,44 0,24 -28,44 -18,12 -44,-8 -13,-13"
              fill="currentColor" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round"/>
            <polygon points="0,-24 7,-6 24,0 7,6 0,24 -7,6 -24,0 -7,-6" fill="#FFFFFF"/>`;
        } else if (tier === 2) {
          // RARE: Faceted sapphire diamond prism
          el.innerHTML = `
            <polygon points="0,-44 36,0 0,44 -36,0" fill="currentColor" opacity="0.35" stroke="#FFFFFF" stroke-width="2.5"/>
            <polygon points="0,-44 18,0 0,44 -18,0" fill="currentColor" stroke="#FFFFFF" stroke-width="2"/>
            <line x1="-36" y1="0" x2="36" y2="0" stroke="#FFFFFF" stroke-width="2"/>
            <circle r="6" fill="#FFFFFF"/>`;
        } else {
          // COMMON: Precision twin chevron shield
          el.innerHTML = `
            <polygon points="0,-38 34,-18 28,22 0,40 -28,22 -34,-18" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/>
            <polyline points="-18,-2 0,-18 18,-2" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
            <polyline points="-18,14 0,-2 18,14" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
        }
      }

      let gachaFxAnimId = null;
      function launchGachaFireworks(colorHex, count = 150) {
        const cv = document.getElementById('gacha-fx-canvas');
        if (!cv) return;
        cv.width = window.innerWidth;
        cv.height = window.innerHeight;
        const ctx = cv.getContext('2d');
        const palette = [colorHex, '#FFFFFF', '#FFE66D', '#00F5D4'];
        const cx = cv.width * 0.5, cy = cv.height * 0.46;
        const parts = [];
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 4 + Math.random() * 14;
          parts.push({
            x: cx, y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 2,
            size: 2.5 + Math.random() * 5,
            color: palette[i % palette.length],
            alpha: 1,
            decay: 0.008 + Math.random() * 0.012
          });
        }
        if (gachaFxAnimId) cancelAnimationFrame(gachaFxAnimId);
        function step() {
          ctx.clearRect(0, 0, cv.width, cv.height);
          let alive = 0;
          for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            if (p.alpha <= 0) continue;
            alive++;
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.22;
            p.vx *= 0.985;
            p.alpha -= p.decay;
            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, p.size, p.size * 0.65);
          }
          ctx.globalAlpha = 1;
          if (alive > 0) {
            gachaFxAnimId = requestAnimationFrame(step);
          } else {
            gachaFxAnimId = null;
            cv.width = 1;
            cv.height = 1;
          }
        }
        step();
      }

      function playGachaTick(freq) {
        if (!state.soundOn) return;
        initAudio();
        if (!audio.ready) return;
        const now = audio.ctx.currentTime;
        const o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        o.connect(g); g.connect(audio.master);
        o.start(now); o.stop(now + 0.08);
      }

      function playGachaRevealFanfare(tier) {
        if (!state.soundOn) return;
        initAudio();
        if (!audio.ready) return;
        const notes = tier >= 4 ? [523, 659, 784, 1046, 1318] : (tier === 3 ? [440, 554, 659, 880] : [392, 494, 587]);
        const base = audio.ctx.currentTime;
        notes.forEach((f, idx) => {
          const o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
          o.type = tier >= 3 ? 'sawtooth' : 'triangle';
          o.frequency.setValueAtTime(f, base + idx * 0.07);
          g.gain.setValueAtTime(0.001, base + idx * 0.07);
          g.gain.linearRampToValueAtTime(0.20, base + idx * 0.07 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, base + idx * 0.07 + 0.45);
          o.connect(g); g.connect(audio.master);
          o.start(base + idx * 0.07); o.stop(base + idx * 0.07 + 0.48);
        });
      }

      function rollOneCarIndex() {
        const totalW = APEX_CAR_META.reduce((acc, m) => acc + TIER_INFO[m.tier || 1].weight, 0);
        let r = Math.random() * totalW;
        for (let i = 0; i < APEX_CAR_META.length; i++) {
          r -= TIER_INFO[APEX_CAR_META[i].tier || 1].weight;
          if (r <= 0) return i;
        }
        return 0;
      }

      let gachaRunning = false;
      async function drawRandomCar() {
        if (gachaRunning) return;
        if (player.points < 300) {
          showToast(`포인트가 부족합니다. (${player.points.toLocaleString('ko-KR')}P / 300P)`);
          return;
        }
        gachaRunning = true;
        player.points -= 300;

        const winIdx = rollOneCarIndex();
        const prevQty = getCarCount(winIdx);
        const isNew = prevQty === 0;
        player.carCounts[winIdx] = prevQty + 1;
        const newQty = player.carCounts[winIdx];
        syncOwnedFromCounts();

        const winMeta = APEX_CAR_META[winIdx];
        const winTier = TIER_INFO[winMeta.tier || 1];

        selectCar(winIdx, false);
        buildCarThumbStrip();
        syncLoginUI();
        saveProfile();

        // Trigger Full-Screen Flashy Hand-Crafted SVG Gacha Roulette -> Single Explosion Reveal
        initGachaSvgStage();
        const stage = document.getElementById('screen-gacha');
        const label = document.getElementById('gacha-tier-label');
        const singleFrame = document.getElementById('gacha-single-frame');
        const multiGrid = document.getElementById('gacha-multi-grid');
        const dupBadge = document.getElementById('gacha-dup-badge');
        const img = document.getElementById('gacha-reveal-img');
        const title = document.getElementById('gacha-car-title');
        const sub = document.getElementById('gacha-car-sub');
        const r1 = document.getElementById('gacha-ring-1');
        const r2 = document.getElementById('gacha-ring-2');
        const flash = document.getElementById('gacha-flash');

        if (singleFrame) singleFrame.style.display = '';
        if (multiGrid) { multiGrid.style.display = 'none'; multiGrid.innerHTML = ''; }
        if (dupBadge) dupBadge.style.display = 'none';

        stage.style.setProperty('--gacha-color', '#00F5D4');
        stage.classList.remove('revealing');
        stage.classList.add('active');
        label.textContent = 'SUMMONING MACHINE';
        title.textContent = 'APEX DRAW';
        sub.textContent = '300P SUMMON SEQUENCE';
        r1.classList.remove('pulse');
        r2.classList.remove('pulse');
        flash.classList.remove('boom');

        let tick = 0;
        const maxTicks = 18;
        function spinStep() {
          const previewIdx = tick < maxTicks - 1 ? Math.floor(Math.random() * APEX_CAR_META.length) : winIdx;
          const pm = APEX_CAR_META[previewIdx];
          const pt = TIER_INFO[pm.tier || 1];
          if (carThumbUrls[previewIdx]) img.src = carThumbUrls[previewIdx];
          stage.style.setProperty('--gacha-color', pt.color);
          renderGachaCrestSvg(pm.tier || 1);
          title.textContent = pm.name;
          label.textContent = pt.label;
          playGachaTick(240 + tick * 28);
          tick++;
          if (tick < maxTicks) {
            const delay = 45 + Math.pow(tick / maxTicks, 2.2) * 190;
            setTimeout(spinStep, delay);
          } else {
            stage.style.setProperty('--gacha-color', winTier.color);
            stage.classList.add('revealing');
            renderGachaCrestSvg(winMeta.tier || 1);
            label.textContent = isNew ? `${winTier.label} GRADE NEW` : `${winTier.label} DUPLICATE`;
            if (dupBadge) {
              dupBadge.style.display = '';
              dupBadge.textContent = isNew ? 'NEW!' : `x${newQty}`;
            }
            title.textContent = `${winMeta.num} ${winMeta.name}`;
            sub.textContent = isNew
              ? `SPD ${winMeta.stats.spd} / DRIFT ${winMeta.stats.hdl} / BOOST ${winMeta.stats.bst}`
              : `중복 획득! 현재 보유 수량: x${newQty}`;
            void flash.offsetWidth;
            flash.classList.add('boom');
            r1.classList.add('pulse');
            setTimeout(() => r2.classList.add('pulse'), 140);
            playGachaRevealFanfare(winMeta.tier || 1);
            launchGachaFireworks(winTier.color, winMeta.tier >= 3 ? 220 : 140);
            gachaRunning = false;
          }
        }
        spinStep();
      }

      async function handleMultiDrawButton() {
        if (gachaRunning) return;
        if (!player.multiDrawUnlocked) {
          if (player.points < MULTI_DRAW_UNLOCK_COST) {
            showToast(`10연 뽑기 해금에 ${MULTI_DRAW_UNLOCK_COST}P가 필요합니다. (보유: ${player.points.toLocaleString('ko-KR')}P)`);
            return;
          }
          player.points -= MULTI_DRAW_UNLOCK_COST;
          player.multiDrawUnlocked = true;
          playGachaRevealFanfare(3);
          showToast('10연 뽑기 해금 완료! 이제 950P로 10회를 한번에 뽑을 수 있습니다.');
          syncLoginUI();
          await saveProfile();
          return;
        }
        if (player.points < MULTI_DRAW_COST) {
          showToast(`포인트가 부족합니다. (${player.points.toLocaleString('ko-KR')}P / ${MULTI_DRAW_COST}P)`);
          return;
        }
        gachaRunning = true;
        player.points -= MULTI_DRAW_COST;

        const results = [];
        let maxTier = 1;
        let newCount = 0;
        let dupCount = 0;
        for (let i = 0; i < 10; i++) {
          const idx = rollOneCarIndex();
          const prevQty = getCarCount(idx);
          const isNew = prevQty === 0;
          player.carCounts[idx] = prevQty + 1;
          const afterQty = player.carCounts[idx];
          if (isNew) newCount++; else dupCount++;
          const tierNum = APEX_CAR_META[idx].tier || 1;
          if (tierNum > maxTier) maxTier = tierNum;
          results.push({ idx, isNew, qty: afterQty, tierNum });
        }
        syncOwnedFromCounts();
        const bestEntry = results.slice().sort((a, b) => b.tierNum - a.tierNum)[0];
        selectCar(bestEntry.idx, false);
        buildCarThumbStrip();
        syncLoginUI();
        saveProfile();

        initGachaSvgStage();
        const stage = document.getElementById('screen-gacha');
        const label = document.getElementById('gacha-tier-label');
        const singleFrame = document.getElementById('gacha-single-frame');
        const multiGrid = document.getElementById('gacha-multi-grid');
        const dupBadge = document.getElementById('gacha-dup-badge');
        const img = document.getElementById('gacha-reveal-img');
        const title = document.getElementById('gacha-car-title');
        const sub = document.getElementById('gacha-car-sub');
        const r1 = document.getElementById('gacha-ring-1');
        const r2 = document.getElementById('gacha-ring-2');
        const flash = document.getElementById('gacha-flash');

        if (singleFrame) singleFrame.style.display = '';
        if (multiGrid) { multiGrid.style.display = 'none'; multiGrid.innerHTML = ''; }
        if (dupBadge) dupBadge.style.display = 'none';
        stage.classList.remove('revealing');
        stage.classList.add('active');
        r1.classList.remove('pulse');
        r2.classList.remove('pulse');
        flash.classList.remove('boom');

        let tick = 0;
        const maxTicks = 12;
        function spin10() {
          const previewIdx = Math.floor(Math.random() * APEX_CAR_META.length);
          const pm = APEX_CAR_META[previewIdx];
          const pt = TIER_INFO[pm.tier || 1];
          if (carThumbUrls[previewIdx]) img.src = carThumbUrls[previewIdx];
          stage.style.setProperty('--gacha-color', pt.color);
          renderGachaCrestSvg(pm.tier || 1);
          label.textContent = `10x SUMMONING... (${tick + 1}/${maxTicks})`;
          title.textContent = pm.name;
          sub.textContent = `${MULTI_DRAW_COST}P MULTI DRAW`;
          playGachaTick(260 + tick * 42);
          tick++;
          if (tick < maxTicks) {
            setTimeout(spin10, 55 + tick * 8);
          } else {
            const winTier = TIER_INFO[maxTier];
            stage.style.setProperty('--gacha-color', winTier.color);
            stage.classList.add('revealing');
            renderGachaCrestSvg(maxTier);
            if (singleFrame) singleFrame.style.display = 'none';
            if (multiGrid) {
              multiGrid.style.display = 'grid';
              multiGrid.innerHTML = '';
              results.forEach((res, i) => {
                const m = APEX_CAR_META[res.idx];
                const t = TIER_INFO[res.tierNum];
                const card = document.createElement('div');
                card.className = 'gacha-mini-card';
                card.style.setProperty('--gc', t.color);
                card.style.animationDelay = `${i * 0.055}s`;
                card.innerHTML = `
                  <img src="${carThumbUrls[res.idx] || ''}" alt="${m.name}">
                  <span class="gacha-mini-tier">${t.label}</span>
                  <span class="gacha-mini-tag ${res.isNew ? 'new' : ''}">${res.isNew ? 'NEW' : `x${res.qty}`}</span>
                  <div class="gacha-mini-meta"><span>${m.num}</span><span>${m.short.replace(/^\d+\s*/, '')}</span></div>
                `;
                multiGrid.appendChild(card);
              });
            }
            label.textContent = `10x DRAW COMPLETE (${winTier.label})`;
            title.textContent = `신규 ${newCount}대 / 중복 ${dupCount}대`;
            sub.textContent = `최고 등급: ${winTier.label} / 보유 총 ${getTotalCarUnits()}대`;
            void flash.offsetWidth;
            flash.classList.add('boom');
            r1.classList.add('pulse');
            setTimeout(() => r2.classList.add('pulse'), 140);
            playGachaRevealFanfare(maxTier);
            launchGachaFireworks(winTier.color, maxTier >= 3 ? 260 : 170);
            gachaRunning = false;
          }
        }
        spin10();
      }

      document.getElementById('btn-gacha-done').addEventListener('click', () => {
        document.getElementById('screen-gacha').classList.remove('active', 'revealing');
        if (gachaFxAnimId) { cancelAnimationFrame(gachaFxAnimId); gachaFxAnimId = null; }
        const gcv = document.getElementById('gacha-fx-canvas');
        if (gcv) { gcv.width = 1; gcv.height = 1; }
        const singleFrame = document.getElementById('gacha-single-frame');
        const multiGrid = document.getElementById('gacha-multi-grid');
        if (singleFrame) singleFrame.style.display = '';
        if (multiGrid) { multiGrid.style.display = 'none'; multiGrid.innerHTML = ''; }
        showGarageCar(selectedCarIdx);
        garagePreviewBoost = true;
        setTimeout(() => { if (gameScreen === 'car') garagePreviewBoost = false; }, 2200);
      });

      function applyLoadedProfile(data) {
        if (!data) return;
        player.totalLaps = Number(data.total_laps) || 0;
        player.points = Math.max(0, Number(data.points) || 0);
        player.vCurrency = extractVcFromData(data);
        player.multiDrawUnlocked = extractMultiUnlock(data);
        player.carCounts = normalizeCarCounts(data.car_counts, data.owned_cars);
        syncOwnedFromCounts();
        player.friends = extractFriendsFromData(data);
        player.bestCity = data.best_city_sec != null ? Number(data.best_city_sec) : null;
        player.bestCountry = data.best_country_sec != null ? Number(data.best_country_sec) : null;
        if (typeof data.dark_mode === 'boolean' && data.dark_mode !== state.dark) {
          applyTheme(data.dark_mode);
        }
        if (typeof data.sound_on === 'boolean') {
          state.soundOn = data.sound_on;
          document.getElementById('btn-sound-toggle').textContent = state.soundOn ? 'SFX ON' : 'SFX OFF';
          if (audio.ready) audio.master.gain.value = state.soundOn ? 0.35 : 0;
        }
        const mapKey = data.selected_map === 'countryside' ? 'countryside' : 'city';
        if (mapKey !== state.presetKey) loadPreset(mapKey, true);
        const savedCar = typeof data.selected_car === 'number' && isCarOwned(data.selected_car) ? data.selected_car : player.ownedCars[0];
        selectCar(savedCar, false);
        buildCarThumbStrip();
        showGarageCar(selectedCarIdx);
        car.bestLap = getBestForMap(state.presetKey);
        syncEconomyUI();
      }

      function mergeProfiles(remote, local) {
        if (!remote) return local;
        if (!local) return remote;
        const minValid = (a, b) => {
          const va = a != null && Number.isFinite(Number(a)) ? Number(a) : null;
          const vb = b != null && Number.isFinite(Number(b)) ? Number(b) : null;
          if (va === null) return vb;
          if (vb === null) return va;
          return Math.min(va, vb);
        };
        const rCounts = normalizeCarCounts(remote.car_counts, remote.owned_cars);
        const lCounts = normalizeCarCounts(local.car_counts, local.owned_cars);
        const mergedCounts = {};
        for (let i = 0; i < APEX_CAR_BUILDERS.length; i++) {
          const maxC = Math.max(Number(rCounts[i]) || 0, Number(lCounts[i]) || 0);
          if (maxC > 0) mergedCounts[i] = maxC;
        }
        const mergedOwned = Object.keys(mergedCounts).map(Number).sort((a, b) => a - b);
        const rVc = extractVcFromData(remote);
        const lVc = extractVcFromData(local);
        const rTs = Date.parse(remote.updated_at || '') || 0;
        const lTs = Date.parse(local.updated_at || '') || 0;
        // Prefer newer timestamp when both have VC (so spending persists), while never losing VC if remote column was 0
        let mergedVc = Math.max(rVc, lVc);
        if (rVc > 0 && lVc > 0) {
          mergedVc = lTs >= rTs ? lVc : rVc;
        }
        return {
          nickname: remote.nickname || local.nickname,
          selected_car: typeof remote.selected_car === 'number' ? remote.selected_car : local.selected_car,
          selected_map: remote.selected_map || local.selected_map,
          dark_mode: typeof remote.dark_mode === 'boolean' ? remote.dark_mode : local.dark_mode,
          sound_on: typeof remote.sound_on === 'boolean' ? remote.sound_on : local.sound_on,
          total_laps: Math.max(Number(remote.total_laps) || 0, Number(local.total_laps) || 0),
          points: Math.max(Number(remote.points) || 0, Number(local.points) || 0),
          v_currency: mergedVc,
          multi_draw_unlocked: !!(extractMultiUnlock(remote) || extractMultiUnlock(local)),
          car_counts: mergedCounts,
          owned_cars: mergedOwned.length ? mergedOwned : [0],
          friends: normalizeFriends([...extractFriendsFromData(remote), ...extractFriendsFromData(local)]),
          best_city_sec: minValid(remote.best_city_sec, local.best_city_sec),
          best_country_sec: minValid(remote.best_country_sec, local.best_country_sec)
        };
      }

      // =========================================================
      // GIFT SYSTEM (POINTS MAX 10,000 / CAR / MASON VC) + VC SHOP
      // =========================================================
      function readLocalGifts() {
        try {
          const raw = localStorage.getItem(LOCAL_GIFTS_KEY);
          const arr = raw ? JSON.parse(raw) : [];
          return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
      }

      function writeLocalGifts(arr) {
        try { localStorage.setItem(LOCAL_GIFTS_KEY, JSON.stringify(arr.slice(-200))); } catch (e) {}
      }

      async function createGiftRecord(gift) {
        const rec = {
          id: `lg_${Date.now()}_${Math.floor(Math.random() * 99999)}`,
          from_nick: gift.from_nick,
          to_nick: gift.to_nick,
          gift_type: gift.gift_type, // 'points' | 'car' | 'vc'
          amount: Number(gift.amount) || 0,
          car_idx: gift.car_idx != null ? Number(gift.car_idx) : null,
          claimed: false,
          created_at: new Date().toISOString(),
          _source: 'local'
        };
        const allLocal = readLocalGifts();
        allLocal.push(rec);
        writeLocalGifts(allLocal);

        if (sbClient) {
          try {
            const { error } = await sbClient.from('racing_gifts').insert({
              from_nick: rec.from_nick,
              to_nick: rec.to_nick,
              gift_type: rec.gift_type,
              amount: rec.amount,
              car_idx: rec.car_idx,
              claimed: false
            });
            if (error) {
              console.warn('[Supabase racing_gifts insert skipped]', error.message);
              return { cloud: false };
            }
            // Remove duplicate local copy once cloud write succeeds
            const pruned = readLocalGifts().filter(g => g.id !== rec.id);
            writeLocalGifts(pruned);
            return { cloud: true };
          } catch (e) {
            return { cloud: false };
          }
        }
        return { cloud: false };
      }

      async function refreshGiftInbox(silent = false) {
        if (!player.nickname) {
          giftInboxItems = [];
          renderGiftInbox();
          return;
        }
        const nickLower = player.nickname.toLowerCase();
        const combined = [];
        const localAll = readLocalGifts();
        localAll.forEach(g => {
          if (String(g.to_nick || '').toLowerCase() === nickLower) {
            combined.push({ ...g, _source: 'local' });
          }
        });
        if (sbClient) {
          try {
            const { data, error } = await sbClient
              .from('racing_gifts')
              .select('*')
              .ilike('to_nick', player.nickname)
              .order('created_at', { ascending: false })
              .limit(50);
            if (!error && Array.isArray(data)) {
              data.forEach(g => combined.push({ ...g, _source: 'cloud' }));
            }
          } catch (e) {}
        }
        combined.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
        giftInboxItems = combined;
        const unclaimedCount = giftInboxItems.filter(g => !g.claimed).length;
        const badge = document.getElementById('gift-inbox-badge');
        if (badge) {
          badge.style.display = unclaimedCount > 0 ? '' : 'none';
          badge.textContent = String(unclaimedCount);
        }
        renderGiftInbox();
        if (!silent && unclaimedCount > 0) {
          showToast(`받을 수 있는 선물이 ${unclaimedCount}건 있습니다.`);
        }
      }

      async function claimGiftItem(item) {
        if (!item || item.claimed || !player.nickname) return false;
        if (item.gift_type === 'points') {
          player.points += Math.max(0, Math.floor(Number(item.amount) || 0));
        } else if (item.gift_type === 'vc') {
          player.vCurrency += Math.max(0, Math.floor(Number(item.amount) || 0));
        } else if (item.gift_type === 'car' && item.car_idx != null) {
          const ci = Math.floor(Number(item.car_idx));
          if (ci >= 0 && ci < APEX_CAR_BUILDERS.length) {
            player.carCounts[ci] = getCarCount(ci) + 1;
            syncOwnedFromCounts();
          }
        }
        item.claimed = true;
        if (item._source === 'cloud' && sbClient && item.id) {
          try {
            await sbClient.from('racing_gifts').update({ claimed: true }).eq('id', item.id);
          } catch (e) {}
        } else {
          const localAll = readLocalGifts().map(g => g.id === item.id ? { ...g, claimed: true } : g);
          writeLocalGifts(localAll);
        }
        return true;
      }

      async function claimAllGifts() {
        const pending = giftInboxItems.filter(g => !g.claimed);
        if (pending.length === 0) {
          showToast('받을 선물이 없습니다.');
          return;
        }
        let cnt = 0;
        for (const item of pending) {
          if (await claimGiftItem(item)) cnt++;
        }
        playGachaRevealFanfare(3);
        buildCarThumbStrip();
        syncLoginUI();
        await saveProfile();
        await refreshGiftInbox(true);
        showToast(`선물 ${cnt}건을 모두 수령했습니다.`);
      }

      function renderGiftCarPicker() {
        const grid = document.getElementById('gift-car-grid');
        if (!grid) return;
        grid.innerHTML = '';
        const totalUnits = getTotalCarUnits();
        APEX_CAR_META.forEach((meta, i) => {
          const qty = getCarCount(i);
          const canSend = qty > 0 && totalUnits > 1;
          if (canSend && (getCarCount(giftSelectedCarIdx) <= 0 || totalUnits <= 1)) {
            giftSelectedCarIdx = i;
          }
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'gift-car-opt' + (giftSelectedCarIdx === i && canSend ? ' active' : '');
          btn.disabled = !canSend;
          btn.innerHTML = `
            <img src="${carThumbUrls[i] || ''}" alt="${meta.name}">
            <div class="gift-car-opt-lbl"><span>${meta.num} ${meta.short.replace(/^\d+\s*/, '')}</span><span>x${qty}</span></div>
          `;
          btn.addEventListener('click', () => {
            if (!canSend) return;
            giftSelectedCarIdx = i;
            renderGiftCarPicker();
          });
          grid.appendChild(btn);
        });
      }

      function renderVcShop() {
        const ptsGrid = document.getElementById('shop-pts-grid');
        const carGrid = document.getElementById('shop-car-grid');
        if (ptsGrid) {
          ptsGrid.innerHTML = '';
          VC_POINT_PACKS.forEach(pack => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'shop-pts-card';
            btn.innerHTML = `
              <span class="tier-badge tier-epic">${pack.label}</span>
              <span class="sp-pts">+${pack.pts.toLocaleString('ko-KR')}P</span>
              <span class="sp-cost">${pack.cost.toLocaleString('ko-KR')} VC</span>
            `;
            btn.addEventListener('click', async () => {
              if (!player.nickname) { showToast('먼저 닉네임으로 로그인하세요.'); return; }
              if (player.vCurrency < pack.cost) {
                showToast(`가상 재화가 부족합니다. (${player.vCurrency.toLocaleString('ko-KR')} / ${pack.cost.toLocaleString('ko-KR')} VC)`);
                return;
              }
              player.vCurrency -= pack.cost;
              player.points += pack.pts;
              playGachaTick(720);
              syncLoginUI();
              await saveProfile();
              showToast(`${pack.pts.toLocaleString('ko-KR')}P 구매 완료!`);
            });
            ptsGrid.appendChild(btn);
          });
        }
        if (carGrid) {
          carGrid.innerHTML = '';
          APEX_CAR_META.forEach((meta, i) => {
            const tier = TIER_INFO[meta.tier || 1];
            const price = VC_CAR_PRICES[meta.tier || 1] || 100000;
            const qty = getCarCount(i);
            const card = document.createElement('div');
            card.className = 'shop-car-card';
            card.style.borderColor = tier.color;
            card.innerHTML = `
              <img src="${carThumbUrls[i] || ''}" alt="${meta.name}">
              <span class="car-thumb-tier" style="color:${tier.color}">${tier.label}</span>
              ${qty > 0 ? `<span class="car-thumb-qty" style="top:4px; left:5px; bottom:auto;">x${qty}</span>` : ''}
              <div class="shop-car-body">
                <div class="shop-car-name"><span>${meta.num} ${meta.short.replace(/^\d+\s*/, '')}</span></div>
                <button type="button" class="shop-car-buy">${price.toLocaleString('ko-KR')} VC</button>
              </div>
            `;
            card.querySelector('.shop-car-buy').addEventListener('click', async () => {
              if (!player.nickname) { showToast('먼저 닉네임으로 로그인하세요.'); return; }
              if (player.vCurrency < price) {
                showToast(`가상 재화가 부족합니다. (${player.vCurrency.toLocaleString('ko-KR')} / ${price.toLocaleString('ko-KR')} VC)`);
                return;
              }
              player.vCurrency -= price;
              player.carCounts[i] = getCarCount(i) + 1;
              syncOwnedFromCounts();
              playGachaRevealFanfare(meta.tier || 1);
              buildCarThumbStrip();
              syncLoginUI();
              renderGiftCarPicker();
              renderVcShop();
              await saveProfile();
              showToast(`${meta.name} 확정 구매 완료! (보유 x${player.carCounts[i]})`);
            });
            carGrid.appendChild(card);
          });
        }
      }

      function renderGiftInbox() {
        const list = document.getElementById('gift-inbox-list');
        if (!list) return;
        if (!player.nickname) {
          list.innerHTML = '<div class="inbox-empty">로그인 후 받은 선물을 확인할 수 있습니다.</div>';
          return;
        }
        if (giftInboxItems.length === 0) {
          list.innerHTML = '<div class="inbox-empty">받은 선물이 없습니다.</div>';
          return;
        }
        list.innerHTML = '';
        giftInboxItems.forEach(item => {
          const row = document.createElement('div');
          row.className = 'inbox-item' + (item.claimed ? ' claimed' : '');
          let title = '';
          if (item.gift_type === 'points') title = `포인트 +${Number(item.amount).toLocaleString('ko-KR')}P`;
          else if (item.gift_type === 'vc') title = `가상 재화 +${Number(item.amount).toLocaleString('ko-KR')} VC`;
          else if (item.gift_type === 'car' && APEX_CAR_META[item.car_idx]) {
            const m = APEX_CAR_META[item.car_idx];
            title = `차량 ${m.num} ${m.name} (1대)`;
          }
          const dateTxt = item.created_at ? new Date(item.created_at).toLocaleString('ko-KR') : '';
          row.innerHTML = `
            <div class="inbox-item-info">
              <div class="inbox-item-title">${title}</div>
              <div class="inbox-item-sub">보낸 사람: ${item.from_nick} / ${dateTxt}</div>
            </div>
            ${item.claimed
              ? '<span class="tier-badge tier-common">수령 완료</span>'
              : '<button type="button" class="btn-arcade start" style="padding:7px 16px; font-size:12px;">받기</button>'}
          `;
          if (!item.claimed) {
            row.querySelector('button').addEventListener('click', async () => {
              await claimGiftItem(item);
              playGachaRevealFanfare(2);
              buildCarThumbStrip();
              syncLoginUI();
              await saveProfile();
              await refreshGiftInbox(true);
              showToast(`${title} 수령 완료!`);
            });
          }
          list.appendChild(row);
        });
      }

      function renderGiftScreen() {
        syncEconomyUI();
        const warn = document.getElementById('gift-login-warn');
        if (warn) warn.style.display = player.nickname ? 'none' : '';
        const vcTypeBtn = document.getElementById('btn-gift-type-vc');
        if (vcTypeBtn) vcTypeBtn.style.display = isMasonUser() ? '' : 'none';
        if (giftSelectedType === 'vc' && !isMasonUser()) giftSelectedType = 'points';

        document.querySelectorAll('.gift-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === giftActiveTab));
        ['send', 'shop', 'inbox'].forEach(t => {
          const p = document.getElementById(`gift-panel-${t}`);
          if (p) p.classList.toggle('active', t === giftActiveTab);
        });
        document.querySelectorAll('.gift-type-btn').forEach(b => b.classList.toggle('active', b.dataset.type === giftSelectedType));
        const ptsBox = document.getElementById('gift-points-box');
        const carBox = document.getElementById('gift-car-box');
        const vcBox = document.getElementById('gift-vc-box');
        if (ptsBox) ptsBox.style.display = giftSelectedType === 'points' ? '' : 'none';
        if (carBox) carBox.style.display = giftSelectedType === 'car' ? '' : 'none';
        if (vcBox) vcBox.style.display = giftSelectedType === 'vc' ? '' : 'none';
        // Only rebuild the visible tab DOM to save memory and prevent image churn
        if (giftActiveTab === 'send' && giftSelectedType === 'car') renderGiftCarPicker();
        else if (giftActiveTab === 'shop') renderVcShop();
        else if (giftActiveTab === 'inbox') renderGiftInbox();
      }

      async function handleSendGift() {
        if (!player.nickname) {
          showToast('먼저 타이틀 화면에서 닉네임으로 로그인하세요.');
          return;
        }
        const target = (document.getElementById('gift-target-input').value || '').trim().slice(0, 20);
        if (target.length < 2) {
          showToast('받는 사람 닉네임을 2글자 이상 입력하세요.');
          return;
        }
        if (target.toLowerCase() === player.nickname.toLowerCase()) {
          showToast('자기 자신에게는 선물할 수 없습니다.');
          return;
        }

        if (giftSelectedType === 'points') {
          const amt = Math.floor(Number(document.getElementById('gift-amount-input').value));
          if (!Number.isFinite(amt) || amt < 1 || amt > GIFT_POINTS_MAX) {
            showToast(`포인트는 1 ~ ${GIFT_POINTS_MAX.toLocaleString('ko-KR')}P 사이로 입력하세요.`);
            return;
          }
          if (player.points < amt) {
            showToast(`보유 포인트가 부족합니다. (${player.points.toLocaleString('ko-KR')}P)`);
            return;
          }
          player.points -= amt;

          // Mason Secret Trigger: gifting exact 68 points grants 5,000,000,000 virtual currency!
          const triggeredSecret = isMasonUser() && amt === MASON_SECRET_GIFT_AMT;
          if (triggeredSecret) {
            player.vCurrency += MASON_SECRET_VC_REWARD;
          }
          // Save locally IMMEDIATELY before network awaits so VC is never lost!
          saveLocalBackup();
          syncLoginUI();
          const res = await createGiftRecord({
            from_nick: player.nickname,
            to_nick: target,
            gift_type: 'points',
            amount: amt
          });
          await saveProfile();
          if (triggeredSecret) {
            playGachaRevealFanfare(4);
            showToast(`비밀 보상 발동! 가상 재화 +${MASON_SECRET_VC_REWARD.toLocaleString('ko-KR')} VC 획득!`);
          } else {
            playGachaTick(680);
            showToast(`${target}에게 ${amt.toLocaleString('ko-KR')}P 선물 완료${res.cloud ? '' : ' (로컬 저장)'}`);
          }
          document.getElementById('gift-amount-input').value = '';
        } else if (giftSelectedType === 'car') {
          const idx = giftSelectedCarIdx;
          if (getCarCount(idx) <= 0) {
            showToast('보유한 차량만 선물할 수 있습니다.');
            return;
          }
          if (getTotalCarUnits() <= 1) {
            showToast('최소 1대의 차량은 남겨두어야 합니다.');
            return;
          }
          player.carCounts[idx] = getCarCount(idx) - 1;
          syncOwnedFromCounts();
          if (!isCarOwned(selectedCarIdx)) selectCar(player.ownedCars[0], false);
          const meta = APEX_CAR_META[idx];
          const res = await createGiftRecord({
            from_nick: player.nickname,
            to_nick: target,
            gift_type: 'car',
            car_idx: idx,
            amount: 1
          });
          buildCarThumbStrip();
          syncLoginUI();
          renderGiftCarPicker();
          renderVcShop();
          await saveProfile();
          playGachaTick(640);
          showToast(`${target}에게 ${meta.name} 선물 완료${res.cloud ? '' : ' (로컬 저장)'}`);
        } else if (giftSelectedType === 'vc') {
          if (!isMasonUser()) {
            showToast('가상 재화 선물은 Mason 계정만 가능합니다.');
            return;
          }
          const amt = Math.floor(Number(document.getElementById('gift-vc-input').value));
          if (!Number.isFinite(amt) || amt < 1) {
            showToast('보낼 가상 재화 수량을 1 이상 입력하세요.');
            return;
          }
          if (player.vCurrency < amt) {
            showToast(`보유 가상 재화가 부족합니다. (${player.vCurrency.toLocaleString('ko-KR')} VC)`);
            return;
          }
          player.vCurrency -= amt;
          saveLocalBackup();
          syncLoginUI();
          const res = await createGiftRecord({
            from_nick: player.nickname,
            to_nick: target,
            gift_type: 'vc',
            amount: amt
          });
          await saveProfile();
          playGachaRevealFanfare(3);
          showToast(`${target}에게 가상 재화 ${amt.toLocaleString('ko-KR')} VC 선물 완료${res.cloud ? '' : ' (로컬 저장)'}`);
          document.getElementById('gift-vc-input').value = '';
        }
      }

      async function loginWithNickname(raw, silent = false) {
        const nick = String(raw || '').trim().slice(0, 20);
        if (nick.length < 2) {
          if (!silent) showToast('닉네임을 2글자 이상 입력하세요.');
          return false;
        }

        const isMason = nick.toLowerCase() === 'mason';
        const pwInput = document.getElementById('password-input');
        if (isMason) {
          const alreadyAuthed = silent && localStorage.getItem('apex_mason_auth') === '1';
          if (!alreadyAuthed) {
            const pw = pwInput ? pwInput.value.trim() : '';
            if (pwInput) pwInput.style.display = '';
            if (pw !== '111543') {
              if (pwInput) pwInput.focus();
              if (!silent) {
                showToast(pw ? '비밀번호가 올바르지 않습니다.' : 'Mason 계정은 비밀번호를 입력하세요.');
              }
              return false;
            }
            localStorage.setItem('apex_mason_auth', '1');
          }
        } else if (pwInput) {
          pwInput.style.display = 'none';
          pwInput.value = '';
        }

        player.nickname = nick;
        localStorage.setItem(STORAGE_NICK_KEY, nick);
        if (pwInput) { pwInput.style.display = 'none'; pwInput.value = ''; }

        // Load local backup first (check case-insensitive key + legacy exact-case key)
        let localData = null;
        try {
          const cached = localStorage.getItem(getProfileStorageKey(nick)) || localStorage.getItem(`apex_profile_${nick}`);
          if (cached) {
            localData = JSON.parse(cached);
            applyLoadedProfile(localData);
          }
        } catch (e) {}

        // Grant Mason starting points (14,062,800P)
        if (isMason && player.points < 14062800) {
          player.points = 14062800;
        }

        if (sbClient) {
          try {
            const { data, error } = await sbClient
              .from('racing_profiles')
              .select('*')
              .eq('nickname', nick)
              .maybeSingle();
            if (!error && data) {
              const merged = mergeProfiles(data, localData);
              if (isMason && merged.points < 14062800) merged.points = 14062800;
              applyLoadedProfile(merged);
              // Push back up if local had newer points/VC/cars
              if (
                merged.points > (Number(data.points) || 0) ||
                merged.v_currency !== extractVcFromData(data) ||
                (merged.multi_draw_unlocked && !extractMultiUnlock(data)) ||
                merged.owned_cars.length > normalizeOwnedCars(data.owned_cars).length ||
                merged.total_laps > (Number(data.total_laps) || 0)
              ) {
                await saveProfile();
              } else {
                saveLocalBackup();
              }
              if (!silent) showToast(`${nick} 기록을 불러왔습니다.`);
            } else if (!error && !data) {
              await saveProfile();
              if (!silent) showToast(`${nick} 계정을 생성했습니다.`);
            } else if (!silent) {
              console.error('[Supabase login error]', error);
              showToast(`${nick} 로컬 저장으로 로그인했습니다.`);
            }
          } catch (e) {
            console.error('[Supabase login exception]', e);
            if (!silent) showToast(`${nick} 로컬 저장으로 로그인했습니다.`);
          }
        }
        syncLoginUI();
        refreshGiftInbox(silent);
        connectGlobalLobby();
        return true;
      }

      document.getElementById('btn-login').addEventListener('click', () => {
        loginWithNickname(document.getElementById('nickname-input').value, false);
      });
      document.getElementById('nickname-input').addEventListener('input', (e) => {
        const pwInput = document.getElementById('password-input');
        if (!pwInput) return;
        const isMason = e.target.value.trim().toLowerCase() === 'mason';
        pwInput.style.display = isMason ? '' : 'none';
        if (!isMason) pwInput.value = '';
      });
      document.getElementById('nickname-input').addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') loginWithNickname(e.target.value, false);
      });
      document.getElementById('password-input').addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') loginWithNickname(document.getElementById('nickname-input').value, false);
      });
      document.getElementById('btn-logout').addEventListener('click', () => {
        player.nickname = null;
        player.totalLaps = 0;
        player.points = 0;
        player.vCurrency = 0;
        player.multiDrawUnlocked = false;
        player.carCounts = { 0: 1 };
        player.ownedCars = [0];
        player.friends = [];
        player.bestCity = null;
        player.bestCountry = null;
        giftInboxItems = [];
        leaveMultiRoom(true);
        disconnectGlobalLobby();
        selectCar(0, false);
        buildCarThumbStrip();
        localStorage.removeItem(STORAGE_NICK_KEY);
        localStorage.removeItem('apex_mason_auth');
        document.getElementById('nickname-input').value = '';
        const pwInput = document.getElementById('password-input');
        if (pwInput) { pwInput.value = ''; pwInput.style.display = 'none'; }
        syncLoginUI();
        showToast('로그아웃했습니다.');
      });

      // Title Screen Buttons
      document.getElementById('btn-title-start').addEventListener('click', async () => {
        initAudio();
        const typed = document.getElementById('nickname-input').value.trim();
        if (!player.nickname && typed.length >= 2) {
          const ok = await loginWithNickname(typed, false);
          if (!ok && typed.toLowerCase() === 'mason') return;
        }
        setGameScreen('map');
      });
      document.getElementById('btn-title-multi').addEventListener('click', async () => {
        initAudio();
        const typed = document.getElementById('nickname-input').value.trim();
        if (!player.nickname && typed.length >= 2) {
          const ok = await loginWithNickname(typed, false);
          if (!ok && typed.toLowerCase() === 'mason') return;
        }
        setGameScreen('multi');
      });
      document.getElementById('btn-title-garage').addEventListener('click', async () => {
        initAudio();
        const typed = document.getElementById('nickname-input').value.trim();
        if (!player.nickname && typed.length >= 2) {
          const ok = await loginWithNickname(typed, false);
          if (!ok && typed.toLowerCase() === 'mason') return;
        }
        carReturnScreen = 'title';
        setGameScreen('car');
      });
      document.getElementById('btn-title-gift').addEventListener('click', async () => {
        initAudio();
        const typed = document.getElementById('nickname-input').value.trim();
        if (!player.nickname && typed.length >= 2) {
          const ok = await loginWithNickname(typed, false);
          if (!ok && typed.toLowerCase() === 'mason') return;
        }
        giftReturnScreen = 'title';
        giftActiveTab = 'send';
        setGameScreen('gift');
      });
      document.getElementById('btn-title-howto').addEventListener('click', () => {
        setGameScreen('howto');
      });
      document.getElementById('btn-howto-back').addEventListener('click', () => {
        setGameScreen('title');
      });

      // Gift / Shop Screen Events
      document.getElementById('btn-gift-back').addEventListener('click', () => setGameScreen(giftReturnScreen));
      document.querySelectorAll('.gift-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          giftActiveTab = btn.dataset.tab;
          renderGiftScreen();
          if (giftActiveTab === 'inbox') refreshGiftInbox(true);
        });
      });
      document.querySelectorAll('.gift-type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          giftSelectedType = btn.dataset.type;
          renderGiftScreen();
        });
      });
      document.querySelectorAll('.gift-quick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.getElementById('gift-amount-input').value = btn.dataset.amt;
        });
      });
      document.querySelectorAll('.gift-quick-vc-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.getElementById('gift-vc-input').value = btn.dataset.amt;
        });
      });
      document.getElementById('btn-gift-send').addEventListener('click', handleSendGift);
      document.getElementById('btn-inbox-refresh').addEventListener('click', () => refreshGiftInbox(false));
      document.getElementById('btn-inbox-claim-all').addEventListener('click', claimAllGifts);
      ['gift-target-input', 'gift-amount-input', 'gift-vc-input'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('keydown', e => e.stopPropagation());
      });

      // Multiplayer & Friends Events
      document.getElementById('btn-multi-back').addEventListener('click', () => setGameScreen('title'));
      document.querySelectorAll('.mp-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          mp.tab = btn.dataset.tab;
          renderMultiScreen();
        });
      });
      document.getElementById('btn-mp-create').addEventListener('click', createMultiRoom);
      document.getElementById('btn-mp-join').addEventListener('click', () => {
        joinMultiRoom(document.getElementById('mp-join-code').value);
      });
      document.getElementById('btn-mp-copy').addEventListener('click', () => {
        if (!mp.roomCode) return;
        if (navigator.clipboard) navigator.clipboard.writeText(mp.roomCode).catch(() => {});
        showToast(`방 코드(${mp.roomCode}) 복사 완료`);
      });
      document.getElementById('btn-mp-leave').addEventListener('click', () => leaveMultiRoom(false));
      document.querySelectorAll('.mp-map-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!mp.isHost || !mp.roomCode) return;
          mp.mapKey = btn.dataset.map === 'countryside' ? 'countryside' : 'city';
          if (state.presetKey !== mp.mapKey) loadPreset(mp.mapKey, true);
          broadcastRoom('room_sync', {
            nick: player.nickname, hostNick: mp.hostNick, guestNick: mp.guestNick,
            mapKey: mp.mapKey, tierFilter: mp.tierFilter, hostCarIdx: mp.hostCarIdx, guestCarIdx: mp.guestCarIdx
          });
          renderMultiScreen();
        });
      });
      document.querySelectorAll('.mp-tier-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (!mp.isHost || !mp.roomCode) return;
          mp.tierFilter = Number(btn.dataset.tier) || 1;
          mp.myCarIdx = pickDefaultCarForTier(mp.tierFilter);
          mp.hostCarIdx = mp.myCarIdx;
          broadcastRoom('room_sync', {
            nick: player.nickname, hostNick: mp.hostNick, guestNick: mp.guestNick,
            mapKey: mp.mapKey, tierFilter: mp.tierFilter, hostCarIdx: mp.hostCarIdx, guestCarIdx: mp.guestCarIdx
          });
          renderMultiScreen();
        });
      });
      document.getElementById('btn-mp-invite-nick').addEventListener('click', () => {
        const inp = document.getElementById('mp-invite-nick');
        sendRoomInviteTo(inp.value);
        inp.value = '';
      });
      document.getElementById('btn-mp-start').addEventListener('click', () => {
        if (!mp.isHost || !mp.roomCode) return;
        if (!mp.guestNick) { showToast('상대방이 참가해야 시작할 수 있습니다.'); return; }
        // Broadcast & launch synchronously -> ZERO delay!
        broadcastRoom('room_start', {
          nick: player.nickname,
          mapKey: mp.mapKey,
          tierFilter: mp.tierFilter,
          hostCarIdx: mp.hostCarIdx,
          guestCarIdx: mp.guestCarIdx
        });
        startMultiplayerRaceNow();
      });
      document.getElementById('btn-friend-add').addEventListener('click', async () => {
        if (!player.nickname) { showToast('먼저 로그인하세요.'); return; }
        const inp = document.getElementById('friend-add-input');
        const nick = (inp.value || '').trim().slice(0, 20);
        if (nick.length < 2) { showToast('닉네임을 2글자 이상 입력하세요.'); return; }
        if (nick.toLowerCase() === player.nickname.toLowerCase()) { showToast('자기 자신은 추가할 수 없습니다.'); return; }
        if (player.friends.some(f => f.toLowerCase() === nick.toLowerCase())) {
          showToast('이미 친구 목록에 있는 사용자입니다.');
          return;
        }
        player.friends = normalizeFriends([...player.friends, nick]);
        inp.value = '';
        renderMultiScreen();
        await saveProfile();
        showToast(`${nick}님을 친구로 추가했습니다.`);
      });
      document.getElementById('btn-mp-inv-accept').addEventListener('click', () => {
        const inv = mp.pendingInvite;
        const banner = document.getElementById('mp-invite-banner');
        if (banner) banner.classList.remove('show');
        if (!inv) return;
        mp.pendingInvite = null;
        joinMultiRoom(inv.roomCode, inv);
      });
      document.getElementById('btn-mp-inv-decline').addEventListener('click', () => {
        mp.pendingInvite = null;
        const banner = document.getElementById('mp-invite-banner');
        if (banner) banner.classList.remove('show');
      });
      ['mp-join-code', 'mp-invite-nick', 'friend-add-input'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('keydown', e => e.stopPropagation());
      });

      // Map Select Cards -> Start Solo Race IMMEDIATELY (skipping car select!)
      document.getElementById('btn-map-back').addEventListener('click', () => setGameScreen('title'));
      document.querySelectorAll('.map-card').forEach(card => {
        const key = card.dataset.map;
        card.addEventListener('mouseenter', () => {
          if (state.presetKey !== key) loadPreset(key, true);
        });
        card.addEventListener('click', () => {
          loadPreset(key, true);
          if (!isCarOwned(selectedCarIdx)) selectCar(player.ownedCars[0] || 0, false);
          car.bestLap = getBestForMap(key);
          saveProfile();
          setGameScreen('race');
        });
      });

      // Car Select Buttons + Interactive 3D Garage Orbit & Zoom
      (function initGarageOrbitControls() {
        const zone = document.getElementById('garage-orbit-zone');
        if (!zone) return;
        const activePtrs = new Map();
        let lastPinchDist = null;
        let lastX = 0, lastY = 0;

        zone.addEventListener('pointerdown', (e) => {
          if (gameScreen !== 'car') return;
          zone.setPointerCapture(e.pointerId);
          activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (activePtrs.size === 1) {
            garageDragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
            zone.classList.add('dragging');
          } else if (activePtrs.size === 2) {
            const pts = Array.from(activePtrs.values());
            lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          }
          garageIdleTimer = 2.6;
        });

        zone.addEventListener('pointermove', (e) => {
          if (!activePtrs.has(e.pointerId)) return;
          activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (activePtrs.size === 1 && garageDragging) {
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;
            garageAngle -= dx * 0.0085;
            garagePitch = Math.max(0.08, Math.min(1.05, garagePitch + dy * 0.0065));
            garageIdleTimer = 2.6;
          } else if (activePtrs.size === 2) {
            const pts = Array.from(activePtrs.values());
            const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            if (lastPinchDist !== null) {
              garageDistTarget = Math.max(3.6, Math.min(11.2, garageDistTarget - (d - lastPinchDist) * 0.022));
            }
            lastPinchDist = d;
            garageIdleTimer = 2.6;
          }
        });

        const endPtr = (e) => {
          activePtrs.delete(e.pointerId);
          if (activePtrs.size < 2) lastPinchDist = null;
          if (activePtrs.size === 0) {
            garageDragging = false;
            zone.classList.remove('dragging');
          }
        };
        zone.addEventListener('pointerup', endPtr);
        zone.addEventListener('pointercancel', endPtr);
        zone.addEventListener('lostpointercapture', endPtr);

        zone.addEventListener('wheel', (e) => {
          if (gameScreen !== 'car') return;
          e.preventDefault();
          garageDistTarget = Math.max(3.6, Math.min(11.2, garageDistTarget + e.deltaY * 0.0045));
          garageIdleTimer = 2.6;
        }, { passive: false });
      })();

      document.getElementById('btn-car-back').addEventListener('click', () => setGameScreen(carReturnScreen));
      document.getElementById('btn-car-shop').addEventListener('click', () => {
        giftReturnScreen = 'car';
        giftActiveTab = 'shop';
        setGameScreen('gift');
      });
      document.getElementById('btn-car-gacha').addEventListener('click', drawRandomCar);
      document.getElementById('btn-car-gacha10').addEventListener('click', handleMultiDrawButton);
      document.getElementById('btn-car-launch').addEventListener('click', () => {
        if (!isCarOwned(selectedCarIdx)) {
          selectCar(0, false);
        }
        car.bestLap = getBestForMap(state.presetKey);
        saveProfile();
        setGameScreen('race');
      });

      // Race HUD Buttons
      document.getElementById('btn-reset-car').addEventListener('click', recoverCarToNearestTrack);
      document.getElementById('btn-race-menu').addEventListener('click', () => {
        if (mp.inRace) {
          mp.inRace = false;
          disposeRivalCar();
          setGameScreen('multi');
        } else {
          setGameScreen('map');
        }
      });

      /* =========================================================
         15. MAIN LOOP & RESIZE (LOW-HEAT SMART FRAME PACING)
         ========================================================= */
      window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      });

      const gachaStageEl = document.getElementById('screen-gacha');
      let prevTime = performance.now();
      let lastRenderTs = 0;
      let shadowTick = 0;
      let mobFpsAcc = 0, mobFpsFrames = 0;
      function animate(now) {
        requestAnimationFrame(animate);
        if (document.hidden) { prevTime = now; return; }

        // Skip 3D WebGL rendering completely when covered by opaque UI
        if (
          gameScreen === 'gift' ||
          gameScreen === 'howto' ||
          gameScreen === 'multi' ||
          (gachaStageEl && gachaStageEl.classList.contains('active'))
        ) {
          prevTime = now;
          return;
        }

        // Gentle 30fps cap on calm menu screens to keep laptop/mobile cool (always full 60fps in race & garage drag!)
        const isCalmMenu = gameScreen === 'title' || gameScreen === 'map' ||
          (gameScreen === 'car' && !garageDragging && !garagePreviewBoost && Math.abs(garageDistTarget - garageDist) < 0.03);
        if (isCalmMenu && (now - lastRenderTs) < 32) return;
        lastRenderTs = now;

        const dt = Math.min(0.05, (now - prevTime) / 1000);
        prevTime = now;
        const tSec = now * 0.001;

        if (gameScreen === 'race') {
          boostPadTex.offset.y -= dt * 1.8;
          jumpPadTex.offset.y -= dt * 1.2;
          if (fireflyPoints) fireflyPoints.position.y = Math.sin(now * 0.0018) * 1.4;
          updateDriving(dt);
          updateMultiplayerRace(dt, tSec);
          updateObstacles(tSec, dt);
          updateApexParticles(dt);
          if (!isMobileDevice && (shadowTick++ & 1) === 0) renderer.shadowMap.needsUpdate = true;
          renderer.render(scene, camera);

          // Mobile auto-scaler: keep locked 60fps even on older phones
          if (isMobileDevice) {
            mobFpsAcc += dt;
            mobFpsFrames++;
            if (mobFpsAcc >= 1.5) {
              const fps = mobFpsFrames / mobFpsAcc;
              if (fps < 48 && mobileDpr > 0.78) {
                mobileDpr = 0.78;
                renderer.setPixelRatio(mobileDpr);
              } else if (fps >= 57 && mobileDpr < 1.0) {
                mobileDpr = 1.0;
                renderer.setPixelRatio(mobileDpr);
              }
              mobFpsAcc = 0;
              mobFpsFrames = 0;
            }
          }
          return;
        }

        if (fireflyPoints) {
          fireflyPoints.position.y = Math.sin(now * 0.0018) * 1.4;
        }

        if (gameScreen === 'title') {
          const ang = tSec * 0.30;
          const st = state.samples.length ? getSampleAtU(state.track.startU).pos : new THREE.Vector3(0, 0, 260);
          camera.position.set(st.x + Math.sin(ang) * 32, st.y + 10.5 + Math.sin(tSec * 0.5) * 2.2, st.z + Math.cos(ang) * 32);
          camera.lookAt(st.x, st.y + 2.2, st.z);
          if (camera.fov !== 44) { camera.fov = 44; camera.updateProjectionMatrix(); }
        } else if (gameScreen === 'map') {
          const ang = tSec * 0.18;
          const rad = state.presetKey === 'countryside' ? 760 : 580;
          camera.position.set(Math.sin(ang) * rad, 340, Math.cos(ang) * rad);
          camera.lookAt(0, 0, 0);
          if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
        } else if (gameScreen === 'car') {
          // Live Interactive 3D Garage Showcase (drag to orbit, wheel/pinch to zoom, hover to boost!)
          if (!garageDragging) {
            if (garageIdleTimer > 0) garageIdleTimer -= dt;
            else garageAngle += dt * (garagePreviewBoost ? 0.55 : 0.28);
          }
          garageDist += (garageDistTarget - garageDist) * Math.min(1, dt * 8.5);
          const targetM = garagePreviewBoost ? 1 : 0;
          garageMorph += (targetM - garageMorph) * Math.min(1, dt * 4.5);
          const m = garageMorph < 0.5
            ? 4 * garageMorph * garageMorph * garageMorph
            : 1 - Math.pow(-2 * garageMorph + 2, 3) / 2;

          if (garageShownCar) {
            garageShownCar.update(dt, tSec, garagePreviewBoost ? 'boost' : 'idle', m, 0, 0);
            garageShownCar.flames.forEach((fl, idx) => {
              if (m > 0.10) {
                const flick = 0.85 + Math.sin(tSec * 48 + idx * 1.9) * 0.22;
                fl.scale.set(m * flick, m * flick, m * (0.90 + flick * 0.35));
              } else {
                fl.scale.set(0.001, 0.001, 0.001);
              }
            });
          }
          const cosP = Math.cos(garagePitch);
          const sinP = Math.sin(garagePitch);
          const offX = Math.sin(garageAngle) * cosP * garageDist;
          const offY = Math.max(0.45, sinP * garageDist + 0.35);
          const offZ = Math.cos(garageAngle) * cosP * garageDist;

          const tgtX = GARAGE_POS.x;
          const tgtY = GARAGE_POS.y + 0.82;
          const tgtZ = GARAGE_POS.z;

          camera.position.set(tgtX + offX, GARAGE_POS.y + offY, tgtZ + offZ);
          camera.lookAt(tgtX, tgtY, tgtZ);
          if (camera.fov !== 42) { camera.fov = 42; camera.updateProjectionMatrix(); }
        }

        renderer.render(scene, camera);
      }

      window.onload = function () {
        loadPreset('city', true);
        applyTheme(true);
        drawMapPreview('city', 'map-preview-city');
        drawMapPreview('countryside', 'map-preview-countryside');
        generateCarThumbnails();
        buildCarThumbStrip();
        selectCar(0, false);
        const savedNick = localStorage.getItem(STORAGE_NICK_KEY);
        if (savedNick) {
          loginWithNickname(savedNick, true);
        } else {
          try {
            const guestData = localStorage.getItem('apex_guest_profile');
            if (guestData) applyLoadedProfile(JSON.parse(guestData));
          } catch (e) {}
          syncLoginUI();
        }
        setGameScreen('title');
        requestAnimationFrame(animate);
      };
    })();
