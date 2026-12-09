import type { ToolReport } from '../../preload/api'
import { DoctorChip } from './DoctorChip'
import { SessionChip } from './SessionChip'

/** `openDoctor` counts requests to open the tools list from elsewhere (W97). */
export function TopBar({ problems, screen, openDoctor, onRecheck }: { problems: ToolReport[]; screen?: string; openDoctor?: number; onRecheck?: () => void }) {
  return (
    <header className="bar">
      <span className="name">Atril</span>
      <span className="sp" />
      <DoctorChip problems={problems} openRequest={openDoctor} onRecheck={onRecheck} />
      <SessionChip refreshOn={screen} />
    </header>
  )
}
