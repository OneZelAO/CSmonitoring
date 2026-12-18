import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react'
import {
  GlassButton,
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
import { sweepFrom, sweepPage } from '@/components/liquid-glass/glass-sweep'
import { sanitizeUserText, scoreServer, type BotStatus, type ServerItem } from './search'
import { ConsoleGuideModal, PulseModal, WatchlistModal } from './components/ExtraModals'
import {
  QUICK_PRESETS,
  REVIEW_QUICK_TAGS,
  buildAddServerIssueUrl,
  findWatchlistHits,
  loadRecentServers,
  loadWatchlistNicks,
  matchesPreset,
  pushRecentServer,
  saveWatchlistNicks,
  type PresetId,
  type RecentServerEntry,
} from './lib/features'

// =============================================================================
// КОНФИГ ВРЕМЕННЫХ ОТЗЫВОВ (Firebase Firestore REST API, без регистрации)
// Вставьте Project ID из Firebase Console -> Project settings.
// =============================================================================
const FIREBASE_CONFIG = {
  projectId: '',
  collection: 'server_reviews',
}

const REVIEW_TTL_MS = 48 * 3600 * 1000
const VOTE_COOLDOWN_MS = 24 * 3600 * 1000
const PAGE_BATCH_SIZE = 30

type CountryTab = 'ALL' | 'FAV' | 'RU' | 'UA' | 'BY' | 'KZ' | 'ASIA'
type SortMode = 'relevance' | 'players' | 'slots'
type SettingsTab = 'filters' | 'performance'
type HideBotsMode = 'off' | 'fake_only' | 'fake_and_possible'

interface MonitorSettings {
  sortBy: SortMode
  hideEmpty: boolean
  hideFull: boolean
  hideBotsMode: HideBotsMode
  minPlayers: number
  reduceMotion: boolean
}

const DEFAULT_SETTINGS: MonitorSettings = {
  sortBy: 'relevance',
  hideEmpty: false,
  hideFull: false,
  hideBotsMode: 'off',
  minPlayers: 0,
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
  { value: 'performance', label: 'Интерфейс' },
]

const HIDE_BOTS_TABS: readonly GlassTabOption<HideBotsMode>[] = [
  { value: 'off', label: 'Все' },
  { value: 'fake_only', label: 'Без фейка' },
  { value: 'fake_and_possible', label: 'Без ботов' },
]

const HLTV_NAME_RE = /\b(hltv|gotv|demo|dem|rec|record|recorder|tv|spec|spectator|stats|bot_tv|auto\s*demo|pov)\b/i

function getBotStatus(srv: ServerItem): BotStatus | null {
  if (srv.bot_status) return srv.bot_status
  if (srv.fake_bots) return 'fake'
  return null
}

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

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable ||
    Boolean(target.closest('[contenteditable="true"], [role="textbox"], [role="combobox"]'))
  )
}

function OnlineSparkline({ history, maxPlayers }: { history?: number[]; maxPlayers: number }) {
  const pts = history && history.length > 0 ? history : []
  if (pts.length < 2) {
    return (
      <div className="mt-2 flex items-center justify-between text-[10px] text-neutral-500">
        <span>График онлайна (24ч)</span>
        <span>Накопление данных ({pts.length} точ.)</span>
      </div>
    )
  }

  const w = 220
  const h = 34
  const ceil = Math.max(maxPlayers || 32, ...pts, 1)
  const coords = pts.map((val, idx) => {
    const x = (idx / (pts.length - 1)) * w
    const y = h - 3 - (Math.max(0, val) / ceil) * (h - 6)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const linePath = coords.join(' ')
  const areaPath = `0,${h} ${linePath} ${w},${h}`

  return (
    <div className="mt-2.5 border-t border-white/8 pt-2">
      <div className="mb-1 flex items-center justify-between text-[10px] text-neutral-400">
        <span>📈 Динамика онлайна</span>
        <span className="font-mono text-neutral-500">
          мин {Math.min(...pts)} • макс {Math.max(...pts)}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={areaPath} fill="url(#sparkGrad)" />
        <polyline
          points={linePath}
          fill="none"
          stroke="rgba(255, 255, 255, 0.85)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

interface CommandRowProps {
  srv: ServerItem
  isSelected: boolean
  isFav: boolean
  onSelect: (ip: string) => void
  onToggleFav: (ip: string) => void
}

const CommandRow = memo(function CommandRow({ srv, isSelected, isFav, onSelect, onToggleFav }: CommandRowProps) {
  const isOnline = (srv.max_players || 0) > 0
  const botStatus = getBotStatus(srv)
  const botClass = botStatus ? `bot-${botStatus}` : ''

  return (
    <div
      role="button"
      tabIndex={0}
      data-ip={srv.ip}
      onClick={() => onSelect(srv.ip)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect(srv.ip)
        }
      }}
      className={`cmd-row ${botClass} ${isSelected ? 'is-active' : ''}`}
    >
      <span
        className={`h-2.5 w-2.5 rounded-full ${
          isOnline
            ? 'bg-white/85 shadow-[0_0_8px_rgba(255,255,255,0.45)]'
            : 'bg-[#FF453A] shadow-[0_0_8px_rgba(255,69,58,0.55)]'
        }`}
      />
      <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-center font-mono text-[10px] font-bold text-neutral-300">
        {srv.country || 'RU'}
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-[13px] font-semibold text-neutral-100" title={srv.name}>
          {srv.name}
        </span>
        {botStatus && (
          <span
            title={srv.bot_note || undefined}
            className={`bot-pill ${
              botStatus === 'demo'
                ? 'bot-pill-demo'
                : botStatus === 'possible'
                  ? 'bot-pill-possible'
                  : 'bot-pill-fake'
            }`}
          >
            {botStatus === 'demo' ? 'HLTV' : botStatus === 'possible' ? 'Боты?' : 'Фейк'}
          </span>
        )}
      </span>
      <span className="cmd-row-map truncate font-mono text-[11px] text-neutral-400" title={srv.map}>
        {srv.map}
      </span>
      <span className="text-right font-mono text-xs font-bold text-white">
        {srv.players}/{srv.max_players}
      </span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onToggleFav(srv.ip)
        }}
        title={isFav ? 'Убрать из избранного' : 'В избранное'}
        className={`tactile-press text-center text-sm ${
          isFav ? 'text-white' : 'text-neutral-500 hover:text-neutral-200'
        }`}
      >
        {isFav ? '★' : '☆'}
      </button>
    </div>
  )
})

