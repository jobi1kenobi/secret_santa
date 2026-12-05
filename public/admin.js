'use strict';

(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* ignore */ } },
  };
  let secret = store.get('ss_admin');
  let ws;
  let seq = 0;
  const pending = new Map();

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws`);
    ws.onopen = () => (secret ? load() : renderLogin());
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.reqId && pending.has(m.reqId)) {
        const p = pending.get(m.reqId);
        pending.delete(m.reqId);
        m.type === 'error' ? p.reject(new Error(m.message)) : p.resolve(m);
      } else if (m.type === 'state' && secret) load(); // someone drew: refresh
    };
    ws.onclose = () => setTimeout(connect, 1500);
  }
  const request = (msg) => new Promise((resolve, reject) => {
    if (!ws || ws.readyState !== 1) return reject(new Error('Reconnecting…'));
    const reqId = ++seq;
    pending.set(reqId, { resolve, reject });
    ws.send(JSON.stringify({ ...msg, reqId, secret }));
  });

  function toast(text, err) {
    const t = document.createElement('div');
    t.className = `toast${err ? ' err' : ''}`;
    t.textContent = text;
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  function renderLogin(msg) {
    $('#panel').innerHTML = `
      <h2>Organizer login</h2>
      <p class="muted">${msg ? esc(msg) : 'Enter the organizer password.'}</p>
      <form id="login"><input type="password" id="pw" autocomplete="current-password" placeholder="Password" autofocus>
      <div class="center"><button class="big-btn green">Unlock 🔑</button></div></form>`;
    $('#login').addEventListener('submit', (e) => {
      e.preventDefault();
      secret = $('#pw').value;
      load();
    });
  }

  async function load() {
    try {
      const { rows } = await request({ type: 'adminList' });
      store.set('ss_admin', secret);
      render(rows);
    } catch (e) {
      secret = null;
      store.set('ss_admin', null);
      renderLogin(e.message);
    }
  }

  function render(rows) {
    const done = rows.filter((r) => r.recipient).length;
    $('#panel').innerHTML = `
      <h2>Who has whom</h2>
      <p class="center"><span class="progress">${done} of ${rows.length} have picked</span></p>
      <table>
        <thead><tr><th>Giver</th><th></th><th>Gives to</th><th></th></tr></thead>
        <tbody>${rows.map((r) => `
          <tr>
            <td><strong>${esc(r.giver)}</strong></td>
            <td class="arrow">→</td>
            <td>${r.recipient ? `${esc(r.recipient)}${r.byAdmin ? '<span class="tag">picked by organizer</span>' : ''}` : '<span class="waiting">not yet</span>'}</td>
            <td>${r.recipient ? `<button class="undo" data-giver="${esc(r.giver)}">Undo</button>` : ''}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      <p class="muted">To pick for someone: go back to the tree (🎄), tap their name and open a present. Organizer mode can also show anyone's result.</p>
      <div class="row-actions">
        <button class="big-btn danger" id="resetAll">Reset ALL draws</button>
        <a href="/">← Back to the tree</a>
      </div>
      <p class="center"><button class="switch" id="logout">Log out of organizer mode</button></p>`;
    $('#panel').querySelectorAll('.undo').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm(`Undo ${b.dataset.giver}'s draw? They'll pick again, and their name goes back under the tree.`)) return;
      try { await request({ type: 'adminUndo', giver: b.dataset.giver }); toast(`${b.dataset.giver} can pick again`); } catch (e) { toast(e.message, true); }
    }));
    $('#resetAll').addEventListener('click', async () => {
      if (!confirm('Reset ALL draws? Every name is cleared and everyone must pick again.')) return;
      try { await request({ type: 'adminResetAll' }); toast('All draws reset — fresh presents under the tree 🎁'); } catch (e) { toast(e.message, true); }
    });
    $('#logout').addEventListener('click', () => { secret = null; store.set('ss_admin', null); renderLogin(); });
  }

  connect();
})();
