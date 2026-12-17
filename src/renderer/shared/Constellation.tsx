import { FREQ_MAX, FREQ_MIN, GAIN_MAX } from '../../shared/eq'
import type { Band } from '../../shared/types'

const WIDTH = 100
const HEIGHT = 44
const PADDING = 5

const x = (freq: number): number =>
  PADDING + (Math.log(freq / FREQ_MIN) / Math.log(FREQ_MAX / FREQ_MIN)) * (WIDTH - 2 * PADDING)
const y = (gain: number): number => HEIGHT / 2 - (gain / GAIN_MAX) * (HEIGHT / 2 - PADDING)

/** The five bands as a small constellation: how you recognise a preset at a glance. */
export function Constellation({ bands }: { bands: readonly Band[] }) {
  const points = bands.map((band) => `${x(band.freq)},${y(band.gain)}`).join(' ')
  return (
    <svg className="constellation" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeOpacity="0.55" />
      {bands.map((band, i) => (
        <circle key={i} cx={x(band.freq)} cy={y(band.gain)} r="3" fill="currentColor" />
      ))}
    </svg>
  )
}
