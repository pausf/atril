# Mutation allowlist

Surviving mutants `pnpm mutate` accepts, one per line: `- <file> | <mutator> | <replacement> — <why it cannot or need not be killed>`.
Matched on all three fields. A justified survivor still counts against the file's 80% floor: kill it with a test when you can.

- src/main/paths.ts | ArrowFunction | () => undefined — the arrow is built once at import (Stryker marks it static), so no test run can switch it on; swapped by hand, paths.test.ts «the user home is HOME when set, else the system one» fails
- src/renderer/App.tsx | ArrayDeclaration | ["Stryker was here"] — the menu subscription's deps: any constant array subscribes once, the same as `[]`; an equivalent mutant
- src/renderer/components/AgentCard.tsx | ArrayDeclaration | ["Stryker was here"] — the waiting clock's deps: any constant array starts one interval, the same as `[]`; an equivalent mutant
- src/renderer/components/WorkspaceList.tsx | OptionalChaining | flows[w.id].checklist — reached only with a `stage`, which is found through `flow.stage`, so `flow` is always there; an equivalent mutant TypeScript cannot see
- src/main/flow/checklist.ts | ArrayDeclaration | ["Stryker was here"] — a line that is not indented and does not say `Evidence:` is never matched, so a box with that first line has the same proof; an equivalent mutant
- src/main/flow/closes.ts | ArrayDeclaration | ["Stryker was here"] — the lines of a document with no criteria section: a line that opens no criterion adds nothing, the same as `[]`; an equivalent mutant
- src/main/jira/split.ts | BlockStatement | {} — the catch of `JSON.parse`: without its `return` the answer stays undefined and the next check returns the same undefined; an equivalent mutant
- src/renderer/inbox/SplitDialog.tsx | ArrayDeclaration | ["Stryker was here"] — lists never drawn before the proposal arrives, the effect's constant deps, the `created` of a rejected call (looked up by `piece`) and the words of «twice», which cannot happen here; equivalent mutants
- src/renderer/inbox/SplitDialog.tsx | ConditionalExpression | // «twice»: a criterion only moves here, so it is never in two. default: — the default without its body returns undefined for «twice», which cannot happen here; an equivalent mutant
- src/main/credentials/jira.ts | ArrowFunction | () => undefined — a store that cannot be read gives undefined instead of null, and the next line answers null for both; an equivalent mutant
- src/main/doctor.ts | BlockStatement | {} — the catch of `JSON.parse` in `signedIn`: without its `return undefined` the function still answers undefined; an equivalent mutant
- src/main/doctor.ts | StringLiteral | "" — the separator of `versionArgs.join(' ')`: every tool has one version argument, so nothing is joined; an equivalent mutant
- src/renderer/components/Setup.tsx | ArrayDeclaration | ["Stryker was here"] — the rows of a report that has not arrived: a string has no `tool`, so the filter drops it, the same as `[]`; an equivalent mutant
- src/main/flow/proof.ts | ArrayDeclaration | ["Stryker was here"] — the starting list of sections or of a section's lines: one more line of plain words holds no link, so no answer changes; an equivalent mutant
- src/renderer/flow/ProofVideo.tsx | UpdateOperator | --latest.current — the ask's number: counting down gives each ask its own number too, and only equality is read; an equivalent mutant
- src/renderer/flow/ProofVideo.tsx | StringLiteral | "" — the state `no`: only `sending`, `yes` and an object are ever looked for, so any other word reads the same; an equivalent mutant
- src/renderer/flow/ProofVideo.tsx | ArrayDeclaration | [] — the deps of `ask` and its effect: the parent's key remounts it per work, so only a language change differs, and there the check is asked again with the same answer; an equivalent mutant
- src/main/flow/closes.ts | Regex | /[,\s]/ — splits the ids one separator at a time: the empty pieces are dropped by `ID.test`; an equivalent mutant
- src/main/flow/closes.ts | Regex | /\s*[-*]\s+/ — the test and the replace of `start` check the same prefix, so loosening one leaves the other to refuse the line; an equivalent mutant
- src/main/flow/closes.ts | Regex | /^\s*[-*]\s/ — a second space is taken by the replace after it; an equivalent mutant
- src/main/flow/closes.ts | Regex | /\s*[-*]\s+\*\*[^*]+\*\*/ — runs only on the line `start` found, whose first match is its own prefix; an equivalent mutant
- src/main/ui.ts | StringLiteral | "" — `auto` in THEMES and `original` in PALETTES: an unknown value already falls back to that same word; an equivalent mutant
- src/renderer/components/Projects.tsx | ArrowFunction | () => undefined — the cleanup of a listener whose only act is a state change, which React ignores once unmounted; an equivalent mutant
- src/renderer/components/Projects.tsx | ArrayDeclaration | ["Stryker was here"] — a constant dependency list, as good as an empty one; an equivalent mutant
