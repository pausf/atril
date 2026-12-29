# empty-screens, Tasks

Targets: work-inbox

## Verification criteria

- **W726** (amended) While Tasks has no Jira token (`unconfigured`), it shall show, in place of the list, W1821's block, «Your Jira tasks, one press from starting», that says that each starts with its own branch and Libretto and that «New task» works without Jira too, with a button «Connect Jira» (W728) and an example of three tasks; «New task» shall stay. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/inbox.test.ts inbox without a jira token links to ajustes
- **I61** While Jira is connected, answers and gives no open task, Tasks shall show W1821's block, «You have no open tasks», that says that those assigned to the person in Jira will be here, with no button and no example.
  Proof: src/renderer/inbox/inbox.test.ts with no open task it says so in its block
