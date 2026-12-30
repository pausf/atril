/** AU29: a size as the Mac says it, in thousands. */
export function sizeText(bytes: number, locale: string): string {
  return bytes >= 1e9 ? `${(bytes / 1e9).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} GB` : `${Math.round(bytes / 1e6).toLocaleString(locale)} MB`
}
