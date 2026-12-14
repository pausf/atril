# reviewer-findings · workspaces

Targets: workspaces

## Outcomes

The bundled review-work skill writes the settled findings of the cold reviewer into the change document, in the one shape the Libretto panel reads (flow-status W1100).

## Scope boundaries

**In:** `resources/libretto/skills/review-work/SKILL.md` (a step in Step 4, the Output, its version).
**Out (named):** a section for old-layout changes with no `proposal.md`; the work-reviewer agent (it still writes nothing); the upstream Libretto repo.

## Constraints

- The reviewer subagent still writes nothing: the section is review-work's write, as its lessons entry is.

## Prior decisions

- (2026-12-14, reviewer-findings) review-work writes `## Review findings` at the end of `proposal.md` once its fix pass ends: one `- fixed:|stopped:|not ours: <finding> — <what was done>` line per finding in the order they came back, or `Nothing found.` (assumed).

## Verification criteria

- **W1103** The bundled `resources/libretto/skills/review-work/SKILL.md` shall contain, verbatim, the sentence «Once the fix pass ends, write the section `## Review findings` at the end of the change's `proposal.md`, replacing any earlier one: one line per finding, in the order they came back, starting `- fixed:`, `- stopped:` or `- not ours:`, or the single line `Nothing found.` when the reviewer returned nothing found; a reviewer that did not return twice is one `- stopped:` line; a change with no `proposal.md` gets no section.»; and it shall carry a fenced block whose first line is `## Review findings` and whose body, without its fence lines, W1100's parser reads as three findings, `fixed`, `stopped` and `not ours` in that order.
  Proof: src/renderer/flow/findings.test.ts the bundled review-work skill writes the section the panel reads
