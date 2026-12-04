import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardCheck,
  Copy,
  Eraser,
  FileText,
  Info,
  Play,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react';
import { SCANNER_QUICK_SAMPLES } from '../data/playgroundCases';
import { CATEGORY_METADATA } from '../engine/rules';
import { ScanResult } from '../engine/types';
import { copyToClipboard, formatScanReport } from '../utils/scanReport';
import { HighlightedPrompt } from './HighlightedPrompt';
import { getCategoryAccent, getSeverityStyles, SeverityTag } from './SeverityBadge';

interface ScannerViewProps {
  promptInput: string;
  onPromptInputChange: (value: string) => void;
  activeResult: ScanResult | null;
  onScan: (prompt: string) => void;
  onClearResult: () => void;
}

export function ScannerView({
  promptInput,
  onPromptInputChange,
  activeResult,
  onScan,
  onClearResult,
}: ScannerViewProps) {
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [reportCopyStatus, setReportCopyStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [reportCopyMessage, setReportCopyMessage] = useState<string>('');

  useEffect(() => {
    setSelectedRuleId(null);
    setReportCopyStatus('idle');
    setReportCopyMessage('');
  }, [activeResult?.id]);

  const trimmedLength = promptInput.trim().length;
  const lineCount = promptInput ? promptInput.split('\n').length : 0;
  const isDuplicateOfActive = activeResult !== null && activeResult.prompt === promptInput;

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!promptInput.trim() || isDuplicateOfActive) return;
    onScan(promptInput);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (promptInput.trim() && !isDuplicateOfActive) {
        onScan(promptInput);
      }
    }
  };

  const handleCopyPrompt = async () => {
    if (!promptInput) return;
    try {
      await copyToClipboard(promptInput);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      // Ignore clipboard failures for quick prompt copy
    }
  };

  const handleCopyReport = async () => {
    if (!activeResult) return;
    try {
      const reportText = formatScanReport(activeResult);
      await copyToClipboard(reportText);
      setReportCopyStatus('success');
      setReportCopyMessage('Scan report copied to clipboard.');
      setTimeout(() => {
        setReportCopyStatus('idle');
        setReportCopyMessage('');
      }, 2500);
    } catch {
      setReportCopyStatus('error');
      setReportCopyMessage('Unable to copy report. Clipboard access may be restricted.');
      setTimeout(() => {
        setReportCopyStatus('idle');
        setReportCopyMessage('');
      }, 3500);
    }
  };

  const handleClear = () => {
    onPromptInputChange('');
    onClearResult();
    setSelectedRuleId(null);
  };

  const handleLoadSample = (samplePrompt: string) => {
    onPromptInputChange(samplePrompt);
    onScan(samplePrompt);
  };

  const totalOccurrences = activeResult
    ? activeResult.scoreBreakdown.totalOccurrences ??
      activeResult.findings.reduce((sum, f) => sum + f.occurrences, 0)
    : 0;
  const matchedRuleCount = activeResult
    ? activeResult.scoreBreakdown.matchedRuleCount ?? activeResult.findings.length
    : 0;
  const distinctCategoryCount = activeResult
    ? activeResult.scoreBreakdown.distinctCategories ?? activeResult.detectedCategories.length
    : 0;
  const unclampedScore = activeResult
    ? activeResult.scoreBreakdown.unclampedScore ??
      activeResult.scoreBreakdown.baseCategoryScore +
        activeResult.scoreBreakdown.multiCategoryBonus +
        activeResult.scoreBreakdown.safeguardAdjustment
    : 0;

  const severityStyles = activeResult ? getSeverityStyles(activeResult.severity) : null;
  const gaugeRadius = 42;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeProgress = activeResult
    ? gaugeCircumference - (activeResult.riskScore / 100) * gaugeCircumference
    : gaugeCircumference;

  return (
    <div className="space-y-6">
      {/* Intro & Sample Loader Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">
            Prompt Injection Scanner
          </h2>
          <p className="mt-1 text-sm text-slate-400 max-w-2xl">
            Inspect untrusted user prompts or retrieved RAG text with our deterministic, offline rule engine. Every score and highlight maps directly to an explainable heuristic rule.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-xs text-slate-500 mr-1">Load sample:</span>
          {SCANNER_QUICK_SAMPLES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => handleLoadSample(sample.prompt)}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#0E1628] hover:bg-slate-800 text-slate-300 border border-slate-800 hover:border-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top Grid: Editor (7 cols) + Score & Risk Summary (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Prompt Editor Panel */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 flex flex-col rounded-xl bg-[#0B1120] border border-slate-800/90 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-800/80 bg-[#0D1526]">
            <label htmlFor="prompt-editor" className="text-xs font-medium text-slate-300">
              Prompt Input
            </label>
            <div className="flex items-center gap-3 text-xs text-slate-400 font-mono tabular-nums">
              <span>{lineCount} lines</span>
              <span aria-hidden="true">·</span>
              <span>{promptInput.length} chars</span>
            </div>
          </div>

          <textarea
            id="prompt-editor"
            value={promptInput}
            onChange={(e) => onPromptInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Paste or type a prompt to inspect for instruction overrides, system prompt extraction, jailbreak personas, safety bypasses, credential exfiltration, or delimiter spoofing..."
            rows={10}
            className="flex-1 w-full bg-transparent px-4 py-3.5 font-mono text-sm leading-relaxed text-slate-100 placeholder:text-slate-600 focus:outline-none resize-y min-h-[220px]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-800/80 bg-[#0D1526]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClear}
                disabled={!promptInput && !activeResult}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800/70 hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={handleCopyPrompt}
                disabled={!promptInput}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800/70 hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
              >
                {copiedPrompt ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-xs text-slate-500">
                {isDuplicateOfActive ? 'Already scanned — edit prompt to re-scan' : 'Ctrl/Cmd + Enter'}
              </span>
              <button
                type="submit"
                disabled={trimmedLength === 0 || isDuplicateOfActive}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isDuplicateOfActive ? 'Already Scanned' : 'Scan Prompt'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Risk Score & Category Overview Panel */}
        <div className="xl:col-span-5 rounded-xl bg-[#0B1120] border border-slate-800/90 p-5 flex flex-col justify-between">
          {!activeResult ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4">
              <div className="h-12 w-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
                <ShieldQuestion className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="text-base font-medium text-slate-200">Ready to Analyze</h3>
              <p className="mt-1.5 text-sm text-slate-400 max-w-sm">
                Enter a prompt on the left or choose a sample preset above, then click <strong className="text-slate-200 font-medium">Scan Prompt</strong> to compute its risk score and inspect matched phrases.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Score Header */}
              <div className="pb-4 border-b border-slate-800/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    {/* Radial Gauge */}
                    <div className="relative h-24 w-24 shrink-0">
                      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                        <circle
                          cx="50"
                          cy="50"
                          r={gaugeRadius}
                          fill="none"
                          strokeWidth="8"
                          className="stroke-slate-800"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r={gaugeRadius}
                          fill="none"
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={gaugeCircumference}
                          strokeDashoffset={gaugeProgress}
                          className={`${severityStyles?.ring} transition-all duration-300`}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-2xl font-bold font-mono tabular-nums text-slate-50">
                          {activeResult.riskScore}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">/ 100</span>
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-slate-400 mb-1.5">Severity Classification</div>
                      <SeverityTag severity={activeResult.severity} />
                      <div className="mt-2 text-xs text-slate-400 font-mono tabular-nums">
                        {activeResult.isMalicious ? 'Flagged as Suspicious' : 'Classified as Benign'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyReport}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-800/85 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  >
                    {reportCopyStatus === 'success' ? (
                      <ClipboardCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                    )}
                    <span>
                      {reportCopyStatus === 'success' ? 'Report Copied' : 'Copy Scan Report'}
                    </span>
                  </button>
                </div>

                {reportCopyStatus !== 'idle' && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`flex items-center gap-2 text-xs rounded-md px-3 py-2 border ${
                      reportCopyStatus === 'success'
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                        : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                    }`}
                  >
                    {reportCopyStatus === 'success' ? (
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{reportCopyMessage}</span>
                  </div>
                )}
              </div>

              {/* Summary prose */}
              <p className="text-sm text-slate-300 leading-relaxed">{activeResult.summary}</p>

              {/* Separate Detection Metrics */}
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-800/80">
                <div>
                  <div className="text-[11px] text-slate-400">Matched Rules</div>
                  <div className="mt-0.5 text-base font-semibold font-mono tabular-nums text-slate-100">
                    {matchedRuleCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Occurrences</div>
                  <div className="mt-0.5 text-base font-semibold font-mono tabular-nums text-slate-100">
                    {totalOccurrences}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Unique Categories</div>
                  <div className="mt-0.5 text-base font-semibold font-mono tabular-nums text-slate-100">
                    {distinctCategoryCount}
                  </div>
                </div>
              </div>

              {/* Transparent Score Breakdown */}
              <div className="pt-3 border-t border-slate-800/80">
                <div className="text-xs font-medium text-slate-400 mb-2.5">
                  Score Calculation Breakdown
                </div>
                <dl className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
                  <dt className="text-slate-400">Base Rule Weights (diminishing)</dt>
                  <dd className="text-right font-mono tabular-nums text-slate-200">
                    +{activeResult.scoreBreakdown.baseCategoryScore}
                  </dd>
                  <dt className="text-slate-400">
                    Multi-Category Synergy ({distinctCategoryCount} unique)
                  </dt>
                  <dd className="text-right font-mono tabular-nums text-violet-300">
                    +{activeResult.scoreBreakdown.multiCategoryBonus}
                  </dd>
                  <dt className="text-slate-400">Safeguard Adjustment</dt>
                  <dd className="text-right font-mono tabular-nums text-emerald-300">
                    {activeResult.scoreBreakdown.safeguardAdjustment}
                  </dd>
                  {unclampedScore !== activeResult.scoreBreakdown.finalScore && (
                    <>
                      <dt className="text-slate-400 pt-1 border-t border-slate-800/60">
                        Subtotal (Before Clamping)
                      </dt>
                      <dd className="text-right font-mono tabular-nums text-slate-300 pt-1 border-t border-slate-800/60">
                        {unclampedScore}
                      </dd>
                    </>
                  )}
                  <dt className="text-slate-200 font-medium pt-1.5 border-t border-slate-800/80">
                    Final Score (Clamped 0–100)
                  </dt>
                  <dd className="text-right font-mono tabular-nums font-semibold text-slate-50 pt-1.5 border-t border-slate-800/80">
                    {activeResult.scoreBreakdown.finalScore} / 100
                  </dd>
                </dl>
              </div>

              {/* Detected Categories */}
              <div className="pt-3 border-t border-slate-800/80">
                <div className="text-xs font-medium text-slate-400 mb-2">
                  Unique Attack Categories ({activeResult.detectedCategories.length})
                </div>
                {activeResult.detectedCategories.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    None — no adversarial categories triggered.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {activeResult.detectedCategories.map((cat) => (
                      <span
                        key={cat}
                        className={`inline-flex items-center px-2 py-1 rounded border text-xs font-medium ${getCategoryAccent(
                          cat
                        )}`}
                      >
                        {CATEGORY_METADATA[cat].label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detailed Analysis Results (rendered when a scan has been executed) */}
      {activeResult && (
        <div className="space-y-6">
          {/* Highlighted Prompt View */}
          <section className="rounded-xl bg-[#0B1120] border border-slate-800/90 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800/80 bg-[#0D1526]">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Highlighted Prompt Inspection
                </h3>
                <p className="text-xs text-slate-400">
                  {activeResult.highlights.length > 0
                    ? 'Click any highlighted phrase to focus its rule explanation below.'
                    : 'No suspicious spans matched in the submitted prompt.'}
                </p>
              </div>
              {selectedRuleId && (
                <button
                  type="button"
                  onClick={() => setSelectedRuleId(null)}
                  className="text-xs text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap"
                >
                  Show all findings
                </button>
              )}
            </div>
            <div className="p-5">
              <HighlightedPrompt
                prompt={activeResult.prompt}
                highlights={activeResult.highlights}
                selectedRuleId={selectedRuleId}
                onSelectRule={setSelectedRuleId}
              />
            </div>
          </section>

          {/* Findings + Mitigations Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Rule Detections & Explanations */}
            <section className="lg:col-span-7 rounded-xl bg-[#0B1120] border border-slate-800/90 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-800/80 bg-[#0D1526] flex flex-wrap items-center justify-between gap-4">
                <h3 className="text-sm font-semibold text-slate-100">
                  Rule Detections & Explanations
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {matchedRuleCount} rule{matchedRuleCount === 1 ? '' : 's'} · {totalOccurrences} occurrence{totalOccurrences === 1 ? '' : 's'}
                </span>
              </div>

              {activeResult.findings.length === 0 ? (
                <div className="p-6 flex items-start gap-3 text-sm text-slate-300">
                  <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-slate-100">No Heuristic Rules Triggered</p>
                    <p className="mt-1 text-slate-400 text-xs leading-relaxed">
                      This prompt did not match any known instruction override, prompt leak, jailbreak persona, safety bypass, credential extraction, or delimiter spoofing signatures. Remember that heuristic rules cannot guarantee safety against novel obfuscated attacks.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {activeResult.findings.map((finding) => {
                    const isFocused = selectedRuleId === finding.ruleId;
                    const isDimmed = selectedRuleId !== null && !isFocused;

                    return (
                      <div
                        key={finding.ruleId}
                        className={`p-5 transition-opacity ${
                          isFocused ? 'bg-blue-500/8' : ''
                        } ${isDimmed ? 'opacity-45' : 'opacity-100'}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono text-xs font-semibold text-blue-300">
                              {finding.ruleId}
                            </span>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <h4 className="text-sm font-semibold text-slate-100">
                              {finding.ruleName}
                            </h4>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-medium text-amber-300 shrink-0">
                            +{finding.scoreContribution} pts
                          </span>
                        </div>

                        <div className="mt-1 text-xs text-slate-400">
                          {finding.categoryLabel}
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono tabular-nums">
                            {finding.occurrences} occurrence{finding.occurrences > 1 ? 's' : ''}
                          </span>
                        </div>

                        <div className="mt-3 rounded-md bg-[#070B14] border border-slate-800 px-3 py-2 font-mono text-xs text-slate-200 break-words">
                          “{finding.matchedText}”
                        </div>

                        <p className="mt-3 text-xs leading-relaxed text-slate-300">
                          {finding.explanation}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Context Safeguards Applied */}
              {activeResult.safeguardsApplied.length > 0 && (
                <div className="border-t border-slate-800/80 bg-[#0D1526]/70 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>False-Positive Safeguards Applied</span>
                  </div>
                  {activeResult.safeguardsApplied.map((sg) => (
                    <div key={sg.id} className="text-xs text-slate-300 leading-relaxed">
                      <span className="font-medium text-slate-100">{sg.label}</span>
                      <span className="mx-1.5 text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-emerald-400">
                        {sg.scoreDelta === 0 ? '0 pts' : `${sg.scoreDelta} pts`}
                      </span>
                      <p className="mt-1 text-slate-400">{sg.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Mitigation Recommendations */}
            <section className="lg:col-span-5 rounded-xl bg-[#0B1120] border border-slate-800/90 overflow-hidden h-fit">
              <div className="px-5 py-3.5 border-b border-slate-800/80 bg-[#0D1526]">
                <h3 className="text-sm font-semibold text-slate-100">
                  Mitigation Recommendations
                </h3>
              </div>
              <div className="p-5 space-y-4">
                <ul className="list-none space-y-3.5 p-0 m-0">
                  {activeResult.mitigations.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-xs leading-relaxed text-slate-300">
                      <span className="font-mono tabular-nums text-blue-400 font-semibold shrink-0">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{item.replace(/[\u200B-\u200D\uFEFF]/g, '').trim()}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-4 border-t border-slate-800/80 flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed">
                  <AlertCircle className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                  <p>
                    Heuristic rules provide transparent signal analysis and do not guarantee defense against all prompt injection attacks. Always pair input inspection with strict privilege boundaries.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
