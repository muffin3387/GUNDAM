// ==========================================
// MS-06 ザクⅡ & RGM-79 ジム & RX-78-2 ガンダム モデル構築 & AMBAC・部位欠損制御
// ==========================================
const MS_TARGET_HEIGHT = 6.2;

let _qTmp = null;
let _qTgt = null;
let _eTmp = null;
let zakuNormalTex = null;
let zakuCharTex = null;
let zakuCharHornColor = null;
let starFlashTex = null;
let jetFlameTex = null;
let cachedGmShieldRef = null;

function initMsAssets() {
  _qTmp = new THREE.Quaternion();
  _qTgt = new THREE.Quaternion();
  _eTmp = new THREE.Euler();
  zakuCharHornColor = new THREE.Color(0xc85458);
}

function saveInitTransform(obj) {
  if (!obj) return;
  obj.userData.initQuat = obj.quaternion.clone();
  obj.userData.initPos = obj.position.clone();
  obj.userData.initScale = obj.scale.clone();
}

function setBoneEuler(bone, rx, ry, rz, order = 'XYZ') {
  if (!bone || !bone.userData.initQuat) return;
  _eTmp.set(rx, ry, rz, order);
  _qTmp.setFromEuler(_eTmp);
  bone.quaternion.copy(bone.userData.initQuat).multiply(_qTmp);
}

function slerpBoneEuler(bone, rx, ry, rz, t, order = 'XYZ') {
  if (!bone || !bone.userData.initQuat) return;
  _eTmp.set(rx, ry, rz, order);
  _qTmp.setFromEuler(_eTmp);
  _qTgt.copy(bone.userData.initQuat).multiply(_qTmp);
  bone.quaternion.slerp(_qTgt, t);
}

function findBySuffix(root, suffix) {
  let found = null;
  root.traverse((obj) => {
    if (!found && obj.name && obj.name.endsWith(suffix)) found = obj;
  });
  return found;
}

function getSkinnedVertexWorld(mesh, vIdx, out) {
  const o = out || new THREE.Vector3();
  mesh.getVertexPosition(vIdx, o);
  return o.applyMatrix4(mesh.matrixWorld);
}

function avgVertWorld(mesh, indices) {
  const sum = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (const vi of indices) sum.add(getSkinnedVertexWorld(mesh, vi, v));
  return sum.divideScalar(indices.length || 1);
}

function boxGripCenter(mesh, indices) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const vi of indices) box.expandByPoint(getSkinnedVertexWorld(mesh, vi, v));
  return box.getCenter(new THREE.Vector3());
}

function pcaMainAxis(points) {
  if (!points || points.length < 2) return new THREE.Vector3(0, 1, 0);
  const c = new THREE.Vector3();
  for (const p of points) c.add(p);
  c.divideScalar(points.length);

  let cxx = 0, cxy = 0, cxz = 0, cyy = 0, cyz = 0, czz = 0;
  for (const p of points) {
    const dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z;
    cxx += dx * dx; cxy += dx * dy; cxz += dx * dz;
    cyy += dy * dy; cyz += dy * dz; czz += dz * dz;
  }
  const m = [[cxx, cxy, cxz], [cxy, cyy, cyz], [cxz, cyz, czz]];
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let iter = 0; iter < 25; iter++) {
    let p = 0, q = 1, maxOff = Math.abs(m[0][1]);
    if (Math.abs(m[0][2]) > maxOff) { p = 0; q = 2; maxOff = Math.abs(m[0][2]); }
    if (Math.abs(m[1][2]) > maxOff) { p = 1; q = 2; maxOff = Math.abs(m[1][2]); }
    if (maxOff < 1e-12) break;
    const tau = (m[q][q] - m[p][p]) / (2 * m[p][q]);
    const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const cos = 1 / Math.sqrt(1 + t * t);
    const sin = t * cos;
    const app = m[p][p] - t * m[p][q];
    const aqq = m[q][q] + t * m[p][q];
    m[p][q] = m[q][p] = 0;
    m[p][p] = app; m[q][q] = aqq;
    for (let r = 0; r < 3; r++) {
      if (r !== p && r !== q) {
        const arp = m[r][p], arq = m[r][q];
        m[r][p] = m[p][r] = cos * arp - sin * arq;
        m[r][q] = m[q][r] = sin * arp + cos * arq;
      }
    }
    for (let r = 0; r < 3; r++) {
      const vrp = v[r][p], vrq = v[r][q];
      v[r][p] = cos * vrp - sin * vrq;
      v[r][q] = sin * vrp + cos * vrq;
    }
  }
  let best = 0;
  if (m[1][1] > m[best][best]) best = 1;
  if (m[2][2] > m[best][best]) best = 2;
  const out = new THREE.Vector3(v[0][best], v[1][best], v[2][best]);
  return out.lengthSq() > 1e-10 ? out.normalize() : new THREE.Vector3(0, 1, 0);
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) * 0.5;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  let r, g, b;
  if (s === 0) { r = g = b = l; }
  else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function createCharTexture(srcTex) {
  if (!srcTex || !srcTex.image) return null;
  const img = srcTex.image;
  const w = img.width || img.naturalWidth || 0;
  const h = img.height || img.naturalHeight || 0;
  if (w === 0 || h === 0) return null;

  const cvs = document.createElement('canvas');
  cvs.width = w; cvs.height = h;
  const ctx = cvs.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  let pinkR = 0, pinkG = 0, pinkB = 0, pinkCount = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const [hue, s, l] = rgbToHsl(r, g, b);
    const hDeg = hue * 360;
    if ((hDeg >= 58 && hDeg <= 175) && s > 0.08 && g > r + 2 && g >= b) {
      const tBody = THREE.MathUtils.smoothstep(l, 0.20, 0.34);
      const newH = THREE.MathUtils.lerp(348 / 360, 357 / 360, tBody);
      const newS = THREE.MathUtils.lerp(
        THREE.MathUtils.clamp(s * 1.25 + 0.24, 0.48, 0.85),
        THREE.MathUtils.clamp(s * 1.15 + 0.18, 0.42, 0.72), tBody
      );
      const newL = THREE.MathUtils.lerp(
        THREE.MathUtils.clamp(l * 0.95 + 0.02, 0.13, 0.30),
        THREE.MathUtils.clamp(l * 1.18 + 0.07, 0.36, 0.62), tBody
      );
      const [nr, ng, nb] = hslToRgb(newH, newS, newL);
      d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
      if (tBody > 0.7) { pinkR += nr; pinkG += ng; pinkB += nb; pinkCount++; }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  if (pinkCount > 0) {
    zakuCharHornColor.setRGB((pinkR / pinkCount) / 255, (pinkG / pinkCount) / 255, (pinkB / pinkCount) / 255, THREE.SRGBColorSpace);
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = srcTex.colorSpace;
  tex.flipY = srcTex.flipY;
  tex.wrapS = srcTex.wrapS;
  tex.wrapT = srcTex.wrapT;
  tex.magFilter = srcTex.magFilter;
  tex.minFilter = srcTex.minFilter;
  tex.needsUpdate = true;
  return tex;
}

function createCommanderHorn(color) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: color.clone(), roughness: 0.28, metalness: 0.15 });
  const shape = new THREE.Shape();
  shape.moveTo(0.06, -0.05); shape.lineTo(0.08, 0.07); shape.lineTo(0.015, 0.42);
  shape.lineTo(-0.18, 0.78); shape.lineTo(-0.22, 0.72); shape.lineTo(-0.11, 0.34);
  shape.lineTo(-0.07, 0.07); shape.lineTo(-0.06, -0.05); shape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1
  });
  bladeGeo.translate(0, 0, -0.018);
  bladeGeo.rotateY(-Math.PI * 0.5);
  group.add(new THREE.Mesh(bladeGeo, mat));

  const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.16), mat);
  baseMesh.position.set(0, 0.015, 0.01);
  baseMesh.rotation.x = 0.25;
  group.add(baseMesh);
  return group;
}

