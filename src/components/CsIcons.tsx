import { memo } from 'react'

export interface CsIconProps {
  className?: string
  size?: number
}

function smoothSvg(width: number, height: number, viewBox: string, className: string) {
  return {
    width,
    height,
    viewBox,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: `shrink-0 ${className}`.trim(),
    'aria-hidden': true as const,
  }
}

/* -------------------------------------------------------------------------- */
/* CS 1.6 Weapon & Gear Silhouettes (natural horizontal / vertical ratios)    */
/* -------------------------------------------------------------------------- */

/** Sleek horizontal CS 1.6 AK-47 silhouette */
export const Ak47Icon = memo(function Ak47Icon({ className = '', size = 14 }: CsIconProps) {
  const h = size
  const w = Math.round(size * 2.55)
  return (
    <svg width={w} height={h} viewBox="0 0 64 24" fill="currentColor" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path d="M2.5 11.2c0-.7.5-1.2 1.2-1.2h9.8l3.1-2.2h10.2l1.8-1.6c.3-.2.6-.3 1-.3h6.4c.5 0 .9.4.9.9v1h14.6l1.2-1.4c.3-.3.8-.3 1.1 0l.6.7c.2.2.3.5.3.7v.7h5.8c.6 0 1 .4 1 1s-.4 1-1 1H42.3l-1.9 2.1h-5.6l-1.2 3.8 2.8 4.4c.3.5 0 1.2-.6 1.2h-2.1c-.4 0-.8-.2-1-.6l-3-4.6-2.3.5-1.5 3.9c-.2.5-.7.8-1.2.8h-1.6c-.6 0-1.1-.6-.9-1.2l1.3-4.1h-6.6l-3.7 4.7c-.3.4-.7.6-1.2.6H7.2c-.8 0-1.3-.8-.9-1.5l3-5.2H3.7c-.7 0-1.2-.5-1.2-1.2v-2.1Z" />
      <path d="M32.4 12.2l1.5 4.9c1.2-.7 2.2-2.2 2.5-4.1l-4-.8Z" fill="currentColor" fillOpacity="0.45" />
    </svg>
  )
})

/** Sleek horizontal CS 1.6 AWP sniper silhouette */
export const AwpIcon = memo(function AwpIcon({ className = '', size = 14 }: CsIconProps) {
  const h = size
  const w = Math.round(size * 2.8)
  return (
    <svg width={w} height={h} viewBox="0 0 72 24" fill="currentColor" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path d="M18.5 5.4c0-.6.5-1.1 1.1-1.1h14.2c.6 0 1.1.5 1.1 1.1v.9c0 .6-.5 1.1-1.1 1.1H28v1.5h18.4c.4 0 .8.3.9.7H69c.7 0 1.2.5 1.2 1.2s-.5 1.2-1.2 1.2H47.2c-.1.5-.5.8-1 .8H36.6l-1 4.1c-.2.6-.7 1-1.3 1h-2.1c-.6 0-1-.6-.8-1.2l.9-3.9h-6.8l-2.6 4.4c-.3.4-.7.7-1.2.7h-4.9c-.7 0-1.2-.6-1-1.3l1.4-4.7H3.5c-.8 0-1.4-.6-1.4-1.4v-.8c0-.8.6-1.4 1.4-1.4h14.8l3.1-1.7h3.2V7.4h-5c-.6 0-1.1-.5-1.1-1.1v-.9Z" />
      <rect x="29.5" y="13" width="5.2" height="3.2" rx="1" fill="currentColor" fillOpacity="0.4" />
    </svg>
  )
})

