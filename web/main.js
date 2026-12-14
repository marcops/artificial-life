import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const MAX_ORGS = 1000;
const MAX_PLANTS = 1000;

// ---------------------------------------------------------------- scene
const view = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
view.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0f0d);
scene.fog = new THREE.Fog(0x0b0f0d, 140, 260);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 1000);
camera.position.set(0, 95, 85);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2.1;

scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x1a2418, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(40, 80, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70 });
scene.add(sun);

let size = 100;
let ground, rockGroup;
const half = () => size / 2;

function buildWorld(msg) {
  size = msg.size;
  if (ground) scene.remove(ground);
  if (rockGroup) scene.remove(rockGroup);
  ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({ color: 0x1d2b20, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const border = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size, 0.01, size)),
    new THREE.LineBasicMaterial({ color: 0x3c5244 }));
  ground.add(border);
  border.rotation.x = Math.PI / 2;

  rockGroup = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b6f72, roughness: 0.9, flatShading: true });
  for (const [x, y, r] of msg.rocks) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    m.scale.y = 0.55;
    m.position.set(x - half(), r * 0.3, y - half());
    m.castShadow = m.receiveShadow = true;
    rockGroup.add(m);
  }
  scene.add(rockGroup);
}

// organisms: a cone pointing along its heading
const orgGeo = new THREE.ConeGeometry(0.55, 1.6, 10);
orgGeo.rotateZ(-Math.PI / 2);          // tip along +x
orgGeo.translate(0, 0.6, 0);
const orgs = new THREE.InstancedMesh(orgGeo, new THREE.MeshStandardMaterial({ roughness: 0.5 }), MAX_ORGS);
orgs.castShadow = true;
orgs.count = 0;
scene.add(orgs);

const plantGeo = new THREE.IcosahedronGeometry(0.45, 0);
plantGeo.translate(0, 0.45, 0);
const plants = new THREE.InstancedMesh(plantGeo,
  new THREE.MeshStandardMaterial({ color: 0x5fd46a, emissive: 0x153d18, roughness: 0.7 }), MAX_PLANTS);
plants.count = 0;
scene.add(plants);

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
const yAxis = new THREE.Vector3(0, 1, 0), col = new THREE.Color();

function drawFrame(f) {
  const o = f.orgs, n = Math.min(o.length / 5, MAX_ORGS);
  for (let i = 0; i < n; i++) {
    const [x, y, ang, e, hue] = o.slice(i * 5, i * 5 + 5);
    p.set(x - half(), 0, y - half());
    q.setFromAxisAngle(yAxis, -ang);
    const k = 0.7 + 0.6 * e;
    s.set(k, k, k);
    orgs.setMatrixAt(i, m4.compose(p, q, s));
    orgs.setColorAt(i, col.setHSL(hue, 0.75, 0.35 + 0.3 * e));
  }
  orgs.count = n;
  orgs.instanceMatrix.needsUpdate = true;
  if (orgs.instanceColor) orgs.instanceColor.needsUpdate = true;

  const pl = f.plants, np = Math.min(pl.length / 2, MAX_PLANTS);
  q.identity(); s.set(1, 1, 1);
  for (let i = 0; i < np; i++) {
    p.set(pl[i * 2] - half(), 0, pl[i * 2 + 1] - half());
    plants.setMatrixAt(i, m4.compose(p, q, s));
  }
  plants.count = np;
  plants.instanceMatrix.needsUpdate = true;
}

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  sizeChart();
});

(function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
})();

// ---------------------------------------------------------------- stats + chart
const statRows = document.getElementById("stat-rows");
const LABELS = [
  ["t", "Step"], ["pop", "Organisms"], ["plants", "Plants"], ["gen_max", "Max generation"],
  ["gen_avg", "Avg generation"], ["births", "Births"], ["deaths", "Deaths"], ["respawns", "Random respawns"],
  ["energy_avg", "Avg energy"], ["age_avg", "Avg age"], ["food_rate", "Food / org / 1k steps"],
  ["learned_avg", "Learned |Δw|"], ["params", "Params per brain"],
];
function showStats(st) {
  statRows.innerHTML = LABELS.map(([k, l]) => `<div class="row"><span>${l}</span><span>${st[k]}</span></div>`).join("");
}

let history = [];
const chart = document.getElementById("chart"), ctx = chart.getContext("2d");
function sizeChart() {
  chart.width = chart.clientWidth * devicePixelRatio;
  chart.height = chart.clientHeight * devicePixelRatio;
  drawChart();
}
function drawChart() {
  const W = chart.width, H = chart.height;
  ctx.clearRect(0, 0, W, H);
  if (history.length < 2) return;
  const series = [["food", "#7ee08a"], ["pop", "#6fb6ff"], ["gen", "#ffb86b"], ["learned", "#d58cff"]];
  ctx.lineWidth = 1.5 * devicePixelRatio;
  for (const [key, color] of series) {
    const vals = history.map(h => h[key]);
    const max = Math.max(...vals) || 1;
    ctx.strokeStyle = color;
    ctx.beginPath();
    vals.forEach((v, i) => {
      const x = (i / (vals.length - 1)) * W, y = H - 4 - (v / max) * (H - 8);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
}
sizeChart();

// ---------------------------------------------------------------- socket + controls
const status = document.getElementById("status");
let ws;
const send = (cmd, value) => ws && ws.readyState === 1 && ws.send(JSON.stringify({ cmd, value }));

function connect() {
  ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  ws.onopen = () => (status.textContent = "connected");
  ws.onclose = () => { status.textContent = "disconnected – retrying…"; setTimeout(connect, 1000); };
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.type === "init") {
      buildWorld(msg);
      history = msg.history || [];
      drawChart();
      document.getElementById("learning").checked = msg.config.learning;
    } else if (msg.type === "frame") {
      drawFrame(msg);
      showStats(msg.stats);
      if (msg.hist && (!history.length || history.at(-1).t !== msg.hist.t)) {
        history.push(msg.hist);
        if (history.length > 400) history.shift();
        drawChart();
      }
      pauseBtn.textContent = msg.paused ? "Resume" : "Pause";
    }
  };
}
connect();

const $ = id => document.getElementById(id);
const pauseBtn = $("pause");
pauseBtn.onclick = () => send("pause", pauseBtn.textContent === "Pause");
$("speed").oninput = e => { $("speed-val").textContent = e.target.value; send("speed", +e.target.value); };
$("mutation").oninput = e => { $("mut-val").textContent = (+e.target.value).toFixed(2); send("mutation", +e.target.value); };
$("learning").onchange = e => send("learning", e.target.checked);
$("n-start").oninput = e => ($("n-val").textContent = e.target.value);
$("reset").onclick = () => send("reset", +$("n-start").value);
