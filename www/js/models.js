// APEX OVERLAND 4x4 — Sequential & Zone-Streamed External GLB Model Loader
// Wires ALL real downloaded .glb models + auto-rigs spinning/steering tires + real 3D cockpit wheel & gear shifter!
const animMixers = [];
const walkers = [];
let cockpitWheelMesh = null;
let cockpitGearMesh = null;

const _glbQueue = [];
let _glbBusy = false;
const _zoneStreamItems = [];
let _sharedGltfLoader = null;

function _optimizeLoadedModel(model) {
  model.traverse((ch) => {
    if (!ch.isMesh) return;
    ch.castShadow = false;
    ch.receiveShadow = false;
    const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
    mats.forEach((m) => {
      if (!m) return;
      m.envMapIntensity = 1.05;
      if (m.map) m.map.anisotropy = Math.min(2, typeof maxAniso !== "undefined" ? maxAniso : 1);
      const nm = (ch.name + " " + (m.name || "")).toLowerCase();
      if (nm.includes("tail") || nm.includes("brake") || nm.includes("rear_light")) {
        tailLightMats.push(m);
      }
    });
  });
}

function normalizeModel(model, targetLength) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const maxHoriz = Math.max(size.x, size.z, 0.001);
  const sc = targetLength / maxHoriz;
  model.scale.setScalar(sc);
  model.updateMatrixWorld(true);
  if (size.x > size.z * 1.15) model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(model);
  const c = new THREE.Vector3();
  b2.getCenter(c);
  model.position.x -= c.x;
  model.position.z -= c.z;
  model.position.y -= b2.min.y;
  _optimizeLoadedModel(model);
}

// Auto-detect & rig all 4 tires of any external car.glb (Jeep Grand Cherokee, etc.) so they SPIN & STEER!
function rigExternalCarWheels(carModel, targetParent) {
  const attachParent = targetParent || carBodyTilt;
  carModel.updateMatrixWorld(true);
  const carBox = new THREE.Box3().setFromObject(carModel);
  const carSize = new THREE.Vector3();
  const carCenter = new THREE.Vector3();
  carBox.getSize(carSize);
  carBox.getCenter(carCenter);

  const candidates = [];
  const nameHints = ["wheel", "tire", "tyre", "rim", "alloy", "disk", "disc", "brake", "caliper", "hub", "rueda", "pneu"];

  carModel.traverse((obj) => {
    if (!obj.isMesh) return;
    const b = new THREE.Box3().setFromObject(obj);
    const sz = new THREE.Vector3();
    const ct = new THREE.Vector3();
    b.getSize(sz);
    b.getCenter(ct);

    // Must be located in the lower half of the vehicle and offset from the centerline
    const nearBottom = b.min.y < carBox.min.y + carSize.y * 0.42 && ct.y < carBox.min.y + carSize.y * 0.48;
    const reasonableSize = sz.y > 0.15 && sz.y < carSize.y * 0.72 && Math.max(sz.x, sz.z) < carSize.z * 0.45;
    if (!nearBottom || !reasonableSize) return;

    const fullName = ((obj.name || "") + " " + (obj.parent ? obj.parent.name || "" : "") + " " + (obj.material && obj.material.name ? obj.material.name : "")).toLowerCase();
    const hasHint = nameHints.some((h) => fullName.includes(h));
    const atSide = Math.abs(ct.x - carCenter.x) > carSize.x * 0.22;
    const atEnd = Math.abs(ct.z - carCenter.z) > carSize.z * 0.18;

    if (hasHint || (atSide && atEnd)) {
      candidates.push({ obj, ct, b });
    }
  });

  if (candidates.length === 0) return;

  // Bucket wheel meshes into the 4 quadrants in carBodyTilt space (forward = -Z, left = -X)
  const buckets = { fl: [], fr: [], rl: [], rr: [] };
  candidates.forEach((c) => {
    const isFront = c.ct.z < carCenter.z;
    const isLeft = c.ct.x < carCenter.x;
    const key = (isFront ? "f" : "r") + (isLeft ? "l" : "r");
    buckets[key].push(c);
  });

  ["fl", "fr", "rl", "rr"].forEach((key) => {
    const list = buckets[key];
    if (!list.length) return;
    const wBox = new THREE.Box3();
    list.forEach((item) => wBox.expandByObject(item.obj));
    const wCenter = new THREE.Vector3();
    wBox.getCenter(wCenter);

    const pivot = new THREE.Group();
    const spinGroup = new THREE.Group();
    pivot.position.copy(wCenter);
    pivot.add(spinGroup);
    attachParent.add(pivot);
    attachParent.updateMatrixWorld(true);

    list.forEach((item) => spinGroup.attach(item.obj));
    wheelPivots[key] = { pivot, spin: spinGroup };
  });
  console.log("Rigged external car.glb wheels:", Object.keys(wheelPivots).filter((k) => wheelPivots[k]));
}

