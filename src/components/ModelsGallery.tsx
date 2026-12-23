import { useEffect, useMemo, useRef, useState } from 'react'

export type WeaponCategory = 'deagle' | 'm4a1' | 'usp' | 'ak47' | 'c4'

export interface WeaponModelItem {
  id: number
  title: string
  category: WeaponCategory
  images: string[]
  sourceUrl: string
  author: string
}

export const WEAPON_CATEGORIES: { key: WeaponCategory; label: string; file: string }[] = [
  { key: 'deagle', label: 'Deagle', file: './models_deagle.json' },
  { key: 'm4a1', label: 'Эмка (M4A1)', file: './models_m4a1.json' },
  { key: 'usp', label: 'USP', file: './models_usp.json' },
  { key: 'ak47', label: 'Калаш (AK-47)', file: './models_ak47.json' },
  { key: 'c4', label: 'Бомба (C4)', file: './models_c4.json' },
]

interface ModelsGalleryProps {
  selectedWeapon: WeaponCategory | null
  query: string
}

function ImageCarousel({
  images,
  alt,
  large = false,
}: {
  images: string[]
  alt: string
  large?: boolean
}) {
  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState<Record<number, boolean>>({})

  useEffect(() => {
    setIndex(0)
    setFailed({})
  }, [images])

  const total = images.length
  const currentUrl = images[index] || images[0] || ''

  const prev = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIndex((i) => (i - 1 + total) % total)
  }

  const next = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIndex((i) => (i + 1) % total)
  }

  return (
    <div className="group/carousel relative h-full w-full overflow-hidden bg-neutral-950/90">
      {currentUrl && !failed[index] ? (
        <img
          src={currentUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          loading={large ? 'eager' : 'lazy'}
          onError={() => setFailed((prevMap) => ({ ...prevMap, [index]: true }))}
          className={`h-full w-full transition-transform duration-300 ${
            large ? 'object-contain' : 'object-cover group-hover/card:scale-[1.03]'
          }`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-xs text-neutral-500">
          Нет изображения
        </div>
      )}

      {total > 1 && (
        <>
          <button
            type="button"
            aria-label="Предыдущее фото"
            onClick={prev}
            className={`absolute left-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/65 text-base font-bold text-white backdrop-blur-sm transition hover:border-white/50 hover:bg-black/85 ${
              large ? 'opacity-100' : 'opacity-0 group-hover/carousel:opacity-100'
            }`}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Следующее фото"
            onClick={next}
            className={`absolute right-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/65 text-base font-bold text-white backdrop-blur-sm transition hover:border-white/50 hover:bg-black/85 ${
              large ? 'opacity-100' : 'opacity-0 group-hover/carousel:opacity-100'
            }`}
          >
            ›
          </button>

          <div
            className={`pointer-events-auto absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/60 px-2 py-1 backdrop-blur-sm transition ${
              large ? 'opacity-100' : 'opacity-0 group-hover/carousel:opacity-100'
            }`}
          >
            {images.slice(0, 8).map((_, dotIdx) => (
              <button
                key={dotIdx}
                type="button"
                aria-label={`Фото ${dotIdx + 1}`}
                onClick={(e) => {
                  e.stopPropagation()
                  setIndex(dotIdx)
                }}
                className={`h-1.5 rounded-full transition-all ${
                  dotIdx === index ? 'w-4 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/75'
                }`}
              />
            ))}
            {total > 8 && (
              <span className="ml-0.5 text-[10px] font-medium text-neutral-300">
                +{total - 8}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export function ModelsGallery({ selectedWeapon, query }: ModelsGalleryProps) {
  const cacheRef = useRef<Partial<Record<WeaponCategory, WeaponModelItem[]>>>({})
  const [items, setItems] = useState<WeaponModelItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeModel, setActiveModel] = useState<WeaponModelItem | null>(null)

  const trimmedQuery = query.trim().toLowerCase()
  const shouldLoad = selectedWeapon !== null || trimmedQuery.length > 0

  useEffect(() => {
    if (!shouldLoad) {
      setItems([])
      setError(null)
      return
    }

    let cancelled = false
    const loadCategory = async (cat: WeaponCategory): Promise<WeaponModelItem[]> => {
      if (cacheRef.current[cat]) return cacheRef.current[cat]!
      const meta = WEAPON_CATEGORIES.find((c) => c.key === cat)
      if (!meta) return []
      const res = await fetch(meta.file)
      if (!res.ok) throw new Error(`Не удалось загрузить ${meta.file}`)
      const data = (await res.json()) as WeaponModelItem[]
      cacheRef.current[cat] = data
      return data
    }

    setLoading(true)
    setError(null)

    const targets: WeaponCategory[] = selectedWeapon
      ? [selectedWeapon]
      : WEAPON_CATEGORIES.map((c) => c.key)

    Promise.all(targets.map(loadCategory))
      .then((chunks) => {
        if (cancelled) return
        setItems(chunks.flat())
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Ошибка загрузки моделей')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedWeapon, shouldLoad])

  useEffect(() => {
    if (!activeModel) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModel(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeModel])

  const filtered = useMemo(() => {
    if (!trimmedQuery) return items
    return items.filter(
      (m) =>
        m.title.toLowerCase().includes(trimmedQuery) ||
        m.author.toLowerCase().includes(trimmedQuery)
    )
  }, [items, trimmedQuery])

  if (!shouldLoad) return null

  return (
    <section className="mx-auto w-full max-w-[1280px] px-4 pb-16 pt-2">
      {loading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="aspect-[16/10] animate-pulse rounded-xl border border-white/10 bg-white/[0.04]"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-6 text-center text-sm text-red-200">
          {error}
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-10 text-center text-sm text-neutral-400">
          По этому запросу модели не найдены.
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((model) => (
            <div
              key={`${model.category}-${model.id}`}
              role="button"
              tabIndex={0}
              onClick={() => setActiveModel(model)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setActiveModel(model)
                }
              }}
              title={model.title}
              className="group/card relative aspect-[16/10] cursor-pointer overflow-hidden rounded-xl border border-white/12 bg-neutral-900/70 transition hover:border-white/35 focus:outline-none focus:ring-2 focus:ring-white/40"
            >
              <ImageCarousel images={model.images} alt={model.title} />
            </div>
          ))}
        </div>
      )}

      {activeModel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setActiveModel(null)}
        >
          <div
            className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-neutral-900/95 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] w-full bg-black">
              <ImageCarousel images={activeModel.images} alt={activeModel.title} large />
              <button
                type="button"
                aria-label="Закрыть"
                onClick={() => setActiveModel(null)}
                className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/70 text-sm text-white hover:bg-black"
              >
                ×
              </button>
            </div>

            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold text-white">
                  {activeModel.title}
                </h3>
                <p className="mt-0.5 text-xs text-neutral-400">
                  Автор: <span className="text-neutral-200">{activeModel.author}</span> · Источник: GameBanana
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModel(null)}
                  className="rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-neutral-300 transition hover:bg-white/12 hover:text-white"
                >
                  Отмена
                </button>
                <a
                  href={activeModel.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-[#3fb950] px-4 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-[#4cc95e]"
                >
                  Перейти на GameBanana ↗
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
