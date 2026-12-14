import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Compiler } from 'inkjs/full';

const cli = fileURLToPath(new URL('../bin/ink-branchline.mjs', import.meta.url));
const root = fileURLToPath(new URL('../', import.meta.url));
const before = 'examples/before.ink';
const after = 'examples/after.ink';
const fixed = 'examples/fixed.ink';

function invoke(args, expectedCode, cwd = root) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 15_000,
    windowsHide: true,
  });
  assert.ifError(result.error);
  assert.equal(result.status, expectedCode, result.stderr + result.stdout);
  return result;
}

function report(args, expectedCode, cwd) {
  const { stdout, stderr } = invoke(['--json', ...args], expectedCode, cwd);
  assert.equal(stderr, '');
  assert.equal(stdout.trim().split(/\r?\n/).length, 1);
  const data = JSON.parse(stdout);
  assert.equal(data.schemaVersion, 1);
  assert.equal(data.status, ['match', 'diverged', 'review', 'error'][expectedCode]);
  return data;
}

function fixtures(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'branchline cli '));
  const created = [];
  t.after(() => {
    for (const file of created) unlinkSync(file);
    rmdirSync(dir);
  });
  for (const [file, contents] of Object.entries(files)) {
    const path = join(dir, file);
    writeFileSync(path, contents);
    created.push(path);
  }
  return dir;
}

test('help and version work without a story', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(invoke(['--version'], 0).stdout.trim(), pkg.version);
  const help = invoke(['-h'], 0).stdout;
  assert.match(help, /--max-checks/);
  assert.match(help, /--follow N/);
});

test('follow validates whole numbers in the range 0 to 6', () => {
  for (const value of ['-1', '7', '1.5', 'none']) {
    assert.match(report([before, fixed, '--follow=' + value], 3).error, /--follow.*0.*6/);
  }
  assert.match(report([before, fixed, '--follow=1', '--follow=2'], 3).error, /only once/);
});

test('the example reports both observed destinations in plain English and JSON', () => {
  const args = [before, after, '--watch', 'destination'];
  const { stdout, stderr } = invoke(args, 1);
  assert.equal(stderr, '');
  assert.match(stdout, /DIVERGED/);
  assert.match(stdout, /Take the train/);
  assert.match(stdout, /Fresh\s+destination="train"/);
  assert.match(stdout, /Restored\s+destination="ferry"/);
  const diff = report(args, 1);
  assert.equal(diff.summary.diverged, 2);
  assert.equal(diff.summary.checked, 2);
  assert.deepEqual(diff.watch, ['destination']);
  assert.ok(
    diff.checks.some(
      (c) => c.fresh?.values.destination === 'train' && c.restored?.values.destination === 'ferry',
    ),
  );
  assert.equal(report([before, fixed, '--depth', '0'], 0).summary.matched, 2);
});

test('a search that hits the action cap cannot silently pass', () => {
  const result = report([before, fixed, '--max-checks=1'], 2);
  assert.equal(result.summary.checked, 1);
  assert.equal(result.summary.truncated, true);
  const partial = report([before, after, '--max-checks=1'], 1);
  assert.equal(partial.summary.diverged, 1);
  assert.equal(partial.summary.truncated, true);
});

test('follow carries a hidden choice into Continue, independent of checkpoint depth', (t) => {
  const rail = '* [Rail #id:rail]\n    ~ rail = true\n    -> middle\n';
  const sea = '* [Sea #id:sea]\n    ~ rail = false\n    -> middle\n';
  const trip = (options) =>
    'VAR rail = false\n* [Enter #id:station] -> station\n=== station ===\n' +
    options +
    '=== middle ===\nNext.\n* [Continue]\n    {rail:Train|Ship}\n    -> END\n';
  const previous = trip(rail + sea);
  const old = new Compiler(previous).Compile();
  old.ContinueMaximally();
  old.ChooseChoiceIndex(0);
  old.ContinueMaximally();
  const dir = fixtures(t, {
    'one.ink': previous,
    'two.ink': trip(sea + rail),
    'station.json': old.state.ToJson(),
  });
  const files = ['one.ink', 'two.ink'];
  const via = [...files, '--via', '#id:station'];
  const first = report([...via, '--follow=0'], 0, dir);
  assert.equal(first.scope.follow, 0);
  assert.equal(first.summary.checked, 2);
  assert.ok(first.checks.every((c) => c.afterLoad === undefined));

  const result = report([...via, '--follow', '1'], 1, dir);
  assert.equal(result.scope.follow, 1);
  const next = result.checks.filter((c) => c.choice === 'Continue');
  assert.equal(next.length, 2);
  assert.equal(result.summary.diverged, 2);
  assert.equal(result.summary.menus, 3);
  const train = next.find((c) => ['#id:rail', 'Rail'].includes(c.afterLoad?.[0]));
  assert.deepEqual(train.route, ['#id:station']);
  assert.equal(train.afterLoad.length, 1);
  assert.equal(train.fresh.text, 'Train');
  assert.equal(train.restored.text, 'Ship');

  const plain = invoke([...via, '--save', 'station.json', '--follow=6'], 1, dir).stdout;
  assert.match(plain, /DIVERGED\s+"Continue"/);
  assert.match(plain, /Before save\s+"#id:station"/);
  assert.match(plain, /After load\s+"(?:Rail|#id:rail)"/);
  assert.equal(report([...files, '--depth=1', '--follow=1'], 1, dir).summary.diverged, 2);
  const capped = report([...via, '--follow=1', '--max-checks=1'], 2, dir);
  assert.equal(capped.summary.checked, 1);
  assert.equal(capped.summary.truncated, true);
});

