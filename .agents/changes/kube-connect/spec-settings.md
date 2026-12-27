# Kubernetes in Ajustes

Targets: settings

## Verification criteria

- **S51** (amended) Ajustes shall show an index «Secciones de Ajustes» with, in this order and each with its icon, «Conexiones», «Repos», «Kubernetes», «Avisos del Mac», «Apariencia e idioma», «Otras IA» and «Ayuda», and beside it only the section chosen, from its top, the others mounted and hidden: the connections, under the sentence about the tokens, which leaves the header; the repos; the clusters; the notifications; the appearance and the language; the door for other AIs; the crash reports and the diagnostics. Ajustes shall open on «Conexiones». One test holds a case per clause.
  Proof: src/renderer/settings/menu.test.tsx one section at a time
- **S53** (amended) The index shall say under each name how it stands, from what Ajustes has already read: the connections, how many of the three are connected; the repos, how many; the clusters, how many; the appearance, the theme and the language chosen; the notifications, how many kinds the person has set to «Mac», whatever macOS then lets through; the other AIs, whether they can come in; the help, «Fallos y diagnóstico». Until it is read, or if it could not be, nothing. One test holds a case per clause.
  Proof: src/renderer/settings/menu.test.tsx the index says how each stands
