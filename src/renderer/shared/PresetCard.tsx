import type { Ref } from 'react'
import { responseAt } from '../../shared/eq'
import type { Preset } from '../../shared/types'

const POINTS = 48
const DB_MAX = 8

interface Props {
  index: number
  preset: Preset
  active: boolean
  changed?: boolean
  onClick: () => void
  ref?: Ref<HTMLButtonElement>
}

/** Number, curve and name: how you recognise a preset at a glance. */
export function PresetCard({ index, preset, active, changed, onClick, ref }: Props) {
  return (
    <button ref={ref} className="preset" aria-pressed={active} onClick={onClick}>
      <span className="number">{index + 1}</span>
      <Curve preset={preset} />
      <span className="name">{preset.name || `Preset ${index + 1}`}</span>
      {changed && <span className="dot" role="img" aria-label="geändert" />}
    </button>
  )
}

function Curve({ preset }: { preset: Preset }) {
  const points = Array.from({ length: POINTS + 1 }, (_, i) => {
    const gain = responseAt(preset.bands, 50 * 400 ** (i / POINTS))
    return `${(i / POINTS) * 100},${50 - (Math.max(-DB_MAX, Math.min(DB_MAX, gain)) / DB_MAX) * 46}`
  })
  return (
    <svg className="curve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        points={points.join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
