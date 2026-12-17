/**
 * Wire format of the Astro MixAmp Pro TR (USB 9886:0038).
 *
 * 64-byte HID reports on the vendor interface (usage page 0xFF32, usage 0x74):
 *   request  02 COMMAND LENGTH PAYLOAD…
 *   reply    02 STATUS  LENGTH COMMAND DATA…
 *
 * Writes change only what you hear; SAVE stores all current values in flash. Firmware
 * commands are left out on purpose.
 */
import { BAND_COUNT, isShelf } from '../shared/eq'
import type { Band } from '../shared/types'

export const VENDOR_ID = 0x9886
export const PRODUCT_ID = 0x0038
export const USAGE_PAGE = 0xff32
export const INTERFACE = 6
export const FRAME_SIZE = 64

const REPORT_ID = 0x02
const GAIN_OFFSET = 12
const WIDTH_SCALE = 4096

export const Command = {
  Save: 0xa1,
  SetGains: 0xa3,
  SetActivePreset: 0xa7,
  GetGains: 0xa9,
  GetActivePreset: 0xac,
  SetName: 0xad,
  GetName: 0xae,
  SetBand: 0xaf,
  GetBand: 0xb0
} as const
export type Command = (typeof Command)[keyof typeof Command]

export class DeviceError extends Error {}

export function encodeRequest(command: Command, payload: readonly number[] = []): Buffer {
  if (payload.length > FRAME_SIZE - 3) throw new RangeError('Payload passt nicht in einen Report')
  const frame = Buffer.alloc(FRAME_SIZE)
  frame.set([REPORT_ID, command, payload.length, ...payload])
  return frame
}

/**
 * Returns the data after the command echo, or null if the report doesn't answer `command`.
 * Throws if the MixAmp rejected the request.
 */
export function decodeReply(command: Command, report: Buffer): Buffer | null {
  if (report.length < 3 || report[0] !== REPORT_ID) return null
  const status = report[1]
  const data = report.subarray(3, 3 + (report[2]! & 0x3f))
  if (status === 0x01) {
    const name = cString(data.subarray(4)) || 'unbekannter Fehler'
    throw new DeviceError(`Der MixAmp lehnt Befehl 0x${command.toString(16)} ab: ${name}`)
  }
  if (status !== 0x00 && status !== 0x02) return null
  // A bare "accepted" may come without data.
  if (data.length === 0) return status === 0x00 ? data : null
  return data[0] === command ? data.subarray(1) : null
}

export const encodeGains = (preset: number, gains: readonly number[]): number[] => [
  preset,
  ...gains.map((gain) => gain + GAIN_OFFSET)
]

export function decodeGains(data: Buffer): { active: number[]; saved: number[] } {
  requireLength(data, 1 + 2 * BAND_COUNT)
  const gains = [...data.subarray(1, 1 + 2 * BAND_COUNT)].map((byte) => byte - GAIN_OFFSET)
  return { active: gains.slice(0, BAND_COUNT), saved: gains.slice(BAND_COUNT) }
}

type Shape = Pick<Band, 'freq' | 'width'>

/** `band` counts from 0 here and from 1 on the wire. */
export function encodeBand(preset: number, band: number, { freq, width }: Shape): number[] {
  const data = Buffer.alloc(4)
  data.writeUInt16LE(isShelf(band) ? 0 : Math.round(width * WIDTH_SCALE), 0)
  data.writeUInt16LE(freq, 2)
  return [preset, band + 1, ...data]
}

export function decodeBand(data: Buffer): { active: Shape; saved: Shape } {
  requireLength(data, 10)
  return {
    active: { width: data.readUInt16LE(2) / WIDTH_SCALE, freq: data.readUInt16LE(6) },
    saved: { width: data.readUInt16LE(4) / WIDTH_SCALE, freq: data.readUInt16LE(8) }
  }
}

export function encodeName(preset: number, name: string): number[] {
  const text = Buffer.from(`${name}\0`, 'utf8')
  return [preset, text.length, ...text]
}

export function decodeName(data: Buffer): string {
  requireLength(data, 1)
  return cString(data.subarray(1))
}

/** The MixAmp leaves remains of longer, older names behind the terminator. */
function cString(data: Buffer): string {
  const end = data.indexOf(0)
  return data.subarray(0, end === -1 ? data.length : end).toString('utf8')
}

function requireLength(data: Buffer, length: number): void {
  if (data.length < length) throw new DeviceError('Antwort vom MixAmp ist zu kurz')
}