/** Sleek horizontal CS 1.6 M4A1 silhouette */
export const M4a1Icon = memo(function M4a1Icon({ className = '', size = 14 }: CsIconProps) {
  const h = size
  const w = Math.round(size * 2.55)
  return (
    <svg width={w} height={h} viewBox="0 0 64 24" fill="currentColor" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path d="M19.8 6.4c0-.6.5-1.1 1.1-1.1h11.6c.6 0 1.1.5 1.1 1.1v1.4H41l1.2-1.3c.3-.3.8-.3 1.1 0l.7.8h17.4c.6 0 1.1.5 1.1 1.1s-.5 1.1-1.1 1.1H40.3c-.3.5-.8.8-1.4.8h-5.6l1.3 6.2c.1.6-.4 1.2-1 1.2h-2c-.5 0-.9-.3-1-.8l-1.5-5.7h-5.7l-1.4 4.8c-.1.5-.6.8-1.1.8h-1.8c-.6 0-1-.6-.8-1.2l1-4.4h-5.8l-2 3.8c-.2.4-.6.6-1 .6H4.8c-.8 0-1.3-.8-1-1.5l1.9-3.9H3.2c-.6 0-1.1-.5-1.1-1.1v-1.2c0-.6.5-1.1 1.1-1.1h10.8l2.5-1.2h3.3V6.4Z" />
    </svg>
  )
})

/** Sleek horizontal CS 1.6 Combat Knife silhouette */
export const KnifeIcon = memo(function KnifeIcon({ className = '', size = 14 }: CsIconProps) {
  const h = size
  const w = Math.round(size * 2.4)
  return (
    <svg width={w} height={h} viewBox="0 0 56 22" fill="currentColor" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path d="M3.2 10.4c0-1.3 1-2.3 2.3-2.3h12.2V6.3c0-.8.6-1.4 1.4-1.4h1.6c.8 0 1.4.6 1.4 1.4v1.8h18.2c5.4 0 9.6 1.4 12.6 3.5.6.4.5 1.3-.1 1.7-3.6 2-8.8 2.8-14.6 2.8H22.1v1.2c0 .8-.6 1.4-1.4 1.4h-1.6c-.8 0-1.4-.6-1.4-1.4v-2.2H5.5c-1.3 0-2.3-1-2.3-2.3v-2.4Z" />
      <path d="M24 9.6h16.5c3.4 0 6.3.6 8.4 1.6-2.4.7-5.5 1-9.2 1H24V9.6Z" fill="currentColor" fillOpacity="0.35" />
    </svg>
  )
})

/** Sleek CS 1.6 Desert Eagle silhouette */
export const DeagleIcon = memo(function DeagleIcon({ className = '', size = 14 }: CsIconProps) {
  const h = size
  const w = Math.round(size * 1.65)
  return (
    <svg width={w} height={h} viewBox="0 0 38 24" fill="currentColor" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path d="M4.5 5.2c0-.8.6-1.4 1.4-1.4h25.4c.5 0 .9.2 1.2.6l2.1 2.4c.3.3.4.7.4 1.1v2.2c0 .8-.6 1.4-1.4 1.4H18.4l-1.5 3.1c-.3.6-.8.9-1.4.9h-3l-2.1 6.1c-.2.6-.8 1-1.4 1H5.8c-.9 0-1.6-.9-1.3-1.7l2.5-8.4H5.9c-.8 0-1.4-.6-1.4-1.4V5.2Z" />
      <path d="M13.2 11.4h3.6l-.8 2h-3.4l.6-2Z" fill="currentColor" fillOpacity="0.3" />
    </svg>
  )
})

/** Sleek CS 1.6 USP Tactical silhouette (with silencer) */
export const UspIcon = memo(function UspIcon({ className = '', size = 14 }: CsIconProps) {
  const h = size
  const w = Math.round(size * 2.1)
  return (
    <svg width={w} height={h} viewBox="0 0 50 24" fill="currentColor" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path d="M3.5 5.6c0-.8.6-1.4 1.4-1.4h19.6c.6 0 1.1.4 1.3.9h19.4c.7 0 1.3.6 1.3 1.3v2c0 .7-.6 1.3-1.3 1.3H25.8c-.2.6-.7 1-1.3 1h-7.8l-1.3 2.8c-.2.5-.7.8-1.3.8h-2.5l-1.9 6.2c-.2.6-.8 1-1.4 1H5.2c-.9 0-1.5-.9-1.2-1.7l2.2-8.2H4.9c-.8 0-1.4-.6-1.4-1.4V5.6Z" />
      <path d="M11.6 10.8h3.2l-.7 1.8h-3l.5-1.8Z" fill="currentColor" fillOpacity="0.3" />
    </svg>
  )
})

