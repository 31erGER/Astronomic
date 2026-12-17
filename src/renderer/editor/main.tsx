import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { isDirty } from '../../shared/eq'
import { useAppState } from '../shared/api'
import { Equalizer } from './Equalizer'
import { NoDevice } from './NoDevice'
import { Settings } from './Settings'
import { GearIcon, Logo, SlidersIcon } from './icons'
import '../shared/base.css'
import './editor.css'

const PAGES = [
  { id: 'equalizer', title: 'Equalizer', Icon: SlidersIcon },
  { id: 'settings', title: 'Einstellungen', Icon: GearIcon }
] as const

function Editor() {
  const state = useAppState()
  const [page, setPage] = useState<(typeof PAGES)[number]['id']>('equalizer')
  if (!state) return null

  const unsaved = state.presets.filter(isDirty).length
  return (
    <div className="editor">
      <nav className="rail" aria-label="Bereiche">
        <Logo />
        {PAGES.map(({ id, title, Icon }) => (
          <button
            key={id}
            title={title}
            aria-label={title}
            aria-current={id === page ? 'page' : undefined}
            onClick={() => setPage(id)}
          >
            <Icon />
            {id === 'equalizer' && page !== id && unsaved > 0 && (
              <span className="count" title="Geänderte, noch nicht gespeicherte Presets">
                {unsaved}
              </span>
            )}
          </button>
        ))}
      </nav>
      {page === 'settings' ? (
        <Settings state={state} onImported={() => setPage('equalizer')} />
      ) : state.activePreset === null ? (
        <NoDevice connection={state.connection} />
      ) : (
        <Equalizer state={state} activePreset={state.activePreset} />
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Editor />)
