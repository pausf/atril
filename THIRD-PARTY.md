# Third-party work

What Atril ships that other people wrote. Each keeps its own licence; [LICENSE](LICENSE) covers the rest.

| What | Licence | Where its text is |
|---|---|---|
| [Electron](https://github.com/electron/electron) (`electron`) | MIT, and Chromium's own notices | inside its package |
| [React](https://github.com/facebook/react) (`react`, `react-dom`) | MIT | inside its package |
| [xterm.js](https://github.com/xtermjs/xterm.js) (`@xterm/xterm`, `@xterm/addon-fit`) | MIT | inside its package |
| [node-pty](https://github.com/microsoft/node-pty) | MIT | inside its package |
| [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) (`@modelcontextprotocol/server`) | Apache-2.0 | inside its package |
| [noble-ciphers](https://github.com/paulmillr/noble-ciphers) | MIT | inside its package |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | MIT | its source header |
| [transcribe.cpp](https://github.com/handy-computer/transcribe.cpp) (`transcribe-cpp`) and [Koffi](https://github.com/Koromix/koffi) (`koffi`), that loads it | MIT | inside their packages |
| Bot drawings, worked out from [bloub](https://github.com/NorbertBodziony/bloub) | MIT | [`bot-shapes.LICENSE`](src/renderer/bots/bot-shapes.LICENSE) |
| 67 icons of [Lucide](https://github.com/lucide-icons/lucide), for what each bot takes care of | ISC, and MIT for those that come from Feather | [`bot-icons.LICENSE`](src/preload/bot-icons.LICENSE) |
| Libretto and the skills it carries | MIT | [`resources/libretto/THIRD-PARTY.md`](resources/libretto/THIRD-PARTY.md) |
| The Go modules compiled into the `libretto` command, [Bubble Tea](https://github.com/charmbracelet/bubbletea) and [Lip Gloss](https://github.com/charmbracelet/lipgloss) among them | MIT, BSD-3-Clause | [`libretto-modules.LICENSE`](resources/libretto-modules.LICENSE) |

Dictation downloads the model that the person chooses; none comes with Atril:

| Model | Licence |
|---|---|
| [Parakeet v3](https://huggingface.co/handy-computer/parakeet-tdt-0.6b-v3-gguf), by NVIDIA | CC-BY-4.0 |
| [Whisper small](https://huggingface.co/handy-computer/whisper-small-gguf), by OpenAI | Apache-2.0 |
| [Whisper turbo](https://huggingface.co/handy-computer/whisper-large-v3-turbo-gguf), by OpenAI | MIT |

A new dependency adds its row here in the same change.
