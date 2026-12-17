import type { Band, Preset, PresetState } from './types'

export const PRESET_COUNT = 4
export const BAND_COUNT = 5
export const GAIN_MIN = -7
export const GAIN_MAX = 7
export const FREQ_MIN = 80
export const FREQ_MAX = 15_000
export const WIDTH_MIN = 0.1
export const WIDTH_MAX = 3
export const NAME_MAX_BYTES = 30

export const BAND_NAMES = ['Bass', 'Tiefe Mitten', 'Mitten', 'Hohe Mitten', 'Höhen'] as const

export const isShelf = (band: number): boolean => band === 0 || band === BAND_COUNT - 1

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

const finite = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback

/** Brings any input into the range the MixAmp accepts. */
export function sanitizeBand(index: number, band: Band): Band {
  return {
    gain: clamp(Math.round(finite(band.gain, 0)), GAIN_MIN, GAIN_MAX),
    freq: clamp(Math.round(finite(band.freq, 1000)), FREQ_MIN, FREQ_MAX),
    width: isShelf(index) ? 0 : clamp(finite(band.width, 2), WIDTH_MIN, WIDTH_MAX)
  }
}

/** Cuts a name to what fits into the MixAmp without splitting a character. */
export function sanitizeName(name: string): string {
  const encoder = new TextEncoder()
  let result = ''
  let bytes = 0
  for (const char of name.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()) {
    bytes += encoder.encode(char).length
    if (bytes > NAME_MAX_BYTES) break
    result += char
  }
  return result.trimEnd()
}

/** Widths travel as multiples of 1/4096, so compare them at that resolution. */
const sameBand = (a: Band, b: Band): boolean =>
  a.gain === b.gain &&
  a.freq === b.freq &&
  Math.round(a.width * 4096) === Math.round(b.width * 4096)

export const samePreset = (a: Preset, b: Preset): boolean =>
  a.name === b.name && a.bands.every((band, i) => sameBand(band, b.bands[i]!))

export const isDirty = (preset: PresetState): boolean => !samePreset(preset.active, preset.saved)

const SAMPLE_RATE = 48_000

/**
 * Approximate response of all five bands together, in dB. Uses the common RBJ filters with
 * Q = 1 / width; how the MixAmp's DSP really shapes its bands isn't documented.
 */
export function responseAt(bands: readonly Band[], freq: number): number {
  return bands.reduce((sum, band, i) => sum + bandResponse(band, i, freq), 0)
}

function bandResponse(band: Band, index: number, freq: number): number {
  if (band.gain === 0) return 0
  const a = 10 ** (band.gain / 40)
  const w0 = (2 * Math.PI * band.freq) / SAMPLE_RATE
  const cos = Math.cos(w0)
  const q = isShelf(index) ? Math.SQRT1_2 : 1 / band.width
  const alpha = Math.sin(w0) / (2 * q)

  let b: [number, number, number]
  let d: [number, number, number]
  if (isShelf(index)) {
    // The high shelf is the low shelf with the sign of every cosine term flipped.
    const s = index === 0 ? 1 : -1
    const root = 2 * Math.sqrt(a) * alpha
    b = [
      a * (a + 1 - s * (a - 1) * cos + root),
      s * 2 * a * (a - 1 - s * (a + 1) * cos),
      a * (a + 1 - s * (a - 1) * cos - root)
    ]
    d = [
      a + 1 + s * (a - 1) * cos + root,
      -s * 2 * (a - 1 + s * (a + 1) * cos),
      a + 1 + s * (a - 1) * cos - root
    ]
  } else {
    b = [1 + alpha * a, -2 * cos, 1 - alpha * a]
    d = [1 + alpha / a, -2 * cos, 1 - alpha / a]
  }

  const w = (2 * Math.PI * freq) / SAMPLE_RATE
  return 10 * Math.log10(power(b, w) / power(d, w))
}

/** |c0 + c1·z⁻¹ + c2·z⁻²|² on the unit circle. */
function power([c0, c1, c2]: [number, number, number], w: number): number {
  const re = c0 + c1 * Math.cos(w) + c2 * Math.cos(2 * w)
  const im = c1 * Math.sin(w) + c2 * Math.sin(2 * w)
  return re * re + im * im
}

/** Lower and upper edge of a peaking band, symmetric around its centre on a log axis. */
export function bandEdges(band: Band): [number, number] {
  const half = band.width / 2
  const root = Math.sqrt(1 + half * half)
  return [band.freq * (root - half), band.freq * (root + half)]
}
