import { join } from 'node:path'
import { Menu, Tray, app, nativeImage, type NativeImage } from 'electron'
import { hotkeyLabel } from '../shared/hotkey'
import type { AppState } from '../shared/types'

export interface TrayActions {
  selectPreset: (preset: number) => void
  toggleLauncher: () => void
  openEditor: () => void
  setOpenAtLogin: (enabled: boolean) => void
}

/** The number and colour of the icon show the active preset at a glance. */
function icon(preset: number | null): NativeImage {
  const name = preset === null ? 'off' : String(preset + 1)
  const suffix = process.platform === 'linux' ? '-linux' : ''
  return nativeImage.createFromPath(
    join(app.getAppPath(), 'resources', 'tray', `${name}${suffix}.png`)
  )
}

const presetLabel = (state: AppState, preset: number): string =>
  state.presets[preset]?.active.name || `Preset ${preset + 1}`

export class AppTray {
  private readonly tray = new Tray(icon(null))
  private shown = ''

  constructor(private readonly actions: TrayActions) {
    this.tray.on('click', () => actions.toggleLauncher())
  }

  bounds(): Electron.Rectangle {
    return this.tray.getBounds()
  }

  update(state: AppState): void {
    const { activePreset, settings } = state
    // Rebuilding the menu closes it on some Linux desktops, so skip it while dragging bands.
    const key = JSON.stringify([
      activePreset,
      state.presets.map((preset) => preset.active.name),
      settings.hotkey,
      state.hotkeyActive,
      state.openAtLogin
    ])
    if (key === this.shown) return
    this.shown = key

    this.tray.setImage(icon(activePreset))
    this.tray.setToolTip(
      activePreset === null
        ? 'Astronomic: kein MixAmp verbunden'
        : `Astronomic: ${presetLabel(state, activePreset)}`
    )
    this.tray.setContextMenu(this.menu(state))
  }

  private menu(state: AppState): Menu {
    const { hotkey } = state.settings
    const shortcut = hotkey && state.hotkeyActive ? `\t${hotkeyLabel(hotkey)}` : ''
    return Menu.buildFromTemplate([
      ...(state.activePreset === null
        ? [{ label: 'Kein MixAmp verbunden', enabled: false }]
        : state.presets.map((_, preset) => ({
            label: `${preset + 1}  ${presetLabel(state, preset).replaceAll('&', '&&')}`,
            type: 'radio' as const,
            checked: preset === state.activePreset,
            click: () => this.actions.selectPreset(preset)
          }))),
      { type: 'separator' },
      { label: `Schnellumschalter${shortcut}`, click: () => this.actions.toggleLauncher() },
      { label: 'Equalizer öffnen', click: () => this.actions.openEditor() },
      { type: 'separator' },
      {
        label: 'Beim Anmelden starten',
        type: 'checkbox',
        checked: state.openAtLogin,
        enabled: state.canOpenAtLogin,
        click: (item) => this.actions.setOpenAtLogin(item.checked)
      },
      { label: 'Beenden', click: () => app.quit() }
    ])
  }
}
