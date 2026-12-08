import * as React from "react"

/**
 * useDocumentEditor — the controller that lets a page toolbar style the text of
 * an editable `paged` / `pageless` <DocumentViewer>. Lives in its own module so
 * document-viewer.tsx only exports components (React Fast Refresh).
 *
 *   const editor = useDocumentEditor()
 *   <Toolbar editor={editor} />                          // calls commands, reads editor.state
 *   <DocumentViewer type="paged" editable editor={editor} />
 */

/** Block styles — the four text styles the Figma page content uses (46532:37785):
 *  D3 "Display text", H4 "Section header", P1 "Large Paragraph Text", R2 (Body Reading) body. */
type DocumentBlockStyle = "display" | "section-header" | "large-paragraph" | "paragraph"
type DocumentTextAlign = "left" | "center" | "right" | "justify"

type DocumentEditorState = {
  /** True while the selection is inside the connected editor. */
  active: boolean
  block: DocumentBlockStyle
  /** First family of the selection's computed font (e.g. "Inter", "Arial"). */
  fontFamily: string | null
  /** Selection's computed font size in px. */
  fontSize: number | null
  bold: boolean
  italic: boolean
  underline: boolean
  strikethrough: boolean
  align: DocumentTextAlign
}

type DocumentEditor = {
  state: DocumentEditorState
  toggleBold: () => void
  toggleItalic: () => void
  toggleUnderline: () => void
  toggleStrikethrough: () => void
  setAlign: (align: DocumentTextAlign) => void
  indent: () => void
  outdent: () => void
  /** Undo the last edit (the editor's native undo stack). */
  undo: () => void
  /** Redo the last undone edit. */
  redo: () => void
  setBlock: (block: DocumentBlockStyle) => void
  setFontFamily: (family: string) => void
  setFontSize: (px: number) => void
  /** @internal — called by <DocumentViewer editor> to bind its editable surface. */
  connect: (el: HTMLElement | null, onMutate: () => void) => void
}

const IDLE_STATE: DocumentEditorState = {
  active: false,
  block: "paragraph",
  fontFamily: null,
  fontSize: null,
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  align: "left",
}

const BLOCK_TAG: Record<DocumentBlockStyle, string> = {
  display: "h1",
  "section-header": "h2",
  "large-paragraph": "p",
  paragraph: "p",
}

function exec(command: string, value?: string) {
  // Inline styles instead of <b>/<font> so formatting is plain CSS on spans.
  document.execCommand("styleWithCSS", false, "true")
  document.execCommand(command, false, value)
}

function blockStyleOf(node: Node | null, root: HTMLElement): DocumentBlockStyle {
  const el = node instanceof Element ? node : node?.parentElement
  const block = el?.closest("h1, h2, p")
  if (!block || !root.contains(block)) return "paragraph"
  if (block.tagName === "H1") return "display"
  if (block.tagName === "H2") return "section-header"
  return block.getAttribute("data-variant") === "lead" ? "large-paragraph" : "paragraph"
}

/**
 * Typing style picked with a collapsed caret (no text selected) — the usual
 * text-editor behavior: the toolbar shows it immediately and it is applied to
 * the NEXT text typed at that caret. Cleared when the caret moves elsewhere.
 */
type PendingStyle = {
  node: Node
  offset: number
  fontSize?: number
  fontFamily?: string
}

