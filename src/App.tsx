import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import {
  GlassActionButton,
  GlassBadge,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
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

type CountryTab = 'ALL' | 'RU' | 'UA' | 'BY' | 'KZ' | 'ASIA'

const COUNTRY_TABS: readonly GlassTabOption<CountryTab>[] = [
  { value: 'ALL', label: 'Все' },
  { value: 'RU', label: 'RU' },
  { value: 'UA', label: 'UA' },
  { value: 'BY', label: 'BY' },
  { value: 'KZ', label: 'KZ' },
  { value: 'ASIA', label: 'UZ/KG/TJ' },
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

function matchesCountryTab(country: string, tab: CountryTab): boolean {
  if (tab === 'ALL') return true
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

export default function App() {
  const [servers, setServers] = useState<ServerItem[]>([])
  const [updatedAt, setUpdatedAt] = useState<string>('')
  const [loadError, setLoadError] = useState<string>('')
  const [query, setQuery] = useState<string>('')
  const [debouncedQuery, setDebouncedQuery] = useState<string>('')
  const [countryTab, setCountryTab] = useState<CountryTab>('ALL')
  const [scrolled, setScrolled] = useState(false)
  const gridRef = useRef<HTMLElement | null>(null)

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

  useEffect(() => {
    const base = import.meta.env.BASE_URL || './'
    fetch(`${base}servers.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((data) => {
        setServers(Array.isArray(data.servers) ? data.servers : [])
        setUpdatedAt(data.updated_at || '')
      })
      .catch((err) => {
        console.error(err)
        setLoadError('Не удалось загрузить servers.json')
      })
  }, [])

  // Scroll progress bar & sticky header state
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 24)
      const docH = document.documentElement.scrollHeight - window.innerHeight
      const ratio = docH > 0 ? Math.min(1, Math.max(0, y / docH)) : 0
      document.documentElement.style.setProperty('--scroll-progress', String(ratio))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Delegated click-point liquid ripple across all interactive controls
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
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
      window.setTimeout(cleanup, 600)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  // Delegated 3D tilt + radial cursor glare on .card-tilt-stage (desktop hover only)
  useEffect(() => {
    if (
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
    }
  }, [])

  // 120ms debounce on typing; instant on clear
  useEffect(() => {
    if (!query.trim()) {
      setDebouncedQuery('')
      return
    }
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query)
    }, 120)
    return () => window.clearTimeout(timer)
  }, [query])

  const queryRaw = debouncedQuery.trim().toLowerCase()
  const tokens = useMemo(() => queryRaw.split(/\s+/).filter(Boolean), [queryRaw])
  const isActive = tokens.length > 0 || countryTab !== 'ALL'

  const totalOnline = useMemo(
    () => servers.reduce((sum, s) => sum + (Number(s.players) || 0), 0),
    [servers],
  )

  const matches = useMemo(() => {
    if (!isActive) return []
    const countryFiltered = servers.filter((srv) => matchesCountryTab(srv.country, countryTab))
    if (tokens.length === 0) {
      return countryFiltered
        .slice()
        .sort((a, b) => b.players - a.players || (a.rank || 9999) - (b.rank || 9999))
        .map((srv) => ({ srv, score: 1, matchedTags: new Set<string>() }))
    }
    const scored = []
    for (const srv of countryFiltered) {
      const res = scoreServer(srv, queryRaw, tokens)
      if (res.score > 0) {
        scored.push({ srv, score: res.score, matchedTags: res.matchedTags })
      }
    }
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if (b.srv.players !== a.srv.players) return b.srv.players - a.srv.players
      return (a.srv.rank || 9999) - (b.srv.rank || 9999)
    })
    return scored
  }, [servers, countryTab, queryRaw, tokens, isActive])

  const matchedOnline = useMemo(
    () => matches.reduce((sum, item) => sum + (Number(item.srv.players) || 0), 0),
    [matches],
  )

  function toggleChip(chipQuery: string) {
    const cur = query.trim()
    let next = ''
    if (cur.toLowerCase().includes(chipQuery.toLowerCase())) {
      const escaped = chipQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      next = cur.replace(new RegExp(escaped, 'ig'), '').replace(/\s+/g, ' ').trim()
    } else {
      next = cur ? `${cur} ${chipQuery}` : chipQuery
    }
    setQuery(next)
    setDebouncedQuery(next)
  }

  const hasFirestore = Boolean(FIREBASE_CONFIG.projectId.trim())
  const firestoreBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_CONFIG.projectId.trim())}/databases/(default)/documents`

  async function loadServerReviews(ipPort: string) {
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
  }

  function openReviews(srv: ServerItem) {
    setModalServer(srv)
    setFormMsg({ text: '', ok: false })
    setComment('')
    setVote(1)
    setReviews([])
    if (hasFirestore) {
      void loadServerReviews(srv.ip)
    }
  }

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
    <>
      <GlassStyles />
      <GlassToaster side="bottom" align="center" />

      <div className="scroll-progress" aria-hidden="true" />
      <div className="bg-ambient" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1140px] flex-col px-3 pt-4 pb-8 sm:px-5">
        <section
          className={`flex w-full flex-col items-center transition-all duration-300 ${
            isActive
              ? `sticky top-2 z-30 mb-5 rounded-3xl px-3 py-2.5 ${
                  scrolled ? 'bg-[#121214]/75 shadow-2xl backdrop-blur-xl' : ''
                }`
              : 'mt-[14vh] mb-6'
          }`}
        >
          <h1
            className={`text-center font-extrabold tracking-tight text-white transition-all duration-300 ${
              isActive ? 'mb-2.5 text-xl' : 'mb-5 text-3xl sm:text-4xl'
            }`}
          >
            CS 1.6 <span className="text-[#B4F01E]">Поиск</span>
          </h1>

          <div className="w-full max-w-[680px]">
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

          {/* Travelling lens country filter */}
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
              <span>Отсортировано по совпадениям и онлайну</span>
            </div>

            {matches.length === 0 ? (
              <GlassCard material="clear" className="tab-switch-in rounded-3xl p-8 text-center text-sm text-neutral-400">
                <GlassSwap>
                  <span key={`${countryTab}-${queryRaw}`}>
                    По этому запросу серверы не найдены. Попробуйте другой режим, карту или страну.
                  </span>
                </GlassSwap>
              </GlassCard>
            ) : (
              <main
                ref={gridRef}
                key={`${countryTab}-${queryRaw}`}
                className="tab-switch-in grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
              >
                {matches.map(({ srv, matchedTags }, idx) => {
                  const isOnline = (srv.max_players || 0) > 0
                  const pct = isOnline ? Math.min(100, Math.round((srv.players / srv.max_players) * 100)) : 0
                  const counts = reviewCounts[srv.ip] || { plus: 0, minus: 0 }
                  const isFull = isOnline && srv.players >= srv.max_players
                  const isTop = isOnline && !isFull && pct >= 80
                  const enterStyle =
                    idx < 12 ? ({ '--enter-delay': `${idx * 32}ms` } as CSSProperties) : undefined

                  return (
                    <GlassCard
                      key={srv.ip}
                      material="clear"
                      style={enterStyle}
                      className={`${idx < 12 ? 'card-enter ' : ''}card-tilt-stage relative rounded-[22px] p-4`}
                    >
                      <div className="card-tilt-content flex h-full flex-col justify-between gap-3">
                        <div className="card-tilt-glare" aria-hidden="true" />

                        <div className="relative z-10 flex items-start justify-between gap-2.5">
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
                              <GlassBadge
                                className={
                                  isFull
                                    ? 'bg-[#FF453A] text-white'
                                    : 'bg-[#B4F01E] text-neutral-950'
                                }
                              >
                                {isFull ? 'FULL' : 'TOP'}
                              </GlassBadge>
                            )}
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
                              className={`h-full rounded-full transition-all duration-300 ${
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
                                className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-transform duration-150 hover:scale-105 ${
                                  hit
                                    ? 'border border-[#B4F01E]/40 bg-[#B4F01E]/15 text-[#B4F01E]'
                                    : 'bg-white/6 text-neutral-400'
                                }`}
                              >
                                {tag}
                              </span>
                            )
                          })}
                        </div>

                        <div className="relative z-10 flex items-center justify-between">
                          <GlassButtonGroup size="sm" material="clear" aria-label="Отзывы о сервере">
                            <GlassButtonGroupItem onClick={() => openReviews(srv)}>
                              👍 {counts.plus}
                            </GlassButtonGroupItem>
                            <GlassButtonGroupSeparator />
                            <GlassButtonGroupItem onClick={() => openReviews(srv)}>
                              👎 {counts.minus}
                            </GlassButtonGroupItem>
                            <GlassButtonGroupSeparator />
                            <GlassButtonGroupItem onClick={() => openReviews(srv)}>Отзывы</GlassButtonGroupItem>
                          </GlassButtonGroup>
                        </div>

                        <div className="relative z-10 grid grid-cols-2 gap-2">
                          <GlassActionButton
                            size="sm"
                            material="tinted"
                            className="tactile-press w-full justify-center bg-[#B4F01E] font-semibold text-neutral-950"
                            pendingLabel="Запуск Steam..."
                            successLabel="Готово!"
                            resetAfter={1200}
                            onAction={async () => {
                              window.location.href = `steam://connect/${encodeURIComponent(srv.ip)}`
                              await new Promise((resolve) => setTimeout(resolve, 700))
                              toast.success({
                                title: 'Подключение через Steam',
                                description: srv.ip,
                              })
                            }}
                          >
                            Подключиться
                          </GlassActionButton>

                          <GlassActionButton
                            size="sm"
                            material="clear"
                            className="tactile-press w-full justify-center text-white"
                            pendingLabel="Копирую"
                            successLabel="Скопировано!"
                            resetAfter={2000}
                            onAction={async () => {
                              await copyConnectCommand(srv.ip)
                              toast.success({
                                title: 'Команда скопирована',
                                description: `connect ${srv.ip}`,
                              })
                            }}
                          >
                            Копировать
                          </GlassActionButton>
                        </div>
                      </div>
                    </GlassCard>
                  )
                })}
              </main>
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
    </>
  )
}
