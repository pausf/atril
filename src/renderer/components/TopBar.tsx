import type { ReactNode } from 'react'
import type { ToolReport } from '../../preload/api'
import { DoctorChip } from './DoctorChip'
import { SessionChip } from './SessionChip'

/** `openDoctor` counts requests to open the tools list from elsewhere (W97); `children`, what waits for the person (W1428). */
export function TopBar({ problems, screen, openDoctor, onRecheck, children }: { problems: ToolReport[]; screen?: string; openDoctor?: number; onRecheck?: () => void; children?: ReactNode }) {
  return (
    <header className="bar">
      <span className="name">Atril</span>
      {children}
      <span className="sp" />
      <DoctorChip problems={problems} openRequest={openDoctor} onRecheck={onRecheck} />
      <SessionChip refreshOn={screen} />
    </header>
  )
}
