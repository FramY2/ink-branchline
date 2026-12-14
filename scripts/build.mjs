import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { compareStories } from '../src/compare.js';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');
const b64 = async (file) => (await readFile(new URL('../' + file, import.meta.url))).toString('base64');
const bundle = async (entry) =>
  (
    await build({
      entryPoints: [entry],
      bundle: true,
      minify: true,
      legalComments: 'none',
      platform: 'browser',
      target: ['es2022'],
      format: 'iife',
      write: false,
    })
  ).outputFiles[0].text;
const [template, style, ui, worker] = await Promise.all([
  read('web/index.html'),
  read('web/app.css'),
  bundle('web/app.js'),
  bundle('web/worker.js'),
]);
const [before, after, fixed] = await Promise.all(
  ['before', 'after', 'fixed'].map((name) => read('examples/' + name + '.ink')),
);
const data = { before, after, fixed, worker };
for (const label of ['delayed-before', 'delayed-after']) {
  data[label] = await read('examples/' + label + '.ink');
}
for (const name of ['train', 'ferry', 'mark'])
  data[name] = 'data:image/svg+xml;base64,' + (await b64('art/' + name + '.svg'));
const fonts = [];
const licenses = [await read('LICENSE'), await read('node_modules/inkjs/LICENSE.md')];
for (const [family, name] of [
  ['DM', 'dm-sans'],
  ['Fraunces', 'fraunces'],
]) {
  const path = 'node_modules/@fontsource-variable/' + name + '/';
  fonts.push(
    '@font-face{font-family:' +
      family +
      ';src:url(data:font/woff2;base64,' +
      (await b64(path + 'files/' + name + '-latin-wght-normal.woff2')) +
      ') format("woff2");font-style:normal;font-weight:100 900;font-display:swap;}',
  );
  licenses.push(await read(path + 'LICENSE'));
}
data.licenses = licenses.join('\n\n');
const html = template
  .replace('<!-- STYLE -->', () => '<style>' + fonts.join('\n') + style + '</style>')
  .replace(
    '<!-- EMBED -->',
    () =>
      '<script type="application/json" id="assets">' +
      JSON.stringify(data).replaceAll('<', '\\u003c') +
      '</script>',
  )
  .replace('<!-- APP -->', () => '<script>' + ui.replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace('<!-- MARK -->', () => data.mark);
await mkdir('dist', { recursive: true });
await writeFile('dist/Ink-Branchline.html', html);
const cases = { before, options: { watch: ['destination'] } };
const results = {
  updated: compareStories({ ...cases, after }),
  fixed: compareStories({ ...cases, after: fixed }),
};
if (results.updated.summary.diverged !== 2 || results.fixed.summary.matched !== 2)
  throw new Error('Example regression.');
await writeFile('dist/demo-results.json', JSON.stringify(results, null, 2) + '\n');
console.log(
  'Built dist/Ink-Branchline.html · ' + (Buffer.byteLength(html) / 1024).toFixed(0) + ' KiB · offline',
);
