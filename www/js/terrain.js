// APEX OVERLAND 4x4 — Multi-Biome Terrain, Wet Highway, Guardrails & World Props
// ----- Open-World Multi-Biome Terrain -----
const WORLD_SIZE = 960;
const HALF_WORLD = WORLD_SIZE / 2;

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function getZoneWeights(x, z) {
  const dc = Math.hypot(x + 88, z - 46);
  const city = 1 - smoothstep(42, 68, dc);
  const dm = Math.hypot(x, z + 115);
  const mtn = 1 - smoothstep(55, 130, dm);
  const dj = Math.hypot(x - 62, z - 12);
  const jungle = 1 - smoothstep(56, 108, dj);
  const dh = Math.hypot(x - 16, z);
  const hub = 1 - smoothstep(10, 26, dh);
  return { city, mtn, jungle, hub };
}

// FastNoiseLite-style seeded 2D value noise + FBM + Ridged multifractal
function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7 + 42.0) * 43758.5453123;
  return n - Math.floor(n);
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function fbm(x, z) {
  let sum = 0, amp = 0.5, freq = 1.0;
  for (let i = 0; i < 4; i++) { sum += vnoise(x * freq, z * freq) * amp; freq *= 2.04; amp *= 0.5; }
  return sum * 2 - 1;
}
function ridged(x, z) {
  let sum = 0, amp = 0.6, freq = 1.0;
  for (let i = 0; i < 3; i++) {
    const n = 1.0 - Math.abs(vnoise(x * freq, z * freq) * 2 - 1);
    sum += n * n * amp; freq *= 2.1; amp *= 0.48;
  }
  return sum;
}

function getTerrainHeight(x, z) {
  const { city, mtn, jungle, hub } = getZoneWeights(x, z);
  const base = fbm(x * 0.014, z * 0.014) * 5.2 + fbm(x * 0.042, z * 0.042) * 1.1;
  const ridge = ridged(x * 0.018 + 3.1, z * 0.018 - 1.7) * 24.0 * mtn;
  const jBump = fbm(x * 0.05, z * 0.05) * 1.2 * jungle;
  let h = base + ridge + jBump;

  const onEW = Math.abs(z) < 8.5 && x > -120 && x < 410;
  const onNorth = Math.abs(x - Math.sin(z * 0.035) * 18) < 7.0 && z < 10 && z > -180;
  if (onEW) h *= 0.14;
  else if (onNorth) h *= 0.72;

  const flat = Math.max(city, hub * 0.9);
  h = h * (1 - flat);

  // Smooth rolling outer hills (NO ugly vertical box cliff wall!)
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge > HALF_WORLD - 110) {
    const rt = smoothstep(HALF_WORLD - 110, HALF_WORLD, edge);
    h += rt * 14 * (0.5 + 0.5 * Math.sin(x * 0.025 + z * 0.02));
  }
  return h;
}

function getCurrentZone(x, z) {
  const { city, mtn, jungle } = getZoneWeights(x, z);
  if (city > 0.45) return "CITY";
  if (mtn > 0.35) return "MOUNTAINS";
  if (jungle > 0.28) return "JUNGLE";
  return "CROSSROADS";
}

const detailTex = makeTerrainDetailTexture();
const SEG = 112;
const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, SEG, SEG);
terrainGeo.rotateX(-Math.PI / 2);
const posAttr = terrainGeo.attributes.position;
const colors = new Float32Array(posAttr.count * 3);
const cTmp = new THREE.Color();

