/* =========================================================================
   APEX CIRCUIT 3D — 10 MUSEUM-GRADE HERO 3D WEAPONS ENGINE
   Every weapon has bespoke high-craft PBR geometry, Picatinny rails, optics,
   tactical gloved hands, brass shell ejection port, AND dedicated articulated
   reload-animation pivots (magPivot, slide, bolt, pump, cylinderPivot,
   warhead, barrelSpin) for authentic multi-stage AAA reload choreography!
   ========================================================================= */
(() => {
  'use strict';

  function createWeaponSystem() {
    /* -----------------------------------------------------------------------
       1. ULTRA-CRISP 512×512 REALISTIC PBR WEAPON TEXTURES + BUMP MAPS
       (Parkerized Gunmetal w/ Edge Wear & Serial Markings, Checkered Grip,
        Deep Walnut Wood Grain, 2x2 Forged Carbon Weave, Brushed Steel/Gold)
       ----------------------------------------------------------------------- */
    function makeReceiverSuite(baseHex, wearHex, markings, seed) {
      const W = 512, H = 512;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bctx = bc.getContext('2d');

      let s = seed >>> 0;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

      // Base parkerized metal coat
      actx.fillStyle = baseHex; actx.fillRect(0, 0, W, H);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, W, H);

      // Fine horizontal CNC machining & brushed steel grain
      for (let i = 0; i < 1600; i++) {
        const y = Math.floor(rnd() * H);
        const w = 40 + rnd() * 220;
        const x = rnd() * W;
        actx.fillStyle = rnd() > 0.5 ? wearHex : '#0c0e12';
        actx.globalAlpha = 0.03 + rnd() * 0.06;
        actx.fillRect(x, y, w, 1);
        bctx.fillStyle = rnd() > 0.5 ? '#969696' : '#6c6c6c';
        bctx.globalAlpha = 0.14;
        bctx.fillRect(x, y, w, 1);
      }

      // Micro-pitting & matte parkerized grain
      for (let i = 0; i < 3200; i++) {
        const x = rnd() * W, y = rnd() * H;
        actx.fillStyle = rnd() > 0.5 ? '#ffffff' : '#000000';
        actx.globalAlpha = 0.035;
        actx.fillRect(x, y, 2, 2);
      }

      // Machined panel seams, recessed pins & hex screws
      actx.globalAlpha = 0.55;
      actx.strokeStyle = '#0a0c10'; actx.lineWidth = 3;
      actx.strokeRect(14, 14, W - 28, H - 28);
      actx.strokeStyle = wearHex; actx.lineWidth = 1.5;
      actx.strokeRect(17, 17, W - 34, H - 34);
      bctx.globalAlpha = 0.85;
      bctx.strokeStyle = '#202020'; bctx.lineWidth = 4;
      bctx.strokeRect(14, 14, W - 28, H - 28);

      // Realistic steel receiver rivets & takedown pins
      [[64, 96], [64, 416], [448, 96], [448, 416], [256, 420]].forEach(([px, py]) => {
        actx.globalAlpha = 0.85;
        actx.beginPath(); actx.arc(px, py, 10, 0, Math.PI * 2);
        actx.fillStyle = '#111419'; actx.fill();
        actx.beginPath(); actx.arc(px, py, 7, 0, Math.PI * 2);
        actx.fillStyle = wearHex; actx.fill();
        bctx.beginPath(); bctx.arc(px, py, 10, 0, Math.PI * 2);
        bctx.fillStyle = '#d0d0d0'; bctx.fill();
      });

      // Subtle laser-etched tactical serial & fire-selector markings
      if (markings) {
        actx.globalAlpha = 0.65;
        actx.fillStyle = '#cbd5e1';
        actx.font = 'bold 20px monospace';
        actx.fillText(markings, 46, 230);
        actx.font = 'bold 16px monospace';
        actx.fillText('SAFE   SEMI   AUTO', 46, 265);
        actx.fillText('SN: APX-9042-MIL', 46, 294);
      }

      actx.globalAlpha = 1; bctx.globalAlpha = 1;
      if (window.ApexFX && window.ApexFX.createFullPBRFromCanvases) {
        return window.ApexFX.createFullPBRFromCanvases(ac, bc, {
          maxAniso: 16, normalStrength: 2.2, roughBase: 0.42, roughRange: 0.34, invertRough: true, wrap: true
        });
      }
      const map = new THREE.CanvasTexture(ac);
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.encoding = THREE.sRGBEncoding; map.anisotropy = 16;
      const bumpMap = new THREE.CanvasTexture(bc);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.anisotropy = 16;
      return { map, normalMap: bumpMap, roughnessMap: bumpMap };
    }

    function makeKnurledGripSuite() {
      const W = 256, H = 256;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bctx = bc.getContext('2d');
      actx.fillStyle = '#15181e'; actx.fillRect(0, 0, W, H);
      bctx.fillStyle = '#404040'; bctx.fillRect(0, 0, W, H);
      // Real diamond checkering pattern!
      const step = 12;
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          actx.fillStyle = '#252a33';
          actx.beginPath();
          actx.moveTo(x + step * 0.5, y + 1);
          actx.lineTo(x + step - 1, y + step * 0.5);
          actx.lineTo(x + step * 0.5, y + step - 1);
          actx.lineTo(x + 1, y + step * 0.5);
          actx.closePath(); actx.fill();

          bctx.fillStyle = '#e5e5e5';
          bctx.beginPath();
          bctx.moveTo(x + step * 0.5, y + 1);
          bctx.lineTo(x + step - 1, y + step * 0.5);
          bctx.lineTo(x + step * 0.5, y + step - 1);
          bctx.lineTo(x + 1, y + step * 0.5);
          bctx.closePath(); bctx.fill();
        }
      }
      const pbr = (window.ApexFX && window.ApexFX.createFullPBRFromCanvases)
        ? window.ApexFX.createFullPBRFromCanvases(ac, bc, { maxAniso: 16, normalStrength: 3.4, roughBase: 0.88, roughRange: 0.14, wrap: true })
        : { map: new THREE.CanvasTexture(ac), normalMap: new THREE.CanvasTexture(bc), roughnessMap: new THREE.CanvasTexture(bc) };
      pbr.map.repeat.set(2, 2); pbr.normalMap.repeat.set(2, 2); pbr.roughnessMap.repeat.set(2, 2);
      return pbr;
    }

    function makeCarbonSuite() {
      const W = 256, H = 256;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bctx = bc.getContext('2d');
      actx.fillStyle = '#111419'; actx.fillRect(0, 0, W, H);
      bctx.fillStyle = '#505050'; bctx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 8) {
        for (let x = 0; x < W; x += 8) {
          const odd = ((x / 8 + y / 8) % 2) === 0;
          actx.fillStyle = odd ? '#262c37' : '#161a21';
          actx.fillRect(x, y, 7, 7);
          actx.fillStyle = odd ? '#3f4959' : '#0e1116';
          actx.fillRect(x + 1, y + 1, 4, 2);
          bctx.fillStyle = odd ? '#c8c8c8' : '#686868';
          bctx.fillRect(x + 1, y + 1, 6, 6);
        }
      }
      const pbr = (window.ApexFX && window.ApexFX.createFullPBRFromCanvases)
        ? window.ApexFX.createFullPBRFromCanvases(ac, bc, { maxAniso: 16, normalStrength: 2.8, roughBase: 0.30, roughRange: 0.22, invertRough: true, wrap: true })
        : { map: new THREE.CanvasTexture(ac), normalMap: new THREE.CanvasTexture(bc), roughnessMap: new THREE.CanvasTexture(bc) };
      pbr.map.repeat.set(3, 3); pbr.normalMap.repeat.set(3, 3); pbr.roughnessMap.repeat.set(3, 3);
      return pbr;
    }

    function makeWalnutSuite() {
      const W = 512, H = 256;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
      const bctx = bc.getContext('2d');
      actx.fillStyle = '#5a2f15'; actx.fillRect(0, 0, W, H);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 1) {
        const wave = Math.sin(y * 0.11) * 24 + Math.cos(y * 0.045) * 14;
        const dark = Math.sin(y * 0.24 + wave * 0.04) > 0;
        actx.fillStyle = dark ? '#3c1d0b' : '#7a4522';
        actx.globalAlpha = 0.34;
        actx.fillRect(0, y, W, 1);
        actx.fillStyle = '#995c31';
        actx.globalAlpha = 0.16;
        actx.fillRect((wave + W) % W, y, 160, 1);
        bctx.fillStyle = dark ? '#646464' : '#9c9c9c';
        bctx.globalAlpha = 0.4;
        bctx.fillRect(0, y, W, 1);
      }
      actx.globalAlpha = 1; bctx.globalAlpha = 1;
      if (window.ApexFX && window.ApexFX.createFullPBRFromCanvases) {
        return window.ApexFX.createFullPBRFromCanvases(ac, bc, {
          maxAniso: 16, normalStrength: 2.5, roughBase: 0.48, roughRange: 0.24, invertRough: true, wrap: true
        });
      }
      const map = new THREE.CanvasTexture(ac);
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.encoding = THREE.sRGBEncoding; map.anisotropy = 16;
      const bumpMap = new THREE.CanvasTexture(bc);
      bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.anisotropy = 16;
      return { map, normalMap: bumpMap, roughnessMap: bumpMap };
    }

    const gunmetalSuite = makeReceiverSuite('#2b313b', '#7b8798', 'MIL-SPEC 5.56 / 9MM', 101);
    const darkSteelSuite = makeReceiverSuite('#191d24', '#566070', 'CAL .50 / 7.62', 202);
    const brshSteelSuite = makeReceiverSuite('#8d9baa', '#d5dee8', '', 303);
    const goldSuite      = makeReceiverSuite('#dfb12c', '#fff0a6', 'DEAGLE .50 AE', 404);
    const tanSuite       = makeReceiverSuite('#b89b72', '#d8c5a3', 'FDE CERAKOTE', 505);
    const oliveSuite     = makeReceiverSuite('#46543a', '#6c7c5d', 'ORDNANCE', 606);
    const arcticSuite    = makeReceiverSuite('#dce3ec', '#ffffff', 'KRISS .45 ACP', 707);
    const gripSuite      = makeKnurledGripSuite();
    const carbonSuite    = makeCarbonSuite();
    const walnutSuite    = makeWalnutSuite();

    // True Full-PBR Weapon Materials (Sobel normalMap + edge-wear roughnessMap + 16x Anisotropy + calibrated indoor/outdoor IBL!)
    const MAT = {
      gunmetal:  new THREE.MeshStandardMaterial({ map: gunmetalSuite.map, normalMap: gunmetalSuite.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: gunmetalSuite.roughnessMap, metalness: 0.84, roughness: 0.82, envMapIntensity: 1.05 }),
      steelDark: new THREE.MeshStandardMaterial({ map: darkSteelSuite.map, normalMap: darkSteelSuite.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: darkSteelSuite.roughnessMap, metalness: 0.88, roughness: 0.76, envMapIntensity: 1.12 }),
      steelBrsh: new THREE.MeshStandardMaterial({ map: brshSteelSuite.map, normalMap: brshSteelSuite.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: brshSteelSuite.roughnessMap, metalness: 0.90, roughness: 0.72, envMapIntensity: 1.22 }),
      chrome:    new THREE.MeshPhysicalMaterial({ map: brshSteelSuite.map, normalMap: brshSteelSuite.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), metalness: 0.96, roughness: 0.14, clearcoat: 0.85, envMapIntensity: 1.32 }),
      gold:      new THREE.MeshPhysicalMaterial({ map: goldSuite.map, normalMap: goldSuite.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: goldSuite.roughnessMap, metalness: 0.94, roughness: 0.46, clearcoat: 0.9, envMapIntensity: 1.32 }),
      carbon:    new THREE.MeshPhysicalMaterial({ map: carbonSuite.map, normalMap: carbonSuite.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughnessMap: carbonSuite.roughnessMap, metalness: 0.34, roughness: 0.88, clearcoat: 0.85, clearcoatRoughness: 0.18, envMapIntensity: 1.0 }),
      polymer:   new THREE.MeshStandardMaterial({ map: darkSteelSuite.map, normalMap: darkSteelSuite.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: darkSteelSuite.roughnessMap, metalness: 0.10, roughness: 1.0, envMapIntensity: 0.78 }),
      gripRub:   new THREE.MeshStandardMaterial({ map: gripSuite.map, normalMap: gripSuite.normalMap, normalScale: new THREE.Vector2(1.15, 1.15), roughnessMap: gripSuite.roughnessMap, metalness: 0.05, roughness: 1.0, envMapIntensity: 0.65 }),
      tan:       new THREE.MeshStandardMaterial({ map: tanSuite.map, normalMap: tanSuite.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: tanSuite.roughnessMap, metalness: 0.18, roughness: 0.95, envMapIntensity: 0.85 }),
      olive:     new THREE.MeshStandardMaterial({ map: oliveSuite.map, normalMap: oliveSuite.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: oliveSuite.roughnessMap, metalness: 0.22, roughness: 0.95, envMapIntensity: 0.85 }),
      arctic:    new THREE.MeshStandardMaterial({ map: arcticSuite.map, normalMap: arcticSuite.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: arcticSuite.roughnessMap, metalness: 0.22, roughness: 0.84, envMapIntensity: 0.90 }),
      walnut:    new THREE.MeshStandardMaterial({ map: walnutSuite.map, normalMap: walnutSuite.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: walnutSuite.roughnessMap, metalness: 0.06, roughness: 0.95, envMapIntensity: 0.80 }),
      brass:     new THREE.MeshStandardMaterial({ color: 0xdca83c, metalness: 0.90, roughness: 0.24, envMapIntensity: 1.15 }),
      shellRed:  new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.15, roughness: 0.42 }),
      lensBlue:  new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, metalness: 0.05, roughness: 0.04, transparent: true, opacity: 0.08, depthWrite: false, emissive: 0x000000, emissiveIntensity: 0.0 }),
      opticGlass:new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.0, roughness: 0.03, transparent: true, opacity: 0.04, depthWrite: false, emissive: 0x000000, emissiveIntensity: 0.0 }),
      glove:     new THREE.MeshStandardMaterial({ map: gripSuite.map, normalMap: gripSuite.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: gripSuite.roughnessMap, color: 0x2c313b, metalness: 0.06, roughness: 0.96, envMapIntensity: 0.62 }),
      gloveTrim: new THREE.MeshStandardMaterial({ map: carbonSuite.map, normalMap: carbonSuite.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), color: 0x334155, metalness: 0.30, roughness: 0.54, envMapIntensity: 0.85 }),
      tritium:   new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
      redDot:    new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
      laserGrn:  new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 2.2 })
    };
    const _baseEnvIntensities = new Map();
    Object.keys(MAT).forEach(k => {
      if (MAT[k] && typeof MAT[k].envMapIntensity === 'number') _baseEnvIntensities.set(MAT[k], MAT[k].envMapIntensity);
    });
    function setEnvironmentScale(scale = 1.0) {
      const s = Math.max(0.35, Math.min(1.4, scale));
      _baseEnvIntensities.forEach((base, m) => { m.envMapIntensity = base * s; });
    }

    /* -----------------------------------------------------------------------
       2. 5 SIGNATURE WEAPONS, 18 SHARED GUNSMITH PARTS & 3 AMMO TYPES
       ----------------------------------------------------------------------- */
    const ATTACHMENT_SLOTS = [
      { key: 'muzzle',      label: '총구' },
      { key: 'optic',       label: '조준경' },
      { key: 'underbarrel', label: '하부' },
      { key: 'stock',       label: '개머리판' },
      { key: 'mag',         label: '탄창' }
    ];

    const ATTACHMENT_CATALOG = [
      // Muzzle (4)
      { id: 'suppressor',  slot: 'muzzle',      name: '소음기',          price: 90,  recoilMult: 0.80, suppressed: true, summary: '저소음 · 반동 -20%' },
      { id: 'compensator', slot: 'muzzle',      name: '보정기',          price: 80,  recoilMult: 0.65, spreadMult: 0.82, summary: '반동 -35% · 집탄 +18%' },
      { id: 'flashhider',  slot: 'muzzle',      name: '소염기',          price: 65,  recoilMult: 0.82, spreadMult: 0.88, summary: '반동 -18% · 집탄 +12%' },
      { id: 'muzzlebrake', slot: 'muzzle',      name: '머즐 브레이크',    price: 115, recoilMult: 0.52, spreadMult: 0.90, summary: '반동 -48% · 집탄 +10%' },
      // Optic (5) — mutually exclusive in optic slot!
      { id: 'reddot',      slot: 'optic',       name: '레드닷',          price: 70,  adsFovDelta: -8, adsSpeedMult: 1.35, summary: '조준 속도 +35% · 근중거리' },
      { id: 'holo',        slot: 'optic',       name: '홀로그램',        price: 85,  adsFovDelta: -10, adsSpeedMult: 1.25, summary: '광시야 조준 · 속도 +25%' },
      { id: 'acog4x',      slot: 'optic',       name: '4배율 스코프',     price: 130, adsFovOverride: 24, summary: '4× ACOG 쉐브론 광학' },
      { id: 'scope8x',     slot: 'optic',       name: '8배율 스코프',     price: 190, adsFovOverride: 15, summary: '8× 밀도트 정밀 저격' },
      { id: 'scope16x',    slot: 'optic',       name: '16배율 스코프',    price: 280, adsFovOverride: 9,  summary: '16× 초장거리 거리계' },
      // Underbarrel (4)
      { id: 'vgrip',       slot: 'underbarrel', name: '수직 손잡이',      price: 75,  spreadMult: 0.58, recoilMult: 0.86, summary: '집탄 +42% · 반동 -14%' },
      { id: 'agrip',       slot: 'underbarrel', name: '앵글 그립',        price: 85,  adsSpeedMult: 1.38, recoilMult: 0.90, summary: '조준 속도 +38% · 반동 -10%' },
      { id: 'laser',       slot: 'underbarrel', name: '전술 레이저',      price: 95,  spreadMult: 0.42, summary: '지향사격 집탄 +58% · 3D빔' },
      { id: 'bipod',       slot: 'underbarrel', name: '접이식 양각대',    price: 110, recoilMult: 0.60, spreadMult: 0.72, summary: '반동 -40% · 집탄 +28%' },
      // Stock (2)
      { id: 'tacstock',    slot: 'stock',       name: '전술 개머리판',    price: 90,  adsSpeedMult: 1.30, recoilMult: 0.82, summary: '조준 속도 +30% · 반동 -18%' },
      { id: 'heavystock',  slot: 'stock',       name: '저격용 개머리판',  price: 135, recoilMult: 0.64, spreadMult: 0.78, summary: '반동 -36% · 집탄 +22%' },
      // Magazine (3)
      { id: 'extmag',      slot: 'mag',         name: '대용량 탄창',      price: 100, magMult: 1.50, summary: '장탄 수 +50%' },
      { id: 'quickmag',    slot: 'mag',         name: '고속 결합 탄창',   price: 95,  reloadMult: 0.62, summary: '재장전 시간 -38%' },
      { id: 'drum',        slot: 'mag',         name: '60발 드럼 탄창',   price: 180, magMult: 2.00, reloadMult: 1.12, summary: '장탄 수 ×2.0 (초대용량)' }
    ];

    const AMMO_CATALOG = [
      { id: 'light', name: '경량탄 (권총·소총)', price: 35, pack: 45, max: 240, start: 60 },
      { id: 'shell', name: '12G 산탄',          price: 45, pack: 12, max: 64,  start: 16 },
      { id: 'heavy', name: '중화기탄 (저격·로켓)', price: 70, pack: 6,  max: 36,  start: 8 }
    ];

    const CATEGORIES = [
      { key: 'all',      label: '전체 (5)' },
      { key: 'pistol',   label: '권총 (기본)' },
      { key: 'ar',       label: '돌격소총' },
      { key: 'shotgun',  label: '샷건' },
      { key: 'sniper',   label: '저격총' },
      { key: 'launcher', label: '중화기' }
    ];

    const WEAPON_CATALOG = [
      {
        id: 0, num: '01', cat: 'pistol', catLabel: '권총', name: '권총 (M9A3)',
        desc: '기본 지급', ammoType: 'light',
        fireMode: 'semi', reloadStyle: 'pistol_mag', shellType: 'brass',
        rpm: 440, magSize: 15, startReserve: 45, maxReserve: 240, reloadSec: 1.55, damage: 38, pellets: 1,
        price: 0, ammoPrice: 35, ammoPack: 45,
        spread: 0.0055, adsSpread: 0.0002, adsFov: 52,
        hipOffset: { x: 0.165, y: -0.152, z: -0.26, rotY: 0.048, rotX: 0.018 },
        adsOffset: { x: 0.0, y: -0.086, z: -0.24 },
        recoilKick: 0.036, recoilPitch: 0.012,
        muzzleColor: 0xffb84d, tracerColor: 0xffe49e, sfxType: 'pistol', explosionRadius: 0,
        rarityColor: 0x94a3b8, dropWeight: 0,
        stats: { dmg: 55, rof: 65, acc: 84, mob: 98 }
      },
      {
        id: 1, num: '02', cat: 'ar', catLabel: '소총', name: '돌격소총 (M4A1)',
        desc: '자동 연사', ammoType: 'light',
        fireMode: 'auto', reloadStyle: 'rifle_mag', shellType: 'brass',
        rpm: 780, magSize: 30, startReserve: 60, maxReserve: 240, reloadSec: 1.85, damage: 36, pellets: 1,
        price: 240, ammoPrice: 35, ammoPack: 45,
        spread: 0.006, adsSpread: 0.00025, adsFov: 44,
        hipOffset: { x: 0.185, y: -0.162, z: -0.24, rotY: 0.055, rotX: 0.015 },
        adsOffset: { x: 0.0, y: -0.124, z: -0.23 },
        recoilKick: 0.038, recoilPitch: 0.012,
        muzzleColor: 0xffb347, tracerColor: 0xffe49e, sfxType: 'ar', explosionRadius: 0,
        rarityColor: 0x38bdf8, dropWeight: 42,
        stats: { dmg: 72, rof: 80, acc: 86, mob: 80 }
      },
      {
        id: 2, num: '03', cat: 'shotgun', catLabel: '샷건', name: '산탄총 (M870)',
        desc: '근거리 8발 산탄', ammoType: 'shell',
        fireMode: 'semi', reloadStyle: 'shotgun_pump', shellType: 'shotgun_red',
        rpm: 84, magSize: 8, startReserve: 16, maxReserve: 64, reloadSec: 2.35, damage: 22, pellets: 8,
        price: 320, ammoPrice: 45, ammoPack: 12,
        spread: 0.034, adsSpread: 0.016, adsFov: 50,
        hipOffset: { x: 0.185, y: -0.162, z: -0.23, rotY: 0.055, rotX: 0.015 },
        adsOffset: { x: 0.0, y: -0.104, z: -0.24 },
        recoilKick: 0.115, recoilPitch: 0.044,
        muzzleColor: 0xff8c2b, tracerColor: 0xffd27a, sfxType: 'shotgun', explosionRadius: 0,
        rarityColor: 0xf97316, dropWeight: 32,
        stats: { dmg: 96, rof: 28, acc: 58, mob: 76 }
      },
      {
        id: 3, num: '04', cat: 'sniper', catLabel: '저격총', name: '저격총 (BARRETT)',
        desc: '볼트액션 고화력', ammoType: 'heavy',
        fireMode: 'semi', reloadStyle: 'sniper_bolt', shellType: 'brass_heavy',
        rpm: 72, magSize: 10, startReserve: 8, maxReserve: 36, reloadSec: 2.75, damage: 195, pellets: 1,
        price: 520, ammoPrice: 70, ammoPack: 6,
        spread: 0.012, adsSpread: 0.0, adsFov: 46,
        hipOffset: { x: 0.190, y: -0.172, z: -0.23, rotY: 0.050, rotX: 0.012 },
        adsOffset: { x: 0.0, y: -0.118, z: -0.22 },
        recoilKick: 0.18, recoilPitch: 0.068,
        muzzleColor: 0xff942e, tracerColor: 0xffe799, sfxType: 'barrett', explosionRadius: 0,
        rarityColor: 0xc084fc, dropWeight: 18,
        stats: { dmg: 100, rof: 30, acc: 98, mob: 48 }
      },
      {
        id: 4, num: '05', cat: 'launcher', catLabel: '로켓', name: '로켓런처 (RPG-7)',
        desc: '광역 폭발', ammoType: 'heavy',
        fireMode: 'projectile', reloadStyle: 'rpg_warhead', shellType: 'none',
        rpm: 38, magSize: 1, startReserve: 4, maxReserve: 36, reloadSec: 2.35, damage: 280, pellets: 1,
        price: 720, ammoPrice: 70, ammoPack: 6,
        spread: 0.003, adsSpread: 0.0, adsFov: 46,
        hipOffset: { x: 0.205, y: -0.172, z: -0.22, rotY: 0.045, rotX: 0.010 },
        adsOffset: { x: 0.0, y: -0.146, z: -0.26 },
        recoilKick: 0.19, recoilPitch: 0.062,
        muzzleColor: 0xff6b22, tracerColor: 0xff8833, sfxType: 'launcher', explosionRadius: 16,
        rarityColor: 0xfacc15, dropWeight: 8,
        stats: { dmg: 100, rof: 18, acc: 78, mob: 50 }
      }
    ];

    /* -----------------------------------------------------------------------
       3. HIGH-CRAFT MODULAR PRIMITIVES & ATTACHMENTS
       ----------------------------------------------------------------------- */
    function addBox(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (rx || ry || rz) m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    }

    function addCyl(parent, rt, rb, len, segs, mat, x, y, z, rx = Math.PI / 2, ry = 0, rz = 0) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, segs), mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    }

    function addPicatinnyRail(parent, x, y, zStart, zEnd, width = 0.026) {
      const len = Math.abs(zEnd - zStart);
      const midZ = (zStart + zEnd) * 0.5;
      addBox(parent, width, 0.006, len, MAT.steelDark, x, y, midZ);
      const count = Math.min(20, Math.max(3, Math.floor(len / 0.020)));
      for (let i = 0; i < count; i++) {
        const z = zStart + (zEnd - zStart) * ((i + 0.5) / count);
        addBox(parent, width * 1.14, 0.007, 0.010, MAT.gunmetal, x, y + 0.004, z);
      }
    }

    // Crisp 256×256 Emissive Holographic Reticle Textures (Rendered inside Real 3D PBR Optic Windows — ZERO 2D Sticker!)
    function makeReticleTexture(kind) {
      const S = 256, c = S * 0.5;
      const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, S, S);
      if (kind === 'reddot') {
        // Subtle optical bloom + razor-sharp 2-MOA crimson dot + bright hot center
        const g = ctx.createRadialGradient(c, c, 1, c, c, 28);
        g.addColorStop(0.0, 'rgba(255, 245, 245, 1.0)');
        g.addColorStop(0.18, 'rgba(255, 42, 54, 0.98)');
        g.addColorStop(0.42, 'rgba(255, 24, 38, 0.42)');
        g.addColorStop(1.0, 'rgba(255, 0, 20, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(c, c, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff0f2';
        ctx.beginPath(); ctx.arc(c, c, 4.2, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'holo') {
        // Authentic EOTech EXPS3 65-MOA Holographic Ring + 4 Cardinal Ticks + 1-MOA Center Dot!
        ctx.save();
        ctx.shadowColor = 'rgba(255, 26, 44, 0.95)';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = '#ff283c';
        ctx.lineWidth = 4.2;
        ctx.beginPath(); ctx.arc(c, c, 66, 0, Math.PI * 2); ctx.stroke();
        // 4 Cardinal inward ticks (N / S / E / W)
        ctx.lineWidth = 4.8;
        ctx.lineCap = 'round';
        [[c, c - 82, c, c - 54], [c, c + 54, c, c + 82], [c - 82, c, c - 54, c], [c + 54, c, c + 82, c]].forEach(([x1, y1, x2, y2]) => {
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        });
        // Crisp 1-MOA Center Dot
        ctx.fillStyle = '#ff283c';
        ctx.beginPath(); ctx.arc(c, c, 5.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff5f6';
        ctx.beginPath(); ctx.arc(c, c, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    const RETICLE_REDDOT_MAT = new THREE.MeshBasicMaterial({
      map: makeReticleTexture('reddot'),
      transparent: true, opacity: 0.98,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide
    });
    const RETICLE_HOLO_MAT = new THREE.MeshBasicMaterial({
      map: makeReticleTexture('holo'),
      transparent: true, opacity: 0.96,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide
    });

    function addOptic(parent, type, yTop, zPos) {
      if (type === 'tritium' || type === 'iron') {
        const dotMat = type === 'tritium' ? MAT.tritium : MAT.steelBrsh;
        addBox(parent, 0.010, 0.014, 0.014, MAT.steelDark, -0.012, yTop + 0.008, zPos + 0.06);
        addBox(parent, 0.010, 0.014, 0.014, MAT.steelDark,  0.012, yTop + 0.008, zPos + 0.06);
        addBox(parent, 0.004, 0.004, 0.004, dotMat, -0.012, yTop + 0.010, zPos + 0.068);
        addBox(parent, 0.004, 0.004, 0.004, dotMat,  0.012, yTop + 0.010, zPos + 0.068);
        return;
      }
      if (type === 'reflex') {
        // Sculpted Real 3D Trijicon RMR / Reflex Red-Dot Sight (Thin Machined Bezel + Open Crystal Aperture + Glowing 3D 2-MOA Dot!)
        addBox(parent, 0.044, 0.008, 0.056, MAT.steelDark, 0, yTop + 0.004, zPos);
        addBox(parent, 0.046, 0.004, 0.046, MAT.gunmetal,  0, yTop + 0.009, zPos);
        // Sculpted thin anodized aluminum RMR frame (wide unobstructed 42×34mm aperture!)
        addBox(parent, 0.0032, 0.036, 0.016, MAT.steelDark, -0.0225, yTop + 0.028, zPos - 0.012);
        addBox(parent, 0.0032, 0.036, 0.016, MAT.steelDark,  0.0225, yTop + 0.028, zPos - 0.012);
        // Chamfered owl-ear top bridge
        addBox(parent, 0.016, 0.0032, 0.016, MAT.steelDark, -0.015, yTop + 0.046, zPos - 0.012, 0, 0, -0.10);
        addBox(parent, 0.016, 0.0032, 0.016, MAT.steelDark,  0.015, yTop + 0.046, zPos - 0.012, 0, 0,  0.10);
        addBox(parent, 0.018, 0.0028, 0.016, MAT.gunmetal,   0.0,   yTop + 0.045, zPos - 0.012);
        // Side brightness buttons + windage screw
        addCyl(parent, 0.0030, 0.0030, 0.004, 10, MAT.steelBrsh,  0.0245, yTop + 0.018, zPos - 0.006, 0, 0, Math.PI / 2);
        addBox(parent, 0.0025, 0.009, 0.012, MAT.gripRub,        -0.0245, yTop + 0.018, zPos - 0.004);
        // True 3D Holographic 2-MOA Crimson Reticle Plane dead-centered at yTop + 0.028!
        const retPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.022), RETICLE_REDDOT_MAT);
        retPlane.position.set(0, yTop + 0.028, zPos - 0.012);
        retPlane.renderOrder = 35;
        parent.add(retPlane);
      } else if (type === 'holo') {
        // Sculpted Real 3D EOTech EXPS3 Armored Holographic Sight (Wide Unobstructed Window + Glowing 65-MOA Ring & Dot!)
        addBox(parent, 0.052, 0.011, 0.074, MAT.steelDark, 0, yTop + 0.0055, zPos);
        // Forward CR123A battery compartment barrel under hood
        addCyl(parent, 0.010, 0.010, 0.036, 14, MAT.gunmetal, 0, yTop + 0.013, zPos - 0.038, 0, 0, Math.PI / 2);
        // Armored outer aluminum hood (wide 48×38mm crystal-clear aperture, ZERO blue haze!)
        addBox(parent, 0.0042, 0.042, 0.042, MAT.gunmetal, -0.026, yTop + 0.032, zPos);
        addBox(parent, 0.0042, 0.042, 0.042, MAT.gunmetal,  0.026, yTop + 0.032, zPos);
        addBox(parent, 0.056,  0.0042, 0.042, MAT.gunmetal, 0,     yTop + 0.053, zPos);
        // Inner matte-black bezel rim + rear QD clamp
        addBox(parent, 0.0022, 0.038, 0.026, MAT.steelDark, -0.0235, yTop + 0.032, zPos + 0.004);
        addBox(parent, 0.0022, 0.038, 0.026, MAT.steelDark,  0.0235, yTop + 0.032, zPos + 0.004);
        addBox(parent, 0.049,  0.0022, 0.026, MAT.steelDark, 0,      yTop + 0.0505, zPos + 0.004);
        addCyl(parent, 0.0036, 0.0036, 0.005, 10, MAT.steelBrsh, 0.029, yTop + 0.026, zPos + 0.004, 0, 0, Math.PI / 2);
        // True 3D Illuminated EOTech 65-MOA Ring + 4 Ticks + Center Dot dead-centered at yTop + 0.032!
        const retPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.030, 0.030), RETICLE_HOLO_MAT);
        retPlane.position.set(0, yTop + 0.032, zPos - 0.002);
        retPlane.renderOrder = 35;
        parent.add(retPlane);
      } else if (type === 'sniper') {
        addBox(parent, 0.024, 0.026, 0.020, MAT.steelDark, 0, yTop + 0.014, zPos + 0.055);
        addBox(parent, 0.024, 0.026, 0.020, MAT.steelDark, 0, yTop + 0.014, zPos - 0.055);
        addCyl(parent, 0.017, 0.017, 0.25, 18, MAT.steelDark, 0, yTop + 0.039, zPos);
        addCyl(parent, 0.028, 0.018, 0.080, 18, MAT.gunmetal,  0, yTop + 0.039, zPos - 0.145);
        addCyl(parent, 0.022, 0.018, 0.050, 18, MAT.gunmetal,  0, yTop + 0.039, zPos + 0.130);
        addCyl(parent, 0.020, 0.020, 0.002, 18, MAT.opticGlass,0, yTop + 0.039, zPos + 0.155);
        addCyl(parent, 0.010, 0.010, 0.020, 12, MAT.steelBrsh, 0, yTop + 0.060, zPos, 0, 0, 0);
        addCyl(parent, 0.009, 0.009, 0.020, 12, MAT.steelBrsh, 0.021, yTop + 0.039, zPos, 0, 0, Math.PI / 2);
      }
    }

    // Sculpted Articulated Tactical Gloved Hand (Tapered Forearm, Velcro Wrist Cuff, Contoured Palm, Carbon Knuckles, Thumb & 4 Gripping Fingers!)
    function addTacticalHand(parent, x, y, z, side = 1, rotX = 0.2) {
      const h = new THREE.Group();
      h.userData.isHand = true;
      h.position.set(x, y, z);
      h.rotation.set(rotX, side * 0.16, 0);
      // Tapered tactical jacket forearm sleeve (extended cleanly toward shoulder so no chopped arm end shows!)
      addCyl(h, 0.033, 0.048, 0.36, 12, MAT.olive, side * 0.022, -0.056, 0.215, Math.PI / 2 - 0.24, side * 0.12, 0);
      // Rounded wrist cuff + tactical watch/strap
      addCyl(h, 0.031, 0.033, 0.034, 12, MAT.gloveTrim, side * 0.004, -0.014, 0.052, Math.PI / 2 - 0.16, 0, 0);
      // Contoured palm + carbon knuckle shell
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), MAT.glove);
      palm.scale.set(0.92, 0.72, 1.15);
      h.add(palm);
      addBox(h, 0.056, 0.012, 0.022, MAT.carbon, 0, 0.023, -0.016);
      // 4 Curved articulated gloved fingers wrapping the grip/forend!
      for (let f = 0; f < 4; f++) {
        const fx = -0.021 + f * 0.014;
        addCyl(h, 0.0072, 0.0080, 0.034, 7, MAT.glove, fx, 0.009, -0.034, Math.PI / 2 + 0.45, 0, 0);
        addCyl(h, 0.0064, 0.0072, 0.028, 7, MAT.gloveTrim, fx, -0.012, -0.042, 0.35, 0, 0);
      }
      // Articulated opposing thumb
      addCyl(h, 0.0082, 0.0092, 0.040, 7, MAT.glove, -side * 0.030, 0.014, -0.012, Math.PI / 2 - 0.35, -side * 0.55, 0);
      parent.add(h);
      return h;
    }

    function addExtrudedProfile(parent, pts, thickness, mat, bevel = 0.0028, xOff = 0) {
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2
      });
      // Map 2D (z_2d, y_2d) extruded along +Z -> rotate Y so profile lies in YZ plane & centered on X!
      geo.translate(0, 0, -thickness * 0.5);
      geo.rotateY(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      if (xOff) m.position.x = xOff;
      parent.add(m);
      return m;
    }

    /* -----------------------------------------------------------------------
       4. AAA SCULPTED 3D BUILDERS FOR THE 5 SIGNATURE WEAPONS (WITH/WITHOUT HANDS)
       ----------------------------------------------------------------------- */
    function buildWeaponModel(meta, includeHands = true, includeAttachments = includeHands) {
      const root = new THREE.Group();
      const defaultOptic = new THREE.Group();
      root.add(defaultOptic);
      const anim = {
        slide: null,
        bolt: null,
        pump: null,
        magPivot: null,
        warhead: null,
        leftHand: null
      };
      let muzzlePos = new THREE.Vector3(0, 0.05, -0.55);
      let ejectPos = new THREE.Vector3(0.035, 0.05, -0.04);

      if (meta.id === 0) {
        // =====================================================================
        // 01: BERETTA M9A3 TACTICAL 9MM (Two-Tone FDE Frame + Open-Top Matte Slide + Match Barrel + X300 Light)
        // =====================================================================
        // Beveled Ergonomic Lower Frame + Beavertail + Dust Cover Rail
        addExtrudedProfile(root, [
          [-0.145, 0.004], [-0.145, 0.032], [0.088, 0.032], [0.098, 0.022],
          [0.072, 0.004], [0.064, -0.006], [0.012, -0.004], [-0.048, -0.002],
          [-0.062, 0.002], [-0.138, 0.002]
        ], 0.030, MAT.tan, 0.0025);

        // Ergonomic Angled Pistol Grip + Flared Magwell
        addExtrudedProfile(root, [
          [0.006, 0.002], [0.066, 0.006], [0.086, -0.106], [0.082, -0.114],
          [0.022, -0.106], [0.012, -0.022]
        ], 0.029, MAT.tan, 0.003);
        // Checkered Black G10 Side Grip Panels (Left & Right)
        [-0.0165, 0.0165].forEach(gx => {
          addExtrudedProfile(root, [
            [0.016, -0.010], [0.060, -0.008], [0.076, -0.094], [0.030, -0.090]
          ], 0.004, MAT.gripRub, 0.001, gx);
        });
        // Contoured Trigger Guard + Curved Chrome Trigger
        addBox(root, 0.011, 0.005, 0.058, MAT.tan, 0, -0.029, -0.018);
        addBox(root, 0.011, 0.032, 0.006, MAT.tan, 0, -0.013, -0.045, 0.14, 0, 0);
        addBox(root, 0.005, 0.020, 0.007, MAT.chrome, 0, -0.010, -0.012, 0.42, 0, 0);
        // Takedown Lever + Mag Release Button
        addCyl(root, 0.0045, 0.0045, 0.038, 8, MAT.steelDark, 0, 0.016, -0.056, 0, 0, Math.PI / 2);
        addCyl(root, 0.004, 0.004, 0.036, 8, MAT.steelDark, 0, -0.012, 0.012, 0, 0, Math.PI / 2);

        // Removable 15-Round Magazine with Extended Tactical Baseplate
        const magPivot = new THREE.Group();
        magPivot.position.set(0, -0.062, 0.044);
        addBox(magPivot, 0.023, 0.116, 0.038, MAT.steelDark, 0, 0, 0, 0.22, 0, 0);
        addBox(magPivot, 0.033, 0.016, 0.048, MAT.gunmetal, 0, -0.060, 0.015, 0.22, 0, 0);
        addCyl(magPivot, 0.0042, 0.0042, 0.022, 8, MAT.brass, 0, 0.058, -0.012); // Top 9mm round!
        root.add(magPivot);
        anim.magPivot = magPivot;

        // Beveled Matte-Black Open-Top Beretta Slide + Cocking Serrations + Ambi Safety + Spur Hammer
        const slide = new THREE.Group();
        addExtrudedProfile(slide, [
          [-0.156, 0.031], [-0.156, 0.056], [-0.142, 0.066], [0.068, 0.066],
          [0.076, 0.054], [0.074, 0.031]
        ], 0.032, MAT.gunmetal, 0.0028);
        // Rear & Front Tactile Cocking Serrations
        for (let k = 0; k < 7; k++) {
          addBox(slide, 0.039, 0.024, 0.0032, MAT.steelDark, 0, 0.048, 0.010 + k * 0.008);
        }
        for (let k = 0; k < 4; k++) {
          addBox(slide, 0.039, 0.018, 0.003, MAT.steelDark, 0, 0.047, -0.125 + k * 0.008);
        }
        // Exposed Chrome Chamber Hood + Ejection Port
        addBox(slide, 0.024, 0.016, 0.048, MAT.chrome, 0.006, 0.055, -0.038);
        // Ambi Slide Safety Levers + Exposed Cocked Hammer
        addCyl(slide, 0.006, 0.006, 0.044, 8, MAT.steelDark, 0, 0.054, 0.048, 0, 0, Math.PI / 2);
        addExtrudedProfile(slide, [
          [0.072, 0.036], [0.092, 0.058], [0.084, 0.064], [0.068, 0.048]
        ], 0.008, MAT.steelBrsh, 0.001);
        // Rear Tritium U-Notch Sight + Glowing Front Tritium Blade (Aligned at exact y = 0.076!)
        const slideOptic = new THREE.Group();
        addOptic(slideOptic, 'tritium', 0.066, -0.006);
        slide.add(slideOptic);
        anim.slideOptic = slideOptic;
        addBox(slide, 0.0045, 0.011, 0.014, MAT.steelDark, 0, 0.072, -0.142);
        addBox(slide, 0.0040, 0.0040, 0.0040, MAT.tritium, 0, 0.076, -0.136);
        root.add(slide);
        anim.slide = slide;

        // Match-Grade Polished Stainless Barrel (Bare stock pistol — ZERO built-in lights/lasers!)
        addCyl(root, 0.0105, 0.0105, 0.14, 16, MAT.chrome, 0, 0.047, -0.125);
        addCyl(root, 0.0118, 0.0118, 0.022, 14, MAT.steelDark, 0, 0.047, -0.186);
        addCyl(root, 0.0065, 0.0065, 0.006, 12, MAT.gripRub, 0, 0.047, -0.196); // Bore hole!

        if (includeHands) {
          addTacticalHand(root, 0.004, -0.088, 0.028, 1, 0.24);
          anim.leftHand = addTacticalHand(root, -0.028, -0.094, 0.018, -1, 0.22);
        }
        muzzlePos.set(0, 0.042, -0.23);
        ejectPos.set(0.032, 0.052, -0.04);

      } else if (meta.id === 1) {
        // =====================================================================
        // 02: M4A1 SOPMOD II (Beveled AR-15 Receiver + M-LOK Rail + Curved PMAG + EOTech + PEQ-15 + Crane Stock)
        // =====================================================================
        // Sculpted Upper & Lower Receiver with Magwell Flare
        addExtrudedProfile(root, [
          [-0.215, 0.012], [-0.215, 0.076], [0.095, 0.076], [0.102, 0.062],
          [0.096, 0.006], [0.056, -0.018], [-0.056, -0.018], [-0.085, -0.036],
          [-0.188, -0.036], [-0.205, 0.004]
        ], 0.046, MAT.gunmetal, 0.003);
        // Brass Deflector + Forward Assist + Charging Handle
        addBox(root, 0.018, 0.022, 0.024, MAT.steelDark, 0.030, 0.056, 0.018, 0, 0.35, 0);
        addCyl(root, 0.007, 0.008, 0.034, 10, MAT.steelDark, 0.029, 0.044, 0.048, Math.PI / 2, 0.35, 0);
        addBox(root, 0.042, 0.012, 0.020, MAT.steelDark, 0, 0.068, 0.104);
        // Trigger Guard + Curved Trigger + Selector Switch
        addBox(root, 0.012, 0.005, 0.062, MAT.steelDark, 0, -0.044, -0.012);
        addBox(root, 0.005, 0.022, 0.007, MAT.chrome, 0, -0.028, -0.008, 0.32, 0, 0);
        addCyl(root, 0.006, 0.006, 0.058, 8, MAT.steelBrsh, 0, 0.002, 0.038, 0, 0, Math.PI / 2);

        // Ergonomic Magpul Pistol Grip
        addExtrudedProfile(root, [
          [0.024, -0.010], [0.076, -0.006], [0.106, -0.118], [0.060, -0.126], [0.032, -0.032]
        ], 0.030, MAT.gripRub, 0.003);

        // Buffer Tube + SOPMOD Crane Collapsible Stock + Rubber Buttpad
        addCyl(root, 0.018, 0.018, 0.24, 14, MAT.steelDark, 0, 0.046, 0.215);
        addExtrudedProfile(root, [
          [0.145, 0.064], [0.345, 0.064], [0.352, -0.062], [0.312, -0.064], [0.165, 0.016]
        ], 0.042, MAT.polymer, 0.0035);
        addBox(root, 0.044, 0.128, 0.014, MAT.gripRub, 0, 0.001, 0.355);

        // Free-Float M-LOK Tactical Handguard w/ Ventilation Slots + Angled Foregrip (AFG)
        addExtrudedProfile(root, [
          [-0.525, 0.012], [-0.525, 0.074], [-0.216, 0.074], [-0.216, 0.012]
        ], 0.048, MAT.carbon, 0.003);
        for (let v = 0; v < 5; v++) {
          addBox(root, 0.056, 0.010, 0.034, MAT.steelDark, 0, 0.044, -0.26 - v * 0.054);
          addBox(root, 0.056, 0.008, 0.028, MAT.gunmetal, 0, 0.024, -0.26 - v * 0.054);
        }
        // Bare M-LOK Top Picatinny Rail (ZERO built-in laser/flashlight/foregrip/optic!)
        addPicatinnyRail(root, 0, 0.079, -0.51, 0.09);

        // Chrome Bolt Carrier Group inside Ejection Port
        anim.bolt = addBox(root, 0.014, 0.020, 0.074, MAT.chrome, 0.024, 0.048, -0.055);
        anim.slide = anim.bolt;

        // Curved 30-Round Tan PMAG Magazine with Ribbing & Brass Window!
        const magPivot = new THREE.Group();
        magPivot.position.set(0, -0.068, -0.145);
        addExtrudedProfile(magPivot, [
          [-0.032, 0.042], [0.032, 0.042], [0.024, -0.048], [0.002, -0.125],
          [-0.058, -0.112], [-0.038, -0.042]
        ], 0.028, MAT.tan, 0.002);
        addBox(magPivot, 0.031, 0.054, 0.016, MAT.brass, 0, -0.036, -0.018, -0.14, 0, 0);
        addBox(magPivot, 0.034, 0.012, 0.066, MAT.steelDark, 0, -0.122, -0.028, -0.22, 0, 0);
        root.add(magPivot);
        anim.magPivot = magPivot;

        // Heavy Carbine Barrel + Low-Profile Gas Block + Ported Tactical Compensator
        addCyl(root, 0.013, 0.015, 0.28, 16, MAT.steelDark, 0, 0.045, -0.62);
        addBox(root, 0.020, 0.034, 0.028, MAT.steelDark, 0, 0.052, -0.57);
        addCyl(root, 0.017, 0.016, 0.068, 14, MAT.gunmetal, 0, 0.045, -0.775);
        for (let g = 0; g < 3; g++) addBox(root, 0.038, 0.008, 0.009, MAT.gripRub, 0, 0.045, -0.755 - g * 0.016);

        // Bare Iron Sights Only (ZERO built-in holographic/optic!)
        addOptic(defaultOptic, 'iron', 0.083, -0.05);
        if (includeHands) {
          addTacticalHand(root, 0.004, -0.074, 0.044, 1, 0.24);
          anim.leftHand = addTacticalHand(root, -0.028, -0.006, -0.33, -1, 0.12);
        }
        muzzlePos.set(0, 0.045, -0.64);
        ejectPos.set(0.038, 0.050, -0.055);

      } else if (meta.id === 2) {
        // =====================================================================
        // 03: M870 TACTICAL BREACHER PUMP (Rounded Steel Receiver + Heat Shield + 6-Shell Side Saddle + Breacher Choke)
        // =====================================================================
        // Rounded-Top Sculpted Steel Receiver
        addExtrudedProfile(root, [
          [-0.21, 0.000], [-0.21, 0.068], [-0.19, 0.078], [0.095, 0.078],
          [0.125, 0.058], [0.118, -0.002]
        ], 0.048, MAT.steelDark, 0.004);
        // Chrome Bolt Visible in Ejection Port + Trigger Guard
        addBox(root, 0.014, 0.022, 0.076, MAT.chrome, 0.025, 0.044, -0.065);
        addBox(root, 0.012, 0.005, 0.056, MAT.steelDark, 0, -0.030, 0.020);
        addBox(root, 0.005, 0.022, 0.007, MAT.chrome, 0, -0.014, 0.025, 0.30, 0, 0);

        // Contoured Walnut Monte Carlo Stock + Rubber Recoil Pad
        addExtrudedProfile(root, [
          [0.105, 0.052], [0.155, 0.044], [0.365, 0.042], [0.375, -0.082],
          [0.165, -0.044], [0.075, -0.092], [0.044, -0.088], [0.082, -0.002]
        ], 0.040, MAT.walnut, 0.0045);
        addBox(root, 0.042, 0.126, 0.018, MAT.gripRub, 0, -0.020, 0.376);

        // Heavy 18.5" Barrel + Ventilated Steel Heat Shield + Magazine Tube + Clamp + Toothed Breacher Choke
        addCyl(root, 0.018, 0.020, 0.52, 18, MAT.steelDark, 0, 0.056, -0.46);
        addCyl(root, 0.0225, 0.0225, 0.34, 16, MAT.gunmetal, 0, 0.059, -0.39); // Heat shield shroud
        for (let h = 0; h < 7; h++) addBox(root, 0.048, 0.007, 0.014, MAT.gripRub, 0, 0.066, -0.25 - h * 0.042);
        addCyl(root, 0.0155, 0.0155, 0.48, 16, MAT.gunmetal, 0, 0.017, -0.44); // Under-barrel mag tube
        addBox(root, 0.036, 0.058, 0.024, MAT.steelDark, 0, 0.036, -0.60);     // Barrel-to-tube tactical clamp
        // Aggressive Breacher Standoff Muzzle Choke
        addCyl(root, 0.022, 0.019, 0.056, 12, MAT.steelBrsh, 0, 0.056, -0.735);
        for (let g = 0; g < 3; g++) addBox(root, 0.046, 0.008, 0.008, MAT.gripRub, 0, 0.056, -0.72 - g * 0.014);

        // 6-Shell Tactical Side-Saddle Carrier (Red 12ga Hulls + Brass Bases!)
        addBox(root, 0.010, 0.032, 0.175, MAT.steelDark, -0.031, 0.034, -0.065);
        for (let s = 0; s < 6; s++) {
          const sz = -0.135 + s * 0.028;
          addCyl(root, 0.0082, 0.0082, 0.052, 10, MAT.shellRed, -0.038, 0.036, sz, 0, 0, 0);
          addCyl(root, 0.0088, 0.0088, 0.014, 10, MAT.brass,    -0.038, 0.064, sz, 0, 0, 0);
        }

        // Ribbed Tactical Pump Forend
        const pump = new THREE.Group();
        pump.position.set(0, 0.016, -0.36);
        addCyl(pump, 0.029, 0.028, 0.22, 14, MAT.walnut, 0, 0, 0);
        for (let r = 0; r < 6; r++) addCyl(pump, 0.0305, 0.0305, 0.008, 14, MAT.gripRub, 0, 0, -0.08 + r * 0.032);
        if (includeHands) anim.leftHand = addTacticalHand(pump, -0.022, -0.024, -0.05, -1, 0.12);
        root.add(pump);
        anim.pump = pump;

        // Top Picatinny Rail + Ghost-Ring Tritium Sights (Aligned at exact y = 0.095!)
        addPicatinnyRail(root, 0, 0.081, -0.18, 0.08);
        addOptic(defaultOptic, 'tritium', 0.085, -0.04);
        addBox(root, 0.006, 0.016, 0.016, MAT.steelDark, 0, 0.086, -0.68);
        addBox(root, 0.0045, 0.0045, 0.0045, MAT.tritium, 0, 0.095, -0.675);
        if (includeHands) addTacticalHand(root, 0.004, -0.044, 0.034, 1, 0.22);
        muzzlePos.set(0, 0.056, -0.72);
        ejectPos.set(0.038, 0.048, -0.065);

      } else if (meta.id === 3) {
        // =====================================================================
        // 04: BARRETT M82A1 .50 BMG (Chamfered Steel Chassis + Fluted Barrel + Arrowhead Tank Brake + Nightforce Scope)
        // =====================================================================
        // Heavy Chamfered Upper/Lower Steel Chassis + Carry Handle
        addExtrudedProfile(root, [
          [-0.34, 0.000], [-0.34, 0.082], [-0.32, 0.092], [0.16, 0.092],
          [0.18, 0.076], [0.18, -0.008], [0.06, -0.018], [-0.26, -0.018], [-0.33, 0.000]
        ], 0.060, MAT.steelDark, 0.0035);
        // Side Ventilation Cooling Slots + Bolt Handle
        for (let v = 0; v < 5; v++) addBox(root, 0.068, 0.012, 0.036, MAT.gunmetal, 0, 0.056, -0.28 + v * 0.056);
        addBox(root, 0.022, 0.022, 0.095, MAT.chrome, 0.031, 0.052, -0.05);
        anim.bolt = addCyl(root, 0.0095, 0.0095, 0.072, 12, MAT.chrome, 0.056, 0.052, 0.01, 0, 0, Math.PI / 2);

        // Heavy Padded Buttstock + Cheek Riser + Monopod
        addExtrudedProfile(root, [
          [0.175, 0.084], [0.42, 0.084], [0.43, -0.058], [0.36, -0.058], [0.175, -0.008]
        ], 0.052, MAT.tan, 0.0035);
        addBox(root, 0.056, 0.146, 0.022, MAT.gripRub, 0, 0.013, 0.432);
        addCyl(root, 0.010, 0.010, 0.075, 10, MAT.steelDark, 0, -0.072, 0.36, 0, 0, 0);

        // Ergonomic Grip + Trigger Guard
        addExtrudedProfile(root, [
          [0.024, -0.014], [0.074, -0.010], [0.104, -0.122], [0.056, -0.128], [0.032, -0.036]
        ], 0.032, MAT.gripRub, 0.003);
        addBox(root, 0.014, 0.006, 0.062, MAT.steelDark, 0, -0.048, -0.014);

        // Massive 10-Round .50 BMG Steel Box Magazine with Ribbing!
        const magPivot = new THREE.Group();
        magPivot.position.set(0, -0.084, -0.17);
        addExtrudedProfile(magPivot, [
          [-0.062, 0.072], [0.062, 0.072], [0.056, -0.082], [-0.068, -0.074]
        ], 0.038, MAT.steelDark, 0.0025);
        for (let r = 0; r < 3; r++) addBox(magPivot, 0.045, 0.128, 0.010, MAT.gunmetal, 0, -0.005, -0.036 + r * 0.036);
        addCyl(magPivot, 0.007, 0.007, 0.095, 8, MAT.brass, 0, 0.074, 0); // Massive .50 BMG cartridge!
        root.add(magPivot);
        anim.magPivot = magPivot;

        // Heavy Fluted Match Barrel + Folded Tactical Bipod
        addCyl(root, 0.020, 0.026, 0.66, 18, MAT.steelDark, 0, 0.052, -0.66);
        for (let fl = 0; fl < 6; fl++) {
          const fa = (fl / 6) * Math.PI * 2;
          addCyl(root, 0.004, 0.004, 0.50, 6, MAT.gunmetal, Math.cos(fa) * 0.022, 0.052 + Math.sin(fa) * 0.022, -0.64);
        }
        // Folded Bipod Legs w/ Rubber Feet
        [-0.046, 0.046].forEach(bx => {
          addCyl(root, 0.009, 0.009, 0.28, 10, MAT.gunmetal, bx, -0.008, -0.48);
          addCyl(root, 0.014, 0.014, 0.026, 10, MAT.gripRub, bx, -0.008, -0.62);
        });

        // Iconic Twin-Chamber Arrowhead Tank Muzzle Brake!
        addExtrudedProfile(root, [
          [-1.06, 0.030], [-0.95, 0.024], [-0.95, 0.080], [-1.06, 0.074]
        ], 0.076, MAT.steelDark, 0.003);
        addBox(root, 0.092, 0.016, 0.024, MAT.steelBrsh, 0, 0.052, -0.98);
        addBox(root, 0.092, 0.016, 0.024, MAT.steelBrsh, 0, 0.052, -1.03);

        // Bare Full-Length Top Rail + Iron Sights Only (ZERO built-in scope or bipod!)
        addPicatinnyRail(root, 0, 0.094, -0.32, 0.14);
        addOptic(defaultOptic, 'iron', 0.098, -0.06);
        if (includeHands) {
          addTacticalHand(root, 0.005, -0.048, 0.044, 1, 0.22);
          anim.leftHand = addTacticalHand(root, -0.024, -0.018, -0.34, -1, 0.10);
        }
        muzzlePos.set(0, 0.052, -0.85);
        ejectPos.set(0.046, 0.056, -0.04);

      } else {
        // =====================================================================
        // 05: RPG-7V2 TACTICAL LAUNCHER (Flared Venturi + Heat-Shield Bands + PGO-7 Scope + Sculpted PG-7V Warhead)
        // =====================================================================
        // Main Launch Tube + Flared Venturi Rear Exhaust Cone + Expansion Chamber + Blast Collar
        addCyl(root, 0.044, 0.044, 0.88, 24, MAT.steelDark, 0, 0.046, -0.14);
        addCyl(root, 0.056, 0.045, 0.14, 22, MAT.gunmetal, 0, 0.046, -0.02);
        addCyl(root, 0.072, 0.044, 0.15, 22, MAT.gunmetal, 0, 0.046, 0.34); // Flared Venturi exhaust!
        addCyl(root, 0.077, 0.075, 0.020, 22, MAT.steelBrsh, 0, 0.046, 0.415); // Rear machined exhaust flange!
        addCyl(root, 0.059, 0.059, 0.016, 20, MAT.steelDark, 0, 0.046, 0.12);
        // Walnut Heat-Shield Wrap + 3 Machined Steel Retaining Clamps + Tension Bolts
        addCyl(root, 0.054, 0.054, 0.32, 22, MAT.walnut, 0, 0.046, -0.16);
        [-0.30, -0.16, -0.02].forEach(bz => {
          addCyl(root, 0.057, 0.057, 0.016, 22, MAT.steelBrsh, 0, 0.046, bz);
          addBox(root, 0.018, 0.022, 0.016, MAT.steelDark, 0, 0.104, bz);
        });
        // Front Muzzle Reinforcing Collar + Locking Notch
        addCyl(root, 0.051, 0.051, 0.038, 22, MAT.steelBrsh, 0, 0.046, -0.56);
        addCyl(root, 0.055, 0.055, 0.012, 22, MAT.steelDark, 0, 0.046, -0.578);

        // Dual Ergonomic Grips (Front Firing Grip w/ Trigger Guard + Cocking Hammer + Rear Support Grip)
        addExtrudedProfile(root, [
          [-0.36, 0.004], [-0.30, 0.004], [-0.28, -0.108], [-0.33, -0.112]
        ], 0.028, MAT.walnut, 0.003);
        addBox(root, 0.012, 0.005, 0.052, MAT.steelDark, 0, -0.036, -0.38);
        addBox(root, 0.006, 0.022, 0.008, MAT.chrome, 0, -0.016, -0.365, 0.35, 0, 0);
        addExtrudedProfile(root, [
          [-0.14, 0.004], [-0.09, 0.004], [-0.07, -0.096], [-0.12, -0.100]
        ], 0.026, MAT.walnut, 0.003);

        // Bare Folding Ladder Iron Sight Only (ZERO built-in PGO-7 optical scope!)
        addBox(defaultOptic, 0.014, 0.068, 0.014, MAT.steelDark, 0, 0.112, -0.50);
        addBox(defaultOptic, 0.024, 0.006, 0.008, MAT.tritium, 0, 0.128, -0.50);

        // Sculpted PG-7V Anti-Tank Warhead (Nose Piezo Fuse + Conical Olive Body + Yellow Stencil Band + Stabilizer Tail!)
        const warhead = new THREE.Group();
        warhead.position.set(0, 0.046, -0.66);
        addCyl(warhead, 0.016, 0.078, 0.21, 22, MAT.olive, 0, 0, -0.05);
        addCyl(warhead, 0.079, 0.079, 0.022, 22, MAT.brass, 0, 0,  0.048); // Explosive warning band!
        addCyl(warhead, 0.078, 0.034, 0.12, 22, MAT.olive, 0, 0,  0.11);
        addCyl(warhead, 0.020, 0.016, 0.042, 16, MAT.steelBrsh, 0, 0, -0.17); // Piezo nose fuse!
        addCyl(warhead, 0.010, 0.014, 0.018, 14, MAT.chrome, 0, 0, -0.198);
        for (let fi = 0; fi < 4; fi++) {
          const fa = (fi / 4) * Math.PI * 2;
          addBox(warhead, 0.004, 0.028, 0.075, MAT.steelDark, Math.cos(fa) * 0.042, Math.sin(fa) * 0.042, 0.12, 0, 0, fa);
        }
        root.add(warhead);
        anim.warhead = warhead;

        if (includeHands) {
          addTacticalHand(root, 0.004, -0.066, -0.11, 1, 0.20);
          anim.leftHand = addTacticalHand(root, -0.028, -0.058, -0.33, -1, 0.12);
          root.scale.setScalar(1.12);
        }
        muzzlePos.set(0, 0.046, -0.88);
      }

      // Separate procedural weapon body from hands/attachments/flash for seamless real PBR GLB hot-swap!
      const procMeshes = root.children.filter(c => !(c.userData && c.userData.isHand));
      const glbMount = new THREE.Group();
      glbMount.name = 'glbWeaponMount';
      root.add(glbMount);

      // =====================================================================
      // 3D ATTACHABLE GUNSMITH PART MOUNTS (Physically Appears on Gun in 3D!)
      // =====================================================================
      const attachments3D = {};
      if (includeAttachments) {
        const mz = muzzlePos;
        const railY = getOpticRailY(meta.id);
        const railZ = meta.id === 0 ? -0.02 : -0.06;
        const underY = meta.id === 0 ? -0.008 : 0.004;
        const underZ = meta.id === 0 ? -0.11 : -0.34;

        // 1) Tactical Cylindrical Suppressor (Matte Black + Baffle Grooves)
        const supGrp = new THREE.Group();
        addCyl(supGrp, 0.019, 0.019, 0.21, 16, MAT.steelDark, mz.x, mz.y, mz.z - 0.09);
        for (let b = 0; b < 4; b++) addCyl(supGrp, 0.0205, 0.0205, 0.007, 16, MAT.gunmetal, mz.x, mz.y, mz.z - 0.03 - b * 0.042);
        supGrp.visible = false; root.add(supGrp); attachments3D.suppressor = supGrp;

        // 2) Ported Steel Compensator / Muzzle Brake
        const compGrp = new THREE.Group();
        addBox(compGrp, 0.042, 0.032, 0.088, MAT.steelBrsh, mz.x, mz.y, mz.z - 0.04);
        for (let g = 0; g < 3; g++) addBox(compGrp, 0.048, 0.011, 0.012, MAT.gripRub, mz.x, mz.y, mz.z - 0.018 - g * 0.022);
        compGrp.visible = false; root.add(compGrp); attachments3D.compensator = compGrp;

        // 2B) 3-Prong Tactical Flash Hider
        const fhGrp = new THREE.Group();
        addCyl(fhGrp, 0.015, 0.016, 0.068, 12, MAT.steelDark, mz.x, mz.y, mz.z - 0.032);
        for (let p = 0; p < 3; p++) {
          const a = (p / 3) * Math.PI * 2;
          addBox(fhGrp, 0.005, 0.005, 0.042, MAT.steelBrsh, mz.x + Math.cos(a) * 0.013, mz.y + Math.sin(a) * 0.013, mz.z - 0.058);
        }
        fhGrp.visible = false; root.add(fhGrp); attachments3D.flashhider = fhGrp;

        // 2C) Heavy Twin-Baffle Tank Muzzle Brake
        const mbGrp = new THREE.Group();
        addBox(mbGrp, 0.056, 0.038, 0.105, MAT.gunmetal, mz.x, mz.y, mz.z - 0.05);
        addBox(mbGrp, 0.064, 0.014, 0.018, MAT.steelBrsh, mz.x, mz.y, mz.z - 0.03);
        addBox(mbGrp, 0.064, 0.014, 0.018, MAT.steelBrsh, mz.x, mz.y, mz.z - 0.072);
        mbGrp.visible = false; root.add(mbGrp); attachments3D.muzzlebrake = mbGrp;

        // 3) Reflex Red-Dot Optic (Ultra-clear glass + laser-zeroed red dot at y = railY + 0.024!)
        const rdGrp = new THREE.Group();
        addOptic(rdGrp, 'reflex', railY, railZ);
        rdGrp.visible = false; root.add(rdGrp); attachments3D.reddot = rdGrp;

        // 3B) Holographic Wide-Window Optic (y = railY + 0.031!)
        const hlGrp = new THREE.Group();
        addOptic(hlGrp, 'holo', railY, railZ);
        hlGrp.visible = false; root.add(hlGrp); attachments3D.holo = hlGrp;

        // 4) 4x ACOG Optical Scope (Sculpted Tube + Fiber Strip + Ultra-Clear Optical Lens)
        const acogGrp = new THREE.Group();
        addBox(acogGrp, 0.032, 0.018, 0.072, MAT.steelDark, 0, railY + 0.010, railZ);
        addCyl(acogGrp, 0.017, 0.017, 0.145, 16, MAT.tan, 0, railY + 0.034, railZ);
        addCyl(acogGrp, 0.024, 0.017, 0.045, 16, MAT.steelDark, 0, railY + 0.034, railZ - 0.075);
        addCyl(acogGrp, 0.019, 0.019, 0.002, 14, MAT.opticGlass, 0, railY + 0.034, railZ + 0.074);
        addBox(acogGrp, 0.005, 0.005, 0.068, MAT.redDot, 0, railY + 0.054, railZ - 0.01);
        acogGrp.visible = false; root.add(acogGrp); attachments3D.acog4x = acogGrp;

        // 4B) 8x Tactical Rifle Scope
        const s8Grp = new THREE.Group();
        addOptic(s8Grp, 'sniper', railY, railZ);
        s8Grp.visible = false; root.add(s8Grp); attachments3D.scope8x = s8Grp;

        // 4C) 16x Ultra-Precision Long-Range Sniper Scope (Extended Sunshade + Oversized Turrets!)
        const s16Grp = new THREE.Group();
        addBox(s16Grp, 0.026, 0.028, 0.022, MAT.steelDark, 0, railY + 0.015, railZ + 0.065);
        addBox(s16Grp, 0.026, 0.028, 0.022, MAT.steelDark, 0, railY + 0.015, railZ - 0.065);
        addCyl(s16Grp, 0.019, 0.019, 0.34, 18, MAT.steelDark, 0, railY + 0.042, railZ - 0.03);
        addCyl(s16Grp, 0.033, 0.020, 0.11, 18, MAT.gunmetal,  0, railY + 0.042, railZ - 0.22);
        addCyl(s16Grp, 0.024, 0.019, 0.055, 18, MAT.gunmetal, 0, railY + 0.042, railZ + 0.14);
        addCyl(s16Grp, 0.022, 0.022, 0.002, 16, MAT.opticGlass, 0, railY + 0.042, railZ + 0.168);
        addCyl(s16Grp, 0.012, 0.012, 0.026, 12, MAT.gold,     0, railY + 0.066, railZ, 0, 0, 0);
        addCyl(s16Grp, 0.011, 0.011, 0.026, 12, MAT.gold,     0.024, railY + 0.042, railZ, 0, 0, Math.PI / 2);
        s16Grp.visible = false; root.add(s16Grp); attachments3D.scope16x = s16Grp;

        // 5) Tactical Vertical Foregrip
        const vgGrp = new THREE.Group();
        addBox(vgGrp, 0.028, 0.012, 0.042, MAT.steelDark, 0, underY, underZ);
        addCyl(vgGrp, 0.014, 0.015, 0.105, 12, MAT.gripRub, 0, underY - 0.056, underZ, 0, 0, 0);
        for (let r = 0; r < 4; r++) addCyl(vgGrp, 0.016, 0.016, 0.006, 12, MAT.carbon, 0, underY - 0.025 - r * 0.020, underZ, 0, 0, 0);
        vgGrp.visible = false; root.add(vgGrp); attachments3D.vgrip = vgGrp;

        // 5B) Angled Tactical Foregrip (AFG)
        const agGrp = new THREE.Group();
        addBox(agGrp, 0.032, 0.014, 0.115, MAT.steelDark, 0, underY - 0.004, underZ);
        addBox(agGrp, 0.030, 0.032, 0.088, MAT.gripRub,   0, underY - 0.024, underZ + 0.006, -0.34, 0, 0);
        agGrp.visible = false; root.add(agGrp); attachments3D.agrip = agGrp;

        // 5C) Folding Tactical Bipod
        const bpGrp = new THREE.Group();
        addBox(bpGrp, 0.042, 0.018, 0.042, MAT.steelDark, 0, underY - 0.008, underZ - 0.04);
        [-0.038, 0.038].forEach(bx => {
          addCyl(bpGrp, 0.007, 0.007, 0.18, 8, MAT.gunmetal, bx, underY - 0.022, underZ - 0.12);
          addCyl(bpGrp, 0.011, 0.011, 0.022, 8, MAT.gripRub, bx, underY - 0.022, underZ - 0.21);
        });
        bpGrp.visible = false; root.add(bpGrp); attachments3D.bipod = bpGrp;

        // 6) Live 3D Green Tactical Laser Sight Module + Projected Laser Beam!
        const lasGrp = new THREE.Group();
        addBox(lasGrp, 0.022, 0.022, 0.068, MAT.tan, 0.032, underY + 0.026, underZ);
        addCyl(lasGrp, 0.005, 0.005, 0.012, 8, MAT.laserGrn, 0.032, underY + 0.026, underZ - 0.036);
        const beamGeo = new THREE.CylinderGeometry(0.0018, 0.0018, 36, 6);
        beamGeo.rotateX(Math.PI / 2);
        beamGeo.translate(0, 0, -18);
        const beamMat = new THREE.MeshBasicMaterial({ color: 0x00ff66, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
        const beamMesh = new THREE.Mesh(beamGeo, beamMat);
        beamMesh.position.set(0.032, underY + 0.026, underZ - 0.04);
        lasGrp.add(beamMesh);
        lasGrp.visible = false; root.add(lasGrp); attachments3D.laser = lasGrp;

        // 6B) Tactical Collapsible Stock & 6C) Precision Heavy Sniper Stock
        const stockZ = meta.id === 0 ? 0.16 : 0.26;
        const tsGrp = new THREE.Group();
        addCyl(tsGrp, 0.014, 0.014, 0.16, 10, MAT.steelDark, 0, 0.036, stockZ);
        addBox(tsGrp, 0.040, 0.11, 0.09, MAT.carbon, 0, 0.01, stockZ + 0.09);
        addBox(tsGrp, 0.042, 0.115, 0.016, MAT.gripRub, 0, 0.01, stockZ + 0.14);
        tsGrp.visible = false; root.add(tsGrp); attachments3D.tacstock = tsGrp;

        const hsGrp = new THREE.Group();
        addBox(hsGrp, 0.046, 0.125, 0.18, MAT.tan, 0, 0.012, stockZ + 0.07);
        addBox(hsGrp, 0.036, 0.032, 0.11, MAT.gripRub, 0, 0.082, stockZ + 0.05);
        addBox(hsGrp, 0.048, 0.132, 0.022, MAT.steelDark, 0, 0.012, stockZ + 0.165);
        hsGrp.visible = false; root.add(hsGrp); attachments3D.heavystock = hsGrp;

        // 7) Extended Magazine, 8) Quick-Draw Coupled Mag & 9) 60-Round Drum Mag (Dedicated mount so visible on GLB too!)
        const magAttachGrp = new THREE.Group();
        const magPosMap = [
          [0, -0.062,  0.006], // w0 pistol grip bottom
          [0, -0.065, -0.155], // w1 AR magwell
          [0, -0.035, -0.060], // w2 shotgun underside
          [0, -0.068, -0.140], // w3 sniper magwell
          [0, -0.055, -0.140]  // w4 rpg underside
        ];
        const mp = magPosMap[meta.id] || magPosMap[1];
        magAttachGrp.position.set(mp[0], mp[1], mp[2]);
        root.add(magAttachGrp);

        const extGrp = new THREE.Group();
        addBox(extGrp, 0.032, 0.095, 0.052, MAT.steelDark, 0, -0.055, 0.008, 0.16, 0, 0);
        addBox(extGrp, 0.036, 0.014, 0.058, MAT.brass,     0, -0.105, 0.016, 0.16, 0, 0);
        extGrp.visible = false; magAttachGrp.add(extGrp); attachments3D.extmag = extGrp;

        const qkGrp = new THREE.Group();
        addBox(qkGrp, 0.038, 0.018, 0.058, MAT.tan, 0, -0.048, 0.008, 0.16, 0, 0);
        const pullLoop = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0048, 6, 14), MAT.shellRed);
        pullLoop.rotation.y = Math.PI / 2; pullLoop.position.set(0, -0.076, 0.012);
        qkGrp.add(pullLoop);
        qkGrp.visible = false; magAttachGrp.add(qkGrp); attachments3D.quickmag = qkGrp;

        const drGrp = new THREE.Group();
        addCyl(drGrp, 0.074, 0.074, 0.054, 18, MAT.steelDark, 0, -0.055, 0.0);
        addCyl(drGrp, 0.048, 0.048, 0.058, 14, MAT.gunmetal,  0, -0.055, 0.0);
        drGrp.visible = false; magAttachGrp.add(drGrp); attachments3D.drum = drGrp;
      }

      if (!includeHands) return { group: root, meta, procMeshes, glbMount, attachments3D, defaultOptic, anim };

      // Multi-Layered 3D Starburst Muzzle Flash (Bright White-Gold Core + Crossed Radial Petals!)
      const flashCoreMat = new THREE.MeshBasicMaterial({
        color: 0xfff8dc, transparent: true, opacity: 0.96,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const flashPetalMat = new THREE.MeshBasicMaterial({
        color: meta.muzzleColor, transparent: true, opacity: 0.84,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const flashGrp = new THREE.Group();
      flashGrp.position.copy(muzzlePos);
      // Volumetric Procedural Multi-Plane Muzzle Flash Sprite (replaces geometric cones/spheres!)
      const vfxSpr = (window.ApexFX && window.ApexFX.createTacticalVFXSprites) ? window.ApexFX.createTacticalVFXSprites() : null;
      const mfMat = new THREE.MeshBasicMaterial({
        map: vfxSpr ? vfxSpr.muzzleFlashTex : null,
        color: meta.muzzleColor || 0xffcc70,
        transparent: true, opacity: 0.96,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const mfFront = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mfMat);
      mfFront.position.z = -0.06;
      const mfCrossA = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.24), mfMat);
      mfCrossA.rotation.y = Math.PI * 0.5; mfCrossA.position.z = -0.14;
      const mfCrossB = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.24), mfMat);
      mfCrossB.rotation.y = Math.PI * 0.5; mfCrossB.rotation.x = Math.PI * 0.5; mfCrossB.position.z = -0.14;
      flashGrp.add(mfFront, mfCrossA, mfCrossB);
      flashGrp.visible = false;
      root.add(flashGrp);

      root.traverse(obj => {
        if (obj.isMesh) { obj.frustumCulled = false; obj.renderOrder = 10; }
      });

      return { group: root, meta, muzzlePos, ejectPos, flashGrp, anim, attachments3D, defaultOptic, procMeshes, glbMount };
    }

    // Single source of truth for rail height & exact zeroed optic ADS alignment!
    function getOpticRailY(weaponId) {
      if (weaponId === 0) return 0.068;
      if (weaponId === 3) return 0.098;
      if (weaponId === 4) return 0.106;
      return 0.084;
    }

    function getOpticAdsConfig(meta, attState) {
      const opticId = (attState && attState.optic) || null;
      const railY = getOpticRailY(meta.id);
      if (opticId === 'reddot') {
        // TRUE 3D PBR Trijicon RMR Sight Picture — Look directly through the 3D machined optic & 3D 2-MOA dot! (ZERO 2D sticker!)
        const dotY = railY + 0.028;
        const z = meta.id === 0 ? -0.24 : (meta.id === 3 ? -0.20 : -0.22);
        return { adsOffset: { x: 0.0, y: -dotY, z }, aimY: dotY, hasScopeOverlay: false, opticMode: 'reddot', hideViewmodel: false, scopeLabel: '' };
      }
      if (opticId === 'holo') {
        // TRUE 3D PBR EOTech EXPS3 Sight Picture — Look directly through the 3D armored hood & 3D 65-MOA ring! (ZERO 2D sticker!)
        const dotY = railY + 0.032;
        const z = meta.id === 0 ? -0.24 : (meta.id === 3 ? -0.20 : -0.22);
        return { adsOffset: { x: 0.0, y: -dotY, z }, aimY: dotY, hasScopeOverlay: false, opticMode: 'holo', hideViewmodel: false, scopeLabel: '' };
      }
      if (opticId === 'acog4x') {
        const axisY = railY + 0.034;
        return { adsOffset: { x: 0.0, y: -axisY, z: -0.22 }, aimY: axisY, hasScopeOverlay: true, opticMode: 'acog4x', hideViewmodel: true, scopeLabel: '4× ACOG TA31' };
      }
      if (opticId === 'scope8x') {
        const axisY = railY + 0.039;
        return { adsOffset: { x: 0.0, y: -axisY, z: -0.22 }, aimY: axisY, hasScopeOverlay: true, opticMode: 'scope8x', hideViewmodel: true, scopeLabel: '8× TACTICAL' };
      }
      if (opticId === 'scope16x') {
        const axisY = railY + 0.042;
        return { adsOffset: { x: 0.0, y: -axisY, z: -0.20 }, aimY: axisY, hasScopeOverlay: true, opticMode: 'scope16x', hideViewmodel: true, scopeLabel: '16× HORUS' };
      }
      // Bare weapon (NO optic attached): ALL 5 weapons use clean bare iron sights — ZERO default scopes!
      return {
        adsOffset: { x: meta.adsOffset.x, y: meta.adsOffset.y, z: meta.adsOffset.z },
        aimY: -meta.adsOffset.y,
        hasScopeOverlay: false, opticMode: 'iron', hideViewmodel: false, scopeLabel: ''
      };
    }

    function applyAttachmentsToModel(vm, attState) {
      if (!vm || !vm.attachments3D) return;
      vm._lastAttState = attState || {};
      const activeIds = new Set(Object.values(attState || {}).filter(Boolean));
      Object.keys(vm.attachments3D).forEach(k => {
        vm.attachments3D[k].visible = activeIds.has(k);
      });
      // Hide built-in optic (procedural + CC0 GLB iron sights / default sniper scope) whenever an external optic is mounted!
      const hasCustomOptic = !!(attState && attState.optic);
      if (vm.defaultOptic) vm.defaultOptic.visible = !hasCustomOptic;
      if (vm.anim && vm.anim.slideOptic) vm.anim.slideOptic.visible = !hasCustomOptic;
      if (vm.glbOpticHideNodes && vm.glbOpticHideNodes.length) {
        vm.glbOpticHideNodes.forEach(n => { n.visible = !hasCustomOptic; });
      }
    }

    const modelCache = new Map();
    const pickupRegistry = []; // { id, procMeshes, glbMount, mounted }

    function tryMountWeaponGLB(vm, isPickup = false) {
      if (!vm || !vm.glbMount || vm.glbMounted) return false;
      const A3D = window.ApexAssets3D;
      const key = `w${vm.meta.id}`;
      if (!A3D || !A3D.has(key)) return false;
      const spec = A3D.MANIFEST[key];
      const model = A3D.cloneNormalized(key, {
        targetLen: isPickup ? (spec.dropLen || 0.9) : (spec.vmLen || 0.78),
        rotY: spec.rotY,
        offset: isPickup ? [0, 0, 0] : spec.vmOff
      });
      if (!model) return false;
      if (!isPickup) {
        model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.renderOrder = 10; } });
      }
      vm.glbMount.add(model);
      vm.glbOpticHideNodes = model.userData.opticHideNodes || [];
      (vm.procMeshes || []).forEach(m => { m.visible = false; });
      vm.glbMounted = true;
      if (vm._lastAttState) applyAttachmentsToModel(vm, vm._lastAttState);
      return true;
    }

    function getWeaponModel(id) {
      const safeId = ((id % WEAPON_CATALOG.length) + WEAPON_CATALOG.length) % WEAPON_CATALOG.length;
      if (!modelCache.has(safeId)) {
        const vm = buildWeaponModel(WEAPON_CATALOG[safeId], true);
        tryMountWeaponGLB(vm, false);
        modelCache.set(safeId, vm);
      }
      return modelCache.get(safeId);
    }

    function createPickupMesh(id) {
      const safeId = ((id % WEAPON_CATALOG.length) + WEAPON_CATALOG.length) % WEAPON_CATALOG.length;
      const built = buildWeaponModel(WEAPON_CATALOG[safeId], false);
      if (!tryMountWeaponGLB(built, true)) {
        pickupRegistry.push(built);
      }
      return built.group;
    }

    const previewCache = {};
    const shopPreviewCache = {};

    // Standalone High-Craft 3D Studio Product Models for ALL Parts, Ammo, Utilities & Gear!
    function buildShopItem3D(key) {
      const g = new THREE.Group();
      if (key === 'p_suppressor') {
        addCyl(g, 0.032, 0.032, 0.34, 20, MAT.steelDark, 0, 0, 0, 0, 0, Math.PI / 2);
        for (let b = 0; b < 5; b++) addCyl(g, 0.0345, 0.0345, 0.011, 20, MAT.gunmetal, -0.11 + b * 0.055, 0, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.025, 0.025, 0.035, 16, MAT.steelBrsh, -0.18, 0, 0, 0, 0, Math.PI / 2);
      } else if (key === 'p_compensator') {
        addBox(g, 0.17, 0.075, 0.068, MAT.steelBrsh, 0, 0, 0);
        for (let i = 0; i < 3; i++) addBox(g, 0.022, 0.082, 0.024, MAT.steelDark, -0.04 + i * 0.042, 0, 0);
        addCyl(g, 0.028, 0.028, 0.04, 14, MAT.gunmetal, -0.10, 0, 0, 0, 0, Math.PI / 2);
      } else if (key === 'p_flashhider') {
        addCyl(g, 0.026, 0.028, 0.075, 16, MAT.steelDark, -0.055, 0, 0, 0, 0, Math.PI / 2);
        for (let p = 0; p < 3; p++) {
          const a = (p / 3) * Math.PI * 2;
          addBox(g, 0.10, 0.012, 0.012, MAT.steelBrsh, 0.03, Math.cos(a) * 0.022, Math.sin(a) * 0.022);
        }
      } else if (key === 'p_muzzlebrake') {
        addBox(g, 0.21, 0.088, 0.092, MAT.gunmetal, 0, 0, 0);
        addBox(g, 0.034, 0.095, 0.098, MAT.steelDark, -0.045, 0, 0);
        addBox(g, 0.034, 0.095, 0.098, MAT.steelDark,  0.045, 0, 0);
        addCyl(g, 0.028, 0.028, 0.04, 14, MAT.steelBrsh, -0.12, 0, 0, 0, 0, Math.PI / 2);
      } else if (key === 'p_reddot') {
        addBox(g, 0.14, 0.028, 0.085, MAT.steelDark, 0, -0.048, 0);
        addBox(g, 0.028, 0.095, 0.014, MAT.gunmetal, -0.02, 0.012, -0.042);
        addBox(g, 0.028, 0.095, 0.014, MAT.gunmetal, -0.02, 0.012,  0.042);
        addBox(g, 0.028, 0.014, 0.098, MAT.gunmetal, -0.02, 0.058,  0);
        addBox(g, 0.006, 0.075, 0.072, MAT.lensBlue, -0.02, 0.012,  0);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), MAT.redDot);
        dot.position.set(-0.015, 0.012, 0); g.add(dot);
      } else if (key === 'p_holo') {
        addBox(g, 0.17, 0.034, 0.096, MAT.steelDark, 0, -0.055, 0);
        addBox(g, 0.12, 0.105, 0.016, MAT.tan, 0, 0.012, -0.046);
        addBox(g, 0.12, 0.105, 0.016, MAT.tan, 0, 0.012,  0.046);
        addBox(g, 0.12, 0.016, 0.108, MAT.tan, 0, 0.062,  0);
        addBox(g, 0.006, 0.076, 0.076, MAT.lensBlue, 0, 0.012, 0);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), MAT.redDot);
        dot.position.set(0.006, 0.012, 0); g.add(dot);
      } else if (key === 'p_acog4x') {
        addBox(g, 0.13, 0.036, 0.052, MAT.steelDark, 0, -0.048, 0);
        addCyl(g, 0.034, 0.034, 0.22, 18, MAT.tan, -0.01, 0.012, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.048, 0.035, 0.085, 18, MAT.steelDark, 0.11, 0.012, 0, 0, 0, Math.PI / 2);
        addBox(g, 0.11, 0.012, 0.012, MAT.redDot, 0.01, 0.052, 0);
      } else if (key === 'p_scope8x') {
        addBox(g, 0.04, 0.048, 0.042, MAT.steelDark, -0.06, -0.038, 0);
        addBox(g, 0.04, 0.048, 0.042, MAT.steelDark,  0.06, -0.038, 0);
        addCyl(g, 0.028, 0.028, 0.29, 18, MAT.steelDark, 0, 0.01, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.044, 0.030, 0.095, 18, MAT.gunmetal, 0.145, 0.01, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.036, 0.030, 0.065, 18, MAT.gunmetal, -0.14, 0.01, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.018, 0.018, 0.034, 12, MAT.steelBrsh, 0, 0.045, 0, 0, 0, 0);
      } else if (key === 'p_scope16x') {
        addBox(g, 0.042, 0.052, 0.045, MAT.steelDark, -0.08, -0.04, 0);
        addBox(g, 0.042, 0.052, 0.045, MAT.steelDark,  0.08, -0.04, 0);
        addCyl(g, 0.030, 0.030, 0.36, 18, MAT.steelDark, -0.01, 0.012, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.054, 0.032, 0.13, 18, MAT.gunmetal,  0.19, 0.012, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.038, 0.030, 0.075, 18, MAT.gunmetal, -0.19, 0.012, 0, 0, 0, Math.PI / 2);
        addCyl(g, 0.022, 0.022, 0.042, 12, MAT.gold, 0, 0.054, 0, 0, 0, 0);
        addCyl(g, 0.020, 0.020, 0.042, 12, MAT.gold, 0, 0.012, 0.038, Math.PI / 2, 0, 0);
      } else if (key === 'p_vgrip') {
        addBox(g, 0.085, 0.026, 0.058, MAT.steelDark, 0, 0.072, 0);
        addCyl(g, 0.028, 0.031, 0.18, 14, MAT.gripRub, 0, -0.025, 0, 0, 0, 0);
        for (let r = 0; r < 4; r++) addCyl(g, 0.032, 0.032, 0.012, 14, MAT.carbon, 0, 0.03 - r * 0.038, 0, 0, 0, 0);
      } else if (key === 'p_agrip') {
        addBox(g, 0.21, 0.026, 0.058, MAT.steelDark, 0, 0.032, 0);
        addBox(g, 0.15, 0.058, 0.054, MAT.gripRub, 0.01, -0.016, 0, 0, 0, -0.34);
        addBox(g, 0.035, 0.042, 0.056, MAT.carbon, -0.085, 0.005, 0);
      } else if (key === 'p_laser') {
        addBox(g, 0.17, 0.054, 0.092, MAT.tan, 0, 0, 0);
        addCyl(g, 0.016, 0.016, 0.035, 12, MAT.laserGrn, 0.095, 0.008, 0.022, 0, 0, Math.PI / 2);
        addCyl(g, 0.016, 0.016, 0.035, 12, MAT.steelDark, 0.095, 0.008, -0.022, 0, 0, Math.PI / 2);
        addBox(g, 0.055, 0.014, 0.055, MAT.steelDark, -0.02, 0.032, 0);
      } else if (key === 'p_bipod') {
        addBox(g, 0.07, 0.035, 0.068, MAT.steelDark, 0, 0.068, 0);
        addCyl(g, 0.013, 0.013, 0.21, 10, MAT.gunmetal, 0, -0.035, -0.055, -0.45, 0, 0);
        addCyl(g, 0.013, 0.013, 0.21, 10, MAT.gunmetal, 0, -0.035,  0.055,  0.45, 0, 0);
        addCyl(g, 0.022, 0.022, 0.026, 10, MAT.gripRub, 0, -0.125, -0.10, 0, 0, 0);
        addCyl(g, 0.022, 0.022, 0.026, 10, MAT.gripRub, 0, -0.125,  0.10, 0, 0, 0);
      } else if (key === 'p_tacstock') {
        addCyl(g, 0.026, 0.026, 0.22, 14, MAT.steelDark, -0.04, 0.036, 0, 0, 0, Math.PI / 2);
        addBox(g, 0.16, 0.14, 0.056, MAT.carbon, 0.05, -0.01, 0);
        addBox(g, 0.026, 0.15, 0.060, MAT.gripRub, 0.135, -0.01, 0);
      } else if (key === 'p_heavystock') {
        addBox(g, 0.24, 0.145, 0.064, MAT.tan, 0, -0.01, 0);
        addBox(g, 0.14, 0.042, 0.052, MAT.gripRub, -0.02, 0.078, 0);
        addBox(g, 0.032, 0.155, 0.068, MAT.steelDark, 0.125, -0.01, 0);
      } else if (key === 'p_extmag') {
        addBox(g, 0.075, 0.24, 0.046, MAT.tan, 0, 0, 0, 0, 0, -0.14);
        addBox(g, 0.086, 0.026, 0.054, MAT.steelDark, 0.018, -0.12, 0, 0, 0, -0.14);
        addBox(g, 0.022, 0.095, 0.050, MAT.brass, -0.005, 0.01, 0, 0, 0, -0.14);
      } else if (key === 'p_quickmag') {
        addBox(g, 0.068, 0.20, 0.040, MAT.steelDark, 0, 0, -0.03, 0, 0, -0.12);
        addBox(g, 0.068, 0.20, 0.040, MAT.gunmetal,  0, 0,  0.03, 0, 0, -0.12);
        addBox(g, 0.082, 0.034, 0.115, MAT.tan, 0, 0.01, 0);
        const lp = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 16), MAT.shellRed);
        lp.position.set(0.015, -0.118, 0); g.add(lp);
      } else if (key === 'p_drum') {
        addCyl(g, 0.115, 0.115, 0.078, 22, MAT.steelDark, 0, -0.03, 0, Math.PI / 2, 0, 0);
        addCyl(g, 0.072, 0.072, 0.086, 18, MAT.gunmetal,  0, -0.03, 0, Math.PI / 2, 0, 0);
        addBox(g, 0.062, 0.095, 0.042, MAT.steelDark, 0, 0.095, 0);
      } else if (key === 'a_light') {
        addBox(g, 0.16, 0.11, 0.10, MAT.olive, -0.03, -0.01, -0.02);
        addBox(g, 0.165, 0.022, 0.105, MAT.brass, -0.03, 0.03, -0.02);
        for (let i = 0; i < 5; i++) {
          const bx = -0.05 + i * 0.034;
          addCyl(g, 0.012, 0.012, 0.095, 10, MAT.brass, bx, -0.01, 0.065, 0, 0, 0);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.036, 10), MAT.gold);
          tip.position.set(bx, 0.056, 0.065); g.add(tip);
        }
      } else if (key === 'a_shell') {
        addBox(g, 0.16, 0.10, 0.10, MAT.shellRed, -0.03, -0.01, -0.02);
        for (let i = 0; i < 4; i++) {
          const bx = -0.04 + i * 0.044;
          addCyl(g, 0.017, 0.017, 0.088, 12, MAT.shellRed, bx, 0.005, 0.062, 0, 0, 0);
          addCyl(g, 0.0185, 0.0185, 0.026, 12, MAT.brass, bx, -0.048, 0.062, 0, 0, 0);
        }
      } else if (key === 'a_heavy') {
        addBox(g, 0.18, 0.12, 0.10, MAT.olive, -0.03, -0.01, -0.02);
        addBox(g, 0.19, 0.024, 0.108, MAT.steelDark, -0.03, 0.055, -0.02);
        for (let i = 0; i < 3; i++) {
          const bx = -0.03 + i * 0.052;
          addCyl(g, 0.016, 0.018, 0.135, 12, MAT.brass, bx, 0.0, 0.068, 0, 0, 0);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 12), MAT.gold);
          tip.position.set(bx, 0.095, 0.068); g.add(tip);
        }
      } else if (key === 'u_frag') {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), MAT.olive);
        body.scale.set(0.95, 1.08, 0.95); g.add(body);
        addCyl(g, 0.026, 0.032, 0.045, 12, MAT.steelDark, 0, 0.115, 0, 0, 0, 0);
        addBox(g, 0.022, 0.11, 0.014, MAT.steelBrsh, 0.055, 0.065, 0, 0, 0, -0.35);
        const pin = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 8, 16), MAT.chrome);
        pin.position.set(-0.045, 0.122, 0); g.add(pin);
      } else if (key === 'u_recon') {
        addCyl(g, 0.072, 0.082, 0.14, 18, MAT.olive, 0, -0.01, 0, 0, 0, 0);
        addCyl(g, 0.078, 0.078, 0.018, 18, MAT.brass, 0, 0.015, 0, 0, 0, 0);
        addCyl(g, 0.078, 0.078, 0.014, 18, MAT.steelDark, 0, -0.032, 0, 0, 0, 0);
        addCyl(g, 0.008, 0.010, 0.095, 8, MAT.steelBrsh, 0, 0.10, 0, 0, 0, 0);
      } else if (key === 'g_medkit') {
        addBox(g, 0.20, 0.15, 0.085, MAT.tan, 0, 0, 0);
        addBox(g, 0.18, 0.022, 0.09, MAT.steelDark, 0, 0.082, 0);
        addBox(g, 0.078, 0.024, 0.012, MAT.shellRed, 0, 0, 0.046);
        addBox(g, 0.024, 0.078, 0.012, MAT.shellRed, 0, 0, 0.046);
      } else if (key === 'g_armor') {
        addBox(g, 0.18, 0.21, 0.042, MAT.steelDark, 0, 0, 0);
        addBox(g, 0.14, 0.15, 0.052, MAT.carbon, 0, -0.01, 0);
        addBox(g, 0.042, 0.055, 0.048, MAT.steelDark, -0.065, 0.125, 0);
        addBox(g, 0.042, 0.055, 0.048, MAT.steelDark,  0.065, 0.125, 0);
        addBox(g, 0.12, 0.025, 0.058, MAT.tan, 0, 0.04, 0);
      }
      return g;
    }

    // True RGBA Alpha-Transparent Heavy-Metal Industrial Studio Renderer (ZERO Neon, ZERO Main-Canvas Flicker!)
    const STUDIO_W = 520, STUDIO_H = 300;
    const ACES_LUT = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i / 255) * 1.22;
      const mapped = Math.max(0, Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)));
      ACES_LUT[i] = Math.round(Math.pow(mapped, 1 / 2.2) * 255);
    }

    let studioCtx = null;
    const previewListeners = new Set();
    let previewNotifyTimer = null;

    function notifyPreviewListeners() {
      if (previewNotifyTimer) return;
      previewNotifyTimer = setTimeout(() => {
        previewNotifyTimer = null;
        previewListeners.forEach(fn => { try { fn(); } catch (e) {} });
      }, 60);
    }

    function ensureStudioRig(mainRenderer) {
      if (studioCtx && studioCtx.renderer === mainRenderer) return studioCtx;
      if (!mainRenderer || typeof document === 'undefined' || typeof THREE.WebGLRenderTarget !== 'function') return null;

      const pScene = new THREE.Scene();
      pScene.background = null; // 100% TRUE TRANSPARENT ALPHA so v28.0 steel pegboard shines through!
      const pCam = new THREE.PerspectiveCamera(30, STUDIO_W / STUDIO_H, 0.02, 20);

      // Neutral Military Bunker Lighting: Crisp Overhead Tungsten + Brushed Steel Rim + Warm Amber Fill (ZERO Neon!)
      const keyL   = new THREE.DirectionalLight(0xfff4e2, 2.85); keyL.position.set(2.2, 3.2, 2.8);
      const rimL   = new THREE.DirectionalLight(0xd8dde4, 2.15); rimL.position.set(-2.6, 2.0, -2.2);
      const amberL = new THREE.DirectionalLight(0xe0a100, 0.95); amberL.position.set(1.4, -1.2, 2.2);
      const ambL   = new THREE.HemisphereLight(0xebe8e0, 0x262a30, 1.55);
      pScene.add(keyL, rimL, amberL, ambL);

      const rt = new THREE.WebGLRenderTarget(STUDIO_W, STUDIO_H, {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: true, stencilBuffer: false
      });
      const pixels = new Uint8Array(STUDIO_W * STUDIO_H * 4);
      const c2d = document.createElement('canvas'); c2d.width = STUDIO_W; c2d.height = STUDIO_H;
      const ctx2d = c2d.getContext('2d');
      const imgData = ctx2d ? ctx2d.createImageData(STUDIO_W, STUDIO_H) : null;

      studioCtx = { renderer: mainRenderer, pScene, pCam, rt, pixels, c2d, ctx2d, imgData };
      return studioCtx;
    }

    function captureStudioModel(rig, obj, camPos, lookAt = [0, 0, 0]) {
      const { renderer: r, pScene, pCam, rt, pixels, c2d, ctx2d, imgData } = rig;
      if (!ctx2d || !imgData) return '';

      const prevRT = r.getRenderTarget();
      const prevAutoClear = r.autoClear;
      const prevClearCol = new THREE.Color();
      r.getClearColor(prevClearCol);
      const prevClearAlpha = r.getClearAlpha();

      pScene.add(obj);
      pCam.position.set(camPos[0], camPos[1], camPos[2]);
      pCam.lookAt(lookAt[0], lookAt[1], lookAt[2]);

      r.setRenderTarget(rt);
      r.autoClear = true;
      r.setClearColor(0x000000, 0);
      r.clear(true, true, true);
      r.render(pScene, pCam);
      r.readRenderTargetPixels(rt, 0, 0, STUDIO_W, STUDIO_H, pixels);
      pScene.remove(obj);

      r.setRenderTarget(prevRT);
      r.setClearColor(prevClearCol, prevClearAlpha);
      r.autoClear = prevAutoClear;

      // Flip Y & apply ACES-Filmic sRGB LUT to RGB while keeping crystal-clear Alpha channel!
      const dst = imgData.data;
      const rowBytes = STUDIO_W * 4;
      for (let y = 0; y < STUDIO_H; y++) {
        const srcOff = (STUDIO_H - 1 - y) * rowBytes;
        const dstOff = y * rowBytes;
        for (let x = 0; x < rowBytes; x += 4) {
          const a = pixels[srcOff + x + 3];
          if (a === 0) {
            dst[dstOff + x] = 0; dst[dstOff + x + 1] = 0; dst[dstOff + x + 2] = 0; dst[dstOff + x + 3] = 0;
          } else {
            dst[dstOff + x]     = ACES_LUT[pixels[srcOff + x]];
            dst[dstOff + x + 1] = ACES_LUT[pixels[srcOff + x + 1]];
            dst[dstOff + x + 2] = ACES_LUT[pixels[srcOff + x + 2]];
            dst[dstOff + x + 3] = a;
          }
        }
      }
      ctx2d.putImageData(imgData, 0, 0);
      return c2d.toDataURL('image/png');
    }

    function renderSingleShopKey(mainRenderer, key) {
      const rig = ensureStudioRig(mainRenderer);
      if (!rig) return '';
      const A3D = window.ApexAssets3D;

      // Dedicated flat side-profile render (Stock LEFT, Muzzle RIGHT) for Interactive Gunsmith Workbench!
      if (key.startsWith('side_w')) {
        const wKey = key.slice(5); // 'w0'..'w4'
        const id = Number(wKey.slice(1));
        if (A3D && A3D.has(wKey)) {
          const spec = A3D.MANIFEST[wKey];
          const glb = A3D.cloneNormalized(wKey, {
            targetLen: id === 0 ? 0.44 : 0.78,
            rotY: spec.sideRotY !== undefined ? spec.sideRotY : -Math.PI * 0.5 // -Z muzzle -> +X (RIGHT), +Z stock -> -X (LEFT)
          });
          if (glb) {
            const dist = id === 0 ? 0.72 : 1.06;
            const url = captureStudioModel(rig, glb, [0, 0.01, dist], [0, 0, 0]);
            if (url) { shopPreviewCache[key] = url; return url; }
          }
        }
        // Fallback procedural dead-flat side profile (muzzle -Z rotated -PI/2 -> +X RIGHT!)
        const grp = buildWeaponModel(WEAPON_CATALOG[id], false).group;
        grp.rotation.y = -Math.PI * 0.5;
        const pViews = [
          { cam: [0.02, 0.01, 0.46], look: [0.02, 0.0, 0] },
          { cam: [0.16, 0.02, 1.12], look: [0.16, 0.01, 0] },
          { cam: [0.18, 0.02, 1.14], look: [0.18, 0.01, 0] },
          { cam: [0.24, 0.03, 1.50], look: [0.24, 0.02, 0] },
          { cam: [0.20, 0.03, 1.32], look: [0.20, 0.03, 0] }
        ];
        const pv = pViews[id] || pViews[1];
        const url = captureStudioModel(rig, grp, pv.cam, pv.look);
        if (url) shopPreviewCache[key] = url;
        return url;
      }

      // 1) If real high-detail PBR GLB asset is loaded, photograph THAT in the transparent steel studio!
      if (A3D && A3D.has(key)) {
        const spec = A3D.MANIFEST[key];
        const glb = A3D.cloneNormalized(key, {
          targetLen: spec.shopLen || 0.34,
          rotY: 0
        });
        if (glb) {
          const sr = spec.shopRot || [0.14, -0.44, 0];
          glb.rotation.set(sr[0], sr[1], sr[2]);
          const isWeapon = key.startsWith('w');
          const dist = isWeapon ? (key === 'w0' ? 0.62 : 0.96) : 0.56;
          const url = captureStudioModel(rig, glb, [0, 0.04, dist], [0, 0, 0]);
          if (url) {
            shopPreviewCache[key] = url;
            if (isWeapon) previewCache[Number(key.slice(1))] = url;
            return url;
          }
        }
      }

      // 2) Fallback: photograph procedural model in the same transparent heavy-metal studio!
      if (key.startsWith('w')) {
        const id = Number(key.slice(1));
        const views = [
          { cam: [0.42, 0.08, -0.02], look: [0, 0.01, -0.03] },
          { cam: [1.05, 0.16, -0.14], look: [0, 0.01, -0.18] },
          { cam: [1.08, 0.16, -0.13], look: [0, 0.01, -0.19] },
          { cam: [1.46, 0.20, -0.22], look: [0, 0.02, -0.28] },
          { cam: [1.26, 0.18, -0.18], look: [0, 0.03, -0.22] }
        ];
        const grp = buildWeaponModel(WEAPON_CATALOG[id], false).group;
        grp.rotation.y = 0.24; grp.rotation.z = -0.04;
        const v = views[id] || views[1];
        const url = captureStudioModel(rig, grp, v.cam, v.look);
        if (url) { previewCache[id] = url; shopPreviewCache[key] = url; }
        return url;
      } else {
        const grp = buildShopItem3D(key);
        grp.rotation.y = -0.44; grp.rotation.x = 0.18;
        const dist = (key === 'p_scope16x' || key === 'p_suppressor' || key === 'p_scope8x') ? 0.68 : 0.52;
        const url = captureStudioModel(rig, grp, [0.0, 0.07, dist], [0, 0, 0]);
        if (url) shopPreviewCache[key] = url;
        return url;
      }
    }

    function renderWeaponPreviews(mainRenderer) {
      if (!mainRenderer || typeof document === 'undefined') return previewCache;
      try {
        const allKeys = [
          ...WEAPON_CATALOG.map(w => `w${w.id}`),
          ...WEAPON_CATALOG.map(w => `side_w${w.id}`),
          ...ATTACHMENT_CATALOG.map(a => `p_${a.id}`),
          'u_frag', 'u_recon', 'g_medkit', 'g_armor'
        ];
        allKeys.forEach(k => renderSingleShopKey(mainRenderer, k));
      } catch (e) {}
      return previewCache;
    }

    const dynamicSideCache = new Map();

    // Live 3D Side-Profile Studio Renderer WITH All Currently Equipped 3D Attachments Physically Mounted!
    function renderWeaponSideProfile(wId, attState) {
      const safeId = ((Number(wId) % WEAPON_CATALOG.length) + WEAPON_CATALOG.length) % WEAPON_CATALOG.length;
      const eq = attState || {};
      const A3D = window.ApexAssets3D;
      const glbReady = !!(A3D && A3D.has(`w${safeId}`));
      const sig = `${safeId}|${glbReady ? 1 : 0}|${eq.muzzle || ''}|${eq.optic || ''}|${eq.underbarrel || ''}|${eq.stock || ''}|${eq.mag || ''}`;
      if (dynamicSideCache.has(sig)) return dynamicSideCache.get(sig);

      // If no attachments equipped yet and static bare side_w render exists, return it immediately!
      const hasAnyAtt = !!(eq.muzzle || eq.optic || eq.underbarrel || eq.stock || eq.mag);
      if (!hasAnyAtt && shopPreviewCache[`side_w${safeId}`]) {
        dynamicSideCache.set(sig, shopPreviewCache[`side_w${safeId}`]);
        return shopPreviewCache[`side_w${safeId}`];
      }
      if (!studioCtx) return shopPreviewCache[`side_w${safeId}`] || shopPreviewCache[`w${safeId}`] || '';

      try {
        const built = buildWeaponModel(WEAPON_CATALOG[safeId], false, true);
        if (glbReady) tryMountWeaponGLB(built, false);
        applyAttachmentsToModel(built, eq);
        // Hide the 36m live laser beam inside the studio product photo (keep the 3D laser housing!)
        if (built.attachments3D && built.attachments3D.laser) {
          built.attachments3D.laser.children.forEach(ch => {
            if (ch.isMesh && ch.material && ch.material.blending === THREE.AdditiveBlending) ch.visible = false;
          });
        }

        // Rotate dead-flat side profile (Muzzle -Z -> +X RIGHT, Stock +Z -> -X LEFT) and auto-frame VISIBLE meshes ONLY!
        const holder = new THREE.Group();
        built.group.rotation.y = -Math.PI * 0.5;
        holder.add(built.group);
        holder.updateMatrixWorld(true);

        // Box3.setFromObject includes invisible meshes (like the 36m hidden laser beam!), so expand ONLY over visible meshes!
        const box = new THREE.Box3();
        const tmpBox = new THREE.Box3();
        const isChainVisible = (node) => {
          let cur = node;
          while (cur) {
            if (!cur.visible) return false;
            cur = cur.parent;
          }
          return true;
        };
        holder.traverse(obj => {
          if (!obj.isMesh || !obj.geometry || !isChainVisible(obj)) return;
          if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
          if (!obj.geometry.boundingBox) return;
          tmpBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
          box.union(tmpBox);
        });

        const size = new THREE.Vector3(0.8, 0.25, 0.08);
        const center = new THREE.Vector3();
        if (!box.isEmpty()) {
          box.getSize(size);
          box.getCenter(center);
          built.group.position.sub(center);
        }

        // Compute exact studio camera distance (clamped safely inside pCam near=0.02..far=20!)
        const fovRad = (studioCtx.pCam.fov * Math.PI) / 180;
        const aspect = STUDIO_W / STUDIO_H;
        const distH = (Math.max(0.14, size.y) * 0.64) / Math.tan(fovRad * 0.5);
        const distW = (Math.max(0.28, size.x) * 0.58) / (Math.tan(fovRad * 0.5) * aspect);
        const dist = Math.max(0.42, Math.min(2.2, Math.max(distH, distW)));

        const url = captureStudioModel(studioCtx, holder, [0, 0.005, dist], [0, 0, 0]);
        if (url) {
          dynamicSideCache.set(sig, url);
          return url;
        }
      } catch (e) {}
      return shopPreviewCache[`side_w${safeId}`] || shopPreviewCache[`w${safeId}`] || '';
    }

    let asyncBound = false;
    function bindAsyncAssets(mainRenderer) {
      if (asyncBound || !window.ApexAssets3D) return;
      asyncBound = true;
      window.ApexAssets3D.onAssetReady((key) => {
        // Hot-swap into all cached 1st-person viewmodels & world pickup/3rd-person weapon meshes!
        if (key.startsWith('w')) {
          const wId = Number(key.slice(1));
          if (modelCache.has(wId)) tryMountWeaponGLB(modelCache.get(wId), false);
          pickupRegistry.forEach(p => { if (p.meta && p.meta.id === wId) tryMountWeaponGLB(p, true); });
          dynamicSideCache.clear();
        }
        // Re-render transparent heavy-metal studio preview for this shop item!
        if (mainRenderer && (key.startsWith('w') || key.startsWith('p_') || key.startsWith('u_') || key.startsWith('g_'))) {
          try {
            if (key !== 'p_helmet') {
              renderSingleShopKey(mainRenderer, key);
              if (key.startsWith('w')) renderSingleShopKey(mainRenderer, `side_${key}`);
              notifyPreviewListeners();
            }
          } catch (e) {}
        }
      });
    }

    function onPreviewsUpdated(fn) {
      if (typeof fn === 'function') previewListeners.add(fn);
    }

    return {
      CATEGORIES,
      ATTACHMENT_SLOTS,
      ATTACHMENT_CATALOG,
      AMMO_CATALOG,
      WEAPON_CATALOG,
      COUNT: WEAPON_CATALOG.length,
      getWeaponModel,
      applyAttachmentsToModel,
      getOpticRailY,
      getOpticAdsConfig,
      createPickupMesh,
      renderWeaponPreviews,
      renderWeaponSideProfile,
      bindAsyncAssets,
      onPreviewsUpdated,
      setEnvironmentScale,
      getWeaponPreview: (id) => previewCache[id] || '',
      getShopPreview: (key) => shopPreviewCache[key] || ''
    };
  }

  window.ApexWeaponsHD = {
    createWeaponSystem
  };
})();
