/**
 * W1691: how Atril asks Claude one thing and reads one answer. What goes in (a diff, a comment, a log) is written by others, so
 * nothing can be done with it: no tool of Claude Code's and none of the person's MCP servers, which `--tools ''` leaves in.
 */
export const oneShot = (model: 'haiku' | 'sonnet', schema: object, instruction: string): string[] => [
  '-p',
  '--model',
  model,
  '--output-format',
  'json',
  '--tools',
  '',
  '--strict-mcp-config',
  '--no-chrome',
  '--no-session-persistence',
  '--json-schema',
  JSON.stringify(schema),
  instruction
]
