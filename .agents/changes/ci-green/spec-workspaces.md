# GitHub's checks can be trusted: workspaces

Targets: workspaces

## Outcomes

- A permission is asked at once however long its command is, and an agent starts on a busy Mac.

## Scope boundaries

**In:** how long a command takes to be judged; starting anything in a pane.

## Constraints

- What is not read whole is never called safe for it.

## Prior decisions

- Over 50,000 characters the messages of a command are not taken out: their search grows with the square of its length. With them in, a word of the dangerous ones that is only text makes it more careful, never less.

## Task breakdown

- The command; the agent.

## Verification criteria

- **W1714** (amended) Main shall judge a command by fixed rules into `safe`, `careful` or `unknown`, with up to three facts, each good, bad or neutral. `careful`: a push, and with force that it overwrites what is there; deleting files, with `rm`, `git clean` or `git reset --hard`; publishing a package; `sudo`; what is downloaded and given to a shell; `kubectl` other than looking; creating or merging an MR. `safe`: only a command of one line whose words, parted by single spaces, have nothing but letters, digits and `_@%+=:,./-`, and that starts exactly with one of: `npm`, `pnpm`, `yarn` or `bun`, with or without `run`, and `test`, `lint` or `typecheck`; `pnpm exec` or nothing, and `vitest`, `jest`, `eslint` or `pytest`; the same and `tsc` with `--noEmit` among its words; `go test`; `cargo test`; `git` and `status`, `log`, `diff` or `show`. Of the words that follow, one that starts with `-` shall be in the list of known ones (`--`, `--run`, `run`, `--coverage`, `--silent`, `--verbose`, `--ci`, `--bail`, `--watch=false`, `--noEmit`, `--stat`, `--oneline`, `--cached`, `--staged`, `--name-only`, `-v`, `-x`, `-q`), and none shall be `init`, start with `/` or `@`, have `..` or name `.env`, a key, a secret, a token or a credential. Everything else is `unknown`, and installing packages and `npx` say that they go to the internet; `--coverage` adds that it writes in the folder of the coverage. A dangerous part anywhere in a longer command makes it `careful`, whatever the quotes and comments before it, and in capitals too; the plain message of a commit or an MR is not one, except as W1717 says. An edit is `unknown` with «Changes {file}». Ceiling: rules over the text; what a script of the project does inside is not known, so its facts say «should not».
  Proof: src/main/permission.test.ts each command is judged by what it says
- **W1717** Where a command is longer than 50,000 characters, Atril shall judge it with its messages in it, so that no command takes seconds.
  Proof: src/main/permission.test.ts a long command is judged at once
- **W1718** If tmux says that it could not start what goes in a pane (`fork failed`), a new session, an agent in its pane or one beside another, then Atril shall ask it again, three times in all, before it says so.
  Proof: src/main/tmux.test.ts a Mac with no terminal free for a moment is asked again
