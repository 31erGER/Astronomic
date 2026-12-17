import { useEffect, useRef, useState } from 'react'
import { hotkeyLabel, toAccelerator } from '../../shared/hotkey'
import type { AppState, Result } from '../../shared/types'
import { api } from '../shared/api'

export function Settings({ state, onClose }: { state: AppState; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  const { hotkey, restorePreset } = state.settings
  const connected = state.activePreset !== null

  useEffect(() => dialog.current!.showModal(), [])

  const run = async (action: Promise<Result>): Promise<Result> => {
    const result = await action
    setError(result.ok ? '' : result.message)
    return result
  }

  const importPresets = async (): Promise<void> => {
    const result = await run(api.importPresets())
    // Back to the editor, which now offers to save the imported presets.
    if (result.ok && !result.canceled) dialog.current?.close()
  }

  return (
    <dialog ref={dialog} className="settings" onClose={onClose}>
      <h2>Einstellungen</h2>

      <div className="setting">
        <label htmlFor="hotkey">
          Tastenkürzel für den Schnellumschalter
          <small>
            {recording
              ? 'Drücke die neue Kombination, zum Beispiel Strg + Alt + P.'
              : hotkey && !state.hotkeyActive
                ? 'Ist von einem anderen Programm belegt. Klicke, um ein neues festzulegen.'
                : 'Öffnet den Umschalter aus jedem Programm. Klicke, um es zu ändern.'}
          </small>
        </label>
        {hotkey && !recording && (
          <button className="button" onClick={() => void run(api.setHotkey(null))}>
            Entfernen
          </button>
        )}
        <button
          id="hotkey"
          className="button"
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
      </div>

      <label className="setting">
        <span>
          Letztes Preset wiederherstellen
          <small>Der MixAmp selbst startet nach dem Einstecken immer mit Preset 1.</small>
        </span>
        <input
          type="checkbox"
          checked={restorePreset}
          onChange={(event) => void run(api.setRestorePreset(event.target.checked))}
        />
      </label>

      <label className="setting">
        <span>
          Beim Anmelden starten
          <small>
            {state.canOpenAtLogin
              ? 'Astronomic wartet dann im Tray, ohne ein Fenster zu öffnen.'
              : 'Geht nur in der installierten App.'}
          </small>
        </span>
        <input
          type="checkbox"
          checked={state.openAtLogin}
          disabled={!state.canOpenAtLogin}
          onChange={(event) => void run(api.setOpenAtLogin(event.target.checked))}
        />
      </label>

      <div className="setting">
        <span>
          Presets als Datei
          <small>Alle vier auf einmal, als Sicherung oder für einen anderen Rechner.</small>
        </span>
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
      </div>

      <div className="actions">
        <p role="alert">{error}</p>
        <button className="button primary" onClick={() => dialog.current!.close()}>
          Fertig
        </button>
      </div>
    </dialog>
  )
}
