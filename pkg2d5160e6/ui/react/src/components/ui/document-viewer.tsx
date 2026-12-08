import * as React from "react"
import { cva } from "class-variance-authority"
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist"

import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { useKeyboardScrollable } from "@/lib/use-keyboard-scrollable"
import { Button } from "./button"
import { DocumentEditorToolbar, DocumentViewerZoomControls, type DocumentEditorToolbarProps } from "./document-viewer-controls"
import { EmptyState } from "./empty-state"
import type { DocumentEditor } from "./use-document-editor"

/**
 * pdf.js (~400 kB + a 1.2 MB worker) loads only when a PDF `src` is shown, so
 * the `editable` / `paged` modes — and any page that merely imports
 * DocumentViewer — don't pay for it. One shared promise; the worker is pointed
 * at the bundled file (Vite `?url`) before the first parse.
 */
let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null
function loadPdfjs() {
  pdfjsPromise ??= Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
    return pdfjs
  })
  return pdfjsPromise
}

/**
 * Ion DocumentViewer — the scrolling document canvas shared by every document
 * screen (read-only PDF viewer, rich-text editor, error). Ion translation of
 * Figma "Document Viewer Base" (set `46317:29238`), one axis:
 *
 *   Type = PDF               (46250:767)  → type="pdf"
 *   Type = Paged Document    (46317:29239) → type="paged"
 *   Type = Pageless Document (46317:29368) → type="pageless"
 *   Type = Error State       (48638:94701) → type="error"
 *
 * Canvas: flex column, items-center, px16. PDF / Error: py16, gap16. Paged /
 * Pageless: pt0 / pb32, gap0, then the `Content` slot (pt16), a column with
 * gap16. Fill:
 * `basic-bg-secondary` (#f5f5f5) for PDF / Paged / Error, `basic-bg-primary`
 * (#fff) for Pageless. The Figma `Scroll Bar` (hidden by default) is the
 * native overflow scrollbar.
 *
 * Controls:
 *   Show Bottom Controls (pdf, default true) — the vertical zoom-in / zoom-out /
 *                        maximize Floating Panel, pinned 16px from the
 *                        bottom-right. Maximize toggles fullscreen on the viewer.
 *   The formatting toolbar is NOT part of the viewer (Figma 2026-10-20: the set
 *   dropped `Show Top Controls`; the editor screens draw the toolbar in a second
 *   Action Bar row). Pages render <DocumentEditorToolbar editor={editor}> in
 *   `<ActionBar leftActions>` and pass the same `editor` here.
 *
 *   pdf      — the file is rendered with pdf.js, one <canvas> per page. Each page
 *              is 660px wide (Figma page rects 660×855) with Shadow/secondary/md,
 *              no fill/border/radius. `zoom` scales the 660px width.
 *   paged    — compose <DocumentViewerPage> children (Figma `_Document Page`
 *              Type=Paged, 46532:37785): 800×1036, p-90, bg-primary,
 *              Shadow/primary/md. The `Page Content` slot is a column, gap16.
 *   pageless — same <DocumentViewerPage> (Type=Pageless, 46532:37817) with NO
 *              shadow on a white canvas, so page edges disappear.
 *   error    — the shipped <EmptyState> (size lg, center, 400px wide) centered
 *              in the canvas. Also shown when a `pdf` fails to load.
 */

type DocumentViewerType = "pdf" | "paged" | "pageless" | "error"

/** Figma PDF page rect width (46250:769 … 46250:785). */
const PDF_PAGE_WIDTH = 660
/** Placeholder aspect (US Letter 612×792 = Figma 660×855) until a page's real viewport is known. */
const LETTER_ASPECT = 792 / 612

const DEFAULT_ERROR_TITLE = "404 - Not Found"
const DEFAULT_ERROR_SUBTITLE = "The requested URL was not found on this server."

/** PDF zoom ladder for the Bottom Controls zoom-out / zoom-in buttons (Figma defines
 *  the buttons, not the steps). 1 = the Figma 660px page width. */
