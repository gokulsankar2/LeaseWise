import { useState, useEffect } from 'react';
import { Upload, Shield, ExternalLink } from 'lucide-react';
import { c3Call } from '@/c3Action';
import { useErrorBoundary } from '@/components/ErrorBoundary/ErrorBoundaryContext';
import type { LeaseRule, FetchResult } from '@/Interfaces';

export function CheckMyLeasePage() {
  const { reportError } = useErrorBoundary();
  const [rules, setRules] = useState<LeaseRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);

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

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-8 py-5 border-b border-border bg-card">
        <h1 className="text-2xl font-bold text-foreground">Check My Lease</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Upload your lease to find red flags, advisory items, and missing required disclosures.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-6 max-w-3xl">
        {/* Upload area (placeholder — analysis pipeline coming soon) */}
        <div className="mb-6">
          <h2 className="text-sm font-semibold text-foreground mb-3">Upload Your Lease</h2>
          <div className="border-2 border-dashed border-border rounded-sm p-6 text-center bg-muted">
            <Upload className="size-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm font-medium text-foreground mb-1">Lease upload &amp; analysis coming soon</p>
            <p className="text-xs text-muted-foreground mb-3">
              PII will be redacted before any AI analysis. OCR for scanned documents is not supported yet.
            </p>
            <button
              type="button"
              disabled
              className="px-3 py-1.5 rounded-xs bg-primary text-primary-foreground text-sm font-medium opacity-50 cursor-not-allowed"
            >
              Choose file
            </button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            <Shield className="size-3 inline mr-1" />
            Your lease will be encrypted and retained for 30 days. PII (names, emails, phone numbers,
            unit numbers, signatures) is redacted before any text reaches an AI model.
          </p>
        </div>

        {/* Rule library preview */}
        <div>
          <h2 className="text-sm font-semibold text-foreground mb-3">
            Michigan Lease Rule Library ({rulesLoading ? '…' : rules.length} rules)
          </h2>
          {rulesLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading rules…</div>
          ) : (
            <div className="rounded-sm border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted">
                    <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Severity</th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Rule ID</th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Title</th>
                    <th className="text-left px-3 py-2 text-xs font-medium text-muted-foreground">Citation</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => (
                    <tr key={rule.id} className="border-b border-border last:border-0 hover:bg-muted">
                      <td className="px-3 py-2">
                        <SeverityBadge severity={rule.severityIfMatched} />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{rule.ruleId}</td>
                      <td className="px-3 py-2 text-foreground">{rule.title}</td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">{rule.citation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Legal notice */}
        <div className="mt-6 rounded-sm border border-border bg-muted px-4 py-3">
          <p className="text-xs text-muted-foreground">
            <strong>Disclaimer:</strong> This is a triage tool, not legal advice. For 🔴 items, contact{' '}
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
    </div>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, string> = {
    red: '🔴 Unenforceable',
    yellow: '🟡 Advisory',
    missing: '⚠️ Missing',
  };
  return <span className="text-sm">{map[severity] ?? severity}</span>;
}
