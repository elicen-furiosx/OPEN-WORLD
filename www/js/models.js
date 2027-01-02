// APEX OVERLAND 4x4 — External GLB Model Loader & NPC/Wildlife Animations
// ----- Auto-Load Real External GLB Models from ./models/ (Termux / APK Kit) -----
const animMixers = [];
const walkers = [];
let cockpitWheelMesh = null;
let cockpitGearMesh = null;

function loadExternalCarAndProps() {
  const gltfLoader = new THREE.GLTFLoader();

  function normalizeModel(model, targetLength) {
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxHoriz = Math.max(size.x, size.z, 0.001);
    const sc = targetLength / maxHoriz;
    model.scale.setScalar(sc);
    model.updateMatrixWorld(true);
    // Orient longest horizontal axis along Z (forward = -Z)
    if (size.x > size.z * 1.15) model.rotation.y = Math.PI / 2;
    model.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(model);
    const c = new THREE.Vector3();
    b2.getCenter(c);
    model.position.x -= c.x;
    model.position.z -= c.z;
    model.position.y -= b2.min.y;
    model.traverse((ch) => {
      if (ch.isMesh) {
        ch.castShadow = true;
        ch.receiveShadow = true;
        if (ch.material) {
          ch.material.envMapIntensity = 0.85;
          const nm = (ch.name + " " + (ch.material.name || "")).toLowerCase();
          if (nm.includes("tail") || nm.includes("brake") || nm.includes("rear_light")) tailLightMats.push(ch.material);
        }
      }
    });
  }

  // 1. Try loading real 4x4 SUV (models/car.glb); fallback to built-in Forma Defender
  gltfLoader.load("models/car.glb", (gltf) => {
    const model = gltf.scene;
    normalizeModel(model, 4.9);
    model.rotation.y += Math.PI;
    carBodyTilt.add(model);
    console.log("Loaded real models/car.glb!");
  }, undefined, () => {
    loadFormaDefender();
  });

  // 2. Optional real sculpted 3D tree (models/tree.glb) along forest trail
  gltfLoader.load("models/tree.glb", (gltf) => {
    const baseTree = gltf.scene;
    baseTree.updateMatrixWorld(true);
    const tb = new THREE.Box3().setFromObject(baseTree);
    const ts = new THREE.Vector3(); tb.getSize(ts);
    const tScale = 7.5 / Math.max(ts.y, 0.001);
    baseTree.scale.setScalar(tScale);
    baseTree.position.y -= tb.min.y * tScale;
    baseTree.traverse((c) => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = true; } });
    for (let i = 0; i < 36; i++) {
      const clone = baseTree.clone(true);
      const side = i % 2 === 0 ? -1 : 1;
      const tx = -45 + (i * 10.5) + (Math.random() - 0.5) * 4;
      const tz = side * (11.5 + Math.random() * 14.0);
      clone.position.set(tx, getTerrainHeight(tx, tz) - 0.15, tz);
      clone.rotation.y = Math.random() * Math.PI * 2;
      const s = 0.8 + Math.random() * 0.55;
      clone.scale.multiplyScalar(s);
      scene.add(clone);
    }
    console.log("Loaded real models/tree.glb!");
  }, undefined, () => {});

  // 3. Optional real grass clumps (models/grass.glb) lining muddy road shoulders
  gltfLoader.load("models/grass.glb", (gltf) => {
    const gBase = gltf.scene;
    const gb = new THREE.Box3().setFromObject(gBase);
    const gs = new THREE.Vector3(); gb.getSize(gs);
    const gScale = 0.9 / Math.max(gs.y, 0.001);
    gBase.scale.setScalar(gScale);
    gBase.position.y -= gb.min.y * gScale;
    for (let i = 0; i < 42; i++) {
      const cl = gBase.clone(true);
      const side = i % 2 === 0 ? -1 : 1;
      const gx = -30 + i * 8.2 + (Math.random() - 0.5) * 2.0;
      const gz = side * (6.1 + Math.random() * 3.8);
      cl.position.set(gx, getTerrainHeight(gx, gz) - 0.05, gz);
      cl.rotation.y = Math.random() * Math.PI * 2;
      cl.scale.multiplyScalar(0.8 + Math.random() * 0.7);
      scene.add(cl);
    }
    console.log("Loaded real models/grass.glb!");
  }, undefined, () => {});

  // 4. Optional real mountain campsite (models/camp.glb) & forest cabin (models/house.glb)
  gltfLoader.load("models/camp.glb", (gltf) => {
    const camp = gltf.scene;
    normalizeModel(camp, 10.5);
    const cx = 62, cz = 17.5;
    camp.position.set(cx, getTerrainHeight(cx, cz) - 0.1, cz);
    camp.rotation.y = -0.45;
    scene.add(camp);
    console.log("Loaded real models/camp.glb!");
  }, undefined, () => {});

  gltfLoader.load("models/house.glb", (gltf) => {
    const house = gltf.scene;
    normalizeModel(house, 13.0);
    const hx = 88, hz = -21.0;
    house.position.set(hx, getTerrainHeight(hx, hz) - 0.1, hz);
    house.rotation.y = 0.35;
    scene.add(house);
    console.log("Loaded real models/house.glb!");
  }, undefined, () => {});

  // 5. Real forest wildlife deer (models/deer.glb) with embedded + idle sway animation
  gltfLoader.load("models/deer.glb", (gltf) => {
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
      walkers.push({ obj: d, type: "idle", x0: dx, z0: dz, baseY, rot0: rot, phase: idx * 2.1, speed: 0.9 });
    });
    console.log("Loaded real models/deer.glb!");
  }, undefined, () => {});

  // bridge.glb disabled so road stays completely open and unobstructed

  // 7. Real forest boulders (models/boulder.glb) — hides fallback polygon boulders automatically!
  gltfLoader.load("models/boulder.glb", (gltf) => {
    const bBase = gltf.scene;
    normalizeModel(bBase, 2.8);
    scene.children.forEach((ch) => { if (ch.userData && ch.userData.isFallbackRock) ch.visible = false; });
    const spots = [
      [28, -5.8, 0.9], [36, 6.2, 1.2], [48, -6.5, 1.1], [58, 6.8, 0.85],
      [68, -6.2, 1.35], [79, 6.4, 1.0], [92, -6.8, 1.25], [100, 6.1, 0.95],
      [32, -16, 1.5], [55, -22, 1.7], [74, 18, 1.4], [12, -14, 1.2]
    ];
    spots.forEach(([rx, rz, sc], i) => {
      const rock = bBase.clone(true);
      rock.position.set(rx, getTerrainHeight(rx, rz) - 0.18, rz);
      rock.rotation.y = i * 1.3;
      rock.scale.multiplyScalar(sc);
      scene.add(rock);
      obstacles.push({ x: rx, z: rz, r: 1.2 * sc });
    });
    console.log("Loaded real models/boulder.glb!");
  }, undefined, () => {});

  // 8. Real mossy fallen tree log (models/log.glb) along muddy trail sides
  gltfLoader.load("models/log.glb", (gltf) => {
    const logBase = gltf.scene;
    normalizeModel(logBase, 4.8);
    [[34, -5.4, 0.45], [52, 5.9, -0.52], [72, -5.6, 0.35], [90, 5.7, -0.4]].forEach(([lx, lz, rot]) => {
      const lg = logBase.clone(true);
      lg.position.set(lx, getTerrainHeight(lx, lz) - 0.08, lz);
      lg.rotation.y = rot;
      scene.add(lg);
    });
    console.log("Loaded real models/log.glb!");
  }, undefined, () => {});

  // 9b. Animated walking man NPC (models/guy.glb) patrolling roadside shoulder
  gltfLoader.load("models/guy.glb", (gltf) => {
    const guy = gltf.scene;
    normalizeModel(guy, 1.85);
    const gx = 42, gz = 6.8;
    guy.position.set(gx, getTerrainHeight(gx, gz) - 0.02, gz);
    scene.add(guy);
    if (gltf.animations && gltf.animations.length > 0) {
      const mx = new THREE.AnimationMixer(guy);
      mx.clipAction(gltf.animations[0]).play();
      animMixers.push(mx);
    }
    walkers.push({ obj: guy, type: "walk", x0: 36, x1: 68, z0: 6.8, dir: 1, speed: 1.45, phase: 0.0, rotOffset: Math.PI / 2 });
    console.log("Loaded & animated real models/guy.glb!");
  }, undefined, () => {});

  // 9c. Animated walking girl NPC (models/girl.glb) patrolling opposite shoulder
  gltfLoader.load("models/girl.glb", (gltf) => {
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
    walkers.push({ obj: girl, type: "walk", x0: 38, x1: 72, z0: -6.8, dir: -1, speed: 1.35, phase: 1.7, rotOffset: Math.PI / 2 });
    console.log("Loaded & animated real models/girl.glb!");
  }, undefined, () => {});

  // cloud.glb disabled so the clean overcast misty sky panorama shines uninterrupted

  // 9e. Optional gravel road overlay patch (models/gravel_road.glb) near crossroads
  gltfLoader.load("models/gravel_road.glb", (gltf) => {
    const gr = gltf.scene;
    normalizeModel(gr, 24.0);
    const gx = 24, gz = 0;
    gr.position.set(gx, getTerrainHeight(gx, gz) + 0.03, gz);
    scene.add(gr);
    console.log("Loaded real models/gravel_road.glb!");
  }, undefined, () => {});

  // Lightweight single forest_pack backdrop (already on GitHub, far off-road)
  gltfLoader.load("models/forest_pack.glb", (gltf) => {
    const fp = gltf.scene;
    normalizeModel(fp, 24.0);
    fp.position.set(148, getTerrainHeight(148, -28) - 0.2, -28);
    fp.rotation.y = 0.6;
    scene.add(fp);
  }, undefined, () => {});

  // 10. M725 Military 4x4 Ambulance (models/m725.glb) parked at roadside outpost
  gltfLoader.load("models/m725.glb", (gltf) => {
    const m725 = gltf.scene;
    normalizeModel(m725, 5.4);
    const mx = 128, mz = -11.5;
    m725.position.set(mx, getTerrainHeight(mx, mz) - 0.05, mz);
    m725.rotation.y = 0.4;
    scene.add(m725);
    console.log("Loaded real models/m725.glb!");
  }, undefined, () => {});

  // 11. SRT Viper GTS-R (models/viper.glb) parked at trail pullout
  gltfLoader.load("models/viper.glb", (gltf) => {
    const viper = gltf.scene;
    normalizeModel(viper, 4.7);
    const vx = 175, vz = 10.5;
    viper.position.set(vx, getTerrainHeight(vx, vz) - 0.05, vz);
    viper.rotation.y = -2.6;
    scene.add(viper);
    console.log("Loaded real models/viper.glb!");
  }, undefined, () => {});

  // 12. Apex F1 Car (models/f1.glb) parked at scenic turnout
  gltfLoader.load("models/f1.glb", (gltf) => {
    const f1 = gltf.scene;
    normalizeModel(f1, 5.0);
    const fx = 228, fz = -9.5;
    f1.position.set(fx, getTerrainHeight(fx, fz) - 0.05, fz);
    f1.rotation.y = 1.1;
    scene.add(f1);
    console.log("Loaded real models/f1.glb!");
  }, undefined, () => {});

  // 13. Pine grove roadside vista (models/tree_road.glb)
  gltfLoader.load("models/tree_road.glb", (gltf) => {
    const tr = gltf.scene;
    normalizeModel(tr, 28.0);
    const tx = 205, tz = 24.0;
    tr.position.set(tx, getTerrainHeight(tx, tz) - 0.2, tz);
    tr.rotation.y = 0.0;
    scene.add(tr);
    console.log("Loaded real models/tree_road.glb!");
  }, undefined, () => {});

  // 14. Winter snow road overlook (models/snow_road.glb)
  gltfLoader.load("models/snow_road.glb", (gltf) => {
    const sr = gltf.scene;
    normalizeModel(sr, 30.0);
    const sx = 280, sz = -26.0;
    sr.position.set(sx, getTerrainHeight(sx, sz) - 0.2, sz);
    sr.rotation.y = 0.25;
    scene.add(sr);
    console.log("Loaded real models/snow_road.glb!");
  }, undefined, () => {});

  // 15. Night forest outpost (models/night_forest.glb)
  gltfLoader.load("models/night_forest.glb", (gltf) => {
    const nf = gltf.scene;
    normalizeModel(nf, 30.0);
    const nx = 325, nz = 26.0;
    nf.position.set(nx, getTerrainHeight(nx, nz) - 0.2, nz);
    nf.rotation.y = -0.3;
    scene.add(nf);
    console.log("Loaded real models/night_forest.glb!");
  }, undefined, () => {});

  // 16. Sculpted hero tree landmark (models/tree_gn.glb)
  gltfLoader.load("models/tree_gn.glb", (gltf) => {
    const tg = gltf.scene;
    normalizeModel(tg, 11.0);
    const tx = 165, tz = -22.0;
    tg.position.set(tx, getTerrainHeight(tx, tz) - 0.2, tz);
    tg.rotation.y = 0.8;
    scene.add(tg);
    console.log("Loaded real models/tree_gn.glb!");
  }, undefined, () => {});

  // 17. Meadow grass chunks patch (models/grass_chunks.glb)
  gltfLoader.load("models/grass_chunks.glb", (gltf) => {
    const gc = gltf.scene;
    normalizeModel(gc, 18.0);
    const gx = 145, gz = 18.0;
    gc.position.set(gx, getTerrainHeight(gx, gz) - 0.1, gz);
    scene.add(gc);
    console.log("Loaded real models/grass_chunks.glb!");
  }, undefined, () => {});

  // 18. Mixed forest vegetation patch (models/veg_mix.glb)
  gltfLoader.load("models/veg_mix.glb", (gltf) => {
    const vm = gltf.scene;
    normalizeModel(vm, 18.0);
    const vx = 245, vz = 20.0;
    vm.position.set(vx, getTerrainHeight(vx, vz) - 0.1, vz);
    scene.add(vm);
    console.log("Loaded real models/veg_mix.glb!");
  }, undefined, () => {});

  // 19. Real downloaded steering wheel mounted INSIDE driver cockpit (models/cockpit_wheel.glb)
  gltfLoader.load("models/cockpit_wheel.glb", (gltf) => {
    const cw = gltf.scene;
    normalizeModel(cw, 0.36);
    const wrap = new THREE.Group();
    wrap.add(cw);
    wrap.position.set(-0.32, 1.24, -0.78);
    wrap.rotation.x = -0.35;
    wrap.visible = false; // shown cleanly in CAM: INTERIOR
    carBodyTilt.add(wrap);
    cockpitWheelMesh = wrap;
    console.log("Mounted real models/cockpit_wheel.glb inside cockpit!");
  }, undefined, () => {});

  // 20. Real downloaded gear shifter mounted INSIDE center console (models/cockpit_gear.glb)
  gltfLoader.load("models/cockpit_gear.glb", (gltf) => {
    const cg = gltf.scene;
    normalizeModel(cg, 0.26);
    const wrap = new THREE.Group();
    wrap.add(cg);
    wrap.position.set(0.05, 1.00, -0.70);
    wrap.visible = false; // shown cleanly in CAM: INTERIOR
    carBodyTilt.add(wrap);
    cockpitGearMesh = wrap;
    console.log("Mounted real models/cockpit_gear.glb inside cockpit!");
  }, undefined, () => {});

  // 21. Camp prop (models/gun_deagle.glb) off-road near camp
  gltfLoader.load("models/gun_deagle.glb", (gltf) => {
    const gd = gltf.scene;
    normalizeModel(gd, 0.45);
    const gx = 62.2, gz = 16.5;
    gd.position.set(gx, getTerrainHeight(gx, gz) + 0.82, gz);
    gd.rotation.y = 0.6;
    scene.add(gd);
  }, undefined, () => {});

  // 22. Camp prop (models/gun_m1918.glb) off-road near camp
  gltfLoader.load("models/gun_m1918.glb", (gltf) => {
    const gm = gltf.scene;
    normalizeModel(gm, 1.05);
    const gx = 63.2, gz = 16.8;
    gm.position.set(gx, getTerrainHeight(gx, gz) + 0.78, gz);
    gm.rotation.y = -0.4;
    scene.add(gm);
  }, undefined, () => {});

  // 23. Distant low-poly forest horizon vista (models/low_poly_forest.glb)
  gltfLoader.load("models/low_poly_forest.glb", (gltf) => {
    const lf = gltf.scene;
    normalizeModel(lf, 52.0);
    lf.position.set(250, getTerrainHeight(250, -48) - 0.3, -48);
    scene.add(lf);
  }, undefined, () => {});

  // 24. Optional scenic trail extension far off-road (models/update_dirt_road.glb)
  gltfLoader.load("models/update_dirt_road.glb", (gltf) => {
    const ur = gltf.scene;
    normalizeModel(ur, 42.0);
    ur.position.set(345, getTerrainHeight(345, -18) - 0.15, -18);
    scene.add(ur);
  }, undefined, () => {});

  // skybox_basic.glb intentionally skipped so golden-hour HDR sunset sky stays visible
}