for (let i = 0; i < posAttr.count; i++) {
  const vx = posAttr.getX(i), vz = posAttr.getZ(i);
  const vy = getTerrainHeight(vx, vz);
  posAttr.setY(i, vy);

  const { city, mtn, jungle } = getZoneWeights(vx, vz);
  const isRoadEW = Math.abs(vz) < 5.0 && vx > -108 && vx < 375;
  const isNorth = Math.abs(vx - Math.sin(vz * 0.035) * 18) < 4.2 && vz < 8 && vz > -140;

  if (city > 0.55) cTmp.setHex(0x47505c);
  else if (isRoadEW && vx < 0) cTmp.setHex(0x363b42);
  else if (isRoadEW || isNorth) cTmp.setHex(0x70482b);
  else if (vy > 14.5) cTmp.setHex(0xd2dce4);
  else if (vy > 6.5 || mtn > 0.55) cTmp.setHex(0xa8a49c);
  else if (jungle > 0.2) cTmp.setHex(0xc6bc9f);
  else cTmp.setHex(0xd2c8ac);
  colors[i * 3] = cTmp.r;
  colors[i * 3 + 1] = cTmp.g;
  colors[i * 3 + 2] = cTmp.b;
}
terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
terrainGeo.computeVertexNormals();
// Terrain3D-style slope splatting: steep slopes automatically expose rocky cliff granite
const normAttr = terrainGeo.attributes.normal;
const colAttr = terrainGeo.attributes.color;
const rockCol = new THREE.Color(0x52524e);
for (let i = 0; i < normAttr.count; i++) {
  const ny = normAttr.getY(i);
  const slope = 1.0 - Math.max(0, Math.min(1, ny));
  if (slope > 0.14) {
    const blend = Math.min(1, (slope - 0.14) / 0.24);
    colAttr.setXYZ(
      i,
      colAttr.getX(i) * (1 - blend) + rockCol.r * blend,
      colAttr.getY(i) * (1 - blend) + rockCol.g * blend,
      colAttr.getZ(i) * (1 - blend) + rockCol.b * blend
    );
  }
}
colAttr.needsUpdate = true;

const terrainMesh = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({
  map: realGroundTex, vertexColors: true, roughness: 0.96, metalness: 0.0, envMapIntensity: 0.28,
  bumpMap: detailTex, bumpScale: 0.35
}));
terrainMesh.receiveShadow = true;
scene.add(terrainMesh);

// ----- Textured Dirt Jungle Road Ribbon (matches 1000196342.jpg!) -----
const dirtTex = makeDirtTrailTexture();
dirtTex.repeat.set(1, 22);
realRoadTex.repeat.set(1, 56);
realRoadRoughTex.repeat.set(1, 56);
const dirtGeo = new THREE.PlaneGeometry(9.4, 440, 8, 96);
dirtGeo.rotateX(-Math.PI / 2);
dirtGeo.rotateY(Math.PI / 2);
const dPos = dirtGeo.attributes.position;
for (let i = 0; i < dPos.count; i++) {
  const wx = dPos.getX(i) + 155;
  const wz = dPos.getZ(i);
  dPos.setY(i, getTerrainHeight(wx, wz) + 0.1);
}
dirtGeo.computeVertexNormals();
// Procedural wet reflective sunset asphalt highway texture
function makeWetHighwayTex() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1e2430";
  ctx.fillRect(0, 0, 256, 512);
  // Wet sunset sheen streaks
  for (let i = 0; i < 180; i++) {
    const x = (i * 47) % 256, y = (i * 73) % 512;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,156,74,0.08)" : "rgba(120,152,210,0.06)";
    ctx.fillRect(x, y, 8 + (i % 18), 18 + (i % 34));
  }
  // Subtle asphalt grain
  for (let i = 0; i < 420; i++) {
    const x = (i * 29) % 256, y = (i * 61) % 512;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.14)";
    ctx.fillRect(x, y, 2, 4);
  }
  // Crisp white edge lines
  ctx.fillStyle = "rgba(241,245,249,0.88)";
  ctx.fillRect(10, 0, 6, 512);
  ctx.fillRect(240, 0, 6, 512);
  // Dashed white center lane line
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(124, y, 8, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 36);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}
const wetHighwayTex = makeWetHighwayTex();
const dirtRoad = new THREE.Mesh(dirtGeo, new THREE.MeshStandardMaterial({
  map: wetHighwayTex, roughness: 0.24, metalness: 0.35,
  envMapIntensity: 1.35
}));
dirtRoad.position.x = 155;
scene.add(dirtRoad);

