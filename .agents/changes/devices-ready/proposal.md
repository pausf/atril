# Devices that are ready to be tested on

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> haz prueba de levantar emalador de ios andriod chrmoum como que hace alguna tarea de qa para ver si funciona etc

## Measured, 2026-12-25, with the tools Atril launches (`@playwright/mcp@0.0.84`, `@mobilenext/mobile-mcp@1.0.16`)

An example shop with a planted fault (three cups should cost 27 €, it says 30 €), gone through on the three; the fault was seen on the three.

| Where | Result | What was in the way |
|---|---|---|
| Chrome | 6 s | nothing |
| iPhone 16e, iOS 18.4 | 52 s, boot 56 s | The first call takes over 90 s: it installs its helper. **Atril refuses to start**: it asks for `mcpbridge`, which only Xcode 26.3 brings, and mobile-mcp does not need it |
| Android 16 | 18 s, boot 22 s | Chrome's greeting and its notice about notifications cover the page |
| Android 8.1 | cannot press | mobile-mcp's helper does not start there; the page is opened and read |

## Decision log

### Session 2026-12-26
- Q: require Xcode's own MCP? → A: no: mobile-mcp drove an iPhone without it; it is added where it exists (assumed)
- Q: an emulator too old to be pressed, last or left out? → A: out: a QA that cannot press proves nothing, and as the last one it would still be taken when the good one is busy (assumed)
- Q: Chrome's greeting on Android? → A: not here: today's Android targets are apps, not pages; it goes with the devices view (assumed)

## Outcomes

QA on an iPhone starts with any Xcode that has a simulator. QA on Android never takes an emulator it cannot press, and says so when there is no other. The agent waits for the first call on an iPhone instead of giving it up.

## Scope boundaries

In: which tools iOS needs, which emulators count, one sentence in the prompt. Out: pages on a phone's browser, real phones, seeing the device inside Atril.

## Constraints

- Nothing is installed, started or changed on a device by Atril itself.

## Prior decisions

- Xcode's MCP is an extra: `mcpbridge` came with Xcode 26.3 and QA works without it.
- An emulator whose API cannot be read counts as good: an unknown one is better tried than hidden.

## Task breakdown

- iOS without Xcode's MCP
- emulators that can be pressed

## Verification criteria

- **W124** (amended) When QA launches on android or ios, main shall reserve the first of the person's devices (android: `emulator -list-avds`, less those whose `<name>.ini`, in `$ANDROID_AVD_HOME` or `~/.android/avd`, says API 27 or older; ios: available iPhone simulators from `xcrun simctl list devices available -j`) not held in `$ATRIL_HOME/qa/devices.json` by another workspace whose QA pane lives, write `{device: workspaceId}` there, and name that device in the prompt (`emulator -avd <name>` or `xcrun simctl boot <udid>`); a hold whose pane no longer lives counts as free; when two workspaces launch at once with one free device, one shall get it and the other shall answer W125's «every device held».
  Proof: src/main/qa.test.ts each live qa gets its own device
