import * as React from "react"
import { cva } from "class-variance-authority"
import { Circle } from "lucide-react"

import { cn } from "@/lib/utils"
import { Avatar } from "@/components/ui/avatar"

/**
 * c3 Timeline — a sequence of dated events (Figma "Timeline" set 45084-30650) built from
 * Timeline Steps (Figma "Timeline Step" set 45084-28880).
 *
 * Axes (Figma -> code):
 *   Timeline  Variant {Default, Dot, Bar}      -> variant: default | dot | bar
 *   Timeline  Orientation {Horizontal, Vertical} -> orientation: horizontal | vertical
 *   Step      Variation {Default, Dot, Bar}    -> variant (inherited from <Timeline>)
 *   Step      Orientation                      -> orientation (inherited from <Timeline>)
 *   Step      State {Past, Current, Future}    -> state: past | current | future
 *   Step      Show Line#43921:7                -> showLine (Default/Dot only; Bar has no line)
 *   Step      Show Step Number#45073:30        -> timestamp (rendered when provided)
 *   Step      "Event Name" text                -> title
 *   Step      Show Subtitle#43893:0            -> subtitle (rendered when provided)
 *   Step      Additional Content#45084:205 + Timeline Content slot -> children
 *
 * Indicators:
 *   default -> Ion Avatar Shape=Circle, Type=Icon, Size=16-xxs (50567:77601), lucide user.
 *   dot     -> Lucide Icons/circle (14580:339896), 16px, 1px stroke, basic/fg/primary.
 *   bar     -> 4px rule; past/current basic/bg/neutral-inverse, future basic/bg/neutral.
 * The Default/Dot connecting line is 1px: past basic/border/neutral, current/future
 * basic/border/border (the line after the current step reads as "not yet").
 *
 * A <TimelineStep> is an <li> and always sits in a <Timeline>. The Timeline's variant +
 * orientation apply to every step (each Figma Timeline slot only holds steps of its own
 * Variation/Orientation), so a step can't render an undrawn mix. A one-step Timeline is
 * the standalone Figma Timeline Step.
 *
 * Pure Tailwind + text-c3-* utilities; role-layer --c3-style-* tokens only.
 */

type TimelineVariant = "default" | "dot" | "bar"
type TimelineOrientation = "horizontal" | "vertical"
type TimelineStepState = "past" | "current" | "future"

type TimelineContextValue = {
  variant: TimelineVariant
  orientation: TimelineOrientation
}

const TimelineContext = React.createContext<TimelineContextValue | null>(null)

// Figma Timeline 45084-30644 (horizontal: row) / 45084-30647 (vertical: column,
// items-start). The Figma slot frame inside the root is collapsed into the <ol>.
// Horizontal is items-start, not Figma's items-center: centering re-aligns shorter
// steps when one grows (wrapped title / extra content), so the indicators stop lining
// up. Approved deviation 2026-10-14; flagged for design. Equal-height steps render the same.
const timelineVariants = cva("m-0 flex list-none p-0", {
  variants: {
    orientation: {
      horizontal: "w-full items-start",
      vertical: "w-full flex-col items-start",
    },
  },
})

type TimelineProps = React.ComponentProps<"ol"> & {
  /** Figma `Variant`. The step indicator: an avatar, a circle dot, or a bar. Default `default`. */
  variant?: TimelineVariant
  /** Figma `Orientation`. Steps run left to right or top to bottom. Default `horizontal`. */
  orientation?: TimelineOrientation
}

function Timeline({
  className,
  variant = "default",
  orientation = "horizontal",
  children,
  ...props
}: TimelineProps) {
  return (
    <TimelineContext.Provider value={{ variant, orientation }}>
      <ol
        data-slot="timeline"
        data-variant={variant}
        data-orientation={orientation}
        className={cn(timelineVariants({ orientation }), className)}
        {...props}
      >
        {children}
      </ol>
    </TimelineContext.Provider>
  )
}

// Step root. Horizontal (45084:28881): column, gap 8, pr 4, fills its share of the row
// (Timeline instances: flex 1 0 0). Vertical (45084:28909): row, gap 8, min-h 56, pb 4,
// full width.
const stepVariants = cva("relative flex gap-[var(--c3-style-spacing-8)] items-start", {
  variants: {
    orientation: {
      horizontal: "min-w-0 flex-1 flex-col pr-[var(--c3-style-spacing-4)]",
      vertical: "min-h-14 w-full pb-[var(--c3-style-spacing-4)]",
    },
  },
})

// Label (45084:28885 / 45084:29596 / 45084:29916): column, gap 4, pr 8. Vertical
// Default/Dot add pb 16; vertical Bar adds py 8.
const labelVariants = cva(
  "flex min-w-0 flex-col items-start gap-[var(--c3-style-spacing-4)] pr-[var(--c3-style-spacing-8)]",
  {
    variants: {
      layout: {
        horizontal: "w-full",
        "vertical-indicator": "flex-1 pb-[var(--c3-style-spacing-16)]",
        "vertical-bar": "flex-1 py-[var(--c3-style-spacing-8)]",
      },
    },
  },
)

