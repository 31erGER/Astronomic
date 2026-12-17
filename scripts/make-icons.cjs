// Draws the tray and app icons. Run with `npm run icons` after changing a colour or shape.
const { app, BrowserWindow } = require('electron')
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const ROOT = join(__dirname, '..')
const NIGHT = '#17254a'
const STARS = ['#9cc8ff', '#ffe391', '#ffb067', '#ff8a86']
const font = readFileSync(
  join(ROOT, 'node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-800-normal.woff2')
).toString('base64')

// Runs in the page: returns a PNG as base64.
async function draw({ kind, size, label, color, night, stars }) {
  await document.fonts.load('800 20px Icon')
  const canvas = new OffscreenCanvas(size, size)
  const c = canvas.getContext('2d')
  c.scale(size / 16, size / 16)
  if (kind === 'preset') {
    c.fillStyle = color
    c.beginPath()
    c.arc(8, 8, 8, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = night
    c.font = '800 14px Icon'
    c.textAlign = 'center'
    const box = c.measureText(label)
    c.fillText(label, 8, 8 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2)
  } else if (kind === 'off') {
    c.strokeStyle = color
    c.lineWidth = 2
    c.beginPath()
    c.arc(8, 8, 6.5, 0, 2 * Math.PI)
    c.moveTo(3.4, 12.6)
    c.lineTo(12.6, 3.4)
    c.stroke()
  } else {
    c.fillStyle = night
    c.beginPath()
    c.roundRect(0.4, 0.4, 15.2, 15.2, 3.4)
    c.fill()
    const points = [[2.9, 5.2], [5.5, 9.9], [8.2, 11.1], [10.7, 5.9], [13.1, 4.1]]
    c.strokeStyle = '#f1f3f9'
    c.globalAlpha = 0.6
    c.lineWidth = 0.45
    c.beginPath()
    points.forEach(([x, y]) => c.lineTo(x, y))
    c.stroke()
    c.globalAlpha = 1
    points.forEach(([x, y], i) => {
      c.fillStyle = [...stars, '#f1f3f9'][i]
      c.beginPath()
      c.arc(x, y, i === 3 ? 1.5 : 1.15, 0, 2 * Math.PI)
      c.fill()
    })
  }
  const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())
  return btoa(String.fromCharCode(...bytes))
}

app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false })
  const style = `@font-face{font-family:Icon;font-weight:800;src:url(data:font/woff2;base64,${font})}`
  await window.loadURL(`data:text/html,<meta charset=utf-8>`)
  await window.webContents.insertCSS(style)
  const write = async (file, options) => {
    const values = JSON.stringify({ night: NIGHT, stars: STARS, ...options })
    const png = await window.webContents.executeJavaScript(`(${draw})(${values})`)
    writeFileSync(join(ROOT, 'resources', file), Buffer.from(png, 'base64'))
  }

  mkdirSync(join(ROOT, 'resources/tray'), { recursive: true })
  const icons = [
    ...STARS.map((color, i) => ({ name: String(i + 1), kind: 'preset', label: String(i + 1), color })),
    { name: 'off', kind: 'off', color: '#8f9bb8' }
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
