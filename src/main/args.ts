import { PRESET_COUNT } from '../shared/eq'

export interface Args {
  /** Zero-based preset from `--preset 1` to `--preset 4`. */
  preset: number | null
  launcher: boolean
  hidden: boolean
  demo: boolean
}

export function parseArgs(argv: readonly string[]): Args {
  const joined = argv.find((arg) => arg.startsWith('--preset='))?.slice('--preset='.length)
  const index = argv.indexOf('--preset')
  const number = Number(joined ?? (index === -1 ? NaN : argv[index + 1]))
  const valid = Number.isInteger(number) && number >= 1 && number <= PRESET_COUNT
  return {
    preset: valid ? number - 1 : null,
    launcher: argv.includes('--launcher'),
    hidden: argv.includes('--hidden'),
    demo: argv.includes('--demo')
  }
}