/** Sleek CS 1.6 C4 Bomb silhouette */
export const C4Icon = memo(function C4Icon({ className = '', size = 14 }: CsIconProps) {
  const h = size
  const w = Math.round(size * 1.15)
  return (
    <svg width={w} height={h} viewBox="0 0 26 24" fill="currentColor" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path d="M4.5 4.2C4.5 3 5.5 2 6.7 2h12.6c1.2 0 2.2 1 2.2 2.2v15.6c0 1.2-1 2.2-2.2 2.2H6.7c-1.2 0-2.2-1-2.2-2.2V4.2Z" />
      <rect x="7.5" y="4.5" width="11" height="4.2" rx="0.8" fill="currentColor" fillOpacity="0.25" />
      <rect x="8.5" y="10.8" width="9" height="7.5" rx="1" fill="currentColor" fillOpacity="0.28" />
      <path d="M9.5 1.5h7v1.2h-7z" />
    </svg>
  )
})

/** Sleek vertical CS 1.6 HE Grenade silhouette */
export const GrenadeIcon = memo(function GrenadeIcon({ className = '', size = 15 }: CsIconProps) {
  const h = size
  const w = Math.round(size * 0.85)
  return (
    <svg width={w} height={h} viewBox="0 0 22 26" fill="currentColor" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path d="M8 2.4c0-.7.6-1.2 1.2-1.2h3.6c.7 0 1.2.5 1.2 1.2v1.8h2c.4 0 .8.2 1 .6l1.7 3.1c.3.6.1 1.3-.5 1.6l-.8.4c-.5.3-1.2.1-1.5-.4l-1-1.9H14v1.6c3.2 1.4 5.2 4.6 5.2 8.2 0 4.8-3.6 7.8-8.2 7.8s-8.2-3-8.2-7.8c0-3.6 2-6.8 5.2-8.2V2.4Z" />
      <ellipse cx="9.2" cy="15.2" rx="1.6" ry="3.2" fill="currentColor" fillOpacity="0.28" />
    </svg>
  )
})

/* -------------------------------------------------------------------------- */
/* Primary UI Icons (smooth rounded vector craft + glass sheen)               */
/* -------------------------------------------------------------------------- */

/** CS 1.6 tactical sniper crosshair emblem */
export const CrosshairIcon = memo(function CrosshairIcon({ className = '', size = 16 }: CsIconProps) {
  return (
    <svg {...smoothSvg(size, size, '0 0 24 24', className)}>
      <circle cx="12" cy="12" r="7.2" fill="currentColor" fillOpacity="0.12" />
      <circle cx="12" cy="12" r="4.2" strokeOpacity="0.35" strokeWidth="1" />
      <path d="M12 2.4v4.2M12 17.4v4.2M2.4 12h4.2M17.4 12h4.2" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  )
})

/** Smooth sniper optic search icon */
export const SearchScopeIcon = memo(function SearchScopeIcon({ className = '', size = 16 }: CsIconProps) {
  return (
    <svg {...smoothSvg(size, size, '0 0 24 24', className)}>
      <circle cx="10.8" cy="10.8" r="6.8" fill="currentColor" fillOpacity="0.1" strokeWidth="1.8" />
      <path d="M10.8 7.5v6.6M7.5 10.8h6.6" strokeOpacity="0.45" strokeWidth="1.2" />
      <path d="M16 16l4.6 4.6" strokeWidth="2.1" />
    </svg>
  )
})

