// APEX OVERLAND 4x4 — Vehicle Rig, Headlight Beams & Fallback Defender Loader
// ----- Vehicle Rig (Forma 3D Cream Defender Overland 4x4) -----
const carRoot = new THREE.Group();
const carBodyTilt = new THREE.Group();
carRoot.add(carBodyTilt);
scene.add(carRoot);

// Deep soft contact AO shadow beneath vehicle
const shadowTex = (() => {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  g.addColorStop(0, "rgba(0,0,0,0.78)");
  g.addColorStop(0.65, "rgba(0,0,0,0.34)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const aoShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(3.2, 5.5),
  new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
);
aoShadow.rotation.x = -Math.PI / 2; aoShadow.position.y = 0.08;
carBodyTilt.add(aoShadow);

// Soft additive headlight beams cutting through the misty jungle
const beamConeMat = new THREE.MeshBasicMaterial({
  color: 0xfff2cc, transparent: true, opacity: 0.0,
  blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
});
const headlightBeams = [];
let lightsOn = true;
[-0.62, 0.62].forEach((lx) => {
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 9.5, 10, 1, true), beamConeMat);
  cone.rotation.x = Math.PI / 2 + 0.14;
  cone.position.set(lx, 0.62, -7.2);
  carBodyTilt.add(cone);
  headlightBeams.push(cone);
});
const headlightGlow = new THREE.PointLight(0xffe7b8, 1.35, 28, 1.6);
headlightGlow.position.set(0, 1.1, -3.2);
carBodyTilt.add(headlightGlow);

const wheelPivots = { fl: null, fr: null, rl: null, rr: null };
const tailLightMats = [];
const tireTreadTex = makeTireTreadTexture();

function loadFormaDefender() {
  const binStr = atob(FORMA_OVERLAND_GLB_B64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
  new THREE.GLTFLoader().parse(bytes.buffer, "", (gltf) => {
    const model = gltf.scene;
    model.updateMatrixWorld(true);

    model.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        child.material.envMapIntensity = 0.65;
        if (child.material.name === "tail_red") tailLightMats.push(child.material);
        if (child.material.name === "tire_rubber") {
          child.material.map = tireTreadTex;
          child.material.bumpMap = tireTreadTex;
          child.material.bumpScale = 0.08;
          child.material.needsUpdate = true;
        }
      }
    });

    // Build wheel pivots in pure un-rotated local model space BEFORE rotating/grounding model
    ["fl", "fr", "rl", "rr"].forEach((key) => {
      const matches = [];
      model.traverse((obj) => {
        if (obj.isMesh && (obj.name.startsWith(key + "_") || (obj.parent && obj.parent.name === "wheel_" + key))) {
          matches.push(obj);
        }
      });
      if (matches.length) {
        const wBox = new THREE.Box3();
        matches.forEach((m) => wBox.expandByObject(m));
        const center = new THREE.Vector3();
        wBox.getCenter(center);
        const pivot = new THREE.Group();
        const spinGroup = new THREE.Group();
        pivot.position.copy(center);
        pivot.add(spinGroup);
        model.add(pivot);
        model.updateMatrixWorld(true);
        matches.forEach((m) => spinGroup.attach(m));
        wheelPivots[key] = { pivot, spin: spinGroup };
      }
    });

    model.rotation.y = Math.PI;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    model.position.y -= box.min.y;
    carBodyTilt.add(model);
  });
}

// ----- Built-in Interior Dashboard & Hood Visor (always visible in CAM: INTERIOR) -----
const interiorDash = new THREE.Group();
interiorDash.visible = false;
const dashMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.18 });
const dashTrimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 });
const dashMain = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.28, 0.42), dashMat);
dashMain.position.set(0, 1.06, -0.88);
interiorDash.add(dashMain);
const dashTopTrim = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.03, 0.08), dashTrimMat);
dashTopTrim.position.set(0, 1.20, -0.72);
interiorDash.add(dashTopTrim);
const hoodPlate = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 1.15), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.35, metalness: 0.6 }));
hoodPlate.position.set(0, 1.01, -1.62);
hoodPlate.rotation.x = 0.06;
interiorDash.add(hoodPlate);
carBodyTilt.add(interiorDash);
