// ==========================================
// MP-02A オッゴ & RB-79 ボール 完全版3Dモデル定義
// ==========================================
const SHARED = {};

function makeExtrude(pts, depth, holes = [], bevel = 0.015) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  holes.forEach(hPts => {
    const hole = new THREE.Path();
    hole.moveTo(hPts[0][0], hPts[0][1]);
    for (let i = 1; i < hPts.length; i++) hole.lineTo(hPts[i][0], hPts[i][1]);
    hole.closePath();
    shape.holes.push(hole);
  });
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function makeHollowTube(outerR, innerR, len, segs = 14) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: segs });
  geo.translate(0, 0, -len / 2);
  return geo;
}

function makeLathe(points2D, segs = 18) {
  return new THREE.LatheGeometry(points2D.map(p => new THREE.Vector2(p[0], p[1])), segs);
}

function makeRecessedBallSphere(radius, segW, segH, holeCenterY, outerR, innerR, recessZ) {
  const geo = new THREE.SphereGeometry(radius, segW, segH);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    if (vz < -0.6) {
      const r = Math.hypot(vx, vy - holeCenterY);
      if (r < outerR) {
        const t = Math.min(1, (outerR - r) / (outerR - innerR));
        const smoothT = t * t * (3 - 2 * t);
        pos.setZ(i, THREE.MathUtils.lerp(vz, recessZ, smoothT));
      }
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function initSharedAssets() {
  SHARED.sphereLow = new THREE.SphereGeometry(1, 7, 7);
  SHARED.smokePoly = new THREE.DodecahedronGeometry(1, 0);
  SHARED.ringGeo = new THREE.RingGeometry(0.68, 1.0, 22);
  SHARED.boxDebris = new THREE.BoxGeometry(0.6, 0.25, 0.8);
  SHARED.flashStar = new THREE.OctahedronGeometry(0.9, 0);
  SHARED.sparkLine = new THREE.BoxGeometry(0.08, 0.08, 1.4);
  SHARED.jetCone = new THREE.ConeGeometry(0.16, 0.9, 6);

  SHARED.projTracerTipGeo = new THREE.SphereGeometry(0.11, 6, 6);
  SHARED.projTracerTailGeo = new THREE.CylinderGeometry(0.09, 0.02, 2.2, 6);
  SHARED.projRocketBodyGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.95, 6);
  SHARED.projRocketHeadGeo = new THREE.ConeGeometry(0.15, 0.38, 6);
  SHARED.projBazookaShellGeo = new THREE.CylinderGeometry(0.15, 0.17, 1.1, 8);
  SHARED.projBazookaHeadGeo = new THREE.ConeGeometry(0.15, 0.42, 8);
  SHARED.projCannonCoreGeo = new THREE.SphereGeometry(0.17, 8, 8);

  SHARED.projBeamCoreGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8);
  SHARED.projBeamAuraGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8);
  SHARED.projVulcanGeo   = new THREE.CylinderGeometry(0.032, 0.032, 1.8, 6);

  SHARED.projWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  SHARED.projBeamAuraMat = new THREE.MeshBasicMaterial({
    color: 0xff33dd, transparent: true, opacity: 0.72,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  SHARED.projVulcanMat = new THREE.MeshBasicMaterial({ color: 0xffdd66 });
  SHARED.projFlameOrange = new THREE.MeshBasicMaterial({ color: 0xff9f43, transparent: true, opacity: 0.9 });
  SHARED.projFlameAmber = new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.9 });
  SHARED.projFlameBazooka = new THREE.MeshBasicMaterial({ color: 0xff7b47, transparent: true, opacity: 0.92 });
  SHARED.projColorMats = {};

  SHARED.oggoBase = new THREE.MeshStandardMaterial({ color: 0x8d783d, roughness: 0.44, metalness: 0.22 });
  SHARED.oggoSub = new THREE.MeshStandardMaterial({ color: 0x715f2e, roughness: 0.52, metalness: 0.24 });
  SHARED.oggoLight = new THREE.MeshStandardMaterial({ color: 0xa48e4c, roughness: 0.42, metalness: 0.2 });
  SHARED.gunmetal = new THREE.MeshStandardMaterial({ color: 0x4b5058, roughness: 0.38, metalness: 0.58 });
  SHARED.darkSteel = new THREE.MeshStandardMaterial({ color: 0x2f3339, roughness: 0.45, metalness: 0.65 });
  SHARED.silver = new THREE.MeshStandardMaterial({ color: 0xcbd3dc, roughness: 0.25, metalness: 0.85 });
  SHARED.monoeyeGlow = new THREE.MeshBasicMaterial({ color: 0xff52b0 });
  SHARED.monoeyeCore = new THREE.MeshBasicMaterial({ color: 0xffffff });
  SHARED.sensorGreen = new THREE.MeshBasicMaterial({ color: 0x4eff99 });
  SHARED.warheadOrange = new THREE.MeshStandardMaterial({ color: 0xe86122, roughness: 0.45, metalness: 0.22 });
  SHARED.warheadRed = new THREE.MeshStandardMaterial({ color: 0xcf2f2f, roughness: 0.45, metalness: 0.25 });

  SHARED.ballBlue = new THREE.MeshStandardMaterial({ color: 0x9cbbe3, roughness: 0.38, metalness: 0.16 });
  SHARED.ballBlueDark = new THREE.MeshStandardMaterial({ color: 0x6f8aad, roughness: 0.45, metalness: 0.22 });
  SHARED.ballMaroon = new THREE.MeshStandardMaterial({ color: 0xa83228, roughness: 0.42, metalness: 0.18, side: THREE.DoubleSide });
  SHARED.ballMaroonDark = new THREE.MeshStandardMaterial({ color: 0x6b1d17, roughness: 0.5, metalness: 0.22 });
  SHARED.ballCannon = new THREE.MeshStandardMaterial({ color: 0x676273, roughness: 0.4, metalness: 0.45 });
  SHARED.ballCannonDark = new THREE.MeshStandardMaterial({ color: 0x484452, roughness: 0.48, metalness: 0.55 });
  SHARED.ballGlass = new THREE.MeshStandardMaterial({ color: 0x1aa685, roughness: 0.06, metalness: 0.25, emissive: 0x0b5746 });

  SHARED.geoCockpitHull = makeExtrude([
    [-0.28,  0.92], [ 0.28,  0.92],
    [ 0.52,  0.66], [ 0.52, -0.78],
    [ 0.38, -0.92], [-0.38, -0.92],
    [-0.52, -0.78], [-0.52,  0.66]
  ], 1.98, [], 0.02);
  SHARED.geoNoseJaw = makeExtrude([[0.0, -0.28], [0.56, -0.06], [0.56, 0.06], [0.0, 0.66]], 0.28, [], 0.02);
  SHARED.geoSubCamBody = makeExtrude([
    [-0.14, -0.16], [0.14, -0.16], [0.18, -0.08], [0.18, 0.1],
    [0.1, 0.18], [-0.1, 0.18], [-0.18, 0.1], [-0.18, -0.08]
  ], 0.68, [], 0.01);
  SHARED.geoCamSideRail = makeExtrude(
    [[-0.22, 0.0], [0.22, 0.0], [0.34, -0.24], [0.24, -0.24], [0.15, -0.07], [-0.22, -0.07]], 0.055, [], 0.006
  );
  SHARED.geoMonoHousing = makeExtrude([[0.0, -0.14], [0.64, -0.02], [0.7, 0.2], [0.0, 0.2]], 0.2, [], 0.01);

  const dShape = new THREE.Shape();
  dShape.moveTo(-0.28, -0.18); dShape.lineTo(0.28, -0.18); dShape.lineTo(0.28, 0.02);
  dShape.absarc(0, 0.02, 0.28, 0, Math.PI, false); dShape.closePath();
  SHARED.geoForearmSolid = new THREE.ExtrudeGeometry(dShape, {
    depth: 1.38, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 14
  });
  SHARED.geoForearmSolid.translate(0, 0, -0.69);

  SHARED.geoForearmFin = makeExtrude([[0.0, 0.0], [0.62, 0.0], [0.22, -0.82], [0.0, -0.82]], 0.15, [], 0.015);
  SHARED.geoClawBlade = makeExtrude(
    [[0.0, 0.0], [0.36, 0.15], [0.92, 0.02], [1.24, -0.04], [1.24, -0.09], [0.88, -0.06], [0.0, -0.05]],
    0.09, [[[0.36, 0.065], [0.78, 0.01], [0.78, -0.03], [0.36, -0.02]]], 0.008
  );
  SHARED.geoRearSkid = makeExtrude([[0, 0], [1.35, 0], [1.35, 0.22], [0.12, 0.28]], 0.7, [], 0.015);
  SHARED.geoPylon = makeExtrude(
    [[-0.32, 0.0], [0.76, 0.0], [0.76, 0.2], [0.28, 0.24], [0.12, 0.56], [0.3, 0.76], [-0.42, 0.76], [-0.24, 0.54], [-0.5, 0.3]],
    0.16, [[[0.08, 0.18], [0.34, 0.18], [0.14, 0.42], [-0.08, 0.42]]], 0.012
  );
  SHARED.geoPodMountShield = makeExtrude(
    [[-0.64, -0.72], [0.64, -0.72], [0.64, 0.62], [0.22, 0.62], [0.12, 0.36], [-0.12, 0.36], [-0.22, 0.62], [-0.64, 0.62]], 0.16, [], 0.015
  );
  SHARED.geoPodMainFrame = makeExtrude(
    [[-0.68, -0.82], [-0.28, -0.82], [-0.18, -0.96], [0.25, -0.96], [0.34, -0.82], [0.78, -0.42],
     [0.82, 0.38], [0.56, 0.88], [-0.05, 0.88], [-0.12, 0.78], [-0.68, 0.78]], 0.34, [], 0.015
  );
  const hexPts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    hexPts.push([Math.cos(a) * 0.76, Math.sin(a) * 0.76]);
  }
  SHARED.geoPodHexPlate = makeExtrude(hexPts, 0.065, [[[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18], [-0.18, 0.18]]], 0.01);
  SHARED.geoPodTubeLong = makeHollowTube(0.165, 0.125, 2.15, 14);
  SHARED.geoBellNozzle = makeLathe([[0.18, -0.25], [0.25, -0.25], [0.26, -0.1], [0.38, 0.26], [0.33, 0.26], [0.22, -0.1], [0.18, -0.2]], 16);
  SHARED.geoBazookaTube = makeLathe([
    [0.14, -2.25], [0.28, -2.25], [0.21, -1.72], [0.20, -0.55], [0.245, -0.45],
    [0.245, 0.45], [0.20, 0.52], [0.20, 1.72], [0.23, 1.78], [0.23, 1.88],
    [0.12, 1.88], [0.12, -1.72], [0.14, -2.25]
  ], 16);
  SHARED.geoBazookaRearNozzle = makeLathe([[0.06, -0.28], [0.09, -0.28], [0.115, 0.28], [0.085, 0.28], [0.06, -0.22]], 12);
  SHARED.geoMgBarrel = makeLathe([
    [0.06, -1.38], [0.10, -1.35], [0.09, -1.12], [0.12, -1.08], [0.075, -1.04],
    [0.075, -0.62], [0.12, -0.58], [0.12, -0.48], [0.14, -0.45], [0.14, 0.35], [0.10, 0.35], [0.10, -1.38]
  ], 12);
  SHARED.geoSturm = makeLathe([
    [0.02, -1.18], [0.08, -1.12], [0.21, -0.82], [0.21, -0.72], [0.08, -0.38],
    [0.075, 1.02], [0.10, 1.10], [0.05, 1.10], [0.05, -0.38], [0.02, -1.18]
  ], 14);

  SHARED.geoBallHullRecessed = makeRecessedBallSphere(1.56, 48, 36, 0.06, 0.50, 0.22, -0.95);
  SHARED.geoBallCanopyFrame = makeExtrude([
    [-0.50, -0.58], [ 0.50, -0.58], [ 0.68, -0.10], [ 0.58,  0.50],
    [ 0.36,  0.62], [ 0.34,  0.74], [ 0.23,  0.74], [ 0.19,  0.60],
    [-0.19,  0.60], [-0.23,  0.74], [-0.34,  0.74], [-0.36,  0.62],
    [-0.58,  0.50], [-0.68, -0.10]
  ], 0.36, [ (() => { const a=[]; for(let i=0;i<28;i++){const t=(i/28)*Math.PI*2; a.push([Math.cos(t)*0.45, Math.sin(t)*0.45]);} return a; })() ], 0);

  const fPos = SHARED.geoBallCanopyFrame.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const fx = fPos.getX(i), fy = fPos.getY(i), fz = fPos.getZ(i);
    const r2 = fx * fx + (fy + 0.06) * (fy + 0.06);
    const zSurf = -Math.sqrt(Math.max(0.25, 1.56 * 1.56 - r2));
    const u = Math.max(0, Math.min(1, (fz + 0.18) / 0.36));
    fPos.setZ(i, THREE.MathUtils.lerp(zSurf - 0.085, zSurf + 0.14, u));
  }
  SHARED.geoBallCanopyFrame.computeVertexNormals();
  SHARED.geoBallCanopyFunnel = new THREE.CylinderGeometry(0.47, 0.24, 0.28, 32, 1, true);

  SHARED.geoBallCannonBarrel = makeLathe([
    [0.075, -3.55], [0.105, -3.55], [0.165, -0.95], [0.165, -0.88],
    [0.21, -0.85], [0.21, 0.55], [0.17, 0.6], [0.17, 0.75],
    [0.22, 0.78], [0.22, 1.05], [0.075, 1.05], [0.075, -3.55]
  ], 16);
  SHARED.geoBallCounterWeight = makeExtrude(
    [[-0.32, 0.28], [0.35, 0.28], [0.46, -0.62], [-0.08, -0.62], [-0.26, -0.2]], 0.42, [], 0.02
  );
  SHARED.geoBallCannonCradle = makeExtrude(
    [[-0.55, 0.0], [0.55, 0.0], [0.42, -0.35], [0.0, -0.48], [-0.42, -0.35]], 0.26, [], 0.015
  );

  SHARED.geoTwinPod = makeExtrude([
    [-0.88, -0.24], [0.25, -0.24], [0.42, -0.18], [0.98, -0.18],
    [0.98, 0.22], [0.36, 0.22], [0.22, 0.28], [-0.72, 0.28], [-0.88, 0.16]
  ], 0.36, [], 0.015);
  SHARED.geoTwinSightFin = makeExtrude(
    [[-0.24, 0.0], [0.16, 0.0], [0.16, 0.34], [0.02, 0.34]],
    0.14, [], 0.01
  );
  SHARED.geoTwinBarrel = makeLathe([
    [0.06, -3.28], [0.115, -3.28], [0.125, -2.55], [0.095, -2.50], [0.095, -2.40],
    [0.085, -2.35], [0.085, -1.45], [0.11, -1.42], [0.11, -1.28], [0.085, -1.25],
    [0.085, -0.22], [0.125, -0.18], [0.125, 0.15], [0.06, 0.15], [0.06, -3.28]
  ], 14);

  SHARED.geoBallThreeHoleBracket = makeExtrude(
    [[-0.22, -0.52], [0.22, -0.52], [0.22, 0.25], [0.14, 0.58], [-0.14, 0.58], [-0.22, 0.25]], 0.16, [], 0.015
  );
  SHARED.geoBallUpperClaw = makeExtrude(
    [[0.0, 0.0], [0.62, 0.0], [0.72, -0.22], [0.66, -0.42], [0.46, -0.32], [0.42, -0.14], [0.0, -0.14]],
    0.34, [], 0.015
  );
  SHARED.geoBallLowerClaw = makeExtrude(
    [[0.0, 0.0], [0.58, -0.02], [0.62, -0.13], [0.0, -0.13]],
    0.3, [], 0.012
  );
  SHARED.geoBallJetFlame = makeLathe([
    [0.01, 0.0], [0.24, -0.18], [0.30, -0.48], [0.24, -0.95], [0.14, -1.55], [0.05, -2.15], [0.0, -2.55]
  ], 16);
  SHARED.geoBallBlastEffect = makeLathe([
    [0.01, 0.0], [0.28, -0.12], [0.36, -0.38], [0.26, -0.68], [0.14, -1.25], [0.06, -2.1], [0.0, -3.2]
  ], 14);
}

