# qa-blockers · work-inbox

Targets: work-inbox

## Outcomes

A branch proposed from the text keeps whole words: it is never cut in the middle of one.

## Scope boundaries

**In:** `src/renderer/inbox/branch.ts`; test `src/renderer/inbox/owntask.test.ts`.
**Out:** a branch the person edited (it stays as they left it).

## Prior decisions

- (2026-12-16, qa-blockers) A proposed branch keeps as many whole words as fit in 40 characters, with no five-word limit (assumed).

## Verification criteria

- **I24** (amended) While the person has not edited the branch, the branch shall be as many leading words of the text as fit in 40 characters joined by hyphens, a word being a run of `[a-z0-9]` after lower-casing and removing accents; only a first word longer than 40 characters is cut, at 40 («Añadir filtro de Laboratorios» → `anadir-filtro-de-laboratorios`; «fix: bug-in api, ya» → `fix-bug-in-api-ya`; «Una frase bastante larga con muchísimas palabras» → `una-frase-bastante-larga-con-muchisimas`); once the person changes the field in any way, it shall stay as they left it.
  Proof: src/renderer/inbox/owntask.test.ts branch follows the text until edited
