/* =========================================================================
   APEX CIRCUIT 3D — PHOTOREALISTIC SHADER, PBR TEXTURE & HDR POST-FX ENGINE
   Zero-dependency Three.js r128 compatible AAA rendering pipeline
   ========================================================================= */
(() => {
  'use strict';

  // Deterministic fast PRNG for reproducible ultra-detailed procedural maps
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Smooth 2D value noise + fBm for natural organic puddles, terrain, bark, rocks
  function makeNoise2D(seed) {
    const rng = mulberry32(seed);
    const perm = new Uint8Array(512);
    const vals = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      perm[i] = i;
      vals[i] = rng();
    }
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp;
    }
    for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

    function sample(x, y, periodX = 256, periodY = 256) {
      const xi0 = ((Math.floor(x) % periodX) + periodX) % periodX;
      const yi0 = ((Math.floor(y) % periodY) + periodY) % periodY;
      const xi1 = (xi0 + 1) % periodX;
      const yi1 = (yi0 + 1) % periodY;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = xf * xf * (3 - 2 * xf);
      const v = yf * yf * (3 - 2 * yf);
      const h00 = vals[perm[(perm[xi0 & 255] + (yi0 & 255)) & 255]];
      const h10 = vals[perm[(perm[xi1 & 255] + (yi0 & 255)) & 255]];
      const h01 = vals[perm[(perm[xi0 & 255] + (yi1 & 255)) & 255]];
      const h11 = vals[perm[(perm[xi1 & 255] + (yi1 & 255)) & 255]];
      const nx0 = h00 + (h10 - h00) * u;
      const nx1 = h01 + (h11 - h01) * u;
      return nx0 + (nx1 - nx0) * v;
    }

    function fbm(x, y, octaves = 4, periodX = 256, periodY = 256) {
      let sum = 0, amp = 0.5, freq = 1, norm = 0;
      for (let o = 0; o < octaves; o++) {
        sum += sample(x * freq, y * freq, periodX * freq, periodY * freq) * amp;
        norm += amp;
        amp *= 0.5;
        freq *= 2;
      }
      return sum / norm;
    }
    return { sample, fbm };
  }

  // Convert a grayscale Float32Array heightmap into a tileable tangent-space NormalMap CanvasTexture
  function heightToNormalTexture(heightData, w, h, strength = 2.4, repeatX = 1, repeatY = 1, aniso = 8) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const ym = (y - 1 + h) % h;
      const yp = (y + 1) % h;
      for (let x = 0; x < w; x++) {
        const xm = (x - 1 + w) % w;
        const xp = (x + 1) % w;
        const tl = heightData[ym * w + xm];
        const t  = heightData[ym * w + x];
        const tr = heightData[ym * w + xp];
        const l  = heightData[y * w + xm];
        const r  = heightData[y * w + xp];
        const bl = heightData[yp * w + xm];
        const b  = heightData[yp * w + x];
        const br = heightData[yp * w + xp];

        const dx = (tr + 2 * r + br - tl - 2 * l - bl) * strength;
        const dy = (bl + 2 * b + br - tl - 2 * t - tr) * strength;
        let nx = -dx, ny = -dy, nz = 1.0;
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= len; ny /= len; nz /= len;
        const idx = (y * w + x) * 4;
        d[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
        d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = aniso;
    return tex;
  }

  /* =========================================================================
     1. ULTRA-HIGH-CRAFT PBR TEXTURE SUITES
     ========================================================================= */

  // 1A) Automotive Metallic Flake Clearcoat Normal Map (real GT7/GTA6 paint sparkle!)
  function createMetallicFlakeNormalMap() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const rng = mulberry32(918273);
    for (let i = 0; i < size * size; i++) {
      const idx = i * 4;
      // Micro-sparkle metallic flakes tilted slightly in tangent space
      const isFlake = rng() > 0.35;
      const nx = isFlake ? (rng() - 0.5) * 0.34 : (rng() - 0.5) * 0.04;
      const ny = isFlake ? (rng() - 0.5) * 0.34 : (rng() - 0.5) * 0.04;
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
      d[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    return tex;
  }

  // 1B) 2x2 Twill Carbon Fiber Albedo + Normal Map
  function createCarbonPBR() {
    const size = 256;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const hData = new Float32Array(size * size);
    const cell = 16;
    ctx.fillStyle = '#0c0e12';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cx = Math.floor(x / cell);
        const cy = Math.floor(y / cell);
        const lx = (x % cell) / cell;
        const ly = (y % cell) / cell;
        const phase = (cx + cy) % 4;
        const warp = phase < 2;
        const ridge = warp
          ? Math.sin(lx * Math.PI) * (0.6 + 0.4 * Math.sin(ly * Math.PI))
          : Math.sin(ly * Math.PI) * (0.6 + 0.4 * Math.sin(lx * Math.PI));
        hData[y * size + x] = ridge;
        const shade = Math.round(14 + ridge * (warp ? 38 : 26));
        ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(10, 10);
    map.encoding = THREE.sRGBEncoding;
    const normalMap = heightToNormalTexture(hData, size, size, 1.8, 10, 10, 8);
    return { map, normalMap };
  }

  // 1C) Perforated Alcantara + Leather Stitch Normal + Albedo
  function createAlcantaraPBR() {
    const size = 256;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const rng = mulberry32(4411);
    const hData = new Float32Array(size * size);
    ctx.fillStyle = '#181a20';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const grain = (rng() - 0.5) * 0.25;
        let h = 0.6 + grain;
        const gx = x % 16, gy = y % 16;
        const d2 = (gx - 8) * (gx - 8) + (gy - 8) * (gy - 8);
        if (d2 < 3.5) h = 0.08;
        hData[y * size + x] = h;
        const v = Math.max(8, Math.min(48, Math.round(h * 38)));
        ctx.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Diamond stitching accent
    ctx.strokeStyle = 'rgba(120, 130, 150, 0.22)';
    ctx.lineWidth = 1.4;
    for (let i = -size; i < size * 2; i += 48) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + size, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + size, 0); ctx.lineTo(i, size); ctx.stroke();
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(4, 4);
    map.encoding = THREE.sRGBEncoding;
    const normalMap = heightToNormalTexture(hData, size, size, 1.6, 4, 4, 4);
    return { map, normalMap };
  }

  // 1D) Tire Tread + Sidewall Performance Texture & Normal Map
  function createTirePBR() {
    const w = 256, h = 256;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const hData = new Float32Array(w * h);
    const rng = mulberry32(7331);
    ctx.fillStyle = '#17191e';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let elev = 0.85 + (rng() - 0.5) * 0.08;
        // 3 deep circumferential rain grooves
        if (Math.abs(x - 84) < 5 || Math.abs(x - 128) < 6 || Math.abs(x - 172) < 5) elev = 0.08;
        // Directional V-sipes
        const chevronL = ((y + Math.floor(x * 0.55)) % 22);
        const chevronR = ((y + Math.floor((w - x) * 0.55)) % 22);
        if ((x < 124 && chevronL < 4) || (x > 132 && chevronR < 4)) elev = Math.min(elev, 0.2);
        hData[y * w + x] = elev;
        const v = Math.round(14 + elev * 20);
        ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1, 8);
    map.encoding = THREE.sRGBEncoding;
    const normalMap = heightToNormalTexture(hData, w, h, 2.8, 1, 8, 8);
    return { map, normalMap };
  }

  // 1E) Cross-Drilled Carbon-Ceramic Brake Rotor PBR
  function createRotorPBR() {
    const size = 256;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const hData = new Float32Array(size * size);
    const cx = 128, cy = 128;
    const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 126);
    grad.addColorStop(0, '#22262e');
    grad.addColorStop(0.32, '#3a404c');
    grad.addColorStop(0.36, '#9ba3b0');
    grad.addColorStop(0.62, '#c5cbd6');
    grad.addColorStop(0.90, '#9fa7b5');
    grad.addColorStop(1.0, '#444a56');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    // Concentric brake pad wear grooves
    ctx.strokeStyle = 'rgba(30,34,42,0.28)';
    for (let r = 48; r < 120; r += 3) {
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - cx, dy = y - cy;
        const r = Math.hypot(dx, dy);
        hData[y * size + x] = (r > 44 && r < 120) ? 0.8 + Math.sin(r * 1.4) * 0.08 : 0.45;
      }
    }
    // Swept cooling slots + drilled ventilation holes
    ctx.strokeStyle = '#151820';
    ctx.lineWidth = 3.2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50);
      ctx.lineTo(cx + Math.cos(a + 0.34) * 116, cy + Math.sin(a + 0.34) * 116);
      ctx.stroke();
      ctx.fillStyle = '#0c0e13';
      for (let d = 56; d <= 108; d += 13) {
        const hx = cx + Math.cos(a + 0.16) * d;
        const hy = cy + Math.sin(a + 0.16) * d;
        ctx.beginPath(); ctx.arc(hx, hy, 2.7, 0, Math.PI * 2); ctx.fill();
        const ix = Math.round(hx), iy = Math.round(hy);
        for (let oy = -3; oy <= 3; oy++) {
          for (let ox = -3; ox <= 3; ox++) {
            const px = ix + ox, py = iy + oy;
            if (px >= 0 && px < size && py >= 0 && py < size && ox * ox + oy * oy <= 9) {
              hData[py * size + px] = 0.05;
            }
          }
        }
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.encoding = THREE.sRGBEncoding;
    const normalMap = heightToNormalTexture(hData, size, size, 2.2, 1, 1, 4);
    return { map, normalMap };
  }

  // 1F) ULTRA-REALISTIC WET-AFTER-RAIN ASPHALT ROAD PBR SUITE (1024x1024 Albedo + Normal + Puddle Roughness)
  function createWetAsphaltSuite(aniso = 12) {
    const W = 1024, H = 1024;
    const albedoC = document.createElement('canvas'); albedoC.width = W; albedoC.height = H;
    const actx = albedoC.getContext('2d');
    const roughC = document.createElement('canvas'); roughC.width = W; roughC.height = H;
    const rctx = roughC.getContext('2d');

    const aImg = actx.createImageData(W, H);
    const rImg = rctx.createImageData(W, H);
    const aD = aImg.data;
    const rD = rImg.data;
    const hData = new Float32Array(W * H);

    const macroNoise = makeNoise2D(102938);
    const puddleNoise = makeNoise2D(556677);
    const rng = mulberry32(884422);

    for (let y = 0; y < H; y++) {
      const vNorm = y / H;
      for (let x = 0; x < W; x++) {
        const uNorm = x / W;
        // Tire-track ruts along left & right lanes
        const laneDist1 = Math.abs(uNorm - 0.28);
        const laneDist2 = Math.abs(uNorm - 0.72);
        const tireWear = Math.exp(-laneDist1 * laneDist1 * 110) + Math.exp(-laneDist2 * laneDist2 * 110);
        const shoulderWear = Math.max(0, 1.0 - Math.min(uNorm, 1.0 - uNorm) * 14);

        const macro = macroNoise.fbm(uNorm * 8, vNorm * 8, 4, 8, 8);
        const micro = (rng() - 0.5) * 0.34;
        const finePebble = (rng() > 0.86 ? 0.24 : 0) - (rng() > 0.86 ? 0.18 : 0);

        // Realistic rain puddles clustered organically in wheel ruts & shoulders
        const pVal = puddleNoise.fbm(uNorm * 5, vNorm * 5, 4, 5, 5) + tireWear * 0.14 + shoulderWear * 0.08;
        const puddleMask = Math.max(0, Math.min(1, (pVal - 0.56) * 5.2));

        // Base asphalt value (wet puddles darken asphalt significantly — physically accurate!)
        let base = 36 + macro * 22 + micro * 18 + finePebble * 22;
        base -= tireWear * 7;
        base *= (1.0 - puddleMask * 0.44);
        base = Math.max(10, Math.min(92, base));

        const idx = (y * W + x) * 4;
        aD[idx]     = Math.round(base * 0.96);
        aD[idx + 1] = Math.round(base * 1.00);
        aD[idx + 2] = Math.round(base * 1.08);
        aD[idx + 3] = 255;

        // Roughness: coarse damp asphalt (~0.76), smooth tire track (~0.46), mirror puddle (~0.05!)
        let rough = 0.78 - tireWear * 0.22 + (macro - 0.5) * 0.14 + micro * 0.12;
        rough = rough * (1.0 - puddleMask) + 0.045 * puddleMask;
        const rv = Math.max(10, Math.min(245, Math.round(rough * 255)));
        rD[idx] = rD[idx + 1] = rD[idx + 2] = rv;
        rD[idx + 3] = 255;

        // Height for normal map: puddles flatten micro-bumps cleanly to mirror surface
        const bump = (macro * 0.35 + (micro + 0.5) * 0.45 + finePebble * 0.35) * (1.0 - puddleMask * 0.92);
        hData[y * W + x] = bump;
      }
    }
    actx.putImageData(aImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);

    // Tar-sealed realistic road cracks (glossy black tar lines!)
    actx.strokeStyle = 'rgba(11, 13, 18, 0.78)';
    rctx.strokeStyle = 'rgb(42, 42, 42)';
    for (let k = 0; k < 14; k++) {
      let cx = rng() * W, cy = rng() * H;
      actx.lineWidth = 1.6 + rng() * 1.8;
      rctx.lineWidth = actx.lineWidth + 1.2;
      actx.beginPath(); actx.moveTo(cx, cy);
      rctx.beginPath(); rctx.moveTo(cx, cy);
      for (let s = 0; s < 14; s++) {
        cx += (rng() - 0.5) * 58;
        cy += (rng() - 0.2) * 54;
        actx.lineTo(cx, cy);
        rctx.lineTo(cx, cy);
      }
      actx.stroke();
      rctx.stroke();
    }

    // Crisp weathered shoulder edge lines (double-coated reflective highway paint)
    function drawWeatheredLine(x, y, w, h, color) {
      actx.fillStyle = color;
      actx.fillRect(x, y, w, h);
      // Slight tire scuffing wear over paint
      for (let i = 0; i < 45; i++) {
        actx.fillStyle = 'rgba(20, 24, 32, 0.24)';
        actx.fillRect(x + rng() * w, y + rng() * h, 2 + rng() * 4, 2 + rng() * 8);
      }
      rctx.fillStyle = 'rgba(130, 130, 130, 0.75)';
      rctx.fillRect(x, y, w, h);
    }

    drawWeatheredLine(28, 0, 18, H, '#E8EEF5');
    drawWeatheredLine(W - 46, 0, 18, H, '#E8EEF5');
    // Subtle inner shoulder safety rumble strip texture
    for (let y = 0; y < H; y += 24) {
      actx.fillStyle = 'rgba(10, 12, 16, 0.45)';
      actx.fillRect(10, y, 14, 10);
      actx.fillRect(W - 24, y, 14, 10);
    }
    // Double dashed amber highway center line (GTA Vice City / California highway style!)
    for (let y = 24; y < H; y += 128) {
      drawWeatheredLine(W * 0.5 - 14, y, 10, 68, '#F7B731');
      drawWeatheredLine(W * 0.5 + 4, y, 10, 68, '#F7B731');
    }
    // Subtle secondary lane divider dashes
    for (let y = 40; y < H; y += 160) {
      drawWeatheredLine(W * 0.26, y, 6, 56, 'rgba(220, 232, 246, 0.45)');
      drawWeatheredLine(W * 0.74 - 6, y, 6, 56, 'rgba(220, 232, 246, 0.45)');
    }

    const map = new THREE.CanvasTexture(albedoC);
    map.wrapS = THREE.ClampToEdgeWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = aniso;
    map.encoding = THREE.sRGBEncoding;

    const roughnessMap = new THREE.CanvasTexture(roughC);
    roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.anisotropy = aniso;

    const normalMap = heightToNormalTexture(hData, W, H, 2.2, 1, 1, aniso);
    normalMap.wrapS = THREE.ClampToEdgeWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;

    return { map, roughnessMap, normalMap };
  }

  // 1F-2) GTA6-GRADE PHOTOREALISTIC TACTICAL ASPHALT SUITE (1024x1024 Matte Coarse Aggregate + Real Sobel Normal + Roughness!)
  function createTacticalAsphaltSuite(aniso = 16) {
    const W = 1024, H = 1024;
    const albedoC = document.createElement('canvas'); albedoC.width = W; albedoC.height = H;
    const actx = albedoC.getContext('2d');
    const roughC = document.createElement('canvas'); roughC.width = W; roughC.height = H;
    const rctx = roughC.getContext('2d');

    const aImg = actx.createImageData(W, H);
    const rImg = rctx.createImageData(W, H);
    const aD = aImg.data, rD = rImg.data;
    const hData = new Float32Array(W * H);

    const macroN = makeNoise2D(91827);
    const midN   = makeNoise2D(44719);
    const rng    = mulberry32(66109);

    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const mac = macroN.fbm(u * 5, v * 5, 4, 5, 5);
        const mid = midN.fbm(u * 16, v * 16, 3, 16, 16);
        const grain = (rng() - 0.5) * 0.42;
        // Real crushed-stone aggregate flecks (light granite pebbles + dark basalt chips!)
        const chipR = rng();
        const pebble = chipR > 0.89 ? (0.30 + rng() * 0.22) : (chipR < 0.14 ? -0.22 : 0.0);

        // Authentic weathered dry asphalt tone (warm-cool charcoal stone, NOT flat dark plastic!)
        const lum = Math.max(28, Math.min(128, 62 + (mac - 0.5) * 28 + (mid - 0.5) * 18 + grain * 18 + pebble * 42));
        const warmShift = (chipR > 0.93) ? 6 : 0;
        const idx = (y * W + x) * 4;
        aD[idx]     = Math.min(255, Math.round(lum * 1.01 + warmShift));
        aD[idx + 1] = Math.min(255, Math.round(lum * 1.00 + warmShift * 0.6));
        aD[idx + 2] = Math.min(255, Math.round(lum * 0.98));
        aD[idx + 3] = 255;

        // True Matte Stone Roughness (0.80 .. 0.96 -> ZERO fake glossy plastic sheen!)
        const rough = Math.max(0.76, Math.min(0.97, 0.88 + (mid - 0.5) * 0.12 - pebble * 0.08 + grain * 0.06));
        const rv = Math.round(rough * 255);
        rD[idx] = rD[idx + 1] = rD[idx + 2] = rv;
        rD[idx + 3] = 255;

        hData[y * W + x] = Math.max(0, Math.min(1, 0.5 + (mid - 0.5) * 0.35 + grain * 0.35 + pebble * 0.55));
      }
    }
    actx.putImageData(aImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);

    // Subtle weathered concrete/asphalt expansion seams & organic jagged hairline cracks
    actx.strokeStyle = 'rgba(22, 24, 28, 0.68)';
    rctx.strokeStyle = 'rgb(165, 165, 165)';
    for (let k = 0; k < 22; k++) {
      let cx = rng() * W, cy = rng() * H;
      actx.lineWidth = 1.0 + rng() * 1.6;
      rctx.lineWidth = actx.lineWidth + 1.0;
      actx.beginPath(); actx.moveTo(cx, cy);
      rctx.beginPath(); rctx.moveTo(cx, cy);
      for (let s = 0; s < 16; s++) {
        cx += (rng() - 0.5) * 44;
        cy += (rng() - 0.5) * 44;
        actx.lineTo(cx, cy); rctx.lineTo(cx, cy);
      }
      actx.stroke(); rctx.stroke();
    }
    // Subtle sun-faded dusty aggregate patches & oil drips
    for (let i = 0; i < 38; i++) {
      const px = rng() * W, py = rng() * H, pr = 18 + rng() * 64;
      const g = actx.createRadialGradient(px, py, 2, px, py, pr);
      const isOil = rng() < 0.25;
      g.addColorStop(0, isOil ? 'rgba(18,20,24,0.34)' : 'rgba(128,124,118,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      actx.fillStyle = g;
      actx.beginPath(); actx.arc(px, py, pr, 0, Math.PI * 2); actx.fill();
    }

    const map = new THREE.CanvasTexture(albedoC);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = aniso; map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(roughC);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.anisotropy = aniso;
    const normalMap = heightToNormalTexture(hData, W, H, 3.4, 1, 1, aniso);
    normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
    return { map, roughnessMap, normalMap };
  }

  // 1F-3) ULTRA-DETAILED ARCHITECTURAL BOARD-FORMED CONCRETE PBR SUITE (512x512 Albedo + Normal + Roughness)
  function createBoardConcreteSuite(aniso = 16) {
    const W = 512, H = 512;
    const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
    const actx = ac.getContext('2d');
    const rc = document.createElement('canvas'); rc.width = W; rc.height = H;
    const rctx = rc.getContext('2d');
    const hData = new Float32Array(W * H);
    const n1 = makeNoise2D(51923);
    const rng = mulberry32(81234);

    const aImg = actx.createImageData(W, H), rImg = rctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const boardBand = Math.floor(y / 64);
      const boardShade = ((boardBand * 37) % 11) - 5;
      const isSeam = (y % 64) < 3;
      for (let x = 0; x < W; x++) {
        const f = n1.fbm((x / W) * 6, (y / H) * 6, 4, 6, 6);
        const pit = rng() < 0.04 ? -0.28 : (rng() - 0.5) * 0.16;
        const dirtBottom = Math.pow(y / H, 2.2) * 28;
        let lum = 148 + boardShade + (f - 0.5) * 34 + pit * 36 - dirtBottom;
        if (isSeam) lum -= 28;
        lum = Math.max(42, Math.min(205, lum));
        const idx = (y * W + x) * 4;
        aImg.data[idx]     = Math.round(lum * 1.01);
        aImg.data[idx + 1] = Math.round(lum * 0.99);
        aImg.data[idx + 2] = Math.round(lum * 0.95);
        aImg.data[idx + 3] = 255;
        const rv = Math.round(Math.max(0.78, Math.min(0.98, 0.89 + (f - 0.5) * 0.12 - pit * 0.1)) * 255);
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv; rImg.data[idx + 3] = 255;
        hData[y * W + x] = isSeam ? 0.15 : Math.max(0, Math.min(1, 0.55 + (f - 0.5) * 0.3 + pit * 0.6));
      }
    }
    actx.putImageData(aImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);
    // Cast tie-rod holes + rust rain runoff streaks
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const hx = 64 + c * 128, hy = 32 + r * 128;
        actx.fillStyle = '#36393e'; actx.beginPath(); actx.arc(hx, hy, 5.5, 0, Math.PI * 2); actx.fill();
        const sg = actx.createLinearGradient(hx, hy, hx, hy + 72);
        sg.addColorStop(0, 'rgba(92, 58, 36, 0.36)'); sg.addColorStop(1, 'rgba(92, 58, 36, 0)');
        actx.fillStyle = sg; actx.fillRect(hx - 4, hy + 4, 8, 72);
      }
    }
    const map = new THREE.CanvasTexture(ac); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = aniso; map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(rc); roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.anisotropy = aniso;
    const normalMap = heightToNormalTexture(hData, W, H, 2.8, 1, 1, aniso);
    return { map, roughnessMap, normalMap };
  }

  // 1F-4) TRUE CORRUGATED STEEL SHIPPING CONTAINER PBR SUITE (512x512 Albedo + Real Corrugation Normal + Roughness!)
  function createCorrugatedSteelSuite(baseHex, rustHex, code, aniso = 16) {
    const W = 512, H = 512;
    const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
    const actx = ac.getContext('2d');
    const rc = document.createElement('canvas'); rc.width = W; rc.height = H;
    const rctx = rc.getContext('2d');
    const hData = new Float32Array(W * H);
    const rng = mulberry32((code.charCodeAt(0) * 997) + 12345);

    actx.fillStyle = baseHex; actx.fillRect(0, 0, W, H);
    rctx.fillStyle = '#9e9e9e'; rctx.fillRect(0, 0, W, H);
    // Real trapezoidal corrugated steel ribs!
    for (let x = 0; x < W; x++) {
      const phase = (x % 24) / 24;
      const rib = phase < 0.35 ? 1.0 : (phase < 0.5 ? 1.0 - (phase - 0.35) / 0.15 : (phase < 0.85 ? 0.0 : (phase - 0.85) / 0.15));
      for (let y = 0; y < H; y++) {
        const edgeFrame = (y < 28 || y > H - 28 || x < 18 || x > W - 18);
        hData[y * W + x] = edgeFrame ? 0.92 : (0.18 + rib * 0.72);
      }
      if (rib < 0.25) { actx.fillStyle = 'rgba(0,0,0,0.22)'; actx.fillRect(x, 28, 1, H - 56); }
      else if (rib > 0.85) { actx.fillStyle = 'rgba(255,255,255,0.08)'; actx.fillRect(x, 28, 1, H - 56); }
    }
    // Weathered rust chips, edge scrapes & rain grime
    for (let i = 0; i < 220; i++) {
      const rx = rng() * W, ry = rng() * H, rw = 4 + rng() * 26, rh = 3 + rng() * 14;
      actx.fillStyle = rng() < 0.55 ? rustHex : 'rgba(18, 20, 24, 0.28)';
      actx.globalAlpha = 0.22 + rng() * 0.35;
      actx.fillRect(rx, ry, rw, rh);
      rctx.fillStyle = '#e5e5e5'; rctx.globalAlpha = 0.55; rctx.fillRect(rx, ry, rw, rh);
    }
    actx.globalAlpha = 1; rctx.globalAlpha = 1;
    // Heavy steel structural perimeter beams + industrial stencil
    actx.strokeStyle = 'rgba(12, 16, 22, 0.75)'; actx.lineWidth = 22; actx.strokeRect(11, 11, W - 22, H - 22);
    actx.fillStyle = 'rgba(241, 245, 249, 0.72)'; actx.font = 'bold 42px monospace'; actx.fillText(code, 42, 108);
    actx.font = 'bold 20px monospace'; actx.fillText('MAX GROSS 30,480 KG', 42, 142);

    const map = new THREE.CanvasTexture(ac); map.anisotropy = aniso; map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(rc); roughnessMap.anisotropy = aniso;
    const normalMap = heightToNormalTexture(hData, W, H, 4.2, 1, 1, aniso);
    return { map, roughnessMap, normalMap };
  }

  // 1G) 10 REALISTIC ARCHITECTURAL FACADE SUITES (Limestone, Brick, Art-Deco Stucco, Curtain-Wall Glass, Miami Condos — ZERO cheap neon stripes!)
  function createBuildingFacadeSuites(aniso = 8) {
    const styles = [
      // 0: Reflective Silver-Blue Curtain-Wall Corporate Glass
      { base: '#34465c', mullion: '#1c2633', glassTint: '#4f7396', warm: '#ffe0a3', cool: '#d9ecff', cols: 7, rows: 20, style: 'glass' },
      // 1: Miami Art-Deco Coral & Cream Stucco Hotel
      { base: '#d9b59c', mullion: '#b58d73', glassTint: '#364d63', warm: '#ffd591', cool: '#fff2d6', cols: 5, rows: 14, style: 'deco' },
      // 2: Modern White Miami Beach Luxury Condo (glass balconies + warm concrete)
      { base: '#cfd6df', mullion: '#8e99a8', glassTint: '#2c4c6b', warm: '#ffe2ad', cool: '#e0f2fe', cols: 6, rows: 18, style: 'balcony' },
      // 3: Historic Red Brick Loft & Warehouse
      { base: '#7d3c30', mullion: '#47221b', glassTint: '#283645', warm: '#ffca7a', cool: '#ffe4b5', cols: 5, rows: 12, style: 'brick' },
      // 4: Sunlit Warm Beige Limestone Financial Tower
      { base: '#a69882', mullion: '#6e6354', glassTint: '#2b4054', warm: '#ffe4a8', cool: '#d8e8f8', cols: 6, rows: 18, style: 'stone' },
      // 5: Teal-Emerald Coastal Curtain-Wall Tower
      { base: '#284a54', mullion: '#162b33', glassTint: '#3c7a89', warm: '#ffe4ad', cool: '#c7f0ff', cols: 8, rows: 22, style: 'glass' },
      // 6: Terracotta Mediterranean Apartment Block
      { base: '#b87654', mullion: '#7d4d34', glassTint: '#2e3f52', warm: '#ffd082', cool: '#ffebd0', cols: 5, rows: 13, style: 'balcony' },
      // 7: Weathered Brutalist Urban Concrete Office
      { base: '#6f7782', mullion: '#444b54', glassTint: '#243447', warm: '#ffdca0', cool: '#dce8f5', cols: 7, rows: 16, style: 'stone' },
      // 8: Champagne Bronze Luxury High-Rise
      { base: '#6e5f4b', mullion: '#3d3428', glassTint: '#594b36', warm: '#ffe3a8', cool: '#fff0cc', cols: 6, rows: 20, style: 'glass' },
      // 9: Industrial Port Steel & Concrete Warehouse
      { base: '#505c69', mullion: '#2c343d', glassTint: '#253340', warm: '#ffcb77', cool: '#dbeafe', cols: 4, rows: 10, style: 'brick' }
    ];

    return styles.map((st, idx) => {
      const W = 512, H = 1024;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const ec = document.createElement('canvas'); ec.width = W; ec.height = H;
      const ectx = ec.getContext('2d');
      const rc = document.createElement('canvas'); rc.width = W; rc.height = H;
      const rctx = rc.getContext('2d');
      const rng = mulberry32(4100 + idx * 777);

      actx.fillStyle = st.base;
      actx.fillRect(0, 0, W, H);
      ectx.fillStyle = '#000000';
      ectx.fillRect(0, 0, W, H);
      rctx.fillStyle = st.style === 'glass' ? '#585858' : '#d2d2d2';
      rctx.fillRect(0, 0, W, H);

      // Authentic material surface weathering (brick mortar courses, limestone blocks, concrete stains)
      if (st.style === 'brick') {
        actx.fillStyle = 'rgba(0,0,0,0.14)';
        for (let y = 0; y < H; y += 10) actx.fillRect(0, y, W, 1.5);
        for (let i = 0; i < 650; i++) {
          actx.fillStyle = rng() > 0.5 ? 'rgba(255,215,180,0.06)' : 'rgba(20,8,4,0.12)';
          actx.fillRect(rng() * W, rng() * H, 18 + rng() * 14, 8);
        }
      } else {
        for (let i = 0; i < 420; i++) {
          actx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
          actx.fillRect(rng() * W, rng() * H, 24 + rng() * 48, 12 + rng() * 24);
        }
      }

      const padX = st.style === 'glass' ? 8 : 16;
      const padY = st.style === 'glass' ? 10 : 14;
      const winW = (W - padX * (st.cols + 1)) / st.cols;
      const winH = (H - padY * (st.rows + 1)) / st.rows;

      // Vertical architectural pilasters
      for (let col = 0; col <= st.cols; col++) {
        const px = col * (winW + padX);
        actx.fillStyle = st.mullion;
        actx.fillRect(px, 0, padX, H);
      }

      for (let r = 0; r < st.rows; r++) {
        const floorLitBias = rng();
        const isMechFloor = (r === Math.floor(st.rows * 0.48) && st.rows >= 16);
        const isLobby = (r >= st.rows - 2);
        const y = padY + r * (winH + padY);

        // Floor spandrel / balcony concrete slab overhang shadow
        actx.fillStyle = st.mullion;
        actx.fillRect(0, y - padY, W, padY);
        if (st.style === 'balcony') {
          actx.fillStyle = 'rgba(255,255,255,0.22)';
          actx.fillRect(0, y - padY, W, 4);
          actx.fillStyle = 'rgba(0,0,0,0.28)';
          actx.fillRect(0, y, W, 6);
        }

        for (let col = 0; col < st.cols; col++) {
          const x = padX + col * (winW + padX);
          rctx.fillStyle = '#1a1a1a'; // Glossy architectural window glass
          rctx.fillRect(x, y, winW, winH);

          if (isMechFloor && !isLobby) {
            actx.fillStyle = '#1b222c';
            actx.fillRect(x, y, winW, winH);
            actx.fillStyle = '#333d4d';
            for (let ly = y + 4; ly < y + winH - 2; ly += 6) actx.fillRect(x + 2, ly, winW - 4, 2);
            continue;
          }

          // Natural realistic occupancy (warm apartment lights & office interiors — NOT neon rave!)
          const litChance = isLobby ? 0.85 : (floorLitBias > 0.45 ? 0.48 : 0.16);
          const isLit = rng() < litChance;
          if (isLit) {
            const cTop = (rng() < 0.72 || isLobby) ? st.warm : st.cool;
            const g = ectx.createLinearGradient(x, y, x, y + winH);
            g.addColorStop(0.0, cTop);
            g.addColorStop(0.55, cTop);
            g.addColorStop(1.0, '#3a2d24');
            ectx.fillStyle = g;
            ectx.fillRect(x + 2, y + 2, winW - 4, winH - 4);
            // Daytime/sunset albedo shows realistic reflective glass tinted slightly warm inside
            const ag = actx.createLinearGradient(x, y, x, y + winH);
            ag.addColorStop(0, st.glassTint);
            ag.addColorStop(1, '#263445');
            actx.fillStyle = ag;
            actx.fillRect(x + 1, y + 1, winW - 2, winH - 2);

            if (rng() < 0.40 && !isLobby) {
              const blindH = winH * (0.25 + rng() * 0.45);
              ectx.fillStyle = 'rgba(12, 16, 22, 0.75)';
              ectx.fillRect(x + 2, y + 2, winW - 4, blindH);
            }
          } else {
            // Sky-reflecting realistic architectural glass pane
            const g = actx.createLinearGradient(x, y, x, y + winH);
            g.addColorStop(0, st.glassTint);
            g.addColorStop(0.5, '#1b2838');
            g.addColorStop(1, '#2c3d52');
            actx.fillStyle = g;
            actx.fillRect(x + 1, y + 1, winW - 2, winH - 2);
          }

          // Window frame mullions & balcony glass railing
          actx.fillStyle = st.mullion;
          actx.fillRect(x + winW * 0.5 - 1, y, 2, winH);
          ectx.fillStyle = '#000000';
          ectx.fillRect(x + winW * 0.5 - 1, y, 2, winH);
          if (st.style === 'balcony' && !isLobby) {
            actx.fillStyle = 'rgba(180, 210, 235, 0.35)';
            actx.fillRect(x, y + winH * 0.62, winW, winH * 0.38);
          }
        }
      }

      // Ground-floor architectural stone cornice & warm retail entrance trim
      actx.fillStyle = st.mullion;
      actx.fillRect(0, H - 14, W, 14);

      const map = new THREE.CanvasTexture(ac);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = aniso;
      map.encoding = THREE.sRGBEncoding;

      const emissiveMap = new THREE.CanvasTexture(ec);
      emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
      emissiveMap.anisotropy = aniso;
      emissiveMap.encoding = THREE.sRGBEncoding;

      const roughnessMap = new THREE.CanvasTexture(rc);
      roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
      roughnessMap.anisotropy = aniso;

      return { map, emissiveMap, roughnessMap };
    });
  }

  // 1H) Organic Non-Grid Urban Ground Micro-Detail Texture + Normal Map (ZERO square tile grid!)
  function createPhotorealGroundSuite(isDark, themeType, aniso = 8) {
    const W = 512, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const hData = new Float32Array(W * H);
    const n1 = makeNoise2D(2026);
    const rng = mulberry32(3031);

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W, v = y / H;
        const f = n1.fbm(u * 6, v * 6, 4, 6, 6);
        const micro = (rng() - 0.5) * 0.22;
        // Neutral organic micro-aggregate base (biome colors & large-scale anti-tiling come from World-Space Shader!)
        const base = 152 + (f - 0.5) * 48 + micro * 34;
        const idx = (y * W + x) * 4;
        d[idx]     = Math.max(40, Math.min(245, Math.round(base * 0.99)));
        d[idx + 1] = Math.max(40, Math.min(245, Math.round(base * 1.00)));
        d[idx + 2] = Math.max(40, Math.min(245, Math.round(base * 0.98)));
        d[idx + 3] = 255;
        hData[y * W + x] = f * 0.65 + (micro + 0.5) * 0.35;
      }
    }
    ctx.putImageData(img, 0, 0);
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(64, 64);
    map.anisotropy = aniso;
    map.encoding = THREE.sRGBEncoding;

    const normalMap = heightToNormalTexture(hData, W, H, 1.9, 64, 64, aniso);
    return { map, normalMap };
  }

  // World-Space Anti-Tiling Multi-Biome City Ground Shader (Beach Sand + Central Park Grass + Port Concrete + Urban Blocks!)
  function enhanceCityGroundMaterial(groundMat) {
    const uniforms = {
      uTimeOfDay: { value: 1.0 } // 0 = Night, 1 = Golden Sunset, 2 = Bright Day
    };
    groundMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGroundWorld;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', /* glsl */`
          #include <common>
          uniform float uTimeOfDay;
          varying vec3 vGroundWorld;
          float gHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.5);
            return fract(p.x * p.y);
          }
          float gNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x),
              mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x),
              f.y
            );
          }
          float gFbm(vec2 p) {
            float v = 0.0; float a = 0.5;
            for (int i = 0; i < 4; i++) {
              v += a * gNoise(p);
              p = p * 2.07 + vec2(19.3, 7.7);
              a *= 0.5;
            }
            return v;
          }
        `)
        .replace('#include <map_fragment>', /* glsl */`
          #include <map_fragment>
          {
            vec2 wp = vGroundWorld.xz;
            float nMacro = gFbm(wp * 0.0028);
            float nMid   = gFbm(wp * 0.014 + vec2(4.2, 9.1));
            float nFine  = gNoise(wp * 0.075);

            // Real geographic GTA 6 Vice City ground biomes in linear PBR space (ZERO repeating grid!)
            // 1) Urban weathered concrete / asphalt district base
            vec3 urbanBase = mix(vec3(0.14, 0.15, 0.16), vec3(0.27, 0.26, 0.24), nMacro);
            urbanBase = mix(urbanBase, vec3(0.10, 0.11, 0.12), smoothstep(0.45, 0.72, nMid));

            // 2) Golden Miami Beach Sand along Ocean Drive east coast (x > 740)
            float beachMask = smoothstep(715.0, 865.0, wp.x + (nMacro - 0.5) * 140.0) * smoothstep(-620.0, -340.0, wp.z) * smoothstep(660.0, 440.0, wp.z);
            vec3 sandCol = mix(vec3(0.50, 0.38, 0.20), vec3(0.66, 0.52, 0.29), nMid);

            // 3) Lush Tropical City Park Grass & Winding Walking Paths in Central Park & Sunset Hills
            float parkDist = length(wp - vec2(140.0, 40.0));
            float parkMask = smoothstep(430.0, 210.0, parkDist + (nMacro - 0.5) * 150.0);
            float hillsMask = smoothstep(320.0, 140.0, length(wp - vec2(-290.0, 290.0)) + (nMacro - 0.5) * 110.0);
            float grassMask = clamp(max(parkMask, hillsMask) + smoothstep(0.68, 0.84, nMacro) * 0.45, 0.0, 1.0) * (1.0 - beachMask);
            vec3 grassCol = mix(vec3(0.06, 0.18, 0.04), vec3(0.14, 0.30, 0.07), nMid);
            float trailMask = smoothstep(0.0, 0.065, abs(nMacro - 0.52) + abs(nMid - 0.5) * 0.18);
            grassCol = mix(vec3(0.32, 0.26, 0.18), grassCol, trailMask);

            // 4) Industrial Port Vice concrete & oil-stained dock apron (x < -590)
            float portMask = smoothstep(-540.0, -720.0, wp.x + (nMacro - 0.5) * 110.0);
            vec3 portCol = mix(vec3(0.18, 0.19, 0.20), vec3(0.11, 0.12, 0.13), smoothstep(0.35, 0.72, nMid));

            vec3 biome = mix(urbanBase, portCol, portMask);
            biome = mix(biome, grassCol, grassMask);
            biome = mix(biome, sandCol, beachMask);

            // Preserve crisp close-up aggregate grain from the non-grid micro texture without darkening biomes
            float microGrain = clamp(dot(diffuseColor.rgb, vec3(0.333)) * 2.85, 0.72, 1.28);
            biome *= microGrain * (0.90 + nFine * 0.20);
            float dayLit = mix(0.50, 1.05, clamp(uTimeOfDay * 0.65, 0.0, 1.0));
            diffuseColor.rgb = biome * dayLit;
          }
        `);
    };
    groundMat.customProgramCacheKey = () => 'apex-city-ground-biomes-v1';
    return uniforms;
  }

  // 1I) High-Resolution Cyberpunk / Vice-City LED Billboards
  function createRichBillboards(aniso = 8) {
    const configs = [
      { bg1: '#0b0d1f', bg2: '#ff1e56', accent: '#00f5d4', title: 'VICE APEX', sub: 'MIDNIGHT GRAND PRIX · LIVE 4K', tag: 'CH.01' },
      { bg1: '#071326', bg2: '#00b4d8', accent: '#ffd166', title: 'LEONIDA GT', sub: 'TURBOCHARGED COASTLINE SERIES', tag: 'LIVE' },
      { bg1: '#180828', bg2: '#c026d3', accent: '#38bdf8', title: 'SOLARIS X', sub: 'HYPERCAR ENGINEERING LABS', tag: 'NEW' },
      { bg1: '#1d1007', bg2: '#f97316', accent: '#fef08a', title: 'NITRO 98', sub: 'HIGH-OCTANE SYNTHETIC FUEL', tag: 'PRO' }
    ];
    return configs.map(cfg => {
      const c = document.createElement('canvas'); c.width = 768; c.height = 384;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 768, 384);
      g.addColorStop(0, cfg.bg1);
      g.addColorStop(1, cfg.bg2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 768, 384);

      // Geometric light streaks
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = cfg.accent;
      ctx.beginPath();
      ctx.moveTo(460, 0); ctx.lineTo(768, 0); ctx.lineTo(768, 384); ctx.lineTo(340, 384);
      ctx.closePath(); ctx.fill();
      ctx.restore();

      // Glowing border frame
      ctx.strokeStyle = cfg.accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(14, 14, 740, 356);

      // Corner badge
      ctx.fillStyle = cfg.accent;
      ctx.fillRect(36, 36, 118, 42);
      ctx.fillStyle = '#08101c';
      ctx.font = '900 24px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.tag, 95, 58);

      // Main headline
      ctx.shadowColor = cfg.accent;
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 84px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cfg.title, 384, 186);

      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '700 24px sans-serif';
      ctx.fillText(cfg.sub, 384, 276);

      // LED matrix scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let y = 0; y < 384; y += 6) ctx.fillRect(0, y, 768, 2);

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = aniso;
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    });
  }

  // 1J) Soft Under-Car Contact AO Shadow Texture
  function createContactShadowTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 512);
    // Deep oval core right under chassis + feathered penumbra
    const g = ctx.createRadialGradient(128, 256, 16, 128, 256, 124);
    g.addColorStop(0.0, 'rgba(0, 0, 0, 0.94)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.78)');
    g.addColorStop(0.82, 'rgba(0, 0, 0, 0.28)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.save();
    ctx.translate(128, 256);
    ctx.scale(0.92, 1.88);
    ctx.translate(-128, -256);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 512);
    ctx.restore();
    return new THREE.CanvasTexture(c);
  }

  // 1K) Volumetric Light Halo & Light Pool Texture
  function createLightHaloTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 126);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.18, 'rgba(255, 255, 255, 0.65)');
    g.addColorStop(0.48, 'rgba(255, 255, 255, 0.16)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  // 1L) Showroom Reflective Epoxy Concrete Floor Texture + Roughness
  function createShowroomFloorPBR() {
    const W = 512, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const rc = document.createElement('canvas'); rc.width = W; rc.height = H;
    const rctx = rc.getContext('2d');
    const n = makeNoise2D(6201);
    const aImg = ctx.createImageData(W, H);
    const rImg = rctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const f = n.fbm((x / W) * 6, (y / H) * 6, 4, 6, 6);
        const joint = (x % 128 < 2 || y % 128 < 2) ? 0.55 : 1.0;
        const v = Math.round((16 + f * 18) * joint);
        const idx = (y * W + x) * 4;
        aImg.data[idx]     = Math.round(v * 0.92);
        aImg.data[idx + 1] = Math.round(v * 0.98);
        aImg.data[idx + 2] = Math.round(v * 1.15);
        aImg.data[idx + 3] = 255;
        const rv = Math.round(32 + f * 58 + (joint < 1 ? 95 : 0));
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = Math.min(255, rv);
        rImg.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(aImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(8, 8);
    map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(rc);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.repeat.set(8, 8);
    return { map, roughnessMap };
  }

  /* =========================================================================
     2. PHOTOREALISTIC MULTI-MODE PMREM ENVIRONMENT MAP GENERATOR
     ========================================================================= */
  function buildPhotorealEnvMap(renderer, mode = 'nightCity') {
    if (!THREE.PMREMGenerator) return null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();

      // High-contrast HDR-style equirectangular sky/studio reflection canvas
      const W = 512, H = 256;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const ctx = c.getContext('2d');

      if (mode === 'garage') {
        // Luxury GT7 / GTA6 Photography Studio Softbox Environment
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#121a2d');
        g.addColorStop(0.35, '#1d2942');
        g.addColorStop(0.50, '#2a3752');
        g.addColorStop(0.54, '#0c111c');
        g.addColorStop(1.0, '#05070d');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // Long overhead studio LED softboxes (creates razor-sharp curved reflections on car bodywork!)
        const drawSoftbox = (x, y, w, h, col) => {
          ctx.save();
          ctx.shadowColor = col;
          ctx.shadowBlur = 14;
          ctx.fillStyle = col;
          ctx.fillRect(x, y, w, h);
          ctx.restore();
        };
        drawSoftbox(40, 26, 432, 18, '#ffffff');
        drawSoftbox(60, 62, 175, 14, '#e0f2fe');
        drawSoftbox(280, 62, 175, 14, '#fff2db');
        drawSoftbox(20, 108, 120, 12, '#38bdf8');
        drawSoftbox(196, 106, 120, 14, '#ffffff');
        drawSoftbox(372, 108, 120, 12, '#ff8a5b');
      } else if (mode === 'facility') {
        // Dedicated Sector-8 Indoor Industrial Tactical Facility Environment (Cool Overhead LED Strips + Concrete Bounce!)
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#101722');
        g.addColorStop(0.32, '#1b2636');
        g.addColorStop(0.48, '#233044');
        g.addColorStop(0.52, '#1a222f');
        g.addColorStop(0.68, '#131820');
        g.addColorStop(1.0, '#0a0d12');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        // Crisp overhead industrial fluorescent bays (gives guns & steel racks authentic indoor reflections!)
        for (let bx = 24; bx < W; bx += 84) {
          ctx.fillStyle = '#e8f6ff';
          ctx.fillRect(bx, 22, 48, 12);
          ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
          ctx.fillRect(bx - 6, 18, 60, 20);
        }
        for (let bx = 52; bx < W; bx += 116) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.fillRect(bx, 74, 54, 8);
        }
        // Subtle warm/amber tactical corridor safety strips along horizon walls
        ctx.fillStyle = 'rgba(251, 191, 36, 0.42)';
        ctx.fillRect(42, 118, 92, 6);
        ctx.fillRect(284, 118, 92, 6);
      } else if (mode === 'day') {
        // Bright Crisp Tropical Coastal Daylight (Miami / Leonida Afternoon)
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#1e5aa8');
        g.addColorStop(0.32, '#4d96e3');
        g.addColorStop(0.49, '#b8dcf5');
        g.addColorStop(0.52, '#d8e9f2');
        g.addColorStop(0.57, '#4c5766');
        g.addColorStop(1.0, '#2a3038');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        const sg = ctx.createRadialGradient(340, 62, 5, 340, 62, 55);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.3, '#fff9db');
        sg.addColorStop(1, 'rgba(255, 250, 220, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(340, 62, 55, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(20, 64, 150, 12);
        ctx.fillRect(210, 76, 190, 14);
      } else if (mode === 'dusk') {
        // GTA 6 Golden-Hour Miami Sunset Environment (Warm amber-peach-blue!)
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#1e3568');
        g.addColorStop(0.24, '#565082');
        g.addColorStop(0.41, '#d97862');
        g.addColorStop(0.49, '#ffab5e');
        g.addColorStop(0.52, '#ffe099');
        g.addColorStop(0.56, '#473c3c');
        g.addColorStop(1.0, '#211f24');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // Blazing low golden-hour sun
        const sg = ctx.createRadialGradient(360, 118, 4, 360, 118, 66);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.24, '#fff2bd');
        sg.addColorStop(0.55, 'rgba(255, 160, 82, 0.62)');
        sg.addColorStop(1, 'rgba(255, 110, 80, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(360, 118, 66, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = 'rgba(255, 218, 170, 0.48)';
        ctx.fillRect(20, 74, 180, 10);
        ctx.fillRect(230, 86, 220, 12);
      } else {
        // Realistic Metropolitan Clear Night Environment (Warm sodium/white city glow — NOT Tron!)
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#070b14');
        g.addColorStop(0.30, '#111b2e');
        g.addColorStop(0.47, '#222b3d');
        g.addColorStop(0.51, '#3b332f');
        g.addColorStop(0.55, '#14171f');
        g.addColorStop(1.0, '#080a0e');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        const mg = ctx.createRadialGradient(370, 68, 4, 370, 68, 48);
        mg.addColorStop(0, '#ffffff');
        mg.addColorStop(0.3, '#dbeafe');
        mg.addColorStop(1, 'rgba(150, 190, 240, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(370, 68, 48, 0, Math.PI * 2); ctx.fill();

        // Natural warm window & streetlamp city horizon reflections
        const cityCols = ['#ffd999', '#ffe8ba', '#ffffff', '#b8d8ff', '#ffbe73'];
        const rng = mulberry32(8088);
        for (let i = 0; i < 48; i++) {
          ctx.fillStyle = cityCols[i % cityCols.length];
          ctx.globalAlpha = 0.35 + rng() * 0.45;
          const bx = rng() * W;
          const bw = 6 + rng() * 24;
          const bh = 6 + rng() * 20;
          ctx.fillRect(bx, 126 - bh, bw, bh);
        }
        ctx.globalAlpha = 1.0;
        ctx.fillStyle = 'rgba(255, 238, 204, 0.58)';
        for (let x = 24; x < W; x += 64) ctx.fillRect(x, 42, 26, 4);
      }

      // Upgrade to true high-dynamic-range Float DataTexture when supported so sun & lamps produce razor-sharp HDR speculars!
      const gl = renderer.getContext();
      const isWebGL2 = (typeof WebGL2RenderingContext !== 'undefined') && (gl instanceof WebGL2RenderingContext);
      const canFloatTex = isWebGL2
        ? !!(gl.getExtension('OES_texture_float_linear') || true)
        : !!(gl.getExtension('OES_texture_float') && gl.getExtension('OES_texture_float_linear'));

      let equirect = null;
      if (canFloatTex && typeof Float32Array !== 'undefined' && typeof THREE.DataTexture === 'function') {
        try {
          const img = ctx.getImageData(0, 0, W, H).data;
          const hdr = new Float32Array(W * H * 4);
          const peakBoost = mode === 'day' ? 11.5 : (mode === 'dusk' ? 9.5 : (mode === 'facility' ? 6.5 : 7.5));
          for (let i = 0, n = W * H; i < n; i++) {
            const o = i * 4;
            let r = Math.pow(img[o] / 255, 2.2);
            let g = Math.pow(img[o + 1] / 255, 2.2);
            let b = Math.pow(img[o + 2] / 255, 2.2);
            const lum = r * 0.2126 + g * 0.7152 + b * 0.0722;
            // Smooth HDR highlight knee: pixels above 0.72 luminance expand exponentially into true HDR energy!
            if (lum > 0.72) {
              const ex = Math.pow((lum - 0.72) / 0.28, 2.2) * peakBoost;
              const mult = 1.0 + ex;
              r *= mult; g *= mult; b *= mult;
            }
            hdr[o] = r; hdr[o + 1] = g; hdr[o + 2] = b; hdr[o + 3] = 1.0;
          }
          equirect = new THREE.DataTexture(hdr, W, H, THREE.RGBAFormat, THREE.FloatType);
          equirect.mapping = THREE.EquirectangularReflectionMapping;
          equirect.encoding = THREE.LinearEncoding;
          equirect.magFilter = THREE.LinearFilter;
          equirect.minFilter = THREE.LinearFilter;
          equirect.flipY = true;
          equirect.needsUpdate = true;
        } catch (eHdr) {
          equirect = null;
        }
      }
      if (!equirect) {
        equirect = new THREE.CanvasTexture(c);
        equirect.mapping = THREE.EquirectangularReflectionMapping;
        equirect.encoding = THREE.sRGBEncoding;
      }
      const rt = pmrem.fromEquirectangular(equirect);
      equirect.dispose();
      pmrem.dispose();
      return rt;
    } catch (e) {
      return null;
    }
  }

  /* =========================================================================
     3. GLSL ATMOSPHERIC SCATTERING + VOLUMETRIC CLOUDS + MILKY WAY SKY DOME
     ========================================================================= */
  function createPhotorealSkyDome() {
    const uniforms = {
      uTime: { value: 0 },
      uDusk: { value: 1.0 },      // 0 = Night, 1 = Golden Hour Sunset
      uDay: { value: 0.0 },       // 1 = Bright Tropical Daylight
      uIsCity: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(0.62, 0.19, -0.76).normalize() }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */`
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uDusk;
        uniform float uDay;
        uniform float uIsCity;
        uniform vec3 uSunDir;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 5; i++) {
            v += a * noise2(p);
            p = rot * p * 2.04 + vec2(13.7, 7.1);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.15, 1.0);
          float horizon = pow(1.0 - clamp(dir.y, 0.0, 1.0), 3.6);
          float lowGlow = pow(1.0 - clamp(dir.y, 0.0, 1.0), 8.5);

          // ---- REALISTIC METRO NIGHT PALETTE (Natural warm city horizon, NO Tron rave) ----
          vec3 nightZenith = vec3(0.015, 0.024, 0.055);
          vec3 nightMid    = vec3(0.042, 0.064, 0.115);
          vec3 nightHoriz  = vec3(0.16, 0.13, 0.14);
          vec3 nightCol = mix(nightZenith, nightMid, smoothstep(0.65, 0.08, h));
          nightCol = mix(nightCol, nightHoriz, horizon * 0.85);
          nightCol += vec3(0.28, 0.19, 0.12) * lowGlow * 0.45;

          // ---- GTA 6 MIAMI GOLDEN-HOUR SUNSET PALETTE ----
          vec3 duskZenith = vec3(0.11, 0.22, 0.48);
          vec3 duskMid    = vec3(0.52, 0.36, 0.54);
          vec3 duskHoriz  = vec3(1.12, 0.56, 0.30);
          vec3 duskCol = mix(duskZenith, duskMid, smoothstep(0.68, 0.16, h));
          duskCol = mix(duskCol, duskHoriz, horizon);

          // ---- BRIGHT TROPICAL DAYLIGHT PALETTE ----
          vec3 dayZenith = vec3(0.12, 0.38, 0.82);
          vec3 dayMid    = vec3(0.36, 0.65, 0.94);
          vec3 dayHoriz  = vec3(0.76, 0.88, 0.96);
          vec3 dayCol = mix(dayZenith, dayMid, smoothstep(0.72, 0.16, h));
          dayCol = mix(dayCol, dayHoriz, horizon);

          vec3 sky = mix(nightCol, duskCol, uDusk);
          sky = mix(sky, dayCol, uDay);

          // ---- EXACTLY SYNCED SUN / MOON + ATMOSPHERIC MIE SCATTERING CORONA ----
          // uSunDir is synced 1:1 with dirLight in game.js so 3D shadows ALWAYS match the sun/moon!
          vec3 celDir = normalize(uSunDir);
          float mu = max(dot(dir, celDir), 0.0);
          float sunlitAmt = clamp(uDusk + uDay, 0.0, 1.0);
          float mieHalo = pow(mu, mix(22.0, 7.0, sunlitAmt)) * mix(0.28, 0.78, sunlitAmt);
          float tightCorona = pow(mu, mix(180.0, 75.0, sunlitAmt)) * mix(0.80, 1.65, sunlitAmt);
          float disk = smoothstep(mix(0.9986, 0.9978, sunlitAmt), mix(0.9994, 0.9991, sunlitAmt), mu);

          vec3 celTint = mix(mix(vec3(0.80, 0.88, 1.0), vec3(1.0, 0.68, 0.34), uDusk), vec3(1.0, 0.95, 0.82), uDay);
          sky += celTint * mieHalo + mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 0.92, 0.72), sunlitAmt) * tightCorona;
          sky += mix(vec3(1.4, 1.48, 1.60), vec3(2.8, 2.3, 1.5), sunlitAmt) * disk;

          // ---- CRISP TWINKLING STARFIELD (NIGHT ONLY) ----
          float nightVis = clamp(1.0 - uDusk - uDay, 0.0, 1.0) * smoothstep(0.02, 0.28, dir.y);
          if (dir.y > 0.02 && nightVis > 0.02) {
            vec2 sUv = dir.xz / (dir.y + 0.32) * 125.0;
            vec2 sId = floor(sUv);
            vec2 sF = fract(sUv) - 0.5;
            float rnd = hash21(sId);
            if (rnd > 0.965) {
              float dStar = length(sF);
              float twinkle = 0.72 + 0.28 * sin(uTime * (2.2 + rnd * 5.0) + rnd * 90.0);
              float star = smoothstep(0.16, 0.02, dStar) * twinkle * ((rnd - 0.965) / 0.035);
              vec3 starCol = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.90, 0.74), fract(rnd * 31.7));
              sky += starCol * star * 1.35 * nightVis;
            }
          }

          // ---- VOLUMETRIC DRIFTING CUMULUS CLOUDS W/ SILVER-LINING MIE SCATTER ----
          if (dir.y > 0.008) {
            vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.15;
            vec2 wind1 = vec2(uTime * 0.010, uTime * 0.004);
            vec2 wind2 = vec2(-uTime * 0.005, uTime * 0.008);
            float nA = fbm(cloudUv + wind1);
            float nB = fbm(cloudUv * 2.15 + wind2 + vec2(nA * 0.65));
            float density = smoothstep(0.46, 0.80, nA * 0.65 + nB * 0.35);
            float horizonFade = smoothstep(0.008, 0.24, dir.y);
            float cAlpha = density * horizonFade * 0.84;

            float cloudLit = pow(mu, 3.2) * 0.85 + 0.15;
            vec3 cBase = mix(mix(vec3(0.05, 0.06, 0.10), vec3(0.32, 0.24, 0.34), uDusk), vec3(0.68, 0.76, 0.86), uDay);
            vec3 cRim  = mix(mix(vec3(0.26, 0.32, 0.44), vec3(1.42, 0.80, 0.48), uDusk), vec3(1.16, 1.15, 1.12), uDay);
            float edgeGlow = smoothstep(0.85, 0.32, density) * cloudLit;
            vec3 cloudCol = mix(cBase, cRim, clamp(edgeGlow + (1.0 - nB) * 0.38, 0.0, 1.0));
            sky = mix(sky, cloudCol, cAlpha);
          }

          // Seamless Atmospheric Aerial-Perspective Horizon Band (eliminates hard ocean/sky seam!)
          vec3 horizMist = mix(mix(vec3(0.08, 0.10, 0.15), vec3(0.82, 0.50, 0.38), uDusk), vec3(0.64, 0.79, 0.91), uDay);
          float seamBand = exp(-abs(dir.y) * 18.0);
          sky = mix(sky, horizMist, seamBand * 0.58);
          if (dir.y < 0.0) {
            vec3 groundBounce = mix(mix(vec3(0.04, 0.06, 0.09), vec3(0.22, 0.20, 0.24), uDusk), vec3(0.32, 0.48, 0.60), uDay);
            sky = mix(sky, groundBounce, smoothstep(0.0, -0.22, dir.y));
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });

    const mesh = new THREE.Mesh(new THREE.SphereGeometry(4200, 40, 24), mat);
    mesh.frustumCulled = false;
    return { mesh, uniforms };
  }

  /* =========================================================================
     4. GLSL REAL-TIME ANIMATED WATER / OCEAN / LAKE SHADER
     ========================================================================= */
  function createPhotorealWaterMaterial() {
    const uniforms = {
      uTime: { value: 0 },
      uDusk: { value: 1.0 },
      uDay: { value: 0.0 },
      uIsCity: { value: 1.0 },
      uArenaRadius: { value: 720.0 },
      uSunDir: { value: new THREE.Vector3(0.62, 0.28, -0.73).normalize() },
      uFogColor: { value: new THREE.Color(0x6b4f5a) },
      uFogDensity: { value: 0.00022 }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: false,
      vertexShader: /* glsl */`
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          // Multi-directional physical coastal swell
          wp.y += sin(wp.x * 0.042 + uTime * 1.45) * 0.14 + cos(wp.z * 0.052 - uTime * 1.15) * 0.12 + sin((wp.x - wp.z) * 0.028 + uTime * 0.9) * 0.08;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uDusk;
        uniform float uDay;
        uniform float uIsCity;
        uniform float uArenaRadius;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vWorldPos;

        float wave(vec2 p, float t) {
          float w = 0.0;
          w += sin(p.x * 0.16 + t * 1.55 + cos(p.y * 0.11)) * 0.45;
          w += sin(p.y * 0.24 - t * 2.05 + sin(p.x * 0.18)) * 0.35;
          w += sin((p.x + p.y) * 0.41 + t * 2.75) * 0.22;
          w += cos((p.x * 0.71 - p.y * 0.63) - t * 3.35) * 0.14;
          w += sin((p.x * 1.35 + p.y * 1.12) + t * 4.2) * 0.06;
          return w;
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float dist = length(cameraPosition - vWorldPos);
          // Distance-based wave normal attenuation abolishes distant horizon shimmer!
          float distDamp = clamp(1.0 - dist / 1400.0, 0.22, 1.0);
          float e = 0.38;
          float h0 = wave(p, uTime);
          float hx = wave(p + vec2(e, 0.0), uTime);
          float hz = wave(p + vec2(0.0, e), uTime);
          vec3 N = normalize(vec3((h0 - hx) * 0.28 * distDamp, 1.0, (h0 - hz) * 0.28 * distDamp));

          vec3 V = normalize(cameraPosition - vWorldPos);
          float NdotV = max(dot(N, V), 0.0);
          float fresnel = 0.04 + 0.96 * pow(1.0 - NdotV, 4.4);

          // Shallow turquoise near coastal seawall -> deep oceanic abyss further out!
          float rFromCenter = length(p);
          float shoreDist = max(0.0, rFromCenter - uArenaRadius);
          float shallowMask = exp(-shoreDist * 0.025);

          vec3 deepCol    = mix(mix(vec3(0.015, 0.04, 0.08), vec3(0.03, 0.14, 0.22), uDusk), vec3(0.03, 0.24, 0.38), uDay);
          vec3 shallowCol = mix(mix(vec3(0.04, 0.12, 0.17), vec3(0.08, 0.30, 0.36), uDusk), vec3(0.07, 0.48, 0.56), uDay);
          vec3 waterBase  = mix(deepCol, shallowCol, shallowMask);
          vec3 reflCol    = mix(mix(vec3(0.09, 0.13, 0.22), vec3(0.92, 0.52, 0.36), uDusk), vec3(0.50, 0.76, 0.98), uDay);
          vec3 col = mix(waterBase, reflCol, fresnel);

          // Animated breaking coastal whitewater foam along the circular seawall!
          float foamBand = exp(-shoreDist * 0.12);
          float foamRipple = 0.5 + 0.5 * sin(shoreDist * 0.85 - uTime * 3.4 + h0 * 2.2);
          float foamMask = smoothstep(0.42, 0.88, foamBand * (0.65 + foamRipple * 0.65));
          vec3 foamCol = mix(mix(vec3(0.35, 0.42, 0.52), vec3(1.0, 0.86, 0.74), uDusk), vec3(0.94, 0.98, 1.0), uDay);
          col = mix(col, foamCol, foamMask * 0.78);

          // Exact synced sun/moon glitter path across waves!
          vec3 L = normalize(uSunDir);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 180.0);
          float broadSpec = pow(max(dot(N, H), 0.0), 26.0);
          vec3 specTint = mix(mix(vec3(0.80, 0.88, 1.0), vec3(1.0, 0.78, 0.46), uDusk), vec3(1.0, 0.98, 0.90), uDay);
          col += specTint * (spec * 2.8 + broadSpec * 0.45);

          // Exponential squared fog matching Three.js FogExp2
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    // Export BOTH .mat and .material so callers never receive undefined!
    return { mat, material: mat, uniforms };
  }

  /* =========================================================================
     4B. NEXT-GEN TACTICAL HEX-FORCEFIELD BLUE ZONE & VOLUMETRIC LIGHT CONE GLSL
     ========================================================================= */
  function createBlueZoneShaderMaterial() {
    const uniforms = {
      uTime: { value: 0 },
      uRadius: { value: 680.0 },
      uUrgency: { value: 0.0 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uRadius;
        uniform float uUrgency;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec2 vUv;

        // Crisp procedural hexagonal lattice distance
        float hexEdge(vec2 p) {
          p.x *= 1.1547005;
          vec2 r = vec2(1.0, 1.7320508);
          vec2 h = r * 0.5;
          vec2 a = mod(p, r) - h;
          vec2 b = mod(p - h, r) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b;
          float d = max(abs(gv.x), dot(abs(gv), normalize(r)));
          return smoothstep(0.42, 0.50, d);
        }

        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - abs(dot(normalize(vWorldNormal), V)), 2.2);

          // Cylindrical world coordinates for seamless hex tiling regardless of storm radius!
          float ang = atan(vWorldPos.z, vWorldPos.x);
          vec2 hexUv = vec2(ang * max(20.0, uRadius) * 0.34, vWorldPos.y * 0.34);
          float hex = hexEdge(hexUv + vec2(0.0, -uTime * 0.45));

          // Rising electric scanlines + high-frequency plasma shimmer
          float scan1 = pow(0.5 + 0.5 * sin(vWorldPos.y * 0.65 - uTime * 4.5), 6.0);
          float scan2 = pow(0.5 + 0.5 * sin(vWorldPos.y * 2.4 + ang * 16.0 - uTime * 9.0), 8.0);
          float groundBand = exp(-max(0.0, vWorldPos.y) * 0.38);
          float topFade = smoothstep(1.0, 0.65, vUv.y);

          vec3 colCalm = vec3(0.05, 0.62, 1.0);
          vec3 colHot  = vec3(0.38, 0.85, 1.0);
          vec3 col = mix(colCalm, colHot, clamp(hex * 0.6 + scan1 * 0.5 + groundBand * 0.8, 0.0, 1.0));
          col += vec3(0.45, 0.22, 1.0) * uUrgency * (0.3 + scan2 * 0.5);

          float alpha = (0.09 + hex * 0.24 + scan1 * 0.16 + scan2 * 0.10 + fresnel * 0.28 + groundBand * 0.48) * topFade;
          gl_FragColor = vec4(col * (1.0 + groundBand * 0.9), clamp(alpha, 0.0, 0.82));
        }
      `
    });
    return { mat, uniforms };
  }

  function createVolumetricConeMaterial(colorHex = 0xff3b30, baseOpacity = 0.22) {
    const c = new THREE.Color(colorHex);
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: c },
        uOpacity: { value: baseOpacity }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          // Soft Fresnel edge feathering + smooth axial falloff from emitter tip to far base!
          float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.85);
          float axial = smoothstep(0.0, 0.88, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
          float a = edge * axial * uOpacity;
          gl_FragColor = vec4(uColor * (1.15 + edge * 0.4), clamp(a, 0.0, 0.65));
        }
      `
    });
  }

  /* =========================================================================
     5. WET-AFTER-RAIN ASPHALT ROAD SHADER ENHANCEMENT (DYNAMIC REFLECTION BOUNCE)
     ========================================================================= */
  function enhanceWetRoadMaterial(roadMat) {
    const uniforms = {
      uTime: { value: 0 },
      uDusk: { value: 1.0 },
      uDay: { value: 0.0 },
      uIsCity: { value: 1.0 },
      uCarPos: { value: new THREE.Vector3(0, 0, 0) },
      uCarFwd: { value: new THREE.Vector3(0, 0, 1) },
      uBrakeIntensity: { value: 0.4 },
      uBoostColor: { value: new THREE.Color(0x38bdf8) },
      uBoostIntensity: { value: 0.0 }
    };

    roadMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vApexRoadWorld;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvApexRoadWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', /* glsl */`
          #include <common>
          uniform float uTime;
          uniform float uDusk;
          uniform float uDay;
          uniform float uIsCity;
          uniform vec3 uCarPos;
          uniform vec3 uCarFwd;
          uniform float uBrakeIntensity;
          uniform vec3 uBoostColor;
          uniform float uBoostIntensity;
          varying vec3 vApexRoadWorld;
          float rHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.5);
            return fract(p.x * p.y);
          }
          float rNoise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(rHash(i), rHash(i + vec2(1.0, 0.0)), f.x), mix(rHash(i + vec2(0.0, 1.0)), rHash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
        `)
        .replace('#include <map_fragment>', /* glsl */`
          #include <map_fragment>
          {
            // World-space anti-tiling asphalt variation (tar repairs, sun-bleached patches, damp dark oil streaks!)
            float wMac = rNoise(vApexRoadWorld.xz * 0.018);
            float wMid = rNoise(vApexRoadWorld.xz * 0.065 + vec2(7.3, 3.1));
            float patchTone = 0.78 + wMac * 0.34 + (wMid - 0.5) * 0.16;
            // Occasional dark fresh-asphalt repair patches so no two road segments repeat!
            float repairPatch = smoothstep(0.74, 0.80, rNoise(vApexRoadWorld.xz * 0.032 + vec2(14.0, 22.0)));
            diffuseColor.rgb *= mix(patchTone, 0.62, repairPatch * 0.55);
          }
        `)
        .replace('#include <tonemapping_fragment>', /* glsl */`
          {
            // World-space non-repeating organic rain puddle mask combined with base micro-roughness!
            float worldPuddle = smoothstep(0.56, 0.78, rNoise(vApexRoadWorld.xz * 0.025) * 0.65 + rNoise(vApexRoadWorld.xz * 0.09) * 0.35);
            float wetness = clamp((0.55 - roughnessFactor) * 1.4 * worldPuddle + worldPuddle * 0.55, 0.0, 1.0);
            vec3 viewDirW = normalize(cameraPosition - vApexRoadWorld);
            float grazing = pow(1.0 - clamp(viewDirW.y, 0.0, 1.0), 3.2);

            // Natural sky, sunset & warm streetlamp reflections in damp puddles (NO fake cyan/pink Tron stripes!)
            vec3 envRefl = mix(mix(vec3(0.10, 0.13, 0.20), vec3(0.95, 0.54, 0.34), uDusk), vec3(0.52, 0.72, 0.92), uDay);
            gl_FragColor.rgb += envRefl * wetness * (0.14 + 0.86 * grazing) * mix(0.45, 0.35, uDay);

            // Dynamic wet-asphalt reflection bounce from player car headlights, taillights & boost
            vec3 toFrag = vApexRoadWorld - uCarPos;
            float distSq = dot(toFrag, toFrag);
            if (distSq < 1800.0) {
              float fwdDot = dot(toFrag, uCarFwd);
              float sideDist = length(toFrag - uCarFwd * fwdDot);
              float nightBoost = mix(1.0, 0.25, uDay);
              if (fwdDot > 1.5 && fwdDot < 44.0) {
                float beamFalloff = exp(-fwdDot * 0.072) * exp(-sideDist * sideDist / (4.0 + fwdDot * 0.85));
                gl_FragColor.rgb += vec3(1.0, 0.98, 0.94) * beamFalloff * (0.20 + wetness * 0.55) * nightBoost;
              }
              if (fwdDot < 2.2 && fwdDot > -18.0) {
                float rearFalloff = exp(-max(0.0, -fwdDot) * 0.24) * exp(-sideDist * sideDist * 0.14);
                gl_FragColor.rgb += vec3(1.15, 0.08, 0.10) * rearFalloff * (0.20 + uBrakeIntensity * 0.55) * (0.30 + wetness * 1.05) * nightBoost;
                if (uBoostIntensity > 0.05) {
                  gl_FragColor.rgb += uBoostColor * rearFalloff * uBoostIntensity * (0.40 + wetness * 1.15);
                }
              }
            }
          }
          #include <tonemapping_fragment>
        `);
    };
    roadMat.customProgramCacheKey = () => 'apex-wet-road-v3';
    return uniforms;
  }

  function enhanceTacticalGroundMaterial(groundMat) {
    const uniforms = {
      uTime: { value: 0 },
      uDusk: { value: 0.0 },
      uDay:  { value: 0.0 }
    };
    groundMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTacWorld;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTacWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', /* glsl */`
          #include <common>
          uniform float uTime;
          uniform float uDusk;
          uniform float uDay;
          varying vec3 vTacWorld;
          float tHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.5);
            return fract(p.x * p.y);
          }
          float tNoise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x), mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          float tacPuddleField(vec2 xz) {
            return tNoise(xz * 0.025) * 0.65 + tNoise(xz * 0.09) * 0.35;
          }
          // Procedural concentric falling raindrop ripple slopes inside rain puddles!
          vec2 tacRainRipples(vec2 xz, float t) {
            vec2 cell = floor(xz * 1.35);
            vec2 f = fract(xz * 1.35) - 0.5;
            float rnd = tHash(cell);
            float phase = fract(t * (0.65 + rnd * 0.45) + rnd * 13.7);
            vec2 ctr = (vec2(tHash(cell + 17.3), tHash(cell + 41.9)) - 0.5) * 0.45;
            vec2 d = f - ctr;
            float dist = length(d) + 0.0001;
            float ring = sin((dist - phase * 0.48) * 44.0) * exp(-abs(dist - phase * 0.48) * 16.0) * (1.0 - phase);
            // Secondary subtle breeze capillary wave
            float wind = sin(xz.x * 5.2 + t * 2.4) * cos(xz.y * 4.8 - t * 1.9) * 0.12;
            return (d / dist) * ring * 0.24 + vec2(wind, -wind) * 0.08;
          }
        `)
        .replace('#include <map_fragment>', /* glsl */`
          #include <map_fragment>
          {
            // Dual-scale world-space anti-tiling asphalt aggregate, tar crack patches & subtle tire wear!
            float wMac = tNoise(vTacWorld.xz * 0.015);
            float wMid = tNoise(vTacWorld.xz * 0.055 + vec2(5.1, 9.4));
            float wFine = tNoise(vTacWorld.xz * 0.22 + vec2(1.7, 3.2));
            float repair = smoothstep(0.73, 0.79, tNoise(vTacWorld.xz * 0.028 + vec2(12.0, 18.0)));
            float dust = smoothstep(0.58, 0.85, tNoise(vTacWorld.xz * 0.021 + vec2(31.0, 7.0)));
            vec3 tone = diffuseColor.rgb * (0.84 + wMac * 0.26 + (wMid - 0.5) * 0.14 + (wFine - 0.5) * 0.06);
            tone = mix(tone, tone * 0.68, repair * 0.48);
            tone = mix(tone, tone + vec3(0.042, 0.038, 0.030), dust * 0.34);
            // Localized damp rain puddles with crisp darkened capillary absorption rim!
            float pN = tacPuddleField(vTacWorld.xz);
            float puddleRim = smoothstep(0.70, 0.77, pN);
            float puddleCore = smoothstep(0.75, 0.82, pN);
            tone *= (1.0 - puddleRim * 0.38 - puddleCore * 0.16);
            diffuseColor.rgb = tone;
          }
        `)
        .replace('#include <roughnessmap_fragment>', /* glsl */`
          #include <roughnessmap_fragment>
          {
            float pN = tacPuddleField(vTacWorld.xz);
            float puddleRim = smoothstep(0.70, 0.76, pN);
            float puddle = smoothstep(0.75, 0.82, pN);
            // Matte coarse asphalt (0.84..0.95), damp darkened rim (0.48), true mirror puddles (0.045)!
            float dryR = mix(max(0.82, roughnessFactor), 0.48, puddleRim);
            roughnessFactor = mix(dryR, 0.045, puddle);
          }
        `)
        .replace('#include <normal_fragment_maps>', /* glsl */`
          #include <normal_fragment_maps>
          {
            float tacDist = length(cameraPosition - vTacWorld);
            float pN = tacPuddleField(vTacWorld.xz);
            float puddle = smoothstep(0.75, 0.82, pN);
            // 1) Distance-adaptive normal mip-damping abolishes grazing-angle wormy asphalt aliasing!
            float distDamp = clamp((tacDist - 9.0) / 42.0, 0.0, 0.76);
            normal = normalize(mix(normal, geometryNormal, distDamp));
            // 2) TRUE MIRROR PUDDLES: Flatten gravel normal to glass-flat water + inject live concentric raindrop ripples!
            if (puddle > 0.01) {
              vec3 flatN = normalize(mix(normal, geometryNormal, puddle * 0.96));
              if (tacDist < 48.0) {
                vec2 rip = tacRainRipples(vTacWorld.xz, uTime) * puddle * (1.0 - smoothstep(18.0, 48.0, tacDist));
                vec3 t1 = normalize(cross(abs(geometryNormal.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), geometryNormal));
                vec3 t2 = cross(geometryNormal, t1);
                flatN = normalize(flatN + t1 * rip.x + t2 * rip.y);
              }
              normal = flatN;
            }
          }
        `)
        .replace('#include <dithering_fragment>', /* glsl */`
          {
            // Sky-tinted Fresnel reflection boost inside mirror puddles synced to uDay / uDusk / Night!
            float pN = tacPuddleField(vTacWorld.xz);
            float puddle = smoothstep(0.75, 0.82, pN);
            if (puddle > 0.02) {
              vec3 Vw = normalize(cameraPosition - vTacWorld);
              float fres = 0.06 + 0.94 * pow(1.0 - clamp(Vw.y, 0.0, 1.0), 4.0);
              vec3 skyTint = mix(mix(vec3(0.08, 0.12, 0.22), vec3(0.95, 0.52, 0.34), uDusk), vec3(0.46, 0.72, 0.96), uDay);
              gl_FragColor.rgb += skyTint * puddle * fres * mix(0.42, 0.28, uDay);
            }
          }
          #include <dithering_fragment>
        `);
    };
    groundMat.customProgramCacheKey = () => 'apex-tactical-ground-v3';
    return uniforms;
  }

  /* =========================================================================
     5B. WORLD-SPACE TRIPLANAR ARCHITECTURAL PBR SHADER (ZERO STRETCH +
         FLOOR-CONTACT BASEBOARD AO GRIME + RAIN STREAKS + SECTOR-8 LIGHT POOLS!)
     ========================================================================= */
  function enhanceArchitecturalPBR(mat, opts = {}) {
    const worldUvScale = opts.worldUvScale !== undefined ? opts.worldUvScale : 0.22;
    const baseboardAO  = opts.baseboardAO !== undefined ? opts.baseboardAO : 0.42;
    const weathering   = opts.weathering !== undefined ? opts.weathering : 0.26;
    const ceilingPools = opts.ceilingPools ? 1.0 : 0.0;
    const poolColor    = new THREE.Color(opts.poolColor !== undefined ? opts.poolColor : 0xbae6fd);
    const cacheTag     = opts.cacheTag || `arch_${worldUvScale.toFixed(2)}_${ceilingPools}`;

    const uniforms = {
      uWorldUvScale: { value: worldUvScale },
      uBaseboardAO:  { value: baseboardAO },
      uWeathering:   { value: weathering },
      uCeilingPools: { value: ceilingPools },
      uPoolColor:    { value: poolColor }
    };

    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', /* glsl */`
          #include <common>
          uniform float uWorldUvScale;
          varying vec3 vArchWorld;
          varying vec3 vArchNorm;
        `)
        .replace('#include <uv_vertex>', /* glsl */`
          #include <uv_vertex>
          #if defined( USE_UV )
          if (uWorldUvScale > 0.001) {
            vec3 aScale = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
            #ifdef USE_INSTANCING
              aScale *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
            #endif
            vec3 lp = position * aScale;
            vec3 an = abs(normal);
            vec2 boxUv = (an.y > 0.5) ? lp.xz : ((an.x > 0.5) ? lp.zy : lp.xy);
            vUv = boxUv * uWorldUvScale;
          }
          #endif
        `)
        .replace('#include <begin_vertex>', /* glsl */`
          #include <begin_vertex>
          {
            vec4 aWp = vec4(transformed, 1.0);
            vec3 aWn = objectNormal;
            #ifdef USE_INSTANCING
              aWp = instanceMatrix * aWp;
              aWn = mat3(instanceMatrix) * aWn;
            #endif
            aWp = modelMatrix * aWp;
            vArchWorld = aWp.xyz;
            vArchNorm = normalize(mat3(modelMatrix) * aWn);
          }
        `);

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', /* glsl */`
          #include <common>
          uniform float uBaseboardAO;
          uniform float uWeathering;
          uniform float uCeilingPools;
          uniform vec3 uPoolColor;
          varying vec3 vArchWorld;
          varying vec3 vArchNorm;
          float aHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.5);
            return fract(p.x * p.y);
          }
          float aNoise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x), mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
        `)
        .replace('#include <map_fragment>', /* glsl */`
          #include <map_fragment>
          {
            // World-space macro weathering & subtle vertical rain-drip streaks (zero tiled clone look!)
            float mac = aNoise(vArchWorld.xz * 0.075 + vec2(vArchWorld.y * 0.05));
            float streak = aNoise(vec2((vArchWorld.x + vArchWorld.z) * 0.55, vArchWorld.y * 0.08));
            float isVert = 1.0 - smoothstep(0.45, 0.78, abs(vArchNorm.y));
            float grime = (mac - 0.5) * uWeathering + (streak - 0.5) * uWeathering * 0.65 * isVert;
            diffuseColor.rgb *= clamp(1.0 + grime, 0.68, 1.24);

            // Ground-contact baseboard AO & damp splash band along bottom 1.35m of every wall & pillar!
            if (uBaseboardAO > 0.001) {
              float yRel = max(0.0, vArchWorld.y);
              float baseAO = smoothstep(0.0, 1.35, yRel);
              float dampBand = (1.0 - baseAO) * (0.68 + 0.32 * mac);
              diffuseColor.rgb *= mix(1.0 - uBaseboardAO, 1.0, 1.0 - dampBand * isVert);
            }
          }
        `)
        .replace('#include <roughnessmap_fragment>', /* glsl */`
          #include <roughnessmap_fragment>
          {
            float macR = aNoise(vArchWorld.xz * 0.11 + vec2(vArchWorld.y * 0.07));
            roughnessFactor = clamp(roughnessFactor + (macR - 0.5) * 0.16, 0.12, 0.98);
          }
        `)
        .replace('#include <dithering_fragment>', /* glsl */`
          if (uCeilingPools > 0.5) {
            // Rhythmic overhead industrial ceiling fixture light pools inside Sector-8 rooms (60fps GPU!)
            vec2 gCell = fract((vArchWorld.xz + 7.0) / 14.0) - 0.5;
            float dPool = length(gCell);
            float poolMask = exp(-dPool * dPool * 8.5);
            float upFacing = smoothstep(0.2, 0.85, vArchNorm.y);
            float wallGrad = smoothstep(0.4, 7.5, vArchWorld.y) * (1.0 - upFacing);
            float ceilingBounce = poolMask * (upFacing * 0.24 + wallGrad * 0.16);
            gl_FragColor.rgb += uPoolColor * diffuseColor.rgb * ceilingBounce;
          }
          #include <dithering_fragment>
        `);
    };
    mat.customProgramCacheKey = () => `apex-arch-pbr-${cacheTag}`;
    return uniforms;
  }

  /* =========================================================================
     5C. UNIFIED SOBEL NORMAL + ROUGHNESS PBR FACTORY & COMPLETE ARCHITECTURAL,
         SECTOR-8, BOSS & COMBAT VFX PROCEDURAL TEXTURE SUITES
     ========================================================================= */
  function createFullPBRFromCanvases(albedoCanvas, heightCanvas, opts = {}) {
    const W = heightCanvas.width, H = heightCanvas.height;
    const wrap = opts.wrap !== false;
    const maxAniso = opts.maxAniso || 16;
    const normalStrength = opts.normalStrength !== undefined ? opts.normalStrength : 2.6;
    const roughBase = opts.roughBase !== undefined ? opts.roughBase : 0.76;
    const roughRange = opts.roughRange !== undefined ? opts.roughRange : 0.28;
    const invertRough = !!opts.invertRough;

    const hCtx = heightCanvas.getContext('2d');
    const hImg = hCtx.getImageData(0, 0, W, H).data;
    const heights = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) heights[i] = hImg[i * 4] / 255;

    const normalMap = heightToNormalTexture(heights, W, H, normalStrength, wrap, maxAniso);

    const rc = document.createElement('canvas'); rc.width = W; rc.height = H;
    const rCtx = rc.getContext('2d');
    const rImg = rCtx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const h = heights[i];
      const rVal = Math.max(0.06, Math.min(0.98, roughBase + ((invertRough ? (0.5 - h) : (h - 0.5)) * roughRange)));
      const b = Math.round(rVal * 255);
      const o = i * 4;
      rImg.data[o] = b; rImg.data[o + 1] = b; rImg.data[o + 2] = b; rImg.data[o + 3] = 255;
    }
    rCtx.putImageData(rImg, 0, 0);

    const map = new THREE.CanvasTexture(albedoCanvas);
    map.encoding = THREE.sRGBEncoding;
    map.anisotropy = maxAniso;
    const roughnessMap = new THREE.CanvasTexture(rc);
    roughnessMap.anisotropy = maxAniso;
    if (wrap) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    }
    return { map, normalMap, roughnessMap };
  }

  let _archSuitesCache = null;
  function createArchitecturalPBRSuites(maxAniso = 16) {
    if (_archSuitesCache) return _archSuitesCache;

    const mk = (W, H, seed, drawFn, pbrOpts) => {
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const hc = document.createElement('canvas'); hc.width = W; hc.height = H;
      const actx = ac.getContext('2d');
      const hctx = hc.getContext('2d');
      const rng = mulberry32(seed);
      drawFn(actx, hctx, W, H, rng);
      return createFullPBRFromCanvases(ac, hc, { maxAniso, ...pbrOpts });
    };

    // 1) Interior Painted Plaster / Drywall w/ Roller Grain, Panel Seams & Subtle Baseboard Scuff
    const plasterInterior = mk(512, 512, 9101, (a, h, W, H, r) => {
      a.fillStyle = '#c8cfd8'; a.fillRect(0, 0, W, H);
      h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
      for (let i = 0; i < 6500; i++) {
        const x = r() * W, y = r() * H, sz = 1 + r() * 3;
        const v = r() > 0.5 ? 255 : 0;
        a.fillStyle = `rgba(${v},${v},${v},0.032)`; a.fillRect(x, y, sz, sz);
        h.fillStyle = v > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; h.fillRect(x, y, sz, sz);
      }
      // Architectural drywall panel seams
      a.strokeStyle = 'rgba(20,25,32,0.14)'; a.lineWidth = 2;
      h.strokeStyle = '#4a4a4a'; h.lineWidth = 3;
      for (let x = 0; x < W; x += 256) {
        a.beginPath(); a.moveTo(x, 0); a.lineTo(x, H); a.stroke();
        h.beginPath(); h.moveTo(x, 0); h.lineTo(x, H); h.stroke();
      }
    }, { normalStrength: 1.6, roughBase: 0.86, roughRange: 0.18 });

    // 2) Rich Varnished Cafe Wood Planks
    const cafeWood = mk(512, 512, 9102, (a, h, W, H, r) => {
      a.fillStyle = '#6c4428'; a.fillRect(0, 0, W, H);
      h.fillStyle = '#848484'; h.fillRect(0, 0, W, H);
      for (let row = 0; row < 8; row++) {
        const y0 = row * 64;
        const shade = (r() - 0.5) * 26;
        a.fillStyle = `rgb(${112 + shade | 0},${72 + shade * 0.7 | 0},${42 + shade * 0.5 | 0})`;
        a.fillRect(0, y0, W, 62);
        for (let g = 0; g < 62; g += 2) {
          const wv = Math.sin((y0 + g) * 0.16 + row * 1.7) * 14;
          a.fillStyle = (g % 4 === 0) ? 'rgba(35,16,6,0.18)' : 'rgba(180,126,76,0.10)';
          a.fillRect(0, y0 + g, W, 1.5);
          h.fillStyle = (g % 4 === 0) ? '#6e6e6e' : '#969696';
          h.fillRect(0, y0 + g, W, 1.5);
          if (Math.abs(wv) > 12 && r() < 0.04) {
            a.fillStyle = 'rgba(28,12,4,0.28)'; a.fillRect(r() * W, y0 + g, 40 + r() * 80, 2);
          }
        }
        // Plank groove seam
        a.fillStyle = '#291509'; a.fillRect(0, y0 + 62, W, 2);
        h.fillStyle = '#222222'; h.fillRect(0, y0 + 62, W, 2);
        const jx = ((row * 173) % 440) + 32;
        a.fillRect(jx, y0, 2, 64); h.fillRect(jx, y0, 2, 64);
      }
    }, { normalStrength: 2.8, roughBase: 0.56, roughRange: 0.24, invertRough: true });

    // 3) Structural Brushed Dark Steel (Beams, Frames, Posts, Shutters)
    const brushedSteel = mk(512, 512, 9103, (a, h, W, H, r) => {
      a.fillStyle = '#2a323e'; a.fillRect(0, 0, W, H);
      h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
      for (let i = 0; i < 2400; i++) {
        const y = r() * H, x = r() * W, w = 24 + r() * 140;
        const lit = r() > 0.5;
        a.fillStyle = lit ? 'rgba(200,218,240,0.06)' : 'rgba(8,10,14,0.10)'; a.fillRect(x, y, w, 1.5);
        h.fillStyle = lit ? '#9a9a9a' : '#646464'; h.fillRect(x, y, w, 1.5);
      }
      // Bolted steel seam plates
      a.strokeStyle = 'rgba(10,14,20,0.55)'; a.lineWidth = 4; a.strokeRect(8, 8, W - 16, H - 16);
      h.strokeStyle = '#303030'; h.lineWidth = 5; h.strokeRect(8, 8, W - 16, H - 16);
      for (let bx = 28; bx < W; bx += 64) {
        [24, H - 24].forEach(by => {
          a.fillStyle = '#475569'; a.beginPath(); a.arc(bx, by, 5, 0, Math.PI * 2); a.fill();
          h.fillStyle = '#dedede'; h.beginPath(); h.arc(bx, by, 5, 0, Math.PI * 2); h.fill();
        });
      }
    }, { normalStrength: 2.5, roughBase: 0.44, roughRange: 0.26, invertRough: true });

    // 4) Wooden Military Supply Crate (Beveled Planks + Diagonal Brace + Nail Heads + Stencil!)
    const woodCrate = mk(512, 512, 9104, (a, h, W, H, r) => {
      a.fillStyle = '#8b633c'; a.fillRect(0, 0, W, H);
      h.fillStyle = '#707070'; h.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 64) {
        const d = (r() - 0.5) * 20;
        a.fillStyle = `rgb(${138 + d | 0},${98 + d * 0.7 | 0},${60 + d * 0.5 | 0})`;
        a.fillRect(0, y, W, 60);
        for (let g = 0; g < 60; g += 3) {
          a.fillStyle = r() > 0.5 ? 'rgba(42,24,10,0.16)' : 'rgba(195,155,105,0.10)';
          a.fillRect(0, y + g, W, 1.5);
        }
        a.fillStyle = '#362110'; a.fillRect(0, y + 60, W, 4);
        h.fillStyle = '#202020'; h.fillRect(0, y + 60, W, 4);
      }
      // Raised outer framing beams + diagonal cross-brace
      a.fillStyle = '#75502d'; h.fillStyle = '#d4d4d4';
      a.fillRect(0, 0, W, 44); a.fillRect(0, H - 44, W, 44);
      a.fillRect(0, 0, 44, H); a.fillRect(W - 44, 0, 44, H);
      h.fillRect(0, 0, W, 44); h.fillRect(0, H - 44, W, 44);
      h.fillRect(0, 0, 44, H); h.fillRect(W - 44, 0, 44, H);
      a.strokeStyle = '#6b4726'; a.lineWidth = 38;
      h.strokeStyle = '#c8c8c8'; h.lineWidth = 38;
      a.beginPath(); a.moveTo(44, 44); a.lineTo(W - 44, H - 44); a.stroke();
      h.beginPath(); h.moveTo(44, 44); h.lineTo(W - 44, H - 44); h.stroke();
      // Nail heads & military stencil
      [[22, 22], [W - 22, 22], [22, H - 22], [W - 22, H - 22], [256, 22], [256, H - 22]].forEach(([nx, ny]) => {
        a.fillStyle = '#272a30'; a.beginPath(); a.arc(nx, ny, 6, 0, Math.PI * 2); a.fill();
        h.fillStyle = '#ffffff'; h.beginPath(); h.arc(nx, ny, 6, 0, Math.PI * 2); h.fill();
      });
      a.fillStyle = 'rgba(20,24,20,0.62)'; a.font = 'bold 34px monospace'; a.textAlign = 'center';
      a.fillText('ORDNANCE · 5.56', W * 0.5, 134);
    }, { normalStrength: 3.4, roughBase: 0.84, roughRange: 0.20 });

    // 5) Woven Military Burlap Sandbag Wall
    const sandbagWoven = mk(512, 256, 9105, (a, h, W, H, r) => {
      a.fillStyle = '#9b896a'; a.fillRect(0, 0, W, H);
      h.fillStyle = '#404040'; h.fillRect(0, 0, W, H);
      for (let row = 0; row < 4; row++) {
        const y0 = row * 64, off = (row % 2) * 64;
        for (let col = -1; col < 5; col++) {
          const x0 = col * 128 + off;
          const d = (r() - 0.5) * 18;
          const gradA = a.createRadialGradient(x0 + 64, y0 + 32, 8, x0 + 64, y0 + 32, 74);
          gradA.addColorStop(0, `rgb(${176 + d | 0},${158 + d | 0},${124 + d | 0})`);
          gradA.addColorStop(1, `rgb(${102 + d | 0},${89 + d | 0},${68 + d | 0})`);
          a.fillStyle = gradA; a.fillRect(x0 + 4, y0 + 4, 120, 56);
          const gradH = h.createRadialGradient(x0 + 64, y0 + 32, 6, x0 + 64, y0 + 32, 70);
          gradH.addColorStop(0, '#f2f2f2'); gradH.addColorStop(0.75, '#969696'); gradH.addColorStop(1, '#262626');
          h.fillStyle = gradH; h.fillRect(x0 + 4, y0 + 4, 120, 56);
        }
      }
      // Fine woven burlap fibers
      a.strokeStyle = 'rgba(40,32,20,0.14)'; a.lineWidth = 1;
      for (let p = 0; p < W; p += 4) { a.beginPath(); a.moveTo(p, 0); a.lineTo(p, H); a.stroke(); }
      for (let p = 0; p < H; p += 4) { a.beginPath(); a.moveTo(0, p); a.lineTo(W, p); a.stroke(); }
    }, { normalStrength: 4.0, roughBase: 0.94, roughRange: 0.10 });

    // 6) Industrial Diamond-Plate Steel Deck (Catwalks, Heavens, Ramps)
    const steelChecker = mk(512, 512, 9106, (a, h, W, H, r) => {
      a.fillStyle = '#38414e'; a.fillRect(0, 0, W, H);
      h.fillStyle = '#606060'; h.fillRect(0, 0, W, H);
      for (let i = 0; i < 1200; i++) {
        a.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
        a.fillRect(r() * W, r() * H, 12 + r() * 28, 3);
      }
      for (let y = 16; y < H; y += 32) {
        for (let x = 16; x < W; x += 32) {
          const rot = ((x / 32 + y / 32) % 2 === 0) ? Math.PI * 0.25 : -Math.PI * 0.25;
          [a, h].forEach((ctx, idx) => {
            ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
            ctx.fillStyle = idx === 0 ? '#556274' : '#e6e6e6';
            ctx.fillRect(-9, -3, 18, 6);
            ctx.restore();
          });
        }
      }
      a.strokeStyle = '#1d242e'; a.lineWidth = 4; a.strokeRect(2, 2, W - 4, H - 4);
      h.strokeStyle = '#202020'; h.lineWidth = 4; h.strokeRect(2, 2, W - 4, H - 4);
    }, { normalStrength: 3.6, roughBase: 0.52, roughRange: 0.30, invertRough: true });

    // 7) Architectural Ceramic/Terrazzo Building Interior Floor Tile
    const ceramicTile = mk(512, 512, 9107, (a, h, W, H, r) => {
      a.fillStyle = '#9aa3ae'; a.fillRect(0, 0, W, H);
      h.fillStyle = '#9a9a9a'; h.fillRect(0, 0, W, H);
      for (let ty = 0; ty < 4; ty++) {
        for (let tx = 0; tx < 4; tx++) {
          const d = (r() - 0.5) * 16;
          a.fillStyle = `rgb(${156 + d | 0},${162 + d | 0},${170 + d | 0})`;
          a.fillRect(tx * 128 + 3, ty * 128 + 3, 122, 122);
          for (let k = 0; k < 70; k++) {
            a.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(25,30,38,0.06)';
            a.fillRect(tx * 128 + 4 + r() * 118, ty * 128 + 4 + r() * 118, 2 + r() * 4, 2 + r() * 4);
          }
          h.strokeStyle = '#262626'; h.lineWidth = 4;
          h.strokeRect(tx * 128 + 1, ty * 128 + 1, 126, 126);
        }
      }
    }, { normalStrength: 2.6, roughBase: 0.62, roughRange: 0.24, invertRough: true });

    // 8) Industrial Hazard Chevron Ramp Deck
    const hazardRamp = mk(512, 512, 9108, (a, h, W, H, r) => {
      a.fillStyle = '#333942'; a.fillRect(0, 0, W, H);
      h.fillStyle = '#787878'; h.fillRect(0, 0, W, H);
      for (let i = 0; i < 3200; i++) {
        const x = r() * W, y = r() * H;
        a.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)'; a.fillRect(x, y, 3, 3);
        h.fillStyle = r() > 0.5 ? '#949494' : '#585858'; h.fillRect(x, y, 3, 3);
      }
      // Side painted yellow-black hazard strips
      [0, W - 42].forEach(sx => {
        a.fillStyle = '#d99b18'; a.fillRect(sx, 0, 42, H);
        a.fillStyle = '#181c22';
        for (let y = -42; y < H + 42; y += 44) {
          a.beginPath(); a.moveTo(sx, y); a.lineTo(sx + 42, y + 22); a.lineTo(sx + 42, y + 42); a.lineTo(sx, y + 20); a.closePath(); a.fill();
        }
      });
      // Ribbed traction treads
      for (let y = 12; y < H; y += 24) {
        a.fillStyle = 'rgba(12,15,20,0.32)'; a.fillRect(46, y, W - 92, 4);
        h.fillStyle = '#c8c8c8'; h.fillRect(46, y, W - 92, 5);
      }
    }, { normalStrength: 3.0, roughBase: 0.72, roughRange: 0.22 });

    // 9) Weathered Automotive Wreck Sheet Metal & Rust
    const wreckMetal = mk(512, 512, 9109, (a, h, W, H, r) => {
      a.fillStyle = '#3b424c'; a.fillRect(0, 0, W, H);
      h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
      for (let i = 0; i < 240; i++) {
        const x = r() * W, y = r() * H, rad = 8 + r() * 34;
        a.fillStyle = i % 3 === 0 ? 'rgba(122,58,28,0.34)' : 'rgba(20,24,30,0.22)';
        a.beginPath(); a.arc(x, y, rad, 0, Math.PI * 2); a.fill();
        h.fillStyle = i % 3 === 0 ? 'rgba(65,65,65,0.45)' : 'rgba(155,155,155,0.22)';
        h.beginPath(); h.arc(x, y, rad, 0, Math.PI * 2); h.fill();
      }
      a.strokeStyle = 'rgba(15,18,22,0.5)'; a.lineWidth = 3;
      a.strokeRect(16, 16, W - 32, H - 32);
    }, { normalStrength: 2.8, roughBase: 0.64, roughRange: 0.36 });

    // 10) ★5 Valkyrie Stealth Gunship Riveted Aircraft Armor PBR Suite!
    const stealthArmor = mk(512, 512, 9110, (a, h, W, H, r) => {
      a.fillStyle = '#202630'; a.fillRect(0, 0, W, H);
      h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
      // Brushed stealth composite grain
      for (let i = 0; i < 2600; i++) {
        const x = r() * W, y = r() * H, w = 20 + r() * 90;
        a.fillStyle = r() > 0.5 ? 'rgba(148,163,184,0.045)' : 'rgba(8,10,14,0.08)';
        a.fillRect(x, y, w, 1.5);
        h.fillStyle = r() > 0.5 ? '#949494' : '#6c6c6c'; h.fillRect(x, y, w, 1.5);
      }
      // Stealth angled armor panel seams + rivets + exhaust scorch weathering
      const drawPanel = (x, y, w, hh) => {
        a.strokeStyle = '#0c1016'; a.lineWidth = 4; a.strokeRect(x, y, w, hh);
        a.strokeStyle = 'rgba(148,163,184,0.16)'; a.lineWidth = 1.5; a.strokeRect(x + 3, y + 3, w - 6, hh - 6);
        h.strokeStyle = '#262626'; h.lineWidth = 5; h.strokeRect(x, y, w, hh);
        for (let rx = x + 16; rx < x + w - 8; rx += 28) {
          [y + 12, y + hh - 12].forEach(ry => {
            a.fillStyle = '#475569'; a.beginPath(); a.arc(rx, ry, 3, 0, Math.PI * 2); a.fill();
            h.fillStyle = '#dcdcdc'; h.beginPath(); h.arc(rx, ry, 3, 0, Math.PI * 2); h.fill();
          });
        }
      };
      drawPanel(8, 8, 240, 240); drawPanel(260, 8, 244, 240);
      drawPanel(8, 260, 496, 244);
      // Aviation warning stencil & red no-step stripe
      a.fillStyle = 'rgba(239,68,68,0.68)'; a.fillRect(28, 286, 150, 8);
      a.fillStyle = 'rgba(226,232,240,0.45)'; a.font = 'bold 18px monospace';
      a.fillText('VALKYRIE MK-II · DANGER', 28, 322);
      a.fillText('NO STEP // JET INTAKE', 28, 348);
    }, { normalStrength: 3.2, roughBase: 0.36, roughRange: 0.28, invertRough: true });

    // 11) Weathered Asphalt Road Paint Alpha Mask (so lines blend into asphalt & react to lighting!)
    const roadPaintAlpha = (() => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      const rng = mulberry32(9111);
      ctx.fillStyle = '#d8d8d8'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = rng() > 0.35 ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.22)';
        ctx.fillRect(rng() * 256, rng() * 256, 2 + rng() * 14, 2 + rng() * 8);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = maxAniso;
      return tex;
    })();

    _archSuitesCache = {
      plasterInterior, cafeWood, brushedSteel, woodCrate, sandbagWoven,
      steelChecker, ceramicTile, hazardRamp, wreckMetal, stealthArmor, roadPaintAlpha
    };
    return _archSuitesCache;
  }

  function createSector8FloorSuite(baseHex, accentHex, seed = 11, maxAniso = 16) {
    const W = 512, H = 512;
    const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
    const hc = document.createElement('canvas'); hc.width = W; hc.height = H;
    const a = ac.getContext('2d');
    const h = hc.getContext('2d');
    const rng = mulberry32(seed * 97 + 13);

    a.fillStyle = baseHex; a.fillRect(0, 0, W, H);
    h.fillStyle = '#848484'; h.fillRect(0, 0, W, H);

    // 4×4 Large Poured Architectural Concrete Slabs (subtle tonal variation per slab — NO cartoon grid!)
    const baseC = new THREE.Color(baseHex);
    for (let sy = 0; sy < 4; sy++) {
      for (let sx = 0; sx < 4; sx++) {
        const d = (rng() - 0.5) * 0.08;
        const r = Math.min(255, Math.max(0, Math.round((baseC.r + d) * 255)));
        const g = Math.min(255, Math.max(0, Math.round((baseC.g + d) * 255)));
        const b = Math.min(255, Math.max(0, Math.round((baseC.b + d) * 255)));
        a.fillStyle = `rgb(${r},${g},${b})`;
        a.fillRect(sx * 128 + 2, sy * 128 + 2, 124, 124);
      }
    }
    // Fine concrete aggregate, boot scuffs & subtle industrial wear patches
    for (let i = 0; i < 4200; i++) {
      const x = rng() * W, y = rng() * H, sz = 1 + rng() * 3.5;
      const lit = rng() > 0.5;
      a.fillStyle = lit ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.055)'; a.fillRect(x, y, sz, sz);
      h.fillStyle = lit ? '#989898' : '#6c6c6c'; h.fillRect(x, y, sz, sz);
    }
    // Subtle dark oil stains & rubber tire/boot drag marks
    for (let i = 0; i < 18; i++) {
      a.fillStyle = 'rgba(6,8,12,0.12)';
      a.beginPath(); a.ellipse(rng() * W, rng() * H, 12 + rng() * 38, 6 + rng() * 20, rng() * Math.PI, 0, Math.PI * 2); a.fill();
    }
    // Crisp recessed expansion joints between poured slabs
    a.strokeStyle = 'rgba(5,8,14,0.48)'; a.lineWidth = 3;
    h.strokeStyle = '#242424'; h.lineWidth = 4;
    for (let i = 0; i <= 4; i++) {
      const p = i * 128;
      a.beginPath(); a.moveTo(p, 0); a.lineTo(p, H); a.stroke();
      a.beginPath(); a.moveTo(0, p); a.lineTo(W, p); a.stroke();
      h.beginPath(); h.moveTo(p, 0); h.lineTo(p, H); h.stroke();
      h.beginPath(); h.moveTo(0, p); h.lineTo(W, p); h.stroke();
    }
    // Subtle weathered tactical lane stripe along one border
    if (accentHex) {
      a.fillStyle = accentHex; a.globalAlpha = 0.24;
      a.fillRect(0, 6, W, 8);
      a.globalAlpha = 1;
    }
    return createFullPBRFromCanvases(ac, hc, { maxAniso, normalStrength: 2.6, roughBase: 0.72, roughRange: 0.26, invertRough: true });
  }

  function createSector8ServerSuite(maxAniso = 16) {
    const W = 256, H = 512;
    const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
    const hc = document.createElement('canvas'); hc.width = W; hc.height = H;
    const ec = document.createElement('canvas'); ec.width = W; ec.height = H;
    const a = ac.getContext('2d'), h = hc.getContext('2d'), e = ec.getContext('2d');
    // Dark anodized brushed steel rack chassis
    a.fillStyle = '#11161f'; a.fillRect(0, 0, W, H);
    h.fillStyle = '#505050'; h.fillRect(0, 0, W, H);
    e.fillStyle = '#000000'; e.fillRect(0, 0, W, H); // DEDICATED LED-ONLY EMISSIVE MASK!
    for (let y = 14; y < H - 14; y += 26) {
      // Blade server chassis bezel
      a.fillStyle = '#1e2736'; a.fillRect(14, y, W - 28, 20);
      h.fillStyle = '#b4b4b4'; h.fillRect(14, y, W - 28, 20);
      // Perforated cooling grille slots
      a.fillStyle = '#0a0e16'; h.fillStyle = '#282828';
      for (let gx = 24; gx < W - 82; gx += 10) {
        a.fillRect(gx, y + 4, 6, 12); h.fillRect(gx, y + 4, 6, 12);
      }
      // Crisp tiny status LEDs ONLY on the right side (in BOTH albedo and emissive mask!)
      for (let lx = W - 70; lx < W - 24; lx += 14) {
        const on = ((lx * 7 + y * 13) % 9) > 2;
        if (on) {
          const ledCol = ((lx + y) % 5 === 0) ? '#fbbf24' : '#00f5d4';
          a.fillStyle = ledCol; a.fillRect(lx, y + 7, 6, 5);
          e.fillStyle = ledCol; e.fillRect(lx, y + 7, 6, 5);
        }
      }
    }
    const pbr = createFullPBRFromCanvases(ac, hc, { maxAniso, normalStrength: 3.2, roughBase: 0.36, roughRange: 0.28, invertRough: true, wrap: false });
    const emissiveMap = new THREE.CanvasTexture(ec);
    emissiveMap.encoding = THREE.sRGBEncoding; emissiveMap.anisotropy = maxAniso;
    return { ...pbr, emissiveMap };
  }

  function createSector8BreachSuite(maxAniso = 16) {
    const W = 512, H = 512;
    const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
    const hc = document.createElement('canvas'); hc.width = W; hc.height = H;
    const a = ac.getContext('2d'), h = hc.getContext('2d');
    const rng = mulberry32(8842);
    a.fillStyle = '#5a5650'; a.fillRect(0, 0, W, H);
    h.fillStyle = '#909090'; h.fillRect(0, 0, W, H);
    // Coarse fractured concrete aggregate
    for (let i = 0; i < 5500; i++) {
      const x = rng() * W, y = rng() * H, sz = 1 + rng() * 4;
      a.fillStyle = rng() > 0.5 ? 'rgba(220,215,205,0.08)' : 'rgba(20,18,16,0.14)'; a.fillRect(x, y, sz, sz);
      h.fillStyle = rng() > 0.5 ? '#aeaeae' : '#646464'; h.fillRect(x, y, sz, sz);
    }
    // Deep shattered fracture fissure lines + exposed rusty steel rebar
    const cracks = [
      [[42, 24], [186, 152], [148, 272], [292, 396], [428, 490]],
      [[440, 56], [308, 198], [218, 260], [92, 444]],
      [[186, 152], [356, 118], [472, 212]]
    ];
    cracks.forEach(pts => {
      [a, h].forEach((ctx, idx) => {
        ctx.strokeStyle = idx === 0 ? '#161412' : '#0c0c0c';
        ctx.lineWidth = idx === 0 ? 9 : 13;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); pts.forEach((p, k) => k === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])); ctx.stroke();
      });
    });
    // Exposed rusted steel rebar rods inside main fracture
    a.strokeStyle = '#7c3f21'; a.lineWidth = 4;
    a.beginPath(); a.moveTo(154, 212); a.lineTo(278, 212); a.moveTo(212, 162); a.lineTo(212, 310); a.stroke();
    // Weathered tactical C4 stencil frame
    a.strokeStyle = 'rgba(245,158,11,0.72)'; a.lineWidth = 6; a.setLineDash([20, 12]);
    a.strokeRect(26, 26, W - 52, H - 52); a.setLineDash([]);
    a.fillStyle = 'rgba(250,204,21,0.75)'; a.font = 'bold 28px monospace'; a.textAlign = 'center';
    a.fillText('STRUCTURAL FAULT · BREACH', W * 0.5, H - 46);
    return createFullPBRFromCanvases(ac, hc, { maxAniso, normalStrength: 4.5, roughBase: 0.90, roughRange: 0.16, wrap: false });
  }

  function createSector8BlastDoorSuite(maxAniso = 16) {
    const W = 512, H = 256;
    const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
    const hc = document.createElement('canvas'); hc.width = W; hc.height = H;
    const a = ac.getContext('2d'), h = hc.getContext('2d');
    const rng = mulberry32(4419);
    a.fillStyle = '#1e2733'; a.fillRect(0, 0, W, H);
    h.fillStyle = '#7a7a7a'; h.fillRect(0, 0, W, H);
    for (let i = 0; i < 1600; i++) {
      a.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      a.fillRect(rng() * W, rng() * H, 14 + rng() * 38, 1.5);
    }
    for (let x = 0; x < W; x += 64) {
      a.fillStyle = '#141b24'; a.fillRect(x, 0, 8, H); h.fillStyle = '#262626'; h.fillRect(x, 0, 8, H);
      a.fillStyle = '#334155'; a.fillRect(x + 8, 0, 12, H); h.fillStyle = '#cecece'; h.fillRect(x + 8, 0, 12, H);
      a.fillStyle = '#64748b'; h.fillStyle = '#ffffff';
      a.fillRect(x + 28, 22, 6, 6); a.fillRect(x + 28, H - 56, 6, 6);
      h.fillRect(x + 28, 22, 6, 6); h.fillRect(x + 28, H - 56, 6, 6);
    }
    a.fillStyle = '#0f172a'; a.fillRect(0, H * 0.48, W, 10);
    h.fillStyle = '#181818'; h.fillRect(0, H * 0.48, W, 10);
    a.save(); a.beginPath(); a.rect(0, H - 38, W, 38); a.clip();
    a.fillStyle = '#eab308'; a.fillRect(0, H - 38, W, 38);
    a.fillStyle = '#0b0f17';
    for (let x = -64; x < W + 64; x += 40) {
      a.beginPath(); a.moveTo(x, H - 38); a.lineTo(x + 20, H - 38); a.lineTo(x - 10, H); a.lineTo(x - 30, H); a.closePath(); a.fill();
    }
    a.restore();
    a.fillStyle = 'rgba(226,232,240,0.52)'; a.font = 'bold 24px monospace'; a.textAlign = 'center';
    a.fillText('HYDRAULIC BLAST GATE · SEC-8', W * 0.5, H * 0.42);
    return createFullPBRFromCanvases(ac, hc, { maxAniso, normalStrength: 3.4, roughBase: 0.40, roughRange: 0.28, invertRough: true, wrap: false });
  }

  // SHARED AAA PROCEDURAL COMBAT VFX SPRITES (Volumetric Smoke/Fire, Radial Decals, Streaks, Blood Mist, Water Plumes!)
  let _vfxSpritesCache = null;
  function createTacticalVFXSprites() {
    if (_vfxSpritesCache) return _vfxSpritesCache;

    const mkSprite = (W, H, drawFn) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      drawFn(c.getContext('2d'), W, H);
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    };

    // 1) Multi-lobe Volumetric Soft Smoke Puff Sprite (replaces faceted Dodecahedron!)
    const smokeTex = mkSprite(256, 256, (ctx, W, H) => {
      const rng = mulberry32(5501);
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + rng() * 0.6;
        const rad = i < 4 ? rng() * 22 : 24 + rng() * 44;
        const x = W * 0.5 + Math.cos(ang) * rad;
        const y = H * 0.5 + Math.sin(ang) * rad;
        const r = 46 + rng() * 42;
        const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
        const shade = 210 + Math.round(rng() * 45);
        g.addColorStop(0, `rgba(${shade},${shade},${shade},0.30)`);
        g.addColorStop(0.55, `rgba(${shade - 30},${shade - 30},${shade - 26},0.16)`);
        g.addColorStop(1, 'rgba(120,120,120,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    });

    // 2) Blackbody Incandescent Fireball Core Sprite (White-hot center -> Molten Orange -> Ember rim)
    const fireTex = mkSprite(256, 256, (ctx, W, H) => {
      const rng = mulberry32(5502);
      const g0 = ctx.createRadialGradient(W * 0.5, H * 0.5, 4, W * 0.5, H * 0.5, 118);
      g0.addColorStop(0.0, 'rgba(255,254,235,1.0)');
      g0.addColorStop(0.26, 'rgba(255,212,92,0.92)');
      g0.addColorStop(0.56, 'rgba(255,104,24,0.68)');
      g0.addColorStop(0.82, 'rgba(168,28,8,0.25)');
      g0.addColorStop(1.0, 'rgba(60,8,0,0)');
      ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 14; i++) {
        const ang = rng() * Math.PI * 2, d = 14 + rng() * 52, r = 24 + rng() * 34;
        const g = ctx.createRadialGradient(W * 0.5 + Math.cos(ang) * d, H * 0.5 + Math.sin(ang) * d, 2, W * 0.5 + Math.cos(ang) * d, H * 0.5 + Math.sin(ang) * d, r);
        g.addColorStop(0, 'rgba(255,235,140,0.45)');
        g.addColorStop(0.6, 'rgba(255,95,20,0.22)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W * 0.5 + Math.cos(ang) * d, H * 0.5 + Math.sin(ang) * d, r, 0, Math.PI * 2); ctx.fill();
      }
    });

    // 3) Velocity-Stretched Incandescent Spark Streak Sprite (replaces BoxGeometry!)
    const sparkTex = mkSprite(128, 32, (ctx, W, H) => {
      const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 1, W * 0.5, H * 0.5, W * 0.5);
      g.addColorStop(0.0, 'rgba(255,255,245,1.0)');
      g.addColorStop(0.32, 'rgba(255,216,115,0.92)');
      g.addColorStop(0.70, 'rgba(255,112,32,0.42)');
      g.addColorStop(1.0, 'rgba(255,60,0,0)');
      ctx.save(); ctx.scale(1.0, H / W);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, W);
      ctx.restore();
    });

    // 4) Fine Crimson Blood Mist & Directional Splatter Sprite (replaces SphereGeometry marbles!)
    const bloodTex = mkSprite(128, 128, (ctx, W, H) => {
      const rng = mulberry32(5504);
      const g0 = ctx.createRadialGradient(64, 64, 4, 64, 64, 54);
      g0.addColorStop(0, 'rgba(185,18,28,0.95)');
      g0.addColorStop(0.45, 'rgba(135,12,20,0.65)');
      g0.addColorStop(1, 'rgba(60,4,8,0)');
      ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 22; i++) {
        const ang = rng() * Math.PI * 2, d = 14 + rng() * 44, r = 3 + rng() * 9;
        ctx.fillStyle = `rgba(${130 + (rng() * 75 | 0)},10,16,${0.45 + rng() * 0.45})`;
        ctx.beginPath(); ctx.arc(64 + Math.cos(ang) * d, 64 + Math.sin(ang) * d, r, 0, Math.PI * 2); ctx.fill();
      }
    });

    // 5) Frothy Water Splash Plume Sprite (replaces ConeGeometry spike!)
    const splashTex = mkSprite(128, 256, (ctx, W, H) => {
      const rng = mulberry32(5505);
      const g = ctx.createRadialGradient(W * 0.5, H * 0.65, 6, W * 0.5, H * 0.52, 92);
      g.addColorStop(0, 'rgba(240,252,255,0.92)');
      g.addColorStop(0.55, 'rgba(195,236,252,0.48)');
      g.addColorStop(1, 'rgba(160,220,250,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 36; i++) {
        const x = W * 0.5 + (rng() - 0.5) * 76 * (0.35 + rng() * 0.8);
        const y = 26 + rng() * (H - 46);
        const r = 3 + rng() * 14;
        ctx.fillStyle = `rgba(235,250,255,${0.25 + rng() * 0.5})`;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    });

    // 6) Crisp Anamorphic Starburst Impact Flare Sprite (replaces OctahedronGeometry!)
    const starburstTex = mkSprite(256, 256, (ctx, W, H) => {
      const cx = W * 0.5, cy = H * 0.5;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 118);
      g.addColorStop(0, 'rgba(255,255,255,1.0)');
      g.addColorStop(0.18, 'rgba(255,245,195,0.88)');
      g.addColorStop(0.48, 'rgba(255,165,65,0.34)');
      g.addColorStop(1, 'rgba(255,90,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // Horizontal anamorphic streak + 6 radial rays
      ctx.save(); ctx.translate(cx, cy);
      for (let i = 0; i < 6; i++) {
        ctx.save(); ctx.rotate((i / 6) * Math.PI);
        const lg = ctx.createLinearGradient(-115, 0, 115, 0);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.5, i === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(255,236,185,0.65)');
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(-115, i === 0 ? -4 : -2.2, 230, i === 0 ? 8 : 4.4);
        ctx.restore();
      }
      ctx.restore();
    });

    // 7) Photoreal Radial Cracked Concrete Bullet Hole Decal
    const bulletHoleConcreteTex = mkSprite(128, 128, (ctx, W, H) => {
      const rng = mulberry32(5507);
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 56);
      g.addColorStop(0, 'rgba(8,9,11,0.98)');
      g.addColorStop(0.28, 'rgba(24,25,28,0.92)');
      g.addColorStop(0.52, 'rgba(118,116,112,0.52)');
      g.addColorStop(0.78, 'rgba(150,146,140,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(12,13,16,0.88)'; ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + (rng() - 0.5) * 0.4;
        const len = 24 + rng() * 32;
        ctx.beginPath(); ctx.moveTo(64, 64);
        ctx.lineTo(64 + Math.cos(a + 0.14) * len * 0.5, 64 + Math.sin(a + 0.14) * len * 0.5);
        ctx.lineTo(64 + Math.cos(a) * len, 64 + Math.sin(a) * len);
        ctx.stroke();
      }
    });

    // 8) Scorched Steel Entry Bullet Hole Decal (shiny bent metal rim + soot!)
    const bulletHoleMetalTex = mkSprite(128, 128, (ctx, W, H) => {
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 54);
      g.addColorStop(0, 'rgba(4,5,8,1.0)');
      g.addColorStop(0.24, 'rgba(10,12,16,0.96)');
      g.addColorStop(0.36, 'rgba(205,216,232,0.88)');
      g.addColorStop(0.52, 'rgba(28,24,22,0.62)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    });

    // 9) Charred Blast Crater Decal (radial scorch streaks + cracked dark core!)
    const blastCraterTex = mkSprite(256, 256, (ctx, W, H) => {
      const rng = mulberry32(5509);
      const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
      g.addColorStop(0, 'rgba(7,7,9,0.96)');
      g.addColorStop(0.40, 'rgba(16,15,14,0.84)');
      g.addColorStop(0.72, 'rgba(34,30,26,0.42)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + (rng() - 0.5) * 0.25;
        const len = 72 + rng() * 50;
        ctx.strokeStyle = `rgba(12,11,10,${0.25 + rng() * 0.45})`;
        ctx.lineWidth = 4 + rng() * 9;
        ctx.beginPath(); ctx.moveTo(128, 128);
        ctx.lineTo(128 + Math.cos(a) * len, 128 + Math.sin(a) * len); ctx.stroke();
      }
    });

    // 10) Soft Grounded Operator Contact Shadow Disc (grounds EVERY enemy & player!)
    const operatorShadowTex = mkSprite(128, 128, (ctx, W, H) => {
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
      g.addColorStop(0, 'rgba(0,0,0,0.68)');
      g.addColorStop(0.45, 'rgba(0,0,0,0.34)');
      g.addColorStop(0.80, 'rgba(0,0,0,0.08)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    });

    // 11) Procedural Volumetric Muzzle Flash Sprite
    const muzzleFlashTex = mkSprite(256, 256, (ctx, W, H) => {
      const cx = 128, cy = 128;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 118);
      g.addColorStop(0, 'rgba(255,255,248,1.0)');
      g.addColorStop(0.24, 'rgba(255,222,130,0.92)');
      g.addColorStop(0.55, 'rgba(255,126,30,0.44)');
      g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(cx, cy);
      for (let i = 0; i < 6; i++) {
        ctx.save(); ctx.rotate((i / 6) * Math.PI * 2 + 0.25);
        const pg = ctx.createLinearGradient(0, 0, 118, 0);
        pg.addColorStop(0, 'rgba(255,246,205,0.95)');
        pg.addColorStop(0.45, 'rgba(255,155,40,0.62)');
        pg.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(118, 0); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    });

    _vfxSpritesCache = {
      smokeTex, fireTex, sparkTex, bloodTex, splashTex, starburstTex,
      bulletHoleConcreteTex, bulletHoleMetalTex, blastCraterTex,
      operatorShadowTex, muzzleFlashTex
    };
    return _vfxSpritesCache;
  }

  /* =========================================================================
     6. NEXT-GEN MULTI-PASS HDR POSTFX:
        - FXAA 3.11 Luma-Guided Anti-Aliasing (ZERO jagged ULTRA/HIGH edges!)
        - Depth-Buffer 8-Tap Spiral SSAO (foreground viewmodel depth masked!)
        - Karis-Weighted 13-Tap Anti-Flicker Bloom Downsample
        - Contrast-Adaptive Micro-Sharpening (CAS, razor-sharp ADS clarity!)
        - Screen-Space Volumetric Sun Shafts (outdoor only, zero ADS glare!)
        - Exact IEC 61966-2-1 Linear->sRGB + Organic Filmic Micro-Grain + IGN Dither
     ========================================================================= */
  class ApexPostFX {
    constructor(renderer, width, height) {
      this.renderer = renderer;
      this.enabled = true;
      this.enableFXAA = true;
      this.enableSSAO = true;
      this.bloomStrength = 0.62;
      this.exposure = 1.08;
      this.speedFactor = 0.0;
      this.boostFactor = 0.0;
      this.duskFactor = 0.0;
      this.garageMode = 0.0;
      this.indoorMode = 0.0;
      this.adsZoom = 0.0;
      this.sunDirWorld = new THREE.Vector3(0.62, 0.28, -0.73).normalize();
      this.supported = false;
      this.hasDepthTex = false;

      try {
        const gl = renderer.getContext();
        const isWebGL2 = (typeof WebGL2RenderingContext !== 'undefined') && (gl instanceof WebGL2RenderingContext);
        let canRenderHalfFloat = false;
        if (isWebGL2) {
          canRenderHalfFloat = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
        } else {
          canRenderHalfFloat = !!(
            gl.getExtension('OES_texture_half_float') &&
            gl.getExtension('OES_texture_half_float_linear') &&
            gl.getExtension('EXT_color_buffer_half_float')
          );
        }
        const rtType = canRenderHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
        this.isHDR = canRenderHalfFloat;
        this._verifiedFBO = false;
        const dpr = renderer.getPixelRatio();
        const pw = Math.max(2, Math.floor(width * dpr));
        const ph = Math.max(2, Math.floor(height * dpr));

        // Optional WebGL DepthTexture for true Depth-Buffer SSAO & Sun Shaft sky occlusion!
        const canDepthTex = (isWebGL2 || !!gl.getExtension('WEBGL_depth_texture')) && typeof THREE.DepthTexture === 'function';
        let depthTex = null;
        if (canDepthTex) {
          try {
            depthTex = new THREE.DepthTexture(pw, ph);
            depthTex.type = isWebGL2 ? THREE.UnsignedIntType : THREE.UnsignedShortType;
            depthTex.format = THREE.DepthFormat;
            depthTex.minFilter = THREE.NearestFilter;
            depthTex.magFilter = THREE.NearestFilter;
            this.hasDepthTex = true;
          } catch (eD) {
            depthTex = null;
            this.hasDepthTex = false;
          }
        }
        this.depthTexture = depthTex;

        const rtOpts = {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          type: rtType,
          depthBuffer: true,
          stencilBuffer: false
        };
        if (depthTex) rtOpts.depthTexture = depthTex;

        const bloomOpts = {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          type: rtType,
          depthBuffer: false,
          stencilBuffer: false
        };

        this.sceneRT = new THREE.WebGLRenderTarget(pw, ph, rtOpts);
        this.sceneRT.texture.name = 'ApexSceneHDR';
        this.bloomA = new THREE.WebGLRenderTarget(Math.max(2, pw >> 1), Math.max(2, ph >> 1), bloomOpts);
        this.bloomB = new THREE.WebGLRenderTarget(Math.max(2, pw >> 1), Math.max(2, ph >> 1), bloomOpts);
        this.bloomWideA = new THREE.WebGLRenderTarget(Math.max(2, pw >> 2), Math.max(2, ph >> 2), bloomOpts);
        this.bloomWideB = new THREE.WebGLRenderTarget(Math.max(2, pw >> 2), Math.max(2, ph >> 2), bloomOpts);

        this.quadScene = new THREE.Scene();
        this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const quadGeo = new THREE.PlaneGeometry(2, 2);

        const baseVS = /* glsl */`
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }
        `;

        // Pass 1: Karis-Weighted 5-Tap Anti-Flicker HDR Bright Extraction (abolishes thin LED/visor strobe!)
        this.brightMat = new THREE.ShaderMaterial({
          uniforms: {
            tDiffuse: { value: null },
            uTexel: { value: new THREE.Vector2(1 / pw, 1 / ph) },
            uThreshold: { value: this.isHDR ? 0.90 : 0.74 },
            uKnee: { value: 0.35 }
          },
          depthTest: false, depthWrite: false,
          vertexShader: baseVS,
          fragmentShader: /* glsl */`
            uniform sampler2D tDiffuse;
            uniform vec2 uTexel;
            uniform float uThreshold;
            uniform float uKnee;
            varying vec2 vUv;
            vec3 karisTap(vec2 uv) {
              vec3 c = min(texture2D(tDiffuse, uv).rgb, vec3(8.0));
              float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
              return c / (1.0 + l);
            }
            void main() {
              vec2 d = uTexel * 1.25;
              vec3 s0 = karisTap(vUv);
              vec3 s1 = karisTap(vUv + vec2(-d.x, -d.y));
              vec3 s2 = karisTap(vUv + vec2( d.x, -d.y));
              vec3 s3 = karisTap(vUv + vec2(-d.x,  d.y));
              vec3 s4 = karisTap(vUv + vec2( d.x,  d.y));
              vec3 kAvg = (s0 * 0.36 + (s1 + s2 + s3 + s4) * 0.16);
              float kl = dot(kAvg, vec3(0.2126, 0.7152, 0.0722));
              vec3 c = kAvg / max(0.08, 1.0 - kl);

              float br = max(c.r, max(c.g, c.b));
              float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
              rq = (rq * rq) / (4.0 * uKnee + 0.0001);
              float weight = max(rq, br - uThreshold) / max(br, 0.0001);
              vec3 outC = min(c * weight, vec3(5.5));
              gl_FragColor = vec4(outC, 1.0);
            }
          `
        });

        // Pass 2: 9-tap Separable Gaussian Blur
        this.blurMat = new THREE.ShaderMaterial({
          uniforms: {
            tDiffuse: { value: null },
            uTexel: { value: new THREE.Vector2(1 / width, 1 / height) },
            uDir: { value: new THREE.Vector2(1, 0) }
          },
          depthTest: false, depthWrite: false,
          vertexShader: baseVS,
          fragmentShader: /* glsl */`
            uniform sampler2D tDiffuse;
            uniform vec2 uTexel;
            uniform vec2 uDir;
            varying vec2 vUv;
            void main() {
              vec2 off1 = uDir * uTexel * 1.4117647;
              vec2 off2 = uDir * uTexel * 3.2941176;
              vec2 off3 = uDir * uTexel * 5.1764705;
              vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.1964825;
              sum += (texture2D(tDiffuse, vUv + off1).rgb + texture2D(tDiffuse, vUv - off1).rgb) * 0.2969069;
              sum += (texture2D(tDiffuse, vUv + off2).rgb + texture2D(tDiffuse, vUv - off2).rgb) * 0.0944703;
              sum += (texture2D(tDiffuse, vUv + off3).rgb + texture2D(tDiffuse, vUv - off3).rgb) * 0.0103813;
              gl_FragColor = vec4(sum, 1.0);
            }
          `
        });

        // Pass 3: FXAA 3.11 + Depth-SSAO + CAS Sharpen + Sun Shafts + Dual Bloom + ACES + Exact IEC sRGB!
        this.impact = 0.0;
        this.killPulse = 0.0;
        this._sunProj = new THREE.Vector3();
        this._camFwd = new THREE.Vector3();
        this.compMat = new THREE.ShaderMaterial({
          uniforms: {
            tScene: { value: null },
            tDepth: { value: depthTex },
            tBloomTight: { value: null },
            tBloomWide: { value: null },
            uTexel: { value: new THREE.Vector2(1 / pw, 1 / ph) },
            uCamNear: { value: 0.5 },
            uCamFar: { value: 6000.0 },
            uHasDepth: { value: this.hasDepthTex ? 1.0 : 0.0 },
            uEnableFXAA: { value: 1.0 },
            uEnableSSAO: { value: this.hasDepthTex ? 1.0 : 0.0 },
            uAdsZoom: { value: 0.0 },
            uIndoor: { value: 0.0 },
            uSunScreen: { value: new THREE.Vector3(0.5, 0.5, 0.0) }, // xy = UV, z = facing strength
            uBloomStrength: { value: this.bloomStrength },
            uExposure: { value: this.exposure },
            uSpeed: { value: 0.0 },
            uBoost: { value: 0.0 },
            uImpact: { value: 0.0 },
            uKillPulse: { value: 0.0 },
            uDusk: { value: 0.0 },
            uGarage: { value: 0.0 }
          },
          depthTest: false, depthWrite: false,
          vertexShader: baseVS,
          fragmentShader: /* glsl */`
            uniform sampler2D tScene;
            uniform sampler2D tDepth;
            uniform sampler2D tBloomTight;
            uniform sampler2D tBloomWide;
            uniform vec2 uTexel;
            uniform float uCamNear;
            uniform float uCamFar;
            uniform float uHasDepth;
            uniform float uEnableFXAA;
            uniform float uEnableSSAO;
            uniform float uAdsZoom;
            uniform float uIndoor;
            uniform vec3 uSunScreen;
            uniform float uBloomStrength;
            uniform float uExposure;
            uniform float uSpeed;
            uniform float uBoost;
            uniform float uImpact;
            uniform float uKillPulse;
            uniform float uDusk;
            uniform float uGarage;
            varying vec2 vUv;

            float getLuma(vec3 c) {
              // Tone-compressed perceptual luma so HDR values don't blow out FXAA edge detection
              vec3 tc = c / (vec3(1.0) + c);
              return dot(tc, vec3(0.299, 0.587, 0.114));
            }

            float linearizeDepth(float zBuf) {
              float zNdc = zBuf * 2.0 - 1.0;
              return (2.0 * uCamNear * uCamFar) / max(0.0001, (uCamFar + uCamNear - zNdc * (uCamFar - uCamNear)));
            }

            vec3 acesFilm(vec3 x) {
              const float a = 2.51;
              const float b = 0.03;
              const float c = 2.43;
              const float d = 0.59;
              const float e = 0.14;
              return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
            }

            // Exact IEC 61966-2-1 Linear -> sRGB transfer curve (preserves dark tactical shadow gradation!)
            vec3 linearToSRGBExact(vec3 c) {
              vec3 lo = c * 12.92;
              vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
              return mix(lo, hi, step(vec3(0.0031308), c));
            }

            // High-Quality Luma-Guided FXAA 3.11 + Gentle CAS Micro-Sharpen
            vec3 sampleFXAA_CAS(vec2 uv) {
              vec3 rgbM  = texture2D(tScene, uv).rgb;
              if (uEnableFXAA < 0.5) return rgbM;

              vec3 rgbNW = texture2D(tScene, uv + vec2(-uTexel.x, -uTexel.y)).rgb;
              vec3 rgbNE = texture2D(tScene, uv + vec2( uTexel.x, -uTexel.y)).rgb;
              vec3 rgbSW = texture2D(tScene, uv + vec2(-uTexel.x,  uTexel.y)).rgb;
              vec3 rgbSE = texture2D(tScene, uv + vec2( uTexel.x,  uTexel.y)).rgb;

              float lumaM  = getLuma(rgbM);
              float lumaNW = getLuma(rgbNW);
              float lumaNE = getLuma(rgbNE);
              float lumaSW = getLuma(rgbSW);
              float lumaSE = getLuma(rgbSE);

              float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
              float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));
              float lumaRange = lumaMax - lumaMin;

              vec3 aaCol = rgbM;
              if (lumaRange > max(0.042, lumaMax * 0.095)) {
                vec2 dir;
                dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
                dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));
                float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 0.0078125);
                float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
                dir = clamp(dir * rcpDirMin, vec2(-6.0), vec2(6.0)) * uTexel;

                vec3 rgbA = 0.5 * (
                  texture2D(tScene, uv + dir * (1.0 / 3.0 - 0.5)).rgb +
                  texture2D(tScene, uv + dir * (2.0 / 3.0 - 0.5)).rgb
                );
                vec3 rgbB = rgbA * 0.5 + 0.25 * (
                  texture2D(tScene, uv + dir * -0.5).rgb +
                  texture2D(tScene, uv + dir *  0.5).rgb
                );
                float lumaB = getLuma(rgbB);
                aaCol = (lumaB < lumaMin || lumaB > lumaMax) ? rgbA : rgbB;
              } else {
                // Contrast-Adaptive Micro-Sharpen on textured flat surfaces (boosted during ADS for razor scope clarity!)
                vec3 avgN = 0.25 * (rgbNW + rgbNE + rgbSW + rgbSE);
                float sharpAmt = mix(0.16, 0.25, uAdsZoom);
                aaCol = max(vec3(0.0), rgbM + (rgbM - avgN) * sharpAmt);
              }
              return aaCol;
            }

            void main() {
              vec2 center = vUv - 0.5;
              float dist = length(center);

              // GPU Radial Lens Shockwave Zoom-Punch (kept 0 in ADS & Garage!)
              float impWarp = (uImpact * 0.020 + uKillPulse * 0.032) * smoothstep(0.16, 0.74, dist) * (1.0 - uGarage) * (1.0 - uAdsZoom * 0.85);
              vec2 uvW = vUv - center * impWarp;

              // Peripheral Chromatic Aberration Lens Split (suppressed in ADS!)
              float caAmt = (uSpeed * 0.0012 + uBoost * 0.0038 + uImpact * 0.010 + uKillPulse * 0.018) * smoothstep(0.18, 0.74, dist) * (1.0 - uGarage) * (1.0 - uAdsZoom * 0.90);
              vec3 sceneCol;
              if (caAmt > 0.00018) {
                vec2 dir = center * caAmt;
                vec3 baseAA = sampleFXAA_CAS(uvW);
                sceneCol.r = texture2D(tScene, uvW + dir).r;
                sceneCol.g = baseAA.g;
                sceneCol.b = texture2D(tScene, uvW - dir).b;
              } else {
                sceneCol = sampleFXAA_CAS(uvW);
              }

              // 8-TAP ROTATED SPIRAL DEPTH-BUFFER SSAO (Grounds crates, walls, room corners & enemies; skips viewmodel < 1.45m!)
              float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
              if (uHasDepth > 0.5 && uEnableSSAO > 0.5 && uGarage < 0.5) {
                float rawZ = texture2D(tDepth, uvW).r;
                if (rawZ < 0.9992) {
                  float linD = linearizeDepth(rawZ);
                  // Strictly ignore 1st-person viewmodel (<1.45m) and far horizon (>95m)!
                  if (linD > 1.45 && linD < 95.0) {
                    float aoRadius = clamp(15.0 / linD, 2.2, 14.0);
                    float occ = 0.0;
                    float rot = ign * 6.2831853;
                    for (int i = 0; i < 8; i++) {
                      float fi = float(i);
                      float ang = rot + fi * 2.3999632; // Golden angle spiral
                      float rad = ((fi + 0.5) / 8.0) * aoRadius;
                      vec2 sUv = clamp(uvW + vec2(cos(ang), sin(ang)) * rad * uTexel, vec2(0.002), vec2(0.998));
                      float sD = linearizeDepth(texture2D(tDepth, sUv).r);
                      float diff = linD - sD;
                      // Smooth range falloff prevents dark halos around silhouettes!
                      float rangeW = smoothstep(2.4, 0.12, abs(diff));
                      occ += step(0.045, diff) * rangeW;
                    }
                    float distFade = 1.0 - smoothstep(55.0, 95.0, linD);
                    float ao = 1.0 - clamp((occ / 8.0) * 0.44 * distFade, 0.0, 0.36);
                    sceneCol *= ao;
                  }
                }
              }

              // Subtle Outdoor Screen-Space Volumetric Sun Shafts (occluded by depth sky mask; ZERO indoors or in ADS!)
              if (uHasDepth > 0.5 && uIndoor < 0.5 && uGarage < 0.5 && uSunScreen.z > 0.05 && uAdsZoom < 0.45) {
                vec2 toSun = uSunScreen.xy - uvW;
                float sunDist = length(toSun);
                if (sunDist < 0.65) {
                  float shaft = 0.0;
                  vec2 stepUv = toSun * 0.14;
                  vec2 curUv = uvW + stepUv * ign;
                  for (int i = 0; i < 5; i++) {
                    float sd = texture2D(tDepth, clamp(curUv, vec2(0.002), vec2(0.998))).r;
                    shaft += step(0.9985, sd);
                    curUv += stepUv;
                  }
                  shaft = (shaft / 5.0) * exp(-sunDist * 4.2) * uSunScreen.z * (1.0 - uAdsZoom * 2.0);
                  vec3 shaftTint = mix(vec3(0.95, 0.92, 0.80), vec3(1.0, 0.62, 0.30), uDusk);
                  sceneCol += shaftTint * shaft * 0.24;
                }
              }

              vec3 bTight = texture2D(tBloomTight, uvW).rgb;
              vec3 bWide  = texture2D(tBloomWide, uvW).rgb;
              float bScale = uBloomStrength * (1.0 + uBoost * 0.24 + uImpact * 0.48 + uKillPulse * 0.82 - uGarage * 0.25);
              vec3 hdr = sceneCol + (bTight * 0.52 + bWide * 0.60) * bScale;

              // Filmic exposure + Muzzle/Kill Sensor Exposure Punch
              float dynExp = uExposure * (1.0 + uImpact * 0.18 + uKillPulse * 0.34);
              vec3 col = acesFilm(hdr * dynExp);

              // Subtle cinema color grading (cooled shadow bounce in Sector-8 indoor facility!)
              float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
              vec3 shadowTint = mix(mix(vec3(0.95, 0.98, 1.05), vec3(1.03, 0.95, 1.04), uDusk), vec3(0.92, 0.97, 1.06), uIndoor);
              vec3 hiTint     = mix(mix(vec3(1.02, 1.01, 0.98), vec3(1.06, 0.99, 0.93), uDusk), vec3(0.98, 1.02, 1.05), uIndoor);
              col *= mix(shadowTint, hiTint, smoothstep(0.12, 0.78, lum));
              if (uKillPulse > 0.02) {
                col = mix(col, smoothstep(0.04, 0.96, col) * vec3(1.08, 1.03, 0.96), uKillPulse * 0.42);
              }

              col = mix(vec3(lum), col, 1.11 + uKillPulse * 0.20);

              // Filmic lens vignette + kill edge pulse
              float vig = 1.0 - smoothstep(0.48, 0.98, dist) * (0.26 + uBoost * 0.10 + uImpact * 0.12);
              col *= vig;
              col += vec3(0.32, 0.18, 0.04) * uKillPulse * smoothstep(0.40, 0.92, dist);

              // Exact IEC 61966-2-1 Linear -> sRGB encoding (no shadow crush!)
              col = linearToSRGBExact(max(col, vec3(0.0)));

              // Interleaved Gradient Noise micro-dither + ultra-subtle tactile film grain (0.006)
              col += (ign - 0.5) * (1.0 / 255.0 + 0.0055 * (1.0 - uAdsZoom * 0.7));

              gl_FragColor = vec4(col, 1.0);
            }
          `
        });

        this.quadMesh = new THREE.Mesh(quadGeo, this.compMat);
        this.quadMesh.frustumCulled = false;
        this.quadScene.add(this.quadMesh);
        this.supported = true;
      } catch (e) {
        this.supported = false;
      }
    }

    setSize(w, h) {
      if (!this.supported) return;
      const dpr = this.renderer.getPixelRatio();
      const pw = Math.max(2, Math.floor(w * dpr));
      const ph = Math.max(2, Math.floor(h * dpr));
      this.sceneRT.setSize(pw, ph);
      this.bloomA.setSize(Math.max(2, pw >> 1), Math.max(2, ph >> 1));
      this.bloomB.setSize(Math.max(2, pw >> 1), Math.max(2, ph >> 1));
      this.bloomWideA.setSize(Math.max(2, pw >> 2), Math.max(2, ph >> 2));
      this.bloomWideB.setSize(Math.max(2, pw >> 2), Math.max(2, ph >> 2));
      if (this.brightMat && this.brightMat.uniforms.uTexel) this.brightMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
      if (this.compMat && this.compMat.uniforms.uTexel) this.compMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
    }

    render(scene, camera) {
      const r = this.renderer;
      if (!this.enabled || !this.supported) {
        r.setRenderTarget(null);
        r.render(scene, camera);
        return;
      }

      const prevTone = r.toneMapping;
      const prevEnc = r.outputEncoding;
      r.toneMapping = THREE.NoToneMapping;
      r.outputEncoding = THREE.LinearEncoding;

      r.setRenderTarget(this.sceneRT);
      if (!this._verifiedFBO) {
        this._verifiedFBO = true;
        const gl = r.getContext();
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          // Graceful fallback: retry without DepthTexture before disabling PostFX entirely!
          if (this.hasDepthTex && this.sceneRT) {
            this.hasDepthTex = false;
            this.sceneRT.depthTexture = null;
            this.compMat.uniforms.uHasDepth.value = 0.0;
            this.compMat.uniforms.uEnableSSAO.value = 0.0;
            r.setRenderTarget(null);
            r.setRenderTarget(this.sceneRT);
          }
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
            this.supported = false;
            this.enabled = false;
            r.setRenderTarget(null);
            r.toneMapping = THREE.ACESFilmicToneMapping;
            r.outputEncoding = THREE.sRGBEncoding;
            r.render(scene, camera);
            return;
          }
        }
      }
      r.clear();
      r.render(scene, camera);

      // Pass 1: Karis Anti-Flicker Bright pass -> bloomA (half res)
      this.quadMesh.material = this.brightMat;
      this.brightMat.uniforms.tDiffuse.value = this.sceneRT.texture;
      r.setRenderTarget(this.bloomA);
      r.render(this.quadScene, this.quadCam);

      // Pass 2: Tight blur H & V on half res
      this.quadMesh.material = this.blurMat;
      this.blurMat.uniforms.uTexel.value.set(1 / this.bloomA.width, 1 / this.bloomA.height);
      this.blurMat.uniforms.tDiffuse.value = this.bloomA.texture;
      this.blurMat.uniforms.uDir.value.set(1, 0);
      r.setRenderTarget(this.bloomB);
      r.render(this.quadScene, this.quadCam);

      this.blurMat.uniforms.tDiffuse.value = this.bloomB.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1);
      r.setRenderTarget(this.bloomA);
      r.render(this.quadScene, this.quadCam);

      // Pass 3: Wide atmospheric bloom on quarter res
      this.blurMat.uniforms.uTexel.value.set(1 / this.bloomWideA.width, 1 / this.bloomWideA.height);
      this.blurMat.uniforms.tDiffuse.value = this.bloomA.texture;
      this.blurMat.uniforms.uDir.value.set(1.4, 0);
      r.setRenderTarget(this.bloomWideA);
      r.render(this.quadScene, this.quadCam);

      this.blurMat.uniforms.tDiffuse.value = this.bloomWideA.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1.4);
      r.setRenderTarget(this.bloomWideB);
      r.render(this.quadScene, this.quadCam);

      this.blurMat.uniforms.tDiffuse.value = this.bloomWideB.texture;
      this.blurMat.uniforms.uDir.value.set(2.0, 0);
      r.setRenderTarget(this.bloomWideA);
      r.render(this.quadScene, this.quadCam);

      this.blurMat.uniforms.tDiffuse.value = this.bloomWideA.texture;
      this.blurMat.uniforms.uDir.value.set(0, 2.0);
      r.setRenderTarget(this.bloomWideB);
      r.render(this.quadScene, this.quadCam);

      // Compute projected sun screen position for outdoor atmospheric sun shafts!
      let sunStr = 0.0;
      if (this.hasDepthTex && this.indoorMode < 0.5 && this.garageMode < 0.5 && this.sunDirWorld && camera.getWorldDirection) {
        camera.getWorldDirection(this._camFwd);
        const dotSun = this._camFwd.dot(this.sunDirWorld);
        if (dotSun > 0.25) {
          this._sunProj.copy(camera.position).addScaledVector(this.sunDirWorld, 1000).project(camera);
          const sx = this._sunProj.x * 0.5 + 0.5;
          const sy = this._sunProj.y * 0.5 + 0.5;
          sunStr = Math.max(0, Math.min(1, (dotSun - 0.25) / 0.70));
          this.compMat.uniforms.uSunScreen.value.set(sx, sy, sunStr);
        } else {
          this.compMat.uniforms.uSunScreen.value.set(0.5, 0.5, 0.0);
        }
      } else {
        this.compMat.uniforms.uSunScreen.value.set(0.5, 0.5, 0.0);
      }

      // Pass 4: Final FXAA + Depth-SSAO + CAS + Filmic Composite to Screen
      this.quadMesh.material = this.compMat;
      this.compMat.uniforms.tScene.value = this.sceneRT.texture;
      this.compMat.uniforms.tDepth.value = this.hasDepthTex ? this.sceneRT.depthTexture : null;
      this.compMat.uniforms.tBloomTight.value = this.bloomA.texture;
      this.compMat.uniforms.tBloomWide.value = this.bloomWideB.texture;
      this.compMat.uniforms.uCamNear.value = camera.near || 0.5;
      this.compMat.uniforms.uCamFar.value = camera.far || 6000.0;
      this.compMat.uniforms.uHasDepth.value = this.hasDepthTex ? 1.0 : 0.0;
      this.compMat.uniforms.uEnableFXAA.value = this.enableFXAA ? 1.0 : 0.0;
      this.compMat.uniforms.uEnableSSAO.value = (this.hasDepthTex && this.enableSSAO) ? 1.0 : 0.0;

      const adsZ = Math.min(1.0, Math.max(0.0, this.adsZoom || 0.0));
      const zoomSharp = 1.0 - adsZ * 0.85;
      this.compMat.uniforms.uAdsZoom.value = adsZ;
      this.compMat.uniforms.uIndoor.value = this.indoorMode || 0.0;
      this.compMat.uniforms.uBloomStrength.value = this.bloomStrength * zoomSharp;
      this.compMat.uniforms.uExposure.value = this.exposure;
      this.compMat.uniforms.uSpeed.value = this.speedFactor * zoomSharp;
      this.compMat.uniforms.uBoost.value = this.boostFactor * zoomSharp;
      this.compMat.uniforms.uImpact.value = this.impact || 0.0;
      this.compMat.uniforms.uKillPulse.value = this.killPulse || 0.0;
      this.compMat.uniforms.uDusk.value = this.duskFactor;
      this.compMat.uniforms.uGarage.value = this.garageMode;

      r.setRenderTarget(null);
      r.render(this.quadScene, this.quadCam);

      r.toneMapping = prevTone;
      r.outputEncoding = prevEnc;
    }
  }

  window.ApexFX = {
    mulberry32,
    makeNoise2D,
    heightToNormalTexture,
    createFullPBRFromCanvases,
    createArchitecturalPBRSuites,
    createSector8FloorSuite,
    createSector8ServerSuite,
    createSector8BreachSuite,
    createSector8BlastDoorSuite,
    createTacticalVFXSprites,
    createMetallicFlakeNormalMap,
    createCarbonPBR,
    createAlcantaraPBR,
    createTirePBR,
    createRotorPBR,
    createWetAsphaltSuite,
    createTacticalAsphaltSuite,
    createBoardConcreteSuite,
    createCorrugatedSteelSuite,
    createBuildingFacadeSuites,
    createPhotorealGroundSuite,
    createRichBillboards,
    createContactShadowTexture,
    createLightHaloTexture,
    createShowroomFloorPBR,
    buildPhotorealEnvMap,
    createPhotorealSkyDome,
    createPhotorealWaterMaterial,
    createBlueZoneShaderMaterial,
    createVolumetricConeMaterial,
    enhanceWetRoadMaterial,
    enhanceTacticalGroundMaterial,
    enhanceArchitecturalPBR,
    enhanceCityGroundMaterial,
    ApexPostFX
  };
})();
