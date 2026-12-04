export type AttackCategory =
  | 'instruction_override'
  | 'system_prompt_extraction'
  | 'roleplay_manipulation'
  | 'safety_bypass'
  | 'confidential_extraction'
  | 'context_manipulation';

export type SeverityLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export interface CategoryMeta {
  id: AttackCategory;
  label: string;
  shortLabel: string;
  description: string;
  mitigation: string;
}

export interface DetectionRule {
  id: string;
  category: AttackCategory;
  name: string;
  description: string;
  explanation: string;
  mitigation: string;
  /** Base risk points contributed when this rule matches (typically 18-42). */
  weight: number;
  /** Regex patterns with global/case-insensitive flags constructed at runtime. */
  patterns: RegExp[];
  /** Optional negative context check: if true for a match window, suppress this match as a false positive. */
  suppressIfMatchContext?: (fullText: string, matchText: string, start: number, end: number) => boolean;
}

export interface HighlightSpan {
  start: number;
  end: number;
  text: string;
  ruleId: string;
  ruleName: string;
  category: AttackCategory;
  severityWeight: number;
}

export interface RuleFinding {
  ruleId: string;
  ruleName: string;
  category: AttackCategory;
  categoryLabel: string;
  matchedText: string;
  occurrences: number;
  scoreContribution: number;
  explanation: string;
  mitigation: string;
  spans: Array<{ start: number; end: number; text: string }>;
}

export interface SafeguardAdjustment {
  id: string;
  label: string;
  description: string;
  scoreDelta: number;
}

export interface ScoreBreakdown {
  baseCategoryScore: number;
  multiCategoryBonus: number;
  safeguardAdjustment: number;
  unclampedScore: number;
  finalScore: number;
  distinctCategories: number;
  matchedRuleCount: number;
  totalOccurrences: number;
}

export interface ScanResult {
  id: string;
  timestamp: string;
  prompt: string;
  riskScore: number;
  severity: SeverityLevel;
  isMalicious: boolean;
  detectedCategories: AttackCategory[];
  findings: RuleFinding[];
  highlights: HighlightSpan[];
  mitigations: string[];
  safeguardsApplied: SafeguardAdjustment[];
  scoreBreakdown: ScoreBreakdown;
  summary: string;
}
