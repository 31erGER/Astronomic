import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Constellation } from '../shared/Constellation'
import { api, useAppState } from '../shared/api'
import '../shared/base.css'
import './launcher.css'

function Launcher() {
  const state = useAppState()
  const tiles = useRef<Array<HTMLButtonElement | null>>([])
  const active = state?.activePreset ?? null
  const count = active === null ? 0 : state!.presets.length

  useEffect(() => api.onLauncherShown(() => tiles.current[active ?? 0]?.focus()), [active])

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1]
      if (event.key === 'Escape') void api.hideLauncher()
      else if (digit && Number(digit) <= count) void api.quickSelect(Number(digit) - 1)
      else if (count && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
        const focused = tiles.current.findIndex((tile) => tile === document.activeElement)
        const from = focused === -1 ? (active ?? 0) : focused
        const step = event.key === 'ArrowRight' ? 1 : count - 1
        tiles.current[(from + step) % count]?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [count, active])

  if (!state) return null
  return (
    <main className="launcher">
      {count ? (
        <div className="tiles">
          {state.presets.map(({ active: preset }, i) => (
            <button
              key={i}
              ref={(element) => {
                tiles.current[i] = element
              }}
              className="tile"
              data-preset={i}
              aria-pressed={i === active}
              onClick={() => void api.quickSelect(i)}
            >
              <span className="number">{i + 1}</span>
              <Constellation bands={preset.bands} />
              <span className="name">{preset.name || `Preset ${i + 1}`}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="empty">Kein MixAmp verbunden</p>
      )}
      <div className="foot">
        <span>{count > 0 && 'Taste 1 bis 4 wechselt das Preset'}</span>
        <button onClick={() => void api.openEditor()}>Equalizer öffnen</button>
      </div>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<Launcher />)
