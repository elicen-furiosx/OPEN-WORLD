// APEX OVERLAND 4x4 — Renderer, Scene, Fog, Camera & PBR Texture Loaders
// ----- Renderer & Cinematic Tone -----
const canvas = document.getElementById("game-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 0.85));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x4b425c, 1);
renderer.shadowMap.enabled = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;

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
scene.fog = new THREE.FogExp2(0x6e5462, 0.0032);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 520);

const imgTexLoader = new THREE.TextureLoader();
const realRoadTex = imgTexLoader.load(PBR_ROAD_URI);
realRoadTex.wrapS = realRoadTex.wrapT = THREE.RepeatWrapping;
realRoadTex.repeat.set(1, 18);
realRoadTex.encoding = THREE.sRGBEncoding;
const realRoadRoughTex = imgTexLoader.load(PBR_ROAD_ROUGH_URI);
realRoadRoughTex.wrapS = realRoadRoughTex.wrapT = THREE.RepeatWrapping;
realRoadRoughTex.repeat.set(1, 18);
const realGroundTex = imgTexLoader.load(PBR_GROUND_URI);
realGroundTex.wrapS = realGroundTex.wrapT = THREE.RepeatWrapping;
realGroundTex.repeat.set(34, 34);
realGroundTex.encoding = THREE.sRGBEncoding;
const realPineTex = imgTexLoader.load(PBR_PINE_URI);
realPineTex.encoding = THREE.sRGBEncoding;
// Clean HDR sky dome handles both sky background and PMREM reflections
