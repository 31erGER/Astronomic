import { describe, expect, it } from 'vitest'
import {
  Command,
  DeviceError,
  decodeBand,
  decodeGains,
  decodeName,
  decodeReply,
  encodeBand,
  encodeGains,
  encodeName,
  encodeRequest
} from '../src/main/protocol'

/** Pads a recorded reply to a full report. `data` starts with the command echo. */
const report = (status: number, data: string): Buffer => {
  const bytes = Buffer.from(data, 'hex')
  const frame = Buffer.alloc(64)
  frame.set([0x02, status, bytes.length, ...bytes])
  return frame
}

// Replies recorded from a real MixAmp Pro TR with scripts/probe.mjs.
describe('recorded replies', () => {
  it('reads gains, in use and saved', () => {
    const data = decodeReply(Command.GetGains, report(2, 'a901110a0b1010110a0b1010'))!
    expect(decodeGains(data)).toEqual({ active: [5, -2, -1, 4, 4], saved: [5, -2, -1, 4, 4] })
  })

  it('reads frequency and width of a band', () => {
    const data = decodeReply(Command.GetBand, report(2, 'b00104001800183d0f3d0f'))!
    expect(decodeBand(data).active).toEqual({ freq: 3901, width: 1.5 })
  })

  it('ignores remains of an older name behind the terminator', () => {
    const data = decodeReply(
      Command.GetName,
      report(2, 'ae01415354524f2b2b2b0072616c6573205072657365742b2b00')
    )!
    expect(decodeName(data)).toBe('ASTRO+++')
  })
})

describe('requests', () => {
  it('fills a 64-byte report', () => {
    const frame = encodeRequest(Command.SetActivePreset, [2])
    expect(frame).toHaveLength(64)
    expect([...frame.subarray(0, 5)]).toEqual([0x02, 0xa7, 1, 2, 0])
  })

  it('encodes values the way the MixAmp reports them', () => {
    expect(encodeGains(1, [5, -2, -1, 4, 4])).toEqual([1, 0x11, 0x0a, 0x0b, 0x10, 0x10])
    expect(encodeBand(1, 3, { freq: 3901, width: 1.5 })).toEqual([1, 4, 0x00, 0x18, 0x3d, 0x0f])
    expect(encodeName(0, 'Hö')).toEqual([0, 4, 0x48, 0xc3, 0xb6, 0])
  })

  it('never sends a width for a shelf', () => {
    expect(encodeBand(0, 0, { freq: 95, width: 2 })).toEqual([0, 1, 0, 0, 95, 0])
  })
})

describe('decodeReply', () => {
  it('skips the answer to another command', () => {
    expect(decodeReply(Command.GetGains, report(2, 'ac01'))).toBeNull()
  })

  it('accepts a bare acknowledgement', () => {
    expect(decodeReply(Command.SetGains, report(0, ''))).toHaveLength(0)
  })

  it('throws the error name the MixAmp sends', () => {
    const name = Buffer.from('HID_ERROR_UNHANDLED_PACKET\0').toString('hex')
    expect(() => decodeReply(Command.Save, report(1, `a1000000${name}`))).toThrow(DeviceError)
    expect(() => decodeReply(Command.Save, report(1, `a1000000${name}`))).toThrow(
      /HID_ERROR_UNHANDLED_PACKET/
    )
  })
})
