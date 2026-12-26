/* =========================================================================
   APEX STRIKE 3D — ANATOMICAL MULTI-JOINT HUMAN RIG WITH REALISTIC FACE
   & 8 FULL-BODY COMBAT POSES (IDLE / WALK / RUN / AIM / SLIDE / CROUCH / JUMP / RELOAD)
   Supports 6 Roles: player, rival, assault, rusher, sniper, heavy
   ========================================================================= */
(() => {
  'use strict';

  function makeFabricTex(baseHex, accentHex, seed = 11) {
    const W = 256, H = 256;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, W, H);
    let s = seed >>> 0;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let y = 0; y < H; y += 4) { ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, y, W, 1); }
    for (let x = 0; x < W; x += 4) { ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(x, 0, 1, H); }
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = accentHex; ctx.globalAlpha = 0.24;
      ctx.beginPath(); ctx.ellipse(rnd() * W, rnd() * H, 12 + rnd() * 24, 8 + rnd() * 18, rnd() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  let sharedMatCache = null;
  function getMats(role) {
    if (!sharedMatCache) {
      const pTex = makeFabricTex('#1e293b', '#0f172a', 101);
      const rTex = makeFabricTex('#3b1822', '#1e0d12', 155);
      const eTex = makeFabricTex('#3b3a34', '#262520', 202);
      const sTex = makeFabricTex('#27332b', '#171f1a', 303);
      const hTex = makeFabricTex('#2a2d35', '#17191f', 404);
      sharedMatCache = {
        skin:      new THREE.MeshStandardMaterial({ color: 0xd6a684, roughness: 0.68, metalness: 0.02 }),
        skinDark:  new THREE.MeshStandardMaterial({ color: 0xb98563, roughness: 0.72, metalness: 0.02 }),
        lips:      new THREE.MeshStandardMaterial({ color: 0xa86458, roughness: 0.65, metalness: 0.02 }),
        eyeWhite:  new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.0 }),
        eyeIris:   new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.1 }),
        hair:      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.88, metalness: 0.02 }),
        boot:      new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.78, metalness: 0.12 }),
        glove:     new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.80, metalness: 0.10 }),
        pad:       new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.55, metalness: 0.28 }),
        gun:       new THREE.MeshStandardMaterial({ color: 0x1d222b, roughness: 0.42, metalness: 0.78 }),
        goggleRim: new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.45, metalness: 0.4 }),
        goggleLns: new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.85, transparent: true, opacity: 0.62 }),
        redBand:   new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.82, metalness: 0.04 }),
        goldArmor: new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.36, metalness: 0.75 }),
        laserRed:  new THREE.MeshBasicMaterial({ color: 0xff1e2d, transparent: true, opacity: 0.85 }),
        pUniform:  new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.85, metalness: 0.05 }),
        rUniform:  new THREE.MeshStandardMaterial({ map: rTex, roughness: 0.85, metalness: 0.05 }),
        eUniform:  new THREE.MeshStandardMaterial({ map: eTex, roughness: 0.88, metalness: 0.04 }),
        sUniform:  new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.88, metalness: 0.04 }),
        hUniform:  new THREE.MeshStandardMaterial({ map: hTex, roughness: 0.78, metalness: 0.18 }),
        pVest:     new THREE.MeshStandardMaterial({ color: 0x132036, roughness: 0.72, metalness: 0.20 }),
        rVest:     new THREE.MeshStandardMaterial({ color: 0x5c1824, roughness: 0.72, metalness: 0.20 }),
        eVest:     new THREE.MeshStandardMaterial({ color: 0x2f362b, roughness: 0.78, metalness: 0.15 }),
        hVest:     new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.55, metalness: 0.55 })
      };
    }
    const uniformMap = {
      player: sharedMatCache.pUniform,
      rival:  sharedMatCache.rUniform,
      sniper: sharedMatCache.sUniform,
      heavy:  sharedMatCache.hUniform
    };
    const vestMap = {
      player: sharedMatCache.pVest,
      rival:  sharedMatCache.rVest,
      heavy:  sharedMatCache.hVest
    };
    return {
      ...sharedMatCache,
      uniform: uniformMap[role] || sharedMatCache.eUniform,
      vest:    (vestMap[role] || sharedMatCache.eVest).clone()
    };
  }

  function createHumanRig({ isPlayer = false, role = null } = {}) {
    const finalRole = role || (isPlayer ? 'player' : 'assault');
    const M = getMats(finalRole);
    const root = new THREE.Group();
    const isHeavy = finalRole === 'heavy';
    const bodyScale = isHeavy ? 1.15 : 1.0;

    // 1) PELVIS / HIPS (y = 0.94m standing height)
    const hips = new THREE.Group();
    hips.position.set(0, 0.94, 0);
    root.add(hips);
    const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32 * bodyScale, 0.16, 0.22 * bodyScale), M.uniform);
    hips.add(pelvisMesh);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.35 * bodyScale, 0.055, 0.24 * bodyScale), M.pad);
    belt.position.y = 0.04; hips.add(belt);

    // 2) SPINE -> CHEST -> NECK -> SCULPTED REAL HUMAN HEAD WITH FACE!
    const spine = new THREE.Group();
    spine.position.set(0, 0.08, 0);
    hips.add(spine);
    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.145 * bodyScale, 0.135 * bodyScale, 0.20, 12), M.uniform);
    abdomen.position.y = 0.10; spine.add(abdomen);

    const chest = new THREE.Group();
    chest.position.set(0, 0.20, 0);
    spine.add(chest);
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38 * bodyScale, 0.34, 0.24 * bodyScale), M.vest);
    torsoMesh.position.y = 0.17;
    chest.add(torsoMesh);
    // Tactical Mag Pouches / Heavy Gold Ballistic Plates
    for (let p = -1; p <= 1; p++) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.05), isHeavy ? M.goldArmor : M.pad);
      pouch.position.set(p * 0.10 * bodyScale, 0.11, 0.135 * bodyScale);
      chest.add(pouch);
    }
    const backPack = new THREE.Mesh(new THREE.BoxGeometry(0.28 * bodyScale, 0.30, 0.11), M.pad);
    backPack.position.set(0, 0.18, -0.165 * bodyScale);
    chest.add(backPack);

    // Neck + Sculpted Human Head with Full Facial Features (Eyes, Eyebrows, Nose, Mouth, Ears, Jaw, Hair/Helmet!)
    const neck = new THREE.Group();
    neck.position.set(0, 0.36, 0);
    chest.add(neck);
    const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.095, 12), M.skin);
    neckCyl.position.y = 0.045; neck.add(neckCyl);

    const head = new THREE.Group();
    head.position.set(0, 0.10, 0);
    neck.add(head);
    // Anatomical Cranium & Sculpted Lower Jaw/Chin
    const headHit = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 14), M.skin);
    headHit.scale.set(0.90, 1.06, 0.98); headHit.position.y = 0.10;
    head.add(headHit);
    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.058, 0.082, 12), M.skin);
    jaw.scale.set(0.94, 1.0, 0.92); jaw.position.set(0, 0.040, 0.020);
    head.add(jaw);

    // Sculpted Ears (Left & Right)
    [-0.104, 0.104].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), M.skinDark);
      ear.scale.set(0.45, 1.1, 0.72); ear.position.set(ex, 0.092, -0.005);
      head.add(ear);
    });

    // Sculpted Nose (Bridge + Tip)
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.042, 8), M.skinDark);
    nose.rotation.x = Math.PI * 0.42; nose.position.set(0, 0.085, 0.118);
    head.add(nose);

    // Realistic Eyes (White Sclera + Dark Iris + Expressive Eyebrows!)
    [-0.038, 0.038].forEach(ex => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), M.eyeWhite);
      sclera.scale.set(1.15, 0.72, 0.65); sclera.position.set(ex, 0.110, 0.101);
      head.add(sclera);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8), M.eyeIris);
      iris.position.set(ex, 0.110, 0.110);
      head.add(iris);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.007, 0.012), M.hair);
      brow.position.set(ex, 0.130, 0.104);
      brow.rotation.z = ex < 0 ? -0.10 : 0.10; // Focused combat brow!
      head.add(brow);
    });

    // Sculpted Mouth / Lips
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.009, 0.012), M.lips);
    mouth.position.set(0, 0.050, 0.102);
    head.add(mouth);

    // Role-Specific Open-Face Headgear (Face Always Clearly Visible!)
    if (finalRole === 'rusher') {
      // Tactical Hair + Crimson Combat Bandana!
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), M.hair);
      hair.position.set(0, 0.112, -0.006); head.add(hair);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.114, 0.036, 16), M.redBand);
      band.position.set(0, 0.145, 0.002); head.add(band);
    } else if (finalRole === 'heavy') {
      // Heavy Gold-Trimmed Ballistic Helmet (Open Face!)
      const hlm = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), M.goldArmor);
      hlm.position.set(0, 0.116, -0.006); head.add(hlm);
    } else {
      // Hair under Open-Face FAST Tactical Helmet + Forehead Goggles!
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.121, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), M.hair);
      hair.position.set(0, 0.108, -0.005); head.add(hair);
      const hlm = new THREE.Mesh(new THREE.SphereGeometry(0.130, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), finalRole === 'rival' ? M.redBand : M.pad);
      hlm.position.set(0, 0.118, -0.008); head.add(hlm);
      const gogFrame = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.044, 0.042), M.goggleRim);
      gogFrame.position.set(0, 0.156, 0.098); head.add(gogFrame);
      const gogLens = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.032, 0.046), M.goggleLns);
      gogLens.position.set(0, 0.156, 0.099); head.add(gogLens);
    }

    // 3) ARTICULATED ARMS (Shoulder -> Upper Arm -> Elbow -> Forearm -> Wrist -> Hand)
    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.235 * bodyScale, 0.30, 0);
      chest.add(shoulder);
      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.072 * bodyScale, 10, 8), isHeavy ? M.goldArmor : M.uniform);
      shoulder.add(deltoid);
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * bodyScale, 0.048 * bodyScale, 0.28, 10), M.uniform);
      upperArm.position.y = -0.14; shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);
      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.050, 8, 8), M.pad);
      elbow.add(elbowCap);
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 0.26, 10), M.uniform);
      forearm.position.y = -0.13; elbow.add(forearm);

      const wrist = new THREE.Group();
      wrist.position.set(0, -0.26, 0);
      elbow.add(wrist);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.075), M.glove);
      hand.position.y = -0.04; wrist.add(hand);
      return { shoulder, elbow, wrist, hand };
    }
    const armL = buildArm(-1);
    const armR = buildArm(1);

    // Weapon Socket attached to Right Wrist (+Z forward!)
    const weaponSocket = new THREE.Group();
    weaponSocket.position.set(-0.04, -0.04, 0.14);
    armR.wrist.add(weaponSocket);

    // Default NPC Weapon Mesh + Sniper Red Laser Sight!
    let flashMesh = null;
    let laserBeam = null;
    if (finalRole !== 'player' && finalRole !== 'rival') {
      const barrelLen = finalRole === 'sniper' ? 0.62 : (finalRole === 'rusher' ? 0.28 : 0.36);
      const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.46), M.gun);
      const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, barrelLen, 8), M.gun);
      rBarrel.rotation.x = Math.PI / 2; rBarrel.position.set(0, 0.02, 0.20 + barrelLen * 0.5);
      const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.065), M.pad);
      rMag.position.set(0, -0.10, 0.06); rMag.rotation.x = 0.18;
      flashMesh = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffaa33, blending: THREE.AdditiveBlending }));
      flashMesh.position.set(0, 0.02, 0.24 + barrelLen); flashMesh.visible = false;
      weaponSocket.add(rBody, rBarrel, rMag, flashMesh);

      if (finalRole === 'sniper') {
        const lGeo = new THREE.CylinderGeometry(0.008, 0.008, 55, 6);
        lGeo.rotateX(Math.PI / 2);
        lGeo.translate(0, 0, 27.5);
        laserBeam = new THREE.Mesh(lGeo, M.laserRed);
        laserBeam.position.set(0, 0.03, 0.52);
        laserBeam.visible = false;
        weaponSocket.add(laserBeam);
      }
    }

    // 4) ARTICULATED LEGS (Hip -> Thigh -> Knee -> Shin/Calf -> Ankle -> Tactical Boot)
    function buildLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.105 * bodyScale, -0.06, 0);
      hips.add(hip);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082 * bodyScale, 0.066 * bodyScale, 0.44, 10), M.uniform);
      thigh.position.y = -0.22; hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.44, 0);
      hip.add(knee);
      const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.10, 0.08), isHeavy ? M.goldArmor : M.pad);
      kneePad.position.set(0, 0, 0.035); knee.add(kneePad);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.42, 10), M.uniform);
      shin.position.y = -0.21; knee.add(shin);

      const ankle = new THREE.Group();
      ankle.position.set(0, -0.42, 0);
      knee.add(ankle);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.24), M.boot);
      boot.position.set(0, -0.035, 0.055); ankle.add(boot);
      return { hip, knee, ankle };
    }
    const legL = buildLeg(-1);
    const legR = buildLeg(1);

    return {
      root, hips, spine, chest, neck, head,
      armL, armR, legL, legR,
      weaponSocket, flashMesh, laserBeam,
      bodyMesh: torsoMesh,
      headMesh: headHit,
      torsoMat: M.vest,
      role: finalRole
    };
  }

  // FULL 8-POSE PROCEDURAL SKELETAL ANIMATION ENGINE
  // Poses: 'idle' | 'walk' | 'run' | 'aim' | 'slide' | 'crouch' | 'airborne' | 'reload'
  function animateHumanRig(rig, phase, opts = {}) {
    const {
      speed = 0, crouch = false, slide = false, airborne = false,
      aim = false, reload = false, aimPitch = 0, recoil = 0
    } = opts;

    const pose = opts.pose || (
      slide ? 'slide' :
      airborne ? 'airborne' :
      crouch ? 'crouch' :
      (speed > 10.5 ? 'run' : (speed > 0.35 ? 'walk' : (aim ? 'aim' : 'idle')))
    );

    const stride = Math.sin(phase);
    const strideOpp = Math.sin(phase + Math.PI);
    const rec = recoil * 1.45;

    // Reset lateral twists cleanly
    rig.hips.rotation.set(0, 0, 0);
    rig.spine.rotation.set(0, 0, 0);
    rig.chest.rotation.set(0, 0, 0);
    rig.head.rotation.set(0, 0, 0);

    if (pose === 'slide') {
      // DYNAMIC ACTION-MOVIE TACTICAL POWER SLIDE!
      rig.hips.position.y = 0.28;
      rig.hips.rotation.x = -0.82; // Lean sharply back!
      rig.spine.rotation.x = 0.22;
      rig.chest.rotation.x = 0.45 - aimPitch * 0.4;
      rig.head.rotation.x = 0.35 - aimPitch * 0.45;
      // Right leg extended straight forward, left leg tucked neatly underneath!
      rig.legR.hip.rotation.set(-0.55, 0, 0.08);
      rig.legR.knee.rotation.set(0.14, 0, 0);
      rig.legR.ankle.rotation.set(-0.45, 0, 0);
      rig.legL.hip.rotation.set(-0.10, 0, -0.22);
      rig.legL.knee.rotation.set(2.15, 0, 0);
      rig.legL.ankle.rotation.set(-0.30, 0, 0);
    } else if (pose === 'airborne') {
      rig.hips.position.y = 0.98;
      rig.spine.rotation.x = 0.14;
      rig.chest.rotation.x = -aimPitch * 0.45 - rec * 0.6;
      rig.head.rotation.x = -aimPitch * 0.55;
      rig.legL.hip.rotation.set(-0.62, 0, 0); rig.legL.knee.rotation.set(1.08, 0, 0); rig.legL.ankle.rotation.set(-0.28, 0, 0);
      rig.legR.hip.rotation.set( 0.28, 0, 0); rig.legR.knee.rotation.set(0.62, 0, 0); rig.legR.ankle.rotation.set(-0.20, 0, 0);
    } else if (pose === 'crouch') {
      const mv = Math.min(1, speed / 4.5);
      rig.hips.position.y = 0.60 + Math.abs(Math.cos(phase)) * 0.025 * mv;
      rig.spine.rotation.x = 0.34;
      rig.chest.rotation.x = -0.10 - aimPitch * 0.45 - rec * 0.7;
      rig.head.rotation.x = -0.18 - aimPitch * 0.55;
      rig.legL.hip.rotation.set(-1.05 + stride * 0.35 * mv, 0, 0);
      rig.legL.knee.rotation.set(1.58 - stride * 0.22 * mv, 0, 0);
      rig.legL.ankle.rotation.set(-0.48, 0, 0);
      rig.legR.hip.rotation.set(-1.05 + strideOpp * 0.35 * mv, 0, 0);
      rig.legR.knee.rotation.set(1.58 - strideOpp * 0.22 * mv, 0, 0);
      rig.legR.ankle.rotation.set(-0.48, 0, 0);
    } else if (pose === 'run') {
      // ATHLETIC SPRINT POSE (Strong forward torso lean, high knee lift, big stride!)
      rig.hips.position.y = 0.90 + Math.abs(Math.cos(phase)) * 0.068;
      rig.spine.rotation.x = 0.32;
      rig.spine.rotation.y = Math.cos(phase) * 0.16;
      rig.chest.rotation.x = -0.12 - aimPitch * 0.35 - rec * 0.6;
      rig.head.rotation.x = -0.18 - aimPitch * 0.45;
      rig.legL.hip.rotation.set(stride * 0.96, 0, 0);
      rig.legL.knee.rotation.set(Math.max(0.08, stride < 0 ? -stride * 1.48 : stride * 0.35), 0, 0);
      rig.legL.ankle.rotation.set(-stride * 0.38, 0, 0);
      rig.legR.hip.rotation.set(strideOpp * 0.96, 0, 0);
      rig.legR.knee.rotation.set(Math.max(0.08, strideOpp < 0 ? -strideOpp * 1.48 : strideOpp * 0.35), 0, 0);
      rig.legR.ankle.rotation.set(-strideOpp * 0.38, 0, 0);
    } else if (pose === 'walk') {
      // CONTROLLED TACTICAL WALK (Upright torso, moderate stride, steady weapon!)
      const mv = Math.min(1, speed / 7.5);
      rig.hips.position.y = 0.93 + Math.abs(Math.cos(phase)) * 0.032 * mv;
      rig.spine.rotation.x = 0.10;
      rig.spine.rotation.y = Math.cos(phase) * 0.07 * mv;
      rig.chest.rotation.x = -aimPitch * 0.45 - rec * 0.7;
      rig.head.rotation.x = -aimPitch * 0.55;
      rig.legL.hip.rotation.set(stride * 0.52 * mv, 0, 0);
      rig.legL.knee.rotation.set(Math.max(0.05, (stride < 0 ? -stride * 0.85 : stride * 0.16) * mv), 0, 0);
      rig.legL.ankle.rotation.set(-stride * 0.20 * mv, 0, 0);
      rig.legR.hip.rotation.set(strideOpp * 0.52 * mv, 0, 0);
      rig.legR.knee.rotation.set(Math.max(0.05, (strideOpp < 0 ? -strideOpp * 0.85 : strideOpp * 0.16) * mv), 0, 0);
      rig.legR.ankle.rotation.set(-strideOpp * 0.20 * mv, 0, 0);
    } else if (pose === 'aim') {
      // BRACED ADS SHOOTING STANCE (Planted wide feet, tight shoulder pocket, cheek-weld head tilt!)
      rig.hips.position.y = 0.90;
      rig.hips.rotation.y = -0.22;
      rig.spine.rotation.x = 0.14;
      rig.spine.rotation.y = 0.22;
      rig.chest.rotation.x = -aimPitch * 0.45 - rec * 0.9;
      rig.head.rotation.set(-aimPitch * 0.52, -0.06, -0.14); // Cheek weld onto rifle stock!
      rig.legL.hip.rotation.set(-0.24, 0.12, -0.06); rig.legL.knee.rotation.set(0.32, 0, 0); rig.legL.ankle.rotation.set(-0.08, 0, 0);
      rig.legR.hip.rotation.set( 0.18, -0.15, 0.06); rig.legR.knee.rotation.set(0.24, 0, 0); rig.legR.ankle.rotation.set(-0.10, 0, 0);
    } else {
      // IDLE ALERT BREATHING STANCE
      const breath = Math.sin(phase * 1.4) * 0.014;
      rig.hips.position.y = 0.94 + breath * 0.4;
      rig.spine.rotation.x = 0.05 + breath;
      rig.chest.rotation.x = -aimPitch * 0.42 - rec * 0.7;
      rig.head.rotation.x = -aimPitch * 0.50;
      rig.legL.hip.rotation.set(-0.08, 0, -0.05); rig.legL.knee.rotation.set(0.12, 0, 0); rig.legL.ankle.rotation.set(-0.04, 0, 0);
      rig.legR.hip.rotation.set( 0.08, 0,  0.05); rig.legR.knee.rotation.set(0.10, 0, 0); rig.legR.ankle.rotation.set(-0.04, 0, 0);
    }

    // Arms & Two-Handed Rifle Posture (Adapts cleanly for Aim, Run, Slide & Reload!)
    if (reload) {
      const rp = Math.sin(phase * 3.5);
      rig.armR.shoulder.rotation.set(-1.15 - aimPitch * 0.2, -0.25, 0.28);
      rig.armR.elbow.rotation.set(-0.72, 0.15, 0);
      rig.armR.wrist.rotation.set(0.45, 0, -0.35);
      // Left arm reaches down to vest mag pouch & slams mag up into weapon!
      rig.armL.shoulder.rotation.set(-0.55 - rp * 0.65, 0.65, -0.18);
      rig.armL.elbow.rotation.set(-1.15 - rp * 0.45, -0.25, 0);
      rig.armL.wrist.rotation.set(0.35, 0, 0);
    } else if (aim || pose === 'aim') {
      // Tight Tucked ADS Shoulder-Pocket Rifle Hold!
      rig.armR.shoulder.rotation.set(-1.46 - aimPitch * 0.35 - rec, -0.26, 0.14);
      rig.armR.elbow.rotation.set(-0.74, 0.18, 0);
      rig.armR.wrist.rotation.set(0.68, 0, 0);
      rig.armL.shoulder.rotation.set(-1.38 - aimPitch * 0.35 - rec * 0.8, 0.64, -0.18);
      rig.armL.elbow.rotation.set(-0.98, -0.24, 0);
      rig.armL.wrist.rotation.set(0.42, 0, 0);
    } else if (pose === 'run') {
      // High-Ready Tactical Sprint Carry!
      const sw = Math.sin(phase) * 0.18;
      rig.armR.shoulder.rotation.set(-0.92 + sw, -0.42, 0.12);
      rig.armR.elbow.rotation.set(-1.05, 0.25, 0);
      rig.armR.wrist.rotation.set(0.45, 0, 0);
      rig.armL.shoulder.rotation.set(-0.88 - sw, 0.72, -0.12);
      rig.armL.elbow.rotation.set(-1.12, -0.25, 0);
      rig.armL.wrist.rotation.set(0.35, 0, 0);
    } else {
      // Standard Combat Ready Hold (Walk / Idle / Crouch / Slide)
      rig.armR.shoulder.rotation.set(-1.26 - aimPitch * 0.35 - rec, -0.18, 0.08);
      rig.armR.elbow.rotation.set(-0.58, 0.15, 0);
      rig.armR.wrist.rotation.set(0.55, 0, 0);
      rig.armL.shoulder.rotation.set(-1.18 - aimPitch * 0.35 - rec * 0.8, 0.58, -0.15);
      rig.armL.elbow.rotation.set(-0.88, -0.22, 0);
      rig.armL.wrist.rotation.set(0.35, 0, 0);
    }
  }

  window.ApexHumanRig = {
    createHumanRig,
    animateHumanRig
  };
})();
