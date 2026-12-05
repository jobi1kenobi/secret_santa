'use strict';

// Stress-tests the draw rules with the real household list.
//  1. Exhaustive: walks EVERY reachable situation (any order of people,
//     any name they could be given) and checks no one is ever stuck.
//  2. Random: 200,000 simulated full draws in random order, checking rules.
//  3. Comparison: how often a naive "random allowed name" draw gets stuck.
//  4. Fairness: how evenly each person's possible recipients come up.

const assert = require('assert');
const { buildPeople, makeRules, safeChoices, pickRecipient, remaining } = require('../lib/draw');

const people = buildPeople();
const rules = makeRules(people);
const { names, canGive } = rules;
const N = names.length;
const quick = process.argv.includes('--quick');

function checkComplete(draws) {
  assert.strictEqual(Object.keys(draws).length, N);
  assert.strictEqual(new Set(Object.values(draws)).size, N, 'everyone receives exactly one gift');
  for (const [g, r] of Object.entries(draws)) assert.ok(canGive(g, r), `${g} -> ${r} breaks a rule`);
}

// 1. Exhaustive search over reachable partial draws.
let states = 0;
let completes = 0;
const seen = new Set();
function explore(draws) {
  const key = names.map((n) => draws[n] || '-').join(',');
  if (seen.has(key)) return;
  seen.add(key);
  states++;
  const { givers } = remaining(names, draws);
  if (!givers.length) { checkComplete(draws); completes++; return; }
  for (const g of givers) {
    const choices = safeChoices(rules, draws, g);
    assert.ok(choices.length > 0, `STUCK: ${g} has no valid name in ${key}`);
    for (const r of choices) explore({ ...draws, [g]: r });
  }
}
console.log(`People: ${names.join(', ')}`);
if (!quick) {
  let t = Date.now();
  explore({});
  console.log(`Exhaustive: ${states.toLocaleString()} reachable situations, ${completes.toLocaleString()} distinct final pairings — nobody ever stuck (${Date.now() - t} ms)`);
}

// 2. Random full draws in random order.
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const RUNS = quick ? 5000 : 200000;
const tally = Object.fromEntries(names.map((g) => [g, Object.fromEntries(names.map((r) => [r, 0]))]));
let reciprocal = 0;
for (let i = 0; i < RUNS; i++) {
  const draws = {};
  for (const g of shuffle(names)) draws[g] = pickRecipient(rules, draws, g);
  checkComplete(draws);
  for (const [g, r] of Object.entries(draws)) tally[g][r]++;
  if (Object.entries(draws).some(([g, r]) => draws[r] === g)) reciprocal++;
}
console.log(`Random: ${RUNS.toLocaleString()} full draws in random order — all valid, nobody stuck`);
console.log(`  (${(100 * reciprocal / RUNS).toFixed(1)}% of draws include a pair who have each other — allowed)`);

// 3. What a naive draw would do: pick any allowed name still in the hat.
let naiveStuck = 0;
for (let i = 0; i < RUNS; i++) {
  const draws = {};
  for (const g of shuffle(names)) {
    const opts = remaining(names, draws).recipients.filter((r) => canGive(g, r));
    if (!opts.length) { naiveStuck++; break; }
    draws[g] = opts[Math.floor(Math.random() * opts.length)];
  }
}
console.log(`Naive draw (for comparison): stuck in ${(100 * naiveStuck / RUNS).toFixed(2)}% of runs — this is what the app prevents`);

// 4. Fairness table.
console.log('\nHow often each giver (row) got each recipient (column), %:');
const pad = (s, n) => String(s).padStart(n);
console.log(pad('', 8) + names.map((n) => pad(n.slice(0, 6), 7)).join(''));
for (const g of names) {
  console.log(pad(g, 8) + names.map((r) => pad(canGive(g, r) ? (100 * tally[g][r] / RUNS).toFixed(1) : '—', 7)).join(''));
}
for (const g of names) {
  for (const r of names) if (!canGive(g, r)) assert.strictEqual(tally[g][r], 0);
}
console.log('\nAll permutation checks passed ✓');
