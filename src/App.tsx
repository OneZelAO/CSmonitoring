import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  GlassButton,
  GlassCard,
  GlassCounter,
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
  GlassPopover,
  GlassPopoverContent,
  GlassPopoverTrigger,
  GlassSlideToConfirm,
  GlassSwap,
  GlassTabs,
  GlassToaster,
  RangeSlider,
  Switch,
  toast,
  type GlassTabOption,
} from '@/components/css-glass-ui'
import {
  Ak47Icon,
  AwpIcon,
  BoostBoltIcon,
  BotSkullIcon,
  C4Icon,
  ClockHudIcon,
  CopyClipIcon,
  CrosshairIcon,
  DeagleIcon,
  DiceIcon,
  DownloadVdfIcon,
  GearHudIcon,
  GrenadeIcon,
  KnifeIcon,
  M4a1Icon,
  ManualBookIcon,
  MoonIcon,
  NoteHudIcon,
  SearchScopeIcon,
  ServerStackIcon,
  ShareLinkIcon,
  ShieldCheckIcon,
  SquadIcon,
  StarBadgeIcon,
  TagWidgetIcon,
  TrendChartIcon,
  TrophyHudIcon,
  UspIcon,
  VipCrownIcon,
  WarningTriIcon,
} from '@/components/CsIcons'
import { ModelsGallery, WEAPON_CATEGORIES, type WeaponCategory } from './components/ModelsGallery'
import { scoreServer, type BotStatus, type ServerItem } from './search'
import { GuideView, PulseView, WatchlistView } from './components/ExtraModals'
import { MapPreview } from './components/MapPreview'
import { CardWeaponGlow } from './components/WeaponBackdrop'
import {
  CS_MODES,
  buildAddServerIssueUrl,
  findSimilarServers,
  findWatchlistHits,
  getOnlineTrend,
  getServerTier,
  hashSeedIp,
  loadRecentServers,
  loadWatchlistNicks,
  matchesMode,
  pushRecentServer,
  saveWatchlistNicks,
  type ModeId,
  type RecentServerEntry,
} from './lib/features'

const PAGE_BATCH_SIZE = 30

type CountryTab = 'ALL' | 'FAV' | 'RU' | 'UA' | 'BY' | 'KZ' | 'ASIA'
type SortMode = 'random' | 'players' | 'slots'
type SettingsTab = 'filters' | 'performance'
type HideBotsMode = 'off' | 'fake_only' | 'fake_and_possible'
type ActivePage = 'servers' | 'pulse' | 'friends' | 'guide'

interface MonitorSettings {
  sortBy: SortMode
  hideEmpty: boolean
  hideFull: boolean
  hideBotsMode: HideBotsMode
  minPlayers: number
  reduceMotion: boolean
}

const DEFAULT_SETTINGS: MonitorSettings = {
  sortBy: 'random',
  hideEmpty: false,
  hideFull: false,
  hideBotsMode: 'off',
  minPlayers: 0,
  reduceMotion: false,
}

const COUNTRY_TABS: readonly GlassTabOption<CountryTab>[] = [
  { value: 'ALL', label: 'Все' },
  {
    value: 'FAV',
    label: (
      <span className="inline-flex items-center gap-1">
        <StarBadgeIcon size={12} filled className="text-[#d29922]" />
        Избранное
      </span>
    ),
  },
  { value: 'RU', label: 'RU' },
  { value: 'UA', label: 'UA' },
  { value: 'BY', label: 'BY' },
  { value: 'KZ', label: 'KZ' },
  { value: 'ASIA', label: 'UZ/KG/TJ' },
]

const SORT_TABS: readonly GlassTabOption<SortMode>[] = [
  {
    value: 'random',
    label: (
      <span className="inline-flex items-center gap-1">
        <DiceIcon size={12} />
        Случайно
      </span>
    ),
  },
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

const GEN_WRAPPER_RE = /^xXx_.+_xXx$/i
const GEN_TAG_PREFIX_RE =
  /^(?:-=[A-Za-z0-9]{2,4}=-|\[(?:DD2|RUS|18|UA|ZP|PRO|SIB|MSK|TOP|BY|KZ|NSK|SPB|WAR|VIP|CCCP)\]|(?:NSK|MSK|BY|SIB|DD2|UA|RUS|PRO|TOP|KZ|SPB|WAR|VIP|CCCP)\|)(.+)$/i
const LEET_MIX_RE = /(?:[013457][A-Za-z]|[A-Za-z][013457][A-Za-z])/
const GEN_WORDS = new Set([
  'shadow', '5h4d0w', 'strelok', '57r3l0k', 'bratan', 'legend', 'l3g3nd',
  'sanek', '54n3k', 'kefir', 'k3f1r', 'storm', '570rm', 'wolf', 'w0lf',
  'sniper', 'joker', 'j0k3r', 'rebel', 'killer', 'k1ll3r', 'komar', 'lexa',
  'banzai', 'frost', 'fr057', 'tolyan', 'pro', 'pr0', 'drago', 'dr4g0',
  'falcon', 'hunter', 'bandit', 'b4nd17', 'vovan', 'nomad', 'viper', 'v1p3r',
  'sokol', 'tank', 't4nk', 'neo', 'n30', 'maxim', 'boss', 'phantom', 'hawk',
  'h4wk', 'vasya', 'v45y4', 'rush', 'ru5h', 'noob', 'n00b', 'gansta', 'crow',
  'reaper', 'r34p3r', 'medved', 'zaika', 'z41k4', 'slayer', 'den', 'titan',
  't174n', 'smoke', 'anton', 'pirat', 'dimon', 'maniac', 'ghost', 'cobra',
  'beast', 'king', 'blade', 'tiger', 'sasha', 'pasha', 'dima', 'roma',
  'oleg', 'igor', 'vlad', 'artem', 'misha', 'kolya', 'vitya', 'serega',
])

function isGeneratedBotNick(name?: string): boolean {
  const s = (name || '').trim()
  if (!s || s.length > 28) return false
  if (GEN_WRAPPER_RE.test(s)) return true
  const tagMatch = GEN_TAG_PREFIX_RE.exec(s)
  if (tagMatch) {
    const core = tagMatch[1].replace(/\d+$/, '').toLowerCase()
    if (GEN_WORDS.has(core) || LEET_MIX_RE.test(tagMatch[1])) return true
  }
  if (!s.includes(' ') && s.length <= 16 && LEET_MIX_RE.test(s)) {
    const core = s.replace(/\d+$/, '').toLowerCase()
    if (GEN_WORDS.has(core) || (s.match(/[013457]/g)?.length ?? 0) >= 2) return true
  }
  const numMatch = /^([A-Za-z0-9]+?)(\d{2,3})$/.exec(s)
  if (numMatch && GEN_WORDS.has(numMatch[1].toLowerCase())) return true
  return false
}

function countBotPrefixedPlayers(srv: ServerItem): number {
  if (!srv.players_list || srv.players_list.length === 0) return 0
  let count = 0
  for (const p of srv.players_list) {
    if (p.name && p.name.trimStart().toUpperCase().startsWith('[BOT]')) {
      count += 1
    }
  }
  return count
}

function countGeneratedBotNicks(srv: ServerItem): number {
  if (!srv.players_list || srv.players_list.length === 0) return 0
  let count = 0
  for (const p of srv.players_list) {
    if (isGeneratedBotNick(p.name)) count += 1
  }
  return count
}

function getBotStatus(srv: ServerItem): BotStatus | null {
  if (srv.fake_bots || srv.bot_status === 'fake') return 'fake'
  const botPrefixCount = countBotPrefixedPlayers(srv)
  const genNickCount = countGeneratedBotNicks(srv)
  const listLen = srv.players_list?.length ?? 0
  if (
    botPrefixCount >= 5 ||
    (listLen > 0 && botPrefixCount * 2 >= listLen && botPrefixCount >= 2) ||
    (genNickCount >= 5 && listLen > 0 && genNickCount / listLen >= 0.8)
  ) {
    return 'fake'
  }
  if (botPrefixCount >= 1 || genNickCount >= 2) return 'possible'
  if (srv.bot_status) return srv.bot_status
  return null
}

function getTrustScore(srv: ServerItem): number {
  const bStatus = getBotStatus(srv)
  if (typeof srv.trust_score === 'number') {
    return bStatus === 'fake' ? Math.min(srv.trust_score, 35) : srv.trust_score
  }
  const nickPts = bStatus === 'fake' ? 0 : bStatus === 'possible' ? 15 : 35
  const hist = srv.history ?? []
  let curvePts = 15
  if (hist.length >= 6) {
    const recent = hist.slice(-24)
    const spread = Math.max(...recent) - Math.min(...recent)
    curvePts = spread >= 4 ? 25 : spread >= 2 ? 20 : 5
  }
  const changes = srv.map_changes_24h ?? 0
  const isOnly = /(only|24\/7|онли)/i.test(srv.name || '')
  const mapPts = changes >= 1 ? 20 : isOnly ? 16 : srv.map && srv.map !== 'unknown' ? 12 : 4
  const srcPts = srv.source?.includes(',') ? 20 : srv.source ? 10 : 5
  const total = nickPts + curvePts + mapPts + srcPts
  return bStatus === 'fake' ? Math.min(total, 35) : Math.max(0, Math.min(100, total))
}

function hasHltvBadge(srv: ServerItem): boolean {
  if (srv.has_hltv || srv.bot_status === 'demo') return true
  return Boolean(
    srv.players_list?.some(
      (p) => p.score === 0 && /(hltv|gotv|demo|proxy|record|spectator|\btv\b)/i.test(p.name || ''),
    ),
  )
}

function getBotReasonBadge(
  srv: ServerItem,
  botStatus: BotStatus | null,
  botCount: number,
): { short: string; detail: string } {
  if (!botStatus) return { short: '', detail: '' }
  if (botStatus === 'demo') return { short: 'HLTV', detail: 'Есть наблюдатель HLTV (запись демо)' }

  const note = srv.bot_note || ''
  const lower = note.toLowerCase()

  if (lower.includes('редирект-плагин')) {
    return { short: 'Редирект-плагин', detail: note || 'В настройках сервера найден плагин переадресации' }
  }
  if (lower.includes('бот-плагин')) {
    return { short: 'Бот-плагин', detail: note || 'В настройках сервера активен бот-плагин' }
  }
  if (lower.includes('ровный шаг времени')) {
    return { short: 'Таймер ботов', detail: 'Игроки заходят ровно по таймеру (похоже на FakeFull)' }
  }
  if (lower.includes('высокий порт')) {
    return { short: 'Риск (порт)', detail: note || 'Высокий нестандартный порт с ровным онлайном' }
  }
  if (lower.includes('даже ночью')) {
    return { short: 'Нет спада ночью', detail: 'Онлайн не падает даже ночью (похоже на накрутку)' }
  }
  if (lower.includes('замороженный онлайн')) {
    return { short: 'Накрутка 24/7', detail: 'Онлайн держится на одной цифре 6+ часов (накрутка)' }
  }
  if (lower.includes('статичный высокий онлайн')) {
    return { short: 'Не падает онлайн', detail: 'Высокий онлайн держится без спада более 1 часа' }
  }
  if (lower.includes('одинаковый состав')) {
    return { short: 'Клон игроков', detail: 'Такой же состав игроков сидит на другом IP' }
  }
  if (lower.includes('скрыт список')) {
    return { short: 'Список скрыт', detail: 'Сервер скрывает список игроков при высоком онлайне' }
  }
  if (lower.includes('смена карт')) {
    return { short: 'Прыгают карты', detail: 'Карта меняется каждые 5–10 минут (признак зеркала)' }
  }
  if (lower.includes('скачущее название') || lower.includes('нестабильный ответ')) {
    return { short: 'Подмена ответа', detail: 'Название или онлайн скачут при проверке' }
  }
  if (lower.includes('аномальная статистика')) {
    return { short: '300+ фрагов', detail: 'Нереальные фраги (300+ менее чем за полчаса)' }
  }
  if (lower.includes('спуфинг')) {
    return { short: 'Фейк-слоты', detail: 'Обман количества слотов или игроков' }
  }
  if (lower.includes('дублирующиеся')) {
    return { short: 'Одинаковые ники', detail: 'Несколько игроков с одинаковыми никами' }
  }
  if (lower.includes('нулевое время')) {
    return { short: '0 сек в игре', detail: 'У всех игроков нулевое время в игре' }
  }
  if (lower.includes('массовый вход')) {
    return { short: 'Зашли толпой', detail: 'Все игроки зашли одновременно с 0 фрагов' }
  }
  if (lower.includes('залипший онлайн')) {
    return { short: 'Застряли боты', detail: 'Одни и те же игроки сидят без изменений > 1 ч' }
  }
  if (lower.includes('заполнен ботами') || lower.includes('играющих ботов')) {
    return { short: 'Боты на сервере', detail: note || 'Сервер заполнен ботами' }
  }
  if (lower.includes('[bot]') || countBotPrefixedPlayers(srv) > 0) {
    const cnt = Math.max(countBotPrefixedPlayers(srv), botCount)
    return {
      short: cnt > 0 ? `Боты [BOT] · ${cnt}` : 'Боты [BOT]',
      detail: `В списке есть игроки с тегом [BOT] (${cnt}) — вероятно, боты`,
    }
  }
  if (lower.includes('генератор') || countGeneratedBotNicks(srv) > 0) {
    const cnt = Math.max(countGeneratedBotNicks(srv), botCount)
    return {
      short: cnt > 0 ? `Боты (ники) · ${cnt}` : 'Боты (ники)',
      detail: `Ники похожи на ботов (${cnt}) — возможно, играют боты`,
    }
  }
  return {
    short: botStatus === 'possible' ? 'Возможны боты' : 'Фейк-онлайн',
    detail: note || (botStatus === 'possible' ? 'Подозрительная активность — возможны боты' : 'Фейк-онлайн / накрутка'),
  }
}

function formatMapChangedLabel(srv: ServerItem, nowMs: number): string {
  if (srv.map_changed_at) {
    const dt = new Date(srv.map_changed_at)
    if (!Number.isNaN(dt.getTime())) {
      const mskTime = new Intl.DateTimeFormat('ru-RU', {
        timeZone: 'Europe/Moscow',
        hour: '2-digit',
        minute: '2-digit',
      }).format(dt)
      const mskDay = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Moscow',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(dt)
      const nowDay = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Moscow',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(nowMs))
      if (mskDay === nowDay) {
        const diffMin = Math.max(0, Math.round((nowMs - dt.getTime()) / 60000))
        const age = diffMin < 1 ? 'только что' : `${diffMin} мин назад`
        if (srv.map_changed_exact === false) {
          const approxAge = diffMin < 1 ? 'только что' : `~${diffMin} мин назад`
          return `Карта сменилась: ~в ${mskTime} МСК (${approxAge})`
        }
        return `Карта сменилась: сегодня в ${mskTime} МСК (${age})`
      }
      const mskDate = new Intl.DateTimeFormat('ru-RU', {
        timeZone: 'Europe/Moscow',
        day: 'numeric',
        month: 'short',
      }).format(dt)
      const prefix = srv.map_changed_exact === false ? '~' : ''
      return `Карта сменилась: ${prefix}${mskDate} в ${mskTime} МСК`
    }
  }
  if (/(only|24\/7|онли)/i.test(srv.name || '')) {
    return 'Карта: 24/7 одна карта'
  }
  return 'Карта ещё не менялась'
}

function renderDescriptionWithLinks(text: string): ReactNode[] {
  const urlRe = /((?:https?:\/\/)?(?:vk\.com|t\.me|steamcommunity\.com|youtube\.com|youtu\.be|discord\.gg|discord\.com)\/[^\s<>"']+)/gi
  const parts = text.split(urlRe)
  return parts.map((part, idx) => {
    if (idx % 2 === 1) {
      const href = /^https?:\/\//i.test(part) ? part : `https://${part}`
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-neutral-100 underline decoration-white/35 underline-offset-2 hover:text-white hover:decoration-white"
        >
          {part}
        </a>
      )
    }
    return <span key={idx}>{part}</span>
  })
}

const gmDescCache = new Map<number, string>()

function parseGmDescription(raw: unknown): string {
  if (!raw) return ''
  let text = ''
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as unknown
        const blocks = Array.isArray(parsed)
          ? parsed
          : parsed && typeof parsed === 'object' && Array.isArray((parsed as { blocks?: unknown[] }).blocks)
            ? (parsed as { blocks: unknown[] }).blocks
            : null
        if (blocks) {
          text = blocks
            .map((b) => {
              if (!b || typeof b !== 'object') return ''
              const obj = b as { data?: { text?: string; items?: unknown[] }; text?: string }
              if (typeof obj.data?.text === 'string') return obj.data.text
              if (Array.isArray(obj.data?.items)) {
                return obj.data.items.map((it) => (typeof it === 'string' ? `• ${it}` : '')).filter(Boolean).join('\n')
              }
              return typeof obj.text === 'string' ? obj.text : ''
            })
            .filter(Boolean)
            .join('\n')
        } else {
          text = trimmed
        }
      } catch {
        text = trimmed
      }
    } else {
      text = trimmed
    }
  } else if (Array.isArray(raw)) {
    text = raw
      .map((b) => {
        if (!b || typeof b !== 'object') return ''
        const obj = b as { data?: { text?: string }; text?: string }
        return obj.data?.text || obj.text || ''
      })
      .filter(Boolean)
      .join('\n')
  }
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 800)
}

