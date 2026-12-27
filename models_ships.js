// ==========================================
// 旗艦（ムサイ級軽巡洋艦 / サラミス級宇宙巡洋艦）
// モデル・操艦・砲撃・CPU操作。性能はすべて SHIPS で調整できる
// ==========================================
// 原作の寸法に合わせる：18m（ガンダム）= 6.2 ユニット
const UNITS_PER_M = 6.2 / 18;
// 全高 ザクII 17.5m / ジム・ガンダム 18.0m / ボール 12.8m / オッゴ 7.8m
const UNIT_SCALE = { zaku: 17.5 / 18, gm: 1, gundam: 1, ball: 1.03, oggo: 0.75 };

// 対空機銃（サラミス級のみ：連装6基。原作初期型のムサイ級は対空機銃を持たない）
const AA = {
  range: 135, speed: 150, dmg: 7, color: 0x9dff7a,
  burst: 10, interval: 0.09, pause: 1.3,   // 1回の連射数・発射間隔・連射後の休み(秒)
  spread: 0.028, error: 3.5,               // ばらつき・狙いのずれ（大きいほど当たりにくい）
  lead: 0.8,                               // 偏差射撃の強さ（1で完全な見越し）
  turn: 1.1, elevate: 0.9,                 // 旋回・俯仰の速さ(rad/s)
  halfArc: Math.PI * 0.58, eMin: -0.25, eMax: 1.5 // 舷側を中心に前後約105度ずつ、俯角は浅い
};

const SHIPS = {
  musai: {
    team: 'zeon', name: 'ムサイ級軽巡洋艦', hp: 4400, length: 230, scale: 21.3,
    speed: 17, reverse: 7, accel: 5.0, turn: 0.24, turnAccel: 0.22, lift: 9,
    camDist: 104, camUp: 30, eye: [0, 0.83, -0.64],
    // [x, y, z, 半径]（モデル座標）
    hit: [[0,-.2,2.25,.2],[0,-.2,1.9,.32],[0,-.15,1.55,.4],[0,-.15,1.15,.55],[0,-.15,.7,.45],[0,-.1,.25,.42],[0,.1,-.2,.3],
          [0,.35,-.7,.28],[0,.65,-.8,.18],[.57,-.27,-.65,.34],[-.57,-.27,-.65,.34],[.57,-.27,-1.02,.34],[-.57,-.27,-1.02,.34]],
    // 主砲：1門あたりの威力。連装3基 = 6門
    wp: { name: 'メガ粒子砲（連装3基）', dmg: 75, fireRate: 4.2, speed: 240, range: 430, splash: 6,
          color: 0xffd800, projType: 'megabeam', sound: 'cannon', mag: 1, reload: 0, spread: 0, barrels: 1 }
  },
  salamis: {
    team: 'fed', name: 'サラミス級宇宙巡洋艦', hp: 4400, length: 228, scale: 0.375,
    speed: 15.5, reverse: 6, accel: 4.5, turn: 0.21, turnAccel: 0.19, lift: 8,
    camDist: 110, camUp: 34, eye: [0, 36.8, -14],
    hit: [[0,0,95,9],[0,0,78,11],[0,0,60,12],[0,0,40,13],[0,0,20,14],[0,0,0,15],[0,2,-20,16],[0,0,-42,18],
          [0,0,-62,15],[0,0,-82,13],[0,0,-96,11],[0,26,-26,11]],
    // 主砲：単装6基。同じ方向に向けられる数が少ないぶん1門が重い
    wp: { name: 'メガ粒子砲（単装6基）', dmg: 144, fireRate: 4.2, speed: 240, range: 430, splash: 6,
          color: 0xff55aa, projType: 'megabeam', sound: 'cannon', mag: 1, reload: 0, spread: 0, barrels: 1 }
  }
};
const isShipType = t => t === 'musai' || t === 'salamis';
const isShip = u => Boolean(u && isShipType(u.unitType));
let shipManualAim = false;

// ---- サラミス級：元の設定画準拠モデル（ビューアのコードをそのまま利用）----
function buildSalamisModel() {
const salamisGroup = new THREE.Group();
// ============================================================================
// 3. 設定画準拠マテリアル＆テクスチャ（連邦紫紺＋赤＋黄＋濃紺）
// ============================================================================
function createPanelTexture(baseHex) {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = size;
  cCanvas.height = bCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');

  const col = new THREE.Color(baseHex);
  const br = Math.round(col.r * 255);
  const bg = Math.round(col.g * 255);
  const bb = Math.round(col.b * 255);

  cCtx.fillStyle = `rgb(${br},${bg},${bb})`;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const grid = 8;
  const step = size / grid;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const shade = Math.floor((Math.random() - 0.5) * 12);
      cCtx.fillStyle = `rgb(${Math.min(255, Math.max(0, br + shade))},${Math.min(255, Math.max(0, bg + shade))},${Math.min(255, Math.max(0, bb + shade))})`;
      cCtx.fillRect(gx * step + 1, gy * step + 1, step - 2, step - 2);

      const bv = 128 + Math.floor((Math.random() - 0.5) * 18);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(gx * step + 1, gy * step + 1, step - 2, step - 2);
    }
  }

  cCtx.strokeStyle = 'rgba(22, 26, 52, 0.36)';
  bCtx.strokeStyle = '#242424';
  cCtx.lineWidth = 1.3;
  bCtx.lineWidth = 1.6;
  for (let i = 0; i <= grid; i++) {
    const p = i * step;
    cCtx.beginPath(); cCtx.moveTo(p, 0); cCtx.lineTo(p, size); cCtx.stroke();
    cCtx.beginPath(); cCtx.moveTo(0, p); cCtx.lineTo(size, p); cCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(p, 0); bCtx.lineTo(p, size); bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, p); bCtx.lineTo(size, p); bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cCanvas);
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 1);
  bumpMap.repeat.set(1, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap };
}

const texPurple = createPanelTexture(0x7880c4);

const MAT = {
  // 船体メイン：設定画通りの鮮やかな連邦紫紺（ラベンダーパープルブルー）
  hullMain: new THREE.MeshStandardMaterial({
    map: texPurple.map,
    bumpMap: texPurple.bumpMap,
    bumpScale: 0.2,
    roughness: 0.54,
    metalness: 0.24
  }),
  // 船体暗部（段差・台座・ピラー・リブ）
  hullDark: new THREE.MeshStandardMaterial({
    color: 0x58609e,
    bumpMap: texPurple.bumpMap,
    bumpScale: 0.16,
    roughness: 0.58,
    metalness: 0.32
  }),
  // 船体明部（リッジ・砲身・細部アクセント）
  hullLight: new THREE.MeshStandardMaterial({
    color: 0x929ad8,
    roughness: 0.48,
    metalness: 0.22
  }),
  // 放熱板・エンジンシュラウド：設定画の臙脂・クリムゾンレッド
  crimsonFin: new THREE.MeshStandardMaterial({
    color: 0xa61d42,
    bumpMap: texPurple.bumpMap,
    bumpScale: 0.14,
    roughness: 0.48,
    metalness: 0.24
  }),
  crimsonDark: new THREE.MeshStandardMaterial({
    color: 0x6b1029,
    roughness: 0.56,
    metalness: 0.3
  }),
  // 艦橋＆サブブリッジのイエローフィン
  yellowFin: new THREE.MeshStandardMaterial({
    color: 0xd6b432,
    roughness: 0.46,
    metalness: 0.25
  }),
  yellowDark: new THREE.MeshStandardMaterial({
    color: 0x997c18,
    roughness: 0.54,
    metalness: 0.3
  }),
  // 黒・濃紺スリット（艦首発射管、吸気口、艦橋窓）
  darkRecess: new THREE.MeshStandardMaterial({
    color: 0x151926,
    roughness: 0.8,
    metalness: 0.3
  }),
  windowGlass: new THREE.MeshStandardMaterial({
    color: 0x1c2234,
    roughness: 0.2,
    metalness: 0.7
  }),
  // 砲身基部・機関部ガンメタル＆スチール
  gunmetal: new THREE.MeshStandardMaterial({
    color: 0x2a3040,
    roughness: 0.46,
    metalness: 0.72
  }),
  steel: new THREE.MeshStandardMaterial({
    color: 0x56607d,
    roughness: 0.42,
    metalness: 0.65
  }),
  // 突入カプセル（添付写真準拠の白灰青＆スミ入れ窓）
  capsuleBody: new THREE.MeshStandardMaterial({
    color: 0xd6deeb,
    roughness: 0.45,
    metalness: 0.16
  }),
  capsuleWindow: new THREE.MeshStandardMaterial({
    color: 0x2c3446,
    roughness: 0.28,
    metalness: 0.55
  }),
  capsuleSeam: new THREE.MeshStandardMaterial({
    color: 0x555f75,
    roughness: 0.65,
    metalness: 0.28
  }),
  // エンジン内部発光・プルーム・ビームエフェクト
  engineGlow: new THREE.MeshStandardMaterial({
    color: 0xc2f6ff,
    emissive: 0x28c8ff,
    emissiveIntensity: 3.0,
    roughness: 0.15
  }),
  plume: new THREE.MeshBasicMaterial({
    color: 0x48ccff,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  }),
  beam: new THREE.MeshBasicMaterial({
    color: 0xff55aa,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
};

const EDGE_MAT = new THREE.LineBasicMaterial({
  color: 0x14182c,
  transparent: true,
  opacity: 0.64
});

// ============================================================================
const turretRefs = [];
const machineGunRefs = [];
const radarRefs = [];
const plumeRefs = [];
const edgeLineRefs = [];
const beamEffects = [];
let capsuleGroup = null;
function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function lerp(a, b, t) { return a + (b - a) * t; }

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, addEdge = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);

  if (false && addEdge) {
    const edges = new THREE.EdgesGeometry(geo, 26);
    const line = new THREE.LineSegments(edges, EDGE_MAT);
    line.visible = false;
    m.add(line);
    edgeLineRefs.push(line);
  }
  return m;
}

