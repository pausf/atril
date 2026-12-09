# rows-and-welcome — work-inbox

Targets: work-inbox

## Outcomes

With Jira not connected, the sidebar's Jira summary is the one place on Trabajo that says so; the top bar no longer repeats it.

## Scope boundaries

**In:** a test of `JiraSummary`'s unconnected text in `src/renderer/sidebar.test.ts`.
**Out:** any change to `src/renderer/inbox/Inbox.tsx`; what the summary says for a rejected token (I29).

## Prior decisions

- (2026-12-09, rows-and-welcome) The sidebar card keeps «Jira: sin conectar»; the top-bar chip shows only with a token (assumed).

## Verification criteria

- **W824** While no Jira token is saved, the Trabajo sidebar's Jira summary (I12) shall read «Jira: sin conectar» and open Tareas, and the window shall show that text exactly once.
  Proof: src/renderer/sidebar.test.ts with Jira not connected the sidebar says it once
