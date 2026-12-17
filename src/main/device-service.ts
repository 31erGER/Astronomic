import { EventEmitter } from 'node:events'
import {
  BAND_COUNT,
  PRESET_COUNT,
  isDirty,
  samePreset,
  sanitizeBand,
  sanitizeName
} from '../shared/eq'
import type { Band, Connection, Preset, PresetState } from '../shared/types'
import { MixAmp } from './mixamp'
import { DeviceError } from './protocol'
import { AccessDeniedError, type Transport } from './transport'

const POLL_MS = 3000

export interface DeviceServiceOptions {
  open: () => Promise<Transport | null>
  /** Preset to switch to when a MixAmp shows up in its power-on state. */
  presetToRestore: () => number | null
}

/**
 * Keeps the connection to the MixAmp and mirrors its presets.
 *
 * Changes show up in the state at once and are sent in the background. Several changes to
 * the same value while one is on its way collapse into a single write, so dragging a band
 * never builds up a backlog.
 */
export class DeviceService extends EventEmitter<{ change: [] }> {
  connection: Connection = { status: 'searching' }
  activePreset: number | null = null
  presets: PresetState[] = []
  saving = false

  private device: MixAmp | null = null
  private readonly pending = new Map<string, (device: MixAmp) => Promise<void>>()
  private draining: Promise<void> | null = null
  private selections = 0
  private timer: NodeJS.Timeout | null = null
  private stopped = false

  constructor(private readonly options: DeviceServiceOptions) {
    super()
  }

  async start(): Promise<void> {
    await this.tick()
  }

  async stop(): Promise<void> {
    this.stopped = true
    if (this.timer) clearTimeout(this.timer)
    await this.draining?.catch(() => undefined)
    await this.device?.close().catch(() => undefined)
    this.device = null
  }

  private async tick(): Promise<void> {
    if (this.device) await this.poll(this.device)
    else await this.connect()
    if (!this.stopped) this.timer = setTimeout(() => void this.tick(), POLL_MS)
  }

  private async connect(): Promise<void> {
    let device: MixAmp | null = null
    try {
      const transport = await this.options.open()
      if (!transport) return this.setConnection({ status: 'searching' })

      device = new MixAmp(transport)
      let active = await device.activePreset()
      const presets = await device.readPresets()

      const restore = this.options.presetToRestore()
      if (active === 0 && restore) {
        await device.setActivePreset(restore)
        active = restore
      }

      this.device = device
      this.presets = presets
      this.activePreset = active
      this.setConnection({ status: 'connected' })
    } catch (error) {
      await device?.close().catch(() => undefined)
      this.setConnection(
        error instanceof AccessDeniedError
          ? { status: 'no-access' }
          : { status: 'error', message: messageOf(error) }
      )
    }
  }

  /** Notices the preset button on the MixAmp, and an unplugged MixAmp. */
  private async poll(device: MixAmp): Promise<void> {
    if (this.saving) return
    const selections = this.selections
    try {
      const active = await device.activePreset()
      const untouched = selections === this.selections && device === this.device
      if (untouched && active !== this.activePreset) {
        this.activePreset = active
        this.emit('change')
      }
    } catch {
      await this.disconnect(device)
    }
  }

  private async disconnect(device: MixAmp): Promise<void> {
    if (this.device !== device) return
    this.device = null
    this.pending.clear()
    this.presets = []
    this.activePreset = null
    this.setConnection({ status: 'searching' })
    await device.close().catch(() => undefined)
  }

  private setConnection(connection: Connection): void {
    const before = JSON.stringify(this.connection)
    this.connection = connection
    if (connection.status === 'connected' || JSON.stringify(connection) !== before) {
      this.emit('change')
    }
  }

  selectPreset(preset: number): Promise<void> {
    this.requirePreset(preset)
    this.selections++
    this.activePreset = preset
    this.emit('change')
    return this.send('active', (device) => device.setActivePreset(preset))
  }

  setBand(preset: number, band: number, value: Band): Promise<void> {
    const { active } = this.requirePreset(preset)
    if (!Number.isInteger(band) || band < 0 || band >= BAND_COUNT) {
      throw new RangeError(`Unbekanntes Band ${band}`)
    }
    return this.apply(preset, { ...active, bands: active.bands.with(band, value) })
  }

