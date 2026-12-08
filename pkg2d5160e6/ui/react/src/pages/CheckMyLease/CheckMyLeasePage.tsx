import { useState, useEffect, useCallback, useRef } from 'react';
import type { ChangeEvent } from 'react';
import {
  Upload, Shield, AlertTriangle, Info, ExternalLink, CheckCircle, Loader2, Trash2,
  Send, MessageSquare, CircleAlert, FileWarning, HelpCircle,
} from 'lucide-react';
import { c3Call } from '@/c3Action';
import { useErrorBoundary } from '@/components/ErrorBoundary/ErrorBoundaryContext';
import type { LeaseFinding, LeaseRule, LeaseDocument, LeaseClause, FetchResult } from '@/Interfaces';

const DEMO_STUDENT_ID = 'seed_student_judge_demo';
// Keep in sync with UsageGuard constants (src/UsageGuard.c3typ) — the backend is the real limit, these just avoid a wasted round trip.
const MAX_QUESTION_CHARS = 600;
const MAX_UPLOAD_BYTES = 15000000;

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  citations?: { type: string; ref: string }[];
  escalate?: boolean;
}

export function CheckMyLeasePage() {
  const { reportError } = useErrorBoundary();
  const [rules, setRules] = useState<LeaseRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);

  const [documents, setDocuments] = useState<LeaseDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [shareAnonymized, setShareAnonymized] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [findings, setFindings] = useState<LeaseFinding[]>([]);
  const [clauses, setClauses] = useState<LeaseClause[]>([]);
  const [docLoading, setDocLoading] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState<string>('all');
  const [mainTab, setMainTab] = useState<'findings' | 'document'>('findings');
  const [highlightClauseId, setHighlightClauseId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);

  const clauseRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    let cancelled = false;
    const fetchRules = async () => {
      try {
        const result: FetchResult<LeaseRule> = await c3Call('LeaseRule', 'fetch', null, [{
          limit: 50,
          offset: 0,
          order: 'severityIfMatched',
          include: 'id, ruleId, title, ruleType, severityIfMatched, summary, citation, sourceUrl, jurisdiction, verificationStatus, libraryVersion, provenance',
        }]);
        if (!cancelled) {
          setRules(result.objs || []);
        }
      } catch (err) {
        if (!cancelled) reportError(err as Error);
      } finally {
        if (!cancelled) setRulesLoading(false);
      }
    };
    fetchRules();
    return () => { cancelled = true; };
  }, [reportError]);

  const refreshDocuments = useCallback(async (selectId?: string) => {
    try {
      const result: FetchResult<LeaseDocument> = await c3Call('LeaseDocument', 'fetch', null, [{
        filter: `student == "${DEMO_STUDENT_ID}"`,
        limit: 20,
        offset: 0,
        order: 'descending(uploadedAt)',
        include: 'id, originalFilename, mimeType, pageCount, processingStatus, processingError, uploadedAt, retentionExpiresAt, shareAnonymized',
      }]);
      const docs = result.objs || [];
      setDocuments(docs);
      if (selectId) {
        setSelectedDocId(selectId);
      } else if (docs.length > 0 && !selectedDocId) {
        setSelectedDocId(docs[0].id);
      }
    } catch (err) {
      reportError(err as Error);
    }
  }, [reportError, selectedDocId]);

  useEffect(() => {
    refreshDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshFindings = useCallback(async () => {
    if (!selectedDocId) {
      setFindings([]);
      setClauses([]);
      return;
    }
    setDocLoading(true);
    try {
      const [findingsResult, clausesResult] = await Promise.all([
        c3Call('LeaseFinding', 'fetch', null, [{
          filter: `leaseDocument == "${selectedDocId}"`,
          limit: 200,
          offset: 0,
          include: 'id, leaseDocument, leaseClause, label, ruleIdsJson, explanationPlainEnglish, confidence, suggestedQuestionsJson, suggestedEdit, surfaced',
        }]) as Promise<FetchResult<LeaseFinding>>,
        c3Call('LeaseClause', 'fetch', null, [{
          filter: `leaseDocument == "${selectedDocId}"`,
          limit: 200,
          offset: 0,
          order: 'clauseOrdinal',
          include: 'id, leaseDocument, sectionId, clauseOrdinal, clauseText, pageNumber',
        }]) as Promise<FetchResult<LeaseClause>>,
      ]);
      setFindings(findingsResult.objs || []);
      setClauses(clausesResult.objs || []);
    } catch (err) {
      reportError(err as Error);
    } finally {
      setDocLoading(false);
    }
  }, [selectedDocId, reportError]);

  useEffect(() => {
    refreshFindings();
    setChatMessages([]);
  }, [selectedDocId, refreshFindings]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(
        `This file is ${(file.size / 1000000).toFixed(1)} MB, over the ${MAX_UPLOAD_BYTES / 1000000} MB limit. Please upload a smaller document.`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setUploading(true);
    try {
      const base64Content = await readFileAsBase64(file);
      const doc: LeaseDocument = await c3Call('LeaseDocumentProcessor', 'processUpload', null, [
        DEMO_STUDENT_ID, file.name, file.type || 'application/pdf', base64Content, shareAnonymized,
      ]);
      await refreshDocuments(doc.id);
      if (doc.processingStatus === 'error') {
        setUploadError(doc.processingError || 'Processing failed.');
      }
    } catch (err) {
      // A quota/size rejection from UsageGuard is an actionable, expected
      // message shown inline above — don't also trip the app-wide
      // ErrorBoundary fallback, which would replace the whole page.
      setUploadError((err as Error).message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async () => {
    if (!selectedDocId) return;
    if (!window.confirm('Delete this lease document and all its findings? This cannot be undone.')) return;
    setDeleting(true);
    try {
      await c3Call('LeaseDocument', 'deleteMyDocument', { id: selectedDocId });
      setSelectedDocId('');
      await refreshDocuments();
    } catch (err) {
      reportError(err as Error);
    } finally {
      setDeleting(false);
    }
  };

  const handleFindingClick = (finding: LeaseFinding) => {
    if (!finding.leaseClause) return;
    setMainTab('document');
    setHighlightClauseId(finding.leaseClause.id);
    setTimeout(() => {
      clauseRefs.current[finding.leaseClause!.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const handleSendChat = async () => {
    const question = chatInput.trim();
    if (!question || !selectedDocId) return;
    setChatMessages((prev) => [...prev, { role: 'user', text: question }]);
    setChatInput('');
    setChatSending(true);
    try {
      const answer: { answer: string; citationsJson: string; escalateToSls: boolean } = await c3Call(
        'LeaseChat', 'ask', null, [selectedDocId, question]
      );
      setChatMessages((prev) => [...prev, {
        role: 'assistant',
        text: answer.answer,
        citations: JSON.parse(answer.citationsJson || '[]'),
        escalate: answer.escalateToSls,
      }]);
    } catch (err) {
      // Show the real backend message (e.g. a UsageGuard quota/length
      // rejection is specific and actionable) instead of a generic fallback,
      // and don't also trip the app-wide ErrorBoundary — the chat bubble
      // above already surfaces it inline.
      const message = (err as Error).message || 'Sorry, something went wrong answering that. Please try again.';
      setChatMessages((prev) => [...prev, { role: 'assistant', text: message }]);
    } finally {
      setChatSending(false);
    }
  };

  const selectedDoc = documents.find((d) => d.id === selectedDocId);
  const surfacedFindings = findings.filter((f) => f.surfaced !== false);
  const filteredFindings = selectedLabel === 'all'
    ? surfacedFindings
    : surfacedFindings.filter((f) => f.label === selectedLabel);

  const redCount = surfacedFindings.filter((f) => f.label === 'likely_unenforceable').length;
  const yellowCount = surfacedFindings.filter((f) => f.label === 'advisory').length;
  const missingCount = surfacedFindings.filter((f) => f.label === 'missing_required').length;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-8 py-5 border-b border-border bg-card flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Check My Lease</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Upload your lease to find red flags, advisory items, and missing required disclosures.
          </p>
        </div>
        {documents.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="doc-select" className="sr-only">Select document</label>
            <select
              id="doc-select"
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="rounded-xs border border-input bg-background text-foreground text-sm px-2 py-1.5 max-w-xs"
            >
              {documents.map((d) => (
                <option key={d.id} value={d.id}>{d.originalFilename}</option>
              ))}
            </select>
            {selectedDocId && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-2 py-1.5 rounded-xs border border-border text-[var(--c3-style-basic-fg-danger)] hover:bg-[var(--c3-style-basic-bg-danger-subtle)] disabled:opacity-50"
                title="Delete my document"
                aria-label="Delete this lease document"
              >
                {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-1 min-h-0">
        {/* Main content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          {/* Upload area */}
          <div className="mb-6">
            <h2 className="text-sm font-semibold text-foreground mb-3">Upload Your Lease</h2>
            <div className="border-2 border-dashed border-border rounded-sm p-6 text-center bg-muted hover:border-[var(--c3-style-basic-border-accent)] transition-colors">
              <Upload className="size-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm font-medium text-foreground mb-1">
                {uploading ? 'Processing…' : 'Choose a PDF or Word document'}
              </p>
              <p className="text-xs text-muted-foreground mb-3">
                PII is redacted before any AI analysis. OCR for scanned documents isn&apos;t supported yet.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                disabled={uploading}
                className="hidden"
                id="lease-file-input"
              />
              <div className="flex items-center justify-center gap-3">
                <label
                  htmlFor="lease-file-input"
                  className={`px-3 py-1.5 rounded-xs bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 cursor-pointer inline-flex items-center gap-1.5 ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  {uploading && <Loader2 className="size-3.5 animate-spin" />}
                  Choose file
                </label>
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={shareAnonymized}
                    onChange={(e) => setShareAnonymized(e.target.checked)}
                  />
                  Share anonymized copy to improve the rule library
                </label>
              </div>
              {uploadError && (
                <p className="text-xs text-[var(--c3-style-basic-fg-danger)] mt-2">{uploadError}</p>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              <Shield className="size-3 inline mr-1" />
              Your lease is encrypted and retained for 30 days. PII (names, emails, phone numbers,
              unit numbers, signatures) is redacted before any text reaches an AI model.
            </p>
          </div>

          {selectedDoc && (
            <>
              {/* Document status */}
              {selectedDoc.processingStatus !== 'complete' && (
                <div className={`rounded-sm border px-4 py-3 mb-6 ${
                  selectedDoc.processingStatus === 'error'
                    ? 'border-[var(--c3-style-basic-border-danger)] bg-[var(--c3-style-basic-bg-danger-subtle)]'
                    : 'border-[var(--c3-style-basic-border-accent)] bg-[var(--c3-style-basic-bg-accent-subtle)]'
                }`}>
                  <p className="text-sm text-foreground">
                    {selectedDoc.processingStatus === 'error'
                      ? selectedDoc.processingError
                      : `Processing: ${selectedDoc.processingStatus}…`}
                  </p>
                </div>
              )}

              {selectedDoc.processingStatus === 'complete' && (
                <>
                  {/* Severity counts */}
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <SeverityCountCard severity="likely_unenforceable" count={redCount} label="Likely unenforceable" active={selectedLabel === 'likely_unenforceable'} onClick={() => setSelectedLabel(selectedLabel === 'likely_unenforceable' ? 'all' : 'likely_unenforceable')} />
                    <SeverityCountCard severity="advisory" count={yellowCount} label="Advisory" active={selectedLabel === 'advisory'} onClick={() => setSelectedLabel(selectedLabel === 'advisory' ? 'all' : 'advisory')} />
                    <SeverityCountCard severity="missing_required" count={missingCount} label="Missing disclosures" active={selectedLabel === 'missing_required'} onClick={() => setSelectedLabel(selectedLabel === 'missing_required' ? 'all' : 'missing_required')} />
                  </div>

                  {/* Tabs */}
                  <div className="flex gap-2 mb-4 border-b border-border">
                    {(['findings', 'document'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setMainTab(tab)}
                        className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
                          mainTab === tab ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {tab === 'findings' ? 'Findings' : 'Document'}
                      </button>
                    ))}
                  </div>

                  {docLoading ? (
                    <div className="text-center py-8 text-muted-foreground">Loading…</div>
                  ) : mainTab === 'findings' ? (
                    <div className="space-y-2">
                      {filteredFindings.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No findings in this category.</p>
                      ) : (
                        filteredFindings.map((f) => (
                          <FindingCard key={f.id} finding={f} rules={rules} onClick={() => handleFindingClick(f)} />
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {clauses.map((c) => {
                        const finding = findings.find((f) => f.leaseClause?.id === c.id);
                        return (
                          <div
                            key={c.id}
                            ref={(el) => { clauseRefs.current[c.id] = el; }}
                            className={`rounded-sm border p-3 transition-colors ${
                              highlightClauseId === c.id
                                ? 'border-[var(--c3-style-basic-border-accent)] bg-[var(--c3-style-basic-bg-accent-subtle)]'
                                : 'border-border bg-card'
                            }`}
                          >
                            <div className="flex items-center gap-2 mb-1">
                              {finding && <FindingIcon label={finding.label} />}
                              <span className="text-xs font-mono text-muted-foreground">{c.sectionId || `Clause ${c.clauseOrdinal}`}</span>
                            </div>
                            <p className="text-sm text-foreground whitespace-pre-wrap">{c.clauseText}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {!selectedDoc && documents.length === 0 && (
            <div className="rounded-sm border border-border bg-muted px-4 py-3">
              <p className="text-sm text-muted-foreground">
                No lease uploaded yet. Choose a file above to get started, or browse the{' '}
                {rulesLoading ? '…' : rules.length} Michigan lease rules the AI checks every clause against.
              </p>
            </div>
          )}

          {/* Legal notice */}
          <div className="mt-6 rounded-sm border border-border bg-muted px-4 py-3">
            <p className="text-xs text-muted-foreground">
              <strong>Disclaimer:</strong> This is a triage tool, not legal advice. For{' '}
              <CircleAlert className="size-3 inline text-[var(--c3-style-basic-fg-danger)] -translate-y-px" />
              {' '}items, contact{' '}
              <a
                href="https://studentlegalservices.umich.edu/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-flex items-center gap-0.5"
              >
                U-M Student Legal Services
                <ExternalLink className="size-3" />
              </a>
              .
            </p>
          </div>
        </div>

        {/* Chat panel */}
        {selectedDoc?.processingStatus === 'complete' && (
          <div className="w-80 shrink-0 border-l border-border bg-card flex flex-col">
            <div className="px-4 py-3 border-b border-border flex items-center gap-2">
              <MessageSquare className="size-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Lease Chat</h3>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {chatMessages.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Ask about this lease, e.g. &quot;Can I sublet in summer?&quot; or &quot;What if my roommate moves out?&quot;
                </p>
              )}
              {chatMessages.map((m, i) => (
                <div key={i} className={`text-sm ${m.role === 'user' ? 'text-right' : ''}`}>
                  <div className={`inline-block rounded-sm px-3 py-2 max-w-[90%] text-left ${
                    m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
                  }`}>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    {m.citations && m.citations.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {m.citations.map((c, j) => (
                          <span key={j} className="text-xs bg-background border border-border rounded-xs px-1 py-0.5">
                            {c.ref}
                          </span>
                        ))}
                      </div>
                    )}
                    {m.escalate && (
                      <a
                        href="https://studentlegalservices.umich.edu/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        U-M Student Legal Services <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
              {chatSending && (
                <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Loader2 className="size-3 animate-spin" /> Thinking…
                </div>
              )}
            </div>
            <div className="p-3 border-t border-border">
              <div className="flex items-center gap-2">
                <label htmlFor="chat-input" className="sr-only">Ask about your lease</label>
                <input
                  id="chat-input"
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSendChat(); }}
                  placeholder="Ask about your lease…"
                  disabled={chatSending}
                  maxLength={MAX_QUESTION_CHARS}
                  className="flex-1 rounded-xs border border-input bg-background text-foreground text-sm px-2 py-1.5"
                />
                <button
                  type="button"
                  onClick={handleSendChat}
                  disabled={chatSending || !chatInput.trim()}
                  className="p-1.5 rounded-xs bg-primary text-primary-foreground disabled:opacity-50"
                  aria-label="Send question"
                >
                  <Send className="size-4" />
                </button>
              </div>
              {chatInput.length > MAX_QUESTION_CHARS * 0.7 && (
                <p className="mt-1 text-xs text-muted-foreground">{chatInput.length}/{MAX_QUESTION_CHARS} characters</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] ?? '';
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function SeverityCountCard({ severity, count, label, active, onClick }: {
  severity: 'likely_unenforceable' | 'advisory' | 'missing_required'; count: number; label: string; active: boolean; onClick: () => void;
}) {
  const cfg: Record<typeof severity, { bg: string; fg: string }> = {
    likely_unenforceable: { bg: 'bg-[var(--c3-style-basic-bg-danger-subtle)]', fg: 'text-[var(--c3-style-basic-fg-danger)]' },
    advisory: { bg: 'bg-[var(--c3-style-basic-bg-warning-subtle)]', fg: 'text-[var(--c3-style-basic-fg-warning)]' },
    missing_required: { bg: 'bg-muted', fg: 'text-muted-foreground' },
  };
  const { bg, fg } = cfg[severity];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-sm border p-3 text-left transition-colors ${
        active ? 'border-[var(--c3-style-basic-border-accent)] bg-[var(--c3-style-basic-bg-accent-subtle)]' : 'border-border bg-card hover:bg-[var(--c3-style-basic-bg-hover)]'
      }`}
    >
      <div className={`size-8 rounded-sm ${bg} ${fg} flex items-center justify-center mb-2`}>
        <FindingIcon label={severity} />
      </div>
      <div className="text-xl font-bold text-foreground">{count}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </button>
  );
}

function FindingIcon({ label }: { label: string }) {
  if (label === 'likely_unenforceable') return <CircleAlert className="size-4 text-[var(--c3-style-basic-fg-danger)]" />;
  if (label === 'advisory') return <AlertTriangle className="size-4 text-[var(--c3-style-basic-fg-warning)]" />;
  if (label === 'missing_required') return <FileWarning className="size-4 text-muted-foreground" />;
  return <CheckCircle className="size-4 text-[var(--c3-style-basic-fg-success)]" />;
}

function FindingCard({ finding, rules, onClick }: { finding: LeaseFinding; rules: LeaseRule[]; onClick: () => void }) {
  const ruleIds: string[] = finding.ruleIdsJson ? JSON.parse(finding.ruleIdsJson) : [];
  const questions: string[] = finding.suggestedQuestionsJson ? JSON.parse(finding.suggestedQuestionsJson) : [];
  const citedRules = rules.filter((r) => ruleIds.includes(r.ruleId));

  const cfg = {
    likely_unenforceable: { bg: 'bg-[var(--c3-style-basic-bg-danger-subtle)]', border: 'border-[var(--c3-style-basic-border-danger)]' },
    advisory: { bg: 'bg-[var(--c3-style-basic-bg-warning-subtle)]', border: 'border-[var(--c3-style-basic-border-warning)]' },
    missing_required: { bg: 'bg-muted', border: 'border-border' },
    standard: { bg: 'bg-card', border: 'border-border' },
  }[finding.label] ?? { bg: 'bg-card', border: 'border-border' };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`block w-full text-left rounded-sm border ${cfg.border} ${cfg.bg} p-3 hover:opacity-90 transition-opacity`}
    >
      <div className="flex items-center gap-2 mb-1">
        <FindingIcon label={finding.label} />
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          {finding.confidence != null && finding.confidence < 0.5 && (
            <HelpCircle className="size-3" aria-label="Low confidence" />
          )}
          {finding.label.replace(/_/g, ' ')}
        </span>
      </div>
      {finding.explanationPlainEnglish && (
        <p className="text-sm text-foreground mb-2">{finding.explanationPlainEnglish}</p>
      )}
      {citedRules.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {citedRules.map((r) => (
            <span key={r.ruleId} className="text-xs bg-background border border-border rounded-xs px-1.5 py-0.5">
              {r.ruleId} ({r.citation})
            </span>
          ))}
        </div>
      )}
      {questions.length > 0 && (
        <div className="text-xs text-muted-foreground">
          <Info className="size-3 inline mr-1" />
          {questions[0]}
        </div>
      )}
    </button>
  );
}
