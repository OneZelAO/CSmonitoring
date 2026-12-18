import type { ServerItem } from '../search'

export interface RecentServerEntry {
  ip: string
  name: string
  map: string
  visitedAt: number
}

export type ModeId =
  | 'public'
  | 'classic'
  | 'zombie'
  | 'csdm'
  | 'awp'
  | 'jail'
  | 'knife'
  | 'gungame'
  | 'aim'
  | 'deathrun'
  | 'kz_bhop'
  | 'warcraft'
  | 'surf'
  | 'mix'

export interface CsModeOption {
  id: ModeId
  label: string
  tags: readonly string[]
}

export const CS_MODES: readonly CsModeOption[] = [
  { id: 'public', label: 'Паблик', tags: ['public'] },
  { id: 'classic', label: 'Классика', tags: ['classic'] },
  { id: 'zombie', label: 'Зомби-мод (ZM)', tags: ['zombie', 'zm_plague', 'zm_escape', 'zm_bio'] },
  { id: 'csdm', label: 'CSDM / DM', tags: ['csdm'] },
  { id: 'awp', label: 'AWP', tags: ['awp'] },
  { id: 'jail', label: 'JailBreak (JB)', tags: ['jail'] },
  { id: 'knife', label: 'Knife / Ножи', tags: ['knife'] },
  { id: 'gungame', label: 'GunGame', tags: ['gungame'] },
  { id: 'aim', label: 'AIM / HS', tags: ['aim'] },
  { id: 'deathrun', label: 'DeathRun', tags: ['deathrun'] },
  { id: 'kz_bhop', label: 'KZ / Bhop', tags: ['kz', 'bhop'] },
  { id: 'warcraft', label: 'Warcraft (WC3)', tags: ['warcraft'] },
  { id: 'surf', label: 'Surf', tags: ['surf'] },
  { id: 'mix', label: 'Mix / CW 5×5', tags: ['mix'] },
]

export function matchesMode(srv: ServerItem, modeId: ModeId | null): boolean {
  if (!modeId) return true
  const mode = CS_MODES.find((m) => m.id === modeId)
  if (!mode) return true
  const tags = srv.auto_tags || []
  if (mode.tags.some((t) => tags.includes(t))) return true
  if (modeId === 'awp') {
    const mapLow = (srv.map || '').toLowerCase()
    const nameLow = (srv.name || '').toLowerCase()
    return mapLow.startsWith('awp_') || /\bawp\b|\bавп\b/i.test(nameLow)
  }
  return false
}

export type PresetId = 'live_pub' | 'hot_pct' | 'quick_start' | 'warmup' | 'night_rush' | 'pure_classic' | 'recent'

export interface QuickPreset {
  id: PresetId
  label: string
  description: string
}

export const QUICK_PRESETS: readonly QuickPreset[] = [
  { id: 'live_pub', label: '🔥 Живой паблик', description: '8–28 игроков, не полный, без фейков' },
  { id: 'hot_pct', label: '📈 Горячее сейчас', description: 'Плотно заполненные серверы по % мест' },
  { id: 'quick_start', label: '⚡ Быстрый старт', description: 'Есть 2–8 свободных мест без фейк-ботов' },
  { id: 'warmup', label: '🎯 Разминка AWP/CSDM', description: 'AWP / CSDM / AIM с живым онлайном' },
  { id: 'night_rush', label: '🌙 Макс. онлайн', description: 'Самые заполненные чистые серверы' },
  { id: 'pure_classic', label: '🛡 Чистая классика', description: 'Классика 1.6 без ботов' },
  { id: 'recent', label: '🕒 Недавно играл', description: 'Ваша история подключений' },
]

export function hashSeedIp(seed: number, ip: string): number {
  let h = seed >>> 0
  for (let i = 0; i < ip.length; i++) {
    h ^= ip.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  h += 0x6d2b79f5
  let t = Math.imul(h ^ (h >>> 15), 1 | h)
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function getServerTier(srv: ServerItem): 1 | 2 | 3 {
  const isFake = Boolean(srv.fake_bots || srv.bot_status === 'fake')
  if (isFake || srv.players <= 0) return 3
  return srv.max_players > 0 && srv.players >= srv.max_players ? 2 : 1
}

export function findSimilarServers(
  target: ServerItem,
  servers: ServerItem[],
  orderMap: Map<string, number>,
  limit = 3,
): ServerItem[] {
  const targetTags = new Set(target.auto_tags)
  const candidates: Array<{ srv: ServerItem; score: number }> = []

  for (const s of servers) {
    if (s.ip === target.ip) continue
    const isFake = Boolean(s.fake_bots || s.bot_status === 'fake')
    if (isFake || s.players <= 0) continue
    if (s.max_players > 0 && s.players >= s.max_players) continue

    let score = 0
    if (s.map && target.map && s.map === target.map) score += 3
    for (const tag of s.auto_tags) {
      if (targetTags.has(tag)) score += 1
    }
    if (score > 0) candidates.push({ srv: s, score })
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    return (orderMap.get(a.srv.ip) ?? 0) - (orderMap.get(b.srv.ip) ?? 0)
  })

  return candidates.slice(0, limit).map((c) => c.srv)
}

const RECENT_KEY = 'csmon:v1:recent'
const WATCHLIST_KEY = 'csmon:v1:watchlist'
const MAX_RECENT = 15

export function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignore SecurityError in Steam Overlay / third-party iframe / private mode
  }
}

