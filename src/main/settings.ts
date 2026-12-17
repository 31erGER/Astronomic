import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { PRESET_COUNT } from '../shared/eq'
import type { Settings } from '../shared/types'

const DEFAULTS: Settings = { hotkey: 'Ctrl+Alt+P', restorePreset: true, lastPreset: null }

export class SettingsStore {
  private current: Settings

  constructor(private readonly path: string) {
    this.current = read(path)
  }

  get(): Settings {
    return this.current
  }

  update(change: Partial<Settings>): void {
    this.current = { ...this.current, ...change }
    // Rename is atomic, so a crash can't leave half a file behind.
    writeFileSync(`${this.path}.tmp`, JSON.stringify(this.current, null, 2))
    renameSync(`${this.path}.tmp`, this.path)
  }
}

/** Falls back to the default for anything missing or damaged. */
function read(path: string): Settings {
  let stored: Partial<Settings>
  try {
    stored = JSON.parse(readFileSync(path, 'utf8')) ?? {}
  } catch {
    return DEFAULTS
  }
  const { hotkey, restorePreset, lastPreset } = stored
  return {
    hotkey: hotkey === null || typeof hotkey === 'string' ? hotkey : DEFAULTS.hotkey,
    restorePreset: typeof restorePreset === 'boolean' ? restorePreset : DEFAULTS.restorePreset,
    lastPreset:
      Number.isInteger(lastPreset) && lastPreset! >= 0 && lastPreset! < PRESET_COUNT
        ? lastPreset!
        : null
  }
}