// ==========================================
// MP-02A オッゴ 3Dモデル構築
// ==========================================
function createOggoMesh(mainKey, subKey) {
  const root = new THREE.Group();
  const M = SHARED;

  const centerGroup = new THREE.Group();
  const hull = new THREE.Mesh(M.geoCockpitHull, M.oggoBase);
  hull.rotation.x = -Math.PI / 2;
  hull.position.set(0, 0.12, 0.04);
  centerGroup.add(hull);

  const topSlope = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 1.48), M.oggoBase);
  topSlope.position.set(0, 1.12, 0.06);
  const topDeckRing = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.1, 16), M.oggoSub);
  topDeckRing.position.set(0, 1.22, 0.02);
  centerGroup.add(topSlope, topDeckRing);

  const cHatch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12), M.oggoSub);
  cHatch.rotation.x = Math.PI / 2;
  cHatch.position.set(0, 0.24, -0.88);
  const cBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.05), M.oggoLight);
  cBar.position.set(0, 0.24, -0.89);
  const topNotch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.12), M.darkSteel);
  topNotch.position.set(0, 1.05, -0.78);
  centerGroup.add(cHatch, cBar, topNotch);

  [0.36, 0.12].forEach(by => {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 6), M.darkSteel);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(-0.15, by, -0.89);
    centerGroup.add(hole);
  });
  [-0.29, 0.29].forEach(hx => {
    for (let h = 0; h < 4; h++) {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.06), M.oggoSub);
      hinge.position.set(hx, 0.62 - h * 0.34, -0.88);
      centerGroup.add(hinge);
    }
  });

  const noseJaw = new THREE.Mesh(M.geoNoseJaw, M.oggoLight);
  noseJaw.rotation.y = Math.PI / 2;
  noseJaw.position.set(0, -0.62, -0.86);
  const chinBlock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.65), M.oggoSub);
  chinBlock.position.set(0, -0.86, -0.92);
  chinBlock.rotation.x = -0.25;
  const bottomKeel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.48, 12), M.oggoSub);
  bottomKeel.rotation.x = Math.PI / 2;
  bottomKeel.position.set(0, -0.92, -0.14);
  centerGroup.add(noseJaw, chinBlock, bottomKeel);

  [-0.44, 0.44].forEach(rx => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.38, 0.48), M.oggoBase);
    wall.position.set(rx, 0.16, 0.88);
    centerGroup.add(wall);
  });
  [-0.22, 0.22].forEach(fx => {
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.2), M.oggoLight);
    hook.position.set(fx, 0.88, 1.02);
    centerGroup.add(hook);
  });
  const rearSkidGroup = new THREE.Group();
  rearSkidGroup.position.set(0, -0.64, 0.7);
  rearSkidGroup.rotation.x = 0.54;
  const skidBoard = new THREE.Mesh(M.geoRearSkid, M.oggoBase);
  skidBoard.rotation.y = -Math.PI / 2;
  const skidBar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.14), M.gunmetal);
  skidBar.position.set(0, 0.05, 1.42);
  [-0.36, 0.36].forEach(gx => {
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.2), M.gunmetal);
    sb.position.set(gx, 0.06, 0.85);
    rearSkidGroup.add(sb);
  });
  rearSkidGroup.add(skidBoard, skidBar);
  centerGroup.add(rearSkidGroup);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.26, 0.02);

  const neckCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.34, 16), M.oggoBase);
  neckCyl.position.y = 0.17;
  const neckGuard = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.042, 6, 18), M.gunmetal);
  neckGuard.rotation.x = Math.PI / 2;
  neckGuard.position.y = 0.35;
  const turretGear = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.18, 20), M.oggoSub);
  turretGear.position.y = 0.45;
  const turretCap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.22, 16), M.oggoLight);
  turretCap.position.y = 0.65;
  headGroup.add(neckCyl, neckGuard, turretGear, turretCap);

  const monoArm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.22), M.oggoSub);
  monoArm.position.set(-0.42, 0.44, -0.02);
  headGroup.add(monoArm);

  const monoGroup = new THREE.Group();
  monoGroup.position.set(-0.78, 0.48, -0.14);

  const mDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.12, 22), M.gunmetal);
  mDisk.rotation.x = Math.PI / 2;
  const mRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.032, 6, 22), M.darkSteel);
  mRim.position.z = -0.04;
  const mCross = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 0.14), M.darkSteel);
  const mCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.84, 0.14), M.darkSteel);
  const mEyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), M.monoeyeGlow);
  mEyeGlow.scale.set(1, 1, 0.45);
  mEyeGlow.position.z = -0.06;
  const mEyeCore = new THREE.Mesh(new THREE.CircleGeometry(0.075, 10), M.monoeyeCore);
  mEyeCore.rotation.y = Math.PI;
  mEyeCore.position.z = -0.125;

  const mSubRing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.14, 12), M.darkSteel);
  mSubRing.rotation.x = Math.PI / 2;
  mSubRing.position.set(-0.23, -0.23, -0.03);
  const mSubGreen = new THREE.Mesh(new THREE.CircleGeometry(0.055, 10), M.sensorGreen);
  mSubGreen.rotation.y = Math.PI;
  mSubGreen.position.set(-0.23, -0.23, -0.105);

  const mHousing = new THREE.Mesh(M.geoMonoHousing, M.gunmetal);
  mHousing.rotation.y = -Math.PI / 2;
  mHousing.position.set(0.06, 0.06, 0.08);
  const mAnt1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.72, 6), M.darkSteel);
  mAnt1.rotation.x = Math.PI / 2;
  mAnt1.position.set(0.06, 0.28, 0.45);
  monoGroup.add(mDisk, mRim, mCross, mCrossV, mEyeGlow, mEyeCore, mSubRing, mSubGreen, mHousing, mAnt1);
  headGroup.add(monoGroup);

  const subSensGroup = new THREE.Group();
  subSensGroup.position.set(0.62, 0.45, -0.04);
  const sArm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.2), M.oggoSub);
  sArm.position.set(-0.22, 0, 0.02);
  const sBody = new THREE.Mesh(M.geoSubCamBody, M.oggoBase);
  const sFrontBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.12, 14), M.oggoLight);
  sFrontBezel.rotation.x = Math.PI / 2;
  sFrontBezel.position.z = -0.34;
  const sLens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), M.sensorGreen);
  sLens.rotation.y = Math.PI;
  sLens.position.z = -0.405;

  [-0.12, 0.12].forEach(gx => {
    const sideRail = new THREE.Mesh(M.geoCamSideRail, M.oggoBase);
    sideRail.rotation.y = Math.PI / 2;
    sideRail.position.set(gx, -0.15, -0.18);
    subSensGroup.add(sideRail);
  });
  const guardCrossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 8), M.oggoLight);
  guardCrossBar.rotation.z = Math.PI / 2;
  guardCrossBar.position.set(0, -0.36, -0.46);
  subSensGroup.add(sArm, sBody, sFrontBezel, sLens, guardCrossBar);
  headGroup.add(subSensGroup);

  centerGroup.add(headGroup);
  root.add(centerGroup);

  const sidePivots = {};
  const thrusterFlames = [];
  const armsControl = [];

  [-1, 1].forEach(side => {
    const sidePivot = new THREE.Group();
    sidePivot.position.set(side * 1.66, 0.02, 0.0);
    root.add(sidePivot);
    sidePivots[side === -1 ? 'left' : 'right'] = sidePivot;

    const drumGroup = new THREE.Group();

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 2.22, 24), M.oggoBase);
    drum.rotation.z = Math.PI / 2;
    drumGroup.add(drum);

    const frontRib = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.065, 0.09), M.oggoLight);
    frontRib.position.set(0, 0.04, -0.94);
    drumGroup.add(frontRib);

    [-0.56, 0.56].forEach(hx => {
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.13), M.oggoLight);
      hook.position.set(side * hx, 0.6, -0.8);
      drumGroup.add(hook);
    });

    const lowerBlackVent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.24), M.gunmetal);
    lowerBlackVent.position.set(side * 0.72, -0.62, -0.68);
    drumGroup.add(lowerBlackVent);

    const outerBand = new THREE.Mesh(new THREE.CylinderGeometry(1.01, 1.01, 0.22, 24), M.gunmetal);
    outerBand.rotation.z = Math.PI / 2;
    outerBand.position.x = side * 1.0;
    drumGroup.add(outerBand);

    const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.98, 0.2, 22), M.oggoBase);
    cap1.rotation.z = Math.PI / 2;
    cap1.position.x = side * 1.21;
    const cap2 = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.8, 0.1, 18), M.oggoSub);
    cap2.rotation.z = Math.PI / 2;
    cap2.position.x = side * 1.32;
    drumGroup.add(cap1, cap2);

    const railFrame = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 0.44), M.gunmetal);
    railFrame.position.set(side * 1.35, -0.14, 0);
    const railInner = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.18, 0.28), M.oggoBase);
    railInner.position.set(side * 1.36, -0.14, 0);
    drumGroup.add(railFrame, railInner);

    for (let f = 0; f < 14; f++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.68, 0.66), M.oggoSub);
      louver.position.set(side * (-0.92 + f * 0.13), 0.55, 0.48);
      louver.rotation.x = -0.55;
      drumGroup.add(louver);
    }
    const apogee = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 12), M.oggoLight);
    apogee.rotation.x = Math.PI / 2;
    apogee.position.set(-side * 0.72, 0.54, 0.8);
    const apogeeHole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 10), M.darkSteel);
    apogeeHole.rotation.x = Math.PI / 2;
    apogeeHole.position.copy(apogee.position);
    drumGroup.add(apogee, apogeeHole);

    const rearInset = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.5, 0.22), M.gunmetal);
    rearInset.position.set(-side * 0.14, -0.02, 0.86);
    [-0.42, 0.14].forEach(dx => {
      const div = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.25), M.darkSteel);
      div.position.set(-side * dx, -0.02, 0.88);
      drumGroup.add(div);
    });
    drumGroup.add(rearInset);

    for (let p = 0; p < 4; p++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.94, 8), M.oggoSub);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(-side * 0.05, -0.94, -0.24 + p * 0.16);
      drumGroup.add(pipe);
    }

    const nacel = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.6, 0.78), M.oggoBase);
    nacel.position.set(side * 0.82, -0.02, 0.88);
    const nacelTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.6), M.oggoLight);
    nacelTop.position.set(side * 0.82, 0.39, 0.82);
    drumGroup.add(nacel, nacelTop);

    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.set(side * 0.82, -0.04, 1.44);
    nozzleGroup.rotation.y = side * 0.09;

    const bell = new THREE.Mesh(M.geoBellNozzle, M.gunmetal);
    bell.rotation.x = Math.PI / 2;
    nozzleGroup.add(bell);
    for (let r = 0; r < 8; r++) {
      const ang = (r / 8) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.44), M.darkSteel);
      rib.position.set(Math.cos(ang) * 0.3, Math.sin(ang) * 0.3, 0.03);
      nozzleGroup.add(rib);
    }
    const bellCore = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 10), M.silver);
    bellCore.rotation.x = Math.PI / 2;
    bellCore.position.z = -0.04;
    nozzleGroup.add(bellCore);

    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 2.0, 10),
      new THREE.MeshBasicMaterial({ color: 0x3baeff, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    flameOuter.rotation.x = Math.PI / 2;
    flameOuter.position.z = 1.15;
    const flameInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.15, 1.1, 8),
      new THREE.MeshBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    flameInner.rotation.x = Math.PI / 2;
    flameInner.position.z = 0.75;
    nozzleGroup.add(flameOuter, flameInner);
    thrusterFlames.push({ outer: flameOuter, inner: flameInner, nozzle: nozzleGroup, sideKey: side === -1 ? 'left' : 'right' });
    drumGroup.add(nozzleGroup);

    const sideTankGroup = new THREE.Group();
    sideTankGroup.position.set(side * 0.98, -1.14, 0.08);
    const sTankMain = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 2.3, 14), M.oggoBase);
    sTankMain.rotation.x = Math.PI / 2;
    const sTankRear = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.27, 0.44, 14), M.oggoSub);
    sTankRear.rotation.x = Math.PI / 2;
    sTankRear.position.z = 1.22;
    [-0.45, 0.55].forEach(bz => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.14, 14), M.oggoSub);
      band.rotation.x = Math.PI / 2;
      band.position.z = bz;
      sideTankGroup.add(band);
    });
    const sMount = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.65), M.oggoBase);
    sMount.position.set(-side * 0.1, 0.32, -0.65);
    sMount.rotation.x = -0.35;
    sideTankGroup.add(sTankMain, sTankRear, sMount);

    const rearCrossPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.38, 10), M.oggoBase);
    rearCrossPipe.rotation.z = Math.PI / 2;
    rearCrossPipe.position.set(-side * 0.64, -0.02, 0.6);
    sideTankGroup.add(rearCrossPipe);

    drumGroup.add(sideTankGroup);
    sidePivot.add(drumGroup);

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.98, -1.16, -1.08);

    const sJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 14), M.oggoBase);
    sJoint.rotation.z = Math.PI / 2;
    const sJointRing = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 14), M.oggoSub);
    sJointRing.rotation.z = Math.PI / 2;
    shoulder.add(sJoint, sJointRing);

    const upperArmLen = 0.88;
    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.26, upperArmLen, 0.32), M.oggoBase);
    upperArm.position.set(0, -upperArmLen * 0.5, 0);
    const upperRib = new THREE.Mesh(new THREE.BoxGeometry(0.3, upperArmLen * 0.72, 0.14), M.oggoSub);
    upperRib.position.set(0, -upperArmLen * 0.5, 0);
    shoulder.add(upperArm, upperRib);

    const elbow = new THREE.Group();
    elbow.position.set(0, -upperArmLen, 0);

    const eJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 12), M.oggoSub);
    eJoint.rotation.z = Math.PI / 2;
    elbow.add(eJoint);

    const foreRearStep = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.75), M.oggoBase);
    foreRearStep.position.set(0, -0.1, -0.35);
    const foreSolidBody = new THREE.Mesh(M.geoForearmSolid, M.oggoBase);
    foreSolidBody.position.set(0, 0.02, -1.12);
    const foreCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 14), M.oggoSub);
    foreCuff.rotation.x = Math.PI / 2;
    foreCuff.position.set(0, 0.02, -1.78);
    const foreFin = new THREE.Mesh(M.geoForearmFin, M.oggoBase);
    foreFin.rotation.y = Math.PI / 2;
    foreFin.position.set(0, -0.18, -1.24);
    elbow.add(foreRearStep, foreSolidBody, foreCuff, foreFin);

    const wrist = new THREE.Group();
    wrist.position.set(0, 0.02, -1.4);

    const extRod = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.65, 14), M.oggoLight);
    extRod.rotation.x = Math.PI / 2;
    extRod.position.z = -0.35;
    wrist.add(extRod);

    const clawHead = new THREE.Group();
    clawHead.position.z = -1.2;
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.34), M.oggoBase);
    const knucklePin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 10), M.oggoSub);
    knucklePin.rotation.z = Math.PI / 2;
    clawHead.add(knuckle, knucklePin);

    const claws = [];
    [0, Math.PI].forEach(ang => {
      const cPivot = new THREE.Group();
      cPivot.rotation.z = ang;
      const fingerPivot = new THREE.Group();
      fingerPivot.position.set(0, 0.1, -0.05);
      const blade = new THREE.Mesh(M.geoClawBlade, M.oggoBase);
      blade.rotation.y = Math.PI / 2;
      fingerPivot.add(blade);
      cPivot.add(fingerPivot);
      clawHead.add(cPivot);
      claws.push(fingerPivot);
    });

    wrist.add(clawHead);
    elbow.add(wrist);
    shoulder.add(elbow);
    sidePivot.add(shoulder);

    const damperOrigin = new THREE.Vector3(side * 0.80, -0.84, -0.15);
    const damperHousing = new THREE.Group();
    damperHousing.position.copy(damperOrigin);
    const dOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), M.gunmetal);
    dOuter.rotation.x = Math.PI / 2;
    dOuter.position.z = 0.3;
    const dInner = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.35, 8), M.silver);
    dInner.rotation.x = Math.PI / 2;
    dInner.position.z = 0.7;
    damperHousing.add(dOuter, dInner);
    sidePivot.add(damperHousing);

    armsControl.push({ side, shoulder, elbow, wrist, claws, damperHousing, damperOrigin });
  });

  setOggoArmPose(armsControl, 0, 0);

  const mainMount = new THREE.Group();
  mainMount.position.set(0.82, 0.86, -0.15);
  const pylonMesh = new THREE.Mesh(M.geoPylon, M.gunmetal);
  pylonMesh.rotation.y = Math.PI / 2;
  pylonMesh.position.set(0, 0.12, 0);
  mainMount.add(pylonMesh);

  const gripBrace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.18), M.darkSteel);
  gripBrace.position.set(0, 0.94, 0.18);
  const frontBrace = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.14), M.darkSteel);
  frontBrace.position.set(0, 0.94, -0.32);
  frontBrace.rotation.x = -0.3;
  mainMount.add(gripBrace, frontBrace);

  const mainMuzzle = new THREE.Object3D();
  const mainBackBlast = new THREE.Object3D();

  if (mainKey === 'machinegun') {
    const mg = new THREE.Group();
    mg.position.set(0, 1.16, -0.2);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 1.25), M.gunmetal);
    const barrel = new THREE.Mesh(M.geoMgBarrel, M.gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, -0.95);

    const drumGroup = new THREE.Group();
    drumGroup.position.set(0, 0.25, 0.18);
    const dMag = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.22, 20), M.gunmetal);
    const dCross1 = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.05), M.darkSteel);
    const dCross2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.84), M.darkSteel);
    drumGroup.add(dMag, dCross1, dCross2);

    const scopeStem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.16), M.darkSteel);
    scopeStem.position.set(-0.08, 0.25, -0.45);
    scopeStem.rotation.x = 0.2;
    const scopeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 12), M.gunmetal);
    scopeBody.rotation.x = Math.PI / 2;
    scopeBody.position.set(-0.08, 0.42, -0.52);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.88), M.gunmetal);
    stock.position.set(0, 0.02, 0.95);
    const stockEnd = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.65, 0.18), M.darkSteel);
    stockEnd.position.set(0, 0.12, 1.38);
    stockEnd.rotation.x = -0.18;

    mainMuzzle.position.set(0, 1.2, -2.55);
    mainBackBlast.position.set(0, 1.2, 1.5);
    mg.add(receiver, barrel, drumGroup, scopeStem, scopeBody, stock, stockEnd);
    mainMount.add(mg);
  } else {
    const bz = new THREE.Group();
    bz.position.set(0, 1.2, -0.2);
    const tube = new THREE.Mesh(M.geoBazookaTube, M.gunmetal);
    tube.rotation.x = Math.PI / 2;

    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2;
      const subN = new THREE.Mesh(M.geoBazookaRearNozzle, M.gunmetal);
      subN.rotation.x = Math.PI / 2;
      subN.position.set(Math.cos(ang) * 0.11, Math.sin(ang) * 0.11, 2.15);
      subN.rotation.z = -Math.cos(ang) * 0.07;
      subN.rotation.x += Math.sin(ang) * 0.07;
      bz.add(subN);
    }

    const sideGrip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.12), M.darkSteel);
    sideGrip.position.set(0.32, -0.05, -0.35);
    const scopeStem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.14), M.darkSteel);
    scopeStem.position.set(0, 0.34, -0.15);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.48, 12), M.gunmetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.54, -0.15);

    mainMuzzle.position.set(0, 1.2, -2.55);
    mainBackBlast.position.set(0, 1.2, 2.35);
    bz.add(tube, sideGrip, scopeStem, scope);
    mainMount.add(bz);
  }
  mainMount.add(mainMuzzle, mainBackBlast);
  sidePivots.right.add(mainMount);

  const subMount = new THREE.Group();
  subMount.position.set(-1.38, -0.06, 0);
  const subMuzzle = new THREE.Object3D();
  const subBackBlast = new THREE.Object3D();
  const subVisibles = [];
  let subPurgeGroup = null;

  if (subKey === 'sturm') {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.55), M.gunmetal);
    rack.position.x = -0.08;
    subMount.add(rack);
    [0.28, -0.28].forEach((ry, idx) => {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.36), M.darkSteel);
      clamp.position.set(-0.2, ry, 0);
      subMount.add(clamp);

      const sf = createSturmfaustPropMesh();
      sf.position.set(-0.32, ry, 0);
      if (idx === 1) sf.rotation.y = Math.PI;
      subMount.add(sf);
      subVisibles.push(sf);
    });
    subMuzzle.position.set(-0.34, 0.28, -1.35);
    subBackBlast.position.set(-0.34, 0.28, 1.25);
  } else {
    subPurgeGroup = new THREE.Group();

    const mountShield = new THREE.Mesh(M.geoPodMountShield, M.oggoBase);
    mountShield.rotation.y = Math.PI / 2;
    mountShield.position.set(-0.08, 0.08, 0);
    const mountShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.38, 12), M.darkSteel);
    mountShaft.rotation.z = Math.PI / 2;
    mountShaft.position.set(-0.28, 0.02, 0);
    subPurgeGroup.add(mountShield, mountShaft);

    const podGroup = new THREE.Group();
    podGroup.position.set(-0.76, 0.04, 0);
    const mainFrame = new THREE.Mesh(M.geoPodMainFrame, M.gunmetal);
    podGroup.add(mainFrame);
    const sideLug = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.38), M.gunmetal);
    sideLug.position.set(-0.76, -0.06, 0);
    podGroup.add(sideLug);

    [-0.4, 0.42].forEach(pz => {
      const hexPlate = new THREE.Mesh(M.geoPodHexPlate, M.gunmetal);
      hexPlate.position.z = pz;
      podGroup.add(hexPlate);
    });

    const centerHub = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 1.48), M.darkSteel);
    centerHub.position.z = 0.06;
    podGroup.add(centerHub);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const bx = Math.cos(ang) * 0.44;
      const by = Math.sin(ang) * 0.44;
      const tube = new THREE.Mesh(M.geoPodTubeLong, M.gunmetal);
      tube.position.set(bx, by, -0.22);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.16, 12), M.gunmetal);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(bx, by, 0.88);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), M.darkSteel);
      slot.rotation.z = ang + 0.8;
      slot.position.set(bx, by, 0.96);
      const wire = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.08, 0.14), M.gunmetal);
      wire.position.set(bx * 0.62, by * 0.62, 0.91);
      podGroup.add(tube, cap, slot, wire);
    }
    subPurgeGroup.add(podGroup);
    subMount.add(subPurgeGroup);
    subMuzzle.position.set(-0.76, 0.04, -1.38);
    subBackBlast.position.set(-0.76, 0.04, 1.05);
  }
  subMount.add(subMuzzle, subBackBlast);
  sidePivots.left.add(subMount);

  return {
    unitType: 'oggo',
    group: root,
    sidePivots,
    armsControl,
    thrusterFlames,
    mainMuzzle,
    mainMuzzles: [mainMuzzle],
    mainBackBlast,
    subMuzzle,
    subBackBlast,
    subVisibles,
    subPurgeGroup,
    isOggo: true
  };
}

function createSturmfaustPropMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(SHARED.geoSturm, SHARED.gunmetal);
  body.rotation.x = Math.PI / 2;
  const triggerUnit = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.42), SHARED.darkSteel);
  triggerUnit.position.set(0, 0.12, -0.15);
  g.add(body, triggerUnit);
  return g;
}

function setOggoArmPose(armsControl, deployT, meleePhase = 0) {
  const _matBasis = new THREE.Matrix4();
  const _qStowedBody = new THREE.Quaternion();
  const _qDeployedBody = new THREE.Quaternion();
  const _qShoulderInv = new THREE.Quaternion();
  const _qTargetLocal = new THREE.Quaternion();
  const _vDamperTarget = new THREE.Vector3();

  const tArm = Math.min(1, deployT * 1.25);
  const tExtend = Math.max(0, (deployT - 0.22) / 0.78);

  let punchSwing = 0, clawGrab = 0;
  if (meleePhase > 0) {
    if (meleePhase < 0.4) {
      punchSwing = Math.sin((meleePhase / 0.4) * (Math.PI / 2));
      clawGrab = -0.25 * punchSwing;
    } else if (meleePhase < 0.72) {
      punchSwing = 1.0;
      clawGrab = Math.sin(((meleePhase - 0.4) / 0.32) * (Math.PI / 2)) * 0.95;
    } else {
      const ret = 1 - (meleePhase - 0.72) / 0.28;
      punchSwing = ret; clawGrab = ret * 0.95;
    }
  }

  armsControl.forEach((a, idx) => {
    const swingAngle = punchSwing * (idx === 0 ? 0.65 : 0.45);
    a.shoulder.rotation.set(
      THREE.MathUtils.lerp(0, 0.08 + swingAngle, tArm), 0,
      THREE.MathUtils.lerp(-a.side * (Math.PI / 2), a.side * 0.04, tArm)
    );
    a.shoulder.updateMatrix();

    _matBasis.makeBasis(new THREE.Vector3(0, a.side, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(a.side, 0, 0));
    _qStowedBody.setFromRotationMatrix(_matBasis);
    _matBasis.makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1));
    _qDeployedBody.setFromRotationMatrix(_matBasis);

    _qTargetLocal.copy(_qStowedBody).slerp(_qDeployedBody, tArm);
    _qShoulderInv.copy(a.shoulder.quaternion).invert();
    a.elbow.quaternion.copy(_qShoulderInv).multiply(_qTargetLocal);
    if (punchSwing > 0) a.elbow.rotateX(-swingAngle * 0.55);
    a.elbow.updateMatrix();

    a.wrist.position.z = THREE.MathUtils.lerp(0.15, -1.78, tExtend) - punchSwing * 0.55;
    const finalClawAngle = THREE.MathUtils.lerp(-0.08, 0.58, tExtend) - clawGrab * 0.65;
    a.claws.forEach(fp => { fp.rotation.x = finalClawAngle; });

    _vDamperTarget.set(0, 0.14, -0.45).applyMatrix4(a.elbow.matrix).applyMatrix4(a.shoulder.matrix);
    const dirToPin = _vDamperTarget.clone().sub(a.damperOrigin);
    const dist = dirToPin.length();
    if (dist > 0.01) {
      a.damperHousing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dirToPin.normalize());
      a.damperHousing.scale.set(1, 1, Math.max(0.35, dist / 1.4));
    }
  });
}

