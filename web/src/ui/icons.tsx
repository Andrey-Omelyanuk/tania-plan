import type { ReactNode } from 'react'

function Svg({ children, size = 22 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

type IconProps = { size?: number }

export const ChevronLeft = (p: IconProps) => <Svg {...p}><path d="M15 18l-6-6 6-6" /></Svg>
export const ChevronRight = (p: IconProps) => <Svg {...p}><path d="M9 18l6-6-6-6" /></Svg>
export const Plus = (p: IconProps) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>
export const Close = (p: IconProps) => <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>
export const Check = (p: IconProps) => <Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>
export const Play = (p: IconProps) => (
  <Svg {...p}><path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" /></Svg>
)
export const Stop = (p: IconProps) => (
  <Svg {...p}><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none" /></Svg>
)
export const Undo = (p: IconProps) => (
  <Svg {...p}><path d="M9 7 4 12l5 5M4 12h9a6 6 0 0 1 6 6v1" /></Svg>
)
export const Edit = (p: IconProps) => <Svg {...p}><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></Svg>
export const Trash = (p: IconProps) => (
  <Svg {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></Svg>
)
export const Subtask = (p: IconProps) => <Svg {...p}><path d="M6 4v9a3 3 0 0 0 3 3h10M16 13l3 3-3 3" /></Svg>
export const Copy = (p: IconProps) => (
  <Svg {...p}>
    <rect x="8" y="8" width="12" height="12" rx="2.5" />
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </Svg>
)
export const Download = (p: IconProps) => <Svg {...p}><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></Svg>
export const Upload = (p: IconProps) => <Svg {...p}><path d="M12 20V9M7 14l5-5 5 5M5 4h14" /></Svg>
export const Clock = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Svg>
)
// Day view switch: a time axis with task cards stacked down it, or laid along it.
export const ViewVertical = (p: IconProps) => (
  <Svg {...p}><path d="M5 4v16" /><rect x="9" y="5" width="10" height="5" rx="1.5" /><rect x="9" y="13" width="7" height="6" rx="1.5" /></Svg>
)
export const ViewHorizontal = (p: IconProps) => (
  <Svg {...p}><path d="M4 19h16" /><rect x="5" y="5" width="5" height="10" rx="1.5" /><rect x="13" y="8" width="6" height="7" rx="1.5" /></Svg>
)
export const OverviewIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
  </Svg>
)
export const BlogIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 4h11l3 3v13H5z" />
    <path d="M8 10h8M8 14h8M8 7h4" />
  </Svg>
)
export const FamilyIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="2.5" />
    <circle cx="16" cy="8" r="2.5" />
    <path d="M3.5 19a4.5 4.5 0 0 1 9 0M11.5 19a4.5 4.5 0 0 1 9 0" />
  </Svg>
)
export const DayIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
    <circle cx="12" cy="15" r="1.4" fill="currentColor" stroke="none" />
  </Svg>
)
export const PeriodsIcon = (p: IconProps) => <Svg {...p}><path d="M4 6h16M4 12h16M4 18h10" /></Svg>
export const TemplatesIcon = Copy
export const EnergyIcon = (p: IconProps) => (
  <Svg {...p}><path d="M13.5 3 5.5 13.5H11L10.5 21l8-10.5H13z" /></Svg>
)
export const TrainingIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 8v8M17 8v8M4 10v4M20 10v4M7 12h10" />
  </Svg>
)
export const StatsIcon = (p: IconProps) => <Svg {...p}><path d="M5 20v-8M12 20V5M19 20v-5" /></Svg>
export const ModeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 20s-7-4.4-7-9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 15.6 12 20 12 20z" />
  </Svg>
)
export const SettingsIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </Svg>
)
