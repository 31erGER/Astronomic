import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { BAND_NAMES, bandEdges, isShelf, responseAt, sanitizeBand } from '../../shared/eq'
import type { Band } from '../../shared/types'
import { formatFreq, formatGain } from './format'

const X_MIN = 50
const X_MAX = 20_000
const Y_MAX = 12
const FRAME = 7
const MARGIN = { top: 62, right: 20, bottom: 38, left: 48 }

const FREQ_LINES = [
  50, 60, 70, 80, 90, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 2000, 3000, 4000, 5000,
  6000, 7000, 8000, 9000, 10_000, 20_000
]
const FREQ_LABELS = [50, 100, 200, 500, 1000, 2000, 5000, 10_000, 20_000]
const GAIN_LINES = [-12, -7, 0, 7, 12]

interface Props {
  bands: readonly Band[]
  onChange: (index: number, band: Band) => void
}

export function EqChart({ bands, onChange }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [focus, setFocus] = useState<number | null>(null)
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

  const curve: string[] = []
  for (let px = MARGIN.left; px <= right; px += 3) {
    curve.push(`${px.toFixed(1)},${y(responseAt(bands, freqAt(px))).toFixed(1)}`)
  }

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
    bands.map((band) => ({ x: x(band.freq), y: y(band.gain), up: band.gain >= 0 }))
  )

  return (
    <svg ref={svg} className="chart">
      <clipPath id="plot">
        <rect x={MARGIN.left} y={MARGIN.top} width={plot.width} height={plot.height} />
      </clipPath>

      <g className="grid">
        {FREQ_LINES.slice(1, -1).map((freq) => (
          <line key={freq} x1={x(freq)} x2={x(freq)} y1={MARGIN.top} y2={bottom} />
        ))}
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

      {/* The ladder border of a printed star chart, here marking the logarithmic scale. */}
      <g className="ladder">
        <rect x={MARGIN.left} y={bottom} width={plot.width} height={FRAME} />
        {FREQ_LINES.slice(0, -1).map((freq, i) =>
          i % 2 ? null : (
            <rect
              key={freq}
              className="rung"
              x={x(freq)}
              y={bottom}
              width={x(FREQ_LINES[i + 1]!) - x(freq)}
              height={FRAME}
            />
          )
        )}
      </g>

      <g className="scale">
        {FREQ_LABELS.map((freq, i) => (
          <text
            key={freq}
            x={x(freq)}
            y={bottom + FRAME + 19}
            textAnchor={i === 0 ? 'start' : i === FREQ_LABELS.length - 1 ? 'end' : 'middle'}
          >
            {formatFreq(freq)}
          </text>
        ))}
        {GAIN_LINES.map((gain) => (
          <text key={gain} x={MARGIN.left - 10} y={y(gain) + 5} textAnchor="end">
            {formatGain(gain)}
          </text>
        ))}
      </g>

      <g clipPath="url(#plot)">
        <polygon
          className="area"
          points={`${MARGIN.left},${y(0)} ${curve.join(' ')} ${right},${y(0)}`}
        />
        <polyline className="curve" points={curve.join(' ')} />
        {focus !== null && !isShelf(focus) && <WidthMark band={bands[focus]!} x={x} y={y} />}
      </g>

      {bands.map((band, i) => (
        <g
          key={i}
          className="star"
          role="slider"
          tabIndex={0}
          aria-label={BAND_NAMES[i]}
          aria-valuenow={band.gain}
          aria-valuetext={`${formatGain(band.gain)} dB bei ${band.freq} Hz`}
          transform={`translate(${x(band.freq)} ${y(band.gain)})`}
          onPointerDown={onPointerDown(i)}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerEnter={() => setFocus(i)}
          onPointerLeave={() => setFocus(null)}
          onFocus={() => setFocus(i)}
          onBlur={() => setFocus(null)}
          onKeyDown={onKeyDown(i)}
          onWheel={(event) => change(i, { width: band.width - Math.sign(event.deltaY) * 0.1 })}
        >
          <circle className="hit" r="20" />
          <circle className="body" r={7 + Math.abs(band.gain) * 0.5} />
          <text y={labels[i] ? -18 : 30} textAnchor="middle">
            {BAND_NAMES[i]}
          </text>
        </g>
      ))}
    </svg>
  )
}

/**
 * Decides for each star whether its name goes above (true) or below. Names point away from
 * the zero line, unless that would put them on top of one already placed.
 */
function placeLabels(stars: ReadonlyArray<{ x: number; y: number; up: boolean }>): boolean[] {
  const placed: Array<{ x: number; y: number }> = []
  return stars.map((star) => {
    const spot = (up: boolean) => ({ x: star.x, y: star.y + (up ? -22 : 26) })
    const isFree = (up: boolean): boolean =>
      placed.every((p) => Math.abs(p.x - star.x) > 84 || Math.abs(p.y - spot(up).y) > 18)
    const up = isFree(star.up) || !isFree(!star.up) ? star.up : !star.up
    placed.push(spot(up))
    return up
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
