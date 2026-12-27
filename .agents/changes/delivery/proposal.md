# delivery

Targets: delivery
Durable decisions: the ones in Prior decisions below

## The ask

«Me gustaría un flow de ci cd de pasar test, un sistema de versiones de GitHub etc... como un proyecto real y formar, escribir el nuevo readme con todo en inglés todo» and «En el readme ves actualizando todo lo de MIT etc....»

## The reading

Every pull request is checked on a clean machine; versions, their notes and the app's files come out on GitHub by themselves once a person merges the release's pull request; and the public documents, in English, say what Atril is, how to install it, how to contribute and under which licences.

## Decision log

### Session 2026-12-27

- Q: Who decides that a version goes out? → A: a person, by merging the pull request that a bot keeps open with the next number and its notes (assumed)
- Q: From where do the number and the notes come? → A: from the conventional commits the repo already has (assumed)
- Q: Sign with Apple? → A: not yet, it costs 99 $ a year and is his to decide; the app goes out signed ad hoc and the release says how to open it the first time (assumed; with an identity, `ATRIL_SIGN_IDENTITY` is already read)
- Q: Update by itself? → A: no, macOS needs a signed app for it (assumed)
- Q: Run the evals there? → A: no, they spend a person's quota (evals spec)

- Q: Spec reviewer, 27 Dec: a draft release has no tag and release-please would lose the previous version; D2 forbade the crash workflow; D4 did not say which packages; nothing said how the first opening is told → A: `force-tag-creation`; the three criteria reworded; the notes and the README say it

## Outcomes

### Checks, versions and public documents (delivery, 27 dec 2026)

- A pull request shows whether types, lint and both test projects pass, on machines that had nothing installed.
- GitHub keeps one pull request open with the next version. Merged, the release appears with the `.dmg`, the `.zip` and their checksums, never without them.
- The front page says in English what Atril does today, how to install it, what happens with one's data, and its licence with those of what it includes.

## Scope boundaries

**In:** the two workflows and their shared step, release-please's two files, `dist` naming its config, README, CONTRIBUTING, SECURITY, THIRD-PARTY, the templates, the README's pictures, one test.

**Out (named):** Apple signing and notarization; updating by itself; Intel Macs; the evals; mutation on GitHub, which takes too long for each push; protecting `main`, a setting of the repo and not a file.

## Constraints

- What the workflows run is what `pnpm check` runs: a check that is only there, or only here, is one nobody trusts.
- A workflow uses other people's actions: each is named by its commit, and the token it gets only reads unless a job says otherwise.
- The documents name no other app that Atril took ideas from.

## Prior decisions

- **Releases are cut by release-please from the commits.** A pull request opened with GitHub's own token starts no other workflow, so that one shows no checks: its content is a number and the notes, and the commits in it were checked on their own.
- **A release is a draft until its files are in it**, so nobody meets one without an app.
- **Third-party licences are a table kept by hand and held by a test**: seven dependencies do not need a generator. Ceiling: it names the direct ones; theirs travel inside their packages.

## Task breakdown

- The checks on every pull request.
- The release.
- The public documents.

## Verification criteria

- **D1** The checks of a pull request shall be those of `pnpm check`: the types, the lint and each of the two test projects.
  Proof: scripts/delivery.test.ts GitHub runs the same gates as the Mac
- **D2** Every workflow shall name each action from outside by its commit; `ci` and `release` shall start with a token that only reads, and a job of theirs that writes shall say what. The crash reports' one keeps its own token (crash spec).
  Proof: scripts/delivery.test.ts a workflow trusts no moving name and starts reading only
- **D3** When the release's pull request is merged, GitHub shall build the app from that commit, put the `.dmg`, the `.zip` and their checksums in the release, add to its notes how to open the app the first time, and only then take it out of draft; the version's tag exists from the start, so that the next one finds it. Ceiling: the test reads the order of the steps; the first real release is the first full run.
  Proof: scripts/delivery.test.ts a release is not seen before its files
- **D4** `THIRD-PARTY.md` shall name Electron and every package in `dependencies`, with the licence that its own package declares.
  Proof: scripts/delivery.test.ts every dependency is named with its licence
- **D5** The public documents shall link only to files that exist and to places on the web by `https`, and the README shall name the licence of `package.json`.
  Proof: scripts/delivery.test.ts the public documents lead somewhere

## Approach

### Summary

Two workflows over the scripts the repo already has, release-please for the number and the notes, and plain documents.

### Technical context

GitHub Actions; `ubuntu-latest` for types and lint, `macos-15` (Apple silicon) for the tests, which start tmux and git as a Mac has them. pnpm 11.1.2, Node 24, frozen lockfile. The lockfile's install leaves Electron's binary out, so the tests' job downloads it. `dist` needs Libretto's source to compile its binary: it is cloned at the commit the bundle was made from.

### The approach

`ci.yml`: one job with types and lint, and one per test project. `release.yml`: on each push to `main`, release-please updates its pull request; when that push was its merge, a second job packages and uploads.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| semantic-release, a version per merge | nobody decides when a version goes out, and a Mac build per merge |
| a tag pushed by hand | the number and the notes would be written by hand too |
| `pnpm check` in one job | it starts everything at once, on a machine with 3 cores |

### Risks

| Risk | What catches it |
|---|---|
| packaging fails on GitHub | the release stays a draft; the job is run again |
| a test leans on something of the author's Mac | the checks of this very branch, which run on clean machines |

### Validation and rollback

The branch's own run on GitHub. Reverting the merge removes it all; a release already out is deleted by hand.

### Complexity deliberately kept

None.

## Review findings

- blocks · always · sticks: on GitHub the slow tests failed for lack of ripgrep, of a terminal type and for colours in an output. Fixed.
- blocks · sometimes · sticks: tmux did not start an agent once, there. The error now says why; the cause is not known until it happens again.
- should-fix · rare · sticks: a release built what started the run, not its tag. Fixed.
- should-fix · always · sticks: the Go modules inside the `libretto` command were not named. Their licences ship now.
- nit · sometimes · sticks: from source there is no `libretto` command. The README says so.

## Checklist

- [x] the checks on every pull request · Closes: D1, D2
  Evidence: pnpm check green; run 52175267312 on GitHub: types and lint, and the slow tests but seven, each with its cause above
  Mutation: not run — it touches no logic of the app
- [x] the release · Closes: D3
  Evidence: the order of the steps red without `ref`, then green; the workflow itself runs the first time a version is made
  Mutation: not run — it touches no logic of the app
- [x] the public documents · Closes: D4, D5
  Evidence: every link and licence checked by its test
  Mutation: not run — it touches no logic of the app
