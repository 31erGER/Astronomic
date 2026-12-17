import { useState } from 'react'
import { BAND_NAMES, isShelf } from '../../shared/eq'
import type { Band } from '../../shared/types'
import { formatDecimal, formatGain, parseDecimal } from './format'

interface FieldProps {
  label: string
  value: number
  format: (value: number) => string
  step: (value: number, direction: 1 | -1) => number
  onChange: (value: number) => void
}

/** Takes over typed values on Enter or when leaving the field, arrow keys at once. */
function NumberField({ label, value, format, step, onChange }: FieldProps) {
  const [draft, setDraft] = useState<string | null>(null)

  const commit = (): void => {
    const parsed = draft === null ? null : parseDecimal(draft)
    if (parsed !== null && parsed !== value) onChange(parsed)
    setDraft(null)
  }

  return (
    <input
      aria-label={label}
      inputMode="decimal"
      value={draft ?? format(value)}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit()
        else if (event.key === 'Escape') setDraft(null)
        else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault()
          setDraft(null)
          onChange(step(value, event.key === 'ArrowUp' ? 1 : -1))
        }
      }}
    />
  )
}

interface ColumnProps extends Pick<FieldProps, 'format' | 'step'> {
  title: string
  unit?: string
  property: keyof Band
}

const COLUMNS: ColumnProps[] = [
  {
    title: 'Pegel',
    unit: 'dB',
    property: 'gain',
    format: formatGain,
    step: (value, direction) => value + direction
  },
  {
    title: 'Frequenz',
    unit: 'Hz',
    property: 'freq',
    format: String,
    // Rounding must not swallow a step at low frequencies.
    step: (value, direction) =>
      direction > 0 ? Math.max(value + 1, value * 1.03) : Math.min(value - 1, value / 1.03)
  },
  {
    title: 'Breite',
    property: 'width',
    format: formatDecimal,
    step: (value, direction) => value + direction * 0.1
  }
]

interface Props {
  bands: readonly Band[]
  selected: number
  onSelect: (index: number) => void
  onChange: (index: number, band: Band) => void
}

export function BandTable({ bands, selected, onSelect, onChange }: Props) {
  return (
    <table className="bands">
      <thead>
        <tr>
          <th scope="col">Band</th>
          {COLUMNS.map(({ title, unit, property }) => (
            <th key={property} scope="col">
              {title}
              {unit && <span> {unit}</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {bands.map((band, i) => (
          <tr
            key={i}
            data-selected={i === selected}
            onPointerEnter={() => onSelect(i)}
            onFocus={() => onSelect(i)}
          >
            <th scope="row">{BAND_NAMES[i]}</th>
            {COLUMNS.map(({ title, property, format, step }) => (
              <td key={property}>
                {property === 'width' && isShelf(i) ? null : (
                  <NumberField
                    label={`${title} ${BAND_NAMES[i]}`}
                    value={band[property]}
                    format={format}
                    step={step}
                    onChange={(value) => onChange(i, { ...band, [property]: value })}
                  />
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
