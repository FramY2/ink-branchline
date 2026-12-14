/**
 * Optional online integration check. Read three SHA-256 pinned Ink sources
 * from the public Atrament showcase. No external JavaScript or player saves.
 * This exercises inkjs only and makes no claim about the host application.
 */
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { captureSave, compareStories } from '../src/compare.js';

const revisions = [
  [
    '13ed13d67f1d2bbfc0604789bb1e47b53b3b235e',
    'f444f3b3ac5118f8c1195f5cce3901e36bae3b45423f8e043cc4372b7a03622a',
  ],
  [
    'a9e5454d271277c1ed87bb7dd5606d55e984227a',
    '3c08d7b4aa718ec627b547482bf7955f90e291c465eedf193b335a5884d84463',
  ],
  [
    '9c6c9d653d2a1584b624d4e8a440991557e271d1',
    '07aadc6d6af2373d5106f0577f24478c02f1c996cd17517d73af30a67307a04d',
  ],
];
const load = async ([commit, sha]) => {
  const url =
    'https://raw.githubusercontent.com/technix/atrament-web-ui/' +
    commit +
    '/examples/showcase/story.ink';
  const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw new Error('Public fixture unavailable, HTTP ' + response.status);
  const source = await response.text();
  assert.equal(createHash('sha256').update(source).digest('hex'), sha);
  assert.doesNotMatch(source, /^\s*(?:INCLUDE|EXTERNAL)\b/im);
  return source;
};
const sources = await Promise.all(revisions.map(load));
const summaries = [];
for (const [from, to, target] of [
  [0, 0, 'Markup'],
  [0, 1, 'Choices'],
  [1, 2, 'Markup'],
  [0, 2, 'Choices'],
  [2, 2, 'Markup'],
]) {
  const before = sources[from],
    after = sources[to];
  const save = captureSave({ before });
  const result = compareStories({ before, after, save });
  const fresh = compareStories({ before: after, after, options: { route: [] } });
  const action = result.checks.find((c) => c.choice === 'Markup');
  const counterpart = fresh.checks.find((c) => c.choice === target);
  assert.equal(action?.status, target === 'Markup' ? 'match' : 'diverged');
  assert.ok(action.restored && counterpart.fresh);
  assert.equal(action.restored.text, counterpart.fresh.text);
  assert.deepEqual(action.restored.choices, counterpart.fresh.choices);
  const entry = {
    from: revisions[from][0],
    to: revisions[to][0],
    action: 'Markup',
    status: action.status,
    freshIndex: action.fresh.index,
    restoredIndex: action.restored.index,
    restoredOutputMatches: target,
  };
  console.log(entry.from.slice(0, 7), '→', entry.to.slice(0, 7), 'Markup', entry.status, '→', target);
  summaries.push(entry);
}
await mkdir('dist', { recursive: true });
await writeFile('dist/verified-revisions.json', JSON.stringify(summaries, null, 2) + '\n');
