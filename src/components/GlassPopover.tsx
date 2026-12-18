import { memo, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface GlassPopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger: (props: { ref: React.RefObject<HTMLButtonElement | null>; onClick: () => void }) => ReactNode
  children: ReactNode
  width?: number
  align?: 'start' | 'end'
}

export const GlassPopover = memo(function GlassPopover({
  open,
  onOpenChange,
  trigger,
  children,
  width = 240,
  align = 'start',
}: GlassPopoverProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null)

  useEffect(() => {
    if (!open) {
      setPos(null)
      return
    }
    const el = triggerRef.current
    if (!el) return

    const r = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const clampedWidth = Math.min(width, vw - 16)
    const rawLeft = align === 'end' ? r.right - clampedWidth : r.left
    const left = Math.min(Math.max(8, rawLeft), vw - clampedWidth - 8)
    const spaceBelow = vh - r.bottom - 12
    const spaceAbove = r.top - 12
    const openBelow = spaceBelow >= 170 || spaceBelow >= spaceAbove
    const top = openBelow ? r.bottom + 6 : Math.max(8, r.top - Math.min(280, spaceAbove) - 6)
    const maxHeight = Math.max(120, openBelow ? spaceBelow : spaceAbove)

    setPos({ top, left, maxHeight })

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (!popoverRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        onOpenChange(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false)
    }
    const closeOnMove = () => onOpenChange(false)

    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', closeOnMove)
    window.addEventListener('scroll', closeOnMove, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', closeOnMove)
      window.removeEventListener('scroll', closeOnMove, true)
    }
  }, [open, onOpenChange, width, align])

  return (
    <>
      {trigger({
        ref: triggerRef,
        onClick: () => onOpenChange(!open),
      })}
      {open &&
        pos &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              width: Math.min(width, window.innerWidth - 16),
              maxHeight: pos.maxHeight,
              zIndex: 80,
            }}
            className="overflow-y-auto rounded-2xl border border-white/20 bg-[#161619]/96 p-2 text-xs text-neutral-100 shadow-[0_16px_40px_rgba(0,0,0,0.65)]"
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  )
})
