import type { ServerItem } from '../search'

export interface RecentServerEntry {
  ip: string
  name: string
  map: string
  visitedAt: number
}

export type PresetId = 'live_pub' | 'warmup' | 'night_rush' | 'pure_classic' | 'recent'

export interface QuickPreset {
  id: PresetId
  label: string
  description: string
}

export const QUICK_PRESETS: readonly QuickPreset[] = [
  { id: 'live_pub', label: '🔥 Живой паблик', description: '8–28 игроков, не полный, без фейков' },
  { id: 'warmup', label: '🎯 Разминка AWP/CSDM', description: 'AWP / CSDM / AIM с живым онлайном' },
  { id: 'night_rush', label: '🌙 Макс. онлайн', description: 'Самые заполненные чистые серверы' },
  { id: 'pure_classic', label: '🛡 Чистая классика', description: 'Классика 1.6 без ботов' },
  { id: 'recent', label: '🕒 Недавно играл', description: 'Ваша история подключений' },
]

export const REVIEW_QUICK_TAGS = [
  'Топ атмосфера',
  'Адекватные админы',
  'Читеры',
  'Лаги / пинг',
] as const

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
