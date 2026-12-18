import { useEffect, useState } from 'react'
import type { ServerItem } from '../search'

interface EmbedWidgetProps {
  serverIp: string
}

export function EmbedWidget({ serverIp }: EmbedWidgetProps) {
  const [server, setServer] = useState<ServerItem | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const target = serverIp.trim().toLowerCase()
    if (!target) {
      setLoading(false)
      return
    }

    let aborted = false
    let inFlight = false

    const load = async () => {
      if (inFlight || document.hidden) return
      inFlight = true
      try {
        const base = import.meta.env.BASE_URL || './'
        const resp = await fetch(`${base}servers.json?t=${Date.now()}`, { cache: 'no-store' })
        if (!resp.ok) return
        const data = await resp.json()
        if (aborted) return
        const list: ServerItem[] = Array.isArray(data.servers) ? data.servers : []
        const found = list.find((s) => s.ip.toLowerCase() === target) || null
        setServer(found)
      } catch {
        // Ignore network errors in lightweight embed
      } finally {
        inFlight = false
        if (!aborted) setLoading(false)
      }
    }

    void load()
    const timer = window.setInterval(() => void load(), 120000)
    return () => {
      aborted = true
      window.clearInterval(timer)
    }
  }, [serverIp])

  const monitorHref = `${window.location.origin}${window.location.pathname}#server=${encodeURIComponent(serverIp)}`

  if (loading) {
    return (
      <div className="flex min-h-[90px] w-full items-center justify-between rounded-2xl border border-white/15 bg-[#121214] px-3.5 py-2.5 text-xs text-neutral-400">
        <span>Загрузка сервера {serverIp}...</span>
      </div>
    )
  }

  if (!server) {
    return (
      <div className="flex min-h-[90px] w-full items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#121214] px-3.5 py-2.5 text-xs text-neutral-300">
        <div className="min-w-0">
          <div className="truncate font-mono font-semibold text-white">{serverIp}</div>
          <div className="text-[11px] text-neutral-500">Сервер сейчас офлайн или не найден в базе</div>
        </div>
        <a
          href={monitorHref}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-[11px] font-semibold text-neutral-200 hover:border-white/40 hover:text-white"
        >
          Мониторинг
        </a>
      </div>
    )
  }

  const botDotColor =
    server.bot_status === 'fake' || server.fake_bots
      ? '#f85149'
      : server.bot_status === 'possible'
        ? '#d29922'
        : '#3fb950'

  return (
    <div className="flex min-h-[90px] w-full items-center justify-between gap-3 rounded-2xl border border-white/25 bg-[#121214]/95 px-3.5 py-2.5 text-neutral-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: botDotColor }}
            title={server.bot_note || 'Чистый онлайн'}
          />
          <a
            href={monitorHref}
            target="_blank"
            rel="noopener noreferrer"
            className="truncate text-xs font-bold text-white hover:text-neutral-200"
            title={server.name}
          >
            {server.name}
          </a>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-neutral-400">
          <span className="font-mono text-neutral-300">{server.ip}</span>
          <span className="truncate font-mono text-neutral-200">{server.map}</span>
          <span className="font-mono font-bold tabular-nums text-white">
            {server.players}/{server.max_players}
          </span>
        </div>
      </div>

      <a
        href={`steam://connect/${encodeURIComponent(server.ip)}`}
        target="_top"
        className="shrink-0 rounded-full border border-white/35 bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] transition hover:border-white/55 hover:bg-white/25"
      >
        Играть
      </a>
    </div>
  )
}
