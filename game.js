// ==========================================
// 1. 定数・武装・状態管理
// ==========================================
const MAP_RADIUS = 520;
const DUST_RANGE = 64;
const DUST_COUNT = 600;

const UNIFIED_BASE_ACCEL = 27.0;
const UNIFIED_BOOST_MULT = 1.88;
const UNIFIED_BOOST_DRAIN = 26.0;
const UNIFIED_BOOST_REGEN = 18.0;
const UNIFIED_DRAG_BASE = 0.17;

const WEAPONS = {
  machinegun: {
    name: "ザク・マシンガン", dmg: 20, fireRate: 0.105, speed: 225, range: 235,
    mag: 50, reload: 1.85, spread: 0.009, splash: 0, barrels: 1,
    color: 0xffd166, projType: 'tracer', sound: 'mg'
  },
  bazooka: {
    name: "ザク・バズーカ", dmg: 145, fireRate: 1.65, speed: 105, range: 255,
    mag: 5, reload: 2.6, spread: 0.002, splash: 12.5, barrels: 1,
    color: 0xff7b47, projType: 'bazooka', sound: 'cannon', smoke: true, backblast: true
  },
  sturm: {
    name: "シュツルム・ファウスト", dmg: 230, fireRate: 0.8, speed: 150, range: 270,
    mag: 2, reload: 0, expendable: true, purgeOnEmpty: false, barrels: 1,
    spread: 0.001, splash: 13.5, color: 0xff5252, projType: 'sturm', sound: 'rocket', smoke: true, backblast: true
  },
  rocketpod: {
    name: "六連装ロケットポッド", dmg: 52, fireRate: 0.16, speed: 128, range: 220,
    mag: 6, reload: 0, expendable: true, purgeOnEmpty: true, barrels: 1,
    spread: 0.028, splash: 8.5, color: 0xffa502, projType: 'rocket', sound: 'rocket', smoke: true
  },
  cannon: {
    name: "180mm低反動キャノン砲", dmg: 145, fireRate: 1.65, speed: 178, range: 300,
    mag: 6, reload: 2.5, spread: 0.0015, splash: 10.5, barrels: 1,
    color: 0xff6b8b, projType: 'cannon', sound: 'cannon', smoke: true
  },
  twincannon: {
    name: "二連装キャノン砲", dmg: 11, fireRate: 0.21, speed: 185, range: 230,
    mag: 60, reload: 2.2, spread: 0.015, splash: 0, barrels: 2,
    color: 0xff9eb5, projType: 'tracer', sound: 'mg'
  },
  spraygun: {
    name: "ビーム・スプレーガン", dmg: 48, fireRate: 0.42, speed: 215, range: 205,
    semiAuto: true, energyBased: true, maxEnergy: 100, energyCost: 14,
    energyRegen: 17, regenDelay: 0.55, overheatTime: 3.0,
    mag: 100, reload: 3.0, spread: 0.008, splash: 0, barrels: 1,
    color: 0xff33dd, projType: 'beam', sound: 'beam'
  },
  beamrifle: {
    name: "ビーム・ライフル", dmg: 105, fireRate: 0.72, speed: 270, range: 285,
    semiAuto: true, energyBased: true, maxEnergy: 100, energyCost: 19,
    energyRegen: 15, regenDelay: 0.65, overheatTime: 3.4,
    mag: 100, reload: 3.4, spread: 0.003, splash: 0, barrels: 1,
    color: 0xff33dd, projType: 'beam', sound: 'beam'
  },
  vulcan: {
    name: "60mm頭部バルカン(2門)", dmg: 3.5, fireRate: 0.095, speed: 215, range: 145,
    mag: 100, reload: 0, expendable: true, spread: 0.025, splash: 0, barrels: 2,
    color: 0xffdd66, projType: 'vulcan', sound: 'vulcan'
  }
};

let selectedPlayerUnit = 'oggo';
let selectedOggoMain = 'machinegun';
let selectedBallMain = 'cannon';
let selectedSubWeapon = 'sturm';
let selectedZakuChar = false;

let previewArmTarget = 0, previewArmCurrent = 0;
let previewWeaponMode = 'gun';
let previewGuardState = false, previewGuardBlend = 0;
let pvDrumStepL = 0, pvDrumStepR = 0, pvDrumRotL = 0, pvDrumRotR = 0;
let pvDragging = false, pvLastX = 0, pvLastY = 0;
let pvRotY = 2.55, pvRotX = 0.20, pvDist = 8.5;
let previewVisual = null, previewReqId = 0;

let zakuBuffer = null, gmBuffer = null, gundamBuffer = null;
let hasZakuModel = false, hasGmModel = false, hasGundamModel = false;

let scene, camera, renderer, previewHolder;
let worldDecorGroup = null, starField = null, dustGeo = null, planetGroup = null;
let spinDebris = [];
let units = [], projectiles = [], particles = [], debrisList = [], obstacles = [];
let playerUnit = null, spectateTarget = null;
let isAimOnTarget = false, aimedEnemyUnit = null;
let isSpectating = false, playerTeam = 'zeon';
let cameraMode = 'tps'; // 'tps' | 'cockpit'
let gameState = 'menu';
let stats = { kills: 0, damage: 0, deaths: 0 };

const keys = {};
let mouseDownLeft = false, mouseDownRight = false;
let yaw = 0, pitch = 0, prevCamYaw = 0, prevCamPitch = 0, isPointerLocked = false;
let cockpitHitShake = 0;
let audioCtx = null;
let radarSweepAngle = 0;
let lastTime = 0;

function showDebugError(msg) {
  const el = document.getElementById('debug-error');
  if (el) { el.style.display = 'block'; el.textContent += msg + '\n'; }
}

function b64ToUint8(b64) {
  const raw = atob(b64);
  const u8 = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
  return u8;
}

// ==========================================
// 2. メニュー・プレビューUI制御
// ==========================================
function selectUnit(u) {
  if (u === 'zaku' && !hasZakuModel) { alert('zaku_data.js にザクⅡのB64データが貼り付けられていません。'); return; }
  if (u === 'gm' && !hasGmModel) { alert('gm_data.js にジムのB64データが貼り付けられていません。'); return; }
  if (u === 'gundam' && !hasGundamModel) { alert('gundam_data.js にガンダムのB64データが貼り付けられていません。'); return; }
  selectedPlayerUnit = u;
  ['musai', 'salamis'].forEach(k => { document.getElementById('card-' + k).className = 'card' + (u === k ? (k === 'musai' ? ' selected-zeon' : ' selected-fed') : ''); });
  document.getElementById('ship-weapons-section').style.display = isShipType(u) ? 'block' : 'none';
  document.getElementById('card-oggo').className   = 'card' + (u === 'oggo' ? ' selected-zeon' : '');
  document.getElementById('card-ball').className   = 'card' + (u === 'ball' ? ' selected-fed' : '');
  document.getElementById('card-zaku').className   = 'card' + (u === 'zaku' ? (selectedZakuChar ? ' selected-char' : ' selected-zeon') : '');
  document.getElementById('card-gm').className     = 'card' + (u === 'gm' ? ' selected-fed' : '');
  document.getElementById('card-gundam').className = 'card' + (u === 'gundam' ? ' selected-gundam' : '');

  document.getElementById('oggo-weapons-section').style.display   = (u === 'oggo') ? 'block' : 'none';
  document.getElementById('ball-weapons-section').style.display   = (u === 'ball') ? 'block' : 'none';
  document.getElementById('zaku-weapons-section').style.display   = (u === 'zaku') ? 'block' : 'none';
  document.getElementById('gm-weapons-section').style.display     = (u === 'gm') ? 'block' : 'none';
  document.getElementById('gundam-weapons-section').style.display = (u === 'gundam') ? 'block' : 'none';

  const codes = {
    oggo:   'ZEON PRINCIPALITY // MP-02A',
    ball:   'EARTH FEDERATION // RB-79',
    zaku:   selectedZakuChar ? 'ZEON PRINCIPALITY // MS-06S CHAR CUSTOM' : 'ZEON PRINCIPALITY // MS-06F',
    gm:     'EARTH FEDERATION // RGM-79',
    gundam: 'EARTH FEDERATION // RX-78-2',
    musai:  'ZEON PRINCIPALITY // FLAGSHIP',
    salamis: 'EARTH FEDERATION // FLAGSHIP'
  };
  const titles = {
    oggo:   '駆逐モビルポッド オッゴ',
    ball:   '作業用ポッド ボール',
    zaku:   selectedZakuChar ? 'シャア専用ザクⅡ' : '量産型ザクⅡ',
    gm:     '量産型モビルスーツ ジム',
    gundam: 'プロトタイプMS ガンダム',
    musai:  'ムサイ級軽巡洋艦',
    salamis: 'サラミス級宇宙巡洋艦'
  };
  document.getElementById('pv-code').innerText = codes[u];
  document.getElementById('pv-title').innerText = titles[u];

  document.getElementById('btn-pv-rot-l').style.display = (u === 'oggo') ? 'inline-block' : 'none';
  document.getElementById('btn-pv-rot-r').style.display = (u === 'oggo') ? 'inline-block' : 'none';
  document.getElementById('btn-arm-toggle').style.display = (u === 'oggo' || u === 'ball' || u === 'gm' || u === 'gundam') ? 'inline-block' : 'none';
  document.getElementById('btn-pv-weapon').classList.toggle('hidden', u !== 'zaku' && u !== 'gm' && u !== 'gundam');
  document.getElementById('btn-pv-color').classList.toggle('hidden', u !== 'zaku');

  pvDist = (u === 'zaku' || u === 'gm' || u === 'gundam') ? 11.5 : 8.5;
  previewWeaponMode = 'gun';
  previewGuardState = false;
  updatePreviewToggleText();
  rebuildPreviewMesh();
}

function selectOggoMain(w) {
  selectedOggoMain = w;
  ['machinegun', 'bazooka'].forEach(k => { document.getElementById('wp-' + k).className = 'card' + (k === w ? ' selected-weapon' : ''); });
  rebuildPreviewMesh();
}

function selectBallMain(w) {
  selectedBallMain = w;
  ['cannon', 'twincannon'].forEach(k => { document.getElementById('ball-' + k).className = 'card' + (k === w ? ' selected-weapon' : ''); });
  rebuildPreviewMesh();
}

function selectSubWeapon(w) {
  selectedSubWeapon = w;
  ['sturm', 'rocketpod'].forEach(k => { document.getElementById('sub-' + k).className = 'card' + (k === w ? ' selected-sub' : ''); });
  rebuildPreviewMesh();
}

function selectZakuSpec(isChar) {
  selectedZakuChar = isChar;
  document.getElementById('zaku-spec-normal').className = 'card' + (!isChar ? ' selected-zeon' : '');
  document.getElementById('zaku-spec-char').className = 'card' + (isChar ? ' selected-char' : '');
  if (selectedPlayerUnit === 'zaku') {
    document.getElementById('card-zaku').className = 'card ' + (isChar ? 'selected-char' : 'selected-zeon');
    document.getElementById('pv-code').innerText = isChar ? 'ZEON PRINCIPALITY // MS-06S CHAR CUSTOM' : 'ZEON PRINCIPALITY // MS-06F';
    document.getElementById('pv-title').innerText = isChar ? 'シャア専用ザクⅡ' : '量産型ザクⅡ';
  }
  updatePreviewToggleText();
  if (previewVisual && previewVisual.unitType === 'zaku') applyZakuColorVisual(previewVisual, selectedZakuChar);
}

function togglePreviewZakuSpec() { selectZakuSpec(!selectedZakuChar); }

function togglePreviewWeapon() {
  previewWeaponMode = previewWeaponMode === 'gun' ? 'melee' : 'gun';
  updatePreviewToggleText();
  if (previewVisual && previewVisual.unitType === 'zaku') applyZakuWeaponVisual(previewVisual, previewWeaponMode);
  else if (previewVisual && previewVisual.unitType === 'gm') applyGmWeaponVisual(previewVisual, previewWeaponMode, true);
  else if (previewVisual && previewVisual.unitType === 'gundam') applyGundamWeaponVisual(previewVisual, previewWeaponMode, true);
}

function rotatePreviewDrum(side) {
  if (side === 'left') pvDrumStepL = (pvDrumStepL + 1) % 4;
  else pvDrumStepR = (pvDrumStepR + 1) % 4;
  updatePreviewToggleText();
}

function updatePreviewToggleText() {
  const btn = document.getElementById('btn-arm-toggle');
  btn.style.display = isShipType(selectedPlayerUnit) ? 'none' : btn.style.display;
  if (selectedPlayerUnit === 'oggo') {
    btn.innerText = previewArmTarget === 1 ? 'マニピュレーター：展開中' : 'マニピュレーター：格納中';
    const labelsL = ['0°(前)', '+90°(上)', '180°(後)', '-90°(下)'];
    const labelsR = ['0°(前)', '-90°(下)', '180°(後)', '+90°(上)'];
    document.getElementById('btn-pv-rot-l').innerText = `左ユニット回転 [${labelsL[pvDrumStepL]}]`;
    document.getElementById('btn-pv-rot-r').innerText = `右ユニット回転 [${labelsR[pvDrumStepR]}]`;
  } else if (selectedPlayerUnit === 'ball') {
    btn.innerText = previewArmTarget === 1 ? 'マニピュレーター：突き出し構え' : 'マニピュレーター：通常構え';
  } else if (selectedPlayerUnit === 'gm' || selectedPlayerUnit === 'gundam') {
    btn.innerText = previewGuardState ? 'シールド：構え中' : 'シールド：待機';
  }
  const wpBtn = document.getElementById('btn-pv-weapon');
  if (selectedPlayerUnit === 'zaku') {
    wpBtn.innerText = previewWeaponMode === 'gun' ? '装備：ザク・マシンガン' : '装備：ヒート・ホーク';
    document.getElementById('btn-pv-color').innerText = selectedZakuChar ? 'カラー：シャア専用 [T]' : 'カラー：量産型 [T]';
  } else if (selectedPlayerUnit === 'gm') {
    wpBtn.innerText = previewWeaponMode === 'gun' ? '装備：ビーム・スプレーガン' : '装備：ビーム・サーベル';
  } else if (selectedPlayerUnit === 'gundam') {
    wpBtn.innerText = previewWeaponMode === 'gun' ? '装備：ビーム・ライフル' : '装備：ビーム・サーベル';
  }
}

function togglePreviewArms() {
  if (selectedPlayerUnit === 'gm' || selectedPlayerUnit === 'gundam') previewGuardState = !previewGuardState;
  else previewArmTarget = previewArmTarget === 0 ? 1 : 0;
  updatePreviewToggleText();
}

async function rebuildPreviewMesh() {
  if (!previewHolder) return;
  const reqId = ++previewReqId;
  while (previewHolder.children.length > 0) previewHolder.remove(previewHolder.children[0]);
  previewVisual = null;

  try {
    let vis = null;
    if (selectedPlayerUnit === 'oggo') vis = createOggoMesh(selectedOggoMain, selectedSubWeapon);
    else if (selectedPlayerUnit === 'ball') vis = createBallMesh(selectedBallMain);
    else if (selectedPlayerUnit === 'zaku' && hasZakuModel) vis = await createZakuVisualAsync(selectedZakuChar);
    else if (selectedPlayerUnit === 'gm' && hasGmModel) vis = await createGmVisualAsync();
    else if (selectedPlayerUnit === 'gundam' && hasGundamModel) vis = await createGundamVisualAsync();
    else if (isShipType(selectedPlayerUnit)) vis = await createShipVisualAsync(selectedPlayerUnit);

    if (reqId !== previewReqId || !vis) return;
    previewVisual = vis;
    if (vis.unitType === 'zaku') applyZakuWeaponVisual(vis, previewWeaponMode);
    if (vis.unitType === 'gm') applyGmWeaponVisual(vis, previewWeaponMode, true);
    if (vis.unitType === 'gundam') applyGundamWeaponVisual(vis, previewWeaponMode, true);
    vis.group.scale.setScalar(UNIT_SCALE[vis.unitType] || 1);
    previewHolder.add(vis.group);
  } catch (err) {
    showDebugError('プレビュー構築エラー: ' + err.message);
  }
}

// ==========================================
// 3. Web Audio API 効果音
// ==========================================
function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playSound(type, dist = 0) {
  if (!audioCtx) return;
  const volScale = Math.max(0.04, 1 - dist / 350);
  if (volScale <= 0.04 && dist > 0) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === 'mg') {
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(220, now); osc.frequency.exponentialRampToValueAtTime(50, now + 0.065);
    gain.gain.setValueAtTime(0.075 * volScale, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.start(now); osc.stop(now + 0.075);
  } else if (type === 'vulcan') {
    osc.type = 'square'; osc.frequency.setValueAtTime(340, now); osc.frequency.exponentialRampToValueAtTime(95, now + 0.045);
    gain.gain.setValueAtTime(0.05 * volScale, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.start(now); osc.stop(now + 0.055);
  } else if (type === 'beam') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(760, now); osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
    gain.gain.setValueAtTime(0.11 * volScale, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.start(now); osc.stop(now + 0.16);
  } else if (type === 'cannon') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(135, now); osc.frequency.exponentialRampToValueAtTime(26, now + 0.32);
    gain.gain.setValueAtTime(0.24 * volScale, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.33);
    osc.start(now); osc.stop(now + 0.34);
  } else if (type === 'rocket') {
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(180, now); osc.frequency.exponentialRampToValueAtTime(62, now + 0.25);
    gain.gain.setValueAtTime(0.15 * volScale, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.start(now); osc.stop(now + 0.27);
  } else if (type === 'shield') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(480, now); osc.frequency.exponentialRampToValueAtTime(180, now + 0.11);
    gain.gain.setValueAtTime(0.16 * volScale, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.start(now); osc.stop(now + 0.13);
  } else if (type === 'purge') {
    osc.type = 'square'; osc.frequency.setValueAtTime(280, now); osc.frequency.exponentialRampToValueAtTime(90, now + 0.14);
    gain.gain.setValueAtTime(0.17 * volScale, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.start(now); osc.stop(now + 0.16);
  } else if (type === 'ignite') {
    osc.type = 'sine'; osc.frequency.setValueAtTime(75, now); osc.frequency.exponentialRampToValueAtTime(185, now + 0.14);
    gain.gain.setValueAtTime(0.11 * volScale, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.start(now); osc.stop(now + 0.16);
  } else if (type === 'melee') {
    osc.type = 'square'; osc.frequency.setValueAtTime(150, now); osc.frequency.exponentialRampToValueAtTime(42, now + 0.2);
    gain.gain.setValueAtTime(0.19 * volScale, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.start(now); osc.stop(now + 0.22);
  } else if (type === 'deploy') {
    osc.type = 'triangle'; osc.frequency.setValueAtTime(110, now); osc.frequency.linearRampToValueAtTime(210, now + 0.12);
    gain.gain.setValueAtTime(0.09, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.start(now); osc.stop(now + 0.15);
  } else if (type === 'explosion') {
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(80, now); osc.frequency.exponentialRampToValueAtTime(16, now + 0.55);
    gain.gain.setValueAtTime(0.28 * volScale, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    osc.start(now); osc.stop(now + 0.57);
  } else if (type === 'hit') {
    osc.type = 'sine'; osc.frequency.setValueAtTime(920, now); osc.frequency.exponentialRampToValueAtTime(540, now + 0.06);
    gain.gain.setValueAtTime(0.10, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.start(now); osc.stop(now + 0.07);
  }
}

// ==========================================
// 4. 広域宇宙マップ生成
// ==========================================
function makeVariedRockGeometry(radius, seed, detail = 1, sx = 1, sy = 1, sz = 1) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const p1 = (seed * 1.37) % 10, p2 = (seed * 2.91) % 10;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = Math.sin(x * 0.24 + p1) * Math.cos(y * 0.26 - p2) + Math.sin(z * 0.3 + p1 * 0.5) * 0.55;
    const disp = 1 + n * 0.30;
    pos.setXYZ(i, x * disp * sx, y * disp * sy, z * disp * sz);
  }
  geo.computeVertexNormals();
  return { geo, effectiveRadius: radius * Math.max(sx, sy, sz) * 0.88 };
}

function createColonyDebris(pos, rot) {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.set(rot.x, rot.y, rot.z);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x6b6f64, roughness: 0.72, metalness: 0.3, side: THREE.DoubleSide });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.6, metalness: 0.55 });

  const arcWall = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 15, 10, 1, true, 0, 0.72), wallMat);
  arcWall.position.x = -16;
  g.add(arcWall);

  [-4, 4].forEach(y => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 14), frameMat);
    rib.position.set(2, y, 3);
    rib.rotation.y = 0.35;
    g.add(rib);
  });
  const spine = new THREE.Mesh(new THREE.BoxGeometry(1.2, 18, 1.2), frameMat);
  spine.position.set(2.5, 0, 2);
  g.add(spine);

  obstacles.push({ mesh: null, pos: pos.clone(), radius: 9.5 });
  worldDecorGroup.add(g);
}

