import {
  atRoute,
  inputText,
  locate,
  menu,
  openStory,
  play,
  prepareStory,
  readSave,
  restore,
} from './ink.js';

function strings(value, name) {
  if (!Array.isArray(value) || value.some((x) => typeof x !== 'string' || !x.trim())) {
    throw new TypeError(name + ' must be an array of non-empty strings.');
  }
  return value.map((x) => x.trim().normalize('NFC'));
}

function bounded(value, name, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(name + ' must be an integer from ' + min + ' to ' + max + '.');
  }
  return value;
}

function readOptions(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new TypeError('Expected an options object.');
  for (const key of Object.keys(raw)) {
    if (!['watch', 'route', 'maxDepth', 'maxChecks', 'follow'].includes(key))
      throw new Error('Unknown option: ' + key);
  }
  const watch = [...new Set(strings(raw.watch ?? [], 'watch'))];
  if (watch.length > 32 || watch.some((k) => !/^[\p{L}_][\p{L}\p{N}_]*$/u.test(k))) {
    throw new Error('Watch up to 32 simple Ink global variable names.');
  }
  const route = raw.route === undefined ? undefined : strings(raw.route, 'route');
  if (route && route.length > 100) throw new RangeError('Route exceeds 100 steps.');
  return {
    watch,
    route,
    maxDepth: bounded(raw.maxDepth ?? 2, 'maxDepth', 0, 12),
    maxChecks: bounded(raw.maxChecks ?? 40, 'maxChecks', 1, 1000),
    follow: bounded(raw.follow ?? 0, 'follow', 0, 6),
  };
}

function selectorOf(choice) {
  if (choice.tagged) return choice.id;
  return choice.label.startsWith('#id:') ? null : choice.label;
}

function distinction(a, b, watch) {
  const differs = (x, y) => JSON.stringify(x) !== JSON.stringify(y);
  if (watch.length) return watch.filter((key) => differs(a.values[key], b.values[key]));
  return [...(a.text !== b.text ? ['text'] : []), ...(differs(a.choices, b.choices) ? ['choices'] : [])];
}

function sameMenu(a, b) {
  return (
    a.length === b.length &&
    a.every(
      (choice, n) => choice.label === b[n].label && choice.id === b[n].id && choice.path === b[n].path,
    )
  );
}

// An explicit ID owns its match before a plain label is considered. This
// prevents one renamed action from standing in for two previous choices.
function pairMenus(oldMenu, freshMenu) {
  const taken = new Set();
  const pairs = new Map();
  for (const tagged of [true, false]) {
    for (const pick of oldMenu) {
      if (pick.tagged !== tagged) continue;
      const key = selectorOf(pick);
      if (!key || !locate(oldMenu, key)) continue;
      const other = locate(freshMenu, key);
      if (!other || taken.has(other.index)) continue;
      if (
        !tagged &&
        other.tagged &&
        (!other.id || !locate(freshMenu, other.id) || oldMenu.some((c) => c.id === other.id))
      )
        continue;
      pairs.set(pick.index, other);
      taken.add(other.index);
    }
  }
  // An old label can be reused by an entirely new action after a tagged
  // rename. Only unpaired originals can explain an unmatched new option.
  const extra = freshMenu.filter(
    (c) =>
      !taken.has(c.index) &&
      !oldMenu.some((p) => !pairs.has(p.index) && ((p.id && p.id === c.id) || p.label === c.label)),
  );
  return { pairs, extra };
}

function atCheckpoint(before, after, route, saved) {
  const seed = saved?.seed;
  const previous = atRoute(before, [], seed);
  const current = atRoute(after, [], seed);
  const canonical = [];
  for (const [i, step] of route.entries()) {
    const old = menu(previous);
    const pick = locate(old, step);
    const next = pick && pairMenus(old, menu(current)).pairs.get(pick.index);
    if (!next) throw new Error('Route step ' + (i + 1) + ' is missing or ambiguous.');
    canonical.push(selectorOf(pick));
    play(previous, pick, []);
    play(current, next, []);
  }
  const oldMenu = menu(previous);
  if (!oldMenu.length) throw new Error('No visible choices at the requested checkpoint.');
  const state = saved ? saved.text : previous.state.ToJson();
  if (saved && !sameMenu(oldMenu, menu(restore(before, state)))) {
    throw new Error('Save does not match the previous menu. Check the original story and route.');
  }
  const freshMenu = menu(current);
  // If the updated story ends here, list each lost action by its old name.
  // Loading a no-longer-addressable frame would hide that useful evidence.
  if (!freshMenu.length) return { oldMenu, freshMenu, state, canonical };
  const resumedMenu = menu(restore(after, state));
  if (!sameMenu(oldMenu, resumedMenu)) {
    throw new Error('Restoring changed the available menu. Inspect the saved choices.');
  }
  return { oldMenu, freshMenu, state, canonical };
}

