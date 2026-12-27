# dictation: settings

Targets: settings

## Outcomes

- In Settings I find «Dictado» after «Otras IA», and under its name the model it uses.

## Scope boundaries

**In:** the index of Settings and what it says of the new section. What the section holds is DC11, in `dictation`.

**Out:** the other sections, which stay as they are.

## Constraints

- The index says only what Settings has already read, as with the others.

## Prior decisions

- After «Otras IA» and before «Ayuda»: «Ayuda» stays the last one (assumed).

## Task breakdown

- The section in the index, with the first box of the change.

## Verification criteria

- **S51** (amended) Ajustes shall show an index «Secciones de Ajustes» with, in this order and each with its icon, «Conexiones», «Repos», «Avisos del Mac», «Apariencia e idioma», «Móvil», «Otras IA», «Dictado» and «Ayuda», and beside it only the section chosen, from its top, the others mounted and hidden: the connections, under the sentence about the tokens, which leaves the header; the repos; the notifications; the appearance and the language; the door for the phone; the door for other AIs; the models of dictation; the crash reports and the diagnostics. Ajustes shall open on «Conexiones». One test holds a case per clause.
  Proof: src/renderer/settings/menu.test.tsx one section at a time
- **S52** When a connection is asked for from outside (the palette, or «Conectar» on a screen that needs it), Ajustes shall
  show «Conexiones», also when it was already open on another section; when what asks is about a repo (one to add, or whose folder is
  missing or is not a git repo), it shall show «Repos». While the tutorial is on a step about a card of Ajustes, the section of that card
  shall be the one shown, so that the step points at the card itself. One test holds a case per clause.
  Proof: src/renderer/settings/menu.test.tsx what is asked for from outside opens its section
- **S53** The index shall say under each name how it stands, from what Ajustes has already read: the connections, how many of the three are connected; the repos, how many; the appearance, the theme and the language chosen; the notifications, how many kinds the person has set to «Mac», whatever macOS then lets through; the phone and the other AIs, whether they can come in; the help, «Fallos y diagnóstico». Until it is read, or if it could not be, nothing. One test holds a case per clause.
  Proof: src/renderer/settings/menu.test.tsx the index says how each stands
- **S53** (amended) The index shall say under each name how it stands, from what Ajustes has already read: the connections, how many of the three are connected; the repos, how many; the appearance, the theme and the language chosen; the notifications, how many kinds the person has set to «Mac», whatever macOS then lets through; the phone and the other AIs, whether they can come in; the dictation, the model in use or that there is none yet; the help, «Fallos y diagnóstico». Until it is read, or if it could not be, nothing. One test holds a case per clause.
  Proof: src/renderer/settings/menu.test.tsx the index says how each stands