// Metallic steel highway guardrails + warm amber reflectors along both shoulders
const railMat = new THREE.MeshStandardMaterial({ color: 0xbec7d5, metalness: 0.72, roughness: 0.32 });
const railPostMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.55, roughness: 0.5 });
const postRefMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
const railSegGeo = new THREE.BoxGeometry(22.2, 0.22, 0.14);
const railPostGeo = new THREE.BoxGeometry(0.14, 0.85, 0.14);
const postRefGeo = new THREE.BoxGeometry(0.22, 0.12, 0.22);

// Yellow-black chevron curve/guide signs
const chevTex = (() => {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#facc15"; ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.moveTo(10, 6); ctx.lineTo(30, 6); ctx.lineTo(54, 32);
  ctx.lineTo(30, 58); ctx.lineTo(10, 58); ctx.lineTo(34, 32);
  ctx.closePath(); ctx.fill();
  return new THREE.CanvasTexture(c);
})();
const chevMat = new THREE.MeshBasicMaterial({ map: chevTex, side: THREE.DoubleSide });
const chevGeo = new THREE.PlaneGeometry(0.75, 0.75);

for (let px = -22; px <= 330; px += 22) {
  [-4.95, 4.95].forEach((pz) => {
    const py = getTerrainHeight(px, pz);
    const pyNext = getTerrainHeight(px + 22, pz);
    const p = new THREE.Mesh(railPostGeo, railPostMat);
    p.position.set(px, py + 0.42, pz);
    scene.add(p);
    const rf = new THREE.Mesh(postRefGeo, postRefMat);
    rf.position.set(px, py + 0.80, pz);
    scene.add(rf);
    if (px < 330) {
      const bar = new THREE.Mesh(railSegGeo, railMat);
      bar.position.set(px + 11, (py + pyNext) * 0.5 + 0.62, pz);
      bar.rotation.z = Math.atan2(pyNext - py, 22);
      scene.add(bar);
    }
  });
  if (px >= 12 && px % 44 === 12) {
    [-5.6, 5.6].forEach((sz) => {
      const sy = getTerrainHeight(px, sz);
      const sp = new THREE.Mesh(railPostGeo, railPostMat);
      sp.scale.y = 1.6; sp.position.set(px, sy + 0.68, sz);
      scene.add(sp);
      const ch = new THREE.Mesh(chevGeo, chevMat);
      ch.position.set(px, sy + 1.48, sz);
      ch.rotation.y = Math.PI / 2;
      scene.add(ch);
    });
  }
}

// ----- Paved City Road Ribbon (textured asphalt + lane stripes) -----
const asphaltTex = makeAsphaltTexture();
asphaltTex.repeat.set(1, 16);
const cityRoad = new THREE.Mesh(
  new THREE.PlaneGeometry(8.8, 108),
  new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.88 })
);
cityRoad.rotation.x = -Math.PI / 2;
cityRoad.rotation.z = Math.PI / 2;
cityRoad.position.set(-54, 0.11, 0);
cityRoad.receiveShadow = true;
scene.add(cityRoad);

const cityCrossTex = makeAsphaltTexture();
cityCrossTex.repeat.set(1, 14);
const cityCross = new THREE.Mesh(
  new THREE.PlaneGeometry(9.2, 92),
  new THREE.MeshStandardMaterial({ map: cityCrossTex, roughness: 0.88 })
);
cityCross.rotation.x = -Math.PI / 2;
cityCross.position.set(-88, 0.12, 46);
cityCross.receiveShadow = true;
scene.add(cityCross);

// ----- Obstacles & Realistic City Buildings -----
const obstacles = [];
const cityGroup = new THREE.Group();
const fTex1 = makeBuildingFacadeTexture("#7c8794", false);
const fTex2 = makeBuildingFacadeTexture("#948c84", true);
const fTex3 = makeBuildingFacadeTexture("#5d6a78", true);
const fTexs = [fTex1, fTex2, fTex3];
const citySpots = [
  [-114, 22, 13, 20, 12], [-92, 20, 14, 28, 10], [-66, 22, 11, 16, 11],
  [-116, 70, 14, 24, 12], [-88, 72, 16, 14, 11], [-64, 68, 12, 30, 12],
  [-122, 46, 10, 22, 16], [-56, 46, 10, 11, 14]
];
citySpots.forEach(([bx, bz, bw, bh, bd], idx) => {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(bw, bh, bd),
    new THREE.MeshStandardMaterial({ map: fTexs[idx % fTexs.length], roughness: 0.55, metalness: 0.22 })
  );
  const gy = getTerrainHeight(bx, bz);
  m.position.set(bx, gy + bh / 2, bz);
  m.castShadow = true; m.receiveShadow = true;
  cityGroup.add(m);
  obstacles.push({ x: bx, z: bz, r: Math.max(bw, bd) * 0.52 });
});