const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3]

const documentViewerVariants = cva(
  // Canvas: px16, centered column (safe-centered so wide pages stay scrollable).
  "flex h-full min-h-0 w-full flex-col items-center-safe overflow-auto px-[var(--c3-style-spacing-16)]",
  {
    variants: {
      type: {
        // PDF (46250:767) / Error (48638:94701): py16, gap16.
        pdf: "gap-[var(--c3-style-spacing-16)] py-[var(--c3-style-spacing-16)] bg-[var(--c3-style-basic-bg-secondary)]",
        // Paged (46317:29239) / Pageless (46317:29368): pt0, pb32 (`spacing-8`), gap0.
        paged: "pt-0 pb-[var(--c3-style-spacing-32)] bg-[var(--c3-style-basic-bg-secondary)]",
        pageless: "pt-0 pb-[var(--c3-style-spacing-32)] bg-[var(--c3-style-basic-bg-primary)]",
        error:
          "justify-center-safe gap-[var(--c3-style-spacing-16)] py-[var(--c3-style-spacing-16)] bg-[var(--c3-style-basic-bg-secondary)]",
      },
    },
    defaultVariants: { type: "paged" },
  },
)

const documentPageVariants = cva(
  // _Document Page: 800×1036, 90px padding (raw px in Figma — no spacing variable), white.
  "flex h-[1036px] w-[800px] shrink-0 flex-col items-start bg-[var(--c3-style-basic-bg-primary)] p-[90px]",
  {
    variants: {
      type: {
        paged: "shadow-[var(--c3-style-shadow-primary-md)]",
        pageless: "",
      },
    },
    defaultVariants: { type: "paged" },
  },
)

const DocumentViewerContext = React.createContext<{ type: DocumentViewerType }>({ type: "paged" })

/* ------------------------------------------------------------ editor (paged / pageless) */

/** Paged geometry (Figma `_Document Page` 46532:37785): 1036 page + 16 gap = 1052 pitch;
 *  90px padding → a 856px-tall content area per page. */
const PAGE_PITCH = 1036 + 16
const PAGE_CONTENT_HEIGHT = 1036 - 90 * 2
/** Block children a container (indent blockquote, list, div) can be split at. Inline
 *  children (`<br>`, formatting spans) don't count — such a block moves as a whole. */
const SPLITTABLE_CHILD = /^(P|H[1-6]|DIV|BLOCKQUOTE|UL|OL|LI|SECTION|PRE|TABLE|HR|FIGURE)$/

/**
 * Auto-flow for `paged` editing: the document is ONE continuous editable flow
 * laid over the page stack. Any block that would cross a page's 856px content
 * area is pushed (extra margin-top) to the top of the next page; containers
 * (indent blockquotes, lists) are split at their child blocks. Returns the
 * number of pages the content needs.
 */
function paginate(flow: HTMLElement): number {
  flow.querySelectorAll<HTMLElement>("[data-page-break]").forEach((el) => {
    el.style.marginTop = ""
    el.removeAttribute("data-page-break")
  })
  const flowRect = flow.getBoundingClientRect()
  const origin = flowRect.top
  // getBoundingClientRect is in screen px — an ancestor transform/zoom (e.g. the
  // Storybook canvas zoom) scales it. Convert back to layout px so the breaks are
  // computed against the unscaled 1052px page pitch.
  const scale = flow.offsetWidth > 0 ? flowRect.width / flow.offsetWidth || 1 : 1
  const measure = (el: Element) => {
    const r = el.getBoundingClientRect()
    return { top: (r.top - origin) / scale, bottom: (r.bottom - origin) / scale, height: r.height / scale }
  }
  let bottomMost = 0
  const place = (parent: Element) => {
    for (const child of Array.from(parent.children) as HTMLElement[]) {
      const r = measure(child)
      const top = r.top
      const page = Math.max(0, Math.floor((top + 0.5) / PAGE_PITCH))
      const limit = page * PAGE_PITCH + PAGE_CONTENT_HEIGHT
      if (r.bottom > limit + 0.5) {
        const splittable =
          /^(DIV|BLOCKQUOTE|UL|OL|SECTION)$/.test(child.tagName) &&
          Array.from(child.children).some((c) => SPLITTABLE_CHILD.test(c.tagName))
        if (splittable && top < limit) {
          place(child)
          bottomMost = Math.max(bottomMost, measure(child).bottom)
          continue
        }
        // Already at a page top and still too tall → it can't fit anywhere; leave it.
        const atPageTop = top <= page * PAGE_PITCH + 0.5
        if (!(atPageTop && r.height > PAGE_CONTENT_HEIGHT)) {
          const base = parseFloat(getComputedStyle(child).marginTop) || 0
          child.style.marginTop = `${base + (page + 1) * PAGE_PITCH - top}px`
          child.setAttribute("data-page-break", "")
        }
      }
      bottomMost = Math.max(bottomMost, measure(child).bottom)
    }
  }
  place(flow)
  return Math.max(1, Math.floor(Math.max(0, bottomMost - 0.5) / PAGE_PITCH) + 1)
}