function createBrokenPodWreck(pos, rot, isBall) {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.set(rot.x, rot.y, rot.z);

  const mat = isBall
    ? new THREE.MeshStandardMaterial({ color: 0x6a7d96, roughness: 0.7 })
    : new THREE.MeshStandardMaterial({ color: 0x62542b, roughness: 0.75 });
  const burnt = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.9 });

  if (isBall) {
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), mat));
    const brokenArm = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.8, 6), burnt);
    brokenArm.position.set(1.5, -0.6, -0.5);
    brokenArm.rotation.z = 0.8;
    g.add(brokenArm);
  } else {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 3.8, 10), mat);
    drum.rotation.z = Math.PI / 2;
    const hole = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 1.5), burnt);
    g.add(drum, hole);
  }
  worldDecorGroup.add(g);
  spinDebris.push({ mesh: g, rot: new THREE.Vector3(0.15, -0.18, 0.12) });
}

function pickSpacedPosition(minGap, newRadius) {
  for (let attempt = 0; attempt < 35; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 35 + Math.random() * (MAP_RADIUS - 65);
    const candidate = new THREE.Vector3(Math.cos(angle) * dist, (Math.random() - 0.5) * 230, Math.sin(angle) * dist);
    if (Math.abs(candidate.z) > 165 && Math.abs(candidate.x) < 155 && Math.abs(candidate.y) < 60) continue;

    let tooClose = false;
    for (const obs of obstacles) {
      if (candidate.distanceTo(obs.pos) < obs.radius + newRadius + minGap) { tooClose = true; break; }
    }
    if (!tooClose) return candidate;
  }
  return null;
}

function buildSpaceMap() {
  if (worldDecorGroup) scene.remove(worldDecorGroup);
  worldDecorGroup = new THREE.Group();
  spinDebris = [];

  const rockMats = [
    new THREE.MeshStandardMaterial({ color: 0x4c4f59, roughness: 0.92, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x5c574d, roughness: 0.90, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x3f434c, roughness: 0.95, flatShading: true })
  ];
  for (let i = 0; i < 24; i++) {
    const baseR = 8 + Math.random() * 17;
    const shapeType = i % 4;
    const sx = shapeType === 1 ? 1.55 : (shapeType === 2 ? 0.68 : 1.15);
    const sy = shapeType === 1 ? 0.52 : (shapeType === 2 ? 1.58 : 0.88);
    const sz = shapeType === 3 ? 1.38 : 1.0;
    const { geo, effectiveRadius } = makeVariedRockGeometry(baseR, i + 1, baseR > 14 ? 2 : 1, sx, sy, sz);

    const pos = pickSpacedPosition(68, effectiveRadius);
    if (!pos) continue;

    const mesh = new THREE.Mesh(geo, rockMats[i % rockMats.length]);
    mesh.position.copy(pos);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    worldDecorGroup.add(mesh);
    obstacles.push({ mesh, pos: mesh.position, radius: effectiveRadius });
  }

  for (let i = 0; i < 6; i++) {
    const pos = pickSpacedPosition(75, 10.5);
    if (!pos) continue;
    createColonyDebris(pos, new THREE.Vector3(Math.random() * 3, Math.random() * 3, Math.random() * 3));
  }
  for (let i = 0; i < 6; i++) {
    const pos = pickSpacedPosition(45, 4);
    if (!pos) continue;
    createBrokenPodWreck(pos, new THREE.Vector3(Math.random() * 3, Math.random() * 3, Math.random() * 3), i % 2 === 0);
  }
  scene.add(worldDecorGroup);
}

// ==========================================
// 5. Three.js 初期化 & 入力イベント
// ==========================================
function initThree() {
  initMsAssets();
  initSharedAssets();

  const zStr  = (window.ZAKU_B64 || '').trim();
  const gStr  = (window.GM_B64 || '').trim();
  const gdStr = (window.GUNDAM_B64 || '').trim();
  hasZakuModel   = !zStr.includes('PASTE_') && zStr.length > 200;
  hasGmModel     = !gStr.includes('PASTE_') && gStr.length > 200;
  hasGundamModel = !gdStr.includes('PASTE_') && gdStr.length > 200;

  if (hasZakuModel) {
    try { zakuBuffer = b64ToUint8(zStr).buffer; } catch (e) { hasZakuModel = false; showDebugError('ZAKU_B64 デコード失敗: ' + e.message); }
  }
  if (hasGmModel) {
    try { gmBuffer = b64ToUint8(gStr).buffer; } catch (e) { hasGmModel = false; showDebugError('GM_B64 デコード失敗: ' + e.message); }
  }
  if (hasGundamModel) {
    try { gundamBuffer = b64ToUint8(gdStr).buffer; } catch (e) { hasGundamModel = false; showDebugError('GUNDAM_B64 デコード失敗: ' + e.message); }
  }

  const warnEl = document.getElementById('ms-warn-banner');
  if (!hasZakuModel || !hasGmModel || !hasGundamModel) {
    const miss = [];
    if (!hasZakuModel) miss.push('zaku_data.js');
    if (!hasGmModel) miss.push('gm_data.js');
    if (!hasGundamModel) miss.push('gundam_data.js');
    warnEl.style.display = 'block';
    warnEl.innerText = `※ ${miss.join(' / ')} にB64データが未貼付けのため、未設定のMSは出撃対象外となります。`;
    if (!hasZakuModel)   document.getElementById('card-zaku').style.opacity   = '0.45';
    if (!hasGmModel)     document.getElementById('card-gm').style.opacity     = '0.45';
    if (!hasGundamModel) document.getElementById('card-gundam').style.opacity = '0.45';
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020408);
  scene.fog = new THREE.FogExp2(0x020408, 0.00038);

  camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.14, 4000);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.autoClear = false;
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  document.body.appendChild(renderer.domElement);

  initCockpitScene();

  scene.add(new THREE.AmbientLight(0x9cb4cc, 1.05));
  scene.add(new THREE.HemisphereLight(0xaaccff, 0x111522, 0.65));
  const sun = new THREE.DirectionalLight(0xfff5e4, 2.3);
  sun.position.set(280, 360, 140);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x4b93ff, 0.85);
  rim.position.set(-240, -180, -240);
  scene.add(rim);

  const starCount = 3200;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = 2 * Math.PI * Math.random();
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 900 + Math.random() * 750;
    starPos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const tint = Math.random();
    if (tint < 0.25) { starCol[i*3]=0.7; starCol[i*3+1]=0.85; starCol[i*3+2]=1.0; }
    else if (tint < 0.4) { starCol[i*3]=1.0; starCol[i*3+1]=0.9; starCol[i*3+2]=0.75; }
    else { starCol[i*3]=1.0; starCol[i*3+1]=1.0; starCol[i*3+2]=1.0; }
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  starField = new THREE.Points(starGeo, new THREE.PointsMaterial({
    size: 2.2, vertexColors: true, transparent: true, opacity: 0.9, fog: false
  }));
  scene.add(starField);

  planetGroup = new THREE.Group();
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(220, 48, 48),
    new THREE.MeshStandardMaterial({ color: 0x1b4f8c, roughness: 0.82, metalness: 0.1, fog: false })
  );
  const atmos = new THREE.Mesh(
    new THREE.SphereGeometry(226, 48, 48),
    new THREE.MeshBasicMaterial({ color: 0x4da6ff, transparent: true, opacity: 0.14, side: THREE.BackSide, fog: false })
  );
  planetGroup.add(planet, atmos);
  planetGroup.position.set(520, 210, -1050);
  scene.add(planetGroup);

  const dustPos = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT; i++) {
    dustPos[i * 3]     = (Math.random() - 0.5) * DUST_RANGE;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * DUST_RANGE;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * DUST_RANGE;
  }
  dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xbbe0ff, size: 0.16, transparent: true, opacity: 0.55
  })));

  previewHolder = new THREE.Group();
  scene.add(previewHolder);
  rebuildPreviewMesh();
  updatePreviewToggleText();

  const hudCanvas = document.getElementById('hud-canvas');
  const syncHudCanvas = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    if (cockpitCamera) {
      cockpitCamera.aspect = window.innerWidth / window.innerHeight;
      cockpitCamera.updateProjectionMatrix();
    }
    renderer.setSize(window.innerWidth, window.innerHeight);
    hudCanvas.width = window.innerWidth;
    hudCanvas.height = window.innerHeight;
  };
  syncHudCanvas();
  window.addEventListener('resize', syncHudCanvas);

  window.addEventListener('keydown', e => {
    if ((e.code === 'Space' || e.code === 'Tab') && gameState === 'playing') e.preventDefault();
    keys[e.code] = true;
    if (gameState === 'menu' && !e.repeat) {
      if (selectedPlayerUnit === 'oggo') {
        if (e.code === 'KeyZ') rotatePreviewDrum('left');
        if (e.code === 'KeyX') rotatePreviewDrum('right');
      } else if (selectedPlayerUnit === 'zaku' && e.code === 'KeyT') {
        togglePreviewZakuSpec();
      }
    }
    if (gameState === 'playing' && !e.repeat) {
      if (e.code === 'KeyG' || e.code === 'Tab') {
        cameraMode = cameraMode === 'tps' ? 'cockpit' : 'tps';
        document.getElementById('hud-cam-badge').innerText = cameraMode === 'cockpit' ? 'VIEW [G / Tab]: COCKPIT' : 'VIEW [G / Tab]: TPS';
        playSound('deploy', 0);
      }
      if (!isSpectating && playerUnit && playerUnit.alive && !isShip(playerUnit)) {
        if (e.code === 'KeyR') triggerReload(playerUnit, 'all');
        if (e.code === 'KeyF') triggerMelee(playerUnit);
        if (e.code === 'KeyZ') rotateUnitDrum(playerUnit, 'left');
        if (e.code === 'KeyX') rotateUnitDrum(playerUnit, 'right');

        if (playerUnit.unitType === 'oggo' || playerUnit.unitType === 'ball') {
          if (e.code === 'KeyQ') togglePlayerArms(playerUnit);
        } else {
          if (e.code === 'Digit1') switchMsWeapon(playerUnit, 'gun');
          if (e.code === 'Digit2') switchMsWeapon(playerUnit, 'melee');
          if (e.code === 'KeyQ') switchMsWeapon(playerUnit, playerUnit.weaponMode === 'gun' ? 'melee' : 'gun');
        }
      }
    }
  });

  window.addEventListener('keyup', e => { keys[e.code] = false; });

  renderer.domElement.addEventListener('mousedown', e => {
    if (gameState === 'menu') {
      pvDragging = true; pvLastX = e.clientX; pvLastY = e.clientY; return;
    }
    if (gameState !== 'playing') return;
    initAudio();
    if (isSpectating) { if (e.button === 0) cycleSpectateTarget(); return; }
    if (!isPointerLocked) renderer.domElement.requestPointerLock();

    if (e.button === 0) {
      mouseDownLeft = true;
      if (playerUnit && playerUnit.alive) {
        if ((playerUnit.unitType === 'zaku' || playerUnit.unitType === 'gm' || playerUnit.unitType === 'gundam') && playerUnit.weaponMode === 'melee') {
          triggerMelee(playerUnit);
        } else if (playerUnit.mainWp && playerUnit.mainWp.semiAuto && playerUnit.weaponMode === 'gun') {
          playerUnit.mainPendingShot = true;
          playerUnit.mainPendingTimer = 0.12;
        }
      }
    }
    if (e.button === 2) {
      mouseDownRight = true;
      if (playerUnit && playerUnit.alive && (playerUnit.unitType === 'ball' || playerUnit.unitType === 'zaku')) {
        triggerMelee(playerUnit);
      }
    }
  });

  window.addEventListener('mouseup', e => {
    pvDragging = false;
    if (e.button === 0) mouseDownLeft = false;
    if (e.button === 2) mouseDownRight = false;
  });

  renderer.domElement.addEventListener('wheel', e => {
    if (gameState === 'menu') {
      pvDist = Math.max(4.4, Math.min(20, pvDist + e.deltaY * 0.008));
    } else if (gameState === 'playing' && !isSpectating && playerUnit && playerUnit.alive) {
      if (playerUnit.unitType === 'zaku' || playerUnit.unitType === 'gm' || playerUnit.unitType === 'gundam') {
        switchMsWeapon(playerUnit, playerUnit.weaponMode === 'gun' ? 'melee' : 'gun');
      }
    }
  }, { passive: true });

  renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());

  document.addEventListener('pointerlockchange', () => {
    isPointerLocked = (document.pointerLockElement === renderer.domElement);
    document.getElementById('pointer-prompt').style.display = (!isSpectating && !isPointerLocked && gameState === 'playing') ? 'block' : 'none';
    if (!isPointerLocked) { mouseDownLeft = false; mouseDownRight = false; }
  });

  document.addEventListener('mousemove', e => {
    if (gameState === 'menu' && pvDragging) {
      pvRotY += (e.clientX - pvLastX) * 0.008;
      pvRotX = Math.max(-1.25, Math.min(1.25, pvRotX + (e.clientY - pvLastY) * 0.008));
      pvLastX = e.clientX; pvLastY = e.clientY;
      return;
    }
    if (gameState === 'playing' && !isSpectating && isPointerLocked) {
      if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
      yaw -= e.movementX * 0.0020;
      pitch -= e.movementY * 0.0020;
      pitch = Math.max(-1.25, Math.min(1.25, pitch));
    }
  });
}

// ==========================================
// 6. 部位耐久初期化・部位ヒットボックス＆部位破壊ロジック
// ==========================================
function initUnitParts(unitType, isCharCustom) {
  const mk = (hp) => ({ hp, maxHp: hp, broken: false });
  if (isShipType(unitType)) return { head: null, armR: null, armL: null, legR: null, legL: null };
  if (unitType === 'ball')   return { head: mk(55), armR: mk(120), armL: mk(120), legR: null, legL: null };
  if (unitType === 'oggo')   return { head: mk(65), armR: mk(150), armL: mk(150), legR: null, legL: null };
  if (unitType === 'gm')     return { head: mk(80), armR: mk(130), armL: mk(130), legR: mk(145), legL: mk(145) };
  if (unitType === 'gundam') return { head: mk(115), armR: mk(175), armL: mk(175), legR: mk(195), legL: mk(195) };
  const c = isCharCustom ? 15 : 0;
  return { head: mk(85 + c), armR: mk(135 + c), armL: mk(135 + c), legR: mk(155 + c), legL: mk(155 + c) };
}

function getMobilityPenalty(unit) {
  if (isShip(unit)) return 1;
  const p = unit.parts;
  let mul = 1.0;
  if (unit.unitType === 'oggo') {
    if (p.armR?.broken) mul -= 0.36;
    if (p.armL?.broken) mul -= 0.36;
    return Math.max(0.28, mul);
  }
  if (unit.unitType === 'ball') {
    if (p.armL?.broken) mul -= 0.24;
    return Math.max(0.55, mul);
  }
  if (p.legL?.broken) mul -= 0.22;
  if (p.legR?.broken) mul -= 0.22;
  if (p.armL?.broken) mul -= 0.10;
  return Math.max(0.45, mul);
}

function getPartSocketWorld(unit, partKey) {
  const fwd = new THREE.Vector3(-Math.sin(unit.yaw), 0, -Math.cos(unit.yaw));
  const rgt = new THREE.Vector3(Math.cos(unit.yaw), 0, -Math.sin(unit.yaw));
  const up = new THREE.Vector3(0, 1, 0);
  const p = unit.pos.clone();
  if (unit.unitType === 'oggo' || unit.unitType === 'ball') {
    if (partKey === 'head') return p.addScaledVector(up, 1.3).addScaledVector(fwd, 0.5);
    if (partKey === 'armR') return p.addScaledVector(rgt, 1.8);
    if (partKey === 'armL') return p.addScaledVector(rgt, -1.8);
    return p;
  }
  const b = unit.visual?.bones;
  if (partKey === 'head' && b?.neck) return b.neck.getWorldPosition(new THREE.Vector3());
  if (partKey === 'armR' && b?.clavicleR) return b.clavicleR.getWorldPosition(new THREE.Vector3());
  if (partKey === 'armL' && b?.clavicleL) return b.clavicleL.getWorldPosition(new THREE.Vector3());
  if (partKey === 'armR' && b?.shoulderR) return b.shoulderR.getWorldPosition(new THREE.Vector3());
  if (partKey === 'armL' && b?.shoulderL) return b.shoulderL.getWorldPosition(new THREE.Vector3());
  if (partKey === 'legR' && b?.lowerLegR) return b.lowerLegR.getWorldPosition(new THREE.Vector3());
  if (partKey === 'legL' && b?.lowerLegL) return b.lowerLegL.getWorldPosition(new THREE.Vector3());
  if (partKey === 'head') return p.addScaledVector(up, 2.2);
  if (partKey === 'armR') return p.addScaledVector(rgt, 1.3).addScaledVector(up, 1.0);
  if (partKey === 'armL') return p.addScaledVector(rgt, -1.3).addScaledVector(up, 1.0);
  if (partKey === 'legR') return p.addScaledVector(rgt, 0.65).addScaledVector(up, -1.4);
  return p.addScaledVector(rgt, -0.65).addScaledVector(up, -1.4);
}

function getUnitPartHitboxes(unit) {
  const boxes = getUnitPartHitboxesBase(unit);
  if (unit.unitType === 'oggo' || unit.unitType === 'ball') {
    const k = UNIT_SCALE[unit.unitType];
    boxes.forEach(b => { b.c.sub(unit.pos).multiplyScalar(k).add(unit.pos); b.r *= k; });
  }
  return boxes;
}

function getUnitPartHitboxesBase(unit) {
  if (isShip(unit)) return getShipHitboxes(unit);
  const fwd = new THREE.Vector3(-Math.sin(unit.yaw), 0, -Math.cos(unit.yaw));
  const rgt = new THREE.Vector3(Math.cos(unit.yaw), 0, -Math.sin(unit.yaw));
  const up = new THREE.Vector3(0, 1, 0);
  const p = unit.pos;
  const boxes = [];

  if (unit.unitType === 'oggo') {
    if (!unit.parts.head.broken) boxes.push({ key: 'head', c: p.clone().addScaledVector(up, 1.6), r: 0.95 });
    if (!unit.parts.armR.broken) boxes.push({ key: 'armR', c: p.clone().addScaledVector(rgt, 2.0), r: 1.35 });
    if (!unit.parts.armL.broken) boxes.push({ key: 'armL', c: p.clone().addScaledVector(rgt, -2.0), r: 1.35 });
    boxes.push({ key: 'core', c: p.clone(), r: 1.9 });
    return boxes;
  }
  if (unit.unitType === 'ball') {
    if (!unit.parts.head.broken) boxes.push({ key: 'head', c: p.clone().addScaledVector(fwd, 1.15).addScaledVector(up, 0.2), r: 0.90 });
    if (!unit.parts.armR.broken) boxes.push({ key: 'armR', c: p.clone().addScaledVector(up, 1.95), r: 1.05 });
    if (!unit.parts.armL.broken) boxes.push({ key: 'armL', c: p.clone().addScaledVector(up, -1.0).addScaledVector(fwd, 1.1), r: 1.10 });
    boxes.push({ key: 'core', c: p.clone(), r: 1.85 });
    return boxes;
  }

  const b = unit.visual?.bones;
  if (!unit.parts.head.broken) {
    const hc = b?.head ? b.head.getWorldPosition(new THREE.Vector3()).addScaledVector(up, 0.28) : p.clone().addScaledVector(up, 2.45);
    boxes.push({ key: 'head', c: hc, r: 0.92 });
  }
  if (!unit.parts.armR.broken) {
    const rc = (b?.lowerArmR && b?.upperArmR)
      ? b.upperArmR.getWorldPosition(new THREE.Vector3()).lerp(b.lowerArmR.getWorldPosition(new THREE.Vector3()), 0.65)
      : p.clone().addScaledVector(rgt, 1.55).addScaledVector(up, 0.65);
    boxes.push({ key: 'armR', c: rc, r: 1.18 });
  }
  if (!unit.parts.armL.broken) {
    const lc = (b?.lowerArmL && b?.upperArmL)
      ? b.upperArmL.getWorldPosition(new THREE.Vector3()).lerp(b.lowerArmL.getWorldPosition(new THREE.Vector3()), 0.65)
      : p.clone().addScaledVector(rgt, -1.55).addScaledVector(up, 0.65);
    boxes.push({ key: 'armL', c: lc, r: 1.18 });
  }
  if (!unit.parts.legR.broken) {
    const lrc = b?.lowerLegR ? b.lowerLegR.getWorldPosition(new THREE.Vector3()).addScaledVector(up, -0.4) : p.clone().addScaledVector(rgt, 0.65).addScaledVector(up, -1.65);
    boxes.push({ key: 'legR', c: lrc, r: 1.32 });
  }
  if (!unit.parts.legL.broken) {
    const llc = b?.lowerLegL ? b.lowerLegL.getWorldPosition(new THREE.Vector3()).addScaledVector(up, -0.4) : p.clone().addScaledVector(rgt, -0.65).addScaledVector(up, -1.65);
    boxes.push({ key: 'legL', c: llc, r: 1.32 });
  }
  const chestC = b?.chest ? b.chest.getWorldPosition(new THREE.Vector3()).addScaledVector(up, 0.25) : p.clone().addScaledVector(up, 0.7);
  boxes.push({ key: 'core', c: chestC, r: 1.55 });
  boxes.push({ key: 'core', c: p.clone().addScaledVector(up, -0.25), r: 1.35 });
  return boxes;
}

