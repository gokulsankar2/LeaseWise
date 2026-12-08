import * as React from "react"
import { RadioGroup as RadioGroupPrimitive, Checkbox as CheckboxPrimitive, Slot } from "radix-ui"
import { Check } from "lucide-react"
import { useControllableState } from "@/lib/use-controllable-state"
import { cn } from "@/lib/utils"

/**
 * c3 Card — the base card surface from Figma "Card / Card Base" (node 44805:6441).
 *
 * ONE component set, two faces of the same node:
 *   - Non-interactive content surface (default) — composable subcomponents
 *     (CardHeader / CardTitle / CardDescription / CardAction / CardContent /
 *     CardList / CardRow / CardFooter / CardMedia) cover the 27 content examples
 *     in the "Card / Card Example" gallery (node 44811:3115 — a usage gallery,
 *     NOT a separate component). Each example is a different arrangement of the
 *     same slots on this one base surface, so the primitive stays content-agnostic
 *     rather than branching on a "pattern" prop.
 *   - Interactive / selectable — the Figma "Selected" axis (No / Yes / Radio / Check).
 *     Pass `interactive` to get the selectable surface (cursor, hover overlay,
 *     focus ring, and a `data-state="checked"` selected border + tint), and drive
 *     it via `asChild` so the Card renders AS the real control element (a
 *     `<button>`, a Radix RadioGroup.Item, or a Radix Checkbox.Root). The three
 *     convenience wrappers `SelectableCard` / `RadioCard` / `CheckboxCard` do
 *     exactly that and are exported from here (the former card-selectable.tsx /
 *     .md / stories were collapsed into this component + Card.stories/Card.mdx).
 *
 *   // content card
 *   <Card>
 *     <CardHeader>
 *       <CardTitle>Card title</CardTitle>
 *       <CardDescription>Category</CardDescription>
 *       <CardAction><button aria-label="More">···</button></CardAction>
 *     </CardHeader>
 *     <CardContent>Body text.</CardContent>
 *     <CardFooter><Button>Primary</Button></CardFooter>
 *   </Card>
 *
 *   // selectable (radio) — the whole card is the control
 *   <RadioGroup><RadioCard value="a"><CardTitle>Basic</CardTitle></RadioCard></RadioGroup>
 *
 * Tailwind + --c3-style-* tokens only — no SCSS (see references/scss-bem-convention.md
 * for when SCSS is still the right call; this primitive doesn't need it).
 */

// The one surface Figma node 44805-6441 specifies: white bg, a 1px border-border,
// radius-6. Figma has NO shadow variant/token and NO borderless variant — every
// symbol in the node is this exact flat, bordered surface — so there is no
// `variant` prop (the earlier outlined/elevated/flush axis was invented; removed
// 2026-09-29 to match Figma).
const cardSurface =
  "flex w-full flex-col overflow-hidden rounded-[var(--c3-style-border-radius-6)] border border-[var(--c3-style-basic-border-border)] bg-[var(--c3-style-basic-bg-primary)] text-[var(--c3-style-basic-fg-primary)]"

/**
 * Extra classes layered on when the Card is `interactive` (selectable). Keeps the
 * base surface identical to a plain content card and only adds the affordances:
 * pointer cursor, an edge-to-edge hover tint (`::after` overlay), a focus ring,
 * disabled dimming, and — when `data-state="checked"` — a 1px accent border
 * (color-only swap, no width change → no content shift) + selected tint. This is
 * the Figma "Card / Card Base" Selected axis; matches node 44805:6441 exactly
 * (audited 2026-09-29: selected border stays 1px).
 */
