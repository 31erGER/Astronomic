import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { NAME_MAX_BYTES, isDirty } from '../../shared/eq'
import type { AppState, Band, Result } from '../../shared/types'
import { Constellation } from '../shared/Constellation'
import { api, useAppState } from '../shared/api'
import { BandTable } from './BandTable'
import { EqChart } from './EqChart'
import { NoDevice } from './NoDevice'
import { Settings } from './Settings'
import '../shared/base.css'
import './editor.css'

interface Notice {
  text: string
  error: boolean
}

function Editor() {
  const state = useAppState()
  const [showSettings, setShowSettings] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  // Errors stay until the next action, confirmations go away on their own.
  useEffect(() => {
    if (!notice || notice.error) return
    const timer = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  if (!state) return null

  const run = async (action: Promise<Result>, done?: string): Promise<void> => {
    const result = await action
    if (!result.ok) setNotice({ text: result.message, error: true })
    else setNotice(done ? { text: done, error: false } : null)
  }

  const { activePreset } = state
  const preset = activePreset === null ? undefined : state.presets[activePreset]?.active
  const changeBand = (band: number, value: Band): void =>
    void run(api.setBand(activePreset!, band, value))

  return (
    <div className="editor" data-preset={activePreset ?? 0}>
      <header>
        <nav aria-label="Presets">
          {state.presets.map((item, i) => (
            <button
              key={i}
              className="tab"
              data-preset={i}
              aria-pressed={i === activePreset}
              onClick={() => void run(api.selectPreset(i))}
            >
              <span className="number">{i + 1}</span>
              <span className="name">{item.active.name || `Preset ${i + 1}`}</span>
              <Constellation bands={item.active.bands} />
            </button>
          ))}
        </nav>
        <button className="button" onClick={() => setShowSettings(true)}>
          Einstellungen
        </button>
      </header>

      {preset ? (
        <main>
          <div className="field">
            <NameField
              key={activePreset}
              name={preset.name}
              onChange={(name) => void run(api.renamePreset(activePreset!, name))}
            />
            <EqChart bands={preset.bands} onChange={changeBand} />
          </div>
          <BandTable bands={preset.bands} onChange={changeBand} />
        </main>
      ) : (
        <NoDevice connection={state.connection} />
      )}

      {preset && <Footer state={state} notice={notice} run={run} />}
      {showSettings && <Settings state={state} onClose={() => setShowSettings(false)} />}
    </div>
  )
}

function NameField({ name, onChange }: { name: string; onChange: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      className="title"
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
  )
}

interface FooterProps {
  state: AppState
  notice: Notice | null
  run: (action: Promise<Result>, done?: string) => Promise<void>
}

function Footer({ state, notice, run }: FooterProps) {
  const changed = state.presets.flatMap((preset, i) => (isDirty(preset) ? [String(i + 1)] : []))
  const numbers = new Intl.ListFormat('de').format(changed)
  const status = state.saving
    ? 'Speichert …'
    : changed.length
      ? `Preset ${numbers} geändert. Ungespeichert geht das beim Ausstecken verloren.`
      : 'Alle Presets sind im MixAmp gespeichert.'
  const disabled = !changed.length || state.saving

  return (
    <footer>
      <p role="status" className={notice?.error ? 'error' : undefined}>
        {notice?.text ?? status}
      </p>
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
    </footer>
  )
}

createRoot(document.getElementById('root')!).render(<Editor />)