function ensureFlashTextures() {
  if (!starFlashTex) {
    const size = 256, cvs = document.createElement('canvas');
    cvs.width = size; cvs.height = size;
    const ctx = cvs.getContext('2d'), cx = size * 0.5, cy = size * 0.5;
    const bg = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.48);
    bg.addColorStop(0.0, 'rgba(255,255,245,1.0)'); bg.addColorStop(0.18, 'rgba(255,210,100,0.85)');
    bg.addColorStop(0.45, 'rgba(255,110,20,0.32)'); bg.addColorStop(1.0, 'rgba(255,40,0,0.0)');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
    ctx.save(); ctx.translate(cx, cy);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + (i % 2 === 0 ? 0 : 0.14);
      const len = (i % 2 === 0 ? 0.46 : 0.30) * size * (0.85 + 0.15 * Math.sin(i * 3.1));
      const wid = i % 2 === 0 ? 11 : 6;
      ctx.save(); ctx.rotate(ang);
      const rg = ctx.createLinearGradient(0, 0, len, 0);
      rg.addColorStop(0.0, 'rgba(255,255,255,0.95)'); rg.addColorStop(0.28, 'rgba(255,200,80,0.75)');
      rg.addColorStop(0.7, 'rgba(255,95,15,0.25)'); rg.addColorStop(1.0, 'rgba(255,40,0,0.0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.moveTo(0, -wid * 0.5); ctx.lineTo(len, 0); ctx.lineTo(0, wid * 0.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    starFlashTex = new THREE.CanvasTexture(cvs);
    starFlashTex.colorSpace = THREE.SRGBColorSpace;
  }
  if (!jetFlameTex) {
    const size = 256, cvs = document.createElement('canvas');
    cvs.width = size; cvs.height = size;
    const ctx = cvs.getContext('2d'), cy = size * 0.5;
    for (let k = 0; k < 7; k++) {
      const offY = (k - 3) * 14, len = size * (0.95 - Math.abs(k - 3) * 0.12), radY = 34 - Math.abs(k - 3) * 5;
      ctx.save(); ctx.translate(0, cy + offY); ctx.scale(len / 128, radY / 64);
      const g = ctx.createRadialGradient(22, 0, 2, 58, 0, 100);
      g.addColorStop(0.0, 'rgba(255,255,240,0.92)'); g.addColorStop(0.22, 'rgba(255,200,75,0.75)');
      g.addColorStop(0.58, 'rgba(255,95,15,0.28)'); g.addColorStop(1.0, 'rgba(200,30,0,0.0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(54, 0, 68, 42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    jetFlameTex = new THREE.CanvasTexture(cvs);
    jetFlameTex.colorSpace = THREE.SRGBColorSpace;
  }
}

function createMsMuzzleFlash(scale = 0.85) {
  ensureFlashTextures();
  const g = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({
    map: starFlashTex, transparent: true, opacity: 0.62, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const jetMat = new THREE.MeshBasicMaterial({
    map: jetFlameTex, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
  });
  for (let i = 0; i < 2; i++) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.55 * scale, 0.55 * scale), starMat);
    sp.position.z = (0.03 + i * 0.02) * scale; sp.rotation.z = i * 0.4; g.add(sp);
  }
  for (let i = 0; i < 3; i++) {
    const jp = new THREE.Mesh(new THREE.PlaneGeometry(0.75 * scale, 0.30 * scale), jetMat);
    jp.position.set(0, 0, 0.36 * scale); jp.rotation.y = -Math.PI * 0.5; jp.rotation.x = (Math.PI / 3) * i; g.add(jp);
  }
  for (const side of [-1, 1]) {
    const sb = new THREE.Mesh(new THREE.PlaneGeometry(0.32 * scale, 0.16 * scale), jetMat);
    sb.position.set(side * 0.14 * scale, 0, 0.07 * scale);
    sb.rotation.y = side > 0 ? 0.35 : Math.PI - 0.35; g.add(sb);
  }
  g.visible = false;
  return g;
}

function createMsThrusterFlame(radius = 0.21, length = 1.55) {
  const g = new THREE.Group();
  const outerGeo = new THREE.ConeGeometry(radius, length, 10, 1, true);
  outerGeo.translate(0, length * 0.5, 0);
  const outer = new THREE.Mesh(outerGeo, new THREE.MeshBasicMaterial({
    color: 0x22aaff, transparent: true, opacity: 0.80, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  const innerGeo = new THREE.ConeGeometry(radius * 0.52, length * 0.68, 8);
  innerGeo.translate(0, length * 0.34, 0);
  const inner = new THREE.Mesh(innerGeo, new THREE.MeshBasicMaterial({
    color: 0xe8fbff, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  g.add(outer, inner);
  g.visible = false;
  return { group: g, outer, inner };
}

function vertexWeightSum(skinIdx, skinWgt, vi, boneIdx) {
  let w = 0;
  if (skinIdx.getX(vi) === boneIdx) w += skinWgt.getX(vi);
  if (skinIdx.getY(vi) === boneIdx) w += skinWgt.getY(vi);
  if (skinIdx.getZ(vi) === boneIdx) w += skinWgt.getZ(vi);
  if (skinIdx.getW(vi) === boneIdx) w += skinWgt.getW(vi);
  return w;
}

function splitSkinnedPart(sourceMesh, jointSet) {
  if (!sourceMesh || !sourceMesh.geometry.index) return null;
  const geo = sourceMesh.geometry, idxAttr = geo.index, skinIdx = geo.attributes.skinIndex, skinWgt = geo.attributes.skinWeight;
  const wAt = (vi) => {
    let w = 0;
    if (jointSet.has(skinIdx.getX(vi))) w += skinWgt.getX(vi);
    if (jointSet.has(skinIdx.getY(vi))) w += skinWgt.getY(vi);
    if (jointSet.has(skinIdx.getZ(vi))) w += skinWgt.getZ(vi);
    if (jointSet.has(skinIdx.getW(vi))) w += skinWgt.getW(vi);
    return w;
  };
  const bodyIndices = [], partIndices = [], partVertSet = new Set();
  for (let i = 0; i < idxAttr.count; i += 3) {
    const a = idxAttr.getX(i), b = idxAttr.getX(i + 1), c = idxAttr.getX(i + 2);
    if (wAt(a) > 0.5 || wAt(b) > 0.5 || wAt(c) > 0.5) {
      partIndices.push(a, b, c);
      if (wAt(a) > 0.5) partVertSet.add(a);
      if (wAt(b) > 0.5) partVertSet.add(b);
      if (wAt(c) > 0.5) partVertSet.add(c);
    } else {
      bodyIndices.push(a, b, c);
    }
  }
  if (partIndices.length === 0) return null;
  geo.setIndex(bodyIndices);
  const partGeo = geo.clone();
  partGeo.setIndex(partIndices);
  const partMesh = new THREE.SkinnedMesh(partGeo, sourceMesh.material.clone());
  partMesh.frustumCulled = false;
  sourceMesh.parent.add(partMesh);
  partMesh.bind(sourceMesh.skeleton, sourceMesh.bindMatrix);
  partMesh.skeleton.update();
  return { mesh: partMesh, verts: Array.from(partVertSet) };
}

function setupMsHeadVulcans(bodyMesh, headBone, msHolder, k) {
  if (!bodyMesh || !headBone) return {};
  const hIdx = bodyMesh.skeleton.bones.indexOf(headBone);
  const geo = bodyMesh.geometry, skinIdx = geo.attributes.skinIndex, skinWgt = geo.attributes.skinWeight;
  const headBox = new THREE.Box3(), vp = new THREE.Vector3();
  let count = 0;
  if (hIdx !== -1 && skinIdx && skinWgt) {
    for (let i = 0; i < geo.attributes.position.count; i++) {
      if (vertexWeightSum(skinIdx, skinWgt, i, hIdx) > 0.5) {
        getSkinnedVertexWorld(bodyMesh, i, vp); headBox.expandByPoint(vp); count++;
      }
    }
  }
  const hc = count > 0 ? headBox.getCenter(new THREE.Vector3()) : headBone.getWorldPosition(new THREE.Vector3());
  const hs = count > 0 ? headBox.getSize(new THREE.Vector3()) : new THREE.Vector3(0.58, 0.65, 0.65);
  const vY = hc.y + hs.y * 0.14, vZ = headBox.max.z - hs.z * 0.24, vX = hs.x * 0.24;

  const vulcanNodeL = new THREE.Object3D();
  vulcanNodeL.position.set(hc.x + vX, vY, vZ);
  msHolder.add(vulcanNodeL); headBone.attach(vulcanNodeL);
  const vulcanFlashL = createMsMuzzleFlash(0.32);
  vulcanNodeL.add(vulcanFlashL);

  const vulcanNodeR = new THREE.Object3D();
  vulcanNodeR.position.set(hc.x - vX, vY, vZ);
  msHolder.add(vulcanNodeR); headBone.attach(vulcanNodeR);
  const vulcanFlashR = createMsMuzzleFlash(0.32);
  vulcanNodeR.add(vulcanFlashR);

  return { vulcanNodeL, vulcanNodeR, vulcanFlashL, vulcanFlashR };
}

function setupMsThrusters(bodyMesh, bones, msHolder, k, rBack = 0.19, lBack = 1.45, rFoot = 0.14, lFoot = 1.0) {
  const backThrustersL = [], backThrustersR = [], footThrusters = [];
  if (bodyMesh && bones.chest) {
    const chestPos = new THREE.Vector3();
    bones.chest.getWorldPosition(chestPos);
    const cIdx = bodyMesh.skeleton.bones.indexOf(bones.chest);
    const geo = bodyMesh.geometry, skinIdx = geo.attributes.skinIndex, skinWgt = geo.attributes.skinWeight;
    const backPtsL = [], backPtsR = [], vp = new THREE.Vector3();
    if (cIdx !== -1 && skinIdx && skinWgt) {
      for (let i = 0; i < geo.attributes.position.count; i++) {
        if (vertexWeightSum(skinIdx, skinWgt, i, cIdx) > 0.5) {
          getSkinnedVertexWorld(bodyMesh, i, vp);
          if (vp.z < chestPos.z - 0.12 * k && vp.y < chestPos.y + 0.16 * k) {
            if (vp.x > chestPos.x + 0.03 * k) backPtsL.push(vp.clone());
            else if (vp.x < chestPos.x - 0.03 * k) backPtsR.push(vp.clone());
          }
        }
      }
    }
    const nozzlePos = (pts, fallbackX) => {
      if (pts.length > 0) {
        const box = new THREE.Box3().setFromPoints(pts), c = box.getCenter(new THREE.Vector3());
        return new THREE.Vector3(c.x, box.min.y + 0.03 * k, box.min.z + 0.02 * k);
      }
      return new THREE.Vector3(chestPos.x + fallbackX, chestPos.y, chestPos.z - 0.24 * k);
    };
    const fL = createMsThrusterFlame(rBack, lBack);
    fL.group.position.copy(nozzlePos(backPtsL, 0.095 * k)); fL.group.rotation.x = -Math.PI * 0.64;
    msHolder.add(fL.group); bones.chest.attach(fL.group); backThrustersL.push(fL);

    const fR = createMsThrusterFlame(rBack, lBack);
    fR.group.position.copy(nozzlePos(backPtsR, -0.095 * k)); fR.group.rotation.x = -Math.PI * 0.64;
    msHolder.add(fR.group); bones.chest.attach(fR.group); backThrustersR.push(fR);
  }
  [bones.footL, bones.footR].forEach(footBone => {
    if (!bodyMesh || !footBone) return;
    const fIdx = bodyMesh.skeleton.bones.indexOf(footBone);
    const geo = bodyMesh.geometry, skinIdx = geo.attributes.skinIndex, skinWgt = geo.attributes.skinWeight;
    const fBox = new THREE.Box3(), vp = new THREE.Vector3();
    let count = 0;
    if (fIdx !== -1 && skinIdx && skinWgt) {
      for (let i = 0; i < geo.attributes.position.count; i++) {
        if (vertexWeightSum(skinIdx, skinWgt, i, fIdx) > 0.5) {
          getSkinnedVertexWorld(bodyMesh, i, vp); fBox.expandByPoint(vp); count++;
        }
      }
    }
    const fp = count > 0
      ? new THREE.Vector3((fBox.min.x + fBox.max.x) * 0.5, fBox.min.y + 0.015 * k, (fBox.min.z + fBox.max.z) * 0.5 - 0.02 * k)
      : footBone.getWorldPosition(new THREE.Vector3());
    const f = createMsThrusterFlame(rFoot, lFoot);
    f.group.position.copy(fp); f.group.rotation.x = -Math.PI * 0.88;
    msHolder.add(f.group); footBone.attach(f.group); footThrusters.push(f);
  });
  return { backThrustersL, backThrustersR, footThrusters };
}

function computeMeleeSlashPose(isZaku, pattern, p, baseSpineX, baseChestY, baseArmLDown, baseArmLSwing, baseElbowL) {
  let spineX = baseSpineX, chestY = baseChestY, headY = -baseChestY;
  let armRDown = 1.2, armRSwing = 0.4, armRTwist = 0, elbowR = 0.6;
  let armLDown = 1.08, armLSwing = -0.35, elbowL = 0.65;
  const pat = ((pattern || 0) % 4 + 4) % 4;

  if (isZaku) {
    armLDown = 1.08; armLSwing = -0.40; elbowL = -0.80;
    if (pat === 0) {
      if (p < 0.30) {
        const up = p / 0.30;
        chestY = THREE.MathUtils.lerp(-0.14, -0.50, up);
        armRDown = THREE.MathUtils.lerp(1.24, 0.74, up); armRSwing = THREE.MathUtils.lerp(0.28, 2.02, up);
        elbowR = THREE.MathUtils.lerp(-1.08, -0.82, up); armRTwist = THREE.MathUtils.lerp(0, 0.18, up);
      } else {
        const sw = (p - 0.30) / 0.70;
        chestY = THREE.MathUtils.lerp(-0.50, 0.58, sw);
        armRDown = THREE.MathUtils.lerp(0.74, 1.52, sw); armRSwing = THREE.MathUtils.lerp(2.02, -0.34, sw);
        elbowR = THREE.MathUtils.lerp(-0.82, -0.38, sw); armRTwist = THREE.MathUtils.lerp(0.18, -0.18, sw);
      }
    } else if (pat === 1) {
      if (p < 0.32) {
        const up = p / 0.32;
        chestY = THREE.MathUtils.lerp(-0.14, 0.46, up);
        armRDown = THREE.MathUtils.lerp(1.24, 1.62, up); armRSwing = THREE.MathUtils.lerp(0.28, 1.25, up);
        elbowR = THREE.MathUtils.lerp(-1.08, -1.15, up); armRTwist = THREE.MathUtils.lerp(0, -1.25, up);
      } else {
        const sw = (p - 0.32) / 0.68;
        chestY = THREE.MathUtils.lerp(0.46, -0.58, sw);
        armRDown = THREE.MathUtils.lerp(1.62, 0.76, sw); armRSwing = THREE.MathUtils.lerp(1.25, 0.35, sw);
        elbowR = THREE.MathUtils.lerp(-1.15, -0.28, sw); armRTwist = THREE.MathUtils.lerp(-1.25, -1.45, sw);
      }
    } else if (pat === 2) {
      if (p < 0.28) {
        const up = p / 0.28;
        spineX = THREE.MathUtils.lerp(0.05, -0.08, up); chestY = THREE.MathUtils.lerp(-0.14, -0.40, up);
        armRDown = THREE.MathUtils.lerp(1.24, 1.32, up); armRSwing = THREE.MathUtils.lerp(0.28, -0.35, up);
        elbowR = THREE.MathUtils.lerp(-1.08, -1.58, up); armRTwist = THREE.MathUtils.lerp(0, -0.45, up);
      } else {
        const th = Math.min(1, (p - 0.28) / 0.42);
        spineX = THREE.MathUtils.lerp(-0.08, 0.28, th); chestY = THREE.MathUtils.lerp(-0.40, 0.22, th);
        armRDown = THREE.MathUtils.lerp(1.32, 1.48, th); armRSwing = THREE.MathUtils.lerp(-0.35, 1.54, th);
        elbowR = THREE.MathUtils.lerp(-1.58, -0.10, th); armRTwist = THREE.MathUtils.lerp(-0.45, -0.60, th);
      }
      armLDown = 1.15; armLSwing = -0.55; elbowL = -0.95;
    } else {
      if (p < 0.30) {
        const up = p / 0.30;
        spineX = THREE.MathUtils.lerp(0.05, 0.20, up); chestY = THREE.MathUtils.lerp(-0.14, 0.42, up);
        armRDown = THREE.MathUtils.lerp(1.24, 1.62, up); armRSwing = THREE.MathUtils.lerp(0.28, -0.38, up);
        elbowR = THREE.MathUtils.lerp(-1.08, -0.48, up); armRTwist = THREE.MathUtils.lerp(0, 0.42, up);
      } else {
        const sw = (p - 0.30) / 0.70;
        spineX = THREE.MathUtils.lerp(0.20, -0.06, sw); chestY = THREE.MathUtils.lerp(0.42, -0.48, sw);
        armRDown = THREE.MathUtils.lerp(1.62, 0.76, sw); armRSwing = THREE.MathUtils.lerp(-0.38, 2.15, sw);
        elbowR = THREE.MathUtils.lerp(-0.48, -0.25, sw); armRTwist = THREE.MathUtils.lerp(0.42, 0.0, sw);
      }
    }
  } else {
    if (pat === 0) {
      if (p < 0.30) {
        const up = p / 0.30;
        chestY = THREE.MathUtils.lerp(-0.14, -0.48, up);
        armRDown = THREE.MathUtils.lerp(1.05, 0.72, up); armRSwing = THREE.MathUtils.lerp(0.48, 2.05, up);
        elbowR = THREE.MathUtils.lerp(0.60, 0.80, up); armRTwist = THREE.MathUtils.lerp(0, 0.15, up);
      } else {
        const sw = (p - 0.30) / 0.70;
        chestY = THREE.MathUtils.lerp(-0.48, 0.56, sw);
        armRDown = THREE.MathUtils.lerp(0.72, 1.56, sw); armRSwing = THREE.MathUtils.lerp(2.05, -0.44, sw);
        elbowR = THREE.MathUtils.lerp(0.80, 0.22, sw); armRTwist = THREE.MathUtils.lerp(0.15, -0.15, sw);
      }
    } else if (pat === 1) {
      if (p < 0.32) {
        const up = p / 0.32;
        chestY = THREE.MathUtils.lerp(-0.14, 0.46, up);
        armRDown = THREE.MathUtils.lerp(1.05, 1.84, up); armRSwing = THREE.MathUtils.lerp(0.48, 1.18, up);
        elbowR = THREE.MathUtils.lerp(0.60, 1.15, up); armRTwist = THREE.MathUtils.lerp(0, 1.25, up);
      } else {
        const sw = (p - 0.32) / 0.68;
        chestY = THREE.MathUtils.lerp(0.46, -0.58, sw);
        armRDown = THREE.MathUtils.lerp(1.84, 0.72, sw); armRSwing = THREE.MathUtils.lerp(1.18, 0.42, sw);
        elbowR = THREE.MathUtils.lerp(1.15, 0.26, sw); armRTwist = THREE.MathUtils.lerp(1.25, 1.45, sw);
      }
    } else if (pat === 2) {
      if (p < 0.28) {
        const up = p / 0.28;
        spineX = THREE.MathUtils.lerp(0.05, -0.08, up); chestY = THREE.MathUtils.lerp(-0.14, -0.38, up);
        armRDown = THREE.MathUtils.lerp(1.05, 1.28, up); armRSwing = THREE.MathUtils.lerp(0.48, -0.32, up);
        elbowR = THREE.MathUtils.lerp(0.60, 1.55, up); armRTwist = THREE.MathUtils.lerp(0, 0.55, up);
      } else {
        const th = Math.min(1, (p - 0.28) / 0.42);
        spineX = THREE.MathUtils.lerp(-0.08, 0.26, th); chestY = THREE.MathUtils.lerp(-0.38, 0.20, th);
        armRDown = THREE.MathUtils.lerp(1.28, 1.48, th); armRSwing = THREE.MathUtils.lerp(-0.32, 1.52, th);
        elbowR = THREE.MathUtils.lerp(1.55, 0.08, th); armRTwist = THREE.MathUtils.lerp(0.55, 0.75, th);
      }
      armLDown = 1.15; armLSwing = -0.52; elbowL = 0.90;
    } else {
      if (p < 0.30) {
        const up = p / 0.30;
        spineX = THREE.MathUtils.lerp(0.05, 0.20, up); chestY = THREE.MathUtils.lerp(-0.14, 0.40, up);
        armRDown = THREE.MathUtils.lerp(1.05, 1.72, up); armRSwing = THREE.MathUtils.lerp(0.48, -0.35, up);
        elbowR = THREE.MathUtils.lerp(0.60, 0.48, up); armRTwist = THREE.MathUtils.lerp(0, -0.45, up);
      } else {
        const sw = (p - 0.30) / 0.70;
        spineX = THREE.MathUtils.lerp(0.20, -0.06, sw); chestY = THREE.MathUtils.lerp(0.40, -0.46, sw);
        armRDown = THREE.MathUtils.lerp(1.72, 0.78, sw); armRSwing = THREE.MathUtils.lerp(-0.35, 2.15, sw);
        elbowR = THREE.MathUtils.lerp(0.48, 0.25, sw); armRTwist = THREE.MathUtils.lerp(-0.45, 0, sw);
      }
    }
  }
  headY = -chestY * 0.85;
  return { spineX, chestY, headY, armRDown, armRSwing, armRTwist, elbowR, armLDown, armLSwing, elbowL };
}

function applyBrokenPartsVisual(visual, bones, state) {
  const bp = state.brokenParts || {};
  const setPartScale = (bone, broken) => {
    if (!bone) return;
    if (broken) bone.scale.setScalar(0.0001);
    else if (bone.userData.initScale) bone.scale.copy(bone.userData.initScale);
    else bone.scale.set(1, 1, 1);
  };
  setPartScale(bones.head, bp.head || state.hideHeadForCockpit);
  setPartScale(bones.upperArmR, bp.armR);
  setPartScale(bones.upperArmL, bp.armL);
  setPartScale(bones.lowerLegL, bp.legL);
  setPartScale(bones.lowerLegR, bp.legR);

  if (bp.armR) {
    if (visual.gunMesh) visual.gunMesh.visible = false;
    if (visual.hawkMesh) visual.hawkMesh.visible = false;
    if (visual.beamMesh) visual.beamMesh.visible = false;
    if (visual.beamAuraMesh) visual.beamAuraMesh.visible = false;
    if (visual.saberBladeRoot) visual.saberBladeRoot.visible = false;
    if (visual.muzzleFlash) visual.muzzleFlash.visible = false;
    if (visual.beamMuzzleFlash) visual.beamMuzzleFlash.visible = false;
  }
  if (bp.head) {
    if (visual.vulcanFlashL) visual.vulcanFlashL.visible = false;
    if (visual.vulcanFlashR) visual.vulcanFlashR.visible = false;
  }
}

// ==========================================
// MS-06 ザクⅡ 生成
// ==========================================
async function createZakuVisualAsync(isChar = false) {
  const loader = new window.GLTFLoader();
  const gltf = await new Promise((resolve, reject) => loader.parse(zakuBuffer.slice(0), '', resolve, reject));
  const root = new THREE.Group(), msHolder = new THREE.Group();
  root.add(msHolder);

  const m = gltf.scene;
  const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3());
  const k = MS_TARGET_HEIGHT / (s.y || 1);
  m.scale.setScalar(k); m.position.set(0, -b.min.y * k, 0);

  let zakuMesh = null, gunMesh = null, hawkMesh = null, hornGroup = null;
  m.traverse((obj) => {
    if (obj.isMesh) {
      obj.frustumCulled = false;
      if (obj.material?.name === 'ZAKU') zakuMesh = obj;
      if (obj.material?.name === 'ZAKUMACHINEGUN') gunMesh = obj;
    }
  });
  if (zakuMesh?.material) {
    zakuMesh.material = zakuMesh.material.clone();
    if (!zakuNormalTex && zakuMesh.material.map) {
      zakuNormalTex = zakuMesh.material.map;
      zakuCharTex = createCharTexture(zakuNormalTex);
    }
  }
  if (gunMesh?.material) gunMesh.material = gunMesh.material.clone();

  const sk = zakuMesh?.skeleton?.bones || [];
  const bones = {
    hips: sk[2] || null, spine: sk[3] || null, chest: sk[4] || null, neck: sk[5] || null, head: sk[6] || null,
    shoulderL: sk[8] || null, upperArmL: sk[9] || null, lowerArmL: sk[10] || null, handL: sk[11] || null,
    shoulderR: sk[12] || null, upperArmR: sk[13] || null, lowerArmR: sk[14] || null, handR: sk[15] || null,
    upperLegL: sk[16] || null, lowerLegL: sk[17] || null, footL: sk[18] || null,
    upperLegR: sk[19] || null, lowerLegR: sk[20] || null, footR: sk[21] || null,
    skirtFL: sk[22] || null, skirtFR: sk[23] || null, skirtSL: sk[24] || null, skirtSR: sk[25] || null,
    gunRoot: (gunMesh?.skeleton?.bones?.[26]) || sk[26] || null, heatHawk: sk[29] || null
  };
  Object.values(bones).forEach(saveInitTransform);
  msHolder.add(m);
  root.updateMatrixWorld(true);

  if (bones.hips) {
    const hp = new THREE.Vector3(); bones.hips.getWorldPosition(hp);
    m.position.x -= hp.x; m.position.z -= hp.z; m.position.y -= hp.y;
  }
  root.updateMatrixWorld(true);

  let hawkVertIndices = [], hawkIndices = [];
  if (zakuMesh && bones.heatHawk && zakuMesh.geometry.index) {
    const hawkBoneIdx = zakuMesh.skeleton.bones.indexOf(bones.heatHawk);
    if (hawkBoneIdx !== -1) {
      const split = splitSkinnedPart(zakuMesh, new Set([hawkBoneIdx]));
      if (split) {
        hawkMesh = split.mesh; hawkVertIndices = split.verts;
        hawkIndices = Array.from(hawkMesh.geometry.index.array);
      }
    }
  }
  root.updateMatrixWorld(true);
  if (zakuMesh) zakuMesh.skeleton.update();
  if (gunMesh) gunMesh.skeleton.update();
  if (hawkMesh) hawkMesh.skeleton.update();

  let gunGripIndices = [], gunMuzzleIndices = [];
  if (gunMesh) {
    const gCnt = gunMesh.geometry.attributes.position.count, gPts = [], gBox = new THREE.Box3();
    for (let i = 0; i < gCnt; i++) { const p = getSkinnedVertexWorld(gunMesh, i); gPts.push({ vi: i, p }); gBox.expandByPoint(p); }
    const gSize = gBox.getSize(new THREE.Vector3());
    gunGripIndices = gPts.filter(item => item.p.z < gBox.min.z + gSize.z * 0.44 && item.p.y < gBox.min.y + gSize.y * 0.28).map(item => item.vi);
    if (gunGripIndices.length === 0) gunGripIndices = gPts.filter(item => item.p.y < gBox.min.y + gSize.y * 0.38).map(item => item.vi);
    gunMuzzleIndices = gPts.filter(item => item.p.z > gBox.max.z - gSize.z * 0.06).map(item => item.vi);
  }

  let emissiveCtxData = null;
  const eMap = zakuMesh?.material?.emissiveMap, uvAttr = zakuMesh?.geometry?.attributes?.uv;
  if (eMap && eMap.image && uvAttr && hawkVertIndices.length > 0) {
    try {
      const img = eMap.image, w = img.width || img.naturalWidth || 0, h = img.height || img.naturalHeight || 0;
      if (w > 0 && h > 0) {
        const cvs = document.createElement('canvas'); cvs.width = w; cvs.height = h;
        const ctx = cvs.getContext('2d'); ctx.drawImage(img, 0, 0, w, h);
        emissiveCtxData = { data: ctx.getImageData(0, 0, w, h).data, w, h, flipY: !!eMap.flipY };
      }
    } catch { emissiveCtxData = null; }
  }

  let hawkGripIndices = [], hawkDirShaft = new THREE.Vector3(0, 1, 0), hawkDirBlade = new THREE.Vector3(0, 0, 1);
  if (hawkMesh && hawkVertIndices.length > 0) {
    const hPts = hawkVertIndices.map(vi => ({ vi, p: getSkinnedVertexWorld(hawkMesh, vi) }));
    const hPtMap = new Map(hPts.map(x => [x.vi, x.p]));
    const axis0 = pcaMainAxis(hPts.map(x => x.p));
    let min0 = Infinity, max0 = -Infinity;
    for (const item of hPts) { const pr = item.p.dot(axis0); if (pr < min0) min0 = pr; if (pr > max0) max0 = pr; }
    const len0 = max0 - min0 || 1, N = 32, spanAt = new Array(N).fill(0), winHalf = len0 * 0.06;
    for (let bIdx = 0; bIdx < N; bIdx++) {
      const prC = min0 + len0 * ((bIdx + 0.5) / N), slicePerp = [];
      for (const item of hPts) { const pr = item.p.dot(axis0); if (Math.abs(pr - prC) <= winHalf) slicePerp.push(item.p.clone().addScaledVector(axis0, -pr)); }
      if (slicePerp.length >= 2) {
        const avg = new THREE.Vector3(); slicePerp.forEach(u => avg.add(u)); avg.divideScalar(slicePerp.length);
        let maxR = 0; slicePerp.forEach(u => { const r = u.distanceTo(avg); if (r > maxR) maxR = r; });
        spanAt[bIdx] = maxR * 2;
      }
    }
    let bMax = 0;
    for (let bIdx = 1; bIdx < N; bIdx++) if (spanAt[bIdx] > spanAt[bMax]) bMax = bIdx;
    if (bMax < N * 0.5) { axis0.negate(); const oldMin = min0; min0 = -max0; max0 = -oldMin; spanAt.reverse(); bMax = N - 1 - bMax; }
    const baseCands = [];
    for (let bIdx = 2; bIdx <= Math.floor(N * 0.45); bIdx++) if (spanAt[bIdx] > 0) baseCands.push(spanAt[bIdx]);
    baseCands.sort((a, c) => a - c);
    const baseW = baseCands.length ? baseCands[Math.floor(baseCands.length * 0.5)] : spanAt[Math.floor(N * 0.25)];
    const headThr = Math.max(baseW * 1.42, (spanAt[bMax] || baseW) * 0.34);
    let bNeck = Math.floor(N * 0.55);
    for (let bIdx = Math.floor(N * 0.18); bIdx < bMax; bIdx++) { if (spanAt[bIdx] > headThr && spanAt[bIdx + 1] > headThr) { bNeck = bIdx; break; } }
    const shaftItems = hPts.filter(item => { const t = (item.p.dot(axis0) - min0) / len0; return t >= 0.03 && t <= (bNeck / N) * 0.88; });
    const dirShaft = shaftItems.length >= 6 ? pcaMainAxis(shaftItems.map(x => x.p)) : axis0.clone();
    if (dirShaft.dot(axis0) < 0) dirShaft.negate();

    const sSrc = shaftItems.length >= 3 ? shaftItems : hPts;
    let sMin = Infinity, sShaftMax = -Infinity;
    for (const item of sSrc) { const pr = item.p.dot(dirShaft); if (pr < sMin) sMin = pr; if (pr > sShaftMax) sShaftMax = pr; }
    const handleLen = Math.max(0.01, sShaftMax - sMin), sGrip = sMin + handleLen * 0.18;
    let gripBand = sSrc.filter(item => Math.abs(item.p.dot(dirShaft) - sGrip) <= handleLen * 0.10);
    if (gripBand.length < 3) gripBand = [...sSrc].sort((a, c) => Math.abs(a.p.dot(dirShaft) - sGrip) - Math.abs(c.p.dot(dirShaft) - sGrip)).slice(0, Math.min(10, sSrc.length));
    hawkGripIndices = gripBand.map(item => item.vi);

    const gripCenter = new THREE.Box3().setFromPoints(hawkGripIndices.map(vi => hPtMap.get(vi))).getCenter(new THREE.Vector3());
    const headItems = hPts.filter(item => item.p.dot(dirShaft) > sShaftMax), headSrc = headItems.length >= 6 ? headItems : hPts;
    const headPerps = headSrc.map(item => { const d = item.p.clone().sub(gripCenter); return d.addScaledVector(dirShaft, -d.dot(dirShaft)); });
    const bAxis = pcaMainAxis(headPerps);
    bAxis.addScaledVector(dirShaft, -bAxis.dot(dirShaft));
    if (bAxis.lengthSq() < 1e-8) bAxis.set(0, 0, 1); else bAxis.normalize();

    const glowDir = new THREE.Vector3();
    let glowWeightSum = 0, areaPos = 0, areaNeg = 0;
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), cr = new THREE.Vector3();
    for (let i = 0; i < hawkIndices.length; i += 3) {
      const ia = hawkIndices[i], ib = hawkIndices[i + 1], ic = hawkIndices[i + 2];
      const pA = hPtMap.get(ia), pB = hPtMap.get(ib), pC = hPtMap.get(ic);
      if (!pA || !pB || !pC) continue;
      const triC = pA.clone().add(pB).add(pC).multiplyScalar(1 / 3);
      if (triC.dot(dirShaft) <= sShaftMax) continue;
      e1.subVectors(pB, pA); e2.subVectors(pC, pA);
      const area = cr.crossVectors(e1, e2).length() * 0.5;
      const perp = triC.clone().sub(gripCenter); perp.addScaledVector(dirShaft, -perp.dot(dirShaft));
      const proj = perp.dot(bAxis);
      if (proj > 0) areaPos += area * proj; else areaNeg += area * (-proj);
      if (emissiveCtxData && uvAttr) {
        const u = THREE.MathUtils.euclideanModulo((uvAttr.getX(ia) + uvAttr.getX(ib) + uvAttr.getX(ic)) / 3, 1);
        let v = THREE.MathUtils.euclideanModulo((uvAttr.getY(ia) + uvAttr.getY(ib) + uvAttr.getY(ic)) / 3, 1);
        if (emissiveCtxData.flipY) v = 1 - v;
        const px = Math.min(emissiveCtxData.w - 1, Math.max(0, Math.floor(u * emissiveCtxData.w)));
        const py = Math.min(emissiveCtxData.h - 1, Math.max(0, Math.floor(v * emissiveCtxData.h)));
        const i4 = (py * emissiveCtxData.w + px) * 4;
        const lum = emissiveCtxData.data[i4] + emissiveCtxData.data[i4 + 1] + emissiveCtxData.data[i4 + 2];
        if (lum > 30) { const wgt = area * lum; glowDir.addScaledVector(perp, wgt); glowWeightSum += wgt; }
      }
    }
    const dirBlade = bAxis.clone();
    if (glowWeightSum > 0 && glowDir.lengthSq() > 1e-8) dirBlade.copy(glowDir).normalize();
    else if (areaNeg > areaPos) dirBlade.negate();
    const dirSide = new THREE.Vector3().crossVectors(dirShaft, dirBlade).normalize();
    dirBlade.crossVectors(dirSide, dirShaft).normalize();
    hawkDirShaft.copy(dirShaft); hawkDirBlade.copy(dirBlade);
  }

  let muzzleNode = null, muzzleFlash = null;
  if (bones.handR && bones.upperArmR && bones.lowerArmR) {
    setBoneEuler(bones.upperArmR, 0, 0.42, -1.25, 'YXZ');
    setBoneEuler(bones.lowerArmR, -1.15, 0, 0);
    setBoneEuler(bones.handR, 0, 0, 0);
    root.updateMatrixWorld(true);
    if (zakuMesh) zakuMesh.skeleton.update();

    const palmWorld = bones.handR.localToWorld(new THREE.Vector3(0, 0.08, 0));
    let hawkPalmWorld = palmWorld.clone();
    if (zakuMesh) {
      const handBoneIdx = zakuMesh.skeleton.bones.indexOf(bones.handR);
      const geo = zakuMesh.geometry, skinIdx = geo.attributes.skinIndex, skinWgt = geo.attributes.skinWeight;
      if (handBoneIdx !== -1 && skinIdx && skinWgt) {
        const hBoxLocal = new THREE.Box3(), vp = new THREE.Vector3(); let hCount = 0;
        for (let i = 0; i < geo.attributes.position.count; i++) {
          if (vertexWeightSum(skinIdx, skinWgt, i, handBoneIdx) > 0.5) {
            getSkinnedVertexWorld(zakuMesh, i, vp); bones.handR.worldToLocal(vp); hBoxLocal.expandByPoint(vp); hCount++;
          }
        }
        if (hCount > 0) {
          const hs = hBoxLocal.getSize(new THREE.Vector3());
          hawkPalmWorld = bones.handR.localToWorld(new THREE.Vector3(hBoxLocal.min.x + hs.x * 0.52, hBoxLocal.min.y + hs.y * 0.48, hBoxLocal.min.z + hs.z * 0.50));
        }
      }
    }

    if (gunMesh && bones.gunRoot) {
      bones.handR.attach(bones.gunRoot);
      for (let pass = 0; pass < 2; pass++) {
        root.updateMatrixWorld(true); gunMesh.skeleton.update();
        const curGrip = gunGripIndices.length ? avgVertWorld(gunMesh, gunGripIndices) : new THREE.Box3().setFromObject(gunMesh).getCenter(new THREE.Vector3());
        const shift = palmWorld.clone().sub(curGrip);
        const gw = new THREE.Vector3(); bones.gunRoot.getWorldPosition(gw); gw.add(shift);
        bones.gunRoot.position.copy(bones.handR.worldToLocal(gw));
      }
      root.updateMatrixWorld(true); gunMesh.skeleton.update();
      const muzzlePos = gunMuzzleIndices.length ? avgVertWorld(gunMesh, gunMuzzleIndices) : palmWorld.clone().add(new THREE.Vector3(0, 0, 1.2));
      muzzleNode = new THREE.Object3D(); muzzleNode.position.copy(muzzlePos);
      msHolder.add(muzzleNode); bones.handR.attach(muzzleNode);
      muzzleFlash = createMsMuzzleFlash(0.85); muzzleNode.add(muzzleFlash);
    }

    if (hawkMesh && bones.heatHawk) {
      const handWorldQuat = new THREE.Quaternion(); bones.handR.getWorldQuaternion(handWorldQuat);
      const handTip = new THREE.Vector3(0, 1, 0).applyQuaternion(handWorldQuat).normalize();
      const handThumb = new THREE.Vector3(0, 0, -1).applyQuaternion(handWorldQuat).normalize();
      const tgtShaft = handThumb.clone().multiplyScalar(0.96).addScaledVector(handTip, 0.28).normalize();
      const tgtBlade = handTip.clone().multiplyScalar(0.96).addScaledVector(handThumb, -0.28).normalize();
      const tgtSide = new THREE.Vector3().crossVectors(tgtShaft, tgtBlade).normalize();
      tgtBlade.crossVectors(tgtSide, tgtShaft).normalize();

      const curSide = new THREE.Vector3().crossVectors(hawkDirShaft, hawkDirBlade).normalize();
      const curBladeOrtho = new THREE.Vector3().crossVectors(curSide, hawkDirShaft).normalize();
      const mCur = new THREE.Matrix4().makeBasis(curSide, hawkDirShaft, curBladeOrtho);
      const mTgt = new THREE.Matrix4().makeBasis(tgtSide, tgtShaft, tgtBlade);
      const hawkQDelta = new THREE.Quaternion().setFromRotationMatrix(mTgt.multiply(mCur.transpose()));

      bones.handR.attach(bones.heatHawk);
      const hwq = new THREE.Quaternion(); bones.heatHawk.getWorldQuaternion(hwq); hwq.premultiply(hawkQDelta);
      const pwq = new THREE.Quaternion(); bones.handR.getWorldQuaternion(pwq);
      bones.heatHawk.quaternion.copy(pwq.invert().multiply(hwq));

      const gList = hawkGripIndices.length ? hawkGripIndices : hawkVertIndices;
      for (let pass = 0; pass < 2; pass++) {
        root.updateMatrixWorld(true); hawkMesh.skeleton.update();
        const curGrip = boxGripCenter(hawkMesh, gList);
        const shift = hawkPalmWorld.clone().sub(curGrip);
        const hw = new THREE.Vector3(); bones.heatHawk.getWorldPosition(hw); hw.add(shift);
        bones.heatHawk.position.copy(bones.handR.worldToLocal(hw));
      }
    }
  }

  for (const key in bones) {
    if (bones[key]?.userData.initQuat && key !== 'gunRoot' && key !== 'heatHawk') bones[key].quaternion.copy(bones[key].userData.initQuat);
  }
  root.updateMatrixWorld(true);
  if (zakuMesh) zakuMesh.skeleton.update();

  if (zakuMesh && bones.head) {
    const headBoneIdx = zakuMesh.skeleton.bones.indexOf(bones.head), monoBoneIdx = sk[7] ? zakuMesh.skeleton.bones.indexOf(sk[7]) : -1;
    const geo = zakuMesh.geometry, skinIdx = geo.attributes.skinIndex, skinWgt = geo.attributes.skinWeight;
    const headPts = [], headBox = new THREE.Box3(), vp = new THREE.Vector3();
    if (headBoneIdx !== -1 && skinIdx && skinWgt) {
      for (let i = 0; i < geo.attributes.position.count; i++) {
        const w = vertexWeightSum(skinIdx, skinWgt, i, headBoneIdx) + (monoBoneIdx !== -1 ? vertexWeightSum(skinIdx, skinWgt, i, monoBoneIdx) : 0);
        if (w > 0.5) { const p = getSkinnedVertexWorld(zakuMesh, i, vp.clone()); headPts.push(p); headBox.expandByPoint(p); }
      }
    }
    if (headPts.length > 0) {
      const hCenter = headBox.getCenter(new THREE.Vector3()), hSize = headBox.getSize(new THREE.Vector3());
      let bestPt = null, bestScore = -Infinity;
      for (const p of headPts) {
        if (Math.abs(p.x - hCenter.x) < hSize.x * 0.16 && p.z > hCenter.z + hSize.z * 0.10 && p.y > hCenter.y + hSize.y * 0.08) {
          const score = p.y * 0.72 + p.z * 0.68; if (score > bestScore) { bestScore = score; bestPt = p; }
        }
      }
      const mountPos = bestPt
        ? new THREE.Vector3(hCenter.x, bestPt.y - hSize.y * 0.02, bestPt.z - hSize.z * 0.06)
        : new THREE.Vector3(hCenter.x, headBox.max.y - hSize.y * 0.14, headBox.max.z - hSize.z * 0.20);
      hornGroup = createCommanderHorn(zakuCharHornColor);
      hornGroup.scale.setScalar(hSize.y * 0.78); hornGroup.position.copy(mountPos); hornGroup.rotation.x = 0.08;
      msHolder.add(hornGroup); bones.head.attach(hornGroup);
    }
  }

  const { backThrustersL, backThrustersR, footThrusters } = setupMsThrusters(zakuMesh, bones, msHolder, k, 0.20, 1.45, 0.15, 1.0);
  msHolder.rotation.y = Math.PI;
  root.updateMatrixWorld(true);

  const visual = {
    unitType: 'zaku', group: root, msHolder, bones, zakuMesh, gunMesh, hawkMesh, hornGroup,
    muzzleNode, mainMuzzle: muzzleNode || root, mainMuzzles: [muzzleNode || root],
    muzzleFlash, flashTimer: 0, backThrustersL, backThrustersR, footThrusters, thrusterFlames: [],
    ambac: { fwd: 0, left: 0, up: 0, yawRate: 0 }, localVel: { fwd: 0, left: 0, up: 0 }, isOggo: false
  };
  applyZakuColorVisual(visual, isChar);
  applyZakuWeaponVisual(visual, 'gun');
  return visual;
}

function applyZakuColorVisual(visual, isChar) {
  const tex = isChar && zakuCharTex ? zakuCharTex : zakuNormalTex;
  if (tex) {
    if (visual.zakuMesh?.material) { visual.zakuMesh.material.map = tex; visual.zakuMesh.material.needsUpdate = true; }
    if (visual.hawkMesh?.material) { visual.hawkMesh.material.map = tex; visual.hawkMesh.material.needsUpdate = true; }
  }
  if (visual.hornGroup) visual.hornGroup.visible = isChar;
}

function applyZakuWeaponVisual(visual, mode) {
  const isGun = (mode === 'gun');
  if (visual.gunMesh) visual.gunMesh.visible = isGun;
  if (!isGun && visual.muzzleFlash) visual.muzzleFlash.visible = false;
  if (visual.hawkMesh) {
    visual.hawkMesh.visible = !isGun;
    if (!isGun && visual.hawkMesh.material) { visual.hawkMesh.material.emissive?.setHex(0xff7733); visual.hawkMesh.material.emissiveIntensity = 1.6; }
  }
}

// ==========================================
// RGM-79 ジム 生成
// ==========================================
async function createGmVisualAsync() {
  const loader = new window.GLTFLoader();
  const gltf = await new Promise((resolve, reject) => loader.parse(gmBuffer.slice(0), '', resolve, reject));
  const root = new THREE.Group(), msHolder = new THREE.Group();
  root.add(msHolder);

  const m = gltf.scene;
  const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3());
  const k = MS_TARGET_HEIGHT / (s.y || 1);
  m.scale.setScalar(k); m.position.set(0, -b.min.y * k, 0);

  let bodyMesh = null, beamMesh = null, gunMesh = null, shieldMesh = null, beamAuraMesh = null;
  m.traverse((obj) => {
    if (obj.isMesh) {
      obj.frustumCulled = false;
      if (obj.name.includes('Object_49') || obj.material?.name === 'material') bodyMesh = obj;
      if (obj.name.includes('Object_50') || obj.material?.name === 'BEAM') beamMesh = obj;
    }
  });
  if (bodyMesh?.material) bodyMesh.material = bodyMesh.material.clone();
  if (beamMesh?.material) beamMesh.material = beamMesh.material.clone();

  const bones = {
    hips: findBySuffix(m, '_02'), spine: findBySuffix(m, '_03'), chest: findBySuffix(m, '_04'),
    neck: findBySuffix(m, '_05'), head: findBySuffix(m, '_06'),
    shoulderL: findBySuffix(m, '_07'), upperArmL: findBySuffix(m, '_08'), lowerArmL: findBySuffix(m, '_09'), handL: findBySuffix(m, '_010'),
    shoulderR: findBySuffix(m, '_016'), upperArmR: findBySuffix(m, '_017'), lowerArmR: findBySuffix(m, '_018'), handR: findBySuffix(m, '_00'), handRSub: findBySuffix(m, '_019'),
    gun: findBySuffix(m, '_020'),
    saberRoot: findBySuffix(m, '_022'), saberTip: findBySuffix(m, '_023'),
    saberSegs: [findBySuffix(m, '_024'), findBySuffix(m, '_025'), findBySuffix(m, '_026'), findBySuffix(m, '_027'), findBySuffix(m, '_028')],
    upperLegL: findBySuffix(m, '_029'), lowerLegL: findBySuffix(m, '_030'), footL: findBySuffix(m, '_031'),
    upperLegR: findBySuffix(m, '_032'), lowerLegR: findBySuffix(m, '_033'), footR: findBySuffix(m, '_034'),
    skirtFL: findBySuffix(m, '_035'), skirtFR: findBySuffix(m, '_036'),
    skirtSL: findBySuffix(m, '_037'), skirtSR: findBySuffix(m, '_039')
  };
  Object.values(bones).forEach(v => { if (Array.isArray(v)) v.forEach(saveInitTransform); else saveInitTransform(v); });
  msHolder.add(m);
  root.updateMatrixWorld(true);

  if (bones.hips) {
    const hp = new THREE.Vector3(); bones.hips.getWorldPosition(hp);
    m.position.x -= hp.x; m.position.z -= hp.z; m.position.y -= hp.y;
  }
  root.updateMatrixWorld(true);
  if (bodyMesh) bodyMesh.skeleton.update();
  if (beamMesh) beamMesh.skeleton.update();

  if (bodyMesh) {
    const shBones = ['_011', '_012', '_013', '_014'].map(sfx => findBySuffix(m, sfx)).filter(Boolean);
    const shIdxs = new Set(shBones.map(bn => bodyMesh.skeleton.bones.indexOf(bn)).filter(x => x !== -1));
    if (shIdxs.size > 0) {
      const shSplit = splitSkinnedPart(bodyMesh, shIdxs);
      if (shSplit) {
        shieldMesh = shSplit.mesh;
        if (!cachedGmShieldRef && bones.upperArmL && bones.lowerArmL) {
          setBoneEuler(bones.upperArmL, -0.90, -1.08, 0, 'YXZ');
          setBoneEuler(bones.lowerArmL, 0, 0.85, -1.18);
          root.updateMatrixWorld(true); shieldMesh.skeleton.update();
          const sPts = shSplit.verts.map(vi => getSkinnedVertexWorld(shieldMesh, vi));
          if (sPts.length > 0) {
            const sCenter = new THREE.Box3().setFromPoints(sPts).getCenter(new THREE.Vector3());
            const top = pcaMainAxis(sPts); if (top.y < 0) top.negate();
            const perp = sPts.map(p => { const d = p.clone().sub(sCenter); return d.addScaledVector(top, -d.dot(top)); });
            const width = pcaMainAxis(perp);
            const outward = new THREE.Vector3().crossVectors(top, width).normalize();
            if (outward.z < 0) outward.negate();
            cachedGmShieldRef = { top, outward };
          }
          bones.upperArmL.quaternion.copy(bones.upperArmL.userData.initQuat);
          bones.lowerArmL.quaternion.copy(bones.lowerArmL.userData.initQuat);
          root.updateMatrixWorld(true); shieldMesh.skeleton.update();
        }
      }
    }
  }

  let muzzleNode = null, beamMuzzleFlash = null;
  if (bodyMesh && bones.gun) {
    const gunBoneIdx = bodyMesh.skeleton.bones.indexOf(bones.gun);
    if (gunBoneIdx !== -1) {
      const split = splitSkinnedPart(bodyMesh, new Set([gunBoneIdx]));
      if (split) {
        gunMesh = split.mesh;
        const gBox = new THREE.Box3(), gPts = [];
        for (const vi of split.verts) { const p = getSkinnedVertexWorld(gunMesh, vi); gPts.push({ vi, p }); gBox.expandByPoint(p); }
        const gSize = gBox.getSize(new THREE.Vector3());
        const muzzleVis = gPts.filter(x => x.p.z > gBox.max.z - gSize.z * 0.08 && x.p.y > gBox.min.y + gSize.y * 0.35 && x.p.y < gBox.max.y - gSize.y * 0.12).map(x => x.vi);
        const fallbackVis = gPts.filter(x => x.p.z > gBox.max.z - gSize.z * 0.08).map(x => x.vi);
        const muzzlePos = muzzleVis.length ? avgVertWorld(gunMesh, muzzleVis) : (fallbackVis.length ? avgVertWorld(gunMesh, fallbackVis) : gBox.getCenter(new THREE.Vector3()).add(new THREE.Vector3(0, 0, gSize.z * 0.5)));

        muzzleNode = new THREE.Object3D(); muzzleNode.position.copy(muzzlePos);
        msHolder.add(muzzleNode); bones.gun.attach(muzzleNode);
        beamMuzzleFlash = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xff77ee, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        beamMuzzleFlash.scale.set(1, 1, 1.2); beamMuzzleFlash.visible = false; muzzleNode.add(beamMuzzleFlash);
      }
    }
  }

  const { vulcanNodeL, vulcanNodeR, vulcanFlashL, vulcanFlashR } = setupMsHeadVulcans(bodyMesh, bones.head, msHolder, k);

  if (beamMesh && bones.saberSegs.length === 5) {
    const bGeo = beamMesh.geometry, posAttr = bGeo.attributes.position, skinIdx = bGeo.attributes.skinIndex, skBones = beamMesh.skeleton.bones;
    const tipJointIdx = skBones.indexOf(bones.saberTip), segJointIdxs = bones.saberSegs.map(sb => skBones.indexOf(sb));
    const orderedJoints = [tipJointIdx, ...segJointIdxs], radiusByOrder = [0.010, 0.022, 0.022, 0.020, 0.015, 0.004];
    const groups = new Map();
    for (let i = 0; i < posAttr.count; i++) {
      const j = skinIdx.getX(i); if (!groups.has(j)) groups.set(j, []);
      groups.get(j).push({ i, p: new THREE.Vector3(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)) });
    }
    const centers = new Map();
    for (const [j, arr] of groups.entries()) { const c = new THREE.Vector3(); arr.forEach(item => c.add(item.p)); c.divideScalar(arr.length); centers.set(j, c); }
    const cStart = centers.get(tipJointIdx) || new THREE.Vector3(0.15, 1.57, -0.16);
    const cEnd = centers.get(segJointIdxs[segJointIdxs.length - 1]) || new THREE.Vector3(0.15, 1.56, -0.16);
    const axisDir = new THREE.Vector3().subVectors(cEnd, cStart);
    if (axisDir.lengthSq() < 1e-10) axisDir.set(0, -1, 0); else axisDir.normalize();
    const refUp = Math.abs(axisDir.x) < 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    const basisU = new THREE.Vector3().crossVectors(axisDir, refUp).normalize();
    const basisV = new THREE.Vector3().crossVectors(axisDir, basisU).normalize();
    const auraGeo = bGeo.clone(), auraPosAttr = auraGeo.attributes.position;

    for (let oIdx = 0; oIdx < orderedJoints.length; oIdx++) {
      const j = orderedJoints[oIdx], arr = groups.get(j);
      if (!arr || arr.length === 0) continue;
      const c = centers.get(j), R = radiusByOrder[oIdx] ?? 0.02;
      let maxU = 0, maxV = 0;
      const uvList = arr.map(item => {
        const d = item.p.clone().sub(c), along = d.dot(axisDir), u = d.dot(basisU), v = d.dot(basisV);
        if (Math.abs(u) > maxU) maxU = Math.abs(u); if (Math.abs(v) > maxV) maxV = Math.abs(v);
        return { i: item.i, along, u, v };
      });
      for (const item of uvList) {
        const un = maxU > 1e-6 ? item.u / maxU : 0, vn = maxV > 1e-6 ? item.v / maxV : 0, mag = Math.hypot(un, vn);
        const dirU = mag > 1e-5 ? un / mag : 0, dirV = mag > 1e-5 ? vn / mag : 0, radScale = mag > 0.15 ? 1.0 : 0.0;
        const pCore = c.clone().addScaledVector(axisDir, item.along).addScaledVector(basisU, dirU * R * radScale).addScaledVector(basisV, dirV * R * radScale);
        posAttr.setXYZ(item.i, pCore.x, pCore.y, pCore.z);
        const pAura = c.clone().addScaledVector(axisDir, item.along).addScaledVector(basisU, dirU * R * 1.38 * radScale).addScaledVector(basisV, dirV * R * 1.38 * radScale);
        auraPosAttr.setXYZ(item.i, pAura.x, pAura.y, pAura.z);
      }
    }
    posAttr.needsUpdate = true; auraPosAttr.needsUpdate = true;
    if (beamMesh.material) { beamMesh.material.color?.setHex(0xffffff); beamMesh.material.emissive?.setHex(0xffc2ff); beamMesh.material.emissiveIntensity = 3.2; }
    beamAuraMesh = new THREE.SkinnedMesh(auraGeo, new THREE.MeshBasicMaterial({
      color: 0xff22ee, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    }));
    beamAuraMesh.frustumCulled = false; beamMesh.parent.add(beamAuraMesh);
    beamAuraMesh.bind(beamMesh.skeleton, beamMesh.bindMatrix);
    beamMesh.visible = false; beamAuraMesh.visible = false;
  }

  const { backThrustersL, backThrustersR, footThrusters } = setupMsThrusters(bodyMesh, bones, msHolder, k, 0.19, 1.45, 0.14, 1.0);
  msHolder.rotation.y = Math.PI;
  root.updateMatrixWorld(true);

  const visual = {
    unitType: 'gm', group: root, msHolder, bones, bodyMesh, gunMesh, shieldMesh, beamMesh, beamAuraMesh,
    muzzleNode, mainMuzzle: muzzleNode || root, mainMuzzles: [muzzleNode || root],
    beamMuzzleFlash, vulcanNodeL, vulcanNodeR, vulcanMuzzles: [vulcanNodeL || root, vulcanNodeR || root],
    vulcanFlashL, vulcanFlashR, flashTimer: 0, vulcanFlashTimer: 0,
    saberAttached: false, drawTimer: 0,
    backThrustersL, backThrustersR, footThrusters, thrusterFlames: [],
    ambac: { fwd: 0, left: 0, up: 0, yawRate: 0 }, localVel: { fwd: 0, left: 0, up: 0 }, isOggo: false
  };
  applyGmWeaponVisual(visual, 'gun', true);
  return visual;
}

async function ensureGmShieldRefAsync() {
  if (cachedGmShieldRef) return cachedGmShieldRef;
  if (gmBuffer) {
    try { await createGmVisualAsync(); } catch {}
  }
  return cachedGmShieldRef || {
    top: new THREE.Vector3(-0.26, 0.94, -0.22).normalize(),
    outward: new THREE.Vector3(0.18, 0.18, 0.96).normalize()
  };
}

function setGmSaberBladeState(visual, ratio, slashPhase = 0) {
  const segs = visual.bones.saberSegs;
  if (!segs || !segs.length) return;
  if (ratio <= 0.001) {
    segs.forEach(seg => { if (!seg || !seg.userData.initPos) return; seg.position.copy(seg.userData.initPos); seg.quaternion.copy(seg.userData.initQuat); });
    return;
  }
  const swingBend = slashPhase > 0.01 ? Math.sin(slashPhase * Math.PI) * 0.08 : 0;
  segs.forEach((seg, idx) => {
    if (!seg || !seg.userData.initPos) return;
    seg.position.y = THREE.MathUtils.lerp(seg.userData.initPos.y, idx === 0 ? 0.04 : 0.215, ratio);
    _eTmp.set((-0.062 - swingBend) * ratio, 0, -0.020 * ratio, 'XYZ');
    _qTmp.setFromEuler(_eTmp);
    seg.quaternion.copy(seg.userData.initQuat).multiply(_qTmp);
  });
}

function attachGmSaberToHand(visual) {
  const { saberRoot, handRSub } = visual.bones;
  if (!saberRoot || !handRSub || visual.saberAttached) return;
  handRSub.add(saberRoot);
  saberRoot.position.set(0, -0.035, 0.015);
  saberRoot.rotation.set(-0.32, 0, 0);
  visual.saberAttached = true;
}

function attachGmSaberToBack(visual) {
  const { saberRoot, chest } = visual.bones;
  if (!saberRoot || !chest) return;
  chest.add(saberRoot);
  if (saberRoot.userData.initPos) saberRoot.position.copy(saberRoot.userData.initPos);
  if (saberRoot.userData.initQuat) saberRoot.quaternion.copy(saberRoot.userData.initQuat);
  visual.saberAttached = false;
}

function applyGmWeaponVisual(visual, mode, immediate = false) {
  const isGun = (mode === 'gun');
  if (visual.gunMesh) visual.gunMesh.visible = isGun;
  if (isGun) {
    attachGmSaberToBack(visual); setGmSaberBladeState(visual, 0);
    if (visual.beamMesh) visual.beamMesh.visible = false;
    if (visual.beamAuraMesh) visual.beamAuraMesh.visible = false;
    visual.drawTimer = 0;
  } else if (immediate) {
    attachGmSaberToHand(visual);
    if (visual.beamMesh) visual.beamMesh.visible = true;
    if (visual.beamAuraMesh) visual.beamAuraMesh.visible = true;
    setGmSaberBladeState(visual, 1, 0); visual.drawTimer = 0;
  } else {
    visual.saberAttached = false; visual.drawTimer = 1.0;
  }
}

// ==========================================
// RX-78-2 ガンダム 生成
// ==========================================
async function createGundamVisualAsync() {
  const gmShieldRef = await ensureGmShieldRefAsync();
  const loader = new window.GLTFLoader();
  const gltf = await new Promise((resolve, reject) => loader.parse(gundamBuffer.slice(0), '', resolve, reject));
  const root = new THREE.Group(), msHolder = new THREE.Group();
  root.add(msHolder);

  const m = gltf.scene;
  let bodyMesh = null;
  m.traverse((obj) => {
    if (obj.isMesh) { obj.frustumCulled = false; if (!bodyMesh || obj.material?.name === 'GUNDAM') bodyMesh = obj; }
  });
  if (bodyMesh?.material) bodyMesh.material = bodyMesh.material.clone();

  const sk = bodyMesh?.skeleton?.bones || [];
  sk.forEach(saveInitTransform);

  const bones = {
    hips: sk[2] || null, pelvis: sk[3] || null,
    upperLegL: sk[4] || null, lowerLegL: sk[5] || null, footL: sk[6] || null,
    upperLegR: sk[10] || null, lowerLegR: sk[11] || null, footR: sk[12] || null,
    skirtSL: sk[16] || null, skirtFL: sk[17] || null, skirtSR: sk[18] || null, skirtFR: sk[19] || null,
    spine: sk[21] || null, chest: sk[22] || null, neck: sk[23] || null, head: sk[24] || null,
    clavicleL: sk[25] || null, upperArmL: sk[26] || null, lowerArmL: sk[27] || null, handL: sk[28] || null, handTipL: sk[29] || null, shoulderArmorL: sk[31] || null,
    clavicleR: sk[32] || null, upperArmR: sk[33] || null, lowerArmR: sk[34] || null, handR: sk[35] || null, handTipR: sk[36] || null, shoulderArmorR: sk[38] || null,
    prop35: sk[40] || null, prop41: sk[41] || null, prop40: sk[42] || null,
    prop45: sk[43] || null, prop44: sk[46] || null, prop46: sk[47] || null
  };

  msHolder.add(m);
  root.updateMatrixWorld(true);
  if (bodyMesh) bodyMesh.skeleton.update();

  let k = 3.2;
  if (bodyMesh) {
    const geo = bodyMesh.geometry, skinIdx = geo.attributes.skinIndex, bodyBox = new THREE.Box3(), vp = new THREE.Vector3();
    let bCount = 0;
    for (let i = 0; i < geo.attributes.position.count; i++) {
      if ((skinIdx ? skinIdx.getX(i) : 0) <= 38) { getSkinnedVertexWorld(bodyMesh, i, vp); bodyBox.expandByPoint(vp); bCount++; }
    }
    const bSize = bCount > 0 ? bodyBox.getSize(new THREE.Vector3()) : new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    k = MS_TARGET_HEIGHT / (bSize.y || 1);
    m.scale.setScalar(k); m.position.set(0, -(bCount > 0 ? bodyBox.min.y : 0) * k, 0);
  }
  root.updateMatrixWorld(true);
  if (bones.hips) {
    const hp = new THREE.Vector3(); bones.hips.getWorldPosition(hp);
    m.position.x -= hp.x; m.position.z -= hp.z; m.position.y -= hp.y;
  }
  root.updateMatrixWorld(true);
  if (bodyMesh) bodyMesh.skeleton.update();

  const rifleSplit = splitSkinnedPart(bodyMesh, new Set([43, 44, 45, 46]));
  const shieldSplit = splitSkinnedPart(bodyMesh, new Set([41, 42]));
  const p46Split = splitSkinnedPart(bodyMesh, new Set([47]));
  const gunMesh = rifleSplit?.mesh || null;
  const shieldMesh = shieldSplit?.mesh || null;
  const rSaberMesh = p46Split?.mesh || null;

  const scopeVerts = [], shieldGripJointVerts = [];
  if (gunMesh && gunMesh.geometry.attributes.skinIndex && rifleSplit) {
    const sIdx = gunMesh.geometry.attributes.skinIndex;
    for (const vi of rifleSplit.verts) if (sIdx.getX(vi) === 46) scopeVerts.push(vi);
  }
  if (shieldMesh && shieldMesh.geometry.attributes.skinIndex && shieldSplit) {
    const sIdx = shieldMesh.geometry.attributes.skinIndex;
    for (const vi of shieldSplit.verts) if (sIdx.getX(vi) === 41) shieldGripJointVerts.push(vi);
  }

  let muzzleVis = [], shieldTopVis = [], shieldHandGripVis = [];
  if (gltf.animations && gltf.animations.length > 0 && bodyMesh) {
    const clip = gltf.animations[0], mixer = new THREE.AnimationMixer(m);
    mixer.clipAction(clip).play();
    let tBest = 0, bestScore = -Infinity, tShieldBest = 0, bestShieldDist = Infinity;
    const hrPos = new THREE.Vector3(), hlPos = new THREE.Vector3(), vp = new THREE.Vector3();
    for (let s = 0; s <= 16; s++) {
      const t = (s / 16) * (clip.duration || 1);
      mixer.setTime(t); root.updateMatrixWorld(true);
      if (gunMesh && bones.handR && rifleSplit) {
        gunMesh.skeleton.update(); bones.handR.getWorldPosition(hrPos);
        const rBox = new THREE.Box3();
        for (const vi of rifleSplit.verts) rBox.expandByPoint(getSkinnedVertexWorld(gunMesh, vi, vp));
        const sc = rBox.getSize(new THREE.Vector3()).z - rBox.getCenter(new THREE.Vector3()).distanceTo(hrPos) * 2.4;
        if (sc > bestScore) { bestScore = sc; tBest = t; }
      }
      if (shieldMesh && bones.handL && shieldSplit) {
        shieldMesh.skeleton.update();
        const hl = bones.handL.getWorldPosition(hlPos);
        const hlTip = bones.handTipL ? bones.handTipL.getWorldPosition(new THREE.Vector3()) : hl;
        const pL = hl.clone().lerp(hlTip, 0.45);
        let minD = Infinity;
        for (const vi of shieldSplit.verts) { const d = getSkinnedVertexWorld(shieldMesh, vi, vp).distanceToSquared(pL); if (d < minD) minD = d; }
        if (minD < bestShieldDist) { bestShieldDist = minD; tShieldBest = t; }
      }
    }
    mixer.setTime(tBest); root.updateMatrixWorld(true);
    if (gunMesh && rifleSplit) {
      gunMesh.skeleton.update();
      const gBoxB = new THREE.Box3(), gPtsB = [];
      for (const vi of rifleSplit.verts) { const p = getSkinnedVertexWorld(gunMesh, vi); gPtsB.push({ vi, p }); gBoxB.expandByPoint(p); }
      const gSizeB = gBoxB.getSize(new THREE.Vector3());
      muzzleVis = gPtsB.filter(x => x.p.z > gBoxB.max.z - gSizeB.z * 0.08).map(x => x.vi);
    }
    mixer.setTime(tShieldBest); root.updateMatrixWorld(true);
    if (shieldMesh && shieldSplit && bones.handL) {
      shieldMesh.skeleton.update();
      const hl = bones.handL.getWorldPosition(new THREE.Vector3());
      const hlTip = bones.handTipL ? bones.handTipL.getWorldPosition(new THREE.Vector3()) : hl;
      const pL = hl.clone().lerp(hlTip, 0.45);
      const sPtsB = [];
      for (const vi of shieldSplit.verts) { const p = getSkinnedVertexWorld(shieldMesh, vi); sPtsB.push({ vi, p, d: p.distanceTo(pL) }); }
      sPtsB.sort((a, b) => a.d - b.d);
      if (sPtsB.length > 0 && sPtsB[0].d < 0.25 * k) {
        const thr = sPtsB[0].d + 0.06 * k;
        shieldHandGripVis = sPtsB.filter(x => x.d <= thr).slice(0, 24).map(x => x.vi);
      }
    }
    mixer.setTime(0); root.updateMatrixWorld(true);
    if (shieldMesh && shieldSplit) {
      shieldMesh.skeleton.update();
      const sBox0 = new THREE.Box3(), sPts0 = [];
      for (const vi of shieldSplit.verts) { const p = getSkinnedVertexWorld(shieldMesh, vi); sPts0.push({ vi, p }); sBox0.expandByPoint(p); }
      const sSize0 = sBox0.getSize(new THREE.Vector3());
      shieldTopVis = sPts0.filter(x => x.p.y > sBox0.max.y - sSize0.y * 0.18).map(x => x.vi);
    }
    mixer.stopAllAction();
  }

  for (let i = 0; i < sk.length; i++) {
    const bn = sk[i];
    if (bn && bn.userData.initQuat) {
      bn.quaternion.copy(bn.userData.initQuat); bn.position.copy(bn.userData.initPos); bn.scale.copy(bn.userData.initScale);
    }
  }
  root.updateMatrixWorld(true);
  if (bodyMesh) bodyMesh.skeleton.update();
  if (gunMesh) gunMesh.skeleton.update();
  if (shieldMesh) shieldMesh.skeleton.update();
  if (rSaberMesh) rSaberMesh.skeleton.update();

  let saberBladeRoot = null, saberSegs = [];
  let saberBackPos = null, saberBackQuat = null, saberHandPos = null, saberHandQuat = null;
  if (rSaberMesh && bones.prop46 && bones.chest && p46Split && p46Split.verts.length > 0) {
    const cp = bones.chest.getWorldPosition(new THREE.Vector3());
    const np = bones.neck ? bones.neck.getWorldPosition(new THREE.Vector3()) : cp.clone().add(new THREE.Vector3(0, 0.26 * k, 0));
    const socketPos = bones.prop35
      ? bones.prop35.getWorldPosition(new THREE.Vector3())
      : new THREE.Vector3(cp.x - 0.188 * k, cp.y + 0.3966 * k, cp.z - 0.1767 * k);

    let tgtAxis = new THREE.Vector3(-0.2588, 0.9659, -0.04).normalize();
    if (bones.prop35) {
      const q35 = new THREE.Quaternion(); bones.prop35.getWorldQuaternion(q35);
      tgtAxis = new THREE.Vector3(0, -1, 0).applyQuaternion(q35).add(new THREE.Vector3(0, 0, -0.04)).normalize();
    }

    let lMaxY = -Infinity, lCount = 0;
    const lBox = new THREE.Box3(), vp = new THREE.Vector3();
    const chestIdx = bodyMesh.skeleton.bones.indexOf(bones.chest);
    const sIdx = bodyMesh.geometry.attributes.skinIndex;
    if (chestIdx !== -1 && sIdx) {
      for (let i = 0; i < bodyMesh.geometry.attributes.position.count; i++) {
        if (sIdx.getX(i) === chestIdx) {
          getSkinnedVertexWorld(bodyMesh, i, vp);
          if (vp.x > cp.x + 0.12 * k && vp.y > np.y + 0.03 * k && vp.z < cp.z - 0.08 * k) {
            lBox.expandByPoint(vp); if (vp.y > lMaxY) lMaxY = vp.y; lCount++;
          }
        }
      }
    }

    const p46Pts = p46Split.verts.map(vi => getSkinnedVertexWorld(rSaberMesh, vi));
    const p46Axis = pcaMainAxis(p46Pts);
    if (p46Axis.y < 0) p46Axis.negate();

    bones.chest.attach(bones.prop46);
    const qDelta = new THREE.Quaternion().setFromUnitVectors(p46Axis, tgtAxis);
    const rq = new THREE.Quaternion(); bones.prop46.getWorldQuaternion(rq); rq.premultiply(qDelta);
    const pq = new THREE.Quaternion(); bones.chest.getWorldQuaternion(pq);
    bones.prop46.quaternion.copy(pq.invert().multiply(rq));

    for (let pass = 0; pass < 2; pass++) {
      root.updateMatrixWorld(true); rSaberMesh.skeleton.update();
      const curC = boxGripCenter(rSaberMesh, p46Split.verts);
      const shift = socketPos.clone().sub(curC);
      const pw = new THREE.Vector3(); bones.prop46.getWorldPosition(pw); pw.add(shift);
      bones.prop46.position.copy(bones.chest.worldToLocal(pw));
    }

    root.updateMatrixWorld(true); rSaberMesh.skeleton.update();
    let rMaxY = -Infinity, rMinY = Infinity;
    for (const vi of p46Split.verts) {
      const p = getSkinnedVertexWorld(rSaberMesh, vi, vp);
      if (p.y > rMaxY) rMaxY = p.y; if (p.y < rMinY) rMinY = p.y;
    }
    const rLenY = Math.max(0.15, rMaxY - rMinY);
    const targetTopY = lCount > 0 ? lMaxY : (socketPos.y + rLenY * 0.28);
    const alongDelta = (targetTopY - rMaxY) / Math.max(0.4, tgtAxis.y);
    const pw2 = new THREE.Vector3(); bones.prop46.getWorldPosition(pw2);
    pw2.addScaledVector(tgtAxis, alongDelta);
    if (lCount > 0) {
      const lCenter = lBox.getCenter(new THREE.Vector3());
      const curC2 = boxGripCenter(rSaberMesh, p46Split.verts);
      pw2.x += (-lCenter.x - curC2.x) * 0.5;
    }
    bones.prop46.position.copy(bones.chest.worldToLocal(pw2));
    root.updateMatrixWorld(true); rSaberMesh.skeleton.update();

    saberBackPos = bones.prop46.position.clone();
    saberBackQuat = bones.prop46.quaternion.clone();

    let maxPNow = -Infinity, minPNow = Infinity;
    const pNowList = [];
    for (const vi of p46Split.verts) {
      const p = getSkinnedVertexWorld(rSaberMesh, vi, vp).clone();
      const pr = p.dot(tgtAxis);
      if (pr > maxPNow) maxPNow = pr; if (pr < minPNow) minPNow = pr;
      pNowList.push({ p, pr });
    }
    const saberSpan = Math.max(0.15, maxPNow - minPNow);
    const emitterPts = pNowList.filter(x => x.pr >= maxPNow - saberSpan * 0.12).map(x => x.p);
    const emitterPos = new THREE.Vector3();
    emitterPts.forEach(p => emitterPos.add(p));
    emitterPos.divideScalar(emitterPts.length || 1);

    const kGm = 3.44;
    saberBladeRoot = new THREE.Group();
    const coreMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffc2ff, emissiveIntensity: 3.2, roughness: 0.2 });
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xff22ee, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const segRadii = [0.016, 0.022, 0.022, 0.020, 0.015, 0.004];
    let parentNode = saberBladeRoot;
    for (let idx = 0; idx < 5; idx++) {
      const segPivot = new THREE.Group();
      const segLen = (idx === 0 ? 0.15 : 0.215) * kGm;
      const yOff = idx === 0 ? 0 : (idx === 1 ? 0.145 * kGm : 0.210 * kGm);
      segPivot.position.set(0, yOff, 0);
      segPivot.userData.baseY = yOff * 0.2;
      segPivot.userData.targetY = yOff;

      const rBot = segRadii[idx] * kGm, rTop = segRadii[idx + 1] * kGm;
      const cGeo = new THREE.CylinderGeometry(rTop, rBot, segLen, 10); cGeo.translate(0, segLen * 0.5, 0);
      const aGeo = new THREE.CylinderGeometry(rTop * 1.38, rBot * 1.38, segLen * 1.01, 10); aGeo.translate(0, segLen * 0.5, 0);
      segPivot.add(new THREE.Mesh(cGeo, coreMat), new THREE.Mesh(aGeo, auraMat));
      parentNode.add(segPivot);
      saberSegs.push(segPivot);
      parentNode = segPivot;
    }
    saberBladeRoot.position.copy(emitterPos);
    saberBladeRoot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tgtAxis);
    saberBladeRoot.visible = false;
    msHolder.add(saberBladeRoot);
    bones.prop46.attach(saberBladeRoot);

    if (bones.handR && bones.upperArmR && bones.lowerArmR) {
      setBoneEuler(bones.upperArmR, -1.05, 0.48, 0, 'YXZ');
      setBoneEuler(bones.lowerArmR, 0, 0, 0.60);
      setBoneEuler(bones.handR, 0, 0, 0);
      root.updateMatrixWorld(true); rSaberMesh.skeleton.update();

      const hPos = bones.handR.getWorldPosition(new THREE.Vector3());
      const saberPalm = bones.handTipR
        ? hPos.clone().lerp(bones.handTipR.getWorldPosition(new THREE.Vector3()), 0.45)
        : bones.handR.localToWorld(new THREE.Vector3(0, 0.032, 0));

      const curNowAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(saberBladeRoot.getWorldQuaternion(new THREE.Quaternion())).normalize();
      const tgtHandAxis = new THREE.Vector3(0.05, 0.55, 1.0).normalize();
      bones.handR.attach(bones.prop46);
      const qHandDelta = new THREE.Quaternion().setFromUnitVectors(curNowAxis, tgtHandAxis);
      const hq = new THREE.Quaternion(); bones.prop46.getWorldQuaternion(hq); hq.premultiply(qHandDelta);
      const hpq = new THREE.Quaternion(); bones.handR.getWorldQuaternion(hpq);
      bones.prop46.quaternion.copy(hpq.invert().multiply(hq));

      for (let pass = 0; pass < 2; pass++) {
        root.updateMatrixWorld(true); rSaberMesh.skeleton.update();
        const curHiltC = boxGripCenter(rSaberMesh, p46Split.verts);
        const shift = saberPalm.clone().sub(curHiltC);
        const pw = new THREE.Vector3(); bones.prop46.getWorldPosition(pw); pw.add(shift);
        bones.prop46.position.copy(bones.handR.worldToLocal(pw));
      }
      saberHandPos = bones.prop46.position.clone();
      saberHandQuat = bones.prop46.quaternion.clone();

      bones.chest.add(bones.prop46);
      bones.prop46.position.copy(saberBackPos);
      bones.prop46.quaternion.copy(saberBackQuat);
      bones.upperArmR.quaternion.copy(bones.upperArmR.userData.initQuat);
      bones.lowerArmR.quaternion.copy(bones.lowerArmR.userData.initQuat);
      root.updateMatrixWorld(true); rSaberMesh.skeleton.update();
    }
  }

  if (shieldMesh && bones.prop41 && bones.upperArmL && bones.lowerArmL && bones.handL && shieldSplit) {
    const sPts0 = shieldSplit.verts.map(vi => getSkinnedVertexWorld(shieldMesh, vi));
    const sCenter0 = new THREE.Box3().setFromPoints(sPts0).getCenter(new THREE.Vector3());
    const curTop = pcaMainAxis(sPts0);
    if (shieldTopVis.length > 0 && avgVertWorld(shieldMesh, shieldTopVis).sub(sCenter0).dot(curTop) < 0) curTop.negate();
    else if (shieldTopVis.length === 0 && curTop.y < 0) curTop.negate();

    const perp = sPts0.map(p => { const d = p.clone().sub(sCenter0); return d.addScaledVector(curTop, -d.dot(curTop)); });
    const curWidth = pcaMainAxis(perp);
    const curOutward = new THREE.Vector3().crossVectors(curTop, curWidth).normalize();
    if (bones.prop40) {
      const p40 = bones.prop40.getWorldPosition(new THREE.Vector3());
      const p41 = bones.prop41.getWorldPosition(new THREE.Vector3());
      if (p40.sub(p41).dot(curOutward) < 0) curOutward.negate();
    }
    curWidth.crossVectors(curTop, curOutward).normalize();

    setBoneEuler(bones.upperArmL, -0.90, -1.08, 0, 'YXZ');
    setBoneEuler(bones.lowerArmL, 0, 0.85, -1.18);
    setBoneEuler(bones.handL, 0, 0, 0);
    root.updateMatrixWorld(true);
    bodyMesh.skeleton.update(); shieldMesh.skeleton.update();

    const tgtTop = gmShieldRef.top.clone();
    const tgtOutward = gmShieldRef.outward.clone();
    const tgtWidth = new THREE.Vector3().crossVectors(tgtTop, tgtOutward).normalize();
    tgtOutward.crossVectors(tgtWidth, tgtTop).normalize();

    const mCur = new THREE.Matrix4().makeBasis(curWidth, curTop, curOutward);
    const mTgt = new THREE.Matrix4().makeBasis(tgtWidth, tgtTop, tgtOutward);
    const qDelta = new THREE.Quaternion().setFromRotationMatrix(mTgt.multiply(mCur.transpose()));

    bones.handL.attach(bones.prop41);
    const sq = new THREE.Quaternion(); bones.prop41.getWorldQuaternion(sq); sq.premultiply(qDelta);
    const pq = new THREE.Quaternion(); bones.handL.getWorldQuaternion(pq);
    bones.prop41.quaternion.copy(pq.invert().multiply(sq));

    root.updateMatrixWorld(true); shieldMesh.skeleton.update();
    let sGripVerts = shieldHandGripVis;
    if (sGripVerts.length === 0) {
      if (shieldGripJointVerts.length > 0 && shieldGripJointVerts.length < shieldSplit.verts.length * 0.45) {
        sGripVerts = shieldGripJointVerts;
      } else {
        let minOut = Infinity, maxOut = -Infinity;
        const vp = new THREE.Vector3();
        const sWithOut = shieldSplit.verts.map(vi => {
          const p = getSkinnedVertexWorld(shieldMesh, vi, vp).clone();
          const pr = p.dot(tgtOutward);
          if (pr < minOut) minOut = pr; if (pr > maxOut) maxOut = pr;
          return { vi, pr };
        });
        const thick = Math.max(0.05, maxOut - minOut);
        sGripVerts = sWithOut.filter(x => x.pr < minOut + thick * 0.25).map(x => x.vi);
      }
    }

    const hPosL = bones.handL.getWorldPosition(new THREE.Vector3());
    const palmL = bones.handTipL
      ? hPosL.clone().lerp(bones.handTipL.getWorldPosition(new THREE.Vector3()), 0.45)
      : bones.handL.localToWorld(new THREE.Vector3(0, 0.032, 0));
    const tgtGripPos = palmL.clone().addScaledVector(tgtOutward, 0.015);

    for (let pass = 0; pass < 2; pass++) {
      root.updateMatrixWorld(true); shieldMesh.skeleton.update();
      const curGrip = sGripVerts.length ? boxGripCenter(shieldMesh, sGripVerts) : boxGripCenter(shieldMesh, shieldSplit.verts);
      const shift = tgtGripPos.clone().sub(curGrip);
      const pw = new THREE.Vector3(); bones.prop41.getWorldPosition(pw); pw.add(shift);
      bones.prop41.position.copy(bones.handL.worldToLocal(pw));
    }

    bones.upperArmL.quaternion.copy(bones.upperArmL.userData.initQuat);
    bones.lowerArmL.quaternion.copy(bones.lowerArmL.userData.initQuat);
    root.updateMatrixWorld(true);
  }

  let muzzleNode = null, beamMuzzleFlash = null;
  if (gunMesh && bones.prop45 && bones.upperArmR && bones.lowerArmR && bones.handR && rifleSplit) {
    const rPts0 = rifleSplit.verts.map(vi => getSkinnedVertexWorld(gunMesh, vi));
    const rCenter0 = new THREE.Box3().setFromPoints(rPts0).getCenter(new THREE.Vector3());
    const dirBarrel = pcaMainAxis(rPts0);
    if (muzzleVis.length > 0 && avgVertWorld(gunMesh, muzzleVis).sub(rCenter0).dot(dirBarrel) < 0) dirBarrel.negate();
    else if (muzzleVis.length === 0 && dirBarrel.z < 0) dirBarrel.negate();

    let upHint = new THREE.Vector3(0, 1, 0);
    if (scopeVerts.length > 0) upHint = avgVertWorld(gunMesh, scopeVerts).sub(rCenter0);
    else if (bones.prop44) upHint = bones.prop44.getWorldPosition(new THREE.Vector3()).sub(bones.prop45.getWorldPosition(new THREE.Vector3()));
    const dirUp = upHint.clone().addScaledVector(dirBarrel, -upHint.dot(dirBarrel));
    if (dirUp.lengthSq() < 1e-6) dirUp.set(0, 1, 0); else dirUp.normalize();
    const dirSide = new THREE.Vector3().crossVectors(dirUp, dirBarrel).normalize();
    dirUp.crossVectors(dirBarrel, dirSide).normalize();

    setBoneEuler(bones.upperArmR, -1.46, 1.44, 0, 'YXZ');
    setBoneEuler(bones.lowerArmR, 0, 0, 0.34);
    setBoneEuler(bones.handR, 0, 0, 0);
    root.updateMatrixWorld(true);
    bodyMesh.skeleton.update(); gunMesh.skeleton.update();

    const hPos = bones.handR.getWorldPosition(new THREE.Vector3());
    const palmWorld = bones.handTipR
      ? hPos.clone().lerp(bones.handTipR.getWorldPosition(new THREE.Vector3()), 0.45)
      : bones.handR.localToWorld(new THREE.Vector3(0, 0.032, 0));

    const tgtFwd = new THREE.Vector3(0, 0.12, 1).normalize();
    const tgtUp = new THREE.Vector3(0, 1, 0);
    const tgtSide = new THREE.Vector3().crossVectors(tgtUp, tgtFwd).normalize();
    tgtUp.crossVectors(tgtFwd, tgtSide).normalize();

    const mCur = new THREE.Matrix4().makeBasis(dirSide, dirUp, dirBarrel);
    const mTgt = new THREE.Matrix4().makeBasis(tgtSide, tgtUp, tgtFwd);
    const qDelta = new THREE.Quaternion().setFromRotationMatrix(mTgt.multiply(mCur.transpose()));

    bones.handR.attach(bones.prop45);
    const rq = new THREE.Quaternion(); bones.prop45.getWorldQuaternion(rq); rq.premultiply(qDelta);
    const pq = new THREE.Quaternion(); bones.handR.getWorldQuaternion(pq);
    bones.prop45.quaternion.copy(pq.invert().multiply(rq));

    root.updateMatrixWorld(true); gunMesh.skeleton.update();
    const gBox = new THREE.Box3(), gPts = [];
    for (const vi of rifleSplit.verts) { const p = getSkinnedVertexWorld(gunMesh, vi); gPts.push({ vi, p }); gBox.expandByPoint(p); }
    const gSize = gBox.getSize(new THREE.Vector3());

    const bottomPts = gPts.filter(x => x.p.y < gBox.min.y + gSize.y * 0.28);
    let gripVerts = [];
    if (bottomPts.length > 0) {
      let minBZ = Infinity;
      for (const x of bottomPts) if (x.p.z < minBZ) minBZ = x.p.z;
      gripVerts = bottomPts.filter(x => x.p.z <= minBZ + gSize.z * 0.12).map(x => x.vi);
    }
    if (gripVerts.length === 0) gripVerts = gPts.filter(x => x.p.z < gBox.min.z + gSize.z * 0.35 && x.p.y < gBox.min.y + gSize.y * 0.38).map(x => x.vi);

    for (let pass = 0; pass < 2; pass++) {
      root.updateMatrixWorld(true); gunMesh.skeleton.update();
      const curGrip = gripVerts.length ? boxGripCenter(gunMesh, gripVerts) : boxGripCenter(gunMesh, rifleSplit.verts);
      const shift = palmWorld.clone().sub(curGrip);
      const rw = new THREE.Vector3(); bones.prop45.getWorldPosition(rw); rw.add(shift);
      bones.prop45.position.copy(bones.handR.worldToLocal(rw));
    }

    root.updateMatrixWorld(true); gunMesh.skeleton.update();
    const muzzlePos = muzzleVis.length ? avgVertWorld(gunMesh, muzzleVis) : palmWorld.clone().add(new THREE.Vector3(0, 0.22, 1.8));
    muzzleNode = new THREE.Object3D(); muzzleNode.position.copy(muzzlePos);
    msHolder.add(muzzleNode); bones.handR.attach(muzzleNode);
    beamMuzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff77ee, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    beamMuzzleFlash.scale.set(1, 1, 1.35); beamMuzzleFlash.visible = false; muzzleNode.add(beamMuzzleFlash);
  }

  for (let i = 0; i <= 38; i++) {
    const bn = sk[i];
    if (bn && bn.userData.initQuat) {
      bn.quaternion.copy(bn.userData.initQuat); bn.position.copy(bn.userData.initPos); bn.scale.copy(bn.userData.initScale);
    }
  }
  root.updateMatrixWorld(true);
  if (bodyMesh) bodyMesh.skeleton.update();

  const { vulcanNodeL, vulcanNodeR, vulcanFlashL, vulcanFlashR } = setupMsHeadVulcans(bodyMesh, bones.head, msHolder, k);
  const { backThrustersL, backThrustersR, footThrusters } = setupMsThrusters(bodyMesh, bones, msHolder, k, 0.20, 1.50, 0.15, 1.05);

  msHolder.rotation.y = Math.PI;
  root.updateMatrixWorld(true);

  const visual = {
    unitType: 'gundam', group: root, msHolder, bones, bodyMesh, gunMesh, shieldMesh, rSaberMesh,
    saberBladeRoot, saberSegs, saberBackPos, saberBackQuat, saberHandPos, saberHandQuat,
    saberAttached: false, drawTimer: 0,
    muzzleNode, mainMuzzle: muzzleNode || bones.handR || root, mainMuzzles: [muzzleNode || bones.handR || root],
    beamMuzzleFlash, vulcanNodeL, vulcanNodeR, vulcanMuzzles: [vulcanNodeL || root, vulcanNodeR || root],
    vulcanFlashL, vulcanFlashR, flashTimer: 0, vulcanFlashTimer: 0,
    backThrustersL, backThrustersR, footThrusters, thrusterFlames: [],
    ambac: { fwd: 0, left: 0, up: 0, yawRate: 0 }, localVel: { fwd: 0, left: 0, up: 0 }, isOggo: false
  };
  applyGundamWeaponVisual(visual, 'gun', true);
  return visual;
}

