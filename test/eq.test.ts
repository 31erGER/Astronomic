import { describe, expect, it } from 'vitest'
import { bandEdges, responseAt, sanitizeBand, sanitizeName } from '../src/shared/eq'
import { DEMO_PRESETS } from '../src/main/fake-mixamp'

const flat = DEMO_PRESETS[0]!.bands
const withGain = (index: number, gain: number) =>
  flat.map((band, i) => (i === index ? { ...band, gain } : band))

describe('responseAt', () => {
  it('is flat without gain', () => {
    for (const freq of [30, 1000, 15_000]) expect(responseAt(flat, freq)).toBeCloseTo(0)
  })

  it('reaches the gain of a band at its centre', () => {
    expect(responseAt(withGain(2, 6), 783)).toBeCloseTo(6)
    expect(responseAt(withGain(2, -6), 783)).toBeCloseTo(-6)
  })

  it('raises only the bass with the low shelf', () => {
    expect(responseAt(withGain(0, 6), 10)).toBeCloseTo(6, 1)
    expect(responseAt(withGain(0, 6), 10_000)).toBeCloseTo(0, 1)
  })

  it('raises only the treble with the high shelf', () => {
    expect(responseAt(withGain(4, 6), 23_000)).toBeCloseTo(6, 1)
    expect(responseAt(withGain(4, 6), 50)).toBeCloseTo(0, 1)
  })
})

describe('limits', () => {
  it('keeps bands in the range of the MixAmp', () => {
    expect(sanitizeBand(2, { gain: 99, freq: 3, width: 9 })).toEqual({ gain: 7, freq: 80, width: 3 })
    expect(sanitizeBand(0, { gain: -2.4, freq: 95, width: 2 })).toEqual({
      gain: -2,
      freq: 95,
      width: 0
    })
    expect(sanitizeBand(2, { gain: NaN, freq: 500, width: 1 }).gain).toBe(0)
  })

  it('cuts names to 30 bytes without splitting a character', () => {
    expect(sanitizeName('  Schritte\n')).toBe('Schritte')
    const name = sanitizeName('ö'.repeat(20))
    expect(name).toBe('ö'.repeat(15))
    expect(sanitizeName(`a${'ö'.repeat(20)}`)).toBe(`a${'ö'.repeat(14)}`)
  })
})

it('places band edges one bandwidth apart around the centre', () => {
  const [low, high] = bandEdges({ gain: 0, freq: 1000, width: 2 })
  expect(high - low).toBeCloseTo(2000)
  expect(Math.sqrt(low * high)).toBeCloseTo(1000)
})
