import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { captureSave, compareStories } from '../src/compare.js';

const fixture = (version) =>
  readFileSync(new URL('../examples/delayed-' + version + '.ink', import.meta.url), 'utf8');
const before = fixture('before'),
  after = fixture('after');
const run = (options = {}, save) => compareStories({ before, after, save, options });

test('one additional click reveals an error hidden from a new checkpoint at the same menu', () => {
  const immediate = run();
  assert.equal(immediate.status, 'match');
  assert.equal(immediate.summary.checked, 4);
  const extended = run({ maxDepth: 0, follow: 1 });
  assert.equal(extended.status, 'diverged');
  assert.deepEqual(extended.summary, {
    checked: 4,
    matched: 2,
    diverged: 2,
    review: 0,
    menus: 3,
    truncated: false,
  });
  assert.equal(extended.scope.follow, 1);
  const [a, b] = extended.checks.slice(2);
  assert.deepEqual(a.afterLoad, ['#id:train']);
  assert.deepEqual(a.route, []);
  assert.equal(a.choice, 'Board');
  assert.equal(a.fresh.text, 'You board the train.');
  assert.equal(a.restored.text, 'You board the ferry.');
  assert.deepEqual(b.afterLoad, ['#id:ferry']);
  assert.equal(b.restored.text, 'You board the train.');
  const saved = run({ follow: 1 }, captureSave({ before }));
  assert.deepEqual(saved.checks, extended.checks);
});
test('a divergence stops that continuation, an independent checkpoint can still match', () => {
  const one = run({ watch: ['rail'], follow: 5, maxDepth: 0 });
  assert.equal(one.summary.diverged, 2);
  assert.equal(one.summary.checked, 2);
  const deeper = run({ follow: 1, maxDepth: 1 });
  assert.equal(deeper.summary.checked, 6);
  assert.equal(deeper.checks[4].status, 'match');
  assert.deepEqual(deeper.checks[4].route, ['#id:train']);
  assert.equal(deeper.checks[4].afterLoad, undefined);
});
test('limits apply across continuations and reject fractional or overlong lookaheads', () => {
  for (const follow of [NaN, 0.5, -1, 7, '2']) assert.throws(() => run({ follow }), /follow/);
  const small = run({ route: [], maxChecks: 2, follow: 1 });
  assert.equal(small.status, 'review');
  assert.equal(small.summary.truncated, true);
  const exact = run({ route: [], maxChecks: 4, follow: 6 });
  assert.equal(exact.summary.truncated, false);
  assert.equal(exact.summary.diverged, 2);
});
test('untagged paths after the save retain the exact selectors through multiple further actions', () => {
  const insert = (s) =>
    s
      .replace(/ #id:\w+/g, '')
      .replace('Ticket accepted.', '* [Show your ticket] -> gate\n=== gate ===\nTicket accepted.');
  const old = insert(before),
    changed = insert(after);
  const r = compareStories({
    before: old,
    after: changed,
    save: captureSave({ before: old }),
    options: { follow: 2 },
  });
  assert.equal(r.summary.diverged, 2);
  assert.deepEqual(r.checks[4].afterLoad, ['Take the train', 'Show your ticket']);
});
test('watch mode requests review when a follow-up exists only in a fresh run', () => {
  const old =
    'VAR open = false\nVAR seen = 0\n-> start\n=== start ===\n~ open = true\n* [Go] -> next\n=== next ===\n{open: -> END}\n* [Continue] -> END';
  const r = compareStories({
    before: old,
    after: old.replace('~ open = true', '~ open = false'),
    options: { follow: 1, watch: ['seen'], route: [] },
  });
  assert.equal(r.status, 'review');
  assert.equal(r.checks[1].choice, 'Continue');
  assert.deepEqual(r.checks[1].afterLoad, ['Go']);
});
test('ambiguity on a later menu cannot turn into a match', () => {
  const story = '* [Start] -> mid\n=== mid ===\n* [Go] -> END\n* [Go] -> END';
  const r = compareStories({ before: story, after: story, options: { follow: 2, route: [] } });
  assert.equal(r.summary.review, 2);
  assert.deepEqual(r.checks[1].afterLoad, ['Start']);
  assert.equal(r.status, 'review');
});
test('a newly added action can reuse the old label of a tagged choice without hiding the notice', () => {
  const a = '* [Train #id:a]\n    Go.\n    -> END';
  const b = a.replace('Train', 'Express') + '\n* [Train #id:b]\n    Other.\n    -> END';
  const r = compareStories({ before: a, after: b });
  assert.equal(r.status, 'match');
  assert.match(r.notices.join(' '), /Train/);
});

const buy = '* [Buy #id:buy]\n    ~ destination = 1\n    -> END\n';
const leave = '* [Leave #id:leave]\n    ~ destination = 2\n    -> END\n';
const prefix =
  'VAR vip = false\nVAR destination = 0\n* [Regular] -> shop\n* [VIP]\n    ~ vip = true\n    -> shop\n=== shop ===\n';
const shop = prefix + buy + leave;
const vip = captureSave({ before: shop, route: ['VIP'] });
const checkShop = (newer, watch) =>
  compareStories({ before: shop, after: newer, save: vip, options: { route: ['Regular'], watch } });
test('adding a global with equal values never promotes pre-existing differences into regressions', () => {
  const r = checkShop('VAR bonus = 0\n' + shop, ['vip', 'bonus']);
  assert.equal(r.status, 'review');
  assert.deepEqual(r.checks[0].preexisting, ['vip']);
  assert.match(r.checks[0].reason, /already differs/);
});
test('a new difference remains visible alongside a pre-existing one', () => {
  const r = checkShop(prefix + leave + buy, ['destination', 'vip']);
  assert.equal(r.status, 'diverged');
  assert.equal(r.summary.diverged, 2);
  assert.deepEqual(r.checks[0].preexisting, ['vip']);
  assert.deepEqual(r.checks[0].differences, ['destination', 'vip']);
});
