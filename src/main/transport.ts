import { constants } from 'node:fs'
import { access } from 'node:fs/promises'
import HID from 'node-hid'
import { INTERFACE, PRODUCT_ID, USAGE_PAGE, VENDOR_ID } from './protocol'

export interface Transport {
  write(frame: Buffer): Promise<void>
  /** Resolves to null if nothing arrives in time. */
  read(timeoutMs: number): Promise<Buffer | null>
  close(): Promise<void>
}

/** The MixAmp is plugged in, but this user may not open it. */
export class AccessDeniedError extends Error {}

/** Opens the control interface of the first MixAmp, or returns null if there is none. */
export async function openMixAmp(): Promise<Transport | null> {
  const devices = await HID.devicesAsync(VENDOR_ID, PRODUCT_ID).catch((error: Error) => {
    // node-hid links against libusb on Linux, even though it talks to hidraw here.
    if (!error.message.includes('libusb')) throw error
    throw new Error(
      'Die Bibliothek libusb 1.0 fehlt. Installiere sie über die Paketverwaltung, ' +
        'das Paket heißt meist libusb-1.0-0 oder libusb.'
    )
  })
  const path = devices.find((d) => d.usagePage === USAGE_PAGE || d.interface === INTERFACE)?.path
  if (!path) return null

  if (process.platform === 'linux') {
    try {
      await access(path, constants.R_OK | constants.W_OK)
    } catch {
      throw new AccessDeniedError('Kein Zugriff auf den MixAmp')
    }
  }

  const device = await HID.HIDAsync.open(path)
  return {
    write: async (frame) => {
      await device.write(frame)
    },
    read: async (timeoutMs) => (await device.read(timeoutMs)) ?? null,
    close: () => device.close()
  }
}