// Connecting line (Divider 45084:28884 past / 45084:29538 current+future).
const lineVariants = cva("rounded-[var(--c3-style-border-radius-rounded)]", {
  variants: {
    orientation: {
      horizontal: "h-px min-w-px flex-1",
      vertical: "min-h-px w-px flex-1",
    },
    state: {
      past: "bg-[var(--c3-style-basic-border-neutral)]",
      current: "bg-[var(--c3-style-basic-border-border)]",
      future: "bg-[var(--c3-style-basic-border-border)]",
    },
  },
})

// Bar indicator (Step Indicator 45084:29945 / 29947 / 29949 horizontal, 29951 / 29953 /
// 29955 vertical).
const barVariants = cva("shrink-0", {
  variants: {
    orientation: {
      horizontal: "h-1 w-full",
      vertical: "w-1 self-stretch",
    },
    state: {
      past: "bg-[var(--c3-style-basic-bg-neutral-inverse)]",
      current: "bg-[var(--c3-style-basic-bg-neutral-inverse)]",
      future: "bg-[var(--c3-style-basic-bg-neutral)]",
    },
  },
})

type TimelineStepProps = Omit<React.ComponentProps<"li">, "title"> & {
  /** Figma `State`. Past and current steps are done or underway; future steps are not. Default `past`. */
  state?: TimelineStepState
  /** The event name (Figma "Event Name", C3 Regular/Label/L2). Wraps. */
  title: React.ReactNode
  /** Figma `Show Step Number` text ("MM/DD/YYYY 00:00", Label/L3). Rendered when provided; one line, truncates. */
  timestamp?: React.ReactNode
  /** Figma `Show Subtitle` text (Body/P3). Rendered when provided. Wraps. */
  subtitle?: React.ReactNode
  /** Figma `Show Line`. The 1px line to the next step (default and dot variants only). Turn it off on the last step. Default `true`. */
  showLine?: boolean
  /** Glyph inside the default variant's 16px Avatar (the Avatar's Figma `icon` swap). Default lucide `User`. */
  icon?: React.ReactNode
  /** Figma `Additional Content` + `Timeline Content` slot: content under the subtitle. */
  children?: React.ReactNode
}

function TimelineStep({
  className,
  state = "past",
  title,
  timestamp,
  subtitle,
  showLine = true,
  icon,
  children,
  ...props
}: TimelineStepProps) {
  const timeline = React.useContext(TimelineContext)
  if (timeline == null) {
    throw new Error("<TimelineStep> must be rendered inside a <Timeline>.")
  }
  const { variant, orientation } = timeline
  const isBar = variant === "bar"

  const label = (
    <div
      data-slot="timeline-step-label"
      className={labelVariants({
        layout:
          orientation === "horizontal" ? "horizontal" : isBar ? "vertical-bar" : "vertical-indicator",
      })}
    >
      {timestamp != null ? (
        <span
          data-slot="timeline-step-timestamp"
          className="max-w-full truncate text-c3-regular-label-l3 text-[var(--c3-style-basic-fg-secondary)]"
        >
          {timestamp}
        </span>
      ) : null}
      <span
        data-slot="timeline-step-title"
        className="w-full break-words text-c3-regular-label-l2 text-[var(--c3-style-basic-fg-primary)]"
      >
        {title}
      </span>
      {subtitle != null ? (
        <span
          data-slot="timeline-step-subtitle"
          className="w-full break-words text-pretty text-c3-regular-body-p3 text-[var(--c3-style-basic-fg-secondary)]"
        >
          {subtitle}
        </span>
      ) : null}
      {children != null ? (
        <div data-slot="timeline-step-content" className="w-full">
          {children}
        </div>
      ) : null}
    </div>
  )

  return (
    <li
      data-slot="timeline-step"
      data-state={state}
      data-variant={variant}
      data-orientation={orientation}
      aria-current={state === "current" ? "step" : undefined}
      className={cn(stepVariants({ orientation }), className)}
      {...props}
    >
      {isBar ? (
        <span
          aria-hidden="true"
          data-slot="timeline-step-bar"
          className={barVariants({ orientation, state })}
        />
      ) : (
        // Step Indicator V4 (45084:28882): indicator + line, gap 4.
        <span
          aria-hidden="true"
          data-slot="timeline-step-indicator"
          className={cn(
            "flex shrink-0 items-center gap-[var(--c3-style-spacing-4)]",
            orientation === "horizontal" ? "w-full" : "flex-col self-stretch",
          )}
        >
          {variant === "default" ? (
            <Avatar type="icon" shape="circle" size="xxs" icon={icon} />
          ) : (
            <Circle
              data-slot="timeline-step-dot"
              className="size-4 shrink-0 text-[var(--c3-style-basic-fg-primary)]"
              strokeWidth={1.5}
            />
          )}
          {showLine ? (
            <span data-slot="timeline-step-line" className={lineVariants({ orientation, state })} />
          ) : null}
        </span>
      )}
      {label}
    </li>
  )
}

export { Timeline, TimelineStep }
export type {
  TimelineProps,
  TimelineStepProps,
  TimelineVariant,
  TimelineOrientation,
  TimelineStepState,
}