function buildSharpLoftGeometry(zValues, profileFn, closeEnds = true) {
  const profiles = zValues.map(z => profileFn(z));
  const numZ = zValues.length;
  const N = profiles[0].length;
  const positions = [];
  const uvs = [];

  function pushTri(ax, ay, az, au, av, bx, by, bz, bu, bv, cx, cy, cz, cu, cv) {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uvs.push(au, av, bu, bv, cu, cv);
  }

  for (let k = 0; k < N; k++) {
    const kNext = (k + 1) % N;
    const u0 = k / N;
    const u1 = (k + 1) / N;
    for (let i = 0; i < numZ - 1; i++) {
      const z0 = zValues[i];
      const z1 = zValues[i + 1];
      const v0 = (z0 + 100) / 210;
      const v1 = (z1 + 100) / 210;
      const pA = profiles[i][k];
      const pB = profiles[i][kNext];
      const pC = profiles[i + 1][kNext];
      const pD = profiles[i + 1][k];
      pushTri(pA[0], pA[1], z0, u0, v0, pB[0], pB[1], z0, u1, v0, pD[0], pD[1], z1, u0, v1);
      pushTri(pB[0], pB[1], z0, u1, v0, pC[0], pC[1], z1, u1, v1, pD[0], pD[1], z1, u0, v1);
    }
  }

  if (closeEnds) {
    const frontZ = zValues[0];
    const pFront = profiles[0];
    let fcx = 0, fcy = 0;
    pFront.forEach(p => { fcx += p[0]; fcy += p[1]; });
    fcx /= N; fcy /= N;
    for (let k = 0; k < N; k++) {
      const p1 = pFront[k];
      const p2 = pFront[(k + 1) % N];
      pushTri(fcx, fcy, frontZ, 0.5, 0.5, p2[0], p2[1], frontZ, 1, 0, p1[0], p1[1], frontZ, 0, 0);
    }
    const backZ = zValues[numZ - 1];
    const pBack = profiles[numZ - 1];
    let bcx = 0, bcy = 0;
    pBack.forEach(p => { bcx += p[0]; bcy += p[1]; });
    bcx /= N; bcy /= N;
    for (let k = 0; k < N; k++) {
      const p1 = pBack[k];
      const p2 = pBack[(k + 1) % N];
      pushTri(bcx, bcy, backZ, 0.5, 0.5, p1[0], p1[1], backZ, 0, 0, p2[0], p2[1], backZ, 1, 0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function buildSmoothLoftGeometry(zValues, profileFn) {
  const profiles = zValues.map(z => profileFn(z));
  const numZ = zValues.length;
  const N = profiles[0].length;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < numZ; i++) {
    const z = zValues[i];
    const v = i / (numZ - 1);
    for (let k = 0; k < N; k++) {
      const p = profiles[i][k];
      positions.push(p[0], p[1], z);
      uvs.push(k / N, v);
    }
  }

  for (let i = 0; i < numZ - 1; i++) {
    for (let k = 0; k < N; k++) {
      const kNext = (k + 1) % N;
      const a = i * N + k;
      const b = i * N + kNext;
      const c = (i + 1) * N + kNext;
      const d = (i + 1) * N + k;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bodyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bodyGeo.setIndex(indices);
  bodyGeo.computeVertexNormals();

  const nonIdxBody = bodyGeo.toNonIndexed();
  const bodyPos = Array.from(nonIdxBody.attributes.position.array);
  const bodyNorm = Array.from(nonIdxBody.attributes.normal.array);

  function addCap(zVal, prof, isFront) {
    let cx = 0, cy = 0;
    prof.forEach(p => { cx += p[0]; cy += p[1]; });
    cx /= N; cy /= N;
    const nz = isFront ? 1 : -1;
    for (let k = 0; k < N; k++) {
      const p1 = prof[k];
      const p2 = prof[(k + 1) % N];
      if (isFront) {
        bodyPos.push(cx, cy, zVal, p2[0], p2[1], zVal, p1[0], p1[1], zVal);
      } else {
        bodyPos.push(cx, cy, zVal, p1[0], p1[1], zVal, p2[0], p2[1], zVal);
      }
      bodyNorm.push(0, 0, nz, 0, 0, nz, 0, 0, nz);
    }
  }
  addCap(zValues[0], profiles[0], true);
  addCap(zValues[numZ - 1], profiles[numZ - 1], false);

  const finalGeo = new THREE.BufferGeometry();
  finalGeo.setAttribute('position', new THREE.Float32BufferAttribute(bodyPos, 3));
  finalGeo.setAttribute('normal', new THREE.Float32BufferAttribute(bodyNorm, 3));
  return finalGeo;
}

// ============================================================================
// 5. 主船体プロファイル関数（船底凹み格納スペース付き）
// ============================================================================
function evaluateHullProfile(z) {
  const bowToMid = smoothstep(108, 12, z);
  const bowRecess = 1.0 - smoothstep(46, 26, z);
  const bulgeIn = smoothstep(22, 4, z);
  const bulgeOut = 1.0 - smoothstep(-36, -64, z);
  const bulgeFactor = bulgeIn * bulgeOut;
  const sternTaper = smoothstep(-58, -95, z);

  const yDeck = lerp(7.8, 9.2, smoothstep(108, 40, z))
              + smoothstep(8, -22, z) * 1.4 * (1.0 - smoothstep(-60, -95, z))
              - sternTaper * 1.8;

  const wDeck = lerp(5.8, 10.6, bowToMid) * (1.0 - sternTaper * 0.42);
  const wTopFin = lerp(wDeck + 0.6, 8.6, bowRecess);
  const yTopFin = yDeck - 0.15;
  const tFin = lerp(0.8, 1.35, bowRecess);

  const wCoreUpper = lerp(wDeck + 1.6, 5.8, bowRecess) * (1.0 - sternTaper * 0.34);
  const wMidBulge = wCoreUpper + bulgeFactor * 3.8;
  const yBulgeTop = 1.8 - sternTaper * 0.6;
  const yBulgeBot = -5.4 + sternTaper * 1.2;

  const yBotHull = lerp(-7.8, -9.2, bowToMid) + sternTaper * 2.2;
  const wBotFin = lerp(wCoreUpper - 0.6, 8.4, bowRecess);
  const wBotCenter = lerp(wCoreUpper - 2.4, 5.8, bowRecess) * (1.0 - sternTaper * 0.35);

  const bayOpen = (z <= 50.0 && z >= 26.0) ? 1.0 : 0.0;
  const wBayWall = lerp(wBotCenter * 0.85, 4.55, bayOpen);
  const yBayFloor = yBotHull - 1.1;
  const yBayCeiling = lerp(yBotHull - 1.35, -3.9, bayOpen);

  const half = [
    [0.0,         yDeck + lerp(0.5, 1.4, bowRecess)],
    [wDeck,       yDeck],
    [wTopFin,     yTopFin],
    [wTopFin,     yTopFin - tFin],
    [wCoreUpper,  yTopFin - tFin - 0.4],
    [wMidBulge,   yBulgeTop],
    [wMidBulge,   yBulgeBot],
    [wCoreUpper,  yBotHull + tFin + 0.5],
    [wBotFin,     yBotHull + tFin],
    [wBotFin,     yBotHull],
    [wBotCenter,  yBayFloor],
    [wBayWall,    yBayFloor],
    [wBayWall,    yBayCeiling],
    [0.0,         yBayCeiling]
  ];

  const full = [...half];
  for (let i = half.length - 2; i >= 1; i--) {
    full.push([-half[i][0], half[i][1]]);
  }
  return full;
}

function createChamferedBoxGeo(w, h, len, chamfer) {
  const hw = w / 2, hh = h / 2, c = Math.min(chamfer, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.lineTo(hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.lineTo(hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.lineTo(-hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: len,
    bevelEnabled: true,
    bevelThickness: 0.2,
    bevelSize: 0.2,
    bevelSegments: 1
  });
  geo.translate(0, 0, -len / 2);
  return geo;
}

function createLouveredFin(height, widthBot, widthTop) {
  const fin = new THREE.Group();
  const t = 0.5;
  addMesh(fin, new THREE.BoxGeometry(t, height, 0.42), MAT.yellowFin, 0, height / 2, 0);
  addMesh(fin, new THREE.BoxGeometry(t, 0.42, widthTop), MAT.yellowFin, 0, height, -widthTop / 2);
  addMesh(fin, new THREE.BoxGeometry(t, 0.42, widthBot), MAT.yellowFin, 0, 0.21, -widthBot / 2);
  const backLen = Math.hypot(height, widthBot - widthTop);
  const backAng = Math.atan2(widthBot - widthTop, height);
  addMesh(fin, new THREE.BoxGeometry(t, backLen, 0.42), MAT.yellowFin, 0, height / 2, -(widthBot + widthTop) / 2, -backAng, 0, 0);

  for (let i = 1; i <= 6; i++) {
    const u = i / 7;
    const ly = u * height;
    const lw = widthBot - u * (widthBot - widthTop) - 0.25;
    addMesh(fin, new THREE.BoxGeometry(t + 0.1, 0.25, lw), MAT.yellowFin, 0, ly, -lw / 2, 0.1, 0, 0, false);
  }
  addMesh(fin, new THREE.BoxGeometry(t * 0.7, height - 0.4, 0.25), MAT.yellowDark, 0, height / 2, -(widthBot + widthTop) * 0.25, 0, 0, 0, false);
  return fin;
}

// ============================================================================
// 6. 各部構築（設定画準拠の完全塗り分け）
// ============================================================================

// ----------------------------------------------------------------------------
// A. シームレス主船体
// ----------------------------------------------------------------------------
function buildMainHull() {
  const hull = new THREE.Group();

  const zVals = [
    108, 102, 95, 86, 76, 65, 54, 50.6, 49.9, 44, 38, 32, 26.1, 25.4,
    22, 16, 10, 4, -2, -10, -18, -26, -34, -42, -50, -58, -64, -70, -76, -82, -88, -94
  ];
  const mainHullGeo = buildSharpLoftGeometry(zVals, evaluateHullProfile, true);
  addMesh(hull, mainHullGeo, MAT.hullMain, 0, 0, 0);

  // 艦首上面センターリッジ
  const ridgeZ = [106, 92, 74, 54, 44];
  const ridgeGeo = buildSharpLoftGeometry(ridgeZ, (z) => {
    const p = evaluateHullProfile(z);
    const yBase = p[0][1] - 0.4;
    const w = lerp(1.1, 1.5, smoothstep(106, 50, z));
    const h = lerp(1.3, 1.6, smoothstep(106, 50, z));
    return [
      [0, yBase + h], [w, yBase + h * 0.7], [w * 1.15, yBase],
      [-w * 1.15, yBase], [-w, yBase + h * 0.7]
    ];
  }, true);
  addMesh(hull, ridgeGeo, MAT.hullLight, 0, 0, 0);

  // 艦首先端垂直支柱＆センサー
  addMesh(hull, new THREE.BoxGeometry(2.2, 15.2, 4.0), MAT.hullDark, 0, 0, 106.5);
  [-3.2, 3.2].forEach(sx => {
    addMesh(hull, new THREE.CylinderGeometry(0.55, 0.7, 1.4, 10), MAT.steel, sx, 0, 107.6, Math.PI / 2, 0, 0);
    addMesh(hull, new THREE.SphereGeometry(0.38, 8, 8), MAT.windowGlass, sx, 0, 108.3, 0, 0, 0, false);
  });

  // 艦首側面 2連大型ミサイル発射管 × 8基（設定画通り黒いスリット凹み＋ミサイル弾頭）
  const mBayZ = [73.0, 91.0];
  const mBayY = [-2.7, 2.7];
  [-1, 1].forEach(side => {
    mBayZ.forEach(mz => {
      const prof = evaluateHullProfile(mz);
      const wallX = prof[4][0];
      mBayY.forEach(my => {
        const bay = new THREE.Group();
        bay.position.set(side * (wallX - 0.1), my, mz);
        bay.rotation.y = side * 0.025;
        addMesh(bay, new THREE.BoxGeometry(0.85, 3.0, 12.6), MAT.darkRecess, 0, 0, 0, 0, 0, 0, false);
        addMesh(bay, new THREE.BoxGeometry(1.1, 0.45, 13.0), MAT.hullDark, 0, 1.65, 0, 0, 0, 0, false);
        addMesh(bay, new THREE.BoxGeometry(1.1, 0.45, 13.0), MAT.hullDark, 0, -1.65, 0, 0, 0, 0, false);
        addMesh(bay, new THREE.BoxGeometry(1.1, 3.3, 0.6), MAT.hullDark, 0, 0, 0, 0, 0, 0, false);
        [-2.8, 2.8].forEach(oz => {
          addMesh(bay, new THREE.CylinderGeometry(0.58, 0.58, 3.6, 10), MAT.gunmetal, side * 0.15, 0, oz, Math.PI / 2, 0, 0, false);
          addMesh(bay, new THREE.SphereGeometry(0.46, 8, 8), MAT.crimsonFin, side * 0.2, 0, oz + 1.6, 0, 0, 0, false);
        });
        hull.add(bay);
      });
    });

    // ミサイルベイ後方の黒い縦スリット2本（設定画！）
    const pSlit = evaluateHullProfile(56.0);
    addMesh(hull, new THREE.BoxGeometry(0.5, 5.8, 0.9), MAT.darkRecess, side * (pSlit[4][0] + 0.15), 0, 57.5, 0, 0, 0, false);
    addMesh(hull, new THREE.BoxGeometry(0.5, 5.8, 0.9), MAT.darkRecess, side * (pSlit[4][0] + 0.3), 0, 55.0, 0, 0, 0, false);
  });

  // 側面バルジ上の縦スリット・メンテナンスハッチ（設定画通りの黒い小スリット）
  [-1, 1].forEach(side => {
    const p57 = evaluateHullProfile(-10.0);
    const bulgeX = p57[5][0];
    for (let hz = -24; hz <= 0; hz += 6) {
      addMesh(hull, new THREE.BoxGeometry(1.5, 0.48, 3.0), MAT.hullDark, side * (bulgeX - 1.2), 2.1, hz, 0, 0, 0, false);
    }
    // 側面ダクトの黒いスリット列（設定画の中部側面）
    [16.0, 14.0, -2.0, -4.0].forEach(sz => {
      const ps = evaluateHullProfile(sz);
      addMesh(hull, new THREE.BoxGeometry(0.45, 2.2, 0.75), MAT.darkRecess, side * (ps[5][0] + 0.05), 3.6, sz, 0, 0, 0, false);
    });
  });

  // 前部〜艦橋の連続スロープ背骨（設定画の連邦紫紺）
  const slopeZ = [38, 28, 18, 8, -2, -12, -18];
  const slopeGeo = buildSharpLoftGeometry(slopeZ, (z) => {
    const hp = evaluateHullProfile(z);
    const yFloor = hp[0][1] - 0.6;
    const rise = smoothstep(36, -18, z) * 4.8;
    const wTop = lerp(4.2, 6.2, smoothstep(36, -18, z));
    const wBot = wTop + 1.4;
    return [
      [0, yFloor + rise + 1.4],
      [wTop, yFloor + rise + 1.2],
      [wBot, yFloor],
      [-wBot, yFloor],
      [-wTop, yFloor + rise + 1.2]
    ];
  }, true);
  addMesh(hull, slopeGeo, MAT.hullMain, 0, 0, 0);

  // 設定画にある艦橋前方のスロープ上の「黒い四角いインテーク開口部」
  addMesh(hull, new THREE.BoxGeometry(4.2, 1.8, 1.4), MAT.darkRecess, 0, 13.8, -6.5, -0.15, 0, 0, false);

  // 上甲板放熱グレーチング
  for (let gz = 20.0; gz <= 35.0; gz += 1.7) {
    const hp = evaluateHullProfile(gz);
    const gy = hp[0][1] + 0.1;
    [-3.2, 3.2].forEach(gx => {
      addMesh(hull, new THREE.BoxGeometry(2.6, 0.6, 0.9), MAT.gunmetal, gx, gy + smoothstep(36, -18, gz) * 4.8 + 0.6, gz, 0, 0, 0, false);
    });
  }

  // 後部機関室デッキ
  const rearDeckZ = [-36, -46, -56, -66, -74, -82, -88, -94];
  const rearDeckGeo = buildSharpLoftGeometry(rearDeckZ, (z) => {
    const hp = evaluateHullProfile(z);
    const yFloor = hp[0][1] - 0.8;
    const h = lerp(3.4, 0.4, smoothstep(-58, -94, z));
    const w = lerp(7.2, 4.2, smoothstep(-58, -94, z));
    return [
      [0, yFloor + h], [w, yFloor + h * 0.88], [w + 1.8, yFloor],
      [-(w + 1.8), yFloor], [-w, yFloor + h * 0.88]
    ];
  }, true);
  addMesh(hull, rearDeckGeo, MAT.hullDark, 0, 0, 0);

  [-4.6, 4.6].forEach(tx => {
    [-41.5, -46.5].forEach(tz => {
      addMesh(hull, new THREE.CylinderGeometry(1.05, 1.05, 3.8, 12), MAT.steel, tx, 12.0, tz, Math.PI / 2, 0, 0);
    });
    addMesh(hull, new THREE.CylinderGeometry(0.28, 0.28, 18.0, 8), MAT.hullLight, tx, 11.7, -45.0, Math.PI / 2, 0, 0);
  });
  for (let gz = -49; gz <= -39; gz += 2.0) {
    addMesh(hull, new THREE.BoxGeometry(4.8, 0.5, 0.9), MAT.gunmetal, 0, 12.3, gz, 0, 0, 0, false);
  }

  // 後部左右補助ダクト（設定画通り：船体色は連邦紫紺、後端ノズルは臙脂）
  [-1, 1].forEach(side => {
    const ductZ = [-58, -68, -78, -86, -93];
    const ductGeo = buildSharpLoftGeometry(ductZ, (z) => {
      const hp = evaluateHullProfile(z);
      const xIn = hp[6][0] - 1.2;
      const xOut = xIn + lerp(4.2, 3.0, smoothstep(-60, -93, z));
      const yMid = -2.2;
      const hh = lerp(3.4, 2.2, smoothstep(-60, -93, z));
      if (side > 0) {
        return [
          [xIn, yMid + hh], [xOut, yMid + hh * 0.72],
          [xOut, yMid - hh * 0.72], [xIn, yMid - hh]
        ];
      } else {
        return [
          [-xIn, yMid + hh], [-xIn, yMid - hh],
          [-xOut, yMid - hh * 0.72], [-xOut, yMid + hh * 0.72]
        ];
      }
    }, true);
    addMesh(hull, ductGeo, MAT.hullMain, 0, 0, 0);

    const hpEnd = evaluateHullProfile(-92);
    const nx = side * (hpEnd[6][0] + 1.0);
    addMesh(hull, new THREE.CylinderGeometry(1.7, 2.2, 3.5, 12), MAT.gunmetal, nx, -2.2, -93.8, Math.PI / 2, 0, 0);
    addMesh(hull, new THREE.CylinderGeometry(1.4, 1.8, 1.5, 12), MAT.crimsonFin, nx, -2.2, -95.8, Math.PI / 2, 0, 0);
  });

  return hull;
}

// ----------------------------------------------------------------------------
// B. メイン艦橋＆サブブリッジ（設定画通りの連邦紫紺＋黄フィン＋濃紺窓）
// ----------------------------------------------------------------------------
function buildBridges() {
  const bridges = new THREE.Group();
  const main = new THREE.Group();

  const frontRampZ = [-8, -14, -20, -24];
  const frontRampGeo = buildSharpLoftGeometry(frontRampZ, (z) => {
    const t = smoothstep(-8, -24, z);
    const yBot = 9.2;
    const yTop = lerp(13.8, 24.5, t);
    const w = lerp(5.4, 4.8, t);
    return [
      [0, yTop], [w, yTop - 0.6], [w + 1.6, yBot],
      [-(w + 1.6), yBot], [-w, yTop - 0.6]
    ];
  }, true);
  addMesh(main, frontRampGeo, MAT.hullMain, 0, 0, 0);

  const towerZ = [-19.0, -22.5, -28.0, -33.5];
  const towerGeo = buildSharpLoftGeometry(towerZ, (z) => {
    const yBot = 9.5;
    const yTop = 34.0;
    const w = lerp(4.6, 5.2, smoothstep(-19, -28, z)) * lerp(1.0, 0.88, smoothstep(-28, -33.5, z));
    return [
      [0, yTop], [w, yTop - 0.4], [w + 0.9, 20.0], [w + 1.8, yBot],
      [-(w + 1.8), yBot], [-(w + 0.9), 20.0], [-w, yTop - 0.4]
    ];
  }, true);
  addMesh(main, towerGeo, MAT.hullMain, 0, 0, 0);

  const cmdZ = [-18.2, -23.0, -31.5];
  const cmdGeo = buildSharpLoftGeometry(cmdZ, (z) => {
    const yBot = 26.0;
    const yTop = 35.6;
    const w = lerp(5.2, 5.6, smoothstep(-18.2, -23, z));
    return [
      [0, yTop], [w, yTop - 0.4], [w + 0.4, yBot],
      [-(w + 0.4), yBot], [-w, yTop - 0.4]
    ];
  }, true);
  addMesh(main, cmdGeo, MAT.hullMain, 0, 0, 0);

  // 窓の庇・濃紺窓スリット・ピラー構造（設定画の2段黒スリット窓！）
  addMesh(main, new THREE.BoxGeometry(9.8, 0.8, 2.5), MAT.hullDark, 0, 34.0, -18.4);
  [32.6, 30.2].forEach(wy => {
    addMesh(main, new THREE.BoxGeometry(8.8, 1.1, 0.5), MAT.windowGlass, 0, wy, -18.1, 0, 0, 0, false);
    for (let px = -3.6; px <= 3.6; px += 1.8) {
      addMesh(main, new THREE.BoxGeometry(0.42, 1.3, 0.72), MAT.hullDark, px, wy, -18.02, 0, 0, 0, false);
    }
  });

  [-1, 1].forEach(side => {
    const buttress = createChamferedBoxGeo(2.2, 13.5, 4.5, 0.4);
    addMesh(main, buttress, MAT.hullMain, side * 6.0, 16.8, -28.0, 0.35, 0, -side * 0.14);
    addMesh(main, createChamferedBoxGeo(3.6, 3.2, 7.5, 0.6), MAT.hullMain, side * 6.4, 14.0, -21.5);
    addMesh(main, new THREE.BoxGeometry(0.5, 0.95, 4.2), MAT.windowGlass, side * 5.65, 32.6, -22.5, 0, 0, 0, false);
    addMesh(main, new THREE.CylinderGeometry(0.95, 0.95, 0.45, 12), MAT.steel, side * 5.8, 22.0, -25.0, 0, 0, Math.PI / 2);

    // 艦橋後部のイエローフィン
    const fin = createLouveredFin(7.4, 2.8, 1.5);
    fin.position.set(side * 5.2, 28.0, -31.8);
    fin.rotation.x = -0.14;
    main.add(fin);
  });

  [-1.8, 0, 1.8].forEach(px => {
    addMesh(main, new THREE.CylinderGeometry(0.38, 0.44, 14.0, 10), MAT.steel, px, 21.0, -33.6);
  });
  addMesh(main, new THREE.BoxGeometry(4.4, 0.85, 0.4), MAT.windowGlass, 0, 31.2, -31.7, 0, 0, 0, false);

  // 頂上レドーム×2・マスト・アンテナ（設定画通りの配置）
  addMesh(main, createChamferedBoxGeo(8.8, 1.2, 9.5, 0.6), MAT.hullDark, 0, 35.8, -24.5);
  [-1.8, 1.8].forEach(dx => {
    addMesh(main, new THREE.SphereGeometry(1.15, 14, 12), MAT.hullLight, dx, 37.8, -23.5);
    addMesh(main, new THREE.CylinderGeometry(0.22, 0.3, 1.6, 8), MAT.steel, dx, 36.6, -23.5);
  });
  [-3.8, 3.8].forEach(ax => {
    addMesh(main, new THREE.BoxGeometry(1.0, 1.6, 1.6), MAT.hullDark, ax, 36.3, -27.5);
    addMesh(main, new THREE.CylinderGeometry(0.14, 0.3, 6.2, 8), MAT.gunmetal, ax, 39.2, -27.5);
  });
  const radar = new THREE.Group();
  radar.position.set(0, 38.0, -25.8);
  addMesh(radar, new THREE.CylinderGeometry(0.28, 0.38, 2.0, 8), MAT.steel, 0, -0.9, 0);
  addMesh(radar, new THREE.BoxGeometry(4.8, 0.65, 0.4), MAT.steel, 0, 0.2, 0);
  main.add(radar);
  radarRefs.push(radar);

  bridges.add(main);

  // 左右サブブリッジ（連邦紫紺＋濃紺窓＋イエロー上下フィン）
  [-1, 1].forEach(side => {
    const sub = new THREE.Group();
    const hp = evaluateHullProfile(-40.0);
    const hullSideX = hp[5][0];

    sub.position.set(side * (hullSideX + 4.5), 0.2, -42.0);
    addMesh(sub, createChamferedBoxGeo(8.0, 9.0, 18.5, 1.4), MAT.hullDark, -side * 3.5, 0, 0);
    addMesh(sub, createChamferedBoxGeo(8.5, 7.6, 15.5, 1.3), MAT.hullMain, 0, 0, 0);
    addMesh(sub, createChamferedBoxGeo(6.4, 4.8, 4.4, 0.8), MAT.hullMain, 0, 0, 7.8);

    addMesh(sub, new THREE.BoxGeometry(4.4, 1.15, 0.5), MAT.windowGlass, 0, 0.3, 10.0, 0, 0, 0, false);
    addMesh(sub, new THREE.BoxGeometry(0.5, 1.15, 7.2), MAT.windowGlass, side * 4.26, 0.3, 1.8, 0, 0, 0, false);
    addMesh(sub, new THREE.BoxGeometry(1.0, 0.5, 8.0), MAT.hullDark, side * 4.35, 1.05, 1.8);
    for (let pz = -0.5; pz <= 4.5; pz += 2.5) {
      addMesh(sub, new THREE.BoxGeometry(0.65, 1.4, 0.4), MAT.hullDark, side * 4.3, 0.3, pz, 0, 0, 0, false);
    }

    const sFinTop = createLouveredFin(8.8, 3.0, 1.8);
    sFinTop.position.set(side * 4.6, 1.5, 0.8);
    sFinTop.rotation.x = -0.06;
    sub.add(sFinTop);

    const sFinBot = createLouveredFin(8.8, 3.0, 1.8);
    sFinBot.position.set(side * 4.6, -1.5, 0.8);
    sFinBot.rotation.x = Math.PI + 0.06;
    sub.add(sFinBot);

    addMesh(sub, new THREE.CylinderGeometry(1.9, 2.4, 1.8, 12), MAT.hullDark, side * 4.4, 0, -0.5, 0, 0, Math.PI / 2);

    bridges.add(sub);
  });

  return bridges;
}

// ----------------------------------------------------------------------------
// C. 武装群（連邦紫紺ハウジング＋ガンメタル基部/砲身＋濃紺スリット）
// ----------------------------------------------------------------------------
function createDeckTurret() {
  const root = new THREE.Group();
  const yawGroup = new THREE.Group();
  root.add(yawGroup);

  addMesh(yawGroup, new THREE.CylinderGeometry(3.1, 3.5, 1.1, 16), MAT.hullDark, 0, 0.25, 0);
  addMesh(yawGroup, createChamferedBoxGeo(4.6, 3.1, 6.0, 0.9), MAT.hullMain, 0, 2.1, -0.3);
  addMesh(yawGroup, new THREE.BoxGeometry(3.6, 1.9, 1.5), MAT.hullDark, 0, 2.0, -3.4);
  addMesh(yawGroup, new THREE.BoxGeometry(5.1, 1.5, 2.0), MAT.hullDark, 0, 2.1, -0.2);
  addMesh(yawGroup, new THREE.BoxGeometry(1.5, 2.4, 1.2), MAT.darkRecess, 0, 2.1, 2.3, 0, 0, 0, false);

  const pitchGroup = new THREE.Group();
  pitchGroup.position.set(0, 2.1, 1.7);
  yawGroup.add(pitchGroup);

  addMesh(pitchGroup, new THREE.SphereGeometry(1.0, 12, 12), MAT.gunmetal, 0, 0, 0.2);
  addMesh(pitchGroup, new THREE.CylinderGeometry(0.6, 0.75, 3.2, 12), MAT.gunmetal, 0, 0, 2.1, Math.PI / 2, 0, 0);
  addMesh(pitchGroup, new THREE.CylinderGeometry(0.5, 0.5, 1.4, 12), MAT.steel, 0, 0, 4.0, Math.PI / 2, 0, 0);
  addMesh(pitchGroup, new THREE.CylinderGeometry(0.36, 0.44, 7.6, 12), MAT.hullLight, 0, 0, 8.0, Math.PI / 2, 0, 0);
  addMesh(pitchGroup, new THREE.CylinderGeometry(0.5, 0.44, 0.9, 12), MAT.gunmetal, 0, 0, 11.7, Math.PI / 2, 0, 0);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0, 12.3);
  pitchGroup.add(muzzle);

  turretRefs.push({ root, yawGroup, pitchGroup, muzzle, isCasemate: false, yawLimit: Math.PI * 0.75, phase: Math.random() * Math.PI * 2 });
  return root;
}

function createCasemateTurret(sideSign) {
  const root = new THREE.Group();
  addMesh(root, createChamferedBoxGeo(5.6, 5.2, 8.0, 0.9), MAT.hullMain, 0, 0, 0);
  addMesh(root, new THREE.BoxGeometry(2.6, 3.5, 2.4), MAT.darkRecess, sideSign * 0.5, 0, 3.1, 0, 0, 0, false);
  addMesh(root, new THREE.BoxGeometry(0.55, 4.2, 2.2), MAT.hullDark, sideSign * 2.8, 0, -2.0);

  const yawGroup = new THREE.Group();
  yawGroup.position.set(sideSign * 0.4, 0, 2.2);
  root.add(yawGroup);
  addMesh(yawGroup, new THREE.SphereGeometry(1.4, 14, 12), MAT.gunmetal, 0, 0, 0);

  const pitchGroup = new THREE.Group();
  yawGroup.add(pitchGroup);
  addMesh(pitchGroup, new THREE.CylinderGeometry(0.55, 0.72, 2.8, 12), MAT.gunmetal, 0, 0, 1.8, Math.PI / 2, 0, 0);
  addMesh(pitchGroup, new THREE.CylinderGeometry(0.35, 0.45, 7.2, 12), MAT.hullLight, 0, 0, 6.2, Math.PI / 2, 0, 0);
  addMesh(pitchGroup, new THREE.CylinderGeometry(0.46, 0.42, 0.8, 12), MAT.gunmetal, 0, 0, 9.6, Math.PI / 2, 0, 0);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0, 10.2);
  pitchGroup.add(muzzle);

  turretRefs.push({ root, yawGroup, pitchGroup, muzzle, isCasemate: true, yawLimit: 0.48, phase: Math.random() * Math.PI * 2 });
  return root;
}

function createBallTwinGun() {
  const root = new THREE.Group();
  const yawGroup = new THREE.Group();
  root.add(yawGroup);

  addMesh(yawGroup, new THREE.SphereGeometry(2.1, 16, 14), MAT.hullMain, 0, 0, 0);
  addMesh(yawGroup, new THREE.CylinderGeometry(2.18, 2.18, 0.45, 16), MAT.hullDark, 0, 0, 0);

  const pitchGroup = new THREE.Group();
  pitchGroup.position.set(0, 0.35, 1.0);
  yawGroup.add(pitchGroup);

  addMesh(pitchGroup, new THREE.CylinderGeometry(0.82, 0.82, 1.8, 10), MAT.gunmetal, 0, 0, 0.2, 0, 0, Math.PI / 2);
  [-0.55, 0.55].forEach(bx => {
    addMesh(pitchGroup, new THREE.CylinderGeometry(0.2, 0.25, 4.4, 8), MAT.gunmetal, bx, 0, 2.0, Math.PI / 2, 0, 0);
  });

  machineGunRefs.push({ yawGroup, pitchGroup, phase: Math.random() * Math.PI * 2 });
  return root;
}

function createMultiMissilePod() {
  const group = new THREE.Group();
  addMesh(group, createChamferedBoxGeo(5.0, 4.4, 6.4, 0.5), MAT.hullMain, 0, 0, 0);
  for (let py = -1.2; py <= 1.2; py += 1.2) {
    for (let px = -1.2; px <= 1.2; px += 1.2) {
      addMesh(group, new THREE.BoxGeometry(0.82, 0.82, 0.6), MAT.darkRecess, px, py, 3.05, 0, 0, 0, false);
    }
  }
  return group;
}

function buildWeapons() {
  const weapons = new THREE.Group();

  const p1 = evaluateHullProfile(40.5);
  const t1 = createDeckTurret();
  t1.position.set(0, p1[0][1] - 0.1, 40.5);
  weapons.add(t1);

  const t4 = createDeckTurret();
  t4.position.set(0, 12.2, -62.0);
  t4.rotation.y = Math.PI;
  weapons.add(t4);

  [-1, 1].forEach(side => {
    const pf = evaluateHullProfile(22.0);
    const tf = createCasemateTurret(side);
    tf.position.set(side * (pf[5][0] + 0.4), -1.0, 22.0);
    weapons.add(tf);

    const pb = evaluateHullProfile(-65.0);
    const tb = createCasemateTurret(side);
    tb.position.set(side * (pb[5][0] + 0.6), -0.5, -65.0);
    tb.rotation.y = Math.PI;
    weapons.add(tb);

    const pm = evaluateHullProfile(7.5);
    const mp = createMultiMissilePod();
    mp.position.set(side * (pm[5][0] + 0.35), -1.4, 7.5);
    weapons.add(mp);
  });

  const armBase = new THREE.Group();
  armBase.position.set(0, 12.4, 13.0);
  addMesh(armBase, new THREE.CylinderGeometry(2.7, 3.4, 1.8, 14), MAT.hullDark, 0, 0.3, 0);
  [-1, 1].forEach(side => {
    addMesh(armBase, createChamferedBoxGeo(13.5, 1.25, 2.2, 0.35), MAT.hullMain, side * 6.8, 0.7, 0.2, 0, -side * 0.08, side * 0.06);
    const ballGun = createBallTwinGun();
    ballGun.position.set(side * 13.6, 1.3, 0.8);
    armBase.add(ballGun);
  });
  weapons.add(armBase);

  [-1, 1].forEach(side => {
    const bg = createBallTwinGun();
    bg.scale.set(0.68, 0.68, 0.68);
    bg.position.set(side * 6.4, 16.0, -21.5);
    weapons.add(bg);

    const hp = evaluateHullProfile(-40.0);
    const sg = createBallTwinGun();
    sg.scale.set(0.74, 0.74, 0.74);
    sg.position.set(side * (hp[5][0] + 4.5), 4.4, -41.0);
    weapons.add(sg);
  });

  return weapons;
}

// ----------------------------------------------------------------------------
// D. 艦底部：完全収納型 突入カプセル（黒プレートなし）＆臙脂大型放熱板
// ----------------------------------------------------------------------------
function evalCapsuleWingWidth(z) {
  const u = Math.max(0, Math.min(1, (11.0 - z) / 21.0));
  return 0.16 + 4.04 * Math.pow(u, 0.72);
}

function buildAtmosphericCapsule() {
  const cap = new THREE.Group();

  const capZ = [];
  for (let i = 0; i <= 24; i++) {
    capZ.push(11.0 - (i / 24) * 21.0);
  }

  const bodyGeo = buildSmoothLoftGeometry(capZ, (z) => {
    const wWing = evalCapsuleWingWidth(z);
    const humpIn = smoothstep(8.2, 3.6, z);
    const humpOut = 1.0 - smoothstep(-1.0, -5.2, z);
    const humpFactor = humpIn * humpOut;

    const pts = [];
    const halfSegs = 12;
    for (let j = 0; j <= halfSegs; j++) {
      const t = j / halfSegs;
      const x = t * wWing;
      const baseTop = (1 - t * t) * lerp(0.14, 0.68, smoothstep(11.0, 2.0, z)) - 0.1;
      const cabinMask = t < 0.48 ? Math.pow(Math.cos((t / 0.48) * Math.PI * 0.5), 1.6) : 0;
      const cabinH = humpFactor * cabinMask * 1.38;
      const spineMask = t < 0.22 ? Math.pow(Math.cos((t / 0.22) * Math.PI * 0.5), 1.5) : 0;
      const spineH = smoothstep(3.0, -9.0, z) * spineMask * 0.5;
      pts.push([x, baseTop + cabinH + spineH]);
    }
    for (let j = halfSegs - 1; j >= 0; j--) {
      const t = j / halfSegs;
      const x = t * wWing;
      const yBot = lerp(-0.18, -0.82, smoothstep(11.0, 3.0, z)) + t * t * 0.52;
      pts.push([x, yBot]);
    }
    for (let j = 1; j <= halfSegs; j++) {
      const t = j / halfSegs;
      const x = -t * wWing;
      const yBot = lerp(-0.18, -0.82, smoothstep(11.0, 3.0, z)) + t * t * 0.52;
      pts.push([x, yBot]);
    }
    for (let j = halfSegs - 1; j >= 1; j--) {
      const t = j / halfSegs;
      const x = -t * wWing;
      const baseTop = (1 - t * t) * lerp(0.14, 0.68, smoothstep(11.0, 2.0, z)) - 0.1;
      const cabinMask = t < 0.48 ? Math.pow(Math.cos((t / 0.48) * Math.PI * 0.5), 1.6) : 0;
      const cabinH = humpFactor * cabinMask * 1.38;
      const spineMask = t < 0.22 ? Math.pow(Math.cos((t / 0.22) * Math.PI * 0.5), 1.5) : 0;
      const spineH = smoothstep(3.0, -9.0, z) * spineMask * 0.5;
      pts.push([x, baseTop + cabinH + spineH]);
    }
    return pts;
  });
  addMesh(cap, bodyGeo, MAT.capsuleBody, 0, 0, 0);

  const winGroup = new THREE.Group();
  winGroup.position.set(0, 1.3, 5.4);
  winGroup.rotation.x = -0.34;
  addMesh(winGroup, new THREE.BoxGeometry(0.88, 0.44, 0.55), MAT.capsuleWindow, 0, 0, 0.08, 0, 0, 0, false);
  [-0.54, 0.54].forEach(wx => {
    addMesh(winGroup, new THREE.BoxGeometry(0.46, 0.4, 0.5), MAT.capsuleWindow, wx, -0.05, -0.04, 0, Math.sign(wx) * -0.38, 0, false);
  });
  addMesh(winGroup, new THREE.BoxGeometry(0.15, 0.48, 0.6), MAT.capsuleBody, 0, 0, 0.1, 0, 0, 0, false);
  cap.add(winGroup);

  [-1, 1].forEach(side => {
    addMesh(cap, new THREE.BoxGeometry(0.25, 0.38, 0.6), MAT.capsuleWindow, side * 1.35, 0.92, 1.3, 0, 0, 0, false);
    addMesh(cap, new THREE.BoxGeometry(0.12, 0.12, 11.4), MAT.capsuleSeam, side * 1.55, 0.5, -3.5, 0, side * 0.04, 0, false);
  });

  const cFinShape = new THREE.Shape();
  cFinShape.moveTo(-2.2, 0.4);
  cFinShape.lineTo(-9.8, 0.4);
  cFinShape.lineTo(-9.8, 3.05);
  cFinShape.quadraticCurveTo(-9.6, 3.25, -9.1, 3.25);
  cFinShape.lineTo(-8.1, 3.15);
  cFinShape.closePath();
  const cFinGeo = new THREE.ExtrudeGeometry(cFinShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.07,
    bevelSegments: 2
  });
  cFinGeo.translate(0, 0, -0.17);
  cFinGeo.rotateY(-Math.PI / 2);
  addMesh(cap, cFinGeo, MAT.capsuleBody, 0, 0, 0);
  addMesh(cap, new THREE.BoxGeometry(0.42, 2.2, 0.1), MAT.capsuleSeam, 0, 1.9, -8.8, 0, 0, 0, false);

  const wFinShape = new THREE.Shape();
  wFinShape.moveTo(-3.8, -0.35);
  wFinShape.lineTo(-9.8, -0.35);
  wFinShape.lineTo(-9.8, 1.88);
  wFinShape.quadraticCurveTo(-9.6, 2.05, -9.2, 2.05);
  wFinShape.lineTo(-8.2, 1.95);
  wFinShape.closePath();
  const wFinGeo = new THREE.ExtrudeGeometry(wFinShape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.07,
    bevelSegments: 2
  });
  wFinGeo.translate(0, 0, -0.15);
  wFinGeo.rotateY(-Math.PI / 2);

  [-1, 1].forEach(side => {
    addMesh(cap, wFinGeo, MAT.capsuleBody, side * 3.92, 0, 0, 0, 0, -side * 0.04);
  });

  [-0.9, 0.9].forEach(nx => {
    addMesh(cap, new THREE.CylinderGeometry(0.32, 0.4, 0.65, 12), MAT.capsuleSeam, nx, -0.15, -9.8, Math.PI / 2, 0, 0);
  });

  return cap;
}

function buildBottomSystems() {
  const bottom = new THREE.Group();

  // 1. 臙脂・クリムゾンレッド大型放熱板 × 2枚（設定画通りの赤放熱板＋暗赤リブ）
  const finZ = [];
  for (let z = 16; z >= -74; z -= 3) finZ.push(z);
  finZ.push(-75);

  function buildWingRadiator(side) {
    return buildSharpLoftGeometry(finZ, (z) => {
      const hp = evaluateHullProfile(z);
      const rootY = hp[10][1] + 1.4;
      const rootX = side * (hp[10][0] * 0.72);

      const u = (16 - z) / (16 - (-75));
      const span = 0.8 + 14.5 * Math.sin(Math.pow(u, 0.78) * Math.PI);
      const tipX = rootX + side * (span * 0.65);
      const tipY = rootY - span * 0.92;

      const rootThick = 1.05;
      const tipThick = 0.22;

      if (side > 0) {
        return [
          [rootX + rootThick, rootY],
          [tipX + tipThick,  tipY],
          [tipX - tipThick,  tipY],
          [rootX - rootThick, rootY]
        ];
      } else {
        return [
          [rootX + rootThick, rootY],
          [rootX - rootThick, rootY],
          [tipX - tipThick,  tipY],
          [tipX + tipThick,  tipY]
        ];
      }
    }, true);
  }

  addMesh(bottom, buildWingRadiator(1), MAT.crimsonFin, 0, 0, 0);
  addMesh(bottom, buildWingRadiator(-1), MAT.crimsonFin, 0, 0, 0);

  [-1, 1].forEach(side => {
    for (let i = 2; i <= 22; i++) {
      const u = i / 24;
      const z = 16 - u * 91;
      const hp = evaluateHullProfile(z);
      const rootY = hp[10][1] + 0.4;
      const rootX = side * (hp[10][0] * 0.72);
      const span = 0.8 + 14.5 * Math.sin(Math.pow(u, 0.78) * Math.PI);
      if (span < 3.0) continue;

      const ribLen = span - 1.2;
      const midX = rootX + side * (ribLen * 0.5 * 0.58);
      const midY = rootY - ribLen * 0.5 * 0.82;
      const tilt = side * Math.atan2(0.65, 0.92);

      addMesh(bottom, new THREE.BoxGeometry(1.15, ribLen, 0.48), MAT.crimsonDark, midX, midY, z, 0, 0, tilt, false);
    }
  });

  // 船底中央フレーム・冷却配管（連邦紫紺・スチール）
  addMesh(bottom, createChamferedBoxGeo(5.8, 1.8, 92.0, 0.8), MAT.hullDark, 0, -9.2, -26.0);
  [-2.0, 2.0].forEach(px => {
    addMesh(bottom, new THREE.CylinderGeometry(0.38, 0.38, 84, 10), MAT.steel, px, -10.2, -26.0, Math.PI / 2, 0, 0);
  });

  // 2. 凹み格納スペース内部のドッキング機構（船底天井内部に収まるため黒い飛び出しプレート一切なし）
  const bayInterior = new THREE.Group();
  bayInterior.position.set(0, -4.1, 38.0);
  addMesh(bayInterior, new THREE.CylinderGeometry(1.8, 2.0, 0.8, 14), MAT.steel, 0, 0, 1.5);
  [[-2.5, 4.0], [2.5, 4.0], [-2.8, -5.0], [2.8, -5.0]].forEach(([cx, cz]) => {
    addMesh(bayInterior, new THREE.BoxGeometry(0.65, 1.2, 1.2), MAT.steel, cx, -0.4, cz);
  });
  bottom.add(bayInterior);

  // 3. 大気圏突入カプセル（格納位置 Y = -7.85, Z = +38.0 で船体内に完全に納まる）
  capsuleGroup = buildAtmosphericCapsule();
  capsuleGroup.position.set(0, -7.85, 38.0);
  bottom.add(capsuleGroup);

  return bottom;
}

// ----------------------------------------------------------------------------
// E. 艦尾エンジン（設定画の臙脂カウル＆十字フィン＋32枚ガンメタルタービン）
// ----------------------------------------------------------------------------
function buildPropulsion() {
  const prop = new THREE.Group();
  prop.position.set(0, -0.4, -92.5);

  const shroudPts = [
    new THREE.Vector2(8.6, 0.0),
    new THREE.Vector2(8.8, 2.2),
    new THREE.Vector2(7.6, 7.8),
    new THREE.Vector2(6.5, 7.8),
    new THREE.Vector2(6.7, 0.8)
  ];
  const shroudGeo = new THREE.LatheGeometry(shroudPts, 32);
  shroudGeo.rotateX(-Math.PI / 2);
  addMesh(prop, shroudGeo, MAT.crimsonFin, 0, 0, 0);

  const finShape = new THREE.Shape();
  finShape.moveTo(0, 6.4);
  finShape.lineTo(-1.0, 10.2);
  finShape.lineTo(-8.2, 9.0);
  finShape.lineTo(-8.2, 6.6);
  finShape.closePath();
  const fGeo = new THREE.ExtrudeGeometry(finShape, { depth: 1.25, bevelEnabled: false });
  fGeo.translate(0, 0, -0.625);
  fGeo.rotateY(-Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const fin = addMesh(prop, fGeo, MAT.crimsonFin, 0, 0, 0);
    fin.rotation.z = (i * Math.PI) / 2;
  }

  const innerPts = [
    new THREE.Vector2(6.6, 0.6),
    new THREE.Vector2(6.6, 7.4),
    new THREE.Vector2(5.9, 7.4),
    new THREE.Vector2(5.9, 0.6)
  ];
  const innerGeo = new THREE.LatheGeometry(innerPts, 28);
  innerGeo.rotateX(-Math.PI / 2);
  addMesh(prop, innerGeo, MAT.gunmetal, 0, 0, 0);

  for (let i = 0; i < 32; i++) {
    const ang = (i / 32) * Math.PI * 2;
    addMesh(prop, new THREE.BoxGeometry(0.18, 1.8, 5.2), MAT.steel, Math.cos(ang) * 5.0, Math.sin(ang) * 5.0, -4.4, 0, 0.25, ang + Math.PI / 2, false);
  }

  addMesh(prop, new THREE.CylinderGeometry(4.4, 4.4, 1.4, 24), MAT.engineGlow, 0, 0, -3.6, Math.PI / 2, 0, 0, false);
  addMesh(prop, new THREE.ConeGeometry(2.6, 5.0, 20), MAT.gunmetal, 0, 0, -5.2, -Math.PI / 2, 0, 0);
  addMesh(prop, new THREE.TorusGeometry(3.2, 0.3, 10, 24), MAT.engineGlow, 0, 0, -5.6, 0, 0, 0, false);

  const mainPlumeGeo = new THREE.ConeGeometry(5.6, 44, 24, 1, true);
  mainPlumeGeo.rotateX(-Math.PI / 2);
  mainPlumeGeo.translate(0, 0, -22);
  const mainPlume = new THREE.Mesh(mainPlumeGeo, MAT.plume);
  mainPlume.position.set(0, 0, -7.5);
  prop.add(mainPlume);
  plumeRefs.push(mainPlume);

  return prop;
}
salamisGroup.add(buildMainHull());
salamisGroup.add(buildBridges());
salamisGroup.add(buildWeapons());
salamisGroup.add(buildBottomSystems());
salamisGroup.add(buildPropulsion());
return { root: salamisGroup, turretRefs, plumeRefs, machineGunRefs, MAT };
}

// 静止している部品を材質ごとにまとめて描画負荷を下げる
function mergeStatic(root, skip) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), buckets = new Map(), used = [];
  (function walk(o) {
    if (skip.has(o)) return;
    if (o.isMesh) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!buckets.has(o.material)) buckets.set(o.material, []);
      buckets.get(o.material).push(g); used.push(o);
    }
    o.children.forEach(walk);
  })(root);
  used.forEach(o => o.parent && o.parent.remove(o));
  const out = [];
  buckets.forEach((list, mat) => {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const arr = new Float32Array(list.reduce((n, x) => n + x.attributes.position.count * size, 0));
      let off = 0;
      for (const x of list) { if (x.attributes[name]) arr.set(x.attributes[name].array, off); off += x.attributes.position.count * size; }
      g.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    const m = new THREE.Mesh(g, mat); root.add(m); out.push(m);
  });
  return out;
}

const addMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

function makeTurret(yaw, pitch, muzzles, limit, eMin, eMax, name) {
  return { yaw, pitch, muzzles, limit, eMin, eMax, name, a: 0, e: 0, cool: 0, blocked: false, bearing: true };
}

let musaiGltfPromise = null;
async function createShipVisualAsync(type) {
  const S = SHIPS[type];
  const group = new THREE.Group(), flip = new THREE.Group(), model = new THREE.Group();
  flip.rotation.y = Math.PI; model.scale.setScalar(S.scale); // モデルは+Z向き、ゲームは-Z向き
  group.add(flip); flip.add(model);
  const visual = { unitType: type, group, model, turrets: [], hull: [], jets: [], aa: [] };

  if (type === 'salamis') {
    const s = buildSalamisModel();
    model.add(s.root);
    const skip = new Set();
    s.turretRefs.forEach(t => skip.add(t.root.children.includes(t.yawGroup) ? t.yawGroup : t.root));
    s.plumeRefs.forEach(p => skip.add(p));
    s.machineGunRefs.forEach(g => skip.add(g.yawGroup));
    visual.hull = mergeStatic(s.root, skip);
    s.root.updateMatrixWorld(true);
    const pos = t => s.root.worldToLocal(t.muzzle.getWorldPosition(new THREE.Vector3()));
    const list = s.turretRefs.map(t => ({ t, p: s.root.worldToLocal(t.root.getWorldPosition(new THREE.Vector3())) }));
    list.sort((a, b) => (b.p.z - a.p.z > 1 ? 1 : (a.p.z - b.p.z > 1 ? -1 : a.p.x - b.p.x)));
    visual.turrets = list.map(({ t, p }) => {
      const name = (p.z > 0 ? '前部' : '後部') + (t.isCasemate ? (p.x > 0 ? '左舷' : '右舷') : '甲板');
      return makeTurret(t.yawGroup, t.pitchGroup, [t.muzzle], t.isCasemate ? 0.62 : 2.36, t.isCasemate ? -0.45 : -0.14, t.isCasemate ? 0.6 : 1.1, name);
    });
    s.plumeRefs.forEach(p => visual.jets.push({ mesh: p, main: true }));
    visual.aa = s.machineGunRefs.map(g => {
      const side = s.root.worldToLocal(g.yawGroup.getWorldPosition(new THREE.Vector3())).x > 0 ? 1 : -1;
      const muzzles = [-0.55, 0.55].map(x => { const m = new THREE.Object3D(); m.position.set(x, 0, 4.4); g.pitchGroup.add(m); return m; });
      const center = side * Math.PI / 2;
      g.yawGroup.rotation.y = center;
      return { yaw: g.yawGroup, pitch: g.pitchGroup, muzzles, center, a: center, e: 0, target: null, think: Math.random() * 0.3,
               left: AA.burst, wait: Math.random(), next: 0, err: new THREE.Vector3() };
    });
  } else {
    if (!musaiGltfPromise) musaiGltfPromise = new GLTFLoader().parseAsync(b64ToUint8(window.MUSAI_B64).buffer, '');
    const gltf = await musaiGltfPromise;
    let src; gltf.scene.traverse(o => { if (o.isMesh) src = o; });
    const geo = src.geometry, mat = src.material.clone();
    mat.metalness = 0.25; mat.side = THREE.DoubleSide;
    const idx = geo.index.array, used = new Set();
    const subset = tris => {
      const out = [];
      for (const t of tris) out.push(idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]);
      const g = new THREE.BufferGeometry();
      for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]);
      g.setIndex(out); return g;
    };
    window.MUSAI_PARTS.forEach((p, i) => {
      p.base.forEach(t => used.add(t)); p.guns.forEach(g => g.tris.forEach(t => used.add(t)));
      const yaw = new THREE.Group(); yaw.position.set(0, p.y, p.z); model.add(yaw);
      const base = new THREE.Mesh(subset(p.base), mat); base.position.set(0, -p.y, -p.z); yaw.add(base);
      const pitch = new THREE.Group(); pitch.position.set(0, 0, p.trunnion - p.z); yaw.add(pitch);
      const muzzles = p.guns.map(g => {
        const m = new THREE.Mesh(subset(g.tris), mat); m.position.set(0, -p.y, -p.trunnion); pitch.add(m);
        const mz = new THREE.Object3D(); mz.position.set(g.x, 0, p.muzzle - p.trunnion); pitch.add(mz); return mz;
      });
      visual.turrets.push(makeTurret(yaw, pitch, muzzles, 2.62, -0.035, 0.8, (i + 1) + '番砲'));
    });
    const rest = [];
    for (let t = 0; t < idx.length / 3; t++) if (!used.has(t)) rest.push(t);
    const hull = new THREE.Mesh(subset(rest), mat); model.add(hull); visual.hull = [hull];
    // バーニアはエンジン後部のノズルだけ
    const cone = new THREE.ConeGeometry(1, 1, 14, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2);
    const outer = addMat(0x3f7dff, 0.45), inner = addMat(0xcfeeff, 0.9);
    for (const side of [-1, 1]) for (const [x, y, r] of [[0.353, -0.291, 0.042], [0.492, -0.271, 0.062], [0.655, -0.271, 0.062], [0.794, -0.291, 0.042]]) {
      const g = new THREE.Group(); g.position.set(side * x, y, -1.205); g.scale.set(1, 1, 1);
      const o = new THREE.Mesh(cone, outer), i = new THREE.Mesh(cone, inner); o.scale.set(r, r, 0.15); i.scale.set(r * 0.6, r * 0.6, 0.08); g.add(o, i); model.add(g);
      visual.jets.push({ mesh: g, o, i, r, side });
    }
  }
  return visual;
}

