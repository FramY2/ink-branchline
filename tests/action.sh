#!/usr/bin/env bash
set -euo pipefail

# Extract the literal Bash block, including its heredoc, from the composite action.
body=$(awk '
  /^      run: \|$/ { active=1; next }
  active && /^        / { print substr($0, 9); next }
  active && NF { exit }
' action.yml)
[[ -n "$body" ]]

tmp=$(mktemp -d)
trap 'rm -f -- "$tmp/output" "$tmp/calls"; rmdir -- "$tmp/runtime dir" "$tmp"' EXIT
mkdir "$tmp/runtime dir"
export GITHUB_OUTPUT="$tmp/output" CALLS="$tmp/calls" WORKSPACE="$PWD"
export BRANCHLINE_TEMP="$tmp" BRANCHLINE_SOURCE="$PWD"
export BEFORE_FILE='old story.ink' AFTER_FILE='-new.ink'
export MAX_CHECKS=40 TIMEOUT_MS=15000 SAVE_FILE='' SEARCH_DEPTH=0 FOLLOW_STEPS=1
export WATCH_NAMES=$'first\r\n\nsecond' VIA_LABELS='Next choice'

node() {
  if [[ $1 == --input-type=commonjs ]]; then
    echo setup >> "$CALLS"
    if [[ $failure == setup ]]; then return 1; fi
    printf '%s/runtime dir' "$BRANCHLINE_TEMP"
    return 0
  fi
  [[ $PWD == "$WORKSPACE" && $1 == "$BRANCHLINE_TEMP/runtime dir/bin/ink-branchline.mjs" ]] || return 90
  shift
  local expected=(--max-checks=40 --timeout-ms=15000 --depth=0 --follow=1
    --watch=first --watch=second '--via=Next choice' -- 'old story.ink' -new.ink)
  [[ $# == "${#expected[@]}" ]] || return 91
  local arg
  for arg in "${expected[@]}"; do
    [[ $1 == "$arg" ]] || return 92
    shift
  done
  echo comparison >> "$CALLS"
  return "$cli_code"
}

npm() {
  [[ $PWD == "$BRANCHLINE_TEMP/runtime dir" ]] || return 93
  [[ $* == 'ci --ignore-scripts --omit=dev --no-audit --no-fund' ]] || return 94
  echo npm >> "$CALLS"
  if [[ $failure == npm ]]; then return 2; fi
  return 0
}

# Use a fresh shell so errexit works even when the caller captures a failure.
# Disable PATH lookup in the child to prevent accidental real installations.
program="$(declare -f node npm)
PATH=/nonexistent
$body"
check() {
  export failure=$1 cli_code=$2
  local actual=0
  : > "$GITHUB_OUTPUT"
  : > "$CALLS"
  bash --noprofile --norc -ec "$program" || actual=$?
  if [[ $actual != "$3" ]] ||
     ! diff -u <(printf 'status=%s\nexit-code=%s\nphase=%s\n' "$4" "$3" "$5") "$GITHUB_OUTPUT" ||
     ! diff -u <(printf '%s\n' "$6") "$CALLS"; then
    echo "failure=$1 cli=$2 expected exit $3, got $actual" >&2
    exit 1
  fi
}

all=$'setup\nnpm\ncomparison'
check none 0 0 match comparison "$all"
check none 1 1 diverged comparison "$all"
check none 2 2 review comparison "$all"
check none 3 3 error comparison "$all"
check none 77 3 error comparison "$all"
check setup 0 3 error setup setup
check npm 0 3 error setup $'setup\nnpm'
