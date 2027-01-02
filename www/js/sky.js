// APEX OVERLAND 4x4 — Crisp High-Res Golden-Hour Sunset HDRI Sky & Lighting
function buildHDRSky() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 512;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, "#151d42");
  g.addColorStop(0.20, "#2f2c5e");
  g.addColorStop(0.36, "#8a3f5c");
  g.addColorStop(0.46, "#ec6d2b");
  g.addColorStop(0.505, "#ffc259");
  g.addColorStop(0.555, "#6b414c");
  g.addColorStop(0.72, "#242030");
  g.addColorStop(1.0, "#14121b");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Fiery low sunset sun disc + atmospheric bloom halo
  const sx = 516, sy = 244;
  const sun = ctx.createRadialGradient(sx, sy, 6, sx, sy, 220);
  sun.addColorStop(0.0, "rgba(255,254,235,1)");
  sun.addColorStop(0.10, "rgba(255,218,108,0.96)");
  sun.addColorStop(0.30, "rgba(255,124,42,0.58)");
  sun.addColorStop(0.66, "rgba(218,74,60,0.18)");
  sun.addColorStop(1.0, "rgba(180,50,60,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 1024, 512);

  // Layered high-res sunset clouds lit warm amber from below
  for (let i = 0; i < 42; i++) {
    const cx = (i * 157) % 1024;
    const cy = 48 + ((i * 53) % 176);
    const w = 52 + (i % 5) * 28, h = 9 + (i % 3) * 7;
    ctx.fillStyle = cy > 170 ? "rgba(255,158,76,0.34)" : "rgba(124,96,154,0.30)";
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
    new THREE.SphereGeometry(540, 36, 20),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  scene.add(skyDome);
  scene.background = new THREE.Color(0x4b425c);
}
buildHDRSky();

// ----- Rich 3-Point Sunset Lighting (makes metallic SUV paint & trees pop) -----
const hemiLight = new THREE.HemisphereLight(0x88a4d8, 0x2d2428, 0.78);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffbe78, 1.38);
sunLight.position.set(110, 88, -50);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 260;
sunLight.shadow.camera.left = -45;
sunLight.shadow.camera.right = 45;
sunLight.shadow.camera.top = 45;
sunLight.shadow.camera.bottom = -45;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

const rimLight = new THREE.DirectionalLight(0x7aa4e8, 0.55);
rimLight.position.set(-90, 48, 80);
scene.add(rimLight);