function _pumpGlbQueue() {
  if (_glbBusy || _glbQueue.length === 0 || webglContextLost) return;
  _glbBusy = true;
  const job = _glbQueue.shift();
  if (!_sharedGltfLoader) _sharedGltfLoader = new THREE.GLTFLoader();
  _sharedGltfLoader.load(
    job.url,
    (gltf) => {
      try { job.onLoad(gltf); } catch (err) { console.warn("GLB setup err:", job.url, err); }
      setTimeout(() => { _glbBusy = false; _pumpGlbQueue(); }, 100);
    },
    undefined,
    () => {
      if (job.onError) { try { job.onError(); } catch (_) {} }
      setTimeout(() => { _glbBusy = false; _pumpGlbQueue(); }, 50);
    }
  );
}

function queueGlb(url, onLoad, onError) {
  _glbQueue.push({ url, onLoad, onError });
  _pumpGlbQueue();
}

function registerZoneGlb(url, x, z, triggerDist, onLoad) {
  _zoneStreamItems.push({ url, x, z, triggerDist, onLoad, queued: false });
}

function updateModelStreaming(px, pz) {
  if (webglContextLost) return;
  for (let i = 0; i < _zoneStreamItems.length; i++) {
    const it = _zoneStreamItems[i];
    if (it.queued) continue;
    if (Math.hypot(px - it.x, pz - it.z) <= it.triggerDist) {
      it.queued = true;
      queueGlb(it.url, it.onLoad);
    }
  }
}

