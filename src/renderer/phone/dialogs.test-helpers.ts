import { beforeEach } from 'vitest'

/** jsdom has no modal dialogs: what the browser does with one, for the tests that open the sheet of a new task. */
export function closesDialogs(): void {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
      this.querySelector<HTMLElement>('textarea, button')!.focus()
    }
    HTMLDialogElement.prototype.close = function () {
      if (!this.open) return
      this.open = false
      this.dispatchEvent(new Event('close'))
    }
    // Nor does anything scroll; Chrome gives a promise, whatever the types say.
    Element.prototype.scrollIntoView = () => Promise.resolve() as never
  })
}
