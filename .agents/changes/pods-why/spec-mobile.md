# pods-why, on the phone

Targets: mobile

## Outcomes

- Away from the Mac, the notice of a fall says why too.

## Scope boundaries

- In: the list of notices of the phone. Out: asking Claude from the phone to look into a pod.

## Constraints

- The answer goes as every other text of a notice: with no path of the Mac.

## Prior decisions

- What the Mac shows below the notice (P40), the phone shows in the same line.

## Task breakdown

- The notice's words with the answer.

## Verification criteria

- **PH69** When a notice of a fall has what Claude saw in it (P38), the phone shall show it after the notice's own words.
  Proof: src/main/phone/ops.test.ts the lists go without where things are