/** Glossy rounded 5-point CS star badge */
export const StarBadgeIcon = memo(function StarBadgeIcon({
  className = '',
  size = 15,
  filled = false,
}: CsIconProps & { filled?: boolean }) {
  return (
    <svg {...smoothSvg(size, size, '0 0 24 24', className)}>
      <path
        d="M12 3.4l2.45 5.15 5.65.72c.78.1 1.1 1.06.52 1.6l-4.14 3.92 1.05 5.6c.15.77-.67 1.36-1.36.98L12 18.62l-4.97 2.75c-.69.38-1.51-.21-1.36-.98l1.05-5.6-4.14-3.92c-.58-.54-.26-1.5.52-1.6l5.65-.72L12 3.4Z"
        fill="currentColor"
        fillOpacity={filled ? 0.94 : 0.14}
        strokeWidth="1.5"
      />
    </svg>
  )
})

/** Silky rounded tactical die (random server) */
export const DiceIcon = memo(function DiceIcon({ className = '', size = 15 }: CsIconProps) {
  return (
    <svg {...smoothSvg(size, size, '0 0 24 24', className)}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" fill="currentColor" fillOpacity="0.14" strokeWidth="1.6" />
      <circle cx="8.6" cy="8.6" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="8.6" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="8.6" cy="15.4" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="15.4" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  )
})

/** Smooth machined scope-turret gear icon */
export const GearHudIcon = memo(function GearHudIcon({ className = '', size = 15 }: CsIconProps) {
  return (
    <svg {...smoothSvg(size, size, '0 0 24 24', className)}>
      <circle cx="12" cy="12" r="3.4" fill="currentColor" fillOpacity="0.2" strokeWidth="1.6" />
      <path
        d="M19.4 14.2a1.7 1.7 0 0 0 .34 1.88l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V20.3a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 18.65a1.7 1.7 0 0 0-1.88.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.88 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.65 8a1.7 1.7 0 0 0-.34-1.88l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.88.34H9.1A1.7 1.7 0 0 0 10.1 2.07V2a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.88V8.1a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1.07Z"
        fill="currentColor"
        fillOpacity="0.08"
        strokeWidth="1.45"
      />
    </svg>
  )
})

/** Smooth rounded download VDF icon */
export const DownloadVdfIcon = memo(function DownloadVdfIcon({ className = '', size = 14 }: CsIconProps) {
  const w = Math.round(size * 1.15)
  return (
    <svg {...smoothSvg(w, size, '0 0 24 20', className)}>
      <path d="M12 2.5v9.5M8.2 8.8L12 12.6l3.8-3.8" strokeWidth="1.9" />
      <path d="M4.2 13.5v1.6a2.8 2.8 0 0 0 2.8 2.8h10a2.8 2.8 0 0 0 2.8-2.8v-1.6" strokeWidth="1.8" />
    </svg>
  )
})

/** Smooth rounded clipboard copy icon */
export const CopyClipIcon = memo(function CopyClipIcon({ className = '', size = 14 }: CsIconProps) {
  return (
    <svg {...smoothSvg(size, size, '0 0 24 24', className)}>
      <rect x="8.5" y="7.5" width="11.5" height="13" rx="2.8" fill="currentColor" fillOpacity="0.14" strokeWidth="1.6" />
      <path d="M15.5 7.5V6a2.6 2.6 0 0 0-2.6-2.6H6.6A2.6 2.6 0 0 0 4 6v9.8a2.6 2.6 0 0 0 2.6 2.6h1.9" strokeOpacity="0.65" strokeWidth="1.6" />
    </svg>
  )
})

