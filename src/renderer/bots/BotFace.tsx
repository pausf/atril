import type { Bot } from '../../preload/api'
import { faceOf, type BotFace as Face } from '../../preload/bot-faces'
import drawn from './bot-shapes.json'

type State = keyof typeof drawn.eyes

/** BT16: what waits for the person comes first. */
const stateOf = (b: Pick<Bot, 'waits' | 'turns'>): State => (b.waits.length > 0 ? 'waits' : b.turns.some((x) => x.state === 'queued' || x.state === 'running') ? 'busy' : 'awake')

/** BT12, BT15, BT16: a face, and how its bot is. The words beside it say the same to a screen reader. */
export function Drawn({ face, state, size }: { face: Omit<Face, 'colour'> & { colour: Face['colour'] | 'asleep' }; state: State; size: number }) {
  const { d, round, down } = drawn.shapes[face.character]
  return (
    <span className={`bot-face ${state}`} aria-hidden="true" style={{ width: size, height: size }}>
      {face.image ? (
        <img src={face.image} alt="" />
      ) : (
        <svg viewBox="0 0 100 100" className={`face-${face.colour}`}>
          <path d={d} strokeWidth={round} />
          <g transform={`translate(0 ${down})`}>
            <g className="look">
              {drawn.eyes[state].map((e) => (
                <g key={e.at} transform={`matrix(${e.at}) rotate(${e.turn})`}>
                  <rect className="eye" x={-e.w / 2} y={-e.h / 2} width={e.w} height={e.h} rx={Math.min(e.w, e.h) / 2} />
                </g>
              ))}
            </g>
          </g>
        </svg>
      )}
    </span>
  )
}

export function BotFace({ bot, size = 28 }: { bot: Pick<Bot, 'id' | 'face' | 'waits' | 'turns'>; size?: number }) {
  return <Drawn face={bot.face ?? faceOf(bot.id)} state={stateOf(bot)} size={size} />
}
