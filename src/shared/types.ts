/** One of the five EQ bands. The outer two are shelves and have no width. */
export interface Band {
  /** Whole dB. */
  gain: number
  /** Hz. Centre frequency, or the corner frequency of a shelf. */
  freq: number
  /** Bandwidth as a multiple of the centre frequency; 0 for a shelf. */
  width: number
}

export interface Preset {
  name: string
  bands: Band[]
}

/** The MixAmp keeps every value twice: the one you hear and the one in its flash. */
export interface PresetState {
  active: Preset
  saved: Preset
}

export type Connection =
  | { status: 'searching' }
  | { status: 'connected' }
  /** Linux only: the device is there, but the udev rule is missing. */
  | { status: 'no-access' }
  | { status: 'error'; message: string }

export interface Settings {
  /** Electron accelerator that opens the quick switcher, or null for none. */
  hotkey: string | null
  /** The MixAmp always powers up on preset 1; switch back to the last one used. */
  restorePreset: boolean
  lastPreset: number | null
}

export interface AppState {
  connection: Connection
  /** Zero-based, like on the wire. */
  activePreset: number | null
  presets: PresetState[]
  saving: boolean
  settings: Settings
  /** False if another program already owns the hotkey. */
  hotkeyActive: boolean
  openAtLogin: boolean
  canOpenAtLogin: boolean
}

/** `canceled` means the user closed a file dialog; nothing happened. */
export type Result = { ok: true; canceled?: boolean } | { ok: false; message: string }

/** What the windows can ask the main process to do. */
export interface Api {
  getState(): Promise<AppState>
  onState(listener: (state: AppState) => void): () => void
  selectPreset(preset: number): Promise<Result>
  /** Closes the quick switcher at once; a failure shows up as a notification. */
  quickSelect(preset: number): Promise<void>
  setBand(preset: number, band: number, value: Band): Promise<Result>
  renamePreset(preset: number, name: string): Promise<Result>
  save(): Promise<Result>
  revert(): Promise<Result>
  exportPresets(): Promise<Result>
  importPresets(): Promise<Result>
  setHotkey(hotkey: string | null): Promise<Result>
  setRestorePreset(enabled: boolean): Promise<Result>
  setOpenAtLogin(enabled: boolean): Promise<Result>
  openEditor(): Promise<void>
  hideLauncher(): Promise<void>
  onLauncherShown(listener: () => void): () => void
}
