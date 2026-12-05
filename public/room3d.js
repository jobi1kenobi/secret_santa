// The furnished living room around the tree: four decorated walls so the
// view can spin all the way round. Built entirely in code.
//
//            North (z−): stone fireplace, painting, basset hound on his bed
//   West (x−): doorway,                         East (x+): two snowy windows,
//   bookshelf, reading chair                     plant, grandfather clock
//            South (z+): sofa, coffee table, gallery wall, lamps

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const ROOM = { half: 4.7, height: 3 };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function hashString(s) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return h >>> 0;
}
function rngFrom(seed) {
  let a = hashString(String(seed));
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function tex(w, h, draw, repeat = [1, 1], color = true) {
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
const std = (o) => new THREE.MeshStandardMaterial(o);
const box = (w, h, d, mat, r = 0) => {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
};
const at = (obj, x, y, z, ry = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; return obj; };
function noisify(g, w, h, amt) {
  const img = g.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * amt; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
  g.putImageData(img, 0, 0);
}

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------
function woodFloor() {
  return tex(1024, 1024, (g, w, h) => {
    const rnd = rngFrom('floor');
    const pw = w / 6;
    for (let i = 0; i < 6; i++) {
      let y = -rnd() * 400;
      while (y < h) {
        const len = 300 + rnd() * 420;
        const v = rnd();
        g.fillStyle = `rgb(${(112 + v * 26) | 0},${(70 + v * 16) | 0},${(42 + v * 10) | 0})`;
        g.fillRect(i * pw, y, pw, len);
        for (let k = 0; k < 26; k++) {
          const x = i * pw + rnd() * pw;
          g.strokeStyle = `rgba(${rnd() < 0.5 ? '60,32,16' : '170,120,80'},${0.08 + rnd() * 0.12})`;
          g.lineWidth = 1 + rnd() * 2;
          g.beginPath(); g.moveTo(x, y);
          g.bezierCurveTo(x + (rnd() - 0.5) * 14, y + len * 0.33, x + (rnd() - 0.5) * 14, y + len * 0.66, x + (rnd() - 0.5) * 8, y + len);
          g.stroke();
        }
        g.fillStyle = 'rgba(30,15,8,.55)'; g.fillRect(i * pw, y, pw, 3);
        y += len;
      }
      g.fillStyle = 'rgba(30,15,8,.6)'; g.fillRect(i * pw, 0, 3, h);
    }
  }, [5, 5]);
}
function wallpaper() {
  // warm cream painted wall with a faint brushed texture
  return tex(512, 512, (g, w, h) => {
    const rnd = rngFrom('wall');
    g.fillStyle = '#e4d8c2'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${rnd() < 0.5 ? '255,250,240' : '150,125,95'},${rnd() * 0.05})`;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
    }
  }, [6, 2.2]);
}
function fieldstone() {
  return tex(512, 512, (g, w, h) => {
    const rnd = rngFrom('stone');
    g.fillStyle = '#3d3833'; g.fillRect(0, 0, w, h); // mortar shadow
    let y = 0;
    while (y < h) {
      const rowH = 22 + rnd() * 30;
      let x = -rnd() * 60;
      while (x < w) {
        const sw = 50 + rnd() * 120;
        const v = rnd();
        const warm = rnd() < 0.5;
        const r = (118 + v * 55 + (warm ? 14 : 0)) | 0, gg = (110 + v * 48 + (warm ? 4 : 0)) | 0, b = (100 + v * 44 - (warm ? 6 : 0)) | 0;
        const rad = 5 + rnd() * 6;
        g.fillStyle = `rgb(${r},${gg},${b})`;
        g.beginPath();
        g.roundRect(x + 2, y + 2, sw - 4, rowH - 4, rad);
        g.fill();
        const gr = g.createLinearGradient(0, y, 0, y + rowH);
        gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.18)');
        g.fillStyle = gr;
        g.beginPath(); g.roundRect(x + 2, y + 2, sw - 4, rowH - 4, rad); g.fill();
        x += sw;
      }
      y += rowH;
    }
    noisify(g, w, h, 26);
  });
}
const stoneTex = fieldstone();
function stoneMat(w, h) {
  const t = stoneTex.clone();
  t.needsUpdate = true;
  t.repeat.set(w / 1.1, h / 1.1);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
}

function woodGrain(seed, base = [120, 78, 45], repeat = [1, 1]) {
  return tex(512, 256, (g, w, h) => {
    const rnd = rngFrom(seed);
    g.fillStyle = `rgb(${base.join(',')})`; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 70; k++) {
      const y = rnd() * h;
      g.strokeStyle = `rgba(${rnd() < 0.6 ? '50,28,14' : '180,130,90'},${0.08 + rnd() * 0.15})`;
      g.lineWidth = 1 + rnd() * 3;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (rnd() - 0.5) * 20, w * 0.6, y + (rnd() - 0.5) * 20, w, y + (rnd() - 0.5) * 10);
      g.stroke();
    }
    noisify(g, w, h, 14);
  }, repeat);
}
function tartan(colors, seed = 't') {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = colors[0]; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.55;
    const bands = [[0, 40, colors[1]], [60, 14, colors[2]], [100, 40, colors[1]], [170, 6, colors[3] || '#fff']];
    for (const [o, s, c] of bands) { g.fillStyle = c; g.fillRect(o, 0, s, h); g.fillRect(0, o, w, s); }
    g.globalAlpha = 1;
    noisify(g, w, h, 18);
  }, [2, 2]);
}
function knit(color) {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2;
    for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y + 12); g.lineTo(x + 16, y); g.stroke();
    }
    noisify(g, w, h, 16);
  }, [3, 3]);
}
function areaRug() {
  return tex(1024, 768, (g, w, h) => {
    g.fillStyle = '#6f1f1f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8d9b8'; g.lineWidth = 18; g.strokeRect(40, 40, w - 80, h - 80);
    g.strokeStyle = '#1f4d33'; g.lineWidth = 10; g.strokeRect(80, 80, w - 160, h - 160);
    g.fillStyle = '#e8d9b8';
    for (let x = 140; x < w - 120; x += 90) for (let y = 140; y < h - 120; y += 90) {
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-12, -12, 24, 24); g.restore();
    }
    g.fillStyle = '#c99a3a';
    g.beginPath(); g.ellipse(w / 2, h / 2, 170, 110, 0, 0, 7); g.fill();
    g.fillStyle = '#6f1f1f';
    g.beginPath(); g.ellipse(w / 2, h / 2, 130, 75, 0, 0, 7); g.fill();
    noisify(g, w, h, 30);
  });
}
function roundRug() {
  return tex(1024, 1024, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    for (const [r, c] of [[512, '#7d1d1d'], [490, '#e9dcc0'], [470, '#8e2222'], [380, '#e9dcc0'], [366, '#7d1d1d'], [200, '#e9dcc0'], [188, '#8e2222']]) { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
    g.fillStyle = '#e9dcc0';
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; g.save(); g.translate(cx + Math.cos(a) * 425, cy + Math.sin(a) * 425); g.rotate(a); g.fillRect(-14, -14, 28, 28); g.restore(); }
    noisify(g, w, h, 26);
  });
}

// --- Paintings (painted with lots of soft dabs so they read as oils) ---
function dab(g, rnd, x, y, r, color, n = 1) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = color;
    g.globalAlpha = 0.25 + rnd() * 0.35;
    g.beginPath(); g.ellipse(x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r * 0.6, r * (0.4 + rnd() * 0.6), r * (0.15 + rnd() * 0.3), rnd() * 0.6 - 0.3, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}
function paintWinterLandscape() {
  return tex(768, 512, (g, w, h) => {
    const rnd = rngFrom('landscape');
    const sky = g.createLinearGradient(0, 0, 0, h * 0.6);
    sky.addColorStop(0, '#2d3e66'); sky.addColorStop(0.55, '#c78a8f'); sky.addColorStop(1, '#f3c9a0');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) dab(g, rnd, rnd() * w, rnd() * h * 0.55, 30, rnd() < 0.5 ? '#f6d2b0' : '#8a7aa0');
    g.fillStyle = '#6c7aa6'; // far mountains
    g.beginPath(); g.moveTo(0, h * 0.55);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.42 + Math.sin(x / 70) * 30 + Math.sin(x / 23) * 10);
    g.lineTo(w, h * 0.6); g.lineTo(0, h * 0.6); g.fill();
    g.fillStyle = '#eef2fb';
    for (let x = 0; x <= w; x += 40) { g.beginPath(); g.moveTo(x, h * 0.44 + Math.sin(x / 70) * 30); g.lineTo(x + 18, h * 0.5); g.lineTo(x - 18, h * 0.5); g.fill(); }
    const snow = g.createLinearGradient(0, h * 0.55, 0, h);
    snow.addColorStop(0, '#dfe6f3'); snow.addColorStop(1, '#b9c6de');
    g.fillStyle = snow; g.fillRect(0, h * 0.58, w, h);
    for (let i = 0; i < 220; i++) dab(g, rnd, rnd() * w, h * 0.6 + rnd() * h * 0.4, 26, rnd() < 0.6 ? '#ffffff' : '#9fb0d0');
    const pine = (x, y, s) => {
      g.fillStyle = '#1f3a2e';
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x, y - s * (1 - k * 0.22)); g.lineTo(x + s * 0.35 * (k + 1) / 2.2, y - s * 0.55 + k * s * 0.18); g.lineTo(x - s * 0.35 * (k + 1) / 2.2, y - s * 0.55 + k * s * 0.18); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.7)';
      g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.08, y - s * 0.85); g.lineTo(x - s * 0.08, y - s * 0.85); g.fill();
    };
    for (let i = 0; i < 14; i++) pine(rnd() * w, h * 0.62 + rnd() * h * 0.05, 40 + rnd() * 40);
    // cabin with warm window and smoke
    g.fillStyle = '#5a3420'; g.fillRect(w * 0.6, h * 0.62, 110, 60);
    g.fillStyle = '#f2f4fa'; g.beginPath(); g.moveTo(w * 0.6 - 14, h * 0.63); g.lineTo(w * 0.6 + 55, h * 0.52); g.lineTo(w * 0.6 + 124, h * 0.63); g.fill();
    g.fillStyle = '#ffcf6b'; g.fillRect(w * 0.6 + 20, h * 0.66, 22, 18); g.fillRect(w * 0.6 + 70, h * 0.66, 22, 18);
    for (let i = 0; i < 18; i++) dab(g, rnd, w * 0.6 + 95 + i * 3, h * 0.5 - i * 7, 14, '#d9d9e6');
    for (let i = 0; i < 6; i++) pine(rnd() * w, h * 0.85 + rnd() * h * 0.1, 80 + rnd() * 60);
    noisify(g, w, h, 18);
  });
}
function paintCardinal() {
  return tex(384, 480, (g, w, h) => {
    const rnd = rngFrom('cardinal');
    g.fillStyle = '#efe7d6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) dab(g, rnd, rnd() * w, rnd() * h, 34, rnd() < 0.5 ? '#f7f1e3' : '#dcd3c0');
    g.strokeStyle = '#4a3324'; g.lineWidth = 10; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, h * 0.7); g.quadraticCurveTo(w * 0.5, h * 0.6, w, h * 0.72); g.stroke();
    g.fillStyle = '#ffffff'; for (let i = 0; i < 30; i++) dab(g, rnd, rnd() * w, h * 0.63 + rnd() * 20, 14, '#ffffff');
    g.fillStyle = '#2f5a3a'; for (let i = 0; i < 9; i++) { const x = 30 + i * 40; g.beginPath(); g.ellipse(x, h * 0.66 + Math.sin(i) * 10, 24, 9, (i % 2 ? 0.5 : -0.5), 0, 7); g.fill(); }
    g.fillStyle = '#b3121b'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(60 + i * 45, h * 0.64 + (i % 2) * 14, 8, 0, 7); g.fill(); }
    // the bird
    g.fillStyle = '#c4161c';
    g.beginPath(); g.ellipse(w * 0.5, h * 0.48, 62, 48, -0.3, 0, 7); g.fill();
    g.beginPath(); g.ellipse(w * 0.62, h * 0.36, 34, 32, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(w * 0.6, h * 0.27); g.lineTo(w * 0.66, h * 0.22); g.lineTo(w * 0.68, h * 0.31); g.fill(); // crest
    g.beginPath(); g.moveTo(w * 0.35, h * 0.52); g.lineTo(w * 0.15, h * 0.64); g.lineTo(w * 0.32, h * 0.6); g.fill(); // tail
    g.fillStyle = '#8f0f14'; g.beginPath(); g.ellipse(w * 0.46, h * 0.47, 40, 22, -0.4, 0, 7); g.fill(); // wing
    g.fillStyle = '#1b1b1b'; g.beginPath(); g.ellipse(w * 0.66, h * 0.37, 16, 12, 0, 0, 7); g.fill(); // mask
    g.fillStyle = '#f2a33a'; g.beginPath(); g.moveTo(w * 0.7, h * 0.35); g.lineTo(w * 0.78, h * 0.375); g.lineTo(w * 0.7, h * 0.4); g.fill(); // beak
    noisify(g, w, h, 16);
  });
}
function paintTruck() {
  return tex(480, 384, (g, w, h) => {
    const rnd = rngFrom('truck');
    g.fillStyle = '#1f3550'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) dab(g, rnd, rnd() * w, rnd() * h * 0.7, 30, rnd() < 0.5 ? '#2c4a6b' : '#18283c');
    g.fillStyle = '#e9eef6'; g.fillRect(0, h * 0.72, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(rnd() * w, rnd() * h * 0.7, 1 + rnd() * 2.5, 0, 7); g.fill(); }
    // vintage red pickup
    g.fillStyle = '#b81d24';
    g.fillRect(w * 0.2, h * 0.55, w * 0.58, h * 0.14);
    g.beginPath(); g.moveTo(w * 0.5, h * 0.55); g.lineTo(w * 0.53, h * 0.42); g.lineTo(w * 0.66, h * 0.42); g.lineTo(w * 0.7, h * 0.55); g.fill();
    g.beginPath(); g.ellipse(w * 0.78, h * 0.6, 26, 22, 0, 0, 7); g.fill();
    g.fillStyle = '#cfe3f2'; g.fillRect(w * 0.555, h * 0.445, w * 0.09, h * 0.08);
    g.fillStyle = '#151515';
    for (const x of [0.32, 0.72]) { g.beginPath(); g.arc(w * x, h * 0.7, 22, 0, 7); g.fill(); g.fillStyle = '#c9c9c9'; g.beginPath(); g.arc(w * x, h * 0.7, 9, 0, 7); g.fill(); g.fillStyle = '#151515'; }
    // the tree in the back
    g.fillStyle = '#1e5a34';
    g.beginPath(); g.moveTo(w * 0.22, h * 0.53); g.lineTo(w * 0.47, h * 0.5); g.lineTo(w * 0.24, h * 0.38); g.fill();
    g.fillStyle = '#ffd34d'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(w * (0.25 + rnd() * 0.18), h * (0.44 + rnd() * 0.08), 2.5, 0, 7); g.fill(); }
    noisify(g, w, h, 14);
  });
}
function paintVillage() {
  return tex(384, 480, (g, w, h) => {
    const rnd = rngFrom('village');
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0e1b33'); sky.addColorStop(1, '#3b4f78');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff4c7'; g.beginPath(); g.arc(w * 0.78, h * 0.15, 26, 0, 7); g.fill();
    for (let i = 0; i < 6; i++) {
      const x = 20 + i * 60, bh = 70 + rnd() * 80, y = h * 0.78 - bh;
      g.fillStyle = ['#7b3b2c', '#a3563c', '#5e4b6e', '#3f5c4a'][i % 4]; g.fillRect(x, y, 54, bh);
      g.fillStyle = '#f3f6fb'; g.beginPath(); g.moveTo(x - 6, y + 4); g.lineTo(x + 27, y - 26); g.lineTo(x + 60, y + 4); g.fill();
      g.fillStyle = '#ffcf6b'; for (let k = 0; k < 3; k++) g.fillRect(x + 8 + (k % 2) * 24, y + 16 + k * 22, 12, 12);
    }
    g.fillStyle = '#e6ecf5'; g.fillRect(0, h * 0.78, w, h);
    for (let i = 0; i < 140; i++) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 2, 0, 7); g.fill(); }
    noisify(g, w, h, 14);
  });
}

function framedArt(texture, w, h, frameColor = '#b8913f', frameW = 0.07) {
  const grp = new THREE.Group();
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: texture, roughness: 0.75 }));
  canvas.position.z = 0.02;
  grp.add(canvas);
  const fm = new THREE.MeshPhysicalMaterial({ color: frameColor, metalness: 0.7, roughness: 0.35, clearcoat: 0.5 });
  for (const [fw, fh, x, y] of [[w + frameW * 2, frameW, 0, h / 2 + frameW / 2], [w + frameW * 2, frameW, 0, -h / 2 - frameW / 2], [frameW, h, -w / 2 - frameW / 2, 0], [frameW, h, w / 2 + frameW / 2, 0]]) {
    const f = box(fw, fh, 0.05, fm, 0.012);
    f.position.set(x, y, 0.025);
    grp.add(f);
  }
  return grp;
}

// ---------------------------------------------------------------------------
// Furniture & props
// ---------------------------------------------------------------------------
function sofa(fabric, pillowMats, throwMat) {
  const s = new THREE.Group();
  const W = 2.3, D = 0.9;
  const base = box(W, 0.34, D, fabric, 0.06); base.position.set(0, 0.27, 0); s.add(base);
  const back = box(W, 0.55, 0.22, fabric, 0.08); back.position.set(0, 0.62, -D / 2 + 0.11); s.add(back);
  for (const x of [-1, 1]) { const arm = box(0.22, 0.32, D, fabric, 0.09); arm.position.set(x * (W / 2 - 0.11), 0.56, 0); s.add(arm); }
  for (let i = 0; i < 3; i++) { const c = box((W - 0.48) / 3 - 0.02, 0.14, D - 0.26, fabric, 0.06); c.position.set(-0.6 + i * 0.6, 0.5, 0.08); s.add(c); }
  for (let i = 0; i < 3; i++) { const c = box((W - 0.48) / 3 - 0.03, 0.42, 0.16, fabric, 0.07); c.position.set(-0.6 + i * 0.6, 0.75, -D / 2 + 0.28); c.rotation.x = -0.12; s.add(c); }
  [[-0.78, 0.2, pillowMats[0]], [0.75, -0.25, pillowMats[1]], [0.45, 0.15, pillowMats[0]]].forEach(([x, r, m]) => {
    const p = box(0.4, 0.38, 0.13, m, 0.08); p.position.set(x, 0.74, -0.1); p.rotation.set(-0.25, r, r * 0.4); s.add(p);
  });
  // knit throw draped over one arm
  const tg = new THREE.PlaneGeometry(0.55, 1.1, 16, 24);
  const pos = tg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const t = (y + 0.55) / 1.1; // 0 bottom … 1 top
    const yy = t < 0.45 ? -0.2 + t * 0.9 : 0.205 + Math.sin((t - 0.45) * 2.9) * 0.18;
    const zz = t < 0.45 ? 0.47 : 0.47 - (t - 0.45) * 1.1;
    pos.setXYZ(i, x + Math.sin(y * 9) * 0.015, yy + 0.25, zz);
  }
  tg.computeVertexNormals();
  const thr = new THREE.Mesh(tg, throwMat);
  thr.position.set(W / 2 - 0.25, 0.2, -0.1);
  thr.castShadow = true;
  s.add(thr);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const leg = box(0.05, 0.1, 0.05, std({ color: '#2b1a10' })); leg.position.set(x * (W / 2 - 0.08), 0.05, z * (D / 2 - 0.08)); s.add(leg); }
  return s;
}

function armchair(fabric) {
  const c = new THREE.Group();
  const base = box(0.9, 0.3, 0.85, fabric, 0.06); base.position.y = 0.3; c.add(base);
  const seat = box(0.6, 0.12, 0.66, fabric, 0.05); seat.position.set(0, 0.5, 0.06); c.add(seat);
  const back = box(0.9, 0.7, 0.2, fabric, 0.08); back.position.set(0, 0.75, -0.33); back.rotation.x = -0.1; c.add(back);
  for (const x of [-1, 1]) { const arm = box(0.16, 0.32, 0.85, fabric, 0.07); arm.position.set(x * 0.37, 0.6, 0); c.add(arm); }
  const legM = std({ color: '#2b1a10', roughness: 0.5 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const leg = box(0.05, 0.16, 0.05, legM); leg.position.set(x * 0.38, 0.08, z * 0.35); c.add(leg); }
  return c;
}

function coffeeTable(wood) {
  const t = new THREE.Group();
  const top = box(1.15, 0.06, 0.55, wood, 0.02); top.position.y = 0.42; t.add(top);
  const shelf = box(1.0, 0.03, 0.45, wood, 0.01); shelf.position.y = 0.12; t.add(shelf);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const leg = box(0.05, 0.4, 0.05, wood); leg.position.set(x * 0.52, 0.2, z * 0.22); t.add(leg); }
  // cocoa mugs + cookies
  const mugM = std({ color: '#f1ece2', roughness: 0.35 });
  for (const [x, z, c] of [[-0.25, 0.05, '#b71c1c'], [-0.12, -0.08, '#f1ece2']]) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.09, 18), c === '#b71c1c' ? std({ color: c, roughness: 0.35 }) : mugM);
    mug.position.set(x, 0.495, z); mug.castShadow = true; t.add(mug);
    const cocoa = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), std({ color: '#5a3424', roughness: 0.4 }));
    cocoa.rotation.x = -Math.PI / 2; cocoa.position.set(x, 0.535, z); t.add(cocoa);
    for (let k = 0; k < 3; k++) { const mm = new THREE.Mesh(new RoundedBoxGeometry(0.018, 0.014, 0.018, 2, 0.005), std({ color: '#fff', roughness: 0.9 })); mm.position.set(x + (k - 1) * 0.015, 0.542, z + (k % 2) * 0.01); t.add(mm); }
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.007, 8, 14, Math.PI * 1.4), mug.material);
    handle.position.set(x + 0.045, 0.495, z); handle.rotation.z = -Math.PI * 0.7; t.add(handle);
  }
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.012, 24), mugM);
  plate.position.set(0.22, 0.457, 0); plate.castShadow = true; t.add(plate);
  const cookieM = std({ color: '#c88a4a', roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const ck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 14), cookieM);
    const a = i * 1.05;
    ck.position.set(0.22 + Math.cos(a) * 0.05, 0.47 + (i % 2) * 0.008, Math.sin(a) * 0.05); ck.rotation.set(0.1 * (i % 3), 0, 0.12);
    t.add(ck);
  }
  // a stack of books with a candle
  [['#2e4a62', 0.03], ['#7a1f1f', 0.025]].forEach(([c, hh], i) => { const b = box(0.24, hh, 0.17, std({ color: c, roughness: 0.7 })); b.position.set(0.0 + i * 0.01, 0.12 + 0.03 + i * 0.03, 0); t.add(b); });
  return t;
}

function lampShade(color = '#f3e3c3') {
  const g = new THREE.CylinderGeometry(0.13, 0.2, 0.26, 24, 1, true);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, emissive: '#ffcf8a', emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 0.9 }));
  return m;
}
function tableLamp(baseColor) {
  const l = new THREE.Group();
  const base = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshPhysicalMaterial({ color: baseColor, roughness: 0.2, clearcoat: 1 }));
  base.scale.set(1, 1.3, 1); base.position.y = 0.13; base.castShadow = true; l.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 8), std({ color: '#b08d57', metalness: 0.8, roughness: 0.3 }));
  stem.position.y = 0.32; l.add(stem);
  const shade = lampShade(); shade.position.y = 0.48; l.add(shade);
  const light = new THREE.PointLight('#ffc98a', 1.1, 3.2, 1.7); light.position.y = 0.45; l.add(light);
  return l;
}
function floorLamp() {
  const l = new THREE.Group();
  const brass = std({ color: '#b08d57', metalness: 0.85, roughness: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 24), brass); base.position.y = 0.015; l.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.5, 10), brass); pole.position.y = 0.76; pole.castShadow = true; l.add(pole);
  const shade = lampShade('#efe0bf'); shade.scale.set(1.2, 1.2, 1.2); shade.position.y = 1.55; l.add(shade);
  const light = new THREE.PointLight('#ffc98a', 1.3, 3.6, 1.7); light.position.y = 1.5; l.add(light);
  return l;
}
function sideTable(wood) {
  const t = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 28), wood); top.position.y = 0.58; top.castShadow = top.receiveShadow = true; t.add(top);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.56, 12), wood); col.position.y = 0.29; col.castShadow = true; t.add(col);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.03, 24), wood); foot.position.y = 0.015; t.add(foot);
  return t;
}
function poinsettia() {
  const p = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 20), std({ color: '#c9a24a', metalness: 0.6, roughness: 0.35 }));
  pot.position.y = 0.07; pot.castShadow = true; p.add(pot);
  const leaf = new THREE.SphereGeometry(1, 10, 6);
  const red = std({ color: '#b0101a', roughness: 0.6 }), green = std({ color: '#1f5a2a', roughness: 0.7 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 * 3, r = 0.04 + (i % 9) * 0.012;
    const m = new THREE.Mesh(leaf, i % 4 === 0 ? green : red);
    m.scale.set(0.055, 0.01, 0.025);
    m.position.set(Math.cos(a) * r, 0.17 + (i % 5) * 0.012, Math.sin(a) * r);
    m.rotation.set(0, -a, -0.35);
    m.castShadow = true;
    p.add(m);
  }
  return p;
}
function tallPlant() {
  const p = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.38, 24), std({ color: '#d8cfc0', roughness: 0.6 }));
  pot.position.y = 0.19; pot.castShadow = true; p.add(pot);
  const rnd = rngFrom('plant');
  const leafG = new THREE.SphereGeometry(1, 10, 6);
  const lm = std({ color: '#2f6b3a', roughness: 0.55 });
  const stemM = std({ color: '#5b4a2c' });
  for (let s = 0; s < 3; s++) {
    const a = s * 2.1, lean = 0.12;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 1.3, 6), stemM);
    stem.position.set(Math.cos(a) * 0.06, 1.0, Math.sin(a) * 0.06); stem.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean); p.add(stem);
    for (let k = 0; k < 9; k++) {
      const l = new THREE.Mesh(leafG, lm);
      const y = 0.75 + k * 0.11 + rnd() * 0.05, la = rnd() * Math.PI * 2;
      l.scale.set(0.13, 0.012, 0.09);
      l.position.set(Math.cos(a) * 0.06 + Math.cos(la) * 0.13, y, Math.sin(a) * 0.06 + Math.sin(la) * 0.13);
      l.rotation.set(rnd() * 0.5, -la, 0.4 + rnd() * 0.4);
      l.castShadow = true;
      p.add(l);
    }
  }
  return p;
}
function bookshelf(wood) {
  const b = new THREE.Group();
  const W = 1.4, H = 2.1, D = 0.36;
  for (const x of [-1, 1]) { const side = box(0.04, H, D, wood); side.position.set(x * (W / 2 - 0.02), H / 2, 0); b.add(side); }
  const back = box(W, H, 0.02, wood); back.position.set(0, H / 2, -D / 2 + 0.01); b.add(back);
  const rnd = rngFrom('books');
  const bookColors = ['#7a1f1f', '#2e4a62', '#3f5c3a', '#c9a24a', '#5a3d6b', '#e6dcc6', '#8a4b2a', '#1d2a3a'];
  for (let s = 0; s < 6; s++) {
    const y = 0.04 + s * 0.4;
    const shelf = box(W - 0.06, 0.03, D - 0.02, wood); shelf.position.set(0, y, 0.01); b.add(shelf);
    if (s === 5) break;
    let x = -W / 2 + 0.06;
    while (x < W / 2 - 0.12) {
      if (rnd() < 0.08) { // a little ornament or candle instead of books
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), new THREE.MeshPhysicalMaterial({ color: bookColors[(rnd() * 3) | 0], metalness: 0.6, roughness: 0.2 }));
        o.position.set(x + 0.06, y + 0.07, 0.03); b.add(o); x += 0.14; continue;
      }
      const bw = 0.025 + rnd() * 0.03, bh = 0.22 + rnd() * 0.12;
      const book = box(bw, bh, 0.22 + rnd() * 0.06, std({ color: bookColors[(rnd() * bookColors.length) | 0], roughness: 0.75 }));
      const lean = rnd() < 0.08 ? 0.2 : 0;
      book.position.set(x + bw / 2, y + 0.015 + bh / 2, 0.02); book.rotation.z = lean;
      b.add(book);
      x += bw + 0.004 + (lean ? 0.04 : 0);
    }
  }
  return b;
}
function grandfatherClock(wood) {
  const c = new THREE.Group();
  const body = box(0.5, 1.6, 0.3, wood, 0.02); body.position.y = 0.8; c.add(body);
  const head = box(0.6, 0.55, 0.34, wood, 0.03); head.position.y = 1.85; c.add(head);
  const crown = box(0.66, 0.08, 0.38, wood, 0.02); crown.position.y = 2.16; c.add(crown);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.18, 40), new THREE.MeshStandardMaterial({
    map: tex(256, 256, (g, w) => {
      g.fillStyle = '#f2ead6'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
      g.strokeStyle = '#3a2a1a'; g.lineWidth = 4; g.stroke();
      g.fillStyle = '#2a1d12'; g.font = 'bold 26px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
      ['XII', 'III', 'VI', 'IX'].forEach((n, i) => { const a = -Math.PI / 2 + i * Math.PI / 2; g.fillText(n, 128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); });
    }), roughness: 0.5,
  }));
  face.position.set(0, 1.86, 0.171); c.add(face);
  const handM = std({ color: '#1a1410' });
  const hour = box(0.012, 0.09, 0.004, handM); hour.position.set(0, 1.86 + 0.04, 0.176); hour.rotation.z = -0.9; c.add(hour);
  const minute = box(0.008, 0.14, 0.004, handM); minute.position.set(0.02, 1.86 + 0.06, 0.178); minute.rotation.z = -0.3; c.add(minute);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.9), new THREE.MeshPhysicalMaterial({ color: '#221a12', roughness: 0.1, metalness: 0.2, clearcoat: 1 }));
  glass.position.set(0, 0.95, 0.152); c.add(glass);
  const pend = new THREE.Group();
  const rodM = std({ color: '#c9a24a', metalness: 0.9, roughness: 0.25 });
  const rod = box(0.012, 0.55, 0.01, rodM); rod.position.y = -0.27; pend.add(rod);
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 24), rodM); bob.rotation.x = Math.PI / 2; bob.position.y = -0.56; pend.add(bob);
  pend.position.set(0, 1.35, 0.13);
  c.add(pend);
  c.userData.pendulum = pend;
  return c;
}

// ---------------------------------------------------------------------------
// The basset hound (lying down, asleep, gently breathing)
// ---------------------------------------------------------------------------
// Darby: a tricolour basset curled up in her bed, awake and watching you, modelled on her photos.
// Built from soft ellipsoids whose coat colours are painted per vertex.
function bassetHound() {
  const dog = new THREE.Group();
  const C = {
    tan: new THREE.Color('#a9662f'), tanLt: new THREE.Color('#bf7f45'), black: new THREE.Color('#1b1511'),
    brown: new THREE.Color('#6f3b1c'), white: new THREE.Color('#ece5da'), ear: new THREE.Color('#5a2f17'),
    nose: new THREE.Color('#2a2422'),
  };
  const furRnd = rngFrom('darby');
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const coatM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  const tmp = new THREE.Color();
  // ellipsoid with radii r, coloured by paint(n, p) where n is the unit-sphere normal and p the local point
  const blob = ([x, y, z], r, paint, [rx, ry, rz] = [0, 0, 0], parent = dog, seg = [28, 18]) => {
    const geo = new THREE.SphereGeometry(1, seg[0], seg[1]);
    const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
    const n = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(pos, i);
      p.set(n.x * r[0], n.y * r[1], n.z * r[2]);
      tmp.copy(paint(n, p));
      const f = 1 + (furRnd() - 0.5) * 0.08;
      cols[i * 3] = tmp.r * f; cols[i * 3 + 1] = tmp.g * f; cols[i * 3 + 2] = tmp.b * f;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.scale(r[0], r[1], r[2]);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, coatM);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const mix = (a, b, t) => tmp.copy(a).lerp(b, t).clone();
  // black saddle on top and toward the back, tan lower down on the near side
  const saddle = (lo, hi) => (n) => mix(C.tan, C.black, sstep(lo, hi, n.y * 0.8 - n.z * 0.6));

  // He lies in a C: one smooth body swept along a curve from rump (left) round the back (away
  // from us) to the neck (front right), thick at the rump, tapering to the neck.
  const torso = new THREE.Group();
  dog.add(torso);
  const spine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.13, 0.04), new THREE.Vector3(-0.24, 0.14, -0.06), new THREE.Vector3(-0.06, 0.15, -0.12),
    new THREE.Vector3(0.12, 0.15, -0.1), new THREE.Vector3(0.25, 0.15, 0.02), new THREE.Vector3(0.29, 0.17, 0.12),
  ]);
  const curlC = new THREE.Vector3(-0.02, 0, 0.1); // centre of the C, for "outer" side colouring
  const radius = (u) => {
    const base = u < 0.5 ? 0.17 - u * 0.04 : 0.15 - (u - 0.5) * 0.06;
    const capA = u < 0.1 ? Math.sqrt(1 - Math.pow(1 - u / 0.1, 2)) : 1;
    const capB = u > 0.94 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.94) / 0.06, 2))) : 1;
    return base * capA * Math.max(0.05, capB);
  };
  {
    const N = 64, M = 32, verts = [], cols = [], idx = [];
    const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), out = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const u = i / N, c = spine.getPointAt(u), t = spine.getTangentAt(u);
      side.crossVectors(t, up).normalize();
      out.set(c.x - curlC.x, 0, c.z - curlC.z).normalize();
      const r = radius(u);
      for (let j = 0; j <= M; j++) {
        const a = (j / M) * Math.PI * 2 - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a); // seam underneath
        q.copy(c).addScaledVector(side, ca * r).addScaledVector(up, sa * r * 0.9);
        if (q.y < 0.012) q.y = 0.012 + (q.y - 0.012) * 0.25; // squash flat where he lies on the bed
        verts.push(q.x, q.y, q.z);
        const dirOut = side.clone().multiplyScalar(ca).dot(out);
        let k = sstep(-0.45, -0.05, sa * 0.85 + dirOut * 0.45);   // black saddle over the top and outer side
        k *= 1 - sstep(0.12, 0.0, u) * 0.6;                       // rump end mostly tan...
        if (u < 0.36) k = Math.max(k * sstep(0.22, 0.36, u), sstep(0.9, 0.99, sa) * 0.85); // ...with a black line along the top
        const col = mix(C.tan, C.black, k);
        if (u > 0.82 && sa > 0.5 && Math.abs(ca) < 0.35 && u < 0.9) col.copy(C.white); // white star on the scruff
        const f = 1 + (furRnd() - 0.5) * 0.06;
        cols.push(col.r * f, col.g * f, col.b * f);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const A = i * (M + 1) + j, B = A + M + 1;
      idx.push(A, B, A + 1, B, B + 1, A + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const body = new THREE.Mesh(g, coatM); body.castShadow = body.receiveShadow = true;
    torso.add(body);
  }
  // big round tan haunch on the near side, with a white hind foot peeking out
  blob([-0.2, 0.11, 0.07], [0.14, 0.105, 0.075], (n) => mix(C.tanLt, C.tan, sstep(-0.2, 0.6, -n.y)), [0, 0.35, -0.08]);
  blob([-0.08, 0.05, 0.19], [0.1, 0.045, 0.05], (n, p) => mix(C.tan, C.white, sstep(0.0, 0.06, p.x)), [0, -0.25, 0]);
  // the tail sweeps round the front: black on top, tan underneath
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.07, 0.08), new THREE.Vector3(-0.31, 0.035, 0.18), new THREE.Vector3(-0.18, 0.03, 0.235),
    new THREE.Vector3(-0.04, 0.03, 0.25), new THREE.Vector3(0.06, 0.03, 0.24),
  ]);
  const tailGeo = new THREE.TubeGeometry(tailCurve, 40, 0.028, 10);
  {
    const pos = tailGeo.attributes.position, nrm = tailGeo.attributes.normal, cols = new Float32Array(pos.count * 3);
    const uv = tailGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const ny = nrm.getY(i), u = uv.getX(i);
      const c = mix(C.tan, C.black, sstep(-0.4, 0.1, ny));
      if (u > 0.94) c.copy(C.black);                                   // dark tip
      const radius = 1 - sstep(0.75, 1, u) * 0.5;                      // taper
      const cp = tailCurve.getPointAt(Math.min(1, u));
      pos.setXYZ(i, cp.x + (pos.getX(i) - cp.x) * radius, cp.y + (pos.getY(i) - cp.y) * radius, cp.z + (pos.getZ(i) - cp.z) * radius);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    tailGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    tailGeo.computeVertexNormals();
  }
  const tail = new THREE.Mesh(tailGeo, coatM); tail.castShadow = true; dog.add(tail);
  // front paws tucked under a white chest
  blob([0.33, 0.04, 0.24], [0.075, 0.04, 0.05], (n) => mix(C.tan, C.white, sstep(-0.2, 0.6, n.z)), [0, 0.3, 0]);
  blob([0.2, 0.04, 0.27], [0.07, 0.04, 0.05], (n) => mix(C.tan, C.white, sstep(-0.2, 0.6, n.z)), [0, -0.2, 0]);
  blob([0.29, 0.1, 0.2], [0.085, 0.085, 0.07], () => C.white, [0, 0, 0]);

  // ---- head: awake, chin on the bed, looking up with those droopy eyes ----
  // Head space: +z is where she's looking, +y up, +x her left.
  const head = new THREE.Group();
  head.position.set(0.29, 0.2, 0.2);
  head.rotation.order = 'YXZ';
  head.scale.setScalar(1.3);
  dog.add(head);
  const HS = [56, 40];
  const eyeAt = [[-0.04, 0.042, 0.058], [0.04, 0.042, 0.058]];
  const headPaint = (n, q) => {
    // brown-tan head, darker on the crown and behind
    let c = mix(C.tan, C.brown, sstep(-0.2, 0.9, n.y * 0.5 - q.z * 6));
    // white blaze running from the forehead down into the muzzle
    const w = 0.007 + Math.max(0, q.z + 0.02) * 0.16;
    if (q.y > -0.01) c = mix(c, C.white, (1 - sstep(w, w + 0.012, Math.abs(q.x))) * sstep(-0.08, -0.05, q.z));
    // little white star high on the head
    c = mix(c, C.white, 1 - sstep(0.016, 0.026, Math.hypot(q.x - 0.01, q.y - 0.1, q.z + 0.06)));
    // dark patches round the eyes
    for (const e of eyeAt) c = mix(c, C.black, 0.8 * (1 - sstep(0.012, 0.028, Math.hypot(q.x - e[0], (q.y - e[1]) * 1.2, q.z - e[2]))));
    // grey-white muzzle
    return mix(c, C.white, sstep(0.08, 0.14, q.z) * (q.y < 0.01 ? 1 : 0.45));
  };
  // ellipsoid painted in head space (centre + local point), so markings line up across parts
  const hblob = (ctr, r, paint, rot = [0, 0, 0], parent = head) =>
    blob(ctr, r, (n, p) => paint(n, new THREE.Vector3(p.x + ctr[0], p.y + ctr[1], p.z + ctr[2])), rot, parent, HS);
  hblob([0, 0.04, -0.03], [0.075, 0.076, 0.1], headPaint);                             // skull
  hblob([0, 0.002, 0.1], [0.046, 0.05, 0.1], headPaint, [0.1, 0, 0]);                      // long muzzle
  hblob([0, -0.034, 0.11], [0.042, 0.03, 0.085], () => C.white, [0.12, 0, 0]);                 // soft lower jaw and flews // droopy flews
  hblob([0, -0.045, 0.06], [0.038, 0.028, 0.06], () => C.white);                             // chin
  for (const e of eyeAt) hblob([e[0] * 1.1, e[1] + 0.032, e[2] - 0.01], [0.017, 0.007, 0.016], headPaint, [0, 0, e[0] > 0 ? 0.35 : -0.35]); // worried brows
  const noseM = new THREE.MeshPhysicalMaterial({ color: '#141111', roughness: 0.35, clearcoat: 0.6 });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), noseM);
  nose.scale.set(0.025, 0.019, 0.016); nose.position.set(0, 0.008, 0.194); head.add(nose);
  // eyes: glossy dark-brown, a catchlight, red lower lids and heavy droopy upper lids
  const eyeM = new THREE.MeshPhysicalMaterial({ color: '#2b160b', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05 });
  const glintM = new THREE.MeshBasicMaterial({ color: '#fff8ee', toneMapped: false });
  const hawM = new THREE.MeshStandardMaterial({ color: '#b4555c', roughness: 0.5 });
  const lidM = new THREE.MeshStandardMaterial({ color: '#6a3a1c', roughness: 0.8 });
  const blinkLids = [];
  for (const e of eyeAt) {
    const s = Math.sign(e[0]);
    const eg = new THREE.Group(); eg.position.set(...e); head.add(eg);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 20, 14), eyeM); eg.add(ball);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 8, 6), glintM); glint.position.set(-s * 0.003, 0.004, 0.0115); eg.add(glint);
    const haw = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), hawM); haw.scale.set(0.012, 0.0045, 0.007); haw.position.set(s * 0.001, -0.0115, 0.006); eg.add(haw);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), lidM);
    lid.scale.set(0.0145, 0.0145, 0.0145); lid.rotation.set(0.25, 0, -s * 0.32); lid.position.y = -0.0035; eg.add(lid);
    const shut = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 16, 10), lidM); shut.visible = false; eg.add(shut);
    blinkLids.push(shut);
  }
  // the long velvet ears, hanging past the chin on both sides of the face
  const earPaint = (n, p) => {
    const rim = 1 - sstep(0.04, 0.22, Math.abs(n.x));
    let c = mix(C.tan, C.ear, sstep(0.05, -0.1, p.y));            // lighter where they join the head
    c = mix(c, C.black, sstep(-0.02, -0.15, p.y) * 0.45);          // darker toward the bottom
    return mix(c, C.tanLt, rim * 0.8);                              // pale velvet edge
  };
  const ears = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.07, 0.055, -0.02);
    pivot.rotation.set(0.12, -s * 0.45, s * 0.06);
    head.add(pivot);
    const geo = new THREE.SphereGeometry(1, 40, 28);
    const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3), n = new THREE.Vector3();
    const L = 0.19, Wd = 0.078, T = 0.011;
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(pos, i);
      let x = n.x * T, y = n.y * L - L + 0.01, z = n.z * Wd;
      const k = (-y) / (2 * L);                                    // 0 at the top, 1 at the tip
      z *= 0.45 + 0.65 * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.85); // narrow root, broad rounded leaf
      x += s * (0.025 * Math.sin(k * Math.PI) + 0.035 * Math.pow(z / Wd, 2) * Math.min(1, k * 2)); // cupped, flared edges         // flare out past the cheeks, tip tucks in
      z += 0.03 * k * k;                                           // tip curls slightly forward
      pos.setXYZ(i, x, y, z);
      const c = earPaint(n, new THREE.Vector3(x, y + 0.05, z));
      const f = 1 + (furRnd() - 0.5) * 0.06;
      cols.set([c.r * f, c.g * f, c.b * f], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const ear = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }));
    ear.castShadow = true;
    pivot.add(ear);
    ears.push(pivot);
  }
  // leopard-print collar, like hers
  {
    const leopard = tex(256, 32, (g, w, h) => {
      const r = rngFrom('leopard');
      g.fillStyle = '#bfa27a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        const x = r() * w, y = r() * h, rr = 3 + r() * 3;
        g.strokeStyle = '#2a1a10'; g.lineWidth = 2.2; g.beginPath(); g.arc(x, y, rr, 0.3, 5.4); g.stroke();
        g.fillStyle = '#8a5a34'; g.beginPath(); g.arc(x, y, rr * 0.55, 0, 7); g.fill();
      }
    }, [1, 1]);
    const u = 0.84, c = spine.getPointAt(u), t = spine.getTangentAt(u);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(radius(u) * 0.86, 0.012, 8, 40), new THREE.MeshStandardMaterial({ map: leopard, roughness: 0.6 }));
    collar.position.copy(c);
    collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t);
    collar.scale.set(1, 0.9, 1);
    torso.add(collar);
  }
  dog.userData = { torso, head, ears, blinkLids, nextBlink: 2, yaw: 0, pitch: 0.12 };
  return dog;
}

function dogBed() {
  // her round cream plush bed
  const b = new THREE.Group();
  const plush = tex(512, 256, (g, w, h) => {
    const r = rngFrom('plush');
    g.fillStyle = '#ece1cc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {                              // little rosette curls
      const x = r() * w, y = r() * h, rr = 2 + r() * 4;
      g.strokeStyle = `rgba(${r() < 0.5 ? '255,252,244' : '170,150,120'},${0.1 + r() * 0.15})`;
      g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, rr, r() * 6, r() * 6 + 4.5); g.stroke();
    }
  }, [3, 1]);
  const m = new THREE.MeshStandardMaterial({ map: plush, roughness: 1 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.57, 0.08, 48), m);
  base.scale.z = 0.72; base.position.y = 0.04; base.receiveShadow = true; base.castShadow = true;
  b.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.12, 20, 64), m);
  rim.rotation.x = Math.PI / 2; rim.scale.y = 0.72; rim.position.y = 0.12; rim.castShadow = rim.receiveShadow = true;
  b.add(rim);
  return b;
}

// ---------------------------------------------------------------------------
// Fireplace
// ---------------------------------------------------------------------------
function flameTexture() {
  return tex(128, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * 0.78, 4, w / 2, h * 0.7, h * 0.62);
    gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,200,90,.95)'); gr.addColorStop(0.55, 'rgba(255,110,20,.55)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(w / 2, 4);
    g.bezierCurveTo(w * 0.62, h * 0.35, w * 0.98, h * 0.6, w * 0.82, h * 0.86);
    g.quadraticCurveTo(w / 2, h, w * 0.18, h * 0.86);
    g.bezierCurveTo(w * 0.02, h * 0.6, w * 0.38, h * 0.35, w / 2, 4);
    g.fill();
  }, [1, 1]);
}

function fireplace({ needles, greenColor }) {
  const fp = new THREE.Group();
  const W = 2.5, D = 0.55, H = ROOM.height;
  // chimney breast, built as pieces around the firebox opening
  const OW = 1.1, OH = 0.85, HEARTH_H = 0.28;
  const left = box((W - OW) / 2, H, D, stoneMat((W - OW) / 2, H)); left.position.set(-(OW / 2 + (W - OW) / 4), H / 2, 0); fp.add(left);
  const right = left.clone(); right.position.x *= -1; fp.add(right);
  const top = box(OW, H - OH - HEARTH_H, D, stoneMat(OW, H - OH - HEARTH_H)); top.position.set(0, HEARTH_H + OH + (H - OH - HEARTH_H) / 2, 0); fp.add(top);
  // soot-dark firebox
  const soot = tex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#3a2318'); gr.addColorStop(1, '#070504'); g.fillStyle = gr; g.fillRect(0, 0, w, h); noisify(g, w, h, 16); });
  const fb = new THREE.Mesh(new THREE.BoxGeometry(OW, OH, 0.41), new THREE.MeshStandardMaterial({ map: soot, color: '#2e2621', roughness: 1, envMapIntensity: 0.1, side: THREE.BackSide }));
  fb.position.set(0, HEARTH_H + OH / 2, 0.07); // back wall sits in front of the wainscot fb.receiveShadow = true;
  fp.add(fb);
  // raised hearth
  const slab = new THREE.MeshStandardMaterial({ color: '#4d4945', roughness: 0.55 });
  const hearth = box(W + 0.3, HEARTH_H, 0.72, slab, 0.02); hearth.position.set(0, HEARTH_H / 2, D / 2 + 0.36 - 0.25); fp.add(hearth);
  // chunky wooden beam mantel
  const beam = new THREE.MeshStandardMaterial({ map: woodGrain('beam', [96, 58, 32], [2, 1]), roughness: 0.8 });
  const mantel = box(W + 0.35, 0.17, 0.34, beam, 0.02); mantel.position.set(0, 1.42, D / 2 + 0.12); fp.add(mantel);
  // grate + logs + embers
  const iron = std({ color: '#1b1b1b', metalness: 0.7, roughness: 0.5 });
  for (let i = 0; i < 5; i++) { const bar = box(0.02, 0.12, 0.3, iron); bar.position.set(-0.24 + i * 0.12, HEARTH_H + 0.06, 0.02); fp.add(bar); }
  const bark = new THREE.MeshStandardMaterial({ map: woodGrain('bark', [70, 46, 30], [1, 1]), roughness: 1 });
  const ember = new THREE.MeshStandardMaterial({ color: '#2a0f05', emissive: '#ff5a10', emissiveIntensity: 1.6, roughness: 1 });
  [[0, 0.14, 0.04, 0.2], [-0.1, 0.2, -0.06, -0.35], [0.12, 0.2, -0.04, 0.4]].forEach(([x, y, z, ry]) => {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.62, 12), bark);
    log.rotation.set(0, ry, Math.PI / 2); log.position.set(x, HEARTH_H + y - 0.04, z); log.castShadow = true;
    fp.add(log);
    for (const s of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), ember);
      end.position.set(x + Math.cos(ry) * s * 0.311, HEARTH_H + y - 0.04, z - Math.sin(ry) * s * 0.311);
      end.rotation.y = Math.PI / 2 - ry + (s < 0 ? Math.PI : 0);
      fp.add(end);
    }
  });
  const coals = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.3), ember);
  coals.position.set(0, HEARTH_H + 0.02, 0); fp.add(coals);
  // flames: soft billboards that always face the camera
  const ft = flameTexture();
  const flames = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: new THREE.Color(0.95, 0.62, 0.38), opacity: 0.85 }));
    const s = 0.2 + (i % 3) * 0.07;
    m.userData = { x: -0.28 + i * 0.09, s, phase: i * 1.7 };
    m.position.set(m.userData.x, HEARTH_H + 0.13 + s * 0.45, 0.05 + (i % 2) * 0.03);
    fp.add(m);
    flames.push(m);
  }
  const fireLight = new THREE.PointLight('#ff7a2e', 2.6, 6, 1.5);
  fireLight.position.set(0, HEARTH_H + 0.35, 0.6);
  fp.add(fireLight);
  // brass tool set beside the hearth
  const brass = std({ color: '#b08d57', metalness: 0.9, roughness: 0.28 });
  const tools = new THREE.Group();
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 8), brass); stand.position.y = 0.375 + HEARTH_H; tools.add(stand);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.02, 20), brass); foot.position.y = HEARTH_H + 0.01; tools.add(foot);
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.65, 6), iron); const a = i * 2.1; t.position.set(Math.cos(a) * 0.04, HEARTH_H + 0.36, Math.sin(a) * 0.04); t.rotation.set(Math.sin(a) * 0.1, 0, -Math.cos(a) * 0.1); tools.add(t); }
  tools.position.set(W / 2 + 0.02, 0, D / 2 + 0.25);
  fp.add(tools);
  // mantel décor: garland, candles, stockings
  const rnd = rngFrom('mantel-garland');
  fp.add(needles(520, () => {
    const x = (rnd() - 0.5) * (W + 0.3);
    return { p: new THREE.Vector3(x, 1.52 + rnd() * 0.03, D / 2 + 0.2 + rnd() * 0.1), d: new THREE.Vector3(rnd() - 0.5, rnd() - 0.2, 0.6 + rnd()), s: 0.5 + rnd() * 0.4, c: greenColor(rnd) };
  }));
  const bulbM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf7a').multiplyScalar(3), toneMapped: false });
  for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), bulbM); b.position.set(-1.3 + i * 0.153, 1.53 + Math.sin(i) * 0.02, D / 2 + 0.31); fp.add(b); }
  const wax = std({ color: '#f3ead6', roughness: 0.6 });
  const candleFlames = [];
  [[-0.95, 0.24], [-0.78, 0.17], [0.85, 0.21]].forEach(([x, hh]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, hh, 18), wax);
    c.position.set(x, 1.505 + hh / 2, D / 2 + 0.08); c.castShadow = true; fp.add(c);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.07), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: new THREE.Color(2, 1.6, 1.2) }));
    f.position.set(x, 1.505 + hh + 0.03, D / 2 + 0.08); fp.add(f); candleFlames.push(f);
  });
  const stockShape = new THREE.Shape();
  stockShape.moveTo(-0.07, 0); stockShape.lineTo(0.07, 0); stockShape.lineTo(0.07, -0.28);
  stockShape.quadraticCurveTo(0.075, -0.35, 0.15, -0.36); stockShape.quadraticCurveTo(0.2, -0.4, 0.15, -0.44);
  stockShape.lineTo(-0.02, -0.44); stockShape.quadraticCurveTo(-0.08, -0.44, -0.07, -0.35); stockShape.closePath();
  const stockGeo = new THREE.ExtrudeGeometry(stockShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.014, bevelSegments: 3 });
  const cuff = std({ color: '#f6f2ea', roughness: 1 });
  ['#a51616', '#1f6b36', '#a51616', '#1f6b36'].forEach((c, i) => {
    const st = new THREE.Group();
    const body = new THREE.Mesh(stockGeo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
    body.castShadow = true; st.add(body);
    const cf = box(0.18, 0.07, 0.09, cuff, 0.02); cf.position.set(0, -0.01, 0.02); st.add(cf);
    st.position.set(-0.75 + i * 0.5, 1.33, D / 2 + 0.27);
    st.rotation.z = (i % 2 ? 0.04 : -0.03);
    fp.add(st);
  });
  // painting above the mantel
  const art = framedArt(paintWinterLandscape(), 1.15, 0.77);
  art.position.set(0, 2.15, D / 2 + 0.005);
  fp.add(art);
  return { group: fp, flames, candleFlames, fireLight };
}

// ---------------------------------------------------------------------------
// Walls, windows, doorway
// ---------------------------------------------------------------------------
function makeWindow(snowTex) {
  const win = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), new THREE.MeshBasicMaterial({ map: snowTex }));
  win.add(glass);
  const frameM = std({ color: '#f1ece2', roughness: 0.5 });
  for (const [w, h, x, y] of [[1.14, 0.08, 0, 0.74], [1.14, 0.1, 0, -0.75], [0.08, 1.56, -0.54, 0], [0.08, 1.56, 0.54, 0], [0.035, 1.4, 0, 0], [1.0, 0.035, 0, 0.2], [1.0, 0.035, 0, -0.25]]) {
    const f = box(w, h, 0.07, frameM); f.position.set(x, y, 0.035); win.add(f);
  }
  const sill = box(1.34, 0.045, 0.2, frameM, 0.01); sill.position.set(0, -0.81, 0.09); win.add(sill);
  const cg = new THREE.PlaneGeometry(0.45, 2.1, 28, 1);
  const pos = cg.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 48) * 0.028 + 0.02);
  cg.computeVertexNormals();
  const cm = new THREE.MeshPhysicalMaterial({ color: '#7a1010', roughness: 0.8, side: THREE.DoubleSide, sheen: 1, sheenColor: new THREE.Color('#ff6b6b') });
  for (const s of [-1, 1]) { const c = new THREE.Mesh(cg, cm); c.position.set(s * 0.76, -0.05, 0.1); c.castShadow = true; win.add(c); }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.0, 8), std({ color: '#b08d57', metalness: 0.8, roughness: 0.3 }));
  rod.rotation.z = Math.PI / 2; rod.position.set(0, 1.03, 0.12); win.add(rod);
  // a small wreath on each window
  return win;
}

// ---------------------------------------------------------------------------
// Build the whole room
// ---------------------------------------------------------------------------
export function buildRoom(scene, { needles, greenColor }) {
  const room = new THREE.Group();
  scene.add(room);
  const HALF = ROOM.half, H = ROOM.height;
  const updaters = [];

  // floor, ceiling, walls
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), std({ map: woodFloor(), roughness: 0.5 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; room.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), std({ color: '#efe6d6', roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; room.add(ceil);
  const wallM = std({ map: wallpaper(), roughness: 0.9 });
  const trimM = std({ color: '#f5f2ec', roughness: 0.55 });
  const wainM = std({ color: '#eeeae2', roughness: 0.7 });
  const walls = [
    { pos: [0, 0, -HALF], ry: 0 },              // north
    { pos: [HALF, 0, 0], ry: -Math.PI / 2 },    // east
    { pos: [0, 0, HALF], ry: Math.PI },         // south
    { pos: [-HALF, 0, 0], ry: Math.PI / 2 },    // west
  ];
  const DOOR = { center: -0.45, w: 1.0, h: 2.2 }; // on the west wall (local x; negative = south end)
  walls.forEach((w, i) => {
    const g = new THREE.Group();
    at(g, ...w.pos, w.ry);
    room.add(g);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, H), wallM);
    wall.position.y = H / 2; wall.receiveShadow = true; g.add(wall);
    const segs = i === 3 ? [[-HALF, DOOR.center - DOOR.w / 2 - 0.1], [DOOR.center + DOOR.w / 2 + 0.1, HALF]] : [[-HALF, HALF]];
    for (const [a, b] of segs) {
      const len = b - a, cx = (a + b) / 2;
      const wain = box(len, 0.9, 0.04, wainM); wain.position.set(cx, 0.45, 0.02); g.add(wain);
      const rail = box(len, 0.05, 0.07, trimM); rail.position.set(cx, 0.92, 0.04); g.add(rail);
      const base = box(len, 0.14, 0.06, trimM); base.position.set(cx, 0.07, 0.05); g.add(base);
      for (let x = a + 0.5; x < b - 0.3; x += 0.9) { const p = box(0.7, 0.55, 0.015, trimM); p.position.set(x, 0.5, 0.05); g.add(p); }
    }
    const crown = box(HALF * 2, 0.12, 0.1, trimM); crown.position.set(0, H - 0.06, 0.05); g.add(crown);
    w.group = g;
  });

  // ---- North: fireplace (left of centre), dog by the hearth, clock ----
  const fire = fireplace({ needles, greenColor });
  fire.group.position.set(-2.0, 0, -HALF + 0.275);
  room.add(fire.group);
  const bed = dogBed();
  at(bed, -1.95, 0, -3.35, 0.05);
  bed.scale.set(1.3, 1, 1.25);
  room.add(bed);
  const dog = bassetHound();
  dog.position.set(-1.88, 0.06, -3.36);
  dog.rotation.y = 0.15; // curled up, head on the open side so you can see her face from the tree
  dog.scale.set(-1.45, 1.45, 1.45); // mirrored: head at the left end
  room.add(dog);
  const stable = sideTable(std({ map: woodGrain('side', [92, 56, 30]), roughness: 0.6 }));
  at(stable, 0.4, 0, -HALF + 0.45); room.add(stable);
  const pt = poinsettia(); pt.position.set(0.4, 0.6, -HALF + 0.45); room.add(pt);
  // reading corner (north-east)
  const chair = armchair(std({ map: tartan(['#2c3e2f', '#7a1414', '#c9a24a', '#e8dcc0'], 'chair'), roughness: 0.9 }));
  at(chair, 3.55, 0, -3.5, -0.75);
  room.add(chair);
  const flamp = floorLamp(); at(flamp, 4.2, 0, -4.25); room.add(flamp);
  const tbl2 = sideTable(std({ map: woodGrain('side2', [92, 56, 30]), roughness: 0.6 }));
  at(tbl2, 2.55, 0, -4.25); room.add(tbl2);
  const mugM2 = std({ color: '#f1ece2', roughness: 0.35 });
  const mug2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.09, 18), mugM2); mug2.position.set(2.5, 0.645, -4.2); mug2.castShadow = true; room.add(mug2);
  const book2 = box(0.22, 0.04, 0.16, std({ color: '#2e4a62' })); book2.position.set(2.62, 0.62, -4.32); book2.rotation.y = 0.4; room.add(book2);

  // ---- East: two snowy windows, plant, grandfather clock ----
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 256; snowCanvas.height = 360;
  const sg = snowCanvas.getContext('2d');
  const flakes = Array.from({ length: 80 }, () => ({ x: Math.random() * 256, y: Math.random() * 360, r: 0.8 + Math.random() * 2.2, s: 0.4 + Math.random() * 0.9 }));
  const snowTex = new THREE.CanvasTexture(snowCanvas);
  snowTex.colorSpace = THREE.SRGBColorSpace;
  const drawSnow = () => {
    const gr = sg.createLinearGradient(0, 0, 0, 360);
    gr.addColorStop(0, '#0b1830'); gr.addColorStop(0.7, '#1d3a63'); gr.addColorStop(1, '#4b6b93');
    sg.fillStyle = gr; sg.fillRect(0, 0, 256, 360);
    sg.fillStyle = '#e8f0ff';
    sg.beginPath(); sg.moveTo(0, 300); sg.quadraticCurveTo(80, 270, 150, 292); sg.quadraticCurveTo(210, 310, 256, 285); sg.lineTo(256, 360); sg.lineTo(0, 360); sg.fill();
    sg.fillStyle = '#12233a';
    for (const [x, h] of [[30, 40], [55, 55], [190, 48], [220, 62]]) { sg.beginPath(); sg.moveTo(x, 292 - h); sg.lineTo(x + 12, 292); sg.lineTo(x - 12, 292); sg.fill(); }
    sg.fillStyle = '#ffd98a'; sg.fillRect(110, 266, 6, 5);
    sg.fillStyle = 'rgba(255,255,255,.9)';
    for (const f of flakes) {
      f.y += f.s; f.x += Math.sin((f.y + f.r * 40) / 30) * 0.3;
      if (f.y > 362) { f.y = -4; f.x = Math.random() * 256; }
      sg.beginPath(); sg.arc(f.x, f.y, f.r, 0, 7); sg.fill();
    }
    snowTex.needsUpdate = true;
  };
  drawSnow();
  for (const z of [-2.3, 2.0]) {
    const w = makeWindow(snowTex);
    at(w, HALF - 0.01, 1.6, z, -Math.PI / 2);
    room.add(w);
  }
  for (const z of [-2.3, 2.0]) { const moon = new THREE.PointLight('#9fc0ff', 0.35, 3, 2); moon.position.set(HALF - 0.7, 1.6, z); room.add(moon); }
  const clock = grandfatherClock(std({ map: woodGrain('clock', [88, 46, 24]), roughness: 0.45 }));
  at(clock, HALF - 0.2, 0, 3.35, -Math.PI / 2); room.add(clock);
  const plant = tallPlant(); plant.position.set(HALF - 0.5, 0, HALF - 0.5); room.add(plant);

  // ---- South-west corner: sofa angled towards the tree, coffee table, lamps ----
  const sofaFabric = std({ map: knit('#8a7f6e'), roughness: 0.95 });
  const pillows = [std({ map: tartan(['#7a1414', '#1f4d33', '#c9a24a'], 'p1'), roughness: 0.9 }), std({ map: knit('#b31b1b'), roughness: 0.95 })];
  const throwM = new THREE.MeshStandardMaterial({ map: knit('#e7dfcf'), roughness: 1, side: THREE.DoubleSide });
  const lounge = new THREE.Group();
  lounge.position.set(-3.25, 0, 3.25);
  lounge.rotation.y = Math.PI * 0.75; // faces the tree
  room.add(lounge);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.2), std({ map: areaRug(), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.004, 0.35); rug.receiveShadow = true; lounge.add(rug);
  const sf = sofa(sofaFabric, pillows, throwM);
  sf.position.set(0, 0, -0.35); lounge.add(sf);
  const ct = coffeeTable(std({ map: woodGrain('coffee', [84, 50, 28]), roughness: 0.45 }));
  ct.position.set(0, 0, 0.55); lounge.add(ct);
  for (const x of [-1.5, 1.5]) {
    const st = sideTable(std({ map: woodGrain('end', [84, 50, 28]), roughness: 0.5 }));
    st.position.set(x, 0, -0.4); lounge.add(st);
    const lamp = tableLamp(x < 0 ? '#2f5a46' : '#7a1d1d'); lamp.position.set(x, 0.6, -0.4); lounge.add(lamp);
  }
  // gallery wall on the south wall, right of centre (seen from the tree)
  const gallery = [[paintCardinal(), 0.5, 0.62, 1.15], [paintTruck(), 0.8, 0.64, 2.0], [paintVillage(), 0.5, 0.62, 2.85]];
  gallery.forEach(([t, w, h, x]) => { const a = framedArt(t, w, h, '#2b1d14', 0.05); at(a, -x, 1.65, HALF - 0.005, Math.PI); room.add(a); });
  const console_ = box(1.4, 0.06, 0.38, std({ map: woodGrain('console', [74, 44, 24]), roughness: 0.5 }), 0.01);
  console_.position.set(-2.0 * -1, 0.82, HALF - 0.22); room.add(console_);
  for (const x of [-0.62, 0.62]) { const leg = box(0.05, 0.8, 0.05, std({ color: '#3a2414' })); leg.position.set(2.0 + x, 0.4, HALF - 0.22); room.add(leg); }
  [[1.5, 0.3, '#7a1d1d'], [1.62, 0.22, '#c9a24a'], [2.55, 0.26, '#1f4d33']].forEach(([x, hh, c]) => {
    const cand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, hh, 16), std({ color: c, roughness: 0.5 }));
    cand.position.set(x, 0.85 + hh / 2, HALF - 0.22); cand.castShadow = true; room.add(cand);
  });
  const pt2 = poinsettia(); pt2.position.set(2.1, 0.85, HALF - 0.22); pt2.scale.setScalar(1.2); room.add(pt2);

  // ---- West: doorway, bookshelf ----
  const westG = walls[3].group;
  const hall = new THREE.Mesh(new THREE.BoxGeometry(DOOR.w, DOOR.h, 1.2), new THREE.MeshStandardMaterial({ color: '#2a1d14', roughness: 1, side: THREE.BackSide }));
  hall.position.set(DOOR.center, DOOR.h / 2, -0.6); westG.add(hall);
  const hallLight = new THREE.PointLight('#ffcf9a', 0.5, 2, 2); hallLight.position.set(-HALF - 0.6, 1.8, -DOOR.center); room.add(hallLight);
  // (west wall local x maps to world −z)
  for (const [w, h, x, y] of [[0.1, DOOR.h + 0.1, DOOR.center - DOOR.w / 2 - 0.05, (DOOR.h + 0.1) / 2], [0.1, DOOR.h + 0.1, DOOR.center + DOOR.w / 2 + 0.05, (DOOR.h + 0.1) / 2], [DOOR.w + 0.3, 0.12, DOOR.center, DOOR.h + 0.06]]) {
    const f = box(w, h, 0.08, trimM); f.position.set(x, y, 0.04); westG.add(f);
  }
  const wreath = new THREE.Group();
  const wr = rngFrom('door-wreath');
  wreath.add(needles(380, () => {
    const a = wr() * Math.PI * 2, rr = 0.2 + (wr() - 0.5) * 0.07;
    return { p: new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, wr() * 0.05), d: new THREE.Vector3(-Math.sin(a) + (wr() - 0.5), Math.cos(a) + (wr() - 0.5), wr() * 0.6), s: 0.4 + wr() * 0.3, c: greenColor(wr) };
  }));
  const berry = std({ color: '#c41010', roughness: 0.3 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), berry); b.position.set(Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.06); wreath.add(b); }
  wreath.position.set(DOOR.center + 1.05, 1.7, 0.03); westG.add(wreath);
  const shelf = bookshelf(std({ map: woodGrain('shelf', [74, 44, 24]), roughness: 0.6 }));
  at(shelf, -HALF + 0.2, 0, -2.15, Math.PI / 2); room.add(shelf);
  const plant2 = tallPlant(); plant2.position.set(-HALF + 0.5, 0, -HALF + 0.5); room.add(plant2);

  // round rug under the tree
  const rr = new THREE.Mesh(new THREE.CircleGeometry(1.85, 64), std({ map: roundRug(), roughness: 1 }));
  rr.rotation.x = -Math.PI / 2; rr.position.y = 0.006; rr.receiveShadow = true; room.add(rr);

  // ceiling light so the far walls aren't in the dark
  const fill = new THREE.PointLight('#ffe2b8', 1.6, 9, 1.2); fill.position.set(0, H - 0.3, 0); room.add(fill);

  let frame = 0;
  const camPos = new THREE.Vector3();
  function update(t, camera) {
    frame++;
    // fire flicker + billboarded flames
    let flick = 0;
    camera.getWorldPosition(camPos);
    for (const f of fire.flames) {
      const u = f.userData;
      const n = Math.sin(t * 8.3 + u.phase) * 0.5 + Math.sin(t * 13.7 + u.phase * 2.3) * 0.3 + Math.sin(t * 21 + u.phase) * 0.2;
      f.scale.set(u.s * (0.85 + n * 0.08), u.s * (1.5 + n * 0.3), 1);
      f.position.y = 0.28 + 0.13 + u.s * 0.7 + n * 0.015;
      f.lookAt(camPos.x, f.getWorldPosition(new THREE.Vector3()).y, camPos.z);
      flick += n;
    }
    for (const f of fire.candleFlames) { f.lookAt(camPos.x, f.getWorldPosition(new THREE.Vector3()).y, camPos.z); f.scale.y = 1 + Math.sin(t * 11 + f.position.x * 9) * 0.1; }
    fire.fireLight.intensity = 2.6 + flick * 0.35;
    // dog breathes and twitches an ear now and then
    const br = Math.sin(t * 1.6);
    const D = dog.userData;
    D.torso.scale.set(1, 1 + br * 0.025, 1 + br * 0.02);
    // she turns her head to watch you as you walk round the tree
    const cam = dog.worldToLocal(camera.position.clone());
    const hp = D.head.position;
    const wantYaw = Math.max(-0.85, Math.min(0.85, Math.atan2(cam.x - hp.x, cam.z - hp.z)));
    const wantPitch = 0.22 - Math.max(-0.05, Math.min(0.3, Math.atan2(cam.y - hp.y, Math.hypot(cam.x - hp.x, cam.z - hp.z))));
    D.yaw += (wantYaw - D.yaw) * 0.04; D.pitch += (wantPitch - D.pitch) * 0.04;
    D.head.rotation.set(D.pitch + br * 0.008, D.yaw, Math.sin(t * 0.5) * 0.03);
    D.ears.forEach((e, i) => { e.rotation.x = 0.12 - D.pitch * 0.5 + Math.sin(t * 0.9 + i) * 0.015; });
    // slow, sleepy blinks
    if (t > D.nextBlink + 0.16) D.nextBlink = t + 2.5 + Math.random() * 4;
    const shut = t > D.nextBlink && t < D.nextBlink + 0.16;
    D.blinkLids.forEach(l => { l.visible = shut; });
    // pendulum
    clock.userData.pendulum.rotation.z = Math.sin(t * Math.PI) * 0.12;
    if (frame % 2 === 0) drawSnow();
  }
  return { update, group: room };
}