  rename(preset: number, name: string): Promise<void> {
    const { active } = this.requirePreset(preset)
    return this.apply(preset, { ...active, name })
  }

  /** Replaces what you hear; the MixAmp's flash stays as it is until `save()`. */
  async load(presets: readonly Preset[]): Promise<void> {
    if (presets.length !== PRESET_COUNT) throw new RangeError('Es müssen genau vier Presets sein')
    presets.forEach((_, index) => this.requirePreset(index))
    await Promise.all(presets.map((preset, index) => this.apply(index, preset)))
  }

  revert(): Promise<void> {
    return this.load(this.presets.map((preset) => preset.saved))
  }

  async save(): Promise<void> {
    await this.draining
    const device = this.requireDevice()
    this.saving = true
    this.emit('change')
    try {
      await device.save()
      // Read back instead of assuming, so "saved" always means it is in the flash.
      this.presets = await device.readPresets()
    } catch (error) {
      await this.recover(device, error)
      throw error
    } finally {
      this.saving = false
      this.emit('change')
    }
    if (this.presets.some(isDirty)) throw new Error('Der MixAmp hat nicht alle Werte übernommen')
  }

  /** Updates one preset and sends only the values that differ. */
  private apply(index: number, wanted: Preset): Promise<void> {
    const { active, saved } = this.requirePreset(index)
    const target: Preset = {
      name: sanitizeName(wanted.name),
      bands: wanted.bands.map((band, i) => sanitizeBand(i, band))
    }
    if (samePreset(active, target)) return this.draining ?? Promise.resolve()

    this.presets = this.presets.with(index, { active: target, saved })
    this.emit('change')

    // Each write takes the newest state when its turn comes, not the state from now.
    const current = (): Preset => this.presets[index]!.active
    if (target.name !== active.name) {
      this.enqueue(`name ${index}`, (device) => device.setName(index, current().name))
    }
    if (target.bands.some((band, i) => band.gain !== active.bands[i]!.gain)) {
      this.enqueue(`gains ${index}`, (device) =>
        device.setGains(index, current().bands.map((band) => band.gain))
      )
    }
    target.bands.forEach((band, i) => {
      const before = active.bands[i]!
      if (band.freq !== before.freq || band.width !== before.width) {
        this.enqueue(`band ${index} ${i}`, (device) =>
          device.setBand(index, i, current().bands[i]!)
        )
      }
    })
    return this.drain()
  }

  private send(key: string, write: (device: MixAmp) => Promise<void>): Promise<void> {
    this.enqueue(key, write)
    return this.drain()
  }

  private enqueue(key: string, write: (device: MixAmp) => Promise<void>): void {
    this.pending.set(key, write)
  }

  private drain(): Promise<void> {
    this.draining ??= this.writePending()
    return this.draining
  }

  private async writePending(): Promise<void> {
    const device = this.requireDevice()
    // Lets `drain()` store this promise before the code below can reset it.
    await null
    try {
      for (const [key, write] of this.pending) {
        this.pending.delete(key)
        await write(device)
      }
    } catch (error) {
      await this.recover(device, error)
      throw error
    } finally {
      this.draining = null
    }
  }

  /** After a refused write the mirror is wrong, after anything else the connection is. */
  private async recover(device: MixAmp, error: unknown): Promise<void> {
    this.pending.clear()
    if (error instanceof DeviceError) {
      try {
        this.presets = await device.readPresets()
        this.activePreset = await device.activePreset()
        this.emit('change')
        return
      } catch {
        // Fall through: the device is gone.
      }
    }
    await this.disconnect(device)
  }

  private requireDevice(): MixAmp {
    if (!this.device) throw new Error('Kein MixAmp verbunden')
    return this.device
  }

  private requirePreset(index: number): PresetState {
    this.requireDevice()
    const preset = this.presets[index]
    if (!preset) throw new RangeError(`Unbekanntes Preset ${index}`)
    return preset
  }
}

export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)
