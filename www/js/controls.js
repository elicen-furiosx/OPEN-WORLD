// APEX OVERLAND 4x4 — Vehicle State, Steering, Pedals, Gears & Buttons
// ----- Vehicle State & Controls -----
const GEAR_SPECS = {
  "-1": { label: "R", maxKmh: 28, accel: 12 },
  "0":  { label: "N", maxKmh: 0,  accel: 0 },
  "1":  { label: "1", maxKmh: 38, accel: 15 },
  "2":  { label: "2", maxKmh: 72, accel: 11.5 },
  "3":  { label: "3", maxKmh: 118, accel: 8.8 },
  "4":  { label: "4", maxKmh: 170, accel: 6.4 },
};

// Start RIGHT at the entrance of the lush jungle dirt trail!
const state = {
  started: false,
  x: 42, z: 0, heading: -Math.PI / 2,
  speed: 0, steerInput: 0, wheelAngleDeg: 0,
  gear: 1, gas: false, brake: false,
  coins: 0, camMode: 0, suspBounce: 0, dustTimer: 0, onFoot: false, footX: 42, footZ: 3.4, footHeading: -Math.PI / 2, shake: 0
};

const gearBtns = Array.from(document.querySelectorAll(".gear-btn"));
function setGear(g) {
  if (state.gear === g) return;
  state.gear = g; playGearClunk();
  gearBtns.forEach((b) => b.classList.toggle("active", Number(b.dataset.gear) === g));
}
gearBtns.forEach((b) => b.addEventListener("pointerdown", (e) => { e.preventDefault(); setGear(Number(b.dataset.gear)); }));

function bindPedal(el, key) {
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); state[key] = true; el.classList.add("active"); initAudio(); });
  const off = () => { state[key] = false; el.classList.remove("active"); };
  el.addEventListener("pointerup", off); el.addEventListener("pointercancel", off); el.addEventListener("pointerleave", off);
}
bindPedal(document.getElementById("btn-gas"), "gas");
bindPedal(document.getElementById("btn-brake"), "brake");

const keys = {};
window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "KeyE" && state.gear < 4) setGear(state.gear + 1);
  if (e.code === "KeyQ" && state.gear > -1) setGear(state.gear - 1);
  if (e.code === "KeyC") { state.camMode = (state.camMode + 1) % 4; camBtnEl.textContent = "CAM: " + CAM_LABELS[state.camMode]; }
  if (e.code === "KeyF") toggleOnFoot();
});
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

const wheelEl = document.getElementById("steer-wheel");
const wheelWrap = wheelEl.parentElement || wheelEl;
let draggingWheel = false, lastPointerAngle = 0, steerPid = null;
function getPointerAngle(e) {
  const r = wheelWrap.getBoundingClientRect();
  return Math.atan2(e.clientY - (r.top + r.height/2), e.clientX - (r.left + r.width/2)) * (180 / Math.PI);
}
wheelEl.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  steerPid = e.pointerId;
  try { wheelEl.setPointerCapture(e.pointerId); } catch (_) {}
  draggingWheel = true;
  lastPointerAngle = getPointerAngle(e);
});
wheelEl.addEventListener("pointermove", (e) => {
  if (!draggingWheel || (steerPid !== null && e.pointerId !== steerPid)) return;
  const cur = getPointerAngle(e);
  let d = cur - lastPointerAngle;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  lastPointerAngle = cur;
  state.wheelAngleDeg = Math.max(-90, Math.min(90, state.wheelAngleDeg + d));
  state.steerInput = state.wheelAngleDeg / 90;
  wheelEl.style.transform = `rotate(${state.wheelAngleDeg}deg)`;
});
const relWheel = () => { draggingWheel = false; steerPid = null; };
wheelEl.addEventListener("pointerup", relWheel);
wheelEl.addEventListener("pointercancel", relWheel);
wheelEl.addEventListener("lostpointercapture", relWheel);

const CAM_LABELS = ["CHASE", "INTERIOR", "L TIRE", "R TIRE"];
const camBtnEl = document.getElementById("cam-btn");
camBtnEl.addEventListener("click", () => {
  state.camMode = (state.camMode + 1) % 4;
  camBtnEl.textContent = "CAM: " + CAM_LABELS[state.camMode];
});
const footLabelEl = document.getElementById("foot-label");
function toggleOnFoot() {
  if (!state.started) return;
  state.onFoot = !state.onFoot;
  if (state.onFoot) {
    state.speed = 0;
    state.footX = state.x + Math.cos(state.heading) * 2.4;
    state.footZ = state.z - Math.sin(state.heading) * 2.4;
    state.footHeading = state.heading;
    footLabelEl.textContent = "ENTER CAR";
  } else {
    state.x = state.footX; state.z = state.footZ; state.heading = state.footHeading;
    footLabelEl.textContent = "EXIT";
  }
}
document.getElementById("foot-btn").addEventListener("click", toggleOnFoot);

const lightsBtnEl = document.getElementById("lights-btn");
lightsBtnEl.addEventListener("click", () => {
  lightsOn = !lightsOn;
  lightsBtnEl.textContent = lightsOn ? "LIGHTS: ON" : "LIGHTS: OFF";
  lightsBtnEl.classList.toggle("lights-on", lightsOn);
});
document.getElementById("audio-btn").addEventListener("click", (e) => {
  audioMuted = !audioMuted;
  e.currentTarget.style.opacity = audioMuted ? "0.45" : "1";
  if (engineGain) engineGain.gain.value = audioMuted ? 0 : 0.04;
});
document.getElementById("fs-btn").addEventListener("click", () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
    screen.orientation?.lock?.("landscape").catch(() => {});
  } else document.exitFullscreen?.().catch(() => {});
});
document.getElementById("play-btn").addEventListener("click", () => {
  initAudio(); state.started = true;
  document.getElementById("start-overlay").classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  try { drawSpeedometer(0, GEAR_SPECS[String(state.gear)].label); drawMinimap(); } catch (_) {}
  document.documentElement.requestFullscreen?.().catch(() => {});
  screen.orientation?.lock?.("landscape").catch(() => {});
});

