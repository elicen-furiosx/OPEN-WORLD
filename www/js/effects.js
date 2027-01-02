// APEX OVERLAND 4x4 — Coins, Dust, Sparks & Misty Drizzle
// ----- Golden Collectible Coins -----
const coins = [];
const coinGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.16, 18);
coinGeo.rotateZ(Math.PI / 2);
const coinMat = new THREE.MeshStandardMaterial({
  color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.5, metalness: 0.95, roughness: 0.16
});
const coinSpots = [
  [22, 0], [56, 0], [72, 0], [90, 0], [108, 0],
  [-22, 0], [-48, 0], [-74, 0], [-88, 30], [-88, 56],
  [Math.sin(-22*0.035)*18, -22], [Math.sin(-50*0.035)*18, -50],
  [Math.sin(-80*0.035)*18, -80], [beaconPos.x, beaconPos.z]
];
coinSpots.forEach(([cx, cz]) => {
  const m = new THREE.Mesh(coinGeo, coinMat);
  m.position.set(cx, getTerrainHeight(cx, cz) + 1.45, cz);
  scene.add(m);
  coins.push({ mesh: m, x: cx, z: cz, taken: false });
});

// ----- Soft Volumetric Mud / Dust Cloud Billboards (1000196356.jpg!) -----
const dustPuffTex = (() => {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0.0, "rgba(255,255,255,0.88)");
  g.addColorStop(0.42, "rgba(235,222,204,0.48)");
  g.addColorStop(0.75, "rgba(200,185,165,0.14)");
  g.addColorStop(1.0, "rgba(200,185,165,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const DUST_COUNT = 72;
const dustMeshes = [];
for (let i = 0; i < DUST_COUNT; i++) {
  const dm = new THREE.Sprite(new THREE.SpriteMaterial({
    map: dustPuffTex, color: 0x9c7c54, transparent: true, opacity: 0.52, depthWrite: false
  }));
  dm.visible = false; scene.add(dm);
  dustMeshes.push({ mesh: dm, life: 0, maxLife: 1.05, vx: 0, vy: 0, vz: 0 });
}
let dustIdx = 0;
function spawnDust(x, y, z, colorHex, speed) {
  const p = dustMeshes[dustIdx++ % DUST_COUNT];
  p.life = p.maxLife * (0.75 + Math.random() * 0.4);
  p.mesh.visible = true;
  p.mesh.position.set(x + (Math.random()-0.5)*0.45, y + 0.35 + Math.random()*0.25, z + (Math.random()-0.5)*0.45);
  const sc = 1.6 + Math.min(2.6, speed * 0.09);
  p.mesh.scale.set(sc, sc * 0.85, 1);
  p.mesh.material.color.setHex(colorHex);
  p.mesh.material.opacity = 0.52;
  p.vx = (Math.random() - 0.5) * 1.4;
  p.vy = 0.75 + Math.random() * 1.25;
  p.vz = (Math.random() - 0.5) * 1.4;
}

// Effekseer-style layered VFX pool: collision sparks (additive flash) + diesel exhaust puffs
const SPARK_COUNT = 24;
const sparkMeshes = [];
const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.42);
for (let i = 0; i < SPARK_COUNT; i++) {
  const sm = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({
    color: i % 2 === 0 ? 0xffd166 : 0xff6b00, transparent: true, opacity: 1,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  sm.visible = false; scene.add(sm);
  sparkMeshes.push({ mesh: sm, life: 0, maxLife: 0.35, vx: 0, vy: 0, vz: 0 });
}
let sparkIdx = 0;
function spawnSparkBurst(x, y, z) {
  for (let k = 0; k < 8; k++) {
    const sp = sparkMeshes[sparkIdx++ % SPARK_COUNT];
    sp.life = sp.maxLife * (0.6 + Math.random() * 0.5);
    sp.mesh.visible = true;
    sp.mesh.position.set(x, y + 0.85, z);
    const a = Math.random() * Math.PI * 2;
    const spd = 4 + Math.random() * 7;
    sp.vx = Math.cos(a) * spd;
    sp.vy = 2.5 + Math.random() * 5.0;
    sp.vz = Math.sin(a) * spd;
    sp.mesh.rotation.set(Math.random()*3, a, 0);
  }
}
let exhaustTimer = 0;


// ----- Light Misty Forest Drizzle (keeps overcast atmosphere alive!) -----
const RAIN_COUNT = 30;
const rainGeo = new THREE.BufferGeometry();
const rainArr = new Float32Array(RAIN_COUNT * 3);
for (let i = 0; i < RAIN_COUNT; i++) {
  rainArr[i*3] = (Math.random() - 0.5) * 34;
  rainArr[i*3+1] = Math.random() * 14;
  rainArr[i*3+2] = (Math.random() - 0.5) * 34;
}
rainGeo.setAttribute("position", new THREE.BufferAttribute(rainArr, 3));
const rainMat = new THREE.PointsMaterial({ color: 0xe6eef4, size: 0.11, transparent: true, opacity: 0.42, depthWrite: false });
const rainPoints = new THREE.Points(rainGeo, rainMat);
scene.add(rainPoints);
loadExternalCarAndProps();

