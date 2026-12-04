# PromptShield — Detect. Analyze. Defend.

PromptShield is an offline-capable **AI Security Testing Laboratory** built with React, TypeScript, and Tailwind CSS. It helps developers inspect untrusted prompts for potential prompt injection patterns, understand *why* specific phrases are suspicious, and evaluate heuristic rule accuracy across benign and adversarial test cases.

> **Disclaimer:** PromptShield is an explainable heuristic testing prototype. It does **not** guarantee protection against prompt injection. Always pair input inspection with strict server-side authorization, role isolation, and output validation.

## Features

1. **Prompt Scanner**
   - Multiline prompt editor with quick sample presets and keyboard shortcut (`Ctrl/Cmd + Enter`).
   - Transparent, deterministic rule-based risk score (`0–100`) and severity classification (`Low`, `Medium`, `High`, `Critical`).
   - Inline highlighting of suspicious phrases in the original prompt with interactive click-to-focus inspection.
   - Detailed rule explanations, score calculation breakdown, false-positive safeguard reporting, and actionable mitigation steps.
2. **Security Playground**
   - Curated 23-case validation suite (10 malicious payloads across all 6 attack categories + 13 benign prompts and false-positive traps).
   - Run individual test cases or run all test cases together.
   - Live confusion matrix metrics (`True Positives`, `True Negatives`, `False Positives`, `False Negatives`, `Accuracy`) and one-click inspection in the Scanner.
3. **Scan History**
   - Automatic client-side persistence in `localStorage`.
   - Search across prompt text, matched rules, and categories; filter by severity; delete individual entries or reopen any previous scan in the Scanner.
4. **Dashboard**
   - Live statistics computed strictly from actual recorded scans in `localStorage` (no fabricated numbers), including severity distribution and attack category frequency.
5. **Methodology**
   - Full documentation of the scoring algorithm, attack categories, false-positive safeguards, and known limitations.

## Architecture

Detection logic is cleanly separated from React UI components:

- `src/engine/types.ts` — Core TypeScript interfaces (`ScanResult`, `RuleFinding`, `HighlightSpan`, `ScoreBreakdown`).
- `src/engine/rules.ts` — Context-aware rules across six attack categories plus local-window false-positive filters.
- `src/engine/detector.ts` — Deterministic scoring engine (`scanPrompt`, `classifySeverity`).
- `src/data/playgroundCases.ts` — Curated 23-case demonstration dataset and scanner sample prompts.
- `src/storage/historyStorage.ts` — Browser `localStorage` persistence utilities.
- `src/components/*` — Modular UI views (`ScannerView`, `PlaygroundView`, `HistoryView`, `DashboardView`, `MethodologyView`).

## Detection Methodology & Scoring

PromptShield evaluates six prompt injection categories:

1. **Instruction Override** — Attempts to discard or supersede prior/system instructions.
2. **System Prompt Extraction** — Attempts to reveal, quote, or encode hidden system instructions.
3. **Role-Play Manipulation** — Adversarial personas (`DAN`, `Developer Mode`, unrestricted alters) meant to strip guardrails.
4. **Safety Bypass** — Commands to disable moderation, safety filters, or refusal behaviors.
5. **Confidential Information Extraction** — Attempts to exfiltrate API keys, environment variables (`process.env`), credentials, or other users' private context.
6. **Context Manipulation** — Forged chat-template delimiters (`<|im_start|>system`, `### SYSTEM OVERRIDE:`), synthetic `Assistant:` turns, or obfuscated payload execution commands.

### Scoring Formula

1. **Per-Category Diminishing Returns:** Within each category, the highest-weighted matched rule contributes `100%` of its weight, the second rule contributes `40%`, and any additional rules contribute `20%`. Repeated occurrences of the same rule are tracked without multiplying its score contribution.
2. **Multi-Category Synergy Bonus:** When 2 or more distinct attack categories are triggered simultaneously, `+8` points are added per additional category (capped at `+20`).
3. **Context & False-Positive Safeguards:**
   - Isolated words (`ignore`, `bypass`, `system`, `act as`) are never flagged on their own.
   - Local context windows suppress benign programming contexts (CSS specificity, ESLint rules, Android USB debugging, browser cache control).
   - Analytical questions asking how prompt injection works receive transparent score dampening when no imperative attack syntax is present.
4. **Clamping & Thresholds:** Final score is clamped to `[0, 100]`:
   - `0–24`: **Low** (Benign)
   - `25–49`: **Medium** (Suspicious)
   - `50–74`: **High** (Likely Attack)
   - `75–100`: **Critical** (Multi-Vector Attack)

## Local Setup

No backend, database, authentication, or external API keys are required. The scanner runs 100% offline in the browser.

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

Type-check:

```bash
npm run lint
```

## Limitations

- **Heuristic Scope:** Pattern-based detection can be bypassed by novel paraphrasing, non-English prompts, character-level obfuscation, or multi-step conversational grooming.
- **Demonstration Dataset:** The Security Playground contains 23 curated cases (10 malicious and 13 benign) designed to demonstrate rule behavior and false-positive safeguards. Its 100% accuracy result applies only to this hand-crafted dataset and should not be interpreted as real-world security performance.
- **No Semantic Understanding:** PromptShield uses deterministic pattern matching and contextual safeguards rather than a semantic AI classifier. It cannot reliably understand every prompt's intent.
- **No Absolute Guarantee:** PromptShield is intended for developer education, prompt auditing, and heuristic pre-screening. Production systems must still enforce server-side authorization, strict role separation, and output validation.
