/**
 * AiChat — composer data (types + default catalogs).
 *
 * Part of AiChatInput (registry `ai-chat-input` → code.parts; doc
 * ./ai-chat-input.md) — an implementation split, not a component of its own.
 * Import from "@/components/ui/ai-chat".
 *
 * Contains: the composer's public types and the default model / effort / app / tool
 * catalogs. No React, no JSX — consumed by ai-chat-input*.tsx.
 * Figma: modes 52411:65936 · models 52416:67061 · effort 52411:66429 · apps
 * 52421:72271 · tools & skills 52421:73273.
 */

// ---------------------------------------------------------------------------
// Composer modes. Agent = Lucide infinity, Plan = Lucide list-checks — both
// drawn in the mode menu interaction (Figma 52411:65936, items 52411:65934 /
// 52411:65935).
// ---------------------------------------------------------------------------

type AiChatMode = "agent" | "plan"

/** A provider section in the model picker (Figma Menu Section Title + Menu Items). */
type AiChatModelGroup = {
  provider: string
  models: { value: string; label: string }[]
}

/** One effort level = one stop on the effort slider. */
type AiChatEffortLevel = { value: string; label: string }

// Default model catalog + effort levels — so EVERY composer (incl. AiChat's
// default one) ships the full model/effort flow with no per-page config.
// Data is user-supplied (2026-10-02: Claude + OpenAI models; 5 effort
// levels, lowest → highest). 2026-10-05 (user request): group renamed
// "Anthropic" → "Claude" and the "Claude " prefix dropped from model labels,
// so the default composer label is "Opus 5.5 · Max" (Figma 52411:64120 draws
// "Claude Opus 5.5 · Max" — approved deviation).
const AI_CHAT_DEFAULT_MODELS: AiChatModelGroup[] = [
  {
    provider: "Claude",
    models: [
      { value: "claude-opus-5.5", label: "Opus 5.5" },
      { value: "claude-sonnet-4.5", label: "Sonnet 4.5" },
      { value: "claude-haiku-4.5", label: "Haiku 4.5" },
    ],
  },
  {
    provider: "OpenAI",
    models: [
      { value: "gpt-5", label: "GPT-5" },
      { value: "gpt-5-mini", label: "GPT-5 mini" },
    ],
  },
]

const AI_CHAT_DEFAULT_EFFORTS: AiChatEffortLevel[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "extra-high", label: "Extra High" },
  { value: "max", label: "Max" },
]

// ---------------------------------------------------------------------------
// Add (+) menu data — Figma interactions 52420:72002 (Opening Add),
// 52421:73075 (Adding Applications), 52421:73424 (Adding Tools).
// ---------------------------------------------------------------------------

/** A connectable app (Applications menu 52421:72271 → Secondary Soft Badge in the input). */
type AiChatApp = { value: string; label: string }

/** A tool or skill (Tools & Skills menu 52421:73273 → Accent Soft Badge in the input). */
type AiChatToolItem = { value: string; label: string }

/** One section of the Tools & Skills menu. Header renders "<label> (<live count>)". */
type AiChatToolGroup = { label: string; items: AiChatToolItem[] }

// Figma draws 6 placeholder rows ("Application Name"). Per user (2026-10-02):
// use the current C3 AI application list — verbatim from
// https://c3.ai/products/applications (fetched 2026-10-02), in site order.
const AI_CHAT_DEFAULT_APPS: AiChatApp[] = [
  "C3 AI Agentic Process Automation",
  "C3 AI Anti-Money Laundering",
  "C3 AI Asset Connect",
  "CHARM",
  "C3 AI Contested Logistics",
  "C3 AI Decision Advantage",
  "C3 AI Demand Planning",
  "C3 AI Energy Management",
  "C3 AI ESG",
  "C3 AI Field Services",
  "C3 Generative AI",
  "C3 Generative AI for Constituent Services",
  "C3 AI Intelligence Analysis",
  "C3 AI Inventory Optimization",
  "C3 Law Enforcement",
  "C3 AI Process Optimization",
  "C3 AI Production Schedule Optimization",
  "C3 AI Property Appraisal",
  "C3 AI Readiness",
  "C3 AI Reliability",
  "C3 AI Supply Chain Orchestration",
  "C3 AI Supply Network Risk",
  "C3 AI Sourcing Optimization",
].map((label) => ({ value: label.toLowerCase().replace(/[^a-z0-9]+/g, "-"), label }))

// Items read verbatim from Figma 52421:73273. Section counts are LIVE
// (user rule 2026-10-02) — Figma's "Skills (3)" over 2 drawn rows renders as
// "Skills (2)".
const AI_CHAT_DEFAULT_TOOLS: AiChatToolGroup[] = [
  {
    label: "Tools",
    items: [
      { value: "database-search", label: "Database Search" },
      { value: "deep-research", label: "Deep Research" },
      { value: "generate-document", label: "Generate Document" },
    ],
  },
  {
    label: "Skills",
    items: [
      { value: "create-visualization", label: "Create Visualization" },
      { value: "rca", label: "RCA" },
    ],
  },
]

// Ordered message parts + send payload (see AiChatInputProps.onSend).
type AiChatInputPart = { type: "text"; text: string } | { type: "tool"; value: string }
type AiChatSendContext = {
  apps: string[]
  tools: string[]
  parts: AiChatInputPart[]
  /** Files attached via the BUILT-IN attachment list (uncontrolled `files`), cleared right after. Always [] when `files` is controlled. */
  files: File[]
}

export {
  AI_CHAT_DEFAULT_MODELS,
  AI_CHAT_DEFAULT_EFFORTS,
  AI_CHAT_DEFAULT_APPS,
  AI_CHAT_DEFAULT_TOOLS,
}
export type {
  AiChatMode,
  AiChatModelGroup,
  AiChatEffortLevel,
  AiChatApp,
  AiChatToolItem,
  AiChatToolGroup,
  AiChatInputPart,
  AiChatSendContext,
}
