/* =========================================================================
   APEX CIRCUIT 3D — PHOTOREALISTIC SCULPTED 3D VEHICLES & LUXURY SHOWROOM
   Parametric Multi-Section Compound-Curvature Bodywork + PBR Metallic Flake
   ========================================================================= */
(() => {
  'use strict';

  // Helper: add mesh with shadow defaults
  function addM(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], cast = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.scale.set(scale[0], scale[1], scale[2]);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /* =========================================================================
     1. PARAMETRIC MULTI-SECTION COMPOUND-CURVATURE LOFTED BODY ENGINE
     Each station: { z, yBot, yMid, yTop, wBot, wMid, wTop, crown, bevel }
     Creates smooth automotive compound curves (nose taper, coke-bottle waist,
     rear haunches, hood crowning, tumblehome doors) instead of flat boxes!
     ========================================================================= */
  function buildSculptedHull(stations, radialDetail = 1) {
    // 12-point symmetric cross-section around perimeter (from bottom-center CCW)
    function sampleCrossSection(s) {
      const wB = s.wBot;
      const wM = s.wMid;
      const wT = s.wTop;
      const yB = s.yBot;
      const yM = s.yMid;
      const yT = s.yTop;
      const cr = s.crown !== undefined ? s.crown : 0.045;
      const sh = s.shoulder !== undefined ? s.shoulder : 0.72; // height blend of upper shoulder
      const ySh = yM + (yT - yM) * sh;
      const wSh = wM * 0.88 + wT * 0.12;
      const yLow = yB + (yM - yB) * 0.34;
      const wLow = wB * 0.35 + wM * 0.65;
      const spineDip = s.spineDip || 0;

      // Right side bottom -> top -> center -> left side top -> bottom (14 ring pts)
      return [
        [0,             yB],
        [wB * 0.72,     yB],
        [wB,            yB + (yM - yB) * 0.12],
        [wLow,          yLow],
        [wM,            yM],
        [wSh,           ySh],
        [wT,            yT],
        [wT * 0.48,     yT + cr * 0.82],
        [0,             yT + cr - spineDip],
        [-wT * 0.48,    yT + cr * 0.82],
        [-wT,           yT],
        [-wSh,          ySh],
        [-wM,           yM],
        [-wLow,         yLow],
        [-wB,           yB + (yM - yB) * 0.12],
        [-wB * 0.72,    yB]
      ];
    }

    // Subdivide stations smoothly with Catmull-Rom interpolation if radialDetail > 0
    const dense = [];
    if (radialDetail > 0 && stations.length >= 3) {
      for (let i = 0; i < stations.length - 1; i++) {
        const p0 = stations[Math.max(0, i - 1)];
        const p1 = stations[i];
        const p2 = stations[i + 1];
        const p3 = stations[Math.min(stations.length - 1, i + 2)];
        const steps = (i === 0 || i === stations.length - 2) ? 2 : 2;
        for (let k = 0; k < steps; k++) {
          const t = k / steps;
          const t2 = t * t, t3 = t2 * t;
          const crInterp = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
          const lerp = (a, b) => a + (b - a) * t;
          dense.push({
            z: lerp(p1.z, p2.z),
            yBot: Math.max(0.05, crInterp(p0.yBot, p1.yBot, p2.yBot, p3.yBot)),
            yMid: crInterp(p0.yMid, p1.yMid, p2.yMid, p3.yMid),
            yTop: crInterp(p0.yTop, p1.yTop, p2.yTop, p3.yTop),
            wBot: Math.max(0.02, crInterp(p0.wBot, p1.wBot, p2.wBot, p3.wBot)),
            wMid: Math.max(0.02, crInterp(p0.wMid, p1.wMid, p2.wMid, p3.wMid)),
            wTop: Math.max(0.01, crInterp(p0.wTop, p1.wTop, p2.wTop, p3.wTop)),
            crown: lerp(p1.crown ?? 0.04, p2.crown ?? 0.04),
            shoulder: lerp(p1.shoulder ?? 0.72, p2.shoulder ?? 0.72),
            spineDip: lerp(p1.spineDip ?? 0, p2.spineDip ?? 0)
          });
        }
      }
      dense.push(stations[stations.length - 1]);
    } else {
      stations.forEach(s => dense.push(s));
    }

    const rings = dense.map(s => ({ z: s.z, pts: sampleCrossSection(s) }));
    const ringLen = rings[0].pts.length;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      let perim = 0;
      for (let i = 0; i <= ringLen; i++) {
        const p = ring.pts[i % ringLen];
        if (i > 0) {
          const prev = ring.pts[(i - 1) % ringLen];
          perim += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
        }
        positions.push(p[0], p[1], ring.z);
        uvs.push(ring.z * 0.45, perim * 0.45);
      }
    }

    const stride = ringLen + 1;
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < ringLen; i++) {
        const a = r * stride + i;
        const b = a + 1;
        const c = (r + 1) * stride + i;
        const d = c + 1;
        // Outward winding assuming stations go rear (-Z) to front (+Z)
        indices.push(a, b, c, b, d, c);
      }
    }

    // Rear & Front End-Caps
    const rearCenterIdx = positions.length / 3;
    const r0 = rings[0];
    const r0Cy = (r0.pts[0][1] + r0.pts[8][1]) * 0.5;
    positions.push(0, r0Cy, r0.z);
    uvs.push(0.5, 0.5);
    for (let i = 0; i < ringLen; i++) {
      indices.push(rearCenterIdx, (i + 1) % ringLen, i);
    }

    const frontCenterIdx = positions.length / 3;
    const rN = rings[rings.length - 1];
    const rNCy = (rN.pts[0][1] + rN.pts[8][1]) * 0.5;
    const baseN = (rings.length - 1) * stride;
    positions.push(0, rNCy, rN.z);
    uvs.push(0.5, 0.5);
    for (let i = 0; i < ringLen; i++) {
      indices.push(frontCenterIdx, baseN + i, baseN + i + 1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // Sculpted 3D Wheel-Arch Fender Flare + Recessed Black Inner Wheel Well
  const _wheelWellMat = new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.96, metalness: 0.05, side: THREE.DoubleSide });
  function addWheelArchAndWell(parent, paintMat, darkMat, { x, y, z, radius, width = 0.24, flare = 0.13, archThick = 0.08 }) {
    const s = x >= 0 ? 1 : -1;
    const rIn = radius + 0.055;
    // Curved arch lip hugging the tire upper 185 degrees
    const archGeo = new THREE.TorusGeometry(rIn + archThick * 0.45, archThick * 0.55, 10, 22, Math.PI * 1.06);
    archGeo.rotateY(Math.PI / 2);
    archGeo.rotateX(-0.03 * Math.PI);
    const archMesh = addM(parent, archGeo, paintMat, [x + s * (flare * 0.35), y, z], [0, 0, 0], [1.45, 1.0, 1.04], true);
    // Dark inner fender well shroud wrapping the TOP (+Y) of the tire (DoubleSide so inside is pitch-black!)
    const wellGeo = new THREE.CylinderGeometry(rIn + 0.02, rIn + 0.02, width + 0.16, 18, 1, true, -Math.PI * 0.55, Math.PI * 1.1);
    wellGeo.rotateZ(Math.PI / 2);
    wellGeo.rotateX(-Math.PI / 2);
    addM(parent, wellGeo, _wheelWellMat, [x - s * 0.06, y, z], [0, 0, 0], [1, 1, 1], false);
    return archMesh;
  }

  // Sculpted Curved Glass Greenhouse Canopy + A/B/C Pillars + Windshield Wipers
  function addSculptedGreenhouse(parent, glassMat, pillarMat, stations, { wipers = true, zWiper = 0.85, yWiper = 0.72 } = {}) {
    const geo = buildSculptedHull(stations, 1);
    const glass = addM(parent, geo, glassMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);

    // Sculpted A-pillars & C-pillars hugging the greenhouse edges
    if (stations.length >= 4) {
      const sFront = stations[stations.length - 1];
      const sRoofF = stations[stations.length - 2];
      const sRoofR = stations[1];
      const sRear  = stations[0];
      [-1, 1].forEach(side => {
        // A-pillar tube
        const aCurve = new THREE.LineCurve3(
          new THREE.Vector3(side * (sFront.wMid * 0.96), sFront.yMid + 0.02, sFront.z),
          new THREE.Vector3(side * (sRoofF.wTop * 0.98), sRoofF.yTop + 0.01, sRoofF.z)
        );
        addM(parent, new THREE.TubeGeometry(aCurve, 4, 0.026, 6, false), pillarMat);
        // C-pillar tube
        const cCurve = new THREE.LineCurve3(
          new THREE.Vector3(side * (sRoofR.wTop * 0.98), sRoofR.yTop + 0.01, sRoofR.z),
          new THREE.Vector3(side * (sRear.wMid * 0.96), sRear.yMid + 0.02, sRear.z)
        );
        addM(parent, new THREE.TubeGeometry(cCurve, 4, 0.028, 6, false), pillarMat);
      });
    }
    if (wipers) {
      [-0.18, 0.22].forEach(wx => {
        addM(parent, new THREE.BoxGeometry(0.36, 0.014, 0.024), pillarMat, [wx, yWiper, zWiper], [0.22, 0.16, -0.06], [1, 1, 1], false);
      });
    }
    return glass;
  }

  // Sculpted Cambered Airfoil Wing Blade + Swan-Neck Pylons + Endplates
  function buildAeroWing(parent, bladeMat, accentMat, { width = 1.98, chord = 0.34, height = 0.26, pylonX = 0.48, endplateH = 0.22, drsMat = null }) {
    const g = new THREE.Group();
    // True cambered NACA-style inverted race airfoil cross-section
    const foil = new THREE.Shape();
    foil.moveTo(chord * 0.5, 0.02);
    foil.quadraticCurveTo(0.0, 0.055, -chord * 0.5, 0.035);
    foil.quadraticCurveTo(-0.05, -0.025, chord * 0.5, 0.02);
    const bladeGeo = new THREE.ExtrudeGeometry(foil, { depth: width, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
    bladeGeo.translate(0, 0, -width / 2);
    bladeGeo.rotateY(-Math.PI / 2);
    bladeGeo.computeVertexNormals();
    const mainBlade = addM(g, bladeGeo, bladeMat, [0, 0.08, 0]);

    // Swan-neck carbon pylons (curved modern GT3/hypercar style!)
    [-pylonX, pylonX].forEach(px => {
      const pCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px, -height, 0.14),
        new THREE.Vector3(px, -height * 0.35, 0.06),
        new THREE.Vector3(px, 0.14, 0.10),
        new THREE.Vector3(px, 0.11, 0.02)
      ]);
      addM(g, new THREE.TubeGeometry(pCurve, 8, 0.024, 6, false), bladeMat);
    });

    // Sculpted aerodynamic endplates
    const epShape = new THREE.Shape();
    epShape.moveTo(-chord * 0.65, -endplateH * 0.45);
    epShape.lineTo(chord * 0.68, -endplateH * 0.28);
    epShape.lineTo(chord * 0.55, endplateH * 0.55);
    epShape.lineTo(-chord * 0.68, endplateH * 0.42);
    epShape.closePath();
    const epGeo = new THREE.ExtrudeGeometry(epShape, { depth: 0.024, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
    epGeo.translate(0, 0, -0.012);
    epGeo.rotateY(-Math.PI / 2);
    [-width * 0.5, width * 0.5].forEach(ex => addM(g, epGeo, accentMat, [ex, 0.08, 0]));

    let drsFlap = null;
    if (drsMat) {
      drsFlap = addM(g, new THREE.BoxGeometry(width - 0.06, 0.026, chord * 0.46), drsMat, [0, 0.14, -chord * 0.42], [0.16, 0, 0]);
    }
    parent.add(g);
    return { group: g, mainBlade, drsFlap };
  }

  // Recessed 3D Projector Headlight Housing + Clear Cover + DRL Blade
  function addProjectorHeadlight(parent, darkMat, lensMat, drlMat, glassMat, side, pos, rot = [0, 0, 0], scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.rotation.set(...rot);
    g.scale.setScalar(scale);
    const s = side;
    // Recessed dark bezel bucket
    addM(g, new THREE.BoxGeometry(0.38, 0.11, 0.18), darkMat, [0, 0, -0.03], [0, 0, 0], [1, 1, 1], false);
    // Twin circular LED projector optics inside bezel
    [-0.08, 0.07].forEach(ox => {
      const proj = new THREE.CylinderGeometry(0.036, 0.030, 0.06, 14);
      proj.rotateX(Math.PI / 2);
      addM(g, proj, lensMat, [ox, 0.0, 0.02], [0, 0, 0], [1, 1, 1], false);
    });
    // Sharp signature DRL light-guide blade
    addM(g, new THREE.BoxGeometry(0.36, 0.022, 0.04), drlMat, [0, -0.036, 0.045], [0, -s * 0.06, s * 0.06], [1, 1, 1], false);
    addM(g, new THREE.BoxGeometry(0.16, 0.020, 0.04), drlMat, [s * 0.12, 0.025, 0.04], [0, 0, s * 0.42], [1, 1, 1], false);
    // Clear glossy outer lens cover
    addM(g, new THREE.BoxGeometry(0.40, 0.12, 0.03), glassMat, [0, 0, 0.06], [0, 0, 0], [1, 1, 1], false);
    parent.add(g);
    return g;
  }

  // Heat-Blued Multi-Walled Titanium Exhaust Tip
  function addExhaustTip(parent, outerMat, blueMat, boreMat, pos, rot = [0, 0, 0], radius = 0.062, len = 0.24) {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.rotation.set(...rot);
    const outer = new THREE.CylinderGeometry(radius, radius * 1.08, len, 16, 1, true);
    outer.rotateX(Math.PI / 2);
    addM(g, outer, outerMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    // Heat-blued anodized lip ring at outlet
    const lip = new THREE.TorusGeometry(radius * 0.94, radius * 0.14, 8, 16);
    addM(g, lip, blueMat, [0, 0, -len * 0.48], [0, 0, 0], [1, 1, 1], false);
    // Dark recessed exhaust bore
    const bore = new THREE.CylinderGeometry(radius * 0.80, radius * 0.80, 0.04, 14);
    bore.rotateX(Math.PI / 2);
    addM(g, bore, boreMat, [0, 0, -len * 0.36], [0, 0, 0], [1, 1, 1], false);
    parent.add(g);
    return g;
  }

  // Underbody Contact AO Shadow + Recessed Carbon Floorpan + Volumetric Headlight Cones
  function addCarRealismBase(apex, { width = 2.02, length = 4.65, headX = 0.72, headY = 0.52, headZ = 2.15, shadowMat, coneMat, carbonMat }) {
    // Ground-hugging soft Contact AO shadow (instant GT7/GTA6 grounded weight!)
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.38, length * 1.18), shadowMat);
    ao.rotation.x = -Math.PI / 2;
    ao.position.set(0, 0.028, 0);
    ao.renderOrder = 2;
    apex.group.add(ao);
    apex.contactShadow = ao;

    // Flat carbon aerodynamic undertray so bottom angles look authentic
    addM(apex.body, new THREE.BoxGeometry(width * 0.74, 0.04, length * 0.78), carbonMat, [0, 0.18, 0], [0, 0, 0], [1, 1, 1], false);

    // Subtle volumetric headlight beam cones visible in night & dusk races
    const beamCones = [];
    const coneGeo = new THREE.ConeGeometry(0.95, 6.2, 16, 1, true);
    coneGeo.translate(0, -3.1, 0);
    coneGeo.rotateX(-Math.PI / 2);
    [-headX, headX].forEach(hx => {
      const m = new THREE.Mesh(coneGeo, coneMat);
      m.position.set(hx, headY, headZ);
      m.rotation.x = 0.05;
      m.renderOrder = 3;
      apex.body.add(m);
      beamCones.push(m);
    });
    apex.headlightCones = beamCones;
  }

  // Sculpted Aerodynamic Side Mirrors with Stalks, Gloss Shell & Integrated Turn Signal
  function addPhotorealMirrors(apex, parent, paintMat, carbonMat, x = 0.98, y = 0.76, z = 0.58, addTurnSignalFn) {
    [-1, 1].forEach(s => {
      const stalk = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * (x - 0.12), y - 0.05, z + 0.02),
        new THREE.Vector3(s * (x - 0.02), y - 0.01, z),
        new THREE.Vector3(s * (x + 0.04), y + 0.01, z - 0.02)
      ]);
      addM(parent, new THREE.TubeGeometry(stalk, 5, 0.016, 6, false), carbonMat);
      // Aerodynamic teardrop mirror housing
      const pod = new THREE.SphereGeometry(0.068, 12, 10);
      addM(parent, pod, paintMat, [s * (x + 0.05), y + 0.015, z - 0.02], [0, s * 0.20, 0], [1.35, 0.65, 1.1]);
      if (addTurnSignalFn) {
        addTurnSignalFn(apex, parent, s > 0 ? 'left' : 'right', [s * (x + 0.06), y + 0.012, z + 0.036], [0.11, 0.014, 0.018]);
      }
    });
  }

  /* =========================================================================
     2. FORGED CONCAVE ALLOY WHEEL & MULTI-PISTON BREMBO ASSEMBLY
     ========================================================================= */
  function createPhotorealWheel(ctx, {
    radius = 0.36,
    width = 0.29,
    spokeCount = 5,
    style = 'yspoke',
    rimMat,
    caliperColor = 0xdc2626,
    accentRingColor = null,
    isLeft = true,
    springColor = 0xef4444,
    showSuspension = true,
    offroad = false
  }) {
    const { MAT, APEX_PBR } = ctx;
    const assembly = new THREE.Group();
    const pivot = new THREE.Group();
    const spinGroup = new THREE.Group();
    assembly.add(pivot);
    pivot.add(spinGroup);

    const s = isLeft ? 1 : -1;
    const rIn = radius * (offroad ? 0.56 : 0.72);
    const w2 = width * 0.5;

    // Smooth curved-shoulder high-segment LatheGeometry performance tire
    const tirePts = [
      [rIn,            -w2 * 0.86],
      [rIn + 0.025,    -w2 * 0.96],
      [radius * 0.88,  -w2 * 1.02],
      [radius * 0.965, -w2 * 0.96],
      [radius,         -w2 * 0.74],
      [radius * 1.005,  0.0],
      [radius,          w2 * 0.74],
      [radius * 0.965,  w2 * 0.96],
      [radius * 0.88,   w2 * 1.02],
      [rIn + 0.025,     w2 * 0.96],
      [rIn,             w2 * 0.86]
    ];
    const tireGeo = new THREE.LatheGeometry(tirePts.map(p => new THREE.Vector2(p[0], p[1])), 32);
    tireGeo.rotateZ(Math.PI / 2);
    addM(spinGroup, tireGeo, MAT.tire);

    // Subtle molded sidewall bead ring (realistic Michelin/Pirelli look)
    const swRing = new THREE.TorusGeometry(radius * 0.84, 0.008, 6, 32);
    swRing.rotateY(Math.PI / 2);
    addM(spinGroup, swRing, MAT.matteBlack, [s * (w2 * 0.985), 0, 0], [0, 0, 0], [1, 1, 1], false);

    if (accentRingColor) {
      const ringGeo = new THREE.TorusGeometry(radius * 0.85, 0.011, 8, 32);
      ringGeo.rotateY(Math.PI / 2);
      addM(spinGroup, ringGeo, new THREE.MeshStandardMaterial({
        color: accentRingColor, emissive: accentRingColor, emissiveIntensity: 1.4, roughness: 0.2
      }), [s * (w2 * 0.99), 0, 0], [0, 0, 0], [1, 1, 1], false);
    }

    // Off-road knobby tread blocks for Titan Mantis 6X
    if (offroad) {
      const lugGeo = new THREE.BoxGeometry(width * 0.42, 0.045, 0.09);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const sideShift = (i % 2 === 0 ? 1 : -1) * width * 0.24;
        addM(spinGroup, lugGeo, MAT.tire, [sideShift, Math.sin(a) * radius, Math.cos(a) * radius], [-a, 0, 0], [1, 1, 1], false);
      }
    }

    // Machined outer alloy rim lip + deep concave dark barrel
    const lipGeo = new THREE.TorusGeometry(rIn + 0.008, 0.024, 10, 32);
    lipGeo.rotateY(Math.PI / 2);
    addM(spinGroup, lipGeo, rimMat, [s * (w2 * 0.84), 0, 0]);

    const barrelGeo = new THREE.CylinderGeometry(rIn, rIn * 0.96, width * 0.88, 28, 1, true);
    barrelGeo.rotateZ(Math.PI / 2);
    addM(spinGroup, barrelGeo, MAT.gunmetal, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);

    // Concave forged spokes (slanted deeply inward toward hub for authentic concave stance!)
    const outerX = s * (w2 * 0.72);
    const hubX = s * (w2 * 0.34);
    const midX = (outerX + hubX) * 0.5;
    const tiltZ = -s * 0.22;

    if (style === 'turbofan') {
      const discGeo = new THREE.CylinderGeometry(rIn * 0.95, rIn * 0.95, 0.024, 28);
      discGeo.rotateZ(Math.PI / 2);
      addM(spinGroup, discGeo, rimMat, [s * (w2 * 0.64), 0, 0]);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        addM(spinGroup, new THREE.BoxGeometry(0.026, rIn * 0.62, 0.028), MAT.matteBlack,
          [s * (w2 * 0.69), Math.sin(a) * rIn * 0.56, Math.cos(a) * rIn * 0.56], [a + 0.28, 0, 0], [1, 1, 1], false);
      }
    } else {
      for (let i = 0; i < spokeCount; i++) {
        const a = (i / spokeCount) * Math.PI * 2;
        if (style === 'yspoke') {
          [-0.20, 0.20].forEach(da => {
            const p0 = new THREE.Vector3(hubX, Math.sin(a) * rIn * 0.16, Math.cos(a) * rIn * 0.16);
            const p1 = new THREE.Vector3(midX, Math.sin(a + da * 0.5) * rIn * 0.54, Math.cos(a + da * 0.5) * rIn * 0.54);
            const p2 = new THREE.Vector3(outerX, Math.sin(a + da) * rIn * 0.95, Math.cos(a + da) * rIn * 0.95);
            const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
            addM(spinGroup, new THREE.TubeGeometry(curve, 5, 0.015, 6, false), rimMat);
          });
        } else {
          // Forged split twin-spoke concave blade
          [-0.075, 0.075].forEach(da => {
            addM(spinGroup, new THREE.BoxGeometry(0.024, rIn * 0.88, 0.026), rimMat,
              [midX, Math.sin(a + da) * rIn * 0.52, Math.cos(a + da) * rIn * 0.52],
              [a + da, 0, tiltZ]);
          });
        }
      }
    }

    // Center-lock nut + 5 machined chrome lug bolts
    const hubGeo = new THREE.CylinderGeometry(radius * 0.12, radius * 0.17, 0.075, 12);
    hubGeo.rotateZ(Math.PI / 2);
    addM(spinGroup, hubGeo, MAT.chrome, [hubX + s * 0.04, 0, 0]);
    for (let b = 0; b < 5; b++) {
      const ba = (b / 5) * Math.PI * 2;
      const lug = new THREE.CylinderGeometry(0.011, 0.011, 0.03, 6);
      lug.rotateZ(Math.PI / 2);
      addM(spinGroup, lug, MAT.titanium, [hubX + s * 0.06, Math.sin(ba) * radius * 0.13, Math.cos(ba) * radius * 0.13], [0, 0, 0], [1, 1, 1], false);
    }

    // Cross-drilled Carbon-Ceramic Brake Rotor with Normal Map & Thermal Emissive Glow
    const rotorMat = new THREE.MeshStandardMaterial({
      map: APEX_PBR.rotor.map,
      normalMap: APEX_PBR.rotor.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.34,
      metalness: 0.86,
      emissive: new THREE.Color(0xff3300),
      emissiveIntensity: 0
    });
    const rotorGeo = new THREE.CylinderGeometry(rIn * 0.80, rIn * 0.80, 0.034, 24);
    rotorGeo.rotateZ(Math.PI / 2);
    addM(spinGroup, rotorGeo, rotorMat, [s * (w2 * 0.14), 0, 0], [0, 0, 0], [1, 1, 1], false);

    // Sculpted Curved 6-Piston Brembo Brake Caliper
    const calMat = new THREE.MeshPhysicalMaterial({ color: caliperColor, roughness: 0.22, metalness: 0.52, clearcoat: 1.0, clearcoatRoughness: 0.1 });
    const calArc = new THREE.TorusGeometry(rIn * 0.68, radius * 0.105, 8, 12, Math.PI * 0.42);
    calArc.rotateY(Math.PI / 2);
    calArc.rotateX(Math.PI * 0.65);
    addM(pivot, calArc, calMat, [s * (w2 * 0.18), 0, 0], [0, 0, 0], [0.85, 1.0, 1.0], false);

    // Double-Wishbone Suspension + Coilover Spring
    if (showSuspension) {
      const susp = new THREE.Group();
      pivot.add(susp);
      [-0.08, 0.11].forEach(dy => {
        [-0.14, 0.14].forEach(dz => {
          addM(susp, new THREE.BoxGeometry(0.36, 0.022, 0.026), MAT.gunmetal, [-s * 0.22, dy, dz * 0.5], [0, s * dz * 2.2, 0], [1, 1, 1], false);
        });
      });
      const shock = new THREE.Group();
      shock.position.set(-s * 0.20, 0.17, 0);
      shock.rotation.z = s * 0.34;
      susp.add(shock);
      addM(shock, new THREE.CylinderGeometry(0.020, 0.020, 0.32, 8), MAT.chrome, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
      const sprMat = new THREE.MeshStandardMaterial({ color: springColor, roughness: 0.28, metalness: 0.65 });
      for (let k = -2; k <= 2; k++) {
        addM(shock, new THREE.TorusGeometry(0.040, 0.010, 6, 12), sprMat, [0, k * 0.040, 0], [Math.PI / 2 + 0.14, 0, 0], [1, 1, 1], false);
      }
    }

    return { assembly, pivot, spinGroup, rotorMat };
  }

  /* =========================================================================
     3. PHOTOREALISTIC ILLUMINATED COCKPIT (BUCKET SEATS + ROLL CAGE + PADDLES)
     ========================================================================= */
  function createPhotorealCockpit(ctx, apex, parent, {
    y = 0.56, z = 0.0, width = 1.12, singleSeat = false, cageColor = 0x3b414d, harnessColor = 0xdc2626
  }) {
    const { MAT } = ctx;
    const g = new THREE.Group();
    g.position.set(0, y, z);
    parent.add(g);

    // Carbon tub floor & firewall
    addM(g, new THREE.BoxGeometry(width, 0.05, 1.32), MAT.carbon, [0, -0.15, 0], [0, 0, 0], [1, 1, 1], false);
    const hMat = new THREE.MeshStandardMaterial({ color: harnessColor, roughness: 0.55 });
    const seats = singleSeat ? [0] : [-width * 0.26, width * 0.26];
    seats.forEach(sx => {
      // Sculpted seat base + curved carbon side bolsters + Alcantara center pad + headrest
      addM(g, new THREE.BoxGeometry(0.36, 0.08, 0.44), MAT.alcantara, [sx, -0.07, 0.06], [0, 0, 0], [1, 1, 1], false);
      [-0.17, 0.17].forEach(bx => addM(g, new THREE.BoxGeometry(0.05, 0.20, 0.44), MAT.carbon, [sx + bx, 0.03, 0.04], [0, 0, 0], [1, 1, 1], false));
      addM(g, new THREE.BoxGeometry(0.34, 0.54, 0.08), MAT.alcantara, [sx, 0.21, -0.16], [-0.22, 0, 0], [1, 1, 1], false);
      addM(g, new THREE.BoxGeometry(0.22, 0.14, 0.09), MAT.carbon, [sx, 0.50, -0.23], [-0.12, 0, 0], [1, 1, 1], false);
      [-0.08, 0.08].forEach(hx => addM(g, new THREE.BoxGeometry(0.036, 0.44, 0.02), hMat, [sx + hx, 0.23, -0.11], [-0.22, 0, 0], [1, 1, 1], false));
    });

    // Sculpted carbon dashboard + glowing digital telemetry display + center console
    addM(g, new THREE.BoxGeometry(width * 0.94, 0.16, 0.36), MAT.carbon, [0, 0.13, 0.52], [0.06, 0, 0], [1, 1, 1], false);
    addM(g, new THREE.BoxGeometry(0.15, 0.13, 0.78), MAT.carbon, [0, -0.02, 0.14], [0, 0, 0], [1, 1, 1], false);
    const swX = singleSeat ? 0 : width * 0.26;
    addM(g, new THREE.PlaneGeometry(0.32, 0.115), MAT.hud, [swX, 0.20, 0.335], [-0.14, Math.PI, 0], [1, 1, 1], false);

    // Steering wheel with top-center marker & carbon paddle shifters
    const swGroup = new THREE.Group();
    swGroup.position.set(swX, 0.15, 0.30);
    swGroup.rotation.x = -0.35;
    g.add(swGroup);
    addM(swGroup, new THREE.TorusGeometry(0.135, 0.017, 10, 24), MAT.alcantara, [0, 0, 0], [0, 0, 0], [1.08, 0.88, 1], false);
    addM(swGroup, new THREE.BoxGeometry(0.022, 0.022, 0.024), hMat, [0, 0.118, 0], [0, 0, 0], [1, 1, 1], false);
    addM(swGroup, new THREE.BoxGeometry(0.22, 0.030, 0.020), MAT.carbon, [0, -0.01, 0], [0, 0, 0], [1, 1, 1], false);
    addM(swGroup, new THREE.BoxGeometry(0.032, 0.10, 0.020), MAT.carbon, [0, -0.055, 0], [0, 0, 0], [1, 1, 1], false);
    // Paddle shifters
    [-0.10, 0.10].forEach(px => addM(swGroup, new THREE.BoxGeometry(0.028, 0.075, 0.008), MAT.titanium, [px, 0.02, -0.022], [0, 0, 0], [1, 1, 1], false));
    apex.steeringWheel = swGroup;

    // Curved tubular roll cage using TubeGeometry
    const cageMat = new THREE.MeshStandardMaterial({ color: cageColor, roughness: 0.25, metalness: 0.86 });
    const hoopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-width * 0.44, -0.10, -0.34),
      new THREE.Vector3(-width * 0.42, 0.45, -0.32),
      new THREE.Vector3(0, 0.50, -0.30),
      new THREE.Vector3(width * 0.42, 0.45, -0.32),
      new THREE.Vector3(width * 0.44, -0.10, -0.34)
    ]);
    addM(g, new THREE.TubeGeometry(hoopCurve, 14, 0.021, 8, false), cageMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    const diagCurve = new THREE.LineCurve3(
      new THREE.Vector3(-width * 0.36, 0.44, -0.32),
      new THREE.Vector3(width * 0.36, -0.08, -0.34)
    );
    addM(g, new THREE.TubeGeometry(diagCurve, 4, 0.017, 6, false), cageMat, [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    return g;
  }

  /* =========================================================================
     4. MASTER FACTORY — ALL 10 BESPOKE PHOTOREALISTIC CARS
     ========================================================================= */
  function createCarSystem(deps) {
    const {
      MAT, APEX_TEX, APEX_PBR, createCarBase, makePaint, addTurnSignal, createShockDiamondFlame
    } = deps;

    const heatBlueMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b6ea5, roughness: 0.14, metalness: 0.96, clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.8
    });
    const boreMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
    const clearLensMat = new THREE.MeshPhysicalMaterial({
      color: 0xeef6ff, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.32, clearcoat: 1.0
    });
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: APEX_PBR.contactShadow, transparent: true, opacity: 0.88, depthWrite: false
    });
    const headlightConeMat = new THREE.MeshBasicMaterial({
      map: APEX_PBR.lightHalo,
      color: 0xdff2ff,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const ctx = { MAT, APEX_PBR };
    const wheel = (opts) => createPhotorealWheel(ctx, opts);
    const cockpit = (apex, parent, opts) => createPhotorealCockpit(ctx, apex, parent, opts);
    const realismBase = (apex, opts) => addCarRealismBase(apex, {
      ...opts, shadowMat: contactShadowMat, coneMat: headlightConeMat, carbonMat: MAT.carbon
    });

    // Helper: realistic metallic clearcoat car paint with micro-flake normal map
    function makeHDCarPaint(hex, metalness = 0.72, roughness = 0.14, clearcoat = 1.0) {
      return new THREE.MeshPhysicalMaterial({
        color: hex,
        metalness,
        roughness,
        clearcoat,
        clearcoatRoughness: 0.045,
        normalMap: APEX_PBR.flakeNormal,
        normalScale: new THREE.Vector2(0.055, 0.055),
        envMapIntensity: 1.75
      });
    }

    // -------------------------------------------------------------------------
    // 01. VALKYRIE APEX — Pagani / Koenigsegg / Senna Sculpted V12 Hypercar
    // -------------------------------------------------------------------------
    function buildCar01() {
      const apex = createCarBase();
      const ivory = makeHDCarPaint(0xF6F2E8, 0.48, 0.11, 1.0);
      const hull = buildSculptedHull([
        { z: -2.28, yBot: 0.28, yMid: 0.56, yTop: 0.72, wBot: 0.76, wMid: 0.94, wTop: 0.72, crown: 0.02 },
        { z: -1.70, yBot: 0.18, yMid: 0.54, yTop: 0.78, wBot: 0.88, wMid: 1.06, wTop: 0.80, crown: 0.05 },
        { z: -1.15, yBot: 0.17, yMid: 0.56, yTop: 0.82, wBot: 0.92, wMid: 1.09, wTop: 0.78, crown: 0.06, spineDip: 0.05 },
        { z: -0.35, yBot: 0.17, yMid: 0.50, yTop: 0.74, wBot: 0.86, wMid: 0.98, wTop: 0.68, crown: 0.04 }, // Coke-bottle waist
        { z:  0.55, yBot: 0.17, yMid: 0.50, yTop: 0.70, wBot: 0.86, wMid: 0.99, wTop: 0.74, crown: 0.04 },
        { z:  1.32, yBot: 0.18, yMid: 0.54, yTop: 0.71, wBot: 0.90, wMid: 1.04, wTop: 0.80, crown: 0.05, spineDip: 0.04 },
        { z:  1.95, yBot: 0.19, yMid: 0.42, yTop: 0.53, wBot: 0.84, wMid: 0.95, wTop: 0.68, crown: 0.04 },
        { z:  2.28, yBot: 0.21, yMid: 0.30, yTop: 0.36, wBot: 0.58, wMid: 0.68, wTop: 0.46, crown: 0.02 }
      ]);
      addM(apex.body, hull, ivory);
      realismBase(apex, { width: 2.08, length: 4.60, headX: 0.72, headY: 0.48, headZ: 2.05 });

      // Sculpted Fender Arches + Wheel Wells
      [
        { x: 0.95, y: 0.35, z: 1.32, radius: 0.35 }, { x: -0.95, y: 0.35, z: 1.32, radius: 0.35 },
        { x: 0.99, y: 0.38, z: -1.26, radius: 0.38 }, { x: -0.99, y: 0.38, z: -1.26, radius: 0.38 }
      ].forEach(fa => addWheelArchAndWell(apex.body, ivory, MAT.matteBlack, fa));

      // Teardrop Curved Glass Canopy + Roof Scoop
      cockpit(apex, apex.body, { y: 0.54, z: 0.16, width: 1.04, cageColor: 0xd9a848, harnessColor: 0x1e2025 });
      addSculptedGreenhouse(apex.body, MAT.glass, MAT.carbon, [
        { z: -0.78, yBot: 0.72, yMid: 0.78, yTop: 0.92, wBot: 0.58, wMid: 0.54, wTop: 0.36, crown: 0.04 },
        { z: -0.25, yBot: 0.70, yMid: 0.86, yTop: 1.08, wBot: 0.64, wMid: 0.58, wTop: 0.46, crown: 0.05 },
        { z:  0.38, yBot: 0.68, yMid: 0.86, yTop: 1.06, wBot: 0.66, wMid: 0.60, wTop: 0.48, crown: 0.05 },
        { z:  1.06, yBot: 0.64, yMid: 0.68, yTop: 0.71, wBot: 0.64, wMid: 0.56, wTop: 0.42, crown: 0.02 }
      ], { zWiper: 0.96, yWiper: 0.72 });
      // Roof carbon air snorkel
      addM(apex.body, new THREE.BoxGeometry(0.24, 0.085, 0.52), MAT.carbon, [0, 1.12, -0.32], [-0.08, 0, 0]);
      addM(apex.body, new THREE.BoxGeometry(0.18, 0.055, 0.04), MAT.grille, [0, 1.13, -0.06]);

      // Front aero dive-plane canards, hood vent duct & gold aero intake blades
      [-0.98, 0.98].forEach(x => {
        const s = x > 0 ? 1 : -1;
        addM(apex.body, new THREE.BoxGeometry(0.20, 0.022, 0.38), MAT.carbon, [x, 0.34, 1.98], [0.18, s * 0.24, s * -0.14]);
        addM(apex.body, new THREE.BoxGeometry(0.16, 0.022, 0.30), MAT.carbon, [x, 0.44, 1.84], [0.18, s * 0.24, s * -0.14]);
        // Sculpted side-intake aero buttresses + gold accent strake
        addM(apex.body, new THREE.BoxGeometry(0.08, 0.16, 1.48), MAT.carbon, [s * 0.66, 0.88, -1.08], [-0.14, 0, 0]);
        addM(apex.body, new THREE.BoxGeometry(0.035, 0.32, 0.72), MAT.gold, [s * 0.99, 0.46, -0.34], [0, s * 0.18, 0]);
        addM(apex.body, new THREE.BoxGeometry(0.14, 0.26, 0.66), MAT.grille, [s * 0.92, 0.46, -0.36]);
      });
      addM(apex.body, new THREE.BoxGeometry(0.84, 0.05, 0.68), MAT.carbon, [0, 0.58, 1.42], [0.16, 0, 0]);
      addM(apex.body, new THREE.BoxGeometry(0.76, 0.04, 0.54), MAT.grille, [0, 0.59, 1.42], [0.16, 0, 0]);
      addPhotorealMirrors(apex, apex.body, ivory, MAT.carbon, 0.98, 0.76, 0.66, addTurnSignal);

      // Detailed Exposed Gold/Titanium V12 Engine Bay + Twin Glowing Turbos
      const v12Turbines = [];
      [-0.22, 0.22].forEach(x => {
        addM(apex.body, new THREE.BoxGeometry(0.18, 0.12, 0.88), MAT.gold, [x, 0.66, -1.16]);
        for (let k = 0; k < 6; k++) addM(apex.body, new THREE.CylinderGeometry(0.026, 0.032, 0.095, 10), MAT.titanium, [x, 0.74, -0.84 - k * 0.12]);
        v12Turbines.push(addM(apex.body, new THREE.TorusGeometry(0.11, 0.032, 10, 18), MAT.goldGlow, [x, 0.76, -1.54], [0, Math.PI / 2, 0]));
      });

      // Rear Carbon Venturi Diffuser + Rain Light
      for (let i = -2.5; i <= 2.5; i++) addM(apex.body, new THREE.BoxGeometry(0.03, 0.24, 0.54), MAT.carbon, [i * 0.30, 0.26, -2.08]);
      addM(apex.body, new THREE.BoxGeometry(1.78, 0.26, 0.08), MAT.grille, [0, 0.44, -2.24]);
      addM(apex.body, new THREE.BoxGeometry(0.08, 0.12, 0.05), MAT.redGlow, [0, 0.30, -2.29]);

      // Recessed 3D Projector Headlights + Full-Width Smoked LED Tailbar
      [-0.74, 0.74].forEach(x => {
        const s = x > 0 ? 1 : -1;
        addProjectorHeadlight(apex.body, MAT.matteBlack, MAT.headlight, MAT.headlight, clearLensMat, s, [x, 0.48, 2.04], [0.14, s * 0.28, 0], 1.0);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.40, 2.13], [0.24, 0.026, 0.035]);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.58, -2.28], [0.26, 0.032, 0.035]);
      });
      addM(apex.body, new THREE.BoxGeometry(1.80, 0.06, 0.06), MAT.matteBlack, [0, 0.65, -2.24]);
      addM(apex.body, new THREE.BoxGeometry(1.74, 0.032, 0.05), MAT.taillight, [0, 0.65, -2.26]);

      // Active Morphing Parts (Opening Twin Clamshell, Expanding Side Skirts, Active Front Splitter, Swan-Neck DRS Wing)
      const clamL = new THREE.Group(); clamL.position.set(0.44, 0.80, -1.16); apex.body.add(clamL);
      const clamR = new THREE.Group(); clamR.position.set(-0.44, 0.80, -1.16); apex.body.add(clamR);
      [clamL, clamR].forEach((cl, i) => {
        const s = i === 0 ? -1 : 1;
        addM(cl, new THREE.BoxGeometry(0.42, 0.045, 0.98), MAT.glass, [s * 0.18, 0.04, 0]);
        for (let k = 0; k < 4; k++) addM(cl, new THREE.BoxGeometry(0.34, 0.024, 0.08), MAT.carbon, [s * 0.18, 0.068, -0.32 + k * 0.22], [0.28, 0, 0]);
      });
      const sideL = addM(apex.body, new THREE.BoxGeometry(0.14, 0.22, 1.58), MAT.carbon, [0.97, 0.34, -0.05]);
      const sideR = addM(apex.body, new THREE.BoxGeometry(0.14, 0.22, 1.58), MAT.carbon, [-0.97, 0.34, -0.05]);
      const splitter = addM(apex.body, new THREE.BoxGeometry(2.06, 0.042, 0.54), MAT.carbon, [0, 0.17, 2.02]);

      const wingObj = buildAeroWing(apex.body, MAT.carbon, MAT.gold, { width: 2.06, chord: 0.36, height: 0.26, pylonX: 0.46, drsMat: MAT.gold });
      wingObj.group.position.set(0, 0.88, -2.02);

      const heatRings = [];
      [-0.36, -0.14, 0.14, 0.36].forEach(x => {
        addExhaustTip(apex.body, MAT.titanium, heatBlueMat, boreMat, [x, 0.50, -2.24], [0, 0, 0], 0.068, 0.26);
        const fl = createShockDiamondFlame(0x38bdf8, 1.75, 0.10, 4);
        fl.position.set(x, 0.50, -2.38);
        apex.body.add(fl); apex.flames.push(fl);
      });
      for (let i = 0; i < 3; i++) heatRings.push(addM(apex.body, new THREE.TorusGeometry(0.28 + i * 0.14, 0.014, 8, 24), MAT.goldGlow, [0, 0.50, -2.6 - i * 0.45], [0, 0, 0], [0.001, 0.001, 0.001], false));

      [
        { pos: [0.95, 0.35, 1.32], front: true, left: true },
        { pos: [-0.95, 0.35, 1.32], front: true, left: false },
        { pos: [0.99, 0.38, -1.26], front: false, left: true },
        { pos: [-0.99, 0.38, -1.26], front: false, left: false }
      ].forEach(ws => {
        const w = wheel({ radius: ws.front ? 0.35 : 0.38, width: ws.front ? 0.29 : 0.35, spokeCount: 5, style: 'yspoke', rimMat: MAT.gold, caliperColor: 0xd9a848, isLeft: ws.left, springColor: 0xd9a848 });
        w.assembly.position.set(...ws.pos);
        apex.group.add(w.assembly);
        apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
        if (ws.front) apex.frontSteerPivots.push(w.pivot);
        else apex.rearSteerPivots.push(w.pivot);
      });

      apex.update = (dt, t, st, m) => {
        clamL.rotation.z = -m * 0.66;
        clamR.rotation.z = m * 0.66;
        sideL.position.x = 0.97 + m * 0.22;
        sideR.position.x = -0.97 - m * 0.22;
        splitter.position.z = 2.02 + m * 0.26;
        wingObj.group.position.y = 0.88 + m * 0.34;
        if (wingObj.drsFlap) wingObj.drsFlap.rotation.x = 0.16 + m * 0.42;
        v12Turbines.forEach((tb, i) => {
          tb.position.y = 0.76 + m * 0.16;
          tb.rotation.x += (0.08 + m * 0.55) * (i === 0 ? 1 : -1);
        });
        heatRings.forEach((hr, i) => {
          const s = m > 0.2 ? m * (0.85 + Math.sin(t * 22 - i * 1.4) * 0.22) : 0.001;
          hr.scale.setScalar(s);
        });
        apex.body.position.y = -m * 0.08;
      };
      return apex;
    }

    // -------------------------------------------------------------------------
    // 02. KUROGANE X9 — Lamborghini Terzo / Stealth Cyberpunk Wedge Hyper-Coupe
    // -------------------------------------------------------------------------
    function buildCar02() {
      const apex = createCarBase();
      const obsidian = makeHDCarPaint(0x141720, 0.58, 0.24, 0.65);
      const hull = buildSculptedHull([
        { z: -2.26, yBot: 0.24, yMid: 0.60, yTop: 0.76, wBot: 0.84, wMid: 1.02, wTop: 0.78, crown: 0.02 },
        { z: -1.42, yBot: 0.18, yMid: 0.58, yTop: 0.86, wBot: 0.92, wMid: 1.08, wTop: 0.82, crown: 0.03 },
        { z: -0.40, yBot: 0.18, yMid: 0.54, yTop: 0.80, wBot: 0.90, wMid: 1.01, wTop: 0.74, crown: 0.03 },
        { z:  0.65, yBot: 0.18, yMid: 0.52, yTop: 0.70, wBot: 0.88, wMid: 1.00, wTop: 0.76, crown: 0.03 },
        { z:  1.42, yBot: 0.18, yMid: 0.52, yTop: 0.66, wBot: 0.90, wMid: 1.04, wTop: 0.78, crown: 0.03 },
        { z:  2.26, yBot: 0.19, yMid: 0.34, yTop: 0.42, wBot: 0.72, wMid: 0.86, wTop: 0.64, crown: 0.01 }
      ]);
      addM(apex.body, hull, obsidian);
      realismBase(apex, { width: 2.08, length: 4.56, headX: 0.74, headY: 0.44, headZ: 2.15 });

      [
        { x: 0.96, y: 0.36, z: 1.30, radius: 0.36 }, { x: -0.96, y: 0.36, z: 1.30, radius: 0.36 },
        { x: 0.98, y: 0.39, z: -1.26, radius: 0.39 }, { x: -0.98, y: 0.39, z: -1.26, radius: 0.39 }
      ].forEach(fa => addWheelArchAndWell(apex.body, obsidian, MAT.matteBlack, fa));

      cockpit(apex, apex.body, { y: 0.54, z: 0.12, width: 1.10, cageColor: 0x06B6D4, harnessColor: 0xe879f9 });
      addSculptedGreenhouse(apex.body, MAT.glassCyan, MAT.carbon, [
        { z: -0.82, yBot: 0.76, yMid: 0.84, yTop: 0.96, wBot: 0.64, wMid: 0.58, wTop: 0.44, crown: 0.03 },
        { z: -0.45, yBot: 0.74, yMid: 0.88, yTop: 1.06, wBot: 0.68, wMid: 0.62, wTop: 0.50, crown: 0.04 },
        { z:  0.34, yBot: 0.70, yMid: 0.88, yTop: 1.05, wBot: 0.68, wMid: 0.62, wTop: 0.50, crown: 0.04 },
        { z:  1.02, yBot: 0.64, yMid: 0.68, yTop: 0.70, wBot: 0.66, wMid: 0.58, wTop: 0.46, crown: 0.02 }
      ], { zWiper: 0.92, yWiper: 0.71 });
      addPhotorealMirrors(apex, apex.body, obsidian, MAT.carbon, 0.98, 0.76, 0.58, addTurnSignal);

      // Cyber LiDAR roof turret & twin comms antennas + neon under-skirts
      addM(apex.body, new THREE.CylinderGeometry(0.11, 0.14, 0.09, 12), MAT.gunmetal, [0.28, 1.09, -0.15]);
      addM(apex.body, new THREE.CylinderGeometry(0.085, 0.085, 0.035, 12), MAT.cyanGlow, [0.28, 1.13, -0.15]);
      [-0.58, -0.48].forEach((x, idx) => addM(apex.body, new THREE.CylinderGeometry(0.008, 0.012, 0.52 + idx * 0.16, 6), MAT.gunmetal, [x, 1.16, -0.95], [-0.25, 0, 0]));
      [-0.96, 0.96].forEach(x => addM(apex.body, new THREE.BoxGeometry(0.08, 0.035, 2.38), MAT.cyanGlow, [x, 0.21, 0], [0, 0, 0], [1, 1, 1], false));
      [-0.36, 0.36].forEach(x => {
        const cap = new THREE.CylinderGeometry(0.08, 0.08, 0.64, 14); cap.rotateX(Math.PI / 2);
        addM(apex.body, cap, MAT.cyanGlow, [x, 0.69, -1.68]);
        addM(apex.body, new THREE.BoxGeometry(0.05, 0.05, 0.52), MAT.gunmetal, [x * 1.45, 0.58, -1.72]);
      });

      // Signature Cyber Light Bar + Recessed Y-Projectors + Magenta Rear Blade
      addM(apex.body, new THREE.BoxGeometry(1.72, 0.032, 0.06), MAT.cyanGlow, [0, 0.42, 2.24], [0, 0, 0], [1, 1, 1], false);
      [-0.72, 0.72].forEach(x => {
        const s = x > 0 ? 1 : -1;
        addProjectorHeadlight(apex.body, MAT.matteBlack, MAT.headlight, MAT.cyanGlow, clearLensMat, s, [x, 0.44, 2.15], [0.12, s * 0.22, 0], 0.9);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.34, 2.26], [0.24, 0.026, 0.035]);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.62, -2.27], [0.24, 0.032, 0.035]);
      });
      addM(apex.body, new THREE.BoxGeometry(1.88, 0.042, 0.07), MAT.magentaGlow, [0, 0.72, -2.25], [0, 0, 0], [1, 1, 1], false);

      // Deploying Armored Cyber Flanks + Dual-Tier Holo Wing + Split Diffusers
      const flankL = new THREE.Group(); flankL.position.set(0.92, 0.54, -0.05); apex.body.add(flankL);
      const flankR = new THREE.Group(); flankR.position.set(-0.92, 0.54, -0.05); apex.body.add(flankR);
      [flankL, flankR].forEach((fl, i) => {
        const s = i === 0 ? 1 : -1;
        addM(fl, new THREE.BoxGeometry(0.24, 0.34, 2.48), MAT.techArmor, [s * 0.08, 0, 0]);
        addM(fl, new THREE.BoxGeometry(0.54, 0.05, 0.16), MAT.magentaGlow, [-s * 0.16, 0.06, 0.65], [0, 0, 0], [1, 1, 1], false);
        addM(fl, new THREE.BoxGeometry(0.54, 0.05, 0.16), MAT.magentaGlow, [-s * 0.16, 0.06, -0.65], [0, 0, 0], [1, 1, 1], false);
        for (let k = 0; k < 5; k++) addM(fl, new THREE.BoxGeometry(0.14, 0.20, 0.12), MAT.cyanGlow, [-s * 0.10, 0, -0.8 + k * 0.4], [0, 0, 0], [1, 1, 1], false);
      });
      const cyberWing = new THREE.Group(); cyberWing.position.set(0, 0.82, -1.96); apex.body.add(cyberWing);
      addM(cyberWing, new THREE.BoxGeometry(1.96, 0.038, 0.24), MAT.cyanGlow, [0, 0.24, 0], [0, 0, 0], [1, 1, 1], false);
      addM(cyberWing, new THREE.BoxGeometry(1.74, 0.036, 0.18), MAT.magentaGlow, [0, 0.40, -0.14], [0, 0, 0], [1, 1, 1], false);
      const diffL = addM(apex.body, new THREE.BoxGeometry(0.68, 0.22, 0.32), MAT.carbon, [0.42, 0.26, -2.18]);
      const diffR = addM(apex.body, new THREE.BoxGeometry(0.68, 0.22, 0.32), MAT.carbon, [-0.42, 0.26, -2.18]);
      const hexRings = [];
      for (let i = 0; i < 3; i++) hexRings.push(addM(apex.body, new THREE.TorusGeometry(0.35 + i * 0.18, 0.018, 6, 6), i % 2 === 0 ? MAT.cyanGlow : MAT.magentaGlow, [0, 0.46, -2.55 - i * 0.48], [0, 0, 0], [0.001, 0.001, 0.001], false));
      [-0.48, 0.48].forEach(x => {
        addExhaustTip(apex.body, MAT.gunmetal, heatBlueMat, boreMat, [x, 0.46, -2.24], [0, 0, 0], 0.09, 0.24);
        const fl = createShockDiamondFlame(0x22d3ee, 1.9, 0.15, 4);
        fl.position.set(x, 0.46, -2.32);
        apex.body.add(fl); apex.flames.push(fl);
      });
      [
        { pos: [0.96, 0.36, 1.30], front: true, left: true },
        { pos: [-0.96, 0.36, 1.30], front: true, left: false },
        { pos: [0.98, 0.39, -1.26], front: false, left: true },
        { pos: [-0.98, 0.39, -1.26], front: false, left: false }
      ].forEach(ws => {
        const w = wheel({ radius: ws.front ? 0.36 : 0.39, width: 0.31, spokeCount: 6, style: 'split', rimMat: MAT.matteBlack, caliperColor: 0xe879f9, accentRingColor: 0x06B6D4, isLeft: ws.left, springColor: 0x06B6D4 });
        w.assembly.position.set(...ws.pos);
        apex.group.add(w.assembly);
        apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
        if (ws.front) apex.frontSteerPivots.push(w.pivot);
      });
      apex.update = (dt, t, st, m) => {
        flankL.position.x = 0.92 + m * 0.36;
        flankR.position.x = -0.92 - m * 0.36;
        cyberWing.position.y = 0.82 + m * 0.42;
        cyberWing.scale.set(1, 0.1 + m * 0.9, 1);
        diffL.position.x = 0.42 + m * 0.24;
        diffR.position.x = -0.42 - m * 0.24;
        hexRings.forEach((hr, i) => {
          const s = m > 0.25 ? m * (0.85 + Math.sin(t * 25 - i * 1.5) * 0.25) : 0.001;
          hr.scale.setScalar(s);
          hr.rotation.z = t * (i % 2 === 0 ? 3 : -3);
        });
      };
      return apex;
    }

    // -------------------------------------------------------------------------
    // 03. STRATO-V MACH — Supersonic Aerospace Land-Speed Jet Hypercar
    // -------------------------------------------------------------------------
    function buildCar03() {
      const apex = createCarBase();
      const silver = makeHDCarPaint(0xDCE3EC, 0.92, 0.12, 1.0);
      const cobalt = makeHDCarPaint(0x1E40AF, 0.78, 0.14, 1.0);
      const orange = makeHDCarPaint(0xF97316, 0.48, 0.18, 0.95);
      const hull = buildSculptedHull([
        { z: -2.26, yBot: 0.28, yMid: 0.56, yTop: 0.78, wBot: 0.42, wMid: 0.54, wTop: 0.40, crown: 0.06 },
        { z: -1.10, yBot: 0.24, yMid: 0.56, yTop: 0.86, wBot: 0.48, wMid: 0.62, wTop: 0.46, crown: 0.07 },
        { z:  0.20, yBot: 0.22, yMid: 0.52, yTop: 0.76, wBot: 0.46, wMid: 0.58, wTop: 0.44, crown: 0.06 },
        { z:  1.45, yBot: 0.22, yMid: 0.48, yTop: 0.64, wBot: 0.42, wMid: 0.52, wTop: 0.36, crown: 0.05 },
        { z:  2.26, yBot: 0.26, yMid: 0.40, yTop: 0.48, wBot: 0.28, wMid: 0.36, wTop: 0.22, crown: 0.03 }
      ]);
      addM(apex.body, hull, silver);
      realismBase(apex, { width: 2.04, length: 4.90, headX: 0.84, headY: 0.62, headZ: 1.02 });

      // Dorsal Aerospace Fin + Twin Sculpted Jet Intake Nacelles
      addM(apex.body, new THREE.BoxGeometry(0.055, 0.36, 1.82), orange, [0, 1.02, -1.22], [-0.14, 0, 0]);
      [-0.48, 0.48].forEach(x => addM(apex.body, new THREE.BoxGeometry(0.055, 0.055, 2.85), orange, [x, 0.66, -0.3]));
      const nacelleGeo = buildSculptedHull([
        { z: -1.55, yBot: 0.24, yMid: 0.48, yTop: 0.68, wBot: 0.20, wMid: 0.26, wTop: 0.18, crown: 0.04 },
        { z: -0.25, yBot: 0.22, yMid: 0.48, yTop: 0.70, wBot: 0.24, wMid: 0.30, wTop: 0.22, crown: 0.04 },
        { z:  0.98, yBot: 0.24, yMid: 0.48, yTop: 0.68, wBot: 0.22, wMid: 0.27, wTop: 0.20, crown: 0.03 }
      ], 0);
      [-0.84, 0.84].forEach(x => {
        const s = x > 0 ? 1 : -1;
        addM(apex.body, nacelleGeo, silver, [x, 0, 0]);
        addM(apex.body, new THREE.BoxGeometry(0.42, 0.36, 0.07), MAT.grille, [x, 0.46, 0.99]);
        addM(apex.body, new THREE.BoxGeometry(0.045, 0.38, 0.34), MAT.carbon, [x - s * 0.20, 0.46, 1.06]);
        addProjectorHeadlight(apex.body, MAT.matteBlack, MAT.headlight, MAT.cyanGlow, clearLensMat, s, [x, 0.64, 0.98], [0, 0, 0], 0.85);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.56, 1.02], [0.20, 0.028, 0.035]);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.58, -1.56], [0.20, 0.028, 0.035]);
      });

      cockpit(apex, apex.body, { y: 0.56, z: 0.28, width: 0.78, singleSeat: true, cageColor: 0x1D4ED8, harnessColor: 0xF97316 });
      addSculptedGreenhouse(apex.body, MAT.glass, MAT.titanium, [
        { z: -0.45, yBot: 0.76, yMid: 0.84, yTop: 0.98, wBot: 0.42, wMid: 0.38, wTop: 0.24, crown: 0.05 },
        { z:  0.15, yBot: 0.72, yMid: 0.90, yTop: 1.08, wBot: 0.44, wMid: 0.40, wTop: 0.28, crown: 0.06 },
        { z:  0.98, yBot: 0.64, yMid: 0.68, yTop: 0.72, wBot: 0.36, wMid: 0.30, wTop: 0.20, crown: 0.03 }
      ], { wipers: false });
      addPhotorealMirrors(apex, apex.body, cobalt, MAT.carbon, 0.92, 0.74, 0.56, addTurnSignal);

      // Supersonic Nose Cone + Pitot Probe + Spinning Compressor Fan
      const noseGroup = new THREE.Group(); noseGroup.position.set(0, 0.42, 2.10); apex.body.add(noseGroup);
      const cone = new THREE.ConeGeometry(0.32, 1.02, 18); cone.rotateX(Math.PI / 2);
      addM(noseGroup, cone, cobalt, [0, 0, 0.46]);
      addM(noseGroup, new THREE.CylinderGeometry(0.009, 0.018, 0.46, 8), MAT.chrome, [0, 0, 1.12], [Math.PI / 2, 0, 0]);
      const compFan = new THREE.Group(); compFan.position.set(0, 0.42, 2.02); apex.body.add(compFan);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        addM(compFan, new THREE.BoxGeometry(0.028, 0.24, 0.04), MAT.cyanGlow, [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0], [0, 0, a], [1, 1, 1], false);
      }

      // Sweeping Delta Wings + Twin V-Tails + 12-Petal Vectoring Afterburner Nozzle
      const wingL = new THREE.Group(); wingL.position.set(0.68, 0.52, -0.25); apex.body.add(wingL);
      const wingR = new THREE.Group(); wingR.position.set(-0.68, 0.52, -0.25); apex.body.add(wingR);
      addM(wingL, new THREE.BoxGeometry(1.22, 0.042, 0.60), cobalt, [0.56, 0, -0.15]);
      addM(wingR, new THREE.BoxGeometry(1.22, 0.042, 0.60), cobalt, [-0.56, 0, -0.15]);
      const tailL = new THREE.Group(); tailL.position.set(0.52, 0.72, -1.72); apex.body.add(tailL);
      const tailR = new THREE.Group(); tailR.position.set(-0.52, 0.72, -1.72); apex.body.add(tailR);
      addM(tailL, new THREE.BoxGeometry(0.048, 0.74, 0.90), cobalt, [0, 0.34, 0], [-0.30, 0, 0]);
      addM(tailR, new THREE.BoxGeometry(0.048, 0.74, 0.90), cobalt, [0, 0.34, 0], [-0.30, 0, 0]);

      const petals = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const p = new THREE.Group();
        p.position.set(Math.cos(a) * 0.34, 0.52 + Math.sin(a) * 0.28, -2.18);
        p.rotation.z = a;
        addM(p, new THREE.BoxGeometry(0.13, 0.05, 0.44), heatBlueMat, [0, 0, -0.18]);
        apex.body.add(p); petals.push(p);
      }
      const jetFlame = createShockDiamondFlame(0x60a5fa, 2.5, 0.25, 6);
      jetFlame.position.set(0, 0.52, -2.36);
      apex.body.add(jetFlame); apex.flames.push(jetFlame);
      const machCone = addM(apex.body, new THREE.ConeGeometry(1.48, 1.58, 28, 1, true), new THREE.MeshBasicMaterial({
        color: 0xeef8ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
      }), [0, 0.56, -0.45], [-Math.PI / 2, 0, 0], [0.001, 0.001, 0.001], false);

      [
        { pos: [0.98, 0.35, 1.38], front: true, left: true },
        { pos: [-0.98, 0.35, 1.38], front: true, left: false },
        { pos: [1.02, 0.38, -1.26], front: false, left: true },
        { pos: [-1.02, 0.38, -1.26], front: false, left: false }
      ].forEach(ws => {
        const w = wheel({ radius: ws.front ? 0.35 : 0.38, width: 0.29, spokeCount: 8, style: 'turbofan', rimMat: MAT.titanium, caliperColor: 0x1D4ED8, isLeft: ws.left, springColor: 0xF97316 });
        w.assembly.position.set(...ws.pos);
        apex.group.add(w.assembly);
        apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
        if (ws.front) apex.frontSteerPivots.push(w.pivot);
      });
      apex.update = (dt, t, st, m, turnAmt, driftDir) => {
        noseGroup.position.z = 2.10 + m * 0.48;
        compFan.rotation.z += 0.1 + m * 0.6;
        wingL.rotation.y = -0.95 + m * 0.72;
        wingR.rotation.y = 0.95 - m * 0.72;
        tailL.rotation.z = -0.78 + m * 0.52 + driftDir * 0.22;
        tailR.rotation.z = 0.78 - m * 0.52 + driftDir * 0.22;
        petals.forEach(p => { p.rotation.y = m * (0.34 + Math.sin(t * 24) * 0.05); });
        const mc = m > 0.38 ? (m - 0.38) / 0.62 : 0.001;
        machCone.scale.set(mc, mc, mc);
      };
      return apex;
    }

    // -------------------------------------------------------------------------
    // 04. KAZE SPEC-Z — Midnight Purple Pearlescent Widebody JDM Legend (GT-R)
    // -------------------------------------------------------------------------
    function buildCar04() {
      const apex = createCarBase();
      const purple = makeHDCarPaint(0x3D1B7A, 0.84, 0.12, 1.0);
      const hull = buildSculptedHull([
        { z: -2.14, yBot: 0.22, yMid: 0.60, yTop: 0.78, wBot: 0.86, wMid: 0.98, wTop: 0.80, crown: 0.03 },
        { z: -1.24, yBot: 0.19, yMid: 0.62, yTop: 0.86, wBot: 0.92, wMid: 1.06, wTop: 0.84, crown: 0.04 },
        { z: -0.20, yBot: 0.19, yMid: 0.60, yTop: 0.84, wBot: 0.88, wMid: 0.98, wTop: 0.80, crown: 0.04 },
        { z:  0.80, yBot: 0.19, yMid: 0.60, yTop: 0.80, wBot: 0.88, wMid: 1.00, wTop: 0.82, crown: 0.05 },
        { z:  1.42, yBot: 0.19, yMid: 0.58, yTop: 0.75, wBot: 0.90, wMid: 1.04, wTop: 0.82, crown: 0.05 },
        { z:  2.02, yBot: 0.20, yMid: 0.50, yTop: 0.64, wBot: 0.84, wMid: 0.96, wTop: 0.74, crown: 0.04 },
        { z:  2.18, yBot: 0.21, yMid: 0.42, yTop: 0.52, wBot: 0.74, wMid: 0.86, wTop: 0.68, crown: 0.02 }
      ]);
      addM(apex.body, hull, purple);
      realismBase(apex, { width: 2.08, length: 4.38, headX: 0.68, headY: 0.56, headZ: 2.08 });

      // Widebody Rocket-Bunny Riveted Overfenders + Wheel Wells
      [
        { x: 0.96, y: 0.35, z: 1.26, radius: 0.35, flare: 0.16 }, { x: -0.96, y: 0.35, z: 1.26, radius: 0.35, flare: 0.16 },
        { x: 0.98, y: 0.36, z: -1.24, radius: 0.36, flare: 0.18 }, { x: -0.98, y: 0.36, z: -1.24, radius: 0.36, flare: 0.18 }
      ].forEach(fa => {
        addWheelArchAndWell(apex.body, purple, MAT.matteBlack, fa);
        const s = fa.x > 0 ? 1 : -1;
        for (let k = -2; k <= 2; k++) {
          const a = k * 0.42;
          addM(apex.body, new THREE.SphereGeometry(0.014, 6, 6), MAT.chrome,
            [fa.x + s * 0.12, fa.y + Math.cos(a) * (fa.radius + 0.11), fa.z + Math.sin(a) * (fa.radius + 0.11)], [0, 0, 0], [1, 1, 1], false);
        }
      });

      // Exposed Front-Mount Intercooler + Gold Oil Cooler + Carbon Splitter w/ Strut Rods
      addM(apex.body, new THREE.BoxGeometry(1.18, 0.28, 0.14), MAT.titanium, [0, 0.35, 2.08]);
      addM(apex.body, new THREE.BoxGeometry(1.10, 0.22, 0.16), MAT.grille, [0, 0.35, 2.09]);
      addM(apex.body, new THREE.BoxGeometry(0.28, 0.12, 0.08), MAT.gold, [0.46, 0.25, 2.16], [0.22, -0.18, 0]);
      addM(apex.body, new THREE.BoxGeometry(2.04, 0.04, 0.34), MAT.carbon, [0, 0.18, 2.10]);
      [-0.48, 0.48].forEach(x => addM(apex.body, new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), MAT.chrome, [x, 0.30, 2.16], [0.25, 0, 0]));

      // Fastback Louvered Greenhouse + Lime-Green Roll Cage
      cockpit(apex, apex.body, { y: 0.62, z: -0.08, width: 1.20, cageColor: 0x84cc16, harnessColor: 0x84cc16 });
      addSculptedGreenhouse(apex.body, MAT.glass, MAT.carbon, [
        { z: -1.24, yBot: 0.80, yMid: 0.86, yTop: 0.90, wBot: 0.68, wMid: 0.64, wTop: 0.56, crown: 0.03 },
        { z: -0.58, yBot: 0.80, yMid: 0.98, yTop: 1.20, wBot: 0.72, wMid: 0.66, wTop: 0.56, crown: 0.04 },
        { z:  0.40, yBot: 0.78, yMid: 0.98, yTop: 1.18, wBot: 0.72, wMid: 0.66, wTop: 0.56, crown: 0.04 },
        { z:  0.88, yBot: 0.76, yMid: 0.78, yTop: 0.80, wBot: 0.72, wMid: 0.66, wTop: 0.58, crown: 0.02 }
      ], { zWiper: 0.82, yWiper: 0.80 });
      for (let k = 0; k < 5; k++) addM(apex.body, new THREE.BoxGeometry(1.12, 0.026, 0.095), MAT.carbon, [0, 1.14 - k * 0.06, -0.68 - k * 0.13], [0.35, 0, 0]);
      addPhotorealMirrors(apex, apex.body, MAT.carbon, MAT.carbon, 0.96, 0.86, 0.48, addTurnSignal);

      // JDM Projector Headlights + Iconic Quad Afterburner Ring LED Taillights
      [-0.68, 0.68].forEach(x => {
        const s = x > 0 ? 1 : -1;
        addProjectorHeadlight(apex.body, MAT.matteBlack, MAT.headlight, MAT.headlight, clearLensMat, s, [x, 0.58, 2.08], [0.06, s * 0.16, 0], 1.0);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x * 1.15, 0.48, 2.12], [0.16, 0.036, 0.045]);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x * 1.12, 0.58, -2.16], [0.16, 0.036, 0.045]);
      });
      [-0.64, -0.40, 0.40, 0.64].forEach(x => {
        addM(apex.body, new THREE.TorusGeometry(0.072, 0.018, 10, 20), MAT.taillight, [x, 0.64, -2.14], [0, 0, 0], [1, 1, 1], false);
        addM(apex.body, new THREE.CircleGeometry(0.055, 16), MAT.redGlow, [x, 0.64, -2.13], [0, Math.PI, 0], [1, 1, 1], false);
      });

      // Angled Titanium Dual Shotguns
      [-0.58, -0.40].forEach(x => {
        addExhaustTip(apex.body, MAT.titanium, heatBlueMat, boreMat, [x, 0.28, -2.22], [0.16, -0.22, 0], 0.058, 0.44);
        const fl = createShockDiamondFlame(0x818cf8, 1.5, 0.11, 3);
        fl.position.set(x - 0.06, 0.30, -2.44);
        apex.body.add(fl); apex.flames.push(fl);
      });

      // Hinged Vented Carbon Hood + Exposed Glowing Twin-Turbo Snails + High GT Wing
      const hoodPivot = new THREE.Group(); hoodPivot.position.set(0, 0.78, 0.74); apex.body.add(hoodPivot);
      addM(hoodPivot, new THREE.BoxGeometry(1.18, 0.055, 1.16), MAT.carbon, [0, 0.02, 0.58]);
      const turboL = addM(apex.body, new THREE.TorusGeometry(0.13, 0.045, 10, 18), MAT.orangeGlow, [0.24, 0.72, 1.32], [0, Math.PI / 2, 0]);
      const turboR = addM(apex.body, new THREE.TorusGeometry(0.13, 0.045, 10, 18), MAT.orangeGlow, [-0.24, 0.72, 1.32], [0, Math.PI / 2, 0]);

      const gtWingObj = buildAeroWing(apex.body, MAT.carbon, purple, { width: 2.18, chord: 0.36, height: 0.46, pylonX: 0.64, endplateH: 0.28 });
      gtWingObj.group.position.set(0, 1.16, -1.96);

      [
        { pos: [0.96, 0.35, 1.26], front: true, left: true },
        { pos: [-0.96, 0.35, 1.26], front: true, left: false },
        { pos: [0.98, 0.36, -1.24], front: false, left: true },
        { pos: [-0.98, 0.36, -1.24], front: false, left: false }
      ].forEach(ws => {
        const w = wheel({ radius: ws.front ? 0.35 : 0.36, width: 0.31, spokeCount: 6, style: 'yspoke', rimMat: MAT.gold, caliperColor: 0x84cc16, isLeft: ws.left, springColor: 0x84cc16 });
        w.assembly.position.set(...ws.pos);
        apex.group.add(w.assembly);
        apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
        if (ws.front) apex.frontSteerPivots.push(w.pivot);
      });
      apex.update = (dt, t, st, m) => {
        hoodPivot.rotation.x = -m * 0.48;
        turboL.rotation.x += 0.1 + m * 0.6;
        turboR.rotation.x -= 0.1 + m * 0.6;
        gtWingObj.mainBlade.rotation.x = m * 0.30;
      };
      return apex;
    }

    // -------------------------------------------------------------------------
    // 05. FORMULA VOLT GP — Modern Rosso Corsa Sculpted F1 Carbon Hyper-Racer
    // -------------------------------------------------------------------------
    function buildCar05() {
      const apex = createCarBase();
      const crimson = makeHDCarPaint(0xD91E26, 0.66, 0.11, 1.0);
      const hull = buildSculptedHull([
        { z: -2.08, yBot: 0.18, yMid: 0.42, yTop: 0.56, wBot: 0.22, wMid: 0.28, wTop: 0.18, crown: 0.04 },
        { z: -0.95, yBot: 0.17, yMid: 0.56, yTop: 0.94, wBot: 0.30, wMid: 0.36, wTop: 0.20, crown: 0.06 },
        { z: -0.15, yBot: 0.17, yMid: 0.58, yTop: 0.98, wBot: 0.32, wMid: 0.38, wTop: 0.24, crown: 0.05 },
        { z:  0.65, yBot: 0.17, yMid: 0.50, yTop: 0.64, wBot: 0.30, wMid: 0.34, wTop: 0.26, crown: 0.04 },
        { z:  1.65, yBot: 0.16, yMid: 0.36, yTop: 0.46, wBot: 0.20, wMid: 0.24, wTop: 0.16, crown: 0.03 },
        { z:  2.54, yBot: 0.16, yMid: 0.22, yTop: 0.27, wBot: 0.12, wMid: 0.14, wTop: 0.10, crown: 0.02 }
      ]);
      addM(apex.body, hull, crimson);
      realismBase(apex, { width: 2.08, length: 4.82, headX: 0.48, headY: 0.32, headZ: 2.40 });

      // Ground-effect Venturi Carbon Floor
      addM(apex.body, new THREE.BoxGeometry(1.80, 0.04, 3.42), MAT.carbon, [0, 0.15, -0.25]);
      cockpit(apex, apex.body, { y: 0.42, z: 0.18, width: 0.48, singleSeat: true, cageColor: 0x15171c, harnessColor: 0x38bdf8 });

      // Curved Titanium FIA Halo Protection Bar + Onboard T-Cam + Shark Fin
      const haloCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.27, 0.66, -0.18),
        new THREE.Vector3(-0.25, 0.76, 0.22),
        new THREE.Vector3(0.0, 0.77, 0.50),
        new THREE.Vector3(0.25, 0.76, 0.22),
        new THREE.Vector3(0.27, 0.66, -0.18)
      ]);
      addM(apex.body, new THREE.TubeGeometry(haloCurve, 16, 0.026, 8, false), MAT.carbon);
      const haloPillar = new THREE.LineCurve3(new THREE.Vector3(0, 0.77, 0.50), new THREE.Vector3(0, 0.60, 0.62));
      addM(apex.body, new THREE.TubeGeometry(haloPillar, 4, 0.024, 6, false), MAT.carbon);
      addM(apex.body, new THREE.BoxGeometry(0.30, 0.04, 0.06), MAT.gold, [0, 1.07, -0.24]);
      addM(apex.body, new THREE.BoxGeometry(0.03, 0.36, 1.48), MAT.carbon, [0, 0.90, -1.20]);

      // Multi-Element Curved Front Wing + Endplates
      const fwGroup = new THREE.Group(); fwGroup.position.set(0, 0.17, 2.50); apex.body.add(fwGroup);
      addM(fwGroup, new THREE.BoxGeometry(2.08, 0.035, 0.46), MAT.carbon);
      const fwFlap = addM(fwGroup, new THREE.BoxGeometry(2.06, 0.03, 0.20), crimson, [0, 0.068, -0.14], [0.24, 0, 0]);
      [-1.04, 1.04].forEach(x => {
        addM(fwGroup, new THREE.BoxGeometry(0.04, 0.26, 0.50), crimson, [x, 0.10, 0]);
        addTurnSignal(apex, fwGroup, x > 0 ? 'left' : 'right', [x, 0.22, 0.16], [0.06, 0.04, 0.12]);
        addTurnSignal(apex, apex.body, x > 0 ? 'left' : 'right', [x * 0.56, 0.88, -2.06], [0.06, 0.10, 0.05]);
      });
      addM(apex.body, new THREE.BoxGeometry(0.08, 0.15, 0.05), MAT.redGlow, [0, 0.34, -2.14], [0, 0, 0], [1, 1, 1], false);
      [-0.14, 0.14].forEach(x => {
        addExhaustTip(apex.body, MAT.titanium, heatBlueMat, boreMat, [x, 0.44, -2.12], [0, 0, 0], 0.052, 0.18);
        const fl = createShockDiamondFlame(0x38bdf8, 1.75, 0.09, 4);
        fl.position.set(x, 0.44, -2.20);
        apex.body.add(fl); apex.flames.push(fl);
      });

      // Sculpted Undercut Sidepods with ERS Cooling Gills
      const podGeo = buildSculptedHull([
        { z: -0.92, yBot: 0.18, yMid: 0.36, yTop: 0.52, wBot: 0.16, wMid: 0.22, wTop: 0.14, crown: 0.03 },
        { z:  0.00, yBot: 0.18, yMid: 0.40, yTop: 0.58, wBot: 0.24, wMid: 0.30, wTop: 0.22, crown: 0.04 },
        { z:  0.86, yBot: 0.24, yMid: 0.42, yTop: 0.56, wBot: 0.22, wMid: 0.28, wTop: 0.22, crown: 0.03 }
      ], 0);
      const gillL = new THREE.Group(); gillL.position.set(0.62, 0.06, -0.35); apex.body.add(gillL);
      const gillR = new THREE.Group(); gillR.position.set(-0.62, 0.06, -0.35); apex.body.add(gillR);
      [gillL, gillR].forEach((sp, i) => {
        const s = i === 0 ? 1 : -1;
        addM(sp, podGeo, crimson);
        addM(sp, new THREE.BoxGeometry(0.16, 0.20, 1.25), MAT.cyanGlow, [-s * 0.18, 0.36, 0], [0, 0, 0], [1, 1, 1], false);
        addM(sp, new THREE.BoxGeometry(0.14, 0.12, 0.85), MAT.goldGlow, [-s * 0.20, 0.36, 0], [0, 0, 0], [1, 1, 1], false);
      });

      const rwGroup = new THREE.Group(); rwGroup.position.set(0, 0.94, -2.02); apex.body.add(rwGroup);
      [-0.58, 0.58].forEach(x => addM(rwGroup, new THREE.BoxGeometry(0.04, 0.64, 0.50), MAT.carbon, [x, -0.18, 0]));
      addM(rwGroup, new THREE.BoxGeometry(1.16, 0.04, 0.34), MAT.carbon, [0, -0.06, 0]);
      const drsFlap = addM(rwGroup, new THREE.BoxGeometry(1.16, 0.04, 0.22), crimson, [0, 0.08, -0.06], [0.45, 0, 0]);

      [
        { pos: [1.02, 0.36, 1.62], front: true, left: true },
        { pos: [-1.02, 0.36, 1.62], front: true, left: false },
        { pos: [1.05, 0.38, -1.45], front: false, left: true },
        { pos: [-1.05, 0.38, -1.45], front: false, left: false }
      ].forEach(ws => {
        const w = wheel({ radius: ws.front ? 0.36 : 0.38, width: ws.front ? 0.34 : 0.42, style: 'turbofan', rimMat: MAT.matteBlack, caliperColor: 0xd9a848, accentRingColor: 0x38bdf8, isLeft: ws.left, springColor: 0xd9a848 });
        w.assembly.position.set(...ws.pos);
        apex.group.add(w.assembly);
        apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
        if (ws.front) apex.frontSteerPivots.push(w.pivot);
      });
      apex.update = (dt, t, st, m) => {
        fwFlap.rotation.x = 0.24 - m * 0.22;
        drsFlap.rotation.x = 0.45 - m * 0.78;
        gillL.position.x = 0.62 + m * 0.24;
        gillR.position.x = -0.62 - m * 0.24;
      };
      return apex;
    }

    // -------------------------------------------------------------------------
    // 06. IRONCLAD BRAWLER — Armored Widebody V8 Muscle Interceptor
    // -------------------------------------------------------------------------
    function buildCar06() {
      const apex = createCarBase();
      const steel = makeHDCarPaint(0x363C47, 0.80, 0.24, 0.65);
      const hazard = makeHDCarPaint(0xF59E0B, 0.45, 0.24, 0.85);
      const hull = buildSculptedHull([
        { z: -2.24, yBot: 0.26, yMid: 0.64, yTop: 0.84, wBot: 0.92, wMid: 1.04, wTop: 0.88, crown: 0.03 },
        { z: -1.32, yBot: 0.24, yMid: 0.68, yTop: 0.92, wBot: 0.96, wMid: 1.09, wTop: 0.90, crown: 0.04 },
        { z:  0.10, yBot: 0.24, yMid: 0.64, yTop: 0.86, wBot: 0.92, wMid: 1.02, wTop: 0.86, crown: 0.04 },
        { z:  1.40, yBot: 0.24, yMid: 0.64, yTop: 0.84, wBot: 0.94, wMid: 1.04, wTop: 0.88, crown: 0.04 },
        { z:  2.24, yBot: 0.25, yMid: 0.58, yTop: 0.74, wBot: 0.88, wMid: 0.98, wTop: 0.84, crown: 0.02 }
      ]);
      addM(apex.body, hull, steel);
      realismBase(apex, { width: 2.12, length: 4.64, headX: 0.76, headY: 0.62, headZ: 2.24 });

      [
        { x: 0.98, y: 0.36, z: 1.36, radius: 0.36, flare: 0.14 }, { x: -0.98, y: 0.36, z: 1.36, radius: 0.36, flare: 0.14 },
        { x: 1.02, y: 0.43, z: -1.28, radius: 0.43, flare: 0.18 }, { x: -1.02, y: 0.43, z: -1.28, radius: 0.43, flare: 0.18 }
      ].forEach(fa => addWheelArchAndWell(apex.body, steel, MAT.matteBlack, fa));

      // Armored Push-Bar, Tow Shackles & Roof Amber Strobe Bar
      addM(apex.body, new THREE.BoxGeometry(2.14, 0.16, 0.30), MAT.techArmor, [0, 0.28, 2.28]);
      [-0.78, 0.78].forEach(x => {
        addM(apex.body, new THREE.BoxGeometry(0.12, 0.44, 0.14), MAT.gunmetal, [x, 0.48, 2.34], [-0.18, 0, 0]);
        addM(apex.body, new THREE.TorusGeometry(0.055, 0.018, 8, 16), hazard, [x * 0.75, 0.26, 2.44]);
      });
      addM(apex.body, new THREE.BoxGeometry(1.14, 0.08, 0.12), MAT.orangeGlow, [0, 1.30, 0.18], [0, 0, 0], [1, 1, 1], false);

      cockpit(apex, apex.body, { y: 0.68, z: -0.18, width: 1.26, cageColor: 0xF59E0B, harnessColor: 0xF97316 });
      addSculptedGreenhouse(apex.body, MAT.glass, steel, [
        { z: -1.16, yBot: 0.86, yMid: 0.94, yTop: 1.02, wBot: 0.74, wMid: 0.68, wTop: 0.58, crown: 0.03 },
        { z: -0.58, yBot: 0.86, yMid: 1.06, yTop: 1.24, wBot: 0.76, wMid: 0.70, wTop: 0.60, crown: 0.04 },
        { z:  0.38, yBot: 0.84, yMid: 1.06, yTop: 1.24, wBot: 0.76, wMid: 0.70, wTop: 0.60, crown: 0.04 },
        { z:  0.76, yBot: 0.82, yMid: 0.84, yTop: 0.86, wBot: 0.76, wMid: 0.70, wTop: 0.62, crown: 0.02 }
      ], { zWiper: 0.74, yWiper: 0.86 });
      addPhotorealMirrors(apex, apex.body, steel, MAT.gunmetal, 1.02, 0.88, 0.36, addTurnSignal);

      // Muscle Grille + Twin Projector Headlights + Full-Width Red Tailbar
      addM(apex.body, new THREE.BoxGeometry(1.82, 0.26, 0.08), MAT.grille, [0, 0.58, 2.24]);
      [-0.76, 0.76].forEach(x => {
        const s = x > 0 ? 1 : -1;
        addProjectorHeadlight(apex.body, MAT.matteBlack, MAT.headlight, MAT.orangeGlow, clearLensMat, s, [x, 0.62, 2.24], [0, 0, 0], 1.0);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.48, 2.28], [0.22, 0.036, 0.045]);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.56, -2.26], [0.24, 0.045, 0.045]);
      });
      addM(apex.body, new THREE.BoxGeometry(1.88, 0.10, 0.08), MAT.taillight, [0, 0.66, -2.24], [0, 0, 0], [1, 1, 1], false);

      // Side-Exit Quad Chrome Pipes
      [-1.04, 1.04].forEach(x => {
        [-0.22, -0.50].forEach(z => {
          addExhaustTip(apex.body, MAT.chrome, heatBlueMat, boreMat, [x, 0.28, z], [0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0], 0.056, 0.24);
          const fl = createShockDiamondFlame(0xff5500, 0.95, 0.08, 2);
          fl.position.set(x + (x > 0 ? 0.12 : -0.12), 0.28, z);
          fl.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
          apex.body.add(fl); apex.flames.push(fl);
        });
      });

      // Towering Chrome Roots Supercharger Blower + Spinning Pulley + Opening Red Butterfly Valves
      const blower = new THREE.Group(); blower.position.set(0, 0.96, 1.24); apex.body.add(blower);
      addM(blower, new THREE.BoxGeometry(0.58, 0.36, 0.74), MAT.chrome);
      const pulley = addM(blower, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16), MAT.gunmetal, [0, -0.02, 0.40], [Math.PI / 2, 0, 0]);
      const valves = [];
      [-0.18, 0, 0.18].forEach(x => valves.push(addM(blower, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 16), MAT.redGlow, [x, 0.12, 0.38], [Math.PI / 2, 0, 0])));

      const podL = new THREE.Group(); podL.position.set(0.92, 0.56, -1.55); apex.body.add(podL);
      const podR = new THREE.Group(); podR.position.set(-0.92, 0.56, -1.55); apex.body.add(podR);
      [podL, podR].forEach(pd => {
        const c = new THREE.CylinderGeometry(0.14, 0.16, 0.72, 14); c.rotateX(Math.PI / 2);
        addM(pd, c, MAT.techArmor);
        const fl = createShockDiamondFlame(0xff4500, 2.0, 0.17, 4);
        fl.position.set(0, 0, -0.40);
        pd.add(fl); apex.flames.push(fl);
      });
      const wheelieBar = new THREE.Group(); wheelieBar.position.set(0, 0.28, -2.18); apex.body.add(wheelieBar);
      [-0.38, 0.38].forEach(x => addM(wheelieBar, new THREE.BoxGeometry(0.05, 0.05, 0.92), MAT.gunmetal, [x, -0.08, -0.46]));
      addM(wheelieBar, new THREE.CylinderGeometry(0.08, 0.08, 0.10, 16), MAT.tire, [0, -0.14, -0.88], [0, 0, Math.PI / 2]);

      [
        { pos: [0.98, 0.36, 1.36], front: true, left: true },
        { pos: [-0.98, 0.36, 1.36], front: true, left: false },
        { pos: [1.02, 0.43, -1.28], front: false, left: true },
        { pos: [-1.02, 0.43, -1.28], front: false, left: false }
      ].forEach(ws => {
        const w = wheel({ radius: ws.front ? 0.36 : 0.43, width: ws.front ? 0.29 : 0.44, spokeCount: 5, style: 'split', rimMat: MAT.chrome, caliperColor: 0xF97316, isLeft: ws.left, springColor: 0xF59E0B });
        w.assembly.position.set(...ws.pos);
        apex.group.add(w.assembly);
        apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
        if (ws.front) apex.frontSteerPivots.push(w.pivot);
      });
      apex.update = (dt, t, st, m) => {
        pulley.rotation.z += 0.15 + m * 0.7;
        valves.forEach(v => { v.rotation.x = Math.PI / 2 + m * 1.35; });
        podL.position.x = 0.92 + m * 0.32;
        podR.position.x = -0.92 - m * 0.32;
        wheelieBar.rotation.x = -0.68 + m * 0.68;
      };
      return apex;
    }

    // -------------------------------------------------------------------------
    // 07. ZEPHYR H7 — Ceramic Pearl Futuristic Mag-Lev Hyper-Concept
    // -------------------------------------------------------------------------
    function buildCar07() {
      const apex = createCarBase();
      const ceramic = makeHDCarPaint(0xF8FAFC, 0.32, 0.08, 1.0);
      const hull = buildSculptedHull([
        { z: -2.18, yBot: 0.32, yMid: 0.50, yTop: 0.62, wBot: 0.56, wMid: 0.78, wTop: 0.56, crown: 0.05 },
        { z: -1.15, yBot: 0.26, yMid: 0.54, yTop: 0.80, wBot: 0.70, wMid: 0.92, wTop: 0.68, crown: 0.06 },
        { z:  0.15, yBot: 0.26, yMid: 0.52, yTop: 0.74, wBot: 0.72, wMid: 0.90, wTop: 0.66, crown: 0.06 },
        { z:  1.45, yBot: 0.26, yMid: 0.48, yTop: 0.64, wBot: 0.68, wMid: 0.86, wTop: 0.60, crown: 0.05 },
        { z:  2.36, yBot: 0.28, yMid: 0.38, yTop: 0.44, wBot: 0.42, wMid: 0.56, wTop: 0.36, crown: 0.03 }
      ]);
      addM(apex.body, hull, ceramic);
      realismBase(apex, { width: 2.02, length: 4.56, headX: 0.62, headY: 0.42, headZ: 2.24 });

      cockpit(apex, apex.body, { y: 0.56, z: 0.14, width: 1.00, cageColor: 0x06B6D4, harnessColor: 0x22d3ee });
      addSculptedGreenhouse(apex.body, MAT.glassCyan, MAT.titanium, [
        { z: -0.76, yBot: 0.74, yMid: 0.84, yTop: 0.96, wBot: 0.56, wMid: 0.50, wTop: 0.36, crown: 0.05 },
        { z: -0.20, yBot: 0.72, yMid: 0.90, yTop: 1.07, wBot: 0.58, wMid: 0.54, wTop: 0.42, crown: 0.06 },
        { z:  0.48, yBot: 0.68, yMid: 0.88, yTop: 1.04, wBot: 0.58, wMid: 0.52, wTop: 0.40, crown: 0.05 },
        { z:  1.12, yBot: 0.62, yMid: 0.66, yTop: 0.69, wBot: 0.54, wMid: 0.46, wTop: 0.32, crown: 0.02 }
      ], { wipers: false });

      [-0.84, 0.84].forEach(x => {
        const s = x > 0 ? 1 : -1;
        addM(apex.body, new THREE.BoxGeometry(0.045, 0.045, 2.50), MAT.cyanGlow, [x, 0.46, 0], [0, 0, 0], [1, 1, 1], false);
        addProjectorHeadlight(apex.body, MAT.matteBlack, MAT.headlight, MAT.cyanGlow, clearLensMat, s, [s * 0.60, 0.42, 2.18], [0.12, s * 0.25, 0], 0.88);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [s * 0.66, 0.38, 2.28], [0.22, 0.028, 0.04]);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [s * 0.66, 0.52, -2.18], [0.22, 0.028, 0.04]);
      });
      addM(apex.body, new THREE.BoxGeometry(1.42, 0.032, 0.06), MAT.cyanGlow, [0, 0.58, -2.18], [0, 0, 0], [1, 1, 1], false);

      const crystalL = new THREE.Group(); crystalL.position.set(0.36, 0.90, -1.15); apex.body.add(crystalL);
      const crystalR = new THREE.Group(); crystalR.position.set(-0.36, 0.90, -1.15); apex.body.add(crystalR);
      addM(crystalL, new THREE.BoxGeometry(0.38, 0.055, 0.98), ceramic, [-0.16, 0, 0]);
      addM(crystalR, new THREE.BoxGeometry(0.38, 0.055, 0.98), ceramic, [0.16, 0, 0]);
      const gyro1 = addM(apex.body, new THREE.TorusGeometry(0.24, 0.024, 10, 26), MAT.cyanGlow, [0, 0.84, -1.15]);
      const gyro2 = addM(apex.body, new THREE.TorusGeometry(0.16, 0.024, 10, 26), MAT.headlight, [0, 0.84, -1.15]);
      [-0.44, 0.44].forEach(x => {
        const fl = createShockDiamondFlame(0x22d3ee, 1.9, 0.16, 5);
        fl.position.set(x, 0.48, -2.20);
        apex.body.add(fl); apex.flames.push(fl);
      });
      const floorRing = addM(apex.group, new THREE.RingGeometry(1.18, 1.44, 40), new THREE.MeshBasicMaterial({
        color: 0x22d3ee, transparent: true, opacity: 0.0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
      }), [0, 0.16, 0], [-Math.PI / 2, 0, 0], [1, 1, 1], false);

      const wheelArms = [];
      [
        { pos: [1.02, 0.36, 1.36], front: true, left: true },
        { pos: [-1.02, 0.36, 1.36], front: true, left: false },
        { pos: [1.04, 0.36, -1.30], front: false, left: true },
        { pos: [-1.04, 0.36, -1.30], front: false, left: false }
      ].forEach(ws => {
        const arm = new THREE.Group(); arm.position.set(...ws.pos); apex.body.add(arm);
        const w = wheel({ radius: 0.36, width: 0.27, style: 'turbofan', rimMat: MAT.titanium, caliperColor: 0x06B6D4, accentRingColor: 0x22d3ee, isLeft: ws.left, showSuspension: false });
        arm.add(w.assembly);
        wheelArms.push({ arm, w, baseX: ws.pos[0], left: ws.left });
        apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
        if (ws.front) apex.frontSteerPivots.push(w.pivot);
      });
      apex.update = (dt, t, st, m, turnAmt, driftDir) => {
        apex.body.position.y = m * (0.64 + Math.sin(t * 4.5) * 0.06) + (driftDir !== 0 ? 0.28 : 0);
        wheelArms.forEach(wa => {
          const s = wa.left ? 1 : -1;
          wa.arm.position.x = wa.baseX + s * m * 0.26;
          wa.w.pivot.rotation.z = m * (s * Math.PI / 2);
        });
        crystalL.rotation.z = -m * 0.78;
        crystalR.rotation.z = m * 0.78;
        gyro1.position.y = 0.84 + m * 0.32; gyro1.rotation.x += 0.08 + m * 0.35; gyro1.rotation.y += 0.06 + m * 0.28;
        gyro2.position.y = 0.84 + m * 0.32; gyro2.rotation.y -= 0.1 + m * 0.45;
        floorRing.material.opacity = m * (0.55 + Math.sin(t * 14) * 0.2);
        floorRing.scale.setScalar(0.85 + m * (0.35 + Math.sin(t * 8) * 0.08));
      };
      return apex;
    }

    // -------------------------------------------------------------------------
    // 08. GRAVEL FANG B — Group-B Championship WRC Widebody Rally Monster
    // -------------------------------------------------------------------------
    function buildCar08() {
      const apex = createCarBase();
      const white = makeHDCarPaint(0xF8FAFC, 0.28, 0.14, 0.98);
      const red = makeHDCarPaint(0xDC2626, 0.52, 0.16, 0.95);
      const blue = makeHDCarPaint(0x1D4ED8, 0.52, 0.16, 0.95);
      const hull = buildSculptedHull([
        { z: -2.06, yBot: 0.28, yMid: 0.66, yTop: 0.90, wBot: 0.88, wMid: 1.02, wTop: 0.84, crown: 0.03 },
        { z: -1.16, yBot: 0.26, yMid: 0.68, yTop: 0.92, wBot: 0.94, wMid: 1.08, wTop: 0.88, crown: 0.04 },
        { z:  0.10, yBot: 0.26, yMid: 0.64, yTop: 0.88, wBot: 0.88, wMid: 0.98, wTop: 0.84, crown: 0.04 },
        { z:  1.18, yBot: 0.26, yMid: 0.66, yTop: 0.86, wBot: 0.94, wMid: 1.06, wTop: 0.86, crown: 0.04 },
        { z:  2.06, yBot: 0.28, yMid: 0.56, yTop: 0.76, wBot: 0.84, wMid: 0.96, wTop: 0.80, crown: 0.03 }
      ]);
      addM(apex.body, hull, white);
      realismBase(apex, { width: 2.08, length: 4.18, headX: 0.70, headY: 0.64, headZ: 2.02 });

      // Iconic Red/Blue Motorsport Livery Stripes + Box-Flared Rally Arches + Mudflaps
      addM(apex.body, new THREE.BoxGeometry(1.98, 0.075, 3.84), red, [0, 0.48, 0]);
      addM(apex.body, new THREE.BoxGeometry(2.00, 0.05, 3.84), blue, [0, 0.41, 0]);
      [
        { x: 0.98, y: 0.38, z: 1.18, radius: 0.38, flare: 0.16 }, { x: -0.98, y: 0.38, z: 1.18, radius: 0.38, flare: 0.16 },
        { x: 0.98, y: 0.38, z: -1.16, radius: 0.38, flare: 0.16 }, { x: -0.98, y: 0.38, z: -1.16, radius: 0.38, flare: 0.16 }
      ].forEach(fa => {
        addWheelArchAndWell(apex.body, white, MAT.matteBlack, fa);
        addM(apex.body, new THREE.BoxGeometry(0.28, 0.24, 0.03), red, [fa.x, 0.22, fa.z - 0.46]);
      });

      // Aluminum Skidplate + Front Tow Loops + 4-Pod Carbon Hood Rally Light Bar
      addM(apex.body, new THREE.BoxGeometry(1.38, 0.06, 0.58), MAT.titanium, [0, 0.24, 1.98], [-0.32, 0, 0]);
      [-0.42, 0.42].forEach(x => addM(apex.body, new THREE.TorusGeometry(0.05, 0.016, 8, 14), red, [x, 0.34, 2.12]));
      const spotBeams = [];
      [-0.42, -0.14, 0.14, 0.42].forEach(x => {
        addM(apex.body, new THREE.BoxGeometry(0.22, 0.20, 0.16), MAT.carbon, [x, 0.86, 1.92]);
        const lens = new THREE.CylinderGeometry(0.085, 0.085, 0.06, 16); lens.rotateX(Math.PI / 2);
        addM(apex.body, lens, MAT.headlight, [x, 0.86, 1.99], [0, 0, 0], [1, 1, 1], false);
        const beam = addM(apex.body, new THREE.ConeGeometry(0.45, 2.8, 12, 1, true), new THREE.MeshBasicMaterial({
          color: 0xfff8dc, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        }), [x, 0.82, 3.38], [-Math.PI / 2, 0, 0], [1, 1, 1], false);
        spotBeams.push(beam);
      });

      // WRC Bi-Plane Roof Wing + Rally Greenhouse + Roof Scoops
      const wing = new THREE.Group(); wing.position.set(0, 1.38, -1.86); apex.body.add(wing);
      [-0.84, 0, 0.84].forEach(x => addM(wing, new THREE.BoxGeometry(0.05, 0.48, 0.50), white, [x, 0, 0]));
      addM(wing, new THREE.BoxGeometry(1.76, 0.045, 0.42), MAT.carbon, [0, 0.18, 0]);
      addM(wing, new THREE.BoxGeometry(1.76, 0.04, 0.32), red, [0, -0.06, 0.04]);

      cockpit(apex, apex.body, { y: 0.72, z: -0.14, width: 1.24, cageColor: 0xDC2626, harnessColor: 0x1D4ED8 });
      addSculptedGreenhouse(apex.body, MAT.glass, white, [
        { z: -1.62, yBot: 0.88, yMid: 1.06, yTop: 1.28, wBot: 0.72, wMid: 0.66, wTop: 0.58, crown: 0.04 },
        { z: -0.60, yBot: 0.88, yMid: 1.12, yTop: 1.34, wBot: 0.76, wMid: 0.70, wTop: 0.60, crown: 0.04 },
        { z:  0.42, yBot: 0.86, yMid: 1.12, yTop: 1.34, wBot: 0.76, wMid: 0.70, wTop: 0.60, crown: 0.04 },
        { z:  0.90, yBot: 0.84, yMid: 0.86, yTop: 0.88, wBot: 0.76, wMid: 0.70, wTop: 0.62, crown: 0.02 }
      ], { zWiper: 0.86, yWiper: 0.88 });
      addPhotorealMirrors(apex, apex.body, red, MAT.carbon, 0.96, 0.94, 0.52, addTurnSignal);

      [-0.74, 0.74].forEach(x => {
        const s = x > 0 ? 1 : -1;
        addProjectorHeadlight(apex.body, MAT.matteBlack, MAT.headlight, MAT.headlight, clearLensMat, s, [x, 0.64, 2.04], [0, 0, 0], 0.9);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.56, 2.08], [0.18, 0.042, 0.045]);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.66, -2.08], [0.18, 0.042, 0.045]);
      });
      addM(apex.body, new THREE.BoxGeometry(1.68, 0.10, 0.08), MAT.taillight, [0, 0.74, -2.06], [0, 0, 0], [1, 1, 1], false);
      const scoopL = addM(apex.body, new THREE.BoxGeometry(0.28, 0.10, 0.42), MAT.carbon, [0.30, 1.38, -0.15]);
      const scoopR = addM(apex.body, new THREE.BoxGeometry(0.28, 0.10, 0.42), MAT.carbon, [-0.30, 1.38, -0.15]);
      addExhaustTip(apex.body, MAT.titanium, heatBlueMat, boreMat, [-0.54, 0.34, -2.08], [0, 0, 0], 0.064, 0.22);
      const rallyFlame = createShockDiamondFlame(0xf97316, 1.6, 0.14, 4);
      rallyFlame.position.set(-0.54, 0.34, -2.18);
      apex.body.add(rallyFlame); apex.flames.push(rallyFlame);

      [
        { pos: [0.98, 0.38, 1.18], front: true, left: true },
        { pos: [-0.98, 0.38, 1.18], front: true, left: false },
        { pos: [0.98, 0.38, -1.16], front: false, left: true },
        { pos: [-0.98, 0.38, -1.16], front: false, left: false }
      ].forEach(ws => {
        const w = wheel({ radius: 0.38, width: 0.31, style: 'turbofan', rimMat: white, caliperColor: 0xDC2626, isLeft: ws.left, springColor: 0xDC2626 });
        w.assembly.position.set(...ws.pos);
        apex.group.add(w.assembly);
        apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
        if (ws.front) apex.frontSteerPivots.push(w.pivot);
      });
      apex.update = (dt, t, st, m, turnAmt, driftDir) => {
        scoopL.rotation.x = -m * 0.42;
        scoopR.rotation.x = -m * 0.42;
        spotBeams.forEach(b => { b.material.opacity = 0.08 + m * 0.22; });
        apex.body.position.y = -m * 0.10 + (driftDir !== 0 ? Math.abs(Math.sin(t * 14)) * 0.09 : 0);
      };
      return apex;
    }

    // -------------------------------------------------------------------------
    // 09. SOLARIS LUMIÈRE — Piano Obsidian & Rose-Gold Ultra-Luxury Longtail GT
    // -------------------------------------------------------------------------
    function buildCar09() {
      const apex = createCarBase();
      const obsidian = makeHDCarPaint(0x10131C, 0.80, 0.08, 1.0);
      const hull = buildSculptedHull([
        { z: -2.42, yBot: 0.28, yMid: 0.54, yTop: 0.68, wBot: 0.72, wMid: 0.90, wTop: 0.68, crown: 0.04 },
        { z: -1.48, yBot: 0.22, yMid: 0.60, yTop: 0.86, wBot: 0.88, wMid: 1.04, wTop: 0.82, crown: 0.06 },
        { z: -0.25, yBot: 0.22, yMid: 0.56, yTop: 0.80, wBot: 0.88, wMid: 1.00, wTop: 0.78, crown: 0.05 },
        { z:  1.00, yBot: 0.22, yMid: 0.56, yTop: 0.78, wBot: 0.88, wMid: 1.01, wTop: 0.80, crown: 0.06 },
        { z:  1.72, yBot: 0.22, yMid: 0.54, yTop: 0.72, wBot: 0.86, wMid: 1.00, wTop: 0.78, crown: 0.05 },
        { z:  2.46, yBot: 0.24, yMid: 0.44, yTop: 0.54, wBot: 0.68, wMid: 0.82, wTop: 0.62, crown: 0.03 }
      ]);
      addM(apex.body, hull, obsidian);
      realismBase(apex, { width: 2.08, length: 4.94, headX: 0.74, headY: 0.50, headZ: 2.38 });

      [
        { x: 0.96, y: 0.37, z: 1.56, radius: 0.37 }, { x: -0.96, y: 0.37, z: 1.56, radius: 0.37 },
        { x: 0.96, y: 0.37, z: -1.48, radius: 0.37 }, { x: -0.96, y: 0.37, z: -1.48, radius: 0.37 }
      ].forEach(fa => addWheelArchAndWell(apex.body, obsidian, MAT.matteBlack, fa));

      // Sweeping Rose-Gold Trim + Illuminated Diamond Pantheon Grille
      [-0.98, 0.98].forEach(x => addM(apex.body, new THREE.BoxGeometry(0.038, 0.038, 3.85), MAT.roseGold, [x, 0.56, 0]));
      for (let i = -3; i <= 3; i++) addM(apex.body, new THREE.BoxGeometry(0.025, 0.24, 0.04), MAT.goldGlow, [i * 0.18, 0.38, 2.44], [0, 0, i % 2 === 0 ? 0.35 : -0.35], [1, 1, 1], false);

      cockpit(apex, apex.body, { y: 0.60, z: -0.14, width: 1.22, cageColor: 0xe5a98a, harnessColor: 0xd9a848 });
      addSculptedGreenhouse(apex.body, MAT.glass, MAT.roseGold, [
        { z: -1.16, yBot: 0.80, yMid: 0.88, yTop: 0.96, wBot: 0.68, wMid: 0.62, wTop: 0.48, crown: 0.04 },
        { z: -0.52, yBot: 0.78, yMid: 0.96, yTop: 1.14, wBot: 0.70, wMid: 0.64, wTop: 0.52, crown: 0.05 },
        { z:  0.34, yBot: 0.76, yMid: 0.96, yTop: 1.12, wBot: 0.70, wMid: 0.64, wTop: 0.52, crown: 0.05 },
        { z:  0.88, yBot: 0.74, yMid: 0.77, yTop: 0.79, wBot: 0.68, wMid: 0.60, wTop: 0.48, crown: 0.02 }
      ], { zWiper: 0.82, yWiper: 0.78 });
      addPhotorealMirrors(apex, apex.body, MAT.roseGold, MAT.carbon, 0.98, 0.80, 0.42, addTurnSignal);

      // Full-Width Crystal Headlight Blade & Gold Rear Horizon Blade
      addM(apex.body, new THREE.BoxGeometry(1.66, 0.032, 0.06), MAT.headlight, [0, 0.50, 2.44], [0, 0, 0], [1, 1, 1], false);
      addM(apex.body, new THREE.BoxGeometry(1.74, 0.032, 0.06), MAT.goldGlow, [0, 0.60, -2.40], [0, 0, 0], [1, 1, 1], false);
      [-0.78, 0.78].forEach(x => {
        const s = x > 0 ? 1 : -1;
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.42, 2.45], [0.22, 0.028, 0.035]);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.52, -2.41], [0.22, 0.028, 0.035]);
      });

      // Blooming Rose-Gold Lotus Deck + Levitating Solar Core & Gyro Rings
      const lotusGroup = new THREE.Group(); lotusGroup.position.set(0, 0.76, -1.78); apex.body.add(lotusGroup);
      const petals = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const pPivot = new THREE.Group(); pPivot.rotation.y = a;
        addM(pPivot, new THREE.BoxGeometry(0.24, 0.038, 0.82), MAT.roseGold, [0, 0, 0.38]);
        lotusGroup.add(pPivot); petals.push(pPivot);
      }
      const sunCore = addM(lotusGroup, new THREE.OctahedronGeometry(0.24, 2), MAT.goldGlow, [0, 0.05, 0]);
      const ring1 = addM(lotusGroup, new THREE.TorusGeometry(0.44, 0.020, 10, 28), MAT.goldGlow, [0, 0.25, 0], [Math.PI / 2, 0, 0]);
      const ring2 = addM(lotusGroup, new THREE.TorusGeometry(0.34, 0.018, 10, 28), MAT.roseGold, [0, 0.25, 0], [0, Math.PI / 2, 0]);
      addExhaustTip(apex.body, MAT.roseGold, heatBlueMat, boreMat, [0, 0.44, -2.42], [0, 0, 0], 0.11, 0.24);
      const gtFlame = createShockDiamondFlame(0xfde047, 1.75, 0.16, 4);
      gtFlame.position.set(0, 0.44, -2.48);
      apex.body.add(gtFlame); apex.flames.push(gtFlame);

      [
        { pos: [0.96, 0.37, 1.56], front: true, left: true },
        { pos: [-0.96, 0.37, 1.56], front: true, left: false },
        { pos: [0.96, 0.37, -1.48], front: false, left: true },
        { pos: [-0.96, 0.37, -1.48], front: false, left: false }
      ].forEach(ws => {
        const w = wheel({ radius: 0.37, width: 0.29, spokeCount: 6, style: 'yspoke', rimMat: MAT.roseGold, caliperColor: 0xd9a848, isLeft: ws.left, springColor: 0xe5a98a });
        w.assembly.position.set(...ws.pos);
        apex.group.add(w.assembly);
        apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
        if (ws.front) apex.frontSteerPivots.push(w.pivot);
        else apex.rearSteerPivots.push(w.pivot);
      });
      apex.update = (dt, t, st, m) => {
        petals.forEach(p => { p.rotation.x = -0.15 - m * 0.78; });
        sunCore.position.y = 0.05 + m * 0.60; sunCore.rotation.y += 0.08 + m * 0.28; sunCore.scale.setScalar(0.2 + m * 1.05);
        ring1.position.y = 0.05 + m * 0.60; ring1.rotation.x = Math.PI / 2 + Math.sin(t * 3) * 0.4; ring1.scale.setScalar(0.01 + m * 1.15);
        ring2.position.y = 0.05 + m * 0.60; ring2.rotation.y += 0.12 + m * 0.3; ring2.scale.setScalar(0.01 + m * 1.15);
      };
      return apex;
    }

    // -------------------------------------------------------------------------
    // 10. TITAN MANTIS 6X — Tactical Armored 6x6 Extreme Baja Trophy-Hypertruck
    // -------------------------------------------------------------------------
    function buildCar10() {
      const apex = createCarBase();
      const titanium = makeHDCarPaint(0x4A5260, 0.74, 0.26, 0.55);
      const orange = makeHDCarPaint(0xEA580C, 0.56, 0.18, 0.90);
      const hull = buildSculptedHull([
        { z: -2.40, yBot: 0.36, yMid: 0.72, yTop: 0.94, wBot: 0.68, wMid: 0.80, wTop: 0.66, crown: 0.03 },
        { z: -0.95, yBot: 0.34, yMid: 0.76, yTop: 1.04, wBot: 0.72, wMid: 0.84, wTop: 0.68, crown: 0.04 },
        { z:  0.40, yBot: 0.34, yMid: 0.76, yTop: 1.00, wBot: 0.72, wMid: 0.84, wTop: 0.70, crown: 0.04 },
        { z:  1.70, yBot: 0.34, yMid: 0.74, yTop: 0.94, wBot: 0.70, wMid: 0.82, wTop: 0.66, crown: 0.04 },
        { z:  2.42, yBot: 0.36, yMid: 0.62, yTop: 0.76, wBot: 0.66, wMid: 0.78, wTop: 0.62, crown: 0.02 }
      ]);
      addM(apex.body, hull, titanium);
      realismBase(apex, { width: 2.18, length: 4.96, headX: 0.58, headY: 0.68, headZ: 2.38 });

      // External Tubular Steel Exo-Cage + Skid Bumper + Roof LED Light Bar
      [-0.74, 0.74].forEach(x => {
        const exo = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x, 0.76, 1.08),
          new THREE.Vector3(x, 1.24, 0.55),
          new THREE.Vector3(x, 1.26, -1.25),
          new THREE.Vector3(x, 0.88, -2.26)
        ]);
        addM(apex.body, new THREE.TubeGeometry(exo, 16, 0.034, 8, false), MAT.gunmetal);
      });
      addM(apex.body, new THREE.BoxGeometry(1.68, 0.18, 0.28), MAT.techArmor, [0, 0.42, 2.44]);
      addM(apex.body, new THREE.BoxGeometry(0.98, 0.08, 0.12), MAT.headlight, [0, 1.38, 0.34], [0, 0, 0], [1, 1, 1], false);

      cockpit(apex, apex.body, { y: 0.68, z: 0.16, width: 0.96, singleSeat: true, cageColor: 0xEA580C, harnessColor: 0xF59E0B });
      addSculptedGreenhouse(apex.body, MAT.glass, MAT.gunmetal, [
        { z: -0.58, yBot: 0.94, yMid: 1.12, yTop: 1.32, wBot: 0.60, wMid: 0.56, wTop: 0.48, crown: 0.03 },
        { z:  0.26, yBot: 0.94, yMid: 1.14, yTop: 1.34, wBot: 0.60, wMid: 0.56, wTop: 0.48, crown: 0.03 },
        { z:  0.86, yBot: 0.92, yMid: 0.96, yTop: 1.00, wBot: 0.60, wMid: 0.54, wTop: 0.46, crown: 0.02 }
      ], { zWiper: 0.80, yWiper: 0.96 });
      addPhotorealMirrors(apex, apex.body, orange, MAT.gunmetal, 0.88, 0.98, 0.62, addTurnSignal);

      [-0.58, 0.58].forEach(x => {
        const s = x > 0 ? 1 : -1;
        addProjectorHeadlight(apex.body, MAT.matteBlack, MAT.headlight, MAT.orangeGlow, clearLensMat, s, [x, 0.68, 2.38], [0, 0, 0], 0.92);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.56, 2.42], [0.20, 0.044, 0.045]);
        addTurnSignal(apex, apex.body, s > 0 ? 'left' : 'right', [x, 0.64, -2.42], [0.20, 0.044, 0.045]);
      });
      addM(apex.body, new THREE.BoxGeometry(1.42, 0.08, 0.06), MAT.taillight, [0, 0.74, -2.41], [0, 0, 0], [1, 1, 1], false);

      // Deploying Rear Armored Rocket Bay Hatches + Twin Heavy Thruster Pods
      const hatchL = new THREE.Group(); hatchL.position.set(0.56, 1.08, -1.28); apex.body.add(hatchL);
      const hatchR = new THREE.Group(); hatchR.position.set(-0.56, 1.08, -1.28); apex.body.add(hatchR);
      addM(hatchL, new THREE.BoxGeometry(0.56, 0.10, 1.56), MAT.techArmor, [-0.22, 0, 0]);
      addM(hatchR, new THREE.BoxGeometry(0.56, 0.10, 1.56), MAT.techArmor, [0.22, 0, 0]);
      const rocketGroup = new THREE.Group(); rocketGroup.position.set(0, 0.98, -1.96); apex.body.add(rocketGroup);
      [-0.44, 0.44].forEach(x => {
        const pod = new THREE.CylinderGeometry(0.18, 0.22, 0.88, 16); pod.rotateX(Math.PI / 2);
        addM(rocketGroup, pod, MAT.gunmetal, [x, 0, 0]);
        addExhaustTip(rocketGroup, MAT.titanium, heatBlueMat, boreMat, [x, 0, -0.42], [0, 0, 0], 0.16, 0.18);
        const fl = createShockDiamondFlame(0xf59e0b, 2.2, 0.20, 5);
        fl.position.set(x, 0, -0.50);
        rocketGroup.add(fl); apex.flames.push(fl);
      });

      [
        { pos: [0.98, 0.38, 1.66], r: 0.38, w: 0.33, left: true, role: 'front' },
        { pos: [-0.98, 0.38, 1.66], r: 0.38, w: 0.33, left: false, role: 'front' },
        { pos: [1.02, 0.42, -0.18], r: 0.42, w: 0.37, left: true, role: 'mid' },
        { pos: [-1.02, 0.42, -0.18], r: 0.42, w: 0.37, left: false, role: 'mid' },
        { pos: [1.06, 0.46, -1.64], r: 0.46, w: 0.43, left: true, role: 'rear' },
        { pos: [-1.06, 0.46, -1.64], r: 0.46, w: 0.43, left: false, role: 'rear' }
      ].forEach(ws => {
        const w = wheel({ radius: ws.r, width: ws.w, spokeCount: 6, style: 'split', rimMat: MAT.gunmetal, caliperColor: 0xEA580C, isLeft: ws.left, springColor: 0xEA580C, offroad: true });
        w.assembly.position.set(...ws.pos);
        apex.group.add(w.assembly);
        apex.wheels.push(w); apex.brakeDiscs.push(w.rotorMat);
        if (ws.role === 'front') apex.frontSteerPivots.push(w.pivot);
        if (ws.role === 'rear') apex.rearSteerPivots.push(w.pivot);
      });
      apex.update = (dt, t, st, m) => {
        hatchL.rotation.z = -m * 0.92;
        hatchR.rotation.z = m * 0.92;
        rocketGroup.position.z = -1.96 - m * 0.46;
        rocketGroup.position.y = 0.98 + m * 0.16;
        apex.body.position.y = -m * 0.09;
      };
      return apex;
    }

    return {
      builders: [
        buildCar01, buildCar02, buildCar03, buildCar04, buildCar05,
        buildCar06, buildCar07, buildCar08, buildCar09, buildCar10
      ],
      headlightConeMat,
      contactShadowMat,
      sharedExtraMats: [heatBlueMat, boreMat, clearLensMat, contactShadowMat, headlightConeMat, _wheelWellMat]
    };
  }

  /* =========================================================================
     5. PHOTOREALISTIC LUXURY UNDERGROUND PENTHOUSE GARAGE SHOWROOM
     ========================================================================= */
  function buildPhotorealGarage(garageStage, APEX_PBR) {
    // Clear any existing children safely
    while (garageStage.children.length > 0) garageStage.remove(garageStage.children[0]);

    // 1) Vast Polished Reflective Epoxy-Concrete Showroom Floor
    const floorSuite = window.ApexFX.createShowroomFloorPBR();
    const showroomFloorMat = new THREE.MeshStandardMaterial({
      map: floorSuite.map,
      roughnessMap: floorSuite.roughnessMap,
      roughness: 0.42,
      metalness: 0.35,
      envMapIntensity: 1.5
    });
    const bigFloor = new THREE.Mesh(new THREE.CircleGeometry(26, 64), showroomFloorMat);
    bigFloor.rotation.x = -Math.PI / 2;
    bigFloor.position.y = -0.22;
    bigFloor.receiveShadow = true;
    garageStage.add(bigFloor);

    // 2) Machined Brushed-Steel Turntable Platform + Beveled Rim + Dual Glowing Rings
    const platMat = new THREE.MeshStandardMaterial({ color: 0x0f1522, roughness: 0.18, metalness: 0.68, envMapIntensity: 1.6 });
    const rimMetalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.22, metalness: 0.92 });
    const gPlatform = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.9, 0.24, 64), platMat);
    gPlatform.position.y = -0.12;
    gPlatform.receiveShadow = true;
    garageStage.add(gPlatform);

    const rimBevel = new THREE.Mesh(new THREE.TorusGeometry(5.55, 0.08, 12, 64), rimMetalMat);
    rimBevel.rotation.x = Math.PI / 2;
    rimBevel.position.y = -0.02;
    garageStage.add(rimBevel);

    const gRingMat = new THREE.MeshStandardMaterial({
      color: 0x00F5D4, emissive: 0x00F5D4, emissiveIntensity: 2.2, roughness: 0.2
    });
    const gRing = new THREE.Mesh(new THREE.RingGeometry(4.62, 4.78, 72), gRingMat);
    gRing.rotation.x = -Math.PI / 2;
    gRing.position.y = 0.012;
    garageStage.add(gRing);

    const gOuterRing = new THREE.Mesh(
      new THREE.RingGeometry(5.38, 5.48, 72),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.5, roughness: 0.2 })
    );
    gOuterRing.rotation.x = -Math.PI / 2;
    gOuterRing.position.y = 0.012;
    garageStage.add(gOuterRing);

    // 3) Curved Architectural Dark Concrete Showroom Rotunda Wall + Vertical Ribbed Slats
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x0d121d, roughness: 0.72, metalness: 0.25, side: THREE.BackSide });
    const wallCyl = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 12.5, 48, 1, true), wallMat);
    wallCyl.position.y = 6.0;
    garageStage.add(wallCyl);

    // Dark ceiling dome
    const ceil = new THREE.Mesh(new THREE.CircleGeometry(20.5, 48), new THREE.MeshStandardMaterial({ color: 0x080b12, roughness: 0.9 }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 12.2;
    garageStage.add(ceil);

    // Architectural Structural Columns + Recessed Vertical LED Accent Bars around the rotunda
    const colGeo = new THREE.BoxGeometry(0.95, 12.2, 0.95);
    const colMat = new THREE.MeshStandardMaterial({ color: 0x161d2c, roughness: 0.45, metalness: 0.55 });
    const stripGeo = new THREE.BoxGeometry(0.14, 9.8, 0.14);
    const stripMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.8 });
    const colCount = 12;
    for (let i = 0; i < colCount; i++) {
      const a = (i / colCount) * Math.PI * 2;
      const cx = Math.cos(a) * 18.8;
      const cz = Math.sin(a) * 18.8;
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(cx, 5.9, cz);
      col.rotation.y = -a;
      garageStage.add(col);
      if (i % 2 === 0) {
        const st = new THREE.Mesh(stripGeo, stripMat);
        st.position.set(Math.cos(a) * 18.2, 5.2, Math.sin(a) * 18.2);
        st.rotation.y = -a;
        garageStage.add(st);
      }
    }

    // 4) Suspended Studio Softbox Ceiling Light Rig (photorealistic studio reflections!)
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x1e2433, roughness: 0.4, metalness: 0.85 });
    const softboxMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f9ff, emissiveIntensity: 2.2, roughness: 0.1, side: THREE.DoubleSide });
    const softboxWarm = new THREE.MeshStandardMaterial({ color: 0xfff5e4, emissive: 0xffe4bc, emissiveIntensity: 1.8, roughness: 0.1, side: THREE.DoubleSide });

    // Overhead main light canopy + inward-tilted angled side softboxes
    const rigPositions = [
      { p: [0, 7.6, 0],     r: [Math.PI / 2, 0, 0],     s: [5.4, 10.2], mat: softboxMat },
      { p: [5.4, 6.3, 0],   r: [Math.PI / 2, 0, -0.44], s: [2.2, 9.2],  mat: softboxWarm },
      { p: [-5.4, 6.3, 0],  r: [Math.PI / 2, 0, 0.44],  s: [2.2, 9.2],  mat: softboxMat }
    ];
    rigPositions.forEach(rp => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(rp.s[0] + 0.3, rp.s[1] + 0.3, 0.18), trussMat);
      frame.position.set(...rp.p);
      frame.rotation.set(...rp.r);
      garageStage.add(frame);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(rp.s[0], rp.s[1]), rp.mat);
      panel.position.set(rp.p[0], rp.p[1] - 0.12, rp.p[2]);
      panel.rotation.set(...rp.r);
      garageStage.add(panel);
    });

    // Subtle volumetric studio light shaft cone descending onto turntable
    const shaftGeo = new THREE.ConeGeometry(6.2, 7.8, 32, 1, true);
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.y = 3.8;
    garageStage.add(shaft);

    // 5) Balanced Studio 3-Point + Accent Lighting
    const gKeyLight = new THREE.PointLight(0xFFF8EC, 2.8, 34, 1.4);
    gKeyLight.position.set(5.5, 6.8, 6.5);
    const gFillLight = new THREE.PointLight(0x60C5FF, 2.0, 32, 1.4);
    gFillLight.position.set(-6.5, 4.2, -4.5);
    const gRimLight = new THREE.PointLight(0xFF8855, 1.8, 30, 1.4);
    gRimLight.position.set(0.5, 4.8, -7.2);
    const gTopSpot = new THREE.PointLight(0xFFFFFF, 1.9, 26, 1.2);
    gTopSpot.position.set(0, 7.2, 0);
    garageStage.add(gKeyLight, gFillLight, gRimLight, gTopSpot);

    return { gRingMat, stripMat, gFillLight };
  }

  window.ApexCarsHD = {
    createCarSystem,
    buildPhotorealGarage,
    buildSculptedHull
  };
})();