function updateShipJets(u, dt) {
  const moving = Math.min(1, Math.abs(u.throttle || 0) + Math.abs(u.liftInput || 0));
  u.jetPower = (u.jetPower || 0) + (moving - (u.jetPower || 0)) * Math.min(1, dt * 4);
  for (const j of u.visual.jets) {
    const f = 0.88 + Math.random() * 0.24;
    if (j.main) { j.mesh.scale.set(0.8 + 0.3 * u.jetPower, 0.8 + 0.3 * u.jetPower, (0.15 + 0.75 * u.jetPower) * f); continue; }
    const steer = u.turnRate * j.side < -0.05 ? 0.5 : 0; // 旋回時は外側のエンジンを強く
    const p = Math.max(0.12, u.jetPower, steer);
    j.o.scale.set(j.r * (0.8 + 0.5 * p), j.r * (0.8 + 0.5 * p), (0.06 + 0.75 * p) * f);
    j.i.scale.set(j.r * 0.6, j.r * 0.6, j.o.scale.z * 0.5);
  }
}

// ---- 当たり判定 ----
function getShipHitboxes(u) {
  const S = SHIPS[u.unitType], m = u.visual.model;
  m.updateWorldMatrix(true, false);
  return S.hit.map(h => ({ key: 'core', c: m.localToWorld(new THREE.Vector3(h[0], h[1], h[2])), r: h[3] * S.scale }));
}
// 艦は中心ではなく船体表面までの距離で扱う
function surfaceDistance(unit, point) {
  if (!isShip(unit)) return unit.pos.distanceTo(point);
  let best = Infinity, near = null;
  for (const h of getShipHitboxes(unit)) { const d = h.c.distanceTo(point) - h.r; if (d < best) { best = d; near = h; } }
  return Math.max(0, best);
}

