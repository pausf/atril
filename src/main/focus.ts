/** W78 amended: with the setting on, focus on and Atril in front, every type stays in Notices. */
export const quietedByFocus = (setting: boolean, focusOn: boolean, windowFocused: boolean): boolean => setting && focusOn && windowFocused
