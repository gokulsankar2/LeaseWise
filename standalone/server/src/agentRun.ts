import { db } from './db.js';
import { genId, nowIso } from './dbutil.js';

export interface LogAgentRunInput {
  studentId?: string | null;
  agentType: string;
  startedAt: string;
  success: boolean;
  tokenCount?: number;
  outputJson?: string | null;
  errorMessage?: string | null;
}

/** Writes one LwAgentRun row. Mirrors every `logAgentRun(...)` helper in the original `.js` files. */
export function logAgentRun(input: LogAgentRunInput): string {
  const id = genId('run');
  const completedAt = nowIso();
  const latencyMs = Date.parse(completedAt) - Date.parse(input.startedAt);
  db.prepare(
    `INSERT INTO lw_agent_run (id, student_id, agent_type, latency_ms, token_count, output_json, started_at, completed_at, success, error_message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.studentId ?? null,
    input.agentType,
    latencyMs,
    input.tokenCount ?? 0,
    input.outputJson ?? null,
    input.startedAt,
    completedAt,
    input.success ? 1 : 0,
    input.errorMessage ?? null
  );
  return id;
}

export function submitFeedback(agentRunId: string, feedback: string): boolean {
  const normalized = feedback === 'up' ? 'thumbs_up' : feedback === 'down' ? 'thumbs_down' : feedback;
  db.prepare('UPDATE lw_agent_run SET user_feedback = ? WHERE id = ?').run(normalized, agentRunId);
  return true;
}

export interface AgentUsageByType {
  agentType: string;
  runCount: number;
  tokenCount: number;
}

export interface AgentUsageSummary {
  windowHours: number | null;
  totalRuns: number;
  totalTokens: number;
  quotaRejections: number;
  latencyP50Ms: number | null;
  latencyP95Ms: number | null;
  activeStudentCount: number;
  byAgentTypeJson: string;
}

const MAX_ROWS_SCANNED = 5000;

// Nearest-rank percentile over an already-sorted array. Returns null for an
// empty array rather than NaN/0, so the UI can show "n/a" instead of a
// misleading zero.
function percentile(sortedValues: number[], p: number): number | null {
  if (sortedValues.length === 0) return null;
  const idx = Math.min(sortedValues.length - 1, Math.ceil(p * sortedValues.length) - 1);
  return sortedValues[Math.max(0, idx)];
}

/** Global (all-student) aggregate — ported from `LwAgentRun.usageSummary` (`LwAgentRun.js`). */
export function usageSummary(windowHours: number | null): AgentUsageSummary {
  let rows: { agent_type: string; token_count: number; error_message: string | null; latency_ms: number | null; student_id: string | null }[];
  if (windowHours != null) {
    const cutoff = new Date(Date.now() - windowHours * 3600 * 1000).toISOString();
    rows = db
      .prepare('SELECT agent_type, token_count, error_message, latency_ms, student_id FROM lw_agent_run WHERE started_at >= ? LIMIT ?')
      .all(cutoff, MAX_ROWS_SCANNED) as typeof rows;
  } else {
    rows = db
      .prepare('SELECT agent_type, token_count, error_message, latency_ms, student_id FROM lw_agent_run LIMIT ?')
      .all(MAX_ROWS_SCANNED) as typeof rows;
  }

  let totalTokens = 0;
  let quotaRejections = 0;
  const byType = new Map<string, AgentUsageByType>();
  const latencies: number[] = [];
  const studentIds = new Set<string>();
  for (const row of rows) {
    const type = row.agent_type || 'unknown';
    if (!byType.has(type)) byType.set(type, { agentType: type, runCount: 0, tokenCount: 0 });
    const entry = byType.get(type)!;
    entry.runCount += 1;
    entry.tokenCount += row.token_count || 0;
    totalTokens += row.token_count || 0;
    if (row.error_message === 'quota_exceeded') quotaRejections += 1;
    if (typeof row.latency_ms === 'number') latencies.push(row.latency_ms);
    if (row.student_id) studentIds.add(row.student_id);
  }

  const byAgentType = Array.from(byType.values()).sort((a, b) => b.tokenCount - a.tokenCount);
  latencies.sort((a, b) => a - b);

  return {
    windowHours,
    totalRuns: rows.length,
    totalTokens,
    quotaRejections,
    latencyP50Ms: percentile(latencies, 0.5),
    latencyP95Ms: percentile(latencies, 0.95),
    activeStudentCount: studentIds.size,
    byAgentTypeJson: JSON.stringify(byAgentType),
  };
}
