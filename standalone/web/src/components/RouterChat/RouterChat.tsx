import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles, Send, Loader2, ThumbsUp, ThumbsDown, CheckCircle2, CircleDashed, ArrowRight,
} from 'lucide-react';
import { c3Call } from '@/c3Action';
import { useErrorBoundary } from '@/components/ErrorBoundary/ErrorBoundaryContext';
import type { RouterAnswerResult, RouterPlanStep, RouterDeepLink } from '@/Interfaces';

const DEMO_STUDENT_ID = 'seed_student_judge_demo';
// Keep in sync with UsageGuard.MAX_QUESTION_CHARS (src/UsageGuard.c3typ) — the backend is the real limit, this just avoids a wasted round trip.
const MAX_MESSAGE_CHARS = 600;

const EXAMPLE_PROMPTS = [
  'Compare the Kerrytown listing and the Burns Park listing for my schedule, and check the lease on the cheaper one',
  'Can my landlord enter my apartment without notice?',
  'Find me a 2 bedroom under $1300 with parking and in-unit laundry',
  "What's the commute like from the Kerrytown listing?",
];

interface ChatTurn {
  role: 'user' | 'assistant';
  text?: string;
  result?: RouterAnswerResult;
  visibleStepCount?: number;
  feedback?: 'up' | 'down' | null;
  error?: string;
}

/**
 * RouterChat — the Phase 5 Unified Assistant entry point. One chat box that
 * classifies the student's message and calls the relevant specialist
 * (Housing Match, Lease Chat, Commute Planner) or, for multi-step requests,
 * several of them in sequence — showing the plan as it "runs" (steps are
 * revealed with a short stagger for visual clarity; the backend call itself
 * is a single synchronous request, documented here rather than hidden).
 */
export function RouterChat() {
  const { reportError } = useErrorBoundary();
  const navigate = useNavigate();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [turns]);

  const send = async (message: string) => {
    const text = message.trim();
    if (!text || sending) return;
    setInput('');
    setTurns((prev) => [...prev, { role: 'user', text }]);
    setSending(true);
    try {
      const result: RouterAnswerResult = await c3Call('RouterAgent', 'ask', null, [DEMO_STUDENT_ID, text]);
      const steps: RouterPlanStep[] = result.planStepsJson ? JSON.parse(result.planStepsJson) : [];
      const turnIndex = (await new Promise<number>((resolve) => {
        setTurns((prev) => {
          resolve(prev.length);
          return [...prev, { role: 'assistant', result, visibleStepCount: steps.length === 0 ? 0 : 0, feedback: null }];
        });
      }));
      // Reveal plan steps one at a time for a "live" feel, then nothing more to do —
      // the answer text is already shown alongside the first step.
      steps.forEach((_, i) => {
        setTimeout(() => {
          setTurns((prev) => prev.map((t, idx) => (idx === turnIndex ? { ...t, visibleStepCount: i + 1 } : t)));
        }, 450 * (i + 1));
      });
    } catch (err) {
      // The chat bubble already shows the real message inline (e.g. a
      // UsageGuard quota/length rejection) — don't also trip the app-wide
      // ErrorBoundary fallback, which would replace the whole page.
      setTurns((prev) => [...prev, { role: 'assistant', error: (err as Error).message || 'Something went wrong.' }]);
    } finally {
      setSending(false);
    }
  };

  const giveFeedback = async (turnIndex: number, feedback: 'up' | 'down') => {
    const turn = turns[turnIndex];
    if (!turn?.result?.agentRunId) return;
    setTurns((prev) => prev.map((t, idx) => (idx === turnIndex ? { ...t, feedback } : t)));
    try {
      await c3Call('RouterAgent', 'submitFeedback', null, [turn.result.agentRunId, feedback]);
    } catch (err) {
      reportError(err as Error);
    }
  };

  return (
    <div className="rounded-sm border border-[var(--c3-style-basic-border-accent)] bg-card overflow-hidden">
      <div className="px-5 py-3 border-b border-border bg-[var(--c3-style-basic-bg-accent-subtle)] flex items-center gap-2">
        <Sparkles className="size-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Ask LeaseWise anything</h2>
        <span className="text-xs text-muted-foreground">— housing, lease, or commute, in one box</span>
      </div>

      {turns.length === 0 ? (
        <div className="px-5 py-4">
          <p className="text-sm text-muted-foreground mb-3">Try one of these, or type your own question:</p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => send(p)}
                className="text-xs rounded-xs px-2.5 py-1.5 border border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground transition-colors text-left"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div ref={scrollRef} className="px-5 py-4 max-h-96 overflow-y-auto space-y-3">
          {turns.map((turn, idx) => (
            <ChatTurnView
              key={idx}
              turn={turn}
              onDeepLink={(path) => navigate(path)}
              onFeedback={(fb) => giveFeedback(idx, fb)}
            />
          ))}
          {sending && (
            <div className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Loader2 className="size-3 animate-spin" /> Routing your question…
            </div>
          )}
        </div>
      )}

      <div className="p-3 border-t border-border">
        <div className="flex items-center gap-2">
          <label htmlFor="router-chat-input" className="sr-only">Ask a question</label>
          <input
            id="router-chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') send(input); }}
            placeholder="Ask about housing, your lease, or your commute…"
            disabled={sending}
            maxLength={MAX_MESSAGE_CHARS}
            className="flex-1 rounded-xs border border-input bg-background text-foreground text-sm px-3 py-2"
          />
          <button
            type="button"
            onClick={() => send(input)}
            disabled={sending || !input.trim()}
            className="p-2 rounded-xs bg-primary text-primary-foreground disabled:opacity-50"
            aria-label="Send message"
          >
            <Send className="size-4" />
          </button>
        </div>
        {input.length > MAX_MESSAGE_CHARS * 0.7 && (
          <p className="mt-1 text-xs text-muted-foreground">{input.length}/{MAX_MESSAGE_CHARS} characters</p>
        )}
      </div>
    </div>
  );
}

