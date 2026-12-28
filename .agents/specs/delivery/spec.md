# Delivery

Governs: .github/workflows/ci.yml .github/workflows/release.yml .github/actions/** .github/ISSUE_TEMPLATE/** .github/pull_request_template.md release-please-config.json .release-please-manifest.json README.md CONTRIBUTING.md SECURITY.md THIRD-PARTY.md docs/** scripts/delivery.test.ts

How Atril is checked, versioned and handed out on GitHub, and what its public documents say.

## Outcomes

### Checks, versions and public documents (delivery, 27 dic 2026)

### Checks, versions and public documents (delivery, 27 dec 2026)

- A pull request shows whether types, lint and both test projects pass, on machines that had nothing installed.
- GitHub keeps one pull request open with the next version. Merged, the release appears with the `.dmg`, the `.zip` and their checksums, never without them.
- The front page says in English what Atril does today, how to install it, what happens with one's data, and its licence with those of what it includes.

### GitHub's checks can be trusted (ci-green, 28 dic 2026)

- A mail about a red check means that a change is wrong.

## Scope boundaries

### Checks, versions and public documents (delivery, 27 dic 2026)

**In:** the two workflows and their shared step, release-please's two files, `dist` naming its config, README, CONTRIBUTING, SECURITY, THIRD-PARTY, the templates, the README's pictures, one test.

**Out (named):** Apple signing and notarization; updating by itself; Intel Macs; the evals; mutation on GitHub, which takes too long for each push; protecting `main`, a setting of the repo and not a file.

### GitHub's checks can be trusted (ci-green, 28 dic 2026)

**In:** `ci.yml`, the README's badge, the time to judge a command, starting an agent on a busy Mac.

**Out (named):** the release's build, that needs a Mac; protecting `main`, a setting of the repo.

## Constraints

### Checks, versions and public documents (delivery, 27 dic 2026)

- What the workflows run is what `pnpm check` runs: a check that is only there, or only here, is one nobody trusts.
- A workflow uses other people's actions: each is named by its commit, and the token it gets only reads unless a job says otherwise.
- The documents name no other app that Atril took ideas from.

### GitHub's checks can be trusted (ci-green, 28 dic 2026)

- No test is taken out nor its limit raised to get a green.

## Prior decisions

### Checks, versions and public documents (delivery, 27 dic 2026)

- **Releases are cut by release-please from the commits.** A pull request opened with GitHub's own token starts no other workflow, so that one shows no checks: its content is a number and the notes, and the commits in it were checked on their own.
- **A release is a draft until its files are in it**, so nobody meets one without an app.
- **Third-party licences are a table kept by hand and held by a test**: seven dependencies do not need a generator. Ceiling: it names the direct ones; theirs travel inside their packages.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| semantic-release, a version per merge | nobody decides when a version goes out, and a Mac build per merge |
| a tag pushed by hand | the number and the notes would be written by hand too |
| `pnpm check` in one job | it starts everything at once, on a machine with 3 cores |

#### Decision log, answers as given (2026-12-27)

- Q: Who decides that a version goes out? → A: a person, by merging the pull request that a bot keeps open with the next number and its notes (assumed)
- Q: From where do the number and the notes come? → A: from the conventional commits the repo already has (assumed)
- Q: Sign with Apple? → A: not yet, it costs 99 $ a year and is his to decide; the app goes out signed ad hoc and the release says how to open it the first time (assumed; with an identity, `ATRIL_SIGN_IDENTITY` is already read)
- Q: Update by itself? → A: no, macOS needs a signed app for it (assumed)
- Q: Run the evals there? → A: no, they spend a person's quota (evals spec)

- Q: Spec reviewer, 27 Dec: a draft release has no tag and release-please would lose the previous version; D2 forbade the crash workflow; D4 did not say which packages; nothing said how the first opening is told → A: `force-tag-creation`; the three criteria reworded; the notes and the README say it

### GitHub's checks can be trusted (ci-green, 28 dic 2026)

- **The checks run on Linux, once for each pull request.** A Mac on GitHub is what the tests imitate, but often there is none, and a job given up is a red like any other. Ceiling: what only happens on a Mac is seen by the gates of the person's own, before the push; on GitHub it is seen when the release is built.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Asking for a Mac again when it does not come | GitHub has no such setting for a job that never began |
| Only the Mac's own gates, with no `ci` | someone else's pull request would show nothing |

#### Decision log, answers as given (2026-12-28)

- Q: Turn the mails off, or make the checks right? → A: make them right; a red has to mean something (assumed)
- Q: On what machines? → A: Linux, which GitHub always has; the Mac's own run stays in the gates before each push (assumed)
- Q: Again on `main`? → A: no, only on the pull request, and it is not merged until they are green; whoever merges looks, and nothing in the repo holds it while `main` is not protected (assumed)

## Task breakdown

## Verification criteria

### Checks, versions and public documents (delivery, 27 dic 2026)

- **D1** The checks of a pull request shall be those of `pnpm check`: the types, the lint and each of the two test projects; they shall run once for each pull request, not again on `main`, and on Linux machines.
  Proof: scripts/delivery.test.ts GitHub runs the same gates as the Mac
- **D2** Every workflow shall name each action from outside by its commit; `ci` and `release` shall start with a token that only reads, and a job of theirs that writes shall say what. The crash reports' one keeps its own token (crash spec).
  Proof: scripts/delivery.test.ts a workflow trusts no moving name and starts reading only
- **D3** When the release's pull request is merged, GitHub shall build the app from that commit, put the `.dmg`, the `.zip` and their checksums in the release, add to its notes how to open the app the first time, and only then take it out of draft; the version's tag exists from the start, so that the next one finds it. Ceiling: the test reads the order of the steps; the first real release is the first full run.
  Proof: scripts/delivery.test.ts a release is not seen before its files
- **D4** `THIRD-PARTY.md` shall name Electron and every package in `dependencies`, with the licence that its own package declares.
  Proof: scripts/delivery.test.ts every dependency is named with its licence
- **D5** The public documents shall link only to files that exist and to places on the web by `https`, and the README shall name the licence of `package.json`.
  Proof: scripts/delivery.test.ts the public documents lead somewhere
