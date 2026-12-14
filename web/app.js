import { strings, diagnostic } from './strings.js';

const $ = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];
const data = JSON.parse($('assets').textContent);
const workerURL = URL.createObjectURL(new Blob([data.worker], { type: 'text/javascript' }));
const names = { before: '', after: '', save: '' };
let lang = 'en',
  ticket = 'train',
  repaired = false,
  demoReports = null;
let actualSave,
  currentReport = null,
  filter = 'all',
  pageSize = 25,
  pending;
const t = (key) => strings[lang][key];
const statusLabel = (status) => t(status === 'match' ? 'agreement' : status);
const sides = ['before', 'after'];
const reads = new Map();
let feedback = { key: '', error: false, detail: '' };
const uiError = (key) => Object.assign(new Error(t(key)), { feedbackKey: key });
function make(tag, label, cls) {
  const node = document.createElement(tag);
  if (label !== undefined) node.textContent = label;
  if (cls) node.className = cls;
  return node;
}
function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = make('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function job(kind, input) {
  let worker, timer, rejectJob;
  const promise = new Promise((resolve, reject) => {
    rejectJob = reject;
    worker = new Worker(workerURL);
    worker.onmessage = ({ data }) => (data.error ? reject(new Error(data.error)) : resolve(data.value));
    worker.onerror = (event) => {
      event.preventDefault();
      reject(uiError('workerError'));
    };
    timer = setTimeout(() => reject(uiError('timeout')), 15000);
    worker.postMessage({ kind, input });
  }).finally(() => {
    clearTimeout(timer);
    worker?.terminate();
  });
  return { promise, cancel: () => rejectJob(uiError('stopped')) };
}

