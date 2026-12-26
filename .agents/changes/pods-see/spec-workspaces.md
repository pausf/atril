# pods-see: the tutorial

Targets: workspaces

## Prior decisions

- The tutorial names the screens and no longer counts them: the number was wrong as soon as one was added.

## Verification criteria

- **W1152** (amended) The tutorial's first step shall read «A la izquierda tienes tus pantallas: Trabajo, Tareas, Tablero, MR, Libretto, QA, Avisos, Automatizaciones, Pods, Bots, Skills y Ajustes. …» (the rest as before), and a step titled «Skills», right after «QA», shall go to the Skills screen and spotlight the rail's Skills button (`data-tour="skills"`), with the text «Las skills y los plugins de tu Claude Code, los de tu Mac y los de cada repo: búscalas, enciéndelas o apágalas y mira cuándo usaste cada una por última vez. «Nueva skill» escribe una con su editor. Leerlas no gasta cuota.»
  Proof: src/renderer/tutorial.test.ts the first step names every screen and skills has its step
