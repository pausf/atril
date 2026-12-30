# Automations that survive

Targets: automations

## Outcomes

- A disk that is full or refuses a write takes no automation away, and does not stop the one that would free it.
- A change of hour runs nothing twice.

## Scope boundaries

In: opening, starting a run, and the times of the week. Out: a damaged file, that goes on being set aside.

## Constraints

- The file of automations keeps its shape.

## Prior decisions

- **What only reads or frees room goes on without its record; what spends the plan does not**, 2026-12-30 (assumed).

## Task breakdown

- the file · the first write of a run · the hour

## Verification criteria

- **AU2** (amended) While Atril is open, main shall run each automation that is on once its time has passed since its last run or, with none, since it was saved or turned on, in local time, and once only however many were missed; one already running shall not start again. An hour that does not exist one day, because the clocks go forward, counts that day as the next one that does, and no other day moves for it. Ceiling: one test holds a case per kind of time.
  Proof: src/main/automations.test.ts each one runs at its time and once
  Proof: src/main/automations.test.ts the night the clocks go forward runs nothing twice
  Proof: src/main/automations.test.ts an hour that a day ends without is the first of the next
- **AU36** If what the last Atril left running cannot be written as cut when opening, then main shall go on with the automations and runs it has read, those cut as failed (AU7), shall tell them now even if the next Atril tells them again, and shall leave the file where it is; only a file that is not one of automations shall be set aside.
  Proof: src/main/automations.test.ts a write that fails on opening loses nothing
- **AU37** If the beginning of a run cannot be written, then a check, `disk` included, shall go on with it in memory, without waking its bot and, with news for it, saying so in its lines, and a request shall end as failed, saying why, without opening a work; neither shall be left as running, and running one by hand shall answer as always. If only its end cannot be written, its notice (AU7) shall be given all the same. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a run whose beginning cannot be written does not stay running
