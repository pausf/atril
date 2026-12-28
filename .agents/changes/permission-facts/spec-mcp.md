# permission-facts, mcp

Targets: mcp

## Outcomes

- Another AI knows what is asked for and what is no longer asked.

## Scope boundaries

- In: reading and taking back. Out: saying «always», which is for the person.

## Constraints

- Who asks from outside never decides what is safe: main judges again.

## Prior decisions

- One file of rules for all.

## Task breakdown

- Two tools and what `work_question` gives.

## Verification criteria

- **MC24** Another AI shall read the verdict and the facts in `work_question`; `allow_agent` shall go on allowing once and asking for leave, and saying «always» shall be left out, with why: it is for the person to stop being asked. `list_allowed` and `ask_again` shall read and take out what is kept.
  Proof: src/main/mcp/tools.test.ts what is always allowed is read and taken back from outside
