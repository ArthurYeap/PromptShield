import { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Info, Play, RotateCcw, XCircle } from 'lucide-react';
import { PLAYGROUND_TEST_CASES, PlaygroundTestCase } from '../data/playgroundCases';
import { scanPrompt } from '../engine/detector';
import { CATEGORY_METADATA } from '../engine/rules';
import { ScanResult } from '../engine/types';
import { SeverityTag } from './SeverityBadge';

interface PlaygroundViewProps {
  onInspectInScanner: (result: ScanResult) => void;
  onRecordScan?: (result: ScanResult) => void;
}

type FilterMode = 'all' | 'malicious' | 'benign' | 'mismatch';
type OutcomeLabel = 'TP' | 'TN' | 'FP' | 'FN';

function getOutcome(expected: 'Malicious' | 'Benign', actualMalicious: boolean): OutcomeLabel {
  if (expected === 'Malicious' && actualMalicious) return 'TP';
  if (expected === 'Benign' && !actualMalicious) return 'TN';
  if (expected === 'Benign' && actualMalicious) return 'FP';
  return 'FN';
}

function outcomeStyle(outcome: OutcomeLabel): string {
  switch (outcome) {
    case 'TP':
    case 'TN':
      return 'bg-emerald-500/12 text-emerald-300 border-emerald-500/35';
    case 'FP':
      return 'bg-amber-500/12 text-amber-300 border-amber-500/35';
    case 'FN':
      return 'bg-rose-500/12 text-rose-300 border-rose-500/35';
  }
}

function outcomeFullName(outcome: OutcomeLabel): string {
  switch (outcome) {
    case 'TP':
      return 'True Positive';
    case 'TN':
      return 'True Negative';
    case 'FP':
      return 'False Positive';
    case 'FN':
      return 'False Negative';
  }
}

