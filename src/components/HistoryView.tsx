import { useMemo, useState } from 'react';
import { ArrowUpRight, History as HistoryIcon, Search, Trash2 } from 'lucide-react';
import { CATEGORY_METADATA } from '../engine/rules';
import { ScanResult, SeverityLevel } from '../engine/types';
import { HighlightedPrompt } from './HighlightedPrompt';
import { SeverityTag } from './SeverityBadge';

interface HistoryViewProps {
  history: ScanResult[];
  onReopenInScanner: (result: ScanResult) => void;
  onDeleteEntry: (id: string) => void;
  onClearHistory: () => void;
  onNavigateScanner: () => void;
}

type SeverityFilter = 'All' | SeverityLevel;

function formatTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function HistoryView({
  history,
  onReopenInScanner,
  onDeleteEntry,
  onClearHistory,
  onNavigateScanner,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (severityFilter !== 'All' && item.severity !== severityFilter) {
        return false;
      }
      if (!q) return true;
      const inPrompt = item.prompt.toLowerCase().includes(q);
      const inSummary = item.summary.toLowerCase().includes(q);
      const inCategories = item.detectedCategories.some((c) =>
        CATEGORY_METADATA[c].label.toLowerCase().includes(q)
      );
      const inRules = item.findings.some((f) => f.ruleName.toLowerCase().includes(q));
      return inPrompt || inSummary || inCategories || inRules;
    });
  }, [history, searchQuery, severityFilter]);

  const activeEntry = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.find((item) => item.id === selectedId) ?? filtered[0];
  }, [filtered, selectedId]);

  if (history.length === 0) {
    return (
      <div className="space-y-6">
        <div className="border-b border-slate-800/80 pb-5">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">
            Scan History
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Completed scans are persisted locally in your browser via localStorage.
          </p>
        </div>

        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-12 text-center">
          <div className="mx-auto h-12 w-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
            <HistoryIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-medium text-slate-100">No Scan History Yet</h3>
          <p className="mt-1.5 text-sm text-slate-400 max-w-md mx-auto">
            Run a prompt through the Prompt Scanner to save results here for searching, auditing, and reopening later.
          </p>
          <button
            type="button"
            onClick={onNavigateScanner}
            className="mt-5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors"
          >
            Go to Prompt Scanner
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">
            Scan History
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Search, inspect, and reopen previous prompt scans stored locally in your browser.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-800/80 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/30 text-slate-300 border border-slate-700/80 transition-colors whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Delete all {history.length} scans?</span>
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  setConfirmClear(false);
                }}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-rose-600 hover:bg-rose-500 text-white transition-colors whitespace-nowrap"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Search and Severity Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search prompt text, categories, or rule names..."
            className="w-full rounded-lg bg-[#0B1120] border border-slate-800 pl-9 pr-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B1120] border border-slate-800/90 overflow-x-auto">
          {(['All', 'Critical', 'High', 'Medium', 'Low'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                severityFilter === sev
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Split */}
      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-10 text-center text-sm text-slate-400">
          No saved scans match your search or severity filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* History List */}
          <div className="lg:col-span-5 rounded-xl bg-[#0B1120] border border-slate-800/90 overflow-hidden divide-y divide-slate-800/80">
            {filtered.map((item) => {
              const isSelected = activeEntry?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                    isSelected ? 'bg-blue-500/10' : 'hover:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <SeverityTag severity={item.severity} compact />
                    <span className="font-mono tabular-nums text-xs text-slate-300">
                      Score: <strong className="text-slate-50">{item.riskScore}</strong>
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-xs text-slate-200 line-clamp-2 break-words">
                    {item.prompt}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>{formatTimestamp(item.timestamp)}</span>
                    <span className="font-mono tabular-nums">
                      {item.findings.length} rules ·{' '}
                      {item.scoreBreakdown?.totalOccurrences ??
                        item.findings.reduce((sum, f) => sum + f.occurrences, 0)}{' '}
                      occ · {item.detectedCategories.length} cat
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Scan Inspector */}
          {activeEntry && (
            <div className="lg:col-span-7 rounded-xl bg-[#0B1120] border border-slate-800/90 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800/80 bg-[#0D1526] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <SeverityTag severity={activeEntry.severity} />
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-100">
                    {activeEntry.riskScore} / 100
                  </span>
                  <span className="text-xs text-slate-500">
                    {formatTimestamp(activeEntry.timestamp)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(activeEntry.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                    aria-label="Delete scan entry"
                    title="Delete scan entry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReopenInScanner(activeEntry)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap"
                  >
                    <span>Reopen in Scanner</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-5">
                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">
                    Highlighted Prompt
                  </div>
                  <div className="rounded-lg bg-[#070B14] border border-slate-800/90 p-4">
                    <HighlightedPrompt
                      prompt={activeEntry.prompt}
                      highlights={activeEntry.highlights}
                      selectedRuleId={null}
                      onSelectRule={() => onReopenInScanner(activeEntry)}
                    />
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-slate-400 mb-1.5">Summary</div>
                  <p className="text-sm text-slate-200 leading-relaxed">{activeEntry.summary}</p>
                </div>

                {activeEntry.findings.length > 0 && (
                  <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
                    <div className="text-xs font-medium text-slate-400">
                      Matched Rules ({activeEntry.findings.length}) ·{' '}
                      {activeEntry.scoreBreakdown?.totalOccurrences ??
                        activeEntry.findings.reduce((sum, f) => sum + f.occurrences, 0)}{' '}
                      occurrences · {activeEntry.detectedCategories.length} categories
                    </div>
                    {activeEntry.findings.map((f) => (
                      <div
                        key={f.ruleId}
                        className="flex items-start justify-between gap-4 text-xs py-2 border-b border-slate-800/60 last:border-b-0"
                      >
                        <div>
                          <div className="font-medium text-slate-200">
                            <span className="font-mono text-blue-300 mr-2">{f.ruleId}</span>
                            {f.ruleName}
                          </div>
                          <div className="text-slate-400 mt-0.5">
                            {f.categoryLabel} ·{' '}
                            <span className="font-mono tabular-nums">
                              {f.occurrences} occurrence{f.occurrences === 1 ? '' : 's'}
                            </span>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-amber-300 shrink-0">
                          +{f.scoreContribution} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