/** Smooth chain share link icon */
export const ShareLinkIcon = memo(function ShareLinkIcon({ className = '', size = 14 }: CsIconProps) {
  const w = Math.round(size * 1.15)
  return (
    <svg {...smoothSvg(w, size, '0 0 24 20', className)}>
      <path d="M9.6 10h4.8" strokeWidth="1.8" />
      <path d="M9 14H6.8a4 4 0 0 1 0-8H9" strokeWidth="1.8" />
      <path d="M15 6h2.2a4 4 0 0 1 0 8H15" strokeWidth="1.8" />
    </svg>
  )
})

/** Smooth rounded embed/widget code icon */
export const TagWidgetIcon = memo(function TagWidgetIcon({ className = '', size = 14 }: CsIconProps) {
  const w = Math.round(size * 1.15)
  return (
    <svg {...smoothSvg(w, size, '0 0 24 20', className)}>
      <path d="M8.5 5.5L3.8 10l4.7 4.5M15.5 5.5L20.2 10l-4.7 4.5M13.5 3.8l-3 12.4" strokeWidth="1.8" />
    </svg>
  )
})

/**
 * Silky-smooth liquid-glass CT/AI Bot visor silhouette.
 * Zero square corners — fluid oval helmet dome, curved panoramic visor band, and glossy sheen.
 */
export const BotSkullIcon = memo(function BotSkullIcon({ className = '', size = 15 }: CsIconProps) {
  const w = Math.round(size * 1.12)
  return (
    <svg width={w} height={size} viewBox="0 0 26 22" fill="none" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      {/* Soft ear-cup curves */}
      <path
        d="M4.2 10.6c-1.1 0-1.9.9-1.9 2v1.2c0 1.1.8 2 1.9 2h.6v-5.2h-.6ZM21.8 10.6c1.1 0 1.9.9 1.9 2v1.2c0 1.1-.8 2-1.9 2h-.6v-5.2h.6Z"
        fill="currentColor"
        fillOpacity="0.65"
      />
      {/* Smooth rounded dome helmet */}
      <path
        d="M13 2.2c-4.9 0-8.6 3.5-8.6 8.3v2.3c0 3.9 3.6 7 8.6 7s8.6-3.1 8.6-7v-2.3c0-4.8-3.7-8.3-8.6-8.3Z"
        fill="currentColor"
        fillOpacity="0.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Curved glossy panoramic visor */}
      <path
        d="M6.4 10.9c0-1.4 1.1-2.5 2.5-2.5h8.2c1.4 0 2.5 1.1 2.5 2.5v1.6c0 1.7-1.4 3.1-3.1 3.1H9.5c-1.7 0-3.1-1.4-3.1-3.1v-1.6Z"
        fill="currentColor"
        fillOpacity="0.88"
      />
      {/* Silky glass sheen stroke across visor */}
      <path
        d="M8.8 10.4c1.2-.7 3.2-.9 5.3-.7"
        stroke="#0f1115"
        strokeOpacity="0.55"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Top glossy reflection arc on dome */}
      <path
        d="M9.4 5.2c1.1-.6 2.3-.9 3.6-.9 1.3 0 2.5.3 3.6.9"
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  )
})

