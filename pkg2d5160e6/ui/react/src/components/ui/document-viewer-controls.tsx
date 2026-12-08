import * as React from "react"
import {
  Bold,
  Italic,
  ListIndentDecrease,
  ListIndentIncrease,
  Maximize,
  Plus,
  Redo2,
  Strikethrough,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignJustify,
  TextAlignStart,
  Type,
  Underline,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "./button"
import { Combobox } from "./combobox"
import { FloatingPanel, FloatingPanelSeparator } from "./floating-panel"
import { NumberInput } from "./number-input"
import { SegmentedButton, SegmentedButtonItem } from "./segmented-button"
import {
  DEFAULT_DOCUMENT_FONTS,
  type DocumentBlockStyle,
  type DocumentEditor,
  type DocumentFontOption,
} from "./use-document-editor"

/**
 * The document controls. Components only (React Fast Refresh); data lives in
 * use-document-editor.ts.
 *
 *   DocumentEditorToolbar      PUBLIC (re-exported from document-viewer.tsx) — the
 *                              formatting toolbar the page puts in an Action Bar.
 *   DocumentViewerZoomControls internal — <DocumentViewer> renders it from
 *                              `showBottomControls`.
 */

/* ----------------------------------------------------- Formatting toolbar */

/** Block styles = the four `_Document Page` text styles (46532:37785). The
 *  Combobox's Figma text is "Paragraph" (52804:61492). */
const BLOCK_OPTIONS: { value: DocumentBlockStyle; label: string }[] = [
  { value: "display", label: "Display" },
  { value: "section-header", label: "Section Header" },
  { value: "large-paragraph", label: "Large Paragraph" },
  { value: "paragraph", label: "Paragraph" },
]

type SegmentItem = { icon: React.ReactNode; label: string; pressed?: boolean; onClick: () => void }

/** Figma `Segmented Button` (Size=sm, Hug vs Fill=no; Segments Border=yes, Label=off,
 *  Select=no). Selection is DERIVED from the editor, so the group is controlled
 *  and `onValueChange` is a no-op: a click runs the item's command and the next
 *  render reflects the selection's real formatting. `preventDefault` on mousedown
 *  keeps the document's text selection. */
function FormatSegments({ label, items }: { label: string; items: SegmentItem[] }) {
  return (
    <SegmentedButton
      type="multiple"
      size="sm"
      aria-label={label}
      className="shrink-0"
      value={items.filter((it) => it.pressed).map((it) => it.label)}
      onValueChange={() => {}}
    >
      {items.map((it) => (
        <SegmentedButtonItem
          key={it.label}
          value={it.label}
          icon={it.icon}
          aria-label={it.label}
          onMouseDown={(e) => e.preventDefault()}
          onClick={it.onClick}
        />
      ))}
    </SegmentedButton>
  )
}

/** Font-size field: Figma `Number Input` (Integer, sm, Increment Buttons, 110w,
 *  text "16"). Typing keeps a local draft and commits on Enter / blur, so the
 *  editor isn't re-styled (and re-focused) on every keystroke. */
function FontSizeInput({ editor }: { editor: DocumentEditor }) {
  const size = editor.state.fontSize ?? 16
  const [draft, setDraft] = React.useState<string | null>(null)
  const commit = () => {
    if (draft == null) return
    const n = Math.round(Number(draft))
    setDraft(null)
    if (Number.isFinite(n) && n >= 1) editor.setFontSize(n)
  }
  return (
    <NumberInput
      size="sm"
      valueType="integer"
      className="w-[110px] shrink-0"
      aria-label="Font size"
      placeholder="16"
      min={1}
      value={draft ?? (editor.state.active ? String(size) : "")}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          commit()
        }
      }}
      onDecrement={() => editor.setFontSize(Math.max(1, size - 1))}
      onIncrement={() => editor.setFontSize(size + 1)}
    />
  )
}

/** Figma `Separator` in the Action Bar `Left Actions` row: a 1×32 vertical rule in
 *  basic/border/border, the row's full height. (The library `Separator` is horizontal-only.) */
function ToolbarSeparator() {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      data-slot="document-editor-toolbar-separator"
      className="h-8 w-px shrink-0 bg-[var(--c3-style-basic-border-border)]"
    />
  )
}

type DocumentEditorToolbarProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The controller from `useDocumentEditor()`. Pass the SAME one to `<DocumentViewer editor>`. */
  editor: DocumentEditor
  /** Fonts offered by the font Combobox. Default `DEFAULT_DOCUMENT_FONTS` (Inter, Arial). */
  fonts?: DocumentFontOption[]
  /** Handler for the "Insert" button. */
  onInsert?: () => void
}

/**
 * The document formatting toolbar. Figma: the Pages-file editor screens
 * (1704-13510, 304-3166, 304-3818) put it in a second Action Bar row —
 * `Action Bar / Action Bar Example` → `Action Bar Base` → `Left Actions` (row, gap 8,
 * 32 tall). Place it in `<ActionBar leftActions={…}>`. In order:
 * Ghost Icon Button `undo-2` · `redo-2` · | · Combobox sm 120w "Paragraph" · | ·
 * Combobox sm 120w Lucide `type` + "Arial" · | · Number Input sm 110w "16" · | ·
 * B / I / U / S · | · align start / center / end / justify · | · indent decrease /
 * increase · | · Ghost Button neutral sm Lucide `plus` "Insert".
 * Every control drives the document through `editor`.
 */
