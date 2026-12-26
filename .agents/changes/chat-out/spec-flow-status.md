# A message as a comment of the task

Targets: flow-status

## Outcomes

The person's words, from a message of the agent, are in the work's Jira task as a comment that reads well there.

## Scope boundaries

- Out: editing or deleting that comment; pictures; mentions.

## Constraints

- The task is the one in the work's record, never one the window names.

## Prior decisions

- The contract's own comment (F56) is never touched by this one.

## Task breakdown

- The comment.

## Verification criteria

- **F60** When the window asks main to post words in the work's task, main shall add one new comment to it, with its paragraphs, headings, code blocks, lists of one level, bulleted or numbered, bold and code in a line as Jira's own, and everything else as it was written; for a work with no task, without credentials, or with words that are empty or over 30,000 characters, it shall send nothing and say why. A second press with the same words while they are being sent shall not add another; other words shall.
  Proof: src/main/flow/comment.test.ts a message becomes a comment of the work's task
