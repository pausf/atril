import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import { build, type Plugin, type Rolldown } from 'vite'

const PHONE = join(import.meta.dirname, 'src/renderer/phone')

/** The phone's page as one text, so that what main serves needs no other file (PH10). */
const phonePage = (): Plugin => ({
  name: 'phone-page',
  resolveId: (id) => (id === 'virtual:phone-page' ? `\0${id}` : undefined),
  async load(id) {
    if (id !== '\0virtual:phone-page') return
    const { output } = (await build({ configFile: false, root: PHONE, logLevel: 'warn', plugins: [react()], build: { write: false, modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 1e6 } })) as Rolldown.RolldownOutput
    const text = (end: string): string => output.map((f) => (!f.fileName.endsWith(end) ? '' : f.type === 'chunk' ? f.code : String(f.source))).join('')
    const page = text('.html')
      .replace(/<script[^>]*><\/script>|<link rel="stylesheet"[^>]*>/g, '')
      .replace('</head>', () => `<link rel="apple-touch-icon" href="/icon.png"><link rel="icon" href="/icon.png"><style>${text('.css')}</style></head>`)
      // A `</script` inside the code would end it there.
      .replace('</body>', () => `<script type="module">${text('.js').replaceAll('</script', '<\\/script')}</script></body>`)
    return `export default ${JSON.stringify(page)}\nexport const icon = '${await readFile(join(PHONE, 'icon.png'), 'base64')}'`
  }
})

export default defineConfig({
  main: {
    plugins: [phonePage()],
    // DC4: the engine of dictation is a process of its own, so a file of its own.
    build: { rolldownOptions: { input: { index: join(import.meta.dirname, 'src/main/index.ts'), dictation: join(import.meta.dirname, 'src/main/dictation/engine.ts') } } }
  },
  preload: {},
  renderer: { plugins: [react()] }
})