function segmentSphereHitT(p0, p1, center, radius) {
  const d = p1.clone().sub(p0);
  const lenSq = d.lengthSq();
  if (lenSq < 1e-8) return p0.distanceToSquared(center) <= radius * radius ? 0 : -1;
  const f = p0.clone().sub(center);
  const a = lenSq;
  const b = 2 * f.dot(d);
  const c = f.lengthSq() - radius * radius;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const sq = Math.sqrt(disc);
  const t1 = (-b - sq) / (2 * a);
  const t2 = (-b + sq) / (2 * a);
  if (t1 >= 0 && t1 <= 1) return t1;
  if (t1 < 0 && t2 >= 0) return 0;
  return -1;
}

function spawnBrokenPartDebris(unit, partKey) {
  const pos = getPartSocketWorld(unit, partKey);
  spawnExplosion(pos, 5.5, 0xffaa33);
  playSound('explosion', unit.isPlayer || unit === spectateTarget ? 0 : pos.distanceTo(camera.position));

  let mat = SHARED.oggoSub;
  if (unit.unitType === 'ball') mat = SHARED.ballBlue;
  else if (unit.unitType === 'zaku') mat = new THREE.MeshStandardMaterial({ color: unit.isCharCustom ? 0xb5444c : 0x4f784d, roughness: 0.65 });
  else if (unit.unitType === 'gm') mat = new THREE.MeshStandardMaterial({ color: 0xd0d8de, roughness: 0.6 });
  else if (unit.unitType === 'gundam') mat = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.45 });

  const count = partKey === 'head' ? 3 : 5;
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(SHARED.boxDebris, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar((partKey === 'head' ? 0.55 : 0.85) + Math.random() * 0.45);
    scene.add(mesh);
    debrisList.push({
      mesh,
      vel: unit.vel.clone().add(new THREE.Vector3(Math.random()-0.5, Math.random()*0.6, Math.random()-0.5).multiplyScalar(22)),
      rot: new THREE.Vector3((Math.random()-0.5)*7, (Math.random()-0.5)*7, (Math.random()-0.5)*7),
      life: 4.5, smoking: i < 2
    });
  }
}

function applyPartBreakEffects(target, partKey) {
  const p = target.parts[partKey];
  if (!p || p.broken) return;
  p.hp = 0;
  p.broken = true;
  spawnBrokenPartDebris(target, partKey);

  if (partKey === 'head') {
    target.isVulcanFiring = false;
    if (target.unitType === 'oggo' && target.mesh.children[0]) {
      const cg = target.mesh.children[0];
      if (cg.children.length > 0) cg.children[cg.children.length - 1].visible = false;
    }
  } else if (partKey === 'armR') {
    target.recoil = 0;
    if (target.unitType === 'oggo' && target.visual.sidePivots?.right) target.visual.sidePivots.right.visible = false;
    if (target.unitType === 'ball' && target.visual.cannonRecoilGroup) target.visual.cannonRecoilGroup.visible = false;
  } else if (partKey === 'armL') {
    target.isGuarding = false;
    if ((target.unitType === 'gm' || target.unitType === 'gundam') && !target.shieldBroken) {
      target.shieldHp = 0;
      target.shieldBroken = true;
      purgeShield(target);
    }
    if (target.unitType === 'oggo' && target.visual.sidePivots?.left) target.visual.sidePivots.left.visible = false;
    if (target.unitType === 'ball' && target.visual.ballArms) target.visual.ballArms.forEach(a => { a.shoulder.visible = false; });
  }
}

// ==========================================
// 7. スポーン & 出撃管理
// ==========================================
function clearWorld() {
  units.forEach(u => scene.remove(u.mesh));
  projectiles.forEach(p => scene.remove(p.mesh));
  particles.forEach(pt => scene.remove(pt.mesh));
  debrisList.forEach(d => scene.remove(d.mesh));
  if (worldDecorGroup) { scene.remove(worldDecorGroup); worldDecorGroup = null; }
  units = []; projectiles = []; particles = []; debrisList = []; obstacles = []; spinDebris = [];
  isAimOnTarget = false; aimedEnemyUnit = null;
}

async function spawnUnitAsync(team, unitType, mainKey, subKey, pos, isPlayer, isCharCustom = false) {
  let visual;
  if (unitType === 'oggo') visual = createOggoMesh(mainKey, subKey);
  else if (unitType === 'ball') visual = createBallMesh(mainKey);
  else if (unitType === 'zaku') visual = await createZakuVisualAsync(isCharCustom);
  else if (unitType === 'gm') visual = await createGmVisualAsync();
  else if (isShipType(unitType)) visual = await createShipVisualAsync(unitType);
  else visual = await createGundamVisualAsync();

  visual.group.scale.setScalar(UNIT_SCALE[unitType] || 1);
  visual.group.position.copy(pos);
  scene.add(visual.group);

  let maxHp = 540;
  if (unitType === 'ball') maxHp = 390;
  else if (unitType === 'oggo') maxHp = 540;
  else if (unitType === 'zaku') maxHp = isCharCustom ? 760 : 700;
  else if (unitType === 'gm')   maxHp = 600;
  else if (unitType === 'gundam') maxHp = 780;

  if (isShipType(unitType)) maxHp = SHIPS[unitType].hp;

  const mainWp = isShipType(unitType) ? SHIPS[unitType].wp : WEAPONS[mainKey];
  const subWp = subKey ? WEAPONS[subKey] : null;
  const vulcanWp = (unitType === 'gm' || unitType === 'gundam') ? WEAPONS.vulcan : null;

  let displayName = '';
  if (unitType === 'oggo') displayName = 'MP-02A オッゴ';
  else if (unitType === 'ball') displayName = 'RB-79 ボール';
  else if (unitType === 'zaku') displayName = isCharCustom ? 'MS-06S シャア専用ザクⅡ' : 'MS-06F ザクⅡ';
  else if (unitType === 'gm') displayName = 'RGM-79 ジム';
  else displayName = 'RX-78-2 ガンダム';
  if (isShipType(unitType)) displayName = SHIPS[unitType].name + '【旗艦】';
  if (isPlayer) displayName += '(YOU)';

  const isMs = (unitType === 'zaku' || unitType === 'gm' || unitType === 'gundam');
  const hasShield = (unitType === 'gm' || unitType === 'gundam');
  const shieldMax = unitType === 'gundam' ? 360 : (unitType === 'gm' ? 260 : 0);

  const unit = {
    team, unitType, isCharCustom,
    speedMult: (unitType === 'zaku' && isCharCustom) ? 1.3 : (unitType === 'gundam' ? 1.2 : 1.0),
    hitRadius: isShipType(unitType) ? 48 : (isMs ? 4.4 : 3.4 * UNIT_SCALE[unitType]),
    shipSpeed: 0, turnRate: 0, liftSpeed: 0, throttle: 0, liftInput: 0,
    parts: initUnitParts(unitType, isCharCustom),
    name: displayName,
    mainKey, mainWp, mainAmmo: mainWp.mag, mainReload: 0, mainCd: 0,
    mainEnergy: mainWp.energyBased ? mainWp.maxEnergy : 100,
    mainEnergyDelay: 0,
    mainOverheated: false,
    mainPendingShot: false,
    mainPendingTimer: 0,
    subKey, subWp, subAmmo: subWp ? subWp.mag : 0, subReload: 0, subCd: 0,
    subPurged: false,
    vulcanWp, vulcanAmmo: vulcanWp ? vulcanWp.mag : 0, vulcanReload: 0, vulcanCd: 0,
    isVulcanFiring: false,
    shieldHp: hasShield ? shieldMax : 0,
    shieldMaxHp: hasShield ? shieldMax : 0,
    shieldBroken: false,
    isGuarding: false,
    guardBlend: 0,
    weaponMode: 'gun',
    tempMeleeSwap: false,
    meleeCooldown: 0, meleeAnim: 0, meleePhase: 0,
    slashPattern: 3, meleeComboTimer: 0,
    armsDeployed: false, armDeploy: 0, recoil: 0,
    drumStepL: 0, drumStepR: 0, drumRotL: 0, drumRotR: 0,
    hp: maxHp, maxHp, prevHp: maxHp, boost: 100,
    alive: true, dying: false, dyingTimer: 0, deathFlashTimer: 0,
    isPlayer,
    mesh: visual.group, visual, pos: visual.group.position,
    vel: new THREE.Vector3(), prevVel: new THREE.Vector3(),
    yaw: team === 'zeon' ? 0 : Math.PI,
    prevYaw: team === 'zeon' ? 0 : Math.PI,
    pitch: 0, tiltRoll: 0, tiltPitch: 0,
    thrustIntensity: 0, thrustIntensityL: 0, thrustIntensityR: 0,
    igniteTimer: 0, wasMoving: false, wasBoosting: false, isBoostingNow: false,
    aiTarget: null,
    aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
    aiVertDir: Math.random() < 0.5 ? 1 : -1,
    aiTimer: Math.random() * 2,
    aiDodgeBoost: 0, aiEvadeTimer: 0, aiGuardTimer: 0, aiMode: 'front',
    aiAimOffset: new THREE.Vector3(),
    aiAimTimer: Math.random() * 0.6,
    aiBurstTimer: 0.6 + Math.random() * 0.6,
    aiBurstActive: true,
    aiAggressive: (unitType === 'zaku' && isCharCustom) || unitType === 'gundam' || Math.random() < 0.45
  };
  units.push(unit);
  return unit;
}

async function startGame() {
  initAudio();
  const launchBtn = document.getElementById('btn-launch');
  launchBtn.disabled = true;
  launchBtn.innerText = '出撃準備中 (LOADING)...';

  clearWorld();
  buildSpaceMap();
  previewHolder.visible = false;

  isSpectating = false;
  spectateTarget = null;
  playerTeam = ['oggo', 'zaku', 'musai'].includes(selectedPlayerUnit) ? 'zeon' : 'fed';
  shipManualAim = false;
  const flagshipIsPlayer = isShipType(selectedPlayerUnit);
  stats = { kills: 0, damage: 0, deaths: 0 };
  document.getElementById('kill-feed').innerHTML = '';
  document.getElementById('center-notice').innerText = '';
  document.getElementById('spectate-banner').style.display = 'none';
  document.getElementById('hud-cam-badge').innerText = cameraMode === 'cockpit' ? 'VIEW [G / Tab]: COCKPIT' : 'VIEW [G / Tab]: TPS';
  const pw = document.getElementById('part-warn-txt');
  if (pw) pw.style.display = 'none';

  const oggoMains = ['machinegun', 'bazooka'];
  const oggoSubs = ['sturm', 'rocketpod'];
  const ballMains = ['cannon', 'twincannon'];
  const tasks = [];

  for (let i = 0; i < 6; i++) {
    const isP = (!flagshipIsPlayer && playerTeam === 'zeon' && i === 0);
    const pos = new THREE.Vector3((i - 2.5) * 52, (Math.random() - 0.5) * 65, 200 + (i % 2) * 38);
    let uType, mKey, sKey = null, isChar = false;

    if (isP) {
      uType = selectedPlayerUnit;
      if (uType === 'zaku') { mKey = 'machinegun'; isChar = selectedZakuChar; }
      else { mKey = selectedOggoMain; sKey = selectedSubWeapon; }
    } else {
      const useZaku = hasZakuModel && (i === 1 || i === 2 || i === 4 || (selectedPlayerUnit === 'oggo' && i === 3));
      if (useZaku) {
        uType = 'zaku'; mKey = 'machinegun';
        isChar = (i === 1 && !(selectedPlayerUnit === 'zaku' && selectedZakuChar));
      } else {
        uType = 'oggo'; mKey = oggoMains[i % 2]; sKey = oggoSubs[Math.floor(i / 2) % 2];
      }
    }
    tasks.push(spawnUnitAsync('zeon', uType, mKey, sKey, pos, isP, isChar));
  }

  for (let i = 0; i < 6; i++) {
    const isP = (!flagshipIsPlayer && playerTeam === 'fed' && i === 0);
    const pos = new THREE.Vector3((i - 2.5) * 52, (Math.random() - 0.5) * 65, -200 - (i % 2) * 38);
    let uType, mKey;

    if (isP) {
      uType = selectedPlayerUnit;
      mKey = uType === 'gundam' ? 'beamrifle' : (uType === 'gm' ? 'spraygun' : selectedBallMain);
    } else if (i === 1 && hasGundamModel && !(playerTeam === 'fed' && selectedPlayerUnit === 'gundam')) {
      uType = 'gundam';
      mKey = 'beamrifle';
    } else {
      const useGm = hasGmModel && (i === 1 || i === 2 || i === 4 || (selectedPlayerUnit === 'ball' && i === 3));
      if (useGm) { uType = 'gm'; mKey = 'spraygun'; }
      else { uType = 'ball'; mKey = ballMains[i % 2]; }
    }
    tasks.push(spawnUnitAsync('fed', uType, mKey, null, pos, isP, false));
  }

  // 旗艦：各チーム1隻のみ
  for (const type of ['musai', 'salamis']) {
    const z = SHIPS[type].team === 'zeon' ? 310 : -310;
    tasks.push(spawnUnitAsync(SHIPS[type].team, type, null, null, new THREE.Vector3(0, 0, z), selectedPlayerUnit === type, false));
  }

  await Promise.all(tasks);
  playerUnit = units.find(u => u.isPlayer) || units[0];
  rebuildCockpitInterior(playerUnit.team, playerUnit.unitType, playerUnit.isCharCustom);

  yaw = playerUnit.yaw;
  pitch = 0;
  if (isShip(playerUnit)) pitch = -0.12;
  setShipHudMode(isShip(playerUnit));
  prevCamYaw = yaw;
  prevCamPitch = pitch;
  gameState = 'playing';

  const sectorTags = {
    oggo:   'SYS // ZEON MP-02A COMBAT MONITOR [MANUAL AIM]',
    ball:   'SYS // EFF RB-79 COMBAT MONITOR [MANUAL AIM]',
    zaku:   playerUnit.isCharCustom ? 'SYS // ZEON MS-06S CHAR CUSTOM [1.3x THRUST]' : 'SYS // ZEON MS-06F COMBAT MONITOR',
    gm:     'SYS // EFF RGM-79 COMBAT MONITOR [ENERGY SPRAY GUN & SHIELD]',
    gundam: 'SYS // EFF RX-78-2 COMBAT MONITOR [ENERGY BEAM RIFLE & SHIELD]',
    musai:  'SYS // ZEON MUSAI BRIDGE [W/S 前後  A/D 旋回  SPACE 上昇  SHIFT/C 下降]',
    salamis: 'SYS // EFF SALAMIS BRIDGE [W/S 前後  A/D 旋回  SPACE 上昇  SHIFT/C 下降]'
  };
  document.getElementById('hud-sector-tag').innerText = sectorTags[playerUnit.unitType];

  document.getElementById('menu-screen').classList.add('hidden');
  document.getElementById('preview-badge').classList.add('hidden');
  document.getElementById('result-screen').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');

  launchBtn.disabled = false;
  launchBtn.innerText = '出撃する (LAUNCH)';
  updateScorePips();
}

function returnToMenu() {
  if (document.pointerLockElement) document.exitPointerLock();
  clearWorld();
  previewHolder.visible = true;
  rebuildPreviewMesh();
  updatePreviewToggleText();
  gameState = 'menu';
  isSpectating = false;
  spectateTarget = null;
  camera.fov = 58;
  camera.updateProjectionMatrix();
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('result-screen').classList.add('hidden');
  document.getElementById('menu-screen').classList.remove('hidden');
  document.getElementById('preview-badge').classList.remove('hidden');
}

// ==========================================
// 8. 戦闘アクション
// ==========================================
function addParticle(mesh, vel, life, grow = 0, lookCam = false, rotVel = null) {
  if (particles.length > 280) {
    const old = particles.shift();
    scene.remove(old.mesh);
  }
  scene.add(mesh);
  particles.push({ mesh, vel, life, maxLife: life, grow, lookCam, rotVel, isGroup: mesh.isGroup });
}

function triggerThrusterIgnition(unit, isBoost) {
  unit.igniteTimer = isBoost ? 0.26 : 0.18;
  if (unit.isPlayer || unit === spectateTarget) playSound('ignite', 0);
}

function togglePlayerArms(unit) {
  if (!unit.alive) return;
  unit.armsDeployed = !unit.armsDeployed;
  playSound('deploy', 0);
}

function switchMsWeapon(unit, mode) {
  if (!unit || !unit.alive || (unit.unitType !== 'zaku' && unit.unitType !== 'gm' && unit.unitType !== 'gundam')) return;
  if (unit.parts.armR?.broken) return;
  if (unit.weaponMode === mode) return;
  unit.weaponMode = mode;
  unit.tempMeleeSwap = false;
  unit.mainPendingShot = false;
  if (unit.unitType === 'zaku') applyZakuWeaponVisual(unit.visual, mode);
  else if (unit.unitType === 'gm') applyGmWeaponVisual(unit.visual, mode, false);
  else applyGundamWeaponVisual(unit.visual, mode, false);
  if (unit.isPlayer || unit === spectateTarget) playSound('deploy', 0);
}

function rotateUnitDrum(unit, side) {
  if (!unit || !unit.alive || unit.unitType !== 'oggo') return;
  if (side === 'left') unit.drumStepL++;
  else unit.drumStepR++;
  playSound('deploy', unit.isPlayer || unit === spectateTarget ? 0 : unit.pos.distanceTo(camera.position));
}

function setUnitDrumStep(unit, targetModL, targetModR) {
  const curL = ((unit.drumStepL % 4) + 4) % 4;
  const curR = ((unit.drumStepR % 4) + 4) % 4;
  unit.drumStepL += (targetModL - curL + 4) % 4;
  unit.drumStepR += (targetModR - curR + 4) % 4;
}

function getDrumDirInfo(rotRad) {
  const c = Math.cos(rotRad), s = Math.sin(rotRad);
  if (c > 0.5) return { mode: 'front', text: '0°(前)' };
  if (c < -0.5) return { mode: 'rear', text: '180°(後)' };
  if (s > 0.5) return { mode: 'up', text: '+90°(上)' };
  return { mode: 'down', text: '-90°(下)' };
}

function triggerReload(unit, slot) {
  if ((slot === 'main' || slot === 'all') && !unit.mainWp.expendable && !unit.mainWp.energyBased && unit.mainReload <= 0 && unit.mainAmmo < unit.mainWp.mag) {
    unit.mainReload = unit.mainWp.reload;
  }
  if (unit.subWp && !unit.subWp.expendable && (slot === 'sub' || slot === 'all') && unit.subReload <= 0 && unit.subAmmo < unit.subWp.mag) {
    unit.subReload = unit.subWp.reload;
  }
  if (unit.vulcanWp && !unit.vulcanWp.expendable && (slot === 'vulcan' || slot === 'all') && unit.vulcanReload <= 0 && unit.vulcanAmmo < unit.vulcanWp.mag) {
    unit.vulcanReload = unit.vulcanWp.reload;
  }
}

function purgeSubPod(unit) {
  const assembly = unit.visual.subPurgeGroup;
  if (!assembly || !assembly.parent) return;

  unit.mesh.updateMatrixWorld(true);
  const wp = new THREE.Vector3(), wq = new THREE.Quaternion();
  assembly.getWorldPosition(wp);
  assembly.getWorldQuaternion(wq);

  assembly.parent.remove(assembly);
  assembly.position.copy(wp);
  assembly.quaternion.copy(wq);
  scene.add(assembly);

  const right = new THREE.Vector3(Math.cos(unit.yaw), 0, -Math.sin(unit.yaw));
  const fwd = new THREE.Vector3(-Math.sin(unit.yaw), 0, -Math.cos(unit.yaw));
  const ejectVel = unit.vel.clone().addScaledVector(right, -12).addScaledVector(fwd, -4).add(new THREE.Vector3(0, -3.5, 0));

  debrisList.push({ mesh: assembly, vel: ejectVel, rot: new THREE.Vector3(1.5, -2.2, 2.6), life: 6.5, smoking: false });
  unit.visual.subPurgeGroup = null;
  playSound('purge', unit.isPlayer || unit === spectateTarget ? 0 : unit.pos.distanceTo(camera.position));
}

function purgeShield(unit) {
  const sMesh = unit.visual?.shieldMesh;
  if (!sMesh || !sMesh.visible) return;

  unit.mesh.updateMatrixWorld(true);
  sMesh.skeleton.update();

  const srcGeo = sMesh.geometry;
  const idxAttr = srcGeo.index;
  if (!idxAttr) { sMesh.visible = false; return; }

  const bakedGeo = srcGeo.clone();
  const posAttr = bakedGeo.attributes.position;
  const seen = new Set();
  const box = new THREE.Box3();
  const v = new THREE.Vector3();

  for (let i = 0; i < idxAttr.count; i++) {
    const vi = idxAttr.getX(i);
    if (!seen.has(vi)) {
      seen.add(vi);
      sMesh.getVertexPosition(vi, v);
      v.applyMatrix4(sMesh.matrixWorld);
      posAttr.setXYZ(vi, v.x, v.y, v.z);
      box.expandByPoint(v);
    }
  }
  const center = box.getCenter(new THREE.Vector3());
  for (const vi of seen) {
    posAttr.setXYZ(vi, posAttr.getX(vi) - center.x, posAttr.getY(vi) - center.y, posAttr.getZ(vi) - center.z);
  }
  posAttr.needsUpdate = true;
  bakedGeo.computeBoundingBox();
  bakedGeo.computeBoundingSphere();

  const debrisShield = new THREE.Mesh(bakedGeo, sMesh.material);
  debrisShield.position.copy(center);
  scene.add(debrisShield);

  sMesh.visible = false;

  const left = new THREE.Vector3(-Math.cos(unit.yaw), 0, Math.sin(unit.yaw));
  const fwd = new THREE.Vector3(-Math.sin(unit.yaw), 0, -Math.cos(unit.yaw));
  const ejectVel = unit.vel.clone().addScaledVector(left, 14).addScaledVector(fwd, 4).add(new THREE.Vector3(0, 6.0, 0));

  debrisList.push({ mesh: debrisShield, vel: ejectVel, rot: new THREE.Vector3(2.8, -3.4, 2.2), life: 6.0, smoking: true });
}

