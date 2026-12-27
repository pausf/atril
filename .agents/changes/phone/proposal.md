# phone

Tracker: none
Targets: mobile
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «Ahora tenemos que hacer una versión móvil de momento conexión local para poder gestionar esto desde el móvil también» (Pau, 27 Dec 2026)
> «dame boceto de la aplicacion movil quiero ver toda la pantalla un diseño util en movil ux , qu sea una aplicacion pwd si quieres no se lo que tu veas lo mas comodo para que este en ios y android rapido» (Pau, 27 Dec 2026), then «adelante con todo» on the sketch.

## Reading

The person runs several agents on their Mac and walks away from it. From the phone, on the same Wi-Fi, they see what waits for them, answer it, read and write to an agent, stop one and start a task. One web page that the Mac serves, the same for iOS and Android. MRs, notices and the rest of the sketch come in a second change, over the same door.

## Decision log

### Session 2026-12-27
- Q: Installed app or web page? → A: a web page, opened by a QR and kept on the home screen (assumed: nothing to install or sign; the person said a PWA is fine).
- Q: What does the phone go through? → A: a server of its own in main, that runs a closed list of the window's own handlers (assumed: the MCP door is for programs of this Mac and asks the person for leave; the phone is the person).
- Q: How is it encrypted without HTTPS? → A: each body with AES-256-GCM and a key per phone that never travels in clear; in the page with `@noble/ciphers` (MIT), as browsers give `crypto.subtle` only to secure pages (assumed).
- Q: What can go wrong with that? → A: the page itself arrives in clear, so any device of the same network that gets in between (not only the router) could change it, take that phone's key and, with it, write to the agents until the phone is removed. It is accepted for now, as the person asked for a local connection; Settings says it in those words, and the door only opens in the network where the person opened it (assumed; an HTTPS address ends it).
- Q: Notices with the phone locked, or offline? → A: not now: a browser wants HTTPS for both (assumed; when Atril has an HTTPS address).
- Q: What is the same network? → A: the same address of the Mac and the same router (its hardware address): an address alone repeats from one café to the next (assumed).
- Q: Can a phone allow something Atril knows only by the name of its tool? → A: no: that is looked at on the Mac (assumed).
- Q: What if what waits changes while the person reads it? → A: the answer goes with what was on screen, and one to something else is not given (assumed).

## Outcomes

In Settings the person turns on «Phone», scans a code and, from then on, that phone shows their works with what waits for them on top. There they answer a question, allow or refuse what an agent asks, read the conversation, write, pause, let go on, and start a task. Off, the Mac listens on nothing. «Remove» puts a phone out at once. What the person was writing is there when they come back.

## Scope boundaries

In: `src/main/phone/`, `src/renderer/phone/` (the page), the card in Settings, the QR, the closed list, `electron.vite.config.ts`, the user map.