const cardInteractiveSurface = [
  // engineering-ignore E3 -- the focus-visible ring is two lines down in this array (scanner reads one string group)
  "group relative cursor-pointer text-left outline-none transition-colors duration-[120ms]",
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-transparent",
  "after:transition-colors after:duration-[120ms] after:content-['']",
  "hover:after:bg-[var(--c3-style-basic-bg-hover)]",
  "focus-visible:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-accent)]",
  "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
  "aria-disabled:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
  "data-[state=checked]:border-[var(--c3-style-basic-border-accent)]",
  "data-[state=checked]:bg-[var(--c3-style-basic-bg-selected)]",
].join(" ")

type CardSize = "sm" | "md" | "lg"

const CardSizeContext = React.createContext<CardSize>("md")

const sizePadding: Record<CardSize, string> = {
  sm: "p-[var(--c3-style-spacing-12)] gap-[var(--c3-style-spacing-8)]",
  md: "p-[var(--c3-style-spacing-16)] gap-[var(--c3-style-spacing-12)]",
  lg: "p-[var(--c3-style-spacing-24)] gap-[var(--c3-style-spacing-16)]",
}

type CardProps = React.ComponentProps<"div"> & {
    size?: CardSize
    /**
     * Render AS the child element (Radix Slot) instead of a `<div>` — used to
     * turn the Card into a real control (`<button>`, Radix radio/checkbox item).
     */
    asChild?: boolean
    /** Apply the selectable surface (cursor, hover, focus ring, selected border/tint). */
    interactive?: boolean
    /**
     * Selected styling hook. Sets `data-state="checked"|"unchecked"` on the root
     * so the selected border/tint apply. For Radix-driven wrappers (RadioCard /
     * CheckboxCard) leave this unset — Radix sets `data-state` itself.
     */
    selected?: boolean
  }

function Card({
  className,
  size = "md",
  asChild = false,
  interactive = false,
  selected,
  children,
  ...props
}: CardProps) {
  const Comp = asChild ? Slot.Root : "div"
  // Only emit data-state when `selected` is controlled here (SelectableCard).
  // For Radix-driven wrappers (RadioCard/CheckboxCard) `selected` is undefined,
  // and we must NOT pass `data-state` at all — otherwise Slot prop-merging would
  // let this `undefined` clobber the `data-state="checked"` Radix sets on its own
  // element, and the selected border/tint would never apply.
  const selectedState =
    selected == null ? {} : { "data-state": selected ? "checked" : "unchecked" }
  return (
    <CardSizeContext.Provider value={size}>
      <Comp
        data-slot="card"
        data-size={size}
        {...selectedState}
        className={cn(
          cardSurface,
          sizePadding[size],
          interactive && cardInteractiveSurface,
          className,
        )}
        {...props}
      >
        {children}
      </Comp>
    </CardSizeContext.Provider>
  )
}

/**
 * Header row — a grid so a multi-line title/description stack sits in column 1
 * while an optional `<CardAction>` pins to column 2, spanning every row.
 */
function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "grid auto-rows-min grid-cols-[1fr_auto] items-start gap-x-[var(--c3-style-spacing-12)] gap-y-[var(--c3-style-spacing-2)]",
        "[&>[data-slot=card-title]]:col-start-1",
        "[&>[data-slot=card-description]]:col-start-1",
        "[&>[data-slot=card-action]]:col-start-2 [&>[data-slot=card-action]]:row-start-1 [&>[data-slot=card-action]]:row-span-full",
        className,
      )}
      {...props}
    />
  )
}

/** Title — regular-heading-h6 spec: 14/20, weight 500. */
function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("truncate text-c3-regular-heading-h6 text-[var(--c3-style-basic-fg-primary)]", className)}
      {...props}
    />
  )
}

/** Description / subtitle — regular-body-p3, secondary color. */
function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]", className)}
      {...props}
    />
  )
}

/** Right-aligned slot next to the title — ghost icon button, chip, or link. */
function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn("flex shrink-0 items-center gap-[var(--c3-style-spacing-4)] self-start", className)}
      {...props}
    />
  )
}