function getProjColorMat(colorHex) {
  if (!SHARED.projColorMats[colorHex]) {
    SHARED.projColorMats[colorHex] = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
  }
  return SHARED.projColorMats[colorHex];
}

let AA_GEO = null, AA_MAT = null; // THREE の読込後に一度だけ作る
function createProjectileVisual(wp) {
  const g = new THREE.Group();
  if (wp.projType === 'aa') {
    AA_GEO ||= new THREE.BoxGeometry(0.22, 0.22, 3.2);
    AA_MAT ||= new THREE.MeshBasicMaterial({ color: AA.color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    g.add(new THREE.Mesh(AA_GEO, AA_MAT));
  } else if (wp.projType === 'megabeam') {
    for (const [r, color, op] of [[0.22, 0xffffff, 1], [0.55, wp.color, 0.75], [1.1, wp.color, 0.28]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.6, 20, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, -6), addMat(color, op));
      g.add(b);
    }
  } else if (wp.projType === 'beam') {
    const core = new THREE.Mesh(SHARED.projBeamCoreGeo, SHARED.projWhiteMat);
    core.rotation.x = Math.PI / 2;
    const aura = new THREE.Mesh(SHARED.projBeamAuraGeo, SHARED.projBeamAuraMat);
    aura.rotation.x = Math.PI / 2;
    if (wp.dmg >= 80) {
      core.scale.set(1.35, 1.45, 1.35);
      aura.scale.set(1.45, 1.45, 1.45);
    }
    g.add(core, aura);
  } else if (wp.projType === 'vulcan') {
    const slug = new THREE.Mesh(SHARED.projVulcanGeo, SHARED.projVulcanMat);
    slug.rotation.x = Math.PI / 2;
    g.add(slug);
  } else if (wp.projType === 'sturm') {
    const sf = createSturmfaustPropMesh();
    const flame = new THREE.Mesh(SHARED.jetCone, SHARED.projFlameOrange);
    flame.rotation.x = -Math.PI / 2; flame.scale.set(1.2, 1.8, 1.2); flame.position.z = 1.55;
    g.add(sf, flame);
  } else if (wp.projType === 'rocket') {
    const body = new THREE.Mesh(SHARED.projRocketBodyGeo, SHARED.silver); body.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(SHARED.projRocketHeadGeo, SHARED.warheadRed); head.rotation.x = -Math.PI / 2; head.position.z = -0.64;
    const flame = new THREE.Mesh(SHARED.jetCone, SHARED.projFlameAmber); flame.rotation.x = -Math.PI / 2; flame.position.z = 0.85;
    g.add(body, head, flame);
  } else if (wp.projType === 'bazooka') {
    const shell = new THREE.Mesh(SHARED.projBazookaShellGeo, SHARED.darkSteel); shell.rotation.x = Math.PI / 2;
    const warhead = new THREE.Mesh(SHARED.projBazookaHeadGeo, SHARED.warheadOrange); warhead.rotation.x = -Math.PI / 2; warhead.position.z = -0.75;
    const flame = new THREE.Mesh(SHARED.jetCone, SHARED.projFlameBazooka); flame.rotation.x = -Math.PI / 2; flame.scale.set(1.3, 1.7, 1.3); flame.position.z = 1.25;
    g.add(shell, warhead, flame);
  } else if (wp.projType === 'cannon') {
    const core = new THREE.Mesh(SHARED.projCannonCoreGeo, SHARED.projWhiteMat); core.scale.set(1, 1, 2.2);
    const aura = new THREE.Mesh(SHARED.jetCone, getProjColorMat(wp.color)); aura.rotation.x = -Math.PI / 2; aura.scale.set(1.3, 2.2, 1.3); aura.position.z = 1.0;
    g.add(core, aura);
  } else {
    const tip = new THREE.Mesh(SHARED.projTracerTipGeo, SHARED.projWhiteMat); tip.position.z = -0.7;
    const tail = new THREE.Mesh(SHARED.projTracerTailGeo, getProjColorMat(wp.color)); tail.rotation.x = Math.PI / 2; tail.position.z = 0.4;
    g.add(tip, tail);
  }
  return g;
}

function spawnMuzzleFlash(worldPos, color, wp, dir, backPosWorld) {
  if (wp.projType === 'beam' || wp.projType === 'vulcan') return;

  if (wp.projType === 'cannon' && dir) {
    const blastGroup = new THREE.Group();
    blastGroup.position.copy(worldPos);
    blastGroup.lookAt(worldPos.clone().add(dir));

    const sScale = wp.barrels === 2 ? 0.52 : 0.68;
    const outerBlast = new THREE.Mesh(
      SHARED.geoBallBlastEffect,
      new THREE.MeshBasicMaterial({ color: 0xff4f7b, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    outerBlast.rotation.x = Math.PI / 2;
    outerBlast.scale.setScalar(sScale);
    const innerBulb = new THREE.Mesh(SHARED.sphereLow, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
    innerBulb.scale.set(0.32 * sScale, 0.32 * sScale, 0.44 * sScale);
    innerBulb.position.z = 0.30 * sScale;
    blastGroup.add(outerBlast, innerBulb);
    addParticle(blastGroup, new THREE.Vector3(), 0.075, 0);

    const ring = new THREE.Mesh(SHARED.ringGeo, new THREE.MeshBasicMaterial({ color: 0xe6f2ff, side: THREE.DoubleSide, transparent: true, opacity: 0.45 }));
    ring.position.copy(worldPos); ring.lookAt(camera.position); ring.scale.setScalar(0.35 * sScale);
    addParticle(ring, dir.clone().multiplyScalar(5), 0.18, 4.5 * sScale, true);
    spawnSmokePuff(worldPos, 0.38 * sScale, 0xdce4ee);
    return;
  }

  const fg = new THREE.Group();
  fg.position.copy(worldPos);
  fg.lookAt(worldPos.clone().add(dir));

  const star = new THREE.Mesh(SHARED.flashStar, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 }));
  star.scale.setScalar(wp.projType === 'tracer' ? 0.26 : 0.60);
  star.rotation.z = Math.random() * 3;
  const cone = new THREE.Mesh(SHARED.jetCone, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 }));
  cone.rotation.x = Math.PI / 2;
  const coneScale = wp.projType === 'tracer' ? 0.52 : 1.30;
  cone.scale.set(coneScale, coneScale * 1.25, coneScale);
  cone.position.z = 0.35 * coneScale;
  fg.add(star, cone);
  addParticle(fg, new THREE.Vector3(), wp.projType === 'tracer' ? 0.045 : 0.075, wp.projType === 'tracer' ? 1.2 : 3.2);

  if (wp.projType === 'tracer') { if (Math.random() < 0.30) spawnSmokePuff(worldPos, 0.18, 0x9aa2ab); }
  else spawnSmokePuff(worldPos, 0.45, 0xd8dfe6);

  if (wp.backblast && backPosWorld) {
    const bb = new THREE.Mesh(SHARED.jetCone, new THREE.MeshBasicMaterial({ color: 0xff8c42, transparent: true, opacity: 0.68 }));
    bb.position.copy(backPosWorld); bb.lookAt(backPosWorld.clone().sub(dir)); bb.rotateX(Math.PI / 2); bb.scale.set(1.2, 1.7, 1.2);
    addParticle(bb, dir.clone().multiplyScalar(-18), 0.12, 2.2);
    for (let s = 0; s < 2; s++) {
      spawnSmokePuff(backPosWorld.clone().addScaledVector(dir, -s * 0.4), 0.45 + Math.random() * 0.2, 0xb8c0c8, dir.clone().multiplyScalar(-10 - s * 4));
    }
  }
}

function fireSlot(unit, slot, aimPoint) {
  if (!unit.alive) return;

  if (slot === 'vulcan') {
    if (unit.parts.head?.broken) return;
    const wp = unit.vulcanWp;
    if (!wp || unit.vulcanCd > 0 || unit.vulcanAmmo <= 0) return;
    unit.vulcanAmmo = Math.max(0, unit.vulcanAmmo - 2);
    unit.vulcanCd = wp.fireRate;
    unit.visual.vulcanFlashTimer = 1.0;

    unit.mesh.updateMatrixWorld(true);
    playSound(wp.sound, unit.isPlayer || unit === spectateTarget ? 0 : unit.pos.distanceTo(camera.position));

    unit.visual.vulcanMuzzles.forEach(muzzleObj => {
      const muzzlePos = new THREE.Vector3();
      muzzleObj.getWorldPosition(muzzlePos);
      const dir = aimPoint.clone().sub(muzzlePos).normalize();
      dir.x += (Math.random() - 0.5) * wp.spread;
      dir.y += (Math.random() - 0.5) * wp.spread;
      dir.z += (Math.random() - 0.5) * wp.spread;
      dir.normalize();

      const mesh = createProjectileVisual(wp);
      mesh.position.copy(muzzlePos);
      mesh.lookAt(muzzlePos.clone().add(dir));
      scene.add(mesh);

      projectiles.push({
        mesh, pos: mesh.position, vel: dir.multiplyScalar(wp.speed),
        owner: unit, team: unit.team, wp, life: wp.range / wp.speed, smokeTimer: 0
      });
    });
    return;
  }

  const isMain = (slot === 'main');
  if (isMain && unit.parts.armR?.broken) return;
  if (!isMain && unit.parts.armL?.broken) return;

  const wp = isMain ? unit.mainWp : unit.subWp;
  if (!wp) return;

  if (isMain && (unit.unitType === 'zaku' || unit.unitType === 'gm' || unit.unitType === 'gundam')) {
    if (unit.weaponMode === 'melee' || unit.isGuarding) return;
  }

  const barrelCount = isMain ? (wp.barrels || 1) : 1;

  if (isMain) {
    if (wp.energyBased) {
      if (unit.mainOverheated || unit.mainCd > 0 || unit.mainEnergy <= 0) return;
      unit.mainEnergy = Math.max(0, unit.mainEnergy - wp.energyCost);
      unit.mainCd = wp.fireRate;
      unit.mainEnergyDelay = wp.regenDelay;
      unit.mainPendingShot = false;
      if (unit.mainEnergy <= 0) {
        unit.mainOverheated = true;
        unit.mainReload = wp.overheatTime;
      }
    } else {
      if (unit.mainCd > 0 || unit.mainReload > 0) return;
      if (unit.mainAmmo <= 0) { triggerReload(unit, 'main'); return; }
      unit.mainAmmo = Math.max(0, unit.mainAmmo - barrelCount);
      unit.mainCd = wp.fireRate;
      unit.mainPendingShot = false;
      if (unit.mainAmmo === 0) triggerReload(unit, 'main');
    }

    if (unit.unitType === 'ball') unit.recoil = unit.mainKey === 'twincannon' ? 0.35 : 1.0;
    if (unit.unitType === 'zaku' || unit.unitType === 'gm' || unit.unitType === 'gundam') {
      unit.recoil = 1.0;
      unit.visual.flashTimer = 1.0;
    }
  } else {
    if (unit.subPurged || unit.subCd > 0 || unit.subReload > 0 || unit.subAmmo <= 0) return;
    unit.subAmmo--;
    unit.subCd = wp.fireRate;
    updateSubWeaponVisuals(unit);

    if (unit.subAmmo === 0 && wp.expendable) {
      unit.subPurged = true;
      if (wp.purgeOnEmpty) setTimeout(() => { if (gameState === 'playing') purgeSubPod(unit); }, 90);
    } else if (unit.subAmmo === 0 && !wp.expendable) {
      triggerReload(unit, 'sub');
    }
  }

  unit.mesh.updateMatrixWorld(true);
  const muzzles = isMain ? unit.visual.mainMuzzles : [unit.visual.subMuzzle];
  let backPos = null;
  if (wp.backblast) {
    const backObj = isMain ? unit.visual.mainBackBlast : unit.visual.subBackBlast;
    if (backObj) { backPos = new THREE.Vector3(); backObj.getWorldPosition(backPos); }
  }

  playSound(wp.sound, unit.isPlayer || unit === spectateTarget ? 0 : unit.pos.distanceTo(camera.position));

  const right = new THREE.Vector3(Math.cos(unit.yaw), 0, -Math.sin(unit.yaw));
  const drumRot = unit.unitType === 'oggo' ? (isMain ? unit.drumRotR : unit.drumRotL) : 0;
  const dirMode = unit.unitType === 'oggo' ? getDrumDirInfo(drumRot).mode : 'front';

  muzzles.forEach((muzzleObj, idx) => {
    const muzzlePos = new THREE.Vector3();
    muzzleObj.getWorldPosition(muzzlePos);

    let dir;
    if (unit.unitType === 'oggo' && dirMode !== 'front') {
      const qWorld = new THREE.Quaternion();
      const pivot = isMain ? unit.visual.sidePivots.right : unit.visual.sidePivots.left;
      pivot.getWorldQuaternion(qWorld);
      const barrelForward = new THREE.Vector3(0, 0, -1).applyQuaternion(qWorld).normalize();
      if (!unit.isPlayer && aimPoint) {
        const toTarget = aimPoint.clone().sub(muzzlePos).normalize();
        dir = barrelForward.dot(toTarget) > 0.88 ? toTarget : barrelForward;
      } else {
        dir = barrelForward;
      }
    } else {
      const targetPt = aimPoint.clone();
      if (muzzles.length === 2) targetPt.addScaledVector(right, (idx === 0 ? -0.55 : 0.55));
      dir = targetPt.sub(muzzlePos).normalize();
    }

    dir.x += (Math.random() - 0.5) * wp.spread;
    dir.y += (Math.random() - 0.5) * wp.spread;
    dir.z += (Math.random() - 0.5) * wp.spread;
    dir.normalize();

    if (unit.unitType === 'oggo' || unit.unitType === 'ball') {
      spawnMuzzleFlash(muzzlePos, wp.color, wp, dir, idx === 0 ? backPos : null);
    }

    const mesh = createProjectileVisual(wp);
    mesh.position.copy(muzzlePos);
    mesh.lookAt(muzzlePos.clone().add(dir));
    scene.add(mesh);

    projectiles.push({
      mesh, pos: mesh.position, vel: dir.multiplyScalar(wp.speed),
      owner: unit, team: unit.team, wp, life: wp.range / wp.speed, smokeTimer: 0
    });
  });
}

function updateSubWeaponVisuals(unit) {
  if (!unit.visual.subVisibles || unit.visual.subVisibles.length === 0) return;
  unit.visual.subVisibles.forEach((mesh, idx) => { mesh.visible = (idx < unit.subAmmo); });
}

function triggerMelee(unit) {
  if (!unit.alive || unit.meleeCooldown > 0 || unit.isGuarding) return;

  const isArmlessTackle = (unit.unitType === 'zaku' || unit.unitType === 'gm' || unit.unitType === 'gundam')
    ? Boolean(unit.parts.armR?.broken)
    : (unit.unitType === 'ball' ? Boolean(unit.parts.armL?.broken) : Boolean(unit.parts.armR?.broken && unit.parts.armL?.broken));

  unit.armsDeployed = true;
  unit.meleeCooldown = 1.25;
  unit.meleeAnim = 0.68;

  if (unit.meleeComboTimer > 0) unit.slashPattern = (unit.slashPattern + 1) % 4;
  else unit.slashPattern = (unit.slashPattern + 1 + Math.floor(Math.random() * 3)) % 4;
  unit.meleeComboTimer = 2.6;

  if (!isArmlessTackle && (unit.unitType === 'zaku' || unit.unitType === 'gm' || unit.unitType === 'gundam') && unit.weaponMode === 'gun') {
    unit.tempMeleeSwap = true;
    if (unit.unitType === 'zaku') applyZakuWeaponVisual(unit.visual, 'melee');
    else if (unit.unitType === 'gm') applyGmWeaponVisual(unit.visual, 'melee', true);
    else applyGundamWeaponVisual(unit.visual, 'melee', true);
  }

  let forward = new THREE.Vector3(
    -Math.sin(unit.yaw) * Math.cos(unit.pitch),
    Math.sin(unit.pitch),
    -Math.cos(unit.yaw) * Math.cos(unit.pitch)
  ).normalize();

  if (unit.unitType === 'oggo') {
    const dirL = new THREE.Vector3(0, Math.sin(unit.drumRotL), -Math.cos(unit.drumRotL));
    const dirR = new THREE.Vector3(0, Math.sin(unit.drumRotR), -Math.cos(unit.drumRotR));
    const sumArm = dirL.add(dirR);
    if (sumArm.lengthSq() > 0.05) {
      sumArm.normalize();
      if (sumArm.z >= -0.5) forward = sumArm.applyQuaternion(unit.mesh.quaternion).normalize();
    }
  }

  const mobMul = getMobilityPenalty(unit);
  const lungeSpeed = (unit.slashPattern === 2 && !isArmlessTackle ? 38 : 32) * mobMul;
  unit.vel.addScaledVector(forward, lungeSpeed * unit.speedMult);
  playSound('melee', unit.isPlayer ? 0 : unit.pos.distanceTo(camera.position));

  const meleeDmg = isArmlessTackle ? 95 : (unit.unitType === 'gundam' ? 245 : (unit.unitType === 'gm' ? 215 : (unit.unitType === 'zaku' ? 220 : 165)));
  const viaName = isArmlessTackle ? '体当たりタックル' : ((unit.unitType === 'gm' || unit.unitType === 'gundam') ? 'ビーム・サーベル' : (unit.unitType === 'zaku' ? 'ヒート・ホーク' : 'マニピュレーター格闘'));
  const slashColor = isArmlessTackle ? 0xff9f43 : ((unit.unitType === 'gm' || unit.unitType === 'gundam') ? 0xff44ee : 0xffd166);

  units.forEach(target => {
    if (!target.alive || target.team === unit.team) return;
    const toTarget = target.pos.clone().sub(unit.pos);
    const dist = surfaceDistance(target, unit.pos);
    if (dist < 21) {
      const dot = toTarget.normalize().dot(forward);
      if (dot > (isShip(target) ? 0.0 : 0.35) || dist < 9.0) {
        const hitPos = isShip(target) ? unit.pos.clone().addScaledVector(forward, 3) : unit.pos.clone().lerp(target.pos, 0.5);
        const hbs = getUnitPartHitboxes(target);
        let hitPart = 'core', bestD = Infinity;
        for (const hb of hbs) {
          const d = hb.c.distanceTo(hitPos);
          if (d < bestD) { bestD = d; hitPart = hb.key; }
        }
        applyDamage(target, meleeDmg, unit, viaName, hitPos, false, hitPart);
        if (!isShip(target)) target.vel.copy(forward).multiplyScalar(30);
        spawnExplosion(hitPos, 6.5, slashColor);
      }
    }
  });
}

function spawnShieldHitEffect(pos) {
  const ring = new THREE.Mesh(
    SHARED.ringGeo,
    new THREE.MeshBasicMaterial({ color: 0x5cb8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
  );
  ring.position.copy(pos); ring.lookAt(camera.position); ring.scale.setScalar(1.3);
  addParticle(ring, new THREE.Vector3(), 0.20, 7.0, true);

  for (let i = 0; i < 5; i++) {
    const dir = new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).normalize();
    const sp = new THREE.Mesh(SHARED.sparkLine, new THREE.MeshBasicMaterial({ color: 0x88ddff, transparent: true, opacity: 0.9 }));
    sp.position.copy(pos); sp.lookAt(pos.clone().add(dir));
    addParticle(sp, dir.multiplyScalar(20), 0.22, 0);
  }
}

function applyDamage(target, amount, attacker, viaWeapon, impactPos = null, isSplash = false, hitPart = 'core') {
  if (!target.alive) return;

  if (target.isPlayer && !isSpectating) {
    cockpitHitShake = Math.min(1.5, cockpitHitShake + Math.min(1.0, amount / 90));
  }

  if ((target.unitType === 'gm' || target.unitType === 'gundam') && target.guardBlend > 0.40 && !target.shieldBroken && !target.parts.armL?.broken && target.shieldHp > 0) {
    const fwd = new THREE.Vector3(-Math.sin(target.yaw), 0, -Math.cos(target.yaw));
    const srcPos = impactPos || (attacker ? attacker.pos : null);
    let isFront = true;
    if (srcPos) {
      const toSrc = srcPos.clone().sub(target.pos);
      if (toSrc.lengthSq() > 0.01) isFront = toSrc.normalize().dot(fwd) > 0.12;
    }

    if (isFront) {
      const isMeleeHit = viaWeapon.includes('格闘') || viaWeapon.includes('ホーク') || viaWeapon.includes('サーベル') || viaWeapon.includes('タックル');
      const absorbRatio = isSplash ? 0.70 : (isMeleeHit ? 0.65 : 0.90);
      const absorbed = Math.min(target.shieldHp, amount * absorbRatio);
      const bleed = Math.max(0, amount - absorbed);

      target.shieldHp -= absorbed;
      const hitPt = target.pos.clone().addScaledVector(fwd, 2.3);
      spawnShieldHitEffect(hitPt);
      playSound('shield', target.isPlayer || target === spectateTarget ? 0 : target.pos.distanceTo(camera.position));

      if (target.shieldHp <= 0) {
        target.shieldHp = 0;
        target.shieldBroken = true;
        target.isGuarding = false;
        purgeShield(target);
        spawnExplosion(hitPt, 6.8, 0x5cb8ff);
        playSound('explosion', target.isPlayer || target === spectateTarget ? 0 : target.pos.distanceTo(camera.position));
      }
      if (attacker && attacker.isPlayer && !isSpectating) showHitMarker();
      amount = bleed;
      if (amount <= 0.1) return;
    }
  }

  let coreDamage = amount;
  if (hitPart && hitPart !== 'core' && target.parts && target.parts[hitPart]) {
    const partObj = target.parts[hitPart];
    if (!partObj.broken) {
      partObj.hp -= amount;
      coreDamage = amount * 0.72;
      if (partObj.hp <= 0) applyPartBreakEffects(target, hitPart);
    }
  } else if (isSplash && target.parts) {
    ['head', 'armR', 'armL', 'legR', 'legL'].forEach(pk => {
      const po = target.parts[pk];
      if (po && !po.broken) {
        po.hp -= amount * 0.35;
        if (po.hp <= 0) applyPartBreakEffects(target, pk);
      }
    });
  }

  target.hp -= coreDamage;
  if (attacker && attacker.isPlayer && !isSpectating) {
    stats.damage += Math.round(coreDamage);
    showHitMarker();
    playSound('hit', 0);
  }
  if (target.hp <= 0) {
    target.hp = 0; target.alive = false; target.dying = true; target.dyingTimer = isShip(target) ? 3.2 : 0.85;
    target.dyingSpin = new THREE.Vector3((Math.random()-0.5)*5.5, (Math.random()-0.5)*5.5, (Math.random()-0.5)*5.5);

    if (isShip(target)) target.dyingSpin.multiplyScalar(0.04);
    spawnExplosion(target.pos, 9, 0xff9f43);
    addKillFeed(attacker, target, viaWeapon);
    if (attacker && attacker.isPlayer) stats.kills++;
    if (target.isPlayer) stats.deaths++;
    updateScorePips();
    checkTeamVictory();
  }
}

function spawnExplosion(pos, scale, color, isBigKill = false) {
  const core = new THREE.Mesh(SHARED.sphereLow, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
  core.position.copy(pos); core.scale.setScalar(scale * 0.42);
  addParticle(core, new THREE.Vector3(), 0.13, scale * 3.2);

  [1, 2].forEach(idx => {
    const ring = new THREE.Mesh(SHARED.ringGeo, new THREE.MeshBasicMaterial({ color: idx === 1 ? 0xffe299 : 0xff984d, side: THREE.DoubleSide, transparent: true, opacity: 0.82 }));
    ring.position.copy(pos); ring.lookAt(camera.position); ring.scale.setScalar(scale * (idx === 1 ? 0.25 : 0.15));
    addParticle(ring, new THREE.Vector3(), 0.24 + idx * 0.08, scale * (idx === 1 ? 3.0 : 2.0), true);
  });

  const count = isBigKill ? 28 : Math.min(16, Math.floor(scale * 1.1));
  for (let i = 0; i < count; i++) {
    const isSmoke = i % 3 === 0;
    const fireColor = i % 2 === 0 ? color : 0xffca45;
    const smokeColor = i % 6 === 0 ? 0x2a2d33 : 0x454952;
    const mesh = new THREE.Mesh(
      isSmoke ? SHARED.smokePoly : SHARED.sphereLow,
      new THREE.MeshBasicMaterial({ color: isSmoke ? smokeColor : fireColor, transparent: true, opacity: isSmoke ? 0.70 : 0.88 })
    );
    mesh.position.copy(pos).add(new THREE.Vector3((Math.random()-0.5)*scale*0.25, (Math.random()-0.5)*scale*0.25, (Math.random()-0.5)*scale*0.25));
    mesh.scale.setScalar(0.32 + Math.random() * (scale * 0.15));
    const speed = scale * (isSmoke ? 1.4 : 2.3);
    addParticle(mesh, new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).multiplyScalar(speed), (isSmoke ? 0.8 : 0.36) + Math.random() * 0.35, isSmoke ? 2.0 : 0.75, false, new THREE.Vector3(Math.random()*3, Math.random()*3, 0));
  }

  const sparkCount = isBigKill ? 18 : Math.min(9, Math.floor(scale * 0.65));
  for (let s = 0; s < sparkCount; s++) {
    const dir = new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).normalize();
    const spark = new THREE.Mesh(SHARED.sparkLine, new THREE.MeshBasicMaterial({ color: s % 2 === 0 ? 0xffe47a : 0xff7b3b, transparent: true, opacity: 0.92 }));
    spark.position.copy(pos); spark.lookAt(pos.clone().add(dir));
    addParticle(spark, dir.multiplyScalar(scale * (3.6 + Math.random() * 2.3)), 0.30 + Math.random() * 0.22, 0);
  }
}

function spawnKillDebris(unit) {
  let mat = SHARED.oggoSub;
  if (unit.unitType === 'ball') mat = SHARED.ballBlue;
  else if (unit.unitType === 'zaku') mat = new THREE.MeshStandardMaterial({ color: unit.isCharCustom ? 0xb5444c : 0x4f784d, roughness: 0.65 });
  else if (unit.unitType === 'gm') mat = new THREE.MeshStandardMaterial({ color: 0xd0d8de, roughness: 0.6 });
  else if (unit.unitType === 'gundam') mat = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.45 });

  for (let i = 0; i < 14; i++) {
    const mesh = new THREE.Mesh(SHARED.boxDebris, unit.unitType === 'ball' && i % 3 === 0 ? SHARED.ballMaroon : mat);
    mesh.position.copy(unit.pos); mesh.scale.setScalar(0.75 + Math.random() * 1.15);
    scene.add(mesh);
    debrisList.push({
      mesh, vel: new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).multiplyScalar(36),
      rot: new THREE.Vector3((Math.random()-0.5)*7, (Math.random()-0.5)*7, (Math.random()-0.5)*7), life: 3.0, smoking: i < 5
    });
  }
}