// ==========================================
// RB-79 ボール 3Dモデル構築
// ==========================================
function createBallMesh(mainKey = 'cannon') {
  const root = new THREE.Group();
  const M = SHARED;

  const hullGroup = new THREE.Group();
  hullGroup.position.set(0, 0.15, 0);

  const sphere = new THREE.Mesh(M.geoBallHullRecessed, M.ballBlue);
  hullGroup.add(sphere);

  const upperSeam = new THREE.Mesh(new THREE.TorusGeometry(1.29, 0.012, 6, 32), M.ballBlueDark);
  upperSeam.rotation.x = Math.PI / 2;
  upperSeam.position.y = 0.88;

  const eqSeam = new THREE.Mesh(new THREE.TorusGeometry(1.561, 0.012, 6, 32, Math.PI * 2 - 0.90), M.ballBlueDark);
  eqSeam.rotation.order = 'YXZ';
  eqSeam.rotation.x = Math.PI / 2;
  eqSeam.rotation.y = Math.PI / 2 - 0.45;
  eqSeam.position.y = 0.06;

  const lowerVertSeam = new THREE.Mesh(new THREE.TorusGeometry(1.561, 0.012, 6, 16, Math.PI * 0.28), M.ballBlueDark);
  lowerVertSeam.rotation.y = Math.PI / 2;
  lowerVertSeam.rotation.z = -Math.PI * 0.82;
  hullGroup.add(upperSeam, eqSeam, lowerVertSeam);

  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 0.06, 0);

  const cFrame = new THREE.Mesh(M.geoBallCanopyFrame, M.ballMaroon);
  canopyGroup.add(cFrame);

  const funnel = new THREE.Mesh(M.geoBallCanopyFunnel, M.ballMaroon);
  funnel.rotation.x = -Math.PI / 2;
  funnel.position.z = -1.36;
  canopyGroup.add(funnel);

  const backBaffle = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), M.ballMaroonDark);
  backBaffle.rotation.y = Math.PI;
  backBaffle.position.z = -1.21;
  canopyGroup.add(backBaffle);

  for (let r = 0; r < 16; r++) {
    const a = (r / 16) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.25, 0.022), M.ballMaroonDark);
    spoke.position.set(Math.cos(a) * 0.355, Math.sin(a) * 0.355, -1.35);
    spoke.rotation.z = a + Math.PI / 2;
    spoke.rotation.x = 0.68;
    canopyGroup.add(spoke);
  }

  const glassDome = new THREE.Mesh(new THREE.SphereGeometry(0.265, 22, 16), M.ballGlass);
  glassDome.scale.set(1, 1, 0.68);
  glassDome.position.z = -1.21;
  const glassSpec = new THREE.Mesh(
    new THREE.CircleGeometry(0.048, 10),
    new THREE.MeshBasicMaterial({ color: 0xb8ffee, transparent: true, opacity: 0.78 })
  );
  glassSpec.rotation.y = Math.PI;
  glassSpec.position.set(0.06, 0.07, -1.39);
  canopyGroup.add(glassDome, glassSpec);
  hullGroup.add(canopyGroup);

  [-1, 1].forEach(side => {
    const sideWin = new THREE.Group();
    sideWin.position.set(side * 1.18, 0.56, 0.72);
    sideWin.lookAt(side * 2.4, 1.1, 1.45);
    const sRim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 0.14, 14), M.ballMaroon);
    sRim.rotation.x = Math.PI / 2;
    const sGlass = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), M.ballGlass);
    sGlass.position.z = 0.075;
    sideWin.add(sRim, sGlass);
    hullGroup.add(sideWin);
  });

  const skirtGroup = new THREE.Group();
  skirtGroup.position.set(0, -1.42, 0.02);
  const skirtRing = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.8, 0.32, 20), M.ballBlue);
  skirtGroup.add(skirtRing);
  const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(0.87, 0.028, 6, 20), M.ballBlueDark);
  skirtTrim.rotation.x = Math.PI / 2;
  skirtTrim.position.y = 0.15;
  skirtGroup.add(skirtTrim);

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
    const holeOut = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 10), M.ballBlueDark);
    holeOut.position.set(Math.cos(a) * 0.84, 0, Math.sin(a) * 0.84);
    holeOut.lookAt(Math.cos(a) * 2, 0, Math.sin(a) * 2);
    holeOut.rotateX(Math.PI / 2);
    const holeIn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8), M.darkSteel);
    holeIn.position.copy(holeOut.position);
    holeIn.rotation.copy(holeOut.rotation);
    skirtGroup.add(holeOut, holeIn);
  }

  [[-0.28, -0.15], [0.28, -0.15], [0, 0.24]].forEach(pos => {
    const nzl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.155, 0.22, 10), M.ballMaroon);
    nzl.position.set(pos[0], -0.24, pos[1]);
    skirtGroup.add(nzl);
  });
  hullGroup.add(skirtGroup);

  const thrusterFlames = [];
  [-1, 1].forEach(side => {
    const rearPod = new THREE.Group();
    rearPod.position.set(side * 0.56, -0.26, 1.24);

    const podCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.92, 18), M.ballBlue);
    const podDome = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.ballBlue);
    podDome.position.y = 0.46;
    rearPod.add(podCyl, podDome);

    for (let s = -1; s <= 1; s++) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.3, 0.04), M.ballBlueDark);
      slit.position.set(s * 0.11, 0.44, 0.31);
      slit.rotation.x = -0.35;
      rearPod.add(slit);
    }

    const mainNozzle = new THREE.Group();
    mainNozzle.position.set(0, -0.58, 0.0);

    const nBell = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.385, 0.3, 18), M.ballMaroon);
    const nInnerDark = new THREE.Mesh(new THREE.CircleGeometry(0.34, 16), M.ballMaroonDark);
    nInnerDark.rotation.x = Math.PI / 2;
    nInnerDark.position.y = -0.148;
    mainNozzle.add(nBell, nInnerDark);

    for (let r = 0; r < 14; r++) {
      const a = (r / 14) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.27, 0.025), M.ballMaroonDark);
      rib.position.set(Math.cos(a) * 0.375, 0, Math.sin(a) * 0.375);
      mainNozzle.add(rib);
    }

    const flameOuter = new THREE.Mesh(
      SHARED.geoBallJetFlame,
      new THREE.MeshBasicMaterial({ color: 0x2ad2ff, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    flameOuter.position.y = -0.15;
    const flameInner = new THREE.Mesh(
      SHARED.geoBallJetFlame,
      new THREE.MeshBasicMaterial({ color: 0xdff9ff, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    flameInner.scale.set(0.55, 0.65, 0.55);
    flameInner.position.y = -0.15;

    mainNozzle.add(flameOuter, flameInner);
    thrusterFlames.push({ outer: flameOuter, inner: flameInner, nozzle: mainNozzle, isBallJet: true });

    rearPod.add(mainNozzle);
    hullGroup.add(rearPod);
  });

  for (let s = 0; s < 3; s++) {
    const rSlit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.04), M.ballBlueDark);
    rSlit.position.set(0, -0.26 - s * 0.14, 1.54);
    hullGroup.add(rSlit);
  }

  const turretBase = new THREE.Group();
  turretBase.position.set(0, 1.48, 0);

  const ringBase = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.18, 22), M.ballBlue);
  turretBase.add(ringBase);
  for (let g = 0; g < 16; g++) {
    const a = (g / 16) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.12), M.ballBlueDark);
    tooth.position.set(Math.cos(a) * 0.74, -0.02, Math.sin(a) * 0.74);
    tooth.rotation.y = -a;
    turretBase.add(tooth);
  }

  const cannonRecoilGroup = new THREE.Group();
  const mainMuzzles = [];

  if (mainKey === 'twincannon') {
    const centerBlock = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.52, 0.94), M.ballCannon);
    centerBlock.position.set(0, 0.36, 0.06);
    const centerTopCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.78), M.ballCannonDark);
    centerTopCap.position.set(0, 0.65, 0.06);
    const axleShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.58, 14), M.ballCannonDark);
    axleShaft.rotation.z = Math.PI / 2;
    axleShaft.position.set(0, 0.36, 0.02);

    const sensorGroup = new THREE.Group();
    sensorGroup.position.set(0, 0.36, -0.44);
    const sDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.16, 18), M.silver);
    sDisk.rotation.x = Math.PI / 2;
    const sBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.2, 16), M.ballCannonDark);
    sBoss.rotation.x = Math.PI / 2;
    const sLineH = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.18), M.ballCannonDark);
    const sLineV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 0.18), M.ballCannonDark);
    sensorGroup.add(sDisk, sBoss, sLineH, sLineV);

    turretBase.add(centerBlock, centerTopCap, axleShaft, sensorGroup);

    cannonRecoilGroup.position.set(0, 0.42, 0.02);
    cannonRecoilGroup.rotation.x = 0.04;

    [-1, 1].forEach(side => {
      const pod = new THREE.Group();
      pod.position.set(side * 0.84, 0, 0);

      const housing = new THREE.Mesh(M.geoTwinPod, M.ballCannon);
      housing.rotation.y = Math.PI / 2;
      pod.add(housing);

      const sideRib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.26), M.ballCannonDark);
      sideRib.position.set(side * 0.2, -0.02, 0.42);
      pod.add(sideRib);

      const sightFin = new THREE.Mesh(M.geoTwinSightFin, M.ballCannon);
      sightFin.rotation.y = Math.PI / 2;
      sightFin.position.set(0, 0.26, -0.32);
      pod.add(sightFin);

      const twinBarrel = new THREE.Mesh(M.geoTwinBarrel, M.ballCannon);
      twinBarrel.rotation.x = Math.PI / 2;
      twinBarrel.position.set(0, -0.02, -0.85);
      pod.add(twinBarrel);

      const mzl = new THREE.Object3D();
      mzl.position.set(0, -0.02, -4.18);
      pod.add(mzl);
      mainMuzzles.push(mzl);

      cannonRecoilGroup.add(pod);
    });

    turretBase.add(cannonRecoilGroup);
  } else {
    [-0.28, 0.28].forEach(tx => {
      const trunnion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.36), M.ballBlue);
      trunnion.position.set(tx, 0.25, 0);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), M.ballBlueDark);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(tx, 0.38, 0);
      turretBase.add(trunnion, pin);
    });

    const cannonMount = new THREE.Group();
    cannonMount.position.set(0, 0.38, 0.05);
    cannonMount.rotation.x = 0.05;

    const cradle = new THREE.Mesh(M.geoBallCannonCradle, M.ballCannonDark);
    cradle.rotation.y = Math.PI / 2;
    cradle.position.set(0, 0.05, 0.05);
    cannonMount.add(cradle);

    const barrel = new THREE.Mesh(M.geoBallCannonBarrel, M.ballCannon);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.16, -0.05);
    cannonRecoilGroup.add(barrel);

    const cw = new THREE.Mesh(M.geoBallCounterWeight, M.ballCannon);
    cw.rotation.y = Math.PI / 2;
    cw.position.set(0, -0.02, 1.32);
    cannonRecoilGroup.add(cw);

    for (let s = 0; s < 3; s++) {
      const cSlit = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.045, 0.35), M.ballCannonDark);
      cSlit.position.set(0, -0.15 - s * 0.14, 1.52);
      cSlit.rotation.x = 0.2;
      cannonRecoilGroup.add(cSlit);
    }

    const mzl = new THREE.Object3D();
    mzl.position.set(0, 0.16, -3.68);
    cannonRecoilGroup.add(mzl);
    mainMuzzles.push(mzl);

    cannonMount.add(cannonRecoilGroup);
    turretBase.add(cannonMount);
  }
  hullGroup.add(turretBase);

  const ballArms = [];
  [-1, 1].forEach(side => {
    const sidePod = new THREE.Group();
    sidePod.position.set(side * 1.4, -0.78, 0.24);

    const sideCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.38, 16), M.ballBlue);
    sideCyl.rotation.x = Math.PI / 2;
    sidePod.add(sideCyl);

    const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.36, 0.12, 14), M.ballBlueDark);
    endCap.rotation.x = Math.PI / 2;
    endCap.position.z = 0.72;
    const endSlot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.03), M.ballBlueDark);
    endSlot.position.z = 0.78;
    sidePod.add(endCap, endSlot);

    const holePlate = new THREE.Mesh(M.geoBallThreeHoleBracket, M.ballBlue);
    holePlate.rotation.y = Math.PI / 2;
    holePlate.position.set(0, 0.32, -0.32);
    sidePod.add(holePlate);
    for (let h = 0; h < 3; h++) {
      const hy = 0.62 - h * 0.32;
      const holeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 10), M.ballBlueDark);
      holeRing.rotation.z = Math.PI / 2;
      holeRing.position.set(0, hy, -0.32);
      const holeIn = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 10), M.darkSteel);
      holeIn.rotation.z = Math.PI / 2;
      holeIn.position.copy(holeRing.position);
      sidePod.add(holeRing, holeIn);
    }
    hullGroup.add(sidePod);

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 1.44, -0.78, -0.44);

    const sCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.35, 0.22, 14), M.ballBlueDark);
    sCollar.rotation.x = Math.PI / 2;
    shoulder.add(sCollar);

    const upperPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.02, 12), M.ballBlue);
    upperPipe.rotation.x = Math.PI / 2;
    upperPipe.position.z = -0.51;
    for (let r = 0; r < 2; r++) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.065, 12), M.ballBlueDark);
      band.rotation.x = Math.PI / 2;
      band.position.z = -0.18 - r * 0.16;
      shoulder.add(band);
    }
    shoulder.add(upperPipe);

    const elbow = new THREE.Group();
    elbow.position.set(0, 0, -1.04);

    const eBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.32), M.ballBlue);
    const ePin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 10), M.ballBlueDark);
    ePin.rotation.z = Math.PI / 2;
    elbow.add(eBlock, ePin);

    const foreThin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.42, 12), M.ballBlue);
    foreThin.rotation.x = Math.PI / 2;
    foreThin.position.z = -0.26;
    const foreCone = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.14, 0.2, 12), M.ballBlue);
    foreCone.rotation.x = Math.PI / 2;
    foreCone.position.z = -0.56;
    const foreThick = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.56, 14), M.ballBlue);
    foreThick.rotation.x = Math.PI / 2;
    foreThick.position.z = -0.92;
    elbow.add(foreThin, foreCone, foreThick);

    for (let sl = 0; sl < 8; sl++) {
      const a = (sl / 8) * Math.PI * 2;
      const groove = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.14), M.ballBlueDark);
      groove.position.set(Math.cos(a) * 0.245, Math.sin(a) * 0.245, -0.74);
      elbow.add(groove);
    }

    const wrist = new THREE.Group();
    wrist.position.set(0, 0, -1.24);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.28), M.ballBlueDark);
    const wPin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.36, 10), M.ballBlue);
    wPin.rotation.z = Math.PI / 2;
    wrist.add(palm, wPin);

    const upperClawPivot = new THREE.Group();
    upperClawPivot.position.set(0, 0.12, -0.06);
    const upperClawMesh = new THREE.Mesh(M.geoBallUpperClaw, M.ballBlue);
    upperClawMesh.rotation.y = Math.PI / 2;
    upperClawPivot.add(upperClawMesh);

    const lowerClawPivot = new THREE.Group();
    lowerClawPivot.position.set(0, -0.1, -0.06);
    const lowerClawMesh = new THREE.Mesh(M.geoBallLowerClaw, M.ballBlue);
    lowerClawMesh.rotation.y = Math.PI / 2;
    for (let g = 0; g < 3; g++) {
      const cRib = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.04), M.ballBlueDark);
      cRib.position.set(0, -0.01, -0.18 - g * 0.14);
      lowerClawPivot.add(cRib);
    }
    lowerClawPivot.add(lowerClawMesh);

    wrist.add(upperClawPivot, lowerClawPivot);
    elbow.add(wrist);
    shoulder.add(elbow);
    hullGroup.add(shoulder);

    ballArms.push({ side, shoulder, elbow, wrist, upperClawPivot, lowerClawPivot });
  });

  setBallArmPose(ballArms, 0, 0);
  root.add(hullGroup);

  return {
    unitType: 'ball',
    group: root,
    ballArms,
    cannonRecoilGroup,
    thrusterFlames,
    mainMuzzle: mainMuzzles[0],
    mainMuzzles,
    subMuzzle: mainMuzzles[0],
    subVisibles: [],
    isOggo: false
  };
}

