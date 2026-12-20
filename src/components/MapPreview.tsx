import { memo, useEffect, useState } from 'react'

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
  return { label: 'CS 1.6 Map', bg: 'from-zinc-800/75 via-zinc-900/90 to-zinc-950', accent: 'rgba(255, 255, 255, 0.3)' }
}

export const MapPreview = memo(function MapPreview({
  mapName,
  onClick,
}: {
  mapName: string
  onClick?: () => void
}) {
  const cleanMap = (mapName || '').trim().toLowerCase()
  const theme = getMapTheme(cleanMap)
  const [imgStage, setImgStage] = useState<0 | 1 | 2>(0)

  useEffect(() => {
    setImgStage(cleanMap && cleanMap !== 'unknown' ? 0 : 2)
  }, [cleanMap])

  const encoded = encodeURIComponent(cleanMap)
  const imgSrc =
    imgStage === 0
      ? `https://image.gametracker.com/images/maps/160x120/cs/${encoded}.jpg`
      : imgStage === 1
        ? `https://tsarvar.com/maps/cs1.6/${encoded}.jpg`
        : ''

  return (
    <button
      type="button"
      onClick={onClick}
      title={`Фильтр по карте: ${mapName}`}
      className={`group relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/25 bg-gradient-to-br sm:h-24 sm:w-24 ${theme.bg} shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_20px_rgba(0,0,0,0.45)] transition hover:border-white/50`}
    >
      {imgSrc ? (
        <>
          <img
            src={imgSrc}
            alt={mapName}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgStage((prev) => (prev === 0 ? 1 : 2))}
            className="h-full w-full object-cover grayscale-[30%] contrast-110 brightness-90 transition-transform duration-300 group-hover:scale-105 group-hover:grayscale-0"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-white/10"
          />
          <span className="pointer-events-none absolute inset-x-1 bottom-1 truncate rounded bg-black/55 px-1 py-0.5 text-center font-mono text-[9px] font-semibold text-white/90 backdrop-blur-sm">
            {mapName}
          </span>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-1 px-1.5 text-center">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/85 break-all line-clamp-2">
            {mapName || 'MAP'}
          </span>
          <span className="text-[9px] text-neutral-400">{theme.label}</span>
        </div>
      )}
    </button>
  )
})
