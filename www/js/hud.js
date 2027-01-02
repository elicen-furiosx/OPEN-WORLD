// APEX OVERLAND 4x4 — Speedometer Gauge & Circular N-Up Minimap
// ----- Analog Speedometer (1000196345.jpg) -----
const speedoCtx = document.getElementById("speedo-canvas").getContext("2d");
function drawSpeedometer(kmh, gearLabel) {
  const ctx = speedoCtx, w = 224, h = 224, cx = 112, cy = 114;
  ctx.clearRect(0, 0, w, h);
  const startA = Math.PI * 0.78, endA = Math.PI * 2.22, span = endA - startA;
  const grad = ctx.createLinearGradient(20, 180, 204, 180);
  grad.addColorStop(0.0, "#3b82f6");
  grad.addColorStop(0.55, "#2563eb");
  grad.addColorStop(0.8, "#f43f5e");
  grad.addColorStop(1.0, "#ef4444");

  ctx.beginPath(); ctx.arc(cx, cy, 86, startA, endA);
  ctx.strokeStyle = "rgba(59,130,246,0.22)"; ctx.lineWidth = 10; ctx.stroke();

  const ratio = Math.min(1, Math.abs(kmh) / 240);
  ctx.beginPath(); ctx.arc(cx, cy, 86, startA, startA + Math.max(0.04, ratio) * span);
  ctx.strokeStyle = grad; ctx.lineWidth = 10; ctx.lineCap = "round"; ctx.stroke();

  ctx.font = "800 12px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (let v = 0; v <= 240; v += 20) {
    const a = startA + (v / 240) * span;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 68, cy + Math.sin(a) * 68);
    ctx.lineTo(cx + Math.cos(a) * 77, cy + Math.sin(a) * 77);
    ctx.strokeStyle = v >= 180 ? "#f87171" : "#93c5fd";
    ctx.lineWidth = v % 40 === 0 ? 3 : 1.5; ctx.stroke();
    if (v % 40 === 0) {
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(String(v), cx + Math.cos(a) * 56, cy + Math.sin(a) * 56);
    }
  }

  ctx.fillStyle = "#ffffff"; ctx.font = "900 44px Inter, sans-serif";
  ctx.fillText(String(Math.round(Math.abs(kmh))), cx, cy + 2);
  ctx.fillStyle = "#cbd5e1"; ctx.font = "800 12px Inter, sans-serif";
  ctx.fillText("KM/H", cx, cy + 29);

  // Gold gear badge matching 1000196471.png
  const gColor = gearLabel === "R" ? "#ef4444" : "#facc15";
  ctx.fillStyle = "rgba(15,23,42,0.9)";
  ctx.strokeStyle = gColor; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(cx - 24, cy + 44, 48, 28, 7) : ctx.rect(cx - 24, cy + 44, 48, 28);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = gColor; ctx.font = "900 18px Inter, sans-serif";
  ctx.fillText("G" + gearLabel, cx, cy + 59);
}

// ----- Minimap -----
const mmCtx = document.getElementById("minimap").getContext("2d");
const mmBase = document.createElement("canvas");
mmBase.width = 106; mmBase.height = 106;
(function bakeMM() {
  const ctx = mmBase.getContext("2d");
  for (let py = 0; py < 106; py += 2) {
    for (let px = 0; px < 106; px += 2) {
      const wx = (px / 106 - 0.5) * WORLD_SIZE, wz = (py / 106 - 0.5) * WORLD_SIZE;
      const { city, mtn, jungle } = getZoneWeights(wx, wz);
      ctx.fillStyle = city > 0.5 ? "#64748b" : mtn > 0.4 ? "#94a3b8" : jungle > 0.25 ? "#14532d" : "#365314";
      ctx.fillRect(px, py, 2, 2);
    }
  }
  ctx.strokeStyle = "#b45309"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(53, 53); ctx.lineTo(84, 53); ctx.stroke();
  ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(26, 53); ctx.lineTo(53, 53); ctx.stroke();
})();
const zoneEl = document.getElementById("zone-label");
function drawMinimap() {
  mmCtx.drawImage(mmBase, 0, 0);
  mmCtx.fillStyle = "#fde047";
  for (const c of coins) {
    if (c.taken) continue;
    mmCtx.beginPath();
    mmCtx.arc((c.x / WORLD_SIZE + 0.5) * 106, (c.z / WORLD_SIZE + 0.5) * 106, 2, 0, Math.PI * 2);
    mmCtx.fill();
  }
  if (typeof MISSIONS !== "undefined" && typeof activeMissionIdx !== "undefined" && MISSIONS[activeMissionIdx]) {
    const ms = MISSIONS[activeMissionIdx];
    const mx = (ms.x / WORLD_SIZE + 0.5) * 106, my = (ms.z / WORLD_SIZE + 0.5) * 106;
    mmCtx.strokeStyle = "#38bdf8"; mmCtx.lineWidth = 2;
    mmCtx.beginPath(); mmCtx.arc(mx, my, 4.5, 0, Math.PI * 2); mmCtx.stroke();
    mmCtx.fillStyle = "#fde047";
    mmCtx.beginPath(); mmCtx.arc(mx, my, 2.4, 0, Math.PI * 2); mmCtx.fill();
  }
  const px = (state.x / WORLD_SIZE + 0.5) * 106, py = (state.z / WORLD_SIZE + 0.5) * 106;
  mmCtx.save(); mmCtx.translate(px, py); mmCtx.rotate(-state.heading);
  mmCtx.fillStyle = "#ff7a18"; mmCtx.strokeStyle = "#fff"; mmCtx.lineWidth = 1.2;
  mmCtx.beginPath(); mmCtx.moveTo(0, -6); mmCtx.lineTo(4.5, 4.5); mmCtx.lineTo(0, 2.2); mmCtx.lineTo(-4.5, 4.5);
  mmCtx.closePath(); mmCtx.fill(); mmCtx.stroke(); mmCtx.restore();
  zoneEl.textContent = getCurrentZone(state.x, state.z);
}

