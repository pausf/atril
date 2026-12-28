# dictation

Targets: dictation
Durable decisions: the ones in Prior decisions below

## The ask

«Otra cosa que me falta … es poder usar el micrófono para transcribir», «Necesito algo que no me consuma mucha RAM», «No quiero lo de https», «podemos hacer que elija el usuario la primera vez que le dé al micrófono que elija el modelo que descargar o ver si lo tiene descargado?», «Me gusta la 2 la caja crece», «Esto es para escritorio, en móvil no cal bajar modelo no? Sirve con el teclado de iOS y Android no?»

## The reading

A microphone beside «Send», on the Mac. The first press asks which model to use; from then on it is press, speak, press. The words are worked out on the Mac and stay in the box for the person to look at. On the phone the keyboard's own microphone does it, and nothing is added there.

## Decision log

### Session 2026-12-27

- Q: Where is the voice turned into words? → A: on the Mac; the sound goes nowhere else
- Q: With what? → A: `transcribe-cpp` 0.6.0 (MIT), which runs the three models with the Mac's graphics chip (assumed)
- Q: Which models? → A: Parakeet v3 (740 MB, recommended), Whisper small (270 MB), Whisper turbo (886 MB) (assumed; he saw these three in the sketch he chose)
- Q: How does it look? → A: «Me gusta la 2 la caja crece»: choosing, downloading and speaking happen inside the box, which opens and then goes back to its size
- Q: Is it sent by itself? → A: no, it stays in the box (assumed; said in the sketch)
- Q: And the memory? → A: measured on an M4 with 16 GB: about 820, 340 and 980 MB while in use; the engine has a process of its own that ends with each dictation, so nothing stays (assumed)
- Q: The phone? → A: its keyboard's microphone; no model there («Esto es para escritorio»)
- Q: Spec reviewer, 27 Dec, twelve gaps → A: the copy and full-screen permissions stay (DC10); Settings' index and the MCP's lists amended in their own deltas; the time between «Done» and the words, the failed download, the preparation after it and which download becomes the chosen one are now criteria; five minutes of voice were measured at 11 to 17 s, so the limit is three minutes (assumed)

- Q: Where do the engine's licences go? → A: `transcribe-cpp`, `koffi` and the libraries inside `@transcribe-cpp/darwin-arm64-metal` (ggml, miniz, Silero VAD) and the three models have their rows in THIRD-PARTY.md once `feat/ci`, which brings that file, has landed (pending)
- Q: What `transcribe-cpp` needs → A: `koffi` 3.5.1, whose install step is not run (`pnpm-workspace.yaml`): it brings its library ready for this Mac
- Q: Leaving the screen, not only the work? → A: it discards too while listening: nobody is listened to from a screen that does not show it (assumed)

## Outcomes

### Dictating to an agent (dictation, 27 dec 2026)

- I press the microphone for the first time and the box opens with three models: what each is good for, what it weighs, and which I already have. I pick one; if it is not here it is downloaded, with how much is left, and I can go on writing.
- I press, speak, and see my voice and the time. «Done» and my words are in the box, after what I had written. Nothing was sent.
- In Settings I use another, download it or delete it.

## Scope boundaries

**In:** the box of a work's chat; the MCP tools of the models; `src/main/dictation/**`; `src/renderer/dictation/**`; Settings' section; the microphone's permission in the packaged app; THIRD-PARTY's rows, if that file has landed.

**Out (named):** words appearing while one speaks; a shortcut that dictates into other apps; commands by voice; the phone; a language to choose (each model finds it out); the other boxes of the app; asking an AI to polish the text.

## Constraints

- The sound is never written to disk nor sent anywhere; it lives in memory until its words are there.
- A model is a file from outside: it comes by `https` from a fixed address at a fixed revision, and is used only if its SHA-256 is the expected one.
- The page's rules of content do not change: no address is added to them.
- Only Atril's own window may use the microphone, and only sound: camera, screen, place and the rest are refused. What the window already does, copying and seeing a video full screen, goes on.

## Prior decisions

