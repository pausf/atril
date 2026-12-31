import { configDefaults, defineConfig } from 'vitest/config'

// W1321: test files that start a real process (tmux, git, node, the hook). They run in `slow`, after the rest;
// `unit` refuses any process start (test/no-spawn.ts), so a file that needs one must be listed here.
export const SLOW = [
  'src/main/automations-script.test.ts',
  'evals/fixtures.test.ts',
  'evals/run.test.ts',
  'scripts/build-libretto-bin.test.ts',
  'src/main/checkpoint-git.test.ts',
  'src/main/named.test.ts',
  'src/main/podchange.test.ts',
  'src/main/podcert.test.ts',
  'src/main/worktrees.test.ts',
  'src/main/checkpoint.test.ts',
  'src/main/close.test.ts',
  'src/main/code.test.ts',
  'src/main/media.test.ts',
  'src/main/open-project.test.ts',
  'scripts/cdp-record.test.ts',
  'scripts/check.test.ts',
  'scripts/land.test.ts',
  'scripts/mutate.test.ts',
  'src/main/activity.test.ts',
  'src/main/agent-hook-background.test.ts',
  'src/main/agent-hook-stop.test.ts',
  'src/main/agent-hook-subagents.test.ts',
  'src/main/agent-hook-test.test.ts',
  'src/main/agent-hook-waits.test.ts',
  'src/main/agent.test.ts',
  'src/main/away.test.ts',
  'src/main/cleanup.test.ts',
  'src/main/compact.test.ts',
  'src/main/flow/boxes.test.ts',
  'src/main/flow/changes.test.ts',
  'src/main/flow/document.test.ts',
  'src/main/flow/quiet.test.ts',
  'src/main/flow/redgreen.test.ts',
  'src/main/flow/report.test.ts',
  'src/main/flow/review.test.ts',
  'src/main/flow/stage.test.ts',
  'src/main/flow/watch.test.ts',
  'src/main/forge/branches.test.ts',
  'src/main/forge/newmr.test.ts',
  'src/main/forge/create.test.ts',
  'src/main/forge/openmr.test.ts',
  'src/main/harness.test.ts',
  'src/main/history.test.ts',
  'src/main/jira/start.test.ts',
  'src/main/libretto-bundle.test.ts',
  'src/main/libretto.test.ts',
  'src/main/login-path.test.ts',
  'src/main/packaging.test.ts',
  'src/main/pause.test.ts',
  'src/main/qa-publish.test.ts',
  'src/main/qa-report.test.ts',
  'src/main/radar.test.ts',
  'src/main/reply.test.ts',
  'src/main/repos.test.ts',
  'src/main/rules.test.ts',
  'src/main/tell-hook.test.ts',
  'src/main/tell.test.ts',
  'src/main/title.test.ts',
  'src/main/run.test.ts',
  'src/main/speccheck.test.ts',
  'src/main/state.test.ts',
  'src/main/status-answers.test.ts',
  'src/main/tune.test.ts',
  'src/main/status-free-text.test.ts',
  'src/main/status-lifecycle.test.ts',
  'src/main/status.test.ts',
  'src/main/stop.test.ts',
  'src/main/subagents.test.ts',
  'src/main/tmux.test.ts',
  'src/main/workspaces.test.ts',
  'test/tmux-leaks.test.ts',
]

// The evals' sample repo and hidden acceptance tests are node:test files for a throwaway repo, not ours;
// bocetos/ is local and can hold whole worktrees of this repo, whose tests are theirs.
const exclude = [...configDefaults.exclude, 'bocetos/**', 'evals/sample/**', 'evals/tasks/**', '.mutation/**']

export default defineConfig({
  test: {
    exclude,
    // ponytail: real git and tmux in tests are slow when the machine is busy; 5 s flaked under load.
    testTimeout: 20_000,
    hookTimeout: 60_000,
    projects: [
      // Measured 17 Dec: the 136 process-free files take 21 s with 8 workers, 27 s with 4; isolate: false broke 7 tests.
      {
        extends: true,
        test: { name: 'unit', exclude: [...exclude, ...SLOW], setupFiles: ['./test/setup.ts', './test/no-spawn.ts'], maxWorkers: 8, sequence: { groupOrder: 0 } }
      },
      // ponytail: ~10 workers each spawning real git/tmux starved one another (2 s tests took 35 s and timed out);
      // 4 keeps the slowest under 15 s. Tests that open a workspace must never touch the real ~/.claude.json (setup.ts).
      { extends: true, test: { name: 'slow', include: SLOW, setupFiles: ['./test/setup.ts'], globalSetup: ['./test/tmux-leaks.ts'], maxWorkers: 4, testTimeout: 60_000, sequence: { groupOrder: 1 } } }
    ]
  }
})
