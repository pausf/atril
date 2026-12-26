# An MR's commits and checks

Tracker: none
Targets: mr
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> peor no veo lo de los comentariod e la gente en la mr etc.. lo detalle sabes como sie stubiera dentro de gitlab o git sbes?
> me gusta el boceto de la mr asi que tira hacia alnte y desarrolla

## Decision log

### Session 2026-12-26
- Q: read them when the MR opens, or when the tab does? → A: when the tab does: most visits need neither, and each is one or two more requests (assumed)
- Q: the log inside Atril, or on the forge? → A: on the forge: a log runs to megabytes and holds things nobody chose to show; «Ver registro» opens that check there (assumed)
- Q: follow a running check by itself? → A: only while its tab is on screen and something still runs, every 15 s (assumed)
- Q: run a failed check again from here? → A: not here: it spends the company's minutes; it can come alone later (assumed)
- Q: keep what a tab read? → A: no: it is read each time it is opened, so it is never old and there is nothing to forget (assumed)
- Q: what a commit's row opens? → A: that commit on the forge; its own code inside Atril waits until somebody misses it (assumed)

## Outcomes

In an MR's page, «Commits» says what was committed, by whom and when, and «Pruebas» says each check, how it went and how long it took, with a way to its log. What failed is on top.

## Scope boundaries

In: two tabs, read on demand, and the link of each row. Out: a commit's own code, logs, running anything again, GitLab's child pipelines, GitHub's old commit statuses, reactions and events.

## Constraints

- The CI state of the row and of the side card stay M4's; these tabs do not recompute it.
- Texts of the forge are data: shown as text, never as markup.

## Prior decisions

- Logs stay on the forge: large, and with whatever the job printed.
- A row's link goes the way of the links in a comment (M63): a web address or nothing.

## Task breakdown

- the commits
- the checks, and following them while they run

## Verification criteria

- **M95** When the window asks `atril:mr:commits(url)` for an MR in main's latest listing, main shall answer `{ commits, more? }`, newest first in the forge's own order, each `{ sha, title, author, at, url }`: `title` the message's first line, `author` the name written in the commit, `at` when it was committed, either empty when the forge does not know it, `url` its page on the forge; from at most three pages of 100 (GitHub `/pulls/:n/commits`, turned round, as it gives the oldest first; GitLab `/merge_requests/:n/commits`), with `more: true` at 250 on GitHub, which gives no more, or with a full third page on GitLab.
  Proof: src/main/forge/checks.test.ts the commits of an mr come newest first
- **M96** When the window asks `atril:mr:checks(url)` for an MR in main's latest listing, main shall answer `{ checks, more? }` from what M4's state comes from, the check runs of the MR's head on GitHub and the jobs of its head pipeline on GitLab, 100 at most, with `more: true` when the forge has others (on GitLab, asking for the next one when a hundred came), and none without a head or a pipeline; each `{ name, group?, state, seconds?, optional?, url }`: `group` the app on GitHub and the stage on GitLab, `optional` when the job may fail, `seconds` only of what has started and ended, `url` its page on the forge. `state` shall be `failed` for M4's failures and GitHub's `startup_failure`; `running` for `in_progress`, `running` and `canceling`; `waiting` for what has yet to start by itself; `passed` for `success`; and `skipped` for anything else: a job started by hand, one that comes after it in a pipeline that it holds (`manual`), and a run waiting for an approval (`waiting`). The order shall be failed, running, waiting, passed, skipped, and inside each the forge's.
  Proof: src/main/forge/checks.test.ts the checks of an mr come with what failed on top
- **M97** The MR page shall have, after «Código», the tabs «Commits» and «Pruebas», each read every time it is opened and with «Volver a comprobar»; the first reading shall say so, and in the ones after it the rows shall stay. An empty one shall say «Esta MR no tiene commits.» or «Esta MR no tiene pruebas.», `more` that they are not all with the way to the forge, and a failed read, in both, the sentence of the MR's page (W150) with the button that fixes it, above the rows there were. An answer for a tab or an MR that is no longer on screen shall be dropped.
  Proof: src/renderer/mr/checks.test.ts the commits and the checks have their tabs
  Proof: src/main/forge/checks.test.ts what cannot be read says why
- **M98** Each commit's row shall show title, author, age and the first seven characters of its sha, and «Ver commit»; each check's row its state in words and colour, its group and name, how long it took, «puede fallar» when `optional`, and «Ver registro». Both buttons shall open that row's `url` in the browser, by the way the links in a comment have (M63).
  Proof: src/renderer/mr/checks.test.ts each row opens its place on the forge
- **M99** While «Pruebas» is on screen, the window is visible and a check runs or waits, the window shall read them again 15 s after the last answer; hidden, it shall not, and shown again it shall read at once; leaving the tab or the MR shall end it. After a failed reading it shall read again only with «Volver a comprobar», the problem's button, or the tab opened again.
  Proof: src/renderer/mr/checks.test.ts what still runs is followed while it is on screen

## Approach

### Summary
One new main file, `src/main/forge/checks.ts`, with two reads, and one renderer file, `src/renderer/mr/Checks.tsx`, with the two tabs.

### Technical context
`page.ts` holds the request, its errors and the redirect rule inside `createPage`; `openmr.ts` and `act.ts` have their own. `serveTalk` registers the channels, since `src/main/index.ts` is at its limit of lines.

### The approach
The requests are `callsTo`'s, of `act.ts`, with its errors. The GitLab pipeline is the MR's `head_pipeline`, as in the listing, then `/projects/:id/pipelines/:p/jobs?per_page=100`; the project's id in a pipeline is its own (`project_id`), a fork's included. Rows are a list; the state is a word and a sign, never only a colour. Following is one timeout, set again after each answer.

### The alternatives it beat
| Considered | Why it lost |
|---|---|
| Bring them with the page | two or three requests more on every opening, for what is looked at now and then |
| Show the log's last lines | megabytes, and whatever the job printed |

### Risks
| Risk | What catches it |
|---|---|
| Names of a job that carry markup | they are text nodes; the test puts one in |
| Too many requests on a long pipeline | one or two each 15 s, only on screen; M99's test |
| A link that is not a web address | the way that comments use refuses it already |

### Validation and rollback
Tests against doubles of both forges, and the real app against our own GitLab. One revert.

### Complexity deliberately kept
None.

## Spec review

One cold reader, 2026-12-26, ten points, all settled above: what each state of the forge becomes, which pipeline, what `more` says, whose name and date, the errors of the checks, the group and the link on GitHub, when each tab reads, and what follows a failure. The two boxes were one use: they are one now.

## Review findings

One cold reader of the work, 2026-12-26: four findings and one question, all fixed.

- A rejection made before its use left the proof of M97 red with its three tests passed: it is made on the call now, and the run is judged by its exit code.
- A hundred jobs that were all of them said that they were not all: the next one is asked for.
- A commit without a known author or committer took the whole tab down.
- Changing MR with an answer on its way, or with something running, had no test.
- What waits for a person was read again every 15 seconds for ever: it is `skipped`.

## Checklist

- [x] the two tabs, read, opened on the forge and followed · Closes: M95, M96, M97, M98, M99
  Evidence: whole unit project 1072 passed on main, then 181 of the forge, MR and recorder tests with the last cases; driven in the real app against a GitLab of our own, counting what it was asked · Mutation: checks.ts 99.5% (205/206), mrs.ts 100.0% (0/0), Checks.tsx 98.6% (146/148), talk.ts 100.0% (2/2), MrPage.tsx 97.4% (38/39); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
