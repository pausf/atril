# empty-screens, MR

Targets: mr

## Verification criteria

- **M7** (amended) While the lists answered with no forge connected, the screen shall show W1821's block, «Your reviews, without leaving Atril», with two buttons, «Connect GitHub» and «Connect GitLab», each of which opens Settings on that connection with its form open, and an example of three MRs with how critical each is; and its header shall hold no «Refresh»; while the first answer is pending, «Refresh» shows as before. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/mrs.test.ts no forge connected points to ajustes