// City Outpost Garage Canopy
const archMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4, metalness: 0.35 });
const gArch = new THREE.Mesh(new THREE.BoxGeometry(12.5, 1.1, 6.2), archMat);
gArch.position.set(-88, 6.3, 12); cityGroup.add(gArch);
const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
[-93.5, -82.5].forEach((px) => {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 6.3, 8), poleMat);
  p.position.set(px, 3.15, 12); cityGroup.add(p);
  obstacles.push({ x: px, z: 12, r: 0.65 });
});
scene.add(cityGroup);

// ----- Realistic Tropical Palm Trees & Overhanging Jungle Canopy (1000196342.jpg!) -----
const frondTex = makePalmFrondTexture();
const frondMat = new THREE.MeshStandardMaterial({
  map: frondTex, alphaTest: 0.25, side: THREE.DoubleSide,
  roughness: 0.72, metalness: 0.0
});
const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x563f2a, roughness: 0.94 });
const fernMat = new THREE.MeshStandardMaterial({
  map: frondTex, alphaTest: 0.25, side: THREE.DoubleSide, color: 0x8a7d4a, roughness: 0.86
});

function buildPalm(x, z, scale, leanDir) {
  const g = new THREE.Group();
  const y = getTerrainHeight(x, z);
  g.position.set(x, y, z);

  // Curved palm trunk
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanDir * 0.7 * scale, 2.8 * scale, 0.2 * scale),
    new THREE.Vector3(leanDir * 1.45 * scale, 5.6 * scale, 0.1 * scale),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.22 * scale, 6, false), palmTrunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  // 7 arching palm fronds
  const crown = new THREE.Group();
  crown.position.set(leanDir * 1.45 * scale, 5.6 * scale, 0.1 * scale);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const fg = new THREE.PlaneGeometry(1.7 * scale, 4.4 * scale, 1, 3);
    const fp = fg.attributes.position;
    for (let k = 0; k < fp.count; k++) {
      const fy = fp.getY(k) + 2.2 * scale; // 0..4.4
      fp.setZ(k, -Math.pow(fy / (4.4 * scale), 2) * 1.65 * scale);
      fp.setY(k, fy);
    }
    fg.computeVertexNormals();
    const fm = new THREE.Mesh(fg, frondMat);
    fm.rotation.y = a;
    fm.rotation.x = 0.65 + (i % 2) * 0.18;
    crown.add(fm);
  }
  g.add(crown);
  scene.add(g);
}

// Place dramatic overarching palms right along BOTH sides of the Jungle Dirt Trail!
// Corridor collision posts kept clear so misty pine cutouts frame the road naturally

// Dense lush roadside fern bushes
const fernGeo = new THREE.PlaneGeometry(1.9, 1.6);
fernGeo.translate(0, 0.7, 0);
const fernCount = 150;
const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
const dummy = new THREE.Object3D();
for (let i = 0; i < fernCount; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  const fx = 8 + Math.random() * 112;
  const fz = side * (4.6 + Math.random() * 7.5);
  const fy = getTerrainHeight(fx, fz);
  dummy.position.set(fx, fy - 0.1, fz);
  dummy.rotation.set(-0.35 + Math.random() * 0.3, Math.random() * Math.PI * 2, 0);
  const s = 0.8 + Math.random() * 0.9;
  dummy.scale.set(s, s, s);
  dummy.updateMatrix();
  fernInst.setMatrixAt(i, dummy.matrix);
}
scene.add(fernInst);

