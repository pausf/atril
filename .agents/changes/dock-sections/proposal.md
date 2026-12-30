Targets: workspaces
Queued: 2026-12-30
Durable decisions: none

# Each section with its own shape

> «La sección de libretto me sobra» · «cada sección tiene que tener su protagonismo» · «Tiene que tener las mismas funcionalidades que tenía»

## Reading

With the dock, the Libretto section goes: its ideas are beside the tasks and its lessons beside the skills. Nothing it did is lost.

## Decision log

### Session 2026-12-30
- Q: where do the checks of the specs go? → A: with the lessons: both say how well the repo's papers hold (assumed)

## Outcomes

One section less, and everything it did where one looks for it.

## Scope boundaries

In: the dock look. Out: the usual look, that keeps its section.

## Constraints

The same screen draws both, so neither can drift from the other.

## Prior decisions

None that lasts.

## Task breakdown

- the ideas beside the tasks, the lessons beside the skills

## Verification criteria

- **W1900** While the dock is chosen, the bar shall have no Libretto: Tasks shall have the queued ideas and what is under way beside the tasks, and Skills the lessons and the check of the specs beside the skills, each by a button that says which is in front; whatever opened Libretto shall open the ideas. In the usual look the section shall stay whole.
  Proof: src/renderer/dock/halves.test.tsx the ideas are in tasks and the lessons in skills
  Proof: src/renderer/dock/halves.test.tsx the usual look keeps its section whole

## Approach

`Libretto` draws one part when told, and `Halves` puts the choice above. The screen's id stays, so notices, search and MCP reach it as before.

## Checklist

- [ ] the ideas and the lessons in their sections · Closes: W1900
