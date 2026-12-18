import { useMemo, useState, type FormEvent } from 'react'
import type { ServerItem } from '../search'
import type { RecentServerEntry, WatchlistHit } from '../lib/features'
import { GlassButton } from './liquid-glass'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from './liquid-glass/glass-dialog'
import { toast } from './liquid-glass/glass-toast'

interface ConsoleGuideModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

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

export function ConsoleGuideModal({ open, onOpenChange }: ConsoleGuideModalProps) {
  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="max-h-[88vh] max-w-lg overflow-y-auto text-neutral-100">
        <GlassDialogTitle>Гайд и консоль CS 1.6</GlassDialogTitle>
        <GlassDialogDescription className="text-xs text-neutral-400">
          Быстрая шпаргалка по настройке клиента и чистому поиску без рекламы.
        </GlassDialogDescription>

        <div className="my-3 flex flex-col gap-3 text-xs">
          {CONSOLE_PRESETS.map((item) => (
            <div key={item.title} className="rounded-xl border border-white/10 bg-black/40 p-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-neutral-200">
                <span>{item.title}</span>
                <button
                  type="button"
                  className="shrink-0 rounded-full bg-[#B4F01E]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#B4F01E] hover:bg-[#B4F01E]/30"
                  onClick={() => {
                    void navigator.clipboard?.writeText(item.code).catch(() => {})
                    toast.success({ title: 'Скопировано в буфер', description: item.title })
                  }}
                >
                  Копировать
                </button>
              </div>
              <code className="block break-all font-mono text-[11px] text-[#B4F01E]">{item.code}</code>
            </div>
          ))}

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="mb-1.5 font-semibold text-white">Как установить чистый поиск (MasterServers.vdf)</div>
            <ol className="list-inside list-decimal space-y-1 text-[11px] text-neutral-300">
              <li>Нажмите «Скачать чистый поиск (.vdf)» внизу страницы.</li>
              <li>
                Скопируйте файл в папку <code className="font-mono text-[#B4F01E]">platform/config/</code> внутри вашей
                Counter-Strike 1.6 (с заменой).
              </li>
              <li>Поставьте в свойствах файла галочку «Только чтение», чтобы сторонние серверы не перезаписали его.</li>
            </ol>
          </div>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>Закрыть</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

interface PulseModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  servers: ServerItem[]
  onFilterByMap: (mapName: string) => void
}

