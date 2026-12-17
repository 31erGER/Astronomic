import type { ReactNode } from 'react'

const icon = (shape: ReactNode) => () => (
  <svg
    className="icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {shape}
  </svg>
)

export const SlidersIcon = icon(
  <>
    <path d="M5 4v6M5 14v6M12 4v2M12 10v10M19 4v9M19 17v3" />
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="8" r="2" />
    <circle cx="19" cy="15" r="2" />
  </>
)
export const GearIcon = icon(
  <>
    {/* Eight teeth: a dashed ring around the wheel. */}
    <circle
      cx="12"
      cy="12"
      r="8.6"
      pathLength="16"
      strokeWidth="2.8"
      strokeDasharray="0.9 1.1"
      strokeDashoffset="0.45"
      strokeLinecap="butt"
    />
    <circle cx="12" cy="12" r="6.6" />
    <circle cx="12" cy="12" r="2.3" />
  </>
)
export const KeyboardIcon = icon(
  <>
    <rect x="2.5" y="6" width="19" height="12" rx="3" />
    <path d="M6.5 10h.01M10.2 10h.01M13.8 10h.01M17.5 10h.01M8 14h8" />
  </>
)
export const HistoryIcon = icon(<path d="M4 4.5V9h4.5M4.6 9A8 8 0 1 1 4 13M12 8v4.5l3 1.8" />)
export const PowerIcon = icon(<path d="M12 3v8M7 6.2a8 8 0 1 0 10 0" />)
export const FileIcon = icon(<path d="M6 3h8l5 5v13H6zM14 3v5h5" />)
export const PlugIcon = icon(<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4" />)
export const PencilIcon = icon(<path d="M4 20l1-4.2L16 4.8 19.2 8 8.2 19z" />)

/** Five bands, the loudest one lit. The app icon shows the same shape. */
export function Logo() {
  const bars = [
    { x: 1, y: 13, height: 16 },
    { x: 9, y: 8, height: 20 },
    { x: 25, y: 11, height: 18 },
    { x: 33, y: 16, height: 12 }
  ]
  return (
    <svg className="logo" viewBox="0 0 40 40" aria-hidden="true">
      <linearGradient id="logo" x2="0" y2="1">
        <stop stopColor="var(--flame)" />
        <stop offset="1" stopColor="var(--rose)" />
      </linearGradient>
      {bars.map((bar) => (
        <rect key={bar.x} {...bar} width="6" rx="3" fill="var(--bar)" />
      ))}
      <rect x="17" y="3" width="6" height="34" rx="3" fill="url(#logo)" />
    </svg>
  )
}