/** Body — regular-body-p3 by default; consumers can override for richer content. */
function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]", className)}
      {...props}
    />
  )
}

/**
 * Full-width list band for row content inside a card (activity feed, recent
 * items, key/value rows). Cancels the card's horizontal padding via a negative
 * margin so the row separators / hover reach the card edges, and stacks its
 * `CardRow` children with a hairline divider between them.
 *
 * Pair it with `CardRow`, which adds the matching horizontal padding back so the
 * row *content* stays inset — the same cancel-then-restore trick `CardFooter`
 * uses. Using the raw negative margin without `CardRow` is the usual cause of a
 * list whose avatars/text run flush to (and get clipped by) the card border.
 *
 *   <CardContent className="p-0">
 *     <CardList>
 *       {items.map((it) => (
 *         <CardRow key={it.id}>
 *           <Avatar type="initials" initials={it.initials} shape="circle" />
 *           <div className="min-w-0 flex-1">…</div>
 *         </CardRow>
 *       ))}
 *     </CardList>
 *   </CardContent>
 */
function CardList({ className, ...props }: React.ComponentProps<"div">) {
  const size = React.useContext(CardSizeContext)
  const inset =
    size === "sm"
      ? "-mx-[var(--c3-style-spacing-12)]"
      : size === "lg"
        ? "-mx-[var(--c3-style-spacing-24)]"
        : "-mx-[var(--c3-style-spacing-16)]"
  return (
    <div
      data-slot="card-list"
      className={cn(
        "flex flex-col divide-y divide-[var(--c3-style-basic-border-border)]",
        inset,
        className,
      )}
      {...props}
    />
  )
}

/**
 * A single row inside `CardList`. Restores the horizontal padding `CardList`
 * cancelled (matching the card's `size`) so content lines up with the header,
 * and adds comfortable vertical padding + gap. Compose freely — avatar/icon,
 * a `min-w-0 flex-1` text stack, trailing meta.
 */
function CardRow({ className, ...props }: React.ComponentProps<"div">) {
  const size = React.useContext(CardSizeContext)
  const pad =
    size === "sm"
      ? "gap-[var(--c3-style-spacing-8)] px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-8)]"
      : size === "lg"
        ? "gap-[var(--c3-style-spacing-16)] px-[var(--c3-style-spacing-24)] py-[var(--c3-style-spacing-16)]"
        : "gap-[var(--c3-style-spacing-12)] px-[var(--c3-style-spacing-16)] py-[var(--c3-style-spacing-12)]"
  return (
    <div data-slot="card-row" className={cn("flex items-center", pad, className)} {...props} />
  )
}

/**
 * Footer / action bar. No border by default — the section gap already reads
 * as separation. Pass `bordered` for a visible rule above the footer.
 */
type CardFooterProps = React.ComponentProps<"div"> & { bordered?: boolean }

function CardFooter({ className, bordered, ...props }: CardFooterProps) {
  const size = React.useContext(CardSizeContext)
  const borderInset =
    size === "sm"
      ? "-mx-[var(--c3-style-spacing-12)] -mb-[var(--c3-style-spacing-12)] px-[var(--c3-style-spacing-12)] py-[var(--c3-style-spacing-8)]"
      : size === "lg"
        ? "-mx-[var(--c3-style-spacing-24)] -mb-[var(--c3-style-spacing-24)] px-[var(--c3-style-spacing-24)] py-[var(--c3-style-spacing-12)]"
        : "-mx-[var(--c3-style-spacing-16)] -mb-[var(--c3-style-spacing-16)] px-[var(--c3-style-spacing-16)] py-[var(--c3-style-spacing-12)]"
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "mt-auto flex items-center gap-[var(--c3-style-spacing-8)]",
        bordered && cn("border-t border-[var(--c3-style-basic-border-border)]", borderInset),
        className,
      )}
      {...props}
    />
  )
}

