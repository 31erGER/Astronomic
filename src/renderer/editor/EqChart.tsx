import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { BAND_NAMES, bandEdges, isShelf, responseAt, sanitizeBand } from '../../shared/eq'
import type { Band } from '../../shared/types'
import { formatFreq, formatGain } from './format'

const X_MIN = 50
const X_MAX = 20_000
const Y_MAX = 12
const MARGIN = { top: 12, right: 14, bottom: 32, left: 40 }
const BAR = 24
const STAR = star(7.5)

const FREQ_LABELS = [100, 200, 500, 1000, 2000, 5000, 10_000]
const FREQ_LABELS_NARROW = [100, 1000, 10_000]
const GAIN_LINES = [-12, -7, 0, 7, 12]

interface Props {
  bands: readonly Band[]
  selected: number
  onSelect: (index: number) => void
  onChange: (index: number, band: Band) => void
}

export function EqChart({ bands, selected, onSelect, onChange }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [touched, setTouched] = useState(false)
  const drag = useRef<{ index: number; dx: number; dy: number } | null>(null)

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect
      setSize({ width, height })
    })
    observer.observe(svg.current!)
    return () => observer.disconnect()
  }, [])

  const plot = {
    width: Math.max(1, size.width - MARGIN.left - MARGIN.right),
    height: Math.max(1, size.height - MARGIN.top - MARGIN.bottom)
  }
  const range = Math.log(X_MAX / X_MIN)
  const x = (freq: number): number => MARGIN.left + (Math.log(freq / X_MIN) / range) * plot.width
  const y = (gain: number): number => MARGIN.top + ((Y_MAX - gain) / (2 * Y_MAX)) * plot.height
  const freqAt = (px: number): number => X_MIN * Math.exp(((px - MARGIN.left) / plot.width) * range)
  const gainAt = (py: number): number => Y_MAX - ((py - MARGIN.top) / plot.height) * 2 * Y_MAX

  const right = MARGIN.left + plot.width
  const bottom = MARGIN.top + plot.height

  const curveOf = (shown: readonly Band[]): string => {
    const points: string[] = []
    for (let px = MARGIN.left; px <= right; px += 3) {
      points.push(`${px.toFixed(1)},${y(responseAt(shown, freqAt(px))).toFixed(1)}`)
    }
    return points.join(' ')
  }
  // What the selected band adds on its own. Muting the others keeps its place as a shelf or peak.
  const share = curveOf(bands.map((band, i) => (i === selected ? band : { ...band, gain: 0 })))

  const change = (index: number, part: Partial<Band>): void => {
    const before = bands[index]!
    const after = sanitizeBand(index, { ...before, ...part })
    if (after.gain !== before.gain || after.freq !== before.freq || after.width !== before.width) {
      onChange(index, after)
    }
  }

  const position = (event: PointerEvent): { px: number; py: number } => {
    const box = svg.current!.getBoundingClientRect()
    return { px: event.clientX - box.left, py: event.clientY - box.top }
  }

  const onPointerDown = (index: number) => (event: PointerEvent<SVGGElement>) => {
    const { px, py } = position(event)
    const band = bands[index]!
    drag.current = { index, dx: x(band.freq) - px, dy: y(band.gain) - py }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent): void => {
    if (!drag.current) return
    const { px, py } = position(event)
    const { index, dx, dy } = drag.current
    change(index, { freq: freqAt(px + dx), gain: gainAt(py + dy) })
  }
  const endDrag = (): void => {
    drag.current = null
  }

  const onKeyDown = (index: number) => (event: KeyboardEvent) => {
    const { gain, freq } = bands[index]!
    const steps: Record<string, Partial<Band>> = {
      ArrowUp: { gain: gain + 1 },
      ArrowDown: { gain: gain - 1 },
      ArrowRight: { freq: Math.max(freq + 1, freq * 1.03) },
      ArrowLeft: { freq: Math.min(freq - 1, freq / 1.03) }
    }
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    change(index, step)
  }

  const labels = placeLabels(
    bands.map((band, i) => ({
      x: x(band.freq),
      y: y(band.gain),
      up: band.gain >= 0,
      half: BAND_NAMES[i]!.length * 3.9
    })),
    (px) => y(responseAt(bands, freqAt(px)))
  )

  return (
    <svg ref={svg} className="chart">
      <clipPath id="plot">
        <rect x={MARGIN.left} y={MARGIN.top} width={plot.width} height={plot.height} />
      </clipPath>
      <linearGradient id="lit" x2="0" y2="1">
        <stop stopColor="var(--flame)" />
        <stop offset="1" stopColor="var(--rose)" />
      </linearGradient>

      <g className="grid">
        {GAIN_LINES.map((gain) => (
          <line
            key={gain}
            className={gain === 0 ? 'zero' : undefined}
            x1={MARGIN.left}
            x2={right}
            y1={y(gain)}
            y2={y(gain)}
          />
        ))}
      </g>

      <g className="scale">
        {(plot.width < 440 ? FREQ_LABELS_NARROW : FREQ_LABELS).map((freq) => (
          <text key={freq} x={x(freq)} y={bottom + 24} textAnchor="middle">
            {formatFreq(freq)}
          </text>
        ))}
        {GAIN_LINES.map((gain) => (
          <text key={gain} x={MARGIN.left - 12} y={y(gain) + 4} textAnchor="end">
            {formatGain(gain)}
          </text>
        ))}
      </g>

      <polygon
        className="share"
        clipPath="url(#plot)"
        points={`${MARGIN.left},${y(0)} ${share} ${right},${y(0)}`}
      />

      {bands.map((band, i) => {
        const tip = y(band.gain)
        return (
          <g
            key={i}
            className="band"
            role="slider"
            tabIndex={0}
            aria-label={BAND_NAMES[i]}
            aria-valuenow={band.gain}
            aria-valuetext={`${formatGain(band.gain)} dB bei ${band.freq} Hz`}
            data-selected={i === selected}
            transform={`translate(${x(band.freq)} 0)`}
            onPointerDown={onPointerDown(i)}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerEnter={() => {
              if (!drag.current) onSelect(i)
              setTouched(true)
            }}
            onPointerLeave={() => setTouched(false)}
            onFocus={() => onSelect(i)}
            onKeyDown={onKeyDown(i)}
            onWheel={(event) => change(i, { width: band.width - Math.sign(event.deltaY) * 0.1 })}
          >
            <circle className="hit" cy={tip} r="22" />
            <rect
              className="bar"
              x={-BAR / 2}
              y={Math.min(tip, y(0)) - BAR / 2}
              width={BAR}
              height={Math.abs(tip - y(0)) + BAR}
              rx={BAR / 2}
            />
          </g>
        )
      })}

      <g className="over" clipPath="url(#plot)">
        <polyline className="curve" points={curveOf(bands)} />
        {touched && !isShelf(selected) && <WidthMark band={bands[selected]!} x={x} y={y} />}
      </g>

      <g className="over">
        {bands.map((band, i) => (
          <g key={i} transform={`translate(${x(band.freq)} ${y(band.gain)})`}>
            {i === selected ? <path className="tip" d={STAR} /> : <circle className="tip" r="4" />}
            <text y={labels[i]} textAnchor="middle">
              {BAND_NAMES[i]}
            </text>
          </g>
        ))}
      </g>
    </svg>
  )
}