Out: MRs, notices, pods, bots, Jira, QA and pictures of the conversation from the phone (second change); notices pushed to the phone; use away from the Wi-Fi; HTTPS; more than one Mac; choosing model, effort, branch or automatic mode for a new task (it starts with the person's usual ones, in manual); connecting accounts from the phone.

## Constraints

- Off by default; no port open while it is off.
- No token, no key of another phone and no path that Atril itself adds (attached files, pictures, what a tool worked on) in any answer; what the person and the agent wrote goes as they wrote it.
- No call to Claude of its own.
- Every request with a body is refused before it runs if it cannot be decrypted, is old or was already seen.
- The page asks nothing of the Internet.
- A press on the phone never counts for something the person did not have on screen.
- Buttons at least 44 px tall; text boxes at 16 px or more (iOS zooms below it); light and dark as the phone.

## Prior decisions

- (2026-12-27, phone) The phone is a web page served by the Mac on the local network over HTTP, each body encrypted with AES-256-GCM and a key per phone. No TLS, no cloud. Ceiling: the page itself travels in clear, so it is for a network one trusts; an HTTPS address replaces it.
- (2026-12-27, phone) The phone runs only a closed list of operations, each over the window's own handler; widening it is a change with a contract.
- (2026-12-27, phone) The code's key only serves to pair, once: the phone gets its own in the answer, encrypted. Ceiling: who has a photo of the code and also recorded the network while it was used can read that answer; a key agreement (X25519) replaces it if it ever matters.
- (2026-12-27, phone) Fixed port 47801, and only on the address where the person turned it on; taken or gone is a trouble that is told, never another port or address.
- (2026-12-27, phone) The key lives in the page's address after `#`, that browsers do not send: the icon on the home screen of an iPhone does not share the browser's storage.

## Task breakdown

- Turn on, pair and remove a phone, and see the works from it.
- Answer what waits.
- Read a conversation and write in it.
- Start a task.

## Verification criteria

### The Mac's side

- **PH1** When the person turns the phone door on, the system shall listen on port 47801 of the Mac's address on its local network and on no other address, keep that it is on and in which network (that address and the hardware address of its router), and open again there when Atril starts; when it is turned off, it shall close the port and every connection. The address is the first private IPv4 (10/8, 172.16/12, 192.168/16) of an `en*` interface.
  Proof: src/main/phone/server.test.ts "it opens where the person said and nowhere else"
- **PH2** If the port is taken, the Keychain does not keep keys, the Mac has no local network, or it is in another than the one the door was turned on in, then the system shall listen on nothing and say which of the four it is (`taken`, `keychain`, `no-network`, `moved`). It shall look at the network when Atril starts, when the Mac wakes and every 30 seconds while on, close at once when it is another and open by itself when it is back; turning it on again while `moved` shall open it in the new one.
  Proof: src/main/phone/server.test.ts "why it does not open is told"
  Proof: src/main/phone/server.test.ts "in another network it closes, and opens when back"
- **PH3** When the person asks for a code, the system shall make one that lasts 10 minutes, in place of the one before: an address `http://<ip>:47801/#c.<id>.<key>` with a random id of 16 bytes and key of 32. When a phone says hello with it, the system shall answer, encrypted under the code's key, an id and a key of its own, keep that phone with its name (its browser's word for it: iPhone, iPad, Android, or Phone), and the code shall serve no more: a second hello with it, or one after 10 minutes, shall be refused.
  Proof: src/main/phone/server.test.ts "a code pairs one phone, once"
- **PH4** If a request comes from an unknown or removed phone, cannot be decrypted, or repeats one already seen, then the system shall answer 401 with nothing else and run nothing; if it was sealed more than 60 seconds away from the Mac's clock it shall run nothing and answer, encrypted, only `{ late }` with the Mac's time; if it does not name the door as it last opened, whatever the clocks say, it shall run nothing and answer, encrypted, only that `{ door }`, and the page shall ask once more with it; a body over 256 KB shall get 413 and any address but the page's and `/ask` 404.
  Proof: src/main/phone/server.test.ts "what is forged, old, repeated or too big runs nothing"
  Proof: src/main/phone/server.test.ts "what was recorded before it opened again runs nothing"
  Proof: src/renderer/phone/ask.test.ts "when the Mac opened again it is asked once more"
- **PH5** When a paired phone asks for one of `now`, `page`, `answer`, `write`, `pause`, `resume`, `projects` or `start`, the system shall run the window's handler for it and answer encrypted under that phone's key: of `projects` only each one's id and whether it can be used, of `start` only the work's id, or the refusal's words and whether a folder of its own gets past it, of `page` the messages with the names of their files and tools and not where they are, of the rest what the handler gives; anything else, or arguments of another kind, shall be answered with an error and run nothing. A handler that throws shall be answered with its words.
  Proof: src/main/phone/server.test.ts "only what is on the list is run"
  Proof: src/main/phone/ops.test.ts "nothing says where things are on the Mac"
