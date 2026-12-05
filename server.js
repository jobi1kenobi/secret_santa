'use strict';

const crypto = require('crypto');
const compression = require('compression');
const express = require('express');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');
const { HOUSEHOLDS, buildPeople, makeRules, hasPerfectMatching, pickRecipient } = require('./lib/draw');

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

// The participant list lives in the saved state so the organizer can edit it.
// RULES/NAMES are rebuilt from it whenever it changes.
let RULES;
let NAMES;
function setHouseholds(households) {
  RULES = makeRules(buildPeople(households));
  NAMES = RULES.names;
}
const MAX_NAME = 24;
const BUDGET = process.env.BUDGET || '$50';
const YEAR = process.env.YEAR || String(new Date().getFullYear());
const ADMIN_SECRET = process.env.ADMIN_SECRET || 'mistletoe';

const WRAPS = ['candy', 'dots', 'plaid', 'stars', 'zigzag', 'snow', 'solid', 'trees', 'checks'];
const PAPER = ['#c62828', '#2e7d32', '#1565c0', '#6a1b9a', '#ad1457', '#00838f', '#ef6c00', '#f9a825', '#e0e0e0'];
const RIBBONS = ['#ffd54f', '#ffffff', '#e53935', '#43a047', '#90caf9', '#f48fb1', '#b0bec5'];
const SIZES = ['s', 'm', 'l', 'xl'];

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let state;
let stateFile;

const pick = (arr) => arr[crypto.randomInt(arr.length)];
const rng = () => crypto.randomInt(1 << 30) / (1 << 30);

function makePresents() {
  return NAMES.map((_, i) => {
    const paper = pick(PAPER);
    let ribbon = pick(RIBBONS);
    while (ribbon === paper) ribbon = pick(RIBBONS);
    return {
      id: `${i}-${crypto.randomBytes(3).toString('hex')}`,
      wrap: pick(WRAPS),
      paper,
      ribbon,
      size: pick(SIZES),
      bow: crypto.randomInt(3),
    };
  });
}

function freshState(households) {
  setHouseholds(households);
  return {
    households,
    round: crypto.randomBytes(6).toString('hex'),
    presents: makePresents(), // unopened presents under the tree
    draws: {},                // giver -> { recipient, device, at }
  };
}

function loadState() {
  let fallback = HOUSEHOLDS;
  try {
    const s = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    // Files saved before the list was editable have no households: use the default list.
    if (s && !Array.isArray(s.households)) s.households = HOUSEHOLDS;
    const okList = s && s.households.every((h) => Array.isArray(h) && h.length && h.every((n) => typeof n === 'string'));
    if (okList) { setHouseholds(s.households); fallback = s.households; }
    const valid = okList && s.draws && Array.isArray(s.presents) &&
      Object.entries(s.draws).every(([g, d]) => NAMES.includes(g) && RULES.canGive(g, d.recipient));
    if (valid) return s;
    fs.renameSync(stateFile, `${stateFile}.bad-${Date.now()}`);
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('Could not read state, starting fresh:', e.message);
  }
  return freshState(fallback);
}