- **The engine runs in a process of its own that ends with each dictation.** The graphics chip's memory goes back only when the process ends, and a failure of the engine does not take Atril with it.
- **The recording is one piece, not a stream**: record, stop, words. With 0.1 to 1.1 s for 5 s of voice, showing words halfway pays little. Ceiling: five minutes per dictation.
- **It is given words of the trade** (worktree, commit, merge request, namespace… and the projects' names): with them «Work3» came out «Worktree».
- **Parakeet is recommended** though turbo fails a little less in Spanish (3.7 against 3.1 % in the public bench read, 5.9 % for small): it answers ten times sooner and keeps capitals and accents when given words.

## Task breakdown

- Having a model: the list, downloading, checking, choosing, deleting.
- Hearing: the process, the words of the trade, its ends.
- The box that grows.
- Settings and the packaged app's permission.

## Verification criteria

- **DC1** The models shall be three, each with its name, what it is good for, its size, and whether it is here, coming, being prepared or missing; here is only a file of the exact size, whose SHA-256 was the expected one when it came.
  Proof: src/main/dictation/models.test.ts each model says what it is and whether it is here
- **DC2** When a model is asked for, main shall download it to a name of its own, telling how much it has; give it its final name only once its SHA-256 is right; and leave nothing behind when it is cancelled, fails or is not the expected one, saying which of the three. One at a time: asked for another meanwhile, it is refused. Once whole, main shall have the engine load it once with silence, which is its being prepared; whatever that ends in, the model is here. It becomes the chosen one when it was asked for to be used, or when none was chosen.
  Proof: src/main/dictation/models.test.ts a model is kept whole and checked, or not at all
- **DC3** When a model is deleted, main shall remove its file and, if it was the chosen one, choose none; one being used to hear shall be refused.
  Proof: src/main/dictation/models.test.ts a model is deleted
- **DC4** When given a recording, main shall start the engine in a process of its own with the chosen model, the words of the trade and the projects' names, answer its words, and end the process; and also when it fails, takes over three minutes, is cancelled or Atril closes. A recording longer than five minutes, or with none chosen, shall be refused.
  Proof: src/main/dictation/hear.test.ts a recording becomes words and nothing stays running
- **DC5** Where a work's box takes text, it shall have a microphone beside «Send», named «Dictate»; it shall not be there while the box takes nothing.
  Proof: src/renderer/dictation/Dictate.test.tsx the microphone is where one can write
- **DC6** When the microphone is pressed with no model chosen, the box shall open in place with the three, the recommended one picked, «Not now», and one button: «Download and use», or «Use» for one that is here. What was written stays.
  Proof: src/renderer/dictation/Dictate.test.tsx the first press asks which model
- **DC7** While a model comes, every box shall show under its field, which stays, the model's name, how much there is of how much and «Cancel», and «Getting it ready…» while it is prepared; the person can write, send, change work and come back. Once here the microphone is ready; it does not start to listen by itself. If it does not come, the box shall say which of DC2's three it was, with «Try again» unless it was cancelled.
  Proof: src/renderer/dictation/Dictate.test.tsx a model comes while one goes on writing
- **DC8** While listening, the box shall show «I'm listening», the time, the level of the voice, «Discard» and «Done». «Done», or the five minutes, shall put the words after what was written, with a space between, the cursor behind them, and send nothing; «Discard» or Escape shall leave the box as it was. With less motion asked for, the level does not move. From «Done» until the words are there it shall show «Writing it down…» and «Discard», instead of its field. Only one work listens or is written down at a time; leaving the work discards. If the box stops taking text meanwhile, the words go to what was written all the same.
  Proof: src/renderer/dictation/Dictate.test.tsx what is said ends in the box and is not sent
- **DC9** If the microphone is refused, there is none, the engine fails or nothing was understood, then the box shall say which, what was written stays, and offer the one button that helps: «Open the microphone's settings» when it was refused, and for the rest «Try again», which after a failure of the engine gives it the same recording and otherwise listens anew.
  Proof: src/renderer/dictation/Dictate.test.tsx a dictation that fails says why
- **DC10** When a page asks for a permission, main shall grant sound without picture, writing to the clipboard and full screen, only to Atril's own window, and refuse the rest.
  Proof: src/main/permissions.test.ts only sound and only to Atril's window
- **DC11** Settings shall have «Dictation» with the three models: the one in use, «Use», «Download» with its progress and «Cancel», and «Delete», which asks first; a model that did not come says why there too, and NVIDIA is named beside Parakeet with its licence.
  Proof: src/renderer/settings/dictation.test.tsx another model is used downloaded or deleted
- **DC12** The packaged app shall declare what it wants the microphone for, may use it under the hardened runtime, and shall carry the engine's libraries outside its archive.
  Proof: src/main/packaging.test.ts the packaged app may listen

- **DC13** Another AI shall be able to list the models, download one, cancel it, choose one and delete one, none of them asking for leave, since a model can be had again; hearing shall be left out, with why.
  Proof: src/main/mcp/tools.test.ts the models of dictation are used from outside

## Approach

### Summary

The window records and turns the sound into 16 kHz samples; main hands them to a process that loads the model, answers and ends. Models live in `~/.atril/models`.

### Technical context

Electron 45: `utilityProcess.fork` with `allowLoadingUnsignedLibraries`, `systemPreferences.askForMediaAccess('microphone')`, `session.setPermissionRequestHandler` (there is none today, and without one Electron grants everything) and `setPermissionCheckHandler`. `transcribe-cpp` 0.6.0 with its optional package `@transcribe-cpp/darwin-arm64-metal` (10 MB). Files from `handy-computer/*-gguf`, at a revision: parakeet `d8d8c32c`, small `4afdc794`, turbo `18ada752`; SHA-256 `5859f779…`, `9b9c8811…`, `257aa7ec…`. Licences: CC-BY-4.0 (NVIDIA is named beside Parakeet in Settings), Apache-2.0, MIT.

### The approach

- `src/main/dictation/models.ts`: the list and `state`, `download`, `cancel`, `remove`, `choose`; the choice in `ui.json`. Downloading streams to `<file>.part` through a hash.
- `src/main/dictation/engine.ts`: the process's entry, a second input of main's bundle: takes `{ file, pcm, vocabulary }`, answers `{ text }` or `{ error }`.
- `src/main/dictation/hear.ts`: forks it, waits, kills it. The fork comes as an argument, so tests use a double.
- `src/renderer/dictation/record.ts`: `getUserMedia({ audio })`, `MediaRecorder`, an `AnalyserNode` for the level; at the end `decodeAudioData` in an `AudioContext` at 16 kHz, first channel.
- `src/renderer/dictation/Dictate.tsx`: the microphone and what the box shows instead of its field; the state of the download is one for the whole window. `Composer` draws it and gives it the draft.
- MCP: `list_dictation_models`, `download_dictation_model`, `use_dictation_model` and `delete_dictation_model`, and `cancel_dictation_model`; hearing is left out: another AI has no microphone here.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Apple's dictation | needs macOS 26 for the good one, and gives no words of the trade |
| whisper.cpp's program | another binary to build and sign, and no Parakeet |
| keeping the model in memory for a while | he asked for little memory, and it loads in under 0.3 s after the first time |
| an audio worklet with samples as they come | a second script and its loading rules, for a recording taken whole |

### Risks

| Risk | What catches it |
|---|---|
| the first load after a download takes 12 s (the chip prepares the model) | it is loaded once, with silence, at the end of the download: «Getting it ready…» |
| the packaged app cannot load the engine | the packaging test, and the first packaged run by hand |
| the microphone of a real person | not turned on here: Chromium's false microphone in the drive; said as not checked |

### Validation and rollback

A double of the engine in the tests; the real engine once in the drive, with a synthetic voice as the false microphone. Reverting takes it away; the models stay in `~/.atril/models` and can be deleted by hand.

### Complexity deliberately kept

A process per dictation, where a module in main would be shorter: it is what gives the memory back.

## Review findings

- should-fix · always · sticks: two criteria of `settings` came along unmarked, and landing would have stopped halfway. Taken out.
- should-fix · always · sticks: the mutation was not run. It is, before landing.
- should-fix · sometimes · self-heals (asked, then seen to be so): after pressing on the wave, Escape did not give the dictation up. Fixed.
- nit · always · self-heals (seen in the real app): it said «Downloading» while it prepared the model, and the wave did not fill the box. Fixed.

## Checklist

- [x] a model is had, from Settings and from outside · Closes: DC1, DC2, DC3, DC11, DC13
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: engine.ts 100.0% (16/16), hear.ts 98.5% (64/65), models.ts 100.0% (165/165), serve.ts 100.0% (47/47), tools.ts 100.0% (0/0), paths.ts 100.0% (2/2), permissions.ts 100.0% (31/31), ui.ts 100.0% (19/19), Composer.tsx 100.0% (11/11), Coming.tsx 100.0% (33/33), Dictate.tsx 98.9% (265/268), models.ts 97.0% (32/33), record.ts 100.0% (37/37), Dictation.tsx 100.0% (67/67), Settings.tsx 100.0% (11/11); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] what is said ends in the box · Closes: DC4, DC5, DC6, DC7, DC8, DC9, DC10
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: engine.ts 100.0% (16/16), hear.ts 98.5% (64/65), models.ts 100.0% (165/165), serve.ts 100.0% (47/47), tools.ts 100.0% (0/0), paths.ts 100.0% (2/2), permissions.ts 100.0% (31/31), ui.ts 100.0% (19/19), Composer.tsx 100.0% (11/11), Coming.tsx 100.0% (33/33), Dictate.tsx 98.9% (265/268), models.ts 97.0% (32/33), record.ts 100.0% (37/37), Dictation.tsx 100.0% (67/67), Settings.tsx 100.0% (11/11); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] the packaged app may listen · Closes: DC12
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: engine.ts 100.0% (16/16), hear.ts 98.5% (64/65), models.ts 100.0% (165/165), serve.ts 100.0% (47/47), tools.ts 100.0% (0/0), paths.ts 100.0% (2/2), permissions.ts 100.0% (31/31), ui.ts 100.0% (19/19), Composer.tsx 100.0% (11/11), Coming.tsx 100.0% (33/33), Dictate.tsx 98.9% (265/268), models.ts 97.0% (32/33), record.ts 100.0% (37/37), Dictation.tsx 100.0% (67/67), Settings.tsx 100.0% (11/11); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