/** Smooth vertical glossy Kevlar crest shield */
export const ShieldCheckIcon = memo(function ShieldCheckIcon({ className = '', size = 15 }: CsIconProps) {
  const w = Math.round(size * 0.9)
  return (
    <svg width={w} height={size} viewBox="0 0 20 22" fill="none" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path
        d="M10 1.8c2.6 1.5 5.4 2.3 7.6 2.6v6.5c0 4.6-3 7.9-7.6 9.5-4.6-1.6-7.6-4.9-7.6-9.5V4.4C4.6 4.1 7.4 3.3 10 1.8Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.8 11.2l2.2 2.2 4.3-4.6"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
})

/** Wide smooth tactical pulse / trend chart icon */
export const TrendChartIcon = memo(function TrendChartIcon({ className = '', size = 14 }: CsIconProps) {
  const w = Math.round(size * 1.35)
  return (
    <svg {...smoothSvg(w, size, '0 0 26 18', className)}>
      <path
        d="M2.2 13.5l5.4-5.2 4.2 3.3 5.2-5.4 4.8-2.8"
        strokeWidth="1.9"
      />
      <path
        d="M18.2 3.4h3.6v3.6"
        strokeWidth="1.9"
      />
      <path
        d="M2.2 13.5l5.4-5.2 4.2 3.3 5.2-5.4 4.8-2.8V16H2.2v-2.5Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="none"
      />
    </svg>
  )
})

/** Smooth circular CS round timer dial */
export const ClockHudIcon = memo(function ClockHudIcon({ className = '', size = 14 }: CsIconProps) {
  return (
    <svg {...smoothSvg(size, size, '0 0 24 24', className)}>
      <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity="0.12" strokeWidth="1.6" />
      <path d="M12 7.2v5l3.4 2.1" strokeWidth="1.8" />
    </svg>
  )
})

/** Silky crescent moon icon */
export const MoonIcon = memo(function MoonIcon({ className = '', size = 14 }: CsIconProps) {
  return (
    <svg {...smoothSvg(size, size, '0 0 24 24', className)}>
      <path
        d="M18.8 14.3A7.2 7.2 0 0 1 9.7 5.2a7.4 7.4 0 1 0 9.1 9.1Z"
        fill="currentColor"
        fillOpacity="0.22"
        strokeWidth="1.6"
      />
    </svg>
  )
})

/** Smooth rounded warning triangle */
export const WarningTriIcon = memo(function WarningTriIcon({ className = '', size = 14 }: CsIconProps) {
  return (
    <svg {...smoothSvg(size, size, '0 0 24 24', className)}>
      <path
        d="M10.4 4.4c.7-1.2 2.5-1.2 3.2 0l7.3 12.6c.7 1.2-.2 2.8-1.6 2.8H4.7c-1.4 0-2.3-1.6-1.6-2.8l7.3-12.6Z"
        fill="currentColor"
        fillOpacity="0.16"
        strokeWidth="1.5"
      />
      <path d="M12 9.2v4.3" strokeWidth="1.9" />
      <circle cx="12" cy="16.4" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
})

/** Smooth vertical championship cup icon */
export const TrophyHudIcon = memo(function TrophyHudIcon({ className = '', size = 15 }: CsIconProps) {
  const w = Math.round(size * 0.95)
  return (
    <svg {...smoothSvg(w, size, '0 0 22 22', className)}>
      <path
        d="M6.5 3.2h9v4.8a4.5 4.5 0 0 1-9 0V3.2Z"
        fill="currentColor"
        fillOpacity="0.2"
        strokeWidth="1.6"
      />
      <path d="M6.5 5H4.2a2.2 2.2 0 0 0 0 4.4h2.5M15.5 5h2.3a2.2 2.2 0 0 1 0 4.4h-2.5" strokeWidth="1.5" />
      <path d="M11 12.5v4.3M7.5 18.8h7M9.2 16.8h3.6" strokeWidth="1.6" />
    </svg>
  )
})

/** Smooth rounded dossier / server note icon */
export const NoteHudIcon = memo(function NoteHudIcon({ className = '', size = 14 }: CsIconProps) {
  return (
    <svg {...smoothSvg(size, size, '0 0 24 24', className)}>
      <rect x="4.5" y="3" width="15" height="18" rx="3.2" fill="currentColor" fillOpacity="0.12" strokeWidth="1.6" />
      <path d="M8.5 8.5h7M8.5 12.2h7M8.5 16h4.5" strokeOpacity="0.8" strokeWidth="1.6" />
    </svg>
  )
})

/** Servers dock tab — uses recognizable horizontal CS 1.6 AK-47 silhouette */
export const ServerStackIcon = memo(function ServerStackIcon({ className = '', size = 13 }: CsIconProps) {
  return <Ak47Icon size={size} className={className} />
})

/** Smooth squad / friends visor silhouettes */
export const SquadIcon = memo(function SquadIcon({ className = '', size = 14 }: CsIconProps) {
  const w = Math.round(size * 1.2)
  return (
    <svg {...smoothSvg(w, size, '0 0 26 20', className)}>
      <circle cx="9.8" cy="6.6" r="3.2" fill="currentColor" fillOpacity="0.2" strokeWidth="1.6" />
      <path d="M3.6 17.4c0-2.9 2.6-5.1 6.2-5.1s6.2 2.2 6.2 5.1" fill="currentColor" fillOpacity="0.12" strokeWidth="1.6" />
      <circle cx="18.2" cy="7.6" r="2.4" fill="currentColor" fillOpacity="0.12" strokeOpacity="0.72" strokeWidth="1.4" />
      <path d="M16.4 12.8c2.9 0 5.4 1.8 5.4 4.4" strokeOpacity="0.72" strokeWidth="1.4" />
    </svg>
  )
})

/** Smooth field manual / guide book icon */
export const ManualBookIcon = memo(function ManualBookIcon({ className = '', size = 14 }: CsIconProps) {
  const w = Math.round(size * 1.15)
  return (
    <svg {...smoothSvg(w, size, '0 0 24 20', className)}>
      <path
        d="M3.2 4.8A2 2 0 0 1 5.2 2.8h4.2A2.6 2.6 0 0 1 12 5.4v11.8a2.2 2.2 0 0 0-2.2-1.8H5.2a2 2 0 0 1-2-2V4.8Z"
        fill="currentColor"
        fillOpacity="0.14"
        strokeWidth="1.6"
      />
      <path
        d="M20.8 4.8a2 2 0 0 0-2-2h-4.2A2.6 2.6 0 0 0 12 5.4v11.8a2.2 2.2 0 0 1 2.2-1.8h4.6a2 2 0 0 0 2-2V4.8Z"
        fill="currentColor"
        fillOpacity="0.08"
        strokeWidth="1.6"
      />
    </svg>
  )
})

/** Smooth connect play triangle */
export const PlayArrowIcon = memo(function PlayArrowIcon({ className = '', size = 14 }: CsIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path d="M5.5 4.2c0-1.1 1.2-1.8 2.2-1.2l9.2 5.8c.9.6.9 1.9 0 2.5L7.7 17c-1 .6-2.2-.1-2.2-1.2V4.2Z" />
    </svg>
  )
})

/** Sleek glossy lightning bolt for Boost status */
export const BoostBoltIcon = memo(function BoostBoltIcon({ className = '', size = 13 }: CsIconProps) {
  const w = Math.round(size * 0.9)
  return (
    <svg width={w} height={size} viewBox="0 0 18 22" fill="none" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path
        d="M10.4 1.6L3.2 11.4c-.4.5 0 1.3.6 1.3h4.5l-.9 7.1c-.1.8.9 1.2 1.4.6l6.8-9.8c.4-.5 0-1.3-.6-1.3h-4.4l1-7.1c.1-.8-.9-1.2-1.2-.6Z"
        fill="currentColor"
        fillOpacity="0.92"
      />
    </svg>
  )
})

/** Smooth glossy tactical crown for VIP status */
export const VipCrownIcon = memo(function VipCrownIcon({ className = '', size = 13 }: CsIconProps) {
  const w = Math.round(size * 1.2)
  return (
    <svg width={w} height={size} viewBox="0 0 24 18" fill="none" className={`shrink-0 ${className}`.trim()} aria-hidden="true">
      <path
        d="M3.2 14.2L2.2 6.2c-.1-.8.8-1.3 1.4-.8l4.1 3.2L11.2 3c.4-.7 1.2-.7 1.6 0l3.5 5.6 4.1-3.2c.6-.5 1.5 0 1.4.8l-1 8a2 2 0 0 1-2 1.8H5.2a2 2 0 0 1-2-1.8Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
})
