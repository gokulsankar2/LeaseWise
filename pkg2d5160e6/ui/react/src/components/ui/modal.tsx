import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"
import { useKeyboardScrollable, useMergedRefs } from "@/lib/use-keyboard-scrollable"
import { Button } from "./button"
import { Separator } from "./separator"
import { Header } from "./header"
import { ActionGroup } from "./action-group"
import "./modal.scss"

/* =============================================================================
   c3 Modal — wraps Radix `Dialog` for blocking confirmations / forms.

   Three axes that match Figma node 43813-26116 "Modal Base" (Size × Content
   Width × Overflow, a full 12-variant set):
     size:          "md" | "lg" | "xl"        (Figma "Size")
       - md: 448px  ·  lg: 848px  ·  xl: 1200px (uncommon)
       - override with `width` for a bespoke card width.
     contentWidth:  "contained" | "full"      (Figma "Content Width")
       - contained: 24px padding wraps the whole modal (header, body, footer)
       - full:      24px padding only on header/footer; body goes edge-to-edge
     overflow:      "no" | "yes"               (Figma "Overflow")
       - no:  body flows; card height fits content; no separators.
       - yes: card is a fixed 500px tall; header gets a bottom rule, footer a
              top rule, and the body scrolls between them.

   Composition mirrors the Figma anatomy, and COMPOSES the shared library
   components the Figma modal itself instances:
     - ModalHeader wraps the `Header` component (Figma node 44751-4628, used at
       size="lg" → H5 title). Pass title/subtitle/infoIcon/badges; the close (X)
       goes into Header's `actions` slot. Radix Dialog.Title/Description are
       wired inside for screen-reader semantics.
     - ModalFooter wraps `ActionGroup` (Scenario=Modal/Sticky, Size=lg): pass
       `tertiary` (far-left), `secondary` (one or many), `primary` (rightmost);
       ActionGroup supplies each slot's canonical Button styling.
     - ModalBody is the content slot.
   ============================================================================= */

type Size = "md" | "lg" | "xl"
type ContentWidth = "contained" | "full"
type Overflow = "no" | "yes"

/** Figma per-size card widths (Size axis: md 448 / lg 848 / xl 1200). */
const SIZE_WIDTH: Record<Size, number> = { md: 448, lg: 848, xl: 1200 }
/** Figma fixed card height when Overflow=Yes. */
const OVERFLOW_HEIGHT = 500

type ModalContextValue = {
  size: Size
  contentWidth: ContentWidth
  overflow: Overflow
}
const ModalContext = React.createContext<ModalContextValue>({
  size: "md",
  contentWidth: "contained",
  overflow: "no",
})

function Modal(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="modal" {...props} />
}

function ModalTrigger(
  props: React.ComponentProps<typeof DialogPrimitive.Trigger>,
) {
  return <DialogPrimitive.Trigger data-slot="modal-trigger" {...props} />
}

function ModalPortal(
  props: React.ComponentProps<typeof DialogPrimitive.Portal>,
) {
  return <DialogPrimitive.Portal data-slot="modal-portal" {...props} />
}

function ModalClose(
  props: React.ComponentProps<typeof DialogPrimitive.Close>,
) {
  return <DialogPrimitive.Close data-slot="modal-close" {...props} />
}

function ModalOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="modal-overlay"
      className={cn(
        "modal__overlay",
        "fixed inset-0 z-50",
        "data-[state=open]:animate-in data-[state=open]:fade-in-0",
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
        "motion-reduce:animate-none!",
        className,
      )}
      {...props}
    />
  )
}

type ModalContentProps = React.ComponentProps<typeof DialogPrimitive.Content> & {
  /** Card size — Figma Size axis. md=448 · lg=848 · xl=1200. Default "md". */
  size?: Size
  contentWidth?: ContentWidth
  /** Figma Overflow axis. "yes" = fixed 500px card + header/footer rules + scrolling body. */
  overflow?: Overflow
  /** Override the size preset with an explicit pixel width (escape hatch). */
  width?: number | string
}

function ModalContent({
  className,
  size = "md",
  contentWidth = "contained",
  overflow = "no",
  width,
  style,
  onOpenAutoFocus,
  children,
  ...props
}: ModalContentProps) {
  const resolvedWidth = width ?? SIZE_WIDTH[size]
  return (
    <ModalPortal>
      <ModalOverlay />
      <DialogPrimitive.Content
        data-slot="modal-content"
        data-size={size}
        data-content-width={contentWidth}
        data-overflow={overflow}
        className={cn(
          "modal__content",
          `modal__content--${contentWidth}`,
          `modal__content--overflow-${overflow}`,
          "fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2",
          "flex flex-col overflow-hidden",
          // Initial focus lands on this container (see onOpenAutoFocus). It is
          // not a tab stop, and Figma draws no ring around the dialog, so no
          // browser outline; the first Tab reaches a ringed control.
          // engineering-ignore E3 -- container takes programmatic initial focus only (tabIndex -1); see the comment above
          "outline-none",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
          "motion-reduce:animate-none!",
          className,
        )}
        {...props}
        // Initial focus goes to the dialog itself, not its first tabbable
        // element. That element is the header's icon-only X, whose auto-tooltip
        // opens on focus and swallows the first Escape — so every modal needed
        // two presses to close. (APG dialog: focusing the container is fine;
        // Tab still reaches the X first.) A consumer's handler can override by
        // moving focus itself and calling preventDefault().
        onOpenAutoFocus={(e) => {
          onOpenAutoFocus?.(e)
          if (e.defaultPrevented) return
          e.preventDefault()
          ;(e.currentTarget as HTMLElement | null)?.focus()
        }}
        // After the spread: `style` is destructured above so a consumer's
        // style MERGES with the size width/height instead of replacing it.
        style={{
          width: resolvedWidth,
          ...(overflow === "yes" ? { height: OVERFLOW_HEIGHT } : null),
          ...style,
        }}
      >
        <ModalContext.Provider value={{ size, contentWidth, overflow }}>
          {children}
        </ModalContext.Provider>
      </DialogPrimitive.Content>
    </ModalPortal>
  )
}

type ModalHeaderProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Modal title (required for screen readers — wired to Radix Dialog.Title). */
  title: React.ReactNode
  /** Optional supporting line beneath the title (wired to Radix Dialog.Description). */
  subtitle?: React.ReactNode
  /** Optional info affordance rendered after the title (Header `infoIcon` slot). */
  infoIcon?: React.ReactNode
  /** Optional badges rendered after the title (Header `badges` slot). */
  badges?: React.ReactNode
  /** Hide the default close (X) button in the top-right. */
  hideClose?: boolean
}

function ModalHeader({
  className,
  title,
  subtitle,
  infoIcon,
  badges,
  hideClose = false,
  ...props
}: ModalHeaderProps) {
  const { contentWidth, overflow } = React.useContext(ModalContext)
  const scrolling = overflow === "yes"
  return (
    <div
      data-slot="modal-header"
      className={cn(
        "modal__header flex w-full flex-col",
        `modal__header--overflow-${overflow}`,
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "modal__header-row w-full",
          (contentWidth === "full" || scrolling) && "modal__header-row--padded",
        )}
      >
        {/* Compose the shared Header component — the same component the Figma
            modal instances (node 44751-4628) at size="lg" (H5 title). Radix
            requires a Dialog.Title/Description for a11y, so we pass those as the
            title/subtitle nodes (asChild) and let Header style them. */}
        <Header
          size="lg"
          alignment="header"
          title={<DialogPrimitive.Title asChild data-slot="modal-title"><span>{title}</span></DialogPrimitive.Title>}
          subtitle={
            subtitle != null ? (
              <DialogPrimitive.Description asChild data-slot="modal-subtitle">
                <span>{subtitle}</span>
              </DialogPrimitive.Description>
            ) : undefined
          }
          infoIcon={infoIcon}
          badges={badges}
          actions={
            !hideClose ? (
              <ModalClose asChild>
                <Button
                  variant="ghost"
                  appearance="neutral"
                  size="icon-sm"
                  aria-label="Close"
                  className="modal__header-close"
                >
                  <X />
                </Button>
              </ModalClose>
            ) : undefined
          }
        />
      </div>
      {scrolling && <Separator className="modal__header-divider" />}
    </div>
  )
}

function ModalBody({ className, ref, ...props }: React.ComponentProps<"div">) {
  const { contentWidth, overflow } = React.useContext(ModalContext)
  const scrolling = overflow === "yes"
  // Overflow="yes" body scrolls — keep it keyboard-reachable while it overflows.
  const bodyRef = useMergedRefs(useKeyboardScrollable<HTMLDivElement>(), ref)
  return (
    <div
      ref={bodyRef}
      data-slot="modal-body"
      className={cn(
        "modal__body min-w-0 flex-1",
        scrolling && "modal__body--overflow-yes overflow-y-auto",
        scrolling && contentWidth === "contained" && "modal__body--overflow-yes-contained",
        className,
      )}
      {...props}
    />
  )
}

type ModalFooterProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Lowest-emphasis action, pinned far-left — a single <Button>. */
  tertiary?: React.ReactNode
  /** Medium-emphasis actions, right group — one or many <Button>s. */
  secondary?: React.ReactNode
  /** Highest-emphasis action, rightmost — a single <Button>. */
  primary?: React.ReactNode
}

function ModalFooter({
  className,
  tertiary,
  secondary,
  primary,
  ...props
}: ModalFooterProps) {
  const { contentWidth, overflow } = React.useContext(ModalContext)
  const scrolling = overflow === "yes"
  return (
    <div
      data-slot="modal-footer"
      className={cn(
        "modal__footer flex w-full flex-col",
        `modal__footer--overflow-${overflow}`,
        className,
      )}
      {...props}
    >
      {scrolling && <Separator className="modal__footer-divider" />}
      <div
        className={cn(
          "modal__footer-row w-full",
          (contentWidth === "full" || scrolling) && "modal__footer-row--padded",
        )}
      >
        {/* Compose the shared ActionGroup — the same component the Figma modal
            footer instances (Scenario=Modal/Sticky, Size=lg): tertiary far-left,
            secondary + primary far-right (primary rightmost). ActionGroup applies
            each slot's canonical Button styling. */}
        <ActionGroup
          scenario="modal-sticky"
          size="lg"
          tertiary={tertiary}
          secondary={secondary}
          primary={primary}
        />
      </div>
    </div>
  )
}

export {
  Modal,
  ModalTrigger,
  ModalClose,
  ModalPortal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  // Exported so docs-only static previews (Storybook MDX) can supply
  // contentWidth/overflow to Header/Body/Footer without a real, open
  // Dialog — see src/components/Storybook/ModalPreview.tsx.
  ModalContext,
}
export type {
  Size as ModalSize,
  ContentWidth as ModalContentWidth,
  Overflow as ModalOverflow,
}
