import { describe, expect, it } from "vitest"

import { formatAiChatProcessActiveLabel, formatAiChatProcessSummary } from "./ai-chat-utils"

describe("formatAiChatProcessActiveLabel", () => {
  it("turns the leading past-tense verb into present tense", () => {
    expect(formatAiChatProcessActiveLabel("Ran rank_turbines.py")).toBe("Running rank_turbines.py")
    expect(formatAiChatProcessActiveLabel("Read telemetry_schema.md")).toBe("Reading telemetry_schema.md")
    expect(formatAiChatProcessActiveLabel("Searched maintenance logs")).toBe("Searching maintenance logs")
    expect(formatAiChatProcessActiveLabel("Edited ai-chat.tsx")).toBe("Editing ai-chat.tsx")
    expect(formatAiChatProcessActiveLabel("Used 2 tools")).toBe("Using 2 tools")
  })

  it("leaves present-tense, unknown, and single-word labels alone", () => {
    expect(formatAiChatProcessActiveLabel("Reading ai-chat.md")).toBe("Reading ai-chat.md")
    expect(formatAiChatProcessActiveLabel("Turbine 7 check")).toBe("Turbine 7 check")
    expect(formatAiChatProcessActiveLabel("Ran")).toBe("Running")
    expect(formatAiChatProcessActiveLabel("")).toBe("")
  })

  it("only matches the first word, case-sensitively", () => {
    expect(formatAiChatProcessActiveLabel("ran it")).toBe("ran it")
    expect(formatAiChatProcessActiveLabel("Then Ran x")).toBe("Then Ran x")
  })
})

describe("formatAiChatProcessSummary", () => {
  it("stays past tense", () => {
    expect(formatAiChatProcessSummary([{ kind: "command" }, { kind: "read" }, { kind: "read" }])).toBe(
      "Ran 1 command, Read 2 files",
    )
  })
})
