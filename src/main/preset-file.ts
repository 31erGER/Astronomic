import { BAND_COUNT, PRESET_COUNT, sanitizeBand, sanitizeName } from '../shared/eq'
import type { Band, Preset } from '../shared/types'

const FORMAT = 'astronomic-presets'

export const serializePresets = (presets: readonly Preset[]): string =>
  `${JSON.stringify({ format: FORMAT, version: 1, presets }, null, 2)}\n`

/** Reads a preset file. Values outside the MixAmp's range are pulled into it. */
export function parsePresets(text: string): Preset[] {
  const invalid = new Error('Das ist keine Preset-Datei von Astronomic')
  let file: { format?: unknown; presets?: unknown }
  try {
    file = JSON.parse(text)
  } catch {
    throw invalid
  }
  if (file?.format !== FORMAT || !Array.isArray(file.presets)) throw invalid
  if (file.presets.length !== PRESET_COUNT) throw invalid
  return file.presets.map((preset: Partial<Preset> | null) => {
    if (typeof preset?.name !== 'string' || !Array.isArray(preset.bands)) throw invalid
    if (preset.bands.length !== BAND_COUNT || !preset.bands.every(isBand)) throw invalid
    return {
      name: sanitizeName(preset.name),
      bands: preset.bands.map((band, i) => sanitizeBand(i, band))
    }
  })
}

const isBand = (band: Partial<Band> | null): band is Band =>
  [band?.gain, band?.freq, band?.width].every((value) => Number.isFinite(value))