function setBallArmPose(ballArms, deployT, meleePhase = 0) {
  let punchSwing = 0, clawGrab = 0;
  if (meleePhase > 0) {
    if (meleePhase < 0.4) {
      punchSwing = Math.sin((meleePhase / 0.4) * (Math.PI / 2));
      clawGrab = -0.35 * punchSwing;
    } else if (meleePhase < 0.72) {
      punchSwing = 1.0;
      clawGrab = Math.sin(((meleePhase - 0.4) / 0.32) * (Math.PI / 2)) * 0.85;
    } else {
      const ret = 1 - (meleePhase - 0.72) / 0.28;
      punchSwing = ret; clawGrab = ret * 0.85;
    }
  }

  ballArms.forEach((a, idx) => {
    const swing = punchSwing * (idx === 0 ? 0.55 : 0.35);
    a.shoulder.rotation.set(
      THREE.MathUtils.lerp(-0.38, -0.08, deployT) + swing * 0.32,
      THREE.MathUtils.lerp(-a.side * 0.46, -a.side * 0.22, deployT) + a.side * swing * 0.18,
      0
    );
    a.elbow.rotation.set(
      THREE.MathUtils.lerp(1.08, 0.48, deployT) - swing * 0.48,
      THREE.MathUtils.lerp(a.side * 0.38, a.side * 0.15, deployT),
      0
    );
    a.wrist.rotation.set(
      THREE.MathUtils.lerp(-0.55, -0.25, deployT),
      THREE.MathUtils.lerp(a.side * 0.28, a.side * 0.1, deployT),
      0
    );
    const openAmt = THREE.MathUtils.lerp(0.32, 0.52, deployT) - clawGrab * 0.55;
    a.upperClawPivot.rotation.x = openAmt;
    a.lowerClawPivot.rotation.x = -openAmt * 0.65;
  });
}