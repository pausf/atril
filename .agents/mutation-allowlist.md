# Mutation allowlist

Surviving mutants `pnpm mutate` accepts, one per line: `- <file> | <mutator> | <replacement> — <why it cannot or need not be killed>`.
Matched on all three fields. A justified survivor still counts against the file's 80% floor: kill it with a test when you can.

- src/main/paths.ts | ArrowFunction | () => undefined — the arrow is built once at import (Stryker marks it static), so no test run can switch it on; swapped by hand, paths.test.ts «the user home is HOME when set, else the system one» fails
- src/renderer/App.tsx | ArrayDeclaration | ["Stryker was here"] — the menu subscription's deps: any constant array subscribes once, the same as `[]`; an equivalent mutant
- src/renderer/components/AgentCard.tsx | ArrayDeclaration | ["Stryker was here"] — the waiting clock's deps: any constant array starts one interval, the same as `[]`; an equivalent mutant
- src/renderer/components/WorkspaceList.tsx | OptionalChaining | flow.checklist — reached only with a `stage`, which is found through `flow.stage`, so `flow` is always there; an equivalent mutant TypeScript cannot see
- src/main/flow/checklist.ts | ArrayDeclaration | ["Stryker was here"] — a line that is not indented and does not say `Evidence:` is never matched, so a box with that first line has the same proof; an equivalent mutant
- src/main/flow/report.ts | ArrayDeclaration | ["Stryker was here"] — the lines of a document with no criteria section: a line that opens no criterion adds nothing, the same as `[]`; an equivalent mutant
- src/main/jira/split.ts | BlockStatement | {} — the catch of `JSON.parse`: without its `return` the answer stays undefined and the next check returns the same undefined; an equivalent mutant
- src/renderer/inbox/SplitDialog.tsx | ArrayDeclaration | ["Stryker was here"] — lists never drawn before the proposal arrives, the effect's constant deps, the `created` of a rejected call (looked up by `piece`) and the words of «twice», which cannot happen here; equivalent mutants
- src/renderer/inbox/SplitDialog.tsx | ConditionalExpression | // «twice»: a criterion only moves here, so it is never in two. default: — the default without its body returns undefined for «twice», which cannot happen here; an equivalent mutant
- src/main/credentials/jira.ts | ArrowFunction | () => undefined — a store that cannot be read gives undefined instead of null, and the next line answers null for both; an equivalent mutant
- src/main/doctor.ts | BlockStatement | {} — the catch of `JSON.parse` in `signedIn`: without its `return undefined` the function still answers undefined; an equivalent mutant
- src/main/doctor.ts | StringLiteral | "" — the separator of `versionArgs.join(' ')`: every tool has one version argument, so nothing is joined; an equivalent mutant
- src/renderer/components/Setup.tsx | ArrayDeclaration | ["Stryker was here"] — the rows of a report that has not arrived: a string has no `tool`, so the filter drops it, the same as `[]`; an equivalent mutant
