import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  BrowserWindow,
  Notification,
  app,
  dialog,
  globalShortcut,
  ipcMain,
  powerMonitor
} from 'electron'
import type { AppState, Band, Result } from '../shared/types'
import { parseArgs, type Args } from './args'
import { canOpenAtLogin, opensAtLogin, setOpenAtLogin } from './autostart'
import { DeviceService, messageOf } from './device-service'
import { FakeMixAmp } from './fake-mixamp'
import { parsePresets, serializePresets } from './preset-file'
import { SettingsStore } from './settings'
import { openMixAmp } from './transport'
import { AppTray } from './tray'
import { EditorWindow, LauncherWindow } from './windows'

const args = parseArgs(process.argv)

// The demo has its own settings and may run next to the real app.
if (args.demo) app.setPath('userData', `${app.getPath('userData')}-demo`)
// Wayland only offers global hotkeys through the desktop portal.
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-features', 'GlobalShortcutsPortal')
}
app.setAppUserModelId('app.astronomic')

// Passes the arguments on itself, because Chromium reorders the ones it hands over.
if (app.requestSingleInstanceLock({ argv: process.argv })) void app.whenReady().then(start)
else app.quit()

async function start(): Promise<void> {
  const settings = new SettingsStore(join(app.getPath('userData'), 'settings.json'))
  const demo = args.demo ? new FakeMixAmp() : null
  const service = new DeviceService({
    open: demo ? async () => demo : openMixAmp,
    presetToRestore: () => {
      const { restorePreset, lastPreset } = settings.get()
      return restorePreset ? lastPreset : null
    }
  })

  const editor = new EditorWindow()
  const launcher = new LauncherWindow()
  let hotkeyActive = false

  const appState = (): AppState => ({
    connection: service.connection,
    activePreset: service.activePreset,
    presets: service.presets,
    saving: service.saving,
    settings: settings.get(),
    hotkeyActive,
    openAtLogin: opensAtLogin(),
    canOpenAtLogin: canOpenAtLogin()
  })

  const publish = (): void => {
    const state = appState()
    tray.update(state)
    for (const window of [editor.get(), launcher.get()]) {
      if (window && !window.isDestroyed()) window.webContents.send('state', state)
    }
  }

  /** For the places without a window to show an error in. */
  const quickSelect = async (preset: number): Promise<void> => {
    // The MixAmp takes a quarter of a second to switch, so don't keep the window open for it.
    launcher.hide()
    const result = await attempt(() => service.selectPreset(preset))
    if (!result.ok) {
      new Notification({ title: 'Preset nicht gewechselt', body: result.message }).show()
    }
  }

  const registerHotkey = (): void => {
    globalShortcut.unregisterAll()
    const { hotkey } = settings.get()
    try {
      hotkeyActive = hotkey !== null && globalShortcut.register(hotkey, () => launcher.toggle())
    } catch {
      hotkeyActive = false // Not a valid accelerator, for example from an edited file.
    }
  }

  const changeOpenAtLogin = (enabled: boolean): void => {
    setOpenAtLogin(enabled)
    publish()
  }

  const tray = new AppTray({
    selectPreset: (preset) => void quickSelect(preset),
    toggleLauncher: () => launcher.toggle(tray.bounds()),
    openEditor: () => editor.open(),
    setOpenAtLogin: changeOpenAtLogin
  })

  service.on('change', () => {
    const { activePreset } = service
    if (activePreset !== null && activePreset !== settings.get().lastPreset) {
      settings.update({ lastPreset: activePreset })
    }
    publish()
  })

  const run = (request: Args): void => {
    if (request.preset !== null) void quickSelect(request.preset)
    else if (request.launcher) launcher.toggle()
    else if (!request.hidden) editor.open()
  }

  registerIpc({
    'get-state': () => appState(),
    'select-preset': (preset: number) => attempt(() => service.selectPreset(preset)),
    'quick-select': quickSelect,
    'set-band': (preset: number, band: number, value: Band) =>
      attempt(() => service.setBand(preset, band, value)),
    'rename-preset': (preset: number, name: string) =>
      attempt(() => service.rename(preset, String(name))),
    save: () => attempt(() => service.save()),
    revert: () => attempt(() => service.revert()),
    'export-presets': () => attempt(exportPresets),
    'import-presets': () => attempt(importPresets),
    'set-hotkey': (hotkey: string | null) =>
      attempt(() => {
        settings.update({ hotkey })
        registerHotkey()
        publish()
        if (hotkey && !hotkeyActive) {
          throw new Error('Diese Tastenkombination ist schon belegt. Wähle eine andere.')
        }
      }),
    'set-restore-preset': (enabled: boolean) =>
      attempt(() => {
        settings.update({ restorePreset: enabled })
        publish()
      }),
    'set-open-at-login': (enabled: boolean) => attempt(() => changeOpenAtLogin(enabled)),
    'open-editor': () => {
      launcher.hide()
      editor.open()
    },
    'hide-launcher': () => launcher.hide()
  })

  async function exportPresets(): Promise<boolean> {
    const { canceled, filePath } = await dialog.showSaveDialog(dialogParent(), {
      title: 'Presets exportieren',
      defaultPath: join(app.getPath('documents'), 'mixamp-presets.json'),
      filters: [{ name: 'Presets', extensions: ['json'] }]
    })
    if (canceled || !filePath) return false
    await writeFile(filePath, serializePresets(service.presets.map((preset) => preset.active)))
    return true
  }

  async function importPresets(): Promise<boolean> {
    const { canceled, filePaths } = await dialog.showOpenDialog(dialogParent(), {
      title: 'Presets importieren',
      properties: ['openFile'],
      filters: [{ name: 'Presets', extensions: ['json'] }]
    })
    if (canceled || !filePaths[0]) return false
    await service.load(parsePresets(await readFile(filePaths[0], 'utf8')))
    return true
  }

  const dialogParent = (): BrowserWindow => editor.get() ?? launcher.get()

  app.on('second-instance', (_event, _argv, _cwd, data) => {
    run(parseArgs((data as { argv: string[] }).argv))
  })
  app.on('window-all-closed', () => {
    // Stay in the tray.
  })
  let stopped = false
  app.on('before-quit', (event) => {
    if (stopped) return
    event.preventDefault()
    globalShortcut.unregisterAll()
    launcher.destroy()
    void service.stop().finally(() => {
      stopped = true
      app.quit()
    })
  })
  powerMonitor.on('shutdown', () => app.quit())

  registerHotkey()
  publish()
  if (args.preset === null) run(args)
  await service.start()
  if (args.preset !== null) run(args)
}

function registerIpc(handlers: Record<string, (...args: never[]) => unknown>): void {
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, (_, ...values) => handler(...(values as never[])))
  }
}

/** Actions with a file dialog return false if the user cancelled it. */
async function attempt(action: () => unknown): Promise<Result> {
  try {
    return { ok: true, canceled: (await action()) === false }
  } catch (error) {
    return { ok: false, message: messageOf(error) }
  }
}
