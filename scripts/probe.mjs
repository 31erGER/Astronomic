// Reads every EQ value from the MixAmp and prints it. Only ever sends read commands,
// so it is safe to run while the headset is in use.
import HID from 'node-hid'

const READ_COMMANDS = { deviceInfo: 0x03, gains: 0xa9, activePreset: 0xac, name: 0xae, band: 0xb0 }

const found = (await HID.devicesAsync(0x9886, 0x0038)).find(
  (d) => d.usagePage === 0xff32 || d.interface === 6
)
if (!found) {
  console.error('Kein MixAmp Pro TR (9886:0038) gefunden.')
  process.exit(1)
}
console.log(`Gefunden: ${found.manufacturer} ${found.product}, Interface ${found.interface}`)

const device = await HID.HIDAsync.open(found.path)

async function read(command, payload = []) {
  const frame = Buffer.alloc(64)
  frame.set([0x02, command, payload.length, ...payload])
  const start = performance.now()
  await device.write(frame)
  const reply = await device.read(1500)
  if (!reply) throw new Error(`Keine Antwort auf 0x${command.toString(16)}`)
  const ms = (performance.now() - start).toFixed(1)
  const data = reply.subarray(3, 3 + (reply[2] & 0x3f))
  console.log(
    `0x${command.toString(16)} [${payload}] -> Status ${reply[1]}, ${ms} ms, ${data.toString('hex')}`
  )
  return data
}

try {
  await read(READ_COMMANDS.deviceInfo)
  const active = (await read(READ_COMMANDS.activePreset))[1]
  for (let preset = 0; preset < 4; preset++) {
    const name = (await read(READ_COMMANDS.name, [preset, 0])).subarray(2)
    const gains = await read(READ_COMMANDS.gains, [preset])
    const text = name.subarray(0, name.indexOf(0) === -1 ? undefined : name.indexOf(0)).toString()
    console.log(`Preset ${preset + 1}${preset === active ? ' (aktiv)' : ''}: "${text}"`)
    console.log(`  Gain aktiv ${[...gains.subarray(2, 7)].map((g) => g - 12)}`)
    console.log(`  Gain gespeichert ${[...gains.subarray(7, 12)].map((g) => g - 12)}`)
    for (let band = 1; band <= 5; band++) {
      const b = await read(READ_COMMANDS.band, [preset, band])
      console.log(`  Band ${band}: ${b.readUInt16LE(7)} Hz, Breite ${b.readUInt16LE(3) / 4096}`)
    }
  }
} finally {
  await device.close()
}
