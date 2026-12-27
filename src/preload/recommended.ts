/** W1681: how Claude marks the option it recommends, at the end of its label and in the language it speaks; the label without it. */
export const unmarked = (label: string): string => label.replace(/\s*[([]\s*(recommended|recomendad[oa])\s*[)\]]\s*$/i, '')
export const isRecommended = (label: string): boolean => unmarked(label) !== label
