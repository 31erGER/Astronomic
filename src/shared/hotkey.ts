/** The parts of a KeyboardEvent that make up a hotkey. */
export interface KeyPress {
  code: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}

const NAMED_KEYS: Record<string, string> = {
  Space: 'Space',
  Insert: 'Insert',
  Delete: 'Delete',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right'
}

const LABELS: Record<string, string> = {
  Ctrl: 'Strg',
  Shift: 'Umschalt',
  Super: 'Win',
  Space: 'Leertaste',
  Insert: 'Einfg',
  Delete: 'Entf',
  Home: 'Pos1',
  End: 'Ende',
  PageUp: 'Bild auf',
  PageDown: 'Bild ab',
  Up: 'Pfeil hoch',
  Down: 'Pfeil runter',
  Left: 'Pfeil links',
  Right: 'Pfeil rechts'
}

function keyName(code: string): string | null {
  const match = /^(?:Key([A-Z])|Digit([0-9])|(F(?:[1-9]|1[0-9]|2[0-4])))$/.exec(code)
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? NAMED_KEYS[code] ?? null
}

/**
 * Turns a key press into an Electron accelerator. Returns null while only modifiers are
 * held, and for combinations that would take a normal key away from every other program.
 */
export function toAccelerator(press: KeyPress): string | null {
  const key = keyName(press.code)
  if (!key) return null
  const isFunctionKey = /^F\d+$/.test(key)
  if (!press.ctrlKey && !press.altKey && !press.metaKey && !isFunctionKey) return null
  return [
    press.ctrlKey && 'Ctrl',
    press.altKey && 'Alt',
    press.shiftKey && 'Shift',
    press.metaKey && 'Super',
    key
  ]
    .filter(Boolean)
    .join('+')
}

/** The same hotkey the way it's printed on a German keyboard. */
export const hotkeyLabel = (accelerator: string): string =>
  accelerator
    .split('+')
    .map((part) => LABELS[part] ?? part)
    .join(' + ')
