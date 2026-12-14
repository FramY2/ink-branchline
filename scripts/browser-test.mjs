import { chromium, firefox } from 'playwright';
import { strict as assert } from 'node:assert';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { Compiler } from 'inkjs/full';

const html = pathToFileURL(resolve('dist/Ink-Branchline.html')).href;
const source = async (name) => readFile('examples/' + name + '.ink', 'utf8');
const [before, after, fixed] = await Promise.all(['before', 'after', 'fixed'].map(source));
const compiled = (s) => new Compiler(s).Compile().ToJson();
const errors = [];
const shots = process.env.BRANCHLINE_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const engines = [chromium, firefox];
const decode = async (d) => {
  const stream = await d.createReadStream();
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
};

for (const engine of engines) {
  const b = await engine.launch({ headless: true });
  try {
    const context = await b.newContext({
      offline: true,
      viewport: { width: 1366, height: 900 },
      acceptDownloads: true,
      reducedMotion: 'reduce',
    });
    const p = await context.newPage();
    p.setDefaultTimeout(7500);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push('Unexpected request ' + req.url());
    });
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 200));
    });
    const el = (s) => p.locator(s);
    const click = (s) => el(s).click();
    const text = (s) => el(s).innerText();
    const fill = (s, v) => el(s).fill(v);
    const ready = async () => {
      await el('#results:not([hidden])').waitFor();
    };
    const shot = async (n) => {
      if (shots && engine === chromium)
        await p.screenshot({ path: join(shots, n + '.png'), fullPage: true });
    };
    const screen = async (w, h = 900) => {
      await p.setViewportSize({ width: w, height: h });
      await p.evaluate(() => document.fonts.ready);
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false,
        engine.name() + ' layout ' + w,
      );
    };
    let audits = 0;
    async function audit(id) {
      const bad = await p.evaluate(async () => {
        const report = await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        });
        return report.violations.map((v) => [
          v.id,
          v.nodes.slice(0, 3).map((n) => n.target),
          v.nodes[0].failureSummary,
        ]);
      });
      if (bad.length) errors.push([engine.name(), id, bad]);
      audits++;
    }
    await p.goto(html);
    await el('#ticket-pair[aria-busy=false]').waitFor();
    await p.evaluate(() => Promise.all(Array.from(document.images).map((i) => i.decode())));
    await p.addScriptTag({
      path: fileURLToPath(new URL('../node_modules/axe-core/axe.min.js', import.meta.url)),
    });
    assert.match(await text('#restored h2'), /ferry/);
    assert.match(await text('#fresh h2'), /train/);
    await screen(1366);
    await shot('desktop');
    await audit('demo');
    await click('#take-ferry');
    assert.match(await text('#restored h2'), /train/);
    await click('#fix');
    assert.match(await text('#decision'), /agree/);
    await click('#take-train');
    assert.match(await text('#restored h2'), /train/);
    await click('#open-order');
    assert.equal(await el('#new-order li').first().textContent(), 'Take the train');
    await click('.under summary');
    assert.match(await text('#paths'), /station\.0\.c-0/);
    await audit('fixed');
    await click('#open-order');
    await click('.under summary');
    await click('#fix');
    await screen(390, 844);
    await shot('mobile-en');
    await screen(320, 680);
    await click('[data-lang=it]');
    assert.match(await text('#headline'), /Due finali/);
    await screen(390, 844);
    await shot('mobile-it');
    await audit('italian');
    await click('#about');
    assert.ok(await el('dialog').isVisible());
    await p.keyboard.press('Escape');
    await click('#inspect-demo');
    assert.equal(await el('#watch').inputValue(), 'destination');
    await click('#run');
    await ready();
    assert.equal(await el('#results').getAttribute('data-state'), 'diverged');
    await audit('italian results');
    await shot('mobile-report');
    await click('[data-lang=en]');
    await screen(1280);
    await shot('checker');
    assert.match(await text('#counts'), /2 checks/);
    await audit('results');
    const [jsonFile] = await Promise.all([p.waitForEvent('download'), click('#export')]);
    const json = await decode(jsonFile);
    assert.equal(json.summary.diverged, 2);
    assert.equal(json.checks[0].restored.values.destination, 'ferry');
    await click('#advanced summary');
    const [save] = await Promise.all([p.waitForEvent('download'), click('#save-test')]);
    const state = await decode(save);
    assert.equal(state.inkSaveVersion, 10);
    await el('#save-file').setInputFiles({
      name: 'old.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(state)),
    });
    await el('#remove-save:visible').waitFor();
    assert.ok(await el('#depth').isDisabled());
    await click('#run');
    await ready();
    assert.match(await text('#report-heading'), /differ/);
    await click('#remove-save');
    assert.ok(await el('#depth').isEnabled());
    await el('#after-file').setInputFiles({
      name: 'fixed.json',
      mimeType: 'application/json',
      buffer: Buffer.from(compiled(fixed)),
    });
    await p.waitForFunction(() => document.getElementById('after-info').textContent === 'fixed.json');
    await click('#run');
    await ready();
    assert.equal(await el('#results').getAttribute('data-state'), 'match');
    await click('#checks summary >> nth=1');
    await screen(768, 965);
    await audit('compiled');
    await fill('#after', after);
    await fill('#before', before);
    await fill('#route', 'Missing');
    await click('#run');
    await ready();
    assert.equal(await el('#results').getAttribute('data-state'), 'review');
    await fill('#route', '');
    await fill('#budget', '1');
    await fill('#after', fixed);
    await click('#run');
    await ready();
    assert.match(await text('#notices'), /budget/);
    await fill('#budget', '40');
    await fill('#after', fixed.replace('#id:train', '#id:missing'));
    await click('#run');
    await ready();
    await click('button[data-status=review]');
    assert.equal(await el('.result-row').count(), 1);
    await click('button[data-status=match]');
    assert.equal(await el('.result-row').count(), 1);
    await fill('#watch', 'notDeclared');
    await click('#run');
    await el('#feedback.problem').waitFor();
    assert.match(await text('#feedback'), /Unknown/);
    await fill('#watch', '');
    await fill('#after', '-> missing');
    await click('#run');
    await el('#feedback.problem').waitFor();
    assert.match(await text('#feedback'), /compile/i);
    await fill('#before', '* [<b>Label</b>]\n    Literal <strong>text</strong>\n    -> END');
    await fill('#after', await el('#before').inputValue());
    await click('#run');
    await ready();
    assert.equal(await el('.run-card dd strong').count(), 0);
    await fill('#before', before);
    await fill('#after', after);
    await click('#demo-tab');
    await click('#compare-tab');
    assert.equal(await el('#before').inputValue(), before);
    p.once('dialog', (d) => d.dismiss());
    await click('#reset-all');
    assert.equal(await el('#before').inputValue(), before);
    p.once('dialog', (d) => d.accept());
    await click('#reset-all');
    assert.equal(await el('#before').inputValue(), '');
    await screen(320, 700);
    await audit('reset');
    await screen(390, 844);
    await click('#load-example');
    assert.equal(await el('#watch').inputValue(), 'destination');
    await fill('#before', '-> loop\n=== loop ===\n-> loop');
    await p.evaluate(() => {
      document.getElementById('form').requestSubmit();
      document.getElementById('cancel').click();
    });
    assert.match(await text('#feedback'), /stopped/);
    await fill('#before', before);
    await click('#run');
    await ready();
    // Hidden invalid inputs must be revealed before receiving focus.
    await click('#advanced summary');
    await fill('#follow', '7');
    await click('#advanced summary');
    await click('#run');
    await el('#feedback.problem').waitFor();
    assert.match(await text('#feedback'), /extra clicks/);
    assert.ok(await el('#follow').isVisible());
    assert.equal(await p.evaluate(() => document.activeElement.id), 'follow');
    await fill('#follow', '1');
    await fill('#depth', '0');
    await fill('#watch', '');
    await fill('#before', await source('delayed-before'));
    await fill('#after', await source('delayed-after'));
    await click('#run');
    await ready();
    assert.equal(await el('#results').getAttribute('data-state'), 'diverged');
    assert.match(await text('#checks .result-row >> nth=0'), /After loading.*#id:train/);
    assert.match(await text('#checks .result-row >> nth=0'), /You board the ferry/);
    await click('button[data-status=diverged]');
    const [laterExport] = await Promise.all([p.waitForEvent('download'), click('#export')]);
    const later = await decode(laterExport);
    assert.deepEqual(later.checks[2].afterLoad, ['#id:train']);
    assert.equal(later.checks.length, 4);
    assert.equal(later.scope.follow, 1);
    await screen(1080, 860);
    await shot('extra-clicks');
    await audit('extra clicks');
    await click('[data-lang=it]');
    assert.match(await text('#checks .result-row >> nth=0'), /Dopo il caricamento/);
    await screen(320, 680);
    await audit('extra clicks Italian');
    await click('[data-lang=en]');
    // Declining to overwrite an edited draft keeps both the text and report.
    p.once('dialog', (d) => d.dismiss());
    await el('#before-file').setInputFiles({
      name: 'other.ink',
      mimeType: 'text/plain',
      buffer: Buffer.from(before),
    });
    await p.waitForFunction(() => document.getElementById('form').getAttribute('aria-busy') === 'false');
    assert.equal(await el('#before').inputValue(), await source('delayed-before'));
    assert.ok(await el('#results').isVisible());
    await fill('#follow', '0');
    await click('#run');
    await ready();
    assert.equal(await el('#results').getAttribute('data-state'), 'match');
    p.once('dialog', (d) => d.accept());
    await click('#load-delayed');
    await ready();
    assert.equal(await el('#results').getAttribute('data-state'), 'diverged');
    assert.equal(await el('#depth').inputValue(), '0');
    assert.equal(await el('#follow').inputValue(), '1');
    assert.equal(await el('#watch').inputValue(), '');
    assert.equal(await el('#before-info').textContent(), 'delayed-before.ink');
    // Each run owns its entire browser. Close the page first so Firefox can
    // settle its window session before the enclosing browser is torn down.
    await p.close();
    assert.ok(p.isClosed());
    assert.equal(context.pages().length, 0);
    assert.deepEqual(errors, []);
    console.log(engine.name(), b.version(), 'offline journeys OK,', audits, 'accessibility scans');
  } finally {
    await b.close();
  }
}
assert.deepEqual(errors, []);
