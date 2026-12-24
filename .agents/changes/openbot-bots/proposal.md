# openbot-bots

Tracker: none
Queued: 2026-12-24

## The ask, verbatim

> y si lo hacemos compatible con openbot que ya existe dentro de nuestro atril?

## Reading

The person's OpenBot agents show in Atril's «Bots» section beside Atril's own watchers (`add-bots`), and a task can be
handed to one of them from the chat.

- Connect, never embed: OpenBot's code is PolyForm Noncommercial and Atril is MIT, so none of it is copied or shipped.
  Atril talks to the OpenBot the person has installed, through its own MCP server.
- The server is off by default. The person creates a connection in OpenBot (Server Settings, MCP access) and pastes its
  URL and key; the key lives in main, like every token. Local: `http://127.0.0.1:28418/mcp`; it rejects browser Origin
  headers, so main makes the calls, never the window.
- First cut: `list_agents` for the tiles, `start_task` with a request id, `wait_for_task` and `get_task_result` for the
  answer, `stop_task`. Routines (schedules) in a second cut.
- A key cannot answer a permission or a question: `waiting_for_person` shows «Answer it in OpenBot».
- Each task spends the plan of the agent's provider: only on the person's press.
- Atril's own watchers (pods, Datadog) stay: they need no other app and spend no quota while they only look.

## To check before the contract

- Which permissions `list_agents` returns avatars with, if any.
- The handshake version Atril's client needs (OpenBot documents up to `2025-11-25`).
- Never tried against a real OpenBot: it is not installed on this Mac.
