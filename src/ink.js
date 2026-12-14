import { Compiler, Story, InkList } from 'inkjs/full';

// Bound the work inside a single transition. The CLI and web UI also run the
// whole comparison in a disposable worker, including parsing and compilation.
const MAX_SOURCE = 8 * 1024 * 1024;
const MAX_TURNS = 2048;
const MAX_TEXT = 256 * 1024;
const MAX_CHOICES = 2048;
const SEED = 42;

export function inputText(text, name) {
  if (typeof text !== 'string' || !text.trim()) throw new TypeError(name + ' must be non-empty text.');
  if (new TextEncoder().encode(text).length > MAX_SOURCE) throw new RangeError(name + ' exceeds 8 MiB.');
  return text.replace(/^\uFEFF/, '');
}

export function prepareStory(input, side, notices) {
  const text = inputText(input, side + ' story');
  let compiled;
  if (text.trimStart().startsWith('{')) {
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      // A perfectly valid Ink source can begin with a conditional.
      if (/^\s*\{\s*"(?:inkVersion|root|listDefs)"\s*:/.test(text)) {
        throw new Error(side + ' compiled story contains invalid JSON.');
      }
    }
    if (json !== undefined) {
      if (!Number.isInteger(json?.inkVersion) || !Array.isArray(json?.root)) {
        throw new Error(
          side + ' is not compiled Ink JSON. Supply a story, not a save or a JavaScript wrapper.',
        );
      }
      compiled = JSON.stringify(json);
    }
  }
  if (!compiled) {
    const compiler = new Compiler(text);
    try {
      compiled = compiler.Compile().ToJson();
    } catch (error) {
      if (String(error.message).includes('FileHandler')) {
        throw new Error(side + ' uses INCLUDE. Compile the complete story to Ink JSON first.');
      }
      const detail = compiler.errors.slice(0, 3).join(' ').slice(0, 700);
      throw new Error(side + ' could not compile.' + (detail ? ' ' + detail : ' Check the Ink source.'));
    }
    for (const warning of compiler.warnings.slice(0, 5)) {
      notices.add(side + ' compiler: ' + warning.slice(0, 300));
    }
  }
  try {
    new Story(compiled);
  } catch {
    throw new Error(side + ' could not be opened by inkjs. Check the compiled story format.');
  }
  return compiled;
}

export function readSave(input) {
  if (input === undefined) return null;
  const text = inputText(input, 'Save');
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Save is not valid JSON.');
  }
  if (
    !Number.isInteger(raw?.inkSaveVersion) ||
    !Number.isInteger(raw.storySeed) ||
    raw.inkSaveVersion < 8 ||
    raw.inkSaveVersion > 10 ||
    !raw.variablesState
  ) {
    throw new Error('Expected raw Ink state JSON (save versions 8–10), exported at a choice.');
  }
  if (raw.flows && (Object.keys(raw.flows).length !== 1 || raw.currentFlowName !== 'DEFAULT_FLOW')) {
    throw new Error('This checker supports one default Ink flow. Use a single-flow save.');
  }
  return { text, seed: raw.storySeed };
}

export function openStory(compiled, seed = SEED) {
  const story = new Story(compiled);
  story.state.storySeed = seed;
  story.state.previousRandom = 0;
  return story;
}

export function restore(compiled, state) {
  const story = openStory(compiled);
  try {
    story.state.LoadJson(state);
    if (story.hasError || story.hasWarning || story.canContinue) throw new Error();
    // Materialize the visible choices inside the catch boundary. Ink can
    // postpone resolving references until this first read.
    if (!story.currentChoices.length) throw new Error();
  } catch {
    throw new Error(
      'Could not restore a choice menu cleanly. Save at a visible choice in the original story.',
    );
  }
  return story;
}

export function advance(story) {
  let text = '';
  for (let i = 0; story.canContinue; i++) {
    if (i >= MAX_TURNS) throw new Error('Story did not reach a choice within 2,048 lines.');
    try {
      // inkjs uses elapsed wall time. A suspended browser tab or a busy
      // host can exhaust a slice even when the line is cheap to evaluate.
      // Resume the same line without resetting its output or replaying it.
      for (let slice = 0; slice < 4; slice++) {
        story.ContinueAsync(350);
        if (story.asyncContinueComplete) break;
      }
    } catch (error) {
      const unbound = /external function|external binding/i.test(error.message);
      throw new Error(
        unbound
          ? 'Story requires host functions. Use a standalone test story.'
          : 'Ink reported a runtime error or warning. Check the story and its saved paths.',
      );
    }
    if (!story.asyncContinueComplete)
      throw new Error('Ink took too long to finish a line. Check for a loop.');
    if (story.hasError || story.hasWarning) throw new Error('Ink reported a runtime warning.');
    text += story.currentText;
    if (text.length > MAX_TEXT) throw new Error('Over 256 KiB of text before the next choice.');
  }
  return text.replace(/\r\n?/g, '\n').trim();
}

function normalized(label) {
  return label.trim().normalize('NFC');
}

export function menu(story) {
  const choices = story.currentChoices;
  if (choices.length > MAX_CHOICES) throw new Error('More than 2,048 choices in a menu.');
  return choices.map((choice, index) => {
    const tags = (choice.tags ?? []).map(normalized).filter((tag) => /^id:/.test(tag));
    const label = normalized(choice.text);
    return {
      index,
      label,
      path: choice.pathStringOnChoice,
      tagged: tags.length > 0,
      id: tags.length === 1 && tags[0].length > 3 ? '#' + tags[0] : null,
    };
  });
}

// Never use the old position as a fallback for an ambiguous choice.
export function locate(choices, selector) {
  if (!selector) return null;
  const target = normalized(selector);
  const hits = choices.filter((c) => (target.startsWith('#id:') ? c.id === target : c.label === target));
  return hits.length === 1 ? hits[0] : null;
}

function readValue(story, variable) {
  if (!story.variablesState.GlobalVariableExistsWithName(variable)) {
    throw new Error('Unknown watched variable "' + variable + '" in the updated story.');
  }
  const value = story.variablesState.$(variable);
  if (value instanceof InkList) {
    return value.orderedItems.map(({ Key, Value }) => [Key.fullName, Value]);
  }
  if (value !== null && typeof value === 'object' && typeof value.componentsString === 'string') {
    return { target: value.componentsString };
  }
  if (typeof value === 'boolean' || typeof value === 'string' || Number.isFinite(value)) return value;
  throw new Error('Cannot compare the value of "' + variable + '".');
}

export function play(story, choice, watch) {
  try {
    story.ChooseChoiceIndex(choice.index);
  } catch {
    throw new Error('The saved choice cannot be followed in this version.');
  }
  const text = advance(story);
  const next = menu(story);
  return {
    label: choice.label,
    index: choice.index + 1,
    path: choice.path,
    text,
    choices: next.map((c) => c.label),
    values: Object.fromEntries(watch.map((key) => [key, readValue(story, key)])),
  };
}

export function atRoute(compiled, route, seed) {
  const story = openStory(compiled, seed);
  advance(story);
  for (let i = 0; i < route.length; i++) {
    const pick = locate(menu(story), route[i]);
    if (pick === null) throw new Error('Route step ' + (i + 1) + ' is missing or ambiguous.');
    play(story, pick, []);
  }
  return story;
}
