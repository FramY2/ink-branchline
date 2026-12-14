import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captureSave, compareStories } from '../src/compare.js';

const simple = (first, second) =>
  '* [' + first + ']\n    Same.\n    -> END\n* [' + second + ']\n    Same.\n    -> END';
test('each new action is assigned at most once, even after a tagged rename', () => {
  const r = compareStories({ before: simple('X #id:a', 'Y'), after: simple('Y #id:a', 'Z') });
  assert.equal(r.status, 'review');
  assert.equal(r.checks[0].status, 'match');
  assert.equal(r.checks[1].status, 'review');
  assert.match(r.notices.join(' '), /Z/);
});
test('a newly tagged existing choice does not count as added', () => {
  const r = compareStories({ before: simple('X', 'Y'), after: simple('X #id:x', 'Y') });
  assert.equal(r.status, 'match');
  assert.equal(r.notices.length, 0);
});
test('combining accents and precomposed IDs refer to the same action', () => {
  const r = compareStories({
    before: simple('X #id:Cafe\u0301', 'Y'),
    after: simple('Rename #id:Café', 'Y'),
  });
  assert.equal(r.status, 'match');
});
test('an explicit route resolves its IDs in the previous story before replay', () => {
  const make = (a, b) =>
    '* [' +
    a +
    ' #id:a] -> a\n* [' +
    b +
    ' #id:b] -> b\n=== a ===\n* [Go] \n    Alpha.\n    -> END\n=== b ===\n* [Go]\n    Beta.\n    -> END';
  const before = make('X', 'Y'),
    after = make('Y', 'X');
  const r = compareStories({ before, after, options: { route: ['X'] } });
  assert.equal(r.status, 'match');
  assert.equal(r.checks[0].fresh.text, 'Alpha.');
});
test('an external save reached through a different route is not called a regression', () => {
  const before =
    'VAR vip = false\n* [Regular] -> path\n* [VIP]\n    ~ vip = true\n    -> path\n=== path ===\n* [Buy #id:buy]\n    {vip:Free|Paid}\n    -> END';
  const save = captureSave({ before, route: ['VIP'] });
  const right = compareStories({ before, after: before, save, options: { route: ['VIP'] } });
  assert.equal(right.status, 'match');
  const wrong = compareStories({ before, after: before, save, options: { route: ['Regular'] } });
  assert.equal(wrong.status, 'review');
  assert.match(wrong.checks[0].reason, /already differs/);
  assert.equal(wrong.checks[0].fresh.text, 'Paid');
  assert.equal(wrong.checks[0].restored.text, 'Free');
});
