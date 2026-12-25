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

  // 1G) 8 ULTRA-DETAILED ARCHITECTURAL SKYSCRAPER FACADE SUITES (Albedo + Emissive + Roughness/Glass + Normal)
  function createBuildingFacadeSuites(aniso = 8) {
    const styles = [
      { base: '#121824', mullion: '#090d16', glassTint: '#1a2c44', warm: '#ffd58a', cool: '#78e3ff', accent: '#00f5d4', cols: 6, rows: 18, deco: false },
      { base: '#171a24', mullion: '#0c0f16', glassTint: '#1f283b', warm: '#ffbe76', cool: '#a2d2ff', accent: '#ff5a8a', cols: 5, rows: 16, deco: true  },
      { base: '#0f1722', mullion: '#070b12', glassTint: '#16314a', warm: '#ffeaa7', cool: '#54e8ff', accent: '#38bdf8', cols: 8, rows: 22, deco: false },
      { base: '#1c1824', mullion: '#0e0b14', glassTint: '#26203a', warm: '#ffcb77', cool: '#e0aaff', accent: '#e879f9', cols: 6, rows: 14, deco: true  },
      { base: '#141a1f', mullion: '#0a0e12', glassTint: '#1d2f3a', warm: '#fff1b8', cool: '#8ee3f5', accent: '#fb923c', cols: 7, rows: 20, deco: false },
      { base: '#1b1e28', mullion: '#0f1219', glassTint: '#222b3e', warm: '#ffd89b', cool: '#93c5fd', accent: '#facc15', cols: 5, rows: 15, deco: false },
      { base: '#111622', mullion: '#080b14', glassTint: '#172942', warm: '#ffcf87', cool: '#67e8f9', accent: '#22d3ee', cols: 8, rows: 18, deco: true  },
      { base: '#191620', mullion: '#0d0a12', glassTint: '#282236', warm: '#fde68a', cool: '#c4b5fd', accent: '#f43f5e', cols: 6, rows: 16, deco: true  }
    ];

    return styles.map((st, idx) => {
      const W = 512, H = 1024;
      const ac = document.createElement('canvas'); ac.width = W; ac.height = H;
      const actx = ac.getContext('2d');
      const ec = document.createElement('canvas'); ec.width = W; ec.height = H;
      const ectx = ec.getContext('2d');
      const rc = document.createElement('canvas'); rc.width = W; rc.height = H;
      const rctx = rc.getContext('2d');
      const rng = mulberry32(4000 + idx * 777);

      // Structural façade base
      actx.fillStyle = st.base;
      actx.fillRect(0, 0, W, H);
      ectx.fillStyle = '#000000';
      ectx.fillRect(0, 0, W, H);
      rctx.fillStyle = '#c8c8c8'; // Concrete/stone pillars fairly rough
      rctx.fillRect(0, 0, W, H);

      // Subtle architectural concrete/metal cladding seams
      actx.strokeStyle = 'rgba(255,255,255,0.04)';
      actx.lineWidth = 2;
      for (let y = 0; y < H; y += 32) {
        actx.beginPath(); actx.moveTo(0, y); actx.lineTo(W, y); actx.stroke();
      }

      const padX = 14, padY = 10;
      const winW = (W - padX * (st.cols + 1)) / st.cols;
      const winH = (H - padY * (st.rows + 1)) / st.rows;

      // Vertical Art-Deco / Curtain-Wall Pilasters
      for (let col = 0; col <= st.cols; col++) {
        const px = col * (winW + padX);
        actx.fillStyle = st.mullion;
        actx.fillRect(px, 0, padX, H);
        if (st.deco && (col === 0 || col === st.cols || col === Math.floor(st.cols / 2))) {
          actx.fillStyle = 'rgba(255,255,255,0.08)';
          actx.fillRect(px + 3, 0, padX - 6, H);
        }
      }

      for (let r = 0; r < st.rows; r++) {
        const floorLitBias = rng();
        const isMechFloor = (r === Math.floor(st.rows * 0.45) || r === st.rows - 1);
        const isLobby = (r >= st.rows - 2);
        const y = padY + r * (winH + padY);

        // Floor spandrel ledge
        actx.fillStyle = st.mullion;
        actx.fillRect(0, y - padY, W, padY);

        for (let col = 0; col < st.cols; col++) {
          const x = padX + col * (winW + padX);

          // Window glass roughness is super shiny (reflects sunset/neon sky!)
          rctx.fillStyle = '#181818';
          rctx.fillRect(x, y, winW, winH);

          if (isMechFloor && !isLobby) {
            // Louvered mechanical equipment floor
            actx.fillStyle = '#0d1119';
            actx.fillRect(x, y, winW, winH);
            actx.fillStyle = '#1e2636';
            for (let ly = y + 4; ly < y + winH - 2; ly += 6) {
              actx.fillRect(x + 2, ly, winW - 4, 2);
            }
            continue;
          }

          const litChance = isLobby ? 0.88 : (floorLitBias > 0.42 ? 0.64 : 0.22);
          const isLit = rng() < litChance;

          if (isLit) {
            const tonePick = rng();
            const cTop = isLobby ? st.warm : (tonePick < 0.56 ? st.warm : (tonePick < 0.88 ? st.cool : st.accent));
            // Interior room depth gradient (bright ceiling fluorescent -> warm lower furniture)
            const g = ectx.createLinearGradient(x, y, x, y + winH);
            g.addColorStop(0.0, cTop);
            g.addColorStop(0.45, cTop);
            g.addColorStop(1.0, '#1c1824');
            ectx.fillStyle = g;
            ectx.fillRect(x + 2, y + 2, winW - 4, winH - 4);

            actx.fillStyle = cTop;
            actx.fillRect(x + 2, y + 2, winW - 4, winH - 4);

            // Simulated interior ceiling lights, desks, or venetian blinds!
            if (rng() < 0.35 && !isLobby) {
              const blindH = winH * (0.25 + rng() * 0.4);
              ectx.fillStyle = 'rgba(8, 12, 20, 0.72)';
              ectx.fillRect(x + 2, y + 2, winW - 4, blindH);
              actx.fillStyle = 'rgba(12, 16, 26, 0.72)';
              actx.fillRect(x + 2, y + 2, winW - 4, blindH);
            }
            // Silhouette office partition / curtains
            if (rng() < 0.45) {
              const px = x + winW * (0.25 + rng() * 0.5);
              ectx.fillStyle = 'rgba(10, 12, 18, 0.55)';
              ectx.fillRect(px, y + winH * 0.38, winW * 0.16, winH * 0.62);
            }
          } else {
            // Unlit dark reflective architectural glass with subtle sky reflection gradient
            const g = actx.createLinearGradient(x, y, x + winW, y + winH);
            g.addColorStop(0, st.glassTint);
            g.addColorStop(0.5, '#0b101a');
            g.addColorStop(1, '#142033');
            actx.fillStyle = g;
            actx.fillRect(x + 1, y + 1, winW - 2, winH - 2);
          }

          // Crisp thin inner window mullion crossbars
          actx.fillStyle = st.mullion;
          actx.fillRect(x + winW * 0.5 - 1, y, 2, winH);
          ectx.fillStyle = '#000000';
          ectx.fillRect(x + winW * 0.5 - 1, y, 2, winH);
        }
      }

      // Glowing Miami / Neo-Tokyo architectural neon cornice band near top
      ectx.fillStyle = st.accent;
      ectx.fillRect(0, 6, W, 8);
      actx.fillStyle = st.accent;
      actx.fillRect(0, 6, W, 8);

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

      return { map, emissiveMap, roughnessMap, accentHex: parseInt(st.accent.slice(1), 16) };
    });
  }

  // 1H) Photorealistic Ground / Terrain Detail Texture + Normal Map
  function createPhotorealGroundSuite(isDark, themeType, aniso = 8) {
    const W = 512, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const hData = new Float32Array(W * H);
    const n1 = makeNoise2D(themeType === 'city' ? 2026 : 9091);
    const rng = mulberry32(themeType === 'city' ? 3031 : 7071);
    const isCity = themeType === 'city';

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W, v = y / H;
        const f = n1.fbm(u * 8, v * 8, 4, 8, 8);
        const micro = (rng() - 0.5) * 0.16;
        let r, g, b, elev;
        if (isCity) {
          // Dark wet urban concrete / coastal plaza pavement with tile seams
          const tileX = (x % 64 < 2) ? 0.25 : 1.0;
          const tileY = (y % 64 < 2) ? 0.25 : 1.0;
          const seam = Math.min(tileX, tileY);
          const base = (isDark ? 24 : 74) + f * (isDark ? 18 : 34) + micro * 16;
          r = base * 0.92 * seam;
          g = base * 0.98 * seam;
          b = base * 1.10 * seam;
          elev = (f * 0.5 + micro * 0.5) * seam;
        } else {
          // Organic alpine meadow grass / moss / rocky soil patches
          const patch = f;
          if (isDark) {
            r = 16 + patch * 22 + micro * 12;
            g = 28 + patch * 34 + micro * 14;
            b = 20 + patch * 18 + micro * 10;
          } else {
            r = 56 + patch * 52 + micro * 20;
            g = 86 + patch * 62 + micro * 22;
            b = 46 + patch * 32 + micro * 14;
          }
          elev = f * 0.7 + micro * 0.3;
        }
        const idx = (y * W + x) * 4;
        d[idx]     = Math.max(0, Math.min(255, Math.round(r)));
        d[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
        d[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
        d[idx + 3] = 255;
        hData[y * W + x] = elev;
      }
    }
    ctx.putImageData(img, 0, 0);
    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(isCity ? 54 : 42, isCity ? 54 : 42);
    map.anisotropy = aniso;
    map.encoding = THREE.sRGBEncoding;

    const normalMap = heightToNormalTexture(hData, W, H, isCity ? 1.6 : 2.5, isCity ? 54 : 42, isCity ? 54 : 42, aniso);
    return { map, normalMap };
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
      } else if (mode === 'dusk') {
        // GTA 6 Vice City Golden-Magenta Sunset Environment
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#131d4a');
        g.addColorStop(0.24, '#363274');
        g.addColorStop(0.42, '#c84b7a');
        g.addColorStop(0.49, '#ff884b');
        g.addColorStop(0.52, '#ffce73');
        g.addColorStop(0.56, '#362338');
        g.addColorStop(1.0, '#14121d');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // Blazing low sunset sun
        const sg = ctx.createRadialGradient(360, 122, 4, 360, 122, 62);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.22, '#fff0b3');
        sg.addColorStop(0.55, 'rgba(255, 120, 65, 0.55)');
        sg.addColorStop(1, 'rgba(255, 80, 110, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(360, 122, 62, 0, Math.PI * 2); ctx.fill();

        // Sunlit warm cloud bands
        ctx.fillStyle = 'rgba(255, 200, 150, 0.42)';
        ctx.fillRect(20, 74, 180, 10);
        ctx.fillRect(230, 86, 220, 12);
        ctx.fillStyle = 'rgba(255, 130, 180, 0.35)';
        ctx.fillRect(90, 96, 260, 8);
      } else {
        // Night Metropolis / Coastal Neon Reflection Environment
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0.0, '#070d1c');
        g.addColorStop(0.28, '#101d38');
        g.addColorStop(0.46, '#233054');
        g.addColorStop(0.50, '#3e2d5c');
        g.addColorStop(0.54, '#131926');
        g.addColorStop(1.0, '#07090f');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // Moonlight glow
        const mg = ctx.createRadialGradient(370, 68, 4, 370, 68, 48);
        mg.addColorStop(0, '#ffffff');
        mg.addColorStop(0.3, '#cfe6ff');
        mg.addColorStop(1, 'rgba(130, 180, 255, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(370, 68, 48, 0, Math.PI * 2); ctx.fill();

        // City skyline neon reflection bands along horizon (reflected vividly on car flanks!)
        const neonCols = ['#00f5d4', '#ff4d8d', '#38bdf8', '#ffb703', '#e879f9', '#ffffff'];
        const rng = mulberry32(8088);
        for (let i = 0; i < 48; i++) {
          ctx.fillStyle = neonCols[i % neonCols.length];
          ctx.globalAlpha = 0.45 + rng() * 0.5;
          const bx = rng() * W;
          const bw = 6 + rng() * 24;
          const bh = 6 + rng() * 22;
          ctx.fillRect(bx, 126 - bh, bw, bh);
        }
        ctx.globalAlpha = 1.0;
        // Overhead highway light streaks
        ctx.fillStyle = 'rgba(220, 242, 255, 0.72)';
        for (let x = 24; x < W; x += 64) ctx.fillRect(x, 42, 26, 5);
      }

      const equirect = new THREE.CanvasTexture(c);
      equirect.mapping = THREE.EquirectangularReflectionMapping;
      equirect.encoding = THREE.sRGBEncoding;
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
      uDusk: { value: 0.0 },      // 0 = Night, 1 = GTA 6 Golden-Magenta Dusk
      uIsCity: { value: 1.0 },    // 1 = Neon horizon glow, 0 = Crisp alpine starry night
      uSunDir: { value: new THREE.Vector3(0.55, 0.24, -0.78).normalize() }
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

          // ---- NIGHT PALETTE ----
          vec3 nightZenith = mix(vec3(0.015, 0.025, 0.065), vec3(0.022, 0.032, 0.082), uIsCity);
          vec3 nightMid    = mix(vec3(0.045, 0.075, 0.145), vec3(0.065, 0.088, 0.175), uIsCity);
          vec3 nightHoriz  = mix(vec3(0.085, 0.135, 0.215), vec3(0.24, 0.11, 0.26), uIsCity);
          vec3 nightCityRim = mix(vec3(0.04, 0.14, 0.20), vec3(0.05, 0.42, 0.48), uIsCity);

          vec3 nightCol = mix(nightZenith, nightMid, smoothstep(0.65, 0.08, h));
          nightCol = mix(nightCol, nightHoriz, horizon * 0.82);
          float cityAzimuth = 0.5 + 0.5 * sin(atan(dir.x, dir.z + 0.00001) * 3.0 + 0.8);
          nightCol += mix(nightCityRim, vec3(0.55, 0.16, 0.36), cityAzimuth) * lowGlow * (0.28 + 0.48 * uIsCity);

          // ---- GTA 6 VICE CITY GOLDEN-MAGENTA DUSK PALETTE ----
          vec3 duskZenith = vec3(0.07, 0.11, 0.32);
          vec3 duskMid    = vec3(0.46, 0.20, 0.44);
          vec3 duskHoriz  = vec3(1.02, 0.42, 0.24);
          vec3 duskCol = mix(duskZenith, duskMid, smoothstep(0.68, 0.14, h));
          duskCol = mix(duskCol, duskHoriz, horizon);

          vec3 sky = mix(nightCol, duskCol, uDusk);

          // ---- SUN / MOON + ATMOSPHERIC MIE SCATTERING CORONA ----
          vec3 celDir = normalize(mix(vec3(0.52, 0.36, -0.77), uSunDir, uDusk));
          float mu = max(dot(dir, celDir), 0.0);
          float mieHalo = pow(mu, mix(22.0, 9.0, uDusk)) * mix(0.32, 0.78, uDusk);
          float tightCorona = pow(mu, mix(180.0, 90.0, uDusk)) * mix(0.85, 1.35, uDusk);
          float disk = smoothstep(mix(0.9986, 0.9978, uDusk), mix(0.9994, 0.9991, uDusk), mu);

          vec3 moonTint = vec3(0.76, 0.87, 1.0);
          vec3 sunTint  = vec3(1.0, 0.62, 0.28);
          vec3 celTint = mix(moonTint, sunTint, uDusk);
          sky += celTint * mieHalo + mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 0.88, 0.62), uDusk) * tightCorona;
          sky += mix(vec3(1.3, 1.35, 1.45), vec3(2.4, 1.9, 1.2), uDusk) * disk;

          // ---- CRISP TWINKLING STARFIELD + MILKY WAY BAND (NIGHT) ----
          if (dir.y > 0.02) {
            float nightVis = (1.0 - uDusk * 0.88) * smoothstep(0.02, 0.28, dir.y);
            // Milky way galactic band
            float mwBand = exp(-pow(dir.x * 0.65 + dir.z * 0.45 - dir.y * 0.4 + 0.15, 2.0) * 14.0);
            float mwCloud = fbm(dir.xz * 5.0 + vec2(2.4, 1.1));
            sky += vec3(0.10, 0.14, 0.24) * mwBand * mwCloud * nightVis * (1.2 - 0.5 * uIsCity);

            // Multi-scale crisp stars
            vec2 sUv = dir.xz / (dir.y + 0.32) * 125.0;
            vec2 sId = floor(sUv);
            vec2 sF = fract(sUv) - 0.5;
            float rnd = hash21(sId);
            if (rnd > 0.965) {
              float dStar = length(sF);
              float twinkle = 0.72 + 0.28 * sin(uTime * (2.2 + rnd * 5.0) + rnd * 90.0);
              float star = smoothstep(0.16, 0.02, dStar) * twinkle * ((rnd - 0.965) / 0.035);
              vec3 starCol = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.90, 0.74), fract(rnd * 31.7));
              sky += starCol * star * 1.45 * nightVis;
            }
          }

          // ---- VOLUMETRIC DRIFTING MULTI-LAYER CLOUDS WITH SILVER-LINING ----
          if (dir.y > 0.015) {
            vec2 cloudUv = dir.xz / (dir.y + 0.19) * 1.15;
            vec2 wind1 = vec2(uTime * 0.011, uTime * 0.004);
            vec2 wind2 = vec2(-uTime * 0.006, uTime * 0.009);
            float nA = fbm(cloudUv + wind1);
            float nB = fbm(cloudUv * 2.1 + wind2 + vec2(nA * 0.65));
            float density = smoothstep(0.46, 0.80, nA * 0.65 + nB * 0.35);
            float horizonFade = smoothstep(0.015, 0.22, dir.y);
            float cAlpha = density * horizonFade * 0.78;

            // Directional lighting across clouds (sunlit fiery undersides at dusk, moon silver-lining at night!)
            float cloudLit = pow(mu, 4.0) * 0.85 + 0.15;
            vec3 cDarkNight = mix(vec3(0.04, 0.06, 0.12), vec3(0.10, 0.07, 0.16), uIsCity);
            vec3 cLitNight  = mix(vec3(0.28, 0.38, 0.56), vec3(0.32, 0.38, 0.58), uIsCity);
            vec3 cDarkDusk  = vec3(0.22, 0.14, 0.30);
            vec3 cLitDusk   = vec3(1.35, 0.64, 0.34);

            vec3 cBase = mix(cDarkNight, cDarkDusk, uDusk);
            vec3 cRim  = mix(cLitNight, cLitDusk, uDusk);
            float edgeGlow = smoothstep(0.85, 0.35, density) * cloudLit;
            vec3 cloudCol = mix(cBase, cRim, clamp(edgeGlow + (1.0 - nB) * 0.35, 0.0, 1.0));
            sky = mix(sky, cloudCol, cAlpha);
          }

          // Ground hemisphere bounce so lower horizon never looks cut off
          if (dir.y < 0.0) {
            vec3 groundBounce = mix(vec3(0.03, 0.045, 0.08), vec3(0.16, 0.10, 0.16), uDusk);
            sky = mix(sky, groundBounce, smoothstep(0.0, -0.18, dir.y));
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });

    const mesh = new THREE.Mesh(new THREE.SphereGeometry(2800, 40, 24), mat);
    mesh.frustumCulled = false;
    return { mesh, uniforms };
  }

  /* =========================================================================
     4. GLSL REAL-TIME ANIMATED WATER / OCEAN / LAKE SHADER
     ========================================================================= */
  function createPhotorealWaterMaterial() {
    const uniforms = {
      uTime: { value: 0 },
      uDusk: { value: 0.0 },
      uIsCity: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.24, -0.78).normalize() },
      uFogColor: { value: new THREE.Color(0x0d1526) },
      uFogDensity: { value: 0.00024 }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: false,
      vertexShader: /* glsl */`
        uniform float uTime;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          // Subtle physical swell
          wp.y += sin(wp.x * 0.045 + uTime * 1.4) * 0.12 + cos(wp.z * 0.055 - uTime * 1.1) * 0.10;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uDusk;
        uniform float uIsCity;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vWorldPos;

        float wave(vec2 p, float t) {
          float w = 0.0;
          w += sin(p.x * 0.18 + t * 1.6 + cos(p.y * 0.12)) * 0.45;
          w += sin(p.y * 0.26 - t * 2.1 + sin(p.x * 0.19)) * 0.35;
          w += sin((p.x + p.y) * 0.42 + t * 2.8) * 0.22;
          w += cos((p.x * 0.72 - p.y * 0.64) - t * 3.4) * 0.14;
          return w;
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float e = 0.35;
          float h0 = wave(p, uTime);
          float hx = wave(p + vec2(e, 0.0), uTime);
          float hz = wave(p + vec2(0.0, e), uTime);
          vec3 N = normalize(vec3((h0 - hx) * 0.26, 1.0, (h0 - hz) * 0.26));

          vec3 V = normalize(cameraPosition - vWorldPos);
          float NdotV = max(dot(N, V), 0.0);
          float fresnel = 0.04 + 0.96 * pow(1.0 - NdotV, 4.2);

          vec3 deepCol = mix(vec3(0.015, 0.045, 0.095), vec3(0.03, 0.075, 0.14), uDusk);
          vec3 skyReflNight = mix(vec3(0.07, 0.14, 0.26), vec3(0.14, 0.16, 0.30), uIsCity);
          vec3 skyReflDusk  = vec3(0.75, 0.34, 0.38);
          vec3 reflCol = mix(skyReflNight, skyReflDusk, uDusk);

          // Shimmering neon skyline reflections across city bay water!
          if (uIsCity > 0.5) {
            float shimmer1 = pow(max(0.0, sin(p.x * 0.035 + N.x * 16.0)), 6.0);
            float shimmer2 = pow(max(0.0, cos(p.z * 0.042 + N.z * 16.0)), 6.0);
            reflCol += vec3(0.0, 0.82, 0.78) * shimmer1 * 0.32 * (1.0 - uDusk * 0.4);
            reflCol += vec3(0.95, 0.24, 0.55) * shimmer2 * 0.28 * (1.0 - uDusk * 0.35);
          }

          vec3 col = mix(deepCol, reflCol, fresnel);

          // Specular moon/sun glitter path on ripples
          vec3 L = normalize(mix(vec3(0.52, 0.36, -0.77), uSunDir, uDusk));
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 180.0);
          float broadSpec = pow(max(dot(N, H), 0.0), 28.0);
          vec3 specTint = mix(vec3(0.78, 0.90, 1.0), vec3(1.0, 0.74, 0.38), uDusk);
          col += specTint * (spec * 2.2 + broadSpec * 0.38);

          // Exponential squared fog matching Three.js FogExp2
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    return { mat, uniforms };
  }

  /* =========================================================================
     5. WET-AFTER-RAIN ASPHALT ROAD SHADER ENHANCEMENT (DYNAMIC REFLECTION BOUNCE)
     ========================================================================= */
  function enhanceWetRoadMaterial(roadMat) {
    const uniforms = {
      uTime: { value: 0 },
      uDusk: { value: 0.0 },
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
          uniform float uIsCity;
          uniform vec3 uCarPos;
          uniform vec3 uCarFwd;
          uniform float uBrakeIntensity;
          uniform vec3 uBoostColor;
          uniform float uBoostIntensity;
          varying vec3 vApexRoadWorld;
        `)
        .replace('#include <tonemapping_fragment>', /* glsl */`
          {
            // Wetness inversely proportional to sampled roughnessFactor (puddles have roughness ~0.05!)
            float wetness = clamp((0.52 - roughnessFactor) * 2.4, 0.0, 1.0);
            vec3 viewDirW = normalize(cameraPosition - vApexRoadWorld);
            float grazing = pow(1.0 - clamp(viewDirW.y, 0.0, 1.0), 3.4);

            // Real-time sky + neon horizon reflections dancing inside wet asphalt puddles (true linear HDR space!)
            vec3 nightRefl = mix(vec3(0.06, 0.13, 0.26), vec3(0.08, 0.20, 0.34), uIsCity);
            vec3 duskRefl  = vec3(0.88, 0.36, 0.28);
            vec3 envRefl   = mix(nightRefl, duskRefl, uDusk);

            if (uIsCity > 0.5) {
              float streakA = pow(0.5 + 0.5 * sin(vApexRoadWorld.x * 0.085 + vApexRoadWorld.z * 0.055), 5.0);
              float streakB = pow(0.5 + 0.5 * cos(vApexRoadWorld.z * 0.092 - vApexRoadWorld.x * 0.048), 5.0);
              envRefl += vec3(0.0, 0.85, 0.80) * streakA * 0.62 * (1.0 - uDusk * 0.45);
              envRefl += vec3(1.05, 0.20, 0.58) * streakB * 0.56 * (1.0 - uDusk * 0.40);
            }
            gl_FragColor.rgb += envRefl * wetness * (0.18 + 0.82 * grazing) * 0.55;

            // Dynamic wet-asphalt reflection bounce from the player car's headlights, taillights & nitro!
            vec3 toFrag = vApexRoadWorld - uCarPos;
            float distSq = dot(toFrag, toFrag);
            if (distSq < 1800.0) {
              float fwdDot = dot(toFrag, uCarFwd);
              float sideDist = length(toFrag - uCarFwd * fwdDot);
              if (fwdDot > 1.5 && fwdDot < 44.0) {
                float beamFalloff = exp(-fwdDot * 0.072) * exp(-sideDist * sideDist / (4.0 + fwdDot * 0.85));
                gl_FragColor.rgb += vec3(1.05, 1.08, 1.15) * beamFalloff * (0.28 + wetness * 0.72);
              }
              if (fwdDot < 2.2 && fwdDot > -18.0) {
                float rearFalloff = exp(-max(0.0, -fwdDot) * 0.24) * exp(-sideDist * sideDist * 0.14);
                gl_FragColor.rgb += vec3(1.25, 0.08, 0.12) * rearFalloff * (0.24 + uBrakeIntensity * 0.65) * (0.35 + wetness * 1.25);
                if (uBoostIntensity > 0.05) {
                  gl_FragColor.rgb += uBoostColor * rearFalloff * uBoostIntensity * (0.50 + wetness * 1.35);
                }
              }
            }
          }
          #include <tonemapping_fragment>
        `);
    };
    roadMat.customProgramCacheKey = () => 'apex-wet-road-v2';
    return uniforms;
  }

  /* =========================================================================
     6. ZERO-DEPENDENCY MULTI-PASS HDR BLOOM + FILMIC COLOR GRADING PIPELINE
     ========================================================================= */
  class ApexPostFX {
    constructor(renderer, width, height) {
      this.renderer = renderer;
      this.enabled = true;
      this.bloomStrength = 0.62;
      this.exposure = 1.08;
      this.speedFactor = 0.0;
      this.boostFactor = 0.0;
      this.duskFactor = 0.0;
      this.garageMode = 0.0;
      this.supported = false;

      try {
        const gl = renderer.getContext();
        const isWebGL2 = (typeof WebGL2RenderingContext !== 'undefined') && (gl instanceof WebGL2RenderingContext);
        // MUST explicitly enable EXT_color_buffer_float / EXT_color_buffer_half_float before rendering to HalfFloatType!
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
        const rtOpts = {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          type: rtType,
          depthBuffer: true,
          stencilBuffer: false
        };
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

        // Pass 1: Smooth-knee HDR bright threshold extraction
        this.brightMat = new THREE.ShaderMaterial({
          uniforms: {
            tDiffuse: { value: null },
            uThreshold: { value: this.isHDR ? 0.85 : 0.72 },
            uKnee: { value: 0.35 }
          },
          depthTest: false, depthWrite: false,
          vertexShader: baseVS,
          fragmentShader: /* glsl */`
            uniform sampler2D tDiffuse;
            uniform float uThreshold;
            uniform float uKnee;
            varying vec2 vUv;
            void main() {
              vec3 c = texture2D(tDiffuse, vUv).rgb;
              float br = max(c.r, max(c.g, c.b));
              float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
              rq = (rq * rq) / (4.0 * uKnee + 0.0001);
              float weight = max(rq, br - uThreshold) / max(br, 0.0001);
              // Cap ultra-hot fireflies cleanly
              vec3 outC = min(c * weight, vec3(6.0));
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

        // Pass 3: Filmic ACES Composite + Dual Bloom + Speed Radial Chromatic Aberration + Color Grade + Vignette + Dither
        this.compMat = new THREE.ShaderMaterial({
          uniforms: {
            tScene: { value: null },
            tBloomTight: { value: null },
            tBloomWide: { value: null },
            uBloomStrength: { value: this.bloomStrength },
            uExposure: { value: this.exposure },
            uSpeed: { value: 0.0 },
            uBoost: { value: 0.0 },
            uDusk: { value: 0.0 },
            uGarage: { value: 0.0 }
          },
          depthTest: false, depthWrite: false,
          vertexShader: baseVS,
          fragmentShader: /* glsl */`
            uniform sampler2D tScene;
            uniform sampler2D tBloomTight;
            uniform sampler2D tBloomWide;
            uniform float uBloomStrength;
            uniform float uExposure;
            uniform float uSpeed;
            uniform float uBoost;
            uniform float uDusk;
            uniform float uGarage;
            varying vec2 vUv;

            vec3 acesFilm(vec3 x) {
              const float a = 2.51;
              const float b = 0.03;
              const float c = 2.43;
              const float d = 0.59;
              const float e = 0.14;
              return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
            }

            void main() {
              vec2 center = vUv - 0.5;
              float dist = length(center);

              // Subtle speed & nitro peripheral chromatic aberration + light radial motion streak
              float caAmt = (uSpeed * 0.0014 + uBoost * 0.0042) * smoothstep(0.18, 0.72, dist) * (1.0 - uGarage);
              vec2 dir = center * caAmt;
              vec3 sceneCol;
              if (caAmt > 0.00015) {
                sceneCol.r = texture2D(tScene, vUv + dir).r;
                sceneCol.g = texture2D(tScene, vUv).g;
                sceneCol.b = texture2D(tScene, vUv - dir).b;
                // Subtle 2-tap peripheral radial motion blur during nitro boost
                if (uBoost > 0.1) {
                  vec2 mDir = center * uBoost * 0.011 * smoothstep(0.24, 0.75, dist);
                  vec3 blurTap = 0.5 * (texture2D(tScene, vUv - mDir).rgb + texture2D(tScene, vUv - mDir * 2.0).rgb);
                  sceneCol = mix(sceneCol, blurTap, uBoost * 0.28);
                }
              } else {
                sceneCol = texture2D(tScene, vUv).rgb;
              }

              vec3 bTight = texture2D(tBloomTight, vUv).rgb;
              vec3 bWide  = texture2D(tBloomWide, vUv).rgb;
              float bScale = uBloomStrength * (1.0 + uBoost * 0.28 - uGarage * 0.25);
              vec3 hdr = sceneCol + (bTight * 0.55 + bWide * 0.65) * bScale;

              // Filmic exposure + ACES tone mapping
              vec3 col = acesFilm(hdr * uExposure);

              // Subtle GTA-6-inspired cinema color grading (cool shadows, lush warm/cyan highlights)
              float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
              vec3 shadowTint = mix(vec3(0.95, 0.98, 1.05), vec3(1.03, 0.95, 1.04), uDusk);
              vec3 hiTint     = mix(vec3(1.02, 1.01, 0.98), vec3(1.06, 0.99, 0.93), uDusk);
              col *= mix(shadowTint, hiTint, smoothstep(0.12, 0.78, lum));

              // Gentle vibrance boost without clipping skin/paint
              col = mix(vec3(lum), col, 1.12);

              // Filmic lens vignette
              float vig = 1.0 - smoothstep(0.46, 0.98, dist) * (0.28 + uBoost * 0.12);
              col *= vig;

              // Convert linear -> sRGB
              col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));

              // Interleaved Gradient Noise micro-dither to abolish 8-bit sky/fog banding
              float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
              col += (ign - 0.5) / 255.0;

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
      // Render scene linearly into HDR buffer (Composite pass handles ACES + sRGB!)
      r.toneMapping = THREE.NoToneMapping;
      r.outputEncoding = THREE.LinearEncoding;

      r.setRenderTarget(this.sceneRT);
      if (!this._verifiedFBO) {
        this._verifiedFBO = true;
        const gl = r.getContext();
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
      r.clear();
      r.render(scene, camera);

      // Pass 1: Bright pass -> bloomA (half res)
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

      // Pass 3: Wide atmospheric bloom on quarter res (2 ping-pong passes)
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

      // Pass 4: Final Filmic Composite to Screen
      this.quadMesh.material = this.compMat;
      this.compMat.uniforms.tScene.value = this.sceneRT.texture;
      this.compMat.uniforms.tBloomTight.value = this.bloomA.texture;
      this.compMat.uniforms.tBloomWide.value = this.bloomWideB.texture;
      this.compMat.uniforms.uBloomStrength.value = this.bloomStrength;
      this.compMat.uniforms.uExposure.value = this.exposure;
      this.compMat.uniforms.uSpeed.value = this.speedFactor;
      this.compMat.uniforms.uBoost.value = this.boostFactor;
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
    createMetallicFlakeNormalMap,
    createCarbonPBR,
    createAlcantaraPBR,
    createTirePBR,
    createRotorPBR,
    createWetAsphaltSuite,
    createBuildingFacadeSuites,
    createPhotorealGroundSuite,
    createRichBillboards,
    createContactShadowTexture,
    createLightHaloTexture,
    createShowroomFloorPBR,
    buildPhotorealEnvMap,
    createPhotorealSkyDome,
    createPhotorealWaterMaterial,
    enhanceWetRoadMaterial,
    ApexPostFX
  };
})();