export function PulseModal({ open, onOpenChange, servers, onFilterByMap }: PulseModalProps) {
  const stats = useMemo(() => {
    if (!open || servers.length === 0) {
      return { totalServers: 0, totalPlayers: 0, cleanPct: 100, topMaps: [], countries: [] }
    }
    let totalPlayers = 0
    let fakeCount = 0
    const mapMap = new Map<string, { players: number; count: number }>()
    const countryMap = new Map<string, { players: number; count: number }>()

    for (const s of servers) {
      totalPlayers += s.players
      if (s.fake_bots || s.bot_status === 'fake') fakeCount += 1

      const m = s.map || 'unknown'
      const curM = mapMap.get(m) || { players: 0, count: 0 }
      curM.players += s.players
      curM.count += 1
      mapMap.set(m, curM)

      const c = s.country || 'RU'
      const curC = countryMap.get(c) || { players: 0, count: 0 }
      curC.players += s.players
      curC.count += 1
      countryMap.set(c, curC)
    }

    const topMaps = Array.from(mapMap.entries())
      .map(([map, v]) => ({ map, ...v }))
      .sort((a, b) => b.players - a.players)
      .slice(0, 6)

    const countries = Array.from(countryMap.entries())
      .map(([country, v]) => ({ country, ...v }))
      .sort((a, b) => b.players - a.players)

    const cleanPct = Math.round(((servers.length - fakeCount) / servers.length) * 100)
    return { totalServers: servers.length, totalPlayers, cleanPct, topMaps, countries }
  }, [open, servers])

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="max-h-[88vh] max-w-lg overflow-y-auto text-neutral-100">
        <GlassDialogTitle>Пульс CS 1.6 (СНГ сейчас)</GlassDialogTitle>
        <GlassDialogDescription className="text-xs text-neutral-400">
          Живая сводка по базе мониторинга. Клик по карте откроет серверы с ней.
        </GlassDialogDescription>

        <div className="my-3 flex flex-col gap-3.5 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/10 bg-black/35 p-2.5 text-center">
              <div className="text-[10px] text-neutral-400">Серверов</div>
              <div className="mt-0.5 font-mono text-base font-bold text-white">{stats.totalServers}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/35 p-2.5 text-center">
              <div className="text-[10px] text-neutral-400">Игроков онлайн</div>
              <div className="mt-0.5 font-mono text-base font-bold text-[#B4F01E]">{stats.totalPlayers}</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/35 p-2.5 text-center">
              <div className="text-[10px] text-neutral-400">Без фейк-ботов</div>
              <div className="mt-0.5 font-mono text-base font-bold text-[#32D74B]">{stats.cleanPct}%</div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Топ карты прямо сейчас
            </div>
            <div className="flex flex-col gap-2">
              {stats.topMaps.map((item) => {
                const pct = stats.totalPlayers > 0 ? Math.round((item.players / stats.totalPlayers) * 100) : 0
                return (
                  <button
                    key={item.map}
                    type="button"
                    onClick={() => {
                      onFilterByMap(item.map)
                      onOpenChange(false)
                    }}
                    className="group flex flex-col gap-1 rounded-lg px-1.5 py-1 text-left transition hover:bg-white/5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-semibold text-neutral-200 group-hover:text-[#B4F01E]">
                        {item.map}
                      </span>
                      <span className="font-mono tabular-nums text-neutral-400">
                        {item.players} игр. ({item.count} серв.) • {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-[#B4F01E]/80"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Онлайн по странам
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stats.countries.map((c) => (
                <span
                  key={c.country}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px]"
                >
                  <span className="font-bold text-white">{c.country}</span>
                  <span className="font-mono tabular-nums text-[#B4F01E]">{c.players}</span>
                  <span className="text-neutral-500">({c.count})</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>Закрыть</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

interface WatchlistModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  watchlistNicks: string[]
  watchlistHits: WatchlistHit[]
  recentServers: RecentServerEntry[]
  onAddNick: (nick: string) => void
  onRemoveNick: (nick: string) => void
  onSelectServer: (ip: string) => void
  onClearRecent: () => void
}

export function WatchlistModal({
  open,
  onOpenChange,
  watchlistNicks,
  watchlistHits,
  recentServers,
  onAddNick,
  onRemoveNick,
  onSelectServer,
  onClearRecent,
}: WatchlistModalProps) {
  const [nickInput, setNickInput] = useState('')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const clean = nickInput.trim()
    if (clean.length < 2) return
    onAddNick(clean)
    setNickInput('')
  }

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="max-h-[88vh] max-w-lg overflow-y-auto text-neutral-100">
        <GlassDialogTitle>Радар друзей и история</GlassDialogTitle>
        <GlassDialogDescription className="text-xs text-neutral-400">
          Отслеживайте ники друзей в реальном времени и быстро возвращайтесь на недавние серверы.
        </GlassDialogDescription>

        <div className="my-3 flex flex-col gap-4 text-xs">
          {/* Friend Watchlist */}
          <div className="rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Радар ников ({watchlistHits.length} в сети)
            </div>

            <form onSubmit={handleSubmit} className="mb-2.5 flex gap-2">
              <input
                type="text"
                maxLength={32}
                value={nickInput}
                onChange={(e) => setNickInput(e.target.value)}
                placeholder="Ник друга (мин. 2 символа)..."
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white outline-none focus:border-[#B4F01E]"
              />
              <GlassButton
                type="submit"
                size="sm"
                material="tinted"
                className="tactile-press shrink-0 bg-[#B4F01E] font-semibold text-neutral-950"
              >
                Добавить
              </GlassButton>
            </form>

            {watchlistNicks.length > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-1.5">
                {watchlistNicks.map((n) => {
                  const isOnline = watchlistHits.some((h) => h.watchedNick.toLowerCase() === n.toLowerCase())
                  return (
                    <span
                      key={n}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] ${
                        isOnline
                          ? 'border-[#32D74B]/50 bg-[#32D74B]/15 text-[#7ee787]'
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
                    onClick={() => {
                      onSelectServer(hit.ip)
                      onOpenChange(false)
                    }}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#32D74B]/30 bg-[#32D74B]/10 px-2.5 py-1.5 text-left transition hover:bg-[#32D74B]/20"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-white">
                        🟢 {hit.playerName}
                      </div>
                      <div className="truncate text-[10px] text-neutral-300">{hit.serverName}</div>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[#B4F01E]">{hit.map}</span>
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
          </div>

          {/* Recent servers */}
          <div className="rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                Недавно заходил ({recentServers.length})
              </span>
              {recentServers.length > 0 && (
                <button
                  type="button"
                  onClick={onClearRecent}
                  className="text-[10px] text-neutral-500 hover:text-neutral-300"
                >
                  Очистить
                </button>
              )}
            </div>
            {recentServers.length === 0 ? (
              <div className="text-[11px] text-neutral-500">
                Нажмите «Играть» или скопируйте IP сервера, чтобы он сохранился здесь.
              </div>
            ) : (
              <div className="flex max-h-44 flex-col gap-1.5 overflow-y-auto">
                {recentServers.map((r) => (
                  <button
                    key={r.ip}
                    type="button"
                    onClick={() => {
                      onSelectServer(r.ip)
                      onOpenChange(false)
                    }}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-1.5 text-left transition hover:border-[#B4F01E]/40 hover:bg-white/[0.06]"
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
          </div>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>Закрыть</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
