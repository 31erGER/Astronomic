import { useState, type ReactNode } from 'react'
import { hotkeyLabel, toAccelerator } from '../../shared/hotkey'
import type { AppState, Result } from '../../shared/types'
import { api } from '../shared/api'
import { FileIcon, HistoryIcon, KeyboardIcon, PowerIcon } from './icons'

interface Props {
  state: AppState
  /** The equalizer then offers to save the imported presets. */
  onImported: () => void
}

export function Settings({ state, onImported }: Props) {
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  const { hotkey, restorePreset } = state.settings
  const connected = state.activePreset !== null

  const run = async (action: Promise<Result>): Promise<Result> => {
    const result = await action
    setError(result.ok ? '' : result.message)
    return result
  }

  const importPresets = async (): Promise<void> => {
    const result = await run(api.importPresets())
    if (result.ok && !result.canceled) onImported()
  }

  return (
    <main className="page settings">
      <header>
        <div className="heading">
          <h1>Einstellungen</h1>
          <p role="alert" className="error">
            {error}
          </p>
        </div>
      </header>

      <Setting
        icon={<KeyboardIcon />}
        title="Tastenkürzel für den Schnellumschalter"
        hint={
          recording
            ? 'Drücke die neue Kombination, zum Beispiel Strg + Alt + P.'
            : hotkey && !state.hotkeyActive
              ? 'Ist von einem anderen Programm belegt. Klicke, um ein neues festzulegen.'
              : 'Öffnet den Umschalter aus jedem Programm. Klicke, um es zu ändern.'
        }
      >
        {hotkey && !recording && (
          <button className="button" onClick={() => void run(api.setHotkey(null))}>
            Entfernen
          </button>
        )}
        <button
          className="button primary"
          aria-label="Tastenkürzel ändern"
          aria-pressed={recording}
          onClick={() => setRecording(true)}
          onBlur={() => setRecording(false)}
          onKeyDown={(event) => {
            if (!recording || event.key === 'Tab') return
            event.preventDefault()
            if (event.key === 'Escape') return setRecording(false)
            const accelerator = toAccelerator(event)
            if (!accelerator) return
            setRecording(false)
            void run(api.setHotkey(accelerator))
          }}
        >
          {recording ? 'Warte auf Tasten …' : hotkey ? hotkeyLabel(hotkey) : 'Festlegen'}
        </button>
      </Setting>

      <Setting
        icon={<HistoryIcon />}
        title="Letztes Preset wiederherstellen"
        hint="Der MixAmp selbst startet nach dem Einstecken immer mit Preset 1."
      >
        <Switch
          label="Letztes Preset wiederherstellen"
          checked={restorePreset}
          onChange={(checked) => void run(api.setRestorePreset(checked))}
        />
      </Setting>

      <Setting
        icon={<PowerIcon />}
        title="Beim Anmelden starten"
        hint={
          state.canOpenAtLogin
            ? 'Astronomic wartet dann im Tray, ohne ein Fenster zu öffnen.'
            : 'Geht nur in der installierten App.'
        }
      >
        <Switch
          label="Beim Anmelden starten"
          checked={state.openAtLogin}
          disabled={!state.canOpenAtLogin}
          onChange={(checked) => void run(api.setOpenAtLogin(checked))}
        />
      </Setting>

      <Setting
        icon={<FileIcon />}
        title="Presets als Datei"
        hint="Alle vier auf einmal, als Sicherung oder für einen anderen Rechner."
      >
        <button className="button" disabled={!connected} onClick={() => void importPresets()}>
          Importieren
        </button>
        <button
          className="button"
          disabled={!connected}
          onClick={() => void run(api.exportPresets())}
        >
          Exportieren
        </button>
      </Setting>
    </main>
  )
}

interface SettingProps {
  icon: ReactNode
  title: string
  hint: string
  children: ReactNode
}

function Setting({ icon, title, hint, children }: SettingProps) {
  return (
    <section className="setting">
      <span className="badge">{icon}</span>
      <div>
        <h2>{title}</h2>
        <p>{hint}</p>
      </div>
      {children}
    </section>
  )
}

interface SwitchProps {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

function Switch({ label, checked, disabled, onChange }: SwitchProps) {
  return (
    <input
      type="checkbox"
      role="switch"
      className="switch"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
    />
  )
}
