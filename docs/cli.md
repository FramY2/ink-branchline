# Check Ink saves from a terminal

Use Node.js 22.14 or newer. From a source checkout, install the locked dependencies and run the two example comparisons.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
node bin/ink-branchline.mjs examples/before.ink examples/after.ink --watch destination
node bin/ink-branchline.mjs examples/before.ink examples/fixed.ink --watch destination
~~~

The first command deliberately exits **1**. Picking **Take the train** sets the destination to **train** in the fresh playthrough and **ferry** after loading the old state. The second command preserves the order of the choices and exits **0**. If the CLI is installed as a package, use **ink-branchline** in place of **node bin/ink-branchline.mjs**.

The checker never writes to the input files. It runs locally and needs no account. A comparison covers the actions it reached under the chosen settings. A matching report does not establish that all possible saves will work.

## Input and scope

Supply two UTF-8 files, the previous story first. Each may be a self-contained Ink source file or a compiled Ink JSON story. Compile multi-file stories first. JavaScript wrappers and host-specific game containers are outside this interface. The size limit is 8 MiB per file, including the optional save.

| Option | Meaning |
| --- | --- |
| --watch NAME | Compare the specified Ink global after the click. Repeat for up to 32 globals. A name missing from the new story is an error. Without this option, compare the emitted text and the ordered labels of the next choices. |
| --depth N | Create test saves at the opening menu and at menus up to N actions away. Zero creates a save only at the opening menu. Default 2, range 0–12. |
| --follow N | After a matching action, compare up to N further choices using the same restored state. Default 0, range 0–6. |
| --max-checks N | Limit all action comparisons, including follow-ups. Default 40, range 1–1000. |
| --via CHOICE | Select one save point reached by choosing this label or #id:tag. Repeat in order for up to 100 steps. Labels match after trimming and Unicode NFC normalization. |
| --save FILE | Load a raw inkjs StoryState JSON file captured at a visible choice. Omit for a generated test save. |
| --timeout-ms N | Wall-clock deadline for the worker, including startup, file reads and compilation. Default 15000, range 1–120000. |
| --json | Emit one compact report on standard output. |
| --help, --version | Show usage or the installed version. |

Use **--depth** for automatic exploration. For a single checkpoint, leave out **--depth** and supply **--via**, **--save**, or both. Route selectors describe how to reach the checkpoint in the previous story. Quote labels containing spaces and tags beginning with a hash. Use the equals form for option values beginning with a hyphen. Put **--** before filenames beginning with a hyphen.

~~~sh
ink-branchline old.json new.json --via "#id:station" --via "Buy a ticket" --watch destination --watch fare
ink-branchline old.json new.json --depth 0 --json > opening-menu.json
~~~

## Catch a difference that appears one click later

Imagine that **Rail** and **Sea** both lead to a screen saying **Next** with just one action, **Continue**. The first click sets a hidden flag. Only the second click reveals **Train** or **Ship**. If the update swapped the choices, both screens can look right after the first click even though the restored story will send the player to the wrong destination.

~~~sh
ink-branchline before.ink after.ink --depth 0 --follow 1
ink-branchline before.ink after.ink --via "#id:station" --follow 1 --max-checks 80
~~~

**Depth** controls how far the checker walks in the previous story before saving. Increasing it creates additional checkpoints. **Follow** controls how far it continues after loading each save. With **--follow 1**, Branchline checks the first click and, if its observations match, one more click without creating an intermediate save. Each branch stops on a difference, a review item, the end of the story or the selected follow limit. Follow-ups share the check budget and timeout. The menu count includes menus examined after loading.

The first example saves only at the opening menu. The second assumes a preceding choice tagged **#id:station**. When the report highlights **Continue**, read **Before save** for the route into the station and **After load** for the choice made since restoring, such as **#id:rail**. If you already know which global controls the destination, you can also watch that variable to catch the change on the first click.

## Supply an existing save

The following JavaScript captures an author-created test save at the opening menu of a compiled story. Keep this state local. Use a disposable fixture rather than a player's private data.

~~~js
import { readFileSync, writeFileSync } from 'node:fs';
import { Story } from 'inkjs';

const story = new Story(readFileSync('old.json', 'utf8').replace(/^\uFEFF/, ''));
story.ContinueMaximally();
if (!story.currentChoices.length) throw new Error('Expected a visible choice.');
writeFileSync('opening.save.json', story.state.ToJson(), { flag: 'wx' });
~~~