function spawnSmokePuff(pos, size = 0.45, color = 0xc2c9d1, vel = null) {
  const mesh = new THREE.Mesh(SHARED.smokePoly, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.52 }));
  mesh.position.copy(pos); mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); mesh.scale.setScalar(size);
  addParticle(mesh, vel || new THREE.Vector3((Math.random()-0.5)*1.8, (Math.random()-0.5)*1.8, (Math.random()-0.5)*1.8), 0.6 + Math.random() * 0.25, 1.5, false, new THREE.Vector3(Math.random()*2, Math.random()*2, 0));
}

function showHitMarker() {
  const el = document.getElementById('hit-marker');
  el.style.opacity = '1';
  setTimeout(() => { el.style.opacity = '0'; }, 100);
}

function addKillFeed(attacker, target, via) {
  const feed = document.getElementById('kill-feed');
  const div = document.createElement('div');
  div.className = 'kill-msg';
  const aName = attacker ? attacker.name : 'デブリ';
  const aCol = attacker ? (attacker.team === 'zeon' ? '#e6c86e' : '#69c7ff') : '#aaa';
  const tCol = target.team === 'zeon' ? '#e6c86e' : '#69c7ff';
  div.innerHTML = `<span style="color:${aCol}">${aName}</span> [${via}] → <span style="color:${tCol}">${target.name}</span>`;
  feed.prepend(div);
  if (feed.children.length > 5) feed.lastChild.remove();
}

function updateScorePips() {
  const zDiv = document.getElementById('zeon-pips'), fDiv = document.getElementById('fed-pips');
  zDiv.innerHTML = ''; fDiv.innerHTML = '';
  units.filter(u => u.team === 'zeon').forEach(u => {
    const d = document.createElement('div'); d.className = 'pip ' + (u.alive ? 'zeon' : 'dead') + (isShip(u) ? ' flagship' : ''); zDiv.appendChild(d);
  });
  units.filter(u => u.team === 'fed').forEach(u => {
    const d = document.createElement('div'); d.className = 'pip ' + (u.alive ? 'fed' : 'dead') + (isShip(u) ? ' flagship' : ''); fDiv.appendChild(d);
  });
}

function cycleSpectateTarget() {
  const allies = units.filter(u => u.team === playerTeam && u.alive);
  if (allies.length === 0) return;
  const idx = allies.indexOf(spectateTarget);
  spectateTarget = allies[(idx + 1) % allies.length];
  document.getElementById('spectate-banner').innerText =
    `SPECTATING [CPU操作観戦]: ${spectateTarget.name} // 左クリックで次の味方機へ`;
}

function checkTeamVictory() {
  const zeonAlive = units.filter(u => u.team === 'zeon' && u.alive);
  const fedAlive = units.filter(u => u.team === 'fed' && u.alive);

  if (zeonAlive.length === 0 || fedAlive.length === 0) {
    const playerWon = (playerTeam === 'zeon' && zeonAlive.length > 0) || (playerTeam === 'fed' && fedAlive.length > 0);
    setTimeout(() => endGame(playerWon, zeonAlive.length, fedAlive.length), 1800);
    return;
  }

  if (playerUnit && !playerUnit.alive && !isSpectating) {
    const allies = units.filter(u => u.team === playerTeam && u.alive);
    if (allies.length > 0) {
      document.getElementById('center-notice').innerText = "自機大破！ 味方機（CPU）の戦闘を観戦します...";
      setTimeout(() => {
        if (gameState !== 'playing') return;
        const aliveAllies = units.filter(u => u.team === playerTeam && u.alive);
        if (aliveAllies.length === 0) return;
        isSpectating = true; spectateTarget = aliveAllies[0];
        if (document.pointerLockElement) document.exitPointerLock();
        document.getElementById('center-notice').innerText = "";
        document.getElementById('pointer-prompt').style.display = 'none';
        document.getElementById('spectate-banner').style.display = 'block';
        document.getElementById('spectate-banner').innerText =
          `SPECTATING [CPU操作観戦]: ${spectateTarget.name} // 左クリックで次の味方機へ`;
      }, 1500);
    }
  } else if (isSpectating && spectateTarget && !spectateTarget.alive) {
    setTimeout(() => { if (gameState === 'playing' && isSpectating) cycleSpectateTarget(); }, 1000);
  }
}

function endGame(won, zCount, fCount) {
  if (gameState !== 'playing') return;
  gameState = 'result';
  if (document.pointerLockElement) document.exitPointerLock();
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('result-screen').classList.remove('hidden');

  const title = document.getElementById('result-title');
  title.innerText = won ? "MISSION COMPLETE - VICTORY" : "MISSION FAILED - DEFEAT";
  title.style.color = won ? "#a8e063" : "#ff6b6b";
  document.getElementById('result-desc').innerText = `残存機数：ジオン軍 ${zCount}機 vs 連邦軍 ${fCount}機`;
  document.getElementById('result-stats').innerHTML =
    `撃墜数：<b>${stats.kills} 機</b><br>総与ダメージ：<b>${stats.damage}</b><br>被撃墜数：<b>${stats.deaths} 回</b>`;
}

// ==========================================
// 9. エイム調整・統一推力物理・CPU戦術AI
// ==========================================
function getManualAimPoint(camPos, camDir, unit) {
  let minT = isShip(unit) ? 430 : 275, onEnemy = false, hitEnemy = null;
  const selfDepth = unit.pos.clone().sub(camPos).dot(camDir);
  const minCheckT = Math.max(8, selfDepth + (isShip(unit) ? 30 : 4.5));

  for (const obs of obstacles) {
    const toObs = obs.pos.clone().sub(camPos), t = toObs.dot(camDir);
    if (t > minCheckT && t < minT && (toObs.lengthSq() - t * t) < obs.radius * obs.radius) minT = t;
  }

  let bestAimPos = null;
  for (const enemy of units) {
    if (!enemy.alive || enemy.team === unit.team) continue;
    const hbs = getUnitPartHitboxes(enemy);
    for (const hb of hbs) {
      const toPart = hb.c.clone().sub(camPos), t = toPart.dot(camDir), rCheck = hb.r + 0.45;
      if (t > minCheckT && t < minT && (toPart.lengthSq() - t * t) < rCheck * rCheck) {
        minT = t;
        onEnemy = true;
        hitEnemy = enemy;
        bestAimPos = isShip(enemy) ? camPos.clone().addScaledVector(camDir, t) : hb.c.clone();
      }
    }
  }
  isAimOnTarget = onEnemy;
  aimedEnemyUnit = hitEnemy;
  return bestAimPos || camPos.clone().addScaledVector(camDir, minT);
}

function getOggoThrustSummary(u) {
  const dirL = new THREE.Vector3(0, Math.sin(u.drumRotL), -Math.cos(u.drumRotL));
  const dirR = new THREE.Vector3(0, Math.sin(u.drumRotR), -Math.cos(u.drumRotR));
  const net = dirL.clone().add(dirR);
  if (net.length() < 0.35) {
    if (Math.abs(dirL.z) > 0.5 && Math.abs(dirR.z) > 0.5) return { text: '前後両対応 (50%/50%)', col: '#f5b942' };
    return { text: '推力相殺 (アポジのみ)', col: '#ff6b57' };
  }
  if (net.z < -1.4) return { text: '前方推進 (100%)', col: '#6ee87a' };
  if (net.z > 1.4)  return { text: '後方推進 (100%)', col: '#ff9f43' };
  if (net.y > 1.4)  return { text: '上昇推進 (100%)', col: '#5cb8ff' };
  if (net.y < -1.4) return { text: '下降推進 (100%)', col: '#5cb8ff' };
  if (net.z < -0.5) return { text: '斜め前方推進', col: '#a8e063' };
  if (net.z > 0.5)  return { text: '斜め後方推進', col: '#f5b942' };
  return { text: '偏向推進', col: '#f5b942' };
}

function hasClearLineOfSight(fromPos, toPos) {
  const dir = toPos.clone().sub(fromPos), dist = dir.length();
  if (dist < 1) return true;
  dir.divideScalar(dist);
  for (const obs of obstacles) {
    const toObs = obs.pos.clone().sub(fromPos), t = toObs.dot(dir);
    if (t > 0 && t < dist && (toObs.lengthSq() - t * t) < (obs.radius * 0.95) ** 2) return false;
  }
  return true;
}

function applyDirectionalThrusterMove(u, moveInput, wantBoost, dt) {
  const mobMul = getMobilityPenalty(u);
  const guardScale = ((u.unitType === 'gm' || u.unitType === 'gundam') && u.isGuarding) ? 0.62 : 1.0;
  const baseAccel = UNIFIED_BASE_ACCEL * u.speedMult * guardScale * mobMul;
  const boostMult = UNIFIED_BOOST_MULT;

  if (u.unitType !== 'oggo') {
    const isMoving = moveInput.lengthSq() > 0.0001;
    const canBoost = wantBoost && !u.isGuarding && u.boost > 2 && isMoving;
    u.isBoostingNow = canBoost;

    if ((isMoving && !u.wasMoving) || (canBoost && !u.wasBoosting)) triggerThrusterIgnition(u, canBoost);
    u.wasMoving = isMoving; u.wasBoosting = canBoost;

    const drainScale = (u.parts.legL?.broken || u.parts.legR?.broken) ? 1.25 : 1.0;
    if (canBoost) {
      u.boost = Math.max(0, u.boost - UNIFIED_BOOST_DRAIN * drainScale * dt);
      u.thrustIntensity = 1.45 * u.speedMult * mobMul;
    } else {
      u.boost = Math.min(100, u.boost + UNIFIED_BOOST_REGEN * dt);
      u.thrustIntensity = isMoving ? 0.78 * guardScale * u.speedMult * mobMul : 0;
    }
    u.thrustIntensityL = u.thrustIntensity;
    u.thrustIntensityR = u.thrustIntensity;

    if (isMoving) {
      const accel = canBoost ? baseAccel * boostMult : baseAccel;
      u.vel.addScaledVector(moveInput.clone().normalize(), accel * dt * 1.85);
    }
    return;
  }

  const thrustLocalL = new THREE.Vector3(0, Math.sin(u.drumRotL), -Math.cos(u.drumRotL));
  const thrustLocalR = new THREE.Vector3(0, Math.sin(u.drumRotR), -Math.cos(u.drumRotR));

  let effectiveMove = moveInput.clone();
  if (effectiveMove.lengthSq() < 0.0001 && wantBoost && u.boost > 2) {
    const netLocal = new THREE.Vector3();
    if (!u.parts.armL?.broken) netLocal.add(thrustLocalL);
    if (!u.parts.armR?.broken) netLocal.add(thrustLocalR);
    if (netLocal.lengthSq() > 0.1) effectiveMove = netLocal.normalize().applyQuaternion(u.mesh.quaternion);
  }

  const isMoving = effectiveMove.lengthSq() > 0.0001;
  if (!isMoving) {
    u.isBoostingNow = false; u.wasMoving = false; u.wasBoosting = false;
    u.boost = Math.min(100, u.boost + UNIFIED_BOOST_REGEN * dt);
    u.thrustIntensity = 0; u.thrustIntensityL = 0; u.thrustIntensityR = 0;
    return;
  }

  const moveDirWorld = effectiveMove.clone().normalize();
  const invQuat = u.mesh.quaternion.clone().invert();
  const localMove = moveDirWorld.clone().applyQuaternion(invQuat);

  const alignL = !u.parts.armL?.broken ? Math.max(0, localMove.dot(thrustLocalL)) : 0;
  const alignR = !u.parts.armR?.broken ? Math.max(0, localMove.dot(thrustLocalR)) : 0;
  const activeL = alignL > 0.28 ? alignL : 0;
  const activeR = alignR > 0.28 ? alignR : 0;
  const mainThrustCount = (activeL > 0 ? 1 : 0) + (activeR > 0 ? 1 : 0);

  const canBoost = wantBoost && u.boost > 2 && mainThrustCount > 0;
  u.isBoostingNow = canBoost;

  if ((mainThrustCount > 0 && !u.wasMoving) || (canBoost && !u.wasBoosting)) triggerThrusterIgnition(u, canBoost);
  u.wasMoving = mainThrustCount > 0; u.wasBoosting = canBoost;

  if (canBoost) u.boost = Math.max(0, u.boost - UNIFIED_BOOST_DRAIN * dt);
  else u.boost = Math.min(100, u.boost + UNIFIED_BOOST_REGEN * dt);

  const flameMult = canBoost ? 1.55 : 0.78;
  u.thrustIntensityL = activeL > 0 ? flameMult * (0.45 + 0.55 * activeL) : 0;
  u.thrustIntensityR = activeR > 0 ? flameMult * (0.45 + 0.55 * activeR) : 0;
  u.thrustIntensity = Math.max(u.thrustIntensityL, u.thrustIntensityR);

  if (activeL > 0) {
    const worldPushL = thrustLocalL.clone().applyQuaternion(u.mesh.quaternion).normalize();
    const powerL = (canBoost ? baseAccel * boostMult : baseAccel) * 0.5 * activeL;
    u.vel.addScaledVector(worldPushL, powerL * dt * 1.85);
  }
  if (activeR > 0) {
    const worldPushR = thrustLocalR.clone().applyQuaternion(u.mesh.quaternion).normalize();
    const powerR = (canBoost ? baseAccel * boostMult : baseAccel) * 0.5 * activeR;
    u.vel.addScaledVector(worldPushR, powerR * dt * 1.85);
  }

  const apogeeLocal = new THREE.Vector3(
    localMove.x * 0.62,
    localMove.y * (mainThrustCount > 0 ? 0.20 : 0.42),
    localMove.z * (mainThrustCount > 0 ? 0.08 : 0.16)
  );
  u.vel.addScaledVector(apogeeLocal.applyQuaternion(u.mesh.quaternion), baseAccel * dt * 1.85);
}

function updatePlayerInput(dt) {
  if (isSpectating) return;
  const u = playerUnit;
  if (!u || !u.alive) return;

  if (keys['ArrowLeft']) yaw += 1.65 * dt;
  if (keys['ArrowRight']) yaw -= 1.65 * dt;
  if (keys['ArrowUp']) pitch = Math.min(1.25, pitch + 1.25 * dt);
  if (keys['ArrowDown']) pitch = Math.max(-1.25, pitch - 1.25 * dt);

  if (isShip(u)) { updatePlayerShip(u, dt); return; }
  u.yaw = yaw; u.pitch = pitch;

  if (u.unitType === 'gm' || u.unitType === 'gundam') {
    u.isGuarding = !u.shieldBroken && !u.parts.armL?.broken && Boolean(mouseDownRight || keys['KeyE']);
    u.isVulcanFiring = !u.parts.head?.broken && Boolean(keys['KeyV']);
  } else {
    u.isGuarding = false; u.isVulcanFiring = false;
  }

  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = new THREE.Vector3();

  if (keys['KeyW']) move.add(forward);
  if (keys['KeyS']) move.sub(forward);
  if (keys['KeyD']) move.add(right);
  if (keys['KeyA']) move.sub(right);
  if (keys['Space']) move.y += 1;
  if (keys['KeyC']) move.y -= 1;

  const wantBoost = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
  applyDirectionalThrusterMove(u, move, wantBoost, dt);
}

