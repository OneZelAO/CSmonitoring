import { memo } from 'react'

interface WeaponSvgProps {
  className?: string
}

/** Recognizable CS 1.6 AK-47 silhouette */
function Ak47Svg({ className = '' }: WeaponSvgProps) {
  return (
    <svg viewBox="0 0 120 42" fill="currentColor" className={className} aria-hidden="true">
      <path d="M4 18h18l6-4h18l3-3h16v3h30l4 2v3H79l-3 3H65l-3 8 6 9h-6l-7-10-4 1-3 8h-5l3-9H31l-7 9H13l6-11H4v-9zm55 4l3 10c2.5-1.5 4.5-4.5 5-8l-8-2z" />
    </svg>
  )
}

/** Recognizable CS 1.6 AWP sniper silhouette */
function AwpSvg({ className = '' }: WeaponSvgProps) {
  return (
    <svg viewBox="0 0 140 40" fill="currentColor" className={className} aria-hidden="true">
      <path d="M36 9h28v4H36V9zm10 4h4v3h-4v-3zm-42 5h30l6-3h48v2h48v3H88v3H68l-2 7h-7l2-7H47l-5 8H30l3-9H4v-4zm52 5h10v7H56v-7z" />
    </svg>
  )
}

/** Recognizable CS 1.6 M4A1 silhouette */
function M4a1Svg({ className = '' }: WeaponSvgProps) {
  return (
    <svg viewBox="0 0 124 42" fill="currentColor" className={className} aria-hidden="true">
      <path d="M38 11h24v4H38v-4zm-34 5h22l5-2h44v2h45v3H75v2H64l2 12h-6l-3-11H45l-3 9h-5l2-9H26l-4 7H8l4-8H4v-5z" />
    </svg>
  )
}

/** Recognizable CS 1.6 Combat Knife silhouette */
function KnifeSvg({ className = '' }: WeaponSvgProps) {
  return (
    <svg viewBox="0 0 96 36" fill="currentColor" className={className} aria-hidden="true">
      <path d="M6 16h24v-4h5v12h-5v-4H6v-4zm29-2h46c6 0 10 2 11 4-5 3-13 4-24 4H35v-8z" />
    </svg>
  )
}

/** Recognizable CS 1.6 Desert Eagle silhouette */
function DeagleSvg({ className = '' }: WeaponSvgProps) {
  return (
    <svg viewBox="0 0 72 48" fill="currentColor" className={className} aria-hidden="true">
      <path d="M8 10h54l4 4v7H34l-3 6h-8l-4 15H8l5-18H8V10zm18 11v5h6l2-5h-8z" />
    </svg>
  )
}

/** Recognizable CS 1.6 HE Grenade silhouette */
function GrenadeSvg({ className = '' }: WeaponSvgProps) {
  return (
    <svg viewBox="0 0 48 56" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19 4h10v6h5l3 6-4 2-2-4h-3v4c7 3 11 10 11 18 0 10-7 16-15 16S9 46 9 36c0-8 4-15 11-18v-4h-1V4z" />
    </svg>
  )
}

/**
 * Static CS 1.6 weapon silhouettes positioned behind the hero search area.
 * Zero requestAnimationFrame loops and zero CSS drop-shadow filters for smooth 60fps UI.
 */
export const CardWeaponGlow = memo(function CardWeaponGlow() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-x-4 -inset-y-6 z-0 overflow-visible select-none opacity-80"
    >
      <span className="absolute top-[8%] left-[4%] -rotate-6">
        <Ak47Svg className="h-11 w-auto text-white/[0.08] sm:h-14" />
      </span>
      <span className="absolute bottom-[6%] left-[12%] rotate-3">
        <AwpSvg className="h-11 w-auto text-[#3fb950]/[0.09] sm:h-14" />
      </span>
      <span className="absolute top-[4%] left-[42%] rotate-6">
        <M4a1Svg className="h-11 w-auto text-white/[0.07] sm:h-14" />
      </span>
      <span className="absolute bottom-[8%] left-[48%] -rotate-12">
        <KnifeSvg className="h-9 w-auto text-[#d29922]/[0.09] sm:h-11" />
      </span>
      <span className="absolute top-[18%] right-[6%] rotate-12">
        <DeagleSvg className="h-10 w-auto text-[#f85149]/[0.09] sm:h-13" />
      </span>
      <span className="absolute right-[12%] bottom-[8%] -rotate-6">
        <GrenadeSvg className="h-10 w-auto text-[#3fb950]/[0.08] sm:h-12" />
      </span>
    </div>
  )
})

/**
 * Ambient static CS 1.6 weapon silhouettes behind the UI.
 */
export const WeaponBackdrop = memo(function WeaponBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <Ak47Svg className="absolute top-[14%] left-[5%] w-44 -rotate-12 text-white/[0.04] sm:w-60" />
      <AwpSvg className="absolute bottom-[16%] left-[4%] w-52 rotate-6 text-[#3fb950]/[0.05] sm:w-72" />
      <M4a1Svg className="absolute top-[10%] left-[44%] w-44 rotate-6 text-white/[0.04] sm:w-56" />
      <KnifeSvg className="absolute bottom-[14%] left-[42%] w-36 -rotate-15 text-[#d29922]/[0.05] sm:w-44" />
      <DeagleSvg className="absolute top-[42%] right-[5%] w-28 rotate-12 text-[#f85149]/[0.05] sm:w-36" />
      <GrenadeSvg className="absolute right-[10%] bottom-[16%] w-20 -rotate-12 text-[#3fb950]/[0.05] sm:w-28" />
    </div>
  )
})
