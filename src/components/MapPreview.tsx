import { memo } from 'react'

interface MapTheme {
  label: string
  bg: string
  accent: string
}

function getMapTheme(mapName: string): MapTheme {
  const m = (mapName || '').toLowerCase()
  if (m.includes('dust2') || m.includes('dust')) {
    return { label: 'Bombsite A / B', bg: 'from-amber-950/75 via-stone-900/90 to-zinc-950', accent: 'rgba(245, 196, 118, 0.42)' }
  }
  if (m.includes('inferno')) {
    return { label: 'Banana / Mid', bg: 'from-orange-950/70 via-stone-900/90 to-zinc-950', accent: 'rgba(251, 146, 60, 0.38)' }
  }
  if (m.includes('nuke')) {
    return { label: 'Reactor A / B', bg: 'from-sky-950/75 via-slate-900/90 to-zinc-950', accent: 'rgba(125, 211, 252, 0.38)' }
  }
  if (m.includes('mirage')) {
    return { label: 'Palace / Mid', bg: 'from-yellow-950/70 via-neutral-900/90 to-zinc-950', accent: 'rgba(250, 204, 21, 0.34)' }
  }
  if (m.includes('train')) {
    return { label: 'Yard / Trains', bg: 'from-slate-800/80 via-zinc-900/90 to-zinc-950', accent: 'rgba(148, 163, 184, 0.42)' }
  }
  if (m.includes('awp') || m.includes('india')) {
    return { label: 'Sniper Arena', bg: 'from-cyan-950/70 via-zinc-900/90 to-zinc-950', accent: 'rgba(165, 243, 252, 0.38)' }
  }
  if (m.startsWith('zm_') || m.startsWith('ze_')) {
    return { label: m.startsWith('ze_') ? 'Zombie Escape' : 'Zombie Mod', bg: 'from-emerald-950/65 via-zinc-900/90 to-zinc-950', accent: 'rgba(110, 231, 183, 0.34)' }
  }
  if (m.startsWith('fy_') || m.includes('2000') || m.includes('pool_day')) {
    return { label: 'Fast Action', bg: 'from-indigo-950/70 via-zinc-900/90 to-zinc-950', accent: 'rgba(165, 180, 252, 0.36)' }
  }
  if (m.startsWith('cs_')) {
    return { label: 'Hostage Rescue', bg: 'from-stone-800/80 via-zinc-900/90 to-zinc-950', accent: 'rgba(214, 211, 209, 0.36)' }
  }
  if (m.startsWith('deathrun_') || m.startsWith('surf_') || m.startsWith('bhop_')) {
    return { label: 'Movement / Skill', bg: 'from-violet-950/70 via-zinc-900/90 to-zinc-950', accent: 'rgba(196, 181, 253, 0.36)' }
  }
  return { label: 'Тактический радар', bg: 'from-zinc-800/75 via-zinc-900/90 to-zinc-950', accent: 'rgba(255, 255, 255, 0.3)' }
}

export const MapPreview = memo(function MapPreview({
  mapName,
  onClick,
}: {
  mapName: string
  onClick?: () => void
}) {
  const theme = getMapTheme(mapName)

  return (
    <button
      type="button"
      onClick={onClick}
      title={`Фильтр по карте: ${mapName}`}
      className={`group relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/25 bg-gradient-to-br sm:h-24 sm:w-24 ${theme.bg} shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_20px_rgba(0,0,0,0.45)] transition hover:border-white/50`}
    >
      <svg
        viewBox="0 0 96 96"
        className="h-full w-full opacity-85 transition-transform duration-300 group-hover:scale-105"
        aria-hidden="true"
      >
        <circle cx="48" cy="48" r="34" fill="none" stroke={theme.accent} strokeWidth="0.9" strokeDasharray="3 3" />
        <circle cx="48" cy="48" r="18" fill="none" stroke={theme.accent} strokeWidth="0.9" />
        <path d="M12 48 H84 M48 12 V84" stroke={theme.accent} strokeWidth="0.65" />
        {/* Tactical map blocks silhouette */}
        <rect x="24" y="24" width="16" height="12" rx="2" fill={theme.accent} />
        <rect x="54" y="21" width="14" height="18" rx="2" fill={theme.accent} />
        <rect x="30" y="54" width="20" height="11" rx="2" fill={theme.accent} />
        <rect x="56" y="56" width="13" height="14" rx="2" fill={theme.accent} />
        <circle cx="48" cy="48" r="3" fill="#ffffff" fillOpacity="0.85" />
      </svg>
    </button>
  )
})
