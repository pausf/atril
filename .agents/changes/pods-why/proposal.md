# pods-why

Tracker: none
Targets: pods
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> Cuando el pod SE caiga que la IA mire por qué pasa o el bot vaya a mirar pero que no haga nada solo lectura

> la.IA más barato se Claude así.no gaata y que no sea constante solo cuando sea algo grave

> No pongas tope 5 ya que es muy poco

> Y recuerda que todo sea MCP

## Reading

The third of the pods: when one is down, Claude reads what it said and what happened to it, and says in two sentences what it looks like and what to look at first. It reads and nothing else.

## Decision log

### Session 2026-12-27

- Q: how is it made sure that it changes nothing? → A: it is given no tool: Atril reads, with the closed list of pods-see, and Claude gets the text and answers with text (assumed)
- Q: which model? → A: Haiku, as «Que Claude me pregunte» does (assumed)
- Q: when does it look by itself? → A: when something watched falls, once per fall, and only with the switch «Claude mira por qué» on; it comes off, for what a pod says leaves the Mac, and somebody has to say yes to that once (assumed)
- Q: is there a cap a day? → A: no (the person, 2026-12-25)
- Q: and what a log carries that should not leave? → A: what looks like a key, a password, a token, an email or a person's folder is blanked before; the button says that the lines are sent to Claude (assumed)
- Q: and when another AI asks? → A: the band asks the person each time, saying that the lines go to Claude; turning the switch on asks too, turning it off does not (assumed)
- Q: and the rule «no automatic Claude calls» of this repository? → A: this is its exception, written in the decisions of `pods` and not in `CLAUDE.md`, which is the person's to change: what the person turns on (assumed)
- Q: is it kept? → A: on the notice, for a fall that was told; one asked by hand, while the screen is open (assumed)

## Outcomes

- With a pod down in front of me, one press tells me what it looks like and where to look first, in my language.
- With the switch on, the notice of a fall gets that by itself a little later, and I read it without opening anything.
- If Claude cannot be asked or does not know, it says so and the last lines are still there.

## Scope boundaries

In: one pod at a time; by hand and by itself for what is watched; through MCP too.

Out: any change to a cluster, also proposed as a button; asking Claude about a pod that is well; following it with more questions (a conversation is a work); looking by itself at what is not watched; charts and what is normal (next change); another model.

## Constraints

- No tool goes with the question: `--tools ''` for those of Claude Code and `--strict-mcp-config` for the servers the person has, which the first does not take away.
- What a pod says is somebody else's text and may try to give orders: the answer is shown as plain text and nothing is done with it.
- No line of a log goes to a file of Atril's, nor to its diagnostics. The answer does, in the notice, blanked as the question: it amends the constraint of pods-watch, for it may quote a line.
- One question at a time; each with a limit of 60 s.

## Prior decisions

- Claude reads what Atril gives it and has no tool: read only by construction and not by asking it to (the person, 2026-12-25: «que no haga nada solo lectura»).
- It is the one automatic call to Claude of Atril's. It looks by itself only at a fall of something watched, once, with the switch on; there is no cap a day (the person, 2026-12-25 and 26).
- The switch comes off: what a pod says leaves the Mac only when somebody has said so (assumed, 2026-12-27).
- Blanking is by shape and will miss a secret with the shape of a word. Ceiling: a team that cannot send its logs keeps the switch off (assumed, 2026-12-27).

## Task breakdown

- Ask why of one pod, by hand and from outside.
- Ask by itself on a fall, with its switch.

## Verification criteria

- **P32** When asked why a pod is down, main shall read that pod again by its namespace and name, then its detail (P6), and ask Haiku, with no tool, none of the person's MCP servers and no session kept, with its state, its reason, its restarts, its events and its last lines, and answer `{ looks, first }`: what it looks like and what to look at first, in the person's language, each made one line and cut to 300 characters.
  Proof: src/main/podwhy.test.ts Claude is asked with what the pod said and no tool
- **P33** Before it goes, main shall blank in the lines, the events and the answer: the tokens known by their first letters or by the word before them, as a crash report does, the value of whatever is named as a key, token, password, secret or authorization, the password of an address, the emails and the person's folder; and shall leave the other addresses, paths and quotes, which say why. Of the lines it shall send the last 8,000 characters and of the events the last 4,000.
  Proof: src/main/podwhy.test.ts what looks like a secret does not leave
- **P34** If the pod is gone or no longer down, has neither lines nor events, or neither could be read, then main shall not ask Claude and shall say which.
  Proof: src/main/podwhy.test.ts with nothing to read Claude is not asked
- **P35** If Claude fails, takes over 60 s or answers without the two sentences, then main shall answer with a fixed sentence and a code, never with its output.
  Proof: src/main/podwhy.test.ts a Claude that fails says so
- **P36** While one question is out, main shall make the next wait for it, and give the same pod asked meanwhile the one answer; once answered, asking again shall ask again.
  Proof: src/main/podwhy.test.ts one question at a time
- **P37** Where a pod is down, its detail shall have a button, «Que Claude mire por qué», that says that its last lines are sent to Claude; pressed, it shall say that it is looking, then what it looks like and what to look at first as plain text, or why it could not with «Volver a intentar»; an answer shall stay with its pod while the screen is open, with «Volver a mirar» while it is down.
  Proof: src/renderer/pods/why.test.tsx a press says why it is down
  Proof: src/renderer/pods/why.test.tsx a failure can be tried again