test('an existing preference is identified separately from a new destination mismatch', (t) => {
  const buy = '* [Buy #id:buy]\n    ~ destination = 1\n    {vip:Free|Paid}\n    -> END\n';
  const leave = '* [Leave #id:leave]\n    ~ destination = 2\n    Finished.\n    -> END\n';
  const start =
    'VAR vip = false\nVAR destination = 0\n* [Regular] -> path\n' +
    '* [VIP]\n    ~ vip = true\n    -> path\n=== path ===\n';
  const old = new Compiler(start + buy + leave).Compile();
  old.ContinueMaximally();
  old.ChooseChoiceIndex(1);
  old.ContinueMaximally();
  const dir = fixtures(t, {
    'one.ink': start + buy + leave,
    'two.ink': start + leave + buy,
    'vip.json': old.state.ToJson(),
  });
  const args = [
    'one.ink',
    'two.ink',
    '--save',
    'vip.json',
    '--via',
    'Regular',
    '--watch',
    'destination',
    '--watch',
    'vip',
  ];
  const result = report(args, 1, dir);
  assert.deepEqual(result.checks[0].differences, ['destination', 'vip']);
  assert.deepEqual(result.checks[0].preexisting, ['vip']);
  assert.match(invoke(args, 1, dir).stdout, /Already different in the previous story\s+vip\r?\n/);
});

test('compiled JSON, an existing save, BOM and paths with spaces work outside the project', (t) => {
  const old = new Compiler(readFileSync(join(root, before), 'utf8')).Compile();
  const next = new Compiler(readFileSync(join(root, after), 'utf8')).Compile();
  const json = old.ToJson();
  old.ContinueMaximally();
  const save = old.state.ToJson();
  const dir = fixtures(t, {
    '-previous.json': '\uFEFF' + json,
    'new story.json': next.ToJson(),
    'my save.json': save,
  });
  const result = report(
    ['--save', 'my save.json', '--watch=destination', '--', '-previous.json', 'new story.json'],
    1,
    dir,
  );
  assert.equal(result.summary.diverged, 2);
  assert.ok(!JSON.stringify(result).includes('inkSaveVersion'));
  assert.ok(!JSON.stringify(result).includes(save));
});

test('route steps and multiple watches retain exact argument boundaries', (t) => {
  const story =
    [
      'VAR vehicle = "none"',
      'VAR price = 0',
      '-> start',
      '=== start ===',
      'Choose.',
      '* [Go to port #id:port] -> port',
      '=== port ===',
      'Departures.',
      '* [See all boats] -> ticket',
      '=== ticket ===',
      'Pay now?',
      '* [Buy]',
      '    ~ vehicle = "boat"',
      '    ~ price = 2',
      '    Paid.',
      '    -> END',
    ].join('\n') + '\n';
  const dir = fixtures(t, { 'one.ink': story, 'two.ink': story });
  const result = report(
    [
      'one.ink',
      'two.ink',
      '--via',
      '#id:port',
      '--via',
      'See all boats',
      '--watch',
      'vehicle',
      '--watch',
      'price',
    ],
    0,
    dir,
  );
  assert.equal(result.summary.menus, 1);
  assert.equal(result.summary.checked, 1);
  assert.equal(result.checks[0].fresh.values.price, 2);
  assert.equal(result.checks[0].fresh.values.vehicle, 'boat');
  assert.equal(result.checks[0].route.length, 2);
  const played = new Compiler(story).Compile();
  for (let index = 0; index < 2; index++) {
    played.ContinueMaximally();
    played.ChooseChoiceIndex(0);
  }
  played.ContinueMaximally();
  const snapshot = fixtures(t, { 'ticket.save.json': played.state.ToJson() });
  const save = ['--save', join(snapshot, 'ticket.save.json')];
  const loaded = report(
    ['one.ink', 'two.ink', ...save, '--via', '#id:port', '--via', 'See all boats'],
    0,
    dir,
  );
  assert.equal(loaded.scope.mode, 'save');
  assert.equal(loaded.checks[0].choice, 'Buy');
  const wrongMenu = report(['one.ink', 'two.ink', ...save], 2, dir);
  assert.match(wrongMenu.checks[0].reason, /previous menu/);
});

test('argument, filesystem and parse errors return code 3 with one report', (t) => {
  for (const bad of [
    [],
    [before, fixed, '--depth', '1.5'],
    [before, fixed, '--max-checks=0'],
    [before, fixed, '--via=', '--watch=x'],
    [before, fixed, '--depth', '1', '--via=x'],
    [before, fixed, '--unknown'],
    [before, fixed, '--save', 'foo', '--save', 'bar'],
  ]) {
    assert.ok(report(bad, 3).error);
  }
  const dir = fixtures(t, {
    'bad.ink': '-> no_such_knot\n',
    'empty.ink': '',
    'binary.ink': Buffer.from([255]),
    'huge.ink': Buffer.alloc(8 * 1024 * 1024 + 1),
  });
  const valid = join(root, fixed);
  for (const file of ['missing.ink', 'bad.ink', 'empty.ink', 'binary.ink', '.']) {
    assert.ok(report([file, valid], 3, dir).error);
  }
  assert.match(report(['huge.ink', valid], 3, dir).error, /8 MiB/);
  assert.match(report([before, fixed, '--watch', 'typo'], 3).error, /Unknown watched variable/);
  const err = invoke(['missing.ink', valid], 3, dir);
  assert.equal(err.stdout, '');
  assert.match(err.stderr, /Cannot read before/);
});

test('worker deadline interrupts the comparison and leaves a useful error', () => {
  assert.match(report([before, after, '--timeout-ms', '1'], 3).error, /timed out/);
});
