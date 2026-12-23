import { memo, useEffect, useRef } from 'react'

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
  const itemRefs = useRef<(HTMLSpanElement | null)[]>([])

  useEffect(() => {
    // Give each weapon random initial phases and incommensurable frequencies so paths never repeat or pause
    const configs = Array.from({ length: 6 }, () => ({
      px1: Math.random() * Math.PI * 2,
      px2: Math.random() * Math.PI * 2,
      py1: Math.random() * Math.PI * 2,
      py2: Math.random() * Math.PI * 2,
      pr: Math.random() * Math.PI * 2,
      fx1: 0.22 + Math.random() * 0.16,
      fx2: 0.13 + Math.random() * 0.11,
      fy1: 0.25 + Math.random() * 0.18,
      fy2: 0.14 + Math.random() * 0.12,
      fr: 0.18 + Math.random() * 0.15,
      ax: 24 + Math.random() * 20,
      ay: 16 + Math.random() * 14,
      ar: 9 + Math.random() * 8,
    }))

    let rafId = 0
    const start = performance.now()

    const tick = (now: number) => {
      const t = (now - start) / 1000
      for (let i = 0; i < configs.length; i += 1) {
        const el = itemRefs.current[i]
        if (!el) continue
        const c = configs[i]
        const x = Math.sin(t * c.fx1 + c.px1) * c.ax + Math.cos(t * c.fx2 + c.px2) * (c.ax * 0.45)
        const y = Math.sin(t * c.fy1 + c.py1) * c.ay + Math.cos(t * c.fy2 + c.py2) * (c.ay * 0.45)
        const rot = Math.sin(t * c.fr + c.pr) * c.ar
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-x-4 -inset-y-6 z-0 overflow-visible select-none"
    >
      <span
        ref={(el) => { itemRefs.current[0] = el }}
        className="absolute top-[8%] left-[4%] will-change-transform"
      >
        <Ak47Svg className="h-11 w-auto text-[#a855f7]/65 drop-shadow-[0_0_18px_rgba(168,85,247,0.75)] sm:h-14" />
      </span>
      <span
        ref={(el) => { itemRefs.current[1] = el }}
        className="absolute bottom-[6%] left-[12%] will-change-transform"
      >
        <AwpSvg className="h-11 w-auto text-[#3b82f6]/65 drop-shadow-[0_0_18px_rgba(59,130,246,0.75)] sm:h-14" />
      </span>
      <span
        ref={(el) => { itemRefs.current[2] = el }}
        className="absolute top-[4%] left-[42%] will-change-transform"
      >
        <M4a1Svg className="h-11 w-auto text-[#f97316]/60 drop-shadow-[0_0_18px_rgba(249,115,22,0.7)] sm:h-14" />
      </span>
      <span
        ref={(el) => { itemRefs.current[3] = el }}
        className="absolute bottom-[8%] left-[48%] will-change-transform"
      >
        <KnifeSvg className="h-9 w-auto text-[#22c55e]/65 drop-shadow-[0_0_16px_rgba(34,197,94,0.72)] sm:h-11" />
      </span>
      <span
        ref={(el) => { itemRefs.current[4] = el }}
        className="absolute top-[18%] right-[6%] will-change-transform"
      >
        <DeagleSvg className="h-10 w-auto text-[#ef4444]/65 drop-shadow-[0_0_18px_rgba(239,68,68,0.75)] sm:h-13" />
      </span>
      <span
        ref={(el) => { itemRefs.current[5] = el }}
        className="absolute right-[12%] bottom-[8%] will-change-transform"
      >
        <GrenadeSvg className="h-10 w-auto text-[#eab308]/65 drop-shadow-[0_0_18px_rgba(234,179,8,0.75)] sm:h-12" />
      </span>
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