// ---- 操艦 ----
function steerShip(u, throttle, turnInput, liftInput, dt) {
  const S = SHIPS[u.unitType];
  const approach = (v, t, s) => v + THREE.MathUtils.clamp(t - v, -s, s);
  u.throttle = throttle; u.liftInput = liftInput;
  u.shipSpeed = approach(u.shipSpeed, throttle > 0 ? S.speed * throttle : S.reverse * throttle, S.accel * dt);
  u.turnRate = approach(u.turnRate, S.turn * turnInput, S.turnAccel * dt);
  u.liftSpeed = approach(u.liftSpeed, S.lift * liftInput, S.accel * dt);
  u.yaw += u.turnRate * dt;
  u.pitch = 0;
  u.vel.set(-Math.sin(u.yaw) * u.shipSpeed, u.liftSpeed, -Math.cos(u.yaw) * u.shipSpeed);
  u.thrustIntensity = Math.abs(throttle);
}

// ---- 砲塔・砲撃 ----
const shipRay = { r: null };
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
function aimShipTurrets(u, aimPoint, dt, manual) {
  u.mesh.updateMatrixWorld(true);
  const step = (v, t, s) => v + THREE.MathUtils.clamp(t - v, -s, s);
  // 照準点へ一点集中させず、艦の砲塔群の中心から見た方向へ全砲身を平行に向ける
  const center = new THREE.Vector3();
  for (const t of u.visual.turrets) center.add(t.yaw.getWorldPosition(new THREE.Vector3()));
  center.divideScalar(u.visual.turrets.length);
  for (const t of u.visual.turrets) {
    if (manual) {
      t.a = THREE.MathUtils.clamp(t.a + manual.yaw * dt * 0.8, -t.limit, t.limit);
      t.e = THREE.MathUtils.clamp(t.e + manual.pitch * dt * 0.45, t.eMin, t.eMax);
      t.bearing = true;
    } else {
      const l = t.yaw.parent.worldToLocal(aimPoint.clone()).sub(t.yaw.parent.worldToLocal(center.clone()));
      const want = wrapAngle(Math.atan2(l.x, l.z));
      const wa = THREE.MathUtils.clamp(want, -t.limit, t.limit);
      const we = THREE.MathUtils.clamp(Math.atan2(l.y, Math.hypot(l.x, l.z)), t.eMin, t.eMax);
      t.a = step(t.a, wa, dt * 0.9); t.e = step(t.e, we, dt * 0.6);
      t.bearing = Math.abs(want - wa) < 0.05 && Math.abs(t.a - wa) < 0.12; // 照準の方向へ向き切っていない砲は撃たない
    }
    t.yaw.rotation.y = t.a; t.pitch.rotation.x = -t.e;
    if (t.cool > 0) t.cool -= dt;
  }
}

