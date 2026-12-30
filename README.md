# Atril

[![ci](https://github.com/pausf/atril/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/pausf/atril/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A Mac app to lead several Claude Code agents at once without losing track of any of them.

Each task gets its own agent, in its own git worktree, following the [Libretto](https://github.com/pausf/libretto-automata) flow: spec, plan, build, review, land. Atril shows what each one is doing and calls you only when one needs you.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/work-dark.png">
  <img alt="Atril: the works of three projects on the left, the chat with one agent, and the steps of its change" src="docs/work-light.png">
</picture>

> **Early software.** Many flows have only been tested against stand-ins, not against real forges, Jira, clusters or phones. Expect rough edges.

## How it works

You bring the task and take the decisions. Atril opens a worktree, starts an agent in it and follows it through the flow, so that several can go on at once without stepping on each other.

```mermaid
flowchart LR
    task([Your task]) --> spec[Spec]
    spec --> plan[Plan]
    plan --> cold[Cold read]
    cold --> you{You agree?}
    you -- change it --> spec
    you -- yes --> build[Build, tests first]
    build --> review[Cold review]
    review -- findings --> build
    review --> land[Land]
    land --> mr([Merge request])
```

| Step | What happens | Where you see it |
|---|---|---|
| **Spec** | The agent writes what "done" means, with criteria that can fail, and asks what only you can decide | The question, in the work's chat |
| **Plan** | How it will be built, what else was considered and the list of parts | "Plan", beside the chat |
| **Cold read** | Another agent, that saw none of the conversation, looks for gaps. Then comes the one stop before code | "Needs you" |
| **Build** | Part by part: a test that fails, the change, the test that passes | The bar of the work, and its changes |
| **Cold review** | A fresh reviewer runs every proof again, and what it finds is fixed | The subagents of the work |
| **Land** | The spec of the project is updated and the merge request is opened, with its evidence | "To review" |

A small change skips the middle: the change, its check and a commit.

### The pieces

```mermaid
flowchart TB
    you([You]) --> atril
    phone[Your phone] -- your own network --> atril
    ai[Another AI] -- MCP --> atril
    atril[<b>Atril</b><br/>on your Mac]
    atril <--> agents[Agents<br/>one per task, each in its own worktree]
    atril <--> forge[GitHub, GitLab<br/>and Jira]
    atril -- only reads --> kube[Kubernetes]
```

Each agent is a real Claude Code session in tmux: it goes on if you close Atril, and you can look at its terminal at any time.

## What it does

- **Work.** One row per work with its state in words: working, waiting for you, done. You talk to the agent in a chat that shows its pictures, code and test runs, and open files, pages and code in tabs beside it. Before it runs something that needs your leave, it says what that does.
- **Batuta.** Every project on one screen, once you turn it on in Settings → Appearance: a column for each, with its works and its subagents, what they tell each other, and what they ask, answered right there. Drag a task onto a project to start it, and read what matters of all of them in one panel.
- **Tasks and board.** Start from a Jira task, from an idea of your own, or from a project you open from disk, GitHub or GitLab. The board shows every task in four columns.
- **Merge requests.** GitHub and GitLab together: what waits for you, threads, checks, code, a score of how critical each one is, review drafts, and merging.
- **QA.** Each work's criteria tried in a browser, an iOS simulator or an Android emulator, with its screenshots.
- **Pods.** What is down in a Kubernetes cluster and what it last said. Atril tells you when one that you watch falls and, if you want, Claude looks at why. It only reads: it changes nothing in the cluster.
- **Automations and bots.** Routines that run at their time, one of them to clean caches and unused simulators off your disk, and your [OpenBot](https://openbot.run) bots if you have it installed, each with what it takes care of at a glance; say what you want a new one for and Atril gets it ready.
- **Skills.** Read, turn on and off, edit and install the Claude Code skills, commands and plugins on your Mac.
- **Dictation.** Say a message instead of typing it. The voice is turned into text on your Mac, with a model that you choose and download once.
- **Phone.** Scan a code and follow the works, answer questions, allow or refuse what an agent asks and start new tasks, over your own network.
- **Other AIs.** An MCP server, off until you turn it on, lets another assistant see and use what Atril has.

In English and Spanish, light and dark, with ten colour themes.

## A look inside

**It asks only what you have to decide.** The options, with the one it recommends, right where you write.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/question-dark.png">
  <img alt="The chat with an agent that asks a question with three options, one of them recommended" src="docs/question-light.png">
</picture>

**Every project at once.** Batuta: what each agent is doing, what waits for you and what matters of what they said.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/batuta-dark.png">
  <img alt="Batuta: five projects in columns, a question and a permission to answer, and a panel with what the agents have said" src="docs/batuta-light.png">
</picture>

**Who is doing what.** The subagents of a work, with their time, their branch and what each was asked.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/team-dark.png">
  <img alt="A work with three subagents: one has finished and two are working, each with its time and its branch" src="docs/team-light.png">
</picture>

**Every merge request, and how critical it is.** The conversation, the checks and the code, from GitHub and GitLab.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/mr-dark.png">
  <img alt="A merge request with its score, its checks, its conversation and the code of each thread" src="docs/mr-light.png">
</picture>

**Every task on one board.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/board-dark.png">
  <img alt="The board: tasks, in progress, test and completed" src="docs/board-light.png">
</picture>

**From your phone too.** What waits for you, the team of each work and its chat.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/phone-dark.png">
  <img alt="Three screens of the phone: the works and bots, the subagents of a work and its chat" src="docs/phone-light.png">
</picture>

<sub>The pictures are of the real app, with sample data.</sub>

## Requirements

- A Mac with Apple silicon
- `git`, `tmux` and [Claude Code](https://claude.com/claude-code), signed in to your own account. Whatever is missing, "First steps" installs it for you in Terminal
- Optional: a Jira account, a GitHub or GitLab token, `kubectl`, Xcode (iOS) or the Android SDK (Android)

Libretto comes with the app. From source, its skills do too, and its command has to be installed: Atril says how.

## Install

Get the `.dmg` from the [latest release](https://github.com/pausf/atril/releases/latest), open it and drag Atril to Applications. It is not signed with an Apple account yet, so macOS stops it the first time: open it, then go to System Settings → Privacy & Security and press "Open Anyway".

If there is no release yet, or you would rather build it:

### From source

You also need [Node.js](https://nodejs.org) 24 and [pnpm](https://pnpm.io) 11.

```sh
git clone https://github.com/pausf/atril.git
cd atril
pnpm install
pnpm run rebuild   # downloads Electron and compiles node-pty against it
pnpm dev
```

## Your data

- Tokens stay on your Mac and are used only by Atril's main process, never by its windows.
- Agents run with your own Claude Code account and spend its plan.
- What you dictate never leaves your Mac, and its audio is not kept.
- The phone door and the MCP server are off until you turn them on.
- Crash reports are off. If you turn on "Send failures to GitHub as a PR" in Settings, Atril scrubs paths, tokens, emails, server addresses and Jira keys on your Mac and opens a **public** issue here with your GitHub account, which a workflow turns into a pull request. The scrubbing is best effort, not a guarantee. The same failure is sent once, and at most 5 a day.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Develop

```sh
pnpm dev          # the app, with hot reload
pnpm check:fast   # types, lint and the quick tests
pnpm check        # everything, before a pull request
```

Tests use their own tmux socket and a temporary `ATRIL_HOME`, so they never touch your sessions or data. [CONTRIBUTING.md](CONTRIBUTING.md) says how a change goes in.

## License

Atril is free software under the [MIT License](LICENSE) © 2026 pausf. You can use, change and share it, at work too, as long as you keep the copyright notice.

It includes other people's work, each under its own licence: see [THIRD-PARTY.md](THIRD-PARTY.md). Claude Code and OpenBot are not included: you install them yourself, under their own terms.