/**
 * Top-bleed media region (image, chart, thumbnail) — rendered edge-to-edge via
 * a negative margin that cancels the card's own padding, paired with the
 * root's `overflow-hidden` so it still respects the card's corner radius.
 */
type CardMediaProps = React.ComponentProps<"div"> & {
  src?: string
  alt?: string
}

function CardMedia({ className, src, alt = "", children, ...props }: CardMediaProps) {
  const size = React.useContext(CardSizeContext)
  const negative =
    size === "sm"
      ? "-m-[var(--c3-style-spacing-12)]"
      : size === "lg"
        ? "-m-[var(--c3-style-spacing-24)]"
        : "-m-[var(--c3-style-spacing-16)]"
  return (
    <div
      data-slot="card-media"
      className={cn(negative, "relative mb-0 overflow-hidden bg-[var(--c3-style-basic-bg-secondary)]", className)}
      {...props}
    >
      {src ? <img src={src} alt={alt} className="block h-full w-full object-cover" /> : children}
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Selectable Card — the interactive "Selected" axis of the same Figma set
 * (44805:6441). Three flavors share the Card surface + a media/content/indicator
 * layout but differ in the control element they render AS (via Card `asChild`):
 *   - SelectableCard — a <button aria-pressed> (plain toggle, no visible glyph)
 *   - RadioCard      — a Radix RadioGroup.Item (single-choice; inside <RadioGroup>)
 *   - CheckboxCard   — a Radix Checkbox.Root (independent multi-select)
 * All three key their selected styling off `data-state="checked"` on the root —
 * Radix sets it for Radio/Checkbox; SelectableCard sets it via Card `selected`.
 * ───────────────────────────────────────────────────────────────────────────── */

type CardMediaLocation = "none" | "top" | "left"

/** Decorative 16px radio dot — visual only; the whole card is the radio hit target. */
function CardRadioIndicator() {
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex size-4 shrink-0 items-center justify-center self-center rounded-full",
        "border border-[var(--c3-style-basic-border-neutral)]",
        "group-data-[state=checked]:border-[var(--c3-style-basic-border-accent)]",
      )}
    >
      <span className="hidden size-2 rounded-full bg-[var(--c3-style-basic-bg-accent-inverse)] group-data-[state=checked]:block" />
    </span>
  )
}

/** Decorative 16px checkbox — visual only; the whole card is the checkbox hit target. */
function CardCheckboxIndicator() {
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex size-4 shrink-0 items-center justify-center self-center rounded-[var(--c3-style-border-radius-2)]",
        "border border-[var(--c3-style-basic-border-neutral)]",
        "group-data-[state=checked]:border-[var(--c3-style-basic-bg-accent-inverse)] group-data-[state=checked]:bg-[var(--c3-style-basic-bg-accent-inverse)]",
      )}
    >
      <Check className="hidden size-3 text-[var(--c3-style-basic-fg-inverse)] group-data-[state=checked]:block" />
    </span>
  )
}

/** Shared inner layout: media block(s) + a padded row of [content, indicator]. */
function CardSelectableBody({
  media,
  mediaContent,
  indicator,
  children,
}: {
  media: CardMediaLocation
  mediaContent?: React.ReactNode
  indicator?: React.ReactNode
  children: React.ReactNode
}) {
  const contentRow = (
    <div
      data-slot="card-selectable-content"
      className={cn(
        "flex items-start gap-[var(--c3-style-spacing-12)] p-[var(--c3-style-spacing-16)]",
        media === "left" ? "min-w-0 flex-1" : "w-full",
      )}
    >
      <div className="min-w-0 flex-1">{children}</div>
      {indicator}
    </div>
  )

  if (media === "top") {
    return (
      <>
        {mediaContent && (
          <div data-slot="card-selectable-media" className="w-full shrink-0 overflow-hidden">
            {mediaContent}
          </div>
        )}
        {contentRow}
      </>
    )
  }

  if (media === "left") {
    return (
      <>
        {mediaContent && (
          <div data-slot="card-selectable-media" className="h-full w-[98px] shrink-0 self-stretch overflow-hidden">
            {mediaContent}
          </div>
        )}
        {contentRow}
      </>
    )
  }

  return contentRow
}

