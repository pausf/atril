# Atril

Mac app (Electron + TypeScript + React 19, pnpm) that takes each Jira task through the Libretto flow
with Claude Code agents in tmux, and manages GitHub/GitLab MRs. Remote `github.com/pausf/atril`
(public, MIT; git identity `pausf`, noreply email). History lives in `git log` and
`.agents/specs/`, not here. `bocetos/` (design sketches) is local-only and gitignored: the references to it
below point at files on Pau's disk, not in the repo.

## Last landed

`tidy-all-and-repos` (W1436): cards fit

## Next

1. Better than Orca and T3 Code, with Libretto as the harness; three tasks at once without losing focus. In order:
   install and start in 5 minutes (left: publish a `.dmg`); «Por revisar», a finished work on one screen with its proof;
   Libretto easy for someone new; Codex as the only second agent. Ideas: `bocetos/ideas.html`, `bocetos/hallazgos.md`.
2. At the end: end-to-end QA of Atril (real app, fake forges and Jira) and a guided list for Pau (`bocetos/qa-final.html`).

## Untested with real data

- A real forge: listing MRs, a score, Libretto drafts, publishing a draft on its line, merging (GitHub squash, GitLab), GitLab fields (`detailed_merge_status`, `has_conflicts`, `target_branch`), reviewers, old-side threads.
- Crash reports (real GitHub); plugin commands (real `claude` CLI); refine-request (real Claude).
- Claude Code's selector: a typed digit + Enter (quick replies, "Allow" = 1) and Atril's free-text delivery into it (W640, W650); a card answer reading Sent within 4 s (W339); Esc pausing cleanly; "Pick up where you left off." read as a new message; a lens review reading the request as context.
- Live QA with a real agent, browser and emulator (doubles only so far); "Start" sending `/libretto:write-spec <name>`; "Pass to Jira"; "Publish to KEY"; «Split…»; the Jira board; auto mode asking before a push; replying from a Mac notice.
- Fewer go-on cards: real Claude Code honouring `{"decision":"block"}` on Stop and sending `stop_hook_active` and `cwd`; the cap of 5 cutting for real; the last transcript text written before Stop.
- Idle reminder with a real background shell (W600); answered means working (W460): no hook between a permission grant and the end of its tool; what an Escape-deny leaves (W463).
- «Abrir Acceso a Llaveros» (`open -b com.apple.keychainaccess`) and a real rejected-IPC error on screen (W654–W664).
- First steps on an empty Mac: Homebrew's installer, `claude auth login` (W1437–W1439).
- `pnpm dist` and the installed `.dmg` (`bocetos/instalar.html` §4), bundled `libretto`, exec bits.
- The stop before code (W870): the real `review-spec` question at stage `construir` with a «stop…» option; a label in other words is not seen.
- «Compactar» on a real Claude Code: `/compact` typed (W913), the `compact_boundary` line (W910).
- Red/green dots (W1121): a real failed Bash's `is_error` and saved-output file.
- `idle` (W1162): no real hook before a prompt.
- A real MR's «Demo» upload (W1130); a real Claude Code blocking via `hooks/hooks.json` (W1400); a real
  `worktree-cleanup` refusing a locked work (W1416).

## Working rules

- **Only the Libretto flow**, per change. The contract is `.agents/changes/<change>/proposal.md` (Decision
  log, EARS criteria with `Proof:`, Approach, Checklist; other capabilities' deltas in `spec-<cap>.md`). A cold
  spec-reviewer before building; the builder writes tests first, red; then a cold work-reviewer, fixes, lessons; then land.
- **Autonomy:** don't ask; take the recommended option and mark it `(assumed)`. Push only to pausf/atril; that answers record-work's push question.
- **Specs** in `.agents/specs/<capability>/spec.md`: read them before touching code. Read `.agents/lessons.md` too:
  each lesson ends in a `Check:` line (the test, hook or lint that catches it again, or `none — why`).
- **Gates:** `pnpm check` (typecheck, lint, all tests, in parallel) before each commit, behind an `if` that refuses a red
  commit; inner loop `pnpm check:fast` (spawning tests go in `SLOW`, `vitest.config.ts`). The pre-commit
  hook runs typecheck and lint. Logic changes pass `pnpm mutate` (≥ 80% per changed file; survivors killed
  or in `.agents/mutation-allowlist.md`).
- **Enforced, not written:** `.githooks/pre-push` refuses a push that carries a work identifier (the list is
  `~/.config/atril/work-identifiers.txt`, outside the repo: never copy it here; use example names shop-web, WEB, SHOP,
  PF, OPS, acme). `pnpm build` is denied by the PreToolUse guard registered in `.claude/settings.json`.
- rg/fd/eza/bat, not grep/find/ls/cat. Commit messages: `.githooks/commit-msg`.
- Never a folder called `secrets`; never read `~/.atril/secrets.bin`. Tokens live only in main.
- Don't touch Pau's real repos, his default tmux sessions or `~/.claude.json`. Tests use their own tmux socket and a temp `ATRIL_HOME`.
- **Quota:** no automatic Claude calls, on demand only. Subagents scoped, Sonnet for mechanical work, never Fable.
- **Evals:** by hand only, with Pau's go-ahead: `node evals/run.mjs --model <m>` runs the flow headless on 3 fixed tasks and scores each (`.agents/specs/evals/spec.md`); it spends real quota.
- **Each function that lands** is driven in the real app (Playwright) first, then updates `bocetos/novedades.html`
  (section, real photo in `bocetos/novedades/*.png`, history) and `bocetos/fase1-nucleo.html`.
- **Photos:** `ATRIL_HOME=$(mktemp -d) ATRIL_SNAPSHOT=$PWD/bocetos/novedades/x.png ATRIL_SNAPSHOT_VIEW=<view>
  ATRIL_SNAPSHOT_DELAY_MS=6000 pnpm -s dev` in the background; stop it with `pkill -f "$PWD/node_modules"`. Only Atril's
  window, never the whole screen. To drive it: an unlikely `ATRIL_CDP_PORT` and a fresh `ATRIL_LAUNCH_TOKEN` (16–128
  chars `A-Za-z0-9_-`; a busy port makes Atril exit 1), attached only with `attachVerified` (`scripts/cdp-drive.mjs`).
- **Fake `claude`:** Atril puts the login shell's PATH first: launch with `SHELL` at a fake shell whose `-ilc` prepends
  the doubles folder (`fakeShell` in `scripts/cdp-record.mjs`), else the real one spends quota.
- **Recording recipe** (the MR's `## Demo` videos): functional with
  `scripts/cdp-record.mjs` (`launch({ root, seed })`: the setup above, seeding in its header; `record(page, out,
  drive)`: mp4 + gif); terminal of the gates with `libretto proof record --out x.mp4 -- bash -c '…'`.
  Where each screen, shortcut and selector is: `.agents/user-map.md`. `ffprobe` both.
- **Errors:** never a bare "error 500". Say what happened, what you can't do because of it, and one button that fixes
  it (Terminal with the command, token page, Settings, "Check again"); the code only under a folded "See detail". Catalog: `bocetos/errores.html`.
- **Texts** go through `t()`/`useT()`; the key is the English text and its Spanish entry lives in
  `src/preload/i18n-es.ts` (scans S16/S19). **Colours** only as tokens in `:root` and `[data-theme='dark']`.
- **Landing:** `python3 scripts/land.py <change> "<Label>"`, then in the same commit `git rm -r .agents/changes/<change>`,
  `libretto wiki`, `libretto land`. `(amended)` criteria replace the existing one.