// Keep the initial checkpoint fixed. Replaying a suffix from the same raw
// state lets us catch errors which only become visible several clicks later.
function playThrough(story, selectors) {
  for (const selector of selectors) {
    const pick = locate(menu(story), selector);
    if (!pick) throw new Error('Choice identity could not be reproduced.');
    play(story, pick, []);
  }
  return story;
}

function openPair(story, checkpoint, afterLoad, seed) {
  return {
    fresh: playThrough(atRoute(story, checkpoint.canonical, seed), afterLoad),
    restored: playThrough(restore(story, checkpoint.state), afterLoad),
  };
}

function act(run, key, watch) {
  const choice = locate(menu(run), key);
  if (!choice) throw new Error('Choice identity could not be reproduced.');
  return play(run, choice, watch);
}

// Check each observation independently. An existing inventory difference
// must not mask a newly changed destination. Adding a new watched global
// must not turn a pre-existing difference into an apparent regression.
function baseline(oldStory, checkpoint, saved, afterLoad, key, watch, differences, notices) {
  const old = openPair(oldStory, checkpoint, afterLoad, saved.seed);
  const common = watch.filter((name) => old.fresh.variablesState.GlobalVariableExistsWithName(name));
  if (common.length !== watch.length) {
    notices.add('A watched variable is new. Could not check its value in the previous story.');
  }
  if (watch.length && !common.length) return [];
  const previous = distinction(act(old.fresh, key, common), act(old.restored, key, common), common);
  return differences.filter((name) => previous.includes(name));
}

function observe({ oldStory, newStory, saved, checkpoint, afterLoad, base, watch, notices }) {
  let fresh = null;
  let restored = null;
  let differences = [];
  try {
    const replay = openPair(newStory, checkpoint, afterLoad, saved?.seed);
    fresh = act(replay.fresh, base.selector, watch);
    restored = act(replay.restored, base.selector, watch);
    differences = distinction(fresh, restored, watch);
    const row = { ...base, fresh, restored, differences };
    if (!differences.length) {
      return {
        ...row,
        status: 'match',
        reason: watch.length ? 'Watched values agree.' : 'Text and next choices agree.',
      };
    }
    if (saved) {
      const prior = baseline(
        oldStory,
        checkpoint,
        saved,
        afterLoad,
        base.selector,
        watch,
        differences,
        notices,
      );
      if (prior.length) row.preexisting = prior;
      if (prior.length === differences.length) {
        return {
          ...row,
          status: 'review',
          reason:
            'The previous story already differs with this save. Verify the route and saved variables.',
        };
      }
    }
    return {
      ...row,
      status: 'diverged',
      reason: 'Different ' + (watch.length ? 'value for ' : '') + differences.join(', ') + '.',
    };
  } catch (error) {
    return { ...base, status: 'review', reason: error.message, fresh, restored, differences };
  }
}

/**
 * Compare what the same visible action does in the updated story, entered
 * fresh and resumed from the previous story. This does not migrate saves.
 * Use a worker for a hard wall-clock limit, as both shipped front ends do.
 */
