import { useMemo, useState, type FormEvent } from 'react'
import type { ServerItem } from '../search'
import type { RecentServerEntry, WatchlistHit } from '../lib/features'
import { GlassButton, GlassCard, toast } from './css-glass-ui'
import { DownloadVdfIcon } from './CsIcons'

const CONSOLE_PRESETS = [
  {
    title: 'Идеальные рейты для 100 FPS и точной стрельбы',
    code: 'rate 100000; cl_cmdrate 101; cl_updaterate 101; ex_interp 0.01; fps_max 100.5',
  },
  {
    title: 'Подключение к серверу из консоли (~)',
    code: 'connect IP:PORT',
  },
  {
    title: 'Показать FPS и пинг в углу экрана',
    code: 'net_graph 3; net_graphpos 2',
  },
]

export function GuideView() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <GlassCard material="clear" className="rounded-3xl p-5 text-neutral-100">
        <h2 className="text-base font-extrabold text-white">Консольные команды CS 1.6</h2>
        <p className="mt-1 text-xs text-neutral-400">
          Нажмите «Копировать» и вставьте в консоль игры (клавиша ~).
        </p>

        <div className="mt-4 flex flex-col gap-3 text-xs">
          {CONSOLE_PRESETS.map((item) => (
            <div key={item.title} className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-neutral-200">
                <span>{item.title}</span>
                <button
                  type="button"
                  className="shrink-0 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-white/20"
                  onClick={() => {
                    void navigator.clipboard?.writeText(item.code).catch(() => {})
                    toast.success({ title: 'Скопировано в буфер', description: item.title })
                  }}
                >
                  Копировать
                </button>
              </div>
              <code className="block break-all font-mono text-[11px] text-neutral-200">{item.code}</code>
            </div>
          ))}
        </div>
      </GlassCard>

      <GlassCard material="clear" className="rounded-3xl p-5 text-neutral-100">
        <h2 className="text-base font-extrabold text-white">Чистый поиск (MasterServers.vdf)</h2>
        <p className="mt-1 text-xs text-neutral-400">
          Защита клиента Counter-Strike 1.6 от рекламных серверов и подмены поиска.
        </p>

        <ol className="mt-4 list-inside list-decimal space-y-2.5 text-xs text-neutral-300">
          <li>Скачайте файл по ссылке внизу страницы («Скачать чистый поиск (.vdf)»).</li>
          <li>
            Скопируйте <code className="font-mono text-white">MasterServers.vdf</code> в папку{' '}
            <code className="font-mono text-white">platform/config/</code> внутри вашей CS 1.6 с заменой.
          </li>
          <li>
            В свойствах файла поставьте галочку <strong>«Только чтение»</strong>, чтобы сторонние серверы не могли его
            перезаписать.
          </li>
        </ol>

        <div className="mt-5">
          <a
            href="./MasterServers.vdf"
            download="MasterServers.vdf"
            className="inline-flex items-center justify-center gap-1.5 cs-chamfer-sm border border-[#3fb950]/45 bg-[#3fb950]/15 px-4 py-2 text-xs font-semibold text-white transition hover:border-[#3fb950]/75 hover:bg-[#3fb950]/25"
          >
            <DownloadVdfIcon size={14} className="text-[#3fb950]" />
            Скачать MasterServers.vdf
          </a>
        </div>
      </GlassCard>
    </div>
  )
}

interface PulseViewProps {
  servers: ServerItem[]
  onFilterByMap: (mapName: string) => void
}