- **PH6** The keys of the phones shall be kept only through the Keychain, and shall appear in no answer but the hello's; the state for the window shall carry of each phone its id, name, when it was paired and when it was last there.
  Proof: src/main/phone/server.test.ts "a key is never told twice"
- **PH7** When the person removes a phone, the system shall refuse its next request, also after Atril starts again and when another phone came in meanwhile.
  Proof: src/main/phone/server.test.ts "a removed phone is out at once"
  Proof: src/main/phone/server.test.ts "one that comes in while another is removed does not bring it back"
- **PH8** When a phone asks for `now`, the system shall answer the works (id, project, title or branch, state, whether the agent is there, its latest line and when), what each one waits for, whatever its state, and the person's language, and none of the works' folders, sessions or comments ids.
  Proof: src/main/phone/ops.test.ts "what the phone sees of each work"
- **PH9** When a phone answers or writes, the system shall read again what that work waits for and pass it on only if it is what the phone had on screen, also when that was nothing; if not, it shall answer `changed` and give nothing to the agent. It shall refuse to allow a tool of which only the name is known.
  Proof: src/main/phone/ops.test.ts "an answer to something else is not given"
- **PH10** The page shall be one document with its code and styles inside, sent with a policy that lets it run only its own code and talk only to where it came from, and never be kept by a cache nor framed by another page.
  Proof: src/main/phone/server.test.ts "the page only runs its own code"
- **PH11** While Atril's own window asks (`atril:phone:get`, `turn`, `code`, `remove`), the system shall answer the state; none of these four shall be offered through MCP.
  Proof: src/main/mcp/tools.test.ts "nothing of Atril is forgotten"

### Settings

- **PH12** The «Phone» card shall have the switch, off by default; on, the phones paired, each with when it was last there and «Remove», and «Add a phone», which shows the code as a picture with a text for who cannot see it, that it lasts 10 minutes and serves for one phone, and goes away by itself when a phone comes in, saying which one and with «Remove» beside it, or when the time passes. It shall say that it is for a network one trusts, as somebody in the same one could get in between and write to the agents.
  Proof: src/renderer/settings/phone.test.tsx "a phone is added and removed"
- **PH13** If the door is in trouble, then the card shall say which of the four with one button that fixes it: «Try again», «Open Keychain Access», or, when the Mac has moved, «Open it here» and that the phones have to scan again.
  Proof: src/renderer/settings/phone.test.tsx "what is wrong with the door is said with one button"

### The page

- **PH14** When the page opens with a code, it shall say hello, change its address for one with the key it was given, and show the works; opened with a key, it shall show the works at once; without either, or when it is refused, it shall say that this phone is not connected and how to do it from Settings.
  Proof: src/renderer/phone/phone.test.tsx "the code becomes this phone's key"
- **PH15** The works shall come in three groups, only those that have any: «Waiting for you», the longest wait first, «Working» and «The rest», each group's works by their latest line, the newest first. While the page is looked at it shall ask every 3 seconds, one request at a time; hidden, never; back in sight, at once.
  Proof: src/renderer/phone/phone.test.tsx "what waits goes first"
- **PH16** A work that asks a question shall show it with its options, the recommended one picked beforehand, and «Answer»; one that asks permission, the tool and the whole command or file, with «Allow» and «Deny» and nothing picked, and without «Allow», saying to look at it on the Mac, when only the tool's name is known; one that ended its turn, «Go on». Questions with several answers or with more than one question shall go one at a time, and those that take several options shall say to answer them on the Mac. A question shall also take the person's own words, and one asked in prose only them; not one whose options carry sketches, as on the Mac (W1568).
  Proof: src/renderer/phone/phone.test.tsx "a question is answered from the list"