type CardSelectableSlots = {
  media?: CardMediaLocation
  mediaContent?: React.ReactNode
}

/**
 * A selectable Card wraps the shared body in a `<Card interactive>` that renders
 * `flex-row` (media=left) or `flex-col`. The `p-0` cancels the base Card padding
 * because the selectable body owns its own padding (media bleeds edge-to-edge,
 * content row re-adds the 16px inset).
 */
function selectableCardClasses(media: CardMediaLocation, className?: string) {
  return cn("items-start p-0", media === "left" ? "flex-row" : "flex-col", className)
}

type SelectableCardProps = Omit<React.ComponentProps<"button">, "type"> &
  CardSelectableSlots & {
    /** Controlled selected state. Omit to let the card manage it. */
    selected?: boolean
    /** Initial selected state when uncontrolled. Default `false`. */
    defaultSelected?: boolean
    onSelectedChange?: (selected: boolean) => void
  }

/** Plain selectable card — no radio/checkbox glyph, just border + tint. */
function SelectableCard({
  className,
  media = "none",
  mediaContent,
  selected: selectedProp,
  defaultSelected = false,
  onSelectedChange,
  onClick,
  children,
  ...props
}: SelectableCardProps) {
  const [selected, setSelected] = useControllableState(selectedProp, defaultSelected, onSelectedChange)
  return (
    <Card
      asChild
      interactive
      selected={selected}
      className={selectableCardClasses(media, className)}
    >
      <button
        type="button"
        data-slot="selectable-card"
        aria-pressed={selected}
        onClick={(event) => {
          setSelected(!selected)
          onClick?.(event)
        }}
        {...props}
      >
        <CardSelectableBody media={media} mediaContent={mediaContent}>
          {children}
        </CardSelectableBody>
      </button>
    </Card>
  )
}

type RadioCardProps = React.ComponentProps<typeof RadioGroupPrimitive.Item> & CardSelectableSlots

/** Radio-controlled selectable card — must be rendered inside a `<RadioGroup>`. */
function RadioCard({ className, media = "none", mediaContent, children, ...props }: RadioCardProps) {
  return (
    <Card asChild interactive className={selectableCardClasses(media, className)}>
      <RadioGroupPrimitive.Item data-slot="radio-card" {...props}>
        <CardSelectableBody media={media} mediaContent={mediaContent} indicator={<CardRadioIndicator />}>
          {children}
        </CardSelectableBody>
      </RadioGroupPrimitive.Item>
    </Card>
  )
}

type CheckboxCardProps = React.ComponentProps<typeof CheckboxPrimitive.Root> & CardSelectableSlots

/** Checkbox-controlled selectable card — independent, multi-select. */
function CheckboxCard({ className, media = "none", mediaContent, children, ...props }: CheckboxCardProps) {
  return (
    <Card asChild interactive className={selectableCardClasses(media, className)}>
      <CheckboxPrimitive.Root data-slot="checkbox-card" {...props}>
        <CardSelectableBody media={media} mediaContent={mediaContent} indicator={<CardCheckboxIndicator />}>
          {children}
        </CardSelectableBody>
      </CheckboxPrimitive.Root>
    </Card>
  )
}

export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardAction,
  CardContent,
  CardList,
  CardRow,
  CardFooter,
  CardMedia,
  SelectableCard,
  RadioCard,
  CheckboxCard,
}
export type {
  CardProps,
  CardSize,
  CardFooterProps,
  CardMediaProps,
  CardMediaLocation,
  SelectableCardProps,
  RadioCardProps,
  CheckboxCardProps,
}