export function PulseView({ servers, onFilterByMap }: PulseViewProps) {
  const stats = useMemo(() => {
    if (servers.length === 0) {
      return { totalServers: 0, totalPlayers: 0, cleanPct: 100, topMaps: [], countries: [] }
    }
    let totalPlayers = 0
    let fakeCount = 0
    const mapMap = new Map<string, { players: number; count: number }>()
    const countryMap = new Map<string, { players: number; count: number }>()

    for (const s of servers) {
      totalPlayers += s.players
      if (s.fake_bots || s.bot_status === 'fake') fakeCount += 1

      const m = (s.map || '').trim()
      if (m && m.toLowerCase() !== 'unknown') {
        const curM = mapMap.get(m) || { players: 0, count: 0 }
        curM.players += s.players
        curM.count += 1
        mapMap.set(m, curM)
      }

      const c = s.country || 'RU'
      const curC = countryMap.get(c) || { players: 0, count: 0 }
      curC.players += s.players
      curC.count += 1
      countryMap.set(c, curC)
    }

    const topMaps = Array.from(mapMap.entries())
      .map(([map, v]) => ({ map, ...v }))
      .sort((a, b) => b.players - a.players)
      .slice(0, 8)

    const countries = Array.from(countryMap.entries())
      .map(([country, v]) => ({ country, ...v }))
      .sort((a, b) => b.players - a.players)

    const cleanPct = Math.round(((servers.length - fakeCount) / servers.length) * 100)
    return { totalServers: servers.length, totalPlayers, cleanPct, topMaps, countries }
  }, [servers])

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <GlassCard material="clear" className="rounded-3xl p-4 text-center">
          <div className="text-xs text-neutral-400">Серверов в базе</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-white">{stats.totalServers}</div>
        </GlassCard>
        <GlassCard material="clear" className="rounded-3xl p-4 text-center">
          <div className="text-xs text-neutral-400">Игроков онлайн сейчас</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-white">{stats.totalPlayers}</div>
        </GlassCard>
        <GlassCard material="clear" className="rounded-3xl p-4 text-center">
          <div className="text-xs text-neutral-400">Без фейк-ботов</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-white">{stats.cleanPct}%</div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <GlassCard material="clear" className="rounded-3xl p-5">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-neutral-400">
            Топ карты прямо сейчас (клик — открыть серверы)
          </div>
          <div className="flex flex-col gap-2.5">
            {stats.topMaps.map((item) => {
              const pct = stats.totalPlayers > 0 ? Math.round((item.players / stats.totalPlayers) * 100) : 0
              return (
                <button
                  key={item.map}
                  type="button"
                  onClick={() => onFilterByMap(item.map)}
                  className="group flex flex-col gap-1 rounded-xl px-2 py-1.5 text-left transition hover:bg-white/6"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-neutral-200 group-hover:text-white">{item.map}</span>
                    <span className="font-mono tabular-nums text-neutral-400">
                      {item.players} игр. ({item.count} серв.) • {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-white/75" style={{ width: `${Math.max(4, pct)}%` }} />
                  </div>
                </button>
              )
            })}
          </div>
        </GlassCard>

        <GlassCard material="clear" className="rounded-3xl p-5">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-neutral-400">
            Онлайн по странам СНГ
          </div>
          <div className="flex flex-wrap gap-2">
            {stats.countries.map((c) => (
              <span
                key={c.country}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/12 bg-white/5 px-3 py-2 text-xs"
              >
                <span className="font-bold text-white">{c.country}</span>
                <span className="font-mono tabular-nums text-neutral-200">{c.players}</span>
                <span className="text-neutral-500">({c.count})</span>
              </span>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  )
}

interface WatchlistViewProps {
  watchlistNicks: string[]
  watchlistHits: WatchlistHit[]
  recentServers: RecentServerEntry[]
  onAddNick: (nick: string) => void
  onRemoveNick: (nick: string) => void
  onSelectServer: (ip: string) => void
  onClearRecent: () => void
}

export function WatchlistView({
  watchlistNicks,
  watchlistHits,
  recentServers,
  onAddNick,
  onRemoveNick,
  onSelectServer,
  onClearRecent,
}: WatchlistViewProps) {
  const [nickInput, setNickInput] = useState('')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const clean = nickInput.trim()
    if (clean.length < 2) return
    onAddNick(clean)
    setNickInput('')
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <GlassCard material="clear" className="rounded-3xl p-5 text-xs text-neutral-100">
        <div className="mb-1 text-base font-extrabold text-white">Радар друзей</div>
        <div className="mb-3 text-neutral-400">
          Отслеживайте ники друзей в сети ({watchlistHits.length} сейчас онлайн).
        </div>

        <form onSubmit={handleSubmit} className="mb-3 flex gap-2">
          <input
            type="text"
            maxLength={32}
            value={nickInput}
            onChange={(e) => setNickInput(e.target.value)}
            placeholder="Ник друга (мин. 2 символа)..."
            className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white outline-none focus:border-white/50"
          />
          <GlassButton
            type="submit"
            size="sm"
            material="clear"
            className="tactile-press shrink-0 border border-white/30 bg-white/10 font-semibold text-white"
          >
            Добавить
          </GlassButton>
        </form>

        {watchlistNicks.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {watchlistNicks.map((n) => {
              const isOnline = watchlistHits.some((h) => h.watchedNick.toLowerCase() === n.toLowerCase())
              return (
                <span
                  key={n}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] ${
                    isOnline
                      ? 'border-white/40 bg-white/15 text-white'
                      : 'border-white/10 bg-white/5 text-neutral-300'
                  }`}
                >
                  <span>{n}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveNick(n)}
                    className="text-neutral-400 hover:text-white"
                    title="Удалить"
                  >
                    ×
                  </button>
                </span>
              )
            })}
          </div>
        )}

        {watchlistHits.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {watchlistHits.map((hit, i) => (
              <button
                key={`${hit.ip}-${hit.playerName}-${i}`}
                type="button"
                onClick={() => onSelectServer(hit.ip)}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-left transition hover:bg-white/15"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-white">● {hit.playerName}</div>
                  <div className="truncate text-[10px] text-neutral-300">{hit.serverName}</div>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-neutral-200">{hit.map}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="text-[11px] text-neutral-500">
            {watchlistNicks.length === 0
              ? 'Добавьте ники друзей — мониторинг уведомит, когда они зайдут на сервер.'
              : 'Никто из отслеживаемых игроков сейчас не найден в сети.'}
          </div>
        )}
      </GlassCard>

      <GlassCard material="clear" className="rounded-3xl p-5 text-xs text-neutral-100">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <div className="text-base font-extrabold text-white">Недавно заходил</div>
            <div className="text-neutral-400">История последних подключений ({recentServers.length})</div>
          </div>
          {recentServers.length > 0 && (
            <button
              type="button"
              onClick={onClearRecent}
              className="text-[11px] text-neutral-400 hover:text-white"
            >
              Очистить
            </button>
          )}
        </div>

        {recentServers.length === 0 ? (
          <div className="text-[11px] text-neutral-500">
            Нажмите ▶ в таблице, «Подключиться» или скопируйте IP сервера, чтобы он сохранился здесь.
          </div>
        ) : (
          <div className="flex max-h-80 flex-col gap-1.5 overflow-y-auto">
            {recentServers.map((r) => (
              <button
                key={r.ip}
                type="button"
                onClick={() => onSelectServer(r.ip)}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2 text-left transition hover:border-white/35 hover:bg-white/[0.06]"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-neutral-200">{r.name}</div>
                  <div className="font-mono text-[10px] text-neutral-500">{r.ip}</div>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-neutral-400">{r.map}</span>
              </button>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  )
}
