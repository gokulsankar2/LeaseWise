/**
 * AiChat — composer editor (inline tool/skill badges + "/" menu).
 *
 * Part of AiChatInput (registry `ai-chat-input` → code.parts; doc
 * ./ai-chat-input.md) — an implementation split, not a component of its own.
 * Import from "@/components/ui/ai-chat".
 *
 * Contains: the contentEditable DOM helpers and `useAiChatInputEditor`, the hook
 * that owns the editor state (badge hosts, "/query" slash token, caret) for
 * AiChatInput. Internal — not re-exported from ai-chat.tsx.
 * Figma: tool badge 52421:73257 · slash token 52421:73254 · tools & skills
 * 52421:73273.
 */
import * as React from "react"

import type { AiChatInputPart, AiChatToolGroup } from "./ai-chat-input-data"

// --- Composer editor DOM helpers ---------------------------------------------
type ToolHost = { id: string; value: string; el: HTMLSpanElement }
/** A "/query" token at the caret: `node[start]` is the "/", `end` = caret. */
type SlashToken = { node: Text; start: number; end: number; query: string }
const SLASH_HIGHLIGHT = "ai-chat-slash"

/** Non-editable inline host a tool/skill Badge is portalled into. `align-top`
 *  + h-5 sits the 16px badge centred on the 20px P2 line. */
function createToolHost(value: string) {
  const el = document.createElement("span")
  el.contentEditable = "false"
  el.dataset.tool = value
  el.dataset.slot = "ai-chat-input-tool"
  el.className = "inline-flex h-5 items-center align-top select-none"
  return el
}

/** Remove a badge host + the one separator space that follows it. */
function removeToolHost(el: HTMLElement) {
  const next = el.nextSibling
  if (next instanceof Text && next.data.startsWith(" ")) next.deleteData(0, 1)
  el.remove()
}

/** Text (badges contribute nothing), tool order, and ordered parts. A trailing
 *  placeholder <br> some browsers insert is ignored; <br>/blocks → "\n". */
function serializeEditor(ed: HTMLElement) {
  let text = ""
  const tools: string[] = []
  const parts: AiChatInputPart[] = []
  const pushText = (t: string) => {
    if (!t) return
    text += t
    const last = parts[parts.length - 1]
    if (last?.type === "text") last.text += t
    else parts.push({ type: "text", text: t })
  }
  const walk = (node: Node) => {
    node.childNodes.forEach((n) => {
      if (n instanceof Text) pushText(n.data)
      else if (n instanceof HTMLElement && n.dataset.tool) {
        tools.push(n.dataset.tool)
        parts.push({ type: "tool", value: n.dataset.tool })
      } else if (n instanceof HTMLBRElement) {
        if (n !== ed.lastChild) pushText("\n")
      } else if (n instanceof HTMLElement) {
        if (text && /^(DIV|P)$/.test(n.tagName)) pushText("\n")
        walk(n)
      }
    })
  }
  walk(ed)
  return { text, tools, parts }
}

/** The "/" token ending at a collapsed caret inside `ed`, if any. "/" must be
 *  at the start of its text run or follow whitespace (so URLs don't trigger). */
function readSlashToken(ed: HTMLElement): SlashToken | null {
  const sel = document.getSelection()
  if (!sel || !sel.isCollapsed || !(sel.anchorNode instanceof Text) || !ed.contains(sel.anchorNode)) return null
  const node = sel.anchorNode
  const m = /(?:^|\s)\/([^\s/]*)$/.exec(node.data.slice(0, sel.anchorOffset))
  if (!m) return null
  return { node, start: sel.anchorOffset - m[1].length - 1, end: sel.anchorOffset, query: m[1] }
}

/** `saved` if it's still inside `ed`, else a caret at the end of `ed`. */
function caretRangeIn(ed: HTMLElement, saved: Range | null) {
  if (saved && ed.contains(saved.startContainer)) return saved.cloneRange()
  const r = document.createRange()
  r.selectNodeContents(ed)
  r.collapse(false)
  return r
}

function textBeforeCaret(range: Range) {
  const n = range.startContainer
  return n instanceof Text ? n.data.slice(0, range.startOffset) : ""
}

/** The badge host directly before/after a collapsed caret, if any. */
function adjacentToolHost(ed: HTMLElement, dir: "before" | "after"): HTMLElement | null {
  const sel = document.getSelection()
  if (!sel || !sel.isCollapsed || !sel.anchorNode || !ed.contains(sel.anchorNode)) return null
  const node = sel.anchorNode
  const off = sel.anchorOffset
  let cand: Node | null = null
  if (node instanceof Text) {
    if (dir === "before" && off === 0) cand = node.previousSibling
    if (dir === "after" && off === node.length) cand = node.nextSibling
  } else {
    cand = dir === "before" ? node.childNodes[off - 1] : node.childNodes[off]
  }
  return cand instanceof HTMLElement && cand.dataset.tool ? cand : null
}

