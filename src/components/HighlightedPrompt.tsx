import React from 'react';
import { CATEGORY_METADATA } from '../engine/rules';
import { HighlightSpan } from '../engine/types';
import { getCategoryAccent } from './SeverityBadge';

interface HighlightedPromptProps {
  prompt: string;
  highlights: HighlightSpan[];
  selectedRuleId: string | null;
  onSelectRule: (ruleId: string | null) => void;
}

export function HighlightedPrompt({
  prompt,
  highlights,
  selectedRuleId,
  onSelectRule,
}: HighlightedPromptProps) {
  if (!prompt) return null;

  if (highlights.length === 0) {
    return (
      <pre className="font-mono text-sm leading-relaxed text-slate-300 whitespace-pre-wrap break-words">
        {prompt}
      </pre>
    );
  }

  const segments: React.ReactNode[] = [];
  let cursor = 0;

  highlights.forEach((span, idx) => {
    if (span.start > cursor) {
      segments.push(
        <span key={`plain-${idx}`} className="text-slate-300">
          {prompt.slice(cursor, span.start)}
        </span>
      );
    }

    const isSelected = selectedRuleId === span.ruleId;
    const accent = getCategoryAccent(span.category);
    const catLabel = CATEGORY_METADATA[span.category].shortLabel;

    segments.push(
      <button
        key={`hl-${span.ruleId}-${span.start}-${idx}`}
        type="button"
        onClick={() => onSelectRule(isSelected ? null : span.ruleId)}
        title={`${span.ruleId}: ${span.ruleName} (${catLabel})`}
        className={`inline text-left font-mono rounded px-1 py-0.5 mx-0.5 border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${accent} ${
          isSelected ? 'ring-2 ring-blue-400 brightness-125' : 'hover:brightness-110'
        }`}
      >
        {prompt.slice(span.start, span.end)}
      </button>
    );

    cursor = span.end;
  });

  if (cursor < prompt.length) {
    segments.push(
      <span key="plain-tail" className="text-slate-300">
        {prompt.slice(cursor)}
      </span>
    );
  }

  return (
    <div className="font-mono text-sm leading-7 whitespace-pre-wrap break-words">
      {segments}
    </div>
  );
}