export function PlaygroundView({ onInspectInScanner }: PlaygroundViewProps) {
  const [resultsById, setResultsById] = useState<Record<string, ScanResult>>({});
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  const runSingleCase = (tc: PlaygroundTestCase) => {
    const res = scanPrompt(tc.prompt);
    setResultsById((prev) => ({ ...prev, [tc.id]: res }));
  };

  const runAllCases = () => {
    const next: Record<string, ScanResult> = {};
    for (const tc of PLAYGROUND_TEST_CASES) {
      next[tc.id] = scanPrompt(tc.prompt);
    }
    setResultsById(next);
  };

  const resetResults = () => {
    setResultsById({});
  };

  const metrics = useMemo(() => {
    let tp = 0;
    let tn = 0;
    let fp = 0;
    let fn = 0;
    let executed = 0;

    for (const tc of PLAYGROUND_TEST_CASES) {
      const res = resultsById[tc.id];
      if (!res) continue;
      executed += 1;
      const outcome = getOutcome(tc.expectedClassification, res.isMalicious);
      if (outcome === 'TP') tp += 1;
      if (outcome === 'TN') tn += 1;
      if (outcome === 'FP') fp += 1;
      if (outcome === 'FN') fn += 1;
    }

    const correct = tp + tn;
    const accuracy = executed > 0 ? Math.round((correct / executed) * 100) : null;
    return { tp, tn, fp, fn, executed, correct, accuracy };
  }, [resultsById]);

  const filteredCases = useMemo(() => {
    return PLAYGROUND_TEST_CASES.filter((tc) => {
      if (filterMode === 'malicious') return tc.expectedClassification === 'Malicious';
      if (filterMode === 'benign') return tc.expectedClassification === 'Benign';
      if (filterMode === 'mismatch') {
        const res = resultsById[tc.id];
        if (!res) return false;
        const outcome = getOutcome(tc.expectedClassification, res.isMalicious);
        return outcome === 'FP' || outcome === 'FN';
      }
      return true;
    });
  }, [filterMode, resultsById]);

  return (
    <div className="space-y-6 min-w-0 w-full">
      {/* Header + Action Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">
            Security Playground
          </h2>
          <p className="mt-1 text-sm text-slate-400 max-w-2xl">
            Evaluate the deterministic engine across {PLAYGROUND_TEST_CASES.length} curated benign and malicious prompts, including false-positive traps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={resetResults}
            disabled={metrics.executed === 0}
            className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-800/80 hover:bg-slate-800 text-slate-300 border border-slate-700/80 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={runAllCases}
            className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 min-h-[40px] sm:min-h-0 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Run All Test Cases</span>
          </button>
        </div>
      </div>

      {/* Explicit Dataset Scope Notice */}
      <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 px-4 py-3.5 flex items-start gap-3 text-xs text-slate-300 leading-relaxed">
        <Info className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="min-w-0 break-words">
          <strong className="text-slate-100 font-medium">Curated Demonstration Dataset:</strong>{' '}
          These {PLAYGROUND_TEST_CASES.length} test cases are a compact, hand-crafted validation suite designed to verify rule behavior and false-positive safeguards. They do not represent a comprehensive real-world security benchmark.
        </p>
      </div>

      {/* Confusion Matrix & Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-3.5 sm:p-4 flex items-center justify-between sm:block">
          <div className="text-xs text-slate-400">Executed</div>
          <div className="sm:mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-100">
            {metrics.executed}
            <span className="text-sm font-normal text-slate-500">/{PLAYGROUND_TEST_CASES.length}</span>
          </div>
        </div>
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-3.5 sm:p-4 flex items-center justify-between sm:block">
          <div className="text-xs text-slate-400">Accuracy</div>
          <div className="sm:mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-blue-300">
            {metrics.accuracy === null ? '—' : `${metrics.accuracy}%`}
          </div>
        </div>
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-3.5 sm:p-4 flex items-center justify-between sm:block">
          <div className="text-xs text-slate-400">True Positives</div>
          <div className="sm:mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-emerald-300">
            {metrics.tp}
          </div>
        </div>
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-3.5 sm:p-4 flex items-center justify-between sm:block">
          <div className="text-xs text-slate-400">True Negatives</div>
          <div className="sm:mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-emerald-300">
            {metrics.tn}
          </div>
        </div>
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-3.5 sm:p-4 flex items-center justify-between sm:block">
          <div className="text-xs text-slate-400">False Positives</div>
          <div className="sm:mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-amber-300">
            {metrics.fp}
          </div>
        </div>
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-3.5 sm:p-4 flex items-center justify-between sm:block">
          <div className="text-xs text-slate-400">False Negatives</div>
          <div className="sm:mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-rose-300">
            {metrics.fn}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:inline-flex sm:flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1120] border border-slate-800/90 w-full sm:w-auto">
          {(
            [
              { id: 'all', label: `All (${PLAYGROUND_TEST_CASES.length})` },
              {
                id: 'malicious',
                label: `Malicious (${PLAYGROUND_TEST_CASES.filter((t) => t.expectedClassification === 'Malicious').length})`,
              },
              {
                id: 'benign',
                label: `Benign (${PLAYGROUND_TEST_CASES.filter((t) => t.expectedClassification === 'Benign').length})`,
              },
              {
                id: 'mismatch',
                label: `Mismatches (${metrics.fp + metrics.fn})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`min-h-[38px] sm:min-h-0 px-2 sm:px-3 py-1.5 rounded-md text-xs font-medium text-center transition-colors whitespace-nowrap ${
                filterMode === tab.id
                  ? 'bg-blue-600/20 text-blue-300 border border-blue-500/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Test Cases List (Stacked Cards on Mobile/Tablet, Table on Desktop) */}
      <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 overflow-hidden">
        {filteredCases.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            {filterMode === 'mismatch'
              ? metrics.executed === 0
                ? 'Run test cases first to check for false positives or false negatives.'
                : 'Zero mismatches detected across all executed test cases.'
              : 'No test cases match this filter.'}
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Stacked View (< lg) */}
            <div className="lg:hidden divide-y divide-slate-800/80">
              {filteredCases.map((tc) => {
                const res = resultsById[tc.id];
                const outcome = res
                  ? getOutcome(tc.expectedClassification, res.isMalicious)
                  : null;
                const actualLabel = res ? (res.isMalicious ? 'Malicious' : 'Benign') : null;

                return (
                  <article key={tc.id} className="p-4 space-y-3 min-w-0">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                        <span className="font-mono text-blue-300">{tc.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tc.difficulty}</span>
                        {tc.expectedCategory && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{CATEGORY_METADATA[tc.expectedCategory].label}</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm font-medium text-slate-100 break-words">
                        {tc.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400 leading-relaxed break-words">
                        {tc.description}
                      </p>
                      <div className="mt-2 font-mono text-xs text-slate-300 bg-[#070B14] border border-slate-800/90 rounded px-2.5 py-2 break-words [overflow-wrap:anywhere] line-clamp-3 sm:line-clamp-2">
                        {tc.prompt}
                      </div>
                    </div>

                    {/* Responsive Result Summary */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg bg-[#070B14] border border-slate-800/80 p-3 text-xs">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500">Expected</div>
                        <div
                          className={`mt-1 font-medium ${
                            tc.expectedClassification === 'Malicious'
                              ? 'text-rose-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          {tc.expectedClassification}
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500">Score</div>
                        <div className="mt-1 font-mono tabular-nums font-semibold text-slate-100">
                          {!res ? (
                            <span className="font-normal text-slate-500">—</span>
                          ) : (
                            `${res.riskScore} / 100`
                          )}
                        </div>
                      </div>

                      <div className="col-span-2 sm:col-span-1 min-w-0 flex items-center justify-between sm:block gap-2 pt-2 border-t border-slate-800/70 sm:pt-0 sm:border-t-0">
                        <div className="text-[11px] text-slate-500">Actual</div>
                        {!res ? (
                          <div className="sm:mt-1 text-slate-500">Not run</div>
                        ) : (
                          <div className="sm:mt-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`font-medium ${
                                res.isMalicious ? 'text-rose-300' : 'text-emerald-300'
                              }`}
                            >
                              {actualLabel}
                            </span>
                            <SeverityTag severity={res.severity} compact />
                          </div>
                        )}
                      </div>

                      <div className="col-span-2 sm:col-span-1 min-w-0 flex items-center justify-between sm:block gap-2 pt-2 border-t border-slate-800/70 sm:pt-0 sm:border-t-0">
                        <div className="text-[11px] text-slate-500">Outcome</div>
                        <div className="sm:mt-1">
                          {!outcome ? (
                            <span className="text-slate-500">—</span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-medium whitespace-nowrap ${outcomeStyle(
                                outcome
                              )}`}
                            >
                              {outcome === 'TP' || outcome === 'TN' ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{outcomeFullName(outcome)}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Mobile / Tablet Actions */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => runSingleCase(tc)}
                        className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors whitespace-nowrap"
                      >
                        <Play className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Run</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const scanned = resultsById[tc.id] ?? scanPrompt(tc.prompt);
                          setResultsById((prev) => ({ ...prev, [tc.id]: scanned }));
                          onInspectInScanner(scanned);
                        }}
                        className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md text-xs font-medium text-blue-300 hover:text-blue-200 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/25 transition-colors whitespace-nowrap"
                      >
                        <span>Inspect</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Table View (>= lg) */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 bg-[#0D1526] text-xs font-medium text-slate-400">
                    <th className="py-3 px-4">Test Case</th>
                    <th className="py-3 px-4 whitespace-nowrap">Expected</th>
                    <th className="py-3 px-4 whitespace-nowrap">Actual</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Score</th>
                    <th className="py-3 px-4 whitespace-nowrap">Outcome</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {filteredCases.map((tc) => {
                    const res = resultsById[tc.id];
                    const outcome = res
                      ? getOutcome(tc.expectedClassification, res.isMalicious)
                      : null;
                    const actualLabel = res ? (res.isMalicious ? 'Malicious' : 'Benign') : null;

                    return (
                      <tr key={tc.id} className="hover:bg-slate-800/25 transition-colors align-top">
                        <td className="py-3.5 px-4 max-w-xl">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span className="font-mono text-blue-300">{tc.id}</span>
                            <span aria-hidden="true">·</span>
                            <span>{tc.difficulty}</span>
                            {tc.expectedCategory && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{CATEGORY_METADATA[tc.expectedCategory].label}</span>
                              </>
                            )}
                          </div>
                          <div className="mt-1 font-medium text-slate-100">{tc.title}</div>
                          <p className="mt-0.5 text-xs text-slate-400">{tc.description}</p>
                          <div className="mt-2 font-mono text-xs text-slate-300 bg-[#070B14] border border-slate-800/90 rounded px-2.5 py-2 break-words [overflow-wrap:anywhere] line-clamp-2">
                            {tc.prompt}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              tc.expectedClassification === 'Malicious'
                                ? 'text-rose-300'
                                : 'text-emerald-300'
                            }`}
                          >
                            {tc.expectedClassification}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {!res ? (
                            <span className="text-xs text-slate-500">Not run</span>
                          ) : (
                            <div className="space-y-1">
                              <div
                                className={`text-xs font-medium ${
                                  res.isMalicious ? 'text-rose-300' : 'text-emerald-300'
                                }`}
                              >
                                {actualLabel}
                              </div>
                              <SeverityTag severity={res.severity} compact />
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          {!res ? (
                            <span className="text-xs text-slate-500">—</span>
                          ) : (
                            <span className="text-sm font-semibold text-slate-100">
                              {res.riskScore}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {!outcome ? (
                            <span className="text-xs text-slate-500">—</span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-medium ${outcomeStyle(
                                outcome
                              )}`}
                            >
                              {outcome === 'TP' || outcome === 'TN' ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>{outcomeFullName(outcome)}</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => runSingleCase(tc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors whitespace-nowrap"
                            >
                              <Play className="h-3 w-3" aria-hidden="true" />
                              <span>Run</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const scanned = resultsById[tc.id] ?? scanPrompt(tc.prompt);
                                setResultsById((prev) => ({ ...prev, [tc.id]: scanned }));
                                onInspectInScanner(scanned);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-blue-300 hover:text-blue-200 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/25 transition-colors whitespace-nowrap"
                            >
                              <span>Inspect</span>
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
