import { PRESET_COUNT } from '../shared/eq'
import type { Preset } from '../shared/types'
import { Command, FRAME_SIZE, encodeBand, encodeGains, encodeName } from './protocol'
import type { Transport } from './transport'

const shelf = (gain: number, freq: number) => ({ gain, freq, width: 0 })
const peak = (gain: number, freq: number, width = 2) => ({ gain, freq, width })

export const DEMO_PRESETS: Preset[] = [
  {
    name: 'Neutral',
    bands: [shelf(0, 95), peak(0, 271), peak(0, 783), peak(0, 2203), shelf(0, 6339)]
  },
  {
    name: 'Musik',
    bands: [shelf(5, 95), peak(-2, 406), peak(-1, 783), peak(4, 3901, 1.5), shelf(4, 6339)]
  },
  {
    name: 'Schritte',
    bands: [shelf(-3, 90), peak(-5, 406), peak(-2, 783), peak(4, 4001), shelf(7, 7001)]
  },
  {
    name: 'Filmabend',
    bands: [shelf(3, 95), peak(1, 298), peak(2, 1000), peak(3, 2600), shelf(2, 6498)]
  }
]

/** Raw values the way the MixAmp stores them: one copy in use, one in flash. */
interface Memory {
  gains: number[][]
  names: number[][]
  bands: number[][][]
}

const toMemory = (presets: readonly Preset[]): Memory => ({
  gains: presets.map((p, i) => encodeGains(i, p.bands.map((band) => band.gain)).slice(1)),
  names: presets.map((p, i) => encodeName(i, p.name).slice(2)),
  bands: presets.map((p, i) => p.bands.map((band, b) => encodeBand(i, b, band).slice(2)))
})

/** Answers like a MixAmp Pro TR. Used by the tests and by `--demo`. */
export class FakeMixAmp implements Transport {
  readonly received: Array<{ command: number; payload: number[] }> = []
  activePreset = 0
  unplugged = false
  /** Commands to refuse, like the real device does with ones it doesn't know. */
  refuse = new Set<number>()

  private active: Memory
  private flash: Memory
  private replies: Buffer[] = []

  constructor(presets: readonly Preset[] = DEMO_PRESETS) {
    this.active = toMemory(presets)
    this.flash = toMemory(presets)
  }

  async write(frame: Buffer): Promise<void> {
    if (this.unplugged) throw new Error('could not write to HID device')
    const command = frame[1]!
    const payload = [...frame.subarray(3, 3 + frame[2]!)]
    this.received.push({ command, payload })
    this.replies.push(this.reply(command, payload))
  }

  async read(): Promise<Buffer | null> {
    if (this.unplugged) throw new Error('could not read from HID device')
    return this.replies.shift() ?? null
  }

  async close(): Promise<void> {}

  private reply(command: number, payload: number[]): Buffer {
    const frame = Buffer.alloc(FRAME_SIZE)
    const data = this.refuse.has(command) ? null : this.handle(command, payload)
    if (data) frame.set([0x02, 0x02, data.length + 1, command, ...data])
    else {
      const name = [...Buffer.from('HID_ERROR_UNHANDLED_PACKET\0')]
      frame.set([0x02, 0x01, name.length + 4, command, 0, 0, 0, ...name])
    }
    return frame
  }

  private handle(command: number, payload: number[]): number[] | null {
    const [preset = 0, second = 0] = payload
    if (preset >= PRESET_COUNT) return null
    switch (command) {
      case Command.GetActivePreset:
        return [this.activePreset]
      case Command.SetActivePreset:
        this.activePreset = preset
        return [preset]
      case Command.GetGains:
        return [preset, ...this.active.gains[preset]!, ...this.flash.gains[preset]!]
      case Command.SetGains:
        this.active.gains[preset] = payload.slice(1)
        return [preset]
      case Command.GetName:
        return [preset, ...(second ? this.flash : this.active).names[preset]!]
      case Command.SetName:
        this.active.names[preset] = payload.slice(2)
        return [preset]
      case Command.GetBand: {
        const active = this.active.bands[preset]![second - 1]!
        const saved = this.flash.bands[preset]![second - 1]!
        const width = [...active.slice(0, 2), ...saved.slice(0, 2)]
        return [preset, second, ...width, ...active.slice(2), ...saved.slice(2)]
      }
      case Command.SetBand:
        this.active.bands[preset]![second - 1] = payload.slice(2)
        return [preset, second]
      case Command.Save:
        this.flash = structuredClone(this.active)
        return [0]
      default:
        return null
    }
  }
}