const gmContactCache = new Map<number, string[]>()

const CLIENT_LINK_RE =
  /(?:https?:\/\/)?(?:vk\.com\/[a-zA-Z0-9_.\-/]+|t\.me\/[a-zA-Z0-9_.\-/]+|discord\.(?:gg|com\/invite)\/[a-zA-Z0-9_\-]+|[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.(?:ru|su|net|com|org|ua|kz|uz|by|pro|site|online|fun|gg|me|info|club|top|xyz|pw|tv)(?:\/[^\s<>"')\]]*)?)/gi

function extractClientLinks(...texts: (string | undefined)[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of texts) {
    if (!raw) continue
    CLIENT_LINK_RE.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = CLIENT_LINK_RE.exec(raw)) !== null) {
      const token = m[0].trim().replace(/[.,;:!?)\]}"']+$/, '')
      if (!token || /^\d+\.\d+/.test(token)) continue
      const url = /^https?:\/\//i.test(token) ? token : `https://${token}`
      const rest = url.split('://')[1] || ''
      const host = rest.split('/')[0].toLowerCase()
      if (['tsarvar.com', 'varq.net', 'qucs.net', 'servera-cs16.ru', 'gamemonitoring.net'].some((b) => host.includes(b))) {
        continue
      }
      if ((host === 'vk.com' || host === 't.me' || host === 'discord.gg') && !rest.includes('/')) continue
      const key = url.toLowerCase().replace(/\/+$/, '')
      if (!seen.has(key)) {
        seen.add(key)
        out.push(url)
      }
      if (out.length >= 4) return out
    }
  }
  return out
}

function formatLinkLabel(url: string): string {
  const clean = url.replace(/^https?:\/\//i, '').replace(/\/+$/, '')
  if (clean.toLowerCase().startsWith('vk.com/')) return `VK · ${clean.slice(7)}`
  if (clean.toLowerCase().startsWith('t.me/')) return `TG · @${clean.slice(5)}`
  if (clean.toLowerCase().startsWith('discord.')) return 'Discord'
  return clean.length > 28 ? `${clean.slice(0, 26)}…` : clean
}

function extractServerPerks(srv: ServerItem, desc: string): string[] {
  const perks: string[] = []
  const seen = new Set<string>()
  const add = (label: string) => {
    const k = label.toLowerCase()
    if (!seen.has(k)) {
      seen.add(k)
      perks.push(label)
    }
  }
  const haystack = `${srv.name} ${desc}`
  const rules: [RegExp, string][] = [
    [/(free\s*vip|бесплатн\w*\s*vip|vip\s*free)/i, 'Free VIP'],
    [/(девушк\w*\s*vip|vip\s*девушк\w*|girls?\s*vip)/i, 'Девушкам VIP'],
    [/(fast\s*dl|быстрая\s*загрузка)/i, 'FastDL'],
    [/1000\s*fps/i, '1000 FPS'],
    [/128\s*tick/i, '128 Tick'],
    [/(anti-?cheat|античит|wargods|easycheat)/i, 'Anti-Cheat'],
    [/(пушки\s*\+?\s*лазер|sentry|lasermine)/i, 'Пушки + Лазеры'],
    [/(steam\s*\/\s*non-?steam|non-?steam|47\/48|reunion)/i, 'Steam / NonSteam'],
    [/\bonly\s*steam\b|\bsteam\s*only\b/i, 'Only Steam'],
    [/(respawn|респавн)/i, 'Respawn'],
    [/(no\s*lag|low\s*ping|низкий\s*пинг)/i, 'Low Ping'],
    [/\b24\/7\b/i, '24/7'],
    [/\b18\+\b/i, '18+'],
  ]
  for (const [re, label] of rules) {
    if (re.test(haystack)) add(label)
  }
  for (const tag of srv.auto_tags || []) {
    if (tag && tag !== 'General' && perks.length < 7) add(tag)
  }
  return perks.slice(0, 7)
}

function ServerDescriptionCard({ srv }: { srv: ServerItem }) {
  const [liveDesc, setLiveDesc] = useState<string>('')
  const [liveLinks, setLiveLinks] = useState<string[]>([])

  useEffect(() => {
    if (srv.description && srv.description.trim()) {
      setLiveDesc('')
      setLiveLinks([])
      return
    }
    const gid = srv.gm_id
    if (!gid) {
      setLiveDesc('')
      setLiveLinks([])
      return
    }
    const cached = gmDescCache.get(gid)
    if (cached !== undefined) {
      setLiveDesc(cached)
      setLiveLinks(gmContactCache.get(gid) || [])
      return
    }
    let cancelled = false
    setLiveDesc('')
    setLiveLinks([])
    fetch(`https://api.gamemonitoring.net/servers/${gid}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { response?: { description?: unknown; sv_contact?: string } } | null) => {
        if (cancelled) return
        const parsed = parseGmDescription(json?.response?.description)
        const cLinks = extractClientLinks(json?.response?.sv_contact, parsed)
        gmDescCache.set(gid, parsed)
        gmContactCache.set(gid, cLinks)
        setLiveDesc(parsed)
        setLiveLinks(cLinks)
      })
      .catch(() => {
        if (!cancelled) {
          gmDescCache.set(gid, '')
          gmContactCache.set(gid, [])
        }
      })
    return () => {
      cancelled = true
    }
  }, [srv.ip, srv.gm_id, srv.description])

  const finalDesc = (srv.description && srv.description.trim()) || liveDesc
  const mergedLinks = (() => {
    const out: string[] = []
    const seen = new Set<string>()
    for (const u of [...(srv.links || []), ...liveLinks, ...extractClientLinks(srv.name, finalDesc)]) {
      const k = u.toLowerCase().replace(/\/+$/, '')
      if (!seen.has(k)) {
        seen.add(k)
        out.push(u)
      }
      if (out.length >= 4) break
    }
    return out
  })()
  const perks = extractServerPerks(srv, finalDesc)

  if (!finalDesc && mergedLinks.length === 0 && perks.length === 0) return null
  return (
    <GlassCard material="clear" className="rounded-3xl p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-bold text-neutral-100">
        <NoteHudIcon size={14} className="text-neutral-300" />
        <span>Описание и плюшки сервера</span>
      </div>
      {perks.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {perks.map((perk) => (
            <span
              key={perk}
              className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10.5px] font-medium text-neutral-200"
            >
              {perk}
            </span>
          ))}
        </div>
      )}
      {mergedLinks.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {mergedLinks.map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-sky-400/25 bg-sky-400/10 px-2.5 py-0.5 text-[10.5px] font-medium text-sky-300 transition hover:border-sky-400/50 hover:bg-sky-400/20 hover:text-sky-200"
            >
              <ShareLinkIcon size={12} />
              <span>{formatLinkLabel(url)}</span>
            </a>
          ))}
        </div>
      )}
      {finalDesc && (
        <div className="max-h-56 overflow-y-auto whitespace-pre-line break-words pr-1 text-[11.5px] leading-relaxed text-neutral-300">
          {renderDescriptionWithLinks(finalDesc)}
        </div>
      )}
    </GlassCard>
  )
}

function formatPlayerDuration(sec?: number): string {
  if (!sec || sec <= 0 || !Number.isFinite(sec)) return ''
  const total = Math.floor(sec)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function loadHiddenIps(): string[] {
  try {
    const raw = localStorage.getItem('cs_monitor_hidden_ips_v1')
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

function loadSettings(): MonitorSettings {
  try {
    const raw = localStorage.getItem('cs_monitor_settings_v2')
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw)
    const merged = { ...DEFAULT_SETTINGS, ...parsed }
    if ((merged.sortBy as string) === 'relevance') merged.sortBy = 'random'
    return merged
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

function formatFullDateTime(isoStr?: string): string {
  if (!isoStr) return 'Нет данных о времени обновления'
  const d = new Date(isoStr)
  if (Number.isNaN(d.getTime())) return 'Нет данных о времени обновления'
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function formatRelativeAge(isoStr?: string, nowMs = Date.now()): string {
  if (!isoStr) return ''
  const d = new Date(isoStr)
  if (Number.isNaN(d.getTime())) return ''
  const diffSec = Math.max(0, Math.floor((nowMs - d.getTime()) / 1000))
  if (diffSec < 60) return 'только что'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} мин назад`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `${diffHours} ч назад`
  const diffDays = Math.floor(diffHours / 24)
  return `${diffDays} дн назад`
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
        <span className="inline-flex items-center gap-1.5">
          <TrendChartIcon size={12} className="text-[#3fb950]" />
          Динамика онлайна за 24 ч
        </span>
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
  return <SearchScopeIcon size={16} />
}

interface CommandRowProps {
  srv: ServerItem
  nowTick: number
  isSelected: boolean
  isFav: boolean
  matchedPlayers?: Set<string>
  onSelect: (ip: string) => void
  onToggleFav: (ip: string) => void
  onQuickConnect: (srv: ServerItem) => void
  onFilterCountry: (country: string) => void
}

const CommandRow = memo(function CommandRow({
  srv,
  nowTick,
  isSelected,
  isFav,
  matchedPlayers,
  onSelect,
  onToggleFav,
  onQuickConnect,
  onFilterCountry,
}: CommandRowProps) {
  const isOnline = (srv.max_players || 0) > 0
  const botStatus = getBotStatus(srv)
  const hasHltv = hasHltvBadge(srv)
  const botBadgeCount = Math.max(countBotPrefixedPlayers(srv), countGeneratedBotNicks(srv))
  const botReason = getBotReasonBadge(srv, botStatus, botBadgeCount)
  const trustScore = getTrustScore(srv)
  const mapChangeLabel = formatMapChangedLabel(srv, nowTick)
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
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onFilterCountry(srv.country || 'RU')
        }}
        title={`Фильтр по стране: ${srv.country || 'RU'}`}
        className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-center font-mono text-[10px] font-bold text-neutral-300 transition hover:border-white/35 hover:text-white"
      >
        {srv.country || 'RU'}
      </button>
      <span className="flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[13px] font-semibold text-neutral-100" title={srv.name}>
            {srv.name}
          </span>
          {hasHltv && (
            <span
              title="Есть наблюдатель HLTV (запись демо)"
              className="bot-pill bot-pill-demo"
            >
              HLTV
            </span>
          )}
          {botStatus && botStatus !== 'demo' && (
            <span
              title={botReason.detail}
              className={`bot-pill ${
                botStatus === 'possible' ? 'bot-pill-possible' : 'bot-pill-fake'
              }`}
            >
              {botReason.short}
            </span>
          )}
          {(!botStatus || botStatus === 'demo') && trustScore >= 80 && (
            <span
              title={`Рейтинг сервера: ${trustScore}%${srv.bot_window ? ` · Ночью боты: ${srv.bot_window}` : ' (реальные игроки, меняется онлайн и карты)'}`}
              className="hidden shrink-0 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-[1px] font-mono text-[9px] font-semibold text-emerald-300 sm:inline-flex"
            >
              Рейтинг {trustScore}%
            </span>
          )}
          {(!botStatus || botStatus === 'demo') && trustScore < 50 && (
            <span
              title={`Надёжность сервера: ${trustScore}% (мало данных или подозрительный онлайн)`}
              className="hidden shrink-0 rounded-full border border-amber-400/25 bg-amber-400/10 px-1.5 py-[1px] font-mono text-[9px] font-semibold text-amber-300 sm:inline-flex"
            >
              Риск {trustScore}%
            </span>
          )}
        </span>
        <span
          className="mt-0.5 flex min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap text-[10.5px] leading-tight text-neutral-400"
          title={srv.prev_map ? `${srv.prev_map} → ${srv.map} • ${mapChangeLabel}` : mapChangeLabel}
        >
          <span className="shrink-0 font-mono font-medium text-neutral-300">
            {srv.map}
          </span>
          <span className="shrink-0 text-neutral-600">•</span>
          <span className="row-marquee-mask min-w-0 flex-1 overflow-hidden">
            <span className="row-marquee-track">
              <span>{mapChangeLabel}</span>
              <span className="mx-5 text-neutral-600">•</span>
              <span>{mapChangeLabel}</span>
              <span className="mx-5 text-neutral-600">•</span>
            </span>
          </span>
        </span>
        {matchedPlayers && matchedPlayers.size > 0 && (() => {
          const hitNames = Array.from(matchedPlayers)
          const shown = hitNames.slice(0, 2)
          const extra = hitNames.length - shown.length
          return (
            <span className="mt-1 flex flex-wrap items-center gap-1">
              {shown.map((pName) => {
                const plObj = (srv.players_list || []).find((p) => p.name === pName)
                const durStr = plObj ? formatPlayerDuration(plObj.duration) : ''
                return (
                  <span
                    key={pName}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2 py-[1px] text-[10px] font-medium text-emerald-200 shadow-[0_0_10px_rgba(52,211,153,0.12)]"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
                    <span className="truncate">
                      Игрок: <strong className="font-semibold text-white">{pName}</strong>
                      {plObj && (
                        <span className="ml-1 font-mono text-[9.5px] text-emerald-300/90">
                          · {plObj.score} фр.{durStr ? ` · ${durStr}` : ''}
                        </span>
                      )}
                    </span>
                  </span>
                )
              })}
              {extra > 0 && (
                <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-1.5 py-[1px] font-mono text-[9.5px] text-emerald-300">
                  +{extra}
                </span>
              )}
            </span>
          )
        })()}
      </span>
      <span className="text-right font-mono text-xs font-bold text-white">
        {srv.players}/{srv.max_players}
        {(() => {
          const trend = getOnlineTrend(srv.history, srv.players)
          if (!trend) return null
          return (
            <span
              className={`ml-1 text-[9px] font-semibold ${trend > 0 ? 'text-[#7ee787]' : 'text-[#ffa198]'}`}
              title={`Изменение онлайна: ${trend > 0 ? '+' : ''}${trend}`}
            >
              {trend > 0 ? `↑${trend}` : `↓${Math.abs(trend)}`}
            </span>
          )
        })()}
      </span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onQuickConnect(srv)
        }}
        title="Быстрый вход через Steam"
        className="tactile-press flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-white/8 text-[10px] text-white transition hover:border-white/50 hover:bg-white/20"
      >
        ▶
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onToggleFav(srv.ip)
        }}
        title={isFav ? 'Убрать из избранного' : 'В избранное'}
        className={`tactile-press inline-flex items-center justify-center ${
          isFav ? 'text-[#d29922]' : 'text-neutral-500 hover:text-neutral-200'
        }`}
      >
        <StarBadgeIcon size={14} filled={isFav} />
      </button>
    </div>
  )
})

