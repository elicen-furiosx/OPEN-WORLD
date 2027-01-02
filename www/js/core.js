// APEX OVERLAND 4x4 — Renderer, Scene, Fog, Camera & PBR Texture Loaders
// ----- Crisp High-DPI Renderer & Cinematic Tone -----
const canvas = document.getElementById("game-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x4b425c, 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

let webglContextLost = false;
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  webglContextLost = true;
  console.warn("WebGL context lost — waiting for restore");
}, false);
canvas.addEventListener("webglcontextrestored", () => {
  webglContextLost = false;
  renderer.setSize(window.innerWidth, window.innerHeight);
  console.log("WebGL context restored!");
}, false);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x6e5462, 0.0028);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.15, 580);

const maxAniso = Math.min(4, renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 1);
const imgTexLoader = new THREE.TextureLoader();
const realRoadTex = imgTexLoader.load(PBR_ROAD_URI);
realRoadTex.wrapS = realRoadTex.wrapT = THREE.RepeatWrapping;
realRoadTex.repeat.set(1, 24);
realRoadTex.anisotropy = maxAniso;
realRoadTex.encoding = THREE.sRGBEncoding;

const realRoadRoughTex = imgTexLoader.load(PBR_ROAD_ROUGH_URI);
realRoadRoughTex.wrapS = realRoadRoughTex.wrapT = THREE.RepeatWrapping;
realRoadRoughTex.repeat.set(1, 24);
realRoadRoughTex.anisotropy = maxAniso;

// High-density tiling (110x110 across 1200m) eliminates blurry pixelated ground blocks!
const realGroundTex = imgTexLoader.load(PBR_GROUND_URI);
realGroundTex.wrapS = realGroundTex.wrapT = THREE.RepeatWrapping;
realGroundTex.repeat.set(110, 110);
realGroundTex.anisotropy = maxAniso;
realGroundTex.encoding = THREE.sRGBEncoding;

const realPineTex = imgTexLoader.load(PBR_PINE_URI);
realPineTex.encoding = THREE.sRGBEncoding;