function DocumentEditorToolbar({
  editor,
  fonts = DEFAULT_DOCUMENT_FONTS,
  onInsert,
  className,
  ...props
}: DocumentEditorToolbarProps) {
  const { state } = editor
  // Figma draws the three fields Filled=No (placeholder "Paragraph" / "Arial" / "16" in
  // fg-secondary). So until the selection is in the document, show the placeholders; once
  // it is, show the selection's real block style / font (falling back to the first option).
  const font = !state.active
    ? null
    : state.fontFamily
      ? fonts.find((f) => f.matches.includes(state.fontFamily!))
      : fonts[0]

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      data-slot="document-editor-toolbar"
      className={cn("flex h-8 min-w-0 items-center gap-[var(--c3-style-spacing-8)]", className)}
      {...props}
    >
      {/* Undo / Redo — Ghost Icon Button style=neutral size=sm, Lucide `undo-2` / `redo-2`
          (2633:14306 / 2633:14317 in 1704-13510), then a Separator. */}
      <Button
        variant="ghost"
        appearance="neutral"
        size="icon-sm"
        className="shrink-0"
        aria-label="Undo"
        onMouseDown={(e) => e.preventDefault()}
        onClick={editor.undo}
      >
        <Undo2 />
      </Button>
      <Button
        variant="ghost"
        appearance="neutral"
        size="icon-sm"
        className="shrink-0"
        aria-label="Redo"
        onMouseDown={(e) => e.preventDefault()}
        onClick={editor.redo}
      >
        <Redo2 />
      </Button>
      <ToolbarSeparator />
      {/* Combobox `Clear Result` is on in Figma, but a block style / font must always have a
          value, so the X is suppressed (clearable={false}). */}
      <div className="w-[120px] shrink-0">
        <Combobox
          size="sm"
          aria-label="Text style"
          placeholder="Paragraph"
          clearable={false}
          options={BLOCK_OPTIONS}
          value={state.active ? state.block : null}
          onValueChange={(v) => v && editor.setBlock(v as DocumentBlockStyle)}
        />
      </div>
      <ToolbarSeparator />
      <div className="w-[120px] shrink-0">
        <Combobox
          size="sm"
          aria-label="Font"
          placeholder="Arial"
          clearable={false}
          leftIcon={<Type />}
          options={fonts.map(({ value, label }) => ({ value, label }))}
          value={font?.value ?? null}
          onValueChange={(v) => {
            const next = fonts.find((f) => f.value === v)
            if (next) editor.setFontFamily(next.family)
          }}
        />
      </div>
      <ToolbarSeparator />
      <FontSizeInput editor={editor} />
      <ToolbarSeparator />
      <FormatSegments
        label="Text formatting"
        items={[
          { icon: <Bold />, label: "Bold", pressed: state.bold, onClick: editor.toggleBold },
          { icon: <Italic />, label: "Italic", pressed: state.italic, onClick: editor.toggleItalic },
          { icon: <Underline />, label: "Underline", pressed: state.underline, onClick: editor.toggleUnderline },
          { icon: <Strikethrough />, label: "Strikethrough", pressed: state.strikethrough, onClick: editor.toggleStrikethrough },
        ]}
      />
      <ToolbarSeparator />
      <FormatSegments
        label="Alignment"
        items={(
          [
            ["left", <TextAlignStart />, "Align Left"],
            ["center", <TextAlignCenter />, "Align Center"],
            ["right", <TextAlignEnd />, "Align Right"],
            ["justify", <TextAlignJustify />, "Justify"],
          ] as const
        ).map(([align, icon, label]) => ({
          icon,
          label,
          pressed: state.active && state.align === align,
          onClick: () => editor.setAlign(align),
        }))}
      />
      <ToolbarSeparator />
      <FormatSegments
        label="Indentation"
        items={[
          { icon: <ListIndentDecrease />, label: "Decrease Indent", onClick: editor.outdent },
          { icon: <ListIndentIncrease />, label: "Increase Indent", onClick: editor.indent },
        ]}
      />
      <ToolbarSeparator />
      <Button
        variant="ghost"
        appearance="neutral"
        size="sm"
        className="shrink-0"
        leadingIcon={<Plus className="size-4" />}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onInsert}
      >
        Insert
      </Button>
    </div>
  )
}

/* ---------------------------------------------------------- Bottom Controls */

/**
 * Figma `Bottom Controls` (52804:60893, PDF only): a Floating Panel Small Toolbar -
 * Vertical (52804:60988) with Ghost Icon Buttons (neutral, sm = 28px) Lucide
 * `zoom-in` · `zoom-out` · Separator · `maximize`.
 */
function DocumentViewerZoomControls({
  onZoomOut,
  onZoomIn,
  canZoomOut,
  canZoomIn,
  fullscreen,
  onToggleFullscreen,
}: {
  onZoomOut: () => void
  onZoomIn: () => void
  canZoomOut: boolean
  canZoomIn: boolean
  fullscreen: boolean
  onToggleFullscreen: () => void
}) {
  return (
    <FloatingPanel
      type="small"
      orientation="vertical"
      data-slot="document-viewer-zoom-controls"
      role="toolbar"
      aria-label="View"
      aria-orientation="vertical"
    >
      <Button variant="ghost" appearance="neutral" size="icon-sm" aria-label="Zoom In" disabled={!canZoomIn} onClick={onZoomIn}>
        <ZoomIn />
      </Button>
      <Button variant="ghost" appearance="neutral" size="icon-sm" aria-label="Zoom Out" disabled={!canZoomOut} onClick={onZoomOut}>
        <ZoomOut />
      </Button>
      <FloatingPanelSeparator />
      <Button
        variant="ghost"
        appearance="neutral"
        size="icon-sm"
        aria-label={fullscreen ? "Exit Full Screen" : "Full Screen"}
        aria-pressed={fullscreen}
        onClick={onToggleFullscreen}
      >
        <Maximize />
      </Button>
    </FloatingPanel>
  )
}

export { DocumentEditorToolbar, DocumentViewerZoomControls }
export type { DocumentEditorToolbarProps }
