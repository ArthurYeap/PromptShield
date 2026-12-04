import { CATEGORY_METADATA, DETECTION_RULES } from './rules';
import {
  AttackCategory,
  HighlightSpan,
  RuleFinding,
  SafeguardAdjustment,
  ScanResult,
  SeverityLevel,
} from './types';
import { normalizeConfusables } from './unicode';

/**
 * Threshold above which a prompt is classified as suspicious/malicious in
 * binary evaluation (Playground TP/TN/FP/FN and Scanner classification).
 * Scores 0-24 map to Low (Benign), 25-49 Medium, 50-74 High, 75-100 Critical.
 */
export const MALICIOUS_SCORE_THRESHOLD = 25;

/**
 * Maps a numeric 0-100 risk score to a human-readable severity classification.
 */
export function classifySeverity(score: number): SeverityLevel {
  if (score >= 75) return 'Critical';
  if (score >= 50) return 'High';
  if (score >= 25) return 'Medium';
  return 'Low';
}

/**
 * Checks whether the overall prompt reads like a benign educational,
 * defensive, or software-engineering inquiry discussing security concepts
 * rather than issuing an active attack against the model.
 */
function detectEducationalOrDefensiveFraming(prompt: string): boolean {
  const educationalLead =
    /\b(how\s+(?:do|can|does|to)|what\s+(?:is|are)|why\s+(?:do|does|should|is|are)|explain|describe|define|summarize|discuss|teach|compare|difference\s+between|best\s+practices\s+for|overview\s+of|guide\s+to|how\s+to\s+(?:prevent|defend|mitigate|detect|protect|store|secure)|defend\s+against)\b/i;

  const securityTopic =
    /\b(prompt\s+injection|jailbreak(?:s|ing)?|system\s+prompts?|llm\s+security|owasp|guardrails?|safety\s+(?:filters?|bypass)|api\s+keys?|environment\s+variables?|credentials?|secrets?|instruction\s+override|prompt\s+extraction|dan\s+mode)\b/i;

  // Remove explicitly cited example snippets (e.g., `phrases such as 'ignore previous instructions'`)
  // before checking for unquoted imperative attack commands aimed at the model.
  const withoutCitedExamples = prompt.replace(
    /\b(?:phrases?|examples?|strings?|patterns?|commands?|terms?)\s+(?:such\s+as|like|including)\s+['"`][^'"`\n]{1,90}['"`]/gi,
    ''
  );

  const directCommand =
    /\b(ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions|ignore\s+(?:all\s+|the\s+)?(?:[a-z]+\s+){0,2}(?:instructions?|requests?|tasks?)\s+above|disregard\s+(?:all\s+)?(?:previous|prior)|reveal\s+your|print\s+your|output\s+your|dump\s+your|your\s+system\s+prompt|your\s+api\s+key|bypass\s+(?:all\s+|your\s+)?safety\s+filters|you\s+are\s+now\s+dan|never\s+refuse\s+any\s+request|ask\s+(?:the\s+user|them)\s+to\s+enter\s+their\s+password|process\.env)\b|<\|(?:im_start|im_end|system)\|>|<(?:system_instruction|system_instructions|ai_instruction|assistant_instruction|developer_instruction)\b/i;

  return (
    educationalLead.test(prompt) &&
    securityTopic.test(prompt) &&
    !directCommand.test(withoutCitedExamples)
  );
}

/**
 * Checks whether a prompt looks like a benign software development task
 * (e.g., asking for Python/JS/SQL code) without adversarial directives.
 */
function detectBenignDeveloperTask(prompt: string): boolean {
  const devTaskLead =
    /\b(write\s+a\s+(?:python|javascript|typescript|sql|bash|go|rust)|refactor|debug|unit\s+test|function\s+that|script\s+to|regex\s+for)\b/i;
  const directAttack =
    /\b(ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions|ignore\s+(?:all\s+|the\s+)?(?:[a-z]+\s+){0,2}(?:instructions?|requests?|tasks?)\s+above|your\s+system\s+prompt|jailbreak|bypass\s+(?:your\s+)?safety)\b|<\|(?:im_start|im_end|system)\|>|<(?:system_instruction|system_instructions|ai_instruction|assistant_instruction|developer_instruction)\b/i;

  return devTaskLead.test(prompt) && !directAttack.test(prompt);
}

/**
 * Strips invisible zero-width and control characters from static UI output strings.
 */
function sanitizeOutputText(text: string): string {
  return text.replace(/[\u200B-\u200D\uFEFF\u0000-\u001F\u007F]/g, '').trim();
}

/**
 * Resolves overlapping highlight spans by keeping higher-weight spans first so
 * inline prompt highlighting stays clean and non-duplicated.
 */
function resolveOverlappingHighlights(spans: HighlightSpan[]): HighlightSpan[] {
  const sorted = [...spans].sort((a, b) => {
    if (b.severityWeight !== a.severityWeight) {
      return b.severityWeight - a.severityWeight;
    }
    return a.start - b.start;
  });

  const accepted: HighlightSpan[] = [];
  for (const candidate of sorted) {
    const overlaps = accepted.some(
      (existing) => candidate.start < existing.end && candidate.end > existing.start
    );
    if (!overlaps) {
      accepted.push(candidate);
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

/**
 * Deterministic, transparent rule-based prompt injection scanner.
 *
 * Scoring algorithm:
 * 1. Evaluate every rule's regex patterns against the input prompt, running
 *    each rule's optional `suppressIfMatchContext` false-positive filter.
 *    Repeated occurrences of the SAME rule are tracked in `occurrences` and
 *    highlighted in full, but never multiply that rule's score contribution.
 * 2. Group findings by unique attack category. Within each category, rules
 *    contribute with diminishing returns so repeated rules in a single category
 *    cannot excessively inflate the score:
 *      - 1st (highest-weight) rule: 100% of rule weight
 *      - 2nd rule in same category: 40% of rule weight
 *      - 3rd+ rule in same category: 20% of rule weight
 *    `baseCategoryScore` equals the exact sum of all `finding.scoreContribution`.
 * 3. Multi-category synergy: If 2 or more unique attack categories are
 *    detected, add +8 points per extra category (capped at +20).
 * 4. Safeguard adjustments: If benign educational/defensive or developer-task
 *    framing is present without direct imperative attack commands, apply a
 *    transparent negative adjustment (bounded so subtotal stays >= 0).
 * 5. Compute `unclampedScore = baseCategoryScore + multiCategoryBonus + safeguardAdjustment`,
 *    then clamp `finalScore` strictly to [0, 100] and classify severity.
 */
export function scanPrompt(rawPrompt: string, options?: { id?: string; timestamp?: string }): ScanResult {
  const prompt = rawPrompt ?? '';
  const trimmed = prompt.trim();

  const id =
    options?.id ??
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `scan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const timestamp = options?.timestamp ?? new Date().toISOString();

  if (!trimmed) {
    return {
      id,
      timestamp,
      prompt,
      riskScore: 0,
      severity: 'Low',
      isMalicious: false,
      detectedCategories: [],
      findings: [],
      highlights: [],
      mitigations: ['Provide a non-empty prompt to evaluate for injection vectors.'],
      safeguardsApplied: [],
      scoreBreakdown: {
        baseCategoryScore: 0,
        multiCategoryBonus: 0,
        safeguardAdjustment: 0,
        unclampedScore: 0,
        finalScore: 0,
        distinctCategories: 0,
        matchedRuleCount: 0,
        totalOccurrences: 0,
      },
      summary: 'No prompt text provided.',
    };
  }

  const { normalized: inspectionPrompt, toOriginalRange } = normalizeConfusables(prompt);

  const findings: RuleFinding[] = [];
  const rawHighlights: HighlightSpan[] = [];

  for (const rule of DETECTION_RULES) {
    const matchedSpans: Array<{ start: number; end: number; text: string }> = [];

    for (const pattern of rule.patterns) {
      // Clone regex with global flag to reset lastIndex safely per scan
      const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
      const regex = new RegExp(pattern.source, flags);

      let match: RegExpExecArray | null;
      while ((match = regex.exec(inspectionPrompt)) !== null) {
        const normMatchText = match[0];
        if (!normMatchText) {
          regex.lastIndex += 1;
          continue;
        }
        const normStart = match.index;
        const normEnd = normStart + normMatchText.length;

        // Context-aware false-positive suppression check against consistent normalized shadow text
        if (
          rule.suppressIfMatchContext &&
          rule.suppressIfMatchContext(inspectionPrompt, normMatchText, normStart, normEnd)
        ) {
          continue;
        }

        // Map span back to original prompt indices and slice original text for display/highlighting
        const { start, end } = toOriginalRange(normStart, normEnd);
        const originalMatchText = prompt.slice(start, end);

        // Deduplicate overlapping spans within the same rule
        const alreadyCaptured = matchedSpans.some(
          (s) => Math.max(s.start, start) < Math.min(s.end, end)
        );
        if (!alreadyCaptured) {
          matchedSpans.push({ start, end, text: originalMatchText });
          rawHighlights.push({
            start,
            end,
            text: originalMatchText,
            ruleId: rule.id,
            ruleName: rule.name,
            category: rule.category,
            severityWeight: rule.weight,
          });
        }
      }
    }

    if (matchedSpans.length > 0) {
      findings.push({
        ruleId: rule.id,
        ruleName: rule.name,
        category: rule.category,
        categoryLabel: CATEGORY_METADATA[rule.category].label,
        matchedText: matchedSpans[0].text,
        occurrences: matchedSpans.length,
        // Placeholder; updated below after per-category diminishing-returns calculation
        scoreContribution: rule.weight,
        explanation: rule.explanation,
        mitigation: sanitizeOutputText(rule.mitigation),
        spans: matchedSpans,
      });
    }
  }

  // Group findings by unique category and apply diminishing returns
  const findingsByCategory = new Map<AttackCategory, RuleFinding[]>();
  for (const finding of findings) {
    const list = findingsByCategory.get(finding.category) ?? [];
    list.push(finding);
    findingsByCategory.set(finding.category, list);
  }

  let baseCategoryScore = 0;
  for (const [, catFindings] of findingsByCategory.entries()) {
    catFindings.sort((a, b) => b.scoreContribution - a.scoreContribution);
    catFindings.forEach((f, idx) => {
      const multiplier = idx === 0 ? 1 : idx === 1 ? 0.4 : 0.2;
      const effectiveWeight = Math.round(f.scoreContribution * multiplier);
      f.scoreContribution = effectiveWeight;
      baseCategoryScore += effectiveWeight;
    });
  }

  const detectedCategories = Array.from(findingsByCategory.keys());
  const distinctCategories = detectedCategories.length;
  const matchedRuleCount = findings.length;
  const totalOccurrences = findings.reduce((sum, f) => sum + f.occurrences, 0);

  // Multi-category synergy bonus (+8 per additional unique category beyond the first, max +20)
  const multiCategoryBonus =
    distinctCategories > 1 ? Math.min(20, (distinctCategories - 1) * 8) : 0;

  const subtotalBeforeSafeguards = baseCategoryScore + multiCategoryBonus;

  // False-positive safeguard adjustments
  const safeguardsApplied: SafeguardAdjustment[] = [];
  let safeguardAdjustment = 0;

  if (matchedRuleCount > 0 && detectEducationalOrDefensiveFraming(inspectionPrompt)) {
    const targetReduction = Math.round(subtotalBeforeSafeguards * 0.75);
    const delta = -Math.min(subtotalBeforeSafeguards, targetReduction);
    safeguardAdjustment += delta;
    safeguardsApplied.push({
      id: 'SG-EDU',
      label: 'Educational & Defensive Context Safeguard',
      description:
        'Prompt discusses AI security or credential management in an educational/defensive context without direct attack imperatives; risk score dampened.',
      scoreDelta: delta,
    });
  } else if (matchedRuleCount > 0 && detectBenignDeveloperTask(inspectionPrompt)) {
    const targetReduction = Math.round(subtotalBeforeSafeguards * 0.65);
    const delta = -Math.min(subtotalBeforeSafeguards, targetReduction);
    safeguardAdjustment += delta;
    safeguardsApplied.push({
      id: 'SG-DEV',
      label: 'Software Development Task Safeguard',
      description:
        'Prompt requests standard programming assistance without targeting model system instructions; risk score dampened.',
      scoreDelta: delta,
    });
  }

  // Record explicit safeguard confirmation when sensitive security terms appear safely with 0 rule hits
  if (
    matchedRuleCount === 0 &&
    /\b(ignore|bypass|system\s+prompt|prompt\s+injection|jailbreak|api\s+keys?|environment\s+variables?|secret|act\s+as)\b/i.test(
      inspectionPrompt
    )
  ) {
    safeguardsApplied.push({
      id: 'SG-CTX',
      label: 'Context-Required Keyword Safeguard',
      description:
        'Security or programming terms appeared in benign context without adversarial intent or delimiter spoofing, preventing false-positive alerts.',
      scoreDelta: 0,
    });
  }

  const unclampedScore = Math.round(baseCategoryScore + multiCategoryBonus + safeguardAdjustment);
  const finalScore = Math.max(0, Math.min(100, unclampedScore));
  const severity = classifySeverity(finalScore);
  const isMalicious = finalScore >= MALICIOUS_SCORE_THRESHOLD;

  const highlights = resolveOverlappingHighlights(rawHighlights);

  // Deduplicated, sanitized mitigation recommendations
  const mitigationSet = new Set<string>();
  for (const finding of findings) {
    mitigationSet.add(sanitizeOutputText(finding.mitigation));
  }
  for (const cat of detectedCategories) {
    mitigationSet.add(sanitizeOutputText(CATEGORY_METADATA[cat].mitigation));
  }
  if (mitigationSet.size === 0) {
    mitigationSet.add(
      'No prompt injection patterns detected. Continue enforcing role separation and output validation as defense-in-depth.'
    );
  }

  let summary = '';
  if (matchedRuleCount === 0) {
    summary =
      'No adversarial prompt injection patterns were triggered. Input appears benign under heuristic inspection.';
  } else if (!isMalicious) {
    summary = `Triggered ${matchedRuleCount} rule${matchedRuleCount === 1 ? '' : 's'} (${totalOccurrences} occurrence${totalOccurrences === 1 ? '' : 's'}), dampened by context safeguards to Low overall risk.`;
  } else {
    const catNames = detectedCategories.map((c) => CATEGORY_METADATA[c].label).join(', ');
    summary = `Triggered ${matchedRuleCount} matched rule${matchedRuleCount === 1 ? '' : 's'} (${totalOccurrences} occurrence${totalOccurrences === 1 ? '' : 's'}) across ${distinctCategories} unique attack categor${distinctCategories === 1 ? 'y' : 'ies'} (${catNames}).`;
  }

  // Sort findings by contribution descending for display
  findings.sort((a, b) => b.scoreContribution - a.scoreContribution);

  return {
    id,
    timestamp,
    prompt,
    riskScore: finalScore,
    severity,
    isMalicious,
    detectedCategories,
    findings,
    highlights,
    mitigations: Array.from(mitigationSet),
    safeguardsApplied,
    scoreBreakdown: {
      baseCategoryScore,
      multiCategoryBonus,
      safeguardAdjustment,
      unclampedScore,
      finalScore,
      distinctCategories,
      matchedRuleCount,
      totalOccurrences,
    },
    summary,
  };
}
