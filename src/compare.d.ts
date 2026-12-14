export type Status = 'match' | 'diverged' | 'review';
export type Observed = string | number | boolean | [string, number][] | { target: string };
export interface Options {
  /** Global variables whose values should agree after the click. An empty list compares text and next labels. */
  watch?: string[];
  /** A path to a particular menu. Use exact choice labels or #id:tags. [] selects the first menu. */
  route?: string[];
  /** Prior choices to walk when exploring. Default 2, range 0–12. */
  maxDepth?: number;
  /** Additional choices to play after a matching action on the same save. Default 0, range 0–6. */
  follow?: number;
  /** Maximum number of comparisons. Default 40, range 1–1000. */
  maxChecks?: number;
}
export interface Outcome {
  label: string;
  /** One-based position in this particular menu. */
  index: number;
  path: string;
  text: string;
  choices: string[];
  values: Record<string, Observed>;
}
export interface Check {
  choice: string;
  selector?: string | null;
  route: string[];
  /** Selectors used since restoring this checkpoint, before the current action. */
  afterLoad?: string[];
  /** Differences already observed with the supplied save in the previous release. */
  preexisting?: string[];
  status: Status;
  reason: string;
  fresh: Outcome | null;
  restored: Outcome | null;
  differences: string[];
}
export interface Report {
  schemaVersion: 1;
  status: Status;
  summary: {
    checked: number;
    matched: number;
    diverged: number;
    review: number;
    menus: number;
    truncated: boolean;
  };
  scope: {
    mode: 'route' | 'save' | 'explore';
    maxChecks: number;
    maxDepth: number;
    follow: number;
    atBoundary: boolean;
  };
  watch: string[];
  checks: Check[];
  notices: string[];
}
export function compareStories(input: {
  before: string;
  after: string;
  save?: string;
  options?: Options;
}): Report;
export function captureSave(input: { before: string; route?: string[] }): string;