// want(i) が true の砲塔を発射
function fireShipTurrets(u, want) {
  const S = SHIPS[u.unitType], wp = S.wp;
  u.mesh.updateMatrixWorld(true);
  if (!shipRay.r) shipRay.r = new THREE.Raycaster();
  let fired = 0;
  u.visual.turrets.forEach((t, i) => {
    if (!want(i) || t.cool > 0 || !t.bearing) return;
    const shots = t.muzzles.map(m => {
      const p = m.getWorldPosition(new THREE.Vector3()), d = m.getWorldDirection(new THREE.Vector3());
      return { p, d };
    });
    // 自艦の船体が射線をふさぐ砲は撃たない
    t.blocked = shots.some(s => { shipRay.r.set(s.p, s.d); shipRay.r.far = u.unitType === 'musai' ? 80 : 18; return shipRay.r.intersectObjects(u.visual.hull, false).length > 0; });
    if (t.blocked) return;
    t.cool = wp.fireRate;
    for (const s of shots) {
      s.d.x += (Math.random() - 0.5) * wp.spread; s.d.y += (Math.random() - 0.5) * wp.spread; s.d.z += (Math.random() - 0.5) * wp.spread;
      s.d.normalize();
      const mesh = createProjectileVisual(wp);
      mesh.position.copy(s.p); mesh.lookAt(s.p.clone().add(s.d)); scene.add(mesh);
      projectiles.push({ mesh, pos: mesh.position, vel: s.d.clone().multiplyScalar(wp.speed), owner: u, team: u.team, wp, life: wp.range / wp.speed, smokeTimer: 0 });
      const flash = new THREE.Mesh(SHARED.sphereLow, addMat(wp.color, 0.9));
      flash.position.copy(s.p); flash.scale.setScalar(1.6);
      addParticle(flash, new THREE.Vector3(), 0.18, 6);
      fired++;
    }
  });
  if (fired) playSound(wp.sound, u.isPlayer || u === spectateTarget ? 0 : u.pos.distanceTo(camera.position));
}

