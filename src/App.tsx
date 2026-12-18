import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react'
import {
  GlassButton,
  GlassCard,
  GlassCounter,
  GlassStyles,
  GlassSwap,
  GlassTabs,
  type GlassTabOption,
} from '@/components/liquid-glass'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { sanitizeUserText, scoreServer, type ServerItem } from './search'

// =============================================================================
// КОНФИГ ВРЕМЕННЫХ ОТЗЫВОВ (Firebase Firestore REST API, без регистрации)
// Вставьте Project ID из Firebase Console -> Project settings.
// Если оставить projectId пустым, сайт работает полностью, а отзывы покажут подсказку.
// =============================================================================
const FIREBASE_CONFIG = {
  projectId: '',
  collection: 'server_reviews',
}

const REVIEW_TTL_MS = 48 * 3600 * 1000
const VOTE_COOLDOWN_MS = 24 * 3600 * 1000
const PAGE_BATCH_SIZE = 24

type CountryTab = 'ALL' | 'FAV' | 'RU' | 'UA' | 'BY' | 'KZ' | 'ASIA'
type SortMode = 'relevance' | 'players' | 'slots'
type SettingsTab = 'filters' | 'performance'

interface MonitorSettings {
  sortBy: SortMode
  hideEmpty: boolean
  hideFull: boolean
  minPlayers: number
  lightCards: boolean
  tiltEnabled: boolean
  reduceMotion: boolean
}

const DEFAULT_SETTINGS: MonitorSettings = {
  sortBy: 'relevance',
  hideEmpty: false,
  hideFull: false,
  minPlayers: 0,
  lightCards: true,
  tiltEnabled: true,
  reduceMotion: false,
}

const COUNTRY_TABS: readonly GlassTabOption<CountryTab>[] = [
  { value: 'ALL', label: 'Все' },
  { value: 'FAV', label: '⭐ Избранное' },
  { value: 'RU', label: 'RU' },
  { value: 'UA', label: 'UA' },
  { value: 'BY', label: 'BY' },
  { value: 'KZ', label: 'KZ' },
  { value: 'ASIA', label: 'UZ/KG/TJ' },
]

const SORT_TABS: readonly GlassTabOption<SortMode>[] = [
  { value: 'relevance', label: 'По совпадению' },
  { value: 'players', label: 'По онлайну' },
  { value: 'slots', label: 'По слотам' },
]

const SETTINGS_TABS: readonly GlassTabOption<SettingsTab>[] = [
  { value: 'filters', label: 'Фильтры и сортировка' },
  { value: 'performance', label: 'Вид и производительность' },
]

const POPULAR_CHIPS = [
  { label: 'Паблик', query: 'паблик' },
  { label: 'Зомби-мод', query: 'зомби-мод' },
  { label: 'Классика', query: 'классика' },
  { label: 'Только Dust2', query: 'только dust2' },
  { label: 'Бесплатный VIP', query: 'бесплатный вип' },
  { label: 'CSDM', query: 'csdm' },
  { label: 'AWP', query: 'awp' },
  { label: 'Парашют', query: 'парашют' },
  { label: 'DeathRun', query: 'deathrun' },
]

interface ReviewEntry {
  nick: string
  vote: number
  text: string
  createdAt: string
}

function loadSettings(): MonitorSettings {
  try {
    const raw = localStorage.getItem('cs_monitor_settings_v2')
    if (!raw) return DEFAULT_SETTINGS
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_SETTINGS
  }
}

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem('cs_monitor_favs')
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

async function copyConnectCommand(ipPort: string): Promise<void> {
  const cmd = `connect ${ipPort}`
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(cmd)
      return
    }
    throw new Error('fallback')
  } catch {
    const ta = document.createElement('textarea')
    ta.value = cmd
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, cmd.length)
    document.execCommand('copy')
    document.body.removeChild(ta)
  }
}

function formatTimeHHMM(isoStr?: string): string {
  if (!isoStr) return '—'
  const d = new Date(isoStr)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  if (h > 0) return `${h}ч ${String(m).padStart(2, '0')}м`
  return `${m}:${String(r).padStart(2, '0')}`
}

