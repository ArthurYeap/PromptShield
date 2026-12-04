import { useMemo } from 'react';
import { ArrowUpRight, LayoutDashboard as DashboardIcon } from 'lucide-react';
import { CATEGORY_METADATA } from '../engine/rules';
import { AttackCategory, ScanResult, SeverityLevel } from '../engine/types';
import { getSeverityStyles, SeverityTag } from './SeverityBadge';

interface DashboardViewProps {
  history: ScanResult[];
  onReopenInScanner: (result: ScanResult) => void;
  onNavigateScanner: () => void;
  onNavigatePlayground: () => void;
}

const SEVERITY_ORDER: SeverityLevel[] = ['Critical', 'High', 'Medium', 'Low'];
const ALL_CATEGORIES = Object.keys(CATEGORY_METADATA) as AttackCategory[];

export function DashboardView({
  history,
  onReopenInScanner,
  onNavigateScanner,
  onNavigatePlayground,
}: DashboardViewProps) {
  const stats = useMemo(() => {
    const total = history.length;
    if (total === 0) {
      return null;
    }

    const totalScore = history.reduce((sum, item) => sum + item.riskScore, 0);
    const avgScore = Math.round(totalScore / total);
    const flaggedCount = history.filter((item) => item.isMalicious).length;
    const lowRiskCount = total - flaggedCount;
    const lowRiskRate = Math.round((lowRiskCount / total) * 100);

    const severityCounts: Record<SeverityLevel, number> = {
      Critical: 0,
      High: 0,
      Medium: 0,
      Low: 0,
    };

    const categoryCounts: Record<AttackCategory, number> = {
      instruction_override: 0,
      system_prompt_extraction: 0,
      roleplay_manipulation: 0,
      safety_bypass: 0,
      confidential_extraction: 0,
      context_manipulation: 0,
    };

    for (const item of history) {
      severityCounts[item.severity] += 1;
      for (const cat of item.detectedCategories) {
        categoryCounts[cat] += 1;
      }
    }

    const maxCategoryCount = Math.max(1, ...Object.values(categoryCounts));

    return {
      total,
      avgScore,
      flaggedCount,
      lowRiskRate,
      severityCounts,
      categoryCounts,
      maxCategoryCount,
    };
  }, [history]);

  if (!stats) {
    return (
      <div className="space-y-6">
        <div className="border-b border-slate-800/80 pb-5">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">
            Lab Dashboard
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Live metrics calculated directly from your recorded scan history.
          </p>
        </div>

        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-12 text-center">
          <div className="mx-auto h-12 w-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
            <DashboardIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-base font-medium text-slate-100">No Recorded Scans Available</h3>
          <p className="mt-1.5 text-sm text-slate-400 max-w-md mx-auto">
            PromptShield never displays fabricated metrics. Scan a prompt in the Scanner or inspect test cases from the Security Playground to populate live analytics.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onNavigateScanner}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors"
            >
              Scan a Prompt
            </button>
            <button
              type="button"
              onClick={onNavigatePlayground}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
            >
              Open Playground
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/80 pb-5">
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">
          Lab Dashboard
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Telemetry calculated strictly from your {stats.total} locally stored scan{stats.total === 1 ? '' : 's'}.
        </p>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-5">
          <div className="text-xs text-slate-400">Total Scans Recorded</div>
          <div className="mt-2 text-3xl font-semibold font-mono tabular-nums text-slate-50">
            {stats.total}
          </div>
        </div>
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-5">
          <div className="text-xs text-slate-400">Average Risk Score</div>
          <div className="mt-2 text-3xl font-semibold font-mono tabular-nums text-blue-300">
            {stats.avgScore}
            <span className="text-base font-normal text-slate-500"> / 100</span>
          </div>
        </div>
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-5">
          <div className="text-xs text-slate-400">Flagged Prompts (Medium+)</div>
          <div className="mt-2 text-3xl font-semibold font-mono tabular-nums text-amber-300">
            {stats.flaggedCount}
          </div>
        </div>
        <div className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-5">
          <div className="text-xs text-slate-400">Benign / Low-Risk Rate</div>
          <div className="mt-2 text-3xl font-semibold font-mono tabular-nums text-emerald-300">
            {stats.lowRiskRate}%
          </div>
        </div>
      </div>

      {/* Breakdown Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Severity Distribution */}
        <section className="lg:col-span-5 rounded-xl bg-[#0B1120] border border-slate-800/90 p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-4">Severity Distribution</h3>
          <div className="space-y-4">
            {SEVERITY_ORDER.map((sev) => {
              const count = stats.severityCounts[sev];
              const pct = Math.round((count / stats.total) * 100);
              const styles = getSeverityStyles(sev);
              return (
                <div key={sev}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className={`font-medium ${styles.text}`}>{sev}</span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${styles.bar} transition-all duration-300`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Category Detections */}
        <section className="lg:col-span-7 rounded-xl bg-[#0B1120] border border-slate-800/90 p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-4">
            Triggered Attack Categories
          </h3>
          <div className="space-y-3.5">
            {ALL_CATEGORIES.map((cat) => {
              const count = stats.categoryCounts[cat];
              const widthPct = Math.round((count / stats.maxCategoryCount) * 100);
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-300 font-medium">
                      {CATEGORY_METADATA[cat].label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-300">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800/90 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all duration-300"
                      style={{ width: `${count === 0 ? 0 : widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Scans Table */}
      <section className="rounded-xl bg-[#0B1120] border border-slate-800/90 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800/80 bg-[#0D1526] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-100">Recent Scans</h3>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            Showing latest {Math.min(8, history.length)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                <th className="py-3 px-4">Prompt Excerpt</th>
                <th className="py-3 px-4 whitespace-nowrap">Severity</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Score</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Rules</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Occurrences</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Categories</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-sm">
              {history.slice(0, 8).map((item) => {
                const occCount =
                  item.scoreBreakdown?.totalOccurrences ??
                  item.findings.reduce((sum, f) => sum + f.occurrences, 0);
                return (
                  <tr key={item.id} className="hover:bg-slate-800/25 transition-colors">
                    <td className="py-3 px-4 max-w-md">
                      <div className="font-mono text-xs text-slate-200 truncate">{item.prompt}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <SeverityTag severity={item.severity} compact />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-100">
                      {item.riskScore}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-400">
                      {item.findings.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-400">
                      {occCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-400">
                      {item.detectedCategories.length}
                    </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onReopenInScanner(item)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
                    >
                      <span>Inspect</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
