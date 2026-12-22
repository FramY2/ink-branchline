import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { unzipSync, zipSync } from 'fflate';
import { captureSave, compareStories } from '../src/compare.js';

const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const stem = 'Ink-Branchline-' + version;
const html = 'Ink-Branchline.html';
const examples = ['before', 'after', 'fixed', 'delayed-before', 'delayed-after'].map(
  (name) => 'examples/' + name + '.ink',
);
const shared = ['LICENSE', 'THIRD_PARTY_NOTICES.md', ...examples];
// Include only project-owned files. No directory traversal, generated
// reports from other runs, user saves, or private launch material.
const source = [
  ...shared,
  '.gitignore',
  '.gitattributes',
  '.github/workflows/check.yml',
  'README.md',
  'package.json',
  'package-lock.json',
  'action.yml',
  'art/train.svg',
  'art/ferry.svg',
  'art/mark.svg',
  'bin/ink-branchline.mjs',
  'bin/worker.mjs',
  'src/compare.js',
  'src/compare.d.ts',
  'src/ink.js',
  'web/index.html',
  'web/app.css',
  'web/app.js',
  'web/worker.js',
  'web/strings.js',
  'docs/it.md',
  'docs/cli.md',
  'docs/validation.md',
  'docs/preview.png',
  'scripts/build.mjs',
  'scripts/kit.mjs',
  'scripts/browser-test.mjs',
  'scripts/check-public.mjs',
  'tests/action.sh',
  'test/cli.test.js',
  'test/engine.test.js',
  'test/identity.test.js',
  'test/follow.test.js',
];
const start = `Ink Branchline ${version}

EN
Extract this folder. Open Ink-Branchline.html in a desktop browser.
Pick a ticket and compare a fresh playthrough with the restored save.
Restore choice order to try the corrected story. The checker never changes your files.

To use the included save, open Check your story. Select examples/before.ink
and examples/after.ink, watch destination, then load examples/station.save.json
under Saved state, route and limits. Compare saves. Both actions differ.
Repeat with examples/fixed.ink as the updated story. Both actions agree.

For a second-click example, use the two delayed files with no watched
variables, no imported save, save depth 0 and one extra click.

IT
Estrai la cartella, apri Ink-Branchline.html nel browser e scegli IT.
Prova il treno e il traghetto, poi ripristina l'ordine nella demo.

Per usare il salvataggio incluso, carica examples/before.ink e examples/after.ink
nella scheda di verifica. Osserva la variabile destination e importa il file
examples/station.save.json nelle opzioni. Entrambe le scelte cambiano esito.
Ripeti con examples/fixed.ink come nuova storia. Le due scelte coincidono.

Per l'esempio al secondo clic usa i due file delayed, lascia vuote le variabili,
rimuovi il salvataggio importato e scegli profondità 0 con un clic aggiuntivo.

All example saves are generated from the included stories. This offline page
does not upload your files. Review exported reports before sharing them.
`;
const readFiles = async (names) =>
  Object.fromEntries(await Promise.all(names.map(async (name) => [name, await readFile(name)])));
const sum = (bytes) => createHash('sha256').update(bytes).digest('hex');
const built = await readFile('dist/' + html);
const sums = [[html, sum(built)]];
async function pack(kind, contents) {
  const name = stem + '-' + kind + '.zip';
  const entries = {};
  const root = stem + '-' + kind + '/';
  for (const key of Object.keys(contents).sort()) {
    const data = contents[key];
    const executable = key === 'bin/ink-branchline.mjs';
    entries[root + key] = [
      data,
      {
        os: 3,
        attrs: (executable ? 0o100755 : 0o100644) << 16,
        mtime: new Date(2026, 0, 1, 0, 0, 0),
      },
    ];
  }
  const bytes = zipSync(entries, { level: 9 });
  const extracted = unzipSync(bytes);
  assert.equal(Object.keys(extracted).length, Object.keys(contents).length);
  for (const [file, original] of Object.entries(contents)) {
    assert.equal(sum(extracted[root + file]), sum(original), file);
  }
  await writeFile('dist/' + name, bytes);
  sums.push([name, sum(bytes)]);
  console.log(name, '·', Object.keys(contents).length, 'verified files');
}

const files = await readFiles(source);
const before = files['examples/before.ink'].toString('utf8');
const save = captureSave({ before });
for (const [fixture, expected] of [
  ['after', 'diverged'],
  ['fixed', 'match'],
]) {
  const after = files['examples/' + fixture + '.ink'].toString('utf8');
  const result = compareStories({ before, after, save, options: { watch: ['destination'] } });
  assert.equal(result.status, expected);
  assert.equal(result.summary.checked, 2);
}
await pack('kit', {
  ...Object.fromEntries(shared.map((key) => [key, files[key]])),
  'START-HERE.txt': Buffer.from(start),
  [html]: built,
  'examples/station.save.json': Buffer.from(save + '\n'),
});
await pack('source', files);
await writeFile('dist/SHA256SUMS.txt', sums.map(([file, value]) => value + '  ' + file + '\n').join(''));
