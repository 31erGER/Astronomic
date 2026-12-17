import { join } from 'node:path'
import { BrowserWindow, app, screen, type Rectangle } from 'electron'

const BACKGROUND = '#edece8'
const INK = '#0f1322'
const LAUNCHER_SIZE = { width: 700, height: 188 }
const MARGIN = 12
/** Some Wayland compositors take the focus away once more right after a window opens. */
const FOCUS_GRACE_MS = process.platform === 'linux' ? 400 : 0

function createWindow(
  page: 'editor' | 'launcher',
  options: Electron.BrowserWindowConstructorOptions
): BrowserWindow {
  const window = new BrowserWindow({
    show: false,
    backgroundColor: BACKGROUND,
    icon: join(app.getAppPath(), 'resources', 'icon.png'),
    autoHideMenuBar: true,
    ...options,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      sandbox: true,
      contextIsolation: true,
      ...options.webPreferences
    }
  })
  window.removeMenu()
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.on('render-process-gone', (_, { reason }) => {
    if (reason !== 'clean-exit' && !window.isDestroyed()) window.reload()
  })

  const devServer = process.env.ELECTRON_RENDERER_URL
  if (devServer && !app.isPackaged) void window.loadURL(`${devServer}/${page}.html`)
  else void window.loadFile(join(import.meta.dirname, `../renderer/${page}.html`))
  return window
}

/** Built when needed and thrown away on close; the app lives on in the tray. */
export class EditorWindow {
  private window: BrowserWindow | null = null

  open(): void {
    if (this.window) {
      if (this.window.isMinimized()) this.window.restore()
      this.window.show()
      this.window.focus()
      return
    }
    this.window = createWindow('editor', {
      title: 'Astronomic',
      width: 1120,
      height: 760,
      minWidth: 940,
      minHeight: 640,
      // Lets the dark rail run up to the top edge. Linux keeps the frame of its desktop.
      ...(process.platform === 'win32' && {
        titleBarStyle: 'hidden',
        titleBarOverlay: { color: BACKGROUND, symbolColor: INK, height: 36 }
      })
    })
    this.window.once('ready-to-show', () => this.window?.show())
    this.window.once('closed', () => {
      this.window = null
    })
  }

  get(): BrowserWindow | null {
    return this.window
  }
}

/** Loaded once at start and kept hidden, so it appears without any delay. */
export class LauncherWindow {
  private readonly window: BrowserWindow
  private shownAt = 0
  private hiddenAt = 0

  constructor() {
    this.window = createWindow('launcher', {
      ...LAUNCHER_SIZE,
      title: 'Astronomic Schnellumschalter',
      frame: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      webPreferences: { backgroundThrottling: false }
    })
    // Above borderless full-screen games.
    this.window.setAlwaysOnTop(true, 'screen-saver')
    this.window.on('blur', () => {
      if (Date.now() - this.shownAt < FOCUS_GRACE_MS) this.window.focus()
      else this.hide()
    })
    this.window.on('close', (event) => {
      // Alt+F4 only hides it. `before-quit` destroys it.
      event.preventDefault()
      this.hide()
    })
  }

  /** `anchor` is the tray icon if it was clicked; otherwise the window opens centred. */
  toggle(anchor?: Rectangle): void {
    // Clicking the tray icon blurs the window first; don't open it again right away.
    if (this.window.isVisible() || (anchor && Date.now() - this.hiddenAt < 250)) {
      this.hide()
      return
    }
    this.window.setBounds({ ...this.position(anchor), ...LAUNCHER_SIZE })
    this.shownAt = Date.now()
    this.window.webContents.send('launcher-shown')
    this.window.show()
    this.window.focus()
  }

  hide(): void {
    if (!this.window.isVisible()) return
    this.hiddenAt = Date.now()
    this.window.hide()
  }

  destroy(): void {
    this.window.destroy()
  }

  get(): BrowserWindow {
    return this.window
  }

  private position(anchor?: Rectangle): { x: number; y: number } {
    const { width, height } = LAUNCHER_SIZE
    if (!anchor?.width) {
      const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
      return {
        x: Math.round(workArea.x + (workArea.width - width) / 2),
        y: Math.round(workArea.y + (workArea.height - height) / 3)
      }
    }
    const { workArea } = screen.getDisplayMatching(anchor)
    const clamp = (value: number, start: number, size: number, length: number): number =>
      Math.round(Math.min(start + length - size - MARGIN, Math.max(start + MARGIN, value)))
    return {
      x: clamp(anchor.x + anchor.width / 2 - width / 2, workArea.x, width, workArea.width),
      y: clamp(anchor.y - height - MARGIN, workArea.y, height, workArea.height)
    }
  }
}