/** Outline of a five-pointed star around the origin. */
function star(radius: number): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? radius * 0.45 : radius
    const angle = (i * Math.PI) / 5
    return `${(r * Math.sin(angle)).toFixed(2)},${(-r * Math.cos(angle)).toFixed(2)}`
  })
  return `M${points.join('L')}Z`
}

interface Tip {
  x: number
  y: number
  up: boolean
  /** Half the width of the name. */
  half: number
}

/**
 * Finds the baseline for each band's name, relative to its tip. Names point away from the
 * zero line and move further out until they touch neither another name nor the curve.
 */
function placeLabels(tips: readonly Tip[], curveAt: (px: number) => number): number[] {
  const placed: Array<{ x: number; y: number; half: number }> = []
  return tips.map(({ x, y, up, half }) => {
    const isFree = (spot: number): boolean =>
      placed.every((p) => Math.abs(p.x - x) > p.half + half + 6 || Math.abs(p.y - y - spot) >= 18)
    const crossesCurve = (spot: number): boolean =>
      [-1, -0.5, 0, 0.5, 1].some((part) => Math.abs(curveAt(x + part * half) - (y + spot - 5)) < 11)
    const spots = up ? [-20, -38, -56] : [31, 49, 67]
    const free = spots.filter(isFree)
    const spot = free.find((s) => !crossesCurve(s)) ?? free[0] ?? spots[0]!
    placed.push({ x, y: y + spot, half })
    return spot
  })
}

/** Shows how far a band reaches to both sides. */
function WidthMark({
  band,
  x,
  y
}: {
  band: Band
  x: (freq: number) => number
  y: (gain: number) => number
}) {
  const [from, to] = bandEdges(band).map(x)
  const level = y(band.gain)
  return (
    <path
      className="width"
      d={`M${from},${level - 7}v14M${to},${level - 7}v14M${from},${level}H${to}`}
    />
  )
}
