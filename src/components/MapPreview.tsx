import { memo } from 'react'

interface MapTheme {
  label: string
  bg: string
  accent: string
  pattern: 'dust' | 'urban' | 'tech' | 'awp' | 'zombie' | 'fun'
}

function getMapTheme(mapName: string): MapTheme {
  const m = (mapName || '').toLowerCase()
  if (m.includes('dust2') || m.includes('dust')) {
    return { label: 'Bombsite A / B', bg: 'from-amber-950/70 via-stone-900/90 to-zinc-950', accent: 'rgba(245, 196, 118, 0.35)', pattern: 'dust' }
  }
  if (m.includes('inferno')) {
    return { label: 'Banana / Mid', bg: 'from-orange-950/65 via-stone-900/90 to-zinc-950', accent: 'rgba(251, 146, 60, 0.32)', pattern: 'urban' }
  }
  if (m.includes('nuke')) {
    return { label: 'Reactor A / B', bg: 'from-sky-950/70 via-slate-900/90 to-zinc-950', accent: 'rgba(125, 211, 252, 0.32)', pattern: 'tech' }
  }
  if (m.includes('mirage')) {
    return { label: 'Palace / Mid', bg: 'from-yellow-950/65 via-neutral-900/90 to-zinc-950', accent: 'rgba(250, 204, 21, 0.28)', pattern: 'dust' }
  }
  if (m.includes('train')) {
    return { label: 'Yard / Trains', bg: 'from-slate-800/75 via-zinc-900/90 to-zinc-950', accent: 'rgba(148, 163, 184, 0.35)', pattern: 'tech' }
  }
  if (m.includes('awp') || m.includes('india')) {
    return { label: 'Sniper Arena', bg: 'from-cyan-950/65 via-zinc-900/90 to-zinc-950', accent: 'rgba(165, 243, 252, 0.32)', pattern: 'awp' }
  }
  if (m.startsWith('zm_') || m.startsWith('ze_')) {
    return { label: m.startsWith('ze_') ? 'Zombie Escape' : 'Zombie Mod', bg: 'from-emerald-950/60 via-zinc-900/90 to-zinc-950', accent: 'rgba(110, 231, 183, 0.28)', pattern: 'zombie' }
  }
  if (m.startsWith('fy_') || m.includes('2000') || m.includes('pool_day')) {
    return { label: 'Fast Action', bg: 'from-indigo-950/65 via-zinc-900/90 to-zinc-950', accent: 'rgba(165, 180, 252, 0.3)', pattern: 'fun' }
  }
  if (m.startsWith('cs_')) {
    return { label: 'Hostage Rescue', bg: 'from-stone-800/75 via-zinc-900/90 to-zinc-950', accent: 'rgba(214, 211, 209, 0.3)', pattern: 'urban' }
  }
  if (m.startsWith('deathrun_') || m.startsWith('surf_') || m.startsWith('bhop_')) {
    return { label: 'Movement / Skill', bg: 'from-violet-950/65 via-zinc-900/90 to-zinc-950', accent: 'rgba(196, 181, 253, 0.3)', pattern: 'fun' }
  }
  return { label: 'CS 1.6 Map', bg: 'from-zinc-800/70 via-zinc-900/90 to-zinc-950', accent: 'rgba(255, 255, 255, 0.25)', pattern: 'urban' }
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
      className={`group relative flex h-12 w-full items-center justify-between overflow-hidden rounded-xl border border-white/12 bg-gradient-to-r ${theme.bg} px-3 text-left transition hover:border-white/35`}
    >
      {/* Tactical radar grid motif */}
      <svg
        viewBox="0 0 120 48"
        className="pointer-events-none absolute right-0 top-0 h-full w-28 opacity-45"
        aria-hidden="true"
      >
        <circle cx="88" cy="24" r="18" fill="none" stroke={theme.accent} strokeWidth="1" strokeDasharray="3 3" />
        <circle cx="88" cy="24" r="9" fill="none" stroke={theme.accent} strokeWidth="1" />
        <path d="M58 24 H116 M88 4 V44" stroke={theme.accent} strokeWidth="0.7" />
        <rect x="66" y="13" width="12" height="8" rx="1.5" fill={theme.accent} />
        <rect x="93" y="27" width="14" height="9" rx="1.5" fill={theme.accent} />
      </svg>

      <div className="relative z-10 min-w-0">
        <div className="truncate font-mono text-xs font-bold text-white group-hover:underline">{mapName}</div>
        <div className="text-[10px] text-neutral-400">{theme.label}</div>
      </div>
    </button>
  )
})
