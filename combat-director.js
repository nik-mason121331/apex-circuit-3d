/* =========================================================================
   APEX CIRCUIT 3D — 5-STAR WANTED COMBAT DIRECTOR, PURSUIT INTERCEPTOR CARS,
   ★5 GIANT 3D APEX GUNSHIP BOSS, KILLSTREAK FEVER & DYNAMIC SYNTHWAVE BGM!
   ========================================================================= */
(() => {
  'use strict';

  function createCombatDirector(deps) {
    const {
      scene,
      arenaSystem,
      getAudioCtx,
      isSoundOn,
      onExplosion,
      onDamagePlayer,
      onAwardPoints,
      onSpawnAirdrop,
      onApplyUpgrade,
      onBossReinforce,
      showToast
    } = deps;

    const director = {
      matchState: 'idle', // 'idle' | 'playing' | 'victory' | 'wasted'
      matchTime: 0,
      wantedLevel: 1,     // 1..5 stars
      kills: 0,
      headshots: 0,
      roadkills: 0,
      streak: 0,
      maxStreak: 0,
      streakTimer: 0,
      feverTimer: 0,
      airdropDone: false,
      bossSpawned: false,
      bossKilled: false,
      draftOpen: false
    };

    const WANTED_LABELS = {
      1: '1단계',
      2: '2단계',
      3: '3단계',
      4: '4단계',
      5: '보스전'
    };

    /* -----------------------------------------------------------------------
       1. DYNAMIC PROCEDURAL SYNTHWAVE COMBAT BGM (SCALES WITH ★1 -> ★5!)
       ----------------------------------------------------------------------- */
    let bgmAcc = 0;
    let bgmStep = 0;
    const bassNotes = [55, 55, 65.4, 55, 73.4, 55, 65.4, 49]; // A1-C2-D2-G1 driving synthwave!

    function updateCombatBgm(dt, inMatch) {
      if (!inMatch || director.matchState !== 'playing' || !isSoundOn()) return;
      const ctx = getAudioCtx();
      if (!ctx || ctx.state !== 'running') return;

      const bpm = 112 + (director.wantedLevel - 1) * 6.5 + (director.feverTimer > 0 ? 8 : 0);
      const stepDur = 60 / bpm / 2; // 8th-note pulse
      bgmAcc += dt;
      if (bgmAcc < stepDur) return;
      bgmAcc -= stepDur;

      try {
        const t = ctx.currentTime;
        const step = bgmStep++ % 16;
        const lvl = director.wantedLevel;

        // 1) Driving Filtered Sawtooth Synthwave Bass
        const bassFreq = bassNotes[step % bassNotes.length] * (lvl >= 5 && step >= 8 ? 1.059 : 1.0);
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bassFreq, t);
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(220 + lvl * 85 + (director.feverTimer > 0 ? 160 : 0), t);
        flt.frequency.exponentialRampToValueAtTime(110, t + stepDur * 0.85);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.055 + lvl * 0.008, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 0.88);
        osc.connect(flt); flt.connect(g); g.connect(ctx.destination);
        osc.start(t); osc.stop(t + stepDur * 0.9);

        // 2) Punchy 4-on-the-floor Kick on beats 0, 4, 8, 12
        if (step % 4 === 0) {
          const kOsc = ctx.createOscillator();
          kOsc.type = 'sine';
          kOsc.frequency.setValueAtTime(125, t);
          kOsc.frequency.exponentialRampToValueAtTime(36, t + 0.11);
          const kg = ctx.createGain();
          kg.gain.setValueAtTime(0.11 + lvl * 0.012, t);
          kg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
          kOsc.connect(kg); kg.connect(ctx.destination);
          kOsc.start(t); kOsc.stop(t + 0.14);
        }

        // 3) High-Tension Arpeggio Synth at ★3+ / Boss Alarm Pulse at ★5!
        if (lvl >= 3 && (step % 2 === 1)) {
          const arpNotes = lvl >= 5 ? [440, 523.2, 659.2, 466.1] : [220, 261.6, 329.6, 392.0];
          const aOsc = ctx.createOscillator();
          aOsc.type = 'triangle';
          aOsc.frequency.setValueAtTime(arpNotes[(step >> 1) % arpNotes.length], t);
          const ag = ctx.createGain();
          ag.gain.setValueAtTime(lvl >= 5 ? 0.036 : 0.022, t);
          ag.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 0.65);
          aOsc.connect(ag); ag.connect(ctx.destination);
          aOsc.start(t); aOsc.stop(t + stepDur * 0.7);
        }
      } catch (e) {}
    }

    /* -----------------------------------------------------------------------
       2. ★3+ ARMORED ENEMY PURSUIT INTERCEPTOR CARS
       ----------------------------------------------------------------------- */
    const directorGroup = new THREE.Group();
    scene.add(directorGroup);

    const pursuitCars = [];     // { root, hitMesh, pos, heading, speed, hp, maxHp, alive, respawnTimer, redLight, blueLight }
    const pursuitHitMeshes = [];

    const DMAT = {
      policeBody: new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.78, roughness: 0.24 }),
      policeHood: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.45, roughness: 0.35 }),
      glass:      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.12 }),
      strobeRed:  new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 4.0 }),
      strobeBlue: new THREE.MeshStandardMaterial({ color: 0x2288ff, emissive: 0x1166ff, emissiveIntensity: 4.0 }),
      bossHull:   new THREE.MeshStandardMaterial({ color: 0x1e242d, metalness: 0.72, roughness: 0.32 }),
      bossTrim:   new THREE.MeshStandardMaterial({ color: 0x3b4454, metalness: 0.80, roughness: 0.28 }),
      bossGlass:  new THREE.MeshPhysicalMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 1.4, metalness: 0.4, roughness: 0.1 }),
      bossWeak:   new THREE.MeshStandardMaterial({ color: 0xff9f1c, emissive: 0xff6b00, emissiveIntensity: 3.8 }),
      rotorMat:   new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.4 }),
      searchCone: new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
      warnRing:   new THREE.MeshBasicMaterial({ color: 0xff2233, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false })
    };

    function spawnPursuitCar(idx) {
      const a = idx * Math.PI + 0.5;
      const sx = Math.cos(a) * 148, sz = Math.sin(a) * 148;
      const root = new THREE.Group();
      root.position.set(sx, 0, sz);

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.95, 5.1), DMAT.policeBody); chassis.position.y = 0.68;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 1.8), DMAT.policeHood); hood.position.set(0, 1.18, 1.35);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 2.2), DMAT.glass); cabin.position.set(0, 1.48, -0.2);
      const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 0.35), DMAT.bossTrim); bullbar.position.set(0, 0.68, 2.65);
      const rMat = DMAT.strobeRed.clone(), bMat = DMAT.strobeBlue.clone();
      const redL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.28), rMat); redL.position.set(-0.42, 1.92, -0.1);
      const blueL = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.28), bMat); blueL.position.set( 0.42, 1.92, -0.1);
      root.add(chassis, hood, cabin, bullbar, redL, blueL);
      directorGroup.add(root);

      const pc = {
        root, hitMesh: chassis, pos: new THREE.Vector3(sx, 0, sz),
        heading: -a, speed: 24, hp: 180, maxHp: 180, alive: true, respawnTimer: 0,
        rMat, bMat, ramCd: 0
      };
      chassis.userData.pursuitRef = pc;
      cabin.userData.pursuitRef = pc;
      pursuitCars.push(pc);
      pursuitHitMeshes.push(chassis, cabin);
    }

    /* -----------------------------------------------------------------------
       3. ★5 GIANT 3D APEX VALKYRIE GUNSHIP BOSS + TELEGRAPHED MISSILE STRIKES!
       ----------------------------------------------------------------------- */
    let boss = null;
    const bossHitMeshes = [];
    const missileWarnings = []; // { ring, pos, timer, maxTimer }

    function spawnGunshipBoss() {
      if (boss && boss.alive) return;
      director.bossSpawned = true;
      const root = new THREE.Group();
      root.position.set(0, 38, -145);

      // Sculpted 16m Attack Helicopter Fuselage
      const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.9, 10.5), DMAT.bossHull);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.8, 6), DMAT.bossHull);
      nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.2, 6.8);
      const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 3.6), DMAT.bossGlass);
      cockpit.position.set(0, 0.6, 4.2);
      const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 8.8), DMAT.bossHull);
      tailBoom.position.set(0, 0.6, -8.8);
      const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.4, 2.2), DMAT.bossTrim);
      tailFin.position.set(0, 2.2, -12.6);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 2.4), DMAT.bossTrim); wingL.position.set(-3.9, 0.2, 0.4);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 2.4), DMAT.bossTrim); wingR.position.set( 3.9, 0.2, 0.4);

      // 2 GLOWING ORANGE TURBINE WEAKPOINTS (2× CRIT DAMAGE!)
      const weakL = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 2.8, 12), DMAT.bossWeak);
      weakL.rotation.x = Math.PI / 2; weakL.position.set(-2.4, 1.2, 0.6);
      const weakR = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 2.8, 12), DMAT.bossWeak);
      weakR.rotation.x = Math.PI / 2; weakR.position.set( 2.4, 1.2, 0.6);

      // Spinning 15m Main Rotor & Tail Rotor
      const mainRotor = new THREE.Group(); mainRotor.position.set(0, 2.2, 0.2);
      mainRotor.add(new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.14, 0.58), DMAT.rotorMat));
      mainRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 15.5), DMAT.rotorMat));
      const tailRotor = new THREE.Group(); tailRotor.position.set(0.65, 2.4, -12.6);
      tailRotor.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 0.32), DMAT.rotorMat));

      // Sweeping Red Searchlight Cone + Twin Minigun Barrels + Thermal Laser Beam!
      const searchCone = new THREE.Mesh(new THREE.ConeGeometry(8.5, 28, 16, 1, true), DMAT.searchCone);
      searchCone.position.set(0, -14.5, 4.5); searchCone.rotation.x = 0.28;
      const laserGeo = new THREE.CylinderGeometry(0.18, 0.32, 1, 8);
      laserGeo.rotateX(Math.PI / 2);
      laserGeo.translate(0, 0, 0.5);
      const laserMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      const laserBeam = new THREE.Mesh(laserGeo, laserMat);
      laserBeam.position.set(0, -1.2, 5.2);
      laserBeam.visible = false;

      root.add(hull, nose, cockpit, tailBoom, tailFin, wingL, wingR, weakL, weakR, mainRotor, tailRotor, searchCone, laserBeam);
      directorGroup.add(root);

      boss = {
        root, mainRotor, tailRotor, laserBeam, laserMat,
        pos: new THREE.Vector3(0, 34, -95),
        orbitAngle: 0, hp: 4200, maxHp: 4200, alive: true,
        patternIdx: 0, patternCd: 2.6,
        burstLeft: 0, burstTick: 0,
        laserPhase: 0, laserTimer: 0, laserTarget: new THREE.Vector3(),
        phase2Done: false, phase3Done: false,
        dyingTimer: 0
      };
      [hull, nose, cockpit, tailBoom, wingL, wingR].forEach(m => { m.userData.bossRef = boss; m.userData.isWeakpoint = false; });
      [weakL, weakR].forEach(m => { m.userData.bossRef = boss; m.userData.isWeakpoint = true; });
      bossHitMeshes.length = 0;
      bossHitMeshes.push(hull, nose, cockpit, tailBoom, wingL, wingR, weakL, weakR);
      director.wantedLevel = 5;
      syncHud();
    }

    const bossBullets = [];
    const empWaves = [];
    const bossBulletGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.35, 6); bossBulletGeo.rotateX(Math.PI / 2);
    const bossBulletMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c });

    function spawnEmpWave(originPos) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.0, 48),
        new THREE.MeshBasicMaterial({ color: 0xff8c00, transparent: true, opacity: 0.92, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(originPos.x, 0.35, originPos.z);
      directorGroup.add(ring);
      empWaves.push({ mesh: ring, pos: new THREE.Vector3(originPos.x, 0.35, originPos.z), radius: 2.0, maxRadius: 56, hitPlayer: false });
    }

    function triggerZoneMaxBoss() {
      if (director.matchState !== 'playing' || director.bossSpawned) return false;
      spawnGunshipBoss();
      return true;
    }

    function spawnMissileWarning(targetPos) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.2, 28), DMAT.warnRing.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(targetPos.x, 0.08, targetPos.z);
      directorGroup.add(ring);
      missileWarnings.push({ ring, pos: new THREE.Vector3(targetPos.x, 0.2, targetPos.z), timer: 1.45, maxTimer: 1.45 });
    }

    /* -----------------------------------------------------------------------
       4. ESCALATION, KILLSTREAK FEVER & DAMAGE HANDLERS
       ----------------------------------------------------------------------- */
    function showStreakBanner() { /* Popups disabled for clean immersion! */ }

    function openRoguelikeDraft() { /* All roguelike upgrades completely removed! */ }
    function pickDraftCard() { /* Removed */ }

    function registerKill({ isHead = false, isRoadkill = false, isPursuit = false }) {
      if (director.matchState !== 'playing') return;
      director.kills++;
      if (isHead) director.headshots++;
      if (isRoadkill) director.roadkills++;

      // Killstreak Fever Tracking!
      director.streak++;
      director.streakTimer = 5.5;
      if (director.streak > director.maxStreak) director.maxStreak = director.streak;

      if (director.streak === 2) showStreakBanner('DOUBLE KILL!');
      else if (director.streak === 3) showStreakBanner('TRIPLE KILL!');
      else if (director.streak === 4) { director.feverTimer = 10.0; showStreakBanner('QUAD KILL · FEVER ON!'); }
      else if (director.streak >= 5) { director.feverTimer = 12.0; showStreakBanner(`${director.streak} KILL RAMPAGE! 2× PTS`); }

      // 1..4 Star Escalation on Kills (★5 Boss ONLY spawns when Blue Zone hits max shrink!)
      const k = director.kills;
      const prevLvl = director.wantedLevel;
      const newLvl = director.bossSpawned ? 5 : (k >= 18 ? 4 : (k >= 10 ? 3 : (k >= 4 ? 2 : 1)));
      if (newLvl > prevLvl) {
        director.wantedLevel = newLvl;
        if (newLvl === 4 && !director.airdropDone) {
          director.airdropDone = true;
          if (onAwardPoints) onAwardPoints(65);
        }
      }
      syncHud();
    }

    function damagePursuitCar(pc, dmg, hitPoint) {
      if (!pc || !pc.alive) return false;
      pc.hp -= dmg;
      if (pc.hp <= 0) {
        pc.alive = false;
        pc.root.visible = false;
        pc.respawnTimer = 16.0;
        if (onExplosion) onExplosion(pc.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), 14, true);
        if (onAwardPoints) onAwardPoints(300 * (director.feverTimer > 0 ? 2 : 1));
        registerKill({ isPursuit: true });
        return true;
      }
      return false;
    }

    function damageBoss(dmg, isWeakpoint, hitPoint) {
      if (!boss || !boss.alive) return false;
      const finalDmg = isWeakpoint ? dmg * 2.0 : dmg;
      boss.hp -= finalDmg;
      if (boss.hp <= 0) {
        boss.hp = 0;
        boss.alive = false;
        boss.dyingTimer = 1.6;
        director.bossKilled = true;
        if (onExplosion) onExplosion(boss.pos.clone(), 18, false);
        if (onAwardPoints) onAwardPoints(350);
        setTimeout(() => endMatch('victory'), 1550);
        syncHud();
        return true;
      }
      syncHud();
      return false;
    }

    function endMatch(outcome) {
      if (director.matchState !== 'playing') return;
      director.matchState = outcome;
      if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();

      const ov = document.getElementById('match-result-overlay');
      const title = document.getElementById('mr-title');
      const rank = document.getElementById('mr-rank');
      const stats = document.getElementById('mr-stats');
      if (ov && title && rank && stats) {
        const isWin = outcome === 'victory';
        title.textContent = isWin ? 'MISSION CLEARED!' : 'WASTED';
        title.style.color = isWin ? '#facc15' : '#ef4444';
        const rGrade = isWin ? (director.matchTime < 150 ? 'S' : 'A') : (director.wantedLevel >= 4 ? 'B' : 'C');
        rank.textContent = `RANK ${rGrade} · ${WANTED_LABELS[director.wantedLevel]}`;
        const m = Math.floor(director.matchTime / 60), s = Math.floor(director.matchTime % 60);
        stats.innerHTML = `
          <div><span>처치 수</span><b>${director.kills} KILLS</b></div>
          <div><span>헤드샷</span><b>${director.headshots}</b></div>
          <div><span>로드킬</span><b>${director.roadkills}</b></div>
          <div><span>최대 연속 킬</span><b>${director.maxStreak} STREAK</b></div>
          <div><span>생존 시간</span><b>${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}</b></div>
          <div><span>보스 격파 보상</span><b>${isWin ? '+2,500 P' : '도전 실패'}</b></div>
        `;
        ov.classList.add('open');
      }
    }

    function startMatch() {
      while (directorGroup.children.length) directorGroup.remove(directorGroup.children[0]);
      pursuitCars.length = 0; pursuitHitMeshes.length = 0;
      boss = null; bossHitMeshes.length = 0;
      missileWarnings.length = 0;
      bossBullets.length = 0;
      empWaves.length = 0;

      director.matchState = 'playing';
      director.matchTime = 0;
      director.wantedLevel = 1;
      director.kills = 0; director.headshots = 0; director.roadkills = 0;
      director.streak = 0; director.maxStreak = 0; director.streakTimer = 0; director.feverTimer = 0;
      director.airdropDone = false; director.bossSpawned = false; director.bossKilled = false;
      director.draftOpen = false;

      const ov = document.getElementById('match-result-overlay');
      if (ov) ov.classList.remove('open');
      const dov = document.getElementById('roguelike-draft-overlay');
      if (dov) dov.classList.remove('open');
      syncHud();
    }

    function stopMatch() {
      director.matchState = 'idle';
      director.draftOpen = false;
      const ov = document.getElementById('match-result-overlay');
      if (ov) ov.classList.remove('open');
      const dov = document.getElementById('roguelike-draft-overlay');
      if (dov) dov.classList.remove('open');
      const bw = document.getElementById('hud-boss-wrap');
      if (bw) bw.classList.remove('active');
    }

    function syncHud() {
      const starsEl = document.getElementById('hud-wanted-stars');
      const labelEl = document.getElementById('hud-wanted-label');
      if (starsEl) {
        let s = '';
        for (let i = 1; i <= 5; i++) s += (i <= director.wantedLevel ? '★' : '☆');
        starsEl.textContent = s;
      }
      if (labelEl) {
        labelEl.textContent = director.feverTimer > 0 ? `FEVER 2× · ${WANTED_LABELS[director.wantedLevel]}` : WANTED_LABELS[director.wantedLevel];
      }
      const bw = document.getElementById('hud-boss-wrap');
      const bb = document.getElementById('hud-boss-bar');
      const bt = document.getElementById('hud-boss-hp');
      if (bw && bb && bt) {
        const showBoss = boss && boss.alive && director.matchState === 'playing';
        bw.classList.toggle('active', !!showBoss);
        if (showBoss) {
          bb.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
          bt.textContent = `APEX GUNSHIP · ${Math.ceil(boss.hp)} / ${boss.maxHp}`;
        }
      }
    }

    /* -----------------------------------------------------------------------
       5. PER-FRAME DIRECTOR UPDATE (PURSUIT CARS, BOSS AI, MISSILES & BGM)
       ----------------------------------------------------------------------- */
    function updateDirector(dt, tSec, targetPos, isInCar, inRaceScreen) {
      updateCombatBgm(dt, inRaceScreen);
      if (director.matchState !== 'playing' || !inRaceScreen) return;

      director.matchTime += dt;
      if (director.streakTimer > 0) { director.streakTimer -= dt; if (director.streakTimer <= 0) director.streak = 0; }
      if (director.feverTimer > 0) { director.feverTimer -= dt; if (director.feverTimer <= 0) syncHud(); }

      // 1) Update Armored Enemy Pursuit Cars (Chase & Ram!)
      const strobe = Math.sin(tSec * 16) > 0;
      for (let i = 0; i < pursuitCars.length; i++) {
        const pc = pursuitCars[i];
        if (!pc.alive) {
          pc.respawnTimer -= dt;
          if (pc.respawnTimer <= 0 && director.wantedLevel >= 3) {
            const a = Math.random() * Math.PI * 2;
            pc.pos.set(Math.cos(a) * 155, 0, Math.sin(a) * 155);
            pc.hp = pc.maxHp; pc.alive = true; pc.root.visible = true;
          }
          continue;
        }
        pc.rMat.emissiveIntensity = strobe ? 4.5 : 0.2;
        pc.bMat.emissiveIntensity = strobe ? 0.2 : 4.5;
        if (pc.ramCd > 0) pc.ramCd -= dt;

        const dx = targetPos.x - pc.pos.x, dz = targetPos.z - pc.pos.z;
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - pc.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pc.heading += Math.max(-2.2 * dt, Math.min(2.2 * dt, diff));
        const spd = director.wantedLevel >= 4 ? 30 : 24;
        pc.pos.x += Math.sin(pc.heading) * spd * dt;
        pc.pos.z += Math.cos(pc.heading) * spd * dt;
        if (arenaSystem) {
          const cr = arenaSystem.resolveCircleCollision(pc.pos, 2.5, true, spd, null);
          if (cr.hitWall) pc.heading += 0.65;
        }
        pc.root.position.set(pc.pos.x, 0, pc.pos.z);
        pc.root.rotation.y = pc.heading;

        // Ramming damage if pursuit car hits on-foot player!
        const dP = Math.hypot(targetPos.x - pc.pos.x, targetPos.z - pc.pos.z);
        if (!isInCar && dP < 3.4 && pc.ramCd <= 0) {
          pc.ramCd = 1.6;
          if (onDamagePlayer) onDamagePlayer(22, tSec);
        }
      }

      // 2) Update ★5 APEX VALKYRIE MK-II MULTI-PATTERN BOSS (4 Attack Patterns!)
      if (boss) {
        boss.mainRotor.rotation.y += dt * 28;
        boss.tailRotor.rotation.x += dt * 34;
        if (boss.alive) {
          const enraged = boss.hp < boss.maxHp * 0.5;
          boss.orbitAngle += dt * (enraged ? 0.52 : 0.38);
          const r = enraged ? 38 : 44;
          const tx = Math.cos(boss.orbitAngle) * r;
          const tz = Math.sin(boss.orbitAngle) * r;
          boss.pos.x += (tx - boss.pos.x) * Math.min(1, dt * 2.1);
          boss.pos.z += (tz - boss.pos.z) * Math.min(1, dt * 2.1);
          boss.pos.y += ((enraged ? 19.5 : 22.5) + Math.sin(tSec * 1.9) * 2.4 - boss.pos.y) * Math.min(1, dt * 2.0);
          boss.root.position.copy(boss.pos);
          boss.root.lookAt(targetPos.x, 1.5, targetPos.z);

          // Phase Threshold EMP Shockwave + Elite Reinforcements (< 68% & < 32% HP)!
          if (!boss.phase2Done && boss.hp <= boss.maxHp * 0.68) {
            boss.phase2Done = true;
            spawnEmpWave(boss.pos);
            if (onBossReinforce) onBossReinforce(2);
          }
          if (!boss.phase3Done && boss.hp <= boss.maxHp * 0.32) {
            boss.phase3Done = true;
            spawnEmpWave(boss.pos);
            if (onBossReinforce) onBossReinforce(3);
          }

          // Active Pattern: Minigun Burst
          if (boss.burstLeft > 0) {
            boss.burstTick -= dt;
            if (boss.burstTick <= 0) {
              boss.burstTick = enraged ? 0.085 : 0.11;
              boss.burstLeft--;
              const origin = boss.pos.clone().add(new THREE.Vector3(0, -1.6, 0));
              const aimDir = targetPos.clone().sub(origin).normalize();
              aimDir.x += (Math.random() - 0.5) * 0.09;
              aimDir.y += (Math.random() - 0.5) * 0.06;
              aimDir.z += (Math.random() - 0.5) * 0.09;
              aimDir.normalize();
              const bm = new THREE.Mesh(bossBulletGeo, bossBulletMat);
              bm.position.copy(origin); bm.lookAt(origin.clone().add(aimDir));
              directorGroup.add(bm);
              bossBullets.push({ mesh: bm, pos: origin, vel: aimDir.multiplyScalar(145), life: 1.4 });
            }
          }

          // Active Pattern: Thermal Laser Sweep (Phase 1: Charge Warning -> Phase 2: Lethal Sweep!)
          if (boss.laserPhase > 0) {
            boss.laserTimer -= dt;
            const origin = boss.pos.clone().add(new THREE.Vector3(0, -1.2, 0));
            if (boss.laserPhase === 1) {
              boss.laserTarget.lerp(targetPos, Math.min(1, dt * 3.5));
              const dist = origin.distanceTo(boss.laserTarget);
              boss.laserBeam.visible = true;
              boss.laserBeam.scale.set(0.35, 0.35, dist);
              boss.laserMat.color.setHex(0xfacc15);
              boss.laserMat.opacity = 0.45 + Math.sin(tSec * 36) * 0.3;
              if (boss.laserTimer <= 0) { boss.laserPhase = 2; boss.laserTimer = 1.65; }
            } else {
              boss.laserTarget.lerp(targetPos, Math.min(1, dt * 2.4));
              const dist = origin.distanceTo(boss.laserTarget);
              boss.laserBeam.visible = true;
              boss.laserBeam.scale.set(1.15, 1.15, dist);
              boss.laserMat.color.setHex(0xff2222);
              boss.laserMat.opacity = 0.88;
              if (!isInCar && boss.laserTarget.distanceTo(targetPos) < 2.6 && Math.random() < dt * 8) {
                if (onDamagePlayer) onDamagePlayer(12, tSec);
              }
              if (boss.laserTimer <= 0) { boss.laserPhase = 0; boss.laserBeam.visible = false; }
            }
          } else {
            boss.laserBeam.visible = false;
          }

          // Cycle Between 4 Distinct Tactical Boss Patterns!
          boss.patternCd -= dt;
          if (boss.patternCd <= 0 && boss.burstLeft <= 0 && boss.laserPhase === 0) {
            const pIdx = boss.patternIdx++ % 4;
            if (pIdx === 0) {
              // Pattern 1: Cluster Missile Barrage (4~6 rings!)
              const cnt = enraged ? 6 : 4;
              for (let m = 0; m < cnt; m++) {
                const offA = (m / cnt) * Math.PI * 2;
                const rad = m === 0 ? 0 : (7 + Math.random() * 8);
                spawnMissileWarning(new THREE.Vector3(targetPos.x + Math.cos(offA) * rad, 0, targetPos.z + Math.sin(offA) * rad));
              }
              boss.patternCd = enraged ? 2.6 : 3.4;
            } else if (pIdx === 1) {
              // Pattern 2: Twin Minigun Strafing Run (14~18 rounds!)
              boss.burstLeft = enraged ? 18 : 13;
              boss.burstTick = 0.05;
              boss.patternCd = enraged ? 2.8 : 3.6;
            } else if (pIdx === 2) {
              // Pattern 3: Thermal Laser Sweep!
              boss.laserPhase = 1;
              boss.laserTimer = 0.95;
              boss.laserTarget.copy(targetPos);
              boss.patternCd = enraged ? 3.2 : 4.2;
            } else {
              // Pattern 4: Ground EMP Shockwave Ring (Jump over or hide behind cover!)
              spawnEmpWave(boss.pos);
              spawnMissileWarning(targetPos);
              boss.patternCd = enraged ? 2.8 : 3.6;
            }
          }
        } else if (boss.dyingTimer > 0) {
          boss.laserBeam.visible = false;
          boss.dyingTimer -= dt;
          boss.pos.y = Math.max(2, boss.pos.y - dt * 16);
          boss.root.position.copy(boss.pos);
          boss.root.rotation.z += dt * 3.2;
          boss.root.rotation.y += dt * 4.5;
          if (Math.random() < 0.25 && onExplosion) onExplosion(boss.pos.clone(), 10, false);
          if (boss.dyingTimer <= 0) boss.root.visible = false;
        }
      }

      // 2B) Step Boss Minigun Tracers & EMP Ground Shockwave Rings!
      for (let i = bossBullets.length - 1; i >= 0; i--) {
        const bb = bossBullets[i];
        bb.life -= dt;
        bb.pos.addScaledVector(bb.vel, dt);
        bb.mesh.position.copy(bb.pos);
        let dead = bb.pos.y <= 0.1 || bb.life <= 0;
        if (!dead && !isInCar && bb.pos.distanceTo(targetPos) < 1.05) {
          dead = true;
          if (onDamagePlayer) onDamagePlayer(9, tSec);
        }
        if (dead) { directorGroup.remove(bb.mesh); bossBullets.splice(i, 1); }
      }
      for (let i = empWaves.length - 1; i >= 0; i--) {
        const ew = empWaves[i];
        ew.radius += dt * 28;
        ew.mesh.scale.setScalar(ew.radius);
        ew.mesh.material.opacity = Math.max(0, (1 - ew.radius / ew.maxRadius) * 0.9);
        if (!ew.hitPlayer && !isInCar) {
          const dp = Math.hypot(targetPos.x - ew.pos.x, targetPos.z - ew.pos.z);
          if (Math.abs(dp - ew.radius) < 1.6 && targetPos.y < 2.35) {
            ew.hitPlayer = true;
            if (onDamagePlayer) onDamagePlayer(22, tSec);
          }
        }
        if (ew.radius >= ew.maxRadius) { directorGroup.remove(ew.mesh); ew.mesh.material.dispose(); empWaves.splice(i, 1); }
      }

      // 3) Update Telegraphed Boss Missile Strikes!
      for (let i = missileWarnings.length - 1; i >= 0; i--) {
        const mw = missileWarnings[i];
        mw.timer -= dt;
        const p = 1.0 - Math.max(0, mw.timer / mw.maxTimer);
        mw.ring.scale.setScalar(1.0 - p * 0.45);
        mw.ring.material.opacity = 0.4 + Math.sin(tSec * 28) * 0.45;
        if (mw.timer <= 0) {
          directorGroup.remove(mw.ring); mw.ring.material.dispose();
          if (onExplosion) onExplosion(mw.pos, 10, false);
          if (!isInCar && Math.hypot(targetPos.x - mw.pos.x, targetPos.z - mw.pos.z) < 6.2) {
            if (onDamagePlayer) onDamagePlayer(28, tSec);
          }
          missileWarnings.splice(i, 1);
        }
      }
    }

    return {
      director,
      startMatch,
      stopMatch,
      endMatch,
      registerKill,
      triggerZoneMaxBoss,
      damagePursuitCar,
      damageBoss,
      updateDirector,
      syncHud,
      getPursuitHitMeshes: () => pursuitHitMeshes,
      getBossHitMeshes: () => (boss && boss.alive ? bossHitMeshes : []),
      getRadarEntities: () => ({ pursuitCars, boss }),
      getRadarData: () => ({ pursuits: pursuitCars, boss })
    };
  }

  window.ApexDirector = {
    createCombatDirector
  };
})();
