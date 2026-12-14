import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Compiler } from 'inkjs/full';
import { captureSave, compareStories } from '../src/compare.js';
import { advance } from '../src/ink.js';

const example = (name) => readFileSync(new URL('../examples/' + name + '.ink', import.meta.url), 'utf8');
const before = example('before'),
  after = example('after'),
  fixed = example('fixed');
const watch = ['destination'];
const check = (a, b, options = { watch }, save) =>
  compareStories({ before: a, after: b, options, save });
const compile = (s) => new Compiler(s).Compile().ToJson();
const menu = (root) =>
  'VAR destination = "undecided"\n-> hub\n=== hub ===\nChoose a trip.\n* [Continue #id:continue] -> station\n* [Stop] -> END\n' +
  root.slice(root.indexOf('=== station'));
const named = (label, id) =>
  '* [' + label + ' #id:' + id + ']\n    ~ destination = "' + id + '"\n    Out.\n    -> END\n';

test('a reordered choice changes destination after a raw reload, despite the matching visible action', () => {
  const r = check(before, after);
  assert.deepEqual(r.summary, {
    checked: 2,
    matched: 0,
    diverged: 2,
    review: 0,
    menus: 1,
    truncated: false,
  });
  assert.equal(r.status, 'diverged');
  const [train, ferry] = r.checks;
  assert.equal(train.choice, 'Take the train');
  assert.equal(train.fresh.label, train.restored.label);
  assert.equal(train.fresh.values.destination, 'train');
  assert.equal(train.restored.values.destination, 'ferry');
  assert.equal(ferry.restored.values.destination, 'train');
  assert.deepEqual([train.fresh.index, train.restored.index], [2, 1]);
  assert.deepEqual(train.differences, watch);
  assert.equal(train.selector, '#id:train');
});
test('preserving positions lets both previous actions agree', () => {
  assert.equal(check(before, fixed).summary.matched, 2);
  assert.equal(check(before, fixed, {}).status, 'match');
  assert.equal(check(before, after, {}).checks[0].differences[0], 'text');
});
test('compiled JSON, UTF-8 BOM, sources and existing saves have the same behavior', () => {
  const save = captureSave({ before });
  for (const [a, b] of [
    [compile(before), compile(after)],
    ['\uFEFF' + before, '\uFEFF' + compile(after)],
    [before, after],
  ]) {
    const r = check(a, b, { watch }, '\uFEFF' + save);
    assert.equal(r.scope.mode, 'save');
    assert.equal(r.summary.diverged, 2);
    assert.doesNotMatch(JSON.stringify(r), /inkSaveVersion|choiceThreads|visitCounts/);
  }
});
test('a persistent choice tag survives a rename, duplicate tags cannot be guessed', () => {
  assert.equal(check(before, fixed.replace('Take the train', 'Ride the express')).status, 'match');
  const duplicate = check(before, after.replace('#id:train', '#id:ferry'));
  assert.equal(duplicate.summary.review, 2);
  assert.equal(duplicate.status, 'review');
  assert.equal(check(before.replace('#id:train', '#id:ferry'), after).status, 'review');
});
test('label fallback is exact, unique and normalized', () => {
  const strip = (str) => str.replace(/ #id:[a-z]+/g, '');
  const plain = strip(before);
  assert.equal(check(plain, strip(after)).summary.diverged, 2);
  const rename = check(plain, plain.replace('Take the train', 'Ride'));
  assert.equal(rename.summary.review, 1);
  assert.equal(rename.summary.matched, 1);
  assert.equal(check(plain, plain.replace('Take the train', 'Take the ferry')).summary.review, 2);
  assert.equal(
    check(plain.replace('Take the ferry', 'Café'), plain.replace('Take the ferry', 'Cafe\u0301')).status,
    'match',
  );
});
test('extra actions are reported, without a false failure for old actions', () => {
  const r = check(before, fixed + named('Take the bus', 'bus'));
  assert.equal(r.summary.matched, 2);
  assert.match(r.notices.join(' '), /Take the bus/);
});
test('moving an index alone does not imply a different observed effect', () => {
  const both = (s) => s.replace(/~ destination = "(train|ferry)"/g, '~ destination = "home"');
  assert.equal(check(both(before), both(after)).status, 'match');
  assert.equal(check(both(before), both(after), {}).status, 'diverged');
});
test('a previous variable can intentionally change behavior without changing a pointer', () => {
  const story = (flag) =>
    'VAR rail = false\nVAR destination = "home"\n-> route\n=== route ===\n~ rail = ' +
    flag +
    '\n* [Go #id:go]\n    { rail:\n        ~ destination = "train"\n    - else:\n        ~ destination = "ferry"\n    }\n    Departed.\n    -> END\n';
  const [a, b] = [story(true), story(false)];
  const r = check(a, b);
  assert.equal(r.status, 'diverged');
  assert.equal(r.checks[0].fresh.path, r.checks[0].restored.path);
  assert.equal(check(a, b, {}).status, 'match');
});
test('multiple variables and named lists are compared structurally', () => {
  const tag = (s) => 'LIST Fruit = (pear), apple\nVAR score = 2\n' + s;
  const r = check(tag(before), tag(after), { watch: ['Fruit', 'score', 'destination', 'score'] });
  assert.deepEqual(r.watch, ['Fruit', 'score', 'destination']);
  assert.deepEqual(r.checks[0].fresh.values.Fruit, [['Fruit.pear', 1]]);
  assert.equal(r.checks[0].fresh.values.score, 2);
  assert.deepEqual(r.checks[0].differences, ['destination']);
  assert.doesNotThrow(() => JSON.stringify(r));
});
test('breadth-first traversal generates real second-menu saves, with targeted routes by tag or label', () => {
  const a = menu(before),
    b = menu(after);
  const r = check(a, b);
  assert.deepEqual([r.summary.menus, r.summary.matched, r.summary.diverged], [2, 2, 2]);
  assert.deepEqual(r.checks[2].route, ['#id:continue']);
  for (const route of [['Continue'], ['#id:continue']]) {
    const state = captureSave({ before: a, route });
    assert.equal(check(a, b, { route, watch }).summary.diverged, 2);
    assert.equal(check(a, b, { route, watch }, state).summary.diverged, 2);
    assert.equal(check(a, b, { watch }, state).status, 'review');
  }
  assert.equal(check(a, b, { route: ['absent'] }).status, 'review');
  assert.equal(check(a, b, { route: [] }).summary.checked, 2);
});
test('the requested depth is explicit and budget truncation cannot silently pass', () => {
  const a = menu(before),
    b = menu(after);
  const shallow = check(a, b, { maxDepth: 0, watch });
  assert.equal(shallow.status, 'match');
  assert.equal(shallow.scope.atBoundary, true);
  assert.equal(shallow.summary.checked, 2);
  const short = check(a, b, { maxChecks: 2, watch });
  assert.equal(short.status, 'review');
  assert.equal(short.summary.truncated, true);
  assert.equal(check(before, after, { maxChecks: 1, watch }).status, 'diverged');
  assert.equal(check(before, before, { maxChecks: 2, watch }).summary.truncated, false);
});
test('an absent or non-unique checkpoint stays unresolved', () => {
  assert.equal(check('No choices.\n-> END', fixed, {}).status, 'review');
  assert.equal(check(before, 'Done.\n-> END', {}).summary.review, 2);
  assert.throws(() => captureSave({ before: 'Only text.\n-> END' }), /choice/i);
});
test('unreadable inputs and unsupported options are explicit', () => {
  assert.throws(() => check('-> nowhere', after), /compile/i);
  assert.throws(() => check('INCLUDE chapter.ink\n-> END', after), /INCLUDE/);
  assert.throws(() => check('{"inkVersion":', after), /JSON/);
  assert.throws(() => check(before, fixed, { watch: ['lost'] }), /lost/);
  assert.throws(() => check(before, fixed, { route: [''] }), /non-empty/);
  assert.throws(() => check(before, fixed, { maxDepth: 13 }), /maxDepth/);
  assert.throws(() => check(before, fixed, { maxChecks: 0 }), /maxChecks/);
  assert.throws(() => check(before, fixed, { wacth: ['destination'] }), /Unknown/);
  assert.throws(
    () => check(before, fixed, { watch }, '{"private":"not-for-diagnostics"}'),
    (e) => !e.message.includes('not-for-diagnostics'),
  );
  assert.throws(
    () => check(before, fixed, { watch }, 'PRIVATE_SAVE'),
    (e) => !e.message.includes('PRIVATE_SAVE'),
  );
});
test('random sequences are reproducible for a fixed seed', () => {
  const a =
    'VAR destination = 0\n* [Roll]\n    ~ destination = RANDOM(1, 2000)\n    {destination}\n    -> END';
  assert.equal(check(a, a).status, 'match');
  assert.deepEqual(check(a, a), check(a, a));
});

test('one stalled time slice resumes the same line with no duplicate output', (t) => {
  const story = new Compiler('A message.\n* [Continue]\n    -> END').Compile();
  // Simulate one scheduling pause in the inkjs stopwatch. No real wait.
  let ticks = 0;
  const clock = t.mock.method(Date.prototype, 'getTime', () => (++ticks === 1 ? 10 : 915));
  try {
    assert.equal(advance(story), 'A message.');
    assert.ok(ticks > 2);
    assert.equal(story.currentChoices[0].text, 'Continue');
  } finally {
    clock.mock.restore();
  }
});

test('a permanently stalled Ink line still has a finite execution budget', (t) => {
  const story = new Compiler('-> spin\n=== spin ===\n-> spin').Compile();
  let ticks = 0;
  const clock = t.mock.method(Date.prototype, 'getTime', () => ++ticks * 1000);
  try {
    assert.throws(() => advance(story), /too long to finish a line/);
    assert.ok(ticks > 2 && ticks <= 10);
  } finally {
    clock.mock.restore();
  }
});
