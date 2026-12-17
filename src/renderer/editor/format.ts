/** With a real minus sign, so that + and − are equally wide. */
export const formatGain = (gain: number): string =>
  gain > 0 ? `+${gain}` : gain < 0 ? `−${-gain}` : '0'

export const formatFreq = (freq: number): string =>
  freq >= 1000 ? `${formatDecimal(freq / 1000)} kHz` : `${freq} Hz`

export const formatDecimal = (value: number): string =>
  value.toLocaleString('de-DE', { maximumFractionDigits: 2, useGrouping: false })

/** Reads what people type: comma or point, any minus sign. */
export function parseDecimal(text: string): number | null {
  const value = Number(text.trim().replace('−', '-').replace(',', '.'))
  return text.trim() !== '' && Number.isFinite(value) ? value : null
}