function updatePlayerShip(u, dt) {
  const k = c => keys[c] ? 1 : 0;
  steerShip(u, k('KeyW') - k('KeyS'), k('KeyA') - k('KeyD'), k('Space') - ((keys['ShiftLeft'] || keys['ShiftRight'] || keys['KeyC']) ? 1 : 0), dt);
}

function updatePlayerShipFire(u, aimPoint, dt) {
  const k = c => keys[c] ? 1 : 0;
  if (k('KeyQ') || k('KeyE') || k('KeyR') || k('KeyF')) shipManualAim = true;
  if (k('KeyT')) shipManualAim = false;
  u.aimDist = u.pos.distanceTo(aimPoint);
  aimShipTurrets(u, aimPoint, dt, shipManualAim ? { yaw: k('KeyQ') - k('KeyE'), pitch: k('KeyR') - k('KeyF') } : null);
  const salvo = mouseDownLeft || (u.unitType === 'musai' && k('Digit4'));
  fireShipTurrets(u, i => salvo || keys['Digit' + (i + 1)] || keys['Numpad' + (i + 1)]);
}

// ---- 対空機銃（自動） ----
function updateShipAA(u, dt) {
  if (!u.alive || !u.visual.aa.length) return;
  u.mesh.updateMatrixWorld(true);
  if (!shipRay.r) shipRay.r = new THREE.Raycaster();
  const step = (v, t, s) => v + THREE.MathUtils.clamp(t - v, -s, s);
  const wp = { name: '対空機銃', dmg: AA.dmg, speed: AA.speed, range: AA.range * 1.15, splash: 0, color: AA.color, projType: 'aa' };
  for (const g of u.visual.aa) {
    const origin = g.yaw.getWorldPosition(new THREE.Vector3());
    // 射界（旋回と俯仰の範囲）に入っている敵だけを狙える
    const solve = point => {
      const l = g.yaw.parent.worldToLocal(point.clone()).sub(g.yaw.position);
      const off = wrapAngle(Math.atan2(l.x, l.z) - g.center), e = Math.atan2(l.y, Math.hypot(l.x, l.z));
      return { off, e, inArc: Math.abs(off) <= AA.halfArc && e >= AA.eMin && e <= AA.eMax };
    };
    g.think -= dt;
    if (g.think <= 0) {
      g.think = 0.35;
      let best = null, bestD = AA.range;
      for (const o of units) {
        if (!o.alive || o.team === u.team || isShip(o)) continue;
        const d = origin.distanceTo(o.pos);
        if (d < bestD && solve(o.pos).inArc && hasClearLineOfSight(origin, o.pos)) { bestD = d; best = o; }
      }
      g.target = best;
    }
    g.wait -= dt; g.next -= dt;
    const t = g.target && g.target.alive ? g.target : null;
    if (!t) continue;
    const aim = t.pos.clone().addScaledVector(t.vel, origin.distanceTo(t.pos) / AA.speed * AA.lead).add(g.err);
    const s = solve(aim);
    g.a = step(g.a, g.center + THREE.MathUtils.clamp(s.off, -AA.halfArc, AA.halfArc), AA.turn * dt);
    g.e = step(g.e, THREE.MathUtils.clamp(s.e, AA.eMin, AA.eMax), AA.elevate * dt);
    g.yaw.rotation.y = g.a; g.pitch.rotation.x = -g.e;
    const onTarget = s.inArc && Math.abs(wrapAngle(g.center + s.off - g.a)) < 0.12 && Math.abs(s.e - g.e) < 0.12;
    if (!onTarget || g.wait > 0 || g.next > 0) continue;
    g.pitch.updateWorldMatrix(true, true);
    for (const m of g.muzzles) {
      const p = m.getWorldPosition(new THREE.Vector3()), d = m.getWorldDirection(new THREE.Vector3());
      shipRay.r.set(p, d); shipRay.r.far = 18;
      if (shipRay.r.intersectObjects(u.visual.hull, false).length) continue; // 自艦を撃たない
      d.x += (Math.random() - 0.5) * AA.spread * 2; d.y += (Math.random() - 0.5) * AA.spread * 2; d.z += (Math.random() - 0.5) * AA.spread * 2;
      d.normalize();
      const mesh = createProjectileVisual(wp);
      mesh.position.copy(p); mesh.lookAt(p.clone().add(d)); scene.add(mesh);
      projectiles.push({ mesh, pos: mesh.position, vel: d.multiplyScalar(AA.speed), owner: u, team: u.team, wp, life: wp.range / AA.speed, smokeTimer: 0 });
    }
    g.next = AA.interval;
    if (--g.left <= 0) { // 連射を区切るたびに狙いのずれを引き直す
      g.left = AA.burst; g.wait = AA.pause * (0.8 + Math.random() * 0.4);
      g.err.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(AA.error * 2);
    } else if (g.left === AA.burst - 1) playSound('vulcan', u.isPlayer ? 0 : origin.distanceTo(camera.position));
  }
}

