import { describe, expect, it } from 'vitest'
import { parseArgs } from '../src/main/args'
import { DEMO_PRESETS } from '../src/main/fake-mixamp'
import { parsePresets, serializePresets } from '../src/main/preset-file'
import { formatDecimal, formatFreq, formatGain, parseDecimal } from '../src/renderer/editor/format'
import { hotkeyLabel, toAccelerator } from '../src/shared/hotkey'

describe('parseArgs', () => {
  it('reads the preset in both spellings', () => {
    expect(parseArgs(['app', '--preset', '2']).preset).toBe(1)
    expect(parseArgs(['app', '--preset=4']).preset).toBe(3)
  })

  it('ignores presets that do not exist', () => {
    for (const value of ['0', '5', '1.5', 'x']) {
      expect(parseArgs(['app', '--preset', value]).preset).toBeNull()
    }
    expect(parseArgs(['app', '--preset']).preset).toBeNull()
    expect(parseArgs(['app']).preset).toBeNull()
  })
})

describe('hotkeys', () => {
  const press = (code: string, modifiers = '') => ({
    code,
    ctrlKey: modifiers.includes('c'),
    altKey: modifiers.includes('a'),
    shiftKey: modifiers.includes('s'),
    metaKey: modifiers.includes('m')
  })

  it('records a combination', () => {
    expect(toAccelerator(press('KeyP', 'ca'))).toBe('Ctrl+Alt+P')
    expect(toAccelerator(press('Digit1', 'cs'))).toBe('Ctrl+Shift+1')
    expect(toAccelerator(press('F9'))).toBe('F9')
  })

  it('refuses what would block normal typing', () => {
    expect(toAccelerator(press('KeyP'))).toBeNull()
    expect(toAccelerator(press('KeyP', 's'))).toBeNull()
    expect(toAccelerator(press('ControlLeft', 'c'))).toBeNull()
  })

  it('uses German key names', () => {
    expect(hotkeyLabel('Ctrl+Shift+Delete')).toBe('Strg + Umschalt + Entf')
  })
})

describe('preset files', () => {
  it('survives a round trip', () => {
    expect(parsePresets(serializePresets(DEMO_PRESETS))).toEqual(DEMO_PRESETS)
  })

  it('refuses other files', () => {
    const broken = { format: 'astronomic-presets', presets: [null, null, null, null] }
    for (const text of ['', 'null', '[]', '{"presets":[]}', JSON.stringify(broken)]) {
      expect(() => parsePresets(text)).toThrow(/keine Preset-Datei/)
    }
    expect(() => parsePresets(serializePresets(DEMO_PRESETS.slice(1)))).toThrow()
  })
})

describe('number format', () => {
  it('writes German decimals and real minus signs', () => {
    expect([formatGain(3), formatGain(0), formatGain(-3)]).toEqual(['+3', '0', '−3'])
    expect(formatDecimal(1.5)).toBe('1,5')
    expect(formatFreq(20_000)).toBe('20 kHz')
  })

  it('reads what it writes and what people type', () => {
    expect(['−3', '-3', '+3', '1,5', '1.5'].map(parseDecimal)).toEqual([-3, -3, 3, 1.5, 1.5])
    expect([' ', 'abc'].map(parseDecimal)).toEqual([null, null])
  })
})