- **PH17** When an answer, a message, a pause or a new task is on its way the system shall not take another, also for who left that screen and came back; when it lands the work shall leave «Waiting for you»; if it comes back `changed`, the page shall show what waits now, or that nothing does, and say that it changed; if it fails, it shall say so with «Try again» and keep what was picked.
  Proof: src/renderer/phone/phone.test.tsx "an answer that does not land is said"
  Proof: src/renderer/phone/phone.test.tsx "who leaves while it is on its way finds it so"
- **PH18** When a work is opened, the page shall show its latest messages, «Earlier messages» while there are more, what the agent did as one line per stretch, the same question as the list, a box to write and a button to pause a working agent or let a paused one go on; the phone's back gesture shall go back to the list.
  Proof: src/renderer/phone/phone.test.tsx "a conversation is read and written in"
- **PH19** What is written and not sent, in a conversation or as the answer to a question, shall be there after leaving that screen or closing the page, and be gone once sent.
  Proof: src/renderer/phone/phone.test.tsx "what was being written is still there"
- **PH20** «New task» shall ask what to do and in which project, the one used last picked beforehand, start it as «New task» does in Atril, and open its conversation unless the person left the form meanwhile; a refusal shall be told in Atril's words, with «In its own folder» when that gets past it, and lose nothing of what was written, that shall also be there after closing the page.
  Proof: src/renderer/phone/phone.test.tsx "a task is started from the phone"
- **PH21** If the Mac does not answer, then the page shall say since when what is seen is from, keep it on screen, go on asking, and take the line away when it answers.
  Proof: src/renderer/phone/phone.test.tsx "without the Mac it says how old this is"
- **PH22** If an answer cannot be opened with this phone's key as the answer to that very request, then the page shall show nothing of it and treat it as the Mac not answering; a 401 shall read as this phone not being connected; a `late` shall say that the two clocks do not agree.
  Proof: src/renderer/phone/ask.test.ts "only the answer to this question is believed"
- **PH23** If something moves in the works or in a conversation without the person having pressed anything, then the page shall take no press there for the next 400 ms.
  Proof: src/renderer/phone/phone.test.tsx "a press just after something moved counts for nothing"

## Review findings

Cold reading of 27 Dec 2026, all fixed:

- A paused, merged or gone agent could not be written to: the wait is told whatever the state.
- A question in prose sent the person to the Mac: it takes words in its card.
- Words under «Other…» were lost on leaving: they are a draft too.
- A recorded request could run after a restart if the phone's clock was ahead: each opening has a name of its own, in place of comparing clocks.
- A card could move under the finger: 400 ms in which nothing counts.
- Leaving a screen with a request in flight allowed a second one, or brought the person elsewhere.
- Paths of Atril's own folder went inside the messages.
- A removed phone could come back if another came in at once: one change at a time.
- `changed` with nothing left waiting said nothing; a `late` press read as silence; a pause could be pressed twice; PH16 did not except sketches.
- Asked by the reviewer, and true: a conversation slower to read than three seconds was thrown away each time. And no limit to calls at once: 50.

## Approach

### Summary

`src/main/phone/` holds the envelope (`seal.ts`), the server with its phones (`server.ts`) and the closed list (`ops.ts`), which calls the handlers that `heard()` keeps for the MCP door. The page is a small React app in `src/renderer/phone/`, bundled into one HTML string that main imports. Settings gets a card.

### Technical context

Electron 45, Node 24, React 19, electron-vite 6 on vite 8, vitest 5 (`unit` and `slow`). `heard(ipcMain)` in `src/main/mcp/door.ts` maps each channel to its handler; `createSecretStore` keeps fields through the Keychain; `ui.json` keeps the rest. `door.ts` is the model for turning on, telling trouble and closing connections. New dependencies, both MIT and without any of their own: `@noble/ciphers` (page) and `qrcode-generator` (Settings). About 20 files.

### The approach