export function compareStories({ before, after, save, options } = {}) {
  const { watch, route, maxDepth, maxChecks, follow } = readOptions(options);
  const notices = new Set();
  const saved = readSave(save);
  const oldStory = prepareStory(before, 'Previous', notices);
  const newStory = prepareStory(after, 'Updated', notices);
  const initial = openStory(newStory);
  for (const key of watch) {
    if (!initial.variablesState.GlobalVariableExistsWithName(key)) {
      throw new Error('Unknown watched variable "' + key + '" in the updated story.');
    }
  }
  const targeted = route !== undefined || saved !== null;
  const queue = [route ?? []];
  const checks = [];
  let menus = 0;
  let truncated = false;
  let atBoundary = false;
  const review = (via, choice, reason, extra = {}) =>
    checks.push({
      status: 'review',
      route: via,
      choice,
      reason,
      fresh: null,
      restored: null,
      differences: [],
      ...extra,
    });
  // Store only selectors in the queue. Each path is replayed independently,
  // so an earlier check cannot leak variables or visit counts into a later one.
  outer: while (queue.length) {
    if (checks.length >= maxChecks) {
      truncated = true;
      break;
    }
    const via = queue.shift();
    let checkpoint;
    try {
      checkpoint = atCheckpoint(oldStory, newStory, via, saved);
    } catch (error) {
      review(via, '(checkpoint)', error.message);
      continue;
    }
    // Each queue entry below is a path since THIS restore. It is independent
    // of via, the path to the checkpoint in the old release.
    const continuations = [[]];
    while (continuations.length) {
      if (checks.length >= maxChecks) {
        truncated = true;
        break outer;
      }
      const afterLoad = continuations.shift();
      const following = afterLoad.length > 0;
      const location = following ? { afterLoad } : {};
      let { oldMenu, freshMenu } = checkpoint;
      if (following) {
        try {
          const loaded = openPair(newStory, checkpoint, afterLoad, saved?.seed);
          oldMenu = menu(loaded.restored);
          freshMenu = menu(loaded.fresh);
        } catch (error) {
          review(via, '(checkpoint)', error.message, location);
          continue;
        }
      }
      menus++;
      const { pairs, extra: added } = pairMenus(oldMenu, freshMenu);
      if (added.length && !following && notices.size < 60) {
        notices.add(
          'New menu options outside the old save at ' +
            (via.length ? via.join(' → ') : 'the start') +
            ': ' +
            added.map((c) => c.label).join(', '),
        );
      }
      for (const pick of oldMenu) {
        if (checks.length >= maxChecks) {
          truncated = true;
          break outer;
        }
        const key = selectorOf(pick);
        const base = {
          route: via,
          ...location,
          choice: pick.label || '(unnamed choice)',
          selector: key,
        };
        if (!key || !locate(oldMenu, key)) {
          review(
            via,
            base.choice,
            'Previous choice is ambiguous. Use a unique #id: tag on each choice.',
            base,
          );
          continue;
        }
        if (!pairs.has(pick.index)) {
          review(
            via,
            base.choice,
            'Choice is missing or ambiguous in the updated menu. Check its label or #id: tag.',
            base,
          );
          continue;
        }
        const row = observe({ oldStory, newStory, saved, checkpoint, afterLoad, base, watch, notices });
        checks.push(row);
        if (
          row.status === 'match' &&
          afterLoad.length < follow &&
          (row.fresh.choices.length || row.restored.choices.length)
        ) {
          if (continuations.length < maxChecks) continuations.push([...afterLoad, key]);
          else truncated = true;
        }
        // Only the first click at this checkpoint creates candidate saves
        // for the next depth. Never use an updated run as the previous build.
        if (following || targeted || row.status === 'review') continue;
        try {
          const next = restore(oldStory, checkpoint.state);
          const previousOutcome = act(next, key, []);
          if (!previousOutcome.choices.length) continue;
          if (via.length === maxDepth) atBoundary = true;
          else if (queue.length < maxChecks) queue.push([...via, key]);
          else truncated = true;
        } catch (error) {
          row.reason += ' Cannot explore further: ' + error.message;
          if (row.status === 'match') row.status = 'review';
        }
      }
      // In watch mode text and labels are intentionally ignored. A branch
      // reachable on only one side still prevents a requested continuation.
      if (following)
        for (const pick of added) {
          if (checks.length >= maxChecks) {
            truncated = true;
            break outer;
          }
          review(
            via,
            pick.label || '(unnamed choice)',
            'A fresh action is unavailable after loading the save.',
            { ...location, selector: selectorOf(pick) },
          );
        }
    }
  }
  if (atBoundary) notices.add('More menus exist beyond the requested depth of ' + maxDepth + '.');
  if (truncated) notices.add('Check budget reached. Some in-scope choices were not compared.');
  const count = (status) => checks.filter((c) => c.status === status).length;
  const summary = {
    checked: checks.length,
    matched: count('match'),
    diverged: count('diverged'),
    review: count('review'),
    menus,
    truncated,
  };
  return {
    schemaVersion: 1,
    status: summary.diverged
      ? 'diverged'
      : summary.review || truncated || !checks.length
        ? 'review'
        : 'match',
    summary,
    watch,
    scope: {
      mode: saved ? 'save' : targeted ? 'route' : 'explore',
      maxChecks,
      maxDepth,
      follow,
      atBoundary,
    },
    checks,
    notices: [...notices],
  };
}

/** Generate an ordinary inkjs save for the supplied route, primarily for tests. */
export function captureSave({ before, route = [] } = {}) {
  const path = readOptions({ route }).route;
  const story = atRoute(prepareStory(before, 'Previous', new Set()), path);
  if (!menu(story).length) throw new Error('No visible choices here. Save at a choice menu.');
  return inputText(story.state.ToJson(), 'Save');
}
