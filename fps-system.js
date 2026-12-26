/* =========================================================================
   APEX CIRCUIT 3D — AAA TACTICAL FPS COMBAT ENGINE (v10.0)
   - Articulated Left-Hand Reload Choreography (Zero Ghost Reload!)
   - 6 Tactical Enemy AI Bots (Cover LOS, Red-Tracer Fire, Headshots, Roadkill!)
   - Player HP (100) / Armor (50) + Damage Vignette + Finite Reserve Ammo & Supplies
   - Wall-Aligned Bullet Holes, Bouncing Shell Casings w/ Clink SFX
   - Wet-Puddle & Dry-Asphalt Footsteps + Multi-Layer Volumetric Explosions
   - 5 Signature Weapons (Pistol Default + Low-Probability Map Drops)
   ========================================================================= */
(() => {
  'use strict';

  function createFPSSystem(deps) {
    const {
      scene,
      camera,
      weaponsHD,
      arenaSystem,
      getCarObject,
      getWorldRaycastTargets,
      getAudioCtx,
      isSoundOn,
      getPoints,
      onSpendPoints,
      onAwardPoints,
      onPlayerFired,
      onHitRival,
      onPlayerDeath,
      showToast
    } = deps;

    let combatDirector = null;
    function setDirector(dir) { combatDirector = dir; }
    const sfx = window.ApexSoundFX ? window.ApexSoundFX.createSoundEngine(getAudioCtx, isSoundOn) : null;

    /* -----------------------------------------------------------------------
       0. EXACT WORLD-SPACE WET TARMAC PUDDLE DETECTOR (MIRRORS shaders-fx.js!)
       ----------------------------------------------------------------------- */
    function fract(v) { return v - Math.floor(v); }
    function rHash(px, pz) {
      let x = fract(px * 127.1), y = fract(pz * 311.7);
      const d = x * (x + 34.5) + y * (y + 34.5);
      x += d; y += d;
      return fract(x * y);
    }
    function rNoise(px, pz) {
      const ix = Math.floor(px), iz = Math.floor(pz);
      let fx = px - ix, fz = pz - iz;
      fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
      const a = rHash(ix, iz), b = rHash(ix + 1, iz), c = rHash(ix, iz + 1), d = rHash(ix + 1, iz + 1);
      return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fz;
    }
    function smoothstep(e0, e1, x) {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    }
    function getRoadPuddleWetness(x, z) {
      const n = rNoise(x * 0.025, z * 0.025) * 0.65 + rNoise(x * 0.09, z * 0.09) * 0.35;
      return smoothstep(0.52, 0.76, n);
    }
    function isWaterImpactAt(pt, hitObj) {
      if (hitObj && hitObj.userData && hitObj.userData.surfaceMat === 'tarmac' && pt.y <= 0.35) {
        const wet = getRoadPuddleWetness(pt.x, pt.z);
        if (wet > 0.14) return { isWater: true, wetness: wet };
      }
      return { isWater: false, wetness: 0 };
    }

    /* -----------------------------------------------------------------------
       1. FPS STATE, FINITE RESERVE AMMO & PLAYER HP / ARMOR
       ----------------------------------------------------------------------- */
    const initMags = weaponsHD.WEAPON_CATALOG.map(w => w.magSize);
    const initReserves = weaponsHD.WEAPON_CATALOG.map(w => w.startReserve || w.magSize * 4);

    const fps = {
      active: false,
      armoryOpen: false,
      pointerLocked: false,
      pos: new THREE.Vector3(0, 1.72, 10),
      velY: 0,
      onGround: true,
      crouch: false,
      eyeHeight: 1.72,
      yaw: 0,
      pitch: 0,
      bobTime: 0,
      lastStepPhase: 0,
      swayX: 0,
      swayY: 0,
      camShake: 0,

      // Combat vitals & Survival Medkits ([H] to Heal!)
      hp: 100,
      maxHp: 100,
      armor: 50,
      maxArmor: 50,
      medkits: 2,
      healCooldown: 0,
      thirdPerson: false,
      playerStride: 0,
      curPose: 'idle',
      pvpDuelMode: false,
      mpActive: false,
      heartbeatAcc: 0,
      zoneOutside: false,
      lastDamageTime: -10,
      damageFlash: 0,
      kills: 0,

      // v12.0 Stylish Action: Bullet-Time, Hit-Stop, Dash, Power Slide & Double/Triple Jump!
      bulletTimeActive: false,
      btEnergy: 100,
      maxBtEnergy: 100,
      autoBtTimer: 0,
      hitStopTimer: 0,
      dashCharges: 2,
      maxDashCharges: 2,
      dashRecharge: 0,
      dashTimer: 0,
      dashDirX: 0,
      dashDirZ: 0,
      dashInvuln: 0,
      slideTimer: 0,
      slideDirX: 0,
      slideDirZ: 0,
      airJumpsLeft: 1,
      maxAirJumps: 1,
      jumpPadCd: 0,
      ejectVelX: 0,
      ejectVelZ: 0,
      fovKick: 0,

      // Per-Weapon 3D Tactical Attachments (Gunsmith Parts — ZERO arcade upgrades!)
      ownedAttachments: weaponsHD.WEAPON_CATALOG.map(() => new Set()),
      equippedAttachments: weaponsHD.WEAPON_CATALOG.map(() => ({ muzzle: null, optic: null, underbarrel: null, mag: null })),
      shopTab: 'weapons',
      gunsmithWeaponId: 0,

      // 5 Signature Weapons (Default: Pistol ONLY + Finite Reserve Ammo!)
      weaponIdx: 0,
      ownedWeapons: new Set([0]),
      quickSlots: [0, 1, 2, 3, 4],
      mags: initMags.slice(),
      reserves: initReserves.slice(),
      ammo: initMags[0],
      reloading: false,
      reloadTimer: 0,
      reloadStageFired: 0,
      pumpCycleTimer: 0,
      fireCooldown: 0,
      mouseDown: false,
      ads: false,
      adsBlend: 0,
      recoilKick: 0,
      recoilPitch: 0,
      flashTimer: 0,

      // Mobile virtual input
      touchMoveX: 0,
      touchMoveZ: 0,

      combo: 0,
      comboTimer: 0,
      sessionHits: 0,
      sessionScore: 0
    };

    const vmPivot = new THREE.Group();
    vmPivot.visible = false;
    camera.add(vmPivot);

    // Full Articulated Multi-Joint 3rd-Person Player Character Rig (Toggled via [P]!)
    const playerRig = window.ApexHumanRig ? window.ApexHumanRig.createHumanRig({ isPlayer: true }) : null;
    let player3pWeaponMesh = null;
    if (playerRig) {
      playerRig.root.visible = false;
      scene.add(playerRig.root);
    }
    function syncPlayer3pWeapon(wId) {
      if (!playerRig) return;
      if (player3pWeaponMesh) { playerRig.weaponSocket.remove(player3pWeaponMesh); player3pWeaponMesh = null; }
      const wm = weaponsHD.createPickupMesh(wId);
      wm.rotation.y = Math.PI; // Align muzzle (-Z) with character forward (+Z)
      wm.scale.setScalar(1.05);
      playerRig.weaponSocket.add(wm);
      player3pWeaponMesh = wm;
    }

    // Real-Time Multiplayer Rival Human Operator (Full Joint Rig + Face + Weapon + PvP Hitboxes!)
    const mpRival = {
      active: false, alive: true, rig: null, weaponMesh: null, weaponIdx: -1,
      pos: new THREE.Vector3(0, 0, -28), targetPos: new THREE.Vector3(0, 0, -28),
      yaw: 0, targetYaw: 0, pitch: 0, pose: 'idle', stride: 0, hp: 100, hitFlash: 0,
      hitMeshes: []
    };

    function setMultiplayerMode({ active = false, mode = 'pve', spawnX = 0, spawnZ = 18 } = {}) {
      fps.mpActive = !!active;
      fps.pvpDuelMode = active && mode === 'duel';
      // Hide/show NPC bots cleanly (PvP Duel = pure 1v1 human vs human; PvE = both players vs bots & boss!)
      enemyGroup.visible = !fps.pvpDuelMode;

      if (active) {
        if (!mpRival.rig && window.ApexHumanRig) {
          mpRival.rig = window.ApexHumanRig.createHumanRig({ role: 'rival' });
          // Generous Invisible Full-Body + Head PvP Hitbox Colliders so every leg/torso/arm/head shot registers crisply!
          const pvpBodyBox = new THREE.Mesh(
            new THREE.CylinderGeometry(0.42, 0.42, 1.48, 10),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          pvpBodyBox.position.set(0, 0.78, 0);
          pvpBodyBox.userData.rivalRef = mpRival; pvpBodyBox.userData.isHead = false;
          const pvpHeadBox = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 10, 8),
            new THREE.MeshBasicMaterial({ visible: false })
          );
          pvpHeadBox.position.set(0, 1.66, 0);
          pvpHeadBox.userData.rivalRef = mpRival; pvpHeadBox.userData.isHead = true;
          mpRival.rig.root.add(pvpBodyBox, pvpHeadBox);
          mpRival.rig.bodyMesh.userData.rivalRef = mpRival; mpRival.rig.bodyMesh.userData.isHead = false;
          mpRival.rig.headMesh.userData.rivalRef = mpRival; mpRival.rig.headMesh.userData.isHead = true;
          mpRival.hitMeshes = [pvpHeadBox, pvpBodyBox, mpRival.rig.headMesh, mpRival.rig.bodyMesh];
          scene.add(mpRival.rig.root);
        }
        mpRival.active = true;
        mpRival.alive = true;
        mpRival.hp = 100;
        if (mpRival.rig) mpRival.rig.root.visible = true;
        syncRivalWeapon(0);
        fps.pos.set(spawnX, 1.72, spawnZ);
        fps.yaw = spawnZ > 0 ? 0 : Math.PI;
      } else {
        mpRival.active = false;
        if (mpRival.rig) mpRival.rig.root.visible = false;
      }
    }

    function syncRivalWeapon(wId) {
      if (!mpRival.rig || mpRival.weaponIdx === wId) return;
      mpRival.weaponIdx = wId;
      if (mpRival.weaponMesh) { mpRival.rig.weaponSocket.remove(mpRival.weaponMesh); mpRival.weaponMesh = null; }
      const wm = weaponsHD.createPickupMesh(wId);
      wm.rotation.y = Math.PI; wm.scale.setScalar(1.05);
      mpRival.rig.weaponSocket.add(wm);
      mpRival.weaponMesh = wm;
    }

    function updateRivalNetState(st) {
      if (!mpRival.active || !st) return;
      mpRival.targetPos.set(Number(st.x) || 0, Number(st.y) || 0, Number(st.z) || 0);
      mpRival.targetYaw = Number(st.yaw) || 0;
      mpRival.pitch = Number(st.pitch) || 0;
      mpRival.pose = st.pose || 'idle';
      mpRival.hp = Number(st.hp) ?? 100;
      mpRival.alive = st.alive !== false;
      if (typeof st.weaponIdx === 'number') syncRivalWeapon(st.weaponIdx);
      if (mpRival.rig) mpRival.rig.root.visible = mpRival.alive;
    }

    function spawnRivalShot(origin, dir, sfxType = 'ar') {
      const o = new THREE.Vector3(origin.x, origin.y, origin.z);
      const d = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
      const bGrp = new THREE.Group();
      bGrp.add(new THREE.Mesh(bulletGeo, enemyBulletMat));
      const tl = new THREE.Mesh(trailGeo, enemyTrailMat); tl.position.z = -0.78; bGrp.add(tl);
      bGrp.position.copy(o); bGrp.lookAt(o.clone().add(d));
      scene.add(bGrp);
      enemyBullets.push({ mesh: bGrp, pos: o, vel: d.multiplyScalar(320), life: 0.9, visualOnly: true });
      const dist = o.distanceTo(fps.pos);
      playWeaponSfx(sfxType, Math.max(0.15, 0.85 - dist / 140));
    }

    function getPlayerNetState() {
      return {
        x: Math.round(fps.pos.x * 100) / 100,
        y: Math.round((fps.pos.y - fps.eyeHeight) * 100) / 100,
        z: Math.round(fps.pos.z * 100) / 100,
        yaw: Math.round((fps.yaw + Math.PI) * 1000) / 1000,
        pitch: Math.round(fps.pitch * 1000) / 1000,
        pose: fps.curPose,
        weaponIdx: fps.weaponIdx,
        hp: Math.ceil(fps.hp),
        armor: Math.ceil(fps.armor),
        kills: fps.kills,
        alive: fps.hp > 0
      };
    }

    const vmSway = new THREE.Group();
    vmPivot.add(vmSway);

    const vmFillLight = new THREE.PointLight(0xfff4e0, 0.85, 3.0);
    vmFillLight.position.set(0.35, 0.42, 0.28);
    vmPivot.add(vmFillLight);

    const muzzleLight = new THREE.PointLight(0xffaa44, 0, 16);
    muzzleLight.position.set(0.18, -0.06, -0.9);
    vmPivot.add(muzzleLight);

    const blastLight = new THREE.PointLight(0xff8c2b, 0, 48);
    scene.add(blastLight);
    let blastLightTimer = 0;

    let currentVM = null;

    function resetVMAnimParts(vm) {
      if (!vm || !vm.anim) return;
      const a = vm.anim;
      if (a.slide) a.slide.position.set(0, 0, 0);
      if (a.bolt && a.bolt !== a.slide && a.bolt.userData.baseZ !== undefined) a.bolt.position.z = a.bolt.userData.baseZ;
      if (a.magPivot) {
        if (a.magPivot.userData.basePos) a.magPivot.position.copy(a.magPivot.userData.basePos);
        a.magPivot.rotation.set(0, 0, 0);
        a.magPivot.visible = true;
      }
      if (a.leftHand && a.leftHand.userData.basePos) {
        a.leftHand.position.copy(a.leftHand.userData.basePos);
        a.leftHand.rotation.copy(a.leftHand.userData.baseRot);
      }
      if (a.pump) a.pump.position.z = -0.36;
      if (a.warhead) {
        a.warhead.position.set(0, 0.045, -0.66);
        a.warhead.visible = fps.mags[fps.weaponIdx] > 0;
      }
    }

    function equipWeapon(idx, silent = false) {
      const count = weaponsHD.COUNT;
      const safeId = ((idx % count) + count) % count;
      if (!fps.ownedWeapons.has(safeId)) {
        if (!silent && showToast) {
          const w = weaponsHD.WEAPON_CATALOG[safeId];
          showToast(`[${w.num}] ${w.name} 미보유 — [B] 무기고에서 ${(w.price || 0).toLocaleString()}P로 구매하세요!`);
        }
        return false;
      }
      fps.weaponIdx = safeId;
      const model = weaponsHD.getWeaponModel(fps.weaponIdx);
      if (currentVM && currentVM.group.parent === vmSway) vmSway.remove(currentVM.group);
      currentVM = model;
      if (currentVM.anim.magPivot && !currentVM.anim.magPivot.userData.basePos) {
        currentVM.anim.magPivot.userData.basePos = currentVM.anim.magPivot.position.clone();
      }
      if (currentVM.anim.bolt && currentVM.anim.bolt.userData.baseZ === undefined) {
        currentVM.anim.bolt.userData.baseZ = currentVM.anim.bolt.position.z;
      }
      if (currentVM.anim.leftHand && !currentVM.anim.leftHand.userData.basePos) {
        currentVM.anim.leftHand.userData.basePos = currentVM.anim.leftHand.position.clone();
        currentVM.anim.leftHand.userData.baseRot = currentVM.anim.leftHand.rotation.clone();
      }

      currentVM.group.position.set(0, 0, 0);
      currentVM.group.rotation.set(0, 0, 0);
      vmSway.add(currentVM.group);

      fps.ammo = fps.mags[safeId];
      fps.reloading = false;
      fps.reloadTimer = 0;
      fps.pumpCycleTimer = 0;
      fps.fireCooldown = 0.14;
      fps.recoilKick = 0.085;
      resetVMAnimParts(currentVM);
      if (weaponsHD.applyAttachmentsToModel) {
        weaponsHD.applyAttachmentsToModel(currentVM, fps.equippedAttachments[safeId]);
      }
      fps.gunsmithWeaponId = safeId;
      syncPlayer3pWeapon(safeId);
      if (!silent && sfx) sfx.playEquipSfx();

      updateFPSHud();
      return true;
    }

    function cycleOwnedWeapon(dir) {
      const owned = Array.from(fps.ownedWeapons).sort((a, b) => a - b);
      if (owned.length <= 1) return;
      const curPos = owned.indexOf(fps.weaponIdx);
      equipWeapon(owned[(curPos + dir + owned.length) % owned.length], false);
    }

    /* -----------------------------------------------------------------------
       2. REALISTIC AUDIO: 4-LAYER GUNSHOT, FOOTSTEPS (DRY/WET), SHELL CLINK!
       ----------------------------------------------------------------------- */
    let cachedNoiseBuf = null;
    function getNoiseBuffer(ctx) {
      if (cachedNoiseBuf && cachedNoiseBuf.sampleRate === ctx.sampleRate) return cachedNoiseBuf;
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      cachedNoiseBuf = buf;
      return buf;
    }

    function makeDistortionCurve(amount) {
      const n = 256, curve = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
      }
      return curve;
    }

    function playWeaponSfx(sfxType, gainScale = 1.0, suppressed = false) {
      if (sfx) { sfx.playGunshot(sfxType, gainScale, suppressed); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const nBuf = getNoiseBuffer(ctx);
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.45 * gainScale, t);
        master.connect(ctx.destination);

        const prof = {
          pistol:   { crackHz: 3800, blastHz: 1850, subHz: 125, dur: 0.14, tail: 0.24, drive: 26 },
          ar:       { crackHz: 3600, blastHz: 1650, subHz: 112, dur: 0.16, tail: 0.34, drive: 38 },
          shotgun:  { crackHz: 2400, blastHz: 950,  subHz: 78,  dur: 0.30, tail: 0.52, drive: 56 },
          barrett:  { crackHz: 2200, blastHz: 780,  subHz: 62,  dur: 0.42, tail: 0.72, drive: 72 },
          launcher: { crackHz: 1400, blastHz: 620,  subHz: 58,  dur: 0.46, tail: 0.55, drive: 42 }
        }[sfxType] || { crackHz: 3500, blastHz: 1600, subHz: 110, dur: 0.16, tail: 0.30, drive: 34 };

        const crackSrc = ctx.createBufferSource(); crackSrc.buffer = nBuf;
        const crackFlt = ctx.createBiquadFilter(); crackFlt.type = 'bandpass';
        crackFlt.frequency.setValueAtTime(prof.crackHz, t); crackFlt.Q.value = 1.2;
        const crackGain = ctx.createGain();
        crackGain.gain.setValueAtTime(1.15, t); crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
        crackSrc.connect(crackFlt); crackFlt.connect(crackGain); crackGain.connect(master);
        crackSrc.start(t, Math.random() * 0.4, 0.04);

        const blastSrc = ctx.createBufferSource(); blastSrc.buffer = nBuf;
        const blastFlt = ctx.createBiquadFilter(); blastFlt.type = 'lowpass';
        blastFlt.frequency.setValueAtTime(prof.blastHz * 1.8, t);
        blastFlt.frequency.exponentialRampToValueAtTime(240, t + prof.dur);
        const shaper = ctx.createWaveShaper(); shaper.curve = makeDistortionCurve(prof.drive);
        const blastGain = ctx.createGain();
        blastGain.gain.setValueAtTime(0.95, t); blastGain.gain.exponentialRampToValueAtTime(0.001, t + prof.dur);
        blastSrc.connect(blastFlt); blastFlt.connect(shaper); shaper.connect(blastGain); blastGain.connect(master);
        blastSrc.start(t, Math.random() * 0.4, prof.dur + 0.05);

        const subOsc = ctx.createOscillator(); subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(prof.subHz * 1.5, t);
        subOsc.frequency.exponentialRampToValueAtTime(28, t + Math.min(0.18, prof.dur));
        const subGain = ctx.createGain();
        subGain.gain.setValueAtTime(0.85, t); subGain.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.20, prof.dur));
        subOsc.connect(subGain); subGain.connect(master);
        subOsc.start(t); subOsc.stop(t + Math.min(0.22, prof.dur));

        if (gainScale > 0.5) {
          [0.065, 0.155].forEach((delay, idx) => {
            const echoSrc = ctx.createBufferSource(); echoSrc.buffer = nBuf;
            const echoFlt = ctx.createBiquadFilter(); echoFlt.type = 'bandpass';
            echoFlt.frequency.setValueAtTime(idx === 0 ? 780 : 480, t + delay); echoFlt.Q.value = 0.9;
            const echoGain = ctx.createGain();
            echoGain.gain.setValueAtTime(idx === 0 ? 0.24 : 0.11, t + delay);
            echoGain.gain.exponentialRampToValueAtTime(0.001, t + delay + prof.tail);
            echoSrc.connect(echoFlt); echoFlt.connect(echoGain); echoGain.connect(master);
            echoSrc.start(t + delay, Math.random() * 0.3, prof.tail + 0.05);
          });
        }
      } catch (e) {}
    }

    function playFootstepSfx(isWet, isLand = false) {
      if (sfx) { sfx.playFootstep(isWet, isLand); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const src = ctx.createBufferSource(); src.buffer = getNoiseBuffer(ctx);
        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(isWet ? (isLand ? 1500 : 1950) : (isLand ? 420 : 680), t);
        flt.Q.value = isWet ? 2.4 : 1.1;
        const g = ctx.createGain();
        const dur = isWet ? (isLand ? 0.19 : 0.13) : (isLand ? 0.11 : 0.065);
        g.gain.setValueAtTime((isLand ? 0.24 : 0.11) * (isWet ? 1.3 : 1.0), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(flt); flt.connect(g); g.connect(ctx.destination);
        src.start(t, Math.random() * 0.5, dur + 0.02);
      } catch (e) {}
    }

    function playShellClinkSfx(isShotgun = false) {
      if (sfx) { sfx.playShellClink(isShotgun); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.type = isShotgun ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(isShotgun ? 840 : 4100 + Math.random() * 900, t);
        osc.frequency.exponentialRampToValueAtTime(isShotgun ? 420 : 2800, t + 0.045);
        g.gain.setValueAtTime(0.055, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.055);
      } catch (e) {}
    }

    function playExplosionSfx(dist) {
      if (sfx) { sfx.playExplosion(dist < 60); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const atten = Math.max(0.18, 1.0 - dist / 160);
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.75 * atten, t); master.connect(ctx.destination);
        const nSrc = ctx.createBufferSource(); nSrc.buffer = getNoiseBuffer(ctx);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(920, t); lp.frequency.exponentialRampToValueAtTime(75, t + 1.15);
        const ng = ctx.createGain(); ng.gain.setValueAtTime(1.2, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 1.18);
        nSrc.connect(lp); lp.connect(ng); ng.connect(master); nSrc.start(t, 0, 1.2);
        const osc = ctx.createOscillator(); osc.type = 'sine';
        osc.frequency.setValueAtTime(82, t); osc.frequency.exponentialRampToValueAtTime(18, t + 0.65);
        const og = ctx.createGain(); og.gain.setValueAtTime(1.1, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.70);
        osc.connect(og); og.connect(master); osc.start(t); osc.stop(t + 0.72);
      } catch (e) {}
    }

    function playReloadStageSfx(stage) {
      if (sfx) { sfx.playReloadStage(stage, currentVM ? currentVM.meta.reloadStyle : 'rifle_mag'); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        if (stage === 1) {
          osc.type = 'triangle'; osc.frequency.setValueAtTime(520, t); osc.frequency.exponentialRampToValueAtTime(240, t + 0.065);
          g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        } else if (stage === 2) {
          osc.type = 'square'; osc.frequency.setValueAtTime(340, t); osc.frequency.exponentialRampToValueAtTime(780, t + 0.055);
          g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        } else {
          osc.type = 'sawtooth'; osc.frequency.setValueAtTime(940, t); osc.frequency.setValueAtTime(1320, t + 0.06);
          g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        }
        osc.connect(g); g.connect(ctx.destination); osc.start(t); osc.stop(t + 0.14);
      } catch (e) {}
    }

    function playWaterSplashSfx(big = false) {
      if (sfx) { sfx.playImpact('water'); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const dur = big ? 0.55 : 0.24;
        const src = ctx.createBufferSource(); src.buffer = getNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = big ? 1.4 : 2.6;
        bp.frequency.setValueAtTime(big ? 1150 : 1900, t); bp.frequency.exponentialRampToValueAtTime(big ? 380 : 660, t + dur);
        const g = ctx.createGain(); g.gain.setValueAtTime(big ? 0.45 : 0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(t, Math.random() * 0.3, dur + 0.04);
      } catch (e) {}
    }

    function playSurfaceImpactSfx(surfaceMat) {
      if (sfx) { sfx.playImpact(surfaceMat); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        if (surfaceMat === 'metal') {
          osc.type = 'triangle'; osc.frequency.setValueAtTime(2400 + Math.random() * 900, t); osc.frequency.exponentialRampToValueAtTime(1100, t + 0.16);
          g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        } else if (surfaceMat === 'wood') {
          osc.type = 'square'; osc.frequency.setValueAtTime(280, t); osc.frequency.exponentialRampToValueAtTime(110, t + 0.07);
          g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        } else {
          osc.type = 'sine'; osc.frequency.setValueAtTime(190, t); osc.frequency.exponentialRampToValueAtTime(65, t + 0.07);
          g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        }
        osc.connect(g); g.connect(ctx.destination); osc.start(t); osc.stop(t + 0.2);
      } catch (e) {}
    }

    function playHitSfx(kind) {
      if (sfx) { sfx.playHit(kind === 'bullseye' ? 'kill' : kind); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        if (kind === 'bullseye' || kind === 'headshot') {
          osc.type = 'sine'; osc.frequency.setValueAtTime(1240, t); osc.frequency.setValueAtTime(1760, t + 0.05);
          g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        } else if (kind === 'steel') {
          osc.type = 'triangle'; osc.frequency.setValueAtTime(1820, t); osc.frequency.exponentialRampToValueAtTime(920, t + 0.24);
          g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        } else if (kind === 'hurt') {
          osc.type = 'sawtooth'; osc.frequency.setValueAtTime(160, t); osc.frequency.exponentialRampToValueAtTime(60, t + 0.14);
          g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        } else {
          osc.type = 'sine'; osc.frequency.setValueAtTime(760, t); osc.frequency.exponentialRampToValueAtTime(420, t + 0.08);
          g.gain.setValueAtTime(0.20, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        }
        osc.connect(g); g.connect(ctx.destination); osc.start(t); osc.stop(t + 0.3);
      } catch (e) {}
    }

    function playCarCrashSfx(intensity = 0.7) {
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const src = ctx.createBufferSource(); src.buffer = getNoiseBuffer(ctx);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(180, t + 0.32);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.42 * intensity, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        src.connect(lp); lp.connect(g); g.connect(ctx.destination); src.start(t, 0, 0.36);
      } catch (e) {}
    }

    /* -----------------------------------------------------------------------
       3. TARGETS, 6 TACTICAL ENEMY AI BOTS, RARE WEAPON DROPS & AMMO CRATES
       ----------------------------------------------------------------------- */
    const targetGroup = new THREE.Group();
    scene.add(targetGroup);
    const targets = [];
    const hitMeshes = [];

    const enemyGroup = new THREE.Group();
    scene.add(enemyGroup);
    const enemies = [];       // { root, bodyMesh, headMesh, legL, legR, flashMesh, hp, maxHp, alive, respawnTimer, pos, patrolPts, patrolIdx, fireCd, strafeDir }
    const enemyHitMeshes = [];
    const enemyBullets = [];

    const dropGroup = new THREE.Group();
    scene.add(dropGroup);
    const groundDrops = [];
    const supplyDrops = [];   // Green/Yellow Ammo + Medkit crates!
    let nearestDrop = null;

    function makeBullseyeTex() {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 256, 256);
      [{ r: 122, col: '#1e293b' }, { r: 96, col: '#f8fafc' }, { r: 72, col: '#2563eb' }, { r: 48, col: '#ef4444' }, { r: 22, col: '#facc15' }].forEach(rg => {
        ctx.beginPath(); ctx.arc(128, 128, rg.r, 0, Math.PI * 2); ctx.fillStyle = rg.col; ctx.fill();
      });
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; return tex;
    }

    const TMAT = {
      bullseye: new THREE.MeshStandardMaterial({ map: makeBullseyeTex(), roughness: 0.65, metalness: 0.05 }),
      woodPost: new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.85 }),
      steel:    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.25 }),
      steelOrg: new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.4, roughness: 0.45 }),
      barrel:   new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.45, roughness: 0.40 }),
      barrelStr:new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }),
      droneBody:new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.28 }),
      droneGlow:new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 3.2 }),
      rail:     new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 }),
      // Enemy AI Tactical Soldier Materials
      botArmor: new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.65, metalness: 0.35 }),
      botVest:  new THREE.MeshStandardMaterial({ color: 0x3f4938, roughness: 0.78, metalness: 0.15 }),
      botHelmet:new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.48, metalness: 0.45 }),
      botVisor: new THREE.MeshStandardMaterial({ color: 0xff2a3c, emissive: 0xff1e32, emissiveIntensity: 3.2 }),
      botGun:   new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.4, metalness: 0.8 }),
      supplyBox:new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6, metalness: 0.2 }),
      supplyTop:new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.7 })
    };

    function addTarget(type, x, y, z, yaw = 0, extra = {}) {
      const root = new THREE.Group();
      root.position.set(x, y, z); root.rotation.y = yaw;
      let hitMesh = null, radius = 1.25, maxHp = 40;
      if (type === 'bullseye') {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 0.24), TMAT.woodPost); post.position.y = 1.1; root.add(post);
        const board = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.16, 24), TMAT.bullseye); board.rotation.x = Math.PI / 2; board.position.y = 2.5; root.add(board);
        hitMesh = board; radius = 1.3; maxHp = 9999;
      } else if (type === 'moving') {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.22, 0.3), TMAT.rail); rail.position.y = 0.25; root.add(rail);
        const carriage = new THREE.Group();
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.8, 0.22), TMAT.steel); post.position.y = 1.1; carriage.add(post);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 22), TMAT.bullseye); disc.rotation.x = Math.PI / 2; disc.position.y = 2.35; carriage.add(disc);
        root.add(carriage); hitMesh = disc; radius = 1.15; maxHp = 9999; extra.carriage = carriage;
      } else if (type === 'steel') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 0.9), TMAT.rail); base.position.y = 0.12; root.add(base);
        const hinge = new THREE.Group(); hinge.position.y = 0.24;
        const plate = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.1, 0.14), TMAT.steelOrg); plate.position.y = 1.15;
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 14), TMAT.steel); head.rotation.x = Math.PI / 2; head.position.y = 2.48;
        hinge.add(plate, head); root.add(hinge); hitMesh = plate; radius = 1.1; maxHp = 35; extra.hinge = hinge;
      } else if (type === 'drone') {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), TMAT.droneBody);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.12, 8, 20), TMAT.droneGlow); ring.rotation.x = Math.PI / 2;
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), TMAT.droneGlow); eye.position.z = 0.82;
        root.add(body, ring, eye); hitMesh = body; radius = 1.25; maxHp = 55;
      } else if (type === 'barrel') {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 1.85, 16), TMAT.barrel); cyl.position.y = 0.92;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.79, 0.28, 16), TMAT.barrelStr); band.position.y = 0.92;
        root.add(cyl, band); hitMesh = cyl; radius = 0.95; maxHp = 30;
      }
      targetGroup.add(root);
      const tObj = { type, root, hitMesh, radius, hp: maxHp, maxHp, knocked: false, respawnTimer: 0, basePos: new THREE.Vector3(x, y, z), phase: Math.random() * Math.PI * 2, speed: extra.speed || 1.6, carriage: extra.carriage || null, hinge: extra.hinge || null };
      hitMesh.userData.targetRef = tObj;
      targets.push(tObj); hitMeshes.push(hitMesh);
    }

    function spawnSupplyCrate(x, z, temporary = false) {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.62), TMAT.supplyBox); box.position.y = 0.27;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.10, 0.66), TMAT.supplyTop); lid.position.y = 0.56;
      grp.add(box, lid);
      dropGroup.add(grp);
      supplyDrops.push({ root: grp, pos: new THREE.Vector3(x, 0.4, z), active: true, respawnTimer: 0, temporary });
    }

    function playBulletTimeSfx(entering) {
      if (sfx) { sfx.playBulletTime(entering); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(); osc.type = 'sine';
        osc.frequency.setValueAtTime(entering ? 190 : 48, t);
        osc.frequency.exponentialRampToValueAtTime(entering ? 38 : 220, t + 0.34);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.38);
      } catch (e) {}
    }

    function playDashSfx(isJumpPad = false) {
      if (sfx) { sfx.playDash(isJumpPad); return; }
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const src = ctx.createBufferSource(); src.buffer = getNoiseBuffer(ctx);
        const flt = ctx.createBiquadFilter(); flt.type = 'bandpass';
        flt.frequency.setValueAtTime(isJumpPad ? 420 : 1200, t);
        flt.frequency.exponentialRampToValueAtTime(isJumpPad ? 2200 : 320, t + 0.22);
        const g = ctx.createGain();
        g.gain.setValueAtTime(isJumpPad ? 0.32 : 0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        src.connect(flt); flt.connect(g); g.connect(ctx.destination);
        src.start(t, 0, 0.25);
        if (isJumpPad) {
          const osc = ctx.createOscillator(); osc.type = 'triangle';
          osc.frequency.setValueAtTime(220, t); osc.frequency.exponentialRampToValueAtTime(880, t + 0.26);
          const og = ctx.createGain(); og.gain.setValueAtTime(0.22, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
          osc.connect(og); og.connect(ctx.destination); osc.start(t); osc.stop(t + 0.3);
        }
      } catch (e) {}
    }

    function playKillChimeSfx(isHead = false) {
      if (!isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const t = ctx.currentTime;
        const freqs = isHead ? [880, 1318.5, 1760] : [659.2, 987.8];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator(); osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, t + idx * 0.032);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.18, t + idx * 0.032);
          g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.032 + 0.22);
          osc.connect(g); g.connect(ctx.destination);
          osc.start(t + idx * 0.032); osc.stop(t + idx * 0.032 + 0.24);
        });
      } catch (e) {}
    }

    function spawnEnemyShatter(pos, knockDir) {
      const gibGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
      const colors = [0xef4444, 0xf97316, 0x334155, 0xfacc15, 0x1e293b];
      for (let i = 0; i < 14; i++) {
        const col = colors[i % colors.length];
        const m = new THREE.Mesh(gibGeo, new THREE.MeshBasicMaterial({ color: col }));
        m.position.set(pos.x + (Math.random() - 0.5) * 0.6, pos.y + 0.7 + Math.random() * 0.9, pos.z + (Math.random() - 0.5) * 0.6);
        m.scale.setScalar(0.65 + Math.random() * 0.9);
        const ang = Math.random() * Math.PI * 2;
        const spd = 5.5 + Math.random() * 9.5;
        const vel = new THREE.Vector3(Math.cos(ang) * spd, 4.5 + Math.random() * 8.5, Math.sin(ang) * spd);
        if (knockDir) vel.addScaledVector(knockDir, 7.5);
        scene.add(m);
        shrapnel.push({ mesh: m, vel, life: 0.75 + Math.random() * 0.45 });
      }
      // Bright kill flash burst ring!
      const ring = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
      ring.position.set(pos.x, pos.y + 1.0, pos.z);
      scene.add(ring);
      shockRings.push({ mesh: ring, life: 0.32, maxLife: 0.32, growSpeed: 5.5 });
    }

    function spawnEnemyBot(spawnX, spawnZ, patrolPts, role = 'assault') {
      const rig = window.ApexHumanRig.createHumanRig({ isPlayer: false, role });
      rig.root.position.set(spawnX, 0, spawnZ);
      enemyGroup.add(rig.root);

      const stats = {
        assault: { hp: 75,  pts: 35, spd: 3.9, range: 44, dmg: 6 },
        rusher:  { hp: 65,  pts: 40, spd: 6.2, range: 17, dmg: 8 },
        sniper:  { hp: 70,  pts: 55, spd: 3.1, range: 76, dmg: 15 },
        heavy:   { hp: 160, pts: 80, spd: 2.5, range: 38, dmg: 8 }
      }[role] || { hp: 75, pts: 35, spd: 3.9, range: 44, dmg: 6 };

      const bot = {
        rig, role, root: rig.root, bodyMesh: rig.bodyMesh, torsoMat: rig.torsoMat, headMesh: rig.headMesh,
        flashMesh: rig.flashMesh, laserBeam: rig.laserBeam, stridePhase: Math.random() * 6.28, moveSpd: 0, recoilAnim: 0,
        aimCharge: 0, baseSpd: stats.spd, attackRange: stats.range, bulletDmg: stats.dmg, bounty: stats.pts,
        hp: stats.hp, maxHp: stats.hp, alive: true, respawnTimer: 0, fallTimer: 0,
        hitFlash: 0, knockVel: new THREE.Vector3(),
        pos: new THREE.Vector3(spawnX, 0, spawnZ),
        spawnPos: new THREE.Vector3(spawnX, 0, spawnZ),
        patrolPts, patrolIdx: 0, fireCd: 1.1 + Math.random() * 1.4, flashTimer: 0, strafeDir: 1
      };
      rig.bodyMesh.userData.enemyRef = bot; rig.bodyMesh.userData.isHead = false;
      rig.headMesh.userData.enemyRef = bot; rig.headMesh.userData.isHead = true;
      enemies.push(bot);
      enemyHitMeshes.push(rig.bodyMesh, rig.headMesh);
    }

    const LOOT_SPOTS = [
      [ 20,  20], [-20, -20], [ 34, -22], [-34,  22],
      [ 66,  36], [ 66, -36], [-66,  40], [-66, -40],
      [ 36,  72], [-36,  72], [ 40, -72], [-40, -72],
      [ 96,  86], [-96,  86], [ 96, -86], [-96, -86],
      [ 72,   0], [-72,   0] // Top of the 2nd-floor Sniper Watchtowers!!
    ];

    function rollDropWeaponId() {
      const pool = weaponsHD.WEAPON_CATALOG.filter(w => w.dropWeight > 0);
      const total = pool.reduce((s, w) => s + w.dropWeight, 0);
      let r = Math.random() * total;
      for (let i = 0; i < pool.length; i++) { r -= pool[i].dropWeight; if (r <= 0) return pool[i].id; }
      return pool[0].id;
    }

    function createSingleDrop(x, z, weaponId) {
      const meta = weaponsHD.WEAPON_CATALOG[weaponId];
      const col = meta.rarityColor || 0x38bdf8;
      const floorY = arenaSystem ? arenaSystem.getFloorHeightAt(x, z, 6.0).y : 0;
      const root = new THREE.Group();
      root.position.set(x, floorY, z);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.92, 24),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; root.add(ring);

      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.28, 4.2, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.position.y = 2.1; root.add(beam);

      const modelGrp = weaponsHD.createPickupMesh(weaponId);
      modelGrp.scale.setScalar(1.85); modelGrp.position.set(0, 0.85, 0); root.add(modelGrp);

      dropGroup.add(root);
      groundDrops.push({ weaponId, root, modelGrp, pos: new THREE.Vector3(x, floorY + 0.85, z), active: true, respawnTimer: 0 });
    }

    function buildShootingTargets() {
      while (targetGroup.children.length) targetGroup.remove(targetGroup.children[0]);
      while (enemyGroup.children.length) enemyGroup.remove(enemyGroup.children[0]);
      while (dropGroup.children.length) dropGroup.remove(dropGroup.children[0]);
      targets.length = 0; hitMeshes.length = 0;
      enemies.length = 0; enemyHitMeshes.length = 0;
      groundDrops.length = 0; supplyDrops.length = 0; nearestDrop = null;

      // 1) Interactive Targets around Arena
      for (let i = -2; i <= 2; i++) addTarget('bullseye', i * 4.5, 0, -44, 0);
      for (let i = -1; i <= 1; i++) addTarget('steel', i * 6.0, 0, -54, 0);
      addTarget('barrel', -13, 0, -48, 0); addTarget('barrel', 13, 0, -48, 0);
      addTarget('moving', 0, 0, -68, 0, { speed: 1.7 });
      [[52, 14, 'steel', -Math.PI / 2], [-52, -14, 'steel', Math.PI / 2], [0, 56, 'moving', Math.PI],
       [82, 82, 'barrel', 0], [-82, 82, 'barrel', 0], [82, -82, 'barrel', 0], [-82, -82, 'barrel', 0]].forEach(([x, z, t, yaw]) => addTarget(t, x, 0, z, yaw));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addTarget('drone', Math.cos(a) * 78, 8.2 + (i % 2) * 2.5, Math.sin(a) * 78, -a, { speed: 1.2 + (i % 3) * 0.2 });
      }

      // 2) 5 Balanced Human Soldiers across 4 Archetypes (Fun, Fair Solo Combat!)
      const botRoutes = [
        { x:  32, z: -38, role: 'assault', pts: [[32, -38], [58, -28], [46, -60]] },
        { x: -32, z: -38, role: 'rusher',  pts: [[-32, -38], [-58, -28], [-46, -60]] },
        { x:  54, z:  42, role: 'sniper',  pts: [[54, 42], [28, 62], [70, 56]] },
        { x: -54, z:  42, role: 'assault', pts: [[-54, 42], [-28, 62], [-70, 56]] },
        { x:   0, z: -88, role: 'heavy',   pts: [[-26, -88], [26, -88]] }
      ];
      botRoutes.forEach(r => spawnEnemyBot(r.x, r.z, r.pts, r.role));

      // 3) Weapons & Ammo are 100% purchased via [B] Armory Points Shop (No free map weapon drops!)
      // 4) 6 Tactical Medkit / Armor Crates around Cover (HP & Armor ONLY — Ammo must be bought with Points!)
      [[18, -18], [-18, 18], [58, 0], [-58, 0], [0, 62], [0, -76]].forEach(([x, z]) => spawnSupplyCrate(x, z, false));
    }

    function pickupNearestWeapon() {
      if (!fps.active || !nearestDrop || !nearestDrop.active) return false;
      const wId = nearestDrop.weaponId;
      const meta = weaponsHD.WEAPON_CATALOG[wId];
      const alreadyOwned = fps.ownedWeapons.has(wId);
      fps.ownedWeapons.add(wId);
      fps.reserves[wId] = Math.min(meta.maxReserve, fps.reserves[wId] + meta.magSize * 2);

      nearestDrop.active = false; nearestDrop.root.visible = false; nearestDrop.respawnTimer = 45.0; nearestDrop = null;
      playReloadStageSfx(3);
      equipWeapon(wId, true);
      if (showToast) showToast(alreadyOwned ? `[${meta.num}] ${meta.name} 탄약 보충!` : `무기 획득! [${meta.num}] ${meta.name} 장착!`);
      const pEl = document.getElementById('fps-pickup-prompt'); if (pEl) pEl.classList.remove('show');
      return true;
    }

    /* -----------------------------------------------------------------------
       4. REAL BALLISTIC BULLETS, WALL-ALIGNED DECALS, BOUNCING SHELLS & EXPLOSIONS
       ----------------------------------------------------------------------- */
    const activeBullets = [], activeRockets = [], smokePuffs = [], fireballs = [];
    const shrapnel = [], shockRings = [], waterDrops = [], shellCasings = [], bulletHoles = [];

    const bulletGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.22, 6); bulletGeo.rotateX(Math.PI / 2);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffdf85 });
    const enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const trailGeo  = new THREE.CylinderGeometry(0.008, 0.002, 1.45, 5); trailGeo.rotateX(Math.PI / 2);
    const trailMat  = new THREE.MeshBasicMaterial({ color: 0xffc864, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    const enemyTrailMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });

    const puffGeo   = new THREE.DodecahedronGeometry(0.65, 1);
    const sparkGeo  = new THREE.BoxGeometry(0.09, 0.09, 0.28);
    const dropGeo   = new THREE.SphereGeometry(0.085, 6, 5);
    const dropMat   = new THREE.MeshPhysicalMaterial({ color: 0xdcf4ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.88, clearcoat: 1.0 });
    const plumeGeo  = new THREE.ConeGeometry(0.34, 1.5, 8);
    const rippleGeo = new THREE.RingGeometry(0.18, 0.30, 20); rippleGeo.rotateX(-Math.PI / 2);
    // Flat decal geometry facing +Z so quaternion.setFromUnitVectors((0,0,1), worldNormal) aligns flush to ANY wall OR floor!!
    const decalGeo  = new THREE.CircleGeometry(0.095, 10);
    const holeMat   = new THREE.MeshBasicMaterial({ color: 0x0b0d11, transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide });
    const craterGeo = new THREE.CircleGeometry(2.6, 18); craterGeo.rotateX(-Math.PI / 2);
    const craterMat = new THREE.MeshBasicMaterial({ color: 0x101114, transparent: true, opacity: 0.78, depthWrite: false });
    const brassShellGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.032, 6);
    const redShellGeo   = new THREE.CylinderGeometry(0.012, 0.012, 0.052, 7);
    const brassShellMat = new THREE.MeshStandardMaterial({ color: 0xe5b442, metalness: 0.92, roughness: 0.22 });
    const redShellMat   = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.2, roughness: 0.45 });
    const _zAxis = new THREE.Vector3(0, 0, 1);

    function spawnSmokePuff(pos, vel, startScale, endScale, life, colorHex, opacity = 0.58) {
      const m = new THREE.Mesh(puffGeo, new THREE.MeshStandardMaterial({
        color: colorHex, roughness: 1.0, metalness: 0.0, transparent: true, opacity, depthWrite: false
      }));
      m.position.copy(pos); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      m.scale.setScalar(startScale); scene.add(m);
      smokePuffs.push({ mesh: m, vel, startScale, endScale, life, maxLife: life, startOp: opacity });
    }

    function spawnVolumetricExplosion(pos, radius, triggerChain = true) {
      const distToCam = pos.distanceTo(camera.position);
      fps.camShake = Math.min(0.45, fps.camShake + Math.max(0.04, (1.0 - distToCam / 95) * 0.38));
      blastLight.position.set(pos.x, pos.y + 2.2, pos.z); blastLight.intensity = 18.0; blastLightTimer = 0.28;
      playExplosionSfx(distToCam);

      if (pos.y <= 0.8 && getRoadPuddleWetness(pos.x, pos.z) > 0.14) {
        spawnWaterSplash(new THREE.Vector3(pos.x, 0.05, pos.z), 3.0);
      }

      const firePalette = [0xfff6cc, 0xffc83b, 0xff771a, 0xd9380a];
      for (let i = 0; i < 16; i++) {
        const fm = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({
          color: firePalette[i % 4], transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        const ang = Math.random() * Math.PI * 2, r = Math.random() * 1.4, s0 = 0.6 + Math.random() * 0.9;
        fm.position.set(pos.x + Math.cos(ang) * r, pos.y + 0.4 + Math.random() * 1.2, pos.z + Math.sin(ang) * r);
        fm.scale.setScalar(s0); scene.add(fm);
        fireballs.push({ mesh: fm, vel: new THREE.Vector3(Math.cos(ang) * (2.5 + Math.random() * 5.5), 4.5 + Math.random() * 7.5, Math.sin(ang) * (2.5 + Math.random() * 5.5)), startScale: s0, endScale: 2.8 + Math.random() * 3.4, life: 0.34 + Math.random() * 0.32, maxLife: 0.66 });
      }
      for (let i = 0; i < 22; i++) {
        const ang = Math.random() * Math.PI * 2, r = Math.random() * 2.4;
        spawnSmokePuff(new THREE.Vector3(pos.x + Math.cos(ang) * r, pos.y + 0.6 + Math.random() * 2.0, pos.z + Math.sin(ang) * r), new THREE.Vector3(Math.cos(ang) * (1.2 + Math.random() * 3.2), 3.2 + Math.random() * 6.2, Math.sin(ang) * (1.2 + Math.random() * 3.2)), 0.9 + Math.random() * 0.9, 4.5 + Math.random() * 4.0, 1.5 + Math.random() * 1.2, i % 3 === 0 ? 0x1e2024 : 0x3a3d42, 0.68);
      }
      for (let i = 0; i < 26; i++) {
        const sm = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe49e : 0xff7b22 }));
        sm.position.set(pos.x, pos.y + 0.5, pos.z);
        const ang = Math.random() * Math.PI * 2, spd = 8 + Math.random() * 18;
        scene.add(sm); shrapnel.push({ mesh: sm, vel: new THREE.Vector3(Math.cos(ang) * spd, 6 + Math.random() * 14, Math.sin(ang) * spd), life: 0.8 + Math.random() * 0.7 });
      }
      const ringM = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xd8c8b0, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide }));
      ringM.position.set(pos.x, Math.max(0.06, pos.y * 0.1), pos.z); scene.add(ringM);
      shockRings.push({ mesh: ringM, life: 0.55, maxLife: 0.55, growSpeed: 32.0 });

      if (pos.y < 1.5) {
        const cr = new THREE.Mesh(craterGeo, craterMat); cr.position.set(pos.x, 0.032, pos.z);
        scene.add(cr); bulletHoles.push(cr); if (bulletHoles.length > 84) scene.remove(bulletHoles.shift());
      }

      if (triggerChain) {
        targets.forEach(t => { if (t.knocked) return; const wp = new THREE.Vector3(); t.hitMesh.getWorldPosition(wp); if (wp.distanceTo(pos) <= radius) damageTarget(t, 190, wp, false); });
        enemies.forEach(e => { if (!e.alive) return; if (e.pos.distanceTo(pos) <= radius) damageEnemy(e, 240, false, pos); });
        if (combatDirector) {
          const re = combatDirector.getRadarEntities();
          re.pursuitCars.forEach(pc => { if (pc.alive && pc.pos.distanceTo(pos) <= radius + 2) combatDirector.damagePursuitCar(pc, 220, pos); });
          if (re.boss && re.boss.alive && re.boss.pos.distanceTo(pos) <= radius + 12) combatDirector.damageBoss(320, false, pos);
        }
      }
    }

    function spawnWaterSplash(pos, power = 1.0) {
      const dropCount = Math.min(36, Math.round(16 * power));
      for (let i = 0; i < dropCount; i++) {
        const m = new THREE.Mesh(dropGeo, dropMat);
        m.position.set(pos.x + (Math.random() - 0.5) * 0.25, pos.y + 0.08, pos.z + (Math.random() - 0.5) * 0.25);
        const ang = Math.random() * Math.PI * 2, spd = (1.1 + Math.random() * 2.8) * Math.sqrt(power), vy = (4.4 + Math.random() * 5.6) * Math.sqrt(power);
        m.scale.setScalar((0.55 + Math.random() * 1.1) * Math.min(2.0, power)); scene.add(m);
        waterDrops.push({ mesh: m, vel: new THREE.Vector3(Math.cos(ang) * spd, vy, Math.sin(ang) * spd), floorY: pos.y, life: 0.55 + Math.random() * 0.35 });
      }
      const plume = new THREE.Mesh(plumeGeo, new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.72, depthWrite: false }));
      plume.position.set(pos.x, pos.y + 0.38 * power, pos.z); scene.add(plume);
      fireballs.push({ mesh: plume, vel: new THREE.Vector3(0, 1.2, 0), startScale: 0.5 * power, endScale: 1.45 * power, life: 0.26, maxLife: 0.26, isPlume: true });
      for (let r = 0; r < 2; r++) {
        const ring = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xe8f8ff, transparent: true, opacity: 0.78 - r * 0.2, depthWrite: false, side: THREE.DoubleSide }));
        ring.position.set(pos.x, pos.y + 0.045, pos.z); scene.add(ring);
        shockRings.push({ mesh: ring, life: 0.60 + r * 0.18, maxLife: 0.60 + r * 0.18, growSpeed: (4.6 + r * 2.0) * Math.sqrt(power) });
      }
      playWaterSplashSfx(power > 1.8);
    }

    function spawnSurfaceImpact(pos, surfaceMat, worldNormal) {
      playSurfaceImpactSfx(surfaceMat);
      if (surfaceMat === 'metal') {
        for (let i = 0; i < 7; i++) {
          const sm = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffe07d }));
          sm.position.copy(pos); const ang = Math.random() * Math.PI * 2; scene.add(sm);
          shrapnel.push({ mesh: sm, vel: new THREE.Vector3(Math.cos(ang) * 6, 2 + Math.random() * 5, Math.sin(ang) * 6), life: 0.25 + Math.random() * 0.2 });
        }
      } else if (surfaceMat === 'wood') {
        spawnSmokePuff(pos, new THREE.Vector3(0, 1.4, 0), 0.22, 0.85, 0.42, 0x9c7448, 0.52);
      } else {
        spawnSmokePuff(pos, new THREE.Vector3(0, 1.6, 0), 0.25, 0.95, 0.46, 0x8e9299, 0.48);
        for (let i = 0; i < 4; i++) {
          const sm = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffcb74 }));
          sm.position.copy(pos); scene.add(sm);
          shrapnel.push({ mesh: sm, vel: new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6), life: 0.2 });
        }
      }
      // WALL & FLOOR ALIGNED BULLET HOLE DECAL (works on vertical containers, concrete barriers AND asphalt!)
      const n = (worldNormal && worldNormal.lengthSq() > 0.01) ? worldNormal.clone().normalize() : new THREE.Vector3(0, 1, 0);
      const decal = new THREE.Mesh(decalGeo, holeMat);
      decal.position.copy(pos).addScaledVector(n, 0.025);
      decal.quaternion.setFromUnitVectors(_zAxis, n);
      scene.add(decal);
      bulletHoles.push(decal);
      if (bulletHoles.length > 84) scene.remove(bulletHoles.shift());
    }

    function ejectShellCasing(meta) {
      if (!currentVM || meta.shellType === 'none') return;
      const isRed = meta.shellType === 'shotgun_red', isHeavy = meta.shellType === 'brass_heavy';
      const m = new THREE.Mesh(isRed ? redShellGeo : brassShellGeo, isRed ? redShellMat : brassShellMat);
      if (isHeavy) m.scale.set(1.45, 1.65, 1.45);
      const wp = currentVM.ejectPos.clone(); currentVM.group.localToWorld(wp); m.position.copy(wp);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const vel = right.multiplyScalar(2.4 + Math.random() * 1.4).addScaledVector(up, 1.8 + Math.random() * 1.1);
      scene.add(m);
      shellCasings.push({
        mesh: m, vel, isRed, bounced: false,
        rotVel: new THREE.Vector3(12 + Math.random() * 14, 10 + Math.random() * 14, 8 + Math.random() * 10),
        life: 2.2
      });
      if (shellCasings.length > 42) scene.remove(shellCasings.shift().mesh);
    }

    function createFlyingRocketMesh() {
      const g = new THREE.Group();
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.28, 10), new THREE.MeshStandardMaterial({ color: 0x45543a, roughness: 0.5 }));
      head.rotation.x = Math.PI / 2; head.position.z = 0.24;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.52, 8), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
      body.rotation.x = Math.PI / 2;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 8), new THREE.MeshBasicMaterial({ color: 0xffaa33, blending: THREE.AdditiveBlending }));
      flame.rotation.x = -Math.PI / 2; flame.position.z = -0.44;
      g.add(head, body, flame); return g;
    }

    /* -----------------------------------------------------------------------
       5. DAMAGE, SCORING, HITMARKERS, PLAYER HP & CAR ROADKILLS
       ----------------------------------------------------------------------- */
    let hitMarkerTimer = 0;
    function flashHitMarker(isGold) {
      hitMarkerTimer = 0.16;
      const hm = document.getElementById('fps-hitmarker');
      if (hm) { hm.classList.add('show'); hm.classList.toggle('gold', !!isGold); }
    }

    function damagePlayer(amount, tSec) {
      if (!fps.active || fps.dashInvuln > 0) return;
      fps.lastDamageTime = tSec;
      fps.damageFlash = 1.0;
      fps.camShake = Math.min(0.28, fps.camShake + 0.10);
      playHitSfx('hurt');
      if (fps.armor > 0) {
        const absorb = Math.min(fps.armor, Math.ceil(amount * 0.65));
        fps.armor -= absorb;
        fps.hp -= (amount - absorb);
      } else {
        fps.hp -= amount;
      }
      if (fps.hp <= 0) {
        fps.hp = 0;
        if (fps.mpActive && onPlayerDeath) {
          onPlayerDeath();
        } else if (combatDirector && combatDirector.director.matchState === 'playing') {
          combatDirector.endMatch('wasted');
        } else {
          fps.hp = fps.maxHp; fps.armor = fps.maxArmor;
          fps.pos.set(0, 1.72, 12); fps.velY = 0; fps.combo = 0;
        }
      }
      updateFPSHud();
    }

    function damageEnemy(bot, dmg, isHead, hitPoint, isRoadkill = false, hitDir = null, knockForce = 6.5) {
      if (!bot.alive) return;
      const finalDmg = isHead ? dmg * 2.5 : dmg;
      bot.hp -= finalDmg;

      // Punchy Hit-Flash + Physical Knockback Impulse!
      bot.hitFlash = 0.11;
      if (bot.torsoMat) { bot.torsoMat.emissive.setHex(isHead ? 0xfacc15 : 0xffffff); bot.torsoMat.emissiveIntensity = 2.6; }
      if (hitDir) {
        bot.knockVel.x += hitDir.x * knockForce;
        bot.knockVel.z += hitDir.z * knockForce;
      }

      if (bot.hp <= 0) {
        bot.alive = false; bot.respawnTimer = 7.5; bot.fallTimer = 0;
        bot.root.visible = false;
        fps.kills++; fps.sessionHits++;
        fps.hitStopTimer = isRoadkill ? 0.018 : 0.024;
        fps.btEnergy = Math.min(fps.maxBtEnergy, fps.btEnergy + 14);

        const feverMult = (combatDirector && combatDirector.director.feverTimer > 0) ? 1.5 : 1;
        const baseBounty = bot.bounty || 25;
        const pts = Math.round((isHead ? baseBounty + 15 : baseBounty) * feverMult);
        fps.sessionScore += pts;
        if (onAwardPoints) onAwardPoints(pts);

        spawnEnemyShatter(bot.pos, hitDir);
        if (sfx) sfx.playHit(isHead ? 'headshot' : 'kill'); else playKillChimeSfx(isHead);
        flashHitMarker(true);
        spawnSupplyCrate(bot.pos.x, bot.pos.z, true);

        if (combatDirector) combatDirector.registerKill({ isHead, isRoadkill });
      } else {
        if (isHead) fps.hitStopTimer = Math.max(fps.hitStopTimer, 0.014);
        playHitSfx(isHead ? 'headshot' : 'hit');
        flashHitMarker(isHead);
      }
      updateFPSHud();
    }

    function checkCarRoadkill(carPos, carSpeed) {
      if (Math.abs(carSpeed) < 12) return false;
      let hit = false;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive) continue;
        if (Math.hypot(e.pos.x - carPos.x, e.pos.z - carPos.z) < 3.1) {
          damageEnemy(e, 999, false, e.pos, true);
          playCarCrashSfx(0.8);
          hit = true;
        }
      }
      return hit;
    }

    function damageTarget(t, dmg, hitPoint, allowChain = true) {
      if (t.knocked) return;
      fps.combo = Math.min(20, fps.combo + 1); fps.comboTimer = 3.2;
      const mult = Math.min(5, 1 + Math.floor(fps.combo / 4));
      let basePts = 30, label = '', isGold = false;

      if (t.type === 'bullseye' || t.type === 'moving') {
        const center = new THREE.Vector3(); t.hitMesh.getWorldPosition(center);
        const dist = center.distanceTo(hitPoint);
        if (dist < 0.36) { basePts = t.type === 'moving' ? 140 : 100; label = `BULLSEYE +${basePts * mult}P`; isGold = true; playHitSfx('bullseye'); }
        else if (dist < 0.78) { basePts = 55; label = `INNER +${basePts * mult}P`; playHitSfx('hit'); }
        else { basePts = 25; label = `+${basePts * mult}P`; playHitSfx('hit'); }
        t.hitMesh.scale.set(1.08, 1.0, 1.08); setTimeout(() => { if (t.hitMesh) t.hitMesh.scale.set(1, 1, 1); }, 85);
      } else if (t.type === 'steel') {
        t.hp -= dmg; playHitSfx('steel');
        if (t.hp <= 0) { t.knocked = true; t.respawnTimer = 3.2; basePts = 80; label = `STEEL DOWN +${basePts * mult}P`; isGold = true; }
        else { basePts = 20; label = `+${basePts * mult}P`; }
      } else if (t.type === 'drone') {
        t.hp -= dmg;
        if (t.hp <= 0) { t.knocked = true; t.root.visible = false; t.respawnTimer = 4.5; basePts = 150; label = `DRONE DESTROYED +${basePts * mult}P`; isGold = true; spawnVolumetricExplosion(hitPoint, 6, false); }
        else { basePts = 30; label = `+${basePts * mult}P`; playHitSfx('steel'); }
      } else if (t.type === 'barrel') {
        t.hp -= dmg;
        if (t.hp <= 0) { t.knocked = true; t.root.visible = false; t.respawnTimer = 6.5; basePts = 100; label = `BOOM! +${basePts * mult}P`; isGold = true; spawnVolumetricExplosion(hitPoint, 15, allowChain); }
        else { basePts = 20; label = `+${basePts * mult}P`; playHitSfx('steel'); }
      }

      const awarded = 0; // Points come from real combat kills, not target range farming!
      fps.sessionHits++;
      flashHitMarker(isGold); updateFPSHud();
    }

    /* -----------------------------------------------------------------------
       6. FIRING & ARTICULATED LEFT-HAND RELOAD CHOREOGRAPHY (NO GHOST RELOAD!)
       ----------------------------------------------------------------------- */
    const raycaster = new THREE.Raycaster();

    function getWeaponMods(wId) {
      const meta = weaponsHD.WEAPON_CATALOG[wId] || weaponsHD.WEAPON_CATALOG[0];
      const eq = fps.equippedAttachments[wId] || {};
      let recoilMult = 1.0, spreadMult = 1.0, reloadMult = 1.0, magMult = 1.0, adsFov = meta.adsFov, adsSpeedMult = 1.0, suppressed = false;
      const cat = weaponsHD.ATTACHMENT_CATALOG || [];
      Object.values(eq).forEach(attId => {
        if (!attId) return;
        const a = cat.find(x => x.id === attId);
        if (!a) return;
        if (a.recoilMult) recoilMult *= a.recoilMult;
        if (a.spreadMult) spreadMult *= a.spreadMult;
        if (a.reloadMult) reloadMult *= a.reloadMult;
        if (a.magMult) magMult *= a.magMult;
        if (a.adsFovDelta) adsFov = Math.max(14, adsFov + a.adsFovDelta);
        if (a.adsFovOverride) adsFov = Math.min(adsFov, meta.id === 3 ? 12 : a.adsFovOverride);
        if (a.adsSpeedMult) adsSpeedMult *= a.adsSpeedMult;
        if (a.suppressed) suppressed = true;
      });
      // When reddot is mounted on Barrett sniper, use crisp fast reflex zoom (42°) instead of forced 8× sniper FOV
      if (meta.id === 3 && eq.optic === 'reddot') adsFov = 42;
      const opticCfg = weaponsHD.getOpticAdsConfig
        ? weaponsHD.getOpticAdsConfig(meta, eq)
        : { adsOffset: meta.adsOffset, aimY: -meta.adsOffset.y, hasScopeOverlay: meta.id === 3 || eq.optic === 'acog4x', scopeLabel: eq.optic === 'acog4x' ? '4× ACOG' : (meta.id === 3 ? '8× BARRETT' : '') };
      return {
        recoilMult, spreadMult, reloadMult, adsFov, adsSpeedMult, suppressed,
        adsOffset: opticCfg.adsOffset,
        hasScopeOverlay: !!opticCfg.hasScopeOverlay,
        scopeLabel: opticCfg.scopeLabel || '',
        magSize: Math.max(meta.magSize, Math.round(meta.magSize * magMult)),
        reloadSec: meta.reloadSec * reloadMult
      };
    }

    function buyOrToggleAttachment(wId, attId) {
      if (!fps.ownedWeapons.has(wId)) return false;
      const cat = weaponsHD.ATTACHMENT_CATALOG || [];
      const part = cat.find(x => x.id === attId);
      if (!part) return false;
      const ownedSet = fps.ownedAttachments[wId];
      const eq = fps.equippedAttachments[wId];

      if (!ownedSet.has(attId)) {
        const curPts = getPoints ? getPoints() : 0;
        if (curPts < part.price) return false;
        if (onSpendPoints && !onSpendPoints(part.price)) return false;
        ownedSet.add(attId);
        eq[part.slot] = attId;
        if (sfx) sfx.playPurchase();
      } else {
        eq[part.slot] = (eq[part.slot] === attId) ? null : attId;
        if (sfx) sfx.playEquipSfx();
      }

      // Apply 3D attachment mesh immediately if this weapon is currently equipped!
      const mods = getWeaponMods(wId);
      if (fps.mags[wId] > mods.magSize) fps.mags[wId] = mods.magSize;
      if (part.id === 'extmag' && eq.mag === 'extmag') fps.mags[wId] = mods.magSize;
      if (wId === fps.weaponIdx && currentVM && weaponsHD.applyAttachmentsToModel) {
        weaponsHD.applyAttachmentsToModel(currentVM, eq);
        fps.ammo = fps.mags[wId];
      }
      updateFPSHud();
      renderArmoryGrid();
      return true;
    }

    function startReload() {
      if (!currentVM || fps.reloading) return;
      const wId = fps.weaponIdx;
      const mods = getWeaponMods(wId);
      if (fps.mags[wId] >= mods.magSize) return;
      if (fps.reserves[wId] <= 0) {
        if (sfx) sfx.playDryFire();
        return;
      }
      fps.reloading = true;
      fps.reloadTimer = mods.reloadSec;
      fps.reloadStageFired = 0;
      playReloadStageSfx(1);
      updateFPSHud();
    }

    // Smart Auto-Lock Car Roof Autocannon (Auto-aims onto nearest enemy/pursuit/boss in forward cone!)
    let carCannonCd = 0;
    let carCannonSide = 1;
    function fireCarCannon(carPos, carHeading, carPitch = 0) {
      if (carCannonCd > 0) return;
      if (combatDirector && combatDirector.director.matchState !== 'playing') return;
      carCannonCd = 0.105; // ~570 RPM twin autocannon!
      carCannonSide *= -1;
      const fwd = new THREE.Vector3(Math.sin(carHeading), Math.max(-0.02, -carPitch + 0.02), Math.cos(carHeading)).normalize();
      const right = new THREE.Vector3(Math.cos(carHeading), 0, -Math.sin(carHeading));
      const origin = carPos.clone().addScaledVector(fwd, 2.5).addScaledVector(right, carCannonSide * 0.78);
      origin.y += 1.05;

      // Smart Lock-On Cone: 34° default, 52° with Homing Car Turret upgrade!
      const minCos = Math.cos((34 * Math.PI) / 180);
      let bestDir = fwd.clone();
      let bestScore = Infinity;
      const tryLock = (tPos, bonusWeight = 1.0) => {
        const toT = tPos.clone().sub(origin);
        const dist = toT.length();
        if (dist < 3 || dist > 155) return;
        const dir = toT.multiplyScalar(1 / dist);
        const dot = dir.dot(fwd);
        if (dot >= minCos) {
          const score = dist * bonusWeight * (1.25 - dot * 0.5);
          if (score < bestScore) { bestScore = score; bestDir = dir; }
        }
      };
      for (let i = 0; i < enemies.length; i++) {
        if (enemies[i].alive) tryLock(new THREE.Vector3(enemies[i].pos.x, enemies[i].pos.y + 1.25, enemies[i].pos.z), 1.0);
      }
      if (combatDirector) {
        const rd = combatDirector.getRadarData();
        if (rd.pursuits) rd.pursuits.forEach(p => { if (p.alive) tryLock(new THREE.Vector3(p.pos.x, 1.1, p.pos.z), 0.9); });
        if (rd.boss && rd.boss.alive) tryLock(rd.boss.pos.clone(), 0.75);
      }

      const bGrp = new THREE.Group();
      bGrp.add(new THREE.Mesh(bulletGeo, bulletMat));
      const tl = new THREE.Mesh(trailGeo, trailMat); tl.position.z = -0.78; bGrp.add(tl);
      bGrp.position.copy(origin); bGrp.lookAt(origin.clone().add(bestDir));
      scene.add(bGrp);
      activeBullets.push({
        mesh: bGrp, pos: origin, vel: bestDir.multiplyScalar(720),
        damage: 40, sfxType: 'ar', life: 0.75,
        isFirstPellet: true, fromCar: true,
        explosiveCar: false, pierceLeft: 0
      });
      playWeaponSfx('ar', 0.68);
    }

    function spawnAirdropWeapons() {}

    function applyUpgrade() { /* All roguelike upgrades completely removed! */ }

    function toggleBulletTime(forceState) {
      if (!fps.active || fps.armoryOpen) return;
      const next = (forceState !== undefined) ? !!forceState : !fps.bulletTimeActive;
      if (next && fps.btEnergy < 12) {
        if (showToast) showToast('불릿 타임 에너지 충전 중...');
        return;
      }
      if (next !== fps.bulletTimeActive) {
        fps.bulletTimeActive = next;
        if (!next) fps.autoBtTimer = 0;
        playBulletTimeSfx(next);
        const vig = document.getElementById('fps-bt-vignette');
        if (vig) vig.classList.toggle('active', next);
        updateFPSHud();
      }
    }

    function triggerDash(keys) {
      if (!fps.active || fps.armoryOpen || fps.dashTimer > 0) return;
      if (fps.dashCharges <= 0) return;
      fps.dashCharges--;
      fps.dashTimer = 0.18;
      fps.dashInvuln = 0.28;
      fps.fovKick = Math.min(14, fps.fovKick + 11.5);
      const fwdX = -Math.sin(fps.yaw), fwdZ = -Math.cos(fps.yaw);
      const rgtX =  Math.cos(fps.yaw), rgtZ = -Math.sin(fps.yaw);
      let dx = 0, dz = 0;
      if (keys && keys.up)    { dx += fwdX; dz += fwdZ; }
      if (keys && keys.down)  { dx -= fwdX; dz -= fwdZ; }
      if (keys && keys.right) { dx += rgtX; dz += rgtZ; }
      if (keys && keys.left)  { dx -= rgtX; dz -= rgtZ; }
      const len = Math.hypot(dx, dz);
      if (len > 0.01) { fps.dashDirX = dx / len; fps.dashDirZ = dz / len; }
      else { fps.dashDirX = fwdX; fps.dashDirZ = fwdZ; }
      playDashSfx(false);
      updateFPSHud();
    }

    function triggerJump() {
      if (!fps.active || fps.armoryOpen) return;
      if (fps.onGround) {
        fps.velY = 8.9;
        fps.onGround = false;
        fps.crouch = false;
        fps.slideTimer = 0;
        fps.airJumpsLeft = fps.maxAirJumps;
      } else if (fps.airJumpsLeft > 0) {
        fps.airJumpsLeft--;
        fps.velY = 9.4;
        fps.fovKick = Math.min(12, fps.fovKick + 6.0);
        playDashSfx(false);
      }
    }

    function getTimeScale() {
      if (fps.hitStopTimer > 0) return 0.06;
      if (fps.active && fps.bulletTimeActive) return 0.28;
      return 1.0;
    }

    function useMedkit() {
      if (!fps.active || fps.armoryOpen) return false;
      if (fps.medkits <= 0 || fps.hp >= fps.maxHp || fps.healCooldown > 0) return false;
      fps.medkits--;
      fps.healCooldown = 0.7;
      fps.hp = Math.min(fps.maxHp, fps.hp + 65);
      if (sfx) sfx.playHeal();
      updateFPSHud();
      return true;
    }

    function buyMedkit() {
      const cost = 45;
      const curPts = getPoints ? getPoints() : 0;
      if (curPts < cost) return false;
      if (onSpendPoints && !onSpendPoints(cost)) return false;
      fps.medkits++;
      if (sfx) sfx.playPurchase();
      updateFPSHud(); renderArmoryGrid();
      return true;
    }

    function buyArmor() {
      const cost = 55;
      if (fps.armor >= fps.maxArmor) return false;
      const curPts = getPoints ? getPoints() : 0;
      if (curPts < cost) return false;
      if (onSpendPoints && !onSpendPoints(cost)) return false;
      fps.armor = fps.maxArmor;
      if (sfx) sfx.playPurchase();
      updateFPSHud(); renderArmoryGrid();
      return true;
    }

    function toggleThirdPerson() {
      if (!fps.active) return;
      fps.thirdPerson = !fps.thirdPerson;
      if (playerRig) playerRig.root.visible = fps.thirdPerson;
      if (sfx) sfx.playAimSfx(fps.thirdPerson);
      updateFPSHud();
    }

    function resetRunState() {
      fps.hp = fps.maxHp; fps.armor = fps.maxArmor;
      fps.medkits = 3; fps.healCooldown = 0; fps.zoneOutside = false;
      fps.kills = 0; fps.sessionHits = 0; fps.sessionScore = 0;
      fps.combo = 0; fps.comboTimer = 0; fps.damageFlash = 0;
      fps.bulletTimeActive = false; fps.btEnergy = 100; fps.autoBtTimer = 0; fps.hitStopTimer = 0;
      fps.maxDashCharges = 2; fps.dashCharges = 2; fps.dashTimer = 0; fps.dashInvuln = 0;
      fps.slideTimer = 0; fps.maxAirJumps = 1; fps.airJumpsLeft = 1; fps.fovKick = 0;
      fps.ownedAttachments = weaponsHD.WEAPON_CATALOG.map(() => new Set());
      fps.equippedAttachments = weaponsHD.WEAPON_CATALOG.map(() => ({ muzzle: null, optic: null, underbarrel: null, mag: null }));
      fps.shopTab = 'weapons'; fps.gunsmithWeaponId = 0;
      fps.ownedWeapons = new Set([0]);
      fps.mags = weaponsHD.WEAPON_CATALOG.map(w => w.magSize);
      fps.reserves = weaponsHD.WEAPON_CATALOG.map(w => w.startReserve || w.magSize * 4);
      fps.reloading = false;
      if (arenaSystem && arenaSystem.resetBlueZone) arenaSystem.resetBlueZone();
      equipWeapon(0, true);
      buildShootingTargets();
      const vig = document.getElementById('fps-damage-vignette'); if (vig) vig.style.opacity = '0';
      const btVig = document.getElementById('fps-bt-vignette'); if (btVig) btVig.classList.remove('active');
      const zVig = document.getElementById('fps-zone-vignette'); if (zVig) zVig.classList.remove('active');
      updateFPSHud();
    }

    function applyReloadChoreography(vm, prog) {
      const style = vm.meta.reloadStyle;
      const a = vm.anim;
      const lh = a.leftHand;
      const lhBase = lh && lh.userData.basePos ? lh.userData.basePos : null;
      let tiltX = 0, tiltY = 0, tiltZ = 0, dropY = 0;

      if (prog > 0.48 && fps.reloadStageFired < 1) { fps.reloadStageFired = 1; playReloadStageSfx(2); }
      if (prog > 0.78 && fps.reloadStageFired < 2) { fps.reloadStageFired = 2; playReloadStageSfx(3); }

      if (style === 'pistol_mag') {
        tiltZ = Math.sin(prog * Math.PI) * 0.52; tiltX = Math.sin(prog * Math.PI) * 0.20;
        if (a.magPivot && a.magPivot.userData.basePos) {
          const bp = a.magPivot.userData.basePos;
          const drop = prog < 0.35 ? prog / 0.35 : (prog < 0.65 ? (0.65 - prog) / 0.30 : 0);
          a.magPivot.position.set(bp.x, bp.y - drop * 0.24, bp.z + drop * 0.05);
          // LEFT HAND physically tracks the magazine out & back in, then reaches up to rack slide!
          if (lh && lhBase) {
            if (prog < 0.68) lh.position.set(lhBase.x, lhBase.y - drop * 0.22, lhBase.z + drop * 0.04);
            else {
              const rp = (prog - 0.68) / 0.32;
              const rack = Math.sin(rp * Math.PI);
              lh.position.set(lhBase.x + 0.01, lhBase.y + 0.11 * rack, lhBase.z - 0.06 + rack * 0.06);
            }
          }
        }
        if (a.slide && prog > 0.72) a.slide.position.z = Math.sin(((prog - 0.72) / 0.28) * Math.PI) * 0.055;
      } else if (style === 'rifle_mag' || style === 'sniper_bolt') {
        tiltZ = Math.sin(prog * Math.PI) * 0.46; tiltX = Math.sin(prog * Math.PI) * 0.16; dropY = Math.sin(prog * Math.PI) * 0.04;
        if (a.magPivot && a.magPivot.userData.basePos) {
          const bp = a.magPivot.userData.basePos;
          const drop = prog < 0.38 ? prog / 0.38 : (prog < 0.68 ? (0.68 - prog) / 0.30 : 0);
          a.magPivot.position.set(bp.x, bp.y - drop * 0.28, bp.z);
          if (lh && lhBase) {
            if (prog < 0.68) lh.position.set(bp.x - 0.015, bp.y - drop * 0.26, bp.z + 0.02);
            else {
              const rp = (prog - 0.68) / 0.32;
              const rack = Math.sin(rp * Math.PI);
              lh.position.set(lhBase.x + 0.02, lhBase.y + 0.07 * rack, -0.08 + rack * 0.09);
            }
          }
        }
        if (a.bolt && prog > 0.74) a.bolt.position.z = a.bolt.userData.baseZ + Math.sin(((prog - 0.74) / 0.26) * Math.PI) * 0.085;
      } else if (style === 'shotgun_pump') {
        tiltX = Math.sin(prog * Math.PI) * 0.40; tiltZ = Math.sin(prog * Math.PI) * 0.42;
        if (prog < 0.72) {
          const pulse = Math.max(0, Math.sin(prog * Math.PI * 6));
          dropY = -pulse * 0.028;
          if (lh && lhBase) lh.position.set(lhBase.x + 0.02, lhBase.y - 0.06 + pulse * 0.08, lhBase.z + 0.26);
        } else {
          if (lh && lhBase) lh.position.copy(lhBase);
          if (a.pump) a.pump.position.z = -0.36 + Math.sin(((prog - 0.72) / 0.28) * Math.PI) * 0.14;
        }
      } else if (style === 'rpg_warhead') {
        tiltX = -Math.sin(prog * Math.PI) * 0.30; tiltZ = Math.sin(prog * Math.PI) * 0.22;
        if (a.warhead) {
          if (prog < 0.25) a.warhead.visible = false;
          else {
            a.warhead.visible = true;
            const slideP = Math.min(1, (prog - 0.25) / 0.50);
            a.warhead.position.z = -1.25 + slideP * 0.59;
            if (lh && lhBase) lh.position.set(lhBase.x, lhBase.y + 0.07, a.warhead.position.z + 0.16);
          }
        }
      }
      return { tiltX, tiltY, tiltZ, dropY };
    }

    function fireSingleShot() {
      if (!currentVM || fps.reloading) return;
      const meta = currentVM.meta;
      const wId = fps.weaponIdx;
      if (fps.mags[wId] <= 0) { startReload(); return; }

      const mods = getWeaponMods(wId);
      fps.mags[wId]--;
      fps.ammo = fps.mags[wId];
      fps.fireCooldown = 60 / meta.rpm;
      const recKick = meta.recoilKick * mods.recoilMult;
      const recPitch = meta.recoilPitch * mods.recoilMult;
      fps.recoilKick = Math.min(0.22, fps.recoilKick + recKick);
      fps.recoilPitch = Math.min(0.12, fps.recoilPitch + recPitch);
      fps.pitch = Math.min(1.38, fps.pitch + recPitch * (fps.ads ? 0.38 : 0.85));
      fps.camShake = Math.min(0.16, fps.camShake + recPitch * 0.65);
      fps.flashTimer = mods.suppressed ? 0.015 : 0.042;

      if (meta.reloadStyle === 'shotgun_pump') fps.pumpCycleTimer = 0.42;
      if (meta.reloadStyle === 'rpg_warhead' && currentVM.anim.warhead) currentVM.anim.warhead.visible = false;

      ejectShellCasing(meta);

      const muzzleWorld = currentVM.muzzlePos.clone(); currentVM.group.localToWorld(muzzleWorld);
      muzzleLight.color.setHex(meta.muzzleColor); muzzleLight.intensity = mods.suppressed ? 0.8 : 4.2;
      if (currentVM.flashGrp) { currentVM.flashGrp.visible = !mods.suppressed; currentVM.flashGrp.rotation.z = Math.random() * Math.PI * 2; }
      spawnSmokePuff(muzzleWorld, new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.7, (Math.random() - 0.5) * 0.4), 0.08, 0.36, 0.35, 0x9aa3b2, mods.suppressed ? 0.10 : 0.24);
      playWeaponSfx(meta.sfxType, 1.0, mods.suppressed);

      // Exact Crosshair Convergence Point (Includes PvP Rival Hitboxes so 1v1 shots converge directly on opponent!)
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const aimOrigin = raycaster.ray.origin.clone();
      const aimFwd = raycaster.ray.direction.clone().normalize();
      const aimTargets = [];
      if (fps.pvpDuelMode && mpRival.active && mpRival.alive) {
        for (let i = 0; i < mpRival.hitMeshes.length; i++) aimTargets.push(mpRival.hitMeshes[i]);
      } else {
        for (let i = 0; i < enemyHitMeshes.length; i++) {
          if (enemyHitMeshes[i].userData.enemyRef && enemyHitMeshes[i].userData.enemyRef.alive) aimTargets.push(enemyHitMeshes[i]);
        }
      }
      if (combatDirector) {
        const pm = combatDirector.getPursuitHitMeshes();
        const bm = combatDirector.getBossHitMeshes();
        for (let i = 0; i < pm.length; i++) aimTargets.push(pm[i]);
        for (let i = 0; i < bm.length; i++) aimTargets.push(bm[i]);
      }
      for (let i = 0; i < hitMeshes.length; i++) aimTargets.push(hitMeshes[i]);
      const envT = getWorldRaycastTargets ? getWorldRaycastTargets() : [];
      for (let i = 0; i < envT.length; i++) aimTargets.push(envT[i]);
      const centerHits = aimTargets.length ? raycaster.intersectObjects(aimTargets, false) : [];
      const convergePoint = (centerHits.length && centerHits[0].distance > 1.2)
        ? centerHits[0].point.clone()
        : aimOrigin.clone().addScaledVector(aimFwd, 180);

      if (meta.fireMode === 'projectile') {
        const baseDir = convergePoint.clone().sub(muzzleWorld).normalize();
        const rMesh = createFlyingRocketMesh(); rMesh.position.copy(muzzleWorld); rMesh.lookAt(muzzleWorld.clone().add(baseDir));
        scene.add(rMesh);
        activeRockets.push({ mesh: rMesh, pos: muzzleWorld.clone(), vel: baseDir.multiplyScalar(138), life: 3.5, smokeAcc: 0, radius: meta.explosionRadius || 16 });
      } else {
        const spread = (fps.ads ? meta.adsSpread : meta.spread) * mods.spreadMult;
        const pellets = meta.pellets || 1;
        const speedMap = { barrett: 980, ar: 760, pistol: 540, shotgun: 460 };
        const speed = speedMap[meta.sfxType] || 650;
        const knockForce = meta.sfxType === 'shotgun' ? 14.5 : (meta.sfxType === 'barrett' ? 16.0 : 6.5);
        const spawnOrigin = fps.ads ? aimOrigin.clone().addScaledVector(aimFwd, 0.55) : muzzleWorld.clone();
        const baseDir = convergePoint.clone().sub(spawnOrigin).normalize();
        const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
        const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();

        for (let p = 0; p < pellets; p++) {
          const offX = (Math.random() - 0.5) * spread;
          const offY = (Math.random() - 0.5) * spread;
          const dir = baseDir.clone().addScaledVector(camRight, offX).addScaledVector(camUp, offY).normalize();
          const bGrp = new THREE.Group();
          const tip = new THREE.Mesh(bulletGeo, bulletMat);
          const tail = new THREE.Mesh(trailGeo, trailMat); tail.position.z = -0.78;
          bGrp.add(tip, tail); bGrp.position.copy(spawnOrigin); bGrp.lookAt(spawnOrigin.clone().add(dir));
          scene.add(bGrp);
          activeBullets.push({
            mesh: bGrp, pos: spawnOrigin.clone(), vel: dir.multiplyScalar(speed),
            damage: meta.damage, sfxType: meta.sfxType, life: 0.85,
            isFirstPellet: p === 0, pierceLeft: 0, knockForce,
            gravity: meta.sfxType === 'barrett' ? 0.0 : 2.0
          });
        }
      }

      if (fps.mpActive && onPlayerFired) {
        onPlayerFired(muzzleWorld, convergePoint.clone().sub(muzzleWorld).normalize(), meta.sfxType);
      }

      if (fps.mags[wId] <= 0 && fps.reserves[wId] > 0) startReload();
      updateFPSHud();
    }

    function triggerFire(isInitialClick) {
      if (!currentVM || fps.armoryOpen || fps.reloading) return;
      if (fps.fireCooldown > 0) return;
      if (currentVM.meta.fireMode === 'semi' || currentVM.meta.fireMode === 'projectile') { if (!isInitialClick) return; fireSingleShot(); }
      else fireSingleShot();
    }

    /* -----------------------------------------------------------------------
       7. ENTER / EXIT FPS + INPUT + MOBILE TOUCH API
       ----------------------------------------------------------------------- */
    function enterFPS(carPos, carHeading, ejectSpeed = 0) {
      if (fps.active) return;
      fps.active = true; fps.armoryOpen = false;
      const isEjectLaunch = Math.abs(ejectSpeed) > 13;
      const rightX = Math.cos(carHeading), rightZ = -Math.sin(carHeading);
      const spawnX = isEjectLaunch ? carPos.x : (carPos.x + rightX * 3.6);
      const spawnZ = isEjectLaunch ? carPos.z : (carPos.z + rightZ * 3.6);
      const startY = arenaSystem ? arenaSystem.getFloorHeightAt(spawnX, spawnZ, carPos.y + 1).y : 0;
      fps.pos.set(spawnX, startY + (isEjectLaunch ? 2.6 : 1.72), spawnZ);
      if (arenaSystem) arenaSystem.resolveCircleCollision(fps.pos, 0.58, false);
      fps.velY = isEjectLaunch ? 14.8 : 0;
      fps.onGround = !isEjectLaunch;
      fps.airJumpsLeft = fps.maxAirJumps;
      fps.ejectVelX = isEjectLaunch ? Math.sin(carHeading) * Math.min(20, Math.abs(ejectSpeed) * 0.45) : 0;
      fps.ejectVelZ = isEjectLaunch ? Math.cos(carHeading) * Math.min(20, Math.abs(ejectSpeed) * 0.45) : 0;
      fps.crouch = false; fps.eyeHeight = 1.72;
      fps.yaw = carHeading + Math.PI; fps.pitch = isEjectLaunch ? -0.18 : 0;
      fps.ads = false; fps.adsBlend = 0; fps.mouseDown = false;

      if (!currentVM) equipWeapon(0, true);
      vmPivot.visible = true;
      camera.near = 0.08; camera.fov = 68; camera.updateProjectionMatrix();

      const hud = document.getElementById('fps-hud'); if (hud) hud.classList.add('visible');
      if (isEjectLaunch) {
        fps.autoBtTimer = 1.65;
        fps.fovKick = 12;
        toggleBulletTime(true);
        playDashSfx(true);
        if (showToast) showToast('⚡ SUPER EJECT-LAUNCH! 공중 불릿 타임 발동!');
      } else {
        if (showToast) showToast('전투 아레나! [Q] 불릿타임 · [V] 대시 · [SPACE×2] 이단점프 · [F] 탑승');
      }
      updateFPSHud(); requestLock();
    }

    function exitFPS() {
      if (!fps.active) return;
      fps.active = false; fps.armoryOpen = false; fps.mouseDown = false; fps.ads = false; fps.crouch = false;
      fps.bulletTimeActive = false; fps.autoBtTimer = 0;
      const btVig = document.getElementById('fps-bt-vignette'); if (btVig) btVig.classList.remove('active');
      vmPivot.visible = false;
      camera.rotation.order = 'XYZ'; camera.near = 0.5; camera.fov = 60; camera.updateProjectionMatrix();

      const hud = document.getElementById('fps-hud'); if (hud) hud.classList.remove('visible');
      const scope = document.getElementById('fps-sniper-scope'); if (scope) scope.classList.remove('active');
      closeArmory();
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    }

    function requestLock() {
      const el = document.getElementById('canvas-container');
      if (el && el.requestPointerLock && !fps.armoryOpen) { try { el.requestPointerLock(); } catch (e) {} }
    }

    document.addEventListener('pointerlockchange', () => {
      fps.pointerLocked = !!document.pointerLockElement;
      const hint = document.getElementById('fps-lock-hint');
      if (hint) hint.classList.toggle('show', fps.active && !fps.pointerLocked && !fps.armoryOpen);
    });

    window.addEventListener('mousemove', e => {
      if (!fps.active || !fps.pointerLocked || fps.armoryOpen) return;
      const sens = fps.ads ? 0.0012 : 0.0022;
      fps.yaw -= e.movementX * sens;
      fps.pitch = Math.max(-1.38, Math.min(1.38, fps.pitch - e.movementY * sens));
      fps.swayX = Math.max(-0.04, Math.min(0.04, fps.swayX - e.movementX * 0.00018));
      fps.swayY = Math.max(-0.04, Math.min(0.04, fps.swayY + e.movementY * 0.00018));
    });

    window.addEventListener('mousedown', e => {
      if (!fps.active || fps.armoryOpen) return;
      if (e.target && e.target.closest && e.target.closest('#fps-armory, #global-utils, #mobile-fps-controls, button')) return;
      if (!fps.pointerLocked) { requestLock(); return; }
      if (e.button === 0) { fps.mouseDown = true; triggerFire(true); }
      else if (e.button === 2) { fps.ads = true; if (sfx) sfx.playAimSfx(true); }
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) fps.mouseDown = false;
      if (e.button === 2) { if (fps.ads && sfx) sfx.playAimSfx(false); fps.ads = false; }
    });
    window.addEventListener('contextmenu', e => { if (fps.active) e.preventDefault(); });
    window.addEventListener('wheel', e => {
      if (!fps.active || fps.armoryOpen) return;
      cycleOwnedWeapon(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });

    /* -----------------------------------------------------------------------
       8. 5-WEAPON & AMMO POINT SHOP (ARMORY [B])
       ----------------------------------------------------------------------- */
    function buyWeapon(wId) {
      const w = weaponsHD.WEAPON_CATALOG[wId];
      if (!w) return false;
      if (fps.ownedWeapons.has(wId)) return equipWeapon(wId, false);
      const cost = w.price || 0;
      const curPts = getPoints ? getPoints() : 0;
      if (curPts < cost) {
        if (showToast) showToast(`포인트 부족! 필요: ${cost.toLocaleString()}P (보유: ${curPts.toLocaleString()}P)`);
        return false;
      }
      if (onSpendPoints && !onSpendPoints(cost)) return false;
      fps.ownedWeapons.add(wId);
      fps.mags[wId] = w.magSize;
      fps.reserves[wId] = w.startReserve || w.magSize * 2;
      playKillChimeSfx(true);
      equipWeapon(wId, true);
      if (showToast) showToast(`🔫 [${w.num}] ${w.name} 구매 완료! (-${cost.toLocaleString()}P)`);
      renderArmoryGrid();
      return true;
    }

    function buyAmmo(wId) {
      const w = weaponsHD.WEAPON_CATALOG[wId];
      if (!w || !fps.ownedWeapons.has(wId)) return false;
      if (fps.reserves[wId] >= w.maxReserve && fps.mags[wId] >= w.magSize) {
        if (showToast) showToast(`[${w.num}] 탄약이 이미 가득 찼습니다!`);
        return false;
      }
      const cost = w.ammoPrice || 50;
      const pack = w.ammoPack || w.magSize * 2;
      const curPts = getPoints ? getPoints() : 0;
      if (curPts < cost) {
        if (showToast) showToast(`포인트 부족! 탄약 가격: ${cost.toLocaleString()}P (보유: ${curPts.toLocaleString()}P)`);
        return false;
      }
      if (onSpendPoints && !onSpendPoints(cost)) return false;
      // Top up current mag if empty, put remainder in reserve up to maxReserve!
      let remain = pack;
      if (fps.mags[wId] < w.magSize) {
        const need = Math.min(remain, w.magSize - fps.mags[wId]);
        fps.mags[wId] += need;
        remain -= need;
      }
      fps.reserves[wId] = Math.min(w.maxReserve, fps.reserves[wId] + remain);
      if (fps.weaponIdx === wId) fps.ammo = fps.mags[wId];
      playReloadStageSfx(2);
      if (showToast) showToast(`📦 [${w.num}] 탄약 +${pack}발 구매 완료! (-${cost.toLocaleString()}P)`);
      updateFPSHud();
      renderArmoryGrid();
      return true;
    }

    function buyAllAmmo() {
      let bought = 0, totalCost = 0;
      fps.ownedWeapons.forEach(wId => {
        const w = weaponsHD.WEAPON_CATALOG[wId];
        if (!w) return;
        if (fps.reserves[wId] >= w.maxReserve && fps.mags[wId] >= w.magSize) return;
        const cost = w.ammoPrice || 50;
        const curPts = getPoints ? getPoints() : 0;
        if (curPts >= cost && (!onSpendPoints || onSpendPoints(cost))) {
          const pack = w.ammoPack || w.magSize * 2;
          let remain = pack;
          if (fps.mags[wId] < w.magSize) {
            const need = Math.min(remain, w.magSize - fps.mags[wId]);
            fps.mags[wId] += need; remain -= need;
          }
          fps.reserves[wId] = Math.min(w.maxReserve, fps.reserves[wId] + remain);
          if (fps.weaponIdx === wId) fps.ammo = fps.mags[wId];
          bought++; totalCost += cost;
        }
      });
      if (bought > 0) {
        playReloadStageSfx(2);
        if (showToast) showToast(`📦 보유 무기 ${bought}종 탄약 일괄 구매 완료! (-${totalCost.toLocaleString()}P)`);
        updateFPSHud(); renderArmoryGrid();
      } else {
        if (showToast) showToast('충전할 탄약이 없거나 포인트가 부족합니다!');
      }
      return bought > 0;
    }

    let activeArmoryCat = 'all';
    function renderArmoryGrid() {
      const grid = document.getElementById('armory-grid');
      const tabs = document.getElementById('armory-tabs');
      const ptsBadge = document.getElementById('armory-points-val');
      const curPts = getPoints ? getPoints() : 0;
      if (ptsBadge) ptsBadge.textContent = `${curPts.toLocaleString()} P`;
      if (!grid) return;

      // Top 2-Tab Bar: [무기 · 장비] vs [총기 파츠 (8종)]
      if (tabs) {
        tabs.style.display = 'flex';
        tabs.className = 'armory-mode-tabs';
        tabs.innerHTML = `
          <button type="button" class="armory-mode-tab ${fps.shopTab === 'weapons' ? 'active' : ''}" data-tab="weapons">무기 · 장비</button>
          <button type="button" class="armory-mode-tab ${fps.shopTab === 'parts' ? 'active' : ''}" data-tab="parts">총기 파츠 (8종)</button>
        `;
        tabs.querySelectorAll('button').forEach(b => {
          b.addEventListener('click', () => { fps.shopTab = b.dataset.tab; renderArmoryGrid(); });
        });
      }
      grid.innerHTML = '';

      if (fps.shopTab === 'parts') {
        if (!fps.ownedWeapons.has(fps.gunsmithWeaponId)) fps.gunsmithWeaponId = fps.weaponIdx;
        const wId = fps.gunsmithWeaponId;
        const wMeta = weaponsHD.WEAPON_CATALOG[wId];
        const ownedSet = fps.ownedAttachments[wId];
        const eq = fps.equippedAttachments[wId];

        // Owned Weapon Selector Row inside Parts Shop
        const wBar = document.createElement('div');
        wBar.className = 'gunsmith-weapon-bar';
        wBar.style.gridColumn = '1 / -1';
        Array.from(fps.ownedWeapons).sort((a, b) => a - b).forEach(oid => {
          const wm = weaponsHD.WEAPON_CATALOG[oid];
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'gunsmith-wbtn' + (oid === wId ? ' active' : '');
          b.textContent = wm.name;
          b.addEventListener('click', () => { fps.gunsmithWeaponId = oid; equipWeapon(oid, true); renderArmoryGrid(); });
          wBar.appendChild(b);
        });
        grid.appendChild(wBar);

        const slotLabels = { muzzle: '총구', optic: '조준경', underbarrel: '하부', mag: '탄창' };
        (weaponsHD.ATTACHMENT_CATALOG || []).forEach(part => {
          const isOwned = ownedSet.has(part.id);
          const isEq = eq[part.slot] === part.id;
          const canBuy = curPts >= part.price;
          const card = document.createElement('div');
          card.className = 'armory-card' + (isEq ? ' equipped' : '');
          card.innerHTML = `
            <div class="part-slot-tag">${slotLabels[part.slot] || part.slot} · ${wMeta.catLabel}</div>
            <div class="armory-name">${part.name}</div>
            <div class="part-effect-txt">${part.effect}</div>
            <div class="armory-shop-actions">
              ${isOwned
                ? `<button type="button" class="armory-act-btn ${isEq ? 'ammo' : 'equip'}">${isEq ? '장착 중 (해제)' : '장착'}</button>`
                : `<button type="button" class="armory-act-btn buy ${canBuy ? '' : 'dim'}">구매 · ${part.price} P</button>`
              }
            </div>`;
          card.querySelector('button').addEventListener('click', () => buyOrToggleAttachment(wId, part.id));
          grid.appendChild(card);
        });
        return;
      }

      // TAB 1: 5 Weapons with REAL 3D WebGL Previews + Medkit & Armor!
      weaponsHD.WEAPON_CATALOG.forEach(w => {
        const owned = fps.ownedWeapons.has(w.id);
        const equipped = w.id === fps.weaponIdx;
        const canAffordWeapon = curPts >= (w.price || 0);
        const canAffordAmmo = curPts >= (w.ammoPrice || 20);
        const mods = getWeaponMods(w.id);
        const isFullAmmo = fps.reserves[w.id] >= w.maxReserve && fps.mags[w.id] >= mods.magSize;
        const imgUrl = weaponsHD.getWeaponPreview ? weaponsHD.getWeaponPreview(w.id) : '';

        const card = document.createElement('div');
        card.className = 'armory-card' + (equipped ? ' equipped' : '') + (owned ? '' : ' locked');
        card.innerHTML = `
          <div class="armory-preview-box">
            ${imgUrl ? `<img src="${imgUrl}" alt="${w.name}" class="armory-preview-img">` : `<div class="armory-preview-fallback">${w.catLabel}</div>`}
            <span class="armory-slot-tag">${w.num}</span>
            ${owned ? `<span class="armory-ammo-pill">${fps.mags[w.id]} / ${fps.reserves[w.id]}</span>` : ''}
          </div>
          <div class="armory-name">${w.name}</div>
          <div class="armory-shop-actions">
            ${owned
              ? `<button type="button" class="armory-act-btn equip" data-act="equip">${equipped ? '장착 중' : '장착'}</button>
                 <button type="button" class="armory-act-btn ammo ${(!canAffordAmmo || isFullAmmo) ? 'dim' : ''}" data-act="ammo">${isFullAmmo ? '탄약 가득' : `탄약 +${w.ammoPack} · ${w.ammoPrice}P`}</button>`
              : `<button type="button" class="armory-act-btn buy ${canAffordWeapon ? '' : 'dim'}" data-act="buy">구매 · ${(w.price || 0).toLocaleString()} P</button>`
            }
          </div>`;
        card.querySelectorAll('button[data-act]').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const act = btn.dataset.act;
            if (act === 'buy') buyWeapon(w.id);
            else if (act === 'ammo') buyAmmo(w.id);
            else if (act === 'equip') { if (equipWeapon(w.id, false)) { closeArmory(); requestLock(); } }
          });
        });
        grid.appendChild(card);
      });

      const medCard = document.createElement('div');
      medCard.className = 'armory-card gear-card';
      medCard.innerHTML = `
        <div class="armory-preview-box gear-icon-box" style="color:#4ade80;">✚<span class="armory-ammo-pill">보유 ${fps.medkits}개</span></div>
        <div class="armory-name">구급상자 (+55 HP · [H])</div>
        <div class="armory-shop-actions">
          <button type="button" class="armory-act-btn ammo ${curPts < 45 ? 'dim' : ''}" data-act="medkit">구매 · 45 P</button>
        </div>`;
      medCard.querySelector('button').addEventListener('click', () => buyMedkit());
      grid.appendChild(medCard);

      const armCard = document.createElement('div');
      armCard.className = 'armory-card gear-card';
      armCard.innerHTML = `
        <div class="armory-preview-box gear-icon-box" style="color:#38bdf8;">⛨<span class="armory-ammo-pill">AP ${Math.ceil(fps.armor)}/${fps.maxArmor}</span></div>
        <div class="armory-name">방탄판 (방탄복 100%)</div>
        <div class="armory-shop-actions">
          <button type="button" class="armory-act-btn equip ${(curPts < 55 || fps.armor >= fps.maxArmor) ? 'dim' : ''}" data-act="armor">${fps.armor >= fps.maxArmor ? '최대' : '구매 · 55 P'}</button>
        </div>`;
      armCard.querySelector('button').addEventListener('click', () => buyArmor());
      grid.appendChild(armCard);
    }
    function openArmory() {
      if (!fps.active) return;
      fps.armoryOpen = true; fps.mouseDown = false; fps.ads = false;
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
      const el = document.getElementById('fps-armory'); if (el) el.classList.add('open');
      renderArmoryGrid();
    }
    function closeArmory() { fps.armoryOpen = false; const el = document.getElementById('fps-armory'); if (el) el.classList.remove('open'); }
    function toggleArmory() { if (fps.armoryOpen) { closeArmory(); requestLock(); } else openArmory(); }

    /* -----------------------------------------------------------------------
       9. HUD SYNC & PER-FRAME PHYSICS / AI BOTS / BALLISTICS / FOOTSTEPS LOOP
       ----------------------------------------------------------------------- */
    function updateFPSHud() {
      if (!currentVM) return;
      const m = currentVM.meta, wId = fps.weaponIdx;
      const nameEl = document.getElementById('fps-weapon-name');
      const catEl  = document.getElementById('fps-weapon-cat');
      const ammoEl = document.getElementById('fps-ammo-cur');
      const maxEl  = document.getElementById('fps-ammo-max');
      const scoreEl= document.getElementById('fps-target-score');
      const comboEl= document.getElementById('fps-combo-badge');
      const hpBar  = document.getElementById('fps-hp-bar');
      const apBar  = document.getElementById('fps-ap-bar');
      const hpVal  = document.getElementById('fps-hp-val');

      const curPts = getPoints ? getPoints() : 0;
      if (nameEl) nameEl.textContent = m.name;
      if (catEl)  catEl.textContent  = fps.reloading ? '재장전' : (fps.thirdPerson ? '3인칭 [P]' : '1인칭 [P]');
      if (ammoEl) ammoEl.textContent = fps.reloading ? '--' : String(fps.mags[wId]);
      if (maxEl)  maxEl.textContent  = `/ ${fps.reserves[wId]}`;
      if (scoreEl) scoreEl.textContent = `킬 ${fps.kills} · ${curPts.toLocaleString()} P`;
      if (comboEl) comboEl.style.opacity = '0';
      if (hpBar) hpBar.style.width = `${Math.max(0, Math.min(100, fps.hp))}%`;
      if (apBar) apBar.style.width = `${Math.max(0, Math.min(100, (fps.armor / fps.maxArmor) * 100))}%`;
      if (hpVal) hpVal.textContent = `HP ${Math.ceil(fps.hp)} · AP ${Math.ceil(fps.armor)} · [H] 구급 ${fps.medkits}`;

      const btBar = document.getElementById('fps-bt-bar');
      const btLabel = document.getElementById('fps-bt-label');
      const dashEl = document.getElementById('fps-dash-pips');
      if (btBar) btBar.style.width = `${Math.max(0, Math.min(100, (fps.btEnergy / fps.maxBtEnergy) * 100))}%`;
      if (btLabel) btLabel.textContent = fps.bulletTimeActive ? '슬로우 [Q]' : '불릿타임 [Q]';
      if (dashEl) {
        let p = '';
        for (let i = 0; i < fps.maxDashCharges; i++) p += (i < fps.dashCharges ? '◆ ' : '◇ ');
        dashEl.textContent = `대시 [V] ${p.trim()}`;
      }
    }

    const _segRay = new THREE.Raycaster();
    const _nMat = new THREE.Matrix3();

    function updateFPS(dt, tSec, keys, carPos, rawDt = dt) {
      // Unscaled Hit-Stop & Bullet-Time Energy Management
      if (fps.hitStopTimer > 0) fps.hitStopTimer = Math.max(0, fps.hitStopTimer - rawDt);
      if (fps.jumpPadCd > 0) fps.jumpPadCd = Math.max(0, fps.jumpPadCd - rawDt);
      if (fps.dashInvuln > 0) fps.dashInvuln = Math.max(0, fps.dashInvuln - rawDt);
      if (fps.fovKick > 0) fps.fovKick = Math.max(0, fps.fovKick - rawDt * 28);

      if (fps.active) {
        if (fps.bulletTimeActive) {
          if (fps.autoBtTimer > 0) {
            fps.autoBtTimer -= rawDt;
            if (fps.autoBtTimer <= 0) toggleBulletTime(false);
          } else {
            fps.btEnergy = Math.max(0, fps.btEnergy - 24 * rawDt);
            if (fps.btEnergy <= 0) toggleBulletTime(false);
          }
        } else if (fps.btEnergy < fps.maxBtEnergy) {
          fps.btEnergy = Math.min(fps.maxBtEnergy, fps.btEnergy + 12 * rawDt);
        }
        if (fps.dashCharges < fps.maxDashCharges) {
          fps.dashRecharge += rawDt;
          if (fps.dashRecharge >= 1.45) {
            fps.dashRecharge = 0;
            fps.dashCharges++;
            updateFPSHud();
          }
        }
        const btBar = document.getElementById('fps-bt-bar');
        if (btBar) btBar.style.width = `${Math.max(0, Math.min(100, (fps.btEnergy / fps.maxBtEnergy) * 100))}%`;
      }
      // 1) Update static/moving targets
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (t.knocked) {
          t.respawnTimer -= dt;
          if (t.type === 'steel' && t.hinge) t.hinge.rotation.x += (-Math.PI * 0.48 - t.hinge.rotation.x) * Math.min(1, dt * 14);
          if (t.respawnTimer <= 0) { t.knocked = false; t.hp = t.maxHp; t.root.visible = true; }
        } else {
          if (t.type === 'steel' && t.hinge) t.hinge.rotation.x += (0 - t.hinge.rotation.x) * Math.min(1, dt * 10);
          else if (t.type === 'moving' && t.carriage) t.carriage.position.x = Math.sin(tSec * t.speed + t.phase) * 4.6;
          else if (t.type === 'drone') {
            t.root.position.x = t.basePos.x + Math.sin(tSec * t.speed + t.phase) * 4.2;
            t.root.position.y = t.basePos.y + Math.sin(tSec * t.speed * 1.7 + t.phase) * 1.2;
            t.root.position.z = t.basePos.z + Math.cos(tSec * t.speed + t.phase) * 2.4;
            t.root.rotation.y = tSec * 1.6;
          }
        }
      }

      // 1B) Update 7 Articulated Human Enemy Soldiers (4 Archetypes: Assault, Fast Rusher, Laser Sniper, Gold Heavy!)
      if (carCannonCd > 0) carCannonCd -= dt;
      const envTargets = getWorldRaycastTargets ? getWorldRaycastTargets() : [];
      const activeTargetPos = fps.active ? fps.pos : (carPos || fps.pos);
      const wantedLvl = combatDirector ? combatDirector.director.wantedLevel : 1;

      // Update Real-Time Multiplayer Rival Human Operator!
      if (mpRival.active && mpRival.rig) {
        const prevX = mpRival.pos.x, prevZ = mpRival.pos.z;
        mpRival.pos.lerp(mpRival.targetPos, Math.min(1, rawDt * 14));
        let dYaw = mpRival.targetYaw - mpRival.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        mpRival.yaw += dYaw * Math.min(1, rawDt * 14);
        const rSpd = Math.hypot(mpRival.pos.x - prevX, mpRival.pos.z - prevZ) / Math.max(0.004, rawDt);
        mpRival.stride += rawDt * (rSpd > 0.3 ? rSpd * 1.5 : 1.0);
        mpRival.rig.root.position.copy(mpRival.pos);
        mpRival.rig.root.rotation.y = mpRival.yaw;
        if (mpRival.hitFlash > 0) {
          mpRival.hitFlash -= rawDt;
          if (mpRival.hitFlash <= 0 && mpRival.rig.torsoMat) { mpRival.rig.torsoMat.emissive.setHex(0x000000); mpRival.rig.torsoMat.emissiveIntensity = 0; }
        }
        if (window.ApexHumanRig) {
          window.ApexHumanRig.animateHumanRig(mpRival.rig, mpRival.stride, {
            pose: mpRival.pose, speed: rSpd, aim: mpRival.pose === 'aim', slide: mpRival.pose === 'slide',
            crouch: mpRival.pose === 'crouch', reload: mpRival.pose === 'reload', airborne: mpRival.pose === 'airborne',
            aimPitch: mpRival.pitch
          });
        }
      }

      for (let i = 0; i < (fps.pvpDuelMode ? 0 : enemies.length); i++) {
        const e = enemies[i];
        if (!e.alive) {
          if (e.laserBeam) e.laserBeam.visible = false;
          e.respawnTimer -= dt;
          if (e.respawnTimer <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const r = 34 + Math.random() * 22;
            const rx = Math.max(-175, Math.min(175, activeTargetPos.x + Math.cos(ang) * r));
            const rz = Math.max(-175, Math.min(175, activeTargetPos.z + Math.sin(ang) * r));
            e.alive = true; e.hp = e.maxHp; e.aimCharge = 0;
            e.hitFlash = 0; e.knockVel.set(0, 0, 0);
            if (e.torsoMat) { e.torsoMat.emissive.setHex(0x000000); e.torsoMat.emissiveIntensity = 0; }
            e.pos.set(rx, 0, rz);
            if (arenaSystem) arenaSystem.resolveCircleCollision(e.pos, 0.7, false);
            e.root.visible = true;
            e.root.position.copy(e.pos); e.root.rotation.set(0, 0, 0);
          }
          continue;
        }
        if (e.flashTimer > 0) { e.flashTimer -= dt; if (e.flashTimer <= 0) e.flashMesh.visible = false; }
        if (e.hitFlash > 0) {
          e.hitFlash -= dt;
          if (e.hitFlash <= 0 && e.torsoMat) { e.torsoMat.emissive.setHex(0x000000); e.torsoMat.emissiveIntensity = 0; }
        }
        if (e.knockVel.lengthSq() > 0.04) {
          e.pos.x += e.knockVel.x * dt;
          e.pos.z += e.knockVel.z * dt;
          e.knockVel.multiplyScalar(Math.max(0, 1 - dt * 8.5));
          if (arenaSystem) arenaSystem.resolveCircleCollision(e.pos, 0.55, false);
        }

        const dToPlayer = e.pos.distanceTo(activeTargetPos);
        let hasLOS = false;
        if (fps.active && dToPlayer < (e.role === 'sniper' ? 92 : 75)) {
          const eyeOrigin = new THREE.Vector3(e.pos.x, e.pos.y + 1.55, e.pos.z);
          const toP = fps.pos.clone().sub(eyeOrigin);
          const distP = toP.length();
          _segRay.set(eyeOrigin, toP.normalize());
          _segRay.far = distP - 0.3;
          const blocked = envTargets.length ? _segRay.intersectObjects(envTargets, false).length > 0 : false;
          hasLOS = !blocked;
        }

        const runSpd = (e.baseSpd || 4.5) * (wantedLvl >= 3 ? 1.15 : 1.0);
        let curSpd = 0;
        let isAiming = false;
        if (e.recoilAnim > 0) e.recoilAnim = Math.max(0, e.recoilAnim - dt * 5.0);

        if (hasLOS && dToPlayer < (e.attackRange || 46)) {
          const dx = fps.pos.x - e.pos.x, dz = fps.pos.z - e.pos.z;
          const yawToP = Math.atan2(dx, dz);
          e.root.rotation.y = yawToP;
          isAiming = true;

          // Snipers hold still & project a dramatic red laser sight before firing!
          if (e.role === 'sniper') {
            if (e.laserBeam) e.laserBeam.visible = true;
            e.aimCharge += dt;
            if (e.aimCharge >= 1.55) {
              e.aimCharge = 0; e.flashMesh.visible = true; e.flashTimer = 0.07; e.recoilAnim = 0.45;
              const mOrigin = new THREE.Vector3(e.pos.x, e.pos.y + 1.42, e.pos.z);
              const aimDir = fps.pos.clone().sub(mOrigin).normalize();
              aimDir.x += (Math.random() - 0.5) * 0.055; aimDir.y += (Math.random() - 0.5) * 0.04; aimDir.z += (Math.random() - 0.5) * 0.055; aimDir.normalize();
              const bGrp = new THREE.Group();
              bGrp.add(new THREE.Mesh(bulletGeo, enemyBulletMat));
              const tl = new THREE.Mesh(trailGeo, enemyTrailMat); tl.position.z = -0.78; bGrp.add(tl);
              bGrp.position.copy(mOrigin); bGrp.lookAt(mOrigin.clone().add(aimDir)); scene.add(bGrp);
              enemyBullets.push({ mesh: bGrp, pos: mOrigin, vel: aimDir.multiplyScalar(205), dmg: e.bulletDmg, life: 1.2 });
              playWeaponSfx('barrett', Math.max(0.20, 0.72 - dToPlayer / 150));
            }
          } else {
            // Assault / Rusher / Heavy strafe & fire!
            const sx = Math.cos(yawToP) * e.strafeDir, sz = -Math.sin(yawToP) * e.strafeDir;
            const stSpd = e.role === 'heavy' ? 1.4 : (e.role === 'rusher' ? 3.8 : 2.6);
            e.pos.x += sx * stSpd * dt; e.pos.z += sz * stSpd * dt;
            curSpd = stSpd;
            if (arenaSystem && arenaSystem.resolveCircleCollision(e.pos, 0.55, false).hitWall) e.strafeDir *= -1;

            e.fireCd -= dt;
            if (e.fireCd <= 0) {
              e.fireCd = Math.max(0.85, (e.role === 'heavy' ? 0.95 : 1.32) - wantedLvl * 0.06) + Math.random() * 0.55;
              e.flashMesh.visible = true; e.flashTimer = 0.06; e.recoilAnim = 0.28;
              const mOrigin = new THREE.Vector3(e.pos.x, e.pos.y + 1.38, e.pos.z);
              const aimDir = fps.pos.clone().sub(mOrigin).normalize();
              aimDir.x += (Math.random() - 0.5) * 0.11; aimDir.y += (Math.random() - 0.5) * 0.08; aimDir.z += (Math.random() - 0.5) * 0.11; aimDir.normalize();
              const bGrp = new THREE.Group();
              bGrp.add(new THREE.Mesh(bulletGeo, enemyBulletMat));
              const tl = new THREE.Mesh(trailGeo, enemyTrailMat); tl.position.z = -0.78; bGrp.add(tl);
              bGrp.position.copy(mOrigin); bGrp.lookAt(mOrigin.clone().add(aimDir)); scene.add(bGrp);
              enemyBullets.push({ mesh: bGrp, pos: mOrigin, vel: aimDir.multiplyScalar(112), dmg: e.bulletDmg || 6, life: 1.4 });
              playWeaponSfx(e.role === 'rusher' ? 'shotgun' : 'ar', Math.max(0.14, 0.52 - dToPlayer / 140));
            }
          }
        } else {
          if (e.laserBeam) e.laserBeam.visible = false;
          e.aimCharge = 0;
          const dx = activeTargetPos.x - e.pos.x, dz = activeTargetPos.z - e.pos.z;
          const dist = Math.hypot(dx, dz) || 1;
          const minDist = e.role === 'rusher' ? 5 : (e.role === 'sniper' ? 32 : 14);
          if (dist > minDist) {
            e.pos.x += (dx / dist) * runSpd * dt; e.pos.z += (dz / dist) * runSpd * dt;
            e.root.rotation.y = Math.atan2(dx, dz);
            curSpd = runSpd;
            if (arenaSystem) arenaSystem.resolveCircleCollision(e.pos, 0.55, false);
          }
        }
        e.stridePhase += dt * (curSpd > 0.2 ? curSpd * 1.9 : 1.1);
        if (window.ApexHumanRig && e.rig) {
          const botPose = curSpd > 6.0 ? 'run' : (curSpd > 0.35 ? 'walk' : (isAiming ? 'aim' : 'idle'));
          window.ApexHumanRig.animateHumanRig(e.rig, e.stridePhase, { pose: botPose, speed: curSpd, aim: isAiming, recoil: e.recoilAnim });
        }
        e.root.position.copy(e.pos);
      }

      // 1C) Update Enemy Bullets (blocked by cover, damages player if hit!)
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const eb = enemyBullets[i];
        eb.life -= dt;
        const step = eb.vel.clone().multiplyScalar(dt);
        const dir = step.clone().normalize();
        _segRay.set(eb.pos, dir); _segRay.far = step.length() + 0.15;
        const eHits = envTargets.length ? _segRay.intersectObjects(envTargets, false) : [];
        let dead = false;
        if (eHits.length) {
          dead = true;
          const h = eHits[0];
          const wn = h.face ? h.face.normal.clone().applyMatrix3(_nMat.getNormalMatrix(h.object.matrixWorld)).normalize() : new THREE.Vector3(0, 1, 0);
          spawnSurfaceImpact(h.point, (h.object.userData && h.object.userData.surfaceMat) || 'concrete', wn);
        } else {
          eb.pos.add(step); eb.mesh.position.copy(eb.pos);
          if (!eb.visualOnly && fps.active && eb.pos.distanceTo(fps.pos) < 0.72) {
            dead = true;
            damagePlayer(eb.dmg || 11, tSec);
          }
        }
        if (dead || eb.life <= 0) { scene.remove(eb.mesh); enemyBullets.splice(i, 1); }
      }

      // 1D) Update Rare Weapon Drops & Auto-Collect Ammo/Medkit Supply Crates!
      nearestDrop = null;
      let bestDropDist = 3.6;
      for (let i = 0; i < groundDrops.length; i++) {
        const gd = groundDrops[i];
        if (!gd.active) { gd.respawnTimer -= dt; if (gd.respawnTimer <= 0) { gd.active = true; gd.root.visible = true; } continue; }
        gd.modelGrp.rotation.y = tSec * 1.45 + i;
        gd.modelGrp.position.y = 0.85 + Math.sin(tSec * 2.6 + i) * 0.14;
        if (fps.active) {
          const d = Math.hypot(fps.pos.x - gd.pos.x, fps.pos.z - gd.pos.z);
          if (d < bestDropDist) { bestDropDist = d; nearestDrop = gd; }
        }
      }
      for (let i = supplyDrops.length - 1; i >= 0; i--) {
        const sp = supplyDrops[i];
        if (!sp.active) {
          sp.respawnTimer -= dt;
          if (sp.respawnTimer <= 0) { sp.active = true; sp.root.visible = true; }
          continue;
        }
        sp.root.rotation.y = tSec * 1.1 + i;
        if (fps.active && Math.hypot(fps.pos.x - sp.pos.x, fps.pos.z - sp.pos.z) < 2.2) {
          // Medkit / Armor Crate ONLY (Ammo must be purchased with Points in [B] Armory!)
          fps.hp = Math.min(fps.maxHp, fps.hp + 35);
          fps.armor = Math.min(fps.maxArmor, fps.armor + 25);
          playReloadStageSfx(2);
          if (showToast) showToast('구급 상자 획득! HP +35 · 방탄복 +25 회복! (탄약은 [B] 상점 구매)');
          updateFPSHud();
          if (sp.temporary) { dropGroup.remove(sp.root); supplyDrops.splice(i, 1); }
          else { sp.active = false; sp.root.visible = false; sp.respawnTimer = 28.0; }
        }
      }

      const pPrompt = document.getElementById('fps-pickup-prompt');
      if (pPrompt) {
        if (fps.active && nearestDrop && !fps.armoryOpen) {
          const wm = weaponsHD.WEAPON_CATALOG[nearestDrop.weaponId];
          pPrompt.textContent = `[E] [${wm.num}] ${wm.name} 줍기`; pPrompt.classList.add('show');
        } else pPrompt.classList.remove('show');
      }

      // 2) Step Player & Car Autocannon Bullets (Full-speed even during Bullet-Time so player shots rip through slow-mo enemies!)
      const carObj = getCarObject ? getCarObject() : null;
      const pursuitMeshes = combatDirector ? combatDirector.getPursuitHitMeshes() : [];
      const bossMeshes = combatDirector ? combatDirector.getBossHitMeshes() : [];
      const bulletDt = fps.bulletTimeActive ? rawDt * 0.85 : dt;
      for (let i = activeBullets.length - 1; i >= 0; i--) {
        const b = activeBullets[i]; b.life -= bulletDt; b.vel.y -= (b.gravity !== undefined ? b.gravity : 2.0) * bulletDt;
        const stepVec = b.vel.clone().multiplyScalar(bulletDt);
        const dir = stepVec.clone().normalize();

        _segRay.set(b.pos, dir); _segRay.far = stepVec.length() + 0.42;
        const bHits = fps.pvpDuelMode ? [] : _segRay.intersectObjects(enemyHitMeshes, false);
        const rHits = (fps.pvpDuelMode && mpRival.active && mpRival.alive && mpRival.hitMeshes.length) ? _segRay.intersectObjects(mpRival.hitMeshes, false) : [];
        const pHits = pursuitMeshes.length ? _segRay.intersectObjects(pursuitMeshes, false) : [];
        const gHits = bossMeshes.length ? _segRay.intersectObjects(bossMeshes, false) : [];
        const tHits = _segRay.intersectObjects(hitMeshes, false);
        const eHits = envTargets.length ? _segRay.intersectObjects(envTargets, false) : [];
        const cHits = (carObj && fps.active && !b.fromCar) ? _segRay.intersectObject(carObj, true) : [];

        const candidates = [];
        if (rHits.length) candidates.push({ kind: 'rival', hit: rHits[0] });
        if (bHits.length && bHits[0].object.userData.enemyRef && bHits[0].object.userData.enemyRef.alive) candidates.push({ kind: 'enemy', hit: bHits[0] });
        if (pHits.length && pHits[0].object.userData.pursuitRef && pHits[0].object.userData.pursuitRef.alive) candidates.push({ kind: 'pursuit', hit: pHits[0] });
        if (gHits.length) candidates.push({ kind: 'boss', hit: gHits[0] });
        if (tHits.length) candidates.push({ kind: 'target', hit: tHits[0] });
        if (eHits.length) candidates.push({ kind: 'env', hit: eHits[0] });
        if (cHits.length) candidates.push({ kind: 'car', hit: cHits[0] });
        candidates.sort((a, z) => a.hit.distance - z.hit.distance);

        let hit = false;
        if (candidates.length) {
          hit = true;
          const top = candidates[0], h = top.hit;
          const worldNormal = h.face ? h.face.normal.clone().applyMatrix3(_nMat.getNormalMatrix(h.object.matrixWorld)).normalize() : new THREE.Vector3(0, 1, 0);

          if (top.kind === 'rival') {
            const isHead = !!h.object.userData.isHead;
            const pvpDmg = Math.round(isHead ? b.damage * 2.2 : b.damage);
            mpRival.hitFlash = 0.12;
            if (mpRival.rig && mpRival.rig.torsoMat) { mpRival.rig.torsoMat.emissive.setHex(isHead ? 0xfacc15 : 0xffffff); mpRival.rig.torsoMat.emissiveIntensity = 2.6; }
            if (sfx) sfx.playHit(isHead ? 'headshot' : 'hit');
            flashHitMarker(isHead);
            spawnSmokePuff(h.point, new THREE.Vector3(0, 1.0, 0), 0.14, 0.45, 0.26, 0x991b1b, 0.65);
            if (onHitRival) onHitRival(pvpDmg, isHead);
          } else if (top.kind === 'enemy') {
            damageEnemy(h.object.userData.enemyRef, b.damage, !!h.object.userData.isHead, h.point, false, dir, b.knockForce || 6.5);
            spawnSmokePuff(h.point, new THREE.Vector3(0, 1.0, 0), 0.14, 0.45, 0.26, 0x991b1b, 0.65);
            if (b.explosiveCar) spawnVolumetricExplosion(h.point, 7.5, false);
            // Piercing Rounds Upgrade: bullet punches right through enemies!
            if (b.pierceLeft && b.pierceLeft > 0) {
              b.pierceLeft--;
              hit = false;
              b.pos.copy(h.point).addScaledVector(dir, 0.85);
              b.mesh.position.copy(b.pos);
            }
          } else if (top.kind === 'pursuit' && combatDirector) {
            const killed = combatDirector.damagePursuitCar(h.object.userData.pursuitRef, b.damage, h.point);
            flashHitMarker(killed, killed ? 'INTERCEPTOR DOWN +300P' : `-${Math.round(b.damage)}`);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            if (b.explosiveCar) spawnVolumetricExplosion(h.point, 7.5, false);
          } else if (top.kind === 'boss' && combatDirector) {
            const weak = !!h.object.userData.isWeakpoint;
            combatDirector.damageBoss(b.damage, weak, h.point);
            playHitSfx(weak ? 'headshot' : 'steel');
            flashHitMarker(weak, weak ? `WEAKPOINT -${Math.round(b.damage * 2)}` : `-${Math.round(b.damage)}`);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            if (b.explosiveCar) spawnVolumetricExplosion(h.point, 7.5, false);
          } else if (top.kind === 'target') {
            const tRef = h.object.userData.targetRef;
            if (tRef && !tRef.knocked) damageTarget(tRef, b.damage, h.point, true);
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
          } else if (top.kind === 'car') {
            spawnSurfaceImpact(h.point, 'metal', worldNormal);
            if (carObj) { carObj.position.y += 0.06; setTimeout(() => { if (carObj) carObj.position.y = Math.max(0, carObj.position.y - 0.06); }, 60); }
          } else {
            const wInfo = isWaterImpactAt(h.point, h.object);
            if (wInfo.isWater) {
              if (b.isFirstPellet || Math.random() < 0.4) spawnWaterSplash(h.point, b.sfxType === 'barrett' ? 1.85 : (b.sfxType === 'shotgun' ? 0.95 : 1.15));
            } else {
              const surf = (h.object.userData && h.object.userData.surfaceMat) || 'concrete';
              const dmgRes = arenaSystem ? arenaSystem.damageCoverMesh(h.object, b.damage, h.point, dir) : { destroyed: false, isGlass: false };
              if (dmgRes.isGlass && dmgRes.destroyed) {
                if (sfx) sfx.playGlassShatter();
                // Bullet shatters glass and punches cleanly through to hit enemies behind the window!
                hit = false;
                b.pos.copy(h.point).addScaledVector(dir, 0.32);
                b.mesh.position.copy(b.pos);
              } else {
                spawnSurfaceImpact(h.point, surf, worldNormal);
                if (dmgRes.destroyed) playSurfaceImpactSfx('wood');
              }
            }
          }
        } else {
          b.pos.add(stepVec); b.mesh.position.copy(b.pos); b.mesh.lookAt(b.pos.clone().add(b.vel));
          if (b.pos.y <= 0.02 || Math.hypot(b.pos.x, b.pos.z) >= 362) hit = true;
        }
        if (hit || b.life <= 0) { scene.remove(b.mesh); activeBullets.splice(i, 1); }
      }

      // 3) Step 3D RPG Rockets (also hits Pursuit Cars & ★5 Boss Gunship!)
      for (let i = activeRockets.length - 1; i >= 0; i--) {
        const rk = activeRockets[i]; rk.life -= dt; rk.vel.y -= 5.2 * dt;
        const stepVec = rk.vel.clone().multiplyScalar(dt), dir = stepVec.clone().normalize();
        rk.smokeAcc += dt;
        if (rk.smokeAcc >= 0.022) {
          rk.smokeAcc = 0;
          spawnSmokePuff(rk.pos.clone().addScaledVector(dir, -0.5), new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.8, (Math.random() - 0.5) * 0.8), 0.28, 1.35, 0.95, 0xcbd5e1, 0.55);
        }
        _segRay.set(rk.pos, dir); _segRay.far = stepVec.length() + 0.55;
        const bHits = _segRay.intersectObjects(enemyHitMeshes, false);
        const pHits = pursuitMeshes.length ? _segRay.intersectObjects(pursuitMeshes, false) : [];
        const gHits = bossMeshes.length ? _segRay.intersectObjects(bossMeshes, false) : [];
        const tHits = _segRay.intersectObjects(hitMeshes, false);
        const eHits = envTargets.length ? _segRay.intersectObjects(envTargets, false) : [];
        let detPos = null;
        if (gHits.length) detPos = gHits[0].point;
        else if (pHits.length && pHits[0].object.userData.pursuitRef.alive) detPos = pHits[0].point;
        else if (bHits.length && bHits[0].object.userData.enemyRef.alive) detPos = bHits[0].point;
        else if (tHits.length) detPos = tHits[0].point;
        else if (eHits.length) detPos = eHits[0].point;
        else {
          rk.pos.add(stepVec); rk.mesh.position.copy(rk.pos); rk.mesh.lookAt(rk.pos.clone().add(rk.vel));
          if (rk.pos.y <= 0.15 || Math.hypot(rk.pos.x, rk.pos.z) >= 219 || rk.life <= 0) detPos = rk.pos.clone();
        }
        if (detPos) { spawnVolumetricExplosion(detPos, rk.radius, true); scene.remove(rk.mesh); activeRockets.splice(i, 1); }
      }

      // 4) Particles, Bouncing Shells w/ Clink SFX, Water & Explosions
      if (blastLightTimer > 0) { blastLightTimer -= dt; blastLight.intensity = Math.max(0, (blastLightTimer / 0.28) * 18.0); }
      for (let i = fireballs.length - 1; i >= 0; i--) {
        const f = fireballs[i]; f.life -= dt; const p = 1.0 - Math.max(0, f.life / f.maxLife);
        f.mesh.position.addScaledVector(f.vel, dt); f.vel.multiplyScalar(0.95);
        if (f.isPlume) f.mesh.scale.set(0.5 + p * 0.9, Math.sin(p * Math.PI) * f.endScale, 0.5 + p * 0.9);
        else f.mesh.scale.setScalar(f.startScale + p * (f.endScale - f.startScale));
        f.mesh.material.opacity = Math.max(0, (1 - p) * 0.92);
        if (f.life <= 0) { scene.remove(f.mesh); f.mesh.material.dispose(); fireballs.splice(i, 1); }
      }
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const s = smokePuffs[i]; s.life -= dt; const p = 1.0 - Math.max(0, s.life / s.maxLife);
        s.mesh.position.addScaledVector(s.vel, dt); s.vel.multiplyScalar(0.97);
        s.mesh.scale.setScalar(s.startScale + p * (s.endScale - s.startScale));
        s.mesh.material.opacity = Math.max(0, (1 - p) * s.startOp);
        if (s.life <= 0) { scene.remove(s.mesh); s.mesh.material.dispose(); smokePuffs.splice(i, 1); }
      }
      for (let i = shrapnel.length - 1; i >= 0; i--) {
        const sp = shrapnel[i]; sp.life -= dt; sp.vel.y -= 20.0 * dt; sp.mesh.position.addScaledVector(sp.vel, dt);
        if (sp.mesh.position.y < 0.08) { sp.mesh.position.y = 0.08; sp.vel.y *= -0.45; sp.vel.x *= 0.65; sp.vel.z *= 0.65; }
        sp.mesh.rotation.x += 12 * dt; sp.mesh.rotation.y += 10 * dt;
        if (sp.life <= 0) { scene.remove(sp.mesh); sp.mesh.material.dispose(); shrapnel.splice(i, 1); }
      }
      for (let i = shockRings.length - 1; i >= 0; i--) {
        const rp = shockRings[i]; rp.life -= dt; const p = 1.0 - Math.max(0, rp.life / rp.maxLife);
        rp.mesh.scale.setScalar(0.35 + p * rp.growSpeed); rp.mesh.material.opacity = Math.max(0, (1 - p) * 0.78);
        if (rp.life <= 0) { scene.remove(rp.mesh); rp.mesh.material.dispose(); shockRings.splice(i, 1); }
      }
      for (let i = waterDrops.length - 1; i >= 0; i--) {
        const d = waterDrops[i]; d.life -= dt; d.vel.y -= 18.5 * dt; d.mesh.position.addScaledVector(d.vel, dt);
        if (d.life <= 0 || d.mesh.position.y < d.floorY - 0.1) { scene.remove(d.mesh); waterDrops.splice(i, 1); }
      }
      for (let i = shellCasings.length - 1; i >= 0; i--) {
        const sc = shellCasings[i]; sc.life -= dt; sc.vel.y -= 16.0 * dt; sc.mesh.position.addScaledVector(sc.vel, dt);
        const fY = arenaSystem ? arenaSystem.getFloorHeightAt(sc.mesh.position.x, sc.mesh.position.z, sc.mesh.position.y).y : 0;
        if (sc.mesh.position.y <= fY + 0.025) {
          sc.mesh.position.y = fY + 0.025;
          if (!sc.bounced) { sc.bounced = true; playShellClinkSfx(sc.isRed); }
          sc.vel.y *= -0.44; sc.vel.x *= 0.58; sc.vel.z *= 0.58; sc.rotVel.multiplyScalar(0.5);
        }
        sc.mesh.rotation.x += sc.rotVel.x * dt; sc.mesh.rotation.y += sc.rotVel.y * dt; sc.mesh.rotation.z += sc.rotVel.z * dt;
        if (sc.life <= 0) { scene.remove(sc.mesh); shellCasings.splice(i, 1); }
      }

      if (!fps.active) return;

      // Damage Vignette Decay & Out-of-Combat Regeneration
      if (fps.damageFlash > 0) {
        fps.damageFlash = Math.max(0, fps.damageFlash - dt * 2.6);
        const vig = document.getElementById('fps-damage-vignette');
        if (vig) vig.style.opacity = String(fps.damageFlash * 0.85);
      }
      if (tSec - fps.lastDamageTime > 3.8 && (fps.hp < fps.maxHp || fps.armor < fps.maxArmor)) {
        fps.hp = Math.min(fps.maxHp, fps.hp + 12 * dt);
        fps.armor = Math.min(fps.maxArmor, fps.armor + 9 * dt);
        updateFPSHud();
      }
      if (hitMarkerTimer > 0) { hitMarkerTimer -= dt; if (hitMarkerTimer <= 0) { const hm = document.getElementById('fps-hitmarker'); if (hm) hm.classList.remove('show'); } }
      if (fps.comboTimer > 0) { fps.comboTimer -= dt; if (fps.comboTimer <= 0) { fps.combo = 0; updateFPSHud(); } }

      // 5) 1st-Person Hyper-Movement (Runs at crisp playerDt so Bullet-Time feels godlike!)
      const pDt = fps.bulletTimeActive ? rawDt * 0.72 : rawDt;
      const targetEye = (fps.crouch || fps.slideTimer > 0) ? 0.96 : 1.72;
      fps.eyeHeight += (targetEye - fps.eyeHeight) * Math.min(1, pDt * 14);

      const moveSpeed = fps.crouch ? 4.8 : (keys.drift ? 14.5 : (fps.ads ? 5.4 : 9.4));
      const fwdX = -Math.sin(fps.yaw), fwdZ = -Math.cos(fps.yaw);
      const rgtX =  Math.cos(fps.yaw), rgtZ = -Math.sin(fps.yaw);
      let mx = 0, mz = 0;
      if (!fps.armoryOpen) {
        if (keys.up)    { mx += fwdX; mz += fwdZ; }
        if (keys.down)  { mx -= fwdX; mz -= fwdZ; }
        if (keys.right) { mx += rgtX; mz += rgtZ; }
        if (keys.left)  { mx -= rgtX; mz -= rgtZ; }
        if (Math.abs(fps.touchMoveX) > 0.05 || Math.abs(fps.touchMoveZ) > 0.05) {
          mx += rgtX * fps.touchMoveX + fwdX * fps.touchMoveZ;
          mz += rgtZ * fps.touchMoveX + fwdZ * fps.touchMoveZ;
        }
      }
      const mLen = Math.hypot(mx, mz);

      // Sub-Stepped Zero-TP Swept Movement (Dash / Power Slide / Walk / Run — NEVER tunnels or TPs through walls!)
      let moveDX = 0, moveDZ = 0;
      if (fps.dashTimer > 0) {
        fps.dashTimer -= rawDt;
        moveDX += fps.dashDirX * 29.0 * rawDt;
        moveDZ += fps.dashDirZ * 29.0 * rawDt;
      } else if (fps.slideTimer > 0) {
        fps.slideTimer -= pDt;
        const slideSpd = 10.0 + (fps.slideTimer / 0.55) * 11.5;
        moveDX += fps.slideDirX * slideSpd * pDt;
        moveDZ += fps.slideDirZ * slideSpd * pDt;
      } else if (mLen > 0.001) {
        moveDX += (mx / mLen) * moveSpeed * pDt;
        moveDZ += (mz / mLen) * moveSpeed * pDt;
        fps.bobTime += pDt * (fps.crouch ? 6.5 : (keys.drift ? 13.5 : 9.5));
        const stepPhase = Math.floor(fps.bobTime / Math.PI);
        if (fps.onGround && stepPhase !== fps.lastStepPhase) {
          fps.lastStepPhase = stepPhase;
          const onPuddle = fps.pos.y < 2.0 && getRoadPuddleWetness(fps.pos.x, fps.pos.z) > 0.14;
          playFootstepSfx(onPuddle, false);
          if (onPuddle) {
            const ring = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
            ring.position.set(fps.pos.x, 0.04, fps.pos.z); scene.add(ring);
            shockRings.push({ mesh: ring, life: 0.38, maxLife: 0.38, growSpeed: 2.6 });
          }
        }
      }
      if (Math.hypot(fps.ejectVelX, fps.ejectVelZ) > 0.2) {
        moveDX += fps.ejectVelX * pDt;
        moveDZ += fps.ejectVelZ * pDt;
        const drag = Math.max(0, 1 - pDt * (fps.onGround ? 7.0 : 1.2));
        fps.ejectVelX *= drag; fps.ejectVelZ *= drag;
      }

      if (arenaSystem && arenaSystem.moveCircleWithCollision) {
        arenaSystem.moveCircleWithCollision(fps.pos, moveDX, moveDZ, 0.48, fps.eyeHeight);
      } else {
        fps.pos.x += moveDX; fps.pos.z += moveDZ;
        if (arenaSystem) arenaSystem.resolveCircleCollision(fps.pos, 0.48, false);
      }

      const footY = Math.max(0, fps.pos.y - fps.eyeHeight);
      const floorInfo = arenaSystem ? arenaSystem.getFloorHeightAt(fps.pos.x, fps.pos.z, footY) : { y: 0 };
      const groundY = floorInfo.y;
      const ceilingY = (arenaSystem && arenaSystem.getCeilingHeightAt) ? arenaSystem.getCeilingHeightAt(fps.pos.x, fps.pos.z, footY) : Infinity;

      // Glowing Cyan Aerial Launch Jump Pad Trigger!
      if (arenaSystem && arenaSystem.checkJumpPadAt && fps.jumpPadCd <= 0) {
        const jp = arenaSystem.checkJumpPadAt(fps.pos.x, fps.pos.z, footY);
        if (jp) {
          fps.velY = jp.launchVy;
          fps.onGround = false;
          fps.airJumpsLeft = fps.maxAirJumps;
          fps.jumpPadCd = 0.65;
          fps.fovKick = Math.min(14, fps.fovKick + 10);
          playDashSfx(true);
        }
      }

      const wasAir = !fps.onGround;
      const preLandVy = fps.velY;
      fps.velY -= 22.0 * pDt;
      fps.pos.y += fps.velY * pDt;
      // Ceiling Head-Bump Check -> Prevents jumping through building ceilings or TP-ing upstairs!
      if (fps.velY > 0 && fps.pos.y + 0.14 > ceilingY) {
        fps.pos.y = Math.max(groundY + fps.eyeHeight, ceilingY - 0.14);
        fps.velY = 0;
      }
      if (fps.pos.y <= groundY + fps.eyeHeight) {
        fps.pos.y = groundY + fps.eyeHeight; fps.velY = 0; fps.onGround = true;
        fps.airJumpsLeft = fps.maxAirJumps;
        if (wasAir) {
          const wetLand = groundY < 0.2 && getRoadPuddleWetness(fps.pos.x, fps.pos.z) > 0.14;
          playFootstepSfx(wetLand, true);
          if (wetLand) spawnWaterSplash(new THREE.Vector3(fps.pos.x, 0.04, fps.pos.z), 0.75);
        }
      }

      // Camera Transform (1st-Person OR 3rd-Person Over-The-Shoulder via [P]!) + Blue Zone Update!
      if (fps.healCooldown > 0) fps.healCooldown = Math.max(0, fps.healCooldown - rawDt);
      if (fps.hp > 0 && fps.hp <= 30) {
        fps.heartbeatAcc += rawDt;
        if (fps.heartbeatAcc >= 0.95) { fps.heartbeatAcc = 0; if (sfx) sfx.playHeartbeat(); }
      }
      if (arenaSystem && arenaSystem.updateBlueZone) {
        const bz = arenaSystem.updateBlueZone(dt, tSec, fps.pos,
          (zDmg) => { if (sfx) sfx.playZoneZap(); damagePlayer(zDmg, tSec); },
          () => { if (sfx) sfx.playZoneHorn(); }
        );
        fps.zoneOutside = bz.outside;
        const zVig = document.getElementById('fps-zone-vignette');
        if (zVig) zVig.classList.toggle('active', bz.outside);
        const zHud = document.getElementById('fps-zone-status');
        if (zHud) {
          const sec = Math.ceil(bz.timer);
          zHud.textContent = bz.outside
            ? `자기장 밖! (${Math.round(bz.radius)}m)`
            : (bz.shrinking ? `자기장 축소 중 ${Math.round(bz.radius)}m` : `자기장 ${Math.round(bz.radius)}m · ${sec}s`);
          zHud.style.color = bz.outside ? '#f87171' : (bz.shrinking ? '#38bdf8' : '#e2e8f0');
        }
      }

      // Animate Articulated 3rd-Person Player Character Rig with ALL 8 Full-Body Poses!
      const actualSpeed = (fps.dashTimer > 0) ? 14 : (fps.slideTimer > 0 ? 10 : (mLen > 0.001 ? moveSpeed : 0));
      fps.curPose = fps.slideTimer > 0 ? 'slide'
        : (!fps.onGround ? 'airborne'
        : (fps.crouch ? 'crouch'
        : (fps.reloading ? 'reload'
        : (fps.ads ? 'aim'
        : (actualSpeed > 10.5 ? 'run'
        : (actualSpeed > 0.35 ? 'walk' : 'idle'))))));
      fps.playerStride += pDt * (actualSpeed > 0.2 ? actualSpeed * 1.45 : 1.0);
      if (playerRig) {
        playerRig.root.position.set(fps.pos.x, fps.pos.y - fps.eyeHeight, fps.pos.z);
        playerRig.root.rotation.y = fps.yaw + Math.PI;
        if (window.ApexHumanRig) {
          window.ApexHumanRig.animateHumanRig(playerRig, fps.playerStride, {
            pose: fps.curPose, speed: actualSpeed, crouch: fps.crouch, slide: fps.slideTimer > 0,
            airborne: !fps.onGround, aim: fps.ads, reload: fps.reloading,
            aimPitch: fps.pitch, recoil: fps.recoilKick
          });
        }
      }

      fps.camShake = Math.max(0, fps.camShake - rawDt * 1.15);
      const shakeX = (Math.random() - 0.5) * fps.camShake * 0.42;
      const shakeY = (Math.random() - 0.5) * fps.camShake * 0.42;
      camera.rotation.order = 'YXZ';
      camera.rotation.y = fps.yaw + shakeX * 0.3;
      camera.rotation.x = fps.pitch + shakeY * 0.3;
      camera.rotation.z = fps.slideTimer > 0 ? 0.065 : 0;

      const curMods = getWeaponMods(fps.weaponIdx);
      const isSniperScopePre = !!(currentVM && curMods.hasScopeOverlay && fps.adsBlend > 0.78);
      if (fps.thirdPerson && !isSniperScopePre) {
        const backDist = 3.2 - fps.adsBlend * 1.35;
        const camBack = new THREE.Vector3(Math.sin(fps.yaw) * Math.cos(fps.pitch), -Math.sin(fps.pitch), Math.cos(fps.yaw) * Math.cos(fps.pitch)).normalize();
        const camRight = new THREE.Vector3(Math.cos(fps.yaw), 0, -Math.sin(fps.yaw));
        const pivot = new THREE.Vector3(fps.pos.x, fps.pos.y + 0.12, fps.pos.z).addScaledVector(camRight, 0.62);
        let safeDist = backDist;
        if (envTargets.length) {
          _segRay.set(pivot, camBack); _segRay.far = backDist + 0.35;
          const wallHits = _segRay.intersectObjects(envTargets, false);
          if (wallHits.length) safeDist = Math.max(0.65, wallHits[0].distance - 0.35);
        }
        const cp = pivot.addScaledVector(camBack, safeDist);
        camera.position.set(cp.x + shakeX, Math.max(groundY + 0.45, cp.y + shakeY), cp.z);
        if (playerRig) playerRig.root.visible = true;
      } else {
        camera.position.set(fps.pos.x + shakeX, fps.pos.y + shakeY, fps.pos.z);
        if (playerRig) playerRig.root.visible = false;
      }

      // Weapon Cooldown, Attachment-Scaled Reload & Articulated Left-Hand Animation
      if (fps.fireCooldown > 0) fps.fireCooldown -= pDt;
      let relPose = { tiltX: 0, tiltY: 0, tiltZ: 0, dropY: 0 };
      if (fps.reloading && currentVM) {
        fps.reloadTimer -= pDt;
        const prog = 1.0 - Math.max(0, fps.reloadTimer / curMods.reloadSec);
        relPose = applyReloadChoreography(currentVM, prog);
        if (fps.reloadTimer <= 0) {
          const wId = fps.weaponIdx;
          const needed = curMods.magSize - fps.mags[wId];
          const load = Math.min(needed, fps.reserves[wId]);
          fps.mags[wId] += load;
          fps.reserves[wId] -= load;
          fps.ammo = fps.mags[wId];
          fps.reloading = false;
          resetVMAnimParts(currentVM);
          updateFPSHud();
        }
      } else if (fps.mouseDown && !fps.armoryOpen) {
        triggerFire(false);
      }

      if (fps.pumpCycleTimer > 0 && currentVM && currentVM.anim.pump && !fps.reloading) {
        fps.pumpCycleTimer -= pDt;
        const p = 1.0 - Math.max(0, fps.pumpCycleTimer / 0.42);
        currentVM.anim.pump.position.z = -0.36 + Math.sin(p * Math.PI) * 0.13;
        if (fps.pumpCycleTimer <= 0) currentVM.anim.pump.position.z = -0.36;
      }

      const targetAds = (fps.ads && !fps.reloading && !fps.armoryOpen) ? 1.0 : 0.0;
      fps.adsBlend += (targetAds - fps.adsBlend) * Math.min(1, rawDt * 13 * curMods.adsSpeedMult);
      const desiredFov = 68 + (curMods.adsFov - 68) * fps.adsBlend + fps.fovKick * (1 - fps.adsBlend * 0.85);
      if (Math.abs(camera.fov - desiredFov) > 0.05) { camera.fov = desiredFov; camera.updateProjectionMatrix(); }
      const isSniperScope = !!(currentVM && curMods.hasScopeOverlay && fps.adsBlend > 0.78);
      const scopeEl = document.getElementById('fps-sniper-scope');
      if (scopeEl) {
        scopeEl.classList.toggle('active', isSniperScope);
        const magEl = scopeEl.querySelector('.scope-mag');
        if (magEl && curMods.scopeLabel) magEl.textContent = curMods.scopeLabel;
      }
      const chEl = document.getElementById('fps-crosshair');
      if (chEl) {
        if (isSniperScope) chEl.style.opacity = '0';
        else if (!fps.thirdPerson) chEl.style.opacity = String(Math.max(0, Math.min(1, 1 - (fps.adsBlend - 0.18) * 2.1)));
        else chEl.style.opacity = '1';
      }
      vmPivot.visible = fps.active && !isSniperScope && !fps.thirdPerson;

      fps.swayX += (0 - fps.swayX) * Math.min(1, dt * 10);
      fps.swayY += (0 - fps.swayY) * Math.min(1, dt * 10);
      fps.recoilKick += (0 - fps.recoilKick) * Math.min(1, dt * 14);
      fps.recoilPitch += (0 - fps.recoilPitch) * Math.min(1, dt * 12);

      // Lock 3D red-dot/optic dead-center onto exact bullet trajectory (0, 0) during ADS!
      const adsDamp = Math.max(0, 1.0 - fps.adsBlend);
      const bobAmp = (mLen > 0.001 ? 1.0 : 0.12) * adsDamp;
      const bobX = Math.cos(fps.bobTime) * 0.011 * bobAmp;
      const bobY = Math.abs(Math.sin(fps.bobTime)) * 0.012 * bobAmp;
      const swX = fps.swayX * adsDamp;
      const swY = fps.swayY * adsDamp;
      const adsOff = curMods.adsOffset || (currentVM && currentVM.meta.adsOffset) || { x: 0, y: -0.105, z: -0.32 };
      const hipX = 0.22, hipY = -0.20, hipZ = -0.44;
      vmSway.position.set(
        hipX + (adsOff.x - hipX) * fps.adsBlend + bobX + swX,
        hipY + (adsOff.y - hipY) * fps.adsBlend - bobY + swY - relPose.dropY,
        hipZ + (adsOff.z - hipZ) * fps.adsBlend + fps.recoilKick
      );
      vmSway.rotation.set(
        fps.recoilPitch * (2.2 * adsDamp) + relPose.tiltX,
        swX * 1.4 + relPose.tiltY,
        -swX * 1.8 + relPose.tiltZ
      );

      if (currentVM && !fps.reloading && currentVM.anim.slide) currentVM.anim.slide.position.z = fps.recoilKick * 0.58;
      if (fps.flashTimer > 0) {
        fps.flashTimer -= dt;
        if (fps.flashTimer <= 0) { if (currentVM && currentVM.flashGrp) currentVM.flashGrp.visible = false; muzzleLight.intensity = 0; }
      }

      const promptEl = document.getElementById('fps-car-prompt');
      if (promptEl && carPos) promptEl.classList.toggle('show', fps.pos.distanceTo(carPos) < 9.5 && !fps.armoryOpen);
    }

    function canEnterCar(carPos) { return fps.active && carPos && fps.pos.distanceTo(carPos) < 9.5; }
    function toggleCrouch(keys) {
      // Pressing C while moving fast triggers a stylish Power Slide!
      const moving = keys && (keys.up || keys.down || keys.left || keys.right);
      if (!fps.crouch && moving && fps.onGround && fps.slideTimer <= 0) {
        const fwdX = -Math.sin(fps.yaw), fwdZ = -Math.cos(fps.yaw);
        const rgtX =  Math.cos(fps.yaw), rgtZ = -Math.sin(fps.yaw);
        let dx = 0, dz = 0;
        if (keys.up)    { dx += fwdX; dz += fwdZ; }
        if (keys.down)  { dx -= fwdX; dz -= fwdZ; }
        if (keys.right) { dx += rgtX; dz += rgtZ; }
        if (keys.left)  { dx -= rgtX; dz -= rgtZ; }
        const len = Math.hypot(dx, dz) || 1;
        fps.slideDirX = dx / len; fps.slideDirZ = dz / len;
        fps.slideTimer = 0.55;
        fps.fovKick = Math.min(12, fps.fovKick + 7.5);
        playDashSfx(false);
        return;
      }
      fps.crouch = !fps.crouch;
      fps.slideTimer = 0;
      updateFPSHud();
    }

    return {
      setDirector,
      fps,
      equipWeapon,
      cycleOwnedWeapon,
      pickupNearestWeapon,
      startReload,
      toggleCrouch,
      toggleBulletTime,
      triggerDash,
      triggerJump,
      applyUpgrade,
      getTimeScale,
      enterFPS,
      exitFPS,
      canEnterCar,
      openArmory,
      closeArmory,
      toggleArmory,
      buyWeapon,
      buyAmmo,
      buyAllAmmo,
      buyOrToggleAttachment,
      getWeaponMods,
      useMedkit,
      buyMedkit,
      buyArmor,
      toggleThirdPerson,
      setMultiplayerMode,
      updateRivalNetState,
      spawnRivalShot,
      getPlayerNetState,
      getRivalRadarPos: () => (mpRival.active && mpRival.alive ? mpRival.pos : null),
      getAdsBlend: () => fps.adsBlend,
      buildShootingTargets,
      spawnAirdropWeapons,
      resetRunState,
      fireCarCannon,
      damagePlayer,
      updateFPS,
      updateFPSHud,
      checkCarRoadkill,
      playCarCrashSfx,
      isWaterImpactAt,
      spawnWaterSplash,
      spawnVolumetricExplosion,
      setTouchMove: (x, z) => { fps.touchMoveX = x; fps.touchMoveZ = z; },
      addTouchLook: (dx, dy) => {
        if (!fps.active || fps.armoryOpen) return;
        fps.yaw -= dx * 0.0055;
        fps.pitch = Math.max(-1.38, Math.min(1.38, fps.pitch - dy * 0.0055));
      },
      setTouchFire: (down) => { fps.mouseDown = down; if (down) triggerFire(true); },
      toggleAds: () => { fps.ads = !fps.ads; },
      getRadarData: () => ({ active: fps.active, pos: fps.pos, yaw: fps.yaw, enemies, drops: groundDrops, supplies: supplyDrops }),
      getTargetCount: () => targets.length,
      getEnemyCount: () => enemies.length,
      getDropCount: () => groundDrops.length
    };
  }

  window.ApexFPS = {
    createFPSSystem
  };
})();