function firstFamily(stack: string) {
  return stack.split(",")[0].replace(/["']/g, "").trim()
}

/**
 * Controller for an editable `paged` / `pageless` DocumentViewer. Pass the
 * returned object to `<DocumentViewer editor={editor}>` and drive it from any
 * toolbar (e.g. the DocumentPage Action Bar toolbar): call the commands, read
 * `editor.state` for pressed/selected values. Commands act on the current (or
 * last) selection inside the document.
 */
function useDocumentEditor(): DocumentEditor {
  const elRef = React.useRef<HTMLElement | null>(null)
  const rangeRef = React.useRef<Range | null>(null)
  const mutateRef = React.useRef<() => void>(() => {})
  const pendingRef = React.useRef<PendingStyle | null>(null)
  const [state, setState] = React.useState<DocumentEditorState>(IDLE_STATE)

  const read = React.useCallback((): DocumentEditorState => {
    const root = elRef.current
    const sel = window.getSelection()
    if (!root || !sel || sel.rangeCount === 0 || !root.contains(sel.anchorNode)) return IDLE_STATE
    const anchor = sel.anchorNode
    const el = anchor instanceof Element ? anchor : anchor?.parentElement
    const cs = el ? getComputedStyle(el) : null
    const q = (c: string) => document.queryCommandState(c)
    const pending = pendingRef.current
    return {
      active: true,
      block: blockStyleOf(anchor, root),
      fontFamily: pending?.fontFamily
        ? firstFamily(pending.fontFamily)
        : cs ? firstFamily(cs.fontFamily) : null,
      fontSize: pending?.fontSize ?? (cs ? Math.round(parseFloat(cs.fontSize)) : null),
      bold: q("bold"),
      italic: q("italic"),
      underline: q("underline"),
      strikethrough: q("strikeThrough"),
      align: q("justifyCenter") ? "center" : q("justifyRight") ? "right" : q("justifyFull") ? "justify" : "left",
    }
  }, [])

  React.useEffect(() => {
    const onSelectionChange = () => {
      const root = elRef.current
      const sel = window.getSelection()
      if (!root || !sel || sel.rangeCount === 0) return
      const range = sel.getRangeAt(0)
      if (!root.contains(range.commonAncestorContainer)) return
      rangeRef.current = range.cloneRange()
      // A pending typing style belongs to one caret position — moving the caret
      // (or selecting text) drops it, as in Docs / Word.
      const pending = pendingRef.current
      if (
        pending &&
        (!range.collapsed || range.startContainer !== pending.node || range.startOffset !== pending.offset)
      ) {
        pendingRef.current = null
      }
      setState(read())
    }
    document.addEventListener("selectionchange", onSelectionChange)
    return () => document.removeEventListener("selectionchange", onSelectionChange)
  }, [read])

  /** Apply a pending typing style to the text being typed: insert it in a
   *  styled span and leave the caret inside, so further typing continues in
   *  that style. Bound to the editable surface in `connect`. */
  const onBeforeInput = (e: InputEvent) => {
    const pending = pendingRef.current
    if (!pending || e.inputType !== "insertText" || !e.data) return
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || !sel.getRangeAt(0).collapsed) return
    e.preventDefault()
    const span = document.createElement("span")
    if (pending.fontSize != null) span.style.fontSize = `${pending.fontSize}px`
    if (pending.fontFamily) span.style.fontFamily = pending.fontFamily
    const text = document.createTextNode(e.data)
    span.appendChild(text)
    const range = sel.getRangeAt(0)
    range.insertNode(span)
    pendingRef.current = null
    const caret = document.createRange()
    caret.setStart(text, text.length)
    caret.collapse(true)
    sel.removeAllRanges()
    sel.addRange(caret)
    rangeRef.current = caret.cloneRange()
    // preventDefault suppresses the native `input` event — dispatch one so the
    // viewer re-paginates and reports onChange exactly as for normal typing.
    ;(e.currentTarget as HTMLElement).dispatchEvent(
      new InputEvent("input", { bubbles: true, inputType: "insertText", data: e.data }),
    )
    setState(read())
  }

  /** With a collapsed caret, record the style for the next typed text instead
   *  of running a command on an empty range. Returns true when handled. */
  const setPending = (style: Pick<PendingStyle, "fontSize" | "fontFamily">) => {
    const root = elRef.current
    if (!root) return false
    root.focus({ preventScroll: true })
    const sel = window.getSelection()
    if (rangeRef.current && sel) {
      sel.removeAllRanges()
      sel.addRange(rangeRef.current)
    }
    const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null
    if (!range || !range.collapsed || !root.contains(range.startContainer)) return false
    const prev = pendingRef.current
    const samePos = prev && prev.node === range.startContainer && prev.offset === range.startOffset
    pendingRef.current = {
      ...(samePos ? prev : {}),
      ...style,
      node: range.startContainer,
      offset: range.startOffset,
    }
    setState(read())
    return true
  }

  /** Restore the document selection (a toolbar menu may have taken focus), run, then re-layout. */
  const run = (fn: (root: HTMLElement) => void) => {
    const root = elRef.current
    if (!root) return
    root.focus({ preventScroll: true })
    const sel = window.getSelection()
    if (rangeRef.current && sel) {
      sel.removeAllRanges()
      sel.addRange(rangeRef.current)
    }
    fn(root)
    // The command rewrote the DOM; re-save the live selection now (selectionchange is async).
    const after = window.getSelection()
    if (after && after.rangeCount > 0 && root.contains(after.getRangeAt(0).commonAncestorContainer)) {
      rangeRef.current = after.getRangeAt(0).cloneRange()
    }
    mutateRef.current()
    setState(read())
  }

  const commands = ({
    toggleBold: () => run(() => exec("bold")),
    toggleItalic: () => run(() => exec("italic")),
    toggleUnderline: () => run(() => exec("underline")),
    toggleStrikethrough: () => run(() => exec("strikeThrough")),
    setAlign: (align: DocumentTextAlign) =>
      run(() =>
        exec({ left: "justifyLeft", center: "justifyCenter", right: "justifyRight", justify: "justifyFull" }[align]),
      ),
    indent: () => run(() => exec("indent")),
    outdent: () => run(() => exec("outdent")),
    // The contentEditable's native undo stack (typing + every execCommand above).
    undo: () => run(() => exec("undo")),
    redo: () => run(() => exec("redo")),
    setBlock: (block: DocumentBlockStyle) =>
      run((root) => {
        exec("formatBlock", `<${BLOCK_TAG[block]}>`)
        const sel = window.getSelection()
        if (!sel || sel.rangeCount === 0) return
        const range = sel.getRangeAt(0)
        root.querySelectorAll("p").forEach((p) => {
          if (!range.intersectsNode(p)) return
          if (block === "large-paragraph") p.setAttribute("data-variant", "lead")
          else p.removeAttribute("data-variant")
        })
      }),
    setFontFamily: (family: string) => {
      if (setPending({ fontFamily: family })) return
      run(() => exec("fontName", family))
    },
    setFontSize: (px: number) => {
      if (setPending({ fontSize: px })) return
      run((root) => {
        // execCommand only knows sizes 1–7: apply the 7 marker, then rewrite it to px.
        exec("fontSize", "7")
        root.querySelectorAll<HTMLElement>('font[size="7"], [style*="xxx-large"]').forEach((el) => {
          el.removeAttribute("size")
          el.style.fontSize = `${px}px`
        })
      })
    },
    connect: (el: HTMLElement | null, onMutate: () => void) => {
      elRef.current?.removeEventListener("beforeinput", onBeforeInput)
      elRef.current = el
      el?.addEventListener("beforeinput", onBeforeInput)
      mutateRef.current = onMutate
    },
  })

  return ({ state, ...commands })
}

/** A font the built-in formatting toolbar offers. `family` is the CSS stack applied
 *  to the selection; `matches` maps the selection's computed first family back to
 *  this option (so the document's default `"Inter Variable", …` reads as Inter). */
type DocumentFontOption = { value: string; label: string; family: string; matches: string[] }

/** Default font list for the DocumentViewer formatting toolbar. "Arial" is the
 *  font Combobox's text in Figma (Document Viewer Base 52804:61494); "Inter" is the
 *  library font (the document body default). Inter must lead with 'Inter Variable'
 *  — the only Inter webfont the app loads (src/index.css). */
const DEFAULT_DOCUMENT_FONTS: DocumentFontOption[] = [
  { value: "Inter", label: "Inter", family: "'Inter Variable', Inter, system-ui, sans-serif", matches: ["Inter Variable", "Inter"] },
  { value: "Arial", label: "Arial", family: "Arial, sans-serif", matches: ["Arial"] },
]

export { useDocumentEditor, DEFAULT_DOCUMENT_FONTS }
export type { DocumentEditor, DocumentEditorState, DocumentBlockStyle, DocumentTextAlign, DocumentFontOption }
