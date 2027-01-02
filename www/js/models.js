// APEX OVERLAND 4x4 — Sequential & Zone-Streamed External GLB Model Loader
// Loads ALL 31 downloaded .glb models cleanly ONE AT A TIME so Android WebView never OOM-crashes!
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
      m.envMapIntensity = 0.8;
      if (m.map) m.map.anisotropy = 1;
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

function _pumpGlbQueue() {
  if (_glbBusy || _glbQueue.length === 0 || webglContextLost) return;
  _glbBusy = true;
  const job = _glbQueue.shift();
  if (!_sharedGltfLoader) _sharedGltfLoader = new THREE.GLTFLoader();
  _sharedGltfLoader.load(
    job.url,
    (gltf) => {
      try { job.onLoad(gltf); } catch (err) { console.warn("GLB setup err:", job.url, err); }
      setTimeout(() => { _glbBusy = false; _pumpGlbQueue(); }, 110);
    },
    undefined,
    () => {
      if (job.onError) { try { job.onError(); } catch (_) {} }
      setTimeout(() => { _glbBusy = false; _pumpGlbQueue(); }, 60);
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
  // ===== PRIORITY HERO PACK (loads sequentially 1-by-1 right at startup) =====

  // 1. Player's real 4x4 SUV (models/car.glb) — falls back to built-in Defender only if missing
  queueGlb("models/car.glb", (gltf) => {
    const model = gltf.scene;
    normalizeModel(model, 4.9);
    model.rotation.y += Math.PI;
    carBodyTilt.add(model);
    console.log("Loaded real models/car.glb!");
  }, () => {
    loadFormaDefender();
  });

  // 2. Real sculpted 3D trees (models/tree.glb) lining the forest trail (zero cartoon cones!)
  queueGlb("models/tree.glb", (gltf) => {
    const baseTree = gltf.scene;
    baseTree.updateMatrixWorld(true);
    const tb = new THREE.Box3().setFromObject(baseTree);
    const ts = new THREE.Vector3(); tb.getSize(ts);
    const tScale = 7.8 / Math.max(ts.y, 0.001);
    baseTree.scale.setScalar(tScale);
    baseTree.position.y -= tb.min.y * tScale;
    _optimizeLoadedModel(baseTree);
    for (let i = 0; i < 40; i++) {
      const clone = baseTree.clone(true);
      const side = i % 2 === 0 ? -1 : 1;
      const band = Math.floor(i / 2) % 3;
      const tx = -40 + (Math.floor(i / 2) * 18.0) + (Math.random() - 0.5) * 5;
      const tz = side * (11.0 + band * 13.5 + Math.random() * 7.5);
      clone.position.set(tx, getTerrainHeight(tx, tz) - 0.15, tz);
      clone.rotation.y = Math.random() * Math.PI * 2;
      clone.scale.multiplyScalar(0.85 + Math.random() * 0.6);
      scene.add(clone);
    }
    console.log("Loaded real models/tree.glb!");
  });

  // 3. Real roadside grass clumps (models/grass.glb)
  queueGlb("models/grass.glb", (gltf) => {
    const gBase = gltf.scene;
    const gb = new THREE.Box3().setFromObject(gBase);
    const gs = new THREE.Vector3(); gb.getSize(gs);
    const gScale = 0.9 / Math.max(gs.y, 0.001);
    gBase.scale.setScalar(gScale);
    gBase.position.y -= gb.min.y * gScale;
    _optimizeLoadedModel(gBase);
    for (let i = 0; i < 28; i++) {
      const cl = gBase.clone(true);
      const side = i % 2 === 0 ? -1 : 1;
      const gx = -20 + i * 11.0 + (Math.random() - 0.5) * 2.0;
      const gz = side * (6.2 + Math.random() * 3.5);
      cl.position.set(gx, getTerrainHeight(gx, gz) - 0.05, gz);
      cl.rotation.y = Math.random() * Math.PI * 2;
      cl.scale.multiplyScalar(0.8 + Math.random() * 0.65);
      scene.add(cl);
    }
  });

  // 4. Animated walking/jogging/waving Boy NPC (models/guy.glb)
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

  // 5. Real forest boulders (models/boulder.glb)
  queueGlb("models/boulder.glb", (gltf) => {
    const bBase = gltf.scene;
    normalizeModel(bBase, 2.8);
    scene.children.forEach((ch) => { if (ch.userData && ch.userData.isFallbackRock) ch.visible = false; });
    const spots = [
      [28, -5.8, 0.9], [36, 6.2, 1.2], [48, -6.5, 1.1], [58, 6.8, 0.85],
      [68, -6.2, 1.35], [79, 6.4, 1.0], [92, -6.8, 1.25], [100, 6.1, 0.95]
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

  // 6. Mountain campsite (models/camp.glb)
  queueGlb("models/camp.glb", (gltf) => {
    const camp = gltf.scene;
    normalizeModel(camp, 10.5);
    const cx = 62, cz = 17.5;
    camp.position.set(cx, getTerrainHeight(cx, cz) - 0.1, cz);
    camp.rotation.y = -0.45;
    scene.add(camp);
    obstacles.push({ x: cx, z: cz, r: 4.5, label: "CAMP" });
  });

  // 7. Mossy fallen logs (models/log.glb)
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

  // 8. Forest cabin / house (models/house.glb)
  queueGlb("models/house.glb", (gltf) => {
    const house = gltf.scene;
    normalizeModel(house, 13.0);
    const hx = 88, hz = -21.0;
    house.position.set(hx, getTerrainHeight(hx, hz) - 0.1, hz);
    house.rotation.y = 0.35;
    scene.add(house);
    obstacles.push({ x: hx, z: hz, r: 6.2, label: "CABIN" });
  });

  // 9. Gravel road overlay (models/gravel_road.glb)
  queueGlb("models/gravel_road.glb", (gltf) => {
    const gr = gltf.scene;
    normalizeModel(gr, 24.0);
    const gx = 24, gz = 0;
    gr.position.set(gx, getTerrainHeight(gx, gz) + 0.03, gz);
    scene.add(gr);
  });

  // 10. Real forest wildlife deer (models/deer.glb)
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

  // 11. Parked M725 Military 4x4 (models/m725.glb)
  queueGlb("models/m725.glb", (gltf) => {
    const m725 = gltf.scene;
    normalizeModel(m725, 5.4);
    const mx = 128, mz = -11.5;
    m725.position.set(mx, getTerrainHeight(mx, mz) - 0.05, mz);
    m725.rotation.y = 0.4;
    scene.add(m725);
    obstacles.push({ x: mx, z: mz, r: 2.8, label: "M725" });
  });

  // 12. Parked SRT Viper GTS-R (models/viper.glb)
  queueGlb("models/viper.glb", (gltf) => {
    const viper = gltf.scene;
    normalizeModel(viper, 4.7);
    const vx = 175, vz = 10.5;
    viper.position.set(vx, getTerrainHeight(vx, vz) - 0.05, vz);
    viper.rotation.y = -2.6;
    scene.add(viper);
    obstacles.push({ x: vx, z: vz, r: 2.4, label: "VIPER" });
  });

  // 13. Parked Apex F1 Car (models/f1.glb)
  queueGlb("models/f1.glb", (gltf) => {
    const f1 = gltf.scene;
    normalizeModel(f1, 5.0);
    const fx = 228, fz = -9.5;
    f1.position.set(fx, getTerrainHeight(fx, fz) - 0.05, fz);
    f1.rotation.y = 1.1;
    scene.add(f1);
    obstacles.push({ x: fx, z: fz, r: 2.3, label: "F1" });
  });

  // 14. Forest pack backdrop (models/forest_pack.glb)
  queueGlb("models/forest_pack.glb", (gltf) => {
    const fp = gltf.scene;
    normalizeModel(fp, 24.0);
    fp.position.set(148, getTerrainHeight(148, -28) - 0.2, -28);
    fp.rotation.y = 0.6;
    scene.add(fp);
  });

  // 15. Cockpit wheel (models/cockpit_wheel.glb)
  queueGlb("models/cockpit_wheel.glb", (gltf) => {
    const cw = gltf.scene;
    normalizeModel(cw, 0.36);
    const wrap = new THREE.Group();
    wrap.add(cw);
    wrap.position.set(-0.32, 1.24, -0.78);
    wrap.rotation.x = -0.35;
    wrap.visible = false;
    carBodyTilt.add(wrap);
    cockpitWheelMesh = wrap;
  });

  // ===== ZONE-STREAMED HEAVY PACK (loads automatically as you drive near each zone) =====

  // 16. Girl NPC (models/girl.glb — 39M, streams when within 90m of trail camp)
  registerZoneGlb("models/girl.glb", 54, -6.8, 90, (gltf) => {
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

  // 17-18. Camp props (models/gun_deagle.glb & models/gun_m1918.glb)
  registerZoneGlb("models/gun_deagle.glb", 62.2, 16.5, 45, (gltf) => {
    const gd = gltf.scene;
    normalizeModel(gd, 0.45);
    gd.position.set(62.2, getTerrainHeight(62.2, 16.5) + 0.82, 16.5);
    gd.rotation.y = 0.6;
    scene.add(gd);
  });
  registerZoneGlb("models/gun_m1918.glb", 63.2, 16.8, 45, (gltf) => {
    const gm = gltf.scene;
    normalizeModel(gm, 1.05);
    gm.position.set(63.2, getTerrainHeight(63.2, 16.8) + 0.78, 16.8);
    gm.rotation.y = -0.4;
    scene.add(gm);
  });

  // 19. River bridge landmark (models/bridge.glb)
  registerZoneGlb("models/bridge.glb", 112, -34, 95, (gltf) => {
    const br = gltf.scene;
    normalizeModel(br, 26.0);
    br.position.set(112, getTerrainHeight(112, -34) - 0.1, -34);
    br.rotation.y = 0.2;
    scene.add(br);
  });

  // 20. Meadow grass chunks (models/grass_chunks.glb)
  registerZoneGlb("models/grass_chunks.glb", 145, 18, 95, (gltf) => {
    const gc = gltf.scene;
    normalizeModel(gc, 18.0);
    gc.position.set(145, getTerrainHeight(145, 18) - 0.1, 18);
    scene.add(gc);
  });

  // 21. Sculpted hero tree (models/tree_gn.glb)
  registerZoneGlb("models/tree_gn.glb", 165, -22, 95, (gltf) => {
    const tg = gltf.scene;
    normalizeModel(tg, 11.0);
    tg.position.set(165, getTerrainHeight(165, -22) - 0.2, -22);
    tg.rotation.y = 0.8;
    scene.add(tg);
  });

  // 22. Pine grove roadside vista (models/tree_road.glb)
  registerZoneGlb("models/tree_road.glb", 205, 24, 110, (gltf) => {
    const tr = gltf.scene;
    normalizeModel(tr, 28.0);
    tr.position.set(205, getTerrainHeight(205, 24) - 0.2, 24);
    scene.add(tr);
  });

  // 23. Mixed vegetation patch (models/veg_mix.glb)
  registerZoneGlb("models/veg_mix.glb", 245, 20, 110, (gltf) => {
    const vm = gltf.scene;
    normalizeModel(vm, 18.0);
    vm.position.set(245, getTerrainHeight(245, 20) - 0.1, 20);
    scene.add(vm);
  });

  // 24. Distant forest horizon (models/low_poly_forest.glb)
  registerZoneGlb("models/low_poly_forest.glb", 250, -48, 120, (gltf) => {
    const lf = gltf.scene;
    normalizeModel(lf, 52.0);
    lf.position.set(250, getTerrainHeight(250, -48) - 0.3, -48);
    scene.add(lf);
  });

  // 25. Second parked M725 outpost unit (models/m725_dup.glb)
  registerZoneGlb("models/m725_dup.glb", 265, -12.5, 110, (gltf) => {
    const m2 = gltf.scene;
    normalizeModel(m2, 5.4);
    m2.position.set(265, getTerrainHeight(265, -12.5) - 0.05, -12.5);
    m2.rotation.y = -0.35;
    scene.add(m2);
    obstacles.push({ x: 265, z: -12.5, r: 2.8, label: "M725-2" });
  });

  // 26. Alpine snow road overlook (models/snow_road.glb)
  registerZoneGlb("models/snow_road.glb", 280, -26, 120, (gltf) => {
    const sr = gltf.scene;
    normalizeModel(sr, 30.0);
    sr.position.set(280, getTerrainHeight(280, -26) - 0.2, -26);
    sr.rotation.y = 0.25;
    scene.add(sr);
  });

  // 27. Night forest outpost (models/night_forest.glb)
  registerZoneGlb("models/night_forest.glb", 325, 26, 120, (gltf) => {
    const nf = gltf.scene;
    normalizeModel(nf, 30.0);
    nf.position.set(325, getTerrainHeight(325, 26) - 0.2, 26);
    nf.rotation.y = -0.3;
    scene.add(nf);
  });

  // 28. Extended trail landmark (models/update_dirt_road.glb — 86M, loads only in far east zone)
  registerZoneGlb("models/update_dirt_road.glb", 345, -18, 95, (gltf) => {
    const ur = gltf.scene;
    normalizeModel(ur, 42.0);
    ur.position.set(345, getTerrainHeight(345, -18) - 0.15, -18);
    scene.add(ur);
  });

  // 29. Cockpit gear shifter (models/cockpit_gear.glb — loads after hero pack when cruising)
  registerZoneGlb("models/cockpit_gear.glb", 95, 0, 80, (gltf) => {
    const cg = gltf.scene;
    normalizeModel(cg, 0.26);
    const wrap = new THREE.Group();
    wrap.add(cg);
    wrap.position.set(0.05, 1.00, -0.70);
    wrap.visible = false;
    carBodyTilt.add(wrap);
    cockpitGearMesh = wrap;
  });

  // 30-31. High-altitude sky accents (models/cloud.glb & models/skybox_basic.glb)
  registerZoneGlb("models/cloud.glb", 160, 0, 120, (gltf) => {
    const cl = gltf.scene;
    normalizeModel(cl, 48.0);
    cl.position.set(160, 72, -120);
    scene.add(cl);
  });
  registerZoneGlb("models/skybox_basic.glb", 200, 0, 120, (gltf) => {
    const sb = gltf.scene;
    sb.scale.setScalar(0.01);
    sb.visible = false;
    scene.add(sb);
  });
}