function loadExternalCarAndProps() {
  // ===== PRIORITY HERO PACK (loads 1-by-1 immediately at startup) =====

  // 1. Player's real 4x4 SUV (models/car.glb) + auto-rig spinning/steering wheels!
  queueGlb("models/car.glb", (gltf) => {
    const model = gltf.scene;
    normalizeModel(model, 4.9);
    model.rotation.y += Math.PI;
    model.traverse((ch) => { if (ch.isMesh) ch.castShadow = true; });
    const holder = new THREE.Group();
    holder.add(model);
    carBodyTilt.add(holder);
    rigExternalCarWheels(model, holder);
    _carWheelCache["jeep"] = { fl: wheelPivots.fl, fr: wheelPivots.fr, rl: wheelPivots.rl, rr: wheelPivots.rr };
    _playerCarCache["jeep"] = holder;
    _activePlayerCar = holder;
    console.log("Loaded real models/car.glb with shadows & wheel rig!");
  }, () => {
    loadFormaDefender();
  });

  // 2. Player's REAL downloaded 3D Steering Wheel mounted in driver cockpit (models/cockpit_wheel.glb)
  queueGlb("models/cockpit_wheel.glb", (gltf) => {
    const cw = gltf.scene;
    normalizeModel(cw, 0.42);
    // Center the wheel on its own origin so Z-axis rotation spins cleanly around the hub
    cw.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(cw);
    const c = new THREE.Vector3();
    b.getCenter(c);
    cw.position.sub(c);

    const wrap = new THREE.Group();
    wrap.add(cw);
    // Positioned right in front of the interior camera (-0.32, 1.48, +0.28 looking toward -Z)
    wrap.position.set(-0.32, 1.24, -0.42);
    wrap.rotation.x = -0.32;
    wrap.visible = false;
    carBodyTilt.add(wrap);
    cockpitWheelMesh = wrap;
    console.log("Mounted real 3D models/cockpit_wheel.glb!");
  });

  // 3. Player's REAL downloaded 3D Gear Shifter mounted in center console (models/cockpit_gear.glb)
  queueGlb("models/cockpit_gear.glb", (gltf) => {
    const cg = gltf.scene;
    normalizeModel(cg, 0.34);
    const wrap = new THREE.Group();
    wrap.add(cg);
    // Positioned cleanly in lower-right center console in CAM: INTERIOR
    wrap.position.set(0.06, 0.96, -0.48);
    wrap.rotation.y = Math.PI;
    wrap.visible = false;
    carBodyTilt.add(wrap);
    cockpitGearMesh = wrap;
    console.log("Mounted real 3D models/cockpit_gear.glb!");
  });

  // 4. Real sculpted 3D trees (models/tree.glb) covering the ENTIRE highway corridor (-80m to +520m!)
  queueGlb("models/tree.glb", (gltf) => {
    const baseTree = gltf.scene;
    baseTree.updateMatrixWorld(true);
    const tb = new THREE.Box3().setFromObject(baseTree);
    const ts = new THREE.Vector3(); tb.getSize(ts);
    const tScale = 8.4 / Math.max(ts.y, 0.001);
    baseTree.scale.setScalar(tScale);
    baseTree.position.y -= tb.min.y * tScale;
    _optimizeLoadedModel(baseTree);
    for (let i = 0; i < 76; i++) {
      const clone = baseTree.clone(true);
      const side = i % 2 === 0 ? -1 : 1;
      const band = Math.floor(i / 2) % 3;
      const tx = -80 + (Math.floor(i / 2) * 18.5) + (Math.random() - 0.5) * 6;
      const tz = side * (9.5 + band * 12.5 + Math.random() * 8.0);
      clone.position.set(tx, getTerrainHeight(tx, tz) - 0.15, tz);
      clone.rotation.y = Math.random() * Math.PI * 2;
      clone.scale.multiplyScalar(0.85 + Math.random() * 0.65);
      scene.add(clone);
    }
    console.log("Loaded real models/tree.glb across full highway!");
  });

  // 5. Real roadside grass clumps (models/grass.glb)
  queueGlb("models/grass.glb", (gltf) => {
    const gBase = gltf.scene;
    const gb = new THREE.Box3().setFromObject(gBase);
    const gs = new THREE.Vector3(); gb.getSize(gs);
    const gScale = 0.95 / Math.max(gs.y, 0.001);
    gBase.scale.setScalar(gScale);
    gBase.position.y -= gb.min.y * gScale;
    _optimizeLoadedModel(gBase);
    for (let i = 0; i < 36; i++) {
      const cl = gBase.clone(true);
      const side = i % 2 === 0 ? -1 : 1;
      const gx = -30 + i * 14.5 + (Math.random() - 0.5) * 3.0;
      const gz = side * (6.2 + Math.random() * 3.8);
      cl.position.set(gx, getTerrainHeight(gx, gz) - 0.05, gz);
      cl.rotation.y = Math.random() * Math.PI * 2;
      cl.scale.multiplyScalar(0.85 + Math.random() * 0.65);
      scene.add(cl);
    }
  });

  // 6. Animated walking/jogging/waving Boy NPC (models/guy.glb)
  queueGlb("models/guy.glb", (gltf) => {
    const guy = gltf.scene;
    normalizeModel(guy, 1.85);
    const gx = 48, gz = 6.8;
    guy.position.set(gx, getTerrainHeight(gx, gz) - 0.02, gz);
    scene.add(guy);
    if (gltf.animations && gltf.animations.length > 0) {
      const mx = new THREE.AnimationMixer(guy);
      mx.clipAction(gltf.animations[0]).play();
      animMixers.push(mx);
    }
    const ob = { x: gx, z: gz, r: 0.85, label: "EXPLORER" };
    obstacles.push(ob);
    walkers.push({ obj: guy, type: "npc", x0: 34, x1: 72, z0: 6.8, dir: 1, speed: 1.55, runSpeed: 3.1, phase: 0.0, rotOffset: Math.PI / 2, obstacle: ob });
  });

  // 7. Real forest boulders (models/boulder.glb)
  queueGlb("models/boulder.glb", (gltf) => {
    const bBase = gltf.scene;
    normalizeModel(bBase, 2.8);
    scene.children.forEach((ch) => { if (ch.userData && ch.userData.isFallbackRock) ch.visible = false; });
    const spots = [
      [28, -5.8, 0.9], [36, 6.2, 1.2], [48, -6.5, 1.1], [58, 6.8, 0.85],
      [68, -6.2, 1.35], [79, 6.4, 1.0], [92, -6.8, 1.25], [100, 6.1, 0.95],
      [185, -7.2, 1.4], [260, 7.5, 1.3], [340, -7.8, 1.5], [415, 7.2, 1.25]
    ];
    spots.forEach(([rx, rz, sc], i) => {
      const rock = bBase.clone(true);
      rock.position.set(rx, getTerrainHeight(rx, rz) - 0.18, rz);
      rock.rotation.y = i * 1.3;
      rock.scale.multiplyScalar(sc);
      scene.add(rock);
      obstacles.push({ x: rx, z: rz, r: 1.2 * sc });
    });
  });

  // 8. Mountain campsite (models/camp.glb)
  queueGlb("models/camp.glb", (gltf) => {
    const camp = gltf.scene;
    normalizeModel(camp, 10.5);
    const cx = 62, cz = 17.5;
    camp.position.set(cx, getTerrainHeight(cx, cz) - 0.1, cz);
    camp.rotation.y = -0.45;
    scene.add(camp);
    obstacles.push({ x: cx, z: cz, r: 4.5, label: "CAMP" });
  });

  // 9. Mossy fallen logs (models/log.glb)
  queueGlb("models/log.glb", (gltf) => {
    const logBase = gltf.scene;
    normalizeModel(logBase, 4.8);
    [[34, -5.4, 0.45], [52, 5.9, -0.52], [72, -5.6, 0.35], [90, 5.7, -0.4]].forEach(([lx, lz, rot]) => {
      const lg = logBase.clone(true);
      lg.position.set(lx, getTerrainHeight(lx, lz) - 0.08, lz);
      lg.rotation.y = rot;
      scene.add(lg);
    });
  });

  // 10. Forest cabin / house (models/house.glb)
  queueGlb("models/house.glb", (gltf) => {
    const house = gltf.scene;
    normalizeModel(house, 13.0);
    const hx = 88, hz = -21.0;
    house.position.set(hx, getTerrainHeight(hx, hz) - 0.1, hz);
    house.rotation.y = 0.35;
    scene.add(house);
    obstacles.push({ x: hx, z: hz, r: 6.2, label: "CABIN" });
  });

  // 11. Gravel road overlay (models/gravel_road.glb)
  queueGlb("models/gravel_road.glb", (gltf) => {
    const gr = gltf.scene;
    normalizeModel(gr, 24.0);
    const gx = 24, gz = 0;
    gr.position.set(gx, getTerrainHeight(gx, gz) + 0.03, gz);
    scene.add(gr);
  });

  // 12. Real forest wildlife deer (models/deer.glb)
  queueGlb("models/deer.glb", (gltf) => {
    const baseDeer = gltf.scene;
    normalizeModel(baseDeer, 2.1);
    [[56, -7.4, 0.8], [76, 8.2, -1.9], [98, -7.6, 1.2]].forEach(([dx, dz, rot], idx) => {
      const d = baseDeer.clone(true);
      const baseY = getTerrainHeight(dx, dz) - 0.05;
      d.position.set(dx, baseY, dz);
      d.rotation.y = rot;
      scene.add(d);
      if (gltf.animations && gltf.animations.length > 0 && idx === 0) {
        const mx = new THREE.AnimationMixer(d);
        mx.clipAction(gltf.animations[0]).play();
        animMixers.push(mx);
      }
      const ob = { x: dx, z: dz, r: 1.0, label: "DEER" };
      obstacles.push(ob);
      walkers.push({ obj: d, type: "idle", x0: dx, z0: dz, baseY, rot0: rot, phase: idx * 2.1, speed: 0.9, obstacle: ob });
    });
  });

  // 13-15. Parked M725, SRT Viper, F1 Car
  queueGlb("models/m725.glb", (gltf) => {
    const m725 = gltf.scene;
    normalizeModel(m725, 5.4);
    const mx = 128, mz = -11.5;
    m725.position.set(mx, getTerrainHeight(mx, mz) - 0.05, mz);
    m725.rotation.y = 0.4;
    scene.add(m725);
    obstacles.push({ x: mx, z: mz, r: 2.8, label: "M725" });
  });

  queueGlb("models/viper.glb", (gltf) => {
    const viper = gltf.scene;
    normalizeModel(viper, 4.7);
    const vx = 175, vz = 10.5;
    viper.position.set(vx, getTerrainHeight(vx, vz) - 0.05, vz);
    viper.rotation.y = -2.6;
    scene.add(viper);
    obstacles.push({ x: vx, z: vz, r: 2.4, label: "VIPER" });
  });

  queueGlb("models/f1.glb", (gltf) => {
    const f1 = gltf.scene;
    normalizeModel(f1, 5.0);
    const fx = 228, fz = -9.5;
    f1.position.set(fx, getTerrainHeight(fx, fz) - 0.05, fz);
    f1.rotation.y = 1.1;
    scene.add(f1);
    obstacles.push({ x: fx, z: fz, r: 2.3, label: "F1" });
  });

  queueGlb("models/forest_pack.glb", (gltf) => {
    const fp = gltf.scene;
    normalizeModel(fp, 26.0);
    fp.position.set(148, getTerrainHeight(148, -24) - 0.2, -24);
    fp.rotation.y = 0.6;
    scene.add(fp);
  });

  // ===== ZONE-STREAMED HEAVY PACK (loads cleanly as player approaches each area) =====

  registerZoneGlb("models/girl.glb", 54, -6.8, 95, (gltf) => {
    const girl = gltf.scene;
    normalizeModel(girl, 1.72);
    const gx = 54, gz = -6.8;
    girl.position.set(gx, getTerrainHeight(gx, gz) - 0.02, gz);
    scene.add(girl);
    if (gltf.animations && gltf.animations.length > 0) {
      const mx = new THREE.AnimationMixer(girl);
      mx.clipAction(gltf.animations[0]).play();
      animMixers.push(mx);
    }
    const ob = { x: gx, z: gz, r: 0.85, label: "COMPANION" };
    obstacles.push(ob);
    walkers.push({ obj: girl, type: "npc", x0: 36, x1: 74, z0: -6.8, dir: -1, speed: 1.45, runSpeed: 2.95, phase: 1.7, rotOffset: Math.PI / 2, obstacle: ob });
  });

  registerZoneGlb("models/gun_deagle.glb", 62.2, 16.5, 50, (gltf) => {
    const gd = gltf.scene;
    normalizeModel(gd, 0.45);
    gd.position.set(62.2, getTerrainHeight(62.2, 16.5) + 0.82, 16.5);
    gd.rotation.y = 0.6;
    scene.add(gd);
  });
  registerZoneGlb("models/gun_m1918.glb", 63.2, 16.8, 50, (gltf) => {
    const gm = gltf.scene;
    normalizeModel(gm, 1.05);
    gm.position.set(63.2, getTerrainHeight(63.2, 16.8) + 0.78, 16.8);
    gm.rotation.y = -0.4;
    scene.add(gm);
  });

  registerZoneGlb("models/bridge.glb", 112, -34, 110, (gltf) => {
    const br = gltf.scene;
    normalizeModel(br, 26.0);
    br.position.set(112, getTerrainHeight(112, -34) - 0.1, -34);
    br.rotation.y = 0.2;
    scene.add(br);
  });

  registerZoneGlb("models/grass_chunks.glb", 145, 18, 110, (gltf) => {
    const gc = gltf.scene;
    normalizeModel(gc, 18.0);
    gc.position.set(145, getTerrainHeight(145, 18) - 0.1, 18);
    scene.add(gc);
  });

  registerZoneGlb("models/tree_gn.glb", 165, -22, 110, (gltf) => {
    const tg = gltf.scene;
    normalizeModel(tg, 12.0);
    tg.position.set(165, getTerrainHeight(165, -22) - 0.2, -22);
    tg.rotation.y = 0.8;
    scene.add(tg);
  });

  registerZoneGlb("models/tree_road.glb", 205, 22, 125, (gltf) => {
    const tr = gltf.scene;
    normalizeModel(tr, 30.0);
    tr.position.set(205, getTerrainHeight(205, 22) - 0.2, 22);
    scene.add(tr);
  });

  registerZoneGlb("models/veg_mix.glb", 245, 18, 125, (gltf) => {
    const vm = gltf.scene;
    normalizeModel(vm, 20.0);
    vm.position.set(245, getTerrainHeight(245, 18) - 0.1, 18);
    scene.add(vm);
  });

  registerZoneGlb("models/low_poly_forest.glb", 250, -45, 130, (gltf) => {
    const lf = gltf.scene;
    normalizeModel(lf, 52.0);
    lf.position.set(250, getTerrainHeight(250, -45) - 0.3, -45);
    scene.add(lf);
  });

  registerZoneGlb("models/m725_dup.glb", 265, -12.5, 120, (gltf) => {
    const m2 = gltf.scene;
    normalizeModel(m2, 5.4);
    m2.position.set(265, getTerrainHeight(265, -12.5) - 0.05, -12.5);
    m2.rotation.y = -0.35;
    scene.add(m2);
    obstacles.push({ x: 265, z: -12.5, r: 2.8, label: "M725-2" });
  });

  registerZoneGlb("models/snow_road.glb", 280, -24, 135, (gltf) => {
    const sr = gltf.scene;
    normalizeModel(sr, 32.0);
    sr.position.set(280, getTerrainHeight(280, -24) - 0.2, -24);
    sr.rotation.y = 0.25;
    scene.add(sr);
  });

  registerZoneGlb("models/night_forest.glb", 365, 22, 140, (gltf) => {
    const nf = gltf.scene;
    normalizeModel(nf, 34.0);
    nf.position.set(365, getTerrainHeight(365, 22) - 0.2, 22);
    nf.rotation.y = -0.3;
    scene.add(nf);
  });

  registerZoneGlb("models/update_dirt_road.glb", 420, -18, 120, (gltf) => {
    const ur = gltf.scene;
    normalizeModel(ur, 42.0);
    ur.position.set(420, getTerrainHeight(420, -18) - 0.15, -18);
    scene.add(ur);
  });

  registerZoneGlb("models/cloud.glb", 160, 0, 140, (gltf) => {
    const cl = gltf.scene;
    normalizeModel(cl, 48.0);
    cl.position.set(160, 72, -120);
    scene.add(cl);
  });
  registerZoneGlb("models/skybox_basic.glb", 200, 0, 140, (gltf) => {
    const sb = gltf.scene;
    sb.scale.setScalar(0.01);
    sb.visible = false;
    scene.add(sb);
  });
}