/** The editable document's HTML without the auto-flow page-break margins. */
function serialize(flow: HTMLElement): string {
  const clone = flow.cloneNode(true) as HTMLElement
  clone.querySelectorAll<HTMLElement>("[data-page-break]").forEach((el) => {
    el.style.marginTop = ""
    if (!el.getAttribute("style")) el.removeAttribute("style")
    el.removeAttribute("data-page-break")
  })
  return clone.innerHTML
}

/**
 * Text styles + spacing for the editable flow, reproducing the Figma Page Content
 * rhythm on a flat block list: h1 = D3, h2 = H4, p = R2 (Body Reading), p[data-variant=lead] = P1;
 * 12px between blocks (section gap), 8px after the D3 title (title group gap),
 * 16px before a new title / section header (Page Content gap).
 * Bulleted lists (ul / ol, e.g. a C3 Code plan spec's Goals): R2 items, disc /
 * decimal markers, 16px indent, 4px between items — the AI Chat response's
 * list rhythm (ai-chat-streaming.tsx); Figma's Page Content draws no list, so
 * this is a stated choice (user 2026-10-20, plan spec).
 */
const EDITOR_FLOW_CLASSES = cn(
  // engineering-ignore E3 -- the editable page itself; a ring around the whole page isn't drawn in Figma, the caret marks focus
  "min-h-full w-full text-[var(--c3-style-basic-fg-primary)] outline-none",
  "[&_h1]:text-c3-regular-display-d3 [&_h2]:text-c3-regular-heading-h4 [&_p]:text-c3-regular-body-reading-r2",
  "[&_p[data-variant=lead]]:text-c3-regular-body-p1",
  "[&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-[var(--c3-style-spacing-16)] [&_ol]:pl-[var(--c3-style-spacing-16)]",
  "[&_li]:text-c3-regular-body-reading-r2 [&_li+li]:mt-[var(--c3-style-spacing-4)]",
  "[&>*+*]:mt-[var(--c3-style-spacing-12)] [&>h1+*]:mt-[var(--c3-style-spacing-8)]",
  "[&>*+h1]:mt-[var(--c3-style-spacing-16)] [&>*+h2]:mt-[var(--c3-style-spacing-16)]",
)