- **Envelope** (`seal.ts`, both ends the same bytes): `nonce(12) ‖ ciphertext ‖ tag(16)`, the additional data `<id>` for a request and `<id>\n<nonce of the request>` for its answer, so that an answer cannot be passed for another's. Main uses `node:crypto`; the page `managedNonce(gcm)` of `@noble/ciphers/aes.js`. A test seals with one and opens with the other.
- **Request**: `POST /ask`, the body's first line the id in hex and the rest the envelope of `{ at, op, args }`. The answer, 200 with the envelope of `{ ok }`, `{ error }` or `{ changed }`. Nonces seen are kept for 2 minutes by phone.
- **Clocks**: the nonces live in memory, so nothing sealed before the door last opened is run (PH4): a restart forgets none that matters. A phone that is a few seconds behind just asks again.
- **Network**: `route -n get default` gives the router and `arp -n` its hardware address, through the `run` that main already uses; a timer of 30 s and Electron's `powerMonitor` ask again.
- **Phones**: one entry `phones` of the secret store, a field per phone with `{ key, name, since }` as JSON; `last` is kept in memory. Where the door is and whether it is on: `phone.json`, like `mcp.json`.
- **Address**: `os.networkInterfaces()`, injected; the server listens on that address only.
- **Operations** (`ops.ts`): a table `op → { check, run }`. `now` joins `ws:list`, `status:list`, `activity:latest`, `status:wait` of those waiting, and the language. `answer` takes `{ work, choice, seen }`, reads `status:wait` again and compares with `isDeepStrictEqual` after passing both through JSON. `start` takes `{ project, text }`: branch from `slugBranch`, model and effort from `ui.startWith`, manual.
- **The page as a string**: a vite plugin in `electron.vite.config.ts` for main resolves `virtual:phone-page`: it bundles `src/renderer/phone/index.html` with `build({ write: false, configFile: false })`, puts script and styles inside and exports the text. Only `src/main/index.ts` imports it; tests give the server any text. The policy is made from the page's own script by its SHA-256.
- **The page**: `ask(op, args)` over `fetch`; screens by `history.pushState` with the screen in `history.state`, the key always after `#`. Drafts in `localStorage` (with a guard: private browsing may refuse it). `Markdown` and the state words are the window's own.
- **Settings**: `Phone.tsx` beside `OtherAi.tsx`; the QR as an SVG path from `qrcode-generator`'s modules; while the code is shown the card asks every 2 seconds whether the phone came in.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| An app for each system | two stores, a paid account, a week each; the page does the same today |
| HTTPS with a certificate of our own | the phone would show a warning and each system has its own steps to trust it |
| Widening the MCP door to the network | it is for programs, answers in MCP and asks the person for leave: here the person is the one asking |
| Serving the window's own page to the phone | made for 900 px and `window.atril`; two thirds would need another design |
| WebSocket | another dependency and protocol; asking every 3 s on a local network costs nothing visible |
| Keeping the key only in `localStorage` | on an iPhone the icon of the home screen does not see the browser's |

### Risks

| Risk | Mitigation |
|---|---|
| Somebody on the Wi-Fi forges or repeats a request | key per phone, time and nonces (PH4) |
| Somebody who controls the Wi-Fi changes the page | accepted and told in Settings (PH12); only at the address the person chose (PH1) |
| A yes to something else than what was read | PH9 |
| The page says one thing and the window another | both read the same handlers (PH5, PH8) |
| The Mac's address or network changes | it closes; `moved`, with its button, and pairing again (PH2, PH13) |
| A false answer is shown to the person | each answer is tied to its request (PH22) |

### Validation and rollback

Server tests over real HTTP on 127.0.0.1 with port and address injected. To be forced red on purpose: PH4's repeated request (without the nonce check it answers 200) and PH9 (without the comparison the answer goes through). The page is driven in the real app with a phone-sized browser, and once in the iPhone simulator and the Android emulator. Rollback: one revert; `phone.json` and the `phones` entry are then read by nobody.

### Complexity deliberately kept

Time and nonces, although the body is encrypted: without them whoever records a «yes» can send it again. The second key, although the code already has one: without it a photo of the code opens the Mac for good.

