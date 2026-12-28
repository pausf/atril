/** PH61: over plain http the page has no clipboard, but what is selected can be copied. */
export async function copied(text: string): Promise<boolean> {
  const was = document.activeElement as HTMLElement
  const field = document.createElement('textarea')
  field.value = text
  field.readOnly = true
  field.className = 'ph-only'
  document.body.append(field)
  field.focus({ preventScroll: true })
  field.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
    was.focus()
  }
}