function setGundamSaberBladeState(visual, ratio, slashPhase = 0) {
  const segs = visual.saberSegs;
  if (!segs || !segs.length) return;
  const swingBend = slashPhase > 0.01 ? Math.sin(slashPhase * Math.PI) * 0.08 : 0;
  segs.forEach((seg) => {
    const r = Math.max(0.01, ratio);
    seg.scale.set(1, r, 1);
    seg.position.y = THREE.MathUtils.lerp(seg.userData.baseY, seg.userData.targetY, ratio);
    seg.rotation.set((-0.055 - swingBend) * ratio, 0, -0.018 * ratio);
  });
}

function attachGundamSaberToHand(visual) {
  const { prop46, handR } = visual.bones;
  if (!prop46 || !handR || visual.saberAttached) return;
  handR.add(prop46);
  if (visual.saberHandPos) prop46.position.copy(visual.saberHandPos);
  if (visual.saberHandQuat) prop46.quaternion.copy(visual.saberHandQuat);
  visual.saberAttached = true;
}

function attachGundamSaberToBack(visual) {
  const { prop46, chest } = visual.bones;
  if (!prop46 || !chest) return;
  chest.add(prop46);
  if (visual.saberBackPos) prop46.position.copy(visual.saberBackPos);
  if (visual.saberBackQuat) prop46.quaternion.copy(visual.saberBackQuat);
  visual.saberAttached = false;
}

