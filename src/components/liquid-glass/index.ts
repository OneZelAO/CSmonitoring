// Liquid Glass — glass components (React 19 + Tailwind CSS v4), drawn by one dependency-free engine.
// GlassButton and GlassTabs take their behaviour from UI SDK (@ui-sdk/core, @ui-sdk/react).
// Copy the whole `liquid-glass/` folder, or install with the shadcn CLI (see README).
//
//   GlassButton        press   — swells under the pointer, bends the page behind it
//   GlassTabs          travel  — the selection travels as a magnifying lens
//   GlassSlideToConfirm drag  — drag the glass thumb to the end to confirm
//   GlassCard          hold    — a card of glass: holds your content, its rim bends what slides behind
export { GlassButton, type GlassButtonProps, type GlassButtonSize } from './glass-button'
export { GlassTabs, type GlassTabsProps, type GlassTabOption } from './glass-tabs'
export { GlassSlideToConfirm, type GlassSlideToConfirmProps, type GlassSlideState, type GlassSlideSize } from './glass-slide-to-confirm'
export { GlassCard, type GlassCardProps } from './glass-card'
// Building blocks: GlassLens puts the travelling lens on your own tabs (Radix Tabs, a radiogroup).
export { GlassLens, type GlassLensProps } from './glass-lens'
// GlassPopup makes a popup (a select's list, a menu, a popover) one body with the control that opens it: on a neck (`stretch`), over the control (`morph`) or grown out of it (`grow`).
export { GlassPopupAnchor, GlassPopupSurface, GlassPopupText, useGlassPopup, type GlassPopup, type GlassPopupFrom, type GlassPopupOpening } from './glass-popup'
// The page's tempo: `default` (each motion at the time it was made with) or `quick` (Emil Kowalski's timings); a component's `tempo` prop overrides it.
export { setGlassTempo, glassTempo, QUICK, type GlassTempo } from './engine'
// GlassCounter is a number whose digits roll to their new value on drums (the value beside a RangeSlider's label); not glass.
export { GlassCounter, REEL, type GlassCounterProps } from './glass-counter'
export { GlassLayer, GlassStyles, GlassSwap, GlassReveal, GLASS_REVEAL, followGlass, GLASS_CSS, useGlassTempo, type GlassLayerProps, type GlassMaterial, type GlassDroplet, type GlassOptics } from './glass-layer'