type UseAiChatInputEditorOptions = {
  /** Tools & Skills sections (filtered by the "/query"). */
  tools: AiChatToolGroup[]
  /** The composer's current text value (controlled or internal). */
  current: string
  /** Write the text value (controlled callback + internal state). */
  setValue: (next: string) => void
  /** Selected tool/skill values (= badge values in DOM order). */
  toolValues: string[]
  /** Write the selected tools. */
  setTools: (next: string[]) => void
  /** Enter (no Shift, slash menu closed) — send, or queue while generating. */
  onEnter: () => void
}

/**
 * Editor state + handlers for AiChatInput's plain-text contentEditable with
 * inline tool/skill badges. Moved verbatim out of AiChatInput (2026-10-05):
 * same state, same effects in the same order, same handlers.
 */
function useAiChatInputEditor({ tools, current, setValue, toolValues, setTools, onEnter }: UseAiChatInputEditorOptions) {
  // --- Editor: contentEditable text with INLINE tool/skill badges -------------
  // A <textarea> can't hold a badge mid-sentence, so the field is a plain-text
  // contentEditable whose children are text nodes + non-editable badge hosts
  // (`span[data-tool]`, Soft Badge Accent sm square rendered into each via a
  // portal). The DOM is the source of truth for badge POSITION; `value` = the
  // text only, `selectedTools` = badge values in DOM order. A badge can be
  // inserted anywhere (user rule 2026-10-02): "/" typed at the start or after
  // whitespace opens the Tools & Skills menu for the text after it.
  const editorRef = React.useRef<HTMLDivElement>(null)
  const fieldRef = React.useRef<HTMLDivElement>(null)
  const [hosts, setHosts] = React.useState<ToolHost[]>([])
  const hostSeq = React.useRef(0)
  const lastRangeRef = React.useRef<Range | null>(null)
  const slashRef = React.useRef<SlashToken | null>(null)
  const [slashQuery, setSlashQuery] = React.useState<string | null>(null)
  const [slashHintAt, setSlashHintAt] = React.useState<{ left: number; top: number; height: number } | null>(null)

  const [slashDismissed, setSlashDismissed] = React.useState(false)
  const sq = (slashQuery ?? "").trim().toLowerCase()
  const slashGroups = tools
    .map((g) => ({ ...g, items: sq ? g.items.filter((t) => t.label.toLowerCase().includes(sq)) : g.items }))
    .filter((g) => g.items.length > 0)
  const slashItems = slashGroups.flatMap((g) => g.items)
  const slashOpen = slashQuery != null && !slashDismissed && slashItems.length > 0
  const [slashActive, setSlashActive] = React.useState<string | null>(null)
  const activeSlash = slashItems.some((t) => t.value === slashActive) ? slashActive : (slashItems[0]?.value ?? null)

  // Re-derive the slash token at the caret (null when the caret isn't in one).
  const updateSlash = () => {
    const ed = editorRef.current
    const tok = ed ? readSlashToken(ed) : null
    slashRef.current = tok
    // Leaving a token re-arms the menu for the next "/".
    if (!tok) setSlashDismissed(false)
    setSlashQuery((prev) => {
      const next = tok?.query ?? null
      // Each new query highlights its first match (Enter = top result).
      if (next !== prev) setSlashActive(null)
      return next
    })
  }

  // DOM → React: text, tool order, badge hosts (also re-adopts hosts restored
  // by undo). Called after every edit.
  const syncFromDom = () => {
    const ed = editorRef.current
    if (!ed) return
    const { text, tools: domTools } = serializeEditor(ed)
    setHosts((prev) => {
      const els = Array.from(ed.querySelectorAll<HTMLSpanElement>("span[data-tool]"))
      const next = els.map((el) => prev.find((h) => h.el === el) ?? { id: `t${hostSeq.current++}`, value: el.dataset.tool!, el })
      return next.length === prev.length && next.every((h, i) => h === prev[i]) ? prev : next
    })
    if (text !== current) setValue(text)
    if (domTools.join("\u0000") !== toolValues.join("\u0000")) setTools(domTools)
    updateSlash()
  }

  // Track the caret while it's in the editor (slash token + last position for
  // "Add Tools & Skills").
  React.useEffect(() => {
    const onSel = () => {
      const ed = editorRef.current
      const sel = document.getSelection()
      if (!ed || !sel || !sel.anchorNode || !ed.contains(sel.anchorNode)) return
      if (sel.rangeCount) lastRangeRef.current = sel.getRangeAt(0).cloneRange()
      updateSlash()
    }
    document.addEventListener("selectionchange", onSel)
    return () => document.removeEventListener("selectionchange", onSel)
     
  }, [])

  // React → DOM: external `value` changes (e.g. cleared after send) rebuild the
  // text, keeping badges at the start (Figma 52421:73256 draws them first).
  React.useLayoutEffect(() => {
    const ed = editorRef.current
    if (!ed || serializeEditor(ed).text === current) return
    const els = Array.from(ed.querySelectorAll<HTMLSpanElement>("span[data-tool]"))
    ed.replaceChildren(...els.flatMap((el) => [el, document.createTextNode(" ")]))
    if (current) ed.append(document.createTextNode(current))
    // replaceChildren drops the selection to the editor's start; while the
    // user is typing (a controlled parent transformed the value) that would
    // send the next keystroke to the front. Keep the caret at the end.
    if (document.activeElement === ed) {
      const sel = document.getSelection()
      const end = document.createRange()
      end.selectNodeContents(ed)
      end.collapse(false)
      sel?.removeAllRanges()
      sel?.addRange(end)
    }
    updateSlash()
     
  }, [current])

  // React → DOM: external `selectedTools` changes (post-send clear, controlled
  // prop) remove stale badges and add missing ones at the start. Keyed on the
  // tool list's *contents*, not identity: callers often pass a fresh
  // `selectedTools` array each render, and `current` is written here, so the
  // reconcile is an effect event (reads the latest values) and only the joined
  // key re-runs it — depending on either directly would loop or wipe badges.
  const reconcileTools = React.useEffectEvent(() => {
    const ed = editorRef.current
    if (!ed) return
    const els = Array.from(ed.querySelectorAll<HTMLSpanElement>("span[data-tool]"))
    let changed = false
    for (const el of els) {
      if (!toolValues.includes(el.dataset.tool!)) {
        removeToolHost(el)
        changed = true
      }
    }
    const present = new Set(els.map((el) => el.dataset.tool))
    for (const v of [...toolValues].reverse()) {
      if (present.has(v)) continue
      ed.prepend(createToolHost(v), document.createTextNode(" "))
      changed = true
    }
    if (!changed) return
    ed.normalize()
    const { text } = serializeEditor(ed)
    if (text !== current) setValue(text)
    setHosts(
      Array.from(ed.querySelectorAll<HTMLSpanElement>("span[data-tool]")).map((el) => ({
        id: `t${hostSeq.current++}`,
        value: el.dataset.tool!,
        el,
      })),
    )
  })
  const toolsKey = toolValues.join("\u0000")
  React.useLayoutEffect(() => {
    reconcileTools()
  }, [toolsKey])

  // Replace the "/query" token (or the caret) with a badge + one space — the
  // space is the 4px badge→text gap (Figma gap-4 ≈ a P2 space).
  const addTool = (v: string) => {
    const ed = editorRef.current
    if (!ed) return
    const tok = slashRef.current
    let range: Range
    if (tok && tok.node.isConnected) {
      range = document.createRange()
      range.setStart(tok.node, tok.start)
      range.setEnd(tok.node, tok.end)
    } else {
      range = caretRangeIn(ed, lastRangeRef.current)
    }
    range.deleteContents()
    let caretNode: Text
    if (toolValues.includes(v)) {
      // One badge per tool/skill: drop the query, keep the existing badge.
      caretNode = document.createTextNode("")
      range.insertNode(caretNode)
    } else {
      const host = createToolHost(v)
      range.insertNode(host)
      const next = host.nextSibling
      if (next instanceof Text && /^\s/.test(next.data)) {
        caretNode = next
      } else {
        caretNode = document.createTextNode(" ")
        host.after(caretNode)
      }
    }
    // Caret right after the separator space (or the removed query).
    const sel = document.getSelection()
    const caret = document.createRange()
    caret.setStart(caretNode, caretNode.data.startsWith(" ") ? 1 : 0)
    caret.collapse(true)
    ed.focus()
    sel?.removeAllRanges()
    sel?.addRange(caret)
    slashRef.current = null
    syncFromDom()
  }

  // "Add Tools & Skills": seed "/" at the last caret (a leading space when the
  // caret follows a non-space, so it forms a slash token) → Tools & Skills menu.
  const seedSlash = () => {
    const ed = editorRef.current
    if (!ed) return
    ed.focus()
    const range = caretRangeIn(ed, lastRangeRef.current)
    const sel = document.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
    const before = textBeforeCaret(range)
    setSlashDismissed(false)
    setSlashActive(null)
    document.execCommand("insertText", false, before === "" || /\s$/.test(before) ? "/" : " /")
  }

  // Accent-colour the "/query" token (Figma 52421:73254: typed slash text is
  // fg-accent) via the CSS Custom Highlight API — no DOM wrapping needed.
  React.useEffect(() => {
    const tok = slashRef.current
    const reg = typeof CSS !== "undefined" ? CSS.highlights : undefined
    if (!reg || typeof Highlight === "undefined") return
    if (slashQuery == null || !tok || !tok.node.isConnected) return
    const r = document.createRange()
    r.setStart(tok.node, tok.start)
    r.setEnd(tok.node, Math.min(tok.end, tok.node.length))
    const h = new Highlight(r)
    reg.set(SLASH_HIGHLIGHT, h)
    return () => {
      if (reg.get(SLASH_HIGHLIGHT) === h) reg.delete(SLASH_HIGHLIGHT)
    }
  }, [slashQuery, current])

  // Position the "type to search..." hint right after a bare "/".
  React.useLayoutEffect(() => {
    const tok = slashRef.current
    const field = fieldRef.current
    if (slashQuery !== "" || !tok || !tok.node.isConnected || !field) {
      setSlashHintAt(null)
      return
    }
    // Only when nothing follows the "/" — mid-sentence the hint would overlap
    // the following text.
    const rest = tok.node.data.slice(tok.end)
    const trailing = tok.node.nextSibling
    if (rest !== "" || (trailing && !(trailing instanceof HTMLBRElement && trailing === trailing.parentNode?.lastChild))) {
      setSlashHintAt(null)
      return
    }
    const r = document.createRange()
    r.setStart(tok.node, tok.start)
    r.setEnd(tok.node, tok.start + 1)
    const rect = r.getBoundingClientRect()
    const f = field.getBoundingClientRect()
    setSlashHintAt({ left: rect.right - f.left, top: rect.top - f.top, height: rect.height })
  }, [slashQuery, current])

  const onInput = () => {
    setSlashDismissed(false)
    syncFromDom()
  }
  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    // Dropped text arrives as plain text only; files/HTML are ignored.
    e.preventDefault()
  }
  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    // Plain text only (no rich HTML).
    e.preventDefault()
    document.execCommand("insertText", false, e.clipboardData.getData("text/plain"))
  }
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing) return
    // No rich formatting (bold / italic / underline).
    if ((e.metaKey || e.ctrlKey) && /^[biu]$/i.test(e.key)) {
      e.preventDefault()
      return
    }
    if (slashOpen) {
      const idx = slashItems.findIndex((t) => t.value === activeSlash)
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault()
        const d = e.key === "ArrowDown" ? 1 : -1
        setSlashActive(slashItems[(idx + d + slashItems.length) % slashItems.length].value)
        return
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault()
        if (activeSlash) addTool(activeSlash)
        return
      }
      if (e.key === "Escape") {
        e.preventDefault()
        setSlashDismissed(true)
        return
      }
    }
    // Backspace/Delete next to a badge removes that badge (user rule
    // 2026-10-02: "delete" removes the skill/tool) — wherever it sits.
    if (e.key === "Backspace" || e.key === "Delete") {
      const ed = e.currentTarget
      const host = adjacentToolHost(ed, e.key === "Backspace" ? "before" : "after")
      if (host) {
        e.preventDefault()
        const prev = host.previousSibling
        const next = host.nextSibling
        removeToolHost(host)
        const caret = document.createRange()
        if (prev instanceof Text) caret.setStart(prev, prev.length)
        else if (next instanceof Text) caret.setStart(next, 0)
        else caret.selectNodeContents(ed)
        caret.collapse(true)
        const sel = document.getSelection()
        sel?.removeAllRanges()
        sel?.addRange(caret)
        syncFromDom()
        return
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      // Send or queue — the composer decides (see AiChatInput).
      onEnter()
    }
  }

  return {
    editorRef,
    fieldRef,
    hosts,
    slashHintAt,
    slashGroups,
    slashOpen,
    activeSlash,
    setSlashActive,
    setSlashDismissed,
    addTool,
    seedSlash,
    editorHandlers: { onInput, onDrop, onPaste, onKeyDown },
  }
}

export { useAiChatInputEditor, serializeEditor, createToolHost, removeToolHost }
export type { ToolHost, SlashToken }