interface InspectorContentProps {
  srv: ServerItem
  matchedTags: Set<string>
  matchedPlayers: Set<string>
  isFav: boolean
  counts: { plus: number; minus: number }
  reduceMotion: boolean
  onToggleFav: (ip: string) => void
  onOpenReviews: (srv: ServerItem) => void
  onOpenEmbed: (srv: ServerItem) => void
  onRecordRecent: (srv: ServerItem) => void
}

function ServerInspectorContent({
  srv,
  matchedTags,
  matchedPlayers,
  isFav,
  counts,
  reduceMotion,
  onToggleFav,
  onOpenReviews,
  onOpenEmbed,
  onRecordRecent,
}: InspectorContentProps) {
  const [connectState, setConnectState] = useState<'idle' | 'pending' | 'success'>('idle')
  const [copyState, setCopyState] = useState<'idle' | 'success'>('idle')

  useEffect(() => {
    setConnectState('idle')
    setCopyState('idle')
  }, [srv.ip])

  const isOnline = (srv.max_players || 0) > 0
  const pct = isOnline ? Math.min(100, Math.round((srv.players / srv.max_players) * 100)) : 0
  const isFull = isOnline && srv.players >= srv.max_players
  const isTop = isOnline && !isFull && pct >= 80

  const handleConnect = (e: MouseEvent<HTMLButtonElement>) => {
    if (connectState !== 'idle') return
    setConnectState('pending')
    const url = `steam://connect/${encodeURIComponent(srv.ip)}`
    const reduced = reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduced) {
      onRecordRecent(srv)
      window.location.href = url
      setConnectState('success')
      toast.success({ title: 'Подключение через Steam', description: srv.ip })
      window.setTimeout(() => setConnectState('idle'), 1200)
      return
    }

    onRecordRecent(srv)
    const started = sweepPage({
      ...sweepFrom(e.currentTarget, 'bottom'),
      colors: ['#FFFFFF', '#D4D4D8', '#18181B', '#FFFFFF'],
      work: new Promise<void>((resolve) => window.setTimeout(resolve, 350)),
      change: () => {
        setConnectState('success')
      },
    })

    window.setTimeout(() => {
      window.location.href = url
      if (!started) setConnectState('success')
      toast.success({ title: 'Подключение через Steam', description: srv.ip })
      window.setTimeout(() => setConnectState('idle'), 1200)
    }, 400)
  }

  const handleCopy = async () => {
    await copyConnectCommand(srv.ip)
    onRecordRecent(srv)
    setCopyState('success')
    toast.success({ title: 'Команда скопирована', description: `connect ${srv.ip}` })
    window.setTimeout(() => setCopyState('idle'), 1600)
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${
              isOnline
                ? 'bg-white/85 shadow-[0_0_10px_rgba(255,255,255,0.45)]'
                : 'bg-[#FF453A] shadow-[0_0_10px_rgba(255,69,58,0.65)]'
            }`}
          />
          <h2 className="break-words text-base font-extrabold leading-snug text-white">{srv.name}</h2>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {getBotStatus(srv) === 'fake' && (
            <span className="bot-pill bot-pill-fake">Фейк</span>
          )}
          {getBotStatus(srv) === 'possible' && (
            <span className="bot-pill bot-pill-possible">Боты?</span>
          )}
          {getBotStatus(srv) === 'demo' && (
            <span className="bot-pill bot-pill-demo">Демо HLTV</span>
          )}
          {(isFull || isTop) && getBotStatus(srv) !== 'fake' && (
            <span
              className={`css-glass-badge ${
                isFull
                  ? 'bg-[#FF453A] text-white'
                  : 'border border-white/35 bg-white/85 text-neutral-950'
              }`}
            >
              {isFull ? 'FULL' : 'TOP'}
            </span>
          )}
          <button
            type="button"
            onClick={() => onToggleFav(srv.ip)}
            className={`tactile-press rounded-full border px-2 py-0.5 text-xs ${
              isFav
                ? 'border-white/45 bg-white/15 text-white'
                : 'border-white/12 bg-white/5 text-neutral-400 hover:text-white'
            }`}
          >
            {isFav ? '★' : '☆'}
          </button>
          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] font-bold text-neutral-300">
            {srv.country || 'RU'}
          </span>
        </div>
      </div>

      {/* Clear Bot Status Explanation Banner */}
      {getBotStatus(srv) && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs ${
            getBotStatus(srv) === 'demo'
              ? 'border-[#3fb950]/40 bg-[#3fb950]/12 text-[#7ee787]'
              : getBotStatus(srv) === 'possible'
                ? 'border-[#d29922]/40 bg-[#d29922]/14 text-[#f2cc60]'
                : 'border-[#f85149]/45 bg-[#f85149]/15 text-[#ffa198]'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            <span
              className="bot-dot"
              style={{
                backgroundColor:
                  getBotStatus(srv) === 'demo'
                    ? '#3fb950'
                    : getBotStatus(srv) === 'possible'
                      ? '#d29922'
                      : '#f85149',
              }}
            />
            <span>
              {getBotStatus(srv) === 'demo'
                ? 'Демо-бот (HLTV) — честный сервер'
                : getBotStatus(srv) === 'possible'
                  ? 'На сервере возможны играющие боты'
                  : 'Фейк-онлайн / накрутка ботов'}
            </span>
          </div>
          {srv.bot_note && <div className="mt-0.5 text-[11px] opacity-85">{srv.bot_note}</div>}
        </div>
      )}

      {/* Map + Online progress + Sparkline */}
      <div className="rounded-2xl border border-white/8 bg-black/35 p-3">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="truncate font-mono text-neutral-200">🗺 {srv.map}</span>
          <span className="font-mono font-bold tabular-nums text-white">
            {srv.players} / {srv.max_players}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              !isOnline ? 'bg-[#FF453A]' : pct >= 85 ? 'bg-white/90' : 'bg-white/65'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <OnlineSparkline history={srv.history} maxPlayers={srv.max_players} />
      </div>

      {/* IP + Source */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs">
        <code className="select-all text-neutral-100">{srv.ip}</code>
        {srv.source && <span className="truncate text-[10px] text-neutral-500">{srv.source}</span>}
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-1.5">
        {(srv.auto_tags?.length ? srv.auto_tags : ['cs 1.6']).map((tag) => {
          const hit = matchedTags.has(tag)
          return (
            <span
              key={tag}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                hit ? 'border border-white/35 bg-white/15 text-white' : 'bg-white/6 text-neutral-400'
              }`}
            >
              {tag}
            </span>
          )
        })}
      </div>

      {/* 3-Column Players Table (always visible in Inspector, zero accordion jumps) */}
      <div className="rounded-2xl border border-white/10 bg-black/40 p-3">
        <div className="mb-2 flex items-center justify-between text-xs font-bold text-neutral-200">
          <span>👥 Игроки на сервере</span>
          <span className="font-mono text-[11px] text-neutral-200">{srv.players_list?.length ?? 0}</span>
        </div>

        {srv.players_list && srv.players_list.length > 0 ? (
          <>
            {srv.players_list.length >= 4 && srv.players_list.every((p) => p.score === 0) && (
              <div className="mb-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-neutral-400">
                Сервер скрывает фраги в A2S_PLAYER (показывает 0 у всех игроков).
              </div>
            )}
            <div className="grid grid-cols-[1fr_48px_62px] gap-2 border-b border-white/10 px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              <span>Игрок</span>
              <span className="text-right">Счёт</span>
              <span className="text-right">Время</span>
            </div>
            <div className="mt-1 max-h-48 overflow-y-auto overscroll-contain pr-0.5">
              {srv.players_list.map((pl, i) => {
                const isMatchedPl = matchedPlayers.has(pl.name)
                const isDemoBot = HLTV_NAME_RE.test(pl.name) && pl.score === 0
                return (
                  <div
                    key={`${pl.name}-${i}`}
                    className={`grid grid-cols-[1fr_48px_62px] items-center gap-2 rounded-lg px-2 py-1 text-[11px] ${
                      isMatchedPl ? 'bg-white/14 ring-1 ring-white/35' : 'odd:bg-white/[0.03]'
                    }`}
                  >
                    <span
                      className={`flex min-w-0 items-center gap-1.5 font-medium ${
                        isMatchedPl ? 'text-white font-semibold' : 'text-neutral-100'
                      }`}
                      title={pl.name}
                    >
                      <span className="truncate">{pl.name}</span>
                      {isDemoBot && <span className="bot-pill bot-pill-demo">HLTV</span>}
                    </span>
                    <span className="text-right font-mono font-bold tabular-nums text-neutral-200">{pl.score}</span>
                    <span className="text-right font-mono tabular-nums text-neutral-400">
                      {formatDuration(pl.duration)}
                    </span>
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <div className="py-3 text-center text-[11px] text-neutral-500">
            Сервер скрыл список игроков или сейчас пуст.
          </div>
        )}
      </div>

      {/* Reviews + Share + Admin Embed */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="css-glass-pill-group" role="group" aria-label="Отзывы и действия">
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

        <div className="css-glass-pill-group">
          <button
            type="button"
            className="css-glass-pill-item"
            onClick={() => {
              const shareUrl = `${window.location.origin}${window.location.pathname}#server=${encodeURIComponent(srv.ip)}`
              void navigator.clipboard?.writeText(shareUrl).catch(() => {})
              toast.success({ title: 'Ссылка скопирована', description: `#server=${srv.ip}` })
            }}
          >
            🔗 Поделиться
          </button>
          <span className="css-glass-pill-sep" aria-hidden="true" />
          <button type="button" className="css-glass-pill-item" onClick={() => onOpenEmbed(srv)}>
            🏷 Админу
          </button>
        </div>
      </div>

      {/* Connect + Copy */}
      <div className="grid grid-cols-2 gap-2.5">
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
  )
}

export default function App() {
  const [servers, setServers] = useState<ServerItem[]>([])
  const [updatedAt, setUpdatedAt] = useState<string>('')
  const [loadError, setLoadError] = useState<string>('')
  const [refreshing, setRefreshing] = useState(false)

  const [query, setQuery] = useState<string>('')
  const deferredQuery = useDeferredValue(query)
  const [countryTab, setCountryTab] = useState<CountryTab>('ALL')
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_BATCH_SIZE)
  const [selectedIp, setSelectedIp] = useState<string>('')
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false)

  const [settings, setSettings] = useState<MonitorSettings>(loadSettings)
  const [favorites, setFavorites] = useState<string[]>(loadFavorites)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('filters')
  const [embedServer, setEmbedServer] = useState<ServerItem | null>(null)
  const [recentServers, setRecentServers] = useState<RecentServerEntry[]>(loadRecentServers)
  const [watchlistNicks, setWatchlistNicks] = useState<string[]>(loadWatchlistNicks)
  const [activePreset, setActivePreset] = useState<PresetId | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [pulseOpen, setPulseOpen] = useState(false)
  const [watchlistOpen, setWatchlistOpen] = useState(false)
  const prevWatchHitsRef = useRef<Set<string>>(new Set())

  const toolbarRef = useRef<HTMLElement | null>(null)
  const chipsRef = useRef<HTMLDivElement | null>(null)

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
      const list: ServerItem[] = Array.isArray(data.servers) ? data.servers : []
      setServers(list)
      setUpdatedAt(data.updated_at || '')
      setLoadError('')
      if (showToastMsg) {
        toast.success({ title: 'База обновлена', description: `Серверов: ${list.length}` })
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
    const hash = window.location.hash
    if (hash.startsWith('#server=')) {
      const targetIp = decodeURIComponent(hash.slice('#server='.length)).trim()
      if (targetIp) {
        setSelectedIp(targetIp)
        if (window.innerWidth < 900) setMobileInspectorOpen(true)
      }
    } else if (hash.startsWith('#preset=')) {
      const presetId = decodeURIComponent(hash.slice('#preset='.length)).trim() as PresetId
      if (QUICK_PRESETS.some((p) => p.id === presetId)) {
        setActivePreset(presetId)
      }
    }
    const poll = window.setInterval(() => {
      void fetchServersBase(false)
    }, 90000)
    return () => window.clearInterval(poll)
  }, [fetchServersBase])

  useEffect(() => {
    localStorage.setItem('cs_monitor_settings_v2', JSON.stringify(settings))
  }, [settings])

  useEffect(() => {
    localStorage.setItem('cs_monitor_favs', JSON.stringify(favorites))
  }, [favorites])

  useEffect(() => {
    saveWatchlistNicks(watchlistNicks)
  }, [watchlistNicks])

  const watchlistHits = useMemo(
    () => findWatchlistHits(servers, watchlistNicks),
    [servers, watchlistNicks],
  )

  useEffect(() => {
    const nextKeys = new Set(watchlistHits.map((h) => `${h.ip}:${h.playerName}`))
    if (prevWatchHitsRef.current.size > 0) {
      const newlyOnline = watchlistHits.filter((h) => !prevWatchHitsRef.current.has(`${h.ip}:${h.playerName}`))
      if (newlyOnline.length > 0) {
        const first = newlyOnline[0]
        toast.success({
          title: `Друг в сети: ${first.playerName}`,
          description: `${first.serverName} (${first.map})`,
        })
      }
    }
    prevWatchHitsRef.current = nextKeys
  }, [watchlistHits])

  const recordRecent = useCallback((srv: ServerItem) => {
    setRecentServers((prev) => pushRecentServer(prev, srv))
  }, [])

  useEffect(() => {
    setVisibleLimit(PAGE_BATCH_SIZE)
  }, [deferredQuery, countryTab, settings.hideEmpty, settings.hideFull, settings.hideBotsMode, settings.minPlayers, settings.sortBy])

  // Throttled scroll progress
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        const y = window.scrollY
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

  // Horizontal mouse-wheel scroll on chips row
  useEffect(() => {
    const el = chipsRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault()
        el.scrollLeft += e.deltaY
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // Delegated click-point liquid ripple
  useEffect(() => {
    if (settings.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const target = (e.target as HTMLElement | null)?.closest('button, [role="radio"]') as HTMLElement | null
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

  const favSet = useMemo(() => new Set(favorites), [favorites])
  const recentSet = useMemo(() => new Set(recentServers.map((r) => r.ip)), [recentServers])
  const queryRaw = deferredQuery.trim().toLowerCase()
  const tokens = useMemo(() => queryRaw.split(/\s+/).filter(Boolean), [queryRaw])

  const totalOnline = useMemo(
    () => servers.reduce((sum, s) => sum + (Number(s.players) || 0), 0),
    [servers],
  )

  const matches = useMemo(() => {
    const filtered = servers.filter((srv) => {
      if (!matchesCountryTab(srv.country, countryTab, srv.ip, favSet)) return false
      if (!matchesPreset(srv, activePreset, recentSet)) return false
      if (settings.hideEmpty && srv.players <= 0) return false
      if (settings.hideFull && srv.max_players > 0 && srv.players >= srv.max_players) return false
      const bStatus = getBotStatus(srv)
      if (settings.hideBotsMode === 'fake_only' && bStatus === 'fake') return false
      if (settings.hideBotsMode === 'fake_and_possible' && (bStatus === 'fake' || bStatus === 'possible')) return false
      if (settings.minPlayers > 0 && srv.players < settings.minPlayers) return false
      return true
    })

    const scored = filtered
      .map((srv) => {
        if (tokens.length === 0) {
          return { srv, score: 1, matchedTags: new Set<string>(), matchedPlayers: new Set<string>() }
        }
        const res = scoreServer(srv, queryRaw, tokens)
        return { srv, score: res.score, matchedTags: res.matchedTags, matchedPlayers: res.matchedPlayers }
      })
      .filter((item) => item.score > 0)

    scored.sort((a, b) => {
      if (activePreset === 'night_rush' || settings.sortBy === 'players') {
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
  }, [servers, countryTab, favSet, activePreset, recentSet, settings.hideEmpty, settings.hideFull, settings.hideBotsMode, settings.minPlayers, settings.sortBy, queryRaw, tokens])

  const spotlightServers = useMemo(() => matches.slice(0, 3), [matches])
  const visibleMatches = useMemo(() => matches.slice(0, visibleLimit), [matches, visibleLimit])
  const matchedOnline = useMemo(
    () => matches.reduce((sum, item) => sum + (Number(item.srv.players) || 0), 0),
    [matches],
  )

  const selectedMatch = useMemo(() => {
    if (!matches.length) return null
    return matches.find((m) => m.srv.ip === selectedIp) || matches[0]
  }, [matches, selectedIp])

  const handleSelectServer = useCallback((ip: string) => {
    setSelectedIp(ip)
    try {
      window.history.replaceState(null, '', `#server=${encodeURIComponent(ip)}`)
    } catch {
      // ignore in restricted environments
    }
    if (window.innerWidth < 900) {
      setMobileInspectorOpen(true)
    }
  }, [])

  const exportFavoritesVdf = useCallback(() => {
    if (!favorites.length) {
      toast.error({ title: 'Избранное пусто', description: 'Отметьте серверы звёздочкой ★' })
      return
    }
    const entries = favorites
      .map((ip, idx) => `\t\t"${idx}"\n\t\t{\n\t\t\t"address"\t\t"${ip}"\n\t\t}`)
      .join('\n')
    const vdf = `"Filters"\n{\n\t"Favorites"\n\t{\n${entries}\n\t}\n}\n`
    const blob = new Blob([vdf], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'serverbrowser_favorites.vdf'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    toast.success({ title: 'Избранное экспортировано', description: `Серверов: ${favorites.length}` })
  }, [favorites])

  // Keyboard navigation: /, ArrowUp, ArrowDown, Enter, C
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return

      if (e.key === 'Escape' && isEditableTarget(e.target)) {
        ;(e.target as HTMLElement).blur()
        return
      }

      if (isEditableTarget(e.target)) return
      if (settingsOpen || Boolean(modalServer) || mobileInspectorOpen) return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (e.key === '/') {
        e.preventDefault()
        const input = toolbarRef.current?.querySelector('input')
        input?.focus()
        return
      }

      if (!visibleMatches.length) return

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const curIdx = visibleMatches.findIndex((m) => m.srv.ip === selectedMatch?.srv.ip)
        const nextIdx =
          e.key === 'ArrowDown'
            ? Math.min(visibleMatches.length - 1, curIdx + 1)
            : Math.max(0, curIdx - 1)
        const nextIp = visibleMatches[nextIdx]?.srv.ip
        if (nextIp) {
          setSelectedIp(nextIp)
          const rowEl = document.querySelector(`.cmd-row[data-ip="${CSS.escape(nextIp)}"]`)
          rowEl?.scrollIntoView({ block: 'nearest' })
        }
        return
      }

      if (e.repeat) return

      const targetEl = e.target as HTMLElement | null
      if (targetEl?.closest('button, a, [role="tab"], [role="button"]') && !targetEl.classList.contains('cmd-row')) {
        return
      }

      if (e.key === 'Enter' && selectedMatch) {
        if (window.innerWidth < 900) {
          setMobileInspectorOpen(true)
        } else {
          recordRecent(selectedMatch.srv)
          window.location.href = `steam://connect/${encodeURIComponent(selectedMatch.srv.ip)}`
          toast.success({ title: 'Подключение через Steam', description: selectedMatch.srv.ip })
        }
        return
      }

      if (e.code === 'KeyC' && selectedMatch) {
        void copyConnectCommand(selectedMatch.srv.ip).then(() => {
          recordRecent(selectedMatch.srv)
          toast.success({ title: 'Команда скопирована', description: `connect ${selectedMatch.srv.ip}` })
        })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [visibleMatches, selectedMatch, settingsOpen, modalServer, mobileInspectorOpen])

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

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1260px] flex-col gap-4 px-3 pt-4 pb-8 sm:px-5">
        {/* 1. Top Glass Toolbar */}
        <header ref={toolbarRef} className="glass-toolbar rounded-3xl p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                CS 1.6 <span className="text-neutral-300">Поиск</span>
              </h1>
              <span className="hidden rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-neutral-400 sm:inline-flex items-center gap-1.5">
                <GlassCounter value={matches.length} follow className="font-mono font-bold text-white" />
                <span>/</span>
                <GlassCounter value={servers.length} follow className="font-mono text-neutral-300" />
                <span>• Онлайн:</span>
                <GlassCounter value={matchedOnline} follow className="font-mono font-bold text-white" />
              </span>
              <div className="css-glass-pill-group">
                <button type="button" className="css-glass-pill-item" onClick={() => setPulseOpen(true)}>
                  📊 Пульс
                </button>
                <span className="css-glass-pill-sep" aria-hidden="true" />
                <button type="button" className="css-glass-pill-item" onClick={() => setWatchlistOpen(true)}>
                  👥 Друзья{watchlistHits.length > 0 ? ` (${watchlistHits.length})` : ''}
                </button>
                <span className="css-glass-pill-sep" aria-hidden="true" />
                <button type="button" className="css-glass-pill-item" onClick={() => setGuideOpen(true)}>
                  📖 Гайд
                </button>
                <span className="css-glass-pill-sep" aria-hidden="true" />
                <a
                  href={buildAddServerIssueUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="css-glass-pill-item text-white"
                >
                  + Сервер
                </a>
              </div>
            </div>

            <div className="flex w-full items-center gap-2 lg:w-auto lg:min-w-[440px] lg:flex-1 lg:max-w-[560px]">
              <div className="min-w-0 flex-1">
                <GlassInput
                  size="md"
                  material="clear"
                  start={<SearchIcon />}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  clearLabel="Очистить"
                  placeholder="Поиск ( / ): паблик, @ник_друга, de_dust2, IP..."
                  className="w-full text-white placeholder:text-neutral-500"
                />
              </div>
              <GlassButton
                size="md"
                material="clear"
                className={`tactile-press shrink-0 ${
                  settings.hideEmpty || settings.hideFull || settings.hideBotsMode !== 'off' || settings.minPlayers > 0
                    ? 'border border-white/40 bg-white/15 text-white'
                    : 'text-neutral-200'
                }`}
                onClick={() => setSettingsOpen(true)}
                title="Дополнительные настройки"
              >
                ⚙ Настройки
              </GlassButton>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-full overflow-x-auto">
              <GlassTabs
                aria-label="Фильтр по стране"
                size="sm"
                options={COUNTRY_TABS}
                value={countryTab}
                onValueChange={setCountryTab}
                highlightClassName="bg-white/18 text-white border border-white/30 font-semibold"
                className="text-neutral-300"
              />
            </div>

            <div ref={chipsRef} className="chips-scroll flex-1">
              {POPULAR_CHIPS.map((chip) => {
                const activeChip = query.toLowerCase().includes(chip.query)
                return (
                  <GlassButton
                    key={chip.query}
                    size="sm"
                    material="clear"
                    className={`tactile-press shrink-0 ${
                      activeChip ? 'border border-white/40 bg-white/15 text-white' : 'text-neutral-200'
                    }`}
                    onClick={() => toggleChip(chip.query)}
                  >
                    {chip.label}
                  </GlassButton>
                )
              })}
            </div>
          </div>

          {/* Quick "Where to play" Presets */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/8 pt-2.5">
            <span className="mr-1 text-[11px] font-semibold text-neutral-500">Куда зайти:</span>
            {QUICK_PRESETS.map((preset) => {
              const isAct = activePreset === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.description}
                  onClick={() => {
                    const next = isAct ? null : preset.id
                    setActivePreset(next)
                    if (next) {
                      window.history.replaceState(null, '', `#preset=${encodeURIComponent(next)}`)
                    } else if (window.location.hash.startsWith('#preset=')) {
                      window.history.replaceState(null, '', window.location.pathname + window.location.search)
                    }
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    isAct
                      ? 'border-white/50 bg-white/16 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
                      : 'border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>
        </header>

        {/* 2. Spotlight Bento Row (Top 3 fast-join cards) */}
        {spotlightServers.length > 0 && (
          <section aria-label="Топ серверы сейчас" className="hidden sm:block">
            <div className="mb-2 flex items-center justify-between px-1 text-xs font-semibold text-neutral-400">
              <span>🔥 Топ серверы сейчас</span>
              <GlassSwap>
                <span key={countryTab} className="text-[11px] text-neutral-500">
                  Клик — открыть в инспекторе
                </span>
              </GlassSwap>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {spotlightServers.map(({ srv }) => {
                const selected = selectedMatch?.srv.ip === srv.ip
                return (
                  <div
                    key={`spot-${srv.ip}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectServer(srv.ip)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleSelectServer(srv.ip)
                      }
                    }}
                    className={`spotlight-card flex h-[88px] cursor-pointer flex-col justify-between rounded-2xl px-3.5 py-2.5 ${
                      selected ? 'is-selected' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-white" title={srv.name}>
                        {srv.name}
                      </span>
                      <span className="css-glass-badge shrink-0 border border-white/35 bg-white/85 text-neutral-950">TOP</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate font-mono text-neutral-400">{srv.map}</span>
                      <span className="shrink-0 font-mono font-bold tabular-nums text-white">
                        {srv.players}/{srv.max_players}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* 3. Master-Detail Split-View */}
        {matches.length === 0 ? (
          <div className="glass-toolbar rounded-3xl p-10 text-center text-sm text-neutral-400">
            {loadError || 'По выбранным фильтрам серверы не найдены. Попробуйте сбросить поиск или фильтры.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 min-[900px]:grid-cols-[1.45fr_1fr]">
            {/* Left: Legend + High-Density Command List */}
            <div className="flex flex-col gap-2.5">
              {/* Instant-readability Bot Legend */}
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-1.5 text-[11px] text-neutral-300">
                <span className="font-semibold text-neutral-400">Индикаторы ботов:</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="bot-dot" style={{ backgroundColor: '#3fb950' }} />
                  <span className="text-[#7ee787]">Демо (HLTV)</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="bot-dot" style={{ backgroundColor: '#d29922' }} />
                  <span className="text-[#f2cc60]">Возможны боты</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="bot-dot" style={{ backgroundColor: '#f85149' }} />
                  <span className="text-[#ffa198]">Фейк-онлайн</span>
                </span>
              </div>

              <div className="cmd-list-wrap overflow-hidden rounded-2xl">
                <div className="grid grid-cols-[14px_36px_1fr_minmax(72px,120px)_62px_28px] gap-2.5 border-b border-white/10 bg-white/[0.03] px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-neutral-400 max-[900px]:grid-cols-[12px_32px_1fr_56px_26px]">
                  <span />
                  <span>Стр</span>
                  <span>Сервер</span>
                  <span className="max-[900px]:hidden">Карта</span>
                  <span className="text-right">Онлайн</span>
                  <span />
                </div>

                <div>
                  {visibleMatches.map(({ srv }) => (
                    <CommandRow
                      key={srv.ip}
                      srv={srv}
                      isSelected={selectedMatch?.srv.ip === srv.ip}
                      isFav={favSet.has(srv.ip)}
                      onSelect={handleSelectServer}
                      onToggleFav={toggleFavorite}
                    />
                  ))}
                </div>
              </div>

              {visibleLimit < matches.length && (
                <div className="flex justify-center">
                  <GlassButton
                    size="md"
                    material="clear"
                    className="tactile-press text-neutral-200"
                    onClick={() => setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE)}
                  >
                    Показать ещё ({Math.min(PAGE_BATCH_SIZE, matches.length - visibleLimit)} из{' '}
                    {matches.length - visibleLimit})
                  </GlassButton>
                </div>
              )}
            </div>

            {/* Right: Sticky Inspector Pane (Desktop >= 900px) */}
            {selectedMatch && (
              <aside className="inspector-pane hidden rounded-3xl p-4 min-[900px]:block">
                <ServerInspectorContent
                  srv={selectedMatch.srv}
                  matchedTags={selectedMatch.matchedTags}
                  matchedPlayers={selectedMatch.matchedPlayers}
                  isFav={favSet.has(selectedMatch.srv.ip)}
                  counts={reviewCounts[selectedMatch.srv.ip] || { plus: 0, minus: 0 }}
                  reduceMotion={settings.reduceMotion}
                  onToggleFav={toggleFavorite}
                  onOpenReviews={openReviews}
                  onOpenEmbed={setEmbedServer}
                  onRecordRecent={recordRecent}
                />
              </aside>
            )}
          </div>
        )}

        <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-2 pt-4 text-center text-xs text-neutral-500">
          {loadError ? (
            <span>{loadError}</span>
          ) : (
            <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
              <span>База серверов •</span>
              <GlassCounter value={servers.length} follow className="font-mono font-semibold text-neutral-300" />
              <span>серверов • Общий онлайн:</span>
              <GlassCounter value={totalOnline} follow className="font-mono font-semibold text-white" />
              <span>• Обновлено {formatTimeHHMM(updatedAt)}</span>
            </span>
          )}
          <a
            href="./MasterServers.vdf"
            download="MasterServers.vdf"
            className="border-b border-dashed border-neutral-600 text-neutral-400 hover:border-white hover:text-white"
          >
            Скачать чистый поиск (.vdf)
          </a>
        </footer>
      </div>

      {/* Mobile / Steam Overlay Inspector Drawer (< 900px) */}
      <GlassDialog open={mobileInspectorOpen && Boolean(selectedMatch)} onOpenChange={setMobileInspectorOpen}>
        <GlassDialogContent className="max-w-md text-neutral-100">
          {selectedMatch && (
            <ServerInspectorContent
              srv={selectedMatch.srv}
              matchedTags={selectedMatch.matchedTags}
              matchedPlayers={selectedMatch.matchedPlayers}
              isFav={favSet.has(selectedMatch.srv.ip)}
              counts={reviewCounts[selectedMatch.srv.ip] || { plus: 0, minus: 0 }}
              reduceMotion={settings.reduceMotion}
              onToggleFav={toggleFavorite}
              onOpenReviews={(s) => {
                setMobileInspectorOpen(false)
                openReviews(s)
              }}
              onOpenEmbed={(s) => {
                setMobileInspectorOpen(false)
                setEmbedServer(s)
              }}
              onRecordRecent={recordRecent}
            />
          )}
          <GlassDialogFooter>
            <GlassDialogClose>Закрыть</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* Additional Settings Modal */}
      <GlassDialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <GlassDialogContent className="max-w-md text-neutral-100">
          <GlassDialogTitle>Дополнительные настройки</GlassDialogTitle>
          <GlassDialogDescription className="text-xs text-neutral-400">
            Фильтры, сортировка и параметры интерфейса сохраняются автоматически.
          </GlassDialogDescription>

          <div className="my-3 flex justify-center">
            <GlassTabs
              aria-label="Раздел настроек"
              size="sm"
              options={SETTINGS_TABS}
              value={settingsTab}
              onValueChange={setSettingsTab}
              highlightClassName="bg-white/18 text-white border border-white/30 font-semibold"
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
                  highlightClassName="bg-white/18 text-white border border-white/30 font-semibold"
                  className="text-neutral-300"
                />
              </div>

              <Switch
                theme="dark"
                color="#e5e5ea"
                size="sm"
                label="Скрывать пустые серверы (0 игроков)"
                checked={settings.hideEmpty}
                onChange={(hideEmpty) => setSettings((s) => ({ ...s, hideEmpty }))}
              />

              <Switch
                theme="dark"
                color="#e5e5ea"
                size="sm"
                label="Скрывать полностью заполненные"
                checked={settings.hideFull}
                onChange={(hideFull) => setSettings((s) => ({ ...s, hideFull }))}
              />

              <div>
                <div className="mb-1.5 text-xs font-semibold text-neutral-300">Фильтр ботов</div>
                <GlassTabs
                  aria-label="Фильтр ботов"
                  size="sm"
                  options={HIDE_BOTS_TABS}
                  value={settings.hideBotsMode}
                  onValueChange={(hideBotsMode) => setSettings((s) => ({ ...s, hideBotsMode }))}
                  highlightClassName="bg-white/18 text-white border border-white/30 font-semibold"
                  className="text-neutral-300"
                />
                <div className="mt-1 text-[10px] text-neutral-500">
                  Серверы с честными HLTV / демо-ботами (зелёные) не скрываются.
                </div>
              </div>

              <RangeSlider
                theme="dark"
                color="#e5e5ea"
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
                      hideBotsMode: 'off',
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
                  material="clear"
                  disabled={refreshing}
                  className="tactile-press justify-center border border-white/35 bg-white/12 font-semibold text-white"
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
                color="#e5e5ea"
                size="sm"
                label="Уменьшить анимации (Steam Overlay)"
                checked={settings.reduceMotion}
                onChange={(reduceMotion) => setSettings((s) => ({ ...s, reduceMotion }))}
              />

              <GlassButton
                size="sm"
                material="clear"
                className="tactile-press justify-center text-neutral-200"
                onClick={exportFavoritesVdf}
              >
                ⭐ Экспорт избранного (.vdf)
              </GlassButton>
            </div>
          )}

          <GlassDialogFooter>
            <GlassDialogClose>Готово</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* 48h Temporary Reviews Modal */}
      <GlassDialog open={Boolean(modalServer)} onOpenChange={(open) => !open && setModalServer(null)}>
        <GlassDialogContent className="max-w-md text-neutral-100">
          <GlassDialogTitle>{modalServer?.name || 'Отзывы о сервере'}</GlassDialogTitle>
          <GlassDialogDescription className="font-mono text-xs text-neutral-300">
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
                      className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-xs"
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
                  className="w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-white/50"
                />
                <div className="grid grid-cols-2 gap-2">
                  <GlassButton
                    type="button"
                    size="sm"
                    material="clear"
                    className={`tactile-press ${vote === 1 ? 'border border-white/40 bg-white/15 text-white' : 'text-neutral-300'}`}
                    onClick={() => setVote(1)}
                  >
                    👍 Плюс
                  </GlassButton>
                  <GlassButton
                    type="button"
                    size="sm"
                    material="clear"
                    className={`tactile-press ${vote === -1 ? 'border border-[#FF453A]/50 bg-[#FF453A]/15 text-[#FF453A]' : 'text-neutral-300'}`}
                    onClick={() => setVote(-1)}
                  >
                    👎 Минус
                  </GlassButton>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {REVIEW_QUICK_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setComment((prev) => {
                          const cur = prev.trim()
                          if (cur.includes(tag)) return cur
                          const next = cur ? `${cur}, ${tag}` : tag
                          return next.slice(0, 120)
                        })
                      }
                      className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] text-neutral-300 hover:border-white/40 hover:text-white"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
                <textarea
                  maxLength={120}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Короткий отзыв (до 120 символов, удалится через 48 ч)..."
                  className="min-h-[60px] w-full rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-white/50"
                />
                {formMsg.text && (
                  <div className={`text-xs ${formMsg.ok ? 'text-white' : 'text-[#FF453A]'}`}>{formMsg.text}</div>
                )}
                <GlassButton
                  type="submit"
                  size="sm"
                  material="clear"
                  disabled={submitting}
                  className="tactile-press w-full justify-center border border-white/35 bg-white/12 font-semibold text-white"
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

      {/* Admin Embed Widget Modal */}
      <GlassDialog open={Boolean(embedServer)} onOpenChange={(open) => !open && setEmbedServer(null)}>
        <GlassDialogContent className="max-w-md text-neutral-100">
          <GlassDialogTitle>Виджет для администратора</GlassDialogTitle>
          <GlassDialogDescription className="text-xs text-neutral-400">
            Скопируйте код ссылки на ваш сервер для группы VK, Telegram или форума:
          </GlassDialogDescription>

          {embedServer && (
            <div className="my-3 flex flex-col gap-3 text-xs">
              {[
                {
                  label: 'Живой <iframe> виджет (300×90)',
                  code: `<iframe src="${window.location.origin}${window.location.pathname}?embed=1&server=${encodeURIComponent(embedServer.ip)}" width="300" height="90" loading="lazy" style="border:0;border-radius:16px;overflow:hidden"></iframe>`,
                },
                {
                  label: 'Markdown (Telegram / Discord / GitHub)',
                  code: `[🎮 ${embedServer.name} (${embedServer.ip})](${window.location.origin}${window.location.pathname}#server=${encodeURIComponent(embedServer.ip)})`,
                },
                {
                  label: 'HTML (Сайт / Блог)',
                  code: `<a href="${window.location.origin}${window.location.pathname}#server=${encodeURIComponent(embedServer.ip)}" target="_blank">🎮 ${embedServer.name} — ${embedServer.ip}</a>`,
                },
                {
                  label: 'BBCode (Форумы)',
                  code: `[url=${window.location.origin}${window.location.pathname}#server=${encodeURIComponent(embedServer.ip)}]🎮 ${embedServer.name} (${embedServer.ip})[/url]`,
                },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-white/10 bg-black/40 p-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-neutral-300">
                    <span>{item.label}</span>
                    <button
                      type="button"
                      className="rounded-full border border-white/25 bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-white/20"
                      onClick={() => {
                        void navigator.clipboard?.writeText(item.code).catch(() => {})
                        toast.success({ title: 'Код скопирован', description: item.label })
                      }}
                    >
                      Копировать
                    </button>
                  </div>
                  <code className="block break-all font-mono text-[10px] text-neutral-400">{item.code}</code>
                </div>
              ))}
            </div>
          )}

          <GlassDialogFooter>
            <GlassDialogClose>Закрыть</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <ConsoleGuideModal open={guideOpen} onOpenChange={setGuideOpen} />

      <PulseModal
        open={pulseOpen}
        onOpenChange={setPulseOpen}
        servers={servers}
        onFilterByMap={(mapName) => setQuery(mapName)}
      />

      <WatchlistModal
        open={watchlistOpen}
        onOpenChange={setWatchlistOpen}
        watchlistNicks={watchlistNicks}
        watchlistHits={watchlistHits}
        recentServers={recentServers}
        onAddNick={(n) =>
          setWatchlistNicks((prev) =>
            prev.some((x) => x.toLowerCase() === n.toLowerCase()) ? prev : [...prev, n],
          )
        }
        onRemoveNick={(n) => setWatchlistNicks((prev) => prev.filter((x) => x !== n))}
        onSelectServer={handleSelectServer}
        onClearRecent={() => {
          setRecentServers([])
          try {
            localStorage.removeItem('csmon:v1:recent')
          } catch {}
        }}
      />
    </div>
  )
}