## Checklist

- [x] a phone is paired, removed, and sees the works · Closes: PH1, PH2, PH3, PH4, PH5, PH6, PH7, PH8, PH10, PH11, PH12, PH13, PH14, PH15, PH21, PH22, S51, S53 (of PH5, `now`; each box adds its own to the list)
  Evidence: the phone's tests, each forged, old or repeated request refused, and the page driven in the real app with a phone-sized browser · Mutation: network.ts 100.0% (33/33), ops.ts 100.0% (191/191), seal.ts 90.9% (10/11), server.ts 99.7% (314/315), Markdown.tsx 100.0% (1/1), did.ts 100.0% (60/60), turnWords.ts 100.0% (37/37), Answer.tsx 99.3% (147/148), Back.tsx 100.0% (3/3), NewTask.tsx 94.4% (101/107), Phone.tsx 97.5% (234/240), Talk.tsx 99.2% (243/245), ask.ts 95.1% (39/41), mac.ts 100.0% (3/3), main.tsx 100.0% (0/0), screen.ts 89.2% (66/74), Phone.tsx 98.1% (156/159), Settings.tsx 100.0% (13/13); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] what waits is answered · waits on box 1 · Closes: PH9, PH16, PH17
  Evidence: the phone's tests, each forged, old or repeated request refused, and the page driven in the real app with a phone-sized browser · Mutation: network.ts 100.0% (33/33), ops.ts 100.0% (191/191), seal.ts 90.9% (10/11), server.ts 99.7% (314/315), Markdown.tsx 100.0% (1/1), did.ts 100.0% (60/60), turnWords.ts 100.0% (37/37), Answer.tsx 99.3% (147/148), Back.tsx 100.0% (3/3), NewTask.tsx 94.4% (101/107), Phone.tsx 97.5% (234/240), Talk.tsx 99.2% (243/245), ask.ts 95.1% (39/41), mac.ts 100.0% (3/3), main.tsx 100.0% (0/0), screen.ts 89.2% (66/74), Phone.tsx 98.1% (156/159), Settings.tsx 100.0% (13/13); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a conversation is read and written in · waits on box 2 · Closes: PH18, PH19
  Evidence: the phone's tests, each forged, old or repeated request refused, and the page driven in the real app with a phone-sized browser · Mutation: network.ts 100.0% (33/33), ops.ts 100.0% (191/191), seal.ts 90.9% (10/11), server.ts 99.7% (314/315), Markdown.tsx 100.0% (1/1), did.ts 100.0% (60/60), turnWords.ts 100.0% (37/37), Answer.tsx 99.3% (147/148), Back.tsx 100.0% (3/3), NewTask.tsx 94.4% (101/107), Phone.tsx 97.5% (234/240), Talk.tsx 99.2% (243/245), ask.ts 95.1% (39/41), mac.ts 100.0% (3/3), main.tsx 100.0% (0/0), screen.ts 89.2% (66/74), Phone.tsx 98.1% (156/159), Settings.tsx 100.0% (13/13); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a task is started · waits on box 3 · Closes: PH20
  Evidence: the phone's tests, each forged, old or repeated request refused, and the page driven in the real app with a phone-sized browser · Mutation: network.ts 100.0% (33/33), ops.ts 100.0% (191/191), seal.ts 90.9% (10/11), server.ts 99.7% (314/315), Markdown.tsx 100.0% (1/1), did.ts 100.0% (60/60), turnWords.ts 100.0% (37/37), Answer.tsx 99.3% (147/148), Back.tsx 100.0% (3/3), NewTask.tsx 94.4% (101/107), Phone.tsx 97.5% (234/240), Talk.tsx 99.2% (243/245), ask.ts 95.1% (39/41), mac.ts 100.0% (3/3), main.tsx 100.0% (0/0), screen.ts 89.2% (66/74), Phone.tsx 98.1% (156/159), Settings.tsx 100.0% (13/13); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
