// APEX OVERLAND 4x4 — Web Audio Engine & Sound Effects
// ----- Web Audio -----
let audioCtx = null, engineOsc = null, engineGain = null, engineFilter = null, audioMuted = false;
function initAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = audioCtx.createOscillator();
    engineOsc.type = "sawtooth"; engineOsc.frequency.value = 46;
    engineFilter = audioCtx.createBiquadFilter();
    engineFilter.type = "lowpass"; engineFilter.frequency.value = 210;
    engineGain = audioCtx.createGain(); engineGain.gain.value = 0.04;
    engineOsc.connect(engineFilter); engineFilter.connect(engineGain); engineGain.connect(audioCtx.destination);
    engineOsc.start();
  } catch (e) {}
}
function playChime() {
  if (!audioCtx || audioMuted) return;
  try {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(760, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(1180, audioCtx.currentTime + 0.14);
    g.gain.setValueAtTime(0.11, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.26);
  } catch (e) {}
}
function playGearClunk() {
  if (!audioCtx || audioMuted) return;
  try {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "square"; o.frequency.setValueAtTime(140, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(52, audioCtx.currentTime + 0.07);
    g.gain.setValueAtTime(0.06, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.09);
  } catch (e) {}
}

