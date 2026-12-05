'use strict';

(function () {
  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  let device = store.get('ss_device');
  if (!device) {
    device = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    store.set('ss_device', device);
  }

  let pub = null;                       // public state from the server
  let me = store.get('ss_me');          // who is using this phone right now
  let adminSecret = store.get('ss_admin');
  let status = null;                    // { giver, drawn, recipient, elsewhere } for `me`
  let opening = false; document.body.classList.remove('is-opening');
  let scene3d = null;                   // the 3D living room, once loaded
  let use3d = false;                    // true while the 3D room is loading or running

  // ------------------------------------------------------------------------
  // Connection
  // ------------------------------------------------------------------------
  let ws = null;
  let reqSeq = 0;
  const pending = new Map();

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws`);
    ws.onopen = () => ws.send(JSON.stringify({ type: 'hello' }));
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.reqId && pending.has(msg.reqId)) {
        const { resolve, reject } = pending.get(msg.reqId);
        pending.delete(msg.reqId);
        msg.type === 'error' ? reject(new Error(msg.message)) : resolve(msg);
      }
      if (msg.type === 'state') onState(msg.state);
    };
    ws.onclose = () => {
      for (const { reject } of pending.values()) reject(new Error('Connection lost — try again.'));
      pending.clear();
      setTimeout(connect, 1500);
    };
  }

  function request(msg) {
    return new Promise((resolve, reject) => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return reject(new Error('Reconnecting… try again in a moment.'));
      const reqId = ++reqSeq;
      pending.set(reqId, { resolve, reject });
      ws.send(JSON.stringify({ ...msg, reqId }));
      setTimeout(() => { if (pending.has(reqId)) { pending.delete(reqId); reject(new Error('No answer from server — try again.')); } }, 8000);
    });
  }

  function onState(s) {
    const roundChanged = pub && pub.round !== s.round;
    pub = s;
    $('#year').textContent = s.year;
    if (me && !s.names.includes(me)) setMe(null);
    if (roundChanged && !opening) { status = null; closeOverlay(); }
    if (me && !opening) refreshStatus();
    renderPresents();
    renderPanel();
  }

  async function refreshStatus() {
    const who = me;
    const drawn = pub.drawn.includes(who);
    if (!drawn) { status = { giver: who, drawn: false }; return; }
    if (status && status.giver === who && status.drawn && (status.recipient || (status.elsewhere && !adminSecret))) return;
    try {
      const r = await request({ type: 'reveal', giver: who, device, secret: adminSecret });
      if (me === who) { status = r; renderPanel(); }
    } catch (e) { toast(e.message, true); }
  }

  function setMe(name) {
    me = name;
    store.set('ss_me', name);
    status = null;
    if (name && pub) refreshStatus();
    renderPresents();
    renderPanel();
  }

  // ------------------------------------------------------------------------
  // Tree decorations (static)
  // ------------------------------------------------------------------------
  function decorateTree() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const g = $('#lights');
    const garlands = [[112, 88, 150, 108, 188, 84], [88, 146, 150, 176, 212, 140], [66, 214, 150, 250, 236, 206], [44, 290, 150, 326, 258, 284]];
    const colors = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#ff80ab', '#ffffff'];
    let k = 0;
    garlands.forEach(([x0, y0, cx, cy, x1, y1], gi) => {
      const n = 5 + gi * 2;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
        const c = document.createElementNS(svgNS, 'circle');
        c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', (y + 3).toFixed(1)); c.setAttribute('r', '3.6');
        c.setAttribute('fill', colors[k % colors.length]);
        c.setAttribute('class', 'light');
        c.style.animationDelay = `${(k * 0.37) % 1.6}s`;
        c.style.filter = `drop-shadow(0 0 3px ${colors[k % colors.length]})`;
        g.appendChild(c);
        k++;
      }
    });
    const ornaments = [[130, 70, '#e53935'], [172, 66, '#1e88e5'], [118, 125, '#fdd835'], [185, 120, '#e53935'], [150, 135, '#8e24aa'],
      [95, 195, '#1e88e5'], [140, 200, '#e53935'], [200, 190, '#fdd835'], [170, 230, '#43a047'], [75, 270, '#fdd835'],
      [120, 275, '#8e24aa'], [180, 268, '#1e88e5'], [225, 272, '#e53935'], [150, 165, '#fdd835']];
    for (const [x, y, fill] of ornaments) {
      const c = document.createElementNS(svgNS, 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', '7');
      c.setAttribute('fill', fill); c.setAttribute('class', 'ornament');
      g.appendChild(c);
      const shine = document.createElementNS(svgNS, 'circle');
      shine.setAttribute('cx', x - 2.2); shine.setAttribute('cy', y - 2.4); shine.setAttribute('r', '2');
      shine.setAttribute('fill', 'rgba(255,255,255,.75)');
      g.appendChild(shine);
    }
  }

  // ------------------------------------------------------------------------
  // Presents
  // ------------------------------------------------------------------------
  function giftEl(p) {
    const b = document.createElement('button');
    b.className = `gift size-${p.size} wrap-${p.wrap} bow-${p.bow}`;
    b.style.setProperty('--paper', p.paper);
    b.style.setProperty('--ribbon', p.ribbon);
    if (p.paper === '#e0e0e0' || p.paper === '#f9a825') b.style.setProperty('--accent', 'rgba(198,40,40,.75)');
    b.dataset.id = p.id;
    b.setAttribute('aria-label', 'Wrapped present');
    b.innerHTML = '<span class="g-box"></span><span class="g-lid"></span><span class="g-bow"><i></i><i></i><b></b></span>';
    return b;
  }

  const SIZE_ORDER = { xl: 0, l: 1, m: 2, s: 3 };
  function renderPresents() {
    if (!pub) return;
    const canPick = !!(me && !pub.drawn.includes(me));
    if (use3d) {
      if (scene3d) { scene3d.setPresents(pub.presents); scene3d.setPickable(canPick && !opening); }
      return;
    }
    const box = $('#presents');
    const want = pub.presents.slice().sort((a, b) => SIZE_ORDER[a.size] - SIZE_ORDER[b.size] || a.id.localeCompare(b.id));
    const wantIds = new Set(want.map((p) => p.id));
    const have = new Map([...box.querySelectorAll('.gift')].map((el) => [el.dataset.id, el]));
    box.querySelector('.empty')?.remove();

    for (const [id, el] of have) {
      if (!wantIds.has(id) && !el.classList.contains('leaving')) {
        el.classList.add('leaving');
        setTimeout(() => el.remove(), 500);
      }
    }
    // Interleave sizes so big boxes sit in the middle of the pile.
    const ordered = [];
    want.forEach((p, i) => (i % 2 ? ordered.push(p) : ordered.unshift(p)));
    ordered.forEach((p, i) => {
      let el = have.get(p.id);
      if (!el) {
        el = giftEl(p);
        if (have.size) el.classList.add('arriving');
        el.addEventListener('click', () => onGiftClick(p, el));
      }
      el.style.setProperty('--delay', `${(i * 0.53) % 2.2}s`);
      box.appendChild(el);
    });
    if (!want.length) box.insertAdjacentHTML('beforeend', '<div class="empty">All the presents have been opened! 🎉</div>');
    box.classList.toggle('pickable', !!(me && !pub.drawn.includes(me)));
  }

  function on3DPick(id) {
    if (opening) return;
    const p = id && pub && pub.presents.find((x) => x.id === id);
    if (p) onGiftClick(p, null); // taps on the tree or floor do nothing
  }

  async function onGiftClick(p, el) {
    if (opening || (el && el.classList.contains('leaving'))) return;
    if (!me) { toast('First, tap your name below 👇'); $('#panel').scrollIntoView({ behavior: 'smooth' }); return; }
    if (pub.drawn.includes(me)) { toast(`${me}, you've already opened your present 🎁`); return; }
    opening = true;
    document.body.classList.add('is-opening');
    const giver = me;
    if (scene3d) return open3D(p, giver);
    showOpening(p);
    const minShake = new Promise((r) => setTimeout(r, 1100));
    try {
      const [res] = await Promise.all([request({ type: 'open', giver, present: p.id, device, secret: adminSecret }), minShake]);
      status = { giver, drawn: true, recipient: res.recipient };
      finishOpening(giver, res.recipient);
    } catch (e) {
      opening = false; document.body.classList.remove('is-opening');
      closeOverlay();
      toast(e.message, true);
      renderPresents();
      renderPanel();
    }
  }

  async function open3D(p, giver) {
    scene3d.setPickable(false);
    scene3d.beginOpen(p.id);
    setTimeout(() => Music.rattle(), 650);
    const minShake = new Promise((r) => setTimeout(r, 1800));
    try {
      const [res] = await Promise.all([request({ type: 'open', giver, present: p.id, device, secret: adminSecret }), minShake]);
      status = { giver, drawn: true, recipient: res.recipient };
      renderPanel();
      Music.tear();
      await scene3d.finishOpen(p.id);
      showCard(giver, res.recipient);
    } catch (e) {
      scene3d.cancelOpen(p.id);
      opening = false; document.body.classList.remove('is-opening');
      toast(e.message, true);
      renderPresents();
      renderPanel();
    }
  }

  // Just the name card, floating over the 3D room.
  function showCard(giver, recipient) {
    const ov = $('#overlay');
    ov.className = 'overlay card-only';
    ov.innerHTML = `
      <div class="stage">
        <div class="reveal-card">
          <div class="lead">${esc(giver)}, you're the Secret Santa for…</div>
          <div class="result-name">${esc(recipient)}!</div>
          <div class="budget">🎁 Spending limit: ${esc(pub.budget)}</div>
        </div>
      </div>
      <p class="hint">Shhh… keep it a secret!</p>
      <button class="big-btn green" id="doneBtn">Got it! 🤫</button>`;
    ov.hidden = false;
    ov.querySelector('#doneBtn').addEventListener('click', () => {
      opening = false; document.body.classList.remove('is-opening');
      closeOverlay();
      scene3d.dismissOpened();
      renderPresents();
      renderPanel();
    });
    requestAnimationFrame(() => setTimeout(() => {
      ov.querySelector('.reveal-card').classList.add('show');
      ov.classList.add('done');
      confetti(ov);
    }, 30));
  }

  // ------------------------------------------------------------------------
  // Reveal overlay
  // ------------------------------------------------------------------------
  function showOpening(p) {
    const ov = $('#overlay');
    ov.className = 'overlay';
    ov.innerHTML = `
      <div class="stage"></div>
      <p class="hint">Unwrapping… 🎀</p>
      <button class="big-btn green" id="doneBtn">Got it! 🤫</button>`;
    const gift = giftEl(p);
    gift.disabled = true;
    gift.classList.add('shake');
    ov.querySelector('.stage').appendChild(gift);
    ov.hidden = false;
    Music.shake();
    ov.querySelector('#doneBtn').addEventListener('click', () => { opening = false; document.body.classList.remove('is-opening'); closeOverlay(); renderPresents(); renderPanel(); });
  }

  function finishOpening(giver, recipient) {
    const ov = $('#overlay');
    const gift = ov.querySelector('.gift');
    gift.classList.remove('shake');
    gift.classList.add('open');
    Music.tear();
    const card = document.createElement('div');
    card.className = 'reveal-card';
    card.innerHTML = `
      <div class="lead">${esc(giver)}, you're the Secret Santa for…</div>
      <div class="result-name">${esc(recipient)}!</div>
      <div class="budget">🎁 Spending limit: ${esc(pub.budget)}</div>`;
    ov.querySelector('.stage').appendChild(card);
    setTimeout(() => {
      card.classList.add('show');
      ov.querySelector('.hint').textContent = 'Shhh… keep it a secret!';
      ov.classList.add('done');
      confetti(ov);
    }, 350);
  }

  function closeOverlay() {
    const ov = $('#overlay');
    ov.hidden = true;
    ov.innerHTML = '';
  }

  // ------------------------------------------------------------------------
  // Panel
  // ------------------------------------------------------------------------
  function renderPanel() {
    const el = $('#panel');
    if (!pub) { el.innerHTML = '<p>Loading… 🎄</p>'; return; }
    const total = pub.names.length;
    const done = pub.drawn.length;
    const progress = `<span class="progress">${done} of ${total} have picked</span>`;
    const switchBtn = '<button class="switch" id="switchBtn">Not you? Switch person</button>';

    if (!me) {
      el.innerHTML = `
        <h2>Who are you?</h2>
        <p class="muted">Tap your name, then pick a present under the tree.</p>
        <p class="center">${progress}</p>
        <div class="names">${pub.names.map((n) => `
          <button class="name-btn${pub.drawn.includes(n) ? ' done' : ''}" data-name="${esc(n)}">
            ${esc(n)}${pub.drawn.includes(n) ? '<span class="check">✓</span>' : ''}
          </button>`).join('')}
        </div>`;
      el.querySelectorAll('.name-btn').forEach((b) => b.addEventListener('click', () => setMe(b.dataset.name)));
      return;
    }

    const drawn = pub.drawn.includes(me);
    if (!drawn) {
      el.innerHTML = `
        <h2>Hi ${esc(me)}! 🎅</h2>
        <p><span class="pointer">☝️</span></p>
        <p><strong>Tap any present under the tree</strong> to find out who you're shopping for.</p>
        <p class="center">${progress}</p>
        ${switchBtn}`;
    } else if (!status || status.giver !== me || !status.drawn) {
      el.innerHTML = `<h2>Hi ${esc(me)}!</h2><p>Checking your present… 🎁</p>${switchBtn}`;
    } else if (status.recipient) {
      el.innerHTML = `
        <h2>${esc(me)}, you're shopping for</h2>
        <div class="center"><div class="result-name">${esc(status.recipient)}</div>
        <div class="budget">🎁 Spending limit: ${esc(pub.budget)}</div></div>
        <p class="muted">Shhh… keep it a secret! 🤫</p>
        <p class="center">${progress}</p>
        ${switchBtn}`;
    } else {
      el.innerHTML = `
        <h2>Already opened! 🎁</h2>
        <p>${esc(me)}, you've already picked your present on another phone or computer.
           For secrecy, the name only shows on that device.</p>
        <p class="muted">Forgot who you got? Ask the organizer.</p>
        <p class="center">${progress}</p>
        ${switchBtn}`;
    }
    el.querySelector('#switchBtn').addEventListener('click', () => setMe(null));
  }

  // ------------------------------------------------------------------------
  // Admin mode
  // ------------------------------------------------------------------------
  function renderAdmin() {
    $('#adminBar').hidden = !adminSecret;
    $('#adminBtn').classList.toggle('on', !!adminSecret);
  }

  $('#adminBtn').addEventListener('click', async () => {
    if (adminSecret) { location.href = '/admin'; return; }
    const pw = prompt('Organizer password:');
    if (!pw) return;
    try {
      const r = await request({ type: 'adminCheck', secret: pw });
      if (!r.ok) { toast('Wrong password 🎅', true); return; }
      adminSecret = pw;
      store.set('ss_admin', pw);
      toast('Organizer mode on 🔑');
      renderAdmin();
      status = null;
      if (me) refreshStatus();
      renderPanel();
    } catch (e) { toast(e.message, true); }
  });
  $('#adminExit').addEventListener('click', () => {
    adminSecret = null;
    store.set('ss_admin', null);
    renderAdmin();
    status = null;
    if (me) refreshStatus();
    renderPanel();
  });

  // ------------------------------------------------------------------------
  // Music
  // ------------------------------------------------------------------------
  let muted = store.get('ss_muted') === '1';
  const muteBtn = $('#muteBtn');
  const showMute = () => { muteBtn.textContent = Music.playing ? '🔊' : '🔇'; muteBtn.classList.toggle('on', Music.playing); };
  muteBtn.addEventListener('click', () => {
    if (Music.playing) { Music.stop(); muted = true; } else { Music.start(); muted = false; }
    store.set('ss_muted', muted ? '1' : '0');
    showMute();
  });
  const firstGesture = (e) => {
    if (e.target.closest && e.target.closest('#muteBtn')) return;
    document.removeEventListener('pointerdown', firstGesture, true);
    if (!muted) { Music.start(); showMute(); }
  };
  document.addEventListener('pointerdown', firstGesture, true);
  showMute();

  // ------------------------------------------------------------------------
  // Effects
  // ------------------------------------------------------------------------
  function toast(text, err) {
    const t = document.createElement('div');
    t.className = `toast${err ? ' err' : ''}`;
    t.textContent = text;
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  function confetti(container) {
    const box = container || $('#confetti');
    const colors = ['#e53935', '#43a047', '#ffd54f', '#ffffff', '#40c4ff', '#ff80ab'];
    for (let i = 0; i < 140; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.left = `${Math.random() * 100}%`;
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = `${2.2 + Math.random() * 2.2}s`;
      c.style.animationDelay = `${Math.random() * 0.6}s`;
      c.style.setProperty('--spin', `${(Math.random() - 0.5) * 1440}deg`);
      if (i % 3 === 0) c.style.borderRadius = '50%';
      box.appendChild(c);
      setTimeout(() => c.remove(), 5200);
    }
  }

  function snow() {
    const canvas = $('#snow');
    const ctx = canvas.getContext('2d');
    let w, h, flakes;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(140, (w * h) / 6000));
      flakes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() * 2.6, s: 0.3 + Math.random() * 1, d: Math.random() * Math.PI * 2 }));
    };
    resize();
    window.addEventListener('resize', resize);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    (function frame() {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (const f of flakes) {
        f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.4;
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
      requestAnimationFrame(frame);
    })();
  }

  function supportsWebGL() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
  }

  function useFlatScene() {
    use3d = false;
    scene3d = null;
    $('#room').hidden = true;
    $('#flatScene').hidden = false;
    $('#snow').hidden = false;
    document.body.classList.remove('indoor');
    snow();
    renderPresents();
  }

  function initScene() {
    if (!supportsWebGL() || /[?&]flat\b/.test(location.search)) { useFlatScene(); return; }
    use3d = true;
    $('#room').hidden = false;
    $('#flatScene').hidden = true;
    $('#snow').hidden = true;
    document.body.classList.add('indoor');
    import('./scene3d.js')
      .then((m) => m.create($('#room'), { onPick: on3DPick }))
      .then((s) => {
        scene3d = s;
        if (/[?&]debug\b/.test(location.search)) window.__scene3d = s;
        $('#room').classList.add('ready');
        renderPresents();
      })
      .catch((err) => { console.warn('3D room unavailable, using the flat tree:', err); useFlatScene(); });
  }

  decorateTree();
  initScene();
  renderAdmin();
  renderPanel();
  connect();
})();