const _playerCarCache = {};
let _activePlayerCar = null;
const _carWheelCache = {};

function _setActivePlayerCar(id, groupObj) {
  if (_activePlayerCar) _activePlayerCar.visible = false;
  _activePlayerCar = groupObj;
  _activePlayerCar.visible = true;
  const cachedWheels = _carWheelCache[id];
  ["fl", "fr", "rl", "rr"].forEach((k) => {
    wheelPivots[k] = cachedWheels ? cachedWheels[k] : null;
  });
}

function switchPlayerVehicle(spec) {
  if (!spec) return;
  if (_playerCarCache[spec.id]) {
    _setActivePlayerCar(spec.id, _playerCarCache[spec.id]);
    return;
  }
  queueGlb(spec.url, (gltf) => {
    const model = gltf.scene;
    normalizeModel(model, spec.length || 4.9);
    model.rotation.y += Math.PI;
    model.traverse((ch) => { if (ch.isMesh) ch.castShadow = true; });
    const holder = new THREE.Group();
    holder.add(model);
    carBodyTilt.add(holder);
    // Rig wheels inside this car's own holder so switching cars preserves each car's spinning tires!
    const prevPivots = { fl: wheelPivots.fl, fr: wheelPivots.fr, rl: wheelPivots.rl, rr: wheelPivots.rr };
    wheelPivots.fl = wheelPivots.fr = wheelPivots.rl = wheelPivots.rr = null;
    rigExternalCarWheels(model, holder);
    _carWheelCache[spec.id] = { fl: wheelPivots.fl, fr: wheelPivots.fr, rl: wheelPivots.rl, rr: wheelPivots.rr };
    _playerCarCache[spec.id] = holder;
    _setActivePlayerCar(spec.id, holder);
  });
}