function saveState() {
  const tmp = `${stateFile}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, stateFile);
}

const drawMap = () => Object.fromEntries(Object.entries(state.draws).map(([g, d]) => [g, d.recipient]));

function publicView() {
  return {
    names: NAMES,
    drawn: NAMES.filter((n) => state.draws[n]),
    presents: state.presents,
    round: state.round,
    budget: BUDGET,
    year: YEAR,
  };
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

const isAdmin = (secret) => typeof secret === 'string' && secret.trim().toLowerCase() === ADMIN_SECRET.toLowerCase();
const fail = (message) => { throw Object.assign(new Error(message), { user: true }); };

function requireName(name) {
  if (!NAMES.includes(name)) fail('Unknown person.');
}

function openPresent({ giver, present, device, secret }) {
  requireName(giver);
  if (typeof device !== 'string' || device.length < 8) fail('Missing device id.');
  if (state.draws[giver]) fail(`${giver} has already opened a present.`);
  const idx = state.presents.findIndex((p) => p.id === present);
  if (idx < 0) fail('That present was just taken — pick another!');
  const recipient = pickRecipient(RULES, drawMap(), giver, rng);
  state.presents.splice(idx, 1);
  state.draws[giver] = { recipient, device, at: new Date().toISOString(), byAdmin: isAdmin(secret) };
  saveState();
  return { giver, recipient, present };
}

function reveal({ giver, device, secret }) {
  requireName(giver);
  const d = state.draws[giver];
  if (!d) return { giver, recipient: null, drawn: false };
  if (d.device === device || isAdmin(secret)) return { giver, recipient: d.recipient, drawn: true };
  return { giver, recipient: null, drawn: true, elsewhere: true };
}

function adminList({ secret }) {
  if (!isAdmin(secret)) fail('Wrong admin password.');
  return {
    households: state.households,
    rows: NAMES.map((n) => ({
      giver: n,
      recipient: state.draws[n] ? state.draws[n].recipient : null,
      at: state.draws[n] ? state.draws[n].at : null,
      byAdmin: state.draws[n] ? !!state.draws[n].byAdmin : false,
    })),
  };
}

function adminResetAll({ secret }) {
  if (!isAdmin(secret)) fail('Wrong admin password.');
  state = freshState(state.households);
  saveState();
}

// Changing the participant list always clears every draw (the organizer is warned first).
function changeHouseholds(households) {
  const rules = makeRules(buildPeople(households));
  if (!hasPerfectMatching(rules.names, rules.names, rules.canGive)) {
    fail(rules.names.length < 2
      ? 'You need at least 2 people for a gift exchange.'
      : 'That list makes a fair draw impossible — someone would have no one to give to. (Each household needs enough people outside it.)');
  }
  state = freshState(households);
  saveState();
}

function cleanName(raw) {
  const name = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!name) fail('Enter a name.');
  if (name.length > MAX_NAME) fail(`Keep names under ${MAX_NAME} characters.`);
  if (NAMES.some((n) => n.toLowerCase() === name.toLowerCase())) fail(`${name} is already in the exchange.`);
  return name;
}

function adminAddPerson({ secret, name, partnerOf }) {
  if (!isAdmin(secret)) fail('Wrong admin password.');
  const clean = cleanName(name);
  let households = state.households.map((h) => h.slice());
  if (partnerOf) {
    const h = households.find((x) => x.includes(partnerOf));
    if (!h) fail('Unknown partner.');
    h.push(clean);
  } else {
    households.push([clean]);
  }
  changeHouseholds(households);
}

function adminRemovePerson({ secret, name }) {
  if (!isAdmin(secret)) fail('Wrong admin password.');
  requireName(name);
  const households = state.households.map((h) => h.filter((n) => n !== name)).filter((h) => h.length);
  changeHouseholds(households);
}

// Undoing one draw can never strand anyone: the old full matching plus the
// freed giver -> freed recipient pair is still a valid completion.
function adminUndo({ secret, giver }) {
  if (!isAdmin(secret)) fail('Wrong admin password.');
  requireName(giver);
  if (!state.draws[giver]) fail(`${giver} hasn't drawn yet.`);
  delete state.draws[giver];
  state.presents.push(makePresents()[0]);
  saveState();
}

// ---------------------------------------------------------------------------
// WebSocket plumbing
// ---------------------------------------------------------------------------

let wss;

function sendTo(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
}

function broadcast() {
  const msg = { type: 'state', state: publicView() };
  for (const ws of wss.clients) sendTo(ws, msg);
}

function handleMessage(ws, raw) {
  let msg;
  try { msg = JSON.parse(raw); } catch { return; }
  if (!msg || typeof msg !== 'object') return;
  const reply = (type, data) => sendTo(ws, { type, reqId: msg.reqId, ...data });
  try {
    switch (msg.type) {
      case 'hello': return reply('state', { state: publicView() });
      case 'open': {
        const r = openPresent(msg);
        reply('result', r);
        broadcast();
        return;
      }
      case 'reveal': return reply('result', reveal(msg));
      case 'adminCheck': return reply('adminOk', { ok: isAdmin(msg.secret) });
      case 'adminList': return reply('adminList', adminList(msg));
      case 'adminResetAll': adminResetAll(msg); reply('ok', {}); broadcast(); return;
      case 'adminUndo': adminUndo(msg); reply('ok', {}); broadcast(); return;
      case 'adminAddPerson': adminAddPerson(msg); reply('ok', {}); broadcast(); return;
      case 'adminRemovePerson': adminRemovePerson(msg); reply('ok', {}); broadcast(); return;
      default: return;
    }
  } catch (e) {
    if (!e.user) console.error(e);
    reply('error', { message: e.user ? e.message : 'Something went wrong — try again.' });
  }
}

function lanUrls(port) {
  const urls = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) urls.push(`http://${i.address}:${port}`);
  }
  return urls;
}

function start({ port = 3000, host = '0.0.0.0', file } = {}) {
  stateFile = file || process.env.STATE_FILE || path.join(__dirname, 'state.json');
  state = loadState();
  saveState();

  const app = express();
  app.use(compression());
  app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
  // three.js for the 3D living room (ES modules, loaded via the page's import map).
  const vendor = { maxAge: '7d' };
  app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three/build'), vendor));
  app.use('/vendor/three-addons', express.static(path.join(__dirname, 'node_modules/three/examples/jsm'), vendor));
  app.get('/healthz', (req, res) => res.json({ ok: true, drawn: Object.keys(state.draws).length }));

  const server = http.createServer(app);
  wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('message', (data) => handleMessage(ws, data.toString()));
    ws.on('error', () => {});
  });
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, 25000);
  wss.on('close', () => clearInterval(heartbeat));

  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const actual = server.address().port;
      resolve({
        port: actual,
        close: () => new Promise((r) => {
          for (const ws of wss.clients) ws.terminate();
          wss.close();
          server.close(() => r());
        }),
      });
    });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  start({ port }).then(({ port: p }) => {
    console.log(`🎄 Secret Santa running on port ${p}`);
    for (const u of lanUrls(p)) console.log(`   ${u}`);
  });
}

module.exports = { start, names: () => NAMES.slice(), ADMIN_SECRET };
