# Ink Branchline

**Does an old save still take the player where they clicked?**

A player saves at the station. Your update swaps two choices. The game still loads, and the button still says **Take the train**. One click later, the player is on a ferry.

Ink Branchline tests this with [inkjs](https://github.com/y-lohse/inkjs). It loads a previous release’s state into the updated story and plays the same action from a fresh start. You can compare the next text and choices, watch specific Ink variables, or keep playing until a later click exposes the difference.

**[Download the offline app](https://github.com/FramY2/ink-branchline/releases/latest/download/Ink-Branchline.html)** · [Watch the 26-second demo](https://github.com/FramY2/ink-branchline/releases/latest/download/Ink-Branchline-X-EN.mp4) · [Get the examples](https://github.com/FramY2/ink-branchline/releases/latest)

[Guida in italiano](docs/it.md) · [CLI and GitHub Action](docs/cli.md) · [Reproducible checks](docs/validation.md)

![Ink Branchline showing the train on a fresh playthrough and the ferry after restoring the old save.](docs/preview.png)

## Try the station in a browser

Download **Ink-Branchline.html** above and open it in a desktop browser. It contains the examples, engine, fonts and illustrations. No account or server is required. English is the default. Choose **IT** for Italian.

1. Choose **Take the train** or **Take the ferry**. Both cards come from running the real example stories.
2. Open **See the Ink paths** to compare targets. For the train, the new game uses `station.0.c-1` while the loaded choice still points to `station.0.c-0`.
3. Click **Restore choice order**. This switches to a third, hand-edited story that keeps the new prose. Both choices now agree. Your files stay untouched.
4. Choose **Open example in checker**, then **Compare saves** to inspect individual checks. **Check your story** also accepts your own text or files.

From this source tree, build the same standalone page with Node.js 22.14 or newer.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
~~~

Open `dist/Ink-Branchline.html`. The checker works offline. Story inputs stay in the tab until you clear them or leave the page. A report can contain story text, labels and watched variables. Review its contents before sharing it.

## Reproduce the regression

Run these from the project root after installing the dependencies. The first command intentionally exits 1. The second exits 0.

~~~sh
node bin/ink-branchline.mjs examples/before.ink examples/after.ink --watch destination
node bin/ink-branchline.mjs examples/before.ink examples/fixed.ink --watch destination
~~~

| Selected action | Fresh update | Update with old save | Same save with order preserved |
| --- | --- | --- | --- |
| Take the train | train | ferry | train |
| Take the ferry | ferry | train | ferry |

**What if the first line is identical?** In [the second example](examples/delayed-before.ink), both players see “Ticket accepted.” The wrong vehicle appears when they choose **Board**. Compare these two commands.

~~~sh
node bin/ink-branchline.mjs examples/delayed-before.ink examples/delayed-after.ink --depth 0
node bin/ink-branchline.mjs examples/delayed-before.ink examples/delayed-after.ink --depth 0 --follow 1
~~~

The first checks the opening actions. The second plays one extra click from the **same loaded state** and finds both swapped destinations. In the browser, open **Check your story** and choose **Try the second click**. That example sets **Save depth** to 0 and **Extra clicks** to 1, and leaves **Watch variables** empty.

## Check your own release

- Use two standalone UTF-8 `.ink` files or compiled Ink JSON stories, up to 8 MiB each. Compile projects with `INCLUDE` before comparing them.
- Let Branchline generate test saves, or supply raw `StoryState.ToJson()` from a visible menu in the previous release. For a later checkpoint, give the steps taken to reach it, one `--via` per choice.
- Assign a unique choice tag such as `* [Take the train #id:train]` to keep a stable identity across renames. This helps the checker pair actions. Ink still follows its own saved target. Untagged choices use unique, case-sensitive text after trimming and Unicode normalization.
- By default each comparison checks the text after the action and the ordered labels of the next choices. With `--watch`, only the requested globals determine equality. Repeat the flag for more than one variable.
- Use `--depth` for where to save in the previous story. Use `--follow` for how many **additional** clicks to try after a match. Each branch stops on a difference or an unresolved choice. The default budget is 40 actions across all checkpoints.

| Exit | Result | Meaning |
| --- | --- | --- |
| 0 | `match` | The selected observations agree within the requested scope. |
| 1 | `diverged` | A fresh run and a restored run disagree. Inspect the two outcomes. |
| 2 | `review` | A choice or checkpoint is ambiguous, a prior difference needs review, or the budget ran out. |
| 3 | `error` | Input, setup or timeout prevented a report. |

For local CI, the repository includes a [composite GitHub Action](action.yml) and a [workflow that exercises it](.github/workflows/check.yml). The [CLI guide](docs/cli.md) covers existing saves, inputs, outputs, timeouts and JSON reports.

## Use the API

~~~js
import { readFileSync } from 'node:fs';
import { captureSave, compareStories } from './src/compare.js';

const before = readFileSync('examples/before.ink', 'utf8');
const after = readFileSync('examples/after.ink', 'utf8');
const save = captureSave({ before });
const report = compareStories({ before, after, save, options: { watch: ['destination'] } });
console.log(report.checks[0].restored.values.destination); // ferry
~~~

The [typed API](src/compare.d.ts) is synchronous. Run it in a worker if you need a wall-clock deadline. The browser and CLI already do so.

## What a result can tell you

A difference is evidence to investigate. A changed inventory, edited story logic or a different route can all be intentional. The checker never migrates state or changes the story. It does not certify every possible save. Host-specific save containers, external game functions and multiple simultaneous Ink flows are outside its scope. A game built with a different runtime needs an integration test in that runtime.

See [the validation notes](docs/validation.md) for a public story example, coverage limits and related tools.

## Develop

~~~sh
npm test
npx playwright install chromium firefox
npm run check
npm run kit
~~~

`npm run check` builds the page and exercises the engine, CLI, offline browser flows and automated accessibility checks. `npm run kit` produces the offline and source archives with SHA-256 checksums. The optional networked `npm run check:public` reads three pinned public Ink sources. It sends no project inputs.

Contributions are welcome. A useful bug report includes two minimal, shareable stories, the exact route, the expected result and the observed result. Use a synthetic save and omit personal player data.

## License

[MIT](LICENSE) for Ink Branchline code, examples and original artwork. [Third-party notices](THIRD_PARTY_NOTICES.md) cover the bundled Ink runtime and fonts.
