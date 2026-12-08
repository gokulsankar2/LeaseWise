/**
 * AiChat non-component helpers. Kept in a sibling module so ai-chat-input.tsx /
 * ai-chat.tsx export only components (React Fast Refresh:
 * react-refresh/only-export-components). Re-exported from ai-chat.tsx.
 */

/** What one AI process did — drives the thinking-process summary label.
 *  A subagent is NOT a process (user 2026-10-09): it gets only an
 *  AiChatSubAgent row below the thinking process, never a "Ran subagent" row. */
export type AiChatProcessKind = "command" | "read" | "edit" | "search" | "tool"

/** What the user decided on an `AiChatPermissionRequest`: allow this once,
 *  allow it for the rest of the session (don't ask again), or deny it. */
export type AiChatPermissionDecision = "once" | "session" | "deny"

/** Each decision's copy: the button / menu item label AND the answered
 *  summary's value (Figma 53061:42215 / 53073:73611 / 53073:73647). */
export const AI_CHAT_PERMISSION_DECISION_LABELS: Record<AiChatPermissionDecision, string> = {
  once: "Allow Once",
  session: "Allow Within Session",
  deny: "Deny",
}

const PROCESS_SUMMARY_PHRASES: Record<AiChatProcessKind, (n: number) => string> = {
  command: (n) => `Ran ${n} ${n === 1 ? "command" : "commands"}`,
  read: (n) => `Read ${n} ${n === 1 ? "file" : "files"}`,
  edit: (n) => `Edited ${n} ${n === 1 ? "file" : "files"}`,
  search: (n) => `Ran ${n} ${n === 1 ? "search" : "searches"}`,
  tool: (n) => `Used ${n} ${n === 1 ? "tool" : "tools"}`,
}

/** The completed AiChatThinkingProcess label: counts each process kind in
 *  first-seen order → "Ran 2 commands, Read 4 files". PROPOSAL copy (user
 *  example, 2026-10-09) — not drawn in Figma. A missing kind counts as "tool". */
export function formatAiChatProcessSummary(processes: { kind?: AiChatProcessKind }[]) {
  const counts = new Map<AiChatProcessKind, number>()
  for (const p of processes) {
    const kind = p.kind ?? "tool"
    counts.set(kind, (counts.get(kind) ?? 0) + 1)
  }
  return [...counts].map(([kind, n]) => PROCESS_SUMMARY_PHRASES[kind](n)).join(", ")
}

/** Past-tense leading verb → present participle, for a process that is STILL
 *  RUNNING. Process rows are written in past tense ("Ran rank_turbines.py");
 *  wherever a parent shows the most CURRENT process as its label, it reads in
 *  present tense ("Running rank_turbines.py") — user rule 2026-10-09. */
const PRESENT_TENSE_VERBS: Record<string, string> = {
  Ran: "Running",
  Read: "Reading",
  Edited: "Editing",
  Searched: "Searching",
  Used: "Using",
  Queried: "Querying",
  Wrote: "Writing",
  Created: "Creating",
  Updated: "Updating",
  Deleted: "Deleting",
  Fetched: "Fetching",
  Called: "Calling",
  Checked: "Checking",
  Analyzed: "Analyzing",
  Computed: "Computing",
  Pulled: "Pulling",
  Opened: "Opening",
  Listed: "Listing",
  Loaded: "Loading",
  Generated: "Generating",
  Reviewed: "Reviewing",
  Installed: "Installing",
  Tested: "Testing",
  Built: "Building",
  Found: "Finding",
  Viewed: "Viewing",
  Explored: "Exploring",
  Applied: "Applying",
  Ranked: "Ranking",
  Averaged: "Averaging",
  Delegated: "Delegating",
}

/** The live label of a running process: "Ran rank_turbines.py" →
 *  "Running rank_turbines.py", "Read schema.md" → "Reading schema.md". A label
 *  whose first word isn't a known past-tense verb (incl. one already in present
 *  tense) is returned unchanged. */
export function formatAiChatProcessActiveLabel(label: string) {
  const match = /^(\S+)(\s[\s\S]*)?$/.exec(label)
  if (!match) return label
  const present = PRESENT_TENSE_VERBS[match[1]]
  return present ? present + (match[2] ?? "") : label
}

/** File pill meta for built-in attachments. Figma's value slot is the
 *  placeholder "Size" (format unspecified) → "512 B" / "24 KB" / "3.0 MB". */
export function formatAiChatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Token count for the context gauge tooltip subtitle. Figma 52434:81110 draws
 *  "600K / 1000K used" — thousands with a K suffix, and NO M unit (1,000,000 →
 *  "1000K"). Below 1,000 the raw count is shown; non-round thousands keep one
 *  decimal ("1.5K"). Rounding beyond that is a code-side choice (not drawn). */
export function formatAiChatTokenCount(tokens: number) {
  const n = Math.max(0, Math.round(tokens))
  if (n < 1000) return `${n}`
  const k = Math.round(n / 100) / 10
  return `${Number.isInteger(k) ? k : k.toFixed(1)}K`
}
