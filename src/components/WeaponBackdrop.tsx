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
 * 6-color CS 1.6 weapon objects placed directly behind the top-right GlassCard
 * (inspired by liquidglass.onemorethink.dev/docs/card) so they peek around the edges
 * and refract softly inside the frosted glass.
 */
export const CardWeaponGlow = memo(function CardWeaponGlow() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-1 z-0 flex flex-col justify-around overflow-hidden rounded-[26px] py-1.5 select-none"
    >
      {/* Top row: sliding slowly right */}
      <div className="weapon-marquee-right flex w-max items-center">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center gap-8 pr-8">
            <Ak47Svg className="h-7 w-auto text-[#a855f7] drop-shadow-[0_0_10px_rgba(168,85,247,0.8)]" />
            <AwpSvg className="h-7 w-auto text-[#3b82f6] drop-shadow-[0_0_10px_rgba(59,130,246,0.8)]" />
            <M4a1Svg className="h-7 w-auto text-[#f97316] drop-shadow-[0_0_10px_rgba(249,115,22,0.8)]" />
          </div>
        ))}
      </div>

      {/* Bottom row: sliding slowly left (opposite direction) */}
      <div className="weapon-marquee-left flex w-max items-center">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center gap-8 pr-8">
            <KnifeSvg className="h-6 w-auto text-[#22c55e] drop-shadow-[0_0_10px_rgba(34,197,94,0.8)]" />
            <DeagleSvg className="h-7 w-auto text-[#ef4444] drop-shadow-[0_0_10px_rgba(239,68,68,0.8)]" />
            <GrenadeSvg className="h-7 w-auto text-[#eab308] drop-shadow-[0_0_10px_rgba(234,179,8,0.8)]" />
          </div>
        ))}
      </div>
    </div>
  )
})

/**
 * Ambient 6-color CS 1.6 weapon silhouettes behind the main Liquid Glass UI.
 * Static, GPU-friendly layer so scrolling and animations stay smooth.
 */
export const WeaponBackdrop = memo(function WeaponBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <Ak47Svg className="absolute top-[14%] left-[5%] w-44 -rotate-12 text-[#a855f7]/22 blur-[1px] drop-shadow-[0_0_28px_rgba(168,85,247,0.4)] sm:w-60" />
      <AwpSvg className="absolute bottom-[16%] left-[4%] w-52 rotate-6 text-[#3b82f6]/22 blur-[1px] drop-shadow-[0_0_28px_rgba(59,130,246,0.4)] sm:w-72" />
      <M4a1Svg className="absolute top-[10%] left-[44%] w-44 rotate-6 text-[#f97316]/20 blur-[1px] drop-shadow-[0_0_26px_rgba(249,115,22,0.38)] sm:w-56" />
      <KnifeSvg className="absolute bottom-[14%] left-[42%] w-36 -rotate-15 text-[#22c55e]/22 blur-[1px] drop-shadow-[0_0_26px_rgba(34,197,94,0.4)] sm:w-44" />
      <DeagleSvg className="absolute top-[42%] right-[5%] w-28 rotate-12 text-[#ef4444]/24 blur-[1px] drop-shadow-[0_0_26px_rgba(239,68,68,0.42)] sm:w-36" />
      <GrenadeSvg className="absolute right-[10%] bottom-[16%] w-20 -rotate-12 text-[#eab308]/24 blur-[1px] drop-shadow-[0_0_26px_rgba(234,179,8,0.42)] sm:w-28" />
    </div>
  )
})
