// Draws the tray and app icons. Run with `npm run icons` after changing a colour or shape.
const { app, BrowserWindow } = require('electron')
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const ROOT = join(__dirname, '..')
// The same values as in src/renderer/shared/base.css.
const COLORS = { ink: '#0f1322', bar: '#cccbc1', flame: '#e65a35', rose: '#e0408c' }
const font = readFileSync(
  join(ROOT, 'node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2')
).toString('base64')

// Runs in the page: returns a PNG as base64.
async function draw({ kind, size, label, ink, bar, flame, rose }) {
  await document.fonts.load('800 20px Icon')
  const canvas = new OffscreenCanvas(size, size)
  const c = canvas.getContext('2d')
  c.scale(size / 16, size / 16)
  const box = (x, y, width, height, radius, fill) => {
    c.fillStyle = fill
    c.beginPath()
    c.roundRect(x, y, width, height, radius)
    c.fill()
  }
  const gradient = (...line) => {
    const fill = c.createLinearGradient(...line)
    fill.addColorStop(0, flame)
    fill.addColorStop(1, rose)
    return fill
  }
  if (kind === 'preset') {
    box(0, 0, 16, 16, 4.5, gradient(0, 4, 16, 12))
    c.fillStyle = '#fff'
    c.font = '800 13px Icon'
    c.textAlign = 'center'
    const text = c.measureText(label)
    c.fillText(label, 8, 8 + (text.actualBoundingBoxAscent - text.actualBoundingBoxDescent) / 2)
  } else if (kind === 'off') {
    c.strokeStyle = '#8f8e89'
    c.lineWidth = 2
    c.lineCap = 'round'
    c.beginPath()
    c.roundRect(1, 1, 14, 14, 4)
    c.moveTo(5, 11)
    c.lineTo(11, 5)
    c.stroke()
  } else {
    // Five bands, the loudest one lit; like `Logo` in src/renderer/editor/icons.tsx.
    box(0.4, 0.4, 15.2, 15.2, 4.2, ink)
    const bands = [[2.6, 6.3, 3.6], [4.8, 5.2, 4.8], [9.4, 5.9, 4.2], [11.6, 6.9, 2.8]]
    bands.forEach(([x, y, height]) => box(x, y, 1.6, height, 0.8, bar))
    box(7.1, 3.6, 1.7, 8.8, 0.85, gradient(0, 3.6, 0, 12.4))
  }
  const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())
  return btoa(String.fromCharCode(...bytes))
}

app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false })
  const style = `@font-face{font-family:Icon;font-weight:200 800;src:url(data:font/woff2;base64,${font})}`
  await window.loadURL(`data:text/html,<meta charset=utf-8>`)
  await window.webContents.insertCSS(style)
  const write = async (file, options) => {
    const values = JSON.stringify({ ...COLORS, ...options })
    const png = await window.webContents.executeJavaScript(`(${draw})(${values})`)
    writeFileSync(join(ROOT, 'resources', file), Buffer.from(png, 'base64'))
  }

  mkdirSync(join(ROOT, 'resources/tray'), { recursive: true })
  const icons = [
    ...['1', '2', '3', '4'].map((label) => ({ name: label, kind: 'preset', label })),
    { name: 'off', kind: 'off' }
  ]
  for (const { name, ...icon } of icons) {
    for (const scale of [1, 1.25, 1.5, 2, 3]) {
      const suffix = scale === 1 ? '' : `@${scale}x`
      await write(`tray/${name}${suffix}.png`, { ...icon, size: 16 * scale })
    }
    await write(`tray/${name}-linux.png`, { ...icon, size: 48 })
  }
  await write('icon.png', { kind: 'app', size: 512 })
  app.quit()
})
