// The app's own icon set (bocetos/iconos.html): 24px grid, 1.75 stroke, round caps. No dependency.
const PATHS = {
  baton: '<path d="M4.500 4c4 3 5.500 8 5.500 15M9 4c2.500 4 3 9 2.500 15M15 4c-2.500 4-3 9-2.500 15M19.500 4c-4 3-5.500 8-5.500 15"/>',
  spark: '<path d="M10.500 5c.9 4.600 2.900 6.600 7.500 7.500-4.600.9-6.600 2.900-7.500 7.500-.9-4.600-2.900-6.600-7.500-7.500 4.600-.9 6.600-2.900 7.500-7.500zM18.500 3v5M16 5.500h5"/>',
  goal: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.500"/>',
  bookmark: '<path d="M7 4.5h10v15l-5-3.5-5 3.5z"/>',
  close: '<path d="M7 7l10 10M17 7L7 17"/>',
  chat: '<path d="M5.5 5h13a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H11l-4.500 3.500v-3.500h-1a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>',
  check: '<path d="M5.5 12.5l4.2 4.2L18.5 7.5"/>',
  compact: '<path d="M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3M4 12h16"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M5.5 15.5h-.5a1.500 1.500 0 0 1-1.500-1.500V5.500A2 2 0 0 1 5.500 3.500H14a1.500 1.500 0 0 1 1.500 1.500v.5"/>',
  quote: '<path d="M10 7.500H5.500V13H10zM10 13c0 2-1 3.500-3 4M18.500 7.500H14V13h4.500zM18.500 13c0 2-1 3.500-3 4"/>',
  again: '<path d="M4.500 19.500l1-4L16 5a1.800 1.800 0 0 1 2.500 0l.5.5a1.800 1.800 0 0 1 0 2.500L8.500 18.500zM14 7l3 3"/>',
  aloud: '<path d="M4 10v4h3.500L12 18V6L7.500 10zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/>',
  picture: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.500"/><path d="M4.500 17l5-4 3 2.500 3-3 4 4"/>',
  share: '<path d="M12 14.500V4M8 7.500L12 3.500l4 4M7 11H6a1.500 1.500 0 0 0-1.500 1.500V18.500A1.500 1.500 0 0 0 6 20h12a1.500 1.500 0 0 0 1.500-1.500V12.500A1.500 1.500 0 0 0 18 11h-1"/>',
  post: '<path d="M20 4.500L4 10.500l6 3 3 6z M10 13.500l4-4"/>',
  keep: '<path d="M7 4.500h10a1 1 0 0 1 1 1V20l-6-4.200L6 20V5.500a1 1 0 0 1 1-1z"/>',
  plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  dots: '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.500" cy="12" r="1.6"/>',
  enlarge: '<path d="M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5L13.5 10.5M4.5 19.5l6-6"/>',
  shrink: '<path d="M13.5 5v5.5H19M10.5 19v-5.5H5M13.5 10.5l6-6M10.5 13.5l-6 6"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  reload: '<path d="M19 12a7 7 0 1 1-2.2-5.1L19.500 9M19.500 4.500V9H15"/>',
  pause: '<path d="M9 6v12M15 6v12"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  panel: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M14.5 4.5v15"/>',
  folder: '<path d="M3.5 8V7a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  work: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M7 10l3 2.5L7 15M12.5 15H17"/>',
  tasks: '<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 9l1.5 1.5L12 8M14.5 9.5H17M8 15l1.5 1.5L12 14M14.5 15.5H17"/>',
  board: '<rect x="3.5" y="4.5" width="4.500" height="15" rx="1.500"/><rect x="10" y="4.5" width="4.500" height="10" rx="1.500"/><rect x="16.500" y="4.5" width="4.500" height="6" rx="1.500"/>',
  mr: '<circle cx="6" cy="5.5" r="2"/><circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="18.5" r="2"/><path d="M6 7.5v9M18 16.5V10a3 3 0 0 0-3-3h-4M13 4.5L10.5 7l2.5 2.5"/>',
  libretto: '<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 8.5h8M8 12h8M8 15.5h4.5"/>',
  qa: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M8 10.5l2 2 3.5-3.5"/>',
  notices: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  automations: '<path d="M12 5a7.5 7.5 0 1 1-6.8 4.3"/><path d="M4 4.5l1 5 5-1"/><path d="M12 9v4l2.5 1.5"/>',
  pods: '<path d="M12 3.5 19.500 7.750v8.500L12 20.500 4.500 16.250v-8.500ZM4.500 7.750 12 12l7.500-4.250M12 12v8.500"/>',
  bots: '<rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 8V4.5M9.500 12.5v1.500M14.500 12.5v1.500"/>',
  skills: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M13.5 8.5l-3 7"/>',
  web: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 9.5h17M6.500 7.300h.1M9 7.300h.1"/>',
  phone: '<rect x="7" y="3.5" width="10" height="17" rx="2.5"/><path d="M11 17.500h2"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
  link: '<path d="M10.2 13.8a4 4 0 0 0 5.7 0l2.9-2.9a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M13.8 10.2a4 4 0 0 0-5.7 0l-2.9 2.9a4 4 0 0 0 5.7 5.7l1-1"/>',
  smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.500 14a4.200 4.200 0 0 0 7 0M9.300 9.600v.1M14.700 9.600v.1"/>',
  find: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  look: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.8 9.7a2.3 2.3 0 1 1 3.3 2.1c-.8.4-1.1.9-1.1 1.7M12 16.4v.1"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  working: '<path d="M12 3.5a8.5 8.5 0 1 1-8.5 8.5" opacity=".35"/><path d="M3.5 12A8.5 8.5 0 0 1 12 3.5"/>',
  'needs-you':
    '<path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5V16A2 2 0 0 1 5 14z"/><path d="M12 7.5v3.5M12 13.2v.1"/>',
  done: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.6 2.6L16 9.5"/>',
  paused: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9v6M14 9v6"/>',
  stopped: '<circle cx="12" cy="12" r="8.5"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  idle: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
  worktree: '<circle cx="6" cy="5.5" r="2"/><circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="8.5" r="2"/><path d="M6 7.5v9M18 10.5c0 4-4 4.5-12 6"/>',
  'in-place':
    '<path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M10 13.5h5M13 11.5l2 2-2 2"/>',
  ticket:
    '<path d="M4 7.5A2 2 0 0 1 6 5.5h12a2 2 0 0 1 2 2V10a2 2 0 0 0 0 4v2.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V14a2 2 0 0 0 0-4z"/><path d="M14.5 6v2M14.5 11v2M14.5 16v2"/>',
  shield: '<path d="M12 3.500l7 2.500v5.500c0 4.300-2.900 7.400-7 9-4.100-1.600-7-4.700-7-9V6z"/><path d="M9 12l2.200 2.200L15.200 10"/>',
  warning: '<path d="M12 4.500L21 19.500H3z"/><path d="M12 10v4M12 16.700v.1"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2"/>',
  's-intake': '<path d="M4 13.5l2.2-7A2 2 0 0 1 8.1 5h7.8a2 2 0 0 1 1.9 1.5l2.2 7v4.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M4 13.5h4.5l1 2h5l1-2H20"/>',
  's-spec': '<path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z"/><path d="M14 3.5V7.5h4M8.5 12h7M8.5 15.5h5"/>',
  's-plan': '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M8 6h6.5a3 3 0 0 1 0 6h-5a3 3 0 0 0 0 6H16"/>',
  's-build': '<path d="M13.5 6.5l4 4M11 9l-6.5 6.5a1.8 1.8 0 0 0 2.5 2.5L13.5 11.5"/><path d="M12 5l2.5-2.5 6 6L18 11"/>',
  's-done': '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.3l2.6 2.6L16 9.5"/>',
  'a-prompt': '<path d="M4.5 6.5A2 2 0 0 1 6.5 4.5h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H11l-4.5 3.5V16.5h0a2 2 0 0 1-2-2z"/>',
  'a-read': '<path d="M3.5 6.5C6 5 9 5 12 7c3-2 6-2 8.5-.5v11C18 16 15 16 12 18c-3-2-6-2-8.5-.5z"/><path d="M12 7v11"/>',
  'a-edit': '<path d="M5 19l1-4L16.5 4.5a2 2 0 0 1 3 3L9 18z"/><path d="M14.5 6.5l3 3"/>',
  'a-run': '<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M7.5 10l3 2-3 2M12.5 15h4"/>',
  'a-fail': '<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
  'a-search': '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  'a-agent': '<rect x="5" y="8" width="14" height="10" rx="3"/><path d="M12 8V5M9.5 12.5v.1M14.5 12.5v.1M9.5 15.5h5"/>',
  'a-tool': '<path d="M14.5 6a4 4 0 0 0-5 5l-5 5a1.8 1.8 0 0 0 2.5 2.5l5-5a4 4 0 0 0 5-5l-2.5 2.5-2-2z"/>',
  'a-says': '<path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5V16A2 2 0 0 1 5 14z"/><path d="M8.5 8.5h7M8.5 11.5h4.5"/>',
  's-landed': '<path d="M3.5 20.5h17"/><path d="M5.5 13.5l2-1 3 2.5 7-3a1.6 1.6 0 0 1 1.3 2.9L8.5 18 4.5 15z"/><path d="M8 9.5l2-1 2 2"/>'
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={`icon${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      // Static strings from this file only; never user input.
      dangerouslySetInnerHTML={{ __html: PATHS[name] }}
    />
  )
}
