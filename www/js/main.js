// APEX OVERLAND 4x4 — Fixed-Timestep Physics, Animations, Camera & Render Loop
// ----- Main Loop -----
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(), camTarget = new THREE.Vector3();
const _tmpFogCol = new THREE.Color();
const FIXED_DT = 1 / 60;
let accum = 0;
let streamTimer = 0;

// ----- 5-Stage Open-World Mission & 3D Checkpoint Beacon System -----
const MISSIONS = [
  { name: "FOREST CABIN",       x: 88,  z: -12, reward: 25 },
  { name: "RIVER BRIDGE",       x: 118, z: -18, reward: 25 },
  { name: "VIPER TRAIL PULLOUT",x: 175, z: 2,   reward: 25 },
  { name: "ALPINE SNOW PASS",   x: 280, z: -6,  reward: 35 },
  { name: "NIGHT RAIN OUTPOST", x: 375, z: 4,   reward: 50 }
];
let activeMissionIdx = 0;
let missionToastTimer = 0;
const cpGroup = new THREE.Group();
const cpRing = new THREE.Mesh(
  new THREE.TorusGeometry(4.2, 0.24, 10, 32),
  new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 })
);
cpRing.rotation.x = Math.PI / 2;
cpRing.position.y = 0.5;
const cpBeam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.65, 1.4, 34, 12, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
);
cpBeam.position.y = 17;
cpGroup.add(cpRing, cpBeam);
scene.add(cpGroup);
function syncMissionBeacon() {
  const ms = MISSIONS[activeMissionIdx % MISSIONS.length];
  cpGroup.position.set(ms.x, getTerrainHeight(ms.x, ms.z) + 0.1, ms.z);
}
syncMissionBeacon();


