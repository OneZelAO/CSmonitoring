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
  | 'jail'
  | 'warcraft'
  | 'kz'
  | 'awp'
  | 'knife'
  | 'csdm'
  | 'gungame'

export interface CsModeOption {
  id: ModeId
  label: string
  tags: readonly string[]
}

export const CS_MODES: readonly CsModeOption[] = [
  { id: 'public', label: 'Public', tags: ['public'] },
  { id: 'classic', label: 'Classic', tags: ['classic'] },
  { id: 'zombie', label: 'Zombie', tags: ['zombie', 'zm_plague', 'zm_escape', 'zm_bio'] },
  { id: 'jail', label: 'JailBreak', tags: ['jail'] },
  { id: 'warcraft', label: 'Warcraft', tags: ['warcraft'] },
  { id: 'kz', label: 'KZ', tags: ['kz', 'bhop'] },
  { id: 'awp', label: 'AWP', tags: ['awp'] },
  { id: 'knife', label: 'Knife', tags: ['knife'] },
  { id: 'csdm', label: 'CSDM', tags: ['csdm'] },
  { id: 'gungame', label: 'GunGame', tags: ['gungame'] },
]

const SPECIAL_MOD_TAGS = new Set([
  'zombie', 'zm_plague', 'zm_escape', 'zm_bio', 'jail', 'warcraft',
  'csdm', 'gungame', 'kz', 'bhop', 'deathrun', 'surf', 'hns',
  'basebuilder', 'knife', 'awp', 'mix',
])

const PUBLIC_EXCLUDED_TAGS = new Set([
  'zombie', 'zm_plague', 'zm_escape', 'zm_bio', 'jail', 'warcraft',
  'csdm', 'gungame', 'kz', 'bhop', 'deathrun', 'surf', 'hns', 'basebuilder',
])

function hasSpecialModByText(mapLow: string, nameLow: string, includeArena = true): boolean {
  if (
    mapLow.startsWith('zm_') ||
    mapLow.startsWith('ze_') ||
    mapLow.startsWith('jail_') ||
    mapLow.startsWith('jb_') ||
    mapLow.startsWith('kz') ||
    mapLow.startsWith('bhop_') ||
    mapLow.startsWith('deathrun_') ||
    mapLow.startsWith('surf_') ||
    mapLow.startsWith('hns_') ||
    mapLow.startsWith('bb_') ||
    mapLow.startsWith('gg_')
  ) {
    return true
  }
  if (
    /\b(jailbreak|jail|jb|джайл\w*|тюрьм\w*|zombie|zombi|зомби\w*|warcraft|wc3|war3|варкрафт\w*|csdm|ксдм|gungame|гангейм\w*|deathrun|детран\w*|surf|с[её]рф\w*|basebuilder|hns|прятк\w*|kreedz|bhop|бхоп)\b/i.test(
      nameLow,
    )
  ) {
    return true
  }
  if (includeArena) {
    if (
      mapLow.startsWith('awp_') ||
      mapLow.startsWith('ka_') ||
      mapLow.includes('35hp') ||
      mapLow.includes('1hp') ||
      /\b(awp|авп\w*|knife|найф\w*|ножев\w*|на ножах|mix|cw|5x5|5х5|fastcup)\b/i.test(nameLow)
    ) {
      return true
    }
  }
  return false
}

export function matchesMode(srv: ServerItem, modeId: ModeId | null): boolean {
  if (!modeId) return true
  const mode = CS_MODES.find((m) => m.id === modeId)
  if (!mode) return true
  const tags = srv.auto_tags || []
  const mapLow = (srv.map || '').toLowerCase()
  const nameLow = (srv.name || '').toLowerCase()

  if (modeId === 'classic') {
    if (tags.some((t) => SPECIAL_MOD_TAGS.has(t))) return false
    if (hasSpecialModByText(mapLow, nameLow, true)) return false
    return (
      tags.includes('classic') ||
      /\b(classic|классик\w*|oldschool|олдскул\w*|без модов|no mods|pure|clean)\b/i.test(nameLow)
    )
  }

  if (modeId === 'public') {
    if (tags.some((t) => PUBLIC_EXCLUDED_TAGS.has(t))) return false
    if (hasSpecialModByText(mapLow, nameLow, false)) return false
    return tags.includes('public')
  }

  if (mode.tags.some((t) => tags.includes(t))) return true

  if (modeId === 'awp') return mapLow.startsWith('awp_') || /\bawp\b|\bавп\b/i.test(nameLow)
  if (modeId === 'zombie') return mapLow.startsWith('zm_') || mapLow.startsWith('ze_') || /\b(zm|zombie|зомби\w*)\b/i.test(nameLow)
  if (modeId === 'kz') return mapLow.startsWith('kz') || mapLow.startsWith('bhop_') || /\b(kz|kzm|bhop|бхоп)\b/i.test(nameLow)
  if (modeId === 'jail') return mapLow.startsWith('jail_') || mapLow.startsWith('jb_') || /\b(jb|jail|jailbreak|джайл\w*|тюрьм\w*)\b/i.test(nameLow)
  if (modeId === 'warcraft') return /\b(wc3|war3|warcraft|варкрафт\w*|вк3)\b/i.test(nameLow)
  if (modeId === 'knife') return mapLow.startsWith('ka_') || mapLow.includes('35hp') || mapLow.includes('1hp') || /\b(knife|найф\w*|ножев\w*)\b/i.test(nameLow)
  if (modeId === 'csdm') return /\b(csdm|ксдм|deathmatch|дезматч)\b/i.test(nameLow)
  if (modeId === 'gungame') return mapLow.startsWith('gg_') || /\b(gungame|гангейм\w*)\b/i.test(nameLow)
  return false
}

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
