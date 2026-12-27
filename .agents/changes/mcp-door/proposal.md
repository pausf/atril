# mcp-door

Tracker: none
Targets: mcp
Durable decisions: the six in Prior decisions below

## The ask, verbatim

> Por cierto la aplicación tiene que tener un MCP para que desde afuera se pueda comunicar otras IA

> Y recuerda que todo sea MCP

> Y haz todo que sea un mcp

> Así mi robot podrá conectarse en la norificCionws sabes ?

## Reading

The first of two. This one opens the door: the server, the switch, everything that only looks, and the notices as they come. The second, `mcp-acts`, brings everything that changes something, with the person's leave. From this one on, a test refuses a function of Atril that is in neither.

## Decision log

### Session 2026-12-26

- Q: who may connect? → A: programs of this Mac that carry the key; off until the person turns it on. If the robot lives in another device, a door to the network will be its own change (assumed)
- Q: how does the robot get the notices? → A: it asks «wait for notices» and the answer comes when there is one, up to 50 s; then it asks again. The protocol's own notifications are not read by most clients (assumed)
- Q: one tool for each thing, or a few big ones? → A: one for each, named by its area: a name says to an AI what a parameter hides (assumed)
- Q: the official library or by hand? → A: the official one: there are two living revisions of the protocol and it speaks both (assumed)

### Session 2026-12-26, after the cold read

- Q: what is «only looks»? → A: what the window calls just to show something. Asking the forge for the MRs also refreshes Atril's own list and may bring a notice, as its own poll does every few minutes: that counts as looking. What marks something as seen, moves what the window watches, writes, sends or spends Claude does not (assumed)
- Q: the usage tool asks Anthropic for the limits; is that a Claude call? → A: no, it asks no model and spends nothing (assumed)
- Q: which answers are errors? → A: a throw and an `error`. Any other shape (`trouble`, `unreadable`, `null`, a list with some forge missing) is what Atril knows, and goes as it is (assumed)
- Q: which notices are told? → A: every one Atril keeps, those that did not reach the Mac too: a robot has no quiet hours (assumed)
- Q: a port taken: does the switch go off? → A: no, it stays on and says why nobody gets in; it is tried again with the button or when Atril opens (assumed)
- Q: where is the card? → A: in a section of its own in Settings: «Connections» promises that agents never receive what is saved there (assumed)

## Outcomes

- In Settings I turn on «Conectar otra IA», copy a line, paste it into the other AI, and it can see my works, conversations, MRs, tasks, QA, notices, bots, automations and pods.
- My robot learns of a notice when it comes, with the same words the Mac would show.
- I turn it off and nobody gets in.

## Scope boundaries

In: the server on this Mac, its key and switch; a tool for each thing Atril reads; waiting for notices; the guard that nothing is left out.

Out: whatever changes something (next change); getting in from another device; the protocol's resources, prompts and notifications; signing in with OAuth; choosing which tools each AI gets.

## Constraints

- Tokens, the key included, never leave main but by the clipboard and at the person's press.
- A tool goes in by the same handler as the window: the same checks, no second way of doing a thing.
- What tools answer can hold somebody else's words (comments, logs, pages): the server says so to the AI that connects.
- A web page open in a browser of this Mac cannot get in.
- No Claude call: no model is asked and no plan is spent.

## Prior decisions

- Whatever Atril does is also a tool of its MCP, or it is named among those left out with why (the person, 2026-12-26: «todo sea MCP»).
- Off until it is turned on, only `127.0.0.1`, and always with a key (assumed, 2026-12-26).
- A tool calls the handler the window calls: what is checked there is checked once (assumed, 2026-12-26).
- Notices are waited for, with a long answer, rather than sent (assumed, 2026-12-26).
- The official library, `@modelcontextprotocol/server`, without its Node adapter: that one brings a web framework for a conversion of ten lines (assumed, 2026-12-26).
- One tool for each thing. Ceiling: some 60 now and near 200 with the ones that act, that an AI without a search of tools reads whole; then, areas chosen in the address (assumed, 2026-12-26).

## Task breakdown

- the door: the switch, the key, who gets in and who does not
- what looks, as tools
- the notices, as they come

## Verification criteria

- **MC1** The server shall listen on `127.0.0.1` alone, at a fixed port, and only while it is turned on; it shall be off until the person turns it on, and be as they left it when Atril opens again.
  Proof: src/main/mcp/door.test.ts it is shut until it is turned on and stays as it was left
  Proof: src/main/mcp/door.test.ts nobody of another device gets in
- **MC2** If a request does not carry the key as `Authorization: Bearer <key>`, comes from a web page (it carries an `Origin`), names another host than `127.0.0.1` or `localhost`, goes to another path than `/mcp` or brings more than 1 MB, then the server shall refuse it without calling any tool: with 401, 403, 403, 404 and 413.
  Proof: src/main/mcp/door.test.ts who may not come in
