import * as React from "react"

/**
 * The ONE source of truth for the app theme: the `.dark` class on
 * `<html>`. Several hosts write it (the preview app's DemoControls toggle, the
 * Top Nav Bar profile menu's Theme submenu, Storybook's theme toolbar), so
 * none of them keeps its own copy in React state. They write through
 * `setRootDark` and read through `useRootDark`, which observes the class
 * itself — any writer, including ones outside React, re-renders every reader.
 *
 * The shadcn alias layer (--card, --background, …) is declared on :root, so
 * the class must live on the root element, not a nested container.
 */

const root = () => document.documentElement

export function isRootDark(): boolean {
  return root().classList.contains("dark")
}

export function setRootDark(dark: boolean): void {
  root().classList.toggle("dark", dark)
}

function subscribeRootDark(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(root(), { attributes: true, attributeFilter: ["class"] })
  return () => observer.disconnect()
}

/** Whether `<html>` currently has `.dark`. Re-renders on every change, from any writer. */
export function useRootDark(): boolean {
  return React.useSyncExternalStore(subscribeRootDark, isRootDark, () => false)
}
