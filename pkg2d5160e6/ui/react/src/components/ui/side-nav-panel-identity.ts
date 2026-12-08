import * as React from "react"

/** A side nav's identity for SideNavPanelTransition: compared element-wise. */
export type SideNavIdentity = readonly unknown[]

/**
 * Identity of a rendered side nav: the element's type + key, plus `title` /
 * `showBackArrow`, so a conditional `<SideNavPanel>` that swaps app ↔ object
 * props (same type, no key) still counts as a new nav. Selection or other prop
 * changes on the same nav do not.
 */
export function getSideNavIdentity(node: React.ReactNode): SideNavIdentity {
  if (!React.isValidElement(node)) return [node]
  const props = node.props as { title?: unknown; showBackArrow?: unknown }
  return [node.type, node.key, props.title, Boolean(props.showBackArrow)]
}

/** `Object.is`, or element-wise for two arrays. */
export function sameSideNavIdentity(a: unknown, b: unknown) {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
  }
  return Object.is(a, b)
}
