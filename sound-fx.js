/* =========================================================================
   APEX FPS — STUDIO MULTI-LAYER PROCEDURAL SOUND ENGINE (26 REALISTIC SFX)
   Combines multi-band filtered noise, waveshaper saturation, sub-bass punch,
   mechanical action clacks, and urban acoustic reverb tails!
   ========================================================================= */
(() => {
  'use strict';

  function createSoundEngine(getAudioCtx, isSoundOn) {
    let cachedNoise = null;
    const curveCache = new Map();

    function ctxReady() {
      if (isSoundOn && !isSoundOn()) return null;
      const ctx = getAudioCtx ? getAudioCtx() : null;
      if (!ctx) return null;
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      return ctx;
    }

    function noiseBuf(ctx) {
      if (cachedNoise && cachedNoise.sampleRate === ctx.sampleRate) return cachedNoise;
      const len = Math.floor(ctx.sampleRate * 1.6);
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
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

    // 1..5) MULTI-LAYER REALISTIC GUNSHOTS (Supports Authentic Tactical Suppressor Mode!)
    function playGunshot(type, gainScale = 1.0, suppressed = false) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const nBuf = noiseBuf(ctx);
        if (suppressed && type !== 'launcher') {
          // Authentic Tactical Suppressor Sound: High-pressure gas puff + crisp mechanical bolt cycle + tight sub thump!
          const master = ctx.createGain(); master.gain.setValueAtTime(0.36 * gainScale, t); master.connect(ctx.destination);
          const puff = ctx.createBufferSource(); puff.buffer = nBuf;
          const pf = ctx.createBiquadFilter(); pf.type = 'bandpass';
          pf.frequency.setValueAtTime(type === 'barrett' ? 1900 : 2800, t);
          pf.frequency.exponentialRampToValueAtTime(620, t + 0.095); pf.Q.value = 1.8;
          const pg = ctx.createGain(); pg.gain.setValueAtTime(0.95, t); pg.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
          puff.connect(pf); pf.connect(pg); pg.connect(master); puff.start(t, Math.random() * 0.4, 0.12);

          const thump = ctx.createOscillator(); thump.type = 'sine';
          thump.frequency.setValueAtTime(type === 'barrett' ? 140 : 185, t);
          thump.frequency.exponentialRampToValueAtTime(48, t + 0.065);
          const tg = ctx.createGain(); tg.gain.setValueAtTime(0.55, t); tg.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
          thump.connect(tg); tg.connect(master); thump.start(t); thump.stop(t + 0.08);

          const bolt = ctx.createOscillator(); bolt.type = 'square';
          bolt.frequency.setValueAtTime(2900, t + 0.015); bolt.frequency.exponentialRampToValueAtTime(1100, t + 0.042);
          const bg = ctx.createGain(); bg.gain.setValueAtTime(0.001, t); bg.gain.setValueAtTime(0.22, t + 0.015);
          bg.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
          bolt.connect(bg); bg.connect(master); bolt.start(t + 0.014); bolt.stop(t + 0.05);
          return;
        }
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.56 * gainScale, t);
        master.connect(ctx.destination);

        const P = {
          pistol:   { crackHz: 4400, crackDur: 0.026, blastHz: 2250, dur: 0.14, subStart: 185, subEnd: 40, mechHz: 3000, tail: 0.30, drive: 34 },
          ar:       { crackHz: 4000, crackDur: 0.032, blastHz: 1950, dur: 0.16, subStart: 162, subEnd: 34, mechHz: 2550, tail: 0.42, drive: 54 },
          shotgun:  { crackHz: 2700, crackDur: 0.048, blastHz: 1120, dur: 0.36, subStart: 132, subEnd: 24, mechHz: 1500, tail: 0.64, drive: 74 },
          barrett:  { crackHz: 3400, crackDur: 0.062, blastHz: 980,  dur: 0.54, subStart: 108, subEnd: 18, mechHz: 1850, tail: 1.15, drive: 94 },
          launcher: { crackHz: 1650, crackDur: 0.065, blastHz: 720,  dur: 0.66, subStart: 118, subEnd: 28, mechHz: 980,  tail: 0.78, drive: 48 }
        }[type] || { crackHz: 3800, crackDur: 0.028, blastHz: 1800, dur: 0.15, subStart: 140, subEnd: 35, mechHz: 2400, tail: 0.35, drive: 40 };

        // Layer 1: Supersonic Muzzle Transient Crack
        const crack = ctx.createBufferSource(); crack.buffer = nBuf;
        const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.setValueAtTime(P.crackHz, t); cf.Q.value = 1.3;
        const cg = ctx.createGain(); cg.gain.setValueAtTime(1.25, t); cg.gain.exponentialRampToValueAtTime(0.001, t + P.crackDur);
        crack.connect(cf); cf.connect(cg); cg.connect(master);
        crack.start(t, Math.random() * 0.4, P.crackDur + 0.02);

        // Layer 2: Saturated Chamber Gas Blast
        const blast = ctx.createBufferSource(); blast.buffer = nBuf;
        const bf = ctx.createBiquadFilter(); bf.type = 'lowpass';
        bf.frequency.setValueAtTime(P.blastHz * 2.0, t); bf.frequency.exponentialRampToValueAtTime(190, t + P.dur);
        const ws = ctx.createWaveShaper(); ws.curve = distCurve(P.drive);
        const bg = ctx.createGain(); bg.gain.setValueAtTime(1.0, t); bg.gain.exponentialRampToValueAtTime(0.001, t + P.dur);
        blast.connect(bf); bf.connect(ws); ws.connect(bg); bg.connect(master);
        blast.start(t, Math.random() * 0.4, P.dur + 0.04);

        // Layer 3: Chest-Thumping Sub-Bass Punch
        const sub = ctx.createOscillator(); sub.type = type === 'barrett' ? 'sawtooth' : 'triangle';
        sub.frequency.setValueAtTime(P.subStart, t); sub.frequency.exponentialRampToValueAtTime(P.subEnd, t + Math.min(0.26, P.dur));
        const subFlt = ctx.createBiquadFilter(); subFlt.type = 'lowpass'; subFlt.frequency.value = 180;
        const sg = ctx.createGain(); sg.gain.setValueAtTime(type === 'barrett' ? 1.15 : 0.88, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.32, P.dur + 0.06));
        sub.connect(subFlt); subFlt.connect(sg); sg.connect(master);
        sub.start(t); sub.stop(t + Math.min(0.34, P.dur + 0.08));

        // Layer 4: Mechanical Slide / Bolt Carrier Metallic Clack (14ms post-ignition!)
        const mech = ctx.createOscillator(); mech.type = 'square';
        mech.frequency.setValueAtTime(P.mechHz, t + 0.014);
        mech.frequency.exponentialRampToValueAtTime(P.mechHz * 0.42, t + 0.042);
        const mf = ctx.createBiquadFilter(); mf.type = 'bandpass'; mf.frequency.value = P.mechHz; mf.Q.value = 3.2;
        const mg = ctx.createGain(); mg.gain.setValueAtTime(0.001, t); mg.gain.setValueAtTime(0.24, t + 0.014);
        mg.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
        mech.connect(mf); mf.connect(mg); mg.connect(master);
        mech.start(t + 0.012); mech.stop(t + 0.052);

        // RPG-7 Rocket Motor Whoosh Ignition Tail
        if (type === 'launcher') {
          const rkt = ctx.createBufferSource(); rkt.buffer = nBuf;
          const rf = ctx.createBiquadFilter(); rf.type = 'bandpass';
          rf.frequency.setValueAtTime(1400, t + 0.04); rf.frequency.exponentialRampToValueAtTime(420, t + 0.65); rf.Q.value = 1.6;
          const rg = ctx.createGain(); rg.gain.setValueAtTime(0.01, t); rg.gain.linearRampToValueAtTime(0.75, t + 0.09);
          rg.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
          rkt.connect(rf); rf.connect(rg); rg.connect(master);
          rkt.start(t + 0.02, 0.1, 0.72);
        }

        // Layer 5: Multi-Tap Urban Concrete Acoustic Reflections (Slapback + Far Valley Tail)
        if (gainScale > 0.45) {
          [[0.075, 920, 0.28], [0.185, 520, 0.15], [0.34, 340, 0.08]].forEach(([dly, hz, amp]) => {
            const es = ctx.createBufferSource(); es.buffer = nBuf;
            const ef = ctx.createBiquadFilter(); ef.type = 'bandpass'; ef.frequency.setValueAtTime(hz, t + dly); ef.Q.value = 0.85;
            const eg = ctx.createGain(); eg.gain.setValueAtTime(amp, t + dly); eg.gain.exponentialRampToValueAtTime(0.001, t + dly + P.tail);
            es.connect(ef); ef.connect(eg); eg.connect(master);
            es.start(t + dly, Math.random() * 0.3, P.tail + 0.04);
          });
        }
      } catch (e) {}
    }

    // 6) Dry Fire Empty Chamber Click
    function playDryFire() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'square';
        o.frequency.setValueAtTime(2200, t); o.frequency.exponentialRampToValueAtTime(680, t + 0.025);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.035);
      } catch (e) {}
    }

    // 7..10) Multi-Stage Authentic Reload Sounds (Mag Out / Mag In / Slide-Bolt-Pump Rack / Warhead Lock)
    function playReloadStage(stage, style = 'rifle_mag') {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const nBuf = noiseBuf(ctx);
        const click = (delay, f0, f1, dur, vol) => {
          const o = ctx.createOscillator(); o.type = 'triangle';
          o.frequency.setValueAtTime(f0, t + delay); o.frequency.exponentialRampToValueAtTime(f1, t + delay + dur);
          const g = ctx.createGain(); g.gain.setValueAtTime(vol, t + delay); g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
          o.connect(g); g.connect(ctx.destination); o.start(t + delay); o.stop(t + delay + dur + 0.01);
        };
        const scrape = (delay, hz, dur, vol) => {
          const s = ctx.createBufferSource(); s.buffer = nBuf;
          const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(hz, t + delay); f.Q.value = 3.0;
          const g = ctx.createGain(); g.gain.setValueAtTime(vol, t + delay); g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
          s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(t + delay, 0.2, dur + 0.02);
        };

        if (stage === 1) { // Mag Release & Pull Out
          click(0, 1450, 520, 0.04, 0.16);
          scrape(0.03, 1800, 0.11, 0.14);
        } else if (stage === 2) { // Mag Insert / Warhead Seat
          scrape(0, 1200, 0.08, 0.15);
          click(0.05, 420, 140, 0.07, 0.28);
          click(0.08, 1950, 920, 0.04, 0.22);
        } else { // Stage 3: Two-Part Metallic Bolt / Slide / Pump Rack!
          const heavy = (style === 'sniper_bolt' || style === 'shotgun_pump' || style === 'rpg_warhead');
          scrape(0, heavy ? 1350 : 2400, 0.09, 0.24);
          click(0.01, heavy ? 880 : 1750, heavy ? 420 : 880, 0.055, 0.24);
          scrape(0.11, heavy ? 1650 : 2800, 0.08, 0.26);
          click(0.13, heavy ? 1120 : 2300, heavy ? 320 : 760, 0.06, 0.28);
        }
      } catch (e) {}
    }

    // 11..12) Aim Down Sights & Weapon Equip Foley
    function playAimSfx(entering) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(entering ? 1900 : 1200, t); f.Q.value = 2.0;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(t, 0.1, 0.08);
      } catch (e) {}
    }

    function playEquipSfx() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(240, t + 0.08);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.10);
      } catch (e) {}
    }

    // 13) Brass Shell Casing Clink / Plastic Shotgun Hull Clatter
    function playShellClink(isRedHull) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        if (isRedHull) {
          const o = ctx.createOscillator(); o.type = 'triangle';
          o.frequency.setValueAtTime(340 + Math.random() * 80, t);
          o.frequency.exponentialRampToValueAtTime(140, t + 0.045);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
          o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.055);
        } else {
          [0, 0.065].forEach((dly, i) => {
            const o = ctx.createOscillator(); o.type = 'sine';
            const f = (5400 + Math.random() * 1400) * (i === 0 ? 1 : 1.08);
            o.frequency.setValueAtTime(f, t + dly);
            const g = ctx.createGain(); g.gain.setValueAtTime(i === 0 ? 0.085 : 0.038, t + dly);
            g.gain.exponentialRampToValueAtTime(0.0005, t + dly + 0.06);
            o.connect(g); g.connect(ctx.destination); o.start(t + dly); o.stop(t + dly + 0.065);
          });
        }
      } catch (e) {}
    }

    // 14..18) Footsteps (Dry Asphalt / Wet Puddle), Jump/Land, Dash, Slide, Jump Pad
    function playFootstep(isWet, isLand = false) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = isWet ? 'bandpass' : 'lowpass';
        f.frequency.setValueAtTime(isWet ? (isLand ? 1650 : 2200) : (isLand ? 520 : 380), t);
        f.Q.value = isWet ? 1.4 : 0.9;
        const g = ctx.createGain();
        g.gain.setValueAtTime(isLand ? 0.24 : (isWet ? 0.13 : 0.10), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + (isWet ? 0.14 : (isLand ? 0.13 : 0.075)));
        s.connect(f); f.connect(g); g.connect(ctx.destination);
        s.start(t, Math.random() * 0.5, 0.18);
      } catch (e) {}
    }

    function playDash(isJumpPad = false) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'bandpass';
        f.frequency.setValueAtTime(isJumpPad ? 380 : 1400, t);
        f.frequency.exponentialRampToValueAtTime(isJumpPad ? 2400 : 280, t + 0.22);
        const g = ctx.createGain(); g.gain.setValueAtTime(isJumpPad ? 0.30 : 0.22, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(t, 0, 0.26);
        if (isJumpPad) {
          const o = ctx.createOscillator(); o.type = 'triangle';
          o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(920, t + 0.26);
          const og = ctx.createGain(); og.gain.setValueAtTime(0.22, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
          o.connect(og); og.connect(ctx.destination); o.start(t); o.stop(t + 0.30);
        }
      } catch (e) {}
    }

    // 19) Bullet-Time Bass Drop / Time Resume
    function playBulletTime(entering) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(entering ? 210 : 44, t);
        o.frequency.exponentialRampToValueAtTime(entering ? 36 : 240, t + 0.34);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.30, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.38);
      } catch (e) {}
    }

    // 20) Surface Bullet Impacts (Concrete / Metal / Wood / Water)
    function playImpact(surfaceMat) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        if (surfaceMat === 'metal') {
          const o = ctx.createOscillator(); o.type = 'sine';
          o.frequency.setValueAtTime(2200 + Math.random() * 900, t);
          o.frequency.exponentialRampToValueAtTime(840, t + 0.14);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
          o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.17);
        } else if (surfaceMat === 'water') {
          const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
          const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(1950, t);
          f.frequency.exponentialRampToValueAtTime(620, t + 0.24);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.24, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
          s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(t, 0.2, 0.28);
        } else if (surfaceMat === 'glass') {
          playGlassShatter();
        } else {
          const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
          const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = surfaceMat === 'wood' ? 680 : 1450;
          const g = ctx.createGain(); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
          s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(t, 0.3, 0.10);
        }
      } catch (e) {}
    }

    // 21 & 23) VISCERAL AAA COMBAT FEEDBACK (Cuts Cleanly Above Gunshots!)
    function playHit(kind) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        if (kind === 'headshot') {
          // BRUTAL CS:GO / VALORANT METALLIC HELMET DINK + CERAMIC CRUNCH + SUB THUMP!
          const sub = ctx.createOscillator(); sub.type = 'sine';
          sub.frequency.setValueAtTime(195, t); sub.frequency.exponentialRampToValueAtTime(48, t + 0.12);
          const subG = ctx.createGain(); subG.gain.setValueAtTime(0.62, t); subG.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
          sub.connect(subG); subG.connect(ctx.destination); sub.start(t); sub.stop(t + 0.15);

          const cr = ctx.createBufferSource(); cr.buffer = noiseBuf(ctx);
          const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 3400; cf.Q.value = 1.5;
          const cg = ctx.createGain(); cg.gain.setValueAtTime(0.68, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
          cr.connect(cf); cf.connect(cg); cg.connect(ctx.destination); cr.start(t, Math.random() * 0.2, 0.075);

          // Metallic helmet ring + razor-sharp double-dink!
          [[1865, 0.0, 0.42, 0.14], [2793, 0.018, 0.36, 0.18], [3729, 0.032, 0.24, 0.20]].forEach(([hz, dly, vol, dur]) => {
            const o = ctx.createOscillator(); o.type = 'triangle';
            o.frequency.setValueAtTime(hz, t + dly); o.frequency.exponentialRampToValueAtTime(hz * 0.88, t + dly + dur);
            const g = ctx.createGain(); g.gain.setValueAtTime(vol, t + dly); g.gain.exponentialRampToValueAtTime(0.001, t + dly + dur);
            o.connect(g); g.connect(ctx.destination); o.start(t + dly); o.stop(t + dly + dur + 0.02);
          });
        } else if (kind === 'kill') {
          const sub = ctx.createOscillator(); sub.type = 'sine';
          sub.frequency.setValueAtTime(155, t); sub.frequency.exponentialRampToValueAtTime(36, t + 0.22);
          const sg = ctx.createGain(); sg.gain.setValueAtTime(0.58, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
          sub.connect(sg); sg.connect(ctx.destination); sub.start(t); sub.stop(t + 0.25);
          [659.2, 987.8, 1318.5].forEach((hz, i) => {
            const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(hz, t + i * 0.026);
            const g = ctx.createGain(); g.gain.setValueAtTime(0.36, t + i * 0.026); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.026 + 0.24);
            o.connect(g); g.connect(ctx.destination); o.start(t + i * 0.026); o.stop(t + i * 0.026 + 0.26);
          });
        } else if (kind === 'hurt') {
          const o = ctx.createOscillator(); o.type = 'sawtooth';
          o.frequency.setValueAtTime(145, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.18);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.34, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.20);
          o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.22);
        } else {
          // MEATY CALL-OF-DUTY / APEX KEVLAR + FLESH HIT-CONFIRM THWACK!
          const thud = ctx.createOscillator(); thud.type = 'sine';
          thud.frequency.setValueAtTime(175, t); thud.frequency.exponentialRampToValueAtTime(52, t + 0.075);
          const tg = ctx.createGain(); tg.gain.setValueAtTime(0.46, t); tg.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
          thud.connect(tg); tg.connect(ctx.destination); thud.start(t); thud.stop(t + 0.09);

          const snap = ctx.createBufferSource(); snap.buffer = noiseBuf(ctx);
          const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 2450; sf.Q.value = 1.6;
          const sg = ctx.createGain(); sg.gain.setValueAtTime(0.52, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.044);
          snap.connect(sf); sf.connect(sg); sg.connect(ctx.destination); snap.start(t, Math.random() * 0.2, 0.05);

          const tick = ctx.createOscillator(); tick.type = 'triangle';
          tick.frequency.setValueAtTime(1480, t); tick.frequency.exponentialRampToValueAtTime(540, t + 0.042);
          const kg = ctx.createGain(); kg.gain.setValueAtTime(0.36, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
          tick.connect(kg); kg.connect(ctx.destination); tick.start(t); tick.stop(t + 0.055);
        }
      } catch (e) {}
    }

    function playHelmetPop() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(1240, t); o.frequency.exponentialRampToValueAtTime(480, t + 0.12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.15);
      } catch (e) {}
    }

    // 22) Volumetric Multi-Layer Explosion (Shockwave + Roar + Debris)
    function playExplosion(big = true) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const dur = big ? 1.15 : 0.65;
        const sub = ctx.createOscillator(); sub.type = 'sine';
        sub.frequency.setValueAtTime(big ? 92 : 115, t); sub.frequency.exponentialRampToValueAtTime(22, t + dur * 0.7);
        const sg = ctx.createGain(); sg.gain.setValueAtTime(big ? 0.65 : 0.42, t); sg.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.75);
        sub.connect(sg); sg.connect(ctx.destination); sub.start(t); sub.stop(t + dur * 0.8);

        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass';
        f.frequency.setValueAtTime(big ? 1600 : 1200, t); f.frequency.exponentialRampToValueAtTime(110, t + dur);
        const ws = ctx.createWaveShaper(); ws.curve = distCurve(55);
        const g = ctx.createGain(); g.gain.setValueAtTime(big ? 0.58 : 0.36, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        s.connect(f); f.connect(ws); ws.connect(g); g.connect(ctx.destination); s.start(t, 0, dur + 0.05);
      } catch (e) {}
    }

    // 24..26) Medkit Heal, Shop Purchase, Blue Zone Horn / Electric Zap / Low-HP Heartbeat
    function playHeal() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3200;
        const sg = ctx.createGain(); sg.gain.setValueAtTime(0.14, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        s.connect(f); f.connect(sg); sg.connect(ctx.destination); s.start(t, 0, 0.28);
        [523.2, 659.2, 783.9].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(hz, t + 0.08 + i * 0.07);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.14, t + 0.08 + i * 0.07); g.gain.exponentialRampToValueAtTime(0.001, t + 0.36 + i * 0.07);
          o.connect(g); g.connect(ctx.destination); o.start(t + 0.08 + i * 0.07); o.stop(t + 0.40 + i * 0.07);
        });
      } catch (e) {}
    }

    function playPurchase() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        [587.3, 880].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(hz, t + i * 0.055);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t + i * 0.055); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.16);
          o.connect(g); g.connect(ctx.destination); o.start(t + i * 0.055); o.stop(t + i * 0.055 + 0.18);
        });
      } catch (e) {}
    }

    function playZoneHorn() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(98, t); o.frequency.linearRampToValueAtTime(73.4, t + 0.9);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.01, t); g.gain.linearRampToValueAtTime(0.24, t + 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
        o.connect(f); f.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 1.1);
      } catch (e) {}
    }

    function playZoneZap() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(340, t); o.frequency.exponentialRampToValueAtTime(85, t + 0.12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.15);
      } catch (e) {}
    }

    function playHeartbeat() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        [0, 0.22].forEach((dly, i) => {
          const o = ctx.createOscillator(); o.type = 'sine';
          o.frequency.setValueAtTime(68, t + dly); o.frequency.exponentialRampToValueAtTime(32, t + dly + 0.11);
          const g = ctx.createGain(); g.gain.setValueAtTime(i === 0 ? 0.24 : 0.16, t + dly);
          g.gain.exponentialRampToValueAtTime(0.001, t + dly + 0.13);
          o.connect(g); g.connect(ctx.destination); o.start(t + dly); o.stop(t + dly + 0.14);
        });
      } catch (e) {}
    }

    // 27) Realistic Multi-Layer Crystal Glass Shatter + Falling Shards Tinkle!
    function playGlassShatter() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const nBuf = noiseBuf(ctx);
        // Layer 1: Sharp High-Frequency Glass Fracture Burst
        const brst = ctx.createBufferSource(); brst.buffer = nBuf;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3400;
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.36, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        brst.connect(hp); hp.connect(bg); bg.connect(ctx.destination);
        brst.start(t, Math.random() * 0.3, 0.16);
        // Layer 2: 9 Cascading Crystalline Shard Tingles!
        for (let i = 0; i < 9; i++) {
          const dly = 0.01 + i * 0.028 + Math.random() * 0.025;
          const o = ctx.createOscillator(); o.type = 'sine';
          const f = 3800 + Math.random() * 4400;
          o.frequency.setValueAtTime(f, t + dly);
          o.frequency.exponentialRampToValueAtTime(f * 0.72, t + dly + 0.09);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.065 * (1 - i * 0.07), t + dly);
          g.gain.exponentialRampToValueAtTime(0.0005, t + dly + 0.11);
          o.connect(g); g.connect(ctx.destination);
          o.start(t + dly); o.stop(t + dly + 0.12);
        }
      } catch (e) {}
    }

    // 28) Valorant-Style Escalating Multi-Kill Dopamine Chord + Heavy Sub-Bass Impact (1..5+ ACE!)
    function playKillStreak(streak = 1, isHead = false) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = Math.max(1, Math.min(5, streak));
        const baseNotes = [523.25, 587.33, 659.25, 783.99, 1046.50];
        const root = baseNotes[s - 1];
        // Chest-rattling sub-bass kill drop!
        const sub = ctx.createOscillator(); sub.type = 'sine';
        sub.frequency.setValueAtTime(145 + s * 12, t); sub.frequency.exponentialRampToValueAtTime(30, t + 0.24);
        const sg = ctx.createGain(); sg.gain.setValueAtTime(0.62, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        sub.connect(sg); sg.connect(ctx.destination); sub.start(t); sub.stop(t + 0.28);

        if (isHead) {
          // Razor-sharp headshot helmet crunch layered straight into kill chord!
          const cr = ctx.createBufferSource(); cr.buffer = noiseBuf(ctx);
          const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 3400; cf.Q.value = 1.4;
          const cg = ctx.createGain(); cg.gain.setValueAtTime(0.62, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
          cr.connect(cf); cf.connect(cg); cg.connect(ctx.destination); cr.start(t, 0.05, 0.07);
        }

        // Loud crystalline harmonic kill-confirm chord!
        const chord = isHead ? [root, root * 1.25, root * 1.5, root * 2.0] : [root, root * 1.25, root * 1.5];
        chord.forEach((hz, idx) => {
          const o = ctx.createOscillator(); o.type = idx === 0 ? 'triangle' : 'sine';
          o.frequency.setValueAtTime(hz, t + idx * 0.020);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.36 / (1 + idx * 0.22), t + idx * 0.020);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.34 + s * 0.06 + idx * 0.03);
          o.connect(g); g.connect(ctx.destination);
          o.start(t + idx * 0.020); o.stop(t + 0.42 + s * 0.06);
        });
      } catch (e) {}
    }

    // 29) Tactical Utility SFX: Grenade Bounce, Flashbang, Smoke Hiss, Recon Sonar, C4 Beep, Knife Slash & Mission Clear!
    function playGrenadeBounce() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(1450 + Math.random() * 350, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.055);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.065);
      } catch (e) {}
    }

    function playFlashbang(nearPlayer = false) {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        s.connect(hp); hp.connect(g); g.connect(ctx.destination); s.start(t, 0, 0.30);
        const ring = ctx.createOscillator(); ring.type = 'sine';
        ring.frequency.setValueAtTime(nearPlayer ? 5600 : 3800, t);
        const rg = ctx.createGain();
        rg.gain.setValueAtTime(nearPlayer ? 0.14 : 0.06, t);
        rg.gain.exponentialRampToValueAtTime(0.0005, t + (nearPlayer ? 1.4 : 0.45));
        ring.connect(rg); rg.connect(ctx.destination); ring.start(t); ring.stop(t + (nearPlayer ? 1.45 : 0.5));
      } catch (e) {}
    }

    function playSmokeHiss() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2600, t); bp.frequency.exponentialRampToValueAtTime(820, t + 1.1);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.24, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
        s.connect(bp); bp.connect(g); g.connect(ctx.destination); s.start(t, 0, 1.2);
      } catch (e) {}
    }

    function playReconPulse() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        [0, 0.14].forEach((dly, i) => {
          const o = ctx.createOscillator(); o.type = 'sine';
          o.frequency.setValueAtTime(i === 0 ? 640 : 1280, t + dly);
          o.frequency.exponentialRampToValueAtTime(i === 0 ? 1520 : 2100, t + dly + 0.32);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t + dly); g.gain.exponentialRampToValueAtTime(0.001, t + dly + 0.42);
          o.connect(g); g.connect(ctx.destination); o.start(t + dly); o.stop(t + dly + 0.45);
        });
      } catch (e) {}
    }

    function playC4Beep() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(2400, t);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.09);
      } catch (e) {}
    }

    function playKnifeSlash() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2800, t); bp.frequency.exponentialRampToValueAtTime(650, t + 0.14);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        s.connect(bp); bp.connect(g); g.connect(ctx.destination); s.start(t, 0.1, 0.17);
      } catch (e) {}
    }

    function playObjectiveClear() {
      const ctx = ctxReady(); if (!ctx) return;
      try {
        const t = ctx.currentTime;
        [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(hz, t + i * 0.075);
          const g = ctx.createGain(); g.gain.setValueAtTime(0.20, t + i * 0.075); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45 + i * 0.075);
          o.connect(g); g.connect(ctx.destination); o.start(t + i * 0.075); o.stop(t + 0.48 + i * 0.075);
        });
      } catch (e) {}
    }

    return {
      playGunshot, playDryFire, playReloadStage, playAimSfx, playEquipSfx, playShellClink,
      playFootstep, playDash, playBulletTime, playImpact, playGlassShatter, playHit, playHelmetPop, playKillStreak,
      playExplosion, playHeal, playPurchase, playZoneHorn, playZoneZap, playHeartbeat,
      playGrenadeBounce, playFlashbang, playSmokeHiss, playReconPulse, playC4Beep, playKnifeSlash, playObjectiveClear
    };
  }

  window.ApexSoundFX = { createSoundEngine };
})();