// Photorealistic misty spruce/pine forest using real photographic cutout cards (crossed planes)
const pineCardMat = new THREE.MeshStandardMaterial({
  map: realPineTex, alphaTest: 0.35, side: THREE.DoubleSide,
  roughness: 0.92, metalness: 0.0, envMapIntensity: 0.25
});
const pineCardGeo = new THREE.PlaneGeometry(11.5, 16.5);
pineCardGeo.translate(0, 7.6, 0);
const PINE_N = 75;
const pineA = new THREE.InstancedMesh(pineCardGeo, pineCardMat, PINE_N);
const pineB = new THREE.InstancedMesh(pineCardGeo, pineCardMat, PINE_N);
let ti = 0;
// Dense corridor flanking the muddy trail fading into mist
for (let px = -14; px < 126 && ti < 42; px += 6.2) {
  [-1, 1].forEach((side) => {
    if (ti >= 78) return;
    const tx = px + (Math.random() - 0.5) * 2.2;
    const tz = side * (7.8 + Math.random() * 6.0);
    const ty = getTerrainHeight(tx, tz);
    const s = 0.85 + Math.random() * 0.72;
    const rot = Math.random() * Math.PI;
    dummy.position.set(tx, ty - 0.3, tz); dummy.rotation.set(0, rot, 0); dummy.scale.set(s, s * (0.95 + Math.random() * 0.25), s); dummy.updateMatrix();
    pineA.setMatrixAt(ti, dummy.matrix);
    dummy.rotation.set(0, rot + Math.PI * 0.5, 0); dummy.updateMatrix();
    pineB.setMatrixAt(ti, dummy.matrix);
    ti++;
  });
}
// Deep forest blanket across the mountain slopes
for (let i = 0; i < 460 && ti < PINE_N; i++) {
  const tx = (Math.random() - 0.5) * (WORLD_SIZE - 46);
  const tz = (Math.random() - 0.5) * (WORLD_SIZE - 46);
  const { city, hub } = getZoneWeights(tx, tz);
  if (city > 0.25 || hub > 0.45) continue;
  if (Math.abs(tz) < 7.6 && tx > -100 && tx < 124) continue;
  if (Math.abs(tx - Math.sin(tz * 0.035) * 18) < 7.2 && tz < 10 && tz > -140) continue;
  const ty = getTerrainHeight(tx, tz);
  if (ty > 17) continue;
  const s = 0.88 + Math.random() * 1.1;
  const rot = Math.random() * Math.PI;
  dummy.position.set(tx, ty - 0.3, tz); dummy.rotation.set(0, rot, 0); dummy.scale.set(s, s * (0.92 + Math.random() * 0.3), s); dummy.updateMatrix();
  pineA.setMatrixAt(ti, dummy.matrix);
  dummy.rotation.set(0, rot + Math.PI * 0.5, 0); dummy.updateMatrix();
  pineB.setMatrixAt(ti, dummy.matrix);
  ti++;
}
pineA.count = pineB.count = ti;
scene.add(pineA, pineB);

// Soft Misty Volumetric Sunbeams inside the Jungle Trail (1000196344.jpg!)
const beamMat = new THREE.MeshBasicMaterial({
  color: 0xfff3c4, transparent: true, opacity: 0.065,
  blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
});
// Sharp additive cone sunbeams disabled for clean overcast misty atmosphere

// Floating sunlit jungle dust motes
const moteGeo = new THREE.BufferGeometry();
const moteArr = new Float32Array(180 * 3);
for (let i = 0; i < 180; i++) {
  moteArr[i*3] = 8 + Math.random() * 115;
  moteArr[i*3+1] = 1 + Math.random() * 7;
  moteArr[i*3+2] = (Math.random() - 0.5) * 18;
}
moteGeo.setAttribute("position", new THREE.BufferAttribute(moteArr, 3));
scene.add(new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xfff4c2, size: 0.22, transparent: true, opacity: 0.55 })));

