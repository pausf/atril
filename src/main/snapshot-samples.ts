// Invented data the development photographs show: nothing here decides anything, so `pnpm mutate` skips it.
import { parseDiff } from './forge/page'
import type { MrDrafts, MrItem, MrLists, MrPage, MrScoreState, MrThreads, Notice, SubagentEntry, SubagentLine } from '../preload/api'

export function fakeMrs(): MrLists {
  const ago = (h: number): string => new Date(Date.now() - h * 3600_000).toISOString()
  const gh = (n: number, title: string, project: string, author: string, ci: MrItem['ci'], added: number, removed: number, files: number, h: number): MrItem => ({ forge: 'github', url: `https://github.com/${project}/pull/${n}`, title, project, author, ci, added, removed, files, updatedAt: ago(h), head: `h${n}` })
  const gl = (n: number, title: string, project: string, author: string, ci: MrItem['ci'], files: number, h: number): MrItem => ({ forge: 'gitlab', url: `https://gitlab.com/${project}/-/merge_requests/${n}`, title, project, author, ci, files, updatedAt: ago(h), head: `h${n}` })
  return {
    connected: ['github', 'gitlab'],
    mine: [gh(41, 'Calendario de festivos por provincia', 'pausf/shop-web', 'pausf', 'running', 286, 12, 6, 2), gl(17, 'Cola de reintentos para pagos', 'acme/payments-service', 'pausf', 'pass', 9, 30)], // i18n-ignore
    review: [gh(88, 'Filtros persistentes en el listado del vendedor', 'acme/cms-admin', 'marta', 'fail', 140, 52, 9, 5), gl(203, 'Índices para el listado de ofertas', 'acme/sourcing-service', 'jordi', 'pass', 3, 26)], // i18n-ignore
    following: [gh(12, 'Quitar el flag antiguo del carrusel', 'acme/shop-web', 'laia', 'none', 18, 64, 3, 70)], // i18n-ignore
    more: { mine: [], review: [], following: [] },
    errors: []
  }
}

// ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=notices photographs a believable feed without any forge.
export function fakeNotices(): Notice[] {
  const at = (m: number): number => Date.now() - m * 60_000
  const [mine, other] = fakeMrs().mine
  const [review, failing] = fakeMrs().review
  const [followed] = fakeMrs().following
  return [
    { id: 'a1', kind: 'review', at: at(4), read: false, title: review!.title, url: review!.url, forge: review!.forge },
    { id: 'a2', kind: 'agent', at: at(12), read: false, title: 'feat/holidays-by-province', workspaceId: 'none' }, // i18n-ignore
    { id: 'a3', kind: 'comment', at: at(35), read: false, title: mine!.title, url: mine!.url, forge: mine!.forge },
    { id: 'a4', kind: 'ci', at: at(90), read: true, title: failing!.title, url: failing!.url, forge: failing!.forge },
    { id: 'a5', kind: 'following', at: at(180), read: true, title: followed!.title, url: followed!.url, forge: followed!.forge },
    { id: 'a6', kind: 'opened', at: at(600), read: true, title: other!.title, url: other!.url, forge: other!.forge },
    { id: 'a7', kind: 'gone', at: at(1500), read: true, title: 'Migrar el cron de stock a colas', url: 'https://github.com/acme/shop-web/pull/7', forge: 'github' } // i18n-ignore
  ]
}

export function fakeScores(): Record<string, MrScoreState> {
  const [mine] = fakeMrs().mine
  const [review] = fakeMrs().review
  const at = new Date().toISOString()
  return {
    [mine!.url]: {
      state: 'done',
      score: {
        head: mine!.head,
        lang: 'es',
        at,
        metrics: { added: 286, removed: 12, files: 6, tests: true, size: 'M' },
        ai: {
          difficulty: 3,
          risk: 2,
          what: 'Añade un calendario de festivos por provincia y lo usa para calcular la fecha prometida de entrega.', // i18n-ignore
          why: 'La lógica es acotada y viene con tests, pero toca la fecha que ve el cliente y depende de datos externos del BOE.', // i18n-ignore
          where: ['src/Delivery/PromiseDate.php: el salto de festivos', 'La importación del BOE: qué pasa si cambia el formato'] // i18n-ignore
        }
      }
    },
    [review!.url]: {
      state: 'done',
      score: { head: 'old0000', lang: 'es', at, metrics: { added: 140, removed: 52, files: 9, tests: false, size: 'M' }, ai: { difficulty: 4, risk: 4, what: 'Guarda los filtros del listado del vendedor entre visitas.', why: 'Toca estado compartido y no trae tests.', where: ['El almacenamiento de filtros'] } } // i18n-ignore
    }
  }
}

export function fakeThreads(): MrThreads {
  const at = (h: number): string => new Date(Date.now() - h * 3600_000).toISOString()
  return {
    more: false,
    threads: [
      {
        id: '1',
        forge: 'github',
        file: 'src/Delivery/PromiseDate.php',
        line: 48,
        code: '+        if ($this->holidays->isHoliday($date, $province)) {',
        comments: [
          { id: '1', author: 'marta', at: at(20), body: '¿Qué pasa si la provincia no viene en el pedido? Aquí petaría con null.' }, // i18n-ignore
          { id: '2', author: 'pausf', at: at(6), body: 'Buena pregunta: cae al calendario nacional. Lo cubro con un test.' }, // i18n-ignore
          { id: '3', author: 'marta', at: at(1), body: 'Perfecto. ¿Puedes añadir también el caso de Ceuta y Melilla?' } // i18n-ignore
        ],
        yourTurn: true
      },
      {
        id: 'general',
        forge: 'github',
        comments: [{ id: '9', author: 'jordi', at: at(3), body: 'Lo he probado en preview y la fecha sale bien para Madrid y Barcelona. 👍' }], // i18n-ignore
        yourTurn: true
      }
    ]
  }
}

// ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=subagents photographs two running subagents and one finished.
export function fakeSubagents(): SubagentEntry[] {
  const at = Math.floor(Date.now() / 1000)
  return [
    { id: 's1', type: 'explorer', description: 'Leer cómo se calcula la fecha de entrega', startedAt: at - 200, endedAt: at - 155 }, // i18n-ignore
    { id: 's2', type: 'general-purpose', description: 'Migrar el calendario de festivos a la nueva tabla', startedAt: at - 80 }, // i18n-ignore
    { id: 's3', type: 'Plan', startedAt: at - 12 }
  ]
}

// ponytail: dev-only, every fake subagent answers the same believable log.
export function fakeSubagentLog(): SubagentLine[] {
  return [
    { kind: 'prompt', text: 'Migra el calendario de festivos de shop-web a la tabla holidays.\nMantén la API de HolidayCalendar.' }, // i18n-ignore
    { kind: 'thinking', text: '' },
    { kind: 'text', text: 'Primero miro dónde se lee el calendario.' }, // i18n-ignore
    { kind: 'tool', text: 'Grep(HolidayCalendar)' },
    { kind: 'result', text: 'src/Delivery/PromiseDate.php\nsrc/Delivery/HolidayCalendar.php\ntests/Delivery/PromiseDateTest.php', more: 2 },
    { kind: 'tool', text: 'Read(src/Delivery/HolidayCalendar.php)' },
    { kind: 'result', text: '<?php\nnamespace Shop\\Delivery;\nfinal class HolidayCalendar', more: 41 },
    { kind: 'text', text: 'Lee un YAML por provincia. Lo cambio por un repositorio sobre holidays.' }, // i18n-ignore
    { kind: 'tool', text: 'Edit(src/Delivery/HolidayCalendar.php)' },
    { kind: 'result', text: 'The file src/Delivery/HolidayCalendar.php has been updated.' },
    { kind: 'tool', text: 'Bash(vendor/bin/phpunit tests/Delivery)' },
    { kind: 'thinking', text: '' }
  ]
}

// ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=mr-lens photographs the Libretto drafts: open, published, sent.
export function fakeDrafts(): MrDrafts {
  return {
    head: 'h41',
    stale: false,
    canSend: true,
    drafts: [
      { id: 'd1', lens: 'security', severity: 'blocks', frequency: 'always', healing: 'sticks', file: 'src/Delivery/PromiseDate.php', line: 48, text: 'La provincia llega del pedido sin validar y se usa como clave del calendario: un valor inesperado rompe el cálculo.', state: 'open' }, // i18n-ignore
      { id: 'd2', lens: 'tests', severity: 'should-fix', frequency: 'sometimes', healing: 'sticks', text: 'No hay ningún test del salto de festivos en domingo.', state: 'open' }, // i18n-ignore
      { id: 'd3', lens: 'reliability', severity: 'nit', frequency: 'rare', healing: 'sticks', file: 'src/Delivery/Import.php', line: 12, text: 'Si el BOE cambia el formato, la importación falla en silencio.', state: 'published' }, // i18n-ignore
      { id: 'd4', lens: 'design', severity: 'nit', frequency: 'sometimes', healing: 'self-heals', file: 'src/Delivery/PromiseDate.php', text: 'El calendario nacional y el provincial podrían compartir una sola interfaz.', state: 'sent' } // i18n-ignore
    ]
  }
}

// ponytail: dev-only, the MR page photos show a believable diff with the threads and drafts above on their lines.
export function fakePage(): MrPage {
  const promise = parseDiff(
    [
      'diff --git a/src/Delivery/PromiseDate.php b/src/Delivery/PromiseDate.php',
      '--- a/src/Delivery/PromiseDate.php',
      '+++ b/src/Delivery/PromiseDate.php',
      '@@ -44,7 +44,9 @@ final class PromiseDate',
      '     public function for(Order $order): \\DateTimeImmutable',
      '     {',
      '         $date = $this->clock->today();',
      '-        if ($this->holidays->isHoliday($date)) {',
      '+        $province = $order->province();',
      '+        if ($this->holidays->isHoliday($date, $province)) {',
      '             $date = $date->modify(\'+1 day\');',
      '         }',
      '         return $date;',
      'diff --git a/src/Delivery/Import.php b/src/Delivery/Import.php',
      '--- a/src/Delivery/Import.php',
      '+++ b/src/Delivery/Import.php',
      '@@ -10,3 +10,4 @@',
      '     $rows = $this->boe->fetch();',
      '+    $rows = array_filter($rows);',
      '     foreach ($rows as $row) {',
      '+        $this->store($row);',
      'diff --git a/.agents/changes/holidays-by-province/proposal.md b/.agents/changes/holidays-by-province/proposal.md',
      '--- /dev/null',
      '+++ b/.agents/changes/holidays-by-province/proposal.md',
      '@@ -0,0 +1,2 @@',
      '+# holidays-by-province',
      '+'
    ].join('\n')
  )
  return { files: promise, reviewers: [{ name: 'marta', state: 'changes' }, { name: 'jordi', state: 'approved' }, { name: 'laia', state: 'pending' }], contract: 'holidays-by-province' }
}
