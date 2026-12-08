import * as React from "react"
import { Accordion as AccordionPrimitive } from "radix-ui"
import { ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"
import "./accordion.scss"

/* =============================================================================
   c3 Accordion — wraps Radix `Accordion` with four visual variants:

     variant="default"        flush list, hairline divider under every item
     variant="split"          each item is its own bordered/rounded card, gap between
     variant="filled"         flush list, bottom divider + horizontal inset (no fill)
     variant="card-separate"  bordered/rounded card whose header sits in its own
                              p-16 cell above a hairline, with the content below
                              (Figma "Card - Seperate header")

   Sizes (default/sm/xs) drive header typography and item padding. The item's
   bottom padding grows on open (see accordion.scss) — a resting/expanded
   padding split that matches the Figma "Opened" vs "Not opened" item frames.

   Figma: Group 15217-41213 · Items 324-856 · Header 45528-13237
   ============================================================================= */

type AccordionVariant = "default" | "split" | "filled" | "card-separate"
type AccordionSize = "default" | "sm" | "xs"

type AccordionContextValue = { variant: AccordionVariant; size: AccordionSize }
const AccordionContext = React.createContext<AccordionContextValue>({
  variant: "default",
  size: "default",
})

type AccordionProps = React.ComponentProps<typeof AccordionPrimitive.Root> & {
  variant?: AccordionVariant
  size?: AccordionSize
}

function Accordion({ className, variant = "default", size = "default", ...props }: AccordionProps) {
  return (
    <AccordionContext.Provider value={{ variant, size }}>
      <AccordionPrimitive.Root
        data-slot="accordion"
        data-variant={variant}
        data-size={size}
        className={cn("accordion", `accordion--${variant}`, "flex flex-col", className)}
        {...props}
      />
    </AccordionContext.Provider>
  )
}

type AccordionItemProps = React.ComponentProps<typeof AccordionPrimitive.Item> & {
  /** Bottom hairline under the item. Default true for `default`/`filled`; ignored for `split`/`card-separate` (cards carry their own border). */
  divider?: boolean
}

function AccordionItem({ className, divider = true, ...props }: AccordionItemProps) {
  const { variant, size } = React.useContext(AccordionContext)
  const isCard = variant === "split" || variant === "card-separate"
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      data-variant={variant}
      data-size={size}
      data-divider={!isCard && divider}
      className={cn(
        "accordion__item",
        `accordion__item--${variant}`,
        `accordion__item--size-${size}`,
        "flex flex-col",
        className,
      )}
      {...props}
    />
  )
}

type AccordionTriggerProps = React.ComponentProps<typeof AccordionPrimitive.Trigger> & {
  /**
   * Chevron placement (Figma "Chevron Location"):
   *  - "end"          chevron trailing, pushed to the far edge (Figma "Right", default)
   *  - "start"        chevron leading the label (Figma "Left")
   *  - "end-trailing" chevron hugging the label, resting as a right-pointing ›
   *                   that rotates up on open (Figma "Right - Trailing")
   *  - "hidden"       no chevron (Figma "Hidden"); the whole header stays clickable
   */
  iconPosition?: "start" | "end" | "end-trailing" | "hidden"
}

function AccordionTrigger({ className, children, iconPosition = "end", ...props }: AccordionTriggerProps) {
  const { size } = React.useContext(AccordionContext)
  const chevron =
    iconPosition === "hidden" ? null : (
      <ChevronDown className="accordion__chevron shrink-0 size-4" aria-hidden="true" />
    )
  // "end-trailing" hugs the label to the chevron; the others let the label fill
  // the row so the chevron is pushed to the far edge (or sits first for "start").
  const trailing = iconPosition === "end-trailing"
  return (
    <AccordionPrimitive.Header className="accordion__header flex">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        data-size={size}
        data-icon-position={iconPosition}
        className={cn(
          "accordion__trigger",
          `accordion__trigger--size-${size}`,
          "flex min-w-0 items-center gap-3 text-left font-sans outline-hidden",
          trailing ? "flex-none max-w-full" : "flex-1",
          "focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          size === "default" ? "text-c3-regular-heading-h6" : "text-c3-bold-body-p3",
          className,
        )}
        {...props}
      >
        {iconPosition === "start" && chevron}
        <span className={cn("accordion__trigger-label min-w-0 truncate", !trailing && "flex-1")}>
          {children}
        </span>
        {(iconPosition === "end" || iconPosition === "end-trailing") && chevron}
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  )
}

function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof AccordionPrimitive.Content>) {
  // Radix marks every open panel role="region" (named by its trigger). With
  // `type="multiple"` that floods the landmark list and duplicates names when
  // headers repeat, so — per the ARIA APG's guidance against landmark
  // proliferation — panels are plain content by default. The trigger's
  // aria-controls still links header → panel. Pass `role="region"` to opt a
  // single prominent panel back in (Radix then keeps its aria-labelledby).
  const landmark = props.role === "region"
  return (
    <AccordionPrimitive.Content
      data-slot="accordion-content"
      className={cn("accordion__content text-c3-regular-body-p3", className)}
      {...(landmark ? {} : { role: undefined, "aria-labelledby": undefined })}
      {...props}
    >
      <div className="accordion__content-inner">{children}</div>
    </AccordionPrimitive.Content>
  )
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent }
export type { AccordionVariant, AccordionSize }
