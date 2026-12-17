import { useEffect, useState } from 'react'
import { NAME_MAX_BYTES, isDirty } from '../../shared/eq'
import type { AppState, Band, Result } from '../../shared/types'
import { PresetCard } from '../shared/PresetCard'
import { api } from '../shared/api'
import { BandTable } from './BandTable'
import { EqChart } from './EqChart'
import { PencilIcon } from './icons'

interface Notice {
  text: string
  error: boolean
}

export function Equalizer({ state, activePreset }: { state: AppState; activePreset: number }) {
  const [notice, setNotice] = useState<Notice | null>(null)

  // Errors stay until the next action, confirmations go away on their own.
  useEffect(() => {
    if (!notice || notice.error) return
    const timer = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const run = async (action: Promise<Result>, done?: string): Promise<void> => {
    const result = await action
    if (!result.ok) setNotice({ text: result.message, error: true })
    else setNotice(done ? { text: done, error: false } : null)
  }

  const { name, bands } = state.presets[activePreset]!.active
  const changed = state.presets.flatMap((preset, i) => (isDirty(preset) ? [String(i + 1)] : []))
  const numbers = new Intl.ListFormat('de').format(changed)
  const status = state.saving
    ? 'Speichert …'
    : changed.length
      ? `Preset ${numbers} geändert. Ungespeichert geht das beim Ausstecken verloren.`
      : 'Alle Presets sind im MixAmp gespeichert.'
  const disabled = !changed.length || state.saving

  return (
    <main className="page equalizer">
      <header>
        <div className="heading">
          <NameField
            key={activePreset}
            name={name}
            onChange={(value) => void run(api.renamePreset(activePreset, value))}
          />
          <p role="status" className={notice?.error ? 'error' : undefined}>
            {notice?.text ?? status}
          </p>
        </div>
        <button
          className="button"
          disabled={disabled}
          onClick={() => void run(api.revert(), 'Änderungen verworfen.')}
        >
          Verwerfen
        </button>
        <button
          className="button primary"
          disabled={disabled}
          onClick={() => void run(api.save(), 'Im MixAmp gespeichert.')}
        >
          Im MixAmp speichern
        </button>
      </header>

      <nav className="presets" aria-label="Presets">
        {state.presets.map((preset, i) => (
          <PresetCard
            key={i}
            index={i}
            preset={preset.active}
            active={i === activePreset}
            changed={isDirty(preset)}
            onClick={() => void run(api.selectPreset(i))}
          />
        ))}
      </nav>

      <Bands
        key={`bands-${activePreset}`}
        bands={bands}
        onChange={(band, value) => void run(api.setBand(activePreset, band, value))}
      />
    </main>
  )
}

interface BandsProps {
  bands: readonly Band[]
  onChange: (index: number, band: Band) => void
}

/** Curve and values side by side; pointing at a band in one lights it up in both. */
function Bands({ bands, onChange }: BandsProps) {
  const [selected, setSelected] = useState(() => {
    const gains = bands.map((band) => Math.abs(band.gain))
    return gains.indexOf(Math.max(...gains))
  })
  const shared = { bands, selected, onSelect: setSelected, onChange }
  return (
    <div className="panels">
      <section className="panel">
        <h2>Klangkurve</h2>
        <p>Balken ziehen ändert Pegel und Frequenz, das Mausrad die Breite.</p>
        <EqChart {...shared} />
      </section>
      <section className="panel">
        <BandTable {...shared} />
      </section>
    </div>
  )
}

function NameField({ name, onChange }: { name: string; onChange: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <label className="title">
      <input
        aria-label="Name des Presets"
        spellCheck={false}
        maxLength={NAME_MAX_BYTES}
        placeholder="Ohne Namen"
        value={draft ?? name}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (draft !== null && draft !== name) onChange(draft)
          setDraft(null)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape') setDraft(null)
        }}
      />
      <PencilIcon />
    </label>
  )
}