function matchesCountryTab(country: string, tab: CountryTab, ip: string, favSet: Set<string>): boolean {
  if (tab === 'ALL') return true
  if (tab === 'FAV') return favSet.has(ip)
  if (tab === 'ASIA') return country === 'UZ' || country === 'KG' || country === 'TJ'
  return country === tab
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

interface CardShellProps {
  lightCards: boolean
  style?: CSSProperties
  className: string
  children: ReactNode
}

function CardShell({ lightCards, style, className, children }: CardShellProps) {
  if (lightCards) {
    return (
      <article style={style} className={`card-perf-shell perf-css-card ${className}`}>
        {children}
      </article>
    )
  }
  return (
    <GlassCard material="clear" style={style} className={`card-perf-shell ${className}`}>
      {children}
    </GlassCard>
  )
}

interface ServerCardProps {
  srv: ServerItem
  matchedTags: Set<string>
  idx: number
  isFav: boolean
  counts: { plus: number; minus: number }
  lightCards: boolean
  tiltEnabled: boolean
  reduceMotion: boolean
  onToggleFav: (ip: string) => void
  onOpenReviews: (srv: ServerItem) => void
}

const ServerCardItem = memo(function ServerCardItem({
  srv,
  matchedTags,
  idx,
  isFav,
  counts,
  lightCards,
  tiltEnabled,
  reduceMotion,
  onToggleFav,
  onOpenReviews,
}: ServerCardProps) {
  const [connectState, setConnectState] = useState<'idle' | 'pending' | 'success'>('idle')
  const [copyState, setCopyState] = useState<'idle' | 'success'>('idle')
  const [infoOpen, setInfoOpen] = useState(false)
  const [infoTab, setInfoTab] = useState<'players' | 'cvars' | 'plugins'>('players')

  const isOnline = (srv.max_players || 0) > 0
  const pct = isOnline ? Math.min(100, Math.round((srv.players / srv.max_players) * 100)) : 0
  const isFull = isOnline && srv.players >= srv.max_players
  const isTop = isOnline && !isFull && pct >= 80
  const shouldStagger = !reduceMotion && idx < 12
  const enterStyle = shouldStagger ? ({ '--enter-delay': `${idx * 20}ms` } as CSSProperties) : undefined

  const handleConnect = () => {
    if (connectState !== 'idle') return
    window.location.href = `steam://connect/${encodeURIComponent(srv.ip)}`
    setConnectState('pending')
    window.setTimeout(() => {
      setConnectState('success')
      toast.success({ title: 'Подключение через Steam', description: srv.ip })
      window.setTimeout(() => setConnectState('idle'), 1200)
    }, 650)
  }

  const handleCopy = async () => {
    await copyConnectCommand(srv.ip)
    setCopyState('success')
    toast.success({ title: 'Команда скопирована', description: `connect ${srv.ip}` })
    window.setTimeout(() => setCopyState('idle'), 1800)
  }

  return (
    <CardShell
      lightCards={lightCards}
      style={enterStyle}
      className={`${shouldStagger ? 'card-enter ' : ''}${tiltEnabled ? 'card-tilt-stage ' : ''}relative rounded-[22px] p-4`}
    >
      <div className={`${tiltEnabled ? 'card-tilt-content ' : ''}flex h-full flex-col justify-between gap-3`}>
        {tiltEnabled && <div className="card-tilt-glare" aria-hidden="true" />}

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2">
            <span
              className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                isOnline
                  ? 'bg-[#32D74B] shadow-[0_0_8px_rgba(50,215,75,0.6)]'
                  : 'bg-[#FF453A] shadow-[0_0_8px_rgba(255,69,58,0.6)]'
              }`}
            />
            <h2 className="line-clamp-2 break-words text-sm font-bold text-neutral-100" title={srv.name}>
              {srv.name}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {(isFull || isTop) && (
              <span className={`css-glass-badge ${isFull ? 'bg-[#FF453A] text-white' : 'bg-[#B4F01E] text-neutral-950'}`}>
                {isFull ? 'FULL' : 'TOP'}
              </span>
            )}
            <button
              type="button"
              onClick={() => onToggleFav(srv.ip)}
              title={isFav ? 'Убрать из избранного' : 'В избранное'}
              className={`tactile-press rounded-full border px-1.5 py-0.5 text-xs ${
                isFav
                  ? 'border-[#B4F01E]/50 bg-[#B4F01E]/15 text-[#B4F01E]'
                  : 'border-white/10 bg-white/5 text-neutral-400 hover:text-white'
              }`}
            >
              {isFav ? '★' : '☆'}
            </button>
            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] font-bold text-neutral-300">
              {srv.country || 'RU'}
            </span>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1.5 text-xs">
          <span className="truncate font-mono text-neutral-300" title={srv.map}>
            🗺 {srv.map}
          </span>
          <span className="font-mono font-bold text-white">
            {srv.players} / {srv.max_players}
          </span>
          <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-black/40">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                !isOnline ? 'bg-[#FF453A]' : pct >= 85 ? 'bg-[#B4F01E]' : 'bg-[#32D74B]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/35 px-2.5 py-1.5 font-mono text-xs">
          <code className="select-all text-[#B4F01E]">{srv.ip}</code>
          {srv.source && <span className="truncate text-[10px] text-neutral-500">{srv.source}</span>}
        </div>

        <div className="relative z-10 flex flex-wrap gap-1.5">
          {(srv.auto_tags?.length ? srv.auto_tags : ['cs 1.6']).map((tag) => {
            const hit = matchedTags.has(tag)
            return (
              <span
                key={tag}
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  hit ? 'border border-[#B4F01E]/40 bg-[#B4F01E]/15 text-[#B4F01E]' : 'bg-white/6 text-neutral-400'
                }`}
              >
                {tag}
              </span>
            )
          })}
        </div>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="css-glass-pill-group" role="group" aria-label="Отзывы о сервере">
            <button type="button" className="css-glass-pill-item" onClick={() => onOpenReviews(srv)}>
              👍 {counts.plus}
            </button>
            <span className="css-glass-pill-sep" aria-hidden="true" />
            <button type="button" className="css-glass-pill-item" onClick={() => onOpenReviews(srv)}>
              👎 {counts.minus}
            </button>
            <span className="css-glass-pill-sep" aria-hidden="true" />
            <button type="button" className="css-glass-pill-item" onClick={() => onOpenReviews(srv)}>
              Отзывы
            </button>
          </div>

          <button
            type="button"
            onClick={() => setInfoOpen((prev) => !prev)}
            aria-expanded={infoOpen}
            className={`tactile-press inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              infoOpen
                ? 'border-[#B4F01E]/55 bg-[#B4F01E]/18 text-[#B4F01E]'
                : 'border-white/12 bg-white/6 text-neutral-300 hover:border-white/25 hover:text-white'
            }`}
          >
            <span>ℹ Инфо</span>
            <span className={`inline-block transition-transform duration-200 ${infoOpen ? 'rotate-180' : ''}`}>▾</span>
          </button>
        </div>

        <div className="info-accordion relative z-10" data-open={infoOpen}>
          <div className="info-accordion-inner">
            <div className="mt-1 rounded-2xl border border-white/10 bg-black/40 p-2.5 text-xs">
              <div className="mb-2 grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setInfoTab('players')}
                  className={`rounded-lg py-1 transition-colors ${
                    infoTab === 'players' ? 'bg-[#B4F01E] text-neutral-950' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  Игроки ({srv.players_list?.length ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => setInfoTab('cvars')}
                  className={`rounded-lg py-1 transition-colors ${
                    infoTab === 'cvars' ? 'bg-[#B4F01E] text-neutral-950' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  Переменные
                </button>
                <button
                  type="button"
                  onClick={() => setInfoTab('plugins')}
                  className={`rounded-lg py-1 transition-colors ${
                    infoTab === 'plugins' ? 'bg-[#B4F01E] text-neutral-950' : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  Плагины
                </button>
              </div>

              {infoTab === 'players' && (
                <div className="max-h-36 overflow-y-auto pr-1">
                  {srv.players_list && srv.players_list.length > 0 ? (
                    <div className="flex flex-col gap-1">
                      {srv.players_list.map((pl, i) => (
                        <div
                          key={`${pl.name}-${i}`}
                          className="flex items-center justify-between gap-2 rounded-lg bg-white/4 px-2 py-1 text-[11px]"
                        >
                          <span className="truncate font-medium text-neutral-200">{pl.name}</span>
                          <span className="shrink-0 font-mono text-[10px] text-neutral-400">
                            {pl.score} • {formatDuration(pl.duration)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-2 text-center text-[11px] text-neutral-500">
                      Сервер скрыл список игроков или сейчас пуст.
                    </div>
                  )}
                </div>
              )}

              {infoTab === 'cvars' && (
                <div className="max-h-36 overflow-y-auto pr-1">
                  {srv.cvars && Object.keys(srv.cvars).length > 0 ? (
                    <div className="flex flex-col gap-1">
                      {Object.entries(srv.cvars).map(([k, v]) => (
                        <div
                          key={k}
                          className="flex items-center justify-between gap-2 rounded-lg bg-white/4 px-2 py-1 font-mono text-[10px]"
                        >
                          <span className="truncate text-neutral-400">{k}</span>
                          <span className="shrink-0 font-semibold text-[#B4F01E]">{v}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-2 text-center text-[11px] text-neutral-500">
                      Переменные скрыты сервером (A2S_RULES отключён).
                    </div>
                  )}
                </div>
              )}

              {infoTab === 'plugins' && (
                <div className="max-h-36 overflow-y-auto">
                  {srv.plugins && srv.plugins.length > 0 ? (
                    <>
                      <div className="flex flex-wrap gap-1">
                        {srv.plugins.map((plug) => (
                          <span
                            key={plug}
                            className="rounded-full border border-[#B4F01E]/30 bg-[#B4F01E]/10 px-2 py-0.5 text-[10px] font-semibold text-[#B4F01E]"
                          >
                            {plug}
                          </span>
                        ))}
                      </div>
                      <div className="mt-1.5 text-[10px] text-neutral-500">
                        Определено автоматически по публичным cvar и тегам.
                      </div>
                    </>
                  ) : (
                    <div className="py-2 text-center text-[11px] text-neutral-500">
                      Публичные модули и плагины не обнаружены.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleConnect}
            className={`css-glass-btn ${
              connectState === 'success' ? 'css-glass-btn-success' : 'css-glass-btn-accent'
            }`}
          >
            {connectState === 'pending'
              ? 'Запуск Steam...'
              : connectState === 'success'
                ? '✓ Готово!'
                : 'Подключиться →'}
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`css-glass-btn ${copyState === 'success' ? 'css-glass-btn-success' : ''}`}
          >
            {copyState === 'success' ? '✓ Скопировано!' : 'Копировать'}
          </button>
        </div>
      </div>
    </CardShell>
  )
})

export default function App() {
  const [servers, setServers] = useState<ServerItem[]>([])
  const [updatedAt, setUpdatedAt] = useState<string>('')
  const [loadError, setLoadError] = useState<string>('')
  const [refreshing, setRefreshing] = useState(false)

  const [query, setQuery] = useState<string>('')
  const deferredQuery = useDeferredValue(query)
  const [countryTab, setCountryTab] = useState<CountryTab>('ALL')
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_BATCH_SIZE)
  const [scrolled, setScrolled] = useState(false)

  const [settings, setSettings] = useState<MonitorSettings>(loadSettings)
  const [favorites, setFavorites] = useState<string[]>(loadFavorites)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('filters')

  // Reviews modal state
  const [modalServer, setModalServer] = useState<ServerItem | null>(null)
  const [reviews, setReviews] = useState<ReviewEntry[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewCounts, setReviewCounts] = useState<Record<string, { plus: number; minus: number }>>({})
  const [nick, setNick] = useState<string>(() => localStorage.getItem('cs_monitor_nick') || '')
  const [vote, setVote] = useState<1 | -1>(1)
  const [comment, setComment] = useState<string>('')
  const [formMsg, setFormMsg] = useState<{ text: string; ok: boolean }>({ text: '', ok: false })
  const [submitting, setSubmitting] = useState(false)

  const fetchServersBase = useCallback(async (showToastMsg = false) => {
    setRefreshing(true)
    try {
      const base = import.meta.env.BASE_URL || './'
      const r = await fetch(`${base}servers.json?t=${Date.now()}`, { cache: 'no-store' })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const data = await r.json()
      setServers(Array.isArray(data.servers) ? data.servers : [])
      setUpdatedAt(data.updated_at || '')
      setLoadError('')
      if (showToastMsg) {
        toast.success({ title: 'База обновлена', description: `Серверов: ${data.servers?.length || 0}` })
      }
    } catch (err) {
      console.error(err)
      setLoadError('Не удалось загрузить servers.json')
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void fetchServersBase(false)
  }, [fetchServersBase])

  useEffect(() => {
    localStorage.setItem('cs_monitor_settings_v2', JSON.stringify(settings))
  }, [settings])

  useEffect(() => {
    localStorage.setItem('cs_monitor_favs', JSON.stringify(favorites))
  }, [favorites])

  // Reset pagination batch when filters change
  useEffect(() => {
    setVisibleLimit(PAGE_BATCH_SIZE)
  }, [deferredQuery, countryTab, settings.hideEmpty, settings.hideFull, settings.minPlayers, settings.sortBy])

  // Throttled scroll progress bar & sticky header state
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        const y = window.scrollY
        setScrolled(y > 24)
        const docH = document.documentElement.scrollHeight - window.innerHeight
        const ratio = docH > 0 ? Math.min(1, Math.max(0, y / docH)) : 0
        document.documentElement.style.setProperty('--scroll-progress', String(ratio))
        raf = 0
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  // Delegated click-point liquid ripple
  useEffect(() => {
    if (settings.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const target = (e.target as HTMLElement | null)?.closest('button, a[href^="steam://"], [role="radio"]') as HTMLElement | null
      if (!target || (target as HTMLButtonElement).disabled) return

      const rect = target.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      target.classList.add('lg-ripple-host')

      const size = Math.max(rect.width, rect.height) * 2.2
      const ripple = document.createElement('span')
      ripple.className = 'lg-ripple'
      ripple.style.width = `${size}px`
      ripple.style.height = `${size}px`
      ripple.style.left = `${e.clientX - rect.left}px`
      ripple.style.top = `${e.clientY - rect.top}px`

      target.appendChild(ripple)
      const cleanup = () => ripple.remove()
      ripple.addEventListener('animationend', cleanup, { once: true })
      window.setTimeout(cleanup, 580)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [settings.reduceMotion])

  // Delegated 3D tilt + radial cursor glare on .card-tilt-stage
  useEffect(() => {
    if (
      !settings.tiltEnabled ||
      settings.reduceMotion ||
      !window.matchMedia('(hover: hover)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }
    let activeCard: HTMLElement | null = null
    let rect: DOMRect | null = null
    let rafId = 0
    let px = 0
    let py = 0

    const resetCard = (el: HTMLElement | null) => {
      if (!el) return
      el.classList.remove('is-tilting')
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
      el.style.setProperty('--glare-o', '0')
    }

    const onMove = (e: PointerEvent) => {
      const stage = (e.target as HTMLElement | null)?.closest('.card-tilt-stage') as HTMLElement | null
      if (!stage) {
        if (activeCard) {
          resetCard(activeCard)
          activeCard = null
          rect = null
        }
        return
      }
      if (stage !== activeCard || !rect) {
        if (activeCard && activeCard !== stage) resetCard(activeCard)
        activeCard = stage
        rect = stage.getBoundingClientRect()
        stage.classList.add('is-tilting')
      }
      px = e.clientX - rect.left
      py = e.clientY - rect.top
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          if (activeCard && rect && rect.width && rect.height) {
            const nx = (px / rect.width - 0.5) * 2
            const ny = (py / rect.height - 0.5) * 2
            activeCard.style.setProperty('--rx', `${(-ny * 4).toFixed(2)}deg`)
            activeCard.style.setProperty('--ry', `${(nx * 4.5).toFixed(2)}deg`)
            activeCard.style.setProperty('--mx', `${px.toFixed(0)}px`)
            activeCard.style.setProperty('--my', `${py.toFixed(0)}px`)
            activeCard.style.setProperty('--glare-o', '1')
          }
          rafId = 0
        })
      }
    }

    const onScroll = () => {
      rect = null
    }

    document.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      document.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      if (rafId) cancelAnimationFrame(rafId)
      resetCard(activeCard)
    }
  }, [settings.tiltEnabled, settings.reduceMotion])

  const favSet = useMemo(() => new Set(favorites), [favorites])
  const queryRaw = deferredQuery.trim().toLowerCase()
  const tokens = useMemo(() => queryRaw.split(/\s+/).filter(Boolean), [queryRaw])
  const hasExtraFilters = settings.hideEmpty || settings.hideFull || settings.minPlayers > 0
  const isActive = tokens.length > 0 || countryTab !== 'ALL' || hasExtraFilters

  const totalOnline = useMemo(
    () => servers.reduce((sum, s) => sum + (Number(s.players) || 0), 0),
    [servers],
  )

  const matches = useMemo(() => {
    if (!isActive) return []
    const filtered = servers.filter((srv) => {
      if (!matchesCountryTab(srv.country, countryTab, srv.ip, favSet)) return false
      if (settings.hideEmpty && srv.players <= 0) return false
      if (settings.hideFull && srv.max_players > 0 && srv.players >= srv.max_players) return false
      if (settings.minPlayers > 0 && srv.players < settings.minPlayers) return false
      return true
    })

    const scored = filtered.map((srv) => {
      if (tokens.length === 0) {
        return { srv, score: 1, matchedTags: new Set<string>() }
      }
      const res = scoreServer(srv, queryRaw, tokens)
      return { srv, score: res.score, matchedTags: res.matchedTags }
    }).filter((item) => item.score > 0)

    scored.sort((a, b) => {
      if (settings.sortBy === 'players') {
        if (b.srv.players !== a.srv.players) return b.srv.players - a.srv.players
      } else if (settings.sortBy === 'slots') {
        const freeA = Math.max(0, (a.srv.max_players || 0) - a.srv.players)
        const freeB = Math.max(0, (b.srv.max_players || 0) - b.srv.players)
        if (freeB !== freeA) return freeB - freeA
      } else {
        if (b.score !== a.score) return b.score - a.score
      }
      if (b.srv.players !== a.srv.players) return b.srv.players - a.srv.players
      return (a.srv.rank || 9999) - (b.srv.rank || 9999)
    })

    return scored
  }, [servers, countryTab, favSet, settings.hideEmpty, settings.hideFull, settings.minPlayers, settings.sortBy, queryRaw, tokens, isActive])

  const visibleMatches = useMemo(() => matches.slice(0, visibleLimit), [matches, visibleLimit])
  const matchedOnline = useMemo(
    () => matches.reduce((sum, item) => sum + (Number(item.srv.players) || 0), 0),
    [matches],
  )

  const toggleChip = useCallback((chipQuery: string) => {
    setQuery((prev) => {
      const cur = prev.trim()
      if (cur.toLowerCase().includes(chipQuery.toLowerCase())) {
        const escaped = chipQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        return cur.replace(new RegExp(escaped, 'ig'), '').replace(/\s+/g, ' ').trim()
      }
      return cur ? `${cur} ${chipQuery}` : chipQuery
    })
  }, [])

  const toggleFavorite = useCallback((ip: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(ip)
      const next = exists ? prev.filter((x) => x !== ip) : [ip, ...prev]
      toast.success({
        title: exists ? 'Убрано из избранного' : 'Добавлено в избранное',
        description: ip,
      })
      return next
    })
  }, [])

  const hasFirestore = Boolean(FIREBASE_CONFIG.projectId.trim())
  const firestoreBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_CONFIG.projectId.trim())}/databases/(default)/documents`

  const loadServerReviews = useCallback(async (ipPort: string) => {
    if (!hasFirestore) return
    setReviewsLoading(true)
    try {
      const cutoffIso = new Date(Date.now() - REVIEW_TTL_MS).toISOString()
      const resp = await fetch(`${firestoreBase}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: FIREBASE_CONFIG.collection || 'server_reviews' }],
            where: {
              compositeFilter: {
                op: 'AND',
                filters: [
                  { fieldFilter: { field: { fieldPath: 'serverId' }, op: 'EQUAL', value: { stringValue: ipPort } } },
                  { fieldFilter: { field: { fieldPath: 'createdAt' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: cutoffIso } } },
                ],
              },
            },
            orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
            limit: 50,
          },
        }),
      })
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      const rows = await resp.json()
      const items: ReviewEntry[] = []
      let plus = 0
      let minus = 0
      for (const row of rows) {
        const f = row?.document?.fields
        if (!f) continue
        const createdAt = f.createdAt?.timestampValue || ''
        const createdMs = Date.parse(createdAt)
        if (Number.isNaN(createdMs) || createdMs < Date.now() - REVIEW_TTL_MS) continue
        const v = Number(f.vote?.integerValue || 1)
        if (v >= 0) plus += 1
        else minus += 1
        items.push({
          nick: f.nick?.stringValue || 'Игрок',
          vote: v,
          text: f.text?.stringValue || '',
          createdAt,
        })
      }
      setReviews(items)
      setReviewCounts((prev) => ({ ...prev, [ipPort]: { plus, minus } }))
    } catch (err) {
      console.error(err)
      setFormMsg({ text: 'Не удалось загрузить отзывы. Проверьте настройки Firestore.', ok: false })
    } finally {
      setReviewsLoading(false)
    }
  }, [firestoreBase, hasFirestore])

  const openReviews = useCallback((srv: ServerItem) => {
    setModalServer(srv)
    setFormMsg({ text: '', ok: false })
    setComment('')
    setVote(1)
    setReviews([])
    if (hasFirestore) {
      void loadServerReviews(srv.ip)
    }
  }, [hasFirestore, loadServerReviews])

  async function submitReview(e: FormEvent) {
    e.preventDefault()
    if (!modalServer || !hasFirestore) return

    const lastVoteTs = Number(localStorage.getItem(`cs_voted_${modalServer.ip}`) || 0)
    if (Date.now() - lastVoteTs < VOTE_COOLDOWN_MS) {
      setFormMsg({ text: 'Можно оставлять только 1 отзыв на сервер раз в 24 часа.', ok: false })
      return
    }

    const cleanNick = sanitizeUserText(nick, 20) || 'Игрок'
    const cleanText = sanitizeUserText(comment, 120)
    if (!cleanText) {
      setFormMsg({ text: 'Введите текст отзыва.', ok: false })
      return
    }

    localStorage.setItem('cs_monitor_nick', cleanNick === 'Игрок' ? '' : cleanNick)
    setSubmitting(true)
    setFormMsg({ text: '', ok: false })

    const nowMs = Date.now()
    const createdAt = new Date(nowMs).toISOString()
    const expireAt = new Date(nowMs + REVIEW_TTL_MS).toISOString()

    try {
      const resp = await fetch(`${firestoreBase}/${encodeURIComponent(FIREBASE_CONFIG.collection || 'server_reviews')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            serverId: { stringValue: modalServer.ip },
            nick: { stringValue: cleanNick },
            vote: { integerValue: String(vote) },
            text: { stringValue: cleanText },
            createdAt: { timestampValue: createdAt },
            expireAt: { timestampValue: expireAt },
          },
        }),
      })
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
      localStorage.setItem(`cs_voted_${modalServer.ip}`, String(nowMs))
      setComment('')
      setFormMsg({ text: 'Отзыв добавлен на 48 часов!', ok: true })
      await loadServerReviews(modalServer.ip)
    } catch (err) {
      console.error(err)
      setFormMsg({ text: 'Ошибка отправки. Проверьте правила Firestore.', ok: false })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={settings.reduceMotion ? 'reduce-motion' : ''}>
      <GlassStyles />
      <GlassToaster side="bottom" align="center" />

      <div className="scroll-progress" aria-hidden="true" />
      <div className="bg-ambient" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1140px] flex-col px-3 pt-4 pb-8 sm:px-5">
        <section
          className={`flex w-full flex-col items-center transition-[transform,opacity] duration-200 ${
            isActive
              ? `sticky top-2 z-30 mb-5 rounded-3xl px-3 py-2.5 ${
                  scrolled ? 'bg-[#121214]/80 shadow-2xl backdrop-blur-xl' : ''
                }`
              : 'mt-[14vh] mb-6'
          }`}
        >
          <h1
            className={`text-center font-extrabold tracking-tight text-white ${
              isActive ? 'mb-2.5 text-xl' : 'mb-5 text-3xl sm:text-4xl'
            }`}
          >
            CS 1.6 <span className="text-[#B4F01E]">Поиск</span>
          </h1>

          <div className="flex w-full max-w-[740px] items-center gap-2">
            <div className="min-w-0 flex-1">
              <GlassInput
                size="lg"
                material="clear"
                start={<SearchIcon />}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                clearLabel="Очистить"
                placeholder="Паблик, бесплатный вип, de_dust2, зомби, 1000 fps или IP..."
                className="w-full text-white placeholder:text-neutral-500"
              />
            </div>
            <GlassButton
              size="lg"
              material={hasExtraFilters ? 'tinted' : 'clear'}
              className={`tactile-press shrink-0 ${
                hasExtraFilters ? 'bg-[#B4F01E]/20 text-[#B4F01E]' : 'text-neutral-200'
              }`}
              onClick={() => setSettingsOpen(true)}
              title="Дополнительные настройки"
            >
              ⚙ Настройки
            </GlassButton>
          </div>

          <div className="mt-3 flex w-full max-w-[780px] flex-wrap items-center justify-center gap-2 py-1">
            <span className="mr-1 text-xs text-neutral-400">Популярное сейчас:</span>
            {POPULAR_CHIPS.map((chip) => {
              const activeChip = query.toLowerCase().includes(chip.query)
              return (
                <GlassButton
                  key={chip.query}
                  size="sm"
                  material={activeChip ? 'tinted' : 'clear'}
                  className={`tactile-press ${activeChip ? 'bg-[#B4F01E]/20 text-[#B4F01E]' : 'text-neutral-200'}`}
                  onClick={() => toggleChip(chip.query)}
                >
                  {chip.label}
                </GlassButton>
              )
            })}
          </div>

          <div className="mt-2.5 max-w-full overflow-x-auto py-1">
            <GlassTabs
              aria-label="Фильтр по стране"
              size="sm"
              options={COUNTRY_TABS}
              value={countryTab}
              onValueChange={setCountryTab}
              highlightClassName="bg-[#B4F01E] text-neutral-950 font-bold"
              className="text-neutral-300"
            />
          </div>
        </section>

        {isActive && (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400 sm:text-sm">
              <div className="flex flex-wrap items-center gap-1.5">
                <GlassSwap>
                  <span key={matches.length > 0 ? 'found' : 'empty'}>
                    {matches.length > 0 ? 'Найдено серверов:' : 'Совпадений нет:'}
                  </span>
                </GlassSwap>
                <GlassCounter value={matches.length} follow className="font-mono font-bold text-[#B4F01E]" />
                <span>• Онлайн:</span>
                <GlassCounter value={matchedOnline} follow className="font-mono font-bold text-white" />
              </div>
              <span>
                {settings.sortBy === 'players'
                  ? 'Сортировка: по онлайну'
                  : settings.sortBy === 'slots'
                    ? 'Сортировка: по свободным слотам'
                    : 'Сортировка: по совпадениям'}
              </span>
            </div>

            {matches.length === 0 ? (
              <GlassCard material="clear" className="rounded-3xl p-8 text-center text-sm text-neutral-400">
                <GlassSwap>
                  <span key={`${countryTab}-${queryRaw}`}>
                    По этому запросу серверы не найдены. Попробуйте другой режим, страну или ослабьте фильтры.
                  </span>
                </GlassSwap>
              </GlassCard>
            ) : (
              <>
                <main className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleMatches.map(({ srv, matchedTags }, idx) => (
                    <ServerCardItem
                      key={srv.ip}
                      srv={srv}
                      matchedTags={matchedTags}
                      idx={idx}
                      isFav={favSet.has(srv.ip)}
                      counts={reviewCounts[srv.ip] || { plus: 0, minus: 0 }}
                      lightCards={settings.lightCards}
                      tiltEnabled={settings.tiltEnabled}
                      reduceMotion={settings.reduceMotion}
                      onToggleFav={toggleFavorite}
                      onOpenReviews={openReviews}
                    />
                  ))}
                </main>

                {visibleLimit < matches.length && (
                  <div className="mt-6 flex justify-center">
                    <GlassButton
                      size="md"
                      material="clear"
                      className="tactile-press text-neutral-200"
                      onClick={() => setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE)}
                    >
                      Показать ещё ({Math.min(PAGE_BATCH_SIZE, matches.length - visibleLimit)} из {matches.length - visibleLimit})
                    </GlassButton>
                  </div>
                )}
              </>
            )}
          </>
        )}

        <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-2 pt-7 text-center text-xs text-neutral-500">
          {loadError ? (
            <span>{loadError}</span>
          ) : (
            <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
              <span>База серверов •</span>
              <GlassCounter value={servers.length} follow className="font-mono font-semibold text-neutral-300" />
              <span>серверов • Онлайн:</span>
              <GlassCounter value={totalOnline} follow className="font-mono font-semibold text-[#B4F01E]" />
              <span>• Обновлено {formatTimeHHMM(updatedAt)}</span>
            </span>
          )}
          <a
            href="./MasterServers.vdf"
            download="MasterServers.vdf"
            className="border-b border-dashed border-neutral-600 text-neutral-400 hover:border-[#B4F01E] hover:text-[#B4F01E]"
          >
            Скачать чистый поиск (.vdf)
          </a>
        </footer>
      </div>

      {/* Additional Settings Modal (GlassDialog + GlassTabs + Switch + RangeSlider) */}
      <GlassDialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <GlassDialogContent className="max-w-md text-neutral-100">
          <GlassDialogTitle>Дополнительные настройки</GlassDialogTitle>
          <GlassDialogDescription className="text-xs text-neutral-400">
            Фильтры, сортировка и режим производительности сохраняются автоматически.
          </GlassDialogDescription>

          <div className="my-3 flex justify-center">
            <GlassTabs
              aria-label="Раздел настроек"
              size="sm"
              options={SETTINGS_TABS}
              value={settingsTab}
              onValueChange={setSettingsTab}
              highlightClassName="bg-[#B4F01E] text-neutral-950 font-bold"
              className="text-neutral-300"
            />
          </div>

          {settingsTab === 'filters' ? (
            <div className="flex flex-col gap-4 py-1">
              <div>
                <div className="mb-2 text-xs font-semibold text-neutral-300">Сортировка списка</div>
                <GlassTabs
                  aria-label="Сортировка серверов"
                  size="sm"
                  options={SORT_TABS}
                  value={settings.sortBy}
                  onValueChange={(sortBy) => setSettings((s) => ({ ...s, sortBy }))}
                  highlightClassName="bg-[#B4F01E] text-neutral-950 font-bold"
                  className="text-neutral-300"
                />
              </div>

              <Switch
                theme="dark"
                color="#B4F01E"
                size="sm"
                label="Скрывать пустые серверы (0 игроков)"
                checked={settings.hideEmpty}
                onChange={(hideEmpty) => setSettings((s) => ({ ...s, hideEmpty }))}
              />

              <Switch
                theme="dark"
                color="#B4F01E"
                size="sm"
                label="Скрывать полностью заполненные"
                checked={settings.hideFull}
                onChange={(hideFull) => setSettings((s) => ({ ...s, hideFull }))}
              />

              <RangeSlider
                theme="dark"
                color="#B4F01E"
                size="sm"
                label="Минимум игроков онлайн"
                min={0}
                max={24}
                step={2}
                value={settings.minPlayers}
                onChange={(minPlayers) => setSettings((s) => ({ ...s, minPlayers }))}
              />

              <div className="grid grid-cols-2 gap-2 pt-1">
                <GlassButton
                  size="sm"
                  material="clear"
                  className="tactile-press justify-center text-neutral-200"
                  onClick={() => {
                    setSettings((s) => ({
                      ...s,
                      sortBy: 'relevance',
                      hideEmpty: false,
                      hideFull: false,
                      minPlayers: 0,
                    }))
                    setCountryTab('ALL')
                    toast.success({ title: 'Фильтры сброшены' })
                  }}
                >
                  Сбросить фильтры
                </GlassButton>
                <GlassButton
                  size="sm"
                  material="tinted"
                  disabled={refreshing}
                  className="tactile-press justify-center bg-[#B4F01E] font-semibold text-neutral-950"
                  onClick={() => void fetchServersBase(true)}
                >
                  {refreshing ? 'Обновление...' : 'Обновить базу'}
                </GlassButton>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 py-1">
              <Switch
                theme="dark"
                color="#B4F01E"
                size="sm"
                label="Лёгкий режим карточек (максимальный FPS)"
                description="Быстрое CSS-стекло вместо WebGL2 на карточках списка"
                checked={settings.lightCards}
                onChange={(lightCards) => setSettings((s) => ({ ...s, lightCards }))}
              />

              <Switch
                theme="dark"
                color="#B4F01E"
                size="sm"
                label="3D-наклон и блик за курсором"
                checked={settings.tiltEnabled}
                onChange={(tiltEnabled) => setSettings((s) => ({ ...s, tiltEnabled }))}
              />

              <Switch
                theme="dark"
                color="#B4F01E"
                size="sm"
                label="Уменьшить анимации (Steam Overlay)"
                checked={settings.reduceMotion}
                onChange={(reduceMotion) => setSettings((s) => ({ ...s, reduceMotion }))}
              />
            </div>
          )}

          <GlassDialogFooter>
            <GlassDialogClose>Готово</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* 48h Temporary Reviews Modal (Official GlassDialog) */}
      <GlassDialog open={Boolean(modalServer)} onOpenChange={(open) => !open && setModalServer(null)}>
        <GlassDialogContent className="max-w-md text-neutral-100">
          <GlassDialogTitle>{modalServer?.name || 'Отзывы о сервере'}</GlassDialogTitle>
          <GlassDialogDescription className="font-mono text-xs text-[#B4F01E]">
            {modalServer?.ip}
          </GlassDialogDescription>

          {!hasFirestore ? (
            <div className="my-3 rounded-xl border border-white/10 bg-black/35 p-3 text-xs text-neutral-300">
              Подключите БД в конфиге <code>FIREBASE_CONFIG</code> в начале <code>src/App.tsx</code>, чтобы включить
              временные отзывы (на 48 часов).
            </div>
          ) : (
            <>
              <div className="my-3 flex max-h-52 flex-col gap-2 overflow-y-auto">
                {reviewsLoading ? (
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-neutral-400">
                    Загрузка отзывов...
                  </div>
                ) : reviews.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-neutral-400">
                    За последние 48 часов отзывов пока нет. Будьте первым!
                  </div>
                ) : (
                  reviews.map((item, idx) => (
                    <div
                      key={`${item.createdAt}-${idx}`}
                      style={{ '--enter-delay': `${Math.min(idx, 8) * 30}ms` } as CSSProperties}
                      className="card-enter rounded-xl border border-white/10 bg-white/5 p-2.5 text-xs"
                    >
                      <div className="mb-1 flex items-center justify-between text-[11px] text-neutral-400">
                        <span className="font-bold text-white">
                          {item.vote >= 0 ? '👍' : '👎'} {item.nick}
                        </span>
                        <span>{formatTimeHHMM(item.createdAt)}</span>
                      </div>
                      <div className="text-neutral-200">{item.text}</div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={submitReview} className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
                <input
                  type="text"
                  maxLength={20}
                  value={nick}
                  onChange={(e) => setNick(e.target.value)}
                  placeholder="Твой ник (необязательно)"
                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-[#B4F01E]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <GlassButton
                    type="button"
                    size="sm"
                    material={vote === 1 ? 'tinted' : 'clear'}
                    className={`tactile-press ${vote === 1 ? 'bg-[#32D74B]/25 text-[#32D74B]' : 'text-neutral-300'}`}
                    onClick={() => setVote(1)}
                  >
                    👍 Плюс
                  </GlassButton>
                  <GlassButton
                    type="button"
                    size="sm"
                    material={vote === -1 ? 'tinted' : 'clear'}
                    className={`tactile-press ${vote === -1 ? 'bg-[#FF453A]/25 text-[#FF453A]' : 'text-neutral-300'}`}
                    onClick={() => setVote(-1)}
                  >
                    👎 Минус
                  </GlassButton>
                </div>
                <textarea
                  maxLength={120}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Короткий отзыв (до 120 символов, удалится через 48 ч)..."
                  className="min-h-[60px] w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-[#B4F01E]"
                />
                {formMsg.text && (
                  <div className={`text-xs ${formMsg.ok ? 'text-[#32D74B]' : 'text-[#FF453A]'}`}>{formMsg.text}</div>
                )}
                <GlassButton
                  type="submit"
                  size="sm"
                  material="tinted"
                  disabled={submitting}
                  className="tactile-press w-full justify-center bg-[#B4F01E] font-semibold text-neutral-950"
                >
                  {submitting ? 'Отправка...' : 'Отправить отзыв'}
                </GlassButton>
              </form>
            </>
          )}

          <GlassDialogFooter>
            <GlassDialogClose>Закрыть</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </div>
  )
}