function EditableDocument({
  type,
  editor,
  defaultValue,
  onChange,
  onPageCountChange,
}: {
  type: "paged" | "pageless"
  editor?: DocumentEditor
  defaultValue?: string
  onChange?: (html: string) => void
  onPageCountChange?: (count: number) => void
}) {
  const flowRef = React.useRef<HTMLDivElement>(null)
  const [pageCount, setPageCount] = React.useState(1)
  React.useEffect(() => onPageCountChange?.(pageCount), [pageCount, onPageCountChange])
  const onChangeRef = React.useRef(onChange)
  React.useLayoutEffect(() => {
    onChangeRef.current = onChange
  })

  const relayout = React.useCallback(() => {
    const flow = flowRef.current
    if (!flow || type !== "paged") return
    setPageCount(paginate(flow))
  }, [type])

  // Seed the uncontrolled content once; the DOM owns it from here on. An
  // effect event reads the latest `defaultValue`/`relayout` without making the
  // seed reactive — re-running on a new value would wipe the user's edits.
  // Later relayouts come from the effects below.
  const seed = React.useEffectEvent(() => {
    const flow = flowRef.current
    if (!flow) return
    flow.innerHTML = defaultValue ?? "<p><br></p>"
    relayout()
    void document.fonts?.ready.then(relayout)
  })
  React.useLayoutEffect(() => {
    seed()
  }, [])

  React.useEffect(() => {
    editor?.connect(flowRef.current, relayout)
    return () => editor?.connect(null, () => {})
  }, [editor, relayout])

  const handleInput = () => {
    const flow = flowRef.current
    if (!flow) return
    // Never let the editor become empty of blocks (typing would create bare text nodes).
    if (!flow.firstElementChild) flow.innerHTML = "<p><br></p>"
    relayout()
    onChangeRef.current?.(serialize(flow))
  }

  // Enter must create <p> blocks (styled as Body Reading, auto-flowed as one unit),
  // not Chrome's default bare <div>s. The separator is document-global, so set it
  // whenever this editor takes focus.
  const handleFocus = () => {
    document.execCommand("defaultParagraphSeparator", false, "p")
  }

  const flow = (
    <div
      ref={flowRef}
      data-slot="document-viewer-editor"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label="Document"
      onInput={handleInput}
      onFocus={handleFocus}
      className={EDITOR_FLOW_CLASSES}
    />
  )

  if (type === "pageless") {
    // Pageless: one continuous white page that grows with the content (min = the Figma 1036px).
    return (
      <DocumentViewerPage className="h-auto min-h-[1036px]">
        {flow}
      </DocumentViewerPage>
    )
  }

  return (
    <div className="relative flex shrink-0 flex-col gap-[var(--c3-style-spacing-16)]">
      {Array.from({ length: pageCount }, (_, i) => (
        <DocumentViewerPage key={i} aria-hidden="true" />
      ))}
      {/* The flow sits over the stack at page 1's content origin (90, 90), 620px wide. */}
      <div className="absolute top-[90px] left-[90px] w-[620px]">{flow}</div>
    </div>
  )
}

type DocumentViewerProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Figma `Type`. Required — there is no sensible default surface. */
  type: DocumentViewerType
  /** `pdf` only — the PDF to render (URL or raw bytes). Changing it reloads the document. */
  src?: string | URL | Uint8Array
  /** `pdf` only — page scale; 1 = the Figma 660px page width. Controlled; pair with
   *  `onZoomChange`. Omit to let the Bottom Controls zoom buttons own it. */
  zoom?: number
  /** `pdf` only — initial zoom when uncontrolled. Default 1. */
  defaultZoom?: number
  /** `pdf` only — fires when the Bottom Controls zoom buttons change the zoom. */
  onZoomChange?: (zoom: number) => void
  /** Figma `Show Bottom Controls` — default `true`. `pdf` only: the zoom-in / zoom-out /
   *  full-screen Floating Panel pinned to the bottom-right. */
  showBottomControls?: boolean
  /** `pdf` only — extra clockwise rotation applied to every page. Default 0. */
  rotation?: 0 | 90 | 180 | 270
  /** `pdf` only — fires once the document is parsed. */
  onDocumentLoad?: (info: { numPages: number }) => void
  /** `pdf` only — fires when the document fails to load; the viewer then shows the error state. */
  onLoadError?: (error: unknown) => void
  /** `pdf` / `paged` / `pageless` — the 1-based page nearest the top third of the viewport, tracked on scroll. */
  onPageChange?: (page: number) => void
  /** Error-state title (EmptyState title). Default "404 - Not Found" (Figma copy). */
  errorTitle?: React.ReactNode
  /** Error-state subtitle. Default "The requested URL was not found on this server." (Figma copy). */
  errorSubtitle?: React.ReactNode
  /** Error-state Action Slot. Default = the Figma buttons (Solid accent "Primary" + Ghost "Tertiary");
   *  pass real actions, or `null` to render none. */
  errorActions?: React.ReactNode
  /** `paged` / `pageless` only — make the document editable (the user can type in the pages).
   *  Content is then uncontrolled: seed it with `defaultValue`, read it from `onChange`;
   *  `children` are ignored. `paged` auto-flows overflowing blocks onto new pages. */
  editable?: boolean
  /** Editable only — initial document HTML (flat blocks: h1 = Display, h2 = Section Header,
   *  p = Paragraph, p[data-variant="lead"] = Large Paragraph). Read once on mount. */
  defaultValue?: string
  /** Editable only — fires on every edit with the document HTML. */
  onChange?: (html: string) => void
  /** Editable only — a controller from `useDocumentEditor()`. Pass the same one to a
   *  `<DocumentEditorToolbar>` (in the page's Action Bar) so it formats this document. */
  editor?: DocumentEditor
}