function animate() {
  requestAnimationFrame(animate);
  if (webglContextLost) return;
  const rawDt = Math.min(clock.getDelta(), 0.05);
  accum = Math.min(accum + rawDt, FIXED_DT * 3);
  const dt = FIXED_DT;
  const t = clock.elapsedTime;
  if (accum < FIXED_DT) { renderer.render(scene, camera); return; }
  accum -= FIXED_DT;
  const gasOn = state.gas || keys.KeyW || keys.ArrowUp;
  const brakeOn = state.brake || keys.KeyS || keys.ArrowDown;

  if (!draggingWheel) {
    let kb = 0;
    if (keys.KeyA || keys.ArrowLeft) kb -= 1;
    if (keys.KeyD || keys.ArrowRight) kb += 1;
    state.steerInput = kb !== 0 ? state.steerInput + (kb - state.steerInput) * Math.min(1, dt * 8) : state.steerInput * Math.pow(0.06, dt);
    state.wheelAngleDeg = Math.max(-90, Math.min(90, state.steerInput * 90));
    wheelEl.style.transform = `rotate(${state.wheelAngleDeg}deg)`;
  }

  if (state.started && state.onFoot) {
    const moveDir = (gasOn ? 1 : 0) - (brakeOn ? 1 : 0);
    state.footHeading -= state.steerInput * 2.2 * dt;
    const walkSpd = 6.2;
    state.footX -= Math.sin(state.footHeading) * moveDir * walkSpd * dt;
    state.footZ -= Math.cos(state.footHeading) * moveDir * walkSpd * dt;
    state.speed = 0;
  } else if (state.started) {
    const vSpec = VEHICLE_FLEET[state.carIdx || 0];
    const spec = GEAR_SPECS[String(state.gear)], maxMs = (spec.maxKmh * vSpec.speedMult) / 3.6;
    if (gasOn && state.gear !== 0) {
      const dir = state.gear > 0 ? 1 : -1;
      state.speed += dir * spec.accel * vSpec.accelMult * dt;
      if (dir > 0 && state.speed > maxMs) state.speed = maxMs;
      if (dir < 0 && state.speed < -maxMs) state.speed = -maxMs;
    } else {
      state.speed *= Math.pow(0.46, dt);
      if (Math.abs(state.speed) < 0.08) state.speed = 0;
    }
    if (brakeOn) {
      const d = 22 * dt;
      state.speed = Math.abs(state.speed) <= d ? 0 : state.speed - Math.sign(state.speed) * d;
    }
    tailLightMats.forEach((m) => { m.emissiveIntensity = brakeOn ? 2.2 : 0.0; });

    const sf = Math.min(1, Math.abs(state.speed) / 4.2);
    state.heading -= state.steerInput * 1.65 * sf * (state.speed >= 0 ? 1 : -1) * dt;
    const lim = HALF_WORLD - 22;
    state.x = Math.max(-lim, Math.min(lim, state.x - Math.sin(state.heading) * state.speed * dt));
    state.z = Math.max(-lim, Math.min(lim, state.z - Math.cos(state.heading) * state.speed * dt));

    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i], dx = state.x - ob.x, dz = state.z - ob.z, mr = ob.r + 1.35, d2 = dx*dx + dz*dz;
      if (d2 < mr*mr && d2 > 0.001) {
        const d = Math.sqrt(d2), push = mr - d;
        state.x += (dx/d)*push; state.z += (dz/d)*push;
        if (Math.abs(state.speed) > 2.2) {
          spawnSparkBurst(state.x, getTerrainHeight(state.x, state.z), state.z);
          state.shake = Math.min(0.45, Math.abs(state.speed) * 0.03);
        }
        state.speed *= -0.28; state.suspBounce = 0.32;
      }
    }

    for (const c of coins) {
      if (c.taken) continue;
      c.mesh.rotation.y += dt * 2.5;
      const dx = state.x - c.x, dz = state.z - c.z;
      if (dx*dx + dz*dz < 9.0) {
        c.taken = true; c.mesh.visible = false; state.coins += 1;
        document.getElementById("coin-count").textContent = String(state.coins);
        playChime();
      }
    }

    const spinDelta = (state.speed / 0.44) * dt;
    ["fl", "fr", "rl", "rr"].forEach((k) => {
      const w = wheelPivots[k]; if (!w) return;
      w.spin.rotation.x -= spinDelta;
      if (k === "fl" || k === "fr") w.pivot.rotation.y = -state.steerInput * 0.48;
    });

    state.dustTimer += dt;
    if (Math.abs(state.speed) > 3.2 && state.dustTimer > 0.05) {
      state.dustTimer = 0;
      const zone = getCurrentZone(state.x, state.z);
      if (zone !== "CITY") {
        const col = zone === "MOUNTAINS" ? 0xb4bec7 : 0xa38258;
        const gy = getTerrainHeight(state.x, state.z);
        const bx = state.x + Math.sin(state.heading) * 1.95, bz = state.z + Math.cos(state.heading) * 1.95;
        spawnDust(bx + Math.cos(state.heading)*0.85, gy, bz - Math.sin(state.heading)*0.85, col, Math.abs(state.speed));
        spawnDust(bx - Math.cos(state.heading)*0.85, gy, bz + Math.sin(state.heading)*0.85, col, Math.abs(state.speed));
      }
    }

    if (engineOsc && engineFilter && !audioMuted) {
      const kmh = Math.abs(state.speed * 3.6);
      const ratio = spec.maxKmh > 0 ? Math.min(1, kmh / spec.maxKmh) : 0;
      engineOsc.frequency.setTargetAtTime((vSpec.pitchBase || 42) + ratio * 124 + (gasOn ? 18 : 0), audioCtx.currentTime, 0.08);
      engineFilter.frequency.setTargetAtTime(180 + ratio * 460 + (gasOn ? 140 : 0), audioCtx.currentTime, 0.08);
    }
  }

  const fwdX = -Math.sin(state.heading), fwdZ = -Math.cos(state.heading);
  const rgtX = Math.cos(state.heading), rgtZ = -Math.sin(state.heading);
  const hC = getTerrainHeight(state.x, state.z);
  const pitch = Math.atan2(getTerrainHeight(state.x + fwdX*1.4, state.z + fwdZ*1.4) - getTerrainHeight(state.x - fwdX*1.3, state.z - fwdZ*1.3), 2.7);
  const roll = Math.atan2(getTerrainHeight(state.x - rgtX*0.9, state.z - rgtZ*0.9) - getTerrainHeight(state.x + rgtX*0.9, state.z + rgtZ*0.9), 1.8) + state.steerInput * Math.min(0.08, Math.abs(state.speed)*0.004);
  state.suspBounce *= Math.pow(0.04, dt);

  carRoot.position.set(state.x, hC, state.z);
  carRoot.rotation.y = state.heading;
  carBodyTilt.rotation.x += (pitch - carBodyTilt.rotation.x) * Math.min(1, dt * 8);
  carBodyTilt.rotation.z += (roll - carBodyTilt.rotation.z) * Math.min(1, dt * 8);
  carBodyTilt.position.y = Math.sin(t * 14) * Math.min(0.03, Math.abs(state.speed)*0.002) + state.suspBounce * 0.15;

  for (const p of dustMeshes) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.mesh.visible = false; continue; }
    p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
    p.mesh.scale.x += dt * 2.1; p.mesh.scale.y += dt * 1.65;
    p.mesh.material.opacity = (p.life / p.maxLife) * 0.48;
  }
  for (const sp of sparkMeshes) {
    if (sp.life <= 0) continue;
    sp.life -= dt;
    if (sp.life <= 0) { sp.mesh.visible = false; continue; }
    sp.vy -= 14 * dt;
    sp.mesh.position.x += sp.vx * dt; sp.mesh.position.y += sp.vy * dt; sp.mesh.position.z += sp.vz * dt;
    sp.mesh.material.opacity = sp.life / sp.maxLife;
  }
  if (state.started) {
    exhaustTimer += dt;
    const rate = gasOn ? 0.08 : 0.22;
    if (exhaustTimer > rate) {
      exhaustTimer = 0;
      const ex = state.x + Math.sin(state.heading) * 2.15 + Math.cos(state.heading) * 0.52;
      const ez = state.z + Math.cos(state.heading) * 2.15 - Math.sin(state.heading) * 0.52;
      spawnDust(ex, getTerrainHeight(ex, ez) + 0.35, ez, 0x3b424c, gasOn ? 6 : 2);
    }
  }

  // Dynamic Biome Weather Particles (Light Mist / White Alpine Snow / Heavy Night Rain)
  const isSnow = (state.onFoot ? state.footX : state.x) >= 240 && (state.onFoot ? state.footX : state.x) < 360;
  const isNightRain = (state.onFoot ? state.footX : state.x) >= 360;
  rainMat.color.setHex(isSnow ? 0xffffff : 0xcbe3ff);
  rainMat.size = isSnow ? 0.24 : (isNightRain ? 0.16 : 0.10);
  rainMat.opacity = isSnow ? 0.78 : (isNightRain ? 0.72 : 0.34);
  const fallSpd = isSnow ? 3.2 : (isNightRain ? 21.0 : 11.5);
  rainPoints.position.set(state.x, hC, state.z);
  const rp = rainPoints.geometry.attributes.position;
  for (let i = 0; i < RAIN_COUNT; i++) {
    let ry = rp.getY(i) - dt * fallSpd;
    if (ry < 0) ry = 14;
    rp.setY(i, ry);
  }
  rp.needsUpdate = true;

  // Update 3D Mission Checkpoint Beacon & Progress
  cpRing.rotation.z = t * 1.6;
  cpRing.scale.setScalar(1.0 + Math.sin(t * 3.5) * 0.08);
  const curMs = MISSIONS[activeMissionIdx % MISSIONS.length];
  const mDist = Math.hypot((state.onFoot ? state.footX : state.x) - curMs.x, (state.onFoot ? state.footZ : state.z) - curMs.z);
  const mPill = document.getElementById("mission-pill");
  if (mPill) mPill.textContent = `MISSION ${(activeMissionIdx % MISSIONS.length) + 1}/${MISSIONS.length} • ${curMs.name} • ${Math.round(mDist)}M`;
  if (state.started && mDist < 9.5) {
    state.coins += curMs.reward;
    const cEl = document.getElementById("coin-count");
    if (cEl) cEl.textContent = String(state.coins);
    playChime();
    const toast = document.getElementById("mission-toast");
    if (toast) { toast.textContent = `${curMs.name} CLEARED! +${curMs.reward} COINS`; toast.classList.remove("hidden"); missionToastTimer = 2.6; }
    activeMissionIdx = (activeMissionIdx + 1) % MISSIONS.length;
    syncMissionBeacon();
  }
  if (missionToastTimer > 0) {
    missionToastTimer -= dt;
    if (missionToastTimer <= 0) {
      const toast = document.getElementById("mission-toast");
      if (toast) toast.classList.add("hidden");
    }
  }

  // Update GLB embedded animations & procedural walkers (guy, girl, deer)
  for (let i = 0; i < animMixers.length; i++) animMixers[i].update(dt);
  for (let i = 0; i < walkers.length; i++) {
    const w = walkers[i];
    if (w.type === "npc") {
      const pxRef = state.onFoot ? state.footX : state.x;
      const pzRef = state.onFoot ? state.footZ : state.z;
      const distP = Math.hypot(w.obj.position.x - pxRef, w.obj.position.z - pzRef);
      if (distP < 12.0) {
        const faceAng = Math.atan2(pxRef - w.obj.position.x, pzRef - w.obj.position.z);
        w.obj.rotation.y += (faceAng - w.obj.rotation.y) * Math.min(1, dt * 5);
        w.obj.position.y = getTerrainHeight(w.obj.position.x, w.obj.position.z) - 0.02 + Math.abs(Math.sin(t * 5.0 + w.phase)) * 0.05;
        w.obj.rotation.z = Math.sin(t * 8.0 + w.phase) * 0.09;
      } else {
        const isRunning = Math.sin(t * 0.45 + w.phase) > 0.35;
        const curSpd = isRunning ? w.runSpeed : w.speed;
        const bobFreq = isRunning ? 11.5 : 7.0;
        const bobAmp = isRunning ? 0.13 : 0.07;
        w.obj.position.x += w.dir * curSpd * dt;
        if (w.obj.position.x > w.x1) { w.obj.position.x = w.x1; w.dir = -1; }
        if (w.obj.position.x < w.x0) { w.obj.position.x = w.x0; w.dir = 1; }
        w.obj.position.y = getTerrainHeight(w.obj.position.x, w.z0) - 0.02 + Math.abs(Math.sin(t * bobFreq + w.phase)) * bobAmp;
        const targetRot = w.dir > 0 ? w.rotOffset : -w.rotOffset;
        w.obj.rotation.y += (targetRot - w.obj.rotation.y) * Math.min(1, dt * 6);
        w.obj.rotation.z = Math.sin(t * bobFreq + w.phase) * 0.045;
      }
      if (w.obstacle) { w.obstacle.x = w.obj.position.x; w.obstacle.z = w.obj.position.z; }
    } else if (w.type === "idle") {
      w.obj.position.y = w.baseY + Math.sin(t * 2.2 + w.phase) * 0.04;
      w.obj.rotation.y = w.rot0 + Math.sin(t * 0.65 + w.phase) * 0.16;
    } else if (w.type === "spin") {
      w.obj.rotation.y += dt * w.speed;
    }
  }

  // Dynamic Multi-Biome Weather Zones (Sunset Highway / Pine Gravel / Alpine Snow / Night Rain Forest)
  const wx = state.onFoot ? state.footX : state.x;
  const wz = state.onFoot ? state.footZ : state.z;
  let targetFogCol = 0x6e5462, targetFogDen = 0.0032, targetSunInt = 1.15, targetHemiInt = 0.62, bName = "SUNSET HIGHWAY • 4X4";
  if (wx >= 360) {
    targetFogCol = 0x162038; targetFogDen = 0.0068; targetSunInt = 0.35; targetHemiInt = 0.42; bName = "NIGHT RAIN FOREST";
  } else if (wx >= 240) {
    targetFogCol = 0xcad8e8; targetFogDen = 0.0052; targetSunInt = 0.95; targetHemiInt = 0.78; bName = "ALPINE SNOW PASS";
  } else if (wx >= 120) {
    targetFogCol = 0x5c6a5e; targetFogDen = 0.0044; targetSunInt = 0.90; targetHemiInt = 0.68; bName = "PINE GRAVEL TRAIL";
  }
  _tmpFogCol.setHex(targetFogCol);
  scene.fog.color.lerp(_tmpFogCol, dt * 0.9);
  scene.fog.density += (targetFogDen - scene.fog.density) * dt * 0.9;
  sunLight.intensity += (targetSunInt - sunLight.intensity) * dt * 0.9;
  if (typeof hemiLight !== "undefined") hemiLight.intensity += (targetHemiInt - hemiLight.intensity) * dt * 0.9;
  const bEl = document.getElementById("biome-text");
  if (bEl && bEl.textContent !== bName) bEl.textContent = bName;

  // Distance-based streaming for heavy far-zone GLBs (checked every 0.5s)
  streamTimer += dt;
  if (streamTimer >= 0.5) {
    streamTimer = 0;
    updateModelStreaming(wx, wz);
  }

  state.shake = Math.max(0, (state.shake || 0) - dt * 1.4);
  const shX = (Math.random() - 0.5) * state.shake;
  const shY = (Math.random() - 0.5) * state.shake;

  sunLight.position.set(state.x + 100, hC + 82, state.z - 50);
  sunLight.target.position.set(state.x, hC, state.z);
  sunLight.target.updateMatrixWorld();

  if (state.started && state.onFoot) {
    const fy = getTerrainHeight(state.footX, state.footZ) + 1.65;
    camera.position.set(state.footX + shX, fy + shY, state.footZ);
    camera.lookAt(state.footX - Math.sin(state.footHeading) * 14, fy - 0.15, state.footZ - Math.cos(state.footHeading) * 14);
  } else if (!state.started) {
    camera.position.set(state.x - fwdX * 5.2 + rgtX * 1.0, hC + 2.05, state.z - fwdZ * 5.2 + rgtZ * 1.0);
    camera.lookAt(state.x + fwdX * 1.5, hC + 1.35, state.z + fwdZ * 1.5);
  } else if (state.camMode === 0) {
    // Bold Close Square Rear Chase
    const dist = 3.95 + Math.min(0.55, Math.abs(state.speed) * 0.012);
    camPos.set(state.x - fwdX * dist, hC + 1.62 + Math.max(0, pitch * 1.2), state.z - fwdZ * dist);
    camera.position.lerp(camPos, Math.min(1, dt * 9.0));
    camTarget.set(state.x + fwdX * 4.5, hC + 1.18, state.z + fwdZ * 4.5);
    camera.lookAt(camTarget);
  } else if (state.camMode === 1) {
    // Interior / Driver Cockpit view
    camera.position.set(state.x + fwdX * 0.28 - rgtX * 0.32, hC + 1.48, state.z + fwdZ * 0.28 - rgtZ * 0.32);
    camera.lookAt(state.x + fwdX * 20, hC + 1.26 + pitch * 7, state.z + fwdZ * 20);
  } else if (state.camMode === 2) {
    // Left Front Tire & Side Body Cam
    camera.position.set(state.x + fwdX * 1.4 - rgtX * 3.15, hC + 0.92, state.z + fwdZ * 1.4 - rgtZ * 3.15);
    camera.lookAt(state.x + fwdX * 0.75 - rgtX * 0.25, hC + 0.78, state.z + fwdZ * 0.75 - rgtZ * 0.25);
  } else {
    // Right Front Tire & Side Body Cam
    camera.position.set(state.x + fwdX * 1.4 + rgtX * 3.15, hC + 0.92, state.z + fwdZ * 1.4 + rgtZ * 3.15);
    camera.lookAt(state.x + fwdX * 0.75 + rgtX * 0.25, hC + 0.78, state.z + fwdZ * 0.75 + rgtZ * 0.25);
  }

  const isInterior = state.started && !state.onFoot && state.camMode === 1;
  for (let i = 0; i < headlightBeams.length; i++) {
    headlightBeams[i].visible = false;
  }
  if (typeof headlightGlow !== "undefined") { headlightGlow.visible = lightsOn; headlightGlow.intensity = isNightRain ? 3.4 : 1.45; }
  const hasRealCockpit = Boolean(cockpitWheelMesh || cockpitGearMesh);
  const cockpitEl = document.getElementById("cockpit-overlay");
  // Show real 3D downloaded steering wheel & gear shifter in CAM: INTERIOR (SVG fallback only while loading)
  if (cockpitEl) cockpitEl.classList.toggle("hidden", !isInterior || hasRealCockpit);
  if (typeof interiorDash !== "undefined") interiorDash.visible = isInterior && hasRealCockpit;
  if (cockpitWheelMesh) {
    cockpitWheelMesh.visible = isInterior;
    if (isInterior) cockpitWheelMesh.rotation.z = -state.steerInput * 1.45;
  }
  if (cockpitGearMesh) {
    cockpitGearMesh.visible = isInterior;
    if (isInterior) cockpitGearMesh.rotation.x = -0.25 + state.gear * 0.10;
  }
  if (isInterior && !hasRealCockpit) {
    const cwSvg = document.getElementById("cockpit-wheel-svg");
    if (cwSvg) cwSvg.setAttribute("transform", `translate(404, 596) rotate(${state.steerInput * 82})`);
    const shSvg = document.getElementById("cockpit-shifter-svg");
    if (shSvg) shSvg.setAttribute("transform", `translate(720, ${668 - state.gear * 6})`);
    const dSpd = document.getElementById("dash-speed-txt");
    if (dSpd) dSpd.textContent = String(Math.round(Math.abs(state.speed * 3.6)));
    const dGr = document.getElementById("cockpit-gear-txt");
    if (dGr) dGr.textContent = "G" + GEAR_SPECS[String(state.gear)].label;
  }

  if (state.started) {
    state.uiTimer = (state.uiTimer || 0) + dt;
    if (state.uiTimer >= 0.08) {
      state.uiTimer = 0;
      drawSpeedometer(state.speed * 3.6, GEAR_SPECS[String(state.gear)].label);
      drawMinimap();
    }
  }
  renderer.render(scene, camera);
}

// Start sequential GLB loading ONLY AFTER all scripts are loaded!
loadExternalCarAndProps();
animate();

function handleViewportResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener("resize", handleViewportResize);
window.addEventListener("orientationchange", () => setTimeout(handleViewportResize, 180));