function drawTicket(id, record) {
  const kind = record.values.destination,
    card = $(id),
    img = card.querySelector('img');
  card.querySelector('code').textContent = t('option') + ' ' + String(record.index).padStart(2, '0');
  if (img.getAttribute('src') !== data[kind]) img.src = data[kind];
  card.querySelector('h2').textContent = t(kind + 'Title');
  card.querySelector('.value').textContent = 'destination = "' + kind + '"';
  card.dataset.kind = kind;
}
function drawDemo() {
  $('headline').textContent = t(repaired ? 'solved' : 'problem');
  $('subtitle').textContent = t(repaired ? 'afterFix' : 'beforeFix');
  $('order-label').textContent = t(repaired ? 'kept' : 'swap');
  for (const key of ['train', 'ferry'])
    $('take-' + key).setAttribute('aria-pressed', String(key === ticket));
  for (const [id, order] of [
    ['old-order', ['train', 'ferry']],
    ['new-order', repaired ? ['train', 'ferry'] : ['ferry', 'train']],
  ]) {
    $(id).replaceChildren(...order.map((key) => make('li', t(key), key === ticket ? 'chosen' : '')));
  }
  $('fix-text').textContent = t(repaired ? 'undo' : 'fix');
  if (!demoReports) return;
  const report = demoReports[repaired ? 'fixed' : 'after'];
  const check = report.checks.find((c) => c.selector === '#id:' + ticket);
  if (!check?.fresh || !check?.restored) throw new Error(t('failDemo'));
  drawTicket('fresh', check.fresh);
  drawTicket('restored', check.restored);
  $('ticket-pair').setAttribute('aria-busy', 'false');
  $('demo-result').classList.toggle('good', check.status === 'match');
  $('result-icon').setAttribute('href', check.status === 'match' ? '#ok' : '#issue');
  $('decision').textContent = t(check.status === 'match' ? 'match' : 'noMatch');
  $('diagnosis').textContent = t(
    check.status === 'match' ? 'fixed' : ticket === 'train' ? 'failTrain' : 'failFerry',
  );
  $('paths').replaceChildren(
    ...['fresh', 'restored'].map((k) => {
      const row = make('p');
      row.append(make('strong', t(k)), make('code', check[k].path));
      return row;
    }),
  );
}
function triggerDemo() {
  drawDemo();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const card of all('.ticket'))
      card.animate(
        [
          { transform: 'translateY(4px)', opacity: 0.78 },
          { transform: 'translateY(0)', opacity: 1 },
        ],
        { duration: 245, easing: 'ease-out' },
      );
  }
}
function go(focus) {
  const compare = location.hash === '#compare';
  $('demo-page').hidden = compare;
  $('compare-page').hidden = !compare;
  for (const id of ['compare', 'demo']) {
    const active = (id === 'compare') === compare;
    if (active) $(id + '-tab').setAttribute('aria-current', 'page');
    else $(id + '-tab').removeAttribute('aria-current');
  }
  if (focus) {
    window.scrollTo(0, 0);
    $(compare ? 'check-title' : 'demo-title').focus({ preventScroll: true });
  }
}
function renderFeedback() {
  const { key, error, detail } = feedback;
  const message = key ? t(key) : detail ? diagnostic(detail, lang) : reads.size ? t('inProgress') : '';
  $('feedback').hidden = !message;
  $('feedback').classList.toggle('problem', error);
  if ($('feedback').textContent !== message) $('feedback').textContent = message;
}
function info(key = '', error = false, detail = '') {
  feedback = { key, error, detail };
  renderFeedback();
}
function updateOptions() {
  const targeted = !!actualSave || !!$('route').value.trim();
  $('depth').disabled = targeted;
  $('depth-note').textContent = t(targeted ? 'targeted' : 'depthHint');
  $('remove-save').hidden = actualSave === undefined;
  $('save-caption').textContent = actualSave === undefined ? t('saveHint') : names.save;
  for (const side of sides) {
    const hasText = $(side).value.length > 0;
    $(side + '-info').textContent = hasText ? names[side] || t('pasted') : t('empty') + ' · ' + t('mb');
    $(side).placeholder = t('paste');
  }
}
function busy() {
  const active = !!pending || reads.size > 0;
  $('run').disabled = active;
  $('save-test').disabled = active;
  $('cancel').hidden = !active;
  $('form').setAttribute('aria-busy', String(active));
  renderFeedback();
}
function stopWorker() {
  pending?.cancel();
  pending = undefined;
}
function clearReport() {
  currentReport = null;
  $('results').hidden = true;
  $('checks').replaceChildren();
  $('notices').replaceChildren();
}
function invalidate() {
  stopWorker();
  clearReport();
  info();
  busy();
}
function confirmDraft(side, key) {
  // File names are cleared on manual edits. A file or untouched example is recoverable.
  return !sides.includes(side) || !$(side).value || !!names[side] || window.confirm(t(key));
}
function reset(load) {
  const hasInput =
    sides.some((id) => $(id).value) ||
    actualSave ||
    $('watch').value ||
    $('route').value ||
    ['budget', 'depth', 'follow'].some(
      (id) => $(id).value !== $(id).defaultValue || $(id).validity.badInput,
    );
  if (hasInput && !window.confirm(t(load ? 'confirm' : 'erase'))) return false;
  reads.clear();
  invalidate();
  $('form').reset();
  actualSave = undefined;
  names.save = '';
  const delayed = load === 'delayed';
  for (const side of sides) {
    const file = delayed ? 'delayed-' + side : side === 'after' && repaired ? 'fixed' : side;
    $(side).value = load ? data[file] : '';
    names[side] = load ? file + '.ink' : '';
  }
  $('advanced').open = delayed;
  $('watch').value = load && !delayed ? 'destination' : '';
  if (delayed) {
    $('depth').value = '0';
    $('follow').value = '1';
  }
  updateOptions();
  return true;
}
async function loadFile(side, file) {
  if (!file) return;
  // A failed read or a declined replacement should leave the existing report intact.
  stopWorker();
  if (!reads.size) info();
  const token = Symbol();
  reads.set(side, token);
  busy();
  try {
    if (file.size > 8 * 1024 * 1024) throw new RangeError();
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    if (reads.get(side) !== token) return;
    if (!text.trim()) {
      info('emptyFile', true);
      return;
    }
    if (!confirmDraft(side, 'replaceDraft')) return;
    clearReport();
    names[side] = file.name;
    if (side === 'save') actualSave = text;
    else $(side).value = text;
  } catch (error) {
    if (reads.get(side) === token) info(error instanceof RangeError ? 'large' : 'readError', true);
  } finally {
    if (reads.get(side) === token) reads.delete(side);
    busy();
    updateOptions();
  }
}
function displayOutcome(title, outcome, watch) {
  const col = make('div', undefined, 'run-card');
  col.append(make('h4', title));
  if (!outcome) {
    col.append(make('p', t('noOutcome')));
    return col;
  }
  const dl = make('dl');
  const pair = (k, v, raw = false) => {
    dl.append(make('dt', k), make('dd', v, raw ? 'code' : ''));
  };
  pair(t('source'), outcome.label + ' · ' + t('option') + ' ' + outcome.index);
  for (const name of watch) pair(name, JSON.stringify(outcome.values[name]), true);
  pair(t('outcome'), outcome.text || t('noText'));
  pair(t('next'), outcome.choices.length ? outcome.choices.join('  /  ') : t('end'));
  pair(t('path'), outcome.path, true);
  col.append(dl);
  return col;
}
function reason(check) {
  if (lang === 'en') return check.reason;
  const [main, further] = check.reason.split(' Cannot explore further: ');
  let description = diagnostic(main, lang);
  if (check.status === 'diverged') {
    const items = check.differences.map((k) =>
      currentReport.watch.length ? k : { text: 'testo', choices: 'scelte successive' }[k] || k,
    );
    description = 'Differenze in ' + items.join(', ') + '.';
  }
  return further ? description + ' Impossibile proseguire. ' + diagnostic(further, lang) : description;
}
function renderResults(keepOpen = false) {
  if (!currentReport) return;
  const open = keepOpen ? all('#checks .result-row').map((row) => row.open) : [];
  const { status, summary, checks, watch, notices } = currentReport;
  $('results').hidden = false;
  $('report-heading').textContent = t(
    status === 'match' ? 'report_ok' : status === 'diverged' ? 'report_diff' : 'report_check',
  );
  $('results').dataset.state = status;
  $('counts').textContent = [
    summary.checked + ' ' + t(summary.checked === 1 ? 'oneCheck' : 'checked'),
    summary.menus + ' ' + t(summary.menus === 1 ? 'oneMenu' : 'compared'),
    watch.length ? t('modeWatch') + ' · ' + watch.join(', ') : t('modeDefault'),
  ].join('   /   ');
  $('notices').replaceChildren(
    make('p', t('correctScope')),
    ...notices.map((note) => make('p', diagnostic(note, lang), 'notice')),
  );
  const labels = [
    ['all', 'all', summary.checked],
    ['diverged', 'diverged', summary.diverged],
    ['review', 'review', summary.review],
    ['match', 'matched', summary.matched],
  ];
  $('filters').replaceChildren(
    ...labels.map(([key, text, n]) => {
      const b = make('button', t(text) + '  ' + n);
      b.setAttribute('aria-pressed', String(key === filter));
      b.disabled = !n;
      b.dataset.status = key;
      b.onclick = () => {
        filter = key;
        pageSize = 25;
        renderResults();
        $('filters')
          .querySelector('[data-status="' + key + '"]')
          .focus({ preventScroll: true });
      };
      return b;
    }),
  );
  const visible = checks.filter((check) => filter === 'all' || check.status === filter);
  const priority = { diverged: 0, review: 1, match: 2 };
  visible.sort((a, b) => priority[a.status] - priority[b.status]);
  const cards = visible.slice(0, pageSize).map((check, i) => {
    const card = make('details', undefined, 'result-row');
    const header = make('summary');
    const id = make('span', undefined, 'summary-text');
    const label =
      check.choice === '(checkpoint)' && !check.selector
        ? t('checkpoint')
        : check.choice === '(unnamed choice)' && !check.selector
          ? t('unnamed')
          : check.choice;
    id.append(
      make('strong', label),
      make('small', check.route.length ? check.route.join(' → ') : t('opening')),
    );
    if (check.afterLoad?.length)
      id.append(make('small', t('afterLoad') + ' · ' + check.afterLoad.join(' → ')));
    header.append(make('span', statusLabel(check.status), 'badge ' + check.status), id);
    card.append(header, make('p', reason(check), 'reason'));
    if (check.preexisting?.length) {
      const fields = check.preexisting.map((k) =>
        watch.length || lang === 'en' ? k : { text: 'testo', choices: 'scelte successive' }[k] || k,
      );
      card.append(make('p', t('prior') + ' · ' + fields.join(', '), 'reason'));
    }
    if (check.fresh || check.restored) {
      const pair = make('div', undefined, 'diff-grid');
      pair.append(
        displayOutcome(t('fresh'), check.fresh, watch),
        displayOutcome(t('restored'), check.restored, watch),
      );
      card.append(pair);
    }
    card.open = open[i] ?? i === 0;
    return card;
  });
  $('checks').replaceChildren(...cards);
  $('more').hidden = visible.length <= pageSize;
}
function getRoute() {
  return $('route')
    .value.split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
}
async function run(kind) {
  if (pending || reads.size) return;
  const route = getRoute();
  const before = $('before').value;
  if (!before.trim()) {
    info('fillStory', true);
    $('before').focus();
    return;
  }
  if (kind === 'compare' && !$('after').value.trim()) {
    info('fillAfter', true);
    $('after').focus();
    return;
  }
  const options = {
    watch: $('watch')
      .value.split(',')
      .map((x) => x.trim())
      .filter(Boolean),
    maxChecks: Number($('budget').value),
    follow: Number($('follow').value),
    ...(actualSave || route.length ? { route } : { maxDepth: Number($('depth').value) }),
  };
  if (kind === 'compare') invalidate();
  const input =
    kind === 'capture'
      ? { before, route }
      : { before, after: $('after').value, save: actualSave, options };
  const task = job(kind, input);
  pending = task;
  busy();
  info(kind === 'capture' ? 'captureWait' : 'wait');
  try {
    const value = await task.promise;
    if (pending !== task) return;
    if (kind === 'capture') {
      download('branchline-test-save.json', value);
      info('captured');
    } else {
      currentReport = value;
      filter = 'all';
      pageSize = 25;
      info();
      renderResults();
      $('report-heading').focus({ preventScroll: true });
      $('results').scrollIntoView({ block: 'start' });
    }
  } catch (error) {
    if (pending === task) info(error.feedbackKey || '', true, error.message);
  } finally {
    if (pending === task) {
      pending = undefined;
      busy();
    }
  }
}
function setLanguage(next) {
  lang = next;
  document.documentElement.lang = lang;
  document.title = t('title');
  for (const el of all('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of all('[data-lang]')) el.setAttribute('aria-pressed', String(el.dataset.lang === lang));
  $('nav').setAttribute('aria-label', t('workspace'));
  $('filters').setAttribute('aria-label', t('filtered'));
  document.querySelector('.lang').setAttribute('aria-label', t('language'));
  drawDemo();
  updateOptions();
  renderFeedback();
  renderResults(true);
}
$('logo').src = data.mark;
$('licenses').textContent = data.licenses;
$('about').onclick = () => $('guide').showModal();
$('close').onclick = () => $('guide').close();
$('open-order').onclick = () => {
  const now = $('order-view').hidden;
  $('order-view').hidden = !now;
  $('open-order').setAttribute('aria-expanded', String(now));
};
for (const el of all('[data-lang]')) el.onclick = () => setLanguage(el.dataset.lang);
for (const el of all('[data-key]'))
  el.onclick = () => {
    ticket = el.dataset.key;
    triggerDemo();
  };
$('fix').onclick = () => {
  repaired = !repaired;
  triggerDemo();
};
$('load-example').onclick = () => reset(true);
$('load-delayed').onclick = () => {
  if (reset('delayed')) run('compare');
};
$('inspect-demo').onclick = () => {
  if (reset(true)) location.hash = 'compare';
};
$('reset-all').onclick = () => reset(false);
$('choose-save').onclick = () => $('save-file').click();
$('remove-save').onclick = () => {
  reads.delete('save');
  invalidate();
  actualSave = undefined;
  names.save = '';
  updateOptions();
};
$('save-test').onclick = () => run('capture');
$('export').onclick = () => {
  if (currentReport)
    download('ink-branchline-report.json', JSON.stringify(currentReport, null, 2) + '\n');
};
$('more').onclick = () => {
  const firstNew = pageSize;
  pageSize += 25;
  renderResults(true);
  $('checks').children[firstNew]?.querySelector('summary').focus({ preventScroll: true });
};
$('cancel').onclick = () => {
  const message = reads.size ? 'readStopped' : 'stopped';
  reads.clear();
  stopWorker();
  busy();
  info(message);
};
for (const side of [...sides, 'save']) {
  const input = $(side + '-file');
  input.onchange = () => {
    const file = input.files[0];
    input.value = '';
    loadFile(side, file);
  };
}
for (const side of sides) {
  const area = $(side),
    box = area.closest('article');
  box.querySelector('.browse').onclick = () => $(side + '-file').click();
  box.querySelector('.clear').onclick = () => {
    if (!confirmDraft(side, 'clearDraft')) return;
    reads.delete(side);
    invalidate();
    area.value = '';
    names[side] = '';
    updateOptions();
    area.focus();
  };
  box.ondragover = (e) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    box.classList.add('drop');
  };
  box.ondragleave = () => box.classList.remove('drop');
  box.ondrop = (e) => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    box.classList.remove('drop');
    if (e.dataTransfer.files.length !== 1) {
      info('oneFile', true);
      return;
    }
    loadFile(side, e.dataTransfer.files[0]);
  };
}
$('form').oninput = (e) => {
  if (e.target.type === 'file') return;
  const id = e.target.id;
  if (sides.includes(id)) {
    reads.delete(id);
    names[id] = '';
  }
  invalidate();
  updateOptions();
};
// Number inputs hidden by a closed details element cannot receive the
// browser's validation focus. Reveal the first invalid field before focus.
$('form').addEventListener(
  'invalid',
  (e) => {
    e.preventDefault();
    if (e.target !== $('form').querySelector('input:invalid, textarea:invalid')) return;
    const container = e.target.closest('details');
    if (container) container.open = true;
    info(
      {
        before: 'fillStory',
        after: 'fillAfter',
        depth: 'invalidDepth',
        follow: 'invalidFollow',
        budget: 'invalidBudget',
      }[e.target.id],
      true,
    );
    e.target.focus();
  },
  true,
);
$('form').onsubmit = (e) => {
  e.preventDefault();
  run('compare');
};
$('form').onkeydown = (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault();
    $('form').requestSubmit();
  }
};
window.addEventListener('hashchange', () => go(true));
setLanguage('en');
go(false);
Promise.all(
  [data.after, data.fixed].map(
    (after) =>
      job('compare', { before: data.before, after, options: { watch: ['destination'] } }).promise,
  ),
)
  .then(([after, fixed]) => {
    demoReports = { after, fixed };
    drawDemo();
  })
  .catch((error) => {
    $('ticket-pair').setAttribute('aria-busy', 'false');
    $('decision').textContent = t('failDemo');
    $('diagnosis').textContent = error.message;
    $('fix').disabled = true;
  });
