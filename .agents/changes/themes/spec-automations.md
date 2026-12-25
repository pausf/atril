# Automations: what is read is already kept

Targets: automations

Found by the gates of this change: three tests of automations went red on a loaded Mac.

## Outcomes

A run seen as finished can be run again at once, without «Ya se está ejecutando».

## Scope boundaries

Out: the order of the runs and what each one keeps.

## Constraints

None new.

## Prior decisions

- Reading waits for the queue of changes, rather than the queue telling twice: there is one place where the screen reads (assumed, 2026-12-25).

## Task breakdown

- The read waits for the write.

## Verification criteria

- **AU19** When the automations are read while a change of theirs is being written, main shall answer once it is on disk: a run just started shall read as running, and one read as finished shall accept another run at once.
  Proof: src/main/automations.test.ts what is read is already kept