function DocumentViewer({
  type,
  src,
  zoom: zoomProp,
  defaultZoom = 1,
  onZoomChange,
  rotation = 0,
  onDocumentLoad,
  onLoadError,
  onPageChange,
  errorTitle = DEFAULT_ERROR_TITLE,
  errorSubtitle = DEFAULT_ERROR_SUBTITLE,
  errorActions,
  editable = false,
  defaultValue,
  onChange,
  editor,
  showBottomControls = true,
  className,
  children,
  ref,
  ...props
}: DocumentViewerProps) {
  const isEditable = editable && (type === "paged" || type === "pageless")
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const scrollerRef = React.useRef<HTMLDivElement | null>(null)
  const { doc, error } = usePdfDocument(type === "pdf" ? src : undefined, onDocumentLoad, onLoadError)
  const showError = type === "error" || (type === "pdf" && error != null)
  const resolvedType: DocumentViewerType = showError ? "error" : type

  const showZoomControls = resolvedType === "pdf" && showBottomControls

  const [zoom, setZoom] = useControllableState(zoomProp, defaultZoom, onZoomChange)
  const zoomOut = () => {
    const next = [...ZOOM_STEPS].reverse().find((z) => z < zoom - 1e-6)
    if (next != null) setZoom(next)
  }
  const zoomIn = () => {
    const next = ZOOM_STEPS.find((z) => z > zoom + 1e-6)
    if (next != null) setZoom(next)
  }

  // Maximize (Bottom Controls) — fullscreen the whole viewer.
  const [fullscreen, setFullscreen] = React.useState(false)
  React.useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement != null && document.fullscreenElement === rootRef.current)
    document.addEventListener("fullscreenchange", sync)
    return () => document.removeEventListener("fullscreenchange", sync)
  }, [])
  const toggleFullscreen = () => {
    const root = rootRef.current
    if (!root) return
    if (document.fullscreenElement === root) void document.exitFullscreen?.()
    else void root.requestFullscreen?.().catch(() => {})
  }

  const setRootRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
      // Returning a cleanup means React won't call this ref with null on
      // detach, so the cleanup does the detaching too.
      return () => {
        rootRef.current = null
        if (typeof ref === "function") ref(null)
        else if (ref) ref.current = null
      }
    },
    [ref],
  )

  // The viewport scrolls — keep it keyboard-reachable while it overflows.
  const scrollRef = useKeyboardScrollable<HTMLDivElement>()
  const setScrollerRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      scrollerRef.current = node
      if (!node) return
      const stopScroll = scrollRef(node)
      return () => {
        stopScroll?.()
        scrollerRef.current = null
      }
    },
    [scrollRef],
  )

  // Page tracking — the last page whose top edge is above the viewport's top third.
  const onPageChangeRef = React.useRef(onPageChange)
  React.useLayoutEffect(() => {
    onPageChangeRef.current = onPageChange
  })
  const [editablePages, setEditablePages] = React.useState(0)
  const pageCount = doc?.numPages ?? (isEditable ? editablePages : React.Children.count(children))
  React.useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || showError) return
    let last = 0
    const update = () => {
      const line = scroller.getBoundingClientRect().top + scroller.clientHeight / 3
      let page = 1
      scroller.querySelectorAll<HTMLElement>("[data-document-page]").forEach((el, i) => {
        if (el.getBoundingClientRect().top <= line) page = i + 1
      })
      if (page !== last) {
        last = page
        onPageChangeRef.current?.(page)
      }
    }
    update()
    scroller.addEventListener("scroll", update, { passive: true })
    return () => scroller.removeEventListener("scroll", update)
  }, [showError, pageCount])

  const defaultErrorActions = (
    <>
      <Button variant="solid" appearance="accent">
        Primary
      </Button>
      <Button variant="ghost" appearance="neutral">
        Tertiary
      </Button>
    </>
  )

  const paper = resolvedType === "paged" || resolvedType === "pageless"

  return (
    <DocumentViewerContext.Provider value={{ type: resolvedType }}>
      <div
        ref={setRootRef}
        data-slot="document-viewer"
        data-type={resolvedType}
        className={cn("relative isolate flex h-full min-h-0 w-full min-w-0 flex-col", className)}
        {...props}
      >
        <div
          ref={setScrollerRef}
          data-slot="document-viewer-viewport"
          className={documentViewerVariants({ type: resolvedType })}
        >
          {showError ? (
            <EmptyState
              data-slot="document-viewer-error"
              alignment="center"
              size="lg"
              className="w-[400px] max-w-full shrink-0"
              title={errorTitle}
              subtitle={errorSubtitle}
              actions={errorActions === undefined ? defaultErrorActions : errorActions}
            />
          ) : (
            <div
              data-slot="document-viewer-content"
              className={cn(
                "flex shrink-0 flex-col items-start gap-[var(--c3-style-spacing-16)]",
                // Paged / Pageless `Content` slot: pt16 (46317:29240 / 46317:29369).
                paper && "pt-[var(--c3-style-spacing-16)]",
              )}
            >
              {isEditable ? (
                <EditableDocument
                  type={type as "paged" | "pageless"}
                  editor={editor}
                  defaultValue={defaultValue}
                  onChange={onChange}
                  onPageCountChange={setEditablePages}
                />
              ) : type === "pdf"
                ? doc
                  ? Array.from({ length: doc.numPages }, (_, i) => (
                      <PdfPage key={i} doc={doc} pageNumber={i + 1} zoom={zoom} rotation={rotation} />
                    ))
                  : null
                : children}
            </div>
          )}
        </div>
        {showZoomControls ? (
          // Figma `Bottom Controls` (52804:60893): inset 16 left/right/bottom, panel at the
          // end (bottom-right). Outside the viewport so it stays put while pages scroll.
          <div
            data-slot="document-viewer-bottom-controls"
            className="pointer-events-none absolute inset-x-[var(--c3-style-spacing-16)] bottom-[var(--c3-style-spacing-16)] z-10 flex items-end justify-end *:pointer-events-auto"
          >
            <DocumentViewerZoomControls
              onZoomOut={zoomOut}
              onZoomIn={zoomIn}
              canZoomOut={zoom > ZOOM_STEPS[0] + 1e-6}
              canZoomIn={zoom < ZOOM_STEPS[ZOOM_STEPS.length - 1] - 1e-6}
              fullscreen={fullscreen}
              onToggleFullscreen={toggleFullscreen}
            />
          </div>
        ) : null}
      </div>
    </DocumentViewerContext.Provider>
  )
}

