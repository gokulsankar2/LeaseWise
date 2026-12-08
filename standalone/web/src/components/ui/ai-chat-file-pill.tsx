/**
 * AiChatFilePill — one file-attachment pill (registry `ai-chat-input` →
 * code.parts; documented on the AiChatInput page, ./ai-chat-input.md).
 *
 * Figma "AI Chat / Input / File Pill" 45573-12657 is a CHILD set of the Input,
 * so it is folded into the composer's doc/story rather than standing alone.
 * Import from "@/components/ui/ai-chat" (the family barrel).
 */
import * as React from "react"
import { File, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Avatar } from "@/components/ui/avatar"
import { ListItem } from "@/components/ui/list-item"
import { GhostIconButton } from "./ai-chat-shared"

// ---------------------------------------------------------------------------
// AiChatFilePill — Figma "AI Chat /  Input / File Pill" 45573-12657.
// Style axis (the set's ONLY property): Input 44629:14852 | Sent Message 45573:12658.
// Read from both nodes:
//   frame   — bg basic-bg-primary, 1px basic-border-border, radius rounded-field
//             (6px), w-200; Sent Message also caps max-w-328.
//   row     — List Item 0/0 → p-8 (Vertical/Horizontal Spacing 8), gap-8.
//   avatar  — an Avatar INSTANCE: Shape=Square · Type=Icon · Size=32 (main
//             50567:78341) → <Avatar shape="rounded" size="md">. Surface chart-5
//             #f1f5f9 = deco-slate-bg (slate-100) ✓, border basic-border-border,
//             radius 8. Glyph = Lucide Icons/file, 20px, fill basic/fg/primary.
//   text    — label L3 Medium 12/12 fg-primary, 1 line, truncates with an ending
//             ellipsis (textTruncation=ENDING, maxLines=1); value P3 12/16
//             fg-secondary (no truncation).
//   action  — Input only: Ghost Icon Button 28px, Lucide Icons/x 16px in
//             basic/fg/neutral. Sent Message has no actions slot.
// Figma placeholder copy: label "File Name.file", value "Size".
// ---------------------------------------------------------------------------

type AiChatFilePillProps = Omit<React.ComponentProps<typeof ListItem>, "label" | "value"> & {
  /** File name (Figma "Label", e.g. "File Name.file"). */
  label: React.ReactNode
  /** File meta (Figma "Primary Value", e.g. "Size"). */
  value?: React.ReactNode
  /** Leading glyph inside the 32px Avatar (rendered 20px). Default = lucide `File` (Figma Lucide Icons/file). */
  icon?: React.ReactNode
  /** Figma `Style`. "input" (Style=Input) shows the remove action; "sent" (Style=Sent Message) omits it. Default "input". */
  variant?: "input" | "sent"
  /** Called when the remove action is pressed (input variant only). */
  onRemove?: () => void
}

function AiChatFilePill({
  className,
  label,
  value,
  icon,
  variant = "input",
  onRemove,
  ...props
}: AiChatFilePillProps) {
  return (
    <ListItem
      data-slot="ai-chat-file-pill"
      data-variant={variant}
      hSpacing={8}
      vSpacing={8}
      avatar={
        <Avatar
          type="icon"
          shape="rounded"
          size="md"
          aria-hidden="true"
          // Figma pill glyph fill = basic/fg/primary (Avatar base paints fg-secondary).
          icon={icon ?? <File className="text-[var(--c3-style-basic-fg-primary)]" />}
        />
      }
      label={
        // Figma Label (I…;51423:5363): textTruncation=ENDING, maxLines=1, width
        // FILL → one line with a trailing ellipsis. The inner span carries the
        // ellipsis (text-overflow doesn't apply to a flex container's text).
        <span data-slot="ai-chat-file-pill-name" className="min-w-0 truncate">
          {label}
        </span>
      }
      labelClassName="min-w-0 flex-1"
      labelEmphasis
      value={value}
      valueEmphasis={false}
      actions={
        variant === "input" ? (
          <GhostIconButton aria-label="Remove file" onClick={onRemove}>
            <X className="size-4" />
          </GhostIconButton>
        ) : undefined
      }
      className={cn(
        // Figma frame stroke is strokeAlign=INSIDE (52px frame = 52px List Item):
        // an inset outline draws it without adding layout (a CSS border would
        // make the pill 54px). See tailwind-styling-gotchas.md (Badge fix).
        // shrink-0: Figma pill is fixed w-200 inside the horizontally scrolling
        // File Pills row — with a truncating label it would otherwise flex-shrink.
        "w-[200px] shrink-0 rounded-[var(--c3-style-border-radius-6)] bg-[var(--c3-style-basic-bg-primary)] outline outline-1 -outline-offset-1 outline-[var(--c3-style-basic-border-border)]",
        variant === "sent" && "max-w-[328px]",
        className,
      )}
      {...props}
    />
  )
}

export { AiChatFilePill }
export type { AiChatFilePillProps }
