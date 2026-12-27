# Contributing

Issues and pull requests are welcome, in English.

1. **Say what is wrong or missing first.** Open an issue unless it is a small fix.
2. **Branch from `main`**, one change per branch. `pnpm install` turns on the git hooks.
3. **Write the test before the code** and see it fail. Specs live in `.agents/specs/`; each criterion names the test that proves it.
4. **Run `pnpm check`.** The same checks run on GitHub for every pull request.
5. **Name commits the [conventional](https://www.conventionalcommits.org) way**: `feat(chat): …`, `fix(mr): …`. The next version and its notes come from them.

Words on screen go through `t()`, in English, with their Spanish in `src/preload/i18n-es.ts`. Colours are only the tokens in the stylesheet. The rest of the conventions are in [CLAUDE.md](CLAUDE.md).

What you send is released under the [MIT License](LICENSE).
