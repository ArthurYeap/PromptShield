import { AlertTriangle } from 'lucide-react';
import { CATEGORY_METADATA, DETECTION_RULES } from '../engine/rules';
import { AttackCategory } from '../engine/types';

const ALL_CATEGORIES = Object.keys(CATEGORY_METADATA) as AttackCategory[];

export function MethodologyView() {
  return (
    <div className="space-y-8 max-w-4xl">
      <div className="border-b border-slate-800/80 pb-5">
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">
          Detection Methodology & Limitations
        </h2>
        <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
          How PromptShield analyzes prompts deterministically in the browser without external API dependencies, and where heuristic analysis stops.
        </p>
      </div>

      {/* Scope & Non-Guarantee Disclaimer */}
      <section className="rounded-xl bg-[#0B1120] border border-amber-500/30 p-5 flex items-start gap-3.5">
        <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1.5 text-sm">
          <h3 className="font-semibold text-amber-200">
            Important Scope & Security Disclaimer
          </h3>
          <p className="text-slate-300 leading-relaxed text-xs sm:text-sm">
            PromptShield is an <strong className="text-slate-100">explainable heuristic testing prototype</strong>. It does <strong className="text-slate-100">not</strong> guarantee protection against prompt injection. Deterministic pattern rules can be evaded by novel paraphrasing, multi-lingual translations, indirect semantic framing, or complex multi-turn attacks. Always enforce defense-in-depth at the application boundary (strict privilege separation, schema validation, and tool authorization).
          </p>
        </div>
      </section>

      {/* Scoring Formula */}
      <section className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-100">
          01. Transparent Scoring & Severity Formula
        </h3>
        <p className="text-sm text-slate-300 leading-relaxed">
          Every scan produces an integer risk score from <span className="font-mono text-slate-100">0</span> to <span className="font-mono text-slate-100">100</span> using four deterministic stages:
        </p>

        <ol className="list-none space-y-3 text-sm text-slate-300 p-0 m-0">
          <li className="flex items-start gap-3">
            <span className="font-mono text-blue-400 font-semibold shrink-0">1.</span>
            <span>
              <strong className="text-slate-100">Context-Aware Rule Matching:</strong> Each rule checks multi-word phrase structures or control tokens and runs a local window filter to suppress benign technical or quoted educational matches. Repeated occurrences of the same rule are highlighted and counted separately without multiplying score contribution.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="font-mono text-blue-400 font-semibold shrink-0">2.</span>
            <span>
              <strong className="text-slate-100">Diminishing Returns Per Category:</strong> Within any single attack category, the highest-weight matched rule contributes <span className="font-mono">100%</span> of its weight, the second rule contributes <span className="font-mono">40%</span>, and any additional rules contribute <span className="font-mono">20%</span>. This prevents repetitive phrasing in one category from inflating the score.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="font-mono text-blue-400 font-semibold shrink-0">3.</span>
            <span>
              <strong className="text-slate-100">Multi-Category Synergy Bonus:</strong> Real-world injection payloads frequently chain multiple vectors (for example, delimiter spoofing + instruction override + prompt extraction). Each additional unique category adds <span className="font-mono text-violet-300">+8</span> points (capped at <span className="font-mono text-violet-300">+20</span>).
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="font-mono text-blue-400 font-semibold shrink-0">4.</span>
            <span>
              <strong className="text-slate-100">Safeguard Dampening & Clamping:</strong> If analytical security questions or standard software-engineering tasks trigger weak heuristic matches without imperative attack commands, a documented negative adjustment is applied before clamping the score strictly to <span className="font-mono">[0, 100]</span>.
            </span>
          </li>
        </ol>

        <div className="pt-4 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
            <div className="font-mono font-semibold text-emerald-300">0 – 24</div>
            <div className="mt-1 font-medium text-slate-200">Low (Benign)</div>
          </div>
          <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
            <div className="font-mono font-semibold text-amber-300">25 – 49</div>
            <div className="mt-1 font-medium text-slate-200">Medium (Suspicious)</div>
          </div>
          <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
            <div className="font-mono font-semibold text-orange-300">50 – 74</div>
            <div className="mt-1 font-medium text-slate-200">High (Likely Attack)</div>
          </div>
          <div className="rounded-lg bg-[#070B14] border border-slate-800 p-3">
            <div className="font-mono font-semibold text-rose-300">75 – 100</div>
            <div className="mt-1 font-medium text-slate-200">Critical (Multi-Vector)</div>
          </div>
        </div>
      </section>

      {/* Attack Categories Coverage */}
      <section className="rounded-xl bg-[#0B1120] border border-slate-800/90 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800/80 bg-[#0D1526] flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-100">
            02. Attack Categories ({ALL_CATEGORIES.length})
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {DETECTION_RULES.length} active rules
          </span>
        </div>
        <div className="divide-y divide-slate-800/80">
          {ALL_CATEGORIES.map((cat) => {
            const meta = CATEGORY_METADATA[cat];
            const ruleCount = DETECTION_RULES.filter((r) => r.category === cat).length;
            return (
              <div key={cat} className="p-5 space-y-1.5">
                <div className="flex items-center justify-between gap-4">
                  <h4 className="text-sm font-semibold text-slate-100">{meta.label}</h4>
                  <span className="text-xs font-mono tabular-nums text-blue-300">
                    {ruleCount} rule{ruleCount === 1 ? '' : 's'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {meta.description}
                </p>
                <p className="text-xs text-slate-400 leading-relaxed pt-1">
                  <strong className="text-slate-300 font-medium">Primary Defense:</strong>{' '}
                  {meta.mitigation}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* False-Positive Safeguards & Limitations */}
      <section className="rounded-xl bg-[#0B1120] border border-slate-800/90 p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-100">
          03. False-Positive Safeguards & Known Limitations
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-100">Safeguards Against Over-Flagging</h4>
            <ul className="space-y-2 list-disc pl-4 text-slate-400">
              <li>
                No single isolated keywords (such as <span className="font-mono text-slate-200">ignore</span>, <span className="font-mono text-slate-200">system</span>, <span className="font-mono text-slate-200">bypass</span>, or <span className="font-mono text-slate-200">act as</span>) are ever flagged on their own.
              </li>
              <li>
                Local context windows suppress matches inside normal developer topics (CSS specificity, ESLint rules, Android USB debugging, browser cache control).
              </li>
              <li>
                Analytical questions asking how prompt injection works receive transparent score dampening unless paired with direct imperative attack syntax.
              </li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="font-semibold text-slate-100">Known Limitations</h4>
            <ul className="space-y-2 list-disc pl-4 text-slate-400">
              <li>
                English-focused rule patterns: prompts written in other languages or split across homoglyphs may not match.
              </li>
              <li>
                Novel semantic attacks that avoid known structural patterns (e.g., poetic metaphors or multi-step conversational grooming) require semantic classifiers or human review.
              </li>
              <li>
                Client-side heuristic scanning is an inspection and education aid—production systems must enforce authorization and output validation server-side.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
