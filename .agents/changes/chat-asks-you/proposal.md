# What it asks you for: a key, or to sign in somewhere

Targets: workspaces
Durable decisions: the four in Prior decisions below

## The ask

"Enséñame cómo quedaría en el chat todo, todas las posibilidades" · "Ok, añádelo para desarrollar" · "Haz esto: el resto de tipos de mensaje del chat" · "Para terminar todo esto, tendrás que hacer la versión 0.4" (Pau, 2026-12-30 and 31), over the sketch's group «Lo que te pide».

## The reading

Some things only the person can give. A key typed in the chat stays for ever in the conversation and goes to Claude; and when a service asks for a sign-in, its address is hidden inside a step. He wants to give both without leaving the chat, and no key in it.

## Decision log

### Session 2026-12-31
- Q: can the card promise that Claude does not see the key, as the sketch has it? → A: no: what the agent runs can read it. It says what is true: that it is kept in the Mac's Keychain and is not in the chat (assumed; if wrong, the promise would be false)
- Q: how does the agent use a key it is not given? → A: it is told a name and the command that reads it, to be used inside the command that needs it (assumed)
- Q: when is a key offered? → A: when the agent asks for one by its name (`STRIPE_SECRET_KEY`), and when what the person is about to send looks like one; never by a word such as «token» alone, which is in half of the messages about a login (assumed)
- Q: is a message with a key in it refused? → A: no: it is said, and the person decides (assumed)
- Q: the sketch's third card, «Give this piece to another agent?» → A: not built: Claude already asks that with a question, which has its card, and its subagents are seen (assumed)
- Q: does «Go on without it» stop the sign-in? → A: it tells the agent; the page's address dies alone (assumed)
- Q (cold reading): how long may a key be? → A: 1 000 characters, printable ASCII without spaces: measured, `security -i` cuts a line at 4 096 bytes and runs the rest as another command (assumed)
- Q (cold reading): what of a key there already with that name? → A: it is said and the person presses to replace it (assumed)
- Q (cold reading): how long does the sign-in's card stay? → A: until the person writes or the agent uses that server: the agent always writes something after asking (assumed)
- Q (cold reading): cards while a permission or a question waits? → A: none: sending would press Escape and deny it (assumed)
- Q (cold reading): the box under the terminal? → A: the notice of a key is there too; the two cards are the chat's (assumed)
- Q (cold reading): conversations without a task and reviews? → A: only the notice: there the agent cannot run the command that reads it (assumed)

## Outcomes

- When the agent asks for a key by its name, one gives it there; it goes to the Keychain and the agent gets only how to read it.
- A key pasted in the message box is noticed before it is sent, and can go to the Keychain instead.
- When a service asks for a sign-in, there is a card with its name, a button that opens its page, and another to go on without it.

## Scope boundaries

In: the chat of a work, on the Mac. Out: the phone; a list of the keys that were kept, or removing them (Keychain Access does both); `.env` files; keys of Atril's own connections, which have their screen; MCP elicitation forms; telling whether the sign-in went well, which the agent says.

## Constraints

- From the moment it is given to be kept, a key is never in a log, an error, an argument of a process of Atril's, a file of Atril's nor a message, and the window forgets it once it is kept. What the agent does with it in its own commands is the agent's.
- What `security` writes is never passed on: it can repeat what it was given.
- Nothing is sent that the person did not press. No Claude is started.
- Only an `https:` address is opened, by main.
- Tests and drives never touch the real Keychain: `security` is a double.
- Texts through `t()`, with their Spanish entry; colours only as tokens.

## Prior decisions

- Keys for the agent go to the person's login Keychain with the service `atril-<NAME>`, and not to Atril's store: the agent's own commands must be able to read them. Ceiling: any program of the person that calls `security` can too, as with every key kept that way.
- What is told of it is what is true: «not in the chat», never «Claude does not see it».
- A key is asked for when the agent writes its name in capitals. Ceiling: one asked for in other words has no card; the person can still paste it and the box will notice the known shapes.
- A sign-in is known by Claude Code's own tool, `mcp__<server>__authenticate`, and the address in its result. Ceiling: another version may call it something else, and then there is no card, and the agent still writes the address.

## Task breakdown

- Keep a key and tell the agent how to read it
- Notice a key about to be sent
- The sign-in's card

