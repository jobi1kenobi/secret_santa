'use strict';

// Pure draw logic, no I/O. Everyone is both a giver and a recipient.
// A giver may not draw themselves or anyone in their own household (partner).
//
// Nobody can get stuck: before handing out a name, we check that the people
// still waiting to draw can all be matched to the names still left (a perfect
// bipartite matching). A name is only handed out if such a matching still
// exists afterwards, so the last person always has a valid name waiting.

const HOUSEHOLDS = [
  ['Joe', 'Jen'],
  ['Parker', 'Abby'],
  ['Taylor'],
  ['Randy', 'Sylvia'],
  ['Tina', 'Jim'],
];

function buildPeople(households = HOUSEHOLDS) {
  const people = [];
  households.forEach((h, i) => h.forEach((name) => people.push({ name, household: i })));
  return people;
}

function makeRules(people) {
  const household = new Map(people.map((p) => [p.name, p.household]));
  const names = people.map((p) => p.name);
  const canGive = (giver, recipient) =>
    giver !== recipient && household.get(giver) !== household.get(recipient);
  return { names, household, canGive };
}

// Kuhn's augmenting-path algorithm: can every giver get a distinct recipient?
function hasPerfectMatching(givers, recipients, canGive) {
  if (givers.length !== recipients.length) return false;
  const matchOf = new Map(); // recipient -> giver
  const tryAssign = (g, seen) => {
    for (const r of recipients) {
      if (!canGive(g, r) || seen.has(r)) continue;
      seen.add(r);
      if (!matchOf.has(r) || tryAssign(matchOf.get(r), seen)) {
        matchOf.set(r, g);
        return true;
      }
    }
    return false;
  };
  return givers.every((g) => tryAssign(g, new Set()));
}

// draws: { giverName: recipientName, ... }
function remaining(names, draws) {
  const taken = new Set(Object.values(draws));
  return {
    givers: names.filter((n) => !(n in draws)),
    recipients: names.filter((n) => !taken.has(n)),
  };
}

// Every recipient the giver could receive without stranding anyone later.
function safeChoices(rules, draws, giver) {
  const { givers, recipients } = remaining(rules.names, draws);
  if (!givers.includes(giver)) return [];
  const others = givers.filter((g) => g !== giver);
  return recipients.filter(
    (r) => rules.canGive(giver, r) &&
      hasPerfectMatching(others, recipients.filter((x) => x !== r), rules.canGive),
  );
}

function pickRecipient(rules, draws, giver, rng = Math.random) {
  const choices = safeChoices(rules, draws, giver);
  if (!choices.length) throw new Error(`No valid name left for ${giver}`);
  return choices[Math.floor(rng() * choices.length)];
}

module.exports = { HOUSEHOLDS, buildPeople, makeRules, hasPerfectMatching, remaining, safeChoices, pickRecipient };
