// ==========================================
// UC.0079 コックピット内装3Dモデル & 計器CRTアニメーション
// ==========================================
let cockpitScene = null;
let cockpitCamera = null;
let cockpitRig = null;

// THREE は <script type="module"> 内で定義されるため関数実行時に初期化
let _cockpitTargetPos = null;
let _cockpitFwd = null;
let _cockpitRgt = null;

let _reticleTexCache = {};

// モニター窓用の発光枠＆目盛りテクスチャ（中央は完全透明）
function getMonitorReticleTexture(colorHex, isSub = false) {
  const key = `${colorHex}_${isSub ? 'sub' : 'main'}`;
  if (_reticleTexCache[key]) return _reticleTexCache[key];

  const cvs = document.createElement('canvas');
  cvs.width = 256;
  cvs.height = isSub ? 128 : 256;
  const ctx = cvs.getContext('2d');
  const w = cvs.width, h = cvs.height;

  ctx.clearRect(0, 0, w, h);

  const m = isSub ? 8 : 10;
  const arm = isSub ? 28 : 42;
  const lw = isSub ? 3.5 : 4.5;

  ctx.strokeStyle = colorHex;
  ctx.fillStyle = colorHex;
  ctx.lineWidth = lw;
  ctx.lineCap = 'square';

  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(m, m, w - m * 2, h - m * 2);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.moveTo(m, m + arm); ctx.lineTo(m, m); ctx.lineTo(m + arm, m);
  ctx.moveTo(w - m - arm, m); ctx.lineTo(w - m, m); ctx.lineTo(w - m, m + arm);
  ctx.moveTo(m, h - m - arm); ctx.lineTo(m, h - m); ctx.lineTo(m + arm, h - m);
  ctx.moveTo(w - m - arm, h - m); ctx.lineTo(w - m, h - m); ctx.lineTo(w - m, h - m - arm);
  ctx.stroke();

  const tArm = isSub ? 14 : 20;
  const tStem = isSub ? 9 : 13;
  ctx.beginPath();
  ctx.moveTo(w / 2 - tArm, m); ctx.lineTo(w / 2 + tArm, m);
  ctx.moveTo(w / 2, m); ctx.lineTo(w / 2, m + tStem);
  ctx.moveTo(w / 2 - tArm, h - m); ctx.lineTo(w / 2 + tArm, h - m);
  ctx.moveTo(w / 2, h - m); ctx.lineTo(w / 2, h - m - tStem);
  ctx.moveTo(m, h / 2 - tArm); ctx.lineTo(m, h / 2 + tArm);
  ctx.moveTo(m, h / 2); ctx.lineTo(m + tStem, h / 2);
  ctx.moveTo(w - m, h / 2 - tArm); ctx.lineTo(w - m, h / 2 + tArm);
  ctx.moveTo(w - m, h / 2); ctx.lineTo(w - m - tStem, h / 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    const off = (w / 2 - m - arm) * (i / 4) + arm * 0.4;
    ctx.beginPath();
    ctx.moveTo(w / 2 - off, m); ctx.lineTo(w / 2 - off, m + 6);
    ctx.moveTo(w / 2 + off, m); ctx.lineTo(w / 2 + off, m + 6);
    ctx.moveTo(w / 2 - off, h - m); ctx.lineTo(w / 2 - off, h - m - 6);
    ctx.moveTo(w / 2 + off, h - m); ctx.lineTo(w / 2 + off, h - m - 6);
    ctx.stroke();
  }
  if (!isSub) {
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 12, h / 2); ctx.lineTo(w / 2 - 4, h / 2);
    ctx.moveTo(w / 2 + 4, h / 2); ctx.lineTo(w / 2 + 12, h / 2);
    ctx.moveTo(w / 2, h / 2 - 12); ctx.lineTo(w / 2, h / 2 - 4);
    ctx.moveTo(w / 2, h / 2 + 4); ctx.lineTo(w / 2, h / 2 + 12);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  _reticleTexCache[key] = tex;
  return tex;
}

function disposeObject3D(root) {
  const sharedMaps = new Set(Object.values(_reticleTexCache));
  root.traverse(obj => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach(m => {
        if (m.map && !sharedMaps.has(m.map)) m.map.dispose();
        m.dispose();
      });
    }
  });
}

function createCockpitCrtTexture(team, unitType, slot) {
  const cvs = document.createElement('canvas');
  cvs.width = 144;
  cvs.height = 112;
  const ctx = cvs.getContext('2d');
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { cvs, ctx, tex, team, unitType, slot };
}

function createAnalogDialTexture(team, dialType) {
  const cvs = document.createElement('canvas');
  cvs.width = 96;
  cvs.height = 96;
  const ctx = cvs.getContext('2d');
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { cvs, ctx, tex, team, dialType };
}

