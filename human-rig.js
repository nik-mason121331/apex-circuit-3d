/* =========================================================================
   APEX FPS — FULL ANATOMICAL MULTI-JOINT HUMAN CHARACTER RIG (PLAYER & NPCs)
   Every single joint articulated:
   Pelvis -> Spine -> Chest -> Neck -> Head
   Shoulders -> Upper Arms -> Elbows -> Forearms -> Wrists -> Hands (+ Weapon Socket)
   Hips -> Thighs -> Knees -> Shins -> Ankles -> Tactical Boots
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
    // Ripstop tactical weave + subtle camo patches
    for (let y = 0; y < H; y += 4) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, y, W, 1);
    }
    for (let x = 0; x < W; x += 4) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(x, 0, 1, H);
    }
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = accentHex; ctx.globalAlpha = 0.22;
      ctx.beginPath(); ctx.ellipse(rnd() * W, rnd() * H, 12 + rnd() * 24, 8 + rnd() * 18, rnd() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  let sharedMatCache = null;
  function getMats(isPlayer) {
    if (!sharedMatCache) {
      const pTex = makeFabricTex('#1e293b', '#0f172a', 101);
      const eTex = makeFabricTex('#3b3a34', '#262520', 202);
      sharedMatCache = {
        skin:     new THREE.MeshStandardMaterial({ color: 0xc99c7b, roughness: 0.72, metalness: 0.02 }),
        boot:     new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.78, metalness: 0.12 }),
        glove:    new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.80, metalness: 0.10 }),
        pad:      new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.55, metalness: 0.28 }),
        gun:      new THREE.MeshStandardMaterial({ color: 0x1d222b, roughness: 0.42, metalness: 0.78 }),
        pUniform: new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.85, metalness: 0.05 }),
        pVest:    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.20 }),
        pVisor:   new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2, roughness: 0.12, metalness: 0.8 }),
        eUniform: new THREE.MeshStandardMaterial({ map: eTex, roughness: 0.88, metalness: 0.04 }),
        eVest:    new THREE.MeshStandardMaterial({ color: 0x2c3228, roughness: 0.78, metalness: 0.15 }),
        eVisor:   new THREE.MeshStandardMaterial({ color: 0xff2a3c, emissive: 0xff1a2b, emissiveIntensity: 2.6, roughness: 0.15, metalness: 0.7 })
      };
    }
    return {
      uniform: isPlayer ? sharedMatCache.pUniform : sharedMatCache.eUniform,
      vest:    (isPlayer ? sharedMatCache.pVest : sharedMatCache.eVest).clone(),
      visor:   isPlayer ? sharedMatCache.pVisor : sharedMatCache.eVisor,
      skin:    sharedMatCache.skin,
      boot:    sharedMatCache.boot,
      glove:   sharedMatCache.glove,
      pad:     sharedMatCache.pad,
      gun:     sharedMatCache.gun
    };
  }

  function createHumanRig({ isPlayer = false } = {}) {
    const M = getMats(isPlayer);
    const root = new THREE.Group();

    // 1) PELVIS / HIPS (y = 0.94m standing height)
    const hips = new THREE.Group();
    hips.position.set(0, 0.94, 0);
    root.add(hips);
    const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.22), M.uniform);
    hips.add(pelvisMesh);
    // Tactical duty belt + holsters
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.055, 0.24), M.pad);
    belt.position.y = 0.04; hips.add(belt);

    // 2) SPINE -> CHEST -> NECK -> SCULPTED HEAD
    const spine = new THREE.Group();
    spine.position.set(0, 0.08, 0);
    hips.add(spine);
    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.135, 0.20, 12), M.uniform);
    abdomen.position.y = 0.10; spine.add(abdomen);

    const chest = new THREE.Group();
    chest.position.set(0, 0.20, 0);
    spine.add(chest);
    // Sculpted upper torso + tactical ballistic plate carrier + 3 mag pouches!
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.24), M.vest);
    torsoMesh.position.y = 0.17;
    chest.add(torsoMesh);
    for (let p = -1; p <= 1; p++) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.05), M.pad);
      pouch.position.set(p * 0.10, 0.10, 0.135);
      chest.add(pouch);
    }
    const backPack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 0.11), M.pad);
    backPack.position.set(0, 0.18, -0.165);
    chest.add(backPack);

    // Neck + Sculpted Head (Cranium, Jawline, Helmet, Comms Headset, Visor)
    const neck = new THREE.Group();
    neck.position.set(0, 0.36, 0);
    chest.add(neck);
    const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.09, 10), M.skin);
    neckCyl.position.y = 0.04; neck.add(neckCyl);

    const head = new THREE.Group();
    head.position.set(0, 0.10, 0);
    neck.add(head);
    const headHit = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), M.skin);
    headHit.scale.set(0.92, 1.08, 1.0); headHit.position.y = 0.09;
    head.add(headHit);
    // Lower face balaclava/jaw
    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.09, 10), M.pad);
    jaw.position.set(0, 0.04, 0.02); head.add(jaw);
    // FAST Tactical Helmet + Rail + Comms Earmuffs + Glowing Tactical Visor
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), M.pad);
    helmet.position.set(0, 0.105, -0.005); head.add(helmet);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.058, 0.09), M.visor);
    visor.position.set(0, 0.095, 0.088); head.add(visor);
    [-0.125, 0.125].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 10), M.pad);
      ear.rotation.z = Math.PI / 2; ear.position.set(ex, 0.085, 0); head.add(ear);
    });

    // 3) ARTICULATED ARMS (Shoulder -> Upper Arm -> Elbow -> Forearm -> Wrist -> Hand)
    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.235, 0.30, 0);
      chest.add(shoulder);
      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), M.uniform);
      shoulder.add(deltoid);
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.28, 10), M.uniform);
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

    // Weapon Socket attached to Right Wrist (faces +Z forward for character!)
    const weaponSocket = new THREE.Group();
    weaponSocket.position.set(-0.04, -0.04, 0.14);
    armR.wrist.add(weaponSocket);

    // Default NPC Tactical Rifle mesh (with muzzle flash!)
    let flashMesh = null;
    if (!isPlayer) {
      const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.46), M.gun);
      const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.34, 8), M.gun);
      rBarrel.rotation.x = Math.PI / 2; rBarrel.position.set(0, 0.02, 0.36);
      const rMag = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.065), M.pad);
      rMag.position.set(0, -0.10, 0.06); rMag.rotation.x = 0.18;
      flashMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffaa33, blending: THREE.AdditiveBlending }));
      flashMesh.position.set(0, 0.02, 0.56); flashMesh.visible = false;
      weaponSocket.add(rBody, rBarrel, rMag, flashMesh);
    }

    // 4) ARTICULATED LEGS (Hip -> Thigh -> Knee -> Shin/Calf -> Ankle -> Tactical Boot)
    function buildLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.105, -0.06, 0);
      hips.add(hip);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.066, 0.44, 10), M.uniform);
      thigh.position.y = -0.22; hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.44, 0);
      hip.add(knee);
      const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.10, 0.08), M.pad);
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
      weaponSocket, flashMesh,
      bodyMesh: torsoMesh,
      headMesh: headHit,
      torsoMat: M.vest
    };
  }

  // Full Procedural Multi-Joint Skeletal Animation (Stride, Knee Flex, Ankle Lift, Crouch, Aim Pitch, Recoil!)
  function animateHumanRig(rig, phase, { speed = 0, crouch = false, airborne = false, aimPitch = 0, recoil = 0 } = {}) {
    const moveBlend = Math.min(1, speed / 5.5);
    const stride = Math.sin(phase);
    const strideOpp = Math.sin(phase + Math.PI);

    // Pelvis height (crouch lowers hips + bends knees deeply; running adds natural vertical bounce!)
    const baseHipY = crouch ? 0.66 : 0.94;
    const bounce = airborne ? 0.04 : Math.abs(Math.cos(phase)) * 0.045 * moveBlend;
    rig.hips.position.y = baseHipY + bounce;

    // Spine & Chest counter-rotation + crouch forward lean
    rig.spine.rotation.x = (crouch ? 0.28 : 0.08 * moveBlend);
    rig.spine.rotation.y = Math.cos(phase) * 0.09 * moveBlend;
    rig.chest.rotation.x = Math.max(-0.55, Math.min(0.55, -aimPitch * 0.45 - recoil * 0.9));
    rig.head.rotation.x  = Math.max(-0.55, Math.min(0.55, -aimPitch * 0.55));

    // Legs: Hip swing + realistic asymmetric Knee Bend + Ankle Toe-Off!
    if (airborne) {
      rig.legL.hip.rotation.x = -0.55; rig.legL.knee.rotation.x = 0.95; rig.legL.ankle.rotation.x = -0.25;
      rig.legR.hip.rotation.x =  0.25; rig.legR.knee.rotation.x = 0.55; rig.legR.ankle.rotation.x = -0.20;
    } else if (crouch) {
      rig.legL.hip.rotation.x = -0.95 + stride * 0.35 * moveBlend;
      rig.legL.knee.rotation.x = 1.45 - stride * 0.25 * moveBlend;
      rig.legL.ankle.rotation.x = -0.45;
      rig.legR.hip.rotation.x = -0.95 + strideOpp * 0.35 * moveBlend;
      rig.legR.knee.rotation.x = 1.45 - strideOpp * 0.25 * moveBlend;
      rig.legR.ankle.rotation.x = -0.45;
    } else {
      const hipSwing = 0.72 * moveBlend;
      rig.legL.hip.rotation.x = stride * hipSwing;
      rig.legL.knee.rotation.x = Math.max(0.06, (stride < 0 ? -stride * 1.15 : stride * 0.22) * moveBlend);
      rig.legL.ankle.rotation.x = -stride * 0.28 * moveBlend;

      rig.legR.hip.rotation.x = strideOpp * hipSwing;
      rig.legR.knee.rotation.x = Math.max(0.06, (strideOpp < 0 ? -strideOpp * 1.15 : strideOpp * 0.22) * moveBlend);
      rig.legR.ankle.rotation.x = -strideOpp * 0.28 * moveBlend;
    }

    // Two-Handed Tactical Rifle Aiming Posture (Shoulders + Bent Elbows + Recoil Kick!)
    const rec = recoil * 1.4;
    rig.armR.shoulder.rotation.set(-1.28 - aimPitch * 0.35 - rec, -0.18, 0.08);
    rig.armR.elbow.rotation.set(-0.55, 0.15, 0);
    rig.armR.wrist.rotation.set(0.55, 0, 0);

    rig.armL.shoulder.rotation.set(-1.18 - aimPitch * 0.35 - rec * 0.8, 0.58, -0.15);
    rig.armL.elbow.rotation.set(-0.88, -0.22, 0);
    rig.armL.wrist.rotation.set(0.35, 0, 0);
  }

  window.ApexHumanRig = {
    createHumanRig,
    animateHumanRig
  };
})();
