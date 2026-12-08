import * as React from "react"
import { ChevronDown, ChevronUp, Ellipsis } from "lucide-react"

import { cn } from "@/lib/utils"
import { useControllableState } from "@/lib/use-controllable-state"
import { Button } from "./button"
import { Checkbox } from "./checkbox"
import { ListHeader } from "./list-header"

/**
 * c3 Tree: a hierarchical, single-select list of items. Mainly used inside the
 * left SideNavPanel (files, folders, data sets).
 *
 * Figma (C3-Ion-Library---9.x, fileKey IkgN5WEpaPRyVgezeGrVZ9):
 *   Tree             51738-93018  root: p-8 (spacing-2) · Slot flex-col gap-4 (spacing-1)
 *   Tree Item        51604-6313   8 variants: State (Idle | Selected | Selected Folder)
 *                                 × Has Child Items (yes | no) × Expanded (Yes | No)
 *   Tree Item Group  51597-94669  pl-24 (spacing-6) · Child Items flex-col gap-4
 *
 * Foundation (component-engineering.md §1): no Radix primitive owns a tree, so
 * this is ARIA on native lists per the WAI-ARIA APG Tree View pattern:
 * `ul[role=tree]` > `li[role=treeitem]` > `ul[role=group]`, roving tabindex
 * (one tab stop), Up/Down/Home/End move, Right expands or enters, Left
 * collapses or goes to the parent, Enter selects, Space toggles the checkbox
 * (`checkable`) or selects. Composes Ion Button (overflow), Checkbox (Show
 * Checkbox) and ListHeader (the row's "List Header" instance).
 *
 * Figma → code name map:
 *   State=Selected (leaf, Has Child Items=no)  → item `value === tree value` (fill + bold label)
 *   State=Selected Folder (Has Child Items=yes) → same, on an item with children
 *   State=Selected (Has Child Items=yes)        → derived: a DESCENDANT is selected
 *                                                (bold label, NO fill; approved 2026-10-14)
 *   State=Idle                                 → everything else
 *   Has Child Items                            → derived from nested <TreeItem> children
 *   Expanded                                   → `expandedValues` on <Tree>
 *   Show Checkbox                              → `checkable` on <Tree> (opt-in; approved)
 *   Show Overflow                              → `onOverflow` on <TreeItem> (opt-in; approved)
 *   Show Icon / Show Avatar                    → `icon` / `avatar` slots
 *   Show Right Icon (leaf variants only)       → `trailingIcon` (no-op with children)
 *   hover / pressed / focused booleans         → :hover / :active / :focus-visible
 *
 * Tokens (get_variable_defs on 51604-6313 / 51738-93018, resolved):
 *   row h-32 (t--spacing-8) · pl-8 pr-6 py-2 · gap-8 · radius rounded-field 6
 *   fill selected  basic/bg-selected #2563eb1a → --c3-style-basic-bg-selected
 *   hover/pressed  basic/bg-hover / bg-pressed overlays
 *   focus          2px ring var(shadow-accent) rgba(37,99,235,.6) → --c3-style-shadow-ring-accent
 *                  (same resolved value; the code `--c3-style-shadow-accent` is 10%), Idle
 *                  focus also paints basic/bg-primary under the row
 *   idle           label P3 12/16 fg-secondary · icon/chevron/right icon fg-secondary
 *                  · ellipsis fg-neutral
 *   emphasized     label L3 12/12 medium fg-primary (+2px y pad) · icons + ellipsis fg-primary
 */

type TreeContextValue = {
  selectedValue: string | undefined
  select: (value: string) => void
  expandedValues: string[]
  setItemExpanded: (value: string, expanded: boolean) => void
  checkable: boolean
  checkedValues: string[]
  toggleChecked: (value: string) => void
  /** The one item that carries tabIndex=0 (roving tabindex). */
  tabStopValue: string | undefined
  setActiveValue: (value: string) => void
}