function updateCameraAndFire(dt, nowSec) {
  const camUnit = isSpectating ? spectateTarget : playerUnit;
  if (!camUnit) return;
  camUnit.mesh.updateMatrixWorld(true);

  const viewYaw = isSpectating ? camUnit.yaw : yaw;
  const viewPitch = isSpectating ? camUnit.pitch * 0.65 : pitch;

  const targetFov = (cameraMode === 'cockpit')
    ? ((!isSpectating && camUnit.isBoostingNow) ? 67 : 62)
    : ((!isSpectating && camUnit.isBoostingNow) ? 64 : 58);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();
  }

  const isMs = (camUnit.unitType === 'zaku' || camUnit.unitType === 'gm' || camUnit.unitType === 'gundam');
  const right = new THREE.Vector3(Math.cos(viewYaw), 0, -Math.sin(viewYaw));
  const camAimDir = new THREE.Vector3(
    -Math.sin(viewYaw) * Math.cos(viewPitch),
    Math.sin(viewPitch),
    -Math.cos(viewYaw) * Math.cos(viewPitch)
  ).normalize();

  let camPos;
  if (cameraMode === 'cockpit') {
    let localEye;
    if (isShip(camUnit)) {
      const e = SHIPS[camUnit.unitType].eye;
      camUnit.visual.model.updateWorldMatrix(true, false);
      localEye = camUnit.mesh.worldToLocal(camUnit.visual.model.localToWorld(new THREE.Vector3(e[0], e[1], e[2])));
    } else if (isMs) {
      localEye = camUnit.parts.head?.broken
        ? new THREE.Vector3(0, 1.05, -1.02)
        : new THREE.Vector3(0, 2.38, -0.52);
    } else if (camUnit.unitType === 'oggo') {
      localEye = new THREE.Vector3(0, 0.35, -1.08);
    } else {
      localEye = new THREE.Vector3(0, 0.21, -1.46);
    }
    camPos = camUnit.mesh.localToWorld(localEye);
    camera.position.copy(camPos);

    if (camUnit.alive) {
      camUnit.mesh.visible = true;
      camera.rotation.order = 'YXZ';
      camera.rotation.set(viewPitch, viewYaw, camUnit.tiltRoll * 0.32);
    } else {
      camUnit.mesh.visible = false;
      camera.quaternion.copy(camUnit.mesh.quaternion);
    }

    const dYaw = viewYaw - prevCamYaw;
    const dPitch = viewPitch - prevCamPitch;
    prevCamYaw = viewYaw;
    prevCamPitch = viewPitch;

    updateCockpitVisuals(camUnit, dt, nowSec, {
      dYaw: camUnit.alive ? dYaw : (camUnit.dyingSpin ? camUnit.dyingSpin.y * 0.015 : 0),
      dPitch: camUnit.alive ? dPitch : (camUnit.dyingSpin ? camUnit.dyingSpin.x * 0.015 : 0),
      moveFwd: (camUnit.alive && !isSpectating ? ((keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0)) : 0),
      moveSide: (camUnit.alive && !isSpectating ? ((keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0)) : 0),
      fireMain: (camUnit.alive && !isSpectating && mouseDownLeft && camUnit.weaponMode === 'gun' && !camUnit.parts.armR?.broken)
    });
  } else {
    if (camUnit.alive || camUnit.dying) camUnit.mesh.visible = true;
    const ship = isShip(camUnit) ? SHIPS[camUnit.unitType] : null;
    const camDist = ship ? ship.camDist : (isSpectating ? (isMs ? 17.5 : 14.0) : (isMs ? 15.5 : 12.4));
    const camUp   = ship ? ship.camUp : (isSpectating ? (isMs ? 4.6 : 3.5) : (isMs ? 4.1 : 3.0));
    const camRight = ship ? 0 : (isSpectating ? 2.2 : 2.4);
    camPos = camUnit.pos.clone()
      .addScaledVector(camAimDir, -camDist)
      .add(new THREE.Vector3(0, camUp, 0))
      .addScaledVector(right, camRight);

    camera.position.copy(camPos);
    camera.lookAt(camPos.clone().addScaledVector(camAimDir, 200));
  }

  camera.updateMatrixWorld(true);
  updateSpaceEnvironment(camUnit.pos);

  if (isSpectating || !camUnit.alive) { isAimOnTarget = false; aimedEnemyUnit = null; return; }

  const manualAimPoint = getManualAimPoint(camPos, camAimDir, camUnit);
  if (isShip(camUnit)) { updatePlayerShipFire(camUnit, manualAimPoint, dt); return; }
  const wantMainFire = camUnit.mainWp.semiAuto ? camUnit.mainPendingShot : mouseDownLeft;
  if (wantMainFire && camUnit.weaponMode === 'gun') fireSlot(camUnit, 'main', manualAimPoint);
  if (camUnit.unitType === 'oggo' && (mouseDownRight || keys['KeyE']) && camUnit.subWp) fireSlot(camUnit, 'sub', manualAimPoint);
  if ((camUnit.unitType === 'gm' || camUnit.unitType === 'gundam') && camUnit.isVulcanFiring) fireSlot(camUnit, 'vulcan', manualAimPoint);
}

function updateSpaceEnvironment(centerPos) {
  if (starField) starField.position.copy(centerPos);
  if (!dustGeo) return;
  const posAttr = dustGeo.attributes.position, half = DUST_RANGE * 0.5;
  for (let i = 0; i < DUST_COUNT; i++) {
    let x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
    if (x - centerPos.x > half) x -= DUST_RANGE; else if (x - centerPos.x < -half) x += DUST_RANGE;
    if (y - centerPos.y > half) y -= DUST_RANGE; else if (y - centerPos.y < -half) y += DUST_RANGE;
    if (z - centerPos.z > half) z -= DUST_RANGE; else if (z - centerPos.z < -half) z += DUST_RANGE;
    posAttr.setXYZ(i, x, y, z);
  }
  posAttr.needsUpdate = true;
}

function updateAI(u, dt) {
  if (!u.alive || u.isPlayer) return;
  if (isShip(u)) { updateShipAI(u, dt); return; }

  if (u.hp < u.prevHp) {
    u.prevHp = u.hp;
    if (u.aiEvadeTimer <= 0) {
      u.aiEvadeTimer = 1.0 + Math.random() * 0.6;
      u.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
      u.aiVertDir = Math.random() < 0.5 ? 1 : -1;
      u.aiDodgeBoost = 1.0;
      if ((u.unitType === 'gm' || u.unitType === 'gundam') && !u.shieldBroken && !u.parts.armL?.broken && Math.random() < 0.55) u.aiGuardTimer = 0.65;
    }
  }
  if (u.aiEvadeTimer > 0) u.aiEvadeTimer -= dt;
  if (u.aiGuardTimer > 0) u.aiGuardTimer -= dt;

  u.aiBurstTimer -= dt;
  if (u.aiBurstTimer <= 0) {
    u.aiBurstActive = !u.aiBurstActive;
    u.aiBurstTimer = u.aiBurstActive ? (0.70 + Math.random() * 0.65) : (0.35 + Math.random() * 0.45);
  }

  u.aiAimTimer -= dt;
  if (u.aiAimTimer <= 0) {
    u.aiAimTimer = 0.45 + Math.random() * 0.55;
    const headMul = u.parts.head?.broken ? 2.6 : 1.0;
    const errMag = (2.6 + Math.random() * 2.8) * headMul;
    u.aiAimOffset.set(
      (Math.random() - 0.5) * errMag * 2,
      (Math.random() - 0.5) * errMag * 1.4,
      (Math.random() - 0.5) * errMag * 2
    );
  }

  u.aiTimer -= dt;
  if (u.aiTimer <= 0 || !u.aiTarget || !u.aiTarget.alive) {
    u.aiTimer = 1.4 + Math.random() * 1.4;
    if (Math.random() < 0.65) u.aiStrafeDir *= -1;
    if (Math.random() < 0.55) u.aiVertDir *= -1;
    u.aiDodgeBoost = Math.random() < 0.55 ? 1.0 : 0.0;

    let best = null, bestScore = Infinity;
    for (const other of units) {
      if (!other.alive || other.team === u.team) continue;
      let sc = surfaceDistance(other, u.pos) + (isShip(other) ? 40 : 0);
      if (!hasClearLineOfSight(u.pos, other.pos)) sc += 80;
      if (other.hp < other.maxHp * 0.45) sc -= 30;
      let allyFocus = 0;
      for (const ally of units) {
        if (ally.alive && ally !== u && ally.team === u.team && ally.aiTarget === other) allyFocus++;
      }
      sc += allyFocus * 48;
      if (sc < bestScore) { bestScore = sc; best = other; }
    }
    u.aiTarget = best;
  }

  const target = u.aiTarget;
  if (!target) return;

  const dist = surfaceDistance(target, u.pos);
  const clearLOS = hasClearLineOfSight(u.pos, target.pos);

  const mainBroken = Boolean(u.parts.armR?.broken);
  const meleeEngageDist = mainBroken ? 75 : (u.aiAggressive ? 44 : 32);
  const wantMeleeEngage = (dist < meleeEngageDist) && u.meleeCooldown <= 0 && (u.hp > u.maxHp * 0.25 || mainBroken) && clearLOS;

  if (u.unitType === 'zaku' || u.unitType === 'gm' || u.unitType === 'gundam') {
    if (wantMeleeEngage && !mainBroken && u.weaponMode !== 'melee') {
      switchMsWeapon(u, 'melee');
    } else if (!mainBroken && ((!wantMeleeEngage && dist > 42) || u.meleeCooldown > 0.4) && u.weaponMode !== 'gun') {
      switchMsWeapon(u, 'gun');
    }
  } else {
    if (wantMeleeEngage || dist < 34) u.armsDeployed = true;
    else if (dist > 56) u.armsDeployed = false;
  }

  const isLongRange = (u.mainKey === 'cannon' || u.mainKey === 'bazooka' || u.mainKey === 'beamrifle');
  let idealMin = wantMeleeEngage ? 12 : (u.mainKey === 'beamrifle' ? 92 : (isLongRange ? 115 : (u.unitType === 'gm' ? 65 : 70)));
  let idealMax = wantMeleeEngage ? 18 : (u.mainKey === 'beamrifle' ? 160 : (isLongRange ? 185 : (u.unitType === 'gm' ? 110 : 118)));
  if (!wantMeleeEngage && !mainBroken && u.hp < u.maxHp * 0.35) { idealMin += 30; idealMax += 35; }

  const mainUnavailable = mainBroken || u.mainOverheated || u.mainReload > 0.8;
  if (u.unitType === 'gm' || u.unitType === 'gundam') {
    u.isGuarding = !u.shieldBroken && !u.parts.armL?.broken && !wantMeleeEngage && (u.aiGuardTimer > 0 || (mainUnavailable && dist < 110));
    u.isVulcanFiring = !u.parts.head?.broken && !u.isGuarding && !wantMeleeEngage && clearLOS && dist < 125 && (u.aiBurstActive || u.mainOverheated || mainBroken) && u.vulcanAmmo > 0;
  }
  if (u.unitType === 'oggo') {
    if (!wantMeleeEngage && dist < idealMin - 18 && (u.hp < u.maxHp * 0.45 || u.aiEvadeTimer > 0)) { u.aiMode = 'escape'; setUnitDrumStep(u, 0, 2); }
    else if (!wantMeleeEngage && dist < idealMin - 4) { u.aiMode = 'pullback'; setUnitDrumStep(u, 2, 0); }
    else { u.aiMode = 'front'; setUnitDrumStep(u, 0, 0); }
  }

  const timeToHit = dist / u.mainWp.speed;
  const distScale = THREE.MathUtils.clamp(dist / 130, 0.35, 1.4);
  const leadPos = target.pos.clone()
    .addScaledVector(target.vel, timeToHit * 0.68)
    .addScaledVector(u.aiAimOffset, distScale);
  const toTargetDir = target.pos.clone().sub(u.pos).normalize();

  const desiredForwardDir = (u.unitType === 'oggo' && u.aiMode === 'escape') ? toTargetDir.clone().negate() : toTargetDir;
  const targetYaw = Math.atan2(-desiredForwardDir.x, -desiredForwardDir.z);
  let yawDiff = targetYaw - u.yaw;
  while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
  while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
  u.yaw += THREE.MathUtils.clamp(yawDiff, -2.9 * dt, 2.9 * dt);

  const targetPitch = Math.asin(Math.max(-0.85, Math.min(0.85, desiredForwardDir.y)));
  u.pitch += (targetPitch - u.pitch) * Math.min(1, dt * 4.2);

  const right = new THREE.Vector3(Math.cos(u.yaw), 0, -Math.sin(u.yaw));
  const move = new THREE.Vector3();

  if (wantMeleeEngage || mainBroken) {
    move.addScaledVector(toTargetDir, 1.5);
    move.addScaledVector(right, u.aiStrafeDir * 0.35);
  } else {
    if (dist > idealMax) move.addScaledVector(toTargetDir, 1.0);
    else if (dist < idealMin) move.addScaledVector(toTargetDir, -1.35);
    move.addScaledVector(right, u.aiStrafeDir * (u.aiEvadeTimer > 0 ? 1.55 : 1.1));
    move.y += u.aiVertDir * (u.aiEvadeTimer > 0 ? 0.9 : 0.52);
  }

  if (!clearLOS) { move.addScaledVector(right, u.aiStrafeDir * 1.45); move.y += 0.9 * u.aiVertDir; }
  if (!mainBroken && (u.mainReload > 0 || u.mainOverheated) && dist < idealMax) move.addScaledVector(toTargetDir, -0.8);

  for (const obs of obstacles) {
    const toObs = u.pos.clone().sub(obs.pos), dObs = toObs.length(), safeR = obs.radius + 22;
    if (dObs < safeR && dObs > 0.1) move.addScaledVector(toObs.normalize(), ((safeR - dObs) / safeR) * 2.8);
  }
  for (const ally of units) {
    if (!ally.alive || ally === u || ally.team !== u.team) continue;
    const diff = u.pos.clone().sub(ally.pos), dAlly = diff.length();
    if (dAlly < 34 && dAlly > 0.1) move.addScaledVector(diff.normalize(), (34 - dAlly) * 0.14);
  }

  const wantBoost = (u.boost > 22) && (wantMeleeEngage || mainBroken || u.aiEvadeTimer > 0 || u.aiDodgeBoost > 0.5 || dist < idealMin - 12 || !clearLOS);
  applyDirectionalThrusterMove(u, move, wantBoost, dt);

  if (wantMeleeEngage && dist < 17.5 && u.meleeCooldown <= 0 && !u.isGuarding) {
    triggerMelee(u);
  } else if (clearLOS && u.aiBurstActive) {
    const mainMode = u.unitType === 'oggo' ? getDrumDirInfo(u.drumRotR).mode : 'front';
    const subMode = u.unitType === 'oggo' ? getDrumDirInfo(u.drumRotL).mode : 'front';
    const facingTarget = u.aiMode !== 'escape';

    const energySafe = !u.mainWp.energyBased || (!u.mainOverheated && (u.mainEnergy > u.mainWp.energyCost || target.hp < 120));
    const canFireMain = !mainBroken && !u.isGuarding && energySafe && u.weaponMode === 'gun' && ((mainMode === 'front' && facingTarget) || (mainMode === 'rear' && !facingTarget));
    const canFireSub = !u.parts.armL?.broken && ((subMode === 'front' && facingTarget) || (subMode === 'rear' && !facingTarget));

    if (canFireSub && u.subWp && !u.subPurged && u.subAmmo > 0 && dist < u.subWp.range * 0.85 && dist > 35 && Math.random() < 0.022) {
      fireSlot(u, 'sub', target.pos.clone().addScaledVector(target.vel, (dist / u.subWp.speed) * 0.72).add(u.aiAimOffset));
    }
    if (canFireMain && dist < u.mainWp.range * 0.94) {
      fireSlot(u, 'main', leadPos);
    }
    if ((u.unitType === 'gm' || u.unitType === 'gundam') && u.isVulcanFiring && Math.random() < 0.35) {
      fireSlot(u, 'vulcan', leadPos);
    }
  }
}

function updateThrusterFlames(thrusterFlames, intensityL, intensityR = null) {
  const flicker = 0.88 + Math.random() * 0.28;
  thrusterFlames.forEach(tf => {
    const inten = (tf.sideKey === 'left') ? intensityL : (intensityR !== null ? intensityR : intensityL);
    if (inten <= 0.02) { tf.outer.visible = false; tf.inner.visible = false; return; }
    const lenScale = inten * flicker, widthScale = Math.min(1.25, 0.62 + inten * 0.28);
    tf.outer.visible = true; tf.inner.visible = true;
    if (tf.isBallJet) {
      tf.outer.scale.set(widthScale, lenScale, widthScale);
      tf.inner.scale.set(widthScale * 0.55, lenScale * 0.65, widthScale * 0.55);
    } else {
      tf.outer.scale.set(widthScale, lenScale, widthScale);
      tf.inner.scale.set(widthScale * 0.85, lenScale, widthScale * 0.85);
    }
  });
}

