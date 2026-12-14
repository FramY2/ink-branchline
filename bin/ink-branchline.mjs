#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const timeoutDefault = 15_000;
const exitCodes = { match: 0, diverged: 1, review: 2, error: 3 };
const help = [
  'Ink Branchline ' + version,
  'Compare a restored choice with the same action in a fresh playthrough.',
  '',
  'Usage',
  '  ink-branchline BEFORE AFTER [options]',
  '',
  'Inputs are single-file .ink stories or compiled Ink JSON, up to 8 MiB each.',
  '  --watch NAME      Compare this global instead of prose and next choices.',
  '                    Repeat for multiple globals.',
  '  --via CHOICE      Reach one menu by exact label or #id:tag. Repeat in order.',
  '  --save FILE       Restore an existing inkjs state at this menu (8 MiB max).',
  '  --depth N         Create checkpoints up to N choices deep (0–12, default 2).',
  '  --follow N        Follow N more choices after each restored click (0–6, default 0).',
  '  --max-checks N    Limit all checks, including follow-ups (1–1000, default 40).',
  '  --timeout-ms N    Wall-clock limit in milliseconds (1–120000, default 15000).',
  '  --json            Print one compact JSON object, including on failure.',
  '  -h, --help        Show help.',
  '  -v, --version     Show version.',
  '',
  'Examples',
  '  ink-branchline before.ink after.ink --watch destination',
  '  ink-branchline before.ink after.ink --depth 0 --follow 1',
  '  ink-branchline old.json new.json --save state.json --via "Enter the station" --follow 2',
  '',
  'Exit codes   0 match   1 diverged   2 review or incomplete   3 error or timeout',
].join('\n');

function integer(name, value, min, max) {
  if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) {
    throw new Error('--' + name + ' requires an integer from ' + min + ' to ' + max + '.');
  }
  return Number(value);
}

function parse(args) {
  const { values, positionals, tokens } = parseArgs({
    args,
    allowPositionals: true,
    tokens: true,
    options: {
      watch: { type: 'string', multiple: true },
      via: { type: 'string', multiple: true },
      save: { type: 'string' },
      depth: { type: 'string' },
      follow: { type: 'string' },
      'max-checks': { type: 'string' },
      'timeout-ms': { type: 'string' },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
  if (values.help || values.version) return { info: values.help ? help : version };
  if (positionals.length !== 2 || positionals.some((file) => !file.trim())) {
    throw new Error('Provide BEFORE and AFTER story files. Run ink-branchline --help for examples.');
  }
  const supplied = new Set();
  for (const token of tokens) {
    if (token.kind !== 'option' || token.value === undefined) continue;
    if (!token.value.trim()) throw new Error('--' + token.name + ' cannot be empty.');
    if (supplied.has(token.name) && !['via', 'watch'].includes(token.name)) {
      throw new Error('Supply --' + token.name + ' only once.');
    }
    supplied.add(token.name);
  }
  const options = {};
  if (values.watch) options.watch = [...new Set(values.watch)];
  if (values.via || values.save) options.route = values.via ?? [];
  if (values.depth !== undefined) {
    if (options.route)
      throw new Error('Use --depth for exploration or --via/--save for a single checkpoint.');
    options.maxDepth = integer('depth', values.depth, 0, 12);
  }
  if (values.follow !== undefined) options.follow = integer('follow', values.follow, 0, 6);
  if (values['max-checks'] !== undefined) {
    options.maxChecks = integer('max-checks', values['max-checks'], 1, 1000);
  }
  const timeout =
    values['timeout-ms'] === undefined
      ? timeoutDefault
      : integer('timeout-ms', values['timeout-ms'], 1, 120_000);
  return {
    workerData: { before: positionals[0], after: positionals[1], save: values.save, options },
    timeout,
    json: values.json,
  };
}

// Compilation and story evaluation are synchronous. The main thread must be
// able to interrupt a loop even when the story never yields a line of text.
function run(workerData, timeout) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.mjs', import.meta.url), {
      workerData,
      resourceLimits: { maxOldGenerationSizeMb: 256, stackSizeMb: 8 },
      stdout: true,
      stderr: true,
    });
    worker.stdout.resume();
    worker.stderr.resume();
    const timer = setTimeout(() => {
      reject(
        new Error(
          'Comparison timed out after ' +
            timeout +
            ' ms. Check the story for loops or reduce the search.',
        ),
      );
      void worker.terminate();
    }, timeout);
    worker.once('message', (message) => {
      clearTimeout(timer);
      if (message.error !== undefined) reject(new Error(message.error));
      else resolve(message.report);
    });
    worker.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    worker.once('exit', (code) => {
      clearTimeout(timer);
      // A delivered report or a more specific error already settled the promise.
      reject(new Error('Comparison stopped before producing a report (worker exit ' + code + ').'));
    });
  });
}

