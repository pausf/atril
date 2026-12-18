import { defineConfig } from 'vitest/config'

// W1329: a real run with the slow project's setup and teardown, driven by test/tmux-leaks.test.ts.
export default defineConfig({
  test: {
    root: new URL('../..', import.meta.url).pathname,
    include: ['test/leak-run/leak.fixture.ts'],
    setupFiles: ['./test/setup.ts'],
    globalSetup: ['./test/tmux-leaks.ts']
  }
})