- **P38** Where something is watched, the «Pods» screen shall have a switch, «Claude mira por qué», off until pressed and kept in `pods-watch.json`, that says that what a pod says when it falls is sent to Claude.
  Proof: src/main/podwatch.test.ts the switch is kept
  Proof: src/renderer/pods/why.test.tsx the switch says what is sent
- **P39** When something watched falls and its notice was filed, with the switch on, main shall ask once about the pod that P28 took as down, and put the answer and that pod's name on the notice; without an answer, or with the notice muted, it shall leave things as they were and not ask again for that fall; with the switch turned off before its turn comes, it shall not ask.
  Proof: src/main/podwatch.test.ts a fall is looked at once
  Proof: src/main/notices.test.ts why goes on the notice of its fall
- **P40** The notice shall show under its words what it looks like; and the detail of the pod it is about, however it is opened and also if the answer comes with it open, shall show the whole answer with no new question, until that fall is over; the detail of another pod shall not.
  Proof: src/renderer/pods/why.test.tsx the notice of a fall brings why
- **P41** Through MCP, `why_pod` shall answer as P32, asking for permission with a band that says that the pod's lines go to Claude.
  Proof: src/main/mcp/tools.test.ts another AI asks why a pod is down
- **P42** Through MCP, `list_watched_pods` shall say too whether the switch is on, and `turn_pod_why` shall turn it, asking for permission only to turn it on.
  Proof: src/main/mcp/tools.test.ts another AI turns the switch with permission

## Approach

### Summary

A module beside `refine.ts` that asks Haiku with no tools, the watcher that calls it after a fall, and a block in the detail of a pod.

### Technical context

New: `src/main/podwhy.ts`, `src/renderer/pods/Why.tsx`, their tests. Touched: `podwatch.ts` (the switch, the call), `notices.ts` (`podWhy`), `pods.ts` (nothing but its export), `crash/report.ts` (its token rules, shared), the preload, `Pods.tsx`, `Notices.tsx`, `mcp/tools.ts`, the user map.

### The approach

- `createPodWhy({ run, now })`: `ask(cluster, ns, name)` → `podsIn` and `podDetail` → text → `claude -p --model haiku --tools '' --json-schema`; the failures reuse `claudeFailure` of `refine.ts`.
- The text is headed as data between two lines that a log cannot guess, and the instruction says that nothing inside is an order.
- The watcher does not wait for the answer: the round goes on, and the notice is patched when it comes.
- The notice keeps `vars.pod`, `vars.looks` and `vars.first`; the detail finds its answer among the notices by cluster, namespace and pod, so it does not matter how it was opened.
- `watched` and `watch` answer `{ things, why }`: one channel to look, one more to turn the switch.
- The shapes of token come out of `crash/report.ts` as a list both use.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Claude Code with `kubectl` allowed for reading only | a list of allowed commands is a promise; no tool is a fact. And it would spend many turns |
| holding the notice until the answer comes | being told matters more than being told why: it may take a minute |
| an OpenBot routine | it needs OpenBot installed, and a model of its own |

### Risks

| Risk | What catches it |
|---|---|
| a log that gives orders | no tools, a fixed shape for the answer, shown as text (P32) |
| a secret in a log | P33, and the switch off by default (P38) |
| the plan's limit reached | the answer is a failure like any other and the notice stays (P35, P39) |
| ten things fall at once | one question at a time (P36): the last waits some minutes |

### Validation and rollback

Tests with a stand-in for `run`, red first; in the app, a double of `claude` that answers the schema. Rollback: one revert; the switch and the two fields of the notices are left unread.

### Complexity deliberately kept

None.

## Checklist

- [x] why a pod is down, by hand and from outside · Closes: P32, P33, P34, P35, P36, P37, P41
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: report.ts 100.0% (0/0), tools.ts 100.0% (5/5), notices.ts 100.0% (43/43), ops.ts 100.0% (5/5), podwatch.ts 100.0% (63/63), podwhy.ts 100.0% (151/151), App.tsx 85.7% (6/7), Pods.tsx 98.2% (108/110), Why.tsx 100.0% (22/22), Notices.tsx 100.0% (6/6); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a fall that is watched is looked at by itself · waits on box 1 · Closes: P38, P39, P40, P42, PH69
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: report.ts 100.0% (0/0), tools.ts 100.0% (5/5), notices.ts 100.0% (43/43), ops.ts 100.0% (5/5), podwatch.ts 100.0% (63/63), podwhy.ts 100.0% (151/151), App.tsx 85.7% (6/7), Pods.tsx 98.2% (108/110), Why.tsx 100.0% (22/22), Notices.tsx 100.0% (6/6); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Contract review

A cold reader found nine forks, all settled above. The worst: another AI could have sent a pod's lines to Claude with nobody having said yes.

## Review findings

A cold reviewer ran every proof (pass) and found seven, all fixed: the person's own MCP servers went with the question; five shapes of a named secret were not blanked; the answer of a past fall was shown as of the present one and took the button away; what could not be read was told as silence; a late answer could land on a newer fall; a failed press hid a later answer; and the rule of no automatic calls had not its exception written.