function updatePhysicsAndTimers(dt, nowSec) {
  for (const sd of spinDebris) {
    sd.mesh.rotation.x += sd.rot.x * dt; sd.mesh.rotation.y += sd.rot.y * dt; sd.mesh.rotation.z += sd.rot.z * dt;
  }

  const activeCamUnit = isSpectating ? spectateTarget : playerUnit;

  for (let i = units.length - 1; i >= 0; i--) {
    const u = units[i];
    if (u.deathFlashTimer > 0) u.deathFlashTimer = Math.max(0, u.deathFlashTimer - dt);

    if (u.dying) {
      u.dyingTimer -= dt;
      u.mesh.rotation.x += u.dyingSpin.x * dt; u.mesh.rotation.y += u.dyingSpin.y * dt; u.mesh.rotation.z += u.dyingSpin.z * dt;
      if (isShip(u) && Math.random() < 0.3) {
        const hb = getShipHitboxes(u);
        spawnExplosion(hb[Math.floor(Math.random() * hb.length)].c, 7 + Math.random() * 6, 0xff8a2a);
      }
      if (Math.random() < 0.55) {
        const off = new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5);
        if (cameraMode === 'cockpit' && u === activeCamUnit) {
          const cFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
          const flashPos = camera.position.clone().addScaledVector(cFwd, 4.5 + Math.random() * 2.5).add(off.multiplyScalar(2.5));
          spawnSmokePuff(flashPos, 0.85, 0x383b42);
          if (Math.random() < 0.45) spawnExplosion(flashPos, 2.8, 0xffaa44);
        } else {
          spawnSmokePuff(u.pos, 0.75, 0x383b42);
          if (Math.random() < 0.35) spawnExplosion(u.pos.clone().add(off), 2.5, 0xffaa44);
        }
      }
      if (u.dyingTimer <= 0) {
        u.dying = false;
        u.deathFlashTimer = 0.85;
        spawnExplosion(u.pos, 18, 0xff7f24, true); spawnKillDebris(u);
        playSound('explosion', u.pos.distanceTo(camera.position));
        scene.remove(u.mesh);
      }
      continue;
    }
    if (!u.alive) {
      if (cameraMode === 'cockpit' && u === activeCamUnit && u.dyingSpin) {
        u.mesh.rotation.x += u.dyingSpin.x * 0.32 * dt;
        u.mesh.rotation.y += u.dyingSpin.y * 0.32 * dt;
        u.mesh.rotation.z += u.dyingSpin.z * 0.32 * dt;
      }
      continue;
    }

    if (Math.random() < 0.22) {
      for (const pk of ['head', 'armR', 'armL', 'legR', 'legL']) {
        if (u.parts[pk]?.broken && Math.random() < 0.35) {
          const spPos = getPartSocketWorld(u, pk);
          spawnSmokePuff(spPos, 0.30, 0x363940);
          if (Math.random() < 0.25) {
            const dir = new THREE.Vector3(Math.random()-0.5, Math.random()*0.5, Math.random()-0.5).normalize();
            const sp = new THREE.Mesh(SHARED.sparkLine, new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.9 }));
            sp.position.copy(spPos); sp.lookAt(spPos.clone().add(dir)); sp.scale.setScalar(0.5);
            addParticle(sp, dir.multiplyScalar(12), 0.16, 0);
          }
        }
      }
    }

    if (u.mainCd > 0) u.mainCd -= dt;
    if (u.subCd > 0) u.subCd -= dt;
    if (u.vulcanCd > 0) u.vulcanCd -= dt;
    if (u.meleeCooldown > 0) u.meleeCooldown -= dt;
    if (u.meleeComboTimer > 0) u.meleeComboTimer = Math.max(0, u.meleeComboTimer - dt);
    if (u.igniteTimer > 0) u.igniteTimer = Math.max(0, u.igniteTimer - dt);
    if (u.mainPendingShot) {
      u.mainPendingTimer -= dt;
      if (u.mainPendingTimer <= 0) u.mainPendingShot = false;
    }

    if (u.mainWp.energyBased) {
      if (u.mainOverheated) {
        u.mainReload -= dt;
        u.mainEnergy = THREE.MathUtils.clamp((1 - u.mainReload / u.mainWp.overheatTime) * 100, 0, 100);
        if (u.mainReload <= 0) {
          u.mainReload = 0; u.mainOverheated = false; u.mainEnergy = u.mainWp.maxEnergy;
        }
      } else {
        if (u.mainEnergyDelay > 0) u.mainEnergyDelay -= dt;
        else if (u.mainEnergy < u.mainWp.maxEnergy) u.mainEnergy = Math.min(u.mainWp.maxEnergy, u.mainEnergy + u.mainWp.energyRegen * dt);
      }
    } else if (u.mainReload > 0) {
      u.mainReload -= dt;
      if (u.mainReload <= 0) { u.mainReload = 0; u.mainAmmo = u.mainWp.mag; }
    }

    if (u.subReload > 0) { u.subReload -= dt; if (u.subReload <= 0) { u.subReload = 0; u.subAmmo = u.subWp.mag; updateSubWeaponVisuals(u); } }

    if (u.recoil > 0) {
      const recSpeed = (u.unitType === 'ball' && u.mainKey === 'cannon') ? 3.8 : 8.5;
      u.recoil = Math.max(0, u.recoil - dt * recSpeed);
      if (u.unitType === 'ball' && u.visual.cannonRecoilGroup) u.visual.cannonRecoilGroup.position.z = u.recoil * 0.48;
    }

    u.guardBlend = THREE.MathUtils.lerp(u.guardBlend, u.isGuarding ? 1 : 0, Math.min(1, dt * 14));
    u.armDeploy += ((u.armsDeployed ? 1 : 0) - u.armDeploy) * Math.min(1, dt * 6.5);

    if (u.meleeAnim > 0) {
      u.meleeAnim -= dt;
      u.meleePhase = 1 - Math.max(0, u.meleeAnim / 0.68);
      if (u.meleeAnim <= 0) {
        u.meleeAnim = 0; u.meleePhase = 0;
        if (u.tempMeleeSwap) {
          u.tempMeleeSwap = false;
          if (!u.parts.armR?.broken) {
            if (u.unitType === 'zaku') applyZakuWeaponVisual(u.visual, u.weaponMode);
            else if (u.unitType === 'gm') applyGmWeaponVisual(u.visual, u.weaponMode, true);
            else if (u.unitType === 'gundam') applyGundamWeaponVisual(u.visual, u.weaponMode, true);
          }
        }
      }
    } else { u.meleePhase = 0; }

    const igniteBoost = u.thrustIntensity > 0 ? (u.igniteTimer / 0.25) * 0.95 : 0;
    const fL = u.thrustIntensityL > 0 ? u.thrustIntensityL + igniteBoost : 0;
    const fR = u.thrustIntensityR > 0 ? u.thrustIntensityR + igniteBoost : 0;

    const accX = (u.vel.x - u.prevVel.x) / Math.max(dt, 0.005);
    const accY = (u.vel.y - u.prevVel.y) / Math.max(dt, 0.005);
    const accZ = (u.vel.z - u.prevVel.z) / Math.max(dt, 0.005);
    let dYaw = u.yaw - u.prevYaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const yawRate = dYaw / Math.max(dt, 0.005);

    u.prevVel.copy(u.vel); u.prevYaw = u.yaw;

    if (!isShip(u)) u.vel.multiplyScalar(Math.pow(UNIFIED_DRAG_BASE, dt));
    u.pos.addScaledVector(u.vel, dt);
    if (u.pos.length() > MAP_RADIUS) u.pos.setLength(MAP_RADIUS);

    for (const obs of obstacles) {
      const diff = u.pos.clone().sub(obs.pos), dist = diff.length(), minD = obs.radius + (isShip(u) ? 20 : u.hitRadius * 0.85);
      if (dist < minD && dist > 0.001) { u.pos.copy(obs.pos).addScaledVector(diff.normalize(), minD); u.vel.multiplyScalar(0.5); if (isShip(u)) u.shipSpeed *= 0.9; }
    }
    // MS・ポッドは艦の船体をすり抜けない
    if (!isShip(u)) for (const s of units) {
      if (!isShip(s) || !s.alive || s.pos.distanceTo(u.pos) > 55) continue;
      for (const hb of getShipHitboxes(s)) {
        const diff = u.pos.clone().sub(hb.c), d = diff.length(), min = hb.r + 1.5;
        if (d < min && d > 0.001) u.pos.copy(hb.c).addScaledVector(diff, min / d);
      }
    }

    const fwd = new THREE.Vector3(-Math.sin(u.yaw), 0, -Math.cos(u.yaw));
    const rgt = new THREE.Vector3(Math.cos(u.yaw), 0, -Math.sin(u.yaw));
    const localFwdVel = u.vel.dot(fwd), localRgtVel = u.vel.dot(rgt);

    u.tiltRoll  += (THREE.MathUtils.clamp(-localRgtVel * 0.017, -0.42, 0.42) - u.tiltRoll) * Math.min(1, dt * 6.0);
    u.tiltPitch += (THREE.MathUtils.clamp(-localFwdVel * 0.011 + u.vel.y * 0.014, -0.34, 0.34) - u.tiltPitch) * Math.min(1, dt * 6.0);

    u.mesh.rotation.order = 'YXZ';
    u.mesh.rotation.y = u.yaw;
    u.mesh.rotation.x = u.pitch * 0.42 + u.tiltPitch;
    u.mesh.rotation.z = u.tiltRoll;

    if (isShip(u)) {
      u.mesh.rotation.set(0, u.yaw, u.turnRate * 0.25, 'YXZ');
      u.tiltRoll = 0; u.tiltPitch = 0;
      updateShipJets(u, dt);
      updateShipAA(u, dt);
    } else if (u.unitType === 'oggo') {
      u.drumRotL += (u.drumStepL * (Math.PI / 2) - u.drumRotL) * Math.min(1, dt * 9.0);
      u.drumRotR += (-u.drumStepR * (Math.PI / 2) - u.drumRotR) * Math.min(1, dt * 9.0);
      u.visual.sidePivots.left.rotation.x = u.drumRotL;
      u.visual.sidePivots.right.rotation.x = u.drumRotR;
      setOggoArmPose(u.visual.armsControl, u.armDeploy, u.meleePhase);
      updateThrusterFlames(u.visual.thrusterFlames, u.parts.armL?.broken ? 0 : fL, u.parts.armR?.broken ? 0 : fR);
    } else if (u.unitType === 'ball') {
      setBallArmPose(u.visual.ballArms, u.armDeploy, u.meleePhase);
      updateThrusterFlames(u.visual.thrusterFlames, fL, fR);
    } else {
      const accFwd = accX * fwd.x + accZ * fwd.z, accLeft = -(accX * rgt.x + accZ * rgt.z);
      const kAmbac = Math.min(1, dt * 9), kVel = Math.min(1, dt * 8);
      u.visual.ambac.fwd     += (THREE.MathUtils.clamp(accFwd / 35, -1, 1) - u.visual.ambac.fwd) * kAmbac;
      u.visual.ambac.left    += (THREE.MathUtils.clamp(accLeft / 35, -1, 1) - u.visual.ambac.left) * kAmbac;
      u.visual.ambac.up      += (THREE.MathUtils.clamp(accY / 35, -1, 1) - u.visual.ambac.up) * kAmbac;
      u.visual.ambac.yawRate += (THREE.MathUtils.clamp(yawRate / 5, -1, 1) - u.visual.ambac.yawRate) * kAmbac;
      u.visual.localVel.fwd  += (THREE.MathUtils.clamp(localFwdVel / 18, -1.5, 1.5) - u.visual.localVel.fwd) * kVel;
      u.visual.localVel.left += (THREE.MathUtils.clamp(-localRgtVel / 18, -1.5, 1.5) - u.visual.localVel.left) * kVel;
      u.visual.localVel.up   += (THREE.MathUtils.clamp(u.vel.y / 18, -1.5, 1.5) - u.visual.localVel.up) * kVel;

      updateMsAnimation(u.visual, {
        pitch: u.pitch, speed: u.vel.length(),
        weaponMode: u.tempMeleeSwap ? 'melee' : u.weaponMode,
        isFiringMain: !u.parts.armR?.broken && ((u.isPlayer && (mouseDownLeft || u.mainCd > 0.15) && u.weaponMode === 'gun' && !u.mainOverheated) || (!u.isPlayer && u.mainCd > 0)),
        recoil: u.recoil, slashPhase: u.meleePhase, slashPattern: u.slashPattern,
        isGuarding: u.isGuarding, guardBlend: u.guardBlend, isVulcanFiring: u.isVulcanFiring,
        brokenParts: {
          head: Boolean(u.parts.head?.broken),
          armR: Boolean(u.parts.armR?.broken),
          armL: Boolean(u.parts.armL?.broken),
          legR: Boolean(u.parts.legR?.broken),
          legL: Boolean(u.parts.legL?.broken)
        },
        hideHeadForCockpit: (cameraMode === 'cockpit' && u === activeCamUnit),
        thrustL: fL, thrustR: fR
      }, dt, nowSec);
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    const prevPos = p.pos.clone();
    p.pos.addScaledVector(p.vel, dt);

    if (p.wp.smoke) {
      p.smokeTimer -= dt;
      if (p.smokeTimer <= 0) {
        p.smokeTimer = p.wp.projType === 'cannon' ? 0.036 : 0.024;
        const sCol = p.wp.projType === 'cannon' ? 0xffc0d0 : (Math.random() < 0.5 ? 0xd2d8de : 0xa5adb5);
        spawnSmokePuff(p.pos, p.wp.projType === 'sturm' ? 0.58 : (p.wp.projType === 'cannon' ? 0.32 : 0.42), sCol);
      }
    }

    let hit = false, hitT = 2.0, hitUnit = null, hitPart = 'core';
    for (const obs of obstacles) {
      const tObs = segmentSphereHitT(prevPos, p.pos, obs.pos, obs.radius);
      if (tObs >= 0 && tObs < hitT) { hit = true; hitT = tObs; hitUnit = null; }
    }

    const segHalfLen = prevPos.distanceTo(p.pos) * 0.5;
    const segMid = prevPos.clone().lerp(p.pos, 0.5);
    for (const u of units) {
      if (!u.alive || u.team === p.team) continue;
      if (segMid.distanceTo(u.pos) > u.hitRadius + segHalfLen + 1.2) continue;

      const hbs = getUnitPartHitboxes(u);
      for (const hb of hbs) {
        const tU = segmentSphereHitT(prevPos, p.pos, hb.c, hb.r);
        if (tU >= 0 && tU < hitT) { hit = true; hitT = tU; hitUnit = u; hitPart = hb.key; }
      }
    }

    if (!hit && p.life <= 0) { hit = true; hitT = 1.0; }

    if (hit) {
      const hitPos = prevPos.clone().lerp(p.pos, Math.min(1, Math.max(0, hitT)));
      if (p.wp.splash > 0) {
        spawnExplosion(hitPos, p.wp.splash * 0.52, p.wp.color);
        playSound('explosion', hitPos.distanceTo(camera.position));
        for (const u of units) {
          if (!u.alive || u.team === p.team) continue;
          const d = surfaceDistance(u, hitPos);
          if (d < p.wp.splash + (isShip(u) ? 0.5 : u.hitRadius - 3.0)) {
            const ratio = Math.max(0.18, Math.pow(1 - Math.min(1, d / p.wp.splash), 1.15));
            applyDamage(u, p.wp.dmg * ratio, p.owner, p.wp.name, hitPos, true, u === hitUnit ? hitPart : 'core');
          }
        }
      } else {
        if (hitUnit) applyDamage(hitUnit, p.wp.dmg, p.owner, p.wp.name, hitPos, false, hitPart);
        spawnExplosion(hitPos, p.wp.projType === 'beam' ? 2.6 : 1.7, p.wp.color);
      }
      scene.remove(p.mesh); projectiles.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i]; pt.life -= dt;
    pt.mesh.position.addScaledVector(pt.vel, dt);
    if (pt.grow) pt.mesh.scale.addScalar(pt.grow * dt);
    if (pt.rotVel) { pt.mesh.rotation.x += pt.rotVel.x * dt; pt.mesh.rotation.y += pt.rotVel.y * dt; }
    if (pt.lookCam) pt.mesh.lookAt(camera.position);
    const op = Math.max(0, pt.life / pt.maxLife);
    if (pt.isGroup) pt.mesh.children.forEach(ch => { if (ch.material) ch.material.opacity = op; });
    else pt.mesh.material.opacity = op;
    if (pt.life <= 0) { scene.remove(pt.mesh); particles.splice(i, 1); }
  }

  for (let i = debrisList.length - 1; i >= 0; i--) {
    const d = debrisList[i]; d.life -= dt;
    d.mesh.position.addScaledVector(d.vel, dt);
    d.mesh.rotation.x += d.rot.x * dt; d.mesh.rotation.y += d.rot.y * dt; d.mesh.rotation.z += d.rot.z * dt;
    if (d.smoking && Math.random() < 0.25) spawnSmokePuff(d.mesh.position, 0.35, 0x454952);
    if (d.life <= 0) { scene.remove(d.mesh); debrisList.splice(i, 1); }
  }
}

// ==========================================
// 10. HUD・部位ダイアグラム・偏差射撃照準・レーダー
// ==========================================
function drawPartsDiagram(u) {
  const cvs = document.getElementById('parts-canvas');
  if (!cvs) return;
  const ctx = cvs.getContext('2d');
  const w = cvs.width, h = cvs.height;
  ctx.clearRect(0, 0, w, h);

  const partCol = (part) => {
    if (!part) return '#2a3a2e';
    if (part.broken) return '#ff3232';
    const r = part.hp / part.maxHp;
    if (r < 0.35) return '#ff524a';
    if (r < 0.70) return '#f5b942';
    return '#6ee87a';
  };
  const corePart = { hp: u.hp, maxHp: u.maxHp, broken: !u.alive };
  const isPod = (u.unitType === 'oggo' || u.unitType === 'ball');

  ctx.lineWidth = 1.2;
  const box = (x, y, bw, bh, part) => {
    const col = partCol(part);
    ctx.fillStyle = part?.broken ? 'rgba(255,40,40,0.22)' : (col + '33');
    ctx.strokeStyle = col;
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeRect(x, y, bw, bh);
    if (part?.broken) {
      ctx.beginPath(); ctx.moveTo(x + 2, y + 2); ctx.lineTo(x + bw - 2, y + bh - 2);
      ctx.moveTo(x + bw - 2, y + 2); ctx.lineTo(x + 2, y + bh - 2); ctx.stroke();
    }
  };

  if (isPod) {
    box(27, 8, 18, 13, u.parts.head);
    box(21, 24, 30, 32, corePart);
    box(7,  24, 11, 28, u.parts.armR);
    box(54, 24, 11, 28, u.parts.armL);
  } else {
    box(29, 5, 14, 12, u.parts.head);
    box(23, 19, 26, 26, corePart);
    box(9,  19, 11, 26, u.parts.armR);
    box(52, 19, 11, 26, u.parts.armL);
    box(22, 48, 12, 29, u.parts.legR);
    box(38, 48, 12, 29, u.parts.legL);
  }

  const fmtPart = (elId, p) => {
    const el = document.getElementById(elId);
    if (!el || !p) return;
    if (p.broken) { el.innerText = 'DESTROYED'; el.style.color = '#ff4747'; }
    else {
      const pct = Math.ceil((p.hp / p.maxHp) * 100);
      el.innerText = `${pct}%`;
      el.style.color = pct < 35 ? '#ff524a' : (pct < 70 ? '#f5b942' : '#84e874');
    }
  };
  fmtPart('part-head-txt', u.parts.head);
  fmtPart('part-armR-txt', u.parts.armR);
  fmtPart('part-armL-txt', u.parts.armL);
  document.getElementById('part-legR-row').style.display = isPod ? 'none' : 'flex';
  document.getElementById('part-legL-row').style.display = isPod ? 'none' : 'flex';
  if (!isPod) {
    fmtPart('part-legR-txt', u.parts.legR);
    fmtPart('part-legL-txt', u.parts.legL);
  }
}

function drawTacticalHUDCanvas(u, dt) {
  const cvs = document.getElementById('hud-canvas'), ctx = cvs.getContext('2d');
  const w = cvs.width, h = cvs.height, cx = w / 2, cy = h / 2;
  ctx.clearRect(0, 0, w, h);

  // 撃墜時：コックピット視点の爆散フラッシュのみ（警告やクラッシュ文字なし）
  if (!u.alive && !isSpectating) {
    if (cameraMode === 'cockpit' && u.deathFlashTimer > 0) {
      const a = Math.min(0.85, (u.deathFlashTimer / 0.85) * 0.90);
      ctx.fillStyle = u.deathFlashTimer > 0.45 ? `rgba(255, 220, 150, ${a})` : `rgba(255, 110, 40, ${a * 0.8})`;
      ctx.fillRect(0, 0, w, h);
    }
    return;
  }

  const headBroken = Boolean(u.parts.head?.broken);

  if (!isSpectating) {
    const retCol = (isAimOnTarget && !headBroken) ? '#ff524a' : (u.unitType === 'gundam' ? '#7cd4ff' : (u.unitType === 'gm' ? '#ff99eb' : '#f5b942'));
    const ringCol = (isAimOnTarget && !headBroken) ? 'rgba(255, 82, 74, 0.78)' : (cameraMode === 'cockpit' ? 'rgba(120, 235, 210, 0.65)' : 'rgba(165, 235, 130, 0.55)');
    ctx.strokeStyle = ringCol; ctx.lineWidth = cameraMode === 'cockpit' ? 1.5 : 1.2;
    const ringR = cameraMode === 'cockpit' ? 56 : 48;
    ctx.beginPath(); ctx.arc(cx, cy, ringR, -0.8, 0.8); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, ringR, Math.PI - 0.8, Math.PI + 0.8); ctx.stroke();

    ctx.strokeStyle = retCol; ctx.lineWidth = 1.8;
    const gap = 7, len = 18;
    ctx.beginPath();
    ctx.moveTo(cx - gap - len, cy); ctx.lineTo(cx - gap, cy);
    ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + gap + len, cy);
    ctx.moveTo(cx, cy - gap - len); ctx.lineTo(cx, cy - gap);
    ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + gap + len);
    ctx.stroke();

    ctx.fillStyle = (isAimOnTarget && !headBroken) ? '#ff524a' : '#ffffff';
    ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);

    if (cameraMode === 'cockpit' && !isShip(u)) {
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(130, 240, 200, 0.82)';
      ctx.fillText(`SPD ${Math.round(u.vel.length())} m/s`, cx - 145, cy + 4);
      ctx.textAlign = 'right';
      ctx.fillText(`BST ${Math.round(u.boost)}%`, cx + 145, cy + 4);

      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-u.tiltRoll * 1.4);
      ctx.strokeStyle = 'rgba(130, 240, 200, 0.42)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-78, 0); ctx.lineTo(-62, 0); ctx.moveTo(62, 0); ctx.lineTo(78, 0); ctx.stroke();
      ctx.restore();
    }

    if (u.unitType === 'oggo') {
      const mInfo = getDrumDirInfo(u.drumRotR), sInfo = getDrumDirInfo(u.drumRotL);
      if (mInfo.mode !== 'front' || sInfo.mode !== 'front') {
        ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff9f43';
        let label = '';
        if (mInfo.mode !== 'front') label += `MAIN:${mInfo.text}射撃 `;
        if (sInfo.mode !== 'front') label += `SUB:${sInfo.text}射撃`;
        ctx.fillText(label.trim(), cx, cy + 72);
      }
    } else if ((u.unitType === 'gm' || u.unitType === 'gundam') && u.isGuarding) {
      ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#5cb8ff';
      ctx.fillText(`SHIELD GUARDING (${Math.ceil(u.shieldHp)}/${u.shieldMaxHp})`, cx, cy + 72);
    }

    const pitchOffset = (pitch / 1.25) * 80;
    ctx.strokeStyle = 'rgba(160, 230, 130, 0.32)'; ctx.lineWidth = 1; ctx.font = '9px monospace'; ctx.fillStyle = 'rgba(160, 230, 130, 0.55)';
    for (let deg = -30; deg <= 30; deg += 15) {
      const ly = cy + pitchOffset - deg * 2.2;
      if (Math.abs(ly - cy) < 82) {
        const lineW = deg === 0 ? 34 : 16;
        ctx.beginPath(); ctx.moveTo(cx - lineW - 54, ly); ctx.lineTo(cx - 54, ly); ctx.moveTo(cx + 54, ly); ctx.lineTo(cx + lineW + 54, ly); ctx.stroke();
        if (deg !== 0) ctx.fillText(`${deg > 0 ? '+' : ''}${deg}`, cx + lineW + 58, ly + 3);
      }
    }
  }

  if (headBroken && !isSpectating) return;

  let nearestOffscreenEnemy = null, nearestOffscreenDist = Infinity;
  let leadCandidate = aimedEnemyUnit && aimedEnemyUnit.alive ? aimedEnemyUnit : null;
  let bestLeadCenterDist = Infinity;
  const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);

  for (const target of units) {
    if (!target.alive || target === u) continue;
    const dist = target.pos.distanceTo(u.pos), isAlly = target.team === u.team;
    const proj = target.pos.clone().project(camera);
    const onScreen = proj.z < 1 && Math.abs(proj.x) < 0.96 && Math.abs(proj.y) < 0.94;
    if (!onScreen) {
      if (!isAlly && dist < nearestOffscreenDist) { nearestOffscreenDist = dist; nearestOffscreenEnemy = { target, proj, dist }; }
      continue;
    }

    const sx = (proj.x * 0.5 + 0.5) * w, sy = (-proj.y * 0.5 + 0.5) * h;
    if (!isAlly && !aimedEnemyUnit) {
      const dirT = target.pos.clone().sub(camera.position).normalize();
      if (dirT.dot(camFwd) > 0.88) {
        const scD = Math.hypot(sx - cx, sy - cy);
        if (scD < bestLeadCenterDist) { bestLeadCenterDist = scD; leadCandidate = target; }
      }
    }

    const sz = isShip(target) ? 24 : isAlly ? 7 : (target.unitType === 'zaku' || target.unitType === 'gm' || target.unitType === 'gundam' ? 14 : 12);
    ctx.strokeStyle = isAlly ? 'rgba(132, 232, 116, 0.7)' : 'rgba(255, 95, 85, 0.82)';
    ctx.lineWidth = isAlly ? 1.1 : 1.4;
    ctx.strokeRect(sx - sz, sy - sz, sz * 2, sz * 2);

    ctx.fillStyle = isAlly ? '#84e874' : '#ff7b73'; ctx.font = '10px monospace'; ctx.textAlign = 'center';
    ctx.fillText(isShip(target) ? `旗艦 ${Math.round(dist)}m` : `${Math.round(dist)}m`, sx, sy + sz + 12);

    const barW = isShip(target) ? 70 : isAlly ? 24 : 30, barY = sy + sz + 15;
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(sx - barW / 2, barY, barW, 3.5);
    ctx.fillStyle = isAlly ? '#84e874' : '#ff524a'; ctx.fillRect(sx - barW / 2, barY, barW * (target.hp / target.maxHp), 3.5);

    if (!isAlly && (target === aimedEnemyUnit || dist < 160)) {
      const bTags = [];
      if (target.parts.head?.broken) bTags.push('HD');
      if (target.parts.armR?.broken) bTags.push('RA');
      if (target.parts.armL?.broken) bTags.push('LA');
      if (target.parts.legR?.broken || target.parts.legL?.broken) bTags.push('LG');
      if (bTags.length > 0) {
        ctx.fillStyle = '#ffaa44'; ctx.font = 'bold 9px monospace';
        ctx.fillText(`DMG[${bTags.join('/')}]`, sx, sy - sz - 5);
      }
    }
  }

  if (!isSpectating && leadCandidate && u.weaponMode === 'gun' && !u.parts.armR?.broken) {
    const wpSpeed = u.mainWp.speed || 200;
    const dLead = leadCandidate.pos.distanceTo(u.pos);
    if (dLead <= (u.mainWp.range || 260) * 1.1) {
      const tHit = dLead / wpSpeed;
      const leadWorld = leadCandidate.pos.clone().addScaledVector(leadCandidate.vel, tHit);
      const lp = leadWorld.project(camera);
      const tp = leadCandidate.pos.clone().project(camera);
      if (lp.z < 1 && tp.z < 1) {
        const lx = (lp.x * 0.5 + 0.5) * w, ly = (-lp.y * 0.5 + 0.5) * h;
        const tx = (tp.x * 0.5 + 0.5) * w, ty = (-tp.y * 0.5 + 0.5) * h;
        ctx.strokeStyle = 'rgba(255, 225, 90, 0.55)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(lx, ly); ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#ffe15a'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(lx, ly, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(lx - 4, ly); ctx.lineTo(lx + 4, ly); ctx.moveTo(lx, ly - 4); ctx.lineTo(lx, ly + 4); ctx.stroke();
      }
    }
  }

  if (!isSpectating && nearestOffscreenEnemy) {
    const p = nearestOffscreenEnemy.proj;
    let dx = p.x, dy = -p.y;
    if (p.z >= 1) { dx = -dx; dy = -dy; }
    const ang = Math.atan2(dy, dx), indR = Math.min(w, h) * 0.36;
    const ax = cx + Math.cos(ang) * indR, ay = cy + Math.sin(ang) * indR;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(255, 75, 65, 0.88)';
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-7, -7); ctx.lineTo(-4, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ff8a80'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(nearestOffscreenEnemy.dist)}m`, ax, ay + 18);
  }
}

