// APEX OVERLAND 4x4 — Golden-Hour Sunset HDRI Sky & Lighting
// ----- Golden-Hour Sunset Mountain HDRI Sky (1000196471.png) -----
function buildHDRSky() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, "#1d2652");
  g.addColorStop(0.22, "#3a3568");
  g.addColorStop(0.38, "#8c435a");
  g.addColorStop(0.47, "#e86f2c");
  g.addColorStop(0.51, "#ffb84d");
  g.addColorStop(0.56, "#69414a");
  g.addColorStop(0.72, "#2b2434");
  g.addColorStop(1.0, "#18141e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Fiery low sunset sun disc + bloom halo
  const sx = 258, sy = 122;
  const sun = ctx.createRadialGradient(sx, sy, 3, sx, sy, 108);
  sun.addColorStop(0.0, "rgba(255,254,230,1)");
  sun.addColorStop(0.11, "rgba(255,214,96,0.96)");
  sun.addColorStop(0.32, "rgba(255,120,38,0.58)");
  sun.addColorStop(0.68, "rgba(220,72,58,0.18)");
  sun.addColorStop(1.0, "rgba(180,50,60,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 256);

  // Dramatic sunset clouds lit orange from below
  for (let i = 0; i < 30; i++) {
    const cx = (i * 83) % 512;
    const cy = 26 + ((i * 29) % 86);
    const w = 28 + (i % 5) * 14, h = 5 + (i % 3) * 3.5;
    ctx.fillStyle = cy > 86 ? "rgba(255,152,72,0.34)" : "rgba(120,92,148,0.32)";
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.encoding = THREE.sRGBEncoding;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(490, 32, 18),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  scene.add(skyDome);
  scene.background = new THREE.Color(0x4b425c);
}
buildHDRSky();

// ----- Warm Sunset Highway Lighting (1000196471.png) -----
const hemiLight = new THREE.HemisphereLight(0x6b84b5, 0x2a2028, 0.62);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffb36b, 1.15);
sunLight.position.set(110, 88, -50);
sunLight.castShadow = false;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
sunLight.shadow.camera.near = 15;
sunLight.shadow.camera.far = 320;
const sc = 80;
sunLight.shadow.camera.left = -sc;
sunLight.shadow.camera.right = sc;
sunLight.shadow.camera.top = sc;
sunLight.shadow.camera.bottom = -sc;
sunLight.shadow.bias = -0.0004;
scene.add(sunLight);
scene.add(sunLight.target);

