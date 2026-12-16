import { reapTestServers } from '../src/main/test-helpers'

// W1210: workers name their tmux sockets after this run's pid; a run killed before afterEach is reaped by the next.
export default function setup(): () => void {
  process.env['ATRIL_TEST_RUN'] = String(process.pid)
  reapTestServers()
  return () => reapTestServers(process.pid)
}
