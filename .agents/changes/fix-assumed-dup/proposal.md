# fix-assumed-dup

Tracker: none
Kind: bug

## Ask (verbatim)

Arreglar las decisiones asumidas duplicadas: en el panel de Libretto la sección «N decisiones asumidas» se repite y crece en cada refresco (vistas 120 copias hermanas en la columna derecha). Causa: en src/renderer/flow/FlowPanel.tsx, BigWarning, AssumedDecisions y NewTests son hermanos con la misma key={workspaceId}; React duplica nodos con keys repetidas. Dar a cada uno una key propia (como ReviewFindings con `findings-${workspaceId}`) y añadir un test que monte el panel, lo refresque varias veces y compruebe que hay una sola sección .fassumed. Comprobar si esto explica el test inestable de src/renderer/flow/findings.test.ts. Abre la PR contra main en pausf/atril con su vídeo de prueba en ## Demo; no la fusiones.

## Reading

Bug. Observed: the «N decisiones asumidas» section repeats and grows on every refresh (120 sibling copies seen in the right column). Expected: exactly one `.fassumed` section. Produced by: three siblings in FlowPanel.tsx sharing `key={workspaceId}` (BigWarning L160, AssumedDecisions L183, NewTests L193). Same class as the lesson of 2026-11 «sibling sections keyed by the same id need their own prefix».