~~~sh
ink-branchline old.json new.json --save opening.save.json --watch destination --follow 1
~~~

For a save taken deeper in the story, supply the matching **--via** steps. The saved menu and the fresh comparison point should represent the same moment. The checker verifies the menu against the original story and route. An inconsistent checkpoint needs review. A previous player preference can produce an intentional difference. Review any change with the story author.

If a story calls **SEED_RANDOM** after generating random values, a saved game's current seed may differ from the seed used to enter the story. Replaying from that seed can produce a different menu or earlier values even when the source has not changed. Check the original route and random setup before attributing the result to an update.

## Integrate a report

| Code | Status | Suggested response |
| --- | --- | --- |
| 0 | match | The observations in the requested scope agree. |
| 1 | diverged | Inspect the route and compare the two outcomes. A divergence takes precedence over review items. |
| 2 | review | Inspect an ambiguous, unsupported or incomplete comparison before drawing a conclusion. |
| 3 | error | Fix the arguments, files or runtime limit and retry. |

Plain output previews at most two matching actions, or eight differences and review items. Use **--json** for the complete report within the selected budget. Completed comparisons, including codes 1 and 2, return schemaVersion, status, summary, scope, watch, checks and notices. Each check records the fresh and restored outcomes when available. Option numbers are one-based. Ink path components are shown as supplied by the runtime.

| Check field | Meaning |
| --- | --- |
| route | Steps taken before saving. An empty array identifies the opening menu. |
| afterLoad | Earlier choices since loading the same checkpoint. Omitted on the first click. |
| choice | Action currently being compared, separate from both paths. |
| differences | Observations that differ between fresh and restored runs in the updated story. |
| preexisting | When present, observations that already differed in the previous story with this save. |

For example, a saved VIP player and a fresh regular player may already differ on **vip**. If the update also changes **destination**, the report can list both differences and mark only **vip** as preexisting. Check the destination change first.

In JSON mode, invocation failures return schemaVersion 1, status **error** and an **error** message on standard output. In plain mode, failures go to standard error.

Reports omit the raw save. They can still contain story text, option labels, file paths and watched values. Only use fixtures appropriate for the audience of your CI logs.

## Use the composite GitHub Action

Save the workflow below under `.github/workflows/` in your story repository. Replace the two paths with your previous release and your proposed update. Remove `watch: destination` to compare prose and next choices, or replace it with a global in your story. Story files are resolved relative to the workflow workspace.

To run the example from an Ink Branchline checkout, use `uses: ./` for the comparison step. The included fixture passes. Change **examples/fixed.ink** to **examples/after.ink** to reproduce the regression.

~~~yaml
name: Check Ink saves
on: [pull_request]
permissions:
  contents: read
jobs:
  compare:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: '24'
          package-manager-cache: false
      - name: Compare author fixtures
        id: branchline
        uses: FramY2/ink-branchline@v0.1.0
        with:
          before: examples/before.ink
          after: examples/fixed.ink
          watch: destination
~~~

The action requires Bash, Node and npm. Its inputs mirror the long CLI options except **--json**, **--help** and **--version**. Both **before** and **after** are required. Pass multiple selectors or variables as one entry per line in a YAML block scalar. For example, a different story might use the following inputs.

~~~yaml
with:
  before: fixtures/old.json
  after: fixtures/new.json
  via: |-
    #id:station
    Buy a ticket
  watch: |-
    destination
    fare
  follow: '1'
  max-checks: '40'
  timeout-ms: '15000'
~~~

The action copies its own runtime sources and lockfile to a new directory under the runner's temporary directory. It installs production dependencies there with npm ci, lifecycle scripts disabled. The checkout's node_modules directory is untouched. The comparison runs in the workspace. The action reports **status** and **exit-code** as step outputs, then propagates the comparison exit code. Nonzero codes fail the step by default.

In releases after v0.1.0, a setup failure such as a failed npm ci also reports **status** as `error` and **exit-code** as `3`. The **phase** output is `setup` when the action stopped before the CLI and `comparison` once the CLI was invoked. In v0.1.0, a setup failure ends the step without outputs.

See [GitHub's composite action guide](https://docs.github.com/en/actions/tutorials/create-actions/create-a-composite-action), [action metadata](https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax) and [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/).
