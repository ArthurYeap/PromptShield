import { CATEGORY_METADATA } from '../engine/rules';
import { ScanResult } from '../engine/types';

/**
 * Formats an existing ScanResult into a clean, human-readable text report
 * without recalculating scores or mutating the result.
 */
export function formatScanReport(result: ScanResult): string {
  const classification = result.isMalicious ? 'Suspicious' : 'Benign';
  const breakdown = result.scoreBreakdown;
  const totalOccurrences =
    breakdown.totalOccurrences ??
    result.findings.reduce((sum, f) => sum + f.occurrences, 0);
  const matchedRuleCount = breakdown.matchedRuleCount ?? result.findings.length;
  const distinctCategories =
    breakdown.distinctCategories ?? result.detectedCategories.length;
  const unclampedScore =
    breakdown.unclampedScore ??
    breakdown.baseCategoryScore +
      breakdown.multiCategoryBonus +
      breakdown.safeguardAdjustment;

  const lines: string[] = [];

  lines.push('PromptShield Scan Report');
  lines.push('========================');

  if (result.timestamp) {
    const parsed = new Date(result.timestamp);
    const formattedDate = Number.isNaN(parsed.getTime())
      ? result.timestamp
      : `${parsed.toLocaleString()} (${result.timestamp})`;
    lines.push(`Scan Date & Time: ${formattedDate}`);
  }

  lines.push(`Risk Score: ${result.riskScore} / 100`);
  lines.push(`Severity: ${result.severity}`);
  lines.push(`Classification: ${classification}`);
  lines.push(
    `Matched Attack Categories: ${
      result.detectedCategories.length > 0
        ? result.detectedCategories.map((cat) => CATEGORY_METADATA[cat].label).join(', ')
        : 'None'
    }`
  );

  lines.push('');
  lines.push('Risk Scoring Breakdown');
  lines.push('----------------------');
  lines.push(`Matched Rules: ${matchedRuleCount}`);
  lines.push(`Rule Occurrences: ${totalOccurrences}`);
  lines.push(`Unique Categories: ${distinctCategories}`);
  lines.push(`Base Rule Weights (diminishing): +${breakdown.baseCategoryScore}`);
  lines.push(`Multi-Category Synergy: +${breakdown.multiCategoryBonus}`);
  lines.push(`Safeguard Adjustment: ${breakdown.safeguardAdjustment}`);
  if (unclampedScore !== breakdown.finalScore) {
    lines.push(`Subtotal (Before Clamping): ${unclampedScore}`);
  }
  lines.push(`Final Score (Clamped 0-100): ${breakdown.finalScore} / 100`);

  lines.push('');
  lines.push('Original Scanned Prompt');
  lines.push('-----------------------');
  lines.push(result.prompt);

  lines.push('');
  lines.push('Matched Rules & Explanations');
  lines.push('----------------------------');
  if (result.findings.length === 0) {
    lines.push('No heuristic rules triggered.');
  } else {
    result.findings.forEach((finding, index) => {
      lines.push(
        `${index + 1}. [${finding.ruleId}] ${finding.ruleName} (${finding.categoryLabel})`
      );
      lines.push(
        `   Occurrences: ${finding.occurrences} | Score Contribution: +${finding.scoreContribution} pts`
      );
      lines.push(`   Matched Snippet: "${finding.matchedText}"`);
      lines.push(`   Explanation: ${finding.explanation}`);
    });
  }

  if (result.safeguardsApplied.length > 0) {
    lines.push('');
    lines.push('False-Positive Safeguards Applied');
    lines.push('---------------------------------');
    result.safeguardsApplied.forEach((sg) => {
      const deltaLabel = sg.scoreDelta === 0 ? '0 pts' : `${sg.scoreDelta} pts`;
      lines.push(`- [${sg.id}] ${sg.label} (${deltaLabel}): ${sg.description}`);
    });
  }

  lines.push('');
  lines.push('Recommended Mitigations');
  lines.push('-----------------------');
  result.mitigations.forEach((item, index) => {
    const cleanText = item.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    lines.push(`${String(index + 1).padStart(2, '0')}. ${cleanText}`);
  });

  return lines.join('\n');
}

/**
 * Copies text to clipboard using the modern Clipboard API with a DOM fallback
 * when Clipboard API is unavailable, throwing an Error on failure.
 */
export async function copyToClipboard(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall through to execCommand fallback if Clipboard API is blocked
    }
  }

  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    try {
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      const copied = document.execCommand('copy');
      if (copied) return;
    } finally {
      document.body.removeChild(textarea);
    }
  }

  throw new Error('Clipboard access is unavailable or blocked by the browser.');
}