type DocumentViewerPageProps = React.ComponentProps<"div">

/** Figma `_Document Page` — one page surface for `paged` / `pageless` viewers. Children go in the
 *  `Page Content` slot (a column with a 16px gap). Its Paged/Pageless type follows the parent viewer. */
function DocumentViewerPage({ className, children, ...props }: DocumentViewerPageProps) {
  const { type } = React.useContext(DocumentViewerContext)
  const pageType = type === "pageless" ? "pageless" : "paged"
  return (
    <div
      data-slot="document-viewer-page"
      data-document-page=""
      data-type={pageType}
      className={cn(documentPageVariants({ type: pageType }), className)}
      {...props}
    >
      <div
        data-slot="document-viewer-page-content"
        className="flex w-full flex-col items-start gap-[var(--c3-style-spacing-16)]"
      >
        {children}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ pdf.js */

function usePdfDocument(
  src: DocumentViewerProps["src"],
  onLoad?: DocumentViewerProps["onDocumentLoad"],
  onError?: DocumentViewerProps["onLoadError"],
) {
  // Results are keyed by the src they came from, so a new src reads as "loading"
  // without resetting state inside the effect.
  const [result, setResult] = React.useState<{
    src: DocumentViewerProps["src"]
    doc: PDFDocumentProxy | null
    error: unknown
  }>({ src: undefined, doc: null, error: null })
  const callbacks = React.useRef({ onLoad, onError })
  React.useLayoutEffect(() => {
    callbacks.current = { onLoad, onError }
  })

  React.useEffect(() => {
    if (src == null) return
    let cancelled = false
    let task: PDFDocumentLoadingTask | null = null
    const fail = (e: unknown) => {
      if (cancelled) return
      setResult({ src, doc: null, error: e })
      callbacks.current.onError?.(e)
    }
    loadPdfjs().then((pdfjs) => {
      if (cancelled) return
      // pdf.js may transfer (detach) a passed buffer — hand it a copy.
      task = pdfjs.getDocument(src instanceof Uint8Array ? { data: src.slice() } : { url: src })
      task.promise.then((d) => {
        // A cancelled load is torn down by task.destroy() in the cleanup below.
        if (cancelled) return
        setResult({ src, doc: d, error: null })
        callbacks.current.onLoad?.({ numPages: d.numPages })
      }, fail)
    }, fail)
    return () => {
      cancelled = true
      void task?.destroy()
    }
  }, [src])

  const current = result.src === src && src != null
  return { doc: current ? result.doc : null, error: current ? result.error : null }
}

function PdfPage({
  doc,
  pageNumber,
  zoom,
  rotation,
}: {
  doc: PDFDocumentProxy
  pageNumber: number
  zoom: number
  rotation: number
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  // Reserve the page's aspect ratio before it paints so the scroll stack doesn't jump.
  const [aspect, setAspect] = React.useState(LETTER_ASPECT)
  const width = PDF_PAGE_WIDTH * zoom

  React.useEffect(() => {
    let task: RenderTask | null = null
    let cancelled = false
    doc.getPage(pageNumber).then((page) => {
      const canvas = canvasRef.current
      if (cancelled || !canvas) return
      const angle = (page.rotate + rotation) % 360
      const base = page.getViewport({ scale: 1, rotation: angle })
      setAspect(base.height / base.width)
      // Draw at the device pixel ratio so text stays crisp.
      const dpr = window.devicePixelRatio || 1
      const viewport = page.getViewport({ scale: (width / base.width) * dpr, rotation: angle })
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      task = page.render({ canvas, viewport })
      task.promise.catch(() => {})
    })
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [doc, pageNumber, width, rotation])

  return (
    <div
      data-slot="document-viewer-pdf-page"
      data-document-page=""
      className="shrink-0 shadow-[var(--c3-style-shadow-secondary-md)]"
      style={{ width }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Page ${pageNumber}`}
        className="block w-full"
        style={{ aspectRatio: `1 / ${aspect}` }}
      />
    </div>
  )
}

export { DocumentViewer, DocumentViewerPage, DocumentEditorToolbar }
export type { DocumentViewerProps, DocumentViewerPageProps, DocumentViewerType, DocumentEditorToolbarProps }
