import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

/* -------------------------------------------------------------------------- */
/* GlassCard                                                                  */
/* -------------------------------------------------------------------------- */

export interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode
  material?: 'clear' | 'tinted'
  tint?: number
  blur?: number
  live?: boolean
  className?: string
}

export function GlassCard({ children, className = '', material: _m, tint: _t, blur: _b, live: _l, ...rest }: GlassCardProps) {
  return (
    <div className={`cs-glass-card ${className}`.trim()} {...rest}>
      {children}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* GlassButton                                                                */
/* -------------------------------------------------------------------------- */

export type GlassButtonSize = 'sm' | 'md' | 'lg'

export interface GlassButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children?: ReactNode
  size?: GlassButtonSize
  material?: 'clear' | 'tinted'
  className?: string
}

const BUTTON_SIZE_CLASSES: Record<GlassButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-5 text-sm',
}

export function GlassButton({
  children,
  size = 'md',
  material: _m,
  type = 'button',
  className = '',
  ...rest
}: GlassButtonProps) {
  return (
    <button
      type={type}
      className={`cs-glass-btn ${BUTTON_SIZE_CLASSES[size]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  )
}

/* -------------------------------------------------------------------------- */
/* GlassTabs                                                                  */
/* -------------------------------------------------------------------------- */

export interface GlassTabOption<T extends string = string> {
  value: T
  label: ReactNode
}

export interface GlassTabsProps<T extends string = string> {
  options: readonly GlassTabOption<T>[]
  value: T
  onValueChange: (value: T) => void
  size?: 'sm' | 'md'
  'aria-label'?: string
  highlightClassName?: string
  className?: string
}

export function GlassTabs<T extends string = string>({
  options,
  value,
  onValueChange,
  size = 'sm',
  'aria-label': ariaLabel,
  highlightClassName = 'bg-white/18 text-white border border-white/30 font-semibold',
  className = '',
}: GlassTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`cs-glass-tablist inline-flex items-center gap-0.5 p-1 ${className}`.trim()}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(opt.value)}
            className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 border transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] ${
              size === 'sm' ? 'min-h-[30px] px-2.5 text-xs' : 'min-h-[36px] px-3.5 text-sm'
            } ${
              active
                ? `cs-glass-tab-active ${highlightClassName}`
                : 'border-transparent text-neutral-300 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* GlassCounter (instant tabular-nums, zero rAF)                              */
/* -------------------------------------------------------------------------- */

export interface GlassCounterProps {
  value: number
  follow?: boolean
  className?: string
}

export function GlassCounter({ value, className = '' }: GlassCounterProps) {
  return <span className={`tabular-nums ${className}`.trim()}>{value}</span>
}

/* -------------------------------------------------------------------------- */
/* GlassSwap (lightweight container)                                          */
/* -------------------------------------------------------------------------- */

export function GlassSwap({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>
}

/* -------------------------------------------------------------------------- */
/* GlassSlideToConfirm (pure pointer drag + GPU transform)                    */
/* -------------------------------------------------------------------------- */

export interface GlassSlideToConfirmProps {
  children?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  hint?: boolean
  shimmer?: boolean
  pendingLabel?: string
  successLabel?: string
  resetAfter?: number
  fillClassName?: string
  className?: string
  onConfirm: () => void | Promise<void>
}

export function GlassSlideToConfirm({
  children = 'Свайпни для входа',
  pendingLabel = 'Запуск...',
  successLabel = 'Готово!',
  resetAfter = 1800,
  fillClassName = 'bg-[rgba(63,185,80,0.22)] text-white',
  className = '',
  onConfirm,
}: GlassSlideToConfirmProps) {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [phase, setPhase] = useState<'idle' | 'dragging' | 'pending' | 'success'>('idle')
  const [progress, setProgress] = useState(0)
  const dragStartRef = useRef<{ startX: number; maxDist: number } | null>(null)
  const busyRef = useRef(false)
  const resetTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current)
    }
  }, [])

  const finishConfirm = useCallback(async () => {
    if (busyRef.current) return
    busyRef.current = true
    setPhase('pending')
    setProgress(1)
    try {
      await onConfirm()
      setPhase('success')
    } catch {
      setPhase('idle')
      setProgress(0)
    } finally {
      resetTimerRef.current = window.setTimeout(() => {
        setPhase('idle')
        setProgress(0)
        busyRef.current = false
      }, resetAfter)
    }
  }, [onConfirm, resetAfter])

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (busyRef.current || phase === 'pending' || phase === 'success') return
    const track = trackRef.current
    if (!track) return
    e.preventDefault()
    const rect = track.getBoundingClientRect()
    const thumbWidth = 44
    const maxDist = Math.max(1, rect.width - thumbWidth - 8)
    dragStartRef.current = { startX: e.clientX, maxDist }
    setPhase('dragging')

    const onMove = (ev: PointerEvent) => {
      if (!dragStartRef.current) return
      const dx = Math.max(0, Math.min(dragStartRef.current.maxDist, ev.clientX - dragStartRef.current.startX))
      setProgress(dx / dragStartRef.current.maxDist)
    }

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      if (!dragStartRef.current) return
      const dx = Math.max(0, Math.min(dragStartRef.current.maxDist, ev.clientX - dragStartRef.current.startX))
      const ratio = dx / dragStartRef.current.maxDist
      dragStartRef.current = null
      if (ratio >= 0.78) {
        void finishConfirm()
      } else {
        setPhase('idle')
        setProgress(0)
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const label = phase === 'pending' ? pendingLabel : phase === 'success' ? successLabel : children
  const maxTranslate = trackRef.current ? Math.max(0, trackRef.current.clientWidth - 52) : 200
  const tx = progress * maxTranslate

  return (
    <div
      ref={trackRef}
      role="button"
      tabIndex={0}
      aria-label={typeof label === 'string' ? label : 'Свайпни для подтверждения'}
      onPointerDown={handlePointerDown}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !busyRef.current) {
          e.preventDefault()
          void finishConfirm()
        }
      }}
      className={`cs-glass-slide relative flex h-12 select-none items-center justify-center overflow-hidden px-12 text-sm font-semibold text-white touch-none ${
        phase === 'pending' || phase === 'success' ? 'pointer-events-none' : 'cursor-grab active:cursor-grabbing'
      } ${className}`.trim()}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 origin-left transition-opacity duration-150 ${fillClassName}`}
        style={{
          width: '100%',
          transform: `scaleX(${Math.max(0, Math.min(1, progress))})`,
          opacity: progress > 0.01 ? 1 : 0,
        }}
      />
      <span
        aria-hidden="true"
        className={`cs-glass-slide-thumb absolute left-1 flex h-10 w-11 items-center justify-center text-white ${
          phase === 'dragging' ? '' : 'transition-transform duration-200 ease-out'
        }`}
        style={{ transform: `translate3d(${tx.toFixed(1)}px, 0, 0)` }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square">
          {phase === 'success' ? (
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          ) : (
            <path d="M6 12h12M13 7l5 5-5 5" />
          )}
        </svg>
      </span>
      <span className="relative z-10 truncate text-[13px] tracking-wide">
        {label}
      </span>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* GlassDialog                                                                */
/* -------------------------------------------------------------------------- */

const DialogContext = createContext<{ open: boolean; onOpenChange: (open: boolean) => void }>({
  open: false,
  onOpenChange: () => {},
})

export function GlassDialog({
  open,
  onOpenChange,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  if (!open) return null
  return (
    <DialogContext.Provider value={{ open, onOpenChange }}>
      {createPortal(
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3 backdrop-blur-[4px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onOpenChange(false)
          }}
        >
          {children}
        </div>,
        document.body,
      )}
    </DialogContext.Provider>
  )
}

export function GlassDialogContent({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className={`cs-glass-card relative w-full max-w-md p-5 text-neutral-100 shadow-[0_24px_60px_rgba(0,0,0,0.65)] ${className}`.trim()}
    >
      {children}
    </div>
  )
}

export function GlassDialogTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h3 className={`text-base font-extrabold tracking-tight text-white ${className}`.trim()}>{children}</h3>
}

export function GlassDialogDescription({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`mt-1 text-xs text-neutral-400 ${className}`.trim()}>{children}</p>
}

export function GlassDialogFooter({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mt-4 flex items-center justify-end gap-2 ${className}`.trim()}>{children}</div>
}

export function GlassDialogClose({ children, className = '' }: { children: ReactNode; className?: string }) {
  const { onOpenChange } = useContext(DialogContext)
  return (
    <GlassButton size="sm" onClick={() => onOpenChange(false)} className={className}>
      {children}
    </GlassButton>
  )
}

/* -------------------------------------------------------------------------- */
/* GlassPopover                                                               */
/* -------------------------------------------------------------------------- */

const PopoverContext = createContext<{
  open: boolean
  setOpen: (open: boolean) => void
  anchorRef: React.RefObject<HTMLButtonElement | null>
}>({
  open: false,
  setOpen: () => {},
  anchorRef: { current: null },
})

export function GlassPopover({
  open,
  onOpenChange,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  from?: string
  children: ReactNode
}) {
  const anchorRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false)
    }
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (anchorRef.current?.contains(target)) return
      const menuEl = document.querySelector('[data-cs-popover="true"]')
      if (menuEl?.contains(target)) return
      onOpenChange(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onClick)
    }
  }, [open, onOpenChange])

  return (
    <PopoverContext.Provider value={{ open, setOpen: onOpenChange, anchorRef }}>
      <div className="relative inline-flex">{children}</div>
    </PopoverContext.Provider>
  )
}

export function GlassPopoverTrigger({
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { open, setOpen, anchorRef } = useContext(PopoverContext)
  return (
    <button
      ref={anchorRef}
      type="button"
      aria-expanded={open}
      onClick={() => setOpen(!open)}
      className={`cs-glass-btn inline-flex items-center justify-center ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  )
}

export function GlassPopoverContent({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
  over?: string
  side?: string
  align?: string
}) {
  const { open, anchorRef } = useContext(PopoverContext)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useEffect(() => {
    if (!open || !anchorRef.current) {
      setPos(null)
      return
    }
    const update = () => {
      const rect = anchorRef.current?.getBoundingClientRect()
      if (!rect) return
      setPos({
        top: rect.bottom + 8,
        left: Math.max(8, rect.right - 240),
      })
    }
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [open, anchorRef])

  if (!open || !pos) return null
  return createPortal(
    <div
      data-cs-popover="true"
      className={`cs-glass-card fixed z-[90] shadow-[0_18px_40px_rgba(0,0,0,0.6)] ${className}`.trim()}
      style={{ top: pos.top, left: pos.left }}
    >
      {children}
    </div>,
    document.body,
  )
}

/* -------------------------------------------------------------------------- */
/* GlassToaster & toast API                                                   */
/* -------------------------------------------------------------------------- */

interface ToastItem {
  id: number
  kind: 'success' | 'error' | 'info'
  title: string
  description?: string
}

type ToastListener = (items: ToastItem[]) => void
let toastSeq = 0
let toastItems: ToastItem[] = []
const toastListeners = new Set<ToastListener>()

function notifyToasts() {
  toastListeners.forEach((fn) => fn(toastItems))
}

function pushToast(kind: ToastItem['kind'], input: { title: string; description?: string }) {
  const id = ++toastSeq
  toastItems = [...toastItems.slice(-2), { id, kind, ...input }]
  notifyToasts()
  window.setTimeout(() => {
    toastItems = toastItems.filter((t) => t.id !== id)
    notifyToasts()
  }, 2800)
}

export const toast = {
  success: (input: { title: string; description?: string }) => pushToast('success', input),
  error: (input: { title: string; description?: string }) => pushToast('error', input),
  info: (input: { title: string; description?: string }) => pushToast('info', input),
}

export function GlassToaster(_props: { side?: string; align?: string }) {
  const [items, setItems] = useState<ToastItem[]>(toastItems)

  useEffect(() => {
    const listener: ToastListener = (next) => setItems(next)
    toastListeners.add(listener)
    return () => {
      toastListeners.delete(listener)
    }
  }, [])

  if (items.length === 0) return null
  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-16 z-[95] flex flex-col items-center gap-2 px-3"
    >
      {items.map((item) => (
        <div
          key={item.id}
          className={`cs-glass-toast pointer-events-auto flex max-w-sm items-start gap-2.5 px-3.5 py-2.5 text-xs shadow-[0_14px_32px_rgba(0,0,0,0.55)] ${
            item.kind === 'error'
              ? 'border-[#f85149]/50 text-[#ffa198]'
              : item.kind === 'success'
                ? 'border-[#3fb950]/50 text-white'
                : 'border-white/25 text-neutral-100'
          }`}
        >
          <span
            className={`mt-1 h-2 w-2 shrink-0 ${
              item.kind === 'error'
                ? 'bg-[#f85149]'
                : item.kind === 'success'
                  ? 'bg-[#3fb950]'
                  : 'bg-[#d29922]'
            }`}
          />
          <div className="min-w-0">
            <div className="font-bold text-white">{item.title}</div>
            {item.description && (
              <div className="mt-0.5 truncate text-[11px] text-neutral-300">{item.description}</div>
            )}
          </div>
        </div>
      ))}
    </div>,
    document.body,
  )
}

/* -------------------------------------------------------------------------- */
/* Switch                                                                     */
/* -------------------------------------------------------------------------- */

export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  theme?: string
  color?: string
  size?: string
}) {
  const id = useId()
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-3 text-xs text-neutral-200 select-none">
      <span>{label}</span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center border transition-colors duration-150 ${
          checked
            ? 'border-[#3fb950]/70 bg-[#3fb950]/25'
            : 'border-white/20 bg-white/[0.06]'
        }`}
        style={{ clipPath: 'polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px)' }}
      >
        <span
          className={`inline-block h-4 w-4 transition-transform duration-150 ${
            checked ? 'translate-x-5.5 bg-[#3fb950]' : 'translate-x-1 bg-neutral-300'
          }`}
          style={{ clipPath: 'polygon(3px 0, 100% 0, 100% calc(100% - 3px), calc(100% - 3px) 100%, 0 100%, 0 3px)' }}
        />
      </button>
    </label>
  )
}

/* -------------------------------------------------------------------------- */
/* RangeSlider                                                                */
/* -------------------------------------------------------------------------- */

export function RangeSlider({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
}: {
  label: string
  min: number
  max: number
  step?: number
  value: number
  onChange: (value: number) => void
  theme?: string
  color?: string
  size?: string
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5 text-xs">
      <div className="flex items-center justify-between text-neutral-200">
        <label htmlFor={id}>{label}</label>
        <span className="font-mono font-bold text-white tabular-nums">{value}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="cs-range-slider w-full cursor-pointer accent-[#3fb950]"
      />
    </div>
  )
}