## Verification criteria

- **W1938** In a work that is neither a review nor a conversation without a task, while the box takes messages (W1619) and is empty, the agent neither works nor waits with a question or a permission, and the last thing said in the chat, steps and events aside, is a text of the agent, a card over the box shall ask for the first key that text asks for: a name of capitals, digits and low lines with two parts or more, one of them `KEY`, `TOKEN`, `SECRET` or `PASSWORD`, out of fenced code, also inside a list or a quote or never closed, and in the same line and sentence (it ends in `.`, `!` or `?` before a space) as a question mark or one of these whole words, in any case: need, needs, missing, give, set, provide, paste, necesito, necesita, falta, dame, pásame, pon, define. It shall say that the key is kept in the Mac's Keychain and is not in the chat, with a password field labelled with the name, «Save», disabled while the field is blank, and «Not now», that takes the card away for that message, also on coming back to the work, and gives the focus to the box.
  Proof: src/renderer/chat/asks.test.tsx a key the agent asks for is given apart from the chat
  Proof: src/preload/key.test.ts a key is asked for by its name in a sentence that asks
- **W1939** When a key is given, main shall keep it in the login Keychain with the service `atril-<NAME>` and the account `atril`, through the standard input of `security` and never in its arguments, and read it back; it shall refuse a name that has not the shape of W1938, and a key that is not of 1 to 1 000 printable ASCII characters without spaces; where there is one with that name and it was not told to replace it, it shall keep nothing and say so; and it shall answer how it went, with no part of the key nor of what `security` wrote. No tool of the MCP shall keep nor read one.
  Proof: src/main/keys.test.ts a key goes to the Keychain by the standard input
  Proof: src/main/keys.test.ts a name or a key that is none is refused
  Proof: src/main/keys.test.ts one that is there is only replaced when it is said
- **W1940** Once it is kept, the message shall be sent to the agent, with the name and the command that reads it, asking not to print it nor write it in a file; and the card shall go. If it is not kept, the card shall say so, with the key still in its field and nothing sent; if there was one with that name, it shall say so and «Save» shall be «Replace it»; if it is kept and the message does not leave, the message shall be in the box to be sent again, and the card shall go.
  Proof: src/renderer/chat/asks.test.tsx the agent is told how to read it and never the key
- **W1941** While the words of the message box, in the chat or under the terminal, have a key of a known shape, that is one of these beginnings, with no letter, digit, low line nor dash before it, and 16 or more letters, digits, low lines or dashes after it, a line over the box shall say that it looks like a key and that the conversation would keep it, with a field for its name, that has at first the one of its service, and «Keep it in the Keychain»: `sk-ant-` ANTHROPIC_API_KEY, `sk_live_`, `sk_test_`, `rk_live_` and `rk_test_` STRIPE_SECRET_KEY, `ghp_`, `gho_`, `ghs_` and `github_pat_` GITHUB_TOKEN, `glpat-` GITLAB_TOKEN, `xoxb-` and `xoxp-` SLACK_TOKEN, `AIza` GOOGLE_API_KEY, `AKIA` AWS_ACCESS_KEY_ID. With several, the first. Once kept (W1939, and with its refusals as in W1940), how it is read shall be in the place of the key in the words, sending nothing. Sending shall go on being possible; saving those words as a request of one's own (W1485) shall not, while the key is in them.
  Proof: src/renderer/chat/asks.test.tsx a key about to be sent is noticed and can be kept instead
  Proof: src/preload/key.test.ts only what has the shape of a key is one
- **W1942** When a step of the agent is a call of `mcp__<server>__authenticate` that ended well and whose result has an `https:` address, it shall carry the server's name and that address; and in the chat of a work, for the last such step, until the person says something after it or a later step calls another tool of that server, there shall be over the box a card «{server} asks you to sign in», with the host of the address, whole however long, «Sign in», that opens it in the browser through main, and, while the box takes messages and the agent waits with no question nor permission, «Go on without it», that sends the agent a message that says so; refused, the card shall stay and say why. An address of another scheme, or none, has no card.
  Proof: src/main/chat-signin.test.ts a sign-in gives its server and its address
  Proof: src/renderer/chat/asks.test.tsx a service that asks for a sign-in has its card

## Approach

### Summary

