import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeviceService } from '../src/main/device-service'
import { DEMO_PRESETS, FakeMixAmp } from '../src/main/fake-mixamp'
import { Command } from '../src/main/protocol'
import { AccessDeniedError, type Transport } from '../src/main/transport'

let fake: FakeMixAmp
let service: DeviceService
let open: () => Promise<Transport | null>
let presetToRestore: number | null

beforeEach(() => {
  vi.useFakeTimers()
  fake = new FakeMixAmp()
  open = async () => fake
  presetToRestore = null
  service = new DeviceService({ open: () => open(), presetToRestore: () => presetToRestore })
})

afterEach(async () => {
  await service.stop()
  vi.useRealTimers()
})

const sent = (command: number) => fake.received.filter((r) => r.command === command)
const band = (preset: number, index: number) => service.presets[preset]!.active.bands[index]!

describe('connecting', () => {
  it('only reads', async () => {
    await service.start()
    expect(service.connection).toEqual({ status: 'connected' })
    expect(service.presets.map((p) => p.active)).toEqual(DEMO_PRESETS)
    const reads: number[] = [
      Command.GetActivePreset,
      Command.GetGains,
      Command.GetName,
      Command.GetBand
    ]
    expect(fake.received.every((r) => reads.includes(r.command))).toBe(true)
  })

  it('finds a MixAmp that is plugged in later', async () => {
    open = async () => null
    await service.start()
    expect(service.connection).toEqual({ status: 'searching' })
    open = async () => fake
    await vi.advanceTimersByTimeAsync(3000)
    expect(service.connection).toEqual({ status: 'connected' })
  })

  it('reports missing permission', async () => {
    open = async () => {
      throw new AccessDeniedError()
    }
    await service.start()
    expect(service.connection).toEqual({ status: 'no-access' })
  })

  it('returns to the last preset only from the power-on state', async () => {
    presetToRestore = 2
    await service.start()
    expect(fake.activePreset).toBe(2)
    expect(service.activePreset).toBe(2)
  })

  it('keeps a preset chosen on the MixAmp', async () => {
    presetToRestore = 2
    fake.activePreset = 3
    await service.start()
    expect(fake.activePreset).toBe(3)
    expect(sent(Command.SetActivePreset)).toHaveLength(0)
  })
})

describe('presets', () => {
  beforeEach(() => service.start())

  it('switches', async () => {
    await service.selectPreset(2)
    expect(fake.activePreset).toBe(2)
  })

  it('follows the button on the MixAmp', async () => {
    fake.activePreset = 1
    await vi.advanceTimersByTimeAsync(3000)
    expect(service.activePreset).toBe(1)
  })

  it('sends only what changed', async () => {
    await service.setBand(1, 2, { ...band(1, 2), gain: 3 })
    expect(sent(Command.SetGains).map((r) => r.payload)).toEqual([[1, 17, 10, 15, 16, 16]])
    expect(sent(Command.SetBand)).toHaveLength(0)
    expect(sent(Command.Save)).toHaveLength(0)
  })

  it('collapses a drag into few writes and ends on the last value', async () => {
    const changes = Array.from({ length: 50 }, (_, i) =>
      service.setBand(0, 2, { gain: 0, freq: 500 + i, width: 2 })
    )
    await Promise.all(changes)
    expect(sent(Command.SetBand).length).toBeLessThan(5)
    expect(sent(Command.SetBand).at(-1)!.payload).toEqual([0, 3, 0x00, 0x20, 0x25, 0x02])
  })

  it('saves and reads back', async () => {
    await service.rename(0, 'Mein Preset')
    expect(service.presets[0]!.saved.name).toBe('Neutral')
    await service.save()
    expect(service.presets[0]!.saved.name).toBe('Mein Preset')
    expect(service.saving).toBe(false)
  })

  it('reverts to what is saved', async () => {
    await service.setBand(3, 1, { gain: -7, freq: 200, width: 1 })
    await service.rename(3, 'Weg damit')
    await service.revert()
    expect(service.presets.map((p) => p.active)).toEqual(DEMO_PRESETS)
    expect(sent(Command.SetBand).at(-1)!.payload).toEqual([3, 2, 0x00, 0x20, 298 & 255, 298 >> 8])
  })

  it('refuses unknown presets and bands', () => {
    expect(() => service.selectPreset(4)).toThrow(RangeError)
    expect(() => service.setBand(0, 5, band(0, 0))).toThrow(RangeError)
  })
})

describe('failures', () => {
  beforeEach(() => service.start())

  it('shows the real values again after a refused change', async () => {
    fake.refuse.add(Command.SetGains)
    await expect(service.setBand(0, 0, { gain: 4, freq: 95, width: 0 })).rejects.toThrow(/lehnt/)
    expect(band(0, 0).gain).toBe(0)
    expect(service.connection).toEqual({ status: 'connected' })
  })

  it('notices an unplugged MixAmp and reconnects', async () => {
    fake.unplugged = true
    await vi.advanceTimersByTimeAsync(3000)
    expect(service.connection).toEqual({ status: 'searching' })
    expect(service.activePreset).toBeNull()
    fake = new FakeMixAmp()
    await vi.advanceTimersByTimeAsync(3000)
    expect(service.connection).toEqual({ status: 'connected' })
  })

  it('drops the connection if a write fails', async () => {
    fake.unplugged = true
    await expect(service.selectPreset(1)).rejects.toThrow()
    expect(service.connection).toEqual({ status: 'searching' })
  })
})
