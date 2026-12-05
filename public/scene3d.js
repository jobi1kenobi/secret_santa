// A cozy 3D living room: a lit Christmas tree with presents tucked under its
// branches, a fireplace, stockings, a wreath and a snowy window.
// Everything is built in code (no image or model files).

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function hashString(s) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return h >>> 0;
}
function rngFrom(seed) {
  let a = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOutBack = (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

function canvasTexture(w, h, draw, { repeat = [1, 1], color = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------------------
// Procedural textures
// ---------------------------------------------------------------------------

function woodFloorTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const rnd = rngFrom('floor');
    const plankW = 1024 / 6;
    for (let i = 0; i < 6; i++) {
      let y = -rnd() * 400;
      while (y < h) {
        const len = 300 + rnd() * 420;
        const base = [118 + rnd() * 40, 72 + rnd() * 26, 40 + rnd() * 18];
        g.fillStyle = `rgb(${base.map((v) => v | 0).join(',')})`;
        g.fillRect(i * plankW, y, plankW, len);
        // grain
        for (let k = 0; k < 26; k++) {
          const x = i * plankW + rnd() * plankW;
          g.strokeStyle = `rgba(${rnd() < 0.5 ? '60,32,16' : '170,120,80'},${0.08 + rnd() * 0.12})`;
          g.lineWidth = 1 + rnd() * 2;
          g.beginPath();
          g.moveTo(x, y);
          g.bezierCurveTo(x + (rnd() - 0.5) * 14, y + len * 0.33, x + (rnd() - 0.5) * 14, y + len * 0.66, x + (rnd() - 0.5) * 8, y + len);
          g.stroke();
        }
        if (rnd() < 0.35) { // knot
          g.fillStyle = 'rgba(60,30,14,.35)';
          g.beginPath(); g.ellipse(i * plankW + rnd() * plankW, y + rnd() * len, 6 + rnd() * 6, 12 + rnd() * 10, 0, 0, 7); g.fill();
        }
        g.fillStyle = 'rgba(30,15,8,.55)';
        g.fillRect(i * plankW, y, plankW, 3);
        y += len;
      }
      g.fillStyle = 'rgba(30,15,8,.6)';
      g.fillRect(i * plankW, 0, 3, h);
    }
  }, { repeat: [3, 3] });
}

function wallpaperTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#3e5446';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) {
      g.fillStyle = 'rgba(255,255,255,.035)';
      g.fillRect(x, 0, 32, h);
      g.fillStyle = 'rgba(214,180,110,.18)';
      g.fillRect(x + 31, 0, 2, h);
    }
    // little gold fleur/diamond motif
    g.fillStyle = 'rgba(214,180,110,.22)';
    for (let y = 32; y < h; y += 64) {
      for (let x = 16; x < w; x += 64) {
        const yy = y + ((x / 64) % 2) * 32;
        g.beginPath(); g.moveTo(x, yy - 7); g.lineTo(x + 5, yy); g.lineTo(x, yy + 7); g.lineTo(x - 5, yy); g.closePath(); g.fill();
      }
    }
  }, { repeat: [5, 2.2] });
}

function brickTexture() {
  return canvasTexture(512, 512, (g, w, h) => {
    const rnd = rngFrom('brick');
    g.fillStyle = '#c9bba8'; g.fillRect(0, 0, w, h);
    const bh = 32, bw = 96;
    for (let r = 0; r < h / bh; r++) {
      for (let c = -1; c < w / bw + 1; c++) {
        const x = c * bw + (r % 2 ? bw / 2 : 0);
        const v = rnd();
        g.fillStyle = `rgb(${(130 + v * 50) | 0},${(52 + v * 25) | 0},${(38 + v * 18) | 0})`;
        g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
        g.fillStyle = `rgba(0,0,0,${rnd() * 0.15})`;
        g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
  }, { repeat: [1.5, 1.5] });
}

function rugTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const rings = [[512, '#7d1d1d'], [490, '#e9dcc0'], [470, '#8e2222'], [380, '#e9dcc0'], [366, '#7d1d1d'], [200, '#e9dcc0'], [188, '#8e2222']];
    for (const [r, c] of rings) { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
    g.fillStyle = '#e9dcc0';
    for (let i = 0; i < 36; i++) { // border diamonds
      const a = (i / 36) * Math.PI * 2;
      const x = cx + Math.cos(a) * 425, y = cy + Math.sin(a) * 425;
      g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-14, -14, 28, 28); g.restore();
    }
    g.fillStyle = '#1f5a36';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath(); g.ellipse(cx + Math.cos(a) * 280, cy + Math.sin(a) * 280, 40, 16, a, 0, 7); g.fill();
    }
    // fibre noise
    const img = g.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * 26; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
    g.putImageData(img, 0, 0);
  }, { repeat: [1, 1] });
}

