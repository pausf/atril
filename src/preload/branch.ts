/** I24: as many [a-z0-9] runs of the text (accents dropped) as fit whole in 40 characters; a longer first one is cut. */
export function slugBranch(text: string): string {
  const s = (text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z0-9]+/g) ?? []).join('-')
  return s.length <= 40 ? s : (/^(.*)-/.exec(s.slice(0, 41))?.[1] ?? s.slice(0, 40))
}
