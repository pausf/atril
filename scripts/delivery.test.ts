import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'

const read = (path: string): string => readFileSync(path, 'utf8')
const flows = readdirSync('.github/workflows').map((f) => `.github/workflows/${f}`)

it('GitHub runs the same gates as the Mac', () => {
  const ci = read('.github/workflows/ci.yml')
  expect(ci).toMatch(/^ {2}pull_request:$/m)
  // Once for each change, on machines that GitHub always has: a Mac that never came was a red with nothing wrong.
  expect(ci).not.toMatch(/^ {2}push:/m)
  expect(ci).not.toContain('macos')
  for (const step of ['pnpm typecheck', 'pnpm lint', 'pnpm exec vitest run --project ${{ matrix.project }}']) expect(ci).toContain(`- run: ${step}\n`)
  const projects = [...read('vitest.config.ts').matchAll(/test: \{ name: '(\w+)'/g)].map((m) => m[1])
  expect(projects).toHaveLength(2)
  expect(ci).toContain(`project: [${projects.join(', ')}]`)
})

it('a workflow trusts no moving name and starts reading only', () => {
  for (const file of [...flows, '.github/actions/setup/action.yml']) {
    for (const [, used] of read(file).matchAll(/uses: (\S+)/g)) expect(used, file).toMatch(/^(\.\/|[\w.-]+\/[\w./-]+@[0-9a-f]{40}$)/)
  }
  for (const file of ['ci', 'release', 'libretto'].map((f) => `.github/workflows/${f}.yml`)) expect(read(file), file).toMatch(/^permissions:\n {2}contents: read\n\n/m)
  expect(read('.github/workflows/ci.yml')).not.toContain('write')
})

it('a release is not seen before its files', () => {
  const release = read('.github/workflows/release.yml')
  const order = ['release_created', "if: needs.version.outputs.created == 'true'", 'ref: ${{ needs.version.outputs.tag }}', 'actions/setup-go@', 'pnpm dist --publish never', 'shasum -a 256 *.dmg *.zip', 'gh release upload', 'Open Anyway', '--draft=false'].map((s) => release.indexOf(s))
  expect(order).not.toContain(-1)
  expect(order).toEqual([...order].sort((a, b) => a - b))
  const config = JSON.parse(read('release-please-config.json'))
  // A draft has no tag of its own, and without one the next version would not find this one.
  expect([config['release-type'], config.draft, config['force-tag-creation']]).toEqual(['node', true, true])
  expect(JSON.parse(read('.release-please-manifest.json'))).toEqual({ '.': JSON.parse(read('package.json')).version })
})

it('a new Libretto comes in only through the gates', () => {
  const flow = read('.github/workflows/libretto.yml')
  const [, look, tried, land, tell] = flow.split(/^ {2}(?=(?:look|try|land|tell):$)/m)
  // The gates of ci, whatever they are.
  const gates = [...read('.github/workflows/ci.yml').matchAll(/- run: (pnpm (?:typecheck|lint)|pnpm exec vitest run --project )/g)].map((m) => m[1]!)
  expect(gates).toHaveLength(3)
  const steps = ['git clone', 'id: ready', 'scripts/bundle-libretto.mjs', ...gates.slice(0, 2), '--project unit', '--project slow', 'passed=yes', "if: failure() && steps.ready.outcome == 'success'", 'failed=yes'].map((s) => tried!.indexOf(s))
  expect(steps).not.toContain(-1)
  expect(steps).toEqual([...steps].sort((a, b) => a - b))
  // Only on main and never back, and one that did not fit is not tried each hour.
  expect(look).toContain("if: github.ref == 'refs/heads/main'")
  expect(look).toContain('in identical | behind) exit 0 ;; esac')
  expect(look).toContain('grep -qxF "Libretto $tag does not fit in Atril" <<< "$told" && exit 0')
  expect(land).toContain("if: needs.try.outputs.passed == 'yes'")
  expect(tell).toContain("always() && (needs.try.outputs.failed == 'yes' || needs.land.outputs.failed == 'yes')")
  // What runs the new version holds no token that writes, and none of them is ever a red run.
  for (const job of [look, tried]) expect(job).not.toMatch(/: write/)
  for (const job of [look, tried, land, tell]) expect(job).toContain('    continue-on-error: true\n')
  expect(land).not.toContain('pnpm')
})

it('every dependency is named with its licence', () => {
  const rows = read('THIRD-PARTY.md').split('\n').filter((l) => l.startsWith('| '))
  for (const name of ['electron', ...Object.keys(JSON.parse(read('package.json')).dependencies)]) {
    const { license } = JSON.parse(read(`node_modules/${name}/package.json`))
    const row = rows.find((r) => r.includes(`\`${name}\``) || r.includes(`[${name}]`) || r.includes(`[${name.replace(/^@(\w+)\//, '$1-')}]`))
    expect(row, name).toMatch(new RegExp(`\\| ${license}[ ,]`))
  }
})

it('the public documents lead somewhere', () => {
  for (const file of ['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'THIRD-PARTY.md']) {
    for (const [, link, src] of read(file).matchAll(/\]\(([^)\s]+)\)|src(?:set)?="([^"]+)"/g)) if (!(link ?? src)!.startsWith('https://')) expect(existsSync((link ?? src)!), `${file}: ${link ?? src}`).toBe(true)
  }
  expect(read('README.md')).toContain(`[${JSON.parse(read('package.json')).license} License](LICENSE)`)
})
