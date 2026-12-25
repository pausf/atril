# workspaces

Targets: workspaces

## Verification criteria

- **W1315** (amended) When `pnpm mutate` runs with no files, it shall mutate only non-test `.ts`/`.tsx` files under `src` (not `*.d.ts`, `mockApi.ts`, `test-helpers.ts`, the Spanish catalog `i18n-es.ts`, nor the invented tasks of the photographs `jira/fake.ts`) that still exist, and in them only the lines changed since the merge-base of `HEAD` with `origin/main` (else `main`; with `--base <ref>`, that ref), committed or not; untracked files whole; with `--whole`, the changed files whole; with files named, those files whole.
  Proof: scripts/mutate.test.ts only the changed source lines are mutated
