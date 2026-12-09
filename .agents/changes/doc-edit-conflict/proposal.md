# doc-edit-conflict

Tracker: none (audit item A8, `bocetos/hallazgos.md`)
Targets: flow-status
Durable decisions: none beyond the criteria

## The ask, verbatim

> The flow documents (Spec / Plan / Checklist) open in an editor modal that stays editable while Claude waits; if Claude (or anything) changes the file on disk while the person has unsaved edits, saving can overwrite Claude's version or the person's text is lost. Wanted: Atril detects that the file changed on disk since the editor loaded it, never overwrites silently, and offers the person «Copy my text» and «Reload» (and keeps their text in the field until they choose). Saving when nothing changed on disk works as today. A Problem-style message (what happened, what it stops, the buttons).

## Decision log

### Session 2026-12-09
- Q: Does main already refuse the save? → A: yes: F16 compares the mtime the draft started from with the file's and writes nothing when they differ. What is missing is the window's side: it only shows a sentence («copia tu texto y vuelve a abrirlo») with no way to copy or reload, and nothing tells the person before they press Guardar. The change keeps the mtime check (no content comparison) (assumed: keep it simple, it already works).
- Q: How does the window tell a conflict from another refusal? → A: main answers `{ conflict: true }` instead of the sentence; F16 is amended (assumed: a typed answer, like the skills editor's `{ conflict, disk }` in K19).
- Q: A deleted file? → A: counts as a conflict too, as today (`!current`) (assumed).
- Q: Only on save, or as soon as the window knows? → A: both: when the documents reload (F14 already re-reads them within a second) and a file with an unsaved draft now has another mtime than the draft started from, the message shows straight away, so the person learns before typing more (assumed).
- Q: Can the person save over it anyway? → A: no: Guardar is off while the message shows; the way out is «Copiar mi texto» then «Volver a cargar» and paste. No «Save mine over it» (assumed: the audit asks never to overwrite; one fewer button).
- Q: What does «Copiar mi texto» do to the message? → A: it copies the draft to the clipboard and its label turns «Copiado»; the message and the text stay, the choice is still «Volver a cargar» or closing (assumed).
- Q: The old sentence's key? → A: removed from `i18n-es.ts` once nothing uses it (assumed).
- Q: (spec-reviewer) W ids in flow-status, whose criteria are all `F`? → A: W671+ as the brief asked, the next free range past the highest id in `.agents/specs` (W651) plus 20 so a concurrent change keeps its own; no `W67x` exists in any spec (assumed).
- Q: (spec-reviewer) What does the window do when the file is deleted? → A: its tab goes with the reload, but the editor keeps the draft on screen with the same Problem until «Volver a cargar», which then opens `proposal.md`; closing still asks about unsaved changes (W674, assumed).
- Q: (spec-reviewer) The Problem's «Ver detalle»? → A: none: there is no technical code to show (assumed).
- Q: (spec-reviewer) A clipboard write that fails, and «Copiado» across tabs? → A: a failed write leaves the label «Copiar mi texto» and throws nothing; «Copiado» belongs to the open file and resets on a tab change or a reload (assumed).
- Q: (spec-reviewer) Several `shall` on one proof? → A: kept, ceiling named: each criterion's test holds every clause of it, one assertion per clause.
- Q: (work-reviewer) A reload that finds no documents at all (the change folder gone) with a draft open? → A: the same as a deleted file: the draft and the Problem stay; W674 widened, proof extended (assumed).
- Q: (work-reviewer) Missing assertions for «no Ver detalle» and «Copiado» resetting? → A: added to W671's and W672's tests.

## Outcomes

When a flow document changes on disk while the person has unsaved edits in it, Atril says so in a Problem above the editor, never writes over the file, keeps the person's text in the editor, and offers «Copiar mi texto» and «Volver a cargar». A save with nothing changed on disk saves as before.

## Scope

**In:** `src/main/flow/document.ts` (the conflict answer) and its test; `src/renderer/flow/DocModal.tsx` and `src/renderer/flow/documents.test.ts`; the `save` return type in `src/preload/api.ts` and the mock in `src/renderer/mockApi.ts` (workspaces' files: a type widening only, no workspaces criterion changes (assumed)); new keys in `src/preload/i18n-es.ts`; a margin for `.edmodal .problem` in `src/renderer/styles.css`.
**Out (named):** comparing contents or merging the two texts; a diff of the two versions; saving over the disk version; a lock against Claude writing between the check and the rename (the ceiling F16 already names); the skills editor (it has its own K19).

## Constraints

- Texts through `t()` with the Spanish in `src/preload/i18n-es.ts`; the message is the shared `Problem` component (no new colours).
- Tests on the mock API and a temp workspace; no tmux, no real app needed.

## Verification criteria

- **F16** (amended) If a save arrives while the agent's state read at that moment is working («Claude está
  escribiendo: no se ha guardado»), or names a change that is not a folder under
  `.agents/changes/` or a file other than `proposal.md` or `spec-<name>.md` directly in it («Ese
  archivo no se puede editar desde Atril»), then Atril shall write nothing and return that message; if the
  file is gone or its mtime differs from the one it was read with, Atril shall write nothing and return
  `{ conflict: true }`; otherwise it shall replace the file atomically.
  Proof: src/main/flow/document.test.ts save refuses unless it is safe
- **W671** When a save of the open file is answered `{ conflict: true }`, or the documents reload while that file has unsaved changes and its mtime is no longer the one the draft started from, the document modal shall show above the editor a Problem «El archivo ha cambiado en el disco mientras editabas.» with «Guardar ahora pisaría esa versión, así que no se guarda hasta que elijas. Tu texto sigue aquí.» and the buttons «Copiar mi texto» and «Volver a cargar», and no «Ver detalle»; while it shows, the editor shall keep the person's text, Guardar shall be disabled and ⌘S shall call no save.
  Proof: src/renderer/flow/documents.test.ts a file changed on disk is never overwritten
- **W672** When the person presses «Copiar mi texto», Atril shall write the editor's text to the clipboard and the button shall read «Copiado» until the open file changes or a reload, with the message and the text left as they were; if the write fails, the label shall stay «Copiar mi texto» and nothing shall throw.
  Proof: src/renderer/flow/documents.test.ts copy my text keeps the conflict open
- **W673** When the person presses «Volver a cargar», Atril shall drop that file's unsaved text, read the documents again and show the file as it is on disk, with the message gone; a later edit and save shall send the mtime just read.
  Proof: src/renderer/flow/documents.test.ts reload shows the file on disk
- **W674** When the documents reload without a file that has unsaved changes open in the editor, or with no documents at all, the editor shall keep the person's text with W671's Problem and Guardar disabled; «Volver a cargar» shall then drop that text and open `proposal.md`.
  Proof: src/renderer/flow/documents.test.ts a file deleted on disk keeps the text

Each test holds every clause of its criterion, one assertion per clause (the ceiling of joining them). The failed clipboard write of W672 is shown by the code (`then(…, () => undefined)`), not by a test (ceiling named).

Saving with nothing changed on disk stays F15 as it is, under its own proof (`edit only while the agent waits`).

## Approach

### Summary

Main already refuses; make the refusal typed and give the window a Problem with two buttons.

### The approach

- `saveDoc`: the mtime/missing branch returns `{ conflict: true }`. Return type `{ mtimeMs } | { error } | { conflict: true }` in `api.ts`.
- `DocModal`: a `clash` set of file names answered conflict. The open file is conflicted when it is in `clash`, or has a draft and is either gone from the documents or dirty with another mtime than the draft started from. It renders `Problem` (fix «Copiar mi texto», alt «Volver a cargar»), disables Guardar and makes `save()` return early; the editor stays rendered while a draft is open even if the documents read as none.
- Copy: `navigator.clipboard.writeText(draft)`, then a `copied` flag turns the label to «Copiado» (reset on a tab change or a reload).
- Reload: delete the draft and the clash entry, `flow.docs(id)` again, set the docs, and open `proposal.md` when the file is no longer there.

### The alternatives it beat

- Comparing contents in main (send the loaded text along): more bytes per save for the same answer the mtime already gives.
- «Guardar el mío encima»: the audit asks never to overwrite; copying and pasting after a reload reaches the same end knowingly.

### Risks

- An mtime that does not change on a write within the same millisecond: not seen with APFS's nanosecond mtimes; the ceiling stays named.

### Complexity deliberately kept

None.

## Checklist

- [x] Tests first, red: F16's conflict answer, W671–W674 in the window · Closes: F16, W671, W672, W673, W674
- [x] Main answers `{ conflict: true }`; DocModal's Problem, copy, reload and a deleted file; Spanish texts, the old sentence's key removed · waits on box 1 · Closes: F16, W671, W672, W673, W674
