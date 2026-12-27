# phone-install

Tracker: none
Targets: mobile
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> La versión móvil tiene que ser instalable

## Reading

The page already works from the home screen, but it goes there with a picture of the page as its icon and nobody says how. It gets its icon and its name, and says by itself how it is kept on that phone.

## Decision log

### Session 2026-12-27
- Q: An app of each store, or the page kept as an app? → A: the page (assumed: he said a PWA is fine; a store wants a paid account and a review).
- Q: What does Android give without HTTPS? → A: an icon that opens the browser; Chrome only installs from an HTTPS address. Said to the person; an HTTPS address through Tailscale is asked and is another change (assumed).
- Q: Where is it said? → A: in the page, below what waits for the person, until it is installed or put away (assumed).

## Outcomes

On an iPhone, what is kept on the home screen has Atril's icon and name, opens with nothing of the browser around it and is already connected. The page tells how, in the words of that phone, and does not say it again once it is an installed app or the person has said «Got it» (on Android over HTTP the icon opens the browser, so there it is the button).

## Scope boundaries

In: the icon and the name, the page that says how, the words in Settings.

Out: HTTPS, a manifest and a service worker (they do nothing without it); notices with the phone locked; the stores.

## Constraints

- The icon is the only thing served besides the page; it says nothing of the person.
- What waits for the person stays first.

## Prior decisions

- (2026-12-27, phone-install) The Mac serves the icon at an address of its own: an iPhone takes no icon written inside the page.
- (2026-12-27, phone-install) No manifest while the page goes over HTTP: Android ignores it there, and on an iPhone its start address would take the place of the one that carries the key.

## Task breakdown

- The icon, served and named by the page
- How it is installed, told by the page

## Verification criteria

- **PH4** (amended) If a request comes from an unknown or removed phone, cannot be decrypted, or repeats one already seen, then the system shall answer 401 with nothing else and run nothing; if it was sealed more than 60 seconds away from the Mac's clock it shall run nothing and answer, encrypted, only `{ late }` with the Mac's time; if it does not name the door as it last opened, whatever the clocks say, it shall run nothing and answer, encrypted, only that `{ door }`, and the page shall ask once more with it; a body over 256 KB shall get 413 and any address but the page's, `/icon.png` and `/ask` 404.
  Proof: src/main/phone/server.test.ts what is forged, old, repeated or too big runs nothing
  Proof: src/main/phone/server.test.ts what was recorded before it opened again runs nothing
  Proof: src/renderer/phone/ask.test.ts when the Mac opened again it is asked once more
- **PH34** When a phone asks for `/icon.png`, the system shall answer Atril's icon as a PNG, and the page shall name it as its icon, be let load it, and give its own background as the colour of the phone's bar in light and in dark; any other address shall still answer 404.
  Proof: src/main/phone/server.test.ts the icon is served beside the page
- **PH35** While the page is open in the browser with its works read, the system shall say, below what waits for the person, how it is kept on the home screen in that phone: Share in Safari, the menu of Chrome on Android.
  Proof: src/renderer/phone/phone.test.tsx it says how to have it as an app
- **PH36** When the person presses «Got it», the system shall not say it again on that phone; while it is open from the home screen of an iPhone or as an installed app, it shall not say it.
  Proof: src/renderer/phone/phone.test.tsx it says how to have it as an app

## Approach

### Summary

A PNG beside the page's code, packed in the same module that main already serves the page from, and one more address in the server. In the page, a card that looks at whether it is already installed.

### Technical context

`electron.vite.config.ts` (the module), `server.ts` and its test, `Phone.tsx`, `page.css`, Settings' hint, the Spanish texts.

### The approach

The module gives the icon in base64 besides the page, and adds its `<link>` to the head. The card keeps that it was put away as the page keeps what is being written.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| The icon as `data:` in the page | an iPhone only takes icons from an http address |
| A manifest now | see Prior decisions |
| Saying it only in Settings, on the Mac | whoever installs has the phone in their hand |

### Risks

| Risk | What catches it |
|---|---|
| The icon of the home screen opens without the key | seen in the simulator: the address keeps what goes after `#` |

### Validation and rollback

The tests above, and the page in the iPhone simulator and the Android emulator. One revert; nothing migrates.

### Complexity deliberately kept

None.

## Checklist

- [x] The icon, served and named by the page · Closes: PH4, PH34
  Evidence: the phone's tests, and the page added to the home screen and opened from its icon in the iPhone simulator · Mutation: server.ts 100.0% (14/14), Phone.tsx 93.8% (30/32), Phone.tsx 100.0% (1/1); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] How it is installed, told by the page · Closes: PH35, PH36
  Evidence: the phone's tests, and the page added to the home screen and opened from its icon in the iPhone simulator · Mutation: server.ts 100.0% (14/14), Phone.tsx 93.8% (30/32), Phone.tsx 100.0% (1/1); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold work-reviewer ran the proofs, all green, and found two things, both fixed.

1. should-fix: PH4 said that any address but the page's and `/ask` answers 404, against PH34: it is amended.
2. should-fix: on Android the icon opens the browser, so the card came back to who had already followed it: its button says «Got it», which serves for both, and PH36 says so.

Seen in the iPhone simulator (iOS 18.4), pressed as a person would: added from Share, its icon and name, opened with nothing of Safari around it and already connected.