// 各主砲の砲身が、照準の距離でどこを通るかを画面に示す
function drawGunMarkers(u, ctx) {
  if (!u.alive) return;
  camera.updateMatrixWorld(true);
  const w = ctx.canvas.width, h = ctx.canvas.height, dist = u.aimDist || 300;
  ctx.save();
  ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.lineWidth = 1.4;
  u.visual.turrets.forEach((t, i) => {
    if (!t.bearing) return;
    const p = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
    t.muzzles.forEach(m => { p.add(m.getWorldPosition(q)); d.add(m.getWorldDirection(q)); });
    p.divideScalar(t.muzzles.length); d.normalize();
    const s = p.addScaledVector(d, dist).project(camera);
    if (s.z > 1) return;
    const x = (s.x * 0.5 + 0.5) * w, y = (-s.y * 0.5 + 0.5) * h;
    ctx.strokeStyle = ctx.fillStyle = t.cool > 0 ? 'rgba(245,185,66,0.75)' : 'rgba(120,235,210,0.95)';
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillText(i + 1, x, y - 8);
  });
  ctx.restore();
}

// ---- CPU操艦 ----
function updateShipAI(u, dt) {
  u.aiTimer -= dt;
  if (u.aiTimer <= 0 || !u.aiTarget || !u.aiTarget.alive) {
    u.aiTimer = 3 + Math.random() * 2;
    let best = null, score = Infinity;
    for (const o of units) {
      if (!o.alive || o.team === u.team) continue;
      const s = u.pos.distanceTo(o.pos) - (isShip(o) ? 110 : 0) + (hasClearLineOfSight(u.pos, o.pos) ? 0 : 90);
      if (s < score) { score = s; best = o; }
    }
    u.aiTarget = best;
    u.aiAimOffset.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 9);
  }
  const t = u.aiTarget;
  if (!t) { steerShip(u, 0, 0, 0, dt); aimShipTurrets(u, u.pos, 0, { yaw: 0, pitch: 0 }); return; }
  const dist = u.pos.distanceTo(t.pos), to = t.pos.clone().sub(u.pos);
  let wantYaw = Math.atan2(-to.x, -to.z);
  let throttle = dist > 300 ? 1 : (dist > 210 ? 0.45 : -0.6);
  // 障害物とマップ端を避ける
  const fwd = new THREE.Vector3(-Math.sin(u.yaw), 0, -Math.cos(u.yaw));
  for (const o of obstacles) {
    const rel = o.pos.clone().sub(u.pos), ahead = rel.dot(fwd);
    if (ahead > 0 && ahead < 110 && rel.addScaledVector(fwd, -ahead).length() < o.radius + 28) { wantYaw = u.yaw + (rel.x * fwd.z - rel.z * fwd.x > 0 ? 1 : -1); break; }
  }
  if (u.pos.length() > MAP_RADIUS - 80) wantYaw = Math.atan2(u.pos.x, u.pos.z);
  const turn = THREE.MathUtils.clamp(wrapAngle(wantYaw - u.yaw) * 2, -1, 1);
  steerShip(u, throttle, turn, THREE.MathUtils.clamp(to.y / 30, -0.7, 0.7), dt);

  const lead = t.pos.clone().addScaledVector(t.vel, dist / SHIPS[u.unitType].wp.speed * 0.7).add(u.aiAimOffset);
  aimShipTurrets(u, lead, dt, null);
  if (dist < SHIPS[u.unitType].wp.range * 0.9 && hasClearLineOfSight(u.pos, t.pos)) fireShipTurrets(u, () => true);
}

// ---- HUD ----
function setShipHudMode(on) {
  document.querySelector('.parts-panel').style.display = on ? 'none' : 'flex';
  for (const id of ['boost-fill', 'melee-fill']) document.getElementById(id).closest('.bar-wrap').style.display = on ? 'none' : 'block';
}
function updateShipHud(u) {
  const S = SHIPS[u.unitType], el = id => document.getElementById(id);
  el('hud-arm-label').innerText = 'TURRET [Q/E R/F T]:';
  el('hud-arm-state').innerText = shipManualAim && u.isPlayer ? 'MANUAL (手動)' : 'TRACKING (照準追尾)';
  el('hud-arm-state').style.color = shipManualAim && u.isPlayer ? '#f5b942' : '#88f5a2';
  el('hud-drum-rot-row').style.display = 'none';
  el('hud-thrust-row').style.display = 'flex';
  el('hud-thrust-text').innerText = `速度 ${Math.round(u.shipSpeed)} / 高度 ${Math.round(u.pos.y)}`;
  const state = t => t.cool > 0 ? ['装填 ' + t.cool.toFixed(1), '#f5b942'] : (!t.bearing ? ['射界外', '#8a9a86'] : (t.blocked ? ['射線不良', '#ff524a'] : ['発射可', '#6ee87a']));
  const ready = u.visual.turrets.filter(t => t.cool <= 0 && t.bearing && !t.blocked).length;
  const box = el('hud-main-box'); box.classList.add('active-wp'); box.style.opacity = '1';
  el('hud-main-tag').innerText = u.unitType === 'musai' ? 'SALVO [LMB / 4]' : 'SALVO [LMB]';
  el('hud-main-name').innerText = S.wp.name;
  el('hud-main-ammo').innerText = `${ready} / ${u.visual.turrets.length} 基`;
  el('hud-main-ammo').style.color = '#eaffdc';
  el('hud-main-reload').innerText = '';
  const sub = el('hud-sub-box'); sub.classList.remove('active-wp'); sub.style.opacity = '1';
  el('hud-sub-tag').innerText = `個別射撃 [1 - ${u.visual.turrets.length}]`;
  el('hud-sub-name').innerText = '砲塔ステータス';
  el('hud-sub-ammo').innerHTML = u.visual.turrets.map((t, i) => { const [s, c] = state(t); return `<div style="font-size:11px;line-height:1.35">[${i + 1}] ${t.name} <span style="color:${c}">${s}</span></div>`; }).join('');
  el('hud-sub-reload').innerText = '';
  el('hud-vulcan-box').classList.add('hidden');
  if (u.visual.aa.length) el('hud-sub-reload').innerText = `対空機銃 ${u.visual.aa.length}基 自動 / 交戦中 ${u.visual.aa.filter(g => g.target && g.target.alive).length}基`;
}