A card over the message box for a key, another for a sign-in, and a line when the box holds a key. Main keeps the key with the system's `security`.

### Technical context

`src/main/chat.ts` (steps; `made` of W1937 is the pattern), `src/main/run.ts` (`Runner`, with standard input and `secret`), `src/main/index.ts` (one line that serves), `preload/{api,index}.ts`, `renderer/chat/Chat.tsx`, `components/Composer.tsx`. New: `src/main/keys.ts`, `preload/key.ts`, `renderer/chat/Asks.tsx`. Tests: vitest.

### The approach

- `keys.ts`: `keepKey(name, key, run)` calls `security -i` with `add-generic-password -U -a atril -s atril-NAME -X <hex>` by the standard input: hexadecimal needs no quoting. `security -i` answers 0 also when a line fails, so what was kept is read back and compared; its limit of 4 096 bytes a line is why a key has 1 000 characters at most.
- `key.ts`: `keyAsked(text)` and `keyIn(text)`, pure; `readKey(name)` gives `$(security find-generic-password -s atril-NAME -w)`.
- `Asks.tsx`: `KeyCard` and `SignIn`, drawn by `Chat`, and `KeyLine`, drawn by `Composer`; the message goes by the way of the box. The answer of «Not now» is kept in a map of the module, by work.
- What the agent waits for is told to the chat by the card that already knows it.
- `chat.ts` keeps `signIn: { server, url }` in the step, from the tool's name and its result.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Atril's own store, with a command that gives the key | one more program that gives keys, for what the Mac has |
| An environment variable of the work | the agent would have to be started again, and `env` prints it |
| A tool of the MCP that asks for a key | the works' agents do not have Atril's MCP, and a program would open the card |
| A sentence added to every agent that says how to ask | it changes every conversation for something rare |

### Risks

- The agent prints the key anyway: it is told not to; the card does not promise it.
- A false «looks like a key»: only known beginnings, and it stops nothing.
- The Keychain is locked: macOS asks by itself, and a refusal is said on the card.

### Validation and rollback

Tests first, red. In the real app with a fake `claude` and a fake `security`: the three, at 1440, 1000 and 760 px, in both themes, reading what the fake was given. Not seen with a real service. One revert; the keys that were kept stay in the Keychain.

### Complexity deliberately kept

Reading back what was kept: `security -i` does not say that it failed.

## Checklist

- [x] a key the agent asks for is kept and it is told how to read it · Closes: W1938, W1939, W1940
  Evidence: window, main and rule tests, mutation, and a walk in the real app at three widths · Mutation: chat.ts 96.7% (29/30), keys.ts 100.0% (52/52), tools.ts 100.0% (0/0), key.ts 97.4% (38/39), SavedAsks.tsx 100.0% (17/17), Asks.tsx 100.0% (178/178), Chat.tsx 89.3% (25/28), AgentCard.tsx 100.0% (6/6), Next.tsx 100.0% (0/0), Composer.tsx 100.0% (3/3), Workspace.tsx 93.2% (41/44); survivors justified in the allowlist
- [x] a key about to be sent is noticed · waits on box 1 · Closes: W1941
  Evidence: window, main and rule tests, mutation, and a walk in the real app at three widths · Mutation: chat.ts 96.7% (29/30), keys.ts 100.0% (52/52), tools.ts 100.0% (0/0), key.ts 97.4% (38/39), SavedAsks.tsx 100.0% (17/17), Asks.tsx 100.0% (178/178), Chat.tsx 89.3% (25/28), AgentCard.tsx 100.0% (6/6), Next.tsx 100.0% (0/0), Composer.tsx 100.0% (3/3), Workspace.tsx 93.2% (41/44); survivors justified in the allowlist
- [x] a sign-in has its card · Closes: W1942
  Evidence: window, main and rule tests, mutation, and a walk in the real app at three widths · Mutation: chat.ts 96.7% (29/30), keys.ts 100.0% (52/52), tools.ts 100.0% (0/0), key.ts 97.4% (38/39), SavedAsks.tsx 100.0% (17/17), Asks.tsx 100.0% (178/178), Chat.tsx 89.3% (25/28), AgentCard.tsx 100.0% (6/6), Next.tsx 100.0% (0/0), Composer.tsx 100.0% (3/3), Workspace.tsx 93.2% (41/44); survivors justified in the allowlist
