// APEX OVERLAND 4x4 — Procedural PBR Texture Generators
// ----- Procedural PBR Texture Generators -----
function makeDirtTrailTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  // Base damp forest mud + golden-brown grassy shoulders
  ctx.fillStyle = "#5c4a38";
  ctx.fillRect(0, 0, 512, 512);
  const rut = ctx.createLinearGradient(0, 0, 512, 0);
  rut.addColorStop(0.0, "rgba(138,112,68,0.88)");
  rut.addColorStop(0.14, "rgba(96,74,50,0.75)");
  rut.addColorStop(0.28, "rgba(44,38,34,0.86)");
  rut.addColorStop(0.45, "rgba(104,88,72,0.52)");
  rut.addColorStop(0.55, "rgba(104,88,72,0.52)");
  rut.addColorStop(0.72, "rgba(44,38,34,0.86)");
  rut.addColorStop(0.86, "rgba(96,74,50,0.75)");
  rut.addColorStop(1.0, "rgba(138,112,68,0.88)");
  ctx.fillStyle = rut;
  ctx.fillRect(0, 0, 512, 512);
  // Standing wet puddle streaks along wheel ruts
  for (let i = 0; i < 18; i++) {
    const px = i % 2 === 0 ? 132 + Math.random()*58 : 318 + Math.random()*58;
    const py = Math.random() * 512;
    const pw = 22 + Math.random() * 34;
    const ph = 55 + Math.random() * 95;
    const pg = ctx.createRadialGradient(px, py, 2, px, py, Math.max(pw, ph) * 0.55);
    pg.addColorStop(0.0, "rgba(116,126,136,0.68)");
    pg.addColorStop(0.65, "rgba(62,64,66,0.45)");
    pg.addColorStop(1.0, "rgba(44,38,34,0)");
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.ellipse(px, py, pw, ph, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Fine pebbles, mud flecks & pine needles
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const r = Math.random();
    if (r < 0.42) ctx.fillStyle = `rgba(36,28,22,${0.25 + Math.random()*0.4})`;
    else if (r < 0.78) ctx.fillStyle = `rgba(128,104,76,${0.22 + Math.random()*0.32})`;
    else if (r < 0.92) ctx.fillStyle = `rgba(170,148,118,${0.26 + Math.random()*0.25})`;
    else ctx.fillStyle = `rgba(92,84,48,${0.32 + Math.random()*0.3})`;
    ctx.fillRect(x, y, 1.5 + Math.random() * 3.5, 1.5 + Math.random() * 2.8);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function makeDirtRoughnessTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  // Bright white = rough matte mud/grass
  ctx.fillStyle = "#ededed";
  ctx.fillRect(0, 0, 512, 512);
  // Dark glossy streaks in wheel ruts = standing puddles reflecting overcast sky
  for (let i = 0; i < 24; i++) {
    const px = i % 2 === 0 ? 128 + Math.random()*70 : 308 + Math.random()*70;
    const py = Math.random() * 512;
    const pw = 24 + Math.random() * 44;
    const ph = 60 + Math.random() * 110;
    const pg = ctx.createRadialGradient(px, py, 2, px, py, Math.max(pw, ph) * 0.6);
    pg.addColorStop(0.0, "rgba(18,18,18,0.95)");
    pg.addColorStop(0.65, "rgba(55,55,55,0.72)");
    pg.addColorStop(1.0, "rgba(235,235,235,0)");
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.ellipse(px, py, pw, ph, 0, 0, Math.PI * 2); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function makeTerrainDetailTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#8a8a8a";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9500; i++) {
    const v = 70 + Math.floor(Math.random() * 110);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(36, 36);
  return t;
}

function makeAsphaltTexture() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#2b3038";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const v = 32 + Math.floor(Math.random() * 36);
    ctx.fillStyle = `rgb(${v},${v+2},${v+5})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Dashed yellow center line & crisp white shoulders
  ctx.fillStyle = "#facc15";
  for (let y = 0; y < 512; y += 64) ctx.fillRect(251, y + 8, 10, 34);
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(14, 0, 8, 512);
  ctx.fillRect(490, 0, 8, 512);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function makeBuildingFacadeTexture(baseHex, litWarm) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  // Horizontal floor ledges
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(0, y, 256, 4);
  }
  // Crisp windows
  for (let y = 8; y < 256; y += 32) {
    for (let x = 10; x < 246; x += 28) {
      const lit = Math.random() < 0.35;
      ctx.fillStyle = lit ? (litWarm ? "#fcd34d" : "#bae6fd") : "#1e293b";
      ctx.fillRect(x, y, 18, 20);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(x, y, 6, 20);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function makeTireTreadTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#171a1e";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#2b2f36";
  for (let x = 0; x < 256; x += 16) {
    ctx.fillRect(x, 6, 11, 28);
    ctx.fillRect(x + 6, 44, 11, 40);
    ctx.fillRect(x, 94, 11, 28);
  }
  // Mud dusted in grooves
  ctx.fillStyle = "rgba(110, 74, 42, 0.36)";
  for (let i = 0; i < 600; i++) ctx.fillRect(Math.random()*256, Math.random()*128, 3, 2);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function makePalmFrondTexture() {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 128, 256);
  // Central stem
  ctx.strokeStyle = "#4d7c2b"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(64, 256); ctx.lineTo(64, 12); ctx.stroke();
  // Feather leaflets
  for (let y = 24; y < 238; y += 9) {
    const span = Math.sin((y / 256) * Math.PI) * 56;
    ctx.fillStyle = y % 18 === 0 ? "#2e6b21" : "#3f8728";
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.quadraticCurveTo(64 + span * 0.6, y - 6, 64 + span, y + 8);
    ctx.lineTo(64, y + 5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.quadraticCurveTo(64 - span * 0.6, y - 6, 64 - span, y + 8);
    ctx.lineTo(64, y + 5);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