// Mountain Boulders
const rockGeo = new THREE.DodecahedronGeometry(1.6, 0);
const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5850, map: realGroundTex, roughness: 0.96, envMapIntensity: 0.2, bumpMap: detailTex, bumpScale: 0.36 });
for (let i = 0; i < 18; i++) {
  const rx = (Math.random() - 0.5) * (WORLD_SIZE - 80);
  const rz = -16 - Math.random() * 145;
  if (Math.abs(rx - Math.sin(rz * 0.035) * 18) < 8) continue;
  const ry = getTerrainHeight(rx, rz);
  const rs = 0.7 + Math.random() * 1.4;
  const rMesh = new THREE.Mesh(rockGeo, rockMat);
  rMesh.position.set(rx, ry + rs * 0.45, rz);
  rMesh.scale.set(rs * 1.25, rs * 0.72, rs);
  rMesh.rotation.set(i, i * 0.7, 0);
  rMesh.receiveShadow = true;
  rMesh.userData.isFallbackRock = true;
  scene.add(rMesh);
  obstacles.push({ x: rx, z: rz, r: rs * 1.1 });
}

// Mountain Summit Beacon
const beaconPos = { x: Math.sin(-115 * 0.035) * 18, z: -115 };
const beaconY = getTerrainHeight(beaconPos.x, beaconPos.z);
const beacon = new THREE.Mesh(
  new THREE.CylinderGeometry(0.45, 0.8, 24, 12),
  new THREE.MeshBasicMaterial({ color: 0xff7a18, transparent: true, opacity: 0.35 })
);
beacon.position.set(beaconPos.x, beaconY + 12, beaconPos.z);
scene.add(beacon);


// ----- Dense InstancedMesh Open-World Jungle (260 pines + 220 lush grass tufts, only 3 draw calls!) -----
(function populateDenseJungle() {
  const PINE_COUNT = 260;
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 4.4, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2b20, roughness: 0.92 });
  const crownGeo = new THREE.ConeGeometry(2.6, 8.2, 7);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x1a3a22, roughness: 0.85 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, PINE_COUNT);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, PINE_COUNT);
  const dummy = new THREE.Object3D();
  let placed = 0;

  for (let i = 0; i < 650 && placed < PINE_COUNT; i++) {
    const tx = (Math.random() - 0.5) * (WORLD_SIZE - 120);
    const tz = (Math.random() - 0.5) * (WORLD_SIZE - 120);
    // Keep main highway, crossroad, and city flat center completely unobstructed!
    if (Math.abs(tz) < 10.5 && tx > -125 && tx < 420) continue;
    if (Math.hypot(tx + 88, tz - 46) < 48) continue;
    if (Math.abs(tx - Math.sin(tz * 0.035) * 18) < 9 && tz < 10 && tz > -160) continue;
    const ty = getTerrainHeight(tx, tz);
    const sc = 0.78 + Math.random() * 1.15;
    const ry = Math.random() * Math.PI * 2;

    dummy.position.set(tx, ty + 2.0 * sc, tz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);

    dummy.position.set(tx, ty + 6.8 * sc, tz);
    dummy.rotation.set(0, ry + 0.5, 0);
    dummy.scale.set(sc, sc * (0.95 + Math.random() * 0.25), sc);
    dummy.updateMatrix();
    crowns.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  trunks.count = placed;
  crowns.count = placed;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  scene.add(trunks);
  scene.add(crowns);

  const TUFT_COUNT = 220;
  const tuftGeo = new THREE.ConeGeometry(0.95, 1.35, 5);
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0x2a5c2c, roughness: 0.9 });
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, TUFT_COUNT);
  let tp = 0;
  for (let i = 0; i < 500 && tp < TUFT_COUNT; i++) {
    const gx = (Math.random() - 0.5) * (WORLD_SIZE - 140);
    const gz = (Math.random() - 0.5) * (WORLD_SIZE - 140);
    if (Math.abs(gz) < 6.8 && gx > -120 && gx < 410) continue;
    if (Math.hypot(gx + 88, gz - 46) < 42) continue;
    const gy = getTerrainHeight(gx, gz);
    const s = 0.65 + Math.random() * 0.95;
    dummy.position.set(gx, gy + 0.45 * s, gz);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(s * 1.2, s * 0.8, s * 1.2);
    dummy.updateMatrix();
    tufts.setMatrixAt(tp, dummy.matrix);
    tp++;
  }
  tufts.count = tp;
  tufts.instanceMatrix.needsUpdate = true;
  scene.add(tufts);
})();