function makeQuadMesh(p0, p1, p2, p3, mat) {
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    p0[0], p0[1], p0[2],
    p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2],
    p3[0], p3[1], p3[2]
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function redrawAnalogDial(dialObj, u, nowSec) {
  if (!dialObj) return;
  const { ctx, tex, team, dialType } = dialObj;
  const isZeon = (team === 'zeon');
  const fg = isZeon ? '#58ff88' : '#7ae8ff';

  ctx.clearRect(0, 0, 96, 96);
  ctx.fillStyle = '#070d14';
  ctx.beginPath(); ctx.arc(48, 48, 45, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = fg;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (dialType === 'horizon') {
    ctx.save();
    ctx.beginPath(); ctx.arc(48, 48, 38, 0, Math.PI * 2); ctx.clip();

    const roll = u ? u.tiltRoll * 1.4 : 0;
    const pitchPx = u ? THREE.MathUtils.clamp(-u.pitch * 22, -24, 24) : 0;

    ctx.translate(48, 48);
    ctx.rotate(-roll);

    ctx.fillStyle = isZeon ? 'rgba(40, 150, 85, 0.25)' : 'rgba(50, 150, 220, 0.26)';
    ctx.fillRect(-55, -60 + pitchPx, 110, 60);

    ctx.strokeStyle = fg;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-45, pitchPx); ctx.lineTo(45, pitchPx); ctx.stroke();

    ctx.lineWidth = 1.2;
    [-12, 12].forEach(py => {
      ctx.beginPath(); ctx.moveTo(-16, pitchPx + py); ctx.lineTo(16, pitchPx + py); ctx.stroke();
    });
    ctx.restore();

    ctx.strokeStyle = '#f5b942';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, 48); ctx.lineTo(41, 48); ctx.lineTo(44, 52);
    ctx.moveTo(68, 48); ctx.lineTo(55, 48); ctx.lineTo(52, 52);
    ctx.stroke();
  } else {
    for (let i = 0; i <= 10; i++) {
      const ang = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.strokeStyle = i >= 8 ? '#ff524a' : fg;
      ctx.lineWidth = i % 2 === 0 ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(48 + Math.cos(ang) * 30, 48 + Math.sin(ang) * 30);
      ctx.lineTo(48 + Math.cos(ang) * 39, 48 + Math.sin(ang) * 39);
      ctx.stroke();
    }

    const spdRatio = THREE.MathUtils.clamp((u ? u.vel.length() : 0) / 55, 0, 1);
    const jitter = Math.sin(nowSec * 24) * 0.02 + (u?.isBoostingNow ? 0.12 : 0);
    const needleAng = Math.PI * 0.75 + THREE.MathUtils.clamp(spdRatio + jitter, 0, 1.04) * Math.PI * 1.5;

    ctx.strokeStyle = '#ff6644';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(48, 48);
    ctx.lineTo(48 + Math.cos(needleAng) * 33, 48 + Math.sin(needleAng) * 33);
    ctx.stroke();

    ctx.fillStyle = '#dce6f2';
    ctx.beginPath(); ctx.arc(48, 48, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  tex.needsUpdate = true;
}

function redrawCockpitCrt(crtObj, u, nowSec) {
  if (!crtObj) return;
  const { cvs, ctx, tex, team, unitType, slot } = crtObj;
  const w = cvs.width, h = cvs.height;
  const isZeon = (team === 'zeon');
  const hpPct = THREE.MathUtils.clamp(u ? u.hp / u.maxHp : 1, 0, 1);
  const isCritical = hpPct < 0.30 && Math.floor(nowSec * 4) % 2 === 0;
  const headBroken = Boolean(u?.parts?.head?.broken);

  const fg = isCritical ? '#ff4a4a' : (isZeon ? '#58ff88' : '#7ae8ff');
  const accent = isCritical ? '#ffaa44' : (isZeon ? '#f5b942' : '#ff7b73');

  ctx.fillStyle = isCritical ? '#1b0408' : (isZeon ? '#041209' : '#051120');
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = isCritical
    ? 'rgba(255, 70, 70, 0.25)'
    : (isZeon ? 'rgba(70, 230, 110, 0.18)' : 'rgba(90, 210, 255, 0.18)');
  ctx.lineWidth = 1;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  if (slot === 'left') {
    const cx = w / 2, cy = h / 2 - 3, r = 34;
    const spd = u ? Math.round(u.vel.length()) : 0;
    const bstPct = THREE.MathUtils.clamp((u ? u.boost : 100) / 100, 0, 1);

    ctx.strokeStyle = fg;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * bstPct);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${spd}`, cx, cy + 5);
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = fg;
    ctx.fillText('M/S', cx, cy + 17);
    ctx.fillText(`THRUST ${Math.round(bstPct * 100)}%`, cx, h - 9);
    ctx.textAlign = 'left';

  } else if (slot === 'center') {
    ctx.font = 'bold 10px monospace';
    let hdr = isZeon ? 'ZEON // SYS' : 'EFF // CORE';
    if (unitType === 'oggo') hdr = 'DRUM VECTOR';
    else if (typeof isAimOnTarget !== 'undefined' && isAimOnTarget && !headBroken) hdr = 'FCS // LOCK';

    ctx.fillStyle = (hdr === 'FCS // LOCK') ? '#ff524a' : fg;
    ctx.fillText(hdr, 10, 18);

    ctx.strokeStyle = fg;
    ctx.strokeRect(12, 28, 36, 52);
    ctx.fillStyle = fg;
    ctx.fillRect(15, 31 + 46 * (1 - hpPct), 30, 46 * hpPct);

    ctx.fillStyle = accent;
    ctx.fillText(`HP  ${Math.ceil(hpPct * 100)}%`, 56, 38);
    ctx.fillStyle = headBroken ? '#ff4a4a' : fg;
    ctx.fillText(headBroken ? 'CAM:SUB' : 'CAM:MAIN', 56, 54);

    if (unitType === 'gm' || unitType === 'gundam') {
      const shPct = u?.shieldBroken ? 0 : Math.ceil(((u?.shieldHp ?? 1) / Math.max(1, u?.shieldMaxHp ?? 1)) * 100);
      ctx.fillStyle = u?.shieldBroken ? '#ff4a4a' : (u?.isGuarding ? '#5cb8ff' : fg);
      ctx.fillText(u?.shieldBroken ? 'SHD:LOST' : `SHD:${shPct}%`, 56, 70);
    } else if (unitType === 'oggo') {
      ctx.fillStyle = u?.subPurged ? '#ff4a4a' : fg;
      ctx.fillText(u?.subPurged ? 'SUB:OUT' : `SUB:${u?.subAmmo ?? 0}`, 56, 70);
    } else {
      ctx.fillStyle = fg;
      ctx.fillText(u?.weaponMode === 'melee' ? 'WPN:MELEE' : 'WPN:GUN', 56, 70);
    }

    const scanX = ((nowSec * 60) % (w - 24)) + 12;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(scanX, 88, 5, 12);
    ctx.strokeStyle = fg;
    ctx.strokeRect(10, 88, w - 20, 12);

  } else {
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = fg;
    ctx.fillText('WPN / ENERGY', 10, 18);

    let wpPct = 1.0;
    let wpLabel = 'FULL';
    if (u?.parts?.armR?.broken) { wpPct = 0; wpLabel = 'LOST'; }
    else if (u?.mainWp?.energyBased) {
      wpPct = THREE.MathUtils.clamp((u.mainEnergy ?? 100) / 100, 0, 1);
      wpLabel = u.mainOverheated ? 'OVHT' : `${Math.ceil(u.mainEnergy)}%`;
    } else if (u) {
      wpPct = THREE.MathUtils.clamp(u.mainAmmo / Math.max(1, u.mainWp.mag), 0, 1);
      wpLabel = u.mainReload > 0 ? 'RLD' : `${u.mainAmmo}`;
    }

    const bstPct = THREE.MathUtils.clamp((u ? u.boost : 100) / 100, 0, 1);

    ctx.strokeStyle = fg;
    ctx.strokeRect(18, 28, 24, 58);
    ctx.fillStyle = fg;
    ctx.fillRect(21, 31 + 52 * (1 - hpPct), 18, 52 * hpPct);

    ctx.strokeStyle = accent;
    ctx.strokeRect(60, 28, 24, 58);
    ctx.fillStyle = u?.mainOverheated ? '#ff4a4a' : accent;
    ctx.fillRect(63, 31 + 52 * (1 - wpPct), 18, 52 * wpPct);

    ctx.strokeStyle = fg;
    ctx.strokeRect(102, 28, 24, 58);
    ctx.fillStyle = '#f5b942';
    ctx.fillRect(105, 31 + 52 * (1 - bstPct), 18, 52 * bstPct);

    ctx.fillStyle = fg;
    ctx.font = 'bold 9px monospace';
    ctx.fillText('ARM', 21, 100);
    ctx.fillText(wpLabel, 60, 100);
    ctx.fillText('BST', 105, 100);
  }

  if (headBroken) {
    ctx.fillStyle = 'rgba(255, 180, 90, 0.18)';
    for (let n = 0; n < 4; n++) {
      ctx.fillRect(Math.random() * w * 0.4, Math.random() * h, w * 0.45, 2);
    }
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let sy = 0; sy < h; sy += 3) {
    ctx.fillRect(0, sy, w, 1);
  }
  tex.needsUpdate = true;
}

function initCockpitScene() {
  _cockpitTargetPos = new THREE.Vector3();
  _cockpitFwd = new THREE.Vector3();
  _cockpitRgt = new THREE.Vector3();

  cockpitScene = new THREE.Scene();
  cockpitCamera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.03, 15);

  cockpitScene.add(new THREE.HemisphereLight(0xb8cbe0, 0x1a2028, 0.95));

  const mainLight = new THREE.DirectionalLight(0xeef6ff, 1.25);
  mainLight.position.set(0.2, 0.9, 0.8);
  cockpitScene.add(mainLight);

  const rimLight = new THREE.DirectionalLight(0x6699cc, 0.45);
  rimLight.position.set(-0.7, 0.2, 0.35);
  cockpitScene.add(rimLight);

  const consoleGlow = new THREE.PointLight(0x5ae8ff, 1.0, 2.2);
  consoleGlow.position.set(0, -0.16, -0.50);
  cockpitScene.add(consoleGlow);

  cockpitRig = { group: new THREE.Group(), consoleGlow, lastCrtUpdate: 0 };
  cockpitScene.add(cockpitRig.group);
  rebuildCockpitInterior('zeon', 'oggo', false);
}

function makeCockpitStick(xPos, yPos, zPos, darkMat, trimMat, btnCol) {
  const pivot = new THREE.Group();
  pivot.position.set(xPos, yPos, zPos);

  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.012, 12), trimMat);
  basePlate.position.y = -0.008;
  const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.030, 10), darkMat);
  boot.position.y = 0.010;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.068, 10), trimMat);
  shaft.position.y = 0.042;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.044, 0.034), darkMat);
  grip.position.set(0, 0.080, 0.004);
  const trig = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.012, 0.011), new THREE.MeshBasicMaterial({ color: btnCol }));
  trig.position.set(0, 0.088, -0.014);

  pivot.add(basePlate, boot, shaft, grip, trig);
  return pivot;
}

// ==========================================
// 中央計器コンソール（土台が前に出ず、すべての計器が手前に出る構造）
// ==========================================
function buildCenterInstrumentConsole(g, cfg) {
  const { frameMat, darkWallMat, trimMat, team, unitType } = cfg;
  const isZeon = (team === 'zeon');

  // 1. センター上部：2連丸型アナログ計器ポッド（正面モニターの開口 y>=-0.11 を塞がない高さ）
  const podGroup = new THREE.Group();
  podGroup.position.set(0, -0.155, -0.66);
  podGroup.rotation.x = -0.16;

  // ポッド筐体は z_local <= 0 に置き、計器盤は z_local > 0 に配置（絶対埋もれない）
  const podBody = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.086, 0.07), frameMat);
  podBody.position.set(0, 0, -0.035);
  const podHood = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.010, 0.075), trimMat);
  podHood.position.set(0, 0.046, -0.032);
  podGroup.add(podBody, podHood);

  const dialL = createAnalogDialTexture(team, 'horizon');
  const dialR = createAnalogDialTexture(team, 'gauge');

  [-1, 1].forEach(side => {
    const dx = side * 0.046;
    const dialTex = side < 0 ? dialL.tex : dialR.tex;

    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.005, 8, 24), trimMat);
    bezel.position.set(dx, 0, 0.002);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.033, 24), new THREE.MeshBasicMaterial({ map: dialTex }));
    face.position.set(dx, 0, 0.004);

    const warnLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.009, 0.011, 0.006),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff4444 : 0xf5b942 })
    );
    warnLed.position.set(side * 0.092, 0.018, 0.003);
    podGroup.add(bezel, face, warnLed);
  });
  g.add(podGroup);

  // 2. 下段：3連CRT＆ボタンコンソール（幅0.54で左右サブモニターに干渉しない）
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(0, -0.275, -0.61);
  consoleGroup.rotation.x = -0.34;

  // 土台ボックスは完全に後ろ側（z_local: -0.18 〜 0.00）へ引っ込める！
  const consoleBacking = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.19, 0.18), frameMat);
  consoleBacking.position.set(0, -0.005, -0.090);
  consoleGroup.add(consoleBacking);

  const crtL = createCockpitCrtTexture(team, unitType, 'left');
  const crtC = createCockpitCrtTexture(team, unitType, 'center');
  const crtR = createCockpitCrtTexture(team, unitType, 'right');

  const btnRedMat  = new THREE.MeshBasicMaterial({ color: 0xe84848 });
  const btnCyanMat = new THREE.MeshBasicMaterial({ color: isZeon ? 0x58ff88 : 0x55d8ff });
  const btnYelMat  = new THREE.MeshBasicMaterial({ color: 0xf5b942 });

  const crtDefs = [
    { x: -0.168, y: 0.016, z: 0.020, rotY:  0.15, w: 0.125, h: 0.095, tex: crtL.tex, type: 'side' },
    { x:  0.000, y: 0.018, z: 0.012, rotY:  0.00, w: 0.142, h: 0.088, tex: crtC.tex, type: 'center' },
    { x:  0.168, y: 0.016, z: 0.020, rotY: -0.15, w: 0.125, h: 0.095, tex: crtR.tex, type: 'side' }
  ];

  crtDefs.forEach(c => {
    const crtGrp = new THREE.Group();
    crtGrp.position.set(c.x, c.y, c.z);
    crtGrp.rotation.y = c.rotY;

    // ケーシングは背面側（z <= +0.008）、画面とボタンはその前（z >= +0.012）
    const casing = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.020, c.h + 0.052, 0.028), darkWallMat);
    casing.position.set(0, -0.015, -0.006);
    const frameRim = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.012, c.h + 0.012, 0.008), trimMat);
    frameRim.position.set(0, 0.004, 0.008);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.h), new THREE.MeshBasicMaterial({ map: c.tex }));
    scr.position.set(0, 0.004, 0.013);
    crtGrp.add(casing, frameRim, scr);

    if (c.type === 'side') {
      for (let r = 0; r < 2; r++) {
        for (let k = 0; k < 4; k++) {
          const bx = -c.w * 0.34 + k * (c.w * 0.225);
          const by = -c.h * 0.5 - 0.011 - r * 0.014;
          const bMat = (r === 0 && k < 2) || (r === 1 && k === 3) ? btnRedMat : btnCyanMat;
          const btn = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.009, 0.008), bMat);
          btn.position.set(bx, by, 0.012);
          crtGrp.add(btn);
        }
      }
    } else {
      [-0.042, -0.014, 0.014, 0.042].forEach((bx, idx) => {
        const bMat = (idx === 1 || idx === 2) ? btnRedMat : btnYelMat;
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.008, 10), bMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(bx, -c.h * 0.5 - 0.015, 0.012);
        crtGrp.add(btn);
      });
    }
    consoleGroup.add(crtGrp);
  });

  // 左右外縁のランプ
  [-1, 1].forEach(side => {
    const sideLamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.008, 10),
      isZeon ? btnYelMat : btnCyanMat
    );
    sideLamp.rotation.x = Math.PI / 2;
    sideLamp.position.set(side * 0.252, -0.03, 0.005);
    consoleGroup.add(sideLamp);
  });

  g.add(consoleGroup);

  // 3. 左右アームコンソール（y <= -0.35 に抑え、サブモニターを塞がない）＆操縦桿
  [-1, 1].forEach(side => {
    const armBox = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.86), frameMat);
    armBox.position.set(side * 0.34, -0.46, -0.26);
    g.add(armBox);
  });

  const btnCol = isZeon ? 0xff9f22 : 0xff3b3b;
  const stickL = makeCockpitStick(-0.25, -0.36, -0.44, darkWallMat, trimMat, btnCol);
  const stickR = makeCockpitStick( 0.25, -0.36, -0.44, darkWallMat, trimMat, btnCol);
  g.add(stickL, stickR);

  return { stickL, stickR, crtL, crtC, crtR, dialL, dialR };
}

// ==========================================
// MS・オッゴ共通：埋もれゼロ・大画面多面モニターコックピット
// ==========================================
function buildMultiMonitorCockpit(g, cfg) {
  const { frameMat, darkWallMat, trimMat, reticleHex, team, unitType } = cfg;

  const mainRetMat = new THREE.MeshBasicMaterial({
    map: getMonitorReticleTexture(reticleHex, false),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const subRetMat = new THREE.MeshBasicMaterial({
    map: getMonitorReticleTexture(reticleHex, true),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  // 1. 背面＆床（揺れで外が透けない）
  const rearWall = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), darkWallMat);
  rearWall.position.set(0, 0, 0.38);
  rearWall.rotation.y = Math.PI;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), darkWallMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.58, -0.32);
  g.add(rearWall, floor);

  // 2. 正面メインモニター（開口: x∈[-0.30, 0.30], y∈[-0.11, 0.23], z=-0.86）
  const fz = -0.86;
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.34), mainRetMat);
  frontGlass.position.set(0, 0.06, fz);
  g.add(frontGlass);

  // 正面モニター外周の細いフレーム
  const fTopBar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.032, 0.04), frameMat);
  fTopBar.position.set(0, 0.245, fz);
  const fBotBar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.032, 0.04), frameMat);
  fBotBar.position.set(0, -0.125, fz);
  [-1, 1].forEach(side => {
    const fSideBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.40, 0.04), frameMat);
    fSideBar.position.set(side * 0.315, 0.06, fz);
    const fTrimBar = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.34, 0.02), trimMat);
    fTrimBar.position.set(side * 0.302, 0.06, fz + 0.018);
    g.add(fSideBar, fTrimBar);
  });
  g.add(fTopBar, fBotBar);

  // 正面コンソール裏の隙間塞ぎ（y <= -0.14）
  g.add(makeQuadMesh([-0.33, -0.14, fz], [0.33, -0.14, fz], [0.33, -0.58, fz], [-0.33, -0.58, fz], darkWallMat));

  // 3. 頭上（天井）メインモニター（奥[0, 0.26, -0.86] 〜 手前[0, 0.42, -0.64]、幅0.60）
  const topBay = new THREE.Group();
  topBay.position.set(0, 0.34, -0.75);
  topBay.rotation.x = 0.942;

  const topGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.22), mainRetMat);
  topBay.add(topGlass);

  const tFrontBar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.030, 0.04), frameMat);
  tFrontBar.position.set(0, 0.125, 0);
  const tBackBar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.030, 0.04), frameMat);
  tBackBar.position.set(0, -0.125, 0);
  [-1, 1].forEach(side => {
    const tSideBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.27, 0.04), frameMat);
    tSideBar.position.set(side * 0.315, 0, 0);
    topBay.add(tSideBar);
  });
  topBay.add(tFrontBar, tBackBar);
  g.add(topBay);

  // 天井モニターより後ろの天井板
  g.add(makeQuadMesh([-0.33, 0.42, -0.64], [0.33, 0.42, -0.64], [0.33, 0.42, 0.38], [-0.33, 0.42, 0.38], darkWallMat));

  // 4. 左右メインモニター＆下部サブモニター（奥[±0.33, -0.86] 〜 手前[±0.66, -0.53]）
  [-1, 1].forEach(side => {
    const sideBay = new THREE.Group();
    sideBay.position.set(side * 0.495, 0, -0.695);
    sideBay.rotation.y = -side * (Math.PI / 4);

    // 大型メインモニター（w=0.41 x h=0.38）
    const sMainGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.38), mainRetMat);
    sMainGlass.position.set(0, 0.07, 0);
    sideBay.add(sMainGlass);

    // 下部サブモニター（w=0.41 x h=0.14）
    const sSubGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.14), subRetMat);
    sSubGlass.position.set(0, -0.225, 0);
    sideBay.add(sSubGlass);

    // 外周仕切りフレーム（開口部の外側のみ）
    const sbTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.030, 0.04), frameMat);
    sbTop.position.set(0, 0.275, 0);
    const sbMid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.04), frameMat);
    sbMid.position.set(0, -0.138, 0);
    const sbBot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.04), frameMat);
    sbBot.position.set(0, -0.312, 0);

    const sbInner = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.62, 0.04), frameMat);
    sbInner.position.set(-side * 0.219, -0.02, 0);
    const sbOuter = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.62, 0.04), frameMat);
    sbOuter.position.set(side * 0.219, -0.02, 0);

    const sbTrim = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.38, 0.02), trimMat);
    sbTrim.position.set(-side * 0.205, 0.07, 0.018);

    sideBay.add(sbTop, sbMid, sbBot, sbInner, sbOuter, sbTrim);
    g.add(sideBay);

    // モニター外側の密閉壁（開口部には絶対に重ならない）
    g.add(makeQuadMesh(
      [side * 0.33, 0.26, -0.86],
      [side * 0.33, 0.42, -0.64],
      [side * 0.66, 0.29, -0.53],
      [side * 0.33, 0.29, -0.86],
      darkWallMat
    ));
    g.add(makeQuadMesh(
      [side * 0.33, 0.42, -0.64],
      [side * 0.33, 0.42,  0.38],
      [side * 0.66, 0.29,  0.38],
      [side * 0.66, 0.29, -0.53],
      darkWallMat
    ));
    g.add(makeQuadMesh(
      [side * 0.66,  0.29, -0.53],
      [side * 0.66,  0.29,  0.38],
      [side * 0.66, -0.58,  0.38],
      [side * 0.66, -0.58, -0.53],
      frameMat
    ));
    g.add(makeQuadMesh(
      [side * 0.33, -0.33, -0.86],
      [side * 0.66, -0.33, -0.53],
      [side * 0.66, -0.58, -0.53],
      [side * 0.33, -0.58, -0.86],
      darkWallMat
    ));
  });

  // 5. 中央計器コンソール＆操縦桿
  return buildCenterInstrumentConsole(g, { frameMat, darkWallMat, trimMat, team, unitType });
}

// ==========================================
// ボール専用：丸型キャノピー窓コックピット
// ==========================================
function buildBallCockpit(g, cfg) {
  const { frameMat, trimMat, darkWallMat, steelMat, team } = cfg;

  const rearWall = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.2), darkWallMat);
  rearWall.position.set(0, 0, 0.38);
  rearWall.rotation.y = Math.PI;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.5), darkWallMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.58, -0.32);
  g.add(rearWall, floor);

  const openAngle = 0.58;
  const sphereWall = new THREE.Mesh(
    new THREE.SphereGeometry(1.00, 32, 22, 0, Math.PI * 2, openAngle, Math.PI - openAngle),
    frameMat
  );
  sphereWall.rotation.x = -Math.PI / 2;
  sphereWall.position.set(0, 0.02, 0.02);
  g.add(sphereWall);

  const ringZ = -1.00 * Math.cos(openAngle) + 0.02;
  const ringR =  1.00 * Math.sin(openAngle);
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.042, 12, 42), trimMat);
  outerRing.position.set(0, 0.02, ringZ);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(ringR - 0.030, 0.012, 8, 42), darkWallMat);
  innerRing.position.set(0, 0.02, ringZ + 0.022);
  g.add(outerRing, innerRing);

  [0.72, 2.42, -0.72, -2.42].forEach(ang => {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.38, 0.03), darkWallMat);
    spoke.position.set(Math.cos(ang) * (ringR + 0.14), 0.02 + Math.sin(ang) * (ringR + 0.14), ringZ + 0.11);
    spoke.rotation.z = ang + Math.PI / 2;
    g.add(spoke);
  });

  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(ringR - 0.02, 36),
    new THREE.MeshBasicMaterial({
      map: getMonitorReticleTexture('#7ae8ff', false),
      transparent: true,
      opacity: 0.40,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  glass.position.set(0, 0.02, ringZ + 0.01);
  g.add(glass);

  return buildCenterInstrumentConsole(g, {
    frameMat,
    darkWallMat,
    trimMat: steelMat,
    team,
    unitType: 'ball'
  });
}

function rebuildCockpitInterior(team, unitType, isCharCustom = false) {
  if (!cockpitRig) return;
  const g = cockpitRig.group;
  disposeObject3D(g);
  g.clear();

  const isZeon = (team === 'zeon');
  const crtGlowHex = isZeon ? 0x58ff88 : 0x5ae8ff;
  cockpitRig.consoleGlow.color.setHex(crtGlowHex);

  const darkWallMat = new THREE.MeshStandardMaterial({ color: 0x0f141b, roughness: 0.78, metalness: 0.42, side: THREE.DoubleSide });
  const steelMat    = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.44, metalness: 0.68 });

  let parts;
  if (unitType === 'ball') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x6783a6, roughness: 0.48, metalness: 0.30, side: THREE.DoubleSide });
    const trimMat  = new THREE.MeshStandardMaterial({ color: 0xb03328, roughness: 0.42, metalness: 0.24 });
    parts = buildBallCockpit(g, { frameMat, trimMat, darkWallMat, steelMat, team });
  } else {
    let frameColor = 0x263448, trimColor = 0xcfd8e4, reticleHex = '#8cf2ff';
    if (unitType === 'gm') {
      frameColor = 0x243144; trimColor = 0x899ab0; reticleHex = '#8cf2ff';
    } else if (unitType === 'zaku') {
      frameColor = isCharCustom ? 0x4b1f24 : 0x283329;
      trimColor  = isCharCustom ? 0x993d46 : 0x4e604c;
      reticleHex = '#6bffa3';
    } else if (unitType === 'oggo') {
      frameColor = 0x4c4427; trimColor = 0x5e6958; reticleHex = '#6bffa3';
    }

    const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.52, metalness: 0.38, side: THREE.DoubleSide });
    const trimMat  = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.40, metalness: 0.32 });
    parts = buildMultiMonitorCockpit(g, { frameMat, darkWallMat, trimMat, reticleHex, team, unitType });
  }

  cockpitRig.team = team;
  cockpitRig.unitType = unitType;
  cockpitRig.isCharCustom = isCharCustom;
  cockpitRig.stickL = parts.stickL;
  cockpitRig.stickR = parts.stickR;
  cockpitRig.crtL = parts.crtL;
  cockpitRig.crtC = parts.crtC;
  cockpitRig.crtR = parts.crtR;
  cockpitRig.dialL = parts.dialL;
  cockpitRig.dialR = parts.dialR;
}

function updateCockpitVisuals(u, dt, nowSec, inputState) {
  if (!cockpitRig || !u) return;
  if (!_cockpitTargetPos) _cockpitTargetPos = new THREE.Vector3();
  if (!_cockpitFwd) _cockpitFwd = new THREE.Vector3();
  if (!_cockpitRgt) _cockpitRgt = new THREE.Vector3();

  if (cockpitRig.team !== u.team || cockpitRig.unitType !== u.unitType || cockpitRig.isCharCustom !== Boolean(u.isCharCustom)) {
    rebuildCockpitInterior(u.team, u.unitType, Boolean(u.isCharCustom));
  }
  const g = cockpitRig.group;
  const isDead = !u.alive;

  if (isDead) {
    cockpitHitShake = u.dying ? 1.5 : 0.45;
  }

  _cockpitFwd.set(-Math.sin(u.yaw), 0, -Math.cos(u.yaw));
  _cockpitRgt.set(Math.cos(u.yaw), 0, -Math.sin(u.yaw));
  const lFwd = u.vel.dot(_cockpitFwd), lRgt = u.vel.dot(_cockpitRgt);

  cockpitHitShake = Math.max(0, cockpitHitShake - dt * 5.0);
  const shkX = (Math.random() - 0.5) * cockpitHitShake * 0.036;
  const shkY = (Math.random() - 0.5) * cockpitHitShake * 0.036;

  const hpRatio = u.hp / Math.max(1, u.maxHp);
  if (cockpitHitShake > 0.15 || (hpRatio < 0.30 && Math.floor(nowSec * 6) % 2 === 0)) {
    cockpitRig.consoleGlow.color.setHex(0xff3838);
    cockpitRig.consoleGlow.intensity = 0.65 + Math.random() * 0.75;
  } else {
    cockpitRig.consoleGlow.color.setHex(u.team === 'zeon' ? 0x58ff88 : 0x5ae8ff);
    cockpitRig.consoleGlow.intensity = 0.95;
  }

  const tgtX = THREE.MathUtils.clamp(-lRgt * 0.0010, -0.025, 0.025) + shkX;
  const tgtY = THREE.MathUtils.clamp(-u.vel.y * 0.0010 - (u.isBoostingNow ? 0.012 : 0), -0.028, 0.028) + shkY;
  const tgtZ = THREE.MathUtils.clamp(lFwd * 0.0007, -0.022, 0.022);
  _cockpitTargetPos.set(tgtX, tgtY, tgtZ);
  g.position.lerp(_cockpitTargetPos, Math.min(1, dt * 10));

  const dYaw = THREE.MathUtils.clamp(inputState.dYaw, -0.15, 0.15);
  const dPitch = THREE.MathUtils.clamp(inputState.dPitch, -0.15, 0.15);

  g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, -u.tiltRoll * 0.16 + dYaw * 0.22 + (isDead ? shkX * 2.2 : 0), Math.min(1, dt * 9));
  g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, -u.tiltPitch * 0.10 - dPitch * 0.26 + (isDead ? shkY * 2.2 : 0), Math.min(1, dt * 9));

  const stickKick = (u.recoil || 0) * 0.08;
  if (cockpitRig.stickR) {
    cockpitRig.stickR.rotation.x = THREE.MathUtils.lerp(
      cockpitRig.stickR.rotation.x,
      -dPitch * 4.2 + (inputState.fireMain ? 0.09 : 0) + stickKick,
      Math.min(1, dt * 14)
    );
    cockpitRig.stickR.rotation.z = THREE.MathUtils.lerp(cockpitRig.stickR.rotation.z, dYaw * 4.2, Math.min(1, dt * 14));
  }
  if (cockpitRig.stickL) {
    cockpitRig.stickL.rotation.x = THREE.MathUtils.lerp(
      cockpitRig.stickL.rotation.x,
      -inputState.moveFwd * 0.26 - (u.isBoostingNow ? 0.16 : 0),
      Math.min(1, dt * 12)
    );
    cockpitRig.stickL.rotation.z = THREE.MathUtils.lerp(cockpitRig.stickL.rotation.z, -inputState.moveSide * 0.24, Math.min(1, dt * 12));
  }

  if (nowSec - cockpitRig.lastCrtUpdate > 0.08) {
    cockpitRig.lastCrtUpdate = nowSec;
    redrawCockpitCrt(cockpitRig.crtL, u, nowSec);
    if (cockpitRig.crtC) redrawCockpitCrt(cockpitRig.crtC, u, nowSec);
    redrawCockpitCrt(cockpitRig.crtR, u, nowSec);
    if (cockpitRig.dialL) redrawAnalogDial(cockpitRig.dialL, u, nowSec);
    if (cockpitRig.dialR) redrawAnalogDial(cockpitRig.dialR, u, nowSec);
  }
}