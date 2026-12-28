# Atril

[![ci](https://github.com/pausf/atril/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/pausf/atril/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A Mac app to lead several Claude Code agents at once without losing track of any of them.

Each task gets its own agent, in its own git worktree, following the [Libretto](https://github.com/pausf/libretto-automata) flow: spec, plan, build, review, land. Atril shows what each one is doing and calls you only when one needs you.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/work-dark.png">
  <img alt="Atril: the works of three projects on the left, the chat with one agent, and the steps of its change" src="docs/work-light.png">
</picture>

> **Early software.** Many flows have only been tested against stand-ins, not against real forges, Jira, clusters or phones. Expect rough edges.

## What it does

- **Work.** One row per work with its state in words: working, waiting for you, done. You talk to the agent in a chat that shows its pictures, code and test runs, and open files, pages and code in tabs beside it. Before it runs something that needs your leave, it says what that does.
- **Tasks and board.** Start from a Jira task, from an idea of your own, or from a project you open from disk, GitHub or GitLab. The board shows every task in four columns.
- **Merge requests.** GitHub and GitLab together: what waits for you, threads, checks, code, a score of how critical each one is, review drafts, and merging.
- **QA.** Each work's criteria tried in a browser, an iOS simulator or an Android emulator, with its screenshots.
- **Pods.** What is down in a Kubernetes cluster and what it last said. Atril only reads: it changes nothing in the cluster.
- **Automations and bots.** Routines that run at their time, and your [OpenBot](https://openbot.run) bots if you have it installed, each with what it takes care of at a glance; say what you want a new one for and Atril gets it ready.
- **Skills.** Read, turn on and off, edit and install the Claude Code skills, commands and plugins on your Mac.
- **Dictation.** Say a message instead of typing it. The voice is turned into text on your Mac, with a model that you choose and download once.
- **Phone.** Scan a code and follow the works, answer questions, allow or refuse what an agent asks and start new tasks, over your own network.
- **Other AIs.** An MCP server, off until you turn it on, lets another assistant see and use what Atril has.

In English and Spanish, light and dark, with ten colour themes.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/board-dark.png">
  <img alt="The board: tasks, in progress, test and completed" src="docs/board-light.png">
</picture>

<sub>Sample data.</sub>

## Requirements

- A Mac with Apple silicon
- `git`, `tmux` and [Claude Code](https://claude.com/claude-code), signed in to your own account. Whatever is missing, «First steps» installs it for you in Terminal
- Optional: a Jira account, a GitHub or GitLab token, `kubectl`, Xcode (iOS) or the Android SDK (Android)

Libretto comes with the app. From source, its skills do too, and its command has to be installed: Atril says how.

## Install

Get the `.dmg` from the [latest release](https://github.com/pausf/atril/releases/latest), open it and drag Atril to Applications. It is not signed with an Apple account yet, so macOS stops it the first time: open it, then go to System Settings → Privacy & Security and press «Open Anyway».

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
- Crash reports are off. If you turn on «Send failures to GitHub as a PR» in Settings, Atril scrubs paths, tokens, emails, server addresses and Jira keys on your Mac and opens a **public** issue here with your GitHub account, which a workflow turns into a pull request. The scrubbing is best effort, not a guarantee. The same failure is sent once, and at most 5 a day.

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