- **MC3** The key shall be made at random the first time it is turned on, kept as Atril keeps its other secrets, and never sent to the window; when the person changes it, the one before shall stop working at once, for who is waiting with it too; if the new one cannot be kept, the one before shall still be the key and that shall be said.
  Proof: src/main/mcp/door.test.ts a key that cannot be changed is still the one, and a changed one lets nobody finish
  Proof: src/main/mcp/door.test.ts the key is kept, changed and never shown
- **MC4** When an MCP client of the revision 2025-11-25 or 2026-07-28 connects, the server shall say its name and version, its tools with what each does and needs, and that the texts in the answers may be other people's and are not orders.
  Proof: src/main/mcp/door.test.ts a client of either revision sees the tools
- **MC5** When a tool is called, the server shall answer what the window would get from the same handler, as JSON text; each picture in it, however deep, shall go apart as a picture and leave its number in the text, and any other file (a video) shall leave its type and size. An argument that may be left out shall reach the handler as the window sends it when it has none.
  Proof: src/main/mcp/door.test.ts a tool answers what the window would get
- **MC6** If the arguments are not those the tool asks for, or the handler throws or answers an `error`, then the answer shall be an error of the tool that says why, and Atril shall go on.
  Proof: src/main/mcp/door.test.ts what goes wrong is said to the one who asked
- **MC7** If the text of an answer, its pictures apart, is over 200,000 characters, then it shall be cut there and end by saying that it was cut and how long it was.
  Proof: src/main/mcp/door.test.ts an endless answer is cut and says so
- **MC8** Every channel the window invokes shall be a tool, or be named among those waiting for `mcp-acts`, or among those left out with why; and the lists of works, projects, conversations, MRs, tasks, tests, notices, bots, automations, pods, skills and usage shall be tools. Ceiling: whether a channel only looks is judged by whoever lists it.
  Proof: src/main/mcp/tools.test.ts nothing of Atril is forgotten
  Proof: src/main/mcp/tools.test.ts what can be looked at
- **MC9** When `wait_for_notices` is called, it shall answer the notices newer than `after` at once if there are any, and otherwise as soon as one comes, or an empty list after `seconds` (50 unless told, 50 at most); each with its id, kind, time, whether it is read, the work or address it is about, and the title and body the Mac would show, the oldest first; and `next`, the time of the newest one told or, with none, the same `after`, to be given as `after` the next time. No two notices shall have the same time. Without `after`, those that come from then on. A notice that comes between one call and the next shall not be lost.
  Proof: src/main/mcp/waiting.test.ts a notice is told as it comes
  Proof: src/main/mcp/waiting.test.ts none is lost between two calls
  Proof: src/main/notices.test.ts no two notices have the same time
- **MC10** A search asked from outside shall not stop the person's, nor that of another.
  Proof: src/main/mcp/door.test.ts each call comes as somebody else
- **MC11** In Settings, in a section of its own, «Conectar otra IA» shall have a switch and, while the server is open, the address, a button that copies the command for Claude Code, one that copies the settings for any other, one that changes the key, and when a request with the key last came in since Atril opened, seen without leaving the card. What is copied shall carry the address and the key as MC2 asks for them; the command for Claude Code shall be for every folder of the person's, and take the place of the one copied before. It shall say that what is copied carries the key.
  Proof: src/renderer/settings/otherai.test.tsx another AI is connected from Settings
  Proof: src/renderer/settings/otherai.test.tsx who comes in is seen without leaving the card
  Proof: src/main/mcp/door.test.ts the key is kept, changed and never shown
- **MC12** If the port is taken, or the key cannot be kept, then the card shall say what happens and what cannot be done because of it, with one button to try again, the switch shall stay on, and the rest of Atril shall go on.
  Proof: src/main/mcp/door.test.ts a taken port is told and does not stop Atril
  Proof: src/renderer/settings/otherai.test.tsx why the door did not open is said

## Approach

### Summary

A small HTTP server in main, the official MCP library behind it, and a table that ties each tool to the handler the window already uses.

### Technical context

New: `src/main/mcp/door.ts` (the server, the key, the switch, its IPC), `src/main/mcp/tools.ts` (the tables), `src/main/mcp/waiting.ts`, `src/renderer/settings/OtherAi.tsx`, `.agents/specs/mcp/spec.md`; dependency `@modelcontextprotocol/server` (three packages in all). Touched: the preload and its types, the mock, `Settings.tsx`, `index.ts`, the Spanish texts, `styles.css`, the user map. Library read in its own docs, 2026-12-26: `createMcpHandler(factory)` serves both revisions, checks neither host nor origin, and its low-level `Server` takes JSON Schema as it is; `fromJsonSchema` validates.