interface InspectorContentProps {
  srv: ServerItem
  allServers: ServerItem[]
  matchedTags: Set<string>
  matchedPlayers: Set<string>
  similarServers: ServerItem[]
  isFav: boolean
  isHiddenIp: boolean
  reduceMotion: boolean
  onToggleFav: (ip: string) => void
  onToggleHideIp: (ip: string) => void
  onSelectSimilar: (ip: string) => void
  onOpenEmbed: (srv: ServerItem) => void
  onRecordRecent: (srv: ServerItem) => void
  onFilterCountry: (country: string) => void
  onFilterMap: (mapName: string) => void
  onToggleTag: (tag: string) => void
}

function ServerInspectorContent({
  srv,
  allServers,
  similarServers,
  isFav,
  reduceMotion,
  onToggleFav,
  onSelectSimilar,
  onOpenEmbed,
  onRecordRecent,
  onFilterMap,
}: InspectorContentProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [inspectedHour, setInspectedHour] = useState<number | null>(null)
  const [monitoringTab, setMonitoringTab] = useState<'sites' | 'promo'>('sites')

  const isOnline = (srv.max_players || 0) > 0
  const pct = isOnline ? Math.min(100, Math.round((srv.players / srv.max_players) * 100)) : 0
  const trend = getOnlineTrend(srv.history, srv.players)

  const handleActionConnect = async () => {
    onRecordRecent(srv)
    const url = `steam://connect/${encodeURIComponent(srv.ip)}`
    await new Promise<void>((resolve) => window.setTimeout(resolve, reduceMotion ? 40 : 120))
    window.location.href = url
    toast.success({ title: 'Подключение через Steam', description: srv.ip })
  }

  const handleCopy = async () => {
    await copyConnectCommand(srv.ip)
    onRecordRecent(srv)
    toast.success({ title: 'Команда скопирована', description: `connect ${srv.ip}` })
  }

  return (
    <div className="flex flex-col gap-3.5">
      {/* Header: Status dot + Name + "⋯" Menu; IP left + Map right */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                isOnline
                  ? 'bg-[#3fb950] shadow-[0_0_8px_rgba(63,185,80,0.6)]'
                  : 'bg-[#FF453A] shadow-[0_0_8px_rgba(255,69,58,0.65)]'
              }`}
            />
            <h2 className="truncate text-base font-extrabold text-white" title={srv.name}>
              {srv.name}
            </h2>
          </div>

          <GlassPopover open={menuOpen} onOpenChange={setMenuOpen} from="top">
            <GlassPopoverTrigger
              aria-label="Дополнительные действия"
              className="h-7 w-7 min-w-0 shrink-0 px-0 text-sm font-bold text-neutral-300"
            >
              ⋯
            </GlassPopoverTrigger>
            <GlassPopoverContent over="edge" side="bottom" align="end" className="w-60 p-2.5">
              <div className="flex flex-col gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onToggleFav(srv.ip)
                    setMenuOpen(false)
                  }}
                  className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-neutral-200 hover:bg-white/10 hover:text-white"
                >
                  <span className="inline-flex items-center gap-2">
                    <StarBadgeIcon size={13} filled={isFav} className={isFav ? 'text-[#d29922]' : 'text-neutral-400'} />
                    {isFav ? 'Убрать из избранного' : 'В избранное'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const shareUrl = `${window.location.origin}${window.location.pathname}#server=${encodeURIComponent(srv.ip)}`
                    void navigator.clipboard?.writeText(shareUrl).catch(() => {})
                    toast.success({ title: 'Ссылка скопирована', description: `#server=${srv.ip}` })
                    setMenuOpen(false)
                  }}
                  className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-neutral-200 hover:bg-white/10 hover:text-white"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShareLinkIcon size={13} className="text-neutral-400" />
                    Поделиться ссылкой
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onOpenEmbed(srv)
                  }}
                  className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-neutral-200 hover:bg-white/10 hover:text-white"
                >
                  <span className="inline-flex items-center gap-2">
                    <TagWidgetIcon size={13} className="text-neutral-400" />
                    Виджет админу
                  </span>
                </button>
                {similarServers.length > 0 && (
                  <div className="mt-1 border-t border-white/10 pt-1.5">
                    <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Похожие серверы
                    </div>
                    {similarServers.map((sim) => (
                      <button
                        key={sim.ip}
                        type="button"
                        onClick={() => {
                          onSelectSimilar(sim.ip)
                          setMenuOpen(false)
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1 text-left text-[11px] text-neutral-300 hover:bg-white/10 hover:text-white"
                      >
                        <span className="truncate">{sim.name}</span>
                        <span className="shrink-0 font-mono text-[10px] text-neutral-400">
                          {sim.players}/{sim.max_players}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </GlassPopoverContent>
          </GlassPopover>
        </div>

        <div className="mt-1 flex items-center justify-between gap-2 font-mono text-xs text-neutral-400">
          <code className="select-all text-neutral-300">{srv.ip}</code>
          <button
            type="button"
            onClick={() => onFilterMap(srv.map)}
            className="truncate text-neutral-300 hover:text-white hover:underline"
          >
            {srv.map}
          </button>
        </div>
      </div>

      {/* Middle: Circular Tactical Radar Left + 24h Sparkline Right */}
      <div className="grid grid-cols-[84px_1fr] items-center gap-3 rounded-2xl border border-white/10 bg-black/30 p-2.5 sm:grid-cols-[96px_1fr] sm:gap-3.5 sm:p-3">
        <MapPreview mapName={srv.map} onClick={() => onFilterMap(srv.map)} />
        <div className="min-w-0">
          <div className="mb-1 flex items-center justify-between text-[11px] text-neutral-400">
            <span className="truncate font-mono">{srv.map}</span>
          </div>
          <OnlineSparkline history={srv.history} maxPlayers={srv.max_players} />
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-300">
            <span>
              Онлайн · <strong className="font-mono text-white">{srv.players}/{srv.max_players}</strong>
              {trend !== null && (
                <span className={`ml-1.5 font-mono text-[10px] font-bold ${trend > 0 ? 'text-[#7ee787]' : 'text-[#ffa198]'}`}>
                  {trend > 0 ? `↑+${trend}` : `↓${trend}`}
                </span>
              )}
            </span>
            <span className="font-mono text-[10px] text-neutral-500">{pct}%</span>
          </div>
        </div>
      </div>

      {/* Bot / Fake reason notice with exact criterion */}
      {(() => {
        const detailsBotStatus = getBotStatus(srv)
        const detailsBotCount = Math.max(countBotPrefixedPlayers(srv), countGeneratedBotNicks(srv))
        if (!detailsBotStatus || detailsBotStatus === 'demo') return null
        const reason = getBotReasonBadge(srv, detailsBotStatus, detailsBotCount)
        return (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] text-neutral-300">
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="bot-dot shrink-0"
                style={{ backgroundColor: detailsBotStatus === 'possible' ? '#d29922' : '#f85149' }}
              />
              <span className="truncate font-medium text-neutral-100">{reason.detail}</span>
            </span>
            <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-neutral-300">
              {reason.short}
            </span>
          </div>
        )
      })()}

      {/* Clean Numbered Players List */}
      <div className="rounded-2xl border border-white/8 bg-black/25 p-2.5">
        {srv.players_list && srv.players_list.length > 0 ? (
          <div className="max-h-56 space-y-1 overflow-y-auto overscroll-contain pr-1">
            {srv.players_list.map((pl, i) => {
              const isBotPl = Boolean(
                pl.name &&
                  (pl.name.trimStart().toUpperCase().startsWith('[BOT]') || isGeneratedBotNick(pl.name)),
              )
              const durLabel = formatPlayerDuration(pl.duration)
              return (
                <div
                  key={`${pl.name}-${i}`}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-0.5 text-xs text-neutral-200 odd:bg-white/[0.025]"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="shrink-0 font-mono text-[11px] text-neutral-500">{i + 1}.</span>
                    <span className="truncate font-medium text-neutral-100">{pl.name}</span>
                    {isBotPl && (
                      <span
                        title="Ник совпадает с шаблоном бота / генератора"
                        className="shrink-0 rounded border border-amber-400/35 bg-amber-400/15 px-1 py-[1px] font-mono text-[9px] font-bold uppercase leading-none text-amber-300"
                      >
                        БОТ
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-neutral-400">
                    {pl.score} frags{durLabel ? ` • ${durLabel}` : ''}
                  </span>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="py-3 text-center text-[11px] text-neutral-500">
            Список игроков скрыт или сервер пуст.
          </div>
        )}
      </div>

      {/* Automatic IP Inspector (uniform full-width rows + Trust bar + monitoring chips) */}
      {(() => {
        const hostIp = srv.ip.split(':')[0]
        const sameHost = allServers.filter((s) => s.ip !== srv.ip && s.ip.split(':')[0] === hostIp)
        const sameName = allServers.filter(
          (s) =>
            s.ip !== srv.ip &&
            s.name_norm &&
            srv.name_norm &&
            s.name_norm === srv.name_norm &&
            s.name_norm !== 'counter-strike 1.6 server',
        )
        const plistLen = srv.players_list?.length ?? 0
        const botPlCount = Math.max(countBotPrefixedPlayers(srv), countGeneratedBotNicks(srv))
        const botPct = plistLen > 0 ? Math.round((botPlCount / plistLen) * 100) : 0
        const trustScore = getTrustScore(srv)
        const trustLabel =
          trustScore >= 80 ? 'Высокий рейтинг' : trustScore >= 50 ? 'Обычный' : 'Есть риск'
        const trustBarClass =
          trustScore >= 80
            ? 'from-[#3fb950] to-emerald-200'
            : trustScore >= 50
              ? 'from-neutral-400 to-white'
              : 'from-[#f85149] to-amber-300'
        const bSt = getBotStatus(srv)
        const hist = srv.history ?? []
        const recentSpread = hist.length >= 6 ? Math.max(...hist.slice(-24)) - Math.min(...hist.slice(-24)) : null
        const sourceLabels: Record<string, string> = {
          tsarvar: 'TSARVAR',
          gs4u: 'GS4u',
          gamemonitoring: 'GameMonitoring',
          'monitoring-cs': 'Monitoring-CS',
          'servera-cs16': 'Servera-CS16',
          custom: 'Custom',
        }
        const sourcesList = (srv.source || '')
          .split(',')
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean)
          .map((x) => sourceLabels[x] || x.toUpperCase())
        const mapChangedText = formatMapChangedLabel(srv, Date.now())
        const isMapUnchanged = mapChangedText === 'Карта ещё не менялась'

        return (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 text-[11px] text-neutral-300">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-200">
                  <ShieldCheckIcon size={13} className="text-[#3fb950]" />
                  Проверка сервера
                </span>
                {hasHltvBadge(srv) && (
                  <span className="bot-pill bot-pill-demo">HLTV</span>
                )}
              </div>
            </div>

            {/* Trust Score Bar */}
            <div className="mb-2 rounded-xl border border-white/8 bg-black/25 px-2.5 py-1.5">
              <div className="mb-1 flex items-center justify-between text-[10.5px]">
                <span className="text-neutral-400">Надёжность сервера</span>
                <span className="font-mono font-bold text-white">
                  {trustScore}% — {trustLabel}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${trustBarClass}`}
                  style={{ width: `${trustScore}%` }}
                />
              </div>
              {(srv.bot_window || srv.night_bots_at) && (
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-amber-300/95">
                  <span className="inline-flex items-center gap-1.5">
                    <BotSkullIcon size={12} className="text-[#d29922]" />
                    Боты на сервере:
                  </span>
                  <span className="font-mono font-semibold">
                    {srv.bot_window || `с ${srv.night_bots_at}`}
                  </span>
                </div>
              )}
            </div>

            {/* 5 Honest Trust Factors + Info Rows */}
            <div className="flex flex-col gap-1.5 text-[10.5px]">
              <div className="flex min-h-8 items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/25 px-2.5 py-1">
                <span className="flex items-center gap-2 text-neutral-400">
                  <span
                    className="bot-dot shrink-0"
                    style={{
                      backgroundColor: bSt === 'fake' ? '#f85149' : bSt === 'possible' ? '#d29922' : '#3fb950',
                    }}
                  />
                  <span>Ники игроков:</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <strong className="text-right text-neutral-100">
                    {bSt === 'fake'
                      ? 'Похожи на накрутку'
                      : bSt === 'possible'
                        ? `Есть боты (${botPct}%)`
                        : 'Обычные игроки'}
                  </strong>
                  {srv.trust_factors && (
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] text-neutral-400">
                      +{srv.trust_factors.players}/25
                    </span>
                  )}
                </span>
              </div>

              <div className="flex min-h-8 items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/25 px-2.5 py-1">
                <span className="flex items-center gap-2 text-neutral-400">
                  <span
                    className="bot-dot shrink-0"
                    style={{
                      backgroundColor:
                        srv.avg_session_min === undefined
                          ? '#71717a'
                          : srv.avg_session_min >= 15
                            ? '#3fb950'
                            : srv.avg_session_min >= 5
                              ? '#d29922'
                              : '#f85149',
                    }}
                  />
                  <span className="inline-flex items-center gap-1">
                    <ClockHudIcon size={11} className="text-neutral-400" />
                    Удержание:
                  </span>
                </span>
                <span className="flex items-center gap-1.5">
                  <strong className="text-right text-neutral-100">
                    {srv.avg_session_min !== undefined
                      ? srv.avg_session_min >= 20
                        ? `~${srv.avg_session_min} мин · задерживаются`
                        : srv.avg_session_min >= 5
                          ? `~${srv.avg_session_min} мин · средняя`
                          : `~${srv.avg_session_min} мин · текучка`
                      : srv.players <= 0
                        ? 'Сервер пуст'
                        : 'Сбор времени'}
                  </strong>
                  {srv.trust_factors && (
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] text-neutral-400">
                      +{srv.trust_factors.retention}/20
                    </span>
                  )}
                </span>
              </div>

              <div className="flex min-h-8 items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/25 px-2.5 py-1">
                <span className="flex items-center gap-2 text-neutral-400">
                  <span
                    className="bot-dot shrink-0"
                    style={{
                      backgroundColor:
                        srv.trust_factors && srv.trust_factors.rhythm === 0
                          ? '#f85149'
                          : recentSpread === null
                            ? '#71717a'
                            : recentSpread >= 2
                              ? '#3fb950'
                              : '#d29922',
                    }}
                  />
                  <span>Суточный ритм:</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <strong className="text-right text-neutral-100">
                    {srv.trust_factors && srv.trust_factors.rhythm === 0
                      ? 'Аномалия (ночной фулл)'
                      : recentSpread === null
                        ? 'Сбор графика'
                        : recentSpread >= 2
                          ? 'Меняется естественно'
                          : 'Стоит на месте'}
                  </strong>
                  {srv.trust_factors && (
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] text-neutral-400">
                      +{srv.trust_factors.rhythm}/20
                    </span>
                  )}
                </span>
              </div>

              <div className="flex min-h-8 items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/25 px-2.5 py-1">
                <span className="flex items-center gap-2 text-neutral-400">
                  <span
                    className="bot-dot shrink-0"
                    style={{
                      backgroundColor:
                        srv.trust_factors && srv.trust_factors.antifake === 0
                          ? '#f85149'
                          : (srv.trust_factors && srv.trust_factors.antifake < 20) || sameName.length > 0
                            ? '#d29922'
                            : '#3fb950',
                    }}
                  />
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheckIcon size={11} className="text-neutral-400" />
                    Фейк-коннекты:
                  </span>
                </span>
                <span className="flex items-center gap-1.5">
                  <strong className="text-right text-neutral-100">
                    {srv.trust_factors && srv.trust_factors.antifake === 0
                      ? 'Риск редиректа / клона'
                      : (srv.trust_factors && srv.trust_factors.antifake < 20) || sameName.length > 0
                        ? 'Есть клоны / высокий порт'
                        : 'Чисто (нет редиректов)'}
                  </strong>
                  {srv.trust_factors && (
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] text-neutral-400">
                      +{srv.trust_factors.antifake}/20
                    </span>
                  )}
                </span>
              </div>

              <div
                className="flex min-h-8 items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/25 px-2.5 py-1"
                title={srv.prev_map ? `Предыдущая: ${srv.prev_map} → ${srv.map}` : undefined}
              >
                <span className="flex min-w-0 items-center gap-2 text-neutral-300">
                  <span
                    className="bot-dot shrink-0"
                    style={{ backgroundColor: isMapUnchanged ? '#71717a' : '#3fb950' }}
                  />
                  <span className="truncate font-medium text-neutral-100">{mapChangedText}</span>
                </span>
                {srv.trust_factors && (
                  <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9.5px] text-neutral-400">
                    +{srv.trust_factors.maps}/15
                  </span>
                )}
              </div>

              {(() => {
                // Build normalized list of monitoring entries from srv.monitorings or fallback srv.source
                const rawKeys = (srv.source || '')
                  .split(',')
                  .map((x) => x.trim().toLowerCase())
                  .filter(Boolean)
                const hasStructured = Array.isArray(srv.monitorings) && srv.monitorings.length > 0
                const monitoringEntries = hasStructured
                  ? srv.monitorings!.map((m) => ({
                      source: m.source.toLowerCase(),
                      label: m.label || sourceLabels[m.source.toLowerCase()] || m.source.toUpperCase(),
                      url: m.url,
                      rank: m.rank,
                      promo: m.promo || [],
                      promo_active: Boolean(m.promo_active || (m.promo && m.promo.length > 0)),
                      promo_first_seen: m.promo_first_seen,
                      promo_last_seen: m.promo_last_seen,
                      promo_label: m.promo_label,
                    }))
                  : rawKeys.map((key) => ({
                      source: key,
                      label: sourceLabels[key] || key.toUpperCase(),
                      url: key === 'gamemonitoring' && srv.gm_id ? `https://gamemonitoring.net/servers/${srv.gm_id}` : undefined,
                      rank: undefined as number | undefined,
                      promo: [] as string[],
                      promo_active: false,
                      promo_first_seen: undefined as string | undefined,
                      promo_last_seen: undefined as string | undefined,
                      promo_label: undefined as string | undefined,
                    }))
                const promoEntries = monitoringEntries.filter((m) => m.promo_active || m.promo.length > 0)

                // Compare server feature tags against allServers rarity
                const FEATURE_LABELS: Record<string, string> = {
                  free_vip: 'Free VIP',
                  vip: 'VIP',
                  skins: 'Скины',
                  parachute: 'Парашют',
                  '1000fps': '1000 FPS / ReHLDS',
                  no_bots: 'Без ботов',
                  girls_vip: 'VIP девушкам',
                  double_jump: '2× прыжок',
                  damager: 'Дамагер',
                  rs: 'ResetScore',
                }
                const srvTags = (srv.auto_tags || []).filter((t) => t in FEATURE_LABELS)
                const totalBase = Math.max(1, allServers.length)
                const featureStats = srvTags.map((tag) => {
                  let count = 0
                  for (const other of allServers) {
                    if (other.auto_tags?.includes(tag)) count += 1
                  }
                  const sharePct = Math.round((count / totalBase) * 100)
                  return { tag, label: FEATURE_LABELS[tag], sharePct, rare: sharePct > 0 && sharePct < 25 }
                })

                const fmtShortDate = (iso?: string) => {
                  if (!iso) return ''
                  const d = new Date(iso)
                  if (Number.isNaN(d.getTime())) return ''
                  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`
                }

                const hasAvgDiff =
                  typeof srv.promo_baseline_avg === 'number' && typeof srv.promo_active_avg === 'number'
                const avgDiff = hasAvgDiff
                  ? Math.round((srv.promo_active_avg! - srv.promo_baseline_avg!) * 10) / 10
                  : 0

                return (
                  <div className="cs-chamfer-sm flex flex-col gap-2 border border-white/10 bg-black/30 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-neutral-300 font-semibold">
                        <span
                          className="bot-dot shrink-0"
                          style={{
                            backgroundColor:
                              promoEntries.length > 0 ? '#d29922' : sourcesList.length > 1 ? '#3fb950' : '#71717a',
                          }}
                        />
                        Мониторинги ({monitoringEntries.length})
                      </span>
                      <div className="cs-chamfer-sm inline-flex border border-white/12 bg-black/40 p-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setMonitoringTab('sites')}
                          className={`cs-chamfer-sm px-2 py-0.5 font-semibold transition ${
                            monitoringTab === 'sites'
                              ? 'bg-white/18 text-white'
                              : 'text-neutral-400 hover:text-neutral-200'
                          }`}
                        >
                          Площадки
                        </button>
                        <button
                          type="button"
                          onClick={() => setMonitoringTab('promo')}
                          className={`cs-chamfer-sm inline-flex items-center gap-1 px-2 py-0.5 font-semibold transition ${
                            monitoringTab === 'promo'
                              ? promoEntries.length > 0
                                ? 'bg-[#d29922]/25 text-[#f2cc60]'
                                : 'bg-white/18 text-white'
                              : 'text-neutral-400 hover:text-neutral-200'
                          }`}
                        >
                          <BoostBoltIcon size={10} className={promoEntries.length > 0 ? 'text-[#3fb950]' : ''} />
                          Буст / VIP
                          {promoEntries.length > 0 && (
                            <span className="ml-0.5 rounded bg-[#3fb950]/25 px-1 font-mono text-[9px] text-[#7ee787]">
                              {promoEntries.length}
                            </span>
                          )}
                        </button>
                      </div>
                    </div>

                    {monitoringTab === 'sites' ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {monitoringEntries.length > 0 ? (
                          monitoringEntries.map((m) => {
                            const hasBoost = m.promo.includes('boost')
                            const hasVip = m.promo.includes('vip')
                            const hasTop = m.promo.includes('top')
                            const chip = (
                              <span
                                className={`cs-chamfer-sm inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] transition ${
                                  hasBoost
                                    ? 'border-[#3fb950]/45 bg-[#3fb950]/12 text-[#b4f1be]'
                                    : hasVip || hasTop
                                      ? 'border-[#d29922]/45 bg-[#d29922]/12 text-[#f2cc60]'
                                      : 'border-white/15 bg-white/[0.05] text-neutral-200'
                                }`}
                              >
                                <span>{m.label}</span>
                                {typeof m.rank === 'number' && m.rank < 9999 && (
                                  <span className="text-[9px] text-neutral-400">#{m.rank}</span>
                                )}
                                {hasBoost && (
                                  <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-[#3fb950]">
                                    <BoostBoltIcon size={9} />
                                    Boost
                                  </span>
                                )}
                                {hasVip && (
                                  <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-[#d29922]">
                                    <VipCrownIcon size={9} />
                                    VIP
                                  </span>
                                )}
                                {!hasBoost && !hasVip && hasTop && (
                                  <span className="text-[9px] font-bold text-[#d29922]">TOP</span>
                                )}
                              </span>
                            )
                            return m.url ? (
                              <a
                                key={m.source}
                                href={m.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:opacity-90"
                                title={`Открыть на ${m.label}`}
                              >
                                {chip}
                              </a>
                            ) : (
                              <span key={m.source}>{chip}</span>
                            )
                          })
                        ) : (
                          <span className="cs-chamfer-sm border border-white/12 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-neutral-400">
                            Локальная база
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5 text-[10.5px]">
                        {promoEntries.length > 0 ? (
                          <>
                            {promoEntries.map((m) => (
                              <div
                                key={m.source}
                                className="cs-chamfer-sm flex items-center justify-between gap-2 border border-white/10 bg-white/[0.04] px-2 py-1"
                              >
                                <span className="inline-flex items-center gap-1.5 font-medium text-neutral-100">
                                  {m.promo.includes('boost') ? (
                                    <BoostBoltIcon size={11} className="text-[#3fb950]" />
                                  ) : (
                                    <VipCrownIcon size={11} className="text-[#d29922]" />
                                  )}
                                  {m.label}
                                  {m.promo_label && (
                                    <span className="font-mono text-[9.5px] text-neutral-300">· {m.promo_label}</span>
                                  )}
                                </span>
                                <span className="font-mono text-[9.5px] text-neutral-400">
                                  {m.promo_first_seen ? `с ${fmtShortDate(m.promo_first_seen)}` : 'активен'}
                                </span>
                              </div>
                            ))}
                            {hasAvgDiff && (
                              <div className="flex items-center justify-between rounded border border-white/8 bg-black/30 px-2 py-1 text-[10px]">
                                <span className="text-neutral-400">Приток онлайна (ср.):</span>
                                <span
                                  className={`font-mono font-bold ${
                                    avgDiff > 0 ? 'text-[#7ee787]' : avgDiff < 0 ? 'text-[#ffa198]' : 'text-neutral-300'
                                  }`}
                                >
                                  {srv.promo_baseline_avg} → {srv.promo_active_avg} ({avgDiff >= 0 ? `+${avgDiff}` : avgDiff})
                                </span>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="cs-chamfer-sm border border-white/8 bg-white/[0.025] px-2.5 py-1.5 text-neutral-400">
                            <span className="font-semibold text-neutral-200">Буст не обнаружен</span>
                            <div className="mt-0.5 text-[9.5px] text-neutral-500">
                              {hasStructured
                                ? 'На найденных площадках платные метки Boost / VIP сейчас не зафиксированы.'
                                : 'Подробные метки Boost / VIP появятся после следующего обновления базы скрапером.'}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {featureStats.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 border-t border-white/8 pt-1.5">
                        <span className="mr-0.5 text-[9.5px] text-neutral-500">Фичи:</span>
                        {featureStats.map((f) => (
                          <span
                            key={f.tag}
                            title={
                              f.rare
                                ? `Редкая фича — есть примерно у ${f.sharePct}% серверов в базе`
                                : `Есть примерно у ${f.sharePct}% серверов в базе`
                            }
                            className={`cs-chamfer-sm border px-1.5 py-0.5 text-[9.5px] font-medium ${
                              f.rare
                                ? 'border-[#3fb950]/45 bg-[#3fb950]/10 text-[#b4f1be]'
                                : 'border-white/10 bg-white/[0.04] text-neutral-300'
                            }`}
                          >
                            {f.label}
                            {f.rare && <span className="ml-1 font-mono text-[8.5px] text-[#7ee787]">{f.sharePct}%</span>}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })()}

              <div className="flex min-h-8 flex-wrap items-center justify-between gap-1.5 rounded-xl border border-white/8 bg-black/25 px-2.5 py-1">
                <span className="flex items-center gap-2 text-neutral-400">
                  <span className="bot-dot shrink-0" style={{ backgroundColor: '#71717a' }} />
                  <span>
                    На этом IP: <strong className="font-mono text-neutral-200">{sameHost.length + 1}</strong> серверов • Клоны:{' '}
                    <strong className="font-mono text-neutral-200">{sameName.length}</strong>
                  </span>
                </span>
                {(sameHost.length > 0 || sameName.length > 0) && (
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    {sameName.slice(0, 2).map((s) => (
                      <button
                        key={`sn-${s.ip}`}
                        type="button"
                        onClick={() => onSelectSimilar(s.ip)}
                        className="rounded-full border border-white/15 bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-neutral-300 hover:border-white/35 hover:text-white"
                        title={`Клон названия: ${s.ip}`}
                      >
                        Клон {s.ip} ({s.players}/{s.max_players})
                      </button>
                    ))}
                    {sameHost.slice(0, 2).map((s) => (
                      <button
                        key={`sh-${s.ip}`}
                        type="button"
                        onClick={() => onSelectSimilar(s.ip)}
                        className="rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-neutral-400 hover:border-white/30 hover:text-white"
                        title={`Тот же IP: ${s.name}`}
                      >
                        :{s.ip.split(':')[1]} ({s.players}/{s.max_players})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {(srv.prime_window || srv.hourly_avg || srv.night_bots_at) && (() => {
                const mskNowHr = (new Date().getUTCHours() + 3) % 24
                const activeHr = inspectedHour !== null ? inspectedHour : mskNowHr
                const seenMask = srv.hourly_seen_mask ?? 0
                const botMask = srv.bot_hours_mask ?? 0
                const hAvg = Array.isArray(srv.hourly_avg) && srv.hourly_avg.length === 24 ? srv.hourly_avg : null
                const maxSlots = srv.max_players || 32
                const isNightAnomalyHr = (hr: number, val: number) =>
                  hr >= 1 && hr <= 5 && val >= Math.max(20, Math.round(maxSlots * 0.72))
                const activeSeen = (seenMask & (1 << activeHr)) !== 0
                const activeVal = hAvg ? Math.round(hAvg[activeHr] ?? 0) : 0
                const activeHasBot = (botMask & (1 << activeHr)) !== 0
                const activeSuspNight = activeSeen && isNightAnomalyHr(activeHr, activeVal)

                const periodStats = hAvg
                  ? [
                      { label: 'Ночь 00–05', hrs: [0, 1, 2, 3, 4, 5] },
                      { label: 'Утро 06–11', hrs: [6, 7, 8, 9, 10, 11] },
                      { label: 'День 12–17', hrs: [12, 13, 14, 15, 16, 17] },
                      { label: 'Вечер 18–23', hrs: [18, 19, 20, 21, 22, 23] },
                    ].map((p) => {
                      const vals = p.hrs.filter((h) => (seenMask & (1 << h)) !== 0).map((h) => hAvg[h] ?? 0)
                      const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null
                      const hasBot = p.hrs.some((h) => (botMask & (1 << h)) !== 0 || ((seenMask & (1 << h)) !== 0 && isNightAnomalyHr(h, hAvg[h] ?? 0)))
                      return { ...p, avg, hasBot }
                    })
                  : []

                return (
                  <div className="flex flex-col gap-2 rounded-xl border border-white/8 bg-black/25 px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-neutral-400">
                        <ClockHudIcon size={12} />
                        Играбельное окно:
                      </span>
                      <strong className="text-right text-neutral-100">
                        {srv.prime_window ? srv.prime_window : 'Сбор профиля'}
                        {srv.obs_days ? ` · ${srv.obs_days} дн.` : ''}
                      </strong>
                    </div>
                    {(srv.online_rise_at || srv.peak_hour_msk !== undefined) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-neutral-400">
                        <span className="inline-flex items-center gap-1">
                          <TrendChartIcon size={11} className="text-[#3fb950]" />
                          {srv.online_rise_at ? `Оживает с ${srv.online_rise_at}` : 'Рост онлайна'}
                        </span>
                        {srv.peak_hour_msk !== undefined && (
                          <span className="font-mono text-neutral-300">
                            пик ~{String(srv.peak_hour_msk).padStart(2, '0')}:00 МСК
                          </span>
                        )}
                      </div>
                    )}

                    {hAvg && (
                      <>
                        <div className="text-[9.5px] text-neutral-400">
                          Средний онлайн по времени суток (из {maxSlots} слотов):
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-center text-[9.5px]">
                          {periodStats.map((ps) => (
                            <div
                              key={ps.label}
                              title={
                                ps.avg !== null
                                  ? `Средний онлайн (${ps.label}): ~${ps.avg} из ${maxSlots} игроков`
                                  : `Нет данных за период ${ps.label}`
                              }
                              className={`rounded-lg border px-1 py-1 ${
                                ps.hasBot
                                  ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                                  : 'border-white/8 bg-white/[0.03] text-neutral-300'
                              }`}
                            >
                              <div className="text-[8.5px] text-neutral-400">{ps.label}</div>
                              <div className="font-mono font-semibold">
                                {ps.avg !== null ? `~${ps.avg}/${maxSlots}` : '—'}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-col gap-1">
                          <div className="flex h-7 items-end gap-[2px]">
                            {hAvg.map((val, hr) => {
                              const seen = (seenMask & (1 << hr)) !== 0
                              const hasBotHr = (botMask & (1 << hr)) !== 0
                              const suspNight = seen && isNightAnomalyHr(hr, val)
                              const maxHr = Math.max(10, ...hAvg)
                              const pct = seen ? Math.max(14, Math.min(100, Math.round((val / maxHr) * 100))) : 10
                              const barColor = !seen
                                ? 'bg-white/10'
                                : hasBotHr || suspNight
                                  ? 'bg-amber-400/85'
                                  : val >= 8
                                    ? 'bg-emerald-400/85'
                                    : 'bg-white/25'
                              return (
                                <button
                                  key={hr}
                                  type="button"
                                  onClick={() => setInspectedHour(hr)}
                                  onMouseEnter={() => setInspectedHour(hr)}
                                  title={`${String(hr).padStart(2, '0')}:00 МСК — ${seen ? `~${Math.round(val)}/${maxSlots} игр.` : 'нет данных'}${hasBotHr ? ` (боты${srv.bot_hour_reasons?.[String(hr)] ? `: ${srv.bot_hour_reasons[String(hr)]}` : ''})` : suspNight ? ' (ночью битком — возможны боты)' : ''}`}
                                  className={`flex-1 cursor-pointer rounded-t-sm transition-all ${barColor} ${
                                    hr === activeHr
                                      ? 'ring-1 ring-white'
                                      : hr === mskNowHr
                                        ? 'ring-1 ring-white/40'
                                        : ''
                                  }`}
                                  style={{ height: `${pct}%` }}
                                />
                              )
                            })}
                          </div>
                          <div className="flex justify-between font-mono text-[9px] text-neutral-500">
                            <span>00:00</span>
                            <span>06:00</span>
                            <span>12:00</span>
                            <span>18:00</span>
                            <span>23:00 МСК</span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg bg-white/[0.03] px-2 py-1 text-[10px]">
                            <span className="font-mono text-neutral-200">
                              {String(activeHr).padStart(2, '0')}:00 МСК:{' '}
                              <strong>{activeSeen ? `~${activeVal}/${maxSlots} игр.` : 'нет данных'}</strong>
                            </span>
                            <span
                              className={
                                !activeSeen
                                  ? 'text-neutral-500'
                                  : activeHasBot
                                    ? 'text-amber-300'
                                    : activeSuspNight
                                      ? 'text-amber-300'
                                      : activeVal >= 8
                                        ? 'text-emerald-300'
                                        : 'text-neutral-400'
                              }
                            >
                              {!activeSeen
                                ? 'ожидание замера'
                                : activeHasBot
                                  ? (
                                    <span className="inline-flex items-center gap-1">
                                      <BotSkullIcon size={11} />
                                      фиксировались боты
                                    </span>
                                  )
                                  : activeSuspNight
                                    ? (
                                      <span className="inline-flex items-center gap-1">
                                        <WarningTriIcon size={11} />
                                        ночью битком (возможны боты)
                                      </span>
                                    )
                                    : activeVal >= 8
                                      ? 'живой онлайн'
                                      : 'мало игроков'}
                            </span>
                            {activeHasBot && srv.bot_hour_reasons?.[String(activeHr)] && (
                              <span className="w-full break-words border-t border-white/8 pt-1 text-[9.5px] text-amber-200/90">
                                Причина: {srv.bot_hour_reasons[String(activeHr)]}
                              </span>
                            )}
                          </div>
                        </div>
                      </>
                    )}

                    {srv.night_bots_at && (
                      <div className="flex items-center justify-between gap-2 border-t border-white/8 pt-1.5 text-[10px]">
                        {srv.night_bots_cleared_at ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-300/90">
                            <MoonIcon size={12} />
                            Ночью были боты (с {srv.night_bots_at}), с {srv.night_bots_cleared_at} — чисто
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-amber-300">
                            <BotSkullIcon size={12} />
                            Ночной режим с ботами (замечено с {srv.night_bots_at})
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>
          </div>
        )
      })()}

      {Array.isArray(srv.top_fraggers) && srv.top_fraggers.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 text-[11px] text-neutral-300">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-200">
              <TrophyHudIcon size={13} className="text-[#d29922]" />
              Топы по фрагам за неделю
            </span>
            <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10px] text-neutral-400">
              {srv.frag_is_test ? 'Тест до Пн 08:00 МСК' : 'Обновление: раз в неделю (Пн 08:00)'}
            </span>
          </div>
          <div className="mb-2 text-[10px] text-neutral-400">
            Сколько убийств (фрагов) игрок настрелял на этом сервере за текущую неделю
          </div>
          <div className="flex flex-col gap-1">
            {srv.top_fraggers.map((tf, idx) => (
              <div
                key={`${tf.name}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/25 px-2.5 py-1.5 text-[10.5px]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`w-4 shrink-0 text-center font-mono font-bold ${
                      idx === 0
                        ? 'text-amber-300'
                        : idx === 1
                          ? 'text-neutral-200'
                          : idx === 2
                            ? 'text-amber-600'
                            : 'text-neutral-500'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-medium text-neutral-100">{tf.name}</div>
                    {tf.best_map && (
                      <div className="truncate font-mono text-[9.5px] text-neutral-500">
                        {tf.maps > 1 ? `карт за неделю: ${tf.maps} · ` : ''}лучшая: {tf.best_map} ({tf.best_frags ?? tf.frags} фр.)
                      </div>
                    )}
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-white/12 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] font-semibold text-neutral-100">
                  {tf.frags} фр.
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom: Sleek GlassSlideToConfirm + Copy connect */}
      <div className="flex flex-col gap-2">
        <GlassSlideToConfirm
          key={srv.ip}
          size="md"
          hint
          shimmer
          pendingLabel="Запуск..."
          successLabel="Готово!"
          resetAfter={1800}
          fillClassName="bg-white/25 text-white"
          onConfirm={handleActionConnect}
          className="w-full"
        >
          Свайпни для входа
        </GlassSlideToConfirm>
        <button
          type="button"
          data-glass-pick=""
          onClick={() => void handleCopy()}
          className="cs-chamfer-sm inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 border border-white/15 bg-white/10 px-4 text-sm font-semibold text-white outline-none transition-[background-color,transform] duration-150 select-none hover:bg-white/15 active:scale-[0.97]"
        >
          <CopyClipIcon size={14} className="text-neutral-300" />
          <span className="truncate font-mono text-[12.5px] sm:text-[13px]">
            Скопировать connect {srv.ip}
          </span>
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const [servers, setServers] = useState<ServerItem[]>([])
  const [updatedAt, setUpdatedAt] = useState<string>('')
  const [nowTick, setNowTick] = useState<number>(() => Date.now())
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
  const [hiddenIps, setHiddenIps] = useState<string[]>(loadHiddenIps)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('filters')
  const [embedServer, setEmbedServer] = useState<ServerItem | null>(null)
  const [recentServers, setRecentServers] = useState<RecentServerEntry[]>(loadRecentServers)
  const [watchlistNicks, setWatchlistNicks] = useState<string[]>(loadWatchlistNicks)
  const [selectedMode, setSelectedMode] = useState<ModeId | null>(null)
  const [activePage, setActivePage] = useState<ActivePage>('servers')
  const [appMode, setAppMode] = useState<'servers' | 'models'>('servers')
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponCategory | null>(null)
  const [isTurbo, setIsTurbo] = useState(false)
  const [hasInteracted, setHasInteracted] = useState<boolean>(() =>
    window.location.hash.startsWith('#server='),
  )
  const [sessionSeed, setSessionSeed] = useState<number>(() => Math.floor(Math.random() * 0xffffffff))
  const [randomFlashKey, setRandomFlashKey] = useState<number>(0)
  const prevWatchHitsRef = useRef<Set<string>>(new Set())

  const toolbarRef = useRef<HTMLDivElement | null>(null)
  const inspectorWrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 820px), (max-height: 650px)')
    const sync = () => setIsTurbo(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const effectiveReduceMotion = settings.reduceMotion || isTurbo

  const fetchServersBase = useCallback(async (showToastMsg = false) => {
    setRefreshing(true)
    const base = import.meta.env.BASE_URL || './'
    const localUrl = `${base}servers.json`
    const remoteUrl = 'https://raw.githubusercontent.com/OneZelAO/CSmonitoring/main/servers.json'
    type Payload = { servers?: ServerItem[]; updated_at?: string }

    const parseTimestamp = (p?: Payload | null) => {
      if (!p?.updated_at) return 0
      const parsed = Date.parse(p.updated_at)
      return Number.isNaN(parsed) ? 0 : parsed
    }

    const applyPayload = (data: Payload, toastAfter = false) => {
      const list: ServerItem[] = Array.isArray(data.servers) ? data.servers : []
      setServers(list)
      setUpdatedAt(data.updated_at || '')
      setNowTick(Date.now())
      setLoadError('')
      if (toastAfter) {
        toast.success({ title: 'База обновлена', description: `Серверов: ${list.length}` })
      }
    }

    try {
      if (showToastMsg) {
        // Manual refresh: fetch latest from GitHub first, fall back to local
        let data: Payload | null = null
        try {
          const r = await fetch(`${remoteUrl}?t=${Date.now()}`, { cache: 'no-store' })
          if (r.ok) data = (await r.json()) as Payload
        } catch {
          // ignore network error and fall back
        }
        if (!data || !Array.isArray(data.servers)) {
          const rLocal = await fetch(localUrl, { cache: 'default' })
          if (rLocal.ok) data = (await rLocal.json()) as Payload
        }
        if (!data || !Array.isArray(data.servers)) throw new Error('No valid servers.json payload')
        applyPayload(data, true)
      } else {
        // Initial / background load: stale-while-revalidate (local first for instant paint)
        let localData: Payload | null = null
        try {
          const rLocal = await fetch(localUrl, { cache: 'default' })
          if (rLocal.ok) {
            const parsed = (await rLocal.json()) as Payload
            if (Array.isArray(parsed.servers)) {
              localData = parsed
              applyPayload(parsed, false)
            }
          }
        } catch {
          // continue to remote fetch
        }

        // Background revalidate from GitHub (only apply if newer or local failed)
        try {
          const rRemote = await fetch(remoteUrl, { cache: 'no-cache' })
          if (rRemote.ok) {
            const remoteData = (await rRemote.json()) as Payload
            if (Array.isArray(remoteData.servers)) {
              if (!localData || parseTimestamp(remoteData) > parseTimestamp(localData)) {
                applyPayload(remoteData, false)
              }
              return
            }
          }
        } catch {
          // keep localData if available
        }

        if (!localData) throw new Error('No valid servers.json payload')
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
    }
    const poll = window.setInterval(() => {
      void fetchServersBase(false)
    }, 90000)
    const ageTimer = window.setInterval(() => {
      setNowTick(Date.now())
    }, 30000)
    return () => {
      window.clearInterval(poll)
      window.clearInterval(ageTimer)
    }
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

  const favSet = useMemo(() => new Set(favorites), [favorites])
  const hiddenIpSet = useMemo(() => new Set(hiddenIps), [hiddenIps])

  const toggleHideIp = useCallback((ip: string) => {
    setHiddenIps((prev) => {
      const exists = prev.includes(ip)
      const next = exists ? prev.filter((x) => x !== ip) : [...prev, ip]
      try {
        localStorage.setItem('cs_monitor_hidden_ips_v1', JSON.stringify(next))
      } catch {}
      toast.success({ title: exists ? 'Сервер возвращён в список' : 'Сервер скрыт (личный чёрный список)', description: ip })
      return next
    })
  }, [])
  const queryRaw = deferredQuery.trim().toLowerCase()
  const tokens = useMemo(() => queryRaw.split(/\s+/).filter(Boolean), [queryRaw])

  const orderMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of servers) {
      map.set(s.ip, hashSeedIp(sessionSeed, s.ip))
    }
    return map
  }, [servers, sessionSeed])

  const totalOnline = useMemo(
    () => servers.reduce((sum, s) => sum + (Number(s.players) || 0), 0),
    [servers],
  )

  const matches = useMemo(() => {
    const filtered = servers.filter((srv) => {
      if (hiddenIpSet.has(srv.ip)) return false
      if (!matchesCountryTab(srv.country, countryTab, srv.ip, favSet)) return false
      if (!matchesMode(srv, selectedMode)) return false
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
      if (settings.sortBy === 'players') {
        if (b.srv.players !== a.srv.players) return b.srv.players - a.srv.players
      } else if (settings.sortBy === 'slots') {
        const freeA = Math.max(0, (a.srv.max_players || 0) - a.srv.players)
        const freeB = Math.max(0, (b.srv.max_players || 0) - b.srv.players)
        if (freeB !== freeA) return freeB - freeA
      } else {
        if (tokens.length > 0 && b.score !== a.score) return b.score - a.score
        const tierDiff = getServerTier(a.srv) - getServerTier(b.srv)
        if (tierDiff !== 0) return tierDiff
      }
      return (orderMap.get(a.srv.ip) ?? 0) - (orderMap.get(b.srv.ip) ?? 0)
    })

    return scored
  }, [servers, orderMap, countryTab, favSet, hiddenIpSet, selectedMode, settings.hideEmpty, settings.hideFull, settings.hideBotsMode, settings.minPlayers, settings.sortBy, queryRaw, tokens])

  const visibleMatches = useMemo(() => matches.slice(0, visibleLimit), [matches, visibleLimit])

  const selectedMatch = useMemo(() => {
    if (!matches.length) return null
    return matches.find((m) => m.srv.ip === selectedIp) || matches[0]
  }, [matches, selectedIp])

  const similarServers = useMemo(() => {
    if (!selectedMatch) return []
    return findSimilarServers(selectedMatch.srv, servers, orderMap, 3)
  }, [selectedMatch, servers, orderMap])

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
      toast.error({ title: 'Избранное пусто', description: 'Отметьте серверы звёздочкой' })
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
      if (settingsOpen || mobileInspectorOpen || activePage !== 'servers') return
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
  }, [visibleMatches, selectedMatch, settingsOpen, mobileInspectorOpen, activePage])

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

  const handleQuickConnect = useCallback((srv: ServerItem) => {
    recordRecent(srv)
    window.location.href = `steam://connect/${encodeURIComponent(srv.ip)}`
    toast.success({ title: 'Подключение через Steam', description: srv.ip })
  }, [recordRecent])

  const handleFilterCountry = useCallback((country: string) => {
    const upper = country.toUpperCase()
    const mapped: CountryTab =
      upper === 'RU' || upper === 'UA' || upper === 'BY' || upper === 'KZ'
        ? upper
        : upper === 'UZ' || upper === 'KG' || upper === 'TJ'
          ? 'ASIA'
          : 'ALL'
    setCountryTab((prev) => (prev === mapped ? 'ALL' : mapped))
  }, [])

  const handleFilterMap = useCallback((mapName: string) => {
    if (!mapName || mapName === 'unknown') return
    setHasInteracted(true)
    setSelectedMode(null)
    setCountryTab('ALL')
    setQuery(mapName)
    if (activePage !== 'servers') setActivePage('servers')
  }, [activePage])

  const handleRandomServer = useCallback(() => {
    const pool = matches.filter(({ srv }) => {
      const isFake = Boolean(srv.fake_bots || srv.bot_status === 'fake')
      return !isFake && srv.players > 0 && (srv.max_players === 0 || srv.players < srv.max_players)
    })
    const candidates = pool.length > 0 ? pool : matches
    if (!candidates.length) return
    const nonSame = candidates.filter((c) => c.srv.ip !== selectedIp)
    const finalPool = nonSame.length > 0 ? nonSame : candidates
    const pick = finalPool[Math.floor(Math.random() * finalPool.length)].srv

    setHasInteracted(true)
    setSelectedIp(pick.ip)
    setRandomFlashKey((k) => k + 1)
    if (activePage !== 'servers') setActivePage('servers')
    if (window.innerWidth < 900) setMobileInspectorOpen(true)
    toast.success({ title: 'Случайный сервер', description: `${pick.name} (${pick.players}/${pick.max_players})` })

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const rowEl = document.querySelector(`.cmd-row[data-ip="${CSS.escape(pick.ip)}"]`) as HTMLElement | null
        rowEl?.scrollIntoView({ block: 'center' })
      })
    })
  }, [matches, activePage, selectedIp])

  const isStartScreen =
    appMode === 'servers' &&
    activePage === 'servers' &&
    !hasInteracted &&
    !query.trim() &&
    selectedMode === null &&
    countryTab === 'ALL'

  const isModelsStartScreen =
    appMode === 'models' && selectedWeapon === null && !query.trim()

  return (
    <div className={effectiveReduceMotion ? 'reduce-motion' : ''}>
      <GlassToaster side="bottom" align="center" />

      <div className="scroll-progress" aria-hidden="true" />
      <div className="bg-ambient" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1260px] flex-col gap-4 overflow-x-hidden px-3 pt-4 pb-32 sm:px-5 sm:pt-6 sm:pb-24">
        {/* Top-right Liquid Glass Stats Card + Settings */}
        {appMode === 'servers' && (
        <div className="flex items-start justify-end gap-2.5">
          <div className="relative flex-1 sm:flex-none">
            <div className="cs-glass-card relative z-10 w-full px-4 py-2.5 text-xs text-neutral-100 sm:min-w-[275px]">
              {loadError ? (
                <div className="text-[11px] text-neutral-400">{loadError}</div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-neutral-300">
                      База:{' '}
                      <GlassCounter value={servers.length} follow className="font-mono font-semibold text-white" />
                      {' '}серверов
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-neutral-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#3fb950] shadow-[0_0_6px_rgba(63,185,80,0.8)]" />
                      Онлайн:{' '}
                      <GlassCounter value={totalOnline} follow className="font-mono font-semibold text-white" />
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-300/80" title={formatFullDateTime(updatedAt)}>
                    Обновлено {formatTimeHHMM(updatedAt)}
                    {updatedAt ? ` (${formatRelativeAge(updatedAt, nowTick)})` : ''}
                  </div>
                  <a
                    href="./MasterServers.vdf"
                    download="MasterServers.vdf"
                    className="cs-chamfer-sm inline-flex w-fit items-center gap-1.5 border border-[#3fb950]/35 bg-[#3fb950]/12 px-2.5 py-0.5 text-[11px] font-medium text-neutral-100 transition hover:border-[#3fb950]/65 hover:bg-[#3fb950]/22"
                  >
                    <DownloadVdfIcon size={12} className="text-[#3fb950]" />
                    Чистый мастер-сервер (.vdf)
                  </a>
                </div>
              )}
            </div>
          </div>
          <GlassButton
            size="sm"
            material="clear"
            className={`relative z-10 shrink-0 ${
              settings.hideEmpty || settings.hideFull || settings.hideBotsMode !== 'off' || settings.minPlayers > 0
                ? 'border-[#3fb950]/60 bg-[#3fb950]/18 text-white'
                : 'text-neutral-300'
            }`}
            onClick={() => setSettingsOpen(true)}
            title="Настройки, страна и фильтры"
            aria-label="Настройки, страна и фильтры"
          >
            <GearHudIcon size={15} />
          </GlassButton>
        </div>
        )}

        {/* 1. Floating Search-First Hero (Centered Start Screen -> Top Bar on Action) */}
        <div
          className={`relative isolate flex flex-col items-center gap-3 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isStartScreen || isModelsStartScreen ? 'my-auto pb-12' : ''
          }`}
        >
          <CardWeaponGlow />
          {/* Clickable Liquid Glass Logo -> Home */}
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setSelectedMode(null)
              setCountryTab('ALL')
              setSelectedIp('')
              setMobileInspectorOpen(false)
              setHasInteracted(false)
              setActivePage('servers')
              setSessionSeed(Math.floor(Math.random() * 0xffffffff))
              if (window.location.hash) {
                window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
              }
            }}
            className={`cs-chamfer-sm group flex items-center gap-2.5 border border-white/18 bg-white/[0.06] text-white backdrop-blur-[8px] transition-[border-color,background-color,transform] duration-200 hover:border-white/38 hover:bg-white/[0.1] active:scale-[0.98] ${
              isStartScreen
                ? 'mb-1 px-4 py-2'
                : 'px-3 py-1'
            }`}
            title="На главную"
          >
            <span
              className={`cs-chamfer-sm flex shrink-0 items-center justify-center border border-[#3fb950]/45 bg-[#3fb950]/14 text-[#3fb950] transition-transform duration-200 group-hover:scale-105 ${
                isStartScreen ? 'h-7 w-7' : 'h-5 w-5'
              }`}
            >
              <CrosshairIcon size={isStartScreen ? 16 : 12} />
            </span>
            <span
              className={`font-extrabold tracking-[0.16em] text-white/95 transition-all duration-300 ${
                isStartScreen ? 'text-sm sm:text-base' : 'text-xs'
              }`}
            >
              CS 1.6 <span className="font-semibold text-neutral-300">MONITORING</span>
            </span>
          </button>

          {/* Centered Search Pill + Random Server Button */}
          <div className="flex w-full max-w-[740px] flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center">
            <div
              ref={toolbarRef}
              className="cs-glass-input relative flex h-12 min-h-12 w-full shrink-0 min-w-0 items-center gap-3 px-4 sm:w-auto sm:flex-1 sm:px-5 text-sm text-white transition-[border-color]"
            >
              <span className="relative z-10 flex shrink-0 items-center text-neutral-300">
                <SearchIcon />
              </span>
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  const val = e.target.value
                  setQuery(val)
                  if (appMode === 'servers') {
                    if (val.trim()) setHasInteracted(true)
                    if (activePage !== 'servers') setActivePage('servers')
                  }
                }}
                placeholder={
                  appMode === 'models'
                    ? 'Поиск моделей оружия (название, автор)...'
                    : 'Впиши название, карту, режим или @ник_друга...'
                }
                className="relative z-10 h-full min-w-0 flex-1 bg-transparent text-sm font-medium text-white outline-none placeholder:font-normal placeholder:text-neutral-400"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Очистить"
                  onClick={() => {
                    setQuery('')
                    if (appMode === 'servers' && selectedMode === null && countryTab === 'ALL') {
                      setHasInteracted(false)
                    }
                  }}
                  className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs text-neutral-200 hover:bg-white/30 hover:text-white"
                >
                  ×
                </button>
              )}

              {/* Mode switch (рубильник) inside search bar on the right */}
              <div
                role="group"
                aria-label="Переключатель режима: Серверы или Модели"
                className="relative z-10 ml-1 flex shrink-0 items-center rounded-full border border-white/15 bg-black/45 p-0.5 text-[11px]"
              >
                <button
                  type="button"
                  onClick={() => {
                    setAppMode('servers')
                    setQuery('')
                  }}
                  className={`rounded-full px-2.5 py-1 font-medium transition ${
                    appMode === 'servers'
                      ? 'bg-white text-neutral-950 shadow-sm'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  Серверы
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAppMode('models')
                    setQuery('')
                    setSelectedWeapon(null)
                  }}
                  className={`rounded-full px-2.5 py-1 font-medium transition ${
                    appMode === 'models'
                      ? 'bg-[#3fb950] text-neutral-950 font-semibold shadow-sm'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  Модели
                </button>
              </div>
            </div>

            {appMode === 'servers' && (
              <GlassButton
                size="lg"
                material="clear"
                className="shrink-0 justify-center border border-[#3fb950]/45 bg-[#3fb950]/14 font-semibold text-white hover:border-[#3fb950]/75 hover:bg-[#3fb950]/24"
                onClick={handleRandomServer}
                title="Случайный живой сервер"
              >
                <DiceIcon size={15} className="text-[#3fb950]" />
                Случайный сервер
              </GlassButton>
            )}
          </div>

          {/* 5 Weapon Silhouette Buttons (models mode, left-to-right under search bar) */}
          {appMode === 'models' && (
            <div className="flex w-full max-w-[700px] flex-wrap items-center justify-center gap-2 pt-1">
              {WEAPON_CATEGORIES.map((w) => {
                const isActive = selectedWeapon === w.key
                return (
                  <button
                    key={w.key}
                    type="button"
                    title={w.label}
                    aria-label={w.label}
                    aria-pressed={isActive}
                    onClick={() => setSelectedWeapon((prev) => (prev === w.key ? null : w.key))}
                    className={`flex h-11 min-w-[68px] items-center justify-center rounded-xl border px-3.5 transition ${
                      isActive
                        ? 'border-[#3fb950] bg-[#3fb950]/20 text-white shadow-[0_0_16px_rgba(63,185,80,0.28)]'
                        : 'border-white/15 bg-white/[0.05] text-neutral-300 hover:border-white/35 hover:bg-white/[0.1] hover:text-white'
                    }`}
                  >
                    {w.key === 'deagle' && <DeagleIcon size={20} />}
                    {w.key === 'm4a1' && <M4a1Icon size={20} />}
                    {w.key === 'usp' && <UspIcon size={20} />}
                    {w.key === 'ak47' && <Ak47Icon size={20} />}
                    {w.key === 'c4' && <C4Icon size={20} />}
                  </button>
                )
              })}
            </div>
          )}

          {/* Centered Search Hints (desktop/tablet) */}
          {appMode === 'servers' && (
          <div className="hidden flex-wrap items-center justify-center gap-1.5 text-[11px] text-neutral-400 sm:flex">
            <span>Попробуй:</span>
            {[
              { label: '@ник_друга', val: '@', focusOnly: true },
              { label: 'de_dust2', val: 'de_dust2', focusOnly: false },
              { label: 'паблик', val: 'паблик', focusOnly: false },
              { label: 'ксдм', val: 'csdm', focusOnly: false },
              { label: '27015', val: '27015', focusOnly: false },
            ].map((hint) => (
              <button
                key={hint.label}
                type="button"
                onClick={() => {
                  setHasInteracted(true)
                  if (activePage !== 'servers') setActivePage('servers')
                  if (hint.focusOnly) {
                    setQuery('@')
                    toolbarRef.current?.querySelector('input')?.focus()
                  } else {
                    toggleChip(hint.val)
                  }
                }}
                className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] text-neutral-300 transition hover:border-white/35 hover:text-white"
              >
                {hint.label}
              </button>
            ))}
          </div>
          )}

          {/* Direct Mode Pills: single row, narrower than the 740px search bar */}
          {appMode === 'servers' && activePage === 'servers' && (
            <div className="no-scrollbar flex w-full max-w-[700px] flex-nowrap items-center justify-start gap-1 overflow-x-auto pb-0.5 sm:justify-center">
              <button
                type="button"
                onClick={() => {
                  setHasInteracted(true)
                  setSelectedMode(null)
                  if (countryTab === 'FAV') setCountryTab('ALL')
                }}
                className={`cs-chamfer-sm shrink-0 px-2.5 py-1 text-[11px] font-semibold transition sm:px-2 sm:text-[10.5px] ${
                  !isStartScreen && selectedMode === null && countryTab !== 'FAV'
                    ? 'bg-white text-neutral-950'
                    : 'border border-white/15 bg-white/[0.06] text-neutral-300 hover:border-white/32 hover:text-white'
                }`}
              >
                Все
              </button>
              {CS_MODES.map((mode) => {
                const activeMode = selectedMode === mode.id
                const modeIcon =
                  mode.id === 'public' ? <Ak47Icon size={10} /> :
                  mode.id === 'classic' ? <M4a1Icon size={10} /> :
                  mode.id === 'awp' ? <AwpIcon size={10} /> :
                  mode.id === 'knife' ? <KnifeIcon size={10} /> :
                  mode.id === 'csdm' ? <DeagleIcon size={10} /> :
                  mode.id === 'gungame' ? <GrenadeIcon size={11} /> :
                  null
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setHasInteracted(true)
                      if (countryTab === 'FAV') setCountryTab('ALL')
                      setSelectedMode(activeMode ? null : mode.id)
                    }}
                    className={`cs-chamfer-sm inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium transition sm:px-2.5 sm:text-[10.5px] ${
                      activeMode
                        ? 'bg-white text-neutral-950 font-semibold'
                        : 'border border-white/15 bg-white/[0.06] text-neutral-300 hover:border-white/32 hover:text-white'
                    }`}
                  >
                    {modeIcon && <span className={activeMode ? 'text-neutral-900' : 'text-neutral-300/90'}>{modeIcon}</span>}
                    {mode.label}
                  </button>
                )
              })}
              <button
                type="button"
                onClick={() => {
                  setHasInteracted(true)
                  setSelectedMode(null)
                  setCountryTab((prev) => (prev === 'FAV' ? 'ALL' : 'FAV'))
                }}
                className={`cs-chamfer-sm inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium transition sm:px-2.5 sm:text-[10.5px] ${
                  countryTab === 'FAV'
                    ? 'bg-[#d29922]/25 border border-[#d29922]/70 text-white font-semibold'
                    : 'border border-white/15 bg-white/[0.06] text-neutral-300 hover:border-[#d29922]/45 hover:text-white'
                }`}
              >
                <StarBadgeIcon size={11} filled={countryTab === 'FAV'} className="text-[#d29922]" />
                Избранное
              </button>
            </div>
          )}

          {/* Honest Random LiquidGlass pill (decorative, non-interactive) */}
          {appMode === 'servers' && activePage === 'servers' && (
            <div className="mt-1 flex justify-center">
              <GlassButton
                size="sm"
                material="clear"
                tabIndex={-1}
                aria-hidden="true"
                className="pointer-events-none h-auto max-w-full select-none whitespace-normal rounded-full px-3.5 py-1.5 text-center text-[11px] font-medium text-neutral-300"
              >
                <span>Честный рандом · без купленных топов · порядок обновляется при каждом заходе</span>
              </GlassButton>
            </div>
          )}
        </div>

        {appMode === 'models' && (
          <ModelsGallery selectedWeapon={selectedWeapon} query={query} />
        )}

        {appMode === 'servers' && !isStartScreen && (
        <div className="flex flex-col gap-3">

        {activePage === 'pulse' ? (
          <PulseView
            servers={servers}
            onFilterByMap={(mapName) => {
              setQuery(mapName)
              setActivePage('servers')
            }}
          />
        ) : activePage === 'friends' ? (
          <WatchlistView
            watchlistNicks={watchlistNicks}
            watchlistHits={watchlistHits}
            recentServers={recentServers}
            onAddNick={(n) =>
              setWatchlistNicks((prev) =>
                prev.some((x) => x.toLowerCase() === n.toLowerCase()) ? prev : [...prev, n],
              )
            }
            onRemoveNick={(n) => setWatchlistNicks((prev) => prev.filter((x) => x !== n))}
            onSelectServer={(ip) => {
              handleSelectServer(ip)
              setActivePage('servers')
            }}
            onClearRecent={() => {
              setRecentServers([])
              try {
                localStorage.removeItem('csmon:v1:recent')
              } catch {}
            }}
          />
        ) : activePage === 'guide' ? (
          <GuideView />
        ) : (
          <>

        {/* Active Click-Filter Bar (only when country, mode, or query filter is active) */}
        {(countryTab !== 'ALL' && countryTab !== 'FAV') || selectedMode !== null || query.trim() ? (
          <div className="flex flex-wrap items-center justify-center gap-1.5 px-1 text-[11px]">
            {selectedMode !== null && (
              <button
                type="button"
                onClick={() => setSelectedMode(null)}
                className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-white hover:bg-white/20"
              >
                <span>Режим: {CS_MODES.find((m) => m.id === selectedMode)?.label}</span>
                <span className="text-neutral-400">×</span>
              </button>
            )}
            {countryTab !== 'ALL' && countryTab !== 'FAV' && (
              <button
                type="button"
                onClick={() => setCountryTab('ALL')}
                className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-white hover:bg-white/20"
              >
                <span>Страна: {countryTab}</span>
                <span className="text-neutral-400">×</span>
              </button>
            )}
            {query.trim() && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-white hover:bg-white/20"
              >
                <span>Поиск: {query.trim()}</span>
                <span className="text-neutral-400">×</span>
              </button>
            )}
          </div>
        ) : null}

        {/* 2. Master-Detail Split-View (immediately visible above the fold) */}
        {matches.length === 0 ? (
          <div className="glass-toolbar flex flex-col items-center gap-3 rounded-3xl p-10 text-center text-sm text-neutral-400">
            <span>{loadError || 'По выбранным фильтрам серверы не найдены.'}</span>
            {!loadError && (
              <GlassButton
                size="sm"
                material="clear"
                className="tactile-press border border-white/25 bg-white/10 text-xs text-white"
                onClick={() => {
                  setQuery('')
                  setSelectedMode(null)
                  setCountryTab('ALL')
                  setSettings((s) => ({
                    ...s,
                    hideEmpty: false,
                    hideFull: false,
                    hideBotsMode: 'off',
                    minPlayers: 0,
                  }))
                }}
              >
                Сбросить фильтры и поиск
              </GlassButton>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 min-[900px]:grid-cols-[1.45fr_1fr]">
            {/* Left: High-Density Command List */}
            <div className="flex flex-col gap-2.5">
              <div className="cmd-list-wrap overflow-hidden rounded-2xl">
                <div className="grid grid-cols-[14px_36px_1fr_58px_26px_26px] items-center gap-2.5 border-b border-white/10 bg-white/[0.03] px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-neutral-400 max-[900px]:grid-cols-[12px_32px_1fr_54px_26px_26px] max-[900px]:gap-2 max-[900px]:px-2.5">
                  <span />
                  <span className="text-center">Стр</span>
                  <span>Сервер</span>
                  <span className="text-right">Игроки</span>
                  <span />
                  <span />
                </div>

                <div>
                  {visibleMatches.map(({ srv, matchedPlayers }) => (
                    <CommandRow
                      key={srv.ip}
                      srv={srv}
                      nowTick={nowTick}
                      isSelected={selectedMatch?.srv.ip === srv.ip}
                      isFav={favSet.has(srv.ip)}
                      matchedPlayers={matchedPlayers}
                      onSelect={handleSelectServer}
                      onToggleFav={toggleFavorite}
                      onQuickConnect={handleQuickConnect}
                      onFilterCountry={handleFilterCountry}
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

            {/* Right: Sticky Official GlassCard Inspector Pane + Description Card (Desktop >= 900px) */}
            {selectedMatch && (
              <div
                ref={inspectorWrapRef}
                key={`insp-flash-${randomFlashKey}`}
                className={`sticky top-4 hidden flex-col gap-3 rounded-3xl min-[900px]:flex ${
                  randomFlashKey > 0 ? 'random-server-glow' : ''
                }`}
              >
                <GlassCard material="clear" className="rounded-3xl p-4">
                  <GlassSwap>
                    <ServerInspectorContent
                      key={selectedMatch.srv.ip}
                      srv={selectedMatch.srv}
                      allServers={servers}
                      matchedTags={selectedMatch.matchedTags}
                      matchedPlayers={selectedMatch.matchedPlayers}
                      similarServers={similarServers}
                      isFav={favSet.has(selectedMatch.srv.ip)}
                      isHiddenIp={hiddenIpSet.has(selectedMatch.srv.ip)}
                      reduceMotion={effectiveReduceMotion}
                      onToggleFav={toggleFavorite}
                      onToggleHideIp={toggleHideIp}
                      onSelectSimilar={handleSelectServer}
                      onOpenEmbed={setEmbedServer}
                      onRecordRecent={recordRecent}
                      onFilterCountry={handleFilterCountry}
                      onFilterMap={handleFilterMap}
                      onToggleTag={toggleChip}
                    />
                  </GlassSwap>
                </GlassCard>
                <ServerDescriptionCard srv={selectedMatch.srv} />
              </div>
            )}
          </div>
        )}
          </>
        )}
        </div>
        )}

        <footer className="mt-auto flex items-center justify-center pt-2 text-center text-[11px] text-neutral-500">
          <a
            href={buildAddServerIssueUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="border-b border-dashed border-neutral-600 text-neutral-400 hover:border-white hover:text-white"
          >
            + Добавить сервер
          </a>
        </footer>
      </div>

      {/* Floating Bottom GlassDock Navigation */}
      {appMode === 'servers' && (
      <nav
        aria-label="Основная навигация"
        className="pointer-events-none fixed inset-x-0 bottom-3 z-50 flex justify-center px-2"
      >
        <div className="pointer-events-auto w-fit max-w-[calc(100vw-1rem)] overflow-visible shadow-[0_14px_36px_rgba(0,0,0,0.55)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <GlassTabs
            aria-label="Разделы мониторинга"
            size="sm"
            options={[
              {
                value: 'servers',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <ServerStackIcon size={13} />
                    Серверы
                  </span>
                ),
              },
              {
                value: 'pulse',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <TrendChartIcon size={13} />
                    Пульс
                  </span>
                ),
              },
              {
                value: 'friends',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <SquadIcon size={13} />
                    {watchlistHits.length > 0 ? `Друзья (${watchlistHits.length})` : 'Друзья'}
                  </span>
                ),
              },
              {
                value: 'guide',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <ManualBookIcon size={13} />
                    Гайд
                  </span>
                ),
              },
            ]}
            value={activePage}
            onValueChange={setActivePage}
            highlightClassName="bg-white/16 border border-[#3fb950]/50 text-white font-semibold"
            className="whitespace-nowrap text-[11px] text-neutral-300 sm:text-xs"
          />
        </div>
      </nav>
      )}

      {/* Mobile / Steam Overlay Inspector Drawer (< 900px) */}
      <GlassDialog open={mobileInspectorOpen && Boolean(selectedMatch)} onOpenChange={setMobileInspectorOpen}>
        <GlassDialogContent className="max-h-[88dvh] w-[calc(100vw-1.5rem)] max-w-md overflow-y-auto p-4 text-neutral-100">
          {selectedMatch && (
            <div className="flex flex-col gap-3">
              <ServerInspectorContent
                srv={selectedMatch.srv}
                allServers={servers}
                matchedTags={selectedMatch.matchedTags}
                matchedPlayers={selectedMatch.matchedPlayers}
                similarServers={similarServers}
                isFav={favSet.has(selectedMatch.srv.ip)}
                isHiddenIp={hiddenIpSet.has(selectedMatch.srv.ip)}
                reduceMotion={effectiveReduceMotion}
                onToggleFav={toggleFavorite}
                onToggleHideIp={toggleHideIp}
                onSelectSimilar={handleSelectServer}
                onOpenEmbed={(s) => {
                  setMobileInspectorOpen(false)
                  setEmbedServer(s)
                }}
                onRecordRecent={recordRecent}
                onFilterCountry={(c) => {
                  setMobileInspectorOpen(false)
                  handleFilterCountry(c)
                }}
                onFilterMap={(m) => {
                  setMobileInspectorOpen(false)
                  handleFilterMap(m)
                }}
                onToggleTag={(t) => {
                  setMobileInspectorOpen(false)
                  toggleChip(t)
                }}
              />
              <ServerDescriptionCard srv={selectedMatch.srv} />
            </div>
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
                <div className="mb-2 text-xs font-semibold text-neutral-300">Страна</div>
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
              </div>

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
                      sortBy: 'random',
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
                <StarBadgeIcon size={13} filled className="text-[#d29922]" />
                Экспорт избранного (.vdf)
              </GlassButton>

              <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
                <GlassButton
                  size="sm"
                  material="clear"
                  className="tactile-press justify-center text-neutral-200"
                  onClick={() => {
                    setSettingsOpen(false)
                    setActivePage('pulse')
                  }}
                >
                  <TrendChartIcon size={13} />
                  Пульс
                </GlassButton>
                <GlassButton
                  size="sm"
                  material="clear"
                  className="tactile-press justify-center text-neutral-200"
                  onClick={() => {
                    setSettingsOpen(false)
                    setActivePage('guide')
                  }}
                >
                  <ManualBookIcon size={13} />
                  Гайд
                </GlassButton>
                <a
                  href={buildAddServerIssueUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-neutral-200 hover:border-white/35 hover:text-white"
                >
                  + Сервер
                </a>
              </div>
            </div>
          )}

          <GlassDialogFooter>
            <GlassDialogClose>Готово</GlassDialogClose>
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
    </div>
  )
}