const ACCENT_ON_LIGHT = ['#e0e0e0', '#f9a825'];
function paperTexture(p) {
  const accent = ACCENT_ON_LIGHT.includes(p.paper) ? 'rgba(198,40,40,.85)' : 'rgba(255,255,255,.9)';
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = p.paper; g.fillRect(0, 0, w, h);
    g.fillStyle = accent; g.strokeStyle = accent;
    const star = (x, y, r) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.closePath(); g.fill();
    };
    switch (p.wrap) {
      case 'candy':
        g.lineWidth = 18;
        for (let i = -h; i < w * 2; i += 52) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i - h, h); g.stroke(); }
        break;
      case 'dots':
        for (let y = 16; y < h; y += 32) for (let x = (y / 32) % 2 ? 32 : 16; x < w; x += 32) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
        break;
      case 'plaid':
        g.globalAlpha = 0.28; g.fillStyle = '#fff';
        for (let i = 0; i < w; i += 64) { g.fillRect(i, 0, 18, h); g.fillRect(0, i, w, 18); }
        g.fillStyle = '#000';
        for (let i = 32; i < w; i += 64) { g.fillRect(i, 0, 10, h); g.fillRect(0, i, w, 10); }
        g.globalAlpha = 0.5; g.fillStyle = '#ffd54f';
        for (let i = 54; i < w; i += 64) { g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2); }
        g.globalAlpha = 1;
        break;
      case 'checks':
        g.globalAlpha = 0.35;
        for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 32 : 0; x < w; x += 64) g.fillRect(x, y, 32, 32);
        g.globalAlpha = 1;
        break;
      case 'zigzag':
        g.lineWidth = 7;
        for (let y = 16; y < h; y += 36) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + ((x / 16) % 2 ? 9 : -9)); g.stroke(); }
        break;
      case 'stars':
        g.fillStyle = '#fff3b0';
        for (let y = 20; y < h; y += 42) for (let x = (y / 42) % 2 ? 40 : 18; x < w; x += 44) star(x, y, 11);
        break;
      case 'snow':
        g.lineWidth = 2.5; g.lineCap = 'round';
        for (let y = 24; y < h; y += 48) for (let x = (y / 48) % 2 ? 48 : 22; x < w; x += 52) {
          for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * 11, y - Math.sin(a) * 11); g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); g.stroke(); }
        }
        break;
      case 'trees':
        for (let y = 10; y < h; y += 48) for (let x = (y / 48) % 2 ? 44 : 18; x < w; x += 52) {
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12, y + 20); g.lineTo(x + 6, y + 20); g.lineTo(x + 14, y + 32); g.lineTo(x - 14, y + 32); g.lineTo(x - 6, y + 20); g.lineTo(x - 12, y + 20); g.closePath(); g.fill();
        }
        break;
      default: { // solid foil with a soft sheen
        const gr = g.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export async function create(container, { onPick } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('No WebGL');
  const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
  let dpr = maxDpr;
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.className = 'scene3d-canvas';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1a120c');
  scene.fog = new THREE.Fog('#1a120c', 7, 14);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.28;

  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 40);
  const target = new THREE.Vector3(0, 0.95, 0.15);

  // ---------------- Lights ----------------
  scene.add(new THREE.HemisphereLight('#ffe7c7', '#2a1a10', 0.4));

  const key = new THREE.SpotLight('#ffd6a0', 20, 12, 0.62, 0.85, 1.6);
  key.position.set(2.4, 3.6, 3.0);
  key.target.position.set(0, 0.6, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 1; key.shadow.camera.far = 10;
  scene.add(key, key.target);

  const treeGlow = new THREE.PointLight('#ffb062', 1.0, 2.6, 1.6);
  treeGlow.position.set(0, 1.3, 0.1);
  scene.add(treeGlow);
  const presentGlow = new THREE.PointLight('#ffc98a', 0.9, 2.6, 1.6);
  presentGlow.position.set(0.3, 1.1, 1.0);
  scene.add(presentGlow);

  // ---------------- Room ----------------
  const room = new THREE.Group();
  scene.add(room);
  const BACK_Z = -1.9;

  const floorMat = new THREE.MeshStandardMaterial({ map: woodFloorTexture(), roughness: 0.55, metalness: 0.0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  room.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ map: wallpaperTexture(), roughness: 0.9 });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.4), wallMat);
  backWall.position.set(0, 2.2, BACK_Z);
  backWall.receiveShadow = true;
  room.add(backWall);
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.4), wallMat);
    w.position.set(side * 4.2, 2.2, 2);
    w.rotation.y = -side * Math.PI / 2;
    w.receiveShadow = true;
    room.add(w);
  }
  const trimMat = new THREE.MeshStandardMaterial({ color: '#eadfca', roughness: 0.6 });
  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(12, 0.9, 0.04), new THREE.MeshStandardMaterial({ color: '#e3d6bd', roughness: 0.75 }));
  wainscot.position.set(0, 0.45, BACK_Z + 0.02);
  wainscot.receiveShadow = true;
  room.add(wainscot);
  const chair = new THREE.Mesh(new THREE.BoxGeometry(12, 0.05, 0.07), trimMat);
  chair.position.set(0, 0.92, BACK_Z + 0.04);
  room.add(chair);
  const base = new THREE.Mesh(new THREE.BoxGeometry(12, 0.14, 0.06), trimMat);
  base.position.set(0, 0.07, BACK_Z + 0.05);
  room.add(base);
  for (let x = -5.5; x <= 5.5; x += 0.9) { // wainscot panels
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.015), trimMat);
    panel.position.set(x, 0.5, BACK_Z + 0.05);
    room.add(panel);
  }

  // Rug + tree skirt
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.7, 64), new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.006;
  rug.receiveShadow = true;
  room.add(rug);
  const velvet = new THREE.MeshPhysicalMaterial({ color: '#8f1414', roughness: 0.75, sheen: 1, sheenColor: new THREE.Color('#ff7070') });
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.82, 0.03, 48), velvet);
  skirt.position.y = 0.02;
  skirt.receiveShadow = true;
  room.add(skirt);
  const fur = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.035, 10, 64), new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 1 }));
  fur.rotation.x = Math.PI / 2;
  fur.position.y = 0.035;
  fur.receiveShadow = true;
  room.add(fur);

  // ---------------- Window with falling snow ----------------
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 256; snowCanvas.height = 320;
  const sg = snowCanvas.getContext('2d');
  const flakes = Array.from({ length: 70 }, () => ({ x: Math.random() * 256, y: Math.random() * 320, r: 0.8 + Math.random() * 2.2, s: 0.4 + Math.random() * 0.9 }));
  const snowTex = new THREE.CanvasTexture(snowCanvas);
  snowTex.colorSpace = THREE.SRGBColorSpace;
  function drawSnow() {
    const gr = sg.createLinearGradient(0, 0, 0, 320);
    gr.addColorStop(0, '#0b1830'); gr.addColorStop(0.7, '#1d3a63'); gr.addColorStop(1, '#4b6b93');
    sg.fillStyle = gr; sg.fillRect(0, 0, 256, 320);
    sg.fillStyle = '#e8f0ff'; // snowy hills + distant pines
    sg.beginPath(); sg.moveTo(0, 270); sg.quadraticCurveTo(80, 240, 150, 262); sg.quadraticCurveTo(210, 280, 256, 255); sg.lineTo(256, 320); sg.lineTo(0, 320); sg.fill();
    sg.fillStyle = '#12233a';
    for (const [x, h] of [[30, 40], [55, 55], [190, 48], [220, 62]]) { sg.beginPath(); sg.moveTo(x, 262 - h); sg.lineTo(x + 12, 262); sg.lineTo(x - 12, 262); sg.fill(); }
    sg.fillStyle = '#ffd98a'; sg.fillRect(110, 236, 6, 5); // a far-off cottage window
    sg.fillStyle = 'rgba(255,255,255,.9)';
    for (const f of flakes) {
      f.y += f.s; f.x += Math.sin((f.y + f.r * 40) / 30) * 0.3;
      if (f.y > 322) { f.y = -4; f.x = Math.random() * 256; }
      sg.beginPath(); sg.arc(f.x, f.y, f.r, 0, 7); sg.fill();
    }
    snowTex.needsUpdate = true;
  }
  drawSnow();
  const win = new THREE.Group();
  win.position.set(2.15, 1.55, BACK_Z + 0.01);
  room.add(win);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.25), new THREE.MeshBasicMaterial({ map: snowTex }));
  win.add(glass);
  const frameMat = new THREE.MeshStandardMaterial({ color: '#f1ece2', roughness: 0.5 });
  for (const [w, h, x, y] of [[1.12, 0.07, 0, 0.66], [1.12, 0.1, 0, -0.67], [0.07, 1.4, -0.53, 0], [0.07, 1.4, 0.53, 0], [0.035, 1.25, 0, 0], [1.0, 0.035, 0, 0]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), frameMat);
    f.position.set(x, y, 0.03);
    win.add(f);
  }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.18), frameMat);
  sill.position.set(0, -0.73, 0.08);
  win.add(sill);
  const curtainGeo = new THREE.PlaneGeometry(0.42, 1.85, 28, 1);
  {
    const pos = curtainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, Math.sin(x * 48) * 0.025 + 0.02); }
    curtainGeo.computeVertexNormals();
  }
  const curtainMat = new THREE.MeshPhysicalMaterial({ color: '#7a1010', roughness: 0.8, side: THREE.DoubleSide, sheen: 1, sheenColor: new THREE.Color('#ff6b6b') });
  for (const side of [-1, 1]) {
    const c = new THREE.Mesh(curtainGeo, curtainMat);
    c.position.set(side * 0.72, -0.05, 0.08);
    c.castShadow = true;
    win.add(c);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.9, 8), new THREE.MeshStandardMaterial({ color: '#b08d57', metalness: 0.8, roughness: 0.3 }));
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, 0.92, 0.1);
  win.add(rod);
  const moon = new THREE.PointLight('#9fc0ff', 0.35, 2.5, 2);
  moon.position.set(2.15, 1.0, BACK_Z + 0.9);
  scene.add(moon);

  // ---------------- Fireplace ----------------
  const fp = new THREE.Group();
  fp.position.set(-2.25, 0, BACK_Z + 0.16);
  room.add(fp);
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTexture(), roughness: 0.95 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#eee4d3', roughness: 0.7 });
  for (const x of [-0.62, 0.62]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 0.32), brickMat);
    pillar.position.set(x, 0.525, 0);
    pillar.castShadow = pillar.receiveShadow = true;
    fp.add(pillar);
  }
  const header = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.28, 0.32), brickMat);
  header.position.set(0, 0.91, 0);
  fp.add(header);
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.42), stoneMat);
  mantel.position.set(0, 1.09, 0.03);
  mantel.castShadow = mantel.receiveShadow = true;
  fp.add(mantel);
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.6), stoneMat);
  hearth.position.set(0, 0.03, 0.12);
  hearth.receiveShadow = true;
  fp.add(hearth);
  const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.76, 0.3), new THREE.MeshStandardMaterial({ color: '#120a07', roughness: 1, side: THREE.BackSide }));
  firebox.position.set(0, 0.44, 0.01);
  fp.add(firebox);
  const logMat = new THREE.MeshStandardMaterial({ color: '#4a2c18', roughness: 1 });
  for (const [x, rz, ry] of [[-0.12, 0.08, 0.3], [0.12, -0.06, -0.25], [0, 0, 0]]) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.6, 10), logMat);
    log.rotation.set(0, ry, Math.PI / 2 + rz);
    log.position.set(x * 0.5, 0.12 + (x === 0 ? 0.07 : 0), 0.02);
    fp.add(log);
  }
  const flames = [];
  const flameGeo = new THREE.ConeGeometry(0.07, 0.32, 10, 1, true);
  flameGeo.translate(0, 0.16, 0);
  [['#ff7a1a', -0.14, 1], ['#ffb12e', 0.02, 1.25], ['#ff5a14', 0.16, 0.9], ['#ffe08a', 0, 0.75], ['#ff8f2a', -0.05, 1.05]].forEach(([c, x, s], i) => {
    const m = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.position.set(x, 0.14, 0.03 + i * 0.005);
    m.userData = { s, phase: Math.random() * 10 };
    flames.push(m);
    fp.add(m);
  });
  const fire = new THREE.PointLight('#ff7a2e', 2.4, 4.5, 1.6);
  fire.position.set(0, 0.45, 0.45);
  fp.add(fire);

  // Stockings hanging from the mantel
  const stockShape = new THREE.Shape();
  stockShape.moveTo(-0.06, 0); stockShape.lineTo(0.06, 0); stockShape.lineTo(0.06, -0.24);
  stockShape.quadraticCurveTo(0.065, -0.3, 0.13, -0.31); stockShape.quadraticCurveTo(0.17, -0.34, 0.13, -0.38);
  stockShape.lineTo(-0.02, -0.38); stockShape.quadraticCurveTo(-0.07, -0.38, -0.06, -0.3); stockShape.closePath();
  const stockGeo = new THREE.ExtrudeGeometry(stockShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 3 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: '#f6f2ea', roughness: 1 });
  [['#a51616', -0.48], ['#1f6b36', 0], ['#a51616', 0.48]].forEach(([c, x]) => {
    const st = new THREE.Group();
    const body = new THREE.Mesh(stockGeo, new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.85, sheen: 1, sheenColor: new THREE.Color('#ffffff') }));
    body.castShadow = true;
    st.add(body);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.08), cuffMat);
    cuff.position.set(0, -0.01, 0.02);
    st.add(cuff);
    st.position.set(x, 1.06, 0.2);
    fp.add(st);
  });

  // ---------------- Needle clusters (shared by tree, garland, wreath) ----------------
  const needleGeo = new THREE.ConeGeometry(0.024, 0.2, 5, 1, true);
  needleGeo.translate(0, 0.1, 0);
  const needleMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, flatShading: true, side: THREE.DoubleSide });
  const up = new THREE.Vector3(0, 1, 0);
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpD = new THREE.Vector3(), tmpC = new THREE.Color();
  function needleInstances(count, place) {
    const mesh = new THREE.InstancedMesh(needleGeo, needleMat, count);
    for (let i = 0; i < count; i++) {
      const { p, d, s, c } = place(i);
      tmpQ.setFromUnitVectors(up, d.normalize());
      tmpM.compose(p, tmpQ, tmpS.set(s, s, s));
      mesh.setMatrixAt(i, tmpM);
      mesh.setColorAt(i, c);
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  const greenColor = (rnd, light = 0) => tmpC.setHSL(0.3 + rnd() * 0.07, 0.38 + rnd() * 0.2, 0.06 + rnd() * 0.09 + light).clone();

  // Mantel garland with little lights
  {
    const rnd = rngFrom('garland');
    const g = needleInstances(420, () => {
      const x = (rnd() - 0.5) * 1.75;
      const sag = -0.05 * Math.cos((x / 0.875) * Math.PI * 1.5) - 0.02;
      const p = new THREE.Vector3(x, 1.14 + sag * rnd(), 0.22 + rnd() * 0.06);
      const d = new THREE.Vector3(rnd() - 0.5, rnd() - 0.3, rnd() * 0.8);
      return { p, d, s: 0.5 + rnd() * 0.4, c: greenColor(rnd) };
    });
    fp.add(g);
  }

  // Wreath above the fireplace
  {
    const wr = new THREE.Group();
    wr.position.set(-2.25, 1.75, BACK_Z + 0.06);
    room.add(wr);
    const rnd = rngFrom('wreath');
    wr.add(needleInstances(520, () => {
      const a = rnd() * Math.PI * 2, rr = 0.24 + (rnd() - 0.5) * 0.08;
      const p = new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, rnd() * 0.06);
      const d = new THREE.Vector3(-Math.sin(a) + (rnd() - 0.5), Math.cos(a) + (rnd() - 0.5), rnd() * 0.6);
      return { p, d, s: 0.45 + rnd() * 0.3, c: greenColor(rnd) };
    }));
    const berryMat = new THREE.MeshStandardMaterial({ color: '#c41010', roughness: 0.3 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rnd() * 0.2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), berryMat);
      b.position.set(Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.07);
      wr.add(b);
    }
    const bowMat = new THREE.MeshPhysicalMaterial({ color: '#b31212', roughness: 0.4, sheen: 1 });
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 20), bowMat);
      loop.scale.set(1.3, 0.8, 1);
      loop.position.set(s * 0.07, -0.22, 0.09);
      loop.rotation.z = s * 0.3;
      wr.add(loop);
    }
  }

  // ---------------- The tree ----------------
  const tree = new THREE.Group();
  scene.add(tree);
  const Y0 = 0.48, Y1 = 2.42, R0 = 0.9, TIERS = 8;
  const radiusAt = (y) => {
    const h = clamp((y - Y0) / (Y1 - Y0), 0, 1);
    const env = R0 * Math.pow(1 - h, 1.05);
    const f = (h * TIERS) % 1;
    return env * (1 - 0.22 * f);
  };

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 20), new THREE.MeshStandardMaterial({ color: '#7b1a1a', roughness: 0.5, metalness: 0.2 }));
  stand.position.y = 0.11;
  stand.castShadow = true;
  tree.add(stand);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.7, 12), new THREE.MeshStandardMaterial({ color: '#5b3a22', roughness: 1 }));
  trunk.position.y = 0.45;
  trunk.castShadow = true;
  tree.add(trunk);

  // dark inner body so you can't see through the branches
  const prof = [];
  for (let i = 0; i <= 60; i++) { const y = lerp(Y0 + 0.05, Y1, i / 60); prof.push(new THREE.Vector2(radiusAt(y) * 0.72, y)); }
  prof.push(new THREE.Vector2(0, Y1));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), new THREE.MeshStandardMaterial({ color: '#0f2a14', roughness: 1 }));
  body.castShadow = true;
  tree.add(body);

  // Branches: tiers of drooping limbs, each covered in needle clusters.
  {
    const rnd = rngFrom('tree');
    const items = [];
    const LEVELS = 22;
    for (let L = 0; L < LEVELS; L++) {
      const hL = L / (LEVELS - 1);
      const y = lerp(Y0 + 0.02, Y1 - 0.12, Math.pow(hL, 0.92));
      const reach = radiusAt(y) + 0.04;
      const nb = Math.max(4, Math.round(5 + 20 * (reach / R0)));
      const off = rnd() * Math.PI * 2;
      for (let b = 0; b < nb; b++) {
        const a = off + (b / nb) * Math.PI * 2 + (rnd() - 0.5) * 0.25;
        const len = reach * (0.85 + rnd() * 0.2);
        const steps = Math.max(3, Math.round(len / 0.045));
        for (let k = 0; k < steps; k++) {
          const u = (k + 0.5) / steps;           // 0 at trunk, 1 at tip
          const r = 0.06 + u * len;
          const yy = y - u * u * 0.12 * (0.5 + reach);   // limbs droop towards the tip
          const per = u < 0.35 ? 1 : 4;
          for (let n = 0; n < per; n++) {
            const side = (rnd() - 0.5) * 1.6;
            const p = new THREE.Vector3(Math.cos(a) * r, yy + (rnd() - 0.5) * 0.03, Math.sin(a) * r);
            const d = new THREE.Vector3(Math.cos(a + side) , -0.15 - u * 0.4 + (rnd() - 0.3) * 0.5, Math.sin(a + side));
            items.push({ p, d, s: (0.65 + rnd() * 0.5) * (1.05 - hL * 0.35), c: greenColor(rnd, u > 0.8 ? 0.035 : 0) });
          }
        }
      }
    }
    // a few loose clusters filling the gaps near the surface
    for (let i = 0; i < 900; i++) {
      const y = lerp(Y0, Y1 - 0.1, Math.pow(rnd(), 1.2));
      const a = rnd() * Math.PI * 2, r = radiusAt(y) * (0.6 + rnd() * 0.4);
      items.push({ p: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), d: new THREE.Vector3(Math.cos(a), -0.3 - rnd() * 0.4, Math.sin(a)), s: 0.7 + rnd() * 0.4, c: greenColor(rnd) });
    }
    tree.add(needleInstances(items.length, (i) => items[i]));
  }

  // Ornaments
  {
    const rnd = rngFrom('ornaments');
    const colors = ['#c81d25', '#d4a017', '#c0c6cf', '#1f4fa8', '#c81d25', '#7b1fa2', '#d4a017', '#2e7d32'];
    const N = 64;
    const ornGeo = new THREE.SphereGeometry(1, 20, 14);
    const orn = new THREE.InstancedMesh(ornGeo, new THREE.MeshPhysicalMaterial({ metalness: 0.65, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.1 }), N);
    const capGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.3, 10);
    const caps = new THREE.InstancedMesh(capGeo, new THREE.MeshStandardMaterial({ color: '#d9c27a', metalness: 0.9, roughness: 0.3 }), N);
    for (let i = 0; i < N; i++) {
      const y = lerp(Y0 + 0.08, Y1 - 0.3, Math.pow((i + rnd()) / N, 1.1));
      const a = i * 2.39996 + rnd() * 0.4; // golden-angle spread
      const r = radiusAt(y) * 0.98;
      const s = 0.05 + rnd() * 0.03;
      tmpP.set(Math.cos(a) * r, y - 0.05, Math.sin(a) * r);
      tmpM.compose(tmpP, tmpQ.identity(), tmpS.set(s, s, s));
      orn.setMatrixAt(i, tmpM);
      orn.setColorAt(i, tmpC.set(colors[i % colors.length]));
      tmpP.y += s * 1.05;
      tmpM.compose(tmpP, tmpQ.identity(), tmpS.set(s, s, s));
      caps.setMatrixAt(i, tmpM);
    }
    orn.castShadow = true;
    tree.add(orn, caps);
  }

  // Gold bead garland
  {
    const N = 520;
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 6, 5), new THREE.MeshStandardMaterial({ color: '#e8c35a', metalness: 1, roughness: 0.25 }), N);
    for (let i = 0; i < N; i++) {
      const s = i / N;
      const y = lerp(Y0 + 0.12, Y1 - 0.25, s);
      const a = s * Math.PI * 2 * 4.5 + 1.2;
      const r = radiusAt(y) * 0.96 + 0.01;
      const sag = Math.sin(a * 3) * 0.03;
      tmpM.makeTranslation(Math.cos(a) * r, y + sag, Math.sin(a) * r);
      beads.setMatrixAt(i, tmpM);
    }
    tree.add(beads);
  }

  // String lights (twinkling, picked up by the bloom glow)
  const BULBS = 240;
  const bulbColors = ['#ffd27a', '#ff4b4b', '#ffd27a', '#5bff8a', '#ffd27a', '#5aa9ff', '#ffb347', '#ff7ad9'];
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), BULBS);
  const bulbBase = [];
  const bulbPhase = [];
  {
    const rnd = rngFrom('bulbs');
    for (let i = 0; i < BULBS; i++) {
      const s = (i + 0.5) / BULBS;
      const y = lerp(Y0 + 0.05, Y1 - 0.12, Math.pow(s, 0.85));
      const a = s * Math.PI * 2 * 9 + rnd() * 0.3;
      const r = radiusAt(y) * (0.97 + rnd() * 0.06) + 0.02;
      tmpM.makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r);
      bulbs.setMatrixAt(i, tmpM);
      bulbBase.push(new THREE.Color(bulbColors[i % bulbColors.length]).multiplyScalar(3.2));
      bulbPhase.push(rnd() * Math.PI * 2);
      bulbs.setColorAt(i, bulbBase[i]);
    }
  }
  tree.add(bulbs);

  // Star on top
  {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.065 : 0.155;
      i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.01, bevelSegments: 2 });
    geo.center();
    const star = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffd166', emissive: '#ffb703', emissiveIntensity: 1.1, metalness: 0.6, roughness: 0.3 }));
    star.position.set(0, Y1 + 0.1, 0);
    tree.add(star);
    const starLight = new THREE.PointLight('#ffd27a', 1.2, 1.6, 2);
    starLight.position.copy(star.position);
    tree.add(starLight);
    tree.userData.star = star;
  }

  // ---------------- Presents ----------------
  const DIMS = { s: [0.3, 0.2, 0.26], m: [0.4, 0.25, 0.34], l: [0.5, 0.3, 0.4], xl: [0.6, 0.36, 0.48] };
  const presents = new Map(); // id -> { group, lid, box, data, home, state }
  const slots = new Map();    // id -> { x, z, yaw, rad }
  const ribbonMatCache = new Map();
  const ribbonMat = (c) => {
    if (!ribbonMatCache.has(c)) ribbonMatCache.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.15 }));
    return ribbonMatCache.get(c);
  };

  function buildPresent(p) {
    const rnd = rngFrom(p.id);
    const [w0, h0, d0] = DIMS[p.size] || DIMS.m;
    const j = () => 0.9 + rnd() * 0.2;
    const w = w0 * j(), h = h0 * j(), d = d0 * j();
    const boxH = h * 0.8, lidH = h * 0.22;
    const tex = paperTexture(p);
    tex.repeat.set(Math.max(1, Math.round(w * 2.2)), 1);
    const foil = p.wrap === 'solid';
    const paper = new THREE.MeshStandardMaterial({ map: tex, roughness: foil ? 0.28 : 0.55, metalness: foil ? 0.45 : 0.02 });
    const rib = ribbonMat(p.ribbon);
    const rw = Math.max(0.03, w * 0.13);

    const group = new THREE.Group();
    group.userData.pid = p.id;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, boxH, d), paper);
    box.position.y = boxH / 2;
    box.castShadow = box.receiveShadow = true;
    group.add(box);
    for (const [bw, bd] of [[w + 0.004, rw], [rw, d + 0.004]]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(bw, boxH + 0.002, bd), rib);
      band.position.y = boxH / 2;
      band.castShadow = true;
      group.add(band);
    }

    const lid = new THREE.Group();
    lid.position.y = boxH;
    group.add(lid);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(w * 1.05, lidH, d * 1.05), paper);
    lidMesh.position.y = lidH / 2 - 0.01;
    lidMesh.castShadow = lidMesh.receiveShadow = true;
    lid.add(lidMesh);
    for (const [bw, bd] of [[w * 1.05 + 0.004, rw], [rw, d * 1.05 + 0.004]]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(bw, lidH + 0.004, bd), rib);
      band.position.y = lidH / 2 - 0.01;
      lid.add(band);
    }
    // Bow
    const k = clamp(w / 0.35, 0.7, 1.3);
    const bow = new THREE.Group();
    bow.position.y = lidH - 0.005;
    lid.add(bow);
    const loopGeo = new THREE.TorusGeometry(0.045 * k, 0.012 * k, 8, 22);
    const loops = p.bow === 2 ? [0, 1, 2, 3].map((i) => i * Math.PI / 2 + Math.PI / 4) : [0, Math.PI];
    loops.forEach((a) => {
      const loop = new THREE.Mesh(loopGeo, rib);
      const flat = p.bow === 1;
      loop.scale.set(flat ? 1.5 : 1.15, flat ? 0.7 : 0.95, 1);
      loop.position.set(Math.cos(a) * 0.04 * k, 0.03 * k, Math.sin(a) * 0.04 * k);
      loop.rotation.set(0, -a, flat ? 0.25 : 0.55);
      loop.rotateY(Math.PI / 2);
      loop.castShadow = true;
      bow.add(loop);
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.018 * k, 12, 10), rib);
    knot.position.y = 0.015 * k;
    bow.add(knot);
    for (const s of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.02 * k, 0.003, 0.09 * k), rib);
      tail.position.set(s * 0.025 * k, 0.003, 0.05 * k);
      tail.rotation.y = s * 0.5;
      bow.add(tail);
    }
    group.traverse((o) => { o.userData.pid = p.id; });
    return { group, lid, box, data: p, size: { w, h, d }, paper, tex };
  }

  // Find a spot under the tree that doesn't overlap the other presents.
  function slotFor(id, size) {
    if (slots.has(id)) return slots.get(id);
    const rnd = rngFrom(`slot-${id}`);
    const rad = Math.hypot(size.w, size.d) * 0.5;
    const tall = size.h + 0.07 > 0.33;
    let best = null;
    for (let attempt = 0; attempt < 260; attempt++) {
      const a = lerp(-0.45, Math.PI + 0.45, rnd());
      const r = lerp(tall ? 0.85 : 0.3 + rad * 0.6, attempt > 150 ? 1.75 : 1.4, rnd());
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      let ok = r - rad > 0.12;
      for (const s of slots.values()) if (Math.hypot(s.x - x, s.z - z) < (s.rad + rad) * 0.92) { ok = false; break; }
      if (ok) {
        // prefer spots tucked under the branches, towards the front
        const score = -r + Math.sin(a) * 0.35 + rnd() * 0.15;
        if (!best || score > best.score) best = { x, z, yaw: a + Math.PI / 2 + (rnd() - 0.5) * 0.7, rad, score };
        if (attempt > 40 && best) break;
      }
    }
    if (!best) best = { x: (rnd() - 0.5) * 2.6, z: 1.3 + rnd() * 0.4, yaw: rnd() * 6, rad };
    slots.set(id, best);
    return best;
  }

  const anims = []; // { t0, dur, fn(t), done }
  const animate = (dur, fn, done) => { const a = { t0: clock.elapsedTime, dur, fn, done }; anims.push(a); return a; };

  let pickable = false;
  let openingId = null;

  function setPresents(list) {
    const want = new Set(list.map((p) => p.id));
    for (const [id, pr] of presents) {
      if (want.has(id) || pr.state === 'opening' || pr.state === 'opened') continue;
      presents.delete(id);
      slots.delete(id);
      pr.state = 'leaving';
      const s0 = pr.group.scale.x;
      animate(0.45, (t) => { const s = s0 * (1 - easeInOut(t)); pr.group.scale.setScalar(Math.max(s, 0.001)); pr.group.position.y = t * 0.2; }, () => disposePresent(pr));
    }
    const sorted = list.slice().sort((a, b) => ('xl l m s'.indexOf(a.size) - 'xl l m s'.indexOf(b.size)) || a.id.localeCompare(b.id));
    const fresh = presents.size > 0;
    for (const p of sorted) {
      if (presents.has(p.id)) continue;
      const pr = buildPresent(p);
      const slot = slotFor(p.id, pr.size);
      pr.home = slot;
      pr.group.position.set(slot.x, 0.045, slot.z);
      pr.group.rotation.y = slot.yaw;
      pr.state = 'idle';
      scene.add(pr.group);
      presents.set(p.id, pr);
      if (fresh) {
        pr.group.scale.setScalar(0.001);
        animate(0.6, (t) => pr.group.scale.setScalar(Math.max(easeOutBack(t), 0.001)));
      }
    }
  }

  function disposePresent(pr) {
    scene.remove(pr.group);
    pr.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    pr.paper.dispose();
    pr.tex.dispose();
  }

  // ---------------- Paper shreds + sparkles for the reveal ----------------
  const effects = new THREE.Group();
  scene.add(effects);
  function burst(pr) {
    const origin = new THREE.Vector3();
    pr.box.getWorldPosition(origin);
    origin.y += pr.size.h * 0.4;
    const shredGeo = new THREE.PlaneGeometry(0.05, 0.035);
    const parts = [];
    for (let i = 0; i < 34; i++) {
      const m = new THREE.Mesh(shredGeo, i % 4 === 0 ? ribbonMat(pr.data.ribbon) : pr.paper);
      m.material.side = THREE.DoubleSide;
      m.position.copy(origin);
      m.scale.setScalar(0.6 + Math.random() * 1.2);
      const v = new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.4 + Math.random() * 1.8, (Math.random() - 0.2) * 1.8);
      const spin = new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12);
      parts.push({ m, v, spin });
      effects.add(m);
    }
    const sparkGeo = new THREE.BufferGeometry();
    const NS = 90, sp = new Float32Array(NS * 3), sv = [];
    for (let i = 0; i < NS; i++) {
      sp.set([origin.x, origin.y, origin.z], i * 3);
      sv.push(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.8 + Math.random() * 2.2, (Math.random() - 0.5) * 1.6));
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const sparkMat = new THREE.PointsMaterial({ color: new THREE.Color('#ffd76a').multiplyScalar(1.8), size: 0.025, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    effects.add(sparks);
    const flash = new THREE.PointLight('#ffdca0', 0, 3, 1.5);
    flash.position.copy(origin).add(new THREE.Vector3(0, 0.2, 0.2));
    effects.add(flash);
    animate(2.2, (t) => {
      const dt = 1 / 60;
      for (const q of parts) {
        q.v.y -= 3.2 * dt; q.v.multiplyScalar(0.985);
        q.m.position.addScaledVector(q.v, dt);
        if (q.m.position.y < 0.01) { q.m.position.y = 0.01; q.v.set(0, 0, 0); q.spin.multiplyScalar(0.8); }
        q.m.rotation.x += q.spin.x * dt; q.m.rotation.y += q.spin.y * dt; q.m.rotation.z += q.spin.z * dt;
      }
      const a = sparkGeo.attributes.position;
      for (let i = 0; i < NS; i++) { sv[i].y -= 1.5 * dt; a.setXYZ(i, a.getX(i) + sv[i].x * dt, a.getY(i) + sv[i].y * dt, a.getZ(i) + sv[i].z * dt); }
      a.needsUpdate = true;
      sparkMat.opacity = 1 - t;
      flash.intensity = 2.2 * Math.max(0, 1 - t * 2.5);
    }, () => {
      effects.remove(sparks, flash); sparkGeo.dispose(); sparkMat.dispose();
      // leave the shreds on the floor a little longer, then tidy up
      setTimeout(() => { for (const q of parts) effects.remove(q.m); shredGeo.dispose(); }, 6000);
    });
  }

  // ---------------- Opening a present ----------------
  const stagePos = () => {
    // in front of the camera, a little below centre
    const dir = new THREE.Vector3().subVectors(target, camera.position).normalize();
    return camera.position.clone().addScaledVector(dir, 1.55).add(new THREE.Vector3(0, -0.28, 0));
  };

  function beginOpen(id) {
    const pr = presents.get(id);
    if (!pr) return;
    openingId = id;
    pr.state = 'opening';
    const from = pr.group.position.clone();
    const yaw0 = pr.group.rotation.y;
    const to = stagePos();
    const yaw1 = Math.round((yaw0 - camYaw) / (Math.PI / 2)) * (Math.PI / 2) + camYaw; // square on to the camera
    animate(0.7, (t) => {
      const e = easeInOut(t);
      pr.group.position.lerpVectors(from, to, e);
      pr.group.position.y += Math.sin(e * Math.PI) * 0.25;
      pr.group.rotation.y = lerp(yaw0, yaw1, e);
    }, () => { pr.shaking = true; pr.shakeT0 = clock.elapsedTime; });
  }

  function finishOpen(id) {
    return new Promise((resolve) => {
      const pr = presents.get(id);
      if (!pr) return resolve();
      pr.shaking = false;
      pr.group.rotation.x = pr.group.rotation.z = 0;
      pr.state = 'opened';
      burst(pr);
      const lid = pr.lid;
      const p0 = lid.position.clone();
      animate(1.1, (t) => {
        const e = easeOutCubic(t);
        lid.position.set(p0.x - e * 0.35, p0.y + Math.sin(e * Math.PI * 0.85) * 0.55 + e * 0.1, p0.z - e * 0.25);
        lid.rotation.set(-e * 1.9, e * 0.8, e * 1.2);
      });
      setTimeout(resolve, 650);
    });
  }

  function cancelOpen(id) {
    const pr = presents.get(id);
    openingId = null;
    if (!pr) return;
    pr.shaking = false;
    pr.state = 'idle';
    const from = pr.group.position.clone();
    animate(0.6, (t) => {
      const e = easeInOut(t);
      pr.group.position.lerpVectors(from, new THREE.Vector3(pr.home.x, 0.045, pr.home.z), e);
      pr.group.rotation.set(0, lerp(pr.group.rotation.y, pr.home.yaw, e), 0);
    });
  }

  function dismissOpened() {
    for (const [id, pr] of presents) {
      if (pr.state !== 'opened') continue;
      presents.delete(id);
      slots.delete(id);
      pr.state = 'leaving';
      animate(0.5, (t) => pr.group.scale.setScalar(Math.max(1 - easeInOut(t), 0.001)), () => disposePresent(pr));
    }
    openingId = null;
  }

  // ---------------- Camera + interaction ----------------
  let camYaw = 0, camPitch = 0, yawGoal = 0, pitchGoal = 0, camDist = 4.3;
  let dragging = null;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hovered = null;

  function placeCamera() {
    camera.position.set(
      target.x + Math.sin(camYaw) * camDist * Math.cos(camPitch),
      target.y + 0.4 + Math.sin(camPitch) * camDist,
      target.z + Math.cos(camYaw) * camDist * Math.cos(camPitch),
    );
    camera.lookAt(target);
  }

  function pickAt(clientX, clientY) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const objs = [];
    for (const pr of presents.values()) if (pr.state === 'idle') objs.push(pr.group);
    const hit = raycaster.intersectObjects(objs, true)[0];
    if (hit) return hit.object.userData.pid;
    // generous touch target: nearest present to the ray, if close
    let best = null, bestD = 0.12;
    for (const pr of presents.values()) {
      if (pr.state !== 'idle') continue;
      const c = pr.group.position.clone(); c.y += pr.size.h / 2;
      const d = raycaster.ray.distanceToPoint(c) - pr.home.rad * 0.5;
      if (d < bestD) { bestD = d; best = pr.data.id; }
    }
    return best;
  }

  const el = renderer.domElement;
  el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', (e) => {
    dragging = { x: e.clientX, y: e.clientY, yaw: yawGoal, pitch: pitchGoal, moved: false, id: e.pointerId };
  });
  el.addEventListener('pointermove', (e) => {
    if (dragging && dragging.id === e.pointerId) {
      const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
      if (Math.abs(dx) > 6) dragging.moved = true;
      if (dragging.moved) {
        yawGoal = clamp(dragging.yaw - dx * 0.005, -0.7, 0.7);
        if (e.pointerType === 'mouse') pitchGoal = clamp(dragging.pitch + dy * 0.003, -0.08, 0.25);
      }
    } else if (e.pointerType === 'mouse') {
      const id = pickable ? pickAt(e.clientX, e.clientY) : null;
      hovered = id;
      el.style.cursor = id ? 'pointer' : 'grab';
    }
  });
  const endDrag = (e) => {
    if (!dragging || dragging.id !== e.pointerId) return;
    const wasTap = !dragging.moved;
    dragging = null;
    if (wasTap && e.type === 'pointerup') {
      const id = pickAt(e.clientX, e.clientY);
      if (onPick) onPick(id);
    }
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
  el.addEventListener('pointerleave', () => { hovered = null; });

  // ---------------- Sizing ----------------
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the whole tree and the presents in view on narrow (portrait) screens
    camera.fov = w / h < 1 ? clamp(46 / Math.pow(w / h, 0.55), 46, 66) : 44;
    camDist = w / h < 1 ? 3.8 : 4.1;
    camera.updateProjectionMatrix();
    composer.setSize(w, h);
    composer.setPixelRatio(dpr);
    bloom.resolution.set(w / 2, h / 2);
  }

  // ---------------- Post-processing ----------------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.4, 1.05);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let useComposer = true;

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // ---------------- Render loop ----------------
  const clock = {
    elapsedTime: 0, last: performance.now(),
    getDelta() { const n = performance.now(); const d = (n - this.last) / 1000; this.last = n; this.elapsedTime += Math.min(d, 0.1); return d; },
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frameNo = 0, frames = 0, slowFrames = 0, last = performance.now(), downgraded = false;
  let nextHop = 2;

  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // adaptive quality: if the phone struggles, drop bloom / resolution / soft shadows
    const now = performance.now();
    const ft = now - last; last = now;
    if (!downgraded && t > 1.5) {
      frames++;
      if (ft > 45) slowFrames++;
      if (frames > 90 && slowFrames > 45) {
        downgraded = true;
        useComposer = false;
        dpr = 1;
        renderer.setPixelRatio(1);
        resize();
      }
    }

    // camera drift
    if (!reduced && !dragging) yawGoal += Math.sin(t * 0.13) * 0.00035;
    camYaw = lerp(camYaw, yawGoal, 0.08);
    camPitch = lerp(camPitch, pitchGoal, 0.08);
    placeCamera();

    // twinkle
    for (let i = 0; i < BULBS; i++) {
      const k = reduced ? 1 : 0.55 + 0.45 * Math.sin(t * (1.3 + (i % 5) * 0.37) + bulbPhase[i]);
      bulbs.setColorAt(i, tmpC.copy(bulbBase[i]).multiplyScalar(k));
    }
    bulbs.instanceColor.needsUpdate = true;
    treeGlow.intensity = 1.0 + Math.sin(t * 1.7) * 0.15;
    tree.userData.star.rotation.y = Math.sin(t * 0.6) * 0.25;

    // fire flicker
    let flick = 0;
    for (const f of flames) {
      const n = Math.sin(t * 9 + f.userData.phase) * 0.5 + Math.sin(t * 15.3 + f.userData.phase * 2) * 0.3;
      f.scale.set(f.userData.s * (1 + n * 0.08), f.userData.s * (1 + n * 0.25), 1);
      flick += n;
    }
    fire.intensity = 2.3 + flick * 0.3;

    if (++frameNo % 2 === 0) drawSnow();

    // presents: hover lift, invitation hops, shaking
    if (pickable && !reduced && t > nextHop) {
      const idle = [...presents.values()].filter((p) => p.state === 'idle');
      if (idle.length) {
        const pr = idle[Math.floor(Math.random() * idle.length)];
        animate(0.55, (q) => { pr.hop = Math.sin(q * Math.PI) * 0.06; pr.wob = Math.sin(q * Math.PI * 4) * 0.08 * (1 - q); }, () => { pr.hop = 0; pr.wob = 0; });
      }
      nextHop = t + 1.2 + Math.random() * 1.4;
    }
    for (const pr of presents.values()) {
      if (pr.state === 'idle') {
        const lift = hovered === pr.data.id ? 0.05 : 0;
        pr.lift = lerp(pr.lift || 0, lift, 0.2);
        pr.group.position.y = 0.045 + pr.lift + (pr.hop || 0);
        pr.group.rotation.z = pr.wob || 0;
      }
      if (pr.shaking) {
        const s = t - pr.shakeT0;
        pr.group.rotation.z = Math.sin(s * 28) * 0.12;
        pr.group.rotation.x = Math.sin(s * 21) * 0.05;
      }
    }

    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i];
      const p = clamp((t - a.t0) / a.dur, 0, 1);
      a.fn(p);
      if (p >= 1) { anims.splice(i, 1); if (a.done) a.done(); }
    }

    if (useComposer) composer.render(); else renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  }
  let raf = requestAnimationFrame(tick);

  // Render one frame synchronously so a broken GPU fails here, not later.
  composer.render();

  return {
    setPresents,
    setPickable(v) { pickable = !!v; if (!v) { hovered = null; el.style.cursor = 'grab'; } },
    beginOpen,
    finishOpen,
    cancelOpen,
    dismissOpened,
    get openingId() { return openingId; },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); },
  };
}
