import { cn } from "@/lib/utils"

// The one surface Figma draws for every notification card symbol (Card
// 46439-43173 and each card in the Stack 46492-3798): white bg, 1px
// border-border, 6px radius, lg drop shadow (Shadow/default/lg), 400px wide,
// padding 16px. Shared by notification-card.tsx and notification-stack.tsx.
// The 1px stroke is INSIDE in Figma (46439:35526 strokeAlign=INSIDE, 400×164 with
// content at x16/y16), so it must take no layout: an inset outline, not a CSS
// border (a border made the card 166px with content at 17/17).
export const notificationCardSurface = cn(
  "flex w-[400px] flex-col overflow-hidden",
  "rounded-[var(--c3-style-border-radius-6)]",
  "outline-1 outline-solid -outline-offset-1 outline-[var(--c3-style-basic-border-border)]",
  "bg-[var(--c3-style-basic-bg-overlay)]",
  "shadow-[var(--c3-style-shadow-default-lg)]",
  "p-[var(--c3-style-spacing-16)]",
)