const TreeContext = React.createContext<TreeContextValue | null>(null)
/** aria-level of the items rendered at this depth (1 = root). */
const TreeLevelContext = React.createContext(1)

function useTreeContext(): TreeContextValue {
  const ctx = React.useContext(TreeContext)
  if (!ctx) throw new Error("<TreeItem> must be rendered inside <Tree>.")
  return ctx
}

/** Warn once per page load about wrapper components (see collectItemValues). */
let warnedWrapper = false

/**
 * Walk the element tree for <TreeItem> values in render order. With an
 * `expanded` set, children of collapsed items are skipped (= the visible
 * items); with `null`, every descendant is collected. Fragments and arrays are
 * flattened; other wrappers are NOT traversed (same contract as
 * SideNavPanel's collectValues), so items must be passed as elements.
 */
function collectItemValues(
  children: React.ReactNode,
  expanded: ReadonlySet<string> | null,
  out: string[] = [],
): string[] {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return
    const props = child.props as { value?: unknown; children?: React.ReactNode }
    if (child.type === React.Fragment) {
      collectItemValues(props.children, expanded, out)
      return
    }
    if (child.type !== TreeItem || typeof props.value !== "string") {
      if (process.env.NODE_ENV !== "production" && !warnedWrapper) {
        warnedWrapper = true
        console.warn(
          "[Tree] Children must be <TreeItem> elements (directly, in fragments or arrays). A wrapper component hides its items from keyboard focus and selection tracking.",
        )
      }
      return
    }
    out.push(props.value)
    if (expanded === null || expanded.has(props.value)) {
      collectItemValues(props.children, expanded, out)
    }
  })
  return out
}

/** Rendered treeitems of the tree that owns `item`, in DOM (= visual) order. */
function renderedItems(item: HTMLElement): HTMLElement[] {
  const root = item.closest<HTMLElement>('[role="tree"]')
  if (!root) return []
  return Array.from(root.querySelectorAll<HTMLElement>('[role="treeitem"]'))
}

type TreeProps = Omit<React.ComponentProps<"ul">, "defaultValue" | "onChange"> & {
  /** Selected item `value` (controlled). Single selection. */
  value?: string
  /** Initially selected item `value` (uncontrolled). */
  defaultValue?: string
  /** Fires with the newly selected item's `value`. */
  onValueChange?: (value: string) => void
  /** Values of the expanded parent items (controlled). */
  expandedValues?: string[]
  /** Initially expanded parent items (uncontrolled). Default `[]` (all collapsed). */
  defaultExpandedValues?: string[]
  /** Fires with the full list of expanded values after a row expands or collapses. */
  onExpandedValuesChange?: (values: string[]) => void
  /**
   * Show a checkbox on every row (Figma Tree Item "Show Checkbox"). Default
   * `false`. Checked state is separate from selection: it is exposed as
   * `aria-checked` and toggled by clicking the box or pressing Space.
   */
  checkable?: boolean
  /** Checked item values (controlled). Only used with `checkable`. */
  checkedValues?: string[]
  /** Initially checked item values (uncontrolled). Only used with `checkable`. */
  defaultCheckedValues?: string[]
  /** Fires with the full list of checked values after a checkbox toggles. */
  onCheckedValuesChange?: (values: string[]) => void
}

/**
 * The tree root (Figma Tree 51738-93018). Name it with `aria-label` or
 * `aria-labelledby`. Children are `<TreeItem>`s (directly, or in fragments /
 * arrays). Nest `<TreeItem>`s inside a `<TreeItem>` to make it a parent.
 */