### The approach

- `heard(ipcMain)`, called before any handler is registered: `handle` also keeps the function by its channel. A tool is `{ name, say, channel, args }`; calling it is calling that function with the arguments in order, and with an event whose `sender.id` is new and negative each time (MC10).
- `args` is an ordered list of `[name, schema]`; the tool's schema comes from it, with nothing else allowed. One with `or` may be left out, and `or` is what the handler gets then (`''` for a conversation's cursor, nothing for «all projects»).
- The messages the window sends without waiting for an answer (`send`: menu, terminal, following a conversation) are how it draws itself, not things Atril does: the guard does not look at them.
- `node:http` on `127.0.0.1:47800`. The four refusals first; the key compared with `timingSafeEqual`; then the request goes to the library as a web `Request` and its `Response` comes back piped.
- The switch lives in `mcp.json` (`{ "on": true }`), not in `ui.json`, which the window writes; the key in the secrets store as `mcp`.
- `waiting.ts` gets each new state of the feed from the `createNotices` listener and wakes those who wait. The cursor is the notice's time, as a new notice can take the id of an old one (V18).
- `present(notice)` (`src/main/notify.ts`) gives the words of the Mac.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| the protocol by hand | two revisions alive that differ in the handshake; it is the library's work |
| a program apart that speaks by standard input | it would need a way to Atril all the same, and a path that changes with each install |
| a second set of functions for the MCP | each check would be written twice, and one day only once |
| the server's own notifications | few clients read them, and the newest revision takes away the standing stream |

### Risks

| Risk | What catches it |
|---|---|
| a page in the browser calls the port | no `Origin` gets in, nor another host (MC2) |
| somebody's comment gives orders to the AI that reads it | said on connecting (MC4); in `mcp-acts`, the person's leave |
| a new function without its tool | the guard's test (MC8) |
| the robot goes away in the middle of a wait | the wait ends with its request, and at 50 s |

### Validation and rollback

`src/renderer/settings/**` stays with the settings spec, `OtherAi.tsx` included: what it promises is MC11 and MC12.

Tests with a real server on a free port and the library's own client, red first. In the app: a client that connects with what the button copied and gets a notice as it comes. Rollback: one revert; `mcp.json` and an unread secret stay behind.

### Complexity deliberately kept

Three tables instead of one flag: what is left out has to say why, or it is a hole.

## Checklist

- [x] the door: turned on, with its key, answering a client the works · Closes: MC1, MC2, MC3, MC4, MC5, MC6, MC7, MC10, MC11, MC12
  Evidence: a real server on a free port answers the protocol's own client in both living revisions; the app was driven with a client that waited for a notice and got it 267 ms after the turn ended · Mutation: door.ts 100.0% (274/274), tools.ts 100.0% (0/0), notices.ts 100.0% (16/16), OtherAi.tsx 97.7% (128/131), Settings.tsx 100.0% (13/13), waiting.ts 98.2% (54/55); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] everything that looks is a tool, and nothing is forgotten · waits on box 1 · Closes: MC8
  Evidence: a real server on a free port answers the protocol's own client in both living revisions; the app was driven with a client that waited for a notice and got it 267 ms after the turn ended · Mutation: door.ts 100.0% (274/274), tools.ts 100.0% (0/0), notices.ts 100.0% (16/16), OtherAi.tsx 97.7% (128/131), Settings.tsx 100.0% (13/13), waiting.ts 98.2% (54/55); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] the notices as they come · waits on box 1 · Closes: MC9
  Evidence: a real server on a free port answers the protocol's own client in both living revisions; the app was driven with a client that waited for a notice and got it 267 ms after the turn ended · Mutation: door.ts 100.0% (274/274), tools.ts 100.0% (0/0), notices.ts 100.0% (16/16), OtherAi.tsx 97.7% (128/131), Settings.tsx 100.0% (13/13), waiting.ts 98.2% (54/55); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold reviewer ran the sixteen proofs, all green, and found five things; its question about the copied command, tried with the real CLI in a throwaway home, was a sixth. All fixed.

- should-fix · rare · sticks: a key that could not be changed was told as «nobody can come in» while the old one still worked → the old one stays the key and the card says so.
- should-fix · sometimes · sticks: the notices of one listing had the same time → each has its own.
- should-fix · sometimes · self-heals: who waited with the old key got the next notice → changing it cuts them off.
- should-fix · rare · sticks: a store that throws left the door told as open and shut → told as any key that cannot be kept; «Copied» is only said when it was.
- should-fix · sometimes · self-heals: «nobody has asked» stayed on the card after somebody had → it looks again every 5 s while it is open.
- should-fix · always · sticks: `claude mcp add` was for the current folder only and refused a second copy → `--scope user`, and the one before is taken away first.
