import { PRESET_COUNT, BAND_COUNT } from '../shared/eq'
import type { Band, PresetState } from '../shared/types'
import {
  Command,
  decodeBand,
  decodeGains,
  decodeName,
  decodeReply,
  encodeBand,
  encodeGains,
  encodeName,
  encodeRequest
} from './protocol'
import type { Transport } from './transport'

const TIMEOUT_MS = 1500
/** Writing the flash can take a couple of seconds. */
const SAVE_TIMEOUT_MS = 6000

/** One open MixAmp. Requests are answered strictly one after the other. */
export class MixAmp {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly transport: Transport) {}

  private request(command: Command, payload?: number[], timeout = TIMEOUT_MS): Promise<Buffer> {
    const reply = this.queue.then(() => this.exchange(command, payload, timeout))
    this.queue = reply.catch(() => undefined)
    return reply
  }

  private async exchange(
    command: Command,
    payload: number[] | undefined,
    timeout: number
  ): Promise<Buffer> {
    await this.transport.write(encodeRequest(command, payload))
    const deadline = Date.now() + timeout
    for (;;) {
      const remaining = deadline - Date.now()
      const report = remaining > 0 ? await this.transport.read(remaining) : null
      if (!report) throw new Error('Der MixAmp antwortet nicht')
      const data = decodeReply(command, report)
      if (data) return data
    }
  }

  async activePreset(): Promise<number> {
    const preset = (await this.request(Command.GetActivePreset))[0]
    if (preset === undefined || preset >= PRESET_COUNT) {
      throw new Error('Der MixAmp meldet ein unbekanntes Preset')
    }
    return preset
  }

  async setActivePreset(preset: number): Promise<void> {
    await this.request(Command.SetActivePreset, [preset])
  }

  async readPresets(): Promise<PresetState[]> {
    const presets: PresetState[] = []
    for (let preset = 0; preset < PRESET_COUNT; preset++) presets.push(await this.readPreset(preset))
    return presets
  }

  private async readPreset(preset: number): Promise<PresetState> {
    const gains = decodeGains(await this.request(Command.GetGains, [preset]))
    const state: PresetState = {
      active: { name: decodeName(await this.request(Command.GetName, [preset, 0])), bands: [] },
      saved: { name: decodeName(await this.request(Command.GetName, [preset, 1])), bands: [] }
    }
    for (let band = 0; band < BAND_COUNT; band++) {
      const shape = decodeBand(await this.request(Command.GetBand, [preset, band + 1]))
      state.active.bands.push({ gain: gains.active[band]!, ...shape.active })
      state.saved.bands.push({ gain: gains.saved[band]!, ...shape.saved })
    }
    return state
  }

  async setGains(preset: number, gains: readonly number[]): Promise<void> {
    await this.request(Command.SetGains, encodeGains(preset, gains))
  }

  async setBand(preset: number, band: number, shape: Band): Promise<void> {
    await this.request(Command.SetBand, encodeBand(preset, band, shape))
  }

  async setName(preset: number, name: string): Promise<void> {
    await this.request(Command.SetName, encodeName(preset, name))
  }

  async save(): Promise<void> {
    await this.request(Command.Save, [], SAVE_TIMEOUT_MS)
  }

  close(): Promise<void> {
    return this.transport.close()
  }
}