function applyGundamWeaponVisual(visual, mode, immediate = false) {
  const isGun = (mode === 'gun');
  if (visual.gunMesh) visual.gunMesh.visible = isGun;
  if (isGun) {
    attachGundamSaberToBack(visual);
    setGundamSaberBladeState(visual, 0, 0);
    if (visual.saberBladeRoot) visual.saberBladeRoot.visible = false;
    visual.drawTimer = 0;
  } else if (immediate) {
    attachGundamSaberToHand(visual);
    if (visual.saberBladeRoot) visual.saberBladeRoot.visible = true;
    setGundamSaberBladeState(visual, 1, 0);
    if (visual.beamMuzzleFlash) visual.beamMuzzleFlash.visible = false;
    visual.drawTimer = 0;
  } else {
    if (visual.beamMuzzleFlash) visual.beamMuzzleFlash.visible = false;
    visual.saberAttached = false;
    visual.drawTimer = 1.0;
  }
}

// ==========================================
// MS AMBAC・構え・バルカン・バーニア・部位欠損更新
// ==========================================
function updateMsAnimation(visual, state, dt, nowSec) {
  const bones = visual.bones;
  if (!bones || !bones.hips) return;
  const t = Math.min(1, dt * 13);
  const bp = state.brokenParts || {};

  const lookPitch = THREE.MathUtils.clamp(-state.pitch, -0.65, 0.65);
  const w1 = Math.sin(nowSec * 1.9), w2 = Math.sin(nowSec * 1.4 + 1.1), w3 = Math.cos(nowSec * 1.7 + 0.5);
  const speedRatio = Math.min(1.4, state.speed / 15.0);
  const { ambac, localVel } = visual;

  const hipYOff = w1 * 0.035 - ambac.up * 0.08;
  const pushRight = Math.max(0, localVel.left), pushLeft = Math.max(0, -localVel.left), backTilt = Math.max(0, -localVel.fwd);

  const legLX = 0.14 + localVel.fwd * 0.22 - backTilt * 0.32 + ambac.fwd * 0.38 - ambac.yawRate * 0.28 + w2 * 0.05;
  const kneeLX = 0.35 + speedRatio * 0.20 + pushLeft * 0.35 + Math.max(0, ambac.up) * 0.45 + Math.max(0, -ambac.fwd) * 0.25;
  const footLX = 0.30 + ambac.fwd * 0.18;

  const legRX = 0.08 + localVel.fwd * 0.18 - backTilt * 0.28 + ambac.fwd * 0.38 + ambac.yawRate * 0.28 + w3 * 0.05;
  const kneeRX = 0.28 + speedRatio * 0.18 + pushRight * 0.35 + Math.max(0, ambac.up) * 0.45 + Math.max(0, -ambac.fwd) * 0.25;
  const footRX = 0.30 + ambac.fwd * 0.18;
  const legRoll = (bp.legL ? -0.10 : 0) + (bp.legR ? 0.10 : 0);

  if (visual.unitType === 'zaku') {
    const legLZ = -0.09 - pushLeft * 0.30 - Math.abs(ambac.up) * 0.08;
    const legRZ =  0.09 + pushRight * 0.30 + Math.abs(ambac.up) * 0.08;
    if (bones.hips.userData.initPos) {
      bones.hips.position.y = bones.hips.userData.initPos.y + hipYOff;
      slerpBoneEuler(bones.hips, 0.05 + localVel.fwd * 0.16 + ambac.fwd * 0.16, -ambac.yawRate * 0.24 + localVel.left * 0.16 + w2 * 0.04, localVel.left * 0.14 + ambac.left * 0.12 + legRoll, t);
    }
    slerpBoneEuler(bones.upperLegL, legLX, 0, legLZ, t); slerpBoneEuler(bones.lowerLegL, kneeLX, 0, 0, t); slerpBoneEuler(bones.footL, footLX, 0, 0, t);
    slerpBoneEuler(bones.upperLegR, legRX, 0, legRZ, t); slerpBoneEuler(bones.lowerLegR, kneeRX, 0, 0, t); slerpBoneEuler(bones.footR, footRX, 0, 0, t);
    slerpBoneEuler(bones.skirtFL, Math.min(0, legLX * 0.6), 0, 0, t); slerpBoneEuler(bones.skirtFR, Math.min(0, legRX * 0.6), 0, 0, t);
    slerpBoneEuler(bones.skirtSL, 0, 0, -0.08 + legLZ * 0.8, t); slerpBoneEuler(bones.skirtSR, 0, 0, 0.08 + legRZ * 0.8, t);

    let spineX = 0.05 + w1 * 0.02 + ambac.fwd * 0.10, chestY = ambac.yawRate * 0.28 - localVel.left * 0.14, chestZ = -ambac.left * 0.10;
    let headX = lookPitch * 0.55 - ambac.up * 0.12, headY = -ambac.yawRate * 0.20;
    let armLDown = 1.22 - speedRatio * 0.10 - Math.abs(ambac.yawRate) * 0.28 - pushRight * 0.25;
    let armLSwing = -0.10 + ambac.fwd * 0.40 + ambac.yawRate * 0.40 - localVel.left * 0.25 + w3 * 0.05, armLRoll = -0.08, elbowL = -0.45 - Math.max(0, -ambac.fwd) * 0.35;
    let armRDown = 1.30 - Math.abs(ambac.yawRate) * 0.10, armRSwing = 0.32 + ambac.fwd * 0.12 + w2 * 0.03, armRRoll = 0.0, armRTwist = 0.0, elbowR = -0.78;

    if (state.slashPhase > 0) {
      const sp = computeMeleeSlashPose(true, state.slashPattern, state.slashPhase, spineX, chestY, armLDown, armLSwing, elbowL);
      spineX = sp.spineX; chestY = sp.chestY; headY = sp.headY;
      armRDown = sp.armRDown; armRSwing = sp.armRSwing; armRTwist = sp.armRTwist; elbowR = sp.elbowR;
      armLDown = sp.armLDown; armLSwing = sp.armLSwing; elbowL = sp.elbowL;
    } else if (state.weaponMode === 'melee' && !bp.armR) {
      chestY = -0.14 + ambac.yawRate * 0.22; headY = 0.14 - ambac.yawRate * 0.15;
      armRDown = 1.24; armRSwing = 0.28 + w2 * 0.03; armRRoll = -0.16; elbowR = -1.08;
      armLDown = 1.18; armLSwing = -0.28 + w3 * 0.04; armLRoll = -0.05; elbowL = -0.80;
    } else if (!bp.armR && (state.isFiringMain || state.recoil > 0.05)) {
      const aimUp = -lookPitch * 0.88;
      spineX = 0.06; chestY = 0.14; headY = -0.14;
      armRDown = 1.45; armRSwing = 1.12 + aimUp + state.recoil * 0.08; armRRoll = 0.0; elbowR = -0.68 - state.recoil * 0.10;
      armLDown = 1.18 - Math.abs(ambac.yawRate) * 0.15; armLSwing = 0.18 + ambac.fwd * 0.25 + w3 * 0.04; elbowL = -0.52;
    }
    slerpBoneEuler(bones.spine, spineX, 0, 0, t); slerpBoneEuler(bones.chest, 0, chestY, chestZ, t);
    slerpBoneEuler(bones.neck, 0, 0, 0, t); slerpBoneEuler(bones.head, headX, headY, 0, t);
    slerpBoneEuler(bones.shoulderL, 0, 0, 0, t); slerpBoneEuler(bones.upperArmL, armLRoll, armLSwing, armLDown, t, 'YXZ');
    slerpBoneEuler(bones.lowerArmL, elbowL, 0, 0, t); slerpBoneEuler(bones.handL, 0, 0, 0, t);
    slerpBoneEuler(bones.shoulderR, 0, 0, 0, t); slerpBoneEuler(bones.upperArmR, armRRoll, armRSwing, -armRDown, t, 'YXZ');
    slerpBoneEuler(bones.lowerArmR, elbowR, armRTwist, 0, t, 'XZY'); slerpBoneEuler(bones.handR, 0, 0, 0, t);

    if (visual.muzzleFlash) {
      visual.flashTimer = Math.max(0, visual.flashTimer - dt * 18);
      visual.muzzleFlash.visible = (!bp.armR && state.weaponMode === 'gun' && visual.flashTimer > 0.02);
      if (visual.muzzleFlash.visible) {
        visual.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
        const sc = 0.65 + visual.flashTimer * 0.25; visual.muzzleFlash.scale.set(sc, sc, sc);
      }
    }
  } else if (visual.unitType === 'gundam') {
    const legLZ = -0.09 - pushLeft * 0.30 - Math.abs(ambac.up) * 0.08;
    const legRZ =  0.09 + pushRight * 0.30 + Math.abs(ambac.up) * 0.08;
    if (bones.hips.userData.initPos) {
      bones.hips.position.y = bones.hips.userData.initPos.y + hipYOff;
      slerpBoneEuler(bones.hips, 0.05 + localVel.fwd * 0.16 + ambac.fwd * 0.16, -(localVel.left * 0.14 + ambac.left * 0.12), -ambac.yawRate * 0.24 + localVel.left * 0.16 + w2 * 0.04 + legRoll, t);
    }
    slerpBoneEuler(bones.upperLegL, -legLX, 0, legLZ, t); slerpBoneEuler(bones.lowerLegL, kneeLX, 0, 0, t); slerpBoneEuler(bones.footL, footLX, 0, 0, t);
    slerpBoneEuler(bones.upperLegR, -legRX, 0, legRZ, t); slerpBoneEuler(bones.lowerLegR, kneeRX, 0, 0, t); slerpBoneEuler(bones.footR, footRX, 0, 0, t);
    slerpBoneEuler(bones.skirtFL, -Math.max(0, legLX * 0.75), 0, 0, t); slerpBoneEuler(bones.skirtFR, -Math.max(0, legRX * 0.75), 0, 0, t);
    slerpBoneEuler(bones.skirtSL, 0, 0, legLZ * 0.85, t); slerpBoneEuler(bones.skirtSR, 0, 0, legRZ * 0.85, t);

    let spineX = 0.05 + w1 * 0.02 + ambac.fwd * 0.10, chestY = ambac.yawRate * 0.28 - localVel.left * 0.14, chestZ = -ambac.left * 0.10;
    let headX = lookPitch * 0.55 - ambac.up * 0.12, headY = -ambac.yawRate * 0.20;
    let armLDown = 1.22 - speedRatio * 0.10 - Math.abs(ambac.yawRate) * 0.28 - pushRight * 0.25;
    let armLSwing = -0.10 + ambac.fwd * 0.40 + ambac.yawRate * 0.40 - localVel.left * 0.25 + w3 * 0.05, armLRoll = 0.0, elbowL = 0.45 + Math.max(0, -ambac.fwd) * 0.35;
    let armRDown = 1.26 - Math.abs(ambac.yawRate) * 0.10, armRSwing = 0.24 + ambac.fwd * 0.12 + w2 * 0.03, armRTwist = 0.0, elbowR = 0.62;

    if (visual.drawTimer > 0.01 && !bp.armR) {
      visual.drawTimer = Math.max(0, visual.drawTimer - dt * 2.5);
      const p = 1.0 - visual.drawTimer;
      if (p < 0.42) {
        const k = p / 0.42;
        armRDown = THREE.MathUtils.lerp(1.20, 2.22, k); armRSwing = THREE.MathUtils.lerp(0.15, -0.65, k); elbowR = THREE.MathUtils.lerp(0.55, 1.65, k);
      } else {
        if (!visual.saberAttached) { attachGundamSaberToHand(visual); if (visual.saberBladeRoot) visual.saberBladeRoot.visible = true; }
        const k = (p - 0.42) / 0.58;
        armRDown = THREE.MathUtils.lerp(2.22, 1.05, k); armRSwing = THREE.MathUtils.lerp(-0.65, 0.48, k); elbowR = THREE.MathUtils.lerp(1.65, 0.60, k);
        setGundamSaberBladeState(visual, Math.min(1, k * 1.4), state.slashPhase);
      }
    } else if (state.slashPhase > 0) {
      if (!bp.armR) {
        if (!visual.saberAttached) { attachGundamSaberToHand(visual); if (visual.saberBladeRoot) visual.saberBladeRoot.visible = true; }
        setGundamSaberBladeState(visual, 1, state.slashPhase);
      }
      const sp = computeMeleeSlashPose(false, state.slashPattern, state.slashPhase, spineX, chestY, armLDown, armLSwing, elbowL);
      spineX = sp.spineX; chestY = sp.chestY; headY = sp.headY;
      armRDown = sp.armRDown; armRSwing = sp.armRSwing; armRTwist = sp.armRTwist; elbowR = sp.elbowR;
      armLDown = sp.armLDown; armLSwing = sp.armLSwing; elbowL = sp.elbowL;
    } else if (state.weaponMode === 'melee' && !bp.armR) {
      if (!visual.saberAttached) { attachGundamSaberToHand(visual); if (visual.saberBladeRoot) visual.saberBladeRoot.visible = true; }
      setGundamSaberBladeState(visual, 1, 0);
      chestY = -0.14 + ambac.yawRate * 0.22; headY = 0.14 - ambac.yawRate * 0.15;
      armRDown = 1.05; armRSwing = 0.48 + w2 * 0.03; elbowR = 0.60;
      armLDown = 1.18; armLSwing = -0.25 + w3 * 0.04; elbowL = 0.55;
    } else if (!bp.armR && !state.isGuarding && (state.isFiringMain || state.recoil > 0.05)) {
      const aimUp = -lookPitch * 0.85;
      spineX = 0.06; chestY = -0.20; headY = 0.20;
      armRDown = 1.46; armRSwing = 1.44 + aimUp + state.recoil * 0.09; elbowR = 0.34 - state.recoil * 0.12;
      armLDown = 1.18 - Math.abs(ambac.yawRate) * 0.15; armLSwing = -0.25 + ambac.fwd * 0.25 + w3 * 0.04; elbowL = 0.52;
    }

    const gb = (!bp.armL ? (state.guardBlend || 0) : 0);
    if (gb > 0.005) {
      chestY = THREE.MathUtils.lerp(chestY, 0.28, gb); headY = THREE.MathUtils.lerp(headY, -0.24, gb);
      armLDown = THREE.MathUtils.lerp(armLDown, 0.90, gb); armLSwing = THREE.MathUtils.lerp(armLSwing, 1.08, gb);
      elbowL = THREE.MathUtils.lerp(elbowL, 1.18, gb); armLRoll = THREE.MathUtils.lerp(armLRoll, 0.85, gb);
      armRDown = THREE.MathUtils.lerp(armRDown, 1.25, gb); armRSwing = THREE.MathUtils.lerp(armRSwing, -0.15, gb); elbowR = THREE.MathUtils.lerp(elbowR, 0.80, gb);
    }
    if (state.isVulcanFiring && !bp.head) { headX = lookPitch * 0.88; headY = -chestY; }

    slerpBoneEuler(bones.spine, spineX, 0, 0, t); slerpBoneEuler(bones.chest, 0, chestY, chestZ, t);
    slerpBoneEuler(bones.neck, 0, 0, 0, t); slerpBoneEuler(bones.head, headX, headY, 0, t);
    slerpBoneEuler(bones.upperArmL, -armLDown, -armLSwing, 0, t, 'YXZ');
    slerpBoneEuler(bones.lowerArmL, 0, armLRoll, -elbowL, t); slerpBoneEuler(bones.handL, 0, 0, 0, t);
    slerpBoneEuler(bones.shoulderArmorL, -armLDown * 0.22, -armLSwing * 0.15, 0, t, 'YXZ');
    slerpBoneEuler(bones.upperArmR, -armRDown, armRSwing, 0, t, 'YXZ');
    slerpBoneEuler(bones.lowerArmR, 0, armRTwist, elbowR, t, 'ZYX'); slerpBoneEuler(bones.handR, 0, 0, 0, t);
    slerpBoneEuler(bones.shoulderArmorR, -armRDown * 0.22, armRSwing * 0.15, 0, t, 'YXZ');

    if (visual.beamMuzzleFlash) {
      visual.flashTimer = Math.max(0, visual.flashTimer - dt * 18);
      visual.beamMuzzleFlash.visible = (!bp.armR && state.weaponMode === 'gun' && visual.flashTimer > 0.02);
      if (visual.beamMuzzleFlash.visible) { const sc = 0.6 + visual.flashTimer * 0.75; visual.beamMuzzleFlash.scale.set(sc, sc, sc * 1.35); }
    }
    if (visual.vulcanFlashL && visual.vulcanFlashR) {
      visual.vulcanFlashTimer = Math.max(0, visual.vulcanFlashTimer - dt * 24);
      const showV = !bp.head && visual.vulcanFlashTimer > 0.02;
      visual.vulcanFlashL.visible = showV; visual.vulcanFlashR.visible = showV;
      if (showV) {
        visual.vulcanFlashL.rotation.z = Math.random() * Math.PI * 2; visual.vulcanFlashR.rotation.z = Math.random() * Math.PI * 2;
        const sc = 0.55 + visual.vulcanFlashTimer * 0.35; visual.vulcanFlashL.scale.setScalar(sc); visual.vulcanFlashR.scale.setScalar(sc);
      }
    }
  } else {
    const legLZ = 0.09 + pushLeft * 0.30 + Math.abs(ambac.up) * 0.08;
    const legRZ = 0.09 + pushRight * 0.30 + Math.abs(ambac.up) * 0.08;
    if (bones.hips.userData.initPos) {
      bones.hips.position.y = bones.hips.userData.initPos.y + hipYOff;
      slerpBoneEuler(bones.hips, -(localVel.left * 0.14 + ambac.left * 0.12 + legRoll), -ambac.yawRate * 0.24 + localVel.left * 0.16 + w2 * 0.04, 0.05 + localVel.fwd * 0.16 + ambac.fwd * 0.16, t);
    }
    slerpBoneEuler(bones.upperLegL, legLZ, 0, -legLX, t); slerpBoneEuler(bones.lowerLegL, 0, 0, kneeLX, t); slerpBoneEuler(bones.footL, 0, 0, footLX, t);
    slerpBoneEuler(bones.upperLegR, legRZ, 0, legRX, t); slerpBoneEuler(bones.lowerLegR, 0, 0, -kneeRX, t); slerpBoneEuler(bones.footR, 0, 0, -footRX, t);
    slerpBoneEuler(bones.skirtFL, 0, 0, -Math.max(0, legLX * 0.75), t); slerpBoneEuler(bones.skirtFR, 0, 0, Math.max(0, legRX * 0.75), t);
    slerpBoneEuler(bones.skirtSL, legLZ * 0.85, 0, 0, t); slerpBoneEuler(bones.skirtSR, legRZ * 0.85, 0, 0, t);

    let spineX = 0.05 + w1 * 0.02 + ambac.fwd * 0.10, chestY = ambac.yawRate * 0.28 - localVel.left * 0.14, chestZ = -ambac.left * 0.10;
    let headX = lookPitch * 0.55 - ambac.up * 0.12, headY = -ambac.yawRate * 0.20;
    let armLDown = 1.22 - speedRatio * 0.10 - Math.abs(ambac.yawRate) * 0.28 - pushRight * 0.25;
    let armLSwing = -0.10 + ambac.fwd * 0.40 + ambac.yawRate * 0.40 - localVel.left * 0.25 + w3 * 0.05, armLRoll = 0.0, elbowL = 0.45 + Math.max(0, -ambac.fwd) * 0.35;
    let armRDown = 1.26 - Math.abs(ambac.yawRate) * 0.10, armRSwing = 0.24 + ambac.fwd * 0.12 + w2 * 0.03, armRTwist = 0.0, elbowR = 0.62;

    if (visual.drawTimer > 0.01 && !bp.armR) {
      visual.drawTimer = Math.max(0, visual.drawTimer - dt * 2.5);
      const p = 1.0 - visual.drawTimer;
      if (p < 0.42) {
        const k = p / 0.42;
        armRDown = THREE.MathUtils.lerp(1.20, 2.22, k); armRSwing = THREE.MathUtils.lerp(0.15, -0.65, k); elbowR = THREE.MathUtils.lerp(0.55, 1.65, k);
      } else {
        if (!visual.saberAttached) { attachGmSaberToHand(visual); if (visual.beamMesh) visual.beamMesh.visible = true; if (visual.beamAuraMesh) visual.beamAuraMesh.visible = true; }
        const k = (p - 0.42) / 0.58;
        armRDown = THREE.MathUtils.lerp(2.22, 1.05, k); armRSwing = THREE.MathUtils.lerp(-0.65, 0.48, k); elbowR = THREE.MathUtils.lerp(1.65, 0.60, k);
        setGmSaberBladeState(visual, Math.min(1, k * 1.4), state.slashPhase);
      }
    } else if (state.slashPhase > 0) {
      if (!bp.armR) {
        if (!visual.saberAttached) { attachGmSaberToHand(visual); if (visual.beamMesh) visual.beamMesh.visible = true; if (visual.beamAuraMesh) visual.beamAuraMesh.visible = true; }
        setGmSaberBladeState(visual, 1, state.slashPhase);
      }
      const sp = computeMeleeSlashPose(false, state.slashPattern, state.slashPhase, spineX, chestY, armLDown, armLSwing, elbowL);
      spineX = sp.spineX; chestY = sp.chestY; headY = sp.headY;
      armRDown = sp.armRDown; armRSwing = sp.armRSwing; armRTwist = sp.armRTwist; elbowR = sp.elbowR;
      armLDown = sp.armLDown; armLSwing = sp.armLSwing; elbowL = sp.elbowL;
    } else if (state.weaponMode === 'melee' && !bp.armR) {
      if (!visual.saberAttached) { attachGmSaberToHand(visual); if (visual.beamMesh) visual.beamMesh.visible = true; if (visual.beamAuraMesh) visual.beamAuraMesh.visible = true; }
      setGmSaberBladeState(visual, 1, 0);
      chestY = -0.14 + ambac.yawRate * 0.22; headY = 0.14 - ambac.yawRate * 0.15;
      armRDown = 1.05; armRSwing = 0.48 + w2 * 0.03; elbowR = 0.60; armLDown = 1.18; armLSwing = -0.25 + w3 * 0.04; elbowL = 0.55;
    } else if (!bp.armR && !state.isGuarding && (state.isFiringMain || state.recoil > 0.05)) {
      const aimUp = -lookPitch * 0.85;
      spineX = 0.06; chestY = -0.20; headY = 0.20;
      armRDown = 1.46; armRSwing = 1.44 + aimUp + state.recoil * 0.09; elbowR = 0.34 - state.recoil * 0.12;
      armLDown = 1.18 - Math.abs(ambac.yawRate) * 0.15; armLSwing = -0.25 + ambac.fwd * 0.25 + w3 * 0.04; elbowL = 0.52;
    }

    const gb = (!bp.armL ? (state.guardBlend || 0) : 0);
    if (gb > 0.005) {
      chestY = THREE.MathUtils.lerp(chestY, 0.28, gb); headY = THREE.MathUtils.lerp(headY, -0.24, gb);
      armLDown = THREE.MathUtils.lerp(armLDown, 0.90, gb); armLSwing = THREE.MathUtils.lerp(armLSwing, 1.08, gb);
      elbowL = THREE.MathUtils.lerp(elbowL, 1.18, gb); armLRoll = THREE.MathUtils.lerp(armLRoll, 0.85, gb);
      armRDown = THREE.MathUtils.lerp(armRDown, 1.25, gb); armRSwing = THREE.MathUtils.lerp(armRSwing, -0.15, gb); elbowR = THREE.MathUtils.lerp(elbowR, 0.80, gb);
    }
    if (state.isVulcanFiring && !bp.head) { headX = lookPitch * 0.88; headY = -chestY; }

    slerpBoneEuler(bones.spine, 0, 0, -spineX, t); slerpBoneEuler(bones.chest, chestZ, chestY, 0, t);
    slerpBoneEuler(bones.neck, 0, 0, 0, t); slerpBoneEuler(bones.head, 0, headY, -headX, t);
    slerpBoneEuler(bones.shoulderL, -0.10, 0, 0, t); slerpBoneEuler(bones.upperArmL, -armLDown, -armLSwing, 0, t, 'YXZ');
    slerpBoneEuler(bones.lowerArmL, 0, armLRoll, -elbowL, t); slerpBoneEuler(bones.handL, 0, 0, 0, t);
    slerpBoneEuler(bones.shoulderR, -0.10, 0, 0, t); slerpBoneEuler(bones.upperArmR, -armRDown, armRSwing, 0, t, 'YXZ');
    slerpBoneEuler(bones.lowerArmR, 0, armRTwist, elbowR, t, 'ZYX'); slerpBoneEuler(bones.handR, 0, 0, 0, t);

    if (visual.beamMuzzleFlash) {
      visual.flashTimer = Math.max(0, visual.flashTimer - dt * 18);
      visual.beamMuzzleFlash.visible = (!bp.armR && state.weaponMode === 'gun' && visual.flashTimer > 0.02);
      if (visual.beamMuzzleFlash.visible) { const sc = 0.5 + visual.flashTimer * 0.65; visual.beamMuzzleFlash.scale.set(sc, sc, sc * 1.2); }
    }
    if (visual.vulcanFlashL && visual.vulcanFlashR) {
      visual.vulcanFlashTimer = Math.max(0, visual.vulcanFlashTimer - dt * 24);
      const showV = !bp.head && visual.vulcanFlashTimer > 0.02;
      visual.vulcanFlashL.visible = showV; visual.vulcanFlashR.visible = showV;
      if (showV) {
        visual.vulcanFlashL.rotation.z = Math.random() * Math.PI * 2; visual.vulcanFlashR.rotation.z = Math.random() * Math.PI * 2;
        const sc = 0.55 + visual.vulcanFlashTimer * 0.35; visual.vulcanFlashL.scale.setScalar(sc); visual.vulcanFlashR.scale.setScalar(sc);
      }
    }
  }

  applyBrokenPartsVisual(visual, bones, state);

  const active = (state.thrustL > 0.03 || state.thrustR > 0.03);
  const sideDiff = THREE.MathUtils.clamp(-localVel.left * 0.28 - ambac.yawRate * 0.22, -0.45, 0.45);
  const updateJetList = (list, baseInten, mul) => {
    for (const th of list) {
      th.group.visible = active && baseInten > 0.03;
      if (th.group.visible) {
        const flicker = 0.82 + Math.random() * 0.42, pwr = Math.max(0.2, baseInten * mul);
        const lenScale = pwr * flicker, widScale = 0.75 + pwr * 0.25;
        th.outer.scale.set(widScale, lenScale, widScale);
        th.inner.scale.set(widScale, lenScale * 0.95, widScale);
      }
    }
  };
  updateJetList(visual.backThrustersL, state.thrustL, 1.0 - sideDiff);
  updateJetList(visual.backThrustersR, state.thrustR, 1.0 + sideDiff);

  const ftL = visual.footThrusters[0] ? [visual.footThrusters[0]] : [];
  const ftR = visual.footThrusters[1] ? [visual.footThrusters[1]] : [];
  if (bp.legL) ftL.forEach(th => { th.group.visible = false; });
  else updateJetList(ftL, Math.max(state.thrustL, state.thrustR), 0.85 + Math.max(0, localVel.up) * 0.35);
  if (bp.legR) ftR.forEach(th => { th.group.visible = false; });
  else updateJetList(ftR, Math.max(state.thrustL, state.thrustR), 0.85 + Math.max(0, localVel.up) * 0.35);
}
