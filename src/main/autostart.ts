import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { app } from 'electron'

const ARGS = ['--hidden']

/** In development this would register the bare Electron binary. */
export const canOpenAtLogin = (): boolean => app.isPackaged

const desktopFile = (): string => join(app.getPath('appData'), 'autostart', 'astronomic.desktop')

export function opensAtLogin(): boolean {
  if (!canOpenAtLogin()) return false
  if (process.platform === 'linux') return existsSync(desktopFile())
  return app.getLoginItemSettings({ args: ARGS }).openAtLogin
}

export function setOpenAtLogin(enabled: boolean): void {
  if (!canOpenAtLogin()) return
  if (process.platform !== 'linux') {
    // Stored in the registry under the app ID; build/installer.nsh removes it on uninstall.
    app.setLoginItemSettings({ openAtLogin: enabled, args: ARGS })
    return
  }
  if (!enabled) {
    rmSync(desktopFile(), { force: true })
    return
  }
  // An AppImage runs from a temporary mount; APPIMAGE is the file the user started.
  const executable = process.env.APPIMAGE ?? process.execPath
  mkdirSync(dirname(desktopFile()), { recursive: true })
  writeFileSync(
    desktopFile(),
    [
      '[Desktop Entry]',
      'Type=Application',
      'Name=Astronomic',
      `Exec="${executable.replace(/(["`$\\])/g, '\\\\$1')}" ${ARGS.join(' ')}`,
      'X-GNOME-Autostart-enabled=true',
      ''
    ].join('\n')
  )
}
