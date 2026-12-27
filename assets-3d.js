/* =========================================================================
   APEX STRIKE 3D — REAL PBR 3D ASSET PIPELINE (v29.0 · GLB ARSENAL)
   - Loads 25 Verified Local CC0 / CC-BY-4.0 GLB 3D Models via THREE.GLTFLoader
   - Zero-Error Async Wave Preload + Auto-Normalization + Axis Alignment
   - Upgrades Unlit/Flat Attachment Materials to Machined Parkerized Steel PBR
   - Automatic Hot-Swap Callbacks for Viewmodels, World Drops, Boss & Shop!
   ========================================================================= */
(() => {
  'use strict';

  const MODEL_MANIFEST = {
    // Wave 1: 4 Studio Hard-Surface Multi-Mesh CC0 PBR Firearms (3DModelsCC0 / BoQsc CC0-1.0)
    // Verified binary bounds: all 4 point straight down -Z (rotY: 0); vmOff calibrated to exact top-rail height!
    w0: {
      url: 'assets/models/w_pistol.glb', rotY: 0, sideRotY: -Math.PI * 0.5,
      vmLen: 0.27, vmOff: [0, -0.032, -0.075], dropLen: 0.34,
      shopLen: 0.36, shopRot: [0.08, -Math.PI * 0.5 + 0.34, 0]
    },
    w1: {
      url: 'assets/models/w_ar.glb', rotY: 0, sideRotY: -Math.PI * 0.5,
      vmLen: 0.80, vmOff: [0, -0.006, -0.28], dropLen: 0.96,
      shopLen: 0.66, shopRot: [0.06, -Math.PI * 0.5 + 0.28, 0],
      opticHideNodes: ['Sight', 'Sight_2', 'Switch1', 'Switch2']
    },
    w2: {
      url: 'assets/models/w_shotgun.glb', rotY: 0, sideRotY: -Math.PI * 0.5,
      vmLen: 0.88, vmOff: [0, -0.003, -0.30], dropLen: 1.02,
      shopLen: 0.68, shopRot: [0.06, -Math.PI * 0.5 + 0.26, 0]
    },
    w3: {
      url: 'assets/models/w_sniper.glb', rotY: 0, sideRotY: -Math.PI * 0.5,
      vmLen: 1.06, vmOff: [0, 0.036, -0.36], dropLen: 1.18,
      shopLen: 0.72, shopRot: [0.06, -Math.PI * 0.5 + 0.24, 0],
      alwaysHideNodes: ['Scope']
    },
    // Note: w4 (RPG-7) uses our crisp multi-part hard-surface machined PBR launcher in weapons-hd.js!

    // Wave 1B: 4 Photorealistic PBR Tactical Gear & Utilities
    u_frag:   { url: 'assets/models/u_frag.glb',   rotY: 0.3,  shopLen: 0.26, shopRot: [0.14, 0.45, -0.08] },
    u_recon:  { url: 'assets/models/u_recon.glb',  rotY: 0.0,  shopLen: 0.28, shopRot: [0.10, -0.45, 0] },
    g_medkit: { url: 'assets/models/g_medkit.glb', rotY: 0.0,  shopLen: 0.30, shopRot: [0.22, -0.48, 0] },
    g_armor:  { url: 'assets/models/g_armor.glb',  rotY: 0.0,  shopLen: 0.31, shopRot: [0.12, -0.38, 0] },

    // Wave 2: 14 Real CC0 3D Weapon Attachment GLBs (Quaternius + Kenney CC0)
    p_suppressor:  { url: 'assets/models/p_suppressor.glb',  shopLen: 0.34, shopRot: [0.16, -0.42, 0.06], steelTint: 0x22262c, rough: 0.38, metal: 0.78 },
    p_compensator: { url: 'assets/models/p_compensator.glb', shopLen: 0.30, shopRot: [0.18, -0.46, 0.06], steelTint: 0x3b414a, rough: 0.32, metal: 0.84 },
    p_flashhider:  { url: 'assets/models/p_flashhider.glb',  shopLen: 0.28, shopRot: [0.16, -0.48, 0.05], steelTint: 0x2a2f36, rough: 0.36, metal: 0.82 },
    p_muzzlebrake: { url: 'assets/models/p_muzzlebrake.glb', shopLen: 0.32, shopRot: [0.18, -0.46, 0.06], steelTint: 0x30363f, rough: 0.34, metal: 0.85 },
    p_reddot:      { url: 'assets/models/p_reddot.glb',      shopLen: 0.28, shopRot: [0.16, -0.46, 0.02], steelTint: 0x252930, rough: 0.40, metal: 0.72 },
    p_holo:        { url: 'assets/models/p_reddot.glb',      shopLen: 0.30, shopRot: [0.18, -0.38, 0.02], steelTint: 0x6f6048, rough: 0.48, metal: 0.45 },
    p_acog4x:      { url: 'assets/models/p_acog4x.glb',      shopLen: 0.32, shopRot: [0.15, -0.44, 0.02], steelTint: 0x5c5140, rough: 0.42, metal: 0.58 },
    p_scope8x:     { url: 'assets/models/p_scope8x.glb',     shopLen: 0.35, shopRot: [0.14, -0.40, 0.02], steelTint: 0x20242a, rough: 0.36, metal: 0.76 },
    p_scope16x:    { url: 'assets/models/p_scope8x.glb',     shopLen: 0.38, shopRot: [0.12, -0.36, 0.02], steelTint: 0x2c3038, rough: 0.30, metal: 0.84, scaleXYZ: [1.18, 1.04, 1.04] },
    p_vgrip:       { url: 'assets/models/p_vgrip.glb',       shopLen: 0.27, shopRot: [0.16, -0.52, 0.0],  steelTint: 0x23262b, rough: 0.62, metal: 0.32 },
    p_laser:       { url: 'assets/models/p_laser.glb',       shopLen: 0.27, shopRot: [0.18, -0.50, 0.04], steelTint: 0x6c5e49, rough: 0.46, metal: 0.48 },
    p_bipod:       { url: 'assets/models/p_bipod.glb',       shopLen: 0.31, shopRot: [0.14, -0.52, 0.0],  steelTint: 0x2a2f37, rough: 0.38, metal: 0.78 },
    p_tacstock:    { url: 'assets/models/p_tacstock.glb',    shopLen: 0.32, shopRot: [0.12, -0.42, 0.0],  steelTint: 0x262a31, rough: 0.56, metal: 0.38 },
    p_extmag:      { url: 'assets/models/p_extmag.glb',      shopLen: 0.28, shopRot: [0.12, -0.50, -0.10], steelTint: 0x4b4437, rough: 0.52, metal: 0.42 },
    p_quickmag:    { url: 'assets/models/p_quickmag.glb',    shopLen: 0.27, shopRot: [0.18, -0.48, 0.0],  steelTint: 0x262b32, rough: 0.42, metal: 0.72 },
    p_drum:        { url: 'assets/models/p_drum.glb',        shopLen: 0.30, shopRot: [0.18, -0.52, 0.0],  steelTint: 0x23272e, rough: 0.40, metal: 0.76 },

    // Wave 2B: World Combat Props (Combat Helmet & ★5 Attack Helicopter Gunship!)
    p_helmet:  { url: 'assets/models/p_helmet.glb',  rotY: 0, dropLen: 0.30 },
    boss_heli: { url: 'assets/models/boss_heli.glb', rotY: 0, dropLen: 16.5 }
  };

  const rawCache = new Map();       // url -> parsed gltf.scene template
  const keyReady = new Set();       // loaded manifest keys
  const pendingUrl = new Map();     // url -> Promise<scene|null>
  const listeners = new Set();      // callbacks(key)
  let loader = null;
  let preloadStarted = false;

  function getLoader() {
    if (loader) return loader;
    if (typeof THREE !== 'undefined' && typeof THREE.GLTFLoader === 'function') {
      loader = new THREE.GLTFLoader();
    }
    return loader;
  }

  function enhanceMaterials(root, spec) {
    if (!root) return;
    root.traverse(obj => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map(m => {
        if (!m) return m;
        // Attachment GLBs without photo textures -> upgrade to machined cold-rolled steel PBR!
        if (spec && spec.steelTint && !m.map) {
          const baseCol = (m.color && typeof m.color.getHex === 'function') ? m.color.getHex() : spec.steelTint;
          // Blend original palette subtlety with dark industrial steel tint so details stay crisp
          const c = new THREE.Color(spec.steelTint);
          if (baseCol !== 0xffffff && baseCol !== 0xcccccc && baseCol !== 0x808080) {
            c.lerp(new THREE.Color(baseCol), 0.35);
          }
          return new THREE.MeshStandardMaterial({
            color: c,
            roughness: spec.rough !== undefined ? spec.rough : 0.38,
            metalness: spec.metal !== undefined ? spec.metal : 0.74,
            envMapIntensity: 1.35
          });
        }
        // Full textured PBR GLBs (sint-3d weapons/gear & mint helicopter): keep textures, sharpen anisotropy & PBR response!
        const cloned = m.clone ? m.clone() : m;
        if (cloned.isMeshBasicMaterial && cloned.map) {
          const std = new THREE.MeshStandardMaterial({
            map: cloned.map,
            roughness: 0.45,
            metalness: 0.45,
            envMapIntensity: 1.2
          });
          if (std.map) { std.map.anisotropy = 8; std.map.encoding = THREE.sRGBEncoding; }
          return std;
        }
        if (cloned.map) {
          cloned.map.anisotropy = 8;
          cloned.map.encoding = THREE.sRGBEncoding;
        }
        if (cloned.normalMap) cloned.normalMap.anisotropy = 4;
        if (typeof cloned.envMapIntensity === 'number') cloned.envMapIntensity = 1.25;
        cloned.needsUpdate = true;
        return cloned;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });
  }

  function loadUrl(url) {
    if (rawCache.has(url)) return Promise.resolve(rawCache.get(url));
    if (pendingUrl.has(url)) return pendingUrl.get(url);
    const ld = getLoader();
    if (!ld) return Promise.resolve(null);

    const p = new Promise(resolve => {
      try {
        ld.load(
          url,
          gltf => {
            const sc = gltf && gltf.scene ? gltf.scene : null;
            if (sc) rawCache.set(url, sc);
            resolve(sc);
          },
          undefined,
          () => resolve(null)
        );
      } catch (e) {
        resolve(null);
      }
    });
    pendingUrl.set(url, p);
    return p;
  }

  function loadKey(key) {
    const spec = MODEL_MANIFEST[key];
    if (!spec) return Promise.resolve(false);
    return loadUrl(spec.url).then(sc => {
      if (!sc) return false;
      const first = !keyReady.has(key);
      keyReady.add(key);
      if (first) {
        listeners.forEach(fn => { try { fn(key); } catch (e) {} });
      }
      return true;
    });
  }

  function preloadAll() {
    if (preloadStarted) return;
    preloadStarted = true;
    // Wave 1: 4 Studio Hard-Surface PBR Weapons + 4 Tactical Gear/Utilities load immediately!
    const wave1 = ['w0', 'w1', 'w2', 'w3', 'u_frag', 'u_recon', 'g_medkit', 'g_armor'];
    const wave2 = Object.keys(MODEL_MANIFEST).filter(k => !wave1.includes(k));
    wave1.forEach(k => loadKey(k));
    setTimeout(() => wave2.forEach(k => loadKey(k)), 220);
  }

  // Clone a loaded GLB normalized cleanly to exact targetMaxDim meters, centered & axis-aligned!
  function cloneNormalized(key, opts = {}) {
    const spec = MODEL_MANIFEST[key];
    if (!spec) return null;
    const tpl = rawCache.get(spec.url);
    if (!tpl) return null;

    const clone = tpl.clone(true);
    enhanceMaterials(clone, spec);

    const wrapper = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(clone);

    // Optional axis scale adjustment (e.g. elongated 16x sniper optic)
    const sxyz = opts.scaleXYZ || spec.scaleXYZ;
    if (sxyz) clone.scale.set(sxyz[0], sxyz[1], sxyz[2]);

    // Compute exact bounding box BEFORE normalization
    const box = new THREE.Box3().setFromObject(inner);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
    const targetLen = opts.targetLen || spec.dropLen || spec.shopLen || 0.5;
    const scale = targetLen / maxDim;

    clone.position.sub(center);
    inner.scale.setScalar(scale);

    // Apply requested rotation (e.g., rotY = Math.PI for all 5 sint-3d weapons to point down -Z!)
    const rotY = opts.rotY !== undefined ? opts.rotY : (spec.rotY || 0);
    if (rotY) inner.rotation.y = rotY;
    if (opts.rotX) inner.rotation.x = opts.rotX;
    if (opts.rotZ) inner.rotation.z = opts.rotZ;

    if (opts.offset) {
      inner.position.set(opts.offset[0] || 0, opts.offset[1] || 0, opts.offset[2] || 0);
    }

    wrapper.add(inner);
    wrapper.userData.assetKey = key;
    if (spec.alwaysHideNodes && spec.alwaysHideNodes.length) {
      const alwaysSet = new Set(spec.alwaysHideNodes);
      clone.traverse(o => { if (o.name && alwaysSet.has(o.name)) o.visible = false; });
    }
    if (spec.opticHideNodes && spec.opticHideNodes.length) {
      const hideSet = new Set(spec.opticHideNodes);
      const opticNodes = [];
      clone.traverse(o => { if (o.name && hideSet.has(o.name)) opticNodes.push(o); });
      wrapper.userData.opticHideNodes = opticNodes;
    }
    return wrapper;
  }

  function has(key) {
    const spec = MODEL_MANIFEST[key];
    return !!(spec && rawCache.has(spec.url));
  }

  function onAssetReady(fn) {
    if (typeof fn !== 'function') return;
    listeners.add(fn);
    // Immediately notify for any already-cached keys
    keyReady.forEach(k => { try { fn(k); } catch (e) {} });
  }

  window.ApexAssets3D = {
    MANIFEST: MODEL_MANIFEST,
    preloadAll,
    loadKey,
    has,
    cloneNormalized,
    onAssetReady,
    getLoadedCount: () => keyReady.size
  };
})();