function ChatTurnView({ turn, onDeepLink, onFeedback }: {
  turn: ChatTurn;
  onDeepLink: (path: string) => void;
  onFeedback: (fb: 'up' | 'down') => void;
}) {
  if (turn.role === 'user') {
    return (
      <div className="text-right">
        <div className="inline-block rounded-sm px-3 py-2 max-w-[85%] text-left text-sm bg-primary text-primary-foreground">
          {turn.text}
        </div>
      </div>
    );
  }

  if (turn.error) {
    return (
      <div className="text-sm rounded-sm px-3 py-2 max-w-[90%] bg-[var(--c3-style-basic-bg-danger-subtle)] text-[var(--c3-style-basic-fg-danger)]">
        {turn.error}
      </div>
    );
  }

  const result = turn.result;
  if (!result) return null;
  const steps: RouterPlanStep[] = result.planStepsJson ? JSON.parse(result.planStepsJson) : [];
  const deepLinks: RouterDeepLink[] = result.deepLinksJson ? JSON.parse(result.deepLinksJson) : [];
  const visibleSteps = steps.slice(0, turn.visibleStepCount ?? steps.length);

  return (
    <div className="max-w-[92%]">
      <div className="inline-block rounded-sm px-3 py-2 text-sm bg-muted text-foreground">
        {steps.length > 0 && (
          <div className="mb-2 space-y-1 border-b border-border/60 pb-2">
            <IntentBadge intent={result.intent} />
            {visibleSteps.map((step, i) => (
              <div key={i} className="flex items-start gap-1.5 text-xs">
                {step.status === 'done'
                  ? <CheckCircle2 className="size-3.5 text-[var(--c3-style-basic-fg-success)] shrink-0 mt-0.5" />
                  : <CircleDashed className="size-3.5 text-muted-foreground shrink-0 mt-0.5" />}
                <span className="text-foreground">{step.label}</span>
                <span className="text-muted-foreground">— {step.resultSummary}</span>
              </div>
            ))}
            {visibleSteps.length < steps.length && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3 animate-spin" /> running next step…
              </div>
            )}
          </div>
        )}
        {steps.length === 0 && <IntentBadge intent={result.intent} />}
        <p className="whitespace-pre-wrap">{result.answer}</p>

        {deepLinks.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {deepLinks.map((link) => (
              <button
                key={link.path}
                type="button"
                onClick={() => onDeepLink(link.path)}
                className="text-xs inline-flex items-center gap-1 rounded-xs border border-border bg-background px-2 py-1 text-primary hover:bg-[var(--c3-style-basic-bg-accent-subtle)] transition-colors"
              >
                {link.label}
                <ArrowRight className="size-3" />
              </button>
            ))}
          </div>
        )}

        {result.agentRunId && (
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onFeedback('up')}
              className={`p-1 rounded-xs ${turn.feedback === 'up' ? 'text-[var(--c3-style-basic-fg-success)]' : 'text-muted-foreground hover:text-foreground'}`}
              title="Helpful"
              aria-label="Mark this answer as helpful"
              aria-pressed={turn.feedback === 'up'}
            >
              <ThumbsUp className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onFeedback('down')}
              className={`p-1 rounded-xs ${turn.feedback === 'down' ? 'text-[var(--c3-style-basic-fg-danger)]' : 'text-muted-foreground hover:text-foreground'}`}
              title="Not helpful"
              aria-label="Mark this answer as not helpful"
              aria-pressed={turn.feedback === 'down'}
            >
              <ThumbsDown className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function IntentBadge({ intent }: { intent: string }) {
  const labels: Record<string, string> = {
    match: 'Housing Match',
    lease: 'Lease Chat',
    commute: 'Commute Planner',
    multi_step: 'Multi-step plan',
    account_help: 'Account help',
    out_of_scope: 'Out of scope',
  };
  return (
    <div className="mb-1">
      <span className="text-xs font-medium text-primary uppercase tracking-wide">{labels[intent] ?? intent}</span>
    </div>
  );
}