export function loadRecentServers(): RecentServerEntry[] {
  try {
    const raw = safeGetItem(RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is RecentServerEntry =>
        Boolean(item) && typeof item.ip === 'string' && typeof item.name === 'string',
    )
  } catch {
    return []
  }
}

export function pushRecentServer(
  prev: RecentServerEntry[],
  srv: Pick<ServerItem, 'ip' | 'name' | 'map'>,
): RecentServerEntry[] {
  const entry: RecentServerEntry = {
    ip: srv.ip,
    name: srv.name,
    map: srv.map,
    visitedAt: Date.now(),
  }
  const next = [entry, ...prev.filter((x) => x.ip !== srv.ip)].slice(0, MAX_RECENT)
  safeSetItem(RECENT_KEY, JSON.stringify(next))
  return next
}

export function loadWatchlistNicks(): string[] {
  try {
    const raw = safeGetItem(WATCHLIST_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
  } catch {
    return []
  }
}

export function saveWatchlistNicks(nicks: string[]): void {
  safeSetItem(WATCHLIST_KEY, JSON.stringify(nicks))
}

export interface WatchlistHit {
  watchedNick: string
  playerName: string
  ip: string
  serverName: string
  map: string
}

export function findWatchlistHits(servers: ServerItem[], watchlistNicks: string[]): WatchlistHit[] {
  if (!watchlistNicks.length || !servers.length) return []
  const normalizedTargets = watchlistNicks
    .map((n) => ({ raw: n.trim(), lower: n.trim().toLowerCase() }))
    .filter((n) => n.lower.length >= 2)

  if (!normalizedTargets.length) return []

  const hits: WatchlistHit[] = []
  for (const srv of servers) {
    const plist = srv.players_list
    if (!plist || !plist.length) continue
    for (const p of plist) {
      const pLower = p.name.toLowerCase()
      for (const target of normalizedTargets) {
        if (pLower.includes(target.lower)) {
          hits.push({
            watchedNick: target.raw,
            playerName: p.name,
            ip: srv.ip,
            serverName: srv.name,
            map: srv.map,
          })
          break
        }
      }
    }
  }
  return hits
}

export function matchesPreset(
  srv: ServerItem,
  preset: PresetId | null,
  recentSet: Set<string>,
): boolean {
  if (!preset) return true
  const isFake = Boolean(srv.fake_bots || srv.bot_status === 'fake')
  switch (preset) {
    case 'live_pub':
      return !isFake && srv.players >= 8 && srv.players < Math.max(srv.max_players, 1)
    case 'hot_pct':
      return !isFake && srv.players >= 4 && srv.max_players > 0
    case 'quick_start': {
      if (isFake || srv.players <= 0 || srv.max_players <= 0) return false
      const free = srv.max_players - srv.players
      return free >= 2 && free <= 8
    }
    case 'warmup':
      return (
        !isFake &&
        srv.players >= 2 &&
        srv.auto_tags.some((t) => t === 'awp' || t === 'csdm' || t === 'aim')
      )
    case 'night_rush':
      return !isFake && srv.players > 0
    case 'pure_classic':
      return !isFake && srv.bot_status !== 'possible' && srv.auto_tags.includes('classic')
    case 'recent':
      return recentSet.has(srv.ip)
    default:
      return true
  }
}

export function getOnlineTrend(history?: number[], currentPlayers?: number): number | null {
  if (!Array.isArray(history) || history.length < 3) return null
  const current = typeof currentPlayers === 'number' ? currentPlayers : history[history.length - 1]
  const windowSlice = history.length >= 6 ? history.slice(-6, -3) : history.slice(0, -1)
  if (!windowSlice.length) return null
  const avg = windowSlice.reduce((sum, n) => sum + n, 0) / windowSlice.length
  const delta = Math.round(current - avg)
  return Math.abs(delta) >= 2 ? delta : null
}

export function buildAddServerIssueUrl(): string {
  const url = new URL('https://github.com/OneZelAO/CSmonitoring/issues/new')
  url.searchParams.set('title', '[Добавить сервер] IP:PORT — Название')
  url.searchParams.set('labels', 'server-request')
  url.searchParams.set(
    'body',
    [
      '### Заявка на добавление сервера CS 1.6',
      '- **IP:PORT:** `0.0.0.0:27015`',
      '- **Страна (RU / BY / KZ / UA / UZ / KG / TJ):** `RU`',
      '- **Режим / Особенности:** (например, Паблик, CSDM, Zombie)',
      '- **Комментарий:**',
    ].join('\n'),
  )
  return url.toString()
}
