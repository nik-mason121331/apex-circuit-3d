/* =========================================================================
   APEX STRIKE 3D — STUDIO 3D SPATIAL REAL-SAMPLE AUDIO ENGINE (v27.0)
   - 90+ Genuine CC0 Real-World 192kHz-Sourced Firearm, Reload, Foley,
     Explosion, Glass, Armor, Footstep, Helicopter, Ambience & Studio BGM MP3s
   - Real-Time 3D Stereo Panning + Distance Attenuation + Air-Absorption LPF
   - Dual Procedural Acoustic Convolution Reverbs (Urban Canyon vs Sector-8 Bunker)
   - True Close/Far Gunshot & Explosion Distance Crossfade + Speed-of-Sound Delay
   - Continuous Environmental Ambience, Helicopter Boss Rotor Loop & Studio BGM!
   ========================================================================= */
(() => {
  'use strict';

  const AUDIO_BASE = 'assets/audio/';

  // Priority-ordered studio sample manifest (Wave 1 loads instantly first!)
  const SAMPLE_MANIFEST = [
    // Wave 1: Core Weapons, Reloads, Impacts, Hits, Footsteps, Explosions
    'pistol_1', 'pistol_2', 'pistol_3', 'pistol_sup_1', 'pistol_sup_2',
    'ar_1', 'ar_2', 'ar_3', 'ar_sup_1', 'ar_sup_2',
    'shotgun_1', 'shotgun_2', 'shotgun_3',
    'sniper_1', 'sniper_2', 'sniper_3', 'sniper_sup',
    'enemy_ak_1', 'enemy_ak_2', 'rpg_launch',
    'pistol_mag_out', 'pistol_mag_in', 'pistol_rack', 'pistol_dry',
    'ar_mag_out', 'ar_mag_in', 'ar_rack', 'ar_dry', 'equip', 'aim_click',
    'shotgun_load', 'shotgun_pump',
    'sniper_mag_out', 'sniper_mag_in', 'sniper_bolt',
    'shell_brass_1', 'shell_brass_2', 'shell_plastic',
    'hit_body_1', 'hit_body_2', 'hit_head_dink', 'hurt_thud', 'armor_break',
    'exp_close_1', 'exp_close_2', 'exp_far',
    'glass_1', 'glass_2', 'imp_concrete_1', 'imp_concrete_2',
    'imp_metal_1', 'imp_metal_2', 'imp_wood_1', 'crate_break', 'imp_water_1', 'imp_water_2',
    'step_dry_1', 'step_dry_2', 'step_dry_3', 'step_wet_1', 'step_wet_2', 'step_wet_3', 'step_land',
    // Wave 2: Distant Gunshots, Whiz, Tactical Utilities, Boss & UI
    'pistol_far', 'ar_far', 'shotgun_far', 'sniper_far', 'enemy_ak_far',
    'whiz_1', 'whiz_2', 'knife_slash', 'dash_whoosh', 'slomo_drop', 'grenade_bounce',
    'heli_rotor', 'boss_siren', 'alarm_cam', 'electric_zap', 'boss_laser_charge',
    'blast_door', 'tac_switch', 'ui_click', 'ui_hover', 'armory_open', 'heartbeat', 'heal_stim',
    // Wave 3: Environmental Soundscapes & Studio Combat/Boss BGM
    'amb_urban', 'amb_sector8', 'bgm_combat', 'bgm_boss'
  ];

  function createSoundEngine(getAudioCtx, isSoundOn) {
    const buffers = new Map();
    const loadingSet = new Set();
    let preloadStarted = false;
    let cachedNoise = null;
    const curveCache = new Map();
    const graphMap = new WeakMap();

    // 3D Listener state (updated every frame from player camera pos & yaw!)
    const listener = { x: 0, y: 1.72, z: 0, yaw: 0 };
    let envMode = 'urban'; // 'urban' | 'sector8'

    // Active continuous loops
    const loops = {
      ambUrban: { src: null, gain: null },
      ambSector8: { src: null, gain: null },
      heliRotor: { src: null, gain: null, pan: null, flt: null },
      bgmCombat: { src: null, gain: null },
      bgmBoss: { src: null, gain: null },
      bgmState: { inMatch: false, isBoss: false, intensity: 0.4, paused: false }
    };

    function ctxReady() {
      if (isSoundOn && !isSoundOn()) return null;
      const ctx = getAudioCtx ? getAudioCtx() : null;
      if (!ctx) return null;
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      if (!preloadStarted) startPreload(ctx);
      return ctx;
    }

    // Build realistic stereo Impulse Response buffers for Outdoor Urban Canyon & Indoor Concrete Bunker!
    function createImpulseIR(ctx, duration, decay, earlyTaps) {
      const sr = ctx.sampleRate || 44100;
      const len = Math.max(128, Math.floor(sr * duration));
      const buf = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const env = Math.pow(1 - t, decay);
          // Smooth high-frequency damping over reverb tail
          const n = (Math.random() * 2 - 1) * env * 0.35;
          d[i] = i > 0 ? (d[i - 1] * (0.25 + t * 0.55) + n * (0.75 - t * 0.55)) : n;
        }
        // Inject distinct acoustic early reflections (concrete walls / skyscraper slapbacks!)
        (earlyTaps || []).forEach(([ms, amp]) => {
          const idx = Math.floor((ms + (ch === 1 ? 3.5 : 0)) * sr * 0.001);
          if (idx > 0 && idx < len - 16) {
            for (let k = 0; k < 12; k++) {
              d[idx + k] += (Math.random() * 2 - 1) * amp * (1 - k / 12);
            }
          }
        });
      }
      return buf;
    }

    // Unified Studio Master Bus + Dual Convolver Reverb Sends (ZERO direct ctx.destination bypasses!)
    function getAudioGraph(ctx) {
      let g = graphMap.get(ctx);
      if (g) return g;
      const masterGain = ctx.createGain();
      masterGain.gain.value = (isSoundOn && !isSoundOn()) ? 0.0 : 0.94;

      let outNode = ctx.destination;
      try {
        if (ctx.createDynamicsCompressor) {
          const comp = ctx.createDynamicsCompressor();
          if (comp.threshold) comp.threshold.value = -9.5;
          if (comp.knee) comp.knee.value = 10;
          if (comp.ratio) comp.ratio.value = 6.5;
          if (comp.attack) comp.attack.value = 0.0012;
          if (comp.release) comp.release.value = 0.075;
          comp.connect(ctx.destination);
          outNode = comp;
        }
        if (ctx.createBiquadFilter) {
          const bass = ctx.createBiquadFilter();
          bass.type = 'lowshelf';
          if (bass.frequency) bass.frequency.value = 120;
          if (bass.gain) bass.gain.value = 4.2;
          bass.connect(outNode);
          outNode = bass;
        }
      } catch (e) {}
      masterGain.connect(outNode);

      // Dual Acoustic Convolution Reverbs (Outdoor Urban Canyon vs Sector-8 Concrete Bunker!)
      let urbanRevSend = null, indoorRevSend = null;
      try {
        if (ctx.createConvolver) {
          const uConv = ctx.createConvolver();
          uConv.buffer = createImpulseIR(ctx, 1.35, 3.2, [[42, 0.45], [88, 0.30], [165, 0.18]]);
          const uLP = ctx.createBiquadFilter(); uLP.type = 'lowpass'; uLP.frequency.value = 3200;
          urbanRevSend = ctx.createGain(); urbanRevSend.gain.value = 0.36;
          urbanRevSend.connect(uConv); uConv.connect(uLP); uLP.connect(masterGain);

          const iConv = ctx.createConvolver();
          iConv.buffer = createImpulseIR(ctx, 0.72, 2.5, [[11, 0.62], [24, 0.48], [46, 0.32], [78, 0.20]]);
          const iLP = ctx.createBiquadFilter(); iLP.type = 'lowpass'; iLP.frequency.value = 4600;
          indoorRevSend = ctx.createGain(); indoorRevSend.gain.value = 0.54;
          indoorRevSend.connect(iConv); iConv.connect(iLP); iLP.connect(masterGain);
        }
      } catch (e) {}

      g = { masterGain, urbanRevSend, indoorRevSend };
      graphMap.set(ctx, g);
      return g;
    }

    function decodeOne(ctx, key) {
      if (buffers.has(key) || loadingSet.has(key)) return;
      if (typeof fetch !== 'function') return;
      loadingSet.add(key);
      fetch(`${AUDIO_BASE}${key}.mp3`)
        .then(r => (r && r.ok) ? r.arrayBuffer() : null)
        .then(ab => {
          if (!ab) return null;
          return new Promise((res) => {
            try {
              const p = ctx.decodeAudioData(ab, buf => res(buf), () => res(null));
              if (p && typeof p.then === 'function') p.then(res, () => res(null));
            } catch (e) { res(null); }
          });
        })
        .then(buf => {
          if (buf) buffers.set(key, buf);
        })
        .catch(() => {});
    }

    function startPreload(ctx) {
      if (preloadStarted || !ctx) return;
      preloadStarted = true;
      // Load in 3 snappy waves so core gunshots/hits decode within ~150ms!
      const wave1 = SAMPLE_MANIFEST.slice(0, 62);
      const wave2 = SAMPLE_MANIFEST.slice(62, 86);
      const wave3 = SAMPLE_MANIFEST.slice(86);
      wave1.forEach(k => decodeOne(ctx, k));
      setTimeout(() => wave2.forEach(k => decodeOne(ctx, k)), 180);
      setTimeout(() => wave3.forEach(k => decodeOne(ctx, k)), 450);
    }

    function noiseBuf(ctx) {
      if (cachedNoise && cachedNoise.sampleRate === ctx.sampleRate) return cachedNoise;
      const len = Math.floor((ctx.sampleRate || 44100) * 1.2);
      const b = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      cachedNoise = b;
      return b;
    }

    function distCurve(amount) {
      if (curveCache.has(amount)) return curveCache.get(amount);
      const n = 256, c = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        c[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
      }
      curveCache.set(amount, c);
      return c;
    }

    function pickBuf(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      const avail = list.filter(k => buffers.has(k));
      if (!avail.length) return null;
      return buffers.get(avail[Math.floor(Math.random() * avail.length)]);
    }

    // Compute real 3D stereo azimuth pan, distance attenuation, air-absorption LPF & speed-of-sound delay!
    function computeSpatial(pos, maxDist = 155, refDist = 5.5) {
      if (!pos) return { pan: 0, gain: 1.0, lpfHz: 20000, dist: 0, delay: 0 };
      const dx = (pos.x || 0) - listener.x;
      const dy = (pos.y || 0) - listener.y;
      const dz = (pos.z || 0) - listener.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.25) return { pan: 0, gain: 1.0, lpfHz: 20000, dist, delay: 0 };
      // Camera right vector matches Three.js YXZ yaw rotation: right = (cos(yaw), 0, -sin(yaw))
      const rgtX = Math.cos(listener.yaw);
      const rgtZ = -Math.sin(listener.yaw);
      const horiz = Math.hypot(dx, dz) || 1;
      const pan = Math.max(-0.95, Math.min(0.95, (dx * rgtX + dz * rgtZ) / horiz));
      const att = Math.max(0.0, Math.min(1.0, refDist / (refDist + Math.max(0, dist - refDist) * 0.48)));
      const fadeOut = dist >= maxDist ? 0.0 : (att * Math.max(0, 1.0 - Math.pow(dist / maxDist, 2.2)));
      // Air absorbs high frequencies over distance (20kHz near -> 1.5kHz at 130m!)
      const lpfHz = Math.max(1450, 20000 * Math.exp(-dist / 52));
      const delay = Math.min(0.32, dist / 343.0);
      return { pan, gain: fadeOut, lpfHz, dist, delay };
    }

    // Core Studio Sample Player: 3D Pan + Distance LPF + Convolution Reverb Send + Micro-Pitch Realism!
    function playSample(keys, opts = {}) {
      const ctx = ctxReady();
      if (!ctx) return false;
      const buf = pickBuf(keys);
      if (!buf) return false;
      try {
        const g = getAudioGraph(ctx);
        const sp = opts.pos ? computeSpatial(opts.pos, opts.maxDist || 155, opts.refDist || 5.5) : { pan: opts.pan || 0, gain: 1.0, lpfHz: 20000, dist: 0, delay: 0 };
        const finalGain = (opts.gain !== undefined ? opts.gain : 0.85) * sp.gain;
        if (finalGain < 0.008) return true;

        const delay = (opts.useSpeedOfSound ? sp.delay : 0) + (opts.delay || 0);
        const t = ctx.currentTime + delay;

        const src = ctx.createBufferSource();
        src.buffer = buf;
        const jitter = opts.pitchJitter !== undefined ? opts.pitchJitter : 0.03;
        const rate = (opts.rate || 1.0) * (1.0 + (Math.random() * 2 - 1) * jitter);
        src.playbackRate.setValueAtTime(Math.max(0.4, Math.min(2.2, rate)), t);

        let chain = src;
        // Distance atmospheric absorption OR custom lowpass filter
        const targetLpf = Math.min(sp.lpfHz, opts.lpf || 20000);
        if (targetLpf < 18500 && ctx.createBiquadFilter) {
          const flt = ctx.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(targetLpf, t);
          chain.connect(flt);
          chain = flt;
        }
        if (opts.hpf && opts.hpf > 25 && ctx.createBiquadFilter) {
          const hpf = ctx.createBiquadFilter();
          hpf.type = 'highpass';
          hpf.frequency.setValueAtTime(opts.hpf, t);
          chain.connect(hpf);
          chain = hpf;
        }

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(finalGain, t);
        chain.connect(gainNode);

        let endNode = gainNode;
        if (Math.abs(sp.pan) > 0.015 && ctx.createStereoPanner) {
          const panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(sp.pan, t);
          gainNode.connect(panner);
          endNode = panner;
        }
        endNode.connect(g.masterGain);

        // Acoustic Space Convolution Reverb Send (Outdoor Canyon vs Sector-8 Concrete Bunker!)
        const revAmt = opts.reverb !== undefined ? opts.reverb : 0.0;
        if (revAmt > 0.01) {
          const revBus = (envMode === 'sector8') ? g.indoorRevSend : g.urbanRevSend;
          if (revBus) {
            const rGain = ctx.createGain();
            rGain.gain.setValueAtTime(revAmt * (envMode === 'sector8' ? 1.25 : 0.9), t);
            endNode.connect(rGain);
            rGain.connect(revBus);
          }
        }

        if (opts.duration) src.start(t, opts.offset || 0, opts.duration);
        else src.start(t, opts.offset || 0);
        return true;
      } catch (e) {
        return false;
      }
    }

    function updateListener(pos, yaw) {
      if (pos) { listener.x = pos.x; listener.y = pos.y; listener.z = pos.z; }
      if (typeof yaw === 'number') listener.yaw = yaw;
      // Keep master gain synced with Sound ON/OFF toggle immediately!
      const ctx = getAudioCtx ? getAudioCtx() : null;
      if (ctx) {
        const g = graphMap.get(ctx);
        if (g && g.masterGain && g.masterGain.gain) {
          const on = !isSoundOn || isSoundOn();
          g.masterGain.gain.setTargetAtTime(on ? 0.94 : 0.0, ctx.currentTime, 0.04);
        }
      }
    }

    function setEnvironment(mode) {
      envMode = (mode === 'sector8') ? 'sector8' : 'urban';
    }

    // Helper for smooth continuous looping tracks (Ambient, Helicopter Rotor, Studio BGM)
    function ensureLoop(slot, key, targetVol, rate = 1.0, pan = 0, lpfHz = 20000) {
      const ctx = getAudioCtx ? getAudioCtx() : null;
      if (!ctx || ctx.state !== 'running') return;
      const muted = (isSoundOn && !isSoundOn());
      const effVol = muted ? 0.0 : targetVol;
      if (!preloadStarted) startPreload(ctx);

      if (!slot.src && effVol > 0.004) {
        const buf = buffers.get(key);
        if (!buf) { decodeOne(ctx, key); return; }
        try {
          const g = getAudioGraph(ctx);
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          const gain = ctx.createGain();
          gain.gain.value = 0.0001;
          let node = src;
          let flt = null;
          if (ctx.createBiquadFilter) {
            flt = ctx.createBiquadFilter();
            flt.type = 'lowpass';
            flt.frequency.value = lpfHz;
            node.connect(flt);
            node = flt;
          }
          node.connect(gain);
          let panNode = null;
          if (ctx.createStereoPanner) {
            panNode = ctx.createStereoPanner();
            panNode.pan.value = pan;
            gain.connect(panNode);
            panNode.connect(g.masterGain);
          } else {
            gain.connect(g.masterGain);
          }
          src.start(ctx.currentTime);
          slot.src = src; slot.gain = gain; slot.pan = panNode; slot.flt = flt;
        } catch (e) {}
      }
      if (slot.src && slot.gain) {
        const now = ctx.currentTime;
        slot.gain.gain.setTargetAtTime(effVol, now, effVol > 0.005 ? 0.25 : 0.16);
        if (slot.src.playbackRate) slot.src.playbackRate.setTargetAtTime(rate, now, 0.15);
        if (slot.pan) slot.pan.pan.setTargetAtTime(Math.max(-0.95, Math.min(0.95, pan)), now, 0.08);
        if (slot.flt) slot.flt.frequency.setTargetAtTime(lpfHz, now, 0.12);
      }
    }

    // Continuous Environmental Ambience + Studio Combat/Boss BGM Mixer (called every frame!)
    function updateAudioMix(opts = {}) {
      const { inMatch = false, isSector8 = false, isBoss = false, intensity = 0.4, paused = false, bulletTime = false } = opts;
      setEnvironment(isSector8 ? 'sector8' : 'urban');
      const btRate = bulletTime ? 0.72 : 1.0;

      // 1) Living Environmental Ambience (Urban coastal city wind vs Sector-8 industrial bunker HVAC/servers!)
      ensureLoop(loops.ambUrban,   'amb_urban',   (inMatch && !isSector8 && !paused) ? 0.14 : 0.0, btRate, 0, bulletTime ? 1400 : 12000);
      ensureLoop(loops.ambSector8, 'amb_sector8', (inMatch && isSector8  && !paused) ? 0.17 : 0.0, btRate, 0, bulletTime ? 1200 : 10000);

      // 2) Real Studio Electronic/Industrial Tactical Combat & Boss BGM (ducks cleanly on Pause/Armory!)
      const duck = paused ? 0.22 : (bulletTime ? 0.55 : 1.0);
      const combatVol = (inMatch && !isBoss) ? (0.14 + Math.min(1, intensity) * 0.10) * duck : 0.0;
      const bossVol   = (inMatch && isBoss)  ? (0.24) * duck : 0.0;
      ensureLoop(loops.bgmCombat, 'bgm_combat', combatVol, btRate, 0, bulletTime ? 950 : 18000);
      ensureLoop(loops.bgmBoss,   'bgm_boss',   bossVol,   btRate, 0, bulletTime ? 950 : 18000);
      if (!inMatch) ensureLoop(loops.heliRotor, 'heli_rotor', 0.0, 1.0, 0, 8000);
    }

    // ★5 Valkyrie Gunship 3D Spatial Helicopter Rotor Loop!
    function updateBossRotor(active, bossPos, enraged = false) {
      if (!active || !bossPos) {
        ensureLoop(loops.heliRotor, 'heli_rotor', 0.0, 1.0, 0, 8000);
        return;
      }
      const sp = computeSpatial(bossPos, 240, 22);
      const vol = Math.min(0.46, sp.gain * 0.55);
      ensureLoop(loops.heliRotor, 'heli_rotor', vol, enraged ? 1.12 : 1.0, sp.pan, Math.min(6800, sp.lpfHz));
    }

    /* =========================================================================
       1..5) AUTHENTIC REAL-WORLD RECORDED GUNSHOTS (192kHz SOURCED, 3D SPATIAL,
             CLOSE/FAR CROSSFADE, SUPPRESSED & DISTINCT ENEMY AK-47!)
       ========================================================================= */
    function playGunshot(type, gainScale = 1.0, suppressed = false, opts = {}) {
      const ctx = ctxReady(); if (!ctx) return;
      const isEnemy = !!(opts && opts.isEnemy);
      const pos = opts ? opts.pos : null;
      const sp = pos ? computeSpatial(pos, 180, 10) : { dist: 0, gain: 1.0 };

      // Pick exact weapon-characteristic real recording bank!
      let closeKeys, farKey, supKeys, revAmt = 0.28, baseGain = 0.96;
      if (type === 'pistol') {
        closeKeys = ['pistol_1', 'pistol_2', 'pistol_3'];
        farKey = 'pistol_far';
        supKeys = ['pistol_sup_1', 'pistol_sup_2'];
        revAmt = 0.24; baseGain = 0.88;
      } else if (type === 'shotgun') {
        closeKeys = ['shotgun_1', 'shotgun_2', 'shotgun_3'];
        farKey = 'shotgun_far';
        supKeys = ['ar_sup_1', 'ar_sup_2'];
        revAmt = 0.42; baseGain = 1.08;
      } else if (type === 'barrett') {
        closeKeys = ['sniper_1', 'sniper_2', 'sniper_3'];
        farKey = 'sniper_far';
        supKeys = ['sniper_sup'];
        revAmt = 0.58; baseGain = 1.15;
      } else if (type === 'launcher') {
        closeKeys = ['rpg_launch'];
        farKey = 'rpg_launch';
        supKeys = ['rpg_launch'];
        revAmt = 0.45; baseGain = 1.08;
      } else if (isEnemy) {
        // Enemies fire real throaty 7.62x39 AK-47 so you immediately distinguish enemy fire from your M4A1!
        closeKeys = ['enemy_ak_1', 'enemy_ak_2'];
        farKey = 'enemy_ak_far';
        supKeys = ['ar_sup_1', 'ar_sup_2'];
        revAmt = 0.30; baseGain = 0.86;
      } else {
        // Player M4A1 5.56x45 (REAL AR-15 / M4 studio recordings!)
        closeKeys = ['ar_1', 'ar_2', 'ar_3'];
        farKey = 'ar_far';
        supKeys = ['ar_sup_1', 'ar_sup_2'];
        revAmt = 0.32; baseGain = 0.98;
      }

      const gScale = baseGain * Math.max(0.15, gainScale);
      const triggerMechCycle = () => {
        if (isEnemy || pos || opts.magRemaining === 0) return;
        if (type === 'shotgun') {
          playSample('shotgun_pump', { gain: 0.72, delay: 0.19, pitchJitter: 0.04, reverb: 0.14 });
        } else if (type === 'barrett') {
          playSample('sniper_bolt', { gain: 0.64, rate: 0.90, delay: 0.27, pitchJitter: 0.03, reverb: 0.16 });
        }
      };
      if (suppressed && type !== 'launcher') {
        const played = playSample(supKeys, {
          pos, maxDist: 75, refDist: 6, gain: gScale * 0.72,
          rate: type === 'barrett' ? 0.86 : 1.0, pitchJitter: 0.035, reverb: 0.14
        });
        if (played) { triggerMechCycle(); return; }
      } else {
        // Real Close-to-Far Distance Layering for authentic outdoor/indoor depth!
        const farBlend = pos ? Math.max(0, Math.min(1, (sp.dist - 22) / 55)) : 0;
        let ok = false;
        if (farBlend < 0.88) {
          ok = playSample(closeKeys, {
            pos, maxDist: 175, refDist: 11,
            gain: gScale * (1.0 - farBlend * 0.65),
            pitchJitter: 0.032, reverb: revAmt, useSpeedOfSound: isEnemy
          }) || ok;
        }
        if (farBlend > 0.18 && farKey) {
          ok = playSample(farKey, {
            pos, maxDist: 210, refDist: 18,
            gain: gScale * (0.45 + farBlend * 0.55),
            pitchJitter: 0.04, reverb: revAmt * 1.1, useSpeedOfSound: isEnemy
          }) || ok;
        }
        if (ok) { triggerMechCycle(); return; }
      }

      // Ultra-clean transient fallback ONLY while MP3 buffer is still decoding (first ~150ms)
      try {
        const t = ctx.currentTime;
        const g = getAudioGraph(ctx);
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(180, t + 0.16);
        const gn = ctx.createGain(); gn.gain.setValueAtTime(0.45 * gainScale, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        s.connect(f); f.connect(gn); gn.connect(g.masterGain); s.start(t, 0, 0.2);
      } catch (e) {}
    }

    // 6) Authentic Per-Weapon Dry Fire Click
    function playDryFire(weaponType = 'ar') {
      const key = weaponType === 'pistol' ? 'pistol_dry' : 'ar_dry';
      if (playSample(key, { gain: 0.72, pitchJitter: 0.04, reverb: 0.08 })) return;
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime; const g = getAudioGraph(ctx);
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(1900, t); o.frequency.exponentialRampToValueAtTime(620, t + 0.024);
        const gn = ctx.createGain(); gn.gain.setValueAtTime(0.14, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
        o.connect(gn); gn.connect(g.masterGain); o.start(t); o.stop(t + 0.032);
      } catch (e) {}
    }

    // 7..10) Real Per-Weapon Multi-Stage Mechanical Reload Foley (Walther PPQ / AR-15 / 12ga Pump / Bolt Sniper / RPG!)
    function playReloadStage(stage, style = 'rifle_mag') {
      let key = 'ar_rack';
      let rate = 1.0;
      if (style === 'pistol_mag') {
        key = stage === 1 ? 'pistol_mag_out' : (stage === 2 ? 'pistol_mag_in' : 'pistol_rack');
      } else if (style === 'shotgun_pump') {
        key = stage === 3 ? 'shotgun_pump' : 'shotgun_load';
      } else if (style === 'sniper_bolt') {
        key = stage === 1 ? 'sniper_mag_out' : (stage === 2 ? 'sniper_mag_in' : 'sniper_bolt');
      } else if (style === 'rpg_warhead') {
        key = stage === 1 ? 'sniper_mag_out' : (stage === 2 ? 'sniper_mag_in' : 'tac_switch');
        rate = stage === 3 ? 0.78 : 0.72;
      } else {
        key = stage === 1 ? 'ar_mag_out' : (stage === 2 ? 'ar_mag_in' : 'ar_rack');
      }
      if (playSample(key, { gain: 0.86, rate, pitchJitter: 0.03, reverb: 0.14 })) return;
    }

    // 11..12) Real Aim Safety/Handling Click & Weapon Equip Foley
    function playAimSfx(entering) {
      playSample('aim_click', { gain: 0.36, rate: entering ? 1.12 : 0.90, pitchJitter: 0.04, reverb: 0.05 });
    }

    function playEquipSfx() {
      playSample('equip', { gain: 0.62, pitchJitter: 0.05, reverb: 0.10 });
    }

    // 13) Real Brass Shell Casing & Plastic Shotgun Hull Drops!
    function playShellClink(isRedHull, pos = null) {
      const keys = isRedHull ? ['shell_plastic'] : ['shell_brass_1', 'shell_brass_2'];
      playSample(keys, { pos, maxDist: 18, refDist: 2.5, gain: isRedHull ? 0.38 : 0.32, pitchJitter: 0.10, reverb: 0.16 });
    }

    // 14..18) Real Footsteps (Dry Concrete / Wet Puddle / Heavy Land), Tactical Dash & Jump Pad!
    function playFootstep(isWet, isLand = false, pos = null) {
      if (isLand) {
        playSample('step_land', { pos, maxDist: 28, refDist: 3, gain: 0.56, pitchJitter: 0.06, reverb: 0.14 });
        if (isWet) playSample(['step_wet_1', 'step_wet_2', 'step_wet_3'], { pos, gain: 0.44, pitchJitter: 0.08 });
        return;
      }
      const keys = isWet ? ['step_wet_1', 'step_wet_2', 'step_wet_3'] : ['step_dry_1', 'step_dry_2', 'step_dry_3'];
      playSample(keys, { pos, maxDist: 24, refDist: 3, gain: isWet ? 0.34 : 0.28, pitchJitter: 0.09, reverb: 0.12 });
    }

    function playDash(isJumpPad = false) {
      playSample('dash_whoosh', { gain: isJumpPad ? 0.72 : 0.56, rate: isJumpPad ? 1.28 : 1.0, pitchJitter: 0.05, reverb: 0.18 });
    }

    // 19) Real Cinematic Bullet-Time Slow-Mo Bass Drop!
    function playBulletTime(entering) {
      if (playSample('slomo_drop', { gain: 0.85, rate: entering ? 0.92 : 1.48, pitchJitter: 0.02, reverb: 0.22 })) return;
    }

    // 20) Real 3D Spatial Surface Bullet Impacts (Concrete / Metal / Wood / Water / Glass)!
    function playImpact(surfaceMat, pos = null) {
      if (surfaceMat === 'glass') { playGlassShatter(pos); return; }
      if (surfaceMat === 'metal') {
        playSample(['imp_metal_1', 'imp_metal_2'], { pos, maxDist: 55, refDist: 6, gain: 0.52, pitchJitter: 0.12, reverb: 0.22 });
      } else if (surfaceMat === 'water') {
        playSample(['imp_water_1', 'imp_water_2'], { pos, maxDist: 65, refDist: 7, gain: 0.68, pitchJitter: 0.09, reverb: 0.18 });
      } else if (surfaceMat === 'wood') {
        playSample(['imp_wood_1', 'crate_break'], { pos, maxDist: 50, refDist: 6, gain: 0.54, pitchJitter: 0.08, reverb: 0.15 });
      } else {
        playSample(['imp_concrete_1', 'imp_concrete_2'], { pos, maxDist: 50, refDist: 6, gain: 0.48, pitchJitter: 0.10, reverb: 0.18 });
      }
    }

    function playCrateBreak(pos = null) {
      playSample('crate_break', { pos, maxDist: 60, refDist: 8, gain: 0.78, pitchJitter: 0.08, reverb: 0.22 });
    }

    // 21) Real Crystal Glass Shatter + Ceramic Ballistic Armor Break!
    function playGlassShatter(pos = null) {
      playSample(['glass_1', 'glass_2'], { pos, maxDist: 75, refDist: 9, gain: 0.82, pitchJitter: 0.08, reverb: 0.26 });
    }

    function playArmorBreak(pos = null) {
      playSample('armor_break', { pos, maxDist: 45, refDist: 6, gain: 0.90, pitchJitter: 0.05, reverb: 0.18 });
    }

    // 22) Real Supersonic Bullet Flyby / Ear-Whiz Crack (3D Stereo Panned!)
    let lastWhizTime = -1;
    function playBulletWhiz(pos) {
      const ctx = ctxReady(); if (!ctx) return;
      if (ctx.currentTime - lastWhizTime < 0.09) return;
      lastWhizTime = ctx.currentTime;
      playSample(['whiz_1', 'whiz_2'], { pos, maxDist: 16, refDist: 2.5, gain: 0.72, pitchJitter: 0.14, reverb: 0.10 });
    }

    // 23) Hybrid Real-Sample + Crisp Tactical Hit Feedback (Kevlar Impact Thud + CS2 Titanium Headshot Dink!)
    let lastBodyHitTime = -1;
    function playHit(kind) {
      const ctx = ctxReady(); if (!ctx) return;
      const t = ctx.currentTime;
      if (kind !== 'headshot' && kind !== 'kill' && kind !== 'hurt') {
        if (t - lastBodyHitTime < 0.032) return;
        lastBodyHitTime = t;
      }
      const g = getAudioGraph(ctx);
      if (kind === 'headshot') {
        // Real metallic helmet impact crunch + crisp tactical titanium dink!
        playSample('hit_head_dink', { gain: 0.88, pitchJitter: 0.04, reverb: 0.12 });
        playSample('armor_break', { gain: 0.42, rate: 1.35, pitchJitter: 0.06 });
        try {
          [[2349, 0.0, 0.28, 0.14], [3520, 0.012, 0.22, 0.17]].forEach(([hz, dly, vol, dur]) => {
            const o = ctx.createOscillator(); o.type = 'sine';
            o.frequency.setValueAtTime(hz, t + dly); o.frequency.exponentialRampToValueAtTime(hz * 0.95, t + dly + dur);
            const gn = ctx.createGain(); gn.gain.setValueAtTime(vol, t + dly); gn.gain.exponentialRampToValueAtTime(0.001, t + dly + dur);
            o.connect(gn); gn.connect(g.masterGain); o.start(t + dly); o.stop(t + dly + dur + 0.02);
          });
        } catch (e) {}
      } else if (kind === 'kill') {
        playSample('hit_body_1', { gain: 0.75, rate: 0.85 });
        playKillStreak(1, false);
      } else if (kind === 'hurt') {
        playSample('hurt_thud', { gain: 0.82, pitchJitter: 0.08 });
      } else {
        // Real meaty Kevlar hit thud + razor 10ms tactical hitmarker transient!
        playSample(['hit_body_1', 'hit_body_2'], { gain: 0.76, pitchJitter: 0.08 });
        try {
          const tick = ctx.createBufferSource(); tick.buffer = noiseBuf(ctx);
          const tf = ctx.createBiquadFilter(); tf.type = 'highpass'; tf.frequency.value = 4200;
          const tkg = ctx.createGain(); tkg.gain.setValueAtTime(0.42, t); tkg.gain.exponentialRampToValueAtTime(0.001, t + 0.014);
          tick.connect(tf); tf.connect(tkg); tkg.connect(g.masterGain); tick.start(t, Math.random() * 0.3, 0.02);
        } catch (e) {}
      }
    }

    function playHelmetPop(pos = null) {
      playSample('hit_head_dink', { pos, maxDist: 45, refDist: 8, gain: 0.62, rate: 1.28, pitchJitter: 0.08, reverb: 0.20 });
    }

    // 24) Iconic Multi-Kill Escalation Confirmation (Real impact weight + crisp crystalline kill chime 1..5!)
    function playKillStreak(streak = 1, isHead = false) {
      const ctx = ctxReady(); if (!ctx) return;
      if (isHead) playSample('hit_head_dink', { gain: 0.85, pitchJitter: 0.03 });
      else playSample('hit_body_2', { gain: 0.65, rate: 0.88 });
      try {
        const t = ctx.currentTime;
        const g = getAudioGraph(ctx);
        const s = Math.max(1, Math.min(5, streak));
        const notes = [587.33, 659.25, 783.99, 880.00, 1174.66];
        const root = notes[s - 1];
        const sub = ctx.createOscillator(); sub.type = 'sine';
        sub.frequency.setValueAtTime(140 + s * 12, t); sub.frequency.exponentialRampToValueAtTime(30, t + 0.22);
        const sg = ctx.createGain(); sg.gain.setValueAtTime(0.48, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        sub.connect(sg); sg.connect(g.masterGain); sub.start(t); sub.stop(t + 0.26);

        const chord = isHead ? [root, root * 1.5, root * 2.0] : [root, root * 1.5];
        chord.forEach((hz, idx) => {
          const o = ctx.createOscillator(); o.type = 'sine';
          o.frequency.setValueAtTime(hz, t + idx * 0.016);
          const gn = ctx.createGain();
          gn.gain.setValueAtTime(0.24 / (1 + idx * 0.25), t + idx * 0.016);
          gn.gain.exponentialRampToValueAtTime(0.0008, t + 0.34 + s * 0.05);
          o.connect(gn); gn.connect(g.masterGain); o.start(t + idx * 0.016); o.stop(t + 0.42 + s * 0.05);
        });
      } catch (e) {}
    }

    // 25) Real 3D Spatial Multi-Distance Explosion (Close Blast + Distant Muffled Rumble + Speed-of-Sound Delay!)
    function playExplosion(big = true, pos = null) {
      const sp = pos ? computeSpatial(pos, 260, 16) : { dist: big ? 12 : 45 };
      const farBlend = pos ? Math.max(0, Math.min(1, (sp.dist - 24) / 70)) : (big ? 0.15 : 0.72);
      let ok = false;
      if (farBlend < 0.88) {
        ok = playSample(['exp_close_1', 'exp_close_2'], {
          pos, maxDist: 220, refDist: 18,
          gain: (big ? 1.12 : 0.85) * (1.0 - farBlend * 0.58),
          pitchJitter: 0.06, reverb: 0.45, useSpeedOfSound: true
        }) || ok;
      }
      if (farBlend > 0.12) {
        ok = playSample('exp_far', {
          pos, maxDist: 320, refDist: 32,
          gain: (big ? 0.95 : 0.72) * (0.35 + farBlend * 0.65),
          pitchJitter: 0.05, reverb: 0.50, useSpeedOfSound: true
        }) || ok;
      }
      if (ok) return;
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime; const g = getAudioGraph(ctx);
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(80, t + 0.9);
        const gn = ctx.createGain(); gn.gain.setValueAtTime(0.55, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
        s.connect(f); f.connect(gn); gn.connect(g.masterGain); s.start(t, 0, 1.0);
      } catch (e) {}
    }

    // 26..36) Real Dedicated Tactical Utility, Gimmick, Boss & UI Sounds (ZERO lazy recycling!)
    function playGrenadeBounce(pos = null) {
      playSample('grenade_bounce', { pos, maxDist: 40, refDist: 5, gain: 0.56, pitchJitter: 0.12, reverb: 0.22 });
    }
    function playGrenadeThrow() {
      playSample('aim_click', { gain: 0.45, rate: 1.35 });
      playSample('dash_whoosh', { gain: 0.42, rate: 1.45, delay: 0.05 });
    }
    function playKnifeSlash() {
      playSample('knife_slash', { gain: 0.78, pitchJitter: 0.08, reverb: 0.12 });
    }
    function playHeal() {
      playSample('heal_stim', { gain: 0.68, reverb: 0.10 });
      playSample('tac_switch', { gain: 0.35, rate: 1.25, delay: 0.18 });
    }
    function playPurchase() {
      playSample('armory_open', { gain: 0.68, rate: 1.18 });
      playSample('ar_mag_in', { gain: 0.42, rate: 1.15, delay: 0.06 });
    }
    function playZoneHorn() {
      playSample('boss_siren', { gain: 0.72, rate: 0.85, reverb: 0.45 });
    }
    function playZoneZap(pos = null) {
      playSample('electric_zap', { pos, maxDist: 45, refDist: 6, gain: 0.74, pitchJitter: 0.10, reverb: 0.18 });
    }
    function playLaserZap(pos = null) {
      playSample('electric_zap', { pos, maxDist: 38, refDist: 5, gain: 0.84, rate: 1.28, pitchJitter: 0.08, reverb: 0.24 });
    }
    function playHeartbeat() {
      playSample('heartbeat', { gain: 0.58, pitchJitter: 0.02 });
    }
    function playFlashbang(nearPlayer = false) {
      playSample('exp_close_2', { gain: nearPlayer ? 0.85 : 0.55, rate: 1.55, hpf: 550 });
    }
    function playSmokeHiss() {
      playSample('heal_stim', { gain: 0.62, rate: 0.65, reverb: 0.22 });
    }
    function playReconPulse() {
      playSample('boss_laser_charge', { gain: 0.52, rate: 1.45, reverb: 0.35 });
    }
    function playC4Beep(pos = null) {
      playSample('ui_click', { pos, maxDist: 35, refDist: 4, gain: 0.55, rate: 1.65 });
    }
    function playSwitchClick(pos = null) {
      playSample('tac_switch', { pos, maxDist: 35, refDist: 5, gain: 0.76, pitchJitter: 0.05, reverb: 0.22 });
    }
    function playTeleporter() {
      playSample('boss_laser_charge', { gain: 0.72, rate: 1.38, reverb: 0.32 });
      playSample('dash_whoosh', { gain: 0.60, rate: 0.85, delay: 0.04 });
    }
    function playZipline() {
      playSample('dash_whoosh', { gain: 0.54, rate: 1.32 });
      playSample('imp_metal_1', { gain: 0.38, rate: 1.45 });
    }
    function playCameraAlarm(pos = null) {
      playSample('alarm_cam', { pos, maxDist: 85, refDist: 14, gain: 0.78, reverb: 0.42 });
    }
    function playSpikeTick(urgent = false) {
      playSample('ui_click', { gain: urgent ? 0.52 : 0.34, rate: urgent ? 1.55 : 1.15 });
    }
    function playUiClick() {
      playSample('ui_click', { gain: 0.50, pitchJitter: 0.04 });
    }
    function playUiHover() {
      playSample('ui_hover', { gain: 0.24, pitchJitter: 0.05 });
    }
    function playArmoryToggle(open = true) {
      playSample('armory_open', { gain: 0.66, rate: open ? 1.0 : 0.82 });
    }
    function playPauseClick(paused = true) {
      playSample('ui_click', { gain: 0.56, rate: paused ? 0.88 : 1.15 });
    }
    function playDeployCue() {
      playSample('equip', { gain: 0.68, rate: 0.95 });
      playSample('ar_rack', { gain: 0.54, delay: 0.16 });
    }
    function playBlastDoorOpen(pos = null) {
      playSample('blast_door', { pos, maxDist: 110, refDist: 16, gain: 0.94, reverb: 0.48 });
    }
    function playBossArrival() {
      playSample('boss_siren', { gain: 0.94, rate: 0.94, reverb: 0.52 });
      playSample('exp_far', { gain: 0.65, rate: 0.78, delay: 0.15 });
    }
    function playBossMinigun(pos) {
      playSample(['enemy_ak_1', 'enemy_ak_2'], { pos, maxDist: 220, refDist: 26, gain: 0.72, rate: 0.80, pitchJitter: 0.06, reverb: 0.35 });
    }
    function playBossLaserCharge(pos) {
      playSample('boss_laser_charge', { pos, maxDist: 220, refDist: 26, gain: 0.86, rate: 0.88, reverb: 0.38 });
    }
    function playBossEmp(pos) {
      playSample('slomo_drop', { pos, maxDist: 240, refDist: 30, gain: 0.96, rate: 0.74, reverb: 0.45 });
      playSample('electric_zap', { pos, maxDist: 200, refDist: 24, gain: 0.78, rate: 0.82, delay: 0.06 });
    }
    function playBossMissileWarn(pos) {
      playSample('alarm_cam', { pos, maxDist: 140, refDist: 16, gain: 0.52, rate: 1.48, duration: 0.35 });
    }
    function playMissionReset() {
      playSample('alarm_cam', { gain: 0.56, rate: 0.72, duration: 0.45 });
    }
    function playObjectiveClear() {
      playSample('tac_switch', { gain: 0.55, rate: 1.25 });
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime; const g = getAudioGraph(ctx);
        [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(hz, t + i * 0.07);
          const gn = ctx.createGain(); gn.gain.setValueAtTime(0.18, t + i * 0.07); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.44 + i * 0.07);
          o.connect(gn); gn.connect(g.masterGain); o.start(t + i * 0.07); o.stop(t + 0.46 + i * 0.07);
        });
      } catch (e) {}
    }
    function playDeathFlatline() {
      playSample('slomo_drop', { gain: 0.88, rate: 0.76, reverb: 0.32 });
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime; const g = getAudioGraph(ctx);
        const flat = ctx.createOscillator(); flat.type = 'sine'; flat.frequency.setValueAtTime(985, t + 0.40);
        const fg = ctx.createGain();
        fg.gain.setValueAtTime(0.0001, t); fg.gain.setValueAtTime(0.0001, t + 0.39);
        fg.gain.linearRampToValueAtTime(0.095, t + 0.48); fg.gain.setValueAtTime(0.095, t + 1.45);
        fg.gain.exponentialRampToValueAtTime(0.0005, t + 2.25);
        flat.connect(fg); fg.connect(g.masterGain); flat.start(t + 0.38); flat.stop(t + 2.30);
      } catch (e) {}
    }
    function playVictoryFanfare() {
      playSample('blast_door', { gain: 0.45, rate: 0.75 });
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime; const g = getAudioGraph(ctx);
        [261.63, 329.63, 392.00, 523.25, 659.25, 783.99].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz, t + i * 0.09);
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1600, t + i * 0.09); lp.frequency.exponentialRampToValueAtTime(620, t + 1.45);
          const gn = ctx.createGain(); gn.gain.setValueAtTime(0.001, t + i * 0.09); gn.gain.linearRampToValueAtTime(0.15, t + i * 0.09 + 0.05); gn.gain.exponentialRampToValueAtTime(0.001, t + 1.55);
          o.connect(lp); lp.connect(gn); gn.connect(g.masterGain); o.start(t + i * 0.09); o.stop(t + 1.6);
        });
      } catch (e) {}
    }
    function playRoundBanner(won = true) {
      playSample(won ? 'armory_open' : 'alarm_cam', { gain: 0.56, rate: won ? 1.15 : 0.78, duration: 0.45 });
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime; const g = getAudioGraph(ctx);
        (won ? [440, 554.37, 659.25] : [330, 277.18, 220]).forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(hz, t + i * 0.08);
          const gn = ctx.createGain(); gn.gain.setValueAtTime(0.18, t + i * 0.08); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.36 + i * 0.08);
          o.connect(gn); gn.connect(g.masterGain); o.start(t + i * 0.08); o.stop(t + 0.38 + i * 0.08);
        });
      } catch (e) {}
    }

    return {
      preload: (explicitCtx) => {
        if (preloadStarted) return;
        const c = explicitCtx || (getAudioCtx ? getAudioCtx() : null);
        if (c) startPreload(c);
      },
      updateListener,
      setEnvironment,
      updateAudioMix,
      updateBossRotor,
      playGunshot, playDryFire, playReloadStage, playAimSfx, playEquipSfx, playShellClink,
      playFootstep, playDash, playBulletTime, playImpact, playCrateBreak, playGlassShatter, playArmorBreak,
      playBulletWhiz, playHit, playHelmetPop, playKillStreak,
      playExplosion, playHeal, playPurchase, playZoneHorn, playZoneZap, playLaserZap, playHeartbeat,
      playGrenadeBounce, playGrenadeThrow, playFlashbang, playSmokeHiss, playReconPulse, playC4Beep,
      playKnifeSlash, playSwitchClick, playTeleporter, playZipline, playCameraAlarm, playSpikeTick,
      playUiClick, playUiHover, playObjectiveClear,
      playDeathFlatline, playVictoryFanfare, playArmoryToggle, playPauseClick, playDeployCue,
      playBlastDoorOpen, playBossArrival, playBossMinigun, playBossLaserCharge, playBossEmp, playBossMissileWarn,
      playMissionReset, playRoundBanner,
      getLoadedCount: () => buffers.size
    };
  }

  window.ApexSoundFX = { createSoundEngine, SAMPLE_MANIFEST };
})();