function drawRadar(u, dt) {
  const cvs = document.getElementById('radar-canvas'), ctx = cvs.getContext('2d');
  const w = cvs.width, h = cvs.height, cx = w / 2, cy = h / 2, R = cx - 6, maxRange = MAP_RADIUS;
  radarSweepAngle = (radarSweepAngle + dt * 2.2) % (Math.PI * 2);
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(100, 210, 100, 0.25)'; ctx.lineWidth = 1;
  [0.33, 0.66, 1.0].forEach(ratio => { ctx.beginPath(); ctx.arc(cx, cy, R * ratio, 0, Math.PI * 2); ctx.stroke(); });
  for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * (R - 4), cy + Math.sin(ang) * (R - 4)); ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(cx, 6); ctx.lineTo(cx, h - 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, cy); ctx.lineTo(w - 6, cy); ctx.stroke();

  const sweepGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, R);
  sweepGrad.addColorStop(0, 'rgba(130, 255, 130, 0.02)'); sweepGrad.addColorStop(1, 'rgba(130, 255, 130, 0.16)');
  ctx.fillStyle = sweepGrad; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, radarSweepAngle - 0.55, radarSweepAngle); ctx.closePath(); ctx.fill();

  ctx.strokeStyle = 'rgba(140, 255, 140, 0.5)';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(radarSweepAngle) * R, cy + Math.sin(radarSweepAngle) * R); ctx.stroke();

  ctx.fillStyle = 'rgba(140, 235, 115, 0.1)';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); ctx.closePath(); ctx.fill();

  const cosY = Math.cos(u.yaw), sinY = Math.sin(u.yaw);
  ctx.fillStyle = 'rgba(140, 155, 145, 0.38)';
  for (const obs of obstacles) {
    const dx = obs.pos.x - u.pos.x, dz = obs.pos.z - u.pos.z;
    const rx = dx * cosY - dz * sinY, rz = dx * sinY + dz * cosY;
    const px = cx + (rx / maxRange) * R, py = cy + (rz / maxRange) * R;
    if (Math.hypot(px - cx, py - cy) < R - 2) {
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, (obs.radius / maxRange) * R), 0, Math.PI * 2); ctx.fill();
    }
  }

  for (const target of units) {
    if (!target.alive || target === u) continue;
    const dx = target.pos.x - u.pos.x, dz = target.pos.z - u.pos.z, dy = target.pos.y - u.pos.y;
    const rx = dx * cosY - dz * sinY, rz = dx * sinY + dz * cosY;
    let px = cx + (rx / maxRange) * R, py = cy + (rz / maxRange) * R;
    const dLen = Math.hypot(px - cx, py - cy);
    if (dLen > R - 4) { px = cx + ((px - cx) / dLen) * (R - 4); py = cy + ((py - cy) / dLen) * (R - 4); }
    const isAlly = target.team === u.team;

    if (Math.abs(dy) > 15) {
      const hOff = THREE.MathUtils.clamp(dy * 0.08, -7, 7);
      ctx.strokeStyle = isAlly ? 'rgba(132,232,116,0.5)' : 'rgba(255,90,80,0.5)';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - hOff); ctx.stroke();
    }

    const relYaw = -(target.yaw - u.yaw);
    ctx.save(); ctx.translate(px, py); ctx.rotate(relYaw);
    if (isShip(target)) ctx.scale(1.9, 1.9);
    ctx.fillStyle = isAlly ? '#84e874' : '#ff4747';
    ctx.beginPath(); ctx.moveTo(0, -4.5); ctx.lineTo(3.5, 3.5); ctx.lineTo(0, 1.8); ctx.lineTo(-3.5, 3.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(cx, cy - 5); ctx.lineTo(cx + 4, cy + 4); ctx.lineTo(cx, cy + 2); ctx.lineTo(cx - 4, cy + 4); ctx.closePath(); ctx.fill();
}

function updateHUD(dt) {
  const u = isSpectating ? spectateTarget : playerUnit;
  if (!u) return;

  setShipHudMode(isShip(u));
  if (!isShip(u)) drawPartsDiagram(u);

  document.getElementById('hp-text').innerText = `${Math.ceil(u.hp)} / ${u.maxHp}`;
  document.getElementById('hp-fill').style.width = `${(u.hp / u.maxHp) * 100}%`;

  const shieldBar = document.getElementById('hud-shield-bar');
  if (isShip(u)) {
    shieldBar.classList.add('hidden');
    updateShipHud(u);
    drawTacticalHUDCanvas(u, dt);
    drawGunMarkers(u, document.getElementById('hud-canvas').getContext('2d'));
    drawRadar(u, dt);
    return;
  }
  if (u.unitType === 'gm' || u.unitType === 'gundam') {
    shieldBar.classList.remove('hidden');
    document.getElementById('shield-text').innerText = u.shieldBroken ? 'PURGED (投棄)' : `${Math.ceil(u.shieldHp)} / ${u.shieldMaxHp}`;
    document.getElementById('shield-fill').style.width = `${(u.shieldHp / u.shieldMaxHp) * 100}%`;
    document.getElementById('shield-fill').style.background = u.shieldBroken ? '#ff524a' : '#5cb8ff';
  } else {
    shieldBar.classList.add('hidden');
  }

  document.getElementById('boost-text').innerText = `${Math.round(u.boost)}%`;
  document.getElementById('boost-fill').style.width = `${u.boost}%`;

  const meleeReady = Math.max(0, 1 - u.meleeCooldown / 1.25);
  document.getElementById('melee-fill').style.width = `${meleeReady * 100}%`;
  document.getElementById('melee-text').innerText = meleeReady >= 1 ? 'READY' : 'RECHARGE';

  const armLabel = document.getElementById('hud-arm-label'), armEl = document.getElementById('hud-arm-state');
  const drumRow = document.getElementById('hud-drum-rot-row'), thrustRow = document.getElementById('hud-thrust-row');

  if (u.unitType === 'oggo') {
    armLabel.innerText = 'MANIPULATOR [Q]:';
    armEl.innerText = u.armsDeployed ? 'DEPLOYED (展開中)' : 'STOWED (格納)';
    armEl.style.color = u.armsDeployed ? '#6ee87a' : '#f5b942';
    drumRow.style.display = 'flex'; thrustRow.style.display = 'flex';
    const lInfo = getDrumDirInfo(u.drumRotL), rInfo = getDrumDirInfo(u.drumRotR);
    const drumTxt = document.getElementById('hud-drum-rot-text');
    drumTxt.innerText = `L:${lInfo.text} / R:${rInfo.text}`;
    drumTxt.style.color = (lInfo.mode !== 'front' || rInfo.mode !== 'front') ? '#f5b942' : '#84e874';
    const tSum = getOggoThrustSummary(u), thrustTxt = document.getElementById('hud-thrust-text');
    thrustTxt.innerText = tSum.text; thrustTxt.style.color = tSum.col;
  } else if (u.unitType === 'ball') {
    armLabel.innerText = 'MANIPULATOR [Q]:';
    armEl.innerText = u.parts.armL?.broken ? 'DESTROYED (損壊)' : (u.armsDeployed ? 'COMBAT READY (構え)' : 'STANDBY (待機)');
    armEl.style.color = u.parts.armL?.broken ? '#ff524a' : (u.armsDeployed ? '#6ee87a' : '#f5b942');
    drumRow.style.display = 'none'; thrustRow.style.display = 'none';
  } else if (u.unitType === 'zaku') {
    armLabel.innerText = 'SPEC / THRUST:';
    armEl.innerText = u.isCharCustom ? 'MS-06S CHAR CUSTOM (1.3x)' : 'MS-06F STANDARD (1.0x)';
    armEl.style.color = u.isCharCustom ? '#ff8896' : '#88f5a2';
    drumRow.style.display = 'none'; thrustRow.style.display = 'none';
  } else {
    armLabel.innerText = 'SHIELD STATUS:';
    armEl.innerText = u.shieldBroken ? 'PURGED (破壊投棄)' : (u.isGuarding ? 'GUARDING (防御中)' : 'STANDBY (待機)');
    armEl.style.color = u.shieldBroken ? '#ff524a' : (u.isGuarding ? '#5cb8ff' : '#88f5a2');
    drumRow.style.display = 'none'; thrustRow.style.display = 'none';
  }

  const mainBox = document.getElementById('hud-main-box'), subBox = document.getElementById('hud-sub-box'), vulcanBox = document.getElementById('hud-vulcan-box');
  const mainAmmoEl = document.getElementById('hud-main-ammo'), mainReloadEl = document.getElementById('hud-main-reload');
  const armRBroken = Boolean(u.parts.armR?.broken);

  if (u.unitType === 'zaku' || u.unitType === 'gm' || u.unitType === 'gundam') {
    mainBox.classList.toggle('active-wp', !armRBroken && u.weaponMode === 'gun');
    mainBox.style.opacity = armRBroken ? '0.45' : '1';
    subBox.classList.toggle('active-wp', armRBroken || u.weaponMode === 'melee');
    document.getElementById('hud-main-name').innerText = u.mainWp.name;

    if (armRBroken) {
      document.getElementById('hud-main-tag').innerText = 'MAIN [DISABLED]';
      mainAmmoEl.innerText = 'LOST';
      mainAmmoEl.style.color = '#ff524a';
      mainReloadEl.innerText = 'R-ARM DESTROYED';
      mainReloadEl.style.color = '#ff524a';
    } else if (u.mainWp.energyBased) {
      document.getElementById('hud-main-tag').innerText = 'MAIN [1 / LMB / 単発]';
      mainAmmoEl.innerText = `${Math.ceil(u.mainEnergy)}%`;
      mainAmmoEl.style.color = u.mainOverheated ? '#ff524a' : (u.mainEnergy < 30 ? '#f5b942' : '#7cd4ff');
      if (u.mainOverheated) {
        mainReloadEl.innerText = `ENERGY EMPTY ${u.mainReload.toFixed(1)}s`;
        mainReloadEl.style.color = '#ff6b57';
      } else if (u.mainEnergy < u.mainWp.maxEnergy) {
        mainReloadEl.innerText = u.mainEnergyDelay <= 0 ? 'RECHARGING +' : 'ENERGY STANDBY';
        mainReloadEl.style.color = '#6ee87a';
      } else {
        mainReloadEl.innerText = '';
      }
    } else {
      document.getElementById('hud-main-tag').innerText = 'MAIN [1 / LMB]';
      mainAmmoEl.innerText = `${u.mainAmmo} / ${u.mainWp.mag}`;
      mainAmmoEl.style.color = '#eaffdc';
      mainReloadEl.innerText = u.mainReload > 0 ? `RELOAD ${u.mainReload.toFixed(1)}s` : '';
      mainReloadEl.style.color = '#ff6b57';
    }

    subBox.style.opacity = '1';
    document.getElementById('hud-sub-tag').innerText = armRBroken ? 'TACKLE [F]' : (u.unitType === 'zaku' ? 'MELEE [2 / RMB / F]' : 'MELEE [2 / F]');
    document.getElementById('hud-sub-name').innerText = armRBroken ? '体当たりタックル' : (u.unitType === 'zaku' ? 'ヒート・ホーク' : 'ビーム・サーベル');
    document.getElementById('hud-sub-ammo').innerText = armRBroken ? 'EMERGENCY' : (u.weaponMode === 'melee' ? 'EQUIPPED' : 'QUICK [F]');
    document.getElementById('hud-sub-reload').innerText = '';

    if (u.unitType === 'gm' || u.unitType === 'gundam') {
      vulcanBox.classList.remove('hidden');
      const headDead = Boolean(u.parts.head?.broken);
      vulcanBox.classList.toggle('active-wp', !headDead && u.isVulcanFiring && u.vulcanAmmo > 0);
      vulcanBox.style.opacity = (headDead || u.vulcanAmmo <= 0) ? '0.45' : '1';
      document.getElementById('hud-vulcan-ammo').innerText = headDead ? 'LOST' : `${u.vulcanAmmo} / ${u.vulcanWp.mag}`;
      document.getElementById('hud-vulcan-reload').innerText = headDead ? 'HEAD DESTROYED' : (u.vulcanAmmo <= 0 ? 'EXPENDED (弾切れ)' : 'DISPOSABLE (使い切り)');
    } else {
      vulcanBox.classList.add('hidden');
    }
  } else {
    mainBox.classList.toggle('active-wp', !armRBroken);
    mainBox.style.opacity = armRBroken ? '0.45' : '1';
    subBox.classList.remove('active-wp'); vulcanBox.classList.add('hidden');
    document.getElementById('hud-main-tag').innerText = armRBroken ? 'MAIN [DISABLED]' : 'MAIN [LMB]';
    document.getElementById('hud-main-name').innerText = u.mainWp.name;
    mainAmmoEl.innerText = armRBroken ? 'LOST' : `${u.mainAmmo} / ${u.mainWp.mag}`;
    mainAmmoEl.style.color = armRBroken ? '#ff524a' : '#eaffdc';
    mainReloadEl.innerText = armRBroken ? 'UNIT DESTROYED' : (u.mainReload > 0 ? `RELOAD ${u.mainReload.toFixed(1)}s` : '');
    mainReloadEl.style.color = '#ff6b57';

    if (u.subWp) {
      const armLDead = Boolean(u.parts.armL?.broken);
      subBox.style.opacity = (u.subPurged || armLDead) ? '0.48' : '1';
      document.getElementById('hud-sub-tag').innerText = 'SUB [RMB / E]';
      document.getElementById('hud-sub-name').innerText = u.subWp.name;
      document.getElementById('hud-sub-ammo').innerText = armLDead ? 'LOST' : `${u.subAmmo} / ${u.subWp.mag}`;
      document.getElementById('hud-sub-reload').innerText = armLDead
        ? 'L-UNIT DESTROYED'
        : (u.subPurged ? (u.subWp.purgeOnEmpty ? 'PURGED (投棄済)' : 'EXPENDED (弾切れ)') : (u.subReload > 0 ? `RELOAD ${u.subReload.toFixed(1)}s` : 'DISPOSABLE (使い切り)'));
    } else {
      const armLDead = Boolean(u.parts.armL?.broken);
      subBox.style.opacity = armLDead ? '0.45' : '0.75';
      document.getElementById('hud-sub-tag').innerText = 'MELEE [RMB / E / F]';
      document.getElementById('hud-sub-name').innerText = armLDead ? '体当たりタックル' : 'マニピュレーター格闘';
      document.getElementById('hud-sub-ammo').innerText = meleeReady >= 1 ? 'READY' : 'RECHARGE';
      document.getElementById('hud-sub-reload').innerText = armLDead ? 'ARMS DESTROYED' : '';
    }
  }

  drawTacticalHUDCanvas(u, dt);
  drawRadar(u, dt);
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  const nowSec = now * 0.001;
  lastTime = now;

  if (gameState === 'playing') {
    updatePlayerInput(dt);
    units.forEach(u => updateAI(u, dt));
    updatePhysicsAndTimers(dt, nowSec);
    updateCameraAndFire(dt, nowSec);
    updateHUD(dt);
  } else if (gameState === 'menu') {
    if (!pvDragging) pvRotY += dt * 0.22;
    previewHolder.position.set(2.35, -0.1 + Math.sin(nowSec * 1.2) * 0.08, 0);
    previewHolder.rotation.order = 'YXZ';
    previewHolder.rotation.y = pvRotY;
    previewHolder.rotation.x = pvRotX;
    previewHolder.scale.setScalar(previewVisual && isShipType(previewVisual.unitType) ? 0.085 : 1);

    if (previewVisual) {
      previewArmCurrent += (previewArmTarget - previewArmCurrent) * Math.min(1, dt * 6);
      previewGuardBlend = THREE.MathUtils.lerp(previewGuardBlend, previewGuardState ? 1 : 0, Math.min(1, dt * 10));

      if (previewVisual.unitType === 'oggo') {
        updateThrusterFlames(previewVisual.thrusterFlames, 0.72, 0.72);
        pvDrumRotL += (pvDrumStepL * (Math.PI / 2) - pvDrumRotL) * Math.min(1, dt * 9);
        pvDrumRotR += (-pvDrumStepR * (Math.PI / 2) - pvDrumRotR) * Math.min(1, dt * 9);
        previewVisual.sidePivots.left.rotation.x = pvDrumRotL;
        previewVisual.sidePivots.right.rotation.x = pvDrumRotR;
        setOggoArmPose(previewVisual.armsControl, previewArmCurrent, 0);
      } else if (previewVisual.unitType === 'ball') {
        updateThrusterFlames(previewVisual.thrusterFlames, 0.72, 0.72);
        setBallArmPose(previewVisual.ballArms, previewArmCurrent, 0);
      } else if (!isShipType(previewVisual.unitType)) {
        updateMsAnimation(previewVisual, {
          pitch: 0, speed: 4.5, weaponMode: previewWeaponMode,
          isFiringMain: false, recoil: 0, slashPhase: 0, slashPattern: 0,
          isGuarding: previewGuardState, guardBlend: previewGuardBlend,
          isVulcanFiring: false, thrustL: 0.75, thrustR: 0.75
        }, dt, nowSec);
      }
    }
    camera.position.set(0, 0.45, pvDist);
    camera.lookAt(0.75, -0.1, 0);
  }

  renderer.clear();
  renderer.render(scene, camera);
  if (gameState === 'playing' && cameraMode === 'cockpit' && cockpitScene && cockpitCamera && !isShip(isSpectating ? spectateTarget : playerUnit)) {
    renderer.clearDepth();
    renderer.render(cockpitScene, cockpitCamera);
  }
}

window.bootGame = function () {
  initThree();
  lastTime = performance.now();
  requestAnimationFrame(animate);
};