- **W125** (amended) If QA cannot launch, then main shall answer the first problem in this order, with what happened, what the person cannot do, one fix and the technical detail (every missing tool named there), and start nothing: no target → «Elegir a mano» (handled by the window alone); no `node` → «Instalar Node» (Terminal with `brew install node`); android with no `adb` or `emulator` → «Instalar Android Studio» (`https://developer.android.com/studio`); android with no AVD, or with none newer than Android 8.1 → «Crear un Pixel 8» (Terminal with `sdkmanager "system-images;android-35;google_apis;arm64-v8a" && avdmanager create avd -n Pixel_8_API_35 -k "system-images;android-35;google_apis;arm64-v8a" -d pixel_8`); ios with no Xcode (`xcrun --find simctl` fails: the Command Line Tools alone bring `xcrun`) → «Actualizar Xcode» (`macappstore://apps.apple.com/app/id497799835`); ios with no available iPhone simulator → «Abrir Xcode» (`open -a Xcode`); every device held → «Ver el otro QA» (opens the workspace holding the first device of W124's). A missing Chrome or Playwright WebKit is not a launch problem: the agent meets it. The window shall send only the fix's name and the workspace id, and main shall refuse a name it does not know (`pick-manual` included). One test holds a case per problem.
  Proof: src/main/qa.test.ts every launch problem comes with its fix
- **W1597** When QA launches on ios, main shall give the agent Xcode's own MCP only where `xcrun --find mcpbridge` finds it within 5 s, name in the prompt only the tools it was given, and say there that the first call on a simulator can take two minutes; no such sentence shall go to another platform. One test holds a case with it and another without.
  Proof: src/main/qa.test.ts live qa starts one scoped agent with its tools
- **W1620** While a QA pressed on the QA screen is starting, «Probar en vivo» shall read «Empezando…» and take no press.
  Proof: src/renderer/qa-screen.test.ts the button says that the QA is starting
- **W84** (amended) When the person presses «Probar en vivo» on a workspace's target, main shall write `$ATRIL_HOME/qa/<id>.mcp.json` with, for chrome, Playwright MCP `--browser chrome`; for safari, Playwright MCP `--browser webkit` (both `--isolated --output-dir $ATRIL_HOME/qa/<id>/`); for android, mobile-mcp; for ios, mobile-mcp and, where W1597 finds it, `xcrun mcpbridge`; split the workspace's pane and start `claude` there in the target's folder with `--mcp-config` that file, `--strict-mcp-config` and a prompt naming the platform, the command, the reserved device (W124) on mobile, the change's proposal path and the screenshot folder; the QA pane's tmux id is kept in `$ATRIL_HOME/qa/<id>.pane`; a second press while that pane lives shall be refused; «Detener QA» shall kill only that pane, free its device and keep the MCP file and the screenshots. One test holds a case per clause.
  Proof: src/main/qa.test.ts live qa starts one scoped agent with its tools

## Approach

### Summary
`tools()` answers whether `mcpbridge` is there instead of missing it; `listDevices` drops the old emulators.

### Technical context
`src/main/qa.ts`; every command goes through `run`; the AVD's `.ini` is a small text file with `target=android-NN`.

### The approach
One flag more from `tools()` to `mcpConfig` and `qaPrompt`; one read per AVD.

### The alternatives it beat
| Considered | Why it lost |
|---|---|
| Ask the emulator its version with adb | it has to be running |
| Keep requiring Xcode 26.3 | measured: it is not needed |

### Risks
| Risk | What catches it |
|---|---|
| A later mobile-mcp presses on Android 8.1 | one number to change, with its test |

### Validation and rollback
Measured on 25 December with the tools Atril launches: an iPhone 16e on Xcode 16.3 and an Android 16, both through a small shop with a planted fault. One revert.

### Complexity deliberately kept
None.

## Checklist

- [x] an iPhone with any Xcode · Closes: W1597, W125, W84
  Evidence: whole unit project 1107 passed; mutation of the lines changed; run in the real app against an iPhone 16 Pro Max simulator with iOS 18.4 on Xcode 16.3, with a script in the agent's place that uses only the MCP file, the device and the report path Atril gives it: two criteria passed and the planted fault was found · Mutation: qa-fix.ts 100.0% (1/1), qa.ts 99.0% (97/98), QaScreen.tsx 100.0% (6/6); survivors justified in the allowlist
- [x] the button says that the QA is starting · Closes: W1620
  Evidence: whole unit project 1107 passed; mutation of the lines changed; run in the real app against an iPhone 16 Pro Max simulator with iOS 18.4 on Xcode 16.3, with a script in the agent's place that uses only the MCP file, the device and the report path Atril gives it: two criteria passed and the planted fault was found · Mutation: qa-fix.ts 100.0% (1/1), qa.ts 99.0% (97/98), QaScreen.tsx 100.0% (6/6); survivors justified in the allowlist
- [x] emulators that can be pressed · Closes: W124, W125
  Evidence: whole unit project 1107 passed; mutation of the lines changed; run in the real app against an iPhone 16 Pro Max simulator with iOS 18.4 on Xcode 16.3, with a script in the agent's place that uses only the MCP file, the device and the report path Atril gives it: two criteria passed and the planted fault was found · Mutation: qa-fix.ts 100.0% (1/1), qa.ts 99.0% (97/98), QaScreen.tsx 100.0% (6/6); survivors justified in the allowlist

## Review findings

A cold reader ran the three proofs (green) and found four things and a doubt, all fixed:
- should-fix · sometimes: a Mac with only the Command Line Tools was told to open an Xcode it does not have.
- should-fix · always: W84 still asked for Xcode's own MCP on every iPhone; amended here.
- nit · rare: «Ver el otro QA» could open the work holding an emulator that no longer counts.
- nit · rare: two tests read this Mac's own emulators.
- «Crear un Pixel 8» would have failed for whoever already has an old one of that name.
- found filming it, once: the button stayed grey for some 50 s with no word. Three later launches took 1.5 to 3 s and the cause is not known; now the one lookup that is not needed has 5 s, and the button says what it is doing.