function Tree({
  className,
  value,
  defaultValue,
  onValueChange,
  expandedValues,
  defaultExpandedValues = [],
  onExpandedValuesChange,
  checkable = false,
  checkedValues,
  defaultCheckedValues = [],
  onCheckedValuesChange,
  children,
  ...props
}: TreeProps) {
  const [selectedValue, setSelectedValue] = useControllableState<string | undefined>(
    value,
    defaultValue,
    onValueChange ? (next) => next !== undefined && onValueChange(next) : undefined,
  )
  const [expanded, setExpanded] = useControllableState(
    expandedValues,
    defaultExpandedValues,
    onExpandedValuesChange,
  )
  const [checked, setChecked] = useControllableState(
    checkedValues,
    defaultCheckedValues,
    onCheckedValuesChange,
  )
  const [activeValue, setActiveValue] = React.useState<string | undefined>(undefined)

  // Roving tabindex: the last-focused item if it's still visible, else the
  // selected item if visible, else the first item. Computed from the element
  // tree so there is always exactly one tab stop, even after a collapse hides
  // the focused or selected item.
  const visible = collectItemValues(children, new Set(expanded))
  const tabStopValue =
    [activeValue, selectedValue].find((v) => v !== undefined && visible.includes(v)) ??
    visible[0]

  const ctx: TreeContextValue = {
    selectedValue,
    select: setSelectedValue,
    expandedValues: expanded,
    setItemExpanded: (v, next) => {
      const has = expanded.includes(v)
      if (next === has) return
      setExpanded(next ? [...expanded, v] : expanded.filter((x) => x !== v))
    },
    checkable,
    checkedValues: checked,
    toggleChecked: (v) =>
      setChecked(checked.includes(v) ? checked.filter((x) => x !== v) : [...checked, v]),
    tabStopValue,
    setActiveValue,
  }

  return (
    <TreeContext.Provider value={ctx}>
      <TreeLevelContext.Provider value={1}>
        <ul
          role="tree"
          data-slot="tree"
          data-checkable={checkable || undefined}
          className={cn(
            "flex min-w-0 flex-col gap-[var(--c3-style-spacing-4)] p-[var(--c3-style-spacing-8)]",
            className,
          )}
          {...props}
        >
          {children}
        </ul>
      </TreeLevelContext.Provider>
    </TreeContext.Provider>
  )
}

type TreeItemProps = Omit<React.ComponentProps<"li">, "value"> & {
  /** Unique id of the item across the whole tree. Drives selection, expansion and checking. */
  value: string
  /** Row label (Figma "List Header" label). Truncates to one line. */
  label: React.ReactNode
  /** 16px leading glyph (Figma "Show Icon"). Recolors with the row state via `currentColor`. */
  icon?: React.ReactNode
  /** Leading avatar slot (Figma "Show Avatar": a 24px Avatar). Pass `<Avatar size="xs" />`. */
  avatar?: React.ReactNode
  /**
   * 16px trailing glyph after the label (Figma "Show Right Icon"). Drawn only on
   * leaf variants (Has Child Items=no), so it is ignored on a parent item.
   */
  trailingIcon?: React.ReactNode
  /**
   * Overflow (⋯) action (Figma "Show Overflow"). Renders a ghost icon Button at
   * the row end; its click doesn't select the row. Omit for no button.
   */
  onOverflow?: (event: React.MouseEvent<HTMLButtonElement>) => void
  /** Accessible name (and tooltip) for the overflow button. Default `"More actions"`. */
  overflowLabel?: string
  /** Nested `<TreeItem>`s. Any child item makes this a parent (Figma Has Child Items=yes). */
  children?: React.ReactNode
}

