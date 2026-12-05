'use strict';

// End-to-end check over real WebSockets: a mock draft, privacy rules,
// organizer powers, reset, then a full "real" draft and a server restart.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');
const { start, names, ADMIN_SECRET } = require('../server');
const { buildPeople, makeRules } = require('../lib/draw');

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'santa-')), 'state.json');

class Client {
  constructor(port) { this.port = port; this.seq = 0; this.pending = new Map(); this.state = null; }
  open() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(`ws://127.0.0.1:${this.port}/ws`);
      this.ws.on('message', (d) => {
        const m = JSON.parse(d);
        if (m.type === 'state') this.state = m.state;
        if (m.reqId && this.pending.has(m.reqId)) { this.pending.get(m.reqId)(m); this.pending.delete(m.reqId); }
      });
      this.ws.on('open', async () => { await this.req({ type: 'hello' }); resolve(this); });
      this.ws.on('error', reject);
    });
  }
  req(msg) {
    const reqId = ++this.seq;
    return new Promise((r) => { this.pending.set(reqId, r); this.ws.send(JSON.stringify({ ...msg, reqId })); });
  }
  close() { this.ws.close(); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let NAMES = [];
async function draftEveryone(clients, devices) {
  NAMES = names();
  for (const [i, giver] of NAMES.entries()) {
    const c = clients[i % clients.length];
    if (c.state.drawn.includes(giver)) continue;
    const present = c.state.presents[0].id;
    const r = await c.req({ type: 'open', giver, present, device: devices[i % devices.length] });
    assert.strictEqual(r.type, 'result', `open for ${giver}: ${r.message}`);
    await sleep(5);
  }
  const { rows, households } = await clients[0].req({ type: 'adminList', secret: ADMIN_SECRET });
  const rules = makeRules(buildPeople(households));
  assert.strictEqual(new Set(rows.map((x) => x.recipient)).size, NAMES.length, 'everyone gets exactly one');
  for (const { giver, recipient } of rows) assert.ok(rules.canGive(giver, recipient), `${giver} -> ${recipient}`);
}

(async () => {
  let srv = await start({ port: 0, host: '127.0.0.1', file });
  NAMES = names();
  const phoneA = await new Client(srv.port).open();
  const phoneB = await new Client(srv.port).open();
  const devA = 'device-aaaa-1111';
  const devB = 'device-bbbb-2222';

  assert.strictEqual(phoneA.state.presents.length, NAMES.length, 'one present per person');
  assert.strictEqual(phoneA.state.drawn.length, 0);
  assert.ok(!JSON.stringify(phoneA.state).includes('recipient'), 'public state never leaks results');

  // Joe opens a present on phone A.
  const p0 = phoneA.state.presents[0].id;
  const r1 = await phoneA.req({ type: 'open', giver: 'Joe', present: p0, device: devA });
  assert.strictEqual(r1.type, 'result');
  assert.ok(!['Joe', 'Jen'].includes(r1.recipient), 'not self or partner');
  await sleep(20);
  assert.strictEqual(phoneB.state.presents.length, NAMES.length - 1, 'present disappears for everyone');
  assert.ok(!phoneB.state.presents.some((p) => p.id === p0));
  assert.deepStrictEqual(phoneB.state.drawn, ['Joe']);

  // Same present / same person can't be used twice.
  let r = await phoneB.req({ type: 'open', giver: 'Jen', present: p0, device: devB });
  assert.strictEqual(r.type, 'error');
  r = await phoneB.req({ type: 'open', giver: 'Joe', present: phoneB.state.presents[0].id, device: devB });
  assert.strictEqual(r.type, 'error');

  // Privacy: only phone A sees Joe's result; organizer sees it anywhere.
  r = await phoneA.req({ type: 'reveal', giver: 'Joe', device: devA });
  assert.strictEqual(r.recipient, r1.recipient);
  r = await phoneB.req({ type: 'reveal', giver: 'Joe', device: devB });
  assert.strictEqual(r.recipient, null);
  assert.strictEqual(r.elsewhere, true);
  r = await phoneB.req({ type: 'reveal', giver: 'Joe', device: devB, secret: 'wrong' });
  assert.strictEqual(r.recipient, null);
  r = await phoneB.req({ type: 'reveal', giver: 'Joe', device: devB, secret: ADMIN_SECRET.toUpperCase() });
  assert.strictEqual(r.recipient, r1.recipient, 'organizer can view (password not case-sensitive)');

  // Organizer opens a present on behalf of Taylor from phone B.
  r = await phoneB.req({ type: 'open', giver: 'Taylor', present: phoneB.state.presents[0].id, device: devB, secret: ADMIN_SECRET });
  assert.strictEqual(r.type, 'result');

  // Admin list requires the password.
  r = await phoneA.req({ type: 'adminList', secret: 'nope' });
  assert.strictEqual(r.type, 'error');
  r = await phoneA.req({ type: 'adminList', secret: ADMIN_SECRET });
  assert.strictEqual(r.rows.find((x) => x.giver === 'Taylor').byAdmin, true);
  assert.strictEqual(r.rows.find((x) => x.giver === 'Joe').recipient, r1.recipient);

  // Undo one draw: Taylor can pick again, a present returns.
  r = await phoneA.req({ type: 'adminUndo', giver: 'Taylor', secret: ADMIN_SECRET });
  assert.strictEqual(r.type, 'ok');
  await sleep(20);
  assert.deepStrictEqual(phoneA.state.drawn, ['Joe']);
  assert.strictEqual(phoneA.state.presents.length, NAMES.length - 1);

  // Mock draft: everyone picks, then the organizer resets.
  await draftEveryone([phoneA, phoneB], [devA]);
  r = await phoneA.req({ type: 'adminResetAll', secret: ADMIN_SECRET });
  assert.strictEqual(r.type, 'ok');
  r = await phoneA.req({ type: 'adminResetAll', secret: 'bad' });
  assert.strictEqual(r.type, 'error');
  await sleep(20);
  const roundBefore = phoneA.state.round;
  assert.strictEqual(phoneB.state.drawn.length, 0, 'reset clears everyone');
  assert.strictEqual(phoneB.state.presents.length, NAMES.length, 'fresh presents');
  r = await phoneA.req({ type: 'reveal', giver: 'Joe', device: devA });
  assert.strictEqual(r.drawn, false, 'old result gone after reset');

  // The real draft, many times over (reset between) to shake out problems.
  for (let round = 0; round < 25; round++) {
    await draftEveryone([phoneA, phoneB], [devA, devB]);
    assert.strictEqual(phoneA.state.presents.length, 0);
    if (round < 24) { await phoneA.req({ type: 'adminResetAll', secret: ADMIN_SECRET }); await sleep(5); }
  }
  // ---- Editing participants ----
  const admin = (m) => phoneA.req({ ...m, secret: ADMIN_SECRET });
  r = await phoneA.req({ type: 'adminRemovePerson', name: 'Jen', secret: 'bad' });
  assert.strictEqual(r.type, 'error');
  r = await admin({ type: 'adminRemovePerson', name: 'Jen' });
  assert.strictEqual(r.type, 'ok');
  await sleep(20);
  assert.ok(!phoneB.state.names.includes('Jen'));
  assert.strictEqual(phoneB.state.names.length, 8);
  assert.strictEqual(phoneB.state.drawn.length, 0, 'changing the list resets draws');
  assert.strictEqual(phoneB.state.presents.length, 8, 'one present per remaining person');
  r = await admin({ type: 'adminList' });
  assert.deepStrictEqual(r.households[0], ['Joe'], 'Joe is now single');
  r = await admin({ type: 'adminAddPerson', name: '  joe ' });
  assert.strictEqual(r.type, 'error', 'duplicate names rejected (case-insensitive)');
  r = await admin({ type: 'adminAddPerson', name: '' });
  assert.strictEqual(r.type, 'error');
  r = await admin({ type: 'adminAddPerson', name: 'Grandma Rose', partnerOf: 'Nobody' });
  assert.strictEqual(r.type, 'error');
  r = await admin({ type: 'adminAddPerson', name: 'Grandma  Rose', partnerOf: 'Taylor' });
  assert.strictEqual(r.type, 'ok');
  r = await admin({ type: 'adminList' });
  assert.ok(r.households.some((h) => h.includes('Taylor') && h.includes('Grandma Rose')), 'added as Taylor\'s partner');
  await sleep(20);
  for (let round = 0; round < 10; round++) {
    await draftEveryone([phoneA, phoneB], [devA, devB]);
    await admin({ type: 'adminResetAll' }); await sleep(5);
  }
  // A list where a fair draw is impossible is refused and nothing changes.
  for (const n of ['Joe', 'Parker', 'Abby', 'Randy', 'Sylvia']) {
    r = await admin({ type: 'adminRemovePerson', name: n });
    assert.strictEqual(r.type, 'ok', `remove ${n}: ${r.message}`);
  }
  // Left: Taylor & Grandma Rose, Tina & Jim — still drawable (couples swap).
  await draftEveryone([phoneA, phoneB], [devA, devB]);
  await admin({ type: 'adminResetAll' }); await sleep(5);
  // Removing Tina would leave Taylor & Rose with only Jim to give to.
  r = await admin({ type: 'adminRemovePerson', name: 'Tina' });
  assert.strictEqual(r.type, 'error');
  assert.match(r.message, /impossible/);
  // Adding a third person to Tina & Jim's household: 3 givers, only 2 outsiders.
  r = await admin({ type: 'adminAddPerson', name: 'Ann', partnerOf: 'Jim' });
  assert.strictEqual(r.type, 'error');
  r = await admin({ type: 'adminList' });
  assert.strictEqual(r.rows.length, 4, 'refused changes leave the list untouched');
  await draftEveryone([phoneA, phoneB], [devA, devB]);
  const final = (await phoneA.req({ type: 'adminList', secret: ADMIN_SECRET })).rows;

  // Restart: draws survive.
  phoneA.close(); phoneB.close();
  await srv.close();
  srv = await start({ port: 0, host: '127.0.0.1', file });
  const phoneC = await new Client(srv.port).open();
  assert.strictEqual(phoneC.state.drawn.length, NAMES.length);
  assert.notStrictEqual(phoneC.state.round, roundBefore);
  const after = (await phoneC.req({ type: 'adminList', secret: ADMIN_SECRET })).rows;
  assert.deepStrictEqual(after, final, 'draws persist across restart');
  phoneC.close();
  await srv.close();
  console.log('Smoke test passed ✓  (mock draft, privacy, organizer tools, reset, 25 full drafts, add/remove people, restart)');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