function inline(value, limit = 175) {
  const line = String(value).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ');
  return line.length > limit ? line.slice(0, limit - 1) + '…' : line;
}

function outcome(sample, watch) {
  if (!sample) return 'Unavailable';
  const fields = watch.length
    ? watch.map((name) => name + '=' + JSON.stringify(sample.values[name])).join('  ')
    : JSON.stringify(sample.text) + '  next=' + JSON.stringify(sample.choices);
  return inline(fields, 245) + '  ·  option ' + sample.index + '  ·  ' + inline(sample.path);
}

function formatRoute(steps) {
  return steps.map((part) => inline(JSON.stringify(part))).join(' → ');
}

function render(report) {
  const { status, summary, watch, checks, notices } = report;
  const lines = [
    'Ink Branchline  ' + status.toUpperCase(),
    [
      summary.checked + ' checked',
      summary.matched + ' matched',
      summary.diverged + ' diverged',
      summary.review + ' for review',
      summary.menus + (summary.menus === 1 ? ' menu' : ' menus'),
    ].join('  ·  '),
  ];
  if (summary.truncated) lines.push('Incomplete search. Some actions were not checked.');
  const visible =
    status === 'match'
      ? checks
      : [
          ...checks.filter((c) => c.status === 'diverged'),
          ...checks.filter((c) => c.status === 'review'),
        ];
  const preview = visible.slice(0, status === 'match' ? 2 : 8);
  for (const check of preview) {
    const route = check.route.length ? formatRoute(check.route) : 'opening menu';
    const title = check.status.toUpperCase() + '  ' + inline(JSON.stringify(check.choice));
    if (check.afterLoad?.length) {
      lines.push('', title, '  Before save  ' + route, '  After load   ' + formatRoute(check.afterLoad));
    } else {
      lines.push('', title + '  ·  ' + route);
    }
    if (check.fresh || check.restored) {
      lines.push(
        '  Fresh     ' + outcome(check.fresh, watch),
        '  Restored  ' + outcome(check.restored, watch),
      );
    }
    if (check.reason) lines.push('  ' + inline(check.reason, 360));
    if (check.preexisting?.length) {
      lines.push('  Already different in the previous story  ' + inline(check.preexisting.join(', ')));
    }
  }
  if (visible.length > preview.length)
    lines.push('', 'Use --json for all ' + visible.length + ' listed results.');
  for (const note of notices) lines.push('Note  ' + inline(note, 360));
  return lines.join('\n');
}

const args = process.argv.slice(2);
let json = args.slice(0, args.includes('--') ? args.indexOf('--') : args.length).includes('--json');
try {
  const command = parse(args);
  if (command.info) {
    console.log(command.info);
  } else {
    json = command.json;
    const report = await run(command.workerData, command.timeout);
    console.log(json ? JSON.stringify(report) : render(report));
    process.exitCode = exitCodes[report.status] ?? exitCodes.error;
  }
} catch (error) {
  const message = inline(error.message, 1200);
  if (json) console.log(JSON.stringify({ schemaVersion: 1, status: 'error', error: message }));
  else console.error('Ink Branchline  ERROR  ' + message);
  process.exitCode = exitCodes.error;
}