/** One row of a Tree (Figma Tree Item 51604-6313), plus its nested group when expanded. */
function TreeItem({
  className,
  value,
  label,
  icon,
  avatar,
  trailingIcon,
  onOverflow,
  overflowLabel = "More actions",
  children,
  onClick,
  onKeyDown,
  onFocus,
  ...props
}: TreeItemProps) {
  const ctx = useTreeContext()
  const level = React.useContext(TreeLevelContext)
  const labelId = React.useId()

  const descendants = collectItemValues(children, null)
  const hasChildren = descendants.length > 0
  const expanded = hasChildren && ctx.expandedValues.includes(value)
  const selected = ctx.selectedValue === value
  const containsSelected =
    !selected && ctx.selectedValue !== undefined && descendants.includes(ctx.selectedValue)
  const emphasized = selected || containsSelected
  const checked = ctx.checkable ? ctx.checkedValues.includes(value) : undefined
  const isTabStop = ctx.tabStopValue === value

  if (
    process.env.NODE_ENV !== "production" &&
    hasChildren &&
    trailingIcon != null
  ) {
    console.warn(
      `[TreeItem] trailingIcon is ignored for value="${value}": Figma draws Show Right Icon only on items without children.`,
    )
  }

  const handleClick = (event: React.MouseEvent<HTMLLIElement>) => {
    onClick?.(event)
    if (event.defaultPrevented) return
    // Only clicks on THIS item's row (not its nested group, not a child item).
    const target = event.target as HTMLElement
    const row = target.closest<HTMLElement>('[data-slot="tree-item-row"]')
    if (!row || row.parentElement !== event.currentTarget) return
    if (hasChildren && target.closest('[data-slot="tree-item-toggle"]')) {
      ctx.setItemExpanded(value, !expanded)
      return
    }
    if (ctx.checkable && target.closest('[data-slot="tree-item-checkbox"]')) {
      ctx.toggleChecked(value)
      return
    }
    ctx.select(value)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLLIElement>) => {
    onKeyDown?.(event)
    // Ignore keys bubbling from a nested item or the overflow button.
    if (event.defaultPrevented || event.target !== event.currentTarget) return
    const item = event.currentTarget
    const focusAt = (el: HTMLElement | null | undefined) => {
      if (!el) return
      event.preventDefault()
      el.focus()
    }
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        const items = renderedItems(item)
        const i = items.indexOf(item)
        focusAt(items[event.key === "ArrowDown" ? i + 1 : i - 1])
        break
      }
      case "Home":
        focusAt(renderedItems(item)[0])
        break
      case "End": {
        const items = renderedItems(item)
        focusAt(items[items.length - 1])
        break
      }
      case "ArrowRight":
        if (!hasChildren) break
        event.preventDefault()
        if (!expanded) ctx.setItemExpanded(value, true)
        else
          focusAt(
            item.querySelector<HTMLElement>(
              ':scope > [data-slot="tree-item-group"] > [role="treeitem"]',
            ),
          )
        break
      case "ArrowLeft":
        if (expanded) {
          event.preventDefault()
          ctx.setItemExpanded(value, false)
        } else {
          focusAt(item.parentElement?.closest<HTMLElement>('[role="treeitem"]'))
        }
        break
      case "Enter":
        event.preventDefault()
        ctx.select(value)
        break
      case " ":
        event.preventDefault()
        if (ctx.checkable) ctx.toggleChecked(value)
        else ctx.select(value)
        break
    }
  }

  return (
    <li
      role="treeitem"
      aria-level={level}
      aria-expanded={hasChildren ? expanded : undefined}
      aria-selected={selected}
      aria-checked={checked}
      aria-labelledby={labelId}
      tabIndex={isTabStop ? 0 : -1}
      data-slot="tree-item"
      data-value={value}
      className={cn(
        "flex min-w-0 flex-col gap-[var(--c3-style-spacing-4)] outline-none",
        // Focus ring on the ROW only (the li also wraps the nested group). The
        // child combinator keeps a focused parent from ringing its children.
        "[&:focus-visible>[data-slot=tree-item-row]]:shadow-[0_0_0_2px_var(--c3-style-shadow-ring-accent)]",
        "[&:focus-visible>[data-slot=tree-item-row]:not([data-selected])]:bg-[var(--c3-style-basic-bg-primary)]",
        className,
      )}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onFocus={(event) => {
        onFocus?.(event)
        if (event.target === event.currentTarget) ctx.setActiveValue(value)
      }}
      {...props}
    >
      <div
        data-slot="tree-item-row"
        data-selected={selected || undefined}
        data-contains-selected={containsSelected || undefined}
        className={cn(
          "relative isolate flex h-[var(--c3-style-height-h-32)] min-w-0 cursor-pointer select-none items-center",
          "gap-[var(--c3-style-spacing-8)] rounded-[var(--c3-style-border-radius-6)]",
          "py-[var(--c3-style-spacing-2)] pl-[var(--c3-style-spacing-8)] pr-[var(--c3-style-spacing-6)]",
          // Figma draws hover / pressed as rounded rects UNDER the content.
          "after:pointer-events-none after:absolute after:inset-0 after:z-[-1] after:rounded-[inherit] after:content-['']",
          "hover:after:bg-[var(--c3-style-basic-bg-hover)] active:after:bg-[var(--c3-style-basic-bg-pressed)]",
          emphasized
            ? "text-[var(--c3-style-basic-fg-primary)]"
            : "text-[var(--c3-style-basic-fg-secondary)]",
          selected && "bg-[var(--c3-style-basic-bg-selected)]",
        )}
      >
        {/* Figma "Playground Arrow": 16px, empty on leaf rows so labels align. */}
        <span
          aria-hidden="true"
          data-slot="tree-item-toggle"
          className="inline-flex size-4 shrink-0 items-center justify-center [&_svg]:size-4"
        >
          {hasChildren ? expanded ? <ChevronUp /> : <ChevronDown /> : null}
        </span>
        {ctx.checkable ? (
          <span data-slot="tree-item-checkbox" className="inline-flex shrink-0">
            {/* Visual only: the treeitem's aria-checked carries the state, so
                the box stays out of the a11y tree and tab order. */}
            <span inert className="pointer-events-none inline-flex">
              <Checkbox size="sm" checked={checked} tabIndex={-1} />
            </span>
          </span>
        ) : null}
        {icon != null ? (
          <span
            aria-hidden="true"
            data-slot="tree-item-icon"
            className="inline-flex size-4 shrink-0 items-center justify-center [&_svg]:size-4"
          >
            {icon}
          </span>
        ) : null}
        {avatar != null ? (
          <span data-slot="tree-item-avatar" className="inline-flex shrink-0">
            {avatar}
          </span>
        ) : null}
        <ListHeader
          id={labelId}
          label={label}
          labelEmphasis={emphasized}
          className="min-w-0 flex-1 [&>[data-slot=list-header-label]]:min-w-0 [&>[data-slot=list-header-label]]:shrink"
          labelClassName="block min-w-0 truncate"
        />
        {!hasChildren && trailingIcon != null ? (
          <span
            aria-hidden="true"
            data-slot="tree-item-trailing-icon"
            className="inline-flex size-4 shrink-0 items-center justify-center [&_svg]:size-4"
          >
            {trailingIcon}
          </span>
        ) : null}
        {onOverflow ? (
          <Button
            variant="ghost"
            appearance="neutral"
            size="icon-sm"
            aria-label={overflowLabel}
            // In the tab order only for the tree's current tab stop, so the
            // tree stays one stop plus that row's action.
            tabIndex={isTabStop ? 0 : -1}
            className={cn(emphasized && "text-[var(--c3-style-basic-fg-primary)]")}
            onClick={(event) => {
              event.stopPropagation()
              onOverflow(event)
            }}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <Ellipsis />
          </Button>
        ) : null}
      </div>
      {expanded ? (
        <TreeLevelContext.Provider value={level + 1}>
          {/* Figma Tree Item Group (51597-94669): pl-24, Child Items gap-4. */}
          <ul
            role="group"
            data-slot="tree-item-group"
            className="flex min-w-0 flex-col gap-[var(--c3-style-spacing-4)] pl-[var(--c3-style-spacing-24)]"
          >
            {children}
          </ul>
        </TreeLevelContext.Provider>
      ) : null}
    </li>
  )
}

export { Tree, TreeItem }
export type { TreeProps, TreeItemProps }
